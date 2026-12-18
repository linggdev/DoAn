# Acceptance Specification — Role 2: HR (`hr-portal.tsx` & `job-setup-view.tsx`)

> **Phạm vi nghiệm thu:** Cổng Điều phối Tuyển dụng & Thiết lập Chiến dịch (`HR`), gồm [hr-portal.tsx](file:///d:/LapTrinh/DoAn/frontend/src/components/portals/hr-portal.tsx), [job-setup-view.tsx](file:///d:/LapTrinh/DoAn/frontend/src/components/portals/job-setup-view.tsx), banner Kho Nhật ký [activity-log-archive.tsx](file:///d:/LapTrinh/DoAn/frontend/src/components/logs/activity-log-archive.tsx), tài liệu thiết kế [hr-portal.md](file:///d:/LapTrinh/DoAn/design-system/internal-enterprise-ats/pages/hr-portal.md) và cổng kiểm tra tự động (`scripts/ui-harness/`).
> **Trạng thái cổng tự động:** Đã PASS — `npm run harness:admin` (0 vi phạm, `13/13` rules), `npm run harness:hr` (0 vi phạm, `13/13` rules), `npm run build --prefix frontend` (`tsc -b && vite build`, 2585 modules), và `npm test --prefix backend` (`11/11` suites, `63/63` tests PASS).

---

## 1. Nhận diện vai trò & Hallmark (`[HR]`)

- **Bản sắc màu (Ocean-Blue → Sky → Cyan):** Hero Banner dùng dải màu sáng `bg-gradient-to-br from-blue-700 via-sky-700 to-cyan-700` trên `<RoleHeroBanner>`, **tuyệt đối không dùng** tím (`violet-*`, `purple-*`) hoặc đen gắt (`bg-slate-900`, `bg-slate-950`, `bg-black`, `from-slate-950`).
- **Hero 3 tầng rõ ràng:** Tầng 1 (Tiêu đề + 2 CTA tiện ích `Mở Hộp Thư (.ics)` & `Xuất Ranking CSV`), Tầng 2 (Thanh chuyển 6 phân hệ HR), Tầng 3 (4 thẻ KPI `<AnimatedNumber>` trong `<StaggerGrid>`/`<StaggerItem>`).
- **Unslop toàn diện:** Không `<Sparkles>`, không `blur-2xl`/`blur-3xl`, không emoji thô (`⚡`, `💡`, `✓`, `⏳`), không chuỗi spec nội bộ (`S2.6`, `S2.8 - S2.10`, `S3.22`).

---

## 2. Danh sách Tiêu chí Nghiệm thu (`AC-HR-01` → `AC-HR-12`)

| Mã | Hạng mục | Tiêu chí kiểm tra chi tiết (UI / UX / Tech / A11y) | Cách xác minh |
| :--- | :--- | :--- | :--- |
| **AC-HR-01** | Hero Ocean-Blue 3 Tầng (`RoleHeroBanner`) | `hr-portal.tsx` dùng `<RoleHeroBanner gradientClassName="bg-gradient-to-br from-blue-700 via-sky-700 to-cyan-700">` thay cho div `blur-3xl`. Eyebrow dùng `<Briefcase>` Amber thay `<Sparkles>`. Tầng 1 đặt tiêu đề + 2 nút `Mở Hộp Thư (.ics)` và `Xuất Ranking CSV`; Tầng 2 đặt dải 6 tab chuyển nhanh; Tầng 3 đặt 4 KPI. | Kiểm tra trực quan đầu trang HR + Harness |
| **AC-HR-02** | KPI Motion & Tabular Numerals | 4 thẻ KPI Hero bọc trong `<StaggerGrid>`/`<StaggerItem>`, các giá trị `totalPublishedJobs`, `totalActivePipelineCandidates`, `totalAllFilled`, `store.emailOutbox.length` dùng `<AnimatedNumber>` + `tabular-nums`. Bộ đếm trên Kanban và thứ hạng/tiến độ bảng Hiệu chuẩn dùng `tabular-nums`. | Kiểm tra chuyển động & số liệu bảng |
| **AC-HR-03** | Chuyển phân hệ mượt (`MotionSection`) | Toàn bộ 6 phân hệ (`hr-kanban`, `hr-jobs`, `hr-calibration`, `hr-studio`, `hr-analytics`, `hr-logs`) và root của `JobSetupView` đều được bọc trong `<MotionSection>`, tôn trọng `prefers-reduced-motion`. | Bấm luân chuyển giữa 6 tab HR |
| **AC-HR-04** | Bảng Kanban 6 Vòng & State Machine Guard | Giữ nguyên kéo-thả `@dnd-kit/core`, `DroppableQuickStagePill`, kiểm tra nút *Kiểm tra Chốt tuyển Đồng thời* dùng `<ShieldCheck>` tông `sky` (không emoji `⚡`) và chỉ dẫn kéo-thả dùng `<ArrowRight>` (không emoji `💡`). Action *Xem Phiếu Chấm Hội Đồng* trên `RowSettingsMenu` dùng `tone: 'sky'` (không `violet`). | Kéo thả thẻ Kanban + bấm thử Guard & Row Menu |
| **AC-HR-05** | Bộ lọc Kanban chuẩn `AGENTS.md` | Chọn Job và lọc trạng thái dùng `ModernSelect` (cấm `<select>`). Ô tìm kiếm có icon `Search`, nút xóa `"X"`, Enter và nút `"Tìm kiếm"` màu `bg-amber-500`. | Thử tìm kiếm & lọc trên Kanban |
| **AC-HR-06** | Thiết kế Vị trí & Định biên (`JobSetupView`) | Nút chọn Ngưỡng Điểm Chuẩn dùng `bg-blue-600 text-white` (để `bg-amber-500` dành riêng cho Tìm kiếm). Trạng thái phiếu định biên dùng icon Lucide `<CheckCircle2>` và `<Clock>` thay cho `✓` và `⏳`. | Mở tab `Job & Định Biên` kiểm tra cột trái & phải |
| **AC-HR-07** | Khóa Cấu hình Barem khi đã có Hồ sơ (`D02/D04`) | Khi Job đã có ứng viên (`jobApplicationsCount > 0`), các ô tên vòng, checkbox bật/tắt vòng, tên tiêu chí, trọng số và nút Lưu vòng / Lưu tiêu chí tự động khóa rõ ràng (`cursor-not-allowed`), tổng trọng số hiển thị `tabular-nums` (`= 100%`). | Chọn Job có ứng viên vs Job chưa có ứng viên |
| **AC-HR-08** | A11y Focus Ring & Button Hygiene | Ô nhập tên vòng tuyển dụng (`job-setup-view.tsx`) và các ô input tiêu chí có `focus:outline-none focus:ring-2 focus:ring-blue-500/20`. Nút xóa tiêu chí có `aria-label`. Mọi `<button>` có `type=` và `cursor-pointer`/`disabled:cursor-not-allowed`. | Nhấn `Tab` duyệt form JobSetupView + Harness (`a11y-focus-ring`, `a11y-button-pointer`) |
| **AC-HR-09** | Bảng Hiệu chuẩn Điểm (`hr-calibration`) | Thanh tìm kiếm Amber + `ModernSelect` lọc trạng thái (`NEEDS_CALIB`, `CALIBRATED`, `KNOCKOUT`, `PASSED`, `BLIND_LOCK`) + nút `Đặt lại`. Bảng bọc trong `overflow-x-auto`, phân trang bằng `TablePagination` mặc định `10` dòng/trang. | Mở tab `Hiệu chuẩn`, thử tìm kiếm/lọc/phân trang |
| **AC-HR-10** | Kho Nhật ký Tuyển dụng (`hr-logs`) | `activity-log-archive.tsx` cho `scope === 'HR'` dùng đồng bộ gradient `from-blue-700 via-sky-700 to-cyan-700` qua `RoleHeroBanner` (không `blur-2xl`, không tím). | Mở tab `Kho Nhật Ký` trong cổng HR |
| **AC-HR-11** | Zero Purple & Clean Terminology | Toàn bộ `hr-portal.tsx` và `job-setup-view.tsx` có 0 class `violet-*`/`purple-*`, 0 `<Sparkles>`, 0 emoji UI, 0 chuỗi spec nội bộ (`S2.6`, `S2.8`, `S3.22`). | Harness (`unslop-no-purple-slop`, `unslop-no-emoji-icons`, `unslop-no-stale-db-or-jargon`) |
| **AC-HR-12** | Cổng Tự động Harness, Build FE & Test BE | Tất cả lệnh `npm run harness:admin`, `npm run harness:hr`, `npm run build --prefix frontend` (`tsc -b && vite build`), `npm test --prefix backend` (`jest`) đều thoát mã `0` với 0 lỗi. | Chạy CLI và đối chiếu kết quả thực tế |
| **AC-HR-13** | Đối sánh JD–CV Minh bạch, Talent Pool & Email Preview *(Chặng 2–4)* | Hồ sơ 360° hiển thị điểm khớp `matchScore`, 4 thanh thành phần, badge kỹ năng Khớp (xanh) / Thiếu (vàng-đỏ), cảnh báo `LOW_TEXT_SCAN` cho CV ảnh scan; tab `hr-talent-pool` tìm ứng viên theo kỹ năng/kinh nghiệm; mọi thao tác gửi thư mời `.ics`/Offer/từ chối mở `EmailPreviewDialog` cho HR xác nhận trước khi gửi thật. | Chặng 2 & Chặng 4: kiểm thử trên CV PDF 2 cột, DOCX & CV ảnh scan |

---

## 3. Kịch bản Kiểm thử Thủ công trên Trình duyệt (Dành cho Chủ đồ án)

1. Đăng nhập với tài khoản HR: `hr@ats.local` / `Password@123`.
2. **Hero Ocean-Blue 3 tầng:** Kiểm tra dải màu xanh dương–cyan (không tím, không đen gắt), cụm 2 nút `Mở Hộp Thư (.ics)` / `Xuất Ranking CSV`, thanh chuyển 6 phân hệ và 4 thẻ KPI chạy số mượt.
3. **Bảng Kanban (`hr-kanban`):** Kéo thả 1 ứng viên hợp lệ và 1 trường hợp nhảy cóc để kiểm tra Guard Modal; mở `Cài đặt` trên thẻ ứng viên kiểm tra màu menu sạch sẽ; bấm `Kiểm tra Chốt tuyển Đồng thời` (icon khiên, không emoji).
4. **Job & Định Biên (`hr-jobs`):** Kiểm tra nút tìm kiếm Amber, trạng thái phiếu dùng icon `<CheckCircle2>`/`<Clock>`, ngưỡng điểm chuẩn màu xanh dương `bg-blue-600`, và nhấn `Tab` qua các ô cấu hình vòng/tiêu chí để kiểm tra viền focus.
5. **Hiệu chuẩn & Kho Nhật Ký (`hr-calibration`, `hr-logs`):** Kiểm tra bảng hiệu chuẩn xếp hạng + phân trang 10 dòng và banner đồng bộ xanh Ocean-Blue ở Kho Nhật Ký.

---

## 4. Phê duyệt Nghiệm thu (User Sign-Off)

- **Role đang nghiệm thu:** `HR` (Role 2 / 5)
- **Người duyệt:** Chủ đồ án
- **Trạng thái:** `[ ] Chờ duyệt` · `[ ] OK — Chuyển sang Role 3 (HIRING_MANAGER)` · `[ ] Cần chỉnh sửa thêm`
- **Ghi chú phản hồi (nếu có):**
  - ...
