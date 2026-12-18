# Acceptance Specification — Role 5: CANDIDATE & Public Careers/Tracking (`candidate-portal.tsx`)

> **Phạm vi nghiệm thu:** Cổng Trải nghiệm Ứng viên, Sàn Việc Làm Công Khai (`/careers`, `/jobs/:id`) và Trang Tra Cứu Hồ Sơ Công Khai (`/track/:token`), trọng tâm tại [candidate-portal.tsx](file:///d:/LapTrinh/DoAn/frontend/src/components/portals/candidate-portal.tsx) và các public routes liên quan.
> **Chặng triển khai hoàn thiện UI Craft:** **Chặng 4 (`16/01 – 31/01/2027`)** — *Hiện tại đã có đặc tả tiêu chí nghiệm thu làm đích khóa cứng cho Harness.*

---

## 1. Nhận diện vai trò & Hallmark (`[CANDIDATE]`)

- **Bản sắc màu (Executive Sky → Indigo → Blue · Zero-Purple):** Hero Banner dùng `<RoleHeroBanner gradientClassName="bg-gradient-to-br from-sky-600 via-indigo-600 to-blue-600">`, **xóa sạch sắc tím (`violet-*`, `purple-*`)** và màu đen gắt (`bg-slate-900`, `bg-slate-950`, `bg-black`).
- **Tách bạch CTA:** Nút hành động chính (Nộp hồ sơ, Liên kết mã tra cứu, Đồng ý Offer) dùng Sky/Blue (`bg-sky-600 hover:bg-sky-700 text-white` hoặc `bg-emerald-600` cho Đồng ý Offer); màu Amber (`bg-amber-500 text-slate-950`) chỉ dành cho nút `"Tìm kiếm"`.
- **Bảo mật tuyệt đối `D15` & OWASP ASVS V4:** Tra cứu công khai `/track/:token` hoạt động không cần đăng nhập và **tuyệt đối không hiển thị nút chọn nhanh làm lộ `trackingToken` của ứng viên khác**.

---

## 2. Danh sách Tiêu chí Nghiệm thu (`AC-CAND-01` → `AC-CAND-12`)

| Mã | Hạng mục | Tiêu chí kiểm tra chi tiết (UI / UX / Tech / A11y / Security) | Cách xác minh |
| :--- | :--- | :--- | :--- |
| **AC-CAND-01** | Hero Sky-Blue-Indigo (`RoleHeroBanner`) | Thay hero thủ công, `<Sparkles>` và blob mờ bằng `<RoleHeroBanner gradientClassName="bg-gradient-to-br from-sky-600 via-indigo-600 to-blue-600">` với icon nghiệp vụ (`Briefcase` / `FileSearch`). | Kiểm tra đầu trang + Harness (`role-hallmark-gradient`) |
| **AC-CAND-02** | KPI Motion & Tabular Numerals | Các thẻ đếm việc làm đang mở, đơn đã nộp, lịch phỏng vấn sắp tới bọc trong `<StaggerGrid>`/`<StaggerItem>` dùng `<AnimatedNumber>` + `tabular-nums`. | Kiểm tra DOM & Harness (`taste-tabular-nums`) |
| **AC-CAND-03** | Chuyển phân hệ mượt (`MotionSection` & `AnimatedTabsList`) | 3 phân hệ (`cand-jobs`, `cand-applications`, `cand-track`) bọc `<MotionSection>`, bộ chuyển tab con dùng `<AnimatedTabsList>` hỗ trợ `useReducedMotion()`. | Luân chuyển tab & Harness (`motion-primitives-used`) |
| **AC-CAND-04** | Public Routes Không Cần Đăng Nhập (`/careers`, `/jobs/:id`, `/track/:token`) | Khách vãng lai chưa đăng nhập mở thẳng `/careers`, `/jobs/:id` và `/track/<uuid>` mà không bị đẩy sang `/login`. | Mở URL trực tiếp trên tab ẩn danh |
| **AC-CAND-05** | Sàn Việc Làm chuẩn Search Amber + `ModernSelect` + `TablePagination` | Danh sách vị trí gọi thật `GET /api/public/jobs`, có ô tìm kiếm + nút vàng `bg-amber-500`, lọc phòng ban bằng `ModernSelect` + nút đặt lại `RotateCcw`, phân trang `TablePagination` (`pageSize = 10`). | Tìm kiếm, lọc và phân trang trên `/careers` |
| **AC-CAND-06** | Modal Nộp CV PDF/DOCX Thật (`AnimatedSpringDialog`, `D21`) | Bắt buộc chọn tệp thật `.pdf` hoặc `.docx` ($\le 5$ MB) — **xóa hoàn toàn fallback điền sẵn tên file giả** và **không nhét Base64 PDF vào `localStorage`**. Hiển thị tiến trình gửi `isPending`, cấp `trackingToken` (có nút copy) và báo rõ mã lỗi `APPLY_DUPLICATE_JOB` / `APPLY_INVALID_FILE`. | Nộp thử PDF 2 cột, DOCX, file `.html` giả PDF & nộp trùng Job |
| **AC-CAND-07** | Tra Cứu Công Khai Thuần `D15` (0 Rò Rỉ Dữ Liệu Nội Bộ) | Trang `/track/:token` & tab `cand-track` **xóa hoàn toàn danh sách nút lộ token của các ứng viên khác**, chỉ gọi `GET /api/public/track/:token`, chỉ hiển thị nhãn thân thiện (*Đang xem xét hồ sơ*, *Mời phỏng vấn*, *Đề nghị nhận việc*, *Trúng tuyển*, *Đã có kết quả*), tuyệt đối không lộ `stageCode` nội bộ, điểm $S$, nhận xét giám khảo, `offerSalary` hay lý do từ chối. | Kiểm tra DOM + Network payload của `/track/:token` |
| **AC-CAND-08** | Đơn Của Tôi & Liên Kết Hồ Sơ Ẩn Danh (`GET /applications/mine` & `POST /applications/claim`) | Khi đã đăng nhập `CANDIDATE`, tải danh sách đơn chính chủ từ PostgreSQL (`candidate.userId === currentUser.id`); cung cấp modal `AnimatedSpringDialog` nhập `trackingToken` để liên kết hồ sơ đã nộp ẩn danh vào tài khoản. | Nộp ẩn danh $\to$ Đăng nhập `tuan.nguyen@dev.vn` $\to$ Claim token thành công |
| **AC-CAND-09** | Phản Hồi Offer Thật Trên PostgreSQL (`ACCEPTED` / `DECLINED`) | Chỉ hiển thị mức lương Offer & 2 nút **Đồng ý nhận việc** / **Từ chối Offer** khi đơn ở vòng `OFFER` và đã có `offerApprovalStatus === APPROVED`; thao tác gọi thật `POST /api/applications/:id/offer-response`, giữ nguyên trạng thái sau F5. | Bấm Đồng ý/Từ chối Offer rồi bấm F5 kiểm chứng |
| **AC-CAND-10** | Zero Emoji / Zero Purple / Zero Stale Jargon | `0` class `violet-*`/`purple-*`, `0` `<Sparkles>`, `0` `blur-2xl`/`blur-3xl`, `0` emoji thô, `0` chuỗi `"Magic Link"` (thay bằng `"Mã tra cứu hồ sơ"`). | Harness (`unslop-*`) |
| **AC-CAND-11** | A11y Focus Ring, Button Hygiene & Responsive Mobile | Toàn bộ form nhập liệu có `focus:ring-2 focus:ring-sky-500/20`, mọi `<button>` có `type=` và `cursor-pointer`; hiển thị gọn gàng không tràn ngang trên mobile `375px`. | Kiểm tra responsive DevTools + Harness (`a11y-*`) |
| **AC-CAND-12** | Cổng Tự Động Harness, Build FE & Playwright E2E | `npm run harness:candidate` (0 violations, 15/15 rules), `npm run build --prefix frontend`, và kịch bản Playwright Public Apply + Claim + Track đều PASS. | Chạy CLI và đối chiếu log |

---

## 3. Kịch bản Kiểm thử Thủ công (Chủ đồ án)

1. Mở ẩn danh tại `/careers` (không đăng nhập) $\to$ chọn 1 Job đang mở $\to$ nộp 1 tệp CV PDF 2 cột thật $\to$ copy mã `trackingToken` nhận được.
2. Mở thẳng `/track/<trackingToken>` xác nhận chỉ hiện nhãn thân thiện `D15` và **không** thấy bất kỳ token nào của ứng viên khác.
3. Đăng nhập tài khoản mẫu `tuan.nguyen@dev.vn` / `Password@123` $\to$ kiểm tra danh sách đơn chính chủ từ PostgreSQL và phản hồi Offer thật (F5 không mất trạng thái).

---

## 4. Phê duyệt Nghiệm thu (User Sign-Off)

- **Role đang nghiệm thu:** `CANDIDATE` (Role 5 / 5) · **Mục tiêu hoàn thiện:** Chặng 4 (`16/01 – 31/01/2027`)
- **Trạng thái:** `[x] Đã chốt đặc tả tiêu chí` · `[ ] Đã triển khai & PASS Harness` · `[ ] Chủ đồ án duyệt`
