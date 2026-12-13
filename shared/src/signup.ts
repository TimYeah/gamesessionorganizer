import { z } from 'zod';
import { Id, IsoDate, IsoDateTime } from './common.js';
import { CreatePlayerBody } from './players.js';

/** POST /api/admin/signup-links (R21). */
export const CreateSignupLinkBody = z.strictObject({ sessionId: Id.optional() });
export type CreateSignupLinkBody = z.infer<typeof CreateSignupLinkBody>;

export const SignupLink = z.object({
  id: Id,
  sessionId: Id.nullable(),
  url: z.url(),
  expiresAt: IsoDateTime,
  usedAt: IsoDateTime.nullable(),
  usedByPlayerId: Id.nullable(),
  revokedAt: IsoDateTime.nullable(),
  createdAt: IsoDateTime,
});
export type SignupLink = z.infer<typeof SignupLink>;

/** GET /api/signup/:linkToken — lien valide (sinon 410). */
export const SignupInfo = z.object({
  session: z.object({ slug: z.string(), title: z.string(), date: IsoDate }).nullable(),
});
export type SignupInfo = z.infer<typeof SignupInfo>;

/** POST /api/signup/:linkToken — mêmes champs que la création par l'organisateur. */
export const SignupBody = CreatePlayerBody;
export type SignupBody = z.infer<typeof SignupBody>;

export const SignupResult = z.object({
  playerToken: z.string().length(10),
  redirectUrl: z.url(),
});
export type SignupResult = z.infer<typeof SignupResult>;
