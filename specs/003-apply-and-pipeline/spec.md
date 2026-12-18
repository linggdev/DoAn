# Feature Spec 003 — Nộp CV (PDF/DOCX), Quét trùng, Kho Nhân Tài, Email Preview `.ics` & Kanban State Machine

**Ưu tiên:** P1 · **Phụ thuộc:** 001, 002, 007 · **Chặng thực thi:** Chặng 1 (Upload bảo mật PDF/DOCX, Stream CV có Auth, Row Locks `D01/D12`), Chặng 2 (Tích hợp `cv-service`, `Claim`, `Talent Pool`), Chặng 3 (Email Preview 8 mẫu `.ics`, Offer 2 trạng thái, E2E Concurrency) · **Trạng thái:** Approved (V3 — C+ Full-Stack & OWASP)

## User Stories

### US1 (P1) — Ứng viên nộp CV PDF/DOCX An Toàn (`D21` & OWASP ASVS V5)
- **S3.1 (Nộp hồ sơ hợp lệ):** *Given* Job `PUBLISHED`, *When* ứng viên (ẩn danh hoặc đã đăng nhập `CANDIDATE`) nộp họ tên, email, SĐT và **tệp CV thật định dạng `.pdf` (1 cột/2 cột) hoặc `.docx` ($\le 5$ MB)**, *Then* Backend kiểm tra phần mở rộng + MIME + **magic bytes** (`%PDF-` hoặc ZIP chứa `[Content_Types].xml` & `word/document.xml`, giải nén `< 20 MB` chống Zip Bomb), lưu bằng `<uuid>.<ext>` ngoài webroot, tạo đơn ở vòng `APPLIED`, gắn `candidate.userId` nếu đã đăng nhập `CANDIDATE`, gọi `cv-service` bóc tách & chấm khớp JD–CV (graceful fallback `PENDING` nếu dịch vụ tạm gián đoạn), cấp `trackingToken` và gửi tự động email `APPLICATION_RECEIVED` sau commit (`D16`).
- **S3.2 (Chặn file độc hại / giả định dạng / thiếu file):** *Given* không có file tải lên, file $> 5$ MB, file `evil.html` giả MIME `application/pdf`, file đổi đuôi `.pdf` thiếu `%PDF-`, hoặc file ZIP lỗi/Zip Bomb `.docx`, *When* nộp, *Then* bị từ chối `400 APPLY_INVALID_FILE` và **không** để sót file rác trên đĩa. Không chấp nhận client tự truyền `body.resumeUrl`.
- **S3.3** — *Given* Job `DRAFT` hoặc `CLOSED`, *When* nộp, *Then* bị từ chối `400 APPLY_JOB_NOT_OPEN`.

### US2 (P1) — Quét trùng ứng viên (`D09`) & Liên kết sở hữu (`Claim`)
- **S3.4** — *Given* ứng viên đã tồn tại với email `An.Nguyen@Mail.com`, *When* nộp Job khác với email ` an.nguyen@mail.com `, *Then* dùng lại `Candidate`, cập nhật CV & kỹ năng trích xuất mới nhất, gắn nhãn `"Ứng viên cũ"` (`isReturningCandidate = true`) kèm lịch sử đơn trước.
- **S3.5** — *Given* ứng viên đã tồn tại với SĐT `0912345678`, *When* nộp với SĐT `+84 912-345-678` (hoặc `+84 0912345678`) và email khác, *Then* nhận ra là cùng ứng viên như S3.4.
- **S3.6** — *Given* ứng viên đã có đơn ở Job X, *When* nộp lại Job X (kể cả 2 request đồng thời gây `P2002`), *Then* từ chối `409 APPLY_DUPLICATE_JOB`.
- **S3.7 (Snapshot CV & Stream bảo mật):** Khi ứng viên nộp lần 2 với CV mới, đơn lần 1 vẫn giữ nguyên snapshot `applications.resume_url` cũ. Toàn bộ tệp CV chỉ được đọc qua `GET /api/applications/:id/resume/file` có xác thực RBAC/Scope/Ownership + ghi vết `CV_RESUME_VIEW` vào `audit_logs` (gỡ hoàn toàn `express.static('/uploads')`).

