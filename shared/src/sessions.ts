import { z } from 'zod';
import { Answer, ContactMethod, InvitationSource, SessionStatus, TimeOfDay, Weight } from './enums.js';
import { GameRef, Id, IsoDate, IsoDateTime, LongText, QueryBoolean, ShortText } from './common.js';

const Capacity = z.number().int().min(1).max(100);

/** POST /api/admin/sessions (R8). */
export const CreateSessionBody = z.strictObject({
  title: ShortText,
  date: IsoDate,
  gameIds: z.array(Id).min(1),
  timeOfDay: TimeOfDay.nullable().optional(),
  note: LongText.nullable().optional(),
  capacity: Capacity.nullable().optional(),
  periodId: Id.optional(),
});
export type CreateSessionBody = z.infer<typeof CreateSessionBody>;

/** PATCH /api/admin/sessions/:id — le slug ne change jamais (R8). */
export const UpdateSessionBody = z.strictObject({
  title: ShortText.optional(),
  date: IsoDate.optional(),
  gameIds: z.array(Id).min(1).optional(),
  timeOfDay: TimeOfDay.nullable().optional(),
  note: LongText.nullable().optional(),
  capacity: Capacity.nullable().optional(),
});
export type UpdateSessionBody = z.infer<typeof UpdateSessionBody>;

/** GET /api/admin/sessions */
export const ListSessionsQuery = z.object({
  periodId: Id.optional(),
  status: SessionStatus.optional(),
  needsReview: QueryBoolean.optional(),
  from: IsoDate.optional(),
});

/** POST /api/admin/sessions/:id/status (R11, R12). Confirmer exige au moins un jeu validé actif. */
export const SetStatusBody = z.strictObject({
  status: SessionStatus,
  confirmedGameIds: z.array(Id).optional(),
  openSpots: z.boolean().optional(),
});
export type SetStatusBody = z.infer<typeof SetStatusBody>;

/** PUT /api/admin/sessions/:id/invitations (R15) — ajoute, ne retire pas. */
export const AddInvitationsBody = z.strictObject({
  playerIds: z.array(Id).min(1),
  source: z.enum(['matching', 'manual']),
});
export type AddInvitationsBody = z.infer<typeof AddInvitationsBody>;

/** POST /api/admin/sessions/:id/participants (R18) — un joueur existant OU un nouveau par son prénom. */
export const AddParticipantBody = z.union([
  z.strictObject({ playerId: Id }),
  z.strictObject({ newPlayerName: ShortText }),
]);
export type AddParticipantBody = z.infer<typeof AddParticipantBody>;

/** POST …/comments (R20). */
export const CommentBody = z.strictObject({ body: z.string().trim().min(1).max(2000) });
export type CommentBody = z.infer<typeof CommentBody>;

export const Comment = z.object({
  id: Id,
  authorType: z.enum(['organizer', 'player']),
  playerId: Id.nullable(),
  /** null pour l'organisateur ou un joueur anonymisé. */
  authorName: z.string().nullable(),
  body: z.string(),
  createdAt: IsoDateTime,
});
export type Comment = z.infer<typeof Comment>;

/** Session vue par l'organisateur, en liste. */
export const SessionSummary = z.object({
  id: Id,
  periodId: Id.nullable(),
  slug: z.string(),
  title: z.string(),
  date: IsoDate,
  timeOfDay: TimeOfDay.nullable(),
  note: z.string().nullable(),
  capacity: z.number().int().nullable(),
  published: z.boolean(),
  status: SessionStatus,
  openSpots: z.boolean(),
  needsReview: z.boolean(),
  games: z.array(GameRef),
  confirmedGames: z.array(GameRef),
});
export type SessionSummary = z.infer<typeof SessionSummary>;

/** GET /api/admin/sessions/:id — détail complet. */
export const SessionDetail = SessionSummary.extend({
  invitations: z.array(
    z.object({ playerId: Id, name: z.string().nullable(), source: InvitationSource, createdAt: IsoDateTime }),
  ),
  responses: z.array(
    z.object({
      playerId: Id,
      name: z.string().nullable(),
      answer: Answer,
      preferredGameIds: z.array(Id),
      comment: z.string().nullable(),
      updatedAt: IsoDateTime,
    }),
  ),
  participants: z.array(z.object({ playerId: Id, name: z.string().nullable() })),
  comments: z.array(Comment),
});
export type SessionDetail = z.infer<typeof SessionDetail>;

/** GET /api/admin/sessions/:id/matching (R14). */
export const MatchingCandidate = z.object({
  playerId: Id,
  name: z.string(),
  reasons: z.array(
    z.discriminatedUnion('kind', [
      z.object({ kind: z.literal('weight'), weight: Weight }),
      z.object({ kind: z.literal('followedGame'), gameId: Id }),
    ]),
  ),
  alreadyInvited: z.boolean(),
});
export type MatchingCandidate = z.infer<typeof MatchingCandidate>;

/** GET …/messages?type= (R22). Aucun envoi : texte à copier-coller. */
export const MessagesQuery = z.object({ type: z.enum(['invitation', 'confirmation', 'update']) });

export const GeneratedMessage = z.object({
  playerId: Id,
  name: z.string(),
  contactMethod: ContactMethod.nullable(),
  contactInfo: z.string().nullable(),
  text: z.string(),
});
export type GeneratedMessage = z.infer<typeof GeneratedMessage>;
