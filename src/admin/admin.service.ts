import { findPage, Paginated, PaginationQueryDto } from 'src/common/pagination';
import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  Logger,
  NotFoundException,
  OnApplicationBootstrap,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { InjectRepository } from '@nestjs/typeorm';
import { CacheService } from '../cache/cache.service';
import { CacheGroups } from '../cache/cache-keys';
import { Repository } from 'typeorm';
import { Admin } from './entities/admin.entity';
import { CreateUserDto } from '../user/dto/create-user.dto';
import { UpdateUserDto } from '../user/dto/update-user.dto';
import { UpdatePasswordDto } from '../user/dto/update-password.dto';
import { EmailService } from 'src/email/email.service';
import { AuthService } from 'src/auth/auth.service';
import { PasswordService } from 'src/config/security/password.service';
import type { AuthUser } from 'src/config/security/auth-user';
import { Status } from 'src/user/entities/status';
import { AccessLevel } from 'src/access-level/entities/access-level.entity';
import { User } from 'src/user/entities/user.entity';
import { Seller } from 'src/seller/entities/seller.entity';
import { Site } from 'src/site/entities/site.entity';
import { TypeSite } from 'src/site/entities/TypeSite';
import { Business } from 'src/business/entities/business.entity';

@Injectable()
export class AdminService implements OnApplicationBootstrap {
  private readonly logger = new Logger(AdminService.name);

  constructor(
    @InjectRepository(Admin)
    private readonly adminRepository: Repository<Admin>,
    private readonly emailService: EmailService,
    private readonly auth: AuthService,
    private readonly passwords: PasswordService,
    private readonly config: ConfigService,
    @InjectRepository(AccessLevel)
    private readonly accessLevelRepository: Repository<AccessLevel>,
    @InjectRepository(User) private readonly userRepository: Repository<User>,
    @InjectRepository(Seller)
    private readonly sellerRepository: Repository<Seller>,
    @InjectRepository(Site) private readonly siteRepository: Repository<Site>,
    @InjectRepository(Business)
    private readonly businessRepository: Repository<Business>,
    private readonly cache: CacheService,
  ) {}

  /**
   * Cria o primeiro administrador a partir de `ADMIN_EMAIL`/`ADMIN_PASSWORD`
   * quando ainda não existe nenhum (substitui o antigo `POST /admin` público) [S03].
   */
  async onApplicationBootstrap(): Promise<void> {
    const email = this.config.get<string>('ADMIN_EMAIL');
    const password = this.config.get<string>('ADMIN_PASSWORD');
    if (!email || !password) return;
    if ((await this.adminRepository.count()) > 0) return;

    await this.create({
      name: this.config.get<string>('ADMIN_NAME') ?? 'Administrador',
      email,
      password,
    });
    this.logger.log('Administrador inicial criado a partir do ambiente');
  }

  async create(createUserDto: CreateUserDto): Promise<Admin> {
    const existing = await this.userRepository.findOne({
      where: { email: createUserDto.email },
    });
    if (existing) throw new BadRequestException('Usuário já existente');

    const saltAndHash = await this.passwords.hash(createUserDto.password);

    const adminLevel = await this.accessLevelRepository.findOne({
      where: { name: 'ADMIN' },
    });
    if (!adminLevel) {
      throw new NotFoundException(
        `Nível de acesso '${adminLevel}' não encontrado`,
      );
    }

    const admin = this.adminRepository.create({
      ...createUserDto,
      password: saltAndHash,
    });
    admin.accessLevel = adminLevel;
    admin.status = Status.ACTIVE;
    admin.createdAt = new Date();

    const savedAdmin = await this.adminRepository.save(admin);

    const { password: _password, ...result } = savedAdmin;
    void _password;
    return result as Admin;
  }

  findAll(q: PaginationQueryDto): Promise<Paginated<Admin>> {
    return findPage(this.adminRepository, q, {
      order: { createdAt: 'DESC', id: 'ASC' },
    });
  }

  async findOne(id: string): Promise<Admin> {
    const admin = await this.adminRepository.findOneBy({ id });
    if (!admin) {
      throw new NotFoundException(`Administrador com ID ${id} não encontrado`);
    }
    return admin;
  }

  async update(id: string, updateUserDto: UpdateUserDto): Promise<Admin> {
    const admin = await this.adminRepository.preload({
      id,
      ...updateUserDto,
    });

    if (!admin) {
      throw new NotFoundException(`Administrador com ID ${id} não encontrado`);
    }

    return this.adminRepository.save(admin);
  }

  async remove(id: string): Promise<void> {
    const result = await this.adminRepository.delete(id);
    if (result.affected === 0) {
      throw new NotFoundException(`Administrador com ID ${id} não encontrado`);
    }
  }

  async logIn(email: string, password: string) {
    const { user, ...tokens } = await this.auth.login(email, password, {
      adminOnly: true,
    });
    return { admin: user, ...tokens };
  }

  /** Resposta sempre genérica: não revela se o e-mail existe [S14]. */
  async forgotPassword(targetEmail: string) {
    return this.emailService.sendForgotPassword(targetEmail);
  }

  /** Só o próprio admin troca a senha, e com a senha atual [S04]. */
  async updatePassword(
    current: AuthUser,
    id: string,
    dto: UpdatePasswordDto,
  ): Promise<{ success: true }> {
    if (current.sub !== id) {
      throw new ForbiddenException('Só é possível trocar a própria senha');
    }
    if (
      dto.confirmNewPassword !== undefined &&
      dto.newPassword !== dto.confirmNewPassword
    ) {
      throw new BadRequestException(
        'A nova senha e a confirmação não coincidem',
      );
    }
    return this.auth.changePassword(id, dto.password, dto.newPassword);
  }

  /** Contagens do painel: cache curto (30 s), sem invalidação. */
  countData() {
    return this.cache.getOrSet(
      CacheGroups.adminStats(),
      ['counts'],
      30,
      async () => {
        const [
          totalUsers,
          totalSellers,
          totalAdmins,
          totalTemplates,
          totalBusiness,
        ] = await Promise.all([
          this.userRepository.count(),
          this.sellerRepository.count(),
          this.adminRepository.count(),
          this.siteRepository.count({ where: { type: TypeSite.TEMPLATE } }),
          this.businessRepository.count(),
        ]);
        return {
          totalUsers,
          totalSellers,
          totalAdmins,
          totalTemplates,
          totalBusiness,
        };
      },
    );
  }
}
