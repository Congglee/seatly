---
title: So sánh package manager cho monorepo và Turborepo
type: research
date: 2026-12-09
status: done
confidence: medium
updated: 2026-12-20
---

# So sánh package manager cho monorepo và Turborepo

> Câu hỏi: pnpm có bắt buộc cho monorepo/Turborepo không? npm, Yarn và Bun có dùng được không, và khác gì so với pnpm?

> Cập nhật 2026-12-20: kết luận đã được dùng cho quyết định scaffold M0 (chọn pnpm 11.5.0); tài liệu giữ làm research lịch sử ngày 2026-12-09.

## Phạm vi

Trong phạm vi: workspace protocol, dependency isolation, tốc độ và dung lượng ở mức khái niệm, lệnh CI, mức trưởng thành của monorepo features.

Ngoài phạm vi: benchmark thực tế, migration repository, cấu hình chi tiết, quyết định cuối cùng cho dự án.

## Cách thực hiện

- Đọc trang cài đặt Turborepo ngày 2026-12-09; trang này liệt kê npm, Yarn, pnpm và Bun.
- Thử workspace protocol trong thư mục tạm:
  - npm 10.8.2 và npm 11.17.0 với `workspace:*`;
  - npm 11.17.0 với `"*"`;
  - pnpm 11.5.0;
  - Yarn 4.18.1;
  - Bun 1.3.14.
- Kiểm tra help của Bun và Yarn để xác nhận flag workspace.
- Kiểm tra `engines` của pnpm 10 và pnpm 11 qua npm registry.
- Không benchmark thời gian cài hoặc dung lượng đĩa.

## Thiếu capability

- Không có benchmark install, CI hoặc Docker.
- Không thử migration một repository thật.
- Không thử Windows symlink, antivirus hoặc OneDrive.
- Không thử Prisma, NestJS, Next.js với từng package manager.
- Không có dữ liệu production.

## Bằng chứng

- Turborepo installation docs, lastUpdated 2026-12-08: https://turborepo.com/docs/getting-started/installation
- Kết quả thử trong thư mục tạm ngày 2026-12-09:
  - npm 10.8.2 và npm 11.17.0: `workspace:*` trả `EUNSUPPORTEDPROTOCOL`.
  - npm 11.17.0 với `"*"`: `package-lock.json` ghi `"link": true` cho package workspace.
  - pnpm 11.5.0: tạo `pnpm-lock.yaml`.
  - Yarn 4.18.1: tạo `yarn.lock` và `.pnp.cjs`.
  - Bun 1.3.14: tạo `bun.lock`.
- `npm view pnpm@11.5.0 engines`: Node >=22.13.
- `npm view pnpm@10.34.9 engines`: Node >=18.12.

## Kết quả

### Turborepo không bắt buộc pnpm

Turborepo hỗ trợ cả bốn package manager. Nó đọc package manager declaration và lockfile để biết cách chạy task và hash cache. pnpm phổ biến vì hợp monorepo, không phải vì Turborepo yêu cầu.

### Vì sao pnpm thường được chọn

- `workspace:*` rõ nghĩa.
- Strict `node_modules`, giảm phantom dependency.
- Content-addressable store, tiết kiệm đĩa.
- `--filter`, `-r`, `--changed`, catalogs.
- `pnpm deploy` cho deployable độc lập.
- Kiểm soát lifecycle script; theo tài liệu pnpm 10 trở lên chặn script mặc định. Điều này chưa được kiểm chứng trong môi trường hiện tại.

### Ma trận so sánh

Bảng dưới đây tóm tắt khác biệt thực tế khi dùng với Turborepo.

| Tiêu chí              | pnpm                             | npm                 | Yarn 4                     | Bun                             |
| --------------------- | -------------------------------- | ------------------- | -------------------------- | ------------------------------- |
| Dùng với Turborepo    | Có                               | Có                  | Có                         | Có                              |
| `workspace:*`         | Có                               | Không               | Có                         | Có                              |
| Cô lập dependency     | Strict, symlink                  | Hoisted             | PnP mặc định               | Chọn `isolated` hoặc `hoisted`  |
| Tốc độ install        | Nhanh                            | Chậm hơn            | Nhanh                      | Thường nhanh nhất               |
| Dung lượng đĩa        | Thấp nhờ store                   | Cao hơn             | Thấp với cache/PnP         | Thấp với cache                  |
| Tương thích ecosystem | Cao, có gotcha                   | Cao nhất            | Trung bình với PnP         | Đang tăng, trẻ hơn              |
| Lockfile              | `pnpm-lock.yaml`                 | `package-lock.json` | `yarn.lock`                | `bun.lock`                      |
| Lệnh CI               | `pnpm install --frozen-lockfile` | `npm ci`            | `yarn install --immutable` | `bun install --frozen-lockfile` |

