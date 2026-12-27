---
title: Bảng chú giải thuật ngữ Seatly
type: knowledge
status: active
updated: 2026-12-27
last_verified: 2026-12-27
---

# Bảng chú giải thuật ngữ Seatly

> Seatly phục vụ một quán. Các thuật ngữ về phân tách dữ liệu giải thích kiến trúc đang dùng. Phần SePay mô tả luồng đã có trong mã nguồn, mặc định tắt cho tới khi cấu hình. Tra cứu thuật ngữ kỹ thuật tại [glossary-engineering.md](glossary-engineering.md).

## 1. Cách dùng

- Giữ nguyên thuật ngữ tiếng Anh và identifier; phần sau là nghĩa trong ngữ cảnh Seatly.
- Khi một từ có nhiều nghĩa ngoài đời, mục này chọn nghĩa đang dùng trong dự án.
- Mục ghi **Đề xuất** hoặc **Mở** là chưa chốt; không biến thành quyết định khi đọc.
- Tra nhanh bằng `Ctrl+F`; các nhóm dưới đây chỉ để dễ đọc, không phải phân loại cứng.
- Nguồn chính nằm ở cuối tài liệu. Khi glossary và nguồn mâu thuẫn, nguồn thắng.

## 2. Sáu cặp dễ nhầm

| Cặp                                  | Phân biệt                                                                                                                       |
| ------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------- |
| **EDD và ETA**                       | EDD là hạn chót nội bộ của bếp (`due_at`); ETA là khoảng thời gian khách thấy. EDD dùng để sắp hàng đợi; ETA dùng để báo khách. |
| **Order batch và order item**        | Batch là một lần gửi món, không có trạng thái riêng; item là từng dòng món có trạng thái và `due_at`.                           |
| **Bill và payment**                  | Bill là tổng tiền các món phải trả của một tab thanh toán; payment là khoản thu thực tế của tab đó, có thể thiếu hoặc thừa.     |
| **Tenant, restaurant và membership** | Tenant là đơn vị cô lập (một quán); `restaurants` là bản ghi quán; membership liên kết user với quán và vai trò.                |
| **QR bàn và QR thanh toán**          | QR bàn để mở phiên hoặc chọn/tạo tab thanh toán. VietQR được tạo cho tab khi tính tiền, trước khi xác nhận và đóng tab.         |
| **Role và membership**               | Role là nhãn vai trò (`OWNER`, `EMPLOYEE`, `KITCHEN`); membership là bản ghi gán role đó cho một user trong một quán.           |

## 3. Nghiệp vụ và vận hành

### 3.1. Vai trò và phạm vi quán

Các vai trò dưới đây mô tả quyền nghiệp vụ. Trang quản lý tài khoản nhân viên đã nối API thật; `Owner`/`Employee` tự cập nhật tên hiển thị và ảnh đại diện qua `PATCH /auth/me`; đổi mật khẩu tự phục vụ mới chỉ hiển thị hướng dẫn (dùng đặt lại mật khẩu ở `/manage/accounts`). Hạn mức mặc định 30 bàn, 60 món, 8 nhân viên là giới hạn kỹ thuật; chủ quán chỉ được xem.

