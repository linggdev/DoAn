# Feature Spec 005 — Giao diện Multi-Portal 5 Role (`Executive Zero-Purple UI`), Public Tracking, Analytics & Full-Stack SPA

**Ưu tiên:** P1 · **Phụ thuộc:** 001–004, 007 · **Chặng thực thi:** Chặng 3 (Analytics SQL + Excel Export + SSE) & Chặng 4 (React Router v7, TanStack Query v5, tách monolith, UI Craft 5/5 vai trò & 0 lỗi Harness) · **Trạng thái:** Approved (V3 — Executive Zero-Purple & 100% Full-Stack)

## 1. Kiến trúc Routing & 5 Cổng Vai Trò Độc Lập (`react-router-dom` v7)

Hệ thống phân tách rạch ròi thành **Public Routes (KHÔNG yêu cầu đăng nhập)** và **5 Role Portals (Code-Split `React.lazy`, Initial Chunk `< 350 KB`)** tuân thủ tuyệt đối bảng màu **Executive Zero-Purple & Zero Harsh Black**:

### 1.1. Public Routes (Truy cập tự do không cần Login)
- `/` & `/careers`: Sàn tin tuyển dụng công khai (`GET /api/public/jobs`), lọc theo phòng ban/từ khóa, nộp CV `.pdf`/`.docx` thật, nhận mã tra cứu `trackingToken`.
- `/jobs/:id`: Chi tiết vị trí tuyển dụng công khai (ẩn điểm ngưỡng, tiêu chí Barem & ngân sách nội bộ).
- `/track` & `/track/:token`: Trang tra cứu tiến độ thuần `D15` — **tuyệt đối không hiển thị danh sách nút chọn nhanh lộ `trackingToken` của ứng viên khác**, chỉ gọi `GET /api/public/track/:token`.
- `/login` & `/register`: Màn hình xác thực (đăng ký công khai chỉ tạo tài khoản `CANDIDATE`).

### 1.2. 5 Protected Role Portals (`RoleGuard` + `AppShell` + `AppErrorBoundary`)
| Role | Route & Hero Executive Gradient *(Zero-Purple)* | Bộ Menu Điều hướng (`ROLE_NAV_CONFIG`) | Bản sắc Nghiệp vụ (`Role Identity Signature`) |
| :--- | :--- | :--- | :--- |
| **`ADMIN`** | `/admin/*`<br/>`from-slate-700 via-slate-800 to-sky-800` | `admin-overview`, `admin-users`, `admin-departments`, `admin-governance`, `admin-audit` | Trung tâm Quản trị Hệ thống, IAM, RBAC & Nhật ký kiểm toán PostgreSQL (`audit_logs`). |
| **`HR`** | `/hr/*`<br/>`from-blue-700 via-sky-700 to-cyan-700` | `hr-kanban`, `hr-jobs`, `hr-talent-pool`, `hr-calibration`, `hr-studio`, `hr-analytics`, `hr-logs` | Trung tâm Điều phối Tuyển dụng: Kanban `@dnd-kit` (kèm `KeyboardSensor`), đối sánh JD–CV minh bạch, Kho Nhân Tài, Modal Xem Trước Email `.ics`, Calibration & Analytics. |
| **`HIRING_MANAGER`** | `/hm/*`<br/>`from-emerald-600 via-teal-600 to-cyan-600` | `hm-offers`, `hm-requisitions`, `hm-pipeline`, `hm-calibration`, `hm-studio`, `hm-logs` | Cockpit Định biên & Ngân sách phòng ban; Duyệt / Yêu cầu sửa / Thu hồi Offer (`OfferApprovalStatus`), theo dõi phễu & Calibration phòng ban. |
| **`INTERVIEWER`** | `/interviewer/*`<br/>`from-teal-700 via-cyan-700 to-sky-700` | `int-schedule`, `int-studio`, `int-rubric` | Trung tâm Hội đồng Chấm điểm Độc lập: Full-Panel Blind Lock (`D10`), Split-Screen xem CV PDF/DOCX song song Scorecard bước `0.5`, cảnh báo điểm liệt $\le 1.5$, ẩn hoàn toàn mức lương. |
| **`CANDIDATE`** | `/candidate/*`<br/>`from-sky-600 via-blue-700 to-indigo-700` | `cand-jobs`, `cand-applications`, `cand-track` | Cổng Trải nghiệm Ứng viên: Sàn việc làm, nộp CV PDF/DOCX, liên kết hồ sơ ẩn danh (`Claim`), phản hồi Offer (`ACCEPTED`/`DECLINED`) và tra cứu hồ sơ (`trackingToken`). |

