import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { UserService } from '../user/user.service';
import { Plan } from 'src/plans/entities/plan.entity';

import { CreateSellerDto } from './dto/create-seller.dto';
import { UpdateSellerDto } from './dto/update-seller.dto';
import { Seller } from './entities/seller.entity';
import { UpgradeSellerDto } from './dto/upgrade-seller.dto';
import { cpf, cnpj } from 'cpf-cnpj-validator';
import { plainToInstance } from 'class-transformer';
import { User } from 'src/user/entities/user.entity';

@Injectable()
export class SellerService {
  constructor(
    @InjectRepository(Seller)
    private readonly sellerRepository: Repository<Seller>,
    private readonly userService: UserService,
    @InjectRepository(User) private readonly userRepository: Repository<User>,
    @InjectRepository(Plan)
    private readonly planRepository: Repository<Plan>,
  ) {}

  async updatePlan(sellerId: string, planId: string): Promise<Seller> {
    const seller = await this.sellerRepository.findOne({
      where: { id: sellerId },
      relations: ['user', 'plan'],
    });
    if (!seller) {
      throw new NotFoundException(`Vendedor com ID ${sellerId} não encontrado`);
    }

    const plan = await this.planRepository.findOne({ where: { id: planId } });
    if (!plan) {
      throw new NotFoundException(`Plano com ID ${planId} não encontrado`);
    }

    seller.plan = plan;

    const saved = await this.sellerRepository.save(seller);
    return plainToInstance(Seller, saved);
  }

  async create(createSellerDto: CreateSellerDto): Promise<Seller> {
    const { userId, document } = createSellerDto;

    const user = await this.userService.findOne(userId);

    if (!user) {
      throw new NotFoundException(`Usuário com ID ${userId} não encontrado`);
    }

    const existingSellerByUser = await this.sellerRepository.findOne({
      where: { user: { id: userId } },
      relations: ['user'],
    });
    if (existingSellerByUser) {
      throw new BadRequestException(
        `Usuário com ID ${userId} já é um vendedor.`,
      );
    }

    const existingSellerByDocument = await this.sellerRepository.findOne({
      where: { document },
    });
    if (existingSellerByDocument) {
      throw new BadRequestException(`Documento ${document} já está em uso.`);
    }

    const seller = this.sellerRepository.create({
      user,
      document,
    });

    const saved = await this.sellerRepository.save(seller);
    await this.userService.setAccessLevel(user.id, 'SELLER');
    return saved;
  }

  async findAll(): Promise<Seller[]> {
    const sellers = await this.sellerRepository.find({ relations: ['user'] });
    return sellers.map((seller) => plainToInstance(Seller, seller));
  }

  async findOne(id: string): Promise<Seller> {
    const seller = await this.sellerRepository.findOne({
      where: { id },
      relations: ['user'],
    });
    if (!seller) {
      throw new NotFoundException(`Vendedor com ID ${id} não encontrado`);
    }
    return plainToInstance(Seller, seller);
  }

  async update(id: string, updateSellerDto: UpdateSellerDto): Promise<Seller> {
    const seller = await this.sellerRepository.preload({
      id,
      ...updateSellerDto,
    });

    if (!seller) {
      throw new NotFoundException(`Vendedor com ID ${id} não encontrado`);
    }

    if (updateSellerDto.document) {
      const existingSellerByDocument = await this.sellerRepository.findOne({
        where: { document: updateSellerDto.document },
      });
      if (existingSellerByDocument && existingSellerByDocument.id !== id) {
        throw new BadRequestException(
          `Documento ${updateSellerDto.document} já está em uso.`,
        );
      }

      seller.document = updateSellerDto.document;
    }

    if (updateSellerDto.userId) {
      throw new BadRequestException(
        'Não é permitido alterar o usuário de um vendedor.',
      );
    }

    const savedSeller = await this.sellerRepository.save(seller);
    return plainToInstance(Seller, savedSeller);
  }

  async remove(id: string): Promise<void> {
    const result = await this.sellerRepository.delete(id);
    if (result.affected === 0) {
      throw new NotFoundException(`Vendedor com ID ${id} não encontrado`);
    }
  }

  async newRegister(dto: UpgradeSellerDto) {
    const user = await this.userRepository.findOne({
      where: { email: dto.email },
    });
    if (!user) {
      throw new NotFoundException(
        `Usuário com email ${dto.email} não encontrado`,
      );
    }

    if (dto.password) {
      const isPasswordValid = await this.userService.validateUser(
        user,
        dto.password,
      );
      if (!isPasswordValid) {
        throw new BadRequestException('Senha inválida');
      }
    }
    const existingSeller = await this.sellerRepository.findOne({
      where: { user: { id: user.id } },
    });
    if (existingSeller) {
      throw new BadRequestException('Usuário já é um vendedor');
    }

    const sanitized = dto.document.replace(/\D/g, '');
    if (!cpf.isValid(sanitized) && !cnpj.isValid(sanitized)) {
      throw new BadRequestException('Documento inválido');
    }

    const seller = this.sellerRepository.create({
      user,
      document: dto.document,
    });

    await this.sellerRepository.save(seller);

    await this.userService.setAccessLevel(user.id, 'SELLER');

    const tokenResponse = await this.userService.generateNewToken(user.id);

    return {
      message: 'Upgrade concluído com sucesso',
      seller: plainToInstance(Seller, seller),
      ...tokenResponse,
    };
  }
}
