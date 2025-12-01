import { Entity, PrimaryGeneratedColumn, Column, CreateDateColumn } from "typeorm";

@Entity("payments")
export class Payment {
  @PrimaryGeneratedColumn()
  id;

  @Column({ type: "varchar", length: 255 })
  preferenceId;

  @Column({ type: "varchar", length: 50, default: "pending" })
  status;

  @Column({ type: "varchar", length: 255 })
  email;

  @Column({ type: "text" })
  items;

  @Column({ type: "decimal", precision: 10, scale: 2 })
  total;

  @CreateDateColumn()
  createdAt;
}
