# Feature Spec 005 — Giao diện Multi-Portal 5 Role (`Luminous UI/UX Pro Max`), Tra cứu Công khai, Analytics & Tích hợp Full-Stack

**Ưu tiên:** P1 · **Phụ thuộc:** 001–004 · **Trạng thái:** Approved (V2.1 — Luminous Multi-Portal & Full-Stack Blueprint)

## 1. Kiến trúc Đa Giao diện theo Vai trò (5 Role-Dedicated Portals)

Hệ thống tách biệt hoàn toàn thành **Màn hình Xác thực (`/login` & `/register`)**, **Trang Tra cứu Công khai (`/track/:token`, `/careers`)** và **5 Portal độc lập** khớp 100% với `ROLE_NAV_CONFIG` trong `frontend/src/components/animate-ui/animated-sidebar.tsx`:

| Role | Tên Portal & Hero Luminous Gradient | Bộ Menu Điều hướng Riêng (`ROLE_NAV_CONFIG`) | Bản sắc Nghiệp vụ (`Role Identity Signature`) |
| :--- | :--- | :--- | :--- |
| **`ADMIN`** | **Admin Command Center**<br/>*(from-indigo-600 via-violet-600 to-blue-600)* | 1. `admin-overview`: Tổng quan & Ma trận RBAC<br/>2. `admin-users`: Quản trị Tài khoản (IAM)<br/>3. `admin-departments`: Cơ cấu Phòng ban & Trưởng bộ phận<br/>4. `admin-governance`: Giám sát Chiến dịch & Hồ sơ<br/>5. `admin-audit`: Nhật ký Audit & Sao lưu Hệ thống | Trung tâm Quản trị Hệ thống, IAM & RBAC toàn cục; giám sát ACID logs & chiến dịch. |
| **`HIRING_MANAGER`** | **Department Hiring Workspace**<br/>*(from-emerald-600 via-teal-600 to-cyan-600)* | 1. `hm-offers`: Hàng đợi Duyệt Offer *(Mặc định)*<br/>2. `hm-requisitions`: Yêu cầu Định biên (Requisitions)<br/>3. `hm-pipeline`: Tiến độ Tuyển dụng<br/>4. `hm-calibration`: Calibration Phòng ban ($\Delta \ge 2.0$)<br/>5. `hm-studio`: Chấm điểm Phỏng vấn | Cockpit Định biên & Ngân sách phòng ban; thiết kế trọng số Barem $\sum w_i = 100\%$ (`S2.7`) & duyệt Offer (`D11`). |
| **`HR`** | **HR Recruitment Operations Hub**<br/>*(from-blue-600 via-indigo-600 to-cyan-600)* | 1. `hr-kanban`: Bảng Kanban Tuyển dụng *(Mặc định)*<br/>2. `hr-jobs`: Duyệt Định biên & Thiết kế Job<br/>3. `hr-calibration`: So sánh & Họp Calibration<br/>4. `hr-studio`: Xem Phiếu Chấm & Blind Lock<br/>5. `hr-analytics`: Phễu & Time-to-Hire Dashboard | Trung tâm Điều phối Tuyển dụng: Kanban `@dnd-kit`, State Machine Guard, Thẩm định CV 360°, đặt lịch `.ics` & Calibration. |
| **`INTERVIEWER`** | **Interviewer Evaluation Studio**<br/>*(from-violet-600 via-indigo-600 to-purple-600)* | 1. `int-schedule`: Lịch Phỏng vấn Được giao *(Mặc định)*<br/>2. `int-studio`: Split-Screen Scorecard Studio<br/>3. `int-rubric`: Barem & Lịch sử Phiếu chấm | Trung tâm Chấm điểm Độc lập: Blind Lock (`D10`), chia đôi CV PDF + Scorecard bước `0.5`, cảnh báo điểm liệt $\le 1.5$, khóa bất biến (`D06`). |
| **`CANDIDATE`** | **Candidate Career & Tracking Portal**<br/>*(from-sky-600 via-indigo-600 to-blue-600)* | 1. `cand-jobs`: Khám phá Việc làm (Careers) *(Mặc định)*<br/>2. `cand-applications`: Đơn Ứng tuyển của Tôi<br/>3. `cand-track`: Tra cứu Mã Magic Link | Cổng Trải nghiệm Ứng viên: Sàn việc làm, nộp CV PDF chống trùng (`D09`), theo dõi tiến độ 4 bước & tra cứu an toàn (`D15`). |

---

