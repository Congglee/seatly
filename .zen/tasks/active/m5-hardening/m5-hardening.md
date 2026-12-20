---
id: m5-hardening
title: 'M5 — Hardening và demo'
status: active
created: 2026-12-20
updated: 2026-12-20
next_action: 'Chờ chuẩn bị và trao đổi cho 2 đầu việc còn lại của M5: README/demo script/ảnh chụp màn hình và đóng gói repo/public release'
blockers: []
risk: medium
---

# M5 — Hardening và demo

## Mục tiêu

Chuẩn bị cho bản demo MVP theo [roadmap](../../../knowledge/roadmap-implementation.md) bằng ba việc đầu tiên của M5: có e2e cho luồng demo chính kèm seed sạch/reset dữ liệu demo; kiểm tra và gia cố realtime khi mất mạng/nối lại cùng cách xử lý lỗi phổ biến; đo nhanh hiệu năng API đọc/ghi ở mức nhẹ. Các việc còn lại của M5 (README/demo script, ảnh chụp màn hình, đóng gói repo, public release) để sau khi có chuẩn bị và trao đổi thêm.

## Căn cứ và hiện trạng

- **Authoritative:** [reference-feature-catalog.md](../../../knowledge/reference-feature-catalog.md) (nhóm demo/chất lượng M5), [roadmap-implementation.md](../../../knowledge/roadmap-implementation.md) §5 M5 và §7.
- **Observed ban đầu (2026-12-20, `dev` tại `b7fba2c`):** full e2e 53/53 (9 suite) kiểm tra từng module nhưng chưa có một suite gộp toàn luồng demo; `apps/api/prisma/seed.ts` upsert theo ID cố định nhưng chưa xoá dữ liệu phát sinh khi chạy lại; realtime client đã có retry, refetch khi `onConnect`, xử lý token lỗi terminal ở một số trang nhưng chưa phản ứng ngay khi trình duyệt `online` trở lại; `api-error.ts` còn thiếu vài mã lỗi phổ biến.
- **Khoảng trống ban đầu:** chưa có lệnh reset dữ liệu demo; chưa có bằng chứng đo hiệu năng API đọc/ghi; một số nhánh lỗi realtime/terminal token đang im lặng hoặc chưa có test.
- **Observed hiện tại (2026-12-20, `dev` tại `b08cf17`):** 3 đầu việc đầu tiên đã hoàn tất, commit/push lên `dev`; `dev` đồng thời chứa PR #24 (UploadThing upload ảnh món) và #26 (Resend `EmailService` + `React Email` template OTP) đã merge trước đó. 2 đầu việc còn lại của M5 đang chờ chuẩn bị và trao đổi.

## Phạm vi (3 đầu việc trước mắt)

1. **E2E luồng demo chính, seed sạch và reset dữ liệu demo:** thêm e2e chạy trọn luồng QR → gọi 2 đợt → bếp → giao món → gọi nhân viên → thanh toán tiền mặt/đóng phiên → báo cáo Owner; thêm lệnh reset chỉ xoá dữ liệu 3 tenant seed A/B/C cùng refresh token staff seed rồi seed lại, giữ tenant khác; chạy thử trên Neon `seatly_db`.
2. **Realtime mất mạng/nối lại và lỗi phổ biến:** retry ngay khi trình duyệt `online` trở lại, giữ nhịp backoff và refetch REST sau connect; xử lý terminal token error ở các trang staff thay vì im lặng; bổ sung mapping mã lỗi API còn thiếu; thêm test cho các nhánh này.
3. **Đo nhanh hiệu năng API đọc/ghi:** thêm script benchmark nhẹ tạo fixture tenant tạm, gọi các API đọc/ghi đại diện, dọn fixture và báo p50/p95/max; chạy trên API local cùng Neon, không phải load test đầy đủ.

Phần còn lại của M5 (chưa làm, chờ chuẩn bị/trao đổi):

- README, lệnh chạy, tài khoản seed, demo script, ảnh chụp màn hình cho báo cáo.
- Đóng gói repo/demo chạy local; public release nếu cần.

Ngoài phạm vi đợt này:

- Sửa các mục `P`/`S` ngoài M5, feedback realtime, hay tối ưu hiệu năng sâu.
- Luồng sản phẩm dùng `EmailService`/OTP và cleanup file UploadThing cũ (xem ghi chú ở docs kiến trúc).

## Quyết định đã chốt

