# Tasks 005 — Multi-Portal Luminous UI, Tra cứu Công khai, Analytics & Full-Stack Integration (V2.1)

## Phase 1 — Backend Analytics Module
- [x] T035 [Test] `analytics.service.spec.ts` kiểm tra S5.10 (Funnel tính từ `DISTINCT application_id` trong `application_logs`) và S5.11 (Average Time-to-Hire) — **PASS**
- [x] T036 Xây dựng `AnalyticsModule` (`GET /api/analytics/funnel`, `GET /api/analytics/time-to-hire`)

## Phase 2 — Khởi tạo Frontend, Design Tokens (`ui-ux-pro-max`) & Bộ Component `Animate UI`
- [x] T037 Khởi tạo Vite + React 19 + TypeScript + Tailwind CSS v4 + `lucide-react` + `motion` + `@dnd-kit/core` + Radix UI primitives; cấu hình font `Plus Jakarta Sans` & `JetBrains Mono` (`tabular-nums`) và `vite.config.mjs` proxy `/api` & `/uploads`
- [x] T038 Xây dựng bộ component dùng chung trong `src/components/animate-ui/`:
  - `animated-sidebar.tsx` (Sidebar thu/mở spring + `layoutId` + `ROLE_NAV_CONFIG` 5 Role & Luminous themes)
  - `guard-dialog.tsx` (`AnimatedSpringDialog` + `GuardAlertDialog` rung ngang khi vi phạm State Guard / Điểm liệt)
  - `animated-tabs.tsx` (`AnimatedTabs` & `AnimatedAccordion`)
  - `score-ticker.tsx` (`AnimatedScoreTicker` dùng `useSpring` + thanh tiến trình đổi màu Xanh/Vàng/Đỏ)
  - `modern-select.tsx` (`ModernSelect`) & `table-pagination.tsx` (`TablePagination` mặc định 10 dòng/trang)
- [x] T039 Xây dựng Màn hình **Split-Screen Login & Register** (`/login`, `/register` chọn vai trò, validation, bảng tra cứu tài khoản mẫu `@ats.local` + `tuan.nguyen@dev.vn`, giữ Strict RBAC `S1.5` / `S5.2`: **tuyệt đối không có Topbar Role Switcher**, chỉ có Profile Badge & Đăng xuất)

## Phase 3 — 5 Giao diện Portal theo Role (UI Prototype trên `store.ts`)
- [x] T040 **Portal 1 — `ADMIN` (`admin-portal.tsx`)**: KPI toàn cục, IAM Users, Phòng ban, Giám sát chiến dịch & Nhật ký Audit Log (100% chuẩn Luminous, `ModernSelect`, `TablePagination` 10, `AnimatedSpringDialog`)
- [x] T041 **Portal 2 — `HIRING_MANAGER` (`hiring-manager-portal.tsx`)**: Hàng đợi Duyệt Offer (`D11`), Đề xuất Định biên kèm thiết kế Barem 100% (`D04`), Pipeline phòng ban & Ký biên bản Calibration (`D05`)
- [x] T042 **Portal 3 — `HR` (`hr-portal.tsx`, `job-setup-view.tsx`)**: Bản nền tảng Kanban `@dnd-kit`, Thiết lập Job & Barem 100%, Đặt lịch `.ics`, Hồ sơ 360° & Thẩm định CV (`D19`) *(cần tinh chỉnh đồng bộ chuẩn Admin ở T049)*
- [x] T043 **Portal 4 — `INTERVIEWER` (`interviewer-portal.tsx`, `evaluation-studio.tsx`)**: Lịch phỏng vấn cá nhân + Split-Screen Blind Evaluation (`D10`), bước `0.5`, cảnh báo điểm liệt $\le 1.5$ & phiếu bất biến (`D06`)
- [x] T044 **Portal 5 — `CANDIDATE` (`candidate-portal.tsx`)**: Khám phá việc làm đang mở, Nộp CV PDF chống trùng (`D09`), Theo dõi tiến trình 4 bước & Tra cứu `tracking_token` (`D15`)
- [x] T045 **Analytics View sơ bộ**: Hiển thị chỉ số Funnel & Time-to-Hire tính trên `store.ts` *(cần nâng cấp biểu đồ `recharts` & nối Backend ở T050, T052)*

## Phase 4 — Hoàn thiện 100% Chuẩn UI Pro Max & Đồng bộ Hợp đồng (Trước khi nối API)
- [x] T046 Đồng bộ bảng mã lỗi Backend vào `frontend/src/lib/errors.ts` (`AUTH_*`, `RBAC_*`, `USER_*`, `DEPT_INVALID`, `TRACK_NOT_FOUND`, `APPLY_INVALID_INPUT`, `CALIB_NOT_REQUIRED`, `APP_NOT_FOUND`, `JOB_NOT_FOUND`); *(phần cập nhật thêm `AGENTS.md` giữ theo quy ước file rule)*
- [x] T047 Rà soát `frontend/src/**` loại bỏ hoàn toàn các class màu tối bị cấm (`bg-slate-900`, `bg-slate-950`, `bg-black`) theo Zero Harsh Black Policy (S5.1 & FR-501) — **0 vi phạm**
- [x] T048 Cài đặt `recharts` và nâng cấp màn hình **Analytics Dashboard (`analytics-dashboard.tsx`, `S5.10`, `S5.11`)** với biểu đồ Conversion Funnel, tính động Average Time-to-Hire và bộ lọc Job / Toàn hệ thống
- [x] T049 Hoàn thiện **HR Portal (`hr-portal.tsx`, `S5.12`)** đạt 100% chuẩn Admin: Luminous Hero Banner (`from-blue-600 via-indigo-600 to-cyan-600`), Kanban Amber Search + `ModernSelect` + `RotateCcw`, Calibration Table Search Amber + `ModernSelect` + `TablePagination` (10 dòng/trang)

## Phase 5 — Kết nối Full-Stack NestJS API & Nghiệm thu Toàn hệ thống (Web Hoàn chỉnh)
- [x] T050 Hoàn thiện các API bổ trợ ở Backend: `001` (`T009b`: `PATCH /api/users/:id/role`, `PATCH /api/departments/:id`, seed `CANDIDATE`) & `003` (`T026b–c`: `PATCH /api/applications/:id/cv-review` + Jest test `S3.23–S3.25`) — **PASS**
- [x] T051 Xây dựng tầng HTTP Client (`frontend/src/lib/api.ts`) dùng `axios` + JWT Bearer interceptor + `extractApiError` map lỗi Backend sang `src/lib/errors.ts` + tích hợp Hybrid Auth (`login`/`register`/`reviewCv` + status pill) trong `App.tsx` & `QueryClientProvider` trong `main.tsx`
- [ ] T052 Chuyển toàn bộ dữ liệu đọc/ghi Kanban, Job Setup, Scorecard, Offer Approval & `/track/:token` từ `store.ts` (`localStorage`) sang gọi đồng bộ API Backend thật qua `@tanstack/react-query`
- [x] T053 Kiểm thử tự động: `npm test --prefix backend` (11 suites / 63 tests PASS) & `npm run build --prefix frontend` (`tsc -b && vite build` 0 lỗi TypeScript)
- [ ] T054 Khởi chạy `docker-compose up -d` (PostgreSQL 16 + Mailpit), chạy `npx prisma migrate deploy && npx prisma db seed` tại `backend/`, kiểm thử E2E luồng khép kín 5 Roles trên trình duyệt (`ADMIN → HM → HR → CANDIDATE → HR/INTERVIEWER → HM → HR HIRED`)
