---
title: Đồng thời, khóa và bất biến dữ liệu trong Seatly
type: knowledge
status: active
updated: 2026-12-30
last_verified: 2026-12-30
---

# Đồng thời, khóa và bất biến dữ liệu trong Seatly

> TL;DR: Seatly tuần tự hóa thao tác trên một phiên bằng row lock ở `sessions`, rồi khóa `restaurants` → `payment_qrs` → `sepay_transactions` khi chạm tiền. Unique, partial unique và CHECK trong database là lớp chốt cuối khi lock bị bỏ qua hoặc code có lỗi.

Hành vi dưới đây là **[Observed]** từ code, migration và test hiện tại. Phần suy ra từ code ghi **[Derived]**; chỗ chưa xác minh ghi **[Unknown]**.

- Cấu trúc bảng: [schema-sessions.md](./database/schema-sessions.md). Constraint: [schema-constraints.md](./database/schema-constraints.md) và [data-constraints.md](../domain/data-constraints.md).
- Luồng nghiệp vụ: [checkout](./architecture-checkout-and-settlement.md), [SePay](./architecture-sepay-reconciliation.md), [phiên bàn và tab](./architecture-table-sessions-and-tabs.md), [gọi món và bếp](./architecture-ordering-kitchen-service.md), [báo cáo và ca thu ngân](./architecture-revenue-reporting-and-cashier-shifts.md).

## 1. Thứ tự khóa chuẩn

Luồng tiền đi theo thứ tự `sessions → restaurants → payment_qrs → sepay_transactions`. Lock `sessions`, `payment_qrs`, `sepay_transactions` dùng `FOR UPDATE`. `restaurants` dùng `FOR NO KEY UPDATE` ở luồng tiền và quota; mở/đóng ca dùng `FOR UPDATE`. Repo không truyền `isolationLevel` khi mở `$transaction`; mức cách ly hiệu lực chưa được xác minh **[Unknown]**.

```mermaid
sequenceDiagram
  participant R as Request
  participant DB as PostgreSQL
  participant RT as Realtime
  R->>DB: BEGIN
  R->>DB: LOCK sessions FOR UPDATE
  R->>DB: LOCK restaurants FOR NO KEY UPDATE
  R->>DB: LOCK payment_qrs / sepay_transactions
  R->>DB: Kiểm tra bất biến, ghi payment, đóng tab
  R->>DB: COMMIT
  DB-->>R: Kết quả
  R->>RT: Emit event sau khi transaction xong
```

Bảng dưới đây tóm tắt thứ tự khóa theo từng luồng **[Observed]**.

| Luồng | Thứ tự khóa | Ghi chú |
| --- | --- | --- |
| `confirmPayment` | `sessions` → `restaurants` | Đọc QR không khóa; dựa vào session lock và unique `payments.tab_id` |
| `ensurePaymentQr` | `sessions` → `restaurants` | QR đọc/ghi không `FOR UPDATE`; session lock tuần tự hóa cùng tab |
| `reportGuestQrTransfer` | `sessions` → `restaurants` → `payment_qrs` | Chặn đổi tài khoản nhận tiền giữa lúc báo chuyển khoản |
| `abandonTab`, `createGuestBatch` | `sessions` | Không khóa `restaurants`; QR và giao dịch liên quan tab xử lý dưới session lock |
| `transitionItem` | `sessions` → `order_items` → `restaurants` → QR/tx (khi `SERVED` hoặc hủy/từ chối món) | Chốt SePay khi giao món cuối; vô hiệu QR và hạ giao dịch chờ khi hủy/từ chối món |
| `moveStaffItems` | `sessions` → `restaurants` → `order_items` | Khóa session trước khi đổi `tabId` |
| `attemptSettlementOnFinalDelivery` | `restaurants` → `payment_qrs` (`ORDER BY id`) → `sepay_transactions` (`ORDER BY id`) | Yêu cầu caller đang giữ session lock |
| `handleIncomingTransaction` | `sessions` (nếu tìm thấy QR) → `restaurants` → `payment_qrs` → chèn tx → tx cũ `FOR UPDATE OF t` | Dedupe theo `provider_transaction_id` sau khi giữ lock |
| `resolveReview` | `sessions` (nếu có QR) → `restaurants` → `payment_qrs` → `sepay_transactions` | Kiểm tra lại trạng thái `REVIEW` sau lock |
| `createGuestTab` | `dining_tables` → `sessions` (nếu đã có phiên) | Tạo session mới khi bàn trống |
| `createStaffSession` | `dining_tables` → chèn `sessions` | Không khóa session vì session chưa tồn tại |
| `moveStaffSessionTable` | `sessions` → 2 `dining_tables` (`ORDER BY id`) | Khóa bàn nguồn và bàn đích cùng lúc |
| `createStaffTab` | `sessions` | Sinh số tab và `payment_reference` dưới session lock |
| `renameStaffTab` | `sessions` | Chỉ khóa session rồi đổi `label` |
| `updateTable` | `restaurants` → `dining_tables` | Qua `withRestaurantLock` rồi `lockTableInTransaction` |
| Gọi dịch vụ | `sessions` → `service_requests` | Hủy/acknowledge khóa request sau session |
| Mở/đóng ca thu ngân | `restaurants` (`FOR UPDATE`) | Mạnh hơn `FOR NO KEY UPDATE` của luồng tiền |
| `upsertPaymentAccount` | `restaurants` (`FOR NO KEY UPDATE`) | Kiểm tra QR báo chuyển khoản và giao dịch SePay chờ |
| Quota bàn/món/nhân viên | `restaurants` (`FOR NO KEY UPDATE`) | Dùng chung `withRestaurantLock` |