## 2. User Stories & Acceptance Scenarios

### US1 (P1) — Màn hình Đăng nhập & Đăng ký Luminous (`/login` & `/register`) — Xác thực Thực sự
- **S5.1** — *Given* người dùng chưa đăng nhập, *When* mở ứng dụng, *Then* hiển thị màn hình Split-Screen Auth theo chuẩn **Luminous UI** (cấm `bg-slate-950`/`bg-slate-900`/`bg-black`):
  - Bên trái: Khung giới thiệu hệ thống **Internal Enterprise ATS** dùng nền gradient sáng (`from-indigo-600 via-violet-600 to-blue-600`) với 4 trụ cột nghiệp vụ và bảng tra cứu tài khoản mẫu (`admin@ats.local`, `hm.eng@ats.local`, `hr@ats.local`, `int1@ats.local`, `int2@ats.local`, `tuan.nguyen@dev.vn`, mật khẩu chung `Password@123`) — chỉ hiển thị tham khảo/copy, **không cho vào thẳng không cần đăng nhập**.
  - Bên phải: Biểu mẫu chuyển đổi mượt mà giữa **"Đăng nhập"** và **"Đăng ký tài khoản mới"** bằng `AnimatedTabs` (`layoutId`).
- **S5.2** — *Given* người dùng đăng ký tài khoản mới hoặc đăng nhập hợp lệ, *Then* hệ thống lưu phiên đăng nhập (`accessToken` / `sessionUserId`) và chuyển vào **đúng Portal riêng của Role được gán**. Trên Header/Sidebar **tuyệt đối không có nút đổi nhanh Role (`No Quick Role Switcher`, khớp S1.5)** — muốn đổi Role bắt buộc phải Đăng xuất và Đăng nhập bằng tài khoản khác.

### US2 (P1) — Giao diện Riêng cho từng Role & Chuẩn Tương tác Thống nhất
- **S5.3 (`ADMIN` Portal):** Admin quản lý tài khoản nhân sự (thêm/sửa Role/bật-tắt `ACTIVE`/`INACTIVE`), quản lý phòng ban (`departments`), gán `Hiring Manager`, giám sát chiến dịch tuyển dụng và tra cứu toàn bộ nhật ký kiểm toán (`application_logs`).
- **S5.4 (`HIRING_MANAGER` Portal):** Hiring Manager có Hàng đợi Duyệt Offer riêng biệt (`OFFER`), bấm Phê duyệt hoặc Từ chối (mở qua `AnimatedSpringDialog`) để mở khóa HR chốt `HIRED`; tạo `Job Requisition` kèm cấu hình Barem trọng số $\sum w_i = 100\%$; tham gia Calibration & chấm phỏng vấn phòng mình.
- **S5.5 (`HR` Portal & Kéo-thả Kanban `@dnd-kit/core`):** HR kéo-thả trực tiếp thẻ ứng viên giữa các cột Kanban hoặc chuyển vòng qua modal cô lập. Nếu vi phạm State Guard, thẻ quay về cột cũ và bật `GuardAlertDialog` rung ngang. Thao tác thẩm định CV 360° (`D19`), thiết lập Job/Barem (`job-setup-view.tsx`) và đặt lịch `.ics` đều mở qua `AnimatedSpringDialog` theo chuẩn Admin Pro Max.
- **S5.6 (`INTERVIEWER` Portal & Split-Screen Studio):** Interviewer chỉ thấy các buổi phỏng vấn được phân công; trong Split-Screen Studio, nửa trái xem CV PDF thật + trạng thái Blind Lock, nửa phải là thanh trượt Scorecard bước `0.5` với `AnimatedScoreTicker` nhảy điểm $S$ và đổi màu đỏ khi chạm ngưỡng Điểm liệt ($\le 1.5$).
- **S5.7 (`CANDIDATE` Portal):** Ứng viên đăng nhập/đăng ký xem danh sách Job `PUBLISHED`, nộp CV PDF (tự điền thông tin tài khoản, quét trùng `D09`), xem tiến trình 4 bước của các đơn đã nộp và tra cứu bằng `tracking_token`.

