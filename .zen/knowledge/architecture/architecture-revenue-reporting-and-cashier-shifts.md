---
title: Doanh thu, báo cáo và ca thu ngân trong Seatly
type: knowledge
status: active
updated: 2026-12-30
last_verified: 2026-12-30
---

# Doanh thu, báo cáo và ca thu ngân trong Seatly

> TL;DR: Seatly ghi doanh thu từ `Payment` đã xác nhận và lấy `amountReceivedVnd` theo `confirmedAt`. Báo cáo Owner, ca thu ngân và sổ đối soát cùng đọc dữ liệu đó nhưng chia thời gian theo ba cách khác nhau, nên số liệu có thể lệch nhau một cách hợp lệ.

Hành vi dưới đây là **[Observed]** từ code, schema và test hiện tại. Phần suy ra từ code ghi **[Derived]**; điểm chưa xác minh ghi **[Unknown]**. Checkout thủ công nằm ở [Checkout thủ công và vòng đời QR](./architecture-checkout-and-settlement.md), còn webhook, `WAITING_SERVICE` và `REVIEW` nằm ở [SePay reconciliation](./architecture-sepay-reconciliation.md).

## 1. Một khoản thu, ba góc nhìn

`Payment` là khoản thu duy nhất của một tab thanh toán. Quan hệ giữa tab và phiên bàn nằm ở [Phiên bàn và nhiều tab thanh toán](./architecture-table-sessions-and-tabs.md). Hệ thống tạo `Payment` khi nhân viên xác nhận thủ công hoặc khi SePay tự chốt; tab bỏ về không tạo `Payment`.

```mermaid
flowchart LR
  P["Payment đã xác nhận"] -->|"confirmedAt theo ngày HCM"| R["Báo cáo Owner /manage/dashboard"]
  P -->|"confirmedAt trong cửa sổ ca"| S["Ca thu ngân /manage/cashier-shifts"]
  P -->|"một dòng PAYMENT"| L["Sổ đối soát /manage/payment-reviews?tab=ledger"]
  T["SepayTransaction chưa có Payment"] -.->|"chưa tính doanh thu"| S
  T -->|"dòng BANK_TRANSACTION"| L
```

Các trường chính của `Payment`:

- Phương thức và số tiền: `method` (`CASH`/`VIETQR`), `amountDueVnd`, `amountReceivedVnd`.
- Phạm vi và liên kết: `sessionId`, `tabId` (unique nên mỗi tab có tối đa một khoản thu), `sepayTransactionId` (unique).
- Đối chiếu và xác nhận: `reconciliation`, `reconciliationNote`, `confirmedAt`, `confirmedByMembershipId` (có thể `null`), `confirmationSource` (`MANUAL`/`SEPAY`).

Cấu trúc cột và constraint nằm ở [schema dịch vụ, thanh toán và audit](./database/schema-service-payment-audit.md) và [schema constraints](./database/schema-constraints.md).

- `reconciliation` là `EXACT` khi nhận đủ, `UNDERPAID` khi nhận thiếu và `OVERPAID` khi nhận thừa. `EXACT` không được có ghi chú; thiếu hoặc thừa bắt buộc có `reconciliationNote`. API và DB đều kiểm tra quy tắc này.
- Nguồn `SEPAY` chỉ hợp lệ với `VIETQR`, `EXACT`, `amountDueVnd = amountReceivedVnd > 0`, không có người xác nhận và có `sepayTransactionId`. Luồng SePay tự động tạo đúng dạng này.
- `Owner` dùng `APPLY` cho giao dịch `REVIEW` lại tạo `Payment` nguồn `MANUAL`, có thể `UNDERPAID`/`OVERPAID` kèm lý do.
- Doanh thu báo cáo là tổng `amountReceivedVnd` của các `Payment` theo `confirmedAt`, không dùng `amountDueVnd`. Tab đóng với `closeReason = ABANDONED_UNPAID` không có `Payment`; báo cáo tính riêng giá trị các món chưa `CANCELLED`/`REJECTED`, ghi `amountReceivedVnd = 0` và không cộng vào doanh thu.
- `SepayTransaction` ở `WAITING_SERVICE` hoặc `REVIEW` chưa gắn `Payment` nên chưa phải doanh thu. Sổ đối soát hiển thị giao dịch này thành dòng `BANK_TRANSACTION` riêng cho tới khi có `Payment` liên kết; giao dịch `DISMISSED` không có `Payment` vẫn còn dòng `BANK_TRANSACTION`.
- Schema chưa có model cho đặt cọc, hoàn tiền hay thu/chi tiền mặt giữa ca [Observed].

