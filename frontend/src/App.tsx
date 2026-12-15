import {
  AlertTriangle,
  ArrowRight,
  Building2,
  Calendar,
  CheckCircle2,
  Copy,
  Download,
  Eye,
  FileSpreadsheet,
  GripVertical,
  Inbox,
  KeyRound,
  Lock,
  LogIn,
  LogOut,
  Mail,
  Plus,
  RotateCcw,
  Search,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
  Trash2,
  UserPlus,
  Video,
} from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AnimatedSidebar,
  ROLE_META,
  ROLE_NAV_CONFIG,
  UserRole,
} from '@/components/animate-ui/animated-sidebar';
import { AnimatedTabsList } from '@/components/animate-ui/animated-tabs';
import { ModernSelect } from '@/components/animate-ui/modern-select';
import { UserProfileMenu } from '@/components/animate-ui/user-profile-menu';
import {
  AnimatedSpringDialog,
  GuardAlertDialog,
  GuardViolationState,
} from '@/components/animate-ui/guard-dialog';
import {
  Candidate360Dialog,
  EmailOutboxDialog,
} from '@/components/modals/candidate-360-dialog';
import { AdminPortalView } from '@/components/portals/admin-portal';
import { AnalyticsDashboard } from '@/components/analytics/analytics-dashboard';
import { CandidatePortalView } from '@/components/portals/candidate-portal';
import { EvaluationStudioView } from '@/components/portals/evaluation-studio';
import { HiringManagerPortalView } from '@/components/portals/hiring-manager-portal';
import { HrPortalView } from '@/components/portals/hr-portal';
import { InterviewerPortalView } from '@/components/portals/interviewer-portal';
import { JobSetupView } from '@/components/portals/job-setup-view';
import {
  AccountUser,
  AtsPersistentState,
  CandidateCardData,
  computeCandidateMetrics,
  CriterionDef,
  CvReviewRecord,
  DEFAULT_STAGES_TEMPLATE,
  downloadIcsFile,
  exportRankingToCsv,
  isValidHalfStepScore,
  JobItem,
  loadPersistedState,
  loadSessionUserId,
  normalizeEmailInput,
  normalizePhoneInput,
  RecommendationType,
  RequisitionItem,
  resetPersistedState,
  savePersistedState,
  saveSessionUserId,
  StageCode,
  StageDef,
} from '@/lib/store';
import { atsApi, extractApiError, getAccessToken, setAccessToken } from '@/lib/api';
import {
  fetchBackendStoreSnapshot,
  formatScheduleIso,
  toBackendRecommendation,
} from '@/lib/backend-sync';
import { cn } from '@/lib/utils';

