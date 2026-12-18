# Bản Thiết Kế Nâng Cấp Toàn Diện Đồ Án Internal Enterprise ATS — Phương Án C+ (Đồng Bộ Đề Cương ĐATN)

- **Ngày lập:** 2026-12-13 · **Cập nhật đồng bộ Cẩm nang #364 (Tổ 4):** 2026-12-17
- **Đề tài:** Xây dựng hệ thống hỗ trợ tuyển dụng và quản lý đánh giá ứng viên (*Internal Enterprise ATS & Candidate Evaluation Management System*)
- **Đơn vị đào tạo:** Khoa Công nghệ thông tin — Trường Đại học Đại Nam (ĐATN khóa K17, năm học 2026–2027 · Tổ 4: Phần mềm Doanh nghiệp, TMĐT, Sự kiện & BI)
- **Sinh viên thực hiện:** Nguyễn Đình Bảo Linh (`1771020417` — CNTT 17-09) · **GVHD:** ThS. Lê Thái Bảo
- **04 Cổng gác bắt buộc & Kỷ luật Tổ 4:**
  - **Hàng tuần (trước 20:00 Chủ Nhật):** Nộp 3 minh chứng (Commit Git trải đều + Video chạy thật 60–90s + Báo cáo tuần) & họp Tổ 30 phút.
  - **G1 — Nộp Đề cương ĐATN:** `15/12/2026` *(Đã hoàn thiện bản đồng bộ)*
  - **G2 — Kiểm tra tiến độ 50–60%** (khung ATS + mô-đun bóc tách CV PDF/DOCX & đối sánh JD chạy thật): `11–15/01/2027`
  - **Khóa 100% code Lõi MVP trước Tết:** `31/01/2027`
  - **Thực nghiệm 50 CV + kiểm thử OWASP/Concurrency & viết Chương 4–5:** `01–15/02/2027`
  - **G3 — Nộp Khoa kiểm soát chất lượng:** `22/02/2027` · **Nộp chính thức:** `22/02–02/03/2027`
  - **G4 — Bảo vệ trước Hội đồng:** `03–08/03/2027` (+07 ngày chỉnh sửa sau bảo vệ)
- **Trạng thái tài liệu:** Đã qua kiểm định kiến trúc (Builder Check) & đồng bộ Cẩm nang #364 — **Đã chốt (Approved)**

---

## 1. Mục Đích & Lý Do Nâng Cấp (Intent & Why)

Dự án hiện đã có nền tảng tốt ở tầng luật nghiệp vụ thuần (State Machine pipeline, Weighted Scorecard engine, Blind Evaluation Policy) và giao diện ban đầu cho 5 vai trò. Tuy nhiên, kiểm toán toàn diện mã nguồn cho thấy **12 nhóm lỗ hổng nghiêm trọng** về bảo mật (OWASP), migration CSDL (xung đột SQLite/PostgreSQL), dữ liệu mẫu sai toán, đồng bộ Full-Stack nửa vời (`>12` thao tác chỉ chạy `localStorage` + bão `~90` HTTP calls mỗi lần cập nhật), thiếu hoàn toàn **trụ cột bóc tách CV (PDF/DOCX) & đối sánh JD–CV giải thích được** mà Đề cương ĐATN đặt làm trọng tâm, và chưa có bằng chứng kiểm thử định lượng trên PostgreSQL/bộ 50 CV thật.

Mục tiêu của bản thiết kế **Phương án C+** là biến đồ án thành một hệ thống **Full-Stack chuẩn doanh nghiệp, 100% khớp và vượt chuẩn cả 5 tiêu chí đánh giá của Đề cương ĐATN**, đủ độ sâu kỹ thuật và bằng chứng thực nghiệm để hướng tới mức **9.5 – 10.0 điểm** trước Hội đồng bảo vệ.

---

## 2. Mục Tiêu, Phi Mục Tiêu & Phản Mục Tiêu (Goals, Non-Goals, Anti-Goals)

### 2.1. Mục tiêu bắt buộc (Goals — gắn trực tiếp 5 Tiêu chí Đề cương)
1. **Độ chính xác bóc tách CV & phát hiện trùng (`Tiêu chí 1 Đề cương` & Học phần 1 Cẩm nang):**
   - Hỗ trợ đầy đủ `.pdf` (bố cục 1 cột & 2 cột) và `.docx` (`<= 5 MB`), cả tiếng Việt và tiếng Anh.
   - Đạt **Precision/Recall $\ge 90\%$** (chuẩn Cẩm nang $\ge 92\%$, đích nội bộ **$\ge 95\%$**) với thông tin liên hệ (Email, SĐT) và **$\ge 80\%$** (chuẩn Cẩm nang $\ge 82\%$, đích nội bộ **$\ge 85\%$**) với danh mục kỹ năng chuyên môn trên bộ dữ liệu kiểm thử chuẩn **50 CV giả lập + 12 JD** — **báo cáo tách bạch F1 riêng từng nhóm (PDF 1 cột / PDF 2 cột / DOCX / Việt / Anh)** không gộp chung để che lỗi.
   - Kèm **3 tệp CV PDF dạng ảnh phẳng toàn trang (không có text layer)** làm *"Ca lỗi trung thực"* (Mục 1.4 Cẩm nang): hệ thống phát hiện `LOW_TEXT_SCAN` và cảnh báo HR xem file gốc/nhập tay.
   - Phát hiện chính xác ứng viên từng tồn tại trong kho nhân tài (**Talent Pool** — `D09`), chặn nộp trùng cùng 1 Job (`409 Conflict`).
2. **Minh bạch tuyệt đối bộ chấm độ khớp JD–CV (`Tiêu chí 2 Đề cương`):**
   - Không chấm điểm hộp đen: tách rõ 4 điểm thành phần theo trọng số cấu hình được bởi HR (`Kỹ năng bắt buộc`, `Kỹ năng cộng thêm`, `Kinh nghiệm/Học vấn`, `Độ tương đồng ngữ nghĩa`), hiển thị thẻ xanh (khớp) / vàng-đỏ (thiếu) và cho HR lọc, sắp xếp, ghi đè quyết định sàng lọc có lưu vết.
3. **Tính khách quan của hội đồng chấm điểm (`Tiêu chí 3 Đề cương`):**
   - Duy trì **Full-Panel Blind Evaluation Lock (`D10`)**: khóa chéo điểm và nhận xét cho đến khi 100% giám khảo trong hội đồng hoàn tất nộp phiếu bất biến (`D06`) — chặt hơn yêu cầu tối thiểu của Đề cương.
   - Tự động tính điểm tổng hợp $S$ (bước `0.5`, dùng số nguyên nửa điểm), cờ Điểm liệt (`D04`) và cảnh báo độ lệch $\Delta_i \ge 2.0$ buộc ký Biên bản Hiệu chuẩn (`D05`) ngay trong transaction nộp phiếu cuối kèm khóa hàng chống race condition.
4. **Hiệu năng & độ mượt luồng điều phối tuyển dụng (`Tiêu chí 4 Đề cương`):**
   - Thời gian bóc tách + chấm độ khớp 1 tệp CV đạt **`p95 <= 2.5 giây`** (mục tiêu thực tế `< 1.0 giây` trên CPU) trên bộ `N = 50` hồ sơ.
   - Luồng Kanban kéo-thả State Machine, xếp lịch phỏng vấn kèm `.ics` chuẩn RFC 5545, **xem trước & xác nhận Email trước khi gửi**, duyệt Offer, chốt tuyển nguyên tử (`D12/D13`), Dashboard phễu & Time-to-Hire hoạt động 100% trên PostgreSQL (0 local-only, 0 N+1 waterfall).
5. **Bảo mật dữ liệu hồ sơ cá nhân theo OWASP ASVS v4.0.3 (`Tiêu chí 5 Đề cương`):**
   - Đóng 100% lỗ hổng P0: chặn leo thang đặc quyền khi đăng ký, khóa toàn bộ 7 API IDOR và lỗ hổng `HM.departmentId === null`, stream tệp CV qua API có xác thực (gỡ `express.static('/uploads')`), kiểm tra magic bytes PDF/DOCX chống Stored XSS, ẩn `salaryRange`/Offer với vai trò không có thẩm quyền, ẩn toàn bộ dữ liệu nội bộ tại `/track/:token` (`D15`), và ghi bảng `audit_logs` thực sự trong PostgreSQL.
6. **Chất lượng phần mềm, UI Craft & Kiểm chứng 3 tầng:**
   - Tách kiến trúc modular ở cả Backend (NestJS + Swagger `/api/docs`) và Frontend (React Router v7 + TanStack Query v5 + code-splitting `< 350 KB` initial chunk).
   - UI Harness đạt **0 vi phạm trên đủ 5 vai trò + toàn bộ 20 file dùng chung**.
   - Kiểm chứng tự động 3 tầng: Unit Tests (Jest + Pytest + Vitest), Integration & Concurrency E2E trên PostgreSQL thật (`supertest`), và Playwright E2E 5 vai trò + Load Benchmark.
   - Bổ sung 2 điểm nhấn trình diễn trực tiếp: **Xuất PDF Biên bản Tổng hợp Đánh giá Hội đồng + Excel Analytics** và **Thông báo Realtime qua Server-Sent Events (SSE)**.

