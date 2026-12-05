import { UpdateUserDto } from './dto/update-user.dto';
import { Repository } from 'typeorm';
import { User } from './entities/user.entity';
import { InjectRepository } from '@nestjs/typeorm';
import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { CreateUserDto } from './dto/create-user.dto';
import { PasswordService } from 'src/config/security/password.service';
import { UpdatePasswordDto } from './dto/update-password.dto';
import { plainToInstance } from 'class-transformer';
import { Address } from './entities/address.entity';
import { AddressService } from './address.service';
import { Cart } from 'src/cart/entities/cart.entity';
import { AccessLevel } from 'src/access-level/entities/access-level.entity';
import { Seller } from 'src/seller/entities/seller.entity';
import { ImageService } from '../storage/image.service';
import { PublicUser, toPublicUser } from './user.presenter';
import { EmailVerificationService } from 'src/email/verification/email-verification.service';

@Injectable()
export class UserService {
  constructor(
    @InjectRepository(User)
    private readonly userRepository: Repository<User>,

    @InjectRepository(Address)
    private readonly addressRepository: Repository<Address>,

    @InjectRepository(Cart)
    private readonly cartRepository: Repository<Cart>,

    @InjectRepository(AccessLevel)
    private readonly accessLevelRepository: Repository<AccessLevel>,

    @InjectRepository(Seller)
    private readonly sellerRepository: Repository<Seller>,

    private readonly passwords: PasswordService,
    private readonly emailVerification: EmailVerificationService,
    private readonly addressService: AddressService,
    private readonly images: ImageService,
  ) {}

  // --- SIGN UP ---
  async signUp(createUserDto: CreateUserDto): Promise<{ success: true }> {
    const { email, password } = createUserDto;

    const existingUser = await this.userRepository.findOne({
      where: { email },
    });
    if (existingUser) throw new BadRequestException('Usuário já existente');

    // Só cadastra e-mail confirmado pelo código enviado [S13].
    await this.emailVerification.consume(email);

    const user = this.userRepository.create({
      ...createUserDto,
      password: await this.passwords.hash(password),
    });

    // Define nível de acesso padrão
    const commonLevel = await this.accessLevelRepository.findOne({
      where: { name: 'COMMON' },
    });
    if (!commonLevel) {
      throw new NotFoundException(
        `Nível de acesso '${commonLevel}' não encontrado`,
      );
    }
    user.accessLevel = commonLevel;

    user.createdAt = new Date();

    const userSaved = await this.userRepository.save(user);

    const cart = this.cartRepository.create({
      user: userSaved,
      freight: 0,
    });
    await this.cartRepository.save(cart);

    return { success: true };
  }

  // --- CRUD BÁSICO ---
  /** Criação pelo painel administrativo: mesma regra de hash do signup [S10]. */
  async create(createUserDto: CreateUserDto) {
    const existing = await this.userRepository.findOne({
      where: { email: createUserDto.email },
    });
    if (existing) throw new BadRequestException('Usuário já existente');

    const user = this.userRepository.create({
      ...createUserDto,
      password: await this.passwords.hash(createUserDto.password),
      createdAt: new Date(),
    });

    const commonLevel = await this.accessLevelRepository.findOne({
      where: { name: 'COMMON' },
    });

    if (!commonLevel) {
      throw new NotFoundException(
        `Nível de acesso '${commonLevel}' não encontrado`,
      );
    }
    user.accessLevel = commonLevel;

    const savedUser = await this.userRepository.save(user);

    const cart = this.cartRepository.create({ user: savedUser, freight: 0 });
    await this.cartRepository.save(cart);

    return toPublicUser(savedUser);
  }

  async findAll(): Promise<PublicUser[]> {
    const users = await this.userRepository.find({
      relations: ['accessLevel', 'addresses', 'seller'],
    });
    return users.map((u) => toPublicUser(u));
  }

  // Lista usuários cujo status é diferente de "INACTIVE" (para dashboard)
  async findAllForDashboard(): Promise<PublicUser[]> {
    const users = await this.userRepository
      .createQueryBuilder('user')
      .leftJoinAndSelect('user.accessLevel', 'accessLevel')
      .leftJoinAndSelect('user.addresses', 'addresses')
      .leftJoinAndSelect('user.seller', 'seller')
      .where('user.status <> :status', { status: 'INACTIVE' })
      .getMany();
    return users.map((u) => toPublicUser(u));
  }

  async findOne(id: string): Promise<PublicUser> {
    const user = await this.userRepository.findOne({
      where: { id },
      relations: ['accessLevel', 'addresses', 'seller'],
    });
    if (!user)
      throw new NotFoundException(`Usuário com ID ${id} não encontrado`);
    return toPublicUser(user);
  }

