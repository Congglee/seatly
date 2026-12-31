---
title: Danh mục tính năng Seatly cho một quán ăn
type: knowledge
status: active
updated: 2027-01-01
last_verified: 2026-12-27
---

# Danh mục tính năng Seatly cho một quán ăn

> Một nhóm khách có thể gọi nhiều đợt bằng nhiều điện thoại. Bếp xử lý từng món, nhân viên phục vụ theo bàn; một bàn có thể có nhiều nhóm khách dùng chung phiên phục vụ, mỗi nhóm dùng một tab thanh toán riêng (`D-047`). Đối soát chuyển khoản qua SePay đã có trong mã nguồn, mặc định tắt; đã deploy và kiểm chứng bằng giao dịch thật ở local/staging, production đã xác nhận webhook và xử lý ngoại lệ.

## 1. Cách đọc

[Lộ trình](roadmap-implementation.md) mô tả thứ tự thực hiện và tiêu chí nghiệm thu. Tài liệu này xác định phạm vi từng nghiệp vụ. [Danh sách màn hình](reference-frontend-pages.md) cho biết người dùng thực hiện nghiệp vụ ở đâu và phần nào còn là hướng dẫn cục bộ.

Mức ưu tiên áp dụng cho phạm vi một quán từ ngày 21/12/2026:

- `M` — Cốt lõi của sản phẩm đích. Tách rõ phần đang có và phần còn thiếu; mức này không phải điều kiện nghiệm thu.
- `P` — Ưu tiên sau luồng chính. Chỉ đưa vào bản trình diễn khi đã kiểm tra được kết quả.
- `S` — Đề xuất mở rộng, cần cân nhắc nhu cầu của quán và thời gian còn lại.
- `F` — Ngoài phạm vi dự án hiện tại. Cần quyết định mới nếu muốn đưa vào.

**Đã có** nghĩa là đã tìm thấy phần xử lý trong mã nguồn hoặc hồ sơ kiểm chứng tương ứng. **Một phần** nêu rõ giới hạn. **Mục tiêu** và **đề xuất** chưa phải chức năng đã bàn giao. M0–M5 là các mốc lịch sử; không dùng số mốc để suy ra mức ưu tiên.

Các mã `D-*`, `BR-*` và `UC-*` dẫn về [quyết định](../domain/decisions-business-log.md), [quy tắc](../domain/rules-business-rules.md) và [luồng nghiệp vụ](../domain/use-cases-core-flows.md). Đọc `D-036`–`D-041` khi đối chiếu phạm vi cũ với mục tiêu hiện tại.

## 2. Chuẩn bị quán và phân quyền

### Tài khoản và quyền truy cập

- `M` · **Đã có (M1).** `Owner`, `Employee`, `Kitchen` đăng nhập bằng email và mật khẩu, làm mới phiên và đăng xuất. Backend lấy quán và quyền từ tư cách thành viên (`Membership`). Giữ kiểm tra chéo quán và giới hạn truy cập theo vai trò cả khi chỉ vận hành một quán.
- `M` · **Đã có.** `Guest` không cần tài khoản. QR bàn cho phép tham gia phiên của bàn đó; khách không có quyền thu tiền, sửa thực đơn hay xem báo cáo.
- `M` · **Đã có (M1).** `LoginRateLimitGuard` áp dụng `BR-100` theo cặp email đã chuẩn hóa và IP. `apps/api/test/auth.e2e-spec.ts` kiểm tra lần thứ sáu trong một phút trả HTTP 429.
- `M` · **Đã có.** Chủ quán quản lý tài khoản nhân viên tại `/manage/accounts`: tạo tài khoản `Employee`/`Kitchen`, sửa tên/email/vai trò, đặt lại mật khẩu, đặt/xóa ảnh đại diện, ngưng hoặc kích hoạt lại; áp dụng hạn mức `maxStaff`, bảo vệ tài khoản đang đăng nhập, ràng buộc một `Owner` hoạt động mỗi quán, ghi audit `MEMBERSHIP` và thu hồi refresh token khi cần. `Owner`/`Employee` tự cập nhật tên hiển thị và ảnh đại diện qua `PATCH /auth/me`. Đổi mật khẩu tự phục vụ trên trang cài đặt chỉ còn là hướng dẫn; dùng đặt lại mật khẩu ở `/manage/accounts`.
- `F` · Đăng ký quán công khai, quản trị viên nền tảng, quản lý nhiều chi nhánh, thuê bao và ví nội bộ. Chưa đưa đăng nhập ngoài, xác thực hai bước hoặc khôi phục mật khẩu vào luồng chính. Hạ tầng gửi thư Resend và mẫu `OtpEmail` đã có riêng.

