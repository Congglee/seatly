---
id: menu-tables-qr
title: 'M2 — Thực đơn, bàn, QR'
status: done
created: 2026-12-18
updated: 2026-12-20
blockers: []
risk: high
---

# M2 — Thực đơn, bàn, QR

## Goal

Hoàn tất M2 theo [roadmap](../../../knowledge/product/roadmap-implementation.md): quản lý danh mục/món/tuỳ chọn, bàn và QR tĩnh, mở/join phiên theo QR hoặc staff, guest menu; đạt điều kiện thoát “Quét QR mở đúng phiên và đúng menu” và xác minh `403/404` chéo tenant trên resource nghiệp vụ đầu tiên (tiếp nối M1).

## Scope

In scope:

- Backend CRUD danh mục, món, tuỳ chọn phẳng; giá VND, `prep_minutes`, mô tả, `image_url`, trạng thái `ACTIVE`/`SOLD_OUT`/`HIDDEN`; không xoá cứng món.
- Backend CRUD bàn, sức chứa, `ACTIVE`/`INACTIVE`, QR token tĩnh ≥128 bit; không xoá cứng; chỉ Owner ngưng bàn.
- Mở/join phiên bằng QR token (khách) hoặc Owner/Employee mở phiên; tối đa một phiên `OPEN` mỗi bàn; tên hiển thị tuỳ chọn mặc định theo tên bàn; cảnh báo phiên dài theo `session_warning_minutes`.
- Guest menu theo phiên: danh mục, món `ACTIVE`/`SOLD_OUT` (ẩn `HIDDEN`), tuỳ chọn đang hoạt động.
- Frontend `apps/web`: nối `/manage/dishes`, `/manage/tables`, luồng QR `/t/[token]`, `/guest/menu` với API thật qua BFF; hiển thị QR xem trước/in.
- Kiểm thử HTTP e2e: QR đúng bàn, một phiên mở mỗi bàn, `SOLD_OUT` không đặt được, role/tenant `403/404`.
- Cập nhật trạng thái `.zen` khi hoàn tất.

Out of scope:

- Order/batch, kitchen, realtime, service request, payment, đóng phiên, báo cáo (M3–M4).
- Upload ảnh lên storage riêng: dùng `image_url` dạng URL, không tích hợp Uploadthing ở M2.
- `menu_categories.sort_order`/`is_active`, chuyển bàn, gộp bàn, QR rotation.
- Audit/quota ghi nhận ở M2 (để M4); giữ cấu trúc để nối tiếp.

## Status

- Done: Backend M2 (`apps/api/src/routes/menu|tables|sessions`, shared schema `packages/shared/src/menu|tables|sessions.ts`), BFF + UI M2 (`apps/web/src/app/api/menu|tables|sessions|guest`, `/manage/dishes`, `/manage/tables`, `/t/[token]`, `/guest/menu`), test HTTP e2e `apps/api/test/menu-tables.e2e-spec.ts`, kiểm chứng UI live bằng Chrome DevTools MCP.
- Review follow-up (2026-12-18): Đã xử lý `F-001`/`F-002`/`M-001` trong PR #22 bằng transaction/lock và điều kiện trạng thái; các follow-up `F-003`/`F-004`/`F-005` ghi tại report review PR #22.
- In progress: Không.
- Pending: Không trong phạm vi M2; order chặn `SOLD_OUT` chính thức thuộc M3; chuyển bàn (P) và audit/quota thuộc M4.
- Not run (tại thời điểm đóng task 2026-12-18): CI chưa chạy e2e; chưa commit/push/PR; chưa kiểm thử upload ảnh (ngoài phạm vi). Cập nhật 2026-12-20: PR #22 đã merge vào `dev` tại `2563b86` (2026-12-18); upload ảnh món được triển khai sau đó ở PR #24 (UploadThing), CI vẫn chưa chạy e2e.

## Decisions

