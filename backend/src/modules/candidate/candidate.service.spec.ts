import { JobStatus, Role, StageCode } from '@prisma/client';
import { CandidateService } from './candidate.module';

describe('Fix Round 1 — CandidateService Security (Cross-Candidate Hijack, P2002 Target & FOR SHARE Lock)', () => {
  function createMockCandidateEnv() {
    const stages = [
      { id: 1, jobId: 1, stageCode: StageCode.APPLIED, stageName: 'Ứng tuyển', stageOrder: 1 },
    ];
    const jobs: any[] = [
      { id: 1, status: JobStatus.PUBLISHED, stages },
      { id: 2, status: JobStatus.PUBLISHED, stages },
      { id: 3, status: JobStatus.CLOSED, stages },
    ];
    const candidates: any[] = [];
    const applications: any[] = [];
    const logs: any[] = [];
    const txEvents: string[] = [];

    const prisma: any = {
      job: {
        findUnique: jest.fn(async ({ where }: any) => {
          txEvents.push(`JOB_FIND:${where.id}`);
          return jobs.find((j) => j.id === where.id) ?? null;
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
          const created = { id: candidates.length + 1, userId: null, ...data };
          candidates.push(created);
          return created;
        }),
        update: jest.fn(async ({ where, data }: any) => {
          const existing = candidates.find((c) => c.id === where.id);
          Object.assign(existing, data);
          return existing;
        }),
      },
      application: {
        findUnique: jest.fn(async ({ where }: any) => {
          if (where.jobId_candidateId) {
            return (
              applications.find(
                (a) =>
                  a.jobId === where.jobId_candidateId.jobId &&
                  a.candidateId === where.jobId_candidateId.candidateId,
              ) ?? null
            );
          }
          return null;
        }),
        create: jest.fn(async ({ data }: any) => {
          const app = {
            id: applications.length + 1,
            trackingToken: `550e8400-e29b-41d4-a716-44665544000${applications.length}`,
            ...data,
          };
          applications.push(app);
          return app;
        }),
      },
      applicationLog: {
        create: jest.fn(async ({ data }: any) => {
          logs.push(data);
          return data;
        }),
      },
      $queryRaw: jest.fn(async (strings: TemplateStringsArray, ...values: unknown[]) => {
        const sql = strings.reduce(
          (acc, part, idx) => acc + part + (idx < values.length ? String(values[idx]) : ''),
          '',
        );
        txEvents.push(`QUERY_RAW:${sql.replace(/\s+/g, ' ').trim()}`);
        return [{ id: values[0] ?? 1 }];
      }),
      $transaction: jest.fn(async (cb: any) => {
        txEvents.push('TX_START');
        return cb(prisma);
      }),
    };

    const service = new CandidateService(prisma);
    return { service, prisma, candidates, applications, txEvents };
  }

  const attackerActor = {
    id: 99,
    email: 'attacker@evil.vn',
    fullName: 'Attacker',
    role: Role.CANDIDATE,
    departmentId: null,
  };

  const victimActor = {
    id: 50,
    email: 'victim@dev.vn',
    fullName: 'Victim User',
    role: Role.CANDIDATE,
    departmentId: null,
  };

  it('Critical #1: Attacker đăng nhập attacker@evil.vn điền email nạn nhân KHÔNG thể chiếm Candidate.userId (anonymous victim)', async () => {
    const { service, candidates } = createMockCandidateEnv();

    // Nạn nhân nộp ẩn danh trước ở Job 1 -> userId = null
    await service.applyToJob(1, {
      fullName: 'Victim Anonymous',
      email: 'victim@dev.vn',
      phone: '0901111222',
      resumeUrl: '/uploads/victim-cv.pdf',
    });
    expect(candidates[0].userId).toBeNull();

    // Attacker đăng nhập attacker@evil.vn nộp ở Job 2 dùng email nạn nhân
    await service.applyToJob(
      2,
      {
        fullName: 'Victim Spoof',
        email: 'victim@dev.vn',
        resumeUrl: '/uploads/attacker.pdf',
      },
      attackerActor,
    );

    // TUYỆT ĐỐI không bị chiếm quyền sở hữu
    expect(candidates[0].userId).toBeNull();
  });

  it('Critical #1: Attacker đăng nhập attacker@evil.vn điền SĐT nạn nhân (khớp theo phone) KHÔNG thể chiếm Candidate.userId', async () => {
    const { service, candidates } = createMockCandidateEnv();

    await service.applyToJob(1, {
      fullName: 'Victim Anonymous',
      email: 'victim@dev.vn',
      phone: '0901111222',
      resumeUrl: '/uploads/victim-cv.pdf',
    });
    expect(candidates[0].userId).toBeNull();

    // Attacker dùng email riêng nhưng SĐT trùng nạn nhân -> tìm thấy candidate nạn nhân theo phone
    await service.applyToJob(
      2,
      {
        fullName: 'Attacker Phone Hijack',
        email: 'attacker@evil.vn',
        phone: '+84 901-111-222',
        resumeUrl: '/uploads/attacker.pdf',
      },
      attackerActor,
    );

    expect(candidates[0].email).toBe('victim@dev.vn');
    expect(candidates[0].userId).toBeNull();
  });

  it('Critical #1: Candidate chính chủ nộp đúng email của mình được gắn userId, và không bao giờ ghi đè userId của chủ khác', async () => {
    const { service, candidates } = createMockCandidateEnv();

    await service.applyToJob(1, {
      fullName: 'Victim Anonymous',
      email: 'victim@dev.vn',
      resumeUrl: '/uploads/v1.pdf',
    });
    expect(candidates[0].userId).toBeNull();

    // Chính chủ victim@dev.vn nộp Job 2 -> được gắn userId = 50
    await service.applyToJob(
      2,
      {
        fullName: 'Victim User',
        email: '  VICTIM@dev.vn ',
        resumeUrl: '/uploads/v2.pdf',
      },
      victimActor,
    );
    expect(candidates[0].userId).toBe(victimActor.id);

    // Attacker tạo mới với email khác email đăng nhập -> không gắn attacker.id vào hồ sơ của email khác
    await service.applyToJob(
      1,
      {
        fullName: 'Third Party',
        email: 'thirdparty@dev.vn',
        resumeUrl: '/uploads/tp.pdf',
      },
      attackerActor,
    );
    expect(candidates[1].userId).toBeNull();
  });

  it('Critical #1: Phân biệt lỗi Prisma P2002 theo meta.target (job_id/candidate_id -> 409 APPLY_DUPLICATE_JOB; user_id -> 409 CONFLICT)', async () => {
    const { service, prisma } = createMockCandidateEnv();

    prisma.application.create.mockRejectedValueOnce({
      code: 'P2002',
      meta: { target: ['job_id', 'candidate_id'] },
    });
    await expect(
      service.applyToJob(1, {
        fullName: 'Dup App',
        email: 'dupapp@dev.vn',
        resumeUrl: '/uploads/a.pdf',
      }),
    ).rejects.toMatchObject({ code: 'APPLY_DUPLICATE_JOB', status: 409 });

    prisma.candidate.create.mockRejectedValueOnce({
      code: 'P2002',
      meta: { target: ['user_id'] },
    });
    await expect(
      service.applyToJob(
        1,
        {
          fullName: 'Dup User',
          email: 'attacker@evil.vn',
          resumeUrl: '/uploads/b.pdf',
        },
        attackerActor,
      ),
    ).rejects.toMatchObject({ code: 'CONFLICT', status: 409 });
  });

  it('Important #4 (TOCTOU D13): applyToJob kiểm tra job.status === PUBLISHED bên trong $transaction sau SELECT ... FOR SHARE', async () => {
    const { service, txEvents } = createMockCandidateEnv();

    await service.applyToJob(1, {
      fullName: 'Lock Check',
      email: 'lock@dev.vn',
      resumeUrl: '/uploads/lock.pdf',
    });

    const txIdx = txEvents.indexOf('TX_START');
    const lockIdx = txEvents.findIndex((e) =>
      /QUERY_RAW:SELECT id FROM jobs WHERE id = 1 FOR SHARE/i.test(e),
    );
    const jobFindIdx = txEvents.indexOf('JOB_FIND:1');

    expect(txIdx).toBeGreaterThanOrEqual(0);
    expect(lockIdx).toBeGreaterThan(txIdx);
    expect(jobFindIdx).toBeGreaterThan(lockIdx);
  });
});
