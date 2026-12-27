---
title: Thiết kế kỹ thuật — Nhiều tab thanh toán trên một phiên bàn (27/12/2026)
type: task
status: active
updated: 2026-12-27
---

# Thiết kế kỹ thuật — Nhiều tab thanh toán trên một phiên bàn

> TL;DR: Người dùng duyệt ngày 2026-12-27. Giữ `sessions` làm phiên phục vụ bàn (tối đa một phiên mở mỗi bàn), thêm `bill_tabs` làm đơn vị thanh toán; món, hóa đơn, QR, SePay, khóa gọi thêm và đóng tab chuyển sang phạm vi tab. Bếp, giao món, chuyển bàn và gọi nhân viên vẫn theo bàn/phiên.

## Căn cứ và phạm vi

- **Authoritative:** baseline nghiệp vụ trong [task entry](multi-tab-billing.md) và bản thiết kế này được người dùng chốt ngày 2026-12-27.
- **Observed (mã nguồn hiện tại):** guest token chỉ gắn `sessionId` (`guest-session.guard.ts`); `payments.session_id` unique; `payment_qrs` version/QR hiệu lực theo phiên; settlement, SePay, `REQUEST_BILL` và báo cáo bỏ về đều theo phiên. Tài liệu hiện hành vẫn mô tả mô hình cũ (`D-002`, `D-020`, `OQ-04`, `BR-067`, `BR-105`–`BR-112`) và cần cập nhật khi triển khai.
- **Trong phạm vi:** mô hình phiên bàn + nhiều tab, khách tự chọn/tạo tab, tab-scoped order/cancel/checkout/QR/SePay, nhân viên chuyển món/cả đợt giữa hai tab đang mở, `CALL_STAFF` theo bàn, `REQUEST_BILL` theo tab, báo cáo/đối soát theo tab, migration tab mặc định và test hồi quy.
- **Ngoài phạm vi đợt đầu:** chuyển một tab sang bàn trống khác, mã nhóm, chia một món cho nhiều người, gộp hóa đơn nhiều bàn, hoàn tiền/tranh chấp, tài khoản khách.

## 1. Mô hình dữ liệu

- **`sessions`:** giữ vai trò phiên phục vụ bàn, partial unique một phiên `OPEN` mỗi bàn và các trường đóng phiên tổng hợp; thêm quan hệ `billTabs`; bỏ `payment_reference` sau khi chuyển sang tab.
- **`bill_tabs` (mới):** `id`, `restaurant_id`, `session_id`, `number` (> 0), `label` (1–50 ký tự), `payment_reference` (`^SL[0-9A-F]{12}$`, unique), `status`, `opened_by_type`/`opened_by_membership_id` (pairing như session), `opened_at`, `closed_at`, `close_reason`, `close_source`, `closed_by_membership_id`, `close_note`, `updated_at`. Tái sử dụng enum `SessionStatus`, `SessionCloseReason`, `SessionCloseSource`. Unique `(session_id, number)`, `(session_id, id)`, `(restaurant_id, id)`; index `(session_id, status)`, `(restaurant_id, status)`, `(restaurant_id, closed_at)`; CHECK trạng thái đóng/nguồn đóng và format `payment_reference` tương tự session.
- **`order_items`:** thêm `tab_id NOT NULL` FK `bill_tabs`, index `(tab_id, status)` và FK composite `(session_id, tab_id)` → `bill_tabs(session_id, id)` nếu triển khai được. `order_batches` giữ nguyên (nhóm gửi theo phiên, không thêm `tab_id`); batch có thể chứa món của nhiều tab sau khi chuyển món. Tab sở hữu món là `order_items.tab_id`.
- **`order_item_tab_moves` (mới):** `id`, `restaurant_id`, `order_item_id`, `from_tab_id`, `to_tab_id`, `moved_by_membership_id`, `moved_at`; CHECK `from_tab_id <> to_tab_id`; index `(order_item_id, moved_at)`, `(restaurant_id, moved_at)`.
- **`service_requests`:** thêm `tab_id` nullable; CHECK `CALL_STAFF` có `tab_id IS NULL`, `REQUEST_BILL` có `tab_id IS NOT NULL`. Thay partial unique cũ bằng unique mở cho `CALL_STAFF` theo `session_id` và cho `REQUEST_BILL` theo `tab_id`.
- **`payments`:** thêm `tab_id NOT NULL` FK `bill_tabs`; bỏ unique `session_id`, thêm unique `tab_id`. Giữ `session_id` để báo cáo/ledger/đối soát hiện tại không phải đổi cách cộng doanh thu; kiểm tra cùng session ở service/transaction.
- **`payment_qrs`:** thêm `tab_id NOT NULL`; unique `(tab_id, version)` thay `(session_id, version)`; partial unique QR còn hiệu lực theo `tab_id` thay theo `session_id`; `amount_vnd`, `bill_fingerprint`, `version`, `transfer_code`, `transfer_reported_at` giữ nguyên nhưng tính theo tab.
- **`sessions.payment_reference`:** backfill sang tab mặc định rồi bỏ cột, unique index và các CHECK liên quan; mọi truy vấn Prisma/raw SQL dùng `bill_tabs.payment_reference`.
- **Không đổi schema:** `sepay_transactions` vẫn liên kết qua `payment_qr_id` (QR thuộc tab); `cashier_shifts` không đổi.

