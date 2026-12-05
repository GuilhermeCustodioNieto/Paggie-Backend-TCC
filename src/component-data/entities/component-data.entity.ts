import { Component } from 'src/components/entities/component.entity';
import { Product } from 'src/products/entities/product.entity';
import { Exclude } from 'class-transformer';
import { publicUrl } from '../../storage/public-url';
import {
  AfterLoad,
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

  /** Legado (bytea): só lido pelo `npm run images:migrate` [B12]. */
  @Exclude()
  @Column({ type: 'bytea', nullable: true, select: false, name: 'image' })
  image?: Buffer;

  @Exclude()
  @Column({ type: 'varchar', length: 255, nullable: true, name: 'image_key' })
  imageKey: string | null;

  imageUrl: string | null;

  @AfterLoad()
  protected exposeImageUrls(): void {
    this.imageUrl = publicUrl(this.imageKey);
  }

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
}
