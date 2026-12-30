---
title: "Control plane của Owner: tài khoản, quota, audit và tài khoản nhận tiền"
type: knowledge
status: active
updated: 2026-12-30
last_verified: 2026-12-30
---

# Control plane của Owner: tài khoản, quota, audit và tài khoản nhận tiền

> TL;DR: Owner quản lý tài khoản nhân viên, xem hạn mức, xem lịch sử thay đổi và cấu hình tài khoản nhận tiền qua các API `@Roles(OWNER)`; backend là lớp kiểm quyền cuối cùng, UI chỉ ẩn/hiện theo role. Phần lớn thao tác ghi chạy dưới restaurant lock; các luồng tài khoản, bàn, món ghi audit trong cùng transaction, nhưng audit mới phủ một phần bề mặt và chưa có API sửa hạn mức.

Hành vi dưới đây là **[Observed]** từ code, schema và test. Phần suy ra từ code ghi **[Derived]**, chỗ chưa rõ ghi **[Unknown]**.

## 1. Bề mặt và luồng quyền

```mermaid
flowchart LR
  JWT["Access JWT (role trong payload)"] --> GUARD["AuthenticationGuard + RolesGuard"]
  GUARD --> ROUTE["Route Owner-only"]
  ROUTE --> LOCK["Restaurant lock FOR NO KEY UPDATE"]
  LOCK --> TX["Transaction: kiểm tra + ghi dữ liệu"]
  TX --> AUDIT["AuditService.record(tx) nếu route có audit"]
```

| Bề mặt | Backend | Quyền | UI / ghi chú |
| --- | --- | --- | --- |
| Tài khoản nhân viên | `GET/POST/PATCH /accounts`, không có `DELETE` | `OWNER` | `/manage/accounts` |
| Hạn mức | `GET /settings/limits`, không có `PUT/PATCH` | `OWNER` | Tab "Hạn mức" trong `/manage/settings` |
| Lịch sử thay đổi | `GET /audit-logs` | `OWNER` | Tab "Lịch sử" trong `/manage/settings`; không có page `/manage/audit-logs` riêng |
| Tài khoản nhận tiền | `GET/PUT /settings/payment-account` | `OWNER` | Tab "Nhận tiền" trong `/manage/settings` |
| Review và đối soát | `/payment-reviews`, `/reconciliation` | `OWNER` | Chi tiết ở [SePay reconciliation](./architecture-sepay-reconciliation.md) |
| Hồ sơ cá nhân | `PATCH /auth/me` | `OWNER`, `EMPLOYEE` (Kitchen 403) | Chỉ sửa `displayName` và `avatarUrl` |
| Upload ảnh | `POST /uploads/images` | `OWNER`, `EMPLOYEE` | Trả URL UploadThing |

- Employee/Kitchen gọi `/accounts` nhận 403; khác quán nhận 404 khi sửa. Danh sách và lịch sử chỉ trả dữ liệu quán của token [Observed].
- `/manage/settings` mở cho `OWNER` và `EMPLOYEE`; các tab `payment`, `limits`, `audit` chỉ render khi role là `OWNER` [Observed].
- `middleware.ts` chỉ kiểm tra cookie thô và redirect, không kiểm chữ ký token hay role. Server guard ở Next.js và `@Roles` ở NestJS mới chặn quyền [Observed]. Xem thêm [guard NestJS](../nestjs/pattern-nestjs-guards-and-authorization.md) và [middleware Next.js](../nextjs/pattern-nextjs-middleware-and-authorization.md).
- Tenant luôn lấy từ JWT/membership, không lấy `restaurantId` do client gửi [Observed]. Luồng token và BFF nằm ở [xác thực](./architecture-authentication.md) và [ranh giới web ↔ API](./architecture-web-api-boundary.md).

## 2. Tài khoản nhân viên: bất biến, đồng thời và lỗi

Chi tiết bảng `users` và `memberships` nằm ở [schema danh tính và tenant](./database/schema-identity-tenancy.md); quy tắc nghiệp vụ nền ở [quy tắc nghiệp vụ](../domain/rules-business-rules.md).

