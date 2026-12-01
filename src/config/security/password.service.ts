import { Injectable } from '@nestjs/common';
import {
  createHash,
  randomBytes,
  scrypt as _scrypt,
  timingSafeEqual,
} from 'crypto';
import { promisify } from 'util';

const scrypt = promisify(_scrypt) as (
  password: string,
  salt: string,
  keylen: number,
) => Promise<Buffer>;

const KEY_LENGTH = 32;

/**
 * Único lugar que gera e confere hashes de senha.
 * Formato `salt.hash` (scrypt, 32 bytes) — compatível com as senhas já gravadas.
 */
@Injectable()
export class PasswordService {
  async hash(password: string): Promise<string> {
    const salt = randomBytes(8).toString('hex');
    const hash = await scrypt(password, salt, KEY_LENGTH);
    return `${salt}.${hash.toString('hex')}`;
  }

  async verify(password: string, stored: string | undefined): Promise<boolean> {
    if (!stored || !password) return false;
    const [salt, storedHex] = stored.split('.');
    if (!salt || !storedHex) return false;

    const expected = Buffer.from(storedHex, 'hex');
    if (expected.length !== KEY_LENGTH) return false;

    const actual = await scrypt(password, salt, KEY_LENGTH);
    return timingSafeEqual(actual, expected);
  }

  /**
   * Impressão digital curta do hash atual. Vai dentro dos tokens de reset e
   * de refresh: quando a senha muda, todos eles deixam de valer (uso único).
   */
  fingerprint(stored: string): string {
    return createHash('sha256').update(stored).digest('hex').slice(0, 16);
  }
}