## 2. Báo cáo Owner và dashboard

API báo cáo hiện chỉ có `GET /reports/overview`, giới hạn cho `Owner`. Chưa có `/reports/daily`, endpoint top món riêng hay xuất CSV/Excel. `/reconciliation/summary` và `/reconciliation/ledger` là module riêng, cũng chỉ cho `Owner`. Trên web, màn hình là `/manage/dashboard`; không có route `/manage/reports`.

`from` và `to` là bắt buộc, đúng định dạng `YYYY-MM-DD`, là ngày hợp lệ và `from <= to`. Query dùng schema strict nên trường lạ cũng bị từ chối; thiếu, sai định dạng hoặc đảo ngược trả `422`. Kỳ báo cáo là khoảng nửa mở `[from 00:00, to+1 00:00)` theo `Asia/Ho_Chi_Minh`. UI mặc định chọn ngày hôm nay theo giờ Việt Nam.

| Trường trong `summary` | Cách tính hoặc ý nghĩa |
| --- | --- |
| `revenueVnd` | Tổng `amountReceivedVnd` của các `Payment` có `confirmedAt` trong kỳ |
| `paidSessionCount` | Số `Payment`, tức số lượt thanh toán theo tab; không phải số session bàn |
| `closedSessionCount` | Số `Session` có `status = CLOSED` và `closedAt` trong kỳ |
| `averageRevenuePerPaidSessionVnd` | `Math.round(revenueVnd / paidSessionCount)`, bằng 0 khi chưa có khoản thu |
| `openSessionCount` | Số session đang `OPEN` tại thời điểm gọi, không phụ thuộc kỳ |
| `pendingItemCount` | Tổng `quantity` món `PENDING`/`ACCEPTED`/`PREPARING` thuộc session và tab đang `OPEN`; cũng là snapshot hiện tại |

- `dailyRevenue` có đủ mọi ngày trong kỳ, ngày không có khoản thu được điền 0. Mỗi khoản thu được xếp vào ngày `Asia/Ho_Chi_Minh` của `confirmedAt`.
- `reconciliation[]` luôn có bốn dòng cố định: `EXACT`, `UNDERPAID`, `OVERPAID` lấy từ `Payment`; `ABANDONED_UNPAID` lấy từ `BillTab` đóng trong kỳ. Với ba trạng thái đầu, `sessionCount` là số khoản thanh toán/tab; với `ABANDONED_UNPAID`, đó là số tab bỏ về.

`topDishes` lấy tối đa 5 món, sắp theo tổng số lượng giảm dần rồi theo tên. Truy vấn loại món `CANCELLED`/`REJECTED` và chỉ tính session `CLOSED` có `closedAt` trong kỳ. Vì không lọc thêm `closeReason`, danh sách có thể gồm cả món của session `ABANDONED_UNPAID` [Derived].

Các truy vấn báo cáo là đọc Prisma thuần, dựa trên index `payments_revenue_by_day`, `sessions_tenant_closed_at` và `bill_tabs_tenant_closed_at`.

## 3. Ca thu ngân: mở, đóng và quyền

Mỗi quán có tối đa một ca `OPEN`, dùng chung cho cả quán. DB bảo đảm bằng partial unique index `cashier_shifts_one_open_per_restaurant`; constraint cũng kiểm tra `totalRevenueVnd = cashRevenueVnd + transferRevenueVnd`, `expectedCashVnd = openingCashVnd + cashRevenueVnd` và trạng thái `OPEN`/`CLOSED` khớp với các trường chốt ca.

```mermaid
stateDiagram-v2
  [*] --> OPEN: POST mở ca
  OPEN --> CLOSED: POST chốt ca
  CLOSED --> [*]
```

API gồm `GET /cashier-shifts/current`, `POST /cashier-shifts/open`, `POST /cashier-shifts/:id/close` và `GET /cashier-shifts` cho `Owner` và `Employee`. `Kitchen` nhận `403`, chưa đăng nhập nhận `401`. UI tương ứng là `/manage/cashier-shifts`.