| Bất biến | Cơ chế | Lỗi |
| --- | --- | --- |
| Tối đa 1 `OWNER` `ACTIVE` mỗi quán | Service đếm trong transaction và partial unique index `memberships_one_active_owner` (`role = 'OWNER' AND status = 'ACTIVE'`) | 409 `Error.OwnerAlreadyExists` |
| Không tự đổi role/status của mình | So `existing.id === user.membershipId`; tự sửa profile hoặc password của chính mình vẫn được | 409 `Error.CannotModifyOwnAccess` |
| Không hạ quyền hoặc khoá `OWNER` active cuối cùng | Đếm `OWNER` active khác trong transaction | 409 `Error.LastOwnerRequired` |
| Email duy nhất toàn hệ thống | `users.email @unique`, bắt `P2002` | 409 `Error.EmailAlreadyExists` |
| Mỗi user chỉ thuộc 1 quán | `memberships.user_id @unique` | — |
| Staff active không vượt `maxStaff` | Kiểm dưới lock khi tạo hoặc kích hoạt `EMPLOYEE`/`KITCHEN` | 409 `Error.StaffLimitExceeded` |
| Không sửa tài khoản quán khác | Lọc theo `restaurantId` trong transaction | 404 `Error.AccountNotFound` |

- Password băm bằng `bcryptjs` salt 10 **trước khi vào lock**; schema bắt 6–100 ký tự [Observed].
- Khi Owner đổi password, role hoặc status của người khác (`!isSelf`), backend thu hồi toàn bộ refresh token của user đó trong cùng transaction. Tự đổi password không thu hồi token của chính mình [Observed].
- Access token mang `role`; guard chỉ đọc lại membership và trạng thái restaurant từ DB (không đọc lại role), nên role mới có hiệu lực sau tối đa 15 phút dù refresh token đã bị thu hồi [Derived]. Xem [xác thực](./architecture-authentication.md).
- Tạo `OWNER` hoặc đổi role được serialize bằng restaurant lock và unique index chốt cuối; chưa có e2e race riêng cho `OWNER` [Observed].
- DB vẫn cho phép 0 `OWNER` nếu sửa tay ngoài API [Derived]. Membership `INACTIVE` khi đăng nhập nhận 403 `Error.InactiveMembership` [Observed].

## 3. Quota

- `GET /settings/limits` chỉ đọc. Không có endpoint hay UI sửa hạn mức; giá trị lấy từ row `restaurant_limits`, thiếu row thì fallback `DEFAULT_RESTAURANT_LIMITS`: 30 bàn, 60 món, 8 staff [Observed].
- Mọi kiểm tra quota chạy dưới restaurant lock `FOR NO KEY UPDATE` khi tạo hoặc kích hoạt bàn, món, staff [Observed].

| Loại | Đếm | Không tính |
| --- | --- | --- |
| Bàn | `status != INACTIVE` | Bàn `INACTIVE` |
| Món | `status != HIDDEN` | Món `HIDDEN` |
| Nhân viên | `status = ACTIVE` và role `EMPLOYEE` hoặc `KITCHEN` | `OWNER` |

- Vượt quota trả 409 với body `{ code, message }` tiếng Việt: `Error.TableLimitExceeded`, `Error.MenuItemLimitExceeded`, `Error.StaffLimitExceeded` [Observed].
- Chỉ seed hoặc sửa DB mới đổi được hạn mức; không có API hạ quota thấp hơn mức đang dùng [Observed].

## 4. Audit append-only

- `audit_logs` lưu người làm (`actorMembershipId`, `actorRole`), đối tượng (`entityType`, `entityId`), `action`, `oldValues`/`newValues` dạng JSONB và `occurredAt`; FK `onDelete: Restrict`; index theo `(restaurantId, occurredAt)` và `(entityType, entityId, occurredAt)` [Observed]. Schema đầy đủ ở [schema dịch vụ, thanh toán và audit](./database/schema-service-payment-audit.md).
- `AuditService.record(tx, ...)` chỉ gọi `tx.auditLog.create`. Mọi call site truyền `tx` của mutation nên audit ghi nguyên tử cùng thay đổi [Observed].
- Không có update/delete audit trong `src` và không có trigger DB, nên append-only ở mức ứng dụng chứ chưa phải bất biến DB [Observed].
- `actorName` lấy động từ `displayName` hiện tại, không snapshot [Observed].
- `ROTATE_QR` có trong enum nhưng chưa dùng vì chưa có endpoint xoay QR [Observed].

