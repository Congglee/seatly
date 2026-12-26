---
title: Race condition, transaction và các kỹ thuật lock trong NestJS
type: knowledge
status: active
updated: 2026-12-26
---

# Race condition, transaction và các kỹ thuật lock trong NestJS

> TL;DR: Race condition xảy ra khi logic đọc → kiểm tra → ghi không nằm trọn trong một vùng bảo vệ. Ba cách xử lý: **pessimistic lock** (`SELECT ... FOR UPDATE`), **optimistic lock** (điều kiện version/`updatedAt` + điều kiện nghiệp vụ trong `where`) và **Redlock** (khóa Redis phân tán). Luôn giữ unique constraint và idempotency làm lớp chốt cuối.

## 1. Vì sao check-then-act bị lỗi

Ví dụ hai request cùng đọc một bản ghi có `stock = 1`, cùng thấy đủ hàng rồi cùng trừ kho → `stock = -1` dù code kiểm tra tưởng đã đúng.

- Transaction mở ở bước ghi cuối không bảo vệ phần đọc/validate phía trước.
- Mỗi câu chạy trong transaction riêng, hoặc `UPDATE` thiếu điều kiện nguyên tử (`stock >= quantity`), cũng gây lỗi.
- Cách tái hiện: gửi hai request đồng thời bằng `Promise.all([request1, request2])`, rồi kiểm tra log/dữ liệu.

Nguyên tắc:

1. Mở transaction **trước** khi đọc dữ liệu dùng để quyết định.
2. Mọi câu lệnh trong vùng bảo vệ dùng chung `tx`; gọi `this.prismaService` là chạy ngoài transaction.
3. Khóa/kiểm tra phiên bản áp lên dữ liệu **sau khi** đã khóa, không dùng giá trị đọc trước đó.

```ts
await this.prismaService.$transaction(async (tx) => {
  await tx.$queryRaw`SELECT "id" FROM "InventoryItem" WHERE "id" IN (${Prisma.join(ids)}) FOR UPDATE`
  // đọc lại dữ liệu sau khi khóa, kiểm tra và ghi bằng tx
})
```

## 2. Pessimistic lock (`SELECT ... FOR UPDATE`)

- PostgreSQL khóa row tới khi transaction `COMMIT`/`ROLLBACK`; request khác muốn sửa cùng row phải chờ.
- Prisma không có API lock riêng: dùng `tx.$queryRaw` với `FOR UPDATE`. Tên bảng/cột có chữ hoa phải bọc dấu nháy kép; dùng `Prisma.join(ids)` cho `IN`, không nối chuỗi.
- Khóa nhiều id trong một câu `IN` hoặc theo thứ tự tăng dần để giảm deadlock.
- `FOR UPDATE` không khóa row không tồn tại — không dùng để kiểm tra tồn tại.
- Phù hợp hệ nhỏ, một database, tranh chấp thấp; nhược điểm là request phải chờ, dễ nghẽn khi tải cao.

## 3. Optimistic lock

Không khóa DB; đưa phiên bản đã đọc và điều kiện nghiệp vụ vào `where` của lệnh cập nhật:

```ts
await tx.inventoryItem.update({
  where: { id: itemId, updatedAt: item.updatedAt, stock: { gte: quantity } },
  data: { stock: { decrement: quantity } },
})
```

- Row đã bị sửa thì `update` không khớp dòng nào → Prisma ném `P2025`; map thành `VersionConflictException` (409).
- Có thể dùng cột `version Int @default(0)` hoặc `updatedAt`. Client chỉ retry khi 409 (2–3 lần có backoff); gặp 400/hết hàng thì dừng.
- **Giữ điều kiện nghiệp vụ** như `stock: { gte: quantity }` làm lớp bảo hiểm chống trừ âm.
- Phù hợp hệ đọc nhiều ghi ít, nhiều instance; tranh chấp cao sẽ nhiều retry/409.

## 4. Redlock (khóa Redis phân tán)

