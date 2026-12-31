---
title: Schema đối soát SePay và ca thu ngân
type: knowledge
status: active
updated: 2027-01-01
last_verified: 2027-01-01
---

# Schema đối soát SePay và ca thu ngân

> TL;DR: Hai bảng cho đối soát tiền vào SePay (`sepay_transactions`) và chốt ca thu ngân (`cashier_shifts`). Giao dịch ngân hàng được lưu tách khỏi khoản thu, chỉ tự ghi thu khi đủ điều kiện theo tab; ca thu ngân lưu snapshot doanh thu và tiền mặt khi chốt ca. Chi tiết cột `payments` và `payment_qrs` nằm ở [schema dịch vụ, thanh toán và audit](./schema-service-payment-audit.md).

`apps/api/prisma/schema.prisma` và migration SQL là nguồn cấu trúc hiện tại; đối chiếu code/schema/migration ngày 2027-01-01. `20261221000000_sepay_reconciliation` thêm `sepay_transactions` và mã `SQ`; `20261221010000_add_cashier_shifts` thêm ca thu ngân. Trạng thái vận hành bên ngoài (migration đã chạy trên Neon/staging/production, webhook SePay thật) giữ snapshot 2026-12-27, chưa kiểm chứng lại trong file này.

## 1. Dữ liệu đối soát SePay

Mô hình sau phục vụ `BR-104`–`BR-112`, đã áp dụng bằng migration `20261221000000_sepay_reconciliation`. Một QR có thể nhận hai lần chuyển thật, còn một giao dịch chỉ được dùng cho tối đa một khoản thu. Khi chưa xác định được QR, vẫn cần lưu tiền vào của đúng quán.

```mermaid
erDiagram
    BILL_TABS ||--o{ PAYMENT_QRS : issues
    PAYMENT_QRS o|--o{ SEPAY_TRANSACTIONS : identifies
    SEPAY_TRANSACTIONS o|--o| PAYMENTS : funds
    BILL_TABS ||--o| PAYMENTS : settles
    MEMBERSHIPS o|--o{ PAYMENTS : confirms
```

### Mã chuyển khoản gắn với từng lần cấp QR

`payment_reference` nằm trên `bill_tabs` (migration sao chép từ `sessions` rồi bỏ cột cũ). Hai cột `transfer_code varchar(14) UNIQUE` theo `^SQ[0-9A-F]{12}$` và `bill_fingerprint varchar(64)` cùng trống cho QR cũ hoặc cùng có giá trị cho QR mới; CHECK kiểm tra cả cặp và định dạng. Mã sinh ngẫu nhiên, thử lại nếu đụng khóa duy nhất; tiền tố `SQ` tách khỏi `SL` của tab. Không tự ghép QR cũ dù bằng tiền.

`bill_fingerprint` là SHA-256 trên JSON các bộ `[id, quantity, unitPriceVnd]` xếp tăng theo UUID của dòng, loại `CANCELLED` và `REJECTED`, tính lại từ dữ liệu máy chủ khi đối soát. `READY → SERVED` giữ nguyên giá trị này; thay một món bằng món cùng giá sẽ đổi giá trị. Xác nhận thủ công vẫn dùng `billVersion` có trạng thái (`apps/api/src/routes/checkout/bill-version.util.ts`, `apps/api/src/routes/orders/orders.repo.ts`).

Khi cấp QR, nếu QR đang hiệu lực của tab khớp nội dung tính tiền, số tiền và tài khoản nhận, trả lại đúng mã và phiên bản đó. So sánh bằng mã hiện có trước khi sinh mã mới. Khi cấp bản mới, vô hiệu bản cũ trong cùng giao dịch cơ sở dữ liệu, giữ khóa duy nhất theo tab và phiên bản, đồng thời tôn trọng cả báo chuyển của khách lẫn tiền ngân hàng đang chờ xử lý.

### Bảng `sepay_transactions`

Mỗi dòng là một giao dịch tiền vào đã xác thực. Các cột bắt buộc trừ khi ghi rõ cho phép `NULL`. Dùng `ON DELETE RESTRICT` cho các khóa ngoại.

