---
id: service-payment-report
title: 'M4 — Dịch vụ, thanh toán, báo cáo'
status: done
created: 2026-12-20
updated: 2026-12-20
blockers: []
risk: high
---

# M4 — Dịch vụ, thanh toán, báo cáo

## Mục tiêu

Hoàn tất M4 theo [roadmap](../../../knowledge/product/roadmap-implementation.md): khách gọi nhân viên/yêu cầu bill; nhân viên lập bill, thu tiền mặt hoặc VietQR thủ công và đóng phiên; Owner xem báo cáo doanh thu mỏng theo số thực nhận; bổ sung audit tối thiểu và quota cơ bản. Điều kiện thoát là một lượt phục vụ chạy trọn từ QR → gọi món → bếp → yêu cầu dịch vụ → thanh toán/đóng phiên → xem doanh thu, có test cho các invariant trọng yếu.

## Căn cứ và hiện trạng

- **Authoritative:** [rules-business-rules.md](../../../knowledge/domain/rules-business-rules.md) (BR-055..059, BR-065..073, BR-080..086, BR-095..100, BR-103), [use-cases-core-flows.md](../../../knowledge/domain/use-cases-core-flows.md) (UC-03, UC-04, UC-05, UC-07), [decisions-business-log.md](../../../knowledge/domain/decisions-business-log.md) (D-019, D-021, D-029, D-031, D-035), [reference-feature-catalog.md](../../../knowledge/product/reference-feature-catalog.md) (M4).
- **Observed (2026-12-20, `dev` tại `05bb72c`):** schema đã có `service_requests`, `payments`, `payment_qrs`, `audit_logs`, `restaurant_settings`, `restaurant_payment_accounts`, `restaurant_limits`; `sessions.payment_reference` đã sinh đúng format `^SL[0-9A-F]{12}$` khi mở phiên; migration init đã có partial unique `service_requests_one_open_per_type` và `payment_qrs_one_active` nhưng Prisma schema không khai báo partial unique.
- **Khoảng trống:** chưa có API/UI service request, bill/checkout, payment, báo cáo thật, audit, quota, cấu hình tài khoản nhận tiền; `/guest/orders` chưa có gọi nhân viên/yêu cầu bill; dashboard còn mock và đang cho cả `OWNER`/`EMPLOYEE` vào; `/manage/accounts` chỉ là mock, chưa có API; `payment_qrs` chưa có cột lưu thời điểm khách báo đã chuyển khoản.

## Phạm vi

Trong phạm vi:

- **Service request:** `CALL_STAFF`/`REQUEST_BILL`; tối đa một yêu cầu mở mỗi loại/phiên, bấm lại trả yêu cầu hiện có, chống race bằng unique constraint; `PENDING → ACKNOWLEDGED → DONE`, `CANCELLED`; Guest huỷ khi `PENDING`, sau đó chỉ Owner/Employee đóng; lưu timestamp tạo/nhận/xong; không chat/ghi chú; realtime cho staff + guest; chỉ Owner/Employee xử lý.
- **Bill & đóng phiên:** bill từ mọi món chưa `CANCELLED`/`REJECTED`; cảnh báo món chưa `SERVED` khi đóng, cho phép huỷ có lý do (hao hụt suy ra từ lịch sử trạng thái) hoặc vẫn tính; một khoản thanh toán mỗi phiên; chỉ Owner/Employee xác nhận; Kitchen bị chặn; nhập số thực nhận, phân loại `EXACT`/`UNDERPAID`/`OVERPAID`, lý do bắt buộc khi thiếu/thừa, `NULL` khi đủ; không có hoàn tiền; xác nhận thanh toán đóng phiên, trả bàn trống, chặn món mới, khóa mutation món còn mở và tự đóng service request còn mở; `ABANDONED_UNPAID` đóng phiên không tạo payment, bill vẫn ghi đủ món.
- **VietQR thủ công:** Owner cấu hình tài khoản nhận tiền (bank BIN, số tài khoản, chủ tài khoản, bật/tắt); Employee không được cấu hình; sinh QR với đúng số tiền và `payment_reference` của phiên; versioning và vô hiệu QR cũ khi bill đổi/sinh lại; Guest xem QR và báo đã chuyển (lưu `payment_qrs.transfer_reported_at`, idempotent); Staff đối chiếu và xác nhận `VIETQR`; không webhook/đối soát tự động.
- **Báo cáo:** dashboard thật chỉ cho Owner: doanh thu theo ngày theo số thực nhận (`Asia/Ho_Chi_Minh`), số phiên, top món, phiên đang mở, đơn chờ; tách `EXACT`/`UNDERPAID`/`OVERPAID`/`ABANDONED_UNPAID`; Employee/Kitchen bị chặn khỏi báo cáo.
- **Audit & quota:** audit tối thiểu thay đổi món/bàn (ai, lúc nào, giá trị trước/sau) trong cùng transaction; quota cứng bàn/món tính mục đang hoạt động (`bàn != INACTIVE`, `món != HIDDEN` — gồm `ACTIVE` và `SOLD_OUT`), kiểm tra trong transaction, thông báo nêu số cụ thể; Owner xem hạn mức read-only. Quota nhân viên để sau cùng hạng mục quản lý tài khoản (P).
- **Realtime/BFF/UI:** mở rộng shared schema/realtime event cho service request, payment/session close, QR/báo chuyển; BFF Next.js, query hooks, trạng thái loading/empty/error/offline trung thực; UI Guest gọi nhân viên/yêu cầu bill/xem bill & QR/trạng thái phiên đóng; UI Staff xử lý yêu cầu, checkout, xác nhận thanh toán; UI Owner cấu hình nhận tiền, dashboard, hạn mức/audit.
- **Kiểm chứng:** test quy tắc trọng yếu ngay trong từng đợt; cập nhật `.zen` và bằng chứng sau mỗi đợt; full e2e và web production build ở cuối M4.

