import http from 'http';
import { loadEnv } from './config/env';
import { closePool, verifyDatabaseConnection } from './data-access/db';
import { createApp } from './gateway/app';
import { attachSocketServer } from './socket/socketServer';
import { setSocketServer } from './socket/socketEmitter';
import { logger } from './utils/logger';

async function bootstrap(): Promise<void> {
  // 1. Validate required environment variables (fail fast, no secret logging).
  const env = loadEnv();

  // 2. Verify PostgreSQL connection before accepting traffic.
  await verifyDatabaseConnection();

  // 3. Create Express application, HTTP server & attach Socket.IO.
  const app = createApp();
  const server = http.createServer(app);
  const io = attachSocketServer(server);

  server.listen(env.PORT, () => {
    logger.info('Haven backend server started', {
      port: env.PORT,
      env: env.NODE_ENV
    });
  });

  const shutdown = async (signal: string) => {
    logger.info('Shutdown signal received', { signal });
    io.close();
    setSocketServer(null);
    server.close(async () => {
      await closePool();
      process.exit(0);
    });
    setTimeout(() => process.exit(1), 10_000).unref();
  };

  process.on('SIGINT', () => void shutdown('SIGINT'));
  process.on('SIGTERM', () => void shutdown('SIGTERM'));
}

bootstrap().catch((err) => {
  logger.error('Failed to start Haven backend', { error: err });
  process.exit(1);
});
