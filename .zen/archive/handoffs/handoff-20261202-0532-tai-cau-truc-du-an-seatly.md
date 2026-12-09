---
title: Seatly restructuring session handoff
type: archive
status: archived
updated: 2026-12-02
---

# Handoff: Tái cấu trúc dự án Seatly

> **Archive note:** Snapshot of the 2026-12-02 session, kept for provenance and continuation. This public copy was sanitized on 2026-12-09; session IDs and internal reference names were removed. Current state is owned by `TASKS.md`, the task entries, and git; this document is not authoritative.

**Created at:** 2026-12-02 05:32 (local)
**Source environment:** OpenCode
**Content language:** Vietnamese
**Continuation context:** Fresh session / agent khác
**Project root:** repository root (`.`; verify with `git rev-parse --show-toplevel`)
**Branch:** `public`
**Session ID:** omitted from the public archive
**OpenCode session title:** `Tái cấu trúc dự án Seatly`
**Status:** In progress — tài liệu nghiệp vụ, schema rev2 và bộ sơ đồ đã sẵn sàng review; public release chưa push.

## 1. Executive Summary

- Seatly là nền tảng web multi-tenant cho gọi món bằng QR và quản lý phục vụ tại bàn, thiết kế cho quán ăn gia đình 15–30 bàn; bốn vai trò Owner, Employee, Kitchen, Guest.
- Session chuyển từ việc scaffold code sang **business-first**: 16 vòng brainstorming, 28 quyết định (`D-001…D-028`), 103 quy tắc (`BR-001…BR-103`), và bộ tài liệu trong `.zen`.
- Schema rev2 đã được `data-architect` thiết kế: **21 bảng**, tuỳ chọn phẳng, `image_url`, `SOLD_OUT`, `session_warning_minutes`, Employee tạo đơn thay khách; **chưa materialize, chưa `prisma validate`**.
- 8 sơ đồ đã có trong `.zen`: ERD core/full qua **DBML + dbdiagram.io**; Use Case, Class, Sequence, Activity qua **PlantUML**.
- Nhánh `public` có lịch sử mới sạch (root commit `23b34a2` + các commit tài liệu/sơ đồ); `dev`, tag legacy và snapshot `wip` vẫn private; **chưa push**.
- Toolchain local đã cài: Graphviz 16.1.2, PlantUML 1.2026.10, wrapper `plantuml`, UTF-8, `PLANTUML_LIMIT_SIZE=8192`.

## 2. Original User Goals

- Khởi động lại và tái cấu trúc Seatly, **không viết lại toàn bộ từ đầu**; tận dụng codebase cũ trong archive.
- Backend chuyển hoàn toàn sang **NestJS**; frontend/test/deploy giữ gần nguyên; monorepo **Turborepo + pnpm**.
- Ưu tiên nghiệp vụ trước: phân tích sâu, phản biện, không coi tài liệu phạm vi ban đầu là nguồn sự thật duy nhất.
- Dùng `.zen` làm bộ nhớ dự án; lưu trạng thái để lần sau tiếp tục.
- Repo sẽ public/open-source; không để thông tin nội bộ, định danh cá nhân hoặc đường dẫn máy cá nhân trong tài liệu `.zen`.
- Giai đoạn thiết kế: Use Case, ERD, Class, Sequence, Activity **thành hình ảnh**, không chỉ Mermaid.
- Không triển khai code khi chưa có yêu cầu rõ; agent được tự cài tool phục vụ chính mình.

## 3. Current State

### Completed

- 16 vòng phân tích nghiệp vụ; chốt hồ sơ quán B, phiên A1, đóng phiên A, order-bếp A, vòng đời món, yêu cầu A, bill A, thanh toán A, quyền A, no-hard-delete, EDD, ETA B, tuỳ chọn B, danh tính B, chuyển bàn A, hạn mức A, realtime A, báo cáo B.
- `.zen` đã khởi tạo và có: 6 knowledge, 2 shared, 3 task; `doctor` 0 lỗi, 0 cảnh báo.
- Đã làm sạch thông tin nội bộ khỏi `.zen`; archive legacy nằm ngoài repo; dùng `SEATLY_LEGACY_ARCHIVE` cho bản đầy đủ.
- Lịch sử public sạch: nhánh `public` với root commit `23b34a2`, sau đó là các commit tài liệu/sơ đồ; `dev` và tag legacy vẫn nguyên.
- Schema rev2 (21 bảng) đã có trong phiên `data-architect`; các quyết định 1A/2A/3A và D-023…D-028 đã ghi.
- 8 sơ đồ đã render và lưu; ERD core/full bằng dbdiagram/DBML; 6 sơ đồ UML bằng PlantUML.
- PlantUML + Graphviz đã cài, test render Use Case/Class/Sequence/Activity thành công.

