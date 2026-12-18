# Feature Spec 007 — Dịch Vụ Bóc Tách CV Đa Bố Cục (PDF/DOCX), Đối Sánh Lai JD–CV & Kiểm Chứng Thực Nghiệm 50 CV

**Ưu tiên:** P1 *(Trụ cột lõi #1 của Đề cương ĐATN & Cẩm nang #364)* · **Phụ thuộc:** 002, 003 · **Chặng thực thi:** Chặng 1 (Mini-Prototype 72h + 6 CV + 1 CV scan), Chặng 2 (Full Hybrid `cv-service/` + 50 CV / 12 JD + Tích hợp Backend), Chặng 5 (Full Benchmark `benchmarks/` & Báo cáo Chương 4–5) · **Trạng thái:** Approved (V1 — C+ Đề Tài #364)

---

## 1. Phạm Vi & Kiến Trúc Dịch Vụ `cv-service/` (Python FastAPI)

Dịch vụ vi mô độc lập tại `cv-service/` (chạy local bằng `py -3.10` trong `.venv` trên Windows, đóng gói Docker bằng `python:3.11-slim`) giao tiếp nội bộ với NestJS Backend qua `CV_SERVICE_URL` và header bảo mật **`X-Internal-Api-Key`**.

### Hợp đồng API Nội bộ
- `GET /health` → `{ status, semanticMode: "tfidf" | "hybrid-onnx", ontologySkillsCount }`
- `POST /parse` (multipart `file`) → `CvParseResponse` (`layoutType`, `warnings`, `rawText`, `contact`, `extractedSkills`, `yearsExperience`, `education`, `docxHtmlPreview`, `parseDurationMs`)
- `POST /match` (JSON `parsedCv` + `jdConfig`) → `CvMatchResponse`
- `POST /parse-and-match` (multipart `file` + form `jobConfigJson`) → `{ parsed, match }`

---

## 2. User Stories & Acceptance Criteria (`AC-CV-01` → `AC-CV-10`)

| Mã | Hạng mục | Tiêu chí kiểm chứng chi tiết | Chặng |
| :--- | :--- | :--- | :---: |
| **AC-CV-01** | **Đọc PDF 2 cột chống trộn dòng (`PyMuPDF`)** | Sử dụng `page.get_text("blocks")`, tách header/footer toàn trang (`w > 0.72 * W`), dò khe cột (gutter `split_x ∈ [0.28W, 0.72W]`) để phân loại `1_COLUMN` vs `2_COLUMN` và đọc tuần tự `Header → Cột trái → Cột phải → Footer` không ghép nhầm chữ ngang hai cột (trả lời Câu hỏi 1 Hội đồng). | Chặng 1 |
| **AC-CV-02** | **Đọc DOCX cấu trúc & Preview an toàn (`python-docx`)** | Duyệt tuần tự XML `doc.element.body` lấy đủ cả đoạn văn (`w:p`) lẫn bảng bố cục (`w:tbl`) theo đúng thứ tự; sinh bản `docxHtmlPreview` đã sanitize loại bỏ thẻ `<script>`/`on*` để hiển thị song song Scorecard. | Chặng 1–2 |
| **AC-CV-03** | **Nhận diện CV dạng ảnh scan (`LOW_TEXT_SCAN`)** | Khi tệp PDF chứa ảnh raster toàn trang có `< 80` ký tự văn bản có nghĩa/trang, hệ thống không crash mà trả `layoutType = "LOW_TEXT_SCAN"` kèm cảnh báo tiếng Việt rõ ràng yêu cầu HR kiểm tra file gốc / nhập tay (Ca lỗi trung thực Demo 60s & Câu hỏi 4 Hội đồng). | Chặng 1 |
| **AC-CV-04** | **Chuẩn hóa liên hệ & Quét trùng (`>= 95%`)** | Trích xuất chính xác Họ tên, Email (`trim + lowercase`) và SĐT Việt Nam (`+84`/`84`/`0`, có dấu cách/chấm/gạch ngang $\to$ `0xxxxxxxxx`), đạt **Precision/Recall $\ge 90\%$** (Cẩm nang $\ge 92\%$, đích nội bộ $\ge 95\%$) và hỗ trợ phát hiện trùng hồ sơ `D09`. | Chặng 1–2 |
| **AC-CV-05** | **Skill Ontology Việt–Anh & Boundary Matcher (`>= 85%`)** | Từ điển `skills_ontology.json` (~300+ kỹ năng CNTT & Kinh doanh ở Chặng 2) chuẩn hóa các biến thể đồng nghĩa (`JS`↔`JavaScript`, `Postgres`/`PG`↔`PostgreSQL`, `K8s`↔`Kubernetes`, `ReactJS`/`React.js`↔`React`, `C++`, `C#`, `.NET`) bằng ranh giới non-alphanumeric (không nhận nhầm `JS` trong `JSON` hay `Java` trong `JavaScript`), đạt **F1 $\ge 80\%$** (Cẩm nang $\ge 82\%$, đích nội bộ $\ge 85\%$; trả lời Câu hỏi 2 Hội đồng). | Chặng 1–2 |
| **AC-CV-06** | **Tính số năm kinh nghiệm bằng Hợp đoạn thời gian (Interval Merging)** | Bóc tách các mốc `(MM/YYYY - MM/YYYY | Present | Hiện tại)` và hợp nhất các khoảng thời gian chồng lấn để tránh cộng đúp khi ứng viên làm song song nhiều dự án, kết hợp bóc tách trình độ học vấn (`education.py`). | Chặng 2 |
| **AC-CV-07** | **Đối sánh lai JD–CV giải thích được (Không hộp đen)** | Tính điểm tổng `0..100` từ 4 thành phần trọng số HR cấu hình (`Kỹ năng bắt buộc`, `Kỹ năng cộng thêm`, `Kinh nghiệm/Học vấn`, `Độ tương đồng ngữ nghĩa`) hỗ trợ 2 chế độ: **`tfidf`** (baseline word + char_wb n-gram) và **`hybrid-onnx`** (kết hợp model nhẹ `paraphrase-multilingual-MiniLM-L12-v2` chạy 100% offline trên CPU); trả rõ `matchedRequiredSkills`, `missingRequiredSkills`, `matchedPreferredSkills`, `extraCandidateSkills` và mảng `explanationLines` tiếng Việt. | Chặng 2 |
| **AC-CV-08** | **Bộ dữ liệu chuẩn 12 JD + 50 CV + 3 CV ảnh scan (Chống Ontology Leakage)** | `generate_dataset.py` tạo tái lập bộ **12 JD** (8 CNTT + 4 Kinh doanh/Sản phẩm), **50 CV** (15 PDF 1 cột, 20 PDF 2 cột, 15 DOCX; 25 Việt + 25 Anh, ~30% cặp chéo ngôn ngữ và diễn đạt tự nhiên ngoài từ điển Ontology) + **3 CV ảnh scan phẳng** kèm `datasets/ground_truth.json` (có nhãn trích xuất + ma trận độ phù hợp phân cấp `relevance ∈ {0, 1, 2}`). | Chặng 2 |
| **AC-CV-09** | **Benchmark định lượng tách bạch nhóm & Đối chứng Baseline (`benchmarks/`)** | `evaluate_benchmark.py` xuất dữ liệu đo thật (không bịa số) vào `benchmarks/`: `cv_extraction_by_layout.csv` (**tách bạch F1 cho PDF 1 cột, PDF 2 cột, DOCX, Việt, Anh**), `jd_matching_comparison.csv` (so sánh `NDCG@5`, `MRR`, `Spearman ρ`, `F1` giữa `Baseline TF-IDF` vs `Hybrid ONNX`), `latency_percentiles.csv` (xác nhận **`p95 <= 2.5s`**, mục tiêu `< 1.0s`), `hardware_env.json` và biểu đồ `.png` sắc nét cho Chương 4–5 (trả lời Câu hỏi 5 Hội đồng). | Chặng 2 & 5 |
| **AC-CV-10** | **Tích hợp chịu lỗi (Graceful Degradation) với Backend** | Nếu `cv-service` tạm ngoại tuyến lúc nộp đơn, Backend vẫn lưu hồ sơ an toàn với `cvParseStatus = PENDING` để HR bấm *"Phân tích lại CV"* sau mà không làm mất đơn của ứng viên. | Chặng 2 |
