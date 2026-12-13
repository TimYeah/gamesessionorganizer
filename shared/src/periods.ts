import { z } from 'zod';
import { TimeOfDay } from './enums.js';
import { Id, IsoDate, LongText, ShortText } from './common.js';
import { SessionSummary } from './sessions.js';

/** POST /api/admin/periods (R9) : une session par date, mêmes jeux et même note. */
export const CreatePeriodBody = z.strictObject({
  title: ShortText,
  note: LongText.nullable().optional(),
  gameIds: z.array(Id).min(1),
  dates: z.array(z.strictObject({ date: IsoDate, timeOfDay: TimeOfDay.nullable().optional() })).min(1).max(31),
  capacity: z.number().int().min(1).max(100).nullable().optional(),
});
export type CreatePeriodBody = z.infer<typeof CreatePeriodBody>;

/** PATCH /api/admin/periods/:id — ne touche pas aux sessions (R9). */
export const UpdatePeriodBody = z.strictObject({
  title: ShortText.optional(),
  note: LongText.nullable().optional(),
});
export type UpdatePeriodBody = z.infer<typeof UpdatePeriodBody>;

export const Period = z.object({
  id: Id,
  title: z.string(),
  note: z.string().nullable(),
  sessionCount: z.number().int(),
});
export type Period = z.infer<typeof Period>;

export const PeriodDetail = Period.extend({ sessions: z.array(SessionSummary) });
export type PeriodDetail = z.infer<typeof PeriodDetail>;

export const CreatedPeriod = z.object({ period: Period, sessions: z.array(SessionSummary) });
export type CreatedPeriod = z.infer<typeof CreatedPeriod>;
