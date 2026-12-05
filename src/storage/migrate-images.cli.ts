import { ConfigService } from '@nestjs/config';
import dataSource from '../config/database/data-source';
import { ImageService } from './image.service';
import { migrateLegacyImages } from './migrate-legacy-images';
import { createObjectStorage } from './storage.module';

/**
 * `npm run images:migrate` — move as imagens antigas (bytea) para o bucket
 * configurado em STORAGE_*. Rode uma vez após o deploy do E1.5.
 */
async function main(): Promise<void> {
  const config = new ConfigService(process.env);
  if (!config.get('STORAGE_BUCKET')) {
    throw new Error(
      'Defina STORAGE_BUCKET (e as demais STORAGE_*) antes de migrar',
    );
  }
  await dataSource.initialize();
  try {
    const images = new ImageService(createObjectStorage(config));
    const report = await migrateLegacyImages(dataSource, images);
    console.log(`Imagens migradas: ${report.migrated}`);
    for (const f of report.failed) {
      console.error(`Falhou ${f.table}/${f.id}: ${f.error}`);
    }
    if (report.failed.length > 0) process.exitCode = 1;
  } finally {
    await dataSource.destroy();
  }
}

main().catch((error: unknown) => {
  console.error(error);
  process.exit(1);
});
