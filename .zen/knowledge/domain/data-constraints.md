---
title: Ràng buộc dữ liệu cho một quán ăn
type: knowledge
status: active
updated: 2026-12-27
last_verified: 2026-12-27
---

# Ràng buộc thiết kế dữ liệu

> Phạm vi vận hành là một quán tại một địa điểm (`D-036`). Cơ sở dữ liệu hiện vẫn phân tách theo quán. Việc giữ nhiều quán mẫu giúp kiểm tra quyền truy cập và tránh lẫn dữ liệu giữa các phiên.

## Quy mô và cách dùng các con số

- **Hồ sơ quán tham chiếu:** 15–30 bàn, 3–6 nhân viên phục vụ, 1–2 người làm bếp, mỗi lượt 30–60 phút. Khoảng 100 phiên/ngày là giả định để ước tính dung lượng; chưa có số liệu khảo sát.
- **Giới hạn cấu hình mặc định:** 30 bàn, 60 món, 8 nhân viên đang hoạt động, không tính chủ quán (`BR-083`–`BR-086`). Quản lý tài khoản nhân viên đã áp dụng hạn mức nhân viên khi tạo hoặc kích hoạt lại tài khoản. Các giới hạn này không mô tả một gói thuê bao.
- **Mục tiêu kiểm thử tải:** 100 khách và 10 nhân viên truy cập đồng thời (`BR-098`). Cần nêu số tài khoản và kết nối riêng khi đo; không suy ra ứng dụng mặc định cho tạo 10 tài khoản nhân viên. Chưa chứng minh tải này bằng phép đo tuần tự ở M5.
- **Dữ liệu mẫu:** `apps/api/prisma/seed.ts` cấu hình A và C mỗi quán 30 bàn, B có 10 bàn. Khi trình diễn chọn một quán. Kiểm thử cách ly dùng thêm quán khác. Lệnh `db:reset-demo` tác động cả A/B/C, chỉ dùng trên dữ liệu thử được phép đặt lại.

## Dữ liệu đang dùng

Nguồn đối chiếu là `apps/api/prisma/schema.prisma` và `apps/api/prisma/migrations/`. Chi tiết bảng và khóa nằm trong [tổng quan cơ sở dữ liệu](../architecture/database/schema-overview.md).

- PostgreSQL trên Neon, Prisma ORM 7.10.1. Khóa định danh thường dùng UUID với `gen_random_uuid()`. Các bảng cấu hình, hạn mức và tài khoản nhận tiền dùng `restaurant_id` làm khóa chính, mỗi quán có tối đa một bản ghi từng loại.
- Tiền tính theo đồng Việt Nam, lưu số nguyên `integer`. Mốc thời gian dùng `timestamptz(3)`. Báo cáo lấy ngày xác nhận theo `Asia/Ho_Chi_Minh`.
- Nhân viên truy cập theo `Membership` đã xác thực. Không dùng `restaurantId` do trình duyệt cung cấp để cấp quyền. Với khách, xác định bàn từ QR và kiểm tra phiên cùng tab tương ứng. Giữ phạm vi truy vấn theo quán và kiểm thử truy cập chéo (`D-025`, `D-036`, `D-047`).
- Chưa có yêu cầu phân vùng bảng theo quán. Khóa ngoại ghép để tăng ràng buộc cách ly vẫn là phương án có thể xem xét sau.
- Thời hạn xác thực nhân viên theo thiết kế hiện tại: mã truy cập 15 phút, mã làm mới 7 ngày, thay mã khi dùng theo `D-032`.

### Thực đơn, bàn và gọi món

