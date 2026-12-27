---
id: multi-tab-billing
title: Nhiều tab thanh toán trên một phiên bàn
status: done
created: 2026-12-27
updated: 2026-12-27
blockers: []
risk: high
---

# Nhiều tab thanh toán trên một phiên bàn

> TL;DR: Đã hoàn tất ngày 27/12/2026. Mô hình phiên phục vụ bàn + nhiều tab thanh toán (`D-047`) đã được triển khai đủ 4 đợt, migration đã áp dụng trên Neon `seatly_db`, e2e/API/web/tài liệu đã đồng bộ và kiểm chứng.

## Mục tiêu

Xử lý tình huống nhiều nhóm khách, kể cả khách lạ ghép bàn, dùng chung một bàn vật lý nhưng gọi món và thanh toán độc lập: một phiên phục vụ bàn cho bếp và giao món, nhiều tab thanh toán theo nhóm khách, mỗi tab có đơn, hóa đơn, QR và lần xác nhận thanh toán riêng. Hoàn thành khi có thiết kế kỹ thuật, migration, triển khai và kiểm chứng: luồng một nhóm hiện tại không hồi quy, luồng ghép bàn hoạt động đúng baseline đã chốt.

## Phạm vi

Trong phạm vi:

- **Mô hình:** giữ tối đa một phiên mở mỗi bàn; một phiên có nhiều tab thanh toán; mỗi món thuộc đúng một tab; khách không cần tài khoản.
- **Vào bàn và tab:** lượt quét đầu tiên ở bàn trống mở phiên và tự tạo tab đầu tiên như hiện tại; khách quét sau thấy các tab đang mở và tự chọn tham gia hoặc tạo tab mới, không tự động ghép vào tab đầu; chưa dùng mã nhóm; nhân viên hỗ trợ tạo và đổi tên tab.
- **Quyền khách:** khách chỉ thấy và thao tác trên tab mình; tự hủy được món `PENDING` thuộc tab mình; không thấy và không hủy món của tab khác.
- **Đặt nhầm:** `Owner`/`Employee` chuyển món hoặc cả đợt món giữa hai tab đang mở, có lưu vết; thay đổi hóa đơn làm vô hiệu QR liên quan và xử lý giao dịch chuyển khoản đang chờ theo quy tắc hiện có.
- **Thanh toán và SePay:** mỗi tab có hóa đơn, QR VietQR, mã chuyển khoản và khoản thu riêng; tab trả xong đóng ngay, không gọi thêm; bàn trống khi mọi tab đã đóng; chuyển khoản khớp sớm chỉ khóa gọi thêm của tab đó và tự đối soát khi giao đủ món của tab.
- **Vận hành:** tên phiên bàn mặc định theo tên bàn, tab mặc định "Nhóm 1", "Nhóm 2"...; `CALL_STAFF` theo bàn, `REQUEST_BILL` theo tab; chuyển bàn chuyển cả phiên kèm mọi tab; báo cáo và ca thu ngân vẫn cộng theo từng khoản thanh toán; tab bỏ về được ghi nhận riêng ở cấp tab.
- **Kỹ thuật và tài liệu:** thiết kế schema và migration tab mặc định cho dữ liệu cũ; guest token theo phiên và tab; API/BFF/UI cho khách và nhân viên; realtime; cập nhật quyết định, quy tắc nghiệp vụ, schema và kiểm thử hồi quy.

Ngoài phạm vi đợt đầu:

- Chuyển một tab sang bàn trống khác (để đợt sau).
- Mã nhóm hoặc mã tham gia tab (chỉ cân nhắc nếu thực tế có nhiều trường hợp vào nhầm tab).
- Chia một món cho nhiều người, gộp hóa đơn nhiều bàn, hoàn tiền, tranh chấp và tài khoản khách.

## Trạng thái