- Dùng `ioredis` + `redlock`, chia sẻ một Redis client trong `shared/redis.ts`.
- Xác định tập id cần khóa trước giao dịch; acquire khóa bằng `Promise.all(ids.map(...))`.
- Đặt transaction trong `try`, giải phóng khóa trong `finally`; nuốt lỗi lúc release để không che kết quả transaction.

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

- Lỗi khi `acquire` nằm ngoài `try`; có thể đổi thành thông báo “hệ thống đang bận” (503) thay vì 500.
- Chọn `retryCount`/`retryDelay` ngắn (ví dụ 3×200ms hoặc 5×300ms); chờ lâu làm tăng độ trễ.
- Phù hợp hệ phân tán/đa instance hoặc khóa tài nguyên ngoài DB. Nếu TTL hết trước khi transaction xong, khóa có thể bị lấy; kết hợp thêm optimistic lock làm lớp hai nếu cần.

## 5. So sánh và lựa chọn

| Tiêu chí   | Pessimistic                     | Optimistic                       | Redlock                              |
| ---------- | ------------------------------- | -------------------------------- | ------------------------------------ |
| An toàn    | Rất cao khi dùng đúng trong tx  | Cao nếu retry và điều kiện đúng  | Phụ thuộc TTL và hạ tầng Redis       |
| Hiệu năng  | Thấp nhất do chờ khóa           | Cao, không block DB              | Cao, không khóa DB                   |
| Hạ tầng    | Chỉ cần DB                      | Cần cột version/`updatedAt`      | Cần Redis + client dùng chung        |
| Retry      | Không                           | Client retry khi 409             | Lỗi acquire có thể trả 503           |
| Gợi ý dùng | Hệ nhỏ, một DB, tranh chấp thấp | Đọc nhiều ghi ít, nhiều instance | Đa instance/đa DB, cần khóa ngoài DB |

## 6. Bẫy transaction và side-effect

- **`Promise.all` trong interactive transaction chạy tuần tự** và có thể báo sai câu lỗi; dùng `for...of` + `await`. Ngoài transaction vẫn dùng `Promise.all` bình thường.
- **Side-effect không rollback cùng DB**: enqueue queue hay gửi email trong transaction có thể xảy ra dù DB rollback, hoặc mất khi DB commit. An toàn hơn: chỉ enqueue sau commit hoặc dùng outbox; consumer vẫn phải kiểm tra trạng thái/idempotent.
- Kiểm tra trạng thái trước khi cập nhật: `updateMany({ where: { id, status: 'PENDING', deletedAt: null } })` để không ghi đè bản đã xử lý.

## 7. Idempotency và unique constraint

- Unique index ở DB là chốt cuối; bắt `P2002` và đổi thành lỗi nghiệp vụ (409/422).
- Webhook có thể gọi lại: lưu transaction log với id giao dịch của provider làm khóa duy nhất; kiểm tra trước và tạo log **trong** transaction để lỗi không để lại log rác.
- Request tạo đơn/batch có thể nhận `idempotencyKey` theo phạm vi người dùng/phiên để chặn gửi trùng.
- Dùng phép cộng/trừ nguyên tử (`increment`, `decrement`) và điều kiện `gte`/`lte` trong `where` thay vì đọc rồi tính lại ở JS.

## 8. Checklist

- [ ] Transaction mở trước bước đọc dữ liệu để validate.
- [ ] Mọi câu trong transaction dùng `tx`.
- [ ] Có điều kiện trạng thái/tồn kho trong `where`.
- [ ] Có retry cho optimistic lock (chỉ khi 409); Redlock trả thông báo bận khi không acquire được.
- [ ] Queue/email không phụ thuộc rollback DB.
- [ ] Unique constraint/idempotency key là lớp bảo vệ cuối.

## 9. Liên quan

- [Prisma, repository và migrations](./pattern-nestjs-prisma-data-access.md)
- [Queue, cron và cache](./pattern-nestjs-queues-cron-cache.md)
- [Exception và logging](./pattern-nestjs-errors-and-logging.md)
