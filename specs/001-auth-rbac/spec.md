# Feature Spec 001 — Xác thực, Phân quyền RBAC, Bảo mật OWASP ASVS & Quản trị Phòng ban (5 Roles)

**Ưu tiên:** P1 · **Phụ thuộc:** không · **Chặng thực thi:** Chặng 1 (Bảo mật OWASP P0, Scope Guard, Audit Writer) & Chặng 3 (Refresh Rotation, Logout, Modular Auth) · **Trạng thái:** Approved (V3 — C+ OWASP ASVS v4.0.3)

## 1. Hệ thống 5 Vai trò (Roles) & Không gian làm việc riêng (Role Portals)

Mỗi người dùng sau khi **Đăng nhập (`/login`)** sẽ được điều hướng vào **Giao diện riêng (Role Portal)** với thanh điều hướng (Sidebar), bảng chỉ số KPI và phạm vi phân quyền chặt chẽ ở cả Frontend lẫn Backend API:

| Mã Role (`enum Role`) | Tên Giao diện riêng (Portal) | Trách nhiệm & Phạm vi dữ liệu cốt lõi |
| :--- | :--- | :--- |
| **`ADMIN`** | **Admin Command Center** | Quản trị toàn hệ thống: Quản lý tài khoản (`users`), cấp/đổi Role, đặt lại mật khẩu, khóa/mở khóa tài khoản, quản lý Phòng ban (`departments`), gán Trưởng phòng (`manager_id`), giám sát Nhật ký kiểm toán (`audit_logs` & `application_logs`). |
| **`HIRING_MANAGER`** | **Department Hiring Workspace** | Trưởng bộ phận chuyên môn (**bắt buộc có `departmentId != null`**): Đề xuất định biên (`Job Requisition` kèm `headcount` & `salaryRange`), **Phê duyệt / Yêu cầu chỉnh sửa / Thu hồi Offer (`OfferApprovalStatus`)**, xem Kho Nhân Tài giới hạn theo phòng ban mình, tham gia chấm phỏng vấn và ký Biên bản Calibration phòng ban. |
| **`HR`** | **HR Recruitment Operations Hub** | Chuyên viên tuyển dụng: Duyệt/Từ chối `Job Requisition`, thiết lập & đăng `Job Posting` (vòng, tiêu chí Barem tổng = 100%, cấu hình `matchingConfigJson`), sàng lọc CV có đối sánh JD–CV minh bạch, quản lý Kho Nhân Tài (`Talent Pool`), kéo-thả Kanban, xem trước & gửi Email `.ics`, chủ trì Calibration, xem & xuất Analytics Excel/PDF. |
| **`INTERVIEWER`** | **Interviewer Evaluation Studio** | Giám khảo chuyên môn: Chỉ thấy các buổi phỏng vấn & ứng viên mình được gán (`InterviewParticipant`), **bị ẩn hoàn toàn `salaryRange` & `offerSalary`**, chấm điểm độc lập trên **Split-Screen Studio (PDF/DOCX CV + Scorecard)** dưới sự kiểm soát của **Full-Panel Blind Evaluation Lock**. |
| **`CANDIDATE`** | **Candidate Career & Tracking Portal** | Ứng viên: Khám phá việc làm công khai (`/careers`), nộp CV `.pdf`/`.docx`, liên kết hồ sơ ẩn danh qua `trackingToken` (`POST /api/applications/claim`), xem toàn bộ đơn chính chủ (`candidate.userId === currentUser.id`) và phản hồi Offer (`ACCEPTED` / `DECLINED`) khi Offer đã được HM duyệt. |

---

## 2. User Stories & Acceptance Scenarios (Given - When - Then)