### 2.2. Phi mục tiêu (Non-Goals — khớp Mục 4.2 Đề cương)
- Không xây sàn việc làm đa doanh nghiệp thu phí quảng cáo kiểu TopCV / VietnamWorks.
- Không tự phát triển hạ tầng video call WebRTC nội bộ (chỉ nhúng link Google Meet / Microsoft Teams / Zoom vào lịch phỏng vấn và tệp `.ics`).
- Không xây dựng pipeline OCR nặng GPU cho CV dạng ảnh chụp/scan (hệ thống chỉ nhận diện CV dạng ảnh ít text qua cờ `LOW_TEXT_SCAN`, cảnh báo HR xem trực tiếp file gốc, và đưa OCR vào phần hướng phát triển ở Chương 5).
- Không phụ thuộc LLM/API đám mây trả phí bên ngoài (OpenAI/Gemini API) trong lõi chấm độ khớp CV–JD để đảm bảo tính tất định, chi phí bằng 0, không rò rỉ dữ liệu PII ứng viên ra ngoài (tuân thủ Mục 12 Cam kết học thuật trong Đề cương).

### 2.3. Phản mục tiêu (Anti-Goals — điều làm dự án thất bại dù vẫn chạy được)
- **Tuyệt đối cấm** cơ chế "nuốt lỗi API rồi ghi giả vào `localStorage`" — mọi thao tác ghi bắt buộc đi qua PostgreSQL và rollback trạng thái UI minh bạch nếu thất bại.
- **Tuyệt đối cấm** lưu mật khẩu plaintext trong `localStorage` hoặc trả `passwordHash` từ API.
- **Tuyệt đối cấm** test giả lập concurrency bằng mảng JS trong RAM làm bằng chứng cho Chương 4–5 — mọi kết luận về `D12` (chống tuyển lố) và `D03` (nộp phiếu đồng thời) phải chạy trên PostgreSQL thật.
- **Tuyệt đối cấm** sai lệch giữa tài liệu (`AGENTS.md`, `DECISIONS.md`, `README.md`, `MASTER.md`, Đề cương) với hành vi thực tế của mã nguồn.

---

## 3. Các Phương Án Đã Cân Nhắc & Quyết Định Đã Chốt (Approaches)

### 3.1. Phương án tổng thể hệ thống
| Phương án | Mô tả | Đánh đổi | Quyết định |
| :--- | :--- | :--- | :---: |
| **A — Vững chắc & Sạch lỗi** | Vá build/migration/bảo mật P0 + Swagger + UI Harness + E2E cơ bản, giữ `store.ts` cũ và bỏ qua Python CV service. | Nhanh nhưng **không đáp ứng** 1 trong 2 trụ cột lớn nhất của Đề cương (bóc tách PDF/DOCX + đối sánh JD). | Loại |
| **B — Chuẩn doanh nghiệp (Node.js thuần)** | Đủ Full-Stack Router + TanStack Query + Modular + E2E thật, dùng `pdf-parse` cơ bản trong Node.js. | Chặt chẽ về web engineering nhưng yếu ở xử lý PDF 2 cột, DOCX và thực nghiệm Precision/Recall 50 CV theo Đề cương. | Loại |
| **C+ — Hybrid NestJS + Python FastAPI CV Service + Full-Stack & Wow Factors** | Giữ lõi NestJS/Prisma/PostgreSQL + xây dịch vụ `cv-service` Python (FastAPI + PyMuPDF + python-docx + Hybrid Matching) + Full-Stack React Router/TanStack Query + Talent Pool + Email Preview + SSE + Xuất PDF/Excel + Kiểm chứng 3 tầng & Benchmark 50 CV. | Khối lượng lớn hơn nhưng bám **100% Đề cương** (đã mở sẵn kiến trúc `Node.js + Python CV Service`) và tối ưu cho quỹ thời gian ~2.5 tháng. | **ĐÃ CHỌN** |

### 3.2. Phương án thuật toán Semantic Matching trong `cv-service`
| Phương án | Cơ chế | Đánh đổi | Quyết định |
| :--- | :--- | :--- | :---: |
| **Option 1 — Hybrid nhẹ Offline CPU** | `Skill Ontology (VN/EN)` + `TF-IDF (word + char_wb n-gram)` + tùy chọn model nhẹ `paraphrase-multilingual-MiniLM-L12-v2` (ONNX Runtime / Sentence-Transformers) chạy 100% offline trên CPU, tự fallback về TF-IDF nếu tắt model. | Kết hợp độ chính xác cao cho câu chữ Việt–Anh khác từ vựng với tốc độ nhanh (`p95 < 1.0s`), không cần GPU/API key, rất thuyết phục khi bảo vệ. | **ĐÃ CHỌN** |
| **Option 2 — Thuần IR cổ điển** | Chỉ `TF-IDF Cosine + BM25 + Skill Ontology`. | Siêu nhẹ nhưng khó bắt ngữ nghĩa chéo Việt–Anh khi mô tả dự án không trùng từ khóa. | Dùng làm fallback & baseline so sánh trong Chương 4! |

> **Điểm ăn tiền cho Báo cáo (Chương 4):** Vì `cv-service` hỗ trợ chạy cả 2 chế độ (`tfidf` baseline và `hybrid-onnx`), sinh viên có thể chạy bảng so sánh thực nghiệm **Baseline (TF-IDF thuần) vs. Hybrid (Ontology + TF-IDF + Multilingual MiniLM ONNX)** trên cùng bộ 50 CV + 12 JD — tăng mạnh giá trị khoa học!

---

## 4. Ràng Buộc Kỹ Thuật & Môi Trường (Constraints)

1. **Môi trường phát triển thực tế trên máy Windows:**
   - Node.js `v24.15.0`, Docker `29.1.3` (cần mở Docker Desktop khi chạy container PostgreSQL/Mailpit/CV Service).
   - Máy Windows hiện có sẵn `py -3.10` và `py -3.14` (cùng `pip 25.3`); lệnh `python` mặc định trên PATH đang trỏ tới `Python 3.7.9` cũ → mọi script hướng dẫn Windows bắt buộc chỉ rõ dùng `py -3.10` (hoặc tạo `.venv` trong `cv-service/` bằng `py -3.10`) để tương thích 100% bánh xe cài đặt (`PyMuPDF`, `onnxruntime`, `scikit-learn`, `python-docx`), còn trong Docker sử dụng cố định image `python:3.11-slim` đúng bảng công nghệ 5.2 của Đề cương.
   - Shell PowerShell 5.1 trên Windows: mọi script hỗ trợ không dùng `&&`.
2. **Quy ước nghiệp vụ cốt lõi `D01–D24`:**
   - Bảo toàn toàn bộ `D01–D20` trong `docs/DECISIONS.md` (cập nhật đồng bộ lại các điểm lệch như `Recommendation` có 4 mức, lý do từ chối `>= 5` ký tự, khóa `passScoreThreshold` khi có đơn).
   - Bổ sung 4 quyết định kiến trúc mới (`D21–D24`):
     - **`D21` — CV Upload & Parsing (PDF/DOCX):** Chấp nhận `.pdf` và `.docx` (`<= 5 MB`), kiểm tra magic bytes + cấu trúc ZIP DOCX; lưu ngoài webroot, stream qua API có Auth; trích xuất tự động qua `cv-service` (Python) lúc nộp đơn và cho phép HR bấm "Phân tích lại" sau khi cập nhật cấu hình JD.
     - **`D22` — Explainable JD–CV Matching & HR Override:** Điểm khớp tổng `0..100` tính minh bạch từ 4 thành phần có trọng số do HR cấu hình (`∑ = 100%`); kết quả tự động lưu vào `cv_match_json` / `match_score`, còn quyết định sàng lọc cuối (`cv_review_json`: `QUALIFIED | HOLD | REJECT`) luôn thuộc quyền con người (HR) có ghi vết `reviewedBy` / `reviewedAt`.
     - **`D23` — Talent Pool & Email Preview Confirmation:** Mỗi `Candidate` lưu bộ kỹ năng đã chuẩn hóa (`extracted_skills`) và số năm kinh nghiệm để tra cứu Kho Nhân Tài; mọi email gửi ra (xác nhận nộp đơn, mời/đổi/hủy phỏng vấn kèm `.ics`, cảm ơn/từ chối, mời nhận việc) đều hỗ trợ chế độ **xem trước & xác nhận từ HR** (riêng email xác nhận nộp đơn của ứng viên và email tự động đóng Job `D13` gửi tự động sau commit), đồng thời lưu vết vào `email_logs` (không rollback nghiệp vụ nếu SMTP lỗi theo `D16`).
     - **`D24` — OWASP ASVS v4.0.3 & Unified Executive Design System:** Toàn bộ API áp dụng Defense-in-Depth (RBAC + Scope + Input Validation + Helmet + Rate Limit + Audit Logs DB); toàn bộ 5 Portal và 20 file dùng chung tuân thủ 1 nguồn sự thật Executive Zero-Purple Palette, email mẫu `@ats.local`, mã lỗi thống nhất Backend = Frontend.