### US3 (P1) — Tra cứu Công khai Không Lộ Thông tin Nội bộ (`D15`)
- **S5.8 (Tra cứu bằng `tracking_token` hợp lệ):** *Given* ứng viên hoặc khách vãng lai mở `/track/:token` (hoặc nhập mã `tracking_token` trên tab Tra cứu), *When* gửi yêu cầu `GET /api/public/track/:token`, *Then* chỉ hiển thị tên Job, tên ứng viên và nhãn thân thiện (`D15`: *"Đang xem xét hồ sơ"*, *"Mời phỏng vấn"* + giờ/link phỏng vấn nếu có, *"Đề nghị nhận việc"*, *"Trúng tuyển"*, *"Đã có kết quả"*), tuyệt đối không lộ tên vòng nội bộ, điểm tổng $S$, nhận xét giám khảo hay lý do loại chi tiết.
- **S5.9 (Token không tồn tại):** *Given* nhập mã token sai hoặc không tồn tại, *When* tra cứu, *Then* hiển thị trạng thái rỗng/cảnh báo thân thiện theo mã `TRACKING_TOKEN_NOT_FOUND` (`HTTP 404`), không làm sập trang.

### US4 (P2) — Analytics Dashboard: Historical Funnel & Time-to-Hire (`D17`)
- **S5.10 (Historical Conversion Funnel):** *Given* `ADMIN`, `HR` hoặc `HIRING_MANAGER` (chỉ dữ liệu phòng ban mình) mở Dashboard Analytics, *When* lọc theo `Job` hoặc `Department`, *Then* hiển thị biểu đồ Phễu chuyển đổi dựa trên **`DISTINCT application_id` từng bước vào mỗi vòng trong `application_logs`** (bao gồm cả đơn sau đó chuyển sang `REJECTED`), kèm tỷ lệ % chuyển đổi giữa các vòng.
- **S5.11 (Average Time-to-Hire & KPI Sức khỏe Tuyển dụng):** *Given* có đơn đã đạt `HIRED`, *When* xem Analytics Dashboard, *Then* hiển thị số ngày trung bình từ `applications.applied_at` đến `application_logs(HIRED).created_at` (dùng `tabular-nums`), tỷ lệ hoàn tất định biên (`filledCount / headcount`), số ca chờ Calibration ($\Delta \ge 2.0$) và biểu đồ trực quan (`recharts`).

### US5 (P1) — Chuẩn hóa UI Pro Max & Kết nối Full-Stack API Thật
- **S5.12 (Đồng bộ 100% Chuẩn Admin cho HR Hub):** `HR` Portal (`hr-portal.tsx`, `job-setup-view.tsx`) sử dụng Luminous Blue/Indigo gradient, 100% modal qua `AnimatedSpringDialog`, thanh tìm kiếm nút Amber (`bg-amber-500`), bộ lọc `ModernSelect` + nút đặt lại `RotateCcw`, và `TablePagination` mặc định 10 dòng/trang trên mọi bảng/danh sách.
- **S5.13 (Kết nối Full-Stack NestJS API):** Toàn bộ 5 Portal và trang công khai gọi API thật tới Backend (`/api/*`) qua Axios + TanStack Query (kèm Bearer JWT & `vite.config.mjs` proxy), hiển thị thông báo tiếng Việt chuẩn qua `src/lib/errors.ts`, và xem CV PDF thật qua `/api/applications/:id/resume` / `/uploads/*.pdf`.

---

## 3. Functional Requirements (UI & System Standards)
- **FR-501 (Zero Harsh Black Policy):** Cấm dùng `bg-slate-900`, `bg-slate-950`, `bg-black`, `from-slate-950` cho Hero Banner, Sidebar, nút chính, filter pill hoặc modal backdrop tự chế.
- **FR-502 (100% Isolated Action Modals):** Mọi thao tác Tạo/Sửa/Phê duyệt/Từ chối/Chuyển vòng/Chấm điểm/Calibration/Cấu hình phải mở trong `AnimatedSpringDialog` (`guard-dialog.tsx`), cấm form bung inline trên bảng/danh sách.
- **FR-503 (Chuẩn Tìm kiếm, Lọc & Phân trang 10):** Mọi bảng/danh sách phải có Search input + nút `Tìm kiếm` Amber (`bg-amber-500 text-slate-950 font-extrabold`), bộ lọc `ModernSelect` (`modern-select.tsx`) và phân trang `TablePagination` (`table-pagination.tsx`, mặc định `pageSize = 10`, hỗ trợ `10/20/50`).
- **FR-504 (Đọc CV PDF & Chấm điểm An toàn):** Mọi điểm số, trọng số `%`, độ lệch $\Delta$, định biên hiển thị `tabular-nums`; tôn trọng `prefers-reduced-motion`; Frontend không tự bỏ qua guard của Backend.
