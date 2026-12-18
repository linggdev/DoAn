import { Controller, Get, Injectable, Module, Query } from '@nestjs/common';
import { Role, StageCode } from '@prisma/client';
import { AuthenticatedUser, CurrentUser, Roles } from '../../shared/auth/auth-guards';
import { assertDepartmentScope } from '../../shared/auth/scope-guard';
import { PrismaService } from '../../shared/database/prisma.service';
import { DomainError } from '../../shared/domain/domain-error';
import { DEFAULT_STAGE_NAMES, STAGE_ORDER } from '../../shared/domain/stage-rules';

const FUNNEL_STAGE_CODES: StageCode[] = [
  StageCode.APPLIED,
  StageCode.SCREENING,
  StageCode.TEST,
  StageCode.INTERVIEW,
  StageCode.OFFER,
  StageCode.HIRED,
];

function parseOptionalPositiveInt(raw?: string | number): number | undefined {
  if (raw === undefined || raw === null || raw === '') {
    return undefined;
  }
  if (typeof raw === 'string' && !/^\d+$/.test(raw.trim())) {
    throw new DomainError('ANALYTICS_INVALID_FILTER', 'Tham số lọc không hợp lệ', 400);
  }
  const n = Number(raw);
  if (!Number.isInteger(n) || n <= 0) {
    throw new DomainError('ANALYTICS_INVALID_FILTER', 'Tham số lọc không hợp lệ', 400);
  }
  return n;
}

@Injectable()
export class AnalyticsService {
  constructor(private readonly prisma: PrismaService) {}

  private async resolveScopedFilters(
    jobId?: number,
    departmentId?: number,
    actor?: AuthenticatedUser,
  ): Promise<{ jobId?: number; departmentId?: number }> {
    const validJobId = parseOptionalPositiveInt(jobId);
    let effectiveDepartmentId = parseOptionalPositiveInt(departmentId);

    if (actor) {
      if (actor.role === Role.HIRING_MANAGER) {
        assertDepartmentScope(actor, effectiveDepartmentId ?? actor.departmentId);
        if (validJobId !== undefined && this.prisma.job?.findUnique) {
          const job = await this.prisma.job.findUnique({
            where: { id: validJobId },
            select: { requisition: { select: { departmentId: true } } },
          });
          assertDepartmentScope(actor, job?.requisition?.departmentId ?? null);
        }
        effectiveDepartmentId = actor.departmentId!;
      } else if (actor.role !== Role.ADMIN && actor.role !== Role.HR) {
        assertDepartmentScope(actor, null);
      }
    }

    return {
      jobId: validJobId,
      departmentId: effectiveDepartmentId,
    };
  }

  /**
   * Phễu chuyển đổi (Conversion Funnel - D17, S5.10):
   * Đếm số DISTINCT application_id đã từng bước vào mỗi stage_code trong application_logs.
   */
  async getFunnel(jobId?: number, departmentId?: number, actor?: AuthenticatedUser) {
    const scoped = await this.resolveScopedFilters(jobId, departmentId, actor);
    const logs = await this.prisma.applicationLog.findMany({
      where: {
        application: {
          ...(scoped.jobId ? { jobId: scoped.jobId } : {}),
          ...(scoped.departmentId ? { job: { requisition: { departmentId: scoped.departmentId } } } : {}),
        },
      },
      select: {
        applicationId: true,
        toStage: { select: { stageCode: true } },
      },
    });

    const stageSets = new Map<StageCode, Set<number>>();
    for (const code of FUNNEL_STAGE_CODES) {
      stageSets.set(code, new Set<number>());
    }
    for (const log of logs) {
      const bucket = stageSets.get(log.toStage.stageCode);
      if (bucket) bucket.add(log.applicationId);
    }

    const totalApplied = stageSets.get(StageCode.APPLIED)?.size ?? 0;
    const stages = FUNNEL_STAGE_CODES.map((code) => {
      const count = stageSets.get(code)?.size ?? 0;
      const conversionRate =
        totalApplied > 0 ? Math.round((count / totalApplied) * 1000) / 10 : 0;
      return {
        stageCode: code,
        stageName: DEFAULT_STAGE_NAMES[code],
        stageOrder: STAGE_ORDER[code],
        reachedCount: count,
        conversionRate,
      };
    });

    return {
      totalApplied,
      stages,
    };
  }