## 2. Ngoại lệ và rủi ro deadlock

- `createGuestTab` khóa `dining_tables` rồi mới khóa `sessions`; `moveStaffSessionTable` khóa `sessions` rồi khóa 2 `dining_tables`. Khách tạo tab trên bàn nguồn của phiên S đúng lúc nhân viên chuyển S sang bàn khác có thể tạo chu trình khóa **[Derived]**. Test `guardrails` hiện chỉ thử `updateTable` cạnh mở phiên, chưa phủ cặp này.
- Hai lệnh chuyển bàn cùng đích an toàn: mỗi lệnh khóa session riêng rồi khóa 2 bàn theo `ORDER BY id`; một lệnh thắng, lệnh còn lại nhận `TABLE_OCCUPIED` hoặc `P2002` được map thành `TABLE_OCCUPIED` **[Observed]**. Test cho kết quả `[200, 409]`.
- `FOR NO KEY UPDATE` trên `restaurants` không chặn insert khóa ngoại (FK check cần `FOR KEY SHARE`), nhưng xung đột với `FOR UPDATE` của mở/đóng ca nên serialize cửa sổ ca với luồng tiền **[Derived]**. Test `checkout` xác nhận webhook chờ khóa rồi lấy `confirmedAt` sau thời điểm khóa được nhả.
- `confirmPayment` không khóa QR. `ensurePaymentQr` và `reportGuestQrTransfer` khóa session trước. `upsertPaymentAccount` vô hiệu QR chỉ dưới khóa `restaurants` (xem mục dưới). Session lock tuần tự hóa thao tác cùng phiên; unique `payments.tab_id` chặn hai lệnh cùng tạo payment **[Derived]**.
- `upsertPaymentAccount` chỉ khóa `restaurants`. Lệnh báo chuyển khoản và webhook cũng khóa `restaurants` sau session nên không tạo chu trình; lệnh đổi tài khoản thấy QR đang báo chuyển hoặc giao dịch chờ thì trả `PAYMENT_QR_TRANSFER_PENDING` hoặc `PAYMENT_UNDER_REVIEW` **[Observed]**.

## 3. Transaction, thời điểm lấy `now` và realtime

Mỗi luồng gom kiểm tra bất biến và ghi vào một `$transaction` **[Observed]**:

- Gọi món: tạo `order_batches` + `order_items` + lịch sử trạng thái, vô hiệu QR đang hiệu lực, hạ giao dịch `WAITING_SERVICE` xuống `REVIEW` với lý do `BILL_CHANGED`.
- Chốt thủ công: tạo `Payment`, vô hiệu QR, đóng tab/phiên, hủy yêu cầu dịch vụ liên quan.
- Webhook: chống trùng, lưu `sepay_transactions`, đối chiếu, tạo `Payment`, đóng tab/phiên.
- `resolveReview`: cập nhật giao dịch, tạo `Payment` khi `APPLY`, đóng tab/phiên.
- Giao món cuối: gọi đối chiếu SePay ngay trong transaction `transitionItem`.
- Đóng ca: chốt snapshot doanh thu dưới khóa `restaurants`.

Thời điểm sự kiện được lấy **sau khi giữ lock** để không rơi sai cửa sổ ca hoặc sai thứ tự **[Observed]**: `now` của webhook, `closedAt` khi chốt thủ công/bỏ tab, `transferReportedAt`, `invalidatedAt`, `occurredAt` của item, `submittedAt` của batch, `movedAt` chuyển bàn/món, `acknowledgedAt`/`closedAt` của yêu cầu dịch vụ và `closedAt` của ca.

