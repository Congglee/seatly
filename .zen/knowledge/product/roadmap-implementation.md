---
title: Lộ trình triển khai Seatly cho một quán ăn
type: knowledge
status: active
updated: 2026-12-27
last_verified: 2026-12-27
---

# Lộ trình triển khai Seatly cho một quán ăn

> Seatly phục vụ một quán ăn gia đình tại một địa điểm. Mục tiêu là theo dõi trọn một lượt khách từ khi quét QR đến khi bếp hoàn thành món, nhân viên giao món, quán thu tiền và chủ quán kiểm tra doanh thu. Mỗi phiên bàn có thể có nhiều tab thanh toán theo nhóm khách (`D-047`). Đối soát qua SePay đã có trong mã nguồn, mặc định tắt; đã deploy và kiểm chứng bằng giao dịch thật ở local/staging, production đã xác nhận webhook và xử lý ngoại lệ.

## 1. Phạm vi dự án

- **Đơn vị sử dụng:** một chủ quán, một thực đơn, một đội phục vụ và bếp, một tài khoản nhận tiền của quán tại một thời điểm. Tên quán và kết quả khảo sát thực tế chưa được xác nhận.
- **Mô hình tham chiếu:** quán gia đình có 15–30 bàn, 3–6 nhân viên phục vụ và 1–2 người làm bếp. Một lượt khách thường kéo dài 30–60 phút. Nhiều người có thể gọi món từ các điện thoại khác nhau; khách ngồi cùng nhóm dùng chung một tab/hóa đơn, còn nhiều nhóm dùng chung một bàn có thể tách tab thanh toán riêng (`D-047`).
- **Phạm vi kỹ thuật:** giữ `Restaurant`, `Membership`, `restaurantId`, kiểm soát truy cập và kiểm thử cách ly dữ liệu. Các quán trong dữ liệu kiểm thử giúp phát hiện lỗi truy cập chéo. Khi trình diễn, chỉ vận hành một quán.
- **Ngoài phạm vi:** mở đăng ký cho chủ quán khác, quản trị nền tảng, kiểm duyệt liên quán, thuê bao, ví nội bộ, đa chi nhánh và tên miền riêng cho từng quán. Các giới hạn sẵn có trong ứng dụng vẫn có hiệu lực.

Ngày 21/12/2026, [bối cảnh nghiệp vụ](../domain/context-seatly-business.md) và [nhật ký quyết định](../domain/decisions-business-log.md) đã ghi nhận phạm vi một quán, điều kiện tự đóng phiên và quyền đối soát (`D-036`–`D-041`), sau đó bổ sung sổ giao dịch và quy tắc ca thu ngân (`D-043`–`D-045`). Theo trao đổi ngày 21/12/2026, phạm vi dự án đã được xác nhận; repo chưa lưu văn bản xác nhận chính thức (`OQ-16`). Quán thực tế và khảo sát thực địa chưa được xác minh; ngày 26/12/2026 đã chốt dùng mô hình tham chiếu làm giả định thiết kế cho tài liệu và demo (`D-046`, `OQ-15`). Ngày 27/12/2026, `D-047` chốt mô hình phiên phục vụ bàn + nhiều tab thanh toán; thay đổi đã merge vào `dev` qua PR #41 (merge commit `4cbe26d`) và migration `20261227000000_add_bill_tabs` đã áp dụng trên Neon `seatly_db`. Chưa có ghi nhận deploy riêng cho thay đổi này trên staging/production.

## 2. Kịch bản dùng để đánh giá

Ví dụ với dữ liệu mẫu: chọn quán B có 10 bàn để trình diễn. Số bàn trong bộ dữ liệu này nhỏ hơn quy mô tham chiếu ở mục 1. Dùng một phiên tại bàn 3 cho toàn bộ kịch bản; có thể tạo hai tab cho hai nhóm khách hoặc cho hai khách vào cùng một tab để kiểm tra cả hai luồng.