Ngoài phạm vi:

- Quản lý tài khoản nhân viên và quota 8 nhân viên (mức `P`, chưa có API; làm cùng hạng mục accounts sau).
- UI chỉnh sửa ngưỡng nghiệp vụ/capacity/crowded/session warning nâng cao (mức `P` để sau; dùng cấu hình mặc định/seed hiện có).
- Huỷ phiên `VOIDED` có lý do (mức `S`), webhook/đối soát tự động/hoàn tiền/tranh chấp, tách bill, công nợ khách bỏ về.
- Báo cáo nâng cao 8 nhóm chỉ số (tỷ lệ từ chối, thời gian chế biến, đúng hẹn, phản hồi yêu cầu, phân bố theo giờ), audit before/after cho phiên/đơn/thanh toán.
- Các mục `P` còn nợ của M3 (ETA, cảnh báo quán đông, cờ gấp, Employee tạo đơn hộ, bổ sung `/manage/tables`).

## Quyết định đã chốt

- **Phạm vi:** làm đủ mức `M` + `P` cốt lõi: thêm `ABANDONED_UNPAID`, tách thiếu/thừa/bỏ về trong báo cáo; xử lý versioning/vô hiệu QR như phần bắt buộc của luồng VietQR; cấu hình ngưỡng nâng cao để sau.
- **Quota:** M4 chỉ thực thi quota bàn/món; quota nhân viên đi cùng quản lý tài khoản (P) sau.
- **VietQR:** thêm migration cột nullable `payment_qrs.transfer_reported_at`; tạo migration và chạy trên Neon khi có xác nhận ở đợt 3.
- **Cách chia đợt & Git:** chia M4 thành 5 đợt vertical slice tuần tự trên một nhánh chung `feat/service-payment-report` tách từ `dev`; commit theo từng đợt, không tạo PR riêng từng đợt và chưa push cho đến khi có yêu cầu; sau khi hoàn tất M4 mới tạo một PR tổng vào `dev`, chạy `/review-change` rồi dùng `$ai-review-arbiter` đánh giá/đề xuất xử lý finding trước khi merge. Đợt sau chỉ bắt đầu sau khi đợt trước đã kiểm chứng và được người dùng ổn.
- **Định hướng UI (đề xuất, chốt khi vào từng đợt):** checkout đặt trong `/manage/orders` dùng chung cho bàn/phiên; hàng đợi yêu cầu là panel/section cho Owner/Employee; Guest gọi nhân viên/yêu cầu bill và xem bill/QR trong `/guest/orders`; báo cáo chỉ Owner và Employee về trang chủ `/manage/orders`.
- **Định nghĩa báo cáo đã áp dụng ở đợt 4:** doanh thu ghi nhận tại `payments.confirmedAt` theo `amountReceivedVnd`, biên ngày theo `Asia/Ho_Chi_Minh`; số phiên và top món tính trên phiên `CLOSED` có `closedAt` trong khoảng ngày (gồm cả `ABANDONED_UNPAID`); top món xếp theo tổng `quantity` của món không `CANCELLED`/`REJECTED`; phiên đang mở và món chờ bếp là snapshot hiện tại (món `PENDING`/`ACCEPTED`/`PREPARING` trong phiên `OPEN`).

## Kế hoạch 5 đợt

Mỗi đợt đi theo thứ tự: chốt chi tiết UI/API nếu còn mơ hồ → backend/shared → BFF/UI → realtime (nếu có) → test/kiểm chứng → báo cáo checkpoint. Không mở song song nhiều đợt.

