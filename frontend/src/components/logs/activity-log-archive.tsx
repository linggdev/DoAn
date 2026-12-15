import {
  Activity,
  Briefcase,
  Check,
  Clock,
  Copy,
  Download,
  Eye,
  FileCode,
  Filter,
  GitCommitHorizontal,
  Mail,
  RotateCcw,
  ScrollText,
  Search,
  ShieldCheck,
  Trash2,
  UserCheck,
  X,
} from 'lucide-react';
import React, { useMemo, useState } from 'react';
import { UserRole } from '@/components/animate-ui/animated-sidebar';
import { AnimatedSpringDialog } from '@/components/animate-ui/guard-dialog';
import { ModernSelect } from '@/components/animate-ui/modern-select';
import { RoleHeroBanner } from '@/components/animate-ui/motion-primitives';
import { RowActionItem, RowSettingsMenu } from '@/components/animate-ui/row-settings-menu';
import { TablePagination } from '@/components/animate-ui/table-pagination';
import {
  AccountUser,
  AtsPersistentState,
  CandidateCardData,
  EmailOutboxItem,
  JobItem,
} from '@/lib/store';
import { cn } from '@/lib/utils';

export type LogArchiveScope = 'ADMIN' | 'HR' | 'HIRING_MANAGER';
export type LogSourceKind = 'ALL' | 'SYSTEM' | 'PIPELINE' | 'EMAIL';
export type LogCategoryKind = 'ALL' | 'IAM' | 'JOB' | 'PIPELINE' | 'EVAL' | 'EMAIL';

export interface UnifiedLogRecord {
  uid: string;
  rawId: number;
  source: Exclude<LogSourceKind, 'ALL'>;
  category: Exclude<LogCategoryKind, 'ALL'>;
  time: string;
  action: string;
  actionLabel: string;
  actorName: string;
  actorRole: string;
  detail: string;
  department?: string;
  jobId?: number;
  jobTitle?: string;
  candidateId?: number;
  candidateName?: string;
  metadata?: Record<string, string | number | boolean | string[] | undefined>;
}

export interface ActivityLogArchiveProps {
  scope: LogArchiveScope;
  currentUser: AccountUser;
  store: AtsPersistentState;
  department?: string;
  onOpenCandidate360?: (candidateId: number) => void;
  onRequestClearLogs?: () => void;
  appendAudit?: (action: string, detail: string) => void;
}

const IAM_RESTRICTED_TOKENS = [
  'USER',
  'ROLE',
  'DEPT',
  'BACKUP',
  'RESET',
  'CLEAR_AUDIT',
  'EXPORT_AUDIT',
  'OVERRIDE',
];

const EMAIL_CATEGORY_LABELS: Record<EmailOutboxItem['category'], string> = {
  APPLY_CONFIRM: 'Xác nhận nộp hồ sơ',
  INTERVIEW_ICS: 'Mời phỏng vấn (.ics)',
  OFFER_APPROVED: 'Duyệt đề nghị Offer',
  HIRED: 'Thông báo trúng tuyển',
  AUTO_CLOSED: 'Đóng vị trí tự động',
};

function classifyAuditCategory(action: string): Exclude<LogCategoryKind, 'ALL'> {
  const upper = action.toUpperCase();
  if (
    upper.includes('USER') ||
    upper.includes('ROLE') ||
    upper.includes('DEPT') ||
    upper.includes('BACKUP') ||
    upper.includes('CLEAR_AUDIT') ||
    upper.includes('EXPORT_AUDIT') ||
    upper.includes('OVERRIDE')
  ) {
    return 'IAM';
  }
  if (upper.includes('SCORECARD') || upper.includes('CALIBRAT')) {
    return 'EVAL';
  }
  if (
    upper.includes('STAGE') ||
    upper.includes('OFFER') ||
    upper.includes('HIRE') ||
    upper.includes('REJECT') ||
    upper.includes('SCHEDULE') ||
    upper.includes('INTERVIEW') ||
    upper.includes('APPLY')
  ) {
    return 'PIPELINE';
  }
  return 'JOB';
}

function isRestrictedIamAudit(action: string): boolean {
  const upper = action.toUpperCase();
  return IAM_RESTRICTED_TOKENS.some((tok) => upper.includes(tok));
}

function resolveCandidateJobMap(
  jobs: JobItem[],
  candidates: CandidateCardData[],
): {
  jobById: Map<number, JobItem>;
  candById: Map<number, CandidateCardData>;
} {
  return {
    jobById: new Map(jobs.map((j) => [j.id, j])),
    candById: new Map(candidates.map((c) => [c.id, c])),
  };
}

/**
 * Trang Kho Lưu Trữ Nhật Ký Cụ Thể (Unified RBAC Activity Log Archive).
 * Tổng hợp 3 luồng nhật ký (Kiểm toán hệ thống, Chuyển vòng hồ sơ, Email thông báo)
 * và tự động giới hạn phạm vi dữ liệu theo đúng vai trò (Admin / HR / Hiring Manager).
 */
