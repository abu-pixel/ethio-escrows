import express from 'express';
import helmet from 'helmet';
import { apiRouter } from './routes.ts';
import { globalApiLimiter } from './security.ts';

export function createExpressApp() {
  const app = express();

  app.set('trust proxy', 1);

  app.use(
    helmet({
      contentSecurityPolicy: false,
      crossOriginEmbedderPolicy: false,
      frameguard: false,
    })
  );

  app.use(express.json({ limit: '256kb' }));
  app.use('/api', globalApiLimiter, apiRouter);

  return app;
}