### Đợt 1 — Service request & realtime

- API Guest: tạo yêu cầu theo phiên (idempotent, trả yêu cầu mở hiện có), xem yêu cầu của phiên, huỷ khi `PENDING`; API Staff: hàng đợi yêu cầu, nhận (`ACKNOWLEDGED`), đóng (`DONE`) với quyền Owner/Employee; chặn phiên đóng/tenant chéo/Kitchen; timestamp và state machine đúng BR-055..059.
- Shared schema + BFF + query hooks + realtime event cho service request; Guest UI nút gọi nhân viên/yêu cầu bill, trạng thái yêu cầu và huỷ khi `PENDING`; Staff UI panel yêu cầu realtime + thao tác nhận/đóng.
- Exit: test tạo trùng không sinh bản ghi mới, race tạo đồng thời, quyền/tenant, trạng thái/huỷ, phiên đóng, realtime room; UI live Guest/Staff chạy được; lint/typecheck/test đợt pass.

### Đợt 2 — Bill, thanh toán tiền mặt, đóng phiên & `ABANDONED_UNPAID`

- API bill/checkout: lập bill từ món chưa `CANCELLED`/`REJECTED`, danh sách món chưa `SERVED`, huỷ món có lý do (hao hụt qua lịch sử) hoặc giữ tính tiền; xác nhận `CASH` với `EXACT`/`UNDERPAID`/`OVERPAID`, lý do bắt buộc khi thiếu/thừa; xác nhận `ABANDONED_UNPAID`; transaction khóa session, tạo `Payment` unique theo phiên và đóng phiên (`closedAt`, `closeReason`, `closedByMembershipId`, `closeNote`), tự đóng service request còn mở.
- Gia cố khóa session trong tạo món/đổi trạng thái/huỷ món để không có mutation chen ngang sau khi đóng; chặn món mới sau đóng; mở rộng realtime event phiên đóng/thanh toán (không gửi dữ liệu tiền cho Kitchen); Guest xử lý trạng thái phiên đã đóng; Staff UI checkout + xử lý món chưa giao.
- Exit: test thanh toán đóng phiên, một payment/phiên, không nhận món sau đóng, race đóng phiên với tạo/đổi món, lý do thiếu/thừa, Kitchen bị chặn, `ABANDONED_UNPAID` không tạo payment; UI live checkout Guest/Staff chạy được; lint/typecheck/test đợt pass.

### Đợt 3 — VietQR thủ công

- Migration nullable `payment_qrs.transfer_reported_at` + cập nhật Prisma schema/client (chạy migration trên Neon khi có xác nhận); API cấu hình `restaurant_payment_accounts` Owner-only; sinh QR đúng số tiền + `payment_reference`, versioning/vô hiệu QR cũ khi bill đổi trong transaction; Guest xem QR và báo đã chuyển (idempotent, lưu timestamp); Staff đối chiếu, xác nhận `VIETQR` dùng cùng luồng đóng phiên; realtime cập nhật trạng thái QR/báo chuyển.
- UI Owner cấu hình tài khoản nhận tiền trong `/manage/settings`; UI Guest hiển thị QR + trạng thái chờ xác nhận; UI Staff hiển thị QR/báo chuyển và xác nhận.
- Exit: test quyền cấu hình (Employee bị chặn), QR đúng amount/reference, sinh lại vô hiệu QR cũ, báo chuyển lưu bền sau reload, xác nhận `VIETQR` đóng phiên, QR không hợp lệ/không có tài khoản bị chặn; UI live chạy được; lint/typecheck/test đợt pass.

### Đợt 4 — Báo cáo Owner

- API báo cáo read-only chỉ Owner: doanh thu theo ngày theo `amount_received_vnd` và múi giờ `Asia/Ho_Chi_Minh`, tổng doanh thu, số phiên, top món, phiên đang mở/đơn chờ, tách `EXACT`/`UNDERPAID`/`OVERPAID`/`ABANDONED_UNPAID`; phân quyền Owner-only ở backend, chặn Employee/Kitchen khỏi dashboard báo cáo và chuyển home Employee sang `/manage/orders`.
- Thay dashboard mock bằng query/API thật, giữ loading/empty/error state, bộ lọc khoảng ngày; chốt định nghĩa top món/số phiên ở đầu đợt nếu cần.
- Exit: test phân quyền (Employee/Kitchen bị chặn, tenant isolation), số liệu khớp fixture exact/under/over/abandoned, biên ngày theo `Asia/Ho_Chi_Minh`, trạng thái rỗng; UI live Owner dashboard chạy được; lint/typecheck/test đợt pass.

