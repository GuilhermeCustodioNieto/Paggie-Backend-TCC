import { SensitiveRateLimit } from 'src/config/security/rate-limit';
import { Body, Controller, HttpCode, HttpStatus, Post } from '@nestjs/common';
import { ApiOperation, ApiResponse, ApiTags } from '@nestjs/swagger';
import { Public } from 'src/config/security/public.decorator';
import { AuthService } from './auth.service';
import { RefreshTokenDto } from './dto/refresh-token.dto';
import { ResetPasswordDto } from './dto/reset-password.dto';

@ApiTags('Autenticação')
@Controller('auth')
export class AuthController {
  constructor(private readonly auth: AuthService) {}

  @Post('refresh')
  @SensitiveRateLimit()
  @Public()
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Troca o refresh token por tokens novos' })
  @ApiResponse({ status: 401, description: 'Refresh token inválido.' })
  refresh(@Body() dto: RefreshTokenDto) {
    return this.auth.refresh(dto.refreshToken);
  }

  @Post('reset-password')
  @SensitiveRateLimit()
  @Public()
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Redefine a senha com o token enviado por e-mail' })
  @ApiResponse({
    status: 401,
    description: 'Token inválido, expirado ou já usado.',
  })
  resetPassword(@Body() dto: ResetPasswordDto) {
    return this.auth.resetPassword(dto.token, dto.newPassword);
  }
}
