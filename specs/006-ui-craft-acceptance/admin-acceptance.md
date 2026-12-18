# Acceptance Specification — Role 1: ADMIN (`admin-portal.tsx` & `admin-detail-views.tsx`)

> **Phạm vi nghiệm thu:** Giao diện Quản trị Hệ thống & Bảo mật RBAC (`ADMIN`), kết hợp nền tảng chuyển động (`motion-primitives.tsx`, `animated-tabs.tsx`, `guard-dialog.tsx`), Kho Nhật ký (`activity-log-archive.tsx`), khả năng tiếp cận (`index.css`), tài liệu hệ thống thiết kế (`design-system/internal-enterprise-ats/pages/admin-portal.md`), và cổng kiểm tra tự động (`scripts/ui-harness/`).
> **Trạng thái cổng tự động:** Đã PASS — `Purple matches: 0`, `npm run harness:admin` (0 vi phạm, `13/13` rules gồm `unslop-no-purple-slop`), `npm run build --prefix frontend` (`tsc -b && vite build`, 2585 modules), và `npm test --prefix backend` (11 suites / 63 tests PASS).

---

## 1. Nhận diện vai trò & Hallmark (`[ADMIN]`)

- **Bản sắc màu (Zero Purple & Zero Harsh Black):** Hero Banner sử dụng dải màu điều hành chuyên nghiệp `bg-gradient-to-br from-slate-700 via-slate-800 to-sky-800`, **không dùng** sắc tím (`violet-*`, `purple-*`) và **không dùng** màu đen gắt (`bg-slate-900`, `bg-slate-950`, `bg-black`, `from-slate-950`).
- **Quy ước Amber Search & Primary CTA:** Màu vàng hổ phách (`bg-amber-500`) chỉ dành cho nút `"Tìm kiếm"` trên các thanh tìm kiếm; nút hành động tạo/quản trị chính trên bảng dùng Indigo (`bg-indigo-600`), trên Hero Steel-Sky dùng nút trắng `text-slate-800`.
- **Lưới kiến trúc & Unslop:** Loại bỏ bóng mờ trang trí `blur-2xl`/`blur-3xl`, icon trang trí `<Sparkles>`, emoji trang trí trong nhãn UI, và các chuỗi lỗi thời (`SSMS`, `SQL Server 1433`, `ATS_Enterprise_DB`).
- **Tập tin thuộc phạm vi nghiệm thu:**
  - `frontend/src/components/portals/admin-portal.tsx`
  - `frontend/src/components/portals/admin/admin-detail-views.tsx`
  - `frontend/src/components/logs/activity-log-archive.tsx`
  - `frontend/src/components/animate-ui/motion-primitives.tsx`
  - `frontend/src/components/animate-ui/animated-tabs.tsx`
  - `frontend/src/components/animate-ui/guard-dialog.tsx`
  - `frontend/src/index.css`
  - `design-system/internal-enterprise-ats/pages/admin-portal.md`

---

## 2. Danh sách Tiêu chí Nghiệm thu (`AC-ADM-01` → `AC-ADM-12`)

