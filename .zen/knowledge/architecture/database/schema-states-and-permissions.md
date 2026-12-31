---
title: State machine và ma trận quyền theo schema
type: knowledge
status: active
updated: 2027-01-01
last_verified: 2027-01-01
---

# State machine và ma trận quyền theo schema

> TL;DR: State machine của phiên/tab, món và yêu cầu từ khách cùng ma trận quyền theo vai trò trong Seatly. Bảng invariant và ánh xạ `BR-*` vào bảng/cột nằm ở [schema-business-rules.md](./schema-business-rules.md). Đã đối chiếu schema/migration/code/`BR-*` ngày 2027-01-01; trạng thái vận hành ngoài repo (migration đã apply, e2e) giữ snapshot 2026-12-27, chưa kiểm chứng lại.

## 1. State machine

### 1.1. Phiên

```mermaid
stateDiagram-v2
    [*] --> OPEN
    OPEN --> CLOSED: tab cuối đóng, PAYMENT_CONFIRMED qua MANUAL/SEPAY
    OPEN --> CLOSED: tab cuối đóng, ABANDONED_UNPAID
    CLOSED --> [*]
```

- Owner/Employee đóng tab thủ công; luồng SePay tự ghi thu và đóng tab với `close_source = SEPAY` khi đủ điều kiện `BR-104`–`BR-110`, `BR-124`; không auto-close theo thời gian (`BR-004`, `BR-005`).
- Phiên chỉ đóng khi mọi tab đóng. `closeReason` của phiên là `PAYMENT_CONFIRMED` nếu có ít nhất một tab đã thanh toán, ngược lại `ABANDONED_UNPAID`; nguồn/người đóng/ghi chú của phiên lấy theo sự kiện đóng tab cuối cùng (`BR-123`, `settlement.ts`). Bàn trống khi không còn phiên `OPEN` (`BR-006`).
- Tab dùng chung enum `SessionStatus`/`SessionCloseReason` với phiên; `bill_tabs.close_reason` lưu lý do thật của từng tab. `VOIDED` có trong enum và CHECK `sessions_voided_note_check`/`bill_tabs_voided_note_check` (buộc `close_note`), phân biệt với `ABANDONED_UNPAID` theo `D-031`/`OQ-DB-14` (khách bỏ về so với nhân viên huỷ phiên lỗi), nhưng chưa có luồng code nào tạo `VOIDED`, kể cả trên phiên; `settlement.ts` chỉ tổng hợp phiên thành `PAYMENT_CONFIRMED`/`ABANDONED_UNPAID`. Đóng thủ công lưu `closed_by_membership_id` và `close_note`; đóng tự động để trống người đóng. Chi tiết cột ở [schema-sessions.md](./schema-sessions.md).

### 1.2. Món

```mermaid
stateDiagram-v2
    [*] --> PENDING: Guest gửi món (tạo hộ chưa triển khai)
    PENDING --> ACCEPTED: Kitchen nhận
    PENDING --> REJECTED: Kitchen từ chối
    PENDING --> CANCELLED: Guest/Employee/Owner huỷ
    ACCEPTED --> PREPARING: Kitchen bắt đầu
    ACCEPTED --> REJECTED: Kitchen từ chối
    ACCEPTED --> CANCELLED: Employee/Owner huỷ
    PREPARING --> READY: Kitchen xong
    PREPARING --> CANCELLED: Employee/Owner huỷ
    READY --> SERVED: Employee/Owner bưng
    READY --> CANCELLED: Employee/Owner huỷ
    SERVED --> [*]
    REJECTED --> [*]
    CANCELLED --> [*]
```

- `SERVED`, `REJECTED`, `CANCELLED` là trạng thái cuối (`BR-025`); mọi lần chuyển ghi `order_item_status_history` (`BR-025`).
- Một lần chuyển chỉ thắng một lần bằng transaction hoặc optimistic lock (`BR-026`); `READY` do Kitchen, `SERVED` do Owner/Employee (`BR-027`).
- Không có trạng thái `PAID` trên món (`BR-029`). Hiện chỉ Guest gửi batch/order; luồng Employee/Owner tạo đơn hộ (`BR-101`) chưa triển khai (mục `P`).
- Lý do bắt buộc khi Kitchen từ chối hoặc Owner/Employee huỷ (`order_item_status_history_reason_check`).

