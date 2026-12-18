# Feature Spec 002 — Yêu cầu định biên, Thiết lập Job, Vòng, Barem & Cấu hình Đối sánh JD–CV

**Ưu tiên:** P1 · **Phụ thuộc:** 001 · **Chặng thực thi:** Chặng 1 (Khóa cấu hình & RBAC/Scope), Chặng 2 (Cấu hình `matchingConfigJson`), Chặng 3 (Modular DTO & Pagination) · **Trạng thái:** Approved (V3 — C+ Sync)

## User Stories

### US1 (P1) — Hiring Manager xin định biên, HR duyệt
- **S2.1** — *Given* Hiring Manager phòng Engineering (`departmentId != null`), *When* tạo yêu cầu tuyển `"Senior Backend Engineer"` kèm `headcount = 2` và `salaryRange` (trần ngân sách nội bộ phòng ban), *Then* yêu cầu ở trạng thái `PENDING`, `filledCount = 0/2`, thuộc đúng phòng Engineering và ghi `audit_logs`.
- **S2.2** — *Given* yêu cầu `PENDING`, *When* HR hoặc Admin duyệt (`APPROVED`), *Then* chuyển `APPROVED`; *When* từ chối (`REJECTED` kèm `decisionNote`), *Then* lưu `decisionNote`, chuyển `REJECTED` và không thể tạo Job từ yêu cầu này. Gửi giá trị `decision` ngoài `APPROVED | REJECTED` bị từ chối `400` bởi `ValidationPipe`.
- **S2.3** — *Given* `headcount <= 0` hoặc HM không có `departmentId` (`null`), *When* tạo yêu cầu, *Then* bị từ chối (`REQ_INVALID_HEADCOUNT` / `RBAC_SCOPE_DENIED`).

### US2 (P1) — HR tạo Job và cấu hình quy trình
- **S2.4** — *Given* yêu cầu `APPROVED` chưa có Job, *When* HR tạo Job, *Then* Job ở trạng thái `DRAFT` với bộ 7 vòng mặc định (`APPLIED`, `SCREENING`, `TEST`, `INTERVIEW`, `OFFER`, `HIRED`, `REJECTED`) và `passScoreThreshold = 3.50`.
- **S2.5** — *Given* yêu cầu đã có Job **hoặc** chưa `APPROVED`, *When* tạo Job, *Then* bị từ chối (`REQ_ALREADY_HAS_JOB` / `REQ_NOT_APPROVED`).
- **S2.6** — *Given* Job chưa có đơn ứng tuyển, *When* HR tắt vòng `TEST` và đổi tên hiển thị `"Phỏng vấn"` thành `"Phỏng vấn kỹ thuật"`, *Then* Job còn 6 vòng, thứ tự không đổi; các vòng bắt buộc (`APPLIED`, `INTERVIEW`, `OFFER`, `HIRED`, `REJECTED`) không thể tắt (`STAGE_REQUIRED`).
- **S2.7 (Khóa cấu hình nguyên tử khi đã có ứng viên):** *Given* Job đã có $\ge 1$ đơn ứng tuyển, *When* HR thay đổi vòng, tiêu chí Barem **hoặc `passScoreThreshold`**, *Then* bị từ chối (`JOB_CONFIG_LOCKED`) — kiểm tra và cập nhật chạy trong cùng `$transaction` sau khi khóa hàng `SELECT id FROM jobs WHERE id = $1 FOR UPDATE`.

### US3 (P1) — HR cấu hình Barem chấm phỏng vấn có trọng số (`D02`)
- **S2.8** — *Given* Job chưa có đơn, *When* lưu 3 tiêu chí 30% + 30% + 30%, *Then* bị từ chối (`CRITERIA_WEIGHT_SUM_INVALID`: *"Tổng trọng số phải bằng 100%"*); dữ liệu tiêu chí cũ giữ nguyên.
- **S2.9** — *Given* Job chưa có đơn, *When* lưu `"Chuyên môn 50% (điểm liệt)"`, `"Giải quyết vấn đề 30%"`, `"Giao tiếp 20%"`, *Then* lưu thành công, thay thế toàn bộ tiêu chí cũ.
- **S2.10** — *Given* bất kỳ, *When* lưu tiêu chí trùng tên trong cùng Job hoặc trọng số ngoài `[1, 100]`, *Then* bị từ chối (`CRITERIA_INVALID`).

