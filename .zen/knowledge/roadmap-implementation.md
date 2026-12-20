---
title: Lộ trình triển khai Seatly
type: knowledge
status: active
updated: 2026-12-20
---

# Lộ trình triển khai Seatly

> TL;DR: Roadmap cho giai đoạn implementation, tối ưu cho demo sản phẩm solo. MVP là một quán chạy trọn một lượt phục vụ từ QR đến thanh toán và báo cáo doanh thu mỏng. Lộ trình chia M0–M5, mỗi phase có điều kiện thoát; chưa gán deadline tuần. Danh mục tính năng chi tiết theo nhóm và thang ưu tiên M/P/S/F nằm ở [reference-feature-catalog.md](reference-feature-catalog.md).

## 1. Mục tiêu và giả định

- Mục tiêu: demo sản phẩm, không phải pilot production.
- Nguồn lực: một người làm solo 100%; không có frontend/QA riêng.
- MVP gồm service request và báo cáo doanh thu cơ bản ở mức mỏng.
- Nguồn nghiệp vụ hiện tại: `.zen/knowledge/domain/` và schema rev2 21 bảng.
- Tài liệu `docs` trên các nhánh `main`, `dev`, `staging` chỉ dùng để tham khảo cách chia sprint và danh sách màn hình; schema, trạng thái và role cũ không dùng làm nguồn.
- Chưa gán tuần. Độ lớn S/M/L chỉ để xếp thứ tự, không phải cam kết thời gian: S = nhỏ, M = vừa, L = lớn.

## 2. Định nghĩa MVP

> MVP là một quán chạy trọn một lượt phục vụ từ lúc khách quét QR đến lúc đóng phiên và xem doanh thu, trên dữ liệu seed, với 2–3 tenant kiểm thử cô lập.

Đây là một vertical slice chạy được end-to-end, không phải bản demo chỉ có màn hình.

| Nhóm                  | Trong MVP                                                                              | Để sau                                                       |
| --------------------- | -------------------------------------------------------------------------------------- | ------------------------------------------------------------ |
| Danh tính và tenant   | Owner, Employee, Kitchen đăng nhập; membership; role guard; tenant isolation           | PlatformAdmin, multi-branch, subscription                    |
| Thực đơn và bàn       | Danh mục, món, tuỳ chọn phẳng, giá, prep time, `ACTIVE`/`SOLD_OUT`/`HIDDEN`; bàn và QR | Sort order nâng cao, category active, QR rotation/anti-abuse |
| Phiên và khách        | QR mở hoặc join đúng phiên; tên hiển thị; cảnh báo phiên dài; gọi món nhiều đợt        | Chuyển bàn, gộp bàn, tách bill                               |
| Đơn và bếp            | Batch/item, snapshot, idempotency; hàng đợi `due_at`; state machine món; realtime      | Cờ gấp nâng cao, ca bếp, ETA tự hiệu chỉnh                   |
| Dịch vụ và thanh toán | Gọi nhân viên, yêu cầu bill; bill; tiền mặt/VietQR thủ công; đóng phiên                | Webhook, hoàn tiền, QR versioning đầy đủ                     |
| Báo cáo và guardrail  | Doanh thu ngày, phiên mở, đơn chờ, top món; audit tối thiểu; quota cơ bản              | 8 nhóm báo cáo đầy đủ, audit before/after toàn diện          |

**Demo nghiệm thu MVP:** quán B có 10 bàn; Owner tạo 3 danh mục, 10 món, 10 bàn; Guest quét QR bàn 3, gọi 2 đợt; Kitchen nhận, làm, báo xong; Employee giao món, xử lý gọi nhân viên, đóng phiên, thu tiền mặt; Owner thấy doanh thu ngày.

## 3. Nguyên tắc thực thi

- Làm vertical slice trước, mở rộng sau. Mỗi phase phải có một luồng chạy được, không làm đủ màn hình nhưng không nối được API.
- Backend-first cho mỗi slice; frontend chỉ đủ để demo, chưa polish UI.
- Gate rõ: phase sau chỉ bắt đầu khi exit criteria của phase trước đạt.
- Test quy tắc nghiệp vụ quan trọng ngay khi làm: một phiên mở mỗi bàn, state machine món, thanh toán đóng phiên, cô lập tenant.
- Dùng seed data và demo script từ sớm; không chờ đến cuối mới ghép luồng.
- Solo thì tuần tự hóa: schema → API → UI → realtime → test; không mở nhiều workstream song song.

## 4. Roadmap M0–M5

