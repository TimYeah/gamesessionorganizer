import type { ErrorRequestHandler, RequestHandler } from 'express';
import { ErrorStatus, type ErrorCode } from '@gamenight/shared';

/** Erreur métier ou d'accès, convertie en `{ error: { code, message, details? } }` par errorHandler. */
export class ApiError extends Error {
  constructor(
    public readonly code: ErrorCode,
    message: string,
    public readonly details?: unknown[],
  ) {
    super(message);
    this.name = 'ApiError';
  }

  get status(): number {
    return ErrorStatus[this.code];
  }
}

export const notFound = (message = 'Ressource introuvable') => new ApiError('NOT_FOUND', message);
export const validationError = (message: string, details?: unknown[]) =>
  new ApiError('VALIDATION_ERROR', message, details);

/** Toute route inconnue sous /api répond 404 au format commun. */
export const notFoundHandler: RequestHandler = (_req, _res, next) => next(notFound('Route inconnue'));

export const errorHandler: ErrorRequestHandler = (err, _req, res, _next) => {
  if (err instanceof ApiError) {
    res.status(err.status).json({
      error: { code: err.code, message: err.message, ...(err.details ? { details: err.details } : {}) },
    });
    return;
  }
  // JSON mal formé envoyé par le client
  if (err instanceof SyntaxError && 'body' in err) {
    res.status(400).json({ error: { code: 'VALIDATION_ERROR', message: 'JSON invalide' } });
    return;
  }
  console.error(err);
  res.status(500).json({ error: { code: 'INTERNAL', message: 'Erreur interne' } });
};
