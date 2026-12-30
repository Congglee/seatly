---
title: Đơn hàng, bếp và yêu cầu phục vụ trong Seatly
type: knowledge
status: active
updated: 2026-12-30
last_verified: 2026-12-30
---

# Đơn hàng, bếp và yêu cầu phục vụ trong Seatly

> TL;DR: Khách gửi món thành `OrderBatch` theo phiên; mỗi `OrderItem` thuộc một tab, giữ snapshot tên/giá/tuỳ chọn/ghi chú cùng `dueAt` và đi theo `PENDING → ACCEPTED → PREPARING → READY → SERVED` (hoặc `REJECTED`/`CANCELLED`). Nhân viên chuyển món giữa các tab cùng phiên mà không đổi batch; `CALL_STAFF` theo phiên, `REQUEST_BILL` theo tab; realtime đẩy sự kiện theo room, còn bếp không nhận dữ liệu thanh toán hay yêu cầu phục vụ.

Các mô tả hành vi bên dưới là **[Observed]** từ code, schema và test hiện tại; phần suy ra từ code được đánh dấu **[Derived]**, chỗ chưa có bằng chứng đánh dấu **[Unknown]**.

## 1. Luồng xử lý một món

Một món đi qua bốn chặng. Khách chọn và gửi đơn từ `/guest/menu`; API kiểm tra lại dữ liệu rồi tạo batch và từng item `PENDING`; bếp nhận, làm và báo xong; nhân viên giao ra bàn. Trong lúc phiên mở, khách huỷ được món còn `PENDING`. Nhân viên huỷ được món ở mọi trạng thái chưa kết thúc, chuyển món sang tab khác cùng phiên hoặc ghi nhận `SERVED`. Gửi món, huỷ, từ chối hay chuyển tab đều làm đổi hóa đơn của tab. Vì vậy hệ thống vô hiệu QR đang hiệu lực và chuyển giao dịch SePay đang chờ sang `REVIEW` để tránh thu sai [Observed]. Cấu trúc dữ liệu thanh toán nằm ở [schema dịch vụ, thanh toán và audit](./database/schema-service-payment-audit.md).

Vòng đời một item sau khi được gửi:

```mermaid
stateDiagram-v2
  [*] --> PENDING: Guest gửi đơn
  PENDING --> ACCEPTED: Bếp nhận
  ACCEPTED --> PREPARING: Bếp bắt đầu
  PREPARING --> READY: Bếp báo xong
  PENDING --> REJECTED: Bếp từ chối, kèm lý do
  ACCEPTED --> REJECTED: Bếp từ chối, kèm lý do
  PENDING --> CANCELLED: Khách huỷ
  ACCEPTED --> CANCELLED: Nhân viên huỷ, kèm lý do
  PREPARING --> CANCELLED: Nhân viên huỷ, kèm lý do
  READY --> CANCELLED: Nhân viên huỷ, kèm lý do
  READY --> SERVED: Nhân viên giao món
  SERVED --> [*]
  REJECTED --> [*]
  CANCELLED --> [*]
```

Sơ đồ tuần tự của luồng đặt món và bếp ở [sequence-order.puml](./diagrams/sequence-order.puml); luồng xử lý trong bếp ở [activity-kitchen.puml](./diagrams/activity-kitchen.puml). Quy tắc nghiệp vụ tương ứng là `BR-020`–`BR-031`, `BR-040`–`BR-047`, `BR-055`–`BR-059` và `BR-121`–`BR-125` trong [quy tắc nghiệp vụ](../domain/rules-business-rules.md), thuộc các luồng `UC-01`–`UC-03` ở [các luồng nghiệp vụ](../domain/use-cases-core-flows.md).

## 2. Batch và item

