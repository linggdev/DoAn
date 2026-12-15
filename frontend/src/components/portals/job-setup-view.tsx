import {
  Briefcase,
  CheckCircle2,
  Clock,
  Lock,
  Plus,
  Rocket,
  RotateCcw,
  Search,
  Sliders,
  Trash2,
  X,
} from 'lucide-react';
import React, { useMemo, useState } from 'react';
import { AnimatedSpringDialog } from '@/components/animate-ui/guard-dialog';
import { ModernSelect } from '@/components/animate-ui/modern-select';
import { MotionSection } from '@/components/animate-ui/motion-primitives';
import { RowActionItem, RowSettingsMenu } from '@/components/animate-ui/row-settings-menu';
import { TablePagination } from '@/components/animate-ui/table-pagination';
import {
  AccountUser,
  CriterionDef,
  JobItem,
  RequisitionItem,
  StageCode,
  StageDef,
} from '@/lib/store';
import { cn } from '@/lib/utils';

interface JobSetupViewProps {
  currentUser: AccountUser;
  requisitions: RequisitionItem[];
  jobs: JobItem[];
  selectedJob: JobItem;
  jobApplicationsCount: number;
  onSelectJob: (jobId: number) => void;
  onCreateRequisition: (title: string, headcount: number, salaryRange: string) => void;
  onDecideRequisition: (reqId: number, decision: 'APPROVED' | 'REJECTED') => void;
  onCreateJobFromReq: (req: RequisitionItem) => void;
  onUpdateJobConfig: (
    jobId: number,
    patch: Partial<Pick<JobItem, 'headcount' | 'passScoreThreshold' | 'status'>>,
  ) => void;
  onSaveStages: (jobId: number, stages: StageDef[]) => void;
  onSaveCriteria: (jobId: number, criteria: CriterionDef[]) => void;
}

