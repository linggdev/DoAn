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
  Query,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JwtModule, JwtService } from '@nestjs/jwt';
import { PassportModule, PassportStrategy } from '@nestjs/passport';
import { Throttle } from '@nestjs/throttler';
import { Role, UserStatus } from '@prisma/client';
import * as bcrypt from 'bcryptjs';
import { ExtractJwt, Strategy } from 'passport-jwt';
import { AuditWriterService } from '../../shared/audit/audit-writer.service';
import { AuthenticatedUser, CurrentUser, Public, Roles } from '../../shared/auth/auth-guards';
import { PrismaService } from '../../shared/database/prisma.service';
import { DomainError } from '../../shared/domain/domain-error';

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
// Valid 60-char bcrypt hash used exclusively to equalize login timing when account is missing/inactive.
const DUMMY_BCRYPT_HASH = '$2b$10$CwTycUXWue0Thq9StjUM0uJ8l1uH8Z4sP6L7G.qW4x8Z8O9m1K2Wy';

export function resolveJwtSecret(config?: ConfigService): string {
  const secret = config?.get<string>('JWT_SECRET') ?? process.env.JWT_SECRET;
  const nodeEnv = config?.get<string>('NODE_ENV') ?? process.env.NODE_ENV;
  const trimmed = typeof secret === 'string' ? secret.trim() : '';
  if (
    nodeEnv === 'production' &&
    (!trimmed || trimmed === 'change-me-in-production' || trimmed.length < 32)
  ) {
    throw new Error(
      'JWT_SECRET must be set to a strong non-default secret (>= 32 chars) in production',
    );
  }
  return trimmed || 'change-me-in-production';
}

function assertValidEmailAndPassword(fullName: string, email: string, password: string): void {
  if (!fullName || !email || !EMAIL_REGEX.test(email)) {
    throw new DomainError('USER_INVALID', 'Vui lòng nhập đầy đủ họ tên và email đúng định dạng');
  }
  if (
    typeof password !== 'string' ||
    password.length < 8 ||
    !/[A-Z]/.test(password) ||
    !/[a-z]/.test(password) ||
    !/\d/.test(password)
  ) {
    throw new DomainError(
      'USER_INVALID',
      'Mật khẩu phải có tối thiểu 8 ký tự, bao gồm chữ hoa, chữ thường và chữ số',
    );
  }
}

@Injectable()
export class JwtStrategy extends PassportStrategy(Strategy) {
  constructor(
    private readonly prisma: PrismaService,
    @Optional() config?: ConfigService,
  ) {
    super({
      jwtFromRequest: ExtractJwt.fromAuthHeaderAsBearerToken(),
      ignoreExpiration: false,
      secretOrKey: resolveJwtSecret(config),
    });
  }

  async validate(payload: { sub: number }): Promise<AuthenticatedUser> {
    const user = await this.prisma.user.findUnique({ where: { id: payload.sub } });
    if (!user || user.status !== UserStatus.ACTIVE) {
      throw new DomainError('AUTH_UNAUTHORIZED', 'Tài khoản không hợp lệ hoặc đã bị khóa', 401);
    }
    return {
      id: user.id,
      email: user.email,
      fullName: user.fullName,
      role: user.role,
      departmentId: user.departmentId,
    };
  }
}