- `OrderBatch` thuộc `sessionId` và không có `tabId`; `idempotencyKey` là UUID unique theo cặp `(sessionId, idempotencyKey)`. Batch chỉ là nhóm hiển thị của một lần gửi, không có trạng thái riêng.
- `OrderItem` thuộc cả `sessionId` lẫn `tabId`, trỏ tới `batchId`. Item lưu snapshot `nameSnapshot`, `unitPriceVnd`, `prepMinutes`, `optionSetKey`, `note` (trim, tối đa 200 ký tự), tên và `sortOrder` của từng tuỳ chọn.
- `optionSetKey` là SHA-256 hex của danh sách `optionId` đã sort, join bằng dấu phẩy; khóa này không chứa `menuItemId`. Muốn gom món giống nhau phải kết hợp `menuItemId + nameSnapshot + optionSetKey + note` như UI bếp đang làm.
- `dueAt = submittedAt + (prepMinutes + kitchenBufferMinutes) * 60000`; `submittedAt` dùng chung cho cả batch, còn buffer lấy từ `restaurant.settings.kitchenBufferMinutes`, mặc định 5 phút. `isRushed` luôn là `false` và không có API đặt cờ này; UI bếp vẫn có nhánh hiển thị badge "Gấp" nếu sau này có dữ liệu.
- Mọi chuyển trạng thái ghi một dòng `OrderItemStatusHistory` gồm `fromStatus`, `toStatus`, `actorType`, `actorMembershipId`, `occurredAt`, `note`. Khi tạo item, hệ thống ghi sẵn `null → PENDING` với actor `GUEST`. Chuyển tab ghi riêng vào `OrderItemTabMove`, không ghi status history và không đổi `batchId`.

Schema đầy đủ ở [schema đơn và món](./database/schema-orders.md); ràng buộc unique và check ở [schema constraints](./database/schema-constraints.md).

## 3. Khách đặt và huỷ món

`POST /guest/tabs/:tabId/orders` mở transaction và khóa dòng session `FOR UPDATE`. Sau đó API kiểm tra quán `ACTIVE`, session `OPEN` và tab `OPEN`. Nếu đã có batch cùng `idempotencyKey` trong session, API trả lại batch cũ; service nhận `created: false` nên không emit realtime. Repository cũng bắt lỗi `P2002` trên unique `(sessionId, idempotencyKey)` để đọc lại batch cũ nếu có va chạm. Bước kiểm tra trùng chạy trước bước kiểm tra `orderingPaused`. Nhờ vậy, retry đúng khóa vẫn nhận lại batch cũ khi tab đang tạm khóa gọi thêm [Observed].

Với đơn mới, API chặn nếu tab có `orderingPaused` (409 `Error.OrderingPaused`). Sau đó API kiểm tra từng món thuộc đúng quán và ở trạng thái `ACTIVE`; món `HIDDEN` hoặc `SOLD_OUT` trả 409 `Error.MenuItemUnavailable`. Tuỳ chọn phải thuộc đúng món và có `isActive`; nếu không trả 422 `Error.MenuOptionUnavailable`. Mỗi dòng nhận số lượng 1–99 và ghi chú tối đa 200 ký tự. Mỗi batch tối đa 50 dòng. Tổng tiền món chưa huỷ hoặc chưa từ chối trên tab cộng các dòng mới không được vượt `MAX_VND_AMOUNT = 2_147_483_647` (422 `Error.OrderAmountLimitExceeded`). Giá, tên và thời gian chuẩn bị được snapshot từ menu trong DB tại thời điểm gửi. API không tin dữ liệu client.

Sau khi tạo batch, item, option và history, API vô hiệu QR đang hiệu lực của tab và chuyển giao dịch `WAITING_SERVICE` của tab sang `REVIEW` với lý do `BILL_CHANGED`. API emit `order.batch.created` và `payment.qr.changed` cho batch mới. Ở `/guest/menu`, `idempotencyKey` được sinh bằng `crypto.randomUUID()` và giữ trong `useRef`. Khóa chỉ reset khi gửi thành công hoặc khi khách sửa giỏ; nếu gửi lỗi (kể cả lỗi mạng), UI giữ khóa để retry. Giỏ gộp một dòng theo `menuItemId`, tối đa 99 phần và ghi chú cắt ở 200 ký tự.

