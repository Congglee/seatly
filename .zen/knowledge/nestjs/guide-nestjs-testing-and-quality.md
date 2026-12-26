---
title: Testing và quality gate cho NestJS API
type: knowledge
status: active
updated: 2026-12-26
---

# Testing và quality gate cho NestJS API

> TL;DR: Unit test dùng `Test.createTestingModule` với repository được mock; E2E test dựng app từ `AppModule`, gọi HTTP bằng `supertest` và đóng app sau mỗi test. Chạy Jest tuần tự (`--runInBand`) để tránh tranh chấp DB. Trước khi coi task xong, chạy chuỗi `format:check` → `lint:check` → `typecheck` → `test` (và `test:e2e` khi chạm HTTP) → `build`.

Ghi chú nguồn: bộ ghi chú học tập không đi sâu phần testing; mục 1 và 4 dưới đây tổng hợp từ tài liệu chính thức NestJS và cấu hình hiện có của Seatly (`Observed`), không phải điều luật của framework.

## 1. Cấu hình hiện có trong `apps/api`

- Jest + `ts-jest` + `supertest`. Unit test: `*.spec.ts` nằm trong `src` (cấu hình trong `package.json`, `rootDir: src`). E2E test: `test/*.e2e-spec.ts` với `test/jest-e2e.json`.
- Script kiểm tra:

| Lệnh                                      | Việc làm                                                     |
| ----------------------------------------- | ------------------------------------------------------------ |
| `pnpm --filter @seatly/api format:check`  | Prettier kiểm tra format                                     |
| `pnpm --filter @seatly/api lint:check`    | ESLint toàn bộ `src`, `scripts`, `test`, fail nếu có warning |
| `pnpm --filter @seatly/api lint:fix`      | ESLint tự sửa lỗi format được                                |
| `pnpm --filter @seatly/api typecheck`     | `tsc --noEmit`                                               |
| `pnpm --filter @seatly/api test`          | Unit test, `--runInBand`                                     |
| `pnpm --filter @seatly/api test:e2e`      | E2E test bằng `jest-e2e.json`                                |
| `pnpm --filter @seatly/api benchmark:api` | Benchmark API nhẹ tạo fixture tạm, đo p50/p95/max và tự dọn  |
| `pnpm --filter @seatly/api db:reset-demo` | Reset 3 tenant seed A/B/C rồi seed lại (giữ tenant khác)     |
| `pnpm --filter @seatly/api build`         | `nest build`                                                 |
| `pnpm --filter @seatly/api verify`        | format → lint → typecheck → unit test → build                |

- CI hiện chạy `pnpm install --frozen-lockfile`, `pnpm lint`, `pnpm typecheck`, `pnpm test`, `pnpm build` trên Node 24.19.0 + pnpm 11.5.0. E2E và `format:check` chưa nằm trong CI mặc định; nếu muốn bảo vệ đầy đủ thì thêm bước.
- ESLint dùng flat config (`apps/api/eslint.config.mjs`) có custom rule ở `eslint-rules/`: `multiline-object`, `no-blank-lines-in-object`, `no-vietnamese-comments` (comment code phải tiếng Anh), cùng `padding-line-between-statements` và `prettier/prettier`. Prettier: single quote, no semicolon, `printWidth: 120`, `objectWrap: preserve`.

## 2. Unit test

```ts
describe('OrdersService', () => {
  let service: OrdersService
  const ordersRepository = { findById: jest.fn(), updateStatus: jest.fn() }

  beforeEach(async () => {
    jest.clearAllMocks()
    const module: TestingModule = await Test.createTestingModule({
      providers: [OrdersService, { provide: OrdersRepository, useValue: ordersRepository }],
    }).compile()

    service = module.get<OrdersService>(OrdersService)
  })

  it('chuyển trạng thái hợp lệ', async () => {
    ordersRepository.findById.mockResolvedValue({ id: '1', status: 'PENDING' })
    // ... assert kết quả và lời gọi
  })
})
```

- Với class có dependency, cung cấp mock bằng `{ provide: Repo, useValue: mock }` hoặc `moduleBuilder.overrideProvider(Repo).useValue(mock)`.
- Unit test không nên kết nối database thật. Mock repository/ORM ở ranh giới service.
- `jest.clearAllMocks()` trong `beforeEach` để test này không ảnh hưởng test khác.
- Tập trung vào hành vi quan sát được: state machine, tính toán, scoping tenant, gọi đúng nhánh repository — không kiểm tra chi tiết implementation (tên private method, cấu trúc nội bộ).
- Service gọi `Date.now()`/`new Date()` nên có cách truyền thời gian hoặc dùng `jest.useFakeTimers()`/`jest.setSystemTime` để test hết hạn ổn định.

## 3. E2E test

