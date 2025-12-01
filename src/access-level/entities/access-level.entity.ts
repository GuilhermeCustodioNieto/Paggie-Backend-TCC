import { Entity, PrimaryGeneratedColumn, Column, OneToMany } from 'typeorm';
import { User } from 'src/user/entities/user.entity';

@Entity('tb_access_levels')
export class AccessLevel {
  @PrimaryGeneratedColumn(`uuid`)
  id: string;

  @Column({ length: 20, unique: true })
  name: string;

  @OneToMany(() => User, (user) => user.accessLevel)
  users: User[];
}
