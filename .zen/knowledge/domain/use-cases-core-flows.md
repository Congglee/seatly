---
title: Các luồng nghiệp vụ tại quán ăn
type: knowledge
status: active
updated: 2026-12-27
last_verified: 2026-12-27
---

# Các luồng nghiệp vụ tại quán ăn

> Theo dõi một bàn từ lúc khách quét QR đến khi chủ quán kiểm tra số tiền đã thu. `UC-04` mô tả cách thu thủ công. `UC-09` mô tả luồng đối soát tự động qua SePay đã có trong mã nguồn, mặc định tắt, đã deploy và kiểm chứng bằng giao dịch thật ở local cùng staging; production đã xác nhận webhook và xử lý ngoại lệ.

Các mã `BR-*` dẫn đến [quy tắc nghiệp vụ](rules-business-rules.md), `D-*` dẫn đến [nhật ký quyết định](decisions-business-log.md). Đối chiếu [màn hình thực tế](../product/reference-frontend-pages.md) và [bằng chứng kiểm thử](../product/roadmap-implementation.md) trước khi dùng từng luồng để trình diễn.

## UC-01 — Khách vào bàn và gọi món

**Đã có.** Khách quét QR hợp lệ của bàn đang hoạt động. Khách không cần tài khoản.

1. Seatly xác định quán và bàn từ QR. Nếu chưa có phiên mở, khách mở phiên kèm tab đầu tiên (mặc định `Nhóm 1`, có thể đặt nhãn). Nếu đã có phiên, khách thấy các tab đang mở (chỉ nhãn) và tự chọn tham gia hoặc tạo tab mới; ứng dụng không tự ghép vào tab đầu (`BR-001`–`BR-008`, `BR-118`–`BR-120`).
2. Mỗi thiết bị gắn một tab qua token khách chứa `sessionId` + `tabId`. Khách chỉ thấy và thao tác món của tab mình; tự hủy được món `PENDING` của tab mình (`BR-119`, `BR-121`).
3. Khách chọn món, số lượng, tùy chọn và ghi chú. Món `HIDDEN` bị ẩn. Món `SOLD_OUT` hiển thị hết hàng và không thể gửi.
4. Khi khách gửi, hệ thống kiểm tra lại tab/phiên và tình trạng bán. Tạo một `OrderBatch` theo phiên, lưu từng món `PENDING` mang `tab_id` cùng tên, giá, tùy chọn và ghi chú tại thời điểm đặt.
5. Bếp nhận món và hiển thị `Bàn · Nhóm`; khách cùng tab thấy đợt vừa gửi. Gọi thêm tạo đợt mới trong cùng tab/phiên.

**Ngoại lệ:** QR sai hoặc quán, bàn ngưng hoạt động thì không mở phiên. Gửi lại cùng khóa trong phiên trả đợt đã tạo (`D-034`). Nếu phiên vừa đóng, từ chối đơn cũ; chỉ mở lượt mới khi khách vào lại bằng QR hợp lệ và bàn trống.

## UC-02 — Bếp xử lý món

**Đã có.** Khi có món mới trong phiên mở, `Kitchen` hoặc `Owner` xử lý theo hàng đợi. `Employee` hoặc `Owner` xác nhận giao món.

1. Xem hàng đợi theo `dueAt` và nhãn sắp trễ hoặc trễ (`BR-040`, `BR-041`, `BR-043`).
2. Bếp nhận món, bắt đầu làm và báo xong: `PENDING → ACCEPTED → PREPARING → READY`.
3. Nhân viên mang món ra bàn rồi chuyển `READY → SERVED`. Mỗi lần chuyển đều ghi lịch sử và cập nhật cho khách.

**Ngoại lệ:** khi hai người cùng nhận một món, chỉ một thao tác thành công. Bếp có thể từ chối lúc `PENDING` hoặc `ACCEPTED` kèm lý do. Khách chỉ hủy lúc `PENDING`; nhân viên hủy theo quyền và ghi lý do. Không chuyển tiếp món đã giao, đã hủy hoặc bị từ chối (`BR-023`–`BR-028`).

**Mở rộng:** `BR-044` mô tả cờ gấp do người phục vụ đặt; chưa đưa vào luồng trình diễn.

## UC-03 — Khách gọi nhân viên hoặc yêu cầu thanh toán

