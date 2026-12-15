---
title: Queue, cron job và cache trong NestJS
type: knowledge
status: active
updated: 2026-12-16
---

# Queue, cron job và cache trong NestJS

> TL;DR: BullMQ xử lý tác vụ nền/trì hoãn qua producer–consumer; `@nestjs/schedule` chạy cron định kỳ; `@nestjs/cache-manager` cache dữ liệu đọc nhiều, có thể dùng Redis để chia sẻ giữa các instance. Điểm chung cần nhớ: đăng ký đúng module/provider, đặt tên khóa/queue nhất quán, thiết kế consumer idempotent và xoá cache khi dữ liệu nguồn thay đổi.

## 1. BullMQ: đăng ký queue

```ts
BullModule.forRoot({
  connection: { url: envConfig.REDIS_URL },
})
```

- Cài `@nestjs/bullmq` và `bullmq`; `forRoot` đặt ở `AppModule`.
- Mỗi module dùng queue gọi `BullModule.registerQueue({ name: PAYMENT_QUEUE_NAME })` trong `imports`.
- Tên queue và tên job để trong `shared/constants/queue.constant.ts`; tên phải khớp tuyệt đối giữa `registerQueue`, `@InjectQueue(name)` và `@Processor(name)`. Lệch tên gây lỗi `Bull Queue "X" not found`.
- Dùng một biến `REDIS_URL` thay cho nhiều biến host/port/password; lỗi `ECONNREFUSED 127.0.0.1:6379` nghĩa là Redis chưa chạy hoặc sai địa chỉ.
- BullMQ là lựa chọn cho dự án mới; Bull cũ chỉ còn bảo trì.

## 2. Producer và consumer

Producer tách thành class riêng để dễ test và tái sử dụng:

```ts
@Injectable()
export class PaymentProducer {
  constructor(@InjectQueue(PAYMENT_QUEUE_NAME) private readonly queue: Queue) {}

  addCancelPaymentJob(paymentId: string) {
    return this.queue.add(
      CANCEL_PAYMENT_JOB_NAME,
      { paymentId },
      {
        delay: 24 * 60 * 60 * 1000,
        jobId: `paymentId-${paymentId}`,
        removeOnComplete: true,
        removeOnFail: true,
      },
    )
  }

  removeJob(jobId: string) {
    return this.queue.remove(jobId)
  }
}
```

- `jobId` phải là **string xác định** và cùng một helper tạo jobId cho cả lúc thêm lẫn lúc xoá job; nếu không sẽ không tìm thấy job để huỷ.
- `delay` tính bằng mili giây. `removeOnComplete`/`removeOnFail` giữ Redis gọn.
- Producer nên export để service trong module inject.

Consumer:

```ts
@Processor(PAYMENT_QUEUE_NAME)
export class PaymentConsumer extends WorkerHost {
  constructor(private readonly paymentRepository: SharedPaymentRepository) {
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

- Class `@Processor(...)` phải `extends WorkerHost` và gọi `super()` trong constructor.
- Phải khai báo consumer trong `providers` của module (thường `AppModule` hoặc module queue); nếu thiếu, job vào queue mãi không được xử lý.
- `process` ném lỗi thì job chuyển sang failed; dùng `queue.getJobs()` để debug trạng thái job khi phát triển.
- Logic nghiệp vụ dùng chung giữa API và consumer đặt ở shared repository/service; consumer chỉ gọi lại.

## 3. Delayed job và tính nhất quán

Mẫu “huỷ sau X phút nếu chưa hoàn tất”:

1. Tạo entity ở trạng thái chờ và thêm job delay ngay sau đó.
2. Nếu hoàn tất sớm, gọi `producer.removeJob(jobId)` để job không chạy nhầm.
3. Khi job hết hạn, consumer xử lý huỷ trong một transaction gồm: cập nhật trạng thái chính với điều kiện còn `PENDING`, hoàn tác tài nguyên phụ (cộng lại tồn kho…), cập nhật record liên quan. Bỏ sót một trong ba phần là bug phổ biến.
4. Consumer phải idempotent: trước khi huỷ kiểm tra trạng thái hiện tại và dùng `updateMany` có điều kiện trạng thái để không ghi đè bản đã xử lý.

Cảnh báo: Redis không nằm trong transaction của database. Đặt lời gọi thêm/xoá job cạnh transaction DB giúp giảm lệch nhưng không đảm bảo nguyên tử hai hệ thống; cách an toàn là consumer tự kiểm tra trạng thái, hoặc dùng outbox/job bền để đồng bộ lại sau commit.

## 4. Cron job với `@nestjs/schedule`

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

- Cài `@nestjs/schedule`, import `ScheduleModule.forRoot()` ở `AppModule`.
- Class job phải là `@Injectable()` và có trong `providers`. Chỉ import `ScheduleModule` mà không khai báo job thì decorator không chạy.
- Cron 6 trường: giây, phút, giờ, ngày trong tháng, tháng, ngày trong tuần (`1` = thứ Hai). Có thể viết 5 trường (bỏ giây, mặc định 0).
- Dùng hằng `CronExpression` khi có (`EVERY_DAY_AT_1AM`, `EVERY_SECOND` để test nhanh); tránh chạy chu kỳ mỗi giây ở production.
- `deleteMany`/`updateMany` trả `{ count }` để log; công việc nên rẻ, có thể chạy lại an toàn.
- Mỗi instance chạy cron riêng nếu deploy nhiều bản; nếu tác vụ không idempotent thì cần lock hoặc chỉ chạy trên một instance được chỉ định.

## 5. Cache với `@nestjs/cache-manager`

```ts
CacheModule.register({ isGlobal: true })
```

- `isGlobal: true` để guard/provider ở module khác inject được mà không cần import `CacheModule`.
- Inject bằng `@Inject(CACHE_MANAGER) private readonly cacheManager: Cache`; `CACHE_MANAGER` import từ `@nestjs/cache-manager`, kiểu `Cache` import từ `cache-manager`.
- API: `get<T>(key)` trả `T | null` (không truyền generic thì là `unknown`); `set(key, value, ttl)` với `ttl` tính bằng **mili giây**; `del(key)`; `clear()`.
- Luồng cache-aside: đọc cache → miss thì query DB → `set` → trả kết quả.
- Cache key theo thực thể dùng chung (`role:${roleId}`), không theo request/user khi nhiều người dùng cùng dữ liệu.
- Khi đổi mảng thành map tra cứu, khai báo map có `| undefined` (`{ [key: string]: T | undefined }`) để bắt buộc kiểm tra key tồn tại trước khi dùng.

Xoá cache khi dữ liệu thay đổi:

- TTL một mình có thể cho phép dữ liệu cũ còn hiệu lực tới 1 giờ dù đã bị sửa/thu hồi.
- Ở mọi nhánh update/delete của dữ liệu nguồn, gọi `cacheManager.del(key)` với **đúng key đã dùng lúc đọc**. Key lệch không gây lỗi nhưng cache cũ vẫn còn.
- Đặt logic xoá ở service (điều phối); repository trả kèm danh sách bản ghi liên quan cần xoá.
- Không quét xoá theo prefix nếu không cần; xoá thừa cache không ảnh hưởng đúng đắn nhưng làm giảm hit rate.

Cache in-memory mất khi restart và không chia sẻ giữa nhiều instance. Khi cần Redis:

```ts
CacheModule.registerAsync({
  isGlobal: true,
  useFactory: () => {
    const store = createKeyv(redisUrl)
    store.on('error', (error: Error) => new Logger('RedisCache').error(error.message))
    return { stores: [store] }
  },
})
```

- Dùng `@keyv/redis` với `createKeyv(redisUrl)`; `stores` là mảng, store đầu tiên là mặc định, `get` trả `null` mới thử store tiếp theo nên có thể đặt thêm in-memory làm fallback.
- API và cách tính TTL của cache-manager giữ nguyên khi đổi store.

## 6. Chọn công cụ nào

| Nhu cầu                        | Công cụ                 | Lưu ý chính                                            |
| ------------------------------ | ----------------------- | ------------------------------------------------------ |
| Việc chạy nền, trì hoãn, retry | BullMQ                  | Producer/consumer tách lớp, jobId xác định, idempotent |
| Việc lặp theo lịch cố định     | `@nestjs/schedule`      | Khai báo provider, tránh trùng khi nhiều instance      |
| Đọc nhiều, thay đổi ít         | `@nestjs/cache-manager` | Key ổn định, invalidation khi ghi, TTL hợp lý          |

## 7. Checklist

- [ ] Queue/job name dùng chung constant, khớp giữa register/inject/processor.
- [ ] Consumer đăng ký trong providers; jobId thêm/xoá dùng cùng helper.
- [ ] Consumer kiểm tra trạng thái trước khi cập nhật, không xử lý ghi đè bản đã xong.
- [ ] Cron job có trong providers và có log kết quả; ý thức nhiều instance.
- [ ] Cache có TTL và invalidation ở mọi nhánh ghi; key đọc/xoá thống nhất.
- [ ] Redis URL lấy từ env đã validate; lỗi kết nối được log.

## 8. Liên quan

- [Guard, decorator xác thực và phân quyền](./pattern-nestjs-guards-and-authorization.md) — cache permission và invalidation
- [Race condition, transaction và các kỹ thuật lock](./pattern-nestjs-concurrency-and-locking.md)
- [Tích hợp Prisma, repository và migrations](./pattern-nestjs-prisma-data-access.md)
- [Swagger, rate limit, Helmet và Pino logging](./pattern-nestjs-http-hardening.md)
