# Plan 005 — Frontend (`Luminous UI/UX Pro Max` + `Animate UI`), Analytics & Full-Stack Integration

## 1. Technical Context
* **Framework & Build:** React 19 + Vite (`frontend/vite.config.mjs` proxy `/api` và `/uploads` → `http://localhost:3000`) + TypeScript (`tsc -b && vite build`).
* **Styling & Design System (`ui-ux-pro-max` V2):**
  * **Tailwind CSS v4** (`@tailwindcss/vite`) cấu hình theo bảng token Luminous trong [`design-system/internal-enterprise-ats/MASTER.md`](../../design-system/internal-enterprise-ats/MASTER.md) & [`AGENTS.md`](../../AGENTS.md).
  * Font `Plus Jakarta Sans` (giao diện) + `JetBrains Mono` (`tabular-nums` cho mọi điểm số, trọng số, độ lệch, ngày công).
  * Icon vector đồng nhất từ `lucide-react`.
* **Component & Animation Layer (`shadcn/ui` + `Animate UI`):**
  1. `AnimatedSidebar`: Thu/mở `256px` $\leftrightarrow$ `68px` (spring `stiffness: 320, damping: 30`), `layoutId="sidebar-active-pill"`, cấu hình menu `ROLE_NAV_CONFIG` riêng cho 5 Role.
  2. `AnimatedSpringDialog` & `GuardAlertDialog`: Modal thao tác cô lập & hộp thoại cảnh báo State Guard / Điểm liệt rung ngang `x: [0, -10, 10, -7, 7, -4, 4, 0]`.
  3. `AnimatedTabs` & `AnimatedAccordion`: Chuyển tab mượt bằng `layoutId`.
  4. `AnimatedScoreTicker`: Số nhảy `useSpring` + thanh tiến trình tự đổi màu (`emerald` $\to$ `amber` $\to$ `red`) khi chạm ngưỡng $\le 1.5$.
  5. `ModernSelect` & `TablePagination`: Dropdown chuẩn thay thế `<select>` thuần và thanh phân trang mặc định `10` dòng/trang (`10 / 20 / 50`).
* **State, Drag-and-Drop, Charts & API:**
  * `@dnd-kit/core` + `@dnd-kit/sortable` cho bảng Kanban kéo-thả.
  * `axios` + `@tanstack/react-query` giao tiếp NestJS Backend API (`/api/*`).
  * `recharts` *(cần cài bổ sung)* cho biểu đồ Conversion Funnel và Time-to-Hire Dashboard.
  * Xem CV PDF trực tiếp qua `<iframe>` / Blob URL từ `/uploads/*.pdf` (hoặc Data URL ở chế độ fallback demo).

## 2. Constitution Check
- [x] I. Backend module `analytics` (`backend/src/modules/analytics/analytics.module.ts`) chỉ đọc dữ liệu tổng hợp; không phá vỡ ranh giới module.
- [x] III. Thuật toán tính Funnel và Time-to-Hire có test tự động kiểm chứng (`S5.10`, `S5.11` trong `analytics.service.spec.ts`).
- [x] V. Frontend không tự ý quyết định luật State Guard — luôn gọi API Backend khi bật chế độ Full-Stack và ánh xạ mã lỗi sang tiếng Việt qua `src/lib/errors.ts`.

## 3. Analytics Backend (`backend/src/modules/analytics/analytics.module.ts`)
| Method | Path | Quyền | Mô tả |
|:--|:--|:--|:--|
| GET | `/api/analytics/funnel?jobId=&departmentId=` | ADMIN, HR, HM(phòng) | Đếm `DISTINCT application_id` từng bước vào mỗi `stage_code` từ `application_logs` (`D17`) |
| GET | `/api/analytics/time-to-hire?jobId=&departmentId=` | ADMIN, HR, HM(phòng) | Trung bình số ngày từ `applications.applied_at` đến `application_logs(HIRED).created_at` + KPI tổng quan |

