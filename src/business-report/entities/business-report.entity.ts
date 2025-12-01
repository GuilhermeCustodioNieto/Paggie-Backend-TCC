import { Business } from 'src/business/entities/business.entity';
import { User } from 'src/user/entities/user.entity';
import {
  Column,
  Entity,
  JoinColumn,
  ManyToOne,
  PrimaryGeneratedColumn,
} from 'typeorm';

@Entity('business-report')
export class BusinessReport {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @ManyToOne(() => User, (user) => user.businessReports, {
    onDelete: 'CASCADE',
  })
  @JoinColumn()
  author: User;

  @ManyToOne(() => Business, (business) => business.businessReports, {
    onDelete: 'CASCADE',
  })
  @JoinColumn()
  business: Business;

  @Column()
  description: string;

  @Column()
  date: Date;
}
