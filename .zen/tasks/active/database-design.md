---
id: database-design
title: Database schema design
status: active
created: 2026-12-02
updated: 2026-12-02
next_action: Approve the data-architect handoff and review the schema draft.
blockers:
  - Handoff approval pending
risk: medium
---

# Thiết kế cơ sở dữ liệu

## Goal

Chuyển quy tắc nghiệp vụ và domain model thành thiết kế schema PostgreSQL + Prisma, gồm ERD, bảng, cột, khóa, ràng buộc, index, migration plan và seed plan.

## Scope

In scope:

- ERD và mô tả bảng.
- Cột, kiểu dữ liệu, nullability, default, khóa chính, khóa ngoại.
- Unique, check, partial index và index theo tenant.
- Enums cho trạng thái.
- Prisma schema draft.
- Migration plan, không chạy migration.
- Seed plan cho hồ sơ B.

Out of scope:

- Code ứng dụng, API, UI.
- Kết nối database thật hoặc chạy migration.
- Thay đổi quy tắc nghiệp vụ.

## Status

- Done: quy tắc `BR-001..BR-100`, quyết định `D-001..D-022`, ràng buộc dữ liệu.
- In progress: chuẩn bị handoff.
- Pending: duyệt handoff; nhận schema draft; review.

## Decisions

- PostgreSQL + Prisma, UUID, VND, Asia/Ho_Chi_Minh.
- Multi-tenant với `restaurantId` trên mọi bảng nghiệp vụ.
- Không xoá cứng; dùng trạng thái ngưng/ẩn và audit.
- OQ-10 và OQ-11 được giải quyết trong thiết kế schema.

## Risks and recovery

- Risk: schema chốt sớm có thể phải sửa khi API hoặc state machine thay đổi.
- Mitigation: coi schema là draft; review với `BR-001..BR-100` trước khi chốt.
- Recovery: sửa migration trước khi áp dụng; chưa có dữ liệu thật.

## Validation and proof

| Claim | Proof | Observed result |
| --- | --- | --- |
| Schema khớp quy tắc nghiệp vụ | Review thủ công với rules | Chưa chạy |
| Prisma schema hợp lệ | `prisma validate` sau khi có file | Chưa chạy |
| Index phục vụ hàng đợi bếp và báo cáo | Review query chính | Chưa chạy |

- Not run: migration, seed, kiểm thử database.

## Links

- Knowledge: [Quy tắc](../../knowledge/domain/rules-business-rules.md), [Quyết định](../../knowledge/domain/decisions-business-log.md), [Câu hỏi mở](../../knowledge/domain/open-questions-business.md), [Ràng buộc dữ liệu](../../knowledge/domain/data-constraints.md)
- Shared: [Quy ước archive cũ](../../shared/paths-legacy-archive.md)