@Injectable()
export class AuthService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly jwt: JwtService,
    @Optional() private readonly audit?: AuditWriterService,
  ) {}

  async register(dto: { fullName: string; email: string; password: string }) {
    if (
      typeof dto?.email !== 'string' ||
      typeof dto?.fullName !== 'string' ||
      typeof dto?.password !== 'string'
    ) {
      throw new DomainError('USER_INVALID', 'Dữ liệu đăng ký không hợp lệ');
    }
    const email = dto.email.trim().toLowerCase();
    const fullName = dto.fullName.trim();
    assertValidEmailAndPassword(fullName, email, dto.password);

    const existing = await this.prisma.user.findUnique({ where: { email } });
    if (existing) {
      throw new DomainError('USER_EMAIL_TAKEN', `Email "${email}" đã được đăng ký trước đó`, 409);
    }
    const passwordHash = await bcrypt.hash(dto.password, 10);
    // OWASP P0: khóa cứng Role.CANDIDATE và departmentId = null cho đăng ký công khai
    const user = await this.prisma.user.create({
      data: {
        email,
        fullName,
        passwordHash,
        role: Role.CANDIDATE,
        departmentId: null,
      },
      include: { department: true },
    });
    const accessToken = await this.jwt.signAsync({
      sub: user.id,
      email: user.email,
      role: user.role,
      departmentId: user.departmentId,
    });
    return {
      accessToken,
      user: {
        id: user.id,
        email: user.email,
        fullName: user.fullName,
        role: user.role,
        departmentId: user.departmentId,
        departmentName: user.department?.name ?? null,
      },
    };
  }

  async login(email: string, password: string) {
    if (typeof email !== 'string' || typeof password !== 'string') {
      await bcrypt.compare('', DUMMY_BCRYPT_HASH);
      throw new DomainError('AUTH_INVALID_CREDENTIALS', 'Email hoặc mật khẩu không chính xác', 401);
    }
    const normalizedEmail = email.trim().toLowerCase();
    const user = await this.prisma.user.findUnique({
      where: { email: normalizedEmail },
      include: { department: true },
    });
    if (!user || user.status !== UserStatus.ACTIVE) {
      await bcrypt.compare(password, DUMMY_BCRYPT_HASH);
      throw new DomainError('AUTH_INVALID_CREDENTIALS', 'Email hoặc mật khẩu không chính xác', 401);
    }
    const matched = await bcrypt.compare(password, user.passwordHash);
    if (!matched) {
      throw new DomainError('AUTH_INVALID_CREDENTIALS', 'Email hoặc mật khẩu không chính xác', 401);
    }
    const accessToken = await this.jwt.signAsync({
      sub: user.id,
      email: user.email,
      role: user.role,
      departmentId: user.departmentId,
    });
    return {
      accessToken,
      user: {
        id: user.id,
        email: user.email,
        fullName: user.fullName,
        role: user.role,
        departmentId: user.departmentId,
        departmentName: user.department?.name ?? null,
      },
    };
  }

  async listUsers(role?: Role) {
    if (role !== undefined && (role as unknown) !== '' && !Object.values(Role).includes(role)) {
      throw new DomainError('USER_INVALID', 'Vai trò lọc người dùng không hợp lệ');
    }
    return this.prisma.user.findMany({
      where: role ? { role } : undefined,
      select: {
        id: true,
        email: true,
        fullName: true,
        role: true,
        departmentId: true,
        status: true,
        createdAt: true,
        department: { select: { id: true, name: true } },
      },
      orderBy: { id: 'asc' },
    });
  }

  async createUser(
    dto: {
      email: string;
      fullName: string;
      password: string;
      role: Role;
      departmentId?: number | null;
    },
    actor?: AuthenticatedUser,
  ) {
    if (
      typeof dto?.email !== 'string' ||
      typeof dto?.fullName !== 'string' ||
      typeof dto?.password !== 'string' ||
      !Object.values(Role).includes(dto.role)
    ) {
      throw new DomainError('USER_INVALID', 'Thông tin tài khoản hoặc vai trò không hợp lệ');
    }
    const email = dto.email.trim().toLowerCase();
    const fullName = dto.fullName.trim();
    assertValidEmailAndPassword(fullName, email, dto.password);

    const existing = await this.prisma.user.findUnique({ where: { email } });
    if (existing) {
      throw new DomainError('USER_EMAIL_TAKEN', `Email "${email}" đã được sử dụng`, 409);
    }
    const passwordHash = await bcrypt.hash(dto.password, 10);
    const created = await this.prisma.user.create({
      data: {
        email,
        fullName,
        passwordHash,
        role: dto.role,
        departmentId: dto.departmentId ?? null,
      },
      select: {
        id: true,
        email: true,
        fullName: true,
        role: true,
        departmentId: true,
        status: true,
        createdAt: true,
      },
    });
    await this.audit?.record({
      actorId: actor?.id ?? null,
      actorRole: actor?.role ?? null,
      action: 'USER_CREATE',
      entityType: 'User',
      entityId: created.id,
      departmentId: created.departmentId,
      metadataJson: { email: created.email, role: created.role },
    });
    return created;
  }

  async updateUserStatus(id: number, status: UserStatus, actor?: AuthenticatedUser) {
    if (!Object.values(UserStatus).includes(status)) {
      throw new DomainError('USER_INVALID', 'Trạng thái tài khoản không hợp lệ');
    }
    const updated = await this.prisma.user.update({
      where: { id },
      data: { status },
      select: { id: true, email: true, fullName: true, role: true, departmentId: true, status: true },
    });
    await this.audit?.record({
      actorId: actor?.id ?? null,
      actorRole: actor?.role ?? null,
      action: 'USER_STATUS_UPDATE',
      entityType: 'User',
      entityId: updated.id,
      departmentId: updated.departmentId,
      metadataJson: { status },
    });
    return updated;
  }

  async updateUserRole(
    id: number,
    role: Role,
    departmentId?: number | null,
    actor?: AuthenticatedUser,
  ) {
    if (!Object.values(Role).includes(role)) {
      throw new DomainError('USER_INVALID', 'Vai trò người dùng không hợp lệ');
    }
    const data: { role: Role; departmentId?: number | null } = { role };
    if (departmentId !== undefined) {
      data.departmentId = departmentId;
    }
    const updated = await this.prisma.user.update({
      where: { id },
      data,
      select: { id: true, email: true, fullName: true, role: true, departmentId: true, status: true },
    });
    await this.audit?.record({
      actorId: actor?.id ?? null,
      actorRole: actor?.role ?? null,
      action: 'USER_ROLE_UPDATE',
      entityType: 'User',
      entityId: updated.id,
      departmentId: updated.departmentId,
      metadataJson: { role: updated.role, departmentId: updated.departmentId },
    });
    return updated;
  }

  async listPublicDepartments() {
    return this.prisma.department.findMany({
      select: { id: true, name: true },
      orderBy: { id: 'asc' },
    });
  }

  async listDepartments() {
    return this.prisma.department.findMany({
      include: {
        manager: { select: { id: true, fullName: true, email: true } },
        _count: { select: { members: true, requisitions: true } },
      },
      orderBy: { id: 'asc' },
    });
  }

  async createDepartment(
    dto: { name: string; managerId?: number | null },
    actor?: AuthenticatedUser,
  ) {
    const name = (dto.name ?? '').trim();
    if (!name) throw new DomainError('DEPT_INVALID', 'Tên phòng ban không được để trống');
    const dept = await this.prisma.$transaction(async (tx) => {
      const created = await tx.department.create({
        data: { name, managerId: dto.managerId ?? null },
      });
      if (dto.managerId) {
        await tx.user.update({
          where: { id: dto.managerId },
          data: { departmentId: created.id },
        });
      }
      return created;
    });
    await this.audit?.record({
      actorId: actor?.id ?? null,
      actorRole: actor?.role ?? null,
      action: 'DEPARTMENT_CREATE',
      entityType: 'Department',
      entityId: dept.id,
      departmentId: dept.id,
      metadataJson: { name: dept.name, managerId: dept.managerId },
    });
    return dept;
  }

  async updateDepartment(
    id: number,
    dto: { name?: string; managerId?: number | null },
    actor?: AuthenticatedUser,
  ) {
    const data: { name?: string; managerId?: number | null } = {};
    if (dto.name !== undefined) {
      const trimmed = dto.name.trim();
      if (!trimmed) throw new DomainError('DEPT_INVALID', 'Tên phòng ban không được để trống');
      data.name = trimmed;
    }
    if (dto.managerId !== undefined) {
      data.managerId = dto.managerId;
    }
    const dept = await this.prisma.$transaction(async (tx) => {
      const updated = await tx.department.update({
        where: { id },
        data,
      });
      if (dto.managerId) {
        await tx.user.update({
          where: { id: dto.managerId },
          data: { departmentId: updated.id },
        });
      }
      return updated;
    });
    await this.audit?.record({
      actorId: actor?.id ?? null,
      actorRole: actor?.role ?? null,
      action: 'DEPARTMENT_UPDATE',
      entityType: 'Department',
      entityId: dept.id,
      departmentId: dept.id,
      metadataJson: { name: dept.name, managerId: dept.managerId },
    });
    return dept;
  }
}

