---
title: Đánh giá các câu trả lời trước về monorepo, pnpm và Turborepo
type: research
date: 2026-12-09
status: archived
confidence: high
updated: 2026-12-21
---

# Đánh giá các câu trả lời trước về monorepo, pnpm và Turborepo

> Archived 2026-12-21. This review informed the initial workspace setup. See the [workspace architecture](../../knowledge/architecture/architecture-monorepo-packages.md) for the current package structure and the [setup record](../../tasks/done/monorepo-scaffold/monorepo-scaffold.md) for the implementation decisions.

> Câu hỏi: Những câu trả lời trước đúng ở đâu, sai hoặc thiếu ở đâu, và cần sửa gì trước khi dùng làm nền?

> Cập nhật 2026-12-20: kết luận đã được dùng cho quyết định scaffold M0; tài liệu giữ làm research lịch sử ngày 2026-12-09.

## Phạm vi

Trong phạm vi: các claim đã nêu về monorepo, microservices, pnpm, npm, Yarn, Bun và Turborepo.

Ngoài phạm vi: đánh giá code (chưa có), quyết định cuối cùng cho dự án, benchmark hiệu năng.

## Cách thực hiện

- So lại từng claim với docs và kết quả thử ngày 2026-12-09.
- Phân loại: giữ nguyên, cần hạ mức, cần sửa, cần bỏ.
- Tách fact khỏi recommendation.
- Ghi lại các điểm chưa kiểm chứng thay vì che bằng câu khẳng định.

## Thiếu capability

- Không có benchmark thời gian install, dung lượng đĩa hoặc CI.
- Không có implementation thực tế trong repository.
- Không có phản hồi từ môi trường đích về symlink, antivirus hoặc OneDrive.
- Không thử Prisma, NestJS, Next.js với từng package manager.

## Bằng chứng

- Turborepo docs: installation, configuration, boundaries, prune; lastUpdated 2026-12-08.
- Thử workspace protocol trong thư mục tạm với npm 10.8.2, npm 11.17.0, pnpm 11.5.0, Yarn 4.18.1 và Bun 1.3.14.
- Kiểm tra `engines` của pnpm 10 và pnpm 11 qua npm registry.
- Trạng thái repository ngày 2026-12-09: root chỉ có `.zen/` và `AGENTS.md`, chưa có application code.

## Kết quả

### Những điểm giữ nguyên

- Monorepo và microservices là hai trục độc lập.
- Monorepo có thể chứa monolith hoặc microservices; microservices không bắt buộc polyrepo.
- Turborepo hỗ trợ npm, Yarn, pnpm và Bun.
- npm không hỗ trợ `workspace:*`; pnpm, Yarn 4 và Bun có hỗ trợ.
- Yarn 4 mặc định dùng PnP.
- pnpm 11 cần Node >=22.13; pnpm 10 cần Node >=18.12.

### Những điểm cần sửa

1. **"Repository hiện tại là monorepo + modular monolith"** — sai ở thời điểm trả lời. Repository chưa có application code, chưa có `apps/` hay `packages/`. Đó là cấu trúc dự kiến, không phải trạng thái quan sát được.
2. **"Turborepo không enforce boundary"** — lỗi thời. Docs hiện tại có command thử nghiệm `turbo boundaries`, kiểm tra import ngoài package, dependency không khai báo và rule theo tag. Nó chưa trưởng thành như Nx nhưng không còn là "không có".
3. **Schema URL `https://turbo.build/schema.json`** — docs hiện tại dùng `https://turborepo.dev/schema.json`. URL cũ có thể còn redirect, nhưng cấu hình mới nên dùng URL mới.
4. **`packageManager` field** — vẫn được hỗ trợ, nhưng docs hiện tại khuyến nghị `devEngines.packageManager`. Câu trả lời trước thiếu nuance này.
5. **"pnpm nhanh hơn npm, Bun nhanh nhất"** — chưa benchmark. Đây là đánh giá định tính, không phải kết quả đo.
6. **"pnpm 10+ chặn lifecycle script"** — theo tài liệu pnpm, nhưng chưa kiểm chứng trong môi trường này. Cần hạ mức xuống "documented, chưa kiểm chứng".
7. **"Yarn PnP compatibility issues", "Bun ecosystem trẻ"** — rủi ro định tính, chưa thử trong repository này. Nên giữ như cảnh báo, không phải kết luận.