### US4 (P1) — HR cấu hình bộ tiêu chí Đối sánh JD–CV minh bạch (`D22` — Chặng 2)
- **S2.11 (Cấu hình `matchingConfigJson` trên Job):** *Given* HR thiết lập hoặc cập nhật Job, *When* khai báo `requiredSkills[]`, `preferredSkills[]`, `minYearsExperience`, `educationLevel` và 4 trọng số đối sánh (`requiredSkills + preferredSkills + experience + semantic = 100%`, mặc định `45 / 15 / 20 / 20`), *Then* hệ thống chuẩn hóa kỹ năng theo Skill Ontology và lưu vào `jobs.matching_config_json` để `cv-service` chấm điểm giải thích được.
- **S2.12 (Phân tích lại khi đổi cấu hình đối sánh):** Cho phép HR cập nhật `matchingConfigJson` kể cả khi Job đang `PUBLISHED` (khác với Barem phỏng vấn bị khóa ở `S2.7` vì chỉ ảnh hưởng gợi ý sàng lọc đầu vào, không làm sai lệch điểm phỏng vấn hội đồng) và bấm *"Phân tích lại CV"* (`POST /api/applications/:id/reparse-cv`).

### US5 (P1) — Đăng tuyển, Phân quyền danh sách Job & Trang tuyển dụng công khai
- **S2.13** — *Given* Job `DRAFT` chưa có tiêu chí Barem hợp lệ (tổng = 100%), *When* đăng tuyển (`PATCH /api/jobs/:id/publish`), *Then* bị từ chối (`JOB_NOT_PUBLISHABLE` / `JOB_CRITERIA_WEIGHT_INVALID`).
- **S2.14** — *Given* Job đủ điều kiện (`Requisition = APPROVED`, Barem tổng = 100%), *When* đăng tuyển, *Then* Job chuyển `PUBLISHED` và hiển thị trên `/careers` (`GET /api/public/jobs`).
- **S2.15 (Phân quyền & Ẩn thông tin nội bộ):**
  - Khách vãng lai / `CANDIDATE` gọi `/api/public/jobs` chỉ thấy Job `PUBLISHED` (không lộ `passScoreThreshold`, `criteria`, `isKnockout`, `requisition.salaryRange`).
  - `CANDIDATE` bị chặn `403 RBAC_FORBIDDEN` khi gọi `/api/jobs` hoặc `/api/jobs/:id`.
  - `HIRING_MANAGER` chỉ thấy Job thuộc phòng ban mình; `INTERVIEWER` bị ẩn trường `salaryRange` ở payload `/api/jobs*`.

## Functional Requirements
- **FR-201** 1 Requisition ↔ tối đa 1 Job (`D14`).
- **FR-202** Thứ tự vòng cố định; `SCREENING`, `TEST` là tùy chọn (`D07`).
- **FR-203** Trọng số Barem là số nguyên %, tổng = 100; `passScoreThreshold` trong `[1.00, 5.00]` có DB `CHECK` constraint (`D02`).
- **FR-204** Hiring Manager chỉ tạo & xem yêu cầu/Job thuộc phòng ban của mình (`departmentId != null`).
- **FR-205** Job có thể đóng thủ công (`PATCH /api/jobs/:id/close`) hoặc tự đóng khi đủ định biên (`D13`). Hỗ trợ phân trang/lọc `?status=&search=&page=&limit=` ở tầng server (Chặng 3).

## Out of Scope
Duyệt yêu cầu định biên nhiều cấp lồng nhau, sao chép Job tự động, kho mẫu tiêu chí dùng chung toàn công ty.
