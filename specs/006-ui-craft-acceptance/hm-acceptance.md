# Acceptance Specification — Role 3: HIRING_MANAGER (`hiring-manager-portal.tsx`)

> **Phạm vi nghiệm thu:** Cổng Điều hành Trưởng bộ phận (`HIRING_MANAGER`), gồm [hiring-manager-portal.tsx](file:///d:/LapTrinh/DoAn/frontend/src/components/portals/hiring-manager-portal.tsx), tài liệu thiết kế [hiring-manager-portal.md](file:///d:/LapTrinh/DoAn/design-system/internal-enterprise-ats/pages/hiring-manager-portal.md), và cổng kiểm tra tự động (`scripts/ui-harness/`).
> **Trạng thái cổng tự động:** Đã PASS — `npm run harness:admin` (0 vi phạm, `13/13` rules), `npm run harness:hr` (0 vi phạm, `13/13` rules), `npm run harness:hm` (0 vi phạm, `13/13` rules gồm `unslop-no-emoji-icons` mở rộng), `npm run build --prefix frontend` (`tsc -b && vite build`, 2585 modules), và `npm test --prefix backend` (`11/11` suites, `63/63` tests PASS).

---

## 1. Nhận diện vai trò & Hallmark (`[HIRING_MANAGER]`)

- **Bản sắc màu (Emerald → Teal → Cyan):** Hero Banner dùng dải màu `bg-gradient-to-br from-emerald-600 via-teal-600 to-cyan-600` qua `<RoleHeroBanner>`, **không dùng** sắc tím (`violet-*`, `purple-*`) hay đen gắt (`bg-slate-900`, `bg-slate-950`, `bg-black`, `from-slate-950`).
- **Hero 2 tầng:** Tầng 1 chứa nhận diện phòng ban + 2 CTA nhanh (`Tạo Yêu Cầu Định Biên`, `Xuất Ranking CSV`); Tầng 2 chứa 4 KPI phòng ban dùng `<StaggerGrid>`/`<StaggerItem>` + `<AnimatedNumber>` (`tabular-nums`).
- **Phân tách CTA rõ ràng:** Nút hành động chính (tạo định biên, phê duyệt Offer, lưu Barem, ký biên bản hiệu chuẩn) dùng xanh Emerald (`bg-emerald-600`); màu Amber (`bg-amber-500`) chỉ dùng cho nút `"Tìm kiếm"`.

---

## 2. Danh sách Tiêu chí Nghiệm thu (`AC-HM-01` → `AC-HM-12`)

| Mã | Hạng mục | Tiêu chí kiểm tra chi tiết (UI / UX / Tech / A11y) | Cách xác minh |
| :--- | :--- | :--- | :--- |
| **AC-HM-01** | Hero Emerald-Teal 2 Tầng (`RoleHeroBanner`) | Thay khung hero thủ công + 2 blob `blur-2xl`/`blur-xl` + `<Sparkles>` bằng `<RoleHeroBanner gradientClassName="bg-gradient-to-br from-emerald-600 via-teal-600 to-cyan-600">`, eyebrow dùng `<ShieldCheck>` Amber, Tier 1 có 2 nút `Tạo Yêu Cầu Định Biên` và `Xuất Ranking CSV`. | Kiểm tra đầu trang HM + Harness |
| **AC-HM-02** | Hero & Offer Pills `<AnimatedNumber>` + `tabular-nums` | 4 KPI phòng ban trên Hero bọc trong `<StaggerGrid>`/`<StaggerItem>` dùng `<AnimatedNumber>` + `tabular-nums`. 4 thẻ lọc Offer nhanh (`hm-offers`) cũng dùng `<AnimatedNumber>` + `tabular-nums`. | Tải trang & đổi bộ lọc Offer |
| **AC-HM-03** | Chuyển phân hệ mượt (`MotionSection`) | Toàn bộ 6 phân hệ (`hm-offers`, `hm-requisitions`, `hm-pipeline`, `hm-calibration`, `hm-studio`, `hm-logs`) bọc trong `<MotionSection key={activeSection}>`. | Luân chuyển qua lại 6 tab sidebar |
| **AC-HM-04** | Bộ chuyển View Mode dùng `AnimatedTabsList` | Cả 3 thanh chuyển chế độ xem (`offerViewMode` Thẻ Bento/Bảng, `reqViewMode` Thẻ Bento/Bảng, `pipeViewMode` Bảng/Cột 6 Vòng) dùng `<AnimatedTabsList>` với `layoutId` riêng, không dùng toggle thủ công màu Amber. | Bấm chuyển Cards/Table/Board ở 3 tab |
| **AC-HM-05** | Hàng đợi Duyệt Offer (`hm-offers`) | Thẻ Bento & Bảng đều thay `✓`, `⏳` bằng icon Lucide `<CheckCircle2>`, `<Clock>`. Cột điểm dùng `tabular-nums`. Thanh tìm kiếm Amber + `ModernSelect` 3 chiều + `TablePagination` mặc định `10` dòng/trang. | Kiểm tra chế độ Cards và Table của Offer |
| **AC-HM-06** | Định biên & Barem Trọng số (`hm-requisitions`) | Nút `Tạo Yêu Cầu Định Biên Mới` dùng `bg-emerald-600 text-white`. Bảng Requisition dùng `tabular-nums` cho cột định biên và `TablePagination` (`pageSize=10`). | Kiểm tra Cards/Table ở `hm-requisitions` |
| **AC-HM-07** | Phễu Tuyển dụng & Semantic Board Cards (`hm-pipeline`) | Bảng Pipeline thay `🔒` và `✓` bằng `<Lock>` và `<CheckCircle2>` kèm `tabular-nums`. Ở chế độ Cột 6 Vòng (`BOARD`), thẻ ứng viên sử dụng semantic `<button type="button" className="... cursor-pointer">` hỗ trợ điều hướng bàn phím. | Mở `hm-pipeline`, đổi Table/Board và dùng phím Tab |
| **AC-HM-08** | Hiệu chuẩn Phòng ban (`hm-calibration`) | Bảng xếp hạng hiệu chuẩn hiển thị độ lệch `Δ`, điểm liệt, trạng thái Blind Lock rõ ràng; thanh tìm kiếm Amber + `ModernSelect` + `TablePagination` `10` dòng/trang. | Mở `hm-calibration` và thử lọc/tìm kiếm |
| **AC-HM-09** | Studio Chấm Điểm (`hm-studio`) & Nhật ký (`hm-logs`) | Nút `Kiểm Tra Barem Trọng Số (∑w=100%)` dùng `bg-emerald-600 text-white`. Tab `hm-logs` hiển thị `ActivityLogArchive` với phạm vi `HIRING_MANAGER` chuẩn Emerald-Teal. | Kiểm tra `hm-studio` và `hm-logs` |
| **AC-HM-10** | 5 Modal Thao tác Độc lập (`AnimatedSpringDialog`) | Modal Duyệt Offer, Yêu cầu điều chỉnh Offer, Tạo Định biên, Thiết kế Barem (`<Lock>`/`<Unlock>` thay `🔒`/`🔓`), và Ký Biên bản Hiệu chuẩn (`<CheckCircle2>` thay `✓`) đều dùng nút chính `bg-emerald-600 text-white` (trừ thu hồi phê duyệt) và mọi input/textarea có `focus:ring-2 focus:ring-emerald-500/20`. | Mở đủ 5 Modal và nhấn `Tab` kiểm tra focus |
| **AC-HM-11** | Zero Emoji / Zero Purple / Complete Focus Coverage | 0 emoji/symbol (`✓`, `⏳`, `🔒`, `🔓`) còn sót (kể cả rule mở rộng `\u23F0-\u23FF`), 0 `<Sparkles>`, 0 `blur-2xl`/`blur-xl`, 0 class `violet-*`/`purple-*`, 0 `outline-none` thiếu `focus:ring-*`. | Harness (`unslop-no-emoji-icons`, `unslop-no-purple-slop`, `a11y-focus-ring`) |
| **AC-HM-12** | Cổng Tự động Harness, Build FE & Test BE | Tất cả 5 lệnh `npm run harness:admin`, `npm run harness:hr`, `npm run harness:hm`, `npm run build --prefix frontend`, `npm test --prefix backend` đều thoát mã `0` với 0 lỗi. | Chạy CLI và đối chiếu kết quả thực tế |
| **AC-HM-13** | Tích hợp Offer Decision & Cô lập Phòng ban Thật *(Chặng 3–4)* | Thao tác Duyệt / Yêu cầu chỉnh sửa / Thu hồi Offer gọi thật `PATCH /api/applications/:id/offer-decision` (không local-only, không nuốt lỗi API); không có tùy chọn lọc `"ALL"` xem phòng ban khác; không hiển thị nút sửa Barem trái RBAC Backend (`403`). | Chặng 3 & Chặng 4: kiểm thử E2E phòng Engineering vs Product |

---

## 3. Kịch bản Kiểm thử Thủ công trên Trình duyệt (Dành cho Chủ đồ án)

1. Đăng nhập bằng tài khoản Hiring Manager Engineering: **`hm.eng@ats.local`** / **`Password@123`**.
2. **Hero Cockpit & 4 KPI:** Kiểm tra dải màu Emerald–Teal sáng sạch (không đốm blur, không `<Sparkles>`), 2 nút trên cùng bên phải và 4 KPI chạy số mượt.
3. **Duyệt Offer (`hm-offers`):** Chuyển qua lại giữa *Thẻ Bento* và *Bảng Chi Tiết* bằng thanh tab trượt `AnimatedTabsList`, mở modal *Thẩm định & Phê duyệt Offer*, kiểm tra nút duyệt xanh Emerald và modal yêu cầu điều chỉnh có viền focus rõ.
4. **Định biên & Barem (`hm-requisitions`):** Mở modal *Tạo Yêu Cầu Định Biên Mới* và *Cấu hình Barem (∑w=100%)* (thử cả Job đã có đơn ứng tuyển để thấy trạng thái khóa với icon `<Lock>` sắc nét và Job trống với `<Unlock>`).
5. **Pipeline & Hiệu chuẩn (`hm-pipeline`, `hm-calibration`):** Chuyển đổi Bảng/Cột 6 Vòng, thử nhấn `Tab` chọn thẻ trên Board, và mở modal *Ký Biên bản Hiệu chuẩn* kiểm tra nút xác nhận xanh Emerald.

---

## 4. Phê duyệt Nghiệm thu (User Sign-Off)

- **Role đang nghiệm thu:** `HIRING_MANAGER` (Role 3 / 5)
- **Người duyệt:** Chủ đồ án
- **Trạng thái:** `[ ] Chờ duyệt` · `[ ] OK — Chuyển sang Role 4 (INTERVIEWER)` · `[ ] Cần chỉnh sửa thêm`
- **Ghi chú phản hồi (nếu có):**
  - ...
