import { findPage, PaginationQueryDto } from 'src/common/pagination';
// adress.service.ts
import { Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { Address } from './entities/address.entity';
import { CreateAddressDto } from './dto/create-address.dto';
import { UpdateAddressDto } from './dto/update-address.dto';
import { User } from './entities/user.entity';
import { UserService } from './user.service';
import { Inject, forwardRef } from '@nestjs/common';

@Injectable()
export class AddressService {
  constructor(
    @InjectRepository(Address)
    private readonly addressRepository: Repository<Address>,

    @InjectRepository(User)
    private readonly userRepository: Repository<User>,

    @Inject(forwardRef(() => UserService))
    private readonly userService: UserService,
  ) {}

  async create(createAddressDto: CreateAddressDto) {
    const address = this.addressRepository.create({ ...createAddressDto });
    if (createAddressDto.userId) {
      const user = await this.userService.findOne(createAddressDto.userId);
      if (!user) throw new NotFoundException('Usuário não encontrado');
      address.user = { id: user.id } as User;
    }

    return this.addressRepository.save(address);
  }

  async update(id: string, updateAddressDto: UpdateAddressDto) {
    const address = await this.addressRepository.findOne({ where: { id } });
    if (!address) throw new NotFoundException('Endereço não encontrado');

    // O id vem da rota; um `id` no body não pode redirecionar a escrita.
    const { id: _ignored, ...data } = updateAddressDto;
    void _ignored;
    this.addressRepository.merge(address, data);
    return this.addressRepository.save(address);
  }

  findAll(q: PaginationQueryDto) {
    return findPage(this.addressRepository, q, {
      relations: ['user'],
      order: { id: 'ASC' },
    });
  }

  findOne(id: string) {
    return this.addressRepository.findOne({
      where: { id },
      relations: ['user'],
    });
  }

  async findAllOfAUser(userId: string) {
    const user = await this.userRepository.findOne({ where: { id: userId } });
    if (!user) {
      throw new NotFoundException('Usuário não encontrado');
    }

    return this.addressRepository.find({
      where: { user: { id: userId } },
    });
  }

  async remove(id: string) {
    const address = await this.addressRepository.findOne({ where: { id } });
    if (!address) throw new NotFoundException('Endereço não encontrado');

    return this.addressRepository.remove(address);
  }
}