Các mục tốc độ và dung lượng trong bảng là đánh giá định tính, chưa benchmark; xem phần Điều chưa biết.

### npm

Ưu điểm: có sẵn, tương thích cao, workspaces đủ dùng, `npm ci`, `overrides`.

Nhược điểm: hoisting tạo phantom dependency, không có `workspace:*`, chậm và tốn đĩa hơn, lọc workspace kém linh hoạt, không có catalogs. npm dùng `"*"` hoặc `file:`; nó link workspace khi version khớp, nếu không có thể kéo bản từ registry.

### pnpm

Ưu điểm: strict, nhanh, tiết kiệm đĩa, workspace protocol, filter mạnh, catalogs, deploy, kiểm soát build script.

Nhược điểm: strictness có thể làm package cũ lỗi; cần approve build script; symlink có edge case; cần cài thêm; command khác npm.

### Yarn 4

Ưu điểm: PnP cô lập mạnh, zero-install, constraints, workspaces foreach, `workspace:*`.

Nhược điểm: PnP không tương thích mọi package; learning curve; Corepack; một số tool cần `nodeLinker: node-modules`. Yarn 1 là legacy, không nên chọn cho dự án mới.

### Bun

Ưu điểm: rất nhanh, workspaces, `workspace:*`, `--filter`, `--workspaces`, `--frozen-lockfile`, `bun.lock` text, một binary.

Nhược điểm: ecosystem trẻ, ít kinh nghiệm monorepo lớn, ít template Turborepo, native module và runtime compatibility cần kiểm tra.

### Khuyến nghị

- Default: pnpm, vì cân bằng giữa guardrail, tốc độ, đĩa và workspace features.
- Fallback: npm nếu cần zero setup và repository nhỏ.
- Yarn 4 nếu đã dùng Yarn hoặc cần PnP/constraints.
- Bun nếu ưu tiên tốc độ, repository mới và chấp nhận rủi ro ecosystem.

Khuyến nghị này là judgment, không phải kết luận từ benchmark.

## Phân loại claim

Bảng dưới đây phân loại các claim chính.

| Claim                                  | Class             | Nguồn                                         |
| -------------------------------------- | ----------------- | --------------------------------------------- |
| Turborepo hỗ trợ npm, Yarn, pnpm, Bun  | Authoritative     | Turborepo installation docs                   |
| npm không hỗ trợ `workspace:*`         | Observed          | Thử npm 10.8.2 và 11.17.0                     |
| pnpm, Yarn 4, Bun hỗ trợ `workspace:*` | Observed          | Thử trong thư mục tạm                         |
| npm dùng `"*"` để link workspace       | Observed          | `package-lock.json` có `"link": true`         |
| Yarn 4 mặc định PnP                    | Observed          | `yarn install` tạo `.pnp.cjs`                 |
| pnpm 11 cần Node >=22.13               | Observed          | npm registry `engines`                        |
| pnpm nhanh hơn npm, Bun nhanh nhất     | Unknown           | Chưa benchmark                                |
| pnpm là lựa chọn tốt nhất cho monorepo | Decision required | Khuyến nghị, chưa được chấp thuận             |
| Yarn PnP có vấn đề tương thích         | Derived           | Rủi ro đã biết, chưa thử trong repository này |
| pnpm chặn lifecycle script mặc định    | Unknown           | Tài liệu pnpm nói vậy; chưa kiểm chứng        |

## Kết luận

Cả bốn package manager đều dùng được với Turborepo. pnpm là lựa chọn cân bằng nhất cho monorepo nhiều package, nhưng không phải bắt buộc. npm đủ dùng cho repository nhỏ; Yarn 4 phù hợp nếu đã dùng Yarn; Bun phù hợp nếu ưu tiên tốc độ và chấp nhận rủi ro.

Độ tin cậy: trung bình. Phần workspace protocol và package manager support có bằng chứng trực tiếp; phần tốc độ và ecosystem là đánh giá định tính.

## Điều chưa biết

- Thời gian install, dung lượng đĩa và thời gian CI thực tế.
- Độ tương thích với Prisma, NestJS, Next.js và native module.
- Hành vi trên Windows với symlink, antivirus và OneDrive.
- Chi phí migration nếu đổi package manager sau này.

## Tiếp theo

- Nếu implementation bắt đầu, chọn một package manager, pin version và chạy benchmark nhỏ nếu tốc độ là tiêu chí.
- Ghi quyết định chính thức vào `knowledge/decisions/` khi đã chốt.