## 4. Cấu trúc Thư mục Frontend Thực tế & Lớp Tích hợp API
```text
frontend/src/
├── App.tsx                              # Auth Split-Screen, Portal Router theo Role (Strict RBAC), Public Track
├── main.tsx
├── index.css                            # Tailwind v4 + font tokens + Luminous helpers
├── components/
│   ├── animate-ui/                      # Thành phần chuyển động & điều khiển chuẩn hóa:
│   │   ├── animated-sidebar.tsx         # Sidebar 5 Role (`ROLE_NAV_CONFIG`) + Luminous themes
│   │   ├── guard-dialog.tsx             # AnimatedSpringDialog + GuardAlertDialog (shake)
│   │   ├── animated-tabs.tsx            # Tabs layoutId + AnimatedAccordion
│   │   ├── score-ticker.tsx             # AnimatedScoreTicker (useSpring + đổi màu knock-out)
│   │   ├── modern-select.tsx            # Bộ lọc ModernSelect chuẩn thay cho <select>
│   │   └── table-pagination.tsx         # Phân trang mặc định 10/20/50 dòng
│   ├── portals/                         # 5 Portal độc lập + Studio + Job Setup:
│   │   ├── admin-portal.tsx             # ADMIN Command Center
│   │   ├── hiring-manager-portal.tsx    # HIRING_MANAGER Cockpit (+ Barem 100% & Offer Approval)
│   │   ├── hr-portal.tsx                # HR Recruitment Operations Hub
│   │   ├── job-setup-view.tsx           # Thiết lập Job, Vòng & Tiêu chí trọng số 100%
│   │   ├── interviewer-portal.tsx       # INTERVIEWER Portal
│   │   ├── evaluation-studio.tsx        # Split-Screen CV PDF + Scorecard Studio
│   │   └── candidate-portal.tsx         # CANDIDATE Career Explorer & Magic Link Tracker
│   ├── modals/
│   │   ├── candidate-360-dialog.tsx     # Hồ sơ 360° (Xem CV PDF, Thẩm định CV D19, Lịch sử, Điểm)
│   │   └── schedule-interview-dialog.tsx# Modal đặt lịch phỏng vấn (.ics)
│   └── kanban/                          # KanbanBoard, KanbanColumn, CandidateCard (@dnd-kit)
└── lib/
    ├── api.ts                           # (Phase 5) Axios instance + JWT Interceptor + API hooks
    ├── store.ts                         # Types, thuật toán client đồng bộ, & Demo/Fallback state
    ├── errors.ts                        # Ánh xạ toàn bộ mã lỗi Backend -> thông báo tiếng Việt
    └── utils.ts                         # cn(), format helpers
```

## 5. Lộ trình Chuyển đổi từ Prototype LocalStore → Full-Stack Hoàn chỉnh
1. **Giữ tương thích TypeScript (`store.ts` & `errors.ts`):** Mọi interface (`JobData`, `CandidateCardData`, `CvReviewRecord`, `StageDef`, `CriterionDef`) giữ nguyên hợp đồng dữ liệu; bổ sung mapper từ JSON Backend DTO sang UI DTO.
2. **Bật lớp `lib/api.ts` (Axios + JWT):** Tự động gắn `Authorization: Bearer <token>`, xử lý `401 AUTH_UNAUTHORIZED` (đăng xuất an toàn), và đọc `{ statusCode, code, message }` chuẩn `DomainExceptionFilter` để bật `GuardAlertDialog`.
3. **Đồng bộ lần lượt theo luồng:** Auth/IAM (`/api/auth/*`, `/api/users/*`, `/api/departments/*`) $\to$ Recruitment (`/api/requisitions/*`, `/api/jobs/*`) $\to$ Candidate & Pipeline (`/api/public/*`, `/api/jobs/:id/kanban`, `/api/applications/:id/*`, `/api/interviews/*`) $\to$ Evaluation & Analytics (`/api/interviews/:id/evaluations`, `/api/analytics/*`).
