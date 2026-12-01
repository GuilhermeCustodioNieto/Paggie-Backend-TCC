import {
  createParamDecorator,
  ExecutionContext,
  UnauthorizedException,
} from '@nestjs/common';
import { Request } from 'express';
import { AuthUser } from './auth-user';

export function getAuthUser(
  data: keyof AuthUser | undefined,
  ctx: ExecutionContext,
): AuthUser | AuthUser[keyof AuthUser] {
  const request = ctx.switchToHttp().getRequest<Request>();
  const user = request.user;
  if (!user) throw new UnauthorizedException('Não autenticado');
  return data ? user[data] : user;
}

/**
 * Usuário autenticado (payload do token). A identidade vem sempre daqui,
 * nunca do body ou da URL. `@CurrentUser('sub')` devolve só o ID.
 */
export const CurrentUser = createParamDecorator(getAuthUser);
