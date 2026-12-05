import {
  Column,
  Entity,
  Index,
  ManyToOne,
  OneToOne,
  PrimaryColumn,
  JoinColumn,
} from 'typeorm';
import { ComponentData } from 'src/component-data/entities/component-data.entity';
import { Page } from 'src/pages/entities/page.entity';

@Entity()
export class Component {
  @PrimaryColumn({ type: 'uuid' })
  id: string;

  /** Árvore do editor. Sem FK: o bulk save grava filhos e pais na mesma transação. */
  @Index()
  @Column({ type: 'uuid', nullable: true })
  parentId: string | null;

  @Column()
  componentName: string;

  @Column({ nullable: true })
  x: number;

  @Column({ nullable: true })
  y: number;

  @Column({ nullable: false })
  width: string;

  @Column({ nullable: false })
  height: string;

  @Index()
  @Column({ type: 'uuid' })
  pageId: string;

  @Column({ type: 'simple-json', nullable: false })
  props?: Record<string, any>;

  @ManyToOne(() => Page, (page) => page.components, {
    nullable: false,
    onDelete: 'CASCADE',
  })
  @JoinColumn({ name: 'pageId' })
  page: Page;

  @OneToOne(() => ComponentData, (data) => data.component, { cascade: true })
  data: ComponentData;
}