Ngoại lệ là `receivedAt` của webhook: service tính trước khi vào transaction **[Observed]**. Còn `confirmedAt`/`resolvedAt`/`waitingStartedAt` được tính sau lock **[Observed]**. Báo cáo ca dùng `confirmedAt` cho doanh thu và `receivedAt` cho giao dịch chờ **[Observed]**. Vì vậy, webhook phải chờ khóa `restaurants` lúc đóng ca có thể bị lệch biên ca giữa hai chỉ số **[Derived]**.

Realtime emit nằm ngoài transaction: service gọi gateway sau khi repo trả kết quả. Tiến trình chết sau khi transaction xong có thể làm mất event, và event từ hai request có thể đến không theo thứ tự hoàn tất transaction **[Derived]**.

## 4. Idempotency, unique và map lỗi

Session row lock tuần tự hóa thao tác trong cùng phiên; unique, partial unique và CHECK bắt các trường hợp lock bị bỏ qua hoặc bug **[Derived]**. Code xử lý các ràng buộc dưới đây theo cách sau **[Observed]**.

| Bất biến / constraint | Nơi khai báo | Xử lý trong code |
| --- | --- | --- |
| `order_batches(session_id, idempotency_key)` unique | migration init | Kiểm tra replay trước khi chặn `ORDERING_PAUSED`; `P2002` ngoài transaction trả batch cũ với `created: false` |
| `bill_tabs.payment_reference` unique | migration `add_bill_tabs` | Thử tối đa 5 lần; `P2002` chung ở `createGuestTab`/`createStaffSession` map `SESSION_ALREADY_OPEN` nên có thể sai nhãn **[Derived]** |
| `payment_qrs.transfer_code` unique | migration SePay | Thử tối đa 5 lần trước khi tạo; `ensurePaymentQr` không bắt `P2002` nên trùng hiếm trả 500 **[Derived]** |
| `sessions_one_open_per_table` partial unique | migration init | `SESSION_ALREADY_OPEN` khi mở phiên; `TABLE_OCCUPIED` khi chuyển bàn |
| `payment_qrs_one_active` theo `tab_id` partial unique | migration `add_bill_tabs` | Không map riêng; dựa vào session lock |
| `payments.tab_id` unique + FK composite `(session_id, tab_id)` | migration `add_bill_tabs` | `P2002` hoặc constraint `payments_tab_id_key` map `PAYMENT_ALREADY_EXISTS` |
| `payments.sepay_transaction_id` unique | migration SePay | `P2002` chung trong webhook bị coi là duplicate, trả 200 |
| `sepay_transactions.provider_transaction_id` unique toàn bảng | migration SePay | Kiểm tra trước khi chèn; `P2002` hoặc constraint map thành duplicate |
| `cashier_shifts_one_open_per_restaurant` partial unique | migration cashier shifts | Map `SHIFT_ALREADY_OPEN` |
| `service_requests` partial unique cho `CALL_STAFF` và `REQUEST_BILL` | migration `add_bill_tabs` | `P2002` thì truy vấn lại và trả request đang mở với `created: false` |
| `bill_tabs(session_id, number)` unique | migration `add_bill_tabs` | Chặn trùng số tab; `P2002` có thể bị map `SESSION_ALREADY_OPEN` **[Derived]** |
| CHECK trạng thái, tiền, SePay, transfer identity; FK composite tenant/tab | chỉ trong migration | Lưới an toàn DB; `schema.prisma` không biểu diễn CHECK, partial unique và các FK composite này |

## 5. Các race tiêu biểu

| Race | Kết quả | Bằng chứng |
| --- | --- | --- |
| 2 khách tạo tab cùng bàn | Cùng một `session`, 2 tab, 1 session `OPEN` | Test `menu-tables` |
| 2 lệnh mở phiên cùng bàn | Một lệnh thắng, lệnh kia `SESSION_ALREADY_OPEN` | Chưa có test đồng thời |
| 2 lệnh chuyển bàn cùng đích | `[200, 409]`, còn 1 session mở ở bàn đích | Test `menu-tables` |
| 2 refresh token cùng token | `[200, 409]`, một token thắng | Test `auth` |
| 2 lệnh accept cùng item | `[200, 409]`, chỉ 1 bản ghi lịch sử | Test `order-kitchen` |
| Gửi 2 batch cùng `idempotencyKey` | Cả hai `201`, cùng `id` batch | Test `order-kitchen` |
| Webhook khớp tiền chạy cạnh giao món cuối | 1 `Payment`, session đóng nguồn `SEPAY` | Test `checkout` |
| Webhook chạy cạnh chốt thủ công | 1 `Payment`; nếu webhook thắng, lệnh thủ công nhận 409; nếu thủ công thắng, giao dịch SePay chuyển `REVIEW` | Test `checkout` |
| Nhiều giao dịch SePay cùng tab | `MULTIPLE_TRANSFERS`, dừng gọi món, chuyển `REVIEW` | Test `checkout` |
| Webhook trùng lặp (tuần tự) | Trả 200, không tạo thêm giao dịch hay payment | Test `checkout` |
| Đổi tài khoản nhận tiền khi có báo chuyển/SePay chờ | `PAYMENT_QR_TRANSFER_PENDING` hoặc `PAYMENT_UNDER_REVIEW` | Test `checkout` (tuần tự) |
| Tạo bàn/món vượt quota cùng lúc | Một request thành công `201`, request kia `409` | Test `guardrails` |
| Hai yêu cầu `CALL_STAFF` cùng lúc | Cả hai `200`, cùng một request | Test `service-requests` |

