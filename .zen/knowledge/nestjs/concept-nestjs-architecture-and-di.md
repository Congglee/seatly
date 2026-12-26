---
title: Kiến trúc module, dependency injection và cấu trúc dự án NestJS
type: knowledge
status: active
updated: 2026-12-26
---

# Kiến trúc module, dependency injection và cấu trúc dự án NestJS

> TL;DR: NestJS chia ứng dụng thành các **module**; mỗi module gom **controller** (nhận HTTP), **provider** (service, repository, guard…) và khai báo cái gì được import/export. DI container tự tạo dependency qua constructor, nên không tự `new` service. `SharedModule` giữ thành phần dùng chung; validate biến môi trường một lần lúc khởi động.

## 1. Nhìn nhanh: Express khác Nest ở đâu?

Express để bạn tự nối middleware, router và truyền dependency. Nest giữ Express làm HTTP adapter nhưng thêm:

- **Decorator** (`@Controller`, `@Get`, `@Injectable`) để khai báo route, module, dependency.
- **DI container** tự khởi tạo class và tiêm dependency qua constructor.
- **Module** tạo ranh giới rõ ràng giữa các nhóm code.
- **Guard, pipe, interceptor, filter** cho các việc cắt ngang request.

Luồng quen thuộc:

```text
Request → Controller → Service → Repository → Database
```

Controller chỉ lo HTTP, service xử lý nghiệp vụ, repository là nơi duy nhất gọi ORM.

## 2. Ba khối cơ bản

| Khối           | Vai trò                                                       | Quy tắc nhanh                                    |
| -------------- | ------------------------------------------------------------- | ------------------------------------------------ |
| **Controller** | Nhận request, lấy DTO/decorator, gọi service, trả kết quả     | Mỏng, không viết truy vấn DB hay rule nghiệp vụ  |
| **Provider**   | Class do DI quản lý: service, repository, guard, interceptor… | Đánh dấu `@Injectable()`, inject qua constructor |
| **Module**     | Gom controller/provider, khai báo `imports`/`exports`         | Chỉ export thứ module khác thực sự cần           |

```ts
@Injectable()
export class ItemsService {
  constructor(private readonly itemsRepository: ItemsRepository) {}
}

@Controller('items')
export class ItemsController {
  constructor(private readonly itemsService: ItemsService) {}

  @Get(':id')
  getOne(@Param('id', ParseIntPipe) id: number) {
    return this.itemsService.findOne(id)
  }
}

@Module({ controllers: [ItemsController], providers: [ItemsService, ItemsRepository] })
export class ItemsModule {}
```

Lưu ý HTTP:

- `@Body()`, `@Param()`, `@Query()` lấy dữ liệu đã qua pipe; query string luôn là string nên cần parse/coerce.
- `@Post()` mặc định trả 201; muốn 200 thì thêm `@HttpCode(HttpStatus.OK)`.
- Không tự `new` dependency trong controller/service — inject qua constructor để test thay thế được.

## 3. Module và `SharedModule`

Provider chỉ inject được ở module khác khi module sở hữu **export** nó và module kia **import** module đó (hoặc dùng `@Global()`).

```ts
const sharedServices = [PrismaService, HashingService, TokenService]

@Global()
@Module({ providers: sharedServices, exports: sharedServices })
export class SharedModule {}
```

- Lỗi `X is not a part of the [YModule] context` thường do quên khai báo `providers`, quên `exports` hoặc quên import module.
- `@Global()` chỉ giúp khỏi import lặp lại; nó **không tự export** provider. Import `SharedModule` một lần trong `AppModule`.
- Dùng chung một mảng provider cho cả `providers` và `exports` để tránh lệch.
- `@Global()` chỉ nên dành cho thứ dùng khắp nơi (như Prisma). Nhóm khác nên tách module riêng và import tường minh.
- Provider scope mặc định là singleton. `REQUEST`/`TRANSIENT` chỉ dùng khi thật cần vì dễ lan scope và giảm hiệu năng.

## 4. Bootstrap trong `main.ts`

