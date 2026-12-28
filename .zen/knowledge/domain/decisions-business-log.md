---
title: Nhật ký quyết định nghiệp vụ Seatly
type: knowledge
status: active
updated: 2026-12-27
last_verified: 2026-12-27
---

# Nhật ký quyết định nghiệp vụ

> Từ 27/12/2026, đọc thêm `D-047` về mô hình phiên phục vụ bàn + nhiều tab thanh toán. Từ 21/12/2026, đọc `D-036`–`D-046` trước khi áp dụng các quyết định cũ về phạm vi, xác nhận chuyển khoản, đóng phiên, chốt ca và phạm vi bàn giao M5. `D-039` và `D-040` giải quyết phần còn mở trong `D-038`. `D-041` giới hạn quyền xử lý ngoại lệ. `D-042` ghi nhận triển khai SePay thật và tương thích khóa API Key/đường dẫn legacy. `D-043` quy định sổ đối soát. `D-044` quy định ca thu ngân theo `Payment.confirmedAt` và cảnh báo riêng giao dịch SePay đang chờ. `D-045` quy định cảnh báo ca mở quá hạn, không tự đóng ca và breakdown doanh thu theo ngày. `D-046` chốt M5 với hồ sơ tham chiếu cho `OQ-15`, bộ ảnh minh họa và lệnh chạy local. Các mục mới chỉ thay thế phần được nêu rõ.

## Cách đọc

Nhật ký này lưu lại các quyết định định hình hệ thống mới, để sau này code, test và báo cáo cùng tham chiếu một chỗ. Nó không thay thế tài liệu phạm vi; nó giải thích những chỗ tài liệu phạm vi để mở hoặc đã lỗi thời.

Trạng thái **đã chấp nhận** ghi nhận lựa chọn của người phụ trách dự án tại thời điểm quyết định. [Lộ trình](../product/roadmap-implementation.md) và bằng chứng trong mã nguồn cho biết phần đã triển khai. Tích hợp SePay đã có trong mã nguồn, mặc định tắt cho tới khi cấu hình tài khoản/khóa thật; bằng chứng giao dịch thật được ghi tại `D-043` và `OQ-18`.

## Quyết định ban đầu và các bổ sung đến 16/12/2026

Các mục `D-001`–`D-020` ghi nhận phạm vi và cách vận hành ban đầu.

