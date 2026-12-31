---
title: Quy tắc nghiệp vụ Seatly
type: knowledge
status: active
updated: 2027-01-01
last_verified: 2026-12-27
---

# Quy tắc nghiệp vụ Seatly

> Một quán, nhiều bàn, tối đa một phiên phục vụ mở trên mỗi bàn; mỗi phiên có thể có nhiều tab thanh toán theo nhóm khách, mỗi tab dùng chung một hóa đơn (D-047). Người có quyền xác nhận thu tiền thủ công; `BR-104`–`BR-117` đã có trong mã nguồn và luồng SePay mặc định tắt cho tới khi cấu hình hợp lệ.

## Phạm vi và cách đọc

Các quy tắc áp dụng cho một chủ quán tại một địa điểm theo `D-036`–`D-047` trong [nhật ký quyết định](./decisions-business-log.md). Quyền của nhân viên gắn với quán và vai trò. Khách chỉ thao tác trong tab của bàn đã vào. Giữ kiểm thử cách ly bằng nhiều quán mẫu. Xem [lộ trình](../product/roadmap-implementation.md) để phân biệt yêu cầu và phần đã kiểm chứng.

Cách đọc: mã `BR-xxx` dùng cố định trong code, test và báo cáo. Khi một quy tắc thay đổi, thêm quyết định mới vào nhật ký và sửa quy tắc tại đây; không tái sử dụng mã cũ cho nghĩa khác.

## Vòng đời món

Các bước dưới đây áp dụng khi phiên còn mở. `Owner` có thể thực hiện các bước của nhân viên và bếp theo `BR-028`.

| Từ                                | Sang        | Ai được làm            | Điều kiện                        |
| --------------------------------- | ----------- | ---------------------- | -------------------------------- |
| —                                 | `PENDING`   | Guest                  | Tự động khi gửi món              |
| `PENDING`                         | `ACCEPTED`  | Kitchen                | Bếp nhận làm                     |
| `PENDING`                         | `REJECTED`  | Kitchen                | Kèm lý do                        |
| `PENDING`                         | `CANCELLED` | Guest, Employee, Owner | Khách chỉ huỷ được ở bước này    |
| `ACCEPTED`                        | `PREPARING` | Kitchen                | Bắt đầu chế biến                 |
| `ACCEPTED`                        | `REJECTED`  | Kitchen                | Kèm lý do; chỉ trước khi bắt đầu |
| `ACCEPTED`                        | `CANCELLED` | Employee, Owner        | Kèm lý do                        |
| `PREPARING`                       | `READY`     | Kitchen                | Món xong                         |
| `PREPARING`                       | `CANCELLED` | Employee, Owner        | Kèm lý do; Kitchen không tự huỷ  |
| `READY`                           | `SERVED`    | Employee, Owner        | Đã mang ra bàn                   |
| `READY`                           | `CANCELLED` | Employee, Owner        | Kèm lý do, trường hợp hiếm       |
| `SERVED`, `REJECTED`, `CANCELLED` | —           | —                      | Trạng thái cuối                  |

## Phiên phục vụ

| ID     | Quy tắc                                                                                                                                                                                                                          |
| ------ | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| BR-001 | Một bàn có tối đa một phiên mở tại một thời điểm.                                                                                                                                                                                |
| BR-002 | Phiên mở khi khách đầu tiên quét QR hợp lệ trên bàn không có phiên mở, hoặc khi Owner/Employee mở.                                                                                                                               |
| BR-003 | Khách quét QR khi bàn đang có phiên mở thì chọn tham gia một tab đang mở hoặc tạo tab mới; không tạo phiên mới.                                                                                                                  |
| BR-004 | Owner/Employee đóng tab khi thu tiền thủ công hoặc ghi nhận khách bỏ về; luồng SePay (BR-104–BR-110) có thể tự ghi thu và đóng tab với `close_source = SEPAY`. Phiên chỉ đóng khi mọi tab đã đóng. `VOIDED` chưa có luồng riêng. |
| BR-005 | Không tự động đóng phiên hoặc tab theo thời gian.                                                                                                                                                                                |
| BR-006 | Đóng phiên đưa bàn về trạng thái trống.                                                                                                                                                                                          |
| BR-007 | Khách vào tab đang mở thấy thời lượng phiên và món chưa thanh toán của tab; nhân viên nhận cảnh báo nếu phiên vượt ngưỡng, mặc định 90 phút và cấu hình trong `restaurant_settings`.                                             |
| BR-008 | Tên hiển thị của phiên mặc định theo tên bàn, nhân viên được sửa; mỗi tab có nhãn riêng (mặc định "Nhóm N") do người tạo đặt và nhân viên sửa, người vào sau không đổi.                                                          |
| BR-009 | Chuyển bàn: chỉ Owner/Employee; bàn đích phải hoạt động và trống; chuyển cả phiên kèm mọi tab, giữ nguyên món, QR thanh toán và lịch sử; ghi `session_table_moves` và phát sự kiện realtime.                                     |
| BR-010 | Gộp bàn không thuộc phạm vi phiên bản này.                                                                                                                                                                                       |