@Controller('api')
export class AuthController {
  constructor(private readonly authService: AuthService) {}

  @Public()
  @Throttle({ default: { limit: 3, ttl: 60_000 } })
  @Post('auth/register')
  register(@Body() body: { fullName: string; email: string; password: string }) {
    return this.authService.register({
      fullName: body.fullName,
      email: body.email,
      password: body.password,
    });
  }

  @Public()
  @Throttle({ default: { limit: 5, ttl: 60_000 } })
  @Post('auth/login')
  login(@Body() body: { email: string; password: string }) {
    return this.authService.login(body.email, body.password);
  }

  @Get('auth/me')
  me(@CurrentUser() user: AuthenticatedUser) {
    return user;
  }

  @Roles(Role.ADMIN, Role.HR, Role.HIRING_MANAGER)
  @Get('users')
  listUsers(@Query('role') role?: Role) {
    return this.authService.listUsers(role);
  }

  @Roles(Role.ADMIN)
  @Post('users')
  createUser(
    @CurrentUser() actor: AuthenticatedUser,
    @Body()
    body: {
      email: string;
      fullName: string;
      password: string;
      role: Role;
      departmentId?: number | null;
    },
  ) {
    return this.authService.createUser(body, actor);
  }

  @Roles(Role.ADMIN)
  @Patch('users/:id/status')
  updateStatus(
    @Param('id', ParseIntPipe) id: number,
    @CurrentUser() actor: AuthenticatedUser,
    @Body() body: { status: UserStatus },
  ) {
    return this.authService.updateUserStatus(id, body.status, actor);
  }

