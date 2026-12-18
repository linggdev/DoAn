import {
  Body,
  Controller,
  Injectable,
  Module,
  Param,
  ParseIntPipe,
  Post,
  UploadedFile,
  UseGuards,
  UseInterceptors,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { Throttle } from '@nestjs/throttler';
import { ApplicationStatus, JobStatus, Role, StageCode } from '@prisma/client';
import { randomUUID } from 'crypto';
import * as fs from 'fs';
import { memoryStorage } from 'multer';
import * as path from 'path';
import {
  AuthenticatedUser,
  CurrentUser,
  OptionalJwtAuthGuard,
  Public,
} from '../../shared/auth/auth-guards';
import { PrismaService } from '../../shared/database/prisma.service';
import { DomainError } from '../../shared/domain/domain-error';
import { MAX_RESUME_BYTES, validateResumeBuffer } from './file-validator';
import { normalizeEmail, normalizePhone } from './normalize';

const UPLOAD_DIR = path.resolve(process.cwd(), process.env.UPLOAD_DIR || './uploads');

@Injectable()
export class CandidateService {
  constructor(private readonly prisma: PrismaService) {}

  async applyToJob(
    jobId: number,
    dto: {
      fullName: string;
      email: string;
      phone?: string;
      resumeUrl?: string;
      resumeOriginalName?: string;
      resumeMimeType?: string;
    },
    actor?: AuthenticatedUser,
  ) {
    const fullName = typeof dto.fullName === 'string' ? dto.fullName.trim() : '';
    const email = typeof dto.email === 'string' ? normalizeEmail(dto.email) : '';
    const phone = typeof dto.phone === 'string' ? normalizePhone(dto.phone) : null;
    if (!fullName || !email) {
      throw new DomainError('APPLY_INVALID_INPUT', 'Vui lòng nhập đầy đủ họ tên và email');
    }

    const resumeUrl = typeof dto.resumeUrl === 'string' ? dto.resumeUrl.trim() : '';
    if (!resumeUrl) {
      throw new DomainError(
        'APPLY_INVALID_FILE',
        'Vui lòng đính kèm tệp CV hợp lệ định dạng .PDF hoặc .DOCX (≤ 5MB)',
        400,
      );
    }

    const normalizedActorEmail =
      actor?.role === Role.CANDIDATE && typeof actor.email === 'string'
        ? normalizeEmail(actor.email)
        : null;
    const canBindActorOwnership = Boolean(
      actor?.role === Role.CANDIDATE && normalizedActorEmail && email === normalizedActorEmail,
    );

    try {
      return await this.prisma.$transaction(async (tx) => {
        // Chống TOCTOU với auto-close Job (D13): khóa chia sẻ dòng Job trước khi kiểm tra PUBLISHED
        if (typeof (tx as any).$queryRaw === 'function') {
          await tx.$queryRaw`SELECT id FROM jobs WHERE id = ${jobId} FOR SHARE`;
        }

        const job = await tx.job.findUnique({
          where: { id: jobId },
          include: { stages: { orderBy: { stageOrder: 'asc' } } },
        });
        if (!job || job.status !== JobStatus.PUBLISHED) {
          throw new DomainError(
            'APPLY_JOB_NOT_OPEN',
            'Vị trí tuyển dụng này hiện không mở nhận hồ sơ',
          );
        }

        const appliedStage = job.stages.find((s) => s.stageCode === StageCode.APPLIED);
        if (!appliedStage) {
          throw new DomainError('JOB_STAGE_ERROR', 'Job chưa có vòng APPLIED');
        }

        // Quét trùng lặp (D09): ưu tiên khớp email trước, sau đó phone
        let candidate = await tx.candidate.findUnique({ where: { email } });
        if (!candidate && phone) {
          candidate = await tx.candidate.findFirst({ where: { phone } });
        }

        let isDuplicateCandidate = false;
        if (candidate) {
          isDuplicateCandidate = true;
          const alreadyInSameJob = await tx.application.findUnique({
            where: { jobId_candidateId: { jobId, candidateId: candidate.id } },
          });
          if (alreadyInSameJob) {
            throw new DomainError(
              'APPLY_DUPLICATE_JOB',
              'Bạn đã nộp hồ sơ cho vị trí tuyển dụng này trước đó',
              409,
            );
          }
          // Critical #1: chỉ gắn userId khi đúng email tài khoản đăng nhập VÀ candidate chưa có chủ khác
          const canAttachExistingUserId =
            canBindActorOwnership &&
            candidate.email === normalizedActorEmail &&
            (candidate.userId === null || candidate.userId === undefined);

          candidate = await tx.candidate.update({
            where: { id: candidate.id },
            data: {
              fullName,
              phone: phone ?? candidate.phone,
              resumeUrl,
              ...(canAttachExistingUserId ? { userId: actor!.id } : {}),
            },
          });
        } else {
          candidate = await tx.candidate.create({
            data: {
              fullName,
              email,
              phone,
              resumeUrl,
              ...(canBindActorOwnership ? { userId: actor!.id } : {}),
            },
          });
        }

        const application = await tx.application.create({
          data: {
            jobId,
            candidateId: candidate.id,
            currentStageId: appliedStage.id,
            resumeUrl, // Snapshot CV tại thời điểm nộp (D09)
            resumeOriginalName: dto.resumeOriginalName ?? null,
            resumeMimeType: dto.resumeMimeType ?? null,
            status: ApplicationStatus.ACTIVE,
          },
        });

        await tx.applicationLog.create({
          data: {
            applicationId: application.id,
            fromStageId: null,
            toStageId: appliedStage.id,
            changedBy: null,
            note: isDuplicateCandidate
              ? 'Ứng viên nộp hồ sơ (Phát hiện trùng lịch sử ứng viên cũ)'
              : 'Ứng viên nộp hồ sơ mới',
          },
        });

        return {
          applicationId: application.id,
          trackingToken: application.trackingToken,
          isDuplicateCandidate,
        };
      });
    } catch (err) {
      const prismaErr = err as { code?: string; meta?: { target?: string | string[] } };
      if (prismaErr?.code === 'P2002') {
        const rawTarget = prismaErr.meta?.target;
        const targetStr = Array.isArray(rawTarget)
          ? rawTarget.join(',').toLowerCase()
          : String(rawTarget ?? '').toLowerCase();
        const isDuplicateJobApplication =
          targetStr.includes('job_id') ||
          targetStr.includes('jobid') ||
          targetStr.includes('candidate_id') ||
          targetStr.includes('candidateid') ||
          targetStr.includes('applications_job_id_candidate_id_key');
        if (isDuplicateJobApplication) {
          throw new DomainError(
            'APPLY_DUPLICATE_JOB',
            'Bạn đã nộp hồ sơ cho vị trí tuyển dụng này trước đó',
            409,
          );
        }
        throw new DomainError(
          'CONFLICT',
          'Dữ liệu bị trùng lặp với bản ghi đã tồn tại',
          409,
        );
      }
      throw err;
    }
  }
}

@Controller('api')
export class CandidateController {
  constructor(private readonly service: CandidateService) {}

  @Public()
  @UseGuards(OptionalJwtAuthGuard)
  @Throttle({ default: { limit: 5, ttl: 60_000 } })
  @Post('public/jobs/:id/apply')
  @UseInterceptors(
    FileInterceptor('resume', {
      storage: memoryStorage(),
      limits: { fileSize: MAX_RESUME_BYTES },
    }),
  )
  async apply(
    @Param('id', ParseIntPipe) jobId: number,
    @UploadedFile() file: Express.Multer.File | undefined,
    @Body() body: { fullName: string; email: string; phone?: string },
    @CurrentUser() actor?: AuthenticatedUser,
  ) {
    if (!file || !file.buffer) {
      throw new DomainError(
        'APPLY_INVALID_FILE',
        'Chỉ chấp nhận tệp CV hợp lệ định dạng .PDF hoặc .DOCX (≤ 5MB)',
        400,
      );
    }

    const { ext, normalizedMime } = validateResumeBuffer(
      file.buffer,
      file.originalname,
      file.mimetype,
    );

    await fs.promises.mkdir(UPLOAD_DIR, { recursive: true });
    const filename = `${randomUUID()}${ext}`;
    const savedAbsPath = path.join(UPLOAD_DIR, filename);
    await fs.promises.writeFile(savedAbsPath, file.buffer);

    try {
      return await this.service.applyToJob(
        jobId,
        {
          fullName: body.fullName,
          email: body.email,
          phone: body.phone,
          resumeUrl: `/uploads/${filename}`,
          resumeOriginalName: file.originalname,
          resumeMimeType: normalizedMime,
        },
        actor,
      );
    } catch (err) {
      await fs.promises.unlink(savedAbsPath).catch(() => undefined);
      throw err;
    }
  }
}

@Module({
  controllers: [CandidateController],
  providers: [CandidateService],
  exports: [CandidateService],
})
export class CandidateModule {}

