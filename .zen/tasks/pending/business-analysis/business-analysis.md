---
id: business-analysis
title: Hoàn thiện tài liệu nghiệp vụ Seatly
status: pending
created: 2026-12-01
updated: 2026-12-03
next_action: Rà soát năm tài liệu nghiệp vụ, sau đó đóng task.
blockers:
  - Người phụ trách dự án rà soát năm tài liệu nghiệp vụ
risk: medium
---

# Hoàn thiện tài liệu nghiệp vụ Seatly

## Mục tiêu

Chuyển kết quả phiên làm việc nghiệp vụ ngày 2026-12-01 thành bộ tài liệu ổn định, có mã tham chiếu, để dùng cho thiết kế, code, kiểm thử và báo cáo dự án.

## Phạm vi

Trong phạm vi:

- Bối cảnh, hồ sơ quán B, phạm vi và loại trừ.
- Nhật ký quyết định kèm lý do và phương án bị loại.
- Quy tắc nghiệp vụ có mã `BR-xxx`, gồm vòng đời món, phiên, bếp, yêu cầu, thanh toán, quyền, hạn mức, realtime.
- Use case lõi và câu hỏi mở.

Ngoài phạm vi:

- Viết code, thiết kế API, schema, hay cấu hình môi trường.
- Sửa tài liệu phạm vi.
- Quyết định thay người phụ trách dự án cho các mục trong `open-questions-business.md`.

## Trạng thái

- Đã xong: phiên làm việc nghiệp vụ; các quyết định D-001 đến D-020; năm tài liệu đã soạn; `doctor` sạch.
- Đang làm: không.
- Đang chờ: người phụ trách dự án duyệt nội dung.

## Quyết định

Toàn bộ quyết định nằm trong [nhật ký quyết định](../../../knowledge/domain/decisions-business-log.md). Các quyết định có hệ quả lớn nhất:

- D-002, D-003: phiên theo bàn và cách đóng phiên.
- D-009: thanh toán ghi nhận số thực nhận, có cờ thiếu/thừa.
- D-012, D-013: hàng đợi EDD và ETA dạng khoảng.
- D-010: Employee được quản lý món, bàn, QR nhưng không đụng nhóm tài chính.

## Rủi ro và cách xử lý

- Rủi ro: tài liệu bị đọc như đặc tả đã kiểm chứng, trong khi hệ thống chưa được triển khai.
- Giảm thiểu: mọi tài liệu ghi rõ Authority là ý định đã chấp nhận, chưa phải Observed.
- Khôi phục: nếu một quy tắc sai khi làm, thêm quyết định mới vào nhật ký và sửa quy tắc; không sửa lịch sử quyết định.

- Rủi ro: định hướng kỹ thuật ban đầu ghi Fastify nhưng hiện tại là NestJS.
- Giảm thiểu: ghi nhận trong câu hỏi mở OQ-08; người phụ trách dự án xử lý trong tài liệu kiến trúc.

## Danh mục artifact

| File                                          | Loại      | Ngày       | Ghi chú                    |
| --------------------------------------------- | --------- | ---------- | -------------------------- |
| `knowledge/domain/context-seatly-business.md` | knowledge | 2026-12-01 | Bối cảnh, hồ sơ B, phạm vi |
| `knowledge/domain/decisions-business-log.md`  | knowledge | 2026-12-01 | D-001 đến D-020            |
| `knowledge/domain/rules-business-rules.md`    | knowledge | 2026-12-01 | BR-001 đến BR-100          |
| `knowledge/domain/use-cases-core-flows.md`    | knowledge | 2026-12-01 | UC-01 đến UC-07            |
| `knowledge/domain/open-questions-business.md` | knowledge | 2026-12-01 | OQ-01 đến OQ-14            |

## Kiểm chứng và bằng chứng

| Tuyên bố                               | Bằng chứng                                 | Kết quả quan sát       |
| -------------------------------------- | ------------------------------------------ | ---------------------- |
| `.zen` khởi tạo đúng cấu trúc          | `zen doctor` sau init                      | 0 lỗi, 0 cảnh báo      |
| Năm tài liệu tồn tại và có frontmatter | Kiểm tra file và `zen doctor`              | Chưa chạy sau khi soạn |
| Nội dung khớp quyết định đã chốt       | Rà soát thủ công của người phụ trách dự án | Chưa chạy              |

- Chưa chạy / chưa rõ: kiểm thử hành vi, vì chưa có code.

## Liên kết

- Kiến thức: [Bối cảnh](../../../knowledge/domain/context-seatly-business.md), [Quyết định](../../../knowledge/domain/decisions-business-log.md), [Quy tắc](../../../knowledge/domain/rules-business-rules.md), [Use case](../../../knowledge/domain/use-cases-core-flows.md), [Câu hỏi mở](../../../knowledge/domain/open-questions-business.md)
- Nghiên cứu: không
- Tài nguyên dùng chung: [Quy ước archive cũ](../../../shared/paths-legacy-archive.md)

## Lịch sử trạng thái

| Ngày       | Từ     | Đến     | Lý do                                     |
| ---------- | ------ | ------- | ----------------------------------------- |
| 2026-12-01 | —      | active  | Bắt đầu soạn bộ tài liệu nghiệp vụ        |
| 2026-12-02 | active | pending | Tạm dừng để ưu tiên tác vụ nghiệp vụ khác |

## Kết quả

Bản nháp đầu tiên đã hoàn tất. Chưa được đóng vì còn chờ người phụ trách dự án rà soát nội dung và xác nhận.

## Danh sách kiểm tra khi đóng task

- [ ] Mục tiêu và kết quả đã được ghi lại.
- [ ] Các tuyên bố quan trọng đã được phân loại.
- [ ] Bằng chứng hoàn thành khớp với tuyên bố và đã được liên kết, hoặc `not run` được ghi rõ.
- [ ] Các năng lực còn thiếu và điểm chưa rõ đã được ghi lại.
- [ ] Trạng thái bàn giao đã được ghi lại.
- [ ] Các vấn đề mở và rủi ro còn lại đã được liệt kê.
- [ ] Các knowledge, research và shared resource liên quan đã được liên kết.
- [ ] Task đã được chuyển sang đúng thư mục trạng thái.
- [ ] `TASKS.md` đã được cập nhật.