Khách huỷ món qua `POST /guest/tabs/:tabId/order-items/:itemId/cancel`. API chỉ cho huỷ item `PENDING` thuộc đúng session và tab hiện tại; món của tab khác trả 404, món đã qua `PENDING` trả 409 `Error.OrderItemStatusConflict`. Lần huỷ ghi history với actor `GUEST`, đồng thời vô hiệu QR và hạ giao dịch chờ vì hóa đơn tab đã đổi.

## 4. Bếp xử lý và giao món

Queue, stats và cập nhật trạng thái bếp chỉ cho `OWNER` và `KITCHEN`; `EMPLOYEE` nhận 403. `GET /kitchen/queue` trả ba nhóm:

- `active`: món `PENDING`, `ACCEPTED`, `PREPARING` của session và tab đang `OPEN`, sort theo `dueAt` tăng dần rồi `createdAt`, tối đa 200 dòng.
- `ready`: món `READY` cùng điều kiện mở, sort theo `updatedAt` tăng dần rồi `dueAt` tăng dần, tối đa 100 dòng.
- `recentlyDone`: món `SERVED`, `REJECTED`, `CANCELLED` được cập nhật từ 00:00 giờ Việt Nam hôm nay, mới nhất trước, tối đa 20 dòng. Nhóm này không lọc session/tab nên vẫn thấy món của tab đã đóng trong ngày.

`GET /kitchen/stats` đếm các lần chuyển sang `READY` trong ngày theo `Asia/Ho_Chi_Minh`, tính tỷ lệ đúng hạn so với `dueAt` và thời gian trung bình từ lần `PREPARING` đầu tiên đến `READY`. Response bếp chỉ có dữ liệu món, tab và session, không chứa thông tin thanh toán.

Mỗi lần cập nhật đi qua một transaction khóa session rồi item (và khóa quán trước khi ghi), kiểm tra session/tab còn `OPEN` và trạng thái hiện tại. Bảng dưới tóm tắt các chuyển đổi hợp lệ:

| Từ                                          | Sang        | Ai làm              | Điều kiện / lỗi                                                                        |
| ------------------------------------------- | ----------- | ------------------- | -------------------------------------------------------------------------------------- |
| `PENDING`                                   | `ACCEPTED`  | `KITCHEN`, `OWNER`  | Bếp nhận món                                                                           |
| `ACCEPTED`                                  | `PREPARING` | `KITCHEN`, `OWNER`  | Bắt đầu làm                                                                            |
| `PREPARING`                                 | `READY`     | `KITCHEN`, `OWNER`  | Món xong                                                                               |
| `PENDING`, `ACCEPTED`                       | `REJECTED`  | `KITCHEN`, `OWNER`  | Bắt buộc `note`; thiếu trả 422 `Error.OrderItemReasonRequired`. Từ `PREPARING` trả 409 |
| `READY`                                     | `SERVED`    | `EMPLOYEE`, `OWNER` | Chỉ từ `READY`; trạng thái khác trả 409                                                |
| `PENDING`, `ACCEPTED`, `PREPARING`, `READY` | `CANCELLED` | `EMPLOYEE`, `OWNER` | Bắt buộc `note`; không huỷ được món đã `SERVED`/`CANCELLED`/`REJECTED`                 |

Bếp không đặt được `SERVED` hay `CANCELLED`: schema body chỉ nhận bốn trạng thái bếp nên hai giá trị này bị từ chối ở bước validate (422) [Observed]. Mỗi lần `SERVED`, trong cùng transaction API gọi `attemptSettlementOnFinalDelivery` để kiểm tra lại giao dịch SePay đang chờ của tab. Nếu đủ điều kiện, hệ thống có thể tự ghi thu và đóng tab/phiên ngay. Chi tiết `attemptSettlementOnFinalDelivery` ở [SePay reconciliation](./architecture-sepay-reconciliation.md) mục 6 và [checkout, đối soát SePay](./architecture-checkout-and-settlement.md) mục 8. Cấu trúc dữ liệu đối soát ở [schema dịch vụ, thanh toán và audit](./database/schema-service-payment-audit.md). Huỷ hoặc từ chối món làm đổi hóa đơn nên cũng vô hiệu QR và hạ giao dịch chờ sang `REVIEW`.

