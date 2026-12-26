---
title: Báo cáo đồng bộ cuối và đóng M5 (26/12/2026)
type: task
status: active
updated: 2026-12-26
---

# Báo cáo đồng bộ cuối và đóng M5 (26/12/2026)

> TL;DR: Rà soát toàn bộ `.zen` theo trạng thái git/PR cuối, hoàn tất bàn giao demo (ảnh minh họa, lệnh chạy local), chạy full e2e `10/10 suite, 69/69 test` và đóng M5 theo `D-046`.

## Đợt 7 — Đồng bộ trạng thái cuối và rà soát toàn bộ `.zen` (2026-12-26)

- **Git/PR (Observed):** nhánh `fix/shift-sepay-integration` đã merge qua PR #34 (`50e3dec`). Các thay đổi tiếp theo đã merge/promote qua PR #35 (avatar upload), #36 (gỡ mock UI/placeholder cũ), #37 (ảnh món trong seed), #38 (làm mới UI/UX, dùng Phosphor Icons, trang đăng nhập có ảnh minh họa), #39 (`dev` → `staging`), #40 (`staging` → `main`). Tại thời điểm rà soát, `origin/dev`, `origin/staging`, `origin/main` có cùng tree SHA `c2a74668136a073a2bdf7210df50bdf4a3703d32`; `dev` ở `4f06a83`, `staging` ở `0b11354`, `main` ở `9028024`.
- **Mã nguồn/tài liệu đã đồng bộ:** hồ sơ tài khoản nhân viên có audit `MEMBERSHIP`, thu hồi refresh token, hạn mức `maxStaff` và avatar; hồ sơ cá nhân lưu qua `PATCH /auth/me`; đổi mật khẩu tự phục vụ vẫn chỉ là hướng dẫn. Các tài liệu `.zen` được rà soát theo schema 23 bảng/18 enum/52 FK/33 CHECK/8 partial index, migration `20261221000000_sepay_reconciliation`, `20261221010000_add_cashier_shifts`, `20261221020000_add_user_avatar`, và cây diagram hiện tại.
- **Kiểm chứng mã nguồn:** `apps/api/test` hiện có 10 suite/69 test khai báo trong mã nguồn (trong đó `checkout.e2e-spec.ts` có 24 ca, gồm SePay, đối soát, ca quá hạn và breakdown nhiều ngày). Bằng chứng chạy gần nhất vẫn là các kết quả ghi ở Đợt 5–6 (ví dụ `checkout` 21/21, sau đó 22/23 có flake fixture Neon, ca mới bổ sung chưa chạy lại đầy đủ); chưa có lần chạy liên tục 69/69. Không ghi đè các giới hạn bằng chứng cũ.
- **Hồ sơ học thuật:** theo lịch sử session, ngày 21/12/2026 giảng viên đã duyệt dự án để mang đi bảo vệ; tên đề tài được điều chỉnh thành “Xây dựng hệ thống quản lý quán ăn”. Đây là ghi nhận trao đổi, chưa có biên bản trong repo.
- **Còn mở:** quyết định bổ sung ảnh minh họa/đóng gói bản chạy cục bộ; xác nhận quán thực tế/khảo sát thực địa (`OQ-15`); chính sách lưu trữ dài hạn (`OQ-07`); các mục `P`/`S` như gọi món hộ, cờ gấp, cấu hình ngưỡng nâng cao; production chưa có giao dịch thật khớp phiên nào.

## Đợt 8 — Chốt M5, ảnh minh họa, lệnh chạy local và đóng task (2026-12-26)

