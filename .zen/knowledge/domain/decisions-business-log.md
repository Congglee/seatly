---
title: Business decision log
type: knowledge
status: active
updated: 2026-12-20
---

# Nhật ký quyết định nghiệp vụ

> TL;DR: Các quyết định nghiệp vụ đã được người phụ trách dự án chấp nhận ngày 2026-12-01, bổ sung các quyết định schema ngày 2026-12-16, kèm lý do và phương án bị loại. Đây là nhật ký chỉ thêm; quyết định mới ghi tiếp, quyết định cũ không sửa.

## Context

Nhật ký này lưu lại các quyết định định hình hệ thống mới, để sau này code, test và báo cáo cùng tham chiếu một chỗ. Nó không thay thế tài liệu phạm vi; nó giải thích những chỗ tài liệu phạm vi để mở hoặc đã lỗi thời.

Trạng thái của mọi mục: **accepted** — người phụ trách dự án đã chọn. Cập nhật 2026-12-20: nhiều quyết định đã được triển khai/kiểm chứng ở M0–M5 (xem [roadmap](../roadmap-implementation.md), code và e2e); nhật ký này vẫn giữ nguyên lịch sử quyết định, không sửa lại các dòng cũ.

## Decisions

| ID    | Quyết định                                                                                                                                                         | Lý do chính                                                  | Phương án bị loại                                           |
| ----- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ------------------------------------------------------------ | ----------------------------------------------------------- |
| D-001 | Hồ sơ B: quán ăn gia đình 15–30 bàn, 3–6 nhân viên, 30–60 phút, món chia sẻ, nhiều đợt gọi                                                                         | Khớp kịch bản quán đông mục tiêu                             | A (cà phê, quá đơn giản), C (quán nhậu, tách bill phức tạp) |
| D-002 | Phiên A1: một phiên/bàn, khách tự mở bằng QR, tối đa một phiên mở, nhân viên mở/đóng được                                                                          | Món chia sẻ và một bill; 3–6 nhân viên không thể mở từng bàn | A2 (nhân viên mở trước), B (phiên theo thiết bị)            |
| D-003 | Đóng phiên A: chỉ Owner/Employee đóng; không auto-close; khách vào phiên mở thấy cảnh báo, nhân viên nhận cảnh báo                                                 | Tránh trộn bill mà không chặn luồng tự phục vụ               | B (chặn khách), C (auto-close)                              |
| D-004 | Bếp thấy đơn ngay khi khách gửi; không qua nhân viên xác nhận                                                                                                      | Bếp là nút thắt, không thêm nút thắt thứ hai                 | B (nhân viên xác nhận trước)                                |
| D-005 | Vòng đời món `PENDING → ACCEPTED → PREPARING → READY → SERVED`, cộng `REJECTED`/`CANCELLED`; mọi chuyển ghi lịch sử                                                | Kiểm soát trạng thái và audit                                | Trạng thái phẳng kiểu cũ                                    |
| D-006 | `READY` tách khỏi `SERVED`; Owner toàn quyền trong quán                                                                                                            | Đo được thời gian chờ giao món; chủ quán tự nấu hoặc bưng    | Gộp `READY`/`SERVED`; Owner chỉ quyền quản trị              |
| D-007 | Yêu cầu `CALL_STAFF` và `REQUEST_BILL`, `PENDING → ACKNOWLEDGED → DONE/CANCELLED`; tối đa một yêu cầu mở mỗi loại                                                  | Phủ khoảng trống dịch vụ và đo thời gian phản hồi            | B (chỉ tín hiệu), C (chỉ yêu cầu thanh toán)                |
| D-008 | Bill gồm mọi món chưa `CANCELLED`/`REJECTED`; đóng phiên liệt kê món chưa giao; huỷ món đã làm phải có lý do và bị đánh dấu hao hụt                                | "Ăn gì trả nấy" và không âm thầm bỏ chi phí                  | B (chỉ tính `SERVED`), C (chọn tay từng món)                |
| D-009 | Thanh toán A: Employee/Owner xác nhận; nhập số thực nhận; thiếu/thừa gắn cờ và lý do; báo cáo tách                                                                 | Làm tròn và thối tiền là thực tế; cần audit                  | B (khớp tuyệt đối), C (chỉ bấm "đã thu đủ")                 |
| D-010 | Employee được quản lý món (kể cả giá), bàn và QR; không ngưng món/bàn, không cấu hình nhận tiền, tài khoản, hạn mức; mọi thay đổi ghi audit                        | Owner vắng vẫn chạy được; giới hạn ở nhóm rủi ro             | B (cờ quản lý ca), C (Owner-only)                           |
| D-011 | Không xoá cứng món và bàn; chỉ ngưng hoặc ẩn; chỉ Owner được ngưng                                                                                                 | Bảo toàn lịch sử đơn và báo cáo                              | Xoá cứng                                                    |
| D-012 | Hàng đợi EDD: `dueAt = gửi + prep + buffer 5'`; tie-break theo giờ gửi; "đông" = ≥20 món chưa xong hoặc món lâu nhất >15'                                          | Dùng thời gian chế biến và khớp ETA                          | A (FIFO), C (điểm tổng hợp)                                 |
| D-013 | ETA B: khoảng 5 phút quanh ước lượng, đổi theo trạng thái hoặc mức tải; bếp thấy countdown; capacity mặc định 2, cấu hình nâng cao                                 | Khoảng hấp thụ sai số; không hứa chính xác                   | A (không ETA), C (countdown từng phút)                      |
| D-014 | Tuỳ chọn B: preset theo món, không đổi giá; gộp khi cùng món + cùng tập tuỳ chọn + cùng ghi chú                                                                    | Gộp món đáng tin, bếp đọc rõ                                 | A (ghi chú tự do), C (tuỳ chọn đổi giá)                     |
| D-015 | Danh tính B: tên hiển thị tuỳ chọn ở cấp phiên; mặc định "Bàn X"; người mở đặt, nhân viên sửa, người vào sau không                                                 | Thân thiện mà không bắt buộc                                 | A (không tên), C (bắt buộc tên theo thiết bị)               |
| D-016 | Chỉ chuyển bàn; gộp bàn ngoài phạm vi; bàn đích phải trống; ghi log                                                                                                | Gộp bàn hiếm, có workaround vật lý                           | B (gộp bàn trống), C (gộp đầy đủ)                           |
| D-017 | Hạn mức A: tính mục đang hoạt động; chặn cứng khi tạo hoặc kích hoạt; mặc định 30 bàn/60 món/8 nhân viên; Owner chỉ xem                                            | Nhất quán với quy tắc không xoá cứng                         | B (tính cả mục ẩn), C (cảnh báo mềm)                        |
| D-018 | Realtime A: Socket.IO + refetch khi nối lại, không polling dự phòng; room theo quán, vai trò, phiên; p95 <2s; 100 khách + 10 nhân viên mỗi quán                    | REST là nguồn sự thật; refetch xử lý sự kiện bị lỡ           | B (polling dự phòng), C (chỉ polling)                       |
| D-019 | Báo cáo B: doanh thu tại xác nhận thanh toán theo số thực nhận; thiếu/thừa/bỏ về tách riêng; Asia/Ho_Chi_Minh; chỉ Owner; tám nhóm chỉ số                          | Chứng minh phần tối ưu bếp có tác dụng                       | A (tối thiểu), C (đầy đủ)                                   |
| D-020 | Giữ nguyên các loại trừ: không PlatformAdmin, không gộp bàn, không tách bill, không tuỳ chọn đổi giá, không webhook/hoàn tiền, không kho/giao hàng/loyalty/ERP/POS | Giữ phạm vi dự án                                            | Mở rộng từng phần                                           |

