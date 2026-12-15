import * as Slider from '@radix-ui/react-slider';
import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  Award,
  BookOpen,
  Calendar,
  Check,
  CheckCircle2,
  ClipboardCheck,
  Clock,
  Download,
  Eye,
  EyeOff,
  FileText,
  Filter,
  HelpCircle,
  Info,
  Lock,
  Mail,
  MessageSquare,
  Phone,
  RotateCcw,
  Scale,
  Search,
  Send,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
  Unlock,
  UserCheck,
  Video,
  X,
} from 'lucide-react';
import React, { useEffect, useMemo, useState } from 'react';
import { AnimatedAccordion, AnimatedTabsList } from '@/components/animate-ui/animated-tabs';
import { AnimatedSpringDialog } from '@/components/animate-ui/guard-dialog';
import { ModernSelect } from '@/components/animate-ui/modern-select';
import { RowActionItem, RowSettingsMenu } from '@/components/animate-ui/row-settings-menu';
import { AnimatedScoreTicker } from '@/components/animate-ui/score-ticker';
import { TablePagination } from '@/components/animate-ui/table-pagination';
import {
  AccountUser,
  CandidateCardData,
  computeCandidateMetrics,
  CriterionDef,
  downloadIcsFile,
  evaluateCvProfile,
  InterviewEvalSheet,
  JobItem,
  RecommendationType,
} from '@/lib/store';
import { cn } from '@/lib/utils';

interface EvaluationStudioProps {
  currentUser: AccountUser;
  jobTitle: string;
  jobDescription?: string;
  job?: JobItem;
  passThreshold: number;
  criteria: CriterionDef[];
  candidates: CandidateCardData[];
  selectedCandidateId: number;
  onSelectCandidate: (id: number) => void;
  onUpdateSheetScore: (
    candidateId: number,
    interviewerId: number,
    criterionId: number,
    score: number,
  ) => void;
  onUpdateSheetCriterionComment: (
    candidateId: number,
    interviewerId: number,
    criterionId: number,
    comment: string,
  ) => void;
  onUpdateSheetMeta: (
    candidateId: number,
    interviewerId: number,
    recommendation: RecommendationType,
    overallComment: string,
  ) => void;
  onSubmitSheet: (candidateId: number, interviewerId: number) => void;
}

const SCORE_PRESETS: { value: number; label: string; short: string; colorClass: string }[] = [
  {
    value: 1.0,
    label: '1.0 — Kém (Điểm liệt)',
    short: '1.0 Kém',
    colorClass: 'border-red-300 bg-red-50 text-red-700 hover:bg-red-100',
  },
  {
    value: 2.0,
    label: '2.0 — Cần cải thiện',
    short: '2.0 Yếu',
    colorClass: 'border-orange-300 bg-orange-50 text-orange-800 hover:bg-orange-100',
  },
  {
    value: 3.0,
    label: '3.0 — Đạt yêu cầu',
    short: '3.0 Đạt',
    colorClass: 'border-sky-300 bg-sky-50 text-sky-800 hover:bg-sky-100',
  },
  {
    value: 3.5,
    label: '3.5 — Khá tốt',
    short: '3.5 Khá',
    colorClass: 'border-blue-300 bg-blue-50 text-blue-800 hover:bg-blue-100',
  },
  {
    value: 4.0,
    label: '4.0 — Tốt / Vượt chuẩn',
    short: '4.0 Tốt',
    colorClass: 'border-indigo-300 bg-indigo-50 text-indigo-800 hover:bg-indigo-100',
  },
  {
    value: 4.5,
    label: '4.5 — Rất xuất sắc',
    short: '4.5 Rất tốt',
    colorClass: 'border-violet-300 bg-violet-50 text-violet-800 hover:bg-violet-100',
  },
  {
    value: 5.0,
    label: '5.0 — Xuất sắc đỉnh cao',
    short: '5.0 Xuất sắc',
    colorClass: 'border-emerald-300 bg-emerald-50 text-emerald-800 hover:bg-emerald-100',
  },
];

const QUICK_COMMENT_SNIPPETS = [
  'Nắm vững kiến thức nền tảng & trả lời mạch lạc',
  'Kinh nghiệm thực chiến tốt, giải quyết tình huống nhanh',
  'Tư duy hệ thống rõ ràng, phù hợp văn hóa đội ngũ',
  'Cần đào tạo thêm về độ sâu kiến trúc quy mô lớn',
  'Chưa đáp ứng kỳ vọng cốt lõi của tiêu chí này',
];

