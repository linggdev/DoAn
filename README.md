# Hệ Thống Hỗ Trợ Tuyển Dụng & Quản Lý Đánh Giá Ứng Viên
> **Internal Enterprise ATS & Multi-Interviewer Weighted Scorecard Platform**

Hệ thống quản lý quy trình tuyển dụng doanh nghiệp (**Applicant Tracking System — ATS**) kết hợp nền tảng đánh giá ứng viên đa hội đồng theo trọng số (**Weighted Scorecard & Calibration Engine**), xây dựng theo kiến trúc **NestJS 11 Modular Monolith + Prisma ORM + PostgreSQL 16** và **React 19 + TypeScript + Vite**.

---

## 1. Kiến Trúc & Tính Năng Cốt Lõi

### 1.1. Phân Quyền & Cô Lập 5 Cổng Vai Trò (`RBAC`)
Mỗi tài khoản khi đăng nhập qua JWT chỉ truy cập đúng cổng chức năng được cấp quyền:

| Vai trò (`Role`) | Email kiểm thử | Mật khẩu | Không gian làm việc chính |
| :--- | :--- | :--- | :--- |
| **`ADMIN`** | `admin@ats.local` | `Password@123` | Quản trị tài khoản IAM, phân quyền RBAC, phòng ban, giám sát chiến dịch & kho nhật ký kiểm toán |
| **`HIRING_MANAGER`** | `hm.eng@ats.local` | `Password@123` | Đề xuất định biên, duyệt Offer, chủ trì họp hiệu chuẩn điểm phòng ban ($\Delta_i \ge 2.0$), chấm điểm khi tham gia hội đồng |
| **`HR`** | `hr@ats.local` | `Password@123` | Duyệt định biên, thiết lập vị trí & Barem ($\sum w_i = 100\%$), kéo thả Kanban 6 vòng, xếp lịch `.ics`, báo cáo phễu |
| **`INTERVIEWER`** | `int1@ats.local`, `int2@ats.local` | `Password@123` | Xem lịch phỏng vấn, chấm điểm độc lập 2 màn hình (CV PDF song song phiếu chấm), bị khóa chéo đến khi đủ phiếu |
| **`CANDIDATE`** | `tuan.nguyen@dev.vn` | `Password@123` | Khám phá tin tuyển dụng, nộp CV PDF ($\le 5\text{ MB}$) chống trùng lặp, tra cứu tiến độ qua mã `trackingToken` |

### 1.2. Các Ràng Buộc Nghiệp Vụ & Động Cơ Đánh Giá
1. **State Machine Chuyển Vòng Pipeline (`APPLIED → SCREENING → TEST → INTERVIEW → OFFER → HIRED`)**:
   - Vòng `SCREENING` và `TEST` có thể bật/tắt khi vị trí chưa có ứng viên.
   - Chỉ cho phép chuyển tiến tuần tự **đúng 1 bước** sang vòng kế tiếp đang kích hoạt (hoặc chuyển sang `REJECTED` kèm lý do bắt buộc). Cấm nhảy cóc hoặc kéo lùi vòng.
   - Chốt tuyển `OFFER → HIRED` kiểm tra chữ ký duyệt Offer của Trưởng bộ phận và thực hiện tăng nguyên tử `filledCount < headcount`; khi tuyển đủ chỉ tiêu, hệ thống tự động đóng vị trí/định biên (`CLOSED`) và kết thúc các hồ sơ còn lại.
2. **Động Cơ Chấm Điểm Trọng Số & Điểm Liệt (`1.0 – 5.0`, bước nhảy `0.5`)**:
   - Tổng trọng số bộ tiêu chí bắt buộc bằng đúng **$100\%$**, khóa chỉnh sửa ngay khi vị trí đã có ứng viên nộp hồ sơ.
   - Điểm tổng hợp hội đồng: $S = \text{round}\left(\sum \left(\bar{S}_i \times \frac{w_i}{100}\right), 2\right)$, chỉ tính khi **100% thành viên hội đồng** đã nộp phiếu bất biến.
   - **Điểm liệt (`Knock-out`)**: Nếu trung bình 1 tiêu chí Điểm liệt $\bar{S}_i < 2.0$, hệ thống tự động gắn cờ loại (`isDisqualified = true`) và chặn chuyển sang vòng `OFFER`.
