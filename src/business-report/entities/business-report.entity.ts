import { ReportStatus } from '../../moderation/report-status';
import { Business } from 'src/business/entities/business.entity';
import { User } from 'src/user/entities/user.entity';
import {
  Column,
  Entity,
  Index,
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

  /** Moderação: fila de denúncias. */
  @Index()
  @Column({ type: 'varchar', length: 20, default: ReportStatus.OPEN })
  status: ReportStatus;

  /** Resposta do admin a quem denunciou. */
  @Column({ type: 'text', nullable: true })
  response: string | null;

  @Column({ name: 'resolved_at', type: 'timestamptz', nullable: true })
  resolvedAt: Date | null;
}
