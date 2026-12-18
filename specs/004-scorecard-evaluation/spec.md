# Feature Spec 004 — Scorecard Engine: Full-Panel Blind Lock, Trọng số, Độ lệch, Điểm liệt, Calibration & PDF Report

**Ưu tiên:** P1 · **Phụ thuộc:** 002, 003 · **Chặng thực thi:** Chặng 1 (Row Lock `D03`, 4 mức Recommendation, F12 Blind Lock, HM Scope), Chặng 3 (Xuất PDF Biên bản Hội đồng, E2E Concurrency `D03`) · **Trạng thái:** Approved (V3 — C+ Hardened)

## Định nghĩa
Job có *n* tiêu chí, trọng số nguyên phần trăm $w_i \in [1, 100]$ ($\sum w_i = 100$, $W_i = w_i / 100$). Hội đồng $m \in [1, 5]$ người, điểm $P_{i,j} \in \{1.0, 1.5, \dots, 5.0\}$ (xử lý bằng số nguyên nửa điểm $h_{i,j} = 2 P_{i,j} \in \{2, 3, \dots, 10\}$ để tránh sai số dấu phẩy động).
- Trung bình tiêu chí: $\bar P_i = \frac{1}{m}\sum_j P_{i,j}$
- Độ lệch: $\Delta_i = \max_j P_{i,j} - \min_j P_{i,j}$
- Điểm tổng hợp: $S = \text{round}\left(\sum_i W_i \bar P_i,\; 2\right)$
- Khuyến nghị (`enum Recommendation` — 4 mức thống nhất): `STRONG_HIRE | HIRE | NO_HIRE | STRONG_NO_HIRE`

## User Stories

### US1 (P1) — Người phỏng vấn nộp phiếu độc lập
- **S4.1** — *Given* tôi thuộc hội đồng (`InterviewParticipant`) và chưa nộp, *When* nộp phiếu chấm **đủ mọi tiêu chí** (1.0–5.0, bước 0.5) kèm `recommendation` (1 trong 4 mức), *Then* phiếu được lưu bất biến, tôi được đánh dấu `hasSubmittedScorecard = true`.
- **S4.2** — *Given* phiếu thiếu tiêu chí, điểm sai bước 0.5, hoặc tôi không thuộc hội đồng, *When* nộp, *Then* bị từ chối (`EVAL_INCOMPLETE_SCORES` / `EVAL_INVALID_SCORE` / `EVAL_NOT_PARTICIPANT`).
- **S4.3** — *Given* tôi đã nộp, *When* nộp lại hoặc sửa, *Then* bị từ chối `EVAL_ALREADY_SUBMITTED` (phiếu bất biến — `D06`).
- **S4.4** — *Given* lịch phỏng vấn đã hủy (`CANCELLED`), *When* nộp phiếu, *Then* bị từ chối.

### US2 (P1) — Full-Panel Blind Lock & Chống Soi F12 Network (`D10`)
- **S4.5** — *Given* hội đồng A, B; A đã nộp, B chưa, *When* B gọi bất kỳ API nào (`evaluations`, `kanban`, `applications/:id`), *Then* payload JSON trả về **không chứa bất kỳ điểm số hay nhận xét nào của A** (kiểm chứng trực tiếp qua F12 Network trong Demo 60 giây).
- **S4.6** — *Given* như S4.5, *When* A xem, *Then* A chỉ thấy phiếu của chính A.
- **S4.7** — *Given* như S4.5, *When* HR / Admin / HM xem, *Then* chỉ thấy tiến độ `"1/2 đã nộp"` và ai đã nộp, **không thấy điểm chi tiết hay `overallScore`**.
- **S4.8** — *Given* 100% hội đồng (cả A và B) đã khóa phiếu, *When* người có quyền xem (đúng phòng ban/hội đồng), *Then* mở khóa toàn bộ bảng điểm chi tiết, trung bình từng tiêu chí, độ lệch $\Delta_i$, điểm liệt và điểm tổng $S$, đồng thời phát sự kiện SSE `BLIND_LOCK_OPENED`.

