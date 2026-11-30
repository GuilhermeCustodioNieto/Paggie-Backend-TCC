import { DataSource } from 'typeorm';

/**
 * Tabelas de referência populadas no boot da API (onModuleInit) e
 * preservadas entre testes. TODO(E1.1): seeds idempotentes explícitos.
 */
const REFERENCE_TABLES = new Set(['tb_access_levels', 'tb_plans']);

/** Apaga todos os dados, exceto tabelas de referência. Use em `beforeEach`. */
export async function resetDatabase(dataSource: DataSource): Promise<void> {
  const tables = [
    ...new Set(dataSource.entityMetadatas.map((meta) => meta.tableName)),
  ].filter((table) => !REFERENCE_TABLES.has(table));

  if (tables.length === 0) return;

  // Nomes vêm dos metadados das entidades, não de entrada externa.
  // CASCADE só alcança tabelas que referenciam estas (filhas), nunca as de referência.
  await dataSource.query(
    `TRUNCATE TABLE ${tables.map((t) => `"${t}"`).join(', ')} RESTART IDENTITY CASCADE`,
  );
}