| Thuật ngữ         | Nghĩa và ngữ cảnh trong Seatly                                                                                                                                                                                         |
| ----------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Actor**         | Vai trò tương tác với hệ thống. Seatly có bốn actor: Owner, Employee, Kitchen, Guest.                                                                                                                                  |
| **Guest**         | Khách tại bàn. Tự chọn/tạo tab thanh toán của nhóm, xem thực đơn, gọi món, theo dõi trạng thái, gọi nhân viên và yêu cầu thanh toán cho tab mình. Guest không có tài khoản.                                            |
| **Owner**         | Chủ quán. Có thể đứng bếp và phục vụ, quản lý thực đơn, bàn, nhân viên, cấu hình nhận tiền, xem hạn mức và báo cáo.                                                                                                    |
| **Employee**      | Nhân viên phục vụ. Quản lý món, bàn, QR, phiên, tab thanh toán, đơn, yêu cầu và thanh toán; có thể chuyển món/cả đợt giữa các tab mở; không được ngưng món hoặc bàn, không cấu hình tài khoản, tiền nhận hoặc hạn mức. |
| **Kitchen**       | Bếp. Nhận, từ chối, bắt đầu và báo xong món; chỉ thấy hàng đợi đang hoạt động và món vừa xong trong ca.                                                                                                                |
| **Staff**         | Cách gọi chung Owner, Employee và Kitchen khi nói về nhân sự của quán. Không phải một role trong `StaffRole`.                                                                                                          |
| **PlatformAdmin** | Vai trò quản trị nền tảng. Không có trong phạm vi hiện tại; hạn mức do dữ liệu hoặc cấu hình quyết định.                                                                                                               |
| **Membership**    | Liên kết user–quán–vai trò, là nguồn quyền. Một user thuộc một quán và một vai trò trong phạm vi hiện tại. Ví dụ: user X là Employee ở quán A.                                                                         |
| **Tenant**        | Đơn vị cách ly dữ liệu, tương ứng một quán. `restaurant_id` giới hạn phạm vi dữ liệu. Tài khoản thử của A không được đọc dữ liệu B.                                                                                    |
| **Multi-tenant**  | Kiến trúc cho phép tách dữ liệu nhiều quán. Đồ án vận hành một quán tại một địa điểm, giữ cơ chế cách ly và dữ liệu kiểm thử A/B/C (`D-036`).                                                                          |
| **Hồ sơ B**       | Quán tham chiếu 15–30 bàn, 3–6 nhân viên phục vụ, 1–2 người làm bếp, mỗi lượt 30–60 phút (`D-001`). Quán mẫu B trong dữ liệu thử có 10 bàn.                                                                            |
| **PII**           | Thông tin cá nhân. Seatly giữ tối thiểu: tên và email nhân viên, nhãn tab tuỳ chọn của khách nếu có; không lưu dữ liệu thẻ, CMND, vị trí hoặc hồ sơ khách hàng.                                                        |

### 3.2. Phiên, bàn và thực đơn

