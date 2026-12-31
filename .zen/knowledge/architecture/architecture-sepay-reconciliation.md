---
title: SePay reconciliation và Owner review trong Seatly
type: knowledge
status: active
updated: 2027-01-01
last_verified: 2026-12-30
---

# SePay reconciliation và Owner review trong Seatly

> TL;DR:
>
> - SePay đối soát chuyển khoản VietQR tự động, mặc định tắt và cấu hình bằng biến môi trường cho một quán.
> - Webhook xác thực bằng HMAC-SHA256 hoặc API key, lưu giao dịch một lần vào `sepay_transactions`, rồi đối chiếu theo QR, tab, session và hóa đơn.
> - Khớp tuyệt đối khi mọi món `SERVED` thì tạo `Payment` nguồn `SEPAY` và đóng tab. Khớp tiền khi còn món chưa giao thì chuyển `WAITING_SERVICE`, khóa gọi món theo tab và tự chốt khi giao món cuối.
> - Bất thường thì chuyển `REVIEW` để `Owner` xử lý bằng `APPLY` hoặc `DISMISS` kèm lý do. Lưu ý, `APPLY` ghi `Payment` với `confirmationSource = MANUAL`, không phải `SEPAY`.

Hành vi dưới đây là **[Observed]** từ code, schema và test hiện tại; phần suy ra từ code ghi **[Derived]**, chỗ chưa xác minh ghi **[Unknown]**. Checkout thủ công, `billVersion`, QR và khóa `payments.tab_id` nằm ở [Checkout thủ công và vòng đời QR](./architecture-checkout-and-settlement.md); phạm vi tab và đóng phiên nằm ở [Phiên bàn và nhiều tab thanh toán](./architecture-table-sessions-and-tabs.md).

## 1. Tổng quan và bật/tắt

`SEPAY_ENABLED` quyết định toàn bộ tích hợp. Repo không có endpoint quản trị để bật/tắt hay sửa cấu hình SePay; API đọc `process.env` mỗi lần cần [Observed]. Khi tắt hoặc cấu hình sai, webhook vẫn tồn tại nhưng trả `503 Error.SepayNotConfigured`; checkout thủ công, báo chuyển khoản của khách và các luồng khác giữ nguyên. Mỗi bản triển khai chỉ phục vụ một quán qua `SEPAY_RESTAURANT_ID`; bảng `sepay_transactions` đặt unique cho `provider_transaction_id` trên toàn bảng, nên hai quán dùng chung database hoặc trùng `id` giao dịch từ nhà cung cấp có thể đụng unique **[Derived]**.

```mermaid
flowchart TD
  A["POST webhook (3 đường dẫn)"] --> B{"Cấu hình hợp lệ?"}
  B -->|"không"| B1["503 Error.SepayNotConfigured"]
  B -->|"có"| C{"HMAC hoặc API key hợp lệ?"}
  C -->|"không"| C1["401 Error.InvalidSepaySignature"]
  C -->|"có"| D["Parse, bỏ qua test/out, chống trùng, lưu sepay_transactions"]
  D --> G["Matching theo QR, tab, session, bill"]
  G -->|"khớp và mọi món SERVED"| H["APPLIED: Payment SEPAY, đóng tab"]
  G -->|"khớp tiền, còn món chưa SERVED"| I["WAITING_SERVICE: khóa gọi món theo tab"]
  G -->|"lỗi, nhiều giao dịch"| J["REVIEW: chờ Owner"]
  I -->|"món cuối SERVED"| K["Reconcile lại"]
  K -->|"vẫn khớp"| H
  K -->|"lỗi, config tắt"| J
  J -->|"Owner APPLY / DISMISS kèm lý do"| L["Payment MANUAL hoặc DISMISSED"]
```

## 2. Cấu hình và xác thực webhook

