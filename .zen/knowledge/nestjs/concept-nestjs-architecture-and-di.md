---
title: Kiến trúc module, dependency injection và cấu trúc dự án NestJS
type: knowledge
status: active
updated: 2026-12-16
---

# Kiến trúc module, dependency injection và cấu trúc dự án NestJS

> TL;DR: NestJS tổ chức ứng dụng thành module, controller và provider chạy trên một DI container. Hiểu ba khối này cùng luật import/export của module là đủ để đọc và mở rộng codebase. Cấu trúc nên chia theo feature (`src/routes/<feature>/`) và gom phần dùng chung vào `src/shared/`, giữ chiều phụ thuộc một chiều từ feature xuống shared.

## 1. Tư duy từ Express sang NestJS

Express để lập trình viên tự nối middleware, router và truyền dependency bằng tay. NestJS giữ Express làm HTTP adapter mặc định nhưng thêm:

- **Decorator + metadata** (`reflect-metadata`) để khai báo route, module, tham số.
- **DI container** tự khởi tạo và tiêm dependency qua constructor.
- **Module** gom code thành từng đơn vị có ranh giới import/export rõ ràng.
- **Guard, interceptor, pipe, filter** cho các việc cắt ngang request.

Về hiệu năng thuần, Fastify nhỉnh hơn Express, còn Nest chậm hơn một chút do thêm lớp abstraction. Đổi lại, code có cấu trúc thống nhất và dễ test hơn. Nest cũng chạy được trên Fastify (`@nestjs/platform-fastify`), nhưng tài liệu và ví dụ của Nest nghiêng về Express; khi dự án đã chọn Express adapter thì giữ thống nhất để tránh lệch ở upload, middleware và test.

Nền tảng TypeScript cần nắm:

- `interface` bị xoá khi compile, không tồn tại runtime; `class` thì tồn tại và dùng làm token DI được. Parameter property `constructor(private readonly svc: Svc) {}` vừa khai báo field vừa nhận dependency.
- Decorator là function chạy lúc class được định nghĩa; muốn truyền tham số thì dùng decorator factory (`@Module({...})` trả về decorator).
- DI là constructor injection: giống truyền hàm callback ở higher-order function, nhưng container tự khởi tạo và quản lý vòng đời đối tượng.

## 2. Bootstrap trong `main.ts`

```ts
async function bootstrap() {
  const app = await NestFactory.create<NestExpressApplication>(AppModule, { bufferLogs: true })
  app.useLogger(app.get(Logger)) // nestjs-pino
  app.use(helmet())
  app.set('trust proxy', 'loopback')
  app.enableCors({ origin: true })

  const config = new DocumentBuilder().setTitle('API').setVersion('1.0').addBearerAuth().build()
  SwaggerModule.setup('docs', app, cleanupOpenApiDoc(SwaggerModule.createDocument(app, config)))
  await app.listen(envConfig.PORT)
}
void bootstrap()
```

- `NestFactory.create(AppModule)` khởi tạo app từ root module; port mặc định của Nest là 3000 nếu không truyền. `NestExpressApplication` là generic mở thêm API riêng của Express như `useStaticAssets`.
- Đăng ký global bằng `app.useGlobalPipes/Guards/Interceptors/Filters(...)` tiện cho đối tượng không cần DI. Khi thành phần cần inject service (guard, filter, interceptor), đăng ký bằng provider token `APP_PIPE`, `APP_GUARD`, `APP_INTERCEPTOR`, `APP_FILTER` trong module; `new XGuard()` truyền tay vào `useGlobalGuards` sẽ mất DI.
- `bufferLogs: true` giữ log bootstrap cho tới khi `app.useLogger(...)` được gọi; quên `useLogger` có thể mất log khởi động.

## 3. Ba khối cơ bản

```ts
@Controller('posts')
export class PostsController {
  constructor(private readonly postsService: PostsService) {}
  @Get(':id')
  getOne(@Param('id', ParseIntPipe) id: number) {
    return this.postsService.findOne(id)
  }
}
@Injectable()
export class PostsService {
  constructor(private readonly postsRepository: PostsRepository) {}
}
@Module({ controllers: [PostsController], providers: [PostsService, PostsRepository] })
export class PostsModule {}
```

