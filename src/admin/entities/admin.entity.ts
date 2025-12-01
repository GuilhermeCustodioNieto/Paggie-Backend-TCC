import { User } from 'src/user/entities/user.entity';
import { ChildEntity } from 'typeorm';

@ChildEntity('ADMIN')
export class Admin extends User {}
