import {
  ApplicationStatus,
  InterviewStatus,
  JobStatus,
  RequisitionStatus,
  Role,
  StageCode,
  UserStatus,
} from '@prisma/client';
import * as fs from 'fs';
import * as path from 'path';
import { CandidateService } from '../candidate/candidate.module';
import { PipelineController, PipelineService } from './pipeline.module';

describe('Spec 003 — Apply, Deduplication, State Machine Guards & Concurrency (S3.1–S3.22)', () => {
  function createMockPipelineEnv(initialHeadcount = 2) {
    const requisition = {
      id: 1,
      title: 'Backend Engineer',
      departmentId: 1,
      headcount: initialHeadcount,
      filledCount: 0,
      status: RequisitionStatus.APPROVED,
    };
    const stages = [
      { id: 1, jobId: 1, stageCode: StageCode.APPLIED, stageName: 'Ứng tuyển', stageOrder: 1 },
      { id: 2, jobId: 1, stageCode: StageCode.SCREENING, stageName: 'Sàng lọc', stageOrder: 2 },
      { id: 3, jobId: 1, stageCode: StageCode.INTERVIEW, stageName: 'Phỏng vấn', stageOrder: 4 },
      { id: 4, jobId: 1, stageCode: StageCode.OFFER, stageName: 'Đề nghị', stageOrder: 5 },
      { id: 5, jobId: 1, stageCode: StageCode.HIRED, stageName: 'Trúng tuyển', stageOrder: 6 },
      { id: 99, jobId: 1, stageCode: StageCode.REJECTED, stageName: 'Loại', stageOrder: 99 },
    ];
    const job = {
      id: 1,
      requisitionId: 1,
      title: 'Backend Engineer',
      status: JobStatus.PUBLISHED,
      passScoreThreshold: 3.5,
      requisition: { ...requisition, department: { id: 1, name: 'Engineering' } },
      stages,
      criteria: [],
    };

    const candidates: any[] = [];
    const applications: any[] = [];
    const interviews: any[] = [];
    const logs: any[] = [];
    const rawQueries: string[] = [];
    const users: any[] = [
      { id: 1, role: Role.ADMIN, status: UserStatus.ACTIVE },
      { id: 2, role: Role.HIRING_MANAGER, status: UserStatus.ACTIVE },
      { id: 3, role: Role.HR, status: UserStatus.ACTIVE },
      { id: 4, role: Role.INTERVIEWER, status: UserStatus.ACTIVE },
      { id: 5, role: Role.INTERVIEWER, status: UserStatus.ACTIVE },
      { id: 6, role: Role.INTERVIEWER, status: UserStatus.INACTIVE },
      { id: 7, role: Role.CANDIDATE, status: UserStatus.ACTIVE },
    ];

    const prisma: any = {
      user: {
        findMany: jest.fn(async ({ where }: any) => {
          const ids: number[] = where?.id?.in ?? [];
          const allowedRoles: Role[] | undefined = where?.role?.in;
          return users.filter(
            (u) =>
              ids.includes(u.id) &&
              (!where?.status || u.status === where.status) &&
              (!allowedRoles || allowedRoles.includes(u.role)),
          );
        }),
      },
      job: {
        findUnique: jest.fn(async ({ where }: any) => {
          if (where.id !== 1) return null;
          return { ...job, requisition: { ...requisition, department: { id: 1, name: 'Engineering' } }, stages };
        }),
        update: jest.fn(async ({ data }: any) => {
          Object.assign(job, data);
          return job;
        }),
      },
      jobRequisition: {
        findUniqueOrThrow: jest.fn(async () => requisition),
        update: jest.fn(async ({ data }: any) => {
          Object.assign(requisition, data);
          return requisition;
        }),
      },
      candidate: {
        findUnique: jest.fn(async ({ where }: any) =>
          candidates.find((c) => c.email === where.email) ?? null,
        ),
        findFirst: jest.fn(async ({ where }: any) =>
          candidates.find((c) => c.phone === where.phone) ?? null,
        ),
        create: jest.fn(async ({ data }: any) => {
          const c = { id: candidates.length + 1, ...data };
          candidates.push(c);
          return c;
        }),
        update: jest.fn(async ({ where, data }: any) => {
          const c = candidates.find((item) => item.id === where.id);
          Object.assign(c, data);
          return c;
        }),
      },
      application: {
        findUnique: jest.fn(async ({ where }: any) => {
          let app = null;
          if (where.id) app = applications.find((a) => a.id === where.id) ?? null;
          if (where.trackingToken)
            app = applications.find((a) => a.trackingToken === where.trackingToken) ?? null;
          if (where.jobId_candidateId) {
            app =
              applications.find(
                (a) =>
                  a.jobId === where.jobId_candidateId.jobId &&
                  a.candidateId === where.jobId_candidateId.candidateId,
              ) ?? null;
          }
          if (!app) return null;
          const cand = candidates.find((c) => c.id === app.candidateId);
          const currentStage = stages.find((s) => s.id === app.currentStageId);
          const activeIvs = interviews.filter(
            (iv) => iv.applicationId === app.id && iv.status !== InterviewStatus.CANCELLED,
          );
          return {
            ...app,
            candidate: cand,
            currentStage,
            job: { ...job, requisition: { ...requisition, department: { id: 1, name: 'Engineering' } }, stages },
            interviews: activeIvs,
          };
        }),
        findMany: jest.fn(async ({ where }: any) => {
          return applications
            .filter(
              (a) =>
                (where?.jobId ? a.jobId === where.jobId : true) &&
                (where?.status ? a.status === where.status : true) &&
                (where?.id?.not ? a.id !== where.id.not : true),
            )
            .map((a) => {
              const cand = candidates.find((c) => c.id === a.candidateId);
              const candAppCount = applications.filter((x) => x.candidateId === a.candidateId).length;
              const currentStage = stages.find((s) => s.id === a.currentStageId);
              const activeIvs = interviews.filter(
                (iv) => iv.applicationId === a.id && iv.status !== InterviewStatus.CANCELLED,
              );
              return {
                ...a,
                candidate: cand ? { ...cand, _count: { applications: candAppCount } } : null,
                currentStage,
                offerApprover: null,
                calibrator: null,
                interviews: activeIvs,
              };
            });
        }),
        create: jest.fn(async ({ data }: any) => {
          const app = {
            id: applications.length + 1,
            trackingToken: `token-${applications.length + 1}`,
            overallScore: null,
            hasVarianceAlert: false,
            isDisqualified: false,
            calibratedAt: null,
            calibrationNote: null,
            offerApprovedBy: null,
            appliedAt: new Date(),
            ...data,
          };
          applications.push(app);
          return app;
        }),
        update: jest.fn(async ({ where, data }: any) => {
          const app = applications.find((a) => a.id === where.id);
          Object.assign(app, data);
          return app;
        }),
        updateMany: jest.fn(async ({ where, data }: any) => {
          for (const a of applications) {
            if (where.id.in.includes(a.id)) Object.assign(a, data);
          }
        }),
      },
      applicationLog: {
        create: jest.fn(async ({ data }: any) => {
          logs.push(data);
          return data;
        }),
        createMany: jest.fn(async ({ data }: any) => {
          logs.push(...data);
        }),
      },
      interview: {
        create: jest.fn(async ({ data }: any) => {
          const iv = {
            id: interviews.length + 1,
            applicationId: data.applicationId,
            stageId: data.stageId,
            scheduledAt: data.scheduledAt,
            durationMinutes: data.durationMinutes,
            meetingLink: data.meetingLink,
            location: data.location,
            status: data.status,
            participants: data.participants.create.map((p: any) => ({
              interviewerId: p.interviewerId,
              hasSubmittedScorecard: false,
              interviewer: { id: p.interviewerId, fullName: 'Giám khảo', email: 'int@ats.local' },
            })),
          };
          interviews.push(iv);
          return iv;
        }),
        findUnique: jest.fn(async ({ where }: any) =>
          interviews.find((iv) => iv.id === where.id) ?? null,
        ),
        update: jest.fn(async ({ where, data }: any) => {
          const iv = interviews.find((item) => item.id === where.id);
          Object.assign(iv, data);
          return iv;
        }),
      },
      $queryRaw: jest.fn(async (strings: TemplateStringsArray, ...values: unknown[]) => {
        const sql = strings.reduce((acc, part, idx) => acc + part + (idx < values.length ? String(values[idx]) : ''), '');
        rawQueries.push(sql.replace(/\s+/g, ' ').trim());
        return [{ id: values[0] ?? 1 }];
      }),
      $executeRaw: jest.fn(async () => {
        if (requisition.filledCount < requisition.headcount) {
          requisition.filledCount += 1;
          return 1;
        }
        return 0;
      }),
      $transaction: jest.fn(async (cb: any) => cb(prisma)),
    };

    const mail: any = { sendInterviewInvite: jest.fn(async () => undefined) };
    const auditRecords: any[] = [];
    const audit: any = {
      record: jest.fn(async (entry: any) => {
        auditRecords.push(entry);
      }),
    };
    const candidateService = new CandidateService(prisma);
    const pipelineService = new (PipelineService as any)(prisma, mail, audit) as PipelineService;

    return {
      candidateService,
      pipelineService,
      prisma,
      requisition,
      job,
      candidates,
      applications,
      interviews,
      logs,
      auditRecords,
      rawQueries,
    };
  }

  const hrActor = {
    id: 3,
    email: 'hr@ats.local',
    fullName: 'Lê Thu Hà',
    role: Role.HR,
    departmentId: 2,
  };

  const hmActor = {
    id: 2,
    email: 'hm@ats.local',
    fullName: 'Trần Minh Quân',
    role: Role.HIRING_MANAGER,
    departmentId: 1,
  };

  it('S3.1, S3.4, S3.5, S3.6, S3.7: Nộp đơn, quét trùng Email/SĐT, chặn nộp trùng cùng Job và giữ nguyên snapshot CV cũ', async () => {
    const { candidateService, applications } = createMockPipelineEnv();

    const first = await candidateService.applyToJob(1, {
      fullName: 'Nguyễn Văn An',
      email: 'An.Nguyen@Mail.com',
      phone: '0912345678',
      resumeUrl: '/uploads/cv-v1.pdf',
    });
    expect(first.isDuplicateCandidate).toBe(false);
    expect(applications[0].resumeUrl).toBe('/uploads/cv-v1.pdf');

    // S3.6: Nộp lại cùng Job 1 với email khác hoa/thường -> bị chặn APPLY_DUPLICATE_JOB
    await expect(
      candidateService.applyToJob(1, {
        fullName: 'Nguyễn Văn An',
        email: ' an.nguyen@mail.com ',
        phone: '+84 912-345-678',
        resumeUrl: '/uploads/cv-v2.pdf',
      }),
    ).rejects.toMatchObject({ code: 'APPLY_DUPLICATE_JOB', status: 409 });
  });

  it('S3.8–S3.21: Thực thi đầy đủ State Machine Guards, lịch phỏng vấn, duyệt Offer và tự động đóng Job khi đủ định biên', async () => {
    const { candidateService, pipelineService, applications, interviews, job, requisition } =
      createMockPipelineEnv(1);

    const a1 = await candidateService.applyToJob(1, {
      fullName: 'Ứng viên 1',
      email: 'u1@mail.com',
      phone: '0900000001',
      resumeUrl: '/uploads/u1.pdf',
    });
    const a2 = await candidateService.applyToJob(1, {
      fullName: 'Ứng viên 2',
      email: 'u2@mail.com',
      phone: '0900000002',
      resumeUrl: '/uploads/u2.pdf',
    });

    // S3.9: Nhảy cóc từ APPLIED (1) sang INTERVIEW (3) -> chặn GUARD_NOT_NEXT_STAGE
    await expect(
      pipelineService.transitionStage(a1.applicationId, 3, hrActor),
    ).rejects.toMatchObject({ code: 'GUARD_NOT_NEXT_STAGE' });

    // S3.8: APPLIED (1) -> SCREENING (2) thành công
    await pipelineService.transitionStage(a1.applicationId, 2, hrActor);

    // S3.12: SCREENING (2) -> INTERVIEW (3) khi chưa có lịch -> chặn GUARD_INTERVIEW_REQUIRED
    await expect(
      pipelineService.transitionStage(a1.applicationId, 3, hrActor),
    ).rejects.toMatchObject({ code: 'GUARD_INTERVIEW_REQUIRED' });

    // S3.13: Tạo lịch phỏng vấn rồi chuyển sang INTERVIEW (3)
    await pipelineService.scheduleInterview(a1.applicationId, {
      scheduledAt: new Date(Date.now() + 86_400_000).toISOString(),
      durationMinutes: 60,
      meetingLink: 'https://meet.google.com/abc',
      interviewerIds: [4, 5],
    });
    await pipelineService.transitionStage(a1.applicationId, 3, hrActor);

    // S3.15: Chưa nộp đủ phiếu -> chặn sang OFFER (4)
    await expect(
      pipelineService.transitionStage(a1.applicationId, 4, hrActor),
    ).rejects.toMatchObject({ code: 'GUARD_SCORECARDS_INCOMPLETE' });

    // Giả lập hội đồng đã nộp đủ phiếu, điểm 4.20 >= 3.50
    interviews[0].participants.forEach((p: any) => {
      p.hasSubmittedScorecard = true;
    });
    applications[0].overallScore = 4.2;
    await pipelineService.transitionStage(a1.applicationId, 4, hrActor);

    // S3.19: Chưa được HM duyệt Offer -> chặn sang HIRED (5)
    await expect(
      pipelineService.transitionStage(a1.applicationId, 5, hrActor),
    ).rejects.toMatchObject({ code: 'GUARD_OFFER_NOT_APPROVED' });

    // S3.20 & S3.21: HM duyệt Offer -> HR chốt HIRED -> đủ định biên 1/1 -> tự động đóng Job & chuyển đơn a2 sang REJECTED
    await pipelineService.approveOffer(a1.applicationId, hmActor);
    const hireRes = await pipelineService.transitionStage(a1.applicationId, 5, hrActor);

    expect(hireRes.jobAutoClosed).toBe(true);
    expect(job.status).toBe(JobStatus.CLOSED);
    expect(requisition.status).toBe(RequisitionStatus.CLOSED);
    expect(applications[1].status).toBe(ApplicationStatus.REJECTED);
  });

  it('S3.23–S3.25: Lưu thẩm định CV có cấu trúc (bước 0.5), chặn điểm sai và yêu cầu lý do khi REJECT', async () => {
    const { candidateService, pipelineService, applications, logs } = createMockPipelineEnv(2);

    const app = await candidateService.applyToJob(1, {
      fullName: 'Phạm Minh Khoa',
      email: 'khoa.pham@mail.com',
      phone: '0908887776',
      resumeUrl: '/uploads/khoa-cv.pdf',
    });

    // S3.25a: Điểm không đúng bước 0.5 -> EVAL_INVALID_SCORE
    await expect(
      pipelineService.reviewCv(app.applicationId, hrActor, {
        decision: 'QUALIFIED',
        fitScore: 4.3,
      }),
    ).rejects.toMatchObject({ code: 'EVAL_INVALID_SCORE' });

    // S3.25b: REJECT không có lý do đủ dài -> GUARD_REJECT_REASON_REQUIRED
    await expect(
      pipelineService.reviewCv(app.applicationId, hrActor, {
        decision: 'REJECT',
        fitScore: 1.5,
        note: 'No',
      }),
    ).rejects.toMatchObject({ code: 'GUARD_REJECT_REASON_REQUIRED' });

    // S3.23: Thẩm định CV hợp lệ -> lưu cvReviewJson & ghi application_logs
    const res = await pipelineService.reviewCv(app.applicationId, hrActor, {
      decision: 'QUALIFIED',
      fitScore: 4.5,
      matchedSkills: ['NestJS', 'PostgreSQL'],
      missingSkills: ['Kubernetes'],
      note: 'Nắm vững ACID & modular architecture',
    });

    expect(res.cvReview.fitScore).toBe(4.5);
    expect(applications[0].cvReviewJson.decision).toBe('QUALIFIED');
    expect(logs.some((l) => String(l.note).includes('Thẩm định CV'))).toBe(true);
  });

  it('S3.22: Chạy 10 lần liên tiếp kiểm thử đồng thời 2 HR cùng chốt 2 ứng viên vào 1 chỗ trống cuối cùng — chỉ 1 thành công, không bao giờ tuyển lố', async () => {
    for (let run = 0; run < 10; run++) {
      const { candidateService, pipelineService, applications, requisition } =
        createMockPipelineEnv(1);

      const c1 = await candidateService.applyToJob(1, {
        fullName: 'Cand 1',
        email: 'c1@mail.com',
        resumeUrl: '/uploads/c1.pdf',
      });
      const c2 = await candidateService.applyToJob(1, {
        fullName: 'Cand 2',
        email: 'c2@mail.com',
        resumeUrl: '/uploads/c2.pdf',
      });

      // Đặt cả 2 ứng viên ở vòng OFFER (stageId = 4) đã được HM duyệt Offer
      applications[0].currentStageId = 4;
      applications[0].offerApprovedBy = 2;
      applications[1].currentStageId = 4;
      applications[1].offerApprovedBy = 2;

      const results = await Promise.allSettled([
        pipelineService.transitionStage(c1.applicationId, 5, hrActor),
        pipelineService.transitionStage(c2.applicationId, 5, hrActor),
      ]);

      const fulfilled = results.filter((r) => r.status === 'fulfilled');
      const rejected = results.filter((r) => r.status === 'rejected') as PromiseRejectedResult[];

      expect(fulfilled).toHaveLength(1);
      expect(rejected).toHaveLength(1);
      expect(rejected[0].reason.code).toBe('GUARD_HEADCOUNT_FULL');
      expect(requisition.filledCount).toBe(1);
    }
  });

  it('Task 4 OWASP/IDOR & Blind Lock F12: Khóa scope HM/Interviewer, ẩn lương với Interviewer, ẩn điểm F12 khi chưa nộp đủ phiếu, validate UUID & đồng nhất mô tả trackByToken', async () => {
    const { candidateService, pipelineService, applications, interviews } =
      createMockPipelineEnv(2);

    const a1 = await candidateService.applyToJob(1, {
      fullName: 'Ứng viên Blind',
      email: 'blind@dev.vn',
      resumeUrl: '/uploads/blind.pdf',
    });
    const a2 = await candidateService.applyToJob(1, {
      fullName: 'Ứng viên Khác',
      email: 'other@dev.vn',
      resumeUrl: '/uploads/other.pdf',
    });

    // Giả lập lịch phỏng vấn chỉ cho a1 với giám khảo [4, 5], mới 1/2 người nộp nhưng DB có dữ liệu nhạy cảm
    await pipelineService.scheduleInterview(a1.applicationId, {
      scheduledAt: '2027-01-10T09:00:00Z',
      durationMinutes: 60,
      interviewerIds: [4, 5],
    });
    interviews[0].participants[0].hasSubmittedScorecard = true;
    applications[0].overallScore = 4.25;
    applications[0].hasVarianceAlert = true;
    applications[0].isDisqualified = true;
    applications[0].offerSalary = '45.000.000 VNĐ';
    applications[0].trackingToken = '550e8400-e29b-41d4-a716-446655440000';
    applications[1].trackingToken = '660e8400-e29b-41d4-a716-446655440000';
    applications[1].currentStageId = 2; // SCREENING

    const hmOther = {
      id: 20,
      email: 'hm2@ats.local',
      fullName: 'HM Dept 2',
      role: Role.HIRING_MANAGER,
      departmentId: 2,
    };
    const hmNull = {
      id: 21,
      email: 'hm.null@ats.local',
      fullName: 'HM Null',
      role: Role.HIRING_MANAGER,
      departmentId: null,
    };
    const intInPanel = {
      id: 4,
      email: 'int1@ats.local',
      fullName: 'Int 1',
      role: Role.INTERVIEWER,
      departmentId: 1,
    };
    const intOutsider = {
      id: 99,
      email: 'int99@ats.local',
      fullName: 'Outsider',
      role: Role.INTERVIEWER,
      departmentId: 1,
    };

    // HM khác phòng & HM departmentId=null bị chặn 403 RBAC_SCOPE_DENIED
    await expect((pipelineService.getKanban as any)(1, hmOther)).rejects.toMatchObject({
      code: 'RBAC_SCOPE_DENIED',
      status: 403,
    });
    await expect((pipelineService.getKanban as any)(1, hmNull)).rejects.toMatchObject({
      code: 'RBAC_SCOPE_DENIED',
      status: 403,
    });
    await expect(
      (pipelineService.getApplicationDetail as any)(a1.applicationId, hmNull),
    ).rejects.toMatchObject({ code: 'RBAC_SCOPE_DENIED', status: 403 });

    // Blind Lock F12 trên Kanban cho HR: mới nộp 1/2 -> ép overallScore=null, hasVarianceAlert=false, isDisqualified=false
    const hrKanban = await (pipelineService.getKanban as any)(1, hrActor);
    const allHrCards = hrKanban.columns.flatMap((c: any) => c.cards);
    const blindCard = allHrCards.find((c: any) => c.id === a1.applicationId);
    expect(blindCard.overallScore).toBeNull();
    expect(blindCard.hasVarianceAlert).toBe(false);
    expect(blindCard.isDisqualified).toBe(false);

    // Blind Lock F12 trên Detail cho HR
    const hrDetailLocked = await (pipelineService.getApplicationDetail as any)(
      a1.applicationId,
      hrActor,
    );
    expect(hrDetailLocked.overallScore).toBeNull();
    expect(hrDetailLocked.hasVarianceAlert).toBe(false);
    expect(hrDetailLocked.isDisqualified).toBe(false);

    // Interviewer trong hội đồng chỉ thấy đơn a1 trên Kanban, không thấy a2 và bị lọc lương
    const intKanban = await (pipelineService.getKanban as any)(1, intInPanel);
    const intCards = intKanban.columns.flatMap((c: any) => c.cards);
    expect(intCards.map((c: any) => c.id)).toEqual([a1.applicationId]);

    const intDetail = await (pipelineService.getApplicationDetail as any)(
      a1.applicationId,
      intInPanel,
    );
    expect('offerSalary' in intDetail).toBe(false);

    // Interviewer ngoài hội đồng bị chặn 403 RBAC_SCOPE_DENIED
    await expect(
      (pipelineService.getApplicationDetail as any)(a1.applicationId, intOutsider),
    ).rejects.toMatchObject({ code: 'RBAC_SCOPE_DENIED', status: 403 });

    // trackByToken: token không phải UUID bị chặn 404 TRACK_NOT_FOUND trước khi query DB
    await expect(pipelineService.trackByToken('not-a-valid-uuid')).rejects.toMatchObject({
      code: 'TRACK_NOT_FOUND',
      status: 404,
    });

    // trackByToken: APPLIED và SCREENING trả mô tả đồng nhất (không lộ vòng nội bộ D15)
    const tApplied = await pipelineService.trackByToken('550e8400-e29b-41d4-a716-446655440000');
    const tScreening = await pipelineService.trackByToken('660e8400-e29b-41d4-a716-446655440000');
    expect(tApplied.publicStatus).toBe(tScreening.publicStatus);
    expect(tApplied.description).toBe(tScreening.description);
  });

  it('Task 5 CV Upload & Authenticated Stream: bắt buộc có CV, gắn Candidate.userId, chuyển P2002 thành 409, phân quyền stream CV & ghi audit CV_RESUME_VIEW', async () => {
    const { candidateService, pipelineService, prisma, candidates, applications, auditRecords } =
      createMockPipelineEnv(2);

    const candOwner = {
      id: 50,
      email: 'owner@dev.vn',
      fullName: 'Chủ Hồ Sơ',
      role: Role.CANDIDATE,
      departmentId: null,
    };
    const candOther = {
      id: 51,
      email: 'other@dev.vn',
      fullName: 'Ứng Viên Khác',
      role: Role.CANDIDATE,
      departmentId: null,
    };

    // Không có resumeUrl -> 400 APPLY_INVALID_FILE (không sinh URL giả sample-cv-*.pdf)
    await expect(
      candidateService.applyToJob(1, {
        fullName: 'No Resume',
        email: 'noresume@dev.vn',
      }),
    ).rejects.toMatchObject({ code: 'APPLY_INVALID_FILE', status: 400 });

    // Tạo file PDF thật tạm trong UPLOAD_DIR để test stream
    const uploadDir = path.resolve(process.cwd(), process.env.UPLOAD_DIR || './uploads');
    fs.mkdirSync(uploadDir, { recursive: true });
    const tempFile = `test-stream-${Date.now()}.pdf`;
    const tempAbs = path.join(uploadDir, tempFile);
    fs.writeFileSync(tempAbs, Buffer.from('%PDF-1.7\n%%EOF', 'ascii'));

    try {
      const applied = await (candidateService.applyToJob as any)(
        1,
        {
          fullName: 'Chủ Hồ Sơ',
          email: 'owner@dev.vn',
          phone: '0911222333',
          resumeUrl: `/uploads/${tempFile}`,
          resumeOriginalName: 'cv-goc.pdf',
          resumeMimeType: 'application/pdf',
        },
        candOwner,
      );

      expect(candidates[0].userId).toBe(candOwner.id);
      expect(applications[0].resumeOriginalName).toBe('cv-goc.pdf');
      expect(applications[0].resumeMimeType).toBe('application/pdf');

      // Prisma P2002 khi race condition nộp trùng -> 409 APPLY_DUPLICATE_JOB
      prisma.application.create.mockRejectedValueOnce({
        code: 'P2002',
        meta: { target: ['job_id', 'candidate_id'] },
      });
      await expect(
        (candidateService.applyToJob as any)(1, {
          fullName: 'Race Candidate',
          email: 'race@dev.vn',
          resumeUrl: `/uploads/${tempFile}`,
        }),
      ).rejects.toMatchObject({ code: 'APPLY_DUPLICATE_JOB', status: 409 });

      // Stream CV: Candidate khác bị chặn 403 RBAC_SCOPE_DENIED
      await expect(
        (pipelineService as any).getApplicationResumeFile(applied.applicationId, candOther),
      ).rejects.toMatchObject({ code: 'RBAC_SCOPE_DENIED', status: 403 });

      // Stream CV: Chính chủ Candidate xem được & ghi audit CV_RESUME_VIEW
      const fileInfo = await (pipelineService as any).getApplicationResumeFile(
        applied.applicationId,
        candOwner,
      );
      expect(fileInfo.absPath).toBe(tempAbs);
      expect(fileInfo.mimeType).toBe('application/pdf');
      expect(
        auditRecords.some(
          (r) =>
            r.action === 'CV_RESUME_VIEW' &&
            r.actorId === candOwner.id &&
            r.entityId === applied.applicationId,
        ),
      ).toBe(true);

      // Path traversal defense: ../../package.json -> basename chỉ tìm package.json trong UPLOAD_DIR -> 404
      applications[0].resumeUrl = '/uploads/../../package.json';
      await expect(
        (pipelineService as any).getApplicationResumeFile(applied.applicationId, hrActor),
      ).rejects.toMatchObject({ status: 404 });
    } finally {
      if (fs.existsSync(tempAbs)) fs.unlinkSync(tempAbs);
    }
  });

  it('Task 6 Concurrency & Validation: FOR UPDATE cho D01/D12/D13, validate lịch tương lai/duration/interviewer hợp lệ và chấp nhận CV .docx', async () => {
    const { candidateService, pipelineService, applications, rawQueries } =
      createMockPipelineEnv(1);

    const a1 = await candidateService.applyToJob(1, {
      fullName: 'Docx Candidate',
      email: 'docx@dev.vn',
      resumeUrl: '/uploads/resume.docx',
    });

    // Chuyển APPLIED -> SCREENING chấp nhận .docx và khóa hàng application FOR UPDATE
    await pipelineService.transitionStage(a1.applicationId, 2, hrActor);
    expect(
      rawQueries.some((q) => /SELECT id FROM applications WHERE id = 1 FOR UPDATE/i.test(q)),
    ).toBe(true);

    // scheduleInterview chặn thời gian quá khứ, duration <= 0, interviewer không hợp lệ (INACTIVE / CANDIDATE / HR / không tồn tại)
    const pastIso = new Date(Date.now() - 3_600_000).toISOString();
    const futureIso = new Date(Date.now() + 86_400_000).toISOString();

    await expect(
      pipelineService.scheduleInterview(a1.applicationId, {
        scheduledAt: pastIso,
        durationMinutes: 60,
        interviewerIds: [4],
      }),
    ).rejects.toMatchObject({ code: 'INTERVIEW_INVALID', status: 400 });

    await expect(
      pipelineService.scheduleInterview(a1.applicationId, {
        scheduledAt: futureIso,
        durationMinutes: 0,
        interviewerIds: [4],
      }),
    ).rejects.toMatchObject({ code: 'INTERVIEW_INVALID', status: 400 });

    for (const badPanel of [[6], [7], [3], [999]]) {
      await expect(
        pipelineService.scheduleInterview(a1.applicationId, {
          scheduledAt: futureIso,
          durationMinutes: 45,
          interviewerIds: badPanel,
        }),
      ).rejects.toMatchObject({ code: 'INTERVIEW_INVALID', status: 400 });
    }

    // Lịch hợp lệ khóa hàng application FOR UPDATE
    rawQueries.length = 0;
    await pipelineService.scheduleInterview(a1.applicationId, {
      scheduledAt: futureIso,
      durationMinutes: 60,
      interviewerIds: [4, 2], // INTERVIEWER + HIRING_MANAGER đều hợp lệ
    });
    expect(
      rawQueries.some((q) => /SELECT id FROM applications WHERE id = 1 FOR UPDATE/i.test(q)),
    ).toBe(true);

    // Đơn ở trạng thái kết thúc (REJECTED) không thể scheduleInterview
    applications[0].status = ApplicationStatus.REJECTED;
    await expect(
      pipelineService.scheduleInterview(a1.applicationId, {
        scheduledAt: futureIso,
        durationMinutes: 60,
        interviewerIds: [4],
      }),
    ).rejects.toMatchObject({ code: 'GUARD_TERMINAL_STATE' });

    // Auto-close khi chốt HIRED khóa hàng jobs FOR UPDATE TRƯỚC applications FOR UPDATE (chống AB-BA Deadlock D12/D13)
    applications[0].status = ApplicationStatus.ACTIVE;
    applications[0].currentStageId = 4; // OFFER
    applications[0].offerApprovedBy = 2;
    rawQueries.length = 0;
    await pipelineService.transitionStage(a1.applicationId, 5, hrActor);
    const jobLockIdx = rawQueries.findIndex((q) =>
      /SELECT id FROM jobs WHERE id = 1 FOR UPDATE/i.test(q),
    );
    const appLockIdx = rawQueries.findIndex((q) =>
      /SELECT id FROM applications WHERE id = 1 FOR UPDATE/i.test(q),
    );
    expect(jobLockIdx).toBeGreaterThanOrEqual(0);
    expect(appLockIdx).toBeGreaterThan(jobLockIdx);
  });

  it('Fix Round 1 (Critical #2, Important #4 & #5): RFC 5987 Content-Disposition cho tên file tiếng Việt, Blind Lock ẩn calibration*, và chặn durationMinutes thập phân/quá lớn', async () => {
    const { candidateService, pipelineService, applications, interviews } =
      createMockPipelineEnv(2);

    const uploadDir = path.resolve(process.cwd(), process.env.UPLOAD_DIR || './uploads');
    fs.mkdirSync(uploadDir, { recursive: true });
    const tempFile = `test-vn-${Date.now()}.pdf`;
    const tempAbs = path.join(uploadDir, tempFile);
    fs.writeFileSync(tempAbs, Buffer.from('%PDF-1.7\n%%EOF', 'ascii'));

    try {
      const applied = await candidateService.applyToJob(1, {
        fullName: 'Nguyễn Quốc Tuấn',
        email: 'tuan.vn@dev.vn',
        resumeUrl: `/uploads/${tempFile}`,
        resumeOriginalName: 'CV_Nguyễn_Quốc_Tuấn;test.pdf',
        resumeMimeType: 'application/pdf',
      });

      // Stream CV qua controller với tên file tiếng Việt chứa dấu và ';' -> header thuần ASCII RFC 5987
      const controller = new PipelineController(pipelineService);
      const setHeaders = jest.fn();
      const fakeRes: any = { set: setHeaders };
      const streamable = await controller.streamApplicationResume(
        applied.applicationId,
        hrActor,
        fakeRes,
      );
      // Đóng stream ngay tránh open handle
      streamable.getStream().destroy();

      expect(setHeaders).toHaveBeenCalledTimes(1);
      const headers = setHeaders.mock.calls[0][0];
      const disp: string = headers['Content-Disposition'];
      expect(disp).toBeDefined();
      expect(disp).toContain("filename*=UTF-8''");
      // Mọi ký tự trong HTTP header đều <= 0x7E (không bao giờ crash ERR_INVALID_CHAR)
      for (let i = 0; i < disp.length; i++) {
        expect(disp.charCodeAt(i)).toBeLessThanOrEqual(0x7e);
      }

      // Chặn durationMinutes là số thập phân (45.5) hoặc > 480
      const futureIso = new Date(Date.now() + 86_400_000).toISOString();
      await expect(
        pipelineService.scheduleInterview(applied.applicationId, {
          scheduledAt: futureIso,
          durationMinutes: 45.5,
          interviewerIds: [4],
        }),
      ).rejects.toMatchObject({ code: 'INTERVIEW_INVALID', status: 400 });

      await expect(
        pipelineService.scheduleInterview(applied.applicationId, {
          scheduledAt: futureIso,
          durationMinutes: 481,
          interviewerIds: [4],
        }),
      ).rejects.toMatchObject({ code: 'INTERVIEW_INVALID', status: 400 });

      // Khi isBlindLocked === true ở getApplicationDetail -> ẩn luôn calibrationNote/calibratedAt/calibratedBy
      await pipelineService.scheduleInterview(applied.applicationId, {
        scheduledAt: futureIso,
        durationMinutes: 60,
        interviewerIds: [4, 5],
      });
      interviews[0].participants[0].hasSubmittedScorecard = true;
      applications[0].calibrationNote = 'Ghi chú nội bộ nhạy cảm';
      applications[0].calibratedAt = new Date();
      applications[0].calibratedBy = 3;

      const detail = await pipelineService.getApplicationDetail(applied.applicationId, hrActor);
      expect(detail.overallScore).toBeNull();
      expect(detail.calibrationNote).toBeNull();
      expect(detail.calibratedAt).toBeNull();
      expect(detail.calibratedBy).toBeNull();
    } finally {
      if (fs.existsSync(tempAbs)) fs.unlinkSync(tempAbs);
    }
  });
});

