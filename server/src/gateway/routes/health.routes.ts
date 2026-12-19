import { Router } from 'express';
import { checkDatabaseHealth } from '../../data-access/db';
import { asyncHandler } from '../../utils/asyncHandler';
import { sendSuccess } from '../../utils/response';

const router = Router();

router.get(
  '/',
  asyncHandler(async (_req, res) => {
    const dbHealthy = await checkDatabaseHealth();
    const statusCode = dbHealthy ? 200 : 503;

    res.status(statusCode).json({
      success: dbHealthy,
      message: dbHealthy ? 'Service is healthy' : 'Database connection unavailable',
      data: {
        status: dbHealthy ? 'ok' : 'degraded',
        database: dbHealthy ? 'connected' : 'disconnected',
        timestamp: new Date().toISOString()
      }
    });
  })
);

router.get('/ping', (_req, res) => {
  sendSuccess(res, 200, 'pong', { timestamp: new Date().toISOString() });
});

export default router;