### Thực đơn và bàn

- `M` · **Đã có (M2).** Quản lý danh mục, món, giá VND, thời gian chế biến, mô tả và ảnh. Tùy chọn phẳng cho phép chọn nhiều, không thay đổi giá (`D-014`, `D-023`, `D-026`). Có thể nhập URL hoặc tải ảnh JPG/PNG/WEBP tối đa 4 MB qua UploadThing khi đã cấu hình.
- `M` · **Đã có.** Khách thấy món `ACTIVE`, thấy nhưng không đặt được món `SOLD_OUT`, không thấy món `HIDDEN`. Phân biệt hết tạm thời với ẩn món; chỉ chủ quán được ẩn món hoặc ngưng bàn. Giữ lịch sử, không xóa cứng món và bàn (`D-011`, `D-027`).
- `M` · **Đã có.** Quản lý bàn, sức chứa, `ACTIVE`/`INACTIVE`, xem trước và in QR tĩnh. Trạng thái đang có khách phụ thuộc phiên mở, độc lập với trạng thái cho phép sử dụng bàn.
- `P` · **Một phần.** Đã có tìm kiếm và lọc trên giao diện. Sắp xếp danh mục, cấu hình bật/tắt danh mục và dọn ảnh cũ là các việc riêng.
- `F` · QR bàn luân phiên, tùy chọn theo nhóm có phụ thu, kho, công thức và giá vốn. QR tĩnh vẫn có rủi ro khi đường dẫn bị chia sẻ (`OQ-02`).

## 3. Phục vụ tại bàn

### Mở phiên và gọi món

- `M` · **Đã có (M2, cập nhật `D-047`).** Quét QR mở phiên + tab đầu tiên khi bàn trống; khi bàn đang mở, khách thấy các tab hiện có (chỉ nhãn) và tự chọn tham gia hoặc tạo tab mới, không tự ghép. Mỗi bàn có tối đa một phiên mở; mỗi thiết bị gắn một tab. Nhân viên tạo/đổi tên tab, đặt tên phiên; cảnh báo phiên dài mặc định 90 phút (`BR-001`–`BR-008`, `BR-118`–`BR-120`).
- `M` · **Đã có (M3, cập nhật `D-047`).** Mỗi lần gửi tạo một `OrderBatch` theo phiên gồm các `OrderItem`, mỗi món thuộc đúng một tab. Lưu tên, giá, tùy chọn và ghi chú khi đặt. Khách chỉ thấy/hủy món `PENDING` của tab mình; gửi lại cùng khóa trả đợt cũ (`D-034`). Bếp nhận món kèm nhãn `Bàn · Nhóm`.
- `M` · **Đã có chuyển món giữa tab và chuyển bàn.** `Owner`/`Employee` chuyển món hoặc cả đợt giữa hai tab `OPEN` cùng phiên, lưu `order_item_tab_moves`, vô hiệu QR và chuyển giao dịch chờ của hai tab sang đối soát (`POST /tabs/:tabId/items/move`). Chuyển bàn qua `PATCH /sessions/:id/table` giữ toàn bộ tab, món, lịch sử và QR. Chưa hỗ trợ chuyển một tab sang bàn trống khác (`BR-121`, `BR-122`, `BR-126`).
- `P` · **Chưa hoàn thiện.** Nhân viên tạo đơn hộ và lưu người tạo (`UC-08`). Mở phiên hộ chưa bao gồm gọi món hộ.

