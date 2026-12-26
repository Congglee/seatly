---
id: order-kitchen
title: 'M3 — Order và Kitchen'
status: done
created: 2026-12-19
updated: 2026-12-20
blockers: []
risk: high
---

# M3 — Order và Kitchen

## Mục tiêu

Hoàn tất M3 theo [roadmap](../../../knowledge/product/roadmap-implementation.md): khách gửi món nhiều đợt dạng `OrderBatch`/`OrderItem` với snapshot và idempotency; Kitchen xử lý hàng đợi theo `dueAt` với nhãn sắp trễ/trễ; trạng thái món cập nhật realtime tới guest và staff. Điều kiện thoát là một đơn chạy hết luồng khách → bếp → trạng thái realtime, kèm test cho hai Kitchen cùng nhận một món, huỷ sai quyền, batch trùng idempotency và realtime room theo tenant.

## Phạm vi

Trong phạm vi:

- Backend order + shared contract: tạo `OrderBatch`/`OrderItem` từ guest session; snapshot tên/giá/tuỳ chọn/ghi chú; `optionSetKey`; `dueAt = submittedAt + prepMinutes + buffer`; từ chối món `SOLD_OUT`/`HIDDEN` hoặc phiên đã đóng; unique `(sessionId, idempotencyKey)` chống gửi trùng.
- State machine `PENDING → ACCEPTED → PREPARING → READY → SERVED`, `REJECTED`/`CANCELLED` đúng quyền; ghi `OrderItemStatusHistory` mọi lần chuyển; transaction/optimistic lock chống hai Kitchen cùng nhận; lý do bắt buộc cho từ chối/huỷ theo quy tắc.
- Kitchen queue API + UI: sắp `dueAt` tăng dần, cùng `dueAt` thì món gửi sớm hơn đứng trước; nhãn sắp trễ/trễ; chỉ hàng đợi hoạt động và món vừa xong; Kitchen không thấy doanh thu.
- Realtime Socket.IO: xác thực kết nối, room `session:{id}`, `restaurant:{id}:kitchen`, `restaurant:{id}:staff`; sự kiện batch mới và món đổi trạng thái; REST là nguồn sự thật, refetch khi nối lại, không polling dự phòng; chặn truy cập chéo tenant/room.
- Frontend `apps/web`: `/guest/menu` thêm giỏ, tuỳ chọn, ghi chú, số lượng và gửi batch idempotent; `/guest/orders` theo dõi thật theo batch/trạng thái, huỷ món `PENDING`, realtime/reconnect và bỏ QR thanh toán; `/manage/kitchen` hàng đợi bếp cùng thao tác state machine và lý do từ chối; `/manage/orders` làm lại theo batch/item, ưu tiên view “Đang phục vụ”, `READY → SERVED`, huỷ có lý do và lịch sử; ẩn mock notifications khỏi Kitchen.
- Bổ sung nhỏ cho `/manage/tables` nếu còn thời gian: tóm tắt món đang xử lý/READY của phiên và link sang đơn của phiên (khuyến nghị, không chặn gate).
- BFF/query hooks/realtime client phía web, schema dùng chung trong `@seatly/shared`; test quy tắc trọng yếu ngay khi làm; cập nhật `.zen` khi đạt gate.

Ngoài phạm vi:

- Thanh toán/bill/đóng phiên, service request, báo cáo, audit/quota, cấu hình quán (M4); xoá luồng QR thanh toán khỏi `/guest/orders` trong M3.
- Employee tạo đơn hộ (mức `P`) — ẩn nút `Thêm đơn` mock, làm sau core M3.
- ETA, cảnh báo quán đông, cờ gấp và cảnh báo mất kết nối nâng cao/refetch-before-action đầy đủ theo BR-099 (mức `P`/`S`) — làm sau core nếu còn thời gian.
- Chuyển bàn, gộp bàn, QR rotation, `kitchen_shifts`, ETA tự hiệu chỉnh.
- Sửa các page ngoài phạm vi M3 như dashboard/settings/accounts; không mở rộng polish ngoài MVP.

## Trạng thái

