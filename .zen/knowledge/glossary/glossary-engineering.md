---
title: Bảng chú giải thuật ngữ kỹ thuật Seatly
type: knowledge
status: active
updated: 2026-12-27
last_verified: 2026-12-27
---

# Bảng chú giải thuật ngữ kỹ thuật Seatly

> TL;DR: Giải thích các thuật ngữ schema, database, sơ đồ, realtime, stack và Git xuất hiện trong tài liệu Seatly. Đây là phần kỹ thuật của bộ glossary; thuật ngữ nghiệp vụ nằm ở [glossary-seatly.md](glossary-seatly.md).

## 1. Cách dùng

- Giữ nguyên thuật ngữ tiếng Anh và identifier; phần sau là nghĩa trong ngữ cảnh Seatly.
- Trạng thái trong bảng là hiện trạng đã đối chiếu code/cấu hình ngày 2026-12-27; khi mâu thuẫn với code/test, code/test thắng.
- Khi glossary khác quyết định `D-*`, quy tắc `BR-*` hoặc schema đã materialize, nguồn có thẩm quyền thắng.

## 2. Schema và database

| Thuật ngữ                | Nghĩa và ngữ cảnh trong Seatly                                                                                                                                                                                                                                                                                                                                                                  |
| ------------------------ | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Schema**               | Cấu trúc bảng, cột, khóa, quan hệ và ràng buộc của database. Schema hiện tại là baseline sống, không phải hợp đồng bất biến.                                                                                                                                                                                                                                                                    |
| **Schema rev2**          | Bản thiết kế ban đầu 21 bảng/14 enum; schema Prisma hiện tại có 25 bảng và 18 enum sau các migration SePay/ca thu ngân/avatar/bill tabs; số FK, CHECK và partial index được liệt kê chi tiết trong `schema-keys-indexes.md` và `schema-constraints.md`. Schema đã materialize tại `apps/api/prisma/schema.prisma`.                                                                              |
| **Materialize**          | Chuyển thiết kế DBML thành `schema.prisma`/DDL thật. Đã thực hiện ngày 2026-12-16; Prisma schema là nguồn cấu trúc hiện tại.                                                                                                                                                                                                                                                                    |
| **Migration**            | Thay đổi schema có kiểm soát bằng SQL/Prisma. Đã có `20261216000000_init`, `20261220000000_add_payment_qr_transfer_reported_at`, `20261221000000_sepay_reconciliation`, `20261221010000_add_cashier_shifts`, `20261221020000_add_user_avatar` và `20261227000000_add_bill_tabs`; migration bill tabs đã áp dụng trên Neon `seatly_db` (dev), chưa ghi nhận deploy riêng cho staging/production. |
| **Seed**                 | Dữ liệu mẫu ban đầu. Hiện có 3 quán (A/C 30 bàn, B demo 10 bàn), 30 món (đã có ảnh minh họa), 27 tuỳ chọn, 4 phiên (mỗi phiên có tab thanh toán), 7 order item, 3 payment; `db:reset-demo` reset 3 tenant seed rồi seed lại.                                                                                                                                                                    |
| **Prisma**               | ORM và CLI cho PostgreSQL. Dùng Prisma `7.10.1` + `@prisma/adapter-neon`; schema ở `apps/api/prisma/schema.prisma`; `prisma validate`/generate/migrate/seed đã chạy.                                                                                                                                                                                                                            |
| **ORM**                  | Lớp ánh xạ bảng database sang object trong code. Prisma là ORM của dự án.                                                                                                                                                                                                                                                                                                                       |
| **PostgreSQL**           | Database quan hệ dùng cho Seatly; hỗ trợ UUID, `timestamptz`, JSONB.                                                                                                                                                                                                                                                                                                                            |
| **Neon**                 | Dịch vụ PostgreSQL hosted của dự án; database `seatly_db` (branch `development`) đang dùng cho dev/test/demo. Đôi lúc có lỗi mạng/500 tạm thời khi chạy test dài.                                                                                                                                                                                                                               |
| **UUID**                 | Khóa chính 128-bit; hầu hết bảng dùng `gen_random_uuid()`.                                                                                                                                                                                                                                                                                                                                      |
| **`timestamptz`**        | Kiểu timestamp có múi giờ trong PostgreSQL; schema dùng `timestamptz(3)`.                                                                                                                                                                                                                                                                                                                       |
| **Enum**                 | Tập giá trị cố định; ví dụ `OrderItemStatus` gồm `PENDING`, `ACCEPTED`, `PREPARING`, `READY`, `SERVED`, `REJECTED`, `CANCELLED`.                                                                                                                                                                                                                                                                |
| **PK / primary key**     | Khóa chính, định danh duy nhất một dòng.                                                                                                                                                                                                                                                                                                                                                        |
| **FK / foreign key**     | Khóa ngoại, tham chiếu tới khóa chính của bảng khác.                                                                                                                                                                                                                                                                                                                                            |
| **Composite FK**         | FK gồm nhiều cột, ví dụ `(restaurant_id, id)` hoặc `(session_id, tab_id)`, để chặn tham chiếu chéo tenant/cùng phiên. Đã dùng cho `sepay_transactions` → `payment_qrs`, `payments` → `sepay_transactions` và các quan hệ tab/order item/service request/payment/QR cùng phiên (`D-047`); các quan hệ còn lại dựa vào service scoping + integration test (D-025).                                |
| **Unique**               | Ràng buộc không cho trùng giá trị.                                                                                                                                                                                                                                                                                                                                                              |
| **Partial unique index** | Unique chỉ áp dụng trên các dòng thoả điều kiện. Ví dụ: một bàn có nhiều phiên `CLOSED` nhưng chỉ một phiên `OPEN`.                                                                                                                                                                                                                                                                             |
| **Check constraint**     | Ràng buộc giá trị của cột; schema Prisma không biểu diễn trực tiếp nên nằm trong migration SQL (gồm các CHECK trạng thái/actor của session, tab thanh toán, service request, payment, QR, SePay và ca thu ngân; danh sách đầy đủ ở `schema-constraints.md`).                                                                                                                                    |
| **Index**                | Cấu trúc tăng tốc truy vấn. Index theo tenant thường bắt đầu bằng `restaurant_id`.                                                                                                                                                                                                                                                                                                              |
| **Cardinality**          | Quan hệ 1-1, 1-n hoặc n-n giữa hai bảng.                                                                                                                                                                                                                                                                                                                                                        |
| **JSONB**                | Kiểu JSON nhị phân của PostgreSQL; dùng cho `audit_logs.old_values`/`new_values`.                                                                                                                                                                                                                                                                                                               |