| ID    | Quyết định                                                                                                                                                         | Lý do chính                                                  | Phương án bị loại                                           |
| ----- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ------------------------------------------------------------ | ----------------------------------------------------------- |
| D-001 | Hồ sơ B: quán ăn gia đình 15–30 bàn, 3–6 nhân viên, 30–60 phút, món chia sẻ, nhiều đợt gọi                                                                         | Khớp kịch bản quán đông mục tiêu                             | A (cà phê, quá đơn giản), C (quán nhậu, tách bill phức tạp) |
| D-002 | Phiên A1: một phiên/bàn, khách tự mở bằng QR, tối đa một phiên mở, nhân viên mở/đóng được                                                                          | Món chia sẻ và một bill; 3–6 nhân viên không thể mở từng bàn | A2 (nhân viên mở trước), B (phiên theo thiết bị)            |
| D-003 | Đóng phiên A: chỉ Owner/Employee đóng; không auto-close; khách vào phiên mở thấy cảnh báo, nhân viên nhận cảnh báo                                                 | Tránh trộn bill mà không chặn luồng tự phục vụ               | B (chặn khách), C (auto-close)                              |
| D-004 | Bếp thấy đơn ngay khi khách gửi; không qua nhân viên xác nhận                                                                                                      | Bếp là nút thắt, không thêm nút thắt thứ hai                 | B (nhân viên xác nhận trước)                                |
| D-005 | Vòng đời món `PENDING → ACCEPTED → PREPARING → READY → SERVED`, cộng `REJECTED`/`CANCELLED`; mọi chuyển ghi lịch sử                                                | Kiểm soát trạng thái và audit                                | Trạng thái phẳng kiểu cũ                                    |
| D-006 | `READY` tách khỏi `SERVED`; Owner toàn quyền trong quán                                                                                                            | Đo được thời gian chờ giao món; chủ quán tự nấu hoặc bưng    | Gộp `READY`/`SERVED`; Owner chỉ quyền quản trị              |
| D-007 | Yêu cầu `CALL_STAFF` và `REQUEST_BILL`, `PENDING → ACKNOWLEDGED → DONE/CANCELLED`; tối đa một yêu cầu mở mỗi loại                                                  | Phủ khoảng trống dịch vụ và đo thời gian phản hồi            | B (chỉ tín hiệu), C (chỉ yêu cầu thanh toán)                |
| D-008 | Bill gồm mọi món chưa `CANCELLED`/`REJECTED`; đóng phiên liệt kê món chưa giao; huỷ món đã làm phải có lý do và bị đánh dấu hao hụt                                | "Ăn gì trả nấy" và không âm thầm bỏ chi phí                  | B (chỉ tính `SERVED`), C (chọn tay từng món)                |
| D-009 | Thanh toán A: Employee/Owner xác nhận; nhập số thực nhận; thiếu/thừa gắn cờ và lý do; báo cáo tách                                                                 | Làm tròn và thối tiền là thực tế; cần audit                  | B (khớp tuyệt đối), C (chỉ bấm "đã thu đủ")                 |
| D-010 | Employee được quản lý món (kể cả giá), bàn và QR; không ngưng món/bàn, không cấu hình nhận tiền, tài khoản, hạn mức; mọi thay đổi ghi audit                        | Owner vắng vẫn chạy được; giới hạn ở nhóm rủi ro             | B (cờ quản lý ca), C (Owner-only)                           |
| D-011 | Không xoá cứng món và bàn; chỉ ngưng hoặc ẩn; chỉ Owner được ngưng                                                                                                 | Bảo toàn lịch sử đơn và báo cáo                              | Xoá cứng                                                    |
| D-012 | Hàng đợi EDD: `dueAt = gửi + prep + buffer 5'`; tie-break theo giờ gửi; "đông" = ≥20 món chưa xong hoặc món lâu nhất >15'                                          | Dùng thời gian chế biến và khớp ETA                          | A (FIFO), C (điểm tổng hợp)                                 |
| D-013 | ETA B: khoảng 5 phút quanh ước lượng, đổi theo trạng thái hoặc mức tải; bếp thấy countdown; capacity mặc định 2, cấu hình nâng cao                                 | Khoảng hấp thụ sai số; không hứa chính xác                   | A (không ETA), C (countdown từng phút)                      |
| D-014 | Tuỳ chọn B: preset theo món, không đổi giá; gộp khi cùng món + cùng tập tuỳ chọn + cùng ghi chú                                                                    | Gộp món đáng tin, bếp đọc rõ                                 | A (ghi chú tự do), C (tuỳ chọn đổi giá)                     |
| D-015 | Danh tính B: tên hiển thị tuỳ chọn ở cấp phiên; mặc định "Bàn X"; người mở đặt, nhân viên sửa, người vào sau không                                                 | Thân thiện mà không bắt buộc                                 | A (không tên), C (bắt buộc tên theo thiết bị)               |
| D-016 | Chỉ chuyển bàn; gộp bàn ngoài phạm vi; bàn đích phải trống; ghi log                                                                                                | Gộp bàn hiếm, có workaround vật lý                           | B (gộp bàn trống), C (gộp đầy đủ)                           |
| D-017 | Hạn mức A: tính mục đang hoạt động; chặn cứng khi tạo hoặc kích hoạt; mặc định 30 bàn/60 món/8 nhân viên; Owner chỉ xem                                            | Nhất quán với quy tắc không xoá cứng                         | B (tính cả mục ẩn), C (cảnh báo mềm)                        |
| D-018 | Realtime A: Socket.IO + refetch khi nối lại, không polling dự phòng; room theo quán, vai trò, phiên; p95 <2s; 100 khách + 10 nhân viên mỗi quán                    | REST là nguồn sự thật; refetch xử lý sự kiện bị lỡ           | B (polling dự phòng), C (chỉ polling)                       |
| D-019 | Báo cáo B: doanh thu tại xác nhận thanh toán theo số thực nhận; thiếu/thừa/bỏ về tách riêng; Asia/Ho_Chi_Minh; chỉ Owner; tám nhóm chỉ số                          | Chứng minh phần tối ưu bếp có tác dụng                       | A (tối thiểu), C (đầy đủ)                                   |
| D-020 | Giữ nguyên các loại trừ: không PlatformAdmin, không gộp bàn, không tách bill, không tuỳ chọn đổi giá, không webhook/hoàn tiền, không kho/giao hàng/loyalty/ERP/POS | Giữ phạm vi dự án                                            | Mở rộng từng phần                                           |

