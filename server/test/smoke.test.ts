import { beforeEach, describe, expect, it } from 'vitest';
import { createTestContext, type TestContext } from './helpers/context.js';
import { makeGame, makeOrganizer, makePlayer, makeSession } from './factories/index.js';
import { seedOrganizer } from '../src/seed.js';
import { sha256 } from '../src/lib/hash.js';
import { organizers } from '../src/db/schema.js';
import { eq } from 'drizzle-orm';

// Socle (lot 0) : vérifie l'outillage, pas les règles métier.
describe('Socle', () => {
  let ctx: TestContext;
  beforeEach(() => {
    ctx = createTestContext();
  });

  it('GET /api/health répond ok', async () => {
    const res = await ctx.http().get('/api/health');
    expect(res.status).toBe(200);
    expect(res.body).toEqual({ status: 'ok' });
    expect(res.headers['referrer-policy']).toBe('no-referrer');
  });

  it('une route inconnue répond 404 au format commun', async () => {
    const res = await ctx.http().get('/api/nope');
    expect(res.status).toBe(404);
    expect(res.body).toEqual({ error: { code: 'NOT_FOUND', message: expect.any(String) } });
  });

  it('les migrations créent les 14 tables', () => {
    const tables = ctx.db.$client
      .prepare("SELECT name FROM sqlite_master WHERE type='table' AND name NOT LIKE 'sqlite_%' AND name NOT LIKE '__drizzle%'")
      .all() as { name: string }[];
    expect(tables.map((t) => t.name).sort()).toEqual(
      [
        'games',
        'organizers',
        'periods',
        'player_game_follows',
        'players',
        'response_games',
        'session_comments',
        'session_confirmed_games',
        'session_games',
        'session_invitations',
        'session_participants',
        'session_responses',
        'sessions',
        'signup_links',
      ].sort(),
    );
  });

  it('les fabriques insèrent des données cohérentes et les clés étrangères sont actives', () => {
    const { organizer } = makeOrganizer(ctx.db);
    const game = makeGame(ctx.db, organizer.id, { weight: 'heavy' });
    const player = makePlayer(ctx.db, organizer.id, { followedGameIds: [game.id] });
    const session = makeSession(ctx.db, organizer.id, { gameIds: [game.id] });
    expect(player.active).toBe(true);
    expect(session.status).toBe('pending');
    expect(session.published).toBe(false);
    expect(() => makePlayer(ctx.db, 'organisateur-inexistant')).toThrow();
  });

  it("le seed stocke le jeton haché, jamais en clair", () => {
    const { organizerId, token } = seedOrganizer(ctx.db, 'Phil');
    const row = ctx.db.select().from(organizers).where(eq(organizers.id, organizerId)).get();
    expect(row?.authTokenHash).toBe(sha256(token));
    expect(row?.authTokenHash).not.toContain(token);
  });
});
