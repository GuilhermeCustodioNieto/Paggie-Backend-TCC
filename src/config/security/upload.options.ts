import { BadRequestException } from '@nestjs/common';
import type { MulterOptions } from '@nestjs/platform-express/multer/interfaces/multer-options.interface';

export const MAX_IMAGE_BYTES = 5 * 1024 * 1024;
export const ALLOWED_IMAGE_TYPES = [
  'image/jpeg',
  'image/png',
  'image/webp',
  'image/gif',
];

/** Limites de upload de imagem: 5 MB, só tipos de imagem [S19]. */
export const imageUploadOptions = (maxCount = 1): MulterOptions => ({
  limits: { fileSize: MAX_IMAGE_BYTES, files: maxCount },
  fileFilter: (_req, file, callback) => {
    if (ALLOWED_IMAGE_TYPES.includes(file.mimetype)) {
      callback(null, true);
    } else {
      callback(
        new BadRequestException(
          'Formato de imagem não suportado (use JPEG, PNG, WEBP ou GIF)',
        ),
        false,
      );
    }
  },
});
