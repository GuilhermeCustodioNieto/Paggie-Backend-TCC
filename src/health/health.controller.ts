import { Controller, Get, ServiceUnavailableException } from '@nestjs/common';
import { ApiOperation, ApiTags } from '@nestjs/swagger';
import { SkipThrottle } from '@nestjs/throttler';
import { DataSource } from 'typeorm';
import { Public } from '../config/security/public.decorator';
import { HealthIndicators } from './health-indicators';

@ApiTags('Health')
@Controller('health')
export class HealthController {
  constructor(
    private readonly dataSource: DataSource,
    private readonly indicators: HealthIndicators,
  ) {}

  /** Liveness: o processo responde (usado pelo Render/Docker). */
  @Public()
  @SkipThrottle()
  @Get('live')
  @ApiOperation({ summary: 'Processo no ar' })
  live() {
    return { status: 'ok' };
  }

  /**
   * Readiness: banco obrigatório; dependências opcionais (Redis) aparecem
   * como "degraded" sem derrubar a API [E1.6].
   */
  @Public()
  @SkipThrottle()
  @Get()
  @ApiOperation({ summary: 'Banco e dependências' })
  async check() {
    const started = Date.now();
    let database: 'up' | 'down' = 'up';
    try {
      await this.dataSource.query('SELECT 1');
    } catch {
      database = 'down';
    }
    const optional = await this.indicators.check();
    const body = {
      status:
        database === 'down'
          ? 'down'
          : Object.values(optional).some((s) => s !== 'up')
            ? 'degraded'
            : 'ok',
      database,
      ...optional,
      uptime: Math.round(process.uptime()),
      ms: Date.now() - started,
    };
    if (database === 'down') throw new ServiceUnavailableException(body);
    return body;
  }
}
