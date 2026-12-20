---
title: Core business use cases
type: knowledge
status: active
updated: 2026-12-20
---

# Use case lõi

> TL;DR: Bảy luồng nghiệp vụ chính của Seatly, viết theo góc nhìn người dùng và quy tắc đã chốt. Đây là đầu vào cho thiết kế API, kiểm thử và báo cáo.

## Context

Mỗi use case mô tả một luồng hoàn chỉnh từ kích hoạt đến kết thúc, kèm luồng thay thế và ngoại lệ. Các mã `BR-xxx` tham chiếu [quy tắc nghiệp vụ](./rules-business-rules.md); mã `D-xxx` tham chiếu [nhật ký quyết định](./decisions-business-log.md).

Hiện trạng 2026-12-20: UC-01–UC-05 và UC-07 (báo cáo mỏng) đã triển khai/kiểm chứng qua M1–M4; UC-06 chuyển bàn, UC-08 Employee tạo đơn hộ và các chỉ số báo cáo nâng cao của UC-07 vẫn chưa làm (mức `P`/`S`). Xem [roadmap](../roadmap-implementation.md).

## UC-01 — Khách vào bàn và gọi món

- **Actor:** Guest.
- **Trigger:** Khách quét mã QR tại bàn.
- **Preconditions:** Bàn tồn tại, QR hợp lệ, quán đang hoạt động.

**Luồng chính:**

1. Hệ thống xác định quán và bàn từ QR.
2. Nếu bàn chưa có phiên mở, hệ thống mở phiên mới; nếu có, khách vào phiên đó (BR-002, BR-003).
3. Khách có thể đặt tên hiển thị cho phiên hoặc bỏ qua (BR-008).
4. Hệ thống hiển thị thực đơn gồm các món đang bán.
5. Khách chọn món, tuỳ chọn đặt sẵn và ghi chú; gửi lần gọi.
6. Hệ thống tạo batch và các dòng món ở trạng thái `PENDING`, lưu snapshot tên, giá, tuỳ chọn (BR-021, BR-022).
7. Bếp và nhân viên nhận sự kiện realtime; khách thấy trạng thái từng món.

**Luồng thay thế:**

- Bàn đang có phiên mở: khách thấy thời lượng phiên và món chưa thanh toán trước khi tiếp tục (BR-007).
- Món vừa hết: món không còn trong thực đơn hoặc không cho gửi.

**Ngoại lệ:**

- QR sai hoặc quán bị ngưng: hiển thị lỗi, không mở phiên.
- Phiên vừa bị đóng: mở phiên mới theo BR-002.

**Kết thúc:** Phiên đang mở, batch mới được tạo, các món ở `PENDING`.

## UC-02 — Bếp xử lý món

- **Actor:** Kitchen.
- **Trigger:** Có món mới ở `PENDING` hoặc món đang chờ trong hàng đợi.
- **Preconditions:** Tài khoản Kitchen đang hoạt động, thuộc đúng quán.

**Luồng chính:**

1. Kitchen xem hàng đợi sắp theo `dueAt`, có nhãn sắp trễ hoặc trễ (BR-040, BR-041, BR-043).
2. Kitchen nhận món: `PENDING → ACCEPTED`.
3. Kitchen bắt đầu: `ACCEPTED → PREPARING`.
4. Kitchen báo xong: `PREPARING → READY`.
5. Nhân viên giao món: `READY → SERVED` (BR-027).
6. Mọi lần chuyển ghi lịch sử (BR-025).

**Luồng thay thế:**

- Hết nguyên liệu: Kitchen từ chối khi còn `PENDING` hoặc `ACCEPTED`, kèm lý do (BR-024).
- Nhân viên huỷ món sau khi bếp đã nhận: có lý do, ghi log.
- Cờ "gấp": Owner/Employee đặt, Kitchen thấy món được đẩy lên (BR-044).

**Ngoại lệ:**

- Hai Kitchen cùng nhận một món: chỉ một thao tác thắng (BR-026).
- Món đã bị huỷ hoặc đã `SERVED`: không cho chuyển tiếp.

**Kết thúc:** Món ở `READY` hoặc `SERVED`, lịch sử đầy đủ.

## UC-03 — Khách gọi nhân viên hoặc yêu cầu thanh toán

- **Actor:** Guest.
- **Trigger:** Khách bấm "Gọi nhân viên" hoặc "Yêu cầu thanh toán".
- **Preconditions:** Phiên đang mở.

**Luồng chính:**

1. Hệ thống kiểm tra chưa có yêu cầu mở cùng loại trong phiên (BR-057).
2. Tạo yêu cầu `PENDING`, gắn với phiên.
3. Employee/Owner nhận sự kiện realtime, mở danh sách yêu cầu.
4. Nhân viên nhận yêu cầu: `PENDING → ACKNOWLEDGED`.
5. Nhân viên xử lý xong: `ACKNOWLEDGED → DONE`.
6. Khách thấy trạng thái yêu cầu.

**Luồng thay thế:**

- Khách huỷ khi còn `PENDING` (BR-058).
- Nhân viên đóng yêu cầu sau khi đã nhận.

**Ngoại lệ:**

- Bấm lại khi yêu cầu đang mở: trả về yêu cầu hiện có, không tạo mới.
- Phiên đã đóng: không cho tạo yêu cầu.

**Kết thúc:** Yêu cầu hoàn tất, thời gian phản hồi được ghi để báo cáo.

## UC-04 — Nhân viên đóng phiên và thu tiền

- **Actor:** Employee hoặc Owner.
- **Trigger:** Khách yêu cầu thanh toán hoặc nhân viên chủ động đóng.
- **Preconditions:** Phiên đang mở, tài khoản thuộc đúng quán.

**Luồng chính:**