### Đợt 5 — Audit, quota & hoàn tất M4

- Ghi `audit_logs` cho thay đổi món/bàn (ai, lúc nào, trước/sau) trong cùng transaction với mutation; API/UI xem audit tối thiểu cho Owner (panel/tab lịch sử, chốt vị trí khi vào đợt).
- Quota cứng bàn/món: đếm mục đang hoạt động theo BR-083, đọc `restaurant_limits` (mặc định 30 bàn/60 món), kiểm tra trong transaction khi tạo hoặc kích hoạt lại, chặn và thông báo số cụ thể; Owner xem hạn mức read-only; Employee không xem hạn mức.
- Exit: test quota tại biên, kích hoạt lại mục `HIDDEN`/`INACTIVE`, race tạo đồng thời, thông báo số cụ thể, audit ghi đủ old/new và quyền xem; chạy full e2e (`--runInBand`, baseline hiện 26/26), web production build (baseline 32 pages), lint/typecheck/Prettier; cập nhật `.zen` và tổng kết M4.

## Rủi ro và cách xử lý

- **Rủi ro transaction tiền/đóng phiên:** race giữa xác nhận thanh toán và tạo/đổi/huỷ món hoặc service request để lại dữ liệu sai. Giảm thiểu: khóa session `FOR UPDATE` trong mọi mutation liên quan, kiểm tra lại trạng thái phiên trong transaction, unique `payments.session_id`, tính `amountDueVnd` server-side và chốt snapshot; test race ở đợt 2.
- **Rủi ro trùng yêu cầu/QR:** partial unique đã có trong migration nhưng chưa khai báo trong Prisma schema nên dễ tạo lỗi thô hoặc bản ghi trùng khi bấm nhanh. Giảm thiểu: vẫn dựa vào DB unique, bắt lỗi constraint và trả bản ghi hiện có/`409` đúng ngữ cảnh; test race tạo đồng thời; transaction khi sinh QR/version.
- **Rủi ro bảo mật/phân quyền:** lộ doanh thu/thanh toán cho Kitchen, lộ dữ liệu chéo tenant, Guest thao tác phiên khác. Giảm thiểu: kiểm tra role/tenant ở service/repo, dùng `GuestSessionGuard`, không emit payment cho kitchen room, ẩn báo cáo/hạn mức khỏi role không phù hợp, test HTTP và realtime.
- **Rủi ro tiền và múi giờ:** sai số thực nhận, làm tròn, hoặc lệch ngày do UTC. Giảm thiểu: tiền `integer` VND, phân loại và lý do kiểm tra server-side, mọi biên ngày dùng `Asia/Ho_Chi_Minh`, test mốc nửa đêm.
- **Rủi ro migration:** thêm cột vào bảng đang dùng; migration additive nullable, cần xác nhận trước khi chạy Neon, cập nhật Prisma client và tài liệu schema nếu lệch. Khôi phục: cột nullable không ảnh hưởng dữ liệu cũ.
- **Rủi ro scope creep:** M4 nhiều mục P/S dễ phình. Giảm thiểu: khóa phạm vi đã chốt, đợt nào chỉ làm đợt đó, không gộp accounts CRUD/cấu hình ngưỡng/báo cáo nâng cao.
- **Rủi ro dữ liệu/e2e:** Neon có thể lỗi 500 tạm thời; fixture phải random và cleanup sau suite; chạy `--runInBand`, không để lại phiên mở chặn suite.

## Kiểm chứng và bằng chứng

- **Đợt 1 — Service request & realtime (2026-12-20):** đã triển khai trên nhánh `feat/service-payment-report` (commit local theo đợt, chưa push; một PR tổng sau khi xong M4): shared schema/event realtime; API guest/staff service requests với unique constraint idempotent, state machine, timestamps, tenant/role guard; BFF/query hooks/realtime client; panel Guest trong `/guest/orders` và panel Staff trong `/manage/orders`; test e2e `service-requests.e2e-spec.ts`.
  - Kiểm chứng: `pnpm --filter @seatly/shared build` pass; `pnpm --filter @seatly/api lint`, `typecheck`, `test` pass (unit 1/1); `pnpm --filter @seatly/web lint`, `typecheck`, `test` pass (web unit 5/5); `pnpm --filter @seatly/api test:e2e --runTestsByPath test/service-requests.e2e-spec.ts --runInBand` pass 3/3 sau lần rerun (lần đầu gặp Neon `ErrorEvent` 500 tạm thời khi mở phiên, giống lỗi transient đã ghi nhận ở M3); UI live Chrome DevTools pass luồng Guest Bàn 3 mở phiên/gửi/cập nhật/huỷ yêu cầu và Staff Owner Quán B thấy queue realtime/nhận/hoàn tất; đã dọn 2 service request và 1 session thử nghiệm khỏi dữ liệu demo.
  - Rà soát `$impeccable` (context + polish): bỏ shadow tùy ý/ghost card ở panel Guest, chuyển panel Staff sang Card + divider thay vì các card lồng nhau, thêm loading skeleton và empty/error state rõ nghĩa, gộp tên khách trùng tên bàn bằng `getGuestDisplayLabel`, cập nhật copy mô tả trang Đơn hàng; chuẩn hoá badge/timestamp về `text-xs` theo DESIGN.md sau khi detector chỉ báo advisory font-size ngoài type ramp; đã kiểm tra lại desktop/mobile, light/dark, loading/active/acknowledged trên Chrome DevTools.
