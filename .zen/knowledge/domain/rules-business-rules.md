---
title: Business rules
type: knowledge
status: active
updated: 2026-12-20
---

# Quy tắc nghiệp vụ Seatly

> TL;DR: Bộ quy tắc kiểm chứng được cho phiên, đơn, bếp, yêu cầu, thanh toán, quyền, hạn mức và realtime. Mỗi quy tắc có mã ổn định để code, test và báo cáo cùng tham chiếu.

## Context

Tài liệu này chuyển các quyết định trong [nhật ký quyết định](./decisions-business-log.md) thành quy tắc vận hành. Nó là **Authoritative cho ý định thiết kế** tính đến 2026-12-02. Cập nhật 2026-12-20: phần lớn quy tắc đã được thực thi và kiểm chứng trong code/e2e qua M1–M4 (xem [roadmap](../roadmap-implementation.md) và các task done); code/test là nguồn hành vi hiện tại, tài liệu này giữ ý định thiết kế và các mục còn defer.

Cách đọc: mã `BR-xxx` dùng cố định trong code, test và báo cáo. Khi một quy tắc thay đổi, thêm quyết định mới vào nhật ký và sửa quy tắc tại đây; không tái sử dụng mã cũ cho nghĩa khác.

## Vòng đời món

| Từ                                | Sang        | Ai được làm            | Điều kiện                        |
| --------------------------------- | ----------- | ---------------------- | -------------------------------- |
| —                                 | `PENDING`   | Guest                  | Tự động khi gửi món              |
| `PENDING`                         | `ACCEPTED`  | Kitchen                | Bếp nhận làm                     |
| `PENDING`                         | `REJECTED`  | Kitchen                | Kèm lý do                        |
| `PENDING`                         | `CANCELLED` | Guest, Employee, Owner | Khách chỉ huỷ được ở bước này    |
| `ACCEPTED`                        | `PREPARING` | Kitchen                | Bắt đầu chế biến                 |
| `ACCEPTED`                        | `REJECTED`  | Kitchen                | Kèm lý do; chỉ trước khi bắt đầu |
| `ACCEPTED`                        | `CANCELLED` | Employee, Owner        | Kèm lý do                        |
| `PREPARING`                       | `READY`     | Kitchen                | Món xong                         |
| `PREPARING`                       | `CANCELLED` | Employee, Owner        | Kèm lý do; Kitchen không tự huỷ  |
| `READY`                           | `SERVED`    | Employee, Owner        | Đã mang ra bàn                   |
| `READY`                           | `CANCELLED` | Employee, Owner        | Kèm lý do, trường hợp hiếm       |
| `SERVED`, `REJECTED`, `CANCELLED` | —           | —                      | Trạng thái cuối                  |

## Phiên phục vụ

| ID     | Quy tắc                                                                                                                                                                        |
| ------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| BR-001 | Một bàn có tối đa một phiên mở tại một thời điểm.                                                                                                                              |
| BR-002 | Phiên mở khi khách đầu tiên quét QR hợp lệ trên bàn không có phiên mở, hoặc khi Owner/Employee mở.                                                                             |
| BR-003 | Khách quét QR khi bàn đang có phiên mở thì vào phiên đó; không tạo phiên mới.                                                                                                  |
| BR-004 | Phiên chỉ đóng bởi Owner/Employee, khi xác nhận thanh toán hoặc huỷ có lý do.                                                                                                  |
| BR-005 | Không tự động đóng phiên theo thời gian.                                                                                                                                       |
| BR-006 | Đóng phiên đưa bàn về trạng thái trống.                                                                                                                                        |
| BR-007 | Khách vào phiên đang mở thấy thời lượng phiên và món chưa thanh toán; nhân viên nhận cảnh báo nếu phiên vượt ngưỡng, mặc định 90 phút và cấu hình trong `restaurant_settings`. |
| BR-008 | Tên hiển thị của phiên là tuỳ chọn, mặc định "Bàn X"; người mở đặt, nhân viên sửa, người vào sau không.                                                                        |
| BR-009 | Chuyển bàn: chỉ Owner/Employee; bàn đích phải trống; giữ nguyên món và lịch sử; ghi log.                                                                                       |
| BR-010 | Gộp bàn không thuộc phạm vi phiên bản này.                                                                                                                                     |

