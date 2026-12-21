---
title: Câu hỏi nghiệp vụ và giới hạn đã biết
type: knowledge
status: active
updated: 2026-12-21
last_verified: 2026-12-21
---

# Câu hỏi nghiệp vụ và giới hạn đã biết

> `OQ-17`, `OQ-18`, `OQ-19` và `OQ-21` đã được giải quyết ngày 21/12/2026. `OQ-18` đã triển khai, deploy và kiểm chứng bằng giao dịch chuyển khoản thật ở local và staging; production đã xác nhận webhook và xử lý ngoại lệ. Quán áp dụng và tiêu chí duyệt đồ án vẫn chưa được xác nhận.

## Cần xác nhận cho bản trình diễn

### OQ-15 — Quán nào là đối tượng áp dụng?

Chưa có tên quán, kết quả khảo sát hoặc xác nhận triển khai thực tế. Nếu có quán cụ thể, đối chiếu số bàn, nhân sự, cách chuyển đơn xuống bếp và cách kiểm tra tiền về. Nếu dùng hồ sơ giả định, ghi rõ nguồn và phạm vi giả định trong báo cáo. Quán B trong bộ dữ liệu mẫu không chứng minh đã khảo sát quán thật.

### OQ-16 — Giảng viên yêu cầu chứng minh thanh toán ở mức nào?

Cần xác nhận phạm vi một quán, mốc phải trình diễn xác nhận tự động, việc chấp nhận SePay Webhooks và môi trường thử nghiệm hay giao dịch thật. Giữ riêng bằng chứng của VietQR thủ công, kiểm thử bằng dữ liệu tự tạo, mô phỏng từ nhà cung cấp và giao dịch thật. Chưa coi một hình thức là đủ điều kiện duyệt khi chưa có phản hồi.

## Đối soát qua SePay

### OQ-17 — Tiền đã về, ai hoàn tất sau khi giao món cuối?

**Đã giải quyết theo `D-039`, `D-040`.** Khi đã khớp đủ tiền, tạm khóa gọi thêm và tiếp tục giao món. Lần giao cuối kích hoạt kiểm tra lại. Nếu vẫn khớp, hệ thống tự ghi thu và đóng phiên. Nếu mất điều kiện khớp, chuyển sang kiểm tra. Khách bấm báo chuyển chưa đủ để khóa gọi món.

### OQ-18 — Nhận diện từng QR và nguồn xác nhận bằng cách nào?

Mã tham chiếu hiện thuộc phiên. Nếu thay món bằng món cùng giá, tổng tiền có thể không đổi dù QR cũ đã bị vô hiệu. Cần xác định cách liên kết giao dịch với đúng phiên bản QR, xác thực nguồn thông báo và ghi nhận hệ thống là nguồn xác nhận khi không có người bấm thu tiền. Xem [ràng buộc dữ liệu](data-constraints.md).

**Đã triển khai:** mỗi lần cấp phiên bản QR mới có mã `SQ` riêng; xác thực bằng HMAC-SHA256 hoặc API Key kiểu SePay/legacy; `id` của SePay là khóa chống trùng; `MANUAL`/`SEPAY` phân biệt nguồn. Hỗ trợ `POST /webhooks/sepay` và các đường dẫn legacy `POST /sepay/webhook`, `POST /payments/sepay/webhook`; nếu `code` trống do mẫu mã cũ, dùng một mã `SQ` duy nhất trong `content`. Xem [hợp đồng UC-09](use-cases-core-flows.md#hợp-đồng-uc-09) và [dữ liệu đối soát](../architecture/database/schema-service-payment-audit.md#5-dữ-liệu-đối-soát-sepay-đã-triển-khai).

**Đã kiểm chứng ở local:** lấy cấu hình webhook API Key và tài khoản TPBank từ SePay Console, cập nhật tài khoản nhận tiền Quán B trên DB local, xác nhận thông báo gửi thử trả HTTP 200 (không lưu giao dịch thử) và thực hiện 2 giao dịch chuyển khoản thật 5.000 đ (TPBank và MB Bank) qua tunnel HTTPS local. Webhook ghi `APPLIED`, payment `VIETQR`/`EXACT`/`SEPAY`, phiên tự đóng bằng `SEPAY`, mã `SQ` trong `content` được nhận diện; giao diện khách chuyển sang trạng thái thanh toán thành công.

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
- **OQ-03:** không gộp bàn. Nhóm khách kê thêm bàn có thể dùng chung QR của bàn chính.
- **OQ-04:** không tách hóa đơn. Một phiên có tối đa một khoản thu đã xác nhận.
- **OQ-05:** tùy chọn đặt sẵn không thay đổi giá. Không thêm nhóm kích cỡ hoặc phụ thu.
- **OQ-14:** tách phiên khách bỏ về trên báo cáo, không quản lý công nợ hay đòi nợ.

## Đã giải quyết

- **OQ-08:** dự án hiện dùng NestJS. Tham chiếu Fastify trong tài liệu cũ phản ánh lịch sử chọn công nghệ.
- **OQ-10 → D-034:** khóa duy nhất `order_batches(session_id, idempotency_key)`, gửi lại cùng khóa trả đợt đã tạo.
- **OQ-11 → D-035:** quản lý phiên bản QR, tối đa một QR còn hiệu lực cho phiên. Việc nhận diện phiên bản từ giao dịch của ngân hàng là câu hỏi riêng `OQ-18`.
- **OQ-12 → D-021:** xác nhận thanh toán đóng phiên; không từ chối món sau thanh toán.
- **OQ-13 → D-022:** giao diện tiếng Việt; giữ khả năng tập trung chuỗi để bổ sung ngôn ngữ về sau.
- **OQ-20 → D-044:** chốt ca thu ngân đã triển khai với một ca chung cho cả quán; `Owner`/`Employee` mở ca, người mở hoặc `Owner` chốt ca; doanh thu ca lấy từ `Payment.confirmedAt`; giao dịch SePay đang chờ được cảnh báo riêng. Báo cáo theo ngày vẫn dùng `Asia/Ho_Chi_Minh`.
- **OQ-21 → D-045:** ca `OPEN` được cảnh báo quá hạn khi qua ngày theo `Asia/Ho_Chi_Minh` hoặc mở từ 16 giờ; không tự động đóng ca và vẫn chặn mở ca mới khi ca cũ chưa chốt; lịch sử ca kéo qua ngày có breakdown doanh thu theo ngày. Cảnh báo SePay chờ giữ phạm vi `receivedAt` trong ca hiện tại theo `D-044`.

## Giới hạn bằng chứng

Theo [hồ sơ M5](../../tasks/active/m5-hardening/m5-hardening.md), `apps/api/scripts/benchmark-api.ts` đo tuần tự trên máy phát triển và Neon: p50 đọc khoảng 124–500 ms, ghi 843–1.260 ms. Chưa đo tải đồng thời theo `BR-098`. Không dùng kết quả này để cam kết hiệu năng thực tế.

Xem [bối cảnh và phạm vi](context-seatly-business.md), [nhật ký quyết định](decisions-business-log.md), [quy tắc nghiệp vụ](rules-business-rules.md) và [lộ trình](../roadmap-implementation.md) để đối chiếu khi đóng từng câu hỏi.