### In Progress

- Review bộ tài liệu nghiệp vụ (`business-analysis` đang pending).
- Review schema rev2 và bộ sơ đồ (`database-design` đang active).

### Not Started / Remaining

- Materialize `prisma/schema.prisma`; chạy `prisma validate`; migration và seed.
- Root `README.md`, `LICENSE`, `.gitignore` cho repo public.
- Force-push `public:main`; xoá các branch cũ trên remote; không push tag/wip.
- Scaffold monorepo/NestJS và bắt đầu implementation.
- Chốt các OQ-DB còn mở: `OQ-DB-07/08/09/11/13/14`.

## 4. Key Decisions and Rationale

| Decision                                                                                              | Rationale                                                  | Evidence/Source                                            |
| ----------------------------------------------------------------------------------------------------- | ---------------------------------------------------------- | ---------------------------------------------------------- |
| Hồ sơ B: quán ăn gia đình 15–30 bàn, 3–6 nhân viên, 30–60 phút                                        | Khớp kịch bản quán đông, món chia sẻ, một bill             | `D-001`; `.zen/knowledge/domain/decisions-business-log.md` |
| Phiên A1: một phiên/bàn, khách tự mở bằng QR, nhân viên mở/đóng                                       | 3–6 nhân viên không thể mở từng bàn; khách cần tự phục vụ  | `D-002`, `D-003`                                           |
| Đóng phiên A: chỉ Owner/Employee đóng; không auto-close; khách vào phiên mở thấy cảnh báo             | Tránh trộn bill nhưng không chặn luồng                     | `D-003`                                                    |
| Bếp thấy đơn ngay; món `PENDING → ACCEPTED → PREPARING → READY → SERVED`                              | Bếp là nút thắt; cần kiểm soát trạng thái và audit         | `D-004`, `D-005`, `D-006`                                  |
| `READY` tách `SERVED`; Owner toàn quyền                                                               | Đo thời gian chờ giao món; chủ quán tự nấu/bưng            | `D-006`                                                    |
| Yêu cầu `CALL_STAFF`/`REQUEST_BILL`, tối đa một yêu cầu mở mỗi loại                                   | Phủ khoảng trống dịch vụ, đo phản hồi                      | `D-007`                                                    |
| Bill gồm mọi món chưa huỷ/bị từ chối; thanh toán ghi số thực nhận                                     | "Ăn gì trả nấy"; làm tròn/thối tiền thực tế                | `D-008`, `D-009`                                           |
| Employee quản lý món (kể cả giá), bàn, QR; không ngưng món/bàn, không cấu hình tiền/tài khoản/hạn mức | Owner vắng vẫn chạy; audit thay đổi                        | `D-010`, `D-011`                                           |
| EDD + ETA khoảng; "đông" = ≥20 món hoặc chờ >15 phút; capacity mặc định 2                             | Dùng prep time, tránh hứa chính xác                        | `D-012`, `D-013`                                           |
| Tuỳ chọn phẳng theo món; gộp khi cùng món + tập tuỳ chọn + ghi chú                                    | Khớp D-014; giảm bảng/ràng buộc                            | `D-014`, `D-023`                                           |
| Phiên dùng chung, không token thiết bị; tên hiển thị tuỳ chọn                                         | Đơn giản, QR tại bàn; chấp nhận rủi ro R-06                | `D-015`, `D-024`                                           |
| Chỉ chuyển bàn; gộp bàn ngoài phạm vi                                                                 | Gộp bàn hiếm, workaround vật lý                            | `D-016`                                                    |
| Hạn mức tính mục đang hoạt động; mặc định 30 bàn/60 món/8 nhân viên                                   | Nhất quán no-hard-delete                                   | `D-017`                                                    |
| Realtime Socket.IO + refetch, không polling; báo cáo B                                                | REST là nguồn sự thật; báo cáo chứng minh tối ưu bếp       | `D-018`, `D-019`                                           |
| Không từ chối món sau thanh toán; UI tiếng Việt, chuỗi tập trung                                      | Tránh mở lại phiên/hoàn tiền; phù hợp người dùng           | `D-021`, `D-022`                                           |
| Schema rev2: 21 bảng; `image_url`; `SOLD_OUT`; `session_warning_minutes`; Employee tạo đơn            | Ba khoảng trống phát hiện khi review + quyết định 1A/2A/3A | `D-023…D-028`; task `database-design`                      |
| ERD dùng DBML/dbdiagram; UML dùng PlantUML                                                            | PlantUML ERD 21 bảng quá rối; dbdiagram sạch hơn           | Session 2026-12-02                                         |
| Lịch sử public mới bằng orphan branch; không push tag/wip                                             | Tách khỏi lịch sử cũ; tránh lộ thông tin nội bộ            | `public-release` task                                      |

