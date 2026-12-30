---
title: Phiên bàn và nhiều tab thanh toán trong Seatly
type: knowledge
status: active
updated: 2026-12-30
last_verified: 2026-12-30
---

# Phiên bàn và nhiều tab thanh toán trong Seatly

> TL;DR: Mỗi bàn có tối đa một phiên phục vụ (`sessions`) đang `OPEN`. Phiên gắn với bếp, giao món, chuyển bàn và gọi nhân viên; bên trong phiên có thể có nhiều tab thanh toán (`bill_tabs`), mỗi tab ứng với một nhóm khách và giữ món, hóa đơn, QR, khoản thu, yêu cầu thanh toán riêng. Phiên chỉ đóng khi tab cuối đóng, với `closeReason` tổng hợp từ các tab.

Hành vi mô tả dưới đây là **[Observed]** từ code và test, trừ chỗ ghi **[Derived]** hoặc **[Unknown]**. Bản thiết kế ban đầu nằm ở [design kỹ thuật](../../tasks/done/multi-tab-billing/design-technical-2026-12-27.md); bài này đối chiếu với code hiện tại chứ không lấy tài liệu đó làm nguồn chân lý.

## 1. Mô hình và invariant

Trong bài, **tab thanh toán** (`bill_tabs`) là đơn vị thanh toán; UI gọi là **nhóm thanh toán**.

```mermaid
flowchart TD
  A["Quét QR bàn / nhân viên mở bàn"] --> B{"Bàn có phiên OPEN?"}
  B -->|"không"| C["Tạo phiên OPEN + tab 1"]
  B -->|"có"| D["Chọn tab OPEN để join hoặc tạo tab mới"]
  C --> E["Tab OPEN: món, QR, payment theo tab"]
  D --> E
  E --> F["Đóng tab: thanh toán, bỏ về hoặc SePay"]
  F --> G{"Còn tab OPEN?"}
  G -->|"có"| E
  G -->|"không"| H["Đóng phiên + trả bàn"]
```

| Thành phần | Vai trò |
| --- | --- |
| `Session` | Phiên phục vụ một bàn; theo dõi bếp, giao món, chuyển bàn và `CALL_STAFF`. |
| `BillTab` | Tab thanh toán của một nhóm khách; sở hữu món, QR, `Payment`, `REQUEST_BILL`. |
| `OrderItem`, `Payment`, `PaymentQr`, `ServiceRequest` | Gắn với tab thanh toán; riêng `CALL_STAFF` gắn với phiên. |
| `SessionTableMove`, `OrderItemTabMove` | Lưu lịch sử chuyển bàn và chuyển món giữa các tab. |

**Ràng buộc chính**

- **Một phiên `OPEN` mỗi bàn:** partial unique `sessions_one_open_per_table`. `Session` lưu `openedByType` (`GUEST`/`OWNER`/`EMPLOYEE`) và các trường đóng `closedAt`, `closeReason`, `closeSource` (`MANUAL`/`SEPAY`), `closedByMembershipId`, `closeNote`.
- **Tab thuộc đúng một phiên:** `number` tăng không tái sử dụng, unique `(sessionId, number)`; `label` 1–50 ký tự; `paymentReference` dạng `^SL[0-9A-F]{12}$`, unique; trạng thái và các trường đóng giống `Session`.
- **Dữ liệu gắn tab:** `OrderItem.tabId` bắt buộc và có FK composite `(session_id, tab_id)` → `bill_tabs(session_id, id)`; `payments.tab_id` unique; tối đa một QR còn hiệu lực mỗi tab; `CALL_STAFF` để `tab_id` trống, `REQUEST_BILL` bắt buộc có tab.
- **Lịch sử chỉ ghi thêm:** chuyển bàn cập nhật bàn của phiên và ghi `session_table_moves`; chuyển món đổi `order_items.tab_id` và ghi `order_item_tab_moves`.

Hiện không có endpoint đóng phiên trực tiếp; phiên chỉ chuyển sang `CLOSED` khi tab cuối đóng. Chi tiết cột và quan hệ nằm ở [schema phiên và tab](./database/schema-sessions.md); CHECK, unique và partial index nằm ở [schema-constraints](./database/schema-constraints.md) và [schema-keys-indexes](./database/schema-keys-indexes.md); ánh xạ quy tắc nghiệp vụ ở [schema-business-rules](./database/schema-business-rules.md).

## 2. Khách quét QR: chọn, tạo hoặc join tab

