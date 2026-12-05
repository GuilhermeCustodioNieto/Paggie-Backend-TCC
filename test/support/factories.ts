import { randomBytes, scrypt as _scrypt } from 'crypto';
import { promisify } from 'util';
import { DataSource, DeepPartial, ObjectLiteral } from 'typeorm';
import { AccessLevel } from '../../src/access-level/entities/access-level.entity';
import { Admin } from '../../src/admin/entities/admin.entity';
import { Business } from '../../src/business/entities/business.entity';
import { DeliveryMethod } from '../../src/business/entities/delivery-method';
import { Gender } from '../../src/business/entities/gender';
import { Cart } from '../../src/cart/entities/cart.entity';
import { CartItem } from '../../src/cart-items/entities/cart-item.entity';
import { OrderItem } from '../../src/order-item/entities/order-item.entity';
import {
  Order,
  OrderStatus,
  PaymentMethod,
} from '../../src/orders/entities/order.entity';
import { Page } from '../../src/pages/entities/page.entity';
import { StatusPage } from '../../src/pages/entities/StatusPage';
import { Plan } from '../../src/plans/entities/plan.entity';
import { Product } from '../../src/products/entities/product.entity';
import { Seller } from '../../src/seller/entities/seller.entity';
import { Site } from '../../src/site/entities/site.entity';
import { Address } from '../../src/user/entities/address.entity';
import { Status } from '../../src/user/entities/status';
import { User } from '../../src/user/entities/user.entity';
import { DEFAULT_PLAN_NAME } from '../../src/database/seed-data';

const scrypt = promisify(_scrypt);

export const DEFAULT_PASSWORD = 'SenhaForte123!';

export type Role = 'COMMON' | 'SELLER' | 'ADMIN';

/** Entidade criada + a senha em texto puro, para login nos testes. */
export interface Created<T> {
  entity: T;
  password: string;
}

/**
 * Mesmo formato de `UserService.signUp` (`salt.hash`, scrypt 32 bytes).
 * TODO(E0.2/S10): usar o PasswordService quando existir.
 */
export async function hashPassword(password: string): Promise<string> {
  const salt = randomBytes(8).toString('hex');
  const hash = (await scrypt(password, salt, 32)) as Buffer;
  return `${salt}.${hash.toString('hex')}`;
}

let sequence = 0;
const next = () => `${Date.now().toString(36)}${(++sequence).toString(36)}`;

/** Documento numérico de 14 dígitos, único por execução (não precisa ser válido). */
const uniqueDocument = () =>
  `${Date.now()}${++sequence}`.slice(-14).padStart(14, '0');

/**
 * Cria entidades direto no banco (rápido, sem passar pela API). Cada método
 * aceita `overrides` e cria as dependências que não forem passadas.
 */
export class Factories {
  constructor(private readonly dataSource: DataSource) {}

  private repo<T extends ObjectLiteral>(entity: new () => T) {
    return this.dataSource.getRepository(entity);
  }

  accessLevel(name: Role): Promise<AccessLevel> {
    return this.repo(AccessLevel).findOneOrFail({ where: { name } });
  }

  defaultPlan(): Promise<Plan> {
    return this.repo(Plan).findOneOrFail({
      where: { name: DEFAULT_PLAN_NAME },
    });
  }

  async user(
    overrides: DeepPartial<User> & { role?: Role; password?: string } = {},
  ): Promise<Created<User>> {
    const { role = 'COMMON', password = DEFAULT_PASSWORD, ...rest } = overrides;
    const id = next();
    const user = await this.repo(User).save(
      this.repo(User).create({
        name: `Usuário ${id}`,
        email: `user-${id}@paggie.test`,
        phone: '+5511999999999',
        birthDate: new Date('2000-01-01'),
        status: Status.ACTIVE,
        createdAt: new Date(),
        accessLevel: await this.accessLevel(role),
        ...rest,
        password: await hashPassword(password),
      }),
    );
    await this.repo(Cart).save(this.repo(Cart).create({ user, freight: 0 }));
    return { entity: user, password };
  }

  async admin(
    overrides: DeepPartial<Admin> & { password?: string } = {},
  ): Promise<Created<Admin>> {
    const { password = DEFAULT_PASSWORD, ...rest } = overrides;
    const id = next();
    const admin = await this.repo(Admin).save(
      this.repo(Admin).create({
        name: `Admin ${id}`,
        email: `admin-${id}@paggie.test`,
        status: Status.ACTIVE,
        createdAt: new Date(),
        accessLevel: await this.accessLevel('ADMIN'),
        ...rest,
        password: await hashPassword(password),
      }),
    );
    return { entity: admin, password };
  }