Quyền đóng ca do `canClose` quyết định: ca phải `OPEN` và người dùng là `Owner` hoặc chính người mở ca. Server kiểm tra lại điều kiện này. Xem thêm [xác thực và phân quyền](./architecture-authentication.md) và [quy tắc nghiệp vụ](../domain/rules-business-rules.md).

- **Mở ca:** không ràng buộc giờ hay doanh thu. Chỉ cần quán `ACTIVE` và chưa có ca `OPEN`. Transaction khóa dòng `restaurants` bằng `FOR UPDATE`, rồi kiểm tra ca hiện có; trùng unique hoặc lỗi `P2002` trả `409 Error.CashierShiftAlreadyOpen`. `openingCashVnd` là số nguyên từ 0 đến `MAX_VND_AMOUNT` (`2_147_483_647`).
- **Đóng ca:** cũng không ràng buộc giờ hay doanh thu. Bắt buộc có `countedCashVnd`. Chênh lệch khác 0 bắt buộc có lý do; chênh lệch bằng 0 cấm gửi lý do. `expectedCashVnd` hoặc `totalRevenueVnd` vượt `MAX_VND_AMOUNT` trả `422`. Ca không tồn tại hoặc khác quán trả `404`; ca đã đóng trả `409`; người không phải người mở ca và không phải `Owner` nhận `403`; quán bị tạm dừng trả `403`.
- **Lịch sử:** chỉ trả ca `CLOSED`. `Employee` chỉ thấy ca mình mở, `Owner` thấy tất cả. Sắp theo `openedAt` giảm dần rồi `id` giảm dần; `limit` từ 1 đến 50, mặc định 20.

Không có API sửa, xóa hay mở lại ca đã chốt. Chưa có ngưỡng chênh lệch tiền mặt, luồng duyệt riêng hay bàn giao tiền mặt [Observed]. `AuditEntityType` cũng chưa có loại cho `Payment` hoặc ca thu ngân, nên hai luồng này chưa ghi `AuditLog` [Observed].

## 4. Công thức, cửa sổ thời gian và SePay chờ

| Giá trị | Cách tính |
| --- | --- |
| `cashRevenueVnd` | Tổng `amountReceivedVnd` của `Payment` có `method = CASH` và `confirmedAt` trong `[openedAt, endAt]` |
| `transferRevenueVnd` | Tương tự với `method = VIETQR` |
| `totalRevenueVnd` | `cashRevenueVnd + transferRevenueVnd` |
| `expectedCashVnd` | `openingCashVnd + cashRevenueVnd` |
| `cashDifferenceVnd` | `countedCashVnd - expectedCashVnd` |
| `paymentCount` | Số `Payment` `CASH`/`VIETQR` trong cửa sổ ca |

- Khi xem ca `OPEN`, `endAt = now`. Khi chốt ca, `endAt = closedAt` và các tổng cùng `paymentCount` được lưu thành snapshot trên bảng ca.
- `Payment` không có `shiftId`; khoản thu gắn với ca hoàn toàn qua `confirmedAt` [Observed]. Khoản thu xác nhận lúc không có ca mở hoặc giữa hai ca không thuộc ca nào [Derived].
- Cửa sổ ca dùng cả hai đầu mút `[openedAt, endAt]`. Nếu `closedAt` của ca trước trùng chính xác `openedAt` của ca sau, một khoản thu có thể bị tính ở cả hai ca [Derived, trường hợp rất hẹp].
- Không có API backdate `confirmedAt`; test chỉ sửa trực tiếp DB để tạo dữ liệu biên.

`pendingSepay` đếm các `SepayTransaction` ở `WAITING_SERVICE` hoặc `REVIEW` có `receivedAt` trong `[openedAt, now]`, trả về `count` và tổng `amountVnd`.

- Khoản chờ không cộng vào `transferRevenueVnd`, `totalRevenueVnd` hay `paymentCount` và không chặn chốt ca; UI chỉ hiển thị cảnh báo.
- Test xác nhận chốt ca khi còn giao dịch chờ vẫn trả `200`. Khi SePay tự chốt sau đó, khoản thu vào ca đang mở tại thời điểm xác nhận; nếu không có ca mở, khoản thu vẫn vào báo cáo ngày nhưng không thuộc ca nào.
- Giao dịch chờ từ ca trước không tự hiện ở cảnh báo ca mới, vì cửa sổ lọc theo `receivedAt` từ lúc mở ca [Derived].