  @Roles(Role.ADMIN)
  @Patch('users/:id/role')
  updateRole(
    @Param('id', ParseIntPipe) id: number,
    @CurrentUser() actor: AuthenticatedUser,
    @Body() body: { role: Role; departmentId?: number | null },
  ) {
    return this.authService.updateUserRole(id, body.role, body.departmentId, actor);
  }

  @Public()
  @Get('departments')
  listPublicDepartments() {
    return this.authService.listPublicDepartments();
  }

  @Roles(Role.ADMIN, Role.HR, Role.HIRING_MANAGER)
  @Get('admin/departments')
  listAdminDepartments() {
    return this.authService.listDepartments();
  }

  @Roles(Role.ADMIN)
  @Post('departments')
  createDepartment(
    @CurrentUser() actor: AuthenticatedUser,
    @Body() body: { name: string; managerId?: number | null },
  ) {
    return this.authService.createDepartment(body, actor);
  }

  @Roles(Role.ADMIN)
  @Patch('departments/:id')
  updateDepartment(
    @Param('id', ParseIntPipe) id: number,
    @CurrentUser() actor: AuthenticatedUser,
    @Body() body: { name?: string; managerId?: number | null },
  ) {
    return this.authService.updateDepartment(id, body, actor);
  }
}

@Module({
  imports: [
    PassportModule,
    JwtModule.registerAsync({
      inject: [ConfigService],
      useFactory: (config: ConfigService) => ({
        secret: resolveJwtSecret(config),
        signOptions: {
          expiresIn: (config.get<string>('JWT_EXPIRES_IN') || '8h') as any,
        },
      }),
    }),
  ],
  controllers: [AuthController],
  providers: [AuthService, JwtStrategy],
  exports: [AuthService],
})
export class AuthModule {}