## 5. Critical Context for Continuation

- **Constraints:**
  - Đang ở giai đoạn thiết kế; **không code/không cài dependency** cho dự án khi chưa được duyệt. Ngoại lệ đã được duyệt: toolchain diagram của agent.
  - `.zen` là bộ nhớ dự án; không thêm thông tin định danh nội bộ, dữ liệu cá nhân hoặc đường dẫn tuyệt đối vào tài liệu `.zen`.
  - Legacy code/archive là private; tag `archive/pre-nestjs-2026-12-01` và nhánh `wip` không được push lên public.
  - Public repo chỉ chứa `.zen`, `AGENTS.md` và code mới; không chứa `seatly-server/`, `seatly-web/`, `docs/` cũ, `.env`, uploads.
  - Tiền VND dùng `integer`; thời gian `timestamptz`; báo cáo `Asia/Ho_Chi_Minh`; UUID.
- **User preferences:**
  - Tiếng Việt đầy đủ dấu; identifier/command/path giữ tiếng Anh.
  - Trả lời thẳng, có phản biện, không tô hồng; không thêm tính năng ngoài phạm vi.
  - Ưu tiên nghiệp vụ trước; gọi đúng tên giai đoạn thiết kế, không gọi implementation.
  - Dùng `.zen`; ERD bằng dbdiagram/DBML; UML bằng PlantUML; màu nhạt/đen trắng đều được.
- **Assumptions:**
  - Một bill/bàn; tách bill ngoài phạm vi; không gộp bàn; không tuỳ chọn đổi giá.
  - Không PlatformAdmin; hạn mức do dữ liệu/cấu hình; không thu phí.
  - Guest dùng chung phiên, không token thiết bị; không có tài khoản khách.
  - Tenant isolation bằng service + integration test; composite FK là hardening.
  - OQ-DB-08/09/11/13/14 chưa chốt, thuộc auth/payment/vận hành.
- **Rejected/failed approaches:**
  - Viết lại toàn bộ backend/frontend/test/deploy cùng lúc.
  - Giữ Fastify; dùng Mermaid cho Use Case/ERD; dùng PlantUML cho ERD 21 bảng.
  - Auto-close phiên; phiên theo thiết bị; gộp bàn; tách bill; webhook/hoàn tiền.
  - TableGroup trên dbdiagram free plan (PRO) — đã bỏ.
- **External references:**
  - NestJS reference: private reference codebase (not public; pattern reference only).
  - Legacy archive: ngoài repo; đường dẫn qua `SEATLY_LEGACY_ARCHIVE`, không ghi giá trị.
  - Data-architect session: internal session (ID omitted from the public archive) — chứa báo cáo schema rev2 đầy đủ (không phải file trong repo).

## 6. Files, Artifacts, and Workspace State

### Changed or Created Files

