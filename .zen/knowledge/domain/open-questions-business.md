---
title: Câu hỏi nghiệp vụ và giới hạn đã biết
type: knowledge
status: active
updated: 2026-12-27
last_verified: 2026-12-27
---

# Câu hỏi nghiệp vụ và giới hạn đã biết

> `OQ-17`, `OQ-18`, `OQ-19` và `OQ-21` đã được giải quyết ngày 21/12/2026. `OQ-18` đã triển khai, deploy và kiểm chứng bằng giao dịch chuyển khoản thật ở local và staging; production đã xác nhận webhook và xử lý ngoại lệ. `OQ-16` có ghi nhận giảng viên duyệt dự án sau buổi demo ngày 21/12/2026 (theo trao đổi, chưa có biên bản trong repo). `OQ-15` đã chốt ngày 26/12/2026 theo hướng dùng mô hình quán tham chiếu làm giả định thiết kế (`D-046`), không tuyên bố khảo sát thực địa.

## Bản trình diễn, xác nhận và mô hình tham chiếu

### OQ-15 — Quán nào là đối tượng áp dụng?

**Đã chốt trong phạm vi đồ án (`D-046`, 2026-12-26):** dùng mô hình quán ăn gia đình tham chiếu ở `D-001` (15–30 bàn, 3–6 nhân viên phục vụ, 1–2 người làm bếp, một địa điểm) làm giả định thiết kế và dữ liệu trình diễn. Báo cáo phải ghi rõ đây là giả định; không nhận đã khảo sát tên quán, khu vực hay số liệu thực địa. Quán B trong bộ dữ liệu mẫu (10 bàn) chỉ là dữ liệu trình diễn. Nếu có quán thật sau này, đối chiếu số bàn, nhân sự, cách chuyển đơn xuống bếp và cách kiểm tra tiền về trước khi dùng số liệu thực tế.

### OQ-16 — Giảng viên yêu cầu chứng minh thanh toán ở mức nào?

**Đã được xác nhận trong buổi demo ngày 21/12/2026 (theo trao đổi, chưa có biên bản trong repo):** giảng viên đã duyệt dự án để mang đi phản biện/bảo vệ sau khi xem phạm vi một quán và luồng thanh toán; tên đề tài được điều chỉnh thành “Xây dựng hệ thống quản lý quán ăn”. Các yêu cầu kỹ thuật bổ sung (nếu có) trong các buổi bảo vệ tiếp theo vẫn cần được ghi nhận khi phát sinh. Giữ riêng bằng chứng của VietQR thủ công, kiểm thử bằng dữ liệu tự tạo, mô phỏng từ nhà cung cấp và giao dịch thật.

## Đối soát qua SePay

### OQ-17 — Tiền đã về, ai hoàn tất sau khi giao món cuối?

**Đã giải quyết theo `D-039`, `D-040`, điều chỉnh phạm vi theo `D-047`.** Khi đã khớp đủ tiền của một tab, tạm khóa gọi thêm riêng tab đó và tiếp tục giao món; các tab khác vẫn hoạt động. Lần giao món cuối của tab kích hoạt kiểm tra lại. Nếu vẫn khớp, hệ thống tự ghi thu và đóng tab (và đóng phiên nếu là tab cuối). Nếu mất điều kiện khớp, chuyển sang kiểm tra. Khách bấm báo chuyển chưa đủ để khóa gọi món.

### OQ-18 — Nhận diện từng QR và nguồn xác nhận bằng cách nào?

Mã tham chiếu hiện thuộc tab thanh toán (`bill_tabs.payment_reference`, chuyển từ `sessions` theo `D-047`). Nếu thay món bằng món cùng giá, tổng tiền có thể không đổi dù QR cũ đã bị vô hiệu. Cần xác định cách liên kết giao dịch với đúng phiên bản QR, xác thực nguồn thông báo và ghi nhận hệ thống là nguồn xác nhận khi không có người bấm thu tiền. Xem [ràng buộc dữ liệu](data-constraints.md).