Hai quyết định sau bổ sung cách xử lý sau thanh toán và ngôn ngữ giao diện.

| ID    | Quyết định                                                                                             | Lý do chính                                                 | Phương án bị loại                                             |
| ----- | ------------------------------------------------------------------------------------------------------ | ----------------------------------------------------------- | ------------------------------------------------------------- |
| D-021 | Không từ chối món sau khi thanh toán; thanh toán đóng phiên; sự cố sau thanh toán xử lý ngoài hệ thống | Nhất quán với quy tắc đóng phiên; tránh mở lại và hoàn tiền | B (Owner mở lại phiên), C (nghiệp vụ adjustment/refund riêng) |
| D-022 | Giao diện chỉ tiếng Việt, chuỗi tập trung để sau này thêm i18n                                         | Phù hợp người dùng mục tiêu; không tăng phạm vi dịch        | B (song ngữ ngay), C (hardcode không chuẩn bị)                |

Các mục `D-023`–`D-035` ghi lại cách thể hiện nghiệp vụ trong dữ liệu và các ràng buộc khi xử lý.

| ID    | Quyết định                                                                                                                                                                                                      | Lý do chính                                                                  | Phương án bị loại                                      |
| ----- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------- | ------------------------------------------------------ |
| D-023 | Tuỳ chọn món dạng danh sách phẳng theo món; chọn nhiều; không nhóm, không min/max                                                                                                                               | Khớp D-014; giảm bảng và ràng buộc                                           | B (nhóm min/max), C (nhóm chỉ hiển thị)                |
| D-024 | Phiên dùng chung, không token thiết bị; mọi thiết bị có QR đều thao tác được trong phiên                                                                                                                        | Đơn giản, khớp D-015; QR nằm trên bàn                                        | B (token thiết bị)                                     |
| D-025 | Cô lập tenant bằng service scoping + integration test ở v1; composite FK là hardening                                                                                                                           | Giữ schema/Prisma đơn giản; đủ cho quy mô 100 quán                           | B (composite FK toàn bộ), C (hybrid)                   |
| D-026 | `menu_items.image_url` nằm trong phạm vi; lưu URL ảnh món                                                                                                                                                       | Phạm vi sản phẩm có quản lý hình ảnh; draft bỏ sót                           | Không có ảnh (mất tính năng)                           |
| D-027 | `MenuItemStatus` thêm `SOLD_OUT`; Owner/Employee/Kitchen bật/tắt; `HIDDEN` chỉ Owner; quota tính `ACTIVE + SOLD_OUT`                                                                                            | Quy tắc "đánh dấu hết món" đã chốt; HIDDEN là dài hạn                        | Chỉ `ACTIVE/HIDDEN` (không biểu diễn hết món tạm thời) |
| D-028 | Employee được tạo đơn thay khách; batch ghi `created_by_membership_id`; khách trong phiên thấy đơn                                                                                                              | Quyết định đã chốt ở vòng 9 nhưng chưa ghi vào tài liệu                      | Không cho tạo đơn hộ (quán phải dùng giấy)             |
| D-029 | Thanh toán dùng một cột `payments.reconciliation_note`; bắt buộc có lý do non-blank khi `UNDERPAID` hoặc `OVERPAID`, `NULL` khi `EXACT`                                                                         | Thống nhất D-009 và BR-069; một khoản chỉ thiếu hoặc thừa nên một cột đủ     | Hai cột `underpaid_reason`/`overpaid_reason` rời rạc   |
| D-030 | Bàn có `capacity` nullable kèm CHECK dương; tên bàn `ACTIVE` unique theo quán với `lower(btrim(name))`                                                                                                          | Đáp ứng catalog sức chứa mà không chặn seed/UI; tránh gọi nhầm bàn trùng tên | Bỏ sức chứa hoặc unique tên bàn kể cả bàn `INACTIVE`   |
| D-031 | Đóng phiên lưu `closed_by_membership_id` và `close_note` (bắt buộc với `VOIDED`); đóng băng trạng thái món, loại phiên `CLOSED` khỏi kitchen queue, tự đóng service request còn mở trong transaction đóng phiên | Có bằng chứng ai đóng/lý do void; tránh món mồ côi trong hàng đợi bếp        | Xoá món hoặc tự đánh dấu món chưa giao là `SERVED`     |
| D-032 | Giữ `refresh_tokens.replaced_by_token_id` nullable unique kèm CHECK self-reference/revoked; rotation atomic, chưa làm chain-walk/family revoke                                                                  | Đủ audit rotation cho demo, không thêm phức tạp refresh đồng thời            | Bỏ audit rotation hoặc reuse detection toàn chuỗi      |
| D-033 | `service_requests` không có ghi chú huỷ tự do; chỉ lưu actor và timestamp                                                                                                                                       | BR-059 cấm ghi chú tự do trong yêu cầu                                       | Thêm `cancelled_reason` khi chưa có nhu cầu báo cáo    |
| D-034 | Unique `order_batches(session_id, idempotency_key)`; retry cùng key trả batch đã tạo; chưa thêm `request_hash` ở M0                                                                                             | Chống double-click/retry mạng theo OQ-10 với chi phí thấp                    | So sánh canonical payload bằng `request_hash` ở demo   |
| D-035 | Unique `payment_qrs(session_id, version)` và partial unique một QR còn hiệu lực mỗi phiên; đổi bill vô hiệu QR cũ và sinh version mới trong transaction                                                         | Đáp ứng OQ-11, tránh khách chuyển theo QR cũ                                 | Xoá QR cũ hoặc cho nhiều QR cùng hiệu lực              |

