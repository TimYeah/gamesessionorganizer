import express, { type Express } from 'express';
import type { AppContext } from './context.js';
import { errorHandler, notFoundHandler } from './http/errors.js';

/**
 * Construit l'application Express. Aucun effet de bord : pas d'écoute réseau, pas d'accès disque.
 * Chaque test crée la sienne avec une base en mémoire (voir test/helpers/context.ts).
 */
export function createApp(ctx: AppContext): Express {
  const app = express();
  app.disable('x-powered-by');
  app.use(express.json({ limit: '100kb' }));
  // Les pages à jeton ne doivent pas fuiter leur URL (R23).
  app.use((_req, res, next) => {
    res.setHeader('Referrer-Policy', 'no-referrer');
    next();
  });

  app.get('/api/health', (_req, res) => {
    res.json({ status: 'ok' });
  });

  // Les routeurs des lots 1 à 7 sont montés ici, par exemple :
  // app.use('/api/admin', adminAuth(ctx), adminRouter(ctx));
  void ctx;

  app.use('/api', notFoundHandler);
  app.use(errorHandler);
  return app;
}
