---
id: m5-hardening
title: 'M5 — Hardening và demo'
status: active
created: 2026-12-20
updated: 2026-12-21
next_action: 'Nối SePay/ngân hàng thật bằng cấu hình webhook công khai; hoàn thiện ảnh minh họa, kịch bản trình diễn và đóng gói bản chạy cục bộ.'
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

Phần còn lại của M5 theo [phạm vi một quán](../../../knowledge/domain/context-seatly-business.md), cập nhật ngày 21/12/2026:

- Viết README, hướng dẫn chạy và chuẩn bị tài khoản theo vai trò. Trình diễn hai lượt riêng cho tiền mặt và VietQR do nhân viên xác nhận; chụp ảnh minh họa và đối chiếu doanh thu.
- Đóng gói bản chạy cục bộ. Chỉ công khai kho mã khi có quyết định riêng. Việc lưu trữ kế hoạch nhánh cũ không hoàn tất đầu việc bàn giao này.
- Tách mục tiêu SePay (`UC-09`, đang tạm dừng) khỏi bằng chứng kiểm thử bản hiện tại. Chưa có xác nhận về yêu cầu của giảng viên (`OQ-16`).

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

## Đợt 5 — Triển khai thanh toán SePay và đối soát (2026-12-21)

- **Cơ sở dữ liệu:** thêm và áp dụng migration `20261221000000_sepay_reconciliation` lên `seatly_db` sau khi người dùng đồng ý; bổ sung `sepay_transactions`, `payment_qrs.transfer_code`/`bill_fingerprint`, `payments.confirmation_source`/`sepay_transaction_id`, `sessions.close_source` và các ràng buộc/khóa ngoại ghép quán. Không xóa dữ liệu; phiên đã đóng được backfill `close_source = MANUAL`.
- **Backend:** triển khai webhook `POST /webhooks/sepay` và alias legacy `POST /sepay/webhook`; xác thực HMAC-SHA256 hoặc API Key (`Authorization: Apikey ...`, alias `PAYMENT_API_KEY`), alias `SEPAY_EXPECTED_GATEWAY`; QR VietQR EMV thật với mã `SQ` theo phiên bản và `bill_fingerprint`; tự hoàn tất khi giao món cuối; tạm khóa gọi thêm trên mọi thiết bị; chặn thu thủ công/đóng bỏ về/cấp QR/đổi tài khoản khi còn giao dịch chờ; trang đối soát chỉ `Owner`; thêm sự kiện realtime `payment.settlement.changed`, `payment.review.changed` và phòng owner.
- **Frontend:** trạng thái chờ giao/đối soát/đã thanh toán ở khách; khóa gọi món và cập nhật realtime ở `/guest/menu`, `/guest/orders`; cảnh báo và khóa thao tác trong `CheckoutSessionDialog`; trang `/manage/payment-reviews` cho chủ quán; cập nhật thông báo lỗi; cấu hình mẫu ở `apps/api/.env.example`, README hướng dẫn chạy/demo và SePay thật.
- **Kiểm chứng:** web unit `pnpm --filter @seatly/web test` 10/10; API unit 1/1; `checkout.e2e-spec.ts` 20/20 (gồm HMAC, API Key legacy, QR theo phiên bản, chờ giao món, tự hoàn tất, khóa gọi thêm, đối soát chủ quán, nhiều giao dịch, chống thu hai lần). Chạy nhóm `demo-flow`, `order-kitchen`, `reports`, `service-requests` đạt 14/15; `demo-flow` gặp lỗi Neon tạm thời HTTP 500 tại `GET /kitchen/queue`, chạy lại riêng đạt 1/1. API/web lint, typecheck, API build và web build (42 static outputs, 15 page routes) đạt; Prettier các tệp đã sửa, `git diff --check`, Zen Doctor `--strict` và kiểm tra 379 liên kết/19 anchor không lỗi.
- **SePay thật (2026-12-21):** đọc cấu hình webhook/API Key và tài khoản TPBank từ SePay Console; ghi cấu hình vào `apps/api/.env` (không đưa giá trị bí mật vào repo), cập nhật tài khoản nhận tiền Quán B trên DB cục bộ và thêm tương thích đường dẫn legacy `/payments/sepay/webhook`, payload thử `id=0` cùng fallback mã `SQ` trong `content`. Bật API local qua tunnel HTTPS có sẵn của ngrok rồi bấm **Gửi thử** trên webhook Development của SePay: lần đầu API trả 400 do payload thử `id=0`, sau khi bổ sung nhánh test payload, lần gửi lại trả **HTTP 200** và không lưu giao dịch thử (`sepay_transactions = 0`).
- **Giao dịch chuyển tiền thật (2026-12-21):** người dùng quét VietQR của phiên Bàn 3 (01 Trà đá, 5.000 đ, đã `SERVED`, mã `SQ16B262C3C68D`) và chuyển khoản thật qua TPBank. SePay gửi webhook tới tunnel local, ngrok ghi nhận `POST /payments/sepay/webhook` trả **200 OK**; SePay Console ghi lịch sử gửi **200 OK** cho webhook Local. DB ghi `sepay_transactions` khớp tài khoản/gateway/mã và `status = APPLIED`; payment `VIETQR`, `amountDueVnd = amountReceivedVnd = 5000`, `reconciliation = EXACT`, `confirmationSource = SEPAY`; phiên `CLOSED`, `closeSource = SEPAY`, QR bị vô hiệu hóa, không có xác nhận thủ công. API/ngrok/trang QR tạm đã dừng sau kiểm tra.
- **Sửa QR bị cắt và màn hình thanh toán thành công (2026-12-21):** phát hiện `VietQrCode` bị crop do `qrcode.toCanvas` gán inline `width/height` 400px trong khung 200px `overflow-hidden` khiến app ngân hàng không quét được; sửa component xóa inline size sau render, tăng kích thước QR (guest 260px, thu tiền 220px). Thêm `GET /guest/sessions/:sessionId/payment-result` (chỉ trả `PAID` khi có `closeReason = PAYMENT_CONFIRMED` và bản ghi `Payment`), BFF `/api/guest/payment-result`, giữ cookie guest khi phiên đóng, hook nhận `payment.confirmed`/`session.closed` và màn hình `GuestPaymentSuccess` ở `/guest/orders` và `/guest/menu`. Kiểm chứng realtime thật: phiên Bàn 4 (01 Trà đá 5.000 đ, mã `SQDBDBC2D90A43`), người dùng quét bằng MB Bank sau khi sửa QR, SePay webhook Local trả **200 OK**, giao dịch `APPLIED`, payment `VIETQR`/`EXACT`/`SEPAY`, phiên `CLOSED`/`SEPAY`; UI tự chuyển sang **Thanh toán thành công** không cần reload và giữ trạng thái sau khi tải lại `/guest/orders` và `/guest/menu`; gọi lại guest session vẫn trả `409 Error.SessionClosed`. Web lint/typecheck/unit 10/10/build 43 route đạt; API typecheck/lint/unit 1/1/build đạt; Prettier đạt. Đã dừng API/web/ngrok và tạm ngưng webhook Local sau test.
- **Cấu hình đa môi trường:** lưu biến SePay trên Render cho `seatly-dev-server`, `seatly-staging-server`, `seatly-prod-server` bằng **Save only** (chưa redeploy): cả ba có `SEPAY_ENABLED=true`, `SEPAY_RESTAURANT_ID` của Quán B, `SEPAY_BANK_BIN=970423`; dev/staging thêm `SEPAY_API_KEY`, `SEPAY_GATEWAY=TPBank`; production giữ alias legacy `PAYMENT_API_KEY`/`SEPAY_EXPECTED_GATEWAY`. SePay Console có 4 webhook: Development trỏ `seatly-dev-server.onrender.com`, Staging trỏ `seatly-staging-server.onrender.com`, Production trỏ `seatly-prod-server.onrender.com`, Local trỏ tunnel local (đã tạm ngưng sau test); tất cả dùng API Key, lọc tiền vào tài khoản TPBank chính, JSON, `In_only` và đã bật tự động gửi lại khi lỗi. Không ghi giá trị khóa vào tài liệu.
- **Chưa kiểm chứng / còn mở:** code Đợt 5 chưa được merge/deploy nên cả ba API Render vẫn trả `404` cho `/payments/sepay/webhook` (lịch sử SePay lúc giao dịch thật ghi 404 cho Development/Staging/Production). Các thay đổi được đưa lên nhánh PR riêng để xem xét; sau khi merge cần deploy Render, chạy migration `20261221000000_sepay_reconciliation` và cập nhật tài khoản nhận tiền TPBank trên DB staging/production trước khi webhook các môi trường này hoạt động. Lưu ý SePay gửi mọi giao dịch tiền vào tới tất cả webhook đang bật nên các môi trường khác sẽ ghi giao dịch không khớp vào hàng đợi đối soát nếu cùng nhận giao dịch thật. Chưa chụp ảnh minh họa/đóng gói bản chạy cục bộ.

