---
id: business-analysis
title: Business analysis documentation
status: pending
created: 2026-12-01
updated: 2026-12-02
next_action: Review the five business documents, then close the task.
blockers:
  - Owner review of the five business documents
risk: medium
---

# Hoàn thiện tài liệu nghiệp vụ Seatly

## Goal

Chuyển kết quả phiên làm việc nghiệp vụ ngày 2026-12-01 thành bộ tài liệu ổn định, có mã tham chiếu, để dùng cho thiết kế, code, kiểm thử và báo cáo dự án.

## Scope

In scope:

- Bối cảnh, hồ sơ quán B, phạm vi và loại trừ.
- Nhật ký quyết định kèm lý do và phương án bị loại.
- Quy tắc nghiệp vụ có mã `BR-xxx`, gồm vòng đời món, phiên, bếp, yêu cầu, thanh toán, quyền, hạn mức, realtime.
- Use case lõi và câu hỏi mở.

Out of scope:

- Viết code, thiết kế API, schema, hay cấu hình môi trường.
- Sửa tài liệu phạm vi.
- Quyết định thay người phụ trách dự án cho các mục trong `open-questions-business.md`.

## Status

- Done: phiên làm việc nghiệp vụ; các quyết định D-001 đến D-020; năm tài liệu đã soạn; `doctor` sạch.
- In progress: không.
- Pending: người phụ trách dự án duyệt nội dung.

## Decisions

Toàn bộ quyết định nằm trong [nhật ký quyết định](../../knowledge/domain/decisions-business-log.md). Các quyết định có hệ quả lớn nhất:

- D-002, D-003: phiên theo bàn và cách đóng phiên.
- D-009: thanh toán ghi nhận số thực nhận, có cờ thiếu/thừa.
- D-012, D-013: hàng đợi EDD và ETA dạng khoảng.
- D-010: Employee được quản lý món, bàn, QR nhưng không đụng nhóm tài chính.

## Risks and recovery

- Risk: tài liệu bị đọc như đặc tả đã kiểm chứng, trong khi hệ thống chưa được triển khai.
- Mitigation: mọi tài liệu ghi rõ Authority là ý định đã chấp nhận, chưa phải Observed.
- Recovery: nếu một quy tắc sai khi làm, thêm quyết định mới vào nhật ký và sửa quy tắc; không sửa lịch sử quyết định.

- Risk: định hướng kỹ thuật ban đầu ghi Fastify nhưng hiện tại là NestJS.
- Mitigation: ghi nhận trong câu hỏi mở OQ-08; người phụ trách dự án xử lý trong tài liệu kiến trúc.

## Artifact index

| File | Type | Date | Notes |
| --- | --- | --- | --- |
| `knowledge/domain/context-seatly-business.md` | knowledge | 2026-12-01 | Bối cảnh, hồ sơ B, phạm vi |
| `knowledge/domain/decisions-business-log.md` | knowledge | 2026-12-01 | D-001 đến D-020 |
| `knowledge/domain/rules-business-rules.md` | knowledge | 2026-12-01 | BR-001 đến BR-100 |
| `knowledge/domain/use-cases-core-flows.md` | knowledge | 2026-12-01 | UC-01 đến UC-07 |
| `knowledge/domain/open-questions-business.md` | knowledge | 2026-12-01 | OQ-01 đến OQ-14 |

## Validation and proof

| Claim | Proof | Observed result |
| --- | --- | --- |
| `.zen` khởi tạo đúng cấu trúc | `zen doctor` sau init | 0 errors, 0 warnings |
| Năm tài liệu tồn tại và có frontmatter | Kiểm tra file và `zen doctor` | Chưa chạy sau khi soạn |
| Nội dung khớp quyết định đã chốt | Rà soát thủ công của người phụ trách dự án | Chưa chạy |

- Not run / unknown: kiểm thử hành vi, vì chưa có code.

## Links

- Knowledge: [Bối cảnh](../../knowledge/domain/context-seatly-business.md), [Quyết định](../../knowledge/domain/decisions-business-log.md), [Quy tắc](../../knowledge/domain/rules-business-rules.md), [Use case](../../knowledge/domain/use-cases-core-flows.md), [Câu hỏi mở](../../knowledge/domain/open-questions-business.md)
- Research: none
- Shared: [Quy ước archive cũ](../../shared/paths-legacy-archive.md)

## Status history

| Date | From | To | Reason |
| --- | --- | --- | --- |
| 2026-12-01 | — | active | Bắt đầu soạn bộ tài liệu nghiệp vụ |
| 2026-12-02 | active | pending | Tạm dừng để ưu tiên tác vụ nghiệp vụ khác |

## Result

Bản nháp đầu tiên đã hoàn tất. Chưa được đóng vì còn chờ người phụ trách dự án rà soát nội dung và xác nhận.

## Close checklist

- [ ] Goal and outcome are recorded.
- [ ] Material claims are classified.
- [ ] Completion proof is claim-matched and linked, or `not run` is stated explicitly.
- [ ] Missing capabilities and unknowns are recorded.
- [ ] Delivery status is recorded.
- [ ] Open issues and residual risks are listed.
- [ ] Related knowledge, research, and shared resources are linked.
- [ ] The task is moved to the correct status folder.
- [ ] `TASKS.md` is updated.
