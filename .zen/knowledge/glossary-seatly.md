---
title: Bảng chú giải thuật ngữ Seatly
type: knowledge
status: active
updated: 2026-12-20
---

# Bảng chú giải thuật ngữ Seatly

> TL;DR: Tập trung thuật ngữ nghiệp vụ, cách đọc mã tham chiếu và viết tắt trong tài liệu Seatly. Thuật ngữ kỹ thuật nằm trong [glossary-engineering.md](glossary-engineering.md). Đây là bản giải thích để tra cứu, không thay thế quyết định `D-*`, quy tắc `BR-*` hay schema.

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
| **Bill và payment**                  | Bill là tổng tiền các món phải trả; payment là khoản thu thực tế của phiên, có thể thiếu hoặc thừa.                             |
| **Tenant, restaurant và membership** | Tenant là đơn vị cô lập (một quán); `restaurants` là bản ghi quán; membership liên kết user với quán và vai trò.                |
| **QR bàn và QR thanh toán**          | QR bàn là mã tĩnh để mở phiên; QR thanh toán là VietQR sinh khi đóng phiên, chứa số tiền và nội dung chuyển khoản.              |
| **Role và membership**               | Role là nhãn vai trò (`OWNER`, `EMPLOYEE`, `KITCHEN`); membership là bản ghi gán role đó cho một user trong một quán.           |

## 3. Nghiệp vụ và vận hành

### 3.1. Vai trò và tenant

| Thuật ngữ         | Nghĩa và ngữ cảnh trong Seatly                                                                                                                               |
| ----------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| **Actor**         | Vai trò tương tác với hệ thống. Seatly có bốn actor: Owner, Employee, Kitchen, Guest.                                                                        |
| **Guest**         | Khách tại bàn. Xem thực đơn, gọi món, theo dõi trạng thái, gọi nhân viên và yêu cầu thanh toán. Guest không có tài khoản.                                    |
| **Owner**         | Chủ quán. Toàn quyền trong quán: thực đơn, bàn, nhân viên, cấu hình nhận tiền, hạn mức, báo cáo.                                                             |
| **Employee**      | Nhân viên phục vụ. Quản lý món, bàn, QR, phiên, đơn, yêu cầu và thanh toán; không được ngưng món hoặc bàn, không cấu hình tài khoản, tiền nhận hoặc hạn mức. |
| **Kitchen**       | Bếp. Nhận, từ chối, bắt đầu và báo xong món; chỉ thấy hàng đợi đang hoạt động và món vừa xong trong ca.                                                      |
| **Staff**         | Cách gọi chung Owner, Employee và Kitchen khi nói về nhân sự của quán. Không phải một role trong `StaffRole`.                                                |
| **PlatformAdmin** | Vai trò quản trị nền tảng. Không có trong phạm vi hiện tại; hạn mức do dữ liệu hoặc cấu hình quyết định.                                                     |
| **Membership**    | Liên kết user–quán–vai trò, là nguồn quyền. Một user thuộc một quán và một vai trò trong phạm vi hiện tại. Ví dụ: user X là Employee ở quán A.               |
| **Tenant**        | Một quán, là đơn vị cô lập dữ liệu. `restaurant_id` là khóa tenant. Ví dụ: quán A và quán B dùng chung hệ thống nhưng không thấy dữ liệu của nhau.           |
| **Multi-tenant**  | Một hệ thống phục vụ nhiều quán, dữ liệu cô lập theo tenant. Seatly thiết kế cho khoảng 100 quán và kiểm thử với 3 quán.                                     |
| **Hồ sơ B**       | Hồ sơ quán mục tiêu: quán ăn gia đình hoặc cơm văn phòng 15–30 bàn, 3–6 nhân viên, mỗi lượt 30–60 phút, món chia sẻ, một bill cho cả bàn (D-001).            |
| **PII**           | Thông tin cá nhân. Seatly giữ tối thiểu: tên và email nhân viên, tên hiển thị khách nếu có; không lưu dữ liệu thẻ, CMND, vị trí hoặc hồ sơ khách hàng.       |

