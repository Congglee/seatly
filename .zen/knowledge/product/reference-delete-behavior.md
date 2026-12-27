---
title: Quy ước xoá dữ liệu và CRUD trong Seatly
type: knowledge
status: active
updated: 2026-12-27
last_verified: 2026-12-27
---

# Quy ước xoá dữ liệu và CRUD trong Seatly

> TL;DR: Seatly dùng quy ước no-hard-delete cho dữ liệu gắn với lịch sử giao dịch. Món, bàn và tài khoản nhân viên không có thao tác xoá cứng; chúng chuyển sang trạng thái ẩn hoặc ngưng. Chỉ danh mục rỗng và tuỳ chọn chưa dùng mới có `DELETE` thật.

## 1. Bối cảnh

Câu hỏi thường gặp khi rà giao diện quản lý là vì sao gần như không thấy nút `Delete`. Câu trả lời nằm ở quyết định nghiệp vụ `D-011` và quy tắc `BR-030`: món và bàn không bị xoá cứng để giữ lịch sử đơn và báo cáo. Phần còn lại của tài liệu đối chiếu quy tắc đã chốt (Authoritative) với controller, service, schema và giao diện tại ngày 2026-12-27 (Observed). Nguồn chuẩn vẫn là [nhật ký quyết định](../domain/decisions-business-log.md), [quy tắc nghiệp vụ](../domain/rules-business-rules.md), [schema nhóm thực đơn và bàn](../architecture/database/schema-menu.md) và mã nguồn.

## 2. Câu trả lời ngắn

- **Không có xoá cứng cho món, bàn và tài khoản.** Ba loại dữ liệu này chuyển trạng thái (`HIDDEN`, `INACTIVE`) và có thể khôi phục; không có endpoint `DELETE` tương ứng trong API (Observed).
- **Chỉ hai endpoint `DELETE` tồn tại trong API.** Đó là `DELETE /menu/categories/:id` và `DELETE /menu/options/:id`; cả hai đều có điều kiện chặn khi còn dữ liệu tham chiếu (Observed).
- **Tên nút phản ánh trạng thái thay vì hành động xoá.** Giao diện dùng `Ẩn món`, `Ngưng bàn`, `Ngưng hoạt động`, `Huỷ món` (Observed).
- **Một số thao tác chỉ Owner thấy.** `Ẩn món` bị ẩn với Employee/Kitchen (`dish-actions.tsx`); bàn chỉ Owner đổi được trạng thái (`edit-table.tsx`). Người dùng vai trò khác vì vậy càng ít thấy hành động có tính huỷ (Observed).

## 3. Vòng đời thay cho xoá cứng

Bảng dưới đây cho biết mỗi loại dữ liệu có thao tác xoá cứng hay không và thao tác thay thế tương ứng.