- **Đợt 2 — Bill, thanh toán tiền mặt, đóng phiên & `ABANDONED_UNPAID` (2026-12-20):** đã triển khai `routes/checkout` + shared schema/realtime event (`payment.confirmed`, `session.closed`), khóa session trong `orders.repo.ts` `transitionItem`, BFF/query hooks, dialog `CheckoutSessionDialog` trong `/manage/orders`, trạng thái phiên đóng phía Guest; commit local theo đợt.
  - Kiểm chứng: `pnpm --filter @seatly/shared build` pass; API lint/typecheck/test pass; web lint/typecheck/test pass (6/6); e2e `checkout.e2e-spec.ts` pass 4/4 sau rerun (lần đầu gặp Neon `ErrorEvent` 500 tạm thời); regression e2e `order-kitchen.e2e-spec.ts` + `service-requests.e2e-spec.ts` pass 8/8; UI live Chrome DevTools pass luồng Staff mở dialog Thanh toán & đóng phiên cho Bàn 3 (bill 2 món/185.000đ, cảnh báo 3 món chưa giao, nested dialog huỷ món mở đúng, nhập 180.000đ hiện thiếu 5.000đ và bắt buộc lý do, xác nhận UNDERPAID đóng phiên) và Guest `/guest/orders` hiển thị “Phiên bàn đã kết thúc”; đã dọn 1 payment và 1 session thử nghiệm khỏi dữ liệu demo.
- **Đợt 3 — VietQR thủ công (2026-12-20):** đã triển khai migration `20261220000000_add_payment_qr_transfer_reported_at` (đã chạy `prisma migrate deploy` trên Neon), API cấu hình tài khoản nhận tiền Owner-only, sinh/reuse/regenerate QR VietQR với version + vô hiệu QR khi bill đổi/đóng phiên, báo chuyển khoản phía Guest, xác nhận thanh toán `VIETQR`, realtime `payment.qr.changed`, BFF/query hooks, UI tab “Nhận tiền” trong `/manage/settings`, chọn phương thức/VietQR trong `CheckoutSessionDialog`, panel QR + nút báo chuyển phía Guest. Commit `2e69223`.
  - Kiểm chứng: `pnpm --filter @seatly/shared build` pass; API/web lint/typecheck pass; API unit 1/1; web unit 7/7; e2e `checkout.e2e-spec.ts` pass 7/7 (gồm cấu hình nhận tiền, tạo/reuse/regenerate QR, báo chuyển, realtime event, xác nhận VIETQR); regression e2e `order-kitchen.e2e-spec.ts` + `service-requests.e2e-spec.ts` pass 8/8. UI live Chrome DevTools: Owner Quán B mở tab Nhận tiền thấy cấu hình seed; Staff tạo QR VietQR trong checkout (130.000đ, nội dung `SLC7064641F7C4`), Guest thấy QR trong `/guest/orders` và báo đã chuyển khoản, Staff thấy trạng thái đã báo và xác nhận chuyển khoản đóng phiên, Bàn 3 biến mất khỏi danh sách đang phục vụ. Đã dọn 1 QR + 1 payment + 1 session thử nghiệm khỏi dữ liệu demo.
  - Rà soát `$impeccable` (polish): giữ layout Card/divider, cải thiện header panel QR Guest để badge không rơi dòng, dùng trạng thái chọn phương thức tương phản tốt hơn thay vì nền primary chữ trắng, giữ hệ token/radius/typography hiện có; detector lần cuối trả về rỗng.
