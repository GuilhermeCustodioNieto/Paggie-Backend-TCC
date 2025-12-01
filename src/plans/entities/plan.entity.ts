// plans.entity.ts
import { Entity, PrimaryGeneratedColumn, Column, OneToMany } from 'typeorm';
import { Seller } from '../../seller/entities/seller.entity';

@Entity('tb_plans')
export class Plan {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ nullable: false })
  name: string;

  @Column('decimal', { precision: 10, scale: 2, nullable: false })
  price: number;

  @Column({ nullable: false })
  durationInMonths: number;

  @Column({ type: 'int', nullable: true })
  templatesLimit: number | null;

  @Column({ type: 'int', nullable: true })
  pagesLimit: number | null;

  @Column({ type: 'int', nullable: true })
  componentsLimit: number | null;

  @Column({ type: 'bit', default: false })
  domainIncluded: boolean;

  @Column({ type: 'text', nullable: true })
  description: string | null;

  // Lista de vendedores que possuem este plano
  @OneToMany(() => Seller, (seller) => seller.plan)
  sellers: Seller[];
}