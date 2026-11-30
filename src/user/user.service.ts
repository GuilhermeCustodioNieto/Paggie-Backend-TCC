import { UpdateUserDto } from './dto/update-user.dto';
import { Repository } from 'typeorm';
import { User } from './entities/user.entity';
import { InjectRepository } from '@nestjs/typeorm';
import {
  BadRequestException,
  Injectable,
  NotFoundException,
  UnauthorizedException,
} from '@nestjs/common';
import { CreateUserDto } from './dto/create-user.dto';
import { randomBytes, scrypt as _scrypt } from 'crypto';
import { promisify } from 'util';
import { JwtService } from '@nestjs/jwt';
import { UpdatePasswordDto } from './dto/update-password.dto';
import { plainToInstance } from 'class-transformer';
import { Address } from './entities/address.entity';
import { AddressService } from './address.service';
import { Cart } from 'src/cart/entities/cart.entity';
import { AccessLevel } from 'src/access-level/entities/access-level.entity';
import { Seller } from 'src/seller/entities/seller.entity';
import sharp from 'sharp';

const scrypt = promisify(_scrypt);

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

    private readonly jwtService: JwtService,
    private readonly addressService: AddressService,
  ) {}

  // --- SIGN UP ---
  async signUp(createUserDto: CreateUserDto): Promise<{ success: true }> {
    const { email, password } = createUserDto;

    const existingUser = await this.userRepository.findOne({
      where: { email },
    });
    if (existingUser) throw new BadRequestException('Usuário já existente');

    const salt = randomBytes(8).toString('hex');
    const hash = (await scrypt(password, salt, 32)) as Buffer;
    const saltAndHash = `${salt}.${hash.toString('hex')}`;

    const user = this.userRepository.create({
      ...createUserDto,
      password: saltAndHash,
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

  // --- LOGIN ---
  async logIn(
    email: string,
    password: string,
  ): Promise<{ user: any; accessToken: string }> {
    const user = await this.userRepository.findOne({
      where: { email },
      relations: ['accessLevel', 'seller', 'seller.plan'],
    });
    if (!user) throw new UnauthorizedException('Credenciais inválidas');

    const valid = await this.validateUser(user, password);
    if (!valid) throw new UnauthorizedException('Credenciais inválidas');

    if (user.status !== 'ACTIVE') {
      throw new UnauthorizedException('Sem permissão para entrar!');
    }

    const payload = {
      username: user.email,
      sub: user.id,
      accessLevel: user.accessLevel?.name ?? 'COMMON',
      status: user.status,
      seller: user.seller,
    };

    // Remove a senha do retorno
    const { password: _, ...result } = user;

    // Adiciona a imagem de perfil em base64 (se existir)
    const userWithImage: any = { ...result };
    if (user.profilePicture) {
      userWithImage.profilePictureBase64 = `data:image/jpeg;base64,${user.profilePicture.toString('base64')}`;
    } else {
      userWithImage.profilePictureBase64 = null;
    }

    return { user: userWithImage, accessToken: this.jwtService.sign(payload) };
  }

  async logInWithoutPassword(
    email: string,
  ): Promise<{ user: any; accessToken: string }> {
    const user = await this.userRepository.findOne({
      where: { email },
      relations: ['accessLevel'],
    });
    if (!user) throw new UnauthorizedException('Credenciais inválidas');

    if (user.accessLevel.name !== 'SELLER') {
      throw new UnauthorizedException('O usuário não é vendedor');
    }

    const payload = {
      username: user.email,
      sub: user.id,
      accessLevel: user.accessLevel?.name,
      status: user.status,
    };

    // Remove a senha do retorno
    const { password: _, ...result } = user;

    // Adiciona a imagem de perfil em base64 (se existir)
    const userWithImage: any = { ...result };
    if (user.profilePicture) {
      userWithImage.profilePictureBase64 = `data:image/jpeg;base64,${user.profilePicture.toString('base64')}`;
    } else {
      userWithImage.profilePictureBase64 = null;
    }

    return { user: userWithImage, accessToken: this.jwtService.sign(payload) };
  }

  // --- VALIDATE USER ---
  async validateUser(user: User, password: string): Promise<boolean> {
    const [salt, storedHash] = user.password.split('.');
    const hash = (await scrypt(password, salt, 32)) as Buffer;
    return storedHash === hash.toString('hex');
  }

  // --- CRUD BÁSICO ---
  async create(createUserDto: CreateUserDto): Promise<User> {
    const user = this.userRepository.create(createUserDto);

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

    return savedUser;
  }

  async findAll(): Promise<any[]> {
    const users = await this.userRepository.find({
      relations: ['accessLevel', 'addresses', 'seller'],
    });

    // Adiciona base64 e remove Buffer
    return users.map((u) => {
      const result = { ...u } as any;
      if (u.profilePicture) {
        result.profilePictureBase64 = `data:image/jpeg;base64,${u.profilePicture.toString('base64')}`;
      }
      delete result.profilePicture;
      return result;
    });
  }

  // Lista usuários cujo nível de acesso é diferente de "Inativo" (para dashboard)
  async findAllForDashboard(): Promise<any[]> {
    const users = await this.userRepository
      .createQueryBuilder('user')
      .leftJoinAndSelect('user.accessLevel', 'accessLevel')
      .leftJoinAndSelect('user.addresses', 'addresses')
      .leftJoinAndSelect('user.seller', 'seller')
      .where('user.status <> :status', { status: 'INACTIVE' })
      .getMany();

    return users.map((u) => {
      const result = { ...u } as any;
      if (u.profilePicture) {
        result.profilePictureBase64 = `data:image/jpeg;base64,${u.profilePicture.toString('base64')}`;
      }
      delete result.profilePicture;
      return result;
    });
  }

  async findOne(id: string): Promise<any> {
    const user = await this.userRepository.findOne({
      where: { id },
      relations: ['accessLevel', 'addresses', 'seller'],
    });
    if (!user)
      throw new NotFoundException(`Usuário com ID ${id} não encontrado`);

    const result = plainToInstance(User, user) as any;

    if (user.profilePicture) {
      result.profilePictureBase64 = `data:image/jpeg;base64,${user.profilePicture.toString('base64')}`;
    }

    delete result.profilePicture;
    return result;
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

    this.userRepository.merge(user, userData);
    await this.userRepository.save(user);

    const updatedUser = await this.userRepository.findOne({
      where: { id },
      relations: ['addresses', 'accessLevel'],
    });

    return plainToInstance(User, updatedUser);
  }

  // --- SENHAS ---
  async updatePassword(id: string, updatePasswordDto: UpdatePasswordDto) {
    const user = await this.userRepository.findOne({ where: { id } });
    if (!user) throw new NotFoundException('Usuário não encontrado');

    const [salt, storedHash] = user.password.split('.');

    if (!updatePasswordDto.password) {
      throw new BadRequestException('Senha atual é obrigatória');
    }

    const hash = (await scrypt(updatePasswordDto.password, salt, 32)) as Buffer;
    if (storedHash !== hash.toString('hex')) {
      throw new BadRequestException('Senha atual incorreta');
    }

    if (
      updatePasswordDto.newPassword !== updatePasswordDto.confirmNewPassword
    ) {
      throw new BadRequestException(
        'A nova senha e a confirmação não coincidem',
      );
    }

    const newSalt = randomBytes(8).toString('hex');
    const newHash = (await scrypt(
      updatePasswordDto.newPassword,
      newSalt,
      32,
    )) as Buffer;
    user.password = `${newSalt}.${newHash.toString('hex')}`;
    await this.userRepository.save(user);

    return { success: true };
  }

  async recoveryPassword(id: string, updatePasswordDto: UpdatePasswordDto) {
    const user = await this.userRepository.findOne({ where: { id } });
    if (!user) throw new NotFoundException('Usuário não encontrado');

    if (
      updatePasswordDto.newPassword !== updatePasswordDto.confirmNewPassword
    ) {
      throw new BadRequestException(
        'A nova senha e a confirmação não coincidem',
      );
    }

    const newSalt = randomBytes(8).toString('hex');
    const newHash = (await scrypt(
      updatePasswordDto.newPassword,
      newSalt,
      32,
    )) as Buffer;
    user.password = `${newSalt}.${newHash.toString('hex')}`;
    await this.userRepository.save(user);

    return { success: true };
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
  async uploadImage(id: string, image: Express.Multer.File) {
    const user = await this.findOne(id);
    if (!user) throw new NotFoundException('Usuário não encontrado');

    const jpegBuffer = await sharp(image.buffer)
      .resize({ width: 200 })
      .jpeg({ quality: 100 })
      .toBuffer();

    user.profilePicture = jpegBuffer;

    await this.userRepository.save(user);

    const result = { ...user } as any;
    result.profilePictureBase64 = `data:image/jpeg;base64,${user.profilePicture.toString('base64')}`;
    delete result.profilePicture;
    return result;
  }

  // --- GENERATE NEW TOKEN FOR USER ---
  async generateNewToken(
    userId: string,
  ): Promise<{ user: any; accessToken: string }> {
    const user = await this.userRepository.findOne({
      where: { id: userId },
      relations: ['accessLevel'],
    });

    if (!user) throw new NotFoundException('Usuário não encontrado');

    const payload = {
      username: user.email,
      sub: user.id,
      accessLevel: user.accessLevel.name,
      status: user.status,
    };

    const { password, ...userWithoutPassword } = user;

    const userWithImage: any = { ...userWithoutPassword };
    if (user.profilePicture) {
      userWithImage.profilePictureBase64 = `data:image/jpeg;base64,${user.profilePicture.toString('base64')}`;
    } else {
      userWithImage.profilePictureBase64 = null;
    }

    return {
      user: userWithImage,
      accessToken: this.jwtService.sign(payload),
    };
  }
}
