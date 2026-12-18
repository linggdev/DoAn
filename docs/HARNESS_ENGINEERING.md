# Harness Engineering — Hệ Thống Cổng Kiểm Định UI Craft, Bảo Mật OWASP & Nghiệm Thu 5 Chặng

> **Nguyên lý cốt lõi:** `Agent = Model + Harness`  
> Mọi lỗi phát hiện trong kiểm toán mã nguồn (UI slop, a11y, lặp thuộc tính JSX, nuốt lỗi API, lỗ hổng OWASP P0, migration SQLite lạc nhịp, hay thiếu benchmark) đều được **mã hóa ngay thành Cổng Tự Động (Automated Gate)** trong `scripts/ui-harness/` và `scripts/phase-harness/` để không thể tái diễn ở bất kỳ vai trò hay chặng nào.

---

## 1. Cấu Trúc 2 Tầng Harness Của Dự Án (C+ Standard)

| Tầng Harness | Đường dẫn | Phạm vi kiểm soát |
| :--- | :--- | :--- |
| **Tầng 1 — UI Craft & Integration Hygiene Harness** | `scripts/ui-harness/rules.mjs`<br/>`scripts/ui-harness/check.mjs` | 15 quy tắc tĩnh quét **5 Role Portals** (`admin`, `hr`, `hm`, `interviewer`, `candidate`) + **Nhóm Shared Components** (`App.tsx`, `candidate-360-dialog.tsx`, `user-profile-menu.tsx`, `animated-sidebar.tsx`, `analytics-dashboard.tsx`, `activity-log-archive.tsx`) + Global CSS/A11y/Reduced-Motion. |
| **Tầng 2 — 5-Phase Delivery & OWASP Verification Harness** | `scripts/phase-harness/verify-phase.mjs` | Kiểm định tự động cổng nghiệm thu cho từng Chặng trong lộ trình K17 (`--phase 1` → `--phase 5`): Build, Unit/E2E tests, OWASP P0 static invariants, Prisma PostgreSQL migration lock, Python `cv-service` Pytest, `datasets/`, `benchmarks/`, và Bundle size `< 400 KB`. |
| **Master & Page Tokens** | `design-system/internal-enterprise-ats/MASTER.md`, `pages/*.md` | Bộ quy chuẩn `ui-ux-pro-max` Executive Zero-Purple (spacing 4/8px, typography, spring motion). |
| **Acceptance Specs** | `specs/006-ui-craft-acceptance/<role>-acceptance.md`<br/>`specs/007-cv-intelligence-and-benchmarks/spec.md` | Bộ tiêu chí nghiệm thu bắt buộc cho đủ 5 vai trò (`AC-ADM`, `AC-HR`, `AC-HM`, `AC-INT`, `AC-CAND`) và 10 tiêu chí dịch vụ CV (`AC-CV-01..10`). |

### Lệnh chạy nhanh
```powershell
# Tầng 1: Kiểm tra UI Craft theo vai trò / shared / toàn bộ
npm run harness:admin
npm run harness:hr
npm run harness:hm
npm run harness:interviewer
npm run harness:candidate
npm run harness:shared
npm run harness:full             # Quét 5 Role Portals + Toàn bộ Shared Components

# Tầng 2: Kiểm định Cổng Chặng (Chặng 1 -> Chặng 5)
npm run verify:phase1            # Nền tảng sạch + OWASP P0 + Mini-Prototype cv-service (20/12)
npm run verify:phase2            # Full cv-service Hybrid + Bộ 50 CV / 12 JD + Benchmark sơ bộ (31/12)
npm run verify:phase3            # Cổng G2 (11-15/01): Modular Backend + Swagger + E2E PostgreSQL
npm run verify:phase4            # Khóa MVP (31/01): Full-Stack FE + Bundle < 400KB + Harness 0 lỗi
npm run verify:phase5            # Cổng G3 QC (22/02): Full Benchmarks + Playwright + Docker + Bảo vệ
```

---

## 2. Failure-to-Gate Ledger (Sổ Ghi Lỗi Kiểm Toán $\to$ Cổng Khóa Vĩnh Viễn)