### US1 (P1) — Đăng ký tài khoản Ứng viên công khai (`/register` — OWASP ASVS V2 & V4)
- **S1.1 (Khóa cứng vai trò `CANDIDATE` chống leo thang đặc quyền):**
  - *Given* người dùng mở màn hình xác thực và chọn tab **"Đăng ký tài khoản"**,
  - *When* nhập `Họ và tên`, `Email` hợp lệ (chưa tồn tại), `Mật khẩu` mạnh ($\ge 8$ ký tự gồm chữ hoa, chữ thường, chữ số) rồi gửi `POST /api/auth/register` (kể cả khi kẻ tấn công tự tiêm `role: "ADMIN"` hoặc `departmentId: 1` vào JSON body),
  - *Then* hệ thống **bắt buộc bỏ qua mọi trường `role`/`departmentId` từ client**, ép cứng `role = CANDIDATE`, `departmentId = null`, băm mật khẩu (`bcrypt` cost 10), tạo tài khoản `ACTIVE`, cấp `accessToken` + HttpOnly `refreshToken` cookie và chuyển vào **Candidate Portal**. Nhân sự nội bộ (`ADMIN`, `HR`, `HIRING_MANAGER`, `INTERVIEWER`) chỉ được tạo bởi `ADMIN` qua `POST /api/users`.
- **S1.2 (Chặn đăng ký trùng Email & mật khẩu yếu):**
  - *Given* email `hr@ats.local` đã tồn tại, *When* đăng ký với ` HR@ats.local `, *Then* từ chối `USER_EMAIL_TAKEN` (`HTTP 409`).
  - *Given* mật khẩu `< 8` ký tự hoặc thiếu chữ hoa/thường/số, *When* đăng ký, *Then* từ chối `USER_INVALID` (`HTTP 400`).

### US2 (P1) — Đăng nhập, Refresh Rotation & Logout Thu Hồi Phiên (`/login`, `/refresh`, `/logout`)
- **S1.3 (Đăng nhập hợp lệ & chống Timing Oracle):**
  - *Given* tài khoản `ACTIVE`, *When* đăng nhập đúng `email` và `password`, *Then* trả về `accessToken` ngắn hạn + HttpOnly `refreshToken` cookie (lưu SHA-256 hash trong `refresh_tokens`) và mở đúng **Role Portal**.
- **S1.4 (Từ chối thông tin sai hoặc tài khoản bị khóa):**
  - *Given* email không tồn tại, sai mật khẩu, hoặc tài khoản `INACTIVE`, *When* gửi đăng nhập, *Then* luôn thực thi so sánh `bcrypt` thời gian hằng (chống dò email) và trả `AUTH_INVALID_CREDENTIALS` (`HTTP 401`).
- **S1.5 (Strict RBAC Boundary & Không lưu mật khẩu plaintext):**
  - Mỗi tài khoản chỉ có 1 `Role` duy nhất, **không có nút chuyển nhanh Role** trên giao diện làm việc.
  - Frontend **tuyệt đối không lưu mật khẩu plaintext** trong `localStorage`. Khi `ADMIN` khóa tài khoản (`INACTIVE`) hoặc người dùng bấm `Đăng xuất`, toàn bộ `refresh_tokens` liên quan bị thu hồi (`revokedAt`) ngay lập tức.

### US3 (P1) — Cô Lập Phạm Vi Phòng Ban, Sở Hữu Ứng Viên & 3 Tầng Bảo Mật Lương (OWASP ASVS V4)
- **S1.6 (Chặn `HM.departmentId === null` & khác phòng ban):**
  - Mọi API theo phòng ban (`requisitions`, `jobs`, `kanban`, `applications`, `evaluations`, `calibration`, `talent-pool`, `analytics`) gọi helper tập trung `assertDepartmentScope(actor, targetDepartmentId)`. Nếu `actor.role === HIRING_MANAGER` mà `actor.departmentId === null` hoặc khác phòng ban đích $\implies$ từ chối ngay **`403 RBAC_SCOPE_DENIED`**.
- **S1.7 (Liên kết sở hữu `Candidate.userId` chống chiếm quyền xem/hủy Offer):**
  - Không tự động ánh xạ `User` ↔ `Candidate` theo email chưa xác thực. Nộp đơn khi đã đăng nhập `CANDIDATE` gắn ngay `candidate.userId = currentUser.id`; nộp ẩn danh trên `/careers` giữ `userId = null` và ứng viên muốn quản lý/phản hồi Offer phải liên kết bằng `POST /api/applications/claim` với `trackingToken` hợp lệ (áp dụng rate limit chống brute-force).
