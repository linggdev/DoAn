# Page Override: Hiring Manager Cockpit (`hiring-manager-portal.tsx`)

> Áp dụng kế thừa từ `design-system/internal-enterprise-ats/MASTER.md` (`ui-ux-pro-max` + `Animate UI`).

## 1. Bản Sắc Hallmark — Emerald-Teal Department & Offer Cockpit
- **Zero Purple / Zero Harsh Black:** Tuyệt đối **không dùng** tông tím (`violet-*`, `purple-*`) hoặc màu đen gắt (`bg-slate-900`, `bg-slate-950`, `bg-black`, `from-slate-950`).
- **Emerald-Teal Luminous Hero Gradient:** `bg-gradient-to-br from-emerald-600 via-teal-600 to-cyan-600` (qua `<RoleHeroBanner>` với lưới kiến trúc `bg-architectural-grid`, không dùng `blur-2xl`/`blur-xl`/`blur-3xl`).
- **Hero Layout 2 tầng cân đối:**
  - **Tầng 1 (Executive Identity + 2 CTA chính):** Trái (`max-w-2xl`) chứa badge `TRUNG TÂM ĐIỀU HÀNH TRƯỞNG BỘ PHẬN` (`ShieldCheck` Amber), chip `Bộ phận: {hmDepartment}`, `<h1>` và mô tả ngắn; Phải chứa 2 CTA `Tạo Yêu Cầu Định Biên` (`bg-white text-emerald-800`) và `Xuất Ranking CSV` (`border-white/25 bg-white/12 text-white`).
  - **Tầng 2 (Animated 4 Department KPIs):** 4 thẻ KPI trong `<StaggerGrid>` + `<StaggerItem>` kết hợp `<AnimatedNumber>` (`tabular-nums`).
- **Thứ bậc CTA & Ràng buộc Nghiệp vụ:**
  - CTA hành động tạo mới / ký duyệt / lưu Barem / lưu Biên bản Hiệu chuẩn / kiểm tra Barem trong Studio: dùng `bg-emerald-600 hover:bg-emerald-500 text-white`.
  - CTA **Tìm kiếm** trên các thanh tìm kiếm (`hm-offers`, `hm-requisitions`, `hm-pipeline`, `hm-calibration`): dành riêng cho `bg-amber-500 hover:bg-amber-400 text-slate-950 font-extrabold`.
  - Bộ chuyển chế độ xem (`Thẻ Bento / Bảng Chi Tiết`, `Bảng Phân Trang / Cột 6 Vòng`): dùng `<AnimatedTabsList>` với `layoutId` riêng biệt (`hm-offer-view-mode`, `hm-req-view-mode`, `hm-pipe-view-mode`).

## 2. Motion, A11y & Anti-Slop
- **Chuyển tab 6 phân hệ (`hm-offers` → `hm-logs`):** bọc trong `<MotionSection key={activeSection}>`.
- **Thẻ Board 6 Vòng:** thẻ ứng viên có thể bấm phải là phần tử tương tác ngữ nghĩa (`<button type="button">` kèm `cursor-pointer`), không dùng `div` gán `onClick`.
- **Focus Ring & Vector Icons:** Mọi input/textarea trong 5 Modal (`AnimatedSpringDialog`) phải có `focus:border-emerald-500 focus:outline-none focus:ring-2 focus:ring-emerald-500/20`; thay toàn bộ ký tự `✓`, `⏳`, `🔒`, `🔓` bằng icon Lucide (`CheckCircle2`, `Clock`, `Lock`, `Unlock`).
