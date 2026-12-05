import {
  BadRequestException,
  Inject,
  Injectable,
  Logger,
} from '@nestjs/common';
import { randomUUID } from 'crypto';
import sharp from 'sharp';
import { OBJECT_STORAGE, type ObjectStorage } from './storage';

/** Tipos de imagem e o tamanho máximo (px de largura) de cada um. */
export const IMAGE_KINDS = {
  avatar: 256,
  logo: 512,
  banner: 1600,
  product: 1200,
  component: 1600,
} as const;

export type ImageKind = keyof typeof IMAGE_KINDS;

/**
 * Recebe o upload, normaliza (WebP, sem metadados, largura máxima por tipo) e
 * grava no storage. O banco guarda só a chave [B12].
 */
@Injectable()
export class ImageService {
  private readonly logger = new Logger(ImageService.name);

  constructor(
    @Inject(OBJECT_STORAGE) private readonly storage: ObjectStorage,
  ) {}

  async upload(kind: ImageKind, input: Buffer): Promise<string> {
    let body: Buffer;
    try {
      body = await sharp(input)
        .rotate() // respeita a orientação EXIF antes de descartá-la
        .resize({ width: IMAGE_KINDS[kind], withoutEnlargement: true })
        .webp({ quality: 82 })
        .toBuffer();
    } catch {
      throw new BadRequestException('Imagem inválida');
    }
    const key = `images/${kind}/${randomUUID()}.webp`;
    await this.storage.put(key, body, 'image/webp');
    return key;
  }

  /** Troca a imagem: grava a nova e apaga a antiga (sem falhar se ela sumiu). */
  async replace(
    kind: ImageKind,
    input: Buffer,
    previousKey: string | null | undefined,
  ): Promise<string> {
    const key = await this.upload(kind, input);
    await this.remove(previousKey);
    return key;
  }

  /**
   * Duplica uma imagem com chave nova do mesmo tipo (pasta). Devolve null se
   * a origem não existir mais — quem copia segue sem a imagem.
   */
  async duplicate(key: string | null | undefined): Promise<string | null> {
    if (!key) return null;
    const kind = key.split('/')[1] ?? 'component';
    const copy = `images/${kind}/${randomUUID()}.webp`;
    try {
      await this.storage.copy(key, copy);
      return copy;
    } catch (error) {
      this.logger.warn(`Não foi possível copiar ${key}: ${String(error)}`);
      return null;
    }
  }

  async remove(key: string | null | undefined): Promise<void> {
    if (!key) return;
    try {
      await this.storage.delete(key);
    } catch (error) {
      this.logger.warn(`Não foi possível apagar ${key}: ${String(error)}`);
    }
  }
}
