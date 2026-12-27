---
title: Bối cảnh và phạm vi nghiệp vụ Seatly
type: knowledge
status: active
updated: 2026-12-27
last_verified: 2026-12-27
---

# Bối cảnh và phạm vi nghiệp vụ Seatly

> Seatly hỗ trợ một quán ăn gia đình tại một địa điểm. Khách gọi món bằng QR tại bàn, bếp nhận từng món, nhân viên theo dõi việc giao món và thu tiền. Chủ quán kiểm tra doanh thu thực nhận sau mỗi lượt phục vụ.

## Bài toán của quán

Trong giờ đông khách, một bàn có thể gọi thêm nhiều lần khi bếp vẫn đang làm các món trước. Người ghi đơn, người làm bếp và người mang món ra bàn cần biết món nào đã nhận, món nào đã xong và món nào khách thực sự đã nhận. Khi tính tiền, quán cần tổng hợp đúng các đợt gọi, loại món đã hủy hoặc bị từ chối và kiểm tra số tiền đã nhận.

Ví dụ, hai người cùng bàn lần lượt gọi cơm và đồ uống từ hai điện thoại. Bếp báo đồ uống đã xong, nhân viên mang ra trước khi cơm chín. Nếu khách chuyển khoản lúc này, bàn vẫn còn món cần giao. Đó là lý do phải phân biệt bếp làm xong (`READY`), nhân viên giao xong (`SERVED`) và quán xác nhận đã thu tiền.

Đơn vị vận hành là **phiên phục vụ tại bàn**; mỗi bàn có tối đa một phiên mở. Mỗi phiên có một hoặc nhiều **tab thanh toán** theo nhóm khách (`D-047`). Nhiều thiết bị có thể tham gia cùng tab; mỗi lần gửi tạo một đợt gọi món và món thuộc đúng một tab. Mỗi tab dùng chung một hóa đơn, QR và khoản thu riêng; phiên chỉ đóng khi mọi tab đóng. Khi tab/phiên đã đóng, yêu cầu đặt thêm bị từ chối.

## Quán áp dụng và giả định

- **Phạm vi đã chọn:** một chủ quán, một địa điểm, một thực đơn và một tài khoản nhận chuyển khoản tại một thời điểm. Chủ quán có thể trực tiếp đứng bếp hoặc phục vụ.
- **Hồ sơ tham chiếu B (`D-001`):** quán ăn gia đình hoặc cơm văn phòng, 15–30 bàn, 3–6 nhân viên phục vụ, 1–2 người làm bếp. Mỗi lượt khách dự kiến kéo dài 30–60 phút, thường dùng chung món.
- **Đã chốt phạm vi (ngày 26/12/2026):** dùng hồ sơ tham chiếu B làm giả định thiết kế và mô hình trình diễn (`D-046`, `OQ-15`); không tuyên bố đã khảo sát hoặc xác nhận quán thực tế. Tên quán cụ thể, khu vực thực địa và số liệu khảo sát vẫn chưa được xác minh. Quán B có 10 bàn trong bộ dữ liệu mẫu chỉ dùng để trình diễn.
- **Ghi nhận ngày 21/12/2026:** theo trao đổi của người phụ trách dự án, giảng viên đã duyệt dự án để mang đi phản biện/bảo vệ và tên đề tài được điều chỉnh thành “Xây dựng hệ thống quản lý quán ăn”. Repo chưa lưu biên bản xác nhận chính thức.

## Ai sử dụng Seatly?

- **Khách (`Guest`)** quét QR mà không cần tài khoản, chọn/tạo tab thanh toán của nhóm mình, xem thực đơn, gọi thêm, theo dõi/hủy món `PENDING` của tab mình, yêu cầu hỗ trợ và tính tiền. Khách báo đã chuyển khoản không làm phát sinh doanh thu.
- **Bếp (`Kitchen`)** theo dõi hàng đợi, tiếp nhận hoặc từ chối món theo trạng thái, cập nhật tiến độ và báo xong. Bếp không thu tiền hoặc xem doanh thu.
- **Nhân viên phục vụ (`Employee`)** quản lý bàn và phiên, giao món, xử lý yêu cầu, thu tiền và đối chiếu chuyển khoản. Có thể cập nhật món và bàn trong phạm vi được phép.
- **Chủ quán (`Owner`)** thực hiện được các thao tác vận hành, quản lý thực đơn, bàn và tài khoản nhân viên, cấu hình nhận tiền, xem hạn mức, lịch sử thay đổi, báo cáo và đối soát giao dịch. Bản trình diễn vẫn dùng tài khoản seed sẵn; quản lý tài khoản nhân viên đã có API/UI thật.

## Phạm vi theo mức độ hoàn thiện

### Đang có trong mã nguồn

- Quản lý danh mục, món, giá, tùy chọn không đổi giá, trạng thái bán, bàn và QR tĩnh. Món và bàn được ẩn hoặc ngưng để giữ lịch sử.
- Mở phiên/tham gia hoặc tạo tab thanh toán, gọi món nhiều đợt, lưu thông tin món tại thời điểm đặt, xử lý từng món ở bếp, giao món và gọi nhân viên; nhân viên chuyển món/cả đợt giữa hai tab mở khi đặt nhầm. Khi kết nối lại, ứng dụng tải trạng thái từ API.
- Thu tiền mặt hoặc xác nhận chuyển khoản VietQR **thủ công** theo từng tab. `Owner` hoặc `Employee` kiểm tra hóa đơn tab, ghi số thực nhận, giải thích chênh lệch và đóng tab; tab cuối đóng thì phiên đóng và trả bàn. Tab khách bỏ về được tách khỏi doanh thu và báo cáo theo tab.
- Quản lý tài khoản nhân viên, phân quyền, ảnh đại diện và hồ sơ cá nhân; chuyển bàn; điều phối bếp nâng cao (gom món, cảnh báo quán đông, hiệu suất bếp hôm nay); chốt ca thu ngân với cảnh báo quá hạn và breakdown nhiều ngày; sổ đối soát giao dịch dành cho chủ quán.
- Chủ quán xem báo cáo theo ngày, số phiên, món bán chạy và các khoản chênh lệch. [Danh sách màn hình](../product/reference-frontend-pages.md) ghi rõ phần còn là hướng dẫn cục bộ (đổi mật khẩu tự phục vụ); hồ sơ, ảnh đại diện và các luồng quản trị chính đã lưu qua API.

