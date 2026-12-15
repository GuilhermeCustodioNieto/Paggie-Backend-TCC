import { findPage, PaginationQueryDto } from 'src/common/pagination';
import { Injectable, NotFoundException } from '@nestjs/common';
import { CreateCartDto } from './dto/create-cart.dto';
import { UpdateCartDto } from './dto/update-cart.dto';
import { InjectRepository } from '@nestjs/typeorm';
import { Cart } from './entities/cart.entity';
import { Repository } from 'typeorm';
import { UserService } from 'src/user/user.service';
import { User } from 'src/user/entities/user.entity';

@Injectable()
export class CartService {
  constructor(
    @InjectRepository(Cart) private readonly cartRepository: Repository<Cart>,
    private userService: UserService,
  ) {}

  async create(createCartDto: CreateCartDto) {
    const user = await this.userService.findOne(createCartDto.idUser);

    const cart = this.cartRepository.create({
      freight: 0,
      user: user,
    });

    return this.cartRepository.save(cart);
  }

  findAll(q: PaginationQueryDto) {
    return findPage(this.cartRepository, q, {
      relations: ['user', 'items', 'items.product'],
      order: { id: 'ASC' },
    });
  }

  findOne(id: string) {
    return this.cartRepository.findOne({
      where: { id },
      relations: ['user', 'items', 'items.product'],
    });
  }

  async update(id: string, updateCartDto: UpdateCartDto) {
    const cart = await this.cartRepository.findOne({ where: { id } });
    if (!cart) throw new NotFoundException('Carrinho não encontrado');

    this.cartRepository.merge(cart, updateCartDto);
    return this.cartRepository.save(cart);
  }

  remove(id: string) {
    return this.cartRepository.delete({ id });
  }

  async findOrCreateByUserId(userId: string) {
    const user = await this.userService.findOne(userId);
    let cart = await this.cartRepository.findOne({
      where: { user: { id: user.id } as User },
    });
    if (!cart) {
      cart = this.cartRepository.create({ user, freight: 0 });
      cart = await this.cartRepository.save(cart);
    }
    return cart;
  }

  async getViewByUserId(userId: string) {
    const user = await this.userService.findOne(userId);
    const cart = await this.cartRepository.findOne({
      where: { user: { id: user.id } as User },
      relations: [
        'items',
        'items.product',
        'items.product.images',
        'items.product.business',
        'items.product.business.seller.user',
      ],
    });
    if (!cart) {
      return {
        cartId: null,
        userId,
        freight: 0,
        items: [],
        total: 0,
      };
    }

    const items = (cart.items || []).map((it) => ({
      id: it.id,
      product: {
        id: it.product?.id,
        name: it.product?.name,
        description: it.product?.description,
        price: Number(it.product?.price ?? it.unitPrice),
        images: [...(it.product?.images ?? [])]
          .sort((a, b) => a.position - b.position)
          .map((img) => img.url),
        business: {
          id: it.product.business.id,
          name: it.product.business.name,
          logoUrl: it.product.business.logoUrl,
        },
        phone: it.product.business.seller?.user?.phone ?? null,
      },
      quantity: it.quantity,
      unitPrice: Number(it.unitPrice),
      subtotal: Number(it.unitPrice) * it.quantity,
    }));

    const productsTotal = items.reduce((acc, i) => acc + i.subtotal, 0);
    const total = productsTotal + Number(cart.freight ?? 0);

    return {
      cartId: cart.id,
      userId,
      freight: Number(cart.freight ?? 0),
      items,
      total,
    };
  }
}
