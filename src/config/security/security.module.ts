import { Global, Module } from '@nestjs/common';
import { OwnershipService } from './ownership.service';
import { PasswordService } from './password.service';
import { TokenService } from './token.service';

/** Serviços de segurança compartilhados por todos os módulos. */
@Global()
@Module({
  providers: [PasswordService, TokenService, OwnershipService],
  exports: [PasswordService, TokenService, OwnershipService],
})
export class SecurityModule {}
