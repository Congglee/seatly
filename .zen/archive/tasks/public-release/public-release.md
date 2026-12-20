---
id: public-release
title: Chuẩn bị public repo
status: archived
created: 2026-12-02
updated: 2026-12-21
next_action: Không có; hồ sơ đã lưu trữ.
blockers: []
risk: high
---

# Chuẩn bị public repo

> Archived 2026-12-21. The `dev` integration workflow replaced this branch plan. The [CI configuration](../../../../.github/workflows/ci.yml) shows the current branch triggers. Keep this record for historical context only.

> **Deprecated 2026-12-09:** Kế hoạch tách nhánh `public` đã bị thay thế. Nhánh `public` đã được merge vào `dev` và xoá ở local/remote; `dev` là nhánh làm việc chính. Không thực hiện các bước `public:main` bên dưới.

## Lý do deprecated

- `public` là orphan history; đã merge vào `dev` bằng merge commit `44ac8cf`.
- Nhánh `public` đã bị xoá ở local và remote ngày 2026-12-09.
- Từ nay `dev` là nhánh tích hợp chính; `staging` và `main` vẫn là các nhánh release hiện có.
- Task này được giữ để giải thích cách tiếp cận cũ; không còn là kế hoạch hành động.

## Mục tiêu cũ

Đưa nhánh `public` lên repo hiện tại với lịch sử mới, không có mã nguồn cũ và không có tag legacy.

## Phạm vi cũ

Trong phạm vi:

- Thêm README, LICENSE và .gitignore cho public.
- Push `public:main` và xoá các branch cũ trên remote.
- Kiểm tra remote sau khi push.

Ngoài phạm vi:

- Viết code ứng dụng.
- Public legacy repo hoặc tag legacy.

## Trạng thái

- Deprecated ngày 2026-12-09.
- Không còn việc cần làm theo kế hoạch cũ.
- Lịch sử cũ vẫn còn trong merge commit `44ac8cf` trên `dev`.

## Quyết định lịch sử

- Dùng lại repo hiện tại, không tạo repo mới.
- Giữ legacy repo private; không push tag `archive/pre-nestjs-2026-12-01` và không push `wip`.
- Chỉ push đúng nhánh `public` lên `main`.
- Tạm thời giữ nguyên lịch sử `public`; không rewrite hoặc squash trước khi push.

## Việc còn lại

Không có. Kế hoạch push `public:main` đã bị thay thế bởi việc chuyển sang làm việc trên `dev`.

## Rủi ro lịch sử

- Commit cũ vẫn truy cập được bằng SHA sau khi xoá branch.
- Tài liệu cũ trên `main`, `staging` có thể còn thông tin nội bộ; cần xử lý trước khi public.
- Không push tag legacy hoặc `wip`.

## Kiểm chứng

| Tuyên bố                    | Bằng chứng                             | Kết quả quan sát                           |
| --------------------------- | -------------------------------------- | ------------------------------------------ |
| `public` đã merge vào `dev` | `git log --graph --oneline --decorate` | Merge commit `44ac8cf` có parent `eab092c` |
| `public` đã xoá local       | `git branch -vv`                       | Không còn branch `public`                  |
| `public` đã xoá remote      | `git ls-remote --heads origin`         | Không còn `refs/heads/public`              |
| `dev` là nhánh hiện tại     | `git status --short --branch`          | `## dev...origin/dev`                      |

## Status history

| Date       | From       | To         | Reason                                                                      |
| ---------- | ---------- | ---------- | --------------------------------------------------------------------------- |
| 2026-12-09 | pending    | deprecated | Chuyển sang làm việc trên `dev`; branch `public` đã merge và xoá.           |
| 2026-12-21 | deprecated | archived   | Kế hoạch nhánh cũ không còn được sử dụng; giữ bằng chứng chuyển sang `dev`. |

## Liên kết

- Kiến thức: [Bối cảnh](../../../knowledge/domain/context-seatly-business.md)
- Tài nguyên dùng chung: [Quy ước archive cũ](../../../shared/paths-legacy-archive.md)