1. Chủ quán kiểm tra thực đơn, QR bàn và doanh thu đầu ngày. Chuẩn bị sẵn tài khoản cho ba vai trò nhân sự.
2. Hai khách quét cùng QR. Khách thứ nhất mở bàn và tạo `Nhóm 1`; khách thứ hai chọn tham gia `Nhóm 1` để kiểm tra nhiều thiết bị chung một tab, hoặc tạo `Nhóm 2` để kiểm tra hai hóa đơn riêng. Lần lượt gửi hai đợt món; kiểm tra ranh giới hiển thị/hủy món theo tab và bếp nhận đúng số lượng kèm `Bàn · Nhóm`.
3. Bếp từ chối một món hết hàng có lý do, chế biến các món còn lại và báo xong. Nhân viên giao món và xử lý yêu cầu hỗ trợ; `CALL_STAFF` theo bàn, `REQUEST_BILL` theo tab.
4. Khách yêu cầu thanh toán cho tab. Nhân viên đối chiếu hóa đơn tab với từng đợt gọi; món đã hủy hoặc bị từ chối không tính tiền. Có thể chuyển món/cả đợt giữa hai tab mở để kiểm tra đường sửa đặt nhầm và lịch sử `order_item_tab_moves`.
5. Thu tiền theo một trong các nhánh ở mục 3 cho từng tab. Khi tab đầu thanh toán, bàn vẫn mở nếu còn tab khác; khi tab cuối đóng, kiểm tra bàn trống, tab/phiên cũ không nhận món mới và doanh thu tăng đúng số thực nhận.

Chạy từng nhánh thanh toán trên tab/phiên riêng khi cần tách biệt dữ liệu. Đây là kịch bản đề xuất để kiểm tra trên giao diện. Bằng chứng tự động hiện có cho luồng tiền mặt và nhiều tab được ghi ở mục 5.

## 3. Thứ tự thực hiện

Mỗi bước dưới đây có một kết quả kiểm tra được. Các mức `M`, `P`, `S`, `F` và phạm vi từng tính năng nằm trong [danh mục tính năng](reference-feature-catalog.md).

1. **Thống nhất phạm vi một quán.** Xác định quán áp dụng hoặc ghi rõ mô hình giả định. Đối chiếu quyết định, quy tắc, trường hợp sử dụng và [các màn hình](reference-frontend-pages.md). Chốt tiêu chí nghiệm thu với người phụ trách dự án.
2. **Giữ bản có thể trình diễn.** Đóng phần bàn giao của M5 ngày 26/12/2026: bổ sung bộ ảnh chụp giao diện thật trong `.zen/shared/assets/screenshots/` và lệnh chạy local `pnpm local:setup` / `pnpm local:start`. Chạy lại kịch bản với tiền mặt và VietQR có nhân viên xác nhận; hồ sơ và ảnh đại diện đã lưu qua API, ghi rõ thao tác đổi mật khẩu tự phục vụ vẫn chỉ hiển thị hướng dẫn và dùng đặt lại mật khẩu ở `/manage/accounts`.
3. **Xác nhận chuyển khoản tự động.** Đã triển khai webhook, QR theo phiên bản, khóa gọi thêm, tự hoàn tất, trang đối soát và màn hình thanh toán thành công cho khách. Đã merge, deploy, áp dụng migration và kiểm chứng bằng giao dịch thật ở local/staging; production đã xác nhận webhook và xử lý ngoại lệ theo mục 7. Từ `D-047`, điều kiện xác nhận, khóa gọi thêm và tự hoàn tất được áp dụng theo từng tab thanh toán.
4. **Đối soát giao dịch.** Đã triển khai tổng hợp theo khoảng ngày và sổ giao dịch hợp nhất cho `Owner` tại `/manage/payment-reviews`: khoản thu, giao dịch ngân hàng chưa ghi thu, QR `PENDING`/`INVALIDATED`, tìm theo nhãn nhóm/tab, lọc/tìm kiếm/phân trang cursor; chưa thêm TTL QR. Xem `D-043`, `D-047`.
5. **Mở rộng sau khi luồng chính ổn định.** Đã triển khai quản lý tài khoản nhân viên (kèm avatar, audit `MEMBERSHIP`, thu hồi refresh token), chuyển bàn, điều phối bếp nâng cao và chốt ca thu ngân (`D-044`, `D-045`); đối soát giao dịch nằm ở bước 4. Các đợt sau bổ sung ổn định refresh phiên staff, ảnh món trong seed, loading UX, gỡ mock UI/placeholder cũ và làm mới UI/UX (Phosphor Icons, ảnh minh họa trang đăng nhập). Tiếp theo, mô hình nhiều tab thanh toán (`D-047`) đã được triển khai và merge vào `dev`: `bill_tabs`, `order_items.tab_id`, lịch sử chuyển tab, chuyển món giữa tab, checkout/QR/SePay theo tab, bảng Đơn hàng/Bếp gom theo bàn → nhóm và bulk actions. Còn đề xuất riêng: cấu hình nâng cao ngưỡng/ETA, cờ gấp, gọi món hộ và chuyển một tab sang bàn trống khác.