---

## 5. Thiết Kế Chi Tiết Hệ Thống (Detailed Design)

### 5.1. Kiến Trúc Triển Khai & Giao Tiếp Liên Dịch Vụ

```text
d:\LapTrinh\DoAn\
├── backend/              # NestJS 11 + Prisma 6 + PostgreSQL 16 + Swagger + Jest/Supertest
├── cv-service/           # Python 3.11 (local py -3.10) + FastAPI + PyMuPDF + python-docx + Pytest
├── datasets/             # Bộ 12 JD + 50 CV giả lập đa bố cục (1-col/2-col PDF, DOCX, VN/EN) + 3 CV ảnh scan + ground_truth.json
├── benchmarks/           # Kết quả đo kiểm tái lập: *.csv gốc, biểu đồ *.png sắc nét, hardware_env.json (Checklist QC #3)
├── frontend/             # React 19 + Vite 6 + React Router v7 + TanStack Query v5 + Tailwind + Motion + Vitest
├── e2e/                  # Playwright E2E tests (5 vai trò + Public /careers & /track/:token)
├── scripts/ui-harness/   # Static UI Craft & Consistency Gate (quét toàn bộ frontend/src)
├── docs/                 # DECISIONS.md, data-model.md, HARNESS_ENGINEERING.md, OWASP_CHECKLIST.md, DEMO_SCRIPT.md
└── docker-compose.yml    # postgres (5433), mailpit (1025/8025), cv-service (8001), backend (3000), frontend (5173)
```

- **Giao tiếp `backend` ↔ `cv-service`:**
  - HTTP nội bộ `CV_SERVICE_URL` (mặc định `http://localhost:8001`, trong Docker `http://cv-service:8001`), xác thực bằng header `X-Internal-Api-Key`.
  - Timeout per-call `8000ms` (mục tiêu thực tế `< 1000ms`), chế độ **Graceful Degradation**: nếu `cv-service` tạm ngoại tuyến khi ứng viên nộp đơn, hồ sơ vẫn được lưu an toàn vào PostgreSQL với `cvParseStatus = 'PENDING_RETRY'` và HR có thể bấm "Phân tích lại CV" khi dịch vụ sẵn sàng (không làm rớt đơn ứng viên).
- **Xác thực JWT & Refresh Token:**
  - `accessToken` ngắn hạn (`30m` — cấu hình qua `JWT_EXPIRES_IN`), đính kèm `Authorization: Bearer`.
  - `refreshToken` dài hạn (`7d`), lưu trong **HttpOnly SameSite=Lax Cookie** (và lưu SHA-256 hash trong bảng `refresh_tokens` để hỗ trợ **Refresh Rotation** + **Logout thu hồi tức thì** + khóa tài khoản tự động vô hiệu hóa phiên đang mở).
  - Axios Response Interceptor ở Frontend tự gọi `POST /api/auth/refresh` 1 lần duy nhất (kèm mutex tránh gọi trùng) khi nhận `401`; nếu refresh cũng fail thì xóa phiên và điều hướng sạch về `/login`.

---

### 5.2. Thiết Kế Cơ Sở Dữ Liệu PostgreSQL 16 (16 Bảng — Mở Rộng Sạch Từ 13 Bảng Gốc)

> **Quyết định thiết kế (Đề xuất của kiến trúc sư):** Ngoài 13 bảng gốc đã định nghĩa trong `docs/data-model.md`, bổ sung **3 bảng vận hành thực thụ** (`audit_logs`, `email_logs`, `refresh_tokens`) thành **16 bảng** để khép kín kiểm toán OWASP, lịch sử hộp thư có xem trước và thu hồi phiên đăng nhập. *(Nếu muốn trình bày gọn trong báo cáo, nhóm rõ: 13 bảng Nghiệp vụ lõi + 3 bảng Bảo mật & Hạ tầng).*

#### Các thay đổi cụ thể trên `backend/prisma/schema.prisma`:
1. **Enum `Recommendation`:** Bổ sung `STRONG_NO_HIRE` (`STRONG_HIRE | HIRE | NO_HIRE | STRONG_NO_HIRE`) để đồng nhất 100% giữa Prisma, Backend, Frontend và `docs/setup_database_ssms.sql`.
2. **Enum mới:**
   - `CvParseStatus`: `PENDING | PARSED | LOW_TEXT_SCAN | FAILED`
   - `OfferApprovalStatus` *(tách độc lập với phản hồi ứng viên)*: `PENDING | APPROVED | REVISION_REQUESTED`
   - `CandidateOfferResponse` *(tách độc lập với phê duyệt nội bộ của HM)*: `PENDING | ACCEPTED | DECLINED`
   - `EmailStatus`: `SENT | FAILED`
3. **Mở rộng các bảng hiện hữu:**
   - `job_requisitions`: thêm `salaryRange String? @map("salary_range")`, `decisionNote String? @map("decision_note")`.
   - `jobs`: thêm `matchingConfigJson Json? @map("matching_config_json")` chứa `{ requiredSkills: string[], preferredSkills: string[], minYearsExperience: number, educationLevel?: string, weights: { requiredSkills: number, preferredSkills: number, experience: number, semantic: number } }`.
   - `candidates`: thêm `userId Int? @unique @map("user_id")` (FK tới `users.id` để gắn chặt quyền sở hữu tài khoản `CANDIDATE` theo OWASP ASVS V4), `extractedSkills String[] @default([]) @map("extracted_skills")`, `yearsExperience Float? @map("years_experience")`, `educationLevel String? @map("education_level")`, `latestParsedJson Json? @map("latest_parsed_json")` để truy vấn Kho Nhân Tài (`Talent Pool`) tức thì.
   - `applications`: thêm:
     - `resumeOriginalName String? @map("resume_original_name")`, `resumeMimeType String? @map("resume_mime_type")`
     - `cvParseStatus CvParseStatus @default(PENDING) @map("cv_parse_status")`
     - `cvParsedJson Json? @map("cv_parsed_json")`
     - `cvMatchJson Json? @map("cv_match_json")`
     - `matchScore Decimal? @map("match_score") @db.Decimal(5, 2)` (thang `0.00–100.00`, đánh index để sắp xếp/lọc nhanh)
     - `offerSalary String? @map("offer_salary")`, `offerApprovalStatus OfferApprovalStatus @default(PENDING) @map("offer_approval_status")`, `offerDecisionNote String? @map("offer_decision_note")`, `candidateOfferResponse CandidateOfferResponse @default(PENDING) @map("candidate_offer_response")`, `offerRespondedAt DateTime? @map("offer_responded_at")`, `lastNotifiedStage StageCode? @map("last_notified_stage")`
4. **3 bảng mới:**
   - `audit_logs`: `id`, `actorId Int?`, `actorRole Role?`, `action String` (vd `USER_CREATE`, `JOB_PUBLISH`, `STAGE_TRANSITION`, `CV_RESUME_VIEW`, `OFFER_APPROVE`, `CALIBRATION_SIGN`), `entityType String`, `entityId Int?`, `departmentId Int?`, `metadataJson Json?`, `ipAddress String?`, `createdAt`.
   - `email_logs`: `id`, `applicationId Int?`, `templateCode String`, `recipientEmail String`, `subject String`, `bodyPreview String`, `hasIcs Boolean`, `sentBy Int?`, `status EmailStatus`, `errorMessage String?`, `createdAt`.
   - `refresh_tokens`: `id`, `userId Int`, `tokenHash String @unique`, `expiresAt DateTime`, `revokedAt DateTime?`, `createdAt`.
5. **Migration SQL PostgreSQL sạch (xóa hoàn toàn vết SQLite):**
   - Xóa `backend/prisma/dev.db` và thư mục migration SQLite cũ; tạo migration PostgreSQL mới kèm raw SQL constraints:
     - `CHECK (headcount > 0 AND filled_count >= 0 AND filled_count <= headcount)` trên `job_requisitions`.
     - `CHECK (pass_score_threshold >= 1.00 AND pass_score_threshold <= 5.00)` trên `jobs`.
     - `CHECK (weight_percent >= 1 AND weight_percent <= 100)` trên `scorecard_criteria`.
     - `CHECK (score >= 1.0 AND score <= 5.0 AND (score * 2) = FLOOR(score * 2))` trên `evaluation_scores`.
     - Partial Unique Index cho `D01`: `CREATE UNIQUE INDEX uq_active_interview_per_application ON interviews (application_id) WHERE status <> 'CANCELLED';`.
     - Bổ sung toàn bộ index còn thiếu: `interview_participants(interviewer_id)`, `users(role, status)`, `users(department_id)`, `job_requisitions(department_id)`, `applications(candidate_id)`, `applications(current_stage_id)`, `applications(job_id, match_score DESC)`, `interviews(scheduled_at)`, `evaluations(interviewer_id)`, `audit_logs(created_at DESC)`, `audit_logs(entity_type, entity_id)`, và GIN index trên `candidates(extracted_skills)` cho tìm kiếm Talent Pool.
   - Cập nhật đồng bộ `docs/setup_database_ssms.sql` (chú thích rõ là tài liệu đối chiếu T-SQL) và `docs/data-model.md`.