---

## 2. User Stories & Acceptance Scenarios

### US1 (P1) — Xác thực & Không lưu Local-Only / Mật khẩu Plaintext
- **S5.1** — Trang `/login` & `/register` dùng nền Executive Steel-Slate-Sky (cấm `bg-slate-900`/`bg-slate-950`/`bg-black` và cấm `violet-*`/`purple-*`), hiển thị bảng tài khoản kiểm thử `@ats.local` chỉ để tham khảo/copy, **không cho vào thẳng không qua xác thực**.
- **S5.2** — Không có nút chuyển nhanh Role trên giao diện; mọi thao tác ghi đều gọi API thật qua `@tanstack/react-query` `useMutation` (khóa nút `isPending` chống double-submit, rollback minh bạch nếu API lỗi, **0 thao tác local-only**, **0 mật khẩu plaintext trong `localStorage`**). Axios interceptor tự động làm mới phiên qua `POST /api/auth/refresh` khi gặp `401` hoặc chuyển về `/login`.

### US2 (P1) — Giao diện Chuyên biệt 5 Vai trò & 3 Màn hình Nổi bật Hướng C+
- **S5.3 (`ADMIN`):** Quản trị IAM thật (`POST/PATCH/DELETE /api/users`, reset mật khẩu), Phòng ban (`POST/PATCH/DELETE /api/departments`), Giám sát chiến dịch & Kho Nhật ký kiểm toán thực từ PostgreSQL (`GET /api/audit-logs`, xuất CSV/JSON).
- **S5.4 (`HIRING_MANAGER`):** Hàng đợi Offer (Duyệt / Yêu cầu sửa có ghi chú / Thu hồi qua `AnimatedSpringDialog`), Đề xuất định biên kèm ngân sách phòng ban, Pipeline phòng ban, Calibration & chấm điểm khi tham gia hội đồng.
- **S5.5 (`HR`):**
  - Bảng Kanban `@dnd-kit` (hỗ trợ cả chuột & `KeyboardSensor`), hiển thị điểm khớp CV–JD (`matchScore`), nhãn `"Ứng viên cũ"`, trạng thái `LOW_TEXT_SCAN`, `cvReview`, cờ lệch điểm / điểm liệt / Offer; vi phạm guard bật `GuardAlertDialog` rung ngang.
  - **Ngăn Đối sánh JD–CV Minh bạch (`Candidate360Dialog`):** Hiển thị điểm tổng `0–100%`, 4 thanh điểm thành phần, badge xanh (khớp) / đỏ-vàng (thiếu), nút *"Phân tích lại CV"*, cảnh báo `LOW_TEXT_SCAN`, và form HR ghi đè quyết định sàng lọc.
  - **Tab Kho Nhân Tài (`hr-talent-pool`):** Tìm kiếm ứng viên theo kỹ năng chuẩn hóa & năm kinh nghiệm, xem lịch sử ứng tuyển, mời ứng tuyển vào vị trí mới.
  - **Modal Xem Trước & Xác Nhận Email (`EmailPreviewDialog`):** Hiển thị HTML nội dung thư + metadata tệp `.ics` cho HR chỉnh sửa/xác nhận trước khi gửi thật.
