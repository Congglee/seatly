---
title: Tích hợp Prisma, repository và migrations trong NestJS
type: knowledge
status: active
updated: 2026-12-26
---

# Tích hợp Prisma, repository và migrations trong NestJS

> TL;DR: `PrismaService` kế thừa `PrismaClient`, kết nối trong `onModuleInit` và nằm trong `SharedModule`. Repository là nơi duy nhất gọi Prisma; service xử lý nghiệp vụ. Luôn đưa `deletedAt: null` và điều kiện sở hữu/tenant vào `where`; dùng `$transaction` cho thao tác nhiều bước; partial unique index và đổi tên cột phải viết migration thủ công.

## 1. PrismaService

```ts
@Injectable()
export class PrismaService extends PrismaClient implements OnModuleInit, OnModuleDestroy {
  constructor() {
    super({ log: ['info'] })
  }

  async onModuleInit() {
    await this.$connect()
  }

  async onModuleDestroy() {
    await this.$disconnect()
  }
}
```

- Đặt `PrismaService` trong `SharedModule` (`@Global()` + `exports`) để mọi feature inject được.
- `prisma` CLI là devDependency; `@prisma/client` là runtime. `DATABASE_URL` nằm trong `.env`.
- Số connection mặc định khoảng `CPU × 2 + 1`; có thể giới hạn bằng `connection_limit` trong URL khi chạy server nhỏ.

## 2. Luồng và quy ước repository

```text
Controller → Service → Repository → PrismaService
```

- **Repository**: chỉ dựng query Prisma, nhận tham số gọn, khai báo kiểu trả về rõ ràng; không chứa rule nghiệp vụ hay ném lỗi HTTP.
- **Service**: điều phối, kiểm tra rule, map lỗi Prisma sang exception HTTP.
- **Controller**: nhận DTO, lấy `@ActiveUser()`, gọi service, trả kết quả.
- Shared không import ngược từ route; route không import chéo nhau; mỗi khái niệm có một nơi khai báo.
- `findAll` cho danh sách không phân trang, `list` cho danh sách có phân trang; tham số nhiều gom thành một object.
- Không nhét `...body` trực tiếp vào Prisma: field ngoài schema (`confirmPassword`, `code`) sẽ gây lỗi; dùng `pick`/`omit` tường minh.

### Soft delete và lọc mặc định

- Đặt `deletedAt: null` mặc định trong repository để call site không phải nhớ, kể cả `include` lồng: `permissions: { where: { deletedAt: null } }`.
- Khi dùng partial unique index (mục 5), `email` không còn là unique selector: `findUnique({ where: { email } })` lỗi compile → dùng `findFirst` có `deletedAt: null` và `orderBy` nếu cần thứ tự.
- `update` có thể kèm điều kiện không unique trong `where` (ví dụ `{ id, deletedAt: null }`), nhưng không thay thế được selector unique theo `email`.
- Cập nhật quan hệ: `set: ids.map((id) => ({ id }))` thay thế toàn bộ; `connect` chỉ cộng thêm.

## 3. Query, filter và phân trang

```ts
const where = { deletedAt: null, userId }

const [totalItems, data] = await Promise.all([
  this.prismaService.item.count({ where }),
  this.prismaService.item.findMany({ where, skip: (page - 1) * limit, take: limit, orderBy }),
])

return { data, totalItems, page, limit, totalPages: Math.ceil(totalItems / limit) }
```

- Dùng **cùng object `where`** cho `count` và `findMany`; `totalItems` lấy từ `count`, không lấy `data.length`.
- Trả object `{ data, totalItems, ... }` thay vì array trần để dễ thêm metadata sau này.
- `id` unique phải nằm top-level trong `where`, không nhét trong `OR`; `OR`/`NOT` đặt ngang cấp.
- Field `undefined` bị Prisma bỏ qua; so sánh `!== undefined` thay vì truthy vì `0` hợp lệ.
- `contains` thêm `mode: 'insensitive'` nếu cần; `in` cho quan hệ 1–N; `some: { id: { in: ids } }` cho N–N; kiểm tra `ids.length > 0` trước khi thêm `in`.
- Query string luôn là string: `z.coerce.number().int().positive()` cho số, `z.preprocess` cho boolean/mảng.
- **Đưa điều kiện sở hữu/tenant vào `where`** (`{ id, userId, deletedAt: null }`) thay vì đọc rồi kiểm tra trong JS.

## 4. Nested write, transaction và raw SQL

