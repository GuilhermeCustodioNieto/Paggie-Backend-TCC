import type { Config } from 'jest';

/**
 * Testes unitários: `src/**\/*.spec.ts`, ao lado do arquivo testado, com
 * dependências mockadas (sem banco). Integração fica em test/jest-e2e.config.ts.
 */
const config: Config = {
  rootDir: '.',
  roots: ['<rootDir>/src'],
  moduleFileExtensions: ['js', 'json', 'ts'],
  testEnvironment: 'node',
  testRegex: '[.]spec[.]ts$',
  transform: { '^.+[.](t|j)s$': 'ts-jest' },
  moduleNameMapper: { '^src/(.*)$': '<rootDir>/src/$1' },
  clearMocks: true,
  coverageDirectory: '<rootDir>/coverage/unit',
  collectCoverageFrom: [
    'src/**/*.ts',
    '!src/main.ts',
    '!src/**/*.module.ts',
    '!src/**/*.spec.ts',
  ],
  // Piso de catraca: suba ao ganhar cobertura, nunca baixe. Metas finais no ET.5.
  coverageThreshold: {
    global: { statements: 15, branches: 14, functions: 4, lines: 15 },
  },
};

export default config;
