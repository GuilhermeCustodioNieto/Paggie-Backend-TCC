/* eslint-disable @typescript-eslint/no-unsafe-assignment */
import { Injectable, Logger, NotFoundException } from '@nestjs/common';
import { MailerService } from '@nestjs-modules/mailer';
import { ConfigService } from '@nestjs/config';
import { UserService } from '../user/user.service';
import { JwtService } from '@nestjs/jwt';

@Injectable()
export class EmailService {
  private readonly logger = new Logger(EmailService.name);
  constructor(
    private readonly mailer: MailerService,
    private readonly config: ConfigService,
    private readonly userService: UserService,
    private readonly jwtService: JwtService,
  ) {}

  async sendMail(
    subject: string,
    description: string,
    to?: string,
    htmlContent?: string,
  ) {
    const from = this.config.get('MAIL_FROM') || this.config.get('SMTP_USER');
    const target = to || this.config.get('SMTP_USER');
    const info = await this.mailer.sendMail({
      to: target,
      from,
      subject: subject,
      text: description,
      html: htmlContent,
    });

    return { ok: true, info };
  }

  async sendForgotPassword(targetEmail: string) {
    const user = await this.userService.findOneByEmail(targetEmail);

    if (!user) {
      throw new NotFoundException('Usuario Não encontrado');
    } else {
      const payload = {
        sub: user.id,
        email: user.email,
      };

      const token = await this.jwtService.signAsync(payload, {
        expiresIn: '15m',
      });

      const htmlContent = `
          <!doctype html>
          <html lang="pt-BR">
            <head>
              <meta charset="UTF-8" />
              <title>Recuperação de Senha</title>
            </head>
            <body
              style="
                font-family: Arial, sans-serif;
                background-color: #f5f5f5;

                display: flex;
                flex-direction: column;
                justify-content: center; 
                align-items: center;
                margin: 40px 0; /* Dá um respiro vertical sem ocupar 100vh */
                padding: 20px;
                width: 100%;
              "
            >
              <div
                style="
                  background-color: #ffffff;
                  padding: 40px;
                  border-radius: 12px;
                  box-shadow: 0 4px 12px rgba(0, 0, 0, 0.1);

                  width: 100%;
                  text-align: center;
                  margin: 0% 20%;
                "
              >
                <h2 style="color: #333333; margin-bottom: 20px">Recuperação de Senha</h2>
                <p style="color: #555555; font-size: 16px; margin-bottom: 10px">
                  Recebemos uma solicitação para redefinir sua senha.
                </p>
                <p style="color: #555555; font-size: 16px; margin-bottom: 30px">
                  Use o botão abaixo para criar uma nova senha:
                </p>
                <a
                  href="${this.config.get('SITE_HOST')}/reset-password?token=${token}"
                  style="
                    background-color: #8652ff;
                    color: #ffffff;
                    text-decoration: none;
                    padding: 12px 24px;
                    border-radius: 24px;
                    border: 2px solid #6936df;
                    font-weight: bold;
                    display: inline-block;
                  "
                >
                  Redefinir Senha
                </a>
                <p style="color: #888888; font-size: 12px; margin-top: 30px">
                  Se você não solicitou a redefinição de senha, ignore este e-mail.
                </p>
              </div>
            </body>
          </html>
              `;

      await this.sendMail(
        'Recuperação de Senha',
        'Recupere sua senha na Paggie.',
        targetEmail,
        htmlContent,
      );
      return { ok: true, message: 'Email de recuperação enviado' };
    }
  }

  async sendValidationMail(targetEmail: string) {
    const validationCode = Math.floor(100000 + Math.random() * 900000);

    const htmlContent = `
        <!doctype html>
            <html lang="pt-BR">
              <head>
                <meta charset="UTF-8" />
                <title>Validação de Email</title>
              </head>
              <body
                style="
                  font-family: Arial, sans-serif;
                  background-color: #f5f5f5;

                  display: flex;
                  flex-direction: column;
                  justify-content: center;
                  align-items: center;
                  margin: 40px 0; /* Dá um respiro vertical sem ocupar 100vh */
                  padding: 20px;
                  width: 100%;
                "
              >
                <div
                  style="
                    background-color: #ffffff;
                    padding: 40px;
                    border-radius: 12px;
                    box-shadow: 0 4px 12px rgba(0, 0, 0, 0.1);

                    width: 100%;
                    text-align: center;
                    margin: 0% 20%;
                  "
                >
                  <h2 style="color: #333333; margin-bottom: 20px">
                    Código de validação de email
                  </h2>
                  <p style="color: #555555; font-size: 16px; margin-bottom: 10px">
                    Use esse código para validar o seu email na Paggie
                  </p>

                  <h1
                    style="
                      color: #000;
                      font-size: 40px;
                      font-weight: bold;
                      display: inline-block;
                    "
                  >
                    ${validationCode}
                  </h1>
                  <p style="color: #888888; font-size: 12px; margin-top: 30px">
                    Se você não se cadastrou na Paggie, desconsidere esse email
                  </p>
                </div>
              </body>
            </html>
`;

    await this.sendMail(
      'Valide seu email na Paggie',
      'Use o código enviado.',
      targetEmail,
      htmlContent,
    );
    return {
      ok: true,
      message: 'Email de validação enviado',
      code: validationCode,
    };
  }
}
