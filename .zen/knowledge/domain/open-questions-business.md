---
title: Open business questions
type: knowledge
status: active
updated: 2026-12-20
---

# Câu hỏi mở và giới hạn đã biết

> TL;DR: Những điểm chưa chốt, giả định đang dùng và giới hạn của phạm vi dự án. Mỗi mục ghi rõ tác động và bước tiếp theo để không bị biến thành quyết định ngầm.

## Context

Bộ tài liệu nghiệp vụ đã chốt phần lớn luồng chính. Tài liệu này giữ lại những chỗ còn mở, để người làm code và người viết báo cáo không tự quyết thay người phụ trách dự án.

## Câu hỏi mở

| ID    | Câu hỏi                                                              | Tác động                                                         | Bước tiếp theo                                                                                        |
| ----- | -------------------------------------------------------------------- | ---------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------- |
| OQ-01 | Ai đổi hạn mức khi không có PlatformAdmin?                           | Hiện phải sửa dữ liệu hoặc cấu hình; không có giao diện quản trị | Ghi là giới hạn đã biết; nếu cần demo, dùng seed hoặc script                                          |
| OQ-02 | QR tĩnh có thể bị quét từ xa; có cần cơ chế chống lạm dụng không?    | Người ngoài có thể mở phiên hoặc xem thực đơn nếu có URL         | Chấp nhận rủi ro trong phiên bản này; ghi hướng phát triển là QR ngắn hạn hoặc xác nhận của nhân viên |
| OQ-03 | Gộp bàn có cần làm đầy đủ không?                                     | Quán kê bàn cho nhóm đông phải dùng QR bàn chính                 | Giữ ngoài phạm vi; ghi workaround và hướng mở rộng                                                    |
| OQ-04 | Tách bill có cần không?                                              | Một số nhóm muốn trả riêng                                       | Giữ ngoài phạm vi; một phiên một khoản thanh toán                                                     |
| OQ-05 | Tuỳ chọn món có đổi giá (size, topping) có cần không?                | Ảnh hưởng mô hình món và bill                                    | Giữ ngoài phạm vi; preset không đổi giá là bản đã chốt                                                |
| OQ-06 | Có tự hiệu chỉnh capacity bếp từ dữ liệu thật không?                 | ETA chính xác hơn nhưng cần dữ liệu và vòng phản hồi             | Ghi là hướng phát triển; phiên bản này dùng cấu hình, mặc định 2                                      |
| OQ-07 | Chính sách lưu trữ, sao lưu và xoá dữ liệu dài hạn là gì?            | Chưa có cam kết nào; dữ liệu demo giữ toàn bộ                    | Ghi là giới hạn; quyết định trước khi triển khai thật                                                 |
| OQ-08 | Định hướng kỹ thuật ban đầu ghi Fastify nhưng hiện tại là NestJS     | Lệch tài liệu kiến trúc                                          | Đã chuyển sang NestJS và cập nhật tài liệu kiến trúc/roadmap; không sửa lịch sử quyết định            |
| OQ-09 | Các ngưỡng 20 món, 15 phút, buffer 5 phút, capacity 2 có đúng không? | Ảnh hưởng ETA và nhãn trễ                                        | Kiểm chứng bằng kịch bản demo; điều chỉnh sau khi đo                                                  |
| OQ-14 | Khoản khách bỏ về có cần theo dõi công nợ riêng không?               | Báo cáo doanh thu và đối soát                                    | Hiện chỉ tách trong báo cáo; chưa có workflow đòi nợ                                                  |

## Đã đóng

| OQ    | Quyết định | Ghi chú                                                                 |
| ----- | ---------- | ----------------------------------------------------------------------- |
| OQ-12 | D-021      | Không từ chối món sau khi thanh toán; thanh toán đóng phiên             |
| OQ-13 | D-022      | Giao diện tiếng Việt, chuỗi tập trung để sau này thêm i18n              |
| OQ-10 | D-034      | Unique `order_batches(session_id, idempotency_key)`; retry trả batch cũ |
| OQ-11 | D-035      | QR versioning và partial unique QR còn hiệu lực; đổi bill sinh QR mới   |

## Giả định đang dùng

- Một hoá đơn cho cả bàn; tách bill ngoài phạm vi.
- QR tĩnh trên bàn; khách vào lại bằng cách quét lại.
- Mỗi tài khoản nhân viên thuộc một quán và một vai trò; Owner toàn quyền trong quán.
- Không có PlatformAdmin; hạn mức do dữ liệu hoặc cấu hình hệ thống quyết định.
- Realtime là lớp đẩy sự kiện; REST là nguồn sự thật.
- Giao diện tiếng Việt; báo cáo dùng múi giờ Asia/Ho_Chi_Minh.

## Giới hạn đã biết

- Hệ thống đã triển khai M0–M4 và phần lớn M5 (xem [roadmap](../roadmap-implementation.md)); quy tắc lõi đã có code/test, các mục `P`/`S`/`F` còn lại vẫn là ý định hoặc defer.
- Chỉ có benchmark API tuần tự nhẹ ở M5 (`apps/api/scripts/benchmark-api.ts`): p50 đọc khoảng 124–500ms, ghi 843–1260ms trên local + Neon; chưa có load test đồng thời, chưa đo p95 theo tải/số kết nối nên các ngưỡng BR-098 vẫn là mục tiêu.
- Không có cơ chế quản trị nền tảng, không có thu phí, không có đối soát thanh toán tự động.
- Không có gộp bàn, tách bill, tuỳ chọn đổi giá, quản lý kho, giao hàng, loyalty, ERP, POS.

## Related

- [Bối cảnh và phạm vi](./context-seatly-business.md)
- [Nhật ký quyết định](./decisions-business-log.md)
- [Quy tắc nghiệp vụ](./rules-business-rules.md)
