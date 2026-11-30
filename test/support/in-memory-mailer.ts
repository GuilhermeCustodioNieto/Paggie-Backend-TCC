import { ISendMailOptions } from '@nestjs-modules/mailer';

/**
 * Substitui o `MailerService` nos testes: nenhum e-mail sai da máquina;
 * as mensagens ficam em `sent` para asserções.
 */
export class InMemoryMailer {
  readonly sent: ISendMailOptions[] = [];

  sendMail(options: ISendMailOptions): Promise<{ messageId: string }> {
    this.sent.push(options);
    return Promise.resolve({ messageId: `test-${this.sent.length}` });
  }

  /** Mensagens enviadas para um destinatário. */
  sentTo(address: string): ISendMailOptions[] {
    return this.sent.filter((mail) =>
      [mail.to ?? []]
        .flat()
        .some((to) =>
          (typeof to === 'string' ? to : to.address).includes(address),
        ),
    );
  }

  lastTo(address: string): ISendMailOptions | undefined {
    return this.sentTo(address).at(-1);
  }

  clear(): void {
    this.sent.length = 0;
  }
}