Bảng dưới đây cho biết thứ tự phase, kết quả chính và điều kiện thoát. Phase sau chỉ bắt đầu khi phase trước đạt gate.

| Phase                                 | Kết quả chính                                                                                                                                      | Điều kiện thoát                                                     | Độ lớn |
| ------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------- | ------ |
| **M0 — Chốt nền tảng**                | Chốt `business-analysis`; xử lý các `OQ-DB` chính; chốt vị trí và materialize `schema.prisma`; scaffold monorepo NestJS/Next.js; seed; CI skeleton | `prisma validate` pass; app boot; seed chạy; test tenant skeleton   | M      |
| **M1 — Danh tính và tenant**          | Auth, refresh token, membership, role guard, tenant scoping, staff shell                                                                           | Owner/Employee/Kitchen đăng nhập được; truy cập chéo tenant bị chặn | M      |
| **M2 — Thực đơn, bàn, QR**            | CRUD danh mục/món/tuỳ chọn; bàn và QR; mở/join phiên; guest menu                                                                                   | Quét QR mở đúng phiên và đúng menu                                  | M      |
| **M3 — Order và Kitchen**             | Batch/item, snapshot, idempotency; hàng đợi bếp; state machine; realtime; guest tracking                                                           | Một đơn chạy hết luồng khách → bếp → trạng thái realtime            | L      |
| **M4 — Dịch vụ, thanh toán, báo cáo** | Service request; bill; tiền mặt/VietQR; đóng phiên; báo cáo mỏng; audit/quota                                                                      | Chạy trọn lượt phục vụ và xem doanh thu                             | L      |
| **M5 — Hardening và demo**            | E2E, seed demo, xử lý lỗi, hiệu năng cơ bản, README/demo script, đóng gói repo                                                                     | Demo script pass; không còn P0/P1; tài liệu chạy đủ                 | M      |

### 4.1. Trạng thái milestone

Bảng dưới đây là nơi theo dõi tiến độ tổng thể; cập nhật trạng thái khi một milestone đạt gate.

| Milestone                         | Trạng thái     | Ghi chú                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                               |
| --------------------------------- | -------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| M0 — Chốt nền tảng                | Hoàn thành     | Đạt gate 2026-12-16: đóng `business-analysis`, chốt OQ-DB, schema validate, migration/seed trên Neon `seatly_db`, tenant e2e pass                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                     |
| M1 — Danh tính và tenant          | Hoàn thành     | Đạt gate 2026-12-16: backend auth + frontend BFF/HttpOnly cookie, staff shell, route guard/menu role; test HTTP e2e auth/role/tenant pass (13/13 e2e) và Next.js production build pass. Xác minh 403/404 chéo tenant trên resource nghiệp vụ thuộc M2 khi có endpoint đầu tiên; follow-up `medium` ghi trong task                                                                                                                                                                                                                                                                                                                                                                                                                                     |
| M2 — Thực đơn, bàn, QR            | Hoàn thành     | Đạt gate 2026-12-18: CRUD danh mục/món/tuỳ chọn, bàn + QR tĩnh, mở/join phiên theo QR/staff, guest menu lọc `HIDDEN`/đánh dấu `SOLD_OUT`, cảnh báo phiên dài; e2e 21/21 (M2 8/8) gồm cross-tenant 404, Next build 27 pages và UI live Chrome DevTools. Chuyển bàn (P) và chặn order `SOLD_OUT` thuộc M3/M4                                                                                                                                                                                                                                                                                                                                                                                                                                            |
| M3 — Order và Kitchen             | Hoàn thành     | Đạt gate 2026-12-19: order batch/item snapshot + idempotency, state machine + lịch sử + lock, hàng đợi bếp theo `dueAt`, Socket.IO room theo tenant/session, guest tracking/reconnect; UI `/guest/menu`, `/guest/orders`, `/manage/kitchen`, `/manage/orders`; web production build 32 pages, full e2e 26/26 (5 suites), lint/typecheck/unit pass, UI live Chrome DevTools; review PR #23 đã xử lý F-001..F-006/M-001/M-002 và merge vào `dev` tại `f0c4ed0` (2026-12-20). Các mục `P` và bổ sung `/manage/tables` để sau                                                                                                                                                                                                                             |
| M4 — Dịch vụ, thanh toán, báo cáo | Hoàn thành     | Đạt gate 2026-12-20: đợt 1 — Service request & realtime, đợt 2 — Bill/tiền mặt/đóng phiên & `ABANDONED_UNPAID`, đợt 3 — VietQR thủ công, đợt 4 — Báo cáo Owner, đợt 5 — Audit (món/tuỳ chọn/bàn) & quota bàn/món; review PR #25 kèm `/review-change` + `$ai-review-arbiter` xử lý F-001..F-013, merge vào `dev` tại `b7fba2c`; full e2e 53/53 (9 suites), web production build 39 routes, lint/typecheck/unit/Prettier/CI/Vercel/UI live pass. Follow-up ngoài M4: quản lý tài khoản + quota nhân viên (`P`), cấu hình ngưỡng nghiệp vụ, báo cáo nâng cao                                                                                                                                                                                             |
| M5 — Hardening và demo            | Đang thực hiện | Đã xong 3 đầu việc đầu tiên (2026-12-20, commit `b08cf17` trên `dev`): e2e luồng demo chính (`demo-flow.e2e-spec.ts`) + `db:reset-demo` chạy thử trên Neon, retry realtime khi online trở lại + xử lý lỗi phổ biến, script benchmark API nhẹ kèm số đo. Chưa có một lần full e2e 54/54 liền mạch do Neon transient; từng suite lỗi rerun pass. Còn 2 đầu việc chờ chuẩn bị/trao đổi: README/demo script/ảnh chụp màn hình và đóng gói repo/public release. Ngoài roadmap gốc, `dev` đã merge PR #24 (UploadThing upload ảnh món) và #26 (Resend EmailService + React Email OTP template); tài liệu kiến trúc/reference đã cập nhật; web build hiện tại 40 route/static outputs. Dossier: [m5-hardening](../tasks/active/m5-hardening/m5-hardening.md) |