**Đã triển khai:** mỗi lần cấp phiên bản QR mới có mã `SQ` riêng; xác thực bằng HMAC-SHA256 hoặc API Key kiểu SePay/legacy; `id` của SePay là khóa chống trùng; `MANUAL`/`SEPAY` phân biệt nguồn. Hỗ trợ `POST /webhooks/sepay` và các đường dẫn legacy `POST /sepay/webhook`, `POST /payments/sepay/webhook`; nếu `code` trống do mẫu mã cũ, dùng một mã `SQ` duy nhất trong `content`. Xem [hợp đồng UC-09](use-cases-core-flows.md#hợp-đồng-uc-09) và [dữ liệu đối soát](../architecture/database/schema-service-payment-audit.md#5-dữ-liệu-đối-soát-sepay-đã-triển-khai).

**Đã kiểm chứng ở local:** lấy cấu hình webhook API Key và tài khoản TPBank từ SePay Console, cập nhật tài khoản nhận tiền Quán B trên DB local, xác nhận thông báo gửi thử trả HTTP 200 (không lưu giao dịch thử) và thực hiện 2 giao dịch chuyển khoản thật 5.000 đ (TPBank và MB Bank) qua tunnel HTTPS local. Webhook ghi `APPLIED`, payment `VIETQR`/`EXACT`/`SEPAY`, phiên tự đóng bằng `SEPAY`, mã `SQ` trong `content` được nhận diện; giao diện khách chuyển sang trạng thái thanh toán thành công. Các kiểm chứng ngày 21/12 này diễn ra trước `D-047`; từ `D-047`, phạm vi QR, khoản chờ và đóng được xác định theo tab thanh toán.

**Đã kiểm chứng sau deploy:** PR #30 được merge vào `dev` (`a689f33`), promote lên `staging` (`a689f33`) và `main` (`6d438c6`); migration SePay đã áp dụng trên DB staging/production và tài khoản nhận tiền Quán B được cập nhật TPBank, kết thúc `1049`. Endpoint `/payments/sepay/webhook` trả `200` với payload gửi thử/API Key đúng và `401` với key sai trên cả dev, staging và production. Staging nhận webhook thật cho giao dịch 5.000 đ (Trà đá, Bàn 3, mã `SQ70C7450B596B`): webhook trả HTTP 200, `sepay_transactions.status = APPLIED`, payment `VIETQR`/`EXACT`/`SEPAY`, phiên `CLOSED`/`SEPAY`, QR bị vô hiệu hóa. Hai giao dịch local cũ (`SQ16B262C3C68D`, `SQDBDBC2D90A43`) được SePay gửi lại sau deploy tới staging và production, ghi `REVIEW` lý do `QR_NOT_FOUND`; `Owner` đã kết thúc cả bốn bản ghi bằng `DISMISS` kèm lý do, không ghi thu. Chưa có giao dịch thật khớp phiên nào trên production.

### OQ-19 — Ai xử lý giao dịch bất thường và kết thúc đối soát?

**Đã giải quyết theo `D-041`.** Chỉ `Owner` của quán được xem danh sách và kết thúc xử lý ngoại lệ có lý do. `Employee` thấy cảnh báo tại bàn, vẫn được thu thủ công thông thường. Nếu chủ quán vắng mặt, ngoại lệ phải chờ xử lý. Hoàn tiền và tranh chấp nằm ngoài phạm vi.

## Chỉ cần quyết định khi mở rộng

- **OQ-09 — Ngưỡng bếp.** Kiểm chứng ngưỡng 20 món chưa xong hoặc món lâu nhất trên 15 phút, thời gian đệm 5 phút và khả năng làm song song 2 món trước khi hứa thời gian chờ với khách.
- **OQ-06 — Tự hiệu chỉnh năng lực bếp.** Chưa có dữ liệu để tự điều chỉnh. Giữ cấu hình khởi điểm; chỉ xem xét lại khi có lịch sử chế biến phù hợp.
- **OQ-07 — Lưu trữ và sao lưu.** Giữ dữ liệu trong phạm vi dự án. Chốt thời hạn lưu, sao lưu, xóa và ẩn danh trước khi xử lý dữ liệu thật dài hạn.

## Giới hạn đã chấp nhận trong phạm vi hiện tại

- **OQ-01:** không có quản trị nền tảng. Chủ quán chỉ xem hạn mức; thay đổi thông qua dữ liệu hoặc cấu hình hệ thống. Không xây giao diện bán gói sử dụng.
- **OQ-02:** QR bàn tĩnh có thể bị chia sẻ từ xa. Nếu cần tăng kiểm soát, cân nhắc QR ngắn hạn hoặc xác nhận tại quán; chưa có cơ chế này.
- **OQ-03:** không gộp bàn. Nhóm khách kê thêm bàn có thể dùng chung QR của bàn chính; nhiều nhóm dùng chung một bàn dùng tab thanh toán riêng (`D-047`).
- **OQ-04:** đã thay thế một phần bởi `D-047`: một phiên có thể có nhiều tab thanh toán, mỗi tab tối đa một khoản thu; không chia một món cho nhiều người và không gộp hóa đơn nhiều bàn.
- **OQ-05:** tùy chọn đặt sẵn không thay đổi giá. Không thêm nhóm kích cỡ hoặc phụ thu.
- **OQ-14:** tách tab khách bỏ về trên báo cáo, không quản lý công nợ hay đòi nợ.

## Đã giải quyết

- **OQ-08:** dự án hiện dùng NestJS. Tham chiếu Fastify trong tài liệu cũ phản ánh lịch sử chọn công nghệ.
- **OQ-10 → D-034:** khóa duy nhất `order_batches(session_id, idempotency_key)`, gửi lại cùng khóa trả đợt đã tạo.
- **OQ-11 → D-035 (điều chỉnh bởi D-047):** quản lý phiên bản QR, tối đa một QR còn hiệu lực cho mỗi tab thanh toán. Việc nhận diện phiên bản từ giao dịch của ngân hàng là câu hỏi riêng `OQ-18`.
- **OQ-12 → D-021 (điều chỉnh bởi D-047):** xác nhận thanh toán đóng tab (phiên đóng khi tab cuối đóng); không từ chối món sau thanh toán.
- **OQ-13 → D-022:** giao diện tiếng Việt; giữ khả năng tập trung chuỗi để bổ sung ngôn ngữ về sau.
- **OQ-20 → D-044:** chốt ca thu ngân đã triển khai với một ca chung cho cả quán; `Owner`/`Employee` mở ca, người mở hoặc `Owner` chốt ca; doanh thu ca lấy từ `Payment.confirmedAt`; giao dịch SePay đang chờ được cảnh báo riêng. Báo cáo theo ngày vẫn dùng `Asia/Ho_Chi_Minh`.
- **OQ-21 → D-045:** ca `OPEN` được cảnh báo quá hạn khi qua ngày theo `Asia/Ho_Chi_Minh` hoặc mở từ 16 giờ; không tự động đóng ca và vẫn chặn mở ca mới khi ca cũ chưa chốt; lịch sử ca kéo qua ngày có breakdown doanh thu theo ngày. Cảnh báo SePay chờ giữ phạm vi `receivedAt` trong ca hiện tại theo `D-044`.

## Giới hạn bằng chứng

Theo [hồ sơ M5](../../tasks/done/m5-hardening/m5-hardening.md), `apps/api/scripts/benchmark-api.ts` đo tuần tự trên máy phát triển và Neon: p50 đọc khoảng 124–500 ms, ghi 843–1.260 ms. Chưa đo tải đồng thời theo `BR-098`. Không dùng kết quả này để cam kết hiệu năng thực tế.

Xem [bối cảnh và phạm vi](context-seatly-business.md), [nhật ký quyết định](decisions-business-log.md), [quy tắc nghiệp vụ](rules-business-rules.md) và [lộ trình](../product/roadmap-implementation.md) để đối chiếu khi đóng từng câu hỏi.
