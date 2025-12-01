import {
  forwardRef,
  Inject,
  Injectable,
  NotFoundException,
  UnauthorizedException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { Admin } from './entities/admin.entity';
import { CreateUserDto } from '../user/dto/create-user.dto';
import { UpdateUserDto } from '../user/dto/update-user.dto';
import { UpdatePasswordDto } from '../user/dto/update-password.dto';
import { JwtService } from '@nestjs/jwt';
import { EmailService } from 'src/email/email.service';
import { randomBytes, scrypt as _scrypt } from 'crypto';
import { promisify } from 'util';
import { AccessLevel } from 'src/access-level/entities/access-level.entity';
import { User } from 'src/user/entities/user.entity';
import { Seller } from 'src/seller/entities/seller.entity';
import { Site } from 'src/site/entities/site.entity';
import { TypeSite } from 'src/site/entities/TypeSite';
import { Business } from 'src/business/entities/business.entity';

const scrypt = promisify(_scrypt);

@Injectable()
export class AdminService {
  constructor(
    @InjectRepository(Admin)
    private readonly adminRepository: Repository<Admin>,
    private readonly jwtService: JwtService,
    private readonly emailService: EmailService,
    @InjectRepository(AccessLevel)
    private readonly accessLevelRepository: Repository<AccessLevel>,
    @InjectRepository(User) private readonly userRepository: Repository<User>,
    @InjectRepository(Seller)
    private readonly sellerRepository: Repository<Seller>,
    @InjectRepository(Site) private readonly siteRepository: Repository<Site>,
    @InjectRepository(Business)
    private readonly businessRepository: Repository<Business>,
  ) {}

  async create(createUserDto: CreateUserDto): Promise<Admin> {
    const salt = randomBytes(8).toString('hex');
    const hash = (await scrypt(createUserDto.password, salt, 32)) as Buffer;
    const saltAndHash = `${salt}.${hash.toString('hex')}`;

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

    const savedAdmin = await this.adminRepository.save(admin);

    const { password: _password, ...result } = savedAdmin;
    void _password;
    return result as Admin;
  }

  async findAll(): Promise<Admin[]> {
    return this.adminRepository.find();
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

  async logIn(
    email: string,
    password: string,
  ): Promise<{ admin: any; accessToken: string }> {
    const admin = await this.adminRepository.findOne({
      where: { email },
      relations: ['accessLevel'],
    });

    if (!admin) {
      throw new UnauthorizedException('Email inválido');
    }

    const [salt, storedHash] = admin.password.split('.');
    const hash = (await scrypt(password, salt, 32)) as Buffer;
    if (storedHash !== hash.toString('hex')) {
      throw new UnauthorizedException('Senha inválida');
    }

    if (admin.status !== 'ACTIVE') {
      throw new UnauthorizedException('Sem permissão para entrar!');
    }

    const payload = {
      username: admin.email,
      sub: admin.id,
      accessLevel: 'ADMIN',
      status: admin.status,
    };

    const { password: _password, ...result } = admin;
    void _password;

    const adminWithImage: any = { ...result };
    if (admin.profilePicture) {
      adminWithImage.profilePictureBase64 = `data:image/jpeg;base64,${admin.profilePicture.toString('base64')}`;
    } else {
      adminWithImage.profilePictureBase64 = null;
    }

    return {
      admin: adminWithImage,
      accessToken: this.jwtService.sign(payload),
    };
  }

  async forgotPassword(targetEmail: string) {
    const admin = await this.adminRepository.findOne({
      where: { email: targetEmail },
    });
    if (!admin) {
      throw new NotFoundException('Administrador não encontrado');
    }

    return this.emailService.sendForgotPassword(targetEmail);
  }

  async updatePassword(
    id: string,
    updatePasswordDto: UpdatePasswordDto,
  ): Promise<{ admin: Omit<Admin, 'password'>; accessToken: string }> {
    const admin = await this.adminRepository.findOne({ where: { id } });
    if (!admin) {
      throw new NotFoundException('Administrador não encontrado');
    }

    const salt = randomBytes(8).toString('hex');
    const hash = (await scrypt(
      updatePasswordDto.newPassword,
      salt,
      32,
    )) as Buffer;
    const saltAndHash = `${salt}.${hash.toString('hex')}`;

    admin.password = saltAndHash;
    const savedAdmin = await this.adminRepository.save(admin);

    const payload = {
      username: savedAdmin.email,
      sub: savedAdmin.id,
      accessLevel: 'ADMIN',
    };
    const { password: _password, ...result } = savedAdmin;
    void _password;

    return {
      admin: result as Omit<Admin, 'password'>,
      accessToken: this.jwtService.sign(payload),
    };
  }

  async countData() {
    const totalUsers = await this.userRepository.count();
    const totalSellers = await this.sellerRepository.count();
    const totalAdmins = await this.adminRepository.count();
    const totalTemplates = await this.siteRepository.count({
      where: { type: TypeSite.TEMPLATE },
    });
    const totalBusiness = await this.businessRepository.count();

    return {
      totalUsers,
      totalSellers,
      totalAdmins,
      totalTemplates,
      totalBusiness,
    };
  }
}
