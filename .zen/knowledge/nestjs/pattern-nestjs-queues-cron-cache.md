---
title: Queue, cron job và cache trong NestJS
type: knowledge
status: active
updated: 2026-12-26
---

# Queue, cron job và cache trong NestJS

> TL;DR: BullMQ cho job nền/trì hoãn, `@nestjs/schedule` cho cron định kỳ, `@nestjs/cache-manager` cho cache đọc nhiều. Điểm chung: đăng ký đúng provider, dùng chung tên/khóa, viết consumer idempotent và xoá cache đúng key khi dữ liệu nguồn thay đổi.

## 1. Chọn công cụ

| Nhu cầu                    | Công cụ                 | Lưu ý chính                                              |
| -------------------------- | ----------------------- | -------------------------------------------------------- |
| Việc nền, trì hoãn, retry  | BullMQ                  | Producer/consumer tách lớp, `jobId` xác định, idempotent |
| Việc lặp theo lịch cố định | `@nestjs/schedule`      | Khai báo provider; nhiều instance chạy trùng             |
| Đọc nhiều, thay đổi ít     | `@nestjs/cache-manager` | Key ổn định, invalidation khi ghi, TTL hợp lý            |

## 2. BullMQ

```ts
// AppModule: BullModule.forRoot({ connection: { url: envConfig.REDIS_URL } })
// Module dùng queue: BullModule.registerQueue({ name: PAYMENT_QUEUE_NAME })
const jobId = `payment-${paymentId}`

await queue.add(
  CANCEL_PAYMENT_JOB_NAME,
  { paymentId },
  { delay: 24 * 60 * 60 * 1000, jobId, removeOnComplete: true, removeOnFail: true },
)
```

- Cài `@nestjs/bullmq` + `bullmq`; `forRoot` đặt ở `AppModule`, mỗi module dùng queue gọi `registerQueue`.
- Tên queue/job để trong `shared/constants/queue.constant.ts`; tên phải khớp giữa `registerQueue`, `@InjectQueue(name)` và `@Processor(name)`.
- Dùng một biến `REDIS_URL`; lỗi `ECONNREFUSED 127.0.0.1:6379` nghĩa là Redis chưa chạy hoặc sai địa chỉ.
- `jobId` phải xác định và tạo bằng cùng helper ở lúc thêm lẫn lúc xoá; `delay` tính bằng mili giây; `removeOnComplete`/`removeOnFail` giữ Redis gọn.

Consumer đặt trong `providers` của module:

```ts
@Processor(PAYMENT_QUEUE_NAME)
export class PaymentConsumer extends WorkerHost {
  constructor(private readonly paymentRepository: PaymentRepository) {
    super()
  }

  async process(job: Job<{ paymentId: string }>): Promise<void> {
    switch (job.name) {
      case CANCEL_PAYMENT_JOB_NAME:
        await this.paymentRepository.cancelExpiredPayment(job.data.paymentId)
        return
      default:
        throw new Error(`Unknown job: ${job.name}`)
    }
  }
}
```

- Consumer phải `extends WorkerHost` và gọi `super()`; `process` ném lỗi thì job chuyển failed.
- Logic dùng chung giữa API và consumer đặt ở shared repository/service; consumer chỉ gọi lại.
- Delayed job “huỷ sau X phút nếu chưa xong”: tạo entity `PENDING` → thêm job; nếu hoàn tất sớm thì xoá job bằng cùng `jobId`; khi hết hạn, consumer kiểm tra trạng thái còn `PENDING`, cập nhật bằng điều kiện trạng thái và hoàn tác tài nguyên phụ trong cùng transaction.
- **Redis không nằm trong transaction DB.** Thêm/xoá job cạnh transaction chỉ giảm lệch chứ không đảm bảo nguyên tử; consumer phải tự kiểm tra trạng thái/idempotent hoặc dùng outbox.

## 3. Cron với `@nestjs/schedule`