- `id uuid` là khóa chính nội bộ. `restaurant_id uuid` tham chiếu quán do máy chủ xác định. `provider_transaction_id bigint UNIQUE` lưu `id` giao dịch phía SePay; không dùng số tiền, `referenceCode` hay mã QR làm khóa chống trùng.
- `amount_vnd bigint CHECK (amount_vnd > 0)` giữ được cả khoản vượt giới hạn `integer` của `payments`. `occurred_at`, `received_at` dùng `timestamptz(3)` cho lúc giao dịch và lúc nhận lần đầu. Lưu mã ngân hàng `gateway text`, bốn số cuối `account_last4 varchar(4)` và kết quả so khớp `account_matched boolean`; không lưu toàn bộ thông báo.
- `transfer_code varchar(14)` nullable, CHECK format `^SQ[0-9A-F]{12}$`; `payment_qr_id uuid` nullable. Dùng composite FK `(restaurant_id, payment_qr_id)` đến unique `(restaurant_id, id)` trên `payment_qrs`; suy ra tab (và phiên) từ QR, không tự ghép bằng số tiền.
- `status` mặc định `REVIEW`, nhận `WAITING_SERVICE`, `REVIEW`, `APPLIED` hoặc `DISMISSED`; `reason_code text` là text tự do (không phải enum) ghi nguyên nhân chờ hoặc ngoại lệ, ví dụ `AWAITING_SERVICE`, `BILL_CHANGED`, `CODE_MISMATCH`, `UNMATCHED_CODE`, `AMOUNT_MISMATCH`, `ACCOUNT_MISMATCH`, `ACCOUNT_CONFIG_MISMATCH`, `QR_INVALIDATED`, `MULTIPLE_TRANSFERS`, `QR_NOT_FOUND`.
- CHECK `sepay_transactions_state_check`: `WAITING_SERVICE` cần `payment_qr_id` và `waiting_started_at`, đồng thời `resolved_at`, `resolved_by_membership_id`, `resolution_note` đều null; `REVIEW` cũng buộc cả ba cột xử lý null; `APPLIED` cần QR và `resolved_at`, cặp `resolved_by_membership_id`/`resolution_note` cùng null (tự ghi thu) hoặc cùng có với `resolution_note` non-blank (Owner xử lý); `DISMISSED` cần đủ `resolved_at`, người xử lý và lý do non-blank. `DISMISSED` chỉ kết thúc kiểm tra, không ghi thu.
- `waiting_started_at timestamptz(3)` trống nếu chưa từng vào `WAITING_SERVICE`. Giữ mốc này khi chuyển sang `REVIEW` và khi có thêm giao dịch thứ hai trong lúc bàn đang chờ giao. Tab tạm khóa gọi thêm khi còn giao dịch `WAITING_SERVICE`/`REVIEW` có `waiting_started_at`; máy chủ suy ra `orderingPaused` theo tab từ dữ liệu này.
- `resolved_at timestamptz(3)`, `resolved_by_membership_id uuid`, `resolution_note varchar(200)` trống khi đang chờ. Khi tự ghi thu, chỉ điền `resolved_at`. Khi giải quyết ngoại lệ, bắt buộc đủ ba trường, lý do có nội dung và người xử lý là `Owner` cùng quán (`D-041`); giữ nguyên bằng chứng ban đầu.
- Tra cứu theo QR bằng index `(restaurant_id, payment_qr_id)`; hàng đợi `REVIEW` bằng partial index `sepay_transactions_review_queue` theo `(restaurant_id, received_at DESC, id DESC) WHERE status = 'REVIEW'`; truy vấn theo trạng thái/thời gian dùng `sepay_transactions_tenant_status_received` và `sepay_transactions_tenant_received`.

### Bảo vệ khoản thu và lịch sử