### Những điểm là recommendation, không phải fact

- pnpm là default; npm là fallback; Yarn 4 và Bun chỉ khi có lý do cụ thể.
- Monorepo + modular monolith là hướng đề xuất, chưa được chấp thuận.
- Dùng Node 22 hoặc Node 24 là đề xuất vận hành, không phải yêu cầu của Turborepo.

### Bài học cho lần sau

- Kiểm tra docs hiện tại trước khi nói một tính năng "không tồn tại".
- Không dùng "hiện tại" khi repository chưa có code; nói rõ "dự kiến" hoặc "đề xuất".
- Tách fact, derived, recommendation và unknown ngay trong câu trả lời.
- Chỉ dùng so sánh tốc độ khi có benchmark hoặc ghi rõ là định tính.

## Phân loại claim

Bảng dưới đây là kết luận đánh giá cho từng nhóm claim.

| Claim                                              | Đánh giá        | Xử lý                               |
| -------------------------------------------------- | --------------- | ----------------------------------- |
| Monorepo và microservices là hai trục độc lập      | Đúng            | Giữ                                 |
| Monorepo có thể chứa monolith hoặc microservices   | Đúng            | Giữ                                 |
| Microservices không bắt buộc polyrepo              | Đúng            | Giữ                                 |
| Turborepo hỗ trợ npm, Yarn, pnpm, Bun              | Đúng            | Giữ                                 |
| npm không hỗ trợ `workspace:*`                     | Đúng            | Giữ, kèm version đã thử             |
| pnpm, Yarn 4, Bun hỗ trợ `workspace:*`             | Đúng            | Giữ                                 |
| Yarn 4 mặc định PnP                                | Đúng            | Giữ                                 |
| pnpm 11 cần Node >=22.13                           | Đúng            | Giữ                                 |
| Repository hiện tại là monorepo + modular monolith | Sai             | Sửa thành "dự kiến"                 |
| Turborepo không enforce boundary                   | Sai / lỗi thời  | Sửa theo docs hiện tại              |
| Schema URL `turbo.build`                           | Cũ              | Đổi sang `turborepo.dev`            |
| `packageManager` là cách duy nhất                  | Thiếu nuance    | Bổ sung `devEngines.packageManager` |
| pnpm nhanh hơn npm, Bun nhanh nhất                 | Chưa kiểm chứng | Hạ mức thành định tính              |
| pnpm là lựa chọn tốt nhất cho monorepo             | Judgment        | Giữ như recommendation              |

## Kết luận

Phần khái niệm chính xác. Có hai lỗi đáng chú ý: mô tả sai trạng thái repository và bỏ sót `turbo boundaries`. Ngoài ra, một số so sánh tốc độ và compatibility được nói như fact nhưng chưa có benchmark.

Khuyến nghị pnpm vẫn hợp lý như một default cho monorepo nhiều package, nhưng phải được ghi là judgment. Không có package manager nào thắng tuyệt đối.

Độ tin cậy: cao cho phần đánh giá vì có docs và test trực tiếp; trung bình cho các kết luận về hiệu năng và ecosystem.

## Điều chưa biết

- Thời gian install, dung lượng đĩa và thời gian CI thực tế.
- Độ tương thích với Prisma, NestJS, Next.js và native module.
- Hành vi trên Windows với symlink, antivirus và OneDrive.
- Quyết định cuối cùng của dự án.

## Tiếp theo

- Dùng ba tài liệu analysis làm nền: [monorepo và microservices](../../research/analysis-monorepo-microservices-2026-12-09.md), [package manager](../../research/analysis-package-managers-2026-12-09.md), [Turborepo](../../research/analysis-turborepo-2026-12-09.md).
- Khi implementation bắt đầu, tạo decision record cho package manager và chạy benchmark nhỏ nếu tốc độ là tiêu chí.