| Nhóm | Có audit? | Ghi chú |
| --- | --- | --- |
| Nhân viên (`MEMBERSHIP`) | Có | Tạo/sửa/status; đổi password-only vẫn ghi `UPDATE` với `oldValues` trùng `newValues`; không chứa `passwordHash` |
| Bàn (`DINING_TABLE`) | Có | Tạo/sửa/status |
| Món và tuỳ chọn (`MENU_ITEM`, `MENU_OPTION`) | Có | Tạo/sửa/status; xoá tuỳ chọn ghi `UPDATE` với `newValues = null` |
| Tài khoản nhận tiền (`RESTAURANT_PAYMENT_ACCOUNT`) | Không | Enum và nhãn UI có, nhưng `CheckoutModule` không import `AuditModule` |
| Danh mục (`MENU_CATEGORY`) | Không | Enum có nhưng không có call site |
| Cấu hình quán (`RESTAURANT_SETTINGS`) | Không | Không có route cấu hình quán |
| Phiên, đơn, thanh toán, yêu cầu phục vụ, ca thu ngân, SePay | Không | Enum không có các loại này |
| Hồ sơ cá nhân (`PATCH /auth/me`) | Không | Không ghi audit |

- `GET /audit-logs` lọc `entityType`, `entityId`, `limit` (mặc định 50, tối đa 100), sort `occurredAt` giảm dần rồi `id` giảm dần; không có cursor/offset [Observed].
- UI tab "Lịch sử" chỉ lọc `MENU_ITEM`, `MENU_OPTION`, `DINING_TABLE`; chưa có bộ lọc `MEMBERSHIP` hay `RESTAURANT_PAYMENT_ACCOUNT` dù nhãn đã có trong `lib/utils/audit.ts` [Observed].
- Nhãn tiếng Việt nằm ở web, không có i18n dùng chung. BFF `/api/audit-logs` chỉ forward token, role check nằm ở backend [Observed].

## 5. Tài khoản nhận tiền và ảnh hưởng QR/SePay

- `GET/PUT /settings/payment-account` Owner-only. GET trả `{ account: null }` nếu chưa cấu hình; PUT upsert `bankBin`, `accountNumber`, `accountHolderName`, `isEnabled` và không trả secret, API key hay webhook secret [Observed].
- Validation strict: BIN 6 số, số tài khoản 6–19 số, tên chủ tài khoản 1–120 ký tự [Observed].
- PUT lấy restaurant lock và trả sớm nếu cấu hình không đổi. Khi cấu hình đổi, backend mới kiểm tra giao dịch chờ [Observed].
- Nếu đang có QR khách đã báo chuyển hoặc giao dịch SePay `WAITING_SERVICE`/`REVIEW` gắn với phiên/tab còn mở, backend trả 409 `Error.PaymentQrTransferPending` hoặc `Error.PaymentUnderReview`. Query chặn dựa trên phiên và tab `OPEN`, không xét `invalidatedAt` của QR [Observed].
- Khi cấu hình đổi và không vướng giao dịch chờ, backend vô hiệu toàn bộ QR còn hiệu lực của quán và emit realtime `payment.qr.changed` với `change: 'invalidated'` [Observed].
- Tạo QR khi tài khoản nhận tiền đang tắt hoặc chưa cấu hình trả 422 `Error.PaymentAccountUnavailable` [Observed].
- PUT không kiểm tra `bankBin`/gateway theo biến môi trường SePay [Observed]. Nếu lệch cấu hình, giao dịch vào `REVIEW` với lý do `ACCOUNT_CONFIG_MISMATCH` hoặc `ACCOUNT_MISMATCH` thay vì báo lỗi lúc lưu [Observed].
- Cập nhật tài khoản nhận tiền không ghi audit [Observed]. Chi tiết luồng QR ở [checkout và quyết toán](./architecture-checkout-and-settlement.md).

## 6. Hồ sơ, upload và tài khoản mẫu