| Mã | Hạng mục | Tiêu chí kiểm tra chi tiết (UI / UX / Tech / A11y) | Cách xác minh |
| :--- | :--- | :--- | :--- |
| **AC-ADM-01** | Hero Banner 2 Tầng & Telemetry Trung thực | Tab Tổng quan dùng `RoleHeroBanner` gradient `bg-gradient-to-br from-slate-700 via-slate-800 to-sky-800` (không tím). Tầng 1 chỉ đặt tiêu đề/mô tả + 2 CTA chính (`Cấp Tài Khoản IAM`, `Thêm Phòng Ban`); Tầng 2 đặt trạng thái thực (`PostgreSQL 16 · Trực tuyến` / `Lưu trữ Nội bộ (Offline)`) + `13 Bảng Prisma ORM` bên trái và 3 nút hệ thống (`Làm Mới CSDL`, `Sơ Đồ 13 Bảng DB`, `Kiểm Định Hệ Thống`) bên phải. | Kiểm tra UI Tổng quan + Harness |
| **AC-ADM-02** | KPI Bento Motion & Tabular Numerals | 4 thẻ KPI Tổng quan nằm trong `StaggerGrid` / `StaggerItem`, dùng `AnimatedNumber` kèm class `tabular-nums`; KPI Hội đồng & Kiểm toán và thanh Pipeline Phỏng vấn dùng tông `teal`/`cyan` (không `violet`). Thẻ đếm vai trò ở tab Tài khoản cũng dùng `AnimatedNumber` + `tabular-nums`. | Kiểm tra DOM & Animation khi mở tab |
| **AC-ADM-03** | Bố cục 2x2 Tổng quan & Unslop Offer Desk | 4 khối bảng/danh sách trên trang Tổng quan căn đối xứng 2x2 đồng đều. Hàng đợi Offer khẩn dùng `<Award>`, Modal duyệt Offer dùng `<ShieldCheck>`, Nhật ký gần nhất dùng tông `sky`. Không còn `blur-2xl`/`blur-3xl`, `<Sparkles>`, `violet-*`, `purple-*`, hay emoji trang trí. | Kiểm tra trực quan + Harness (`unslop-no-purple-slop`, `unslop-no-sparkles`, `unslop-no-blur-blobs`) |
| **AC-ADM-04** | Chuyển tab Mượt (`AnimatedTabsList`) | Bộ chuyển tab ở 5 màn Admin (`MotionSection`), thanh chuyển `overviewRbacTab`, `deptViewMode`, `govTab`, và tab chi tiết phòng ban đều dùng `AnimatedTabsList` có hiệu ứng spring layout indicator. | Chuyển qua lại giữa các sub-tab & tab chính |
| **AC-ADM-05** | Quản trị Tài khoản IAM & Bảo mật Mật khẩu | Cột mật khẩu hiển thị cố định `********`. Thanh tìm kiếm có input `rounded-2xl`, nút xóa nhanh, Enter + nút `"Tìm kiếm"` `bg-amber-500`. Bộ lọc dùng `ModernSelect` (cấm `<select>`). Phân trang dùng `TablePagination` mặc định `10` dòng/trang. Huy hiệu `INTERVIEWER` dùng tông `cyan` (không tím). Mọi modal mở trong `AnimatedSpringDialog`. | Kiểm tra bảng IAM + mở từng modal thao tác |
| **AC-ADM-06** | Phòng ban & Trang Chi tiết Phòng ban | Nút `Thêm Phòng Ban Mới` dùng `bg-indigo-600` (không lạm dụng Amber Search). Hỗ trợ chuyển Table/Cards qua `AnimatedTabsList`. `DepartmentDetailView` bọc bởi `MotionSection`, Hero dùng `RoleHeroBanner` `from-slate-700 via-slate-800 to-sky-800`, KPI dùng `StaggerGrid`/`StaggerItem`/`AnimatedNumber`, CTA `Chỉnh sửa Phòng ban` dùng Indigo, ô tìm kiếm có `focus:ring-2`. | Xem Bảng/Thẻ Phòng ban + drill-down chi tiết |
| **AC-ADM-07** | Giám sát Tuyển dụng & Chi tiết Chiến dịch | `govTab` dùng `AnimatedTabsList`. `JobCampaignDetailView` bọc bởi `MotionSection`, Hero dùng `RoleHeroBanner` `from-slate-700 via-slate-800 to-sky-800`, ô tìm kiếm có `focus:ring-2`, nhãn tiêu chí `(Điểm liệt)` sạch sẽ. Bảng tuân thủ `ModernSelect` + `TablePagination` (`pageSize = 10`) + `overflow-x-auto`. | Mở tab Giám sát Tuyển dụng + xem chi tiết Job |
| **AC-ADM-08** | Kho Nhật ký Kiểm toán (`admin-audit`) | `activity-log-archive.tsx` cho phạm vi Admin dùng `RoleHeroBanner` `from-slate-700 via-slate-800 to-sky-800` (không `blur-2xl`, không tím), bố cục responsive cân đối giữa tiêu đề bên trái và cụm 3 nút (`Xuất Log (.CSV)`, `Xuất Log (.JSON)`, `Khởi tạo phiên mới`) bên phải. Nhãn `SYSTEM` dùng `sky`, `EVAL` dùng `teal`. | Mở tab Nhật ký Kiểm toán & thử lọc/tìm kiếm |
| **AC-ADM-09** | Lược đồ PostgreSQL 16 (Prisma ORM) & Health Check | `DB_SCHEMA_TABLES` (thay thế `SSMS_TABLES`) mô tả chính xác lược đồ `public.*` của Prisma ORM trên PostgreSQL 16 (`ats`, `localhost:5433`, 13 bảng nghiệp vụ lõi + 3 bảng bảo mật/vận hành `audit_logs`, `email_logs`, `refresh_tokens` từ Chặng 1, tham chiếu `backend/prisma/schema.prisma`). Health Check gọi thật `GET /api/health` kiểm tra PostgreSQL + `cv-service`. | Mở modal Sơ đồ CSDL & Kiểm tra sức khỏe hệ thống |
| **AC-ADM-10** | A11y: Focus Ring, Button `type=` & Pointer Cursor | `index.css` định nghĩa `--header-height: 4.5rem`, `scroll-padding-top`, `:focus-visible`. `Tabs.Trigger` trong `animated-tabs.tsx` có `focus-visible:ring-2 focus-visible:ring-indigo-500/40`. Mọi `<button>` đều có `type=` rõ ràng và `cursor-pointer` (hoặc `disabled:cursor-not-allowed`). Mọi input dùng `outline-none` đều có `focus:ring-*`. | Harness (`a11y-focus-ring`, `a11y-button-pointer`, `global-css-a11y`) + phím `Tab` |
| **AC-ADM-11** | Tôn trọng Giảm Chuyển Động (`prefers-reduced-motion`) | `index.css` có `@media (prefers-reduced-motion: reduce)`. Các component `motion-primitives.tsx`, `animated-tabs.tsx`, `guard-dialog.tsx` gọi `useReducedMotion()` của `motion/react` để tắt animation trượt/spring khi người dùng bật Reduce Motion. | Harness (`global-reduced-motion`) |
| **AC-ADM-12** | Cổng Tự động Harness, Build FE & Test BE | Toàn bộ kiểm tra sau phải thoát mã `0` (0 lỗi, 0 vi phạm): 0 class `violet-*`/`purple-*` trong các file Admin + Kho Nhật ký, `npm run harness:admin` (`13/13` static rules gồm `unslop-no-purple-slop`), `npm run build --prefix frontend` (`tsc -b && vite build`), `npm test --prefix backend`. | Chạy CLI và đối chiếu kết quả thực tế |

