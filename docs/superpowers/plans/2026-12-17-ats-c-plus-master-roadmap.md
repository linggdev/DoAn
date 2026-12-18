# Master Implementation Roadmap — Internal Enterprise ATS (Phương Án C+ · Mã Đề Tài #364)

> **Tài liệu nguồn:** [2026-12-13-ats-c-plus-upgrade-design.md](file:///d:/LapTrinh/DoAn/docs/superpowers/specs/2026-12-13-ats-c-plus-upgrade-design.md) · Đồng bộ Đề cương ĐATN & Cẩm nang #364 (Tổ 4 — ĐH Đại Nam, khóa K17).
> **Cấu trúc thực thi:** Hệ thống gồm 5 Chặng tuần tự (từ `17/12/2026` đến `08/03/2027`). Mỗi Chặng có một bản Implementation Plan chi tiết độc lập, tự kiểm chứng và bàn giao minh chứng đúng kỷ luật Tổ 4 (**trước 20:00 Chủ Nhật hàng tuần**: Commit Git sạch + Video chạy thật 60–90s + Báo cáo tuần).

---

## 1. Bản Đồ 5 Chặng & Cổng Nghiệm Thu K17

| Chặng | Thời gian | Trọng tâm kỹ thuật | Kế hoạch chi tiết | Mốc cổng & Minh chứng đầu ra |
| :--- | :--- | :--- | :--- | :--- |
| **Chặng 1** | `17/12 – 20/12/2026` | **Nền tảng sạch + Bảo mật OWASP P0 + Mini-Prototype `cv-service/` 72h** | [phase1-foundation-security-and-cv-prototype.md](file:///d:/LapTrinh/DoAn/docs/superpowers/plans/2026-12-17-phase1-foundation-security-and-cv-prototype.md) *(Đã chốt — Sẵn sàng code)* | **Chủ Nhật `20/12`:** FE build 0 lỗi, Prisma PostgreSQL 16 bảng sạch + seed chuẩn toán (`4.05`), đóng 100% lỗi bảo mật P0, `cv-service/` chạy thật trên 6 CV + 1 CV ảnh scan + `pytest` PASS + Video 60–90s |
| **Chặng 2** | `21/12 – 31/12/2026` | **Hoàn thiện `cv-service/` Hybrid + Bộ 50 CV/12 JD + Tích hợp Apply & Talent Pool** | `2026-12-21-phase2-cv-matching-dataset-and-talent-pool.md` *(Lập ngay sau Chặng 1)* | **Chủ Nhật `27/12`:** Bộ 12 JD + 50 CV đa bố cục (Việt/Anh) + 3 CV ảnh scan + `ground_truth.json`; `experience.py` (Interval Merging), `skills_ontology.json` (~300+ kỹ năng), Hybrid `TF-IDF` + Optional ONNX; tích hợp `Apply` / `Reparse` / `Claim` / `Talent Pool`; benchmark sơ bộ vào `benchmarks/` |
| **Chặng 3** | `01/01 – 15/01/2027` | **Backend Modular + Swagger + Email Preview + PDF/Excel + SSE + E2E PostgreSQL** | `2027-01-01-phase3-backend-modular-reports-and-e2e.md` | **Cổng G2 (`11–15/01/2027` — Kiểm tra 50–60%):** Tách 6 God-file Backend sang `controller/service/dto`, Swagger `/api/docs`, Refresh Token Rotation/Logout, 8 mẫu Email Preview `.ics`, Xuất PDF Biên bản & Excel, Realtime SSE, `supertest` OWASP Matrix + Concurrency thật `D12`/`D03` trên PostgreSQL |
| **Chặng 4** | `16/01 – 31/01/2027` | **Frontend Full-Stack 100% (Router v7 + TanStack Query v5) + UI Craft 5 Vai Trò** | `2027-01-16-phase4-frontend-fullstack-and-ui-craft.md` | **Mốc Khóa MVP Trước Tết (`31/01/2027`):** Routing công khai `/careers`, `/jobs/:id`, `/track/:token` (thuần `D15`); xóa 100% N+1 & local-only & plaintext password; tách monolith (`< 350 KB` initial chunk); màn hình Đối sánh thẻ Xanh/Vàng + Talent Pool + Email Preview Modal + Split-screen PDF/DOCX; `npm run harness:ui -- --all` đạt **0 violations** toàn bộ 5 vai trò + 20 file chung; đồng bộ tài liệu chuẩn |
| **Chặng 5** | `01/02 – 08/03/2027` | **Thực nghiệm 50 CV (`benchmarks/`) + Playwright 5 Vai Trò + CI/Docker + Hồ sơ Bảo vệ** | `2027-02-01-phase5-benchmarks-playwright-and-defense.md` | **Cổng G3 QC Khoa (`22/02/2027`) & Bảo vệ G4 (`03–08/03/2027`):** Full `benchmarks/*.csv` + biểu đồ `.png` (tách nhóm 1 cột / 2 cột / DOCX / Việt / Anh + đối chứng `TF-IDF` vs `Hybrid ONNX` theo `NDCG@5`, `MRR`, `Spearman ρ`, `F1`, `p95 <= 2.5s`) + `autocannon` load test; Playwright E2E 5 vai trò + F12 Network Blind Lock; `docker-compose.yml` 1 lệnh + CI; Kịch bản Demo 60s + Video 90s + 12 Slide + Bộ giải đáp 05+ câu hỏi Hội đồng |

---

## 2. Ma Trận Kiểm Soát Chất Lượng Xuyên Suốt 5 Chặng (06 Điều Kiện Cổng QC Khoa `22/02/2027`)

| # | Điều kiện cổng QC Khoa (Cẩm nang §4.2) | Cơ chế bảo đảm xuyên suốt các Chặng |
| :-: | :--- | :--- |
| **1** | **Lịch sử Git trải đều qua các tuần** | Mỗi Task kết thúc bằng 1 commit chuẩn `feat(<scope>): ...` / `fix(<scope>): ...` / `test(<scope>): ...`; cấm dồn 1 commit khổng lồ cuối kỳ. |
| **2** | **Sản phẩm chạy thật khớp Đề cương, không lỗi `500`** | Bắt buộc kiểm thử trên PostgreSQL thật + `ValidationPipe` toàn cục + `DomainExceptionFilter` chuẩn hóa mã lỗi; xóa toàn bộ fallback local-only giả. |
| **3** | **Số liệu Chương 4 có CSV/log gốc trong `benchmarks/`** | `cv-service/scripts/evaluate_benchmark.py` và load test ghi thẳng `benchmarks/cv_extraction_by_layout.csv`, `benchmarks/jd_matching_comparison.csv`, `benchmarks/latency_percentiles.csv`, `benchmarks/hardware_env.json` và biểu đồ `.png`. |
| **4** | **Trích dẫn chuẩn IEEE `[1]..[5]` có đối chứng** | Bám chặt 05 tài liệu gốc ở Mục 11 Đề cương (Sommerville 2016, Campion 1997, PyMuPDF, Manning IR 2008, OWASP ASVS v4.0.3). |
| **5** | **Sơ đồ & tài liệu khớp 100% code thật** | Đồng bộ `docs/DECISIONS.md`, `docs/data-model.md`, `AGENTS.md`, `MASTER.md`, `README.md` ngay cuối Chặng 3 & Chặng 4; xuất Mermaid ERD 16 bảng & Sequence diagrams. |
| **6** | **`README.md` tái lập rõ ràng & 1 lệnh chạy** | Hoàn thiện `.env.example` (Backend + CV Service + Frontend), `docker-compose.yml` full-stack và hướng dẫn chạy chuẩn cho Windows (`py -3.10`) lẫn Docker (`python:3.11-slim`). |

---

## 3. Ranh Giới Giao Tiếp Cố Định Giữa Các Chặng (Cross-Phase Contracts)

1. **Error Code Contract (Khóa từ Chặng 1):** Toàn bộ Backend (`DomainError`), Frontend (`frontend/src/lib/errors.ts`), và tài liệu dùng chung 1 bộ mã lỗi thống nhất (`AUTH_*`, `RBAC_FORBIDDEN`, `RBAC_SCOPE_DENIED`, `APPLY_*`, `GUARD_*`, `REQ_*`, `JOB_*`, `CRITERIA_*`, `EVAL_*`, `CALIB_*`, `USER_*`, `DEPT_*`, `TRACK_NOT_FOUND`, `CV_SERVICE_*`).
2. **CV Service HTTP Contract (Khóa từ Chặng 1, mở rộng tương thích ngược ở Chặng 2):**
   - `GET /health` → `{ status: "ok", semanticMode: "tfidf" | "hybrid-onnx", ontologySkillsCount: number }`
   - `POST /parse` (multipart `file` + header `X-Internal-Api-Key`) → `CvParseResponse` (`layoutType`, `warnings`, `rawText`, `contact`, `extractedSkills`, `yearsExperience`, `education`, `docxHtmlPreview`, `parseDurationMs`)
   - `POST /parse-and-match` (multipart `file` + form field `jobConfigJson`) → `{ parsed: CvParseResponse, match: CvMatchResponse }`
3. **Database Schema Contract (Khóa ở Chặng 1):** Toàn bộ 16 bảng (`13` lõi + `audit_logs`, `email_logs`, `refresh_tokens`) được migrate 1 lần sạch trên PostgreSQL ngay tại Chặng 1 để các Chặng 2–4 chỉ tiêu thụ cột đã có, tránh sửa migration vỡ dữ liệu giữa chừng.