### Bếp, giao món và yêu cầu hỗ trợ

- `M` · **Đã có (M3).** Theo dõi từng món qua `PENDING → ACCEPTED → PREPARING → READY → SERVED`. Hai người cùng nhận một món chỉ có một lần chuyển trạng thái hợp lệ. Khách chỉ hủy khi `PENDING`; bếp từ chối khi `PENDING` hoặc `ACCEPTED`. Ghi lịch sử và lý do khi nhân viên hủy hoặc bếp từ chối (`BR-023`–`BR-027`).
- `M` · **Đã có.** Xếp hàng đợi theo `dueAt`, sau đó theo thời điểm tạo. Hạn dự kiến bằng lúc gửi cộng thời gian chế biến và thời gian đệm, mặc định 5 phút. Bếp thấy món đang làm và vừa hoàn thành. Nhân viên xác nhận đã giao riêng; `READY` vẫn chưa phải `SERVED`.
- `M` · **Đã có (M4, cập nhật `D-047`).** Khách gọi nhân viên (`CALL_STAFF`, theo phiên) hoặc yêu cầu tính tiền cho tab (`REQUEST_BILL`, theo tab). Mỗi phiên tối đa một `CALL_STAFF` mở; mỗi tab tối đa một `REQUEST_BILL` mở. Nhân viên nhận và hoàn thành; khách hủy được khi còn `PENDING`. Yêu cầu tính tiền không chứng minh khách đã trả (`BR-125`).
- `M` · **Đã có (M3–M5, cập nhật `D-047`).** Socket.IO phát sự kiện theo quán, vai trò, phiên và tab; sự kiện đơn/QR/settlement/`bill_tab.closed`/`payment.confirmed` chỉ tới tab liên quan, còn sự kiện phiên như `session.closed` phát khi tab cuối đóng. Khi nối lại, tải dữ liệu mới qua API. `Kitchen` không nhận thông tin thanh toán hoặc doanh thu.
- `M` · **Đã có điều phối bếp nâng cao.** Gom hiển thị món giống nhau theo món, tùy chọn và ghi chú kèm số phần theo bàn; banner cảnh báo quán đông khi từ 20 phần chưa xong hoặc món chờ quá 15 phút (UI hiện dùng hằng số mặc định, chưa đọc cấu hình động); thẻ hiệu suất bếp hôm nay gọi `GET /kitchen/stats` (số lượt xong, tỷ lệ đúng hạn theo `dueAt`, thời gian chế biến trung bình từ `PREPARING` đến `READY`). Vẫn giữ danh sách hàng đợi từng món và thứ tự `dueAt`. Cờ gấp và cấu hình ngưỡng nâng cao chưa triển khai.

## 4. Thanh toán và đóng phiên

### `M` · Đã có (M4)

