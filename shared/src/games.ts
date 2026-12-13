import { z } from 'zod';
import { Weight } from './enums.js';
import { Id, LongText, QueryBoolean, ShortText } from './common.js';

const PlayerCount = z.number().int().min(1).max(100);

const gameFields = {
  name: ShortText,
  weight: Weight,
  description: LongText.nullable().optional(),
  minPlayers: PlayerCount.nullable().optional(),
  maxPlayers: PlayerCount.nullable().optional(),
};

const minLeMax = (g: { minPlayers?: number | null; maxPlayers?: number | null }) =>
  g.minPlayers == null || g.maxPlayers == null || g.minPlayers <= g.maxPlayers;

/** POST /api/admin/games (R6). */
export const CreateGameBody = z
  .strictObject(gameFields)
  .refine(minLeMax, { message: 'minPlayers doit être ≤ maxPlayers', path: ['minPlayers'] });
export type CreateGameBody = z.infer<typeof CreateGameBody>;

/** PATCH /api/admin/games/:id (R6, R7). Le contrôle min ≤ max se fait aussi après fusion avec l'existant. */
export const UpdateGameBody = z
  .strictObject({
    name: ShortText.optional(),
    weight: Weight.optional(),
    description: gameFields.description,
    minPlayers: gameFields.minPlayers,
    maxPlayers: gameFields.maxPlayers,
    active: z.boolean().optional(),
  })
  .refine(minLeMax, { message: 'minPlayers doit être ≤ maxPlayers', path: ['minPlayers'] });
export type UpdateGameBody = z.infer<typeof UpdateGameBody>;

export const ListGamesQuery = z.object({ active: QueryBoolean.optional() });

export const Game = z.object({
  id: Id,
  name: z.string(),
  weight: Weight,
  description: z.string().nullable(),
  minPlayers: z.number().int().nullable(),
  maxPlayers: z.number().int().nullable(),
  active: z.boolean(),
});
export type Game = z.infer<typeof Game>;