- **Đợt 4 — Báo cáo Owner (2026-12-20):** đã triển khai shared schema `reports` + module API `GET /reports/overview?from=YYYY-MM-DD&to=YYYY-MM-DD` chỉ Owner, BFF `/api/reports/overview`, query hook, thay dashboard mock bằng dữ liệu thật (lọc khoảng ngày theo giờ Việt Nam, summary thực nhận/phiên đóng/phiên mở/món chờ bếp, đối soát `EXACT`/`UNDERPAID`/`OVERPAID`/`ABANDONED_UNPAID`, biểu đồ doanh thu ngày và top món, loading/empty/error/refresh); chuyển home Employee sang `/manage/orders`, ẩn Tổng quan khỏi menu Employee và siết `/manage/dashboard` chỉ Owner. Commit `d668146`.
  - Kiểm chứng: `pnpm --filter @seatly/shared build` pass; API/web lint/typecheck pass; API unit 1/1; web unit 7/7; e2e mới `reports.e2e-spec.ts` pass 6/6 (chặn chưa đăng nhập/Employee/Kitchen, số liệu khớp fixture exact/under/over/abandoned, biên ngày `Asia/Ho_Chi_Minh` lúc 00:00 và 23:59:59.999, tenant isolation, kỳ rỗng, query lỗi 422). UI live Chrome DevTools: Owner Quán B thấy trạng thái rỗng hôm nay, chọn “7 ngày qua” thấy doanh thu thực nhận 100.000đ, 1 phiên đóng, 1 phiên mở, 1 món chờ bếp, đối soát, biểu đồ doanh thu 16/12 và top món Trà chanh/Phở bò; kiểm tra desktop/mobile, light/dark; Employee `/` và `/manage/dashboard` đều chuyển `/manage/orders`, menu không còn Tổng quan.
  - Rà soát `$impeccable`: giữ token/radius/typography Seatly (The Table Order Slip), gom 4 chỉ số vào một summary band có hairline thay vì 4 card rời, đối soát dùng `<dl>` theo nhãn rõ nghĩa, sửa tooltip top món sang tiếng Việt và định dạng trục tiền gọn (`100k ₫`), đóng date picker sau khi chọn preset; detector toàn bộ file dashboard trả về rỗng.
- **Đợt 5 — Guardrail: audit, quota & hoàn tất M4 (2026-12-20):** đã triển khai shared schema `audit`/`limits`; API `GET /audit-logs` Owner-only (lọc `entityType`/`entityId`/`limit`) và `GET /settings/limits` Owner-only; ghi audit `CREATE`/`UPDATE`/`STATUS_CHANGE` cho món/tuỳ chọn/bàn trong cùng transaction (old/new JSONB, actor membership/role; xoá tuỳ chọn ghi `UPDATE` với `newValues = null`); quota bàn/món đọc `restaurant_limits` mặc định 30/60/8, khóa restaurant row `FOR NO KEY UPDATE` trong transaction, chặn tạo/kích hoạt lại bàn-món (`HIDDEN`/`INACTIVE` không tính, `SOLD_OUT` tính), lỗi `409` nêu số cụ thể; BFF/query hooks; tab Owner-only `Hạn mức` và `Lịch sử` trong `/manage/settings`, invalidation limits/audit sau mutation. Commit `a7b5b70`.
  - Kiểm chứng đợt 5: `pnpm --filter @seatly/shared build` pass; API/web lint/typecheck pass; API unit 1/1; web unit 7/7; e2e mới `guardrails.e2e-spec.ts` pass 6/6 sau bổ sung kiểm tra khóa đồng thời; regression `menu-tables.e2e-spec.ts` pass 8/8; `pnpm --filter @seatly/web build` pass (39 static/route outputs, baseline 32); Prettier check trên file thay đổi. UI live Chrome DevTools: Owner Quán B mở tab `Hạn mức` thấy 10/30 bàn, 10/60 món, 2/8 nhân viên; tab `Lịch sử` rỗng ban đầu; tạo/cập nhật/ngừng 1 bàn thử nghiệm qua BFF thấy 3 log kèm actor và giá trị trước/sau; đã dọn 3 audit log + 1 bàn khỏi dữ liệu demo; Employee chỉ thấy 3 tab Hồ sơ/Bảo mật/Giao diện và API limits/audit trả 403.
  - Rà soát `$impeccable`: tab Owner-only, meter hạn mức dùng progressbar có nhãn, lịch sử dùng `<dl>` tóm tắt trường thay đổi, có empty/loading/error states, override hover nút outline sang `bg-muted` để tránh chữ trắng trên accent; detector rỗng.