`payments.confirmation_source` bắt buộc (`MANUAL` hoặc `SEPAY`) và `sepay_transaction_id uuid UNIQUE` cho phép trống, dùng FK ghép cùng quán như trên. Từ `D-047`, ràng buộc duy nhất là `payments.tab_id` (không còn `payments.session_id`); một phiên có thể có nhiều `Payment` cho các tab khác nhau. CHECK theo hai nhánh:

- `MANUAL`: bắt buộc `confirmed_by_membership_id`; `CASH` không được liên kết giao dịch. Khi `Owner` chọn `APPLY` giao dịch `REVIEW`, payment lưu `MANUAL`, liên kết giao dịch và người xác nhận là `Owner` (service kiểm tra; CHECK không ép điều kiện Owner).
- `SEPAY`: bắt buộc liên kết giao dịch, `VIETQR`, `EXACT`, số phải thu dương và `confirmed_by_membership_id IS NULL`. Điều kiện đóng phiên nằm ở [schema phiên](schema-sessions.md#đóng-phiên-tự-động-đã-triển-khai).

Trong cùng giao dịch cơ sở dữ liệu, service kiểm tra đúng quán, phiên, tab, QR, số tiền, nguồn và trạng thái trước khi chuyển sang `APPLIED` và tạo `Payment`; CHECK từng dòng không kiểm tra được quan hệ này. Lưu người giải quyết trên giao dịch khi có thao tác thủ công; không tạo nhân viên giả cho `audit_logs`. Báo cáo và ca thu ngân cộng `payments.amount_received_vnd` tại `confirmed_at` theo từng khoản thu của tab.

### Chuyển đổi và vận hành

Migration thêm bảng/cột tương thích luồng cũ (mặc định nguồn `MANUAL`) và không gán mã mới cho QR đã phát hành. Khi cần dừng nhận tự động, tắt `SEPAY_ENABLED`, giữ dữ liệu để đối soát và vẫn thu thủ công có kiểm tra khoản chờ; không khôi phục bản đọc luôn yêu cầu nhân viên sau khi đã có bản ghi tự động. Xem [hợp đồng và xử lý đồng thời](../../domain/use-cases-core-flows.md#hợp-đồng-uc-09).

## 2. `cashier_shifts`

Ca thu ngân chung cho cả quán, lưu snapshot doanh thu và tiền mặt khi chốt ca (migration `20261221010000_add_cashier_shifts`). Không hỗ trợ thu/chi tiền mặt giữa ca.

| Cột                       | Kiểu                 | Null  | Default             | Ghi chú                                      |
| ------------------------- | -------------------- | ----- | ------------------- | -------------------------------------------- |
| `id`                      | `uuid`               | Không | `gen_random_uuid()` | Khóa chính                                   |
| `restaurant_id`           | `uuid`               | Không | —                   | FK `restaurants.id`                          |
| `status`                  | `CashierShiftStatus` | Không | `OPEN`              | `OPEN`, `CLOSED`                             |
| `opening_cash_vnd`        | `integer`            | Không | —                   | Tiền mặt đầu ca, CHECK `>= 0`                |
| `cash_revenue_vnd`        | `integer`            | Không | `0`                 | Tổng `Payment` tiền mặt đã xác nhận trong ca |
| `transfer_revenue_vnd`    | `integer`            | Không | `0`                 | Tổng `Payment` `VIETQR` đã xác nhận trong ca |
| `total_revenue_vnd`       | `integer`            | Không | `0`                 | `cash_revenue_vnd + transfer_revenue_vnd`    |
| `expected_cash_vnd`       | `integer`            | Không | —                   | `opening_cash_vnd + cash_revenue_vnd`        |
| `counted_cash_vnd`        | `integer`            | Có    | `NULL`              | Tiền mặt kiểm đếm khi chốt ca                |
| `cash_difference_vnd`     | `integer`            | Có    | `NULL`              | `counted_cash_vnd - expected_cash_vnd`       |
| `difference_reason`       | `varchar(200)`       | Có    | `NULL`              | Bắt buộc non-blank khi chênh lệch khác 0     |
| `payment_count`           | `integer`            | Không | `0`                 | Số `Payment` đã xác nhận trong ca            |
| `opened_at`               | `timestamptz(3)`     | Không | `now()`             | Thời điểm mở                                 |
| `opened_by_membership_id` | `uuid`               | Không | —                   | FK `memberships.id`                          |
| `closed_at`               | `timestamptz(3)`     | Có    | `NULL`              | Thời điểm chốt                               |
| `closed_by_membership_id` | `uuid`               | Có    | `NULL`              | FK `memberships.id`; người mở hoặc Owner     |
| `updated_at`              | `timestamptz(3)`     | Không | `now()`             | Thời điểm cập nhật                           |

**Khóa, index và CHECK**

- PK `id`; FK `restaurant_id`, `opened_by_membership_id`, `closed_by_membership_id`.
- Partial unique `cashier_shifts_one_open_per_restaurant` trên `(restaurant_id) WHERE status = 'OPEN'` (BR-114).
- Index `(restaurant_id, opened_at DESC, id DESC)` và `(restaurant_id, status, opened_at DESC, id DESC)`.
- CHECK `cashier_shifts_opening_cash_nonnegative`: `opening_cash_vnd >= 0`; `cashier_shifts_counted_cash_nonnegative`: `counted_cash_vnd` null hoặc `>= 0`; `cashier_shifts_totals_nonnegative`: các tổng và `payment_count >= 0`.
- CHECK `cashier_shifts_totals_match`: `total_revenue_vnd = cash_revenue_vnd + transfer_revenue_vnd` và `expected_cash_vnd = opening_cash_vnd + cash_revenue_vnd`.
- CHECK `cashier_shifts_state_check`: `OPEN` chưa có số chốt; `CLOSED` bắt buộc `closed_at`, `closed_by_membership_id`, `counted_cash_vnd`, `cash_difference_vnd = counted_cash_vnd - expected_cash_vnd`, lệch 0 thì `difference_reason` null, lệch khác 0 thì lý do non-blank.

**Quy tắc**

- `Owner`/`Employee` mở ca; người mở hoặc `Owner` chốt ca; `Owner` xem toàn bộ lịch sử, `Employee` chỉ thấy ca mình mở (`D-044`).
- Tổng ca lấy từ `Payment.confirmedAt` trong `[openedAt, closedAt]` theo `amountReceivedVnd`; một phiên nhiều tab thanh toán vẫn cộng theo từng `Payment`. Giao dịch SePay `WAITING_SERVICE`/`REVIEW` nhận trong ca chưa tính vào doanh thu, hiển thị riêng qua API `pendingSepay` (`BR-115`, `BR-126`).
- Ca `OPEN` quá hạn khi sang ngày khác theo `Asia/Ho_Chi_Minh` hoặc đã mở liên tục từ 16 giờ: `elapsedMinutes`/`isOverdue` chỉ cảnh báo, không tự đóng; lịch sử ca kéo dài qua từ hai ngày trả `dailyBreakdown` (`D-045`, `BR-116`, `BR-117`).

## Tổng hợp khoảng trống của nhóm

- Đã có: `sepay_transactions` với unique `provider_transaction_id`, CHECK trạng thái/định dạng mã, composite FK ghép quán tới `payment_qrs` và index hàng đợi `REVIEW`; `cashier_shifts` với partial unique một ca `OPEN` mỗi quán, CHECK tổng/trạng thái và index theo quán/thời gian; composite FK ghép quán giữa `payments` và `sepay_transactions`.
- Còn lại: `sepay_transactions.reason_code` là text tự do, không có enum hay ràng buộc danh sách mã; chưa hỗ trợ thu/chi tiền mặt giữa ca.

## Liên kết

- [Tổng quan schema](./schema-overview.md)
- [Dịch vụ, thanh toán và audit](./schema-service-payment-audit.md)
- [Phiên phục vụ và tab thanh toán](./schema-sessions.md)
- [Quy tắc nghiệp vụ](../../domain/rules-business-rules.md)
- [Quyết định](../../domain/decisions-business-log.md)
