# Hướng Dẫn Chuyển Sang Máy Mới & Chạy Ngay Lập Tức (New Machine Handoff)

> Tài liệu này giúp bạn tải kho mã nguồn về **máy mới**, chạy lên hệ thống hoàn chỉnh trong ~3 phút và **tiếp tục ngay Chặng 1** của lộ trình **Hướng C+ (Đề tài #364)** mà không mất bất kỳ ngữ cảnh nào.

---

## 1. Phần Mềm Cần Cài Trên Máy Mới

1. **Git** (`git --version`)
2. **Node.js 20+ / 22+ / 24+** (`node -v`, `npm -v`)
3. **Docker Desktop** (để chạy PostgreSQL 16 cổng `5433` và Mailpit cổng `1025`/`8025`)
4. **Python 3.10 hoặc 3.11** (cho `cv-service/` ở Chặng 1–2; trên Windows cài bản 3.10/3.11 có `py` launcher)

---

## 2. Các Bước Tải Về & Chạy Lên Trong 3 Phút (Windows PowerShell)

```powershell
# 1. Clone repo về máy mới
git clone https://github.com/linggdev/DoAn.git
cd DoAn

# 2. Cài đặt dependencies (Backend + Frontend), tự tạo backend/.env và generate Prisma Client
npm run setup

# 3. Bật Docker Desktop, sau đó khởi động PostgreSQL 16 + Mailpit
docker compose up -d

# 4. Tạo bảng PostgreSQL (migration chuẩn PostgreSQL 16) & nạp dữ liệu mẫu
npm --prefix backend run prisma:migrate
npm --prefix backend run seed

# 5. Mở Terminal 1 chạy Backend (http://localhost:3000)
npm run dev:backend

# 6. Mở Terminal 2 chạy Frontend (http://localhost:5173)
npm run dev:frontend
```

- **Truy cập ứng dụng:** `http://localhost:5173`
- **Hộp thư Mailpit (xem email mời phỏng vấn `.ics`):** `http://localhost:8025`
- **Tài khoản mẫu (mật khẩu chung `Password@123`):**
  - `ADMIN`: `admin@ats.local`
  - `HR`: `hr@ats.local`
  - `HIRING_MANAGER`: `hm.eng@ats.local`
  - `INTERVIEWER`: `int1@ats.local`, `int2@ats.local`
  - `CANDIDATE`: `tuan.nguyen@dev.vn`

---

## 3. Kiểm Tra Nhanh Mọi Thứ Đều Sạch Trên Máy Mới

```powershell
npm --prefix frontend run build
npm --prefix backend run build
npm --prefix backend test
npm run harness:admin
npm run harness:hr
node scripts/phase-harness/verify-phase.mjs --phase 1 --static-only
```

---

## 4. Câu Lệnh Tiếp Tục Ngay Trên Máy Mới Với AI Antigravity

Khi mở thư mục `DoAn` bằng Antigravity trên máy mới, chỉ cần gửi đúng 1 câu sau (toàn bộ Specs, Bản Thiết Kế, Lộ trình 5 Chặng, Kế hoạch chi tiết Chặng 1, Đề cương và Cẩm nang #364 đã nằm sẵn trong repo):

```text
Đọc AGENTS.md, docs/superpowers/specs/2026-12-13-ats-c-plus-upgrade-design.md, docs/superpowers/plans/2026-12-17-ats-c-plus-master-roadmap.md và docs/superpowers/plans/2026-12-17-phase1-foundation-security-and-cv-prototype.md.
Bắt đầu triển khai Chặng 1 từ Task 1 đến Task 8 theo chế độ Native (TDD, kiểm tra build/test sau mỗi Task và đạt PASS 100% npm run verify:phase1).
```