  /**
   * Thống kê Time-to-Hire trung bình (D17, S5.11) + các KPI tổng quan.
   */
  async getTimeToHire(jobId?: number, departmentId?: number, actor?: AuthenticatedUser) {
    const scoped = await this.resolveScopedFilters(jobId, departmentId, actor);
    const appWhere = {
      ...(scoped.jobId ? { jobId: scoped.jobId } : {}),
      ...(scoped.departmentId ? { job: { requisition: { departmentId: scoped.departmentId } } } : {}),
    };
    const jobWhere = {
      status: 'PUBLISHED' as const,
      ...(scoped.jobId ? { id: scoped.jobId } : {}),
      ...(scoped.departmentId ? { requisition: { departmentId: scoped.departmentId } } : {}),
    };

    const [totalApplications, hiredLogs, activeJobsCount, varianceCount, disqualifiedCount] =
      await Promise.all([
        this.prisma.application.count({ where: appWhere }),
        this.prisma.applicationLog.findMany({
          where: {
            toStage: { stageCode: StageCode.HIRED },
            application: appWhere,
          },
          include: {
            application: {
              select: {
                id: true,
                appliedAt: true,
                candidate: { select: { fullName: true } },
                job: { select: { title: true } },
              },
            },
          },
          orderBy: { createdAt: 'desc' },
        }),
        this.prisma.job.count({ where: jobWhere }),
        this.prisma.application.count({ where: { ...appWhere, hasVarianceAlert: true } }),
        this.prisma.application.count({ where: { ...appWhere, isDisqualified: true } }),
      ]);

    const hires = hiredLogs.map((log) => {
      const diffMs = log.createdAt.getTime() - log.application.appliedAt.getTime();
      const days = Math.max(0.1, Math.round((diffMs / 86_400_000) * 10) / 10);
      return {
        applicationId: log.application.id,
        candidateName: log.application.candidate.fullName,
        jobTitle: log.application.job.title,
        appliedAt: log.application.appliedAt,
        hiredAt: log.createdAt,
        daysToHire: days,
      };
    });

    const averageDays =
      hires.length > 0
        ? Math.round((hires.reduce((sum, h) => sum + h.daysToHire, 0) / hires.length) * 10) / 10
        : 0;

    return {
      averageDaysToHire: averageDays,
      hiredCount: hires.length,
      totalApplications,
      activeJobsCount,
      varianceCount,
      disqualifiedCount,
      hires,
    };
  }
}

@Controller('api/analytics')
export class AnalyticsController {
  constructor(private readonly service: AnalyticsService) {}

  @Roles(Role.ADMIN, Role.HR, Role.HIRING_MANAGER)
  @Get('funnel')
  getFunnel(
    @CurrentUser() user: AuthenticatedUser,
    @Query('jobId') jobId?: string,
    @Query('departmentId') departmentId?: string,
  ) {
    return this.service.getFunnel(
      parseOptionalPositiveInt(jobId),
      parseOptionalPositiveInt(departmentId),
      user,
    );
  }

  @Roles(Role.ADMIN, Role.HR, Role.HIRING_MANAGER)
  @Get('time-to-hire')
  getTimeToHire(
    @CurrentUser() user: AuthenticatedUser,
    @Query('jobId') jobId?: string,
    @Query('departmentId') departmentId?: string,
  ) {
    return this.service.getTimeToHire(
      parseOptionalPositiveInt(jobId),
      parseOptionalPositiveInt(departmentId),
      user,
    );
  }
}

@Module({
  controllers: [AnalyticsController],
  providers: [AnalyticsService],
})
export class AnalyticsModule {}

