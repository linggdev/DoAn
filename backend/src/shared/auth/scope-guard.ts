import { Role } from '@prisma/client';
import { DomainError } from '../domain/domain-error';
import { AuthenticatedUser } from './auth-guards';

const UUID_REGEX =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

const SENSITIVE_SALARY_KEYS = new Set(['salaryRange', 'offerSalary']);

function isPlainObject(value: unknown): value is Record<string, unknown> {
  if (typeof value !== 'object' || value === null || Array.isArray(value)) {
    return false;
  }
  const proto = Object.getPrototypeOf(value);
  return proto === Object.prototype || proto === null;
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
      typeof actor.departmentId === 'number' &&
      typeof targetDepartmentId === 'number' &&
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
 * Loại bỏ đệ quy thông tin lương nhạy cảm (`salaryRange`, `offerSalary`) ở mọi độ sâu
 * khỏi payload trả về cho vai trò `INTERVIEWER`.
 *
 * Dùng `WeakMap` chống vòng lặp tham chiếu, bảo toàn nguyên vẹn `Date`, primitive và
 * các instance class (như `Prisma.Decimal`), đồng thời xử lý an toàn `null`/`undefined`.
 */
export function stripSensitiveSalary<T>(actorRole: Role, record: T): T {
  if (
    actorRole !== Role.INTERVIEWER ||
    record === null ||
    record === undefined
  ) {
    return record;
  }

  const seen = new WeakMap<object, unknown>();

  const sanitize = (value: unknown): unknown => {
    if (value === null || value === undefined || typeof value !== 'object') {
      return value;
    }

    if (seen.has(value)) {
      return seen.get(value);
    }

    if (Array.isArray(value)) {
      const clonedArray: unknown[] = [];
      seen.set(value, clonedArray);
      for (const item of value) {
        clonedArray.push(sanitize(item));
      }
      return clonedArray;
    }

    if (!isPlainObject(value)) {
      // Bảo toàn nguyên vẹn Date, Prisma.Decimal, RegExp, Buffer, v.v.
      return value;
    }

    const clonedObj: Record<string, unknown> = {};
    seen.set(value, clonedObj);
    for (const [key, nested] of Object.entries(value)) {
      if (SENSITIVE_SALARY_KEYS.has(key)) {
        continue;
      }
      clonedObj[key] = sanitize(nested);
    }
    return clonedObj;
  };

  return sanitize(record) as T;
}