### US3 (P1) — HR điều phối trên Kanban (State Machine `D07`, `D08`)
- **S3.8** — *Given* đơn ở `APPLIED` và Job có vòng `SCREENING`, *When* HR chuyển sang `SCREENING`, *Then* thành công và ghi `application_logs`.
- **S3.9** — *Given* đơn ở `APPLIED`, *When* HR nhảy cóc sang `INTERVIEW` (bỏ qua `SCREENING` đang bật) hoặc kéo lùi vòng, *Then* bị từ chối `GUARD_NOT_NEXT_STAGE`.
- **S3.10** — *Given* đơn chưa kết thúc, *When* HR chuyển sang `REJECTED` với lý do rỗng hoặc **`< 5` ký tự**, *Then* bị từ chối `GUARD_REJECT_REASON_REQUIRED`; lý do $\ge 5$ ký tự $\implies$ thành công, chuyển `REJECTED`.
- **S3.11** — *Given* đơn đã `HIRED` hoặc `REJECTED`, *When* kéo sang bất kỳ vòng nào, *Then* bị từ chối `GUARD_TERMINAL_STATE`.

### US4 (P1) — Guard vòng Phỏng vấn & Email Preview `.ics` (`D01`, `D16`, `D23`)
- **S3.12** — *Given* đơn ở vòng ngay trước `INTERVIEW` và chưa có lịch phỏng vấn `SCHEDULED`, *When* HR kéo sang `INTERVIEW`, *Then* bị từ chối `GUARD_INTERVIEW_REQUIRED` và UI mở modal tạo lịch.
- **S3.13 (Tạo/Đổi/Hủy lịch & Xem trước Email `.ics`):**
  - *Given* HR xếp lịch (thời gian tương lai `scheduledAt > now`, `durationMinutes > 0`, 1–5 giám khảo đều `ACTIVE` thuộc vai trò `INTERVIEWER | HIRING_MANAGER | ADMIN`, khóa hàng `applications FOR UPDATE` + partial unique index `D01`),
  - *When* chuyển vòng hoặc thao tác trên lịch, *Then* UI mở **Modal Xem Trước & Xác Nhận Email** (`POST /api/emails/preview` → HR rà soát/sửa → `POST /api/emails/send`) để gửi thư kèm tệp `.ics` chuẩn RFC 5545 (`METHOD:REQUEST` / `METHOD:CANCEL`, gửi tách từng người nhận tránh lộ email) và lưu vào `email_logs`. Nếu HR đóng modal chưa gửi, hồ sơ hiển thị badge *"Chưa gửi thông báo vòng này"* so với `lastNotifiedStage`.
- **S3.14** — *Given* đơn đã có 1 lịch còn hiệu lực, *When* tạo thêm lịch, *Then* bị từ chối; muốn đổi phải hủy lịch cũ (chỉ khi chưa ai nộp phiếu, nếu đã có phiếu trả `INTERVIEW_HAS_SCORECARDS`).

### US5 (P1) — Guard vào vòng Đề nghị (`OFFER`)
- **S3.15** — Hội đồng chưa nộp đủ 100% phiếu $\implies$ chặn `GUARD_SCORECARDS_INCOMPLETE`.
- **S3.16** — Trung bình tiêu chí điểm liệt `< 2.0` (`isDisqualified = true`) $\implies$ chặn `GUARD_DISQUALIFIED`.
- **S3.17** — Có cảnh báo lệch điểm ($\Delta_i \ge 2.0$ hoặc cá nhân $\le 1.5$ tại tiêu chí knock-out) chưa có biên bản calibration $\implies$ chặn `GUARD_VARIANCE_UNRESOLVED`.
- **S3.18** — Điểm tổng $S < \text{passScoreThreshold}$ $\implies$ chặn `GUARD_SCORE_BELOW_THRESHOLD`.

### US6 (P1) — Offer 2 Trạng Thái Độc Lập, Duyệt Offer & Chốt Tuyển Nguyên Tử (`D11`, `D12`, `D13`)
- **S3.19 (Tách độc lập phê duyệt HM và phản hồi Ứng viên):**
  - HR đặt/sửa mức lương đề nghị qua `PATCH /api/applications/:id/offer` (tự đặt lại `offerApprovalStatus = PENDING` và `candidateOfferResponse = PENDING`).
  - Hiring Manager đúng phòng ban (hoặc Admin) quyết định qua `PATCH /api/applications/:id/offer-decision`: `APPROVED`, `REVISION_REQUESTED` (kèm `offerDecisionNote`), hoặc `PENDING` (thu hồi duyệt khi chưa `HIRED`).
  - Ứng viên chính chủ (`candidate.userId === currentUser.id`) chỉ được phản hồi `POST /api/applications/:id/offer-response` (`ACCEPTED` / `DECLINED`) khi đơn ở `OFFER` và `offerApprovalStatus === APPROVED`; nếu `DECLINED`, đơn giữ nguyên ở vòng `OFFER` để HR thương lượng lại hoặc loại có lý do.
