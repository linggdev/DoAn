# AGENTS.md — Quy Chuẩn Đồng Bộ Cho Đa Tác Tử AI (Dual-Lab Antigravity Standard)

> **TÀI LIỆU BẮT BUỘC ĐỌC CHO MỌI AI AGENT (LAB 1 & LAB 2)**
> Dự án **Internal Enterprise ATS** đang được phát triển song song bởi **2 phiên bản AI Antigravity trên 2 máy/lab khác nhau**.
> Mọi AI khi bắt đầu phiên làm việc **PHẢI** tuân thủ tuyệt đối các quy ước trong file này để đảm bảo đồng nhất 100% về kiến trúc, giao diện (UI/UX Pro Max), ràng buộc nghiệp vụ (`D01–D18`), kiểu dữ liệu (TypeScript Contracts) và tránh xung đột Git (Merge Conflicts).

---

## 1. Giao Thức Phối Hợp 2 AI Song Song (Dual-Lab Coordination Protocol)

### 1.1. Phân Vùng Trách Nhiệm & Quyền Sở Hữu File (File Ownership Matrix)
Khi người dùng giao việc cho **AI Lab 1** hoặc **AI Lab 2**, mỗi AI chỉ được phép chỉnh sửa các file thuộc phạm vi được giao:

| Phân vùng (Zone) | Đường dẫn phụ trách | Quy tắc khi làm việc song song |
| :--- | :--- | :--- |
| **Zone A — Backend & Domain Core** | `backend/src/modules/**`, `backend/src/shared/**`, `docs/setup_database_ssms.sql` | Chỉ sửa trong module được giao (`auth`, `recruitment`, `candidate`, `pipeline`, `evaluation`, `analytics`). Không sửa module của AI kia. |
| **Zone B — Frontend Role Portals** | `frontend/src/components/portals/*.tsx`, `frontend/src/components/modals/*.tsx` | Mỗi Portal nằm trong 1 file độc lập (`admin-portal.tsx`, `hr-portal.tsx`, `hiring-manager-portal.tsx`, `interviewer-portal.tsx`, `candidate-portal.tsx`, `evaluation-studio.tsx`, `job-setup-view.tsx`). AI phụ trách Portal nào chỉ sửa file của Portal đó. |
| **Zone C — Shared Locked Contracts (File Dùng Chung Nhạy Cảm)** | `frontend/src/lib/store.ts`, `frontend/src/lib/errors.ts`, `frontend/src/App.tsx`, `frontend/src/components/animate-ui/*.tsx`, `docs/DECISIONS.md` | **CẤM tự ý xóa, đổi tên biến/hàm/interface hoặc thay đổi chữ ký hàm (function signature) đang có.** Nếu cần mở rộng, chỉ được **APPEND (thêm trường/hàm mới có backward-compatibility)** và ghi chú rõ trong commit. |

### 1.2. Quy Trình 4 Bước Trước & Sau Khi Viết Code
1. **Bước 1 (Đồng bộ đầu ca):** Luôn kiểm tra `git status` và chạy `git pull --rebase origin main` (khi người dùng yêu cầu đồng bộ) để lấy code mới nhất từ AI Lab bên kia.
2. **Bước 2 (Kiểm tra hợp đồng dữ liệu):** Đọc `frontend/src/lib/store.ts` và `frontend/src/lib/errors.ts` trước khi viết UI hoặc logic để dùng đúng tên trường, hàm action và mã lỗi.
3. **Bước 3 (Kiểm tra Build bắt buộc):**
   - Nếu sửa `frontend/`: Bắt buộc chạy `npm run build --prefix frontend` (`tsc -b && vite build`) đảm bảo **0 lỗi TypeScript** trước khi báo cáo hoàn thành.
   - Nếu sửa `backend/`: Bắt buộc chạy `npm test --prefix backend` đảm bảo **100% unit test PASS**.
