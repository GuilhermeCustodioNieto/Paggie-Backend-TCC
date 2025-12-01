import {
  Controller,
  Post,
  Body,
  UseFilters,
  HttpCode,
  HttpStatus,
} from '@nestjs/common';
import { EmailService } from './email.service';
import { ForgotPassword } from './dto/forgot-password.dto';
import { ValidateMail } from './dto/validate-mail.dto';
import { ApiTags, ApiOperation, ApiResponse } from '@nestjs/swagger';
import { HttpExceptionFilter } from 'src/config/exceptions-filters/http-exception.filter';
import { Public } from 'src/config/security/public.decorator';

@ApiTags('Emails')
@Controller('email')
export class EmailController {
  constructor(private readonly emailService: EmailService) {}

  @Post('forgot-password')
  @Public()
  @UseFilters(new HttpExceptionFilter())
  @ApiOperation({
    summary: 'Envia um e-mail para redefinição de senha',
    description:
      'Envia um link ou código de redefinição de senha para o e-mail informado.',
  })
  @ApiResponse({
    status: 200,
    description: 'E-mail de redefinição de senha enviado com sucesso.',
  })
  @ApiResponse({
    status: 400,
    description: 'E-mail inválido ou erro ao enviar a mensagem.',
  })
  @HttpCode(HttpStatus.OK)
  async sendForgot(@Body() forgotPassword: ForgotPassword) {
    const { email } = forgotPassword;
    return this.emailService.sendForgotPassword(email);
  }

  @Post('validate-mail')
  @Public()
  @UseFilters(new HttpExceptionFilter())
  @ApiOperation({
    summary: 'Envia e-mail de validação de conta',
    description:
      'Envia um e-mail contendo um código ou link para validação do e-mail do usuário.',
  })
  @ApiResponse({
    status: 200,
    description: 'E-mail de validação enviado com sucesso.',
  })
  @ApiResponse({
    status: 400,
    description: 'E-mail inválido ou erro ao enviar a mensagem.',
  })
  @HttpCode(HttpStatus.OK)
  async validateMail(@Body() validateMail: ValidateMail) {
    const { email } = validateMail;
    return this.emailService.sendValidationMail(email);
  }
}
