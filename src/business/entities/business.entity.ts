import { BusinessEvaluation } from 'src/business-evaluation/entities/business-evaluation.entity';
import { Address } from './../../user/entities/address.entity';
import {
  AfterLoad,
  Column,
  Entity,
  Index,
  JoinColumn,
  JoinTable,
  ManyToMany,
  ManyToOne,
  OneToMany,
  OneToOne,
  PrimaryGeneratedColumn,
} from 'typeorm';
import { BusinessReport } from 'src/business-report/entities/business-report.entity';
import { DeliveryMethod } from './delivery-method';
import { Status } from 'src/user/entities/status';
import { Gender } from './gender';
import { Seller } from 'src/seller/entities/seller.entity';
import { Category } from 'src/category/entities/category.entity';
import { Order } from 'src/orders/entities/order.entity';
import { Cart } from 'src/cart/entities/cart.entity';
import { Product } from 'src/products/entities/product.entity';
import { Site } from 'src/site/entities/site.entity';
import { Exclude } from 'class-transformer';
import { publicUrl } from '../../storage/public-url';

@Entity('tb_business')
export class Business {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column()
  name: string;

  @Column({ nullable: true })
  document: string;

  @Column({ nullable: true })
  description: string;

  @Index()
  @ManyToOne(() => Seller, (seller) => seller.businesses, {
    onDelete: 'CASCADE',
    nullable: false,
  })
  @JoinColumn({ name: 'seller_id' })
  seller: Seller;

  @Column({ nullable: true })
  createdAt: Date;

  @ManyToOne(() => Address, (address) => address.businesses, {
    nullable: true,
    onDelete: 'SET NULL',
  })
  @JoinColumn({ name: 'address_id' })
  address?: Address;

  @OneToMany(
    () => BusinessEvaluation,
    (businessEvaluation) => businessEvaluation.business,
    { nullable: true },
  )
  businessEvaluations: BusinessEvaluation[];

  @OneToMany(
    () => BusinessReport,
    (businessReport) => businessReport.business,
    { nullable: true },
  )
  businessReports: BusinessReport[];

  /** Legado (bytea): só lido pelo `npm run images:migrate` [B12]. */
  @Exclude()
  @Column({ type: 'bytea', nullable: true, select: false, name: 'logo' })
  logo?: Buffer;

  /** Legado (bytea): só lido pelo `npm run images:migrate` [B12]. */
  @Exclude()
  @Column({ type: 'bytea', nullable: true, select: false, name: 'banner' })
  banner?: Buffer;

  @Exclude()
  @Column({ type: 'varchar', length: 255, nullable: true, name: 'logo_key' })
  logoKey: string | null;

  @Exclude()
  @Column({ type: 'varchar', length: 255, nullable: true, name: 'banner_key' })
  bannerKey: string | null;

  logoUrl: string | null;
  bannerUrl: string | null;

  @AfterLoad()
  protected exposeImageUrls(): void {
    this.logoUrl = publicUrl(this.logoKey);
    this.bannerUrl = publicUrl(this.bannerKey);
  }

  @Column({
    type: 'text',
    nullable: false,
    transformer: {
      to: (value: DeliveryMethod[]) => JSON.stringify(value),
      from: (value: string) => JSON.parse(value) as DeliveryMethod[],
    },
  })
  deliveryMethods: DeliveryMethod[];

  @Column()
  minimumTargetAge: number;

  @Column()
  maximumTargetAge: number;

  @Column({
    type: 'text',
    nullable: false,
    transformer: {
      to: (value: Gender[]) => JSON.stringify(value),
      from: (value: string) => JSON.parse(value) as Gender[],
    },
  })
  targetGender: Gender[];

  @Index()
  @Column({
    type: 'varchar',
    length: 20,
    default: Status.UNDER_ANALYSIS,
  })
  status: Status;

  @ManyToMany(() => Category, (category) => category.businesses, {
    cascade: true,
  })
  @JoinTable({
    name: 'tb_business_categories',
    joinColumn: { name: 'business_id' },
    inverseJoinColumn: { name: 'category_id' },
  })
  categories: Category[];

  @OneToMany(() => Order, (order) => order.business)
  orders: Order[];

  @OneToMany(() => Cart, (cart) => cart.business)
  carts: Cart[];

  @OneToMany(() => Product, (products) => products.business)
  products: Product[];

  @OneToOne(() => Site, (site) => site.business)
  site: Site;
}