Không có endpoint cập nhật nhiều món phía server. Web fan-out nhiều request `PATCH` song song, tối đa 5 request một lô, rồi gom kết quả `updatedIds` và `failed`. Thao tác bulk vì vậy không nguyên tử và có thể thành công một phần; UI báo số món lỗi rồi tải lại danh sách. Ở màn bếp, các dòng giống nhau được gom theo `menuItemId + nameSnapshot + optionSetKey + note` để hiển thị nhóm sơ chế, còn dữ liệu vẫn lưu riêng từng item.

## 5. Chuyển món giữa các tab

`POST /tabs/:tabId/items/move` chỉ cho `OWNER` và `EMPLOYEE`. Body chọn đúng một trong hai cách: `itemIds` (1–100 id, không trùng) hoặc `batchId`. API kiểm tra tab nguồn và đích cùng quán, khác nhau và cùng session. Cả session lẫn hai tab phải đang `OPEN`. Món được chuyển là các item của tab nguồn không ở trạng thái `CANCELLED` hoặc `REJECTED`. Món `SERVED` vẫn chuyển được. Với `itemIds`, nếu tập tìm thấy không khớp đủ số id gửi lên thì trả 409 `Error.OrderItemNotMovable`. Với `batchId`, nếu không còn món nào di chuyển được thì trả 404 `Error.OrderItemNotFound`.

Hệ thống chỉ đổi `OrderItem.tabId` và ghi một dòng `OrderItemTabMove` cho từng item. `batchId`, trạng thái và lịch sử trạng thái giữ nguyên; sau khi chuyển một phần, một batch có thể chứa món của nhiều tab. API vô hiệu QR đang hiệu lực của cả hai tab và hạ giao dịch `WAITING_SERVICE` của cả hai tab sang `REVIEW`. Sau đó API emit `order.items_moved` cho bếp, nhân viên và cả hai tab, cùng `payment.qr.changed` cho tab bị vô hiệu QR. API cũng emit `payment.settlement.changed` cho cả hai tab và `payment.review.changed` cho owner nếu có bản ghi cần duyệt.

## 6. Yêu cầu phục vụ

| Loại           | Phạm vi                         | Chống trùng khi còn mở                           | Khách thấy                      | Ai xử lý            |
| -------------- | ------------------------------- | ------------------------------------------------ | ------------------------------- | ------------------- |
| `CALL_STAFF`   | Cả phiên (`tabId = null`)       | Một request `PENDING`/`ACKNOWLEDGED` mỗi session | Thấy trong mọi tab cùng session | `OWNER`, `EMPLOYEE` |
| `REQUEST_BILL` | Tab hiện tại (`tabId` bắt buộc) | Một request `PENDING`/`ACKNOWLEDGED` mỗi tab     | Chỉ thấy ở tab đã tạo           | `OWNER`, `EMPLOYEE` |

Khách tạo yêu cầu qua `POST /guest/tabs/:tabId/service-requests`. API khóa dòng session `FOR UPDATE` rồi kiểm tra quán `ACTIVE`, session `OPEN` và tab `OPEN`. Tiếp theo, API tìm request đang mở cùng session, cùng loại và cùng `tabId` (hoặc `tabId = null` với `CALL_STAFF`). Nếu có, API trả lại request cũ với `created: false` và không emit realtime. Nếu chưa, API tạo mới `PENDING` và emit `service_request.created`. Hai partial unique index `service_requests_one_open_call_staff_per_session` và `service_requests_one_open_request_bill_per_tab` trong migration là chốt cuối ở DB. Nhánh bắt `P2002` cũng đọc lại request đang mở và trả về request đó.

- **Vòng đời:** `PENDING → ACKNOWLEDGED → DONE` hoặc `CANCELLED`. Khách chỉ huỷ được khi `PENDING` (409 nếu request không còn `PENDING`). `OWNER`/`EMPLOYEE` nhận yêu cầu từ `PENDING` để chuyển sang `ACKNOWLEDGED`. Từ `ACKNOWLEDGED`, họ đóng yêu cầu thành `DONE` hoặc `CANCELLED`; nhảy thẳng `PENDING → DONE` trả 409.
- **Quyền:** `OWNER` và `EMPLOYEE` xử lý yêu cầu; `KITCHEN` không xem hay cập nhật được (403).
- **Danh sách khách:** lấy `CALL_STAFF` của cả session và `REQUEST_BILL` của tab hiện tại, mới nhất trước, tối đa 50.
- **Danh sách nhân viên:** chỉ lấy yêu cầu `PENDING`/`ACKNOWLEDGED` của session `OPEN`, cũ nhất trước, tối đa 100.