## Đơn và món

| ID     | Quy tắc                                                                                                                                                       |
| ------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| BR-020 | Mỗi lần gửi món tạo một `OrderBatch`; batch không có trạng thái riêng, chỉ là nhóm hiển thị.                                                                  |
| BR-021 | Mỗi dòng món lưu snapshot tên, giá, tuỳ chọn và ghi chú tại thời điểm gửi.                                                                                    |
| BR-022 | Món vào `PENDING` khi khách gửi; Kitchen thấy ngay.                                                                                                           |
| BR-023 | Khách chỉ huỷ món khi `PENDING`; sau đó chỉ Owner/Employee huỷ, có lý do.                                                                                     |
| BR-024 | Kitchen từ chối món khi `PENDING` hoặc `ACCEPTED`, có lý do; không từ chối sau khi `PREPARING`.                                                               |
| BR-025 | Chỉ chuyển trạng thái theo bảng; mọi lần chuyển ghi `OrderItemStatusHistory` gồm from, to, actor, time, note.                                                 |
| BR-026 | Một lần chuyển trạng thái chỉ thắng một lần; dùng transaction hoặc optimistic lock để tránh hai Kitchen cùng nhận.                                            |
| BR-027 | `READY` do Kitchen đánh; `SERVED` do Owner/Employee đánh.                                                                                                     |
| BR-028 | Owner làm được mọi bước của Employee và Kitchen trong quán mình.                                                                                              |
| BR-029 | Không có trạng thái `PAID` trên món; thanh toán thuộc tab thanh toán của món.                                                                                 |
| BR-030 | Món và bàn không bị xoá cứng; chỉ ngưng hoặc ẩn; chỉ Owner được ngưng.                                                                                        |
| BR-031 | Gộp hiển thị chỉ khi cùng món, cùng tập tuỳ chọn và cùng ghi chú; dữ liệu vẫn lưu theo batch và item.                                                         |
| BR-101 | Employee được tạo `OrderBatch` thay khách trong phiên đang mở; batch ghi `created_by_membership_id`; khách trong phiên thấy batch.                            |
| BR-102 | `MenuItemStatus` gồm `ACTIVE`, `SOLD_OUT`, `HIDDEN`; Owner/Employee/Kitchen được bật/tắt `SOLD_OUT`; chỉ Owner được `HIDDEN`; quota tính `ACTIVE + SOLD_OUT`. |

## Hàng đợi bếp

| ID     | Quy tắc                                                                                                                                                                              |
| ------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| BR-040 | Hạn chót nội bộ `dueAt = submittedAt + prepMinutes + buffer`, buffer mặc định 5 phút.                                                                                                |
| BR-041 | Hàng đợi sắp theo `dueAt` tăng dần; cùng `dueAt` thì món gửi sớm hơn đứng trước.                                                                                                     |
| BR-042 | "Đông" = từ 20 phần món chưa xong hoặc món chờ lâu nhất quá 15 phút. Ngưỡng mặc định lưu trong `restaurant_settings`; UI hiện dùng hằng số mặc định, chưa có màn hình cấu hình động. |
| BR-043 | Nhãn "sắp trễ" khi còn 5 phút tới `dueAt`; "trễ" khi đã quá `dueAt`.                                                                                                                 |
| BR-044 | Cờ "gấp" do Owner/Employee đặt, có lý do; giảm `dueAt` 5 phút; Kitchen thấy nhưng không đặt.                                                                                         |
| BR-045 | Khách thấy khoảng 5 phút quanh ước lượng, đổi khi trạng thái hoặc mức tải đổi; không hiện countdown.                                                                                 |
| BR-046 | Ước lượng dùng capacity (số món làm song song), mặc định 2, cấu hình nâng cao theo quán; nếu vượt `dueAt`, khách thấy "đang lâu hơn dự kiến".                                        |
| BR-047 | Kitchen chỉ thấy hàng đợi đang hoạt động và món vừa xong trong ca; không thấy báo cáo doanh thu.                                                                                     |