1. `Owner` hoặc `Employee` lập hóa đơn của một tab từ các món chưa bị hủy hoặc từ chối. Cảnh báo món chưa giao; nhân viên xử lý từng món trước khi xác nhận. Kiểm tra `billVersion` để phát hiện hóa đơn tab đã thay đổi.
2. Với `CASH`, nhân viên nhập số thực nhận. Với `VIETQR`, quán tạo QR đúng số tiền và `transfer_code` (`SQ`) của phiên bản QR (chỉ QR legacy fallback `payment_reference` `SL` của tab). Khách có thể báo đã chuyển; nhân viên kiểm tra tiền về rồi xác nhận. `Kitchen` bị chặn (`BR-065`–`BR-072`).
3. `EXACT` không kèm lý do. `UNDERPAID` và `OVERPAID` đều phải có lý do (`D-029`). Khi xác nhận, ghi một khoản thanh toán cho tab, vô hiệu QR, đóng tab và hủy `REQUEST_BILL` còn mở của tab; chặn đặt thêm vào tab. Tab trả xong không đóng bàn nếu tab khác còn mở; tab cuối đóng thì phiên đóng, hủy yêu cầu còn lại và trả bàn. Món không có trạng thái `PAID` (`BR-070`, `BR-123`).
4. Hóa đơn tab thay đổi làm QR cũ của tab mất hiệu lực. Nếu khách đã báo chuyển, giữ thông tin để đối chiếu trước khi cấp QR khác hoặc đổi tài khoản nhận tiền (`D-035`). Khi khách bỏ về, `ABANDONED_UNPAID` đóng tab mà không tạo khoản thu; báo cáo tổng hợp theo tab (`BR-126`).

### `M` · SePay — đã triển khai, mặc định tắt

