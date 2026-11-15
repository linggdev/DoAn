# Chuẩn Phối Hợp Song Song 2 AI Antigravity (Dual-Lab Synchronization Playbook)

Tài liệu này là hướng dẫn thực chiến giúp bạn điều phối **2 phiên bản AI Antigravity trên 2 máy/lab (Lab 1 & Lab 2)** cùng viết code cho dự án **Internal Enterprise ATS** mà không bao giờ bị lệch chuẩn giao diện, sai công thức nghiệp vụ hay xung đột Git (Merge Conflict).

---

## 1. Cơ Chế Tự Động Đọc Chuẩn Của Antigravity

Dự án đã được trang bị file **`AGENTS.md`** ngay tại thư mục gốc (`d:\LapTrinh\DoAn\AGENTS.md`).
- Theo cơ chế **Workspace Rules Discovery** của Antigravity, mỗi khi bạn mở dự án ở **Lab 1** hoặc **Lab 2**, cả 2 con AI đều **tự động nạp `AGENTS.md` vào bộ nhớ hệ thống (System Context)** trước khi trả lời bạn.
- Nhờ đó, cả 2 AI đều nắm chung một bộ luật về:
  1. **UI/UX Pro Max Standard** (Cấm màu đen gắt, bắt buộc dùng Modal riêng `AnimatedSpringDialog`, thanh tìm kiếm có nút `"Tìm kiếm"` màu Vàng Hổ Phách, lọc bằng `ModernSelect`, phân trang mặc định 10 dòng `TablePagination`).
  2. **18 Quyết định Kiến trúc (`D01–D18`)** và toàn bộ công thức chấm điểm, State Machine 6 bước, Blind Lock.
  3. **Danh mục Mã lỗi chuẩn (`GUARD_*`, `ERR_*`, `AUTH_*`, `RBAC_*`)**.

---

## 2. Sơ Đồ Phân Công 2 AI Không Đụng Độ (Zero-Conflict Partitioning)

Để 2 con AI làm việc song song hiệu quả nhất, bạn hãy chia việc theo **1 trong 2 mô hình** dưới đây:

### Mô hình A: Chia theo Tầng Kỹ Thuật (Lab 1 làm Backend/DB — Lab 2 làm Frontend/UI)
| Máy / AI | Phạm vi phụ trách độc quyền | File được phép sửa | File tuyệt đối KHÔNG sửa |
| :--- | :--- | :--- | :--- |
| **AI Lab 1 (Backend & Database)** | REST API, Prisma Schema, SQL Server / PostgreSQL, Unit Tests (`*.spec.ts`), Guards & Scoring Engine | `backend/**`, `docs/setup_database_ssms.sql`, `specs/**` | Toàn bộ thư mục `frontend/**` |
| **AI Lab 2 (Frontend & Portals)** | Giao diện 5 Role Portals, Dashboard Analytics, Hiệu ứng Animate UI, Modals | `frontend/**`, `design-system/**` | Toàn bộ thư mục `backend/**` |

### Mô hình B: Chia theo Phân Hệ Giao Diện / Module (Khi cả 2 AI cùng làm Frontend hoặc cùng làm Backend)
| Máy / AI | Khi cùng làm Frontend Portals | Khi cùng làm Backend Modules |
| :--- | :--- | :--- |
| **AI Lab 1** | Phụ trách `admin-portal.tsx`, `hr-portal.tsx`, `job-setup-view.tsx` | Phụ trách `auth`, `recruitment`, `candidate` |
| **AI Lab 2** | Phụ trách `hiring-manager-portal.tsx`, `interviewer-portal.tsx`, `evaluation-studio.tsx`, `candidate-portal.tsx` | Phụ trách `pipeline`, `evaluation`, `analytics` |

> ⚠️ **Quy tắc Vàng cho File Dùng Chung (`frontend/src/lib/store.ts`, `frontend/src/App.tsx`, `frontend/src/lib/errors.ts`):**
> - Tại một thời điểm, chỉ giao cho **1 AI** sửa file dùng chung, sau đó `git push` lên trước.
> - Nếu bắt buộc phải thêm hàm/biến vào `store.ts`, chỉ được **thêm vào cuối interface/object (Append-only)**, không được đổi tên hay xóa các trường đang có.

---

## 3. Hợp Đồng Component Chuẩn Cho Frontend (Component Contracts)

