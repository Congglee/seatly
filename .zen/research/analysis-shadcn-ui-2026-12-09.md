---
title: Đánh giá shadcn/ui cho Seatly
type: research
date: 2026-12-09
status: open
confidence: medium
updated: 2026-12-09
---

# Đánh giá shadcn/ui cho Seatly

> Câu hỏi: shadcn/ui có đáng chọn cho Seatly không, nhất là khi dự án dùng monorepo và Turborepo?

## Phạm vi

Trong phạm vi: mô hình component, monorepo support, độ phù hợp với các màn hình MVP, so sánh ngắn với vài lựa chọn thay thế, điều kiện để chọn.

Ngoài phạm vi: thiết kế UI cụ thể, prototype, đo bundle, kiểm thử usability hoặc accessibility trong trình duyệt.

## Cách thực hiện

- Đọc shadcn docs: Introduction, Monorepo, Button và components.json.
- Đối chiếu với các bề mặt UI trong roadmap MVP: guest menu, staff shell, kitchen queue, báo cáo của Owner.
- So sánh định tính với MUI, Ant Design, Mantine/Chakra và Tailwind + primitive tự ghép.
- Chưa cài shadcn vào repository; chưa chạy prototype.

## Thiếu capability

- Không có prototype để đo thời gian dựng màn hình.
- Không đo bundle size hoặc hiệu năng render.
- Không kiểm thử accessibility, mobile hoặc touch target.
- Không kiểm tra tương thích với Next.js 16, React 19 và Tailwind v4 trong môi trường thật.

## Bằng chứng

- shadcn Introduction: https://ui.shadcn.com/docs
- shadcn Monorepo: https://ui.shadcn.com/docs/monorepo
- shadcn Button: https://ui.shadcn.com/docs/components/base/button
- Roadmap MVP: các bề mặt UI và nguyên tắc "frontend chỉ đủ để demo, chưa polish UI".

## Kết quả

### shadcn/ui thực chất là gì

shadcn/ui không phải component library cài qua npm theo kiểu MUI hay Ant Design. Nó là bộ component được phân phối dưới dạng code, kèm CLI và registry. Bạn nhận code, sở hữu code và chỉnh trực tiếp.

Hệ quả:

- Không bị khóa vào API runtime của thư viện.
- Có thể sửa component cho hợp nghiệp vụ.
- Phải tự bảo trì, diff và merge khi nâng cấp.
- Chất lượng UI phụ thuộc vào việc bạn có thiết kế thêm hay không.

### Monorepo support

Docs hiện tại có monorepo support thật. CLI có `init --monorepo`, tạo `apps/web` và `packages/ui` với Turborepo. Khi thêm component:

- component dùng chung được đặt trong `packages/ui`;
- block hoặc form riêng của app được đặt trong `apps/web/components`;
- app import qua `@workspace/ui/components/button` hoặc alias tương đương.

Điều kiện từ docs:

- mỗi workspace có `components.json`;
- `style`, `iconLibrary` và `baseColor` phải giống nhau giữa các workspace;
- Tailwind v4 để trống `tailwind.config` trong `components.json`;
- alias phải trỏ đúng package UI và utils;
- package UI phải export các path mà app dùng.

Với Seatly, phần này khớp với hướng `pnpm` + Turborepo + Next.js. Nhưng monorepo support chỉ là điều kiện thuận lợi, không phải lý do chính để chọn shadcn.

### Độ phù hợp với UI của Seatly

Bảng dưới đây đối chiếu các bề mặt MVP với component shadcn có sẵn.

| Bề mặt | Nhu cầu chính | Mức phù hợp |
| --- | --- | --- |
| Guest menu | mobile-first, danh mục, card món, tuỳ chọn, cart, trạng thái đơn | Cao: Card, Tabs, Sheet/Drawer, Badge, Skeleton, Toast |
| Staff shell | form, dialog, bảng, filter, xác nhận | Cao: Form, Dialog, Table, Dropdown, Command |
| Kitchen queue | card lớn, timer, trạng thái, touch target | Trung bình đến cao: primitive tốt, nhưng phải tự dựng layout và UX |
| Báo cáo Owner | chart, filter, bảng, export | Cao: Chart, Tabs, Table; export và query vẫn phải tự làm |

Điểm mạnh thực tế cho Seatly:

- dựng nhanh màn hình CRUD và form;
- dễ tạo giao diện khác biệt cho quán, không bị khung Material;
- primitive accessibility tốt hơn tự viết từ đầu;
- dễ dùng với Tailwind và design token;
- code mở, dễ sửa cho luồng gọi món, kitchen card và bill.

Điểm yếu thực tế:

- không có sẵn data grid phức tạp, date range, chart nâng cao; phải ghép TanStack Table, Recharts hoặc thư viện khác;
- giao diện mặc định dễ giống nhiều dự án khác nếu không custom theme;
- nâng cấp component là việc thủ công;
- docs và style đang thay đổi: hiện có Base UI, React Aria và Radix UI; chọn một primitive/style rồi giữ nhất quán;
- một số component là client component; cần hiểu ranh giới Server/Client trong Next.js App Router.

