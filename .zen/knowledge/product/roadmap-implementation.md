---
title: Lộ trình triển khai Seatly cho một quán ăn
type: knowledge
status: active
updated: 2026-12-26
last_verified: 2026-12-26
---

# Lộ trình triển khai Seatly cho một quán ăn

> Seatly phục vụ một quán ăn gia đình tại một địa điểm. Mục tiêu là theo dõi trọn một lượt khách từ khi quét QR đến khi bếp hoàn thành món, nhân viên giao món, quán thu tiền và chủ quán kiểm tra doanh thu. Đối soát qua SePay đã có trong mã nguồn, mặc định tắt; đã deploy và kiểm chứng bằng giao dịch thật ở local/staging, production đã xác nhận webhook và xử lý ngoại lệ.

## 1. Phạm vi đồ án

- **Đơn vị sử dụng:** một chủ quán, một thực đơn, một đội phục vụ và bếp, một tài khoản nhận tiền của quán tại một thời điểm. Tên quán và kết quả khảo sát thực tế chưa được xác nhận.
- **Mô hình tham chiếu:** quán gia đình có 15–30 bàn, 3–6 nhân viên phục vụ và 1–2 người làm bếp. Một lượt khách thường kéo dài 30–60 phút. Nhiều người có thể gọi món từ các điện thoại khác nhau và thanh toán chung một hóa đơn.
- **Phạm vi kỹ thuật:** giữ `Restaurant`, `Membership`, `restaurantId`, kiểm soát truy cập và kiểm thử cách ly dữ liệu. Các quán trong dữ liệu kiểm thử giúp phát hiện lỗi truy cập chéo. Khi trình diễn, chỉ vận hành một quán.
- **Ngoài phạm vi:** mở đăng ký cho chủ quán khác, quản trị nền tảng, kiểm duyệt liên quán, thuê bao, ví nội bộ, đa chi nhánh và tên miền riêng cho từng quán. Các giới hạn sẵn có trong ứng dụng vẫn có hiệu lực.

Ngày 21/12/2026, [bối cảnh nghiệp vụ](../domain/context-seatly-business.md) và [nhật ký quyết định](../domain/decisions-business-log.md) đã ghi nhận phạm vi một quán, điều kiện tự đóng phiên và quyền đối soát (`D-036`–`D-041`), sau đó bổ sung sổ giao dịch và quy tắc ca thu ngân (`D-043`–`D-045`). Theo trao đổi ngày 21/12/2026, giảng viên đã duyệt dự án để bảo vệ; repo chưa lưu biên bản xác nhận chính thức (`OQ-16`). Quán thực tế và khảo sát thực địa chưa được xác minh; ngày 26/12/2026 đã chốt dùng mô hình tham chiếu làm giả định thiết kế cho báo cáo và demo (`D-046`, `OQ-15`).

## 2. Kịch bản dùng để đánh giá

Ví dụ với dữ liệu mẫu: chọn quán B có 10 bàn để trình diễn. Số bàn trong bộ dữ liệu này nhỏ hơn quy mô tham chiếu ở mục 1. Dùng một phiên tại bàn 3 cho toàn bộ kịch bản.

1. Chủ quán kiểm tra thực đơn, QR bàn và doanh thu đầu ngày. Chuẩn bị sẵn tài khoản cho ba vai trò nhân sự.
2. Hai khách quét cùng QR, lần lượt gửi hai đợt món. Kiểm tra cả hai thiết bị thấy cùng một phiên và bếp nhận đúng số lượng.
3. Bếp từ chối một món hết hàng có lý do, chế biến các món còn lại và báo xong. Nhân viên giao món và xử lý yêu cầu hỗ trợ.
4. Khách yêu cầu thanh toán. Nhân viên đối chiếu hóa đơn với từng đợt gọi; món đã hủy hoặc bị từ chối không tính tiền.
5. Thu tiền theo một trong các nhánh ở mục 3. Sau khi đóng phiên, kiểm tra bàn trống, phiên cũ không nhận món mới và doanh thu tăng đúng số thực nhận.