## Yêu cầu từ khách

| ID     | Quy tắc                                                                                                                 |
| ------ | ----------------------------------------------------------------------------------------------------------------------- |
| BR-055 | `CALL_STAFF` thuộc phiên; `REQUEST_BILL` thuộc tab thanh toán.                                                          |
| BR-056 | Trạng thái `PENDING → ACKNOWLEDGED → DONE`, có thể `CANCELLED`.                                                         |
| BR-057 | Mỗi phiên tối đa một `CALL_STAFF` mở; mỗi tab tối đa một `REQUEST_BILL` mở; bấm lại khi đang chờ không tạo bản ghi mới. |
| BR-058 | Khách huỷ được khi `PENDING`; sau `ACKNOWLEDGED` chỉ Owner/Employee đóng.                                               |
| BR-059 | Không có chat hoặc ghi chú tự do trong yêu cầu; ghi thời điểm tạo, nhận, xong để đo phản hồi.                           |

## Thanh toán

### Hóa đơn và xác nhận thủ công (`UC-04`)

- **BR-065.** Cộng giá tại thời điểm đặt nhân với số lượng của từng dòng trong mọi đợt gọi. Loại cả `CANCELLED` và `REJECTED`. Nếu hóa đơn thay đổi sau khi tải, từ chối xác nhận trên phiên bản cũ.
- **BR-066.** Khi thu thủ công, liệt kê món tính tiền chưa `SERVED` để nhân viên quyết định hủy hoặc vẫn tính tiền. Hủy món đã nhận làm, đang chế biến hoặc đã xong phải có lý do. Quyền cân nhắc này không áp dụng cho xác nhận tự động.
- **BR-103.** Xác định hao hụt từ lịch sử: `REJECTED` từ `ACCEPTED` hoặc `CANCELLED` từ `ACCEPTED`, `PREPARING`, `READY`. Đây là quy tắc cho báo cáo hao hụt, chưa có báo cáo riêng.
- **BR-067.** Mỗi tab có tối đa một khoản thanh toán đã xác nhận, bằng `CASH` hoặc `VIETQR`. Một tab chưa thu tiền có thể có nhiều lần tạo QR. Một phiên có thể có nhiều khoản thu cho các tab khác nhau; không chia một món cho nhiều người.
- **BR-068.** Chỉ `Owner` và `Employee` được xác nhận thủ công. `Kitchen` và `Guest` không được xác nhận. Tạo QR, yêu cầu tính tiền hay thông báo của khách đều chưa chứng minh quán đã nhận tiền.
- **BR-069.** Nhập số thực nhận. Bằng số phải thu: `EXACT`, `reconciliation_note` phải là `null`. Thiếu: `UNDERPAID`; thừa: `OVERPAID`. Cả hai trường hợp chênh lệch đều phải ghi lý do có nội dung. Không tự hoàn tiền.
- **BR-070.** Xác nhận thành công ghi một khoản thu cho tab, đóng tab và vô hiệu QR đang dùng; kết thúc `REQUEST_BILL` còn mở của tab. Khi tab cuối đóng, đóng phiên, kết thúc yêu cầu còn mở của phiên và trả bàn. Tab/phiên cũ không nhận món hoặc khoản thanh toán mới.
- **BR-071.** Khách bỏ về không trả tiền: `Owner` hoặc `Employee` đóng tab với lý do `ABANDONED_UNPAID`. Giữ các dòng hóa đơn, không tạo khoản thanh toán và tách riêng khi báo cáo theo tab.
- **BR-072.** Chủ quán cấu hình tài khoản nhận. Nhân viên tạo VietQR theo số tiền và `transfer_code` (`SQ`) của phiên bản QR; `paymentReference` trả cho khách dùng mã `SQ` này (QR legacy chưa có `transfer_code` thì fallback `payment_reference` `SL` của tab). Khách có thể báo đã chuyển trên QR của tab. Nhân viên đối chiếu tiền về trước khi xác nhận. Khi hóa đơn của tab đổi, vô hiệu QR cũ của tab và giữ thông báo/giao dịch chuyển khoản đang chờ kiểm tra.
- **BR-073.** Doanh thu tính theo số thực nhận tại thời điểm xác nhận, dùng ngày `Asia/Ho_Chi_Minh`. Không cộng khoản đang chờ đối soát hoặc tab `ABANDONED_UNPAID`.