## Đơn và món

| ID     | Quy tắc                                                                                                                                                       |
| ------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| BR-020 | Mỗi lần gửi món tạo một `OrderBatch`; batch không có trạng thái riêng, chỉ là nhóm hiển thị.                                                                  |
| BR-021 | Mỗi dòng món lưu snapshot tên, giá, tuỳ chọn và ghi chú tại thời điểm gửi.                                                                                    |
| BR-022 | Món vào `PENDING` khi khách gửi; Kitchen thấy ngay.                                                                                                           |
| BR-023 | Khách chỉ huỷ món khi `PENDING`; sau đó chỉ Owner/Employee huỷ, có lý do.                                                                                     |
| BR-024 | Kitchen từ chối món khi `PENDING` hoặc `ACCEPTED`, có lý do; không từ chối sau khi `PREPARING`.                                                               |
| BR-025 | Chỉ chuyển trạng thái theo bảng; mọi lần chuyển ghi `OrderItemStatusHistory` gồm from, to, actor, time, note.                                                 |
| BR-026 | Một lần chuyển trạng thái chỉ thắng một lần; dùng transaction hoặc optimistic lock để tránh hai Kitchen cùng nhận.                                            |
| BR-027 | `READY` do Kitchen đánh; `SERVED` do Owner/Employee đánh.                                                                                                     |
| BR-028 | Owner làm được mọi bước của Employee và Kitchen trong quán mình.                                                                                              |
| BR-029 | Không có trạng thái `PAID` trên món; thanh toán thuộc phiên.                                                                                                  |
| BR-030 | Món và bàn không bị xoá cứng; chỉ ngưng hoặc ẩn; chỉ Owner được ngưng.                                                                                        |
| BR-031 | Gộp hiển thị chỉ khi cùng món, cùng tập tuỳ chọn và cùng ghi chú; dữ liệu vẫn lưu theo batch và item.                                                         |
| BR-101 | Employee được tạo `OrderBatch` thay khách trong phiên đang mở; batch ghi `created_by_membership_id`; khách trong phiên thấy batch.                            |
| BR-102 | `MenuItemStatus` gồm `ACTIVE`, `SOLD_OUT`, `HIDDEN`; Owner/Employee/Kitchen được bật/tắt `SOLD_OUT`; chỉ Owner được `HIDDEN`; quota tính `ACTIVE + SOLD_OUT`. |

## Hàng đợi bếp

| ID     | Quy tắc                                                                                                                                       |
| ------ | --------------------------------------------------------------------------------------------------------------------------------------------- |
| BR-040 | Hạn chót nội bộ `dueAt = submittedAt + prepMinutes + buffer`, buffer mặc định 5 phút.                                                         |
| BR-041 | Hàng đợi sắp theo `dueAt` tăng dần; cùng `dueAt` thì món gửi sớm hơn đứng trước.                                                              |
| BR-042 | "Đông" = từ 20 món chưa xong hoặc món chờ lâu nhất quá 15 phút; ngưỡng cấu hình theo quán.                                                    |
| BR-043 | Nhãn "sắp trễ" khi còn 5 phút tới `dueAt`; "trễ" khi đã quá `dueAt`.                                                                          |
| BR-044 | Cờ "gấp" do Owner/Employee đặt, có lý do; giảm `dueAt` 5 phút; Kitchen thấy nhưng không đặt.                                                  |
| BR-045 | Khách thấy khoảng 5 phút quanh ước lượng, đổi khi trạng thái hoặc mức tải đổi; không hiện countdown.                                          |
| BR-046 | Ước lượng dùng capacity (số món làm song song), mặc định 2, cấu hình nâng cao theo quán; nếu vượt `dueAt`, khách thấy "đang lâu hơn dự kiến". |
| BR-047 | Kitchen chỉ thấy hàng đợi đang hoạt động và món vừa xong trong ca; không thấy báo cáo doanh thu.                                              |

