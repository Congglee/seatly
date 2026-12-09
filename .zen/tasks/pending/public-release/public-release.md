---
id: public-release
title: Chuẩn bị public repo
status: pending
created: 2026-12-02
updated: 2026-12-09
next_action: Thêm README, LICENSE và .gitignore ở gốc, sau đó rà soát checklist push.
blockers:
  - Tạm dừng để ưu tiên các task nghiệp vụ
  - Chưa tạo README, LICENSE và .gitignore cho public
  - Nhánh cũ còn chứa thông tin nội bộ và định danh cá nhân
risk: high
---

# Chuẩn bị public repo

## Mục tiêu

Đưa nhánh `public` lên repo hiện tại với lịch sử mới, không có mã nguồn cũ và không có tag legacy.

## Phạm vi

Trong phạm vi:

- Thêm README, LICENSE và .gitignore cho public.
- Push `public:main` và xoá các branch cũ trên remote.
- Kiểm tra remote sau khi push.

Ngoài phạm vi:

- Viết code ứng dụng.
- Public legacy repo hoặc tag legacy.

## Trạng thái

- Đã xong: nhánh `public` có root commit `23b34a2` gồm 13 file (`.zen/` + `AGENTS.md`); `wip/pre-public-2026-12-02` là snapshot local; `dev` nguyên ở `e3f3d7e`; chưa push.
- Đang làm: không.
- Đang chờ: README, LICENSE, .gitignore; force-push; xoá branch cũ; kiểm tra.

## Quyết định

- Dùng lại repo hiện tại, không tạo repo mới.
- Giữ legacy repo private; không push tag `archive/pre-nestjs-2026-12-01` và không push `wip`.
- Chỉ push đúng nhánh `public` lên `main`.
- Tạm thời giữ nguyên lịch sử `public`; không rewrite hoặc squash trước khi push. Chấp nhận rủi ro commit cũ còn nội dung nội bộ.

## Việc còn lại

1. Tạo `README.md`, `LICENSE`, `.gitignore` ở gốc; commit trên `public`.
2. `git push --force origin public:main`
3. `git push origin --delete dev staging revert-to-1d2c789`
4. `git ls-remote --heads origin` và `git ls-remote --tags origin`
5. Kiểm tra cây public không có `seatly-server/`, `seatly-web/`, `docs/`.

## Rủi ro và cách xử lý

- Rủi ro: push nhầm tag hoặc branch cũ.
  - Giảm thiểu: chỉ push `public:main`; kiểm tra `ls-remote` sau khi push.
- Rủi ro: commit cũ vẫn truy cập được bằng SHA sau khi xoá branch.
  - Giảm thiểu: nếu cần tuyệt đối, đổi tên repo cũ thành `seatly-private` và tạo repo mới.
- Rủi ro: tài liệu cũ trên `main`, `dev`, `staging` chứa thông tin nội bộ và định danh cá nhân; xoá branch không xoá commit khỏi GitHub.
  - Giảm thiểu: không push các branch này; kiểm tra `public` sạch trước khi push. Nếu cần xoá tuyệt đối khỏi lịch sử, dùng repo mới hoặc rewrite history trước khi public.
- Khôi phục: `dev` và `wip` vẫn giữ trạng thái cũ; có thể quay lại.

## Kiểm chứng và bằng chứng

| Tuyên bố                 | Bằng chứng                          | Kết quả quan sát                                    |
| ------------------------ | ----------------------------------- | --------------------------------------------------- |
| `public` chỉ có file mới | `git ls-tree -r --name-only public` | 13 file, không có legacy                            |
| Remote chưa push         | `git ls-remote --heads origin`      | Origin vẫn có dev, main, staging, revert-to-1d2c789 |
| README/LICENSE chưa có   | kiểm tra file ở gốc                 | Đúng                                                |

- Chưa chạy: push và xoá branch remote.

## Liên kết

- Kiến thức: [Bối cảnh](../../../knowledge/domain/context-seatly-business.md)
- Tài nguyên dùng chung: [Quy ước archive cũ](../../../shared/paths-legacy-archive.md)
