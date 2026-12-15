import {
  AlertTriangle,
  ArrowRight,
  Award,
  Briefcase,
  Building2,
  Calendar,
  Check,
  CheckCircle2,
  ClipboardCheck,
  Clock,
  DollarSign,
  Download,
  Edit3,
  Eye,
  FileCheck2,
  FileSpreadsheet,
  FileText,
  Filter,
  Info,
  Layers,
  LayoutGrid,
  Lock,
  MessageSquare,
  Plus,
  RotateCcw,
  Scale,
  Search,
  ShieldAlert,
  ShieldCheck,
  Sliders,
  Table as TableIcon,
  Trash2,
  TrendingUp,
  Unlock,
  UserCheck,
  Users,
  X,
} from 'lucide-react';
import React, { useMemo, useState } from 'react';
import { AnimatedTabsList } from '@/components/animate-ui/animated-tabs';
import { AnimatedSpringDialog, GuardViolationState } from '@/components/animate-ui/guard-dialog';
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
import { ActivityLogArchive } from '@/components/logs/activity-log-archive';
import { EvaluationStudioView } from '@/components/portals/evaluation-studio';
import { atsApi, extractApiError, getAccessToken } from '@/lib/api';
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
} from '@/lib/store';
import { cn } from '@/lib/utils';

