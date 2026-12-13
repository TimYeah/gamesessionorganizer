import { z } from 'zod';
import { ContactMethod, Weight } from './enums.js';
import { Id, IsoDateTime, QueryBoolean, ShortText } from './common.js';

/** Champs de profil communs (R1, R2). */
const profileFields = {
  name: ShortText,
  contactMethod: ContactMethod.nullable().optional(),
  contactInfo: z.string().trim().max(200).nullable().optional(),
  /** Poids cochés ; les trois = « toujours » (R2). */
  notifyWeights: z.array(Weight).max(3).optional(),
  /** Jeux suivis, actifs uniquement (R2, R7). Remplace la liste existante. */
  followedGameIds: z.array(Id).optional(),
};

/** POST /api/admin/players — prénom seul suffit (US-03). */
export const CreatePlayerBody = z.strictObject(profileFields);
export type CreatePlayerBody = z.infer<typeof CreatePlayerBody>;

/** PATCH /api/admin/players/:id et PATCH /api/player/:token — tout optionnel. */
export const UpdatePlayerBody = z.strictObject({ ...profileFields, name: ShortText.optional() });
export type UpdatePlayerBody = z.infer<typeof UpdatePlayerBody>;

/** GET /api/admin/players?active= */
export const ListPlayersQuery = z.object({ active: QueryBoolean.optional() });

/** Joueur vu par l'organisateur. name = null si anonymisé (R5) : afficher « Joueur inconnu ». */
export const Player = z.object({
  id: Id,
  name: z.string().nullable(),
  contactMethod: ContactMethod.nullable(),
  contactInfo: z.string().nullable(),
  notifyWeights: z.array(Weight),
  followedGameIds: z.array(Id),
  active: z.boolean(),
  anonymized: z.boolean(),
  createdAt: IsoDateTime,
  updatedAt: IsoDateTime,
});
export type Player = z.infer<typeof Player>;

/** Lien personnel d'un joueur (R3). */
export const PlayerLink = z.object({
  token: z.string().length(10),
  url: z.url(),
});
export type PlayerLink = z.infer<typeof PlayerLink>;

/** Réponse de POST /api/admin/players : le joueur et son lien. */
export const CreatedPlayer = Player.extend(PlayerLink.shape);
export type CreatedPlayer = z.infer<typeof CreatedPlayer>;
