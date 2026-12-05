import {
  AfterLoad,
  Entity,
  PrimaryGeneratedColumn,
  Column,
  Index,
  ManyToOne,
} from 'typeorm';
import { Exclude } from 'class-transformer';
import { Product } from './product.entity';
import { publicUrl } from '../../storage/public-url';

@Entity('tb_product_images')
export class ProductImage {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  /** Legado (bytea): só lido pelo `npm run images:migrate` [B12]. */
  @Exclude()
  @Column({ type: 'bytea', nullable: true, select: false })
  imageData?: Buffer;

  @Exclude()
  @Column({ type: 'varchar', length: 255, nullable: true, name: 'image_key' })
  imageKey: string | null;

  /** Posição na galeria (0 = capa). */
  @Column({ type: 'int', default: 0 })
  position: number;

  url: string | null;

  @Index()
  @ManyToOne(() => Product, (product) => product.images, {
    onDelete: 'CASCADE',
  })
  product: Product;

  @AfterLoad()
  protected exposeImageUrls(): void {
    this.url = publicUrl(this.imageKey);
  }
}
