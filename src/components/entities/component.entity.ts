import {
  Column,
  Entity,
  ManyToOne,
  OneToMany,
  OneToOne,
  PrimaryColumn,
  JoinColumn,
} from 'typeorm';
import { Exclude } from 'class-transformer';
import { ComponentData } from 'src/component-data/entities/component-data.entity';
import { Page } from 'src/pages/entities/page.entity';

@Entity()
export class Component {
  @PrimaryColumn({ type: 'uniqueidentifier' })
  id: string;

  @Column({ type: 'uniqueidentifier', nullable: true })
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

  @Column({ type: 'uniqueidentifier' })
  pageId: string;

  @Column({ type: 'simple-json', nullable: false })
  props?: Record<string, any>;

  @ManyToOne(() => Component, (component) => component.childrenComponents, {
    nullable: true,
  })
  @Exclude()
  container: Component;

  @OneToMany(() => Component, (component) => component.container)
  childrenComponents: Component[];

  @ManyToOne(() => Page, (page) => page.components, {
    nullable: false,
    onDelete: 'CASCADE',
  })
  @JoinColumn({ name: 'pageId' })
  page: Page;

  @OneToOne(() => ComponentData, (data) => data.component, {
    cascade: true,
    onDelete: 'CASCADE',
  })
  data: ComponentData;
}