## 2. Bất biến, khóa và đồng thời

- Mỗi bàn tối đa một phiên `OPEN`; mỗi phiên `OPEN` có ít nhất một tab `OPEN`; phiên chỉ `CLOSED` khi mọi tab đã đóng.
- Mỗi món thuộc đúng một tab thuộc cùng phiên; chỉ tạo/cancel/move món trên tab `OPEN`.
- Mỗi tab tối đa một `Payment`; đóng tab ngay khi xác nhận thanh toán hoặc bỏ về; tab đã đóng không nhận món, không đổi QR, không chuyển món.
- Mỗi tab tối đa một QR còn hiệu lực và một mã chuyển khoản; `billVersion`/`bill_fingerprint`/`amountDueVnd` tính trên các món chưa `CANCELLED`/`REJECTED` của tab.
- **Khóa:** tiếp tục khóa hàng `sessions` (`FOR UPDATE`) làm khóa tuần tự hóa chính cho mọi thao tác của bàn; thứ tự khóa: `sessions` → `restaurants` → `payment_qrs` → `sepay_transactions`. Các thao tác chỉ đổi tab/món vẫn khóa session trước để đồng bộ với đóng tab/đóng phiên/SePay.
- **Tạo tab:** khóa `dining_tables` rồi tìm/tạo `sessions`; nếu chưa có phiên tạo phiên + tab 1 trong cùng transaction; nếu có phiên khóa session, cấp `number = max(number) + 1` (không tái sử dụng), sinh `payment_reference` có retry khi trùng.
- **Kiểm tra sau migration:** mọi session có đúng một tab mặc định; mọi `order_items`, `payments`, `payment_qrs`, `REQUEST_BILL` hiện có đã có `tab_id`; không còn tham chiếu `sessions.payment_reference`.

## 3. Luồng nghiệp vụ

