import { Global, Logger, Module } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { ImageService } from './image.service';
import { FilesController } from './files.controller';
import { MemoryStorage } from './memory.storage';
import { setPublicBaseUrl } from './public-url';
import { S3Storage } from './s3.storage';
import { OBJECT_STORAGE, ObjectStorage } from './storage';

/** Escolhe o storage pelo env: S3 compatível se STORAGE_BUCKET existir. */
export function createObjectStorage(config: ConfigService): ObjectStorage {
  const bucket = config.get<string>('STORAGE_BUCKET');
  if (!bucket) {
    if (config.get<string>('NODE_ENV') === 'production') {
      throw new Error('STORAGE_BUCKET é obrigatório em produção');
    }
    new Logger('StorageModule').warn(
      'STORAGE_BUCKET não definido: imagens em memória (somem ao reiniciar)',
    );
    return new MemoryStorage();
  }
  return new S3Storage({
    bucket,
    region: config.get<string>('STORAGE_REGION') ?? 'auto',
    endpoint: config.get<string>('STORAGE_ENDPOINT') || undefined,
    accessKeyId: config.getOrThrow<string>('STORAGE_ACCESS_KEY_ID'),
    secretAccessKey: config.getOrThrow<string>('STORAGE_SECRET_ACCESS_KEY'),
    forcePathStyle: config.get<boolean>('STORAGE_FORCE_PATH_STYLE') ?? false,
  });
}

@Global()
@Module({
  providers: [
    {
      provide: OBJECT_STORAGE,
      inject: [ConfigService],
      useFactory: createObjectStorage,
    },
    ImageService,
  ],
  controllers: [FilesController],
  exports: [OBJECT_STORAGE, ImageService],
})
export class StorageModule {
  constructor(config: ConfigService) {
    // Sem bucket, as imagens saem pela própria API (FilesController).
    setPublicBaseUrl(config.get<string>('STORAGE_PUBLIC_URL') ?? '/api/files');
  }
}