4. **Bước 4 (Commit & Push chuẩn hóa):** Sử dụng thông điệp commit rõ phạm vi: `feat(<scope>): <mô tả>` hoặc `fix(<scope>): <mô tả>` (ví dụ: `feat(hr-portal): ...`, `feat(backend-pipeline): ...`).

---

## 2. Quy Chuẩn Thiết Kế Giao Diện Bắt Buộc (UI/UX Pro Max — Admin Standard)

Mọi giao diện Frontend trong `frontend/src/components/**` **BẮT BUỘC** tuân thủ 6 nguyên tắc thiết kế chuẩn hóa từ Admin Portal:

### 2.1. Cấm Tuyệt Đối Màu Đen Gắt (Zero Harsh Black Policy)
- **CẤM DÙNG:** `bg-slate-900`, `bg-slate-950`, `bg-black`, `from-slate-950` cho Hero Banner, thanh điều hướng, nút bấm chính, nút lọc đang chọn (active filter pill) hoặc thẻ trạng thái.
- **BẮT BUỘC THAY THẾ BẰNG BẢNG MÀU SÁNG HIỆN ĐẠI (Luminous Palette):**
  - **Nút Tìm kiếm chuẩn trên mọi trang:** `bg-amber-500 hover:bg-amber-400 text-slate-950 font-extrabold shadow-sm shadow-amber-500/20` (Nền vàng hổ phách sáng, chữ đậm rõ nét).
  - **Nút Hành động chính (Primary CTA):** `bg-indigo-600 hover:bg-indigo-500 text-white` hoặc `bg-emerald-600 hover:bg-emerald-500 text-white`.
  - **Hero Banner theo đặc trưng từng vai trò (Role-Specific Luminous Gradients):**
    - `[ADMIN]`: `bg-gradient-to-br from-indigo-600 via-violet-600 to-blue-600`
    - `[HR]`: `bg-gradient-to-br from-blue-600 via-indigo-600 to-cyan-600`
    - `[HIRING_MANAGER]`: `bg-gradient-to-br from-emerald-600 via-teal-600 to-cyan-600`
    - `[INTERVIEWER]`: `bg-gradient-to-br from-violet-600 via-indigo-600 to-purple-600`
    - `[CANDIDATE]`: `bg-gradient-to-br from-sky-600 via-indigo-600 to-blue-600`

### 2.2. Mỗi Action Phải Có Một Khung Thao Tác Riêng (100% Isolated Action Modals)
- **CẤM:** Mở bung form nhập liệu, form phê duyệt, form tạo mới hoặc form chỉnh sửa trực tiếp ngay trên trang hiện tại (inline form expansion).
- **CẤM:** Tự tạo thẻ `<div className="fixed inset-0 bg-slate-950/60">` thủ công làm modal.
- **BẮT BUỘC:** Mọi thao tác (Tạo mới, Chỉnh sửa, Phê duyệt, Từ chối, Chuyển vòng, Chấm điểm, Ký biên bản hiệu chuẩn, Khóa tài khoản, Cấu hình Barem...) phải mở trong component chuẩn **`AnimatedSpringDialog`** từ `frontend/src/components/animate-ui/guard-dialog.tsx`.

### 2.3. Chuẩn Bảng Dữ Liệu & Danh Sách (Search + Multi-Filter + Pagination 10)
Mọi bảng dữ liệu hoặc danh sách thẻ trên **mọi trang / mọi phân hệ** phải có đủ 3 thành phần:
1. **Thanh Tìm Kiếm Riêng Biệt (Dedicated Search Bar):**
   - Ô input `rounded-2xl` có icon `Search`, nút xóa nhanh `"X"` khi có chữ, hỗ trợ nhấn phím `Enter` và có **Nút `"Tìm kiếm"` riêng biệt** (`bg-amber-500 hover:bg-amber-400 text-slate-950 font-extrabold`).
   - Tách riêng biến state `searchInput` (đang gõ) và `appliedSearch` (áp dụng khi bấm nút Tìm kiếm hoặc nhấn Enter) hoặc đồng bộ tức thì kèm nút kích hoạt rõ ràng.
