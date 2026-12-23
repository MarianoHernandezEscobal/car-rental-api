import { BadRequestException, Injectable, UnauthorizedException } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import * as bcrypt from 'bcryptjs';
import { AuthUser } from '../common/auth.decorators';
import { UsersService } from '../users/users.service';

export type JwtPayload = { sub: number; email: string; name: string; role: AuthUser['role'] };

@Injectable()
export class AuthService {
  constructor(
    private readonly users: UsersService,
    private readonly jwt: JwtService,
  ) {}

  async login(email: string, password: string) {
    const user = await this.users.findByEmailWithPassword(email);
    // Mismo mensaje si no existe o si la contraseña está mal: no revela qué emails existen.
    if (!user || !user.active || !(await bcrypt.compare(password, user.passwordHash))) {
      throw new UnauthorizedException('Email o contraseña incorrectos');
    }
    const payload: JwtPayload = { sub: user.id, email: user.email, name: user.name, role: user.role };
    return {
      token: await this.jwt.signAsync(payload),
      user: { id: user.id, name: user.name, email: user.email, role: user.role },
    };
  }

  async changePassword(userId: number, currentPassword: string, newPassword: string) {
    const user = await this.users.findByIdWithPassword(userId);
    if (!user || !(await bcrypt.compare(currentPassword, user.passwordHash))) {
      throw new BadRequestException('La contraseña actual no es correcta');
    }
    await this.users.setPassword(userId, newPassword);
  }
}
