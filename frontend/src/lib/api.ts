import axios, { AxiosError } from 'axios';
import { resolveGuardMessage } from '@/lib/errors';

const ACCESS_TOKEN_KEY = 'ats_access_token_v1';

export interface BackendErrorPayload {
  statusCode?: number;
  code?: string;
  message?: string;
  details?: Record<string, unknown>;
}

/**
 * Axios Client chuẩn hóa cho toàn bộ 5 Portal (Spec 005 — Plan Phase 5 / T051).
 * Proxy `/api` và `/uploads` được cấu hình sẵn trong `frontend/vite.config.mjs` -> `http://localhost:3000`.
 */
export const apiClient = axios.create({
  baseURL: '/api',
  timeout: 12_000,
});

export function getAccessToken(): string | null {
  try {
    return localStorage.getItem(ACCESS_TOKEN_KEY);
  } catch {
    return null;
  }
}

export function setAccessToken(token: string | null) {
  try {
    if (token) {
      localStorage.setItem(ACCESS_TOKEN_KEY, token);
    } else {
      localStorage.removeItem(ACCESS_TOKEN_KEY);
    }
  } catch {
    // ignore storage errors
  }
}

apiClient.interceptors.request.use((config) => {
  const token = getAccessToken();
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

/**
 * Chuyển đổi lỗi từ Backend (`DomainExceptionFilter`) thành object hiển thị chuẩn cho `GuardAlertDialog`.
 */
export function extractApiError(error: unknown) {
  const axiosErr = error as AxiosError<BackendErrorPayload>;
  const data = axiosErr?.response?.data;
  const code = data?.code;
  const mapped = resolveGuardMessage(code, data?.message || axiosErr?.message);
  return {
    statusCode: axiosErr?.response?.status ?? data?.statusCode ?? 500,
    code: code ?? 'UNKNOWN_ERROR',
    title: mapped.title,
    description: mapped.description,
    rawMessage: data?.message ?? axiosErr?.message ?? '',
    details: data?.details,
  };
}

/**
 * Tập hợp API Contracts đồng bộ 100% với NestJS Backend Modules (001–005).
 */
export const atsApi = {
  // 001 — Auth & IAM
  async checkHealth(): Promise<boolean> {
    try {
      await apiClient.get('/public/jobs', { timeout: 2500 });
      return true;
    } catch {
      return false;
    }
  },
  login: (payload: { email: string; password: string }) =>
    apiClient.post('/auth/login', payload).then((r) => r.data),
  register: (payload: {
    fullName: string;
    email: string;
    phone?: string;
    password: string;
    role?: string;
    departmentId?: number | null;
  }) => apiClient.post('/auth/register', payload).then((r) => r.data),
  me: () => apiClient.get('/auth/me').then((r) => r.data),
  listUsers: (role?: string) =>
    apiClient.get('/users', { params: role ? { role } : undefined }).then((r) => r.data),
  createUser: (payload: {
    email: string;
    fullName: string;
    password: string;
    role: string;
    departmentId?: number | null;
  }) => apiClient.post('/users', payload).then((r) => r.data),
  updateUserStatus: (id: number, status: 'ACTIVE' | 'INACTIVE') =>
    apiClient.patch(`/users/${id}/status`, { status }).then((r) => r.data),
  updateUserRole: (id: number, role: string, departmentId?: number | null) =>
    apiClient.patch(`/users/${id}/role`, { role, departmentId }).then((r) => r.data),
  listDepartments: () => apiClient.get('/departments').then((r) => r.data),
  createDepartment: (payload: { name: string; managerId?: number | null }) =>
    apiClient.post('/departments', payload).then((r) => r.data),
  updateDepartment: (id: number, payload: { name?: string; managerId?: number | null }) =>
    apiClient.patch(`/departments/${id}`, payload).then((r) => r.data),

  // 002 — Requisitions & Jobs
  listRequisitions: () => apiClient.get('/requisitions').then((r) => r.data),
  createRequisition: (payload: { title: string; headcount: number; departmentId?: number }) =>
    apiClient.post('/requisitions', payload).then((r) => r.data),
  decideRequisition: (id: number, payload: { decision: 'APPROVED' | 'REJECTED'; note?: string }) =>
    apiClient.patch(`/requisitions/${id}/decision`, payload).then((r) => r.data),
  listJobs: (status?: string) =>
    apiClient.get('/jobs', { params: status ? { status } : undefined }).then((r) => r.data),
  getJob: (id: number) => apiClient.get(`/jobs/${id}`).then((r) => r.data),
  createJob: (payload: {
    requisitionId: number;
    title?: string;
    description: string;
    requirements: string;
    salaryRange?: string;
    passScoreThreshold?: number;
  }) => apiClient.post('/jobs', payload).then((r) => r.data),
  updateJob: (id: number, payload: Record<string, unknown>) =>
    apiClient.patch(`/jobs/${id}`, payload).then((r) => r.data),
  putJobStages: (
    id: number,
    stages: Array<{ stageCode: string; enabled: boolean; stageName: string }>,
  ) => apiClient.put(`/jobs/${id}/stages`, { stages }).then((r) => r.data),
  putJobCriteria: (
    id: number,
    criteria: Array<{ criteriaName: string; weightPercent: number; isKnockout: boolean }>,
  ) => apiClient.put(`/jobs/${id}/criteria`, { criteria }).then((r) => r.data),
  publishJob: (id: number) => apiClient.patch(`/jobs/${id}/publish`).then((r) => r.data),
  closeJob: (id: number) => apiClient.patch(`/jobs/${id}/close`).then((r) => r.data),

  // 002 & 003 — Public Career & Tracking
  listPublicJobs: () => apiClient.get('/public/jobs').then((r) => r.data),
  getPublicJob: (id: number) => apiClient.get(`/public/jobs/${id}`).then((r) => r.data),
  applyToJob: (jobId: number, formData: FormData) =>
    apiClient
      .post(`/public/jobs/${jobId}/apply`, formData, {
        headers: { 'Content-Type': 'multipart/form-data' },
      })
      .then((r) => r.data),
  trackByToken: (token: string) => apiClient.get(`/public/track/${token}`).then((r) => r.data),

  // 003 — Kanban, Applications & Interviews
  getKanban: (jobId: number) => apiClient.get(`/jobs/${jobId}/kanban`).then((r) => r.data),
  getApplicationDetail: (id: number) => apiClient.get(`/applications/${id}`).then((r) => r.data),
  getApplicationResume: (id: number) =>
    apiClient.get(`/applications/${id}/resume`).then((r) => r.data),
  reviewCv: (
    id: number,
    payload: {
      decision: 'QUALIFIED' | 'HOLD' | 'REJECT';
      fitScore: number;
      matchedSkills?: string[];
      missingSkills?: string[];
      note?: string;
    },
  ) => apiClient.patch(`/applications/${id}/cv-review`, payload).then((r) => r.data),
  transitionStage: (id: number, payload: { toStageId: number; note?: string }) =>
    apiClient.patch(`/applications/${id}/stage`, payload).then((r) => r.data),
  scheduleInterview: (
    applicationId: number,
    payload: {
      scheduledAt: string;
      durationMinutes: number;
      meetingLink?: string;
      location?: string;
      interviewerIds: number[];
    },
  ) => apiClient.post(`/applications/${applicationId}/interviews`, payload).then((r) => r.data),
  cancelInterview: (interviewId: number) =>
    apiClient.patch(`/interviews/${interviewId}/cancel`).then((r) => r.data),
  listMyInterviews: () => apiClient.get('/interviews/mine').then((r) => r.data),
  approveOffer: (applicationId: number) =>
    apiClient.patch(`/applications/${applicationId}/offer-approval`).then((r) => r.data),

  // 004 — Evaluation & Calibration
  submitEvaluation: (
    interviewId: number,
    payload: {
      recommendation: string;
      overallComment?: string;
      scores: Array<{ criteriaId: number; score: number; comment?: string }>;
    },
  ) => apiClient.post(`/interviews/${interviewId}/evaluations`, payload).then((r) => r.data),
  getEvaluations: (applicationId: number) =>
    apiClient.get(`/applications/${applicationId}/evaluations`).then((r) => r.data),
  submitCalibration: (applicationId: number, note: string) =>
    apiClient.post(`/applications/${applicationId}/calibration`, { note }).then((r) => r.data),
  getJobComparison: (jobId: number) =>
    apiClient.get(`/jobs/${jobId}/comparison`).then((r) => r.data),

  // 005 — Analytics
  getFunnelAnalytics: (params?: { jobId?: number; departmentId?: number }) =>
    apiClient.get('/analytics/funnel', { params }).then((r) => r.data),
  getTimeToHireAnalytics: (params?: { jobId?: number; departmentId?: number }) =>
    apiClient.get('/analytics/time-to-hire', { params }).then((r) => r.data),
};