3. **Blind Evaluation Lock & Hiệu Chuẩn Độ Lệch ($\Delta_i \ge 2.0$)**:
   - Trước khi hội đồng nộp đủ 100% phiếu: giám khảo chỉ thấy phiếu của mình; HR/Hiring Manager/Admin chỉ thấy tiến độ đã nộp (`X/Y phiếu`), ẩn toàn bộ điểm chi tiết.
   - Khi có tiêu chí chênh lệch $\Delta_i = \max(s_i) - \min(s_i) \ge 2.0$ (hoặc có điểm cá nhân $\le 1.5$ tại tiêu chí Điểm liệt), hệ thống bật cảnh báo lệch điểm và yêu cầu ký **Biên bản Hiệu chuẩn** ($\ge 10$ ký tự) trước khi mở khóa vòng `OFFER`.
4. **Chống Trùng Hồ Sơ & Tra Cứu Bảo Mật**:
   - Chuẩn hóa email (`trim + lowercase`) và số điện thoại (`+84`/`84` $\to$ `0`). Chặn nộp trùng cùng vị trí (`409 Conflict`), gắn cờ nhận diện nếu ứng viên từng nộp ở vị trí khác.
   - Trang tra cứu công khai qua `trackingToken` chỉ trả về nhãn trạng thái thân thiện, không lộ điểm số, nhận xét hội đồng hay lý do từ chối nội bộ.

---

## 2. Cấu Trúc Thư Mục

```text
├── backend/                   # NestJS 11 + TypeScript Modular Monolith + Prisma ORM + 11 Jest Suites
│   ├── prisma/                # schema.prisma (13 bảng PostgreSQL) & seed.ts
│   └── src/modules/           # auth, recruitment, candidate, pipeline, evaluation, analytics
├── frontend/                  # React 19 + TypeScript + Vite + Tailwind CSS + Motion
│   └── src/lib/               # api.ts (Axios Client), backend-sync.ts (PostgreSQL Hydration), store.ts
├── docs/                      # DECISIONS.md, data-model.md, setup_database_ssms.sql (tham khảo T-SQL)
├── specs/                     # 5 bộ đặc tả kỹ thuật (001–005)
└── docker-compose.yml         # PostgreSQL 16 (port 5433) & Mailpit SMTP UI (port 1025 / 8025)
```

---

## 3. Hướng Dẫn Cài Đặt & Khởi Chạy Đầy Đủ (PostgreSQL + Backend + Frontend)

### Bước 1: Khởi chạy Cơ sở dữ liệu PostgreSQL 16 & Mailpit (Docker)
Tại thư mục gốc dự án:
```bash
docker compose up -d
```
- **PostgreSQL 16:** chạy tại `localhost:5433` (`user: ats`, `password: ats_password`, `db: ats`).
- **Mailpit Web UI (xem email mời phỏng vấn `.ics`):** `http://localhost:8025`.

### Bước 2: Khởi tạo Schema, Nạp dữ liệu mẫu & Chạy Backend (`http://localhost:3000`)
Kiểm tra file `backend/.env` có cấu hình chuẩn:
```env
DATABASE_URL="postgresql://ats:ats_password@localhost:5433/ats?schema=public"
JWT_SECRET="change-me-in-production"
JWT_EXPIRES_IN="8h"
PORT=3000
UPLOAD_DIR="./uploads"
SMTP_HOST="localhost"
SMTP_PORT=1025
```

Cài đặt, migrate, seed và khởi chạy Backend:
```bash
cd backend
npm install
npm run prisma:generate
npm run prisma:migrate
npm run seed
npm run start:dev
```

### Bước 3: Khởi chạy Giao diện Frontend (`http://localhost:5173`)
Frontend đã cấu hình Vite Proxy (`/api` và `/uploads` $\to$ `http://localhost:3000`) và tự động đồng bộ dữ liệu thực từ PostgreSQL khi Backend trực tuyến (với fallback `localStorage` nếu chạy offline):
```bash
cd frontend
npm install
npm run dev
```
Truy cập ứng dụng tại **`http://localhost:5173`**.

---

## 4. Kiểm Thử & Kiểm Tra Build

- **Kiểm thử đơn vị Backend (Jest — 11 suites / 63 tests):**
  ```bash
  npm test --prefix backend
  ```
- **Kiểm tra biên dịch TypeScript & Build Production Frontend:**
  ```bash
  npm run build --prefix frontend
  ```

> **Ghi chú:** Thư mục `docs/setup_database_ssms.sql` là kịch bản SQL Server (T-SQL) lưu trữ phục vụ đối chiếu mô hình 13 bảng; môi trường thực thi chính của Backend Prisma sử dụng **PostgreSQL 16**.
