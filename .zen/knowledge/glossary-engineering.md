---
title: Bảng chú giải thuật ngữ kỹ thuật Seatly
type: knowledge
status: active
updated: 2026-12-09
---

# Bảng chú giải thuật ngữ kỹ thuật Seatly

> TL;DR: Giải thích các thuật ngữ schema, database, sơ đồ, realtime, stack và Git xuất hiện trong tài liệu Seatly. Đây là phần kỹ thuật của bộ glossary; thuật ngữ nghiệp vụ nằm ở [glossary-seatly.md](glossary-seatly.md).

## 1. Cách dùng

- Giữ nguyên thuật ngữ tiếng Anh và identifier; phần sau là nghĩa trong ngữ cảnh Seatly.
- Mục ghi **Đề xuất** hoặc **Mở** là chưa chốt; không biến thành quyết định khi đọc.
- Khi glossary khác quyết định `D-*`, quy tắc `BR-*` hoặc schema đã materialize, nguồn có thẩm quyền thắng.

## 2. Schema và database

| Thuật ngữ                | Nghĩa và ngữ cảnh trong Seatly                                                                                                   |
| ------------------------ | -------------------------------------------------------------------------------------------------------------------------------- |
| **Schema**               | Cấu trúc bảng, cột, khóa, quan hệ và ràng buộc của database. Schema hiện tại là baseline sống, không phải hợp đồng bất biến.     |
| **Schema rev2**          | Bản thiết kế 21 bảng, 14 enum và 37 quan hệ. Nguồn cấu trúc là `erd-full.dbml`; chưa materialize vào Prisma.                     |
| **Materialize**          | Chuyển thiết kế DBML thành `prisma/schema.prisma` hoặc DDL (câu lệnh định nghĩa cấu trúc database) thật. Chưa thực hiện.         |
| **Migration**            | Thay đổi schema có kiểm soát, thường bằng file SQL/Prisma. Chưa viết hoặc chạy migration.                                        |
| **Seed**                 | Dữ liệu mẫu ban đầu. Dự kiến 2–3 quán, 30 bàn mỗi quán, đủ món, tuỳ chọn, phiên và đơn. Chưa chạy.                               |
| **Prisma**               | ORM và CLI cho PostgreSQL. Prisma chưa được cài; chưa có `schema.prisma`; `prisma validate` chưa chạy.                           |
| **ORM**                  | Lớp ánh xạ bảng database sang object trong code. Prisma là ORM của dự án.                                                        |
| **PostgreSQL**           | Database quan hệ dùng cho Seatly; hỗ trợ UUID, `timestamptz`, JSONB.                                                             |
| **Neon**                 | Dịch vụ PostgreSQL hosted được nhắc trong ràng buộc dữ liệu.                                                                     |
| **UUID**                 | Khóa chính 128-bit; hầu hết bảng dùng UUID.                                                                                      |
| **`timestamptz`**        | Kiểu timestamp có múi giờ trong PostgreSQL.                                                                                      |
| **Enum**                 | Tập giá trị cố định; ví dụ `OrderItemStatus` gồm `PENDING`, `ACCEPTED`, `PREPARING`, `READY`, `SERVED`, `REJECTED`, `CANCELLED`. |
| **PK / primary key**     | Khóa chính, định danh duy nhất một dòng.                                                                                         |
| **FK / foreign key**     | Khóa ngoại, tham chiếu tới khóa chính của bảng khác.                                                                             |
| **Composite FK**         | FK gồm nhiều cột, ví dụ `(restaurant_id, id)`, để chặn tham chiếu chéo tenant. Là hardening, chưa dùng ở v1 (D-025).             |
| **Unique**               | Ràng buộc không cho trùng giá trị.                                                                                               |
| **Partial unique index** | Unique chỉ áp dụng trên các dòng thoả điều kiện. Ví dụ: một bàn có nhiều phiên `CLOSED` nhưng chỉ một phiên `OPEN`.              |
| **Check constraint**     | Ràng buộc giá trị của cột. Ví dụ `session_warning_minutes` phải từ 1 đến 1440.                                                   |
| **Index**                | Cấu trúc tăng tốc truy vấn. Index theo tenant thường bắt đầu bằng `restaurant_id`.                                               |
| **Cardinality**          | Quan hệ 1-1, 1-n hoặc n-n giữa hai bảng.                                                                                         |
| **JSONB**                | Kiểu JSON nhị phân của PostgreSQL; được đề xuất cho audit before/after.                                                          |