2. **Bộ Lọc Đa Chiều Chuẩn `ModernSelect`:**
   - **CẤM** dùng thẻ `<select>` HTML mặc định của trình duyệt.
   - **BẮT BUỘC** dùng component `ModernSelect` (`frontend/src/components/animate-ui/modern-select.tsx`) kết hợp nút **Đặt lại bộ lọc (`RotateCcw`)** khi có bộ lọc đang kích hoạt.
3. **Phân Trang Mặc Định 10 Dữ Liệu (`TablePagination`):**
   - **BẮT BUỘC** dùng component `TablePagination` (`frontend/src/components/animate-ui/table-pagination.tsx`) ở chân mọi bảng/danh sách.
   - Giá trị mặc định: **`pageSize = 10`** (hỗ trợ người dùng chuyển đổi `10 / 20 / 50` dòng/trang).
   - Khi thay đổi bộ lọc hoặc từ khóa tìm kiếm, phải tự động đưa `page` về `1`.

### 2.4. Bản Sắc Đặc Trưng Của 5 Cổng Vai Trò (Role Identity Signatures)
Mỗi giao diện vai trò phải tuân수 chuẩn chung của Admin nhưng **phải có điểm đặc biệt riêng** đúng nghiệp vụ:
- **`[ADMIN]` (`admin-portal.tsx`):** Trung tâm Quản trị Hệ thống & Bảo mật RBAC — Dashboard KPI toàn cục, Quản lý tài khoản IAM, Ma trận phân quyền RBAC, Nhật ký kiểm toán (Audit Logs), Cấu hình bảo mật hệ thống.
- **`[HR]` (`hr-portal.tsx` & `job-setup-view.tsx`):** Trung tâm Điều phối Tuyển dụng — Bảng Kanban kéo-thả 6 bước có State Machine Guard (`D08`), Thiết lập Job & Barem (`D14`), Điều phối hội đồng phỏng vấn (`D01`), Xử lý Calibration (`D05`) và Quản lý kho ứng viên.
- **`[HIRING_MANAGER]` (`hiring-manager-portal.tsx`):** Cockpit Định biên & Ngân sách Phòng ban — Duyệt Offer đối chiếu trần ngân sách (`D11`), Đề xuất Định biên (`D14`) kèm **Trình thiết kế trọng số Barem $\sum w_i = 100\%$ (`D04 / S2.7`)**, Theo dõi Pipeline phòng ban và Ký biên bản Hiệu chuẩn (`D05`).
- **`[INTERVIEWER]` (`interviewer-portal.tsx` & `evaluation-studio.tsx`):** Trung tâm Hội đồng Chấm điểm Độc lập — Chế độ **Blind Evaluation Lock (`D10`)**, Màn hình chia đôi xem CV PDF + Phiếu chấm điểm bước `0.5` (`D02`), Cảnh báo điểm liệt cá nhân $\le 1.5$ (`D04`) và Khóa phiếu bất biến sau khi nộp (`D06`).
- **`[CANDIDATE]` (`candidate-portal.tsx`):** Cổng Trải nghiệm Ứng viên & Tra cứu Công khai — Sàn việc làm nội bộ/công khai, Nộp CV kèm chuẩn hóa chống trùng (`D09`), Tra cứu tiến độ bằng `tracking_token` ẩn hoàn toàn điểm số và tên vòng nội bộ (`D15`).

---

## 3. Chuẩn Ràng Buộc Nghiệp Vụ & Thuật Toán Cốt Lõi (`D01–D18`)

Cả 2 AI (Backend lẫn Frontend) phải áp dụng thống nhất các công thức và quy tắc bất biến sau (chi tiết trong `docs/DECISIONS.md`):

