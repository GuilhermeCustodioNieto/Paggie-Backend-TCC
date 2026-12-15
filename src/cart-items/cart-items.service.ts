import { findPage, PaginationQueryDto } from 'src/common/pagination';
import { Injectable, NotFoundException } from '@nestjs/common';
import { CreateCartItemDto } from './dto/create-cart-item.dto';
import { UpdateCartItemDto } from './dto/update-cart-item.dto';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { CartItem } from './entities/cart-item.entity';
import { Cart } from 'src/cart/entities/cart.entity';
import { Product } from 'src/products/entities/product.entity';
import { User } from 'src/user/entities/user.entity';

@Injectable()
export class CartItemsService {
  constructor(
    @InjectRepository(CartItem)
    private readonly cartItemRepo: Repository<CartItem>,
    @InjectRepository(Cart)
    private readonly cartRepo: Repository<Cart>,
    @InjectRepository(Product)
    private readonly productRepo: Repository<Product>,
    @InjectRepository(User)
    private readonly userRepo: Repository<User>,
  ) {}

  async create(dto: CreateCartItemDto) {
    const user = await this.userRepo.findOne({ where: { id: dto.userId } });
    if (!user) throw new NotFoundException('Usuário não encontrado');

    // Busca carrinho do usuário ou cria
    let cart = await this.cartRepo.findOne({
      where: { user: { id: user.id } },
      relations: ['items'],
    });
    if (!cart) {
      cart = this.cartRepo.create({ user, freight: 0 });
      cart = await this.cartRepo.save(cart);
    }

    const product = await this.productRepo.findOne({
      where: { id: dto.productId },
    });
    if (!product) throw new NotFoundException('Produto não encontrado');

    // Verifica se já existe item para este produto no carrinho
    let item = await this.cartItemRepo.findOne({
      where: { cart: { id: cart.id }, product: { id: product.id } },
    });

    if (item) {
      item.quantity = item.quantity + dto.quantity;
      item.unitPrice = Number(product.price);
    } else {
      item = this.cartItemRepo.create({
        cart,
        product,
        quantity: dto.quantity,
        unitPrice: Number(product.price),
      });
    }

    return this.cartItemRepo.save(item);
  }

  findAll(q: PaginationQueryDto) {
    return findPage(this.cartItemRepo, q, {
      relations: ['cart'],
      order: { createdAt: 'DESC', id: 'ASC' },
    });
  }

  async findOne(id: string) {
    const item = await this.cartItemRepo.findOne({ where: { id } });
    if (!item) throw new NotFoundException('Item não encontrado');
    return item;
  }

  async update(id: string, dto: UpdateCartItemDto) {
    const item = await this.cartItemRepo.findOne({ where: { id } });
    if (!item) throw new NotFoundException('Item não encontrado');

    if (typeof dto.quantity === 'number') {
      if (dto.quantity <= 0) {
        await this.cartItemRepo.delete({ id });
        return { deleted: true };
      }
      item.quantity = dto.quantity;
    }
    return this.cartItemRepo.save(item);
  }

  async remove(id: string) {
    await this.cartItemRepo.delete({ id });
    return { deleted: true };
  }

  async clearByCartId(cartId: string) {
    await this.cartItemRepo.delete({ cart: { id: cartId } });
  }
}
