---
title: Seatly business context
type: knowledge
status: active
updated: 2026-12-20
---

# Bối cảnh và phạm vi nghiệp vụ Seatly

> TL;DR: Seatly là nền tảng web multi-tenant cho gọi món bằng QR và quản lý phục vụ tại bàn, thiết kế cho quán ăn gia đình 15–30 bàn. Đây là điểm vào của bộ tài liệu nghiệp vụ; quyết định và quy tắc chi tiết nằm ở các tài liệu cùng thư mục.

## Context

Bộ tài liệu này ghi lại kết quả phiên làm việc nghiệp vụ ngày 2026-12-01, trước khi viết code. Nó trả lời ba câu: sản phẩm dành cho ai, phạm vi đến đâu, và quyết định nào đã được người phụ trách dự án chấp nhận.

Nguồn đầu vào:

- Phạm vi sản phẩm do người phụ trách dự án xác nhận ngày 2026-12-01.
- Mã nguồn cũ — không nằm trong repo public này; maintainer giữ trong archive private, xem `../../shared/paths-legacy-archive.md`.
- Phiên làm việc nghiệp vụ ngày 2026-12-01 — nguồn của các quyết định trong bộ tài liệu này.

## Details

### Sản phẩm

Seatly số hoá quy trình gọi món và phục vụ tại bàn cho quán ăn, quán nước nhỏ và vừa:

- Khách quét QR tại bàn để xem thực đơn, gọi món nhiều lần, theo dõi trạng thái món và gọi nhân viên.
- Bếp nhận món ngay khi khách gửi, xử lý theo hàng đợi có ưu tiên và cập nhật trạng thái.
- Nhân viên theo dõi phiên, giao món, xử lý yêu cầu và thu tiền.
- Chủ quán quản lý thực đơn, bàn, nhân viên, cấu hình thanh toán và xem báo cáo.

### Hồ sơ quán mẫu (B)

Mọi quy tắc trong bộ tài liệu này bám vào một hồ sơ duy nhất:

- Quán ăn gia đình hoặc cơm văn phòng, 15–30 bàn.
- 3–6 nhân viên, 1–2 người đứng bếp.
- Mỗi lượt khách 30–60 phút; cao điểm trưa và tối.
- Món chia sẻ, khách gọi nhiều đợt trong cùng một lượt.
- Một hoá đơn cho cả bàn.

### Vai trò

| Vai trò  | Trách nhiệm chính                                                                                      |
| -------- | ------------------------------------------------------------------------------------------------------ |
| Owner    | Quản trị quán: thực đơn, bàn, nhân viên, cấu hình nhận tiền, hạn mức, báo cáo. Toàn quyền trong quán.  |
| Employee | Phục vụ: phiên, đơn, giao món, yêu cầu, thanh toán; được quản lý món và bàn theo quyền đã chốt.        |
| Kitchen  | Chế biến: nhận, từ chối, bắt đầu, báo xong món. Chỉ thấy hàng đợi và món vừa xong.                     |
| Guest    | Khách tại bàn: xem thực đơn, gọi món, theo dõi, gọi nhân viên, yêu cầu thanh toán. Không có tài khoản. |

### Trong phạm vi

- Multi-tenant: nhiều chủ quán dùng chung nền tảng, dữ liệu cô lập theo quán.
- Một Owner quản lý một quán; Employee/Kitchen do Owner tạo, mỗi tài khoản một quán và một vai trò.
- Phiên phục vụ theo bàn, nhiều lần gọi món, trạng thái món có kiểm soát và lịch sử.
- Hàng đợi bếp có ưu tiên, ETA cho khách, tuỳ chọn món và gộp hiển thị.
- Gọi nhân viên và yêu cầu thanh toán.
- Thanh toán tiền mặt hoặc VietQR, xác nhận thủ công.
- Hạn mức sử dụng miễn phí theo bàn, món, nhân viên.
- Báo cáo doanh thu và vận hành cơ bản.

### Ngoài phạm vi

- Một Owner quản lý nhiều quán hoặc chi nhánh; một nhân viên thuộc nhiều quán.
- Gói thuê bao, thu phí, PlatformAdmin.
- Webhook thanh toán, hoàn tiền, tranh chấp.
- Quản lý kho, công thức, giá vốn, nhà cung cấp.
- Đặt bàn, giao hàng, tích hợp nền tảng giao đồ ăn.
- Khách hàng thân thiết, khuyến mại, marketing.
- Kế toán, nhân sự, ERP.
- POS, máy in bếp, thiết bị chuyên dụng.
- Tên miền riêng, thương hiệu riêng cho từng quán.
- Phân tích dữ liệu nâng cao, dự đoán, AI.
- Gộp bàn, tách bill, tuỳ chọn món có đổi giá.

## Authority

Các quyết định trong bộ tài liệu này được người phụ trách dự án chấp nhận ngày 2026-12-01. Chúng là **Authoritative cho ý định thiết kế**. Cập nhật 2026-12-20: hệ thống đã triển khai M0–M4 và phần lớn M5; hành vi hiện tại được quan sát từ code/test/runtime theo [roadmap](../roadmap-implementation.md), không sửa lại lịch sử quyết định ở đây.

Phạm vi sản phẩm do người phụ trách dự án xác nhận. Nếu một quyết định trong bộ tài liệu này thay đổi phạm vi, ghi quyết định mới vào nhật ký và nêu rõ hệ quả.

## Decisions and constraints

- Hồ sơ B là hồ sơ duy nhất dùng để thiết kế và kiểm thử.
- Một hoá đơn cho cả bàn; tách bill ngoài phạm vi.
- Không xoá cứng món và bàn; chỉ ngưng hoặc ẩn.
- Không có PlatformAdmin; hạn mức do dữ liệu hoặc cấu hình hệ thống quyết định.
- Realtime là lớp đẩy sự kiện; REST là nguồn sự thật.

## Unknowns

- Một số mục `P`/`S` trong phạm vi (chuyển bàn, ETA/cảnh báo quán đông, cờ gấp, Employee tạo đơn hộ, quản lý tài khoản nhân viên, báo cáo nâng cao) chưa triển khai; xem [reference-feature-catalog.md](../reference-feature-catalog.md).
- Định hướng kỹ thuật ban đầu ghi Fastify; hiện tại là NestJS và tài liệu kiến trúc/roadmap đã cập nhật.
- Chính sách lưu trữ và sao lưu dài hạn chưa được quyết định.

## Related

- [Nhật ký quyết định](./decisions-business-log.md)
- [Quy tắc nghiệp vụ](./rules-business-rules.md)
- [Use case lõi](./use-cases-core-flows.md)
- [Câu hỏi mở](./open-questions-business.md)
- [Bảng chú giải thuật ngữ](../glossary-seatly.md)
- Mã nguồn cũ — archive private của maintainer; xem `../../shared/paths-legacy-archive.md`.
