import {
  closestCorners,
  CollisionDetection,
  DndContext,
  DragEndEvent,
  DragOverlay,
  DragStartEvent,
  PointerSensor,
  pointerWithin,
  useDraggable,
  useDroppable,
  useSensor,
  useSensors,
} from '@dnd-kit/core';
import {
  AlertTriangle,
  ArrowRight,
  Award,
  BarChart3,
  Briefcase,
  Building2,
  Calendar,
  CheckCircle2,
  ChevronRight,
  ClipboardCheck,
  Clock,
  Download,
  Eye,
  FileCheck2,
  FileSpreadsheet,
  FileText,
  Filter,
  GripVertical,
  Inbox,
  Kanban,
  Lock,
  Mail,
  MessageSquare,
  Plus,
  RotateCcw,
  Scale,
  ScrollText,
  Search,
  ShieldAlert,
  ShieldCheck,
  Sliders,
  TrendingUp,
  UserCheck,
  Users,
  X,
} from 'lucide-react';
import React, { useMemo, useState } from 'react';
import { GuardViolationState } from '@/components/animate-ui/guard-dialog';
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
import { AnalyticsDashboard } from '@/components/analytics/analytics-dashboard';
import { ActivityLogArchive } from '@/components/logs/activity-log-archive';
import { EvaluationStudioView } from '@/components/portals/evaluation-studio';
import { JobSetupView } from '@/components/portals/job-setup-view';
import {
  AccountUser,
  AtsPersistentState,
  CandidateCardData,
  computeCandidateMetrics,
  CriterionDef,
  exportRankingToCsv,
  JobItem,
  RecommendationType,
  RequisitionItem,
  StageCode,
  StageDef,
} from '@/lib/store';
import { cn } from '@/lib/utils';

export type KanbanFilterType = 'ALL' | 'RETURNING' | 'VARIANCE' | 'KNOCKOUT' | 'PENDING_OFFER';
export type CalibrationStatusFilter = 'ALL' | 'NEEDS_CALIB' | 'CALIBRATED' | 'KNOCKOUT' | 'BLIND_LOCK' | 'PASSED';

const kanbanCollisionDetection: CollisionDetection = (args) => {
  const pointerHits = pointerWithin(args);
  if (pointerHits.length > 0) return pointerHits;
  return closestCorners(args);
};

// =========================================================================
// KANBAN DRAGGABLE CARD COMPONENT
// =========================================================================
export const DraggableKanbanCard: React.FC<{
  card: CandidateCardData;
  stage: StageDef;
  enabledStages: StageDef[];
  criteria: CriterionDef[];
  passThreshold: number;
  onAttemptMove: (candidateId: number, toStageCode: StageCode) => void;
  onOpen360: (candidateId: number) => void;
  onOpenSchedule: (candidateId: number) => void;
  onOpenCalibration: (candidateId: number) => void;
  onOpenStudio: (candidateId: number) => void;
}> = ({
  card,
  stage,
  enabledStages,
  criteria,
  passThreshold,
  onAttemptMove,
  onOpen360,
  onOpenSchedule,
  onOpenCalibration,
  onOpenStudio,
}) => {
  const { attributes, listeners, setNodeRef, isDragging } = useDraggable({
    id: `card-${card.id}`,
    data: { candidateId: card.id, fromStageCode: card.stageCode },
  });

  const m = computeCandidateMetrics(card, criteria);
  const nonTerminalOrdered = enabledStages
    .filter((s) => s.code !== 'REJECTED')
    .sort((a, b) => a.order - b.order);
  const currIdx = nonTerminalOrdered.findIndex((s) => s.code === stage.code);
  const nextStageObj =
    currIdx >= 0 && currIdx + 1 < nonTerminalOrdered.length
      ? nonTerminalOrdered[currIdx + 1]
      : undefined;

  return (
    <div
      ref={setNodeRef}
      {...listeners}
      {...attributes}
      className={cn(
        'group relative flex cursor-grab flex-col justify-between rounded-2xl border bg-white p-3.5 shadow-xs transition-all hover:shadow-md active:cursor-grabbing',
        isDragging && 'opacity-35 border-blue-400 ring-2 ring-blue-300 shadow-none',
        m.isDisqualified
          ? 'border-red-300 ring-1 ring-red-100'
          : m.hasVarianceAlert && !card.calibrated
            ? 'border-amber-300 ring-1 ring-amber-100'
            : 'border-slate-200/90',
      )}
    >
      <div>
        <div className="mb-2 flex items-start justify-between gap-1.5">
          <div className="flex min-w-0 flex-wrap items-center gap-1">
            {card.isReturningCandidate && (
              <span
                title={card.previousApplicationsNote}
                className="inline-flex shrink-0 whitespace-nowrap items-center gap-1 rounded-md border border-amber-300 bg-amber-50 px-1.5 py-0.5 text-[10px] font-bold text-amber-800"
              >
                Ứng viên cũ
              </span>
            )}
            {card.cvReview && (
              <span
                title={card.cvReview.note}
                className={cn(
                  'inline-flex shrink-0 whitespace-nowrap items-center gap-1 rounded-md px-1.5 py-0.5 text-[10px] font-bold',
                  card.cvReview.decision === 'QUALIFIED'
                    ? 'bg-emerald-50 text-emerald-700 ring-1 ring-emerald-200'
                    : card.cvReview.decision === 'HOLD'
                      ? 'bg-amber-50 text-amber-800 ring-1 ring-amber-200'
                      : 'bg-red-50 text-red-700 ring-1 ring-red-200',
                )}
              >
                CV {card.cvReview.fitScore.toFixed(1)}
              </span>
            )}
            {m.isDisqualified && (
              <span className="inline-flex shrink-0 whitespace-nowrap items-center gap-1 rounded-md bg-red-600 px-1.5 py-0.5 text-[10px] font-bold text-white">
                <ShieldAlert className="h-3 w-3 shrink-0" />
                Điểm liệt
              </span>
            )}
            {m.hasVarianceAlert && !m.isDisqualified && (
              <span
                className={cn(
                  'inline-flex shrink-0 whitespace-nowrap items-center gap-1 rounded-md px-1.5 py-0.5 text-[10px] font-bold',
                  card.calibrated
                    ? 'bg-emerald-50 text-emerald-700 ring-1 ring-emerald-300'
                    : 'bg-amber-100 text-amber-900 ring-1 ring-amber-400',
                )}
              >
                <AlertTriangle className="h-3 w-3 shrink-0" />
                {card.calibrated ? 'Đã hiệu chuẩn' : 'Lệch điểm'}
              </span>
            )}
          </div>

          <span
            title="Kéo thẻ sang cột khác hoặc thả lên thanh vòng phía trên"
            className="shrink-0 rounded-lg p-1 text-slate-400 group-hover:bg-slate-100 group-hover:text-slate-600"
          >
            <GripVertical className="h-4 w-4" />
          </span>
        </div>

        <div className="min-h-[3.25rem]">
          <h3 className="line-clamp-1 text-xs font-bold text-slate-900" title={card.fullName}>
            {card.fullName}
          </h3>
          <p className="mt-0.5 line-clamp-2 text-[11px] leading-relaxed text-slate-500">
            {card.experience}
          </p>
        </div>

        <div className="mt-2.5 flex items-center justify-between gap-2 rounded-xl bg-slate-50 px-2.5 py-1.5 text-[11px]">
          <span className="whitespace-nowrap font-medium text-slate-600">
            HĐ:{' '}
            <strong className="font-mono text-slate-900 tabular-nums">
              {m.submittedCount}/{m.panelSize}
            </strong>
          </span>
          {m.panelSize === 0 ? (
            <span className="whitespace-nowrap font-semibold text-slate-500">Chưa xếp HĐ</span>
          ) : m.allSubmitted && m.overallScore !== null ? (
            <span
              className={cn(
                'whitespace-nowrap font-mono font-bold tabular-nums',
                m.isDisqualified
                  ? 'text-red-600'
                  : m.overallScore >= passThreshold
                    ? 'text-emerald-600'
                    : 'text-amber-600',
              )}
            >
              S = {m.overallScore.toFixed(2)}
            </span>
          ) : (
            <span className="inline-flex whitespace-nowrap items-center gap-1 font-semibold text-blue-600">
              <Lock className="h-3 w-3 shrink-0" />
              Đang bảo mật
            </span>
          )}
        </div>

        {card.stageCode === 'OFFER' && (
          <div className="mt-2 flex items-center justify-between gap-2 rounded-xl border border-slate-200 bg-white px-2.5 py-1.5 text-[10px]">
            <span className="whitespace-nowrap font-semibold text-slate-600">HM Duyệt Offer:</span>
            {card.offerApprovedByHm ? (
              <span className="inline-flex whitespace-nowrap items-center gap-1 font-bold text-emerald-700">
                <CheckCircle2 className="h-3 w-3 shrink-0" />
                Đã duyệt
              </span>
            ) : (
              <span className="whitespace-nowrap font-bold text-amber-700">Chờ HM duyệt</span>
            )}
          </div>
        )}
      </div>

      <div
        onPointerDown={(e) => e.stopPropagation()}
        className="mt-3 flex items-center justify-between gap-2 border-t border-slate-100 pt-2.5"
      >
        {nextStageObj && card.stageCode !== 'HIRED' && card.stageCode !== 'REJECTED' ? (
          <button
            type="button"
            title={`Chuyển tiếp sang vòng ${nextStageObj.name}`}
            onClick={() => onAttemptMove(card.id, nextStageObj.code)}
            className="min-w-0 flex-1 truncate whitespace-nowrap cursor-pointer rounded-xl bg-blue-600 px-2.5 py-1.5 text-[11px] font-bold text-white shadow-2xs transition-all hover:bg-blue-500 active:scale-95"
          >
            → {nextStageObj.code}
          </button>
        ) : (
          <span className="shrink-0 whitespace-nowrap rounded-lg bg-slate-100 px-2.5 py-1 font-mono text-[10px] font-bold text-slate-600">
            {card.stageCode}
          </span>
        )}
        <RowSettingsMenu
          compact
          accent="blue"
          label="Cài đặt"
          ariaLabel={`Thao tác ứng viên ${card.fullName}`}
          items={[
            {
              key: '360',
              label: 'Xem Hồ sơ 360°',
              description: 'CV PDF, đánh giá sơ loại & log chuyển vòng',
              icon: Eye,
              tone: 'blue',
              onClick: () => onOpen360(card.id),
            },
            {
              key: 'schedule',
              label: 'Xếp lịch & Hội đồng Phỏng vấn',
              description: card.interviewScheduledAt
                ? `Lịch hiện tại: ${card.interviewScheduledAt}`
                : 'Chọn giám khảo & tạo phòng họp Meet',
              icon: Calendar,
              tone: 'indigo',
              onClick: () => onOpenSchedule(card.id),
            },
            {
              key: 'studio',
              label: 'Xem Phiếu Chấm Hội Đồng',
              description: 'Theo dõi tiến độ chấm điểm độc lập của hội đồng',
              icon: ClipboardCheck,
              tone: 'sky',
              onClick: () => onOpenStudio(card.id),
            },
            ...(m.hasVarianceAlert && !m.isDisqualified
              ? ([
                  {
                    key: 'calibration',
                    label: card.calibrated
                      ? 'Xem / Cập nhật Biên bản Hiệu chuẩn'
                      : 'Ký Biên bản Hiệu chuẩn',
                    description: 'Giải trình độ lệch điểm hội đồng Δ ≥ 2.0',
                    icon: Scale,
                    tone: 'amber',
                    dividerBefore: true,
                    onClick: () => onOpenCalibration(card.id),
                  },
                ] satisfies RowActionItem[])
              : []),
            ...(card.stageCode !== 'HIRED' && card.stageCode !== 'REJECTED'
              ? ([
                  {
                    key: 'reject',
                    label: 'Loại hồ sơ (REJECTED)',
                    description: 'Chuyển sang trạng thái từ chối (bắt buộc nhập lý do)',
                    icon: X,
                    tone: 'danger',
                    dividerBefore: true,
                    onClick: () => onAttemptMove(card.id, 'REJECTED'),
                  },
                ] satisfies RowActionItem[])
              : []),
          ]}
        />
      </div>
    </div>
  );
};