> Ghi chú phạm vi: từ `D-047`, hiệu lực QR và unique phiên bản được xét theo tab thanh toán (`payment_qrs(tab_id, version)`, tối đa một QR còn hiệu lực mỗi tab); `D-035` giữ nguyên làm lịch sử quyết định ban đầu.

## Quyết định ngày 21/12/2026

### D-036 — Phục vụ một quán tại một địa điểm

**Đã chấp nhận.** Chọn một chủ quán, một địa điểm và hồ sơ quán gia đình `D-001`. Tập trung vào phục vụ tại bàn, bếp, thu tiền và doanh thu của quán. Bỏ giả định thương mại hóa nền tảng cho khoảng 100 quán. Không cần đăng ký quán công khai, quản trị nền tảng, thuê bao hay tiền tệ nội bộ.

**Phạm vi thay thế:** bỏ giả định quy mô trong lý do của `D-025`. Giữ cơ chế giới hạn truy cập theo quán, các kiểm thử chéo dữ liệu và hạn mức kỹ thuật `D-017`. Không cần xóa cấu trúc dữ liệu theo quán để giới hạn phạm vi vận hành. Tên quán và khảo sát thực tế còn mở (`OQ-15`).

### D-037 — Bổ sung đối soát chuyển khoản qua SePay

**Đã chấp nhận về hướng sản phẩm; sau đó đã triển khai theo `D-042`.** VietQR hướng dẫn khách chuyển khoản. SePay gửi thông báo giao dịch về máy chủ để quán kiểm tra tiền vào. Giữ tiền mặt và xác nhận thủ công cho `Owner` hoặc `Employee`. Tín hiệu do khách tự báo không đủ để xác nhận đã thu tiền.

**Phạm vi thay thế:** gỡ phần loại trừ webhook chuyển khoản trong `D-020`. Giới hạn yêu cầu người xác nhận trong `D-009` và `D-031` cho luồng thủ công; luồng tự động phải truy được nguồn xác nhận. Giữ `D-019`, `D-021`, `D-029`, `D-035`: một khoản thu cho cả phiên, tính doanh thu theo thực nhận, kiểm soát chênh lệch và hiệu lực QR. Hoàn tiền và tranh chấp vẫn ngoài phạm vi. Từ `D-047`, phạm vi "một khoản thu cho cả phiên" được xét theo từng tab thanh toán và hiệu lực QR theo tab.

### D-038 — Chỉ tự đóng khi giao dịch khớp và đã giao đủ món