export const ActivityLogArchive: React.FC<ActivityLogArchiveProps> = ({
  scope,
  currentUser,
  store,
  department,
  onOpenCandidate360,
  onRequestClearLogs,
  appendAudit,
}) => {
  const [sourceFilter, setSourceFilter] = useState<LogSourceKind>('ALL');
  const [categoryFilter, setCategoryFilter] = useState<LogCategoryKind>('ALL');
  const [roleFilter, setRoleFilter] = useState<'ALL' | UserRole>('ALL');
  const [jobFilter, setJobFilter] = useState<'ALL' | number>('ALL');
  const [searchInput, setSearchInput] = useState('');
  const [appliedSearch, setAppliedSearch] = useState('');
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);
  const [inspectingRecord, setInspectingRecord] = useState<UnifiedLogRecord | null>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [bannerMessage, setBannerMessage] = useState<string | null>(null);

  const hmDept = department || currentUser.department;

  const notifyBanner = (msg: string) => {
    setBannerMessage(msg);
    setTimeout(() => setBannerMessage(null), 3500);
  };

  // Build unified scoped log timeline from all 3 sources
  const scopedRecords = useMemo<UnifiedLogRecord[]>(() => {
    const { jobById, candById } = resolveCandidateJobMap(store.jobs, store.candidates);
    const deptJobs = store.jobs.filter((j) => j.department === hmDept);
    const deptJobIds = new Set(deptJobs.map((j) => j.id));
    const deptReqIds = new Set(
      store.requisitions.filter((r) => r.department === hmDept).map((r) => r.id),
    );
    const deptCandIds = new Set(
      store.candidates.filter((c) => deptJobIds.has(c.jobId)).map((c) => c.id),
    );

    const records: UnifiedLogRecord[] = [];

    // 1. System & Audit Logs
    for (const log of store.auditLogs) {
      if (scope !== 'ADMIN' && isRestrictedIamAudit(log.action)) {
        continue;
      }

      // Match context job/department when possible
      const matchedJob = store.jobs.find(
        (j) =>
          log.detail.includes(`#${j.id}`) ||
          log.detail.toLowerCase().includes(j.title.toLowerCase()),
      );
      const matchedCand = store.candidates.find((c) =>
        log.detail.toLowerCase().includes(c.fullName.toLowerCase()),
      );
      const inferredDept =
        matchedJob?.department ||
        (matchedCand ? jobById.get(matchedCand.jobId)?.department : undefined);

      if (scope === 'HIRING_MANAGER') {
        const inDeptByJob = matchedJob ? deptJobIds.has(matchedJob.id) : false;
        const inDeptByCand = matchedCand ? deptCandIds.has(matchedCand.id) : false;
        const inDeptByReq = Array.from(deptReqIds).some((rid) => log.detail.includes(`#${rid}`));
        const inDeptByName =
          Boolean(hmDept) && log.detail.toLowerCase().includes(hmDept.toLowerCase());
        const bySelf = log.actorName === currentUser.fullName;

        if (!inDeptByJob && !inDeptByCand && !inDeptByReq && !inDeptByName && !bySelf) {
          continue;
        }
      }

      records.push({
        uid: `sys-${log.id}`,
        rawId: log.id,
        source: 'SYSTEM',
        category: classifyAuditCategory(log.action),
        time: log.time,
        action: log.action,
        actionLabel: 'Sự kiện hệ thống',
        actorName: log.actorName,
        actorRole: log.actorRole,
        detail: log.detail,
        department: inferredDept,
        jobId: matchedJob?.id ?? matchedCand?.jobId,
        jobTitle: matchedJob?.title ?? (matchedCand ? jobById.get(matchedCand.jobId)?.title : undefined),
        candidateId: matchedCand?.id,
        candidateName: matchedCand?.fullName,
      });
    }

    // 2. Candidate Stage Transition Logs
    for (const cand of store.candidates) {
      const job = jobById.get(cand.jobId);
      if (scope === 'HIRING_MANAGER' && job?.department !== hmDept) {
        continue;
      }

      for (const stLog of cand.logs) {
        const transitionText = stLog.fromStageCode
          ? `${stLog.fromStageCode} → ${stLog.toStageCode}`
          : `Nộp hồ sơ → ${stLog.toStageCode}`;

        records.push({
          uid: `pipe-${cand.id}-${stLog.id}`,
          rawId: stLog.id,
          source: 'PIPELINE',
          category: 'PIPELINE',
          time: stLog.createdAt,
          action: transitionText,
          actionLabel: 'Chuyển vòng ứng viên',
          actorName: stLog.actorName,
          actorRole: stLog.actorRole,
          detail: `[${cand.fullName} · ${job?.title ?? 'Vị trí tuyển dụng'}] ${stLog.note}`,
          department: job?.department,
          jobId: cand.jobId,
          jobTitle: job?.title,
          candidateId: cand.id,
          candidateName: cand.fullName,
          metadata: {
            fromStage: stLog.fromStageCode ?? 'Khởi tạo',
            toStage: stLog.toStageCode,
          },
        });
      }
    }

    // 3. Automated Email & .ics Calendar Outbox Logs
    for (const mail of store.emailOutbox) {
      const linkedCand = mail.candidateId ? candById.get(mail.candidateId) : undefined;
      const linkedJob = linkedCand ? jobById.get(linkedCand.jobId) : undefined;

      if (scope === 'HIRING_MANAGER') {
        const inDeptByJob = linkedJob?.department === hmDept;
        const inDeptBySubject =
          Boolean(hmDept) &&
          deptJobs.some((j) => mail.subject.toLowerCase().includes(j.title.toLowerCase()));
        if (!inDeptByJob && !inDeptBySubject) {
          continue;
        }
      }

      records.push({
        uid: `mail-${mail.id}`,
        rawId: mail.id,
        source: 'EMAIL',
        category: 'EMAIL',
        time: mail.sentAt,
        action: EMAIL_CATEGORY_LABELS[mail.category] || mail.category,
        actionLabel: mail.hasIcsAttachment ? 'Email kèm lịch .ics' : 'Email tự động',
        actorName: mail.toEmails.join(', '),
        actorRole: 'EMAIL_OUTBOX',
        detail: `${mail.subject} — ${mail.bodyPreview}`,
        department: linkedJob?.department,
        jobId: linkedCand?.jobId,
        jobTitle: linkedJob?.title,
        candidateId: linkedCand?.id,
        candidateName: linkedCand?.fullName,
        metadata: {
          recipients: mail.toEmails,
          hasIcs: Boolean(mail.hasIcsAttachment),
          category: mail.category,
        },
      });
    }

    return records.sort((a, b) => b.time.localeCompare(a.time));
  }, [store.auditLogs, store.candidates, store.emailOutbox, store.jobs, store.requisitions, scope, hmDept, currentUser.fullName]);

  // Available jobs dropdown respecting scope
  const scopedJobs = useMemo(
    () =>
      scope === 'HIRING_MANAGER'
        ? store.jobs.filter((j) => j.department === hmDept)
        : store.jobs,
    [store.jobs, scope, hmDept],
  );

  // Filtered rows
  const filteredRecords = useMemo(() => {
    const q = appliedSearch.trim().toLowerCase();
    return scopedRecords.filter((rec) => {
      if (sourceFilter !== 'ALL' && rec.source !== sourceFilter) return false;
      if (categoryFilter !== 'ALL' && rec.category !== categoryFilter) return false;
      if (roleFilter !== 'ALL' && rec.actorRole !== roleFilter) return false;
      if (jobFilter !== 'ALL' && rec.jobId !== jobFilter) return false;
      if (!q) return true;
      return (
        rec.action.toLowerCase().includes(q) ||
        rec.actorName.toLowerCase().includes(q) ||
        rec.detail.toLowerCase().includes(q) ||
        (rec.candidateName || '').toLowerCase().includes(q) ||
        (rec.jobTitle || '').toLowerCase().includes(q) ||
        rec.time.toLowerCase().includes(q)
      );
    });
  }, [scopedRecords, sourceFilter, categoryFilter, roleFilter, jobFilter, appliedSearch]);

  const paginatedRecords = useMemo(() => {
    const start = (page - 1) * pageSize;
    return filteredRecords.slice(start, start + pageSize);
  }, [filteredRecords, page, pageSize]);

  const sourceCounts = useMemo(
    () => ({
      all: scopedRecords.length,
      system: scopedRecords.filter((r) => r.source === 'SYSTEM').length,
      pipeline: scopedRecords.filter((r) => r.source === 'PIPELINE').length,
      email: scopedRecords.filter((r) => r.source === 'EMAIL').length,
    }),
    [scopedRecords],
  );

  const hasActiveFilter =
    sourceFilter !== 'ALL' ||
    categoryFilter !== 'ALL' ||
    roleFilter !== 'ALL' ||
    jobFilter !== 'ALL' ||
    appliedSearch.trim() !== '';

  const resetAllFilters = () => {
    setSourceFilter('ALL');
    setCategoryFilter('ALL');
    setRoleFilter('ALL');
    setJobFilter('ALL');
    setSearchInput('');
    setAppliedSearch('');
    setPage(1);
  };

  const handleExportCsv = () => {
    const headers = [
      'Thoi Gian',
      'Nguon Nhat Ky',
      'Nhom Su Kien',
      'Hanh Dong',
      'Tac Nhan / Nguoi Nhan',
      'Vai Tro',
      'Phong Ban',
      'Vi Tri Tuyen Dung',
      'Ung Vien',
      'Chi Tiet',
    ];
    const rows = filteredRecords.map((r) =>
      [
        `"${r.time}"`,
        r.source,
        r.category,
        `"${r.action.replace(/"/g, '""')}"`,
        `"${r.actorName.replace(/"/g, '""')}"`,
        r.actorRole,
        `"${(r.department || '').replace(/"/g, '""')}"`,
        `"${(r.jobTitle || '').replace(/"/g, '""')}"`,
        `"${(r.candidateName || '').replace(/"/g, '""')}"`,
        `"${r.detail.replace(/"/g, '""')}"`,
      ].join(','),
    );
    const csv = '\uFEFF' + [headers.join(','), ...rows].join('\r\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `ATS_Activity_Logs_${scope}_${new Date().toISOString().slice(0, 10)}.csv`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
    appendAudit?.('EXPORT_LOG_CSV', `${currentUser.fullName} xuất ${filteredRecords.length} bản ghi nhật ký ra CSV`);
    notifyBanner(`Đã xuất ${filteredRecords.length} bản ghi nhật ký ra tệp CSV!`);
  };

  const handleExportJson = () => {
    const json = JSON.stringify(filteredRecords, null, 2);
    const blob = new Blob([json], { type: 'application/json;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `ATS_Activity_Logs_${scope}_${new Date().toISOString().slice(0, 10)}.json`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
    appendAudit?.('EXPORT_LOG_JSON', `${currentUser.fullName} xuất ${filteredRecords.length} bản ghi nhật ký ra JSON`);
    notifyBanner(`Đã xuất ${filteredRecords.length} bản ghi nhật ký ra tệp JSON!`);
  };

  const scopeHeaderInfo =
    scope === 'ADMIN'
      ? {
        title: 'Kho Lưu Trữ Nhật Ký Toàn Hệ Thống',
        subtitle:
          'Lưu trữ đầy đủ mọi dấu vết thao tác quản trị, phân quyền, chuyển vòng ứng viên, chấm điểm và thông báo email.',
        badge: 'Phạm vi: Toàn hệ thống',
        bannerGradient: 'from-slate-700 via-slate-800 to-sky-800',
      }
      : scope === 'HR'
        ? {
            title: 'Kho Lưu Trữ Nhật Ký Nghiệp Vụ Tuyển Dụng',
            subtitle:
              'Theo dõi toàn bộ lịch sử chuyển vòng ứng viên, xếp lịch phỏng vấn, gửi email tự động và thao tác chiến dịch tuyển dụng.',
            badge: 'Phạm vi: Điều phối Tuyển dụng',
            bannerGradient: 'from-blue-700 via-sky-700 to-cyan-700',
          }
        : {
          title: `Nhật Ký Hoạt Động Phòng Ban (${hmDept})`,
          subtitle: `Theo dõi chi tiết lịch sử đề xuất định biên, duyệt Offer, hiệu chuẩn và biến động ứng viên thuộc phòng ${hmDept}.`,
          badge: `Phạm vi: Phòng ${hmDept}`,
          bannerGradient: 'from-emerald-600 via-teal-600 to-cyan-600',
        };

  return (
    <div className="space-y-5">
      {bannerMessage && (
        <div className="flex items-center justify-between rounded-2xl border border-emerald-200 bg-emerald-50 px-4 py-2.5 text-xs font-bold text-emerald-900 shadow-xs">
          <span>{bannerMessage}</span>
          <button
            type="button"
            onClick={() => setBannerMessage(null)}
            className="cursor-pointer rounded-lg p-1 text-emerald-700 hover:bg-emerald-100"
          >
            <X className="h-3.5 w-3.5" aria-hidden="true" />
          </button>
        </div>
      )}

      {/* ROLE-SPECIFIC EXECUTIVE HEADER BANNER */}
      <RoleHeroBanner gradientClassName={cn('bg-gradient-to-br', scopeHeaderInfo.bannerGradient)}>
        <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
          <div className="max-w-2xl space-y-2">
            <div className="flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center gap-1.5 rounded-xl border border-white/20 bg-white/10 px-3 py-1 font-mono text-[10px] font-extrabold text-white uppercase tracking-wide backdrop-blur-xs">
                <ScrollText className="h-3.5 w-3.5 text-amber-300" aria-hidden="true" />
                KHO LƯU TRỮ NHẬT KÝ HOẠT ĐỘNG
              </span>
              <span className="inline-flex items-center gap-1 rounded-xl border border-white/20 bg-white/10 px-3 py-1 text-[11px] font-semibold text-white backdrop-blur-xs">
                <ShieldCheck className="h-3.5 w-3.5 text-emerald-300" aria-hidden="true" />
                {scopeHeaderInfo.badge}
              </span>
            </div>
            <h2 className="text-lg font-black tracking-tight sm:text-xl">{scopeHeaderInfo.title}</h2>
            <p className="text-xs leading-relaxed text-slate-200/95">{scopeHeaderInfo.subtitle}</p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5 shrink-0">
            <button
              type="button"
              onClick={handleExportCsv}
              className="inline-flex cursor-pointer items-center gap-1.5 rounded-2xl border border-white/25 bg-white/12 px-3.5 py-2 text-xs font-bold text-white backdrop-blur-xs transition-all hover:bg-white/20 active:scale-95"
            >
              <Download className="h-3.5 w-3.5" aria-hidden="true" />
              Xuất Log (.CSV)
            </button>
            <button
              type="button"
              onClick={handleExportJson}
              className="inline-flex cursor-pointer items-center gap-1.5 rounded-2xl border border-white/25 bg-white/12 px-3.5 py-2 text-xs font-bold text-white backdrop-blur-xs transition-all hover:bg-white/20 active:scale-95"
            >
              <FileCode className="h-3.5 w-3.5" aria-hidden="true" />
              Xuất Log (.JSON)
            </button>
            {scope === 'ADMIN' && onRequestClearLogs && (
              <button
                type="button"
                onClick={onRequestClearLogs}
                className="inline-flex cursor-pointer items-center gap-1.5 rounded-2xl bg-amber-400 px-3.5 py-2 text-xs font-extrabold text-slate-950 shadow-sm transition-all hover:bg-amber-300 active:scale-95"
              >
                <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                Khởi tạo phiên mới
              </button>
            )}
          </div>
        </div>
      </RoleHeroBanner>

      {/* 4 INTERACTIVE STREAM SUMMARY CARDS */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        {[
          {
            id: 'ALL' as const,
            label: 'Tất cả luồng nhật ký',
            count: sourceCounts.all,
            sub: 'Tổng hợp toàn kho lưu trữ',
            icon: ScrollText,
            iconTone: 'bg-indigo-50 text-indigo-600 border-indigo-200',
          },
          {
            id: 'SYSTEM' as const,
            label: 'Nhật ký hệ thống',
            count: sourceCounts.system,
            sub: 'Thao tác định biên, Job, chấm điểm',
            icon: Activity,
            iconTone: 'bg-sky-50 text-sky-700 border-sky-200',
          },
          {
            id: 'PIPELINE' as const,
            label: 'Chuyển vòng ứng viên',
            count: sourceCounts.pipeline,
            sub: 'Lịch sử qua từng vòng tuyển dụng',
            icon: GitCommitHorizontal,
            iconTone: 'bg-emerald-50 text-emerald-600 border-emerald-200',
          },
          {
            id: 'EMAIL' as const,
            label: 'Email & Lịch phỏng vấn',
            count: sourceCounts.email,
            sub: 'Thông báo tự động & lịch mời .ics',
            icon: Mail,
            iconTone: 'bg-sky-50 text-sky-600 border-sky-200',
          },
        ].map((card) => {
          const Icon = card.icon;
          const active = sourceFilter === card.id;
          return (
            <button
              key={card.id}
              type="button"
              onClick={() => {
                setSourceFilter(card.id);
                setPage(1);
              }}
              className={cn(
                'cursor-pointer rounded-2xl border p-4 text-left transition-all',
                active
                  ? 'border-amber-400 bg-amber-50/70 shadow-xs ring-1 ring-amber-400/40'
                  : 'border-slate-200/90 bg-white hover:bg-slate-50',
              )}
            >
              <div className="flex items-center justify-between gap-2">
                <span className="text-[11px] font-bold text-slate-600">{card.label}</span>
                <span className={cn('rounded-xl border p-1.5', card.iconTone)}>
                  <Icon className="h-3.5 w-3.5" />
                </span>
              </div>
              <p className="mt-2 font-mono text-2xl font-black text-slate-900">{card.count}</p>
              <p className="mt-0.5 text-[11px] text-slate-500">{card.sub}</p>
            </button>
          );
        })}
      </div>

      {/* MAIN ARCHIVE TABLE PANEL */}
      <div className="rounded-3xl border border-slate-200/90 bg-white p-5 shadow-xs space-y-4">
        {/* Search + Multi-Dimensional Filters */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-4">
          <div className="flex flex-wrap items-center gap-2">
            <div className="relative">
              <Search className="pointer-events-none absolute top-1/2 left-3 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
              <input
                type="text"
                value={searchInput}
                onChange={(e) => {
                  setSearchInput(e.target.value);
                  setAppliedSearch(e.target.value);
                  setPage(1);
                }}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.preventDefault();
                    setAppliedSearch(searchInput);
                    setPage(1);
                  }
                }}
                placeholder="Tìm ứng viên, người thực hiện, nội dung log..."
                className="w-60 sm:w-72 rounded-2xl border border-slate-200/90 bg-white py-2 pr-8 pl-9 text-xs shadow-2xs transition-all focus:border-amber-400 focus:outline-none focus:ring-2 focus:ring-amber-400/20"
              />
              {searchInput && (
                <button
                  type="button"
                  onClick={() => {
                    setSearchInput('');
                    setAppliedSearch('');
                    setPage(1);
                  }}
                  className="absolute top-1/2 right-2.5 -translate-y-1/2 cursor-pointer rounded-full p-0.5 text-slate-400 hover:bg-slate-100 hover:text-slate-600"
                  title="Xóa tìm kiếm"
                >
                  <X className="h-3 w-3" />
                </button>
              )}
            </div>

            <button
              type="button"
              onClick={() => {
                setAppliedSearch(searchInput);
                setPage(1);
              }}
              className="inline-flex cursor-pointer items-center gap-1.5 rounded-2xl bg-amber-500 px-4 py-2 text-xs font-extrabold text-slate-950 shadow-sm shadow-amber-500/20 transition-all hover:bg-amber-400 active:scale-95"
            >
              <Search className="h-3.5 w-3.5" />
              Tìm kiếm
            </button>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <ModernSelect<LogSourceKind>
              value={sourceFilter}
              onChange={(val) => {
                setSourceFilter(val);
                setPage(1);
              }}
              options={[
                { value: 'ALL', label: 'Mọi luồng log' },
                { value: 'SYSTEM', label: 'Nhật ký hệ thống', badge: String(sourceCounts.system), badgeColor: 'bg-sky-50 text-sky-700' },
                { value: 'PIPELINE', label: 'Chuyển vòng hồ sơ', badge: String(sourceCounts.pipeline), badgeColor: 'bg-emerald-50 text-emerald-700' },
                { value: 'EMAIL', label: 'Email & Lịch hẹn', badge: String(sourceCounts.email), badgeColor: 'bg-sky-50 text-sky-700' },
              ]}
              icon={ScrollText}
              triggerClassName="rounded-2xl"
            />

            <ModernSelect<LogCategoryKind>
              value={categoryFilter}
              onChange={(val) => {
                setCategoryFilter(val);
                setPage(1);
              }}
              options={[
                { value: 'ALL', label: 'Mọi nhóm nghiệp vụ' },
                ...(scope === 'ADMIN'
                  ? [{ value: 'IAM' as const, label: 'Tài khoản & Bảo mật', badge: 'IAM', badgeColor: 'bg-amber-50 text-amber-800' }]
                  : []),
                { value: 'JOB', label: 'Định biên & Vị trí', badge: 'Job', badgeColor: 'bg-blue-50 text-blue-800' },
                { value: 'PIPELINE', label: 'Quy trình & Offer', badge: 'Luồng', badgeColor: 'bg-emerald-50 text-emerald-800' },
                { value: 'EVAL', label: 'Chấm điểm & Hiệu chuẩn', badge: 'Đánh giá', badgeColor: 'bg-teal-50 text-teal-800' },
                { value: 'EMAIL', label: 'Thông báo Email', badge: 'Email', badgeColor: 'bg-sky-50 text-sky-800' },
              ]}
              icon={Filter}
              triggerClassName="rounded-2xl"
            />

            <ModernSelect<'ALL' | number>
              value={jobFilter}
              onChange={(val) => {
                setJobFilter(val === 'ALL' ? 'ALL' : Number(val));
                setPage(1);
              }}
              options={[
                { value: 'ALL', label: 'Tất cả vị trí tuyển dụng' },
                ...scopedJobs.map((j) => ({
                  value: j.id,
                  label: j.title,
                })),
              ]}
              icon={Briefcase}
              triggerClassName="rounded-2xl"
            />

            <ModernSelect<'ALL' | UserRole>
              value={roleFilter}
              onChange={(val) => {
                setRoleFilter(val);
                setPage(1);
              }}
              options={[
                { value: 'ALL', label: 'Mọi vai trò thực hiện' },
                ...(scope === 'ADMIN'
                  ? [{ value: 'ADMIN' as const, label: 'Quản trị viên (ADMIN)' }]
                  : []),
                { value: 'HIRING_MANAGER', label: 'Trưởng bộ phận (HM)' },
                { value: 'HR', label: 'Chuyên viên Nhân sự (HR)' },
                { value: 'INTERVIEWER', label: 'Giám khảo Hội đồng' },
                { value: 'CANDIDATE', label: 'Ứng viên' },
              ]}
              icon={UserCheck}
              triggerClassName="rounded-2xl"
            />

            {hasActiveFilter && (
              <button
                type="button"
                onClick={resetAllFilters}
                className="inline-flex cursor-pointer items-center gap-1 rounded-2xl border border-amber-300 bg-amber-50 px-3 py-2 text-xs font-bold text-amber-900 transition-all hover:bg-amber-100"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                Đặt lại
              </button>
            )}
          </div>
        </div>

        {/* Archive Table */}
        <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50 text-[11px] font-bold text-slate-600 uppercase">
                  <th className="px-4 py-3">Thời gian</th>
                  <th className="px-4 py-3">Nguồn &amp; Nhóm</th>
                  <th className="px-4 py-3">Hành động / Sự kiện</th>
                  <th className="px-4 py-3">Người thực hiện / Nhận</th>
                  <th className="px-4 py-3">Ngữ cảnh &amp; Nội dung chi tiết</th>
                  <th className="px-4 py-3 text-right">Thao tác</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {paginatedRecords.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="px-6 py-12 text-center text-xs text-slate-500">
                      <ScrollText className="mx-auto mb-2 h-8 w-8 text-slate-300" />
                      <p className="font-semibold text-slate-700">
                        Không có bản ghi nhật ký nào khớp với điều kiện lọc hiện tại.
                      </p>
                      {hasActiveFilter && (
                        <button
                          type="button"
                          onClick={resetAllFilters}
                          className="mt-2 inline-flex cursor-pointer items-center gap-1 font-bold text-indigo-600 hover:underline"
                        >
                          <RotateCcw className="h-3 w-3" />
                          Xóa bộ lọc để xem toàn bộ
                        </button>
                      )}
                    </td>
                  </tr>
                ) : (
                  paginatedRecords.map((rec) => {
                    const rowItems: RowActionItem[] = [
                      {
                        key: 'view',
                        label: 'Xem chi tiết bản ghi',
                        description: 'Mở khung kiểm tra đầy đủ thông tin log',
                        icon: Eye,
                        tone: 'indigo',
                        onClick: () => setInspectingRecord(rec),
                      },
                      {
                        key: 'copy',
                        label: copiedId === rec.uid ? 'Đã sao chép!' : 'Sao chép nội dung log',
                        description: 'Copy dữ liệu bản ghi vào clipboard',
                        icon: copiedId === rec.uid ? Check : Copy,
                        tone: 'default',
                        onClick: () => {
                          void navigator.clipboard.writeText(JSON.stringify(rec, null, 2));
                          setCopiedId(rec.uid);
                          setTimeout(() => setCopiedId(null), 1500);
                        },
                      },
                      {
                        key: 'filter-actor',
                        label: `Lọc theo "${rec.actorName}"`,
                        description: 'Chỉ xem các hoạt động liên quan đến đối tượng này',
                        icon: Filter,
                        tone: 'amber',
                        onClick: () => {
                          setSearchInput(rec.actorName);
                          setAppliedSearch(rec.actorName);
                          setPage(1);
                        },
                      },
                    ];

                    if (rec.candidateId && onOpenCandidate360) {
                      rowItems.push({
                        key: 'cand-360',
                        label: `Mở Hồ sơ: ${rec.candidateName || 'Ứng viên'}`,
                        description: 'Xem toàn cảnh hồ sơ & lịch sử đánh giá',
                        icon: UserCheck,
                        tone: 'emerald',
                        dividerBefore: true,
                        onClick: () => onOpenCandidate360(rec.candidateId!),
                      });
                    }

                    return (
                      <tr key={rec.uid} className="transition-colors hover:bg-slate-50/80">
                        <td className="px-4 py-3 whitespace-nowrap font-mono text-[11px] text-slate-500">
                          <div className="flex items-center gap-1.5">
                            <Clock className="h-3 w-3 text-slate-400" />
                            <span>{rec.time}</span>
                          </div>
                        </td>
                        <td className="px-4 py-3 whitespace-nowrap">
                          <div className="flex items-center gap-1.5">
                            <span
                              className={cn(
                                'rounded-lg px-2 py-0.5 text-[10px] font-bold',
                                rec.source === 'SYSTEM' && 'bg-sky-100 text-sky-800',
                                rec.source === 'PIPELINE' && 'bg-emerald-100 text-emerald-800',
                                rec.source === 'EMAIL' && 'bg-sky-100 text-sky-800',
                              )}
                            >
                              {rec.source === 'SYSTEM'
                                ? 'Hệ thống'
                                : rec.source === 'PIPELINE'
                                  ? 'Vòng tuyển'
                                  : 'Email'}
                            </span>
                            <span className="rounded bg-slate-100 px-1.5 py-0.5 font-mono text-[10px] font-semibold text-slate-600">
                              {rec.category}
                            </span>
                          </div>
                        </td>
                        <td className="px-4 py-3 whitespace-nowrap">
                          <span className="rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1 font-mono text-[11px] font-bold text-slate-800">
                            {rec.action}
                          </span>
                        </td>
                        <td className="px-4 py-3 whitespace-nowrap">
                          <p className="font-bold text-slate-900 max-w-[200px] truncate" title={rec.actorName}>
                            {rec.actorName}
                          </p>
                          <p className="text-[10px] font-mono text-slate-500">{rec.actorRole}</p>
                        </td>
                        <td className="px-4 py-3 max-w-md">
                          <p className="text-slate-700 leading-relaxed line-clamp-2" title={rec.detail}>
                            {rec.detail}
                          </p>
                          {(rec.jobTitle || rec.department) && (
                            <p className="mt-1 text-[10px] font-semibold text-slate-500">
                              {rec.department ? `Phòng ${rec.department}` : ''}
                              {rec.department && rec.jobTitle ? ' · ' : ''}
                              {rec.jobTitle ?? ''}
                            </p>
                          )}
                        </td>
                        <td className="px-4 py-3 text-right whitespace-nowrap">
                          <RowSettingsMenu
                            compact
                            accent={
                              scope === 'HIRING_MANAGER'
                                ? 'emerald'
                                : scope === 'HR'
                                  ? 'blue'
                                  : 'indigo'
                            }
                            label="Cài đặt"
                            ariaLabel={`Thao tác bản ghi nhật ký ${rec.uid}`}
                            items={rowItems}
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
            totalItems={filteredRecords.length}
            onPageChange={setPage}
            onPageSizeChange={(sz) => {
              setPageSize(sz);
              setPage(1);
            }}
            itemName="bản ghi nhật ký"
          />
        </div>
      </div>

      {/* ISOLATED LOG DETAIL MODAL */}
      <AnimatedSpringDialog
        open={Boolean(inspectingRecord)}
        onOpenChange={(open) => !open && setInspectingRecord(null)}
        title={inspectingRecord ? `Chi Tiết Bản Ghi Nhật Ký — ${inspectingRecord.action}` : ''}
        subtitle={
          inspectingRecord
            ? `${inspectingRecord.actionLabel} · Thời điểm ghi nhận: ${inspectingRecord.time}`
            : ''
        }
        maxWidthClass="max-w-xl"
      >
        {inspectingRecord && (
          <div className="space-y-4 text-xs">
            <div className="grid grid-cols-2 gap-3 rounded-2xl border border-slate-200 bg-slate-50 p-3.5">
              <div>
                <p className="text-[10px] font-bold text-slate-400 uppercase">Nguồn dữ liệu</p>
                <p className="mt-0.5 font-bold text-slate-900">
                  {inspectingRecord.actionLabel} ({inspectingRecord.category})
                </p>
              </div>
              <div>
                <p className="text-[10px] font-bold text-slate-400 uppercase">Thời gian ghi nhận</p>
                <p className="mt-0.5 font-mono font-semibold text-slate-700">
                  {inspectingRecord.time}
                </p>
              </div>
              <div>
                <p className="text-[10px] font-bold text-slate-400 uppercase">Người thực hiện / Nhận</p>
                <p className="mt-0.5 font-bold text-slate-900">{inspectingRecord.actorName}</p>
              </div>
              <div>
                <p className="text-[10px] font-bold text-slate-400 uppercase">Vai trò / Kênh</p>
                <p className="mt-0.5 font-mono font-bold text-indigo-700">
                  {inspectingRecord.actorRole}
                </p>
              </div>
              {inspectingRecord.department && (
                <div>
                  <p className="text-[10px] font-bold text-slate-400 uppercase">Phòng ban</p>
                  <p className="mt-0.5 font-semibold text-slate-800">{inspectingRecord.department}</p>
                </div>
              )}
              {inspectingRecord.jobTitle && (
                <div>
                  <p className="text-[10px] font-bold text-slate-400 uppercase">Vị trí liên quan</p>
                  <p className="mt-0.5 font-semibold text-slate-800">{inspectingRecord.jobTitle}</p>
                </div>
              )}
            </div>

            <div>
              <p className="mb-1.5 font-bold text-slate-800">Nội dung sự kiện đầy đủ:</p>
              <div className="rounded-2xl border border-slate-200 bg-white p-3.5 leading-relaxed text-slate-700">
                {inspectingRecord.detail}
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-3">
              {inspectingRecord.candidateId && onOpenCandidate360 ? (
                <button
                  type="button"
                  onClick={() => {
                    const cid = inspectingRecord.candidateId!;
                    setInspectingRecord(null);
                    onOpenCandidate360(cid);
                  }}
                  className="inline-flex cursor-pointer items-center gap-1.5 rounded-2xl border border-emerald-200 bg-emerald-50 px-3.5 py-2 font-bold text-emerald-800 hover:bg-emerald-100"
                >
                  <UserCheck className="h-3.5 w-3.5" />
                  Mở Hồ sơ 360° ({inspectingRecord.candidateName})
                </button>
              ) : (
                <span />
              )}

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    void navigator.clipboard.writeText(JSON.stringify(inspectingRecord, null, 2));
                    setCopiedId(inspectingRecord.uid);
                    setTimeout(() => setCopiedId(null), 1500);
                  }}
                  className="inline-flex cursor-pointer items-center gap-1.5 rounded-2xl border border-slate-200 bg-white px-3.5 py-2 font-semibold text-slate-700 hover:bg-slate-50"
                >
                  {copiedId === inspectingRecord.uid ? (
                    <Check className="h-3.5 w-3.5 text-emerald-600" />
                  ) : (
                    <Copy className="h-3.5 w-3.5" />
                  )}
                  {copiedId === inspectingRecord.uid ? 'Đã sao chép' : 'Sao chép dữ liệu'}
                </button>
                <button
                  type="button"
                  onClick={() => setInspectingRecord(null)}
                  className="cursor-pointer rounded-2xl bg-indigo-600 px-4 py-2 font-bold text-white hover:bg-indigo-500"
                >
                  Đóng
                </button>
              </div>
            </div>
          </div>
        )}
      </AnimatedSpringDialog>
    </div>
  );
};