**Đã có.** Khách trong tab/phiên mở chọn gọi nhân viên (`CALL_STAFF`) hoặc yêu cầu thanh toán cho tab của mình (`REQUEST_BILL`).

1. `CALL_STAFF` thuộc phiên, tối đa một yêu cầu mở mỗi phiên; `REQUEST_BILL` thuộc tab, tối đa một yêu cầu mở mỗi tab. Seatly tạo yêu cầu `PENDING`, hoặc trả yêu cầu cùng loại đang mở.
2. `Employee` hoặc `Owner` nhận thông báo, tiếp nhận (`ACKNOWLEDGED`) và đánh dấu hoàn thành (`DONE`). Khách của tab thấy `CALL_STAFF` của phiên và `REQUEST_BILL` của riêng tab mình; hệ thống lưu thời điểm xử lý.
3. Khi khách muốn thanh toán, nhân viên mở hóa đơn của tab theo `UC-04`. Hoàn thành yêu cầu hỗ trợ không tự xác nhận đã thu tiền.

**Ngoại lệ:** khách chỉ hủy khi còn `PENDING`. Sau khi tiếp nhận, nhân viên xử lý hoặc hủy. Đóng tab hủy `REQUEST_BILL` còn mở của tab; đóng phiên hủy các yêu cầu còn mở của phiên; tab/phiên đóng không nhận yêu cầu mới (`BR-055`–`BR-059`, `BR-125`).

## UC-04 — Nhân viên thu tiền và đóng tab

**Đã có.** `Employee` hoặc `Owner` mở hóa đơn của một tab thanh toán đang mở khi khách yêu cầu hoặc nhân viên chủ động tính tiền.

1. Tổng hợp các đợt gọi của tab theo giá khi đặt, loại món `CANCELLED` và `REJECTED`. Nếu có món chưa `SERVED`, nhân viên xem từng món để hủy có lý do hoặc vẫn tính tiền theo `BR-066`.
2. **Tiền mặt:** kiểm đếm số tiền quán thực nhận. **VietQR:** tạo QR từ số phải thu và tài khoản nhận tiền đã bật cho đúng tab. Khách chuyển khoản và có thể báo đã chuyển. Nhân viên phải tự kiểm tra tiền về.
3. Nhập số thực nhận. Đủ tiền thì không ghi lý do; thiếu hoặc thừa đều phải ghi lý do (`D-029`).
4. Khi nhân viên xác nhận, Seatly kiểm tra tab/phiên và phiên bản hóa đơn của tab, ghi khoản thu gắn `tab_id`, vô hiệu QR của tab, đóng tab và hủy `REQUEST_BILL` còn mở của tab. Nếu là tab cuối, phiên đóng, bàn trống và các yêu cầu còn lại của phiên bị hủy. Chủ quán thấy doanh thu theo số thực nhận của từng `Payment` (`BR-067`–`BR-073`, `BR-123`, `BR-126`).

**Ngoại lệ:**

- `Kitchen` và `Guest` không có quyền xác nhận. Tab/phiên đã đóng không nhận khoản thu thứ hai; thanh toán một tab không đóng bàn khi còn tab khác mở.
- Hóa đơn tab thay đổi: từ chối bản cũ và tải lại. Nếu khách đã báo chuyển theo QR cũ của tab, giữ thông tin để đối chiếu trước khi cấp mã khác hay đổi tài khoản nhận tiền; tab khác không bị ảnh hưởng.
- Khách bỏ về: đóng tab theo `ABANDONED_UNPAID`, giữ chi tiết hóa đơn tab, không tạo khoản thanh toán; báo cáo tổng hợp theo tab. Không dùng luồng này để thay cho việc xử lý chênh lệch khi đã nhận tiền.

## UC-05 — Quản lý thực đơn, bàn và nhân viên

**Đã có với món, bàn và tài khoản.** `Owner` hoặc `Employee` mở trang quản lý, chọn thêm, sửa hoặc kích hoạt mục. Hệ thống kiểm tra quyền và hạn mức, lưu thay đổi và ghi nhật ký theo `BR-080`–`BR-086`.

- Nhân viên có thể sửa món và bàn; chỉ chủ quán được ẩn món hoặc ngưng bàn. Không xóa cứng món hoặc bàn. Khi vượt hạn mức, từ chối thao tác và thông báo giới hạn cụ thể.
- Chỉ chủ quán cấu hình nhận tiền và xem hạn mức. Chủ quán không tự sửa hạn mức trên giao diện.

