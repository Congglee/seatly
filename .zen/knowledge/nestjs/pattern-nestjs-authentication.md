---
title: Authentication trong NestJS: JWT, refresh token, OAuth2, OTP và 2FA
type: knowledge
status: active
updated: 2026-12-26
---

# Authentication trong NestJS: JWT, refresh token, OAuth2, OTP và 2FA

> TL;DR: Access token JWT ngắn hạn (stateless) đi kèm refresh token dài hạn lưu DB để có thể thu hồi và xoay vòng. `TokenService` gom việc ký/verify token, `HashingService` băm mật khẩu, `@ActiveUser()` lấy user đã xác thực từ request. OTP email, Google OAuth2 và 2FA TOTP đều nối vào cùng luồng token này.

## 1. Thiết kế token

| Thành phần  | Access token                               | Refresh token                    |
| ----------- | ------------------------------------------ | -------------------------------- |
| Thời hạn    | Ngắn (15 phút – 1 giờ)                     | Dài (7–30 ngày)                  |
| Lưu trữ     | Client giữ; server verify chữ ký           | Lưu DB (nên băm), có thể thu hồi |
| Payload     | `userId`, `deviceId`, `roleId`, `roleName` | `userId`, `deviceId`             |
| Kiểm tra DB | Không ở mọi request                        | Có, mỗi lần refresh              |

- **Không nhét danh sách permission vào token.** Payload phình và khó thu hồi khi quyền đổi; chỉ lưu `roleId` rồi tra quyền ở guard.
- `roleId`/`roleName` trong access token giúp tránh join nhưng đổi role sẽ chưa có hiệu lực tới khi token hết hạn. Muốn thu hồi tức thì phải kiểm tra trạng thái device/DB ở mỗi request — đánh đổi độ trễ.
- Thêm `uuid` hoặc `jti` vào payload: JWT `iat` chỉ tính theo giây, ký hai token trong cùng giây có thể trùng nhau và đụng unique constraint.

## 2. Service nền và login flow

- `TokenService` dùng `JwtService` với secret/expiry lấy từ `envConfig`; tách type `AccessTokenPayloadCreate` (input) và `AccessTokenPayload` (đã có `exp`/`iat`). Verify xong mới tin payload.
- `HashingService` bọc `bcrypt.hash`/`bcrypt.compare`; không lưu mật khẩu gốc. Không trả hash hay `totpSecret` trong response.
- `JwtModule` phải được import ở module dùng `TokenService` (hoặc export từ module chung).
- JWT `exp` tính bằng **giây**; `Date`/cookie tính bằng **mili giây** → `new Date(exp * 1000)`.

Thứ tự login nên cố định:

1. Tìm user theo email (lọc `deletedAt: null`), include role; không thấy trả lỗi gắn field `email`.
2. So mật khẩu; sai trả lỗi gắn field `password`.
3. Nếu user bật 2FA (`totpSecret` khác null), xác thực `totpCode` hoặc OTP email trước.
4. Tạo `Device` với `userId`, `userAgent`, `ip` lấy từ request (`@UserAgent()`, `@Ip()`), không lấy từ body.
5. Sinh cặp token và lưu refresh token gắn `deviceId`.
6. Trả token và thông tin user cần thiết cho client.

- Lưu ý reverse proxy: cấu hình `trust proxy` đúng để lấy IP thật.
- `@ActiveUser(field?)` đọc payload do guard gắn vào request; handler không nhận `userId` từ body/query.

## 3. Refresh token rotation và logout

Refresh flow:

1. Verify chữ ký và hạn của refresh token.
2. Tìm record trong DB; không có nghĩa token đã bị dùng hoặc đã thu hồi.
3. Cập nhật `Device` (IP/user-agent mới), xoá refresh token cũ, sinh cặp token mới và lưu lại.
4. Cần nguyên tử thì bọc trong `prisma.$transaction`; đừng chỉ dùng `Promise.all`.

Logout:

- Verify refresh token, xoá record tương ứng, lấy `deviceId` rồi đánh dấu `Device.isActive = false`.
- Bắt lỗi không tìm thấy token để trả 401/404 thay vì 500.
- Endpoint logout không gắn `@IsPublic()`; phải đi qua guard xác thực.
- Trong mọi `try/catch`, gặp `HttpException` thì `throw error` lại trước khi đổi sang lỗi chung, tránh nuốt 401/403 thành 500.

## 4. OTP qua email

Hiện trạng Seatly (2026-12-26): `EmailService` (Resend) trong `SharedModule` và template `OtpEmail` (React Email) đã có; **chưa** có bảng `VerificationCode`, endpoint gửi/xác thực OTP hay nối vào đăng nhập/quên mật khẩu/2FA. Phần dưới là pattern tham chiếu khi làm các luồng đó.

- Bảng `VerificationCode`: `email`, `code`, `type`, `expiresAt`; unique theo `[email, type]` (không đưa `code` vào unique vì gửi lại sẽ thêm record).
- Sinh mã bằng `crypto.randomInt(100000, 1000000)`, không dùng `Math.random`.
- Hạn dùng: env dạng `5m`/`1h`, tính `expiresAt` bằng `ms(...)`; gửi lại dùng `upsert`.
- Hàm dùng chung `validateVerificationCode({ email, code, type })`: không thấy/sai mã → `InvalidOTPException`; hết hạn → `OTPExpiredException`; dùng xong thì xoá record.
- Endpoint gửi OTP chỉ trả `{ message }`, không trả mã trong response.
- Service gửi email đặt trong `SharedModule`; SDK email thường trả `{ data, error }` chứ không throw, nên kiểm tra `error` tường minh.

## 5. Google OAuth2 và 2FA TOTP

Google OAuth2 (server-side):

1. Route `@IsPublic()` tạo URL bằng `googleapis` (`OAuth2.generateAuthUrl({ scope, state, access_type: 'offline' })`).
2. Có thể nhúng `{ userAgent, ip }` dạng base64 vào `state`; không đặt secret trong `state`.
3. Callback `@IsPublic()` nhận `code`, giải mã `state` trong `try/catch`, gọi `getToken(code)` rồi lấy email từ `oauth2.userinfo.get()`.
4. Nếu user chưa tồn tại, tạo user mới (email đã được Google xác thực); tạo `Device`, sinh cặp token.
5. Production phải đổi redirect URI khỏi localhost, publish OAuth consent screen và giới hạn CORS theo origin cụ thể.

- Tránh đặt token dài hạn trên query URL; nếu triển khai thật, dùng cookie `HttpOnly` hoặc mã dùng một lần ngắn hạn.
- `state` nên được kiểm tra để chống CSRF.

2FA bằng TOTP:

- Dùng `otpauth`; `generateTOTPSecret()` trả `{ secret, uri }` (URI dùng sinh QR).
- Verify bằng `totp.validate({ token, window: 1 })` và kiểm tra `delta !== null` — nhớ `delta === 0` là giá trị falsy.
- **Luôn truyền secret đã lưu trong DB** khi verify; quên truyền sẽ sinh secret mới và mọi mã đều sai.
- Setup chỉ chạy một lần nếu user chưa có `totpSecret`; disable phải xác thực lại bằng TOTP hoặc OTP email.
- Rule login/disable chỉ cho phép đúng một trong hai mã (TOTP hoặc OTP email), dùng `superRefine` để chặn gửi cả hai hoặc không gửi mã nào.

## 6. Checklist an toàn

- [ ] Không lưu mật khẩu/refresh token plaintext; không trả field nhạy cảm.
- [ ] Không tin `userId`/`roleId` từ body; lấy từ token đã verify.
- [ ] Không nhét permission list vào access token.
- [ ] Verify thất bại trả 401; thiếu quyền trả 403; không biến thành 500.
- [ ] OTP có hạn, dùng một lần, không trả mã ra response.
- [ ] Secret lấy từ env đã validate; redirect URI/state OAuth được kiểm soát.

## 7. Liên quan

- [Guard và phân quyền](./pattern-nestjs-guards-and-authorization.md)
- [Validation và serialization](./pattern-nestjs-validation-and-serialization.md)
- [Exception và logging](./pattern-nestjs-errors-and-logging.md)