Chạy từng nhánh thanh toán trên phiên riêng. Đây là kịch bản đề xuất để kiểm tra trên giao diện. Bằng chứng tự động hiện có cho luồng tiền mặt được ghi riêng ở mục 5.

## 3. Thứ tự thực hiện

Mỗi bước dưới đây có một kết quả kiểm tra được. Các mức `M`, `P`, `S`, `F` và phạm vi từng tính năng nằm trong [danh mục tính năng](reference-feature-catalog.md).

1. **Thống nhất phạm vi một quán.** Xác định quán áp dụng hoặc ghi rõ mô hình giả định. Đối chiếu quyết định, quy tắc, trường hợp sử dụng và [các màn hình](reference-frontend-pages.md). Chốt tiêu chí duyệt với giảng viên.
2. **Giữ bản có thể trình diễn.** Đóng phần bàn giao của M5 ngày 26/12/2026: bổ sung bộ ảnh chụp giao diện thật trong `.zen/shared/assets/screenshots/` và lệnh chạy local `pnpm local:setup` / `pnpm local:start`. Chạy lại kịch bản với tiền mặt và VietQR có nhân viên xác nhận; hồ sơ và ảnh đại diện đã lưu qua API, ghi rõ thao tác đổi mật khẩu tự phục vụ vẫn chỉ hiển thị hướng dẫn và dùng đặt lại mật khẩu ở `/manage/accounts`.
3. **Xác nhận chuyển khoản tự động.** Đã triển khai webhook, QR theo phiên bản, khóa gọi thêm, tự hoàn tất, trang đối soát và màn hình thanh toán thành công cho khách. Đã merge, deploy, áp dụng migration và kiểm chứng bằng giao dịch thật ở local/staging; production đã xác nhận webhook và xử lý ngoại lệ theo mục 7.
4. **Đối soát giao dịch.** Đã triển khai tổng hợp theo khoảng ngày và sổ giao dịch hợp nhất cho `Owner` tại `/manage/payment-reviews`: khoản thu, giao dịch ngân hàng chưa ghi thu, QR `PENDING`/`INVALIDATED`, lọc/tìm kiếm/phân trang cursor; chưa thêm TTL QR. Xem `D-043`.
5. **Mở rộng sau khi luồng chính ổn định.** Đã triển khai quản lý tài khoản nhân viên (kèm avatar, audit `MEMBERSHIP`, thu hồi refresh token), chuyển bàn, điều phối bếp nâng cao và chốt ca thu ngân (`D-044`, `D-045`); đối soát giao dịch nằm ở bước 4. Các đợt sau bổ sung ổn định refresh phiên staff, ảnh món trong seed, loading UX, gỡ mock UI/placeholder cũ và làm mới UI/UX (Phosphor Icons, ảnh minh họa trang đăng nhập). Còn đề xuất riêng: cấu hình nâng cao ngưỡng/ETA, cờ gấp và gọi món hộ.

## 4. Các mốc đã thực hiện

M0–M5 mô tả quá trình xây dựng bản ban đầu. Việc hoàn tất M4 chỉ chứng minh phạm vi thanh toán thủ công tại thời điểm đó.

- **M0 — Nền tảng, 16/12/2026.** Chốt thiết kế dữ liệu, tạo monorepo, áp dụng migration đầu tiên, tạo dữ liệu mẫu và kiểm tra cách ly. Xem [hồ sơ nền tảng](../../tasks/done/monorepo-scaffold/monorepo-scaffold.md) và [thiết kế dữ liệu](../../tasks/done/database-design/database-design.md).
- **M1 — Danh tính, 16/12.** Đăng nhập, làm mới phiên, vai trò và phạm vi dữ liệu theo tài khoản. [Hồ sơ M1](../../tasks/done/identity-tenant/identity-tenant.md) ghi nhận 13/13 kiểm thử đầu cuối.
- **M2 — Thực đơn, bàn và QR, 18/12.** Mở hoặc tham gia phiên, lọc món theo trạng thái và kiểm tra truy cập chéo. [Hồ sơ M2](../../tasks/done/menu-tables-qr/menu-tables-qr.md) ghi nhận 21/21 kiểm thử đầu cuối.
- **M3 — Gọi món và bếp, 19–20/12.** Gọi nhiều đợt, lưu thông tin món khi đặt, chống gửi trùng, kiểm soát chuyển trạng thái và đồng bộ thời gian thực. [Hồ sơ M3](../../tasks/done/order-kitchen/order-kitchen.md) ghi nhận 26/26 kiểm thử; các sửa đổi sau rà soát đã hợp nhất tại `f0c4ed0`.
- **M4 — Phục vụ, thu tiền và báo cáo, 20/12.** Tiền mặt, VietQR thủ công, đóng phiên, báo cáo thực nhận, nhật ký và hạn mức. [Hồ sơ M4](../../tasks/done/service-payment-report/service-payment-report.md) ghi nhận 53/53 kiểm thử tại mốc `b7fba2c`.