### Xác nhận tự động qua SePay (`UC-09`, đã triển khai, mặc định tắt)

Các điều kiện dưới đây cụ thể hóa `D-037`–`D-041`. SePay là nguồn thông báo giao dịch chuyển khoản; phương thức thu vẫn là `VIETQR`.

- **BR-104.** Xác thực nguồn gửi trước khi xử lý. Thông báo không hợp lệ không làm đổi hóa đơn, tab, phiên hoặc doanh thu. Chỉ xét tự động với tiền chuyển vào đúng tài khoản của quán.
- **BR-105.** Phải xác định được duy nhất tab đang mở trong phiên đang mở, đúng phiên bản QR còn hiệu lực của tab và đúng hóa đơn hiện tại của tab. Số tiền báo về phải bằng số phải thu và số tiền trên QR. Trùng số tiền giữa hai bàn hoặc hai tab không đủ để ghép giao dịch.
- **BR-106.** Chỉ tự đóng tab khi các điều kiện trên cùng đúng và mọi món tính tiền của tab đều `SERVED`. Nếu còn món chưa giao, kể cả `READY`, lưu giao dịch, báo nhân viên, giữ tab mở và chưa ghi doanh thu. Không tự đổi trạng thái món. Phiên chỉ đóng nếu đây là tab cuối cùng.
- **BR-107.** Gửi lại cùng một giao dịch không được tạo khoản thu mới. Hai giao dịch ngân hàng khác nhau phải phân biệt được dù cùng số tiền và nội dung. Nếu đã thu, giữ giao dịch đến sau để đối soát; không mở lại tab hoặc phiên.
- **BR-108.** Ngay khi ghi thu, kiểm tra lại điều kiện khớp và trạng thái tab/phiên. Nếu nhân viên cũng xác nhận, chỉ một lần được ghi thu và đóng tab. Nếu hóa đơn thay đổi, không dùng kết quả đối chiếu cũ. Chỉ báo thành công sau khi lưu trọn vẹn kết quả.
- **BR-109.** Với tiền vào sai số tiền, QR hết hiệu lực, không xác định được hóa đơn hoặc tab/phiên đã đóng, lưu bằng chứng để người có quyền tra cứu. Phân biệt nguồn xác nhận tự động với người xác nhận thủ công. Không gán giao dịch chưa xác định cho bàn/tab khác.
- **BR-110.** Khi nhân viên giao món tính tiền cuối cùng của một tab và có giao dịch khớp đang chờ, hệ thống tự kiểm tra lại `BR-104`–`BR-108`. Nếu vẫn đủ điều kiện, ghi thu và đóng tab ngay (và đóng phiên nếu là tab cuối), không chờ nhân viên xác nhận tiền hoặc SePay gửi lại. Nếu hóa đơn thay đổi hoặc mất điều kiện khớp, giữ kết quả giao món, chuyển sang đối soát và không tự ghi thu. Hủy hoặc từ chối món không được coi là giao món cuối.
- **BR-111.** Khi `BR-106` giữ tab mở vì còn món, chặn đợt gọi mới trên tab đó, kể cả từ thiết bị khác; các tab khác trong cùng phiên vẫn gọi món bình thường. Giữ quyền xem đơn, gọi nhân viên, chế biến và giao món. Gửi lại khóa của đợt đã nhận không tạo đợt mới (`D-034`). Chỉ báo đã chuyển hoặc yêu cầu tính tiền không khóa gọi thêm. Nếu giao dịch chờ chuyển sang `REVIEW`, tiếp tục giữ khóa cho tới khi tất cả giao dịch còn giữ khóa được xử lý.
- **BR-112.** Chỉ `Owner` cùng quán được tra cứu danh sách và giải quyết ngoại lệ. Lưu người xử lý, thời điểm, kết quả và lý do. `Employee` thấy cảnh báo tại bàn, không được thu thêm hay đóng bỏ về để bỏ qua khoản đang chờ. `UC-04` vẫn áp dụng cho thu thủ công thông thường. Kết thúc kiểm tra mà không ghi thu không làm tăng doanh thu.
- **BR-113.** Chỉ `Owner` cùng quán được xem tổng hợp và sổ đối soát giao dịch. Sổ giữ lịch sử khoản thu đã xác nhận, giao dịch ngân hàng chưa ghi thu và QR thanh toán; một giao dịch ngân hàng đã tạo khoản thu chỉ hiển thị một lần ở dạng khoản thu kèm chứng từ ngân hàng. Tìm kiếm và lọc không làm thay đổi trạng thái giao dịch hay doanh thu. QR chưa có hạn tự động theo thời gian; “Hết hiệu lực” dựa trên `invalidated_at`.

