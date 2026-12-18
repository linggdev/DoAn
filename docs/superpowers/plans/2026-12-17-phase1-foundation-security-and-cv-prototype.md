# Chặng 1: Nền Tảng Sạch, Bảo Mật OWASP P0 & Mini-Prototype `cv-service/` (72h) — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use `superpowers:subagent-driven-development` (recommended) or `superpowers:executing-plans` to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Khôi phục bản build Frontend sạch, chuẩn hóa toàn bộ CSDL PostgreSQL 16 (16 bảng + ràng buộc + seed đúng toán), đóng 100% lỗ hổng bảo mật OWASP P0 & race condition lõi ở Backend, và dựng hoàn chỉnh Mini-Prototype dịch vụ Python `cv-service/` đọc PDF 2 cột / DOCX / CV ảnh scan + đối sánh kỹ năng JD để nộp 3 minh chứng Tổ 4 trước `20:00 Chủ Nhật 20/12/2026`.

**Architecture:** Giữ nguyên Backend lõi NestJS 11 + Prisma 6 + PostgreSQL 16 (gia cố lớp bảo mật, kiểm soát phạm vi phòng ban/sở hữu, stream file CV có xác thực và khóa hàng giao dịch), đồng thời bổ sung dịch vụ độc lập `cv-service/` viết bằng Python (`FastAPI` + `PyMuPDF` block layout + `python-docx`) có lớp xác thực nội bộ `X-Internal-Api-Key` và bộ kiểm thử tự động `pytest` trên 6 CV đa bố cục + 1 CV ảnh phẳng.

**Tech Stack:** TypeScript 5.7, NestJS 11, Prisma 6, PostgreSQL 16, `helmet`, `@nestjs/throttler`, `@nestjs/config`, `class-validator`, `adm-zip`, Jest; Python 3.10 local (`py -3.10` / Docker `python:3.11-slim`), FastAPI, PyMuPDF (`fitz`), `python-docx`, `pydantic` v2, `pytest`, `httpx`, `reportlab`.

