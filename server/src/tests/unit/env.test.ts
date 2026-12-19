import { afterEach, describe, expect, it } from 'vitest';
import { loadEnv, resetEnvCache } from '../../config/env';

describe('Environment validation', () => {
  afterEach(() => {
    resetEnvCache();
  });

  it('fails fast when DATABASE_URL is missing', () => {
    expect(() =>
      loadEnv({
        JWT_SECRET: 'test-access-secret-1234',
        JWT_REFRESH_SECRET: 'test-refresh-secret-1234'
      })
    ).toThrow(/DATABASE_URL/);
  });

  it('does not leak secret values in error messages', () => {
    const leakyValue = 'super-short';
    try {
      loadEnv({
        DATABASE_URL: 'postgresql://user:pass@localhost:5432/db',
        JWT_SECRET: leakyValue,
        JWT_REFRESH_SECRET: 'valid-refresh-secret-1234'
      });
      expect.fail('Should have thrown');
    } catch (err) {
      const msg = (err as Error).message;
      expect(msg).toContain('JWT_SECRET');
      expect(msg).not.toContain(leakyValue);
    }
  });
});
