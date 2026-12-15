import { EmailService, FORGOT_PASSWORD_RESPONSE } from './email.service';

describe('EmailService', () => {
  function make(reset: { token: string; user: { email: string } } | null) {
    const mailer = {
      sendMail: jest.fn().mockResolvedValue({ messageId: '1' }),
    };
    const env: Record<string, string> = {
      MAIL_FROM: 'Paggie <no-reply@paggie.test>',
      SITE_HOST: 'https://paggie.test',
    };
    const config = { get: (k: string) => env[k] };
    const auth = { createResetToken: jest.fn().mockResolvedValue(reset) };
    const verification = { issue: jest.fn().mockResolvedValue('123456') };
    const service = new EmailService(
      mailer as never,
      config as never,
      auth as never,
      verification as never,
    );
    return { service, mailer };
  }

  it('esqueci a senha: link com token codificado, resposta genérica [S14]', async () => {
    const { service, mailer } = make({
      token: 'a+b/c',
      user: { email: 'ana@x.test' },
    });
    expect(await service.sendForgotPassword('ana@x.test')).toEqual(
      FORGOT_PASSWORD_RESPONSE,
    );
    const mail = (
      mailer.sendMail.mock.calls[0] as [
        { to: string; html: string; from: string; text: string },
      ]
    )[0];
    expect(mail.to).toBe('ana@x.test');
    expect(mail.from).toBe('Paggie <no-reply@paggie.test>');
    expect(mail.html).toContain(
      'https://paggie.test/reset-password?token=a%2Bb%2Fc',
    );
    expect(mail.text).toContain(
      'https://paggie.test/reset-password?token=a%2Bb%2Fc',
    );
  });

  it('e-mail desconhecido: mesma resposta e nenhum envio', async () => {
    const { service, mailer } = make(null);
    expect(await service.sendForgotPassword('x@x.test')).toEqual(
      FORGOT_PASSWORD_RESPONSE,
    );
    expect(mailer.sendMail).not.toHaveBeenCalled();
  });

  it('falha do SMTP no reset não vaza erro nem muda a resposta', async () => {
    const { service, mailer } = make({ token: 't', user: { email: 'a@x' } });
    mailer.sendMail.mockRejectedValue(new Error('SMTP down'));
    await expect(service.sendForgotPassword('a@x')).resolves.toEqual(
      FORGOT_PASSWORD_RESPONSE,
    );
  });

  it('código de validação vai no e-mail e nunca na resposta [S13]', async () => {
    const { service, mailer } = make(null);
    const res = await service.sendValidationMail('novo@x.test');
    expect(JSON.stringify(res)).not.toContain('123456');
    const mail = (
      mailer.sendMail.mock.calls[0] as [{ html: string; text: string }]
    )[0];
    expect(mail.html).toContain('123456');
    // Leitores só de texto (e filtros de spam) também precisam do código.
    expect(mail.text).toContain('123456');
  });
});
