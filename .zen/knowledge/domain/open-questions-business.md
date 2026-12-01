---
title: Open business questions
type: knowledge
status: active
updated: 2026-12-01
---

# Câu hỏi mở và giới hạn đã biết

> TL;DR: Những điểm chưa chốt, giả định đang dùng và giới hạn của phạm vi dự án. Mỗi mục ghi rõ tác động và bước tiếp theo để không bị biến thành quyết định ngầm.

## Context

Bộ tài liệu nghiệp vụ đã chốt phần lớn luồng chính. Tài liệu này giữ lại những chỗ còn mở, để người làm code và người viết báo cáo không tự quyết thay người phụ trách dự án.

## Câu hỏi mở

| ID    | Câu hỏi                                                              | Tác động                                                         | Bước tiếp theo                                                                                                    |
| ----- | -------------------------------------------------------------------- | ---------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------- |
| OQ-01 | Ai đổi hạn mức khi không có PlatformAdmin?                           | Hiện phải sửa dữ liệu hoặc cấu hình; không có giao diện quản trị | Ghi là giới hạn đã biết; nếu cần demo, dùng seed hoặc script                                                      |
| OQ-02 | QR tĩnh có thể bị quét từ xa; có cần cơ chế chống lạm dụng không?    | Người ngoài có thể mở phiên hoặc xem thực đơn nếu có URL         | Chấp nhận rủi ro trong phiên bản này; ghi hướng phát triển là QR ngắn hạn hoặc xác nhận của nhân viên             |
| OQ-03 | Gộp bàn có cần làm đầy đủ không?                                     | Quán kê bàn cho nhóm đông phải dùng QR bàn chính                 | Giữ ngoài phạm vi; ghi workaround và hướng mở rộng                                                                |
| OQ-04 | Tách bill có cần không?                                              | Một số nhóm muốn trả riêng                                       | Giữ ngoài phạm vi; một phiên một khoản thanh toán                                                                 |
| OQ-05 | Tuỳ chọn món có đổi giá (size, topping) có cần không?                | Ảnh hưởng mô hình món và bill                                    | Giữ ngoài phạm vi; preset không đổi giá là bản đã chốt                                                            |
| OQ-06 | Có tự hiệu chỉnh capacity bếp từ dữ liệu thật không?                 | ETA chính xác hơn nhưng cần dữ liệu và vòng phản hồi             | Ghi là hướng phát triển; phiên bản này dùng cấu hình, mặc định 2                                                  |
| OQ-07 | Chính sách lưu trữ, sao lưu và xoá dữ liệu dài hạn là gì?            | Chưa có cam kết nào; dữ liệu demo giữ toàn bộ                    | Ghi là giới hạn; quyết định trước khi triển khai thật                                                             |
| OQ-08 | Định hướng kỹ thuật ban đầu ghi Fastify nhưng hiện tại là NestJS     | Lệch tài liệu kiến trúc                                          | Cập nhật tài liệu kiến trúc; không tự sửa lịch sử quyết định                                                      |
| OQ-09 | Các ngưỡng 20 món, 15 phút, buffer 5 phút, capacity 2 có đúng không? | Ảnh hưởng ETA và nhãn trễ                                        | Kiểm chứng bằng kịch bản demo; điều chỉnh sau khi đo                                                              |
| OQ-10 | Chống gửi trùng đơn khi khách bấm hai lần hoặc mạng retry thế nào?   | Có thể tạo hai batch giống nhau, làm bếp làm trùng               | Cần một khóa idempotency theo phiên và nội dung gửi; chưa chốt cơ chế                                             |
| OQ-11 | Khi bill thay đổi sau khi đã hiện QR, có sinh lại QR không?          | Khách có thể chuyển sai số tiền                                  | Chốt: QR chỉ hiện ở màn hình đóng phiên; nếu bill đổi, sinh lại và vô hiệu QR cũ. Cần xác nhận khi làm thanh toán |
| OQ-12 | Sau khi khách đã thanh toán, bếp còn được từ chối món không?         | Ảnh hưởng hoá đơn và trải nghiệm                                 | Đề xuất: không; thanh toán đóng phiên, mọi điều chỉnh phải trước khi xác nhận                                     |
| OQ-13 | Giao diện chỉ tiếng Việt hay cần đa ngôn ngữ?                        | Ảnh hưởng phạm vi và kiểm thử                                    | Đề xuất tiếng Việt cho phiên bản này; ghi i18n là hướng phát triển                                                |
| OQ-14 | Khoản khách bỏ về có cần theo dõi công nợ riêng không?               | Báo cáo doanh thu và đối soát                                    | Hiện chỉ tách trong báo cáo; chưa có workflow đòi nợ                                                              |

## Giả định đang dùng

- Một hoá đơn cho cả bàn; tách bill ngoài phạm vi.
- QR tĩnh trên bàn; khách vào lại bằng cách quét lại.
- Mỗi tài khoản nhân viên thuộc một quán và một vai trò; Owner toàn quyền trong quán.
- Không có PlatformAdmin; hạn mức do dữ liệu hoặc cấu hình hệ thống quyết định.
- Realtime là lớp đẩy sự kiện; REST là nguồn sự thật.
- Giao diện tiếng Việt; báo cáo dùng múi giờ Asia/Ho_Chi_Minh.

## Giới hạn đã biết

- Hệ thống mới chưa được triển khai; mọi quy tắc là ý định đã chấp nhận, chưa phải hành vi quan sát được.
- Không có bằng chứng hiệu năng; các ngưỡng p95 và số kết nối là mục tiêu, chưa đo.
- Không có cơ chế quản trị nền tảng, không có thu phí, không có đối soát thanh toán tự động.
- Không có gộp bàn, tách bill, tuỳ chọn đổi giá, quản lý kho, giao hàng, loyalty, ERP, POS.

## Related

- [Bối cảnh và phạm vi](./context-seatly-business.md)
- [Nhật ký quyết định](./decisions-business-log.md)
- [Quy tắc nghiệp vụ](./rules-business-rules.md)
