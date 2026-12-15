import type { Config } from 'jest';

/** Testes de integração: HTTP real (supertest) + SQL Server real. */
const config: Config = {
  rootDir: '..',
  roots: ['<rootDir>/test'],
  moduleFileExtensions: ['js', 'json', 'ts'],
  testEnvironment: 'node',
  testRegex: '[.]e2e-spec[.]ts$',
  transform: { '^.+[.](t|j)s$': 'ts-jest' },
  moduleNameMapper: { '^src/(.*)$': '<rootDir>/src/$1' },
  globalSetup: '<rootDir>/test/setup/global-setup.ts',
  setupFiles: ['<rootDir>/test/setup/env.ts'],
  // Um banco compartilhado: as suítes rodam em série.
  maxWorkers: 1,
  testTimeout: 60_000,
  coverageDirectory: '<rootDir>/coverage/e2e',
  collectCoverageFrom: [
    'src/**/*.ts',
    '!src/main.ts',
    '!src/**/*.module.ts',
    '!src/**/*.spec.ts',
  ],
  // Catraca (ET.5): suba ao ganhar cobertura, nunca baixe. Meta: ≥ 80% nos
  // módulos críticos e ≥ 60% global — medido em 2026-12-15 (global ~88%).
  coverageThreshold: {
    global: { statements: 85, branches: 70, functions: 88, lines: 86 },
    './src/auth/': { statements: 95, branches: 80, functions: 95, lines: 95 },
    './src/orders/': { statements: 90, branches: 72, functions: 95, lines: 95 },
    './src/components/': {
      statements: 80,
      branches: 68,
      functions: 82,
      lines: 82,
    },
    './src/site/': { statements: 88, branches: 70, functions: 90, lines: 90 },
  },
};

export default config;