### Đối soát tự động qua SePay (đã triển khai, mặc định tắt)

SePay gửi thông báo giao dịch cho Seatly để đối chiếu tiền vào tài khoản của quán theo QR của tab. Nếu đã khớp đủ tiền của tab nhưng tab còn món chưa giao, Seatly giữ tab mở, tạm khóa gọi thêm riêng tab đó và báo nhân viên tiếp tục giao món; tab khác vẫn hoạt động. Khi nhân viên giao món cuối của tab, hệ thống tự kiểm tra lại. Nếu giao dịch vẫn khớp, Seatly ghi thu và đóng tab (và đóng phiên nếu là tab cuối). Chỉ chủ quán được xử lý giao dịch bất thường. Xem `UC-09` trong [các luồng nghiệp vụ](use-cases-core-flows.md).

Chức năng có trong mã nguồn và hoạt động khi bật `SEPAY_ENABLED`, cấu hình đúng một quán nhận thông báo, tài khoản nhận tiền, ngân hàng và khóa xác thực. Đã kiểm chứng thông báo gửi thử, 2 giao dịch chuyển khoản thật 5.000 đ qua tunnel HTTPS local (tự đối soát, đóng phiên và hiển thị thành công trên giao diện khách) và webhook ký mô phỏng. Sau deploy, staging đã kiểm chứng thêm một giao dịch thật 5.000 đ (tự đối soát, đóng phiên); staging và production cũng nhận các bản gửi lại của hai giao dịch local cũ ở trạng thái `REVIEW` (`QR_NOT_FOUND`), sau đó `Owner` kết thúc cả bốn bằng `DISMISS`; chưa có giao dịch thật khớp phiên nào trên production. Các kiểm chứng ngày 21/12 này diễn ra trước `D-047`; từ `D-047`, phạm vi QR, khoản chờ và đóng được xác định theo tab thanh toán.

### Các đề xuất còn lại

Quản lý tài khoản nhân viên, chuyển bàn, điều phối bếp nâng cao, chốt ca thu ngân, đối soát giao dịch và báo cáo hiệu suất bếp đã được triển khai trong các đợt 21/12/2026. Các mục còn là đề xuất: gọi món hộ (`UC-08`), cờ gấp, cấu hình nâng cao ngưỡng/ETA, báo cáo theo giờ và thời gian phản hồi. [Danh mục tính năng](../product/reference-feature-catalog.md) phân loại từng mục; chốt ca thu ngân theo `D-044` và `D-045`.

## Ranh giới sản phẩm

Giữ `Restaurant`, `Membership` và `restaurantId` để kiểm tra quyền và ngăn truy cập nhầm dữ liệu. Các quán mẫu khác phục vụ kiểm thử cách ly. Hạn mức hiện có là ràng buộc của ứng dụng. Không bán gói sử dụng hoặc cho chủ quán khác tự đăng ký.

Ngoài phạm vi đồ án:

- Quản trị nền tảng, kiểm duyệt liên quán, nhiều chi nhánh, tên miền và thương hiệu riêng cho từng khách hàng doanh nghiệp.
- Ví nội bộ, nạp tiền, gộp bàn, chia một món cho nhiều người, chuyển một tab sang bàn trống khác, mã nhóm, công nợ, hoàn tiền, tranh chấp, tài khoản khách và tùy chọn món làm thay đổi giá.
- Kho, định mức, giá vốn, nhà cung cấp, đặt bàn, giao hàng, khách hàng thân thiết, khuyến mại, kế toán, nhân sự, ERP, POS, máy in bếp và phân tích dự báo.

## Căn cứ và cách đánh giá

[Nhật ký quyết định](decisions-business-log.md) giữ lịch sử từ 01/12/2026. Các quyết định `D-036`–`D-045` ngày 21/12/2026 xác định phạm vi một quán, điều kiện tự đóng phiên/tab, quyền đối soát, sổ giao dịch và quy tắc chốt ca; `D-047` ngày 27/12/2026 xác định mô hình phiên phục vụ bàn + nhiều tab thanh toán. [Quy tắc nghiệp vụ](rules-business-rules.md) mô tả hành vi cần bảo đảm; mã nguồn và kết quả kiểm tra xác định phần đã chạy. Mã nguồn cũ chỉ dùng để tham khảo theo [quy ước tra cứu](../../shared/paths-legacy-archive.md).

Đánh giá bằng một lượt phục vụ có nhiều đợt gọi, một món bị từ chối, các món được giao khác thời điểm và đối chiếu doanh thu sau khi đóng bàn. [Lộ trình](../product/roadmap-implementation.md) tách bằng chứng của bản hiện tại với tiêu chí cho SePay. Các giả định còn thiếu bằng chứng nằm trong [câu hỏi mở](open-questions-business.md); cách dùng thuật ngữ nằm trong [bảng chú giải](../glossary/glossary-seatly.md).