1. **State Machine Chuyển Vòng (`D07`, `D08`):**
   - Thứ tự cố định: `APPLIED → SCREENING → TEST → INTERVIEW → OFFER → HIRED` (và nhánh `REJECTED`).
   - Vòng `SCREENING` và `TEST` có thể bật/tắt tùy cấu hình từng Job.
   - Chỉ được **tiến đúng 1 bước** sang vòng kế tiếp đang kích hoạt của Job đó. **Cấm nhảy cóc vòng, cấm kéo lùi vòng.**
   - Chuyển sang `REJECTED` bắt buộc phải có `rejectionReason` (tối thiểu 5 ký tự).
   - `HIRED` và `REJECTED` là 2 trạng thái kết thúc (Terminal States) — cấm chuyển tiếp.
2. **Công Thức Chấm Điểm & Trọng Số (`D02`, `D03`, `D04`, `D05`, `D06`):**
   - Thang điểm: `1.0` đến `5.0`, bước nhảy **`0.5`** (`(score * 2) % 1 === 0`).
   - Trọng số tiêu chí: Số nguyên phần trăm $w_i \in (0, 100]$, bắt buộc tổng $\sum w_i = 100\%$.
   - Khóa sửa tiêu chí (`S2.7`): Khi Job đã có ít nhất 1 đơn ứng tuyển (`applications > 0`), **cấm sửa/xóa tiêu chí hoặc trọng số Barem**.
   - Điểm tổng hợp: $S = \text{round}\left(\sum (S_i \times \frac{w_i}{100}), 2\right)$, chỉ tính khi **100% thành viên hội đồng đã nộp phiếu (`SUBMITTED`)**.
   - **Điểm liệt (`D04`):**
     - Trung bình 1 tiêu chí Knock-out $\bar{S}_i < 2.0 \implies$ `isDisqualified = true` (Loại tự động, Calibration không thể gỡ).
     - Cá nhân chấm tiêu chí Knock-out $s_{ij} \le 1.5$ nhưng $\bar{S}_i \ge 2.0 \implies$ không loại ngay nhưng bật `hasVarianceAlert = true` (buộc Calibration).
   - **Độ lệch hội đồng (`D05`):**
     - $\Delta_i = \max(s_i) - \min(s_i) \ge 2.0$ ở bất kỳ tiêu chí nào $\implies$ `hasVarianceAlert = true`.
     - Chặn chuyển `INTERVIEW → OFFER` (`GUARD_VARIANCE_UNRESOLVED`) cho tới khi HR hoặc Hiring Manager nhập biên bản `calibrationNote` ($\ge 10$ ký tự).
3. **Blind Evaluation Lock (`D10`):**
   - Khi hội đồng chưa nộp đủ 100% phiếu: Interviewer chỉ thấy phiếu của chính mình; HR/HM/Admin chỉ thấy trạng thái ai đã nộp (`SUBMITTED` / `PENDING`), không thấy điểm chi tiết.
4. **Duyệt Offer & Chống Tuyển Lố (`D11`, `D12`, `D13`, `D14`):**
   - `1 Requisition ↔ 1 Job` (`D14`). Chỉ tạo Job từ Requisition đã `APPROVED`.
   - Chuyển `OFFER → HIRED` bắt buộc phải có `offerApprovedBy` của Hiring Manager/Admin (`GUARD_OFFER_NOT_APPROVED`) và `filledCount < headcount` (`GUARD_HEADCOUNT_EXCEEDED`).
   - Khi `filledCount === headcount`, tự động đóng Job & Requisition (`CLOSED`) và chuyển các ứng viên còn đang xử lý sang `REJECTED` với lý do `"Vị trí đã tuyển đủ định biên"` (`D13`).
