# Page Override: HR Operations Hub (`hr-portal.tsx` & `job-setup-view.tsx`)

> Áp dụng kế thừa từ `design-system/internal-enterprise-ats/MASTER.md` (`ui-ux-pro-max` + `Animate UI`).

## 1. Bản Sắc Hallmark — Ocean-Blue Recruitment Operations Hub
- **Zero Purple / Zero Harsh Black:** Tuyệt đối **không dùng** tông tím (`violet-*`, `purple-*`) hoặc màu đen gắt (`bg-slate-900`, `bg-slate-950`, `bg-black`, `from-slate-950`).
- **Ocean-Blue Luminous Hero Gradient:** `bg-gradient-to-br from-blue-700 via-sky-700 to-cyan-700` (qua `<RoleHeroBanner>` với lưới kiến trúc `bg-architectural-grid`, không dùng `blur-2xl`/`blur-3xl`).
- **Hero Layout 3 tầng cân đối:**
  - **Tầng 1 (Executive Identity + 2 CTA chính):** Trái (`max-w-2xl`) chứa badge `TRUNG TÂM ĐIỀU HÀNH TUYỂN DỤNG (HR HUB)` (`Briefcase` Amber), tên chuyên viên, `<h1>`, mô tả ngắn; Phải chứa 2 nút nhanh `Mở Hộp Thư (.ics)` (`bg-white text-sky-800`) và `Xuất Ranking CSV` (`border-white/25 bg-white/12 text-white`).
  - **Tầng 2 (Workspace Switcher Strip):** Cụm 6 nút chuyển không gian làm việc (`Bảng Kanban`, `Job & Định Biên`, `Hiệu chuẩn`, `Phiếu Chấm`, `Phễu Analytics`, `Kho Nhật Ký`) tách biệt rõ ràng khỏi tiêu đề.
  - **Tầng 3 (Animated 4 KPI Metric Strip):** 4 thẻ KPI trong `<StaggerGrid>` + `<StaggerItem>` kết hợp `<AnimatedNumber>` (`tabular-nums`).
- **Thứ bậc CTA & Ràng buộc Nghiệp vụ:**
  - CTA **Tìm kiếm** trên thanh lọc Kanban, Calibration và Requisition: dành riêng cho `bg-amber-500 hover:bg-amber-400 text-slate-950 font-extrabold`.
  - Ngưỡng điểm chuẩn, nút lưu vòng và lưu tiêu chí trong `JobSetupView`: dùng tông xanh doanh nghiệp (`bg-blue-600 text-white`) khi mở khóa và trạng thái khóa rõ ràng khi đã có hồ sơ ứng tuyển (`jobApplicationsCount > 0`).
  - Không dùng `<Sparkles>`, emoji thô (`⚡`, `💡`, `✓`, `⏳`) hay mã spec nội bộ (`S2.x`, `S3.x`); thay hoàn toàn bằng icon vector `lucide-react`.

## 2. Motion, A11y & Đồng Bộ Nhật Ký
- **Chuyển tab 6 phân hệ (`hr-kanban` → `hr-logs`) & `JobSetupView`:** bọc trong `<MotionSection>`.
- **A11y Focus & Button Hygiene:** Mọi `<input>` dùng `outline-none` phải đi kèm `focus:ring-2`; mọi `<button>` có `type=` và `cursor-pointer` (hoặc `disabled:cursor-not-allowed`); nút xóa tiêu chí có `aria-label`.
- **Audit Log Archive (`hr-logs`):** `activity-log-archive.tsx` cho `scope === 'HR'` dùng đồng bộ gradient `from-blue-700 via-sky-700 to-cyan-700`.