| Biến                                      | Quy tắc                                                | Ghi chú                                                        |
| ----------------------------------------- | ------------------------------------------------------ | -------------------------------------------------------------- |
| `SEPAY_ENABLED`                           | Chỉ `true` hoặc `1` sau `trim().toLowerCase()` mới bật | Giá trị khác: `readSepayConfig` trả mã nội bộ `SEPAY_DISABLED` |
| `SEPAY_RESTAURANT_ID`                     | UUID bắt buộc                                          | Quán duy nhất nhận webhook                                     |
| `SEPAY_WEBHOOK_SECRET`                    | Tùy chọn; nếu có thì sau trim phải từ 16 ký tự         | Bật xác thực HMAC-SHA256                                       |
| `SEPAY_API_KEY`, `PAYMENT_API_KEY`        | Ưu tiên `SEPAY_API_KEY`                                | Bắt buộc có ít nhất một key nếu thiếu webhook secret           |
| `SEPAY_GATEWAY`, `SEPAY_EXPECTED_GATEWAY` | Ưu tiên `SEPAY_GATEWAY`; không được rỗng               | So với payload sau `trim().toLowerCase()`                      |
| `SEPAY_BANK_BIN`                          | Bắt buộc đúng 6 chữ số                                 | Phải khớp `restaurant_payment_accounts.bank_bin`               |

`readSepayConfig` trả mã nội bộ `SEPAY_DISABLED` hoặc `SEPAY_CONFIG_INVALID`; webhook gộp cả hai thành `503 Error.SepayNotConfigured`. `.env.example` của API liệt kê tên các biến này, không chứa giá trị thật. Khi cấu hình cả secret lẫn API key, service kiểm tra độc lập và chỉ cần một cách hợp lệ.

`SepayWebhookController` nhận `POST` ở ba đường dẫn `webhooks/sepay`, `sepay/webhook`, `payments/sepay/webhook`, gắn `@IsPublic()` và trả HTTP 200 cố định cho mọi kết quả thành công, gồm cả trùng, payload test và giao dịch tiền ra [Observed].

- HMAC-SHA256 dùng header `X-SePay-Signature` dạng `sha256=<64 hex>` và `X-SePay-Timestamp` chỉ gồm chữ số. Chuỗi ký là `${timestamp}.${rawBody}`, lệch thời gian tối đa 300 giây theo cả hai chiều; so sánh bằng `timingSafeEqual` sau khi kiểm độ dài. `rawBody` lấy từ tùy chọn `rawBody: true` khi khởi động Nest.
- API key đọc từ `Authorization: Apikey <key>` hoặc `Authorization: Bearer <key>`, không phân biệt hoa thường ở từ khóa và so sánh timing-safe.
- Thiếu hoặc sai xác thực trả `401 Error.InvalidSepaySignature`; payload sai định dạng trả `400 Error.InvalidSepayPayload`.
- Payload test nhận diện bằng `id: 0`, `gateway: 'SePay'`, `transferType: 'in'`; service trả 200 và không ghi database. Giao dịch `transferType: 'out'` trả 200 sau bước parse và không được lưu.

## 3. Parser và trích mã chuyển khoản

`parseSepayPayload` chỉ đọc các trường `id`, `gateway`, `transactionDate`, `accountNumber`, `subAccount`, `code`, `content`, `transferType`, `transferAmount`; các trường khác như `accumulated`, `referenceCode`, `description` hay `paymentReference` không tham gia đối chiếu.

- `id` và `transferAmount` nhận số nguyên an toàn dương hoặc chuỗi chỉ gồm chữ số; `transferAmount` không vượt `Number.MAX_SAFE_INTEGER`, `id` không vượt giới hạn `bigint` 64-bit có dấu.
- `gateway` sau trim phải có nội dung và tối đa 120 ký tự; `accountNumber` khớp `^\d{6,19}$`; `subAccount` sau trim tối đa 120 ký tự và phải rỗng để khớp tài khoản.
- `content` dài tối đa 4096 ký tự và không bị trim; `code` phải là chuỗi được trim hoặc `null`, nếu có tối đa 64 ký tự.
- `transactionDate` đúng dạng `YYYY-MM-DD HH:mm:ss` và được hiểu theo múi giờ `+07:00`.

`extractTransferCode` tìm mã `SQ` cộng 12 ký tự hex trong `content` (không phân biệt hoa thường), yêu cầu không dính chữ hoặc số ở hai đầu và chỉ nhận khi có đúng một mã khác nhau; nhiều mã khác nhau trả `uniqueCode = null`. `normalizeTransferCodeField` chuẩn hóa `code` thành `SQ...` hoặc `null` nếu rỗng hoặc sai định dạng. `codeMatches` đúng khi có mã duy nhất từ `content` và `code` là `null` hoặc trùng mã đó, nên payload SePay cũ để trống `code` vẫn khớp; nếu hai mã hợp lệ nhưng khác nhau thì giao dịch mang lý do `CODE_MISMATCH`.

