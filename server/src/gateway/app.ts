import cookieParser from 'cookie-parser';
import express, { type Express } from 'express';
import helmet from 'helmet';
import { UPLOAD_CONFIG } from '../config/constants';
import { mountSwaggerDocs } from '../config/swagger';
import { buildCorsMiddleware } from './middleware/corsConfig';
import { globalErrorHandler, notFoundHandler } from './middleware/errorHandler';
import { generalRateLimiter } from './middleware/rateLimiters';
import { requestLogger } from './middleware/requestLogger';
import apiRouter from './router';

export function createApp(): Express {
  const app = express();

  app.disable('x-powered-by');
  app.use(
    helmet({
      crossOriginResourcePolicy: { policy: 'cross-origin' }
    })
  );
  app.use(buildCorsMiddleware());
  app.use(requestLogger);
  app.use(express.json({ limit: '1mb' }));
  app.use(express.urlencoded({ extended: true, limit: '1mb' }));
  app.use(cookieParser());

  // Serve locally uploaded files safely (nosniff enforced by Helmet)
  app.use(
    '/uploads',
    express.static(UPLOAD_CONFIG.ROOT_DIR, {
      dotfiles: 'ignore',
      index: false
    })
  );

  // Swagger/OpenAPI interactive documentation at /api/docs
  mountSwaggerDocs(app);

  // Apply general rate limiter across API routes
  app.use('/api', generalRateLimiter, apiRouter);

  app.use(notFoundHandler);
  app.use(globalErrorHandler);

  return app;
}
