import { ArgumentsHost, ForbiddenException, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
import { Role, UserStatus } from '@prisma/client';
import { DomainExceptionFilter } from '../../shared/filters/domain-exception.filter';
import { AuthService, resolveJwtSecret } from './auth.module';

// eslint-disable-next-line @typescript-eslint/no-require-imports
const bcryptLib = require('bcryptjs');

describe('Spec 001 — Auth, Registration & 5-Role RBAC (S1.1–S1.6)', () => {
  function createMockEnv() {
    const users: any[] = [];
    const departments: any[] = [
      {
        id: 1,
        name: 'Engineering',
        managerId: 99,
        manager: { id: 99, fullName: 'Lead', email: 'lead.secret@ats.local' },
        _count: { members: 5, requisitions: 2 },
      },
    ];
    const auditRecords: any[] = [];

    const prisma: any = {
      user: {
        findUnique: jest.fn(async ({ where }: any) => {
          if (where.email) {
            return users.find((u) => u.email === where.email) ?? null;
          }
          if (where.id) {
            return users.find((u) => u.id === where.id) ?? null;
          }
          return null;
        }),
        create: jest.fn(async ({ data, select }: any) => {
          const created = {
            id: users.length + 1,
            email: data.email,
            fullName: data.fullName,
            passwordHash: data.passwordHash,
            role: data.role,
            departmentId: data.departmentId ?? null,
            status: UserStatus.ACTIVE,
            createdAt: new Date(),
            department: departments.find((d) => d.id === data.departmentId) ?? null,
          };
          users.push(created);
          if (select && !select.passwordHash) {
            const { passwordHash, ...safe } = created;
            return safe;
          }
          return created;
        }),
        findMany: jest.fn(async ({ where }: any) => {
          return users
            .filter((u) => (!where?.role ? true : u.role === where.role))
            .map(({ passwordHash, ...safe }) => safe);
        }),
        update: jest.fn(async ({ where, data }: any) => {
          const found = users.find((u) => u.id === where.id);
          if (!found) throw new Error('Not found');
          Object.assign(found, data);
          const { passwordHash, ...safe } = found;
          return safe;
        }),
      },
      department: {
        findMany: jest.fn(async (args?: any) => {
          if (args?.select) {
            return departments.map((d) => {
              const out: Record<string, unknown> = {};
              for (const k of Object.keys(args.select)) {
                if (args.select[k]) out[k] = d[k];
              }
              return out;
            });
          }
          return departments;
        }),
        create: jest.fn(async ({ data }: any) => {
          const d = { id: departments.length + 1, name: data.name, managerId: data.managerId };
          departments.push(d);
          return d;
        }),
        update: jest.fn(async ({ where, data }: any) => {
          const found = departments.find((d) => d.id === where.id);
          if (!found) throw new Error('Department not found');
          Object.assign(found, data);
          return found;
        }),
      },
      $transaction: jest.fn(async (cb: any) => cb(prisma)),
    };

    const audit: any = {
      record: jest.fn(async (entry: any) => {
        auditRecords.push(entry);
      }),
    };

    const jwt = new JwtService({ secret: 'test-secret' });
    const service = new (AuthService as any)(prisma, jwt, audit) as AuthService;
    return { service, users, departments, auditRecords, audit };
  }

  it('S1.1: Đăng ký thành công với email được chuẩn hóa chữ thường, băm bcrypt và trả về accessToken + Role', async () => {
    const { service, users } = createMockEnv();
    const res = await service.register({
      fullName: '  Nguyễn Quốc Tuấn ',
      email: '  Tuan.Nguyen@ATS.local ',
      password: 'Password@123',
    });

    expect(res.accessToken).toBeDefined();
    expect(res.user.email).toBe('tuan.nguyen@ats.local');
    expect(res.user.role).toBe(Role.CANDIDATE);
    expect(res.user.departmentId).toBeNull();
    expect(users[0].passwordHash).not.toBe('Password@123');
  });

  it('OWASP P0: register luôn khóa cứng Role.CANDIDATE và departmentId = null dù payload gửi role ADMIN & departmentId', async () => {
    const { service, users } = createMockEnv();
    const res = await (service.register as any)({
      fullName: 'Attacker',
      email: 'attacker@evil.vn',
      password: 'Password@123',
      role: Role.ADMIN,
      departmentId: 1,
    });

    expect(res.user.role).toBe(Role.CANDIDATE);
    expect(res.user.departmentId).toBeNull();
    expect(users[0].role).toBe(Role.CANDIDATE);
    expect(users[0].departmentId).toBeNull();
  });

  it('OWASP P0: register & createUser từ chối mật khẩu yếu (< 8 ký tự hoặc thiếu hoa/thường/số) và email sai định dạng', async () => {
    const { service } = createMockEnv();

    for (const weak of ['123456', 'password1', 'PASSWORD1', 'Password', 'Pass1']) {
      await expect(
        service.register({
          fullName: 'Weak User',
          email: 'weak@ats.local',
          password: weak,
        }),
      ).rejects.toMatchObject({ code: 'USER_INVALID', status: 400 });

      await expect(
        service.createUser({
          fullName: 'Weak Internal',
          email: 'weak.int@ats.local',
          password: weak,
          role: Role.HR,
        }),
      ).rejects.toMatchObject({ code: 'USER_INVALID', status: 400 });
    }

    await expect(
      service.register({
        fullName: 'Bad Email',
        email: 'not-an-email',
        password: 'Password@123',
      }),
    ).rejects.toMatchObject({ code: 'USER_INVALID', status: 400 });
  });

  it('S1.2: Chặn đăng ký trùng Email (không phân biệt hoa/thường & khoảng trắng) với mã USER_EMAIL_TAKEN (409)', async () => {
    const { service } = createMockEnv();
    await service.register({
      fullName: 'Cand One',
      email: 'cand@ats.local',
      password: 'Password@123',
    });

    await expect(
      service.register({
        fullName: 'Cand Duplicate',
        email: '  CAND@ats.local ',
        password: 'Password@123',
      }),
    ).rejects.toMatchObject({
      code: 'USER_EMAIL_TAKEN',
      status: 409,
    });
  });

  it('S1.3 & S1.4: Đăng nhập hợp lệ thành công; sai mật khẩu hoặc tài khoản INACTIVE bị chặn với AUTH_INVALID_CREDENTIALS (401) và chống timing oracle', async () => {
    const { service } = createMockEnv();
    const created = await service.createUser({
      fullName: 'Trần Minh Quân',
      email: 'hm@ats.local',
      password: 'Password@123',
      role: Role.HIRING_MANAGER,
      departmentId: 1,
    });

    const loginOk = await service.login(' HM@ats.local ', 'Password@123');
    expect(loginOk.user.role).toBe(Role.HIRING_MANAGER);
    expect(loginOk.user.departmentName).toBe('Engineering');

    await expect(service.login('hm@ats.local', 'WrongPass')).rejects.toMatchObject({
      code: 'AUTH_INVALID_CREDENTIALS',
      status: 401,
    });

    // Timing oracle defense: non-existent user still executes bcrypt.compare
    const compareSpy = jest.spyOn(bcryptLib, 'compare');
    await expect(service.login('ghost@ats.local', 'Password@123')).rejects.toMatchObject({
      code: 'AUTH_INVALID_CREDENTIALS',
      status: 401,
    });
    expect(compareSpy).toHaveBeenCalled();

    // Khóa tài khoản -> đăng nhập bị từ chối và vẫn chạy bcrypt.compare
    compareSpy.mockClear();
    await service.updateUserStatus(created.id, UserStatus.INACTIVE);
    await expect(service.login('hm@ats.local', 'Password@123')).rejects.toMatchObject({
      code: 'AUTH_INVALID_CREDENTIALS',
      status: 401,
    });
    expect(compareSpy).toHaveBeenCalled();
    compareSpy.mockRestore();
  });

  it('S1.5 & S1.6: Admin tạo tài khoản nội bộ (không lộ passwordHash), quản lý Phòng ban và ghi audit_logs đầy đủ', async () => {
    const { service, auditRecords } = createMockEnv();
    const adminActor = {
      id: 1,
      email: 'admin@ats.local',
      fullName: 'Admin',
      role: Role.ADMIN,
      departmentId: 1,
    };

    const hm = await (service.createUser as any)(
      {
        email: 'lead@ats.local',
        fullName: 'Lê Trưởng Phòng',
        password: 'Password@123',
        role: Role.HIRING_MANAGER,
      },
      adminActor,
    );

    expect((hm as any).passwordHash).toBeUndefined();

    const dept = await (service.createDepartment as any)(
      {
        name: 'Data & AI Platform',
        managerId: hm.id,
      },
      adminActor,
    );
    expect(dept.name).toBe('Data & AI Platform');
    expect(dept.managerId).toBe(hm.id);

    const updatedUser = await (service.updateUserRole as any)(hm.id, Role.HR, dept.id, adminActor);
    expect(updatedUser.role).toBe(Role.HR);

    await (service.updateUserStatus as any)(hm.id, UserStatus.INACTIVE, adminActor);

    const updatedDept = await (service.updateDepartment as any)(
      dept.id,
      {
        name: 'Data & AI Core',
        managerId: hm.id,
      },
      adminActor,
    );
    expect(updatedDept.name).toBe('Data & AI Core');

    const actions = auditRecords.map((r) => r.action);
    expect(actions).toEqual(
      expect.arrayContaining([
        'USER_CREATE',
        'DEPARTMENT_CREATE',
        'USER_ROLE_UPDATE',
        'USER_STATUS_UPDATE',
        'DEPARTMENT_UPDATE',
      ]),
    );
  });

  it('OWASP P0: listPublicDepartments chỉ trả về { id, name }, không lộ email trưởng phòng hay số liệu nội bộ', async () => {
    const { service } = createMockEnv();
    const pub = await (service as any).listPublicDepartments();
    expect(pub).toEqual([{ id: 1, name: 'Engineering' }]);
    expect((pub[0] as any).manager).toBeUndefined();
    expect((pub[0] as any)._count).toBeUndefined();
  });

  it('OWASP P0: DomainExceptionFilter trả RBAC_FORBIDDEN cho 403, ánh xạ P2002/P2025 và ẩn chi tiết lỗi 500 nội bộ', () => {
    const filter = new DomainExceptionFilter();
    const invoke = (err: unknown) => {
      let statusCode = 0;
      let body: any = null;
      const res = {
        status: (code: number) => {
          statusCode = code;
          return {
            json: (payload: any) => {
              body = payload;
            },
          };
        },
      };
      const host = {
        switchToHttp: () => ({ getResponse: () => res }),
      } as unknown as ArgumentsHost;
      filter.catch(err, host);
      return { statusCode, body };
    };

    const r403 = invoke(new ForbiddenException('Forbidden'));
    expect(r403.statusCode).toBe(403);
    expect(r403.body.code).toBe('RBAC_FORBIDDEN');

    const rDup = invoke({ code: 'P2002', message: 'Unique constraint failed on email' });
    expect(rDup.statusCode).toBe(409);
    expect(rDup.body.code).toBe('CONFLICT');

    const rNotFound = invoke({ code: 'P2025', message: 'Record to update not found' });
    expect(rNotFound.statusCode).toBe(404);
    expect(rNotFound.body.code).toBe('NOT_FOUND');

    const loggerSpy = jest.spyOn(Logger.prototype, 'error').mockImplementation(() => undefined);
    const r500 = invoke(new Error('SELECT * FROM users WHERE secret_password_hash=...'));
    expect(r500.statusCode).toBe(500);
    expect(r500.body.code).toBe('INTERNAL_ERROR');
    expect(r500.body.message).toBe('Lỗi máy chủ nội bộ');
    expect(r500.body.message).not.toContain('secret_password_hash');
    expect(loggerSpy).toHaveBeenCalled();
    loggerSpy.mockRestore();
  });

  it('OWASP P0: resolveJwtSecret ném lỗi khởi động khi NODE_ENV=production mà thiếu hoặc dùng default JWT_SECRET', () => {
    const prodMissing = new ConfigService({ NODE_ENV: 'production' });
    expect(() => resolveJwtSecret(prodMissing)).toThrow();

    const prodDefault = new ConfigService({
      NODE_ENV: 'production',
      JWT_SECRET: 'change-me-in-production',
    });
    expect(() => resolveJwtSecret(prodDefault)).toThrow();

    const prodValid = new ConfigService({
      NODE_ENV: 'production',
      JWT_SECRET: 'super-strong-prod-secret-value-2026',
    });
    expect(resolveJwtSecret(prodValid)).toBe('super-strong-prod-secret-value-2026');

    // Fix Round 1: production secret < 32 ký tự bị từ chối
    const prodTooShort = new ConfigService({
      NODE_ENV: 'production',
      JWT_SECRET: 'short-secret-1234567890',
    });
    expect(() => resolveJwtSecret(prodTooShort)).toThrow();
  });

  it('Fix Round 1: Validate enum Role/UserStatus và chống lỗi 500 khi email/password không phải kiểu string', async () => {
    const { service } = createMockEnv();

    await expect(
      service.createUser({
        email: 'badrole@ats.local',
        fullName: 'Bad Role',
        password: 'Password@123',
        role: 'SUPER_ADMIN' as any,
      }),
    ).rejects.toMatchObject({ code: 'USER_INVALID', status: 400 });

    await expect(
      service.updateUserStatus(1, 'DELETED' as any),
    ).rejects.toMatchObject({ code: 'USER_INVALID', status: 400 });

    await expect(
      service.listUsers('UNKNOWN_ROLE' as any),
    ).rejects.toMatchObject({ code: 'USER_INVALID', status: 400 });

    // Non-string email / password -> trả lỗi nghiệp vụ sạch (không ném TypeError 500)
    await expect(
      service.register({
        fullName: { $ne: '' } as any,
        email: 12345 as any,
        password: ['Password@123'] as any,
      }),
    ).rejects.toMatchObject({ code: 'USER_INVALID', status: 400 });

    await expect(
      service.login({ $ne: '' } as any, 99999 as any),
    ).rejects.toMatchObject({ code: 'AUTH_INVALID_CREDENTIALS', status: 401 });
  });
});