- `GET /guest/tables/:qrToken` trả bàn, phiên `OPEN` gần nhất và mọi tab đang `OPEN` (id, số, nhãn, thời điểm mở). Preview là route công khai nên ai có QR bàn đều đọc được nhãn các tab đang mở; hiện không có mã riêng cho từng tab **[Derived]**.
- `POST /guest/tables/:qrToken/tabs` tạo tab trong một transaction:
  - **Khóa:** hàng `dining_tables` (`FOR UPDATE`); bàn đã có phiên thì khóa tiếp hàng `sessions` của phiên đó.
  - **Điều kiện:** bàn và quán `ACTIVE`.
  - **Kết quả:** bàn trống thì tạo phiên `openedByType = 'GUEST'`, `guestDisplayName` lấy tên bàn. Tab mới nhận `number = max + 1`, nhãn mặc định `Nhóm {n}` nếu không truyền, và `paymentReference` sinh ngẫu nhiên có thử lại tối đa 5 lần.
- `POST /guest/tables/:qrToken/tabs/:tabId/join` chỉ đọc. Endpoint xác nhận QR, bàn và quán `ACTIVE`, có phiên `OPEN`, tab thuộc phiên đó và còn `OPEN`. Tab không tồn tại trả `Error.BillTabNotFound`; tab đã đóng trả `Error.BillTabClosed`. Hệ thống không gộp tab; mỗi lần join hoặc tạo tab trả token mới cho đúng tab đó.
- BFF ghi đè cặp cookie chọn tab (`guestTabId`, `guestTabToken`) và xóa cookie phiên cũ; chi tiết token, guard và cookie ở [cơ chế xác thực](./architecture-authentication.md). Cookie chỉ trỏ một tab nên muốn đổi sang tab khác thì khách quét lại QR bàn **[Observed]**.
- Màn hình vào bàn (`guest-entry-flow.tsx`) liệt kê các tab thanh toán đang mở để join hoặc cho phép tạo tab mới; sức chứa bàn chỉ hiển thị, không chặn.

## 3. Nhân viên mở bàn và quản lý tab

| Hành động | Route | Quyền | Điều kiện chính | Kết quả & event |
| --- | --- | --- | --- | --- |
| Mở bàn | `POST /sessions` | `Owner`/`Employee` (`Kitchen` 403) | Khóa bàn; bàn `ACTIVE`; chưa có phiên `OPEN` (nếu có trả 409 `Error.SessionAlreadyOpen`) | Tạo phiên kèm tab `Nhóm 1`; phát `bill_tab.created` |
| Đổi tên phiên | `PATCH /sessions/:id/display-name` | `Owner`/`Employee` | Phiên còn `OPEN` | Cập nhật `guestDisplayName` |
| Tạo tab | `POST /sessions/:id/tabs` | `Owner`/`Employee` | Khóa phiên; phiên `OPEN`; quán `ACTIVE` | Tab số kế tiếp, nhãn mặc định `Nhóm {n}`; phát `bill_tab.created` |
| Đổi tên tab | `PATCH /tabs/:tabId` | `Owner`/`Employee` | Khóa phiên; tab còn `OPEN` (tab đóng trả `Error.BillTabClosed`) | Đổi `label`; phát `bill_tab.updated` |
| Chuyển món hoặc cả đợt | `POST /tabs/:tabId/items/move` | `Owner`/`Employee` | Hai tab cùng phiên, cùng `OPEN`; món không `CANCELLED`/`REJECTED` | Đổi `tab_id`, ghi `order_item_tab_moves`; vô hiệu QR và chuyển giao dịch chờ hai tab sang `REVIEW`; phát `order.items_moved` |
| Ngưng bàn | `PATCH /tables/:id` | Chỉ `Owner` được đổi trạng thái bàn | Không thể chuyển sang `INACTIVE` khi bàn còn phiên `OPEN` (`Error.TableHasOpenSession`) | Cập nhật trạng thái bàn |

Ở web, `session-tabs-strip.tsx` và `order-table-board.tsx` hiển thị tab thanh toán, thêm hoặc đổi tên tab và mở checkout theo tab; `edit-table.tsx` gom tab, checkout và chuyển bàn vào một sheet, còn `move-table-dialog.tsx` xử lý bước chuyển bàn.

## 4. Chuyển bàn