| Thuật ngữ                            | Nghĩa và ngữ cảnh trong Seatly                                                                                                                                                                                                                                                                                                                                                                                                                     |
| ------------------------------------ | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Phiên phục vụ / session**          | Đơn vị vận hành của một lượt khách tại bàn, tối đa một phiên mở mỗi bàn. Phiên chứa một hoặc nhiều tab thanh toán theo nhóm khách (`D-047`); khách mở phiên + tab đầu qua QR hoặc nhân viên mở hộ. Tab đóng ngay khi thu tiền/bỏ về; phiên chỉ đóng khi mọi tab đóng, với `closeReason`/`closeSource` tổng hợp từ tab cuối; luồng SePay có thể tự ghi thu và đóng tab khi đủ điều kiện (`D-038`–`D-042`, `BR-123`). Phân biệt với phiên đăng nhập. |
| **Phiên dùng chung**                 | Nhiều thiết bị có thể dùng chung một tab qua token khách chứa `sessionId` + `tabId`; mỗi thiết bị gắn một tab, không có định danh cá nhân riêng (D-024, D-047, BR-119).                                                                                                                                                                                                                                                                            |
| **QR bàn / QR tĩnh**                 | Mã cố định trên bàn để xác định quán, bàn và mở phiên hoặc chọn/tạo tab. QR có thể bị quét từ xa; chưa có cơ chế chống lạm dụng (OQ-02).                                                                                                                                                                                                                                                                                                           |
| **Bàn / dining table**               | Bàn vật lý trong quán, có trạng thái `ACTIVE` hoặc `INACTIVE`. QR bàn gắn với bàn.                                                                                                                                                                                                                                                                                                                                                                 |
| **Chuyển bàn / table move**          | Chuyển phiên sang bàn trống, giữ nguyên toàn bộ tab, món, lịch sử và QR thanh toán, có ghi log. Gộp bàn ngoài phạm vi (BR-009, BR-010, BR-126).                                                                                                                                                                                                                                                                                                    |
| **Tên hiển thị / display name**      | Tên phiên mặc định theo tên bàn, nhân viên được sửa. Mỗi tab có nhãn riêng (mặc định "Nhóm N") do người tạo tab hoặc Owner/Employee đặt/sửa; người vào sau không đổi được (BR-008, BR-120).                                                                                                                                                                                                                                                        |
| **Session warning minutes**          | Ngưỡng cảnh báo phiên mở quá lâu, mặc định 90 phút, lưu trong `restaurant_settings` (BR-007).                                                                                                                                                                                                                                                                                                                                                      |
| **Món / menu item**                  | Một mục trong thực đơn, có giá, thời gian chuẩn bị và trạng thái bán.                                                                                                                                                                                                                                                                                                                                                                              |
| **Tuỳ chọn phẳng / menu option**     | Danh sách tuỳ chọn gắn trực tiếp vào món, chọn nhiều, không nhóm, không min/max và không đổi giá (D-014, D-023).                                                                                                                                                                                                                                                                                                                                   |
| **`ACTIVE` / `SOLD_OUT` / `HIDDEN`** | Trạng thái món. `ACTIVE` đang bán; `SOLD_OUT` tạm hết; `HIDDEN` ẩn dài hạn. Owner/Employee/Kitchen bật/tắt `SOLD_OUT`; chỉ Owner đặt `HIDDEN`; hạn mức tính `ACTIVE + SOLD_OUT` (D-027, BR-102).                                                                                                                                                                                                                                                   |
| **No-hard-delete**                   | Không xoá cứng món và bàn; chỉ ngưng hoặc ẩn (`INACTIVE`, `HIDDEN`) để giữ lịch sử đơn và báo cáo (BR-030).                                                                                                                                                                                                                                                                                                                                        |
| **Bill / hóa đơn**                   | Tổng giá trị các đợt gọi của một tab thanh toán sau khi loại món `CANCELLED` và `REJECTED`. Mỗi tab có hóa đơn riêng; nhiều tab trong cùng phiên không dùng chung hóa đơn (`BR-065`, `D-047`).                                                                                                                                                                                                                                                     |

### 3.3. Đơn, bếp và giao món