**Spec:** [2026-12-13-ats-c-plus-upgrade-design.md](file:///d:/LapTrinh/DoAn/docs/superpowers/specs/2026-12-13-ats-c-plus-upgrade-design.md)

## Global Constraints

- **Shell Windows PowerShell 5.1:** Không dùng `&&` hoặc `||` trong câu lệnh terminal; dùng `;` và kiểm tra `$LASTEXITCODE`.
- **Python Runtime trên máy Windows:** Luôn gọi `py -3.10` để tạo và chạy virtual environment `cv-service/.venv` (không gọi `python` mặc định vì trỏ tới `Python 3.7.9`); `Dockerfile` dùng `python:3.11-slim`.
- **PostgreSQL 16 làm nguồn sự thật duy nhất:** Xóa sạch migration SQLite cũ (`migration_lock.toml` provider sqlite & `backend/prisma/dev.db`); mọi ràng buộc toàn vẹn chính đều có `CHECK` / `UNIQUE` ở DB.
- **Tài khoản mẫu thống nhất (`@ats.local`):** `admin@ats.local`, `hm.eng@ats.local`, `hr@ats.local`, `int1@ats.local`, `int2@ats.local`, `tuan.nguyen@dev.vn`, mật khẩu chung `Password@123`.
- **Mã lỗi thống nhất Backend ↔ Frontend:** `RolesGuard` và `EvaluationService` dùng cùng mã `RBAC_FORBIDDEN`; `HM.departmentId === null` luôn bị chặn bằng `403 RBAC_SCOPE_DENIED`; lỗi `500` không bao giờ trả `err.message` nội bộ ra client.
- **Cấm giả lập dữ liệu / nuốt lỗi:** Không tự tạo URL CV giả `/uploads/sample-cv-*.pdf` khi client không tải file; không giữ `express.static('/uploads')` công khai.
- **Kỷ luật Git Tổ 4:** Mỗi Task kết thúc bằng 1 commit gọn, thông điệp chuẩn `feat(<scope>): ...` / `fix(<scope>): ...` / `security(<scope>): ...`.

## Review Focus

1. **Upload tệp độc hại / giả định dạng (`evil.html` mang MIME `application/pdf`, file ZIP rỗng đổi đuôi `.docx`, hoặc Zip Bomb giải nén > 20MB):** Phải bị `validateResumeUpload()` từ chối `400 APPLY_INVALID_FILE` và đảm bảo không để sót file tạm nào trên đĩa (được kiểm chứng tại **Task 5**).
2. **`HIRING_MANAGER` có `departmentId === null` gọi các endpoint theo phòng ban (`requisitions`, `kanban`, `applications/:id`, `offer-approval`, `calibration`, `analytics`):** Phải bị `assertDepartmentScope()` chặn ngay `403 RBAC_SCOPE_DENIED` thay vì lọt kiểm tra truthy (được kiểm chứng tại **Task 1 & Task 4**).
3. **Tra cứu công khai với token không đúng chuẩn UUID (`GET /api/public/track/not-a-uuid`):** Phải trả `404 TRACK_NOT_FOUND` thay vì để PostgreSQL `@db.Uuid` ném lỗi `500` (được kiểm chứng tại **Task 1 & Task 4**).
4. **CV PDF 2 cột có header toàn trang + CV PDF chỉ toàn ảnh raster không có lớp text:** `parse_pdf_bytes()` phải đọc trọn cột trái trước rồi mới tới cột phải (không trộn chữ ngang hàng), và với PDF toàn ảnh có `< 80` ký tự chữ/trang phải trả `layout_type = "LOW_TEXT_SCAN"` cùng cảnh báo tiếng Việt rõ ràng thay vì crash (được kiểm chứng tại **Task 7 & Task 8**).
5. **Kỹ năng viết tắt hoặc chứa ký tự đặc biệt (`C++`, `C#`, `.NET`, `Node.js`, `JS`, `Postgres`, `K8s`, `ReactJS`):** `extract_skills()` phải khớp chuẩn về tên canonical dù đứng cạnh dấu phẩy/ngoặc, đồng thời **không** khớp nhầm `JS` bên trong `JSON` hay `Java` bên trong `JavaScript` (được kiểm chứng tại **Task 7 & Task 8**).

---

## File Structure Map (Chặng 1)

### Sửa đổi trong dự án hiện hữu
- `frontend/src/components/portals/job-setup-view.tsx` — sửa lỗi lặp `aria-label` (khôi phục `tsc -b && vite build`).
- `frontend/src/lib/errors.ts` — bổ sung map đồng bộ `AUTH_FORBIDDEN` / `JOB_CONFIG_LOCKED` / `CV_SERVICE_*` / `APPLY_FILE_REQUIRED`.
- `backend/package.json` — thêm `helmet`, `@nestjs/throttler`, `adm-zip`, `@types/adm-zip`, `cookie-parser`, `@types/cookie-parser`.
- `backend/prisma/schema.prisma` — chuẩn hóa 16 bảng (`13` lõi mở rộng + `audit_logs`, `email_logs`, `refresh_tokens`) + indexes.
- `backend/prisma/migrations/` — xóa migration SQLite cũ & `dev.db`, tạo migration PostgreSQL chuẩn kèm `CHECK` & partial unique index `D01`.
- `backend/prisma/seed.ts` — sửa lệch email (`tuan.nguyen@dev.vn`), gắn `Candidate.userId`, tính `overallScore` bằng `computeScorecard` (`4.05`), log đủ vòng không nhảy cóc, trỏ file PDF hợp lệ thật.
- `backend/src/main.ts` — gỡ `express.static('/uploads')`, bật `helmet`, CORS allowlist, `cookieParser`, `ValidationPipe`.
- `backend/src/app.module.ts` — bật `ConfigModule.forRoot({ isGlobal: true })`, `ThrottlerModule`, `ThrottlerGuard`, `HealthController`.
- `backend/src/shared/auth/auth-guards.ts` — đổi `AUTH_FORBIDDEN` → `RBAC_FORBIDDEN`, thêm `OptionalJwtAuthGuard`.
- `backend/src/shared/filters/domain-exception.filter.ts` — ẩn thông điệp nội bộ trên lỗi `500`, log qua Nest `Logger`, ánh xạ Prisma `P2002` / `P2025`.
- `backend/src/modules/auth/auth.module.ts` — khóa cứng `register` = `Role.CANDIDATE`, chống timing oracle login, mật khẩu >= 8 ký tự, đọc `JWT_SECRET`/`JWT_EXPIRES_IN` từ `ConfigService`, tách `/api/departments` công khai tối giản vs nội bộ.
- `backend/src/modules/recruitment/recruitment.module.ts` — thêm `@Roles` cho `GET /jobs`, `GET /jobs/:id`; lọc `?status=`; ẩn `salaryRange` cho `INTERVIEWER`; khóa `passScoreThreshold` khi có đơn; khóa hàng `FOR UPDATE` ở `updateStages`/`updateCriteria`.
- `backend/src/modules/candidate/candidate.module.ts` — tích hợp `validateResumeUpload` (PDF + DOCX magic bytes + Zip Bomb), xóa file rác khi lỗi, bỏ cho phép `body.resumeUrl`, bắt `P2002` -> `409 APPLY_DUPLICATE_JOB`.
- `backend/src/modules/pipeline/pipeline.module.ts` — thêm `@Roles` + `assertDepartmentScope` cho `kanban`, `applications/:id`, `resume/file` (stream có Auth + `audit_logs`), ẩn lương với `INTERVIEWER`, ẩn `overallScore` khi Blind Lock, khóa `FOR UPDATE` cho `scheduleInterview` (`D01`) & `transitionStage` (`D12` double-hire), validate `interviewerIds` & `scheduledAt`, validate UUID ở `trackByToken`, yêu cầu lý do reject `>= 5` ký tự.
- `backend/src/modules/evaluation/evaluation.module.ts` — sửa HM `departmentId === null` bằng `assertDepartmentScope`, thêm `SELECT ... FOR UPDATE` trên `interviews` ở `submitScorecard` (`D03`), hỗ trợ 4 mức `Recommendation`.
- `backend/src/modules/analytics/analytics.module.ts` — gắn `@Roles(ADMIN, HR, HIRING_MANAGER)` + `assertDepartmentScope`, sửa `activeJobsCount` tôn trọng bộ lọc, kiểm tra `jobId`/`departmentId` số nguyên dương hợp lệ.

### Tạo mới trong Chặng 1
- `backend/src/shared/auth/scope-guard.ts` + `scope-guard.spec.ts` — `assertDepartmentScope`, `assertValidUuid`, `sanitizeJobForRole`, `sanitizeApplicationForRole`.
- `backend/src/shared/health/health.controller.ts` — `GET /api/health` (`@Public()`).
- `backend/src/shared/audit/audit-writer.service.ts` — helper ghi bảng `audit_logs` tái sử dụng toàn Backend.
- `backend/src/modules/candidate/file-validator.ts` + `file-validator.spec.ts` — xác thực magic bytes PDF/DOCX + chống Zip Bomb.
- `cv-service/` — trọn bộ Mini-Prototype Python FastAPI (`Dockerfile`, `requirements.txt`, `app/main.py`, `app/schemas.py`, `app/parsers/pdf_parser.py`, `app/parsers/docx_parser.py`, `app/extractors/contact.py`, `app/extractors/skills.py`, `app/ontology/skills_ontology.json`, `app/matching/scorer.py`, `scripts/generate_prototype_cvs.py`, `tests/test_*.py`).
- `datasets/prototype/` — 6 CV giả lập đa bố cục (2 PDF 1 cột, 2 PDF 2 cột, 2 DOCX, Việt/Anh) + 1 CV ảnh phẳng toàn trang (`LOW_TEXT_SCAN`) + `sample_jd.json` + `ground_truth.json`.

---

### Task 1: Khôi Phục Frontend Build & Xây Lớp Helper Bảo Mật Dùng Chung (`scope-guard`)

**Files:**
- Modify: `frontend/src/components/portals/job-setup-view.tsx:696-705`
- Modify: `frontend/src/lib/errors.ts:190-240`
- Modify: `backend/src/shared/auth/auth-guards.ts:57-75`
- Create: `backend/src/shared/auth/scope-guard.ts`
- Test: `backend/src/shared/auth/scope-guard.spec.ts`

**Interfaces:**
- Consumes: `AuthenticatedUser` (`backend/src/shared/auth/auth-guards.ts`), `DomainError` (`backend/src/shared/domain/domain-error.ts`)
- Produces:
  - `assertDepartmentScope(actor: AuthenticatedUser, targetDepartmentId: number | null): void`
  - `assertValidUuid(token: string, errorCode?: string): void`
  - `stripSensitiveSalary<T extends Record<string, unknown>>(actorRole: Role, record: T): T`

- [ ] **Step 1: Xóa dòng `aria-label` bị lặp tại `frontend/src/components/portals/job-setup-view.tsx:699-700` và bổ sung mã lỗi còn thiếu ở `frontend/src/lib/errors.ts`**
  - Xóa 1 trong 2 dòng `aria-label={\`Xóa tiêu chí ${c.name}\`}` trùng nhau.
  - Thêm ánh xạ cho `AUTH_FORBIDDEN` (alias cùng nội dung với `RBAC_FORBIDDEN`), `JOB_CONFIG_LOCKED` (alias của `JOB_CONFIG_LOCKED_APPLICANTS`), `APPLY_FILE_REQUIRED`, `CV_SERVICE_UNAVAILABLE` trong `ERROR_CODE_MESSAGES`.

- [ ] **Step 2: Xác minh Frontend build production PASS**
  - Run: `npm --prefix frontend run build`
  - Expected: Exit code `0`, `tsc -b && vite build` không có lỗi TypeScript.

- [ ] **Step 3: Viết unit test fail trước cho `scope-guard.spec.ts` (phủ Review Focus #2 & #3)**
  - Test cases bắt buộc trong `backend/src/shared/auth/scope-guard.spec.ts`:
    1. `assertDepartmentScope` cho qua `ADMIN` và `HR` với mọi `targetDepartmentId`.
    2. `assertDepartmentScope` cho qua `HIRING_MANAGER` khi `actor.departmentId === targetDepartmentId` (ví dụ `1 === 1`).
    3. `assertDepartmentScope` ném `DomainError('RBAC_SCOPE_DENIED', ..., 403)` khi `HIRING_MANAGER` khác phòng ban (`1 !== 2`).
    4. `assertDepartmentScope` ném `DomainError('RBAC_SCOPE_DENIED', ..., 403)` khi `HIRING_MANAGER` có **`departmentId === null`** *(Review Focus #2)*.
    5. `assertValidUuid` chấp nhận UUID v4 hợp lệ (`550e8400-e29b-41d4-a716-446655440000`) và ném `DomainError('TRACK_NOT_FOUND', ..., 404)` cho `'not-a-uuid'` và chuỗi rỗng *(Review Focus #3)*.
    6. `stripSensitiveSalary` xóa `salaryRange` & `offerSalary` khi `actorRole === Role.INTERVIEWER`, giữ nguyên cho `ADMIN`/`HR`/`HIRING_MANAGER`.

- [ ] **Step 4: Chạy test xác nhận FAIL**
  - Run: `npm --prefix backend test -- src/shared/auth/scope-guard.spec.ts`
  - Expected: FAIL (`Cannot find module './scope-guard'`).

- [ ] **Step 5: Cài đặt `backend/src/shared/auth/scope-guard.ts` và chuẩn hóa `RBAC_FORBIDDEN` trong `auth-guards.ts`**
  - `RolesGuard` trong `backend/src/shared/auth/auth-guards.ts:70` đổi `'AUTH_FORBIDDEN'` thành `'RBAC_FORBIDDEN'`.
  - Cài đặt đủ 3 hàm trong `scope-guard.ts` đúng chữ ký trong khối `Interfaces`.

- [ ] **Step 6: Chạy test xác nhận PASS & Commit**
  - Run: `npm --prefix backend test -- src/shared/auth/scope-guard.spec.ts`
  - Expected: PASS (6/6 tests).
  - Commit: `fix(build-security): remove duplicate aria-label and add RBAC scope-guard helpers`

---

### Task 2: Chuẩn Hóa Prisma Schema 16 Bảng, Xóa Migration SQLite & Làm Sạch Seed PostgreSQL

**Files:**
- Delete: `backend/prisma/dev.db` (nếu tồn tại) và `backend/prisma/migrations/20261112124925_init/` + `migration_lock.toml` cũ (provider sqlite)
- Modify: `backend/prisma/schema.prisma`
- Create: `backend/prisma/migrations/20261217000000_init_postgresql/migration.sql` & `backend/prisma/migrations/migration_lock.toml` (`provider = "postgresql"`)
- Modify: `backend/prisma/seed.ts`
- Modify/Create: 4 file CV PDF hợp lệ thật trong `backend/uploads/` (đều có header `%PDF-1.4` và nội dung chữ thật)

**Interfaces:**
- Produces: Prisma Client đồng bộ 16 bảng (`Department`, `User`, `JobRequisition`, `Job`, `JobStage`, `ScorecardCriterion`, `Candidate`, `Application`, `ApplicationLog`, `Interview`, `InterviewParticipant`, `Evaluation`, `EvaluationScore`, `AuditLog`, `EmailLog`, `RefreshToken`) cùng 4 enum mới (`CvParseStatus`, `OfferApprovalStatus`, `CandidateOfferResponse`, `EmailStatus`) và `Recommendation.STRONG_NO_HIRE`.

- [ ] **Step 1: Cập nhật `backend/prisma/schema.prisma` lên 16 bảng theo đúng Thiết kế §5.2**
  - Thêm `STRONG_NO_HIRE` vào `enum Recommendation`.
  - Thêm 4 enum `CvParseStatus`, `OfferApprovalStatus`, `CandidateOfferResponse`, `EmailStatus`.
  - Bổ sung các cột mới vào `JobRequisition` (`salaryRange`, `decisionNote`), `Job` (`matchingConfigJson`), `Candidate` (`userId Int? @unique`, `extractedSkills String[] @default([])`, `yearsExperience Float?`, `educationLevel String?`, `latestParsedJson Json?`), `Application` (`resumeOriginalName`, `resumeMimeType`, `cvParseStatus`, `cvParsedJson`, `cvMatchJson`, `matchScore Decimal? @db.Decimal(5, 2)`, `offerSalary`, `offerApprovalStatus`, `offerDecisionNote`, `candidateOfferResponse`, `offerRespondedAt`, `lastNotifiedStage`).
  - Tạo 3 model `AuditLog` (`audit_logs`), `EmailLog` (`email_logs`), `RefreshToken` (`refresh_tokens`).
  - Bổ sung toàn bộ `@@index` còn thiếu (`interview_participants(interviewerId)`, `users(role, status)`, `users(departmentId)`, `job_requisitions(departmentId)`, `applications(candidateId)`, `applications(currentStageId)`, `applications(jobId, matchScore)`, `interviews(scheduledAt)`, `evaluations(interviewerId)`, `audit_logs(createdAt)`, `audit_logs(entityType, entityId)`).

- [ ] **Step 2: Xóa vết SQLite và sinh Migration SQL chuẩn PostgreSQL 16 kèm `CHECK` & Partial Unique Index**
  - Xóa `backend/prisma/dev.db` và thư mục migration SQLite cũ.
  - Tạo `migration_lock.toml` với `provider = "postgresql"`.
  - Chạy `npx --prefix backend prisma migrate diff --from-empty --to-schema-datamodel backend/prisma/schema.prisma --script` để sinh DDL PostgreSQL chính xác vào `backend/prisma/migrations/20261217000000_init_postgresql/migration.sql`.
  - Nối thêm cuối file `migration.sql` các ràng buộc DB không biểu diễn được bằng Prisma DSL:
    - `ALTER TABLE "job_requisitions" ADD CONSTRAINT "chk_req_headcount" CHECK ("headcount" > 0 AND "filled_count" >= 0 AND "filled_count" <= "headcount");`
    - `ALTER TABLE "jobs" ADD CONSTRAINT "chk_job_pass_threshold" CHECK ("pass_score_threshold" >= 1.00 AND "pass_score_threshold" <= 5.00);`
    - `ALTER TABLE "scorecard_criteria" ADD CONSTRAINT "chk_criteria_weight" CHECK ("weight_percent" >= 1 AND "weight_percent" <= 100);`
    - `ALTER TABLE "evaluation_scores" ADD CONSTRAINT "chk_eval_score_step" CHECK ("score" >= 1.0 AND "score" <= 5.0 AND ("score" * 2) = FLOOR("score" * 2));`
    - `CREATE UNIQUE INDEX "uq_active_interview_per_application" ON "interviews" ("application_id") WHERE "status" <> 'CANCELLED';`
    - `CREATE INDEX "idx_candidates_extracted_skills_gin" ON "candidates" USING GIN ("extracted_skills");`

- [ ] **Step 3: Chạy `prisma generate` và kiểm tra biên dịch Backend**
  - Run: `npm --prefix backend run prisma:generate; npm --prefix backend run typecheck`
  - Expected: Generate thành công, 0 lỗi TypeScript.

- [ ] **Step 4: Chuẩn hóa `backend/prisma/seed.ts` (xóa toàn bộ sai lệch dữ liệu mẫu)**
  - Gắn `Candidate.userId` của Nguyễn Quốc Tuấn với User `tuan.nguyen@dev.vn` (đồng nhất email `tuan.nguyen@dev.vn`, bỏ email lệch `tuan.nguyen@candidate.vn`).
  - Dùng trực tiếp `computeScorecard(...)` từ `../src/modules/evaluation/scoring.engine` để gán `overallScore` (`4.05`) và `hasVarianceAlert` (`true`) thay vì hardcode sai `3.95`.
  - Bổ sung log vòng `TEST` đầy đủ (`APPLIED → SCREENING → TEST → INTERVIEW`) để khớp 100% quy tắc State Machine `D08`.
  - Trỏ `resumeUrl` tới tệp PDF thật hiện có trong `backend/uploads/cv-nguyen-minh-duc.pdf` (và tạo thêm 1 file `cv-nguyen-quoc-tuan.pdf` hợp lệ) thay vì `/uploads/sample-cv.pdf` 404.
  - Seed thêm cấu hình `matchingConfigJson` mẫu cho Job `Senior Backend Engineer` (`requiredSkills: ['TypeScript', 'NestJS', 'PostgreSQL', 'Prisma']`, `preferredSkills: ['Docker', 'Redis', 'Kubernetes']`, `minYearsExperience: 3`, weights `45/15/20/20`).

- [ ] **Step 5: Kiểm chứng Migration & Seed (nếu Docker PostgreSQL đang bật thì chạy thật `migrate deploy` + `seed`; nếu chưa bật Docker thì kiểm chứng `prisma validate` + `tsc`) & Commit**
  - Run: `npx --prefix backend prisma validate; npm --prefix backend run build`
  - Expected: `The schema at prisma/schema.prisma is valid`, build PASS.
  - Commit: `feat(db): standardize 16-table PostgreSQL Prisma migration, constraints, indexes and consistent seed`

---

### Task 3: Hardening Auth, HTTP Security Pipeline (`helmet`, `throttler`, `ValidationPipe`) & Audit Writer

**Files:**
- Modify: `backend/package.json`
- Create: `backend/src/shared/audit/audit-writer.service.ts`
- Create: `backend/src/shared/health/health.controller.ts`
- Modify: `backend/src/shared/filters/domain-exception.filter.ts`
- Modify: `backend/src/main.ts`
- Modify: `backend/src/app.module.ts`
- Modify: `backend/src/modules/auth/auth.module.ts`
- Test: `backend/src/modules/auth/auth.service.spec.ts`

**Interfaces:**
- Produces:
  - `AuditWriterService.record(entry: AuditLogInput): Promise<void>` (exported global qua `AuditModule`)
  - `GET /api/health` (`@Public()`) → `{ status: 'ok' | 'degraded', database: 'up' | 'down', cvService: 'up' | 'down', timestamp: string }`
  - `AuthService.register(dto)` luôn ép cứng `role = Role.CANDIDATE`, `departmentId = null`, mật khẩu tối thiểu 8 ký tự gồm chữ hoa, chữ thường và số.
  - `AuthService.listPublicDepartments()` → `Array<{ id: number; name: string }>` (chỉ trả ID & tên cho `@Public() GET /api/departments`); `GET /api/admin/departments` (`@Roles(ADMIN, HR, HIRING_MANAGER)`) trả đầy đủ trưởng phòng & số liệu.

- [ ] **Step 1: Cài đặt thư viện bảo mật cần thiết cho Backend**
  - Run: `npm --prefix backend install helmet @nestjs/throttler adm-zip cookie-parser; npm --prefix backend install -D @types/adm-zip @types/cookie-parser`
  - Expected: Exit code `0`, cập nhật `backend/package.json` & `package-lock.json`.

- [ ] **Step 2: Viết test fail trước trong `backend/src/modules/auth/auth.service.spec.ts`**
  - Bổ sung 4 test mới:
    1. `register` với `{ role: Role.ADMIN, departmentId: 1 }` **bắt buộc** tạo user có `role === Role.CANDIDATE` và `departmentId === null` (chống Privilege Escalation).
    2. `register` từ chối mật khẩu yếu (`'123456'`, `'password'`) với `DomainError('USER_INVALID')`.
    3. `login` với email không tồn tại vẫn thực thi `bcrypt.compare` với dummy hash (chống timing oracle) và ném `401 AUTH_INVALID_CREDENTIALS`.
    4. `listPublicDepartments()` không chứa `manager` email hay `_count`.

- [ ] **Step 3: Chạy test xác nhận FAIL**
  - Run: `npm --prefix backend test -- src/modules/auth/auth.service.spec.ts`
  - Expected: FAIL ở các assertion bảo mật mới.

- [ ] **Step 4: Cài đặt `AuditWriterService`, `HealthController`, `DomainExceptionFilter`, `main.ts`, `app.module.ts` và hardening `auth.module.ts`**
  - `DomainExceptionFilter`: dùng `Logger.error` ghi chi tiết lỗi nội bộ phía server, trả client thông điệp chung `'Lỗi máy chủ nội bộ'` cho HTTP 500; chuyển Prisma `P2002` (unique violation) thành `409 CONFLICT` và `P2025` thành `404 NOT_FOUND`.
  - `main.ts`: xóa dòng `app.use('/uploads', express.static(uploadDir))`; bật `app.use(helmet())`, `app.use(cookieParser())`, `app.enableCors({ origin: allowedOrigins, credentials: true })` (đọc từ `CORS_ORIGINS` mặc định `http://localhost:5173`), và `app.useGlobalPipes(new ValidationPipe({ whitelist: true, forbidNonWhitelisted: true, transform: true }))`.
  - `app.module.ts`: thêm `ConfigModule.forRoot({ isGlobal: true })`, `ThrottlerModule.forRoot([{ ttl: 60_000, limit: 120 }])`, `APP_GUARD: ThrottlerGuard`, `AuditModule`, `HealthController`. Gắn `@Throttle` chặt hơn cho `/auth/login` (`5/phút`), `/auth/register` (`3/phút`), `/public/jobs/:id/apply` (`5/phút`), `/public/track/:token` (`20/phút`).
  - `auth.module.ts`: dùng `JwtModule.registerAsync` + `ConfigService` (cấm fallback secret khi `NODE_ENV === 'production'`, đọc `JWT_EXPIRES_IN`); sửa `register`, `login`, `createUser`, ghi `audit_logs` khi tạo/khóa/đổi role user hoặc tạo/sửa phòng ban.

- [ ] **Step 5: Chạy toàn bộ test Auth & Backend build xác nhận PASS + Commit**
  - Run: `npm --prefix backend test -- src/modules/auth/auth.service.spec.ts; npm --prefix backend run build`
  - Expected: PASS 100%, 0 lỗi build.
  - Commit: `security(auth-http): lock public register to CANDIDATE, enable helmet/throttler/ValidationPipe, add health & audit writer`

---

### Task 4: Đóng 7 Lỗ Hổng IDOR, Phân Cấp 3 Tầng Lương & Bảo Vệ Blind Lock Ở Tầng API

**Files:**
- Modify: `backend/src/modules/recruitment/recruitment.module.ts`
- Modify: `backend/src/modules/pipeline/pipeline.module.ts`
- Modify: `backend/src/modules/evaluation/evaluation.module.ts`
- Modify: `backend/src/modules/analytics/analytics.module.ts`
- Test: `backend/src/modules/recruitment/recruitment.service.spec.ts`
- Test: `backend/src/modules/pipeline/pipeline.service.spec.ts`
- Test: `backend/src/modules/evaluation/evaluation.service.spec.ts`
- Test: `backend/src/modules/analytics/analytics.service.spec.ts`

**Interfaces:**
- Consumes: `assertDepartmentScope`, `assertValidUuid`, `stripSensitiveSalary` (Task 1); `resolveVisibility` (`blind.policy.ts`).
- Produces:
  - Mọi endpoint nội bộ đều có `@Roles(...)` tường minh (`CANDIDATE` bị chặn `403 RBAC_FORBIDDEN` ở tất cả endpoint `kanban`, `applications/:id`, `jobs`, `analytics/*`).
  - `PipelineService.getKanban(jobId, actor)` & `getApplicationDetail(id, actor)`:
    - `HIRING_MANAGER`: khóa đúng phòng ban qua `assertDepartmentScope`.
    - `INTERVIEWER`: chỉ trả các đơn mà `actor.id` có mặt trong `activeInterview.participants`, loại bỏ `salaryRange`, `offerSalary`, và ẩn `overallScore` nếu chưa mở Blind Lock.
    - `ADMIN`/`HR`/`HIRING_MANAGER`: ẩn `overallScore` trên Kanban/Detail khi buổi phỏng vấn hiện tại chưa nộp đủ `100%` phiếu (`D10` — khớp Demo 60s F12 Network).
  - `PipelineService.trackByToken(token)`: gọi `assertValidUuid(token)` trước khi truy vấn DB và đồng nhất thông điệp ẩn vòng nội bộ cho `APPLIED`/`SCREENING`/`TEST`.
  - `RecruitmentService.listJobs(actor, status?)` & `getJob(id, actor)`: chỉ cho `ADMIN, HR, HIRING_MANAGER, INTERVIEWER`; HM chỉ thấy Job phòng ban mình; `INTERVIEWER` bị lược bỏ `salaryRange`; hỗ trợ lọc `?status=`.
  - `AnalyticsController`: gắn `@Roles(Role.ADMIN, Role.HR, Role.HIRING_MANAGER)`, HM tự ép `departmentId = actor.departmentId` (chặn `departmentId === null`), sửa `activeJobsCount` áp dụng đúng filter `jobId`/`departmentId`, validate query `jobId`/`departmentId` số nguyên dương (sai trả `400`, không 500).

- [ ] **Step 1: Viết các unit test fail trước cho 4 module (`recruitment`, `pipeline`, `evaluation`, `analytics`)**
  - `pipeline.service.spec.ts`:
    - `getKanban` ẩn `overallScore` (`null`) khi mới có 1/2 giám khảo nộp phiếu (chống lộ F12 Network).
    - `getKanban` với `INTERVIEWER` chỉ trả đơn được phân công và không chứa `offerSalary` / `salaryRange`.
    - `getApplicationDetail` từ chối `HIRING_MANAGER` khác phòng ban hoặc `departmentId === null` (`403 RBAC_SCOPE_DENIED`).
    - `trackByToken('not-a-uuid')` ném `404 TRACK_NOT_FOUND` mà không gọi Prisma query.
  - `recruitment.service.spec.ts`:
    - `updateJob` chặn đổi `passScoreThreshold` khi đã có đơn ứng tuyển (`JOB_CONFIG_LOCKED`), chặn `NaN`.
    - `listJobs` lọc theo `departmentId` với HM và ẩn `salaryRange` với `INTERVIEWER`.
  - `evaluation.service.spec.ts`:
    - `getApplicationEvaluations` / `recordCalibration` / `getJobComparison` từ chối HM có `departmentId === null` (`403 RBAC_SCOPE_DENIED`).
  - `analytics.service.spec.ts`:
    - `getFunnel` & `getTimeToHire` từ chối HM có `departmentId === null` và lọc đúng `activeJobsCount` theo `departmentId`.

- [ ] **Step 2: Chạy 4 bộ spec xác nhận FAIL**
  - Run: `npm --prefix backend test -- src/modules/pipeline/pipeline.service.spec.ts src/modules/recruitment/recruitment.service.spec.ts src/modules/evaluation/evaluation.service.spec.ts src/modules/analytics/analytics.service.spec.ts`
  - Expected: FAIL trên các test bảo mật mới thêm.

- [ ] **Step 3: Áp dụng RBAC, Department Scope, 3 tầng bảo mật lương & Blind Lock cho cả 4 module**
  - Cập nhật `recruitment.module.ts`, `pipeline.module.ts`, `evaluation.module.ts`, `analytics.module.ts` đúng như `Interfaces` ở trên.

- [ ] **Step 4: Chạy lại toàn bộ Backend unit tests xác nhận PASS & Commit**
  - Run: `npm --prefix backend test -- --forceExit`
  - Expected: 100% suites & tests PASS.
  - Commit: `security(rbac-idor): enforce role guards, department scope, salary tiers and F12 Blind Lock across all internal APIs`

---

### Task 5: Bảo Mật Upload CV (PDF & DOCX Magic Bytes + Zip Bomb Guard) & Stream CV Có Xác Thực

**Files:**
- Create: `backend/src/modules/candidate/file-validator.ts`
- Test: `backend/src/modules/candidate/file-validator.spec.ts`
- Modify: `backend/src/modules/candidate/candidate.module.ts`
- Modify: `backend/src/modules/pipeline/pipeline.module.ts`

**Interfaces:**
- Consumes: `AuditWriterService` (Task 3), `assertDepartmentScope` (Task 1).
- Produces:
  - `validateResumeBuffer(buffer: Buffer, originalName: string, mimeType: string): { ext: '.pdf' | '.docx'; normalizedMime: string }`
  - `POST /api/public/jobs/:id/apply` — bắt buộc có file CV hợp lệ (`.pdf` hoặc `.docx`, `<= 5 MB`), lưu bằng `<uuid>.<ext>` vào thư mục `UPLOAD_DIR` (bên ngoài static webroot), tự xóa file (`fs.promises.unlink`) nếu transaction thất bại.
  - `GET /api/applications/:id/resume/file` (`@Roles(ADMIN, HR, HIRING_MANAGER, INTERVIEWER, CANDIDATE)`) — kiểm tra quyền sở hữu/phòng ban/hội đồng, ghi bản ghi `CV_RESUME_VIEW` vào `audit_logs`, trả `StreamableFile` kèm `Content-Type`, `Content-Disposition: inline`, `X-Content-Type-Options: nosniff`, `Cache-Control: private, no-store`.

- [ ] **Step 1: Viết unit test fail trước cho `file-validator.spec.ts` (phủ Review Focus #1)**
  - Test cases:
    1. Chấp nhận buffer PDF hợp lệ bắt đầu bằng `%PDF-1.4` với tên `cv.pdf` & MIME `application/pdf`.
    2. Chấp nhận buffer DOCX hợp lệ (ZIP có `[Content_Types].xml` và `word/document.xml`, kích thước giải nén `< 20MB`).
    3. Từ chối `evil.html` giả MIME `application/pdf` (`<html><script>alert(1)</script></html>`) bằng `400 APPLY_INVALID_FILE`.
    4. Từ chối `fake.pdf` chứa chữ ngẫu nhiên không có magic bytes `%PDF-` bằng `400 APPLY_INVALID_FILE`.
    5. Từ chối `fake.docx` là file ZIP hợp lệ nhưng thiếu `word/document.xml` bằng `400 APPLY_INVALID_FILE`.
    6. Từ chối file vượt quá `5 * 1024 * 1024` bytes hoặc ZIP có tổng `uncompressedSize > 20 * 1024 * 1024` bằng `400 APPLY_INVALID_FILE`.

- [ ] **Step 2: Chạy test xác nhận FAIL**
  - Run: `npm --prefix backend test -- src/modules/candidate/file-validator.spec.ts`
  - Expected: FAIL (`Cannot find module './file-validator'`).

- [ ] **Step 3: Cài đặt `backend/src/modules/candidate/file-validator.ts`**
  - Dùng `memoryStorage()` ở Multer (limit `5MB`), kiểm tra `validateResumeBuffer()` rồi mới ghi ra `path.join(UPLOAD_DIR, `${randomUUID()}${ext}`)` để không bao giờ lưu file độc hại lên đĩa; nếu `applyToJob` ném lỗi thì `await fs.promises.unlink(savedPath).catch(() => undefined)`.
  - Với DOCX dùng `adm-zip` đọc danh sách entry, cộng tổng `entry.header.size` chặn `> 20MB` (Zip Bomb) trước khi kiểm tra tồn tại `[Content_Types].xml` và `word/document.xml`.

- [ ] **Step 4: Cập nhật `candidate.module.ts` & thêm `GET /api/applications/:id/resume/file` ở `pipeline.module.ts`**
  - Bỏ hoàn toàn nhận `body.resumeUrl` và bỏ tự sinh URL giả `/uploads/sample-cv-*.pdf` trong `candidate.module.ts`.
  - Hỗ trợ optional JWT trên `/public/jobs/:id/apply` (nếu ứng viên đã đăng nhập `Role.CANDIDATE`, gắn ngay `candidate.userId = actor.id`).
  - Cài đặt `GET /api/applications/:id/resume/file` kiểm tra path traversal (`path.basename`), kiểm tra quyền RBAC/Scope/Ownership, ghi `AuditWriterService.record({ action: 'CV_RESUME_VIEW', ... })`, stream file an toàn.

- [ ] **Step 5: Chạy test & build xác nhận PASS + Commit**
  - Run: `npm --prefix backend test -- src/modules/candidate/file-validator.spec.ts src/modules/candidate/normalize.spec.ts; npm --prefix backend run build`
  - Expected: PASS 100%, 0 lỗi build.
  - Commit: `security(upload-cv): enforce PDF/DOCX magic bytes, anti-zip-bomb validation and authenticated resume streaming`

---

### Task 6: Khóa Race Conditions (`SELECT ... FOR UPDATE`), Sửa Luật Biên & Dọn Open-Handle Leak Jest

**Files:**
- Modify: `backend/src/modules/pipeline/transition.rules.ts`
- Modify: `backend/src/modules/pipeline/pipeline.module.ts`
- Modify: `backend/src/modules/evaluation/evaluation.module.ts`
- Modify: `backend/src/modules/recruitment/recruitment.module.ts`
- Modify: `backend/src/modules/candidate/candidate.module.ts`
- Modify: `backend/package.json` (tối ưu `jest` config / `isolatedModules` cho tốc độ `< 15s`)
- Test: `backend/src/modules/pipeline/transition.rules.spec.ts`
- Test: `backend/src/modules/pipeline/pipeline.service.spec.ts`
- Test: `backend/src/modules/evaluation/evaluation.service.spec.ts`

**Interfaces:**
- Produces:
  - `transition.rules.ts`: yêu cầu `rejectReason.trim().length >= 5` (`D08`); kiểm tra CV đuôi `.pdf` hoặc `.docx` (`GUARD_RESUME_MISSING`) cho cả vòng `SCREENING`, `TEST`, `INTERVIEW`.
  - `PipelineService.scheduleInterview`: khóa `SELECT id FROM applications WHERE id = $1 FOR UPDATE`, kiểm tra đơn đang `ACTIVE`, `scheduledAt > now`, `durationMinutes > 0`, mọi `interviewerIds` đều tồn tại, `ACTIVE` và thuộc role `INTERVIEWER | HIRING_MANAGER | ADMIN`.
  - `PipelineService.transitionStage`: khóa `SELECT id FROM applications WHERE id = $1 FOR UPDATE` chống double-hire cùng 1 đơn (`D12`); khi đủ headcount khóa `jobs` và tự đóng (`D13`).
  - `EvaluationService.submitScorecard`: khóa `SELECT id FROM interviews WHERE id = $1 FOR UPDATE` trước khi đếm phiếu đã nộp để triệt tiêu race condition `D03`.
  - `RecruitmentService.updateStages` / `updateCriteria`: kiểm tra `application.count` **bên trong** cùng `$transaction` sau khi khóa `SELECT id FROM jobs WHERE id = $1 FOR UPDATE` (`S2.7`).
  - `CandidateService.applyToJob`: bắt `P2002` chuyển thành `409 APPLY_DUPLICATE_JOB`.

- [ ] **Step 1: Viết test fail trước cho luật biên & khóa hàng**
  - `transition.rules.spec.ts`: từ chối `note = 'Loại'` (4 ký tự < 5) bằng `GUARD_REJECT_REASON_REQUIRED`; chấp nhận `'Chưa phù hợp chuyên môn'` (`>= 5` ký tự); kiểm tra `GUARD_RESUME_MISSING` ở vòng `INTERVIEW`.
  - `pipeline.service.spec.ts`: từ chối `scheduleInterview` khi `scheduledAt` ở quá khứ, `durationMinutes <= 0`, hoặc `interviewerIds` chứa tài khoản `CANDIDATE` / `INACTIVE`.
  - `evaluation.service.spec.ts`: xác nhận `submitScorecard` gọi `$queryRaw` khóa dòng `interviews ... FOR UPDATE` trong transaction.

- [ ] **Step 2: Chạy test xác nhận FAIL**
  - Run: `npm --prefix backend test -- src/modules/pipeline/transition.rules.spec.ts src/modules/pipeline/pipeline.service.spec.ts src/modules/evaluation/evaluation.service.spec.ts`
  - Expected: FAIL trên các test mới.

- [ ] **Step 3: Triển khai khóa hàng `FOR UPDATE`, luật biên và tối ưu Jest**
  - Cập nhật 5 file Backend tương ứng (lưu ý: hỗ trợ fallback an toàn trong unit test mock khi `tx.$queryRaw` được stub).
  - Rà soát & sửa nguồn gây Jest open-handle leak (ví dụ `MailService` transporter pooling/timers) và bật `ts-jest` `isolatedModules: true` trong `backend/package.json`.

- [ ] **Step 4: Chạy toàn bộ Jest KHÔNG CẦN `--forceExit` để chứng minh 0 open-handle leak & tốc độ nhanh**
  - Run: `npm --prefix backend test`
  - Expected: Exit code `0`, **không** còn cảnh báo `A worker process has failed to exit gracefully`, thời gian chạy cải thiện rõ rệt.
  - Commit: `fix(concurrency-rules): add row locks for D01/D03/D12/S2.7, enforce reject reason length and eliminate Jest open handles`

---

### Task 7: Xây Dựng Mini-Prototype `cv-service/` (Python FastAPI + PyMuPDF 2 Cột + DOCX + Skill Ontology)

**Files:**
- Create: `cv-service/requirements.txt`
- Create: `cv-service/Dockerfile`
- Create: `cv-service/.env.example`
- Create: `cv-service/app/__init__.py`
- Create: `cv-service/app/schemas.py`
- Create: `cv-service/app/parsers/__init__.py`
- Create: `cv-service/app/parsers/pdf_parser.py`
- Create: `cv-service/app/parsers/docx_parser.py`
- Create: `cv-service/app/ontology/skills_ontology.json`
- Create: `cv-service/app/extractors/__init__.py`
- Create: `cv-service/app/extractors/contact.py`
- Create: `cv-service/app/extractors/skills.py`
- Create: `cv-service/app/matching/__init__.py`
- Create: `cv-service/app/matching/scorer.py`
- Create: `cv-service/app/main.py`
- Test: `cv-service/tests/test_parsers_and_extractors.py`

**Interfaces:**
- Produces:
  - `parse_pdf_bytes(data: bytes) -> ParsedDocument` (`layout_type: Literal["1_COLUMN", "2_COLUMN", "LOW_TEXT_SCAN"]`, `text: str`, `page_count: int`, `warnings: list[str]`)
  - `parse_docx_bytes(data: bytes) -> ParsedDocument`
  - `extract_contact(text: str) -> ContactInfo` (`full_name`, `email` normalized lowercase, `phone` normalized VN `0xxxxxxxxx`)
  - `extract_skills(text: str, ontology: list[SkillEntry]) -> list[str]` (danh sách tên canonical đã chuẩn hóa, loại trùng)
  - `score_jd_cv(cv_skills: list[str], cv_text: str, jd_config: JdMatchConfig) -> CvMatchResult` (`match_score`, `matched_required`, `missing_required`, `matched_preferred`, `extra_skills`, `breakdown`, `explanation_lines`)
  - FastAPI endpoints: `GET /health`, `POST /parse`, `POST /parse-and-match` (bảo vệ bằng `X-Internal-Api-Key`).

- [ ] **Step 1: Khởi tạo virtual environment Python 3.10 & cài thư viện lõi**
  - Run: `py -3.10 -m venv d:\LapTrinh\DoAn\cv-service\.venv; d:\LapTrinh\DoAn\cv-service\.venv\Scripts\python.exe -m pip install --upgrade pip; d:\LapTrinh\DoAn\cv-service\.venv\Scripts\python.exe -m pip install fastapi uvicorn python-multipart pymupdf python-docx pydantic pytest httpx reportlab`
  - Expected: Cài đặt thành công, ghi danh sách pin vào `cv-service/requirements.txt`.

- [ ] **Step 2: Tạo từ điển kỹ năng nền `cv-service/app/ontology/skills_ontology.json` (~60+ kỹ năng CNTT lõi cho Prototype — sẽ mở rộng 300+ ở Chặng 2)**
  - Bắt buộc bao gồm đủ các cặp đồng nghĩa thầy Bảo nêu trong Cẩm nang: `JS`/`JavaScript`, `Postgres`/`PostgreSQL`/`PG`, `K8s`/`Kubernetes`, `ReactJS`/`React.js`/`React`, `TS`/`TypeScript`, `NodeJS`/`Node.js`, `Nest`/`NestJS`, `C++`, `C#`, `.NET`, `Python`, `FastAPI`, `Docker`, `SQL`, `Git`, `Redis`, `MongoDB`, `REST API`, `GraphQL`, `AWS`, `CI/CD`, `Playwright`, `Jest`, `Pytest`, `Tailwind CSS`, `Prisma`.

- [ ] **Step 3: Viết bộ test fail trước `cv-service/tests/test_parsers_and_extractors.py` (phủ Review Focus #4 & #5)**
  - Test cases:
    1. `test_extract_contact_vn_phone_and_email`: tách đúng email viết hoa lẫn thường + SĐT định dạng `+84 901 234 567`, `84-912-345-678`, `0987.654.321` → chuẩn hóa `0xxxxxxxxx`.
    2. `test_extract_skills_aliases_and_boundaries`: chuỗi `"Tech stack: JS, Postgres, K8s, React.js, C++, C#, .NET, JSON parser"` → trả đúng `["JavaScript", "PostgreSQL", "Kubernetes", "React", "C++", "C#", ".NET"]` và **KHÔNG** nhận nhầm `Java` từ `JavaScript` hay `JS` từ `JSON` *(Review Focus #5)*.
    3. `test_pdf_2_column_reading_order`: sinh in-memory 1 file PDF 2 cột (header trên cùng, cột trái: `CONTACT` + `SKILLS: K8s, Postgres`, cột phải: `EXPERIENCE` + `Built microservices`) bằng `PyMuPDF` → xác nhận `layout_type == "2_COLUMN"` và toàn bộ dòng cột trái xuất hiện liền mạch trước cột phải *(Review Focus #4)*.
    4. `test_pdf_scanned_image_only_returns_low_text_scan`: sinh in-memory 1 file PDF chỉ nhúng 1 ảnh raster (không có text layer) → xác nhận `layout_type == "LOW_TEXT_SCAN"` và có cảnh báo yêu cầu nhập tay/OCR *(Review Focus #4)*.
    5. `test_docx_table_and_paragraph_order`: sinh in-memory 1 file DOCX có 1 bảng thông tin + các đoạn kinh nghiệm → xác nhận đọc đủ text cả bảng lẫn đoạn.
    6. `test_fastapi_parse_and_match_auth_and_output`: kiểm tra thiếu `X-Internal-Api-Key` trả `401`; có key hợp lệ trả `200` với `matched_required`, `missing_required`, `explanation_lines`.

- [ ] **Step 4: Chạy `pytest` xác nhận FAIL**
  - Run: `d:\LapTrinh\DoAn\cv-service\.venv\Scripts\python.exe -m pytest d:\LapTrinh\DoAn\cv-service\tests -v`
  - Expected: FAIL (`ModuleNotFoundError`).

- [ ] **Step 5: Cài đặt trọn bộ `cv-service/app/**` và `Dockerfile`**
  - `pdf_parser.py`: phân tích `page.get_text("blocks")`, lọc header/footer toàn chiều rộng (`w > 0.72 * page_width`), dò gutter `split_x ∈ [0.28*W, 0.72*W]` tìm khe ít khối cắt ngang nhất có `>= 2` khối mỗi bên → đọc `Header → Left (y0, x0) → Right (y0, x0) → Footer`; kiểm tra `< 80` ký tự có nghĩa/trang → `LOW_TEXT_SCAN`.
  - `docx_parser.py`: duyệt tuần tự các node con trực tiếp của `doc.element.body` (`w:p` và `w:tbl`) theo đúng thứ tự xuất hiện trong tài liệu.
  - `skills.py`: biên dịch regex có ranh giới tùy biến `(?<![A-Za-z0-9_+#.])<alias>(?![A-Za-z0-9_+#])` (đảm bảo `C++`, `C#`, `.NET`, `Node.js` khớp chuẩn, `JS` không khớp trong `JSON`, `Java` không khớp trong `JavaScript`).
  - `scorer.py` & `main.py`: chấm điểm minh bạch trả thẻ Khớp/Thiếu + giải thích tiếng Việt; xác thực header `X-Internal-Api-Key`.

- [ ] **Step 6: Chạy `pytest` xác nhận PASS 100% & Commit**
  - Run: `d:\LapTrinh\DoAn\cv-service\.venv\Scripts\python.exe -m pytest d:\LapTrinh\DoAn\cv-service\tests -v`
  - Expected: 6/6 tests PASS.
  - Commit: `feat(cv-service): build Python FastAPI prototype with 2-column PyMuPDF, DOCX parser, Skill Ontology and explainable matcher`

---

### Task 8: Sinh Bộ Khởi Động 6 CV + 1 CV Ảnh Scan + 1 JD Mẫu & Nghiệm Thu Toàn Chặng 1 (Sẵn Sàng Video 60–90s Nộp Chủ Nhật 20/12)

**Files:**
- Create: `cv-service/scripts/generate_prototype_cvs.py`
- Create: `datasets/prototype/` (6 CV: 2 PDF 1 cột, 2 PDF 2 cột, 2 DOCX, Việt/Anh + `cv_07_scanned_image_only.pdf` + `sample_jd.json` + `ground_truth.json`)
- Create: `cv-service/tests/test_prototype_dataset.py`
- Modify: `.gitignore` (bổ sung `cv-service/.venv/`, `cv-service/__pycache__/`, `*.pyc`)

**Interfaces:**
- Produces: Script chạy 1 lệnh tái tạo `datasets/prototype/` và kiểm chứng độ chính xác Email/SĐT = `100%`, Skills `>= 90%`, phát hiện hồ sơ trùng (`cv_01` & `cv_06` cố tình trùng SĐT/Email ở 2 định dạng khác nhau), và bắt đúng `LOW_TEXT_SCAN` trên `cv_07_scanned_image_only.pdf`.

- [ ] **Step 1: Viết `cv-service/scripts/generate_prototype_cvs.py` và chạy sinh bộ dữ liệu khởi động**
  - Sinh 7 tệp thật có tiếng Việt đầy đủ (dùng font Unicode sẵn trên Windows `arial.ttf`/`tahoma.ttf` hoặc DejaVu fallback) trong `datasets/prototype/`:
    - `cv_01_vn_1col_backend.pdf` (1 cột, tiếng Việt, có `JS`, `Postgres`, `K8s`, `NestJS`)
    - `cv_02_en_1col_fullstack.pdf` (1 cột, tiếng Anh)
    - `cv_03_vn_2col_backend.pdf` (2 cột: trái Liên hệ + Kỹ năng, phải Học vấn + Kinh nghiệm — dùng trực tiếp cho **Demo 60s**)
    - `cv_04_en_2col_devops.pdf` (2 cột, tiếng Anh)
    - `cv_05_vn_backend.docx` (DOCX có bảng thông tin + mục kinh nghiệm)
    - `cv_06_en_duplicate_phone.docx` (DOCX cố tình trùng SĐT chuẩn hóa với `cv_01` để kiểm thử phát hiện trùng)
    - `cv_07_scanned_image_only.pdf` (PDF vẽ chữ lên ảnh raster nhúng vào trang, **0 lớp text**, dùng cho **Ca lỗi trung thực**)
  - Sinh kèm `datasets/prototype/sample_jd.json` và `datasets/prototype/ground_truth.json`.
  - Run: `d:\LapTrinh\DoAn\cv-service\.venv\Scripts\python.exe d:\LapTrinh\DoAn\cv-service\scripts\generate_prototype_cvs.py`
  - Expected: Tạo đủ 9 file trong `datasets/prototype/`.

- [ ] **Step 2: Viết `cv-service/tests/test_prototype_dataset.py` kiểm chứng toàn bộ 7 file thật**
  - Xác nhận:
    - 6/6 CV văn bản bóc đúng Email & SĐT chuẩn hóa (`100% >= 92%`).
    - 2/2 CV PDF 2 cột đều được nhận diện `layout_type == "2_COLUMN"` và không trộn chữ giữa 2 cột.
    - Phát hiện trùng giữa `cv_01` và `cv_06` qua SĐT chuẩn hóa.
    - Độ chính xác F1 kỹ năng trên 6 CV đạt `>= 85%`.
    - `cv_07_scanned_image_only.pdf` trả đúng `layout_type == "LOW_TEXT_SCAN"` và có cảnh báo.
    - Độ trễ trung bình & `p95` `< 1.0s` (`<= 2.5s`).

- [ ] **Step 3: Chạy Cổng Xác Minh Toàn Chặng 1 (Verification Gate)**
  - Run:
    1. `npm --prefix frontend run build` → Exit `0`
    2. `npm --prefix backend run build` → Exit `0`
    3. `npm --prefix backend test` → 100% PASS, 0 open-handle leak
    4. `d:\LapTrinh\DoAn\cv-service\.venv\Scripts\python.exe -m pytest d:\LapTrinh\DoAn\cv-service\tests -v` → 100% PASS
  - Commit: `test(cv-prototype): generate 6 multi-layout CVs + 1 scanned PDF and verify extraction, dedup and matching`

---

## Self-Review Summary (Đã Tự Kiểm Soát Theo Chuẩn `writing-plans`)
- **Phủ đủ Spec Chặng 1:** Toàn bộ hạng mục Chặng 1 trong `docs/superpowers/specs/2026-12-13-ats-c-plus-upgrade-design.md` đều có Task sở hữu rõ ràng (Task 1–8).
- **Review Focus (5 lớp đầu vào nguy hiểm):** Đều đã gắn test trực tiếp vào Task sở hữu (Task 1, 4, 5, 7, 8).
- **Tính nhất quán giao diện:** Tên hàm `assertDepartmentScope`, `assertValidUuid`, `stripSensitiveSalary`, `validateResumeBuffer`, `parse_pdf_bytes`, `parse_docx_bytes`, `extract_contact`, `extract_skills`, `score_jd_cv` thống nhất xuyên suốt các Task.