### 4.2. Phân loại tính năng theo mức ưu tiên

Danh mục từng tính năng, ghi chú quyết định/quy tắc và mapping phase chi tiết nằm ở [reference-feature-catalog.md](reference-feature-catalog.md). Thang ưu tiên dùng thống nhất cho mọi nhóm:

| Mức | Tên                 | Ý nghĩa                                                   | Khi deadline gấp           |
| --- | ------------------- | --------------------------------------------------------- | -------------------------- |
| `M` | Bắt buộc phải có    | Thuộc MVP core/demo nghiệm thu                            | Không cắt                  |
| `P` | Ưu tiên             | Nên có trong MVP mở rộng hoặc ngay sau core               | Cắt nếu không đủ thời gian |
| `S` | Nên phát triển thêm | Sau MVP; tăng độ hoàn thiện/giá trị sử dụng               | Không làm trước `M`        |
| `F` | Tương lai xa        | Ngoài phạm vi hiện tại; cần quyết định/schema/hạ tầng mới | Chỉ làm sau quyết định mới |

Các nhóm chức năng được bao phủ: nền tảng, dữ liệu & vận hành; danh tính, tenant & phân quyền; thực đơn & quản lý món; bàn & QR; phiên phục vụ & khách; gọi món, bếp & realtime; yêu cầu dịch vụ; thanh toán & đóng phiên; báo cáo, cấu hình quán, audit & hạn mức; giao diện theo vai trò & trải nghiệm; demo, chất lượng & bàn giao. Trọng tâm M và các mục P/S/F của từng nhóm nằm trong danh mục chi tiết.

## 5. Nội dung từng phase

### M0 — Chốt nền tảng

- Review năm tài liệu nghiệp vụ và đóng `business-analysis` nếu nội dung ổn.
- Chốt các điểm chặn schema: `users.password_hash`, `sessions.opened_at`, `order_items.created_at`, lý do từ chối/huỷ, audit before/after, unique idempotency, unique QR còn hiệu lực, format `payment_reference`.
- Chốt vị trí schema: `prisma/schema.prisma` tạm hoặc `apps/api/prisma/schema.prisma` sau scaffold; materialize từ DBML và các bổ sung đã chốt; chạy `prisma validate`.
- Scaffold monorepo Turborepo + pnpm; `apps/api` NestJS, `apps/web` Next.js.
- Seed 2–3 quán, 30 bàn mỗi quán, món, tuỳ chọn, phiên, đơn mẫu.
- Dựng CI tối thiểu: lint, typecheck, unit test; chưa cần E2E.

### M1 — Danh tính và tenant

- Auth staff: login, logout, refresh token; lưu hash; TTL/rotation theo quyết định ở M0.
- Membership, role guard cho Owner/Employee/Kitchen; tenant lấy từ membership, không tin `restaurantId` client gửi.
- App shell cho staff; route guard; phân quyền menu theo role.
- Test: đăng nhập đúng/sai, role bị chặn, truy cập chéo tenant trả 403/404.

