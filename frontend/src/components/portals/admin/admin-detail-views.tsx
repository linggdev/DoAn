import {
  Activity,
  ArrowLeft,
  Briefcase,
  Building2,
  Check,
  CheckCircle2,
  ChevronRight,
  Clock,
  Copy,
  Edit3,
  Eye,
  FileSpreadsheet,
  KeyRound,
  Lock,
  Mail,
  Phone,
  RotateCcw,
  Search,
  ShieldCheck,
  Unlock,
  Users,
  X,
} from 'lucide-react';
import React, { useMemo, useState } from 'react';
import { ROLE_META, UserRole } from '@/components/animate-ui/animated-sidebar';
import { AnimatedTabsList } from '@/components/animate-ui/animated-tabs';
import { AnimatedSpringDialog } from '@/components/animate-ui/guard-dialog';
import { ModernSelect } from '@/components/animate-ui/modern-select';
import {
  AnimatedNumber,
  MotionSection,
  RoleHeroBanner,
  StaggerGrid,
  StaggerItem,
} from '@/components/animate-ui/motion-primitives';
import { RowActionItem, RowSettingsMenu } from '@/components/animate-ui/row-settings-menu';
import { TablePagination } from '@/components/animate-ui/table-pagination';

export { RowSettingsMenu };
export type { RowActionItem };
import {
  AccountUser,
  AtsPersistentState,
  AuditLogEntry,
  computeCandidateMetrics,
  DepartmentItem,
  exportRankingToCsv,
  JobItem,
  StageCode,
} from '@/lib/store';
import { cn } from '@/lib/utils';

