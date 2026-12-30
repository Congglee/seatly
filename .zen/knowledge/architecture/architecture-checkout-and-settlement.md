---
title: Checkout thủ công và vòng đời QR VietQR trong Seatly
type: knowledge
status: active
updated: 2026-12-30
last_verified: 2026-12-30
---

# Checkout thủ công và vòng đời QR VietQR trong Seatly

> TL;DR: Mỗi `BillTab` là một hóa đơn riêng và nhân viên (`Owner`/`Employee`) chốt bằng `CASH` hoặc `VIETQR` sau khi tự đối chiếu số tiền thực nhận. QR VietQR gắn với đúng tab, đúng số tiền và một `transferCode` duy nhất; QR cũ bị vô hiệu khi bill đổi, tài khoản nhận tiền đổi hoặc tab đóng. Khách báo chuyển khoản chỉ là tín hiệu để nhân viên kiểm tra, không tự tạo `Payment` và không tự khóa gọi món.

Mô tả hành vi bên dưới là **[Observed]** từ code và test. Hệ quả suy ra từ code ghi **[Derived]**; điểm chưa xác minh ghi **[Unknown]**.

## 1. Hóa đơn của tab

Hóa đơn lấy từ `checkout.repo.ts` gồm các `OrderItem` chưa bị hủy hoặc từ chối (`status notIn ['CANCELLED', 'REJECTED']`), sắp theo `createdAt` tăng dần, kèm option sắp theo `sortOrder`. Giá trị từng dòng là `lineTotalVnd = unitPriceVnd * quantity`; `amountDueVnd` bằng tổng các dòng, `itemCount` bằng tổng `quantity`. Tên món, đơn giá và tên option là bản chụp tại lúc gọi món; option không có giá riêng nên không cộng thêm.

Món có `isUnserved = status !== 'SERVED'` và được cộng vào `unservedItemCount`. UI nhân viên cảnh báo số món chưa giao nhưng vẫn cho xác nhận thủ công. Chỉ luồng SePay tự động (webhook hoặc giao món cuối) mới hoãn chốt vì còn món chưa `SERVED`; `Owner` dùng `APPLY` review không bị điều kiện này chặn. Cấu trúc bảng nằm ở [schema-sessions.md](./database/schema-sessions.md) và [schema-service-payment-audit.md](./database/schema-service-payment-audit.md).

## 2. `billVersion` và `billFingerprint`

Hai giá trị đều là SHA-256 hex trên các item của tab đã lọc, sắp theo `id`, nhưng phục vụ hai mục đích khác nhau:

| Trường | Thành phần hash | Đổi khi nào | Dùng để |
| --- | --- | --- | --- |
| `billVersion` | `[id, quantity, unitPriceVnd, status]` | Đổi món, số lượng, giá hoặc trạng thái món | `GET /tabs/:tabId/bill` trả về; `POST /tabs/:tabId/payment` và `APPLY` review SePay gửi kèm để chặn ghi đè bill cũ (lệch trả `409 Error.BillChanged`) |
| `billFingerprint` | `[id, quantity, unitPriceVnd]` | Chỉ đổi khi món, số lượng hoặc giá thay đổi | Lưu trên `PaymentQr`; dùng để tái sử dụng QR và đối chiếu giao dịch SePay |

Hệ quả **[Derived]**: bếp chuyển món từ `PREPARING` sang `READY` làm `billVersion` đổi dù số tiền giữ nguyên, nên form checkout đang mở sẽ gặp `Error.BillChanged` khi xác nhận. Ngược lại `billFingerprint` và QR vẫn tái sử dụng được vì bỏ qua `status`.

## 3. Tạo QR VietQR

`POST /tabs/:tabId/payment-qr` dành cho `Owner` và `Employee`. Transaction khóa session bằng `FOR UPDATE` và restaurant bằng `FOR NO KEY UPDATE` (xem [pattern-nestjs-concurrency-and-locking.md](../nestjs/pattern-nestjs-concurrency-and-locking.md)), rồi kiểm tra:

- Session và tab phải `OPEN`.
- Tab không có giao dịch SePay ở `WAITING_SERVICE`/`REVIEW`; nếu có trả `409 Error.PaymentUnderReview`.
- `0 < amountDueVnd <= 2_147_483_647` (`MAX_VND_AMOUNT`); bằng 0 trả `422 Error.PaymentQrAmountInvalid`, vượt giới hạn trả `422 Error.PaymentAmountLimitExceeded`.
- `restaurant_payment_account` phải tồn tại và `isEnabled = true`; nếu không trả `422 Error.PaymentAccountUnavailable`.