| Path                                                                  | Status      | Notes                                            |
| --------------------------------------------------------------------- | ----------- | ------------------------------------------------ |
| `.zen/README.md`, `AGENTS.md`, `INDEX.md`, `TASKS.md`, `TEMPLATES.md` | Created     | Bộ khung `.zen`; đã điền tên/mục đích dự án      |
| `.zen/knowledge/domain/context-seatly-business.md`                    | Created     | Bối cảnh, hồ sơ B, phạm vi/ngoài phạm vi         |
| `.zen/knowledge/domain/decisions-business-log.md`                     | Created     | `D-001…D-028`, lý do, phương án loại             |
| `.zen/knowledge/domain/rules-business-rules.md`                       | Created     | `BR-001…BR-103`, state machine, invariants       |
| `.zen/knowledge/domain/use-cases-core-flows.md`                       | Created     | `UC-01…UC-08`                                    |
| `.zen/knowledge/domain/open-questions-business.md`                    | Created     | OQ mở + OQ đã đóng                               |
| `.zen/knowledge/domain/data-constraints.md`                           | Created     | Quy mô, retention, PII, DB, quyết định schema    |
| `.zen/shared/paths-legacy-archive.md`                                 | Created     | `SEATLY_LEGACY_ARCHIVE`, archive private         |
| `.zen/shared/plantuml-toolchain.md`                                   | Created     | Lệnh PlantUML/Graphviz, env vars, quy ước        |
| `.zen/tasks/active/database-design.md`                                | Created     | Task schema đang active                          |
| `.zen/tasks/pending/business-analysis.md`                             | Created     | Chờ owner review 5 tài liệu                      |
| `.zen/tasks/pending/public-release.md`                                | Created     | Kế hoạch public hoá, chưa push                   |
| `.zen/knowledge/architecture/diagrams/`                               | Created     | 8 bộ sơ đồ + source `.puml`/`.dbml`              |
| `AGENTS.md` (root)                                                    | Created     | Pointer tới `.zen/AGENTS.md`                     |
| `prisma/schema.prisma`                                                | **Chưa có** | Schema rev2 mới nằm trong session data-architect |
| Root `README.md`, `LICENSE`, `.gitignore`                             | **Chưa có** | Cần trước khi push public                        |
| `handoff-20261202-0532-tai-cau-truc-du-an-seatly.md`                  | Created     | File handoff này, chưa commit                    |

### Artifacts to Read First

- `.zen/INDEX.md` — bản đồ zone, quy tắc đặt tài liệu.
- `.zen/TASKS.md` — 3 task: `database-design` (active), `business-analysis` (pending), `public-release` (pending).
- `.zen/knowledge/domain/context-seatly-business.md` — bối cảnh và phạm vi.
- `.zen/knowledge/domain/decisions-business-log.md` — toàn bộ quyết định.
- `.zen/knowledge/domain/rules-business-rules.md` — quy tắc kiểm chứng được.
- `.zen/knowledge/domain/data-constraints.md` — thông số cho schema.
- `.zen/tasks/active/database-design.md` — trạng thái schema, review findings, next action.
- `.zen/tasks/pending/public-release.md` — các bước public hoá còn lại.
- `.zen/knowledge/architecture/diagrams/` — 8 sơ đồ; ERD dùng `.dbml`, UML dùng `.puml`.

### Git Snapshot

```text
Branch: public (clean)
b217cdb docs: record PlantUML local toolchain
e047589 docs: add design diagrams and dbdiagram ERDs
674eef2 docs: resolve schema design decisions
9a3ec68 docs: add data constraints and database design task
c96225a docs: close OQ-12 and OQ-13
ab5ecf5 chore: record paused project state
23b34a2 chore: initialize public history

dev: e3f3d7e (legacy; intact)
wip/pre-public-2026-12-02: d6ea5a9 (local snapshot)
tag: archive/pre-nestjs-2026-12-01 (local, not pushed)
origin: git@github.com:Congglee/seatly.git
remote heads: dev, main, revert-to-1d2c789, staging (old branches; no tags)
```

Sau khi lưu handoff này, `git status` sẽ hiện file handoff là untracked; chưa commit.

## 7. Compressed Session Content