| Thuật ngữ                       | Nghĩa và ngữ cảnh trong Seatly                                                                                                                                                                                            |
| ------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Order / đơn**                 | Cách nói chung về một lần gọi món. Trong schema không có bảng `orders` duy nhất: một lần gửi là `OrderBatch`, mỗi món là `OrderItem` thuộc một tab, còn tiền của từng nhóm nằm ở bill và payment của tab đó.              |
| **Order batch / batch**         | Nhóm món của một lần gửi. Batch không có trạng thái riêng, chỉ là nhóm hiển thị; có `idempotency_key` và `created_by_membership_id` khi nhân viên tạo hộ (BR-020, BR-101).                                                |
| **Order item / dòng món**       | Một món cụ thể trong batch. Mỗi dòng có snapshot, trạng thái riêng và `due_at`.                                                                                                                                           |
| **Snapshot**                    | Giá trị được chép tại thời điểm gửi: tên món, đơn giá, tuỳ chọn, ghi chú. Hệ thống không đọc lại từ menu, nên bill và lịch sử không đổi khi menu đổi (BR-021). Ví dụ: giá món đổi sau khi khách gửi, bill vẫn giữ giá cũ. |
| **EDD**                         | Hạn chót nội bộ để bếp hoàn thành món, lưu ở `order_items.due_at`; không phải thời gian khách thấy. Viết đầy đủ thường gặp là _Estimated Due Date_. Ví dụ: gửi 12:00, prep 10 phút, buffer 5 phút thì EDD là 12:15.       |
| **ETA**                         | Khoảng thời gian khách thấy, thường là khoảng 5 phút quanh ước lượng; đổi theo trạng thái hoặc mức tải, không hiện countdown (BR-045, BR-046). Viết đầy đủ thường gặp là _Estimated Time of Arrival_.                     |
| **`dueAt` / `due_at`**          | Cùng một khái niệm: mốc `submitted_at + prep_minutes + buffer`. Tài liệu nghiệp vụ viết `dueAt`, DBML và code viết `due_at`. Hàng đợi sắp theo mốc này (BR-040, BR-041).                                                  |
| **Buffer**                      | Khoảng đệm cộng vào thời gian chế biến khi tính `due_at`, mặc định 5 phút (BR-040).                                                                                                                                       |
| **Capacity / kitchen_capacity** | Số món bếp làm song song, mặc định 2; dùng để ước lượng ETA (BR-046).                                                                                                                                                     |
| **Hàng đợi bếp**                | Danh sách món đang hoạt động, sắp theo `due_at`; cùng mốc thì món gửi sớm hơn đứng trước. Kitchen chỉ thấy hàng đợi và món vừa xong (BR-041, BR-047).                                                                     |
| **Đông / busy**                 | Hàng đợi được coi là đông khi có từ 20 món chưa xong hoặc món chờ lâu nhất quá 15 phút; ngưỡng cấu hình theo quán (BR-042).                                                                                               |
| **Sắp trễ / trễ**               | Nhãn khi còn 5 phút tới `due_at` / đã quá `due_at` (BR-043).                                                                                                                                                              |
| **Cờ gấp / rush flag**          | Đánh dấu món cần ưu tiên. Owner/Employee đặt và ghi lý do; giảm `due_at` 5 phút; Kitchen chỉ thấy (BR-044).                                                                                                               |
| **Hao hụt**                     | Món bị từ chối hoặc huỷ sau khi đã nhận hoặc làm. Hao hụt suy ra từ lịch sử trạng thái, không phải cột riêng (BR-103).                                                                                                    |
| **State machine**               | Tập trạng thái và chuyển tiếp hợp lệ. Món, yêu cầu, tab và phiên đều có state machine; mọi lần chuyển ghi lịch sử (BR-025).                                                                                               |
| **Optimistic lock**             | Cơ chế chống hai người cùng cập nhật một bản ghi. Dùng khi chuyển trạng thái món để chỉ một Kitchen thắng (BR-026).                                                                                                       |
| **Transaction**                 | Nhóm thao tác database phải cùng thành công hoặc cùng thất bại. Dùng khi chuyển trạng thái và kiểm tra hạn mức (BR-026, BR-085).                                                                                          |

### 3.4. Yêu cầu, thanh toán và nhật ký

Quán dùng hóa đơn để xác định số phải thu, còn báo cáo dùng số đã xác nhận thực nhận. Các thuật ngữ sau mô tả luồng đang có.