- **Review PR #25, arbiter & merge (2026-12-20):** đã chạy `/review-change` và dùng `$ai-review-arbiter` đánh giá finding; xử lý F-001..F-013 trong các commit `6b7d141`, `397ecff`, `d7049ec`, `fb31d9f` (QR invalidated khi đổi tài khoản, giữ đối soát báo chuyển, bill snapshot `billVersion`, chặn overflow tiền, đồng bộ realtime checkout từ `/manage/tables`, xử lý token terminal Guest, khóa `FOR NO KEY UPDATE`). PR #25 merge vào `dev` tại merge commit `b7fba2c`; CI và Vercel xanh.
  - Kiểm chứng cuối M4: shared build, API/web lint, typecheck, unit test pass (API 1/1, web 7/7); full e2e `pnpm --filter @seatly/api test:e2e --runInBand` pass **53/53** (9 suites); `pnpm --filter @seatly/web build` pass **39** route/static outputs; Prettier pass trên toàn bộ file thay đổi; UI live Chrome DevTools pass các luồng thanh toán/đóng phiên/QR/báo cáo/audit/hạn mức; fixture thử nghiệm đã dọn.
- **Follow-up ngoài M4:** quản lý tài khoản nhân viên và quota nhân viên (`P`), cấu hình ngưỡng nghiệp vụ/capacity, báo cáo nâng cao, webhook/đối soát tự động/hoàn tiền. Không có handoff riêng.
- **Cập nhật sau M4 (2026-12-20):** M5 đã xong 3 đầu việc đầu tiên (e2e demo, reset demo, realtime/lỗi phổ biến, benchmark API nhẹ); `dev` cũng đã merge PR #24 upload ảnh món (UploadThing) và #26 `EmailService` (Resend) + template OTP; xem [m5-hardening](../m5-hardening/m5-hardening.md) và [roadmap](../../../knowledge/product/roadmap-implementation.md).
- **Kế hoạch kiểm chứng mỗi đợt:** `pnpm --filter @seatly/shared build` (khi sửa shared), `pnpm --filter @seatly/api lint`, `typecheck`, `test`, e2e đúng file/target của đợt; `pnpm --filter @seatly/web lint`, `typecheck`; UI live Chrome DevTools cho luồng Guest/Staff/Owner liên quan; dọn fixture sau khi chạy.
- **Kế hoạch kiểm chứng cuối M4:** full e2e `pnpm --filter @seatly/api test:e2e --runInBand` (baseline 26/26), `pnpm --filter @seatly/web build` (baseline 32 static pages), Prettier; cập nhật roadmap, task dossier và `TASKS.md`.

## Danh mục artifact

Chưa có task artifact riêng; các tài liệu dưới đây là nguồn kiến thức được task tham chiếu.

| File                                                                                                        | Loại      | Ngày       | Ghi chú                                                    |
| ----------------------------------------------------------------------------------------------------------- | --------- | ---------- | ---------------------------------------------------------- |
| [roadmap-implementation.md](../../../knowledge/product/roadmap-implementation.md)                           | knowledge | 2026-12-20 | Phạm vi và điều kiện thoát M4                              |
| [reference-feature-catalog.md](../../../knowledge/product/reference-feature-catalog.md)                     | knowledge | 2026-12-20 | Mức ưu tiên `M`/`P`/`S` cho M4                             |
| [reference-frontend-pages.md](../../../knowledge/product/reference-frontend-pages.md)                       | knowledge | 2026-12-20 | Hiện trạng và khoảng trống page M4                         |
| [rules-business-rules.md](../../../knowledge/domain/rules-business-rules.md)                                | knowledge | 2026-12-20 | BR-055..059, BR-065..073, BR-080..086, BR-095..100, BR-103 |
| [use-cases-core-flows.md](../../../knowledge/domain/use-cases-core-flows.md)                                | knowledge | 2026-12-20 | UC-03, UC-04, UC-05, UC-07                                 |
| [decisions-business-log.md](../../../knowledge/domain/decisions-business-log.md)                            | knowledge | 2026-12-20 | D-019, D-021, D-029, D-031, D-035                          |
| [schema-service-payment-audit.md](../../../knowledge/architecture/database/schema-service-payment-audit.md) | knowledge | 2026-12-20 | Schema service request, payment, QR, audit, quota          |
| [schema-sessions.md](../../../knowledge/architecture/database/schema-sessions.md)                           | knowledge | 2026-12-20 | `payment_reference`, trạng thái/lý do đóng phiên           |
| [schema-identity-tenancy.md](../../../knowledge/architecture/database/schema-identity-tenancy.md)           | knowledge | 2026-12-20 | Tài khoản nhận tiền, settings, limits                      |
| [pattern-nestjs-websockets.md](../../../knowledge/nestjs/pattern-nestjs-websockets.md)                      | knowledge | 2026-12-20 | Pattern gateway, room, auth Socket.IO                      |

## Liên kết

