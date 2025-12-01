import { Business } from 'src/business/entities/business.entity';
import { User } from 'src/user/entities/user.entity';
import {
  Column,
  Entity,
  JoinColumn,
  ManyToOne,
  PrimaryGeneratedColumn,
} from 'typeorm';

@Entity('business-evaluation')
export class BusinessEvaluation {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @ManyToOne(() => User, (user) => user.businessEvaluations, {
    onDelete: 'CASCADE',
  })
  @JoinColumn()
  valuer: User;

  @ManyToOne(() => Business, (business) => business.businessEvaluations, {
    onDelete: 'CASCADE',
  })
  @JoinColumn()
  business: Business;

  @Column()
  description: string;

  @Column()
  note: number;

  @Column()
  date: Date;
}
