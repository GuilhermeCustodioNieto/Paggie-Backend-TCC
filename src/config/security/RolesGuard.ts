import {
  CanActivate,
  ExecutionContext,
  ForbiddenException,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { Request } from 'express';
import { Role } from './auth-user';
import { ROLES_KEY } from './roles.decorator';

/** 3º guard global: aplica `@Roles(...)` sobre o `request.user` já validado. */
@Injectable()
export class RolesGuard implements CanActivate {
  constructor(private readonly reflector: Reflector) {}

  canActivate(context: ExecutionContext): boolean {
    const requiredRoles = this.reflector.getAllAndOverride<Role[]>(ROLES_KEY, [
      context.getHandler(),
      context.getClass(),
    ]);
    if (!requiredRoles || requiredRoles.length === 0) return true;

    const user = context.switchToHttp().getRequest<Request>().user;
    if (!user) throw new UnauthorizedException('Token JWT não encontrado');

    if (!requiredRoles.includes(user.accessLevel)) {
      throw new ForbiddenException(
        'Você não tem permissão para acessar este recurso',
      );
    }
    return true;
  }
}