### M2 — Thực đơn, bàn, QR

- CRUD danh mục, món, tuỳ chọn phẳng; giá, prep time, `ACTIVE`/`SOLD_OUT`/`HIDDEN`.
- CRUD bàn, QR token; xem trước/in QR.
- Mở phiên bằng QR hoặc staff; join phiên đang mở; tên hiển thị; cảnh báo phiên dài.
- Guest menu: danh mục, món, tuỳ chọn, trạng thái bán.
- Test: QR đúng bàn, một phiên mở mỗi bàn, món `SOLD_OUT` không đặt được.

### M3 — Order và Kitchen

- Tạo batch/item, snapshot tên/giá/tuỳ chọn/ghi chú; idempotency key.
- State machine món: `PENDING → ACCEPTED → PREPARING → READY → SERVED`; `REJECTED`/`CANCELLED` đúng quyền.
- Hàng đợi bếp theo `due_at`; nhãn sắp trễ/trễ; realtime khi có món mới hoặc đổi trạng thái.
- Guest theo dõi trạng thái; refetch khi nối lại.
- Test: hai Kitchen cùng nhận một món, huỷ sai quyền, batch trùng idempotency, realtime room theo tenant.

### M4 — Dịch vụ, thanh toán, báo cáo

- Service request `CALL_STAFF`/`REQUEST_BILL`; tối đa một yêu cầu mở mỗi loại.
- Bill từ món chưa huỷ/bị từ chối; đóng phiên; thanh toán tiền mặt/VietQR thủ công; thiếu/thừa ghi nhận.
- Báo cáo mỏng: doanh thu ngày theo số thực nhận, số phiên, top món; tách thiếu/thừa/bỏ về nếu kịp.
- Audit tối thiểu cho thay đổi món/bàn; quota cơ bản khi tạo hoặc kích hoạt.
- Test: thanh toán đóng phiên, không nhận món sau đóng, yêu cầu trùng không tạo bản ghi mới.

### M5 — Hardening và demo

- E2E cho luồng demo chính; seed sạch; reset dữ liệu demo.
- Kiểm tra realtime khi mất mạng/nối lại; xử lý lỗi phổ biến.
- Đo nhanh hiệu năng API đọc/ghi; chưa cần load test đầy đủ.
- README, lệnh chạy, tài khoản seed, demo script, ảnh chụp màn hình cho báo cáo.
- Đóng gói repo/demo; public release nếu cần.

## 6. Ưu tiên và cắt scope

Thang phân loại `M`/`P`/`S`/`F` và danh mục theo nhóm chức năng nằm ở [reference-feature-catalog.md](reference-feature-catalog.md).

Ưu tiên theo thứ tự:

1. Luồng đặt món và xử lý bếp chạy được.
2. Thanh toán và đóng phiên.
3. Service request và báo cáo mỏng.
4. Các guardrail: tenant, quyền, audit, quota.
5. Polish UI và báo cáo nâng cao.

Cắt ngay nếu thời gian thiếu:

- Chuyển bàn, Employee tạo đơn hộ, QR regeneration/versioning.
- Báo cáo nâng cao, kitchen shifts, menu sort order, category active.
- Audit before/after đầy đủ; chỉ giữ audit tối thiểu.
- Public release nếu demo chạy local vẫn đủ yêu cầu.

## 7. Điều kiện hoàn thành MVP

- Demo script chạy trên database sạch với seed.
- 2–3 tenant kiểm thử cô lập; không lộ dữ liệu chéo.
- Các quy tắc MVP có test hoặc bằng chứng kiểm thử thủ công: một phiên mở mỗi bàn, state machine món, thanh toán đóng phiên, quota.
- Không còn lỗi P0/P1 trong luồng demo.
- README nêu lệnh chạy, seed, tài khoản demo và kịch bản demo.
- Realtime hoạt động trong demo; chưa cần cam kết p95 production.

## 8. Rủi ro và điểm chặn

Bảng dưới đây liệt kê các điểm có thể làm chậm hoặc lệch roadmap, kèm cách xử lý.

