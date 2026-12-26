---
id: m5-hardening
title: 'M5 — Hardening và demo'
status: done
created: 2026-12-20
updated: 2026-12-26
blockers: []
risk: medium
---

# M5 — Hardening và demo

> TL;DR: M5 đã đóng ngày 26/12/2026. Ba đầu việc hardening ban đầu, các đợt SePay/đối soát/chốt ca và phần bàn giao demo đã hoàn tất; chi tiết theo từng đợt nằm ở các báo cáo trong mục Artifact index.

## Mục tiêu

Chuẩn bị cho bản demo MVP theo [roadmap](../../../knowledge/product/roadmap-implementation.md): có e2e cho luồng demo chính kèm seed sạch/reset dữ liệu demo; kiểm tra và gia cố realtime khi mất mạng/nối lại cùng cách xử lý lỗi phổ biến; đo nhanh hiệu năng API đọc/ghi ở mức nhẹ. Phần bàn giao sau gồm README/demo script, ảnh chụp màn hình, đóng gói chạy cục bộ và quyết định phạm vi public.

## Căn cứ và hiện trạng

- **Authoritative:** [reference-feature-catalog.md](../../../knowledge/product/reference-feature-catalog.md) (nhóm demo/chất lượng M5), [roadmap-implementation.md](../../../knowledge/product/roadmap-implementation.md) §5 M5 và §7, [decisions-business-log.md](../../../knowledge/domain/decisions-business-log.md) (`D-036`–`D-046`).
- **Hiện trạng cuối (2026-12-26, Observed):** các thay đổi qua PR #34–#40 đã merge/promote; `origin/dev`, `origin/staging`, `origin/main` cùng tree `c2a7466`; hồ sơ tài khoản nhân viên/avatar, gỡ mock UI, ảnh món trong seed và làm mới UI/UX đã có trong mã nguồn. M5 đóng theo `D-046`; repo GitHub giữ nguyên trạng thái public, không tạo release/tag mới.
- **Lịch sử chi tiết:** xem các báo cáo trong Artifact index bên dưới.

## Phạm vi

Trong phạm vi:

- **Hardening ban đầu:** e2e luồng demo chính, seed sạch và `db:reset-demo`; realtime mất mạng/nối lại, lỗi token terminal và mapping lỗi phổ biến; benchmark API nhẹ.
- **Bàn giao demo:** README và hướng dẫn trình diễn, ảnh chụp giao diện thật, lệnh chạy local `pnpm local:setup` / `pnpm local:start`, chốt `OQ-15` theo mô hình tham chiếu (`D-046`).
- **Các đợt mở rộng trong hồ sơ M5:** triển khai SePay, đối soát giao dịch, đồng bộ chốt ca và tài liệu, rà soát `.zen` cuối.

Ngoài phạm vi đợt này:

- Sửa các mục `P`/`S` ngoài M5, feedback realtime hoặc tối ưu hiệu năng sâu.
- Luồng sản phẩm dùng `EmailService`/OTP và cleanup file UploadThing cũ.

## Quyết định đã chốt

- `db:reset-demo` chỉ reset 3 tenant seed A/B/C và refresh token staff seed, giữ nguyên tenant khác.
- Thêm script benchmark nhẹ trong `apps/api/scripts/benchmark-api.ts` kèm lệnh `benchmark:api`, dùng fixture tenant tạm và tự dọn.
- Đóng M5 theo `D-046`: giữ repo public hiện trạng, không tạo release/tag mới; `OQ-15` là giả định mô hình quán tham chiếu.
- Không commit/push cho đến khi được yêu cầu rõ; các thay đổi hiện vẫn để trong working tree.

## Artifact index

| File                                                                                   | Type   | Date       | Notes                                                                |
| -------------------------------------------------------------------------------------- | ------ | ---------- | -------------------------------------------------------------------- |
| [report-initial-hardening-2026-12-20.md](report-initial-hardening-2026-12-20.md)       | report | 2026-12-20 | 3 đầu việc đầu, benchmark API, kiểm chứng và delivery `b08cf17`      |
| [report-sepay-reconciliation-2026-12-21.md](report-sepay-reconciliation-2026-12-21.md) | report | 2026-12-21 | Triển khai SePay, giao dịch thật, QR, deploy đa môi trường, đối soát |
| [report-shift-sync-2026-12-21.md](report-shift-sync-2026-12-21.md)                     | report | 2026-12-21 | Đồng bộ chốt ca với SePay, UI live, tài liệu, ca quá hạn/breakdown   |
| [report-final-closure-2026-12-26.md](report-final-closure-2026-12-26.md)               | report | 2026-12-26 | Rà soát `.zen` cuối, ảnh minh họa, lệnh local, full e2e và đóng M5   |

## Kết quả và kiểm chứng tóm tắt