### US3 (P1) — Tính điểm nguyên tử khi phiếu cuối được nộp (`D03`, `D04`, `D05`)
- **S4.9 (Điểm tổng):** Tiêu chí 60% / 40%; A chấm `4.0 / 3.0`, B chấm `4.0 / 4.0` $\implies$ $\bar P = 4.0 / 3.5$, $S = 3.80$.
- **S4.10 (Độ lệch):** A chấm `5.0`, B chấm `2.0` $\implies$ $\Delta = 3.0 \ge 2.0$ $\implies$ `hasVarianceAlert = true`.
- **S4.11 (Biên lệch):** $\Delta = 1.5$ không bật cảnh báo; $\Delta = 2.0$ bật cảnh báo.
- **S4.12 (Điểm liệt tập thể):** Tiêu chí knock-out có trung bình $\bar P_i < 2.0$ $\implies$ `isDisqualified = true` (kể cả khi $S \ge$ ngưỡng).
- **S4.13 (Điểm liệt cá nhân):** Tiêu chí knock-out có cá nhân chấm $\le 1.5$ nhưng $\bar P_i \ge 2.0$ $\implies$ không loại ngay nhưng bật `hasVarianceAlert = true` (buộc Calibration).
- **S4.14 (Chưa đủ phiếu):** 2/3 người nộp $\implies$ `overallScore = null`, chưa bật cờ nào (`D03`).
- **S4.15 (Khóa hàng chống Race Condition `D03`):** Trong `submitScorecard`, transaction khóa hàng `SELECT id FROM interviews WHERE id = $1 FOR UPDATE` trước khi đếm phiếu đã nộp. Khi 2 giám khảo cuối cùng nộp đồng thời trên PostgreSQL thật, giao dịch chạy tuần tự hóa trên dòng `interview`, đảm bảo **luôn** chuyển `interview.status = COMPLETED` và tính đúng `overallScore` (không bao giờ kẹt `NULL`).

### US4 (P1) — Calibration (`D05`)
- **S4.16** — *Given* đơn có `hasVarianceAlert = true`, *When* HR, Admin hoặc Hiring Manager đúng phòng ban (`departmentId != null`) ghi biên bản calibration ($\ge 10$ ký tự), *Then* lưu `calibrationNote`, `calibratedBy`, `calibratedAt`, ghi `audit_logs` và mở khóa chốt chặn lệch điểm.
- **S4.17** — *Given* đơn chưa đủ phiếu hoặc không có cảnh báo, *When* ghi biên bản, *Then* bị từ chối (`CALIB_NOT_REQUIRED`).
- **S4.18** — *Given* đơn bị điểm liệt (`isDisqualified = true`), *When* ghi biên bản, *Then* biên bản không bao giờ gỡ được `isDisqualified`.

### US5 (P2) — So sánh & xếp hạng ứng viên của Job
- **S4.19** — *Given* HR / Admin / HM đúng phòng ban mở `GET /api/jobs/:jobId/comparison`, *Then* trả bảng xếp hạng theo `overallScore` giảm dần, trung bình từng tiêu chí, tô cảnh báo ô $\Delta_i \ge 2.0$, gắn nhãn điểm liệt; đơn chưa đủ phiếu hiển thị trạng thái đang chấm và không lộ điểm.

### US6 (P2 — Chặng 3) — Xuất PDF Biên Bản Tổng Hợp Đánh Giá Hội Đồng
- **S4.20** — *Given* đơn đã hoàn tất 100% phiếu chấm (đã thoát Blind Lock), *When* HR, Admin hoặc HM đúng phòng ban gọi `GET /api/applications/:id/evaluation-report.pdf`, *Then* trả tệp PDF tiếng Việt đầy đủ (thông tin ứng viên, kết quả khớp CV–JD, ma trận điểm từng giám khảo × tiêu chí, độ lệch $\Delta_i$, Điểm liệt, Biên bản Calibration, trạng thái duyệt Offer & dấu thời gian kiểm toán). Nếu chưa thoát Blind Lock hoặc sai phòng ban $\implies$ từ chối `403`.

## Functional Requirements
- **FR-401** Thuật toán chấm là hàm thuần (`scoring.engine.ts`), kết quả tất định.
- **FR-402** Tính bằng đơn vị nửa điểm nguyên (`score * 2`), không sai số dấu phẩy động ở biên `2.0`.
- **FR-403** Blind Lock áp dụng ở tầng service trên **mọi** API trả về điểm (`kanban`, `applications/:id`, `evaluations`, `comparison`, `evaluation-report.pdf`).

## Out of Scope
Sửa/rút phiếu sau khi nộp, trọng số riêng theo từng giám khảo, chuẩn hóa điểm theo độ "khó tính" của giám khảo.