### Chốt ca thu ngân (`D-044`, `D-045`)

- **BR-114.** Mỗi quán có tối đa một ca thu ngân `OPEN`, dùng chung cho cả quán. `Owner` hoặc `Employee` được mở ca; người mở ca hoặc `Owner` được chốt ca. Không hỗ trợ thu/chi tiền mặt giữa ca. Doanh thu ca được tổng hợp từ các `Payment` đã xác nhận có `confirmedAt` trong khoảng `[openedAt, closedAt]` theo `amountReceivedVnd`, tách tiền mặt (`CASH`) và chuyển khoản (`VIETQR`); tiền mặt dự kiến bằng tiền đầu ca cộng tiền mặt đã thu. Chốt ca lưu snapshot; chênh lệch khác 0 bắt buộc có lý do và không mở lại ca đã chốt.
- **BR-115.** Giao dịch SePay ở `WAITING_SERVICE` hoặc `REVIEW` nhận trong ca chưa tạo `Payment`, nên không được tính vào doanh thu hoặc bản chốt ca; giao diện ca hiển thị riêng các giao dịch có `receivedAt` trong khoảng ca hiện tại và cảnh báo khi chốt ca. Giao dịch chờ tồn từ ca trước không tự hiện ở cảnh báo ca mới. Khi phiên được xác nhận thanh toán, khoản thu thuộc ca đang mở tại thời điểm xác nhận (`confirmedAt`); nếu không có ca mở, khoản thu vẫn vào báo cáo ngày theo `confirmedAt` nhưng không thuộc ca nào. Mốc xác nhận/xử lý giao dịch SePay phải được tính sau khi lấy khóa `restaurants` để không rơi vào cửa sổ ca đã chốt mà thiếu trong snapshot.
- **BR-116.** Ca `OPEN` được đánh dấu quá hạn (`isOverdue`) khi đã sang ngày khác theo `Asia/Ho_Chi_Minh` hoặc đã mở liên tục từ 16 giờ. Cảnh báo không khóa bán hàng, thanh toán hay việc chốt ca. Hệ thống không tự đóng ca; vẫn chỉ có tối đa một ca `OPEN` mỗi quán và người mở ca hoặc `Owner` phải chốt ca cũ trước khi mở ca mới.
- **BR-117.** Lịch sử ca đã chốt kéo dài qua từ hai ngày theo `Asia/Ho_Chi_Minh` trả kèm `dailyBreakdown` theo từng ngày gồm tiền mặt, chuyển khoản, tổng doanh thu và số giao dịch, tổng hợp từ `Payment.confirmedAt` trong khoảng ca; ca trong một ngày không có breakdown. Breakdown không thay đổi cách tính doanh thu theo ngày của báo cáo (`Asia/Ho_Chi_Minh`).

### Tab thanh toán và ghép bàn (`D-047`)