// =========================================================================
// KANBAN QUICK STAGE DROP & SCROLL PILL
// =========================================================================
const DroppableQuickStagePill: React.FC<{
  stage: StageDef;
  index: number;
  count: number;
  isDraggingAny: boolean;
  isSourceStage: boolean;
  onScrollToColumn: () => void;
}> = ({ stage, index, count, isDraggingAny, isSourceStage, onScrollToColumn }) => {
  const { isOver, setNodeRef } = useDroppable({
    id: `quick-stage-${stage.code}`,
    data: { stageCode: stage.code },
  });

  return (
    <button
      ref={setNodeRef}
      type="button"
      onClick={onScrollToColumn}
      title={
        isDraggingAny
          ? `Thả thẻ vào vòng "${stage.name}"`
          : `Cuộn nhanh đến cột "${stage.name}"`
      }
      className={cn(
        'inline-flex cursor-pointer items-center gap-1.5 rounded-xl border px-2.5 py-1.5 text-[11px] font-bold transition-all',
        isOver
          ? 'scale-105 border-blue-500 bg-blue-600 text-white shadow-md ring-2 ring-blue-400/40'
          : isDraggingAny && !isSourceStage
            ? stage.code === 'REJECTED'
              ? 'border-rose-300 border-dashed bg-rose-50/70 text-rose-800 hover:bg-rose-100'
              : 'border-blue-300 border-dashed bg-blue-50/60 text-blue-800 hover:bg-blue-100'
            : stage.code === 'REJECTED'
              ? 'border-rose-200 bg-rose-50/60 text-rose-700 hover:bg-rose-100'
              : 'border-slate-200 bg-slate-50 text-slate-700 hover:border-blue-300 hover:bg-blue-50/50',
      )}
    >
      <span
        className={cn(
          'font-mono text-[10px] font-extrabold',
          isOver ? 'text-blue-100' : 'text-slate-400',
        )}
      >
        #{index + 1}
      </span>
      <span className="whitespace-nowrap">{stage.name}</span>
      <span
        className={cn(
          'rounded-md px-1.5 py-0.2 font-mono text-[10px] font-extrabold tabular-nums',
          isOver ? 'bg-white/20 text-white' : 'bg-white text-slate-700 ring-1 ring-slate-200',
        )}
      >
        {count}
      </span>
    </button>
  );
};

