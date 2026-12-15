import { UserRole } from '@/components/animate-ui/animated-sidebar';
import { atsApi } from '@/lib/api';
import {
  AccountUser,
  ApplicationLogItem,
  AtsPersistentState,
  CandidateCardData,
  CriterionDef,
  DEFAULT_STAGES_TEMPLATE,
  DepartmentItem,
  InterviewEvalSheet,
  JobItem,
  RecommendationType,
  RequisitionItem,
  StageCode,
  StageDef,
} from '@/lib/store';

export interface PublicTrackPayload {
  trackingToken: string;
  candidateName: string;
  jobTitle: string;
  departmentName: string;
  appliedAt: string;
  publicStatus: string;
  stepIndex: number;
  isRejected: boolean;
  isHired: boolean;
  description: string;
  interview: {
    scheduledAt: string;
    durationMinutes: number;
    meetingLink: string | null;
    location: string | null;
  } | null;
}

export function toBackendRecommendation(
  rec: RecommendationType,
): 'STRONG_HIRE' | 'HIRE' | 'NO_HIRE' {
  if (rec === 'STRONG_HIRE') return 'STRONG_HIRE';
  if (rec === 'HIRE') return 'HIRE';
  return 'NO_HIRE';
}

export function formatScheduleIso(input: string): string {
  const trimmed = input.trim();
  if (!trimmed) return new Date(Date.now() + 86_400_000).toISOString();
  const normalized = trimmed.includes('T') ? trimmed : trimmed.replace(' ', 'T');
  const parsed = new Date(normalized);
  if (Number.isNaN(parsed.getTime())) {
    return new Date(Date.now() + 86_400_000).toISOString();
  }
  return parsed.toISOString();
}