- **S5.6 (`INTERVIEWER`):** Split-Screen Studio tải CV thật qua `GET /api/applications/:id/resume/file` (PDF qua `Blob URL`, DOCX qua HTML đã sanitize) đặt song song Scorecard bước `0.5` với `AnimatedScoreTicker`; nút **Tải Biên Bản Hội Đồng (PDF)** hiển thị khi đã thoát Blind Lock (cho HR/HM/Admin).
- **S5.7 (`CANDIDATE`):** Xem danh sách đơn chính chủ (`GET /api/applications/mine`), hộp thoại liên kết đơn đã nộp ẩn danh bằng `trackingToken` (`POST /api/applications/claim`), và nút **Đồng ý / Từ chối Offer** thật trên PostgreSQL khi HM đã duyệt Offer.

### US3 (P1) — Tra cứu Công khai Thuận tiện & An Toàn (`D15`)
- **S5.8** — Mở thẳng `/track/:token` (không cần đăng nhập) chỉ hiển thị tên Job, tên ứng viên, timeline 5 bước thân thiện (*"Đang xem xét hồ sơ"*, *"Mời phỏng vấn"* + giờ/link, *"Đề nghị nhận việc"*, *"Trúng tuyển"*, *"Đã có kết quả"*), tuyệt đối không lộ tên vòng nội bộ, điểm số, nhận xét giám khảo, lương nội bộ hay lý do loại chi tiết.
- **S5.9** — Nhập token sai định dạng hoặc không tồn tại $\implies$ hiển thị trạng thái rỗng theo mã **`TRACK_NOT_FOUND`** (`HTTP 404`).

### US4 (P2) — Analytics Dashboard SQL + Excel Export & Realtime SSE (`D17`)
- **S5.10** — `AnalyticsDashboard` gọi thật `GET /api/analytics/funnel` & `GET /api/analytics/time-to-hire` (SQL Aggregation theo `DISTINCT application_id`, tôn trọng filter `jobId`/`departmentId` & scope phòng ban HM), vẽ biểu đồ bằng `recharts` và có nút **Xuất Báo Cáo Excel (`.xlsx`)** (`GET /api/analytics/export.xlsx`).
- **S5.11** — Kết nối **Realtime SSE** (`GET /api/events/stream`) tự động `invalidateQueries` khi có đơn mới, chuyển vòng, mở Blind Lock, duyệt Offer hoặc tự đóng Job.

---

## 3. Functional Requirements (UI Craft, Responsive & A11y Standards)
- **FR-501 (Executive Zero-Purple & Zero Harsh Black):** Cấm `bg-slate-900`, `bg-slate-950`, `bg-black`, `from-slate-950` và cấm toàn bộ sắc tím `violet-*` / `purple-*`, cấm `<Sparkles>`, `blur-2xl`/`blur-3xl`, emoji thô, chuỗi lỗi thời (`SQL Server / SSMS`, `Magic Link`, `S1.x–S5.x`).
- **FR-502 (100% Isolated Action Modals):** Mọi thao tác & modal hồ sơ cá nhân mở trong `AnimatedSpringDialog`, cấm `<div className="fixed inset-0 ...">` tự chế.
- **FR-503 (Search Amber + `ModernSelect` + `TablePagination` 10):** Áp dụng đồng nhất trên mọi bảng/danh sách, kết hợp phân trang/lọc server-side.
- **FR-504 (Performance, Resilience & A11y):** Chia nhỏ monolith (`<= 500` dòng/file), `React.lazy` initial chunk `< 350 KB`, có `AppErrorBoundary`, Loading Skeleton, Mobile Responsive Drawer từ `375px`, điều hướng bàn phím cho `ModernSelect`/`RowSettingsMenu`/Kanban, `tabular-nums` cho mọi số liệu và tôn trọng `prefers-reduced-motion`.