### So sánh ngắn với lựa chọn khác

Bảng dưới đây chỉ so sánh định tính theo nhu cầu của Seatly.

| Lựa chọn | Hợp khi | Vì sao không phải default cho Seatly |
| --- | --- | --- |
| shadcn/ui | Cần UI tùy biến, Tailwind, code ownership, monorepo | Phải tự bảo trì và tự làm design |
| MUI | Cần component mature, admin nhiều bảng/form | Giao diện Material khó làm khác biệt; thường nặng hơn |
| Ant Design | Admin dashboard, bảng và form phức tạp | Design language mạnh, ít hợp guest menu mobile |
| Mantine | Cần nhiều component dùng ngay, DX tốt | Ít code ownership hơn; thêm một hệ design riêng |
| Chakra UI | Cần DX nhanh, theme linh hoạt | Mô hình styling riêng, cần cân nhắc với RSC; ít khác biệt |
| Tailwind + Base UI/Radix tự ghép | Muốn kiểm soát tối đa | Tốn thời gian setup; shadcn là bản curated của hướng này |

### Khuyến nghị

**Đáng chọn cho Seatly, nhưng có điều kiện.** Lý do chính là tốc độ dựng UI, khả năng tùy biến và code ownership. Monorepo support là điểm cộng, không phải lý do quyết định.

Điều kiện để chọn:

1. Dùng shadcn như nguồn code, không phải dependency runtime; commit component vào repo.
2. Chọn một primitive/style và khóa lại. Docs hiện tại có Base UI, React Aria và Radix UI; không trộn.
3. Với MVP, bắt đầu với `apps/web` và `components/ui` cục bộ nếu chỉ có một app. Chỉ tách `packages/ui` khi thật sự có app thứ hai hoặc shared design system.
4. Custom theme token, typography và spacing cho quán; đừng dùng default nguyên bản.
5. Dùng thêm TanStack Table cho bảng phức tạp, react-hook-form + zod cho form, chart phù hợp cho báo cáo.
6. Pin version CLI/registry; nâng cấp có kiểm soát, không chạy `add` đè lên component đã sửa.
7. Test accessibility, mobile và touch target cho kitchen display.

Không nên chọn shadcn nếu:

- cần bộ component batteries-included với data grid, form, chart mạnh ngay;
- không muốn sở hữu và bảo trì code component;
- team không quen Tailwind/React;
- cần vendor support hoặc design system đóng.

## Phân loại claim

Bảng dưới đây phân loại các claim chính.

| Claim | Class | Nguồn |
| --- | --- | --- |
| shadcn/ui là code distribution, không phải component library cài qua npm | Authoritative | shadcn Introduction |
| CLI có monorepo support với `apps/web` và `packages/ui` | Authoritative | shadcn Monorepo docs |
| Mỗi workspace cần `components.json` với alias đúng | Authoritative | shadcn Monorepo docs |
| `style`, `iconLibrary`, `baseColor` phải giống nhau | Authoritative | shadcn Monorepo docs |
| Tailwind v4 để trống `tailwind.config` | Authoritative | shadcn Monorepo docs |
| shadcn hỗ trợ Base UI, React Aria và Radix UI | Authoritative | shadcn Button docs |
| shadcn phù hợp với UI MVP của Seatly | Decision required | Đánh giá định tính, chưa prototype |
| shadcn nhẹ hơn MUI/Ant Design | Unknown | Chưa đo bundle |
| shadcn giúp dựng UI nhanh hơn | Unknown | Chưa đo thời gian prototype |

## Kết luận

shadcn/ui là lựa chọn hợp lý cho Seatly vì UI của dự án cần tùy biến, cần đi nhanh và không muốn bị khóa vào design system của bên thứ ba. Monorepo support có thật và khớp với hướng Turborepo + pnpm, nhưng không nên là lý do duy nhất.

Độ tin cậy: trung bình. Docs và monorepo support rõ ràng; phần phù hợp với Seatly là đánh giá định tính, chưa có prototype hay đo lường.

## Điều chưa biết

- Thời gian thực tế để dựng guest menu, kitchen queue và báo cáo bằng shadcn.
- Bundle size và hiệu năng render so với MUI/Ant Design.
- Độ ổn định của Base UI/React Aria/Radix trong Next.js 16 và React 19.
- Chi phí bảo trì khi nâng cấp component.

## Tiếp theo

- Nếu chuyển sang implementation, làm một spike nhỏ: dựng một màn hình guest menu hoặc kitchen card bằng shadcn, đo thời gian và cảm giác sử dụng.
- Nếu spike ổn, chốt primitive/style và ghi decision record; nếu không, thử MUI hoặc Mantine trước khi cam kết.