- **Quyết định chốt (Authoritative — người dùng xác nhận 2026-12-26):** chụp ảnh thật từ UI local và chạy full e2e; thêm lệnh root dùng `.env` + Neon hiện có (không Docker/DB local); chốt `OQ-15` là giả định mô hình quán gia đình tham chiếu, không tuyên bố khảo sát thực địa; giữ nguyên trạng thái repo GitHub đang public, không tạo release/tag mới. Ghi `D-046`.
- **Lệnh chạy local:** thêm `scripts/local-demo.mjs` cùng `local:setup` / `local:start` trong `package.json`; script kiểm tra phiên bản Node, `.env` và biến bắt buộc, build shared, `prisma generate`, `migrate deploy`, seed; `local:start` chạy API + web với `NODE_ENV=development` và dừng cả hai khi thoát. Cập nhật `README.md` mục Run locally (sửa mô tả form hồ sơ/mật khẩu theo hiện trạng). Bằng chứng: `node --check scripts/local-demo.mjs` đạt; `pnpm local:setup` chạy thành công trên Neon `seatly_db` (không có cảnh báo deprecation, migration up to date, seed 3 quán/70 bàn/30 món/27 tuỳ chọn/7 order item); `pnpm local:start` khởi động được cả API `:8080` và web `:3000`; đã dừng server sau khi chụp ảnh và chạy `db:reset-demo` để trả dữ liệu mẫu về baseline sạch.
- **Ảnh minh họa:** thêm 7 ảnh PNG thật vào `.zen/shared/assets/screenshots/` (`01-login`, `02-guest-orders`, `03-kitchen`, `04-orders`, `05-checkout`, `06-dashboard`, `07-reconciliation`), nhúng trong `README.md`; [hướng dẫn trình diễn](../../../knowledge/product/guide-demo-walkthrough.md) liên kết tới mục Screenshots. Kịch bản chụp/kiểm chứng trên UI local bằng Chrome DevTools với dữ liệu Quán B: `db:reset-demo`; khách mở Bàn 3, gửi 2 đợt (5 món, 190.000 ₫); bếp chuyển món qua các trạng thái và có cảnh báo Quán đang đông; nhân viên xác nhận giao đủ 5 món, thu tiền mặt 190.000 ₫ và đóng phiên; Tổng quan Owner hiển thị doanh thu thực nhận 290.000 ₫ (2 phiên đã thanh toán), còn 1 phiên mở; sổ Đối soát giao dịch hiển thị 2 khoản thu đã xác nhận khớp. Trong phiên live có vài phản hồi 500/timeout lẻ từ BFF/Neon (flake đã biết) và một lần token hết hạn được refresh; thao tác cuối cùng hoàn tất, dữ liệu giao diện khớp sau reload.
- **Kiểm chứng cuối (Observed, 2026-12-26):** full e2e `apps/api/test` chạy liên tục `--runInBand` đạt **10/10 suite, 69/69 test** (543s, gồm `checkout.e2e-spec.ts` 24 ca) trên Neon `seatly_db`; API lint/typecheck đạt, API unit 1/1 đạt; web lint exit 0 (còn 1 cảnh báo có sẵn `@next/next/no-img-element` tại `menu-dish-card.tsx:75`), web typecheck đạt, web unit 10/10 đạt; `pnpm build` đạt 3/3 package (API + shared + web, web build sinh 51/51 static pages, gồm 16 page route); Prettier các file đã sửa đạt; kiểm tra liên kết `.zen` không thiếu file (còn 3 cảnh báo anchor cũ do slug hóa em dash, không phát sinh từ đợt này); link ảnh trong `README.md` đủ 7/7 file. Không chạy lại benchmark tải đồng thời hay test UploadThing/EmailService.
- **Đóng task:** mục tiêu M5 đã đạt và có bằng chứng claim-matched; các mục `OQ-07`, `P`/`S` nâng cao (gọi món hộ, cờ gấp, ngưỡng/ETA cấu hình), upload/EmailService test riêng và giao dịch SePay khớp phiên trên production vẫn mở ngoài phạm vi đóng, đã ghi trong tài liệu liên quan; `OQ-16` vẫn là ghi nhận trao đổi chưa có biên bản trong repo. Delivery: thay đổi đang để working tree chưa commit/push (base `dev` `4f06a83`; remote `main`/`staging`/`dev` cùng tree `c2a7466`). Không cần handoff; chuyển dossier sang `tasks/done/m5-hardening/` và cập nhật `TASKS.md`.

## Liên kết

- Hồ sơ task: [m5-hardening](m5-hardening.md)
- Hướng dẫn trình diễn: [guide-demo-walkthrough.md](../../../knowledge/product/guide-demo-walkthrough.md)
- Lộ trình: [roadmap-implementation.md](../../../knowledge/product/roadmap-implementation.md)