- Xoá danh mục: cho xoá danh mục rỗng; chặn xoá (409) nếu còn món; không thêm `sort_order`/`is_active` ở M2.
- Không thêm unique DB mới cho tên danh mục/món/tuỳ chọn/bàn; riêng bàn đã có partial unique `dining_tables_active_name` trong migration M0 nên map lỗi trùng tên bàn active thành 409.
- Guest context: `qr_token` nằm trong URL `/t/[token]` để mở/join phiên; BFF giữ cookie `HttpOnly` same-origin trỏ tới phiên hiện tại (con trỏ phiên, không phải định danh thiết bị theo `D-024`); người vào sau không đặt tên phiên.
- Base URL cho link QR dùng biến công khai `NEXT_PUBLIC_APP_URL` (fallback localhost khi thiếu); QR sinh local bằng package `qrcode` đã có trong `apps/web`.
- `SOLD_OUT` vẫn hiển thị trong guest menu nhưng không cho đặt; quy tắc chặn đặt hàng chính thức sẽ enforce ở API order M3 (M2 đánh dấu `isOrderable: false`).
- Audit/quota để M4; không ghi `audit_logs` ở M2.
- Mọi endpoint staff lấy `restaurantId`/`membershipId` từ access token, không tin client; resource chéo tenant trả 404.
- `payment_reference` sinh theo format `^SL[0-9A-F]{12}$` khi mở phiên; `opened_by_type` là `GUEST`/`OWNER`/`EMPLOYEE` kèm `opened_by_membership_id` theo CHECK sẵn có.

## Risks and recovery

- Risk: E2E dùng Neon `seatly_db` thật; fixture bẩn ảnh hưởng seed/demo.
  - Mitigation: fixture random, cleanup sau mỗi suite; không xoá dữ liệu seed.
  - Recovery: đã dọn fixture UI và session thử trên bàn seed sau kiểm chứng.
- Risk: Upload ảnh URL ngoài domain chưa có trong `next.config.ts`.
  - Mitigation: dùng CSS background image cho preview/guest menu, không phụ thuộc `remotePatterns`.
- Risk: Ảnh hưởng hiệu năng/trải nghiệm nếu phiên dài hoặc nhiều món.
  - Mitigation: chưa tối ưu sâu; realtime/ETA thuộc M3, polish thuộc M5.

## Artifact index

| File                                                                                     | Type      | Date       | Notes                                   |
| ---------------------------------------------------------------------------------------- | --------- | ---------- | --------------------------------------- |
| [roadmap-implementation.md](../../../knowledge/product/roadmap-implementation.md)        | knowledge | 2026-12-18 | Trạng thái milestone M2                 |
| [reference-feature-catalog.md](../../../knowledge/product/reference-feature-catalog.md)  | knowledge | 2026-12-18 | Phạm vi và mức ưu tiên M2               |
| [reference-frontend-pages.md](../../../knowledge/product/reference-frontend-pages.md)    | knowledge | 2026-12-18 | Page inventory và khoảng trống frontend |
| [schema-menu.md](../../../knowledge/architecture/database/schema-menu.md)                | knowledge | 2026-12-18 | Schema thực đơn/bàn                     |
| [schema-sessions.md](../../../knowledge/architecture/database/schema-sessions.md)        | knowledge | 2026-12-18 | Schema phiên phục vụ                    |
| [report-review-pr22-followups-2026-12-18.md](report-review-pr22-followups-2026-12-18.md) | report    | 2026-12-18 | Review PR #22: fix và follow-up còn lại |

## Validation and proof

