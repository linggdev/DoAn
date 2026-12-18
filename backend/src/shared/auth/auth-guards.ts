import {
  CanActivate,
  createParamDecorator,
  ExecutionContext,
  Injectable,
  SetMetadata,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { AuthGuard } from '@nestjs/passport';
import { Role } from '@prisma/client';
import { DomainError } from '../domain/domain-error';

export const IS_PUBLIC_KEY = 'isPublic';
export const Public = () => SetMetadata(IS_PUBLIC_KEY, true);

export const ROLES_KEY = 'roles';
export const Roles = (...roles: Role[]) => SetMetadata(ROLES_KEY, roles);

export interface AuthenticatedUser {
  id: number;
  email: string;
  fullName: string;
  role: Role;
  departmentId: number | null;
}

export const CurrentUser = createParamDecorator(
  (_data: unknown, ctx: ExecutionContext): AuthenticatedUser => {
    const request = ctx.switchToHttp().getRequest();
    return request.user;
  },
);

@Injectable()
export class JwtAuthGuard extends AuthGuard('jwt') {
  constructor(private readonly reflector: Reflector) {
    super();
  }

  canActivate(context: ExecutionContext) {
    const isPublic = this.reflector.getAllAndOverride<boolean>(IS_PUBLIC_KEY, [
      context.getHandler(),
      context.getClass(),
    ]);
    if (isPublic) return true;
    return super.canActivate(context);
  }

  handleRequest<TUser = AuthenticatedUser>(err: unknown, user: TUser) {
    if (err || !user) {
      throw new DomainError('AUTH_UNAUTHORIZED', 'Vui lòng đăng nhập để tiếp tục', 401);
    }
    return user;
  }
}

/**
 * Guard xác thực JWT tùy chọn (degrade-to-guest) dùng cho các endpoint công khai
 * có hỗ trợ nhận diện người dùng đã đăng nhập (ví dụ `POST /api/public/jobs/:id/apply`
 * để gắn `Candidate.userId`).
 *
 * HỢP ĐỒNG BẮT BUỘC: Vì `JwtAuthGuard` được đăng ký làm `APP_GUARD` toàn cục,
 * mọi endpoint sử dụng `@UseGuards(OptionalJwtAuthGuard)` BẮT BUỘC phải gắn kèm
 * decorator `@Public()` để `JwtAuthGuard` không chặn 401 trước khi chạy guard này.
 *
 * Hành vi degrade-to-guest: trả về `AuthenticatedUser` khi JWT hợp lệ; trả về
 * `undefined` (không ném 401) khi thiếu token hoặc token hết hạn/không hợp lệ.
 */
@Injectable()
export class OptionalJwtAuthGuard extends AuthGuard('jwt') {
  handleRequest<TUser = AuthenticatedUser>(err: unknown, user: TUser) {
    if (err || !user) {
      return undefined as TUser;
    }
    return user;
  }
}

/**
 * Guard kiểm tra vai trò RBAC theo metadata `@Roles(...)`.
 * Ném `DomainError('RBAC_FORBIDDEN', ..., 403)` khi thiếu người dùng hoặc vai trò không khớp.
 */
@Injectable()
export class RolesGuard implements CanActivate {
  constructor(private readonly reflector: Reflector) {}

  canActivate(context: ExecutionContext): boolean {
    const requiredRoles = this.reflector.getAllAndOverride<Role[]>(ROLES_KEY, [
      context.getHandler(),
      context.getClass(),
    ]);
    if (!requiredRoles || requiredRoles.length === 0) return true;

    const { user } = context.switchToHttp().getRequest<{ user?: AuthenticatedUser }>();
    if (!user || !requiredRoles.includes(user.role)) {
      throw new DomainError('RBAC_FORBIDDEN', 'Bạn không có quyền thực hiện thao tác này', 403);
    }
    return true;
  }
}

