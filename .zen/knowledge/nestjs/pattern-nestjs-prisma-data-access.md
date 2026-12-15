---
title: Tích hợp Prisma, repository và migrations trong NestJS
type: knowledge
status: active
updated: 2026-12-16
---

# Tích hợp Prisma, repository và migrations trong NestJS

> TL;DR: `PrismaService` kế thừa `PrismaClient`, kết nối trong `onModuleInit` và nằm trong `SharedModule`. Repository là nơi duy nhất gọi Prisma; service xử lý nghiệp vụ. Dùng `$transaction` cho thao tác nhiều bước, đưa điều kiện sở hữu và soft delete vào `where`, và dùng Prisma Migrate với migration viết tay cho partial unique index hay đổi tên cột.

## 1. PrismaService và SharedModule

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

- `PrismaService` là provider trong `SharedModule` (`@Global()` + `exports`) để mọi feature inject được mà không cần khai báo lại.
- `Prisma CLI` (`prisma`, devDependency) khác `Prisma Client` (`@prisma/client`, runtime). `DATABASE_URL` đặt trong `.env`; Prisma tự đọc `.env` khi client khởi tạo, còn config validate bằng Zod nên load `.env` sớm hơn.
- Số connection mặc định của Prisma khoảng `số CPU × 2 + 1`; có thể giới hạn bằng tham số `connection_limit` trong URL khi chạy server nhỏ.

## 2. Repository pattern và quy ước

Luồng phụ thuộc:

```text
Controller → Service → Repository → PrismaService
```

- **Repository** (`@Injectable()`) chỉ dựng query Prisma, nhận tham số đã gọn và khai báo kiểu trả về rõ ràng. Không đặt rule nghiệp vụ hay ném lỗi HTTP ở đây.
- **Service** điều phối, kiểm tra rule, map lỗi Prisma sang exception HTTP.
- **Controller** chỉ nhận DTO, lấy `@ActiveUser()`, gọi service và trả kết quả.
- Method không có `await` bên trong thì bỏ `async`, chỉ khai báo `Promise<T>`.
- Đặt tên: `findAll` cho danh sách không phân trang, `list` cho danh sách có phân trang; tham số nhiều gom thành một object `{ userId, page, limit, status }`.
- Schema/type/exception dùng ở nhiều module đưa vào `shared/models`, `shared/dtos`, `shared/repositories`, `shared/error.ts`. **Shared không import ngược từ route**; route không import chéo nhau.
- Mỗi khái niệm chỉ có một nơi khai báo; tránh trùng type `XType` giữa hai module.

Lọc soft delete:

- Đưa `deletedAt: null` thành mặc định bên trong repository để call site không phải nhớ, và bỏ filter thừa ở service.
- Lọc cả trong `include` lồng: `permissions: { where: { deletedAt: null } }`; include nhiều tầng thì lọc từng tầng.
- Sau khi unique tuyệt đối đổi thành partial unique index (xem mục 5), Prisma không biết field còn unique nên `findUnique({ where: { email } })` lỗi compile → chuyển sang `findFirst` có `deletedAt: null`. `findFirst` không đảm bảo thứ tự nếu thiếu `orderBy`.
- `update` nhận khóa chính kèm điều kiện không unique ở Prisma 5+: `where: { id, deletedAt: null }`; nhưng không thay được `{ email }` khi email không còn là unique selector.
- Khi cập nhật quan hệ, `set: ids.map((id) => ({ id }))` thay thế toàn bộ, khác `connect` chỉ cộng thêm.
- Không nhét `...body` trực tiếp vào Prisma: field không phải cột (`confirmPassword`, `code`) gây `PrismaClientValidationError`; dùng `pick`/`omit` tường minh.

## 3. Query, filter và phân trang

- Phân trang:

```ts
const [totalItems, data] = await Promise.all([
  this.prismaService.item.count({ where }),
  this.prismaService.item.findMany({ where, skip: (page - 1) * limit, take: limit, orderBy }),
])

return {
  data,
  totalItems,
  page,
  limit,
  totalPages: Math.ceil(totalItems / limit),
}
```

