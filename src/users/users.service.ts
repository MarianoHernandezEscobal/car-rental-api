import {
  BadRequestException,
  ConflictException,
  Injectable,
  Logger,
  NotFoundException,
  OnApplicationBootstrap,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { InjectRepository } from '@nestjs/typeorm';
import * as bcrypt from 'bcryptjs';
import { Repository } from 'typeorm';
import { CreateUserDto, UpdateUserDto } from './dto/user.dto';
import { User, UserRole } from './user.entity';

@Injectable()
export class UsersService implements OnApplicationBootstrap {
  private readonly logger = new Logger(UsersService.name);

  constructor(
    @InjectRepository(User) private readonly users: Repository<User>,
    private readonly config: ConfigService,
  ) {}

  /** Si no hay ningún usuario, crea el administrador inicial con ADMIN_EMAIL / ADMIN_PASSWORD. */
  async onApplicationBootstrap() {
    if ((await this.users.count()) > 0) return;
    const email = this.config.get<string>('ADMIN_EMAIL');
    const password = this.config.get<string>('ADMIN_PASSWORD');
    if (!email || !password) {
      this.logger.warn('No hay usuarios: definí ADMIN_EMAIL y ADMIN_PASSWORD para crear el administrador inicial');
      return;
    }
    await this.create({ name: 'Administrador', email, password, role: UserRole.ADMIN });
    this.logger.log(`Administrador inicial creado: ${email}`);
  }

  findAll() {
    return this.users.find({ order: { name: 'ASC' } });
  }

  async findOne(id: number) {
    const user = await this.users.findOneBy({ id });
    if (!user) throw new NotFoundException('Usuario no encontrado');
    return user;
  }

  /** Incluye el hash de la contraseña: solo para login. */
  findByEmailWithPassword(email: string) {
    return this.users
      .createQueryBuilder('u')
      .addSelect('u.passwordHash')
      .where('u.email = :email', { email: email.trim().toLowerCase() })
      .getOne();
  }

  async findByIdWithPassword(id: number) {
    return this.users.createQueryBuilder('u').addSelect('u.passwordHash').where('u.id = :id', { id }).getOne();
  }

  async create(dto: CreateUserDto) {
    const email = dto.email.trim().toLowerCase();
    if (await this.users.existsBy({ email })) throw new ConflictException('Ya existe un usuario con ese email');
    const user = this.users.create({
      name: dto.name.trim(),
      email,
      role: dto.role ?? UserRole.EMPLOYEE,
      passwordHash: await bcrypt.hash(dto.password, 10),
    });
    const saved = await this.users.save(user);
    return this.findOne(saved.id);
  }

  async update(id: number, dto: UpdateUserDto, currentUserId: number) {
    const user = await this.findOne(id);
    if (id === currentUserId && (dto.active === false || (dto.role && dto.role !== UserRole.ADMIN))) {
      throw new BadRequestException('No podés desactivarte ni quitarte el rol de administrador a vos mismo');
    }
    if (dto.email) {
      const email = dto.email.trim().toLowerCase();
      const other = await this.users.findOneBy({ email });
      if (other && other.id !== id) throw new ConflictException('Ya existe un usuario con ese email');
      user.email = email;
    }
    if (dto.name) user.name = dto.name.trim();
    if (dto.role) user.role = dto.role;
    if (dto.active !== undefined) user.active = dto.active;
    if (dto.password) user.passwordHash = await bcrypt.hash(dto.password, 10);
    await this.users.save(user);
    return this.findOne(id);
  }

  async setPassword(id: number, password: string) {
    await this.users.update(id, { passwordHash: await bcrypt.hash(password, 10) });
  }
}