**Đã chấp nhận cho luồng tự động.** Khi giao dịch chuyển vào khớp tài khoản, phiên bản QR, hóa đơn và số tiền của phiên đang mở, chỉ tự đóng nếu mọi món tính tiền đều `SERVED`. Nếu còn món chưa giao, lưu giao dịch, giữ bàn bận và báo nhân viên. Cách hoàn tất sau khi giao món cuối còn mở (`OQ-17`). Từ `D-047`, các điều kiện này được xét theo tab thanh toán; phiên chỉ đóng khi tab cuối đóng.

**Phạm vi thay thế:** bổ sung ngoại lệ có điều kiện cho `D-003`. Giữ việc cảnh báo phiên dài, cấm tự đóng theo thời gian và giữ quyền xử lý thủ công theo `D-008`. Bếp báo `READY` chưa chứng minh khách đã nhận món. Đóng bàn ngay khi tiền về có thể làm món đang nấu biến mất khỏi hàng đợi (`D-031`). Không bổ sung trạng thái riêng cho bàn đã trả tiền nhưng còn khách trong đợt này.

### D-039 — Tự hoàn tất khi giao món cuối

**Đã chấp nhận cho `UC-09`.** Khi tiền đã khớp và nhân viên đánh dấu món tính tiền cuối cùng là `SERVED`, Seatly tự kiểm tra lại toàn bộ điều kiện của `D-038`. Nếu vẫn khớp, hệ thống ghi thu một lần và đóng phiên. Nhân viên không cần xác nhận tiền lần nữa. Nếu mất điều kiện khớp, giữ kết quả giao món, không tự ghi thu và chuyển giao dịch cho chủ quán kiểm tra. Từ `D-047`, phạm vi tự hoàn tất là tab của món cuối; tab cuối đóng thì phiên đóng.

**Lý do:** SePay có thể đã gửi thông báo duy nhất trước khi món cuối được giao. Nhân viên xác nhận đã giao món; hệ thống chịu trách nhiệm xác nhận tiền trong nhánh này. Quyết định này giải quyết phần hoàn tất của `OQ-17`.

### D-040 — Tạm khóa gọi thêm khi đã nhận đủ tiền

**Đã chấp nhận cho `UC-09`.** Khi giao dịch khớp đủ tiền nhưng còn món chưa giao, tạm ngừng tạo đợt gọi mới trên mọi thiết bị của phiên. Khách vẫn theo dõi món và gọi nhân viên. Bếp tiếp tục chế biến, nhân viên tiếp tục giao món. Khách chỉ bấm báo đã chuyển chưa đủ để kích hoạt giới hạn này. Từ `D-047`, giới hạn này chỉ áp dụng cho tab thanh toán liên quan; các tab khác trong cùng phiên vẫn gọi món bình thường.

**Lý do:** tránh phát sinh khoản phải thu thứ hai cho cùng phiên trong lúc chờ giao món. Quyết định này giải quyết phần gọi thêm của `OQ-17` và giữ nguyên nguyên tắc một hóa đơn chung.

### D-041 — Chỉ chủ quán xử lý giao dịch bất thường

**Đã chấp nhận cho `UC-09`.** Chỉ `Owner` của quán được xem danh sách ngoại lệ, đối chiếu và kết thúc xử lý kèm lý do. `Employee` thấy cảnh báo của bàn để tránh thu thêm. `Kitchen` và `Guest` không được truy cập thông tin đối soát nội bộ.

**Phạm vi:** giải quyết `OQ-19` cho các khoản thiếu, thừa, chuyển hai lần, đến muộn hoặc không ghép được hóa đơn. Giữ quyền thu thủ công thông thường của `Owner` và `Employee` theo `UC-04`. Không cho dùng quyền này để bỏ qua ngoại lệ. Khi có chênh lệch trong luồng SePay, quán phải chờ chủ quán xử lý. Không tự mở lại phiên hoặc hoàn tiền.

### D-042 — Triển khai SePay thật, tương thích cấu hình API Key của bản legacy

