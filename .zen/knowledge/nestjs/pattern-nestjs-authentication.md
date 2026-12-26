---
title: Authentication trong NestJS: JWT, refresh token, OAuth2, OTP và 2FA
type: knowledge
status: active
updated: 2026-12-26
---

# Authentication trong NestJS: JWT, refresh token, OAuth2, OTP và 2FA

> TL;DR: Mẫu phổ biến là Access Token ngắn hạn (stateless) đi kèm Refresh Token dài hạn lưu database để có thể thu hồi. NestJS gom logic token vào một `TokenService`, lấy thông tin thiết bị bằng param decorator, lấy user hiện tại từ `request` bằng `@ActiveUser()`. OTP, OAuth2 và 2FA đều xây trên cùng các service và luồng token này.

## 1. Thiết kế token

| Thành phần  | Access Token                               | Refresh Token                            |
| ----------- | ------------------------------------------ | ---------------------------------------- |
| Thời hạn    | Ngắn (15 phút – 1 giờ)                     | Dài (7–30 ngày)                          |
| Lưu trữ     | Client giữ, server verify chữ ký           | Lưu database (hoặc hash), có thể thu hồi |
| Payload     | `userId`, `deviceId`, `roleId`, `roleName` | `userId`, `deviceId`                     |
| Kiểm tra DB | Không ở mọi request                        | Có, mỗi lần refresh kiểm tra còn tồn tại |

Nguyên tắc chính:

- **Không nhét danh sách permission vào token.** Payload phình to và khó thu hồi khi quyền thay đổi. Lưu `roleId` rồi tra quyền ở guard (có thể cache).
- Lưu `roleId`/`roleName` trong access token giúp giảm join, nhưng đổi role sẽ chưa phản ánh cho tới khi token hết hạn. Chọn theo yêu cầu nghiệp vụ.
- Nếu cần logout tức thời trên mọi request, kiểm tra `device.isActive` mỗi lần bằng một query. Đây là đánh đổi giữa độ trễ và khả năng thu hồi.
- Mỗi token nên có thêm `uuid` (hoặc `jti`) do JWT `iat` chỉ theo giây; ký hai token trong cùng một giây có thể ra token trùng nhau và đụng unique constraint khi lưu DB.

## 2. Các service nền trong SharedModule

```ts
@Injectable()
export class TokenService {
  constructor(private readonly jwtService: JwtService) {}

  signAccessToken(payload: AccessTokenPayloadCreate) {
    return this.jwtService.sign(
      { ...payload, uuid: uuidv4() },
      { secret: envConfig.ACCESS_TOKEN_SECRET, expiresIn: envConfig.ACCESS_TOKEN_EXPIRES_IN, algorithm: 'HS256' },
    )
  }

  verifyAccessToken(token: string): Promise<AccessTokenPayload> {
    return this.jwtService.verifyAsync(token, { secret: envConfig.ACCESS_TOKEN_SECRET })
  }
}
```

- `HashingService` bọc `bcrypt.hash` và `bcrypt.compare`; không lưu mật khẩu gốc. Trên Windows có thể dùng `bcryptjs` để tránh build native.
- Tách payload type thành `AccessTokenPayloadCreate` (dữ liệu truyền vào) và `AccessTokenPayload` (thêm `exp`, `iat`). Làm tương tự cho refresh token.
- `generateTokens` ký cặp token, verify refresh token vừa ký để lấy `exp`, tính `expiresAt = new Date(decoded.exp * 1000)` rồi lưu record refresh token. JWT `exp` tính bằng giây, JavaScript `Date` tính bằng mili giây.
- `JwtModule` cần được import trong module dùng `TokenService` (hoặc trong `SharedModule` toàn cục). Secrets và thời hạn nằm trong env, validate bằng Zod khi khởi động.

## 3. Login flow

Thứ tự xử lý nên cố định:

1. Tìm user theo email (lọc `deletedAt: null`), include role. Không tìm thấy trả lỗi gắn với field `email` (ví dụ 422 kèm `path: 'email'`).
2. So sánh mật khẩu bằng `HashingService.compare`. Sai trả lỗi gắn với field `password`.
3. Nếu user bật 2FA (`totpSecret` khác null), xác thực `totpCode` hoặc OTP email trước khi cấp token.
4. Tạo `Device` mới với `userId`, `userAgent`, `ip`. Các giá trị này lấy từ request qua decorator, không lấy từ body.
5. Sinh cặp token và lưu refresh token gắn `deviceId`.
6. Trả về access token, refresh token và thông tin user cần thiết. Không trả hash mật khẩu hay `totpSecret`.

Lấy `user-agent` và IP bằng param decorator:

```ts
export const UserAgent = createParamDecorator((_data: unknown, ctx: ExecutionContext): string => {
  const request = ctx.switchToHttp().getRequest()
  return request.headers['user-agent'] ?? ''
})
```

NestJS có sẵn `@Ip()` từ `@nestjs/common`; không cần tự viết thêm decorator IP. Khi chạy sau reverse proxy, cấu hình `trust proxy` và `X-Real-IP`/`X-Forwarded-For` để lấy đúng IP.

`@ActiveUser(field?)` đọc payload access token mà guard đã gắn vào request. Handler không nhận `userId` từ body hay param để tránh leo thang quyền.

## 4. Refresh token rotation và logout

Refresh flow:

1. Verify chữ ký và hạn của refresh token.
2. Tìm record refresh token trong DB (include `user.role` để có `roleId`/`roleName` trong một query). Không có record nghĩa là token đã bị dùng hoặc đã thu hồi.
3. Cập nhật `Device` với `ip`, `userAgent` mới; xoá refresh token cũ; sinh cặp token mới và lưu lại.
4. `Promise.all` chỉ chạy song song, không phải transaction. Cần nguyên tử thì bọc trong `prisma.$transaction`.

Logout:

- Verify refresh token, xoá record refresh token (Prisma trả bản ghi vừa xoá nên lấy được `deviceId` ngay), rồi đánh dấu `Device.isActive = false`.
- Bắt lỗi không tìm thấy token để trả 401/404 thay vì 500.
- Endpoint logout không gắn `@IsPublic()`, phải đi qua middleware/guard xác thực.

Trong mọi `try/catch`, nếu gặp `HttpException` do chính mình ném ra thì `throw error` lại trước khi đổi sang lỗi chung. Nếu không, lỗi 401/403 sẽ bị nuốt thành 500 hoặc lỗi sai mã.

## 5. OTP qua email

Hiện trạng Seatly (2026-12-26): PR #26 đã thêm `EmailService` trong `SharedModule` dùng Resend (`RESEND_API_KEY`, `MAIL_FROM`, lỗi `Error.MailNotConfigured`/`Error.MailSendFailed`) và template `OtpEmail` bằng React Email; **chưa** có bảng `VerificationCode`, endpoint gửi/xác thực OTP hay nối vào đăng nhập/quên mật khẩu/2FA. Luồng refresh staff đã được ổn định bằng singleflight/Web Lock ở client (`refresh-session.ts`, `http.ts`) và BFF trả header `x-seatly-auth-refresh` thay vì tự refresh. Phần dưới là pattern tham chiếu khi làm các luồng OTP/quên mật khẩu/2FA.

Mẫu OTP dùng chung cho đăng ký, quên mật khẩu và xác thực 2FA:

- Bảng `VerificationCode` gồm `email`, `code`, `type`, `expiresAt`; unique theo cặp `[email, type]` (không đưa `code` vào unique vì mỗi lần gửi lại mã sẽ sinh thêm record).
- `VerificationCodeType` liệt kê các mục đích như `REGISTER`, `FORGOT_PASSWORD`, `LOGIN`, `DISABLE_2FA`.
- ENV thời hạn nên theo format mà thư viện `ms` hiểu được (`5m`, `1h`): `expiresAt = addMilliseconds(new Date(), ms(envConfig.OTP_EXPIRES_IN))`.
- Sinh mã bằng `crypto.randomInt(100000, 1000000)` thay vì `Math.random`.
- Gửi lại mã dùng `upsert` theo `[email, type]`.
- Hàm dùng chung `validateVerificationCode({ email, code, type })`: không tìm thấy hoặc mã sai → `InvalidOTPException`; hết hạn → `OTPExpiredException`. Xoá bản ghi sau khi dùng.
- Endpoint gửi OTP chỉ trả `{ message }`, không trả mã trong response. Mã đi qua email.
- Service gửi email (Resend, SES, SMTP) nên đặt trong `SharedModule`; SDK email thường trả `{ data, error }` chứ không throw, nên kiểm tra `error` tường minh.