```ts
@Injectable()
export class RemoveExpiredTokensJob {
  private readonly logger = new Logger(RemoveExpiredTokensJob.name)

  @Cron(CronExpression.EVERY_DAY_AT_1AM)
  async handle() {
    const { count } = await this.prismaService.refreshToken.deleteMany({
      where: { expiresAt: { lt: new Date() } },
    })
    this.logger.log(`Deleted ${count} expired refresh tokens`)
  }
}
```

- Import `ScheduleModule.forRoot()` ở `AppModule`; class job phải `@Injectable()` và có trong `providers`.
- Cron 6 trường: giây, phút, giờ, ngày, tháng, thứ; có thể viết 5 trường (mặc định giây = 0). Dùng hằng `CronExpression` khi có; tránh chạy mỗi giây ở production.
- `deleteMany`/`updateMany` trả `{ count }` để log; job nên rẻ và chạy lại an toàn.
- Nhiều instance sẽ chạy cron riêng: nếu job không idempotent cần lock hoặc chỉ chạy trên một instance.

## 4. Cache với `@nestjs/cache-manager`

```ts
// AppModule: CacheModule.register({ isGlobal: true })
const cached = await this.cacheManager.get<RoleCache>(`role:${roleId}`)
if (!cached) {
  const value = await this.loadRole(roleId)
  await this.cacheManager.set(`role:${roleId}`, value, 60 * 60 * 1000) // TTL = mili giây
}
```

- Inject bằng `@Inject(CACHE_MANAGER) private readonly cacheManager: Cache` (`Cache` từ `cache-manager`).
- `get<T>(key)` trả `T | null`; `set(key, value, ttl)` với `ttl` tính bằng **mili giây**; `del(key)` xoá.
- Cache-aside: đọc cache → miss thì query DB → `set` → trả kết quả.
- Key nên theo thực thể (`role:${roleId}`), không theo request/user khi nhiều người dùng chung dữ liệu.
- Khi đổi mảng thành map tra cứu, khai báo `{ [key: string]: T | undefined }` để buộc kiểm tra key tồn tại.

### Invalidate cache

- TTL một mình có thể giữ dữ liệu cũ tới 1 giờ dù đã sửa/thu hồi.
- Ở mọi nhánh update/delete, gọi `cacheManager.del(key)` với **đúng key lúc đọc**; key lệch không báo lỗi nhưng cache cũ vẫn còn.
- Đặt logic xoá ở service; repository trả kèm danh sách bản ghi liên quan cần xoá.
- Không cần quét xoá mọi key nếu chỉ một vài key bị ảnh hưởng.

Cache in-memory mất khi restart và không chia sẻ giữa các instance. Khi cần Redis:

```ts
CacheModule.registerAsync({
  isGlobal: true,
  useFactory: () => {
    const store = createKeyv(envConfig.REDIS_URL)
    store.on('error', (error: Error) => new Logger('RedisCache').error(error.message))
    return { stores: [store] }
  },
})
```

- Dùng `@keyv/redis` + `createKeyv(redisUrl)`; API cache-manager giữ nguyên khi đổi store.
- Có thể dùng store in-memory làm fallback phía sau nếu muốn; store đầu tiên là mặc định.

## 5. Checklist

- [ ] Tên queue/job constant dùng chung, khớp register/inject/processor.
- [ ] Consumer có trong `providers`; `jobId` thêm/xoá dùng cùng helper.
- [ ] Consumer kiểm tra trạng thái trước khi ghi, không xử lý đè bản đã xong.
- [ ] Cron job có trong `providers`, log kết quả; ý thức multi-instance.
- [ ] Cache có TTL, invalidation ở mọi nhánh ghi, key đọc/xoá thống nhất.
- [ ] `REDIS_URL` lấy từ env đã validate; lỗi kết nối được log.

## 6. Liên quan

- [Guard và phân quyền](./pattern-nestjs-guards-and-authorization.md) — cache permission và invalidation
- [Race condition, transaction và lock](./pattern-nestjs-concurrency-and-locking.md)
- [Prisma, repository và migrations](./pattern-nestjs-prisma-data-access.md)
- [Swagger, rate limit, Helmet](./pattern-nestjs-http-hardening.md)
