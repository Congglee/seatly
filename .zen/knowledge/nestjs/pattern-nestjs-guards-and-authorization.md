---
title: Guard, decorator xác thực và phân quyền trong NestJS
type: knowledge
status: active
updated: 2026-12-26
---

# Guard, decorator xác thực và phân quyền trong NestJS

> TL;DR: Route mặc định là private; chỉ route gắn `@IsPublic()` mới công khai. Một global `AuthenticationGuard` đọc metadata `@Auth()` để chọn guard con (Bearer, API key hoặc None), trả **401** khi thiếu/sai token và **403** khi thiếu quyền. Quyền theo role nên cache và xoá cache khi đổi; quyền theo tài nguyên (ownership/tenant) phải nằm trong `where` của query.

## 1. Xác thực và phân quyền

| Khái niệm          | Câu hỏi                                     | Lỗi trả về |
| ------------------ | ------------------------------------------- | ---------- |
| **Authentication** | Request có chứng minh được danh tính không? | 401        |
| **Authorization**  | Danh tính đó có được làm việc này không?    | 403        |

Cả hai nên nằm trong `CanActivate` guard; controller chỉ nhận user đã xác thực qua `@ActiveUser()`, không tự kiểm tra quyền.

## 2. Metadata `@Auth()` và `@IsPublic()`

```ts
export const AUTH_TYPE_KEY = 'authType'
export const AuthType = { Bearer: 'Bearer', None: 'None', APIKey: 'APIKey' } as const
export const ConditionGuard = { And: 'And', Or: 'Or' } as const

export const Auth = (authTypes: AuthTypeType[], options?: { condition: ConditionGuardType }) =>
  SetMetadata(AUTH_TYPE_KEY, {
    authTypes,
    options: options ?? { condition: ConditionGuard.And },
  })

export const IsPublic = () => Auth([AuthType.None])
```

- `AuthType` khai báo `as const` để giữ union literal.
- Gắn được ở class hoặc method; đọc bằng `reflector.getAllAndOverride(AUTH_TYPE_KEY, [context.getHandler(), context.getClass()])` để method thắng class.
- Không có metadata nghĩa là mặc định **Bearer** — thêm route công khai phải gắn `@IsPublic()`.

## 3. `AuthenticationGuard` toàn cục

`AuthenticationGuard` là guard duy nhất đăng ký `APP_GUARD`. Nó giữ một map từ loại xác thực sang guard con:

```ts
this.authTypeGuardMap = {
  [AuthType.Bearer]: this.accessTokenGuard,
  [AuthType.APIKey]: this.apiKeyGuard,
  [AuthType.None]: { canActivate: () => true },
}
```

Khi chạy, guard đọc metadata bằng `Reflector` (mặc định Bearer nếu không có), đổi `authTypes` sang danh sách guard con rồi chạy theo `And`/`Or`.

- Đăng ký `{ provide: APP_GUARD, useClass: AuthenticationGuard }` trong `SharedModule`.
- **AND**: guard trả `false` thì ném 401. Nếu guard ném `HttpException` (ví dụ 403), **rethrow nguyên vẹn** — đừng đổi thành 401.
- **OR**: thử lần lượt, chỉ cần một guard qua; giữ lỗi cuối cùng để ném nếu tất cả fail.
- Lỗi kinh điển: bọc `try/catch` rồi luôn ném `UnauthorizedException` sẽ biến 403 thành 401, khiến client tưởng chưa đăng nhập.

## 4. `AccessTokenGuard`: token và permission

Luồng xử lý:

1. Lấy Bearer token từ `request.headers.authorization`; thiếu → 401 `Error.MissingAccessToken`.
2. Verify bằng `TokenService.verifyAccessToken`; gắn payload vào `request[REQUEST_USER_KEY]`; lỗi verify → 401 `Error.InvalidAccessToken`.
3. Kiểm tra permission theo `roleId` trong token, dùng `path = request.route.path` (route pattern) và `method = request.method`.
4. Không có permission → 403 `ForbiddenException`.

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

