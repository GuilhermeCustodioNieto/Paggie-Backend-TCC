import { loggerOptions } from './logger';

describe('loggerOptions', () => {
  it('JSON e sem debug em produção', () => {
    const options = loggerOptions('production');
    expect(options).toMatchObject({ json: true, colors: false });
    expect(options.logLevels).not.toContain('debug');
  });

  it('texto com debug em desenvolvimento', () => {
    expect(loggerOptions('development')).toMatchObject({ json: false });
  });
});