## 3. Sơ đồ và công cụ vẽ

| Thuật ngữ            | Nghĩa và ngữ cảnh trong Seatly                                                                                                                                                 |
| -------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| **DBML**             | Ngôn ngữ mô tả schema của dbdiagram.io. `erd-full.dbml` và `erd-core.dbml` đã được đồng bộ ngày 27/12/2026 theo schema Prisma 25 bảng, gồm `bill_tabs`/`order_item_tab_moves`. |
| **ERD**              | Entity Relationship Diagram, sơ đồ bảng và quan hệ. Bản full dùng cho toàn bộ schema; bản core để đọc nhanh.                                                                   |
| **dbdiagram.io**     | Công cụ vẽ ERD từ DBML. Bản free có watermark "dbdiagram.io" ở góc ảnh.                                                                                                        |
| **PlantUML**         | Công cụ vẽ UML từ file text `.puml`; dùng cho Use Case, Class, Sequence và Activity. Phiên bản đã kiểm tra là 1.2026.10.                                                       |
| **Graphviz**         | Công cụ bố trí đồ thị; PlantUML dùng lệnh `dot` của Graphviz. Phiên bản đã kiểm tra là 16.1.2.                                                                                 |
| **UML**              | Unified Modeling Language, ngôn ngữ mô hình hóa dùng cho bộ sơ đồ thiết kế.                                                                                                    |
| **Use Case diagram** | Sơ đồ actor và chức năng; file `use-case-overview.puml`.                                                                                                                       |
| **Class diagram**    | Sơ đồ lớp/khái niệm và quan hệ; file `class-domain.puml`.                                                                                                                      |
| **Sequence diagram** | Sơ đồ tương tác theo thời gian; các file `sequence-order.puml` và `sequence-payment.puml`.                                                                                     |
| **Activity diagram** | Sơ đồ luồng hoạt động; các file `activity-guest-order.puml` và `activity-kitchen.puml`.                                                                                        |
| **SVG / PNG**        | Định dạng ảnh. `.puml` là source; `.svg` và `.png` là output cạnh source.                                                                                                      |

## 4. Realtime, API và stack

