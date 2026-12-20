---
title: Turborepo — vai trò, task graph, cache và giới hạn
type: research
date: 2026-12-09
status: done
confidence: high
updated: 2026-12-20
---

# Turborepo: vai trò, task graph, cache và giới hạn

> Câu hỏi: Turborepo làm gì, không làm gì, và liên quan thế nào đến monorepo, package manager và microservices?

> Cập nhật 2026-12-20: kết luận đã được dùng cho quyết định scaffold M0 (Turborepo 2.11.14 trong monorepo pnpm); tài liệu giữ làm research lịch sử ngày 2026-12-09.

## Phạm vi

Trong phạm vi: vai trò task runner, `turbo.json`, task graph, cache, package manager support, boundaries, prune và các giới hạn chính.

Ngoài phạm vi: benchmark, cấu hình chi tiết cho một repository cụ thể, remote cache production.

## Cách thực hiện

- Đọc Turborepo docs: installation, configuration, boundaries và prune; lastUpdated 2026-12-08.
- Đối chiếu với mô hình monorepo và package manager.
- Không chạy Turborepo trong repository này.

## Thiếu capability

- Chưa chạy `turbo` thực tế trong repository.
- Chưa đo cache hit/miss hoặc thời gian build.
- Chưa thử remote cache.
- Chưa thử `turbo boundaries` với một repository thật.

## Bằng chứng

- https://turborepo.com/docs/getting-started/installation
- https://turborepo.com/docs/reference/configuration
- https://turborepo.com/docs/reference/boundaries
- https://turborepo.com/docs/reference/prune

## Kết quả

### Turborepo là gì

Turborepo là task runner cho monorepo JavaScript/TypeScript. Nó không phải package manager, không phải bundler và không compile code. Nó đọc `turbo.json`, dựng task graph, chạy task theo thứ tự phụ thuộc, chạy song song khi có thể và cache kết quả.

### Task graph

`turbo.json` khai báo task trong key `tasks`. `dependsOn: ["^build"]` nghĩa là task `build` phải chờ build của các package phụ thuộc. `outputs` cho biết thư mục cần cache. `dev` là task persistent, không cache.

Ví dụ tối thiểu:

```json
{
  "$schema": "https://turborepo.dev/schema.json",
  "tasks": {
    "build": {
      "dependsOn": ["^build"],
      "outputs": ["dist/**", ".next/**", "!.next/cache/**"]
    },
    "lint": {},
    "typecheck": {
      "dependsOn": ["^typecheck"]
    },
    "dev": {
      "cache": false,
      "persistent": true
    }
  }
}
```

### Cache

Turborepo hash input của task, gồm source file, dependency graph, lockfile, cấu hình và biến môi trường được khai báo. Hash trùng thì Turbo replay log và restore output thay vì chạy lại. Hash đổi thì task chạy lại.

Cache chỉ đúng khi `inputs`, `outputs` và `env` được khai báo đúng. Nếu thiếu biến môi trường ảnh hưởng build, Turbo có thể dùng cache cũ. Nếu `outputs` sai, artifact restore có thể thiếu.

### Package manager support

Turborepo hỗ trợ npm, Yarn, pnpm và Bun. Docs hiện tại khuyến nghị khai báo package manager qua `devEngines.packageManager`; trường `packageManager` cấp cao vẫn được hỗ trợ. Turborepo dùng lockfile để hash và dựng package graph.

### Boundaries

Bản trả lời trước nói Turborepo không enforce boundary. Điều này không còn đúng với docs hiện tại. Turborepo có command thử nghiệm `turbo boundaries`, kiểm tra:

- import file nằm ngoài package;
- import package không được khai báo trong `package.json`;
- rule theo tag, ví dụ package `public` không được phụ thuộc package `internal`.

Đây là tính năng experimental, chưa trưởng thành như module boundary của Nx. Không nên xem đây là guardrail duy nhất.

### Prune

`turbo prune` tạo partial monorepo cho một package mục tiêu, gồm source của các package phụ thuộc, lockfile đã rút gọn và root `package.json`. Nó hữu ích cho Docker multi-stage. `turbo prune --docker` tách `json/` và `full/` để tận dụng layer cache.

### Giới hạn

Turborepo không giải quyết:

- service discovery;
- API gateway;
- tracing, metrics, logging tập trung;
- distributed transaction;
- deployment và rollback;
- data consistency giữa service.

Nó cũng không tạo boundary nghiệp vụ. Boundary phải đến từ thiết kế module, quy ước import và review.

### Turbo 2 so với Turbo 1

Turbo 2 dùng key `tasks`. Turbo 1 dùng `pipeline`. Docs hiện tại dùng schema `https://turborepo.dev/schema.json`; URL `https://turbo.build/schema.json` là URL cũ, có thể còn redirect nhưng không nên dùng cho cấu hình mới.

## Phân loại claim

Bảng dưới đây phân loại các claim chính.

| Claim                                                                | Class                | Nguồn                                                  |
| -------------------------------------------------------------------- | -------------------- | ------------------------------------------------------ |
| Turborepo là task runner, không phải package manager hay bundler     | Authoritative        | Turborepo docs                                         |
| Turborepo hỗ trợ npm, Yarn, pnpm, Bun                                | Authoritative        | Turborepo installation docs                            |
| Turbo 2 dùng key `tasks`                                             | Authoritative        | Turborepo configuration docs                           |
| Turborepo có `turbo boundaries` ở mức experimental                   | Authoritative        | Turborepo boundaries docs                              |
| Turborepo không giải quyết service discovery, tracing hay deployment | Derived              | Từ phạm vi task runner                                 |
| "Turborepo không enforce boundary" (câu trả lời trước)               | Incorrect / outdated | Docs hiện tại có boundaries experimental               |
| Schema URL `https://turbo.build/schema.json` (câu trả lời trước)     | Outdated             | Docs hiện tại dùng `https://turborepo.dev/schema.json` |

## Kết luận

Turborepo là lớp orchestration và cache cho task trong monorepo. Nó không chọn kiến trúc monolith hay microservices, không thay package manager và không thay hạ tầng distributed. Nó hữu ích cho cả monolith lẫn microservices miễn là repository có task graph đủ rõ.

Độ tin cậy: cao cho phần docs hiện tại; chưa có bằng chứng runtime trong repository này.

## Điều chưa biết

- Hành vi cache thực tế với Next.js, NestJS và Prisma trong repository tương lai.
- Hiệu quả của `turbo boundaries` ở mức tag/rule thực tế.
- Chi phí cấu hình remote cache và CI.

## Tiếp theo

- Khi implementation bắt đầu, thêm task đơn giản trước, khai báo `env` cho biến ảnh hưởng build, rồi đo cache hit/miss.
- Nếu dùng boundary rules, ghi rõ tag và rule trong tài liệu build hoặc decision record.