- **BR-118.** Mỗi bàn tối đa một phiên `OPEN`; mỗi phiên `OPEN` có ít nhất một tab `OPEN`; một phiên có thể có nhiều tab; mỗi tab thuộc đúng một phiên. Số thứ tự tab tăng tuần tự trong phiên và không tái sử dụng.
- **BR-119.** Khách quét QR bàn đang có phiên thấy danh sách tab đang mở (chỉ nhãn) và tự chọn tham gia hoặc tạo tab mới; không tự động ghép vào tab đầu. Chưa dùng mã nhóm trong đợt đầu. Mỗi thiết bị gắn một tab; token khách gắn `sessionId` và `tabId`; khách không cần tài khoản.
- **BR-120.** Tên phiên mặc định theo tên bàn và nhân viên được sửa; nhãn tab mặc định `Nhóm N`, người tạo tab hoặc `Owner`/`Employee` được đổi tên, người vào sau không đổi được.
- **BR-121.** Mỗi món thuộc đúng một tab. Khách chỉ thấy và thao tác món của tab mình; tự hủy được món `PENDING` của tab mình và không thấy/hủy món tab khác. `Owner`/`Employee` được chuyển món hoặc cả đợt giữa hai tab `OPEN` cùng phiên, ghi lịch sử vào `order_item_tab_moves`; không chuyển món `CANCELLED`/`REJECTED`. Chưa hỗ trợ chuyển một tab sang bàn trống khác.
- **BR-122.** Mỗi tab có hóa đơn, `billVersion`, `bill_fingerprint`, QR VietQR, mã chuyển khoản và `payment_reference` riêng. Mỗi tab có tối đa một QR còn hiệu lực. Tạo/hủy/từ chối/chuyển món làm đổi hóa đơn chỉ vô hiệu QR của tab bị ảnh hưởng và chuyển giao dịch `WAITING_SERVICE` của tab đó sang `REVIEW`; tab khác không bị ảnh hưởng.
- **BR-123.** Tab đóng ngay khi thanh toán được xác nhận hoặc ghi nhận bỏ về; tab đã đóng không nhận món, đổi QR hay chuyển món. Phiên chỉ đóng khi mọi tab đã đóng; `closeReason` của phiên là `PAYMENT_CONFIRMED` nếu có ít nhất một tab đã thanh toán, ngược lại `ABANDONED_UNPAID`; nguồn/người đóng/ghi chú lấy theo sự kiện đóng tab cuối cùng. Trạng thái và lý do đóng thật của từng tab vẫn lưu trên `bill_tabs`.
- **BR-124.** Khi tiền chuyển khoản khớp trước khi giao đủ món, chỉ tab đó ở trạng thái `WAITING_SERVICE` và bị khóa gọi thêm; các tab khác vẫn hoạt động. Giao món cuối của tab kích hoạt đối soát lại tab đó. Nếu phiên còn tab khác mở thì phiên vẫn mở, bàn vẫn có khách.
- **BR-125.** `CALL_STAFF` theo phiên, tối đa một yêu cầu mở mỗi phiên; `REQUEST_BILL` theo tab, tối đa một yêu cầu mở mỗi tab. Khách của tab thấy `CALL_STAFF` của phiên và `REQUEST_BILL` của riêng tab mình. Đóng tab hủy `REQUEST_BILL` còn mở của tab; đóng phiên hủy các yêu cầu còn mở của phiên.
- **BR-126.** Chuyển bàn chuyển cả phiên kèm mọi tab. Báo cáo và ca thu ngân vẫn cộng theo từng `Payment.confirmedAt`; khoản bỏ về tổng hợp theo tab; số phiên đóng/đang mở vẫn tính theo phiên bàn; các chỉ số đếm khoản thanh toán là lượt thanh toán/tab, không phải số phiên bàn.
- **BR-127.** Không chia một món cho nhiều người, không gộp hóa đơn nhiều bàn, không hoàn tiền/tranh chấp, không tài khoản khách. Mã nhóm và chuyển tab sang bàn trống để đợt sau.

## Quyền và hạn mức

| ID     | Quy tắc                                                                                                                                                      |
| ------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| BR-080 | Chỉ Owner xem báo cáo. Employee quản lý món, bàn, QR, phiên, tab, đơn, yêu cầu và thu tiền. Kitchen xử lý món và báo hết. Guest chỉ dùng tab của bàn đã vào. |
| BR-081 | Employee không được ngưng món/bàn, không cấu hình nhận tiền, không quản lý tài khoản, không xem hạn mức.                                                     |
| BR-082 | Mọi thay đổi món và bàn ghi nhật ký: ai, lúc nào, giá trị trước và sau.                                                                                      |
| BR-083 | Hạn mức tính mục đang hoạt động: bàn khác `INACTIVE`, món khác `HIDDEN` (gồm `ACTIVE` và `SOLD_OUT`), nhân viên `ACTIVE`; không tính Owner.                  |
| BR-084 | Mặc định 30 bàn, 60 món, 8 nhân viên; cấu hình theo quán; Owner không sửa.                                                                                   |
| BR-085 | Chặn cứng khi tạo hoặc kích hoạt vượt trần; kiểm tra trong transaction; thông báo nêu số cụ thể.                                                             |
| BR-086 | Owner chỉ xem hạn mức kỹ thuật. Không có gói thuê bao hay PlatformAdmin.                                                                                     |

