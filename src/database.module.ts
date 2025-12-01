import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { ConfigModule, ConfigService } from '@nestjs/config';

@Module({
  imports: [
    ConfigModule.forRoot({ isGlobal: true }),
    TypeOrmModule.forRootAsync({
      imports: [ConfigModule],
      inject: [ConfigService],
      useFactory: (config: ConfigService) => ({
        type: 'mssql',
        host: config.get<string>('MSSQL_HOST') ?? 'sqlserver',
        port: parseInt(config.get<string>('MSSQL_PORT') ?? '1433', 10),
        username: config.get<string>('MSSQL_USER') ?? 'sa',
        password: config.get<string>('MSSQL_PASSWORD') ?? '',
        database: config.get<string>('MSSQL_DB') ?? '',
        autoLoadEntities: true,
        // Desabilita sincronização automática para evitar ALTER TABLE em bancos
        // existentes. Em produção use migrations controladas.
        synchronize: true,

        options: {
          encrypt: true,
          trustServerCertificate: true,
          requestTimeout: 30000,
          connectionTimeout: 30000,
        },
      }),
    }),
  ],
})
export class DatabaseModule {}
