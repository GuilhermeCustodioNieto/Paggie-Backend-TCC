import {
  CreateDateColumn,
  Entity,
  Index,
  JoinColumn,
  ManyToOne,
  PrimaryColumn,
} from 'typeorm';
import { User } from '../../user/entities/user.entity';
import { Business } from '../entities/business.entity';

/** Loja favoritada por um usuário (uma linha por par). */
@Entity('tb_favorite_businesses')
export class FavoriteBusiness {
  @PrimaryColumn('uuid', { name: 'user_id' })
  userId: string;

  @Index()
  @PrimaryColumn('uuid', { name: 'business_id' })
  businessId: string;

  @ManyToOne(() => User, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'user_id' })
  user: User;

  @ManyToOne(() => Business, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'business_id' })
  business: Business;

  @CreateDateColumn({ name: 'created_at', type: 'timestamptz' })
  createdAt: Date;
}