- **Controller** nhận request, lấy dữ liệu từ DTO/decorator, gọi service và trả kết quả. Controller nên mỏng, không chứa truy vấn DB hay rule nghiệp vụ.
- **Provider** là mọi class được DI container quản lý: service, repository, guard, interceptor, factory. `@Injectable()` đánh dấu class có thể được inject; thiếu nó đôi khi vẫn chạy với DI mặc định nhưng nên khai báo đầy đủ.
- **Module** gom controller/provider; `imports` khai báo module phụ thuộc, `providers` khởi tạo provider, `exports` mở provider cho module khác dùng.
- Không tự `new` service trong controller hay service khác. Mọi dependency đi qua constructor để container quản lý và test thay thế được.

Một số decorator HTTP hay dùng:

| Decorator                                  | Vai trò                                                 |
| ------------------------------------------ | ------------------------------------------------------- |
| `@Body()`                                  | Lấy body đã được pipe kiểm tra                          |
| `@Param('id', ParseIntPipe)`               | Lấy param, `ParseIntPipe` tự ép số và trả 400 nếu sai   |
| `@Query()`                                 | Query string; luôn là string nên cần coerce hoặc parse  |
| `@HttpCode(HttpStatus.OK)`                 | `@Post()` mặc định 201, thêm decorator này khi muốn 200 |
| `@UseGuards(...)`, `@UseInterceptors(...)` | Gắn thành phần xử lý ở cấp class hoặc method            |

## 4. Module và SharedModule

Luật cơ bản:

- Provider chỉ inject được ở module khác nếu module sở hữu `exports` nó, và module kia `imports` module sở hữu (hoặc module sở hữu là `@Global()`).
- Lỗi `X is not a part of the [YModule] context` gần như luôn do quên provider trong `providers`, quên `exports`, hoặc quên import module.
- `@Global()` chỉ bỏ yêu cầu import lặp lại ở từng feature module; nó **không thay thế** `exports`. Phải import `SharedModule` một lần ở `AppModule`.

Mẫu `SharedModule` gom service nền:

```ts
const sharedServices = [PrismaService, HashingService, TokenService, SharedUserRepository]

@Global()
@Module({
  providers: sharedServices,
  exports: sharedServices,
})
export class SharedModule {}
```

Dùng chung một mảng cho cả `providers` và `exports` để tránh lệch. Các module phức tạp hơn có thể tách module riêng cho từng nhóm (database, auth, mail) thay vì một `SharedModule` khổng lồ; khi đó dùng `exports` và `imports` tường minh, chỉ đặt `@Global()` cho thứ thực sự dùng khắp nơi như Prisma.

Các dạng provider ngoài `useClass` (theo tài liệu chính thức NestJS, không nằm sâu trong bộ ghi chú học tập):

- `useValue` cho hằng số/config object, `useFactory` cho provider cần tính toán async, `useExisting` tạo alias. Token không phải class dùng `@Inject('TOKEN')` hoặc `Symbol('TOKEN')`; interface không dùng làm token runtime được.
- Provider scope mặc định là singleton (một instance cho cả app). `REQUEST` scope tạo instance mỗi request, `TRANSIENT` tạo instance mỗi lần inject; chỉ dùng khi thật cần vì scope lan xuống consumer và giảm hiệu năng.

## 5. Lifecycle hook

Nest gọi hook theo vòng đời module/ứng dụng:

| Hook                     | Khi nào chạy              | Dùng để                                            |
| ------------------------ | ------------------------- | -------------------------------------------------- |
| `onModuleInit`           | Module khởi tạo xong      | Kết nối DB, khởi tạo tài nguyên                    |
| `onApplicationBootstrap` | Toàn bộ app khởi tạo xong | Việc cần mọi module sẵn sàng                       |
| `onModuleDestroy`        | Trước khi đóng app        | Dọn kết nối, giải phóng tài nguyên                 |
| `onApplicationShutdown`  | Khi nhận tín hiệu tắt     | Graceful shutdown; cần `app.enableShutdownHooks()` |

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

Cấu trúc phổ biến cho API NestJS cỡ trung bình:

```text
src/
├── main.ts, app.module.ts, app.controller.ts
├── routes/<feature>/
│   └── <feature>.{module,controller,service,repo,dto,model,error}.ts
├── shared/
│   ├── config.ts, shared.module.ts
│   └── constants/ decorators/ dtos/ filters/ guards/ interceptors/ models/ pipes/ repositories/ services/ types/
└── sockets/
```

Quy ước nên giữ:

- **Một feature một thư mục**, module tự khai báo controller/service/repository của nó. Controller không import repository của feature khác.
- **Shared không import ngược từ feature.** Nếu shared cần dữ liệu đặc thù của feature thì code chưa thuộc shared.
- Repository là nơi duy nhất gọi ORM; service xử lý rule và điều phối; controller chỉ lo HTTP.
- Tên file theo vai trò (`*.controller.ts`, `*.service.ts`, `*.repo.ts`, `*.module.ts`, `*.dto.ts`, `*.model.ts`, `*.error.ts`); schema/type response dùng chung giữa nhiều endpoint đặt trong `shared/models`.
- Script vận hành (`seed`, đồng bộ permission) đặt ngoài `src` trong `scripts/`, chạy bằng `ts-node` với `tsconfig-paths/register`.

## 7. Validate cấu hình môi trường

Đừng đọc `process.env` rải rác. Gom vào một file config, validate lúc khởi động để fail fast:

```ts
import { z } from 'zod'

const configSchema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  PORT: z.coerce.number().int().min(1).max(65535).default(8080),
  DATABASE_URL: z.string().url(),
})
const parsed = configSchema.safeParse(process.env)
if (!parsed.success) {
  console.error(parsed.error)
  throw new Error('Invalid environment configuration')
}
export default parsed.data
```

- Load `.env` sớm ở đầu file config (`process.loadEnvFile()` hoặc `dotenv.config()`) trước khi parse. Prisma tự load `.env` nhưng chỉ khi Prisma Client được khởi tạo, nên đọc `process.env` trước thời điểm đó có thể ra `undefined`.
- Mọi giá trị env đều là string. Với Zod dùng `z.coerce.number()` cho số; với `class-validator` cần `enableImplicitConversion: true` và tránh `@IsBoolean()` trực tiếp vì `Boolean('false') === true`.
- Validate xong export một object `envConfig` đã type; mọi nơi import object này. Nếu dùng `@nestjs/config`, có thể truyền `validationSchema` (Joi/Zod) cho `ConfigModule.forRoot({ isGlobal: true })`; bản chất vẫn là validate lúc khởi động.
- `.env` phải nằm trong `.gitignore`; chỉ commit `.env.example`.

## 8. Nest CLI và script

- `nest new <project>` tạo dự án; `nest g module|controller|service|resource routes/<name>` sinh code theo thứ tự module → controller → service và tự thêm vào module cha. `--flat` bỏ thư mục con, `--no-spec` bỏ file test.
- Script thường dùng: `start:dev` (watch), `build`, `start:prod`, `lint`, `typecheck`, `test`, `test:e2e`, `format`. `nest-cli.json` cấu hình `sourceRoot`, `deleteOutDir`, asset copy khi build; không đặt path tuyệt đối vào config.

## 9. Pitfall thường gặp

- Quên `exports` trong module dùng chung hoặc quên import `SharedModule` trong `AppModule`; để service phụ thuộc controller hoặc shared phụ thuộc feature gây vòng lặp import.
- Tự `new` dependency rồi đưa vào `useGlobal*` làm mất DI và khó mock khi test; hoặc khai báo `interface` rồi cố dùng làm token inject thay vì class/`@Inject(token)`.
- Gọi `process.env` trực tiếp thay vì `envConfig` đã validate; dùng `@Post()` mà quên `@HttpCode` khi kỳ vọng 200.

## 10. Liên quan

- [Request lifecycle và các loại decorator](./concept-nestjs-request-lifecycle.md)
- [Validation và serialization trong NestJS với Zod](./pattern-nestjs-validation-and-serialization.md)
- [Tích hợp Prisma, repository và migrations](./pattern-nestjs-prisma-data-access.md)