- `PATCH /auth/me` chỉ nhận `displayName` (2–100 ký tự) và `avatarUrl` (`https`, hostname kết thúc `.ufs.sh` hoặc `.ufs.io`, tối đa 2048 ký tự). Route không đổi email/password và không ghi audit [Observed].
- `POST /uploads/images` kiểm magic bytes JPEG/PNG/WebP, không tin MIME client, giới hạn 4MB ở cả interceptor và service, trả URL UploadThing. Không có endpoint xoá ảnh; bucket dùng chung không phân tenant [Observed].
- Seed tạo 3 tài khoản mỗi quán (owner, employee, kitchen) với mật khẩu từ `SEED_STAFF_PASSWORD`. Tài khoản staff được lưu trong DB thật (tạo/đọc/sửa, không xoá), không còn giới hạn "sample data" như mô tả cũ trong tài liệu dự án [Observed].
- Chưa có invite email, xác minh email, reset mật khẩu qua email hay danh sách phiên/thiết bị. Chưa có luồng tự đổi mật khẩu riêng trong Cài đặt; Owner đổi qua `/manage/accounts`, Employee nhờ Owner. UI "Bảo mật" hướng dẫn đúng hai cách này [Observed].

## 7. Test và khoảng trống

| File test | Phạm vi chính |
| --- | --- |
| `guardrails.e2e-spec.ts` (limits, quota) | Role/default/đếm tenant, quota bàn/món/kích hoạt, race quota, lock order bàn + mở phiên |
| `guardrails.e2e-spec.ts` (audit, accounts) | Audit menu/option/table + role/tenant/limit; các luồng accounts (role, quota staff, `OWNER`/email trùng, deactivate/reactivate, cross-tenant 404, self guard, password rotation + thu hồi refresh token, audit `CREATE`/`UPDATE`/`STATUS_CHANGE`) |
| `checkout.e2e-spec.ts` | Quyền/validation payment account, vô hiệu QR + realtime, chặn khi có báo chuyển hoặc giao dịch SePay đang chờ, tài khoản tắt chặn tạo QR |
| `apps/web/tests/order-realtime-connection.test.mjs` | Chỉ kiểm tra kết nối realtime đơn hàng; không kiểm tra UI control plane |

Khoảng trống chính:

- Hạ quyền `OWNER` không thu hồi access token hiện tại, role cũ còn hiệu lực tối đa 15 phút [Derived].
- Tài khoản nhận tiền, danh mục và cấu hình quán chưa ghi audit; UI chưa lọc `MEMBERSHIP` [Observed].
- Yêu cầu tài khoản nhận tiền phải khớp BIN và gateway đã có trong tài liệu dự án (`AGENTS.md`); chưa rõ có bắt buộc validate ngay ở thời điểm `PUT /settings/payment-account` hay không [Unknown].
- Chưa có e2e cho race tạo `OWNER`/đổi role, nhánh `LastOwnerRequired`, việc Owner tự đổi mật khẩu không thu hồi token, phân trang audit (API không có cursor) hay lệch env SePay [Observed].
- Không xoá cứng tài khoản/bàn/món, không có luồng tự đổi mật khẩu riêng, không có API đổi hạn mức [Observed].

## Nguồn đối chiếu

- Accounts, limits, audit: `apps/api/src/routes/accounts/*`, `apps/api/src/routes/limits/*`, `apps/api/src/routes/audit/*`, `apps/api/src/shared/guards/access-token.guard.ts`
- Payment account và checkout: `apps/api/src/routes/checkout/{checkout.controller,checkout.service,checkout.repo,checkout.module}.ts`, `apps/api/src/shared/payment/settlement.ts`, `apps/api/src/shared/payment/sepay-config.ts`
- Auth, hồ sơ, upload: `apps/api/src/routes/auth/{auth.controller,auth.service}.ts`, `apps/api/src/routes/uploads/*`
- Schema, migration, seed: `apps/api/prisma/schema.prisma`, `apps/api/prisma/migrations/20261216000000_init/migration.sql`, `apps/api/prisma/seed.ts`
- Shared: `packages/shared/src/{accounts,auth,audit,checkout,limits}.ts`
- Web: `apps/web/src/middleware.ts`, `apps/web/src/app/manage/accounts/*`, `apps/web/src/app/manage/settings/*`, `apps/web/src/lib/utils/audit.ts`, `apps/web/src/app/api/audit-logs/route.ts`, `apps/web/src/app/api/settings/*/route.ts`
- Test: `apps/api/test/guardrails.e2e-spec.ts`, `apps/api/test/checkout.e2e-spec.ts`, `apps/web/tests/order-realtime-connection.test.mjs`
