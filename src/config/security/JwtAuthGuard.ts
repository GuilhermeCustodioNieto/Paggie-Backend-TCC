import {
  CanActivate,
  ExecutionContext,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { Request } from 'express';
import { IS_PUBLIC_KEY } from './public.decorator';
import { TokenService } from './token.service';

export function extractBearerToken(request: Request): string | undefined {
  const [type, token] = request.headers.authorization?.split(' ') ?? [];
  return type === 'Bearer' && token ? token : undefined;
}

/**
 * 1º guard global. Valida o access token e popula `request.user`.
 * Em rota `@Public()` o token é opcional: se vier válido, também popula.
 */
@Injectable()
export class JwtAuthGuard implements CanActivate {
  constructor(
    private readonly tokens: TokenService,
    private readonly reflector: Reflector,
  ) {}

  canActivate(context: ExecutionContext): boolean {
    const isPublic = this.reflector.getAllAndOverride<boolean>(IS_PUBLIC_KEY, [
      context.getHandler(),
      context.getClass(),
    ]);
    const request = context.switchToHttp().getRequest<Request>();
    const token = extractBearerToken(request);

    if (isPublic) {
      if (token) {
        try {
          request.user = this.tokens.verifyAccess(token);
        } catch {
          // token inválido em rota pública: segue como anônimo
        }
      }
      return true;
    }

    if (!token) throw new UnauthorizedException('Token JWT não encontrado');
    request.user = this.tokens.verifyAccess(token);
    return true;
  }
}