### 3.2. Phiên, bàn và thực đơn

| Thuật ngữ                            | Nghĩa và ngữ cảnh trong Seatly                                                                                                                                                                                                                  |
| ------------------------------------ | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Phiên phục vụ / session**          | Khoảng thời gian một bàn đang được phục vụ. Mỗi bàn tối đa một phiên mở; khách mở bằng QR hoặc Owner/Employee mở; phiên chỉ đóng bởi Owner/Employee khi thanh toán hoặc huỷ (BR-001..BR-006). Đây là phiên phục vụ, không phải phiên đăng nhập. |
| **Phiên dùng chung**                 | Nhiều thiết bị có QR cùng thao tác trong một phiên; không có token thiết bị. Rủi ro đã chấp nhận trong D-024.                                                                                                                                   |
| **QR bàn / QR tĩnh**                 | Mã cố định trên bàn để xác định quán, bàn và mở phiên. QR có thể bị quét từ xa; chưa có cơ chế chống lạm dụng (OQ-02).                                                                                                                          |
| **Bàn / dining table**               | Bàn vật lý trong quán, có trạng thái `ACTIVE` hoặc `INACTIVE`. QR bàn gắn với bàn.                                                                                                                                                              |
| **Chuyển bàn / table move**          | Chuyển phiên sang bàn trống, giữ nguyên món và lịch sử, có ghi log. Gộp bàn ngoài phạm vi (BR-009, BR-010).                                                                                                                                     |
| **Tên hiển thị / display name**      | Tên tuỳ chọn của phiên, mặc định "Bàn X". Người mở đặt, nhân viên sửa, người vào sau không (BR-008).                                                                                                                                            |
| **Session warning minutes**          | Ngưỡng cảnh báo phiên mở quá lâu, mặc định 90 phút, lưu trong `restaurant_settings` (BR-007).                                                                                                                                                   |
| **Món / menu item**                  | Một mục trong thực đơn, có giá, thời gian chuẩn bị và trạng thái bán.                                                                                                                                                                           |
| **Tuỳ chọn phẳng / menu option**     | Danh sách tuỳ chọn gắn trực tiếp vào món, chọn nhiều, không nhóm, không min/max và không đổi giá (D-014, D-023).                                                                                                                                |
| **`ACTIVE` / `SOLD_OUT` / `HIDDEN`** | Trạng thái món. `ACTIVE` đang bán; `SOLD_OUT` tạm hết; `HIDDEN` ẩn dài hạn. Owner/Employee/Kitchen bật/tắt `SOLD_OUT`; chỉ Owner đặt `HIDDEN`; hạn mức tính `ACTIVE + SOLD_OUT` (D-027, BR-102).                                                |
| **No-hard-delete**                   | Không xoá cứng món và bàn; chỉ ngưng hoặc ẩn (`INACTIVE`, `HIDDEN`) để giữ lịch sử đơn và báo cáo (BR-030).                                                                                                                                     |
| **Bill / hoá đơn**                   | Tổng các món chưa `CANCELLED` hoặc `REJECTED` của một phiên. Một bill cho cả bàn; tách bill ngoài phạm vi (BR-065, D-008).                                                                                                                      |

### 3.3. Đơn, bếp và giao món

| Thuật ngữ                       | Nghĩa và ngữ cảnh trong Seatly                                                                                                                                                                                            |
| ------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Order / đơn**                 | Cách nói chung về một lần gọi món. Trong schema không có bảng `orders` duy nhất: một lần gửi là `OrderBatch`, mỗi món là `OrderItem`, còn tiền của cả phiên nằm ở bill và payment.                                        |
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
| **State machine**               | Tập trạng thái và chuyển tiếp hợp lệ. Món, yêu cầu và phiên đều có state machine; mọi lần chuyển ghi lịch sử (BR-025).                                                                                                    |
| **Optimistic lock**             | Cơ chế chống hai người cùng cập nhật một bản ghi. Dùng khi chuyển trạng thái món để chỉ một Kitchen thắng (BR-026).                                                                                                       |
| **Transaction**                 | Nhóm thao tác database phải cùng thành công hoặc cùng thất bại. Dùng khi chuyển trạng thái và kiểm tra hạn mức (BR-026, BR-085).                                                                                          |

