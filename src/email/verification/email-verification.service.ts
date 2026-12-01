import { BadRequestException, Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { InjectRepository } from '@nestjs/typeorm';
import { createHmac, randomInt, timingSafeEqual } from 'crypto';
import { Repository } from 'typeorm';
import { EmailVerification } from './email-verification.entity';

export const CODE_TTL_MS = 10 * 60 * 1000;
/** Depois de confirmado, o e-mail vale para o cadastro por este tempo. */
export const VERIFIED_TTL_MS = 60 * 60 * 1000;
export const MAX_ATTEMPTS = 5;

const INVALID_CODE = 'Código inválido ou expirado';

/**
 * Validação de e-mail no servidor [S13]: o código nunca volta na resposta,
 * é guardado com hash, expira e aceita poucas tentativas.
 */
@Injectable()
export class EmailVerificationService {
  constructor(
    @InjectRepository(EmailVerification)
    private readonly repo: Repository<EmailVerification>,
    private readonly config: ConfigService,
  ) {}

  private normalize(email: string): string {
    return email.trim().toLowerCase();
  }

  private hash(email: string, code: string): string {
    return createHmac('sha256', this.config.getOrThrow<string>('JWT_SECRET'))
      .update(`email-verification:${email}:${code}`)
      .digest('hex');
  }

  /** Gera um código novo (invalida o anterior) e devolve-o para envio por e-mail. */
  async issue(rawEmail: string, now = new Date()): Promise<string> {
    const email = this.normalize(rawEmail);
    const code = randomInt(100000, 1000000).toString();
    await this.repo.upsert(
      {
        email,
        codeHash: this.hash(email, code),
        expiresAt: new Date(now.getTime() + CODE_TTL_MS),
        attempts: 0,
        verifiedAt: null,
      },
      ['email'],
    );
    return code;
  }

  async confirm(
    rawEmail: string,
    code: string,
    now = new Date(),
  ): Promise<{ verified: true }> {
    const email = this.normalize(rawEmail);
    const record = await this.repo.findOne({ where: { email } });
    if (!record || record.expiresAt < now || record.attempts >= MAX_ATTEMPTS) {
      throw new BadRequestException(INVALID_CODE);
    }

    const expected = Buffer.from(record.codeHash, 'hex');
    const actual = Buffer.from(this.hash(email, code), 'hex');
    if (!timingSafeEqual(expected, actual)) {
      await this.repo.increment({ id: record.id }, 'attempts', 1);
      throw new BadRequestException(INVALID_CODE);
    }

    await this.repo.update(record.id, { verifiedAt: now });
    return { verified: true };
  }

  /** Exige e-mail confirmado recentemente e consome a confirmação (uso único). */
  async consume(rawEmail: string, now = new Date()): Promise<void> {
    const email = this.normalize(rawEmail);
    const record = await this.repo.findOne({ where: { email } });
    const valid =
      record?.verifiedAt &&
      now.getTime() - record.verifiedAt.getTime() <= VERIFIED_TTL_MS;
    if (!valid) {
      throw new BadRequestException('E-mail não validado');
    }
    await this.repo.delete(record.id);
  }
}