export const JobSetupView: React.FC<JobSetupViewProps> = ({
  currentUser,
  requisitions,
  jobs,
  selectedJob,
  jobApplicationsCount,
  onSelectJob,
  onCreateRequisition,
  onDecideRequisition,
  onCreateJobFromReq,
  onUpdateJobConfig,
  onSaveStages,
  onSaveCriteria,
}) => {
  const [newReqTitle, setNewReqTitle] = useState('');
  const [newReqHeadcount, setNewReqHeadcount] = useState(2);
  const [newReqSalary, setNewReqSalary] = useState('35.000.000 - 48.000.000 VNĐ');
  const [isCreateReqOpen, setIsCreateReqOpen] = useState(false);

  // Requisition Search, Filter & Pagination (default 10 items/page)
  const [reqSearchInput, setReqSearchInput] = useState('');
  const [appliedReqSearch, setAppliedReqSearch] = useState('');
  const [reqStatusFilter, setReqStatusFilter] = useState<
    'ALL' | 'PENDING' | 'APPROVED' | 'REJECTED' | 'CLOSED'
  >('ALL');
  const [reqPage, setReqPage] = useState(1);
  const [reqPageSize, setReqPageSize] = useState(10);

  const filteredRequisitions = useMemo(() => {
    const q = appliedReqSearch.trim().toLowerCase();
    return requisitions.filter((r) => {
      if (reqStatusFilter !== 'ALL' && r.status !== reqStatusFilter) return false;
      if (q) {
        const hay = `${r.id} ${r.title} ${r.department} ${r.requestedBy} ${r.salaryRange}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [requisitions, reqStatusFilter, appliedReqSearch]);

  const paginatedRequisitions = useMemo(() => {
    const start = (reqPage - 1) * reqPageSize;
    return filteredRequisitions.slice(start, start + reqPageSize);
  }, [filteredRequisitions, reqPage, reqPageSize]);

  const [draftCriteria, setDraftCriteria] = useState<CriterionDef[]>(selectedJob.criteria);
  const [draftStages, setDraftStages] = useState<StageDef[]>(selectedJob.stages);

  React.useEffect(() => {
    setDraftCriteria(selectedJob.criteria);
    setDraftStages(selectedJob.stages);
  }, [selectedJob]);

  const totalWeight = draftCriteria.reduce((sum, c) => sum + c.weightPercent, 0);
  const isJobLocked = jobApplicationsCount > 0;
  const canEditJob = currentUser.role === 'HR' || currentUser.role === 'ADMIN';
  const canEditJobConfig = canEditJob && !isJobLocked;

  return (
    <MotionSection className="grid grid-cols-1 gap-5 lg:grid-cols-12">
      {/* LEFT: REQUISITIONS & CREATE JOB */}
      <div className="space-y-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-xs lg:col-span-5">
        <div className="flex items-start justify-between gap-2 border-b border-slate-100 pb-3">
          <div>
            <h2 className="text-base font-extrabold text-slate-900">
              1. Yêu Cầu Định Biên Tuyển Dụng
            </h2>
            <p className="text-xs text-slate-500">
              Trưởng bộ phận đề xuất số lượng định biên, bộ phận Nhân sự xét duyệt và khởi tạo vị trí
              tuyển dụng tương ứng cho từng yêu cầu.
            </p>
          </div>

          {(currentUser.role === 'HIRING_MANAGER' || currentUser.role === 'ADMIN') && (
            <button
              type="button"
              onClick={() => {
                setNewReqTitle('');
                setIsCreateReqOpen(true);
              }}
              className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl bg-emerald-600 px-3 py-1.5 text-xs font-bold text-white shadow-xs hover:bg-emerald-700 transition-all active:scale-95 shrink-0"
            >
              <Plus className="h-3.5 w-3.5" />
              Tạo Định Biên
            </button>
          )}
        </div>

        {/* Dedicated Search + Status Filter for Requisitions */}
        <div className="space-y-2.5">
          <div className="flex flex-wrap items-center gap-2">
            <div className="relative flex-1 min-w-[180px]">
              <Search className="pointer-events-none absolute top-1/2 left-3 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
              <input
                type="text"
                value={reqSearchInput}
                onChange={(e) => {
                  setReqSearchInput(e.target.value);
                  setAppliedReqSearch(e.target.value);
                  setReqPage(1);
                }}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    setAppliedReqSearch(reqSearchInput.trim());
                    setReqPage(1);
                  }
                }}
                placeholder="Tìm mã, vị trí, phòng ban..."
                className="w-full rounded-2xl border border-slate-200/90 bg-slate-50/70 py-1.5 pr-7 pl-8 text-xs font-medium text-slate-800 placeholder:text-slate-400 focus:border-amber-400 focus:bg-white focus:outline-none focus:ring-2 focus:ring-amber-400/20"
              />
              {reqSearchInput && (
                <button
                  type="button"
                  onClick={() => {
                    setReqSearchInput('');
                    setAppliedReqSearch('');
                    setReqPage(1);
                  }}
                  title="Xóa tìm kiếm"
                  className="absolute top-1/2 right-2 -translate-y-1/2 rounded-full p-0.5 text-slate-400 hover:bg-slate-200/60 hover:text-slate-600 cursor-pointer"
                >
                  <X className="h-3 w-3" />
                </button>
              )}
            </div>
            <button
              type="button"
              onClick={() => {
                setAppliedReqSearch(reqSearchInput.trim());
                setReqPage(1);
              }}
              className="inline-flex cursor-pointer items-center gap-1 rounded-2xl bg-amber-500 px-3 py-1.5 text-xs font-extrabold text-slate-950 shadow-xs shadow-amber-500/20 hover:bg-amber-400 transition-all active:scale-95 shrink-0"
            >
              <Search className="h-3.5 w-3.5" />
              Tìm kiếm
            </button>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2">
            <ModernSelect<'ALL' | 'PENDING' | 'APPROVED' | 'REJECTED' | 'CLOSED'>
              value={reqStatusFilter}
              onChange={(val) => {
                setReqStatusFilter(val);
                setReqPage(1);
              }}
              options={[
                { value: 'ALL', label: `Mọi trạng thái (${requisitions.length})` },
                { value: 'PENDING', label: 'Chờ duyệt (PENDING)' },
                { value: 'APPROVED', label: 'Đã duyệt (APPROVED)' },
                { value: 'CLOSED', label: 'Đã đóng (CLOSED)' },
                { value: 'REJECTED', label: 'Từ chối (REJECTED)' },
              ]}
              triggerClassName="rounded-2xl py-1.5 text-xs"
            />
            {(appliedReqSearch.trim() !== '' || reqStatusFilter !== 'ALL') && (
              <button
                type="button"
                onClick={() => {
                  setReqSearchInput('');
                  setAppliedReqSearch('');
                  setReqStatusFilter('ALL');
                  setReqPage(1);
                }}
                className="inline-flex cursor-pointer items-center gap-1 rounded-xl border border-amber-200 bg-amber-50 px-2.5 py-1 text-[11px] font-bold text-amber-800 hover:bg-amber-100"
              >
                <RotateCcw className="h-3 w-3" />
                Đặt lại
              </button>
            )}
          </div>
        </div>

        <div className="space-y-3">
          {paginatedRequisitions.map((r) => {
            const linkedJob = jobs.find((j) => j.requisitionId === r.id);
            const filled = linkedJob ? linkedJob.filledCount : r.filledCount;
            const headcount = linkedJob ? linkedJob.headcount : r.headcount;
            const pct = headcount > 0 ? Math.min(100, Math.round((filled / headcount) * 100)) : 0;
            return (
              <div
                key={r.id}
                className="rounded-2xl border border-slate-200/90 bg-white p-4 shadow-2xs transition-all hover:border-blue-200 hover:bg-blue-50/15"
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-1.5">
                      <span
                        className={cn(
                          'rounded-md px-2 py-0.5 font-mono text-[10px] font-bold',
                          r.status === 'APPROVED'
                            ? 'bg-emerald-100 text-emerald-800'
                            : r.status === 'PENDING'
                              ? 'bg-amber-100 text-amber-800'
                              : r.status === 'CLOSED'
                                ? 'bg-slate-200 text-slate-700'
                                : 'bg-red-100 text-red-700',
                        )}
                      >
                        {r.status}
                      </span>
                      <span className="font-mono text-[10px] text-slate-400">#{r.id}</span>
                    </div>
                    <h3 className="mt-1 truncate text-xs font-bold text-slate-900" title={r.title}>
                      {r.title}
                    </h3>
                    <p className="truncate text-[11px] text-slate-500">
                      Phòng {r.department} · Người yêu cầu: {r.requestedBy} · {r.salaryRange}
                    </p>
                  </div>

                  <span className="shrink-0 rounded-lg bg-blue-50 px-2.5 py-1 font-mono text-xs font-extrabold text-blue-700 tabular-nums">
                    {filled}/{headcount}
                  </span>
                </div>

                {/* Thanh tiến độ định biên đồng nhất */}
                <div className="mt-2.5 space-y-1">
                  <div className="flex items-center justify-between text-[10px]">
                    <span className="font-semibold text-slate-500">Tiến độ lấp đầy định biên</span>
                    <span
                      className={cn(
                        'font-mono font-extrabold tabular-nums',
                        pct >= 100 ? 'text-blue-600' : 'text-emerald-600',
                      )}
                    >
                      {pct}%
                    </span>
                  </div>
                  <div className="h-1.5 w-full overflow-hidden rounded-full bg-slate-100">
                    <div
                      className={cn(
                        'h-full rounded-full transition-all duration-300',
                        pct >= 100 ? 'bg-blue-500' : 'bg-emerald-500',
                      )}
                      style={{ width: `${pct}%` }}
                    />
                  </div>
                </div>

                {((canEditJob && (r.status === 'PENDING' || (r.status === 'APPROVED' && !linkedJob))) ||
                  Boolean(linkedJob)) && (
                    <div className="mt-3 flex items-center justify-between gap-2 border-t border-slate-100 pt-2.5 text-[11px]">
                      {linkedJob ? (
                        <span className="inline-flex items-center gap-1 font-semibold text-emerald-700">
                          <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-emerald-600" aria-hidden="true" />
                          Đã liên kết Job #{linkedJob.id} ({linkedJob.status})
                        </span>
                      ) : r.status === 'PENDING' ? (
                        <span className="inline-flex items-center gap-1 font-semibold text-amber-700">
                          <Clock className="h-3.5 w-3.5 shrink-0 text-amber-600" aria-hidden="true" />
                          Chờ duyệt định biên
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 font-semibold text-blue-700">
                          <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-blue-600" aria-hidden="true" />
                          Sẵn sàng mở vị trí tuyển dụng
                        </span>
                      )}

                      <RowSettingsMenu
                        compact
                        accent="blue"
                        label="Cài đặt"
                        ariaLabel={`Thao tác phiếu định biên ${r.title}`}
                        items={[
                          ...(canEditJob && r.status === 'PENDING'
                            ? ([
                              {
                                key: 'approve',
                                label: 'Duyệt định biên',
                                description: 'Phê duyệt yêu cầu để sẵn sàng mở vị trí tuyển dụng',
                                icon: CheckCircle2,
                                tone: 'emerald',
                                onClick: () => onDecideRequisition(r.id, 'APPROVED'),
                              },
                              {
                                key: 'reject',
                                label: 'Từ chối định biên',
                                description: 'Đóng phiếu yêu cầu tuyển dụng này',
                                icon: X,
                                tone: 'danger',
                                dividerBefore: true,
                                onClick: () => onDecideRequisition(r.id, 'REJECTED'),
                              },
                            ] satisfies RowActionItem[])
                            : []),
                          ...(canEditJob && r.status === 'APPROVED' && !linkedJob
                            ? ([
                              {
                                key: 'create-job',
                                label: 'Khởi tạo vị trí tuyển dụng',
                                description: 'Mở chiến dịch tuyển dụng tương ứng từ yêu cầu này',
                                icon: Briefcase,
                                tone: 'amber',
                                onClick: () => onCreateJobFromReq(r),
                              },
                            ] satisfies RowActionItem[])
                            : []),
                          ...(linkedJob
                            ? ([
                              {
                                key: 'select-job',
                                label: `Cấu hình Job #${linkedJob.id}`,
                                description: 'Chỉnh Barem trọng số, quy trình vòng & xuất bản',
                                icon: Sliders,
                                tone: 'indigo',
                                onClick: () => onSelectJob(linkedJob.id),
                              },
                            ] satisfies RowActionItem[])
                            : []),
                        ]}
                      />
                    </div>
                  )}
              </div>
            );
          })}

          {filteredRequisitions.length === 0 && (
            <div className="rounded-xl border border-dashed border-slate-200 py-8 text-center text-xs text-slate-500">
              Không tìm thấy phiếu định biên nào khớp với bộ lọc.
            </div>
          )}
        </div>

        <TablePagination
          currentPage={reqPage}
          pageSize={reqPageSize}
          totalItems={filteredRequisitions.length}
          onPageChange={setReqPage}
          onPageSizeChange={setReqPageSize}
          itemName="định biên"
          className="px-0 pt-3 pb-0"
        />
      </div>

      {/* RIGHT: CONFIGURE SELECTED JOB (STAGES & WEIGHTED CRITERIA) */}
      <div className="space-y-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-xs lg:col-span-7">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-4">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <span className="rounded-md bg-blue-600 px-2 py-0.5 font-mono text-[10px] font-bold text-white">
                JOB #{selectedJob.id} ({selectedJob.status})
              </span>
              {jobApplicationsCount > 0 && (
                <span className="inline-flex items-center gap-1 rounded-md bg-amber-50 px-2 py-0.5 text-[10px] font-bold text-amber-800 ring-1 ring-amber-200">
                  <Lock className="h-3 w-3" />
                  Đã có {jobApplicationsCount} đơn (Cấu hình đã được khóa)
                </span>
              )}
            </div>
            <h2 className="mt-1 text-base font-extrabold text-slate-900">
              2. Thiết Kế Quy Trình Vòng & Trọng Số Tiêu Chí — {selectedJob.title}
            </h2>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <ModernSelect<number>
              value={selectedJob.id}
              onChange={(val) => onSelectJob(Number(val))}
              options={jobs.map((j) => ({
                value: j.id,
                label: `Job #${j.id}: ${j.title}`,
                badge: j.status,
                badgeColor:
                  j.status === 'PUBLISHED'
                    ? 'bg-emerald-100 text-emerald-900'
                    : j.status === 'CLOSED'
                      ? 'bg-red-100 text-red-900'
                      : 'bg-amber-100 text-amber-900',
              }))}
              triggerClassName="rounded-2xl"
            />

            {canEditJob && selectedJob.status !== 'PUBLISHED' && (
              <button
                type="button"
                onClick={() => onUpdateJobConfig(selectedJob.id, { status: 'PUBLISHED' })}
                className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl bg-emerald-600 px-3.5 py-1.5 text-xs font-bold text-white shadow-sm hover:bg-emerald-700"
              >
                <Rocket className="h-3.5 w-3.5" />
                Đăng Tuyển Vị Trí
              </button>
            )}
          </div>
        </div>

        {/* Headcount & Pass Score Threshold */}
        <div className="grid grid-cols-1 gap-3 rounded-xl border border-slate-200 bg-slate-50 p-4 text-xs sm:grid-cols-2">
          <div>
            <span className="font-bold text-slate-700">
              Chỉ tiêu Định biên (Tự động đóng khi tuyển đủ):
            </span>
            <div className="mt-2 flex flex-wrap gap-1.5">
              {Array.from(new Set([1, 2, 3, 4, 5, selectedJob.headcount]))
                .sort((a, b) => a - b)
                .map((hc) => {
                  const isBelowFilled = hc < selectedJob.filledCount;
                  return (
                    <button
                      key={hc}
                      type="button"
                      disabled={!canEditJob || isBelowFilled}
                      onClick={() => onUpdateJobConfig(selectedJob.id, { headcount: hc })}
                      title={
                        isBelowFilled
                          ? `Không thể giảm chỉ tiêu xuống dưới số lượng đã tuyển (${selectedJob.filledCount})`
                          : undefined
                      }
                      className={cn(
                        'rounded-lg px-3 py-1.5 font-mono font-bold transition-all',
                        isBelowFilled
                          ? 'cursor-not-allowed border border-slate-200 bg-slate-100 text-slate-400 opacity-60'
                          : 'cursor-pointer',
                        selectedJob.headcount === hc
                          ? 'bg-blue-600 text-white shadow-xs'
                          : !isBelowFilled && 'border border-slate-200 bg-white text-slate-700 hover:bg-slate-100',
                      )}
                    >
                      {hc} người
                    </button>
                  );
                })}
            </div>
          </div>

          <div>
            <span className="font-bold text-slate-700">
              Ngưỡng Điểm Chuẩn (Thang 1.0 – 5.0):
            </span>
            <div className="mt-2 flex flex-wrap gap-1.5">
              {[3.0, 3.5, 4.0, 4.25].map((th) => (
                <button
                  key={th}
                  type="button"
                  disabled={!canEditJobConfig}
                  onClick={() => onUpdateJobConfig(selectedJob.id, { passScoreThreshold: th })}
                  title={
                    isJobLocked
                      ? `Đã có ${jobApplicationsCount} đơn — Ngưỡng điểm chuẩn đã được khóa`
                      : undefined
                  }
                  className={cn(
                    'rounded-lg px-3 py-1.5 font-mono font-bold transition-all',
                    !canEditJobConfig ? 'cursor-not-allowed opacity-70' : 'cursor-pointer',
                    selectedJob.passScoreThreshold === th
                      ? 'bg-blue-600 text-white shadow-xs'
                      : 'border border-slate-200 bg-white text-slate-700 hover:bg-slate-100',
                  )}
                >
                  {th.toFixed(2)}
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* Stage Pipeline Configurator */}
        <div className="rounded-xl border border-slate-200 p-4 text-xs">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 className="font-bold text-slate-900">
                Cấu Hình Các Vòng Tuyển Dụng
              </h3>
              <p className="text-[11px] text-slate-500">
                Các vòng <strong className="font-semibold text-slate-700">Sàng lọc CV</strong> và{' '}
                <strong className="font-semibold text-slate-700">Bài Test Kỹ thuật</strong> là tùy chọn (có thể bật/tắt); các vòng cốt lõi là bắt buộc.
              </p>
            </div>
            {canEditJob && (
              <button
                type="button"
                disabled={isJobLocked}
                onClick={() => onSaveStages(selectedJob.id, draftStages)}
                title={
                  isJobLocked
                    ? `Đã có ${jobApplicationsCount} đơn — Cấu hình vòng đã được khóa`
                    : 'Lưu Cấu Hình Vòng'
                }
                className={cn(
                  'shrink-0 rounded-lg px-3 py-1.5 text-[11px] font-bold transition-all',
                  isJobLocked
                    ? 'cursor-not-allowed bg-slate-200 text-slate-500'
                    : 'cursor-pointer bg-blue-600 text-white hover:bg-blue-700 shadow-xs',
                )}
              >
                {isJobLocked ? 'Vòng Đã Khóa' : 'Lưu Cấu Hình Vòng'}
              </button>
            )}
          </div>

          <div className="mt-3 grid grid-cols-1 gap-2 sm:grid-cols-2">
            {draftStages.map((st) => (
              <div
                key={st.code}
                className={cn(
                  'flex items-center justify-between gap-2 rounded-xl border px-3 py-2',
                  st.enabled
                    ? 'border-slate-200 bg-white'
                    : 'border-dashed border-slate-200 bg-slate-50 opacity-60',
                )}
              >
                <div className="flex min-w-0 flex-1 items-center gap-2">
                  <input
                    type="checkbox"
                    checked={st.enabled}
                    disabled={!canEditJobConfig}
                    className="shrink-0"
                    onChange={(e) => {
                      const nextEnabled = e.target.checked;
                      setDraftStages((prev) =>
                        prev.map((item) =>
                          item.code === st.code ? { ...item, enabled: nextEnabled } : item,
                        ),
                      );
                    }}
                  />
                  <input
                    type="text"
                    value={st.name}
                    disabled={!canEditJobConfig}
                    onChange={(e) => {
                      const nextName = e.target.value;
                      setDraftStages((prev) =>
                        prev.map((item) =>
                          item.code === st.code ? { ...item, name: nextName } : item,
                        ),
                      );
                    }}
                    className="min-w-0 flex-1 rounded-md border-b border-transparent bg-transparent px-1.5 py-0.5 font-semibold text-slate-800 transition-all focus:border-blue-600 focus:bg-white focus:outline-none focus:ring-2 focus:ring-blue-500/20"
                  />
                </div>
                <span
                  className={cn(
                    'shrink-0 rounded px-1.5 py-0.5 font-mono text-[10px] font-bold',
                    st.mandatory
                      ? 'bg-slate-100 text-slate-600'
                      : 'bg-blue-50 text-blue-700',
                  )}
                >
                  {st.mandatory ? 'Bắt buộc' : 'Tùy chọn'}
                </span>
              </div>
            ))}
          </div>
        </div>

        {/* Weighted Criteria Editor */}
        <div className="rounded-xl border border-slate-200 p-4 text-xs">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 className="font-bold text-slate-900">
                Bộ Tiêu Chí Chấm Điểm Có Trọng Số
              </h3>
              <p className="text-[11px] text-slate-500">
                Tổng trọng số các tiêu chí bắt buộc bằng đúng 100%.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <span
                className={cn(
                  'rounded-xl px-3 py-1 font-mono text-xs font-extrabold tabular-nums',
                  totalWeight === 100
                    ? 'bg-emerald-100 text-emerald-800'
                    : 'bg-red-100 text-red-700',
                )}
              >
                Tổng = {totalWeight}% / 100%
              </span>
              {canEditJobConfig && (
                <button
                  type="button"
                  onClick={() =>
                    setDraftCriteria((prev) => [
                      ...prev,
                      {
                        id: Date.now(),
                        name: `Tiêu chí mới #${prev.length + 1}`,
                        weightPercent: 10,
                        isKnockout: false,
                      },
                    ])
                  }
                  className="inline-flex cursor-pointer items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1 font-bold text-slate-700 hover:bg-slate-50"
                >
                  <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                  Thêm tiêu chí
                </button>
              )}
            </div>
          </div>

          <div className="mt-3 space-y-2.5">
            {draftCriteria.map((c) => (
              <div
                key={c.id}
                className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-200 bg-slate-50/60 p-3"
              >
                <div className="flex-1 min-w-[200px]">
                  <input
                    type="text"
                    disabled={!canEditJobConfig}
                    value={c.name}
                    onChange={(e) => {
                      const val = e.target.value;
                      setDraftCriteria((prev) =>
                        prev.map((item) => (item.id === c.id ? { ...item, name: val } : item)),
                      );
                    }}
                    className="w-full rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 font-bold text-slate-900 transition-all focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-500/20"
                  />
                  <label className="mt-1.5 inline-flex cursor-pointer items-center gap-1.5 text-[11px] text-slate-600">
                    <input
                      type="checkbox"
                      disabled={!canEditJobConfig}
                      checked={c.isKnockout}
                      onChange={(e) => {
                        const checked = e.target.checked;
                        setDraftCriteria((prev) =>
                          prev.map((item) =>
                            item.id === c.id ? { ...item, isKnockout: checked } : item,
                          ),
                        );
                      }}
                    />
                    Tiêu chí Điểm liệt (Knock-out Rule: TB &lt; 2.0 ⇒ loại thẳng)
                  </label>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <input
                    type="number"
                    min={1}
                    max={100}
                    disabled={!canEditJobConfig}
                    value={c.weightPercent}
                    onChange={(e) => {
                      const val = Number(e.target.value) || 0;
                      setDraftCriteria((prev) =>
                        prev.map((item) =>
                          item.id === c.id ? { ...item, weightPercent: val } : item,
                        ),
                      );
                    }}
                    className="w-16 rounded-lg border border-slate-200 bg-white px-2 py-1.5 text-right font-mono font-extrabold text-blue-700 tabular-nums transition-all focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-500/20"
                  />
                  <span className="font-mono font-bold text-slate-500">%</span>
                  {canEditJobConfig && draftCriteria.length > 1 && (
                    <button
                      type="button"
                      aria-label={`Xóa tiêu chí ${c.name}`}
                      title="Xóa tiêu chí"
                      onClick={() =>
                        setDraftCriteria((prev) => prev.filter((item) => item.id !== c.id))
                      }
                      className="cursor-pointer rounded-lg p-1.5 text-slate-400 hover:bg-red-50 hover:text-red-600"
                    >
                      <Trash2 className="h-4 w-4" aria-hidden="true" />
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>

          {canEditJob && (
            <button
              type="button"
              disabled={isJobLocked}
              onClick={() => onSaveCriteria(selectedJob.id, draftCriteria)}
              title={
                isJobLocked
                  ? `Đã có ${jobApplicationsCount} đơn — Barem tiêu chí đã được khóa bảo vệ`
                  : 'Kiểm Tra & Lưu Bộ Tiêu Chí Chấm Điểm'
              }
              className={cn(
                'mt-3 w-full rounded-xl py-2.5 font-bold shadow-md transition-all',
                isJobLocked
                  ? 'cursor-not-allowed bg-slate-200 text-slate-500 shadow-none'
                  : 'cursor-pointer bg-blue-600 text-white hover:bg-blue-700',
              )}
            >
              {isJobLocked
                ? `Barem Đã Được Khóa (Đã có ${jobApplicationsCount} hồ sơ)`
                : 'Kiểm Tra & Lưu Bộ Tiêu Chí Chấm Điểm (Tổng = 100%)'}
            </button>
          )}
        </div>
      </div>

      {/* =====================================================================
          MODAL: CREATE JOB REQUISITION (AnimatedSpringDialog)
         ===================================================================== */}
      <AnimatedSpringDialog
        open={isCreateReqOpen}
        onOpenChange={setIsCreateReqOpen}
        title="Tạo Yêu Cầu Định Biên Mới"
        subtitle={`Phòng ban: ${currentUser.department}`}
        icon={<Plus className="h-5 w-5" />}
        iconClassName="bg-emerald-100 text-emerald-600"
      >
        <form
          onSubmit={(e) => {
            e.preventDefault();
            if (!newReqTitle.trim()) return;
            onCreateRequisition(newReqTitle.trim(), newReqHeadcount, newReqSalary);
            setNewReqTitle('');
            setIsCreateReqOpen(false);
          }}
          className="space-y-4 text-xs"
        >
          <div>
            <label className="block text-[11px] font-bold text-slate-700">
              Chức danh cần tuyển (Job Title) <span className="text-red-500">*</span>
            </label>
            <input
              type="text"
              required
              value={newReqTitle}
              onChange={(e) => setNewReqTitle(e.target.value)}
              placeholder="Ví dụ: Senior Data Engineer..."
              className="mt-1 w-full rounded-2xl border border-slate-200/90 bg-white px-3.5 py-2 text-xs shadow-2xs transition-all focus:border-emerald-500 focus:outline-none focus:ring-2 focus:ring-emerald-500/20"
            />
          </div>

          <div className="grid grid-cols-2 gap-3.5">
            <div>
              <label className="block text-[11px] font-bold text-slate-700">
                Số lượng cần tuyển (Headcount) <span className="text-red-500">*</span>
              </label>
              <input
                type="number"
                min={1}
                required
                value={newReqHeadcount}
                onChange={(e) => setNewReqHeadcount(Number(e.target.value))}
                className="mt-1 w-full rounded-2xl border border-slate-200/90 bg-white px-3.5 py-2 font-mono text-xs font-bold shadow-2xs transition-all focus:border-emerald-500 focus:outline-none focus:ring-2 focus:ring-emerald-500/20"
              />
            </div>
            <div>
              <label className="block text-[11px] font-bold text-slate-700">
                Khung lương dự kiến
              </label>
              <input
                type="text"
                value={newReqSalary}
                onChange={(e) => setNewReqSalary(e.target.value)}
                placeholder="VD: 35.000.000 - 48.000.000 VNĐ"
                className="mt-1 w-full rounded-2xl border border-slate-200/90 bg-white px-3.5 py-2 text-xs shadow-2xs transition-all focus:border-emerald-500 focus:outline-none focus:ring-2 focus:ring-emerald-500/20"
              />
            </div>
          </div>

          <div className="flex items-center justify-end gap-2.5 border-t border-slate-100 pt-4">
            <button
              type="button"
              onClick={() => setIsCreateReqOpen(false)}
              className="cursor-pointer rounded-2xl border border-slate-200 bg-white px-4 py-2 text-xs font-semibold text-slate-700 shadow-2xs hover:bg-slate-50 transition-all active:scale-95"
            >
              Hủy thao tác
            </button>
            <button
              type="submit"
              className="cursor-pointer rounded-2xl bg-emerald-600 px-5 py-2 text-xs font-extrabold text-white shadow-md shadow-emerald-600/20 hover:bg-emerald-700 hover:shadow-lg transition-all active:scale-95"
            >
              Gửi Phiếu Xin Định Biên
            </button>
          </div>
        </form>
      </AnimatedSpringDialog>
    </MotionSection>
  );
};