| ID Gate | Lỗi thực tế từng phát hiện | Quy tắc tự động ngăn tái diễn |
| :--- | :--- | :--- |
| `zero-harsh-black` | Nền đen gắt `bg-slate-900`/`bg-slate-950`/`bg-black` | Cấm hoàn toàn các class đen gắt trong Portal & Shared UI. |
| `unslop-no-purple-slop` | Sắc tím `violet-*`/`purple-*` kiểu AI slop & mâu thuẫn tài liệu | Cấm `violet-*`/`purple-*` trên 5 Role & Shared; thống nhất bảng màu Executive trong `AGENTS.md`, `MASTER.md`, `specs/005`. |
| `unslop-no-sparkles` | Dùng `<Sparkles />` trang trí thiếu ngữ nghĩa | Cấm `<Sparkles>` trong UI; dùng icon nghiệp vụ `lucide-react`. |
| `unslop-no-emoji-icons` | Dùng emoji (`⏳`, `✓`, `🔒`, `🔓`, `📄`, `⚠️`) làm badge | Cấm toàn bộ Emoji (kể cả `\u23F0-\u23FF`, `\u2600-\u27BF`); dùng SVG Lucide. |
| `unslop-no-blur-blobs` | Dùng đốm nền mờ `blur-2xl`/`blur-3xl` | Cấm `blur-2xl`/`blur-3xl`; dùng `<RoleHeroBanner>` lưới kiến trúc. |
| `unslop-no-stale-db-or-jargon` | `user-profile-menu.tsx` còn ghi `SQL Server 1433 / SSMS`; `candidate-portal.tsx` ghi `Magic Link` | Cấm `SQL Server 1433`, `SSMS`, `ATS_Enterprise_DB`, `Magic Link`, `S1.x–S5.x`, `HTTP 40x` trên cả Portals & Shared files. |
| `no-raw-select` & `no-handrolled-modal` | Dùng `<select>` thô và tự chế 3 modal `fixed inset-0` trong `user-profile-menu.tsx`, `candidate-360-dialog.tsx` | Bắt buộc dùng `<ModernSelect>` và `<AnimatedSpringDialog>`. |
| `no-duplicate-jsx-attr` *(Mới)* | Lỗi lặp `aria-label` ở `job-setup-view.tsx:699-700` làm gãy `tsc -b` | Quét phát hiện trùng thuộc tính ngay trên cùng thẻ mở JSX trước khi build. |
| `no-swallowed-api-error` *(Mới)* | `hiring-manager-portal.tsx:653` gọi API bị 403 rồi `.catch(() => {})` nuốt lỗi im lặng | Cấm `.catch(() => {})` hoặc `.catch(() => undefined)` trên mọi lệnh gọi `atsApi.*`. |
| `a11y-focus-ring` & `a11y-button-pointer` | Input `outline-none` thiếu `focus:ring-*`; nút thiếu `type=` hoặc `cursor-pointer` | Bắt buộc focus ring rõ ràng và `type=` + `cursor-pointer` trên mọi `<button>`. |
| `taste-tabular-nums` & `taste-table-hygiene` | KPI số nhảy giật ngang; bảng thiếu `overflow-x-auto` / `TablePagination` | Bắt buộc `tabular-nums` (hoặc `<AnimatedNumber>`) và `overflow-x-auto` + `<TablePagination>`. |
| `global-css-a11y-and-motion` | Thiếu `prefers-reduced-motion`, `:focus-visible`, `scroll-padding-top` | Xác minh trên `index.css` và các primitive `animate-ui`. |
| `phase1-owasp-p0-gates` *(Mới)* | `/auth/register` tự chọn `ADMIN`; `express.static('/uploads')` lộ CV; migration bị khóa `sqlite`; thiếu `scope-guard.ts` / `file-validator.ts` | Kiểm tra tĩnh tự động trong `verify-phase.mjs --phase 1` chặn tuyệt đối các lỗi P0 này quay lại. |
| `phase4-fullstack-bundle-gate` *(Mới)* | Bundle Frontend 1 chunk `1.71 MB`; dùng `fetchBackendStoreSnapshot` bắn ~90 API; dead deps `react-router-dom` & `@tanstack/react-query` | `verify-phase.mjs --phase 4` kiểm tra initial JS chunk `< 400 KB`, dùng thật Router & TanStack Query, 0 `fetchBackendStoreSnapshot`, và `harness:full` 0 vi phạm. |

---

## 3. Bản Đồ Nghiệm Thu Theo 5 Vai Trò & 5 Chặng

| Vai trò / Phạm vi | File Acceptance Spec | Mốc đạt 0 violations |
| :--- | :--- | :--- |
| **Role 1 — `ADMIN`** | `specs/006-ui-craft-acceptance/admin-acceptance.md` | Đã PASS UI Craft · Hoàn thiện API thật Chặng 3–4 |
| **Role 2 — `HR`** | `specs/006-ui-craft-acceptance/hr-acceptance.md` | Đã PASS UI Craft · Bổ sung Match/Talent Pool/Email Preview Chặng 2–4 |
| **Role 3 — `HIRING_MANAGER`** | `specs/006-ui-craft-acceptance/hm-acceptance.md` | Đã PASS UI Craft · Bỏ `.catch(() => {})` & nối API Offer Chặng 3–4 |
| **Role 4 — `INTERVIEWER`** | `specs/006-ui-craft-acceptance/interviewer-acceptance.md` | Hoàn thiện UI Craft + Full-Stack Chặng 4 (`16–31/01/2027`) |
| **Role 5 — `CANDIDATE`** | `specs/006-ui-craft-acceptance/candidate-acceptance.md` | Hoàn thiện UI Craft + Public `/careers`, `/track/:token` Chặng 4 (`16–31/01/2027`) |
| **Shared Components (`App`, Modals, Profile, Sidebar, Analytics, Logs)** | Kiểm tra qua `npm run harness:shared` / `npm run harness:full` | Hoàn thiện 0 violations cùng Chặng 4 (`16–31/01/2027`) |
| **CV Intelligence & Benchmarks (`cv-service`, `datasets`, `benchmarks`)** | `specs/007-cv-intelligence-and-benchmarks/spec.md` | Prototype Chặng 1 (`20/12`) · Full 50 CV Chặng 2 (`31/12`) · Full Benchmark Chặng 5 (`22/02`) |