---

## 3. Kịch bản Kiểm thử Thủ công trên Trình duyệt (Dành cho Chủ đồ án)

1. Đăng nhập với tài khoản Admin: `admin@ats.local` / `Password@123`.
2. **Tổng quan:** Kiểm tra Hero Banner dải màu Steel-Slate-Sky (không còn màu tím), bố cục 2 tầng tách bạch CTA chính và thanh telemetry/tiện ích CSDL, 4 KPI và 4 card 2x2 cân đối.
3. **Kho Lưu trữ Nhật ký (`admin-audit`):** Kiểm tra Hero Banner đồng bộ Steel-Slate-Sky, không bị hẫng chiều ngang hay dồn nút, bộ lọc dùng `sky`/`teal` rõ nét.
4. **Tài khoản & RBAC:** Kiểm tra cột mật khẩu `********`, tìm kiếm với nút vàng `"Tìm kiếm"`, đổi bộ lọc `ModernSelect`, huy hiệu `INTERVIEWER` tông `cyan`, và modal `AnimatedSpringDialog`.
5. **Phòng ban & Giám sát:** Bấm vào 1 phòng ban và 1 chiến dịch Job để kiểm tra màn chi tiết `DepartmentDetailView` / `JobCampaignDetailView` dùng đồng nhất bảng màu Steel-Slate-Sky.
6. **Modal Hệ thống & A11y:** Mở modal Lược đồ CSDL (13 bảng `public.*`, SQL PostgreSQL) và Health Check (`CHECK-08`), nhấn `Tab` duyệt vòng focus.

---

## 4. Phê duyệt Nghiệm thu (User Sign-Off)

- **Role đang nghiệm thu:** `ADMIN` (Role 1 / 5)
- **Người duyệt:** Chủ đồ án
- **Trạng thái:** `[ ] Chờ duyệt` · `[ ] OK — Chuyển sang Role 2 (HR)` · `[ ] Cần chỉnh sửa thêm`
- **Ghi chú phản hồi (nếu có):**
  - ...