## 4. Các mốc đã thực hiện

M0–M5 mô tả quá trình xây dựng bản ban đầu; sau M5 có bổ sung mô hình nhiều tab thanh toán. Việc hoàn tất M4 chỉ chứng minh phạm vi thanh toán thủ công tại thời điểm đó.

- **M0 — Nền tảng, 16/12/2026.** Chốt thiết kế dữ liệu, tạo monorepo, áp dụng migration đầu tiên, tạo dữ liệu mẫu và kiểm tra cách ly. Xem [hồ sơ nền tảng](../../tasks/done/monorepo-scaffold/monorepo-scaffold.md) và [thiết kế dữ liệu](../../tasks/done/database-design/database-design.md).
- **M1 — Danh tính, 16/12.** Đăng nhập, làm mới phiên, vai trò và phạm vi dữ liệu theo tài khoản. [Hồ sơ M1](../../tasks/done/identity-tenant/identity-tenant.md) ghi nhận 13/13 kiểm thử đầu cuối.
- **M2 — Thực đơn, bàn và QR, 18/12.** Mở hoặc tham gia phiên, lọc món theo trạng thái và kiểm tra truy cập chéo. [Hồ sơ M2](../../tasks/done/menu-tables-qr/menu-tables-qr.md) ghi nhận 21/21 kiểm thử đầu cuối.
- **M3 — Gọi món và bếp, 19–20/12.** Gọi nhiều đợt, lưu thông tin món khi đặt, chống gửi trùng, kiểm soát chuyển trạng thái và đồng bộ thời gian thực. [Hồ sơ M3](../../tasks/done/order-kitchen/order-kitchen.md) ghi nhận 26/26 kiểm thử; các sửa đổi sau rà soát đã hợp nhất tại `f0c4ed0`.
- **M4 — Phục vụ, thu tiền và báo cáo, 20/12.** Tiền mặt, VietQR thủ công, đóng phiên, báo cáo thực nhận, nhật ký và hạn mức. [Hồ sơ M4](../../tasks/done/service-payment-report/service-payment-report.md) ghi nhận 53/53 kiểm thử tại mốc `b7fba2c`.
- **Sau M5 — Nhiều tab thanh toán, 27/12/2026.** Triển khai `D-047` đủ 4 đợt: `bill_tabs`, `order_items.tab_id`, `order_item_tab_moves`, token khách theo tab, chuyển món/cả đợt giữa tab, checkout/QR/SePay theo tab, service request phiên/tab, báo cáo/đối soát theo tab, UI Đơn hàng/Bếp gom theo bàn → nhóm và bulk actions. PR #41 đã merge vào `dev` (`4cbe26d`); migration `20261227000000_add_bill_tabs` đã áp dụng trên Neon `seatly_db`; API e2e đạt 72/72 case. Xem [hồ sơ task](../../tasks/done/multi-tab-billing/multi-tab-billing.md).

## 5. M5 — Kiểm tra và bàn giao bản trình diễn

Theo [hồ sơ M5](../../tasks/done/m5-hardening/m5-hardening.md), mốc `b08cf17` ngày 20/12 đã có:

- `apps/api/test/demo-flow.e2e-spec.ts`: gọi hai đợt, bếp xử lý, giao món, gọi nhân viên, thu tiền mặt 80.000 ₫, đóng phiên và kiểm tra báo cáo. Bài này đã đạt khi chạy riêng.
- Lệnh `db:reset-demo` đặt lại dữ liệu của **cả ba quán mẫu A/B/C**. Chỉ dùng trên dữ liệu thử đã được phép đặt lại. Chọn một quán khi demo không làm thay đổi phạm vi của lệnh.
- Kết nối lại khi có mạng, tải lại dữ liệu và thông báo lỗi thường gặp; đo sơ bộ API bằng `benchmark:api`. Các phép đo tuần tự chưa chứng minh hiệu năng khi quán đông.

Ba lần chạy đủ 10 bộ kiểm thử (bộ mã nguồn lúc đó có 54 test) đều đạt 53/54 do lỗi tạm thời liên quan đến Neon; các bộ lỗi đạt khi chạy riêng. Sau các đợt bổ sung, mã nguồn có 10 suite/69 test khai báo (trong đó `checkout.e2e-spec.ts` có 24 ca); ngày 26/12/2026 chạy lại liên tục toàn bộ bằng `--runInBand` đạt **10/10 suite, 69/69 test** (543s) trên Neon `seatly_db`. Đây là mốc lịch sử của M5 trước `D-047`; ngày 27/12/2026, bộ e2e API đã cập nhật contract tab và chạy đạt 72/72 case (gồm cô lập tab, chuyển món/cả đợt, trả từng tab và SePay khóa/auto-settle riêng tab). Cập nhật trạng thái mới nhất trong [hồ sơ M5](../../tasks/done/m5-hardening/m5-hardening.md) và [hồ sơ multi-tab](../../tasks/done/multi-tab-billing/multi-tab-billing.md).

**Đã có trong repo:** `README.md` hướng dẫn chạy/demo với `pnpm local:setup` / `pnpm local:start`, bộ ảnh chụp giao diện thật tại `.zen/shared/assets/screenshots/`, [hướng dẫn trình diễn từng bước](guide-demo-walkthrough.md), [luồng tính năng và kịch bản](reference-demo-flows.md), [quy ước xoá dữ liệu](reference-delete-behavior.md). **Trạng thái M5:** đã đóng ngày 26/12/2026 theo [hồ sơ M5](../../tasks/done/m5-hardening/m5-hardening.md) và `D-046`; repo GitHub giữ nguyên hiện trạng public, không tạo release/tag mới. Các mục `OQ-07`, `P`/`S` nâng cao và giao dịch SePay khớp phiên trên production nằm ngoài phạm vi đóng. Trạng thái công việc theo [TASKS.md](../../TASKS.md).

## 6. Ranh giới của thay đổi thanh toán

Khách vẫn có thể báo đã chuyển tiền; `Owner` hoặc `Employee` kiểm tra và xác nhận thủ công. Khi bật và cấu hình SePay, hệ thống có thể xác nhận một giao dịch chuyển khoản hợp lệ sau khi đã giao đủ món tính tiền của tab; không tự đóng vì phiên mở lâu hoặc chỉ vì khách bấm báo chuyển.