- Đã xong: chốt mô hình và baseline nghiệp vụ ngày 2026-12-27; hoàn tất và được duyệt thiết kế kỹ thuật ngày 2026-12-27; triển khai đợt 1 — backend lõi trong mã nguồn (schema/migration, shared schemas, tab auth/API, order ownership/move, checkout/QR/settlement/SePay theo tab, service requests, reports/reconciliation/realtime, seed; cập nhật `D-047`, quy tắc nghiệp vụ và `PRODUCT.md`); triển khai đợt 2 — Guest UI/BFF theo tab (cookie `guestTabId` + token tab, route tạo/tham gia tab, entry flow chọn/tạo nhóm, menu/đơn/QR/thanh toán/yêu cầu/kết quả và realtime theo tab); triển khai đợt 3 — Staff UI/BFF theo tab (BFF `/api/tabs/:tabId/...` + tạo/đổi tên nhóm + chuyển món, dải tab và checkout theo nhóm, bảng bàn có số nhóm mở, bếp hiển thị `Bàn · Nhóm`, payment review/ledger có nhãn nhóm, đổi nhãn chỉ số lượt thanh toán/nhóm bỏ về); triển khai đợt 4 — hardening, cập nhật e2e theo contract tab (gồm case cô lập tab, chuyển món/cả đợt, trả từng tab, SePay khóa/auto-settle riêng tab), đồng bộ tài liệu schema/use-case/feature catalog và áp dụng migration trên Neon `seatly_db`.
- Đang làm: — Hoàn tất.
- Đang chờ: Không còn.

## Căn cứ và hiện trạng

- **Authoritative (chốt ngày 2026-12-27):** chọn mô hình phiên phục vụ bàn + nhiều tab thanh toán; khách tự chọn/tạo tab; khách tự hủy món `PENDING` của tab mình; nhân viên chuyển món giữa tab ngay trong đợt đầu, chuyển tab sang bàn trống để sau; các mặc định còn lại đã được người dùng chấp nhận trong baseline. Đã ghi vào `knowledge/` (`D-047`, `BR-118`–`BR-127`) và đồng bộ các tài liệu schema/use-case/feature catalog.
- **Observed (mã nguồn hiện tại):** mỗi bàn tối đa một phiên `OPEN`; mỗi phiên có nhiều `bill_tabs`; `order_items`/`payments`/`payment_qrs`/`service_requests` gắn `tab_id`; token khách gắn `sessionId` + `tabId`; UI/BFF khách và nhân viên dùng API tab; báo cáo/ca thu ngân cộng theo `Payment`, bỏ về theo tab. Migration `20261227000000_add_bill_tabs` đã apply trên Neon `seatly_db`; e2e API (72 case) cùng typecheck/lint/unit web đạt.

## Quyết định đã chốt

- Chọn mô hình **phiên phục vụ bàn + nhiều tab thanh toán**; không dùng cách tách hóa đơn theo từng món tại quầy hay nhiều phiên độc lập trên cùng một bàn.
- Vào tab: khách tự chọn/tạo tab; không dùng mã nhóm ở đợt đầu; nhân viên có thể hỗ trợ tạo và đổi tên tab.
- Quyền khách: chỉ thấy và thao tác trên tab mình; tự hủy món `PENDING` thuộc tab mình.
- Đặt nhầm/đổi chỗ: `Owner`/`Employee` chuyển món hoặc cả đợt giữa hai tab đang mở ngay trong đợt đầu; chuyển một tab sang bàn trống để sau.
- Mặc định vận hành đã chấp nhận: mỗi tab có hóa đơn/QR/mã chuyển khoản/khoản thu riêng; đóng tab ngay khi thanh toán; bàn đóng khi mọi tab đã đóng; chuyển khoản sớm khóa gọi thêm riêng tab đó; `CALL_STAFF` theo bàn, `REQUEST_BILL` theo tab; báo cáo và ca thu ngân giữ cách cộng theo từng khoản thanh toán; không chia món, không gộp hóa đơn, không tài khoản khách.
- Chốt thiết kế kỹ thuật ngày 2026-12-27 theo [design-technical-2026-12-27.md](design-technical-2026-12-27.md): mô hình `bill_tabs`, khóa session tuần tự, đóng phiên tổng hợp khi tab cuối đóng, báo cáo bỏ về theo tab và đổi nhãn chỉ số thanh toán theo lượt/tab.

## Rủi ro và cách xử lý

- Rủi ro: thay đổi lõi gồm schema, xác thực khách, quyền sở hữu món, checkout, QR, SePay, điều kiện đóng phiên, báo cáo, ca thu ngân và realtime; dễ phá vỡ luồng một nhóm hiện tại hoặc gây lệch đối soát.
- Giảm thiểu: giữ tương thích ngược bằng tab mặc định cho dữ liệu cũ; khóa và tính bill/QR/SePay theo từng tab; cập nhật quy tắc nghiệp vụ trước khi triển khai; kiểm thử hồi quy luồng một nhóm trước khi bật nhiều tab.
- Khôi phục: migration additive kèm tab mặc định; chưa triển khai production cho đến khi thiết kế và kiểm chứng được duyệt.

