import sharp from 'sharp';

/** PNG válido para uploads nos testes. */
export function pngBuffer(width = 40, height = 20): Promise<Buffer> {
  return sharp({
    create: {
      width,
      height,
      channels: 3,
      background: { r: 10, g: 120, b: 200 },
    },
  })
    .png()
    .toBuffer();
}