// =========================================================================
// KANBAN DROPPABLE COLUMN COMPONENT
// =========================================================================
export const DroppableKanbanColumn: React.FC<{
  stage: StageDef;
  children: React.ReactNode;
  count: number;
  columnRef?: (el: HTMLDivElement | null) => void;
}> = ({ stage, children, count, columnRef }) => {
  const { isOver, setNodeRef } = useDroppable({
    id: `stage-${stage.code}`,
    data: { stageCode: stage.code },
  });

  const mergedRef = React.useCallback(
    (node: HTMLDivElement | null) => {
      setNodeRef(node);
      columnRef?.(node);
    },
    [setNodeRef, columnRef],
  );

  return (
    <div
      ref={mergedRef}
      className={cn(
        'flex min-h-[480px] w-full shrink-0 flex-col rounded-2xl border p-3 transition-all md:w-[272px] md:min-w-[272px] xl:flex-1',
        isOver
          ? 'border-blue-500 bg-blue-50/60 ring-2 ring-blue-500/20'
          : stage.code === 'REJECTED'
            ? 'border-rose-200/80 bg-rose-50/35'
            : 'border-slate-200/90 bg-slate-100/75',
      )}
    >
      <div className="mb-3 flex items-center justify-between gap-2 border-b border-slate-200/70 px-1 pb-2.5">
        <span className="truncate text-xs font-extrabold text-slate-800">{stage.name}</span>
        <span className="shrink-0 rounded-lg bg-white px-2 py-0.5 font-mono text-xs font-bold text-slate-700 shadow-2xs ring-1 ring-slate-200 tabular-nums">
          {count}
        </span>
      </div>
      <div className="flex-1 space-y-2.5">{children}</div>
    </div>
  );
};

// =========================================================================
// MAIN HR PORTAL VIEW INTERFACE
// =========================================================================
export interface HrPortalViewProps {
  activeSection: string;
  onSelectSection: (section: string) => void;
  currentUser: AccountUser;
  store: AtsPersistentState;
  setStore: React.Dispatch<React.SetStateAction<AtsPersistentState>>;
  selectedJob: JobItem;
  onSelectJobId: (jobId: number) => void;
  onOpenCandidate360: (candidateId: number) => void;
  onOpenEmailOutbox: () => void;
  onTriggerViolation: (v: Omit<GuardViolationState, 'open'>) => void;
  appendAudit: (action: string, detail: string) => void;
  // Kanban Drag & Move Actions
  onAttemptMoveStage: (candidateId: number, toStageCode: StageCode) => void;
  onOpenScheduleModal: (candidateId: number) => void;
  onOpenCalibrationModal: (candidateId: number) => void;
  // Job & Criteria Setup Actions
  onCreateRequisition: (title: string, headcount: number, salaryRange: string) => void;
  onDecideRequisition: (reqId: number, decision: 'APPROVED' | 'REJECTED') => void;
  onCreateJobFromReq: (req: RequisitionItem) => void;
  onUpdateJobConfig: (
    jobId: number,
    patch: Partial<Pick<JobItem, 'headcount' | 'passScoreThreshold' | 'status'>>,
  ) => void;
  onSaveStages: (jobId: number, stages: StageDef[]) => void;
  onSaveCriteria: (jobId: number, criteria: CriterionDef[]) => void;
  // Studio actions (when HR views Studio under Blind Lock)
  selectedEvalCandidateId: number;
  onSelectEvalCandidateId: (id: number) => void;
  onUpdateSheetScore: (
    candId: number,
    interviewerId: number,
    criterionId: number,
    score: number,
  ) => void;
  onUpdateSheetCriterionComment: (
    candId: number,
    interviewerId: number,
    criterionId: number,
    comment: string,
  ) => void;
  onUpdateSheetMeta: (
    candId: number,
    interviewerId: number,
    recommendation: RecommendationType,
    overallComment: string,
  ) => void;
  onSubmitSheet: (candId: number, interviewerId: number) => void;
}