export interface HiringManagerPortalViewProps {
  activeSection: string;
  onSelectSection: (section: string) => void;
  currentUser: AccountUser;
  store: AtsPersistentState;
  setStore: React.Dispatch<React.SetStateAction<AtsPersistentState>>;
  selectedJob: JobItem;
  onSelectJobId: (jobId: number) => void;
  onOpenCandidate360: (candidateId: number) => void;
  onTriggerViolation: (v: Omit<GuardViolationState, 'open'>) => void;
  appendAudit: (action: string, detail: string) => void;
  backendOnline?: boolean;
  onSyncBackend?: () => Promise<unknown>;
  // Evaluation Studio delegated props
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

const formatNow = () => {
  const d = new Date();
  return `${d.toISOString().slice(0, 10)} ${d.toTimeString().slice(0, 5)}`;
};

export const HiringManagerPortalView: React.FC<HiringManagerPortalViewProps> = ({
  activeSection,
  onSelectSection,
  currentUser,
  store,
  setStore,
  selectedJob,
  onSelectJobId,
  onOpenCandidate360,
  onTriggerViolation,
  appendAudit,
  backendOnline,
  onSyncBackend,
  selectedEvalCandidateId,
  onSelectEvalCandidateId,
  onUpdateSheetScore,
  onUpdateSheetCriterionComment,
  onUpdateSheetMeta,
  onSubmitSheet,
}) => {
  const hmDepartment = currentUser.department || 'Engineering';

  // ---------------------------------------------------------------------------
  // STATE: SECTION 1 — OFFER APPROVAL QUEUE (hm-offers)
  // ---------------------------------------------------------------------------
  const [offerScopeFilter, setOfferScopeFilter] = useState<'MY_DEPT' | 'ALL'>('MY_DEPT');
  const [offerStatusFilter, setOfferStatusFilter] = useState<'ALL' | 'PENDING_HM' | 'APPROVED_HM'>(
    'ALL',
  );
  const [offerJobFilter, setOfferJobFilter] = useState<'ALL' | number>('ALL');
  const [offerSearch, setOfferSearch] = useState('');
  const [offerViewMode, setOfferViewMode] = useState<'CARDS' | 'TABLE'>('CARDS');
  const [offerPage, setOfferPage] = useState<number>(1);
  const [offerPageSize, setOfferPageSize] = useState<number>(10);

  // Isolated Modals for Offer Sign-off & Rejection
  const [approveModalCand, setApproveModalCand] = useState<CandidateCardData | null>(null);
  const [rejectOfferCandidate, setRejectOfferCandidate] = useState<CandidateCardData | null>(null);
  const [rejectOfferReason, setRejectOfferReason] = useState('');

  // ---------------------------------------------------------------------------
  // STATE: SECTION 2 — REQUISITIONS & BAREM ARCHITECT (hm-requisitions)
  // ---------------------------------------------------------------------------
  const [reqSearch, setReqSearch] = useState('');
  const [reqStatusFilter, setReqStatusFilter] = useState<
    'ALL' | 'PENDING' | 'APPROVED' | 'REJECTED' | 'CLOSED'
  >('ALL');
  const [reqJobLinkFilter, setReqJobLinkFilter] = useState<'ALL' | 'LINKED' | 'UNLINKED'>('ALL');
  const [reqViewMode, setReqViewMode] = useState<'CARDS' | 'TABLE'>('CARDS');
  const [reqPage, setReqPage] = useState<number>(1);
  const [reqPageSize, setReqPageSize] = useState<number>(10);

  // Isolated Modal: Create Requisition
  const [isCreateReqOpen, setIsCreateReqOpen] = useState(false);
  const [newReqTitle, setNewReqTitle] = useState('');
  const [newReqHeadcount, setNewReqHeadcount] = useState(1);
  const [newReqSalary, setNewReqSalary] = useState('35.000.000 - 50.000.000 VNĐ');
  const [newReqJustification, setNewReqJustification] = useState('');

  // Isolated Modal: Barem Criteria Architect (∑w_i = 100%)
  const [editingBaremJob, setEditingBaremJob] = useState<JobItem | null>(null);
  const [draftCriteria, setDraftCriteria] = useState<CriterionDef[]>([]);
  const [draftThreshold, setDraftThreshold] = useState<number>(3.5);

  // ---------------------------------------------------------------------------
  // STATE: SECTION 3 — DEPARTMENT PIPELINE (hm-pipeline)
  // ---------------------------------------------------------------------------
  const [pipeSearch, setPipeSearch] = useState('');
  const [pipeStageFilter, setPipeStageFilter] = useState<'ALL' | StageCode>('ALL');
  const [pipeAlertFilter, setPipeAlertFilter] = useState<
    'ALL' | 'PASSED_THRESHOLD' | 'VARIANCE' | 'KNOCKOUT' | 'HM_APPROVED'
  >('ALL');
  const [pipeViewMode, setPipeViewMode] = useState<'BOARD' | 'TABLE'>('TABLE');
  const [pipePage, setPipePage] = useState<number>(1);
  const [pipePageSize, setPipePageSize] = useState<number>(10);

  // ---------------------------------------------------------------------------
  // STATE: SECTION 4 — CALIBRATION WORKBENCH (hm-calibration)
  // ---------------------------------------------------------------------------
  const [calibSearch, setCalibSearch] = useState('');
  const [calibStatusFilter, setCalibStatusFilter] = useState<
    'ALL' | 'NEEDS_CALIB' | 'CALIBRATED' | 'KNOCKOUT' | 'CONSENSUS' | 'PENDING'
  >('ALL');
  const [calibPage, setCalibPage] = useState<number>(1);
  const [calibPageSize, setCalibPageSize] = useState<number>(10);

  // Isolated Modal: Sign Calibration Minutes
  const [calibratingCandidate, setCalibratingCandidate] = useState<CandidateCardData | null>(null);
  const [calibrationNoteInput, setCalibrationNoteInput] = useState('');

  // ---------------------------------------------------------------------------
  // COMPUTED DATA: DEPARTMENT SCOPED ENTITIES
  // ---------------------------------------------------------------------------
  const departmentJobs = useMemo(() => {
    const matches = store.jobs.filter(
      (j) =>
        j.department.toLowerCase().includes(hmDepartment.toLowerCase()) ||
        store.requisitions.some(
          (r) =>
            r.id === j.requisitionId &&
            r.department.toLowerCase().includes(hmDepartment.toLowerCase()),
        ),
    );
    return matches.length > 0 ? matches : store.jobs;
  }, [store.jobs, store.requisitions, hmDepartment]);

  const departmentRequisitions = useMemo(() => {
    return store.requisitions.filter(
      (r) =>
        r.department.toLowerCase().includes(hmDepartment.toLowerCase()) ||
        r.requestedBy.toLowerCase().includes(currentUser.fullName.toLowerCase()),
    );
  }, [store.requisitions, hmDepartment, currentUser.fullName]);

  const departmentCandidates = useMemo(() => {
    const jobIds = new Set(departmentJobs.map((j) => j.id));
    return store.candidates.filter((c) => jobIds.has(c.jobId));
  }, [store.candidates, departmentJobs]);

  const allOfferCandidates = useMemo(
    () => store.candidates.filter((c) => c.stageCode === 'OFFER'),
    [store.candidates],
  );

  const departmentOfferCandidates = useMemo(() => {
    const jobIds = new Set(departmentJobs.map((j) => j.id));
    return allOfferCandidates.filter((c) => jobIds.has(c.jobId));
  }, [allOfferCandidates, departmentJobs]);

  // Filtered Offers (Section 1)
  const filteredOffers = useMemo(() => {
    const source = offerScopeFilter === 'MY_DEPT' ? departmentOfferCandidates : allOfferCandidates;
    return source.filter((c) => {
      const cJob = store.jobs.find((j) => j.id === c.jobId) ?? selectedJob;

      if (offerSearch.trim()) {
        const q = offerSearch.toLowerCase().trim();
        const matchName = c.fullName.toLowerCase().includes(q);
        const matchEmail = c.email.toLowerCase().includes(q);
        const matchSalary = c.offerSalary.toLowerCase().includes(q);
        const matchJob = cJob.title.toLowerCase().includes(q);
        if (!matchName && !matchEmail && !matchSalary && !matchJob) return false;
      }

      if (offerStatusFilter === 'PENDING_HM' && c.offerApprovedByHm) return false;
      if (offerStatusFilter === 'APPROVED_HM' && !c.offerApprovedByHm) return false;

      if (offerJobFilter !== 'ALL' && c.jobId !== offerJobFilter) return false;

      return true;
    });
  }, [
    offerScopeFilter,
    departmentOfferCandidates,
    allOfferCandidates,
    offerSearch,
    offerStatusFilter,
    offerJobFilter,
    store.jobs,
    selectedJob,
  ]);

  const paginatedOffers = useMemo(() => {
    const start = (offerPage - 1) * offerPageSize;
    return filteredOffers.slice(start, start + offerPageSize);
  }, [filteredOffers, offerPage, offerPageSize]);

  // Filtered Requisitions (Section 2)
  const filteredRequisitions = useMemo(() => {
    return departmentRequisitions.filter((req) => {
      const linkedJob = store.jobs.find((j) => j.requisitionId === req.id);

      if (reqSearch.trim()) {
        const q = reqSearch.toLowerCase().trim();
        const matchTitle = req.title.toLowerCase().includes(q);
        const matchSalary = req.salaryRange.toLowerCase().includes(q);
        const matchRequester = req.requestedBy.toLowerCase().includes(q);
        const matchId = String(req.id).includes(q);
        if (!matchTitle && !matchSalary && !matchRequester && !matchId) return false;
      }

      if (reqStatusFilter !== 'ALL' && req.status !== reqStatusFilter) return false;

      if (reqJobLinkFilter === 'LINKED' && !linkedJob) return false;
      if (reqJobLinkFilter === 'UNLINKED' && linkedJob) return false;

      return true;
    });
  }, [departmentRequisitions, store.jobs, reqSearch, reqStatusFilter, reqJobLinkFilter]);

  const paginatedRequisitions = useMemo(() => {
    const start = (reqPage - 1) * reqPageSize;
    return filteredRequisitions.slice(start, start + reqPageSize);
  }, [filteredRequisitions, reqPage, reqPageSize]);

  // Filtered Pipeline Candidates (Section 3)
  const filteredPipelineCandidates = useMemo(() => {
    return departmentCandidates
      .filter((c) => c.jobId === selectedJob.id)
      .filter((c) => {
        const m = computeCandidateMetrics(c, selectedJob.criteria);

        if (pipeSearch.trim()) {
          const q = pipeSearch.toLowerCase().trim();
          const matchName = c.fullName.toLowerCase().includes(q);
          const matchEmail = c.email.toLowerCase().includes(q);
          const matchExp = c.experience.toLowerCase().includes(q);
          if (!matchName && !matchEmail && !matchExp) return false;
        }

        if (pipeStageFilter !== 'ALL' && c.stageCode !== pipeStageFilter) return false;

        if (
          pipeAlertFilter === 'PASSED_THRESHOLD' &&
          (m.overallScore === null || m.overallScore < selectedJob.passScoreThreshold)
        ) {
          return false;
        }
        if (pipeAlertFilter === 'VARIANCE' && !m.hasVarianceAlert) return false;
        if (pipeAlertFilter === 'KNOCKOUT' && !m.isDisqualified) return false;
        if (pipeAlertFilter === 'HM_APPROVED' && !c.offerApprovedByHm) return false;

        return true;
      });
  }, [
    departmentCandidates,
    selectedJob,
    pipeSearch,
    pipeStageFilter,
    pipeAlertFilter,
  ]);

  const paginatedPipelineCandidates = useMemo(() => {
    const start = (pipePage - 1) * pipePageSize;
    return filteredPipelineCandidates.slice(start, start + pipePageSize);
  }, [filteredPipelineCandidates, pipePage, pipePageSize]);

  // Filtered Calibration Ranking Candidates (Section 4)
  const filteredCalibrationCandidates = useMemo(() => {
    return departmentCandidates
      .filter((c) => c.jobId === selectedJob.id)
      .map((cand) => ({
        cand,
        metrics: computeCandidateMetrics(cand, selectedJob.criteria),
      }))
      .filter(({ cand, metrics }) => {
        if (calibSearch.trim()) {
          const q = calibSearch.toLowerCase().trim();
          const matchName = cand.fullName.toLowerCase().includes(q);
          const matchEmail = cand.email.toLowerCase().includes(q);
          const matchNote = (cand.calibrationNote || '').toLowerCase().includes(q);
          if (!matchName && !matchEmail && !matchNote) return false;
        }

        if (calibStatusFilter === 'NEEDS_CALIB' && (!metrics.hasVarianceAlert || cand.calibrated)) {
          return false;
        }
        if (calibStatusFilter === 'CALIBRATED' && !cand.calibrated) return false;
        if (calibStatusFilter === 'KNOCKOUT' && !metrics.isDisqualified) return false;
        if (
          calibStatusFilter === 'CONSENSUS' &&
          (metrics.hasVarianceAlert || metrics.isDisqualified || !metrics.allSubmitted)
        ) {
          return false;
        }
        if (calibStatusFilter === 'PENDING' && metrics.allSubmitted) return false;

        return true;
      })
      .sort((a, b) => (b.metrics.overallScore ?? -1) - (a.metrics.overallScore ?? -1));
  }, [departmentCandidates, selectedJob, calibSearch, calibStatusFilter]);

  const calibrationSummary = useMemo(() => {
    const rows = departmentCandidates
      .filter((c) => c.jobId === selectedJob.id)
      .map((cand) => ({
        cand,
        metrics: computeCandidateMetrics(cand, selectedJob.criteria),
      }));
    return {
      total: rows.length,
      needsCalib: rows.filter(({ cand, metrics }) => metrics.hasVarianceAlert && !cand.calibrated).length,
      knockout: rows.filter(({ metrics }) => metrics.isDisqualified).length,
      pending: rows.filter(({ metrics }) => !metrics.allSubmitted).length,
    };
  }, [departmentCandidates, selectedJob]);

  const paginatedCalibrationCandidates = useMemo(() => {
    const start = (calibPage - 1) * calibPageSize;
    return filteredCalibrationCandidates.slice(start, start + calibPageSize);
  }, [filteredCalibrationCandidates, calibPage, calibPageSize]);

  // Department KPIs
  const totalTargetHeadcount = useMemo(
    () => departmentJobs.reduce((sum, j) => sum + j.headcount, 0),
    [departmentJobs],
  );

  const totalFilledHeadcount = useMemo(
    () => departmentJobs.reduce((sum, j) => sum + j.filledCount, 0),
    [departmentJobs],
  );

  const departmentVarianceCount = useMemo(() => {
    return departmentCandidates.filter((c) => {
      const cJob = store.jobs.find((j) => j.id === c.jobId) ?? selectedJob;
      const m = computeCandidateMetrics(c, cJob.criteria);
      return m.hasVarianceAlert && !c.calibrated;
    }).length;
  }, [departmentCandidates, store.jobs, selectedJob]);

  // ---------------------------------------------------------------------------
  // HANDLERS
  // ---------------------------------------------------------------------------
  const handleConfirmApproveOffer = (cand: CandidateCardData) => {
    const nextApproved = !cand.offerApprovedByHm;
    const ts = formatNow();

    if (backendOnline && getAccessToken() && nextApproved) {
      void atsApi
        .approveOffer(cand.id)
        .then(() => onSyncBackend?.())
        .catch((err) => {
          const parsed = extractApiError(err);
          onTriggerViolation({
            code: parsed.code,
            message: parsed.rawMessage || parsed.description,
            candidateName: cand.fullName,
          });
        });
    }

    setStore((prev) => ({
      ...prev,
      candidates: prev.candidates.map((c) =>
        c.id === cand.id
          ? {
            ...c,
            offerApprovedByHm: nextApproved,
            offerApprovedByName: nextApproved ? currentUser.fullName : undefined,
            offerApprovedAt: nextApproved ? ts : undefined,
            logs: [
              ...c.logs,
              {
                id: Date.now(),
                fromStageCode: 'OFFER',
                toStageCode: 'OFFER',
                actorName: currentUser.fullName,
                actorRole: currentUser.role,
                note: nextApproved
                  ? `Trưởng bộ phận (${currentUser.fullName}) đã phê duyệt chính thức Offer`
                  : `Trưởng bộ phận (${currentUser.fullName}) đã thu hồi phê duyệt Offer`,
                createdAt: ts,
              },
            ],
          }
          : c,
      ),
    }));

    appendAudit(
      'OFFER_APPROVAL',
      `Hiring Manager ${nextApproved ? 'phê duyệt' : 'hủy duyệt'} Offer cho ứng viên ${cand.fullName}`,
    );
    setApproveModalCand(null);
  };

  const handleConfirmRejectOffer = () => {
    if (!rejectOfferCandidate) return;
    const reason = rejectOfferReason.trim();
    if (!reason) {
      onTriggerViolation({
        code: 'GUARD_REJECT_REASON_REQUIRED',
        message: 'Vui lòng nhập lý do từ chối hoặc yêu cầu điều chỉnh mức đãi ngộ Offer.',
        candidateName: rejectOfferCandidate.fullName,
        fromStageName: 'Vòng OFFER',
        toStageName: 'Yêu cầu điều chỉnh Offer',
      });
      return;
    }

    const ts = formatNow();
    setStore((prev) => ({
      ...prev,
      candidates: prev.candidates.map((c) =>
        c.id === rejectOfferCandidate.id
          ? {
            ...c,
            offerApprovedByHm: false,
            offerApprovedByName: undefined,
            offerApprovedAt: undefined,
            logs: [
              ...c.logs,
              {
                id: Date.now(),
                fromStageCode: 'OFFER',
                toStageCode: 'OFFER',
                actorName: currentUser.fullName,
                actorRole: currentUser.role,
                note: `Hiring Manager yêu cầu điều chỉnh / từ chối Offer: "${reason}"`,
                createdAt: ts,
              },
            ],
          }
          : c,
      ),
    }));

    appendAudit(
      'OFFER_REJECTED_BY_HM',
      `Hiring Manager từ chối duyệt Offer của ${rejectOfferCandidate.fullName}: ${reason}`,
    );
    setRejectOfferCandidate(null);
    setRejectOfferReason('');
  };

  const handleSubmitRequisition = (e: React.FormEvent) => {
    e.preventDefault();
    const title = newReqTitle.trim();
    if (!title) return;
    if (!Number.isInteger(newReqHeadcount) || newReqHeadcount <= 0) {
      onTriggerViolation({
        code: 'REQ_INVALID_HEADCOUNT',
        message: 'Số lượng định biên cần tuyển phải là số nguyên dương ≥ 1.',
        candidateName: currentUser.fullName,
        fromStageName: 'Định biên phòng ban',
        toStageName: title,
      });
      return;
    }

    const newReqId = Date.now();
    if (backendOnline && getAccessToken()) {
      const dept = store.departments.find(
        (d) => d.name.toLowerCase() === hmDepartment.toLowerCase(),
      );
      void atsApi
        .createRequisition({
          title,
          headcount: newReqHeadcount,
          departmentId: dept?.id,
        })
        .then(() => onSyncBackend?.())
        .catch((err) => {
          const parsed = extractApiError(err);
          onTriggerViolation({
            code: parsed.code,
            message: parsed.rawMessage || parsed.description,
            candidateName: title,
          });
        });
    }

    const newReqItem: RequisitionItem = {
      id: newReqId,
      title,
      department: hmDepartment,
      requestedBy: currentUser.fullName,
      headcount: newReqHeadcount,
      filledCount: 0,
      salaryRange: newReqSalary.trim() || 'Thỏa thuận',
      status: 'PENDING',
      decisionNote: newReqJustification.trim()
        ? `Lý do tuyển: ${newReqJustification.trim()}`
        : undefined,
      createdAt: formatNow().slice(0, 10),
    };

    setStore((prev) => ({
      ...prev,
      requisitions: [newReqItem, ...prev.requisitions],
    }));

    appendAudit(
      'CREATE_REQUISITION',
      `Hiring Manager ${currentUser.fullName} gửi yêu cầu định biên mới: "${title}" (${newReqHeadcount} người) cho phòng ${hmDepartment}`,
    );

    setNewReqTitle('');
    setNewReqHeadcount(1);
    setNewReqSalary('35.000.000 - 50.000.000 VNĐ');
    setNewReqJustification('');
    setIsCreateReqOpen(false);
  };

  const handleOpenBaremModal = (job: JobItem) => {
    setEditingBaremJob(job);
    setDraftCriteria(job.criteria.map((c) => ({ ...c })));
    setDraftThreshold(job.passScoreThreshold);
  };

  const handleSaveBaremModal = () => {
    if (!editingBaremJob) return;
    const jobApplicantCount = store.candidates.filter((c) => c.jobId === editingBaremJob.id).length;

    // Guard S2.7: Khóa sửa Barem khi đã có ứng viên nộp hồ sơ
    if (jobApplicantCount > 0) {
      onTriggerViolation({
        code: 'JOB_CONFIG_LOCKED_APPLICANTS',
        message: `Không thể thay đổi Barem tiêu chí vì vị trí "${editingBaremJob.title}" đã có ${jobApplicantCount} ứng viên nộp hồ sơ. Toàn bộ tiêu chí đã được khóa để đảm bảo tính công bằng!`,
        candidateName: editingBaremJob.title,
        fromStageName: 'Cấu hình Barem',
        toStageName: 'Đã khóa (Đã có ứng viên)',
      });
      return;
    }

    if (draftCriteria.length === 0) {
      onTriggerViolation({
        code: 'CRITERIA_INVALID',
        message: 'Barem chấm điểm cần tối thiểu 1 tiêu chí đánh giá.',
        candidateName: editingBaremJob.title,
      });
      return;
    }

    const weightSum = draftCriteria.reduce((acc, c) => acc + Number(c.weightPercent || 0), 0);
    if (weightSum !== 100) {
      onTriggerViolation({
        code: 'CRITERIA_WEIGHT_SUM',
        message: `Tổng trọng số các tiêu chí phải bằng đúng 100% (Hiện tại đang là ${weightSum}%).`,
        candidateName: editingBaremJob.title,
        fromStageName: `${weightSum}%`,
        toStageName: '100%',
      });
      return;
    }

    if (backendOnline && getAccessToken()) {
      void Promise.all([
        atsApi.updateJob(editingBaremJob.id, { passScoreThreshold: draftThreshold }),
        atsApi.putJobCriteria(
          editingBaremJob.id,
          draftCriteria.map((c) => ({
            criteriaName: c.name.trim(),
            weightPercent: Number(c.weightPercent),
            isKnockout: Boolean(c.isKnockout),
          })),
        ),
      ])
        .then(() => onSyncBackend?.())
        .catch(() => {
          // Barem local vẫn cập nhật nếu backend từ chối theo phạm vi role
        });
    }

    setStore((prev) => ({
      ...prev,
      jobs: prev.jobs.map((j) =>
        j.id === editingBaremJob.id
          ? { ...j, criteria: draftCriteria, passScoreThreshold: draftThreshold }
          : j,
      ),
    }));

    appendAudit(
      'UPDATE_CRITERIA',
      `Hiring Manager ${currentUser.fullName} cập nhật Barem tiêu chí cho Job "${editingBaremJob.title}" (∑w = 100%)`,
    );
    setEditingBaremJob(null);
  };

  const handleSaveCalibrationNote = () => {
    if (!calibratingCandidate) return;
    const note = calibrationNoteInput.trim();
    if (note.length < 10) {
      onTriggerViolation({
        code: 'GUARD_VARIANCE_UNRESOLVED',
        message: 'Biên bản Hiệu chuẩn yêu cầu nội dung giải trình tối thiểu 10 ký tự.',
        candidateName: calibratingCandidate.fullName,
        fromStageName: 'Hội đồng phỏng vấn',
        toStageName: 'Biên bản Hiệu chuẩn',
      });
      return;
    }

    const ts = formatNow();
    if (backendOnline && getAccessToken()) {
      void atsApi
        .submitCalibration(calibratingCandidate.id, note)
        .then(() => onSyncBackend?.())
        .catch((err) => {
          const parsed = extractApiError(err);
          onTriggerViolation({
            code: parsed.code,
            message: parsed.rawMessage || parsed.description,
            candidateName: calibratingCandidate.fullName,
          });
        });
    }

    setStore((prev) => ({
      ...prev,
      candidates: prev.candidates.map((c) =>
        c.id === calibratingCandidate.id
          ? {
            ...c,
            calibrated: true,
            calibrationNote: note,
            calibratedByName: currentUser.fullName,
            calibratedAt: ts,
            logs: [
              ...c.logs,
              {
                id: Date.now(),
                fromStageCode: c.stageCode,
                toStageCode: c.stageCode,
                actorName: currentUser.fullName,
                actorRole: currentUser.role,
                note: `Họp Hiệu chuẩn: "${note}"`,
                createdAt: ts,
              },
            ],
          }
          : c,
      ),
    }));

    appendAudit(
      'CALIBRATION_SIGNED',
      `Trưởng bộ phận ${currentUser.fullName} đã ký biên bản Hiệu chuẩn cho ứng viên ${calibratingCandidate.fullName}: "${note}"`,
    );

    setCalibratingCandidate(null);
    setCalibrationNoteInput('');
  };

  return (
    <div className="space-y-6">
      {/* =========================================================================
          TOP EXECUTIVE HERO: HIRING MANAGER DEPARTMENT COCKPIT (EMERALD -> TEAL -> CYAN)
         ========================================================================= */}
      <RoleHeroBanner gradientClassName="bg-gradient-to-br from-emerald-600 via-teal-600 to-cyan-600">
        {/* Tier 1: Executive Identity & Core Department CTAs */}
        <div className="flex flex-col gap-5 lg:flex-row lg:items-center lg:justify-between">
          <div className="max-w-2xl space-y-2">
            <div className="flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center gap-1.5 rounded-xl border border-white/20 bg-white/10 px-3 py-1 font-mono text-[10px] font-extrabold tracking-wider text-white uppercase backdrop-blur-xs">
                <ShieldCheck className="h-3.5 w-3.5 text-amber-300" aria-hidden="true" />
                TRUNG TÂM ĐIỀU HÀNH TRƯỞNG BỘ PHẬN
              </span>
              <span className="inline-flex items-center rounded-xl border border-white/20 bg-white/10 px-3 py-1 font-mono text-[10px] font-bold text-emerald-100 backdrop-blur-xs">
                Bộ phận: {hmDepartment}
              </span>
            </div>

            <h1 className="text-xl font-extrabold tracking-tight text-white sm:text-2xl">
              Trung Tâm Quản Trị Định Biên &amp; Phê Duyệt Tuyển Dụng Bộ Phận
            </h1>
            <p className="text-xs leading-relaxed text-emerald-50/95">
              Trưởng bộ phận <strong>{currentUser.fullName}</strong> nắm quyền kiểm soát định biên
              nhân sự, thiết kế Barem trọng số (∑ wᵢ = 100%), chủ trì họp Hiệu chuẩn (Δᵢ ≥ 2.0) và
              phê duyệt chốt chặn Offer cuối cùng.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5 shrink-0">
            <button
              type="button"
              onClick={() => setIsCreateReqOpen(true)}
              className="inline-flex cursor-pointer items-center gap-1.5 rounded-2xl bg-white px-4 py-2.5 text-xs font-extrabold text-emerald-800 shadow-md transition-all hover:bg-emerald-50 hover:shadow-lg active:scale-95"
            >
              <Plus className="h-4 w-4 text-emerald-700" aria-hidden="true" />
              Tạo Yêu Cầu Định Biên
            </button>

            <button
              type="button"
              onClick={() =>
                exportRankingToCsv(selectedJob, departmentCandidates, selectedJob.criteria)
              }
              className="inline-flex cursor-pointer items-center gap-1.5 rounded-2xl border border-white/25 bg-white/12 px-4 py-2.5 text-xs font-bold text-white backdrop-blur-xs transition-all hover:bg-white/20 active:scale-95"
            >
              <FileSpreadsheet className="h-4 w-4 text-emerald-200" aria-hidden="true" />
              Xuất Ranking CSV
            </button>
          </div>
        </div>

        {/* Tier 2: Animated 4 Department KPI Cards */}
        <StaggerGrid className="mt-5 grid grid-cols-2 gap-3 border-t border-white/15 pt-5 sm:grid-cols-4">
          <StaggerItem className="rounded-2xl border border-white/20 bg-white/10 p-3.5 text-center backdrop-blur-xs">
            <p className="text-[10px] font-bold uppercase tracking-wider text-emerald-100">
              Định biên lấp đầy
            </p>
            <p className="mt-1 font-mono text-2xl font-black text-white tabular-nums">
              <AnimatedNumber value={totalFilledHeadcount} />
              <span className="text-base font-bold text-emerald-100">/{totalTargetHeadcount}</span>
            </p>
            <p className="text-[10px] text-emerald-100/85 tabular-nums">
              Trên {departmentJobs.length} vị trí tuyển dụng
            </p>
          </StaggerItem>

          <StaggerItem className="rounded-2xl border border-white/20 bg-white/10 p-3.5 text-center backdrop-blur-xs">
            <p className="text-[10px] font-bold uppercase tracking-wider text-emerald-100">
              Offer chờ duyệt
            </p>
            <p className="mt-1">
              <AnimatedNumber
                value={departmentOfferCandidates.filter((c) => !c.offerApprovedByHm).length}
                className="font-mono text-2xl font-black text-amber-300 tabular-nums"
              />
            </p>
            <p className="text-[10px] text-emerald-100/85">Chờ trưởng bộ phận ký</p>
          </StaggerItem>

          <StaggerItem className="rounded-2xl border border-white/20 bg-white/10 p-3.5 text-center backdrop-blur-xs">
            <p className="text-[10px] font-bold uppercase tracking-wider text-emerald-100">
              Lệch điểm Δ ≥ 2.0
            </p>
            <p className="mt-1">
              <AnimatedNumber
                value={departmentVarianceCount}
                className="font-mono text-2xl font-black text-sky-200 tabular-nums"
              />
            </p>
            <p className="text-[10px] text-emerald-100/85">Cần họp hiệu chuẩn</p>
          </StaggerItem>

          <StaggerItem className="rounded-2xl border border-white/20 bg-white/10 p-3.5 text-center backdrop-blur-xs">
            <p className="text-[10px] font-bold uppercase tracking-wider text-emerald-100">
              Phiếu định biên
            </p>
            <p className="mt-1">
              <AnimatedNumber
                value={departmentRequisitions.length}
                className="font-mono text-2xl font-black text-white tabular-nums"
              />
            </p>
            <p className="text-[10px] text-emerald-100/85">Đề xuất tuyển dụng</p>
          </StaggerItem>
        </StaggerGrid>
      </RoleHeroBanner>

      {/* =========================================================================
          SECTION 1: HM-OFFERS (CHỐT CHẶN PHÊ DUYỆT OFFER & NGÂN SÁCH)
         ========================================================================= */}
      {activeSection === 'hm-offers' && (
        <MotionSection key="hm-offers" className="space-y-5">
          {/* Interactive KPI Filter Pills */}
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            {[
              {
                id: 'ALL_DEPT' as const,
                label: `OFFER PHÒNG ${hmDepartment.toUpperCase()}`,
                count: departmentOfferCandidates.length,
                sub: 'Thuộc bộ phận của bạn',
                active: offerScopeFilter === 'MY_DEPT' && offerStatusFilter === 'ALL',
                onClick: () => {
                  setOfferScopeFilter('MY_DEPT');
                  setOfferStatusFilter('ALL');
                  setOfferPage(1);
                },
              },
              {
                id: 'PENDING_HM' as const,
                label: 'CHỜ TRƯỞNG BỘ PHẬN DUYỆT',
                count: departmentOfferCandidates.filter((c) => !c.offerApprovedByHm).length,
                sub: 'Chưa mở khóa chốt HIRED',
                active: offerStatusFilter === 'PENDING_HM',
                onClick: () => {
                  setOfferStatusFilter('PENDING_HM');
                  setOfferPage(1);
                },
              },
              {
                id: 'APPROVED_HM' as const,
                label: 'ĐÃ PHÊ DUYỆT CHÍNH THỨC',
                count: departmentOfferCandidates.filter((c) => c.offerApprovedByHm).length,
                sub: 'Sẵn sàng chuyển sang HIRED',
                active: offerStatusFilter === 'APPROVED_HM',
                onClick: () => {
                  setOfferStatusFilter('APPROVED_HM');
                  setOfferPage(1);
                },
              },
              {
                id: 'ALL_ORG' as const,
                label: 'TOÀN DOANH NGHIỆP',
                count: allOfferCandidates.length,
                sub: 'Tất cả phòng ban',
                active: offerScopeFilter === 'ALL' && offerStatusFilter === 'ALL',
                onClick: () => {
                  setOfferScopeFilter('ALL');
                  setOfferStatusFilter('ALL');
                  setOfferPage(1);
                },
              },
            ].map((pill) => (
              <button
                key={pill.id}
                type="button"
                onClick={pill.onClick}
                className={cn(
                  'cursor-pointer rounded-2xl border p-4 text-left transition-all',
                  pill.active
                    ? 'border-amber-500 bg-amber-50/70 shadow-xs ring-1 ring-amber-400/40'
                    : 'border-slate-200/90 bg-white hover:bg-slate-50',
                )}
              >
                <p className="truncate font-mono text-[10px] font-bold text-slate-500 uppercase">
                  {pill.label}
                </p>
                <AnimatedNumber
                  value={pill.count}
                  className="mt-1 block font-mono text-2xl font-extrabold text-slate-900 tabular-nums"
                />
                <p className="truncate text-[11px] text-slate-500">{pill.sub}</p>
              </button>
            ))}
          </div>

          {/* Search, Multi-Filters & View Mode Card */}
          <div className="rounded-3xl border border-slate-200/90 bg-white p-5 shadow-xs">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-4">
              <div>
                <h2 className="text-base font-bold text-slate-900 flex items-center gap-2">
                  <CheckCircle2 className="h-5 w-5 text-emerald-600" aria-hidden="true" />
                  Hàng Đợi Phê Duyệt Đề Nghị Nhận Việc ({filteredOffers.length} hồ sơ Offer)
                </h2>
                <p className="text-xs text-slate-500">
                  Theo quy định nội bộ, bộ phận Nhân sự chỉ có thể xác nhận trúng tuyển sau khi có chữ ký phê duyệt Offer của Trưởng bộ phận.
                </p>
              </div>

              {/* View Mode Toggle */}
              <AnimatedTabsList
                layoutId="hm-offer-view-mode"
                value={offerViewMode}
                onValueChange={(val) => setOfferViewMode(val as 'CARDS' | 'TABLE')}
                tabs={[
                  {
                    value: 'CARDS',
                    label: 'Thẻ Bento',
                    icon: <LayoutGrid className="h-3.5 w-3.5" aria-hidden="true" />,
                  },
                  {
                    value: 'TABLE',
                    label: 'Bảng Chi Tiết',
                    icon: <TableIcon className="h-3.5 w-3.5" aria-hidden="true" />,
                  },
                ]}
              />
            </div>

            {/* Filter Toolbar */}
            <div className="mt-4 flex flex-wrap items-center gap-3">
              <div className="flex items-center gap-1.5">
                <div className="relative">
                  <Search className="pointer-events-none absolute top-1/2 left-3 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
                  <input
                    type="text"
                    value={offerSearch}
                    onChange={(e) => {
                      setOfferSearch(e.target.value);
                      setOfferPage(1);
                    }}
                    placeholder="Tìm tên ứng viên, email, mức lương..."
                    className="w-56 sm:w-64 rounded-2xl border border-slate-200/90 bg-white py-1.5 pr-8 pl-8 text-xs shadow-2xs transition-all focus:border-amber-400 focus:bg-white focus:outline-none focus:ring-2 focus:ring-amber-400/20"
                  />
                  {offerSearch && (
                    <button
                      type="button"
                      onClick={() => {
                        setOfferSearch('');
                        setOfferPage(1);
                      }}
                      className="absolute top-1/2 right-2.5 -translate-y-1/2 cursor-pointer rounded-full p-0.5 text-slate-400 hover:bg-slate-100 hover:text-slate-600"
                    >
                      <X className="h-3 w-3" />
                    </button>
                  )}
                </div>
                <button
                  type="button"
                  onClick={() => setOfferPage(1)}
                  className="inline-flex cursor-pointer items-center gap-1.5 rounded-2xl border border-amber-300/80 bg-amber-500 hover:bg-amber-400 px-3.5 py-1.5 text-xs font-extrabold text-slate-950 shadow-xs transition-all active:scale-95"
                >
                  <Search className="h-3.5 w-3.5" />
                  <span>Tìm kiếm</span>
                </button>
              </div>

              <ModernSelect<'MY_DEPT' | 'ALL'>
                value={offerScopeFilter}
                onChange={(val) => {
                  setOfferScopeFilter(val);
                  setOfferPage(1);
                }}
                options={[
                  {
                    value: 'MY_DEPT',
                    label: `Phòng ${hmDepartment}`,
                    badge: `${departmentOfferCandidates.length}`,
                    badgeColor: 'bg-emerald-50 text-emerald-700',
                  },
                  {
                    value: 'ALL',
                    label: 'Tất cả phòng ban',
                    badge: `${allOfferCandidates.length}`,
                    badgeColor: 'bg-sky-50 text-sky-700',
                  },
                ]}
                icon={Building2}
              />

              <ModernSelect<'ALL' | 'PENDING_HM' | 'APPROVED_HM'>
                value={offerStatusFilter}
                onChange={(val) => {
                  setOfferStatusFilter(val);
                  setOfferPage(1);
                }}
                options={[
                  { value: 'ALL', label: 'Mọi trạng thái duyệt Offer' },
                  {
                    value: 'PENDING_HM',
                    label: 'Chờ Trưởng bộ phận duyệt',
                    badge: 'Chờ duyệt',
                    badgeColor: 'bg-amber-50 text-amber-800',
                  },
                  {
                    value: 'APPROVED_HM',
                    label: 'Trưởng bộ phận đã duyệt',
                    badge: 'Đã duyệt',
                    badgeColor: 'bg-emerald-50 text-emerald-700',
                  },
                ]}
                icon={Filter}
              />

              <ModernSelect<'ALL' | number>
                value={offerJobFilter}
                onChange={(val) => {
                  setOfferJobFilter(val);
                  setOfferPage(1);
                }}
                options={[
                  { value: 'ALL', label: 'Tất cả vị trí Job' },
                  ...store.jobs.map((j) => ({
                    value: j.id,
                    label: j.title,
                  })),
                ]}
                icon={Briefcase}
              />

              {(offerSearch ||
                offerScopeFilter !== 'MY_DEPT' ||
                offerStatusFilter !== 'ALL' ||
                offerJobFilter !== 'ALL') && (
                  <button
                    type="button"
                    onClick={() => {
                      setOfferSearch('');
                      setOfferScopeFilter('MY_DEPT');
                      setOfferStatusFilter('ALL');
                      setOfferJobFilter('ALL');
                      setOfferPage(1);
                    }}
                    className="inline-flex cursor-pointer items-center gap-1 rounded-2xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-600 hover:bg-slate-50"
                  >
                    <RotateCcw className="h-3 w-3 text-slate-400" />
                    Đặt lại lọc
                  </button>
                )}
            </div>
          </div>

          {filteredOffers.length === 0 ? (
            <div className="rounded-3xl border border-dashed border-slate-300 bg-white p-12 text-center shadow-xs">
              <CheckCircle2 className="mx-auto h-10 w-10 text-emerald-400" />
              <h3 className="mt-3 text-sm font-bold text-slate-900">
                Không có đề nghị nhận việc (Offer) nào khớp bộ lọc
              </h3>
              <p className="mt-1 text-xs text-slate-500 max-w-md mx-auto">
                Các ứng viên vượt qua vòng phỏng vấn và được HR đề xuất mức lương sẽ xuất hiện tại
                đây để bạn phê duyệt.
              </p>
            </div>
          ) : offerViewMode === 'CARDS' ? (
            <div className="grid grid-cols-1 gap-5 xl:grid-cols-2">
              {paginatedOffers.map((cand) => {
                const candJob = store.jobs.find((j) => j.id === cand.jobId) ?? selectedJob;
                const m = computeCandidateMetrics(cand, candJob.criteria);
                const isPassedThreshold =
                  m.overallScore !== null && m.overallScore >= candJob.passScoreThreshold;
                const visibleSheets = cand.sheets.slice(0, 2);
                const extraSheetsCount = Math.max(0, cand.sheets.length - visibleSheets.length);

                return (
                  <div
                    key={cand.id}
                    className={cn(
                      'flex h-full flex-col justify-between rounded-3xl border p-5 shadow-xs transition-all',
                      cand.offerApprovedByHm
                        ? 'border-emerald-300 bg-emerald-50/20 hover:shadow-sm'
                        : 'border-slate-200/90 bg-white hover:border-emerald-300 hover:shadow-sm',
                    )}
                  >
                    <div>
                      {/* Fixed-height Header with RowSettingsMenu */}
                      <div className="flex min-h-[4.25rem] items-start justify-between gap-3 border-b border-slate-100 pb-3.5">
                        <div className="min-w-0 flex-1">
                          <div className="flex flex-wrap items-center gap-1.5">
                            <span className="rounded-lg bg-emerald-100 px-2.5 py-0.5 font-mono text-[10px] font-bold text-emerald-800">
                              {candJob.title}
                            </span>
                            <span className="font-mono text-[10px] text-slate-500">
                              Phòng: {candJob.department}
                            </span>
                            {cand.isReturningCandidate && (
                              <span className="rounded-lg bg-amber-100 px-2 py-0.5 text-[10px] font-bold text-amber-800">
                                Ứng viên từng ứng tuyển
                              </span>
                            )}
                          </div>
                          <h3
                            title={cand.fullName}
                            className="mt-2 truncate text-base font-extrabold text-slate-900"
                          >
                            {cand.fullName}
                          </h3>
                          <p className="truncate text-[11px] text-slate-500">
                            {cand.email} · {cand.phone}
                          </p>
                        </div>

                        <RowSettingsMenu
                          compact
                          accent="emerald"
                          label="Cài đặt"
                          ariaLabel={`Thao tác Offer ${cand.fullName}`}
                          items={[
                            {
                              key: '360',
                              label: 'Xem Hồ sơ 360°',
                              description: 'CV PDF, điểm hội đồng & log phỏng vấn',
                              icon: Eye,
                              tone: 'indigo',
                              onClick: () => onOpenCandidate360(cand.id),
                            },
                            {
                              key: 'approve',
                              label: cand.offerApprovedByHm
                                ? 'Xem / Thu hồi Duyệt Offer'
                                : 'Thẩm định & Phê duyệt Offer',
                              description: 'Kiểm tra ngân sách phòng ban & ký duyệt Offer',
                              icon: CheckCircle2,
                              tone: 'emerald',
                              onClick: () => setApproveModalCand(cand),
                            },
                            ...(!cand.offerApprovedByHm
                              ? ([
                                  {
                                    key: 'reject-offer',
                                    label: 'Yêu cầu điều chỉnh Offer',
                                    description: 'Gửi phản hồi điều chỉnh lương/phúc lợi cho HR',
                                    icon: AlertTriangle,
                                    tone: 'danger',
                                    dividerBefore: true,
                                    onClick: () => {
                                      setRejectOfferCandidate(cand);
                                      setRejectOfferReason('');
                                    },
                                  },
                                ] satisfies RowActionItem[])
                              : []),
                          ]}
                        />
                      </div>

                      {/* 3-Column Emerald Budget & Score KPI Strip */}
                      <div className="mt-4 grid grid-cols-3 gap-2 rounded-2xl border border-emerald-100 bg-emerald-50/40 p-3 text-center">
                        <div className="min-w-0">
                          <p className="text-[10px] font-semibold text-slate-500 uppercase">
                            Lương đề xuất
                          </p>
                          <p
                            title={cand.offerSalary}
                            className="mt-0.5 truncate font-mono text-xs font-extrabold tabular-nums text-emerald-700"
                          >
                            {cand.offerSalary}
                          </p>
                        </div>
                        <div className="min-w-0 border-x border-emerald-200/70 px-1.5">
                          <p className="text-[10px] font-semibold text-slate-500 uppercase">
                            Trần ngân sách
                          </p>
                          <p
                            title={candJob.salaryRange}
                            className="mt-0.5 truncate font-mono text-xs font-bold tabular-nums text-slate-800"
                          >
                            {candJob.salaryRange}
                          </p>
                        </div>
                        <div className="min-w-0">
                          <p className="text-[10px] font-semibold text-slate-500 uppercase">
                            Điểm hội đồng
                          </p>
                          <p
                            className={cn(
                              'mt-0.5 font-mono text-xs font-black tabular-nums',
                              isPassedThreshold ? 'text-emerald-700' : 'text-amber-700',
                            )}
                          >
                            {m.overallScore !== null ? m.overallScore.toFixed(2) : '—'} /{' '}
                            {candJob.passScoreThreshold.toFixed(1)}
                          </p>
                        </div>
                      </div>

                      {/* Fixed-height Panel Recommendations Summary */}
                      <div className="mt-3.5 min-h-[76px] space-y-1.5">
                        <div className="flex items-center justify-between text-[10px] font-bold text-slate-600 uppercase">
                          <span>Khuyến nghị Hội đồng ({cand.sheets.length} giám khảo)</span>
                          {extraSheetsCount > 0 && (
                            <span className="rounded-md bg-emerald-50 px-1.5 py-0.5 font-mono text-emerald-700">
                              +{extraSheetsCount} giám khảo khác
                            </span>
                          )}
                        </div>
                        {visibleSheets.length === 0 ? (
                          <div className="rounded-xl border border-dashed border-slate-200 bg-slate-50/50 px-3 py-2 text-[11px] italic text-slate-400">
                            Chưa có phiếu khuyến nghị từ hội đồng.
                          </div>
                        ) : (
                          visibleSheets.map((s) => (
                            <div
                              key={s.interviewerId}
                              className="flex items-center justify-between gap-2 rounded-xl border border-slate-100 bg-slate-50/60 px-3 py-1.5 text-[11px]"
                            >
                              <span className="truncate font-bold text-slate-800">
                                {s.interviewerName}
                              </span>
                              <span className="shrink-0 rounded-md bg-white px-2 py-0.5 font-mono text-[10px] font-bold text-slate-800 ring-1 ring-slate-200/80">
                                {s.recommendation}
                              </span>
                            </div>
                          ))
                        )}
                      </div>
                    </div>

                    {/* Streamlined Footer: Status + Single Primary CTA */}
                    <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-3.5">
                      <div>
                        {cand.offerApprovedByHm ? (
                          <span className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-50 px-2.5 py-1 text-[11px] font-bold text-emerald-800 ring-1 ring-emerald-200">
                            <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600" />
                            Đã ký: {cand.offerApprovedByName || currentUser.fullName}
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 text-[11px] font-bold text-amber-700">
                            <Clock className="h-3.5 w-3.5" />
                            Chờ phê duyệt
                          </span>
                        )}
                      </div>

                      <button
                        type="button"
                        onClick={() => setApproveModalCand(cand)}
                        className={cn(
                          'inline-flex cursor-pointer items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-extrabold shadow-xs transition-all active:scale-95',
                          cand.offerApprovedByHm
                            ? 'border border-emerald-200 bg-emerald-50 text-emerald-800 hover:bg-emerald-100'
                            : 'bg-emerald-600 text-white hover:bg-emerald-500',
                        )}
                      >
                        {cand.offerApprovedByHm ? (
                          <>
                            <span>Chi tiết duyệt</span>
                            <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                          </>
                        ) : (
                          <>
                            <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                            <span>Phê duyệt Offer</span>
                            <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                          </>
                        )}
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          ) : (
            /* TABLE MODE FOR OFFERS */
            <div className="overflow-hidden rounded-3xl border border-slate-200/90 bg-white shadow-xs">
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead>
                    <tr className="border-b border-slate-200 bg-slate-50/80 text-[11px] font-bold text-slate-600 uppercase">
                      <th className="px-4 py-3.5">Ứng Viên</th>
                      <th className="px-3.5 py-3.5">Vị Trí & Phòng Ban</th>
                      <th className="px-3.5 py-3.5 text-center">Điểm Tổng Hợp S</th>
                      <th className="px-3.5 py-3.5">Mức Lương Đề Nghị</th>
                      <th className="px-3.5 py-3.5 text-center">Trạng Thái Phê Duyệt</th>
                      <th className="px-4 py-3.5 text-right">Thao Tác</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {paginatedOffers.map((cand) => {
                      const candJob = store.jobs.find((j) => j.id === cand.jobId) ?? selectedJob;
                      const m = computeCandidateMetrics(cand, candJob.criteria);
                      return (
                        <tr key={cand.id} className="hover:bg-slate-50/60">
                          <td className="px-4 py-3.5">
                            <p className="font-extrabold text-slate-900">{cand.fullName}</p>
                            <p className="font-mono text-[11px] text-slate-500">{cand.email}</p>
                          </td>
                          <td className="px-3.5 py-3.5">
                            <p className="font-bold text-slate-800">{candJob.title}</p>
                            <span className="rounded bg-emerald-50 px-2 py-0.5 font-mono text-[10px] font-bold text-emerald-700">
                              {candJob.department}
                            </span>
                          </td>
                          <td className="px-3.5 py-3.5 text-center font-mono font-extrabold text-slate-900 tabular-nums">
                            {m.overallScore !== null ? m.overallScore.toFixed(2) : '—'} / 5.0
                          </td>
                          <td className="px-3.5 py-3.5 font-mono font-bold text-emerald-700 tabular-nums">
                            {cand.offerSalary}
                          </td>
                          <td className="px-3.5 py-3.5 text-center">
                            {cand.offerApprovedByHm ? (
                              <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2.5 py-1 text-[10px] font-bold text-emerald-800 ring-1 ring-emerald-200">
                                <CheckCircle2 className="h-3 w-3 shrink-0 text-emerald-600" aria-hidden="true" />
                                Đã phê duyệt
                              </span>
                            ) : (
                              <span className="inline-flex items-center gap-1 rounded-full bg-amber-50 px-2.5 py-1 text-[10px] font-bold text-amber-800 ring-1 ring-amber-200">
                                <Clock className="h-3 w-3 shrink-0 text-amber-600" aria-hidden="true" />
                                Chờ HM duyệt
                              </span>
                            )}
                          </td>
                          <td className="px-4 py-3.5 text-right">
                            <RowSettingsMenu
                              compact
                              accent="emerald"
                              label="Cài đặt"
                              ariaLabel={`Thao tác Offer ${cand.fullName}`}
                              items={[
                                {
                                  key: '360',
                                  label: 'Xem Hồ sơ 360°',
                                  description: 'CV PDF, điểm hội đồng & log phỏng vấn',
                                  icon: Eye,
                                  tone: 'indigo',
                                  onClick: () => onOpenCandidate360(cand.id),
                                },
                                {
                                  key: 'offer-approve',
                                  label: cand.offerApprovedByHm
                                    ? 'Xem chi tiết phê duyệt'
                                    : 'Phê duyệt Offer',
                                  description: 'Kiểm tra ngân sách phòng ban & ký duyệt',
                                  icon: CheckCircle2,
                                  tone: cand.offerApprovedByHm ? 'blue' : 'emerald',
                                  dividerBefore: true,
                                  onClick: () => setApproveModalCand(cand),
                                },
                              ]}
                            />
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {filteredOffers.length > 0 && (
            <TablePagination
              currentPage={offerPage}
              pageSize={offerPageSize}
              totalItems={filteredOffers.length}
              onPageChange={setOfferPage}
              onPageSizeChange={(sz) => {
                setOfferPageSize(sz);
                setOfferPage(1);
              }}
              itemName="đề nghị nhận việc"
            />
          )}
        </MotionSection>
      )}

      {/* =========================================================================
          SECTION 2: HM-REQUISITIONS (ĐỊNH BIÊN & THIẾT KẾ BAREM TRỌNG SỐ ∑w = 100%)
         ========================================================================= */}
      {activeSection === 'hm-requisitions' && (
        <MotionSection key="hm-requisitions" className="space-y-5">
          {/* Top Filter & Action Card */}
          <div className="rounded-3xl border border-slate-200/90 bg-white p-5 shadow-xs">
            <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-100 pb-4">
              <div>
                <h2 className="text-base font-extrabold text-slate-900 flex items-center gap-2">
                  <FileCheck2 className="h-5 w-5 text-emerald-600" aria-hidden="true" />
                  Quản Trị Yêu Cầu Định Biên &amp; Thiết Kế Barem Trọng Số ({filteredRequisitions.length}{' '}
                  phiếu)
                </h2>
                <p className="text-xs text-slate-500">
                  Khởi tạo phiếu định biên và cấu hình bộ tiêu chí chấm điểm (∑wᵢ = 100%) cho từng vị trí thuộc phòng {hmDepartment}.
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-2.5">
                <AnimatedTabsList
                  layoutId="hm-req-view-mode"
                  value={reqViewMode}
                  onValueChange={(val) => setReqViewMode(val as 'CARDS' | 'TABLE')}
                  tabs={[
                    {
                      value: 'CARDS',
                      label: 'Thẻ Bento',
                      icon: <LayoutGrid className="h-3.5 w-3.5" aria-hidden="true" />,
                    },
                    {
                      value: 'TABLE',
                      label: 'Bảng Chi Tiết',
                      icon: <TableIcon className="h-3.5 w-3.5" aria-hidden="true" />,
                    },
                  ]}
                />

                <button
                  type="button"
                  onClick={() => setIsCreateReqOpen(true)}
                  className="inline-flex cursor-pointer items-center gap-1.5 rounded-2xl bg-emerald-600 hover:bg-emerald-500 px-4 py-2 text-xs font-extrabold text-white shadow-sm transition-all active:scale-95"
                >
                  <Plus className="h-4 w-4" aria-hidden="true" />
                  Tạo Yêu Cầu Định Biên Mới
                </button>
              </div>
            </div>

            {/* Filter Toolbar */}
            <div className="mt-4 flex flex-wrap items-center gap-3">
              <div className="flex items-center gap-1.5">
                <div className="relative">
                  <Search className="pointer-events-none absolute top-1/2 left-3 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
                  <input
                    type="text"
                    value={reqSearch}
                    onChange={(e) => {
                      setReqSearch(e.target.value);
                      setReqPage(1);
                    }}
                    placeholder="Tìm chức danh, mã phiếu, khung lương..."
                    className="w-56 sm:w-64 rounded-2xl border border-slate-200/90 bg-white py-1.5 pr-8 pl-8 text-xs shadow-2xs transition-all focus:border-amber-400 focus:bg-white focus:outline-none focus:ring-2 focus:ring-amber-400/20"
                  />
                  {reqSearch && (
                    <button
                      type="button"
                      onClick={() => {
                        setReqSearch('');
                        setReqPage(1);
                      }}
                      className="absolute top-1/2 right-2.5 -translate-y-1/2 cursor-pointer rounded-full p-0.5 text-slate-400 hover:bg-slate-100 hover:text-slate-600"
                    >
                      <X className="h-3 w-3" />
                    </button>
                  )}
                </div>
                <button
                  type="button"
                  onClick={() => setReqPage(1)}
                  className="inline-flex cursor-pointer items-center gap-1.5 rounded-2xl border border-amber-300/80 bg-amber-500 hover:bg-amber-400 px-3.5 py-1.5 text-xs font-extrabold text-slate-950 shadow-xs transition-all active:scale-95"
                >
                  <Search className="h-3.5 w-3.5" />
                  <span>Tìm kiếm</span>
                </button>
              </div>

              <ModernSelect<'ALL' | 'PENDING' | 'APPROVED' | 'REJECTED' | 'CLOSED'>
                value={reqStatusFilter}
                onChange={(val) => {
                  setReqStatusFilter(val);
                  setReqPage(1);
                }}
                options={[
                  { value: 'ALL', label: 'Mọi trạng thái Requisition' },
                  {
                    value: 'PENDING',
                    label: 'Đang chờ HR duyệt (PENDING)',
                    badgeColor: 'bg-amber-50 text-amber-800',
                  },
                  {
                    value: 'APPROVED',
                    label: 'Đã phê duyệt (APPROVED)',
                    badgeColor: 'bg-emerald-50 text-emerald-700',
                  },
                  {
                    value: 'CLOSED',
                    label: 'Đã tuyển đủ & Đóng (CLOSED)',
                    badgeColor: 'bg-slate-100 text-slate-700',
                  },
                  {
                    value: 'REJECTED',
                    label: 'Từ chối (REJECTED)',
                    badgeColor: 'bg-red-50 text-red-700',
                  },
                ]}
                icon={Filter}
              />

              <ModernSelect<'ALL' | 'LINKED' | 'UNLINKED'>
                value={reqJobLinkFilter}
                onChange={(val) => {
                  setReqJobLinkFilter(val);
                  setReqPage(1);
                }}
                options={[
                  { value: 'ALL', label: 'Mọi trạng thái liên kết Vị trí' },
                  {
                    value: 'LINKED',
                    label: 'Đã khởi tạo Vị trí tuyển dụng',
                    badge: 'Đã mở',
                    badgeColor: 'bg-sky-50 text-sky-700',
                  },
                  {
                    value: 'UNLINKED',
                    label: 'Chưa tạo Vị trí',
                    badge: 'Unlinked',
                    badgeColor: 'bg-slate-100 text-slate-700',
                  },
                ]}
                icon={Layers}
              />

              {(reqSearch || reqStatusFilter !== 'ALL' || reqJobLinkFilter !== 'ALL') && (
                <button
                  type="button"
                  onClick={() => {
                    setReqSearch('');
                    setReqStatusFilter('ALL');
                    setReqJobLinkFilter('ALL');
                    setReqPage(1);
                  }}
                  className="inline-flex cursor-pointer items-center gap-1 rounded-2xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-600 hover:bg-slate-50"
                >
                  <RotateCcw className="h-3 w-3 text-slate-400" />
                  Đặt lại lọc
                </button>
              )}
            </div>
          </div>

          {filteredRequisitions.length === 0 ? (
            <div className="rounded-3xl border border-dashed border-slate-300 bg-white p-12 text-center text-xs text-slate-500">
              Không tìm thấy phiếu yêu cầu định biên nào khớp với bộ lọc.
            </div>
          ) : reqViewMode === 'CARDS' ? (
            <div className="space-y-4">
              {paginatedRequisitions.map((req) => {
                const linkedJob = store.jobs.find((j) => j.requisitionId === req.id);
                const currentFilled = linkedJob ? linkedJob.filledCount : req.filledCount;
                const currentHeadcount = linkedJob ? linkedJob.headcount : req.headcount;
                const progressPct =
                  currentHeadcount > 0 ? Math.round((currentFilled / currentHeadcount) * 100) : 0;
                const applicantCount = linkedJob
                  ? store.candidates.filter((c) => c.jobId === linkedJob.id).length
                  : 0;

                return (
                  <div
                    key={req.id}
                    className="rounded-3xl border border-slate-200/90 bg-white p-6 shadow-xs transition-all hover:border-slate-300"
                  >
                    <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
                      <div className="space-y-1.5">
                        <div className="flex flex-wrap items-center gap-2">
                          <span
                            className={cn(
                              'rounded-lg px-2.5 py-0.5 font-mono text-[10px] font-bold',
                              req.status === 'APPROVED' && 'bg-emerald-100 text-emerald-800',
                              req.status === 'PENDING' && 'bg-amber-100 text-amber-800',
                              req.status === 'CLOSED' && 'bg-slate-200 text-slate-700',
                              req.status === 'REJECTED' && 'bg-red-100 text-red-700',
                            )}
                          >
                            {req.status}
                          </span>
                          <span className="font-mono text-xs text-slate-400">Mã phiếu #{req.id}</span>
                          <span className="text-xs text-slate-400">· Ngày tạo: {req.createdAt}</span>
                          {linkedJob && (
                            <span className="rounded-lg bg-sky-50 px-2.5 py-0.5 font-mono text-[10px] font-bold text-sky-700 ring-1 ring-sky-200">
                              Job 1–1: #{linkedJob.id} ({applicantCount} hồ sơ)
                            </span>
                          )}
                        </div>
                        <h3 className="text-base font-extrabold text-slate-900">{req.title}</h3>
                        <p className="text-xs text-slate-500">
                          Khung lương đề xuất: <strong className="text-emerald-700">{req.salaryRange}</strong> ·
                          Người đề xuất: <strong>{req.requestedBy}</strong>
                        </p>
                        {req.decisionNote && (
                          <p className="text-xs text-slate-600 italic">"{req.decisionNote}"</p>
                        )}
                      </div>

                      <div className="flex flex-wrap items-center gap-3">
                        <div className="rounded-2xl border border-slate-100 bg-slate-50 p-3.5 sm:w-60">
                          <div className="flex items-center justify-between text-xs font-bold">
                            <span className="text-slate-600">Tiến độ lấp đầy:</span>
                            <span className="font-mono text-emerald-700 tabular-nums">
                              {currentFilled}/{currentHeadcount} ({progressPct}%)
                            </span>
                          </div>
                          <div className="mt-1.5 h-2 w-full overflow-hidden rounded-full bg-slate-200">
                            <div
                              className="h-full rounded-full bg-emerald-600 transition-all"
                              style={{ width: `${Math.min(100, progressPct)}%` }}
                            />
                          </div>
                        </div>

                        {linkedJob ? (
                          <RowSettingsMenu
                            compact
                            accent="emerald"
                            label="Cài đặt"
                            ariaLabel={`Thao tác phiếu định biên ${req.title}`}
                            items={[
                              {
                                key: 'barem',
                                label: 'Cấu hình Barem (∑w=100%)',
                                description: `${linkedJob.criteria.length} tiêu chí đánh giá chuyên môn`,
                                icon: Sliders,
                                tone: 'amber',
                                onClick: () => handleOpenBaremModal(linkedJob),
                              },
                              {
                                key: 'pipeline',
                                label: 'Xem Phễu Ứng Viên',
                                description: `Mở Pipeline Job #${linkedJob.id} (${applicantCount} hồ sơ)`,
                                icon: ArrowRight,
                                tone: 'emerald',
                                dividerBefore: true,
                                onClick: () => {
                                  onSelectJobId(linkedJob.id);
                                  onSelectSection('hm-pipeline');
                                },
                              },
                            ]}
                          />
                        ) : (
                          <span className="rounded-xl border border-dashed border-slate-200 bg-slate-50 px-3 py-1.5 text-[11px] font-semibold italic text-slate-400">
                            Chờ HR khởi tạo Job
                          </span>
                        )}
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          ) : (
            /* TABLE MODE FOR REQUISITIONS */
            <div className="overflow-hidden rounded-3xl border border-slate-200/90 bg-white shadow-xs">
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead>
                    <tr className="border-b border-slate-200 bg-slate-50/80 text-[11px] font-bold text-slate-600 uppercase">
                      <th className="px-4 py-3.5">Mã & Chức Danh Tuyển Dụng</th>
                      <th className="px-3.5 py-3.5">Khung Lương Dự Kiến</th>
                      <th className="px-3.5 py-3.5 text-center">Định Biên</th>
                      <th className="px-3.5 py-3.5 text-center">Trạng Thái</th>
                      <th className="px-3.5 py-3.5 text-center">Vị Trí Tuyển Dụng</th>
                      <th className="px-4 py-3.5 text-right">Thao Tác</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {paginatedRequisitions.map((req) => {
                      const linkedJob = store.jobs.find((j) => j.requisitionId === req.id);
                      const currentFilled = linkedJob ? linkedJob.filledCount : req.filledCount;
                      const currentHeadcount = linkedJob ? linkedJob.headcount : req.headcount;
                      return (
                        <tr key={req.id} className="hover:bg-slate-50/60">
                          <td className="px-4 py-3.5">
                            <p className="font-extrabold text-slate-900">{req.title}</p>
                            <p className="font-mono text-[10px] text-slate-400">
                              #{req.id} · Tạo ngày {req.createdAt}
                            </p>
                          </td>
                          <td className="px-3.5 py-3.5 font-mono font-bold text-emerald-700 tabular-nums">
                            {req.salaryRange}
                          </td>
                          <td className="px-3.5 py-3.5 text-center font-mono font-bold tabular-nums">
                            {currentFilled} / {currentHeadcount}
                          </td>
                          <td className="px-3.5 py-3.5 text-center">
                            <span
                              className={cn(
                                'rounded-full px-2.5 py-0.5 font-mono text-[10px] font-bold',
                                req.status === 'APPROVED' && 'bg-emerald-100 text-emerald-800',
                                req.status === 'PENDING' && 'bg-amber-100 text-amber-800',
                                req.status === 'CLOSED' && 'bg-slate-200 text-slate-700',
                                req.status === 'REJECTED' && 'bg-red-100 text-red-700',
                              )}
                            >
                              {req.status}
                            </span>
                          </td>
                          <td className="px-3.5 py-3.5 text-center">
                            {linkedJob ? (
                              <span className="font-mono text-[11px] font-bold text-sky-700">
                                Job #{linkedJob.id} ({linkedJob.criteria.length} tiêu chí)
                              </span>
                            ) : (
                              <span className="text-slate-400 italic">Chờ HR khởi tạo</span>
                            )}
                          </td>
                          <td className="px-4 py-3.5 text-right">
                            {linkedJob ? (
                              <RowSettingsMenu
                                compact
                                accent="emerald"
                                label="Cài đặt"
                                ariaLabel={`Thao tác phiếu định biên ${req.title}`}
                                items={[
                                  {
                                    key: 'barem',
                                    label: 'Thiết lập Barem (∑w=100%)',
                                    description: `${linkedJob.criteria.length} tiêu chí đánh giá chuyên môn`,
                                    icon: Sliders,
                                    tone: 'amber',
                                    onClick: () => handleOpenBaremModal(linkedJob),
                                  },
                                  {
                                    key: 'pipeline',
                                    label: 'Xem Pipeline tuyển dụng',
                                    description: `Mở bảng theo dõi ứng viên Job #${linkedJob.id}`,
                                    icon: ArrowRight,
                                    tone: 'indigo',
                                    dividerBefore: true,
                                    onClick: () => {
                                      onSelectJobId(linkedJob.id);
                                      onSelectSection('hm-pipeline');
                                    },
                                  },
                                ]}
                              />
                            ) : (
                              <span className="text-[11px] text-slate-400 italic">
                                Chờ tạo Job
                              </span>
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

          {filteredRequisitions.length > 0 && (
            <TablePagination
              currentPage={reqPage}
              pageSize={reqPageSize}
              totalItems={filteredRequisitions.length}
              onPageChange={setReqPage}
              onPageSizeChange={(sz) => {
                setReqPageSize(sz);
                setReqPage(1);
              }}
              itemName="phiếu yêu cầu định biên"
            />
          )}
        </MotionSection>
      )}

      {/* =========================================================================
          SECTION 3: HM-PIPELINE (GIÁM SÁT PHỄU ỨNG VIÊN BỘ PHẬN)
         ========================================================================= */}
      {activeSection === 'hm-pipeline' && (
        <MotionSection key="hm-pipeline" className="space-y-5">
          <div className="rounded-3xl border border-slate-200/90 bg-white p-5 shadow-xs space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-4">
              <div>
                <h2 className="text-base font-extrabold text-slate-900 flex items-center gap-2">
                  <Users className="h-5 w-5 text-emerald-600" aria-hidden="true" />
                  Phễu Ứng Viên Tuyển Dụng Phòng {hmDepartment} ({filteredPipelineCandidates.length}{' '}
                  ứng viên)
                </h2>
                <p className="text-xs text-slate-500">
                  Theo dõi tiến độ chuyển vòng, điểm số hội đồng và mở Hồ sơ 360° cho từng ứng viên.
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-2.5">
                <ModernSelect<number>
                  value={selectedJob.id}
                  onChange={(val) => {
                    onSelectJobId(Number(val));
                    setPipePage(1);
                  }}
                  options={departmentJobs.map((j) => ({
                    value: j.id,
                    label: j.title,
                    badge: `${j.filledCount}/${j.headcount}`,
                    badgeColor: 'bg-emerald-50 text-emerald-700',
                  }))}
                  icon={Briefcase}
                />

                <AnimatedTabsList
                  layoutId="hm-pipe-view-mode"
                  value={pipeViewMode}
                  onValueChange={(val) => setPipeViewMode(val as 'TABLE' | 'BOARD')}
                  tabs={[
                    {
                      value: 'TABLE',
                      label: 'Bảng Phân Trang',
                      icon: <TableIcon className="h-3.5 w-3.5" aria-hidden="true" />,
                    },
                    {
                      value: 'BOARD',
                      label: 'Cột 6 Vòng',
                      icon: <LayoutGrid className="h-3.5 w-3.5" aria-hidden="true" />,
                    },
                  ]}
                />
              </div>
            </div>

            {/* Filter Toolbar */}
            <div className="flex flex-wrap items-center gap-3">
              <div className="flex items-center gap-1.5">
                <div className="relative">
                  <Search className="pointer-events-none absolute top-1/2 left-3 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
                  <input
                    type="text"
                    value={pipeSearch}
                    onChange={(e) => {
                      setPipeSearch(e.target.value);
                      setPipePage(1);
                    }}
                    placeholder="Tìm tên ứng viên, email, kinh nghiệm..."
                    className="w-56 sm:w-64 rounded-2xl border border-slate-200/90 bg-white py-1.5 pr-8 pl-8 text-xs shadow-2xs transition-all focus:border-amber-400 focus:bg-white focus:outline-none focus:ring-2 focus:ring-amber-400/20"
                  />
                  {pipeSearch && (
                    <button
                      type="button"
                      onClick={() => {
                        setPipeSearch('');
                        setPipePage(1);
                      }}
                      className="absolute top-1/2 right-2.5 -translate-y-1/2 cursor-pointer rounded-full p-0.5 text-slate-400 hover:bg-slate-100 hover:text-slate-600"
                    >
                      <X className="h-3 w-3" />
                    </button>
                  )}
                </div>
                <button
                  type="button"
                  onClick={() => setPipePage(1)}
                  className="inline-flex cursor-pointer items-center gap-1.5 rounded-2xl border border-amber-300/80 bg-amber-500 hover:bg-amber-400 px-3.5 py-1.5 text-xs font-extrabold text-slate-950 shadow-xs transition-all active:scale-95"
                >
                  <Search className="h-3.5 w-3.5" />
                  <span>Tìm kiếm</span>
                </button>
              </div>

              <ModernSelect<'ALL' | StageCode>
                value={pipeStageFilter}
                onChange={(val) => {
                  setPipeStageFilter(val);
                  setPipePage(1);
                }}
                options={[
                  { value: 'ALL', label: 'Tất cả các vòng (Stages)' },
                  { value: 'APPLIED', label: '1. APPLIED (Mới nộp)' },
                  { value: 'SCREENING', label: '2. SCREENING (Sàng lọc)' },
                  { value: 'TEST', label: '3. TEST (Bài kiểm tra)' },
                  { value: 'INTERVIEW', label: '4. INTERVIEW (Phỏng vấn)' },
                  { value: 'OFFER', label: '5. OFFER (Đề nghị việc)' },
                  { value: 'HIRED', label: '6. HIRED (Trúng tuyển)' },
                  { value: 'REJECTED', label: '7. REJECTED (Đã loại)' },
                ]}
                icon={Layers}
              />

              <ModernSelect<
                'ALL' | 'PASSED_THRESHOLD' | 'VARIANCE' | 'KNOCKOUT' | 'HM_APPROVED'
              >
                value={pipeAlertFilter}
                onChange={(val) => {
                  setPipeAlertFilter(val);
                  setPipePage(1);
                }}
                options={[
                  { value: 'ALL', label: 'Mọi cờ cảnh báo & đánh giá' },
                  {
                    value: 'PASSED_THRESHOLD',
                    label: `Đạt ngưỡng chuẩn (≥ ${selectedJob.passScoreThreshold.toFixed(1)})`,
                    badgeColor: 'bg-emerald-50 text-emerald-700',
                  },
                  {
                    value: 'VARIANCE',
                    label: 'Lệch điểm Δ ≥ 2.0',
                    badgeColor: 'bg-amber-50 text-amber-800',
                  },
                  {
                    value: 'KNOCKOUT',
                    label: 'Dính điểm liệt (Knock-out)',
                    badgeColor: 'bg-red-50 text-red-700',
                  },
                  {
                    value: 'HM_APPROVED',
                    label: 'Đã duyệt Offer',
                    badgeColor: 'bg-sky-50 text-sky-700',
                  },
                ]}
                icon={Filter}
              />

              {(pipeSearch || pipeStageFilter !== 'ALL' || pipeAlertFilter !== 'ALL') && (
                <button
                  type="button"
                  onClick={() => {
                    setPipeSearch('');
                    setPipeStageFilter('ALL');
                    setPipeAlertFilter('ALL');
                    setPipePage(1);
                  }}
                  className="inline-flex cursor-pointer items-center gap-1 rounded-2xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-600 hover:bg-slate-50"
                >
                  <RotateCcw className="h-3 w-3 text-slate-400" />
                  Đặt lại lọc
                </button>
              )}
            </div>
          </div>

          {pipeViewMode === 'TABLE' ? (
            <div className="overflow-hidden rounded-3xl border border-slate-200/90 bg-white shadow-xs">
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead>
                    <tr className="border-b border-slate-200 bg-slate-50/80 text-[11px] font-bold text-slate-600 uppercase">
                      <th className="px-4 py-3.5">Ứng Viên</th>
                      <th className="px-3.5 py-3.5">Vòng Hiện Tại</th>
                      <th className="px-3.5 py-3.5 text-center">Tiến Độ HĐ</th>
                      <th className="px-3.5 py-3.5 text-center">Điểm Tổng S</th>
                      <th className="px-3.5 py-3.5">Cờ Cảnh Báo / Phê Duyệt</th>
                      <th className="px-4 py-3.5 text-right">Thao Tác</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {paginatedPipelineCandidates.map((cand) => {
                      const m = computeCandidateMetrics(cand, selectedJob.criteria);
                      return (
                        <tr key={cand.id} className="hover:bg-slate-50/60">
                          <td className="px-4 py-3.5">
                            <p className="font-extrabold text-slate-900">{cand.fullName}</p>
                            <p className="text-[11px] text-slate-500 line-clamp-1">
                              {cand.experience}
                            </p>
                          </td>
                          <td className="px-3.5 py-3.5">
                            <span className="rounded-lg bg-slate-100 px-2.5 py-1 font-mono text-[11px] font-bold text-slate-800">
                              {cand.stageCode}
                            </span>
                          </td>
                          <td className="px-3.5 py-3.5 text-center font-mono text-[11px] tabular-nums">
                            {m.submittedCount}/{m.panelSize} phiếu
                          </td>
                          <td className="px-3.5 py-3.5 text-center font-mono font-extrabold text-slate-900 tabular-nums">
                            {m.overallScore !== null ? (
                              m.overallScore.toFixed(2)
                            ) : (
                              <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-slate-500">
                                <Lock className="h-3 w-3 text-amber-500" aria-hidden="true" />
                                Đang bảo mật
                              </span>
                            )}
                          </td>
                          <td className="px-3.5 py-3.5 space-x-1">
                            {cand.offerApprovedByHm && (
                              <span className="inline-flex items-center gap-1 rounded-md bg-emerald-100 px-2 py-0.5 text-[10px] font-bold text-emerald-800">
                                <CheckCircle2 className="h-3 w-3 shrink-0 text-emerald-600" aria-hidden="true" />
                                Đã duyệt Offer
                              </span>
                            )}
                            {m.hasVarianceAlert && !cand.calibrated && (
                              <span className="rounded-md bg-amber-100 px-2 py-0.5 text-[10px] font-bold text-amber-800">
                                Lệch Δ ≥ 2.0
                              </span>
                            )}
                            {m.isDisqualified && (
                              <span className="rounded-md bg-red-100 px-2 py-0.5 text-[10px] font-bold text-red-700">
                                Điểm liệt
                              </span>
                            )}
                          </td>
                          <td className="px-4 py-3.5 text-right">
                            <RowSettingsMenu
                              compact
                              accent="emerald"
                              label="Cài đặt"
                              ariaLabel={`Thao tác ứng viên ${cand.fullName}`}
                              items={[
                                {
                                  key: '360',
                                  label: 'Xem Hồ sơ 360°',
                                  description: 'CV PDF, điểm hội đồng & log chuyển vòng',
                                  icon: Eye,
                                  tone: 'indigo',
                                  onClick: () => onOpenCandidate360(cand.id),
                                },
                                ...(cand.stageCode === 'OFFER'
                                  ? ([
                                    {
                                      key: 'approve-offer',
                                      label: cand.offerApprovedByHm
                                        ? 'Chi tiết duyệt Offer'
                                        : 'Phê duyệt Offer',
                                      description: 'Kiểm tra ngân sách & phê duyệt Offer',
                                      icon: CheckCircle2,
                                      tone: 'emerald',
                                      dividerBefore: true,
                                      onClick: () => setApproveModalCand(cand),
                                    },
                                  ] satisfies RowActionItem[])
                                  : []),
                                ...(m.hasVarianceAlert && !m.isDisqualified
                                  ? ([
                                    {
                                      key: 'calibrate',
                                      label: cand.calibrated
                                        ? 'Xem / Sửa Biên bản'
                                        : 'Ký Biên bản Hiệu chuẩn',
                                      description: 'Giải trình độ lệch điểm hội đồng',
                                      icon: Scale,
                                      tone: 'amber',
                                      dividerBefore: cand.stageCode !== 'OFFER',
                                      onClick: () => {
                                        setCalibratingCandidate(cand);
                                        setCalibrationNoteInput(cand.calibrationNote || '');
                                      },
                                    },
                                  ] satisfies RowActionItem[])
                                  : []),
                              ]}
                            />
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>
          ) : (
            /* 6-COLUMN BOARD MODE */
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6">
              {(
                ['APPLIED', 'SCREENING', 'TEST', 'INTERVIEW', 'OFFER', 'HIRED'] as StageCode[]
              ).map((stg) => {
                const candsInStage = filteredPipelineCandidates.filter((c) => c.stageCode === stg);
                return (
                  <div
                    key={stg}
                    className="flex flex-col rounded-3xl border border-slate-200/90 bg-slate-50/70 p-3 shadow-2xs"
                  >
                    <div className="mb-3 flex items-center justify-between border-b border-slate-200 pb-2 px-1">
                      <span className="font-mono text-xs font-extrabold text-slate-800 uppercase">
                        {stg}
                      </span>
                      <span className="rounded-full bg-white px-2 py-0.5 font-mono text-[10px] font-bold text-slate-600 shadow-2xs tabular-nums">
                        {candsInStage.length}
                      </span>
                    </div>
                    <div className="space-y-2.5 flex-1">
                      {candsInStage.map((cand) => {
                        const m = computeCandidateMetrics(cand, selectedJob.criteria);
                        return (
                          <button
                            key={cand.id}
                            type="button"
                            onClick={() => onOpenCandidate360(cand.id)}
                            className="group w-full cursor-pointer rounded-2xl border border-slate-200 bg-white p-3 text-left shadow-xs transition-all hover:border-emerald-400 hover:shadow-md"
                          >
                            <div className="flex items-start justify-between gap-1">
                              <h4 className="text-xs font-bold text-slate-900 group-hover:text-emerald-700">
                                {cand.fullName}
                              </h4>
                              {m.overallScore !== null && (
                                <span className="rounded bg-emerald-50 px-1.5 py-0.5 font-mono text-[10px] font-bold text-emerald-700 tabular-nums">
                                  {m.overallScore.toFixed(1)}
                                </span>
                              )}
                            </div>
                            <p className="mt-1 line-clamp-1 text-[11px] text-slate-500">
                              {cand.experience}
                            </p>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          {filteredPipelineCandidates.length > 0 && (
            <TablePagination
              currentPage={pipePage}
              pageSize={pipePageSize}
              totalItems={filteredPipelineCandidates.length}
              onPageChange={setPipePage}
              onPageSizeChange={(sz) => {
                setPipePageSize(sz);
                setPipePage(1);
              }}
              itemName="ứng viên trong phễu"
            />
          )}
        </MotionSection>
      )}

      {/* =========================================================================
          SECTION 4: HM-CALIBRATION (CHỦ TRÌ CALIBRATION & BẢNG XẾP HẠNG — Δᵢ ≥ 2.0)
         ========================================================================= */}
      {activeSection === 'hm-calibration' && (
        <MotionSection key="hm-calibration" className="space-y-5">
          <div className="rounded-3xl border border-slate-200/90 bg-white p-5 shadow-xs space-y-4">
            {/* Row 1: Section Title (Left) & Job Scope + Export CSV (Right) */}
            <div className="flex flex-col gap-3 border-b border-slate-100 pb-4 lg:flex-row lg:items-center lg:justify-between">
              <div className="min-w-0">
                <h2 className="flex items-center gap-2 text-base font-extrabold text-slate-900">
                  <Scale className="h-5 w-5 shrink-0 text-emerald-600" />
                  <span>Bảng Xếp Hạng &amp; Hiệu Chuẩn Điểm (Δᵢ ≥ 2.0)</span>
                </h2>
                <p className="mt-0.5 text-xs text-slate-500">
                  Xếp hạng ứng viên theo điểm tổng hợp giảm dần; ký biên bản hiệu chuẩn (tối thiểu 10 ký tự) khi có chênh lệch lớn giữa các giám khảo.
                </p>
              </div>

              <div className="flex shrink-0 flex-wrap items-center gap-2.5">
                <ModernSelect<number>
                  value={selectedJob.id}
                  onChange={(val) => {
                    onSelectJobId(Number(val));
                    setCalibPage(1);
                  }}
                  options={departmentJobs.map((j) => ({
                    value: j.id,
                    label: j.title,
                  }))}
                  icon={Briefcase}
                  triggerClassName="rounded-2xl max-w-[275px]"
                />

                <button
                  type="button"
                  onClick={() =>
                    exportRankingToCsv(selectedJob, departmentCandidates, selectedJob.criteria)
                  }
                  className="inline-flex cursor-pointer items-center gap-1.5 rounded-2xl bg-emerald-600 px-4 py-2 text-xs font-bold text-white shadow-xs transition-all hover:bg-emerald-500 active:scale-95"
                >
                  <FileSpreadsheet className="h-4 w-4" />
                  <span>Xuất Xếp Hạng (.CSV)</span>
                </button>
              </div>
            </div>

            {/* Summary Quick-Filter Chips */}
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => {
                  setCalibStatusFilter('ALL');
                  setCalibPage(1);
                }}
                className={cn(
                  'inline-flex cursor-pointer items-center gap-1.5 rounded-2xl border px-3 py-1.5 text-xs font-bold transition-all',
                  calibStatusFilter === 'ALL'
                    ? 'border-emerald-300 bg-emerald-50 text-emerald-800 shadow-2xs'
                    : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50',
                )}
              >
                <span>Tất cả ứng viên</span>
                <span className="rounded-lg bg-white/80 px-1.5 py-0.5 font-mono text-[11px] font-extrabold text-slate-700 ring-1 ring-slate-200/70">
                  {calibrationSummary.total}
                </span>
              </button>

              <button
                type="button"
                onClick={() => {
                  setCalibStatusFilter('NEEDS_CALIB');
                  setCalibPage(1);
                }}
                className={cn(
                  'inline-flex cursor-pointer items-center gap-1.5 rounded-2xl border px-3 py-1.5 text-xs font-bold transition-all',
                  calibStatusFilter === 'NEEDS_CALIB'
                    ? 'border-amber-300 bg-amber-100 text-amber-900 shadow-2xs'
                    : 'border-amber-200/70 bg-amber-50/60 text-amber-800 hover:bg-amber-50',
                )}
              >
                <AlertTriangle className="h-3.5 w-3.5 text-amber-600" />
                <span>Cần hiệu chuẩn (Δ ≥ 2.0)</span>
                <span className="rounded-lg bg-white px-1.5 py-0.5 font-mono text-[11px] font-extrabold text-amber-800 ring-1 ring-amber-200/70">
                  {calibrationSummary.needsCalib}
                </span>
              </button>

              <button
                type="button"
                onClick={() => {
                  setCalibStatusFilter('KNOCKOUT');
                  setCalibPage(1);
                }}
                className={cn(
                  'inline-flex cursor-pointer items-center gap-1.5 rounded-2xl border px-3 py-1.5 text-xs font-bold transition-all',
                  calibStatusFilter === 'KNOCKOUT'
                    ? 'border-rose-300 bg-rose-100 text-rose-900 shadow-2xs'
                    : 'border-rose-200/70 bg-rose-50/60 text-rose-700 hover:bg-rose-50',
                )}
              >
                <span>Vi phạm Điểm liệt</span>
                <span className="rounded-lg bg-white px-1.5 py-0.5 font-mono text-[11px] font-extrabold text-rose-700 ring-1 ring-rose-200/70">
                  {calibrationSummary.knockout}
                </span>
              </button>

              <button
                type="button"
                onClick={() => {
                  setCalibStatusFilter('PENDING');
                  setCalibPage(1);
                }}
                className={cn(
                  'inline-flex cursor-pointer items-center gap-1.5 rounded-2xl border px-3 py-1.5 text-xs font-bold transition-all',
                  calibStatusFilter === 'PENDING'
                    ? 'border-indigo-300 bg-indigo-50 text-indigo-800 shadow-2xs'
                    : 'border-slate-200 bg-slate-50/70 text-slate-600 hover:bg-slate-100/70',
                )}
              >
                <Lock className="h-3.5 w-3.5 text-slate-400" />
                <span>Chờ đủ phiếu chấm</span>
                <span className="rounded-lg bg-white px-1.5 py-0.5 font-mono text-[11px] font-extrabold text-slate-700 ring-1 ring-slate-200/70">
                  {calibrationSummary.pending}
                </span>
              </button>
            </div>

            {/* Row 2: Dedicated Search Bar (Left) & Multi-Filter (Right) */}
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex flex-wrap items-center gap-2">
                <div className="relative">
                  <Search className="pointer-events-none absolute top-1/2 left-3 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
                  <input
                    type="text"
                    value={calibSearch}
                    onChange={(e) => {
                      setCalibSearch(e.target.value);
                      setCalibPage(1);
                    }}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') {
                        e.preventDefault();
                        setCalibPage(1);
                      }
                    }}
                    placeholder="Tìm tên ứng viên, biên bản hiệu chuẩn..."
                    className="w-60 sm:w-72 rounded-2xl border border-slate-200/90 bg-white py-2 pr-8 pl-9 text-xs shadow-2xs transition-all focus:border-amber-400 focus:bg-white focus:outline-none focus:ring-2 focus:ring-amber-400/20"
                  />
                  {calibSearch && (
                    <button
                      type="button"
                      onClick={() => {
                        setCalibSearch('');
                        setCalibPage(1);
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
                  onClick={() => setCalibPage(1)}
                  className="inline-flex cursor-pointer items-center gap-1.5 rounded-2xl bg-amber-500 px-4 py-2 text-xs font-extrabold text-slate-950 shadow-sm shadow-amber-500/20 transition-all hover:bg-amber-400 active:scale-95"
                >
                  <Search className="h-3.5 w-3.5" />
                  <span>Tìm kiếm</span>
                </button>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <ModernSelect<
                  'ALL' | 'NEEDS_CALIB' | 'CALIBRATED' | 'KNOCKOUT' | 'CONSENSUS' | 'PENDING'
                >
                  value={calibStatusFilter}
                  onChange={(val) => {
                    setCalibStatusFilter(val);
                    setCalibPage(1);
                  }}
                  options={[
                    { value: 'ALL', label: 'Tất cả trạng thái đồng thuận' },
                    {
                      value: 'NEEDS_CALIB',
                      label: 'Lệch điểm Δ ≥ 2.0 (Chờ ký)',
                      badge: 'Cần ký',
                      badgeColor: 'bg-amber-50 text-amber-800 ring-1 ring-amber-200/60',
                    },
                    {
                      value: 'CALIBRATED',
                      label: 'Đã ký biên bản hiệu chuẩn',
                      badge: 'Đã ký',
                      badgeColor: 'bg-emerald-50 text-emerald-700 ring-1 ring-emerald-200/60',
                    },
                    {
                      value: 'KNOCKOUT',
                      label: 'Vi phạm Điểm liệt',
                      badge: 'Liệt',
                      badgeColor: 'bg-rose-50 text-rose-700 ring-1 ring-rose-200/60',
                    },
                    {
                      value: 'CONSENSUS',
                      label: 'Đồng thuận tự nhiên (Δ < 2.0)',
                      badge: 'Đạt',
                      badgeColor: 'bg-sky-50 text-sky-700 ring-1 ring-sky-200/60',
                    },
                    {
                      value: 'PENDING',
                      label: 'Đang chấm / Chờ đủ phiếu',
                      badge: 'Chờ',
                      badgeColor: 'bg-slate-100 text-slate-600',
                    },
                  ]}
                  icon={Filter}
                  triggerClassName="rounded-2xl"
                />

                {(calibSearch || calibStatusFilter !== 'ALL') && (
                  <button
                    type="button"
                    onClick={() => {
                      setCalibSearch('');
                      setCalibStatusFilter('ALL');
                      setCalibPage(1);
                    }}
                    className="inline-flex cursor-pointer items-center gap-1 rounded-2xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-600 transition-colors hover:bg-slate-50"
                  >
                    <RotateCcw className="h-3.5 w-3.5 text-slate-400" />
                    Đặt lại
                  </button>
                )}
              </div>
            </div>

            {/* Calibration Matrix Table */}
            <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white">
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead>
                    <tr className="border-b border-slate-200 bg-slate-50/90 text-[11px] font-bold text-slate-600">
                      <th className="w-14 px-3 py-3 text-center uppercase whitespace-nowrap">
                        Hạng
                      </th>
                      <th className="min-w-[205px] px-3.5 py-3 uppercase">
                        Ứng viên &amp; Vòng
                      </th>
                      {selectedJob.criteria.map((c) => {
                        const cleanTitle = c.name.replace(/\s*\(Điểm liệt\)\s*/gi, '').trim();
                        return (
                          <th
                            key={c.id}
                            className="min-w-[148px] max-w-[200px] px-3 py-3 text-center align-top"
                            title={c.name}
                          >
                            <div className="flex flex-col items-center gap-1">
                              <span className="line-clamp-2 text-[11px] font-bold leading-snug text-slate-800">
                                {cleanTitle}
                              </span>
                              <div className="flex flex-wrap items-center justify-center gap-1">
                                <span className="rounded-md bg-slate-200/70 px-1.5 py-0.5 font-mono text-[10px] font-bold text-slate-700">
                                  {c.weightPercent}%
                                </span>
                                {c.isKnockout && (
                                  <span className="rounded-md bg-rose-50 px-1.5 py-0.5 text-[10px] font-bold text-rose-700 ring-1 ring-rose-200/70">
                                    Điểm liệt
                                  </span>
                                )}
                              </div>
                            </div>
                          </th>
                        );
                      })}
                      <th className="w-28 px-3 py-3 text-center whitespace-nowrap">
                        <span className="block text-[11px] font-bold uppercase text-slate-600">
                          Tổng điểm
                        </span>
                        <span className="block text-[10px] font-medium text-slate-400">
                          Đạt ≥ {selectedJob.passScoreThreshold.toFixed(1)}
                        </span>
                      </th>
                      <th className="min-w-[215px] px-3.5 py-3 text-right uppercase whitespace-nowrap">
                        Trạng thái &amp; Thao tác
                      </th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {paginatedCalibrationCandidates.length === 0 ? (
                      <tr>
                        <td
                          colSpan={4 + selectedJob.criteria.length}
                          className="px-6 py-12 text-center"
                        >
                          <div className="mx-auto max-w-sm space-y-2">
                            <p className="text-sm font-bold text-slate-700">
                              Không có ứng viên phù hợp với bộ lọc hiện tại
                            </p>
                            <p className="text-xs text-slate-500">
                              Hãy thử đổi từ khóa tìm kiếm hoặc đặt lại trạng thái đồng thuận.
                            </p>
                            {(calibSearch || calibStatusFilter !== 'ALL') && (
                              <button
                                type="button"
                                onClick={() => {
                                  setCalibSearch('');
                                  setCalibStatusFilter('ALL');
                                  setCalibPage(1);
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
                      paginatedCalibrationCandidates.map(({ cand, metrics }, idx) => {
                        const rank = (calibPage - 1) * calibPageSize + idx + 1;
                        const initials = cand.fullName
                          .trim()
                          .split(/\s+/)
                          .slice(-2)
                          .map((part) => part[0]?.toUpperCase() ?? '')
                          .join('');
                        const avatarTone =
                          !metrics.allSubmitted
                            ? 'border-slate-200 bg-slate-100 text-slate-600'
                            : metrics.isDisqualified
                              ? 'border-rose-200 bg-rose-100 text-rose-700'
                              : metrics.hasVarianceAlert && !cand.calibrated
                                ? 'border-amber-200 bg-amber-100 text-amber-800'
                                : 'border-emerald-200 bg-emerald-100 text-emerald-800';
                        const stageBadgeTone =
                          cand.stageCode === 'HIRED'
                            ? 'bg-emerald-50 text-emerald-700 ring-1 ring-emerald-200/80'
                            : cand.stageCode === 'OFFER'
                              ? 'bg-teal-50 text-teal-700 ring-1 ring-teal-200/80'
                              : cand.stageCode === 'INTERVIEW'
                                ? 'bg-indigo-50 text-indigo-700 ring-1 ring-indigo-200/80'
                                : cand.stageCode === 'REJECTED'
                                  ? 'bg-rose-50 text-rose-700 ring-1 ring-rose-200/80'
                                  : 'bg-slate-100 text-slate-600 ring-1 ring-slate-200/80';

                        return (
                          <tr key={cand.id} className="transition-colors hover:bg-slate-50/70">
                            {/* Col 1: Rank */}
                            <td className="px-3 py-3.5 text-center whitespace-nowrap">
                              {metrics.overallScore === null ? (
                                <span
                                  className="inline-flex h-7 w-7 items-center justify-center rounded-xl bg-slate-100 font-mono text-xs font-bold text-slate-400"
                                  title="Chưa đủ phiếu chấm để xếp hạng"
                                >
                                  —
                                </span>
                              ) : (
                                <span
                                  className={cn(
                                    'inline-flex h-7 min-w-7 items-center justify-center rounded-xl px-2 font-mono text-xs font-extrabold',
                                    rank === 1
                                      ? 'bg-amber-100 text-amber-900 ring-1 ring-amber-300'
                                      : rank === 2
                                        ? 'bg-slate-200/80 text-slate-800 ring-1 ring-slate-300'
                                        : rank === 3
                                          ? 'bg-orange-100 text-orange-800 ring-1 ring-orange-200'
                                          : 'bg-slate-100 text-slate-600',
                                  )}
                                >
                                  #{rank}
                                </span>
                              )}
                            </td>

                            {/* Col 2: Candidate & Stage */}
                            <td className="px-3.5 py-3.5 min-w-[205px]">
                              <div className="flex items-center gap-2.5">
                                <div
                                  className={cn(
                                    'flex h-8 w-8 shrink-0 items-center justify-center rounded-xl border text-[11px] font-extrabold',
                                    avatarTone,
                                  )}
                                >
                                  {initials}
                                </div>
                                <div className="min-w-0">
                                  <button
                                    type="button"
                                    onClick={() => onOpenCandidate360(cand.id)}
                                    className="cursor-pointer whitespace-nowrap text-left font-bold text-slate-900 transition-colors hover:text-emerald-700 hover:underline"
                                  >
                                    {cand.fullName}
                                  </button>
                                  <div className="mt-0.5 flex items-center gap-1.5">
                                    <span
                                      className={cn(
                                        'inline-flex items-center rounded-md px-1.5 py-0.5 font-mono text-[10px] font-bold',
                                        stageBadgeTone,
                                      )}
                                    >
                                      {cand.stageCode}
                                    </span>
                                    {cand.calibrated && (
                                      <span
                                        className="inline-flex items-center gap-0.5 rounded-md bg-emerald-50 px-1.5 py-0.5 text-[10px] font-semibold text-emerald-700"
                                        title={cand.calibrationNote ?? undefined}
                                      >
                                        <Check className="h-2.5 w-2.5" />
                                        Biên bản
                                      </span>
                                    )}
                                  </div>
                                </div>
                              </div>
                            </td>

                            {/* Col 3..N: Criteria Scores */}
                            {selectedJob.criteria.map((c) => {
                              const pc = metrics.perCriterion.find((p) => p.criterionId === c.id);
                              if (!metrics.allSubmitted || !pc) {
                                return (
                                  <td key={c.id} className="px-3 py-3.5 text-center whitespace-nowrap">
                                    <span className="inline-flex items-center gap-1 rounded-lg bg-slate-100/90 px-2.5 py-1 text-[11px] font-medium text-slate-500">
                                      <Lock className="h-3 w-3 text-amber-500" />
                                      {metrics.submittedCount}/{metrics.panelSize} phiếu
                                    </span>
                                  </td>
                                );
                              }
                              return (
                                <td
                                  key={c.id}
                                  className={cn(
                                    'px-3 py-3.5 text-center whitespace-nowrap',
                                    pc.knockoutFail
                                      ? 'bg-rose-50/70'
                                      : pc.varianceFlag
                                        ? 'bg-amber-50/70'
                                        : '',
                                  )}
                                >
                                  <div className="inline-flex items-center justify-center gap-1.5">
                                    <span
                                      className={cn(
                                        'font-mono text-sm font-black tabular-nums',
                                        pc.knockoutFail
                                          ? 'text-rose-700'
                                          : pc.varianceFlag
                                            ? 'text-amber-900'
                                            : 'text-slate-900',
                                      )}
                                    >
                                      {pc.mean.toFixed(2)}
                                    </span>
                                    <span
                                      className={cn(
                                        'rounded-md px-1.5 py-0.5 font-mono text-[10px] font-bold',
                                        pc.knockoutFail
                                          ? 'bg-rose-100 text-rose-700'
                                          : pc.varianceFlag
                                            ? 'bg-amber-200/80 text-amber-950'
                                            : 'bg-slate-100 text-slate-500',
                                      )}
                                    >
                                      Δ {pc.delta.toFixed(1)}
                                    </span>
                                  </div>
                                </td>
                              );
                            })}

                            {/* Col N+1: Overall Score */}
                            <td className="px-3 py-3.5 text-center whitespace-nowrap">
                              {metrics.overallScore !== null ? (
                                <span
                                  className={cn(
                                    'inline-flex items-center justify-center rounded-xl px-2.5 py-1 font-mono text-sm font-black tabular-nums',
                                    metrics.isDisqualified
                                      ? 'bg-rose-50 text-rose-700 ring-1 ring-rose-200/80'
                                      : metrics.overallScore >= selectedJob.passScoreThreshold
                                        ? 'bg-emerald-50 text-emerald-800 ring-1 ring-emerald-200/80'
                                        : 'bg-amber-50 text-amber-800 ring-1 ring-amber-200/80',
                                  )}
                                >
                                  {metrics.overallScore.toFixed(2)}
                                </span>
                              ) : (
                                <span className="font-mono text-sm font-bold text-slate-300">—</span>
                              )}
                            </td>

                            {/* Col N+2: Status Badge & Actions */}
                            <td className="px-3.5 py-3.5 text-right whitespace-nowrap">
                              <div className="inline-flex items-center justify-end gap-2 whitespace-nowrap">
                                {!metrics.allSubmitted ? (
                                  <span className="inline-flex items-center gap-1 rounded-full bg-slate-100 px-2.5 py-1 text-[11px] font-bold text-slate-600 ring-1 ring-slate-200/80 whitespace-nowrap">
                                    Chờ hội đồng
                                  </span>
                                ) : metrics.isDisqualified ? (
                                  <span className="inline-flex items-center rounded-full bg-rose-50 px-2.5 py-1 text-[11px] font-bold text-rose-700 ring-1 ring-rose-200 whitespace-nowrap">
                                    Điểm liệt
                                  </span>
                                ) : metrics.hasVarianceAlert ? (
                                  <span
                                    className={cn(
                                      'inline-flex items-center rounded-full px-2.5 py-1 text-[11px] font-bold whitespace-nowrap',
                                      cand.calibrated
                                        ? 'bg-emerald-50 text-emerald-700 ring-1 ring-emerald-200'
                                        : 'bg-amber-50 text-amber-800 ring-1 ring-amber-200',
                                    )}
                                    title={cand.calibrationNote || 'Cần họp hiệu chuẩn biên bản'}
                                  >
                                    {cand.calibrated ? 'Đã hiệu chuẩn' : 'Lệch điểm'}
                                  </span>
                                ) : (
                                  <span className="inline-flex items-center rounded-full bg-emerald-50 px-2.5 py-1 text-[11px] font-bold text-emerald-700 ring-1 ring-emerald-200 whitespace-nowrap">
                                    Đồng thuận
                                  </span>
                                )}
                                <RowSettingsMenu
                                  compact
                                  accent="emerald"
                                  label="Cài đặt"
                                  ariaLabel={`Thao tác hiệu chuẩn ${cand.fullName}`}
                                  items={[
                                    {
                                      key: '360',
                                      label: 'Xem Hồ sơ 360°',
                                      description: 'Kiểm tra chi tiết phiếu chấm hội đồng',
                                      icon: Eye,
                                      tone: 'indigo',
                                      onClick: () => onOpenCandidate360(cand.id),
                                    },
                                    ...(!metrics.isDisqualified && metrics.hasVarianceAlert
                                      ? ([
                                        {
                                          key: 'calibrate',
                                          label: cand.calibrated
                                            ? 'Xem / Sửa Biên bản Hiệu chuẩn'
                                            : 'Ký Biên bản Hiệu chuẩn',
                                          description: 'Thống nhất kết quả hội đồng phỏng vấn',
                                          icon: Scale,
                                          tone: 'amber',
                                          dividerBefore: true,
                                          onClick: () => {
                                            setCalibratingCandidate(cand);
                                            setCalibrationNoteInput(cand.calibrationNote || '');
                                          },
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

            {filteredCalibrationCandidates.length > 0 && (
              <TablePagination
                currentPage={calibPage}
                pageSize={calibPageSize}
                totalItems={filteredCalibrationCandidates.length}
                onPageChange={setCalibPage}
                onPageSizeChange={(sz) => {
                  setCalibPageSize(sz);
                  setCalibPage(1);
                }}
                itemName="ứng viên xếp hạng"
              />
            )}
          </div>
        </MotionSection>
      )}

      {/* =========================================================================
          SECTION 5: HM-STUDIO (EVALUATION STUDIO WHEN HM IS ON INTERVIEW PANEL)
         ========================================================================= */}
      {activeSection === 'hm-studio' && (
        <MotionSection key="hm-studio" className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-3xl border border-slate-200/90 bg-white px-5 py-3.5 shadow-xs">
            <div className="flex flex-wrap items-center gap-3">
              <span className="text-xs font-extrabold text-slate-700 flex items-center gap-1.5">
                <Briefcase className="h-4 w-4 text-emerald-600" aria-hidden="true" />
                Vị trí Job thuộc bộ phận {hmDepartment}:
              </span>
              <ModernSelect<number>
                value={selectedJob.id}
                onChange={(jid) => {
                  onSelectJobId(jid);
                  const first = store.candidates.find((c) => c.jobId === jid);
                  if (first) onSelectEvalCandidateId(first.id);
                }}
                options={departmentJobs.map((j) => ({
                  value: j.id,
                  label: j.title,
                  badge: j.department,
                  badgeColor: 'bg-emerald-50 text-emerald-700',
                }))}
                icon={Building2}
              />
            </div>

            <button
              type="button"
              onClick={() => handleOpenBaremModal(selectedJob)}
              className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 px-3.5 py-2 text-xs font-extrabold text-white shadow-xs transition-all active:scale-95"
            >
              <Sliders className="h-3.5 w-3.5" aria-hidden="true" />
              Kiểm Tra Barem Trọng Số (∑w=100%)
            </button>
          </div>

          <EvaluationStudioView
            currentUser={currentUser}
            jobTitle={selectedJob.title}
            passThreshold={selectedJob.passScoreThreshold}
            criteria={selectedJob.criteria}
            candidates={store.candidates.filter((c) => c.jobId === selectedJob.id)}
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
          SECTION 6: HM-LOGS (SCOPED DEPARTMENT ACTIVITY LOG ARCHIVE)
         ========================================================================= */}
      {activeSection === 'hm-logs' && (
        <MotionSection key="hm-logs">
          <ActivityLogArchive
            scope="HIRING_MANAGER"
            department={hmDepartment}
            currentUser={currentUser}
            store={store}
            onOpenCandidate360={onOpenCandidate360}
            appendAudit={appendAudit}
          />
        </MotionSection>
      )}

      {/* =========================================================================
          ISOLATED MODAL 1: THẨM ĐỊNH & PHÊ DUYỆT ĐỀ NGHỊ NHẬN VIỆC (approveModalCand)
         ========================================================================= */}
      <AnimatedSpringDialog
        open={Boolean(approveModalCand)}
        onOpenChange={(open) => !open && setApproveModalCand(null)}
        title={`Phê Duyệt Đề Nghị Nhận Việc — ${approveModalCand?.fullName ?? ''}`}
        subtitle="Chữ ký xác nhận của Trưởng bộ phận trước khi gửi thư mời chính thức"
      >
        {approveModalCand &&
          (() => {
            const cJob = store.jobs.find((j) => j.id === approveModalCand.jobId) ?? selectedJob;
            const m = computeCandidateMetrics(approveModalCand, cJob.criteria);

            return (
              <div className="space-y-4 text-xs">
                <div className="rounded-2xl border border-emerald-200 bg-gradient-to-r from-emerald-50/90 via-teal-50/50 to-white p-4">
                  <div className="flex items-center justify-between">
                    <div>
                      <span className="text-[11px] text-slate-500">Vị trí tuyển dụng:</span>
                      <p className="text-sm font-extrabold text-slate-900">{cJob.title}</p>
                    </div>
                    <div className="text-right">
                      <span className="text-[11px] text-slate-500">Điểm phỏng vấn trung bình:</span>
                      <p className="font-mono text-base font-black text-emerald-700 tabular-nums">
                        S = {m.overallScore?.toFixed(2) ?? '—'} / 5.0 (Chuẩn ≥{' '}
                        {cJob.passScoreThreshold.toFixed(1)})
                      </p>
                    </div>
                  </div>
                </div>

                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <div className="rounded-2xl border border-slate-200 bg-slate-50/70 p-3.5">
                    <span className="text-[11px] text-slate-500 block">
                      Mức lương HR đề xuất (Gross):
                    </span>
                    <span className="font-mono text-base font-black text-emerald-700 tabular-nums">
                      {approveModalCand.offerSalary}
                    </span>
                  </div>
                  <div className="rounded-2xl border border-slate-200 bg-slate-50/70 p-3.5">
                    <span className="text-[11px] text-slate-500 block">
                      Khung ngân sách định biên:
                    </span>
                    <span className="font-mono text-sm font-bold text-slate-800 tabular-nums">
                      {cJob.salaryRange}
                    </span>
                  </div>
                </div>

                <div className="flex justify-end gap-2.5 pt-2 border-t border-slate-100">
                  <button
                    type="button"
                    onClick={() => setApproveModalCand(null)}
                    className="cursor-pointer rounded-2xl border border-slate-200 bg-white px-4 py-2 font-semibold text-slate-600 hover:bg-slate-50"
                  >
                    Đóng
                  </button>
                  <button
                    type="button"
                    onClick={() => handleConfirmApproveOffer(approveModalCand)}
                    className={cn(
                      'inline-flex cursor-pointer items-center gap-1.5 rounded-2xl px-5 py-2 font-extrabold shadow-xs transition-all active:scale-95',
                      approveModalCand.offerApprovedByHm
                        ? 'border border-amber-300 bg-amber-50 text-amber-900 hover:bg-amber-100'
                        : 'bg-emerald-600 hover:bg-emerald-500 text-white',
                    )}
                  >
                    {approveModalCand.offerApprovedByHm ? (
                      'Thu Hồi Phê Duyệt Offer'
                    ) : (
                      <>
                        <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
                        <span>Ký Phê Duyệt Chính Thức (Mở Khóa HIRED)</span>
                      </>
                    )}
                  </button>
                </div>
              </div>
            );
          })()}
      </AnimatedSpringDialog>

      {/* =========================================================================
          ISOLATED MODAL 2: YÊU CẦU ĐIỀU CHỈNH / TỪ CHỐI OFFER (rejectOfferCandidate)
         ========================================================================= */}
      <AnimatedSpringDialog
        open={Boolean(rejectOfferCandidate)}
        onOpenChange={(open) => !open && setRejectOfferCandidate(null)}
        title={`Yêu Cầu Điều Chỉnh Đề Nghị Nhận Việc — ${rejectOfferCandidate?.fullName ?? ''}`}
        subtitle="Phản hồi cho bộ phận HR để đàm phán lại khung lương hoặc phúc lợi"
      >
        {rejectOfferCandidate && (
          <div className="space-y-4 text-xs">
            <div>
              <label className="block font-bold text-slate-700">
                Lý do yêu cầu điều chỉnh / từ chối Offer <span className="text-red-500">*</span>
              </label>
              <textarea
                rows={3}
                value={rejectOfferReason}
                onChange={(e) => setRejectOfferReason(e.target.value)}
                placeholder="VD: Mức lương đề xuất vượt khung ngân sách Q4 của phòng, đề nghị HR đàm phán lại ở mức 42.000.000 VNĐ..."
                className="mt-1.5 w-full rounded-2xl border border-slate-200 p-3 text-xs transition-all focus:border-emerald-500 focus:outline-none focus:ring-2 focus:ring-emerald-500/20"
              />
            </div>

            <div className="flex justify-end gap-2.5 pt-2 border-t border-slate-100">
              <button
                type="button"
                onClick={() => setRejectOfferCandidate(null)}
                className="cursor-pointer rounded-2xl border border-slate-200 bg-white px-4 py-2 font-semibold text-slate-600 hover:bg-slate-50"
              >
                Hủy
              </button>
              <button
                type="button"
                onClick={handleConfirmRejectOffer}
                className="cursor-pointer rounded-2xl border border-red-300 bg-red-600 hover:bg-red-700 px-5 py-2 font-extrabold text-white shadow-xs"
              >
                Gửi Yêu Cầu Điều Chỉnh
              </button>
            </div>
          </div>
        )}
      </AnimatedSpringDialog>

      {/* =========================================================================
          ISOLATED MODAL 3: TẠO YÊU CẦU ĐỊNH BIÊN MỚI (isCreateReqOpen)
         ========================================================================= */}
      <AnimatedSpringDialog
        open={isCreateReqOpen}
        onOpenChange={setIsCreateReqOpen}
        title={`Tạo Yêu Cầu Định Biên Nhân Sự Mới — Phòng ${hmDepartment}`}
        subtitle="Khởi tạo phiếu đề xuất tuyển dụng gửi bộ phận Nhân sự phê duyệt và mở vị trí tuyển dụng"
      >
        <form onSubmit={handleSubmitRequisition} className="space-y-4 text-xs">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <div className="sm:col-span-2">
              <label className="block font-bold text-slate-700">
                Chức danh vị trí cần tuyển <span className="text-red-500">*</span>
              </label>
              <input
                type="text"
                required
                value={newReqTitle}
                onChange={(e) => setNewReqTitle(e.target.value)}
                placeholder="VD: Senior Backend Engineer (NestJS / Microservices)..."
                className="mt-1 w-full rounded-2xl border border-slate-200 px-3.5 py-2 transition-all focus:border-emerald-500 focus:outline-none focus:ring-2 focus:ring-emerald-500/20"
              />
            </div>
            <div>
              <label className="block font-bold text-slate-700">
                Chỉ tiêu (Headcount) <span className="text-red-500">*</span>
              </label>
              <input
                type="number"
                min={1}
                max={20}
                required
                value={newReqHeadcount}
                onChange={(e) => setNewReqHeadcount(Number(e.target.value))}
                className="mt-1 w-full rounded-2xl border border-slate-200 px-3.5 py-2 font-mono font-bold tabular-nums transition-all focus:border-emerald-500 focus:outline-none focus:ring-2 focus:ring-emerald-500/20"
              />
            </div>
          </div>

          <div>
            <label className="block font-bold text-slate-700">Khung ngân sách lương dự kiến</label>
            <input
              type="text"
              value={newReqSalary}
              onChange={(e) => setNewReqSalary(e.target.value)}
              className="mt-1 w-full rounded-2xl border border-slate-200 px-3.5 py-2 font-mono transition-all focus:border-emerald-500 focus:outline-none focus:ring-2 focus:ring-emerald-500/20"
            />
          </div>

          <div>
            <label className="block font-bold text-slate-700">
              Lý do tuyển dụng / Mục tiêu dự án
            </label>
            <textarea
              rows={2}
              value={newReqJustification}
              onChange={(e) => setNewReqJustification(e.target.value)}
              placeholder="VD: Bổ sung nhân sự cốt lõi cho dự án chuyển đổi số Quý tới..."
              className="mt-1 w-full rounded-2xl border border-slate-200 p-3 transition-all focus:border-emerald-500 focus:outline-none focus:ring-2 focus:ring-emerald-500/20"
            />
          </div>

          <div className="flex justify-end gap-2.5 pt-2 border-t border-slate-100">
            <button
              type="button"
              onClick={() => setIsCreateReqOpen(false)}
              className="cursor-pointer rounded-2xl border border-slate-200 bg-white px-4 py-2 font-semibold text-slate-600 hover:bg-slate-50"
            >
              Hủy
            </button>
            <button
              type="submit"
              className="cursor-pointer rounded-2xl bg-emerald-600 hover:bg-emerald-500 px-5 py-2 font-extrabold text-white shadow-xs transition-all active:scale-95"
            >
              Gửi Phiếu Định Biên Cho HR
            </button>
          </div>
        </form>
      </AnimatedSpringDialog>

      {/* =========================================================================
          ISOLATED MODAL 4: THIẾT KẾ BAREM TIÊU CHÍ & TRỌNG SỐ ∑w = 100% (editingBaremJob)
         ========================================================================= */}
      <AnimatedSpringDialog
        open={Boolean(editingBaremJob)}
        onOpenChange={(open) => !open && setEditingBaremJob(null)}
        title={`Thiết Kế Barem Trọng Số (∑w = 100%) — ${editingBaremJob?.title ?? ''}`}
        subtitle="Tổng trọng số các tiêu chí phải bằng đúng 100% và tự động khóa bảo vệ khi đã có ứng viên nộp hồ sơ"
      >
        {editingBaremJob &&
          (() => {
            const sumWeights = draftCriteria.reduce(
              (acc, c) => acc + Number(c.weightPercent || 0),
              0,
            );
            const appCount = store.candidates.filter((c) => c.jobId === editingBaremJob.id).length;

            return (
              <div className="space-y-4 text-xs">
                <div
                  className={cn(
                    'flex items-center justify-between rounded-2xl border p-3.5',
                    sumWeights === 100
                      ? 'border-emerald-200 bg-emerald-50/80 text-emerald-950'
                      : 'border-red-300 bg-red-50/80 text-red-900',
                  )}
                >
                  <div>
                    <span className="font-bold block tabular-nums">
                      Tổng trọng số hiện tại: {sumWeights}% / 100%
                    </span>
                    <span className="inline-flex items-center gap-1.5 text-[11px]">
                      {appCount > 0 ? (
                        <>
                          <Lock className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                          <span>Vị trí đã có {appCount} ứng viên (Barem đã được khóa để đảm bảo công bằng)</span>
                        </>
                      ) : (
                        <>
                          <Unlock className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                          <span>Cho phép điều chỉnh tiêu chí trước khi nhận hồ sơ</span>
                        </>
                      )}
                    </span>
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="text-[11px] font-bold">Ngưỡng đạt:</span>
                    <input
                      type="number"
                      step={0.1}
                      min={1.0}
                      max={5.0}
                      value={draftThreshold}
                      onChange={(e) => setDraftThreshold(Number(e.target.value))}
                      className="w-16 rounded-xl border border-slate-200 bg-white px-2 py-1 text-center font-mono font-bold tabular-nums transition-all focus:border-emerald-500 focus:outline-none focus:ring-2 focus:ring-emerald-500/20"
                    />
                  </div>
                </div>

                <div className="space-y-2 max-h-[300px] overflow-y-auto pr-1">
                  {draftCriteria.map((crit, index) => (
                    <div
                      key={crit.id}
                      className="flex items-center gap-2 rounded-2xl border border-slate-200 bg-white p-2.5"
                    >
                      <input
                        type="text"
                        value={crit.name}
                        onChange={(e) =>
                          setDraftCriteria((prev) =>
                            prev.map((item, i) =>
                              i === index ? { ...item, name: e.target.value } : item,
                            ),
                          )
                        }
                        className="flex-1 rounded-xl border border-slate-200 px-3 py-1.5 text-xs font-bold transition-all focus:border-emerald-500 focus:outline-none focus:ring-2 focus:ring-emerald-500/20"
                      />
                      <div className="flex items-center gap-1">
                        <input
                          type="number"
                          min={1}
                          max={100}
                          value={crit.weightPercent}
                          onChange={(e) =>
                            setDraftCriteria((prev) =>
                              prev.map((item, i) =>
                                i === index
                                  ? { ...item, weightPercent: Number(e.target.value) }
                                  : item,
                              ),
                            )
                          }
                          className="w-16 rounded-xl border border-slate-200 px-2 py-1.5 text-center font-mono font-bold tabular-nums transition-all focus:border-emerald-500 focus:outline-none focus:ring-2 focus:ring-emerald-500/20"
                        />
                        <span className="font-mono font-bold text-slate-500">%</span>
                      </div>
                      <label className="flex cursor-pointer items-center gap-1 rounded-xl bg-red-50 px-2.5 py-1.5 text-[10px] font-bold text-red-700">
                        <input
                          type="checkbox"
                          checked={crit.isKnockout}
                          onChange={(e) =>
                            setDraftCriteria((prev) =>
                              prev.map((item, i) =>
                                i === index ? { ...item, isKnockout: e.target.checked } : item,
                              ),
                            )
                          }
                        />
                        Điểm liệt
                      </label>
                    </div>
                  ))}
                </div>

                <div className="flex justify-end gap-2.5 pt-2 border-t border-slate-100">
                  <button
                    type="button"
                    onClick={() => setEditingBaremJob(null)}
                    className="cursor-pointer rounded-2xl border border-slate-200 bg-white px-4 py-2 font-semibold text-slate-600 hover:bg-slate-50"
                  >
                    Đóng
                  </button>
                  <button
                    type="button"
                    onClick={handleSaveBaremModal}
                    className="cursor-pointer rounded-2xl bg-emerald-600 hover:bg-emerald-500 px-5 py-2 font-extrabold text-white shadow-xs transition-all active:scale-95"
                  >
                    Lưu Barem Trọng Số (∑w=100%)
                  </button>
                </div>
              </div>
            );
          })()}
      </AnimatedSpringDialog>

      {/* =========================================================================
          ISOLATED MODAL 5: KÝ BIÊN BẢN CALIBRATION (calibratingCandidate)
         ========================================================================= */}
      <AnimatedSpringDialog
        open={Boolean(calibratingCandidate)}
        onOpenChange={(open) => !open && setCalibratingCandidate(null)}
        title={`Biên Bản Họp Hiệu Chuẩn Điểm Hội Đồng — ${calibratingCandidate?.fullName ?? ''}`}
        subtitle="Giải trình độ lệch điểm Δᵢ ≥ 2.0 giữa các giám khảo để tiếp tục quy trình sang vòng Đề nghị (Offer)"
      >
        {calibratingCandidate && (
          <div className="space-y-4 text-xs">
            <div className="rounded-2xl border border-amber-200 bg-amber-50/70 p-3.5 text-amber-950">
              <p className="font-bold">
                Ứng viên có độ lệch điểm giữa các giám khảo Δᵢ = max − min ≥ 2.0:
              </p>
              <p className="mt-1 text-[11px] leading-relaxed">
                Vui lòng ghi rõ kết luận thống nhất của cuộc họp hội đồng (tối thiểu 10 ký tự) để
                hệ thống ghi vết kiểm toán và mở khóa chuyển sang vòng <code>OFFER</code>.
              </p>
            </div>

            <div>
              <label className="block font-bold text-slate-700">
                Nội dung kết luận cuộc họp hiệu chuẩn <span className="text-red-500">*</span>
              </label>
              <textarea
                rows={4}
                value={calibrationNoteInput}
                onChange={(e) => setCalibrationNoteInput(e.target.value)}
                placeholder="VD: Hội đồng đã họp rà soát lại tiêu chí System Design, thống nhất ứng viên đáp ứng tốt kiến trúc phân tán và đồng thuận đề xuất tuyển dụng..."
                className="mt-1.5 w-full rounded-2xl border border-slate-200 p-3 text-xs transition-all focus:border-emerald-500 focus:outline-none focus:ring-2 focus:ring-emerald-500/20"
              />
              <span className="mt-1 block font-mono text-[10px] text-slate-400 tabular-nums">
                Độ dài hiện tại: {calibrationNoteInput.trim().length} / 10 ký tự tối thiểu
              </span>
            </div>

            <div className="flex justify-end gap-2.5 pt-2 border-t border-slate-100">
              <button
                type="button"
                onClick={() => setCalibratingCandidate(null)}
                className="cursor-pointer rounded-2xl border border-slate-200 bg-white px-4 py-2 font-semibold text-slate-600 hover:bg-slate-50"
              >
                Hủy
              </button>
              <button
                type="button"
                onClick={handleSaveCalibrationNote}
                className="inline-flex cursor-pointer items-center gap-1.5 rounded-2xl bg-emerald-600 hover:bg-emerald-500 px-5 py-2 font-extrabold text-white shadow-xs transition-all active:scale-95"
              >
                <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
                <span>Ký &amp; Lưu Biên Bản Hiệu Chuẩn</span>
              </button>
            </div>
          </div>
        )}
      </AnimatedSpringDialog>
    </div>
  );
};