## Yêu cầu từ khách

| ID     | Quy tắc                                                                                       |
| ------ | --------------------------------------------------------------------------------------------- |
| BR-055 | Yêu cầu thuộc phiên, gồm loại `CALL_STAFF` hoặc `REQUEST_BILL`.                               |
| BR-056 | Trạng thái `PENDING → ACKNOWLEDGED → DONE`, có thể `CANCELLED`.                               |
| BR-057 | Mỗi phiên tối đa một yêu cầu mở cho mỗi loại; bấm lại khi đang chờ không tạo bản ghi mới.     |
| BR-058 | Khách huỷ được khi `PENDING`; sau `ACKNOWLEDGED` chỉ Owner/Employee đóng.                     |
| BR-059 | Không có chat hoặc ghi chú tự do trong yêu cầu; ghi thời điểm tạo, nhận, xong để đo phản hồi. |

## Thanh toán

| ID     | Quy tắc                                                                                                                                                                       |
| ------ | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| BR-065 | Bill gồm mọi món chưa `CANCELLED` hoặc `REJECTED`.                                                                                                                            |
| BR-066 | Khi đóng phiên còn món chưa `SERVED`, hệ thống liệt kê để nhân viên chọn huỷ hoặc vẫn tính; huỷ món đã `ACCEPTED`/`PREPARING`/`READY` phải có lý do và bị đánh dấu hao hụt.   |
| BR-103 | Hao hụt gồm `REJECTED` từ `ACCEPTED` và `CANCELLED` từ `ACCEPTED`/`PREPARING`/`READY`; báo cáo suy ra từ lịch sử trạng thái.                                                  |
| BR-067 | Mỗi phiên có một khoản thanh toán; phương thức `CASH` hoặc `VIETQR`.                                                                                                          |
| BR-068 | Chỉ Owner/Employee xác nhận thanh toán; Kitchen không có quyền.                                                                                                               |
| BR-069 | Nhân viên nhập số thực nhận; thiếu gắn cờ `UNDERPAID`, thừa gắn cờ `OVERPAID`; thiếu hoặc thừa đều phải có lý do trong `reconciliation_note`; không có luồng hoàn tiền.       |
| BR-070 | Xác nhận thanh toán đóng phiên; sau đó không nhận thêm món.                                                                                                                   |
| BR-071 | Khách bỏ về: đóng phiên với lý do "không thanh toán"; bill vẫn ghi đủ món; báo cáo tách khoản này.                                                                            |
| BR-072 | VietQR: mỗi quán cấu hình ngân hàng nhận tiền; QR sinh với đúng số tiền và nội dung tham chiếu phiên; khách báo đã chuyển; nhân viên đối chiếu và xác nhận; không có webhook. |
| BR-073 | Doanh thu ghi nhận tại thời điểm xác nhận thanh toán, theo số thực nhận; ngày tính theo Asia/Ho_Chi_Minh.                                                                     |

## Quyền và hạn mức

| ID     | Quy tắc                                                                                                                                        |
| ------ | ---------------------------------------------------------------------------------------------------------------------------------------------- |
| BR-080 | Owner toàn quyền trong quán; Employee quản lý món, bàn, QR, phiên, đơn, yêu cầu và thanh toán; Kitchen chỉ hàng đợi; Guest chỉ phiên của mình. |
| BR-081 | Employee không được ngưng món/bàn, không cấu hình nhận tiền, không quản lý tài khoản, không xem hạn mức.                                       |
| BR-082 | Mọi thay đổi món và bàn ghi nhật ký: ai, lúc nào, giá trị trước và sau.                                                                        |
| BR-083 | Hạn mức tính mục đang hoạt động: bàn khác `INACTIVE`, món khác `HIDDEN` (gồm `ACTIVE` và `SOLD_OUT`), nhân viên `ACTIVE`; không tính Owner.    |
| BR-084 | Mặc định 30 bàn, 60 món, 8 nhân viên; cấu hình theo quán; Owner không sửa.                                                                     |
| BR-085 | Chặn cứng khi tạo hoặc kích hoạt vượt trần; kiểm tra trong transaction; thông báo nêu số cụ thể.                                               |
| BR-086 | Owner chỉ xem hạn mức; không có PlatformAdmin trong phạm vi.                                                                                   |

