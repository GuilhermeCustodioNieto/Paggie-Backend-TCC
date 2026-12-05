import { DataSource } from 'typeorm';
import { ImageKind, ImageService } from './image.service';

interface LegacyColumn {
  table: string;
  blob: string;
  key: string;
  kind: ImageKind;
}

/** Colunas bytea antigas e a chave que as substitui [B12]. */
export const LEGACY_IMAGE_COLUMNS: LegacyColumn[] = [
  {
    table: 'tb_users',
    blob: 'profilePicture',
    key: 'profile_picture_key',
    kind: 'avatar',
  },
  { table: 'tb_business', blob: 'logo', key: 'logo_key', kind: 'logo' },
  { table: 'tb_business', blob: 'banner', key: 'banner_key', kind: 'banner' },
  {
    table: 'tb_product_images',
    blob: 'imageData',
    key: 'image_key',
    kind: 'product',
  },
  {
    table: 'component_data',
    blob: 'image',
    key: 'image_key',
    kind: 'component',
  },
];

export interface MigrationReport {
  migrated: number;
  failed: { table: string; id: string; error: string }[];
}

/**
 * Sobe para o storage cada imagem ainda em bytea, grava a chave e limpa o
 * blob. Idempotente e em lotes (pode ser interrompido e repetido).
 * Nomes de tabela/coluna vêm da lista fixa acima, nunca de entrada externa.
 */
export async function migrateLegacyImages(
  dataSource: DataSource,
  images: ImageService,
  batchSize = 50,
): Promise<MigrationReport> {
  const report: MigrationReport = { migrated: 0, failed: [] };

  for (const col of LEGACY_IMAGE_COLUMNS) {
    const skip = new Set<string>();
    for (;;) {
      const rows = await dataSource.query<{ id: string; blob: Buffer }[]>(
        `SELECT id, "${col.blob}" AS blob FROM "${col.table}"
          WHERE "${col.blob}" IS NOT NULL AND "${col.key}" IS NULL
            AND NOT (id = ANY($1::uuid[]))
          LIMIT $2`,
        [[...skip], batchSize],
      );
      if (rows.length === 0) break;

      for (const row of rows) {
        try {
          const key = await images.upload(col.kind, row.blob);
          await dataSource.query(
            `UPDATE "${col.table}" SET "${col.key}" = $1, "${col.blob}" = NULL WHERE id = $2`,
            [key, row.id],
          );
          report.migrated++;
        } catch (error) {
          skip.add(row.id);
          report.failed.push({
            table: col.table,
            id: row.id,
            error: error instanceof Error ? error.message : String(error),
          });
        }
      }
    }
  }
  return report;
}