- Đã xong: Backend M3 (`routes/orders`, `routes/realtime`, shared schema order/realtime, token Socket.IO, transaction/lock state machine, kitchen queue, history); BFF/query/realtime client web; UI `/guest/menu` (giỏ, tuỳ chọn, ghi chú, gửi batch idempotent), `/guest/orders` (batch/trạng thái thật, huỷ `PENDING`, realtime/reconnect, bỏ QR thanh toán), `/manage/kitchen` (hàng đợi `dueAt`, nhãn trễ, thao tác, lý do từ chối, món vừa xong), `/manage/orders` (view Đang phục vụ + Lịch sử, giao món, huỷ có lý do, lịch sử trạng thái); ẩn notifications mock khỏi shell; test e2e M3 và kiểm chứng UI live; xử lý toàn bộ finding review PR #23 (F-001..F-006, M-001, M-002).
- Đang làm: Không.
- Đang chờ: Không.
- Review & merge: PR #23 đã merge vào `dev` tại `f0c4ed084f60b92217d0c9d7d2701303a5536920` (2026-12-19T18:23:12Z); commit review fixes là `c4898c3`.
- Chưa làm ở M3: bổ sung nhỏ `/manage/tables` và các mục `P` chưa làm (ETA, cảnh báo quán đông, cờ gấp, Employee tạo đơn hộ). Cập nhật 2026-12-20: `/manage/tables` đã được bổ sung checkout/đóng phiên/huỷ món ở M4; các mục `P` trên vẫn để sau.

## Quyết định

- Hướng triển khai backend-first: contract/API/realtime trước, rồi `/guest/menu` + `/guest/orders`, `/manage/kitchen`, `/manage/orders`; bổ sung `/manage/tables` là khuyến nghị sau.
- `/guest/orders`: bỏ hoàn toàn nút và dialog QR thanh toán khỏi M3; chỉ giữ tóm tắt tạm tính/số món và nút “Thêm món”; thanh toán làm lại ở M4.
- `/manage/orders`: mặc định là view vận hành “Đang phục vụ” (phiên mở cùng món đang xử lý/READY), lịch sử là tab/lọc phụ; không giữ mô hình sửa/xoá đơn tự do hay xác nhận thanh toán theo khách.
- Employee tạo đơn hộ (mức `P`) để sau core M3; ẩn nút `Thêm đơn` mock cho đến khi làm thật.
- “Món vừa xong” của bếp: vì chưa có `kitchen_shifts`, MVP triển khai `READY` chờ giao cộng với món `SERVED`/`REJECTED`/`CANCELLED` trong ngày (tối đa 20, không hiển thị doanh thu).
- Kitchen không thấy doanh thu/giá trị thanh toán. `Notifications` mock đang hiển thị nội dung thanh toán/doanh thu trên shell nên phải ẩn khỏi Kitchen, tốt nhất bỏ mock khỏi luồng M3.
- Giữ quy tắc nghiệp vụ đã chốt: snapshot tại thời điểm gửi; batch không có trạng thái; gộp hiển thị theo món + tập tuỳ chọn + ghi chú; `READY` do Kitchen đánh, `SERVED` do Owner/Employee; món `SOLD_OUT`/`HIDDEN` không đặt được; REST là nguồn sự thật và refetch khi reconnect.
- UI/UX: ưu tiên màn hình vận hành quét nhanh, vùng bấm lớn cho bếp, trạng thái loading/empty/error/offline trung thực và giữ design system/theme hiện có.
- Review PR #23: tách guest credential khỏi `sessionId` bằng JWT riêng `scope: guest_session` (TTL 24h) trả từ `POST /guest/sessions`; BFF lưu cookie HttpOnly `guestSessionToken`, forward Bearer lên API và strip token khỏi response browser; realtime token kiểm tra membership/restaurant, socket ngắt theo `exp`, client retry/backoff và refetch REST sau mọi lần connect; Kitchen khóa thao tác khi mất kết nối/đang sync; `unpaidItemCount` cộng theo `quantity`; dedupe broadcast cho Owner.

## Rủi ro và cách xử lý

- Rủi ro: M3 chạm shared API/DB contract, nhiều vai trò và realtime nên dễ regression M2. Giảm thiểu: backend-first, transaction/optimistic lock, test quy tắc trọng yếu ngay khi làm, giữ route/session M2 ổn định. Khôi phục: triển khai theo vertical slice, dừng sau từng slice đã pass check.
- Rủi ro: UI mock cũ còn sót (payment QR, sửa đơn, tạo đơn giả, notifications lộ doanh thu) gây hiểu sai hoặc hành vi sai khi demo. Giảm thiểu: gỡ/ẩn khỏi luồng khi nối API thật; kiểm tra theo role Owner/Employee/Kitchen. Khôi phục: quay lại commit sạch, bổ sung kiểm tra route guard/UI theo role.
- Rủi ro: realtime trùng/sai thứ tự sự kiện hoặc reconnect bỏ sót trạng thái; room thiếu tenant scope. Giảm thiểu: REST refetch làm nguồn sự thật, server tự gán room sau khi xác thực, test room chéo tenant; client refetch khi reconnect. Khôi phục: refetch sau hành động/lỗi kết nối, không thêm polling dự phòng.
- Rủi ro: `schema-orders.md` còn ghi một số cột thiếu trong khi `apps/api/prisma/schema.prisma` đã có; dễ viết sai contract. Giảm thiểu: dùng `schema.prisma` làm chuẩn, đối chiếu khi làm API và cập nhật tài liệu nếu lệch. Khôi phục: sửa contract/tài liệu trong cùng thay đổi.
- Rủi ro: E2E dùng Neon `seatly_db` thật. Giảm thiểu: fixture random và cleanup sau suite như M2. Khôi phục: dọn fixture sau khi chạy.