**Đã chấp nhận trong triển khai.** Cài đặt `UC-09` bằng webhook public HTTPS, xác thực HMAC-SHA256 hoặc API Key kiểu SePay (`Authorization: Apikey ...`), mã QR EMV thật theo từng phiên bản và nguồn xác nhận `MANUAL`/`SEPAY`. Chấp nhận cả các đường dẫn legacy `/sepay/webhook`, `/payments/sepay/webhook` và các biến `PAYMENT_API_KEY`, `SEPAY_EXPECTED_GATEWAY` để tái sử dụng cấu hình SePay hiện có; nếu SePay trả `code` trống do mẫu mã cũ, dùng một mã `SQ` duy nhất trong `content`. Tài khoản nhận tiền khai báo trong cài đặt quán và phải khớp BIN/gateway. `SEPAY_ENABLED` mặc định tắt.

**Giới hạn:** cần cấu hình tài khoản ngân hàng thật, mã nhận diện `SQ` trên SePay và webhook public để kiểm chứng thực tế. E2E dùng webhook ký mô phỏng; bằng chứng giao dịch thật ở local/staging và xác nhận webhook ở production được ghi bổ sung tại `D-043` và `OQ-18`.

### D-043 — Đối soát giao dịch đầy đủ cho chủ quán, chưa thêm TTL cho QR

**Đã chấp nhận cho phạm vi ưu tiên 2.** Giữ đường dẫn `/manage/payment-reviews` nhưng đổi tên hiển thị thành “Đối soát giao dịch”; chỉ `Owner` được xem tổng hợp và sổ giao dịch. Sổ hợp nhất khoản thu đã xác nhận (`PAYMENT`, gồm tiền mặt, VietQR thủ công và SePay), giao dịch ngân hàng chưa ghi thu (`BANK_TRANSACTION`) và QR thanh toán (`QR`), không hiển thị trùng một khoản thu đã xác nhận từ giao dịch ngân hàng. Hỗ trợ lọc theo khoảng ngày ghi nhận (`Asia/Ho_Chi_Minh`), loại, trạng thái và tìm kiếm theo mã QR/hóa đơn, bàn, khách, mã giao dịch ngân hàng. Không thêm hạn QR tự động (`expiresAt`/TTL); trạng thái “Hết hiệu lực” dựa trên `invalidatedAt` hiện có. Từ `D-047`, mỗi dòng hiển thị thêm nhãn tab nếu xác định được và tìm kiếm hỗ trợ thêm nhãn nhóm/tab.

**Phạm vi:** giữ quyền xử lý ngoại lệ `REVIEW` theo `D-041`; `Employee` nhận `403` khi gọi API đối soát. Bổ sung bằng chứng xác nhận SePay sau deploy cho `D-042`: local và staging có giao dịch thật 5.000 đ tự ghi thu/đóng phiên; production đã xác nhận endpoint/auth, nhận webhook thật và xử lý ngoại lệ `REVIEW` bằng `DISMISS`. Chưa có giao dịch thật khớp phiên nào trên production.

### D-044 — Chốt ca thu ngân theo `Payment.confirmedAt`, cảnh báo riêng giao dịch SePay đang chờ

**Đã chấp nhận trong triển khai.** Mỗi quán có tối đa một ca thu ngân `OPEN`, dùng chung cho cả quán. `Owner` hoặc `Employee` được mở ca; người mở ca hoặc `Owner` được chốt ca. Không hỗ trợ thu/chi tiền mặt giữa ca. Khi chốt ca, hệ thống lưu snapshot gồm tiền đầu ca, tiền mặt đã thu, chuyển khoản đã thu, tổng doanh thu, tiền mặt dự kiến, tiền kiểm đếm và chênh lệch kèm lý do bắt buộc nếu lệch.

**Quy tắc ghi nhận:** doanh thu ca lấy từ các `Payment` đã xác nhận có `confirmedAt` trong khoảng `[openedAt, closedAt]` theo `amountReceivedVnd`, tách `CASH` và `VIETQR`. Giao dịch SePay ở `WAITING_SERVICE` hoặc `REVIEW` nhận trong ca chưa tạo `Payment`, nên chưa được tính vào doanh thu hay bản chốt ca; giao diện ca hiển thị riêng số lượng và số tiền đang chờ, đồng thời cảnh báo trong dialog chốt ca. Cảnh báo đang chờ chỉ tính các giao dịch có `receivedAt` trong khoảng từ lúc mở ca đến hiện tại; giao dịch chờ tồn từ ca trước không tự hiện ở cảnh báo ca mới, nhưng khi được xác nhận vẫn thuộc ca đang mở tại thời điểm xác nhận. Khi phiên được xác nhận thanh toán (tự động hoặc do chủ quán xử lý), khoản thu thuộc ca đang mở tại thời điểm xác nhận; nếu không có ca mở, khoản thu vẫn vào báo cáo ngày theo `confirmedAt` nhưng không thuộc ca nào. Mốc xác nhận/xử lý SePay được tính sau khi lấy khóa `restaurants` để tránh giao dịch rơi vào cửa sổ ca đã chốt mà không có trong snapshot.