1. **Khởi động lại từ bối cảnh cũ.** Người dùng yêu cầu truy xuất session trước, xác nhận đã hiểu bối cảnh Seatly và trạng thái repo. Mục tiêu ban đầu là tái cấu trúc, không viết lại toàn bộ; backend chuyển sang NestJS; monorepo Turborepo; tận dụng archive.
2. **Lần đầu scaffold bị dừng.** Agent tạo nhánh `feat/nestjs-monorepo`, commit xoá layout cũ, tạo vài file gốc; người dùng yêu cầu dừng và hoàn tác vì chưa chốt hướng. Repo trở về `dev`, working tree chỉ còn `.git` và 387 mục xoá chưa stage.
3. **Chuyển sang business-first.** Người dùng yêu cầu brainstorming nghiệp vụ; agent thừa nhận đã coi tài liệu phạm vi là đặc tả, và chuyển sang phản biện: hồ sơ quán B, phiên, đóng phiên, order-bếp, vòng đời món, yêu cầu, bill, thanh toán, quyền, no-hard-delete, EDD/ETA, tuỳ chọn, danh tính, chuyển bàn, hạn mức, realtime, báo cáo.
4. **Chốt 16 vòng.** Các lựa chọn được ghi thành `D-001…D-022`; tài liệu nghiệp vụ được soạn trong `.zen` bằng `zen-curator`; `doctor` sạch.
5. **Làm sạch trước public.** Người dùng yêu cầu bỏ thông tin nội bộ/định danh khỏi `.zen`; agent sửa context, INDEX, decision log, open questions, task; thêm `SEATLY_LEGACY_ARCHIVE`; archive chuyển ra ngoài repo. Giải thích git tag vs branch, deleted-file history, orphan branch; tạo lịch sử public sạch `23b34a2`, snapshot `wip`, commit trạng thái `ab5ecf5`; chưa push.
6. **Chốt OQ-12/13.** Không từ chối món sau thanh toán; UI tiếng Việt với chuỗi tập trung. `doctor` sạch; commit `c96225a`.
7. **Schema design.** Chốt quy mô 100 quán/test 3, giữ toàn bộ dữ liệu, PII tối thiểu. Giao `data-architect`; nhận draft 22 bảng, rồi revise còn **21 bảng**; chốt 1A (tuỳ chọn phẳng), 2A (phiên dùng chung), 3A (tenant bằng service + test); thêm `image_url`, `SOLD_OUT`, `session_warning_minutes`, Employee tạo đơn. Ghi `D-023…D-028`, `BR-101…BR-103`, `UC-08`; commit `674eef2`.
8. **Sơ đồ.** Render 8 sơ đồ. PlantUML ERD 21 bảng quá rối; người dùng đề xuất dbdiagram.io. Agent chuyển ERD sang DBML/dbdiagram, bỏ TableGroup (PRO), export core 2711×852 và full 4044×1522; giữ PlantUML cho Use Case/Class/Sequence/Activity. Commit `e047589`.
9. **Toolchain.** Người dùng hỏi về PlantUML; agent giải thích và được yêu cầu tự cài. Đã cài Graphviz 16.1.2, PlantUML 1.2026.10, wrapper `plantuml` trên PATH, UTF-8, limit 8192; test Use Case/Class/Sequence/Activity. Ghi `.zen/shared/plantuml-toolchain.md`; commit `b217cdb`.
10. **Hiện tại.** `public` sạch, chưa push; không có code; schema chưa materialize; các task review/public release còn mở. Handoff này được tạo để tiếp tục.

## 8. Blockers, Risks, and Open Questions

- **Public release chưa push.** Remote vẫn còn 4 branch cũ; nếu chỉ push `public:main` mà không xoá branch cũ, lịch sử cũ vẫn truy cập được. Không push tag `archive/pre-nestjs-2026-12-01` và nhánh `wip`.
- **Chưa có root `README.md`, `LICENSE`, `.gitignore`.** Cần trước khi public; chọn license (MIT/Apache-2.0).
- **Schema chưa materialize/validate.** `prisma/schema.prisma` chưa tồn tại; Prisma chưa cài; `prisma validate` chưa chạy. Báo cáo rev2 đầy đủ nằm trong session data-architect (ID không ghi trong bản public).
- **Tài liệu nghiệp vụ chưa được owner review/close.** `business-analysis` đang pending.
- **Schema và bộ sơ đồ chưa được owner review.** `database-design` đang active.
- **OQ-DB còn mở:** `OQ-DB-07` (ai suspend quán), `08` (refresh token TTL/rotation), `09` (format memo ngân hàng/VietQR), `11` (ca Kitchen), `13` (danh mục lý do huỷ/từ chối), `14` (`VOIDED` vs `ABANDONED_UNPAID`). Không chặn baseline schema.
- **OQ-10/OQ-11** đã có hướng trong schema (`order_batches.idempotency_key`, `payment_qrs.version`/`invalidated_at`) nhưng chưa implement/kiểm thử.
- **Rủi ro tenant:** FK đơn cột không chặn FK chéo tenant; bù bằng service + integration test; composite FK là hardening.
- **Rủi ro phiên dùng chung:** mọi thiết bị có QR có thể huỷ món `PENDING`/tạo yêu cầu; đã chấp nhận trong D-024; ghi rõ khi làm auth.
- **dbdiagram free plan:** watermark "dbdiagram.io" ở góc ảnh; TableGroup là PRO nên đã bỏ. ERD full rất rộng; nên in A3 hoặc zoom.
- **Toolchain PATH:** user PATH đã có `plantuml`/Graphviz nhưng process OpenCode hiện tại có thể còn PATH cũ; mở terminal mới hoặc dùng wrapper `plantuml` (xem `shared/plantuml-toolchain.md`).
- **Repo chưa có code:** mọi implementation (monorepo, NestJS, Prisma, frontend) còn chưa bắt đầu; không tự scaffold khi chưa được duyệt.