| Thuật ngữ                              | Nghĩa và ngữ cảnh trong Seatly                                                                                                                                                                                                                                            |
| -------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Service request / yêu cầu từ khách** | `CALL_STAFF` thuộc phiên; `REQUEST_BILL` thuộc tab thanh toán. Trạng thái `PENDING → ACKNOWLEDGED → DONE`, có thể `CANCELLED`; tối đa một `CALL_STAFF` mở mỗi phiên và một `REQUEST_BILL` mở mỗi tab (BR-055..BR-059, BR-125).                                            |
| **Payment / khoản thanh toán**         | Tối đa một khoản đã xác nhận cho mỗi tab thanh toán, bằng `CASH` hoặc `VIETQR`. Ghi theo số thực nhận, có thể chênh lệch với hóa đơn; một phiên có thể có nhiều khoản thu cho các tab khác nhau (`BR-067`–`BR-073`, `BR-126`).                                            |
| **VietQR**                             | Mã QR chứa thông tin chuyển khoản ngân hàng. Nhân viên kiểm tra tiền về và xác nhận thủ công (`BR-072`); khi bật SePay, webhook có thể tự xác nhận theo `BR-104`–`BR-110`.                                                                                                |
| **QR thanh toán**                      | VietQR có số tiền, nội dung chuyển khoản và phiên bản được Seatly quản lý theo tab. Khi hóa đơn của tab thay đổi hoặc tab đóng, QR cũ của tab mất hiệu lực (`D-035`, `D-047`).                                                                                            |
| **Báo đã chuyển**                      | Khách thông báo đã chuyển khoản. `transfer_reported_at` ghi lúc khách báo, chưa xác nhận quán nhận tiền.                                                                                                                                                                  |
| **Payment reference**                  | Nội dung chuyển khoản gắn với tab thanh toán, format `^SL[0-9A-F]{12}$` (14 ký tự), unique, sinh một lần khi mở tab (OQ-DB-09, `D-047`).                                                                                                                                  |
| **Đối soát / reconciliation**          | So sánh số phải thu và số thực nhận: `EXACT`, `UNDERPAID`, `OVERPAID`. Đã enforce ở service và CHECK constraint trong migration.                                                                                                                                          |
| **Underpaid / Overpaid**               | Thiếu tiền / thừa tiền so với bill. Thiếu/thừa bắt buộc `payments.reconciliation_note` non-blank; `EXACT` phải null (BR-069, D-029).                                                                                                                                      |
| **Abandoned unpaid**                   | Tab đóng vì khách bỏ về không thanh toán (`ABANDONED_UNPAID`); phiên đóng với `closeReason = ABANDONED_UNPAID` nếu mọi tab bỏ về, hoặc giữ `PAYMENT_CONFIRMED` nếu có tab khác đã trả. Bill tab vẫn ghi đủ món; báo cáo tách khoản này theo tab (BR-071, BR-123, BR-126). |
| **Voided**                             | Phiên bị huỷ có lý do (`close_note` bắt buộc), phân biệt với `ABANDONED_UNPAID` theo D-031/OQ-DB-14; enum có sẵn nhưng workflow UI huỷ phiên `VOIDED` chưa làm.                                                                                                           |
| **Audit log**                          | Nhật ký thay đổi cấu hình, tài khoản nhận tiền, tài khoản nhân viên (`MEMBERSHIP`), món, bàn, tuỳ chọn: ai, lúc nào, giá trị trước/sau (`old_values`/`new_values`) (BR-082); đã ghi cho món/tuỳ chọn/bàn ở M4 và tài khoản nhân viên ở PR #32.                            |
| **Idempotency key**                    | Khóa chống tạo trùng khi khách bấm gửi hai lần hoặc mạng retry. `order_batches(session_id, idempotency_key)` đã unique trong Prisma/migration (OQ-10, D-034).                                                                                                             |
| **VND**                                | Đồng Việt Nam. Tiền lưu kiểu `integer`, tên cột kết thúc bằng `_vnd`.                                                                                                                                                                                                     |
| **Asia/Ho_Chi_Minh**                   | Múi giờ dùng để tính ngày doanh thu và báo cáo (BR-073).                                                                                                                                                                                                                  |

### 3.5. Đối soát tự động và chốt ca

