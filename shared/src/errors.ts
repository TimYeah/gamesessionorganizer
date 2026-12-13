import { z } from 'zod';

/** Codes d'erreur de l'API (section « Contrats d'API »). */
export const ErrorCode = z.enum([
  'VALIDATION_ERROR', // 400
  'UNAUTHORIZED', // 401
  'NOT_FOUND', // 404
  'PLAYER_INACTIVE', // 410 (R4)
  'LINK_EXPIRED', // 410 (R21)
  'LINK_USED', // 410 (R21)
  'LINK_REVOKED', // 410 (R21)
  'RATE_LIMITED', // 429
]);
export type ErrorCode = z.infer<typeof ErrorCode>;

export const ErrorStatus: Record<ErrorCode, number> = {
  VALIDATION_ERROR: 400,
  UNAUTHORIZED: 401,
  NOT_FOUND: 404,
  PLAYER_INACTIVE: 410,
  LINK_EXPIRED: 410,
  LINK_USED: 410,
  LINK_REVOKED: 410,
  RATE_LIMITED: 429,
};

export const ErrorBody = z.object({
  error: z.object({
    code: ErrorCode,
    message: z.string(),
    details: z.array(z.unknown()).optional(),
  }),
});
export type ErrorBody = z.infer<typeof ErrorBody>;
