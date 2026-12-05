import { Page } from 'src/pages/entities/page.entity';
import {
  Column,
  Entity,
  OneToMany,
  OneToOne,
  JoinColumn,
  PrimaryGeneratedColumn,
} from 'typeorm';
import { TypeSite } from './TypeSite';
import { Business } from 'src/business/entities/business.entity';

@Entity('tb_site')
export class Site {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column()
  url: string;

  @Column()
  name: string;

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
}
