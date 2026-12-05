import { Injectable, Logger, OnModuleInit } from '@nestjs/common';
import { DataSource } from 'typeorm';
import { runSeeds } from './seeds';

/** Garante os dados de referência ao subir (antes do seed do admin). */
@Injectable()
export class SeedService implements OnModuleInit {
  private readonly logger = new Logger(SeedService.name);

  constructor(private readonly dataSource: DataSource) {}

  async onModuleInit(): Promise<void> {
    const result = await runSeeds(this.dataSource);
    const inserted = Object.entries(result).filter(([, n]) => n > 0);
    if (inserted.length > 0) {
      this.logger.log(
        `Seeds aplicados: ${inserted.map(([k, n]) => `${k}=${n}`).join(', ')}`,
      );
    }
  }
}