Ca `OPEN` bị đánh dấu `isOverdue` khi đã sang ngày khác theo `Asia/Ho_Chi_Minh` hoặc đã mở liên tục từ 16 giờ. `elapsedMinutes` tính từ `openedAt` đến `closedAt` nếu đã đóng, ngược lại đến hiện tại. Cảnh báo quá hạn không khóa bán hàng, thanh toán hay chốt ca; hệ thống không có scheduler tự đóng ca [Observed].

Với ca đã chốt kéo dài qua ngày theo giờ Việt Nam, lịch sử trả thêm `dailyBreakdown`. Trường `dailyBreakdown` luôn có trong response lịch sử, nhưng chỉ có phần tử khi ngày mở khác ngày đóng; ca trong ngày trả mảng rỗng. Khoản thu được lọc trong `[openedAt, closedAt]` rồi nhóm theo ngày `Asia/Ho_Chi_Minh` của `confirmedAt`, gồm tiền mặt, chuyển khoản, tổng doanh thu và số giao dịch.

## 5. Ba nguồn số liệu không thay thế nhau

| Nguồn | Đơn vị và mốc thời gian | Có tính giao dịch chờ? | Quyền và màn hình |
| --- | --- | --- | --- |
| Báo cáo | `Payment` theo ngày HCM của `confirmedAt` | Không | `Owner`; `/manage/dashboard` |
| Ca thu ngân | `Payment` theo cửa sổ `[openedAt, closedAt]` | Không; hiển thị riêng ở `pendingSepay` | `Owner`/`Employee`; `/manage/cashier-shifts` |
| Sổ đối soát | `Payment`, `SepayTransaction` chưa gắn khoản thu và `PaymentQr` | Có, dưới dạng dòng `BANK_TRANSACTION`/`QR` | `Owner`; `/manage/payment-reviews?tab=ledger` |

Ba nguồn có thể lệch nhau mà không có lỗi dữ liệu. Ca mở qua nửa đêm chia doanh thu theo cửa sổ ca, còn báo cáo chia theo ngày xác nhận. Giao dịch chờ nhận trong ca hiện tại mới hiện ở cảnh báo ca; mọi giao dịch SePay chưa gắn `Payment` nằm ở sổ đối soát. Khoản thu xác nhận ngoài cửa sổ ca vẫn vào báo cáo nhưng không thuộc ca nào.

Dashboard liên kết sang tab `ledger` của `/manage/payment-reviews` kèm `from`/`to`. Trên web không có route `/manage/reports` hay `/manage/reconciliation`. Trang ca thu ngân tự làm mới khi nhận sự kiện `payment.confirmed`, `payment.settlement.changed`, `payment.review.changed`, `session.closed` hoặc khi kết nối lại realtime.

## 6. Đồng thời và lỗi

| Tình huống | Cơ chế | Kết quả |
| --- | --- | --- |
| Hai người mở ca cùng lúc | Khóa `restaurants` bằng `FOR UPDATE`, kiểm tra ca `OPEN`, thêm partial unique | Người sau nhận `409 Error.CashierShiftAlreadyOpen` |
| Hai người đóng cùng một ca | Cùng khóa `restaurants`, đọc lại trạng thái ca | Người sau thấy ca đã `CLOSED` và nhận `409 Error.CashierShiftAlreadyClosed` |
| Đóng ca chạy cùng thanh toán | Checkout khóa session rồi `restaurants` bằng `FOR NO KEY UPDATE`; đóng ca khóa `restaurants` bằng `FOR UPDATE`. SePay khóa session và `restaurants` trước khi lấy `now`; webhook/review khóa thêm QR trước `now`; final-delivery lấy `now` trước khi helper khóa QR/transaction. | Các thao tác được tuần tự hóa; khoản thu trước khi chốt vào ca cũ, sau khi chốt vào ca mới hoặc không ca |
| Sai vai trò, sai quán hoặc quán tạm dừng | Guard role, query kèm `restaurantId`, kiểm tra trạng thái quán | `401`/`403`/`404` theo trường hợp |
| Thiếu hoặc thừa lý do, vượt hạn mức | API kiểm tra lý do và `MAX_VND_AMOUNT`; DB constraint kiểm tra trạng thái ca | `422` với lỗi tương ứng |

