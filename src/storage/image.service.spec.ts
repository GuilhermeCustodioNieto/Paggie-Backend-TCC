import { BadRequestException } from '@nestjs/common';
import sharp from 'sharp';
import { ImageService } from './image.service';
import { MemoryStorage } from './memory.storage';
import { publicUrl, setPublicBaseUrl } from './public-url';

const png = (width: number, height: number) =>
  sharp({
    create: { width, height, channels: 3, background: { r: 255, g: 0, b: 0 } },
  })
    .png()
    .toBuffer();

describe('ImageService', () => {
  let storage: MemoryStorage;
  let images: ImageService;

  beforeEach(() => {
    storage = new MemoryStorage();
    images = new ImageService(storage);
  });

  it('converte para WebP, reduz à largura máxima do tipo e grava só a chave', async () => {
    const key = await images.upload('avatar', await png(1000, 500));

    expect(key).toMatch(/^images\/avatar\/[0-9a-f-]{36}\.webp$/);
    const stored = storage.objects.get(key)!;
    expect(stored.contentType).toBe('image/webp');
    const meta = await sharp(stored.body).metadata();
    expect(meta.format).toBe('webp');
    expect(meta.width).toBe(256);
  });

  it('não amplia imagem pequena', async () => {
    const key = await images.upload('banner', await png(100, 50));
    const meta = await sharp(storage.objects.get(key)!.body).metadata();
    expect(meta.width).toBe(100);
  });

  it('arquivo que não é imagem → 400', async () => {
    await expect(
      images.upload('logo', Buffer.from('não sou imagem')),
    ).rejects.toBeInstanceOf(BadRequestException);
    expect(storage.objects.size).toBe(0);
  });

  it('replace grava a nova e apaga a antiga', async () => {
    const old = await images.upload('logo', await png(10, 10));
    const next = await images.replace('logo', await png(10, 10), old);

    expect(storage.objects.has(old)).toBe(false);
    expect(storage.objects.has(next)).toBe(true);
  });

  it('remove não falha se o storage recusar', async () => {
    storage.delete = () => Promise.reject(new Error('fora do ar'));
    await expect(images.remove('images/x.webp')).resolves.toBeUndefined();
  });
});

describe('publicUrl', () => {
  it('monta a URL a partir da base configurada', () => {
    setPublicBaseUrl('https://cdn.paggie.app/');
    expect(publicUrl('images/logo/a.webp')).toBe(
      'https://cdn.paggie.app/images/logo/a.webp',
    );
    expect(publicUrl(null)).toBeNull();
  });
});