Khi bất kỳ AI nào viết hoặc cập nhật giao diện trong `frontend/src/components/portals/*.tsx`, bắt buộc import và sử dụng đúng chữ ký của 3 Component cốt lõi sau:

### 3.1. Khung Thao Tác Modal Độc Lập (`AnimatedSpringDialog`)
- **Import:**
  ```tsx
  import { AnimatedSpringDialog } from '@/components/animate-ui/guard-dialog';
  ```
- **Cách dùng chuẩn (khớp đúng interface `AnimatedModalProps`):**
  ```tsx
  <AnimatedSpringDialog
    open={Boolean(activeModalItem)}
    onOpenChange={(open) => !open && setActiveModalItem(null)}
    title="Tiêu đề khung thao tác"
    subtitle="Mô tả ngắn gọn quy tắc nghiệp vụ (VD: Quy tắc D05 / D11)"
    maxWidthClass="max-w-2xl" // Tùy chọn: max-w-md | max-w-lg (mặc định) | max-w-2xl | max-w-4xl
    icon={<ShieldCheck className="h-5 w-5" />}
    iconClassName="bg-amber-100 text-amber-600"
  >
    <div className="space-y-4 text-xs">
      {/* Nội dung form thao tác bên trong Modal */}
      <div className="flex items-center justify-end gap-2 border-t border-slate-100 pt-4">
        <button
          type="button"
          onClick={() => setActiveModalItem(null)}
          className="cursor-pointer rounded-xl border border-slate-200 px-4 py-2 font-semibold text-slate-700 hover:bg-slate-50"
        >
          Hủy bỏ
        </button>
        <button
          type="button"
          onClick={handleConfirm}
          className="cursor-pointer rounded-xl bg-indigo-600 px-4 py-2 font-bold text-white shadow-sm hover:bg-indigo-500"
        >
          Xác nhận thực hiện
        </button>
      </div>
    </div>
  </AnimatedSpringDialog>
  ```

### 3.2. Bộ Lọc Dropdown Chuẩn (`ModernSelect`)
- **Import:**
  ```tsx
  import { ModernSelect } from '@/components/animate-ui/modern-select';
  ```
- **Cách dùng chuẩn:**
  ```tsx
  <ModernSelect<'ALL' | 'OPEN' | 'CLOSED'>
    value={selectedFilter}
    onChange={(val) => {
      setSelectedFilter(val);
      setCurrentPage(1); // Bắt buộc reset về trang 1 khi đổi lọc
    }}
    options={[
      { value: 'ALL', label: 'Tất cả trạng thái' },
      { value: 'OPEN', label: 'Đang mở tuyển' },
      { value: 'CLOSED', label: 'Đã đóng' },
    ]}
    placeholder="Chọn trạng thái"
    icon={Filter}
    triggerClassName="rounded-2xl"
  />
  ```

### 3.3. Phân Trang Mặc Định 10 Dòng (`TablePagination`)
- **Import:**
  ```tsx
  import { TablePagination } from '@/components/animate-ui/table-pagination';
  ```
- **Cách dùng chuẩn:**
  ```tsx
  <TablePagination
    totalItems={filteredData.length}
    currentPage={currentPage}
    pageSize={pageSize} // Mặc định khởi tạo useState(10)
    onPageChange={setCurrentPage}
    onPageSizeChange={(size) => {
      setPageSize(size);
      setCurrentPage(1);
    }}
    itemName="bản ghi"
  />
  ```

### 3.4. Thanh Tìm Kiếm Có Nút `"Tìm kiếm"` Riêng Biệt
```tsx
<div className="flex items-center gap-2 flex-1 min-w-[280px]">
  <div className="relative flex-1">
    <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
    <input
      type="text"
      value={searchInput}
      onChange={(e) => setSearchInput(e.target.value)}
      onKeyDown={(e) => {
        if (e.key === 'Enter') {
          setAppliedSearch(searchInput.trim());
          setCurrentPage(1);
        }
      }}
      placeholder="Nhập từ khóa tìm kiếm..."
      className="w-full pl-10 pr-9 py-2 bg-slate-50/80 border border-slate-200/90 rounded-2xl text-xs font-medium text-slate-800 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-400 transition-all"
    />
    {searchInput && (
      <button
        type="button"
        onClick={() => {
          setSearchInput('');
          setAppliedSearch('');
          setCurrentPage(1);
        }}
        className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 rounded-full text-slate-400 hover:text-slate-600 hover:bg-slate-200/60"
      >
        <X className="w-3.5 h-3.5" />
      </button>
    )}
  </div>
  <button
    type="button"
    onClick={() => {
      setAppliedSearch(searchInput.trim());
      setCurrentPage(1);
    }}
    className="px-4 py-2 rounded-2xl bg-amber-500 hover:bg-amber-400 text-slate-950 text-xs font-extrabold shadow-sm shadow-amber-500/20 flex items-center gap-1.5 shrink-0 transition-all cursor-pointer"
  >
    <Search className="w-3.5 h-3.5 stroke-[2.5]" />
    Tìm kiếm
  </button>
</div>
```