Trước khi tạo mới, hệ thống thử tái sử dụng QR active khi đủ ba điều kiện:

- QR có `transferCode`.
- Cùng `billFingerprint` và `amountVnd`.
- Payload dựng lại từ tài khoản hiện tại trùng payload cũ.

Khi tái sử dụng, repository trả `created: false`; response HTTP không có cờ này và service chỉ dựa vào đó để quyết định có emit `payment.qr.changed` hay không. Nếu cần tạo hoặc xoay QR mà tab đã có bất kỳ QR nào từng được báo chuyển (`transferReportedAt` khác `null`), yêu cầu bị chặn bằng `409 Error.PaymentQrTransferPending`, kể cả lúc bill đã đổi.

Khi tạo mới, QR active cũ bị gán `invalidatedAt`. `version` tăng theo `max(version) + 1`, unique theo `(tab_id, version)`. `transferCode` có dạng `SQ` + 12 ký tự hex viết hoa, unique toàn bảng, sinh tối đa 5 lần rồi ném lỗi nếu vẫn trùng. QR cũ chưa có `transferCode` (dữ liệu legacy) dùng `BillTab.paymentReference` theo dạng `SL[0-9A-F]{12}`. Partial unique index `payment_qrs_one_active` bảo đảm mỗi tab có tối đa một QR chưa bị vô hiệu lực (xem [schema-constraints.md](./database/schema-constraints.md)).

Payload EMV TLV trong `vietqr.util.ts` gồm ba cụm:

- Định danh và merchant: `00=01`, `01=12`, `38` gồm `00=A000000727`, `01` chứa beneficiary (`00=bankBin`, `01=accountNumber`), `02=QRIBFTTA`.
- Tiền và địa chỉ: `52=0000`, `53=704`, `54=amountVnd`, `58=VN`, `59` là tên chủ tài khoản đã chuẩn hóa ASCII tối đa 25 ký tự, `60=HANOI`.
- Nội dung và kiểm tra: `62` với subtag `08` là `paymentReference` cắt còn 25 ký tự; `63` chứa CRC16-CCITT-FALSE.

## 4. Vòng đời QR và sự kiện làm mất hiệu lực

```mermaid
flowchart LR
  A["QR active, tab chưa từng có báo chuyển"] -->|"Khách báo chuyển khoản"| B["QR đã báo chuyển (transferReportedAt)"]
  A -->|"Bill đổi, đổi tài khoản, đóng tab, SePay REVIEW"| C["QR mất hiệu lực (invalidatedAt)"]
  B -->|"Bill đổi, xác nhận tay, SePay auto-settle, đóng tab"| D["QR mất hiệu lực, tab đã từng có báo chuyển"]
  C -->|"Tạo QR mới"| A
  D -->|"Tab còn mở, cần tạo QR mới"| E["409 Error.PaymentQrTransferPending"]
```

Bảng sự kiện làm QR active mất hiệu lực:

| Sự kiện | Điều kiện / hành vi | Realtime |
| --- | --- | --- |
| Khách gửi batch gọi món mới | Ghi nhận batch, vô hiệu lực QR active của tab; giao dịch SePay `WAITING_SERVICE` bị hạ xuống `REVIEW` với lý do `BILL_CHANGED` | `order.batch.created` và `payment.qr.changed` (`invalidated`) |
| Món chuyển `CANCELLED` hoặc `REJECTED` | Vô hiệu lực QR active của tab; giao dịch SePay `WAITING_SERVICE` của tab bị hạ xuống `REVIEW` với lý do `BILL_CHANGED` | `payment.qr.changed` (`invalidated`); nếu có giao dịch SePay bị hạ thì thêm `payment.settlement.changed` và `payment.review.changed` |
| Chuyển món giữa hai tab | Vô hiệu lực QR của cả tab nguồn và tab đích; giao dịch SePay `WAITING_SERVICE` của cả hai tab bị hạ xuống `REVIEW` với lý do `BILL_CHANGED` | `payment.qr.changed` cho từng tab bị ảnh hưởng, `payment.settlement.changed` cho cả hai tab và `payment.review.changed` nếu có |
| Đổi cấu hình tài khoản nhận tiền | Bị chặn nếu có QR đã báo chuyển ở tab/session đang mở hoặc giao dịch SePay chưa xong (`409 Error.PaymentQrTransferPending` / `409 Error.PaymentUnderReview`); nếu hợp lệ thì vô hiệu lực mọi QR active của quán | `payment.qr.changed` cho từng QR |
| Xác nhận thanh toán hoặc đóng không thu | Vô hiệu lực QR active của tab | `payment.qr.changed` và `bill_tab.closed` |
| SePay tạo review hoặc auto-settle | Vô hiệu lực QR active khi giao dịch mã QR lỗi, không khớp hoặc có nhiều giao dịch; `resolveReview` với `APPLY` cũng vô hiệu lực QR | Luồng webhook/reconcile emit `payment.qr.changed` khi QR bị vô hiệu lực; resolve `APPLY` vô hiệu QR trong DB nhưng không emit `payment.qr.changed`, chỉ emit `payment.review.changed` cùng sự kiện settlement/đóng tab nếu có |