- Tạo con hàng loạt: `items: { createMany: { data } }`; Prisma tự gắn FK cha, nhớ truyền audit field cho từng item. `createMany` không hỗ trợ nested write bên trong và không trả record vừa tạo.
- Update danh sách con có thêm/bớt: đọc bản ghi hiện có → xác định item xoá → gắn `id` cho item cũ → tách `update` (có id) và `create` (không id) → chạy trong transaction.
- `$transaction([...])` dạng mảng: một câu lỗi rollback tất cả; kết quả theo thứ tự câu lệnh (nhớ spread mảng promise từ `.map`).
- `$transaction(async (tx) => ...)`: dùng `tx` cho **mọi** câu trong callback; nên `await` tuần tự bằng `for...of`.
- **Không dùng `Promise.all` trong interactive transaction** vì Prisma dùng chung một connection; lỗi có thể báo sai vị trí. Ngoài transaction, `Promise.all` cho query độc lập vẫn tốt.
- Soft delete cascade: dùng chung `const now = new Date()`, cập nhật cha + con trong transaction và thêm `deletedAt: null` trong `where` để không ghi đè bản đã xoá.
- Raw SQL: `$queryRaw<T>\`...\``với`${...}`được parameter hoá; ghép điều kiện bằng`Prisma.sql`; không nối chuỗi giá trị từ client.
- Raw query trả timestamp dạng string → response schema dùng `z.coerce.date()` hoặc kiểu string tương ứng; field không select nên `.omit()` khỏi response schema.
- Gom nhóm lớn bằng SQL (`GROUP BY` + `json_agg`/`jsonb_agg`); `ORDER BY` phải nằm trong `json_agg(... ORDER BY ...)` để giữ thứ tự mảng. Gom nhóm nhỏ bằng `Map` trong code cũng được.

## 5. Schema, soft delete và migrations

Nguyên tắc thiết kế schema:

- Vẽ quan hệ/unique bằng DBML trước khi viết `schema.prisma`.
- N–N: implicit (`A[]`/`B[]`) khi đơn giản; explicit model trung gian khi cần cột phụ.
- Quan hệ tự tham chiếu hoặc nhiều FK cùng trỏ một model phải đặt tên `@relation("Name", ...)`.
- `onDelete: Cascade` cho con thuộc sở hữu; `SetNull` cho tham chiếu lịch sử để không mất bản ghi cũ. Snapshot tên/giá tại thời điểm giao dịch thay vì đọc dữ liệu sống.
- Ưu tiên mốc thời gian (`publishedAt`, `deletedAt`) hơn nhiều cờ boolean; index FK, `deletedAt` và composite index theo truy vấn thực tế. Bảng nhỏ có thể bị PostgreSQL chọn `Seq Scan` dù có index.

Partial unique index cho soft delete:

- Unique thường chặn cả bản ghi đã xoá mềm; thêm `deletedAt` vào unique không giải quyết vì PostgreSQL coi mỗi `NULL` là khác nhau.
- Cách đúng: `CREATE UNIQUE INDEX ... WHERE "deletedAt" IS NULL`. Prisma schema không biểu diễn được: chạy `prisma migrate dev --create-only`, sửa `migration.sql`, rồi apply migration.
- Sau đó dùng `findFirst`/`findFirstOrThrow`/`$queryRaw`, không dùng `findUnique` theo field đó.

Quy trình migration:

- `db push` chỉ để phác thảo; database đã có dữ liệu nên dùng Migrate và baseline nếu cần: `db pull` → tạo SQL bằng `prisma migrate diff --from-empty --to-schema-datamodel prisma/schema.prisma --script` → `prisma migrate resolve --applied <name>`.
- Từ đó thư mục `migrations/` là nguồn sự thật của schema.
- Đổi tên cột dùng `--create-only` rồi sửa thành `ALTER TABLE ... RENAME COLUMN ...`; migration tự sinh sẽ hiểu là xoá + thêm và mất dữ liệu.
- Migration fail: `prisma migrate resolve --rolled-back <migration>` → sửa SQL → `prisma migrate deploy` (không dùng `migrate dev` để tránh lệch).
- Không sửa migration đã apply vì checksum lưu trong `_prisma_migrations`; thay đổi cấu trúc phải tạo migration mới. Khi thêm cột `NOT NULL` không default/unique lên bảng có dữ liệu: thêm nullable → backfill/dọn trùng → chuyển required.
- Sau mỗi migration đổi schema, chạy `typecheck`/`build` để TypeScript bắt call site còn dùng field cũ.

## 6. Checklist

- [ ] Repository là nơi duy nhất gọi Prisma; không import chéo route.
- [ ] Query đọc có `deletedAt: null`, kể cả quan hệ lồng.
- [ ] Điều kiện sở hữu/tenant nằm trong `where`.
- [ ] Transaction dùng `tx` cho mọi câu; không `Promise.all` trong interactive transaction.
- [ ] `count` và `findMany` dùng chung `where`; phân trang trả object có `totalItems`.
- [ ] Migration đã apply không sửa file; thay đổi cấu trúc qua migration mới.
- [ ] Map lỗi Prisma (`P2002`, `P2003`, `P2025`) sang HTTP phù hợp.

## 7. Liên quan

- [Race condition, transaction và lock](./pattern-nestjs-concurrency-and-locking.md)
- [Exception và logging](./pattern-nestjs-errors-and-logging.md)
- [Kiến trúc module, DI và cấu trúc dự án](./concept-nestjs-architecture-and-di.md)
- [Validation và serialization](./pattern-nestjs-validation-and-serialization.md)