- **Mở bàn / vào tab:** quét QR bàn trống tạo phiên + tab đầu tiên như hiện tại; nhân viên mở phiên hộ cũng tạo tab đầu tiên mặc định. Quét QR bàn đang có phiên trả danh sách tab đang mở (chỉ nhãn, không lộ món/số tiền); khách tự chọn tham gia hoặc tạo tab mới, không tự động ghép. Người tạo tab đặt nhãn tuỳ chọn (mặc định `Nhóm N`); `Owner`/`Employee` tạo/đổi tên tab.
- **Token khách:** payload token chứa `restaurantId`, `sessionId`, `tabId`; cookie BFF lưu `guestTabId` + token. Guard kiểm tra token khớp `tabId`; các service kiểm tra tab thuộc đúng phiên/quán. `GET /guest/tabs/:tabId/...` phục vụ detail, menu, orders, cancel, payment-qr, report-transfer, payment-result, realtime-token, service-requests. `payment-result` vẫn trả trạng thái của tab sau khi tab/phiên đóng.
- **Gọi món / hủy món:** khách chỉ thấy batch có món thuộc tab mình và chỉ thấy món của tab mình; hủy chỉ món `PENDING` thuộc tab mình (mọi thiết bị trong tab dùng chung quyền). `createGuestBatch` kiểm tra tab `OPEN` và `orderingPaused` của tab; mỗi lần tạo/cancel/reject/move món chỉ vô hiệu QR và chuyển giao dịch `WAITING_SERVICE` của (các) tab bị ảnh hưởng sang `REVIEW`.
- **Hóa đơn / QR / xác nhận thủ công:** bill, `billVersion`, QR, `paymentReference`, pending transfer và xác nhận `CASH`/`VIETQR` theo `tabId`. Xác nhận tạo `Payment` gắn tab, vô hiệu QR của tab, đóng tab, hủy `REQUEST_BILL` còn mở của tab; nếu là tab cuối thì đóng phiên và hủy các `CALL_STAFF`/yêu cầu còn lại của phiên.
- **SePay và giao món:** webhook tra QR → tab; khóa session của tab → restaurant → QR/transaction; kiểm tra tab `OPEN`, chưa có `Payment`, đúng QR/transfer code/tài khoản/bill fingerprint/số tiền; chỉ tính món của tab. Tiền khớp nhưng còn món chưa `SERVED` của tab → `WAITING_SERVICE`, khóa gọi thêm riêng tab đó; giao món cuối của tab gọi đối soát lại đúng tab; đủ điều kiện thì tạo `Payment`, đóng tab, đóng phiên nếu là tab cuối. Resolve review `APPLY`/`DISMISS` cũng theo tab.
- **Chuyển món:** `POST /tabs/:tabId/items/move` nhận `targetTabId` và `itemIds` hoặc `batchId`; khóa phiên, kiểm tra hai tab cùng phiên và `OPEN`, món thuộc tab nguồn và không `CANCELLED`/`REJECTED`; cập nhật `tab_id`, ghi `order_item_tab_moves`, vô hiệu QR và hạ giao dịch chờ của cả hai tab, phát realtime. Chưa hỗ trợ chuyển tab sang bàn trống.
- **Yêu cầu hỗ trợ:** `CALL_STAFF` một yêu cầu mở mỗi phiên (khách mọi tab thấy trạng thái chung của bàn); `REQUEST_BILL` một yêu cầu mở mỗi tab và khách chỉ thấy yêu cầu của tab mình. Danh sách khách của tab gồm `CALL_STAFF` của phiên + `REQUEST_BILL` của tab.
- **Đóng phiên:** `closedAt` là thời điểm tab cuối đóng; `closeReason` = `PAYMENT_CONFIRMED` nếu có ít nhất một tab đã thanh toán, ngược lại `ABANDONED_UNPAID`; `closeSource`/`closedByMembershipId`/`closeNote` lấy theo sự kiện đóng tab cuối cùng. Trạng thái/lý do thật của từng tab vẫn lưu trên `bill_tabs`.
- **Chuyển bàn:** giữ nguyên `PATCH /sessions/:id/table`; vì tab gắn phiên nên cả phiên và mọi tab cùng chuyển, giữ món, lịch sử và QR.

## 4. API, realtime và UI

- **Guest API:** `GET /guest/tables/:qrToken` trả table + openSession + tabs đang mở; `POST /guest/tables/:qrToken/tabs` tạo tab (tạo phiên nếu bàn trống) và cấp token; `POST /guest/tables/:qrToken/tabs/:tabId/join` tham gia tab đang mở và cấp token. Các BFF route `/api/guest/...` đổi sang đọc cookie `guestTabId`, gọi backend `/guest/tabs/:tabId/...`; token cũ bị từ chối và khách quét lại QR.
- **Staff API:** thêm `POST /sessions/:sessionId/tabs`, `PATCH /tabs/:tabId`, `POST /tabs/:tabId/items/move`; thay endpoint tiền cấp phiên bằng `GET /tabs/:tabId/bill`, `GET/POST /tabs/:tabId/payment-qr`, `POST /tabs/:tabId/payment`, `POST /tabs/:tabId/abandon`. `GET /sessions/:id` trả thêm danh sách tab kèm trạng thái/settlement/orderingPaused; các DTO order, bill, QR, payment, service request, payment review bổ sung context tab (`tabId`, `label`, `number`). Giữ quyền `Owner`/`Employee` cho thao tác staff; `Kitchen` không nhận dữ liệu thanh toán.
- **Realtime:** token khách chứa `tabId`; gateway cho khách vào `tab:{tabId}` và `session:{sessionId}`. Sự kiện đơn món, QR, settlement, `payment.confirmed`, `bill_tab.closed`, `REQUEST_BILL` chỉ phát cho tab liên quan; `session.closed`, `session.table_moved`, `CALL_STAFF` phát cho phiên. Payload sự kiện bổ sung `tabId`; staff/kitchen room giữ theo quán.
- **UI khách:** màn hình vào bàn hiển thị tab hiện có và lựa chọn tham gia hoặc tạo nhóm khác; không tự ghép. Header hiển thị `Bàn X · Nhóm Y`; đơn, tạm tính, QR, báo chuyển, yêu cầu thanh toán và kết quả thanh toán theo tab.
- **UI nhân viên:** trang đơn hàng hiển thị nhãn tab trên từng món/đợt và dải tab theo bàn để thêm/đổi tên tab, mở checkout theo tab; dialog checkout chuyển sang phạm vi tab. Bếp/giao món hiển thị `Bàn X · Nhóm Y`; có thao tác chuyển món/đợt sang tab khác kèm xác nhận. Bảng bàn hiển thị số tab đang mở; màn hình đối soát/payment review hiển thị thêm nhãn tab.

