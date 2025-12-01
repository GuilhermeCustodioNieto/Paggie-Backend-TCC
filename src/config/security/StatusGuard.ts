import {
  CanActivate,
  ExecutionContext,
  ForbiddenException,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { Request } from 'express';
import { IS_PUBLIC_KEY } from './public.decorator';
import { JwtService } from '@nestjs/jwt';

type UserStatus = 'ACTIVE' | 'BLOCKED' | 'UNDER_ANALYSIS' | 'INACTIVE';

@Injectable()
export class StatusGuard implements CanActivate {
  constructor(
    private readonly jwtService: JwtService,
    private readonly reflector: Reflector,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    // Rotas públicas não exigem status
    const isPublic = this.reflector.getAllAndOverride<boolean>(IS_PUBLIC_KEY, [
      context.getHandler(),
      context.getClass(),
    ]);
    if (isPublic) return true;

    const request = context.switchToHttp().getRequest<Request>();
    const token = this.extractTokenFromHeader(request);

    if (!token) throw new UnauthorizedException('Token JWT não encontrado');

    let user: { accessLevel?: string } | any;

    try {
      const payload = await this.jwtService.verifyAsync(token, {
        secret: process.env.JWT_SECRET,
      });

      user = request['user'] = payload;
    } catch {
      throw new UnauthorizedException('Token JWT inválido ou expirado');
    }

    if (user === undefined)
      throw new UnauthorizedException('Token JWT inválido ou expirado');

    const raw =
      user?.status ?? user?.user_status ?? user?.account_status ?? user?.state;

    if (!raw) {
      throw new ForbiddenException('Status do usuário não encontrado no token');
    }

    const status = String(raw).toUpperCase() as UserStatus | 'ACTIVE';
    const isActive = status === 'ACTIVE';

    if (!isActive) {
      throw new ForbiddenException(
        'Usuário não está ativo para acessar este recurso',
      );
    }

    return true;
  }
  private extractTokenFromHeader(request: Request): string | undefined {
    const [type, token] = request.headers.authorization?.split(' ') ?? [];

    return type == 'Bearer' ? token : undefined;
  }
}
