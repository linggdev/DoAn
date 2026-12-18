import { Global, Injectable, Logger, Module } from '@nestjs/common';
import { Prisma, Role } from '@prisma/client';
import { PrismaService } from '../database/prisma.service';

export interface AuditEntry {
  actorId?: number | null;
  actorRole?: Role | null;
  action: string;
  entityType: string;
  entityId?: number | null;
  departmentId?: number | null;
  metadataJson?: Prisma.InputJsonValue;
  ipAddress?: string | null;
}

@Injectable()
export class AuditWriterService {
  private readonly logger = new Logger(AuditWriterService.name);

  constructor(private readonly prisma: PrismaService) {}

  async record(entry: AuditEntry): Promise<void> {
    try {
      if (!this.prisma?.auditLog?.create) {
        return;
      }
      await this.prisma.auditLog.create({
        data: {
          actorId: entry.actorId ?? null,
          actorRole: entry.actorRole ?? null,
          action: entry.action,
          entityType: entry.entityType,
          entityId: entry.entityId ?? null,
          departmentId: entry.departmentId ?? null,
          metadataJson: entry.metadataJson,
          ipAddress: entry.ipAddress ?? null,
        },
      });
    } catch (err) {
      this.logger.warn(
        `Không thể ghi audit_logs (${entry.action}): ${(err as Error).message}`,
      );
    }
  }
}

@Global()
@Module({
  providers: [AuditWriterService],
  exports: [AuditWriterService],
})
export class AuditModule {}