- **SePay Webhooks** (`UC-09`, đã triển khai, mặc định tắt): SePay gửi thông báo giao dịch đến `POST /webhooks/sepay` hoặc đường dẫn tương thích legacy `POST /sepay/webhook`, `POST /payments/sepay/webhook`. Khi trường `code` của SePay trống do mẫu mã cũ, Seatly có thể dùng một mã `SQ` hợp lệ duy nhất trong `content`. Seatly xác thực HMAC-SHA256 hoặc API Key (`Authorization: Apikey ...`) rồi kiểm tra giao dịch trước khi ghi thu. Phương thức thu vẫn là `VIETQR`.
- **Giao dịch ngân hàng:** một lần tiền vào hoặc ra. Cùng một giao dịch có thể được thông báo nhiều lần. Hai lần chuyển tiền thật có thể cùng nội dung và số tiền nhưng khác mã giao dịch.
- **Phiên bản hóa đơn và phiên bản QR:** `billVersion` giúp phát hiện thay đổi trạng thái món khi nhân viên thu thủ công. `bill_fingerprint` chỉ tính nội dung tiền của món để đối soát tự động, không đổi khi `READY → SERVED`. Mỗi lần cấp QR mới có mã `SQ` riêng; `PaymentQr.version` phân biệt các lần cấp trong tab.
- **Chờ giao đủ món** (`WAITING_SERVICE`): tiền đã khớp nhưng còn món chưa giao của một tab. Tab vẫn mở, tạm khóa gọi thêm riêng tab đó và chưa cộng doanh thu; các tab khác vẫn hoạt động. Khi món cuối của tab được giao, hệ thống tự kiểm tra lại rồi ghi thu và đóng tab nếu vẫn khớp; đóng phiên nếu là tab cuối (`BR-110`, `BR-111`, `BR-124`).
- **Tab thanh toán** (`bill_tabs`): nhóm khách dùng chung một hóa đơn trong phiên bàn; mỗi tab có nhãn riêng, QR, mã chuyển khoản và tối đa một khoản thu. Nhiều tab có thể cùng mở trong một phiên; phiên chỉ đóng khi mọi tab đóng (`D-047`).
- **Chờ chủ quán đối soát** (`REVIEW`): giao dịch bất thường, ví dụ hai lần chuyển thật cho một hóa đơn của tab. Chỉ `Owner` được giải quyết và phải ghi lý do. Nhân viên thấy cảnh báo ở bàn/nhóm liên quan (`BR-112`). Nếu dùng API Key, `Authorization` dạng `Apikey ...` tương thích SePay; nếu dùng HMAC, kiểm tra `X-SePay-Signature` và `X-SePay-Timestamp`.
- **Sổ giao dịch đối soát** (`/manage/payment-reviews`, `Owner`): tổng hợp theo khoảng ngày và lịch sử hợp nhất khoản thu, giao dịch ngân hàng chưa ghi thu và QR thanh toán; hiển thị bàn/nhãn tab và hỗ trợ tìm theo nhãn nhóm (`D-043`, `D-047`); trạng thái QR `PENDING`/`INVALIDATED` theo `invalidated_at`, chưa có TTL tự động.
- **Chốt ca thu ngân** (đã triển khai, `D-044`, `D-045`): một ca chung cho cả quán tại một thời điểm; so sánh tiền mặt dự kiến với tiền kiểm đếm khi kết thúc ca và lưu snapshot. Tách tiền chuyển khoản khỏi tiền trong két. Giao dịch SePay đang chờ (`WAITING_SERVICE`/`REVIEW`) nhận trong ca hiện tại chưa nằm trong doanh thu ca; khi được xác nhận thanh toán, khoản thu tính vào ca đang mở tại thời điểm xác nhận. Ca mở qua ngày hoặc từ 16 giờ được cảnh báo quá hạn nhưng không tự đóng; ca lịch sử kéo qua ngày có breakdown doanh thu theo ngày. Phân biệt với báo cáo doanh thu theo ngày và ca làm việc của bếp.

## 4. Thuật ngữ kỹ thuật

Các thuật ngữ schema, database, sơ đồ, realtime, stack và Git nằm trong [glossary-engineering.md](glossary-engineering.md). Tài liệu đó chia thành bốn nhóm: schema/database, sơ đồ, realtime/API/stack và Git/quy trình.