- Không xóa cứng món hoặc bàn. `ACTIVE` và `SOLD_OUT` đều tính vào hạn mức món; `HIDDEN` không tính. Ảnh món lưu URL trong `image_url`, có thể nhập trực tiếp hoặc tải lên UploadThing qua `POST /uploads/images`. Ảnh đại diện lưu URL trong `users.avatar_url`; Owner/Employee tự cập nhật qua `PATCH /auth/me`, Owner cập nhật cho mọi tài khoản qua `PATCH /accounts/:id`.
- Sức chứa bàn `capacity` có thể trống, nếu nhập phải dương. Tên bàn đang hoạt động duy nhất trong quán sau khi bỏ khoảng trắng hai đầu và chuyển chữ thường (`D-030`).
- Một bàn có tối đa một phiên phục vụ mở; phiên có thể chứa nhiều tab thanh toán theo nhóm khách (`D-047`). Ngưỡng cảnh báo `session_warning_minutes` mặc định 90 phút. Mỗi thiết bị gắn một tab qua token khách chứa `sessionId` + `tabId`; nhiều thiết bị có thể dùng chung một tab nhưng không có định danh cá nhân riêng (`D-024`, `BR-119`).
- Mỗi đợt gọi giữ nguyên thông tin món, giá, tùy chọn và ghi chú khi gửi. Tùy chọn phẳng, chọn nhiều, không đổi giá. `order_batches(session_id, idempotency_key)` duy nhất; gửi lại cùng khóa trả về đợt cũ (`OQ-10`, `D-034`).
- `created_by_membership_id` cho phép ghi người nhập hộ theo `D-028`. Có cột này chưa chứng minh `UC-08` đã triển khai. Yêu cầu dịch vụ lưu các mốc xử lý, không có ghi chú hủy tự do (`D-033`).

### Hóa đơn, QR và khoản thu

- `bill_tabs.payment_reference` (chuyển từ `sessions` theo `D-047`) có dạng `^SL[0-9A-F]{12}$` và sinh một lần khi mở tab (`OQ-DB-09`). `payment_qrs(tab_id, version)` duy nhất; mỗi tab có tối đa một QR còn hiệu lực (`OQ-11`, `D-035`). Từ migration `20261221000000_sepay_reconciliation`, mỗi phiên bản QR mới có `transfer_code` dạng `^SQ[0-9A-F]{12}$` (unique) và `bill_fingerprint` SHA-256 để nhận diện đúng phiên bản QR khi đối soát; QR cũ để trống cặp cột này. `payments` unique theo `tab_id`; `service_requests` có `CALL_STAFF` theo phiên và `REQUEST_BILL` theo tab.
- `payment_qrs.transfer_reported_at` ghi lúc **khách báo đã chuyển**. Đây chưa phải bằng chứng từ ngân hàng. Nếu hóa đơn đổi, giữ thông báo đã nhận để nhân viên đối chiếu.
- `payments.tab_id` duy nhất. `reconciliation_note` bắt buộc có nội dung khi thiếu hoặc thừa, để `null` khi khớp (`D-029`). Tab `ABANDONED_UNPAID` không có khoản thanh toán; phiên chỉ tổng hợp lý do đóng theo sự kiện đóng tab cuối cùng (`BR-123`).
- Nguồn xác nhận được tách tường minh: `payments.confirmation_source` (`MANUAL`/`SEPAY`) và `close_source` trên `bill_tabs`/`sessions` (`MANUAL`/`SEPAY`). `payments.confirmed_by_membership_id` và `closed_by_membership_id` được phép `null` khi nguồn là `SEPAY`; các CHECK nguồn/trạng thái đóng và `payments_confirmation_source_check` buộc cặp nguồn/người xác nhận/trạng thái khớp nhau (`D-031`, `D-037`, `D-042`, `D-047`). `payments.sepay_transaction_id` unique và nullable, chỉ có khi `confirmation_source = 'SEPAY'`; trạng thái/lý do đóng thật của từng nhóm nằm trên `bill_tabs`.
- Bảng vận hành mới: `sepay_transactions` lưu giao dịch ngân hàng (`provider_transaction_id` unique, `status` `WAITING_SERVICE`/`REVIEW`/`APPLIED`/`DISMISSED`, FK ghép quán tới `payment_qrs`); `cashier_shifts` lưu ca thu ngân với unique một ca `OPEN` mỗi quán và snapshot doanh thu/tiền mặt khi chốt (`D-044`, `D-045`). `users.avatar_url` lưu URL ảnh đại diện (migration `20261221020000_add_user_avatar`). Migration `20261227000000_add_bill_tabs` bổ sung `bill_tabs` và `order_item_tab_moves`, gắn `tab_id` cho `order_items`/`service_requests`/`payments`/`payment_qrs`, backfill tab mặc định và bỏ `sessions.payment_reference`; migration đã apply trên Neon `seatly_db`.

