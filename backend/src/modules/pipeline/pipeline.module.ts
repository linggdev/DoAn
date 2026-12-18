import {
  Body,
  Controller,
  Get,
  Injectable,
  Module,
  Optional,
  Param,
  ParseIntPipe,
  Patch,
  Post,
  Res,
  StreamableFile,
} from '@nestjs/common';
import {
  ApplicationStatus,
  InterviewStatus,
  JobStatus,
  RequisitionStatus,
  Role,
  StageCode,
  UserStatus,
} from '@prisma/client';
import { Response } from 'express';
import * as fs from 'fs';
import * as path from 'path';
import { AuditWriterService } from '../../shared/audit/audit-writer.service';
import { AuthenticatedUser, CurrentUser, Public, Roles } from '../../shared/auth/auth-guards';
import {
  assertDepartmentScope,
  assertValidUuid,
  stripSensitiveSalary,
} from '../../shared/auth/scope-guard';
import { PrismaService } from '../../shared/database/prisma.service';
import { DomainError } from '../../shared/domain/domain-error';
import { StageCode as DomainStageCode } from '../../shared/domain/stage-rules';
import { MailService } from '../../shared/mail/mail.service';
import { evaluateTransition, hasSupportedResume } from './transition.rules';

@Injectable()
export class PipelineService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly mail: MailService,
    @Optional() private readonly audit?: AuditWriterService,
  ) {}

  async getKanban(jobId: number, actor?: AuthenticatedUser) {
    if (actor?.role === Role.CANDIDATE) {
      throw new DomainError('RBAC_FORBIDDEN', 'Bạn không có quyền truy cập bảng Kanban nội bộ', 403);
    }
    const job = await this.prisma.job.findUnique({
      where: { id: jobId },
      include: {
        requisition: { include: { department: true } },
        stages: { orderBy: { stageOrder: 'asc' } },
        criteria: { orderBy: { id: 'asc' } },
      },
    });
    if (!job) throw new DomainError('JOB_NOT_FOUND', 'Không tìm thấy vị trí tuyển dụng', 404);
    if (actor?.role === Role.HIRING_MANAGER) {
      assertDepartmentScope(actor, job.requisition.departmentId);
    }

    const applications = await this.prisma.application.findMany({
      where: { jobId },
      include: {
        candidate: {
          include: {
            _count: { select: { applications: true } },
          },
        },
        currentStage: true,
        offerApprover: { select: { id: true, fullName: true } },
        calibrator: { select: { id: true, fullName: true } },
        interviews: {
          where: { status: { not: InterviewStatus.CANCELLED } },
          include: {
            participants: {
              include: {
                interviewer: { select: { id: true, fullName: true, email: true } },
              },
            },
          },
          orderBy: { createdAt: 'desc' },
        },
      },
      orderBy: { appliedAt: 'desc' },
    });

    const visibleApplications =
      actor?.role === Role.INTERVIEWER
        ? applications.filter((app) =>
            app.interviews[0]?.participants.some((p) => p.interviewerId === actor.id),
          )
        : applications;

    const columns = job.stages.map((stage) => ({
      id: stage.id,
      stageCode: stage.stageCode,
      stageName: stage.stageName,
      stageOrder: stage.stageOrder,
      cards: visibleApplications
        .filter((app) => app.currentStageId === stage.id)
        .map((app) => {
          const activeInterview = app.interviews[0] ?? null;
          const totalParticipants = activeInterview?.participants.length ?? 0;
          const submittedCount =
            activeInterview?.participants.filter((p) => p.hasSubmittedScorecard).length ?? 0;
          const isBlindLocked =
            Boolean(activeInterview) &&
            (totalParticipants === 0 || submittedCount < totalParticipants);
          return {
            id: app.id,
            candidateId: app.candidateId,
            fullName: app.candidate.fullName,
            email: app.candidate.email,
            phone: app.candidate.phone,
            resumeUrl: app.resumeUrl,
            cvReview: (app as any).cvReviewJson ?? null,
            trackingToken: app.trackingToken,
            status: app.status,
            currentStageId: app.currentStageId,
            currentStageCode: app.currentStage.stageCode,
            overallScore:
              isBlindLocked || app.overallScore === null ? null : Number(app.overallScore),
            hasVarianceAlert: isBlindLocked ? false : app.hasVarianceAlert,
            isDisqualified: isBlindLocked ? false : app.isDisqualified,
            isCalibrated: isBlindLocked ? false : Boolean(app.calibratedAt),
            calibrationNote: isBlindLocked ? null : app.calibrationNote,
            isOfferApproved: Boolean(app.offerApprovedBy),
            offerApprovedByName: app.offerApprover?.fullName ?? null,
            isReturningCandidate: app.candidate._count.applications > 1,
            previousApplicationsCount: app.candidate._count.applications - 1,
            appliedAt: app.appliedAt,
            activeInterview: activeInterview
              ? {
                  id: activeInterview.id,
                  scheduledAt: activeInterview.scheduledAt,
                  durationMinutes: activeInterview.durationMinutes,
                  meetingLink: activeInterview.meetingLink,
                  location: activeInterview.location,
                  status: activeInterview.status,
                  totalParticipants,
                  submittedCount,
                  participants: activeInterview.participants.map((p) => ({
                    interviewerId: p.interviewerId,
                    fullName: p.interviewer.fullName,
                    hasSubmitted: p.hasSubmittedScorecard,
                  })),
                }
              : null,
          };
        }),
    }));

    const payload = {
      job: {
        id: job.id,
        title: job.title,
        status: job.status,
        passScoreThreshold: Number(job.passScoreThreshold),
        departmentName: job.requisition.department.name,
        headcount: job.requisition.headcount,
        filledCount: job.requisition.filledCount,
        criteria: job.criteria,
      },
      columns,
    };
    return actor ? stripSensitiveSalary(actor.role, payload) : payload;
  }

  async getApplicationDetail(applicationId: number, actor?: AuthenticatedUser) {
    if (actor?.role === Role.CANDIDATE) {
      throw new DomainError('RBAC_FORBIDDEN', 'Bạn không có quyền truy cập chi tiết hồ sơ nội bộ', 403);
    }
    const app = await this.prisma.application.findUnique({
      where: { id: applicationId },
      include: {
        job: {
          include: {
            requisition: { include: { department: true } },
            stages: { orderBy: { stageOrder: 'asc' } },
            criteria: { orderBy: { id: 'asc' } },
          },
        },
        candidate: {
          include: {
            applications: {
              where: { id: { not: applicationId } },
              include: {
                job: { select: { id: true, title: true } },
                currentStage: { select: { stageCode: true, stageName: true } },
              },
              orderBy: { appliedAt: 'desc' },
            },
          },
        },
        currentStage: true,
        offerApprover: { select: { id: true, fullName: true } },
        calibrator: { select: { id: true, fullName: true } },
        logs: {
          include: {
            fromStage: { select: { id: true, stageCode: true, stageName: true } },
            toStage: { select: { id: true, stageCode: true, stageName: true } },
            actor: { select: { id: true, fullName: true, role: true } },
          },
          orderBy: { createdAt: 'desc' },
        },
        interviews: {
          where: { status: { not: InterviewStatus.CANCELLED } },
          include: {
            participants: {
              include: {
                interviewer: { select: { id: true, fullName: true, email: true, role: true } },
              },
            },
          },
          orderBy: { createdAt: 'desc' },
        },
      },
    });
    if (!app) throw new DomainError('APP_NOT_FOUND', 'Không tìm thấy đơn ứng tuyển', 404);
    if (actor?.role === Role.HIRING_MANAGER) {
      assertDepartmentScope(actor, app.job.requisition.departmentId);
    }

    const activeInterview = app.interviews[0] ?? null;
    if (actor?.role === Role.INTERVIEWER) {
      const isParticipant = activeInterview?.participants.some(
        (p) => p.interviewerId === actor.id,
      );
      if (!isParticipant) {
        throw new DomainError(
          'RBAC_SCOPE_DENIED',
          'Bạn không thuộc hội đồng phỏng vấn của đơn ứng tuyển này',
          403,
        );
      }
    }

    const totalParticipants = activeInterview?.participants.length ?? 0;
    const submittedCount =
      activeInterview?.participants.filter((p) => p.hasSubmittedScorecard).length ?? 0;
    const isBlindLocked =
      Boolean(activeInterview) && (totalParticipants === 0 || submittedCount < totalParticipants);

    const safeApp = isBlindLocked
      ? {
          ...app,
          overallScore: null,
          hasVarianceAlert: false,
          isDisqualified: false,
          calibrationNote: null,
          calibratedAt: null,
          calibratedBy: null,
          calibrator: null,
        }
      : app;

    return actor ? stripSensitiveSalary(actor.role, safeApp) : safeApp;
  }

  async getApplicationResumeFile(
    applicationId: number,
    actor: AuthenticatedUser,
  ): Promise<{ absPath: string; fileName: string; mimeType: string; contentDisposition: string }> {
    const app = await this.prisma.application.findUnique({
      where: { id: applicationId },
      include: {
        candidate: true,
        job: { include: { requisition: true } },
        interviews: {
          where: { status: { not: InterviewStatus.CANCELLED } },
          include: { participants: true },
          orderBy: { createdAt: 'desc' },
        },
      },
    });
    if (!app) {
      throw new DomainError('APP_NOT_FOUND', 'Không tìm thấy đơn ứng tuyển', 404);
    }

    if (actor.role === Role.HIRING_MANAGER) {
      assertDepartmentScope(actor, app.job.requisition.departmentId);
    } else if (actor.role === Role.INTERVIEWER) {
      const isParticipant = app.interviews.some((iv) =>
        iv.participants.some((p) => p.interviewerId === actor.id),
      );
      if (!isParticipant) {
        throw new DomainError(
          'RBAC_SCOPE_DENIED',
          'Bạn không thuộc hội đồng phỏng vấn của hồ sơ này',
          403,
        );
      }
    } else if (actor.role === Role.CANDIDATE) {
      if (app.candidate.userId !== actor.id) {
        throw new DomainError(
          'RBAC_SCOPE_DENIED',
          'Bạn chỉ được phép xem CV thuộc hồ sơ của chính mình',
          403,
        );
      }
    } else if (actor.role !== Role.ADMIN && actor.role !== Role.HR) {
      throw new DomainError('RBAC_FORBIDDEN', 'Bạn không có quyền xem tệp CV này', 403);
    }

    const uploadDir = path.resolve(process.cwd(), process.env.UPLOAD_DIR || './uploads');
    const safeFileName = path.basename(app.resumeUrl || '');
    if (!safeFileName || safeFileName === '.' || safeFileName === '..') {
      throw new DomainError('RESUME_FILE_NOT_FOUND', 'Không tìm thấy tệp CV', 404);
    }
    const absPath = path.resolve(uploadDir, safeFileName);
    if (
      !absPath.startsWith(uploadDir + path.sep) ||
      !fs.existsSync(absPath) ||
      !fs.statSync(absPath).isFile()
    ) {
      throw new DomainError('RESUME_FILE_NOT_FOUND', 'Không tìm thấy tệp CV trên máy chủ', 404);
    }

    const ext = path.extname(safeFileName).toLowerCase();
    const mimeType =
      app.resumeMimeType ||
      (ext === '.docx'
        ? 'application/vnd.openxmlformats-officedocument.wordprocessingml.document'
        : 'application/pdf');
    const rawName = path.basename(app.resumeOriginalName || safeFileName).replace(/[\r\n]/g, '');
    const asciiFallback =
      rawName.replace(/[^\x20-\x7E]/g, '_').replace(/["\\;]/g, '_') ||
      safeFileName.replace(/[^\x20-\x7E]/g, '_').replace(/["\\;]/g, '_') ||
      'resume.pdf';
    const encodedUtf8 = encodeURIComponent(rawName || safeFileName);
    const contentDisposition = `inline; filename="${asciiFallback}"; filename*=UTF-8''${encodedUtf8}`;

    await this.audit?.record({
      actorId: actor.id,
      actorRole: actor.role,
      action: 'CV_RESUME_VIEW',
      entityType: 'Application',
      entityId: app.id,
      departmentId: app.job.requisition.departmentId,
    });

    return { absPath, fileName: asciiFallback, mimeType, contentDisposition };
  }

  /**
   * Điểm duy nhất chuyển trạng thái ứng viên (Constitution II).
   * Thực thi đầy đủ State Guards và chống Race Condition Over-hiring (D12, D13).
   */
  async transitionStage(
    applicationId: number,
    toStageId: number,
    actor: AuthenticatedUser,
    note?: string,
  ) {
    let inviteMailPayload: Parameters<MailService['sendInterviewInvite']>[0] | null = null;

    const result = await this.prisma.$transaction(async (tx) => {
      // Tra cứu nhẹ jobId & vòng đích để luôn khóa theo thứ tự cha -> con (jobs -> applications),
      // triệt tiêu AB-BA Deadlock khi 2 HR đồng thời chốt HIRED 2 ứng viên trên cùng Job (D12/D13).
      const preCheck = await tx.application.findUnique({
        where: { id: applicationId },
        select: {
          id: true,
          jobId: true,
          job: { select: { stages: { select: { id: true, stageCode: true } } } },
        },
      });
      if (!preCheck) throw new DomainError('APP_NOT_FOUND', 'Không tìm thấy đơn ứng tuyển', 404);

      const preTarget = preCheck.job.stages.find((s) => s.id === toStageId);
      if (preTarget?.stageCode === StageCode.HIRED && typeof (tx as any).$queryRaw === 'function') {
        await tx.$queryRaw`SELECT id FROM jobs WHERE id = ${preCheck.jobId} FOR UPDATE`;
      }
      if (typeof (tx as any).$queryRaw === 'function') {
        await tx.$queryRaw`SELECT id FROM applications WHERE id = ${applicationId} FOR UPDATE`;
      }

      const app = await tx.application.findUnique({
        where: { id: applicationId },
        include: {
          candidate: true,
          job: {
            include: {
              requisition: true,
              stages: { orderBy: { stageOrder: 'asc' } },
            },
          },
          interviews: {
            where: { status: { not: InterviewStatus.CANCELLED } },
            include: {
              participants: {
                include: { interviewer: true },
              },
            },
            orderBy: { createdAt: 'desc' },
          },
        },
      });

      if (!app) throw new DomainError('APP_NOT_FOUND', 'Không tìm thấy đơn ứng tuyển', 404);

      const activeInterview = app.interviews[0] ?? null;
      const violations = evaluateTransition({
        applicationStatus: app.status,
        stages: app.job.stages.map((s) => ({
          id: s.id,
          stageCode: s.stageCode as DomainStageCode,
          stageOrder: s.stageOrder,
        })),
        currentStageId: app.currentStageId,
        toStageId,
        note,
        resumePresent: hasSupportedResume(app.resumeUrl),
        activeInterview: activeInterview
          ? {
              status: activeInterview.status,
              participantCount: activeInterview.participants.length,
              submittedCount: activeInterview.participants.filter((p) => p.hasSubmittedScorecard).length,
            }
          : null,
        overallScore: app.overallScore !== null ? Number(app.overallScore) : null,
        passScoreThreshold: Number(app.job.passScoreThreshold),
        isDisqualified: app.isDisqualified,
        hasVarianceAlert: app.hasVarianceAlert,
        calibrated: Boolean(app.calibratedAt),
        offerApproved: Boolean(app.offerApprovedBy),
      });

      if (violations.length > 0) {
        const first = violations[0];
        throw new DomainError(first.code, first.message, 400, { violations });
      }

      const targetStage = app.job.stages.find((s) => s.id === toStageId)!;

      // Nhánh HIRED: tăng filled_count nguyên tử (D12) và tự đóng Job nếu đủ định biên (D13)
      if (targetStage.stageCode === StageCode.HIRED) {
        const updatedReqCount = await tx.$executeRaw`
          UPDATE job_requisitions
          SET filled_count = filled_count + 1
          WHERE id = ${app.job.requisitionId} AND filled_count < headcount
        `;
        if (updatedReqCount === 0) {
          throw new DomainError(
            'GUARD_HEADCOUNT_FULL',
            'Vị trí này đã tuyển đủ định biên (headcount), không thể chốt tuyển thêm ứng viên',
            409,
          );
        }

        const updatedReq = await tx.jobRequisition.findUniqueOrThrow({
          where: { id: app.job.requisitionId },
        });

        await tx.application.update({
          where: { id: app.id },
          data: {
            currentStageId: targetStage.id,
            status: ApplicationStatus.HIRED,
          },
        });

        await tx.applicationLog.create({
          data: {
            applicationId: app.id,
            fromStageId: app.currentStageId,
            toStageId: targetStage.id,
            changedBy: actor.id,
            note: note?.trim() || 'Chốt tuyển dụng (HIRED)',
          },
        });

        // D13: Nếu đã đủ headcount (đã giữ khóa jobs FOR UPDATE từ đầu nhánh HIRED) -> đóng Job & Requisition, chuyển các đơn ACTIVE còn lại sang REJECTED
        if (updatedReq.filledCount >= updatedReq.headcount) {
          await tx.job.update({
            where: { id: app.jobId },
            data: { status: JobStatus.CLOSED },
          });
          await tx.jobRequisition.update({
            where: { id: updatedReq.id },
            data: { status: RequisitionStatus.CLOSED },
          });

          const rejectedStage = app.job.stages.find((s) => s.stageCode === StageCode.REJECTED);
          const remainingActives = await tx.application.findMany({
            where: {
              jobId: app.jobId,
              status: ApplicationStatus.ACTIVE,
              id: { not: app.id },
            },
          });

          if (rejectedStage && remainingActives.length > 0) {
            await tx.application.updateMany({
              where: { id: { in: remainingActives.map((r) => r.id) } },
              data: {
                currentStageId: rejectedStage.id,
                status: ApplicationStatus.REJECTED,
              },
            });
            await tx.applicationLog.createMany({
              data: remainingActives.map((r) => ({
                applicationId: r.id,
                fromStageId: r.currentStageId,
                toStageId: rejectedStage.id,
                changedBy: null,
                note: 'Vị trí đã tuyển đủ định biên (Auto-closed)',
              })),
            });
          }
        }

        return {
          applicationId: app.id,
          newStageCode: targetStage.stageCode,
          jobAutoClosed: updatedReq.filledCount >= updatedReq.headcount,
        };
      }

      // Các vòng khác (SCREENING, TEST, INTERVIEW, OFFER, REJECTED)
      const nextStatus =
        targetStage.stageCode === StageCode.REJECTED
          ? ApplicationStatus.REJECTED
          : ApplicationStatus.ACTIVE;

      await tx.application.update({
        where: { id: app.id },
        data: {
          currentStageId: targetStage.id,
          status: nextStatus,
        },
      });

      await tx.applicationLog.create({
        data: {
          applicationId: app.id,
          fromStageId: app.currentStageId,
          toStageId: targetStage.id,
          changedBy: actor.id,
          note: note?.trim() || `Chuyển sang vòng ${targetStage.stageName}`,
        },
      });

      if (targetStage.stageCode === StageCode.INTERVIEW && activeInterview) {
        inviteMailPayload = {
          toEmails: [
            app.candidate.email,
            ...activeInterview.participants.map((p) => p.interviewer.email),
          ],
          candidateName: app.candidate.fullName,
          jobTitle: app.job.title,
          scheduledAt: activeInterview.scheduledAt,
          durationMinutes: activeInterview.durationMinutes,
          meetingLink: activeInterview.meetingLink,
          location: activeInterview.location,
        };
      }

      return {
        applicationId: app.id,
        newStageCode: targetStage.stageCode,
        jobAutoClosed: false,
      };
    });

    if (inviteMailPayload) {
      await this.mail.sendInterviewInvite(inviteMailPayload);
    }

    return result;
  }

  async scheduleInterview(
    applicationId: number,
    dto: {
      scheduledAt: string;
      durationMinutes: number;
      meetingLink?: string;
      location?: string;
      interviewerIds: number[];
    },
  ) {
    const uniqueIds = Array.from(new Set(dto.interviewerIds ?? []));
    if (uniqueIds.length < 1 || uniqueIds.length > 5) {
      throw new DomainError(
        'INTERVIEW_INVALID',
        'Hội đồng phỏng vấn phải có từ 1 đến 5 người phỏng vấn',
      );
    }
    const scheduledAt = new Date(dto.scheduledAt);
    if (Number.isNaN(scheduledAt.getTime()) || scheduledAt.getTime() <= Date.now()) {
      throw new DomainError(
        'INTERVIEW_INVALID',
        'Thời gian phỏng vấn không hợp lệ hoặc phải ở tương lai',
      );
    }
    const durationMinutes = Number(dto.durationMinutes);
    if (!Number.isInteger(durationMinutes) || durationMinutes <= 0 || durationMinutes > 480) {
      throw new DomainError(
        'INTERVIEW_INVALID',
        'Thời lượng phỏng vấn phải là số nguyên từ 1 đến 480 phút',
      );
    }

    return this.prisma.$transaction(async (tx) => {
      if (typeof (tx as any).$queryRaw === 'function') {
        await tx.$queryRaw`SELECT id FROM applications WHERE id = ${applicationId} FOR UPDATE`;
      }

      const app = await tx.application.findUnique({
        where: { id: applicationId },
        include: {
          job: { include: { stages: true } },
          interviews: {
            where: { status: { not: InterviewStatus.CANCELLED } },
          },
        },
      });
      if (!app) throw new DomainError('APP_NOT_FOUND', 'Không tìm thấy đơn ứng tuyển', 404);
      if (app.status !== ApplicationStatus.ACTIVE) {
        throw new DomainError(
          'GUARD_TERMINAL_STATE',
          'Đơn ứng tuyển đã ở trạng thái kết thúc, không thể xếp lịch phỏng vấn',
        );
      }
      if (app.interviews.length > 0) {
        throw new DomainError(
          'INTERVIEW_ALREADY_ACTIVE',
          'Đơn ứng tuyển này đã có lịch phỏng vấn đang hiệu lực (hãy hủy lịch cũ nếu muốn đổi lịch)',
        );
      }

      if (typeof (tx as any).user?.findMany === 'function') {
        const validInterviewers = await tx.user.findMany({
          where: {
            id: { in: uniqueIds },
            status: UserStatus.ACTIVE,
            role: { in: [Role.INTERVIEWER, Role.HIRING_MANAGER, Role.ADMIN] },
          },
          select: { id: true },
        });
        if (validInterviewers.length !== uniqueIds.length) {
          throw new DomainError(
            'INTERVIEW_INVALID',
            'Tất cả thành viên hội đồng phải tồn tại, đang hoạt động và thuộc vai trò INTERVIEWER / HIRING_MANAGER / ADMIN',
          );
        }
      }

      const interviewStage = app.job.stages.find((s) => s.stageCode === StageCode.INTERVIEW);
      if (!interviewStage) {
        throw new DomainError('INTERVIEW_STAGE_MISSING', 'Job không có vòng INTERVIEW');
      }

      const interview = await tx.interview.create({
        data: {
          applicationId: app.id,
          stageId: interviewStage.id,
          scheduledAt,
          durationMinutes,
          meetingLink: dto.meetingLink ?? null,
          location: dto.location ?? null,
          status: InterviewStatus.SCHEDULED,
          participants: {
            create: uniqueIds.map((interviewerId) => ({
              interviewerId,
            })),
          },
        },
        include: {
          participants: {
            include: {
              interviewer: { select: { id: true, fullName: true, email: true } },
            },
          },
        },
      });

      return interview;
    });
  }

  async cancelInterview(interviewId: number) {
    const iv = await this.prisma.interview.findUnique({
      where: { id: interviewId },
      include: { participants: true },
    });
    if (!iv) throw new DomainError('INTERVIEW_NOT_FOUND', 'Không tìm thấy lịch phỏng vấn', 404);
    if (iv.participants.some((p) => p.hasSubmittedScorecard)) {
      throw new DomainError(
        'INTERVIEW_HAS_SCORECARDS',
        'Không thể hủy buổi phỏng vấn khi đã có giám khảo nộp phiếu chấm điểm',
      );
    }
    return this.prisma.interview.update({
      where: { id: interviewId },
      data: { status: InterviewStatus.CANCELLED },
    });
  }

  async listMyInterviews(user: AuthenticatedUser) {
    const where =
      user.role === Role.ADMIN || user.role === Role.HR
        ? { status: { not: InterviewStatus.CANCELLED } }
        : {
            status: { not: InterviewStatus.CANCELLED },
            participants: { some: { interviewerId: user.id } },
          };

    const list = await this.prisma.interview.findMany({
      where,
      include: {
        application: {
          include: {
            candidate: true,
            currentStage: true,
            job: {
              include: {
                requisition: { include: { department: true } },
                criteria: { orderBy: { id: 'asc' } },
              },
            },
          },
        },
        participants: {
          include: {
            interviewer: { select: { id: true, fullName: true, email: true } },
          },
        },
      },
      orderBy: { scheduledAt: 'asc' },
    });

    return list.map((iv) => {
      const mySeat = iv.participants.find((p) => p.interviewerId === user.id);
      return {
        id: iv.id,
        applicationId: iv.applicationId,
        scheduledAt: iv.scheduledAt,
        durationMinutes: iv.durationMinutes,
        meetingLink: iv.meetingLink,
        location: iv.location,
        status: iv.status,
        hasSubmittedMine: mySeat?.hasSubmittedScorecard ?? false,
        submittedCount: iv.participants.filter((p) => p.hasSubmittedScorecard).length,
        totalParticipants: iv.participants.length,
        candidate: {
          id: iv.application.candidate.id,
          fullName: iv.application.candidate.fullName,
          email: iv.application.candidate.email,
          phone: iv.application.candidate.phone,
          resumeUrl: iv.application.resumeUrl,
        },
        job: {
          id: iv.application.job.id,
          title: iv.application.job.title,
          departmentName: iv.application.job.requisition.department.name,
          passScoreThreshold: Number(iv.application.job.passScoreThreshold),
          criteria: iv.application.job.criteria,
        },
      };
    });
  }

  async approveOffer(applicationId: number, actor: AuthenticatedUser) {
    const app = await this.prisma.application.findUnique({
      where: { id: applicationId },
      include: {
        currentStage: true,
        job: { include: { requisition: true } },
      },
    });
    if (!app) throw new DomainError('APP_NOT_FOUND', 'Không tìm thấy đơn ứng tuyển', 404);
    if (app.currentStage.stageCode !== StageCode.OFFER) {
      throw new DomainError(
        'OFFER_WRONG_STAGE',
        'Chỉ có thể duyệt Offer khi ứng viên đang ở vòng Đề nghị (OFFER)',
      );
    }
    if (actor.role === Role.HIRING_MANAGER) {
      assertDepartmentScope(actor, app.job.requisition.departmentId);
    }

    return this.prisma.$transaction(async (tx) => {
      const updated = await tx.application.update({
        where: { id: applicationId },
        data: {
          offerApprovedBy: actor.id,
          offerApprovedAt: new Date(),
        },
      });
      await tx.applicationLog.create({
        data: {
          applicationId,
          fromStageId: app.currentStageId,
          toStageId: app.currentStageId,
          changedBy: actor.id,
          note: `Hiring Manager (${actor.fullName}) đã phê duyệt Offer`,
        },
      });
      return updated;
    });
  }

  /** Thẩm định & Sàng lọc CV có cấu trúc (Spec 003 US7 S3.23–S3.25, D19). */
  async reviewCv(
    applicationId: number,
    actor: AuthenticatedUser,
    dto: {
      decision: 'QUALIFIED' | 'HOLD' | 'REJECT';
      fitScore: number;
      matchedSkills?: string[];
      missingSkills?: string[];
      note?: string;
    },
  ) {
    const app = await this.prisma.application.findUnique({
      where: { id: applicationId },
      include: { currentStage: true },
    });
    if (!app) throw new DomainError('APP_NOT_FOUND', 'Không tìm thấy đơn ứng tuyển', 404);
    if (app.status !== ApplicationStatus.ACTIVE) {
      throw new DomainError(
        'GUARD_TERMINAL_STATE',
        'Đơn đã ở trạng thái kết thúc, không thể cập nhật thẩm định CV',
      );
    }

    const validDecisions = ['QUALIFIED', 'HOLD', 'REJECT'];
    if (!validDecisions.includes(dto.decision)) {
      throw new DomainError('APPLY_INVALID_INPUT', 'Quyết định thẩm định CV không hợp lệ');
    }

    const score = Number(dto.fitScore);
    if (Number.isNaN(score) || score < 1 || score > 5 || Math.round(score * 2) !== score * 2) {
      throw new DomainError(
        'EVAL_INVALID_SCORE',
        'Điểm đánh giá CV phải nằm trong [1.0, 5.0] với bước nhảy 0.5',
      );
    }

    const note = (dto.note ?? '').trim();
    if (dto.decision === 'REJECT' && note.length < 5) {
      throw new DomainError(
        'GUARD_REJECT_REASON_REQUIRED',
        'Từ chối CV yêu cầu ghi rõ lý do tối thiểu 5 ký tự',
      );
    }

    const record = {
      decision: dto.decision,
      fitScore: score,
      matchedSkills: Array.isArray(dto.matchedSkills) ? dto.matchedSkills : [],
      missingSkills: Array.isArray(dto.missingSkills) ? dto.missingSkills : [],
      note,
      reviewedByName: actor.fullName,
      reviewedAt: new Date().toISOString(),
    };

    return this.prisma.$transaction(async (tx) => {
      const updated = await tx.application.update({
        where: { id: applicationId },
        data: { cvReviewJson: record as any },
      });
      await tx.applicationLog.create({
        data: {
          applicationId,
          fromStageId: app.currentStageId,
          toStageId: app.currentStageId,
          changedBy: actor.id,
          note: `Thẩm định CV (${dto.decision} · ${score.toFixed(1)}/5.0): ${note || 'Đã đánh giá hồ sơ'}`,
        },
      });
      return {
        applicationId: updated.id,
        cvReview: record,
      };
    });
  }

  /** Trang tra cứu công khai (D15: không lộ điểm số hay lý do loại nội bộ). */
  async trackByToken(trackingToken: string) {
    assertValidUuid(trackingToken, 'TRACK_NOT_FOUND');

    const app = await this.prisma.application.findUnique({
      where: { trackingToken },
      include: {
        candidate: { select: { fullName: true } },
        currentStage: true,
        job: {
          include: {
            requisition: { include: { department: true } },
          },
        },
        interviews: {
          where: { status: { not: InterviewStatus.CANCELLED } },
          orderBy: { scheduledAt: 'desc' },
          take: 1,
        },
      },
    });
    if (!app) {
      throw new DomainError('TRACK_NOT_FOUND', 'Không tìm thấy hồ sơ ứng tuyển với mã tra cứu này', 404);
    }

    const code = app.currentStage.stageCode;
    const preInterviewInfo = {
      label: 'Đang xem xét hồ sơ',
      stepIndex: 1,
      description: 'Hồ sơ của bạn đã được hệ thống ghi nhận và đang được bộ phận Tuyển dụng xem xét.',
    };
    const publicLabelMap: Record<StageCode, { label: string; stepIndex: number; description: string }> = {
      APPLIED: preInterviewInfo,
      SCREENING: preInterviewInfo,
      TEST: preInterviewInfo,
      INTERVIEW: {
        label: 'Mời phỏng vấn',
        stepIndex: 2,
        description: 'Bạn có lịch phỏng vấn với hội đồng tuyển dụng.',
      },
      OFFER: {
        label: 'Đề nghị nhận việc',
        stepIndex: 3,
        description: 'Chúc mừng! Bộ phận nhân sự đang hoàn tất thư mời nhận việc (Offer) cho bạn.',
      },
      HIRED: {
        label: 'Trúng tuyển',
        stepIndex: 4,
        description: 'Chúc mừng bạn đã chính thức trúng tuyển!',
      },
      REJECTED: {
        label: 'Đã có kết quả',
        stepIndex: 4,
        description: 'Cảm ơn bạn đã quan tâm. Hiện tại hồ sơ chưa phù hợp với vị trí này, chúng tôi xin phép lưu hồ sơ cho các cơ hội tiếp theo.',
      },
    };

    const mapped = publicLabelMap[code];
    const activeInterview = app.interviews[0] ?? null;

    return {
      trackingToken: app.trackingToken,
      candidateName: app.candidate.fullName,
      jobTitle: app.job.title,
      departmentName: app.job.requisition.department.name,
      appliedAt: app.appliedAt,
      publicStatus: mapped.label,
      stepIndex: mapped.stepIndex,
      isRejected: code === StageCode.REJECTED,
      isHired: code === StageCode.HIRED,
      description: mapped.description,
      interview:
        code === StageCode.INTERVIEW && activeInterview
          ? {
              scheduledAt: activeInterview.scheduledAt,
              durationMinutes: activeInterview.durationMinutes,
              meetingLink: activeInterview.meetingLink,
              location: activeInterview.location,
            }
          : null,
    };
  }
}

@Controller('api')
export class PipelineController {
  constructor(private readonly service: PipelineService) {}

  @Roles(Role.ADMIN, Role.HR, Role.HIRING_MANAGER, Role.INTERVIEWER)
  @Get('jobs/:jobId/kanban')
  getKanban(
    @Param('jobId', ParseIntPipe) jobId: number,
    @CurrentUser() user: AuthenticatedUser,
  ) {
    return this.service.getKanban(jobId, user);
  }

  @Roles(Role.ADMIN, Role.HR, Role.HIRING_MANAGER, Role.INTERVIEWER)
  @Get('applications/:id')
  getApplicationDetail(
    @Param('id', ParseIntPipe) id: number,
    @CurrentUser() user: AuthenticatedUser,
  ) {
    return this.service.getApplicationDetail(id, user);
  }

  @Roles(Role.ADMIN, Role.HR, Role.HIRING_MANAGER, Role.INTERVIEWER)
  @Get('applications/:id/resume')
  async getApplicationResume(
    @Param('id', ParseIntPipe) id: number,
    @CurrentUser() user: AuthenticatedUser,
  ) {
    const app = await this.service.getApplicationDetail(id, user);
    return {
      applicationId: app.id,
      candidateName: app.candidate.fullName,
      resumeUrl: app.resumeUrl,
    };
  }

  @Roles(Role.ADMIN, Role.HR, Role.HIRING_MANAGER, Role.INTERVIEWER, Role.CANDIDATE)
  @Get('applications/:id/resume/file')
  async streamApplicationResume(
    @Param('id', ParseIntPipe) id: number,
    @CurrentUser() user: AuthenticatedUser,
    @Res({ passthrough: true }) res: Response,
  ): Promise<StreamableFile> {
    const { absPath, mimeType, contentDisposition } =
      await this.service.getApplicationResumeFile(id, user);
    res.set({
      'Content-Type': mimeType,
      'Content-Disposition': contentDisposition,
      'X-Content-Type-Options': 'nosniff',
      'Cache-Control': 'private, no-store',
    });
    return new StreamableFile(fs.createReadStream(absPath));
  }

  @Roles(Role.ADMIN, Role.HR)
  @Patch('applications/:id/cv-review')
  reviewCv(
    @Param('id', ParseIntPipe) id: number,
    @CurrentUser() user: AuthenticatedUser,
    @Body()
    body: {
      decision: 'QUALIFIED' | 'HOLD' | 'REJECT';
      fitScore: number;
      matchedSkills?: string[];
      missingSkills?: string[];
      note?: string;
    },
  ) {
    return this.service.reviewCv(id, user, body);
  }

  @Roles(Role.ADMIN, Role.HR)
  @Patch('applications/:id/stage')
  transitionStage(
    @Param('id', ParseIntPipe) id: number,
    @CurrentUser() user: AuthenticatedUser,
    @Body() body: { toStageId: number; note?: string },
  ) {
    return this.service.transitionStage(id, Number(body.toStageId), user, body.note);
  }

  @Roles(Role.ADMIN, Role.HR)
  @Post('applications/:id/interviews')
  scheduleInterview(
    @Param('id', ParseIntPipe) id: number,
    @Body()
    body: {
      scheduledAt: string;
      durationMinutes: number;
      meetingLink?: string;
      location?: string;
      interviewerIds: number[];
    },
  ) {
    return this.service.scheduleInterview(id, body);
  }

  @Roles(Role.ADMIN, Role.HR)
  @Patch('interviews/:id/cancel')
  cancelInterview(@Param('id', ParseIntPipe) id: number) {
    return this.service.cancelInterview(id);
  }

  @Roles(Role.ADMIN, Role.HR, Role.HIRING_MANAGER, Role.INTERVIEWER)
  @Get('interviews/mine')
  listMyInterviews(@CurrentUser() user: AuthenticatedUser) {
    return this.service.listMyInterviews(user);
  }

  @Roles(Role.ADMIN, Role.HIRING_MANAGER)
  @Patch('applications/:id/offer-approval')
  approveOffer(@Param('id', ParseIntPipe) id: number, @CurrentUser() user: AuthenticatedUser) {
    return this.service.approveOffer(id, user);
  }

  @Public()
  @Get('public/track/:token')
  track(@Param('token') token: string) {
    return this.service.trackByToken(token);
  }
}

@Module({
  controllers: [PipelineController],
  providers: [PipelineService],
  exports: [PipelineService],
})
export class PipelineModule {}

