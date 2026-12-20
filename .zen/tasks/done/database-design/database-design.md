---
id: database-design
title: Thiết kế cơ sở dữ liệu
status: done
created: 2026-12-02
updated: 2026-12-20
blockers: []
risk: medium
---

# Thiết kế cơ sở dữ liệu

## Mục tiêu

Chuyển các quy tắc nghiệp vụ và domain model thành thiết kế schema PostgreSQL + Prisma, gồm ERD, bảng, cột, khóa, ràng buộc, index, migration plan và seed plan.

## Phạm vi

Trong phạm vi:

- ERD và mô tả bảng.
- Cột, kiểu dữ liệu, nullability, default, khóa chính, khóa ngoại.
- Unique, check, partial index và index theo tenant.
- Enums cho trạng thái.
- Prisma schema draft.
- Migration plan, không chạy migration.
- Seed plan cho hồ sơ B.

Ngoài phạm vi:

- Code ứng dụng, API, UI.
- Kết nối database thật hoặc chạy migration.
- Thay đổi quy tắc nghiệp vụ.

## Trạng thái

- Đã xong: quy tắc `BR-001..BR-103`, quyết định `D-001..D-028`, ràng buộc dữ liệu; draft rev 2 (21 bảng); ERD core/full xuất qua dbdiagram.io; 6 sơ đồ UML qua PlantUML; bộ tài liệu database 11 file trong `knowledge/architecture/database/`.
- Đang làm: không.
- Đang chờ: không; materialize và validate chưa chạy, được ghi nhận là giới hạn của task.

## Quyết định

- PostgreSQL + Prisma, UUID, VND, Asia/Ho_Chi_Minh.
- Multi-tenant với `restaurantId` trên bảng nghiệp vụ; `order_item_options` suy ra tenant qua `order_items`.
- Không xoá cứng; dùng trạng thái ngưng/ẩn và audit.
- OQ-10 và OQ-11 có hướng trong schema: idempotency key và QR version/`invalidated_at`; tại thời điểm thiết kế chưa enforce hoặc kiểm thử (đã enforce/kiểm thử ở M3/M4; xem cập nhật cuối task).
- D-023: tuỳ chọn phẳng theo món.
- D-024: phiên dùng chung, không token thiết bị.
- D-025: cô lập tenant bằng service + integration test.
- D-026..D-028: `image_url`, `SOLD_OUT`, Employee tạo đơn thay khách.
- Schema rev2 là baseline sống cho phạm vi hiện tại, không phải hợp đồng bất biến; điều chỉnh khi yêu cầu hoặc bối cảnh thay đổi, kèm quyết định mới, migration và cập nhật tài liệu.

## Phát hiện khi rà soát

- `menu_items` thiếu `image_url` → D-026.
- `MenuItemStatus` thiếu `SOLD_OUT` → D-027.
- Tài liệu thiếu quyết định Employee tạo đơn thay khách → D-028.
- Bản nháp dùng nhóm tuỳ chọn; đã chốt chuyển sang danh sách phẳng (D-023).

## Rủi ro và cách xử lý

- Rủi ro: schema chốt sớm có thể phải sửa khi API hoặc state machine thay đổi.
- Giảm thiểu: coi schema là bản nháp; rà soát với `BR-001..BR-103` trước khi chốt.
- Khôi phục: sửa migration trước khi áp dụng; chưa có dữ liệu thật.

## Kiểm chứng và bằng chứng

| Tuyên bố                                | Bằng chứng                                 | Kết quả quan sát                                              |
| --------------------------------------- | ------------------------------------------ | ------------------------------------------------------------- |
| Schema khớp quy tắc nghiệp vụ           | Rà soát thủ công với bộ quy tắc            | Chưa chạy                                                     |
| Prisma schema hợp lệ                    | `prisma validate` sau khi có file          | Chưa chạy                                                     |
| Index phục vụ hàng đợi bếp và báo cáo   | Rà soát query chính                        | Chưa chạy                                                     |
| Bộ tài liệu database phản ánh DBML rev2 | Đối chiếu 21 bảng, 37 ref, enum và quy tắc | Đã tạo 11 file; chưa review độc lập                           |
| DBML rev2 đủ bảng/ref/enum              | Đếm trực tiếp từ `erd-full.dbml`           | 21/21 bảng, 37/37 ref, 14/14 enum (lúc đóng task; hiện 45 FK) |
| Tài liệu database phủ đủ bảng/cột       | Đối chiếu script với DBML                  | 21/21 bảng có section; toàn bộ cột DBML xuất hiện             |
| Cấu trúc `.zen` hợp lệ                  | `zen doctor --strict`                      | 0 lỗi, 0 cảnh báo                                             |
| Link tương đối trong bộ tài liệu        | Kiểm tra link                              | Không có link hỏng                                            |
| Review độc lập của owner                | Review thủ công                            | Chưa chạy                                                     |
| Prisma validate/migration/seed          | Prisma CLI                                 | Chưa chạy; Prisma chưa cài                                    |