## Danh mục artifact

Task hiện có một artifact thiết kế kỹ thuật đã được duyệt.

| File                                                             | Loại   | Ngày       | Ghi chú                                                                                                           |
| ---------------------------------------------------------------- | ------ | ---------- | ----------------------------------------------------------------------------------------------------------------- |
| [design-technical-2026-12-27.md](design-technical-2026-12-27.md) | design | 2026-12-27 | Thiết kế kỹ thuật đã duyệt: schema/migration, API/BFF/realtime, UI, báo cáo/đối soát, kế hoạch triển khai và test |

## Kiểm chứng và bằng chứng

| Tuyên bố                                        | Bằng chứng                                                                                                                                                                                                                                                                                               | Kết quả quan sát                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                         |
| ----------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Baseline nghiệp vụ đã được chốt                 | Người dùng xác nhận lựa chọn và baseline trong trao đổi ngày 2026-12-27                                                                                                                                                                                                                                  | Đã chốt; đã ghi `D-047` và quy tắc `BR-118`–`BR-127`                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                     |
| Thiết kế kỹ thuật đã được duyệt                 | Người dùng duyệt bản thiết kế ngày 2026-12-27; chi tiết tại [design-technical-2026-12-27.md](design-technical-2026-12-27.md)                                                                                                                                                                             | Đã chốt                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                  |
| Đợt 1 backend lõi đã triển khai trong mã nguồn  | Prisma schema + migration `20261227000000_add_bill_tabs`; shared schemas; API tab; seed; `D-047`, rules, PRODUCT                                                                                                                                                                                         | Prisma validate/generate, shared build, API/web typecheck, API lint, API build, API unit 1/1 đạt; **chưa chạy migration/e2e**, UI/BFF chưa chuyển                                                                                                                                                                                                                                                                                                                                                                                                                                                        |
| Đợt 2 Guest UI/BFF đã triển khai trong mã nguồn | Cookie `guestTabId` + token tab; BFF forward `/guest/tabs/:tabId/...`; route tạo/tham gia tab; entry flow chọn/tạo nhóm; menu/đơn/QR/yêu cầu/kết quả/realtime theo tab                                                                                                                                   | Web typecheck, lint (0 lỗi; còn cảnh báo `<img>` sẵn có ở `menu-dish-card.tsx`), test 10/10 đạt; **chưa chạy e2e/migration trên DB**                                                                                                                                                                                                                                                                                                                                                                                                                                                                     |
| Đợt 3 Staff UI/BFF đã triển khai trong mã nguồn | BFF `/api/tabs/:tabId/...`, tạo/đổi tên nhóm, chuyển món/đợt; dải tab + checkout theo nhóm; bảng bàn `openTabCount`; bếp `Bàn · Nhóm`; payment review/ledger nhãn nhóm; nhãn chỉ số lượt thanh toán                                                                                                      | Web typecheck, lint (0 lỗi; còn cảnh báo `<img>` sẵn có ở `menu-dish-card.tsx`), test 10/10 đạt; **chưa chạy e2e/migration trên DB**                                                                                                                                                                                                                                                                                                                                                                                                                                                                     |
| Đợt 4 hardening/e2e/tài liệu/DB                 | Migration `20261227000000_add_bill_tabs` apply trên Neon `seatly_db`; e2e cập nhật contract tab + case nhiều tab; đồng bộ schema-sessions/orders/service-payment, schema-overview/keys/constraints/relationships/business-rules, use-cases, feature catalog, context, open-questions, auth/frontend docs | `prisma migrate deploy` thành công; API e2e full run 71/72 (1 assertion schema sai ở menu-tables đã sửa), chạy lại `menu-tables.e2e-spec.ts` 9/9 đạt (tổng 72/72 case đạt); API lint/typecheck/unit 1/1, web typecheck/lint/test 10/10, `zen doctor .zen` 0 lỗi đạt                                                                                                                                                                                                                                                                                                                                      |
| Bàn giao và triển khai                          | Git: PR #41 merge `feat/multi-tab-billing` vào `dev` tại `4cbe26d`; commit `69ffb54` trên `dev` cho tối ưu UI Đơn hàng/Bếp; Neon `seatly_db` đã apply migration `20261227000000_add_bill_tabs`                                                                                                           | Đã merge vào `dev`; chưa có bản ghi triển khai staging/production                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                        |
| Mã nguồn đã hỗ trợ nhiều tab thanh toán         | Backend, Guest UI/BFF, Staff UI/BFF, migration và tài liệu đã đồng bộ                                                                                                                                                                                                                                    | Luồng API đầu-cuối kiểm chứng bằng e2e; chưa chạy automated browser UI test (không thuộc bộ test hiện có)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                |
| Kiểm thử UI Live ngày 2026-12-27                | Chạy local API/web dev, thao tác UI thật bằng Chrome DevTools trên các context khách/nhân viên/bếp/chủ quán; gửi webhook SePay khớp cấu hình nhận tiền local                                                                                                                                             | Đã kiểm chứng: entry tạo/chọn tab; cô lập món và hủy `PENDING` theo tab; `CALL_STAFF` theo phiên, `REQUEST_BILL` theo tab; tạo/đổi tên tab, chuyển món và cả đợt; bếp hiển thị `Bàn · Nhóm`; checkout theo tab; SePay sớm `WAITING_SERVICE` chỉ khóa tab B, tab A vẫn gọi món; giao đủ món tab B tự đóng tab, tab cuối trả bàn; màn hình thành công theo tab; `openTabCount`; dashboard/đối soát hiển thị lượt thanh toán và nhãn nhóm, tìm theo nhóm. Phát hiện và sửa nút tạo QR vẫn hiển thị trong `WAITING_SERVICE`/`REVIEW` ở `checkout-session-panel.tsx`; web typecheck/lint/Prettier đạt sau sửa |

