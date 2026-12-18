import { Role } from '@prisma/client';
import { DomainError } from '../domain/domain-error';
import { AuthenticatedUser } from './auth-guards';

const UUID_REGEX =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

function isPlainObject(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

/**
 * Kiểm soát phạm vi phòng ban cho các tài nguyên nội bộ (OWASP A01 / RBAC Scope).
 */
export function assertDepartmentScope(
  actor: AuthenticatedUser,
  targetDepartmentId: number | null,
): void {
  if (actor.role === Role.ADMIN || actor.role === Role.HR) {
    return;
  }

  if (actor.role === Role.HIRING_MANAGER) {
    if (
      actor.departmentId !== null &&
      targetDepartmentId !== null &&
      actor.departmentId === targetDepartmentId
    ) {
      return;
    }
    throw new DomainError(
      'RBAC_SCOPE_DENIED',
      'Bạn chỉ được phép truy cập dữ liệu trong phòng ban mình phụ trách',
      403,
    );
  }

  throw new DomainError(
    'RBAC_FORBIDDEN',
    'Bạn không có quyền thực hiện thao tác này',
    403,
  );
}

/**
 * Xác thực chuỗi UUID trước khi truy vấn cột @db.Uuid của PostgreSQL (tránh lỗi 500 P2023).
 */
export function assertValidUuid(
  token: string,
  errorCode = 'TRACK_NOT_FOUND',
): void {
  if (typeof token !== 'string' || !UUID_REGEX.test(token)) {
    throw new DomainError(
      errorCode,
      'Không tìm thấy hồ sơ với mã tra cứu này',
      404,
    );
  }
}

/**
 * Loại bỏ thông tin lương nhạy cảm khỏi payload trả về cho vai trò INTERVIEWER.
 */
export function stripSensitiveSalary<T extends Record<string, unknown>>(
  actorRole: Role,
  record: T,
): T {
  if (actorRole !== Role.INTERVIEWER) {
    return record;
  }

  const copy: Record<string, unknown> = { ...record };
  delete copy.salaryRange;
  delete copy.offerSalary;

  if (isPlainObject(copy.requisition)) {
    const reqCopy: Record<string, unknown> = { ...copy.requisition };
    delete reqCopy.salaryRange;
    copy.requisition = reqCopy;
  }

  if (isPlainObject(copy.job)) {
    const jobCopy: Record<string, unknown> = { ...copy.job };
    delete jobCopy.salaryRange;
    copy.job = jobCopy;
  }

  return copy as T;
}
