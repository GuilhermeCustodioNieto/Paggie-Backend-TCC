import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  ManyToOne,
  OneToOne,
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

  @ManyToOne(() => User, (user) => user.addresses, {
    onDelete: 'CASCADE',
    nullable: true,
  })
  user: User;

  @OneToMany(() => Business, (business) => business.address, {
    nullable: true,
    onDelete: 'CASCADE',
  })
  businesses: Business[];

  @OneToOne(() => Order, (order) => order.address, {
    nullable: true,
    onDelete: 'CASCADE',
  })
  order: Order;
}