- Dùng **cùng một object `where`** cho `count` và `findMany`; `totalItems` lấy từ `count`, không lấy `data.length`.
- Trả danh sách dạng object `{ data, totalItems, ... }` thay vì array trần để sau này thêm metadata không phá shape cũ.
- Kiểu filter dùng `Prisma.XWhereInput`; field `id` unique phải nằm top-level, không nhét trong `OR`.
- Field `undefined` bị Prisma bỏ qua (tức là không lọc); `OR`/`NOT` đặt ngang cấp trong `where`, không lồng trong một field.
- `contains` thêm `mode: 'insensitive'` nếu muốn không phân biệt hoa thường; `in` cho quan hệ 1–N; `some: { id: { in: ids } }` cho N–N; kiểm tra `ids.length > 0` trước khi thêm `in`.
- So sánh `!== undefined` thay vì truthy vì `0` hợp lệ; khoảng `min`/`max` dùng `OR` các điều kiện chứ không phải `AND`.
- Query string luôn là string: `z.coerce.number().int().positive()` cho số, `z.preprocess` cho boolean/mảng filter; `z.coerce.boolean()` sai vì `"false"` cũng thành `true`.
- **Đưa điều kiện sở hữu/tenant vào `where`** (`{ id, userId, deletedAt: null }`) thay vì đọc xong mới kiểm tra.

## 4. Nested write, transaction và raw query

- Quan hệ tới bản ghi có sẵn: `categories: { connect: ids.map((id) => ({ id })) }`.
- Tạo con hàng loạt: `skus: { createMany: { data: items } }` — Prisma tự gắn FK cha; nhớ truyền audit field (`createdById`) cho từng item.
- Tạo cha + con trong một câu: `items: { create: [...] }`; `createMany` không hỗ trợ nested write phía trong và không trả record vừa tạo.
- Update danh sách con có thêm/bớt: đọc bản ghi hiện có → xác định item cần xoá → gắn `id` cho item cũ → tách nhóm `update` (có id) và `create` (không id) → chạy trong transaction.
- `$transaction([...])` dạng mảng: một câu lỗi rollback tất cả; kết quả theo thứ tự câu lệnh. Nhớ spread mảng promise từ `.map(...)`.
- `$transaction(async (tx) => { ... })`: dùng `tx` cho mọi câu trong callback; nên `await` tuần tự trong `for...of`. **`Promise.all` trong interactive transaction không chạy song song** vì dùng chung một connection, còn có thể báo sai vị trí câu lệnh lỗi. Ngoài transaction, `Promise.all` cho các query độc lập vẫn tốt.
- `updateMany` khi mọi record nhận cùng data; `update` từng câu khi data khác nhau; `createMany` để tạo hàng loạt; `updateManyAndReturn`/`createManyAndReturn` khi cần bản ghi vừa tạo.
- Soft delete cascade: dùng chung `const now = new Date()` và cập nhật cha + con trong transaction; xoá mềm phải thêm `deletedAt: null` trong `where` để không ghi đè bản đã xoá.
- Raw SQL: `this.prismaService.$queryRaw<T>\`...\``với`${...}`được parameter hoá;`Prisma.sql\`\`` để ghép fragment điều kiện; không nối chuỗi giá trị client.
- Raw query trả timestamp dạng string → response schema dùng `z.coerce.date()` hoặc kiểu string tương ứng; field không select phải `.omit()` khỏi response schema để tránh `ZodSerializationException`.
- Gom nhóm bằng SQL (`GROUP BY` + `json_agg`/`jsonb_agg`) khi dữ liệu lớn; `ORDER BY` phải nằm trong `json_agg(... ORDER BY ...)` mới giữ thứ tự phần tử mảng. Gom nhóm nhỏ bằng `Map` trong code cũng chấp nhận được.
- Typed JSON field: generator `prisma-json-types-generator`, khai báo type trong namespace `PrismaJson` ở `src/types.ts`, gắn comment `/// [TypeName]` ngay trên field `Json`, chạy `prisma generate`.

## 5. Prisma schema và migrations

Một số nguyên tắc thiết kế đáng nhớ:

- Mô hình hoá trước bằng DBML để thấy quan hệ/unique; sau đó mới viết `schema.prisma`.
- Quan hệ N–N: implicit (`A[]`/`B[]`, Prisma tự tạo bảng nối) khi đơn giản; explicit model trung gian với `@@id([aId, bId])` khi cần cột phụ hoặc muốn thao tác trực tiếp.
- Quan hệ tự tham chiếu hoặc nhiều FK cùng trỏ một model bắt buộc đặt tên `@relation("Name", fields, references)` và field đảo ở phía còn lại.
- `onDelete: Cascade` cho con thuộc sở hữu; `SetNull` cho tham chiếu lịch sử/không bắt buộc để không mất bản ghi lịch sử. Snapshot giá/tên tại thời điểm giao dịch thay vì đọc lại dữ liệu sống.
- Trạng thái thời gian (`publishedAt DateTime?`, `deletedAt`) rõ nghĩa hơn nhiều cờ boolean; index `deletedAt`, FK đơn và composite index theo truy vấn thực tế.
- Index trên bảng nhỏ có thể bị PostgreSQL bỏ qua (`Seq Scan`) vì optimizer thấy quét tuần tự rẻ hơn; đừng kết luận ngay là index hỏng.

Soft delete và partial unique index:

- Unique thường chặn cả bản ghi đã xoá mềm; thêm `deletedAt` vào unique cũng không chặn vì PostgreSQL coi mỗi `NULL` là khác nhau. Cách đúng là partial unique index `WHERE "deletedAt" IS NULL`.
- Prisma schema không biểu diễn được partial index: tạo migration `prisma migrate dev --create-only`, sửa `migration.sql` thêm `CREATE UNIQUE INDEX ... WHERE "deletedAt" IS NULL`, rồi apply migration. Tên identifier viết hoa phải đặt trong dấu nháy kép.
- `db pull` không tái tạo partial index; sau khi dùng partial index phải dùng `findFirst`/`findFirstOrThrow`/`$queryRaw`, không dùng `findUnique` theo field đó.

Prisma Migrate:

- `db push` nhanh khi phác thảo nhưng không có lịch sử, không rollback và không chèn SQL riêng. Chuyển sang Migrate cho database đã có dữ liệu bằng baseline: `db pull` → tạo `migration.sql` từ `prisma migrate diff --from-empty --to-schema-datamodel prisma/schema.prisma --script` → `prisma migrate resolve --applied <name>`.
- Từ đó **thư mục `migrations/` là nguồn sự thật**, không phải `schema.prisma`.
- Đổi tên cột: migration sinh tự động sẽ hiểu là xoá + thêm và mất dữ liệu; dùng `--create-only`, sửa thành `ALTER TABLE ... RENAME COLUMN ... TO ...` rồi apply.
- Migration fail: `prisma migrate resolve --rolled-back <migration_name>` → sửa `migration.sql` → `prisma migrate deploy` (không dùng `migrate dev` để tránh sinh file rác/lệch).
- Lỗi `migration was modified after it was applied` là do checksum SHA-256 lưu trong `_prisma_migrations`; nếu buộc phải sửa, xoá đúng row theo cả `migration_name` và `checksum` cũ, không xoá theo mỗi tên.
- Thêm cột `NOT NULL` không default hoặc unique lên bảng đã có dữ liệu sẽ fail: backfill/ dọn trùng trước, hoặc thêm nullable → backfill → chuyển required. Không chỉnh cấu trúc trực tiếp trong DB GUI; nếu buộc phải thì phải tạo migration ghi lại đúng lệnh đã chạy.
- Sau mỗi migration đổi schema, chạy `typecheck`/`build` để TypeScript bắt call site còn dùng field cũ.

## 6. Checklist

- [ ] Repository là nơi duy nhất gọi Prisma; không import chéo route.
- [ ] Mọi query đọc có lọc `deletedAt: null` ở cả quan hệ lồng.
- [ ] Điều kiện sở hữu/tenant nằm trong `where`, không kiểm tra sau khi đọc.
- [ ] Transaction dùng `tx` cho toàn bộ câu lệnh; không dùng `Promise.all` trong interactive transaction.
- [ ] `count` và `findMany` dùng chung `where`; phân trang trả object có `totalItems`.
- [ ] Migration đã áp dụng không sửa file; thay đổi cấu trúc đi qua migration mới.
- [ ] Map lỗi Prisma (`P2002`, `P2003`, `P2025`) sang HTTP exception phù hợp.

## 7. Liên quan

- [Race condition, transaction và các kỹ thuật lock](./pattern-nestjs-concurrency-and-locking.md)
- [Exception filter, error module và logging](./pattern-nestjs-errors-and-logging.md)
- [Kiến trúc module, dependency injection và cấu trúc dự án](./concept-nestjs-architecture-and-di.md)
- [Validation và serialization trong NestJS với Zod](./pattern-nestjs-validation-and-serialization.md)