| Thực thể                                    | Xoá cứng                           | Thao tác thay thế                                                                                     | Lý do / căn cứ                                                                                                                                       |
| ------------------------------------------- | ---------------------------------- | ----------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------- |
| Món (`menu_items`)                          | Không (Observed)                   | `ACTIVE` ↔ `SOLD_OUT`; `HIDDEN` để ẩn dài hạn, chỉ Owner                                              | `D-011`, `BR-030`, `BR-102`, `D-027`; giữ lịch sử đơn và báo cáo                                                                                     |
| Bàn (`dining_tables`)                       | Không (Observed)                   | `ACTIVE` ↔ `INACTIVE` (`Ngưng bàn`), chỉ Owner                                                        | `D-011`, `BR-030`; giữ phiên, QR token và lịch sử phục vụ                                                                                            |
| Tài khoản nhân viên (`memberships`)         | Không (Observed)                   | `ACTIVE` ↔ `INACTIVE` (`Ngưng hoạt động` / `Kích hoạt lại`)                                           | Giữ audit `MEMBERSHIP`; khi Owner đổi vai trò, trạng thái hoặc mật khẩu của tài khoản khác thì thu hồi refresh token (`accounts.service.ts:182-184`) |
| Danh mục món (`menu_categories`)            | Có, chỉ khi rỗng (Observed)        | `Xoá danh mục`                                                                                        | `menu.service.ts:94-118` chặn bằng `MenuCategoryNotEmptyException` khi `itemCount > 0`                                                               |
| Tuỳ chọn món (`menu_options`)               | Có, chỉ khi chưa dùng (Observed)   | `Xoá tuỳ chọn`                                                                                        | `menu.service.ts:418-459` chặn bằng `MenuOptionInUseException` khi option đã có trong `order_item_options`                                           |
| Món trong đơn (`order_items`)               | Không xoá khỏi DB (Observed)       | `CANCELLED` / `REJECTED`; giao diện gọi là `Huỷ món`                                                  | Giữ lịch sử đơn, hóa đơn và báo cáo                                                                                                                  |
| Dòng trong giỏ khách                        | Có, ở state phía client (Observed) | Nút xoá dòng trong giỏ (`guest-cart-sheet.tsx:66-76`)                                                 | Giỏ chưa phải dữ liệu giao dịch                                                                                                                      |
| Ảnh món (`menu_items.image_url`)            | Có, gỡ URL ảnh (Observed)          | Nút `Xoá` (`dish-image-upload.tsx:131-142`)                                                           | Chỉ bỏ tham chiếu ảnh, không xoá bản ghi món                                                                                                         |
| Tab thanh toán (`bill_tabs`)                | Không (Observed)                   | Đóng tab khi xác nhận thanh toán hoặc ghi nhận `ABANDONED_UNPAID`                                     | Lịch sử hóa đơn, QR và thanh toán theo tab; tab cuối đóng thì phiên đóng (`BR-123`)                                                                  |
| Lịch sử chuyển tab (`order_item_tab_moves`) | Không (Observed)                   | Chỉ ghi thêm khi nhân viên chuyển món giữa hai tab mở                                                 | Lưu vết kiểm toán chuyển món/cả đợt (`D-047`, `BR-121`)                                                                                              |
| Phiên phục vụ (`sessions`)                  | Không (Observed)                   | Đóng phiên khi mọi tab đã đóng (thanh toán hoặc `ABANDONED_UNPAID`); lý do/nguồn tổng hợp từ tab cuối | Lịch sử báo cáo và thanh toán                                                                                                                        |

## 4. Vì sao thiết kế không xoá cứng

`D-011` chốt lý do bảo toàn lịch sử đơn và báo cáo, còn `BR-030` cấm xoá cứng món và bàn. Các bản ghi lịch sử như `OrderItem` lưu snapshot tên, giá, tuỳ chọn và ghi chú; xoá món, bàn hay tài khoản sẽ làm mồ côi hoặc kéo theo dữ liệu lịch sử (Derived từ `D-011` và thiết kế snapshot).

Database cũng chặn xoá cứng bằng khoá ngoại `onDelete: Restrict` trên các quan hệ lịch sử, ví dụ `OrderItem.menuItem`, `Session.table`, `BillTab.session`, `OrderItem.tab` và các quan hệ `Membership` trong `apps/api/prisma/schema.prisma` (cùng các bảng SePay/ca thu ngân). Kể cả khi gọi thẳng database, xoá một món, bàn hoặc tài khoản đã có lịch sử cũng bị từ chối (Observed).

Ví dụ dễ hình dung là sổ thu chi: muốn ngừng bán một món thì gạch tên hoặc đánh dấu ngừng bán, không xé trang sổ, vì hóa đơn cũ vẫn tham chiếu tới món đó.

Một lợi ích đi kèm là hạn mức hoạt động: `HIDDEN` (món) và `INACTIVE` (bàn) không tính vào quota, nên ẩn hoặc ngưng tương đương loại khỏi vận hành mà không mất dữ liệu (`D-017`, `BR-083`, `BR-102`, Authoritative).

## 5. DELETE thật trong API và giao diện

Tính đến 2026-12-27, tìm `@Delete(` trong `apps/api/src` chỉ khớp hai vị trí tại `apps/api/src/routes/menu/menu.controller.ts` (Observed). Bảng dưới đây tóm tắt điều kiện và nơi gọi hai endpoint đó.

| Endpoint                      | Controller           | Điều kiện thành công                                                            | Nơi gọi trên web                                                                                                     |
| ----------------------------- | -------------------- | ------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------- |
| `DELETE /menu/categories/:id` | `menu.controller.ts` | Danh mục tồn tại và không còn món (`menu.service.ts`)                           | `category-manager.tsx`; nút bị disable khi `itemCount > 0`; BFF `apps/web/src/app/api/menu/categories/[id]/route.ts` |
| `DELETE /menu/options/:id`    | `menu.controller.ts` | Option tồn tại và chưa được dùng trong `order_item_options` (`menu.service.ts`) | `dish-options-editor.tsx`; BFF `apps/web/src/app/api/menu/options/[id]/route.ts`                                     |

