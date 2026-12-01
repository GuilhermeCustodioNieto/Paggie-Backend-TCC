import { isRateLimitDisabled } from './rate-limit';

describe('isRateLimitDisabled', () => {
  const original = process.env.THROTTLE_ENABLED;
  afterEach(() => {
    process.env.THROTTLE_ENABLED = original;
  });

  it('só desliga com THROTTLE_ENABLED=false', () => {
    process.env.THROTTLE_ENABLED = 'false';
    expect(isRateLimitDisabled()).toBe(true);
    process.env.THROTTLE_ENABLED = 'true';
    expect(isRateLimitDisabled()).toBe(false);
    delete process.env.THROTTLE_ENABLED;
    expect(isRateLimitDisabled()).toBe(false);
  });
});
