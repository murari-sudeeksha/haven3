import { describe, expect, it } from 'vitest';
import { hashPassword, verifyPassword } from '../../utils/password';

describe('Password utilities', () => {
  it('hashes and verifies a password correctly', async () => {
    const hash = await hashPassword('HavenPass123');
    expect(hash).not.toBe('HavenPass123');
    expect(await verifyPassword('HavenPass123', hash)).toBe(true);
    expect(await verifyPassword('WrongPass123', hash)).toBe(false);
  });
});
