import type { z } from 'zod';
import { validationError } from './errors.js';

/** Valide une entrée avec un schéma de `@gamenight/shared` ; lève VALIDATION_ERROR (400) sinon. */
export function parse<S extends z.ZodType>(schema: S, data: unknown): z.output<S> {
  const result = schema.safeParse(data);
  if (!result.success) {
    throw validationError(
      'Entrée invalide',
      result.error.issues.map((i) => ({ path: i.path.join('.'), message: i.message })),
    );
  }
  return result.data;
}