### Cache permission

- Cache theo key ổn định `role:${roleId}` với TTL (ví dụ 1 giờ).
- Đổi mảng permission thành map để tra nhanh: `permissionMap: { [key: string]: Permission | undefined }`. Khai báo có `| undefined` để TypeScript bắt buộc kiểm tra key có tồn tại.
- **Xoá cache khi cập nhật/xoá role hoặc permission**, dùng đúng key lúc đọc (`role:${id}`); key lệch sẽ không báo lỗi nhưng cache cũ vẫn còn hiệu lực.
- Logic xoá đặt ở service; repository trả kèm danh sách role bị ảnh hưởng.
- Cache mặc định nằm trong RAM một tiến trình; multi-instance cần Redis store (xem [Queue, cron và cache](./pattern-nestjs-queues-cron-cache.md)).

## 5. API key guard

- Dùng cho webhook hoặc service-to-service; secret lấy từ `envConfig`, không hard-code.
- So header `x-api-key` (hoặc đúng format provider yêu cầu) và ném 401 nếu sai.
- Thêm `AuthType.APIKey` vào map rồi gắn `@Auth([AuthType.APIKey])`; webhook không bao giờ để public.
- Trên Swagger dùng `@ApiSecurity('<tên-scheme>')` khớp tên scheme trong `DocumentBuilder`.

## 6. Lấy user và role trong handler

- `@ActiveUser()` / `@ActiveUser('userId')` đọc user do guard gắn vào request.
- Không lấy `userId`, `roleId` hay actor từ body/query cho thao tác ghi — luôn lấy từ token đã verify.

## 7. Phân quyền theo tài nguyên

Guard chỉ kiểm tra role có quyền gọi route. Với tài nguyên thuộc user/tenant, kiểm tra thêm trong service/repository:

- **Đưa điều kiện sở hữu vào `where`**: `findFirst({ where: { id, userId, deletedAt: null } })`, `update({ where: { id, userId, deletedAt: null } })`. Cách này chặn IDOR khi đoán id.
- **Chống leo thang đặc quyền**: chỉ admin được tạo/gán/sửa/xoá admin; đọc role mục tiêu từ DB, không tin `roleId` client gửi; chặn tự xoá chính mình hoặc sửa role nền (`ADMIN`, `CLIENT`…).
- **RBAC hay permission-based**: RBAC gán quyền theo role, đơn giản; bảng permission theo `(path, method)` linh hoạt hơn nhưng cần đồng bộ khi thêm route. Seatly dùng RoleGuard cho các role chính và backend luôn kiểm tra ownership/tenant.
- Script đồng bộ permission (khi dùng bảng permission): bootstrap app, đọc Express router lấy cặp `path` + `method`, so với DB theo `${method}-${path}`, thêm thiếu/xoá dư và gán lại bằng `set` (không cộng dồn). Chạy lại mỗi khi thêm route/module.

## 8. Checklist

- [ ] Route mặc định private; endpoint công khai đều có `@IsPublic()` hoặc `@Auth(...)`.
- [ ] Thiếu/sai token trả 401; đủ danh tính nhưng thiếu quyền trả 403.
- [ ] Không bắt rồi đổi `HttpException` thành 401 trong guard.
- [ ] Query tài nguyên có điều kiện sở hữu/tenant và `deletedAt: null`.
- [ ] Cache permission có TTL và được xoá đúng key khi quyền đổi.
- [ ] Không tin `userId`/`roleId` từ body; không trả permission/hash ra response.

## 9. Liên quan

- [Request lifecycle và decorator](./concept-nestjs-request-lifecycle.md)
- [Authentication: JWT, refresh token, OAuth2, OTP và 2FA](./pattern-nestjs-authentication.md)
- [Queue, cron và cache](./pattern-nestjs-queues-cron-cache.md)
- [Prisma, repository và migrations](./pattern-nestjs-prisma-data-access.md)