- `db:reset-demo` chỉ reset 3 tenant seed A/B/C và refresh token staff seed, giữ nguyên tenant khác; được phép chạy thử trên Neon `seatly_db` sau khi implement.
- Thêm script benchmark nhẹ trong `apps/api/scripts/benchmark-api.ts` kèm lệnh `benchmark:api`, dùng fixture tenant tạm và tự dọn.
- Tạo dossier này cho M5; 2 đầu việc còn lại sẽ bổ sung vào đây khi triển khai.
- Giữ changes chưa commit để người dùng xem diff; chỉ commit/push khi được yêu cầu rõ. Ba đầu việc đầu tiên đã được commit/push theo yêu cầu tại `b08cf17`.

## Kết quả và bằng chứng (2026-12-20)

- **E2E luồng demo chính:** thêm `apps/api/test/demo-flow.e2e-spec.ts` với fixture tenant cô lập. Owner tạo 3 danh mục, 10 món, 10 bàn qua API; Guest xem QR bàn 3, mở/join phiên và gọi 2 đợt (có tuỳ chọn/ghi chú); socket Kitchen nhận `order.batch.created`; Kitchen chuyển cả 2 món `ACCEPTED → PREPARING → READY`; Employee giao món, xử lý `CALL_STAFF` (`ACKNOWLEDGED → DONE`); bill 80.000 ₫; Employee xác nhận tiền mặt `EXACT`, phiên đóng, bàn trống, Guest nhận `payment.confirmed` + `session.closed`, đơn sau đóng bị `409 Error.SessionClosed`; Owner thấy báo cáo đúng ngày với doanh thu 80.000 ₫, 1 phiên đóng/1 phiên trả tiền, 0 phiên mở/0 món chờ bếp, top món và đối soát `EXACT`. Chạy riêng pass 1/1 (37.2s).
- **Seed sạch và reset demo:** `apps/api/prisma/seed.ts` hỗ trợ `--reset`; lệnh `pnpm --filter @seatly/api db:reset-demo` xoá dữ liệu 3 tenant seed A/B/C cùng refresh token của membership thuộc 3 tenant, rồi seed lại trong cùng transaction, giữ nguyên tenant khác. Đã chạy trên Neon `seatly_db`: `Reset and seed complete: 3 restaurants, 70 tables, 30 menu items, 27 options, 7 order items`. Truy vấn DB sau đó xác nhận chỉ còn 3 quán seed; Quán B có 10 bàn, 3 danh mục, 10 món, 9 tuỳ chọn, 2 phiên (1 mở + 1 đóng), 1 payment, 0 service request/audit/QR; không còn tenant benchmark.
- **Realtime mất mạng/nối lại và lỗi phổ biến:** `order-realtime-connection.ts` thêm retry trigger tức thì có chặn gọi chồng; `use-order-realtime.ts` đăng ký sự kiện `online` và `visibilitychange` (tab hiện lại khi online), vẫn refetch REST qua `onConnect`; `/manage/orders`, `/manage/kitchen`, `/manage/tables` hiển thị toast lỗi terminal token thay vì im lặng; `api-error.ts`/`auth-error.ts` bổ sung mapping `Error.NotFound`, `Error.VersionConflict`, `Error.InvalidPassword`, lỗi token auth và HTTP 429. Web unit test mở rộng pass **9/9**: retry token 503, terminal 401 callback, server disconnect, cancel khi stop, các nhóm event, trigger sau `connect_error` nối lại ngay bằng token mới và bỏ event socket cũ, trigger khi đang connected không tạo socket trùng.
- **UI live (Chrome DevTools):** Guest Bàn 2 mở `/guest/orders` thấy trạng thái `Trực tiếp`; mô phỏng offline khi thao tác hiển thị thông báo tiếng Việt `Không thể kết nối máy chủ. Vui lòng thử lại.` kèm nút `Thử lại`, bật mạng lại và bấm thử lại thì tải lại dữ liệu và realtime về `Trực tiếp`. Lưu ý: Chrome Offline không đóng WebSocket đang mở nên nhánh rớt socket rồi nối lại được kiểm chứng bằng web unit test, không claim đã rớt mạng vật lý trên UI.
- **Benchmark API nhẹ:** thêm `apps/api/scripts/benchmark-api.ts` và lệnh `pnpm --filter @seatly/api benchmark:api` (fixture tenant tạm, tự dọn, tuỳ chọn `--samples=N`, mặc định 20). Lần chạy đầu gặp 1 lỗi Neon 500 tạm thời ở `GET /kitchen/queue`; lần chạy lại hoàn tất, dọn sạch fixture (0 tenant `benchmark-api-*` còn lại). Số đo tuần tự trên API local `:8080` + Neon (ms, 20 mẫu; PATCH service request 40 mẫu):

