import { Pool, type PoolClient, type QueryResult, type QueryResultRow } from 'pg';
import { getEnv } from '../config/env';
import { logger } from '../utils/logger';

let pool: Pool | null = null;

export function getPool(): Pool {
  if (!pool) {
    const env = getEnv();
    pool = new Pool({
      connectionString: env.DATABASE_URL,
      ssl: {
        rejectUnauthorized: env.DB_SSL_REJECT_UNAUTHORIZED
      },
      max: 10,
      idleTimeoutMillis: 30_000,
      connectionTimeoutMillis: 10_000
    });

    pool.on('error', (err) => {
      logger.error('Unexpected PostgreSQL pool error', { error: err });
    });
  }
  return pool;
}

export async function query<T extends QueryResultRow = QueryResultRow>(
  text: string,
  params?: unknown[]
): Promise<QueryResult<T>> {
  return getPool().query<T>(text, params);
}

export async function withTransaction<T>(
  fn: (client: PoolClient) => Promise<T>
): Promise<T> {
  const client = await getPool().connect();
  try {
    await client.query('BEGIN');
    const result = await fn(client);
    await client.query('COMMIT');
    return result;
  } catch (err) {
    await client.query('ROLLBACK');
    throw err;
  } finally {
    client.release();
  }
}

export async function verifyDatabaseConnection(): Promise<void> {
  // Read-only ping to fail fast on bad DATABASE_URL or unreachable Supabase host.
  try {
    await query('SELECT 1 AS ok');
    logger.info('PostgreSQL database connection verified');
  } catch (err) {
    logger.error('Failed to connect to PostgreSQL database', { error: err });
    throw new Error(
      'Database connection failed. Verify DATABASE_URL and network access to Supabase PostgreSQL.'
    );
  }
}

export async function checkDatabaseHealth(): Promise<boolean> {
  try {
    const res = await query<{ ok: number }>('SELECT 1 AS ok');
    return res.rowCount === 1;
  } catch {
    return false;
  }
}

export async function closePool(): Promise<void> {
  if (pool) {
    const activePool = pool;
    pool = null;
    await activePool.end();
    logger.info('PostgreSQL connection pool closed');
  }
}