## 9. Recommended Next Actions

1. **Review bộ tài liệu nghiệp vụ** trong `.zen/knowledge/domain/`; nếu ổn, đóng task `business-analysis`. Ghi nhận mọi chỉnh sửa vào decision log, không sửa lịch sử quyết định.
2. **Review schema rev2 + 8 sơ đồ**; đọc task `database-design` và báo cáo trong session data-architect (ID không ghi trong bản public); chốt vị trí materialize (`apps/api/prisma/schema.prisma` sau khi scaffold, hoặc `prisma/schema.prisma` tạm). Xin phép cài Prisma và chạy `prisma validate` trước khi viết migration.
3. **Public release** theo `.zen/tasks/pending/public-release.md`: thêm `README.md`, `LICENSE`, `.gitignore`; chọn license; `git push --force origin public:main`; xoá `dev`, `staging`, `revert-to-1d2c789`; không push tag/wip; kiểm tra `git ls-remote --heads/--tags`.
4. **Khi người dùng cho phép implementation:** scaffold Turborepo + pnpm; `apps/api` NestJS (Express), `apps/web` Next.js; dùng schema rev2; tham chiếu pattern từ codebase tham chiếu nội bộ; làm auth/tenant trước.
5. **Chốt OQ-DB-08/09/11/13/14** trong thiết kế auth/payment/vận hành; ghi quyết định mới, không sửa quyết định cũ.

## 10. Continuation Instructions

Paste đoạn này vào context tiếp theo:

```text
Bạn đang tiếp tục công việc từ một tài liệu handoff. Trước tiên hãy đọc toàn bộ tài liệu này, sau đó kiểm tra các file/artifact được tham chiếu trước khi thay đổi. Giữ nguyên các ràng buộc và quyết định đã liệt kê. Bắt đầu từ hành động được đề xuất số 1 trừ khi trạng thái repo đã thay đổi; nếu đã thay đổi, giải thích khác biệt trước khi tiếp tục. Không tự ý code, cài dependency, chạy migration hay push remote khi chưa được người dùng duyệt.
```

## 11. Recommended Skills / Tools for the Next Session

- `session-handoff-compressor` — nếu cần tạo handoff tiếp theo.
- `opencode-memory` — đọc lại session nguồn và session data-architect (ID không ghi trong bản public).
- `zen-curator` — kiểm tra `.zen` (`doctor`, `status`), cập nhật task.
- `data-architect` — materialize/review schema rev2; không chạy migration nếu chưa duyệt.
- `diagram-intelligence` + PlantUML CLI — chỉnh 6 sơ đồ UML; dbdiagram/DBML cho ERD.
- `change-safety-dialogue` — trước khi đổi business rule, schema, public release hoặc auth.
- `code-review`/`sentinel` — khi bắt đầu có code.

## 12. Verification Commands for the User to Run

```powershell
git status --short --branch
git log --oneline -8
node "<zen-curator>/scripts/zen.mjs" doctor ".zen" --strict
plantuml -version
git ls-remote --heads origin
```

- `git status` sẽ thấy file handoff untracked (nếu chưa commit).
- `git ls-remote` chỉ đọc; kỳ vọng thấy 4 branch cũ trên remote.
- **Chưa chạy:** `prisma validate`, migration, seed; Prisma chưa được cài. Không chạy `git push --tags` hoặc `--mirror`.

## 13. Data Sources and Provenance

- **Sources used:** `opencode-memory` — session nguồn (ID không ghi trong bản public; 44 user prompt, 374 message, cập nhật 2026-12-02 05:31); visible active-session context; `git status`/`git log`; các file `.zen`; kết quả test PlantUML/Graphviz.
- **Schema source:** session data-architect (ID không ghi trong bản public) — báo cáo rev2 đầy đủ; không phải file trong repo.
- **Sources unavailable/skipped:** `prisma validate`, migration, seed — chưa chạy; code chưa có.
- **Redacted content:** không có secret; session ID, tên codebase tham chiếu nội bộ và chi tiết không phù hợp để public đã được loại khỏi bản này; đường dẫn archive private không ghi vào tài liệu.