---

### 5.3. Thiết Kế Bảo Mật Theo OWASP ASVS v4.0.3 (Trụ Cột 1)

| Nhóm OWASP ASVS | Biện pháp kỹ thuật bắt buộc trong mã nguồn |
| :--- | :--- |
| **V2 — Authentication** | `bcrypt` cost 10; chống timing oracle khi login (chạy `bcrypt.compare` giả khi user không tồn tại); bắt buộc `JWT_SECRET` khác mặc định khi `NODE_ENV=production`; mật khẩu tối thiểu 8 ký tự gồm chữ hoa, chữ thường, số; Refresh Token Rotation + Logout thu hồi DB; đổi mật khẩu thật `PATCH /api/auth/change-password`. |
| **V4 — Access Control (RBAC & Ownership)** | 1) `POST /api/auth/register` **ép cứng `Role.CANDIDATE`** (bỏ qua mọi trường `role`/`departmentId`).<br/>2) **Chống chiếm quyền hồ sơ Ứng viên (`Candidate.userId` — Đã chốt):** Không tự động ánh xạ theo `email` chưa xác thực. Nộp đơn khi đã đăng nhập `CANDIDATE` sẽ gắn ngay `candidate.userId = currentUser.id`; nộp ẩn danh trên `/careers` giữ `userId = null`, muốn quản lý/phản hồi Offer trong Portal phải gọi `POST /api/applications/claim` với `trackingToken` (xác minh token hợp lệ và hồ sơ chưa gắn tài khoản khác; tài khoản seed mẫu được liên kết sẵn). Khi `D09` gộp 2 lần nộp trùng SĐT nhưng khác email, quyền sở hữu đi theo `candidate.userId` đã xác lập (không rò rỉ sang email thứ 2 chưa được claim).<br/>3) Gắn `@Roles(...)` tường minh cho 100% endpoint nội bộ.<br/>4) Hàm helper tập trung `assertDepartmentScope(actor, departmentId)` — nếu `actor.role === HIRING_MANAGER` mà **`actor.departmentId === null`** thì **TỪ CHỐI NGAY `403 RBAC_SCOPE_DENIED`**.<br/>5) **Phân cấp bảo mật 3 tầng lương *(Quyết định kiến trúc sư)*:** (a) `jobs.salaryRange` (khung lương công bố) hiển thị trên `/careers`, nhưng **bị loại khỏi payload của `INTERVIEWER`** ở màn hình chấm điểm để chống thiên kiến; (b) `job_requisitions.salaryRange` (trần ngân sách nội bộ) chỉ `ADMIN`, `HR`, `HIRING_MANAGER` đúng phòng ban thấy; (c) `applications.offerSalary` (mức lương đề nghị cá nhân) chỉ `ADMIN`, `HR`, `HIRING_MANAGER` đúng phòng ban thấy, còn `CANDIDATE` chính chủ (`candidate.userId === currentUser.id`) **chỉ thấy khi đơn ở vòng `OFFER` với `offerApprovalStatus === APPROVED` hoặc vòng `HIRED`**; **`INTERVIEWER` tuyệt đối không bao giờ thấy**.<br/>6) Ma trận quyền truy cập `GET /jobs/:id/kanban`, `GET /applications/:id`, `GET /applications/:id/resume/file`, `GET /analytics/*`: `ADMIN`/`HR` toàn công ty (tôn trọng Blind Lock); `HIRING_MANAGER` khóa chặt theo phòng ban mình; `INTERVIEWER` chỉ ứng viên trong hội đồng được gán; `CANDIDATE` bị chặn `403` toàn bộ endpoint nội bộ.<br/>7) `GET /api/departments` tách 2 mức: bản `@Public()` chỉ trả `{ id, name }`; bản nội bộ `GET /api/admin/departments` trả trưởng phòng & thống kê. |
| **V5 — Validation & File Upload** | 1) Kích hoạt `ValidationPipe({ whitelist: true, forbidNonWhitelisted: true, transform: true })` toàn cục với đầy đủ DTO `class-validator` cho mọi endpoint.<br/>2) Validate UUID trước khi truy vấn `GET /api/public/track/:token` (sai format trả `404 TRACK_NOT_FOUND`, không 500).<br/>3) Upload CV: Multer nhận vào bộ nhớ tạm hoặc file temp, kiểm tra `file.size <= 5MB`, kiểm tra phần mở rộng **VÀ** MIME **VÀ** **magic bytes** (`%PDF-` cho PDF; `50 4B 03 04` + kiểm tra entry `[Content_Types].xml` và `word/document.xml` bằng `adm-zip`/ZIP parser cho DOCX, chống Zip Bomb giới hạn giải nén `< 20MB`), đổi tên thành `<uuid>.pdf` / `<uuid>.docx`, lưu thư mục ngoài webroot, `fs.unlink` ngay lập tức nếu nghiệp vụ lỗi.<br/>4) Gỡ bỏ hoàn toàn `express.static('/uploads')`; stream file qua `GET /api/applications/:id/resume/file` kèm header `X-Content-Type-Options: nosniff`, `Cache-Control: private, no-store`, ghi log truy cập CV vào `audit_logs`. |
| **V7 & V14 — Error Handling & HTTP Hardening** | Bật `helmet()`, cấu hình CORS theo `CORS_ORIGINS` (không reflect arbitrary origin), bật `@nestjs/throttler` (Login: `5 req/phút`, Register: `3 req/phút`, Apply: `5 req/phút`, Track: `20 req/phút`), `DomainExceptionFilter` ẩn toàn bộ chi tiết nội bộ cho lỗi `500` và ghi log server chuẩn cấu trúc. |
| **Concurrency & Integrity** | Dùng `SELECT ... FOR UPDATE` trong `prisma.$transaction` cho: (a) `submitScorecard` khóa dòng `interviews` chống race condition `D03`; (b) `transitionStage` khóa dòng `applications` chống double-hire `D12` và khóa `jobs` khi auto-close `D13`; (c) `scheduleInterview` khóa dòng `applications` bảo vệ `D01`; (d) `putStages`/`putCriteria` khóa dòng `jobs` bảo vệ `S2.7`; bắt lỗi Prisma `P2002` ánh xạ sang `409 APPLY_DUPLICATE_JOB`. |

---

### 5.4. Thiết Kế Dịch Vụ `cv-service/` (Python 3.11 + FastAPI — Trụ Cột 2)

#### A. Cấu trúc thư mục `cv-service/`
```text
cv-service/
├── Dockerfile                  # python:3.11-slim + wheel pre-install
├── requirements.txt            # fastapi, uvicorn, pymupdf, python-docx, scikit-learn, pydantic, pytest, httpx (+ optional onnxruntime/tokenizers)
├── app/
│   ├── main.py                 # FastAPI app, X-Internal-Api-Key middleware, /health, /parse, /match, /parse-and-match
│   ├── schemas.py              # Pydantic v2 Request/Response DTOs
│   ├── parsers/
│   │   ├── pdf_parser.py       # PyMuPDF (fitz) layout-aware block clustering (1 cột & 2 cột) + LOW_TEXT_SCAN check
│   │   ├── docx_parser.py      # python-docx duyệt theo thứ tự XML body (paragraphs + borderless layout tables)
│   │   └── docx_preview.py     # Chuyển DOCX sang HTML sạch đã sanitize (chống XSS) để xem song song Scorecard
│   ├── extractors/
│   │   ├── contact.py          # Regex + heuristics trích xuất FullName, Email, SĐT VN (+84/84/0), GitHub/LinkedIn
│   │   ├── skills.py           # Boundary-aware matcher trên Skill Ontology VN/EN (~300+ kỹ năng)
│   │   ├── experience.py       # Phân tách mốc thời gian (MM/YYYY - Present/Hiện tại), tính tổng số năm kinh nghiệm không tính trùng khoảng thời gian giao nhau (interval merging!)
│   │   └── education.py        # Bóc tách trình độ học vấn (Đại học/Cử nhân/Kỹ sư/Thạc sĩ/Chứng chỉ) & trường/chuyên ngành
│   ├── ontology/
│   │   └── skills_ontology.json # Từ điển chuẩn hóa kỹ năng CNTT & Kinh doanh (~300+ kỹ năng, phủ chắc JS↔JavaScript, Postgres↔PostgreSQL, K8s↔Kubernetes, ReactJS↔React, ...)
│   └── matching/
│       ├── semantic.py         # Hybrid Semantic Engine: TF-IDF (word 1-2 + char_wb 3-5) + Optional ONNX Multilingual MiniLM
│       └── scorer.py           # Bộ chấm độ khớp giải thích được (4 thành phần có trọng số + explanation lines)
├── scripts/
│   ├── generate_dataset.py     # Sinh tự động bộ chuẩn 12 JD + 50 CV (15 PDF 1 cột, 20 PDF 2 cột, 15 DOCX, Việt/Anh) + 3 CV ảnh scan + ground_truth.json
│   └── evaluate_benchmark.py   # Đo Precision/Recall/F1 tách bạch theo từng nhóm bố cục + Latency p50/p95/p99 + NDCG@5/MRR so sánh TF-IDF vs Hybrid ONNX -> xuất vào benchmarks/
└── tests/
    ├── test_pdf_2col.py
    ├── test_docx_parser.py
    ├── test_extractors.py
    └── test_matching_api.py
```

