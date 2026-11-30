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
  // Piso de catraca: suba ao ganhar cobertura, nunca baixe. Metas finais no ET.5.
  coverageThreshold: {
    global: { statements: 55, branches: 45, functions: 35, lines: 55 },
  },
};

export default config;