## 5. Mã tham chiếu và cách đọc tài liệu

| Mã / khái niệm   | Nghĩa                                                                                                                                                                                                                                                                                                                                                                                     |
| ---------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **`D-*`**        | Quyết định nghiệp vụ đã được chấp nhận, ví dụ `D-012`. Nhật ký chỉ thêm; không sửa quyết định cũ.                                                                                                                                                                                                                                                                                         |
| **`BR-*`**       | Quy tắc nghiệp vụ kiểm chứng được, ví dụ `BR-040`. Dùng cố định trong code, test và báo cáo.                                                                                                                                                                                                                                                                                              |
| **`UC-*`**       | Use case lõi, ví dụ `UC-01`.                                                                                                                                                                                                                                                                                                                                                              |
| **`OQ-*`**       | Mã câu hỏi nghiệp vụ. `OQ-17`–`OQ-19` và `OQ-21` đã giải quyết; `OQ-18` đã kiểm chứng ở local và staging bằng giao dịch thật; production đã xác nhận webhook. `OQ-16` được ghi nhận giảng viên duyệt dự án ngày 21/12/2026 (theo trao đổi, chưa có biên bản trong repo); `OQ-15` đã chốt ngày 26/12/2026 là giả định mô hình quán tham chiếu, không tuyên bố khảo sát thực địa (`D-046`). |
| **`OQ-DB-*`**    | Câu hỏi mở ở tầng schema, ví dụ `OQ-DB-14`.                                                                                                                                                                                                                                                                                                                                               |
| **Brief rev2**   | Báo cáo thiết kế schema của `data-architect` ngày 2026-12-02. Là input thiết kế, không phải file trong repo.                                                                                                                                                                                                                                                                              |
| **1A / 2A / 3A** | Nhãn phương án đã chốt: 1A tuỳ chọn phẳng, 2A phiên dùng chung, 3A cô lập tenant bằng service và integration test.                                                                                                                                                                                                                                                                        |
| **A/B/C, A1/A2** | Nhãn phương án được cân nhắc trong nhật ký quyết định, không phải trạng thái hệ thống. Ví dụ "Hồ sơ B" là hồ sơ quán mục tiêu, "Phiên A1" là phương án phiên một bàn.                                                                                                                                                                                                                     |

### 5.1. Cách phân loại tuyên bố

| Mức                   | Nghĩa                                                                              |
| --------------------- | ---------------------------------------------------------------------------------- |
| **Authoritative**     | Một quyết định, hợp đồng hoặc quy trình đã được chấp nhận nói điều gì phải xảy ra. |
| **Observed**          | Code, cấu hình, test hoặc runtime cho thấy hành vi hiện tại.                       |
| **Derived**           | Hệ quả trực tiếp từ implementation đã kiểm chứng.                                  |
| **Decision required** | Chưa có nguồn có thẩm quyền; cần hỏi câu nhỏ nhất.                                 |
| **Unknown**           | Repository không xác lập được câu trả lời.                                         |

Mức ưu tiên `M`/`P`/`S`/`F` trong [danh mục tính năng](../product/reference-feature-catalog.md) độc lập với trạng thái triển khai. SePay đã có trong mã nguồn nhưng mặc định tắt; chốt ca thu ngân đã triển khai theo `D-044` và `D-045`.

## 6. Viết tắt

