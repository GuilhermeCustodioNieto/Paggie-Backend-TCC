import { writeFileSync } from 'fs';
import { join } from 'path';
import dataSource from '../config/database/data-source';

interface ColumnRow {
  table_name: string;
  column_name: string;
  data_type: string;
  is_nullable: 'YES' | 'NO';
  column_default: string | null;
}

interface ForeignKeyRow {
  table_name: string;
  column_name: string;
  foreign_table: string;
  delete_rule: string;
}

/**
 * `npm run db:docs` — gera docs/SCHEMA.md a partir do banco migrado (a fonte
 * da verdade são as migrations). Substitui o antigo docs/database.sql [B19].
 */
async function main(): Promise<void> {
  await dataSource.initialize();
  try {
    const columns = await dataSource.query<ColumnRow[]>(
      `SELECT table_name, column_name, data_type, is_nullable, column_default
         FROM information_schema.columns
        WHERE table_schema = 'public' AND table_name <> 'migrations'
        ORDER BY table_name, ordinal_position`,
    );
    const foreignKeys = await dataSource.query<ForeignKeyRow[]>(
      `SELECT kcu.table_name, kcu.column_name,
              ccu.table_name AS foreign_table, rc.delete_rule
         FROM information_schema.referential_constraints rc
         JOIN information_schema.key_column_usage kcu
           ON kcu.constraint_name = rc.constraint_name
         JOIN information_schema.constraint_column_usage ccu
           ON ccu.constraint_name = rc.constraint_name
        WHERE kcu.table_schema = 'public'
        ORDER BY kcu.table_name, kcu.column_name`,
    );
    const migrations = await dataSource.query<{ name: string }[]>(
      'SELECT name FROM migrations ORDER BY id',
    );

    writeFileSync(
      join(__dirname, '..', '..', 'docs', 'SCHEMA.md'),
      render(
        columns,
        foreignKeys,
        migrations.map((m) => m.name),
      ),
    );
    console.log('docs/SCHEMA.md atualizado');
  } finally {
    await dataSource.destroy();
  }
}

const mermaidName = (table: string) => table.replace(/[^A-Za-z0-9_]/g, '_');

export function render(
  columns: ColumnRow[],
  foreignKeys: ForeignKeyRow[],
  migrations: string[],
): string {
  const tables = [...new Set(columns.map((c) => c.table_name))];
  const lines = [
    '# Schema do banco (gerado)',
    '',
    '> Gerado por `npm run db:docs` a partir das migrations aplicadas. Não edite à mão.',
    '',
    `Migrations: ${migrations.map((m) => `\`${m}\``).join(', ')}`,
    '',
    '```mermaid',
    'erDiagram',
    ...foreignKeys.map(
      (fk) =>
        `  ${mermaidName(fk.foreign_table)} ||--o{ ${mermaidName(fk.table_name)} : "${fk.column_name}"`,
    ),
    '```',
    '',
  ];
  for (const table of tables) {
    lines.push(`## \`${table}\``, '', '| Coluna | Tipo | Nulo | Padrão | FK |');
    lines.push('|---|---|---|---|---|');
    for (const col of columns.filter((c) => c.table_name === table)) {
      const fk = foreignKeys.find(
        (f) => f.table_name === table && f.column_name === col.column_name,
      );
      lines.push(
        `| \`${col.column_name}\` | ${col.data_type} | ${col.is_nullable === 'YES' ? 'sim' : 'não'} | ${col.column_default ?? ''} | ${fk ? `${fk.foreign_table} (on delete ${fk.delete_rule.toLowerCase()})` : ''} |`,
      );
    }
    lines.push('');
  }
  return lines.join('\n');
}

if (require.main === module) {
  main().catch((error: unknown) => {
    console.error(error);
    process.exit(1);
  });
}