`PaymentQr` không có trường `expiresAt` và không có cron dọn QR; QR chỉ mất hiệu lực qua các sự kiện trên **[Observed]**.

## 5. Khách báo chuyển khoản

`POST /guest/tabs/:tabId/payment-qr/:qrId/report-transfer` đi qua `GuestSessionGuard` (xem [architecture-authentication.md](./architecture-authentication.md)). Endpoint chỉ ghi `transferReportedAt` lên QR đang active của tab, không tạo `Payment` và không tạm dừng gọi món. Request cũng bị chặn khi tab có giao dịch SePay `WAITING_SERVICE`/`REVIEW` (`409 Error.PaymentUnderReview`), khi tab hoặc session đã đóng (`409 Error.BillTabClosed`/`Error.SessionClosed`), hoặc khi quán không `ACTIVE` (`403 Error.RestaurantSuspended`).

Gọi lần hai trên cùng QR thì repository trả `changed: false` — response HTTP là `BillTabPaymentQrDTO`, không chứa cờ này — và service không emit lại sự kiện. QR đã bị vô hiệu lực hoặc không thuộc tab trả `404 Error.PaymentQrNotFound`.

`GET /tabs/:tabId/payment-qr` (nhân viên) và `GET /guest/tabs/:tabId/payment-qr` (khách) trả `qr` khi `settlementStatus = UNCONFIRMED` và tab/session còn mở, kèm `pendingTransfer` là QR báo chuyển gần nhất, `paymentReference`, `settlementStatus` và `orderingPaused`.

## 6. Xác nhận thanh toán thủ công

`POST /tabs/:tabId/payment` chỉ cho `Owner` và `Employee`. Transaction khóa session `FOR UPDATE`, restaurant `FOR NO KEY UPDATE`, rồi kiểm tra session/tab `OPEN` và không có giao dịch SePay `WAITING_SERVICE`/`REVIEW` (`409 Error.PaymentUnderReview`). Các điều kiện tiếp theo:

- `billVersion` phải khớp bill hiện tại, nếu không trả `409 Error.BillChanged`.
- `amountDueVnd` không vượt `MAX_VND_AMOUNT`. Trạng thái đối chiếu tính từ `amountReceivedVnd` thành `EXACT`, `UNDERPAID` hoặc `OVERPAID`; thiếu hoặc thừa tiền bắt buộc có `reconciliationNote`, còn `EXACT` không được có ghi chú (`422 Error.ReconciliationNoteRequired` / `Error.ReconciliationNoteNotAllowed`).
- Với `CASH`, chỉ cần các điều kiện chung.
- Với `VIETQR`, tab phải có QR active hoặc `pendingTransfer`; thiếu cả hai trả `422 Error.PaymentQrRequired`.
- Với `VIETQR`, QR active phải đúng `amountVnd` khi không có `pendingTransfer`; lệch trả `409 Error.PaymentQrInvalid`.
- Với `VIETQR`, tài khoản nhận tiền phải đang bật; nếu không trả `422 Error.PaymentAccountUnavailable`. Khách không bắt buộc bấm báo chuyển khoản.

Mỗi lần xác nhận tạo `Payment` với `confirmationSource = MANUAL` rồi vô hiệu lực QR active. `payments.tab_id` unique là chốt cuối và lỗi `P2002` được đổi thành `409 Error.PaymentAlreadyExists`. Do đã khóa session, request thua trong race thường thấy tab/session đã `CLOSED` và nhận `409 Error.BillTabClosed`/`Error.SessionClosed` trước khi chạm unique.

Sau đó `finalizeBillTabClose` đặt tab `CLOSED` với `closeReason = PAYMENT_CONFIRMED` và hủy các `ServiceRequest` `PENDING`/`ACKNOWLEDGED` của tab. Nếu session còn tab `OPEN` thì session vẫn `OPEN`. Nếu hết tab thì session chuyển `CLOSED`, với `closeReason = PAYMENT_CONFIRMED` khi có ít nhất một tab đã trả tiền, ngược lại là `ABANDONED_UNPAID`, và hủy nốt request còn lại của session.