#### B. Thuật toán lõi (để trình bày rõ trong Chương 3 Báo cáo)
1. **Xử lý PDF 2 cột chống trộn dòng (`pdf_parser.py`):**
   - Dùng `page.get_text("blocks")` lấy danh sách khung `(x0, y0, x1, y1, text, block_no, block_type)`.
   - Loại bỏ khối header/footer toàn trang (`width > 0.72 * page_width`, đặt ở đầu/cuối theo `y0`).
   - Tìm khe phân cột (gutter) quanh vùng `[0.28 * W, 0.72 * W]`: nếu tồn tại đường dọc `split_x` mà số khối nằm hẳn bên trái (`x1 <= split_x + eps`) $\ge 2$ và bên phải (`x0 >= split_x - eps`) $\ge 2$, phân loại `layoutType = "2_COLUMN"`, đọc tuần tự `Header → Cột trái (sort y0, x0) → Cột phải (sort y0, x0) → Footer`. Ngược lại đọc `1_COLUMN` theo `(y0, x0)`.
   - Nếu tổng số ký tự chữ có nghĩa `< 80` ký tự/trang → gắn `layoutType = "LOW_TEXT_SCAN"` và warning để HR kiểm tra trực tiếp.
2. **Tính số năm kinh nghiệm bằng hợp đoạn thời gian (Interval Merging — `experience.py`):**
   - Trích xuất các khoảng `(start_month, end_month)` trong mục Kinh nghiệm/Dự án (hỗ trợ `01/2022 - 06/2024`, `2021 - Hiện tại`, `Jan 2023 - Present`, hoặc mẫu khai báo trực tiếp `"3 năm kinh nghiệm"`).
   - Hợp nhất các khoảng thời gian chồng lấn nhau để tránh cộng đúp khi ứng viên làm song song 2 dự án → ra con số `yearsExperience` chính xác và có thể giải thích được.
3. **Công thức đối sánh JD–CV giải thích được (`scorer.py`):**
   - Với trọng số chuẩn hóa $w_1 + w_2 + w_3 + w_4 = 1$ (mặc định `0.45 / 0.15 / 0.20 / 0.20`):
     - $S_{\text{req}} = 100 \times \frac{|\text{CV\_Skills} \cap \text{JD\_ReqSkills}|}{|\text{JD\_ReqSkills}|}$ (nếu JD không cấu hình kỹ năng bắt buộc thì tự suy từ Ontology trên văn bản JD).
     - $S_{\text{pref}} = 100 \times \frac{|\text{CV\_Skills} \cap \text{JD\_PrefSkills}|}{|\text{JD\_PrefSkills}|}$ (nếu rỗng thì dồn trọng số sang $w_1$ theo chuẩn hóa).
     - $S_{\text{exp}} = 100 \times \min\left(1.0,\; \frac{\text{years\_cv}}{\max(\text{min\_years\_jd}, 1)}\right)$ (nếu `min_years_jd == 0` thì $100$).
     - $S_{\text{sem}} \in [0, 100]$:
       - Chế độ **`tfidf`**: $100 \times \left(0.6 \cdot \cos_{\text{word}}(\text{CV}, \text{JD}) + 0.4 \cdot \cos_{\text{char}}(\text{CV}, \text{JD})\right)$ (chuẩn hóa thang hợp lý trên văn bản tuyển dụng).
       - Chế độ **`hybrid-onnx`** (mặc định khi có model ONNX `paraphrase-multilingual-MiniLM-L12-v2` 8-bit quantized trong volume/cache): $100 \times \left(0.55 \cdot \max(0, \cos_{\text{emb}}(\text{CV}_{\text{exp}}, \text{JD})) + 0.45 \cdot \frac{S_{\text{tfidf}}}{100}\right)$.
     - Điểm tổng hợp: $M = \text{round}(w_1 S_{\text{req}} + w_2 S_{\text{pref}} + w_3 S_{\text{exp}} + w_4 S_{\text{sem}}, 2)$.
   - Trả về mảng `explanationLines` tiếng Việt rõ ràng cho từng yếu tố + danh sách `matchedRequiredSkills`, `missingRequiredSkills`, `matchedPreferredSkills`, `extraCandidateSkills` để hiển thị trực tiếp thẻ xanh/vàng/đỏ trên màn hình HR.

---

### 5.5. Thiết Kế Kiến Trúc Backend Modular & Các API Bổ Sung (Trụ Cột 2, 3 & 6)

#### A. Tách Modular 6 phân hệ + 2 phân hệ hỗ trợ
Chuyển đổi 6 God-file `*.module.ts` sang cấu trúc chuẩn NestJS:
- `modules/auth/`: `auth.controller.ts`, `users.controller.ts`, `departments.controller.ts`, `auth.service.ts`, `jwt.strategy.ts`, `dto/*.dto.ts`
- `modules/recruitment/`: `requisitions.controller.ts`, `jobs.controller.ts`, `public-jobs.controller.ts`, `recruitment.service.ts`, `criteria.rules.ts`, `dto/*.dto.ts`
- `modules/candidate/`: `candidate.controller.ts`, `talent-pool.controller.ts`, `candidate.service.ts`, `cv-client.service.ts`, `file-validator.ts`, `normalize.ts`, `dto/*.dto.ts`
- `modules/pipeline/`: `pipeline.controller.ts`, `interviews.controller.ts`, `public-tracking.controller.ts`, `pipeline.service.ts`, `transition.rules.ts`, `dto/*.dto.ts`
- `modules/evaluation/`: `evaluation.controller.ts`, `evaluation.service.ts`, `evaluation-report.service.ts` (PDF), `scoring.engine.ts`, `blind.policy.ts`, `dto/*.dto.ts`
- `modules/analytics/`: `analytics.controller.ts`, `analytics.service.ts` (SQL aggregation + Excel `.xlsx` export), `dto/*.dto.ts`
- `modules/communications/`: `email.controller.ts` (Email Preview & Confirm + Email Logs), `events.controller.ts` (Realtime SSE `/api/events/stream`)
- `modules/audit/`: `audit.controller.ts` (`GET /api/audit-logs` phân trang + lọc + xuất CSV/JSON), `audit.service.ts`
- `shared/health/`: `health.controller.ts` (`GET /api/health` kiểm tra PostgreSQL + `cv-service` + SMTP)
- **Swagger OpenAPI:** tích hợp `@nestjs/swagger` tại `/api/docs` (tài liệu hóa đầy đủ schema, Bearer Auth, bảng mã lỗi `DomainError`).