## Dữ liệu đối soát SePay (đã triển khai)

Một giao dịch ngân hàng, một thông báo về giao dịch và một khoản thanh toán đã xác nhận có ý nghĩa khác nhau. Ví dụ, SePay gửi hai thông báo cho cùng một giao dịch thì quán chỉ nhận tiền một lần. Nếu khách thực sự chuyển hai lần, phải giữ dấu vết cả hai giao dịch dù hóa đơn chỉ ghi thu một lần.

Để đáp ứng `BR-104`–`BR-113`, thiết kế đã triển khai các điểm sau:

1. Nhận biết giao dịch đã xử lý bằng unique `sepay_transactions.provider_transaction_id`, phân biệt tài khoản nhận và xác định đúng phiên bản QR qua `transfer_code`/`bill_fingerprint`, kể cả khi số tiền trên hai phiên bản bằng nhau.
2. Lưu được giao dịch chưa khớp (`REVIEW`), giao dịch đến muộn và trường hợp tiền về trước khi giao đủ món (`WAITING_SERVICE`), không ép gắn vào một phiên chưa xác định.
3. Phân biệt thời điểm nhận thông báo (`received_at`), thời điểm giao dịch (`occurred_at`) và thời điểm xác nhận khoản thu (`confirmed_at`/`resolved_at`). Truy được nguồn xác nhận `MANUAL`/`SEPAY` mà không gán cho nhân viên không thực hiện thao tác.
4. Kiểm tra lại hóa đơn, món tính tiền và tab khi ghi thu. Bảo đảm một lần ghi nhận nhờ unique `payments.tab_id`, unique `payments.sepay_transaction_id` và khóa giao dịch khi nhân viên và hệ thống cùng xử lý.

Đã triển khai [bảng, khóa và mã QR](../architecture/database/schema-service-payment-audit.md#5-dữ-liệu-đối-soát-sepay-đã-triển-khai) cùng [hợp đồng API](use-cases-core-flows.md#hợp-đồng-uc-09), migration `20261221000000_sepay_reconciliation`, `20261221010000_add_cashier_shifts`, `20261221020000_add_user_avatar` và `20261227000000_add_bill_tabs`. Phân biệt `billVersion` dùng để nhân viên kiểm tra trạng thái mới nhất với `bill_fingerprint` dùng khi đối soát. Giao món cuối làm đổi `billVersion` dù khách vẫn phải trả đúng số tiền trên QR. `D-039`–`D-043` đã chốt cách hoàn tất, khóa gọi thêm, quyền đối soát và sổ giao dịch. `OQ-18` đã kiểm chứng ở local và staging bằng giao dịch thật; đã deploy, migrate và cấu hình tài khoản nhận tiền TPBank trên staging/production, production đã xác nhận webhook và xử lý ngoại lệ.

## Dữ liệu cá nhân và lưu trữ

- Khách có thể bỏ trống nhãn tab khi tạo nhóm mới (mặc định `Nhóm N`). Không lập hồ sơ khách hàng hoặc lưu dữ liệu thẻ, CVV, giấy tờ tùy thân hay vị trí.
- Nhân viên có tên, email và mật khẩu đã băm; không cần số điện thoại hay giấy tờ cá nhân. Quán có tên, địa chỉ và số điện thoại tùy chọn, cấu hình nhận tiền.
- Giữ lịch sử giao dịch và nhật ký thay đổi trong phạm vi đồ án. Không tự động xóa hoặc chuyển dữ liệu sang kho lưu trữ. Chính sách lưu dài hạn, sao lưu và ẩn danh còn mở (`OQ-07`).
- Dùng dữ liệu giả lập cho ví dụ, ảnh và kiểm thử. Không đưa bí mật, dữ liệu ngân hàng thật hoặc nội dung giao dịch có thông tin cá nhân vào kho mã.

Xem [quy tắc nghiệp vụ](rules-business-rules.md), [câu hỏi mở](open-questions-business.md) và [nhật ký quyết định](decisions-business-log.md) khi thay đổi các ràng buộc trên.