## 7. `ABANDONED_UNPAID` và báo cáo

`POST /tabs/:tabId/abandon` cũng dành cho `Owner`/`Employee` và bị chặn bởi `409 Error.PaymentUnderReview` nếu còn giao dịch SePay chưa xử lý. Thao tác không tạo `Payment`, chỉ vô hiệu lực QR và dùng chung `finalizeBillTabClose` với `closeReason = ABANDONED_UNPAID`, `closeSource = MANUAL`.

Báo cáo đếm các tab này riêng theo `closeReason`, ghi `amountReceivedVnd` bằng 0 và không cộng vào doanh thu. Doanh thu lấy từ `Payment` theo `confirmedAt` trong ngày `Asia/Ho_Chi_Minh` và cộng `amountReceivedVnd` (xem [rules-business-rules.md](../domain/rules-business-rules.md)).

## 8. Giao điểm với SePay

Chi tiết webhook, khớp giao dịch và review nằm ở [SePay reconciliation](./architecture-sepay-reconciliation.md). Với checkout thủ công, có bốn điểm chạm **[Observed]**:

- QR tạo mới có `transferCode` và `billFingerprint` để đối chiếu giao dịch ngân hàng.
- Giao dịch khớp tiền khi tab còn món chưa `SERVED` được giữ ở `WAITING_SERVICE`, đặt `orderingPaused = true` trên tab đó (gọi món trả `409 Error.OrderingPaused`) và được đối chiếu lại khi món cuối cùng chuyển `SERVED`.
- Giao dịch không khớp hoặc cần xem xét chuyển sang `REVIEW`; chỉ `Owner` được list và resolve.
- Các thao tác thu/đóng trên tab có giao dịch `WAITING_SERVICE`/`REVIEW` đều bị chặn: tạo QR, xác nhận thanh toán, đóng không thu và đổi cấu hình tài khoản; UI khóa nút thu/đóng khi `settlementStatus` ở hai trạng thái này (xem [reference-feature-catalog.md](../product/reference-feature-catalog.md)). API vẫn cho phép hủy/reject món và chuyển món, nhưng dialog checkout khóa nút Huỷ món/Đóng không thu; các thao tác này đẩy giao dịch SePay `WAITING_SERVICE` liên quan sang `REVIEW`.

## 9. Lỗi HTTP chính

Body lỗi trả message `Error.*`; các mã in hoa như `PAYMENT_QR_TRANSFER_PENDING` chỉ là `CheckoutDomainErrorCode` nội bộ, không xuất hiện trong response.

| HTTP | Message HTTP | Ngữ cảnh chính |
| --- | --- | --- |
| 404 | `Error.PaymentQrNotFound` | Báo chuyển khoản cho QR đã vô hiệu lực hoặc không thuộc tab |
| 404 | `Error.BillTabNotFound` | Không tìm thấy tab thuộc quán |
| 409 | `Error.PaymentAlreadyExists` | Tab đã có `Payment`, kể cả chốt cuối `payments_tab_id_key` |
| 409 | `Error.PaymentQrTransferPending` | Cần tạo/xoay QR mới hoặc đổi tài khoản khi đã có QR báo chuyển chưa xử lý |
| 409 | `Error.PaymentUnderReview` | Tab có giao dịch SePay `WAITING_SERVICE`/`REVIEW` (tạo QR, xác nhận, đóng không thu, báo chuyển khoản, đổi tài khoản) |
| 409 | `Error.BillChanged` | `billVersion` lệch khi xác nhận thanh toán hoặc khi `Owner` `APPLY` review |
| 409 | `Error.PaymentQrInvalid` | Xác nhận `VIETQR` khi QR active không khớp số tiền phải thu và chưa có `pendingTransfer` |
| 409 | `Error.BillTabClosed` / `Error.SessionClosed` | Tab hoặc session đã đóng |
| 403 | `Error.RestaurantSuspended` | Quán không `ACTIVE`, gặp khi khách báo chuyển khoản |
| 422 | `Error.ReconciliationNoteRequired` / `Error.ReconciliationNoteNotAllowed` | Thu thiếu hoặc thừa so với hóa đơn nhưng không nhập lý do, hoặc thu đủ mà vẫn gửi lý do |
| 422 | `Error.PaymentAccountUnavailable` | Tài khoản nhận tiền chưa cấu hình hoặc đang tắt |
| 422 | `Error.PaymentQrRequired` | Xác nhận `VIETQR` khi chưa có QR lẫn báo chuyển khoản |
| 422 | `Error.PaymentQrAmountInvalid` / `Error.PaymentAmountLimitExceeded` | Tạo QR cho bill 0 đồng; tạo QR, xác nhận thanh toán hoặc `APPLY` review vượt `MAX_VND_AMOUNT` |