| D-021 | Không từ chối món sau khi thanh toán; thanh toán đóng phiên; sự cố sau thanh toán xử lý ngoài hệ thống | Nhất quán với quy tắc đóng phiên; tránh mở lại và hoàn tiền | B (Owner mở lại phiên), C (nghiệp vụ adjustment/refund riêng) |
| D-022 | Giao diện chỉ tiếng Việt, chuỗi tập trung để sau này thêm i18n | Phù hợp người dùng mục tiêu; không tăng phạm vi dịch | B (song ngữ ngay), C (hardcode không chuẩn bị) |

| D-023 | Tuỳ chọn món dạng danh sách phẳng theo món; chọn nhiều; không nhóm, không min/max | Khớp D-014; giảm bảng và ràng buộc | B (nhóm min/max), C (nhóm chỉ hiển thị) |
| D-024 | Phiên dùng chung, không token thiết bị; mọi thiết bị có QR đều thao tác được trong phiên | Đơn giản, khớp D-015; QR nằm trên bàn | B (token thiết bị) |
| D-025 | Cô lập tenant bằng service scoping + integration test ở v1; composite FK là hardening | Giữ schema/Prisma đơn giản; đủ cho quy mô 100 quán | B (composite FK toàn bộ), C (hybrid) |
| D-026 | `menu_items.image_url` nằm trong phạm vi; lưu URL ảnh món | Đề cương có quản lý hình ảnh; draft bỏ sót | Không có ảnh (mất tính năng) |
| D-027 | `MenuItemStatus` thêm `SOLD_OUT`; Owner/Employee/Kitchen bật/tắt; `HIDDEN` chỉ Owner; quota tính `ACTIVE + SOLD_OUT` | Quy tắc "đánh dấu hết món" đã chốt; HIDDEN là dài hạn | Chỉ `ACTIVE/HIDDEN` (không biểu diễn hết món tạm thời) |
| D-028 | Employee được tạo đơn thay khách; batch ghi `created_by_membership_id`; khách trong phiên thấy đơn | Quyết định đã chốt ở vòng 9 nhưng chưa ghi vào tài liệu | Không cho tạo đơn hộ (quán phải dùng giấy) |
| D-029 | Thanh toán dùng một cột `payments.reconciliation_note`; bắt buộc có lý do non-blank khi `UNDERPAID` hoặc `OVERPAID`, `NULL` khi `EXACT` | Thống nhất D-009 và BR-069; một khoản chỉ thiếu hoặc thừa nên một cột đủ | Hai cột `underpaid_reason`/`overpaid_reason` rời rạc |
| D-030 | Bàn có `capacity` nullable kèm CHECK dương; tên bàn `ACTIVE` unique theo quán với `lower(btrim(name))` | Đáp ứng catalog sức chứa mà không chặn seed/UI; tránh gọi nhầm bàn trùng tên | Bỏ sức chứa hoặc unique tên bàn kể cả bàn `INACTIVE` |
| D-031 | Đóng phiên lưu `closed_by_membership_id` và `close_note` (bắt buộc với `VOIDED`); đóng băng trạng thái món, loại phiên `CLOSED` khỏi kitchen queue, tự đóng service request còn mở trong transaction đóng phiên | Có bằng chứng ai đóng/lý do void; tránh món mồ côi trong hàng đợi bếp | Xoá món hoặc tự đánh dấu món chưa giao là `SERVED` |
| D-032 | Giữ `refresh_tokens.replaced_by_token_id` nullable unique kèm CHECK self-reference/revoked; rotation atomic, chưa làm chain-walk/family revoke | Đủ audit rotation cho demo, không thêm phức tạp refresh đồng thời | Bỏ audit rotation hoặc reuse detection toàn chuỗi |
| D-033 | `service_requests` không có ghi chú huỷ tự do; chỉ lưu actor và timestamp | BR-059 cấm ghi chú tự do trong yêu cầu | Thêm `cancelled_reason` khi chưa có nhu cầu báo cáo |
| D-034 | Unique `order_batches(session_id, idempotency_key)`; retry cùng key trả batch đã tạo; chưa thêm `request_hash` ở M0 | Chống double-click/retry mạng theo OQ-10 với chi phí thấp | So sánh canonical payload bằng `request_hash` ở demo |
| D-035 | Unique `payment_qrs(session_id, version)` và partial unique một QR còn hiệu lực mỗi phiên; đổi bill vô hiệu QR cũ và sinh version mới trong transaction | Đáp ứng OQ-11, tránh khách chuyển theo QR cũ | Xoá QR cũ hoặc cho nhiều QR cùng hiệu lực |