Các race suy ra từ lock và constraint nhưng chưa có test đồng thời **[Derived]**:

- Mở phiên: 2 lệnh mở phiên cùng bàn.
- Chốt tiền và review: 2 lệnh chốt thủ công cùng tab, `APPLY` và `DISMISS` cùng review, webhook retry đồng thời, đóng ca cạnh chốt thủ công.
- QR và tài khoản: đổi tài khoản cạnh báo chuyển/SePay, 2 lệnh tạo/regenerate QR.
- Món và bàn: reject/serve/resolve item đồng thời, hủy/từ chối món cạnh chốt thanh toán, nhiều lần giao món cuối cùng lúc, tạo tab nhân viên đồng thời, deadlock `createGuestTab` cạnh `moveStaffSessionTable`.

## 6. Test và khoảng trống

- `guardrails.e2e-spec.ts`: quota bàn/món, `updateTable` cạnh mở phiên.
- `menu-tables.e2e-spec.ts`: tạo tab khách (tự mở phiên), chuyển bàn.
- `order-kitchen.e2e-spec.ts`: idempotency, accept item.
- `service-requests.e2e-spec.ts`: tạo yêu cầu.
- `checkout.e2e-spec.ts`: webhook cạnh giao món cuối/chốt thủ công, khóa ca thu ngân.
- `auth.e2e-spec.ts`: refresh token.
- Chưa có test đồng thời cho các trường hợp ở cuối mục 5; test hiện tại cho webhook trùng, đổi tài khoản và nhiều giao dịch đều chạy tuần tự.
- **[Unknown]:** mức cách ly hiệu lực của `$transaction` (repo không truyền `isolationLevel`). Ảnh hưởng của khóa `restaurants` (`FOR UPDATE` khi mở/đóng ca, `FOR NO KEY UPDATE` ở luồng tiền và quota) tới các câu `UPDATE` khác chưa được kiểm chứng đầy đủ.
- Web chỉ có test realtime helper tại `apps/web/tests/order-realtime-connection.test.mjs`, không có test đồng thời end-to-end cho các race trên.

## 7. Nguồn đối chiếu

- Repo: `apps/api/src/shared/payment/settlement.ts` (`reconcileSepayTransaction`, `attemptSettlementOnFinalDelivery`), `apps/api/src/routes/checkout/checkout.repo.ts`, `apps/api/src/routes/orders/orders.repo.ts`, `apps/api/src/routes/sessions/sessions.repo.ts`, `apps/api/src/routes/sepay/sepay.repository.ts`, `apps/api/src/routes/sepay/sepay.service.ts`, `apps/api/src/routes/service-requests/service-requests.repo.ts`, `apps/api/src/routes/cashier-shifts/cashier-shifts.repo.ts`, `apps/api/src/routes/limits/limits.repo.ts`, `apps/api/src/routes/tables/tables.service.ts`, `apps/api/src/routes/tables/tables.repo.ts`, `apps/api/src/routes/menu/menu.service.ts`, `apps/api/src/routes/accounts/accounts.service.ts`.
- Migration: `apps/api/prisma/migrations/20261216000000_init`, `20261221000000_sepay_reconciliation`, `20261221010000_add_cashier_shifts`, `20261227000000_add_bill_tabs`; đối chiếu `apps/api/prisma/schema.prisma`.
- Test: `apps/api/test/guardrails.e2e-spec.ts`, `menu-tables.e2e-spec.ts`, `order-kitchen.e2e-spec.ts`, `service-requests.e2e-spec.ts`, `checkout.e2e-spec.ts`, `auth.e2e-spec.ts`; helper realtime web ở `apps/web/tests/order-realtime-connection.test.mjs`.