## Lịch sử trạng thái

| Ngày       | Từ     | Đến    | Lý do                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                    |
| ---------- | ------ | ------ | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 2026-12-20 | —      | active | Tạo dossier khi bắt đầu 3 đầu việc đầu tiên của M5                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                       |
| 2026-12-20 | active | active | Hoàn tất 3 đầu việc đầu tiên (e2e demo + reset, realtime/lỗi phổ biến, benchmark API) và ghi evidence; commit/push `b08cf17` lên `dev`; rà soát toàn bộ `.zen` theo trạng thái repo hiện tại; còn 2 đầu việc M5 chờ chuẩn bị/trao đổi                                                                                                                                                                                                                                                                                                                                                                                                    |
| 2026-12-21 | active | active | Áp dụng migration SePay, triển khai backend/frontend/đối soát và kiểm thử bằng webhook ký mô phỏng; cập nhật README/demo; đọc cấu hình SePay thật, cập nhật `.env`/tài khoản Quán B; xác nhận webhook gửi thử trả HTTP 200; cấu hình biến SePay trên Render và webhook SePay cho Development/Staging/Production/Local; kiểm chứng giao dịch chuyển tiền thật 5.000 đ tự đối soát và đóng phiên; sửa QR bị cắt và màn hình thanh toán thành công cho khách; kiểm chứng lại giao dịch MB Bank 5.000 đ tự cập nhật UI và giữ trạng thái sau reload; còn chờ deploy code/migration cho staging/production, ảnh minh họa và đóng gói bản chạy |
