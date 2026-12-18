# Acceptance Specification — Role 4: INTERVIEWER (`interviewer-portal.tsx` & `evaluation-studio.tsx`)

> **Phạm vi nghiệm thu:** Cổng Hội đồng Chấm điểm Độc lập & Phòng Chấm điểm Chia đôi (`INTERVIEWER`), gồm [interviewer-portal.tsx](file:///d:/LapTrinh/DoAn/frontend/src/components/portals/interviewer-portal.tsx) và [evaluation-studio.tsx](file:///d:/LapTrinh/DoAn/frontend/src/components/portals/evaluation-studio.tsx).
> **Chặng triển khai hoàn thiện UI Craft:** **Chặng 4 (`16/01 – 31/01/2027`)** — *Hiện tại đã có đặc tả tiêu chí nghiệm thu làm đích khóa cứng cho Harness.*

---

## 1. Nhận diện vai trò & Hallmark (`[INTERVIEWER]`)

- **Bản sắc màu (Executive Teal → Cyan → Sky · Zero-Purple):** Hero Banner dùng `<RoleHeroBanner gradientClassName="bg-gradient-to-br from-teal-700 via-cyan-700 to-sky-700">`, **xóa sạch toàn bộ sắc tím (`violet-*`, `purple-*`)** và màu đen gắt (`bg-slate-900`, `bg-slate-950`, `bg-black`).
- **Tách bạch CTA:** Nút hành động chính (Mở phòng chấm điểm, Nộp phiếu bất biến) dùng Teal (`bg-teal-600 hover:bg-teal-700 text-white`); màu Amber (`bg-amber-500 text-slate-950`) chỉ dành cho nút `"Tìm kiếm"`.
- **An toàn thông tin chống thiên kiến:** Tuyệt đối **không hiển thị `salaryRange`, `offerSalary`**, hay điểm của đồng nghiệp trước khi 100% hội đồng khóa phiếu (`D10` — kiểm chứng bằng cả UI lẫn F12 Network).

---

## 2. Danh sách Tiêu chí Nghiệm thu (`AC-INT-01` → `AC-INT-12`)

| Mã | Hạng mục | Tiêu chí kiểm tra chi tiết (UI / UX / Tech / A11y / Security) | Cách xác minh |
| :--- | :--- | :--- | :--- |
| **AC-INT-01** | Hero Teal-Cyan-Sky (`RoleHeroBanner`) | Thay khung hero tím (`violet/purple`), `<Sparkles>` và đốm `blur-2xl` bằng `<RoleHeroBanner gradientClassName="bg-gradient-to-br from-teal-700 via-cyan-700 to-sky-700">` với icon nghiệp vụ (`ClipboardCheck` / `ShieldCheck`). | Kiểm tra đầu trang + Harness (`role-hallmark-gradient`, `unslop-no-purple-slop`) |
| **AC-INT-02** | KPI Motion & Tabular Numerals | Các thẻ KPI lịch phỏng vấn (Chờ chấm / Đã khóa phiếu / Tổng hội đồng) nằm trong `<StaggerGrid>`/`<StaggerItem>` dùng `<AnimatedNumber>` + `tabular-nums`. Toàn bộ điểm số ($S$, $\bar P_i$, $\Delta_i$, trọng số `%`) bật `tabular-nums`. | Kiểm tra DOM & Harness (`taste-tabular-nums`) |
| **AC-INT-03** | Chuyển phân hệ mượt (`MotionSection` & `AnimatedTabsList`) | 3 phân hệ (`int-schedule`, `int-studio`, `int-rubric`) bọc trong `<MotionSection>` và các bộ chuyển tab nội bộ dùng `<AnimatedTabsList>` có `layoutId`, tôn trọng `prefers-reduced-motion`. | Chuyển tab & Harness (`motion-primitives-used`) |
| **AC-INT-04** | Hàng đợi Lịch phỏng vấn chuẩn `AGENTS.md` | Gọi thật `GET /api/interviews/mine` qua TanStack Query (không hydrate toàn bộ Kanban). Có thanh tìm kiếm nút Amber (`bg-amber-500`), bộ lọc `ModernSelect` + nút đặt lại `RotateCcw`, và phân trang `TablePagination` (`pageSize = 10`). | Kiểm tra Network & giao diện bảng |
| **AC-INT-05** | Split-Screen Studio Xem CV PDF & DOCX Thật | Nửa trái tải CV qua API có xác thực `GET /api/applications/:id/resume/file` (render PDF qua `Blob URL` hoặc bản HTML đã sanitize cho DOCX; hiện banner cảnh báo nếu `LOW_TEXT_SCAN`). Không gọi `/uploads/*` công khai. | Mở phòng chấm với cả CV PDF 2 cột, DOCX & CV ảnh scan |
| **AC-INT-06** | Phiếu Chấm Bước `0.5`, 4 Mức Khuyến Nghị & Số Nhảy `AnimatedScoreTicker` | Nửa phải dùng `@radix-ui/react-slider` bước `0.5` (`1.0–5.0`), tính điểm cá nhân bằng số nguyên nửa điểm thống nhất với Backend (`scoring.engine.ts`), hỗ trợ đủ 4 mức `Recommendation` (`STRONG_HIRE`, `HIRE`, `NO_HIRE`, `STRONG_NO_HIRE`), đổi màu đỏ ngay khi tiêu chí Knock-out $\le 1.5$. | Kéo thanh trượt & đối chiếu điểm số tính tay |
| **AC-INT-07** | Full-Panel Blind Lock & Kiểm Chứng F12 Network (`D10`) | Khi mới 1/2 giám khảo nộp phiếu, UI hiển thị trạng thái khóa chéo (`<Lock>` Lucide, không emoji `🔒`), và kiểm tra F12 Network xác nhận API **không trả về** điểm hay nhận xét của giám khảo còn lại. Khi 100% hội đồng khóa phiếu, tự mở bảng tổng hợp qua SSE/refetch. | Demo song song 2 trình duyệt `int1@ats.local` & `int2@ats.local` + F12 Network |
| **AC-INT-08** | Khóa Phiếu Bất Biến Qua `AnimatedSpringDialog` (`D06`) | Nút `"Xác nhận khóa phiếu chấm"` mở hộp thoại `AnimatedSpringDialog` có trạng thái `isPending` chống double-submit, gọi thật `POST /api/interviews/:id/evaluations`; sau khi nộp chuyển chế độ chỉ đọc vĩnh viễn. | Nộp phiếu & kiểm tra không thể sửa sau F5 |
| **AC-INT-09** | Ẩn Tuyệt Đối Thông Tin Lương & Dữ Liệu Phòng Ban Khác | Không hiển thị `salaryRange`, `offerSalary` hay ứng viên không thuộc hội đồng được phân công trên bất kỳ tab nào của Interviewer. | Kiểm tra UI & Network payload |
| **AC-INT-10** | Zero Emoji / Zero Purple / Zero Sparkles / Zero Blur Blobs | Thay toàn bộ emoji (`🔒`, `🔓`, `⏳`, `✓`, `📄`, `⚠️`) bằng icon `lucide-react`; `0` class `violet-*`/`purple-*`, `0` `<Sparkles>`, `0` `blur-2xl`/`blur-3xl`. | Harness (`unslop-*`) |
| **AC-INT-11** | A11y Focus Ring, Button Hygiene & Responsive | Toàn bộ `<input>`/`<textarea>` nhận xét có `focus:ring-2 focus:ring-teal-500/20`, mọi `<button>` có `type=` và `cursor-pointer`; màn hình chia đôi xếp dọc gọn trên tablet/mobile (`< 1024px`). | Phím `Tab` + Harness (`a11y-*`) |
| **AC-INT-12** | Cổng Tự Động Harness, Build FE & Unit/E2E Tests | `npm run harness:interviewer` (0 violations, 15/15 rules), `npm run build --prefix frontend`, và kịch bản Playwright Interviewer đều PASS. | Chạy CLI và đối chiếu log |

---

## 3. Kịch bản Kiểm thử Thủ công (Chủ đồ án & Demo 60 giây)

1. Mở 2 cửa sổ ẩn danh đăng nhập đồng thời `int1@ats.local` và `int2@ats.local` (mật khẩu `Password@123`).
2. Vào **Phòng Chấm Điểm Chia Đôi** của cùng 1 ứng viên đang ở vòng `INTERVIEW`, mở **F12 → Network**.
3. Cho `int1` chấm và khóa phiếu; tải lại phía `int2` xác nhận giao diện lẫn phản hồi JSON API **hoàn toàn không chứa điểm của `int1`**.
4. Cho `int2` chấm lệch $\Delta \ge 2.0$ và khóa phiếu $\to$ xác nhận cả hai phía mở bảng tổng hợp điểm $S$, hiển thị cảnh báo lệch điểm hiệu chuẩn và khóa sửa vĩnh viễn.

---

## 4. Phê duyệt Nghiệm thu (User Sign-Off)

- **Role đang nghiệm thu:** `INTERVIEWER` (Role 4 / 5) · **Mục tiêu hoàn thiện:** Chặng 4 (`16/01 – 31/01/2027`)
- **Trạng thái:** `[x] Đã chốt đặc tả tiêu chí` · `[ ] Đã triển khai & PASS Harness` · `[ ] Chủ đồ án duyệt`
