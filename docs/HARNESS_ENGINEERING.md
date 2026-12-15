# Harness Engineering — Giao Thức Chuẩn Hóa UI/UX & Chất Lượng Dự Án

> **Nguyên lý cốt lõi:** `Agent = Model + Harness`  
> Mỗi khi phát hiện một lỗi giao diện, UX, khả năng tiếp cận (a11y), dữ liệu lỗi thời hoặc "AI slop" trong bất kỳ lần kiểm tra nào, thay vì chỉ sửa tay một chỗ, chúng ta **mã hóa ngay thành một quy tắc tự động** trong Harness (`scripts/ui-harness/`) để ngăn lỗi đó lặp lại trên toàn bộ 5 vai trò.

---

## 1. Cấu Trúc Hệ Thống Harness

| Thành phần | Đường dẫn | Vai trò |
| :--- | :--- | :--- |
| **Rule Engine** | `scripts/ui-harness/rules.mjs` | Tập hợp các quy tắc kiểm tra tĩnh (Static Gates) cho Taste, Unslop, Hallmark, A11y, Motion và quy chuẩn `AGENTS.md`. |
| **CLI Runner** | `scripts/ui-harness/check.mjs` | Chạy kiểm tra theo từng vai trò (`--role admin`, `--role hr`, ...) hoặc toàn dự án (`--all`). Trả exit code `1` nếu có lỗi. |
| **Master & Page Tokens** | `design-system/internal-enterprise-ats/MASTER.md`, `pages/*.md` | Bộ quy chuẩn `ui-ux-pro-max` cho màu sắc, spacing 4px/8px, typography và motion. |
| **Acceptance Specs** | `specs/006-ui-craft-acceptance/<role>-acceptance.md` | Bộ tiêu chí nghiệm thu bắt buộc cho từng vai trò trước khi chuyển sang vai trò kế tiếp. |

### Lệnh chạy nhanh
```bash
npm run harness:admin      # Kiểm tra riêng Role ADMIN
npm run harness:ui -- --role hr
npm run harness:ui -- --all
```

---

## 2. Failure-to-Gate Ledger (Sổ Ghi Lỗi -> Khóa Cổng Tự Động)

Mỗi dòng dưới đây là một lỗi thực tế đã phát hiện trong quá trình rà soát Role `ADMIN` và được chuyển hóa thành Gate vĩnh viễn:

| ID Gate | Lỗi thực tế phát hiện | Quy tắc tự động ngăn tái diễn |
| :--- | :--- | :--- |
| `unslop-no-sparkles` | Dùng `<Sparkles />` trang trí thiếu ngữ nghĩa trong tiêu đề/modal | Cấm `<Sparkles>` trong Portal; bắt buộc dùng icon nghiệp vụ (`Award`, `ShieldCheck`). |
| `unslop-no-emoji-icons` | Dùng emoji/ký tự (`⏳`, `✓`, `🔒`, `🔓`) làm trạng thái trong UI | Cấm toàn bộ Emoji (gồm dải `\u23F0-\u23FF` như `⏳`/`⏰`); thay bằng icon `lucide-react`. |
| `unslop-no-blur-blobs` | Dùng đốm nền mờ `blur-2xl`/`blur-3xl` kiểu mẫu AI sinh sẵn | Cấm `blur-2xl`/`blur-3xl` trong Portal; dùng `RoleHeroBanner` lưới kiến trúc. |
| `unslop-no-stale-db-or-jargon` | Hiển thị `SQL Server 1433 / SSMS` trong khi Backend dùng PostgreSQL 16 (Prisma) + Vite Proxy | Cấm chuỗi `SQL Server 1433`, `SSMS Sẵn Sàng`, `Tra Cứu SSMS`, `S1.x–S5.x`, `HTTP 40x` trong UI hiển thị. |
| `a11y-focus-ring` | Ô nhập liệu dùng `outline-none` mà không có `focus:ring-*` | Bắt buộc mọi `outline-none` phải đi kèm `focus:ring-*` hoặc `focus-visible:ring-*`. |
| `a11y-button-pointer` | Một số nút thiếu `cursor-pointer` hoặc thiếu thuộc tính `type=` | Mọi thẻ `<button>` bắt buộc khai báo `type="button"|"submit"` và `cursor-pointer`. |
| `taste-tabular-nums` | Con số KPI lớn `font-mono text-2xl/3xl` thiếu `tabular-nums` gây giật layout khi cập nhật | Bắt buộc dùng `<AnimatedNumber>` hoặc gắn `tabular-nums` cho mọi số liệu lớn. |
| `global-css-a11y-and-motion` | Chưa có `@media (prefers-reduced-motion: reduce)`, `:focus-visible`, `scroll-padding-top` | Bắt buộc `index.css` và các primitive `animate-ui` hỗ trợ `useReducedMotion()`. |
| `unslop-no-purple-slop` | Giao diện dùng gradient/badge tím (`violet-*` / `purple-*`) gây cảm giác AI slop | Cấm mọi class `violet-*` và `purple-*` trong Portal; dùng bảng màu Steel-Slate-Sky / Teal / Cyan doanh nghiệp. |
| `role-acceptance-spec` | Phát hiện file `hr-acceptance.md` tồn tại nhưng 0 byte (placeholder rỗng) | Bắt buộc file spec tồn tại, dài tối thiểu `300` ký tự và chứa các mã tiêu chí chuẩn `AC-<ROLE>-XX`. |
| `role-hallmark-gradient` | Hero của Admin trước đây dùng nền trắng nhạt mờ hoặc sắc tím | Xác minh Hero Admin chuẩn Steel-Slate-Sky (`from-slate-700 via-slate-800 to-sky-800`) và Luminous Gradient theo từng Role. |

---

## 3. Lộ Trình Nghiệm Thu Tuần Tự 5 Role

1. **Role 1 — `ADMIN` (`admin-portal.tsx`, `admin-detail-views.tsx`)** -> `specs/006-ui-craft-acceptance/admin-acceptance.md` *(Đã duyệt)*
2. **Role 2 — `HR` (`hr-portal.tsx`, `job-setup-view.tsx`)** -> `specs/006-ui-craft-acceptance/hr-acceptance.md` *(Đã duyệt)*
3. **Role 3 — `HIRING_MANAGER` (`hiring-manager-portal.tsx`)** -> `specs/006-ui-craft-acceptance/hm-acceptance.md` *(Đã triển khai — chờ bạn nghiệm thu)*
4. **Role 4 — `INTERVIEWER` (`interviewer-portal.tsx`, `evaluation-studio.tsx`)**
5. **Role 5 — `CANDIDATE` (`candidate-portal.tsx`)**