---

## 4. Mẫu Câu Lệnh (Prompt Templates) Copy-Paste Cho 2 Máy Lab

Khi bạn bắt đầu ca làm việc trên **Lab 1** và **Lab 2**, hãy copy mẫu câu lệnh tương ứng dưới đây gửi cho mỗi con AI:

### 📋 Mẫu Prompt giao việc cho AI ở LAB 1:
> ```text
> Đọc kỹ file AGENTS.md và docs/AI_PARALLEL_SYNC_STANDARD.md trước khi làm việc.
> Bạn là AI LAB 1. Trong phiên này, bạn CHỈ phụ trách: [ghi tên phần việc, VD: Backend & Database / hoặc HR Portal hr-portal.tsx].
> Yêu cầu bắt buộc:
> 1. Chạy `git pull --rebase origin main` để lấy code mới nhất trước khi sửa.
> 2. Tuyệt đối KHÔNG chạm vào các file thuộc phạm vi của AI LAB 2 ([ghi tên phần việc của Lab 2]).
> 3. Tuân thủ 100% chuẩn UI/UX Pro Max trong AGENTS.md (Zero Harsh Black, mọi action mở trong AnimatedSpringDialog, mọi bảng có nút Tìm kiếm màu vàng amber, bộ lọc ModernSelect, phân trang TablePagination mặc định 10 dòng) và các ràng buộc D01–D18.
> 4. Sau khi code xong, chạy kiểm tra build/test không có lỗi rồi commit & push lên nhánh main.
> Công việc cụ thể cần làm ngay: [Mô tả yêu cầu của bạn...]
> ```

### 📋 Mẫu Prompt giao việc cho AI ở LAB 2:
> ```text
> Đọc kỹ file AGENTS.md và docs/AI_PARALLEL_SYNC_STANDARD.md trước khi làm việc.
> Bạn là AI LAB 2. Trong phiên này, bạn CHỈ phụ trách: [ghi tên phần việc, VD: Frontend Portals / hoặc Candidate & Interviewer Portal].
> Yêu cầu bắt buộc:
> 1. Chạy `git pull --rebase origin main` để lấy code mới nhất từ AI LAB 1 trước khi sửa.
> 2. Tuyệt đối KHÔNG chạm vào các file thuộc phạm vi của AI LAB 1 ([ghi tên phần việc của Lab 1]).
> 3. Tuân thủ 100% chuẩn UI/UX Pro Max trong AGENTS.md (Zero Harsh Black, mọi action mở trong AnimatedSpringDialog, mọi bảng có nút Tìm kiếm màu vàng amber, bộ lọc ModernSelect, phân trang TablePagination mặc định 10 dòng) và các ràng buộc D01–D18.
> 4. Sau khi code xong, chạy `npm run build --prefix frontend` đảm bảo 0 lỗi TypeScript rồi commit & push lên nhánh main.
> Công việc cụ thể cần làm ngay: [Mô tả yêu cầu của bạn...]
> ```

---

## 5. Quy Trình Lệnh Git Đồng Bộ Giữa 2 Máy (Git Sync Cheat Sheet)

Khi **Lab 1** vừa hoàn thành một tính năng và push lên GitHub, bên **Lab 2** chỉ cần bảo AI chạy (hoặc bạn chạy trong terminal):

```powershell
# 1. Kéo code mới nhất từ Lab kia về và tự động xếp chồng lịch sử mượt mà
git pull --rebase origin main

# 2. Kiểm tra build đồng bộ
npm run build --prefix frontend
npm test --prefix backend

# 3. Đẩy phần việc của Lab hiện tại lên
git add .
git commit -m "feat(<ten-module>): <mo-ta-ngan-gon>"
git push origin main
```