- **Hoàn tất hardening ban đầu:** e2e demo, `db:reset-demo`, realtime/lỗi phổ biến và benchmark API; commit `b08cf17` đã push lên `dev` ([chi tiết](report-initial-hardening-2026-12-20.md)).
- **SePay và đối soát:** webhook, QR theo phiên bản, tự hoàn tất, đối soát `Owner`, deploy đa môi trường; giao dịch thật tự ghi thu ở local/staging, production xác nhận webhook và xử lý ngoại lệ `REVIEW` ([chi tiết](report-sepay-reconciliation-2026-12-21.md)).
- **Chốt ca và tài liệu:** đồng bộ thời điểm xác nhận SePay theo khóa quán, cảnh báo giao dịch chờ, quy tắc ca quá hạn/breakdown (`D-044`, `D-045`) ([chi tiết](report-shift-sync-2026-12-21.md)).
- **Đóng M5 (2026-12-26):** 7 ảnh giao diện thật trong `.zen/shared/assets/screenshots/`, lệnh local `pnpm local:setup` / `pnpm local:start`, full e2e **10/10 suite, 69/69 test** (543s, `--runInBand`, Neon `seatly_db`), API unit 1/1, web unit 10/10, API/web typecheck đạt, `pnpm build` đạt 3/3 package; web lint exit 0 với 1 cảnh báo có sẵn tại `menu-dish-card.tsx:75` ([chi tiết](report-final-closure-2026-12-26.md)).

## Giới hạn còn lại

- `OQ-07` (lưu trữ/sao lưu), các mục `P`/`S` rời (gọi món hộ, cờ gấp, cấu hình ngưỡng/ETA), test riêng cho UploadThing/EmailService vẫn mở ngoài phạm vi đóng M5.
- Chưa có giao dịch SePay thật khớp phiên nào trên production; chưa đo tải đồng thời hay thử rớt mạng vật lý trên thiết bị thật.
- `OQ-16` vẫn là ghi nhận trao đổi chưa có biên bản trong repo.

## Liên kết

- Lộ trình: [roadmap-implementation.md](../../../knowledge/product/roadmap-implementation.md)
- Hướng dẫn trình diễn: [guide-demo-walkthrough.md](../../../knowledge/product/guide-demo-walkthrough.md)
- Danh mục tính năng: [reference-feature-catalog.md](../../../knowledge/product/reference-feature-catalog.md)
- Luồng trình diễn: [reference-demo-flows.md](../../../knowledge/product/reference-demo-flows.md)

## Lịch sử trạng thái

| Ngày       | Từ     | Đến    | Lý do                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                    |
| ---------- | ------ | ------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| 2026-12-20 | —      | active | Tạo dossier khi bắt đầu 3 đầu việc đầu tiên của M5                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                       |
| 2026-12-20 | active | active | Hoàn tất 3 đầu việc đầu tiên (e2e demo + reset, realtime/lỗi phổ biến, benchmark API) và ghi evidence; commit/push `b08cf17` lên `dev`; rà soát toàn bộ `.zen` theo trạng thái repo hiện tại; còn 2 đầu việc M5 chờ chuẩn bị/trao đổi                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                    |
| 2026-12-21 | active | active | Áp dụng migration SePay, triển khai backend/frontend/đối soát và kiểm thử bằng webhook ký mô phỏng; cập nhật README/demo; kiểm chứng SePay thật ở local, sửa QR bị cắt và màn hình thanh toán thành công; merge PR #30, promote staging/main, deploy Render/Vercel, migrate DB staging/production, cập nhật tài khoản TPBank Quán B; kiểm chứng giao dịch thật 5.000 đ trên staging (APPLIED, payment SEPAY, phiên tự đóng); production nhận webhook thật và xử lý ngoại lệ QR_NOT_FOUND bằng DISMISS; đồng bộ tài liệu trạng thái deploy; chốt hồ sơ SePay; triển khai Đối soát giao dịch (tổng hợp, sổ hợp nhất, lọc/tìm kiếm, API Owner-only) và kiểm chứng e2e/UI local; còn ảnh minh họa, đóng gói bản chạy, các bộ e2e khác sau merge và OQ-16; merge PR #33 (`22fa27d`), sửa thời điểm xác nhận SePay + cảnh báo chốt ca và bổ sung e2e/tài liệu trên nhánh `fix/shift-sepay-integration` (chưa commit/PR/deploy) |
| 2026-12-26 | active | active | Rà soát toàn bộ `.zen` theo git/PR hiện tại: PR #34–#40 đã merge/promote, ba nhánh remote cùng tree; đồng bộ tài liệu nghiệp vụ, kiến trúc, schema, diagram, glossary và task theo 23 bảng/18 enum/52 FK/33 CHECK/8 partial index cùng trạng thái tính năng mới nhất.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                    |
| 2026-12-26 | active | done   | Thêm ảnh chụp giao diện thật, lệnh chạy local và kiểm chứng full e2e 10 suite/69 test; chốt OQ-15 theo giả định mô hình tham chiếu và đóng M5 theo D-046.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                |