#### B. Các Endpoint Mới / Sửa Đổi Quan Trọng (Khép 100% Khoảng Trống Local-Only)
1. **Auth & IAM:** `POST /api/auth/refresh`, `POST /api/auth/logout`, `PATCH /api/auth/profile`, `PATCH /api/auth/change-password`, `PATCH /api/users/:id`, `POST /api/users/:id/reset-password`, `DELETE /api/users/:id` (chặn `USER_IS_DEPT_MANAGER` / lịch sử ràng buộc), `DELETE /api/departments/:id` (chặn `DEPARTMENT_HAS_MEMBERS` / `DEPARTMENT_HAS_JOBS`).
2. **Candidate & Talent Pool:**
   - `GET /api/applications/mine` (`CANDIDATE`): chỉ trả các đơn thuộc `candidate.userId === currentUser.id` (ẩn hoàn toàn dữ liệu nội bộ theo `D15`, chỉ hiển thị `offerSalary` & nút phản hồi khi đơn ở `OFFER` với `offerApprovalStatus === APPROVED` hoặc ở `HIRED`).
   - `POST /api/applications/claim` (`CANDIDATE`): liên kết hồ sơ đã nộp ẩn danh bằng `trackingToken` (gán `candidate.userId = currentUser.id` nếu hồ sơ chưa thuộc user nào khác và kiểm tra an toàn chống brute-force qua Throttler).
   - `POST /api/applications/:id/offer-response` (`CANDIDATE`): chỉ cho phép khi `candidate.userId === currentUser.id`, đơn đang ở vòng `OFFER` và `offerApprovalStatus === APPROVED`; cập nhật `candidateOfferResponse` sang `ACCEPTED` hoặc `DECLINED` (`offerRespondedAt`). Nếu ứng viên chọn `DECLINED`, đơn giữ nguyên ở vòng `OFFER` để HR thương lượng lại hoặc chủ động loại kèm lý do.
   - `GET /api/talent-pool` (`ADMIN`, `HR`, `HIRING_MANAGER` — *[Quyết định kiến trúc sư]*): `ADMIN`/`HR` tìm toàn công ty; **`HIRING_MANAGER` chỉ thấy các `Candidate` đã từng nộp ít nhất 1 đơn vào phòng ban của mình** và chỉ xem lịch sử đơn thuộc phòng ban đó (đảm bảo tuyệt đối cô lập phòng ban theo OWASP ASVS V4).
   - `POST /api/talent-pool/:candidateId/invite` (`ADMIN`, `HR`, `HIRING_MANAGER` đúng phòng ban của Job đích — *[Quyết định kiến trúc sư]*): **chỉ gửi email mời ứng tuyển** kèm liên kết `/jobs/:jobId` qua luồng Email Preview & Confirm (lưu `email_logs` & `audit_logs`, chặn mời trùng Job mà ứng viên đã có đơn `ACTIVE`/`HIRED`), không tự ý tạo đơn giả để tôn trọng quyền chủ động nộp CV mới nhất của ứng viên.
   - `POST /api/applications/:id/reparse-cv` (`ADMIN`, `HR`): gọi lại `cv-service` khi HR vừa chỉnh sửa bộ kỹ năng / trọng số đối sánh của Job.
   - `GET /api/applications/:id/resume/file`: stream file PDF (hoặc bản HTML preview đã sanitize cho DOCX) có xác thực RBAC + Scope.
3. **Pipeline, Offer & Email Preview:**
   - `PATCH /api/applications/:id/offer` (`ADMIN`, `HR`): thiết lập hoặc điều chỉnh `offerSalary` (khi chuyển sang `OFFER` hoặc sau khi HM yêu cầu `REVISION_REQUESTED`; khi chỉnh lương thì tự đưa `offerApprovalStatus` về `PENDING` và `candidateOfferResponse` về `PENDING` để HM thẩm định lại).
   - `PATCH /api/applications/:id/offer-decision` (`ADMIN`, `HIRING_MANAGER` đúng phòng ban): cập nhật `offerApprovalStatus` (`APPROVED`, `REVISION_REQUESTED` kèm `offerDecisionNote`, hoặc `PENDING` thu hồi duyệt khi chưa `HIRED`). Chốt chặn `OFFER → HIRED` (`D11` — *Đã chốt*): bắt buộc `offerApprovalStatus === APPROVED` (Backend giữ đúng invariant `D11`; nếu `candidateOfferResponse !== ACCEPTED`, Frontend hiển thị hộp thoại xác nhận mềm trước khi HR chốt tuyển).
   - **Kiến trúc gửi Email không gửi trùng (`D23` — *[Quyết định kiến trúc sư]*):**
     - Các thao tác chuyển vòng/lịch hẹn của HR (`transitionStage`, `scheduleInterview`, `cancelInterview`) **không tự gửi trùng email** mặc định khi gọi từ UI; hỗ trợ 2 chế độ tường minh: (a) UI mở **Modal Xem Trước & Xác Nhận Email** (`POST /api/emails/preview` → HR rà soát/sửa → `POST /api/emails/send`), hoặc (b) truyền `autoSendEmail: true` cho kịch bản tích hợp API/tự động. Nếu HR đóng modal chưa gửi, thẻ 360° hiển thị badge *"Chưa gửi thông báo vòng này"* so với `lastNotifiedStage` để gửi bù bất cứ lúc nào.
     - Riêng 2 email hệ thống (`APPLICATION_RECEIVED` lúc nộp đơn + `JOB_AUTO_CLOSED` lúc `D13` tự động đóng Job) luôn chạy tự động bất đồng bộ sau commit (`D16`).
     - Chốt đủ **8 `templateCode`**: `APPLICATION_RECEIVED`, `INTERVIEW_INVITE` (`.ics` `METHOD:REQUEST`), `INTERVIEW_RESCHEDULE` (`.ics` `METHOD:REQUEST`), `INTERVIEW_CANCEL` (`.ics` `METHOD:CANCEL`), `OFFER_LETTER`, `REJECTION_THANK_YOU`, `JOB_AUTO_CLOSED`, `TALENT_POOL_INVITE`. Dùng thư viện `ics` chuẩn RFC 5545, gửi tách từng người nhận tránh lộ email, lưu đầy đủ vào `email_logs`.
   - `GET /api/emails/logs` (`ADMIN`, `HR`): danh sách hộp thư đã gửi thực từ PostgreSQL.
4. **Evaluation Report, Analytics Export & Realtime SSE:**
   - `GET /api/applications/:id/evaluation-report.pdf` (`ADMIN`, `HR`, `HIRING_MANAGER` đúng phòng ban — chỉ mở khi đã thoát Blind Lock): xuất file **PDF Biên bản Tổng hợp Đánh giá Hội đồng** chuyên nghiệp (`pdfkit` với font Unicode hỗ trợ tiếng Việt đầy đủ: thông tin ứng viên, điểm khớp CV–JD, ma trận điểm từng giám khảo × tiêu chí, độ lệch $\Delta_i$, Điểm liệt, Biên bản Hiệu chuẩn, chữ ký duyệt Offer & dấu thời gian).
   - `GET /api/analytics/export.xlsx` (`ADMIN`, `HR`, `HIRING_MANAGER` theo scope): xuất báo cáo Excel 2 sheet (*Phễu chuyển đổi* & *Chi tiết Time-to-Hire*, dùng `exceljs`).
   - `GET /api/events/stream`: **Server-Sent Events (SSE)** lọc theo vai trò/phòng ban, phát sự kiện tức thời (`APPLICATION_CREATED`, `STAGE_CHANGED`, `SCORECARD_SUBMITTED`, `BLIND_LOCK_OPENED`, `OFFER_DECIDED`, `JOB_AUTO_CLOSED`) giúp Frontend tự làm mới TanStack Query cache ngay lập tức.
5. **Server-side Pagination / Search / Filter:**
   - Hỗ trợ `?page=1&limit=10&search=&...` trên `GET /api/users`, `GET /api/requisitions`, `GET /api/jobs`, `GET /api/talent-pool`, `GET /api/audit-logs`, `GET /api/emails/logs` (mặc định trả `{ items, total, page, limit }` đồng bộ với `TablePagination`).

---

### 5.6. Thiết Kế Frontend Hiện Đại, Không Monolith & 0 Lỗi UI Harness (Trụ Cột 2, 3, 4)

1. **Routing thật với `react-router-dom` v7:**
   - **Public Routes (KHÔNG cần đăng nhập):**
     - `/` & `/careers`: Sàn tin tuyển dụng công khai (`GET /api/public/jobs`), bộ lọc phòng ban/từ khóa, modal nộp CV PDF/DOCX (bắt buộc chọn file thật, hiện tiến trình bóc tách CV & cấp `trackingToken`).
     - `/jobs/:id`: Chi tiết tin tuyển dụng công khai.
     - `/track` & `/track/:token`: Trang tra cứu tiến độ ứng viên thuần `D15` — **xóa hoàn toàn danh sách nút lộ token của ứng viên khác**, chỉ gọi `GET /api/public/track/:token`, hiển thị Timeline thân thiện (5 bước chuẩn hóa), lịch phỏng vấn (nếu đang ở vòng `INTERVIEW`), tuyệt đối không lộ `stageCode` nội bộ, điểm số, lý do loại hay lương nội bộ.
     - `/login` & `/register`: Đăng nhập / Đăng ký tài khoản ứng viên (chỉ đăng ký vai trò Ứng viên).
   - **Protected Role Routes (bọc `RoleGuard` + `AppShell` + `AppErrorBoundary`):**
     - `/admin/*`, `/hr/*`, `/hm/*`, `/interviewer/*`, `/candidate/*`.
   - Mọi Portal và `AnalyticsDashboard` tải lười qua `React.lazy` + `<Suspense fallback={<WorkspaceSkeleton />}>` → giảm initial bundle từ **1.71 MB** xuống **`< 350 KB`**.