- Kiến thức (`knowledge/`): [Roadmap](../../../knowledge/product/roadmap-implementation.md), [Feature catalog](../../../knowledge/product/reference-feature-catalog.md), [Frontend pages](../../../knowledge/product/reference-frontend-pages.md), [Business rules](../../../knowledge/domain/rules-business-rules.md), [Use cases](../../../knowledge/domain/use-cases-core-flows.md), [Schema service/payment/audit](../../../knowledge/architecture/database/schema-service-payment-audit.md)
- Nghiên cứu (`research/`): không
- Tài nguyên dùng chung (`shared/`): không

## Lịch sử trạng thái

| Ngày       | Từ     | Đến    | Lý do                                                                                                                                                                                                                                     |
| ---------- | ------ | ------ | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 2026-12-20 | —      | active | Tạo dossier sau khi thống nhất phạm vi M + P cốt lõi, quota bàn/món, migration `transfer_reported_at`, chia 5 đợt và nhịp nhánh + PR riêng từng đợt                                                                                       |
| 2026-12-20 | active | active | Hoàn tất đợt 1 — Service request & realtime trên nhánh `feat/service-requests` (API/UI/realtime/test/UI live); chờ review/merge trước đợt 2                                                                                               |
| 2026-12-20 | active | active | Chuyển sang nhịp Git một nhánh M4 `feat/service-payment-report`, commit theo đợt, một PR tổng cuối M4 rồi chạy `/review-change` + `$ai-review-arbiter`; bắt đầu đợt 2                                                                     |
| 2026-12-20 | active | active | Hoàn tất đợt 2 — Bill, thanh toán tiền mặt, đóng phiên & `ABANDONED_UNPAID` (API/UI/realtime/e2e/UI live); chuyển sang đợt 3 — VietQR thủ công                                                                                            |
| 2026-12-20 | active | active | Hoàn tất đợt 3 — VietQR thủ công (migration, API/UI/realtime/e2e/UI live/`$impeccable`); chưa commit để người dùng xem diff; chuyển sang đợt 4 — Báo cáo Owner                                                                            |
| 2026-12-20 | active | active | Hoàn tất đợt 4 — Báo cáo Owner (API/UI/e2e/UI live/`$impeccable`, chuyển home Employee); chưa commit để người dùng xem diff; chuyển sang đợt 5 — Audit, quota & hoàn tất M4                                                               |
| 2026-12-20 | active | active | Hoàn tất đợt 5 — Audit, quota bàn/món & hoàn tất triển khai/kiểm chứng M4 (e2e 47/47, web build 39 outputs, UI live/`$impeccable`); giữ diff chưa commit, chờ người dùng review rồi commit + PR tổng với review workflow                  |
| 2026-12-20 | active | done   | Chạy `/review-change` + `$ai-review-arbiter`, xử lý F-001..F-013 (commit `6b7d141`..`fb31d9f`), merge PR #25 vào `dev` tại `b7fba2c`; full e2e 53/53 (9 suites), web build 39 routes, lint/typecheck/unit/Prettier/CI/Vercel/UI live pass |

## Kết quả

M4 đạt gate ngày 2026-12-20: luồng phục vụ chạy trọn từ QR → gọi món → bếp → gọi nhân viên/yêu cầu bill → lập bill → thanh toán tiền mặt hoặc VietQR thủ công → đóng phiên → báo cáo Owner; bổ sung audit món/tuỳ chọn/bàn, quota bàn/món trong transaction và các tab Owner-only trong `/manage/settings`. Review PR #25 đã xử lý F-001..F-013; CI/Vercel xanh, full e2e 53/53 (9 suites), web production build 39 route/static outputs, lint/typecheck/unit/Prettier/UI live pass; PR #25 đã merge vào `dev` tại `b7fba2c`. Follow-up ngoài M4: quản lý tài khoản/quota nhân viên (`P`), cấu hình ngưỡng nghiệp vụ, báo cáo nâng cao và webhook/đối soát tự động.

## Danh sách kiểm tra khi đóng task

- [x] Mục tiêu và kết quả đã được ghi lại.
- [x] Các tuyên bố quan trọng đã được phân loại.
- [x] Bằng chứng hoàn thành khớp với tuyên bố và đã được liên kết.
- [x] Các năng lực còn thiếu và điểm chưa rõ đã được ghi lại.
- [x] Trạng thái bàn giao đã được ghi lại (PR #25 đã merge vào `dev` tại `b7fba2c`).
- [x] Các vấn đề mở và rủi ro còn lại đã được liệt kê.
- [x] Không cần handoff riêng; task đã ghi đủ trạng thái và follow-up.
- [x] Các knowledge, research và shared resource liên quan đã được liên kết.
- [x] Task đã được chuyển sang đúng thư mục trạng thái (`tasks/done/`).
- [x] `TASKS.md` đã được cập nhật.