function formatIsoToDisplay(iso?: string | Date | null): string {
  if (!iso) return '';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return String(iso);
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

function calcDaysAgo(iso?: string | Date | null): number {
  if (!iso) return 0;
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return 0;
  return Math.max(0, Math.floor((Date.now() - d.getTime()) / 86_400_000));
}

function buildStageList(
  backendStages: Array<{ id: number; stageCode: StageCode; stageName: string; stageOrder: number }>,
): StageDef[] {
  const stageMap = new Map(backendStages.map((s) => [s.stageCode, s]));
  return DEFAULT_STAGES_TEMPLATE.map((tpl) => {
    const matched = stageMap.get(tpl.code);
    return {
      id: matched?.id ?? tpl.id,
      code: tpl.code,
      name: matched?.stageName ?? tpl.name,
      order: matched?.stageOrder ?? tpl.order,
      enabled: Boolean(matched) || tpl.mandatory,
      mandatory: tpl.mandatory,
    };
  }).sort((a, b) => a.order - b.order);
}

/**
 * Tải & đồng bộ dữ liệu thực từ PostgreSQL qua Backend NestJS (`/api/*`) sang `AtsPersistentState`.
 * Tự động điều chỉnh phạm vi endpoint theo RBAC của người dùng đang đăng nhập.
 */
export async function fetchBackendStoreSnapshot(
  role: UserRole,
  viewer: AccountUser,
  existingStore: AtsPersistentState,
): Promise<AtsPersistentState> {
  const canReadAdminLists = role === 'ADMIN' || role === 'HR' || role === 'HIRING_MANAGER';

  const [rawDepartments, rawUsers, rawRequisitions, rawJobs, rawPublicJobs] = await Promise.all([
    atsApi.listDepartments().catch(() => null),
    canReadAdminLists ? atsApi.listUsers().catch(() => null) : Promise.resolve(null),
    canReadAdminLists ? atsApi.listRequisitions().catch(() => null) : Promise.resolve(null),
    role !== 'CANDIDATE' ? atsApi.listJobs().catch(() => null) : Promise.resolve(null),
    atsApi.listPublicJobs().catch(() => null),
  ]);

  const departments: DepartmentItem[] = Array.isArray(rawDepartments)
    ? rawDepartments.map((d: any) => ({
        id: Number(d.id),
        name: String(d.name),
        managerName: d.manager?.fullName || 'Chưa bổ nhiệm',
        memberCount: Number(d._count?.members ?? 0),
        openRequisitions: Number(d._count?.requisitions ?? 0),
      }))
    : existingStore.departments;

  const existingUsersByEmail = new Map(
    existingStore.users.map((u) => [u.email.toLowerCase(), u]),
  );

  const users: AccountUser[] = Array.isArray(rawUsers)
    ? rawUsers.map((u: any) => {
        const old = existingUsersByEmail.get(String(u.email).toLowerCase());
        return {
          id: Number(u.id),
          fullName: String(u.fullName),
          email: String(u.email),
          phone: old?.phone || '0900000000',
          password: old?.password || 'Password@123',
          role: u.role as UserRole,
          department:
            u.department?.name ||
            (u.role === 'CANDIDATE' ? 'Ứng viên bên ngoài' : old?.department || 'General'),
          status: (u.status as 'ACTIVE' | 'INACTIVE') || 'ACTIVE',
        };
      })
    : existingStore.users.some((u) => u.email.toLowerCase() === viewer.email.toLowerCase())
      ? existingStore.users
      : [...existingStore.users, viewer];

  const userEmailById = new Map(users.map((u) => [u.id, u.email]));

  const jobsSource: any[] = Array.isArray(rawJobs)
    ? rawJobs
    : Array.isArray(rawPublicJobs)
      ? rawPublicJobs
      : [];

  const jobs: JobItem[] =
    jobsSource.length > 0
      ? jobsSource.map((j: any) => {
          const criteria: CriterionDef[] = Array.isArray(j.criteria)
            ? j.criteria.map((c: any) => ({
                id: Number(c.id),
                name: String(c.criteriaName),
                weightPercent: Number(c.weightPercent),
                isKnockout: Boolean(c.isKnockout),
              }))
            : [];
          const stages: StageDef[] = Array.isArray(j.stages)
            ? buildStageList(j.stages)
            : DEFAULT_STAGES_TEMPLATE.map((s) => ({ ...s }));

          return {
            id: Number(j.id),
            requisitionId: Number(j.requisitionId ?? j.requisition?.id ?? 0),
            title: String(j.title),
            department: String(j.departmentName || j.requisition?.department?.name || 'Engineering'),
            description: String(j.description || ''),
            requirements: String(j.requirements || ''),
            salaryRange: String(j.salaryRange || 'Thỏa thuận'),
            status: (j.status as JobItem['status']) || 'PUBLISHED',
            headcount: Number(j.headcount ?? j.requisition?.headcount ?? 1),
            filledCount: Number(j.filledCount ?? j.requisition?.filledCount ?? 0),
            passScoreThreshold: Number(j.passScoreThreshold ?? 3.5),
            stages,
            criteria,
            createdAt: j.createdAt ? String(j.createdAt).slice(0, 10) : new Date().toISOString().slice(0, 10),
          };
        })
      : existingStore.jobs;

  const jobSalaryByReqId = new Map(jobs.map((j) => [j.requisitionId, j.salaryRange]));

  const requisitions: RequisitionItem[] = Array.isArray(rawRequisitions)
    ? rawRequisitions.map((r: any) => ({
        id: Number(r.id),
        title: String(r.title),
        department: String(r.department?.name || 'Engineering'),
        requestedBy: String(r.requester?.fullName || 'Hiring Manager'),
        headcount: Number(r.headcount ?? 1),
        filledCount: Number(r.filledCount ?? 0),
        salaryRange: jobSalaryByReqId.get(Number(r.id)) || 'Thỏa thuận',
        status: r.status as RequisitionItem['status'],
        hasJobId: r.job?.id ? Number(r.job.id) : null,
        createdAt: r.createdAt ? String(r.createdAt).slice(0, 10) : new Date().toISOString().slice(0, 10),
      }))
    : existingStore.requisitions;

  // Hydrate Kanban applications + logs + evaluations (tuân thủ RBAC & Blind Evaluation Lock trên server)
  let candidates: CandidateCardData[] = existingStore.candidates;
  if (role !== 'CANDIDATE' && jobs.length > 0) {
    const existingCandById = new Map(existingStore.candidates.map((c) => [c.id, c]));
    const kanbanResults = await Promise.all(
      jobs.map((j) => atsApi.getKanban(j.id).catch(() => null)),
    );

    const cardItems: Array<{ job: JobItem; card: any }> = [];
    kanbanResults.forEach((kb, idx) => {
      const job = jobs[idx];
      if (!kb || !Array.isArray(kb.columns)) return;
      for (const col of kb.columns) {
        if (!Array.isArray(col.cards)) continue;
        for (const card of col.cards) {
          cardItems.push({ job, card });
        }
      }
    });

    const hydratedCards = await Promise.all(
      cardItems.map(async ({ job, card }) => {
        const appId = Number(card.id);
        const [detail, evalResp] = await Promise.all([
          atsApi.getApplicationDetail(appId).catch(() => null),
          atsApi.getEvaluations(appId).catch(() => null),
        ]);

        const prev = existingCandById.get(appId);
        const defaultScores = Object.fromEntries(
          job.criteria.map((c) => [c.id, 3.0]),
        ) as Record<number, number>;

        const participants: any[] =
          evalResp?.participants ?? card.activeInterview?.participants ?? [];
        const visibleEvals: any[] = evalResp?.visibleEvaluations ?? [];
        const evalByInterviewer = new Map(visibleEvals.map((e) => [Number(e.interviewerId), e]));

        const sheets: InterviewEvalSheet[] = participants.map((p) => {
          const intId = Number(p.interviewerId);
          const ev = evalByInterviewer.get(intId);
          const scoresMap: Record<number, number> = { ...defaultScores };
          const commentsMap: Record<number, string> = {};
          if (ev && Array.isArray(ev.scores)) {
            for (const sc of ev.scores) {
              scoresMap[Number(sc.criteriaId)] = Number(sc.score);
              if (sc.comment) commentsMap[Number(sc.criteriaId)] = String(sc.comment);
            }
          }
          // Giữ bản nháp điểm chưa nộp của chính giám khảo hiện tại nếu vừa sửa trên UI
          const localSheet = prev?.sheets.find((s) => s.interviewerId === intId);
          const hasSubmitted = Boolean(p.hasSubmitted);

          return {
            interviewerId: intId,
            interviewerName: String(p.fullName || localSheet?.interviewerName || `Giám khảo #${intId}`),
            interviewerEmail:
              userEmailById.get(intId) || localSheet?.interviewerEmail || `interviewer${intId}@ats.local`,
            submitted: hasSubmitted,
            submittedAt: p.submittedAt ? formatIsoToDisplay(p.submittedAt) : undefined,
            recommendation:
              (ev?.recommendation as RecommendationType) ||
              localSheet?.recommendation ||
              'HIRE',
            comment:
              ev?.overallComment ??
              (!hasSubmitted && localSheet ? localSheet.comment : ''),
            scores: ev ? scoresMap : !hasSubmitted && localSheet ? localSheet.scores : scoresMap,
            criterionComments: ev
              ? commentsMap
              : !hasSubmitted && localSheet
                ? localSheet.criterionComments
                : commentsMap,
          };
        });

        const logs: ApplicationLogItem[] = Array.isArray(detail?.logs)
          ? [...detail.logs]
              .reverse()
              .map((l: any) => ({
                id: Number(l.id),
                fromStageCode: l.fromStage?.stageCode ?? null,
                toStageCode: (l.toStage?.stageCode as StageCode) || (card.currentStageCode as StageCode),
                actorName: l.actor?.fullName || 'Hệ thống / Ứng viên',
                actorRole: (l.actor?.role as UserRole) || 'SYSTEM',
                note: String(l.note || ''),
                createdAt: formatIsoToDisplay(l.createdAt),
              }))
          : prev?.logs ?? [];

        const resumeUrl = String(card.resumeUrl || '');
        const fileName = resumeUrl.split('/').pop() || 'Ho_so_ung_vien.pdf';
        const iv = card.activeInterview;

        return {
          id: appId,
          jobId: job.id,
          activeInterviewId: iv?.id ? Number(iv.id) : null,
          fullName: String(card.fullName),
          email: String(card.email),
          phone: String(card.phone || '0900000000'),
          experience:
            prev?.experience ||
            `Hồ sơ ứng tuyển vị trí ${job.title}`,
          resumeFileName: fileName,
          resumeDataUrl: resumeUrl.startsWith('/') || resumeUrl.startsWith('http') ? resumeUrl : prev?.resumeDataUrl,
          cvReview: card.cvReview ?? prev?.cvReview,
          stageCode: card.currentStageCode as StageCode,
          trackingToken: String(card.trackingToken),
          appliedAt: formatIsoToDisplay(card.appliedAt),
          appliedDaysAgo: calcDaysAgo(card.appliedAt),
          isReturningCandidate: Boolean(card.isReturningCandidate),
          previousApplicationsNote: card.isReturningCandidate
            ? `Ứng viên đã từng nộp ${card.previousApplicationsCount ?? 1} hồ sơ trước đó`
            : undefined,
          interviewScheduledAt: iv?.scheduledAt ? formatIsoToDisplay(iv.scheduledAt) : null,
          interviewDurationMinutes: Number(iv?.durationMinutes ?? 60),
          meetingLink: iv?.meetingLink ?? null,
          interviewLocation: iv?.location ?? null,
          offerSalary: prev?.offerSalary || job.salaryRange,
          offerApprovedByHm: Boolean(card.isOfferApproved),
          offerApprovedByName: card.offerApprovedByName ?? undefined,
          calibrated: Boolean(card.isCalibrated),
          calibrationNote: card.calibrationNote ?? null,
          calibratedByName: evalResp?.calibration?.calibratedByName ?? undefined,
          calibratedAt: evalResp?.calibration?.calibratedAt
            ? formatIsoToDisplay(evalResp.calibration.calibratedAt)
            : undefined,
          sheets,
          logs,
        } satisfies CandidateCardData;
      }),
    );

    candidates = hydratedCards;
  }

  return {
    ...existingStore,
    departments,
    users,
    requisitions,
    jobs,
    candidates,
  };
}

