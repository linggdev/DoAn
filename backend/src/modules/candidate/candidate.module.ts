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
    const fullName = (dto.fullName ?? '').trim();
    const email = normalizeEmail(dto.email);
    const phone = normalizePhone(dto.phone);
    if (!fullName || !email) {
      throw new DomainError('APPLY_INVALID_INPUT', 'Vui lòng nhập đầy đủ họ tên và email');
    }

    const resumeUrl = (dto.resumeUrl ?? '').trim();
    if (!resumeUrl) {
      throw new DomainError(
        'APPLY_INVALID_FILE',
        'Vui lòng đính kèm tệp CV hợp lệ định dạng .PDF hoặc .DOCX (≤ 5MB)',
        400,
      );
    }

    const job = await this.prisma.job.findUnique({
      where: { id: jobId },
      include: { stages: { orderBy: { stageOrder: 'asc' } } },
    });
    if (!job || job.status !== JobStatus.PUBLISHED) {
      throw new DomainError('APPLY_JOB_NOT_OPEN', 'Vị trí tuyển dụng này hiện không mở nhận hồ sơ');
    }

    const appliedStage = job.stages.find((s) => s.stageCode === StageCode.APPLIED);
    if (!appliedStage) {
      throw new DomainError('JOB_STAGE_ERROR', 'Job chưa có vòng APPLIED');
    }

    const candidateUserId = actor?.role === Role.CANDIDATE ? actor.id : null;

    try {
      return await this.prisma.$transaction(async (tx) => {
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
          candidate = await tx.candidate.update({
            where: { id: candidate.id },
            data: {
              fullName,
              phone: phone ?? candidate.phone,
              resumeUrl,
              ...(candidateUserId !== null && !candidate.userId
                ? { userId: candidateUserId }
                : {}),
            },
          });
        } else {
          candidate = await tx.candidate.create({
            data: {
              fullName,
              email,
              phone,
              resumeUrl,
              ...(candidateUserId !== null ? { userId: candidateUserId } : {}),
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
      if ((err as { code?: string })?.code === 'P2002') {
        throw new DomainError(
          'APPLY_DUPLICATE_JOB',
          'Bạn đã nộp hồ sơ cho vị trí tuyển dụng này trước đó',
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

