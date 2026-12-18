import { Role, StageCode } from '@prisma/client';
import { AnalyticsService } from './analytics.module';

describe('Spec 005 — Historical Conversion Funnel & Time-to-Hire Analytics (S5.10, S5.11)', () => {
  it('S5.10: Tính Conversion Funnel dựa trên DISTINCT application_id trong application_logs (kể cả khi ứng viên đã chuyển sang REJECTED)', async () => {
    const prisma: any = {
      applicationLog: {
        findMany: jest.fn(async () => [
          // Ứng viên 1 đi từ APPLIED -> SCREENING -> INTERVIEW -> REJECTED
          { applicationId: 1, toStage: { stageCode: StageCode.APPLIED } },
          { applicationId: 1, toStage: { stageCode: StageCode.SCREENING } },
          { applicationId: 1, toStage: { stageCode: StageCode.INTERVIEW } },
          { applicationId: 1, toStage: { stageCode: StageCode.REJECTED } },
          // Ứng viên 2 đi từ APPLIED -> SCREENING -> TEST -> INTERVIEW -> OFFER -> HIRED
          { applicationId: 2, toStage: { stageCode: StageCode.APPLIED } },
          { applicationId: 2, toStage: { stageCode: StageCode.SCREENING } },
          { applicationId: 2, toStage: { stageCode: StageCode.TEST } },
          { applicationId: 2, toStage: { stageCode: StageCode.INTERVIEW } },
          { applicationId: 2, toStage: { stageCode: StageCode.OFFER } },
          { applicationId: 2, toStage: { stageCode: StageCode.HIRED } },
        ]),
      },
    };

    const service = new AnalyticsService(prisma);
    const funnel = await service.getFunnel(1);

    expect(funnel.totalApplied).toBe(2);
    const interviewRow = funnel.stages.find((s) => s.stageCode === StageCode.INTERVIEW)!;
    const hiredRow = funnel.stages.find((s) => s.stageCode === StageCode.HIRED)!;

    expect(interviewRow.reachedCount).toBe(2);
    expect(interviewRow.conversionRate).toBe(100);
    expect(hiredRow.reachedCount).toBe(1);
    expect(hiredRow.conversionRate).toBe(50);
  });

  it('S5.11: Tính Average Time-to-Hire chính xác theo khoảng thời gian từ applied_at đến log HIRED', async () => {
    const dayMs = 86_400_000;
    const t0 = new Date('2026-11-01T00:00:00Z');
    const prisma: any = {
      application: {
        count: jest.fn(async () => 4),
      },
      applicationLog: {
        findMany: jest.fn(async () => [
          {
            createdAt: new Date(t0.getTime() + 10 * dayMs),
            application: {
              id: 1,
              appliedAt: t0,
              candidate: { fullName: 'Ứng viên A' },
              job: { title: 'Backend Engineer' },
            },
          },
          {
            createdAt: new Date(t0.getTime() + 20 * dayMs),
            application: {
              id: 2,
              appliedAt: t0,
              candidate: { fullName: 'Ứng viên B' },
              job: { title: 'Backend Engineer' },
            },
          },
        ]),
      },
      job: {
        count: jest.fn(async () => 1),
      },
    };

    const service = new AnalyticsService(prisma);
    const res = await service.getTimeToHire(1);

    expect(res.hiredCount).toBe(2);
    expect(res.averageDaysToHire).toBe(15);
  });

  it('Task 4 OWASP/IDOR: Validate filter jobId/departmentId, khóa phạm vi phòng ban cho HM và lọc activeJobsCount đúng scope', async () => {
    const jobCountMock = jest.fn(async () => 2);
    const findManyLogMock = jest.fn(async () => []);
    const prisma: any = {
      application: { count: jest.fn(async () => 0) },
      applicationLog: { findMany: findManyLogMock },
      job: {
        count: jobCountMock,
        findUnique: jest.fn(async ({ where }: any) => {
          if (where.id === 10) return { id: 10, requisition: { departmentId: 1 } };
          if (where.id === 20) return { id: 20, requisition: { departmentId: 2 } };
          return null;
        }),
      },
    };

    const service = new AnalyticsService(prisma);
    const hmDept1 = {
      id: 2,
      email: 'hm1@ats.local',
      fullName: 'HM 1',
      role: Role.HIRING_MANAGER,
      departmentId: 1,
    };
    const hmNull = {
      id: 3,
      email: 'hm.null@ats.local',
      fullName: 'HM Null',
      role: Role.HIRING_MANAGER,
      departmentId: null,
    };
    const hrActor = {
      id: 4,
      email: 'hr@ats.local',
      fullName: 'HR',
      role: Role.HR,
      departmentId: 2,
    };

    // Tham số không phải số nguyên dương -> 400 ANALYTICS_INVALID_FILTER
    await expect((service.getFunnel as any)(Number.NaN, undefined, hrActor)).rejects.toMatchObject({
      code: 'ANALYTICS_INVALID_FILTER',
      status: 400,
    });
    await expect((service.getTimeToHire as any)(undefined, -1, hrActor)).rejects.toMatchObject({
      code: 'ANALYTICS_INVALID_FILTER',
      status: 400,
    });

    // HM departmentId = null -> 403 RBAC_SCOPE_DENIED
    await expect((service.getFunnel as any)(undefined, undefined, hmNull)).rejects.toMatchObject({
      code: 'RBAC_SCOPE_DENIED',
      status: 403,
    });

    // HM truyền departmentId phòng khác -> 403 RBAC_SCOPE_DENIED
    await expect((service.getFunnel as any)(undefined, 2, hmDept1)).rejects.toMatchObject({
      code: 'RBAC_SCOPE_DENIED',
      status: 403,
    });

    // HM truyền jobId thuộc phòng khác -> 403 RBAC_SCOPE_DENIED
    await expect((service.getTimeToHire as any)(20, undefined, hmDept1)).rejects.toMatchObject({
      code: 'RBAC_SCOPE_DENIED',
      status: 403,
    });

    // HM gọi getTimeToHire không truyền filter -> tự khóa theo departmentId = 1, kể cả activeJobsCount
    await (service.getTimeToHire as any)(undefined, undefined, hmDept1);
    expect(jobCountMock).toHaveBeenCalledWith({
      where: {
        status: 'PUBLISHED',
        requisition: { departmentId: 1 },
      },
    });
  });
});

