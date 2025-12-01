import { Component } from 'src/components/entities/component.entity';
import { Product } from 'src/products/entities/product.entity';
import {
  Column,
  Entity,
  JoinColumn,
  JoinTable,
  ManyToMany,
  OneToOne,
  PrimaryColumn,
} from 'typeorm';

@Entity()
export class ComponentData {
  @PrimaryColumn('uuid')
  id: string;

  @Column()
  type: string;

  // @Column({
  //   type: 'nvarchar',
  //   length: 'max',
  //   transformer: {
  //     to: (value: Record<string, any>) => JSON.stringify(value),
  //     from: (value: string) => JSON.parse(value),
  //   },
  // })
  // props: Record<string, any>;

  @Column({ type: 'varbinary', length: 'max', nullable: true })
  image?: Buffer;

  @OneToOne(() => Component, (component) => component.data, {
    onDelete: 'CASCADE',
  })
  @JoinColumn({ name: 'componentId' })
  component: Component;

  @ManyToMany(() => Product, { onDelete: 'CASCADE' })
  @JoinTable({
    name: 'component_data_products',
    joinColumn: { name: 'component_data_id', referencedColumnName: 'id' },
    inverseJoinColumn: { name: 'product_id', referencedColumnName: 'id' },
  })
  products: Product[];

  imageBase64?: string;
}