| Claim                          | Proof                                                                                       | Observed result                                                                                                                                                                                                                                                                                                       |
| ------------------------------ | ------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Lint/typecheck sạch            | `pnpm --filter @seatly/api lint                                                             | typecheck`, `pnpm --filter @seatly/web lint                                                                                                                                                                                                                                                                           | typecheck`, Prettier check | Pass (2026-12-18) |
| Unit test pass                 | `pnpm --filter @seatly/api test`                                                            | 1/1 pass (2026-12-18)                                                                                                                                                                                                                                                                                                 |
| E2E toàn bộ pass               | `pnpm --filter @seatly/api test:e2e`                                                        | 4 suite, 21/21 pass (2026-12-18); suite mới `menu-tables.e2e-spec.ts` 8/8: CRUD + option, role/hidden, bàn/QR/tên trùng, QR mở/join đúng bàn + concurrent một phiên mở, staff mở/đổi tên + chặn ngưng bàn có phiên, guest menu ẩn `HIDDEN`/hiện `SOLD_OUT`/tùy chọn active, cảnh báo phiên dài, chéo tenant 404       |
| Web production build pass      | `pnpm --filter @seatly/web build`                                                           | Pass Next.js 15.5.29, 27 static pages, route BFF M2 có mặt (2026-12-18)                                                                                                                                                                                                                                               |
| UI live pass (Chrome DevTools) | Browser thật, isolated context cho Owner fixture và guest; kiểm tra qua Chrome DevTools MCP | Pass: tạo/đổi tên danh mục; tạo món + thêm/đổi tên tuỳ chọn; đánh dấu `SOLD_OUT`; tạo bàn + link QR + trang in QR; mở phiên thay khách + sửa tên hiển thị; guest mở QR thấy phiên hiện có (không nhập tên), vào `/guest/menu` thấy đúng danh mục/món/tuỳ chọn và badge `Tạm hết`; không có console error (2026-12-18) |
| Trạng thái DB seed sau test    | Chạy cleanup fixture/session thử                                                            | Đã xoá session thử trên bàn B3, xoá quán fixture, menu/bàn/user liên quan (2026-12-18)                                                                                                                                                                                                                                |

- Not run / unknown: xác nhận `SOLD_OUT` bị chặn ở API order (thuộc M3); chuyển bàn (P), audit/quota (M4); CI e2e chưa chạy.
- Ghi chú kiểm chứng: `openchamber_web` bị kẹt ở fallback Suspense khi mở trực tiếp `/manage/dishes` (giới hạn trình duyệt panel), Chrome DevTools tải bình thường; một request Neon/API lạnh bị 500 tạm thời trong dev và React Query tự retry thành công.

## Links

- Knowledge: [Roadmap](../../../knowledge/product/roadmap-implementation.md), [Feature catalog](../../../knowledge/product/reference-feature-catalog.md), [Frontend pages](../../../knowledge/product/reference-frontend-pages.md)
- Research: không
- Shared: không

## Status history

| Date       | From   | To     | Reason                                                                                                                 |
| ---------- | ------ | ------ | ---------------------------------------------------------------------------------------------------------------------- |
| 2026-12-18 | —      | active | Bắt đầu M2 theo quyết định đã chốt với người dùng                                                                      |
| 2026-12-18 | active | done   | Đủ backend, BFF/UI, e2e 21/21 (suite M2 8/8), build pass và UI live pass; dọn sạch fixture                             |
| 2026-12-20 | done   | done   | Ghi nhận PR #22 đã merge vào `dev` tại `2563b86`; upload ảnh món bổ sung ở PR #24; cập nhật trạng thái tài liệu `.zen` |

## Result

M2 đạt gate ngày 2026-12-18. Backend có CRUD danh mục/món/tuỳ chọn, bàn + QR token tĩnh, mở/join phiên theo QR/staff, cảnh báo phiên dài và guest menu lọc `HIDDEN`/đánh dấu `SOLD_OUT`; mọi endpoint staff lấy tenant từ token và trả 404 cho resource chéo tenant. Frontend nối API thật qua BFF cho `/manage/dishes` (gồm quản lý danh mục, tuỳ chọn), `/manage/tables` (QR, in QR, phiên phục vụ), `/t/[token]` và `/guest/menu`. Kiểm chứng bằng lint/typecheck, unit 1/1, e2e 21/21 (M2 8/8), Next build 27 pages và UI live Chrome DevTools; fixture kiểm thử đã dọn sạch. Cập nhật 2026-12-20: PR #22 đã merge vào `dev` tại `2563b86` (2026-12-18); upload ảnh món được bổ sung ở PR #24; CI vẫn chưa chạy e2e.

## Close checklist

- [x] Goal and outcome are recorded.
- [x] Material claims are classified.
- [x] Completion proof is claim-matched and linked, or `not run` is stated explicitly.
- [x] Missing capabilities and unknowns are recorded.
- [x] Delivery status is recorded (PR #22 đã merge vào `dev` tại `2563b86`; cập nhật 2026-12-20).
- [x] Open issues and residual risks are listed.
- [x] Không cần handoff riêng; task đã ghi đủ trạng thái và follow-up.
- [x] Related knowledge, research, and shared resources are linked.
- [x] The task is moved to the correct status folder.
- [x] `TASKS.md` is updated.
