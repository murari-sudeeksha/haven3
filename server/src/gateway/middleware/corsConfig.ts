import cors, { type CorsOptions } from 'cors';
import { getEnv } from '../../config/env';

export function buildCorsMiddleware() {
  const env = getEnv();
  const allowedOrigins = env.CLIENT_URL.split(',').map((o) => o.trim()).filter(Boolean);

  const options: CorsOptions = {
    origin(origin, callback) {
      // Allow server-to-server / curl / Supertest requests without an Origin header.
      if (!origin || allowedOrigins.includes(origin)) {
        callback(null, true);
        return;
      }
      callback(new Error('Origin not allowed by CORS policy'));
    },
    credentials: true,
    methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
    allowedHeaders: ['Content-Type', 'Authorization', 'X-Request-Id']
  };

  return cors(options);
}
