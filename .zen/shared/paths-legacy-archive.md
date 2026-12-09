---
title: Legacy archive path convention
type: shared
status: active
updated: 2026-12-01
last_verified: 2026-12-01
---

# Quy ước tham chiếu mã nguồn cũ

> Mục đích: cho agent và người đọc biết cách tìm mã nguồn Seatly trước khi tái cấu trúc, mà không ghi đường dẫn tuyệt đối vào tài liệu công khai.

## Cách tham chiếu

- **Mã nguồn cũ không nằm trong repo public này.** Maintainer giữ bản legacy trong một repo private hoặc archive ngoài repo; tag `archive/pre-nestjs-2026-12-01` nằm ở repo private đó, không được push sang public.
- **Bản đầy đủ:** nếu cần cả file không được commit như biến môi trường và tệp tải lên, maintainer đặt biến môi trường `SEATLY_LEGACY_ARCHIVE` trỏ tới thư mục archive trên máy đang làm việc.
- **Không ghi giá trị** của `SEATLY_LEGACY_ARCHIVE` vào tài liệu, commit, log, ảnh chụp hay câu trả lời công khai.

## Cách dùng

- Agent: nếu là maintainer, đọc `SEATLY_LEGACY_ARCHIVE`; nếu chưa đặt, hỏi maintainer. Không tìm tag legacy trong repo public.
- Tài liệu knowledge: chỉ nhắc tên biến, không nhắc đường dẫn tuyệt đối và không nhắc tag như thể nó có trong public repo.
- Khi archive được di chuyển, chỉ cần đổi biến môi trường; không sửa tài liệu.
- Repo public là nguồn sự thật cho hệ thống mới; archive private chỉ để tham chiếu hành vi cũ.

## Unknowns

- Chưa có script kiểm tra biến này; đây là quy ước, không phải cơ chế đã triển khai.
- Archive legacy mặc định không được public cùng repo; nếu muốn public, cần quyết định riêng và rà soát lại.