**Đã có với tài khoản.** Chủ quán tạo, gán vai trò, sửa, đặt lại mật khẩu, đặt/xóa ảnh đại diện và ngưng hoặc kích hoạt lại tài khoản nhân viên tại `/manage/accounts`; backend lưu vào `users`, `memberships`, `refresh_tokens`, `audit_logs` và áp dụng hạn mức nhân viên. Chặn tự đổi vai trò/trạng thái của tài khoản đang đăng nhập và ràng buộc một `Owner` hoạt động mỗi quán. `Owner`/`Employee` tự cập nhật tên hiển thị và ảnh đại diện tại `/manage/settings`; đổi mật khẩu tự phục vụ vẫn chưa có trên máy chủ.

## UC-06 — Chuyển bàn

**Đã triển khai.** Khi nhóm khách muốn đổi chỗ, `Employee` hoặc `Owner` chọn phiên mở và bàn đích đang hoạt động, còn trống qua `PATCH /sessions/:id/table`.

1. Kiểm tra lại bàn đích trong transaction có khóa phiên và hai bàn. Nếu đã có phiên mở thì từ chối; không gộp hai bàn (`BR-009`, `BR-010`).
2. Chuyển phiên, giữ toàn bộ tab thanh toán, món, lịch sử, khách, QR thanh toán và ghi `session_table_moves`.
3. Bàn cũ trống, bàn mới có khách. QR bàn mới dẫn đến phiên vừa chuyển với danh sách tab hiện có; phát sự kiện `session.table_moved` cho nhân viên, bếp và phiên khách. Chưa hỗ trợ chuyển riêng một tab sang bàn trống khác.

## UC-07 — Chủ quán xem báo cáo

**Đã có báo cáo cơ bản.** `Owner` chọn khoảng ngày theo `Asia/Ho_Chi_Minh`. Seatly tổng hợp các khoản đã xác nhận theo số thực nhận và tách các trường hợp đủ, thiếu, thừa, bỏ về. Doanh thu và ca thu ngân cộng theo từng `Payment` (mỗi tab một khoản thu); `paidSessionCount` là số lượt thanh toán/tab, còn số phiên đóng/đang mở vẫn tính theo phiên bàn. Bỏ về tổng hợp theo tab; chủ quán xem thêm món chờ bếp và món bán chạy (`BR-126`).

Ví dụ: hóa đơn 320.000 ₫, nhân viên xác nhận đã nhận 310.000 ₫ kèm lý do. Doanh thu tăng 310.000 ₫, khoản thu thuộc nhóm `UNDERPAID`. Một phiên khác có cùng giá trị nhưng khách bỏ về không làm tăng doanh thu.

Khoảng ngày không có dữ liệu hiển thị trạng thái rỗng. `Employee` và `Kitchen` không xem được báo cáo. Thao tác xem không làm thay đổi số liệu.

**Mở rộng:** tỷ lệ từ chối, thời gian chế biến, tỷ lệ đúng hẹn, thời gian phản hồi và phân bố theo giờ. Báo cáo ngày tách khỏi chốt ca thu ngân: ca thu ngân là snapshot theo khoảng mở/chốt ca và có cảnh báo giao dịch SePay đang chờ (`D-044`, `BR-114`, `BR-115`).

## UC-08 — Nhân viên tạo đơn thay khách

**Chưa triển khai.** `Employee` hoặc `Owner` nhập hộ khi khách gọi bằng lời. Nếu bàn trống, nhân viên mở phiên trước. Mở phiên hộ đã có trong bản hiện tại.

1. Chọn phiên và tab thanh toán đang mở, chọn món đang bán, tùy chọn và ghi chú. Không cho gửi món `SOLD_OUT` hoặc `HIDDEN`.
2. Tạo đợt gọi có `created_by_membership_id` của người nhập. Món vào `PENDING`; khách trong phiên và bếp cùng thấy đợt mới (`BR-101`).

Nếu phiên đã đóng hoặc người nhập chỉ có quyền `Kitchen`, từ chối tạo đơn.

## UC-09 — Tự động đối soát chuyển khoản qua SePay

