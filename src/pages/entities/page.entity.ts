import { Column, Entity, ManyToOne, OneToMany, PrimaryGeneratedColumn } from "typeorm";
import { StatusPage } from "./StatusPage";
import { TypePage } from "./TypePage";
import { Component } from "src/components/entities/component.entity";
import { Site } from "src/site/entities/site.entity";

@Entity("tb_page")
export class Page {
  @PrimaryGeneratedColumn("uuid")
  id: string;

  @Column()
  title: string;

  @OneToMany(() => Component, (component) => component.page, {
    cascade: true,
    onDelete: "CASCADE",
  })
  components: Component[];

  @Column({
    type: "varchar",
    length: 20,
    default: StatusPage.SKETCH,
  })
  status: StatusPage;

  @Column({ unique: false, nullable: true })
  slug: string;

  @Column({
    type: "varchar",
    length: 20,
    default: TypePage.CUSTOMER_VIEW,
  })
  type: TypePage;

  // ⭐ ADICIONADO – sem perder nada do que você já tinha
  @ManyToOne(() => Site, (site) => site.pages, { onDelete: "CASCADE" })
  site: Site;
}