Khi đóng một tab, các yêu cầu còn mở gắn với tab đó bị chuyển `CANCELLED`. Khi tab cuối đóng và session đóng, mọi yêu cầu còn mở của session (kể cả `CALL_STAFF`) cũng bị chuyển `CANCELLED`. Việc huỷ này chạy trong `finalizeBillTabClose` và không emit `service_request.updated`. Client dựa vào `payment.confirmed`, `bill_tab.closed` hoặc `session.closed` để làm mới danh sách [Derived].

Phía khách, panel yêu cầu ẩn nút `REQUEST_BILL` khi tab ở trạng thái đã nhận tiền chờ giao món (`WAITING_SERVICE`). Schema và quy tắc chi tiết ở [schema dịch vụ, thanh toán và audit](./database/schema-service-payment-audit.md) và [schema phiên, tab](./database/schema-sessions.md).

## 7. Realtime

Socket xác thực bằng JWT realtime ngắn hạn; cách cấp token, room và tự ngắt khi hết hạn nằm ở [cơ chế xác thực](./architecture-authentication.md). Các room hiện có: `restaurant:<id>:staff` (`OWNER`, `EMPLOYEE`), `restaurant:<id>:kitchen` (`OWNER`, `KITCHEN`), `restaurant:<id>:owner` (chỉ `OWNER`), `session:<id>` và `tab:<id>` (khách). Owner vào cả ba room `staff`, `kitchen` và `owner`.

| Sự kiện                                                                 | Room nhận                                        | Ghi chú                                  |
| ----------------------------------------------------------------------- | ------------------------------------------------ | ---------------------------------------- |
| `order.batch.created`                                                   | `kitchen`, `staff`, `tab` đã gửi batch           | `payload.tabId` là tab gửi batch         |
| `order.item.status_changed`                                             | `kitchen`, `staff`, `tab` hiện tại của món       | `payload.tabId` là tab hiện tại của món  |
| `order.items_moved`                                                     | `kitchen`, `staff`, tab nguồn và tab đích        | Kèm `sessionId` và danh sách `itemIds`   |
| `bill_tab.created`, `bill_tab.updated`                                  | `kitchen`, `staff`, `tab`                        | Tab nhận qua `payload.tabId`             |
| `bill_tab.closed`                                                       | `staff`, `tab`                                   | Không gửi cho `kitchen`                  |
| `service_request.created`, `service_request.updated`                    | `staff` và `tab` (nếu có `tabId`) hoặc `session` | Không gửi cho `kitchen`                  |
| `payment.confirmed`, `payment.qr.changed`, `payment.settlement.changed` | `staff`, `tab`                                   | Không gửi cho `kitchen`                  |
| `payment.review.changed`                                                | `owner`                                          | Chỉ chủ quán                             |
| `session.closed`, `session.table_moved`                                 | `staff`, `session`, `kitchen`                    | Bếp cần biết bàn/phiên đóng hoặc đổi bàn |

Web nghe sự kiện qua `useOrderRealtime` và invalidate các query liên quan. Màn bếp chỉ làm mới queue/stats và hiện toast khi có `batch.created`; các nút thao tác bị khóa nếu realtime chưa kết nối hoặc dữ liệu chưa đồng bộ lại sau khi reconnect. Màn nhân viên và khách cũng làm mới đơn, tab, yêu cầu, QR và hóa đơn theo từng nhóm sự kiện.

## 8. Giới hạn và tradeoff