- Chưa chạy: `prisma validate`, migration, seed, integration test database.

## Liên kết

- Kiến thức: [Quy tắc](../../../knowledge/domain/rules-business-rules.md), [Quyết định](../../../knowledge/domain/decisions-business-log.md), [Câu hỏi mở](../../../knowledge/domain/open-questions-business.md), [Ràng buộc dữ liệu](../../../knowledge/domain/data-constraints.md)
- Tài liệu database: [Tổng quan schema](../../../knowledge/architecture/database/schema-overview.md)
- Sơ đồ: [Bộ sơ đồ](../../../knowledge/architecture/diagrams/)
- Tài nguyên dùng chung: [Quy ước archive cũ](../../../shared/paths-legacy-archive.md)

## Lịch sử trạng thái

| Ngày       | Từ     | Đến    | Lý do                                                                              |
| ---------- | ------ | ------ | ---------------------------------------------------------------------------------- |
| 2026-12-02 | —      | active | Bắt đầu thiết kế schema rev2                                                       |
| 2026-12-08 | active | done   | Hoàn tất bộ thiết kế và tài liệu database; materialize/validate ghi nhận chưa chạy |

## Kết quả

Task đóng ở mức thiết kế schema rev2. Đầu ra đã có:

- DBML 21 bảng, 14 enum và 37 quan hệ tại thời điểm thiết kế (hiện đã đồng bộ 45 FK sau materialize).
- ERD core/full và 8 sơ đồ Use Case, Class, Sequence, Activity.
- 11 tài liệu database trong `knowledge/architecture/database/`.
- Ánh xạ quy tắc `BR-*`/`D-*`, state machine, ma trận quyền, index/check và danh sách gap.

Giới hạn (tại thời điểm đóng task): chưa materialize `prisma/schema.prisma`; Prisma CLI chưa cài; `prisma validate`, migration, seed và integration test chưa chạy; chưa có review độc lập của owner. Cập nhật 2026-12-20: M0 đã materialize `apps/api/prisma/schema.prisma`, chạy validate/migration/seed trên Neon `seatly_db` (gồm migration `transfer_reported_at` ngày 2026-12-20) và e2e tenant; ERD DBML/PlantUML và 6 sơ đồ UML đã được đồng bộ schema/luồng M0–M5 và render lại; các gap còn lại nằm trong [schema-open-questions.md](../../../knowledge/architecture/database/schema-open-questions.md).

Bàn giao: bộ tài liệu và gap là đầu vào cho giai đoạn materialize; không cần handoff riêng vì tài liệu tự chứa. Schema là baseline sống, sẽ điều chỉnh khi yêu cầu hoặc bối cảnh thay đổi.

## Danh sách kiểm tra khi đóng task

- [x] Mục tiêu và kết quả đã được ghi lại.
- [x] Các tuyên bố quan trọng đã được phân loại.
- [x] Bằng chứng hoàn thành khớp với tuyên bố, hoặc `not run` được ghi rõ.
- [x] Các năng lực còn thiếu và điểm chưa rõ đã được ghi lại.
- [x] Trạng thái bàn giao đã được ghi lại.
- [x] Các vấn đề mở và rủi ro còn lại đã được liệt kê.
- [x] Không cần handoff riêng; gap nằm trong `schema-open-questions.md`.
- [x] Các knowledge, research và shared resource liên quan đã được liên kết.
- [x] Task đã được chuyển sang đúng thư mục trạng thái.
- [x] `TASKS.md` đã được cập nhật.
