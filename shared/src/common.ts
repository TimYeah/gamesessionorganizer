import { z } from 'zod';

export const Id = z.uuid();
export type Id = z.infer<typeof Id>;

/** Date de session : YYYY-MM-DD, sans heure ni fuseau. */
export const IsoDate = z.iso.date();

/** Horodatage ISO 8601 complet. */
export const IsoDateTime = z.iso.datetime();

/** Texte court obligatoire (prénom, titre, nom de jeu). */
export const ShortText = z.string().trim().min(1).max(100);

/** Texte libre optionnel (note, description, commentaire). */
export const LongText = z.string().trim().max(2000);

/** Booléen passé en query string : "true" | "false". */
export const QueryBoolean = z.enum(['true', 'false']).transform((v) => v === 'true');

/** Référence à un jeu, telle qu'affichée dans une session. */
export const GameRef = z.object({
  id: Id,
  name: z.string(),
  weight: z.enum(['chill', 'medium', 'heavy']),
  active: z.boolean(),
});
export type GameRef = z.infer<typeof GameRef>;