## Danh mục artifact

Chưa có task artifact riêng; các tài liệu dưới đây là nguồn kiến thức được task tham chiếu.

| File                                                                                    | Loại      | Ngày       | Ghi chú                                           |
| --------------------------------------------------------------------------------------- | --------- | ---------- | ------------------------------------------------- |
| [roadmap-implementation.md](../../../knowledge/product/roadmap-implementation.md)       | knowledge | 2026-12-20 | Phạm vi và điều kiện thoát M3                     |
| [reference-feature-catalog.md](../../../knowledge/product/reference-feature-catalog.md) | knowledge | 2026-12-19 | Mức ưu tiên `M`/`P`/`S` cho order/kitchen         |
| [reference-frontend-pages.md](../../../knowledge/product/reference-frontend-pages.md)   | knowledge | 2026-12-20 | Hiện trạng và khoảng trống các page M3            |
| [rules-business-rules.md](../../../knowledge/domain/rules-business-rules.md)            | knowledge | 2026-12-19 | BR-020..047, BR-095..099                          |
| [use-cases-core-flows.md](../../../knowledge/domain/use-cases-core-flows.md)            | knowledge | 2026-12-19 | UC-01, UC-02, UC-08                               |
| [schema-orders.md](../../../knowledge/architecture/database/schema-orders.md)           | knowledge | 2026-12-19 | Schema order; đối chiếu `schema.prisma` làm chuẩn |
| [pattern-nestjs-websockets.md](../../../knowledge/nestjs/pattern-nestjs-websockets.md)  | knowledge | 2026-12-19 | Pattern gateway, room, auth Socket.IO             |

## Kiểm chứng và bằng chứng

| Tuyên bố                  | Bằng chứng                                                                                      | Kết quả quan sát                                                                                                                                                                                                                                                                                                                       |
| ------------------------- | ----------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Backend/shared sạch       | `pnpm --filter @seatly/shared build`, `pnpm --filter @seatly/api lint`, `typecheck`, `test`     | Pass (2026-12-19); unit 1/1                                                                                                                                                                                                                                                                                                            |
| Web sạch                  | `pnpm --filter @seatly/web lint`, `pnpm --filter @seatly/web typecheck`                         | Pass (2026-12-19)                                                                                                                                                                                                                                                                                                                      |
| E2E M3                    | `pnpm --filter @seatly/api test:e2e --runTestsByPath test/order-kitchen.e2e-spec.ts`            | 3/3 pass (2026-12-19): snapshot/idempotency/SOLD_OUT/món ẩn, state machine/role/concurrent accept/guest cancel/staff cancel/reject, realtime tenant/session room + invalid token                                                                                                                                                       |
| E2E M3 sau review         | `pnpm --filter @seatly/api test:e2e --runTestsByPath test/order-kitchen.e2e-spec.ts`            | 5/5 pass (2026-12-20): bổ sung Owner socket, token hết hạn (ngắt socket rồi nhận token mới), membership đổi/inactive/quán suspended bị từ chối                                                                                                                                                                                         |
| Web production build      | `pnpm --filter @seatly/web build`                                                               | Pass Next.js production build, 32 static pages (2026-12-20)                                                                                                                                                                                                                                                                            |
| Full e2e                  | `pnpm --filter @seatly/api test:e2e --runInBand`                                                | 26/26 pass (5 suites, 2026-12-20); trước đó gặp lỗi Neon tạm thời; đóng phiên mở sẵn ở Quán A — Bàn 1 với `ABANDONED_UNPAID` (giữ batch/món `PENDING`) để suite xanh                                                                                                                                                                   |
| Review fixes              | Web unit `apps/web/tests/order-realtime-connection.test.mjs`, API unit, lint/typecheck/Prettier | Web unit 4/4 (retry sau 503, không retry 401, reconnect sau server disconnect, huỷ retry khi stop); API unit 1/1; lint/typecheck/Prettier pass                                                                                                                                                                                         |
| UI live (Chrome DevTools) | Next dev + Nest dev + seed tenant B; context guest Bàn 3, kitchen, employee                     | Pass (2026-12-19): thêm món/tuỳ chọn/ghi chú/gửi batch; bếp nhận/bắt đầu/báo xong; guest nhận realtime accepted/preparing/ready/served; staff giao món, huỷ có lý do, xem lịch sử; mobile 390px và desktop 1440px; đã dọn dữ liệu thử và khôi phục seed Bàn 2; sau review xác minh lại offline/online reconnect và refetch sau connect |
| Git delivery              | `gh pr view 23`; `git status --short --branch`                                                  | PR #23 merged vào `dev` lúc `2026-12-19T18:23:12Z`, merge commit `f0c4ed084f60b92217d0c9d7d2701303a5536920`; local `dev` đã fast-forward lên `f0c4ed0` khớp `origin/dev` (2026-12-20)                                                                                                                                                  |

