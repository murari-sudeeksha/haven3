import { beforeAll, describe, expect, it } from 'vitest';
import { loadEnv, resetEnvCache } from '../../config/env';
import {
  issueTokenPair,
  signAccessToken,
  signRefreshToken,
  verifyAccessToken,
  verifyRefreshToken
} from '../../utils/jwt';

describe('JWT utilities', () => {
  beforeAll(() => {
    resetEnvCache();
    loadEnv({
      NODE_ENV: 'test',
      PORT: '5000',
      DATABASE_URL: 'postgresql://user:pass@localhost:5432/test',
      JWT_SECRET: 'test-access-secret-key-at-least-16-chars',
      JWT_REFRESH_SECRET: 'test-refresh-secret-key-at-least-16-chars',
      CLIENT_URL: 'http://localhost:3000'
    });
  });

  it('signs and verifies an access token', () => {
    const token = signAccessToken('user-123', 'BUYER');
    const payload = verifyAccessToken(token);
    expect(payload.sub).toBe('user-123');
    expect(payload.role).toBe('BUYER');
    expect(payload.type).toBe('access');
  });

  it('signs and verifies a refresh token with unique jti', () => {
    const first = signRefreshToken('user-123', 'SELLER');
    const second = signRefreshToken('user-123', 'SELLER');
    expect(first.jti).not.toBe(second.jti);

    const payload = verifyRefreshToken(first.token);
    expect(payload.sub).toBe('user-123');
    expect(payload.role).toBe('SELLER');
    expect(payload.jti).toBe(first.jti);
    expect(payload.type).toBe('refresh');
  });

  it('rejects a refresh token when verified as an access token', () => {
    const pair = issueTokenPair('user-1', 'BUYER');
    expect(() => verifyAccessToken(pair.refreshToken)).toThrow();
  });

  it('rejects an access token when verified as a refresh token', () => {
    const pair = issueTokenPair('user-1', 'BUYER');
    expect(() => verifyRefreshToken(pair.accessToken)).toThrow();
  });

  it('rejects a tampered token', () => {
    const token = signAccessToken('user-1', 'BUYER');
    expect(() => verifyAccessToken(`${token}tampered`)).toThrow();
  });
});