export const EvaluationStudioView: React.FC<EvaluationStudioProps> = ({
  currentUser,
  jobTitle,
  jobDescription,
  job,
  passThreshold,
  criteria,
  candidates,
  selectedCandidateId,
  onSelectCandidate,
  onUpdateSheetScore,
  onUpdateSheetCriterionComment,
  onUpdateSheetMeta,
  onSubmitSheet,
}) => {
  const [leftPaneTab, setLeftPaneTab] = useState<string>('pdf');
  const [studioSearch, setStudioSearch] = useState<string>('');
  const [studioStatusFilter, setStudioStatusFilter] = useState<
    'ALL' | 'PENDING' | 'SUBMITTED' | 'UNLOCKED'
  >('ALL');
  const [queuePage, setQueuePage] = useState<number>(1);
  const [queuePageSize, setQueuePageSize] = useState<number>(10);
  const [workspaceOpen, setWorkspaceOpen] = useState<boolean>(false);
  const [observerSheetId, setObserverSheetId] = useState<number | null>(null);

  useEffect(() => {
    setWorkspaceOpen(false);
    setQueuePage(1);
    setObserverSheetId(null);
  }, [jobTitle]);

  // Isolated Modals State
  const [confirmSubmitOpen, setConfirmSubmitOpen] = useState<boolean>(false);
  const [questionGuideOpen, setQuestionGuideOpen] = useState<boolean>(false);

  // Filter candidates in studio queue
  const filteredCandidates = useMemo(() => {
    return candidates.filter((c) => {
      if (studioSearch.trim()) {
        const q = studioSearch.toLowerCase().trim();
        const matchName = c.fullName.toLowerCase().includes(q);
        const matchEmail = c.email.toLowerCase().includes(q);
        const matchExp = c.experience.toLowerCase().includes(q);
        if (!matchName && !matchEmail && !matchExp) return false;
      }

      if (studioStatusFilter !== 'ALL') {
        const ownSheet = c.sheets.find(
          (s) =>
            s.interviewerId === currentUser.id ||
            s.interviewerEmail.toLowerCase() === currentUser.email.toLowerCase(),
        );
        const m = computeCandidateMetrics(c, criteria);

        if (studioStatusFilter === 'PENDING') {
          if (ownSheet ? ownSheet.submitted : m.allSubmitted) return false;
        }
        if (studioStatusFilter === 'SUBMITTED') {
          if (ownSheet ? !ownSheet.submitted : m.submittedCount === 0) return false;
        }
        if (studioStatusFilter === 'UNLOCKED' && !m.allSubmitted) return false;
      }

      return true;
    });
  }, [candidates, studioSearch, studioStatusFilter, currentUser, criteria]);

  const queueSummary = useMemo(() => {
    let pending = 0;
    let submitted = 0;
    let unlocked = 0;
    for (const c of candidates) {
      const ownSheet = c.sheets.find(
        (s) =>
          s.interviewerId === currentUser.id ||
          s.interviewerEmail.toLowerCase() === currentUser.email.toLowerCase(),
      );
      const m = computeCandidateMetrics(c, criteria);
      if (ownSheet ? !ownSheet.submitted : !m.allSubmitted) pending += 1;
      if (ownSheet ? ownSheet.submitted : m.submittedCount > 0) submitted += 1;
      if (m.allSubmitted) unlocked += 1;
    }
    return { total: candidates.length, pending, submitted, unlocked };
  }, [candidates, currentUser, criteria]);

  const paginatedQueueCandidates = useMemo(() => {
    const start = (queuePage - 1) * queuePageSize;
    return filteredCandidates.slice(start, start + queuePageSize);
  }, [filteredCandidates, queuePage, queuePageSize]);

  const openWorkspaceForCandidate = (candidateId: number, tab: string = 'pdf') => {
    onSelectCandidate(candidateId);
    setLeftPaneTab(tab);
    setObserverSheetId(null);
    setWorkspaceOpen(true);
  };

  const evalCandidate =
    filteredCandidates.find((c) => c.id === selectedCandidateId) ??
    candidates.find((c) => c.id === selectedCandidateId) ??
    filteredCandidates[0] ??
    candidates[0];

  const evalMetrics = useMemo(() => {
    if (!evalCandidate) {
      return {
        allSubmitted: false,
        weightSumValid: true,
        submittedCount: 0,
        panelSize: 0,
        overallScore: null,
        hasVarianceAlert: false,
        isDisqualified: false,
        hasMissingScores: false,
        perCriterion: [],
      };
    }
    return computeCandidateMetrics(evalCandidate, criteria);
  }, [evalCandidate, criteria]);

  const mySheet: InterviewEvalSheet | undefined = useMemo(() => {
    if (!evalCandidate) return undefined;
    return evalCandidate.sheets.find(
      (s) =>
        s.interviewerId === currentUser.id ||
        s.interviewerEmail.toLowerCase() === currentUser.email.toLowerCase(),
    );
  }, [evalCandidate, currentUser]);

  const isAssignedInterviewer = Boolean(mySheet);

  // Blind Evaluation Guard (D10, S4.5–S4.7):
  // - Người phỏng vấn chỉ thấy/chấm phiếu của chính mình trước khi đủ 100%.
  // - HR/HM/Admin KHÔNG ĐƯỢC thấy bất kỳ điểm/nhận xét nào của giám khảo trước khi đủ 100%.
  const activeSheet: InterviewEvalSheet | undefined = useMemo(() => {
    if (!evalCandidate) return undefined;
    if (mySheet) return mySheet;
    if (evalMetrics.allSubmitted) {
      return (
        evalCandidate.sheets.find((s) => s.interviewerId === observerSheetId) ??
        evalCandidate.sheets[0]
      );
    }
    return undefined;
  }, [evalCandidate, mySheet, evalMetrics.allSubmitted, observerSheetId]);

  const livePreviewScore = useMemo(() => {
    if (!activeSheet || criteria.length === 0) return 3.0;
    const weightSum = criteria.reduce((acc, c) => acc + c.weightPercent, 0);
    if (weightSum !== 100) return 0;
    let weightedHalfSum = 0;
    for (const c of criteria) {
      const val = activeSheet.scores[c.id] ?? 3.0;
      weightedHalfSum += c.weightPercent * Math.round(val * 2);
    }
    return Math.round(weightedHalfSum / 2) / 100;
  }, [activeSheet, criteria]);

  const liveKnockoutTriggered = useMemo(() => {
    if (!activeSheet) return false;
    return criteria.some((c) => c.isKnockout && (activeSheet.scores[c.id] ?? 3.0) <= 1.5);
  }, [activeSheet, criteria]);

  const cvAnalysis = useMemo(() => {
    if (!evalCandidate) return null;
    const syntheticJob =
      job ??
      (criteria.length > 0
        ? {
            title: jobTitle,
            description: jobDescription ?? '',
            criteria,
          }
        : undefined);
    return evaluateCvProfile(evalCandidate, syntheticJob);
  }, [evalCandidate, job, jobTitle, jobDescription, criteria]);

  if (!evalCandidate) {
    return (
      <div className="rounded-3xl border border-dashed border-slate-300 bg-white p-10 text-center text-xs text-slate-500 shadow-xs">
        <ClipboardCheck className="mx-auto mb-2 h-8 w-8 text-slate-400" />
        <p className="text-sm font-bold text-slate-800">
          Hiện chưa có ứng viên nào trong danh sách chấm điểm của vị trí này
        </p>
        <p className="mt-1 text-slate-500">
          Khi bộ phận Nhân sự xếp lịch phỏng vấn và phân công hội đồng, hồ sơ ứng viên sẽ xuất hiện tại đây.
        </p>
      </div>
    );
  }

  // HR chỉ được xem theo Blind Policy, không được chấm thay hội đồng
  const isReadOnly = !isAssignedInterviewer || Boolean(activeSheet?.submitted);
  const currentUserIsPanelist = candidates.some((c) =>
    c.sheets.some(
      (s) =>
        s.interviewerId === currentUser.id ||
        s.interviewerEmail.toLowerCase() === currentUser.email.toLowerCase(),
    ),
  );
  const activeCandidateIdx = filteredCandidates.findIndex((c) => c.id === evalCandidate.id);

  return (
    <div className="space-y-5">
      {/* =====================================================================
          STEP 1: QUEUE TABLE VIEW (MẶC ĐỊNH) — CHỌN THAO TÁC ĐỂ MỞ STUDIO
         ===================================================================== */}
      {!workspaceOpen ? (
        <div className="rounded-3xl border border-slate-200/90 bg-white p-5 shadow-xs space-y-4">
          {/* Row 1: Section Title (Left) & Actions + Mode Badge (Right) */}
          <div className="flex flex-col gap-3 border-b border-slate-100 pb-4 lg:flex-row lg:items-center lg:justify-between">
            <div className="min-w-0">
              <h3 className="flex items-center gap-2 text-base font-extrabold text-slate-900">
                <ClipboardCheck className="h-5 w-5 shrink-0 text-violet-600" />
                <span>Hàng Đợi Chấm Điểm &amp; Thẩm Định Hội Đồng</span>
              </h3>
              <p className="mt-0.5 text-xs text-slate-500">
                Vị trí đang theo dõi: <strong className="text-slate-800">{jobTitle}</strong> · Ngưỡng điểm qua vòng:{' '}
                <strong className="font-mono text-emerald-700">{passThreshold.toFixed(1)} / 5.0</strong>. Bấm thao tác tương ứng trên từng ứng viên để mở không gian CV &amp; phiếu chấm 2 màn hình.
              </p>
            </div>

            <div className="flex shrink-0 flex-wrap items-center gap-2 text-xs">
              <button
                type="button"
                onClick={() => setQuestionGuideOpen(true)}
                className="inline-flex cursor-pointer items-center gap-1.5 rounded-2xl border border-violet-200 bg-violet-50/80 px-3.5 py-2 text-xs font-bold text-violet-800 shadow-2xs transition-all hover:bg-violet-100 active:scale-95"
              >
                <BookOpen className="h-3.5 w-3.5 text-violet-600" />
                Bộ Câu Hỏi Gợi Ý Theo Barem
              </button>

              {currentUserIsPanelist ? (
                <span className="inline-flex items-center gap-1.5 rounded-2xl bg-violet-100 px-3.5 py-2 font-bold text-violet-900 ring-1 ring-violet-300">
                  <UserCheck className="h-3.5 w-3.5 text-violet-700" />
                  Giám khảo: {currentUser.fullName}
                </span>
              ) : (
                <span className="inline-flex items-center gap-1.5 rounded-2xl bg-amber-50 px-3.5 py-2 font-bold text-amber-900 ring-1 ring-amber-300">
                  <Lock className="h-3.5 w-3.5 text-amber-600" />
                  Chế độ Quan sát ({currentUser.role}) — Bảo mật hội đồng
                </span>
              )}
            </div>
          </div>

          {/* Summary Quick-Filter Chips */}
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => {
                setStudioStatusFilter('ALL');
                setQueuePage(1);
              }}
              className={cn(
                'inline-flex cursor-pointer items-center gap-1.5 rounded-2xl border px-3 py-1.5 text-xs font-bold transition-all',
                studioStatusFilter === 'ALL'
                  ? 'border-violet-300 bg-violet-50 text-violet-800 shadow-2xs'
                  : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50',
              )}
            >
              <span>Tất cả ứng viên</span>
              <span className="rounded-lg bg-white/90 px-1.5 py-0.5 font-mono text-[11px] font-extrabold text-slate-700 ring-1 ring-slate-200/70">
                {queueSummary.total}
              </span>
            </button>

            <button
              type="button"
              onClick={() => {
                setStudioStatusFilter('PENDING');
                setQueuePage(1);
              }}
              className={cn(
                'inline-flex cursor-pointer items-center gap-1.5 rounded-2xl border px-3 py-1.5 text-xs font-bold transition-all',
                studioStatusFilter === 'PENDING'
                  ? 'border-amber-300 bg-amber-100 text-amber-900 shadow-2xs'
                  : 'border-amber-200/70 bg-amber-50/60 text-amber-800 hover:bg-amber-50',
              )}
            >
              <Clock className="h-3.5 w-3.5 text-amber-600" />
              <span>{currentUserIsPanelist ? 'Chờ tôi chấm' : 'Đang chấm hội đồng'}</span>
              <span className="rounded-lg bg-white px-1.5 py-0.5 font-mono text-[11px] font-extrabold text-amber-800 ring-1 ring-amber-200/70">
                {queueSummary.pending}
              </span>
            </button>

            <button
              type="button"
              onClick={() => {
                setStudioStatusFilter('UNLOCKED');
                setQueuePage(1);
              }}
              className={cn(
                'inline-flex cursor-pointer items-center gap-1.5 rounded-2xl border px-3 py-1.5 text-xs font-bold transition-all',
                studioStatusFilter === 'UNLOCKED'
                  ? 'border-emerald-300 bg-emerald-100 text-emerald-900 shadow-2xs'
                  : 'border-emerald-200/70 bg-emerald-50/60 text-emerald-800 hover:bg-emerald-50',
              )}
            >
              <Unlock className="h-3.5 w-3.5 text-emerald-600" />
              <span>Đã mở khóa 100% Hội đồng</span>
              <span className="rounded-lg bg-white px-1.5 py-0.5 font-mono text-[11px] font-extrabold text-emerald-800 ring-1 ring-emerald-200/70">
                {queueSummary.unlocked}
              </span>
            </button>
          </div>

          {/* Row 2: Dedicated Search Bar (Left) & ModernSelect Filter (Right) */}
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2">
              <div className="relative">
                <Search className="pointer-events-none absolute top-1/2 left-3 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
                <input
                  type="text"
                  value={studioSearch}
                  onChange={(e) => {
                    setStudioSearch(e.target.value);
                    setQueuePage(1);
                  }}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      e.preventDefault();
                      setQueuePage(1);
                    }
                  }}
                  placeholder="Tìm tên ứng viên, email, kỹ năng..."
                  className="w-60 sm:w-72 rounded-2xl border border-slate-200/90 bg-white py-2 pr-8 pl-9 text-xs shadow-2xs transition-all focus:border-amber-400 focus:bg-white focus:outline-none focus:ring-2 focus:ring-amber-400/20"
                />
                {studioSearch && (
                  <button
                    type="button"
                    onClick={() => {
                      setStudioSearch('');
                      setQueuePage(1);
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
                onClick={() => setQueuePage(1)}
                className="inline-flex cursor-pointer items-center gap-1.5 rounded-2xl bg-amber-500 px-4 py-2 text-xs font-extrabold text-slate-950 shadow-sm shadow-amber-500/20 transition-all hover:bg-amber-400 active:scale-95"
              >
                <Search className="h-3.5 w-3.5" />
                <span>Tìm kiếm</span>
              </button>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <ModernSelect<'ALL' | 'PENDING' | 'SUBMITTED' | 'UNLOCKED'>
                value={studioStatusFilter}
                onChange={(val) => {
                  setStudioStatusFilter(val);
                  setQueuePage(1);
                }}
                options={[
                  { value: 'ALL', label: 'Tất cả ứng viên trong Studio' },
                  {
                    value: 'PENDING',
                    label: currentUserIsPanelist ? 'Chờ tôi nộp phiếu' : 'Hội đồng đang chấm',
                    badge: 'Chờ',
                    badgeColor: 'bg-amber-50 text-amber-800 ring-1 ring-amber-200/60',
                  },
                  {
                    value: 'SUBMITTED',
                    label: 'Đã có phiếu nộp',
                    badge: 'Đã nộp',
                    badgeColor: 'bg-blue-50 text-blue-700 ring-1 ring-blue-200/60',
                  },
                  {
                    value: 'UNLOCKED',
                    label: 'Đã mở khóa 100% Hội đồng',
                    badge: 'Mở khóa',
                    badgeColor: 'bg-emerald-50 text-emerald-700 ring-1 ring-emerald-200/60',
                  },
                ]}
                icon={Filter}
                triggerClassName="rounded-2xl"
              />

              {(studioSearch || studioStatusFilter !== 'ALL') && (
                <button
                  type="button"
                  onClick={() => {
                    setStudioSearch('');
                    setStudioStatusFilter('ALL');
                    setQueuePage(1);
                  }}
                  className="inline-flex cursor-pointer items-center gap-1 rounded-2xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-600 transition-colors hover:bg-slate-50"
                >
                  <RotateCcw className="h-3.5 w-3.5 text-slate-400" />
                  Đặt lại
                </button>
              )}
            </div>
          </div>

          {/* Candidate Queue Table */}
          <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="border-b border-slate-200 bg-slate-50/90 text-[11px] font-bold text-slate-600 uppercase">
                    <th className="min-w-[220px] px-4 py-3.5">Ứng viên &amp; Hồ sơ</th>
                    <th className="min-w-[175px] px-3.5 py-3.5">Vòng &amp; Lịch phỏng vấn</th>
                    <th className="min-w-[170px] px-3.5 py-3.5">Tiến độ Hội đồng</th>
                    <th className="min-w-[140px] px-3.5 py-3.5 text-center">Kết quả / Bảo mật</th>
                    <th className="min-w-[225px] px-4 py-3.5 text-right">Thao tác</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {paginatedQueueCandidates.length === 0 ? (
                    <tr>
                      <td colSpan={5} className="px-6 py-12 text-center">
                        <div className="mx-auto max-w-sm space-y-2">
                          <p className="text-sm font-bold text-slate-700">
                            Không tìm thấy ứng viên nào trong hàng đợi
                          </p>
                          <p className="text-xs text-slate-500">
                            Hãy thử thay đổi từ khóa tìm kiếm hoặc bộ lọc trạng thái phiếu chấm.
                          </p>
                          {(studioSearch || studioStatusFilter !== 'ALL') && (
                            <button
                              type="button"
                              onClick={() => {
                                setStudioSearch('');
                                setStudioStatusFilter('ALL');
                                setQueuePage(1);
                              }}
                              className="mt-2 inline-flex cursor-pointer items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-1.5 text-xs font-bold text-slate-700 hover:bg-slate-50"
                            >
                              <RotateCcw className="h-3.5 w-3.5 text-slate-400" />
                              Đặt lại bộ lọc
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  ) : (
                    paginatedQueueCandidates.map((c) => {
                      const m = computeCandidateMetrics(c, criteria);
                      const ownSheet = c.sheets.find(
                        (s) =>
                          s.interviewerId === currentUser.id ||
                          s.interviewerEmail.toLowerCase() === currentUser.email.toLowerCase(),
                      );
                      const isPanelMember = Boolean(ownSheet);
                      const initials = c.fullName
                        .trim()
                        .split(/\s+/)
                        .slice(-2)
                        .map((part) => part[0]?.toUpperCase() ?? '')
                        .join('');
                      const pct =
                        m.panelSize > 0
                          ? Math.round((m.submittedCount / m.panelSize) * 100)
                          : 0;
                      const stageBadgeTone =
                        c.stageCode === 'HIRED'
                          ? 'bg-emerald-50 text-emerald-700 ring-1 ring-emerald-200/80'
                          : c.stageCode === 'OFFER'
                            ? 'bg-teal-50 text-teal-700 ring-1 ring-teal-200/80'
                            : c.stageCode === 'INTERVIEW'
                              ? 'bg-indigo-50 text-indigo-700 ring-1 ring-indigo-200/80'
                              : c.stageCode === 'REJECTED'
                                ? 'bg-rose-50 text-rose-700 ring-1 ring-rose-200/80'
                                : 'bg-slate-100 text-slate-600 ring-1 ring-slate-200/80';

                      return (
                        <tr
                          key={c.id}
                          className="transition-colors hover:bg-violet-50/35"
                        >
                          {/* Col 1: Candidate & Contact */}
                          <td className="px-4 py-3.5 min-w-[220px]">
                            <div className="flex items-center gap-3">
                              <div
                                className={cn(
                                  'flex h-9 w-9 shrink-0 items-center justify-center rounded-2xl border text-xs font-extrabold',
                                  m.allSubmitted
                                    ? 'border-emerald-200 bg-emerald-100 text-emerald-800'
                                    : 'border-violet-200 bg-violet-100 text-violet-800',
                                )}
                              >
                                {initials}
                              </div>
                              <div className="min-w-0">
                                <div className="flex items-center gap-1.5">
                                  <button
                                    type="button"
                                    onClick={() => openWorkspaceForCandidate(c.id, 'pdf')}
                                    className="cursor-pointer whitespace-nowrap text-left font-bold text-slate-900 transition-colors hover:text-violet-700 hover:underline"
                                  >
                                    {c.fullName}
                                  </button>
                                  {c.isReturningCandidate && (
                                    <span className="shrink-0 rounded-md bg-amber-100 px-1.5 py-0.5 text-[9px] font-extrabold text-amber-800">
                                      Ứng viên cũ
                                    </span>
                                  )}
                                </div>
                                <p className="mt-0.5 truncate font-mono text-[11px] text-slate-500">
                                  {c.email} · {c.phone}
                                </p>
                              </div>
                            </div>
                          </td>

                          {/* Col 2: Stage & Schedule */}
                          <td className="px-3.5 py-3.5 min-w-[175px]">
                            <div className="space-y-1">
                              <span
                                className={cn(
                                  'inline-flex items-center rounded-md px-2 py-0.5 font-mono text-[10px] font-bold',
                                  stageBadgeTone,
                                )}
                              >
                                {c.stageCode}
                              </span>
                              <p className="flex items-center gap-1 text-[11px] text-slate-500 whitespace-nowrap">
                                <Calendar className="h-3 w-3 shrink-0 text-slate-400" />
                                {c.interviewScheduledAt || 'Chưa chốt lịch'}
                              </p>
                            </div>
                          </td>

                          {/* Col 3: Panel Progress */}
                          <td className="px-3.5 py-3.5 min-w-[170px]">
                            <div className="space-y-1.5">
                              <div className="flex items-center justify-between gap-2 text-[11px]">
                                <span className="font-mono font-bold text-slate-700">
                                  {m.submittedCount}/{m.panelSize} phiếu
                                </span>
                                {m.allSubmitted ? (
                                  <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2 py-0.5 text-[10px] font-bold text-emerald-700 ring-1 ring-emerald-200/70">
                                    <Unlock className="h-2.5 w-2.5" />
                                    Đã mở
                                  </span>
                                ) : (
                                  <span className="inline-flex items-center gap-1 rounded-full bg-amber-50 px-2 py-0.5 text-[10px] font-bold text-amber-800 ring-1 ring-amber-200/70">
                                    <Lock className="h-2.5 w-2.5" />
                                    Đang khóa
                                  </span>
                                )}
                              </div>
                              <div className="h-1.5 w-full overflow-hidden rounded-full bg-slate-100">
                                <div
                                  className={cn(
                                    'h-full rounded-full transition-all',
                                    m.allSubmitted ? 'bg-emerald-500' : 'bg-violet-500',
                                  )}
                                  style={{ width: `${pct}%` }}
                                />
                              </div>
                            </div>
                          </td>

                          {/* Col 4: Blind Score / Status */}
                          <td className="px-3.5 py-3.5 text-center whitespace-nowrap">
                            {m.allSubmitted && m.overallScore !== null ? (
                              <div className="inline-flex flex-col items-center gap-0.5">
                                <span
                                  className={cn(
                                    'inline-flex items-center justify-center rounded-xl px-2.5 py-1 font-mono text-xs font-black tabular-nums',
                                    m.isDisqualified
                                      ? 'bg-rose-50 text-rose-700 ring-1 ring-rose-200'
                                      : m.overallScore >= passThreshold
                                        ? 'bg-emerald-50 text-emerald-800 ring-1 ring-emerald-200'
                                        : 'bg-amber-50 text-amber-800 ring-1 ring-amber-200',
                                  )}
                                >
                                  {m.overallScore.toFixed(2)} / 5.0
                                </span>
                                {m.isDisqualified ? (
                                  <span className="text-[10px] font-bold text-rose-600">
                                    Điểm liệt
                                  </span>
                                ) : m.hasVarianceAlert ? (
                                  <span className="text-[10px] font-bold text-amber-700">
                                    Lệch Δ ≥ 2.0
                                  </span>
                                ) : null}
                              </div>
                            ) : isPanelMember ? (
                              <span
                                className={cn(
                                  'inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[11px] font-bold whitespace-nowrap',
                                  ownSheet?.submitted
                                    ? 'bg-emerald-50 text-emerald-700 ring-1 ring-emerald-200'
                                    : 'bg-amber-50 text-amber-800 ring-1 ring-amber-200',
                                )}
                              >
                                {ownSheet?.submitted ? (
                                  <>
                                    <Check className="h-3 w-3" />
                                    Tôi đã nộp phiếu
                                  </>
                                ) : (
                                  <>
                                    <Clock className="h-3 w-3" />
                                    Chờ tôi chấm
                                  </>
                                )}
                              </span>
                            ) : (
                              <span className="inline-flex items-center gap-1 rounded-full bg-slate-100 px-2.5 py-1 text-[11px] font-semibold text-slate-500 ring-1 ring-slate-200/80 whitespace-nowrap">
                                <EyeOff className="h-3 w-3 text-slate-400" />
                                Ẩn theo Blind Lock
                              </span>
                            )}
                          </td>

                          {/* Col 5: Direct Action + Settings Menu */}
                          <td className="px-4 py-3.5 text-right whitespace-nowrap">
                            <div className="inline-flex items-center justify-end gap-2 whitespace-nowrap">
                              <button
                                type="button"
                                onClick={() => openWorkspaceForCandidate(c.id, 'pdf')}
                                className={cn(
                                  'inline-flex cursor-pointer items-center gap-1.5 rounded-xl px-3 py-1.5 text-[11px] font-bold shadow-2xs transition-all active:scale-95',
                                  isPanelMember && !ownSheet?.submitted
                                    ? 'bg-indigo-600 text-white hover:bg-indigo-500'
                                    : isPanelMember && ownSheet?.submitted
                                      ? 'border border-emerald-200 bg-emerald-50 text-emerald-800 hover:bg-emerald-100'
                                      : 'bg-violet-600 text-white hover:bg-violet-500',
                                )}
                              >
                                <ClipboardCheck className="h-3.5 w-3.5" />
                                <span>
                                  {isPanelMember
                                    ? ownSheet?.submitted
                                      ? 'Xem lại phiếu'
                                      : 'Chấm điểm'
                                    : 'Xem Phiếu & CV'}
                                </span>
                              </button>

                              <RowSettingsMenu
                                compact
                                accent="violet"
                                label="Tùy chọn"
                                ariaLabel={`Thao tác chấm điểm ${c.fullName}`}
                                items={[
                                  {
                                    key: 'cv',
                                    label: 'Xem CV PDF & Phân tích JD',
                                    description: 'Mở màn hình kép xem hồ sơ ứng viên',
                                    icon: FileText,
                                    tone: 'indigo',
                                    onClick: () => openWorkspaceForCandidate(c.id, 'pdf'),
                                  },
                                  {
                                    key: 'blind',
                                    label: 'Kiểm tra Hội đồng & Bảo mật',
                                    description: `Tiến độ ${m.submittedCount}/${m.panelSize} giám khảo`,
                                    icon: ShieldCheck,
                                    tone: 'violet',
                                    onClick: () => openWorkspaceForCandidate(c.id, 'blind'),
                                  },
                                  {
                                    key: 'history',
                                    label: 'Quét trùng & Nhật ký vòng',
                                    description: 'Đối chiếu lịch sử nộp hồ sơ',
                                    icon: Clock,
                                    tone: 'blue',
                                    onClick: () => openWorkspaceForCandidate(c.id, 'history'),
                                  },
                                  ...(c.interviewScheduledAt
                                    ? ([
                                      {
                                        key: 'ics',
                                        label: 'Tải lịch hẹn (.ICS)',
                                        description: c.interviewScheduledAt,
                                        icon: Download,
                                        tone: 'emerald',
                                        dividerBefore: true,
                                        onClick: () => downloadIcsFile(c, jobTitle),
                                      },
                                    ] satisfies RowActionItem[])
                                    : []),
                                ]}
                              />
                            </div>
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>
          </div>

          {filteredCandidates.length > 0 && (
            <TablePagination
              currentPage={queuePage}
              pageSize={queuePageSize}
              totalItems={filteredCandidates.length}
              onPageChange={setQueuePage}
              onPageSizeChange={(sz) => {
                setQueuePageSize(sz);
                setQueuePage(1);
              }}
              itemName="ứng viên trong hàng đợi"
            />
          )}
        </div>
      ) : (
        /* =====================================================================
           STEP 2: SPLIT-SCREEN WORKSPACE (MỞ SAU KHI CHỌN THAO TÁC TỪ BẢNG)
           ===================================================================== */
        <div className="space-y-4">
          {/* Active Candidate Navigation Bar */}
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-3xl border border-slate-200/90 bg-white px-5 py-3.5 shadow-xs">
            <div className="flex flex-wrap items-center gap-3">
              <button
                type="button"
                onClick={() => setWorkspaceOpen(false)}
                className="inline-flex cursor-pointer items-center gap-1.5 rounded-2xl border border-slate-200 bg-slate-50 px-3.5 py-2 text-xs font-bold text-slate-700 transition-colors hover:bg-slate-100"
              >
                <ArrowLeft className="h-3.5 w-3.5" />
                <span>Quay lại Bảng Hàng Đợi</span>
              </button>

              <div className="hidden h-6 w-px bg-slate-200 sm:block" />

              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <h3 className="text-sm font-extrabold text-slate-900">
                    {evalCandidate.fullName}
                  </h3>
                  <span className="rounded-md bg-violet-50 px-2 py-0.5 font-mono text-[10px] font-bold text-violet-700 ring-1 ring-violet-200/80">
                    {evalCandidate.stageCode}
                  </span>
                  <span
                    className={cn(
                      'inline-flex items-center gap-1 rounded-full px-2 py-0.5 font-mono text-[10px] font-bold',
                      evalMetrics.allSubmitted
                        ? 'bg-emerald-50 text-emerald-700 ring-1 ring-emerald-200'
                        : 'bg-amber-50 text-amber-800 ring-1 ring-amber-200',
                    )}
                  >
                    {evalMetrics.allSubmitted ? (
                      <Unlock className="h-2.5 w-2.5" />
                    ) : (
                      <Lock className="h-2.5 w-2.5" />
                    )}
                    {evalMetrics.submittedCount}/{evalMetrics.panelSize} phiếu
                  </span>
                </div>
                <p className="mt-0.5 text-[11px] text-slate-500">
                  {jobTitle} · Ngưỡng đạt:{' '}
                  <strong className="font-mono text-emerald-700">{passThreshold.toFixed(1)}</strong>
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2 text-xs">
              {filteredCandidates.length > 1 && (
                <div className="inline-flex items-center gap-1 rounded-2xl border border-slate-200 bg-slate-50/70 p-1">
                  <button
                    type="button"
                    disabled={activeCandidateIdx <= 0}
                    onClick={() => {
                      const prevCand = filteredCandidates[activeCandidateIdx - 1];
                      if (prevCand) {
                        onSelectCandidate(prevCand.id);
                        setObserverSheetId(null);
                      }
                    }}
                    className="inline-flex cursor-pointer items-center gap-1 rounded-xl px-2.5 py-1 text-[11px] font-bold text-slate-700 transition-colors hover:bg-white disabled:cursor-not-allowed disabled:opacity-40"
                    title="Ứng viên trước"
                  >
                    <ArrowLeft className="h-3 w-3" />
                    <span>Trước</span>
                  </button>
                  <span className="px-1.5 font-mono text-[10px] font-bold text-slate-500">
                    {activeCandidateIdx >= 0 ? activeCandidateIdx + 1 : 1}/{filteredCandidates.length}
                  </span>
                  <button
                    type="button"
                    disabled={activeCandidateIdx < 0 || activeCandidateIdx >= filteredCandidates.length - 1}
                    onClick={() => {
                      const nextCand = filteredCandidates[activeCandidateIdx + 1];
                      if (nextCand) {
                        onSelectCandidate(nextCand.id);
                        setObserverSheetId(null);
                      }
                    }}
                    className="inline-flex cursor-pointer items-center gap-1 rounded-xl px-2.5 py-1 text-[11px] font-bold text-slate-700 transition-colors hover:bg-white disabled:cursor-not-allowed disabled:opacity-40"
                    title="Ứng viên tiếp theo"
                  >
                    <span>Tiếp</span>
                    <ArrowRight className="h-3 w-3" />
                  </button>
                </div>
              )}

              <button
                type="button"
                onClick={() => setQuestionGuideOpen(true)}
                className="inline-flex cursor-pointer items-center gap-1.5 rounded-2xl border border-violet-200 bg-violet-50/80 px-3.5 py-2 text-xs font-bold text-violet-800 shadow-2xs transition-all hover:bg-violet-100 active:scale-95"
              >
                <BookOpen className="h-3.5 w-3.5 text-violet-600" />
                Bộ Câu Hỏi Gợi Ý
              </button>

              {isAssignedInterviewer ? (
                <span className="inline-flex items-center gap-1.5 rounded-2xl bg-violet-100 px-3 py-2 font-bold text-violet-900 ring-1 ring-violet-300">
                  <UserCheck className="h-3.5 w-3.5 text-violet-700" />
                  Giám khảo: {currentUser.fullName}
                </span>
              ) : (
                <span className="inline-flex items-center gap-1.5 rounded-2xl bg-amber-50 px-3 py-2 font-bold text-amber-900 ring-1 ring-amber-300">
                  <Lock className="h-3.5 w-3.5 text-amber-600" />
                  Quan sát ({currentUser.role})
                </span>
              )}
            </div>
          </div>

          {/* SPLIT-SCREEN WORKSPACE (LEFT: CV & BLIND LOCK | RIGHT: SCORECARD) */}
          <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
        {/* LEFT PANE: CV SNAPSHOT + BLIND LOCK STATUS + LOGS */}
        <div className="flex flex-col rounded-3xl border border-slate-200/90 bg-white p-5 shadow-xs lg:col-span-6">
          <div className="mb-4 border-b border-slate-100 pb-3">
            <AnimatedTabsList
              layoutId="studio-left-tabs"
              value={leftPaneTab}
              onValueChange={setLeftPaneTab}
              tabs={[
                {
                  value: 'pdf',
                  label: 'Hồ sơ CV PDF',
                  icon: <FileText className="h-3.5 w-3.5" />,
                },
                {
                  value: 'blind',
                  label: 'Hội đồng & Bảo mật',
                  badge: `${evalMetrics.submittedCount}/${evalMetrics.panelSize}`,
                  icon: evalMetrics.allSubmitted ? (
                    <Unlock className="h-3.5 w-3.5 text-emerald-600" />
                  ) : (
                    <EyeOff className="h-3.5 w-3.5 text-violet-600" />
                  ),
                },
                {
                  value: 'history',
                  label: 'Quét trùng & Nhật ký',
                  icon: <Clock className="h-3.5 w-3.5" />,
                },
              ]}
            />
          </div>

          {/* TAB 1: CV PDF SNAPSHOT */}
          {leftPaneTab === 'pdf' && (
            <div className="flex-1 rounded-2xl border border-slate-200/90 bg-slate-50/70 p-4 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-800">
                <div className="flex items-center gap-2">
                  <span className="rounded-xl bg-white px-2.5 py-1 font-mono font-bold text-slate-800 shadow-2xs ring-1 ring-slate-200">
                    📄 {evalCandidate.resumeFileName}
                  </span>
                  {evalCandidate.isReturningCandidate && (
                    <span className="rounded-xl bg-amber-50 px-2.5 py-1 text-[10px] font-bold text-amber-800 ring-1 ring-amber-300">
                      Ứng viên từng ứng tuyển
                    </span>
                  )}
                </div>

                <div className="flex items-center gap-1.5">
                  {evalCandidate.interviewScheduledAt && (
                    <button
                      type="button"
                      onClick={() => downloadIcsFile(evalCandidate, jobTitle)}
                      className="inline-flex cursor-pointer items-center gap-1 rounded-xl border border-blue-200 bg-blue-50 px-3 py-1.5 font-bold text-blue-700 hover:bg-blue-100 transition-all"
                    >
                      <Download className="h-3.5 w-3.5" />
                      Tải Lịch .ics
                    </button>
                  )}
                </div>
              </div>

              {evalCandidate.resumeDataUrl ? (
                <iframe
                  title={evalCandidate.resumeFileName}
                  src={evalCandidate.resumeDataUrl}
                  className="h-[480px] w-full rounded-2xl border border-slate-200 bg-white"
                />
              ) : (
                <div className="mx-auto rounded-2xl border border-slate-200/90 bg-white p-5 sm:p-6 text-slate-900 shadow-sm space-y-4">
                  <div className="space-y-3 border-b border-slate-100 pb-4">
                    <div>
                      <span className="inline-block rounded-lg bg-blue-50 px-2.5 py-0.5 font-mono text-[10px] font-bold text-blue-700 ring-1 ring-blue-200/60">
                        HỒ SƠ CV ĐÍNH KÈM
                      </span>
                      <h2 className="mt-2 text-lg font-extrabold text-slate-900">
                        {evalCandidate.fullName}
                      </h2>
                      <p className="mt-0.5 text-xs font-semibold text-blue-600">
                        Ứng tuyển vị trí: {jobTitle} · Vòng hiện tại:{' '}
                        <span className="font-mono font-bold text-indigo-700">{evalCandidate.stageCode}</span>
                      </p>
                    </div>

                    <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 rounded-xl border border-slate-200/80 bg-slate-50/90 px-3.5 py-2.5 font-mono text-[11px] text-slate-600">
                      <span className="inline-flex items-center gap-1.5 font-semibold text-slate-800">
                        <Mail className="h-3.5 w-3.5 text-blue-600 shrink-0" />
                        {evalCandidate.email}
                      </span>
                      <span className="inline-flex items-center gap-1.5">
                        <Phone className="h-3.5 w-3.5 text-emerald-600 shrink-0" />
                        {evalCandidate.phone}
                      </span>
                      <span className="inline-flex items-center gap-1.5 text-slate-500">
                        <Clock className="h-3.5 w-3.5 text-slate-400 shrink-0" />
                        Nộp ngày: {evalCandidate.appliedAt}
                      </span>
                    </div>
                  </div>

                  <div className="space-y-3.5 text-xs leading-relaxed text-slate-700">
                    <div className="rounded-xl bg-slate-50/80 p-3.5 border border-slate-200/60">
                      <h4 className="font-bold text-slate-900 uppercase text-[11px] tracking-wider flex items-center gap-1.5">
                        <Sparkles className="h-3.5 w-3.5 text-amber-500" />
                        1. Tóm tắt Kinh nghiệm & Đánh giá Sàng lọc CV
                      </h4>
                      <p className="mt-1.5 text-slate-700 leading-relaxed">
                        {evalCandidate.experience}
                      </p>

                      {cvAnalysis && (
                        <div className="mt-3 space-y-2.5 rounded-xl border border-indigo-200/80 bg-indigo-50/50 p-3.5">
                          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-indigo-200/60 pb-2">
                            <span className="text-[10px] font-bold text-indigo-700 uppercase tracking-wider">
                              Độ khớp hồ sơ CV
                            </span>
                            <div className="flex flex-wrap items-center gap-2">
                              <span className="rounded-lg bg-white px-2.5 py-0.5 font-mono text-sm font-black text-indigo-900 ring-1 ring-indigo-200 tabular-nums">
                                {cvAnalysis.autoFitPercent}%
                              </span>
                              <span className="rounded-lg bg-indigo-100/90 px-2.5 py-0.5 text-[11px] font-bold text-indigo-800">
                                {cvAnalysis.screeningLabel}
                              </span>
                            </div>
                          </div>

                          <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                            <div>
                              <p className="text-[10px] font-bold text-indigo-700 uppercase">
                                Từ khóa khớp JD
                              </p>
                              <p className="mt-0.5 text-[11px] font-semibold text-slate-700">
                                {cvAnalysis.matchedKeywords.length > 0
                                  ? cvAnalysis.matchedKeywords.join(', ')
                                  : 'Chưa phát hiện từ khóa trực tiếp'}
                              </p>
                            </div>
                            <div>
                              <p className="text-[10px] font-bold text-indigo-700 uppercase">
                                Điểm cần đào sâu
                              </p>
                              <p className="mt-0.5 text-[11px] text-slate-600">
                                {cvAnalysis.unmatchedFocus.length > 0
                                  ? cvAnalysis.unmatchedFocus.slice(0, 3).join(', ')
                                  : 'Phù hợp yêu cầu cơ bản'}
                              </p>
                            </div>
                          </div>

                          {evalCandidate.cvReview && (
                            <div className="border-t border-indigo-200/70 pt-2 text-[11px] text-indigo-950">
                              <strong>Ghi chú Sàng lọc CV ({evalCandidate.cvReview.reviewedByName}):</strong>{' '}
                              "{evalCandidate.cvReview.note}"
                            </div>
                          )}
                        </div>
                      )}
                    </div>

                    <div className="rounded-xl bg-violet-50/50 p-3.5 border border-violet-200/60">
                      <h4 className="font-bold text-violet-950 uppercase text-[11px] tracking-wider flex items-center gap-1.5">
                        <Calendar className="h-3.5 w-3.5 text-violet-600" />
                        2. Thông tin Buổi phỏng vấn & Hội đồng
                      </h4>
                      <div className="mt-1.5 grid grid-cols-1 gap-2 sm:grid-cols-2 text-[11px]">
                        <p>
                          Thời gian:{' '}
                          <strong className="text-slate-900">
                            {evalCandidate.interviewScheduledAt || 'Chưa xếp lịch'}
                          </strong>{' '}
                          ({evalCandidate.interviewDurationMinutes} phút)
                        </p>
                        <p>
                          Phòng họp:{' '}
                          <span className="break-all font-mono font-bold text-violet-700 underline">
                            {evalCandidate.meetingLink || evalCandidate.interviewLocation || '—'}
                          </span>
                        </p>
                      </div>
                    </div>

                    {/* Quick Rubric Checklist inside CV View */}
                    <div className="rounded-xl border border-slate-200/80 bg-white p-3.5">
                      <div className="flex flex-wrap items-center justify-between gap-2 mb-2.5">
                        <h4 className="font-bold text-slate-900 uppercase text-[11px] tracking-wider">
                          3. Barem Tiêu chí Cần Thẩm định ({criteria.length} tiêu chí = 100%)
                        </h4>
                        <button
                          type="button"
                          onClick={() => setQuestionGuideOpen(true)}
                          className="cursor-pointer text-[11px] font-bold text-violet-600 hover:underline shrink-0"
                        >
                          Xem câu hỏi gợi ý →
                        </button>
                      </div>
                      <div className="grid grid-cols-1 gap-1.5">
                        {criteria.map((c) => (
                          <div
                            key={c.id}
                            className="flex items-center justify-between gap-3 rounded-lg bg-slate-50 px-3 py-2 text-[11px]"
                          >
                            <span className="font-semibold text-slate-800">{c.name}</span>
                            <div className="flex items-center gap-1.5 shrink-0">
                              {c.isKnockout && (
                                <span className="rounded bg-red-100 px-1.5 py-0.5 text-[9px] font-bold text-red-700">
                                  Knock-out
                                </span>
                              )}
                              <span className="rounded bg-blue-50 px-2 py-0.5 font-mono font-bold text-blue-700">
                                {c.weightPercent}%
                              </span>
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>
                  </div>
                </div>
              )}
            </div>
          )}

          {/* TAB 2: BLIND EVALUATION LOCK & PANEL COMPARISON */}
          {leftPaneTab === 'blind' && (
            <div className="space-y-3.5">
              <div
                className={cn(
                  'rounded-2xl border p-4',
                  evalMetrics.allSubmitted
                    ? 'border-emerald-200 bg-gradient-to-r from-emerald-50/90 via-teal-50/50 to-white'
                    : 'border-violet-200 bg-gradient-to-r from-violet-50/90 via-indigo-50/50 to-white',
                )}
              >
                <div className="flex items-center justify-between gap-2">
                  <p className="text-xs font-extrabold text-slate-900 flex items-center gap-1.5">
                    {evalMetrics.allSubmitted ? (
                      <>
                        <Unlock className="h-4 w-4 text-emerald-600" />
                        Đã mở khóa điểm tổng hợp (100% Hội đồng đã nộp phiếu)
                      </>
                    ) : (
                      <>
                        <Lock className="h-4 w-4 text-violet-600" />
                        Đang bật Chế độ Bảo mật Đánh giá Độc lập
                      </>
                    )}
                  </p>
                  <span className="rounded-xl bg-white px-2.5 py-1 font-mono text-xs font-extrabold text-slate-800 shadow-2xs ring-1 ring-slate-200">
                    {evalMetrics.submittedCount}/{evalMetrics.panelSize} phiếu
                  </span>
                </div>
                <p className="mt-1.5 text-[11px] text-slate-600 leading-relaxed">
                  {evalMetrics.allSubmitted
                    ? 'Tất cả thành viên hội đồng đã hoàn tất nộp phiếu độc lập. Điểm trung bình từng tiêu chí, độ lệch Δᵢ và nhận xét chéo đã được mở khóa.'
                    : 'Khi chưa đủ 100% hội đồng nộp phiếu, mỗi giám khảo chỉ thấy được phiếu của chính mình; điểm và nhận xét của các thành viên khác được khóa kín hoàn toàn.'}
                </p>
              </div>

              {/* Cross-Panel Variance Summary Table (Only when unlocked) */}
              {evalMetrics.allSubmitted && evalMetrics.perCriterion.length > 0 && (
                <div className="rounded-2xl border border-slate-200 bg-slate-50/60 p-3.5 space-y-2">
                  <p className="text-xs font-bold text-slate-900 flex items-center gap-1.5">
                    <Scale className="h-3.5 w-3.5 text-blue-600" />
                    Bảng Tổng Hợp Độ Lệch Điểm Hội Đồng
                  </p>
                  <div className="overflow-x-auto">
                    <table className="w-full text-left text-[11px]">
                      <thead>
                        <tr className="border-b border-slate-200 text-slate-500 uppercase">
                          <th className="py-1.5 pr-2">Tiêu chí</th>
                          <th className="px-2 py-1.5 text-center">Trọng số</th>
                          <th className="px-2 py-1.5 text-center">Điểm TB</th>
                          <th className="px-2 py-1.5 text-center">Độ lệch Δᵢ</th>
                          <th className="py-1.5 pl-2 text-right">Trạng thái</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-200/60">
                        {criteria.map((c) => {
                          const pc = evalMetrics.perCriterion.find((p) => p.criterionId === c.id);
                          if (!pc) return null;
                          return (
                            <tr key={c.id}>
                              <td className="py-1.5 pr-2 font-semibold text-slate-800">{c.name}</td>
                              <td className="px-2 py-1.5 text-center font-mono">{c.weightPercent}%</td>
                              <td className="px-2 py-1.5 text-center font-mono font-bold text-slate-900">
                                {pc.mean.toFixed(2)}
                              </td>
                              <td className="px-2 py-1.5 text-center font-mono">
                                {pc.delta.toFixed(1)}
                              </td>
                              <td className="py-1.5 pl-2 text-right">
                                {pc.knockoutFail ? (
                                  <span className="rounded bg-red-100 px-1.5 py-0.5 font-bold text-red-700">
                                    Điểm liệt
                                  </span>
                                ) : pc.varianceFlag ? (
                                  <span className="rounded bg-amber-100 px-1.5 py-0.5 font-bold text-amber-900">
                                    Lệch Δ ≥ 2.0
                                  </span>
                                ) : (
                                  <span className="text-emerald-700 font-semibold">Đồng thuận</span>
                                )}
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}

              {/* Individual Panelist Cards */}
              <div className="space-y-2.5">
                {evalCandidate.sheets.map((sh) => {
                  const isMine =
                    sh.interviewerId === currentUser.id ||
                    sh.interviewerEmail.toLowerCase() === currentUser.email.toLowerCase();
                  const canSee = evalMetrics.allSubmitted || (isMine && sh.submitted);

                  return (
                    <div
                      key={sh.interviewerId}
                      className={cn(
                        'rounded-2xl border p-4 text-xs transition-all',
                        isMine
                          ? 'border-violet-200 bg-violet-50/20'
                          : 'border-slate-200 bg-white',
                      )}
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex items-center gap-2">
                          <span className="font-bold text-slate-900">{sh.interviewerName}</span>
                          {isMine && (
                            <span className="rounded-md bg-violet-100 px-2 py-0.5 font-mono text-[10px] font-bold text-violet-800">
                              PHIẾU CỦA BẠN
                            </span>
                          )}
                          <span className="font-mono text-[11px] text-slate-400">
                            ({sh.interviewerEmail})
                          </span>
                        </div>
                        <span
                          className={cn(
                            'rounded-xl px-2.5 py-0.5 text-[10px] font-bold ring-1',
                            sh.submitted
                              ? 'bg-emerald-50 text-emerald-800 ring-emerald-200'
                              : 'bg-amber-50 text-amber-800 ring-amber-200',
                          )}
                        >
                          {sh.submitted ? `✓ Đã nộp (${sh.submittedAt || 'Bất biến'})` : '⏳ Đang chấm độc lập'}
                        </span>
                      </div>

                      {canSee ? (
                        <div className="mt-3 space-y-2 border-t border-slate-100 pt-2.5 text-slate-700">
                          <div className="flex items-center justify-between">
                            <span>
                              Khuyến nghị:{' '}
                              <strong className="font-mono text-blue-700">{sh.recommendation}</strong>
                            </span>
                            <span className="font-mono text-[11px] font-bold text-slate-600">
                              Điểm phiếu:{' '}
                              {criteria
                                .reduce(
                                  (acc, c) =>
                                    acc + (c.weightPercent / 100) * (sh.scores[c.id] ?? 3.0),
                                  0,
                                )
                                .toFixed(2)}{' '}
                              / 5.0
                            </span>
                          </div>
                          <p className="rounded-xl bg-slate-50 p-2.5 italic text-slate-600">
                            "{sh.comment || 'Không có nhận xét tổng quát'}"
                          </p>
                          <div className="grid grid-cols-1 gap-1.5 sm:grid-cols-2">
                            {criteria.map((c) => (
                              <div
                                key={c.id}
                                className="flex justify-between rounded-lg border border-slate-100 bg-white px-2.5 py-1 text-[11px]"
                              >
                                <span className="text-slate-500 truncate pr-2">{c.name}:</span>
                                <span className="font-mono font-bold text-slate-900 shrink-0">
                                  {(sh.scores[c.id] ?? 3.0).toFixed(1)} / 5.0
                                </span>
                              </div>
                            ))}
                          </div>
                        </div>
                      ) : (
                        <div className="mt-2.5 flex items-center gap-2 rounded-xl border border-dashed border-violet-200 bg-violet-50/40 px-3 py-2 text-[11px] text-violet-800">
                          <EyeOff className="h-3.5 w-3.5 text-violet-600 shrink-0" />
                          <span>
                            Điểm số & nhận xét đang được bảo mật độc lập cho tới khi đủ {evalMetrics.panelSize}/{evalMetrics.panelSize} phiếu.
                          </span>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* TAB 3: DEDUPLICATION & AUDIT LOGS */}
          {leftPaneTab === 'history' && (
            <AnimatedAccordion
              items={[
                {
                  id: 'dedup',
                  title: 'Kiểm tra Trùng lặp Hồ sơ Ứng viên',
                  content: evalCandidate.isReturningCandidate ? (
                    <p className="text-amber-800 font-medium">
                      ⚠️ Phát hiện ứng viên cũ nộp lại: {evalCandidate.previousApplicationsNote}
                    </p>
                  ) : (
                    <p className="text-emerald-700 font-medium">
                      ✓ Hồ sơ mới hoàn toàn, không trùng Email/SĐT trong lịch sử chiến dịch.
                    </p>
                  ),
                },
                {
                  id: 'logs',
                  title: `Nhật ký Chuyển vòng Bất biến (${evalCandidate.logs.length} sự kiện)`,
                  content: (
                    <div className="space-y-2">
                      {evalCandidate.logs.map((l) => (
                        <div
                          key={l.id}
                          className="flex items-start justify-between gap-2 rounded-xl bg-slate-50 p-2.5 text-[11px]"
                        >
                          <span>
                            <strong className="font-mono text-blue-700">{l.toStageCode}</strong> —{' '}
                            {l.note}
                          </span>
                          <span className="font-mono text-slate-400 shrink-0">{l.createdAt}</span>
                        </div>
                      ))}
                    </div>
                  ),
                },
              ]}
            />
          )}
        </div>

        {/* RIGHT PANE: WEIGHTED SCORECARD SLIDERS, PRESETS, COMMENTS & IMMUTABLE SUBMIT */}
        <div className="flex flex-col justify-between rounded-3xl border border-slate-200/90 bg-white p-5 shadow-xs lg:col-span-6">
          {!activeSheet ? (
            <div className="flex flex-1 flex-col justify-between space-y-5">
              <div className="space-y-4">
                <div className="rounded-2xl border border-violet-200 bg-gradient-to-br from-violet-50 via-indigo-50/60 to-white p-5">
                  <div className="flex items-start gap-3">
                    <div className="rounded-2xl bg-violet-100 p-2.5 text-violet-700">
                      <Lock className="h-5 w-5" />
                    </div>
                    <div className="space-y-1">
                      <h4 className="text-sm font-extrabold text-slate-900">
                        {evalCandidate.sheets.length === 0
                          ? 'Hồ sơ chưa xếp lịch & phân công Hội đồng Phỏng vấn'
                          : 'Chế độ Bảo mật Đánh giá Độc lập'}
                      </h4>
                      <p className="text-xs leading-relaxed text-slate-600">
                        {evalCandidate.sheets.length === 0
                          ? 'Ứng viên hiện đang ở giai đoạn sàng lọc hoặc chưa có hội đồng phỏng vấn. Nhân sự cần tạo lịch phỏng vấn và chọn 1–5 giám khảo trước khi mở phiếu chấm điểm.'
                          : `Bạn đang xem ở chế độ quan sát (${currentUser.role}). Điểm chi tiết và nhận xét của các giám khảo được giữ bảo mật cho tới khi 100% thành viên hội đồng hoàn tất nộp phiếu.`}
                      </p>
                    </div>
                  </div>
                </div>

                {evalCandidate.sheets.length > 0 && (
                  <div className="rounded-2xl border border-slate-200/90 bg-slate-50/70 p-4 space-y-3">
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-extrabold text-slate-800">
                        Tiến độ nộp phiếu của Hội đồng (Blind Progress)
                      </span>
                      <span className="rounded-xl bg-white px-2.5 py-1 font-mono font-extrabold text-indigo-700 ring-1 ring-indigo-200">
                        {evalMetrics.submittedCount} / {evalMetrics.panelSize} đã nộp
                      </span>
                    </div>

                    <div className="space-y-2">
                      {evalCandidate.sheets.map((sh) => (
                        <div
                          key={sh.interviewerId}
                          className="flex items-center justify-between rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-xs"
                        >
                          <div>
                            <p className="font-bold text-slate-900">{sh.interviewerName}</p>
                            <p className="font-mono text-[10px] text-slate-500">
                              {sh.interviewerEmail}
                            </p>
                          </div>
                          <span
                            className={cn(
                              'rounded-lg px-2.5 py-1 font-mono text-[10px] font-extrabold',
                              sh.submitted
                                ? 'bg-emerald-100 text-emerald-800'
                                : 'bg-amber-100 text-amber-800',
                            )}
                          >
                            {sh.submitted
                              ? `✓ Đã nộp (${sh.submittedAt || 'Locked'})`
                              : '⏳ Đang chấm độc lập'}
                          </span>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>

              <div className="rounded-2xl border border-slate-200 bg-slate-50 p-3.5 text-[11px] text-slate-500">
                Mẹo kiểm tra: Sau khi tất cả giám khảo trong hội đồng nhấn <strong>Nộp phiếu độc lập</strong>, bảng điểm từng tiêu chí, độ lệch Δᵢ và điểm tổng kết S sẽ tự động mở khóa tại đây.
              </div>
            </div>
          ) : (
          <>
          <div className="space-y-4">
            <AnimatedScoreTicker
              score={livePreviewScore}
              threshold={passThreshold}
              isKnockoutTriggered={liveKnockoutTriggered}
              hasVarianceAlert={evalMetrics.hasVarianceAlert}
            />

            {!isAssignedInterviewer && evalMetrics.allSubmitted && (
              <div className="rounded-2xl border border-indigo-200 bg-indigo-50/70 p-3.5 text-xs text-indigo-950 space-y-2">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span>
                    Đã mở khóa điểm tổng hợp ({currentUser.role} — chế độ xem tổng hợp). Chọn giám khảo để xem chi tiết phiếu đã nộp:
                  </span>
                  <span className="rounded-lg bg-emerald-100 px-2 py-0.5 font-mono text-[10px] font-bold text-emerald-800">
                    S tổng = {evalMetrics.overallScore?.toFixed(2) ?? '—'}
                  </span>
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {evalCandidate.sheets.map((sh) => (
                    <button
                      key={sh.interviewerId}
                      type="button"
                      onClick={() => setObserverSheetId(sh.interviewerId)}
                      className={cn(
                        'cursor-pointer rounded-xl px-3 py-1 text-[11px] font-bold transition-all',
                        activeSheet.interviewerId === sh.interviewerId
                          ? 'bg-indigo-600 text-white shadow-xs'
                          : 'border border-indigo-200 bg-white text-indigo-700 hover:bg-indigo-100',
                      )}
                    >
                      {sh.interviewerName} ({sh.recommendation})
                    </button>
                  ))}
                </div>
              </div>
            )}

            {isAssignedInterviewer && activeSheet.submitted && (
              <div className="flex items-center justify-between gap-2 rounded-2xl border border-emerald-200 bg-emerald-50/90 p-3.5 text-xs font-semibold text-emerald-900">
                <div className="flex items-center gap-2">
                  <ShieldCheck className="h-4 w-4 text-emerald-600 shrink-0" />
                  <span>
                    Phiếu đánh giá của bạn đã được nộp lúc{' '}
                    <strong>{activeSheet.submittedAt || 'hôm nay'}</strong> và được lưu cố định không thể chỉnh sửa.
                  </span>
                </div>
                <span className="rounded-lg bg-emerald-200/80 px-2 py-0.5 font-mono text-[10px] font-extrabold text-emerald-950 shrink-0">
                  LOCKED
                </span>
              </div>
            )}

            {/* Criterion Sliders + Quick Preset Buttons */}
            <div className="space-y-3.5">
              {criteria.map((criterion) => {
                const val = activeSheet.scores[criterion.id] ?? 3.0;
                const critComment = activeSheet.criterionComments?.[criterion.id] ?? '';
                const isCritKnockoutAlert = criterion.isKnockout && val <= 1.5;

                return (
                  <div
                    key={criterion.id}
                    className={cn(
                      'rounded-2xl border p-4 transition-all',
                      isCritKnockoutAlert
                        ? 'border-red-300 bg-red-50/60 ring-1 ring-red-200'
                        : 'border-slate-200/90 bg-slate-50/50 hover:bg-slate-50/90',
                    )}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="text-xs font-extrabold text-slate-900">
                          {criterion.name}
                        </span>
                        <span className="rounded-lg bg-blue-100 px-2 py-0.5 font-mono text-[10px] font-bold text-blue-800 tabular-nums">
                          Trọng số {criterion.weightPercent}%
                        </span>
                        {criterion.isKnockout && (
                          <span className="rounded-lg bg-red-100 px-2 py-0.5 text-[10px] font-bold text-red-700 ring-1 ring-red-200">
                            Điểm liệt nếu ≤ 1.5
                          </span>
                        )}
                      </div>
                      <div className="flex items-baseline gap-1">
                        <span
                          className={cn(
                            'font-mono text-lg font-black tabular-nums',
                            isCritKnockoutAlert ? 'text-red-600' : 'text-blue-600',
                          )}
                        >
                          {val.toFixed(1)}
                        </span>
                        <span className="font-mono text-[10px] text-slate-400">/ 5.0</span>
                      </div>
                    </div>

                    {/* Radix Slider */}
                    <Slider.Root
                      min={1.0}
                      max={5.0}
                      step={0.5}
                      disabled={isReadOnly}
                      value={[val]}
                      onValueChange={([next]) =>
                        onUpdateSheetScore(
                          evalCandidate.id,
                          activeSheet.interviewerId,
                          criterion.id,
                          next,
                        )
                      }
                      className={cn(
                        'relative mt-3 flex h-5 w-full touch-none items-center select-none',
                        isReadOnly && 'opacity-65',
                      )}
                    >
                      <Slider.Track className="relative h-2 grow rounded-full bg-slate-200">
                        <Slider.Range
                          className={cn(
                            'absolute h-full rounded-full',
                            isCritKnockoutAlert ? 'bg-red-600' : 'bg-blue-600',
                          )}
                        />
                      </Slider.Track>
                      <Slider.Thumb
                        aria-label={criterion.name}
                        className={cn(
                          'block h-5 w-5 cursor-pointer rounded-full border-2 bg-white shadow-md transition-transform focus:scale-110 focus:outline-none',
                          isCritKnockoutAlert ? 'border-red-600' : 'border-blue-600',
                        )}
                      />
                    </Slider.Root>

                    {/* Quick Score Tap Presets (Unique Interviewer Speed Feature) */}
                    {!isReadOnly && (
                      <div className="mt-2.5 flex flex-wrap items-center gap-1">
                        <span className="text-[10px] font-semibold text-slate-400 mr-1">
                          Chấm nhanh:
                        </span>
                        {SCORE_PRESETS.map((preset) => {
                          const active = Math.abs(val - preset.value) < 0.01;
                          return (
                            <button
                              key={preset.value}
                              type="button"
                              onClick={() =>
                                onUpdateSheetScore(
                                  evalCandidate.id,
                                  activeSheet.interviewerId,
                                  criterion.id,
                                  preset.value,
                                )
                              }
                              className={cn(
                                'cursor-pointer rounded-lg border px-2 py-0.5 font-mono text-[10px] font-bold transition-all active:scale-95',
                                active
                                  ? 'border-amber-400 bg-amber-500 text-slate-950 shadow-2xs'
                                  : preset.colorClass,
                              )}
                            >
                              {preset.short}
                            </button>
                          );
                        })}
                      </div>
                    )}

                    {/* Criterion Specific Comment Input */}
                    <div className="mt-2.5 space-y-1.5">
                      <input
                        type="text"
                        disabled={isReadOnly}
                        value={critComment}
                        onChange={(e) =>
                          onUpdateSheetCriterionComment(
                            evalCandidate.id,
                            activeSheet.interviewerId,
                            criterion.id,
                            e.target.value,
                          )
                        }
                        placeholder={`Ghi chú dẫn chứng thực tế cho tiêu chí "${criterion.name}"...`}
                        className="w-full rounded-xl border border-slate-200/90 bg-white px-3 py-1.5 text-xs text-slate-700 shadow-2xs focus:border-amber-400 focus:outline-none disabled:bg-slate-100"
                      />
                      {!isReadOnly && (
                        <div className="flex flex-wrap items-center gap-1">
                          {QUICK_COMMENT_SNIPPETS.slice(0, 3).map((snip) => (
                            <button
                              key={snip}
                              type="button"
                              onClick={() =>
                                onUpdateSheetCriterionComment(
                                  evalCandidate.id,
                                  activeSheet.interviewerId,
                                  criterion.id,
                                  snip,
                                )
                              }
                              className="cursor-pointer rounded-md bg-white border border-slate-200/80 px-2 py-0.5 text-[10px] text-slate-500 hover:bg-slate-100 hover:text-slate-800"
                            >
                              + {snip}
                            </button>
                          ))}
                        </div>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>

            {/* Recommendation & Overall Comment */}
            <div className="grid grid-cols-1 gap-3 rounded-2xl border border-slate-200/90 bg-slate-50/70 p-4 text-xs sm:grid-cols-2">
              <div>
                <label className="block font-bold text-slate-700">
                  Khuyến nghị Tuyển dụng
                </label>
                <ModernSelect<RecommendationType>
                  disabled={isReadOnly}
                  value={activeSheet.recommendation}
                  onChange={(val) =>
                    onUpdateSheetMeta(
                      evalCandidate.id,
                      activeSheet.interviewerId,
                      val,
                      activeSheet.comment,
                    )
                  }
                  options={[
                    {
                      value: 'STRONG_HIRE',
                      label: 'STRONG_HIRE (Tuyển gấp)',
                      badge: 'Ưu tiên',
                      badgeColor: 'bg-emerald-100 text-emerald-900',
                    },
                    {
                      value: 'HIRE',
                      label: 'HIRE (Đề xuất tuyển)',
                      badge: 'Đạt',
                      badgeColor: 'bg-emerald-50 text-emerald-700',
                    },
                    {
                      value: 'NO_HIRE',
                      label: 'NO_HIRE (Không đạt)',
                      badge: 'Chưa đạt',
                      badgeColor: 'bg-amber-50 text-amber-800',
                    },
                    {
                      value: 'STRONG_NO_HIRE',
                      label: 'STRONG_NO_HIRE (Loại thẳng)',
                      badge: 'Loại',
                      badgeColor: 'bg-red-50 text-red-700',
                    },
                  ]}
                  className="mt-1 w-full"
                  triggerClassName="w-full rounded-2xl py-2 font-mono font-bold text-slate-900"
                />
              </div>
              <div>
                <label className="block font-bold text-slate-700">
                  Nhận xét Tổng kết của Giám khảo
                </label>
                <input
                  type="text"
                  disabled={isReadOnly}
                  value={activeSheet.comment}
                  onChange={(e) =>
                    onUpdateSheetMeta(
                      evalCandidate.id,
                      activeSheet.interviewerId,
                      activeSheet.recommendation,
                      e.target.value,
                    )
                  }
                  placeholder="Đánh giá chung sau buổi phỏng vấn..."
                  className="mt-1 w-full rounded-2xl border border-slate-200/90 bg-white px-3.5 py-2 text-slate-800 shadow-2xs focus:border-amber-400 focus:outline-none disabled:bg-slate-100"
                />
              </div>
            </div>
          </div>

          {/* Footer Submit Trigger */}
          <div className="mt-5 flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 pt-4">
            <span className="text-xs font-semibold text-slate-600">
              Phiếu của <strong>{activeSheet.interviewerName}</strong>:{' '}
              <strong className={activeSheet.submitted ? 'text-emerald-600' : 'text-amber-600'}>
                {activeSheet.submitted ? 'ĐÃ NỘP (BẤT BIẾN)' : 'BẢN NHÁP ĐỘC LẬP'}
              </strong>
            </span>

            {isAssignedInterviewer && (
              <button
                type="button"
                onClick={() => {
                  if (activeSheet.submitted) {
                    // Nếu đã nộp, gọi thẳng hàm để kích hoạt Guard EVAL_ALREADY_SUBMITTED (S4.3)
                    onSubmitSheet(evalCandidate.id, activeSheet.interviewerId);
                  } else {
                    // Mở khung xác nhận riêng biệt trước khi khóa bất biến
                    setConfirmSubmitOpen(true);
                  }
                }}
                className={cn(
                  'cursor-pointer rounded-2xl px-5 py-2.5 text-xs font-extrabold shadow-xs transition-all active:scale-95',
                  activeSheet.submitted
                    ? 'border border-slate-300 bg-slate-100 text-slate-700 hover:bg-slate-200'
                    : 'border border-amber-300/80 bg-amber-500 hover:bg-amber-400 text-slate-950',
                )}
              >
              {activeSheet.submitted ? 'Phiếu Đã Khóa Cố Định' : '✓ Xác Nhận & Nộp Phiếu Độc Lập'}
              </button>
            )}
          </div>
          </>
          )}
        </div>
      </div>
    </div>
      )}

      {/* =====================================================================
          ISOLATED MODAL 1: XÁC NHẬN NỘP PHIẾU BẤT BIẾN (IMMUTABLE SUBMIT DIALOG)
         ===================================================================== */}
      {activeSheet && (
      <AnimatedSpringDialog
        open={confirmSubmitOpen}
        onOpenChange={setConfirmSubmitOpen}
        title="Xác Nhận Nộp Phiếu Chấm Điểm"
        subtitle={`Ứng viên: ${evalCandidate.fullName} • Giám khảo: ${activeSheet.interviewerName}`}
      >
        <div className="space-y-4 text-xs">
          <div className="rounded-2xl border border-amber-200 bg-gradient-to-r from-amber-50/90 via-orange-50/50 to-white p-4 text-amber-950">
            <p className="font-bold flex items-center gap-1.5">
              <ShieldAlert className="h-4 w-4 text-amber-600 shrink-0" />
              Lưu ý quan trọng trước khi khóa phiếu:
            </p>
            <p className="mt-1 text-[11px] leading-relaxed text-amber-900">
              Để đảm bảo tính khách quan, sau khi bạn nhấn xác nhận nộp phiếu, toàn bộ điểm số và nhận
              xét sẽ được lưu cố định trên hệ thống và không thể chỉnh sửa lại.
            </p>
          </div>

          {/* Score Breakdown Summary */}
          <div className="rounded-2xl border border-slate-200 bg-slate-50/60 p-4 space-y-2.5">
            <div className="flex items-center justify-between border-b border-slate-200 pb-2">
              <span className="font-bold text-slate-800">Tổng hợp điểm tiêu chí của bạn:</span>
              <span className="font-mono text-sm font-black text-blue-700">
                Tổng điểm S = {livePreviewScore.toFixed(2)} / 5.0
              </span>
            </div>

            <div className="space-y-1.5">
              {criteria.map((c) => {
                const s = activeSheet.scores[c.id] ?? 3.0;
                const isKo = c.isKnockout && s <= 1.5;
                return (
                  <div
                    key={c.id}
                    className="flex items-center justify-between rounded-xl bg-white px-3 py-2 border border-slate-200/80"
                  >
                    <div>
                      <span className="font-bold text-slate-900">{c.name}</span>
                      <span className="ml-2 font-mono text-[10px] text-slate-500">
                        (Trọng số {c.weightPercent}%)
                      </span>
                      {isKo && (
                        <span className="ml-2 rounded bg-red-100 px-1.5 py-0.5 text-[10px] font-bold text-red-700">
                          Cảnh báo Điểm liệt!
                        </span>
                      )}
                    </div>
                    <span
                      className={cn(
                        'font-mono font-extrabold',
                        isKo ? 'text-red-600' : 'text-slate-900',
                      )}
                    >
                      {s.toFixed(1)} / 5.0
                    </span>
                  </div>
                );
              })}
            </div>

            <div className="flex items-center justify-between pt-2 border-t border-slate-200 text-xs">
              <span>
                Khuyến nghị cuối cùng:{' '}
                <strong className="font-mono text-violet-700">{activeSheet.recommendation}</strong>
              </span>
              <span>
                Ngưỡng đạt Job: <strong className="font-mono">{passThreshold.toFixed(1)}</strong>
              </span>
            </div>
          </div>

          <div className="flex justify-end gap-2.5 pt-2 border-t border-slate-100">
            <button
              type="button"
              onClick={() => setConfirmSubmitOpen(false)}
              className="cursor-pointer rounded-2xl border border-slate-200 bg-white px-4 py-2 font-semibold text-slate-600 hover:bg-slate-50"
            >
              Quay lại kiểm tra
            </button>
            <button
              type="button"
              onClick={() => {
                setConfirmSubmitOpen(false);
                onSubmitSheet(evalCandidate.id, activeSheet.interviewerId);
              }}
              className="cursor-pointer rounded-2xl border border-amber-300/80 bg-amber-500 hover:bg-amber-400 px-5 py-2 font-extrabold text-slate-950 shadow-xs"
            >
              ✓ Khóa & Nộp Phiếu Chính Thức
            </button>
          </div>
        </div>
      </AnimatedSpringDialog>
      )}

      {/* =====================================================================
          ISOLATED MODAL 2: BỘ CÂU HỎI GỢI Ý THEO BAREM (INTERVIEW QUESTION BANK)
         ===================================================================== */}
      <AnimatedSpringDialog
        open={questionGuideOpen}
        onOpenChange={setQuestionGuideOpen}
        title={`Cẩm Nang Câu Hỏi Phỏng Vấn Theo Barem — ${jobTitle}`}
        subtitle="Gợi ý câu hỏi tình huống (STAR) và câu hỏi đào sâu kỹ thuật tương ứng với từng tiêu chí trọng số"
      >
        <div className="space-y-3.5 text-xs">
          <div className="rounded-2xl border border-violet-200 bg-violet-50/70 p-3.5 text-violet-950">
            <p className="font-bold flex items-center gap-1.5">
              <Sparkles className="h-4 w-4 text-violet-600" />
              Hướng dẫn thẩm định độc lập dành cho Giám khảo:
            </p>
            <p className="mt-1 text-[11px] leading-relaxed text-violet-900">
              Sử dụng các câu hỏi chuẩn hóa dưới đây để đánh giá khách quan từng tiêu chí trên thang
              điểm 1.0 – 5.0, đặc biệt lưu ý các tiêu chí có gắn cờ <strong>Điểm liệt (Knock-out)</strong>.
            </p>
          </div>

          <div className="space-y-2.5 max-h-[380px] overflow-y-auto pr-1">
            {criteria.map((c, idx) => (
              <div
                key={c.id}
                className="rounded-2xl border border-slate-200 bg-white p-3.5 shadow-2xs space-y-1.5"
              >
                <div className="flex items-center justify-between">
                  <span className="font-extrabold text-slate-900">
                    {idx + 1}. {c.name} ({c.weightPercent}%)
                  </span>
                  {c.isKnockout && (
                    <span className="rounded-lg bg-red-100 px-2 py-0.5 text-[10px] font-bold text-red-700">
                      Tiêu chí Điểm liệt (Knock-out)
                    </span>
                  )}
                </div>
                <ul className="list-disc pl-5 space-y-1 text-[11px] text-slate-600">
                  <li>
                    Hãy chia sẻ một dự án thực tế gần đây nhất mà bạn áp dụng sâu năng lực{' '}
                    <strong>{c.name}</strong>? Bạn đã giải quyết bài toán khó nhất ở đó như thế nào?
                  </li>
                  <li>
                    Nếu gặp tình huống xung đột thiết kế hoặc giới hạn tài nguyên liên quan đến{' '}
                    <strong>{c.name}</strong>, bạn ưu tiên đánh đổi (trade-off) theo tiêu chí nào?
                  </li>
                </ul>
              </div>
            ))}
          </div>

          <div className="flex justify-end pt-2 border-t border-slate-100">
            <button
              type="button"
              onClick={() => setQuestionGuideOpen(false)}
              className="cursor-pointer rounded-2xl border border-amber-300/80 bg-amber-500 hover:bg-amber-400 px-5 py-2 font-extrabold text-slate-950 shadow-xs"
            >
              Đã hiểu & Quay lại chấm điểm
            </button>
          </div>
        </div>
      </AnimatedSpringDialog>
    </div>
  );
};
