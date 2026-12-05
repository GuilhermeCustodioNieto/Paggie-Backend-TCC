import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  Index,
  ManyToOne,
  OneToMany,
} from 'typeorm';
import { User } from './user.entity';
import { Business } from 'src/business/entities/business.entity';
import { Order } from 'src/orders/entities/order.entity';

@Entity('tb_address')
export class Address {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column()
  street: string;

  @Column({ nullable: true })
  number?: string;

  @Column({ nullable: true })
  complement?: string;

  @Column({ nullable: true })
  district?: string;

  @Column()
  city: string;

  @Column()
  state: string;

  @Column()
  zipCode: string;

  @Index()
  @ManyToOne(() => User, (user) => user.addresses, {
    onDelete: 'CASCADE',
    nullable: true,
  })
  user: User;

  @OneToMany(() => Business, (business) => business.address)
  businesses: Business[];

  @OneToMany(() => Order, (order) => order.address)
  order: Order[];
}