## 5. M5 — Kiểm tra và bàn giao bản trình diễn

Theo [hồ sơ M5](../../tasks/done/m5-hardening/m5-hardening.md), mốc `b08cf17` ngày 20/12 đã có:

- `apps/api/test/demo-flow.e2e-spec.ts`: gọi hai đợt, bếp xử lý, giao món, gọi nhân viên, thu tiền mặt 80.000 ₫, đóng phiên và kiểm tra báo cáo. Bài này đã đạt khi chạy riêng.
- Lệnh `db:reset-demo` đặt lại dữ liệu của **cả ba quán mẫu A/B/C**. Chỉ dùng trên dữ liệu thử đã được phép đặt lại. Chọn một quán khi demo không làm thay đổi phạm vi của lệnh.
- Kết nối lại khi có mạng, tải lại dữ liệu và thông báo lỗi thường gặp; đo sơ bộ API bằng `benchmark:api`. Các phép đo tuần tự chưa chứng minh hiệu năng khi quán đông.

Ba lần chạy đủ 10 bộ kiểm thử (bộ mã nguồn lúc đó có 54 test) đều đạt 53/54 do lỗi tạm thời liên quan đến Neon; các bộ lỗi đạt khi chạy riêng. Sau các đợt bổ sung, mã nguồn có 10 suite/69 test khai báo (trong đó `checkout.e2e-spec.ts` có 24 ca); ngày 26/12/2026 chạy lại liên tục toàn bộ bằng `--runInBand` đạt **10/10 suite, 69/69 test** (543s) trên Neon `seatly_db`. Cập nhật trạng thái mới nhất trong [hồ sơ M5](../../tasks/done/m5-hardening/m5-hardening.md).

**Đã có trong repo:** `README.md` hướng dẫn chạy/demo với `pnpm local:setup` / `pnpm local:start`, bộ ảnh chụp giao diện thật tại `.zen/shared/assets/screenshots/`, [hướng dẫn trình diễn từng bước](guide-demo-walkthrough.md), [luồng tính năng và kịch bản](reference-demo-flows.md), [quy ước xoá dữ liệu](reference-delete-behavior.md). **Trạng thái M5:** đã đóng ngày 26/12/2026 theo [hồ sơ M5](../../tasks/done/m5-hardening/m5-hardening.md) và `D-046`; repo GitHub giữ nguyên hiện trạng public, không tạo release/tag mới. Các mục `OQ-07`, `P`/`S` nâng cao và giao dịch SePay khớp phiên trên production nằm ngoài phạm vi đóng. Trạng thái công việc theo [TASKS.md](../../TASKS.md).

## 6. Ranh giới của thay đổi thanh toán

Khách vẫn có thể báo đã chuyển tiền; `Owner` hoặc `Employee` kiểm tra và xác nhận thủ công. Khi bật và cấu hình SePay, hệ thống có thể xác nhận một giao dịch chuyển khoản hợp lệ sau khi đã giao đủ món tính tiền; không tự đóng vì phiên mở lâu hoặc chỉ vì khách bấm báo chuyển.