export function App() {
  // Persistent State Store (localStorage) + Backend Health State
  const [store, setStore] = useState<AtsPersistentState>(() => loadPersistedState());
  const storeRef = useRef<AtsPersistentState>(store);
  useEffect(() => {
    storeRef.current = store;
  }, [store]);

  const [currentUserId, setCurrentUserId] = useState<number | null>(() => loadSessionUserId());
  const [backendOnline, setBackendOnline] = useState<boolean | null>(null);

  const currentUser = useMemo(
    () => store.users.find((u) => u.id === currentUserId && u.status === 'ACTIVE') ?? null,
    [store.users, currentUserId],
  );

  const syncFromBackend = useCallback(
    async (roleOverride?: UserRole, viewerOverride?: AccountUser | null) => {
      const token = getAccessToken();
      if (!token) return false;
      const resolvedViewer = viewerOverride ?? currentUser;
      const role = roleOverride ?? resolvedViewer?.role;
      if (!role || !resolvedViewer) return false;

      try {
        const snapshot = await fetchBackendStoreSnapshot(
          role,
          resolvedViewer,
          storeRef.current,
        );
        setStore(snapshot);
        if (snapshot.jobs.length > 0) {
          setSelectedJobId((prevId) =>
            snapshot.jobs.some((j) => j.id === prevId) ? prevId : snapshot.jobs[0].id,
          );
        }
        return true;
      } catch {
        return false;
      }
    },
    [currentUser],
  );

  useEffect(() => {
    let active = true;
    atsApi.checkHealth().then(async (ok) => {
      if (!active) return;
      setBackendOnline(ok);
      if (ok && getAccessToken()) {
        try {
          const me = await atsApi.me();
          if (!active || !me?.id) return;
          const meUser: AccountUser = {
            id: Number(me.id),
            fullName: String(me.fullName),
            email: String(me.email),
            phone: '0900000000',
            password: 'Password@123',
            role: me.role as UserRole,
            department: 'Engineering',
            status: 'ACTIVE',
          };
          setCurrentUserId(meUser.id);
          await syncFromBackend(me.role as UserRole, meUser);
        } catch {
          setAccessToken(null);
        }
      }
    });
    return () => {
      active = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    savePersistedState(store);
  }, [store]);

  useEffect(() => {
    saveSessionUserId(currentUserId);
  }, [currentUserId]);

  const showBackendGuardError = (err: unknown, candidateName?: string) => {
    const parsed = extractApiError(err);
    setViolation({
      open: true,
      code: parsed.code || 'BACKEND_ERROR',
      message: parsed.rawMessage || parsed.description || parsed.title,
      candidateName,
    });
  };

  // Auth Screen State
  const [authTab, setAuthTab] = useState<'login' | 'register'>('login');
  const [loginEmail, setLoginEmail] = useState('hr@ats.local');
  const [loginPassword, setLoginPassword] = useState('Password@123');
  const [authError, setAuthError] = useState<string | null>(null);

  const [regName, setRegName] = useState('');
  const [regEmail, setRegEmail] = useState('');
  const [regPhone, setRegPhone] = useState('');
  const [regPassword, setRegPassword] = useState('');
  const [regRole, setRegRole] = useState<UserRole>('CANDIDATE');
  const [regDepartment, setRegDepartment] = useState('Engineering');

  // Portal Navigation & Selected Job (synchronized with URL ?view=... for F5 & Back/Forward)
  const [activeSection, setActiveSection] = useState<string>(() => {
    const u = store.users.find((item) => item.id === loadSessionUserId());
    if (!u) return 'hr-kanban';
    const validIds = ROLE_NAV_CONFIG[u.role].map((i) => i.id);
    if (typeof window !== 'undefined') {
      const urlView = new URLSearchParams(window.location.search).get('view');
      if (urlView && validIds.includes(urlView)) {
        return urlView;
      }
    }
    return validIds[0];
  });
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [selectedJobId, setSelectedJobId] = useState<number>(1001);

  // Modals & Drawers State
  const [violation, setViolation] = useState<GuardViolationState | null>(null);
  const [candidate360Id, setCandidate360Id] = useState<number | null>(null);
  const [outboxOpen, setOutboxOpen] = useState(false);

  // Interview Scheduling Modal State (Multi-Interviewer Picker S3.13)
  const [scheduleTargetId, setScheduleTargetId] = useState<number | null>(null);
  const [scheduleDateTime, setScheduleDateTime] = useState('2026-11-20 14:00');
  const [scheduleDuration, setScheduleDuration] = useState(60);
  const [scheduleLink, setScheduleLink] = useState('https://meet.google.com/ats-interview-room');
  const [scheduleInterviewerIds, setScheduleInterviewerIds] = useState<number[]>([4, 5]);

  // Calibration & Rejection Reason Modals
  const [calibrationTargetId, setCalibrationTargetId] = useState<number | null>(null);
  const [calibrationInput, setCalibrationInput] = useState('');
  const [rejectTargetId, setRejectTargetId] = useState<number | null>(null);
  const [rejectReasonInput, setRejectReasonInput] = useState('');

  // Evaluation Studio Selected Candidate
  const [selectedEvalCandidateId, setSelectedEvalCandidateId] = useState<number>(103);

  const selectedJob: JobItem = useMemo(
    () => store.jobs.find((j) => j.id === selectedJobId) ?? store.jobs[0],
    [store.jobs, selectedJobId],
  );

  const jobCandidates = useMemo(
    () => store.candidates.filter((c) => c.jobId === selectedJob.id),
    [store.candidates, selectedJob.id],
  );

  const candidate360 = useMemo(
    () => store.candidates.find((c) => c.id === candidate360Id) ?? null,
    [store.candidates, candidate360Id],
  );

  const availableInterviewers = useMemo(
    () =>
      store.users.filter(
        (u) =>
          u.status === 'ACTIVE' &&
          (u.role === 'INTERVIEWER' || u.role === 'HIRING_MANAGER'),
      ),
    [store.users],
  );

  // Đảm bảo activeSection luôn thuộc Role của tài khoản đang đăng nhập (Strict RBAC Boundary)
  // Đồng bộ URL ?view=<section> với Browser History API (F5 giữ nguyên trang, Back/Forward hoạt động)
  useEffect(() => {
    if (typeof window === 'undefined') return;
    const url = new URL(window.location.href);
    if (!currentUser) {
      if (url.searchParams.has('view')) {
        url.searchParams.delete('view');
        window.history.replaceState(null, '', url.toString());
      }
      return;
    }
    const validIds = ROLE_NAV_CONFIG[currentUser.role].map((i) => i.id);
    if (!validIds.includes(activeSection)) {
      setActiveSection(validIds[0]);
      return;
    }
    const currentViewParam = url.searchParams.get('view');
    if (currentViewParam !== activeSection) {
      url.searchParams.set('view', activeSection);
      if (!currentViewParam) {
        window.history.replaceState({ view: activeSection }, '', url.toString());
      } else {
        window.history.pushState({ view: activeSection }, '', url.toString());
      }
    }
  }, [currentUser, activeSection]);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const onPopState = () => {
      if (!currentUser) return;
      const validIds = ROLE_NAV_CONFIG[currentUser.role].map((i) => i.id);
      const urlView = new URLSearchParams(window.location.search).get('view');
      if (urlView && validIds.includes(urlView)) {
        setActiveSection(urlView);
      } else {
        setActiveSection(validIds[0]);
      }
    };
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, [currentUser]);

  const nowFormatted = () => {
    const d = new Date();
    return `${d.toISOString().slice(0, 10)} ${d.toTimeString().slice(0, 5)}`;
  };

  const appendAudit = (action: string, detail: string, actor?: AccountUser | null) => {
    const u = actor ?? currentUser;
    if (!u) return;
    setStore((prev) => ({
      ...prev,
      auditLogs: [
        {
          id: Date.now(),
          time: nowFormatted(),
          actorName: u.fullName,
          actorRole: u.role,
          action,
          detail,
        },
        ...prev.auditLogs,
      ],
    }));
  };

  const handleUpdateSheetScore = (
    candId: number,
    intId: number,
    critId: number,
    score: number,
  ) => {
    setStore((prev) => ({
      ...prev,
      candidates: prev.candidates.map((c) =>
        c.id !== candId
          ? c
          : {
              ...c,
              sheets: c.sheets.map((sh) =>
                sh.interviewerId === intId && !sh.submitted
                  ? { ...sh, scores: { ...sh.scores, [critId]: score } }
                  : sh,
              ),
            },
      ),
    }));
  };

  const handleUpdateSheetCriterionComment = (
    candId: number,
    intId: number,
    critId: number,
    comment: string,
  ) => {
    setStore((prev) => ({
      ...prev,
      candidates: prev.candidates.map((c) =>
        c.id !== candId
          ? c
          : {
              ...c,
              sheets: c.sheets.map((sh) =>
                sh.interviewerId === intId && !sh.submitted
                  ? {
                      ...sh,
                      criterionComments: {
                        ...sh.criterionComments,
                        [critId]: comment,
                      },
                    }
                  : sh,
              ),
            },
      ),
    }));
  };

  const handleUpdateSheetMeta = (
    candId: number,
    intId: number,
    recommendation: RecommendationType,
    overallComment: string,
  ) => {
    setStore((prev) => ({
      ...prev,
      candidates: prev.candidates.map((c) =>
        c.id !== candId
          ? c
          : {
              ...c,
              sheets: c.sheets.map((sh) =>
                sh.interviewerId === intId && !sh.submitted
                  ? { ...sh, recommendation, comment: overallComment }
                  : sh,
              ),
            },
      ),
    }));
  };

  const handleSubmitSheet = (candId: number, intId: number) => {
    if (!currentUser) return;
    const cand = store.candidates.find((c) => c.id === candId);
    const sh = cand?.sheets.find((s) => s.interviewerId === intId);
    if (!cand || !sh) return;

    const isOwner =
      sh.interviewerId === currentUser.id ||
      sh.interviewerEmail.toLowerCase() === currentUser.email.toLowerCase();
    if (!isOwner) {
      setViolation({
        open: true,
        code: 'EVAL_NOT_PARTICIPANT',
        message: 'Chỉ giám khảo được phân công trong hội đồng mới có quyền nộp phiếu chấm điểm độc lập này.',
        candidateName: cand.fullName,
        fromStageName: currentUser.fullName,
        toStageName: 'KIỂM TRA HỘI ĐỒNG',
      });
      return;
    }

    if (cand.stageCode === 'HIRED' || cand.stageCode === 'REJECTED') {
      setViolation({
        open: true,
        code: 'GUARD_TERMINAL_STATE',
        message: `Hồ sơ "${cand.fullName}" đã ở trạng thái kết thúc (${cand.stageCode}), không thể nộp thêm phiếu chấm điểm.`,
        candidateName: cand.fullName,
        fromStageName: cand.stageCode,
        toStageName: 'TERMINAL LOCK',
      });
      return;
    }

    if (sh.submitted) {
      setViolation({
        open: true,
        code: 'EVAL_ALREADY_SUBMITTED',
        message: `Phiếu chấm điểm của "${sh.interviewerName}" đã được nộp trước đó. Phiếu đã nộp được khóa cố định và không được phép chỉnh sửa.`,
        candidateName: cand.fullName,
        fromStageName: sh.interviewerName,
        toStageName: 'PHIẾU ĐÃ KHÓA',
      });
      return;
    }

    const job = store.jobs.find((j) => j.id === cand.jobId) ?? selectedJob;
    const weightSum = job.criteria.reduce((a, c) => a + c.weightPercent, 0);
    if (job.criteria.length === 0 || weightSum !== 100) {
      setViolation({
        open: true,
        code: 'CRITERIA_WEIGHT_SUM',
        message: `Bộ tiêu chí của Job "${job.title}" chưa đủ tổng trọng số 100% (hiện tại ${weightSum}%).`,
        candidateName: cand.fullName,
      });
      return;
    }

    for (const crit of job.criteria) {
      const scoreVal = sh.scores[crit.id];
      if (scoreVal === undefined || scoreVal === null) {
        setViolation({
          open: true,
          code: 'EVAL_INCOMPLETE_SCORES',
          message: `Phiếu chấm còn thiếu điểm cho tiêu chí "${crit.name}".`,
          candidateName: cand.fullName,
        });
        return;
      }
      if (!isValidHalfStepScore(scoreVal)) {
        setViolation({
          open: true,
          code: 'EVAL_INVALID_SCORE',
          message: `Điểm của tiêu chí "${crit.name}" (${scoreVal}) phải nằm trong thang từ 1.0 đến 5.0 theo bước nhảy 0.5.`,
          candidateName: cand.fullName,
        });
        return;
      }
    }

    const weightedHalfSum = job.criteria.reduce(
      (sum, crit) => sum + crit.weightPercent * Math.round((sh.scores[crit.id] ?? 3.0) * 2),
      0,
    );
    const individualScore = Math.round(weightedHalfSum / 2) / 100;

    const ts = nowFormatted();
    if (backendOnline && getAccessToken() && cand.activeInterviewId) {
      const ivId = cand.activeInterviewId;
      void atsApi
        .submitEvaluation(ivId, {
          recommendation: toBackendRecommendation(sh.recommendation),
          overallComment: sh.comment || undefined,
          scores: job.criteria.map((crit) => ({
            criteriaId: crit.id,
            score: Number(sh.scores[crit.id] ?? 3.0),
            comment: sh.criterionComments[crit.id] || undefined,
          })),
        })
        .then(() => syncFromBackend())
        .catch((err) => showBackendGuardError(err, cand.fullName));
    }

    setStore((prev) => ({
      ...prev,
      candidates: prev.candidates.map((c) =>
        c.id !== candId
          ? c
          : {
              ...c,
              sheets: c.sheets.map((item) =>
                item.interviewerId === intId
                  ? { ...item, submitted: true, submittedAt: ts }
                  : item,
              ),
              logs: [
                ...c.logs,
                {
                  id: Date.now(),
                  fromStageCode: c.stageCode,
                  toStageCode: c.stageCode,
                  actorName: currentUser.fullName,
                  actorRole: currentUser.role,
                  note: `Giám khảo ${currentUser.fullName} đã nộp phiếu chấm điểm độc lập (${sh.recommendation}, S_cá_nhân=${individualScore.toFixed(2)})`,
                  createdAt: ts,
                },
              ],
            },
      ),
    }));
    appendAudit(
      'SUBMIT_SCORECARD',
      `Giám khảo ${sh.interviewerName} nộp phiếu chấm cho ứng viên ${cand.fullName} (${sh.recommendation}, S=${individualScore.toFixed(2)})`,
    );
  };

  const handleSaveCvReview = (
    candId: number,
    review: Omit<CvReviewRecord, 'reviewedByName' | 'reviewedAt'>,
  ) => {
    if (!currentUser) return;
    const cand = store.candidates.find((c) => c.id === candId);
    if (!cand) return;
    const ts = nowFormatted();
    const fullReview: CvReviewRecord = {
      ...review,
      reviewedByName: currentUser.fullName,
      reviewedAt: ts,
    };
    setStore((prev) => ({
      ...prev,
      candidates: prev.candidates.map((c) =>
        c.id !== candId
          ? c
          : {
              ...c,
              cvReview: fullReview,
              logs: [
                ...c.logs,
                {
                  id: Date.now(),
                  fromStageCode: c.stageCode,
                  toStageCode: c.stageCode,
                  actorName: currentUser.fullName,
                  actorRole: currentUser.role,
                  note: `[Sàng lọc CV] ${review.decision} (${review.fitScore.toFixed(1)}/5.0) — ${review.note}`,
                  createdAt: ts,
                },
              ],
            },
      ),
    }));
    appendAudit(
      'CV_SCREENING_REVIEW',
      `Đánh giá hồ sơ CV của ${cand.fullName}: ${review.decision} (${review.fitScore.toFixed(1)}/5.0)`,
    );
    if (backendOnline && getAccessToken()) {
      void atsApi
        .reviewCv(candId, {
          decision: review.decision,
          fitScore: review.fitScore,
          matchedSkills: review.matchedSkills,
          missingSkills: review.missingSkills,
          note: review.note,
        })
        .then(() => syncFromBackend())
        .catch((err) => showBackendGuardError(err, cand.fullName));
    }
  };

  const handleLoginSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const norm = normalizeEmailInput(loginEmail);

    if (backendOnline) {
      try {
        const res = await atsApi.login({ email: norm, password: loginPassword });
        if (res?.accessToken && res?.user) {
          setAccessToken(res.accessToken);
          const apiUser = res.user;
          const resolvedId = Number(apiUser.id);
          const apiAccount: AccountUser = {
            id: resolvedId,
            fullName: String(apiUser.fullName),
            email: String(apiUser.email),
            phone: '0900000000',
            password: loginPassword,
            role: apiUser.role as UserRole,
            department:
              apiUser.departmentName ||
              (apiUser.role === 'CANDIDATE' ? 'Ứng viên bên ngoài' : 'General'),
            status: (apiUser.status as 'ACTIVE' | 'INACTIVE') || 'ACTIVE',
          };
          setStore((prev) => {
            const exists = prev.users.some(
              (u) => normalizeEmailInput(u.email) === normalizeEmailInput(apiAccount.email),
            );
            return {
              ...prev,
              users: exists
                ? prev.users.map((u) =>
                    normalizeEmailInput(u.email) === normalizeEmailInput(apiAccount.email)
                      ? { ...u, ...apiAccount, phone: u.phone }
                      : u,
                  )
                : [...prev.users, apiAccount],
            };
          });
          setAuthError(null);
          setCurrentUserId(resolvedId);
          setActiveSection(ROLE_NAV_CONFIG[apiAccount.role][0].id);
          await syncFromBackend(apiAccount.role, apiAccount);
          return;
        }
      } catch (err: unknown) {
        const parsed = extractApiError(err);
        if (parsed.statusCode && parsed.statusCode < 500) {
          setAuthError(`${parsed.code} (${parsed.statusCode}): ${parsed.rawMessage || parsed.title}`);
          return;
        }
      }
    }

    const found = store.users.find((u) => normalizeEmailInput(u.email) === norm);
    if (!found || found.password !== loginPassword) {
      setAuthError(
        'AUTH_INVALID_CREDENTIALS (401): Email hoặc mật khẩu không chính xác (Mật khẩu mẫu: Password@123).',
      );
      return;
    }
    if (found.status !== 'ACTIVE') {
      setAuthError(
        'AUTH_INVALID_CREDENTIALS (401): Tài khoản này đã bị Quản trị viên (Admin) khóa (INACTIVE).',
      );
      return;
    }
    setAuthError(null);
    setCurrentUserId(found.id);
    setActiveSection(ROLE_NAV_CONFIG[found.role][0].id);
  };

  const handleRegisterSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const normEmail = normalizeEmailInput(regEmail);
    if (!regName.trim() || !normEmail || regPassword.length < 6) {
      setAuthError('USER_INVALID (400): Vui lòng nhập đủ họ tên, email và mật khẩu ≥ 6 ký tự.');
      return;
    }

    if (backendOnline) {
      try {
        const matchedDept = store.departments.find(
          (d) => d.name.toLowerCase() === regDepartment.toLowerCase(),
        );
        const res = await atsApi.register({
          fullName: regName.trim(),
          email: normEmail,
          phone: normalizePhoneInput(regPhone) || undefined,
          password: regPassword,
          role: regRole,
          departmentId: regRole === 'CANDIDATE' ? null : (matchedDept?.id ?? null),
        });
        if (res?.accessToken && res?.user) {
          setAccessToken(res.accessToken);
          const normPhone = normalizePhoneInput(regPhone) || '0909123456';
          const apiAccount: AccountUser = {
            id: Number(res.user.id),
            fullName: String(res.user.fullName),
            email: String(res.user.email),
            phone: normPhone,
            password: regPassword,
            role: res.user.role as UserRole,
            department:
              res.user.departmentName ||
              (res.user.role === 'CANDIDATE' ? 'Ứng viên bên ngoài' : regDepartment),
            status: 'ACTIVE',
          };
          setStore((prev) => ({
            ...prev,
            users: [
              ...prev.users.filter((u) => normalizeEmailInput(u.email) !== normEmail),
              apiAccount,
            ],
            auditLogs: [
              {
                id: Date.now() + 1,
                time: nowFormatted(),
                actorName: apiAccount.fullName,
                actorRole: apiAccount.role,
                action: 'USER_REGISTER',
                detail: `Đăng ký tài khoản mới (${apiAccount.email}) với Role cố định: ${apiAccount.role}`,
              },
              ...prev.auditLogs,
            ],
          }));
          setAuthError(null);
          setCurrentUserId(apiAccount.id);
          setActiveSection(ROLE_NAV_CONFIG[apiAccount.role][0].id);
          await syncFromBackend(apiAccount.role, apiAccount);
          return;
        }
      } catch (err: unknown) {
        const parsed = extractApiError(err);
        if (parsed.statusCode && parsed.statusCode < 500) {
          setAuthError(`${parsed.code} (${parsed.statusCode}): ${parsed.rawMessage || parsed.title}`);
          return;
        }
      }
    }

    if (store.users.some((u) => normalizeEmailInput(u.email) === normEmail)) {
      setAuthError(`USER_EMAIL_TAKEN (409): Email "${normEmail}" đã được đăng ký trước đó.`);
      return;
    }
    const normPhone = normalizePhoneInput(regPhone) || '0909123456';
    const newUser: AccountUser = {
      id: Date.now(),
      fullName: regName.trim(),
      email: normEmail,
      phone: normPhone,
      password: regPassword,
      role: regRole,
      department: regRole === 'CANDIDATE' ? 'Ứng viên bên ngoài' : regDepartment,
      status: 'ACTIVE',
    };
    setStore((prev) => ({
      ...prev,
      users: [...prev.users, newUser],
      auditLogs: [
        {
          id: Date.now() + 1,
          time: nowFormatted(),
          actorName: newUser.fullName,
          actorRole: newUser.role,
          action: 'USER_REGISTER',
          detail: `Đăng ký tài khoản mới (${newUser.email}) với Role cố định: ${newUser.role}`,
        },
        ...prev.auditLogs,
      ],
    }));
    setAuthError(null);
    setCurrentUserId(newUser.id);
    setActiveSection(ROLE_NAV_CONFIG[newUser.role][0].id);
  };

  const handleLogout = () => {
    setAccessToken(null);
    setCurrentUserId(null);
    setAuthError(null);
  };

  const handleUpdateUser = (updated: AccountUser) => {
    setStore((prev) => ({
      ...prev,
      users: prev.users.map((u) => (u.id === updated.id ? updated : u)),
      auditLogs: [
        {
          id: Date.now(),
          time: nowFormatted(),
          actorName: updated.fullName,
          actorRole: updated.role,
          action: 'USER_PROFILE_UPDATE',
          detail: `Cập nhật hồ sơ tài khoản (${updated.email}): Họ tên="${updated.fullName}", SĐT="${updated.phone}"`,
        },
        ...prev.auditLogs,
      ],
    }));
  };

  const handleChangePassword = (
    oldPass: string,
    newPass: string,
  ): { success: boolean; message: string } => {
    if (!currentUser) return { success: false, message: 'Chưa đăng nhập!' };
    if (currentUser.password !== oldPass) {
      return { success: false, message: 'Mật khẩu hiện tại không chính xác!' };
    }
    if (newPass.length < 6) {
      return { success: false, message: 'Mật khẩu mới phải có ít nhất 6 ký tự!' };
    }
    const updated = { ...currentUser, password: newPass };
    setStore((prev) => ({
      ...prev,
      users: prev.users.map((u) => (u.id === updated.id ? updated : u)),
      auditLogs: [
        {
          id: Date.now(),
          time: nowFormatted(),
          actorName: updated.fullName,
          actorRole: updated.role,
          action: 'USER_PASSWORD_CHANGE',
          detail: `Đổi mật khẩu tài khoản (${updated.email}) thành công`,
        },
        ...prev.auditLogs,
      ],
    }));
    return { success: true, message: 'Đổi mật khẩu thành công!' };
  };

  /**
   * Chuyển vòng ứng viên qua Finite State Machine & Stage Transition Guards (Spec 003)
   */
  const handleAttemptMoveStage = (candidateId: number, toStageCode: StageCode) => {
    const cand = store.candidates.find((c) => c.id === candidateId);
    if (!cand || cand.stageCode === toStageCode) return;

    const job = store.jobs.find((j) => j.id === cand.jobId) ?? selectedJob;
    const enabledStages = job.stages.filter((s) => s.enabled);
    const currentStage =
      enabledStages.find((s) => s.code === cand.stageCode) ??
      job.stages.find((s) => s.code === cand.stageCode)!;
    const targetStage = enabledStages.find((s) => s.code === toStageCode);

    if (!targetStage) return;

    // S3.11: Đã ở trạng thái cuối (HIRED / REJECTED) -> khóa chuyển
    if (cand.stageCode === 'HIRED' || cand.stageCode === 'REJECTED') {
      setViolation({
        open: true,
        code: 'GUARD_TERMINAL_STATE',
        message: `Hồ sơ của "${cand.fullName}" đã ở trạng thái kết thúc (${currentStage.name}), không thể chuyển sang vòng khác.`,
        candidateName: cand.fullName,
        fromStageName: currentStage.name,
        toStageName: targetStage.name,
      });
      return;
    }

    // S3.10: Chuyển sang REJECTED bắt buộc phải nhập lý do
    if (toStageCode === 'REJECTED') {
      setRejectTargetId(candidateId);
      setRejectReasonInput('');
      return;
    }

    // S3.8 & S3.9: Chỉ được chuyển tới đúng vòng đang bật kế tiếp
    const orderedFlow = enabledStages
      .filter((s) => s.code !== 'REJECTED')
      .sort((a, b) => a.order - b.order);
    const currIdx = orderedFlow.findIndex((s) => s.code === cand.stageCode);
    const nextExpected = currIdx >= 0 ? orderedFlow[currIdx + 1] : undefined;

    if (!nextExpected || nextExpected.code !== toStageCode) {
      setViolation({
        open: true,
        code: 'GUARD_NOT_NEXT_STAGE',
        message: `Không được nhảy cóc hoặc chuyển lùi từ "${currentStage.name}" sang "${targetStage.name}". Vòng kế tiếp hợp lệ là "${nextExpected?.name ?? '—'}".`,
        candidateName: cand.fullName,
        fromStageName: currentStage.name,
        toStageName: targetStage.name,
      });
      return;
    }

    // Chốt chặn hồ sơ CV: từ APPLIED đi tiếp bắt buộc có file CV hợp lệ (đồng bộ backend transition.rules.ts)
    if (
      cand.stageCode === 'APPLIED' &&
      (!cand.resumeFileName || !cand.resumeFileName.toLowerCase().endsWith('.pdf'))
    ) {
      setViolation({
        open: true,
        code: 'APPLY_INVALID_FILE',
        message: `Hồ sơ "${cand.fullName}" chưa đính kèm tệp CV định dạng .PDF hợp lệ nên không thể chuyển qua vòng "${targetStage.name}".`,
        candidateName: cand.fullName,
        fromStageName: currentStage.name,
        toStageName: targetStage.name,
      });
      return;
    }

    // S3.12: Vào INTERVIEW bắt buộc phải có lịch phỏng vấn hợp lệ với >= 1 giám khảo
    if (
      toStageCode === 'INTERVIEW' &&
      (!cand.interviewScheduledAt || cand.sheets.length === 0)
    ) {
      setViolation({
        open: true,
        code: 'GUARD_INTERVIEW_REQUIRED',
        message: `Ứng viên "${cand.fullName}" chưa có lịch phỏng vấn đang hoạt động. Mở hộp thoại chọn Hội đồng và tạo lịch mời phỏng vấn ngay?`,
        candidateName: cand.fullName,
        fromStageName: currentStage.name,
        toStageName: targetStage.name,
        actionLabel: 'Xếp lịch phỏng vấn',
        onActionClick: () => setScheduleTargetId(cand.id),
      });
      return;
    }

    // S3.15 - S3.18: Guard vào vòng OFFER
    if (toStageCode === 'OFFER') {
      const m = computeCandidateMetrics(cand, job.criteria);
      if (!m.allSubmitted) {
        setViolation({
          open: true,
          code: 'GUARD_SCORECARDS_INCOMPLETE',
          message: `Hội đồng mới nộp ${m.submittedCount}/${m.panelSize} phiếu chấm. Còn ${m.panelSize - m.submittedCount} giám khảo chưa hoàn tất đánh giá.`,
          candidateName: cand.fullName,
          fromStageName: currentStage.name,
          toStageName: targetStage.name,
          actionLabel: 'Mở Hồ sơ 360° kiểm tra',
          onActionClick: () => setCandidate360Id(cand.id),
        });
        return;
      }
      if (m.isDisqualified) {
        setViolation({
          open: true,
          code: 'GUARD_DISQUALIFIED',
          message: `Ứng viên "${cand.fullName}" không đạt tiêu chí bắt buộc (điểm trung bình tiêu chí điều kiện dưới 2.0). Không thể chuyển sang vòng Đề nghị nhận việc.`,
          candidateName: cand.fullName,
          fromStageName: currentStage.name,
          toStageName: targetStage.name,
        });
        return;
      }
      if (m.hasVarianceAlert && !cand.calibrated) {
        setViolation({
          open: true,
          code: 'GUARD_VARIANCE_UNRESOLVED',
          message: `Giữa các giám khảo đang có chênh lệch điểm đáng kể (từ 2.0 điểm trở lên). Vui lòng ghi biên bản họp hiệu chuẩn trước khi chuyển sang vòng Đề nghị.`,
          candidateName: cand.fullName,
          fromStageName: currentStage.name,
          toStageName: targetStage.name,
          actionLabel: 'Ghi biên bản hiệu chuẩn',
          onActionClick: () => {
            setCalibrationTargetId(cand.id);
            setCalibrationInput('');
          },
        });
        return;
      }
      if ((m.overallScore ?? 0) < job.passScoreThreshold) {
        setViolation({
          open: true,
          code: 'GUARD_SCORE_BELOW_THRESHOLD',
          message: `Điểm tổng hợp (${m.overallScore?.toFixed(2)}) chưa đạt ngưỡng chuẩn (${job.passScoreThreshold.toFixed(2)}) của vị trí này.`,
          candidateName: cand.fullName,
          fromStageName: currentStage.name,
          toStageName: targetStage.name,
        });
        return;
      }
    }

    // S3.19 - S3.22: Guard vào vòng HIRED + Chống tuyển lố + Tự đóng Job khi đủ định biên
    if (toStageCode === 'HIRED') {
      if (!cand.offerApprovedByHm) {
        setViolation({
          open: true,
          code: 'GUARD_OFFER_NOT_APPROVED',
          message: `Đề nghị tuyển dụng của "${cand.fullName}" chưa được Trưởng bộ phận phụ trách phê duyệt. Vui lòng chuyển sang tài khoản Trưởng bộ phận để duyệt Offer trước khi chốt tuyển.`,
          candidateName: cand.fullName,
          fromStageName: currentStage.name,
          toStageName: targetStage.name,
        });
        return;
      }

      if (job.filledCount >= job.headcount) {
        setViolation({
          open: true,
          code: 'GUARD_HEADCOUNT_FULL',
          message: `Vị trí "${job.title}" đã tuyển đủ định biên (${job.filledCount}/${job.headcount}). Hệ thống chặn chốt tuyển vượt quá chỉ tiêu.`,
          candidateName: cand.fullName,
          fromStageName: currentStage.name,
          toStageName: targetStage.name,
        });
        return;
      }

      const nextFilled = job.filledCount + 1;
      const willAutoClose = nextFilled >= job.headcount;
      const ts = nowFormatted();

      if (backendOnline && getAccessToken()) {
        void atsApi
          .transitionStage(candidateId, {
            toStageId: targetStage.id,
            note: `Chốt tuyển dụng (HIRED). Định biên: ${nextFilled}/${job.headcount}`,
          })
          .then(() => syncFromBackend())
          .catch((err) => {
            void syncFromBackend();
            showBackendGuardError(err, cand.fullName);
          });
      }

      setStore((prev) => ({
        ...prev,
        jobs: prev.jobs.map((j) =>
          j.id === job.id
            ? {
                ...j,
                filledCount: nextFilled,
                status: willAutoClose ? 'CLOSED' : j.status,
              }
            : j,
        ),
        requisitions: prev.requisitions.map((r) =>
          r.id === job.requisitionId
            ? {
                ...r,
                filledCount: nextFilled,
                status: willAutoClose ? 'CLOSED' : r.status,
              }
            : r,
        ),
        candidates: prev.candidates.map((c) => {
          if (c.id === candidateId) {
            return {
              ...c,
              stageCode: 'HIRED',
              logs: [
                ...c.logs,
                {
                  id: Date.now(),
                  fromStageCode: cand.stageCode,
                  toStageCode: 'HIRED',
                  actorName: currentUser?.fullName ?? 'HR',
                  actorRole: currentUser?.role ?? 'HR',
                  note: `Chốt tuyển dụng (HIRED). Định biên: ${nextFilled}/${job.headcount}`,
                  createdAt: ts,
                },
              ],
            };
          }
          if (
            willAutoClose &&
            c.jobId === job.id &&
            c.stageCode !== 'HIRED' &&
            c.stageCode !== 'REJECTED'
          ) {
            return {
              ...c,
              stageCode: 'REJECTED',
              rejectReason: 'Vị trí đã tuyển đủ định biên',
              logs: [
                ...c.logs,
                {
                  id: Date.now() + c.id,
                  fromStageCode: c.stageCode,
                  toStageCode: 'REJECTED',
                  actorName: 'SYSTEM_TRANSACTION',
                  actorRole: 'SYSTEM',
                  note: 'Vị trí đã tuyển đủ định biên',
                  createdAt: ts,
                },
              ],
            };
          }
          return c;
        }),
        emailOutbox: [
          {
            id: Date.now() + 99,
            sentAt: ts,
            toEmails: [cand.email],
            subject: `[ATS Official] Chúc mừng Trúng tuyển — ${job.title}`,
            category: 'HIRED',
            bodyPreview: `Chúc mừng ${cand.fullName} đã chính thức trúng tuyển vị trí ${job.title} (${nextFilled}/${job.headcount}).`,
            candidateId: cand.id,
          },
          ...prev.emailOutbox,
        ],
        auditLogs: [
          {
            id: Date.now() + 100,
            time: ts,
            actorName: currentUser?.fullName ?? 'HR',
            actorRole: currentUser?.role ?? 'HR',
            action: 'HIRE_CANDIDATE',
            detail: `Chốt tuyển ${cand.fullName} (${nextFilled}/${job.headcount})${
              willAutoClose
                ? ' → Tự động đóng vị trí tuyển dụng và kết thúc các hồ sơ còn lại.'
                : ''
            }`,
          },
          ...prev.auditLogs,
        ],
      }));
      return;
    }

    // Các vòng thông thường (SCREENING, TEST, INTERVIEW, OFFER)
    const ts = nowFormatted();
    if (backendOnline && getAccessToken()) {
      void atsApi
        .transitionStage(candidateId, {
          toStageId: targetStage.id,
          note: `Chuyển từ vòng ${currentStage.name} sang ${targetStage.name}`,
        })
        .then(() => syncFromBackend())
        .catch((err) => {
          void syncFromBackend();
          showBackendGuardError(err, cand.fullName);
        });
    }

    setStore((prev) => ({
      ...prev,
      candidates: prev.candidates.map((c) =>
        c.id === candidateId
          ? {
              ...c,
              stageCode: toStageCode,
              logs: [
                ...c.logs,
                {
                  id: Date.now(),
                  fromStageCode: cand.stageCode,
                  toStageCode,
                  actorName: currentUser?.fullName ?? 'HR',
                  actorRole: currentUser?.role ?? 'HR',
                  note: `Chuyển từ vòng ${currentStage.name} sang ${targetStage.name}`,
                  createdAt: ts,
                },
              ],
            }
          : c,
      ),
      auditLogs: [
        {
          id: Date.now() + 1,
          time: ts,
          actorName: currentUser?.fullName ?? 'HR',
          actorRole: currentUser?.role ?? 'HR',
          action: 'STAGE_TRANSITION',
          detail: `Chuyển ứng viên ${cand.fullName}: ${cand.stageCode} → ${toStageCode}`,
        },
        ...prev.auditLogs,
      ],
    }));
  };

  // Hủy lịch phỏng vấn (chỉ khi chưa có giám khảo nào nộp phiếu)
  const handleCancelInterview = (candidateId: number) => {
    const cand = store.candidates.find((c) => c.id === candidateId);
    if (!cand) return;
    if (cand.sheets.some((s) => s.submitted)) {
      setViolation({
        open: true,
        code: 'INTERVIEW_HAS_SCORECARDS',
        message: `Không thể hủy buổi phỏng vấn của "${cand.fullName}" vì đã có giám khảo nộp phiếu chấm điểm.`,
        candidateName: cand.fullName,
        fromStageName: 'Phỏng vấn',
        toStageName: 'Hủy lịch',
      });
      return;
    }
    if (backendOnline && getAccessToken() && cand.activeInterviewId) {
      void atsApi
        .cancelInterview(cand.activeInterviewId)
        .then(() => syncFromBackend())
        .catch((err) => showBackendGuardError(err, cand.fullName));
    }
    setStore((prev) => ({
      ...prev,
      candidates: prev.candidates.map((c) =>
        c.id === candidateId
          ? {
              ...c,
              activeInterviewId: null,
              interviewScheduledAt: null,
              meetingLink: null,
              interviewLocation: null,
              sheets: [],
            }
          : c,
      ),
    }));
    appendAudit('CANCEL_INTERVIEW', `Hủy lịch phỏng vấn của ${cand.fullName} (chưa ai nộp phiếu)`);
  };

  // Shared Backend-Synced Requisition & Job Setup Handlers (Dùng chung cho JobSetupView & HrPortalView)
  const handleCreateRequisition = (title: string, headcount: number, salaryRange: string) => {
    if (!currentUser || !title.trim()) return;
    if (!Number.isInteger(headcount) || headcount <= 0) {
      setViolation({
        open: true,
        code: 'REQ_INVALID_HEADCOUNT',
        message: 'Số lượng cần tuyển phải là số nguyên lớn hơn 0.',
        candidateName: title,
        fromStageName: 'Tạo yêu cầu định biên',
        toStageName: `Số lượng = ${headcount}`,
      });
      return;
    }

    if (backendOnline && getAccessToken()) {
      const dept = store.departments.find(
        (d) => d.name.toLowerCase() === (currentUser.department || '').toLowerCase(),
      );
      void atsApi
        .createRequisition({
          title: title.trim(),
          headcount,
          departmentId: dept?.id ?? store.departments[0]?.id,
        })
        .then(() => syncFromBackend())
        .catch((err) => showBackendGuardError(err, title));
    }

    const newReq: RequisitionItem = {
      id: Date.now(),
      title: title.trim(),
      department: currentUser.department || 'Engineering',
      requestedBy: currentUser.fullName,
      headcount,
      filledCount: 0,
      salaryRange: salaryRange || 'Thỏa thuận',
      status: 'PENDING',
      hasJobId: null,
      createdAt: nowFormatted().slice(0, 10),
    };
    setStore((prev) => ({
      ...prev,
      requisitions: [newReq, ...prev.requisitions],
    }));
    appendAudit(
      'CREATE_REQUISITION',
      `${currentUser.fullName} tạo phiếu yêu cầu định biên: ${newReq.title} (${headcount} người)`,
    );
  };

  const handleDecideRequisition = (reqId: number, decision: 'APPROVED' | 'REJECTED') => {
    if (!currentUser) return;
    const req = store.requisitions.find((r) => r.id === reqId);
    if (!req) return;

    if (backendOnline && getAccessToken()) {
      void atsApi
        .decideRequisition(reqId, { decision })
        .then(() => syncFromBackend())
        .catch((err) => showBackendGuardError(err, req.title));
    }

    setStore((prev) => ({
      ...prev,
      requisitions: prev.requisitions.map((r) =>
        r.id === reqId ? { ...r, status: decision } : r,
      ),
    }));
    appendAudit(
      'DECIDE_REQUISITION',
      `${currentUser.fullName} ${decision === 'APPROVED' ? 'phê duyệt' : 'từ chối'} phiếu định biên #${reqId} (${req.title})`,
    );
  };

  const handleCreateJobFromReq = (req: RequisitionItem) => {
    if (req.status !== 'APPROVED') {
      setViolation({
        open: true,
        code: 'REQ_NOT_APPROVED',
        message: 'Yêu cầu định biên phải được phê duyệt trước khi tạo vị trí tuyển dụng.',
      });
      return;
    }
    if (req.hasJobId || store.jobs.some((j) => j.requisitionId === req.id)) {
      setViolation({
        open: true,
        code: 'REQ_ALREADY_HAS_JOB',
        message:
          'Yêu cầu định biên này đã được liên kết với một chiến dịch tuyển dụng đang chạy. Không thể tạo thêm vị trí thứ hai.',
        candidateName: req.title,
        fromStageName: 'Định biên đã liên kết',
        toStageName: 'Từ chối tạo trùng',
      });
      return;
    }

    const defaultCriteria: CriterionDef[] = [
      { id: 1, name: 'Kiến thức chuyên môn cốt lõi', weightPercent: 50, isKnockout: true },
      { id: 2, name: 'Tư duy giải quyết vấn đề thực tế', weightPercent: 30, isKnockout: false },
      { id: 3, name: 'Giao tiếp & Phối hợp đội ngũ', weightPercent: 20, isKnockout: false },
    ];
    const description = `Chiến dịch tuyển dụng vị trí ${req.title} cho phòng ${req.department}.`;
    const requirements = '• Đáp ứng tiêu chuẩn kỹ thuật chuyên môn và văn hóa đội ngũ.';

    if (backendOnline && getAccessToken()) {
      void atsApi
        .createJob({
          requisitionId: req.id,
          title: req.title,
          description,
          requirements,
          salaryRange: req.salaryRange,
          passScoreThreshold: 3.5,
        })
        .then(async (created: { id: number }) => {
          if (created?.id) {
            await atsApi.putJobCriteria(
              created.id,
              defaultCriteria.map((c) => ({
                criteriaName: c.name,
                weightPercent: c.weightPercent,
                isKnockout: c.isKnockout,
              })),
            );
            setSelectedJobId(created.id);
          }
          await syncFromBackend();
        })
        .catch((err) => showBackendGuardError(err, req.title));
    }

    const newJobId = Date.now();
    const newJob: JobItem = {
      id: newJobId,
      requisitionId: req.id,
      title: req.title,
      department: req.department,
      description,
      requirements,
      salaryRange: req.salaryRange,
      status: 'DRAFT',
      headcount: req.headcount,
      filledCount: 0,
      passScoreThreshold: 3.5,
      stages: DEFAULT_STAGES_TEMPLATE.map((s) => ({ ...s })),
      criteria: defaultCriteria,
      createdAt: nowFormatted().slice(0, 10),
    };
    setStore((prev) => ({
      ...prev,
      jobs: [newJob, ...prev.jobs],
      requisitions: prev.requisitions.map((r) =>
        r.id === req.id ? { ...r, hasJobId: newJobId } : r,
      ),
    }));
    setSelectedJobId(newJobId);
    appendAudit(
      'CREATE_JOB',
      `Khởi tạo chiến dịch Job #${newJobId} từ Phiếu định biên #${req.id} (${req.title})`,
    );
  };

  const handleUpdateJobConfig = (jobId: number, patch: Partial<JobItem>) => {
    const target = store.jobs.find((j) => j.id === jobId);
    if (!target) return;
    const hasApplicants = store.candidates.some((c) => c.jobId === jobId);
    if (
      hasApplicants &&
      patch.passScoreThreshold !== undefined &&
      patch.passScoreThreshold !== target.passScoreThreshold
    ) {
      setViolation({
        open: true,
        code: 'JOB_CONFIG_LOCKED_APPLICANTS',
        message: `Không thể thay đổi ngưỡng điểm vì vị trí "${target.title}" đã có ${store.candidates.filter((c) => c.jobId === jobId).length} ứng viên nộp hồ sơ. Cấu hình đã được khóa để đảm bảo công bằng đánh giá.`,
        candidateName: target.title,
        fromStageName: `${target.passScoreThreshold}`,
        toStageName: `${patch.passScoreThreshold}`,
      });
      return;
    }
    if (patch.headcount !== undefined && patch.headcount < target.filledCount) {
      setViolation({
        open: true,
        code: 'JOB_HEADCOUNT_BELOW_FILLED',
        message: `Không thể giảm chỉ tiêu tuyển dụng (${patch.headcount}) xuống thấp hơn số lượng đã tuyển (${target.filledCount})!`,
        candidateName: target.title,
        fromStageName: `${target.filledCount} đã tuyển`,
        toStageName: `Chỉ tiêu ${patch.headcount}`,
      });
      return;
    }
    if (patch.status === 'PUBLISHED') {
      const sum = target.criteria.reduce((a, b) => a + b.weightPercent, 0);
      if (target.criteria.length === 0 || sum !== 100) {
        setViolation({
          open: true,
          code: 'JOB_CRITERIA_WEIGHT_INVALID',
          message: `Chưa thể đăng tuyển vị trí vì tổng trọng số tiêu chí chưa bằng 100% (Hiện tại: ${sum}%). Vui lòng cấu hình lại bộ tiêu chí.`,
          candidateName: target.title,
          fromStageName: `${sum}%`,
          toStageName: '100%',
        });
        return;
      }
      const req = store.requisitions.find((r) => r.id === target.requisitionId);
      if (req && req.status !== 'APPROVED') {
        setViolation({
          open: true,
          code: 'JOB_NOT_PUBLISHABLE',
          message: `Không thể đăng tuyển vì yêu cầu định biên liên kết (#${req.id}) chưa được phê duyệt.`,
          candidateName: target.title,
          fromStageName: req.status,
          toStageName: 'Đã duyệt',
        });
        return;
      }
    }

    if (backendOnline && getAccessToken()) {
      const syncTask =
        patch.status === 'PUBLISHED'
          ? atsApi.publishJob(jobId)
          : patch.status === 'CLOSED'
            ? atsApi.closeJob(jobId)
            : atsApi.updateJob(jobId, {
                ...(patch.title !== undefined ? { title: patch.title } : {}),
                ...(patch.description !== undefined ? { description: patch.description } : {}),
                ...(patch.requirements !== undefined ? { requirements: patch.requirements } : {}),
                ...(patch.salaryRange !== undefined ? { salaryRange: patch.salaryRange } : {}),
                ...(patch.passScoreThreshold !== undefined
                  ? { passScoreThreshold: patch.passScoreThreshold }
                  : {}),
              });
      void syncTask
        .then(() => syncFromBackend())
        .catch((err) => showBackendGuardError(err, target.title));
    }

    setStore((prev) => ({
      ...prev,
      jobs: prev.jobs.map((j) => (j.id === jobId ? { ...j, ...patch } : j)),
    }));
    appendAudit('UPDATE_JOB_CONFIG', `Cập nhật cấu hình Job #${jobId}`);
  };

  const handleSaveStages = (jobId: number, stages: StageDef[]) => {
    const target = store.jobs.find((j) => j.id === jobId);
    const hasApplicants = store.candidates.some((c) => c.jobId === jobId);
    if (hasApplicants) {
      setViolation({
        open: true,
        code: 'JOB_CONFIG_LOCKED_APPLICANTS',
        message: `Không thể thay đổi cấu hình vòng tuyển dụng vì vị trí "${target?.title ?? jobId}" đã có ${store.candidates.filter((c) => c.jobId === jobId).length} ứng viên nộp hồ sơ. Cấu hình đã được khóa bảo vệ.`,
        candidateName: target?.title ?? `Vị trí #${jobId}`,
        fromStageName: 'Lưu cấu hình vòng',
        toStageName: 'Bị khóa bảo vệ',
      });
      return;
    }
    const mandatoryCodes = ['APPLIED', 'INTERVIEW', 'OFFER', 'HIRED', 'REJECTED'];
    const mandatoryDisabled = stages.find(
      (s) => (s.mandatory || mandatoryCodes.includes(s.code)) && !s.enabled,
    );
    if (mandatoryDisabled) {
      setViolation({
        open: true,
        code: 'STAGE_REQUIRED',
        message: `Vòng "${mandatoryDisabled.name}" là vòng bắt buộc trong quy trình tuyển dụng, không được phép tắt.`,
        candidateName: target?.title ?? selectedJob.title,
        fromStageName: mandatoryDisabled.name,
        toStageName: 'Đã tắt',
      });
      return;
    }

    if (backendOnline && getAccessToken()) {
      void atsApi
        .putJobStages(
          jobId,
          stages.map((s) => ({
            stageCode: s.code,
            enabled: s.enabled,
            stageName: s.name,
          })),
        )
        .then(() => syncFromBackend())
        .catch((err) => showBackendGuardError(err, target?.title));
    }

    setStore((prev) => ({
      ...prev,
      jobs: prev.jobs.map((j) => (j.id === jobId ? { ...j, stages } : j)),
    }));
    appendAudit('UPDATE_STAGES', `Lưu cấu hình vòng tuyển dụng cho Job #${jobId}`);
  };

  const handleSaveCriteria = (jobId: number, criteriaList: CriterionDef[]) => {
    const target = store.jobs.find((j) => j.id === jobId);
    const hasApplicants = store.candidates.some((c) => c.jobId === jobId);
    if (hasApplicants) {
      setViolation({
        open: true,
        code: 'JOB_CONFIG_LOCKED_APPLICANTS',
        message: `Không thể thay đổi bộ tiêu chí vì vị trí "${target?.title ?? jobId}" đã có ${store.candidates.filter((c) => c.jobId === jobId).length} ứng viên nộp hồ sơ. Toàn bộ tiêu chí đã được khóa bảo vệ.`,
        candidateName: target?.title ?? `Vị trí #${jobId}`,
        fromStageName: 'Lưu bộ tiêu chí',
        toStageName: 'Bị khóa bảo vệ',
      });
      return;
    }
    if (!Array.isArray(criteriaList) || criteriaList.length === 0) {
      setViolation({
        open: true,
        code: 'CRITERIA_INVALID',
        message: 'Cần ít nhất 1 tiêu chí chấm điểm.',
        candidateName: target?.title ?? `Vị trí #${jobId}`,
      });
      return;
    }
    const names = criteriaList.map((c) => c.name.trim().toLowerCase());
    if (names.some((n) => !n)) {
      setViolation({
        open: true,
        code: 'CRITERIA_INVALID',
        message: 'Tên tiêu chí không được để trống.',
        candidateName: target?.title ?? `Vị trí #${jobId}`,
      });
      return;
    }
    if (new Set(names).size !== names.length) {
      setViolation({
        open: true,
        code: 'CRITERIA_INVALID',
        message: 'Tên các tiêu chí chấm điểm trong cùng một vị trí không được trùng nhau.',
        candidateName: target?.title ?? selectedJob.title,
      });
      return;
    }
    const outOfRange = criteriaList.find(
      (c) => !Number.isInteger(c.weightPercent) || c.weightPercent < 1 || c.weightPercent > 100,
    );
    if (outOfRange) {
      setViolation({
        open: true,
        code: 'CRITERIA_INVALID',
        message: `Trọng số của tiêu chí "${outOfRange.name}" phải là số nguyên từ 1% đến 100%.`,
        candidateName: target?.title ?? selectedJob.title,
      });
      return;
    }
    const sum = criteriaList.reduce((a, b) => a + b.weightPercent, 0);
    if (sum !== 100) {
      setViolation({
        open: true,
        code: 'CRITERIA_WEIGHT_SUM',
        message: `Tổng trọng số các tiêu chí phải bằng đúng 100% (Hiện tại đang là ${sum}%). Dữ liệu tiêu chí cũ được giữ nguyên.`,
        candidateName: target?.title ?? selectedJob.title,
        fromStageName: `${sum}%`,
        toStageName: '100%',
      });
      return;
    }

    if (backendOnline && getAccessToken()) {
      void atsApi
        .putJobCriteria(
          jobId,
          criteriaList.map((c) => ({
            criteriaName: c.name.trim(),
            weightPercent: c.weightPercent,
            isKnockout: c.isKnockout,
          })),
        )
        .then(() => syncFromBackend())
        .catch((err) => showBackendGuardError(err, target?.title));
    }

    setStore((prev) => ({
      ...prev,
      jobs: prev.jobs.map((j) => (j.id === jobId ? { ...j, criteria: criteriaList } : j)),
    }));
    appendAudit(
      'UPDATE_CRITERIA',
      `Lưu bộ tiêu chí chấm điểm cho Job #${jobId} (Tổng = 100%)`,
    );
  };

  // ============================================================================
  // RENDER 1: UNAUTHENTICATED -> STRICT LOGIN & REGISTER SCREEN (NO BYPASS)
  // ============================================================================
  if (!currentUser) {
    return (
      <div className="flex min-h-screen w-full flex-col bg-slate-100 lg:flex-row">
        {/* LEFT SHOWCASE: SYSTEM ARCHITECTURE & DIRECTORY OF ACCOUNTS */}
        <div className="relative flex flex-1 flex-col justify-between overflow-hidden border-b border-slate-200/90 bg-gradient-to-br from-slate-50 via-blue-50/40 to-indigo-50/50 p-8 text-slate-800 lg:border-r lg:border-b-0 lg:p-12">
          <div className="pointer-events-none absolute -top-24 -left-24 h-96 w-96 rounded-full bg-blue-400/15 blur-3xl" />
          <div className="pointer-events-none absolute right-0 bottom-0 h-96 w-96 rounded-full bg-indigo-400/15 blur-3xl" />

          <div className="relative z-10">
            <div className="inline-flex items-center gap-2.5 rounded-2xl border border-blue-300 bg-blue-50 px-3.5 py-1.5 text-xs font-bold text-blue-700 shadow-2xs">
              <Sparkles className="h-4 w-4 text-blue-600" />
              INTERNAL ENTERPRISE ATS & SCORECARD PLATFORM
            </div>
            <h1 className="mt-5 text-3xl font-extrabold tracking-tight text-slate-900 sm:text-4xl">
              Hệ thống Quản trị Tuyển dụng &{' '}
              <span className="bg-gradient-to-r from-blue-600 via-indigo-600 to-emerald-600 bg-clip-text text-transparent">
                Đánh giá Ứng viên Đa tiêu chí
              </span>
            </h1>
            <p className="mt-3 max-w-xl text-sm leading-relaxed text-slate-600">
              Phân quyền <strong>Strict 5-Role RBAC</strong>: Mỗi tài khoản được gán đúng 1 vai trò
              duy nhất và cố định ở giao diện Portal của vai trò đó sau khi đăng nhập. Toàn bộ dữ
              liệu được lưu trữ bền vững qua các phiên làm việc.
            </p>

            {/* Danh sách tài khoản mẫu để người dùng tra cứu Email khi đăng nhập */}
            <div className="mt-7 rounded-2xl border border-slate-200/90 bg-white/95 p-4 shadow-sm backdrop-blur-md">
              <div className="flex items-center justify-between border-b border-slate-100 pb-2.5">
                <span className="font-mono text-[11px] font-bold tracking-wider text-slate-700 uppercase">
                  📋 Danh bạ Tài khoản Hệ thống (Mật khẩu mặc định: Password@123)
                </span>
                <span className="text-[11px] text-slate-500">
                  Bấm "Điền Email" rồi nhấn nút Đăng nhập bên phải
                </span>
              </div>

              <div className="mt-3 grid grid-cols-1 gap-2 sm:grid-cols-2">
                {store.users.map((u) => {
                  const meta = ROLE_META[u.role];
                  return (
                    <div
                      key={u.id}
                      className="flex items-center justify-between rounded-xl border border-slate-200 bg-slate-50/80 px-3 py-2.5 text-xs transition-colors hover:border-slate-300 hover:bg-slate-50"
                    >
                      <div className="min-w-0 pr-2">
                        <div className="flex items-center gap-1.5">
                          <span
                            className={cn(
                              'font-mono text-[10px] font-bold uppercase',
                              meta.badgeTextClass,
                            )}
                          >
                            [{u.role}]
                          </span>
                          {u.status === 'INACTIVE' && (
                            <span className="rounded bg-red-100 px-1.5 py-0.2 text-[9px] font-bold text-red-600">
                              INACTIVE
                            </span>
                          )}
                        </div>
                        <p className="truncate font-bold text-slate-900">{u.fullName}</p>
                        <p className="truncate font-mono text-[11px] text-slate-500">{u.email}</p>
                      </div>

                      <button
                        type="button"
                        onClick={() => {
                          setAuthTab('login');
                          setLoginEmail(u.email);
                          setLoginPassword('Password@123');
                          setAuthError(null);
                        }}
                        className="shrink-0 cursor-pointer rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-[11px] font-semibold text-slate-700 shadow-2xs hover:border-blue-500 hover:bg-blue-50 hover:text-blue-700"
                      >
                        Điền Email
                      </button>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>

          <div className="relative z-10 mt-8 flex flex-wrap items-center justify-between gap-4 border-t border-slate-200 pt-5 text-xs text-slate-500">
            <span>GitHub Spec Kit V2 · Persistent Local Store</span>
            <span className="font-mono">Strict RBAC Boundary (No Role Switcher)</span>
          </div>
        </div>

        {/* RIGHT PANEL: LOGIN & REGISTER FORMS */}
        <div className="flex w-full flex-col justify-center bg-white p-8 lg:w-[480px] xl:w-[520px] lg:p-12">
          <div className="mx-auto w-full max-w-md">
            <div className="mb-6">
              <AnimatedTabsList
                layoutId="auth-mode-tabs"
                value={authTab}
                onValueChange={(v) => {
                  setAuthTab(v as 'login' | 'register');
                  setAuthError(null);
                }}
                className="grid w-full grid-cols-2"
                tabs={[
                  {
                    value: 'login',
                    label: 'Đăng nhập Hệ thống',
                    icon: <LogIn className="h-3.5 w-3.5" />,
                  },
                  {
                    value: 'register',
                    label: 'Đăng ký Tài khoản',
                    icon: <UserPlus className="h-3.5 w-3.5" />,
                  },
                ]}
              />
            </div>

            {authError && (
              <motion.div
                initial={{ opacity: 0, y: -6 }}
                animate={{ opacity: 1, y: 0 }}
                className="mb-4 rounded-xl border border-red-200 bg-red-50 p-3 text-xs font-semibold text-red-700"
              >
                {authError}
              </motion.div>
            )}

            {authTab === 'login' ? (
              <motion.form
                key="login-form"
                initial={{ opacity: 0, x: -10 }}
                animate={{ opacity: 1, x: 0 }}
                onSubmit={handleLoginSubmit}
                className="space-y-4"
              >
                <div>
                  <h2 className="text-xl font-extrabold text-slate-900">Đăng nhập Xác thực</h2>
                  <p className="mt-1 text-xs text-slate-500">
                    Mỗi tài khoản sẽ được điều hướng đến không gian làm việc phù hợp với vai trò được phân quyền.
                  </p>
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700">Email tài khoản</label>
                  <div className="relative mt-1.5">
                    <Mail className="absolute top-2.5 left-3 h-4 w-4 text-slate-400" />
                    <input
                      type="email"
                      required
                      value={loginEmail}
                      onChange={(e) => setLoginEmail(e.target.value)}
                      placeholder="hr@ats.local"
                      className="w-full rounded-xl border border-slate-200 bg-slate-50/60 py-2.5 pr-3 pl-9 font-mono text-xs font-medium text-slate-900 focus:border-blue-600 focus:bg-white focus:outline-none"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700">Mật khẩu</label>
                  <div className="relative mt-1.5">
                    <KeyRound className="absolute top-2.5 left-3 h-4 w-4 text-slate-400" />
                    <input
                      type="password"
                      required
                      value={loginPassword}
                      onChange={(e) => setLoginPassword(e.target.value)}
                      placeholder="••••••••"
                      className="w-full rounded-xl border border-slate-200 bg-slate-50/60 py-2.5 pr-3 pl-9 text-xs font-medium text-slate-900 focus:border-blue-600 focus:bg-white focus:outline-none"
                    />
                  </div>
                </div>

                <button
                  type="submit"
                  className="flex w-full cursor-pointer items-center justify-center gap-2 rounded-xl bg-blue-600 py-3 text-xs font-bold text-white shadow-lg shadow-blue-600/25 transition-all hover:bg-blue-700"
                >
                  <LogIn className="h-4 w-4" />
                  Xác Thực & Mở Giao Diện Theo Role
                </button>
              </motion.form>
            ) : (
              <motion.form
                key="register-form"
                initial={{ opacity: 0, x: 10 }}
                animate={{ opacity: 1, x: 0 }}
                onSubmit={handleRegisterSubmit}
                className="space-y-3.5"
              >
                <div>
                  <h2 className="text-xl font-extrabold text-slate-900">Đăng ký Tài khoản mới</h2>
                  <p className="mt-1 text-xs text-slate-500">
                    Tài khoản sau khi đăng ký sẽ được lưu bền vững và gắn cố định với Role đã chọn.
                  </p>
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700">
                    Vai trò đăng ký (Role)
                  </label>
                  <div className="mt-1.5 grid grid-cols-2 gap-1.5">
                    {(
                      [
                        { role: 'CANDIDATE', title: 'CANDIDATE', sub: 'Ứng viên ứng tuyển' },
                        { role: 'HR', title: 'HR', sub: 'Chuyên viên Tuyển dụng' },
                        { role: 'HIRING_MANAGER', title: 'HIRING_MANAGER', sub: 'Trưởng bộ phận' },
                        { role: 'INTERVIEWER', title: 'INTERVIEWER', sub: 'Giám khảo phỏng vấn' },
                        { role: 'ADMIN', title: 'ADMIN', sub: 'Quản trị hệ thống' },
                      ] as { role: UserRole; title: string; sub: string }[]
                    ).map((item) => (
                      <button
                        key={item.role}
                        type="button"
                        onClick={() => setRegRole(item.role)}
                        className={cn(
                          'cursor-pointer rounded-xl border p-2.5 text-left transition-all',
                          regRole === item.role
                            ? 'border-blue-600 bg-blue-50/80 ring-2 ring-blue-600/15'
                            : 'border-slate-200 bg-white hover:bg-slate-50',
                        )}
                      >
                        <p className="font-mono text-xs font-bold text-slate-900">{item.title}</p>
                        <p className="text-[10px] text-slate-500">{item.sub}</p>
                      </button>
                    ))}
                  </div>
                </div>

                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <div>
                    <label className="block text-xs font-bold text-slate-700">Họ và tên</label>
                    <input
                      type="text"
                      required
                      value={regName}
                      onChange={(e) => setRegName(e.target.value)}
                      placeholder="Nguyễn Văn A"
                      className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 text-xs"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-slate-700">Số điện thoại</label>
                    <input
                      type="text"
                      value={regPhone}
                      onChange={(e) => setRegPhone(e.target.value)}
                      placeholder="0912345678"
                      className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 font-mono text-xs"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700">Email đăng nhập</label>
                  <input
                    type="email"
                    required
                    value={regEmail}
                    onChange={(e) => setRegEmail(e.target.value)}
                    placeholder="user@company.vn"
                    className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 font-mono text-xs"
                  />
                </div>

                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <div>
                    <label className="block text-xs font-bold text-slate-700">
                      Mật khẩu (≥ 6 ký tự)
                    </label>
                    <input
                      type="password"
                      required
                      minLength={6}
                      value={regPassword}
                      onChange={(e) => setRegPassword(e.target.value)}
                      placeholder="••••••••"
                      className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 text-xs"
                    />
                  </div>
                  {regRole !== 'CANDIDATE' && (
                    <div>
                      <label className="block text-xs font-bold text-slate-700 mb-1">Phòng ban</label>
                      <ModernSelect<string>
                        value={regDepartment}
                        onChange={(val) => setRegDepartment(val)}
                        options={store.departments.map((d) => ({
                          value: d.name,
                          label: d.name,
                        }))}
                        className="w-full mt-1"
                        triggerClassName="w-full rounded-2xl py-2 text-xs"
                      />
                    </div>
                  )}
                </div>

                <button
                  type="submit"
                  className="flex w-full cursor-pointer items-center justify-center gap-2 rounded-xl bg-amber-500 py-3 text-xs font-extrabold text-slate-950 shadow-md shadow-amber-500/20 transition-all hover:bg-amber-400 active:scale-95"
                >
                  <UserPlus className="h-4 w-4" />
                  Đăng Ký & Vào Giao Diện {ROLE_META[regRole].roleBadge}
                </button>
              </motion.form>
            )}
          </div>
        </div>
      </div>
    );
  }

  // ============================================================================
  // RENDER 2: AUTHENTICATED -> STRICT ROLE-LOCKED PORTAL WORKSPACE
  // ============================================================================
  const currentMeta = ROLE_META[currentUser.role];
  const pendingOffers = store.candidates.filter((c) => c.stageCode === 'OFFER');

  return (
    <div className="flex h-screen w-screen overflow-hidden bg-slate-50 text-slate-900">
      {/* 1. ROLE-DEDICATED ANIMATED SIDEBAR */}
      <AnimatedSidebar
        role={currentUser.role}
        userName={currentUser.fullName}
        userEmail={currentUser.email}
        departmentName={currentUser.department}
        activeSection={activeSection}
        onSelectSection={setActiveSection}
        collapsed={sidebarCollapsed}
        onToggleCollapsed={() => setSidebarCollapsed((v) => !v)}
      />

      {/* MAIN PORTAL SHELL */}
      <div className="flex flex-1 flex-col overflow-hidden">
        {/* TOP HEADER: STRICT ROLE IDENTITY + EMAIL OUTBOX + USER PROFILE */}
        <header className="relative z-40 flex h-16 shrink-0 items-center justify-between border-b border-slate-200/90 bg-white px-6 shadow-xs">
          <div className="flex items-center gap-3">
            <span
              className={cn(
                'rounded-lg px-2.5 py-1 font-mono text-[11px] font-bold text-white shadow-xs',
                currentMeta.iconBgClass,
              )}
            >
              {currentMeta.roleBadge}
            </span>
            <div>
              <h1 className="text-sm font-extrabold tracking-tight text-slate-900">
                {currentMeta.portalTitle}
              </h1>
              <p className="text-[11px] text-slate-500">{currentMeta.portalSubtitle}</p>
            </div>
          </div>

          <div className="flex items-center gap-3">
            {/* Trạng thái đồng bộ dữ liệu */}
            <span
              title={
                backendOnline
                  ? 'Hệ thống đang kết nối và đồng bộ dữ liệu trực tuyến'
                  : 'Hệ thống đang vận hành ở chế độ lưu trữ nội bộ trên trình duyệt'
              }
              className={cn(
                'hidden sm:inline-flex items-center gap-1.5 rounded-xl border px-2.5 py-1 font-mono text-[10px] font-bold',
                backendOnline
                  ? 'border-emerald-200 bg-emerald-50 text-emerald-700'
                  : 'border-indigo-200 bg-indigo-50 text-indigo-700',
              )}
            >
              <span
                className={cn(
                  'h-1.5 w-1.5 rounded-full',
                  backendOnline ? 'bg-emerald-500 animate-pulse' : 'bg-indigo-500',
                )}
              />
              {backendOnline ? 'Trực tuyến' : 'Nội bộ'}
            </span>

            {/* System Email Outbox Button */}
            <button
              type="button"
              onClick={() => setOutboxOpen(true)}
              className="relative inline-flex cursor-pointer items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-bold text-slate-700 shadow-2xs hover:bg-slate-50"
            >
              <Inbox className="h-4 w-4 text-blue-600" />
              <span className="hidden sm:inline">Hộp thư (.ics)</span>
              <span className="rounded-full bg-blue-600 px-1.5 py-0.2 font-mono text-[10px] font-bold text-white">
                {store.emailOutbox.length}
              </span>
            </button>

            {/* TOP-RIGHT USER IDENTITY & ACTION MENU (MODERN SAAS DROPDOWN) */}
            <UserProfileMenu
              currentUser={currentUser}
              onLogout={handleLogout}
              onUpdateUser={handleUpdateUser}
              onChangePassword={handleChangePassword}
            />
          </div>
        </header>

        {/* PORTAL WORKSPACE BODY */}
        <main className="flex-1 overflow-y-auto p-6">
          <AnimatePresence mode="wait">
            <motion.div
              key={activeSection}
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -6 }}
              transition={{ duration: 0.16 }}
              className="space-y-5"
            >
              {/* =================================================================
                  PORTAL 1: ADMIN COMMAND CENTER (ONLY WHEN currentUser.role === 'ADMIN')
                 ================================================================= */}
              {currentUser.role === 'ADMIN' && (
                <AdminPortalView
                  activeSection={activeSection}
                  onSelectSection={setActiveSection}
                  currentUser={currentUser}
                  store={store}
                  setStore={setStore}
                  selectedJob={selectedJob}
                  onSelectJobId={setSelectedJobId}
                  onOpenCandidate360={(cid) => setCandidate360Id(cid)}
                  onTriggerViolation={(v) => setViolation({ open: true, ...v })}
                  appendAudit={appendAudit}
                  backendOnline={Boolean(backendOnline)}
                  onSyncBackend={() => syncFromBackend()}
                />
              )}

              {/* =================================================================
                  PORTAL 2: HIRING MANAGER DEDICATED WORKSPACE
                 ================================================================= */}
              {currentUser.role === 'HIRING_MANAGER' && (
                <HiringManagerPortalView
                  activeSection={activeSection}
                  onSelectSection={setActiveSection}
                  currentUser={currentUser}
                  store={store}
                  setStore={setStore}
                  selectedJob={selectedJob}
                  onSelectJobId={setSelectedJobId}
                  onOpenCandidate360={(cid) => setCandidate360Id(cid)}
                  onTriggerViolation={(v) => setViolation({ open: true, ...v })}
                  appendAudit={appendAudit}
                  backendOnline={Boolean(backendOnline)}
                  onSyncBackend={() => syncFromBackend()}
                  selectedEvalCandidateId={selectedEvalCandidateId}
                  onSelectEvalCandidateId={setSelectedEvalCandidateId}
                  onUpdateSheetScore={handleUpdateSheetScore}
                  onUpdateSheetCriterionComment={handleUpdateSheetCriterionComment}
                  onUpdateSheetMeta={handleUpdateSheetMeta}
                  onSubmitSheet={handleSubmitSheet}
                />
              )}

              {/* =================================================================
                  REQUISITIONS & MULTI-JOB SETUP (hm-requisitions, hr-jobs)
                 ================================================================= */}
              {currentUser.role !== 'HIRING_MANAGER' && currentUser.role !== 'HR' &&
                (activeSection === 'hm-requisitions' || activeSection === 'hr-jobs') && (
                <JobSetupView
                  currentUser={currentUser}
                  requisitions={store.requisitions}
                  jobs={store.jobs}
                  selectedJob={selectedJob}
                  jobApplicationsCount={jobCandidates.length}
                  onSelectJob={setSelectedJobId}
                  onCreateRequisition={handleCreateRequisition}
                  onDecideRequisition={handleDecideRequisition}
                  onCreateJobFromReq={handleCreateJobFromReq}
                  onUpdateJobConfig={handleUpdateJobConfig}
                  onSaveStages={handleSaveStages}
                  onSaveCriteria={handleSaveCriteria}
                />
              )}

              {/* =================================================================
                  PORTAL 3: HR RECRUITMENT OPERATIONS HUB
                 ================================================================= */}
              {currentUser.role === 'HR' && (
                <HrPortalView
                  activeSection={activeSection}
                  onSelectSection={setActiveSection}
                  currentUser={currentUser}
                  store={store}
                  setStore={setStore}
                  selectedJob={selectedJob}
                  onSelectJobId={setSelectedJobId}
                  onOpenCandidate360={(cid) => setCandidate360Id(cid)}
                  onOpenEmailOutbox={() => setOutboxOpen(true)}
                  onTriggerViolation={(v) => setViolation({ open: true, ...v })}
                  appendAudit={appendAudit}
                  onAttemptMoveStage={handleAttemptMoveStage}
                  onOpenScheduleModal={(id) => setScheduleTargetId(id)}
                  onOpenCalibrationModal={(id) => {
                    setCalibrationTargetId(id);
                    setCalibrationInput('');
                  }}
                  onCreateRequisition={handleCreateRequisition}
                  onDecideRequisition={handleDecideRequisition}
                  onCreateJobFromReq={handleCreateJobFromReq}
                  onUpdateJobConfig={handleUpdateJobConfig}
                  onSaveStages={handleSaveStages}
                  onSaveCriteria={handleSaveCriteria}
                  selectedEvalCandidateId={selectedEvalCandidateId}
                  onSelectEvalCandidateId={setSelectedEvalCandidateId}
                  onUpdateSheetScore={handleUpdateSheetScore}
                  onUpdateSheetCriterionComment={handleUpdateSheetCriterionComment}
                  onUpdateSheetMeta={handleUpdateSheetMeta}
                  onSubmitSheet={handleSubmitSheet}
                />
              )}

              {/* =================================================================
                  PORTAL 4: INTERVIEWER EVALUATION STUDIO & SCHEDULE HUB
                 ================================================================= */}
              {currentUser.role === 'INTERVIEWER' && (
                <InterviewerPortalView
                  activeSection={activeSection}
                  onSelectSection={setActiveSection}
                  currentUser={currentUser}
                  store={store}
                  selectedJob={selectedJob}
                  onSelectJobId={setSelectedJobId}
                  selectedEvalCandidateId={selectedEvalCandidateId}
                  onSelectEvalCandidateId={setSelectedEvalCandidateId}
                  onUpdateSheetScore={handleUpdateSheetScore}
                  onUpdateSheetCriterionComment={handleUpdateSheetCriterionComment}
                  onUpdateSheetMeta={handleUpdateSheetMeta}
                  onSubmitSheet={handleSubmitSheet}
                />
              )}

              {/* =================================================================
                  CALIBRATION MATRIX & CSV EXPORT (hr-calibration, hm-calibration)
                 ================================================================= */}
              {currentUser.role !== 'HIRING_MANAGER' &&
                currentUser.role !== 'HR' &&
                (activeSection === 'hr-calibration' || activeSection === 'hm-calibration') && (
                <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
                  <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-4">
                    <div>
                      <h2 className="text-base font-bold text-slate-900">
                        Bảng So Sánh Xếp Hạng &amp; Hiệu Chuẩn Điểm Hội Đồng
                      </h2>
                      <p className="text-xs text-slate-500">
                        Xếp hạng ứng viên theo điểm tổng hợp giảm dần. Đánh dấu nổi bật hồ sơ có độ lệch điểm lớn, cảnh báo tiêu chí bắt buộc và bảo mật điểm khi hội đồng chưa chấm đủ.
                      </p>
                    </div>

                    <button
                      type="button"
                      onClick={() =>
                        exportRankingToCsv(selectedJob, jobCandidates, selectedJob.criteria)
                      }
                      className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl bg-emerald-600 px-4 py-2 text-xs font-bold text-white shadow-sm hover:bg-emerald-700"
                    >
                      <FileSpreadsheet className="h-4 w-4" />
                      Xuất Bảng Xếp Hạng Ra File .CSV (Excel)
                    </button>
                  </div>

                  <div className="mt-4 overflow-x-auto">
                    <table className="w-full text-left text-xs">
                      <thead>
                        <tr className="border-b border-slate-200 bg-slate-50 text-[11px] font-bold text-slate-600 uppercase">
                          <th className="px-3.5 py-3">Hạng</th>
                          <th className="px-3.5 py-3">Ứng viên</th>
                          <th className="px-3.5 py-3">Vòng</th>
                          {selectedJob.criteria.map((c) => (
                            <th key={c.id} className="px-3.5 py-3">
                              {c.name} ({c.weightPercent}%)
                            </th>
                          ))}
                          <th className="px-3.5 py-3 text-right">Điểm tổng hợp</th>
                          <th className="px-3.5 py-3 text-right">Hiệu chuẩn</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100">
                        {jobCandidates
                          .map((cand) => ({
                            cand,
                            metrics: computeCandidateMetrics(cand, selectedJob.criteria),
                          }))
                          .sort(
                            (a, b) =>
                              (b.metrics.overallScore ?? -1) - (a.metrics.overallScore ?? -1),
                          )
                          .map(({ cand, metrics }, idx) => (
                            <tr key={cand.id} className="hover:bg-slate-50/80">
                              <td className="px-3.5 py-3 font-mono font-bold text-slate-500">
                                #{idx + 1}
                              </td>
                              <td className="px-3.5 py-3">
                                <button
                                  type="button"
                                  onClick={() => setCandidate360Id(cand.id)}
                                  className="cursor-pointer font-bold text-slate-900 hover:text-blue-600 hover:underline"
                                >
                                  {cand.fullName}
                                </button>
                              </td>
                              <td className="px-3.5 py-3 font-mono text-[11px]">
                                {cand.stageCode}
                              </td>
                              {selectedJob.criteria.map((c) => {
                                const pc = metrics.perCriterion.find(
                                  (p) => p.criterionId === c.id,
                                );
                                if (!metrics.allSubmitted || !pc) {
                                  return (
                                    <td key={c.id} className="px-3.5 py-3 text-slate-400 italic">
                                      🔒 Đang chấm ({metrics.submittedCount}/{metrics.panelSize})
                                    </td>
                                  );
                                }
                                return (
                                  <td
                                    key={c.id}
                                    className={cn(
                                      'px-3.5 py-3 font-mono tabular-nums',
                                      pc.knockoutFail
                                        ? 'bg-red-50 font-bold text-red-700'
                                        : pc.varianceFlag
                                          ? 'bg-amber-50 font-bold text-amber-900'
                                          : 'text-slate-700',
                                    )}
                                  >
                                    TB: {pc.mean.toFixed(2)} (Δ={pc.delta.toFixed(1)})
                                  </td>
                                );
                              })}
                              <td className="px-3.5 py-3 text-right font-mono font-extrabold tabular-nums">
                                {metrics.overallScore !== null
                                  ? metrics.overallScore.toFixed(2)
                                  : '—'}
                              </td>
                              <td className="px-3.5 py-3 text-right">
                                {metrics.isDisqualified ? (
                                  <span className="rounded-md bg-red-100 px-2 py-1 text-[11px] font-bold text-red-700">
                                    Điểm liệt
                                  </span>
                                ) : metrics.hasVarianceAlert ? (
                                  cand.calibrated ? (
                                    <span
                                      title={cand.calibrationNote || ''}
                                      className="rounded-md bg-emerald-100 px-2 py-1 text-[11px] font-bold text-emerald-800"
                                    >
                                      ✓ Đã hiệu chuẩn
                                    </span>
                                  ) : (
                                    <button
                                      type="button"
                                      onClick={() => {
                                        setCalibrationTargetId(cand.id);
                                        setCalibrationInput('');
                                      }}
                                      className="cursor-pointer rounded-lg bg-amber-500 px-3 py-1.5 text-[11px] font-bold text-white hover:bg-amber-600"
                                    >
                                      Ghi biên bản hiệu chuẩn
                                    </button>
                                  )
                                ) : (
                                  <span className="text-[11px] text-slate-400">Đồng thuận</span>
                                )}
                              </td>
                            </tr>
                          ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}

              {/* =================================================================
                  ANALYTICS DASHBOARD (hr-analytics)
                 ================================================================= */}
              {currentUser.role !== 'HR' && activeSection === 'hr-analytics' && (
                <AnalyticsDashboard
                  jobs={store.jobs}
                  selectedJob={selectedJob}
                  candidates={store.candidates}
                  emailOutbox={store.emailOutbox}
                  onSelectJobId={setSelectedJobId}
                />
              )}

              {/* =================================================================
                  PORTAL 5: CANDIDATE CAREER & TRACKING PORTAL (ONLY WHEN role === 'CANDIDATE')
                 ================================================================= */}
              {currentUser.role === 'CANDIDATE' && (
                <CandidatePortalView
                  activeSection={activeSection}
                  currentUser={currentUser}
                  jobs={store.jobs}
                  candidates={store.candidates}
                  backendOnline={Boolean(backendOnline)}
                  onLookupTrackingToken={async (token) => {
                    if (!backendOnline) return null;
                    try {
                      return await atsApi.trackByToken(token.trim());
                    } catch {
                      return null;
                    }
                  }}
                  onSelectSection={setActiveSection}
                  onTriggerGuard={(code, message, jobTitle) => {
                    setViolation({
                      open: true,
                      code,
                      message,
                      candidateName: currentUser.fullName,
                      fromStageName: 'Candidate Portal',
                      toStageName: jobTitle,
                    });
                  }}
                  onApplyJob={async ({
                    jobId,
                    fullName,
                    email,
                    phone,
                    experience,
                    resumeFileName,
                    resumeDataUrl,
                    resumeFile,
                  }) => {
                    const normEmail = normalizeEmailInput(email);
                    const normPhone = normalizePhoneInput(phone);
                    const targetJob = store.jobs.find((j) => j.id === jobId);
                    if (!targetJob || targetJob.status !== 'PUBLISHED') {
                      setViolation({
                        open: true,
                        code: 'APPLY_JOB_NOT_OPEN',
                        message: 'Vị trí tuyển dụng này hiện chưa mở nhận hồ sơ.',
                      });
                      return null;
                    }

                    let resolvedAppId = Date.now();
                    let resolvedToken = `trk-${Date.now().toString(16)}`;
                    let isReturning = false;

                    if (backendOnline) {
                      try {
                        const fd = new FormData();
                        fd.append('fullName', fullName.trim());
                        fd.append('email', normEmail);
                        if (normPhone) fd.append('phone', normPhone);
                        if (resumeFile) {
                          fd.append('resume', resumeFile);
                        } else if (resumeFileName) {
                          fd.append('resumeUrl', `/uploads/${resumeFileName}`);
                        }
                        const res = await atsApi.applyToJob(jobId, fd);
                        if (res?.trackingToken) {
                          resolvedToken = String(res.trackingToken);
                          resolvedAppId = Number(res.applicationId ?? resolvedAppId);
                          isReturning = Boolean(res.isDuplicateCandidate);
                        }
                      } catch (err) {
                        showBackendGuardError(err, fullName);
                        return null;
                      }
                    } else {
                      // Kiểm tra nộp trùng cùng Job trên store nội bộ
                      const dupSameJob = store.candidates.find(
                        (c) =>
                          c.jobId === jobId &&
                          (normalizeEmailInput(c.email) === normEmail ||
                            (normPhone && normalizePhoneInput(c.phone) === normPhone)),
                      );
                      if (dupSameJob) {
                        setViolation({
                          open: true,
                          code: 'APPLY_DUPLICATE_JOB',
                          message: `Bạn đã nộp hồ sơ cho vị trí "${targetJob.title}" trước đó.`,
                          candidateName: fullName,
                          fromStageName: 'Nộp hồ sơ',
                          toStageName: targetJob.title,
                        });
                        return null;
                      }

                      const previousApps = store.candidates.filter(
                        (c) =>
                          normalizeEmailInput(c.email) === normEmail ||
                          (normPhone && normalizePhoneInput(c.phone) === normPhone),
                      );
                      isReturning = previousApps.length > 0;
                    }

                    const ts = nowFormatted();
                    const newCand: CandidateCardData = {
                      id: resolvedAppId,
                      jobId,
                      fullName: fullName.trim(),
                      email: normEmail,
                      phone: normPhone,
                      experience: experience.trim(),
                      resumeFileName,
                      resumeDataUrl,
                      stageCode: 'APPLIED',
                      trackingToken: resolvedToken,
                      appliedAt: ts,
                      appliedDaysAgo: 0,
                      isReturningCandidate: isReturning,
                      previousApplicationsNote: isReturning
                        ? 'Phát hiện trùng thông tin liên hệ với hồ sơ đã nộp trước đó trong hệ thống'
                        : undefined,
                      interviewScheduledAt: null,
                      interviewDurationMinutes: 60,
                      meetingLink: null,
                      interviewLocation: null,
                      offerSalary: targetJob.salaryRange,
                      offerApprovedByHm: false,
                      calibrated: false,
                      calibrationNote: null,
                      sheets: [],
                      logs: [
                        {
                          id: Date.now() + 1,
                          fromStageCode: null,
                          toStageCode: 'APPLIED',
                          actorName: fullName.trim(),
                          actorRole: 'CANDIDATE',
                          note: isReturning
                            ? `Ứng viên nộp hồ sơ CV "${resumeFileName}" (Đã từng ứng tuyển trước đây)`
                            : `Ứng viên nộp hồ sơ mới CV "${resumeFileName}"`,
                          createdAt: ts,
                        },
                      ],
                    };

                    setStore((prev) => ({
                      ...prev,
                      candidates: [
                        newCand,
                        ...prev.candidates.filter((c) => c.id !== resolvedAppId),
                      ],
                      emailOutbox: [
                        {
                          id: Date.now() + 2,
                          sentAt: ts,
                          toEmails: [normEmail],
                          subject: `[ATS] Xác nhận đã nhận hồ sơ — ${targetJob.title}`,
                          category: 'APPLY_CONFIRM',
                          bodyPreview: `Cảm ơn ${fullName.trim()} đã ứng tuyển vị trí ${targetJob.title}. Mã tra cứu hồ sơ: ${resolvedToken}`,
                          candidateId: newCand.id,
                        },
                        ...prev.emailOutbox,
                      ],
                      auditLogs: [
                        {
                          id: Date.now() + 3,
                          time: ts,
                          actorName: fullName.trim(),
                          actorRole: 'CANDIDATE',
                          action: 'APPLY_JOB',
                          detail: `Nộp CV "${resumeFileName}" vào vị trí "${targetJob.title}"${
                            isReturning ? ' (Ứng viên cũ)' : ''
                          }`,
                        },
                        ...prev.auditLogs,
                      ],
                    }));

                    return resolvedToken;
                  }}
                />
              )}
            </motion.div>
          </AnimatePresence>
        </main>
      </div>

      {/* =====================================================================
          GLOBAL MODALS & DRAWERS
         ===================================================================== */}
      <GuardAlertDialog violation={violation} onClose={() => setViolation(null)} />

      <Candidate360Dialog
        candidate={candidate360}
        job={store.jobs.find((j) => j.id === candidate360?.jobId) ?? selectedJob}
        jobTitle={
          store.jobs.find((j) => j.id === candidate360?.jobId)?.title ?? selectedJob.title
        }
        criteria={
          store.jobs.find((j) => j.id === candidate360?.jobId)?.criteria ??
          selectedJob.criteria
        }
        passThreshold={
          store.jobs.find((j) => j.id === candidate360?.jobId)?.passScoreThreshold ??
          selectedJob.passScoreThreshold
        }
        viewerId={currentUser.id}
        viewerRole={currentUser.role}
        onClose={() => setCandidate360Id(null)}
        onCancelInterview={handleCancelInterview}
        onOpenScheduleModal={(id) => setScheduleTargetId(id)}
        onOpenCalibrationModal={(id) => {
          setCalibrationTargetId(id);
          setCalibrationInput('');
        }}
        onSaveCvReview={handleSaveCvReview}
      />

      <EmailOutboxDialog
        open={outboxOpen}
        onClose={() => setOutboxOpen(false)}
        emails={store.emailOutbox}
        candidates={store.candidates}
        jobTitle={selectedJob.title}
      />

      {/* INTERVIEW SCHEDULING MODAL WITH MULTI-INTERVIEWER PICKER (S3.13) */}
      <AnimatedSpringDialog
        open={scheduleTargetId !== null}
        onOpenChange={(open) => !open && setScheduleTargetId(null)}
        title="Xếp Lịch Phỏng Vấn Hội Đồng & Gửi Lịch Mời (.ics)"
        subtitle="Chọn từ 1 đến 5 người phỏng vấn trong danh sách nhân sự chuyên môn"
      >
        <form
          onSubmit={(e) => {
            e.preventDefault();
            if (scheduleTargetId === null) return;
            if (scheduleInterviewerIds.length < 1 || scheduleInterviewerIds.length > 5) {
              setScheduleTargetId(null);
              setViolation({
                open: true,
                code: 'INTERVIEW_INVALID',
                message: 'Hội đồng phỏng vấn bắt buộc phải có từ 1 đến 5 giám khảo.',
              });
              return;
            }
            const targetCand = store.candidates.find((c) => c.id === scheduleTargetId);
            if (!targetCand) return;
            if (targetCand.sheets.some((s) => s.submitted)) {
              setScheduleTargetId(null);
              setViolation({
                open: true,
                code: 'INTERVIEW_HAS_SCORECARDS',
                message: `Không thể thay đổi lịch hoặc hội đồng của "${targetCand.fullName}" vì đã có giám khảo nộp phiếu chấm điểm.`,
                candidateName: targetCand.fullName,
              });
              return;
            }
            const targetJob = store.jobs.find((j) => j.id === targetCand.jobId) ?? selectedJob;
            const defaultScores = Object.fromEntries(
              targetJob.criteria.map((c) => [c.id, 3.0]),
            ) as Record<number, number>;
            const selectedPanel = availableInterviewers.filter((u) =>
              scheduleInterviewerIds.includes(u.id),
            );
            const panelIds =
              selectedPanel.length > 0
                ? selectedPanel.map((p) => p.id)
                : availableInterviewers.slice(0, 2).map((p) => p.id);
            const ts = nowFormatted();

            if (backendOnline && getAccessToken()) {
              void atsApi
                .scheduleInterview(scheduleTargetId, {
                  scheduledAt: formatScheduleIso(scheduleDateTime),
                  durationMinutes: scheduleDuration,
                  meetingLink: scheduleLink,
                  location: 'Phòng họp trực tuyến / Công ty',
                  interviewerIds: panelIds,
                })
                .then(async () => {
                  const orderedFlow = targetJob.stages
                    .filter((s) => s.enabled && s.code !== 'REJECTED')
                    .sort((a, b) => a.order - b.order);
                  const currIdx = orderedFlow.findIndex((s) => s.code === targetCand.stageCode);
                  const nextExpected = currIdx >= 0 ? orderedFlow[currIdx + 1] : undefined;
                  if (nextExpected?.code === 'INTERVIEW') {
                    await atsApi.transitionStage(scheduleTargetId, {
                      toStageId: nextExpected.id,
                      note: `Xếp lịch phỏng vấn (${scheduleDateTime})`,
                    });
                  }
                  await syncFromBackend();
                })
                .catch((err) => showBackendGuardError(err, targetCand.fullName));
            }

            setStore((prev) => ({
              ...prev,
              candidates: prev.candidates.map((c) =>
                c.id === scheduleTargetId
                  ? {
                      ...c,
                      interviewScheduledAt: scheduleDateTime,
                      interviewDurationMinutes: scheduleDuration,
                      meetingLink: scheduleLink,
                      stageCode: 'INTERVIEW',
                      sheets: selectedPanel.map((p) => {
                        const existing = c.sheets.find((s) => s.interviewerId === p.id);
                        return (
                          existing ?? {
                            interviewerId: p.id,
                            interviewerName: p.fullName,
                            interviewerEmail: p.email,
                            submitted: false,
                            recommendation: 'HIRE',
                            comment: '',
                            scores: { ...defaultScores },
                            criterionComments: {},
                          }
                        );
                      }),
                      logs: [
                        ...c.logs,
                        {
                          id: Date.now(),
                          fromStageCode: c.stageCode,
                          toStageCode: 'INTERVIEW',
                          actorName: currentUser.fullName,
                          actorRole: currentUser.role,
                          note: `Xếp lịch phỏng vấn .ics (${scheduleDateTime}) với hội đồng ${selectedPanel.length} người`,
                          createdAt: ts,
                        },
                      ],
                    }
                  : c,
              ),
              emailOutbox: [
                {
                  id: Date.now() + 1,
                  sentAt: ts,
                  toEmails: [targetCand.email, ...selectedPanel.map((p) => p.email)],
                  subject: `[ATS Invite] Thư mời phỏng vấn — ${selectedJob.title} (${targetCand.fullName})`,
                  category: 'INTERVIEW_ICS',
                  bodyPreview: `Lịch phỏng vấn lúc ${scheduleDateTime} (${scheduleDuration} phút) tại ${scheduleLink}. Hội đồng: ${selectedPanel.map((p) => p.fullName).join(', ')}.`,
                  hasIcsAttachment: true,
                  candidateId: targetCand.id,
                },
                ...prev.emailOutbox,
              ],
            }));
            appendAudit(
              'SCHEDULE_INTERVIEW',
              `Xếp lịch phỏng vấn .ics cho ${targetCand.fullName} với ${selectedPanel.length} giám khảo`,
            );
            setScheduleTargetId(null);
          }}
          className="space-y-3.5 text-xs"
        >
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block font-bold text-slate-700">Thời gian phỏng vấn</label>
              <input
                type="text"
                required
                value={scheduleDateTime}
                onChange={(e) => setScheduleDateTime(e.target.value)}
                className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 font-mono"
              />
            </div>
            <div>
              <label className="block font-bold text-slate-700 mb-1">Thời lượng</label>
              <ModernSelect<number>
                value={scheduleDuration}
                onChange={(val) => setScheduleDuration(Number(val))}
                options={[
                  { value: 30, label: '30 phút' },
                  { value: 45, label: '45 phút' },
                  { value: 60, label: '60 phút' },
                  { value: 90, label: '90 phút' },
                ]}
                className="w-full mt-1"
                triggerClassName="w-full rounded-2xl py-2 font-mono font-bold"
              />
            </div>
          </div>

          <div>
            <label className="block font-bold text-slate-700">
              Đường dẫn phòng họp (Google Meet / MS Teams)
            </label>
            <input
              type="text"
              required
              value={scheduleLink}
              onChange={(e) => setScheduleLink(e.target.value)}
              className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 font-mono"
            />
          </div>

          <div>
            <label className="block font-bold text-slate-700">
              Chọn Hội đồng Phỏng vấn (tối đa 5 giám khảo):
            </label>
            <div className="mt-1.5 space-y-1.5 rounded-xl border border-slate-200 bg-slate-50 p-3">
              {availableInterviewers.map((iv) => {
                const checked = scheduleInterviewerIds.includes(iv.id);
                return (
                  <label
                    key={iv.id}
                    className="flex cursor-pointer items-center justify-between rounded-lg bg-white px-3 py-2 shadow-2xs"
                  >
                    <div className="flex items-center gap-2">
                      <input
                        type="checkbox"
                        checked={checked}
                        onChange={(e) => {
                          if (e.target.checked) {
                            setScheduleInterviewerIds((prev) => [...prev, iv.id]);
                          } else {
                            setScheduleInterviewerIds((prev) =>
                              prev.filter((id) => id !== iv.id),
                            );
                          }
                        }}
                      />
                      <span className="font-bold text-slate-900">{iv.fullName}</span>
                    </div>
                    <span className="font-mono text-[11px] text-slate-500">
                      {iv.role} · {iv.email}
                    </span>
                  </label>
                );
              })}
            </div>
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setScheduleTargetId(null)}
              className="cursor-pointer rounded-xl border border-slate-200 px-4 py-2 font-semibold text-slate-600"
            >
              Hủy
            </button>
            <button
              type="submit"
              className="cursor-pointer rounded-xl bg-blue-600 px-4 py-2 font-bold text-white shadow-md hover:bg-blue-700"
            >
              Lưu Lịch, Gửi .ics & Chuyển Sang INTERVIEW
            </button>
          </div>
        </form>
      </AnimatedSpringDialog>

      {/* CALIBRATION RESOLUTION MODAL (S4.16) */}
      <AnimatedSpringDialog
        open={calibrationTargetId !== null}
        onOpenChange={(open) => !open && setCalibrationTargetId(null)}
        title="Ghi Biên Bản Họp Hiệu Chuẩn Điểm Hội Đồng"
        subtitle="Giải quyết cảnh báo chênh lệch điểm để mở khóa chuyển sang vòng Đề nghị nhận việc (tối thiểu 10 ký tự)"
      >
        <form
          onSubmit={(e) => {
            e.preventDefault();
            if (calibrationTargetId === null) return;
            if (calibrationInput.trim().length < 10) {
              setCalibrationTargetId(null);
              setViolation({
                open: true,
                code: 'CALIB_NOTE_TOO_SHORT',
                message: 'Biên bản họp hiệu chuẩn bắt buộc phải có tối thiểu 10 ký tự.',
              });
              return;
            }
            const ts = nowFormatted();
            const calibCand = store.candidates.find((c) => c.id === calibrationTargetId);
            if (backendOnline && getAccessToken()) {
              void atsApi
                .submitCalibration(calibrationTargetId, calibrationInput.trim())
                .then(() => syncFromBackend())
                .catch((err) => showBackendGuardError(err, calibCand?.fullName));
            }

            setStore((prev) => ({
              ...prev,
              candidates: prev.candidates.map((c) =>
                c.id === calibrationTargetId
                  ? {
                      ...c,
                      calibrated: true,
                      calibrationNote: calibrationInput.trim(),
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
                          note: `[Biên bản hiệu chuẩn] ${calibrationInput.trim()}`,
                          createdAt: ts,
                        },
                      ],
                    }
                  : c,
              ),
            }));
            appendAudit(
              'CALIBRATION_RESOLVED',
              `Ghi biên bản hiệu chuẩn: "${calibrationInput.trim()}"`,
            );
            setCalibrationTargetId(null);
          }}
          className="space-y-3.5 text-xs"
        >
          <div>
            <label className="block font-semibold text-slate-700">
              Nội dung thống nhất của Hội đồng tuyển dụng (tối thiểu 10 ký tự)
            </label>
            <textarea
              rows={3}
              value={calibrationInput}
              onChange={(e) => setCalibrationInput(e.target.value)}
              placeholder="Ví dụ: Hai giám khảo đã thảo luận lại tiêu chí Giải quyết vấn đề và thống nhất ứng viên đạt yêu cầu vào vòng Offer..."
              className="mt-1 w-full rounded-xl border border-slate-200 p-3 text-xs focus:border-blue-600 focus:outline-none"
            />
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setCalibrationTargetId(null)}
              className="cursor-pointer rounded-xl border border-slate-200 px-4 py-2 font-semibold text-slate-600"
            >
              Đóng
            </button>
            <button
              type="submit"
              className="cursor-pointer rounded-xl bg-emerald-600 px-4 py-2 font-bold text-white shadow-md hover:bg-emerald-700"
            >
              Xác Nhận Đã Hiệu Chuẩn
            </button>
          </div>
        </form>
      </AnimatedSpringDialog>

      {/* REJECTION REASON MODAL (S3.10) */}
      <AnimatedSpringDialog
        open={rejectTargetId !== null}
        onOpenChange={(open) => !open && setRejectTargetId(null)}
        title="Xác Nhận Loại Hồ Sơ Ứng Viên"
        subtitle="Vui lòng nhập rõ lý do trước khi chuyển ứng viên sang trạng thái Không đạt."
      >
        <form
          onSubmit={(e) => {
            e.preventDefault();
            if (rejectTargetId === null) return;
            const targetCand = store.candidates.find((c) => c.id === rejectTargetId);
            if (!rejectReasonInput.trim()) {
              setRejectTargetId(null);
              if (targetCand) {
                setViolation({
                  open: true,
                  code: 'GUARD_REJECT_REASON_REQUIRED',
                  message: `Bắt buộc phải nhập lý do khi chuyển ứng viên "${targetCand.fullName}" sang trạng thái Loại hồ sơ.`,
                  candidateName: targetCand.fullName,
                  fromStageName: targetCand.stageCode,
                  toStageName: 'REJECTED',
                });
              }
              return;
            }
            const ts = nowFormatted();
            if (backendOnline && getAccessToken() && targetCand) {
              const candJob = store.jobs.find((j) => j.id === targetCand.jobId) ?? selectedJob;
              const rejectedStage = candJob.stages.find((s) => s.code === 'REJECTED');
              if (rejectedStage) {
                void atsApi
                  .transitionStage(rejectTargetId, {
                    toStageId: rejectedStage.id,
                    note: rejectReasonInput.trim(),
                  })
                  .then(() => syncFromBackend())
                  .catch((err) => showBackendGuardError(err, targetCand.fullName));
              }
            }

            setStore((prev) => ({
              ...prev,
              candidates: prev.candidates.map((c) =>
                c.id === rejectTargetId
                  ? {
                      ...c,
                      stageCode: 'REJECTED',
                      rejectReason: rejectReasonInput.trim(),
                      logs: [
                        ...c.logs,
                        {
                          id: Date.now(),
                          fromStageCode: c.stageCode,
                          toStageCode: 'REJECTED',
                          actorName: currentUser.fullName,
                          actorRole: currentUser.role,
                          note: `Loại hồ sơ: "${rejectReasonInput.trim()}"`,
                          createdAt: ts,
                        },
                      ],
                    }
                  : c,
              ),
            }));
            if (targetCand) {
              appendAudit(
                'STAGE_REJECT',
                `Loại hồ sơ ${targetCand.fullName}: "${rejectReasonInput.trim()}"`,
              );
            }
            setRejectTargetId(null);
          }}
          className="space-y-3.5 text-xs"
        >
          <div>
            <label className="block font-semibold text-slate-700">
              Lý do loại hồ sơ (bắt buộc)
            </label>
            <textarea
              rows={3}
              value={rejectReasonInput}
              onChange={(e) => setRejectReasonInput(e.target.value)}
              placeholder="Ví dụ: Chưa đáp ứng yêu cầu kinh nghiệm thiết kế hệ thống phân tán..."
              className="mt-1 w-full rounded-xl border border-slate-200 p-3 text-xs focus:border-red-600 focus:outline-none"
            />
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setRejectTargetId(null)}
              className="cursor-pointer rounded-xl border border-slate-200 px-4 py-2 font-semibold text-slate-600"
            >
              Hủy
            </button>
            <button
              type="submit"
              className="cursor-pointer rounded-xl bg-red-600 px-4 py-2 font-bold text-white shadow-md hover:bg-red-700"
            >
              Xác Nhận Chuyển Sang REJECTED
            </button>
          </div>
        </form>
      </AnimatedSpringDialog>
    </div>
  );
}

export default App;
