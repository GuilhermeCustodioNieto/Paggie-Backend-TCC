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

  const runner = dataSource.createQueryRunner();
  await runner.connect();
  try {
    // Nomes vêm dos metadados das entidades, não de entrada externa.
    const list = tables.map((t) => `[dbo].[${t}]`);
    for (const table of list) {
      await runner.query(`ALTER TABLE ${table} NOCHECK CONSTRAINT ALL`);
    }
    for (const table of list) {
      await runner.query(`DELETE FROM ${table}`);
    }
    for (const table of list) {
      await runner.query(
        `ALTER TABLE ${table} WITH CHECK CHECK CONSTRAINT ALL`,
      );
    }
  } finally {
    await runner.release();
  }
}