Ba luồng SePay đều lấy mốc `now` sau khi giữ khóa `restaurants`, để thời điểm xác nhận không rơi vào cửa sổ ca vừa chốt nhưng lại thiếu trong snapshot. Webhook lấy `now` sau khi khóa thêm QR; resolve review lấy `now` sau khi khóa thêm QR và transaction. Final-delivery lấy `occurredAt` sau khóa `restaurants` rồi mới gọi helper khóa QR/transaction. Test khóa đồng thời hiện kiểm nhánh webhook: `confirmedAt` không sớm hơn lúc khóa được nhả.

## 7. Kiểm thử và khoảng trống

- **Báo cáo:** e2e phủ phân quyền `Owner`, doanh thu thực nhận, các nhóm đối chiếu, top món, biên ngày `Asia/Ho_Chi_Minh`, cô lập theo quán, kỳ rỗng và lỗi `422` cho khoảng ngày.
- **Checkout và ca:** e2e phủ ca với SePay chờ; khoản chờ được nhận vào ca xác nhận sau; khóa đồng thời làm `confirmedAt` của SePay rơi sau khi nhả khóa; cảnh báo quá hạn khi ca mở qua ngày và quá 16 giờ; `dailyBreakdown` nhiều ngày; phân quyền và sổ đối soát.
- **Web:** thư mục test hiện chỉ có test helper realtime; chưa có test UI cho báo cáo hoặc ca thu ngân.

Các khoảng trống đã quan sát được:

- Chưa có e2e cho ca thu ngân ở các nhánh lỗi/phân quyền: mở ca trùng `409`, đóng ca trùng, `Employee` đóng ca người khác `403`, thiếu hoặc thừa lý do chênh lệch ca `422`, vượt `MAX_VND_AMOUNT` ở ca [Observed].
- Chưa có e2e cho lịch sử/đồng thời/biên ca: lọc lịch sử theo `Employee`, race mở/đóng ca thật, khoản thu ngoài ca, ca nhiều ngày có chuyển khoản, hoặc tách riêng hai nhánh quá hạn (qua ngày và ≥16 giờ) [Observed].
- Checkout e2e đã có test vượt hạn mức thanh toán và test lý do đối chiếu của khoản thu; các khoảng trống trên chỉ nói về ca thu ngân [Observed].
- Chưa có scheduler tự đóng ca, xuất báo cáo, khóa liên kết trực tiếp giữa `Payment` và ca, snapshot danh sách khoản thu thuộc ca, audit log cho khoản thu/ca, hay báo cáo theo ca [Observed].
- Chưa có bằng chứng runtime ngoài bộ test cho SePay live trong phạm vi tài liệu này [Unknown].

## Nguồn đối chiếu

- API: `apps/api/src/routes/reports/`, `apps/api/src/routes/cashier-shifts/`, `apps/api/src/routes/checkout/checkout.repo.ts`, `apps/api/src/routes/sepay/sepay.repository.ts`, `apps/api/src/routes/reconciliation/`, `apps/api/src/shared/payment/settlement.ts`.
- Shared và database: `packages/shared/src/reports.ts`, `packages/shared/src/cashier-shifts.ts`, `apps/api/prisma/schema.prisma`, migration `20261216000000_init`, `20261221000000_sepay_reconciliation`, `20261221010000_add_cashier_shifts`.
- Web: `apps/web/src/app/manage/dashboard/`, `apps/web/src/app/manage/cashier-shifts/`, `apps/web/src/app/manage/payment-reviews/`, `apps/web/src/apis/report.api.ts`, `apps/web/src/lib/utils/date.ts`, `apps/web/src/constants/menu-items.ts`.
- Test: `apps/api/test/reports.e2e-spec.ts`, `apps/api/test/checkout.e2e-spec.ts`, `apps/web/tests/order-realtime-connection.test.mjs`.
- Tài liệu liên quan đã được dẫn trong bài: checkout, SePay, phiên bàn và tab, xác thực, schema thanh toán/audit, schema constraints, quy tắc nghiệp vụ và [danh mục tính năng](../product/reference-feature-catalog.md).
