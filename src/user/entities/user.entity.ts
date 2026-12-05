import { BusinessReport } from './../../business-report/entities/business-report.entity';
import { Exclude } from 'class-transformer';
import { publicUrl } from '../../storage/public-url';
import {
  AfterLoad,
  Column,
  Entity,
  JoinColumn,
  ManyToOne,
  OneToMany,
  OneToOne,
  PrimaryGeneratedColumn,
  TableInheritance,
} from 'typeorm';
import { Seller } from 'src/seller/entities/seller.entity';
import { Address } from './address.entity';
import { Order } from '../../orders/entities/order.entity';
import { Review } from 'src/review/entities/review.entity';
import { Report } from 'src/report/entities/report.entity';
import { Cart } from 'src/cart/entities/cart.entity';
import { AccessLevel } from 'src/access-level/entities/access-level.entity';
import { BusinessEvaluation } from 'src/business-evaluation/entities/business-evaluation.entity';

@Entity('tb_users')
// Renomeado o discriminador para evitar conflitos com objetos no banco que referenciam a coluna 'type'
@TableInheritance({ column: { type: 'varchar', name: 'user_type' } })
export class User {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ length: 255 })
  name: string;

  @Column({ unique: true, length: 255 })
  email: string;

  @Column({ length: 20, nullable: true })
  phone: string;

  /** Nunca carregada por padrão; use `addSelect('user.password')` [S09]. */
  @Exclude()
  @Column({ length: 255, select: false })
  password: string;

  @Column({ type: 'date', name: 'birth_date', nullable: true })
  birthDate: Date;

  /** Legado (bytea): só lido pelo `npm run images:migrate` [B12]. */
  @Exclude()
  @Column({
    type: 'bytea',
    nullable: true,
    select: false,
    name: 'profilePicture',
  })
  profilePicture?: Buffer;

  /** Chave da foto no storage; a URL sai em `profilePictureUrl`. */
  @Exclude()
  @Column({
    type: 'varchar',
    length: 255,
    nullable: true,
    name: 'profile_picture_key',
  })
  profilePictureKey: string | null;

  profilePictureUrl: string | null;

  @AfterLoad()
  protected exposeImageUrls(): void {
    this.profilePictureUrl = publicUrl(this.profilePictureKey);
  }

  @Column({
    type: 'varchar',
    length: 20,
    default: 'ACTIVE',
  })
  status: 'ACTIVE' | 'INACTIVE' | 'UNDER_ANALYSIS' | 'BLOCKED';

  @ManyToOne(() => AccessLevel, (accessLevel) => accessLevel.users, {
    eager: true,
  })
  @JoinColumn({ name: 'access_level_id' })
  accessLevel: AccessLevel;

  @OneToMany(() => Address, (address) => address.user, { cascade: true })
  addresses: Address[];

  @OneToMany(() => Order, (order) => order.user)
  orders: Order[];

  @OneToMany(() => Review, (review) => review.user)
  reviews: Review[];

  @OneToMany(() => Report, (report) => report.user)
  reports: Report[];

  @OneToOne(() => Cart, (cart) => cart.user)
  cart: Cart;

  // Relação para o Seller. O Seller possui o FK (user_id), aqui é a relação inversa.
  @OneToOne(() => Seller, (seller) => seller.user)
  seller: Seller;

  @Column({ nullable: true })
  createdAt: Date;

  @OneToMany(
    () => BusinessEvaluation,
    (businessEvaluation) => businessEvaluation.valuer,
  )
  businessEvaluations: BusinessEvaluation[];

  @OneToMany(() => BusinessReport, (businessReport) => businessReport.author)
  businessReports: BusinessReport[];
}