  async isEmailAvailable(email: string): Promise<{ available: boolean }> {
    const count = await this.userRepository
      .createQueryBuilder('user')
      .where('LOWER(user.email) = LOWER(:email)', { email })
      .getCount();
    return { available: count === 0 };
  }

  async findOneByEmail(email: string): Promise<User | null> {
    const user = await this.userRepository.findOne({
      where: { email },
      relations: ['accessLevel'],
    });
    return user ? plainToInstance(User, user) : null;
  }

  // --- FILTROS ---
  async filterUserByName(name: string): Promise<User[]> {
    return this.userRepository
      .createQueryBuilder('user')
      .where('user.name ILIKE :name', { name: `%${name}%` })
      .getMany();
  }

  async filterUserByEmail(email: string): Promise<User[]> {
    return this.userRepository
      .createQueryBuilder('user')
      .where('user.email ILIKE :email', { email: `%${email}%` })
      .getMany();
  }

  async filterUserByStatus(status: string): Promise<User[]> {
    return this.userRepository
      .createQueryBuilder('user')
      .where('user.status = :status', { status })
      .getMany();
  }

  async filterUserByAccessLevel(
    level: 'COMMON' | 'ADMIN' | 'SELLER',
  ): Promise<User[]> {
    return this.userRepository
      .createQueryBuilder('user')
      .leftJoinAndSelect('user.accessLevel', 'accessLevel')
      .where('accessLevel.name = :level', { level })
      .getMany();
  }

  // --- UPDATE ---
  async update(id: string, updateUserDto: UpdateUserDto): Promise<User> {
    const user = await this.userRepository.findOne({
      where: { id },
      relations: ['addresses', 'accessLevel'],
    });
    if (!user)
      throw new NotFoundException(`Usuário com ID ${id} não encontrado`);

    const { ...userData } = updateUserDto;

    // Endereços aninhados só podem ser os do próprio usuário (cascade salvaria
    // e "adotaria" o endereço de outra pessoa pelo id) [S12].
    const ownIds = new Set(user.addresses?.map((a) => a.id));
    if (userData.addresses?.some((a) => a.id && !ownIds.has(a.id))) {
      throw new ForbiddenException('Endereço não pertence ao usuário');
    }

    this.userRepository.merge(user, userData);
    await this.userRepository.save(user);

    const updatedUser = await this.userRepository.findOne({
      where: { id },
      relations: ['addresses', 'accessLevel'],
    });

    return plainToInstance(User, updatedUser);
  }

  // --- SENHAS ---
  assertPasswordConfirmation(dto: UpdatePasswordDto): void {
    if (
      dto.confirmNewPassword !== undefined &&
      dto.newPassword !== dto.confirmNewPassword
    ) {
      throw new BadRequestException(
        'A nova senha e a confirmação não coincidem',
      );
    }
  }

  // --- STATUS ---
  async updateStatus(
    id: string,
    status: 'ACTIVE' | 'INACTIVE' | 'UNDER_ANALYSIS' | 'BLOCKED',
  ): Promise<User> {
    const user = await this.userRepository.findOneBy({ id });
    if (!user)
      throw new NotFoundException(`Usuário com ID ${id} não encontrado`);

    user.status = status;
    await this.userRepository.save(user);
    return plainToInstance(User, user);
  }

  // --- REMOVER ---
  async remove(id: string): Promise<void> {
    await this.sellerRepository.delete({ user: { id: id } });
    const result = await this.userRepository.delete(id);
    if (result.affected === 0)
      throw new NotFoundException(`Usuário com ID ${id} não encontrado`);
  }

  // --- NÍVEL DE ACESSO ---
  async setAccessLevel(
    id: string,
    level: 'COMMON' | 'ADMIN' | 'SELLER',
  ): Promise<User> {
    const user = await this.userRepository.findOne({
      where: { id },
      relations: ['accessLevel'],
    });
    if (!user)
      throw new NotFoundException(`Usuário com ID ${id} não encontrado`);

    const accessLevel = await this.accessLevelRepository.findOne({
      where: { name: level },
    });
    if (!accessLevel) {
      throw new NotFoundException(`Nível de acesso '${level}' não encontrado`);
    }

    user.accessLevel = accessLevel;
    await this.userRepository.save(user);

    return plainToInstance(User, user);
  }

  // --- UPLOAD DE IMAGEM ---
  async uploadImage(
    id: string,
    image: Express.Multer.File,
  ): Promise<PublicUser> {
    if (!image) throw new BadRequestException('Imagem é obrigatória');
    const user = await this.userRepository.findOne({
      where: { id },
      select: { id: true, profilePictureKey: true },
    });
    if (!user) throw new NotFoundException('Usuário não encontrado');

    const key = await this.images.replace(
      'avatar',
      image.buffer,
      user.profilePictureKey,
    );
    await this.userRepository.update(id, { profilePictureKey: key });
    return this.findOne(id);
  }
}