Giữ [UC-04 thủ công](../domain/use-cases-core-flows.md#uc-04--nhân-viên-đóng-phiên-và-thu-tiền). [UC-09 và hợp đồng API](../domain/use-cases-core-flows.md#hợp-đồng-uc-09) đã triển khai xác thực HMAC-SHA256 hoặc API Key kiểu SePay/legacy, nhận diện từng QR và kiểm tra lại hóa đơn khi ghi thu. Phần [dữ liệu đối soát](../architecture/database/schema-service-payment-audit.md#5-dữ-liệu-đối-soát-sepay-đã-triển-khai) tách giao dịch ngân hàng khỏi khoản thu trong migration `20261221000000_sepay_reconciliation`, đã áp dụng trên DB local/dev, staging và production. Cấu hình mẫu nằm ở `apps/api/.env.example`.

Nếu tiền khớp trước khi giao đủ món, giữ phiên mở và tạm khóa gọi thêm. Lần giao cuối kích hoạt kiểm tra lại và tự hoàn tất nếu vẫn khớp. Chỉ `Owner` xử lý ngoại lệ, `Employee` tiếp tục phục vụ và thu thủ công thông thường. Các nhánh chi tiết nằm trong [danh mục tính năng](reference-feature-catalog.md#4-thanh-toán-và-đóng-phiên).

## 7. Tiêu chí nghiệm thu

**Bản hiện tại:** người khác làm theo hướng dẫn có thể chạy kịch bản ở mục 2, phân biệt `READY` với `SERVED`, thấy số tiền phải thu và thực nhận, đóng phiên đúng một lần và kiểm tra báo cáo trong ngày. Kiểm tra thêm gửi đơn trùng, mất kết nối, sai quyền và truy cập chéo dữ liệu. Ghi nhận các lỗi còn tồn tại và bước tái hiện.

**Bản có SePay:** phần mã nguồn đã có kiểm thử tự động bằng webhook ký mô phỏng trong `apps/api/test/checkout.e2e-spec.ts`: xác thực HMAC/API Key, QR theo phiên bản, chờ giao món, khóa gọi thêm, tự đóng khi giao món cuối, đối soát của chủ quán, nhiều giao dịch và chống thu hai lần. Đã kiểm chứng ở local bằng thông báo gửi thử và **2 giao dịch chuyển khoản thật 5.000 đ** qua tunnel HTTPS tới đường dẫn legacy `/payments/sepay/webhook`: webhook trả HTTP 200, giao dịch `APPLIED`, payment `VIETQR`/`EXACT`/`SEPAY`, phiên tự đóng và giao diện khách hiển thị thanh toán thành công. Sau deploy, endpoint `/payments/sepay/webhook` đã trả `200`/`401` đúng xác thực trên dev/staging/production; Staging xử lý **1 giao dịch chuyển khoản thật 5.000 đ** thành `APPLIED`, payment `VIETQR`/`EXACT`/`SEPAY`, phiên tự đóng và QR bị vô hiệu hóa. Hai giao dịch local cũ được SePay gửi lại tới staging và production, ghi `REVIEW` (`QR_NOT_FOUND`) — tổng 4 bản ghi, đều được `Owner` kết thúc bằng `DISMISS`; chưa có giao dịch thật khớp phiên nào trên production. Ngày 26/12/2026 full e2e 10/10 suite, 69/69 test đạt liên tục, gồm 24 ca `checkout.e2e-spec.ts`. Các bộ e2e khác có kết quả từng phần và lịch sử flake Neon được ghi trong [hồ sơ M5](../../tasks/done/m5-hardening/m5-hardening.md).

**Đối soát giao dịch:** `Owner` xem tổng hợp theo khoảng ngày và sổ giao dịch tại `/manage/payment-reviews`; lọc theo loại/trạng thái, tìm kiếm theo mã QR/hóa đơn/bàn/khách/mã giao dịch ngân hàng và phân trang cursor. `Employee` bị chặn khỏi `/reconciliation/summary` và `/reconciliation/ledger`. QR chưa có TTL; trạng thái hết hiệu lực dựa trên `invalidatedAt`. E2E `checkout.e2e-spec.ts` bổ sung ca kiểm tra quyền `Owner`, tổng hợp, sổ, phân trang, QR `PENDING` chuyển sang `REVIEW`; đã kiểm chứng thủ công trên local API và giao diện `/manage/payment-reviews`.

Các tình huống sau cụ thể hóa `BR-104`–`BR-113`; các kịch bản mô phỏng tương ứng đã được thêm vào e2e khi triển khai.

- Chữ ký sai, phần thân bị thay đổi hoặc thời gian ký quá hạn: không phát sinh giao dịch, khoản thu hay sự kiện thành công. Tiền ra không làm đổi doanh thu. Thử thêm tài khoản sai và mã thuộc quán khác: không tự đóng hoặc lộ dữ liệu chéo.
- Hai bàn cùng tổng tiền, hai QR cùng phiên có tổng bằng nhau, món thay bằng món cùng giá: chỉ bản còn hiệu lực khớp đúng các dòng được xét. Riêng `READY → SERVED` phải giữ nguyên giá trị tính tiền.
- Tiền khớp trước món cuối: bàn còn bận, bếp vẫn thấy món, nhân viên nhận cảnh báo và doanh thu chưa tăng. Khi nhân viên giao món cuối, hệ thống tự ghi thu một lần nếu vẫn khớp, kể cả khi không còn webhook nào khác. Đảo thứ tự hai thao tác và chạy đồng thời phải cho cùng kết quả.
- Từ thiết bị thứ hai, thử gửi món mới trong lúc chờ: máy chủ từ chối và không tạo đợt mới. Khách vẫn xem đơn và gọi nhân viên. Gửi lại cùng khóa trả đợt đã nhận. Nếu chỉ bấm báo chuyển, vẫn gọi thêm được. Khi đơn mới ghi trước tiền vào, QR cũ không được tự đóng phiên.
- Hủy hoặc từ chối món khi chờ: giữ bàn mở, chuyển sang đối soát, không tự thu dù đã hết món cần giao. Không cho đổi tài khoản nhận, cấp QR khác hoặc thu thêm khi còn khoản chờ gắn với phiên.
- Thử cả giao diện và API: `Employee` thấy cảnh báo nhưng không thể xem danh sách, giải quyết ngoại lệ hoặc đóng bỏ về để bỏ qua đối soát. `Guest`, `Kitchen` và `Owner` khác quán không truy cập được. `Owner` đúng quán phải ghi lý do. Xử lý lại cùng ngoại lệ không ghi thu lần hai. Kiểm tra riêng `Employee` vẫn thu được trên bàn không vướng đối soát.
- Gửi lại cùng `id` sau khi mất phản hồi: một giao dịch. Hai `id` khác nhau: hai giao dịch, tối đa một khoản thu. Chạy đồng thời với thu tiền mặt, báo khách bỏ về và đổi hóa đơn. Gây lỗi giữa lúc ghi thu và đóng phiên để kiểm tra khả năng hủy toàn bộ lần ghi và xử lý lại.
- Tiền đến trước nửa đêm, xác nhận sau nửa đêm: doanh thu chỉ tăng vào ngày xác nhận theo `Asia/Ho_Chi_Minh`. Thử lại quyền xem, giải quyết ngoại lệ, mất kết nối và đường thu thủ công khi tắt tự động.

[Chế độ thử của SePay](https://developer.sepay.vn/vi/sepay-webhooks/test-mode/so-sanh-voi-live) hỗ trợ mô phỏng giao dịch và gửi webhook. Dùng dữ liệu và cấu hình riêng. Trước khi thử tiền thật, kiểm tra tài khoản có hỗ trợ [webhook](https://docs.sepay.vn/tich-hop-webhooks.html) và ghi nhận yêu cầu trình diễn (`OQ-16`).

Ghi riêng bằng chứng kiểm thử API, trình diễn trên giao diện, giao dịch mô phỏng của nhà cung cấp và giao dịch thật. Tiêu chí kỹ thuật này dùng để đánh giá sản phẩm; điều kiện duyệt đồ án do giảng viên xác nhận. Theo trao đổi ngày 21/12/2026, dự án đã được duyệt để bảo vệ; repo chưa lưu biên bản chính thức.