### 3.4. Yêu cầu, thanh toán và audit

| Thuật ngữ                              | Nghĩa và ngữ cảnh trong Seatly                                                                                                                                                       |
| -------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| **Service request / yêu cầu từ khách** | Yêu cầu `CALL_STAFF` hoặc `REQUEST_BILL` gắn với phiên. Trạng thái `PENDING → ACKNOWLEDGED → DONE`, có thể `CANCELLED`; tối đa một yêu cầu mở mỗi loại trong phiên (BR-055..BR-059). |
| **Payment / thanh toán**               | Một khoản cho mỗi phiên, phương thức `CASH` hoặc `VIETQR`. Nhân viên nhập số thực nhận; thiếu hoặc thừa gắn cờ; không có hoàn tiền (BR-067..BR-073).                                 |
| **VietQR**                             | Phương thức chuyển khoản qua QR ngân hàng. QR sinh với số tiền và nội dung tham chiếu phiên; nhân viên đối chiếu thủ công, không có webhook (BR-072).                                |
| **QR thanh toán**                      | Mã VietQR sinh khi đóng phiên, khác QR bàn. Đã enforce versioning và vô hiệu QR cũ khi bill đổi/đóng phiên (OQ-11, D-035).                                                           |
| **Payment reference**                  | Nội dung chuyển khoản gắn với phiên, format `^SL[0-9A-F]{12}$` (14 ký tự), unique, sinh một lần khi mở phiên (OQ-DB-09).                                                             |
| **Đối soát / reconciliation**          | So sánh số phải thu và số thực nhận: `EXACT`, `UNDERPAID`, `OVERPAID`. Đã enforce ở service và CHECK constraint trong migration.                                                     |
| **Underpaid / Overpaid**               | Thiếu tiền / thừa tiền so với bill. Thiếu/thừa bắt buộc `payments.reconciliation_note` non-blank; `EXACT` phải null (BR-069, D-029).                                                 |
| **Abandoned unpaid**                   | Phiên đóng vì khách bỏ về không thanh toán (`ABANDONED_UNPAID`). Bill vẫn ghi đủ món; báo cáo tách khoản này (BR-071).                                                               |
| **Voided**                             | Phiên bị huỷ có lý do (`close_note` bắt buộc), phân biệt với `ABANDONED_UNPAID` theo D-031/OQ-DB-14; enum có sẵn nhưng workflow UI huỷ phiên `VOIDED` chưa làm.                      |
| **Audit log**                          | Nhật ký thay đổi cấu hình, món, bàn, tuỳ chọn: ai, lúc nào, giá trị trước/sau (`old_values`/`new_values`) (BR-082); đã ghi cho món/tuỳ chọn/bàn ở M4.                                |
| **Idempotency key**                    | Khóa chống tạo trùng khi khách bấm gửi hai lần hoặc mạng retry. `order_batches(session_id, idempotency_key)` đã unique trong Prisma/migration (OQ-10, D-034).                        |
| **VND**                                | Đồng Việt Nam. Tiền lưu kiểu `integer`, tên cột kết thúc bằng `_vnd`.                                                                                                                |
| **Asia/Ho_Chi_Minh**                   | Múi giờ dùng để tính ngày doanh thu và báo cáo (BR-073).                                                                                                                             |

## 4. Thuật ngữ kỹ thuật

Các thuật ngữ schema, database, sơ đồ, realtime, stack và Git nằm trong [glossary-engineering.md](glossary-engineering.md). Tài liệu đó chia thành bốn nhóm: schema/database, sơ đồ, realtime/API/stack và Git/quy trình.

## 5. Mã tham chiếu và cách đọc tài liệu