Các controller `tables` (`apps/api/src/routes/tables/tables.controller.ts`), `accounts` (`apps/api/src/routes/accounts/accounts.controller.ts`) và các module mới (`cashier-shifts`, `reconciliation`, `sepay`) không có `@Delete`; `menu` không có `DELETE` cho `items` và chỉ có `PATCH /menu/items/:id/status` (Observed).

## 6. Thẩm quyền và phân loại claim

Bảng dưới đây phân loại các nhận định chính để tách quyết định đã chốt khỏi hành vi quan sát từ mã nguồn.

| Nhận định                                                                                                                                                             | Loại               | Nguồn                                                                                                                                                                 |
| --------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------ | --------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Món và bàn không bị xoá cứng; chỉ ngưng hoặc ẩn; chỉ Owner được ngưng                                                                                                 | Authoritative      | `D-011`, `BR-030`; [nhật ký quyết định](../domain/decisions-business-log.md), [quy tắc nghiệp vụ](../domain/rules-business-rules.md), [AGENTS.md](../../../AGENTS.md) |
| `MenuItemStatus` gồm `ACTIVE`, `SOLD_OUT`, `HIDDEN`; Owner/Employee/Kitchen bật/tắt `SOLD_OUT`; chỉ Owner đặt `HIDDEN`; quota tính `ACTIVE + SOLD_OUT`                | Authoritative      | `D-027`, `BR-102`                                                                                                                                                     |
| Không có endpoint `DELETE` cho `menu_items`, `dining_tables`, `accounts`, `sessions`, `bill_tabs` và `order_item_tab_moves`; chỉ có `DELETE` cho danh mục và tuỳ chọn | Observed           | `apps/api/src/routes/**` ngày 2026-12-27; `menu.controller.ts`                                                                                                        |
| Giao diện ẩn `Ẩn món` với người không phải Owner; bàn chỉ Owner đổi được trạng thái                                                                                   | Observed           | `dish-actions.tsx`, `edit-table.tsx`                                                                                                                                  |
| Tài khoản nhân viên dùng `ACTIVE`/`INACTIVE`, có audit `MEMBERSHIP` và thu hồi refresh token                                                                          | Observed           | `accounts.controller.ts`, `accounts.service.ts`, `account-actions.tsx`                                                                                                |
| Xoá cứng dữ liệu lịch sử sẽ làm mồ côi hoặc mất lịch sử đơn, báo cáo, audit; FK `Restrict` chặn ở database                                                            | Derived / Observed | `D-011`, `schema-menu.md`, `schema.prisma`                                                                                                                            |
| Chính sách lưu trữ dài hạn, sao lưu, xoá và ẩn danh                                                                                                                   | Unknown (mở)       | `OQ-07` trong [câu hỏi mở nghiệp vụ](../domain/open-questions-business.md)                                                                                            |

## 7. Còn mở

- Chính sách lưu trữ dài hạn, sao lưu, xoá và ẩn danh dữ liệu vẫn là `OQ-07` (Unknown). Chưa có quyết định cho phép xoá cứng ngoài hai trường hợp danh mục rỗng và tuỳ chọn chưa dùng.

## 8. Liên kết

- [Nhật ký quyết định nghiệp vụ](../domain/decisions-business-log.md) — `D-011`, `D-017`, `D-027`.
- [Quy tắc nghiệp vụ](../domain/rules-business-rules.md) — `BR-030`, `BR-102`, `BR-083`.
- [Thuật ngữ Seatly](../glossary/glossary-seatly.md) — mục `No-hard-delete`.
- [Schema nhóm thực đơn và bàn](../architecture/database/schema-menu.md) — quy ước xoá ở M2.
- [Danh mục tính năng](reference-feature-catalog.md) và [màn hình, luồng trình diễn](reference-frontend-pages.md).
- [AGENTS.md](../../../AGENTS.md) — quy ước repository về món và bàn không bị xoá cứng.
