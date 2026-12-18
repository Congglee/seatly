---
title: Guard, decorator xác thực và phân quyền trong NestJS
type: knowledge
status: active
updated: 2026-12-16
---

# Guard, decorator xác thực và phân quyền trong NestJS

> TL;DR: Dùng một global `AuthenticationGuard` đọc metadata từ `@Auth()`/`@IsPublic()` để chọn guard con (Bearer, API key hoặc None). Mặc định route là private; `@IsPublic()` mở route công khai tường minh. Sau khi xác thực token, guard kiểm tra permission theo `roleId` trong token, có cache và xoá cache khi quyền thay đổi. Phân quyền theo tài nguyên phải được đưa vào `where` của query.

## 1. Hai lớp bảo vệ

**Xác thực (authentication)** trả lời request có chứng minh được danh tính không; token thiếu hoặc hỏng trả 401. **Phân quyền (authorization)** trả lời danh tính đó có được làm hành động này trên tài nguyên này không; thiếu quyền trả 403. Cả hai nên nằm ở `CanActivate` guard, không nằm rải trong controller/service; controller chỉ nhận user đã xác thực qua `@ActiveUser()`.

## 2. Metadata `@Auth()` và `@IsPublic()`

```ts
export const AUTH_TYPE_KEY = 'authType'
export const AuthType = { Bearer: 'Bearer', None: 'None', APIKey: 'APIKey' } as const
export type AuthTypeType = (typeof AuthType)[keyof typeof AuthType]
export const ConditionGuard = { And: 'And', Or: 'Or' } as const
export type ConditionGuardType = (typeof ConditionGuard)[keyof typeof ConditionGuard]
export type AuthTypeDecoratorPayload = {
  authTypes: AuthTypeType[]
  options: { condition: ConditionGuardType }
}
export const Auth = (authTypes: AuthTypeType[], options?: { condition: ConditionGuardType }) => {
  return SetMetadata(AUTH_TYPE_KEY, {
    authTypes,
    options: options ?? { condition: ConditionGuard.And },
  })
}
export const IsPublic = () => Auth([AuthType.None])
```

- `AuthType` khai báo `as const` để `AuthTypeType` là union literal thay vì `string`.
- `@IsPublic()` trả về metadata `AuthType.None`; không tạo thêm cơ chế riêng.
- Có thể đặt decorator ở method hoặc class; guard đọc bằng `reflector.getAllAndOverride(AUTH_TYPE_KEY, [context.getHandler(), context.getClass()])` để method thắng class.

## 3. `AuthenticationGuard` toàn cục

`AuthenticationGuard` là guard duy nhất đăng ký `APP_GUARD`, nhiệm vụ là chọn guard con theo metadata:

```ts
@Injectable()
export class AuthenticationGuard implements CanActivate {
  private readonly authTypeGuardMap: Record<string, CanActivate>
  constructor(
    private readonly reflector: Reflector,
    private readonly accessTokenGuard: AccessTokenGuard,
    private readonly apiKeyGuard: ApiKeyGuard,
  ) {
    this.authTypeGuardMap = {
      [AuthType.Bearer]: this.accessTokenGuard,
      [AuthType.APIKey]: this.apiKeyGuard,
      [AuthType.None]: { canActivate: () => true },
    }
  }
  async canActivate(context: ExecutionContext): Promise<boolean> {
    const authTypeValue = this.getAuthTypeValue(context)
    const guards = authTypeValue.authTypes.map((type) => this.authTypeGuardMap[type])
    return authTypeValue.options.condition === ConditionGuard.And
      ? this.handleAndCondition(guards, context)
      : this.handleOrCondition(guards, context)
  }
  private getAuthTypeValue(context: ExecutionContext): AuthTypeDecoratorPayload {
    return (
      this.reflector.getAllAndOverride<AuthTypeDecoratorPayload | undefined>(AUTH_TYPE_KEY, [
        context.getHandler(),
        context.getClass(),
      ]) ?? { authTypes: [AuthType.Bearer], options: { condition: ConditionGuard.And } }
    )
  }
}
```

Quy tắc quan trọng:

- **Private-by-default**: không có metadata nghĩa là phải có Bearer token. Endpoint công khai phải gắn `@IsPublic()` tường minh.
- Nhánh AND: guard trả `false` thì ném `UnauthorizedException`; nếu guard ném `HttpException` (ví dụ `ForbiddenException` 403) thì phải **throw lại nguyên vẹn**, không đổi thành 401.
- Nhánh OR: thử lần lượt, chỉ cần một guard trả `true` là qua; lưu `lastError` và ném lại lỗi cuối cùng nếu tất cả fail. Lỗi kinh điển cần tránh: bọc `try/catch` rồi `throw new UnauthorizedException()` cho mọi lỗi sẽ biến 403 thành 401, client tưởng chưa đăng nhập trong khi thực ra thiếu quyền.
- Đăng ký trong `SharedModule` (hoặc module chung):

```ts
providers: [AccessTokenGuard, ApiKeyGuard, { provide: APP_GUARD, useClass: AuthenticationGuard }]
```

## 4. `AccessTokenGuard`: verify token và permission

```ts
async canActivate(context: ExecutionContext): Promise<boolean> {
  const request = context.switchToHttp().getRequest()
  const decoded = await this.extractAndValidateToken(request)
  await this.validateUserPermission(decoded, request)
  return true
}
```

Các bước:

1. Lấy token từ `request.headers.authorization?.split(' ')[1]`; thiếu thì ném 401 `Error.MissingAccessToken`.
2. Verify bằng `TokenService.verifyAccessToken`; gắn payload vào `request[REQUEST_USER_KEY]`; lỗi verify ném 401 `Error.InvalidAccessToken`.
3. Kiểm tra permission theo `roleId` trong payload:
   - `path = request.route.path` là **route pattern** (`/roles/:roleId`), không phải URL thật và không gồm query; cách này phụ thuộc Express adapter.
   - `method = request.method` (Express trả uppercase).
   - Query role kèm permission đúng `path`/`method` ngay trong `where` của `include` để DB chỉ trả 0 hoặc 1 permission:

```ts
const role = await this.prismaService.role
  .findUniqueOrThrow({
    where: { id: roleId, deletedAt: null },
    include: { permissions: { where: { deletedAt: null, path, method } } },
  })
  .catch(() => {
    throw new ForbiddenException()
  })
if (role.permissions.length === 0) throw new ForbiddenException()
```

- Nếu query toàn bộ permission rồi lọc trong code, dùng `.some((p) => p.path === path && p.method === method)`.
- Thiếu token/token sai → 401. Token hợp lệ nhưng không có permission → 403.

### Cache permission

Mỗi request authenticated query role + permission tốn khoảng 20–50ms. Cache kết quả theo key `role:${roleId}` với TTL (ví dụ 1 giờ) bằng `@nestjs/cache-manager`:

```ts
let cached = await this.cacheManager.get<CachedRole>(`role:${roleId}`)
if (!cached) {
  const role = await this.findRoleWithPermissions(roleId, path, method)
  const permissionMap = keyBy(role.permissions, (p) => `${p.path}:${p.method}`)
  cached = { role, permissionMap }
  await this.cacheManager.set(`role:${roleId}`, cached, 1000 * 60 * 60)
}
```

- `keyBy` đổi mảng permission thành map tra O(1). Khai báo `permissionMap: { [key: string]: Permission | undefined }` để TypeScript bắt buộc kiểm tra `if (!canAccess)`; nếu khai báo `Record<string, Permission>` thì TS tưởng key nào cũng có giá trị và route không có quyền có thể lọt.
- **Xoá cache khi cập nhật/xoá role hoặc permission**, nếu không quyền cũ còn hiệu lực tới hết TTL. Key xoá phải khớp key đọc (`role:${id}`); key lệch không báo lỗi nhưng cache cũ vẫn còn.
- Logic xoá cache đặt ở service (điều phối). Repository trả kèm các role bị ảnh hưởng (`include: { roles: true }` với kiểu `{ id: string }[]`), rồi service gọi `Promise.all(roles.map((r) => cacheManager.del(`role:${r.id}`)))`.
- Cache mặc định nằm trong RAM của một tiến trình; muốn chia sẻ giữa nhiều instance hoặc giữ sau restart thì cấu hình Redis store (xem [Queue, cron và cache](./pattern-nestjs-queues-cron-cache.md)).

## 5. API key guard

Dùng cho webhook hoặc gọi service-to-service:

```ts
@Injectable()
export class ApiKeyGuard implements CanActivate {
  canActivate(context: ExecutionContext): boolean {
    const request = context.switchToHttp().getRequest()
    if (request.headers['x-api-key'] !== envConfig.API_KEY) throw new UnauthorizedException('Error.InvalidApiKey')
    return true
  }
}
```