| Rủi ro / điểm chặn                                                | Ảnh hưởng                            | Cách xử lý                                                                     |
| ----------------------------------------------------------------- | ------------------------------------ | ------------------------------------------------------------------------------ |
| `business-analysis` chưa review                                   | Có thể encode quy tắc chưa chốt      | Đã xử lý: review và đóng task 2026-12-16                                       |
| `OQ-DB` về auth, timestamp, audit, payment reference, idempotency | Schema phải sửa sau khi đã code      | Đã chốt ở M0, materialize và migration 2026-12-16                              |
| Schema chưa validate/migrate                                      | API và seed có thể lệch              | Đã xử lý: schema → validate → migration → seed hoàn tất                        |
| Solo và scope rộng                                                | Dễ trễ demo                          | Cắt scope theo mục 6; mỗi phase phải có demo                                   |
| Realtime và state machine phức tạp                                | Dễ phát sinh lỗi khó tái hiện        | Làm sau khi order CRUD ổn; test hai actor cùng thao tác                        |
| UI polish quá sớm                                                 | Mất thời gian, không tăng điểm demo  | UI tối thiểu đến M4; polish còn lại ở M5                                       |
| Neon transient lúc test/benchmark dài                             | Full e2e có thể lỗi 1 suite tạm thời | Ghi nhận flake; rerun suite lỗi; không claim full pass liền mạch khi chưa có   |
| Còn 2 đầu việc M5 và follow-up production                         | Chưa đủ tài liệu bàn giao/đóng gói   | Làm README/demo/đóng gói sau; xử lý follow-up auth/log/upload trước production |

## 9. Việc tiếp theo

1. [x] Chốt `business-analysis`, các `OQ-DB`/khoảng trống DBML, tạo `apps/api/prisma/schema.prisma` và chạy `prisma validate` (2026-12-16).
2. [x] Chạy migration SQL đã chuẩn bị trên Neon database `seatly_db` (branch `development`) ngày 2026-12-16; `prisma migrate status` up to date.
3. [x] Viết và chạy seed 3 quán (A/C 30 bàn, B demo 10 bàn) cùng integration test tenant skeleton; 4 test pass.
4. [x] Hoàn tất M1 — Auth staff, BFF/HttpOnly cookie, role guard và tenant scoping (2026-12-16).
5. [x] Hoàn tất M2 — Thực đơn, bàn, QR, mở/join phiên và guest menu; e2e 21/21, Next build và UI live pass (2026-12-18).
6. [x] Hoàn tất M3 — Order và Kitchen: backend/UI/realtime, web production build 32 pages, full e2e 26/26, UI live pass; review fixes đã merge vào `dev` tại `f0c4ed0` (2026-12-20).
7. [x] Hoàn tất M4 — Dịch vụ, thanh toán, báo cáo: service request/realtime, bill & tiền mặt/VietQR thủ công, báo cáo Owner, audit/quota; review PR #25 đã merge vào `dev` tại `b7fba2c` (2026-12-20).
8. [x] M5 (phần 1) — E2E luồng demo chính + reset dữ liệu demo, realtime mất mạng/nối lại & lỗi phổ biến, benchmark API nhẹ; commit `b08cf17` đã push lên `dev` (2026-12-20). Ngoài roadmap gốc, `dev` cũng đã merge PR #24 (UploadThing upload ảnh món) và #26 (Resend EmailService + React Email OTP template).
9. [ ] M5 (phần 2) — README, lệnh chạy, tài khoản seed, demo script, ảnh chụp màn hình; đóng gói repo/demo và public release nếu cần. Chờ chuẩn bị và trao đổi thêm.

## 10. Nguồn

- [Bối cảnh và phạm vi nghiệp vụ](domain/context-seatly-business.md)
- [Quy tắc nghiệp vụ](domain/rules-business-rules.md)
- [Use case lõi](domain/use-cases-core-flows.md)
- [Câu hỏi mở nghiệp vụ](domain/open-questions-business.md)
- [Tổng quan schema](architecture/database/schema-overview.md)
- [Câu hỏi mở schema](architecture/database/schema-open-questions.md)
- [Danh sách page và khoảng trống frontend](reference-frontend-pages.md)
- [Cơ chế xác thực trong web app Seatly](architecture/architecture-authentication.md)
- Nghiên cứu nền cho M0: [monorepo và microservices](../research/analysis-monorepo-microservices-2026-12-09.md), [package manager](../research/analysis-package-managers-2026-12-09.md), [Turborepo](../research/analysis-turborepo-2026-12-09.md); [đánh giá các câu trả lời trước](../research/review-prior-answers-2026-12-09.md).
- Tài liệu cũ trên `main`: `docs/vi/overview/PROJECT_BRIEF.md`, `PROJECT_ANALYSIS.md`.
- Tài liệu cũ trên `dev`: `docs/project-management/sprint-01/`, `sprint-02/`.
