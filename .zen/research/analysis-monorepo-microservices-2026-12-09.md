---
title: Monorepo và microservices — quan hệ và khác biệt
type: research
date: 2026-12-09
status: done
confidence: high
updated: 2026-12-20
---

# Monorepo và microservices: quan hệ và khác biệt

> Câu hỏi: Monorepo và microservices có liên quan gì nhau? Có thể dùng monorepo cho microservices không?

> Cập nhật 2026-12-20: kết luận đã được dùng cho quyết định scaffold M0 (monorepo pnpm + Turborepo, NestJS/Next.js); tài liệu giữ làm research lịch sử ngày 2026-12-09.

## Phạm vi

Trong phạm vi: định nghĩa monorepo, monolith, microservices; hai trục repository và runtime; các tổ hợp; ưu nhược điểm; anti-pattern distributed monolith.

Ngoài phạm vi: đánh giá một repository cụ thể, thiết kế service, benchmark chi phí vận hành.

## Cách thực hiện

- Đối chiếu định nghĩa phổ biến của monorepo, monolith và microservices.
- Lập ma trận hai trục: repository topology và runtime topology.
- Phân tích các tổ hợp, chi phí boundary và điều kiện tách service.
- Không chạy thử microservices; đây là phân tích khái niệm.

## Thiếu capability

- Không có hệ thống microservices thực tế để đo.
- Không có dữ liệu team size, scale, SLA hoặc ngân sách vận hành.
- Không có benchmark chi phí network, observability hoặc deployment.

## Bằng chứng

- Định nghĩa khái niệm phổ biến; không có nguồn nội bộ cho phần này.
- Trạng thái repository ngày 2026-12-09: chỉ có `.zen/` và `AGENTS.md`, chưa có application code.

## Kết quả

### Hai trục độc lập

Monorepo trả lời câu hỏi code nằm ở đâu. Microservices trả lời câu hỏi runtime gồm bao nhiêu deployable và giao tiếp thế nào. Hai câu hỏi này không quyết định nhau.

Bảng dưới đây tách hai trục để thấy bốn tổ hợp.

|            | Một backend deployable           | Nhiều service deployable     |
| ---------- | -------------------------------- | ---------------------------- |
| Một repo   | Monolith/modulith trong monorepo | Microservices trong monorepo |
| Nhiều repo | Monolith trong polyrepo          | Microservices trong polyrepo |

### Monorepo không phải monolith

Monorepo là chiến lược repository. Monolith là cách backend chạy trong một process. Một monorepo có thể chứa một monolith, một modular monolith hoặc nhiều microservices. Ngược lại, microservices có thể nằm trong một repo hoặc nhiều repo.

### Microservices cần gì

Một service chỉ thực sự là microservice khi:

- deploy độc lập;
- sở hữu dữ liệu của mình;
- giao tiếp qua network hoặc message;
- có boundary nghiệp vụ rõ;
- có thể scale và fail độc lập.

Nếu các service dùng chung database, deploy cùng nhau và thay đổi đồng thời, đó là distributed monolith.

### Monorepo + microservices

Monorepo giúp:

- sửa contract và client trong một PR;
- chia sẻ OpenAPI, protobuf, DTO, type;
- thống nhất tooling và CI;
- dùng task graph/cache để chỉ build service bị ảnh hưởng;
- refactor và tìm code xuyên service dễ hơn.

Monorepo không giúp:

- tạo boundary;
- service discovery;
- tracing, metrics, logging tập trung;
- distributed transaction;
- deployment độc lập.

Chi phí: dễ import chéo, CI lớn, ownership mờ, shared library lệch version. Cần CODEOWNERS, boundary rules, contract versioning và pipeline riêng cho từng service.

### Polyrepo + microservices

Polyrepo giúp boundary cứng, release độc lập, phân quyền rõ và repo nhỏ. Đổi lại, thay đổi xuyên service cần nhiều PR, contract dễ lệch, tooling lặp và refactor khó hơn.

### Câu hỏi quyết định

Bảng dưới đây là các câu hỏi nên trả lời trước khi chọn tổ hợp.

| Câu hỏi                              | Nghiêng monorepo | Nghiêng polyrepo   |
| ------------------------------------ | ---------------- | ------------------ |
| Thay đổi xuyên service thường xuyên? | Có               | Không              |
| Một team sở hữu nhiều service?       | Có               | Nhiều team độc lập |
| Cần release độc lập tuyệt đối?       | Không            | Có                 |
| Cần tách quyền truy cập code?        | Không            | Có                 |
| CI đủ mạnh để affected builds?       | Có               | Không cần          |

## Phân loại claim

Bảng dưới đây phân loại các claim chính của tài liệu.

| Claim                                                           | Class             | Nguồn                                |
| --------------------------------------------------------------- | ----------------- | ------------------------------------ |
| Monorepo là chiến lược repository, không phải kiến trúc runtime | Authoritative     | Định nghĩa phổ biến                  |
| Microservices là kiến trúc runtime/deployment                   | Authoritative     | Định nghĩa phổ biến                  |
| Monorepo có thể chứa monolith hoặc microservices                | Derived           | Từ hai định nghĩa                    |
| Microservices không bắt buộc polyrepo                           | Derived           | Từ hai định nghĩa                    |
| Repository hiện tại chưa có application code                    | Observed          | Kiểm tra root ngày 2026-12-09        |
| "Nên dùng monorepo + modular monolith"                          | Decision required | Chưa được chấp thuận; chỉ là đề xuất |

## Kết luận

Monorepo và microservices là hai trục độc lập. Monorepo có thể chứa monolith hoặc microservices; microservices có thể nằm trong monorepo hoặc polyrepo. Kết hợp monorepo + microservices khả thi, nhưng cần boundary, ownership và hạ tầng distributed. Không có lý do kỹ thuật để mặc định microservices nếu chưa có nhu cầu scale, release hoặc ownership.

Độ tin cậy: cao cho phần khái niệm; trung bình cho phần khuyến nghị vì chưa có dữ liệu dự án cụ thể.

## Điều chưa biết

- Quy mô, team size, SLA và ngân sách vận hành của dự án tương lai.
- Boundary nghiệp vụ thực tế và mức coupling giữa các module.
- Chi phí observability, deployment và data consistency của microservices.

## Tiếp theo

- Nếu bước sang implementation, chốt deployment model và module boundary trước khi tách service.
- Khi có quyết định chính thức, chuyển kết luận ổn định sang `knowledge/decisions/` và giữ tài liệu này làm bản ghi ngày 2026-12-09.