| Endpoint                                    | Avg    | p50    | p95    | Max    |
| ------------------------------------------- | ------ | ------ | ------ | ------ |
| `GET /menu/items`                           | 135.2  | 139.5  | 144.7  | 154.6  |
| `GET /reports/overview`                     | 125.9  | 126.1  | 139.2  | 146.7  |
| `GET /tables`                               | 142.9  | 124.4  | 145.2  | 476.3  |
| `GET /sessions/:id/bill`                    | 189.0  | 187.4  | 207.7  | 218.7  |
| `GET /kitchen/queue`                        | 243.0  | 241.0  | 264.1  | 270.5  |
| `GET /orders?view=active`                   | 303.5  | 309.1  | 329.4  | 333.4  |
| `GET /guest/sessions/:id/menu`              | 363.5  | 360.0  | 388.1  | 400.7  |
| `GET /guest/sessions/:id/orders`            | 495.3  | 500.2  | 519.7  | 529.5  |
| `PATCH /kitchen/items/:id/status`           | 848.7  | 843.5  | 872.1  | 875.1  |
| `POST /guest/sessions/:id/service-requests` | 926.6  | 922.8  | 980.6  | 981.6  |
| `PATCH /service-requests/:id/status`        | 1108.0 | 1108.6 | 1154.3 | 1194.6 |
| `POST /guest/sessions/:id/orders`           | 1283.5 | 1260.5 | 1318.4 | 1763.8 |

- **Follow-up hiệu năng:** số ghi cao hơn đọc đáng kể (0,85–1,28s so với 0,13–0,5s), chủ yếu do transaction + độ trễ Neon từ local; chỉ là đo tuần tự 1 client, chưa phải load test/throughput. Có thể tối ưu sau bằng transaction gọn hơn, giảm round-trip, hoặc chạy API gần DB khi demo.
- **Kiểm chứng cuối:** API/web lint pass, API/web typecheck pass, Prettier pass trên file thay đổi, API unit 1/1, web unit 9/9, API build pass; web production build pass **40 route/static outputs** sau khi rebuild `@seatly/shared` và gồm BFF `/api/uploads/images` (PR #24). Full e2e có 10 suite/54 test; 3 lần chạy full đều dừng ở 53/54 do 1 lỗi `500` `ErrorEvent` Neon tạm thời ở suite ngẫu nhiên (`order-kitchen` 2 lần, `demo-flow` 1 lần); rerun riêng từng suite lỗi đều pass (`order-kitchen` 5/5, `demo-flow` 1/1) trên cùng code. Không claim một lần full e2e 54/54 liền mạch; đây là flake hạ tầng Neon đã ghi nhận từ M2/M3.
- **Delivery:** commit `b08cf17` (`chore: harden demo flow and sync project docs`) đã push lên `origin/dev`, hiện `dev` khớp `origin/dev`; commit đã rebase trên `ff99b42` (PR #24/#26) và giữ cả thay đổi remote lẫn thay đổi M5.
- **Chưa làm / chưa rõ:** 2 đầu việc còn lại của M5 (README/demo script/ảnh chụp màn hình; đóng gói repo/public release); chưa đo tải đồng thời/p95 theo tải; chưa thử rớt mạng vật lý trên thiết bị thật; upload ảnh và EmailService chưa có test riêng/cleanup file cũ.

## Lịch sử trạng thái

| Ngày       | Từ     | Đến    | Lý do                                                                                                                                                                                                                                 |
| ---------- | ------ | ------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 2026-12-20 | —      | active | Tạo dossier khi bắt đầu 3 đầu việc đầu tiên của M5                                                                                                                                                                                    |
| 2026-12-20 | active | active | Hoàn tất 3 đầu việc đầu tiên (e2e demo + reset, realtime/lỗi phổ biến, benchmark API) và ghi evidence; commit/push `b08cf17` lên `dev`; rà soát toàn bộ `.zen` theo trạng thái repo hiện tại; còn 2 đầu việc M5 chờ chuẩn bị/trao đổi |