`PATCH /sessions/:id/table` chỉ cho `Owner`/`Employee`. Transaction khóa hàng phiên trước, rồi khóa hai bàn nguồn và đích theo `ORDER BY id`. Thao tác bị từ chối khi phiên đã đóng (`Error.SessionClosed`) hoặc chọn cùng bàn (`Error.SessionAlreadyAtTable`). Bàn đích phải tồn tại trong quán (`Error.TableNotFound`), đang `ACTIVE` (`Error.TableInactive`) và chưa có phiên `OPEN` (`Error.TableOccupied`).

Thao tác không đụng tới tab, món, QR hay khoản thu; dữ liệu gắn với phiên hoặc tab nên đi theo nguyên vẹn. Hệ thống chỉ cập nhật bàn của phiên (và đổi tên hiển thị nếu tên đang trùng tên bàn cũ), rồi ghi một dòng `session_table_moves`. Test e2e xác nhận món vẫn còn sau chuyển bàn; khách quét QR bàn mới join lại đúng phiên, còn QR bàn cũ mở phiên mới cho khách sau. Realtime phát `session.table_moved`, nhưng test hiện chưa kiểm tra sự kiện này.

## 5. Đóng tab, đóng phiên và `closeReason`

Tab chỉ đóng qua `POST /tabs/:tabId/payment` (`CASH`/`VIETQR`) hoặc `POST /tabs/:tabId/abandon`; cả hai route chỉ `Owner`/`Employee`. Luồng SePay cũng tự đóng khi đủ điều kiện, kể cả thao tác `APPLY` của Owner trên giao dịch `REVIEW`. Mọi đường đóng tab đều gọi `finalizeBillTabClose` trong `shared/payment/settlement.ts`:

1. Ghi đóng tab (`CLOSED`, `closedAt`, `closeReason`, `closeSource`, người đóng nếu `MANUAL`).
2. Hủy `REQUEST_BILL` còn `PENDING`/`ACKNOWLEDGED` của tab đó.
3. Nếu còn tab `OPEN` trong phiên thì giữ phiên nguyên trạng và trả `sessionStatus = OPEN`.
4. Nếu là tab cuối, phiên đóng với `closeReason = PAYMENT_CONFIRMED` khi có ít nhất một tab `PAYMENT_CONFIRMED`, ngược lại là `ABANDONED_UNPAID`. Các trường `closedAt`, `closeSource`, người đóng và ghi chú lấy theo lần đóng tab cuối; mọi yêu cầu còn mở của phiên bị hủy.

Service nhận `sessionStatus` rồi phát `bill_tab.closed`, thêm `session.closed` khi phiên vừa đóng. Điều kiện tiền (`billVersion`, QR, đối soát thiếu/thừa, SePay, khóa gọi thêm) nằm ở [schema dịch vụ, thanh toán và audit](./database/schema-service-payment-audit.md) và [sơ đồ thanh toán theo tab](./diagrams/sequence-payment.puml); ở đây chỉ nêu điểm nối với vòng đời tab và phiên.

Sau khi tab đóng, `GET /guest/tabs/:tabId` trả 409 (`Error.BillTabClosed`; hoặc `Error.SessionClosed` nếu phiên đã đóng, vì service kiểm tra phiên trước tab). `GET /guest/tabs/:tabId/payment-result` vẫn trả được sau khi đóng nếu quán còn `ACTIVE`. Kết quả là `PAID` khi tab có `closeReason = PAYMENT_CONFIRMED` và có `Payment`; còn lại là `CLOSED`. Khi tab và phiên còn mở thì trả `OPEN`.

## 6. Đồng thời, khóa và lỗi

Phần lớn thao tác trên tab, món, thanh toán và SePay đều khóa hàng `sessions` bằng `FOR UPDATE` trước khi đọc hoặc ghi trạng thái. Các thao tác đó gồm tạo/đổi tên tab, tạo đơn, chuyển trạng thái món, chuyển món, cấp QR, báo chuyển khoản, xác nhận thanh toán, abandon và SePay khi đã xác định được tab/QR. Nhờ khóa này, hai thao tác cùng bàn chạy tuần tự. Unique `payments.tab_id` và ràng buộc mỗi tab tối đa một QR còn hiệu lực là lớp chặn cuối.

Một vài chỗ dùng thứ tự khóa khác:

- `createGuestTab` và `createStaffSession` khóa `dining_tables` trước; nếu đã có phiên thì `createGuestTab` mới khóa tiếp hàng phiên. Hai request tạo tab đồng thời trên bàn trống cho ra cùng một phiên và hai tab khác nhau (test e2e xác nhận cả hai trả 200, cùng `sessionId`, khác `tabId`).
- `moveStaffSessionTable` khóa phiên trước rồi khóa hai bàn theo `ORDER BY id`. Hai phiên cùng chuyển vào một bàn đích thì một request thắng; request sau chờ lock bàn đích, thấy bàn đã có phiên `OPEN` nên trả `Error.TableOccupied`. Nhánh bắt `sessions_one_open_per_table`/`P2002` chỉ là lưới an toàn (test xác nhận cặp 200/409).
- **[Derived]** Vì tạo tab khách khóa bàn trước rồi mới tới phiên, còn chuyển bàn khóa phiên trước rồi mới tới bàn, hai thao tác đồng thời trên cùng bàn và phiên có thể gây deadlock. Chưa có test cho tình huống này **[Unknown]**.
- `joinGuestTab` không dùng transaction hay khóa. Nếu tab bị đóng ngay sau bước kiểm tra, `buildGuestTabEntry` gọi lại `findOpenGuestTab` nên vẫn chặn được và trả 409 **[Derived]**.
- **[Derived]** `createGuestTab` và `createStaffSession` gom mọi lỗi `P2002` thành `Error.SessionAlreadyOpen`, kể cả trùng `payment_reference` hoặc số thứ tự tab nếu xảy ra; các lỗi đó rất hiếm nhưng thông báo sẽ không đúng bản chất.

Không có idempotency key riêng cho `payment`, `payment-qr` hay `join`; thanh toán trùng được chặn bằng khóa phiên, trạng thái tab và unique `payments.tab_id`. Ở lớp BFF, phản hồi 401 do token sai hoặc 404 do mất tab/phiên sẽ xóa cookie tab. Các route tiền cũ `/api/sessions/[id]/{bill,payment,payment-qr,abandon}` trả 410 kèm đường dẫn `/api/tabs/:tabId/...`; còn `/api/guest/sessions` trả 410 và yêu cầu quét lại QR.

## 7. Realtime

Room gồm `restaurant:{id}:staff` (`Owner` + `Employee`), `restaurant:{id}:kitchen` (`Owner` + `Kitchen`), `restaurant:{id}:owner` (`Owner`), `session:{id}` và `tab:{id}`. Token khách vào `session` và `tab` của chính mình; nhân viên vào room theo vai trò.

| Sự kiện | Room nhận | Ghi chú |
| --- | --- | --- |
| `bill_tab.created`, `bill_tab.updated` | staff, kitchen, `tab:{tabId}` | Chỉ nhánh nhân viên phát; khách tạo/join tab không phát sự kiện này. |
| `bill_tab.closed` | staff, `tab:{tabId}` | Không tới kitchen và không tới `session`. |
| `session.closed` | staff, `session:{sessionId}`, kitchen | Phát khi tab cuối đóng. |
| `session.table_moved` | staff, kitchen, `session:{sessionId}` | Mọi tab trong phiên cùng nhận. |
| `order.batch.created`, `order.item.status_changed` | kitchen, staff, `tab:{tabId}` | — |
| `order.items_moved` | kitchen, staff, cả hai tab liên quan | — |
| `payment.confirmed`, `payment.qr.changed`, `payment.settlement.changed` | staff, `tab:{tabId}` | Không gửi dữ liệu thanh toán cho kitchen. |
| `payment.review.changed` | `restaurant:{id}:owner` | Chỉ Owner. |
| `service_request.created`, `service_request.updated` | staff, `tab:{tabId}` hoặc `session:{sessionId}` | `REQUEST_BILL` theo tab, `CALL_STAFF` theo phiên. |

Vì khách vào cả room phiên và room tab, khách ở tab A vẫn nhận sự kiện cấp phiên (`session.table_moved`, `session.closed`, `CALL_STAFF`) nhưng không nhận sự kiện của tab B **[Derived]**. Khách tạo hoặc join tab không phát `bill_tab.created` **[Observed]**, nên bảng điều phối của nhân viên chỉ cập nhật danh sách tab nhờ sự kiện khác hoặc refetch.

## 8. Giới hạn, tradeoff và điểm cần biết