Giữ [UC-04 thủ công](../domain/use-cases-core-flows.md#uc-04--nhân-viên-thu-tiền-và-đóng-tab). [UC-09 và hợp đồng API](../domain/use-cases-core-flows.md#hợp-đồng-uc-09) đã triển khai xác thực HMAC-SHA256 hoặc API Key kiểu SePay/legacy, nhận diện từng QR và kiểm tra lại hóa đơn khi ghi thu. Phần [dữ liệu đối soát](../architecture/database/schema-service-payment-audit.md#5-dữ-liệu-đối-soát-sepay-đã-triển-khai) tách giao dịch ngân hàng khỏi khoản thu trong migration `20261221000000_sepay_reconciliation`, đã áp dụng trên DB local/dev, staging và production; migration `20261227000000_add_bill_tabs` chuyển phạm vi thanh toán/QR/yêu cầu sang tab. Cấu hình mẫu nằm ở `apps/api/.env.example`.

Nếu tiền khớp trước khi giao đủ món của một tab, giữ tab đó mở và tạm khóa gọi thêm riêng tab đó; các tab khác trong cùng bàn vẫn hoạt động. Lần giao món cuối của tab kích hoạt kiểm tra lại và tự hoàn tất nếu vẫn khớp; đóng phiên nếu là tab cuối. Chỉ `Owner` xử lý ngoại lệ, `Employee` tiếp tục phục vụ và thu thủ công thông thường. Các nhánh chi tiết nằm trong [danh mục tính năng](reference-feature-catalog.md#4-thanh-toán-và-đóng-phiên).

## 7. Tiêu chí nghiệm thu

**Bản hiện tại:** người khác làm theo hướng dẫn có thể chạy kịch bản ở mục 2, phân biệt `READY` với `SERVED`, thấy số tiền phải thu và thực nhận, đóng tab đúng một lần, đóng phiên khi tab cuối đóng và kiểm tra báo cáo trong ngày. Kiểm tra thêm gửi đơn trùng, mất kết nối, sai quyền, cô lập tab và truy cập chéo dữ liệu. Ghi nhận các lỗi còn tồn tại và bước tái hiện.

**Bản có SePay:** phần mã nguồn đã có kiểm thử tự động bằng webhook ký mô phỏng trong `apps/api/test/checkout.e2e-spec.ts`: xác thực HMAC/API Key, QR theo phiên bản, chờ giao món, khóa gọi thêm, tự đóng khi giao món cuối, đối soát của chủ quán, nhiều giao dịch và chống thu hai lần; sau `D-047` bổ sung case khóa/auto-settle riêng tab và cô lập tab. Đã kiểm chứng ở local bằng thông báo gửi thử và **2 giao dịch chuyển khoản thật 5.000 đ** qua tunnel HTTPS tới đường dẫn legacy `/payments/sepay/webhook`: webhook trả HTTP 200, giao dịch `APPLIED`, payment `VIETQR`/`EXACT`/`SEPAY`, phiên tự đóng và giao diện khách hiển thị thanh toán thành công. Sau deploy, endpoint `/payments/sepay/webhook` đã trả `200`/`401` đúng xác thực trên dev/staging/production; Staging xử lý **1 giao dịch chuyển khoản thật 5.000 đ** thành `APPLIED`, payment `VIETQR`/`EXACT`/`SEPAY`, phiên tự đóng và QR bị vô hiệu hóa. Hai giao dịch local cũ được SePay gửi lại tới staging và production, ghi `REVIEW` (`QR_NOT_FOUND`) — tổng 4 bản ghi, đều được `Owner` kết thúc bằng `DISMISS`; chưa có giao dịch thật khớp phiên nào trên production. Ngày 26/12/2026 full e2e 10/10 suite, 69/69 test đạt liên tục, gồm 24 ca `checkout.e2e-spec.ts`. Các bộ e2e khác có kết quả từng phần và lịch sử flake Neon được ghi trong [hồ sơ M5](../../tasks/done/m5-hardening/m5-hardening.md).

**Đối soát giao dịch:** `Owner` xem tổng hợp theo khoảng ngày và sổ giao dịch tại `/manage/payment-reviews`; lọc theo loại/trạng thái, tìm kiếm theo mã QR/hóa đơn/bàn/nhãn nhóm/khách/mã giao dịch ngân hàng và phân trang cursor. `Employee` bị chặn khỏi `/reconciliation/summary` và `/reconciliation/ledger`. QR chưa có TTL; trạng thái hết hiệu lực dựa trên `invalidatedAt`. E2E `checkout.e2e-spec.ts` bổ sung ca kiểm tra quyền `Owner`, tổng hợp, sổ, phân trang, QR `PENDING` chuyển sang `REVIEW`; đã kiểm chứng thủ công trên local API và giao diện `/manage/payment-reviews`.

Các tình huống sau cụ thể hóa `BR-104`–`BR-113`; các kịch bản mô phỏng tương ứng đã được thêm vào e2e khi triển khai, và từ `D-047` được xét theo tab thanh toán:

- Chữ ký sai, phần thân bị thay đổi hoặc thời gian ký quá hạn: không phát sinh giao dịch, khoản thu hay sự kiện thành công. Tiền ra không làm đổi doanh thu. Thử thêm tài khoản sai và mã thuộc quán khác: không tự đóng hoặc lộ dữ liệu chéo.
- Hai bàn cùng tổng tiền, hai QR của hai tab có tổng bằng nhau, món thay bằng món cùng giá: chỉ bản còn hiệu lực khớp đúng các dòng được xét. Riêng `READY → SERVED` phải giữ nguyên giá trị tính tiền.
- Tiền khớp trước món cuối của một tab: tab còn bận, bếp vẫn thấy món, nhân viên nhận cảnh báo và doanh thu chưa tăng; các tab khác vẫn gọi món bình thường. Khi nhân viên giao món cuối của tab, hệ thống tự ghi thu một lần nếu vẫn khớp, kể cả khi không còn webhook nào khác; phiên chỉ đóng khi tab cuối đóng. Đảo thứ tự hai thao tác và chạy đồng thời phải cho cùng kết quả.
- Từ thiết bị thứ hai của cùng tab đang chờ, thử gửi món mới: máy chủ từ chối và không tạo đợt mới; thiết bị của tab khác vẫn gửi món bình thường. Khách vẫn xem đơn và gọi nhân viên. Gửi lại cùng khóa trả đợt đã nhận. Nếu chỉ bấm báo chuyển, vẫn gọi thêm được. Khi đơn mới ghi trước tiền vào, QR cũ không được tự đóng tab/phiên.
- Hủy hoặc từ chối món khi chờ: giữ tab mở, chuyển sang đối soát, không tự thu dù đã hết món cần giao. Không cho đổi tài khoản nhận, cấp QR khác hoặc thu thêm khi còn khoản chờ gắn với tab đó.
- Thử cả giao diện và API: `Employee` thấy cảnh báo nhưng không thể xem danh sách, giải quyết ngoại lệ hoặc đóng bỏ về để bỏ qua đối soát. `Guest`, `Kitchen` và `Owner` khác quán không truy cập được. `Owner` đúng quán phải ghi lý do. Xử lý lại cùng ngoại lệ không ghi thu lần hai. Kiểm tra riêng `Employee` vẫn thu được trên tab không vướng đối soát.
- Gửi lại cùng `id` sau khi mất phản hồi: một giao dịch. Hai `id` khác nhau: hai giao dịch, mỗi tab tối đa một khoản thu. Chạy đồng thời với thu tiền mặt, báo khách bỏ về và đổi hóa đơn. Gây lỗi giữa lúc ghi thu và đóng tab để kiểm tra khả năng hủy toàn bộ lần ghi và xử lý lại.
- Tiền đến trước nửa đêm, xác nhận sau nửa đêm: doanh thu chỉ tăng vào ngày xác nhận theo `Asia/Ho_Chi_Minh`. Thử lại quyền xem, giải quyết ngoại lệ, mất kết nối và đường thu thủ công khi tắt tự động.

[Chế độ thử của SePay](https://developer.sepay.vn/vi/sepay-webhooks/test-mode/so-sanh-voi-live) hỗ trợ mô phỏng giao dịch và gửi webhook. Dùng dữ liệu và cấu hình riêng. Trước khi thử tiền thật, kiểm tra tài khoản có hỗ trợ [webhook](https://docs.sepay.vn/tich-hop-webhooks.html) và ghi nhận yêu cầu trình diễn (`OQ-16`).

Ghi riêng bằng chứng kiểm thử API, trình diễn trên giao diện, giao dịch mô phỏng của nhà cung cấp và giao dịch thật. Tiêu chí kỹ thuật này dùng để đánh giá sản phẩm; điều kiện nghiệm thu do người phụ trách dự án xác nhận. Theo trao đổi ngày 21/12/2026, phạm vi dự án đã được xác nhận; repo chưa lưu văn bản chính thức.