- Chưa chạy / chưa rõ: automated browser UI test cho Guest/Staff UI (chưa có bộ test UI tự động); kiểm thử UI Live thủ công bằng Chrome DevTools đã chạy ngày 2026-12-27. Dữ liệu demo Quán B trên `seatly_db` hiện có thêm bản ghi từ lần kiểm thử (Bàn 3: 2 tab thanh toán + 1 tab bỏ về; Bàn 4: 1 tab thanh toán), chưa reset vì `db:reset-demo` là thao tác phá hủy cần người dùng đồng ý.

## Liên kết

- Kiến thức (`knowledge/`): [Quy tắc nghiệp vụ](../../../knowledge/domain/rules-business-rules.md), [Nhật ký quyết định](../../../knowledge/domain/decisions-business-log.md), [Câu hỏi mở](../../../knowledge/domain/open-questions-business.md), [Use case lõi](../../../knowledge/domain/use-cases-core-flows.md), [Schema phiên](../../../knowledge/architecture/database/schema-sessions.md), [Schema đơn và món](../../../knowledge/architecture/database/schema-orders.md), [Schema dịch vụ, thanh toán và audit](../../../knowledge/architecture/database/schema-service-payment-audit.md)
- Sản phẩm: [PRODUCT.md](../../../../PRODUCT.md)
- Nghiên cứu (`research/`): không
- Tài nguyên dùng chung (`shared/`): không

## Lịch sử trạng thái

| Ngày       | Từ     | Đến    | Lý do                                                                                                                             |
| ---------- | ------ | ------ | --------------------------------------------------------------------------------------------------------------------------------- |
| 2026-12-27 | —      | active | Tạo task từ quyết định chọn mô hình phiên phục vụ bàn + nhiều tab thanh toán và baseline nghiệp vụ đã chốt                        |
| 2026-12-27 | active | active | Chốt và duyệt thiết kế kỹ thuật tại design-technical-2026-12-27.md; sẵn sàng chuyển sang triển khai                               |
| 2026-12-27 | active | active | Triển khai đợt 1 — backend lõi theo thiết kế; cập nhật D-047, rules, PRODUCT; kiểm chứng tĩnh đạt; chuyển sang đợt 2 Guest UI/BFF |
| 2026-12-27 | active | active | Triển khai đợt 2 — Guest UI/BFF theo tab; kiểm chứng tĩnh web đạt; chuyển sang đợt 3 Staff UI/BFF                                 |
| 2026-12-27 | active | active | Triển khai đợt 3 — Staff UI/BFF theo tab; kiểm chứng tĩnh web đạt; chuyển sang đợt 4 hardening/e2e/migration                      |
| 2026-12-27 | active | done   | Hoàn tất đợt 4: migrate Neon, cập nhật e2e, đồng bộ tài liệu schema/use-case/feature catalog; toàn bộ kiểm chứng đạt              |

## Kết quả

