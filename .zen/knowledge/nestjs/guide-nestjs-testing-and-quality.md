---
title: Testing và quality gate cho NestJS API
type: knowledge
status: active
updated: 2026-12-27
---

# Testing và quality gate cho NestJS API

> TL;DR: Unit test dựng module nhỏ bằng `Test.createTestingModule` và mock repository. E2E test import `AppModule`, gọi HTTP bằng `supertest` và đóng app sau mỗi test. Chạy Jest `--runInBand` khi dùng database thật để tránh tranh chấp. Trước khi báo xong, chạy format → lint → typecheck → test (và E2E nếu có đổi HTTP) → build.

## 1. Cấu hình trong `apps/api`

- Jest + `ts-jest` + `supertest`. Unit test: `src/**/*.spec.ts`; E2E: `test/*.e2e-spec.ts` với `test/jest-e2e.json`.
- Các lệnh chính:

| Lệnh                                     | Việc làm                                             |
| ---------------------------------------- | ---------------------------------------------------- |
| `pnpm --filter @seatly/api format:check` | Prettier kiểm tra format                             |
| `pnpm --filter @seatly/api lint:check`   | ESLint `src`, `scripts`, `test`, fail nếu có warning |
| `pnpm --filter @seatly/api typecheck`    | `tsc --noEmit`                                       |
| `pnpm --filter @seatly/api test`         | Unit test với `--runInBand`                          |
| `pnpm --filter @seatly/api test:e2e`     | E2E test với `jest-e2e.json`                         |
| `pnpm --filter @seatly/api verify`       | format → lint → typecheck → test → build             |

- CI chạy install, lint, typecheck, test, build. E2E và `format:check` chưa nằm trong CI mặc định.
- ESLint dùng flat config, custom rules `multiline-object`, `no-blank-lines-in-object`, `no-vietnamese-comments` (comment code phải tiếng Anh) cùng `prettier/prettier`.

## 2. Unit test

```ts
describe('OrdersService', () => {
  let service: OrdersService
  const ordersRepository = { findById: jest.fn(), updateStatus: jest.fn() }

  beforeEach(async () => {
    jest.clearAllMocks()
    const module = await Test.createTestingModule({
      providers: [OrdersService, { provide: OrdersRepository, useValue: ordersRepository }],
    }).compile()
    service = module.get(OrdersService)
  })
})
```

- Thay dependency bằng `{ provide: Repo, useValue: mock }`; không kết nối DB thật.
- `jest.clearAllMocks()` trong `beforeEach` để test không ảnh hưởng nhau.
- Test hành vi quan sát được: state machine, tính toán, scoping tenant, gọi đúng nhánh repository — không assert private method hay cấu trúc nội bộ.
- Cần kiểm tra hết hạn/thời gian thì dùng `jest.useFakeTimers()`/`jest.setSystemTime()` hoặc truyền clock vào service.

## 3. E2E test

```ts
describe('Health (e2e)', () => {
  let app: INestApplication

  beforeEach(async () => {
    const moduleFixture = await Test.createTestingModule({ imports: [AppModule] }).compile()
    app = moduleFixture.createNestApplication()
    await app.init()
  })

  afterEach(async () => {
    await app.close()
  })

  it('GET /health trả 200', () => {
    return request(app.getHttpServer()).get('/health').expect(200)
  })
})
```

- Import `AppModule` để có đủ global pipe/interceptor/guard/filter giống app thật.
- Luôn `await app.close()` trong `afterEach` để nhả kết nối.
- Route mặc định private; endpoint công khai phải có `@IsPublic()`, nếu không E2E sẽ nhận 401.
- Dữ liệu test phải dọn sau mỗi suite; Seatly dùng fixture random rồi cleanup. Chạy `--runInBand` để tránh tranh chấp.
- Seatly hiện có 10 suite với 72 case E2E (gồm các ca checkout/SePay/reconciliation và các ca cô lập tab, chuyển món/cả đợt, trả từng tab, SePay khóa/auto-settle riêng tab sau `D-047`). Mốc lịch sử M5 ngày 26/12/2026 đạt 69/69 test; sau multi-tab, lần chạy full đầu ngày 27/12/2026 đạt 71/72 do một assertion schema `menu-tables`, chạy lại suite đó 9/9 — tổng 72/72 case đã đạt qua các lần chạy. UploadThing/`EmailService` chưa có test riêng; có thể override provider bằng `overrideProvider(...)` khi cần.

## 4. Chiến lược test theo tầng

| Tầng                 | Kiểm tra gì                                                     | Công cụ                      |
| -------------------- | --------------------------------------------------------------- | ---------------------------- |
| Pure function/schema | Validation, state transition, tính tiền, format                 | Jest, không cần Nest         |
| Service              | Rule nghiệp vụ, gọi đúng repository, ném đúng exception         | `Test.createTestingModule`   |
| Repository/DB        | Query Prisma, transaction, filter/tenant                        | Integration test với DB test |
| HTTP/E2E             | Route, status, shape response, guard, validation, serialization | `supertest` + `AppModule`    |
| Webhook/queue/cron   | Idempotency, xử lý trùng, trạng thái sau job                    | Trigger handler hoặc DB test |

## 5. Quy trình trước khi chốt thay đổi

1. Cập nhật schema/DTO và chạy `typecheck`.
2. Thêm/sửa unit test cho rule mới; đổi contract HTTP thì cập nhật E2E test.
3. Chạy `verify` (hoặc tối thiểu `format:check`, `lint:check`, `typecheck`, `test`).
4. Chạy `test:e2e` khi chạm HTTP, guard, pipe hay validation.
5. Không bỏ qua warning bằng cách tắt rule hàng loạt; không commit `.env`, `logs/`, `dist/`, coverage hay dữ liệu test.

## 6. Checklist

- [ ] Unit test mock repository, không phụ thuộc DB thật.
- [ ] E2E đóng app sau mỗi test; route public có `@IsPublic()`.
- [ ] Có test cho rule dễ vỡ: trạng thái, idempotency, tenant, quyền.
- [ ] `typecheck`, `lint:check`, `format:check`, `test` pass; E2E pass nếu có đổi HTTP.
- [ ] Test assert hành vi qua input/output, không assert chuỗi source code.

## 7. Liên quan

- [Validation và serialization](./pattern-nestjs-validation-and-serialization.md)
- [Guard và phân quyền](./pattern-nestjs-guards-and-authorization.md)
- [Swagger, rate limit, Helmet](./pattern-nestjs-http-hardening.md)