**Đã triển khai, mặc định tắt.** Sau khi quán cấp QR, SePay thông báo giao dịch cho máy chủ. Không cần dựa vào thao tác báo đã chuyển của khách. Sơ đồ cho thấy cách xử lý một giao dịch mới đã khớp, tùy thời điểm giao món cuối (`D-037`–`D-041`). Cần cấu hình `SEPAY_ENABLED`, quán nhận, tài khoản ngân hàng, gateway/BIN và khóa xác thực trước khi dùng với SePay thật.

```mermaid
sequenceDiagram
  participant S as SePay
  participant A as Seatly
  participant N as Nhân viên
  participant K as Khách
  participant O as Chủ quán
  S->>A: Thông báo giao dịch
  A->>A: Xác thực, kiểm tra trùng và đối chiếu
  alt Giao dịch mới khớp và đã giao đủ
    A->>A: Kiểm tra lại, ghi thu và đóng tab (đóng phiên nếu tab cuối)
    A-->>N: Tab đã thu tiền; bàn trống nếu tab cuối
    A-->>K: Thanh toán thành công
  else Giao dịch khớp nhưng còn món
    A->>A: Lưu giao dịch, giữ tab mở và khóa gọi thêm của tab
    A-->>N: Tiếp tục giao món, không thu thêm
    A-->>K: Đang chờ giao đủ món
    N->>A: Xác nhận đã giao món cuối của tab
    A->>A: Kiểm tra lại giao dịch, QR, hóa đơn và tab
    alt Vẫn đủ điều kiện
      A->>A: Tự ghi thu và đóng tab (đóng phiên nếu tab cuối)
      A-->>N: Tab đã thu tiền; bàn trống nếu tab cuối
      A-->>K: Thanh toán thành công
    else Không còn khớp
      A-->>O: Cần xử lý giao dịch bất thường
      A-->>N: Chờ chủ quán kiểm tra
      A-->>K: Quán đang kiểm tra, vui lòng không chuyển thêm
    end
  end
```

**Nhánh thành công:** đúng tiền vào, tài khoản, phiên mở, phiên bản QR còn hiệu lực, hóa đơn, số tiền và toàn bộ món tính tiền đã `SERVED`. Kiểm tra lại khi ghi thu. Chỉ sau khi lưu thành công mới thông báo kết quả; doanh thu tăng đúng một lần (`BR-104`–`BR-108`).

**Ngoại lệ và kết quả cần kiểm tra:**

- Thông báo không xác thực được: từ chối, giữ nguyên dữ liệu. Gửi lại cùng giao dịch: không tạo khoản thu khác.
- Giao dịch hợp lệ nhưng QR cũ, sai số tiền, không ghép được hóa đơn hoặc đã có lần thu khác: lưu để đối soát, không tự đóng tab/phiên hay cộng doanh thu lần hai (`BR-109`).
- Tiền khớp trước món cuối của một tab: kể cả khi món đã `READY`, tab đó vẫn bận và tạm khóa gọi thêm trên mọi thiết bị của tab; các tab khác vẫn gọi món bình thường. Khách vẫn xem đơn và gọi nhân viên. Khi giao món cuối của tab, hệ thống tự kiểm tra và hoàn tất tab nếu vẫn khớp (`BR-110`, `BR-111`, `BR-124`).
- Hủy hoặc từ chối món làm thay đổi hóa đơn của tab, kể cả khi không còn món nào cần giao: chỉ vô hiệu QR và chuyển giao dịch chờ của tab đó sang `REVIEW`; giữ tab/phiên mở, không tự ghi thu. Chỉ `Owner` được giải quyết ngoại lệ (`BR-112`, `BR-122`).
- Nhân viên thu tiền mặt đồng thời hoặc hóa đơn vừa thay đổi: không ghi đè lần xác nhận đã hoàn tất, không dùng kết quả khớp cũ.