| Thuật ngữ            | Nghĩa và ngữ cảnh trong Seatly                                                                                                                                                                                                    |
| -------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **REST**             | API HTTP thông thường. Trong Seatly, REST là nguồn sự thật cho dữ liệu; realtime chỉ đẩy sự kiện.                                                                                                                                 |
| **API**              | Giao diện lập trình để client gọi backend; NestJS chạy cổng 8080, Swagger ở `/docs`.                                                                                                                                              |
| **Socket.IO**        | Thư viện realtime đẩy sự kiện từ server tới client; gateway nằm ở `apps/api/src/routes/realtime/`, client ở `apps/web/src/hooks/use-order-realtime.ts`.                                                                           |
| **Realtime**         | Lớp đẩy sự kiện; không thay thế REST và không phải nguồn sự thật.                                                                                                                                                                 |
| **Room**             | Kênh Socket.IO theo quán, vai trò, phiên hoặc tab, ví dụ `restaurant:{id}:kitchen` (BR-096), `session:{id}` và `tab:{id}` (`D-047`).                                                                                              |
| **Refetch**          | Tải lại dữ liệu khi nối lại hoặc sau mất kết nối; dùng để bắt sự kiện bị lỡ (BR-095, BR-099). Client còn retry ngay khi trình duyệt online/visibility trở lại (M5).                                                               |
| **Polling**          | Hỏi lặp theo chu kỳ. Thiết kế hiện tại không dùng polling dự phòng.                                                                                                                                                               |
| **p95**              | Bách phân vị 95: 95% giá trị thấp hơn ngưỡng. Mục tiêu BR-098: sự kiện dưới 2 giây; API đọc dưới 300ms, ghi dưới 500ms. Benchmark M5 tuần tự local + Neon: đọc p50 124–500ms, ghi 843–1260ms; chưa load test/đạt target theo tải. |
| **TTL**              | Time To Live, thời gian sống của token. Access token 15 phút; refresh token 7 ngày trượt (D-032/OQ-DB-08).                                                                                                                        |
| **Refresh token**    | Token opaque 32 byte base64url làm mới phiên; DB chỉ lưu SHA-256 hex trong `refresh_tokens.token_hash`; rotation mỗi lần dùng.                                                                                                    |
| **Rotation**         | Xoay refresh token sau mỗi lần dùng: cấp token mới, revoke token cũ qua `revoked_at` + `replaced_by_token_id`; chưa làm chain-walk/family revoke.                                                                                 |
| **Password hash**    | Mật khẩu đã băm bằng `bcryptjs` cost 10 qua `HashingService`; seed dùng `SEED_STAFF_PASSWORD`.                                                                                                                                    |
| **Tenant isolation** | Cô lập dữ liệu theo quán. v1 dùng service scoping + integration/e2e test; composite FK là hardening (D-025).                                                                                                                      |
| **Service scoping**  | Mọi truy vấn service giới hạn theo tenant lấy từ membership, không tin `restaurant_id` do client gửi.                                                                                                                             |
| **Zod / nestjs-zod** | Thư viện schema validation dùng chung `packages/shared`; API dùng `nestjs-zod` để validate DTO và serialize response.                                                                                                             |
| **UploadThing**      | Dịch vụ object storage cho ảnh món và ảnh đại diện; API gọi `UTApi.uploadFiles` qua `POST /uploads/images` (Owner/Employee), giới hạn JPG/PNG/WEBP ≤4MB, trả URL lưu vào `menu_items.image_url` hoặc `users.avatar_url`.          |
| **Resend**           | Dịch vụ gửi email; `EmailService` trong `SharedModule` dùng `RESEND_API_KEY` + `MAIL_FROM`.                                                                                                                                       |
| **React Email**      | Thư viện template email dạng React; `OtpEmail` hiện là template mẫu, chưa nối luồng OTP/quên mật khẩu.                                                                                                                            |
| **Monorepo**         | Một repository chứa nhiều app/package; Seatly dùng `pnpm` 11.5.0 + `Turborepo` 2.11.14.                                                                                                                                           |
| **Turborepo**        | Công cụ quản lý task/build/test cho monorepo JavaScript/TypeScript.                                                                                                                                                               |
| **pnpm**             | Package manager cho JavaScript/TypeScript; workspace `apps/*`, `packages/*`.                                                                                                                                                      |
| **NestJS**           | Backend framework hiện tại (`11.2.12`), chạy trên Express adapter.                                                                                                                                                                |
| **Next.js**          | Frontend framework hiện tại (`15.5.29` App Router, React `19.3.1`).                                                                                                                                                               |
| **Fastify**          | Backend framework trong định hướng cũ; đã thay bằng NestJS.                                                                                                                                                                       |
| **CI**               | Continuous Integration; GitHub Actions chạy install, generate Prisma client, lint, typecheck, test, build; E2E chưa nằm trong CI.                                                                                                 |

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
| **`prisma validate`** | Lệnh kiểm tra `schema.prisma` hợp lệ; đã chạy pass cùng generate/migrate/seed.              |

## 6. Liên kết

- [Bảng chú giải thuật ngữ nghiệp vụ](glossary-seatly.md)
- [Tổng quan schema](../architecture/database/schema-overview.md)
- [Câu hỏi mở schema](../architecture/database/schema-open-questions.md)
- [Bản đồ workspace](../architecture/architecture-workspace-map.md)
- [PlantUML toolchain](../../shared/plantuml-toolchain.md)

Giới hạn: hiện trạng mô tả dự án đến 2026-12-27 (M0–M5 cùng các tính năng mở rộng đã merge/promote; M5 đã đóng với ảnh minh họa và lệnh chạy local; `D-047` multi-tab đã merge vào `dev` và migration đã áp dụng trên Neon `seatly_db`; còn các mục `P`/`S`, `OQ-07` và giao dịch SePay khớp phiên trên production ngoài phạm vi đóng); khi code/test khác tài liệu, code/test là nguồn hành vi hiện tại.