SePay gửi thông báo giao dịch chuyển khoản cho máy chủ qua `POST /webhooks/sepay` hoặc các đường dẫn tương thích legacy `POST /sepay/webhook`, `POST /payments/sepay/webhook`. Tiền đi vào tài khoản ngân hàng của quán; QR thanh toán dùng payload VietQR EMV thật và mã `SQ` riêng cho từng phiên bản QR của tab. Hỗ trợ xác thực HMAC-SHA256 hoặc API Key (`Authorization: Apikey ...`). Giữ tiền mặt và xác nhận thủ công theo `UC-04`. `UC-09` và `BR-104`–`BR-112` quy định điều kiện tự động, khóa gọi thêm và quyền xử lý ngoại lệ; `D-047`/`BR-124` áp dụng theo tab: sớm khớp chỉ khóa tab đó, giao món cuối của tab kích hoạt đối soát lại, tab cuối đóng thì phiên đóng. Trang `/manage/payment-reviews` dành cho `Owner`. [OQ-18](../domain/open-questions-business.md#đối-soát-qua-sepay) ghi kết quả kiểm chứng bằng giao dịch chuyển khoản thật ở local/staging và xác nhận webhook trên production. Giao diện khách hiển thị trạng thái thanh toán thành công sau khi tab tự đóng.

Sơ đồ mô tả khi nào một thông báo được phép dẫn tới đóng tab (và đóng phiên nếu là tab cuối) trong luồng đã triển khai.

```mermaid
flowchart TD
  A["Nhận thông báo"] --> B{"Nguồn gửi hợp lệ?"}
  B -->|Không| C["Từ chối, giữ nguyên dữ liệu"]
  B -->|Có| D{"Đã xử lý giao dịch này?"}
  D -->|Có| E["Không ghi thu lần nữa"]
  D -->|Chưa| F{"Tiền vào khớp QR của tab và hóa đơn tab đang mở?"}
  F -->|Không| G["Chỉ chủ quán xử lý ngoại lệ"]
  F -->|Có| H{"Đã giao đủ món tính tiền của tab?"}
  H -->|Chưa| J["Giữ tab mở, tạm khóa gọi thêm riêng tab đó"]
  J -->|Giao món cuối của tab| K{"Kiểm tra lại còn khớp?"}
  J -->|Hóa đơn của tab đổi| G
  K -->|Không| G
  K -->|Có| I
  H -->|Rồi| I["Ghi thu một lần cho tab, đóng tab (đóng phiên nếu tab cuối)"]
```

- **Điều kiện tự động:** đúng tài khoản nhận, đúng mã và phiên bản QR còn hiệu lực của tab, đúng hóa đơn của tab, đúng số tiền, tab và phiên còn mở và mọi món tính tiền của tab đều `SERVED`. Kiểm tra lại ngay khi ghi thu để tránh xung đột với thu tiền mặt hoặc gọi thêm món.
- **Tiền khớp nhưng còn món chưa giao:** lưu giao dịch, giữ tab mở, tạm khóa đợt gọi mới riêng tab đó và báo nhân viên; các tab khác trong cùng bàn vẫn gọi món bình thường. Khách vẫn theo dõi món và gọi nhân viên. Khi nhân viên đánh dấu món cuối của tab `SERVED`, Seatly tự kiểm tra lại và hoàn tất tab nếu vẫn khớp; phiên chỉ đóng khi tab cuối đóng. Khách báo đã chuyển chưa đủ để khóa gọi thêm.
- **Ngoại lệ:** chỉ `Owner` của quán được tra cứu và giải quyết giao dịch đến muộn, thiếu/thừa, không xác định được tab/phiên hoặc hai giao dịch thật cho cùng hóa đơn của tab. Lưu người xử lý, thời điểm, kết quả và lý do. `Employee` thấy cảnh báo tại bàn/nhóm để tránh thu thêm. Không mở lại tab hoặc phiên đã đóng.
- **Bằng chứng cần có:** mã giao dịch duy nhất, liên kết với QR khi xác định được, kết quả khớp hoặc lý do cần kiểm tra, nguồn xác nhận và thời điểm. Khách và nhân viên nhận trạng thái mới sau khi ghi thành công.

`S` · Hủy phiên `VOIDED` cần chốt quy tắc riêng; mã nhóm và chuyển một tab sang bàn trống khác để đợt sau. `F` · Hoàn tiền, tranh chấp, công nợ, gộp bàn, chia một món cho nhiều người, tài khoản khách, tự đóng vì hết giờ và tích hợp thêm cổng thanh toán.

## 5. Doanh thu và kiểm soát vận hành

- `M` · **Đã có (M4, cập nhật `D-047`).** Chỉ `Owner` xem doanh thu theo số thực nhận tại thời điểm xác nhận, ngày theo `Asia/Ho_Chi_Minh`. Có số phiên đóng/đang mở, lượt thanh toán (theo tab), món chờ bếp, món bán chạy; các nhóm khớp, thiếu, thừa theo lượt thanh toán và bỏ về theo tab (`BR-073`, `BR-080`, `BR-126`). Giao dịch đang chờ đối soát chưa phải khoản thu đã xác nhận.
- `M` · **Đã có.** Chủ quán cấu hình tài khoản nhận tiền, xem lịch sử thay đổi món, tùy chọn và bàn, xử lý ngoại lệ thanh toán tại `/manage/payment-reviews` và quản lý tài khoản nhân viên tại `/manage/accounts`. Giữ hạn mức kỹ thuật hiện có: 30 bàn, 60 món, 8 nhân viên; đã kiểm soát bàn, món và tài khoản nhân viên. Các ngưỡng này không đại diện cho gói thuê bao.
- `M` · **Đối soát giao dịch (`Owner`).** Trang `/manage/payment-reviews` hiển thị tổng hợp theo khoảng ngày (phải thu, thực nhận, chênh lệch, khớp/thiếu/thừa, phương thức, nguồn xác nhận, khoản đang chờ) và sổ giao dịch hợp nhất gồm khoản thu đã xác nhận, giao dịch ngân hàng chưa ghi thu và QR thanh toán. Mỗi khoản/dòng hiển thị thêm bàn và nhãn tab nếu xác định được. Có lọc theo khoảng ngày/loại/trạng thái, tìm kiếm theo mã QR/hóa đơn, bàn, nhãn tab, khách, mã giao dịch ngân hàng và phân trang cursor. Trạng thái QR dùng `PENDING`/`INVALIDATED` theo `invalidated_at`, chưa có TTL tự động. API `/reconciliation/summary` và `/reconciliation/ledger` chỉ `Owner`; cập nhật realtime.
- `M` · **Đã có chốt ca thu ngân (`D-044`, `D-045`).** Một ca chung cho cả quán tại một thời điểm; `Owner`/`Employee` mở ca, người mở hoặc `Owner` chốt ca. Doanh thu ca lấy từ các `Payment` đã xác nhận trong khoảng `[openedAt, closedAt]` theo `confirmedAt`: tiền mặt, chuyển khoản, tổng doanh thu, tiền mặt dự kiến, tiền kiểm đếm và chênh lệch bắt buộc có lý do. Giao dịch SePay `WAITING_SERVICE`/`REVIEW` nhận trong ca được hiển thị riêng và cảnh báo khi chốt ca; chưa tính vào doanh thu cho tới khi được xác nhận, sau đó thuộc ca đang mở tại thời điểm xác nhận. Ca đã mở qua ngày hoặc từ 16 giờ có cảnh báo quá hạn nhưng không bị tự đóng; lịch sử ca kéo qua ngày có breakdown doanh thu theo ngày. Trang `/manage/cashier-shifts`, API `/cashier-shifts`, cập nhật realtime theo sự kiện thanh toán.
- `S` · **Đề xuất.** Cấu hình ngưỡng vận hành, báo cáo theo giờ, thời gian phản hồi yêu cầu và mở rộng lịch sử thay đổi. Chưa có thu/chi tiền mặt giữa ca hoặc báo cáo chênh lệch giữa các ca không có ca mở.
- `F` · Đặt bàn, giao hàng, khuyến mại, tích điểm, kế toán, quản trị nhân sự, máy in, tích hợp POS và dự báo nâng cao.

## 6. Nền tảng, chất lượng và bàn giao

- `M` · **Đã có.** Monorepo pnpm/Turborepo, NestJS, Next.js, PostgreSQL/Prisma, hợp đồng Zod dùng chung trong `@seatly/shared`. Giữ xác thực (gồm refresh singleflight/Web Lock cho staff), phân quyền, kiểm tra dữ liệu, nhật ký lỗi và kiểm thử cách ly quán. Giao diện đã qua đợt làm mới UI/UX (Phosphor Icons, trang đăng nhập có ảnh minh họa), đã gỡ mock UI/placeholder cũ, bổ sung avatar upload, ảnh món trong seed và loading UX. Xem [tổng quan dữ liệu](../architecture/database/schema-overview.md) và [xác thực](../architecture/architecture-authentication.md).
- `M` · **Đã có.** Giao diện tiếng Việt theo vai trò, xử lý tải, lỗi và mất kết nối. Đã có kiểm thử xuyên suốt bằng tiền mặt, kiểm thử SePay bằng webhook ký mô phỏng, kiểm chứng SePay ở local/staging bằng giao dịch thật, trang đối soát, chốt ca, công cụ đặt lại dữ liệu mẫu, bộ ảnh chụp trong `.zen/shared/assets/screenshots/` và lệnh chạy local `pnpm local:setup` / `pnpm local:start`. Đã deploy/migrate staging/production cho các đợt trước `D-047`; riêng thay đổi multi-tab mới merge vào `dev` (PR #41) và áp dụng migration trên Neon `seatly_db`, chưa có ghi nhận deploy staging/production. Đóng M5 ghi nhận `OQ-15` là giả định mô hình tham chiếu và giữ repo public hiện trạng (`D-046`). Xem [tình trạng kiểm thử](roadmap-implementation.md#5-m5--kiểm-tra-và-bàn-giao-bản-trình-diễn).
- `P` · **Một phần.** Đã đo API tuần tự và có ảnh minh họa giao diện; chưa đo tải đồng thời. `BR-098` là mục tiêu hiệu năng, chưa có kết quả chịu tải tương ứng.
- `S` · Công khai kho mã đang giữ nguyên trạng thái repo public hiện có; không tạo release/tag mới. `F` · Cam kết hiệu năng môi trường thật, đa ngôn ngữ và chính sách lưu trữ dài hạn cần quyết định riêng trước khi vận hành thực tế.