2. **Dữ liệu thật 100% với `@tanstack/react-query` v5 + SSE:**
   - Xóa hoàn toàn `fetchBackendStoreSnapshot` (diệt N+1 90 calls) và xóa sạch mật khẩu plaintext khỏi `localStorage`.
   - Tổ chức lớp `frontend/src/features/<domain>/api.ts` & `hooks.ts` (mỗi màn hình chỉ gọi đúng 1–2 endpoint cần thiết, phân trang server-side).
   - Kết nối `useRealtimeEvents()` lắng nghe SSE và gọi `queryClient.invalidateQueries(...)` tương ứng.
   - Mọi thao tác ghi dùng `useMutation` có `isPending` (khóa nút chống double-submit), hiển thị lỗi từ `DomainExceptionFilter` vào `GuardAlertDialog` (có animation rung ngang khi vi phạm chốt chặn).
   - Gỡ bỏ hoàn toàn nút giả lập "Kiểm tra Chốt tuyển Đồng thời" hardcode trong `hr-portal.tsx` và bỏ cơ chế fallback offline ghi giả.
3. **Bổ sung 3 màn hình/luồng nổi bật cho Đề cương:**
   - **Thẻ & Ngăn Đối sánh JD–CV Minh bạch (HR Portal & Candidate360Dialog):** Hiển thị điểm khớp tổng `0–100%`, 4 thanh điểm thành phần (`Kỹ năng bắt buộc`, `Kỹ năng cộng thêm`, `Kinh nghiệm`, `Ngữ nghĩa`), cụm badge xanh (đã khớp) / đỏ-vàng (còn thiếu), nút "Phân tích lại CV", và biểu mẫu HR ghi đè quyết định sàng lọc (`QUALIFIED / HOLD / REJECT`).
   - **Tab Kho Nhân Tài (Talent Pool — HR Portal):** Tìm kiếm ứng viên theo kỹ năng trích xuất + số năm kinh nghiệm, lọc ứng viên từng nộp nhiều lần, xem hồ sơ lịch sử và mời ứng tuyển vào vị trí mới.
   - **Modal Xem Trước & Xác Nhận Email (Email Preview Modal):** Mở tự động (hoặc từ thanh thao tác HR) khi mời/đổi lịch phỏng vấn `.ics`, gửi Offer, hoặc gửi thư cảm ơn — hiển thị đúng nội dung HTML thư + thẻ đính kèm `.ics` cho HR rà soát/chỉnh sửa trước khi bấm xác nhận gửi thật.
   - **Split-Screen Evaluation Studio hỗ trợ cả PDF & DOCX:** Tải CV qua Axios (có `Bearer` token) thành `Blob URL` (PDF) hoặc render bản HTML đã sanitize (DOCX) đặt song song phiếu chấm điểm; thêm nút **Tải Biên Bản Hội Đồng (PDF)** khi đủ phiếu.
4. **Chia nhỏ Monolith, Responsive & A11y:**
   - Tách `admin-portal.tsx` (4.890 dòng), `hiring-manager-portal.tsx` (3.196 dòng), `App.tsx` (2.927 dòng), `candidate-portal.tsx` (2.141 dòng), `evaluation-studio.tsx` (1.970 dòng) thành các module con theo tính năng (`<= 500` dòng/file).
   - Bổ sung Mobile Drawer + nút Hamburger cho `AnimatedSidebar` (responsive gọn từ `375px` trở lên).
   - Bổ sung `KeyboardSensor` cho Kanban, điều hướng phím mũi tên cho `ModernSelect` & `RowSettingsMenu`, chuyển 3 modal tự chế trong `user-profile-menu.tsx` sang `AnimatedSpringDialog`.
5. **Hoàn thiện UI Craft 5/5 Vai Trò & Mở Rộng UI Harness:**
   - Nâng cấp Role 4 (`INTERVIEWER`) & Role 5 (`CANDIDATE`) đạt chuẩn + viết đầy đủ `specs/006-ui-craft-acceptance/interviewer-acceptance.md` và `candidate-acceptance.md`.
   - Mở rộng `scripts/ui-harness/` quét toàn bộ `frontend/src/components/**` và `App.tsx` (không bỏ sót 20 file chung), xóa sạch chuỗi lỗi thời `SQL Server / SSMS 1433`, emoji, `<Sparkles>`, `blur-2xl`, màu tím `violet/purple`, `fixed inset-0`.
   - Đồng bộ 1 nguồn sự thật cho `AGENTS.md`, `MASTER.md`, `DECISIONS.md`, `README.md`, `errors.ts` (1 bộ mã lỗi thống nhất, 1 bảng màu Executive Zero-Purple, 1 bộ tài khoản `@ats.local`).

---

### 5.7. Chiến Lược Kiểm Chứng 3 Tầng & Số Liệu Cho Chương 4–5 ĐATN (Trụ Cột 5 & 6)

| Tầng kiểm thử | Công cụ & Phạm vi | Tiêu chí PASS bắt buộc |
| :--- | :--- | :--- |
| **Tầng 1 — Unit Tests (Nhanh & Sạch)** | - Backend Jest (`@swc/jest` hoặc `isolatedModules` + teardown sạch)<br/>- `cv-service` Pytest<br/>- Frontend Vitest + Testing Library | - Backend: 100% pass, `< 15s`, **0 open-handle leak**<br/>- Python: 100% pass (PDF 1/2 cột, DOCX, interval merging, scoring)<br/>- Frontend: test công thức điểm, Guard mapping, CV match breakdown |
| **Tầng 2 — Integration, Security & Concurrency trên PostgreSQL thật** | - `supertest` chạy trên DB test PostgreSQL thật (`backend/test/*.e2e-spec.ts`)<br/>- `evaluate_benchmark.py` chạy trên bộ **50 CV + 12 JD** | - **OWASP Security Matrix:** 5 vai trò × toàn bộ endpoint (chứng minh chặn `register` role `ADMIN`, chặn 7 lỗi IDOR, chặn chiếm quyền `offerSalary` khi đăng ký trùng email chưa claim, chặn upload `.html`/fake PDF/Zip bomb, chặn truy cập CV không phép)<br/>- **Concurrency D12:** 10 request `OFFER → HIRED` đồng thời vào Job `headcount = 1` → đúng **1 thành công / 9 lỗi `GUARD_HEADCOUNT_FULL`**, Job tự đóng `CLOSED`<br/>- **Concurrency D03:** 2 giám khảo cuối nộp phiếu đồng thời → luôn tính đúng `overallScore` không kẹt `NULL`<br/>- **CV Benchmark (N = 50, chống Ontology Leakage — *[Quyết định kiến trúc sư]*):** Bộ **12 JD** (8 CNTT + 4 Kinh doanh/Sản phẩm) & **50 CV** (15 PDF 1 cột, 20 PDF 2 cột, 15 DOCX; 25 Việt + 25 Anh; ~30% cặp chéo ngôn ngữ Việt↔Anh và mô tả dự án diễn đạt tự nhiên ngoài từ điển Ontology). `datasets/ground_truth.json` chứa cả nhãn trích xuất lẫn ma trận độ phù hợp phân cấp `relevance ∈ {0, 1, 2}` để đo: (a) Trích xuất Email & SĐT $\ge 90\%$, Skills $\ge 80\%$, `p95 <= 2.5s`; và (b) So sánh xếp hạng **`NDCG@5`, `MRR`, `Spearman ρ` & `F1`** giữa **`Baseline TF-IDF`** vs **`Hybrid ONNX`**. |
| **Tầng 3 — End-to-End Browser, Load & CI** | - Playwright E2E full lifecycle<br/>- Load benchmark (`autocannon`)<br/>- GitHub Actions CI + `npm run harness:ui -- --all` | - Playwright chạy trọn vòng đời: HM tạo định biên → HR duyệt, cấu hình JD/Skill/Barem & Publish → Candidate nộp PDF 2 cột → HR xem match score, lọc CV, kéo Kanban, xem trước & gửi email mời phỏng vấn `.ics` → 2 Interviewer chấm điểm (kiểm chứng Blind Lock + lệch điểm $\Delta \ge 2.0$) → HM/HR ký Calibration & duyệt Offer → HR chốt `HIRED` (Job tự đóng) → tra cứu `/track/:token` ẩn thông tin nội bộ.<br/>- Xuất sẵn báo cáo benchmark (p50/p95, throughput) dạng Markdown/CSV cho Chương 5.<br/>- UI Harness: **0 violations** toàn dự án. |

---

## 6. Lộ Trình Thực Thi 5 Chặng (Đồng Bộ Cẩm Nang #364 & Lịch Báo Cáo Tổ 4)