1. Nhân viên mở màn hình đóng phiên.
2. Hệ thống lập bill từ mọi món chưa huỷ hoặc chưa bị từ chối (BR-065).
3. Nếu còn món chưa `SERVED`, hệ thống liệt kê để nhân viên chọn huỷ hoặc vẫn tính (BR-066).
4. Nhân viên chọn phương thức tiền mặt hoặc VietQR (BR-067).
5. Nhân viên nhập số thực nhận; nếu thiếu, ghi lý do (BR-069).
6. Nhân viên xác nhận thanh toán.
7. Hệ thống đóng phiên, đưa bàn về trống, ghi nhận doanh thu (BR-070, BR-073).

**Luồng thay thế:**

- VietQR: hệ thống sinh mã với số tiền và nội dung tham chiếu; khách chuyển, báo đã chuyển; nhân viên đối chiếu rồi xác nhận (BR-072).
- Khách bỏ về: đóng phiên với lý do "không thanh toán" (BR-071).

**Ngoại lệ:**

- Phiên đã đóng: không cho thao tác.
- Kitchen cố xác nhận: bị từ chối (BR-068).

**Kết thúc:** Phiên đóng, bàn trống, khoản thanh toán và lịch sử được ghi.

## UC-05 — Quản lý thực đơn, bàn và nhân viên

- **Actor:** Owner; Employee với phạm vi được phép.
- **Trigger:** Thêm, sửa hoặc ngưng món, bàn, nhân viên.
- **Preconditions:** Tài khoản đúng quyền, thuộc đúng quán.

**Luồng chính:**

1. Người dùng mở màn hình quản lý tương ứng.
2. Hệ thống kiểm tra quyền theo BR-080 và BR-081.
3. Nếu tạo mới hoặc kích hoạt lại, hệ thống kiểm tra hạn mức (BR-083, BR-085).
4. Người dùng nhập hoặc sửa thông tin.
5. Hệ thống lưu và ghi nhật ký thay đổi (BR-082).

**Luồng thay thế:**

- Employee sửa món hoặc bàn: được phép, nhưng không được ngưng.
- Vượt hạn mức: chặn và báo số cụ thể (BR-085).

**Ngoại lệ:**

- Xoá cứng món hoặc bàn: không có thao tác này (BR-030).
- Sửa cấu hình nhận tiền, tài khoản, hạn mức bởi Employee: bị từ chối.

**Kết thúc:** Thay đổi được lưu, có audit.

## UC-06 — Chuyển bàn

- **Actor:** Employee hoặc Owner.
- **Trigger:** Nhóm khách đổi sang bàn khác.
- **Preconditions:** Phiên đang mở; bàn đích đang trống.

**Luồng chính:**

1. Nhân viên chọn phiên và bàn đích.
2. Hệ thống kiểm tra bàn đích không có phiên mở.
3. Hệ thống chuyển phiên sang bàn đích, giữ nguyên món và lịch sử.
4. Bàn cũ trở về trống; bàn mới ở trạng thái có khách.
5. Ghi log chuyển bàn (BR-009).

**Ngoại lệ:**

- Bàn đích đang có phiên: chặn, yêu cầu chọn bàn khác.
- Gộp bàn: không thuộc phạm vi (BR-010).

**Kết thúc:** Phiên nằm ở bàn mới, QR bàn mới dùng được cho phiên đó.

## UC-07 — Chủ quán xem báo cáo

- **Actor:** Owner.
- **Trigger:** Mở dashboard hoặc chọn khoảng ngày.
- **Preconditions:** Tài khoản Owner, thuộc đúng quán.

**Luồng chính:**

1. Owner chọn khoảng ngày.
2. Hệ thống tổng hợp doanh thu theo số thực nhận, tách thu đủ, thiếu, thừa, bỏ về (BR-073).
3. Hệ thống hiển thị số phiên, hoá đơn trung bình, top món.
4. Hệ thống hiển thị tỷ lệ từ chối, thời gian chế biến, tỷ lệ đúng hẹn, thời gian phản hồi yêu cầu và phân bố theo giờ.

**Luồng thay thế:**

- Không có dữ liệu trong khoảng: hiển thị trạng thái rỗng, không báo lỗi.

**Ngoại lệ:**

- Employee hoặc Kitchen mở báo cáo: bị từ chối (BR-080).

**Kết thúc:** Báo cáo chỉ đọc, không thay đổi dữ liệu.

## UC-08 — Nhân viên tạo đơn thay khách

- **Actor:** Employee hoặc Owner.
- **Trigger:** Khách gọi món bằng lời hoặc cần nhân viên nhập hộ.
- **Preconditions:** Phiên đang mở, tài khoản thuộc đúng quán.

**Luồng chính:**

1. Nhân viên chọn phiên hoặc bàn đang mở.
2. Hệ thống hiển thị thực đơn và các món đang bán.
3. Nhân viên chọn món, tuỳ chọn và ghi chú; gửi lần gọi.
4. Hệ thống tạo batch với `created_by_membership_id` là nhân viên; các món vào `PENDING` (BR-101).
5. Khách trong phiên thấy batch và trạng thái món.

**Luồng thay thế:**

- Bàn chưa có phiên: nhân viên mở phiên trước rồi nhập đơn.
- Món đang `SOLD_OUT` hoặc `HIDDEN`: không cho chọn.

**Ngoại lệ:**

- Phiên đã đóng: không cho tạo đơn.
- Tài khoản Kitchen: không có quyền tạo đơn.

**Kết thúc:** Batch mới gắn với phiên, có người tạo, khách thấy trong phiên.

## Related

- [Bối cảnh và phạm vi](./context-seatly-business.md)
- [Quy tắc nghiệp vụ](./rules-business-rules.md)
- [Câu hỏi mở](./open-questions-business.md)