## 10. Realtime và UI

Ma trận đầy đủ các event và room nằm ở [Realtime sync](./architecture-realtime-sync.md) (xem thêm [pattern-nextjs-realtime-socketio.md](../nextjs/pattern-nextjs-realtime-socketio.md)). `payment.confirmed`, `payment.qr.changed`, `payment.settlement.changed` và `bill_tab.closed` gửi tới room staff và room tab của khách. `session.closed` gửi tới staff, session và kitchen; `payment.review.changed` chỉ tới room owner. Kitchen không nhận sự kiện `payment.*`.

Ở phía khách, `/guest/orders` hiển thị `GuestPaymentQrPanel` với nút “Tôi đã chuyển khoản”; panel ẩn QR khi `settlementStatus` khác `UNCONFIRMED`. Khi tab đóng có thanh toán, màn hình khách dùng hook `useGuestSessionOutcome` (render `GuestPaymentSuccess`) để lấy kết quả qua route BFF `GET /api/guest/payment-result` hoặc xử lý sự kiện realtime `payment.confirmed`/`bill_tab.closed`/`session.closed` (xem [pattern-nextjs-route-handlers-and-bff.md](../nextjs/pattern-nextjs-route-handlers-and-bff.md)).

Ở phía nhân viên, `CheckoutSessionDialog` chứa `CheckoutSessionPanel`: chọn `CASH`/`VIETQR`, tạo hoặc tạo lại QR, nhập số tiền thực nhận, nhập lý do khi thiếu/thừa, đóng nhóm không thu tiền. Khi xác nhận, form gửi `billVersion` hiện tại; nếu lỗi thì gọi refetch bill.

## 11. Giới hạn và điểm cần biết

- Sau khi khách báo chuyển khoản, tab có QR mang `transferReportedAt` nên không thể tạo/xoay QR mới cho tới khi tab được xác nhận hoặc đóng (nếu bill chưa đổi thì QR hiện tại vẫn được tái sử dụng). `resolveReview` nhánh `DISMISS` không xóa `transferReportedAt`, nên tab còn mở vẫn bị `409 Error.PaymentQrTransferPending` khi cần tạo QR mới **[Observed]**.
- Chưa có split bill, refund hoặc hoàn tiền qua ngân hàng trong luồng checkout này **[Observed]**.
- `CheckoutSessionPanel` có gọi refetch bill khi xác nhận lỗi; web chưa có test cho luồng checkout/UI (chỉ có unit test kết nối realtime trong `apps/web/tests/order-realtime-connection.test.mjs`), nên hành vi phục hồi UI khi `Error.BillChanged` giữa lúc đang thao tác vẫn là **[Unknown]**.

## 12. Nguồn đối chiếu

- Checkout API: `apps/api/src/routes/checkout/checkout.repo.ts`, `checkout.service.ts`, `checkout.controller.ts`, `checkout.error.ts`, `bill-version.util.ts`, `vietqr.util.ts`; DTO dùng chung ở `packages/shared/src/checkout.ts`.
- Thanh toán và khóa: `apps/api/src/shared/payment/settlement.ts`, `bill-fingerprint.ts`; `apps/api/src/routes/orders/orders.repo.ts`, `orders.service.ts`; `apps/api/src/routes/sepay/sepay.service.ts`, `sepay.repository.ts` (chỉ các điểm chạm nêu trên).
- Dữ liệu và realtime: `apps/api/prisma/schema.prisma`, migration `apps/api/prisma/migrations/20261227000000_add_bill_tabs/migration.sql`, `apps/api/src/routes/realtime/realtime.gateway.ts`, `packages/shared/src/realtime.ts`.
- Web: `apps/web/src/app/manage/orders/_components/checkout-session-panel.tsx`, `apps/web/src/app/guest/orders/_components/guest-payment-qr-panel.tsx`, `apps/web/src/hooks/use-guest-session-outcome.ts`, `apps/web/src/components/guest-payment-success.tsx`, `apps/web/src/app/api/guest/payment-result/route.ts`, `apps/web/src/queries/use-vietqr.ts`; test kết nối realtime ở `apps/web/tests/order-realtime-connection.test.mjs`.
- Test API: `apps/api/test/checkout.e2e-spec.ts`, `reports.e2e-spec.ts`, `service-flow.e2e-spec.ts`, `tenant-isolation.e2e-spec.ts`, `guardrails.e2e-spec.ts`.