- Ai có QR bàn đều thấy danh sách tab thanh toán đang mở; không có mã riêng cho từng tab và không tự gộp tab (xem §2).
- Không giới hạn số tab, số khách hay số món mỗi tab; `dining_tables.capacity` chỉ để hiển thị. `restaurant_limits` hiện chỉ có `maxTables`, `maxMenuItems`, `maxStaff`, không có hạn mức tab hay khách.
- `VOIDED` có trong enum `SessionCloseReason` và CHECK đóng tab/phiên, nhưng không có đường code nào tạo giá trị này; hiện chỉ có lời gọi `finalizeBillTabClose` với `PAYMENT_CONFIRMED` hoặc `ABANDONED_UNPAID`.
- Theo code hiện tại, tab rỗng vẫn thanh toán tiền mặt (số phải thu 0) hoặc bỏ về được **[Derived]** vì `confirmPayment` và `abandonTab` không chặn `amountDue = 0`. Tạo QR VietQR bị chặn với số tiền ≤ 0 (`Error.PaymentQrAmountInvalid`), nên luồng SePay cũng không chạy với tab rỗng. Chưa có test cho luồng thanh toán tab rỗng **[Unknown]**.
- `schema.prisma` không mô hình hoá bốn partial unique (`sessions_one_open_per_table`, `payment_qrs_one_active`, `service_requests_one_open_call_staff_per_session`, `service_requests_one_open_request_bill_per_tab`). Với QR, schema chỉ có index thường `payment_qrs_tab_active`.
- `schema.prisma` cũng thiếu các CHECK đóng tab/phiên và FK composite `(session_id, tab_id)`; chúng chỉ có trong migration SQL. Dựng DB bằng `prisma db push` thay vì chạy migration sẽ làm mất các ràng buộc này **[Derived]**.
- Test `menu-tables.e2e-spec.ts` có chỗ cập nhật trực tiếp một phiên sang `CLOSED` chỉ với `closedAt` và `closeReason`, thiếu `closeSource`/`closedByMembershipId`. Nếu DB test có đủ CHECK `sessions_closed_state_check` thì câu lệnh đó sẽ vi phạm; chưa xác minh được DB test có áp CHECK hay không **[Unknown]**.
- Web chỉ có test tự động cho helper kết nối realtime (`apps/web/tests/order-realtime-connection.test.mjs`); các luồng UI/BFF của phiên và tab chưa có test tự động. E2E API phủ các luồng chính, nhưng còn thiếu test cho deadlock bàn–phiên và thanh toán tab rỗng. Chưa có test nào kiểm tra các sự kiện `bill_tab.created`/`bill_tab.updated`/`bill_tab.closed`, `session.table_moved` hay luồng realtime khi khách tạo/join tab **[Observed]**.

## Nguồn đối chiếu

- Backend phiên/tab, bàn: `apps/api/src/routes/sessions/*`, `apps/api/src/routes/checkout/*`, `apps/api/src/routes/orders/*`, `apps/api/src/routes/tables/*`, `apps/api/src/routes/sepay/sepay.repository.ts`, `apps/api/src/shared/payment/settlement.ts`, `apps/api/src/routes/realtime/realtime.gateway.ts`
- Schema và migration: `apps/api/prisma/schema.prisma`, `apps/api/prisma/migrations/20261216000000_init/migration.sql`, `apps/api/prisma/migrations/20261221000000_sepay_reconciliation/migration.sql`, `apps/api/prisma/migrations/20261227000000_add_bill_tabs/migration.sql`
- Web, BFF và UI: `apps/web/src/app/(public)/t/[token]/*`, `apps/web/src/lib/guest/*`, `apps/web/src/app/api/sessions/*`, `apps/web/src/app/api/tabs/*`, `apps/web/src/app/api/guest/*`, `apps/web/src/app/manage/_components/session-tabs-strip.tsx`, `apps/web/src/app/manage/orders/_components/order-table-board.tsx`, `apps/web/src/app/manage/tables/_components/edit-table.tsx`, `apps/web/src/app/manage/tables/_components/move-table-dialog.tsx`
- Test: `apps/api/test/menu-tables.e2e-spec.ts:417-786`, `apps/api/test/checkout.e2e-spec.ts:719-1034, 1900-1995, 2395-2507`, `apps/api/test/order-kitchen.e2e-spec.ts:906-998`, `apps/api/test/guardrails.e2e-spec.ts:508-549`, `apps/api/test/service-flow.e2e-spec.ts`, `apps/api/test/tenant-isolation.e2e-spec.ts`, `apps/web/tests/order-realtime-connection.test.mjs`
