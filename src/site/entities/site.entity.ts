import { Page } from 'src/pages/entities/page.entity';
import {
  AfterLoad,
  Column,
  Entity,
  OneToMany,
  OneToOne,
  JoinColumn,
  PrimaryGeneratedColumn,
} from 'typeorm';
import { TypeSite } from './TypeSite';
import { siteUrl } from '../site-url';
import { Business } from 'src/business/entities/business.entity';

@Entity('tb_site')
export class Site {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  /** Endereço do site (caminho e subdomínio). Único; ver site/slug.ts. */
  @Column({ type: 'varchar', length: 63, unique: true })
  slug: string;

  /** Nome de exibição (o do negócio, por padrão). */
  @Column()
  name: string;

  /** URL pública calculada a partir do slug (não é gravada). */
  url: string;

  @OneToOne(() => Business, (business) => business.site, {
    nullable: false,
    onDelete: 'CASCADE',
  })
  @JoinColumn()
  business: Business;

  @OneToOne(() => Page, { nullable: true, onDelete: 'SET NULL' })
  @JoinColumn({ name: 'index_page_id' })
  index: Page;

  @OneToMany(() => Page, (page) => page.site, { cascade: true })
  pages: Page[];

  @Column({
    type: 'varchar',
    length: 30,
    default: TypeSite.SKETCH,
  })
  type: TypeSite;

  @AfterLoad()
  protected exposeUrl(): void {
    this.url = siteUrl(this.slug);
  }
}