## 4. Lưu trữ, chống trùng và khóa

Mỗi giao dịch tiền vào được ghi vào `sepay_transactions` với trạng thái `WAITING_SERVICE`, `REVIEW`, `APPLIED` hoặc `DISMISSED`. Migration đặt check constraint để `WAITING_SERVICE` phải có `payment_qr_id` và `waiting_started_at`, còn `APPLIED`/`DISMISSED` phải có trường resolve tương ứng; chi tiết cột và index ở [schema đối soát SePay và ca thu ngân](./database/schema-sepay-and-shifts.md#bảng-sepay_transactions).

- **Khóa:** `handleIncomingTransaction` chạy trong một transaction. Repo tìm QR theo `transferCode` nếu có, rồi khóa theo thứ tự session của QR cùng quán (nếu có), restaurant `FOR NO KEY UPDATE`, QR `FOR UPDATE`. Sau khi giữ khóa, repo mới tính `now` để thời điểm xác nhận không rơi vào ca thu ngân đã đóng [Observed].
- **Chống trùng:** duplicate được kiểm tra theo `provider_transaction_id` trước khi tạo; race `P2002` hoặc constraint `sepay_transactions_provider_transaction_id_key` cũng đổi thành duplicate. Webhook trùng trả 200, không tạo bản ghi mới và không emit realtime.
- **`accountMatched`:** tính ngay lúc nhận giao dịch. Tài khoản nhận tiền phải đang bật, `bankBin` khớp `SEPAY_BANK_BIN`, `accountNumber` khớp payload, gateway khớp cấu hình sau chuẩn hóa, `subAccount` rỗng; nếu có QR thì beneficiary trong payload VietQR phải khớp tài khoản. Khi reconcile, hệ thống kiểm tra lại tài khoản, BIN, gateway và beneficiary.

## 5. Matching và các lý do chuyển REVIEW

Trước khi reconcile, repo xử lý mã QR. Nếu không tìm thấy QR cùng quán, giao dịch vào `REVIEW` với `CROSS_TENANT_CODE` (mã thuộc quán khác, không gắn QR, `transferCode = null`), `QR_NOT_FOUND` (có mã `SQ` nhưng không tìm thấy) hoặc `UNMATCHED_CODE` (không trích được mã duy nhất). Nếu có QR cùng quán nhưng mã không khớp, lý do là `CODE_MISMATCH`. Các nhánh này vô hiệu QR active của tab nếu có và dừng.

Khi đã có QR cùng quán, `reconcileSepayTransaction` kiểm tra lần lượt và trả `REVIEW` ở lỗi đầu tiên:

| Nhóm                    | Lý do `reasonCode`                                                                                                                          | Điều kiện tóm tắt                                                                                                                                     |
| ----------------------- | ------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------- |
| QR, tab, session        | `QR_NOT_FOUND`, `SESSION_NOT_FOUND`, `RESTAURANT_SUSPENDED`, `TAB_NOT_OPEN`, `SESSION_NOT_OPEN`, `PAYMENT_ALREADY_EXISTS`, `QR_INVALIDATED` | QR/tab/session không hợp lệ, quán không `ACTIVE`, tab đã có `Payment` hoặc QR bị vô hiệu                                                              |
| Cấu hình, tài khoản, mã | `SEPAY_CONFIG_UNAVAILABLE`, `PAYMENT_ACCOUNT_UNAVAILABLE`, `ACCOUNT_CONFIG_MISMATCH`, `ACCOUNT_MISMATCH`, `CODE_MISMATCH`                   | Cấu hình tắt/sai quán khi reconcile lại lúc giao món; `accountMatched = false`; tài khoản, BIN, gateway hoặc beneficiary lệch; QR khác `transferCode` |
| Hóa đơn, số tiền        | `PAYMENT_QR_AMOUNT_INVALID`, `PAYMENT_AMOUNT_LIMIT_EXCEEDED`, `BILL_CHANGED`, `AMOUNT_MISMATCH`                                             | Bill 0 đồng, vượt `MAX_VND_AMOUNT`, đổi bill hoặc số tiền QR/giao dịch khác `amountDueVnd`                                                            |
| Nhiều giao dịch         | `MULTIPLE_TRANSFERS`                                                                                                                        | Tab đã có giao dịch `WAITING_SERVICE`/`REVIEW`, hoặc lúc giao món cuối còn nhiều giao dịch chưa xong                                                  |

`BILL_CHANGED` xảy ra khi `billFingerprint` của QR lệch bill hiện tại; fingerprint là SHA-256 trên bộ ba `[id, quantity, unitPriceVnd]`. `AMOUNT_MISMATCH` xảy ra khi số tiền QR hoặc giao dịch khác `amountDueVnd`, vì luồng tự động chỉ khớp tuyệt đối. `accountMatched = false` bao gồm sai `accountNumber`, `subAccount`, gateway hoặc beneficiary.

Mọi lỗi reconcile đều gọi `markTransactionReview` để đặt `REVIEW`, xóa các trường resolve cũ và vô hiệu QR active của tab. Khi thành công, hệ thống tạo `Payment` `VIETQR`, `EXACT`, `confirmationSource = 'SEPAY'`, `confirmedByMembershipId = null`, gắn `sepayTransactionId`, chuyển giao dịch sang `APPLIED`, vô hiệu QR rồi đóng tab bằng `finalizeBillTabClose` với `closeSource = 'SEPAY'`; session chỉ đóng khi tab cuối đóng.

## 6. WAITING_SERVICE, khóa gọi món và tự settle

`getTabSettlement` xác định trạng thái tab theo thứ tự: có `Payment` thì `PAID`, có `REVIEW` thì `REVIEW`, có `WAITING_SERVICE` thì `WAITING_SERVICE`, còn lại là `UNCONFIRMED`. `orderingPaused = true` chỉ khi tab có giao dịch `WAITING_SERVICE` hoặc `REVIEW` với `waitingStartedAt !== null`. Giao dịch `REVIEW` tạo trực tiếp, ví dụ `AMOUNT_MISMATCH`, có `waitingStartedAt = null` nên riêng giao dịch đó không khóa gọi món [Observed]. Khi tab bị khóa:

- Tạo batch gọi món trả `409 Error.OrderingPaused`; retry cùng `idempotencyKey` vẫn trả batch cũ.
- Tạo QR, xác nhận thanh toán, khách báo chuyển khoản, đóng không thu và đổi tài khoản nhận tiền bị chặn bằng `409 Error.PaymentUnderReview`.
- Tạo hoặc xoay QR có thể gặp `409 Error.PaymentQrTransferPending` nếu QR cũ đã được báo chuyển. Chi tiết từng thao tác ở [Checkout thủ công và vòng đời QR](./architecture-checkout-and-settlement.md).

Khi một `OrderItem` chuyển sang `SERVED` (xem thêm [Đơn hàng, bếp và yêu cầu phục vụ](./architecture-ordering-kitchen-service.md)):

1. `transitionItem` gọi `attemptSettlementOnFinalDelivery` trong cùng transaction. Hàm khóa lần lượt restaurant, các QR của tab rồi các giao dịch chưa xong của tab.
2. Không còn giao dịch chưa xong: dừng. Còn đúng một giao dịch `WAITING_SERVICE` và không có `REVIEW`: reconcile lại.
3. Còn nhiều hơn một giao dịch hoặc có `REVIEW`: hạ các dòng `WAITING_SERVICE` xuống `REVIEW` với `MULTIPLE_TRANSFERS`; dòng `REVIEW` sẵn có giữ nguyên `reasonCode`; vô hiệu QR.
4. Lúc đó còn món chưa `SERVED`: giữ `WAITING_SERVICE`. Mọi món đã `SERVED` và điều kiện còn khớp: chốt `APPLIED`. Cấu hình SePay tắt hoặc sai quán lúc giao món cuối: `REVIEW` với `SEPAY_CONFIG_UNAVAILABLE`.

- **Đổi bill:** gửi batch mới, hủy hoặc từ chối món, chuyển món giữa hai tab thì vô hiệu QR và hạ `WAITING_SERVICE` xuống `REVIEW` với `BILL_CHANGED`. Sau khi hủy món, hệ thống không tự settle dù bill hết món chưa giao, vì chỉ chuyển `SERVED` mới kích hoạt reconcile **[Derived]**; `Owner` xử lý tại review.
- **Giao dịch thứ hai:** tab đã có `WAITING_SERVICE`/`REVIEW` mà nhận thêm giao dịch mới thì giao dịch mới thành `REVIEW` `MULTIPLE_TRANSFERS`, kế thừa `waitingStartedAt` từ dòng cũ (có thể `null`), các dòng chờ bị hạ xuống `REVIEW` và QR bị vô hiệu.
- **Khóa gọi món:** nếu tab đang khóa từ lần `WAITING_SERVICE` trước, khóa còn nguyên cho tới khi mọi giao dịch của tab được xử lý. Giao dịch `REVIEW` tạo trực tiếp có `waitingStartedAt = null`; giao dịch mới kế thừa `null` nên khóa không bật dù có `MULTIPLE_TRANSFERS` [Observed].

## 7. Owner review: APPLY và DISMISS

`GET /payment-reviews` và `POST /payment-reviews/:id/resolve` chỉ `Owner` gọi được (`@Roles(StaffRole.OWNER)`); vai trò khác nhận 403. Web chỉ có route `/manage/payment-reviews` (yêu cầu `Owner`) với hai tab “Cần xử lý” và “Sổ giao dịch”; repo không có route `/manage/reconciliation`.

Danh sách chỉ lấy bản ghi `REVIEW`, sắp theo `received_at desc, id desc`, cursor là UUID bản ghi cuối, `limit` 1–50 mặc định 20 và không lọc theo ngày. Mỗi item kèm `billVersion`, `billAmountDueVnd`, `billUnservedItemCount`, `accountMatched` để UI tính điều kiện thao tác. Body resolve gồm `action`, `reason` bắt buộc 1–200 ký tự sau trim và `billVersion` bắt buộc với `APPLY`. UI tắt nút `APPLY` khi `accountMatched = false`, session không `OPEN`, thiếu `billVersion` hoặc thiếu số tiền bill; dialog bắt buộc nhập lý do.

| Hành động | Điều kiện chính                                                                                                             | Kết quả                                                                                                                                                               |
| --------- | --------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `DISMISS` | Bản ghi đang `REVIEW`                                                                                                       | Chuyển `DISMISSED`, lưu `resolvedAt`, `resolvedByMembershipId`, `resolutionNote`; không đóng tab/session, không tạo `Payment`; trả settlement state mới               |
| `APPLY`   | Bản ghi `REVIEW`; có QR liên kết; tab và session `OPEN`; `accountMatched = true`; `billVersion` khớp; tab chưa có `Payment` | Tạo `Payment` `VIETQR` nguồn `MANUAL`, người xác nhận là `Owner`, gắn `sepayTransactionId`; phân loại `EXACT`/`UNDERPAID`/`OVERPAID`; đóng tab/session nguồn `MANUAL` |

- `APPLY` ghi `reconciliationNote = reason` khi không `EXACT`; giao dịch sang `APPLIED` kèm `resolutionNote`; vô hiệu QR; `closedByMembershipId` là `Owner`. `APPLY` không kiểm tra món đã `SERVED`, nên `Owner` có thể ghi nhận thanh toán khi tab còn món chưa giao [Observed].
- Nguồn phải là `MANUAL` vì check constraint `payments_confirmation_source_check` bắt nhánh `SEPAY` có `confirmedByMembershipId` null, `VIETQR`, `EXACT`; `APPLY` có người xác nhận và có thể lệch tiền [Derived]. Unique `payments.tab_id`/`payments.sepay_transaction_id` là chốt cuối; nhờ vậy hai giao dịch thật trên cùng tab vẫn lưu riêng, còn race `P2002` trả `409 Error.PaymentAlreadyExists`.

Lỗi resolve: `404 Error.PaymentReviewNotFound`, `409 Error.PaymentReviewConflict` (không còn `REVIEW`), `409 Error.PaymentReviewNotApplicable` (thiếu điều kiện, session/tab đóng, tài khoản không khả dụng), `409 Error.BillChanged`, `409 Error.PaymentAlreadyExists`, `422 Error.PaymentAmountLimitExceeded`.

## 8. Summary, ledger và cursor

`GET /reconciliation/summary` và `GET /reconciliation/ledger` đều chỉ dành cho `Owner`. Query `from`, `to` dạng `YYYY-MM-DD`, phải có đủ cả hai hoặc không truyền; biên ngày tính theo `Asia/Ho_Chi_Minh` (`+07:00`).

- **Khoản thu trong khoảng:** cộng `Payment` theo `confirmedAt` (số lượng, phải thu, thực nhận, chênh lệch, `EXACT`/`UNDERPAID`/`OVERPAID`, `CASH`/`VIETQR`, `MANUAL`/`SEPAY`).
- **Pending (không lọc ngày):** đếm và cộng tiền giao dịch `WAITING_SERVICE`/`REVIEW`; thêm `pendingQrCount`/`pendingQrAmountVnd` của QR active thuộc tab/session `OPEN`, chưa có `Payment` và chưa có `sepay_transactions` nào. QR chỉ có giao dịch `DISMISSED` không còn được tính là QR chờ **[Derived]**.

Ledger dựng bằng CTE ba nhánh để tránh tính trùng khoản đã xác nhận:

- `PAYMENT`: mọi `Payment`, trạng thái `SUCCESS`, `eventAt = confirmed_at`; kèm dữ liệu giao dịch SePay nếu có.
- `BANK_TRANSACTION`: `sepay_transactions` chưa gắn `Payment`; `APPLIED` hiển thị `SUCCESS`, còn lại giữ trạng thái gốc; `eventAt = received_at`.
- `QR`: QR chưa có `Payment` cho tab và chưa có giao dịch nào; `PENDING` khi session và tab đều `OPEN` và `invalidatedAt` null, ngược lại là `INVALIDATED` (“Hết hiệu lực”); `eventAt = created_at`. QR không có TTL nên không tự hết hạn.

Cursor ledger là JSON `{eventAt, kind, id}` mã hóa base64url, phân trang keyset theo `(event_at, kind, id)` giảm dần; cursor hỏng trả danh sách rỗng. Lọc theo `kind`, `status`, `q` (ILIKE trên `transfer_code`, `payment_reference`, `table_name`, `guest_display_name`, `tab_label`, `provider_transaction_id`); `limit` 1–50 mặc định 20.

## 9. Realtime và UI

Các sự kiện Socket.IO dùng room `restaurant:<id>:staff`, `restaurant:<id>:kitchen`, `restaurant:<id>:owner`, `session:<id>` và `tab:<id>`. `payment.review.changed` chỉ gửi room owner; `payment.confirmed`, `payment.qr.changed`, `payment.settlement.changed` và `bill_tab.closed` gửi staff cùng room tab; `session.closed` gửi staff, session và kitchen. Kitchen không nhận sự kiện `payment.*`. Nguồn emit gồm kết quả webhook, giao món cuối hoặc đổi bill, resolve review và checkout thủ công; webhook trùng không emit. Token và kết nối nằm ở [Xác thực và phân quyền](./architecture-authentication.md).

- Trang `/manage/payment-reviews` gọi proxy `/api/payment-reviews/**` và `/api/reconciliation/**`. Tab “Cần xử lý” liệt kê review; tab “Sổ giao dịch” có bộ lọc, summary và ledger với khoảng ngày mặc định là hôm nay theo giờ HCM. Realtime làm mới query; riêng `payment.review.changed` hiện toast.
- Màn hình đơn hàng của nhân viên hiện toast khi `payment.settlement.changed` báo `WAITING_SERVICE` hoặc `REVIEW`. `CheckoutSessionPanel` hiện cảnh báo “Đã nhận đủ tiền, đang chờ giao đủ món” hoặc “Giao dịch cần chủ quán đối soát” và khóa nút thu/đóng.
- Ở `/guest/menu`, khách thấy banner tương ứng và nút gọi món bị khóa khi `orderingPaused`.

## 10. Giới hạn, vận hành và điểm chưa xác minh

- Các test trong repo dùng payload tổng hợp (`id = 0`, `gateway = 'SePay'` cho payload test); hành vi với webhook SePay thật hay Test mode không xác minh được từ code và test **[Unknown]**.
- Không có scheduler hay job retry cho giao dịch `WAITING_SERVICE` bị kẹt khi không phát sinh lần giao món cuối hoặc khi cấu hình tắt lúc reconcile. Giao dịch đang chờ chỉ được reconcile lại ở lần chuyển `SERVED` tiếp theo; nếu không còn lần giao nào, `Owner` xử lý tại review [Observed]. Không có cron dọn QR hay hết hạn review.
- Không có `audit_logs` riêng cho webhook hay review; bằng chứng nằm ở các trường resolve trên `sepay_transactions` và `Payment` (`reconciliationNote`, `sepayTransactionId`). Không có metric hay alert ngoài log ứng dụng; lỗi ngoài dự kiến trong resolve review được log rồi ném lại [Observed].
- `main.ts` bật `rawBody: true`, `trust proxy: 'loopback'`, helmet và dùng logger pino; không thấy cấu hình body limit hay timeout riêng nên giới hạn thực tế phụ thuộc Express mặc định **[Unknown]**. Throttler toàn cục là 60 request/phút và 200 request/2 phút theo IP; không thấy `@SkipThrottle` trên webhook nên webhook cũng chịu giới hạn này **[Derived]**.
- Test còn thiếu các ca từng trường cấu hình sai, `subAccount` khác rỗng, gateway khác hoa/thường, nhiều mã `SQ` khác nhau trong cùng nội dung, payload vượt giới hạn, cursor ledger hỏng, `APPLY` khi bill đổi giữa chừng, `DISMISS` sau khi tab đóng, hai `resolveReview` đồng thời và kiểm soát quyền `Owner` trên web UI.

## 11. Test và nguồn đối chiếu

`apps/api/test/checkout.e2e-spec.ts` là bộ test chính:

- Cấu hình, chữ ký HMAC, API key alias, ba đường dẫn, payload test/out; `WAITING_SERVICE`, khóa gọi món, chặn thu hai lần, tự settle khi giao món cuối, retry webhook trùng và khóa chỉ theo tab đang trả sớm (tab khác vẫn gọi/tự trả bình thường).
- Đổi bill chuyển `REVIEW`, chỉ `Owner` list/resolve, validate lý do, `DISMISS` mở lại gọi món; `APPLY` lệch tiền ghi nguồn `MANUAL`.
- Hai giao dịch thật và giữ khóa; mã quán khác hoặc mã lạ không ảnh hưởng quán khác; race webhook–giao món cuối, race thủ công–webhook; summary/ledger/filter/cursor, 403 cho `Employee`; pending SePay tách khỏi ca thu ngân và `confirmedAt` tính sau khi chờ khóa restaurant.

`apps/api/test/reports.e2e-spec.ts` kiểm tra doanh thu theo `Payment`; file này và `apps/api/test/service-flow.e2e-spec.ts` chỉ dọn `sepay_transactions` trong `afterAll`, không có ca SePay riêng; `apps/api/test/tenant-isolation.e2e-spec.ts` không có case SePay nào. Web chỉ có `apps/web/tests/order-realtime-connection.test.mjs` kiểm tra chuyển tiếp `payment.confirmed`, `payment.qr.changed`, `payment.settlement.changed`, `payment.review.changed` (khoảng dòng 236–328); chưa có test UI cho `payment-reviews`, ledger hay checkout. Nguồn đối chiếu:

- SePay: `apps/api/src/routes/sepay/*`; `apps/api/src/shared/payment/sepay-config.ts`, `sepay-signature.ts`, `settlement.ts`, `bill-fingerprint.ts`; env ở `apps/api/src/shared/config.ts` và `apps/api/.env.example`.
- Đơn hàng, checkout, reconciliation: `apps/api/src/routes/orders/orders.repo.ts`, `orders.service.ts`, `orders.error.ts`; `apps/api/src/routes/checkout/checkout.repo.ts`, `checkout.error.ts`; `apps/api/src/routes/reconciliation/*`; DTO chung ở `packages/shared/src/checkout.ts`, `reconciliation.ts`, `realtime.ts`.
- Schema, realtime, web: `apps/api/prisma/schema.prisma`; migration `apps/api/prisma/migrations/20261221000000_sepay_reconciliation/migration.sql` và `20261227000000_add_bill_tabs/migration.sql`; `apps/api/src/routes/realtime/realtime.gateway.ts`; `apps/api/src/main.ts`, `app.module.ts`; `apps/web/src/app/manage/payment-reviews/**`, `apps/web/src/app/api/payment-reviews/**`, `apps/web/src/app/api/reconciliation/**`, `apps/web/src/app/manage/orders/_components/checkout-session-panel.tsx`, `apps/web/src/app/manage/orders/orders-view.tsx`, `apps/web/src/app/guest/menu/guest-menu-view.tsx`, `apps/web/tests/order-realtime-connection.test.mjs`.
