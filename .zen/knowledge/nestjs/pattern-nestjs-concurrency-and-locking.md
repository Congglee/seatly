---
title: Race condition, transaction và các kỹ thuật lock trong NestJS
type: knowledge
status: active
updated: 2026-12-16
---

# Race condition, transaction và các kỹ thuật lock trong NestJS

> TL;DR: Lỗi race condition xảy ra khi logic đọc–kiểm tra–ghi không nằm trọn trong một vùng bảo vệ. Có ba cách xử lý: pessimistic lock (`SELECT ... FOR UPDATE`), optimistic lock (điều kiện `updatedAt`/`version` trong `where`) và Redlock (khóa Redis phân tán). Chọn theo mức tranh chấp và hạ tầng; luôn giữ unique constraint/idempotency làm lớp chốt cuối.

## 1. Vì sao check-then-act bị lỗi

Hai request cùng đọc một bản ghi có `stock = 1`, cùng thấy đủ hàng, rồi cùng trừ kho. Kết quả `stock = -1` dù code kiểm tra tưởng đã đúng.

- Lỗi xuất hiện cả khi đã dùng `$transaction` nhưng transaction chỉ mở ở bước ghi cuối: phần validate đọc dữ liệu **ngoài** transaction nên không được bảo vệ.
- Lỗi cũng xuất hiện khi mỗi câu lệnh chạy trong transaction riêng hoặc khi `UPDATE` không có điều kiện nguyên tử (`stock >= quantity`).
- Cách tái hiện: viết script gửi hai request đồng thời bằng `Promise.all([request1, request2])` (Postman khó canh đúng thời điểm). Xem lại log/dữ liệu sau khi chạy.

## 2. Phạm vi bảo vệ đúng

Nguyên tắc chung:

1. Mở transaction **trước** khi đọc dữ liệu dùng để quyết định.
2. Mọi câu lệnh trong vùng bảo vệ dùng cùng `tx`; câu nào còn gọi `this.prismaService` là chạy ngoài transaction, không thấy lock và không rollback chung.
3. Khóa/kiểm tra phiên bản phải áp lên dữ liệu **sau khi** đã khóa, không tái sử dụng giá trị đọc trước đó.

```ts
await this.prismaService.$transaction(async (tx) => {
  await tx.$queryRaw`SELECT "id" FROM "InventoryItem" WHERE "id" IN (${Prisma.join(ids)}) FOR UPDATE`
  // đọc lại dữ liệu sau khi đã khóa
  // ... kiểm tra và ghi bằng tx
})
```

## 3. Pessimistic lock (`SELECT ... FOR UPDATE`)

- PostgreSQL khóa row cho tới khi transaction `COMMIT`/`ROLLBACK`. Request khác muốn `UPDATE`/`DELETE`/`SELECT ... FOR UPDATE` cùng row phải chờ; `SELECT` thường vẫn đọc được do MVCC.
- Prisma không có API lock riêng; dùng `tx.$queryRaw` với `FOR UPDATE`. Dùng `Prisma.join(ids)` cho mệnh đề `IN`, không nối chuỗi; tên bảng/cột có chữ hoa phải bọc dấu nháy kép.
- Nên khóa các id trong một câu `IN` (hoặc khóa theo thứ tự tăng dần) để giảm nguy cơ deadlock.
- `FOR UPDATE` không khóa row không tồn tại; không dùng nó để kiểm tra tồn tại.
- Phù hợp hệ nhỏ, ít tranh chấp, một database. Nhược điểm là request phải chờ, dễ nghẽn khi có traffic cao.

## 4. Optimistic lock

Không khóa DB; đưa phiên bản đã đọc vào `where` của lệnh cập nhật và giảm kho nguyên tử:

```ts
await tx.inventoryItem.update({
  where: { id: itemId, updatedAt: item.updatedAt, stock: { gte: quantity } },
  data: { stock: { decrement: quantity } },
})
```

- Row đã bị sửa thì `update` không khớp dòng nào; Prisma ném `P2025` (kiểm tra bằng `isNotFoundPrismaError`). Đổi thành `VersionConflictException` (409) để client biết cần thử lại.
- Nên thêm cột `version Int @default(0)` hoặc dùng `updatedAt`; client chỉ retry khi 409 (2–3 lần có backoff), gặp 400/hết hàng thì dừng.
- Điều kiện nghiệp vụ như `stock: { gte: quantity }` phải giữ lại như lớp bảo hiểm thứ hai chống trừ âm.
- Phù hợp hệ đọc nhiều ghi ít, nhiều instance, dễ scale; nhược điểm là tranh chấp cao gây nhiều retry/lỗi 409.

## 5. Redlock (khóa phân tán bằng Redis)

- Dùng `ioredis` và `redlock`, chia sẻ một Redis client trong `shared/redis.ts`.
- Trước transaction: xác định tập id cần khóa, `Promise.all(ids.map((id) => redlock.acquire([`lock:item:${id}`], ttlMs)))`.
- Đặt transaction trong `try`, giải phóng khóa trong `finally`:

```ts
const locks = await Promise.all(ids.map((id) => redlock.acquire([`lock:item:${id}`], 3000)))

try {
  await this.prismaService.$transaction(async (tx) => {
    // đọc và ghi trong transaction
  })
} finally {
  await Promise.all(locks.map((lock) => lock.release().catch(() => {})))
}
```

- Lỗi khi `acquire` nằm ngoài `try`; có thể đổi thành thông báo “hệ thống đang bận” (503) thay vì lỗi 500 khó hiểu.
- Nuốt lỗi lúc `release` để không che kết quả transaction; TTL chỉ là lưới an toàn, transaction xong vẫn phải release chủ động.
- Chọn `retryCount`/`retryDelay` ngắn (ví dụ 3×200ms hoặc 5×300ms); chờ vài giây làm tăng độ trễ và dễ timeout hơn là giải quyết tranh chấp.
- Phù hợp hệ phân tán/đa instance hoặc cần khóa tài nguyên ngoài database. Nếu TTL hết trước khi transaction xong, khóa có thể bị người khác lấy; có thể kết hợp thêm optimistic lock (`updatedAt` + điều kiện nghiệp vụ) làm lớp thứ hai.

## 6. So sánh và lựa chọn

| Tiêu chí          | Pessimistic                             | Optimistic                       | Redlock                                 |
| ----------------- | --------------------------------------- | -------------------------------- | --------------------------------------- |
| An toàn           | Rất cao khi dùng đúng trong transaction | Cao nếu retry và điều kiện đúng  | Cao, phụ thuộc TTL và hạ tầng Redis     |
| Hiệu năng / scale | Thấp nhất, có chờ/khóa                  | Cao, không block DB              | Cao, không khóa DB                      |
| Hạ tầng           | Chỉ cần DB                              | Chỉ cần cột version/updatedAt    | Cần Redis và client dùng chung          |
| Retry             | Không                                   | Client retry khi 409             | Có thể đổi lỗi acquire thành 503        |
| Deadlock          | Có nguy cơ nếu khóa lộn xộn             | Không                            | Không                                   |
| Gợi ý dùng        | Hệ nhỏ, một DB, tranh chấp thấp         | Đọc nhiều ghi ít, nhiều instance | Nhiều instance/đa DB, cần khóa ngoài DB |

## 7. Pitfall với transaction và side-effect

- **`Promise.all` trong interactive transaction của Prisma chạy tuần tự** (dùng chung một connection) và còn có thể báo sai vị trí câu lệnh lỗi. Dùng `for...of` + `await` cho query trong transaction. Ngoài transaction, `Promise.all` cho query độc lập vẫn hợp lệ.
- Bọc `try/catch` quanh callback `$transaction` đôi khi làm TypeScript mất suy luận tuple kết quả; khai báo generic tường minh nếu cần.
- **Side-effect không rollback cùng DB**: đẩy job vào queue/Redis hay gửi email bên trong transaction có thể xảy ra dù DB rollback (hoặc ngược lại DB commit nhưng queue lỗi). Cách an toàn là chỉ enqueue sau khi transaction commit, hoặc dùng outbox pattern. Nếu đặt lời gọi queue trong transaction như một số ví dụ, consumer vẫn phải kiểm tra trạng thái hiện tại/idempotent trước khi xử lý.
- Kiểm tra trạng thái trước khi cập nhật: dùng `updateMany({ where: { id, status: 'PENDING', deletedAt: null } })` để không ghi đè bản ghi đã được xử lý bởi request khác.

## 8. Idempotency và unique constraint

- Unique index ở DB là chốt chặn cuối cho race condition tạo trùng; bắt `P2002` và đổi thành lỗi nghiệp vụ (409/422) thay vì để 500.
- Webhook có thể gọi lại nhiều lần: lưu transaction log với id giao dịch của provider làm khóa duy nhất, kiểm tra tồn tại **trước** khi xử lý và tạo log **trong** transaction để nếu bước sau lỗi thì không để lại log rác.
- Request tạo đơn/tạo batch có thể nhận `idempotencyKey` từ client; lưu key theo phạm vi người dùng/phiên để chặn gửi trùng.
- Phép cộng/trừ nguyên tử (`increment`, `decrement`) và điều kiện `gte`/`lte` trong `where` tốt hơn đọc giá trị rồi tính lại ở JS khi có ghi đồng thời.

## 9. Checklist

- [ ] Transaction mở trước bước đọc dữ liệu dùng để validate.
- [ ] Mọi câu lệnh trong transaction dùng `tx`.
- [ ] Có điều kiện trạng thái/tồn kho trong `where` để không ghi đè trạng thái đã xử lý.
- [ ] Có retry cho optimistic lock (chỉ với 409) và thông báo bận cho Redlock.
- [ ] Queue/email không được giả định rollback theo DB transaction.
- [ ] Unique constraint/idempotency key là lớp bảo vệ cuối.

## 10. Liên quan

- [Tích hợp Prisma, repository và migrations](./pattern-nestjs-prisma-data-access.md)
- [Queue, cron job và cache](./pattern-nestjs-queues-cron-cache.md)
- [Exception filter, error module và logging](./pattern-nestjs-errors-and-logging.md)