5. **Quét Trùng Hồ Sơ & Bảo Mật Công Khai (`D09`, `D15`):**
   - Chuẩn hóa email (`trim + lowercase`) và SĐT (`+84/84` $\to$ `0`). Trùng trên cùng 1 Job $\implies$ chặn nộp lại (`ERR_DUPLICATE_APPLICATION`); trùng ở Job khác $\implies$ gắn cờ `isReturningCandidate = true`.
   - Trang tra cứu công khai (`D15`) chỉ hiển thị nhãn thân thiện (*"Đang xem xét hồ sơ"*, *"Mời phỏng vấn"*, *"Đề nghị nhận việc"*, *"Trúng tuyển"*, *"Đã có kết quả"*), tuyệt đối không lộ điểm số, nhận xét nội bộ hay lý do từ chối chi tiết.

---

## 4. Danh Mục Mã Lỗi Chuẩn Hóa (Machine-Readable Error Codes)

Backend (`backend/src/shared/domain/domain-error.ts`) và Frontend (`frontend/src/lib/errors.ts`) bắt buộc dùng chung bộ mã lỗi sau:

- **Auth & RBAC (`001`):** `AUTH_INVALID_CREDENTIALS`, `AUTH_ACCOUNT_INACTIVE`, `AUTH_TOKEN_EXPIRED`, `RBAC_FORBIDDEN`, `RBAC_SCOPE_DENIED`.
- **Requisition & Job Setup (`002`):** `ERR_REQUISITION_NOT_APPROVED`, `ERR_REQUISITION_ALREADY_LINKED`, `ERR_STAGE_IMMUTABLE`, `ERR_CRITERIA_LOCKED_HAS_APPLICATIONS`, `ERR_WEIGHT_SUM_INVALID`, `ERR_INVALID_SCORE_STEP`.
- **Apply & Pipeline Guards (`003`):** `ERR_DUPLICATE_APPLICATION`, `ERR_JOB_NOT_OPEN`, `ERR_INVALID_FILE`, `ERR_STAGE_SKIP_OR_BACKWARD`, `ERR_TERMINAL_STAGE`, `ERR_REJECTION_REASON_REQUIRED`, `GUARD_INTERVIEW_PANEL_INCOMPLETE`, `GUARD_SCORECARDS_INCOMPLETE`, `GUARD_CANDIDATE_DISQUALIFIED`, `GUARD_VARIANCE_UNRESOLVED`, `GUARD_OFFER_NOT_APPROVED`, `GUARD_HEADCOUNT_EXCEEDED`.
- **Scorecard & Evaluation (`004`):** `ERR_NOT_IN_INTERVIEW_PANEL`, `ERR_SCORECARD_ALREADY_SUBMITTED`, `ERR_COMMENT_REQUIRED_FOR_EXTREME_SCORE`, `ERR_CALIBRATION_NOTE_TOO_SHORT`.
- **Public Tracking (`005`):** `ERR_TRACKING_TOKEN_NOT_FOUND`.

---

## 5. Tài Khoản Mặc Định Để Kiểm Thử (Default RBAC Test Accounts)

Mật khẩu chung cho mọi tài khoản mẫu: **`Password@123`**
- **`ADMIN`:** `admin@ats.enterprise.vn`
- **`HR`:** `hr.lead@ats.enterprise.vn`, `hr.exec@ats.enterprise.vn`
- **`HIRING_MANAGER`:** `hm.eng@ats.enterprise.vn` (Engineering), `hm.product@ats.enterprise.vn` (Product)
- **`INTERVIEWER`:** `interviewer.1@ats.enterprise.vn`, `interviewer.2@ats.enterprise.vn`, `interviewer.3@ats.enterprise.vn`
- **`CANDIDATE`:** `candidate@ats.enterprise.vn`

> 📌 **Tài liệu chi tiết kèm Mẫu Prompt phân công cho Lab 1 & Lab 2:** Xem thêm tại `docs/AI_PARALLEL_SYNC_STANDARD.md`.