```ts
async function bootstrap() {
  const app = await NestFactory.create<NestExpressApplication>(AppModule, { bufferLogs: true })
  app.useLogger(app.get(Logger))
  app.use(helmet())
  app.set('trust proxy', 'loopback')
  app.enableCors({ origin: envConfig.CORS_ORIGINS })

  await app.listen(envConfig.PORT)
}
void bootstrap()
```

- Thành phần không cần DI có thể đăng ký bằng `app.useGlobalPipes(...)`.
- Thành phần cần inject service (guard, interceptor, filter) nên đăng ký qua token `APP_GUARD`, `APP_INTERCEPTOR`, `APP_FILTER`, `APP_PIPE` trong module. `new XGuard()` truyền tay sẽ mất DI.
- `bufferLogs: true` giữ log bootstrap tới khi gọi `useLogger(...)`.

## 5. Lifecycle hook

| Hook                     | Chạy khi                  | Dùng để                                        |
| ------------------------ | ------------------------- | ---------------------------------------------- |
| `onModuleInit`           | Module khởi tạo xong      | Kết nối DB, khởi tạo tài nguyên                |
| `onApplicationBootstrap` | Toàn bộ app khởi tạo xong | Việc cần mọi module sẵn sàng                   |
| `onModuleDestroy`        | Trước khi đóng app        | Đóng kết nối, giải phóng tài nguyên            |
| `onApplicationShutdown`  | Khi nhận tín hiệu tắt     | Graceful shutdown; cần `enableShutdownHooks()` |

```ts
@Injectable()
export class PrismaService extends PrismaClient implements OnModuleInit, OnModuleDestroy {
  async onModuleInit() {
    await this.$connect()
  }

  async onModuleDestroy() {
    await this.$disconnect()
  }
}
```

## 6. Cấu trúc thư mục và quy ước

```text
src/
├── main.ts, app.module.ts
├── routes/<feature>/        # module, controller, service, repo, dto, error của feature
├── shared/                  # config, constants, decorators, filters, guards, pipes, repositories, services
└── sockets/                 # gateway realtime
```

- Một feature một thư mục; route không import chéo nhau.
- **Shared không import ngược từ feature.** Nếu shared cần dữ liệu của feature thì code chưa thuộc shared.
- Repository gọi ORM; service xử lý rule và điều phối; controller chỉ HTTP.
- Tên file theo vai trò: `*.controller.ts`, `*.service.ts`, `*.repo.ts`, `*.module.ts`, `*.dto.ts`, `*.error.ts`.
- Script vận hành (`seed`, đồng bộ permission) đặt ngoài `src` trong `scripts/`.

## 7. Validate biến môi trường

Đọc `process.env` rải rác rất dễ lỗi. Gom vào một file config, validate lúc khởi động để fail sớm:

```ts
const envSchema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  PORT: z.coerce.number().int().min(1).max(65535).default(8080),
  DATABASE_URL: z.string().url(),
})

const parsed = envSchema.safeParse(process.env)
if (!parsed.success) throw new Error('Invalid environment configuration')
export default parsed.data
```

- Load `.env` sớm trước khi parse; mọi nơi khác import object `envConfig` đã validate.
- Giá trị env luôn là string nên dùng `z.coerce.number()` cho số; không dùng `@IsBoolean()` trực tiếp vì `Boolean('false') === true`.
- `.env` nằm trong `.gitignore`; chỉ commit `.env.example`.

## 8. Cạm bẫy thường gặp

- Quên `exports` hoặc quên import `SharedModule` trong `AppModule`.
- Tạo vòng lặp import vì shared phụ thuộc feature hoặc hai feature import chéo nhau.
- `interface` không tồn tại lúc runtime nên không dùng làm DI token; dùng class hoặc `@Inject('TOKEN')`.
- `app.useGlobalGuards(new XGuard())` làm mất DI; dùng `APP_GUARD`.
- Quên `@HttpCode(200)` trên `@Post()` khi API cần trả 200.

## 9. Liên quan

- [Request lifecycle và các loại decorator](./concept-nestjs-request-lifecycle.md)
- [Validation và serialization với Zod](./pattern-nestjs-validation-and-serialization.md)
- [Prisma, repository và migrations](./pattern-nestjs-prisma-data-access.md)
