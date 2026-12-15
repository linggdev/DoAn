# Plan 001 — Auth, Registration & 5-Role RBAC

## Technical Context
NestJS 11 · Prisma 6 · PostgreSQL 16 · `@nestjs/jwt` + `passport-jwt` · `bcryptjs` (cost 10).

## Constitution Check
- [x] I. Module `auth` tự chứa; export `AuthService`.
- [x] IV. Mọi API nội bộ yêu cầu JWT (trừ `@Public()` cho `/api/auth/login`, `/api/auth/register`, `/api/public/*`); không bao giờ trả `passwordHash`.

## Cấu trúc & Hợp đồng API
> Thực tế triển khai gộp Controller + Service + JWT Strategy trong `backend/src/modules/auth/auth.module.ts` và Guards dùng chung tại `backend/src/shared/auth/auth-guards.ts`.
> **CSDL:** Prisma 6 + PostgreSQL 16 là nguồn sự thật chính (`backend/prisma/schema.prisma`). Kịch bản DDL tương đương cho SQL Server (nếu triển khai SSMS) nằm tại `docs/setup_database_ssms.sql`.

| Method | Path | Quyền | Body / Ghi chú |
|:--|:--|:--|:--|
| POST | `/api/auth/register` | Public | `{fullName, email, phone?, password, role?, departmentId?}` → `{accessToken, user}` |
| POST | `/api/auth/login` | Public | `{email, password}` → `{accessToken, user}` |
| GET | `/api/auth/me` | đã đăng nhập | thông tin user hiện tại |
| GET | `/api/departments` | Public / đã đăng nhập | dùng cho cả form đăng ký chọn phòng ban |
| POST | `/api/departments` | ADMIN | `{name, managerId?}` |
| PATCH | `/api/departments/:id` | ADMIN | *(Cần bổ sung Backend)* đổi tên hoặc gán `managerId` |
| GET | `/api/users?role=` | ADMIN, HR, HIRING_MANAGER | danh sách tài khoản |
| POST | `/api/users` | ADMIN | tạo tài khoản nội bộ |
| PATCH | `/api/users/:id/status` | ADMIN | `{status: 'ACTIVE' \| 'INACTIVE'}` |
| PATCH | `/api/users/:id/role` | ADMIN | *(Cần bổ sung Backend — S1.6)* `{role, departmentId?}` |

## Mã lỗi
`AUTH_INVALID_CREDENTIALS` (401) · `AUTH_UNAUTHORIZED` (401) · `RBAC_FORBIDDEN` / `RBAC_SCOPE_DENIED` (403) · `USER_EMAIL_TAKEN` (409) · `USER_INVALID` (400) · `DEPT_INVALID` (400)