```ts
describe('Health (e2e)', () => {
  let app: INestApplication

  beforeEach(async () => {
    const moduleFixture: TestingModule = await Test.createTestingModule({
      imports: [AppModule],
    }).compile()

    app = moduleFixture.createNestApplication()
    await app.init()
  })

  afterEach(async () => {
    await app.close()
  })

  it('GET /health trả 200', () => {
    return request(app.getHttpServer())
      .get('/health')
      .expect(200)
      .expect((res) => {
        expect(res.body.status).toBe('ok')
        expect(res.body.service).toBe('seatly-api')
      })
  })
})
```

- `Test.createTestingModule({ imports: [AppModule] })` dựng toàn bộ provider toàn cục (`APP_PIPE`, `APP_INTERCEPTOR`, `APP_GUARD`, `APP_FILTER`) giống app thật.
- `createNestApplication()` + `await app.init()` mới khởi tạo app; luôn `await app.close()` trong `afterEach` để nhả kết nối.
- Mặc định route private; endpoint public phải có `@IsPublic()`, nếu không E2E sẽ nhận 401 thay vì 200.
- Test cần DB thật nên dùng database test riêng hoặc transaction rollback/seed riêng; chạy `--runInBand` để tránh hai test tranh chấp dữ liệu. Seatly hiện dùng Neon `seatly_db` thật, fixture random và cleanup sau mỗi suite.
- Cập nhật 2026-12-26: `apps/api` có 10 suite E2E/69 test khai báo (M1–M5, SePay, đối soát, ca thu ngân; trong đó `checkout.e2e-spec.ts` 24 ca) và `apps/web/tests/order-realtime-connection.test.mjs` kiểm tra realtime; full e2e chạy liên tục `--runInBand` đạt 10/10 suite, 69/69 test (543s) trên Neon `seatly_db`; các lần chạy trước có flake Neon được ghi trong [hồ sơ M5](../../tasks/done/m5-hardening/m5-hardening.md). UploadThing/`EmailService` chưa có test riêng; EmailService có thể override provider khi cần.
- Nếu muốn bỏ qua guard/cấu hình phụ thuộc ngoài (Redis, mail), override provider trong module test bằng `overrideProvider(MailService).useValue(...)`.

## 4. Chiến lược kiểm thử theo tầng

| Tầng                 | Test gì                                                              | Công cụ                                |
| -------------------- | -------------------------------------------------------------------- | -------------------------------------- |
| Pure function/schema | Validation, state transition, tính tiền, format dữ liệu              | Jest, không cần Nest                   |
| Service              | Rule nghiệp vụ, gọi repository đúng nhánh, ném đúng exception        | `Test.createTestingModule` + mock repo |
| Repository           | Query Prisma đúng filter/transaction (khi có DB test)                | Integration test với DB test           |
| HTTP/E2E             | Route, status, shape response, guard, validation pipe, serialization | `supertest` + `AppModule`              |
| Webhook/queue/cron   | Idempotency, xử lý trùng, job chạy đúng trạng thái                   | Trigger handler trực tiếp hoặc DB test |

## 5. Quy trình trước khi chốt thay đổi

1. Viết/ sửa schema và DTO, chạy typecheck để bắt lệch kiểu.
2. Viết unit test cho rule mới; nếu thay đổi contract HTTP thì thêm/ sửa E2E test.
3. Chạy `pnpm --filter @seatly/api typecheck`, `lint:check`, `format:check`, `test`; nếu chạm HTTP/guard/pipe thì chạy thêm `test:e2e`.
4. Chỉ chạy `build` khi cần xác nhận compile/decorator metadata; lỗi build khác typecheck ở chỗ nó chạy đầy đủ Nest CLI và copy asset.
5. Không bỏ qua warning lint bằng cách tắt rule hàng loạt; tắt rule cục bộ có lý do và ghi chú ngắn nếu cần.
6. Không commit file `.env`, `logs/`, `dist/`, coverage hoặc dữ liệu test.

## 6. Checklist

- [ ] Unit test mock repository, không phụ thuộc DB thật.
- [ ] E2E đóng app sau mỗi test; route public có `@IsPublic()`.
- [ ] Có test cho các rule nghiệp vụ dễ vỡ: trạng thái, idempotency, tenant, quyền.
- [ ] `typecheck`, `lint:check`, `format:check`, `test` pass trước khi báo xong; E2E chạy khi có thay đổi HTTP.
- [ ] Test không assert chuỗi source code hoặc cấu trúc file; assert hành vi qua input/output.

## 7. Liên quan

- [Validation và serialization trong NestJS với Zod](./pattern-nestjs-validation-and-serialization.md)
- [Guard, decorator xác thực và phân quyền](./pattern-nestjs-guards-and-authorization.md)
- [Swagger, rate limit, Helmet và bảo mật HTTP](./pattern-nestjs-http-hardening.md)