export const HrPortalView: React.FC<HrPortalViewProps> = ({
  activeSection,
  onSelectSection,
  currentUser,
  store,
  setStore,
  selectedJob,
  onSelectJobId,
  onOpenCandidate360,
  onOpenEmailOutbox,
  onTriggerViolation,
  appendAudit,
  onAttemptMoveStage,
  onOpenScheduleModal,
  onOpenCalibrationModal,
  onCreateRequisition,
  onDecideRequisition,
  onCreateJobFromReq,
  onUpdateJobConfig,
  onSaveStages,
  onSaveCriteria,
  selectedEvalCandidateId,
  onSelectEvalCandidateId,
  onUpdateSheetScore,
  onUpdateSheetCriterionComment,
  onUpdateSheetMeta,
  onSubmitSheet,
}) => {
  // Local Kanban state
  const [kanbanSearch, setKanbanSearch] = useState('');
  const [appliedKanbanSearch, setAppliedKanbanSearch] = useState('');
  const [kanbanFilter, setKanbanFilter] = useState<KanbanFilterType>('ALL');
  const [activeDragCardId, setActiveDragCardId] = useState<number | null>(null);
  const columnRefs = React.useRef<Record<string, HTMLDivElement | null>>({});

  // Local Calibration table search, filter & pagination (default 10 items)
  const [calibSearch, setCalibSearch] = useState('');
  const [appliedCalibSearch, setAppliedCalibSearch] = useState('');
  const [calibStatusFilter, setCalibStatusFilter] = useState<CalibrationStatusFilter>('ALL');
  const [calibPage, setCalibPage] = useState(1);
  const [calibPageSize, setCalibPageSize] = useState(10);

  // DnD Sensors
  const sensors = useSensors(
    useSensor(PointerSensor, {
      activationConstraint: { distance: 6 },
    }),
  );

  // Candidates belonging to the currently selected Job
  const jobCandidates = useMemo(() => {
    return store.candidates.filter((c) => c.jobId === selectedJob.id);
  }, [store.candidates, selectedJob.id]);

  // Candidates filtered for the Kanban board
  const filteredKanbanCandidates = useMemo(() => {
    return jobCandidates.filter((cand) => {
      if (appliedKanbanSearch.trim()) {
        const q = appliedKanbanSearch.trim().toLowerCase();
        const match =
          cand.fullName.toLowerCase().includes(q) ||
          cand.email.toLowerCase().includes(q) ||
          cand.phone.includes(q);
        if (!match) return false;
      }
      const m = computeCandidateMetrics(cand, selectedJob.criteria);
      if (kanbanFilter === 'RETURNING') return cand.isReturningCandidate;
      if (kanbanFilter === 'VARIANCE') return m.hasVarianceAlert;
      if (kanbanFilter === 'KNOCKOUT') return m.isDisqualified;
      if (kanbanFilter === 'PENDING_OFFER') return cand.stageCode === 'OFFER' && !cand.offerApprovedByHm;
      return true;
    });
  }, [jobCandidates, appliedKanbanSearch, kanbanFilter, selectedJob.criteria]);

  // Candidates filtered, sorted & paginated for Calibration Comparison Table
  const filteredCalibrationCandidates = useMemo(() => {
    const q = appliedCalibSearch.trim().toLowerCase();
    return jobCandidates
      .filter((cand) => {
        if (q) {
          const hit =
            cand.fullName.toLowerCase().includes(q) ||
            cand.email.toLowerCase().includes(q) ||
            cand.stageCode.toLowerCase().includes(q);
          if (!hit) return false;
        }
        const m = computeCandidateMetrics(cand, selectedJob.criteria);
        if (calibStatusFilter === 'KNOCKOUT') return m.isDisqualified;
        if (calibStatusFilter === 'NEEDS_CALIB') return m.hasVarianceAlert && !cand.calibrated;
        if (calibStatusFilter === 'CALIBRATED') return m.hasVarianceAlert && cand.calibrated;
        if (calibStatusFilter === 'BLIND_LOCK') return !m.allSubmitted;
        if (calibStatusFilter === 'PASSED') {
          return m.allSubmitted && !m.isDisqualified && (!m.hasVarianceAlert || cand.calibrated);
        }
        return true;
      })
      .slice()
      .sort((a, b) => {
        const ma = computeCandidateMetrics(a, selectedJob.criteria);
        const mb = computeCandidateMetrics(b, selectedJob.criteria);
        return (mb.overallScore ?? -1) - (ma.overallScore ?? -1);
      });
  }, [jobCandidates, appliedCalibSearch, calibStatusFilter, selectedJob.criteria]);

  const paginatedCalibrationCandidates = useMemo(() => {
    const start = (calibPage - 1) * calibPageSize;
    return filteredCalibrationCandidates.slice(start, start + calibPageSize);
  }, [filteredCalibrationCandidates, calibPage, calibPageSize]);

  const activeDragCard = useMemo(
    () => store.candidates.find((c) => c.id === activeDragCardId),
    [store.candidates, activeDragCardId],
  );

  const handleDragStart = (event: DragStartEvent) => {
    const id = event.active.data.current?.candidateId as number | undefined;
    if (id) setActiveDragCardId(id);
  };

  const handleDragEnd = (event: DragEndEvent) => {
    setActiveDragCardId(null);
    const candidateId = event.active.data.current?.candidateId as number | undefined;
    const toStageCode = event.over?.data.current?.stageCode as StageCode | undefined;
    if (candidateId && toStageCode) {
      onAttemptMoveStage(candidateId, toStageCode);
    }
  };

  // KPI Calculations across entire ATS for HR Hub
  const totalPublishedJobs = useMemo(
    () => store.jobs.filter((j) => j.status === 'PUBLISHED').length,
    [store.jobs],
  );

  const totalActivePipelineCandidates = useMemo(() => {
    return store.candidates.filter(
      (c) => c.stageCode !== 'HIRED' && c.stageCode !== 'REJECTED',
    ).length;
  }, [store.candidates]);

  const totalAllHeadcount = useMemo(
    () => store.jobs.reduce((sum, j) => sum + j.headcount, 0),
    [store.jobs],
  );

  const totalAllFilled = useMemo(
    () => store.jobs.reduce((sum, j) => sum + j.filledCount, 0),
    [store.jobs],
  );

  const pendingRequisitionsCount = useMemo(
    () => store.requisitions.filter((r) => r.status === 'PENDING').length,
    [store.requisitions],
  );

  const totalVarianceAlerts = useMemo(() => {
    return store.candidates.filter((c) => {
      const cJob = store.jobs.find((j) => j.id === c.jobId) ?? selectedJob;
      const m = computeCandidateMetrics(c, cJob.criteria);
      return m.hasVarianceAlert && !c.calibrated;
    }).length;
  }, [store.candidates, store.jobs, selectedJob]);

  return (
    <div className="space-y-6">
      {/* =========================================================================
          TOP EXECUTIVE HERO: HR OPERATIONS HUB COCKPIT (OCEAN-BLUE -> SKY -> CYAN)
         ========================================================================= */}
      <RoleHeroBanner gradientClassName="bg-gradient-to-br from-blue-700 via-sky-700 to-cyan-700">
        {/* Tier 1: Executive Identity & High-Priority Quick Actions */}
        <div className="flex flex-col gap-5 lg:flex-row lg:items-center lg:justify-between">
          <div className="max-w-2xl space-y-2">
            <div className="flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center gap-1.5 rounded-xl border border-white/20 bg-white/10 px-3 py-1 font-mono text-[10px] font-extrabold tracking-wider text-white uppercase backdrop-blur-xs">
                <Briefcase className="h-3.5 w-3.5 text-amber-300" aria-hidden="true" />
                TRUNG TÂM ĐIỀU HÀNH TUYỂN DỤNG (HR HUB)
              </span>
              <span className="inline-flex items-center rounded-xl border border-white/20 bg-white/10 px-3 py-1 font-mono text-[10px] font-semibold text-sky-100 backdrop-blur-xs">
                Chuyên viên: {currentUser.fullName}
              </span>
            </div>

            <h1 className="text-xl font-extrabold tracking-tight text-white sm:text-2xl">
              Trung Tâm Điều Phối Tuyển Dụng &amp; Vận Hành Pipeline
            </h1>
            <p className="text-xs leading-relaxed text-sky-100/95">
              Điều phối toàn diện luồng ứng viên qua bảng Kanban trực quan, thẩm định CV 360°, duyệt phiếu
              định biên từ các trưởng bộ phận, cấu hình barem điểm ∑wᵢ = 100% và theo dõi phễu chuyển đổi.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5 shrink-0">
            <button
              type="button"
              onClick={onOpenEmailOutbox}
              className="inline-flex cursor-pointer items-center gap-1.5 rounded-2xl bg-white px-4 py-2.5 text-xs font-extrabold text-sky-800 shadow-md transition-all hover:bg-sky-50 hover:shadow-lg active:scale-95"
            >
              <Mail className="h-4 w-4 text-sky-700" aria-hidden="true" />
              Mở Hộp Thư (.ics)
              <span className="rounded-lg bg-sky-100 px-1.5 py-0.5 font-mono text-[10px] font-extrabold text-sky-800 tabular-nums">
                {store.emailOutbox.length}
              </span>
            </button>

            <button
              type="button"
              onClick={() => exportRankingToCsv(selectedJob, jobCandidates, selectedJob.criteria)}
              className="inline-flex cursor-pointer items-center gap-1.5 rounded-2xl border border-white/25 bg-white/12 px-4 py-2.5 text-xs font-bold text-white backdrop-blur-xs transition-all hover:bg-white/20 active:scale-95"
            >
              <Download className="h-4 w-4 text-emerald-200" aria-hidden="true" />
              Xuất Ranking CSV
            </button>
          </div>
        </div>

        {/* Tier 2: Compact Workspace Switcher Strip */}
        <div className="mt-5 flex flex-wrap items-center gap-2 border-t border-white/15 pt-4">
          <button
            type="button"
            onClick={() => onSelectSection('hr-kanban')}
            className={cn(
              'inline-flex cursor-pointer items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-bold transition-all',
              activeSection === 'hr-kanban'
                ? 'bg-white text-sky-800 shadow-md'
                : 'border border-white/20 bg-white/10 text-white hover:bg-white/20',
            )}
          >
            <Kanban className="h-4 w-4" aria-hidden="true" />
            Bảng Kanban ({jobCandidates.length})
          </button>
          <button
            type="button"
            onClick={() => onSelectSection('hr-jobs')}
            className={cn(
              'inline-flex cursor-pointer items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-bold transition-all',
              activeSection === 'hr-jobs'
                ? 'bg-white text-sky-800 shadow-md'
                : 'border border-white/20 bg-white/10 text-white hover:bg-white/20',
            )}
          >
            <Sliders className="h-4 w-4" aria-hidden="true" />
            Job &amp; Định Biên {pendingRequisitionsCount > 0 && `(${pendingRequisitionsCount})`}
          </button>
          <button
            type="button"
            onClick={() => onSelectSection('hr-calibration')}
            className={cn(
              'inline-flex cursor-pointer items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-bold transition-all',
              activeSection === 'hr-calibration'
                ? 'bg-white text-sky-800 shadow-md'
                : 'border border-white/20 bg-white/10 text-white hover:bg-white/20',
            )}
          >
            <Scale className="h-4 w-4" aria-hidden="true" />
            Hiệu chuẩn {totalVarianceAlerts > 0 && `(${totalVarianceAlerts})`}
          </button>
          <button
            type="button"
            onClick={() => onSelectSection('hr-studio')}
            className={cn(
              'inline-flex cursor-pointer items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-bold transition-all',
              activeSection === 'hr-studio'
                ? 'bg-white text-sky-800 shadow-md'
                : 'border border-white/20 bg-white/10 text-white hover:bg-white/20',
            )}
          >
            <ClipboardCheck className="h-4 w-4" aria-hidden="true" />
            Phiếu Chấm
          </button>
          <button
            type="button"
            onClick={() => onSelectSection('hr-analytics')}
            className={cn(
              'inline-flex cursor-pointer items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-bold transition-all',
              activeSection === 'hr-analytics'
                ? 'bg-white text-sky-800 shadow-md'
                : 'border border-white/20 bg-white/10 text-white hover:bg-white/20',
            )}
          >
            <BarChart3 className="h-4 w-4" aria-hidden="true" />
            Phễu Analytics
          </button>
          <button
            type="button"
            onClick={() => onSelectSection('hr-logs')}
            className={cn(
              'inline-flex cursor-pointer items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-bold transition-all',
              activeSection === 'hr-logs'
                ? 'bg-white text-sky-800 shadow-md'
                : 'border border-white/20 bg-white/10 text-white hover:bg-white/20',
            )}
          >
            <ScrollText className="h-4 w-4" aria-hidden="true" />
            Kho Nhật Ký
          </button>
        </div>

        {/* Tier 3: Animated 4 KPI Metric Strip */}
        <StaggerGrid className="mt-5 grid grid-cols-2 gap-3 border-t border-white/15 pt-5 sm:grid-cols-4">
          <StaggerItem className="rounded-2xl border border-white/20 bg-white/10 p-4 backdrop-blur-xs">
            <span className="text-[11px] font-semibold text-sky-100 uppercase">
              Chiến Dịch Đang Mở
            </span>
            <div className="mt-1 flex items-baseline gap-2">
              <AnimatedNumber
                value={totalPublishedJobs}
                className="font-mono text-2xl font-black text-white tabular-nums"
              />
              <span className="text-xs text-sky-100 tabular-nums">/ {store.jobs.length} Jobs</span>
            </div>
            <p className="mt-1 text-[11px] text-sky-100/85 tabular-nums">
              {pendingRequisitionsCount} phiếu định biên chờ duyệt
            </p>
          </StaggerItem>

          <StaggerItem className="rounded-2xl border border-white/20 bg-white/10 p-4 backdrop-blur-xs">
            <span className="text-[11px] font-semibold text-sky-100 uppercase">
              Ứng Viên Đang Xử Lý
            </span>
            <div className="mt-1 flex items-baseline gap-2">
              <AnimatedNumber
                value={totalActivePipelineCandidates}
                className="font-mono text-2xl font-black text-white tabular-nums"
              />
              <span className="text-xs text-sky-100">hồ sơ trong luồng</span>
            </div>
            <p className="mt-1 text-[11px] text-sky-100/85 tabular-nums">
              Tổng {store.candidates.length} hồ sơ toàn hệ thống
            </p>
          </StaggerItem>

          <StaggerItem className="rounded-2xl border border-white/20 bg-white/10 p-4 backdrop-blur-xs">
            <span className="text-[11px] font-semibold text-sky-100 uppercase">
              Tỷ Lệ Đáp Ứng Định Biên
            </span>
            <div className="mt-1 flex items-baseline gap-2">
              <AnimatedNumber
                value={totalAllFilled}
                className="font-mono text-2xl font-black text-emerald-200 tabular-nums"
              />
              <span className="text-xs text-emerald-100 tabular-nums">
                / {totalAllHeadcount}{' '}
                {totalAllHeadcount > 0
                  ? `(${Math.round((totalAllFilled / totalAllHeadcount) * 100)}%)`
                  : ''}
              </span>
            </div>
            <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-white/20">
              <div
                className="h-full bg-emerald-300 rounded-full transition-all duration-300"
                style={{
                  width: `${
                    totalAllHeadcount > 0
                      ? Math.min(100, (totalAllFilled / totalAllHeadcount) * 100)
                      : 0
                  }%`,
                }}
              />
            </div>
          </StaggerItem>

          <StaggerItem className="rounded-2xl border border-white/20 bg-white/10 p-4 backdrop-blur-xs">
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-semibold text-sky-100 uppercase">
                Hộp Thư Tự Động
              </span>
              <button
                type="button"
                onClick={onOpenEmailOutbox}
                className="cursor-pointer font-bold text-xs text-amber-200 hover:text-white underline"
              >
                Mở Outbox
              </button>
            </div>
            <div className="mt-1 flex items-baseline gap-2">
              <AnimatedNumber
                value={store.emailOutbox.length}
                className="font-mono text-2xl font-black text-white tabular-nums"
              />
              <span className="text-xs text-sky-100">email đã gửi</span>
            </div>
            <p className="mt-1 text-[11px] text-sky-100/85">Kèm tệp lịch (.ics) tự động</p>
          </StaggerItem>
        </StaggerGrid>
      </RoleHeroBanner>

      {/* =========================================================================
          SECTION 1: HR-KANBAN (DRAG & DROP KANBAN PIPELINE)
         ========================================================================= */}
      {activeSection === 'hr-kanban' && (
        <MotionSection key="hr-kanban" className="space-y-4">
          {/* Search, Multi-Filter & Concurrent Headcount Guard Bar */}
          <div className="space-y-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-2xs">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-3">
              <div className="flex flex-wrap items-center gap-2.5">
                <ModernSelect<number>
                  value={selectedJob.id}
                  onChange={(val) => onSelectJobId(Number(val))}
                  options={store.jobs.map((j) => ({
                    value: j.id,
                    label: `#${j.id} ${j.title}`,
                    badge: `${j.filledCount}/${j.headcount}`,
                    badgeColor:
                      j.filledCount >= j.headcount
                        ? 'bg-red-50 text-red-700'
                        : 'bg-emerald-50 text-emerald-700',
                  }))}
                  triggerClassName="rounded-2xl"
                />

                <span
                  className={cn(
                    'rounded-xl px-2.5 py-1 font-mono text-[11px] font-bold ring-1 tabular-nums',
                    selectedJob.status === 'PUBLISHED'
                      ? 'bg-emerald-50 text-emerald-700 ring-emerald-200'
                      : selectedJob.status === 'CLOSED'
                        ? 'bg-slate-100 text-slate-600 ring-slate-200'
                        : 'bg-amber-50 text-amber-800 ring-amber-200',
                  )}
                >
                  {selectedJob.status} · Đã tuyển {selectedJob.filledCount}/{selectedJob.headcount}
                </span>

                <span className="rounded-xl bg-blue-50 px-2.5 py-1 font-mono text-[11px] font-bold text-blue-700 ring-1 ring-blue-200/70 tabular-nums">
                  Ngưỡng S ≥ {selectedJob.passScoreThreshold.toFixed(1)}
                </span>
              </div>

              <button
                type="button"
                onClick={() => {
                  onTriggerViolation({
                    code: 'GUARD_HEADCOUNT_FULL',
                    message:
                      'Khi 2 nhân sự HR đồng thời chốt tuyển 2 ứng viên vào 1 vị trí trống cuối cùng: giao dịch đầu tiên sẽ được ghi nhận hợp lệ, giao dịch thứ hai tự động bị chặn để tránh tuyển vượt định biên cho phép.',
                    candidateName: 'Kiểm tra Chốt tuyển Đồng thời',
                    fromStageName: 'OFFER',
                    toStageName: 'HIRED',
                  });
                }}
                className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl border border-sky-200 bg-sky-50 px-3.5 py-1.5 text-xs font-bold text-sky-800 hover:bg-sky-100 transition-colors"
              >
                <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />
                Kiểm tra Chốt tuyển Đồng thời
              </button>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex flex-wrap items-center gap-2">
                <div className="flex items-center gap-1.5">
                  <div className="relative w-56 sm:w-64">
                    <Search className="pointer-events-none absolute top-1/2 left-3 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
                    <input
                      type="text"
                      value={kanbanSearch}
                      onChange={(e) => {
                        setKanbanSearch(e.target.value);
                        setAppliedKanbanSearch(e.target.value);
                      }}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') setAppliedKanbanSearch(kanbanSearch.trim());
                      }}
                      placeholder="Tìm tên, email, SĐT..."
                      className="w-full rounded-2xl border border-slate-200/90 bg-slate-50/70 py-1.5 pr-7 pl-8 text-xs font-medium text-slate-800 placeholder:text-slate-400 focus:border-amber-400 focus:bg-white focus:outline-none focus:ring-2 focus:ring-amber-400/20"
                    />
                    {kanbanSearch && (
                      <button
                        type="button"
                        onClick={() => {
                          setKanbanSearch('');
                          setAppliedKanbanSearch('');
                        }}
                        title="Xóa tìm kiếm"
                        className="absolute top-1/2 right-2 -translate-y-1/2 cursor-pointer rounded-full p-0.5 text-slate-400 hover:bg-slate-200/60 hover:text-slate-600"
                      >
                        <X className="h-3 w-3" />
                      </button>
                    )}
                  </div>

                  <button
                    type="button"
                    onClick={() => setAppliedKanbanSearch(kanbanSearch.trim())}
                    className="inline-flex cursor-pointer items-center gap-1 rounded-2xl bg-amber-500 px-3 py-1.5 text-xs font-extrabold text-slate-950 shadow-sm shadow-amber-500/20 hover:bg-amber-400 transition-all active:scale-95"
                  >
                    <Search className="h-3.5 w-3.5" />
                    Tìm kiếm
                  </button>
                </div>

                <ModernSelect<KanbanFilterType>
                  value={kanbanFilter}
                  onChange={(val) => setKanbanFilter(val)}
                  options={[
                    { value: 'ALL', label: `Tất cả hồ sơ (${jobCandidates.length})` },
                    { value: 'RETURNING', label: 'Ứng viên từng ứng tuyển' },
                    { value: 'VARIANCE', label: 'Cảnh báo lệch Δ ≥ 2.0' },
                    { value: 'KNOCKOUT', label: 'Dính Điểm liệt' },
                    { value: 'PENDING_OFFER', label: 'Chờ HM duyệt Offer' },
                  ]}
                  triggerClassName="rounded-2xl py-1.5 text-xs"
                />

                {(appliedKanbanSearch.trim() !== '' || kanbanFilter !== 'ALL') && (
                  <button
                    type="button"
                    onClick={() => {
                      setKanbanSearch('');
                      setAppliedKanbanSearch('');
                      setKanbanFilter('ALL');
                    }}
                    className="inline-flex cursor-pointer items-center gap-1 rounded-xl border border-amber-200 bg-amber-50 px-2.5 py-1.5 text-xs font-bold text-amber-800 hover:bg-amber-100"
                  >
                    <RotateCcw className="h-3.5 w-3.5" />
                    Đặt lại
                  </button>
                )}
              </div>

              <span className="text-[11px] font-semibold text-slate-500 tabular-nums">
                Hiển thị <strong className="font-mono text-slate-800">{filteredKanbanCandidates.length}</strong> / {jobCandidates.length} hồ sơ · Kéo thả hoặc cuộn ngang để xem đủ {selectedJob.stages.filter((s) => s.enabled).length} cột
              </span>
            </div>
          </div>

          {/* Kanban Columns */}
          <DndContext
            sensors={sensors}
            collisionDetection={kanbanCollisionDetection}
            autoScroll={{ threshold: { x: 0.2, y: 0.15 }, acceleration: 20, interval: 5 }}
            onDragStart={handleDragStart}
            onDragEnd={handleDragEnd}
          >
            {/* Stage Quick-Jump & Drop Rail (Always visible without horizontal scrolling) */}
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-slate-200/90 bg-white px-3.5 py-2.5 shadow-2xs">
              <div className="flex flex-wrap items-center gap-1.5">
                {selectedJob.stages
                  .filter((s) => s.enabled)
                  .map((stage, idx) => {
                    const count = filteredKanbanCandidates.filter(
                      (c) => c.stageCode === stage.code,
                    ).length;
                    return (
                      <DroppableQuickStagePill
                        key={stage.code}
                        stage={stage}
                        index={idx}
                        count={count}
                        isDraggingAny={Boolean(activeDragCardId)}
                        isSourceStage={activeDragCard?.stageCode === stage.code}
                        onScrollToColumn={() => {
                          columnRefs.current[stage.code]?.scrollIntoView({
                            behavior: 'smooth',
                            inline: 'center',
                            block: 'nearest',
                          });
                        }}
                      />
                    );
                  })}
              </div>
              <span className="inline-flex items-center gap-1.5 text-[11px] font-medium text-slate-500">
                {activeDragCardId ? (
                  <>
                    <ArrowRight className="h-3.5 w-3.5 shrink-0 text-sky-600" aria-hidden="true" />
                    <span>Thả thẻ vào cột bên dưới hoặc trực tiếp vào nhãn vòng phía trên</span>
                  </>
                ) : (
                  'Nhấn tên vòng để cuộn nhanh tới cột'
                )}
              </span>
            </div>

            <div className="flex flex-col gap-3.5 pb-3 md:flex-row md:overflow-x-auto">
              {selectedJob.stages
                .filter((s) => s.enabled)
                .map((stage) => {
                  const stageCards = filteredKanbanCandidates.filter(
                    (c) => c.stageCode === stage.code,
                  );
                  return (
                    <DroppableKanbanColumn
                      key={stage.code}
                      stage={stage}
                      count={stageCards.length}
                      columnRef={(el) => {
                        columnRefs.current[stage.code] = el;
                      }}
                    >
                      {stageCards.length === 0 ? (
                        <div className="flex h-36 items-center justify-center rounded-xl border border-dashed border-slate-300/80 p-4 text-center text-[11px] text-slate-400">
                          Kéo thẻ thả vào đây
                        </div>
                      ) : (
                        stageCards.map((card) => (
                          <DraggableKanbanCard
                            key={card.id}
                            card={card}
                            stage={stage}
                            enabledStages={selectedJob.stages.filter((s) => s.enabled)}
                            criteria={selectedJob.criteria}
                            passThreshold={selectedJob.passScoreThreshold}
                            onAttemptMove={onAttemptMoveStage}
                            onOpen360={onOpenCandidate360}
                            onOpenSchedule={onOpenScheduleModal}
                            onOpenCalibration={onOpenCalibrationModal}
                            onOpenStudio={(cid) => {
                              onSelectEvalCandidateId(cid);
                              onSelectSection('hr-studio');
                            }}
                          />
                        ))
                      )}
                    </DroppableKanbanColumn>
                  );
                })}
            </div>

            <DragOverlay dropAnimation={null}>
              {activeDragCard && (
                <div className="pointer-events-none w-60 rotate-2 rounded-2xl border-2 border-blue-600 bg-white p-3.5 shadow-2xl">
                  <p className="text-xs font-extrabold text-slate-900">
                    {activeDragCard.fullName}
                  </p>
                  <p className="mt-0.5 text-[11px] text-slate-500">
                    Đang kéo từ vòng {activeDragCard.stageCode}...
                  </p>
                </div>
              )}
            </DragOverlay>
          </DndContext>
        </MotionSection>
      )}

      {/* =========================================================================
          SECTION 2: HR-JOBS (JOB & REQUISITION MANAGEMENT)
         ========================================================================= */}
      {activeSection === 'hr-jobs' && (
        <MotionSection key="hr-jobs">
          <JobSetupView
            currentUser={currentUser}
            requisitions={store.requisitions}
            jobs={store.jobs}
            selectedJob={selectedJob}
            jobApplicationsCount={jobCandidates.length}
            onSelectJob={onSelectJobId}
            onCreateRequisition={onCreateRequisition}
            onDecideRequisition={onDecideRequisition}
            onCreateJobFromReq={onCreateJobFromReq}
            onUpdateJobConfig={onUpdateJobConfig}
            onSaveStages={onSaveStages}
            onSaveCriteria={onSaveCriteria}
          />
        </MotionSection>
      )}

      {/* =========================================================================
          SECTION 3: HR-CALIBRATION (COMPARISON MATRIX & CSV EXPORT)
         ========================================================================= */}
      {activeSection === 'hr-calibration' && (
        <MotionSection key="hr-calibration" className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-4">
            <div>
              <h2 className="text-base font-bold text-slate-900">
                Bảng So Sánh Xếp Hạng & Họp Hiệu Chuẩn Điểm (Δᵢ ≥ 2.0)
              </h2>
              <p className="text-xs text-slate-500">
                Xếp hạng ứng viên theo điểm tổng S giảm dần. Tô vàng ô có chênh lệch Δᵢ ≥ 2.0, tô đỏ Điểm liệt, và bảo mật điểm các đơn chưa chấm đủ.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <ModernSelect<number>
                value={selectedJob.id}
                onChange={(val) => {
                  onSelectJobId(Number(val));
                  setCalibPage(1);
                }}
                options={store.jobs.map((j) => ({
                  value: j.id,
                  label: `#${j.id} ${j.title}`,
                  badge: `${j.filledCount}/${j.headcount}`,
                }))}
                triggerClassName="rounded-2xl py-1.5 text-xs"
              />
              <button
                type="button"
                onClick={() => exportRankingToCsv(selectedJob, jobCandidates, selectedJob.criteria)}
                className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl border border-blue-200 bg-blue-50/70 px-3 py-1.5 text-xs font-bold text-blue-700 hover:bg-blue-100 transition-colors"
              >
                <Download className="h-3.5 w-3.5" />
                Xuất Bảng Xếp Hạng CSV
              </button>
            </div>
          </div>

          {/* Search Bar Amber + ModernSelect Multi-Filter for Calibration Table */}
          <div className="mt-4 flex flex-wrap items-center justify-between gap-2.5 rounded-2xl border border-slate-100 bg-slate-50/70 p-3">
            <div className="flex flex-wrap items-center gap-2 flex-1">
              <div className="relative flex-1 min-w-[200px] max-w-sm">
                <Search className="pointer-events-none absolute top-1/2 left-3 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
                <input
                  type="text"
                  value={calibSearch}
                  onChange={(e) => {
                    setCalibSearch(e.target.value);
                    setAppliedCalibSearch(e.target.value);
                    setCalibPage(1);
                  }}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      setAppliedCalibSearch(calibSearch.trim());
                      setCalibPage(1);
                    }
                  }}
                  placeholder="Tìm tên ứng viên, email, vòng hiện tại..."
                  className="w-full rounded-2xl border border-slate-200 bg-white py-1.5 pr-7 pl-8 text-xs font-medium text-slate-800 placeholder:text-slate-400 focus:border-amber-400 focus:outline-none focus:ring-2 focus:ring-amber-400/20"
                />
                {calibSearch && (
                  <button
                    type="button"
                    onClick={() => {
                      setCalibSearch('');
                      setAppliedCalibSearch('');
                      setCalibPage(1);
                    }}
                    title="Xóa từ khóa"
                    className="absolute top-1/2 right-2 -translate-y-1/2 cursor-pointer rounded-full p-0.5 text-slate-400 hover:bg-slate-200/60"
                  >
                    <X className="h-3 w-3" />
                  </button>
                )}
              </div>

              <button
                type="button"
                onClick={() => {
                  setAppliedCalibSearch(calibSearch.trim());
                  setCalibPage(1);
                }}
                className="inline-flex cursor-pointer items-center gap-1 rounded-2xl bg-amber-500 px-3 py-1.5 text-xs font-extrabold text-slate-950 shadow-sm shadow-amber-500/20 hover:bg-amber-400 transition-all active:scale-95"
              >
                <Search className="h-3.5 w-3.5" />
                Tìm kiếm
              </button>

              <ModernSelect<CalibrationStatusFilter>
                value={calibStatusFilter}
                onChange={(val) => {
                  setCalibStatusFilter(val);
                  setCalibPage(1);
                }}
                options={[
                  { value: 'ALL', label: `Mọi trạng thái (${jobCandidates.length})` },
                  { value: 'NEEDS_CALIB', label: 'Chờ Hiệu chuẩn (Δ ≥ 2.0)' },
                  { value: 'CALIBRATED', label: 'Đã ký Hiệu chuẩn' },
                  { value: 'KNOCKOUT', label: 'Dính Điểm liệt' },
                  { value: 'PASSED', label: 'Đạt chuẩn đủ phiếu' },
                  { value: 'BLIND_LOCK', label: 'Đang bảo mật điểm' },
                ]}
                triggerClassName="rounded-2xl py-1.5 text-xs bg-white"
              />

              {(appliedCalibSearch.trim() !== '' || calibStatusFilter !== 'ALL') && (
                <button
                  type="button"
                  onClick={() => {
                    setCalibSearch('');
                    setAppliedCalibSearch('');
                    setCalibStatusFilter('ALL');
                    setCalibPage(1);
                  }}
                  className="inline-flex cursor-pointer items-center gap-1 rounded-xl border border-amber-200 bg-amber-50 px-2.5 py-1.5 text-xs font-bold text-amber-800 hover:bg-amber-100"
                >
                  <RotateCcw className="h-3.5 w-3.5" />
                  Đặt lại
                </button>
              )}
            </div>
          </div>

          <div className="mt-4 overflow-x-auto">
            <table className="w-full min-w-[920px] text-left text-xs">
              <thead className="border-b border-slate-200 bg-slate-50 text-[11px] font-bold text-slate-600 uppercase">
                <tr>
                  <th className="whitespace-nowrap p-3">Hạng</th>
                  <th className="whitespace-nowrap p-3">Ứng viên</th>
                  <th className="whitespace-nowrap p-3">Vòng hiện tại</th>
                  <th className="whitespace-nowrap p-3 text-center">Tiến độ HĐ</th>
                  {selectedJob.criteria.map((c) => (
                    <th key={c.id} className="min-w-[115px] p-3 text-center">
                      {c.name} ({c.weightPercent}%)
                    </th>
                  ))}
                  <th className="whitespace-nowrap p-3 text-right">Điểm Tổng (S)</th>
                  <th className="whitespace-nowrap p-3 text-center">Trạng Thái</th>
                  <th className="whitespace-nowrap p-3 text-right">Thao tác</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {paginatedCalibrationCandidates.length === 0 ? (
                  <tr>
                    <td
                      colSpan={selectedJob.criteria.length + 7}
                      className="p-8 text-center text-xs text-slate-500"
                    >
                      Không có hồ sơ nào phù hợp với bộ lọc hiệu chuẩn hiện tại.
                    </td>
                  </tr>
                ) : (
                  paginatedCalibrationCandidates.map((cand, idx) => {
                    const m = computeCandidateMetrics(cand, selectedJob.criteria);
                    const rank = (calibPage - 1) * calibPageSize + idx + 1;
                    return (
                      <tr key={cand.id} className="hover:bg-slate-50/60">
                        <td className="p-3 font-mono font-bold text-slate-400 tabular-nums">#{rank}</td>
                        <td className="p-3 font-semibold text-slate-900">
                          {cand.fullName}
                          {cand.isReturningCandidate && (
                            <span className="ml-1 rounded bg-amber-100 px-1 text-[9px] font-bold text-amber-800">
                              Cũ
                            </span>
                          )}
                        </td>
                        <td className="p-3">
                          <span className="rounded bg-slate-100 px-2 py-0.5 font-mono text-[10px] font-semibold text-slate-700">
                            {cand.stageCode}
                          </span>
                        </td>
                        <td className="p-3 text-center font-mono text-slate-600 tabular-nums">
                          {m.submittedCount}/{m.panelSize}
                        </td>
                        {selectedJob.criteria.map((c) => {
                          const critStat = m.perCriterion.find((p) => p.criterionId === c.id);
                          if (!m.allSubmitted || !critStat) {
                            return (
                              <td
                                key={c.id}
                                className="p-3 text-center font-mono text-slate-400 italic"
                              >
                                —
                              </td>
                            );
                          }
                          return (
                            <td
                              key={c.id}
                              className={cn(
                                'p-3 text-center font-mono font-bold tabular-nums',
                                critStat.knockoutFail
                                  ? 'bg-red-50 text-red-700'
                                  : critStat.varianceFlag
                                    ? 'bg-amber-50 text-amber-800'
                                    : 'text-slate-800',
                              )}
                            >
                              {critStat.mean.toFixed(1)}
                              {critStat.varianceFlag && (
                                <span className="ml-1 text-[10px] font-normal text-amber-600">
                                  (Δ{critStat.delta.toFixed(1)})
                                </span>
                              )}
                            </td>
                          );
                        })}
                        <td className="p-3 text-right">
                          {m.allSubmitted && m.overallScore !== null ? (
                            <span
                              className={cn(
                                'font-mono text-sm font-extrabold tabular-nums',
                                m.isDisqualified
                                  ? 'text-red-600'
                                  : m.overallScore >= selectedJob.passScoreThreshold
                                    ? 'text-emerald-600'
                                    : 'text-amber-600',
                              )}
                            >
                              {m.overallScore.toFixed(2)}
                            </span>
                          ) : (
                            <span className="whitespace-nowrap font-mono text-slate-400 italic">Đang bảo mật</span>
                          )}
                        </td>
                        <td className="whitespace-nowrap p-3 text-center">
                          {m.isDisqualified ? (
                            <span className="inline-block whitespace-nowrap rounded-full bg-red-100 px-2.5 py-0.5 text-[10px] font-bold text-red-700">
                              Dính điểm liệt
                            </span>
                          ) : m.hasVarianceAlert ? (
                            <span
                              className={cn(
                                'inline-block whitespace-nowrap rounded-full px-2.5 py-0.5 text-[10px] font-bold',
                                cand.calibrated
                                  ? 'bg-emerald-100 text-emerald-800'
                                  : 'bg-amber-100 text-amber-800',
                              )}
                            >
                              {cand.calibrated ? 'Đã hiệu chuẩn' : 'Lệch điểm'}
                            </span>
                          ) : m.allSubmitted ? (
                            <span className="inline-block whitespace-nowrap rounded-full bg-emerald-100 px-2.5 py-0.5 text-[10px] font-bold text-emerald-800">
                              Đạt chuẩn
                            </span>
                          ) : (
                            <span className="inline-block whitespace-nowrap rounded-full bg-slate-100 px-2.5 py-0.5 text-[10px] font-semibold text-slate-500">
                              Đang chấm
                            </span>
                          )}
                        </td>
                        <td className="whitespace-nowrap p-3 text-right">
                          <RowSettingsMenu
                            compact
                            accent="blue"
                            label="Cài đặt"
                            ariaLabel={`Thao tác ứng viên ${cand.fullName}`}
                            items={[
                              {
                                key: '360',
                                label: 'Xem Hồ sơ 360°',
                                description: 'Chi tiết CV PDF, điểm hội đồng & log chuyển vòng',
                                icon: Eye,
                                tone: 'indigo',
                                onClick: () => onOpenCandidate360(cand.id),
                              },
                              {
                                key: 'studio',
                                label: 'Mở Phiếu Chấm Hội Đồng',
                                description: 'Xem trạng thái chấm điểm và bảo mật hội đồng',
                                icon: ClipboardCheck,
                                tone: 'blue',
                                onClick: () => {
                                  onSelectEvalCandidateId(cand.id);
                                  onSelectSection('hr-studio');
                                },
                              },
                              ...(m.hasVarianceAlert && !m.isDisqualified
                                ? ([
                                    {
                                      key: 'calibrate',
                                      label: cand.calibrated
                                        ? 'Xem / Cập nhật Biên bản'
                                        : 'Ký Biên bản Hiệu chuẩn',
                                      description: 'Giải trình chênh lệch điểm giữa các giám khảo',
                                      icon: Scale,
                                      tone: 'amber',
                                      dividerBefore: true,
                                      onClick: () => onOpenCalibrationModal(cand.id),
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
            currentPage={calibPage}
            pageSize={calibPageSize}
            totalItems={filteredCalibrationCandidates.length}
            onPageChange={setCalibPage}
            onPageSizeChange={setCalibPageSize}
            itemName="ứng viên"
          />
        </MotionSection>
      )}

      {/* =========================================================================
          SECTION 4: HR-STUDIO (BLIND EVALUATION STUDIO MONITOR)
         ========================================================================= */}
      {activeSection === 'hr-studio' && (
        <MotionSection key="hr-studio">
          <EvaluationStudioView
            currentUser={currentUser}
            jobTitle={selectedJob.title}
            jobDescription={selectedJob.description}
            job={selectedJob}
            passThreshold={selectedJob.passScoreThreshold}
            criteria={selectedJob.criteria}
            candidates={jobCandidates}
            selectedCandidateId={selectedEvalCandidateId}
            onSelectCandidate={onSelectEvalCandidateId}
            onUpdateSheetScore={onUpdateSheetScore}
            onUpdateSheetCriterionComment={onUpdateSheetCriterionComment}
            onUpdateSheetMeta={onUpdateSheetMeta}
            onSubmitSheet={onSubmitSheet}
          />
        </MotionSection>
      )}

      {/* =========================================================================
          SECTION 5: HR-ANALYTICS (RECHARTS CONVERSION FUNNEL & TIME-TO-HIRE)
         ========================================================================= */}
      {activeSection === 'hr-analytics' && (
        <MotionSection key="hr-analytics">
          <AnalyticsDashboard
            jobs={store.jobs}
            selectedJob={selectedJob}
            candidates={store.candidates}
            emailOutbox={store.emailOutbox}
            onSelectJobId={onSelectJobId}
          />
        </MotionSection>
      )}

      {/* =========================================================================
          SECTION 6: HR-LOGS (DEDICATED RECRUITMENT ACTIVITY LOG ARCHIVE)
         ========================================================================= */}
      {activeSection === 'hr-logs' && (
        <MotionSection key="hr-logs">
          <ActivityLogArchive
            scope="HR"
            currentUser={currentUser}
            store={store}
            onOpenCandidate360={onOpenCandidate360}
            appendAudit={appendAudit}
          />
        </MotionSection>
      )}
    </div>
  );
};
