import { CanActivate, ExecutionContext, ForbiddenException, Injectable, UnauthorizedException } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { JwtService } from '@nestjs/jwt';
import { IS_PUBLIC, ROLES } from '../common/auth.decorators';
import { UserRole } from '../users/user.entity';
import { UsersService } from '../users/users.service';
import { JwtPayload } from './auth.service';

/**
 * Global: toda ruta pide un token válido salvo las marcadas con @Public().
 * Además verifica que el usuario siga activo (si lo desactivan, pierde el acceso al instante).
 */
@Injectable()
export class JwtAuthGuard implements CanActivate {
  constructor(
    private readonly reflector: Reflector,
    private readonly jwt: JwtService,
    private readonly users: UsersService,
  ) {}

  async canActivate(ctx: ExecutionContext): Promise<boolean> {
    const isPublic = this.reflector.getAllAndOverride<boolean>(IS_PUBLIC, [ctx.getHandler(), ctx.getClass()]);
    if (isPublic) return true;

    const req = ctx.switchToHttp().getRequest();
    const [scheme, token] = String(req.headers.authorization ?? '').split(' ');
    if (scheme !== 'Bearer' || !token) throw new UnauthorizedException('Falta iniciar sesión');

    let payload: JwtPayload;
    try {
      payload = await this.jwt.verifyAsync<JwtPayload>(token);
    } catch {
      throw new UnauthorizedException('La sesión expiró, volvé a iniciar sesión');
    }

    const user = await this.users.findOne(payload.sub).catch(() => null);
    if (!user || !user.active) throw new UnauthorizedException('Usuario inactivo');
    req.user = { id: user.id, email: user.email, name: user.name, role: user.role };
    return true;
  }
}

/** Global: aplica @Roles(...) si la ruta o el controller lo tienen. */
@Injectable()
export class RolesGuard implements CanActivate {
  constructor(private readonly reflector: Reflector) {}

  canActivate(ctx: ExecutionContext): boolean {
    const roles = this.reflector.getAllAndOverride<UserRole[]>(ROLES, [ctx.getHandler(), ctx.getClass()]);
    if (!roles?.length) return true;
    const user = ctx.switchToHttp().getRequest().user;
    if (!user || !roles.includes(user.role)) throw new ForbiddenException('No tenés permiso para esta acción');
    return true;
  }
}