## 6. OAuth2 với Google

Luồng server-side cơ bản:

1. `GET /auth/google-link` (`@IsPublic()`) tạo URL bằng `googleapis`: `new google.auth.OAuth2(clientId, clientSecret, redirectUri)` và `generateAuthUrl({ scope, state, access_type: 'offline' })`.
2. Nhúng `{ userAgent, ip }` dạng base64 vào `state` để callback lấy lại thông tin thiết bị. Đây không phải chỗ để chứa secret.
3. Google redirect về `GET /auth/google/callback?code=...&state=...`. Route này cũng `@IsPublic()`, không dùng serializer.
4. Giải mã `state` (bọc `try/catch`), gọi `getToken(code)`, đặt credentials, gọi `oauth2.userinfo.get()` để lấy email.
5. Nếu user chưa tồn tại, tạo user mới với mật khẩu ngẫu nhiên đã hash (Google đã xác thực email nên không cần OTP).
6. Tạo `Device`, sinh cặp token và `res.redirect` về frontend kèm query `accessToken`/`refreshToken` hoặc `errorMessage`.
7. `code` chỉ dùng một lần; production phải đổi redirect URI khỏi localhost, publish OAuth consent screen và giới hạn CORS theo origin cụ thể.

## 7. 2FA bằng TOTP

- Dùng thư viện `otpauth`, gói `TOTP` gồm `issuer`, `label` (email), `algorithm: 'SHA1'`, `digits: 6`, `period: 30`, `secret`.
- `generateTOTPSecret()` trả `{ secret: totp.secret.base32, uri: totp.toString() }`; URI dùng để sinh QR cho ứng dụng Authenticator.
- `verifyTOTP({ email, secret, token })` gọi `totp.validate({ token, window: 1 })` và trả `delta !== null`. Lưu ý `delta === 0` là giá trị falsy: đừng viết `if (delta)`.
- **Luôn truyền secret đã lưu trong DB** khi verify. Nếu quên truyền secret, thư viện sinh secret mới nên mọi mã đều trả false.
- Endpoint setup dùng body rỗng (`z.object({}).strict()`), lấy `userId` từ `@ActiveUser('userId')`, chặn gọi setup lần hai nếu đã có `totpSecret`.
- Endpoint disable phải yêu cầu xác thực lại bằng mã TOTP hoặc OTP email (`DISABLE_2FA`), không chỉ tin người dùng đang đăng nhập, rồi set `totpSecret = null`.
- Login và disable dùng `superRefine` để yêu cầu có đúng một trong hai mã (`totpCode` hoặc email `code`), chặn trường hợp gửi cả hai hoặc không gửi mã nào.

## 8. Checklist an toàn

- [ ] Không lưu mật khẩu/refresh token dạng plaintext nếu có thể hash; không trả về DB field nhạy cảm.
- [ ] Không tin `userId`/`roleId` từ body; lấy từ token đã verify qua `@ActiveUser()`.
- [ ] Không nhét permission list vào access token.
- [ ] `state` OAuth2 và redirect URI được kiểm soát; production không dùng localhost.
- [ ] Verify thất bại trả 401, thiếu quyền trả 403; không biến tất cả thành 500.
- [ ] OTP có thời hạn, single-use và không trả mã ra response.
- [ ] Mọi secret (JWT, OAuth, email, S3) lấy từ env đã validate, không hard-code.

## 9. Liên quan

- [Guard, decorator xác thực và phân quyền](./pattern-nestjs-guards-and-authorization.md)
- [Validation và serialization trong NestJS với Zod](./pattern-nestjs-validation-and-serialization.md)
- [Exception filter, error module và logging](./pattern-nestjs-errors-and-logging.md)