| Mã / khái niệm   | Nghĩa                                                                                                                                                                 |
| ---------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **`D-*`**        | Quyết định nghiệp vụ đã được chấp nhận, ví dụ `D-012`. Nhật ký chỉ thêm; không sửa quyết định cũ.                                                                     |
| **`BR-*`**       | Quy tắc nghiệp vụ kiểm chứng được, ví dụ `BR-040`. Dùng cố định trong code, test và báo cáo.                                                                          |
| **`UC-*`**       | Use case lõi, ví dụ `UC-01`.                                                                                                                                          |
| **`OQ-*`**       | Câu hỏi nghiệp vụ còn mở, ví dụ `OQ-10`.                                                                                                                              |
| **`OQ-DB-*`**    | Câu hỏi mở ở tầng schema, ví dụ `OQ-DB-14`.                                                                                                                           |
| **Brief rev2**   | Báo cáo thiết kế schema của `data-architect` ngày 2026-12-02. Là input thiết kế, không phải file trong repo.                                                          |
| **1A / 2A / 3A** | Nhãn phương án đã chốt: 1A tuỳ chọn phẳng, 2A phiên dùng chung, 3A cô lập tenant bằng service và integration test.                                                    |
| **A/B/C, A1/A2** | Nhãn phương án được cân nhắc trong nhật ký quyết định, không phải trạng thái hệ thống. Ví dụ "Hồ sơ B" là hồ sơ quán mục tiêu, "Phiên A1" là phương án phiên một bàn. |

### 5.1. Cách phân loại tuyên bố

| Mức                   | Nghĩa                                                                              |
| --------------------- | ---------------------------------------------------------------------------------- |
| **Authoritative**     | Một quyết định, hợp đồng hoặc quy trình đã được chấp nhận nói điều gì phải xảy ra. |
| **Observed**          | Code, cấu hình, test hoặc runtime cho thấy hành vi hiện tại.                       |
| **Derived**           | Hệ quả trực tiếp từ implementation đã kiểm chứng.                                  |
| **Decision required** | Chưa có nguồn có thẩm quyền; cần hỏi câu nhỏ nhất.                                 |
| **Unknown**           | Repository không xác lập được câu trả lời.                                         |

Cập nhật 2026-12-20: hệ thống đã triển khai M0–M4 và phần lớn M5; hành vi lõi đã có code/e2e nên cần đọc là **Observed** khi đối chiếu code/test, còn định nghĩa nghiệp vụ và mục `P`/`S`/`F` chưa làm vẫn là **Authoritative cho ý định thiết kế**.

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

- [Bối cảnh và phạm vi nghiệp vụ](domain/context-seatly-business.md)
- [Nhật ký quyết định](domain/decisions-business-log.md)
- [Quy tắc nghiệp vụ](domain/rules-business-rules.md)
- [Use case lõi](domain/use-cases-core-flows.md)
- [Ràng buộc dữ liệu](domain/data-constraints.md)
- [Câu hỏi mở nghiệp vụ](domain/open-questions-business.md)
- [Tổng quan schema](architecture/database/schema-overview.md)
- [Câu hỏi mở schema](architecture/database/schema-open-questions.md)
- [PlantUML toolchain](../shared/plantuml-toolchain.md)
- [Handoff 2026-12-02](../archive/handoffs/handoff-20261202-0532-tai-cau-truc-du-an-seatly.md)

Giới hạn:

- Hệ thống đã triển khai M0–M4 và phần lớn M5 (2026-12-20); một số mục `P`/`S`/`F` vẫn là ý định hoặc defer, cần đối chiếu code/test cho hành vi hiện tại.
- Các mục **Đề xuất** hoặc **Mở** không phải quyết định đã chốt; xem `OQ-*` và `OQ-DB-*`.
- Khi glossary khác `D-*`, `BR-*`, `data-constraints` hoặc schema đã materialize, nguồn có thẩm quyền thắng.
- Nếu gặp thuật ngữ chưa có trong đây, bổ sung vào đúng nhóm thay vì tự đoán nghĩa.
