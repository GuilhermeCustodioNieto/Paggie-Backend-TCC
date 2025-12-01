import { Business } from 'src/business/entities/business.entity';
import { Column, Entity, ManyToMany, PrimaryGeneratedColumn } from 'typeorm';

@Entity('tb_category')
export class Category {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column()
  name: string;

  @ManyToMany(() => Business, (business) => business.categories, {
    onDelete: 'CASCADE',
    nullable: true,
  })
  businesses: Business[];
}