// =========================================================================
// 1. DEPARTMENT DETAIL VIEW (Master -> Detail cho admin-departments)
// =========================================================================
export const DepartmentDetailView: React.FC<{
  department: DepartmentItem;
  store: AtsPersistentState;
  onBack: () => void;
  onEditDepartment: (dept: DepartmentItem) => void;
  onInspectUser: (user: AccountUser) => void;
  onOpenJobDetail: (jobId: number) => void;
}> = ({
  department,
  store,
  onBack,
  onEditDepartment,
  onInspectUser,
  onOpenJobDetail,
}) => {
  const [tab, setTab] = useState<'members' | 'jobs'>('members');
  const [memberSearch, setMemberSearch] = useState('');
  const [appliedMemberSearch, setAppliedMemberSearch] = useState('');
  const [memberRoleFilter, setMemberRoleFilter] = useState<'ALL' | UserRole>('ALL');
  const [memberPage, setMemberPage] = useState(1);
  const [memberPageSize, setMemberPageSize] = useState(10);

  const deptMembers = useMemo(
    () =>
      store.users.filter(
        (u) => u.department.toLowerCase() === department.name.toLowerCase(),
      ),
    [store.users, department.name],
  );

  const deptReqs = useMemo(
    () =>
      store.requisitions.filter(
        (r) => r.department.toLowerCase() === department.name.toLowerCase(),
      ),
    [store.requisitions, department.name],
  );

  const deptJobs = useMemo(
    () =>
      store.jobs.filter(
        (j) => j.department.toLowerCase() === department.name.toLowerCase(),
      ),
    [store.jobs, department.name],
  );

  const headcountStats = useMemo(() => {
    const totalHeadcount = deptJobs.reduce((s, j) => s + j.headcount, 0);
    const totalFilled = deptJobs.reduce((s, j) => s + j.filledCount, 0);
    const pct = totalHeadcount > 0 ? Math.round((totalFilled / totalHeadcount) * 100) : 0;
    return { totalHeadcount, totalFilled, pct };
  }, [deptJobs]);

  const filteredMembers = useMemo(() => {
    const q = appliedMemberSearch.trim().toLowerCase();
    return deptMembers.filter((u) => {
      if (memberRoleFilter !== 'ALL' && u.role !== memberRoleFilter) return false;
      if (!q) return true;
      return (
        u.fullName.toLowerCase().includes(q) ||
        u.email.toLowerCase().includes(q) ||
        u.phone.includes(q)
      );
    });
  }, [deptMembers, appliedMemberSearch, memberRoleFilter]);

  const paginatedMembers = useMemo(() => {
    const start = (memberPage - 1) * memberPageSize;
    return filteredMembers.slice(start, start + memberPageSize);
  }, [filteredMembers, memberPage, memberPageSize]);

  return (
    <MotionSection className="space-y-5">
      {/* Breadcrumb + Back */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white px-5 py-3.5 shadow-2xs">
        <div className="flex items-center gap-2 text-xs">
          <button
            type="button"
            onClick={onBack}
            className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl border border-slate-200 bg-slate-50 px-3 py-1.5 font-bold text-slate-700 hover:bg-slate-100 transition-all active:scale-95"
          >
            <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
            Quay lại Danh sách
          </button>
          <ChevronRight className="h-3.5 w-3.5 text-slate-400" aria-hidden="true" />
          <span className="font-semibold text-slate-500">Cơ cấu Phòng ban</span>
          <ChevronRight className="h-3.5 w-3.5 text-slate-400" aria-hidden="true" />
          <span className="font-extrabold text-indigo-700">{department.name}</span>
        </div>

        <button
          type="button"
          onClick={() => onEditDepartment(department)}
          className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl bg-indigo-600 px-3.5 py-1.5 text-xs font-bold text-white shadow-xs hover:bg-indigo-500 transition-all active:scale-95"
        >
          <Edit3 className="h-3.5 w-3.5" aria-hidden="true" />
          Chỉnh sửa Phòng ban
        </button>
      </div>

      {/* Luminous Department Hero Card */}
      <RoleHeroBanner gradientClassName="bg-gradient-to-br from-slate-700 via-slate-800 to-sky-800">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="flex items-center gap-3.5">
            <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-white/15 backdrop-blur-xs">
              <Building2 className="h-6 w-6 text-white" aria-hidden="true" />
            </div>
            <div>
              <span className="font-mono text-[10px] font-bold tracking-wider text-sky-200 uppercase">
                DEPARTMENT WORKSPACE · #{department.id}
              </span>
              <h2 className="text-2xl font-black tracking-tight">{department.name}</h2>
              <p className="mt-0.5 text-xs text-slate-200">
                Trưởng bộ phận (Hiring Manager): <strong>{department.managerName}</strong>
              </p>
            </div>
          </div>

          <StaggerGrid className="grid grid-cols-3 gap-2.5 text-center">
            <StaggerItem className="rounded-2xl border border-white/20 bg-white/10 px-4 py-2.5 backdrop-blur-xs">
              <p className="text-[10px] font-bold text-sky-200 uppercase">Nhân sự</p>
              <p className="font-mono text-xl font-black tabular-nums">
                <AnimatedNumber value={deptMembers.length} />
              </p>
            </StaggerItem>
            <StaggerItem className="rounded-2xl border border-white/20 bg-white/10 px-4 py-2.5 backdrop-blur-xs">
              <p className="text-[10px] font-bold text-sky-200 uppercase">Chiến dịch Job</p>
              <p className="font-mono text-xl font-black tabular-nums">
                <AnimatedNumber value={deptJobs.length} />
              </p>
            </StaggerItem>
            <StaggerItem className="rounded-2xl border border-white/20 bg-white/10 px-4 py-2.5 backdrop-blur-xs">
              <p className="text-[10px] font-bold text-sky-200 uppercase">Định biên</p>
              <p className="font-mono text-xl font-black tabular-nums">
                {headcountStats.totalFilled}/{headcountStats.totalHeadcount} ({headcountStats.pct}%)
              </p>
            </StaggerItem>
          </StaggerGrid>
        </div>
      </RoleHeroBanner>

      {/* Detail Sub-tabs */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <AnimatedTabsList
          layoutId="admin-dept-detail-tabs"
          value={tab}
          onValueChange={(val) => setTab(val as 'members' | 'jobs')}
          tabs={[
            {
              value: 'members',
              label: 'Nhân sự trực thuộc',
              badge: deptMembers.length,
              icon: <Users className="h-3.5 w-3.5" aria-hidden="true" />,
            },
            {
              value: 'jobs',
              label: 'Định biên & Chiến dịch Tuyển',
              badge: `${deptReqs.length} Req · ${deptJobs.length} Job`,
              icon: <Briefcase className="h-3.5 w-3.5" aria-hidden="true" />,
            },
          ]}
        />
      </div>

      {tab === 'members' ? (
        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2.5">
            <div className="flex flex-wrap items-center gap-2">
              <div className="relative w-60">
                <Search className="pointer-events-none absolute top-1/2 left-3 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
                <input
                  type="text"
                  value={memberSearch}
                  onChange={(e) => {
                    setMemberSearch(e.target.value);
                    setAppliedMemberSearch(e.target.value);
                    setMemberPage(1);
                  }}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      setAppliedMemberSearch(memberSearch.trim());
                      setMemberPage(1);
                    }
                  }}
                  placeholder="Tìm nhân sự, email..."
                  className="w-full rounded-2xl border border-slate-200 bg-slate-50/70 py-1.5 pr-7 pl-8 text-xs focus:border-amber-400 focus:bg-white focus:outline-none focus:ring-2 focus:ring-amber-400/25"
                />
                {memberSearch && (
                  <button
                    type="button"
                    onClick={() => {
                      setMemberSearch('');
                      setAppliedMemberSearch('');
                      setMemberPage(1);
                    }}
                    className="absolute top-1/2 right-2 -translate-y-1/2 cursor-pointer text-slate-400 hover:text-slate-600"
                  >
                    <X className="h-3 w-3" />
                  </button>
                )}
              </div>

              <button
                type="button"
                onClick={() => {
                  setAppliedMemberSearch(memberSearch.trim());
                  setMemberPage(1);
                }}
                className="inline-flex cursor-pointer items-center gap-1 rounded-2xl bg-amber-500 px-3 py-1.5 text-xs font-extrabold text-slate-950 shadow-xs hover:bg-amber-400"
              >
                <Search className="h-3.5 w-3.5" />
                Tìm kiếm
              </button>

              <ModernSelect<'ALL' | UserRole>
                value={memberRoleFilter}
                onChange={(val) => {
                  setMemberRoleFilter(val);
                  setMemberPage(1);
                }}
                options={[
                  { value: 'ALL', label: 'Mọi vai trò' },
                  { value: 'HIRING_MANAGER', label: 'HIRING_MANAGER' },
                  { value: 'INTERVIEWER', label: 'INTERVIEWER' },
                  { value: 'HR', label: 'HR' },
                  { value: 'ADMIN', label: 'ADMIN' },
                ]}
                triggerClassName="rounded-2xl py-1.5 text-xs"
              />

              {(appliedMemberSearch.trim() !== '' || memberRoleFilter !== 'ALL') && (
                <button
                  type="button"
                  onClick={() => {
                    setMemberSearch('');
                    setAppliedMemberSearch('');
                    setMemberRoleFilter('ALL');
                    setMemberPage(1);
                  }}
                  className="inline-flex cursor-pointer items-center gap-1 rounded-xl border border-amber-200 bg-amber-50 px-2.5 py-1.5 text-xs font-bold text-amber-800 hover:bg-amber-100"
                >
                  <RotateCcw className="h-3.5 w-3.5" />
                  Đặt lại
                </button>
              )}
            </div>
          </div>

          <div className="overflow-x-auto rounded-xl border border-slate-200">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-slate-200 bg-slate-50 text-[11px] font-bold text-slate-600 uppercase">
                <tr>
                  <th className="px-4 py-3">Nhân sự</th>
                  <th className="px-4 py-3">Email / SĐT</th>
                  <th className="px-4 py-3">Vai trò</th>
                  <th className="px-4 py-3">Trạng thái</th>
                  <th className="px-4 py-3 text-right">Thao tác</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {paginatedMembers.length === 0 ? (
                  <tr>
                    <td colSpan={5} className="py-10 text-center text-xs text-slate-500">
                      Không có nhân sự nào thuộc phòng ban này khớp bộ lọc.
                    </td>
                  </tr>
                ) : (
                  paginatedMembers.map((u) => (
                    <tr key={u.id} className="hover:bg-slate-50/70">
                      <td className="px-4 py-3 font-bold text-slate-900">
                        {u.fullName}
                        {u.fullName.toLowerCase() === department.managerName.toLowerCase() && (
                          <span className="ml-2 rounded bg-emerald-100 px-1.5 py-0.5 text-[10px] font-bold text-emerald-800">
                            Trưởng phòng
                          </span>
                        )}
                      </td>
                      <td className="px-4 py-3 font-mono text-[11px] text-slate-600">
                        {u.email} · {u.phone}
                      </td>
                      <td className="px-4 py-3">
                        <span className="rounded-lg bg-indigo-50 px-2 py-0.5 font-mono text-[10px] font-bold text-indigo-700">
                          {u.role}
                        </span>
                      </td>
                      <td className="px-4 py-3">
                        <span
                          className={cn(
                            'rounded-full px-2 py-0.5 text-[10px] font-bold',
                            u.status === 'ACTIVE'
                              ? 'bg-emerald-100 text-emerald-800'
                              : 'bg-red-100 text-red-700',
                          )}
                        >
                          {u.status}
                        </span>
                      </td>
                      <td className="px-4 py-3 text-right">
                        <RowSettingsMenu
                          compact
                          label="Cài đặt"
                          ariaLabel={`Thao tác nhân sự ${u.fullName}`}
                          items={[
                            {
                              key: 'inspect-iam',
                              label: 'Xem chi tiết hồ sơ IAM',
                              description: 'Quyền RBAC, thông tin liên hệ & lịch sử',
                              icon: Eye,
                              tone: 'indigo',
                              onClick: () => onInspectUser(u),
                            },
                            {
                              key: 'copy-email',
                              label: 'Copy Email công vụ',
                              description: u.email,
                              icon: Copy,
                              tone: 'default',
                              onClick: () => {
                                void navigator.clipboard.writeText(u.email);
                              },
                            },
                          ]}
                        />
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>

          <TablePagination
            currentPage={memberPage}
            pageSize={memberPageSize}
            totalItems={filteredMembers.length}
            onPageChange={setMemberPage}
            onPageSizeChange={setMemberPageSize}
            itemName="nhân sự"
          />
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
          <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs space-y-3">
            <h3 className="text-sm font-bold text-slate-900">
              Phiếu Yêu cầu Định biên ({deptReqs.length})
            </h3>
            {deptReqs.length === 0 ? (
              <p className="rounded-xl border border-dashed border-slate-200 py-8 text-center text-xs text-slate-400">
                Phòng ban chưa có yêu cầu định biên nào.
              </p>
            ) : (
              deptReqs.map((req) => (
                <div key={req.id} className="rounded-xl border border-slate-200 p-3.5 text-xs">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-bold text-slate-900">
                      #{req.id} · {req.title}
                    </span>
                    <span className="rounded-md bg-slate-100 px-2 py-0.5 font-mono text-[10px] font-bold text-slate-700">
                      {req.status}
                    </span>
                  </div>
                  <p className="mt-1 text-[11px] text-slate-500">
                    Người đề xuất: {req.requestedBy} · Định biên: {req.filledCount}/{req.headcount}{' '}
                    · {req.salaryRange}
                  </p>
                </div>
              ))
            )}
          </div>

          <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs space-y-3">
            <h3 className="text-sm font-bold text-slate-900">
              Chiến dịch Tuyển dụng Liên kết ({deptJobs.length})
            </h3>
            {deptJobs.length === 0 ? (
              <p className="rounded-xl border border-dashed border-slate-200 py-8 text-center text-xs text-slate-400">
                Chưa có chiến dịch Job nào thuộc phòng ban này.
              </p>
            ) : (
              deptJobs.map((job) => (
                <div
                  key={job.id}
                  className="flex items-center justify-between gap-3 rounded-xl border border-slate-200 p-3.5 text-xs hover:bg-slate-50/70"
                >
                  <div>
                    <p className="font-bold text-slate-900">
                      #{job.id} {job.title}
                    </p>
                    <p className="mt-0.5 text-[11px] text-slate-500">
                      Trạng thái: <strong>{job.status}</strong> · Tuyển{' '}
                      <span className="font-mono font-bold">
                        {job.filledCount}/{job.headcount}
                      </span>{' '}
                      · Ngưỡng đậu {job.passScoreThreshold.toFixed(2)}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => onOpenJobDetail(job.id)}
                    className="inline-flex cursor-pointer items-center gap-1 rounded-xl bg-indigo-600 px-3 py-1.5 text-[11px] font-bold text-white hover:bg-indigo-500 shrink-0"
                  >
                    Chi tiết Job
                    <ChevronRight className="h-3.5 w-3.5" />
                  </button>
                </div>
              ))
            )}
          </div>
        </div>
      )}
    </MotionSection>
  );
};

// =========================================================================
// 2. JOB CAMPAIGN DETAIL VIEW (Master -> Detail cho admin-governance)
// =========================================================================
export const JobCampaignDetailView: React.FC<{
  job: JobItem;
  store: AtsPersistentState;
  onBack: () => void;
  onOpenCandidate360: (candidateId: number) => void;
  onOpenOfferApproval: (payload: {
    id: number;
    fullName: string;
    jobTitle: string;
    dept: string;
    salary: string;
  }) => void;
}> = ({ job, store, onBack, onOpenCandidate360, onOpenOfferApproval }) => {
  const [search, setSearch] = useState('');
  const [appliedSearch, setAppliedSearch] = useState('');
  const [stageFilter, setStageFilter] = useState<'ALL' | StageCode>('ALL');
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);

  const jobCandidates = useMemo(
    () => store.candidates.filter((c) => c.jobId === job.id),
    [store.candidates, job.id],
  );

  const filtered = useMemo(() => {
    const q = appliedSearch.trim().toLowerCase();
    return jobCandidates.filter((c) => {
      if (stageFilter !== 'ALL' && c.stageCode !== stageFilter) return false;
      if (!q) return true;
      return (
        c.fullName.toLowerCase().includes(q) ||
        c.email.toLowerCase().includes(q) ||
        c.phone.includes(q)
      );
    });
  }, [jobCandidates, appliedSearch, stageFilter]);

  const paginated = useMemo(() => {
    const start = (page - 1) * pageSize;
    return filtered.slice(start, start + pageSize);
  }, [filtered, page, pageSize]);

  return (
    <MotionSection className="space-y-5">
      {/* Breadcrumb + Back */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white px-5 py-3.5 shadow-2xs">
        <div className="flex items-center gap-2 text-xs">
          <button
            type="button"
            onClick={onBack}
            className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl border border-slate-200 bg-slate-50 px-3 py-1.5 font-bold text-slate-700 hover:bg-slate-100 transition-all active:scale-95"
          >
            <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
            Quay lại Danh sách
          </button>
          <ChevronRight className="h-3.5 w-3.5 text-slate-400" aria-hidden="true" />
          <span className="font-semibold text-slate-500">Giám sát Chiến dịch</span>
          <ChevronRight className="h-3.5 w-3.5 text-slate-400" aria-hidden="true" />
          <span className="font-extrabold text-indigo-700">
            #{job.id} {job.title}
          </span>
        </div>

        <button
          type="button"
          onClick={() => exportRankingToCsv(job, jobCandidates, job.criteria)}
          className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl border border-emerald-200 bg-emerald-50 px-3.5 py-1.5 text-xs font-bold text-emerald-800 hover:bg-emerald-100 transition-all active:scale-95"
        >
          <FileSpreadsheet className="h-3.5 w-3.5 text-emerald-600" aria-hidden="true" />
          Xuất Ranking CSV
        </button>
      </div>

      {/* Luminous Campaign Header */}
      <RoleHeroBanner gradientClassName="bg-gradient-to-br from-slate-700 via-slate-800 to-sky-800">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <div className="flex items-center gap-2">
              <span className="rounded-lg bg-white/15 px-2.5 py-0.5 font-mono text-[10px] font-bold uppercase">
                {job.status}
              </span>
              <span className="text-xs text-sky-200">Phòng {job.department}</span>
            </div>
            <h2 className="mt-2 text-2xl font-black tracking-tight">{job.title}</h2>
            <p className="mt-1 max-w-2xl text-xs text-slate-200">{job.requirements}</p>
          </div>

          <StaggerGrid className="grid grid-cols-3 gap-2.5 text-center">
            <StaggerItem className="rounded-2xl border border-white/20 bg-white/10 px-4 py-2.5">
              <p className="text-[10px] font-bold text-sky-200 uppercase">Định biên</p>
              <p className="font-mono text-xl font-black tabular-nums">
                {job.filledCount}/{job.headcount}
              </p>
            </StaggerItem>
            <StaggerItem className="rounded-2xl border border-white/20 bg-white/10 px-4 py-2.5">
              <p className="text-[10px] font-bold text-sky-200 uppercase">Ngưỡng đậu</p>
              <p className="font-mono text-xl font-black tabular-nums">
                {job.passScoreThreshold.toFixed(2)}
              </p>
            </StaggerItem>
            <StaggerItem className="rounded-2xl border border-white/20 bg-white/10 px-4 py-2.5">
              <p className="text-[10px] font-bold text-sky-200 uppercase">Ứng viên</p>
              <p className="font-mono text-xl font-black tabular-nums">
                <AnimatedNumber value={jobCandidates.length} />
              </p>
            </StaggerItem>
          </StaggerGrid>
        </div>

        {/* Criteria summary chips */}
        <div className="mt-4 flex flex-wrap gap-2 border-t border-white/20 pt-3">
          {job.criteria.map((c) => (
            <span
              key={c.id}
              className="rounded-xl bg-white/15 px-3 py-1 font-mono text-[11px] font-bold text-white"
            >
              {c.name}: {c.weightPercent}% {c.isKnockout ? '(Điểm liệt)' : ''}
            </span>
          ))}
        </div>
      </RoleHeroBanner>

      {/* Candidates Table inside Job Detail */}
      <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2.5">
          <div className="flex flex-wrap items-center gap-2">
            <div className="relative w-60">
              <Search className="pointer-events-none absolute top-1/2 left-3 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
              <input
                type="text"
                value={search}
                onChange={(e) => {
                  setSearch(e.target.value);
                  setAppliedSearch(e.target.value);
                  setPage(1);
                }}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    setAppliedSearch(search.trim());
                    setPage(1);
                  }
                }}
                placeholder="Tìm ứng viên trong chiến dịch..."
                className="w-full rounded-2xl border border-slate-200 bg-slate-50/70 py-1.5 pr-7 pl-8 text-xs focus:border-amber-400 focus:bg-white focus:outline-none focus:ring-2 focus:ring-amber-400/25"
              />
              {search && (
                <button
                  type="button"
                  onClick={() => {
                    setSearch('');
                    setAppliedSearch('');
                    setPage(1);
                  }}
                  className="absolute top-1/2 right-2 -translate-y-1/2 cursor-pointer text-slate-400"
                >
                  <X className="h-3 w-3" />
                </button>
              )}
            </div>

            <button
              type="button"
              onClick={() => {
                setAppliedSearch(search.trim());
                setPage(1);
              }}
              className="inline-flex cursor-pointer items-center gap-1 rounded-2xl bg-amber-500 px-3 py-1.5 text-xs font-extrabold text-slate-950 shadow-xs hover:bg-amber-400"
            >
              <Search className="h-3.5 w-3.5" />
              Tìm kiếm
            </button>

            <ModernSelect<'ALL' | StageCode>
              value={stageFilter}
              onChange={(val) => {
                setStageFilter(val);
                setPage(1);
              }}
              options={[
                { value: 'ALL', label: `Mọi vòng (${jobCandidates.length})` },
                { value: 'APPLIED', label: 'APPLIED' },
                { value: 'SCREENING', label: 'SCREENING' },
                { value: 'TEST', label: 'TEST' },
                { value: 'INTERVIEW', label: 'INTERVIEW' },
                { value: 'OFFER', label: 'OFFER' },
                { value: 'HIRED', label: 'HIRED' },
                { value: 'REJECTED', label: 'REJECTED' },
              ]}
              triggerClassName="rounded-2xl py-1.5 text-xs"
            />

            {(appliedSearch.trim() !== '' || stageFilter !== 'ALL') && (
              <button
                type="button"
                onClick={() => {
                  setSearch('');
                  setAppliedSearch('');
                  setStageFilter('ALL');
                  setPage(1);
                }}
                className="inline-flex cursor-pointer items-center gap-1 rounded-xl border border-amber-200 bg-amber-50 px-2.5 py-1.5 text-xs font-bold text-amber-800 hover:bg-amber-100"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                Đặt lại
              </button>
            )}
          </div>
        </div>

        <div className="overflow-x-auto rounded-xl border border-slate-200">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-slate-200 bg-slate-50 text-[11px] font-bold text-slate-600 uppercase">
              <tr>
                <th className="px-4 py-3">Ứng viên</th>
                <th className="px-4 py-3">Vòng</th>
                <th className="px-4 py-3">Thẩm định CV</th>
                <th className="px-4 py-3">Điểm tổng (S)</th>
                <th className="px-4 py-3 text-right">Thao tác</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {paginated.length === 0 ? (
                <tr>
                  <td colSpan={5} className="py-10 text-center text-xs text-slate-500">
                    Chưa có ứng viên nào khớp với bộ lọc hiện tại.
                  </td>
                </tr>
              ) : (
                paginated.map((cand) => {
                  const m = computeCandidateMetrics(cand, job.criteria);
                  return (
                    <tr key={cand.id} className="hover:bg-slate-50/70">
                      <td className="px-4 py-3">
                        <p className="font-bold text-slate-900">{cand.fullName}</p>
                        <p className="text-[11px] text-slate-500">{cand.email}</p>
                      </td>
                      <td className="px-4 py-3">
                        <span className="rounded-md bg-slate-100 px-2 py-0.5 font-mono text-[10px] font-bold text-slate-700">
                          {cand.stageCode}
                        </span>
                      </td>
                      <td className="px-4 py-3 text-[11px]">
                        {cand.cvReview ? (
                          <span className="font-mono font-bold text-blue-700">
                            {cand.cvReview.decision} ({cand.cvReview.fitScore.toFixed(1)}/5)
                          </span>
                        ) : (
                          <span className="text-slate-400">Chưa đánh giá</span>
                        )}
                      </td>
                      <td className="px-4 py-3 font-mono font-bold tabular-nums">
                        {m.allSubmitted && m.overallScore !== null
                          ? m.overallScore.toFixed(2)
                          : `Blind (${m.submittedCount}/${m.panelSize})`}
                      </td>
                      <td className="px-4 py-3 text-right">
                        <RowSettingsMenu
                          compact
                          label="Cài đặt"
                          ariaLabel={`Thao tác ứng viên ${cand.fullName}`}
                          items={[
                            {
                              key: '360',
                              label: 'Xem Hồ sơ 360°',
                              description: 'CV PDF, lịch sử chuyển vòng & phiếu chấm',
                              icon: Eye,
                              tone: 'indigo',
                              onClick: () => onOpenCandidate360(cand.id),
                            },
                            ...(cand.stageCode === 'OFFER' && !cand.offerApprovedByHm
                              ? ([
                                  {
                                    key: 'approve-offer',
                                    label: 'Phê duyệt Offer',
                                    description: 'Ký duyệt đặc cách đề nghị nhận việc',
                                    icon: CheckCircle2,
                                    tone: 'emerald',
                                    dividerBefore: true,
                                    onClick: () =>
                                      onOpenOfferApproval({
                                        id: cand.id,
                                        fullName: cand.fullName,
                                        jobTitle: job.title,
                                        dept: job.department,
                                        salary:
                                          cand.offerSalary || job.salaryRange || 'Theo thỏa thuận',
                                      }),
                                  },
                                ] satisfies RowActionItem[])
                              : []),
                          ]}
                        />
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>

        <TablePagination
          currentPage={page}
          pageSize={pageSize}
          totalItems={filtered.length}
          onPageChange={setPage}
          onPageSizeChange={setPageSize}
          itemName="ứng viên"
        />
      </div>
    </MotionSection>
  );
};

// =========================================================================
// 3. USER DETAIL INSPECTOR DIALOG (AnimatedSpringDialog)
// =========================================================================
export const UserDetailDialog: React.FC<{
  user: AccountUser | null;
  store: AtsPersistentState;
  isSelf: boolean;
  onClose: () => void;
  onEditUser: (u: AccountUser) => void;
  onToggleStatus: (u: AccountUser) => void;
}> = ({ user, store, isSelf, onClose, onEditUser, onToggleStatus }) => {
  const userLogs = useMemo(() => {
    if (!user) return [];
    return store.auditLogs
      .filter((l) => l.actorName.toLowerCase() === user.fullName.toLowerCase())
      .slice(0, 8);
  }, [user, store.auditLogs]);

  const assignedInterviewsCount = useMemo(() => {
    if (!user) return 0;
    return store.candidates.filter((c) =>
      c.sheets.some((s) => s.interviewerId === user.id),
    ).length;
  }, [user, store.candidates]);

  const roleMeta = user ? ROLE_META[user.role] : null;

  return (
    <AnimatedSpringDialog
      open={Boolean(user)}
      onOpenChange={(next) => !next && onClose()}
      title={user ? `Hồ sơ IAM Chi tiết — ${user.fullName}` : ''}
      subtitle={user ? `${user.email} · Strict Role: ${user.role}` : ''}
      maxWidthClass="max-w-2xl"
    >
      {user && roleMeta && (
        <div className="space-y-4 text-xs">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 rounded-2xl border border-slate-200 bg-slate-50/70 p-4">
            <div className="space-y-1.5">
              <p className="flex items-center gap-1.5 text-slate-600">
                <Mail className="h-3.5 w-3.5 text-indigo-600" />
                Email: <strong className="font-mono text-slate-900">{user.email}</strong>
              </p>
              <p className="flex items-center gap-1.5 text-slate-600">
                <Phone className="h-3.5 w-3.5 text-indigo-600" />
                SĐT: <strong className="font-mono text-slate-900">{user.phone}</strong>
              </p>
              <p className="flex items-center gap-1.5 text-slate-600">
                <Building2 className="h-3.5 w-3.5 text-indigo-600" />
                Phòng ban: <strong className="text-slate-900">{user.department}</strong>
              </p>
            </div>
            <div className="space-y-1.5">
              <p className="flex items-center gap-1.5 text-slate-600">
                <ShieldCheck className="h-3.5 w-3.5 text-indigo-600" />
                Portal cố định: <strong className="text-indigo-700">{roleMeta.portalTitle}</strong>
              </p>
              <p className="flex items-center gap-1.5 text-slate-600">
                <Activity className="h-3.5 w-3.5 text-indigo-600" />
                Hồ sơ đang chấm: <strong className="font-mono">{assignedInterviewsCount}</strong>
              </p>
              <p className="flex items-center gap-1.5 text-slate-600">
                Trạng thái:{' '}
                <span
                  className={cn(
                    'rounded-full px-2 py-0.5 text-[10px] font-bold',
                    user.status === 'ACTIVE'
                      ? 'bg-emerald-100 text-emerald-800'
                      : 'bg-red-100 text-red-700',
                  )}
                >
                  {user.status}
                </span>
              </p>
            </div>
          </div>

          <div className="space-y-2">
            <p className="font-bold text-slate-800">
              Hoạt động Audit gần đây ({userLogs.length} bản ghi):
            </p>
            {userLogs.length === 0 ? (
              <p className="rounded-xl border border-dashed border-slate-200 py-6 text-center text-slate-400">
                Tài khoản chưa phát sinh bản ghi nhật ký kiểm toán nào.
              </p>
            ) : (
              <div className="max-h-52 space-y-1.5 overflow-y-auto pr-1">
                {userLogs.map((log) => (
                  <div
                    key={log.id}
                    className="rounded-xl border border-slate-200 bg-white px-3 py-2"
                  >
                    <div className="flex items-center justify-between gap-2 text-[10px] font-mono text-slate-500">
                      <span className="font-bold text-slate-800">{log.action}</span>
                      <span>{log.time}</span>
                    </div>
                    <p className="mt-0.5 text-[11px] text-slate-600">{log.detail}</p>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="flex flex-wrap justify-end gap-2 border-t border-slate-100 pt-3">
            <button
              type="button"
              onClick={() => {
                onClose();
                onEditUser(user);
              }}
              className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl bg-indigo-600 px-3.5 py-2 font-bold text-white hover:bg-indigo-500"
            >
              <KeyRound className="h-3.5 w-3.5" />
              Sửa thông tin & Đổi Role
            </button>
            {!isSelf && (
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onToggleStatus(user);
                }}
                className={cn(
                  'inline-flex cursor-pointer items-center gap-1.5 rounded-xl px-3.5 py-2 font-bold text-white',
                  user.status === 'ACTIVE'
                    ? 'bg-amber-600 hover:bg-amber-500'
                    : 'bg-emerald-600 hover:bg-emerald-500',
                )}
              >
                {user.status === 'ACTIVE' ? (
                  <>
                    <Lock className="h-3.5 w-3.5" />
                    Khóa tài khoản
                  </>
                ) : (
                  <>
                    <Unlock className="h-3.5 w-3.5" />
                    Mở khóa tài khoản
                  </>
                )}
              </button>
            )}
          </div>
        </div>
      )}
    </AnimatedSpringDialog>
  );
};

// =========================================================================
// 4. AUDIT EVENT INSPECTOR DIALOG (AnimatedSpringDialog)
// =========================================================================
export const AuditLogDetailDialog: React.FC<{
  log: AuditLogEntry | null;
  onClose: () => void;
}> = ({ log, onClose }) => {
  const [copied, setCopied] = useState(false);

  return (
    <AnimatedSpringDialog
      open={Boolean(log)}
      onOpenChange={(next) => !next && onClose()}
      title={log ? `Chi tiết Sự kiện Kiểm toán — ${log.action}` : ''}
      subtitle={log ? `Event ID #${log.id} · Thời điểm ${log.time}` : ''}
      maxWidthClass="max-w-xl"
    >
      {log && (
        <div className="space-y-4 text-xs">
          <div className="grid grid-cols-2 gap-3 rounded-2xl border border-slate-200 bg-slate-50 p-3.5">
            <div>
              <p className="text-[10px] font-bold text-slate-400 uppercase">Người thực hiện</p>
              <p className="mt-0.5 font-bold text-slate-900">{log.actorName}</p>
            </div>
            <div>
              <p className="text-[10px] font-bold text-slate-400 uppercase">Vai trò RBAC</p>
              <p className="mt-0.5 font-mono font-bold text-indigo-700">{log.actorRole}</p>
            </div>
            <div>
              <p className="text-[10px] font-bold text-slate-400 uppercase">Mã hành động</p>
              <p className="mt-0.5 font-mono font-bold text-slate-900">{log.action}</p>
            </div>
            <div>
              <p className="text-[10px] font-bold text-slate-400 uppercase">Thời gian ghi nhận</p>
              <p className="mt-0.5 flex items-center gap-1 font-mono text-slate-700">
                <Clock className="h-3 w-3" />
                {log.time}
              </p>
            </div>
          </div>

          <div>
            <p className="mb-1.5 font-bold text-slate-800">Payload mô tả chi tiết:</p>
            <div className="rounded-xl border border-slate-200 bg-white p-3.5 leading-relaxed text-slate-700">
              {log.detail}
            </div>
          </div>

          <div>
            <div className="mb-1.5 flex items-center justify-between">
              <p className="font-bold text-slate-800">JSON Audit Record:</p>
              <button
                type="button"
                onClick={() => {
                  void navigator.clipboard.writeText(JSON.stringify(log, null, 2));
                  setCopied(true);
                  setTimeout(() => setCopied(false), 1500);
                }}
                className="inline-flex cursor-pointer items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1 text-[11px] font-bold text-slate-700 hover:bg-slate-50"
              >
                {copied ? <Check className="h-3 w-3 text-emerald-600" /> : <Copy className="h-3 w-3" />}
                {copied ? 'Đã copy JSON' : 'Copy JSON'}
              </button>
            </div>
            <pre className="overflow-x-auto rounded-xl border border-slate-200 bg-slate-50 p-3 font-mono text-[11px] text-slate-700">
              {JSON.stringify(log, null, 2)}
            </pre>
          </div>
        </div>
      )}
    </AnimatedSpringDialog>
  );
};