> **Nguyên tắc kỷ luật Tổ 4:** Chia commit Git đều mỗi tuần (Checklist QC #1); trước **20:00 Chủ Nhật hàng tuần** hoàn thành 3 minh chứng: (1) Commit Git chạy được, (2) Video demo thật 60–90s, (3) Báo cáo tiến độ tuần.

1. **Chặng 1 (`17/12 – 20/12/2026` — Nền Tảng Sạch + Khóa Bảo Mật P0 + Mini-Prototype `cv-service/` 72h):**
   - Sửa lỗi build Frontend (`job-setup-view.tsx`), làm sạch hoàn toàn Prisma PostgreSQL migration (16 bảng + `CHECK` + partial unique index + FK/GIN indexes) & chuẩn hóa `seed.ts` + file CV PDF thật.
   - Đóng 100% lỗ hổng bảo mật P0 ngay lập tức: ép cứng `Role.CANDIDATE` tại `/auth/register`, gỡ `express.static('/uploads')`, tạo endpoint stream CV có Auth + kiểm tra magic bytes PDF/DOCX, gắn `@Roles` & `assertDepartmentScope` (chặn `HM.departmentId === null`) cho 7 API IDOR, bật `ConfigModule`, `ValidationPipe`, `helmet`, `@nestjs/throttler`, khóa `SELECT ... FOR UPDATE` (`D01/D03/D12/S2.7`).
   - Dựng **Mini-Prototype `cv-service/`** chạy thật bằng Python (`py -3.10` / Docker `python:3.11-slim`): `PyMuPDF` đọc block PDF 2 cột, `python-docx` đọc bảng/đoạn DOCX, `LOW_TEXT_SCAN` cho CV ảnh phẳng, trích xuất Email/SĐT + Skill Ontology (có `JS/Postgres/K8s/ReactJS`), đối sánh JD–CV ra thẻ Khớp/Thiếu, sinh bộ khởi động **6 CV + 1 CV ảnh scan + 1 JD** & chạy PASS `pytest`.
   - **Minh chứng nộp Chủ Nhật `20/12`:** Repo sạch build/test PASS + Video 60–90s chạy `cv-service` bóc tách PDF 2 cột, CV ảnh scan và API bảo mật.
2. **Chặng 2 (`21/12 – 31/12/2026` — Bộ 50 CV + 12 JD, Tích Hợp `cv-service` Full & Talent Pool):**
   - Hoàn thiện toàn bộ `cv-service/`: `experience.py` (Interval Merging), `education.py`, `skills_ontology.json` (~300+ kỹ năng CNTT & Kinh doanh), `semantic.py` (Hybrid TF-IDF + Optional ONNX Multilingual MiniLM) + `scorer.py` (4 thành phần giải thích được).
   - Viết `generate_dataset.py` sinh **12 JD + 50 CV đa bố cục (Việt/Anh) + 3 CV ảnh scan** kèm `ground_truth.json` (có nhãn trích xuất + ma trận độ phù hợp `0/1/2` chống Ontology Leakage) và `evaluate_benchmark.py` xuất sơ bộ bảng F1 tách nhóm + `p95` vào `benchmarks/`.
   - Tích hợp `cv-service` vào Backend (`Apply`, `Reparse`, `Talent Pool`, `Resume HTML Preview` cho DOCX) và hoàn thiện luồng `Candidate.userId` + `POST /api/applications/claim`.
   - **Minh chứng nộp Chủ Nhật `27/12`:** Bộ 50 CV + 12 JD trên Git + Video 60–90s nộp CV PDF 2 cột & DOCX thấy ngay điểm khớp và thẻ kỹ năng Xanh/Vàng.
3. **Chặng 3 (`01/01 – 15/01/2027` — Vượt Cổng G2 Kiểm Tra 50–60%: Backend Modular + Swagger + E2E PostgreSQL):**
   - Refactor 6 God-file `*.module.ts` thành kiến trúc NestJS chuẩn (`controller/service/dto` + `class-validator`), bật **Swagger `/api/docs`**, bổ sung toàn bộ API khép local-only (`audit_logs`, `email_logs`, `refresh_tokens` rotation/logout, `offer` & `offer-decision`, `offer-response`, `emails/preview` & `emails/send` dùng `ics` RFC 5545, `evaluation-report.pdf`, `analytics/export.xlsx`, `events/stream` SSE, `health`).
   - Dọn Jest open-handle leak (test `< 15s`) và xây dựng bộ **`supertest` Integration & Concurrency E2E trên PostgreSQL thật** (OWASP Security Matrix 5 vai trò × toàn bộ endpoint, thử nghiệm 10 request đồng thời `D12`, thử nghiệm 2 giám khảo cuối đồng thời `D03`).
   - **Mốc Cổng G2 (`11–15/01/2027`):** Đạt 100% yêu cầu Kiểm tra tiến độ 50–60% (Thiết kế Chương 3 + Backend + `cv-service` + Benchmark sơ bộ + Swagger + E2E chạy thật).
4. **Chặng 4 (`16/01 – 31/01/2027` — Khóa 100% Lõi MVP Trước Tết: Full-Stack Frontend 5 Vai Trò & 0 Lỗi UI Harness):**
   - Kích hoạt `react-router-dom` v7 (`/careers`, `/jobs/:id`, `/track/:token` thuần `D15` không lộ dữ liệu nội bộ, `/login`, `/register`, 5 Role Portals) và `@tanstack/react-query` v5 + SSE (xóa hoàn toàn N+1 90 calls, xóa 12+ nhánh local-only, xóa mật khẩu plaintext khỏi `localStorage`).
   - Tách nhỏ monolith (`<= 500` dòng/file) + `React.lazy` code-splitting (`< 350 KB` initial bundle), `AppErrorBoundary`, Loading Skeleton, `isSubmitting`, Mobile Drawer, Keyboard A11y (`KeyboardSensor`, `ModernSelect` arrows, `AnimatedSpringDialog`).
   - Hoàn thiện giao diện 3 màn nổi bật: Đối sánh JD–CV minh bạch + cảnh báo `LOW_TEXT_SCAN`, Tab Kho Nhân Tài (`Talent Pool`), Modal Xem Trước & Xác Nhận Email `.ics`, Split-Screen xem PDF/DOCX song song Scorecard + tải PDF Biên bản Hội đồng + Excel Analytics.
   - Nâng cấp Role `INTERVIEWER` & `CANDIDATE`, mở rộng `scripts/ui-harness/` quét 100% codebase đạt **0 violations**, đồng bộ toàn bộ tài liệu chuẩn (`AGENTS.md`, `DECISIONS.md`, `MASTER.md`, `README.md`, `errors.ts`, `setup_database_ssms.sql`).
   - **Mốc Khóa MVP (`31/01/2027`):** Đóng băng tính năng lõi trước Tết Đinh Mùi (`06/02/2027`).
5. **Chặng 5 (`01/02 – 08/03/2027` — Thực Nghiệm Định Lượng, Kiểm Soát Chất Lượng G3 & Bảo Vệ G4):**
   - Chạy toàn bộ bộ đo thực nghiệm tái lập lưu vào `benchmarks/`: `evaluate_benchmark.py` (50 CV + 12 JD, tách nhóm 1 cột / 2 cột / DOCX / Việt / Anh + đối chứng `TF-IDF` vs `Hybrid ONNX` theo `NDCG@5`, `MRR`, `Spearman ρ`, `F1`, `p50/p95/p99` + biểu đồ PNG + `hardware_env.json`) và API Load Test (`autocannon`).
   - Hoàn thiện Playwright E2E xuyên suốt 5 vai trò (bao gồm kiểm chứng F12 Network Blind Lock) + `docker-compose.yml` full-stack 1 lệnh + GitHub Actions CI.
   - Xuất bộ hồ sơ bảo vệ (đáp ứng 6 điều kiện QC Khoa `22/02/2027`): Bảng số liệu & phân tích 3–5 ca lỗi thực tế cho Chương 4–5, Checklist OWASP ASVS v4.0.3, **Kịch bản Demo 60 giây + Video dự phòng 90 giây**, 12 Slide thuyết trình & Bộ giải đáp 05+ câu hỏi phản biện Hội đồng (`03–08/03/2027`).

---

## 7. Phần Giao Quyền Cho Người Triển Khai (Left to the Builder)

Các chi tiết triển khai cụ thể sau đây được để mở cho quá trình lập kế hoạch chi tiết (`writing-plans`) và thực thi tối ưu theo thực tế:
- Lựa chọn thư viện tạo PDF báo cáo (`pdfkit` với font nhúng DejaVuSans/Inter tiếng Việt) và Excel (`exceljs`), cũng như thư viện sinh bộ 50 CV giả lập trong Python (`reportlab` / `weasyprint` / `PyMuPDF` + `python-docx`).
- Tên file chi tiết khi tách nhỏ từng Portal thành sub-components dưới `frontend/src/features/` hoặc `frontend/src/components/portals/<role>/`.
- Chiến lược cache model ONNX trong Docker volume (`cv_model_cache`) và cờ môi trường `SEMANTIC_MODE=hybrid|tfidf` cho máy cấu hình thấp hoặc CI không tải model nặng.
- Tinh chỉnh chi tiết danh mục ~300 kỹ năng trong `skills_ontology.json` để phủ tối đa 12 JD mẫu (CNTT + Kinh doanh) đạt Precision/Recall cao nhất.