- **S1.8 (Phân cấp 3 tầng bảo mật lương):**
  - `jobs.salaryRange`: hiển thị trên `/careers` công khai, nhưng **bị loại khỏi payload của `INTERVIEWER`** để chống thiên kiến chấm điểm.
  - `job_requisitions.salaryRange` (trần ngân sách nội bộ): chỉ `ADMIN`, `HR`, `HIRING_MANAGER` đúng phòng ban thấy.
  - `applications.offerSalary`: chỉ `ADMIN`, `HR`, `HIRING_MANAGER` đúng phòng ban thấy; `CANDIDATE` chính chủ (`candidate.userId === currentUser.id`) chỉ thấy khi đơn ở vòng `OFFER` với `offerApprovalStatus === APPROVED` hoặc vòng `HIRED`; **`INTERVIEWER` tuyệt đối không bao giờ thấy**.
- **S1.9 (Quản trị IAM & Audit Logs thật trong PostgreSQL):**
  - `ADMIN` quản lý `users` (tạo, sửa, đổi Role, đặt lại mật khẩu, khóa/mở khóa, xóa có guard `USER_IS_DEPT_MANAGER`), quản lý `departments` (tạo, sửa, xóa có guard `DEPARTMENT_HAS_MEMBERS`/`DEPARTMENT_HAS_JOBS`). Toàn bộ thao tác nhạy cảm (kể cả `CV_RESUME_VIEW`) đều ghi thật vào bảng **`audit_logs`** trên PostgreSQL.
  - `GET /api/departments` (`@Public()`) chỉ trả `{ id, name }`; thông tin trưởng phòng và số liệu chỉ trả qua `GET /api/admin/departments` có RBAC.

---

## 3. Ma trận Phân quyền (RBAC Matrix — Nguồn sự thật)

| Chức năng | `ADMIN` | `HIRING_MANAGER` | `HR` | `INTERVIEWER` | `CANDIDATE` |
| :--- | :-: | :-: | :-: | :-: | :-: |
| Đăng ký tài khoản công khai (`/register`) | | | | | ✔ *(Ép cứng)* |
| Đăng nhập / Refresh / Logout / Đổi mật khẩu thật | ✔ | ✔ | ✔ | ✔ | ✔ |
| Quản lý Phòng ban, Tài khoản & Xem `audit_logs` | ✔ | | | | |
| Tạo Yêu cầu định biên (`Job Requisition`) | ✔ | ✔ *(phòng mình)* | | | |
| Duyệt / Từ chối `Job Requisition` | ✔ | | ✔ | | |
| Tạo, cấu hình Vòng/Barem/Kỹ năng JD & Đăng `Job` | ✔ | | ✔ | | |
| Sàng lọc CV (Match JD–CV), Kanban, Xếp lịch, Xem trước Email `.ics` | ✔ | *Chỉ xem phòng mình* | ✔ | | |
| Kho Nhân Tài (`Talent Pool`) & Mời ứng tuyển | ✔ | ✔ *(ứng viên từng nộp phòng mình)* | ✔ | | |
| Xem tệp CV gốc (`GET /api/applications/:id/resume/file`) | ✔ | ✔ *(phòng mình)* | ✔ | ✔ *(trong HĐ)* | ✔ *(chính chủ)* |
| Chấm phiếu phỏng vấn (`Split-Screen Scorecard`) | | ✔ *(nếu trong HĐ)* | | ✔ *(nếu trong HĐ)* | |
| Ghi biên bản họp `Calibration` ($\Delta \ge 2.0$) | ✔ | ✔ *(phòng mình)* | ✔ | | |
| Thiết lập/Điều chỉnh `offerSalary` (`PATCH /offer`) | ✔ | | ✔ | | |
| Phê duyệt / Yêu cầu sửa / Thu hồi Offer (`PATCH /offer-decision`) | ✔ | ✔ *(phòng mình)* | | | |
| Phản hồi Offer (`ACCEPTED` / `DECLINED`) | | | | | ✔ *(chính chủ sau HM duyệt)* |
| Xem Analytics Dashboard, Xuất Excel & Xuất PDF Biên bản | ✔ | ✔ *(phòng mình)* | ✔ | | |
| Nộp CV PDF/DOCX, Claim Token & Tra cứu công khai (`/track/:token`) | | | | | ✔ *(+ Public)* |
