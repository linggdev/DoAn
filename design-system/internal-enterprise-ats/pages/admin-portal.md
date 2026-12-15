# Page Override: ADMIN Portal (`admin-portal.tsx` & `admin-detail-views.tsx`)

> Áp dụng kế thừa từ `design-system/internal-enterprise-ats/MASTER.md` (`ui-ux-pro-max` + `Animate UI`).

## 1. Bản Sắc Hallmark — Executive Steel-Sky Governance Command Center
- **Zero Purple / Zero Harsh Black:** Tuyệt đối **không dùng** tông tím (`violet-*`, `purple-*`) hoặc màu đen gắt (`bg-slate-900`, `bg-slate-950`, `bg-black`, `from-slate-950`).
- **Executive Hero Gradient:** `bg-gradient-to-br from-slate-700 via-slate-800 to-sky-800` (qua `<RoleHeroBanner>` với lưới điểm kiến trúc `bg-architectural-grid`, không dùng `blur-2xl`/`blur-3xl`).
- **Hero Layout 2 tầng cân đối:**
  - **Tầng 1:** Khối tiêu đề/mô tả (`max-w-2xl`) bên trái + tối đa **2 CTA quản trị chính** (`Cấp Tài Khoản IAM`, `Thêm Phòng Ban`) bên phải.
  - **Tầng 2:** Thanh trạng thái PostgreSQL 16 + `13 Bảng Prisma ORM` bên trái + 3 nút tiện ích nhỏ gọn (`Làm Mới CSDL`, `Sơ Đồ 13 Bảng DB`, `Kiểm Định Hệ Thống`) bên phải.
- **Telemetry Trung Thực:** Chỉ hiển thị trạng thái kết nối trực tuyến (`PostgreSQL 16 · Trực tuyến`) khi `backendOnline === true`, ngược lại hiển thị rõ `Lưu trữ Nội bộ (Offline)`. Không dùng chuỗi SQL Server 1433 / SSMS cũ.
- **Thứ bậc CTA rõ ràng:**
  - CTA chính trên Hero Steel-Sky: `bg-white text-slate-800 hover:bg-sky-50`.
  - CTA chính trong bảng/card nền trắng: `bg-indigo-600 hover:bg-indigo-500 text-white`.
  - CTA **Tìm kiếm** chuyên biệt trên mọi thanh lọc: `bg-amber-500 hover:bg-amber-400 text-slate-950 font-extrabold`.
  - CTA Phê duyệt / Xác nhận tích cực: `bg-emerald-600 hover:bg-emerald-500 text-white`.
- **Màu phân hệ phụ trợ thay cho tím:** Huy hiệu `INTERVIEWER` dùng `cyan`, KPI Hội đồng & Kiểm toán dùng `teal`, luồng System Audit dùng `sky`.

## 2. Motion & Micro-interactions (`Animate UI`)
- **Chuyển tab chính (`admin-overview` .. `admin-audit` & Detail Views):** bọc trong `<MotionSection>`.
- **Executive Bento KPI Grid:** dùng `<StaggerGrid>` + `<StaggerItem>` kết hợp `<AnimatedNumber>` (`tabular-nums`).
- **Sliding Tab Switchers:** RBAC Explorer (`INSPECTOR` vs `MATRIX`), Department View Mode (`TABLE` vs `CARDS`), và Governance (`jobs` vs `candidates`) dùng `<AnimatedTabsList>` với `layoutId` riêng biệt.
- **Accessibility:** Mọi `<button>` bắt buộc có `type=` và `cursor-pointer`; mọi `outline-none` đi kèm `focus:ring-*` hoặc `focus-visible:ring-*`; tôn trọng `useReducedMotion()`.