## Consequences

- Mô hình phiên, đơn và thanh toán khác căn bản so với code cũ: code cũ tạo `Guest` theo thiết bị, `Order` là một dòng món và gắn `Paid` vào từng món.
- Phần tối ưu bếp từ chỗ là câu khẩu hiệu trở thành bộ quy tắc kiểm chứng được: `dueAt`, EDD, ngưỡng đông, ETA khoảng, capacity.
- Ba khoảng trống của phạm vi ban đầu được lấp: yêu cầu gọi nhân viên, tuỳ chọn món, và quyền của Employee khi Owner vắng.
- Định hướng kỹ thuật ban đầu ghi Fastify; định hướng hiện tại là NestJS. Tài liệu kiến trúc/roadmap đã cập nhật sang NestJS; đây không phải quyết định nghiệp vụ.

## Unknowns

- Phần lớn quyết định lõi đã có code/e2e; các mục `P`/`S`/`F` chưa làm (chuyển bàn, ETA/cảnh báo quán đông, cờ gấp, Employee tạo đơn hộ, báo cáo nâng cao, tài khoản nhân viên) vẫn chưa có bằng chứng runtime.
- Các ngưỡng 20 món, 15 phút, buffer 5 phút và capacity 2 là giá trị khởi điểm, cần kiểm chứng khi demo.

## Related

- [Bối cảnh và phạm vi](./context-seatly-business.md)
- [Quy tắc nghiệp vụ](./rules-business-rules.md)
- [Câu hỏi mở](./open-questions-business.md)
