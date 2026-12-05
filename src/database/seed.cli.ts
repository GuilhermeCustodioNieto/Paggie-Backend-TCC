import dataSource from '../config/database/data-source';
import { runSeeds } from './seeds';

/** `npm run seed` — aplica os seeds idempotentes sem subir a API. */
async function main(): Promise<void> {
  await dataSource.initialize();
  try {
    console.log('Seeds:', await runSeeds(dataSource));
  } finally {
    await dataSource.destroy();
  }
}

main().catch((error: unknown) => {
  console.error(error);
  process.exit(1);
});