| Viết tắt | Viết đầy đủ                              | Ghi chú                                       |
| -------- | ---------------------------------------- | --------------------------------------------- |
| API      | Application Programming Interface        | Giao diện lập trình                           |
| BR       | Business Rule                            | Mã quy tắc nghiệp vụ                          |
| CI       | Continuous Integration                   | Kiểm tra tự động khi có thay đổi              |
| DBML     | Database Markup Language                 | Ngôn ngữ mô tả schema của dbdiagram.io        |
| EDD      | Estimated Due Date (cách gọi thường gặp) | Trong Seatly: hạn chót nội bộ của bếp         |
| ERD      | Entity Relationship Diagram              | Sơ đồ bảng và quan hệ                         |
| ERP      | Enterprise Resource Planning             | Hệ thống quản trị doanh nghiệp, ngoài phạm vi |
| ETA      | Estimated Time of Arrival                | Trong Seatly: khoảng thời gian khách thấy     |
| FK       | Foreign Key                              | Khóa ngoại                                    |
| i18n     | Internationalization                     | Hỗ trợ đa ngôn ngữ                            |
| OQ       | Open Question                            | Câu hỏi còn mở                                |
| ORM      | Object-Relational Mapping                | Lớp ánh xạ bảng sang object                   |
| p95      | 95th percentile                          | Bách phân vị 95                               |
| PII      | Personally Identifiable Information      | Thông tin cá nhân                             |
| PK       | Primary Key                              | Khóa chính                                    |
| POS      | Point of Sale                            | Hệ thống bán hàng, ngoài phạm vi              |
| PR       | Pull Request                             | Yêu cầu gộp thay đổi                          |
| QR       | Quick Response                           | Mã QR                                         |
| REST     | Representational State Transfer          | Kiểu API HTTP                                 |
| TTL      | Time To Live                             | Thời gian sống của token                      |
| UC       | Use Case                                 | Mã use case                                   |
| UI       | User Interface                           | Giao diện người dùng                          |
| UML      | Unified Modeling Language                | Ngôn ngữ mô hình hóa                          |
| UUID     | Universally Unique Identifier            | Khóa chính 128-bit                            |
| UX       | User Experience                          | Trải nghiệm người dùng                        |
| VND      | Vietnamese Dong                          | Đồng Việt Nam                                 |
| WIP      | Work In Progress                         | Đang làm, chưa hoàn thiện                     |

## 7. Nguồn và giới hạn

Nội dung được tổng hợp từ:

- [Bối cảnh và phạm vi nghiệp vụ](../domain/context-seatly-business.md)
- [Nhật ký quyết định](../domain/decisions-business-log.md)
- [Quy tắc nghiệp vụ](../domain/rules-business-rules.md)
- [Use case lõi](../domain/use-cases-core-flows.md)
- [Ràng buộc dữ liệu](../domain/data-constraints.md)
- [Câu hỏi mở nghiệp vụ](../domain/open-questions-business.md)
- [Tổng quan schema](../architecture/database/schema-overview.md)
- [Câu hỏi mở schema](../architecture/database/schema-open-questions.md)
- [PlantUML toolchain](../../shared/plantuml-toolchain.md)
- [Handoff 2026-12-02](../../archive/handoffs/handoff-20261202-0532-tai-cau-truc-du-an-seatly.md)

Giới hạn:

- Các định nghĩa cho nghiệp vụ dự kiến như ETA, cờ gấp hoặc nhập món hộ chỉ mô tả thiết kế. Luồng SePay đã có mã nguồn, kiểm thử webhook ký mô phỏng và bằng chứng giao dịch chuyển khoản thật ở local/staging (5.000 đ, tự ghi thu và đóng phiên); production đã xác nhận webhook và xử lý ngoại lệ `REVIEW`, chưa có giao dịch thật khớp phiên nào trên production. Đối chiếu mã nguồn và kiểm thử khi xác định hành vi hiện tại.
- Các mục **Đề xuất** hoặc **Mở** không phải quyết định đã chốt; xem `OQ-*` và `OQ-DB-*`.
- Khi glossary khác `D-*`, `BR-*`, `data-constraints` hoặc schema đã materialize, nguồn có thẩm quyền thắng.
- Nếu gặp thuật ngữ chưa có trong đây, bổ sung vào đúng nhóm thay vì tự đoán nghĩa.
