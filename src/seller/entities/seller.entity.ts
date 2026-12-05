import {
  Column,
  Entity,
  JoinColumn,
  ManyToOne,
  OneToMany,
  OneToOne,
  PrimaryGeneratedColumn,
} from 'typeorm';
import { User } from '../../user/entities/user.entity';
import { Plan } from '../../plans/entities/plan.entity';
import { Business } from 'src/business/entities/business.entity';

@Entity('tb_sellers')
export class Seller {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @OneToOne(() => User, { cascade: true, onDelete: 'CASCADE' })
  @JoinColumn({ name: 'user_id' })
  user: User;

  @Column({ unique: true, length: 14 })
  document: string;

  @OneToMany(() => Business, (business) => business.seller)
  businesses: Business[];

  // Cada vendedor tem um plano (assinatura). Muitos vendedores podem ter o mesmo plano.
  @ManyToOne(() => Plan, (plan) => plan.sellers, {
    nullable: true,
    eager: true,
    onDelete: 'SET NULL',
  })
  @JoinColumn({ name: 'plan_id' })
  plan: Plan;
}