### 1.3. Yêu cầu từ khách

```mermaid
stateDiagram-v2
    [*] --> PENDING
    PENDING --> ACKNOWLEDGED: Nhân viên nhận
    PENDING --> CANCELLED: Khách huỷ
    ACKNOWLEDGED --> DONE: Xong
    ACKNOWLEDGED --> CANCELLED: Owner/Employee đóng
    DONE --> [*]
    CANCELLED --> [*]
```

- Mỗi phiên tối đa một `CALL_STAFF` mở; mỗi tab tối đa một `REQUEST_BILL` mở (`BR-057`, `BR-125`).
- Khách huỷ được khi `PENDING`; sau `ACKNOWLEDGED` chỉ Owner/Employee đóng (`BR-058`).
- Đóng tab huỷ `REQUEST_BILL` còn mở của tab; đóng phiên huỷ các yêu cầu còn mở của phiên (`BR-125`).

## 2. Ma trận quyền

| Hành động                           | Owner           | Employee        | Kitchen       | Guest                         |
| ----------------------------------- | --------------- | --------------- | ------------- | ----------------------------- |
| Quản lý món, giá, tuỳ chọn          | Có              | Có              | Không         | Không                         |
| Bật/tắt `SOLD_OUT`                  | Có              | Có              | Có            | Không                         |
| Đặt `HIDDEN`                        | Có              | Không           | Không         | Không                         |
| Quản lý bàn/QR                      | Có              | Có              | Không         | Không                         |
| Ngưng bàn/món                       | Có              | Không           | Không         | Không                         |
| Mở phiên / chọn hoặc tạo tab (QR)   | Có              | Có              | Không         | Có (QR bàn)                   |
| Tạo/đổi tên nhóm thanh toán         | Có              | Có              | Không         | Tạo tab mới, đặt nhãn ban đầu |
| Đóng tab / đóng phiên tổng hợp      | Có              | Có              | Không         | Không                         |
| Chuyển món/cả đợt giữa tab mở       | Có              | Có              | Không         | Không                         |
| Chuyển bàn                          | Có              | Có              | Không         | Không                         |
| Tạo đơn thay khách                  | Chưa triển khai | Chưa triển khai | Không         | Không                         |
| Nhận/từ chối/chế biến món           | Có              | Không           | Có            | Không                         |
| Đánh `SERVED`                       | Có              | Có              | Không         | Không                         |
| Huỷ món sau `PENDING`               | Có              | Có              | Không         | Không                         |
| Nhận/đóng yêu cầu                   | Có              | Có              | Không         | Không                         |
| Xác nhận thanh toán thủ công        | Có              | Có              | Không         | Không                         |
| Xử lý ngoại lệ SePay / xem đối soát | Có              | Không           | Không         | Không                         |
| Mở ca thu ngân                      | Có              | Có              | Không         | Không                         |
| Chốt ca thu ngân                    | Có              | Ca mình mở      | Không         | Không                         |
| Quản lý tài khoản nhân viên         | Có              | Không           | Không         | Không                         |
| Cấu hình tài khoản nhận tiền        | Có              | Không           | Không         | Không                         |
| Xem hạn mức                         | Có              | Không           | Không         | Không                         |
| Xem báo cáo doanh thu               | Có              | Không           | Không         | Không                         |
| Thao tác trong tab/phiên            | Có              | Có              | Theo hàng đợi | Tab mình                      |

Ghi chú: "Có" nghĩa là trong phạm vi quán của membership; mọi kiểm tra quyền phải chạy sau khi xác định tenant từ membership, không tin `restaurant_id` do client gửi.

## Liên kết

- [Quy tắc nghiệp vụ gắn với schema](./schema-business-rules.md)
- [Quy tắc nghiệp vụ](../../domain/rules-business-rules.md)
- [Phiên phục vụ và tab](./schema-sessions.md)
- [Check, unique và FK](./schema-constraints.md)