Đợt 1 — backend lõi đã triển khai trong mã nguồn và kiểm chứng tĩnh: migration/schema `bill_tabs` + `order_item_tab_moves`, shared schemas, guest token theo tab, API tab cho sessions/orders/checkout/service-requests/realtime, chuyển món giữa tab, SePay/settlement theo tab, báo cáo/đối soát theo tab, seed và cập nhật `D-047`/quy tắc/`PRODUCT.md`.

Đợt 2 — Guest UI/BFF đã chuyển sang phạm vi tab: BFF đọc cookie `guestTabId` + token tab, gọi backend `/guest/tabs/:tabId/...`, thêm route tạo/tham gia tab, từ chối cookie cũ; entry flow cho bàn trống mở nhóm đầu tiên, bàn đang có nhóm hiển thị danh sách tab để tự chọn hoặc tạo nhóm mới; header/menu/đơn/hủy món/QR/báo chuyển/yêu cầu/kết quả thanh toán/realtime hiển thị và xử lý theo nhóm.

Đợt 3 — Staff UI/BFF đã chuyển sang phạm vi tab: thêm BFF `/api/sessions/:id/tabs`, `/api/tabs/:tabId` và `/api/tabs/:tabId/{bill,payment-qr,payment,abandon,items/move}`; trang đơn hàng có dải tab theo bàn để thêm/đổi tên/mở checkout theo nhóm, nhãn nhóm trên từng món và thao tác chuyển món/cả đợt kèm xác nhận; checkout đổi sang phạm vi nhóm; bảng bàn hiển thị số nhóm đang mở; phân bếp/giao món hiển thị `Bàn · Nhóm`; payment review và sổ giao dịch hiển thị nhãn nhóm; nhãn báo cáo đổi sang lượt thanh toán/nhóm bỏ về.

Đợt 4 — Hardening, e2e, tài liệu và DB: migration `20261227000000_add_bill_tabs` đã apply thành công trên Neon `seatly_db`; bộ e2e API chuyển sang contract tab và bổ sung case cô lập tab, chuyển món/cả đợt, thanh toán từng tab (bàn vẫn mở đến tab cuối) và SePay khóa/auto-settle riêng tab; tài liệu schema/use-case/feature catalog được đồng bộ theo `D-047`; API lint/typecheck/unit, web typecheck/lint/test và zen doctor đều đạt.

Tối ưu UI/UX vận hành sau kiểm thử: trang Đơn hàng và Bếp gom theo bàn → nhóm thanh toán → món; thêm bulk actions (giao món, chuyển nhóm, huỷ món, nhận/bắt đầu/báo xong theo nhóm và theo lựa chọn), phân cấp thụt lề cha–con và ẩn nút tạo QR khi tab đang chờ giao hoặc chờ đối soát; kiểm chứng bằng Chrome DevTools trên desktop/mobile và web typecheck/lint/test đạt.

Bàn giao: PR #41 đã merge nhánh `feat/multi-tab-billing` vào `dev` tại merge commit `4cbe26d`; phần tối ưu UI/UX Đơn hàng và Bếp nêu trên được bàn giao tiếp trên `dev` tại commit `69ffb54`. Migration `20261227000000_add_bill_tabs` đã apply trên Neon `seatly_db`. Chưa có bản ghi triển khai staging/production nào cho thay đổi này.

## Danh sách kiểm tra khi đóng task

- [x] Mục tiêu và kết quả đã được ghi lại.
- [x] Các tuyên bố quan trọng đã được phân loại.
- [x] Bằng chứng hoàn thành khớp với tuyên bố và đã được liên kết, hoặc `not run` được ghi rõ.
- [x] Các năng lực còn thiếu và điểm chưa rõ đã được ghi lại.
- [x] Trạng thái bàn giao đã được ghi lại (PR #41 merge vào `dev` tại `4cbe26d`; tối ưu UI Đơn hàng/Bếp trên `dev` tại `69ffb54`; migration đã apply trên Neon `seatly_db`; chưa triển khai staging/production).
- [x] Các vấn đề mở và rủi ro còn lại đã được liệt kê.
- [x] Có handoff nếu người hoặc session khác sẽ tiếp tục. (Không cần handoff: task đã hoàn tất.)
- [x] Các knowledge, research và shared resource liên quan đã được liên kết.
- [x] Task đã được chuyển sang đúng thư mục trạng thái.
- [x] `TASKS.md` đã được cập nhật.