**Phạm vi:** trang `/manage/cashier-shifts` và API `/cashier-shifts`; `Owner` xem toàn bộ lịch sử, `Employee` chỉ xem ca mình mở. Giữ báo cáo doanh thu theo ngày và ca làm việc của bếp tách khỏi chốt ca thu ngân.

### D-045 — Cảnh báo ca thu ngân mở quá hạn, không tự đóng, breakdown ca qua ngày

**Đã chấp nhận trong triển khai.** Ca thu ngân `OPEN` được cảnh báo quá hạn khi đã sang ngày khác theo `Asia/Ho_Chi_Minh` hoặc đã mở liên tục từ 16 giờ (`isOverdue`); thẻ ca và dialog chốt ca hiển thị cảnh báo kèm thời gian đã mở. Cảnh báo không khóa bán hàng, thanh toán hay chốt ca. Hệ thống không tự động đóng ca và giữ quy tắc tối đa một ca `OPEN` mỗi quán: người mở ca hoặc `Owner` phải chốt ca hiện tại trước khi mở ca mới. Qua ngày không làm mất quyền chốt ca; quy tắc chênh lệch tiền mặt và lý do bắt buộc giữ nguyên.

**Breakdown lịch sử:** ca đã chốt kéo dài qua từ hai ngày theo `Asia/Ho_Chi_Minh` trả thêm `dailyBreakdown` gồm ngày, tiền mặt, chuyển khoản, tổng doanh thu và số giao dịch, tổng hợp từ các `Payment.confirmedAt` trong khoảng ca. Ca trong một ngày không trả breakdown. Báo cáo doanh thu theo ngày vẫn tách riêng theo `Asia/Ho_Chi_Minh`.

**Giữ nguyên `D-044`:** cảnh báo SePay đang chờ chỉ tính giao dịch có `receivedAt` trong ca hiện tại; giao dịch chờ tồn từ ca trước không tự hiện ở cảnh báo ca mới nhưng khi được xác nhận vẫn thuộc ca đang mở tại thời điểm xác nhận.

## Quyết định ngày 26/12/2026

### D-046 — Chốt M5 với mô hình tham chiếu, bộ ảnh minh họa và lệnh chạy local

**Đã chấp nhận để đóng M5.** Dùng mô hình quán ăn gia đình tiêu biểu (15–30 bàn, 3–6 nhân viên phục vụ, 1–2 người làm bếp, lượt khách 30–60 phút, một địa điểm) làm giả định tham chiếu cho tài liệu và demo; không tuyên bố đã khảo sát hoặc xác nhận quán thực tế (`OQ-15`). Lưu bộ ảnh chụp giao diện thật trong `.zen/shared/assets/screenshots/`. Bổ sung lệnh root `pnpm local:setup` và `pnpm local:start` để chuẩn bị và chạy API + web với `.env` và Neon hiện có; không thêm Docker hay Postgres cục bộ. Repo GitHub hiện public được giữ nguyên hiện trạng; không tạo release/tag mới trong đợt này.

**Lý do:** đóng M5 bằng artifact kiểm chứng được mà không mở rộng phạm vi sản phẩm, không biến giả định khảo sát thành dữ liệu thực tế và không thay đổi quyền truy cập công khai đã có. `OQ-16` vẫn là ghi nhận trao đổi chưa có văn bản trong repo; `OQ-07`, các mục `P`/`S` và giao dịch SePay khớp phiên trên production nằm ngoài phạm vi đóng M5.

## Quyết định ngày 27/12/2026

### D-047 — Phiên phục vụ bàn + nhiều tab thanh toán

