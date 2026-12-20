---
id: business-analysis
title: Hoàn thiện tài liệu nghiệp vụ Seatly
status: done
created: 2026-12-01
updated: 2026-12-20
blockers: []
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

- Đã xong: phiên làm việc nghiệp vụ; các quyết định `D-001..D-028`, quy tắc `BR-001..BR-103`, use case `UC-01..UC-08`, câu hỏi mở `OQ-01..OQ-14`; năm tài liệu đã soạn, kiểm tra frontmatter/link và được người phụ trách xác nhận ngày 2026-12-16; `doctor` 0 lỗi (còn cảnh báo ngoài phạm vi task).
- Đang làm: không.
- Đang chờ: không.

## Quyết định

Toàn bộ quyết định nằm trong [nhật ký quyết định](../../../knowledge/domain/decisions-business-log.md). Các quyết định có hệ quả lớn nhất:

- D-002, D-003: phiên theo bàn và cách đóng phiên.
- D-009: thanh toán ghi nhận số thực nhận, có cờ thiếu/thừa.
- D-012, D-013: hàng đợi EDD và ETA dạng khoảng.
- D-010: Employee được quản lý món, bàn, QR nhưng không đụng nhóm tài chính.

## Rủi ro và cách xử lý

- Rủi ro (tại thời điểm đóng task): tài liệu bị đọc như đặc tả đã kiểm chứng, trong khi hệ thống chưa được triển khai.
- Giảm thiểu: mọi tài liệu ghi rõ Authority là ý định đã chấp nhận, chưa phải Observed.
- Khôi phục: nếu một quy tắc sai khi làm, thêm quyết định mới vào nhật ký và sửa quy tắc; không sửa lịch sử quyết định.

- Rủi ro: định hướng kỹ thuật ban đầu ghi Fastify nhưng hiện tại là NestJS.
- Giảm thiểu: ghi nhận trong câu hỏi mở OQ-08; người phụ trách dự án xử lý trong tài liệu kiến trúc.

## Danh mục artifact

| File                                          | Loại      | Ngày       | Ghi chú                    |
| --------------------------------------------- | --------- | ---------- | -------------------------- |
| `knowledge/domain/context-seatly-business.md` | knowledge | 2026-12-01 | Bối cảnh, hồ sơ B, phạm vi |
| `knowledge/domain/decisions-business-log.md`  | knowledge | 2026-12-01 | D-001 đến D-028            |
| `knowledge/domain/rules-business-rules.md`    | knowledge | 2026-12-01 | BR-001 đến BR-103          |
| `knowledge/domain/use-cases-core-flows.md`    | knowledge | 2026-12-01 | UC-01 đến UC-08            |
| `knowledge/domain/open-questions-business.md` | knowledge | 2026-12-01 | OQ-01 đến OQ-14            |

## Kiểm chứng và bằng chứng

| Tuyên bố                               | Bằng chứng                                 | Kết quả quan sát                                                        |
| -------------------------------------- | ------------------------------------------ | ----------------------------------------------------------------------- |
| `.zen` hợp lệ cấu trúc                 | `zen doctor --strict`                      | 0 lỗi; 8 cảnh báo ở `knowledge/nestjs/` ngoài phạm vi task (2026-12-16) |
| Năm tài liệu tồn tại và có frontmatter | Kiểm tra frontmatter và link nội bộ        | 5/5 tài liệu có frontmatter; link không lỗi (2026-12-16)                |
| Nội dung khớp quyết định đã chốt       | Rà soát thủ công của người phụ trách dự án | Người phụ trách xác nhận 2026-12-16                                     |

- Chưa chạy / chưa rõ (tại thời điểm đóng task): kiểm thử hành vi, vì chưa có code nghiệp vụ. Cập nhật 2026-12-20: hệ thống đã triển khai M0–M4 và phần lớn M5; hành vi lõi đã có e2e/benchmark, còn các mục `P`/`S`/`F` vẫn theo dõi ở roadmap/feature catalog.

## Liên kết

- Kiến thức: [Bối cảnh](../../../knowledge/domain/context-seatly-business.md), [Quyết định](../../../knowledge/domain/decisions-business-log.md), [Quy tắc](../../../knowledge/domain/rules-business-rules.md), [Use case](../../../knowledge/domain/use-cases-core-flows.md), [Câu hỏi mở](../../../knowledge/domain/open-questions-business.md)
- Nghiên cứu: không
- Tài nguyên dùng chung: [Quy ước archive cũ](../../../shared/paths-legacy-archive.md)

## Lịch sử trạng thái

| Ngày       | Từ      | Đến     | Lý do                                                                    |
| ---------- | ------- | ------- | ------------------------------------------------------------------------ |
| 2026-12-01 | —       | active  | Bắt đầu soạn bộ tài liệu nghiệp vụ                                       |
| 2026-12-02 | active  | pending | Tạm dừng để ưu tiên tác vụ nghiệp vụ khác                                |
| 2026-12-16 | pending | done    | Người phụ trách xác nhận nội dung 5 tài liệu ổn; cập nhật artifact index |

## Kết quả

Người phụ trách đã xác nhận năm tài liệu nghiệp vụ tạm thời đủ ổn để đóng task ngày 2026-12-16. Bộ tài liệu là nguồn ý định nghiệp vụ cho schema và code; các câu hỏi mở trong `open-questions-business.md` tiếp tục được theo dõi riêng, không chặn việc đóng task.

## Danh sách kiểm tra khi đóng task

- [x] Mục tiêu và kết quả đã được ghi lại.
- [x] Các tuyên bố quan trọng đã được phân loại.
- [x] Bằng chứng hoàn thành khớp với tuyên bố và đã được liên kết, hoặc `not run` được ghi rõ.
- [x] Các năng lực còn thiếu và điểm chưa rõ đã được ghi lại.
- [x] Trạng thái bàn giao đã được ghi lại.
- [x] Các vấn đề mở và rủi ro còn lại đã được liệt kê.
- [x] Các knowledge, research và shared resource liên quan đã được liên kết.
- [x] Task đã được chuyển sang đúng thư mục trạng thái.
- [x] `TASKS.md` đã được cập nhật.
