import { createParamDecorator, ExecutionContext, SetMetadata } from '@nestjs/common';
import { UserRole } from '../users/user.entity';

export const IS_PUBLIC = 'isPublic';
/** La ruta no pide login. */
export const Public = () => SetMetadata(IS_PUBLIC, true);

export const ROLES = 'roles';
/** Solo para estos roles (además de estar logueado). */
export const Roles = (...roles: UserRole[]) => SetMetadata(ROLES, roles);

export type AuthUser = { id: number; email: string; name: string; role: UserRole };

/** El usuario logueado (lo carga JwtAuthGuard). */
export const CurrentUser = createParamDecorator(
  (_: unknown, ctx: ExecutionContext): AuthUser => ctx.switchToHttp().getRequest().user,
);