- Secret lấy từ `envConfig` đã validate, không đọc `process.env` trực tiếp và không hard-code.
- Đăng ký vào `authTypeGuardMap`, thêm giá trị `AuthType`, rồi áp dụng `@Auth([AuthType.APIKey])`. Endpoint webhook không bao giờ để public.
- Một số provider gửi `Authorization: <key>` không có chữ `Bearer`; nếu vậy tách theo đúng format của provider và ghi rõ trong comment hoặc constant.
- Trên Swagger, dùng `@ApiSecurity('<scheme-name>')` khớp tên scheme trong `DocumentBuilder`, không phải tên header.

## 6. Lấy user và role trong handler

- `@ActiveUser()` đọc `request[REQUEST_USER_KEY]` do `AccessTokenGuard` gắn; có thể truyền field như `@ActiveUser('userId')` để lấy đúng trường. `@ActiveRolePermissions()` đọc role (kèm permissions) từ `request[REQUEST_ROLE_PERMISSIONS]` nếu guard lưu lại.
- Không bao giờ lấy `userId`, `roleId` hay actor từ body/query cho thao tác ghi; luôn lấy từ token.

## 7. Phân quyền theo tài nguyên (ownership) và leo thang đặc quyền

Guard theo permission chỉ trả lời "role này có quyền gọi route không". Với tài nguyên thuộc từng user/tenant, cần thêm lớp kiểm tra trong service/repository:

- **Đưa điều kiện sở hữu vào `where`** thay vì đọc rồi mới kiểm tra: `findFirst({ where: { id, userId, deletedAt: null } })`, `update({ where: { id, userId, deletedAt: null } })`, `deleteMany({ where: { id: { in: ids }, userId } })`. Cách này chặn IDOR khi đoán id và giảm một bước kiểm tra thủ công.
- **Kiểm tra leo thang đặc quyền**: chỉ role admin được tạo/gán/sửa/xoá user admin; đọc `roleId` mục tiêu từ DB theo id user, không tin `roleId` client gửi; chặn tự sửa/xoá chính mình qua API quản trị (tự sửa profile có API riêng).
- **Role nền không được xoá/sửa**: ví dụ chặn xoá `ADMIN`/`CLIENT`/`SELLER` và chặn cập nhật `ADMIN`, ném `ForbiddenException`. Với API tách theo audience (public/client vs manage/admin), dùng hai controller/service trên cùng repository; service public ép cứng bộ lọc `isPublic: true` thay vì lấy từ query client.
- Sau khi refactor, quét lại toàn bộ truy vấn user để thêm `deletedAt: null` và `updatedById` khi ghi; chạy typecheck/build để bắt call site còn sót.

## 8. Script đồng bộ permission từ route

Kỹ thuật tham khảo khi dự án dùng bảng permission theo cặp `(path, method)`:

1. Bootstrap `NestFactory.create(AppModule)`, mở một port tạm hoặc build app rồi lấy Express router qua `app.getHttpAdapter().getInstance()` (router là API nội bộ Express, chỉ dùng cho script nội bộ, không dùng ở runtime). Duyệt các layer route để lấy cặp `path` + `method`.
2. So với permission trong DB theo khóa `${method}-${path}`: thêm route còn thiếu bằng `createMany({ data, skipDuplicates: true })`, xoá permission không còn route bằng `deleteMany({ where: { id: { in: ids } } })`.
3. Gán lại bằng `permissions: { set: permissionIds }` để đồng bộ toàn bộ, không cộng dồn; lọc `deletedAt: null`. Chạy script mỗi khi thêm route/module; module mới phải được import vào `AppModule` thì route mới được quét.

## 9. Checklist

- [ ] Route mặc định private; mọi endpoint public đều có `@IsPublic()`.
- [ ] Thiếu/sai token trả 401; đủ danh tính nhưng thiếu quyền trả 403.
- [ ] Guard không bắt và đổi `HttpException` thành 401.
- [ ] Permission của tài nguyên được lọc trong `where`, có `deletedAt: null` nếu dùng soft delete; cache permission có TTL và xoá đúng key ở mọi nhánh update/delete.
- [ ] Không tin `userId`/`roleId` từ body; không trả permission/role hash ra response.

## 10. Liên quan

- [Request lifecycle và các loại decorator](./concept-nestjs-request-lifecycle.md)
- [Authentication: JWT, refresh token, OAuth2, OTP và 2FA](./pattern-nestjs-authentication.md)
- [Queue, cron job và cache](./pattern-nestjs-queues-cron-cache.md)
- [Tích hợp Prisma, repository và migrations](./pattern-nestjs-prisma-data-access.md)