  /** Vendedor = usuário com nível SELLER + registro em `tb_sellers`. */
  async seller(
    overrides: { user?: User; password?: string; plan?: Plan | null } = {},
  ): Promise<Created<User> & { seller: Seller }> {
    const created = overrides.user
      ? { entity: overrides.user, password: overrides.password ?? '' }
      : await this.user({ role: 'SELLER', password: overrides.password });
    const seller = await this.repo(Seller).save(
      this.repo(Seller).create({
        user: created.entity,
        document: uniqueDocument(),
        plan:
          overrides.plan === undefined
            ? await this.defaultPlan()
            : (overrides.plan ?? undefined),
      }),
    );
    return { ...created, seller };
  }

  address(overrides: DeepPartial<Address> = {}): Promise<Address> {
    return this.repo(Address).save(
      this.repo(Address).create({
        street: 'Rua de Teste',
        number: '100',
        district: 'Cidade Tiradentes',
        city: 'São Paulo',
        state: 'SP',
        zipCode: '08490000',
        ...overrides,
      }),
    );
  }

  async business(
    overrides: DeepPartial<Business> & { seller?: Seller } = {},
  ): Promise<Business> {
    const seller = overrides.seller ?? (await this.seller()).seller;
    const id = next();
    return this.repo(Business).save(
      this.repo(Business).create({
        name: `Negócio ${id}`,
        description: 'Negócio criado em teste',
        deliveryMethods: [DeliveryMethod.POST],
        minimumTargetAge: 18,
        maximumTargetAge: 60,
        targetGender: [Gender.PREFER_NOT_SAY],
        status: Status.ACTIVE,
        createdAt: new Date(),
        ...overrides,
        seller,
      }),
    );
  }

  /** Site com página inicial (`index`), como o `BusinessService` cria. */
  async site(
    overrides: DeepPartial<Site> & { business?: Business } = {},
  ): Promise<Site & { index: Page }> {
    const business = overrides.business ?? (await this.business());
    const slug = `site-${next()}`;
    const site = await this.repo(Site).save(
      this.repo(Site).create({
        name: slug,
        url: `http://localhost:3000/${slug}`,
        ...overrides,
        business,
      }),
    );
    site.index = await this.page({ site, title: 'Home', slug: 'home' });
    await this.repo(Site).save(site);
    return site as Site & { index: Page };
  }

  async page(
    overrides: DeepPartial<Page> & { site?: Site } = {},
  ): Promise<Page> {
    const site = overrides.site ?? (await this.site());
    return this.repo(Page).save(
      this.repo(Page).create({
        title: `Página ${next()}`,
        status: StatusPage.VISIBLE,
        ...overrides,
        site,
      }),
    );
  }

  async product(
    overrides: DeepPartial<Product> & { business?: Business } = {},
  ): Promise<Product> {
    const business = overrides.business ?? (await this.business());
    return this.repo(Product).save(
      this.repo(Product).create({
        name: `Produto ${next()}`,
        description: 'Produto criado em teste',
        price: 49.9,
        quantity: 10,
        height: 10,
        width: 10,
        weight: 0.5,
        ...overrides,
        business,
      }),
    );
  }

  /** Coloca um produto no carrinho do usuário. */
  async cartItem(overrides: {
    user: User;
    product?: Product;
    quantity?: number;
  }): Promise<CartItem> {
    const product = overrides.product ?? (await this.product());
    let cart = await this.repo(Cart).findOne({
      where: { user: { id: overrides.user.id } },
    });
    cart ??= await this.repo(Cart).save(
      this.repo(Cart).create({ user: overrides.user, freight: 0 }),
    );
    return this.repo(CartItem).save(
      this.repo(CartItem).create({
        cart,
        product,
        quantity: overrides.quantity ?? 1,
        unitPrice: product.price,
      }),
    );
  }

  /** Pedido com itens. Por padrão, 1 item de um produto novo do negócio. */
  async order(
    overrides: {
      user?: User;
      business?: Business;
      status?: OrderStatus;
      paymentMethod?: PaymentMethod;
      items?: { product: Product; quantity: number }[];
    } = {},
  ): Promise<Order> {
    const user = overrides.user ?? (await this.user()).entity;
    const business = overrides.business ?? (await this.business());
    const items = overrides.items ?? [
      { product: await this.product({ business }), quantity: 1 },
    ];
    const totalAmount = items.reduce(
      (sum, item) => sum + Number(item.product.price) * item.quantity,
      0,
    );

    const order = await this.repo(Order).save(
      this.repo(Order).create({
        user,
        business,
        totalAmount,
        status: overrides.status ?? OrderStatus.PENDING,
        paymentMethod: overrides.paymentMethod ?? PaymentMethod.TO_ARRANGE,
        address: await this.address({ user }),
      }),
    );
    order.items = await this.repo(OrderItem).save(
      items.map((item) =>
        this.repo(OrderItem).create({
          order,
          produto: item.product,
          quantidade: item.quantity,
          precoUnitario: item.product.price,
        }),
      ),
    );
    return order;
  }
}
