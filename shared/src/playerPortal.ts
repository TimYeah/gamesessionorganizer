import { z } from 'zod';
import { Answer, ContactMethod, SessionStatus, TimeOfDay, Weight } from './enums.js';
import { GameRef, Id, IsoDate, IsoDateTime } from './common.js';
import { Comment } from './sessions.js';

/** Profil tel que le joueur le voit (R1, R2). */
export const PlayerProfile = z.object({
  name: z.string(),
  contactMethod: ContactMethod.nullable(),
  contactInfo: z.string().nullable(),
  notifyWeights: z.array(Weight),
  followedGameIds: z.array(Id),
});
export type PlayerProfile = z.infer<typeof PlayerProfile>;

/** PUT /api/player/:token/sessions/:slug/response (R17). */
export const ResponseBody = z.strictObject({
  answer: Answer,
  /** Sous-ensemble des jeux proposés ; vide accepté. */
  preferredGameIds: z.array(Id).default([]),
  comment: z.string().trim().max(1000).nullable().optional(),
});
export type ResponseBody = z.infer<typeof ResponseBody>;

export const MyResponse = z.object({
  answer: Answer,
  preferredGameIds: z.array(Id),
  comment: z.string().nullable(),
  updatedAt: IsoDateTime,
});
export type MyResponse = z.infer<typeof MyResponse>;

/**
 * Session vue par un joueur (section « Visibilité côté joueur »).
 * Jamais : la liste des invités, les réponses des autres, l'indicateur needsReview.
 * Champs réservés aux participants d'une session confirmée : confirmedGames, participants, comments.
 */
export const PlayerSessionView = z.object({
  slug: z.string(),
  periodId: Id.nullable(),
  title: z.string(),
  date: IsoDate,
  timeOfDay: TimeOfDay.nullable(),
  note: z.string().nullable(),
  status: SessionStatus,
  games: z.array(GameRef),
  isParticipant: z.boolean(),
  myResponse: MyResponse.nullable(),
  confirmedGames: z.array(GameRef).optional(),
  participants: z.array(z.object({ name: z.string().nullable() })).optional(),
  comments: z.array(Comment).optional(),
});
export type PlayerSessionView = z.infer<typeof PlayerSessionView>;

/** GET /api/player/:token — portail (US-13). Sessions du jour et à venir uniquement. */
export const PlayerPortal = z.object({
  profile: PlayerProfile,
  periods: z.array(
    z.object({
      periodId: Id.nullable(),
      title: z.string().nullable(),
      sessions: z.array(PlayerSessionView),
    }),
  ),
  participations: z.array(PlayerSessionView),
});
export type PlayerPortal = z.infer<typeof PlayerPortal>;