- Chưa làm / chưa rõ (cập nhật 2026-12-20): `/manage/tables` đã có checkout/đóng phiên/huỷ món từ M4; các mục `P` ETA/quán đông/cờ gấp/Employee tạo đơn hộ vẫn để sau; M5 đã thêm e2e demo, reset demo, benchmark nhẹ và retry realtime khi online trở lại; dev vẫn có vài lỗi Neon 500 tạm thời khi chạy test dài; chưa thử rớt mạng vật lý trên thiết bị/mạng thật.

## Liên kết

- Kiến thức (`knowledge/`): [Roadmap](../../../knowledge/product/roadmap-implementation.md), [Feature catalog](../../../knowledge/product/reference-feature-catalog.md), [Frontend pages](../../../knowledge/product/reference-frontend-pages.md), [Business rules](../../../knowledge/domain/rules-business-rules.md), [Use cases](../../../knowledge/domain/use-cases-core-flows.md), [Schema order](../../../knowledge/architecture/database/schema-orders.md), [NestJS WebSockets](../../../knowledge/nestjs/pattern-nestjs-websockets.md)
- Nghiên cứu (`research/`): không
- Tài nguyên dùng chung (`shared/`): không

## Lịch sử trạng thái

| Ngày       | Từ     | Đến    | Lý do                                                                                                                                                     |
| ---------- | ------ | ------ | --------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 2026-12-19 | —      | active | Tạo dossier M3 sau khi thống nhất phạm vi, thứ tự triển khai và các quyết định UI/UX với người dùng                                                       |
| 2026-12-19 | active | done   | Hoàn tất backend/UI/realtime M3; e2e M3 3/3, lint/typecheck/unit pass, UI live pass, đã dọn dữ liệu thử                                                   |
| 2026-12-20 | done   | done   | Cập nhật bằng chứng sau review/merge: xử lý F-001..F-006/M-001/M-002, web production build 32 pages, full e2e 26/26, PR #23 merge vào `dev` tại `f0c4ed0` |

## Kết quả

M3 đạt gate ngày 2026-12-19: guest gửi batch nhiều đợt với snapshot/idempotency; Kitchen xử lý hàng đợi theo `dueAt`, nhãn sắp trễ/trễ, từ chối có lý do; state machine đầy đủ kèm lịch sử và lock chống hai Kitchen cùng nhận; Socket.IO room theo tenant/session với token ngắn hạn; guest theo dõi realtime và refetch khi reconnect; `/guest/menu`, `/guest/orders`, `/manage/kitchen`, `/manage/orders` đã nối API thật, bỏ QR thanh toán khỏi M3 và ẩn notifications mock khỏi shell. Review PR #23 đã xử lý F-001..F-006, M-001, M-002; web production build pass (32 static pages) và full e2e 26/26 (5 suites) pass. PR #23 đã merge vào `dev` tại `f0c4ed0`; các mục `P` và bổ sung `/manage/tables` để sau.

## Danh sách kiểm tra khi đóng task

- [x] Mục tiêu và kết quả đã được ghi lại.
- [x] Các tuyên bố quan trọng đã được phân loại.
- [x] Bằng chứng hoàn thành khớp với tuyên bố và đã được liên kết, hoặc `not run` được ghi rõ.
- [x] Các năng lực còn thiếu và điểm chưa rõ đã được ghi lại.
- [x] Trạng thái bàn giao đã được ghi lại (PR #23 đã merge vào `dev` tại `f0c4ed0`).
- [x] Các vấn đề mở và rủi ro còn lại đã được liệt kê.
- [x] Không cần handoff riêng; task đã ghi đủ trạng thái và follow-up.
- [x] Các knowledge, research và shared resource liên quan đã được liên kết.
- [x] Task đã được chuyển sang đúng thư mục trạng thái.
- [x] `TASKS.md` đã được cập nhật.
