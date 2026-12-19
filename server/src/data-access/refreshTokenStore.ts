/**
 * Refresh token store interface.
 *
 * NOTE: The existing Supabase schema does not contain a `refresh_tokens` table.
 * Per the approved Phase 0 plan (zero DDL), this default implementation stores
 * active refresh token JTIs in memory so rotation, logout, and password-change
 * invalidation work immediately. Active sessions reset on process restart.
 * Swap with a PostgreSQL repository if Optional SQL A (`refresh_tokens`) is added.
 */
export interface RefreshTokenStore {
  save(jti: string, userId: string, expiresAt: Date): Promise<void>;
  has(jti: string, userId: string): Promise<boolean>;
  revoke(jti: string): Promise<void>;
  revokeAllForUser(userId: string): Promise<void>;
  clear(): Promise<void>;
}

interface StoredTokenEntry {
  userId: string;
  expiresAt: number;
}

class InMemoryRefreshTokenStore implements RefreshTokenStore {
  private readonly tokens = new Map<string, StoredTokenEntry>();

  private pruneExpired(): void {
    const now = Date.now();
    for (const [jti, entry] of this.tokens.entries()) {
      if (entry.expiresAt <= now) {
        this.tokens.delete(jti);
      }
    }
  }

  async save(jti: string, userId: string, expiresAt: Date): Promise<void> {
    this.pruneExpired();
    this.tokens.set(jti, { userId, expiresAt: expiresAt.getTime() });
  }

  async has(jti: string, userId: string): Promise<boolean> {
    const entry = this.tokens.get(jti);
    if (!entry) {
      return false;
    }
    if (entry.expiresAt <= Date.now()) {
      this.tokens.delete(jti);
      return false;
    }
    return entry.userId === userId;
  }

  async revoke(jti: string): Promise<void> {
    this.tokens.delete(jti);
  }

  async revokeAllForUser(userId: string): Promise<void> {
    for (const [jti, entry] of this.tokens.entries()) {
      if (entry.userId === userId) {
        this.tokens.delete(jti);
      }
    }
  }

  async clear(): Promise<void> {
    this.tokens.clear();
  }
}

export const refreshTokenStore: RefreshTokenStore = new InMemoryRefreshTokenStore();
