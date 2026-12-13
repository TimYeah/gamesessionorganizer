/**
 * Fabriques de données : insèrent directement en base, sans passer par l'API.
 * À utiliser pour préparer l'état « Étant donné » d'un test.
 */
import { randomBytes } from 'node:crypto';
import type { Weight } from '@gamenight/shared';
import type { Db } from '../../src/db/client.js';
import {
  games,
  organizers,
  periods,
  playerGameFollows,
  players,
  responseGames,
  sessionConfirmedGames,
  sessionGames,
  sessionInvitations,
  sessionParticipants,
  sessionResponses,
  sessions,
} from '../../src/db/schema.js';
import { sha256 } from '../../src/lib/hash.js';
import { newId } from '../../src/lib/ids.js';

type Row<T extends { $inferSelect: unknown }> = T['$inferSelect'];
type Insert<T extends { $inferInsert: unknown }> = Partial<T['$inferInsert']>;

let counter = 0;
const seq = () => ++counter;
/** Jeton de test (pas l'alphabet de production : seul US-02 le teste). */
const testToken = () => randomBytes(5).toString('hex');

export function makeOrganizer(db: Db, over: Insert<typeof organizers> = {}) {
  const token = `org-token-${seq()}-${randomBytes(4).toString('hex')}`;
  const row = db
    .insert(organizers)
    .values({ id: newId(), name: 'Phil', authTokenHash: sha256(token), ...over })
    .returning()
    .get();
  return { organizer: row as Row<typeof organizers>, token };
}

export function makeGame(db: Db, organizerId: string, over: Insert<typeof games> = {}) {
  return db
    .insert(games)
    .values({ id: newId(), organizerId, name: `Jeu ${seq()}`, weight: 'medium', ...over })
    .returning()
    .get() as Row<typeof games>;
}

export function makePlayer(
  db: Db,
  organizerId: string,
  over: Insert<typeof players> & { followedGameIds?: string[] } = {},
) {
  const { followedGameIds = [], ...rest } = over;
  const row = db
    .insert(players)
    .values({ id: newId(), organizerId, name: `Joueur ${seq()}`, token: testToken(), notifyWeights: [] as Weight[], ...rest })
    .returning()
    .get() as Row<typeof players>;
  for (const gameId of followedGameIds) {
    db.insert(playerGameFollows).values({ playerId: row.id, gameId }).run();
  }
  return row;
}

export function makePeriod(db: Db, organizerId: string, over: Insert<typeof periods> = {}) {
  return db
    .insert(periods)
    .values({ id: newId(), organizerId, title: `Période ${seq()}`, ...over })
    .returning()
    .get() as Row<typeof periods>;
}

export function makeSession(
  db: Db,
  organizerId: string,
  over: Insert<typeof sessions> & { gameIds?: string[]; confirmedGameIds?: string[] } = {},
) {
  const { gameIds = [], confirmedGameIds = [], ...rest } = over;
  const n = seq();
  const row = db
    .insert(sessions)
    .values({ id: newId(), organizerId, slug: `session-${n}`, title: `Session ${n}`, date: '2026-03-07', ...rest })
    .returning()
    .get() as Row<typeof sessions>;
  for (const gameId of gameIds) db.insert(sessionGames).values({ sessionId: row.id, gameId }).run();
  for (const gameId of confirmedGameIds) db.insert(sessionConfirmedGames).values({ sessionId: row.id, gameId }).run();
  return row;
}

export function invite(db: Db, sessionId: string, playerId: string, source: 'matching' | 'manual' | 'link' | 'signup' = 'manual') {
  db.insert(sessionInvitations).values({ sessionId, playerId, source }).run();
}

export function respond(
  db: Db,
  sessionId: string,
  playerId: string,
  answer: 'yes' | 'no' | 'maybe',
  opts: { preferredGameIds?: string[]; comment?: string } = {},
) {
  db.insert(sessionResponses).values({ sessionId, playerId, answer, comment: opts.comment ?? null }).run();
  for (const gameId of opts.preferredGameIds ?? []) {
    db.insert(responseGames).values({ sessionId, playerId, gameId }).run();
  }
}

export function addParticipant(db: Db, sessionId: string, playerId: string) {
  db.insert(sessionParticipants).values({ sessionId, playerId }).run();
}