## 3. Sơ đồ và công cụ vẽ

| Thuật ngữ            | Nghĩa và ngữ cảnh trong Seatly                                                                                           |
| -------------------- | ------------------------------------------------------------------------------------------------------------------------ |
| **DBML**             | Ngôn ngữ mô tả schema của dbdiagram.io. `erd-full.dbml` có 21 bảng; `erd-core.dbml` có 12 bảng.                          |
| **ERD**              | Entity Relationship Diagram, sơ đồ bảng và quan hệ. Bản full dùng cho toàn bộ schema; bản core để đọc nhanh.             |
| **dbdiagram.io**     | Công cụ vẽ ERD từ DBML. Bản free có watermark "dbdiagram.io" ở góc ảnh.                                                  |
| **PlantUML**         | Công cụ vẽ UML từ file text `.puml`; dùng cho Use Case, Class, Sequence và Activity. Phiên bản đã kiểm tra là 1.2026.10. |
| **Graphviz**         | Công cụ bố trí đồ thị; PlantUML dùng lệnh `dot` của Graphviz. Phiên bản đã kiểm tra là 16.1.2.                           |
| **UML**              | Unified Modeling Language, ngôn ngữ mô hình hóa dùng cho bộ sơ đồ thiết kế.                                              |
| **Use Case diagram** | Sơ đồ actor và chức năng; file `use-case-overview.puml`.                                                                 |
| **Class diagram**    | Sơ đồ lớp/khái niệm và quan hệ; file `class-domain.puml`.                                                                |
| **Sequence diagram** | Sơ đồ tương tác theo thời gian; các file `sequence-order.puml` và `sequence-payment.puml`.                               |
| **Activity diagram** | Sơ đồ luồng hoạt động; các file `activity-guest-order.puml` và `activity-kitchen.puml`.                                  |
| **SVG / PNG**        | Định dạng ảnh. `.puml` là source; `.svg` và `.png` là output cạnh source.                                                |

## 4. Realtime, API và stack

