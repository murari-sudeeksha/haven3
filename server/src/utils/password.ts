import bcrypt from 'bcrypt';
import { AUTH_CONFIG } from '../config/constants';

export async function hashPassword(plainPassword: string): Promise<string> {
  return bcrypt.hash(plainPassword, AUTH_CONFIG.BCRYPT_ROUNDS);
}

export async function verifyPassword(
  plainPassword: string,
  passwordHash: string
): Promise<boolean> {
  return bcrypt.compare(plainPassword, passwordHash);
}
