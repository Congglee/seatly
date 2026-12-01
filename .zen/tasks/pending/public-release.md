---
id: public-release
title: Public release preparation
status: pending
created: 2026-12-02
updated: 2026-12-02
next_action: Add root README, LICENSE and .gitignore, then review the push checklist.
blockers:
  - Paused for higher-priority business tasks
  - Public README, LICENSE and .gitignore not created
risk: high
---

# Chuẩn bị public repo

## Goal

Đưa nhánh `public` lên repo hiện tại với lịch sử mới, không có mã nguồn cũ và không có tag legacy.

## Scope

In scope:

- Thêm README, LICENSE và .gitignore cho public.
- Push `public:main` và xoá các branch cũ trên remote.
- Kiểm tra remote sau khi push.

Out of scope:

- Viết code ứng dụng.
- Public legacy repo hoặc tag legacy.

## Status

- Done: nhánh `public` có root commit `23b34a2` gồm 13 file (`.zen/` + `AGENTS.md`); `wip/pre-public-2026-12-02` là snapshot local; `dev` nguyên ở `e3f3d7e`; chưa push.
- In progress: không.
- Pending: README, LICENSE, .gitignore; force-push; xoá branch cũ; kiểm tra.

## Decisions

- Dùng lại repo hiện tại, không tạo repo mới.
- Giữ legacy repo private; không push tag `archive/pre-nestjs-2026-12-01` và không push `wip`.
- Chỉ push đúng nhánh `public` lên `main`.

## Việc còn lại

1. Tạo `README.md`, `LICENSE`, `.gitignore` ở gốc; commit trên `public`.
2. `git push --force origin public:main`
3. `git push origin --delete dev staging revert-to-1d2c789`
4. `git ls-remote --heads origin` và `git ls-remote --tags origin`
5. Kiểm tra cây public không có `seatly-server/`, `seatly-web/`, `docs/`.

## Risks and recovery

- Risk: push nhầm tag hoặc branch cũ.
  - Mitigation: chỉ push `public:main`; kiểm tra `ls-remote` sau khi push.
- Risk: commit cũ vẫn truy cập được bằng SHA sau khi xoá branch.
  - Mitigation: nếu cần tuyệt đối, đổi tên repo cũ thành `seatly-private` và tạo repo mới.
- Recovery: `dev` và `wip` vẫn giữ trạng thái cũ; có thể quay lại.

## Validation and proof

| Claim | Proof | Observed result |
| --- | --- | --- |
| `public` chỉ có file mới | `git ls-tree -r --name-only public` | 13 file, không có legacy |
| Remote chưa push | `git ls-remote --heads origin` | Origin vẫn có dev, main, staging, revert-to-1d2c789 |
| README/LICENSE chưa có | kiểm tra file ở gốc | Đúng |

- Not run: push và xoá branch remote.

## Links

- Knowledge: [Bối cảnh](../../knowledge/domain/context-seatly-business.md)
- Shared: [Quy ước archive cũ](../../shared/paths-legacy-archive.md)