[OQ-18](open-questions-business.md#oq-18--nhận-diện-từng-qr-và-nguồn-xác-nhận-bằng-cách-nào) ghi kết quả kiểm chứng ở local và staging bằng giao dịch thật, cùng xác nhận webhook trên production. [Bối cảnh quán](context-seatly-business.md) xác định giới hạn của các luồng trên.

### Hợp đồng UC-09

Các đường dẫn và trường dưới đây đã được triển khai cho `BR-104`–`BR-112`, trừ ghi chú cấu hình/kiểm chứng bên ngoài. Bản hiện tại vẫn hỗ trợ thu thủ công theo `UC-04`. Xem [mô hình giao dịch và khoản thu](../architecture/database/schema-service-payment-audit.md#5-dữ-liệu-đối-soát-sepay-đã-triển-khai) để phân biệt tiền vào, tiền đang chờ và doanh thu.

#### Nhận thông báo từ SePay

Triển khai `POST /webhooks/sepay` và các đường dẫn tương thích legacy `POST /sepay/webhook`, `POST /payments/sepay/webhook` qua HTTPS, nhận `application/json`. Mỗi môi trường dùng riêng địa chỉ, khóa xác thực, dữ liệu và cấu hình cho một quán. Máy chủ xác định quán từ `SEPAY_RESTAURANT_ID` đã cấu hình; không lấy quyền truy cập từ mã QR, tài khoản trong nội dung thông báo hay `restaurantId` do bên gửi truyền vào. Hỗ trợ HMAC-SHA256 bằng `SEPAY_WEBHOOK_SECRET` và API Key kiểu SePay/legacy (`Authorization: Apikey ...` qua `SEPAY_API_KEY` hoặc `PAYMENT_API_KEY`).

1. Kiểm tra `X-SePay-Timestamp` là số giây Unix, lệch tối đa 300 giây so với máy chủ. Theo [hướng dẫn xác thực của SePay](https://developer.sepay.vn/vi/sepay-webhooks/xac-thuc), dùng HMAC-SHA256 với `SEPAY_WEBHOOK_SECRET` trên chuỗi thời gian, dấu chấm và các byte gốc của phần thân. So sánh `X-SePay-Signature` dạng `sha256=<hex>` bằng hàm so sánh thời gian hằng sau khi kiểm tra định dạng và độ dài. NestJS cần giữ phần thân gốc. Không ký lại JSON đã phân tích.
2. Đọc [các trường giao dịch](https://developer.sepay.vn/vi/sepay-webhooks/tich-hop-webhook). `id` là khóa chống trùng. Đọc `transactionDate` theo `Asia/Ho_Chi_Minh`, tách khỏi thời điểm nhận và xác nhận. Chỉ xét `transferType = in`, `transferAmount` nguyên dương theo đồng. Đọc số nguyên không mất độ chính xác, không làm tròn. Giữ `accountNumber` ở dạng chuỗi, kể cả số 0 đầu.
3. Đối chiếu `gateway` qua bảng ánh xạ đã kiểm chứng sang `bankBin`, số tài khoản và cấu hình nhận tiền đang bật của quán với tài khoản trên QR. Ngân hàng chưa ánh xạ, tài khoản khác hoặc `subAccount` ngoài cấu hình đều không đủ điều kiện tự thu. Không suy ra quán khác từ mã chuyển khoản.
4. Cấu hình [nhận diện mã](https://developer.sepay.vn/vi/sepay-webhooks/cau-hinh-ma-thanh-toan) với tiền tố `SQ`, hậu tố 12 ký tự chữ và số; nếu cấu hình mã hiện tại khác `SQ` (ví dụ legacy `STL`) khiến trường `code` trống, chấp nhận một mã `SQ` hợp lệ duy nhất trong `content`. Khi `code` có giá trị nhận diện được, `code` phải trùng mã trong `content`. Thiếu mã trong nội dung hoặc có nhiều mã thì chuyển kiểm tra; không lưu nội dung tự do, số dư hay thông tin người gửi trong nhật ký.

Phản hồi cho nhà cung cấp cho biết Seatly đã tiếp nhận đến đâu:

- `200 {"success":true}` sau khi lưu thành công kết quả, kể cả đang chờ, cần kiểm tra hoặc giao dịch đã xử lý. Bỏ qua thông báo tiền ra đã xác thực với cùng phản hồi. Không suy ra phiên đã đóng từ HTTP 200.
- `401` nếu thiếu hoặc sai xác thực, kể cả quá hạn; `400` nếu dữ liệu bắt buộc sai; `415` nếu sai định dạng truyền. Không ghi thu. Lỗi tạm thời khi lưu trả `503` sau khi hủy các thay đổi chưa hoàn tất.
- Theo [điều kiện gửi lại](https://docs.sepay.vn/tich-hop-webhooks.html#retry), bật gửi lại khi máy chủ trả ngoài 2xx. Nếu mất phản hồi sau khi lưu, lần gửi lại đọc kết quả đã có. Khi hết lượt thử, kiểm tra nhật ký SePay và gửi lại có kiểm soát. Đối chiếu theo `id` trước khi nhân viên thu thêm.

#### Kiểm tra và ghi thu đồng thời

Mỗi lần nhận thông báo hoặc giao món cuối dùng một giao dịch PostgreSQL ngắn, không gọi dịch vụ ngoài trong lúc giữ khóa. Hai đường xử lý dùng chung điều kiện ghi thu. Nếu giao món trước, webhook đến sau sẽ thấy đủ món. Nếu tiền đến trước, thao tác giao món cuối sẽ thấy giao dịch chờ.

1. Tra mã để tìm tab dự kiến (và phiên của tab). Khi có tab, khóa hàng `sessions` của tab trước, tiếp theo `restaurants`, QR rồi giao dịch liên quan. Giữ thứ tự của `checkout.repo.ts`. Luồng đổi tài khoản chỉ khóa quán rồi QR, tránh quay lại khóa phiên. Khi không ghép được, lưu `REVIEW` theo quán, không gán bàn/tab.
2. Với thông báo mới, dùng khóa duy nhất trên `provider_transaction_id` và `INSERT ... ON CONFLICT DO NOTHING`. Gặp lại cùng `id` thì kiểm tra dữ liệu cốt lõi, không chạy lại quyết định thu. Nếu nội dung mâu thuẫn, cảnh báo và giữ bản gốc. Khi giao đủ món, chỉ xét giao dịch `WAITING_SERVICE` duy nhất của tab vừa giao món. Nếu không có, chỉ lưu việc giao món. Không tự xử lý bản ghi `REVIEW`.
3. Sau khi khóa, đọc lại quán, tài khoản, QR, tab, phiên, các dòng tính tiền của tab, khoản thu và giao dịch chờ. Chỉ xét quán đang hoạt động, tab/phiên mở chưa thu, QR còn hiệu lực của tab, đúng mã và `bill_fingerprint`, tài khoản khớp và số tiền bằng cả số trên QR lẫn tổng hiện tại của tab trong giới hạn `MAX_VND_AMOUNT`. Khi kiểm tra lại khoản chờ, yêu cầu `account_matched` từ lần nhận và đối chiếu tài khoản đầy đủ trên QR gốc với cấu hình hiện tại. Không so bằng bốn số cuối. Nếu thiếu điều kiện, lưu `REVIEW`. Nếu tab có khoản khác đang chờ giao hoặc chờ đối soát, đưa cả hai vào `REVIEW`. Không tự cộng dồn; khoản của tab khác không ảnh hưởng tab này.
4. Khi khớp đủ nhưng còn món chưa `SERVED` của tab, lưu `WAITING_SERVICE` và tạm khóa gọi thêm riêng tab đó; tab khác trong cùng bàn vẫn gọi món bình thường. Với `PATCH /orders/items/:id/status`, sau khi ghi `READY → SERVED` và lịch sử trong cùng giao dịch, nếu vừa giao đủ món của tab thì kiểm tra lại khoản chờ theo bước 3. Nếu không còn khớp, lưu `REVIEW` cùng kết quả giao món. Hủy hoặc từ chối món làm đổi hóa đơn phải vô hiệu QR của tab và chuyển khoản chờ của tab sang `REVIEW` ngay, không chạy nhánh tự thu.
5. Khi được phép tự thu, tạo duy nhất một `Payment` gắn tab liên kết giao dịch, đánh dấu `APPLIED`, đóng tab, vô hiệu QR và hủy `REQUEST_BILL` còn mở của tab. Nếu là tab cuối, đóng phiên, hủy các yêu cầu còn mở của phiên và trả bàn. Cùng dùng một mốc cho `confirmedAt` và `closedAt`; mốc này được tính sau khi đã lấy khóa `restaurants` (webhook, xử lý ngoại lệ và giao món cuối) để giao dịch chờ chốt ca không rơi vào cửa sổ ca đã chốt mà thiếu trong snapshot (`BR-115`, `BR-124`). Nếu lỗi giữa chừng, hủy toàn bộ lần ghi. Khi tranh chấp khóa duy nhất, đọc lại kết quả đã lưu trước khi phản hồi.
6. Luồng `POST /tabs/:tabId/payment` và `POST /tabs/:tabId/abandon` phải kiểm tra dưới cùng khóa phiên. Nếu tab đã thu hoặc đang có tiền vào gắn với tab chưa giải quyết, trả `409` kèm lý do và yêu cầu tải lại, tránh thu thêm. Nếu tiền mặt được ghi trước, giữ giao dịch chuyển đến sau để kiểm tra. Không chặn cả quán chỉ vì một giao dịch chưa biết bàn.

`POST /guest/tabs/:tabId/orders` kiểm tra dưới khóa phiên. Nếu khóa gửi trùng với đợt đã nhận, trả đợt cũ theo `D-034`. Nếu tab đang khóa gọi thêm, từ chối đợt mới với `409 Error.OrderingPaused`, không tạo món hoặc vô hiệu QR. Nếu đợt mới đã ghi trước khi tiền đến, đối soát theo hóa đơn mới của tab và đưa giao dịch theo QR cũ vào `REVIEW`.

Chặn cấp lại QR của tab và đổi tài khoản nhận của quán khi còn tiền vào gắn với QR của tab mở chưa xử lý. Kiểm tra cả khi khách chưa bấm báo chuyển. Nếu thay đổi tài khoản hoàn tất trước, QR bị vô hiệu và tiền đến theo mã cũ phải qua đối soát.

#### Dữ liệu cho khách và nhân viên

- Giữ `GET /tabs/:tabId/bill`, `GET` và `POST /tabs/:tabId/payment-qr`, `GET /guest/tabs/:tabId/payment-qr`. Khi có QR, `paymentReference` ở cả cấp ngoài và trong `qr` phải trùng nội dung chuyển khoản trên mã của tab. Khi `qr` trống, không hướng dẫn khách chuyển theo mã tab. `pendingTransfer` và `report-transfer` vẫn chỉ biểu thị khách báo đã chuyển.
- Sau khi tab đóng, khách đọc kết quả qua `GET /guest/tabs/:tabId/payment-result`; chỉ trả `PAID` khi tab có `closeReason = PAYMENT_CONFIRMED` và bản ghi `Payment`, ngược lại trả `CLOSED` với `payment = null`; không trả mã giao dịch ngân hàng hay dữ liệu nội bộ.
- `settlementStatus` nằm trong hóa đơn, phản hồi QR và chi tiết tab. Nhân viên thấy `UNCONFIRMED`, `WAITING_SERVICE`, `REVIEW` hoặc `PAID` theo tab; khách chỉ thấy trạng thái của tab mình (`{ session, tab }`). Ẩn QR và nhắc khách không chuyển thêm khi tab đã có tiền đang chờ. Không trả mã giao dịch ngân hàng, lý do nội bộ hoặc dữ liệu tab/bàn khác cho khách và bếp.
- Máy chủ trả `orderingPaused` theo tab khi đọc trạng thái tab để mọi thiết bị của tab cập nhật nút gửi món; tab khác không bị khóa. Giữ khóa đã đặt nếu khoản chờ của tab chuyển sang `REVIEW`, cho đến khi chủ quán xử lý xong tất cả khoản còn giữ khóa của tab. Nếu tab vẫn mở và không còn khoản giữ khóa, cho gọi thêm trở lại. Giao dịch chưa xác định bàn không kích hoạt khóa.
- `confirmationSource` và `closeSource` do máy chủ cấp; `confirmedByName` và `closedByName` cho phép `null` khi tự động, giao diện hiển thị theo nguồn. Giữ nguyên số thực nhận, `billVersion` và lý do chênh lệch trong luồng thủ công.
- Sau khi lưu, báo thay đổi trạng thái cho đúng tab/phiên và nhân viên được phép. Chỉ phát `payment.confirmed` (kèm `tabId`) khi ghi thu; sự kiện đơn, QR, settlement và `bill_tab.closed` chỉ tới room tab liên quan; `session.closed` chỉ phát khi tab cuối đóng và mang lý do đóng, kể cả `ABANDONED_UNPAID`. Khi nối lại, tải trạng thái từ máy chủ. Nếu tab đã kết thúc, chỉ báo đã thanh toán khi có bằng chứng `PAYMENT_CONFIRMED` của tab; không suy ra từ việc mất quyền vào tab.

#### Chỉ chủ quán xử lý ngoại lệ

Theo `D-041`, cả hai API dưới đây đều yêu cầu `Owner` từ `Membership` đã xác thực và giới hạn theo quán. `Employee` chỉ thấy cảnh báo trên hóa đơn trong phạm vi quyền. Không cấp quyền đối soát qua giao diện thu tiền thông thường.

`GET /payment-reviews?status=REVIEW&cursor=…` trả `items` và `nextCursor`, sắp theo thời điểm nhận và ID giảm dần. Mỗi mục gồm ID nội bộ, thời điểm, số tiền dạng chuỗi thập phân, tài khoản đã che, mã lý do, trạng thái, bàn và nhãn tab nếu xác định được.

`POST /payment-reviews/:id/resolve` nhận `action`, `reason` có nội dung tối đa 200 ký tự và `billVersion` khi ghi thu. Khóa theo thứ tự trên và chỉ xử lý bản ghi còn `REVIEW`. `DISMISS` kết thúc kiểm tra, không thay đổi doanh thu và không hoàn tiền. `APPLY` chỉ dành cho giao dịch đã xác định đúng tab/phiên mở và tài khoản, chưa ghi thu. Đọc tiền từ giao dịch, kiểm tra lại giới hạn tiền, hóa đơn của tab và quyền như `UC-04`, lưu nguồn `MANUAL`. Nếu có chênh lệch, dùng lý do để đối soát; khi đủ tiền, giữ `reconciliationNote = null`. Không tự gán giao dịch thiếu mã cho một bàn/tab.

Trả `200` với trạng thái và `paymentId` nếu có, `400` khi thiếu lý do, `403` khi thiếu quyền, `404` khi ngoài quán hoặc không tồn tại, `409` khi trạng thái hoặc hóa đơn đã thay đổi. Không cho giải quyết lần hai. Lưu người xử lý, thời điểm, lý do và kết quả trong cùng lần ghi.

#### Sổ giao dịch và tổng hợp đối soát

Theo `D-043`, `Owner` xem trang `/manage/payment-reviews` (giữ đường dẫn cũ) gồm tổng hợp theo khoảng ngày và sổ giao dịch. `Employee`, `Kitchen` và `Guest` bị từ chối với `403`.

`GET /reconciliation/summary?from=&to=` trả tổng phải thu, thực nhận, chênh lệch, số khoản khớp/thiếu/thừa, chia theo phương thức và nguồn xác nhận; khoản đang chờ hiện tại gồm `WAITING_SERVICE`, `REVIEW` và QR đang chờ thanh toán. Ngày tính theo `Asia/Ho_Chi_Minh`; bỏ cả `from` lẫn `to` để lấy toàn bộ thời gian cho phần khoản thu đã xác nhận.

`GET /cashier-shifts/current` trả ca đang mở (`shift`, có thể `null`) và `pendingSepay` gồm `count`/`amountVnd` của các giao dịch SePay `WAITING_SERVICE`/`REVIEW` có `receivedAt` trong khoảng từ lúc mở ca đến hiện tại. `shift` kèm `elapsedMinutes` và `isOverdue` (đã sang ngày khác theo `Asia/Ho_Chi_Minh` hoặc mở từ 16 giờ); cảnh báo không khóa thao tác và không có tự động đóng ca. Khoản đang chờ này chỉ để cảnh báo, không cộng vào doanh thu ca; xem `D-044`, `D-045`, `BR-114`–`BR-116`. `GET /cashier-shifts` trả kèm `dailyBreakdown` cho ca đã chốt kéo dài qua từ hai ngày theo `Asia/Ho_Chi_Minh`; ca một ngày có mảng rỗng (`BR-117`).

`GET /reconciliation/ledger?from=&to=&kind=&status=&q=&cursor=&limit=` trả các dòng hợp nhất `PAYMENT`, `BANK_TRANSACTION`, `QR`, sắp theo thời gian ghi nhận và ID giảm dần; mỗi dòng kèm bàn và nhãn tab nếu xác định được. Khoản thu đã xác nhận từ giao dịch ngân hàng chỉ hiển thị một lần ở dạng `PAYMENT` kèm chứng từ ngân hàng; giao dịch ngân hàng chưa tạo khoản thu nằm ở `BANK_TRANSACTION`; QR chưa có giao dịch hoặc khoản thu nằm ở `QR` với trạng thái `PENDING` hoặc `INVALIDATED` dựa trên `invalidated_at` (chưa có TTL tự động). `q` tìm theo mã QR, mã hóa đơn, tên bàn, nhãn tab, tên khách và mã giao dịch ngân hàng; phân trang bằng cursor. Tìm kiếm và lọc chỉ đọc dữ liệu, không thay đổi giao dịch.
