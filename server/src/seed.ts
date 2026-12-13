import { randomBytes } from 'node:crypto';
import type { Db } from './db/client.js';
import { organizers } from './db/schema.js';
import { sha256 } from './lib/hash.js';
import { newId } from './lib/ids.js';

/**
 * Crée un organisateur et renvoie son jeton en clair, qui n'est plus jamais récupérable (R23).
 */
export function seedOrganizer(db: Db, name: string): { organizerId: string; token: string } {
  const token = randomBytes(24).toString('base64url');
  const organizerId = newId();
  db.insert(organizers).values({ id: organizerId, name, authTokenHash: sha256(token) }).run();
  return { organizerId, token };
}