## Realtime và yêu cầu phi chức năng

| ID     | Quy tắc                                                                                                              |
| ------ | -------------------------------------------------------------------------------------------------------------------- |
| BR-095 | Socket.IO đẩy sự kiện; REST là nguồn sự thật; refetch khi nối lại; không polling dự phòng.                           |
| BR-096 | Room `restaurant:{id}:staff`, `restaurant:{id}:kitchen`, `session:{id}`; khách chỉ vào phiên của mình.               |
| BR-097 | Sự kiện: phiên mở/đóng/chuyển bàn, batch mới, món đổi trạng thái, yêu cầu, thanh toán, món đổi trạng thái bán.       |
| BR-098 | p95 sự kiện dưới 2 giây; API đọc dưới 300ms, ghi dưới 500ms; 100 khách + 10 nhân viên mỗi quán; kiểm thử 2–3 tenant. |
| BR-099 | Màn hình bếp cảnh báo mất kết nối trong 5 giây; refetch trước khi cho thao tác tiếp.                                 |
| BR-100 | Đăng nhập giới hạn 5 lần/phút theo email và IP; QR token tối thiểu 128 bit; không rò dữ liệu giữa các quán.          |

## Invariants

| Invariant                   | Authority    | Validation owner           | Positive proof              | Negative proof              | Enforcement level |
| --------------------------- | ------------ | -------------------------- | --------------------------- | --------------------------- | ----------------- |
| Cô lập tenant               | D-010, D-025 | Backend + integration test | Quán A chỉ đọc dữ liệu A    | Truy cập chéo trả 403/404   | Bắt buộc          |
| Một phiên mở mỗi bàn        | D-002        | DB + service               | Hai lần quét tạo một phiên  | Mở phiên thứ hai bị từ chối | Bắt buộc          |
| Không xoá cứng món/bàn      | D-011        | API + DB                   | Ẩn món, lịch sử còn nguyên  | Không có endpoint xoá       | Bắt buộc          |
| Thanh toán đóng phiên       | D-009, D-003 | Service                    | Đơn sau khi đóng bị từ chối | Xác nhận lại bị từ chối     | Bắt buộc          |
| Không rò realtime giữa quán | D-018        | Gateway + test             | Khách A chỉ nhận sự kiện A  | Join room quán B bị từ chối | Bắt buộc          |

## Unknowns

- Phần lớn quy tắc lõi đã có code và bằng chứng e2e; các mục `P`/`S` chưa làm vẫn là ý định: chuyển bàn (BR-009), ETA/capacity/cảnh báo quán đông (BR-042, BR-045, BR-046), cờ gấp (BR-044), Employee tạo đơn hộ (BR-101) và báo cáo nâng cao.
- Các ngưỡng 20 món, 15 phút, buffer 5 phút và capacity 2 vẫn là default khởi điểm, chưa hiệu chỉnh từ dữ liệu demo.
- Chống gửi trùng đơn (D-034) và sinh lại/vô hiệu QR khi bill đổi (D-035) đã triển khai và có test; các câu hỏi còn mở khác xem [câu hỏi mở](./open-questions-business.md). Mục tiêu hiệu năng BR-098 mới có benchmark tuần tự nhẹ ở M5, chưa phải load test/đạt cam kết production.

## Related

- [Bối cảnh và phạm vi](./context-seatly-business.md)
- [Nhật ký quyết định](./decisions-business-log.md)
- [Use case lõi](./use-cases-core-flows.md)