- **Đã có test API e2e:**
  - `order-kitchen.e2e-spec.ts`: snapshot và `dueAt`, idempotency replay và gửi đồng thời, chặn món `HIDDEN`/`SOLD_OUT` và tuỳ chọn sai món, xác thực guest token, state machine và phân quyền. Test cũng phủ hai người cùng nhận một món chỉ một request thắng, lý do từ chối, khách huỷ món, hàng đợi/stats, cách ly tenant/room khi emit realtime, chuyển item/batch và token realtime hết hạn hoặc bị từ chối.
  - `service-requests.e2e-spec.ts`: chống trùng đồng thời và retry, tách `CALL_STAFF`/`REQUEST_BILL`, cách ly tenant, state machine và quyền, khách huỷ, session đóng trả 409 và realtime không tới bếp.
  - `checkout.e2e-spec.ts`: `orderingPaused` và retry idempotency khi tab đang khóa. Test cũng kiểm huỷ món làm giao dịch chờ chuyển `REVIEW` và việc huỷ yêu cầu khi đóng phiên.
- **Test còn thiếu:**
  - Web chỉ có test cho `order-realtime-connection.ts` (`apps/web/tests/order-realtime-connection.test.mjs`), hiện kiểm retry token, reconnect và forward event realtime; chưa có test cho UI page/component hoặc fan-out bulk.
  - Chưa có test riêng cho khách huỷ món kích hoạt vô hiệu QR, cho việc `service_request.updated` không được emit khi đóng tab/phiên, hoặc tạo tab thứ hai cùng session để kiểm `REQUEST_BILL` giữa các tab [Observed].
  - `orderingPaused` được kiểm ở bộ test checkout, không nằm trong order-kitchen [Observed].
- **Dễ hiểu sai:**
  - Batch thuộc session, không thuộc tab.
  - `idempotencyKey` unique theo session, nên gửi cùng khóa từ tab khác trong cùng session vẫn trả batch cũ [Derived].
  - `optionSetKey` băm `optionId`, không băm tên tuỳ chọn.
  - Bulk chỉ là fan-out phía client.
  - Bếp từ chối được `PENDING`/`ACCEPTED`; nhân viên huỷ được từ `PENDING` đến `READY` kèm lý do.
  - Danh sách yêu cầu của khách gồm `CALL_STAFF` của cả session.
- **Chưa triển khai hoặc trường chết:** `isRushed` và cờ "Gấp" (`BR-044`) chưa có luồng đặt; nhân viên tạo đơn hộ (`BR-101`) chưa có API dù schema có `createdByMembershipId` [Observed]. Các luồng ghi đơn, trạng thái, chuyển tab và yêu cầu phục vụ đều khóa dòng session trong transaction, nên luồng ghi mới phải giữ cùng thứ tự khóa để tránh race [Derived].

## Nguồn đối chiếu

- API đơn và bếp: `apps/api/src/routes/orders/*` (chính là `orders.repo.ts`, `orders.service.ts`, `orders.controller.ts`, `orders.error.ts`)
- API yêu cầu phục vụ: `apps/api/src/routes/service-requests/*`
- Realtime: `apps/api/src/routes/realtime/realtime.gateway.ts`, `packages/shared/src/realtime.ts`, `apps/web/src/hooks/use-order-realtime.ts`
- Thanh toán và đóng tab liên quan: `apps/api/src/shared/payment/settlement.ts`
- Schema và migration: `apps/api/prisma/schema.prisma`, `apps/api/prisma/migrations/20261227000000_add_bill_tabs/migration.sql`
- Shared schema: `packages/shared/src/orders.ts`, `packages/shared/src/service-requests.ts`
- Web: `apps/web/src/app/guest/menu/**`, `apps/web/src/app/guest/orders/**`, `apps/web/src/app/manage/orders/**`, `apps/web/src/app/manage/kitchen/**`, `apps/web/src/apis/orders.api.ts`, `apps/web/src/apis/service-requests.api.ts`, `apps/web/src/queries/use-orders.ts`, `apps/web/src/lib/utils/kitchen-dispatch.ts`
- Test: `apps/api/test/order-kitchen.e2e-spec.ts`, `apps/api/test/service-requests.e2e-spec.ts`, `apps/api/test/checkout.e2e-spec.ts`, `apps/web/tests/order-realtime-connection.test.mjs`