| Thuật ngữ            | Nghĩa và ngữ cảnh trong Seatly                                                                                           |
| -------------------- | ------------------------------------------------------------------------------------------------------------------------ |
| **REST**             | API HTTP thông thường. Trong Seatly, REST là nguồn sự thật cho dữ liệu; realtime chỉ đẩy sự kiện.                        |
| **API**              | Giao diện lập trình để client gọi backend.                                                                               |
| **Socket.IO**        | Thư viện realtime đẩy sự kiện từ server tới client.                                                                      |
| **Realtime**         | Lớp đẩy sự kiện; không thay thế REST và không phải nguồn sự thật.                                                        |
| **Room**             | Kênh Socket.IO theo quán, vai trò hoặc phiên, ví dụ `restaurant:{id}:kitchen` (BR-096).                                  |
| **Refetch**          | Tải lại dữ liệu khi nối lại hoặc sau mất kết nối; dùng để bắt sự kiện bị lỡ (BR-095, BR-099).                            |
| **Polling**          | Hỏi lặp theo chu kỳ. Thiết kế hiện tại không dùng polling dự phòng.                                                      |
| **p95**              | Bách phân vị 95: 95% giá trị thấp hơn ngưỡng. Mục tiêu sự kiện dưới 2 giây; API đọc dưới 300ms, ghi dưới 500ms (BR-098). |
| **TTL**              | Time To Live, thời gian sống của token. TTL refresh token chưa chốt (OQ-DB-08).                                          |
| **Refresh token**    | Token làm mới phiên đăng nhập; lưu dưới dạng hash SHA-256, có TTL và có thể rotation. Chưa chốt chi tiết.                |
| **Rotation**         | Xoay refresh token sau mỗi lần dùng; chưa chốt có áp dụng hay không (OQ-DB-08).                                          |
| **Password hash**    | Mật khẩu đã băm. DBML hiện thiếu `users.password_hash`; phải chốt trước khi làm auth.                                    |
| **Tenant isolation** | Cô lập dữ liệu theo quán. v1 dùng service scoping và integration test; composite FK là hardening (D-025).                |
| **Service scoping**  | Mọi truy vấn service giới hạn theo tenant lấy từ membership, không tin `restaurant_id` do client gửi.                    |
| **Monorepo**         | Một repository chứa nhiều app/package. Seatly dự kiến dùng Turborepo và pnpm.                                            |
| **Turborepo**        | Công cụ quản lý build/test cho monorepo JavaScript/TypeScript.                                                           |
| **pnpm**             | Package manager cho JavaScript/TypeScript.                                                                               |
| **NestJS**           | Backend framework hiện tại, chạy trên Express.                                                                           |
| **Next.js**          | Frontend framework dự kiến.                                                                                              |
| **Fastify**          | Backend framework trong định hướng cũ; đã thay bằng NestJS.                                                              |
| **CI**               | Continuous Integration, chạy kiểm tra tự động khi có thay đổi. Dự án chưa có CI.                                         |

## 5. Git và quy trình

| Thuật ngữ             | Nghĩa và ngữ cảnh trong Seatly                                                              |
| --------------------- | ------------------------------------------------------------------------------------------- |
| **`.zen`**            | Knowledge base của dự án: knowledge, research, task, shared, evidence, archive.             |
| **Handoff**           | Tài liệu bàn giao một phiên làm việc. Là snapshot lịch sử, không phải nguồn hiện tại.       |
| **Task dossier**      | Thư mục task trong `.zen/tasks/<status>/<task-slug>/`; file entry là `<task-slug>.md`.      |
| **Legacy archive**    | Mã nguồn cũ private, nằm ngoài repo public. Đường dẫn lấy qua biến `SEATLY_LEGACY_ARCHIVE`. |
| **Orphan branch**     | Nhánh Git không có commit cha chung với lịch sử cũ; dùng để tạo lịch sử public sạch.        |
| **Force-push**        | Ghi đè lịch sử trên remote. Chỉ dùng khi kế hoạch public đã được chốt.                      |
| **WIP**               | Work In Progress, nhánh hoặc snapshot chưa hoàn thiện.                                      |
| **Tag**               | Nhãn Git cố định một commit. Tag legacy không được push lên public.                         |
| **Remote**            | Repository trên GitHub; tên mặc định là `origin`.                                           |
| **Root commit**       | Commit đầu tiên, không có commit cha; lịch sử public bắt đầu từ commit gốc này.             |
| **`zen doctor`**      | Lệnh kiểm tra cấu trúc `.zen`; chạy với `--strict` để coi cảnh báo là lỗi.                  |
| **`prisma validate`** | Lệnh kiểm tra `schema.prisma` hợp lệ. Chưa chạy vì Prisma chưa được cài.                    |

## 6. Liên kết

- [Bảng chú giải thuật ngữ nghiệp vụ](glossary-seatly.md)
- [Tổng quan schema](architecture/database/schema-overview.md)
- [Câu hỏi mở schema](architecture/database/schema-open-questions.md)
- [PlantUML toolchain](../shared/plantuml-toolchain.md)

Giới hạn: hệ thống chưa được triển khai; các định nghĩa phản ánh ý định thiết kế. Mục **Đề xuất** hoặc **Mở** không phải quyết định đã chốt.