## 5. Báo cáo, đối soát và migration

- **Báo cáo và ca thu ngân:** doanh thu và ca thu ngân vẫn cộng theo `Payment.confirmedAt` — không đổi cách tính. `closedSessionCount`/`openSessionCount` vẫn theo phiên bàn. Bỏ về tổng hợp theo tab `ABANDONED_UNPAID` (số lượng và giá trị món chưa hủy/từ chối của tab) để không mất dữ liệu khi bàn có tab khác đã trả. Các chỉ số đang đếm khoản thanh toán (`paidSessionCount`) đổi nhãn thành lượt thanh toán/tab để tránh hiểu nhầm là số phiên bàn.
- **Đối soát/ledger/payment review:** cập nhật raw SQL và Prisma query chuyển từ join theo `sessions` sang `bill_tabs` cho `payment_reference`, trạng thái QR, pending amount, bill/`billVersion` của review; tìm kiếm/ledger hiển thị thêm nhãn tab và vẫn tìm theo tên bàn/tên nhóm.
- **Migration dữ liệu cũ:** tạo `bill_tabs` + `order_item_tab_moves`; thêm cột `tab_id` nullable cho `order_items`, `service_requests`, `payments`, `payment_qrs`; sinh một tab mặc định cho mỗi session hiện có (copy `payment_reference`, trạng thái/đóng tab; đưa tên nhóm cũ trong `sessions.guest_display_name` sang nhãn tab nếu khác tên bàn, đặt tên phiên về tên bàn); backfill `tab_id` (chỉ `REQUEST_BILL` nhận tab cho service request); đặt NOT NULL/FK/unique/partial index mới, bỏ unique/index cũ, bỏ `sessions.payment_reference`. Payload QR cũ giữ nguyên.
- **Tương thích:** tab mặc định bảo đảm luồng một nhóm giữ hành vi tương đương hiện tại; guest token cũ không hợp lệ sau deploy, khách đang mở phải quét lại QR để vào tab mặc định. Rollback: giữ backup/migration reversible ở mức dữ liệu; chưa deploy production khi chưa được duyệt.

## 6. Triển khai, kiểm thử và rủi ro

- **Đợt 1 — Backend lõi:** migration/schema, shared schemas, session/tab auth, order ownership, tab-scoped cancel/move/QR/settlement/SePay, service requests, table move, báo cáo/đối soát.
- **Đợt 2 — Guest UI:** màn hình chọn/tạo tab, cookie/tab token, đơn/QR/thanh toán theo tab, realtime.
- **Đợt 3 — Staff UI:** tab strip, checkout theo tab, nhãn tab ở bếp/giao món, chuyển món giữa tab, payment review/ledger.
- **Đợt 4 — Hardening:** test hồi quy luồng một nhóm, test nhiều tab, race payment/webhook/giao món cuối, cross-tab isolation, migration backfill, typecheck/lint/build/e2e.
- **Test trọng tâm:** token tab A không đọc/hủy được đơn tab B; thanh toán tab A không đóng bàn khi tab B còn mở; chuyển khoản sớm khóa riêng tab A; tab cuối đóng thì phiên đóng và bàn trống; chuyển món làm vô hiệu QR cả hai tab; báo cáo/ca thu ngân/ledger khớp khi nhiều tab; bàn một tab vẫn chạy đúng toàn bộ test hiện tại; tenant isolation và quyền `Kitchen`.
- **Rủi ro:** thay đổi lõi schema/auth/tiền/SePay/realtime; giảm thiểu bằng tab mặc định, khóa session tuần tự, test hồi quy và cập nhật tài liệu quyết định/quy tắc trong đợt triển khai. Không có mã nhóm nên người có QR bàn có thể chọn tab khác; chấp nhận theo baseline đợt đầu và có thể bổ sung mã nhóm sau.

## Liên kết

- Task: [multi-tab-billing](multi-tab-billing.md)
- Quy tắc và quyết định liên quan: [rules-business-rules.md](../../../knowledge/domain/rules-business-rules.md), [decisions-business-log.md](../../../knowledge/domain/decisions-business-log.md), [open-questions-business.md](../../../knowledge/domain/open-questions-business.md)
- Schema liên quan: [schema-sessions.md](../../../knowledge/architecture/database/schema-sessions.md), [schema-orders.md](../../../knowledge/architecture/database/schema-orders.md), [schema-service-payment-audit.md](../../../knowledge/architecture/database/schema-service-payment-audit.md)
- Sản phẩm: [PRODUCT.md](../../../../PRODUCT.md)
