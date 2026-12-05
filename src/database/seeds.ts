import { DataSource } from 'typeorm';
import { AccessLevel } from '../access-level/entities/access-level.entity';
import { Category } from '../category/entities/category.entity';
import { Plan } from '../plans/entities/plan.entity';
import { ACCESS_LEVELS, CATEGORIES, PLANS } from './seed-data';

export interface SeedResult {
  accessLevels: number;
  plans: number;
  categories: number;
}

/**
 * Insere os dados de referência que faltarem. Idempotente: pode rodar a cada
 * boot ou pela CLI (`npm run seed`) sem duplicar nem sobrescrever o que o
 * admin já alterou. O primeiro administrador vem do env (AdminService).
 */
export async function runSeeds(dataSource: DataSource): Promise<SeedResult> {
  return dataSource.transaction(async (manager) => {
    const result: SeedResult = { accessLevels: 0, plans: 0, categories: 0 };

    for (const name of ACCESS_LEVELS) {
      if (!(await manager.existsBy(AccessLevel, { name }))) {
        await manager.insert(AccessLevel, { name });
        result.accessLevels++;
      }
    }

    for (const plan of PLANS) {
      if (!(await manager.existsBy(Plan, { name: plan.name }))) {
        await manager.insert(Plan, plan);
        result.plans++;
      }
    }

    // Categorias só na primeira instalação: o admin pode renomear/apagar.
    if ((await manager.count(Category)) === 0) {
      await manager.insert(
        Category,
        CATEGORIES.map((name) => ({ name })),
      );
      result.categories = CATEGORIES.length;
    }

    return result;
  });
}