Quản lý tài khoản nhân viên đã áp dụng hạn mức nhân viên khi tạo hoặc kích hoạt lại tài khoản, đồng thời kiểm soát tạo và kích hoạt bàn, món. Tách giới hạn số tài khoản khỏi giả định số người truy cập đồng thời ở BR-098.

## Realtime và yêu cầu phi chức năng

| ID     | Quy tắc                                                                                                                                                                     |
| ------ | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| BR-095 | Socket.IO đẩy sự kiện; REST là nguồn sự thật; refetch khi nối lại; không polling dự phòng.                                                                                  |
| BR-096 | Room `restaurant:{id}:staff`, `restaurant:{id}:kitchen`, `session:{id}`; khách chỉ vào phiên của mình.                                                                      |
| BR-097 | Sự kiện: phiên mở/đóng/chuyển bàn, batch mới, món đổi trạng thái, yêu cầu, thanh toán, QR thanh toán, trạng thái settlement, review của chủ quán và trạng thái bán của món. |
| BR-098 | Mục tiêu cho một quán: 100 khách và 10 nhân viên đồng thời; p95 sự kiện dưới 2 giây, API đọc dưới 300 ms, ghi dưới 500 ms.                                                  |
| BR-099 | Màn hình bếp cảnh báo mất kết nối trong 5 giây; refetch trước khi cho thao tác tiếp.                                                                                        |
| BR-100 | Đăng nhập giới hạn 5 lần/phút theo email và IP; QR token tối thiểu 128 bit; không rò dữ liệu giữa các quán.                                                                 |

## Các tình huống phải kiểm tra

- `D-025`, `D-036`: tài khoản quán A chỉ đọc dữ liệu A; API chặn truy cập chéo bằng 403/404. `D-018`: khách chỉ nhận sự kiện trong phiên được phép, kể cả khi nối lại.
- `D-002`, `D-034`: hai thiết bị quét cùng bàn dùng một phiên. Gửi lại cùng khóa không tạo thêm đợt món.
- `D-011`: sau khi ẩn món hoặc ngưng bàn, dữ liệu lịch sử vẫn còn. Không có thao tác xóa cứng.
- `D-009`, `D-021`: xác nhận thủ công xong thì không thể thu lần hai hoặc gọi thêm trong phiên cũ. Kiểm tra số thực nhận trên báo cáo.
- `D-037`–`D-041`: đã có kiểm thử tự động bằng webhook ký mô phỏng cho tiền đến trước và sau lần giao cuối, khóa gọi thêm, QR cũ, gửi lại cùng `id`, nhiều giao dịch, quyền đối soát, nguồn xác nhận và doanh thu. Đã kiểm chứng thêm bằng giao dịch chuyển khoản thật ở local (2 giao dịch) và staging (1 giao dịch, tự ghi thu và đóng phiên); production đã xác nhận webhook và xử lý ngoại lệ (`OQ-18`).

## Giới hạn kiểm chứng

- Phần lớn quy tắc lõi đã có code và bằng chứng e2e; quản lý tài khoản nhân viên, chuyển bàn (BR-009), điều phối bếp nâng cao (BR-042, BR-047), chốt ca thu ngân (BR-114–BR-117) và đối soát giao dịch (BR-113) đã triển khai. Các mục `P`/`S` còn là ý định: cấu hình nâng cao ngưỡng/ETA (BR-045, BR-046), cờ gấp (BR-044), Employee tạo đơn hộ (BR-101) và báo cáo nâng cao.
- Các ngưỡng 20 phần, 15 phút, buffer 5 phút và capacity 2 vẫn là default khởi điểm, chưa hiệu chỉnh từ dữ liệu demo; UI bếp hiện dùng hằng số 20/15, chưa đọc cấu hình động từ `restaurant_settings`.
- Chống gửi trùng đơn (D-034) và sinh lại/vô hiệu QR khi bill đổi (D-035) đã triển khai và có test; các câu hỏi còn mở khác xem [câu hỏi mở](./open-questions-business.md). Mục tiêu hiệu năng BR-098 mới có benchmark tuần tự nhẹ ở M5, chưa phải load test/đạt cam kết production.

## Tài liệu nghiệp vụ

- [Bối cảnh và phạm vi](./context-seatly-business.md)
- [Nhật ký quyết định](./decisions-business-log.md)
- [Use case lõi](./use-cases-core-flows.md)