- **S3.20 (Chốt chặn `OFFER → HIRED`):** Backend yêu cầu bắt buộc `offerApprovalStatus === APPROVED` (`GUARD_OFFER_NOT_APPROVED`); nếu `candidateOfferResponse !== ACCEPTED`, Frontend hiện cảnh báo xác nhận mềm trước khi HR bấm chốt.
- **S3.21 (Tự đóng Job `D13`):** Khi `filledCount === headcount`, trong cùng transaction: Job & Requisition chuyển `CLOSED`, mọi đơn `ACTIVE` còn lại chuyển `REJECTED` (lý do `"Vị trí đã tuyển đủ"`), và gửi bất đồng bộ email `JOB_AUTO_CLOSED` sau commit.
- **S3.22 (Chống tuyển lố đồng thời `D12` trên PostgreSQL thật):** Khóa hàng `SELECT id FROM applications WHERE id = $1 FOR UPDATE` (chống double-hire cùng 1 ứng viên) kết hợp `UPDATE job_requisitions SET filled_count = filled_count + 1 WHERE id = ? AND filled_count < headcount` (chống tuyển lố giữa nhiều ứng viên khác nhau). Bắn 10 request `HIRED` song song vào Job `headcount = 1` $\implies$ đúng **1 thành công, 9 bị chặn `GUARD_HEADCOUNT_FULL`**.

### US7 (P1) — Sàng lọc CV Thông Minh & Cảnh báo `LOW_TEXT_SCAN` (`D19`, `D21`, `D22`)
- **S3.23** — Khi đơn được phân tích bởi `cv-service`, màn hình Hồ sơ 360° & Kanban hiển thị điểm khớp `matchScore` (`0–100`), 4 thanh điểm thành phần, thẻ kỹ năng Khớp (xanh) / Thiếu (vàng-đỏ), và cho HR lưu quyết định cuối (`cvReview`: `QUALIFIED | HOLD | REJECT`, `fitScore 1.0–5.0` bước `0.5`, `note`).
- **S3.24** — Nếu CV là PDF dạng ảnh phẳng toàn trang (`cvParseStatus = LOW_TEXT_SCAN`), hệ thống bật banner cảnh báo rõ ràng yêu cầu HR mở xem file PDF gốc / đánh giá thủ công thay vì trả lỗi 500 hay điểm 0 vô lý.
- **S3.25** — Khi HR chọn `REJECT` kèm lý do $\ge 5$ ký tự có thể chuyển thẳng đơn sang `REJECTED` theo `D08`.

### US8 (P1) — Kho Nhân Tài (`Talent Pool` — `D23` — Chặng 2 & 4)
- **S3.26** — HR/Admin tra cứu toàn công ty qua `GET /api/talent-pool?skill=&minYears=&search=&page=1&limit=10`; `HIRING_MANAGER` chỉ thấy các ứng viên đã từng nộp ít nhất 1 đơn vào phòng ban của mình (ẩn lịch sử ở phòng ban khác).
- **S3.27** — HR/HM mời ứng viên tiềm năng ứng tuyển vào Job `PUBLISHED` qua `POST /api/talent-pool/:candidateId/invite` (đi qua Modal Xem Trước Email `TALENT_POOL_INVITE` kèm link `/jobs/:jobId`, chặn mời trùng Job ứng viên đã có đơn `ACTIVE`/`HIRED`, không tự tạo đơn giả).

## Bảng Chốt Chặn State Machine (Cập nhật V3)

| Vào vòng | Điều kiện bắt buộc (tất cả phải đúng) |
| :-- | :-- |
| `SCREENING` | Là vòng kế tiếp · có CV `.pdf` hoặc `.docx` hợp lệ (`GUARD_RESUME_MISSING`) |
| `TEST` | Là vòng kế tiếp |
| `INTERVIEW` | Là vòng kế tiếp · có CV `.pdf`/`.docx` hợp lệ · có 1 lịch `SCHEDULED` với 1–5 giám khảo `ACTIVE` hợp lệ |
| `OFFER` | Là vòng kế tiếp · 100% hội đồng đã nộp phiếu · không điểm liệt · cảnh báo lệch (nếu có) đã ký Calibration · điểm tổng $S \ge$ ngưỡng |
| `HIRED` | Là vòng kế tiếp · `offerApprovalStatus === APPROVED` · khóa hàng ứng viên & tăng `filled_count` nguyên tử (`D12`) · tự đóng Job nếu đủ (`D13`) |
| `REJECTED` | Đơn chưa ở trạng thái cuối · lý do từ chối **`>= 5` ký tự** (`GUARD_REJECT_REASON_REQUIRED`) |

## Out of Scope
Nhiều buổi phỏng vấn đồng thời trên cùng 1 đơn, tự động đọc lịch rảnh Google Calendar API, ứng viên tự hủy đơn sau khi đã vào phỏng vấn.