**Đã chấp nhận.** Mỗi bàn vẫn có tối đa một phiên phục vụ mở (`sessions`), nhưng phiên chứa nhiều tab thanh toán (`bill_tabs`) theo từng nhóm khách. Mỗi món thuộc đúng một tab; mỗi tab có hóa đơn, QR, mã chuyển khoản và tối đa một khoản thanh toán riêng. Phiên chỉ đóng khi mọi tab đã thanh toán hoặc ghi nhận bỏ về.

- Khách tự chọn hoặc tạo tab khi quét QR bàn đang có phiên; mỗi thiết bị gắn một tab; token khách gắn `sessionId` và `tabId`; không cần tài khoản khách; chưa dùng mã nhóm trong đợt đầu.
- Khách chỉ thấy và thao tác trên tab mình, tự hủy được món `PENDING` của tab mình. `Owner`/`Employee` được chuyển món hoặc cả đợt giữa hai tab đang mở và ghi lịch sử vào `order_item_tab_moves`.
- Thanh toán, QR, `billVersion`, `bill_fingerprint`, xử lý chuyển khoản sớm và khóa gọi thêm theo tab; SePay khớp theo tab. `CALL_STAFF` theo phiên, `REQUEST_BILL` theo tab. Báo cáo và ca thu ngân vẫn cộng theo từng `Payment`; khoản bỏ về tổng hợp theo tab. Chuyển bàn giữ nguyên phiên và mọi tab.
- Chưa làm trong đợt này: chuyển một tab sang bàn trống khác, mã nhóm, chia một món cho nhiều người, gộp hóa đơn nhiều bàn, hoàn tiền/tranh chấp và tài khoản khách.

**Phạm vi thay thế:** thay thế quy tắc một khoản thu cho cả phiên và việc loại trừ tách hóa đơn trong `D-002`, `D-020`, `OQ-04` đối với trường hợp nhiều nhóm khách dùng chung một bàn; đồng thời điều chỉnh phạm vi `D-035` (QR theo tab), `D-037` (một khoản thu theo tab), `D-038`–`D-040` (SePay khóa/đóng theo tab) và `D-043` (sổ đối soát hiển thị/tìm theo nhãn tab). Khách quen ngồi cùng nhóm vẫn dùng chung một tab/hóa đơn như trước. Giữ nguyên các giới hạn không chia một món, không gộp bàn và không hoàn tiền/tranh chấp. Thiết kế kỹ thuật chi tiết tại `multi-tab-billing/design-technical-2026-12-27.md` trong task dossier `tasks/done/multi-tab-billing/`.

## Hệ quả của các quyết định ban đầu

- Mô hình phiên, đơn và thanh toán khác căn bản so với code cũ: code cũ tạo `Guest` theo thiết bị, `Order` là một dòng món và gắn `Paid` vào từng món.
- Phần tối ưu bếp từ chỗ là câu khẩu hiệu trở thành bộ quy tắc kiểm chứng được: `dueAt`, EDD, ngưỡng đông, ETA khoảng, capacity.
- Ba khoảng trống của phạm vi ban đầu được lấp: yêu cầu gọi nhân viên, tuỳ chọn món, và quyền của Employee khi Owner vắng.
- Định hướng kỹ thuật ban đầu ghi Fastify; định hướng hiện tại là NestJS. Tài liệu kiến trúc/roadmap đã cập nhật sang NestJS; đây không phải quyết định nghiệp vụ.

## Nội dung cần kiểm chứng

- Phần lớn quyết định lõi đã có code/e2e; chuyển bàn, điều phối bếp nâng cao, quản lý tài khoản nhân viên và chốt ca thu ngân đã có triển khai và kiểm thử trong đợt 21/12/2026. Các mục `P`/`S`/`F` còn lại (ETA/cấu hình ngưỡng nâng cao, cờ gấp, Employee tạo đơn hộ, báo cáo nâng cao) vẫn là ý định chưa có bằng chứng runtime đầy đủ.
- Các ngưỡng 20 món, 15 phút, buffer 5 phút và capacity 2 là giá trị khởi điểm, cần kiểm chứng khi demo.

## Tài liệu nghiệp vụ

- [Bối cảnh và phạm vi](./context-seatly-business.md)
- [Quy tắc nghiệp vụ](./rules-business-rules.md)
- [Câu hỏi mở](./open-questions-business.md)
