/**
 * US-01 — Authentification de l'organisateur (spec, lot 1).
 *
 * Règles citées : R23 (jeton organisateur haché, 404 jamais 403), « Stack et conventions »
 * (toute route d'administration filtre par organizer_id ; ressource d'un autre organisateur → 404),
 * « Contrats d'API » (401 UNAUTHORIZED si jeton absent ou invalide ; 404 NOT_FOUND).
 *
 * Dépendances : les critères « bon jeton » et « autre organisateur » ont besoin de routes
 * d'administration réelles de la spec : GET /api/admin/players, PATCH /api/admin/players/:id,
 * POST /api/admin/players/:id/deactivate et GET /api/admin/periods/:id.
 * Le critère 401 ne demande qu'une protection de tout le préfixe /api/admin.
 */
import { spawnSync } from 'node:child_process';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { eq } from 'drizzle-orm';
import { beforeEach, describe, expect, it } from 'vitest';
import { Player } from '@gamenight/shared';
import { bearer, createTestContext, type TestContext } from '../helpers/context.js';
import { makeGame, makeOrganizer, makePeriod, makePlayer, makeSession } from '../factories/index.js';
import { createDb } from '../../src/db/client.js';
import { organizers, players } from '../../src/db/schema.js';
import { sha256 } from '../../src/lib/hash.js';
import { newId } from '../../src/lib/ids.js';
import { seedOrganizer } from '../../src/seed.js';

type Method = 'GET' | 'POST' | 'PATCH' | 'PUT' | 'DELETE';

function send(ctx: TestContext, method: Method, url: string, headers: Record<string, string> = {}) {
  const agent = ctx.http();
  const req =
    method === 'GET'
      ? agent.get(url)
      : method === 'POST'
        ? agent.post(url)
        : method === 'PATCH'
          ? agent.patch(url)
          : method === 'PUT'
            ? agent.put(url)
            : agent.delete(url);
  req.set(headers);
  return method === 'GET' || method === 'DELETE' ? req : req.send({});
}

/**
 * Toutes les routes d'administration de la section « Contrats d'API ».
 * Les :player, :game, :period, :session (et :link, sans fabrique) sont remplacés par des ressources existantes
 * de l'organisateur, pour que le 401 ne puisse pas venir d'un « introuvable ».
 */
const ADMIN_ROUTES: [Method, string][] = [
  ['GET', '/api/admin/players'],
  ['POST', '/api/admin/players'],
  ['PATCH', '/api/admin/players/:player'],
  ['POST', '/api/admin/players/:player/deactivate'],
  ['POST', '/api/admin/players/:player/activate'],
  ['POST', '/api/admin/players/:player/regenerate-token'],
  ['POST', '/api/admin/players/:player/anonymize'],
  ['GET', '/api/admin/games'],
  ['POST', '/api/admin/games'],
  ['PATCH', '/api/admin/games/:game'],
  ['GET', '/api/admin/periods'],
  ['POST', '/api/admin/periods'],
  ['GET', '/api/admin/periods/:period'],
  ['PATCH', '/api/admin/periods/:period'],
  ['GET', '/api/admin/periods/:period/messages?type=invitation'],
  ['GET', '/api/admin/sessions'],
  ['POST', '/api/admin/sessions'],
  ['GET', '/api/admin/sessions/:session'],
  ['PATCH', '/api/admin/sessions/:session'],
  ['DELETE', '/api/admin/sessions/:session'],
  ['POST', '/api/admin/sessions/:session/publish'],
  ['POST', '/api/admin/sessions/:session/unpublish'],
  ['POST', '/api/admin/sessions/:session/status'],
  ['POST', '/api/admin/sessions/:session/clear-review'],
  ['GET', '/api/admin/sessions/:session/matching'],
  ['PUT', '/api/admin/sessions/:session/invitations'],
  ['DELETE', '/api/admin/sessions/:session/invitations/:player'],
  ['POST', '/api/admin/sessions/:session/participants'],
  ['DELETE', '/api/admin/sessions/:session/participants/:player'],
  ['GET', '/api/admin/sessions/:session/comments'],
  ['POST', '/api/admin/sessions/:session/comments'],
  ['GET', '/api/admin/sessions/:session/messages?type=invitation'],
  ['GET', '/api/admin/signup-links'],
  ['POST', '/api/admin/signup-links'],
  ['POST', '/api/admin/signup-links/:link/revoke'],
];

describe('US-01 — Authentification de l\'organisateur', () => {
  let ctx: TestContext;
  beforeEach(() => {
    ctx = createTestContext();
  });

  /** Un organisateur avec un joueur, un jeu, une période et une session. */
  function seedWorld() {
    const { organizer, token } = makeOrganizer(ctx.db);
    const game = makeGame(ctx.db, organizer.id);
    const player = makePlayer(ctx.db, organizer.id);
    const period = makePeriod(ctx.db, organizer.id);
    const session = makeSession(ctx.db, organizer.id, { gameIds: [game.id], periodId: period.id });
    const fill = (url: string) =>
      url
        .replace(':player', player.id)
        .replace(':game', game.id)
        .replace(':period', period.id)
        .replace(':session', session.id)
        // Pas de fabrique de lien d'inscription : un identifiant quelconque suffit, le 401 doit précéder la recherche.
        .replace(':link', newId());
    return { organizer, token, fill };
  }

  describe('Sans jeton valide → 401 UNAUTHORIZED', () => {
    it.each(ADMIN_ROUTES)('US-01 / R23 — %s %s sans en-tête Authorization répond 401', async (method, url) => {
      const { fill } = seedWorld();
      const res = await send(ctx, method, fill(url));
      expect(res.status).toBe(401);
      expect(res.body.error.code).toBe('UNAUTHORIZED');
    });

    it.each(ADMIN_ROUTES)('US-01 / R23 — %s %s avec un jeton inconnu répond 401', async (method, url) => {
      const { fill } = seedWorld();
      const res = await send(ctx, method, fill(url), bearer('jeton-inconnu-0123456789'));
      expect(res.status).toBe(401);
      expect(res.body.error.code).toBe('UNAUTHORIZED');
    });

    it('US-01 / R23 — un 401 suit le format d\'erreur commun', async () => {
      const res = await ctx.http().get('/api/admin/players');
      expect(res.status).toBe(401);
      expect(res.body).toEqual({ error: { code: 'UNAUTHORIZED', message: expect.any(String) } });
    });

    it('US-01 / R23 — le bon jeton sans le schéma « Bearer » répond 401', async () => {
      const { token } = makeOrganizer(ctx.db);
      const res = await ctx.http().get('/api/admin/players').set('Authorization', token);
      expect(res.status).toBe(401);
      expect(res.body.error.code).toBe('UNAUTHORIZED');
    });

    it('US-01 / R23 — un en-tête « Bearer » vide répond 401', async () => {
      makeOrganizer(ctx.db);
      const res = await ctx.http().get('/api/admin/players').set('Authorization', 'Bearer ');
      expect(res.status).toBe(401);
      expect(res.body.error.code).toBe('UNAUTHORIZED');
    });

    it('US-01 / R23 — le haché stocké en base, présenté comme jeton, répond 401', async () => {
      const { organizer, token } = makeOrganizer(ctx.db);
      expect(organizer.authTokenHash).toBe(sha256(token));
      const res = await ctx.http().get('/api/admin/players').set(bearer(organizer.authTokenHash));
      expect(res.status).toBe(401);
      expect(res.body.error.code).toBe('UNAUTHORIZED');
    });
  });

  describe('Avec le bon jeton → données de cet organisateur seulement', () => {
    it('US-01 / R23 — GET /api/admin/players répond 200 avec des joueurs au format Player', async () => {
      const { organizer, token } = makeOrganizer(ctx.db);
      makePlayer(ctx.db, organizer.id);
      const res = await ctx.http().get('/api/admin/players').set(bearer(token));
      expect(res.status).toBe(200);
      expect(Player.array().safeParse(res.body).success).toBe(true);
    });

    it('US-01 / R23 — la liste des joueurs ne contient que ceux de l\'organisateur authentifié', async () => {
      const a = makeOrganizer(ctx.db, { name: 'Phil' });
      const b = makeOrganizer(ctx.db, { name: 'Autre' });
      const a1 = makePlayer(ctx.db, a.organizer.id, { name: 'Alice' });
      const a2 = makePlayer(ctx.db, a.organizer.id, { name: 'Arthur' });
      const b1 = makePlayer(ctx.db, b.organizer.id, { name: 'Bastien' });

      const resA = await ctx.http().get('/api/admin/players').set(bearer(a.token));
      expect(resA.status).toBe(200);
      expect((resA.body as Player[]).map((p) => p.id).sort()).toEqual([a1.id, a2.id].sort());

      const resB = await ctx.http().get('/api/admin/players').set(bearer(b.token));
      expect(resB.status).toBe(200);
      expect((resB.body as Player[]).map((p) => p.id)).toEqual([b1.id]);
    });

    it('US-01 / R23 — le jeton affiché par le seed donne accès à l\'administration', async () => {
      const { organizerId, token } = seedOrganizer(ctx.db, 'Phil');
      const player = makePlayer(ctx.db, organizerId);
      const res = await ctx.http().get('/api/admin/players').set(bearer(token));
      expect(res.status).toBe(200);
      expect((res.body as Player[]).map((p) => p.id)).toEqual([player.id]);
    });
  });

  describe('Ressource d\'un autre organisateur → 404 NOT_FOUND, jamais 403', () => {
    function twoOrganizers() {
      const a = makeOrganizer(ctx.db, { name: 'Phil' });
      const b = makeOrganizer(ctx.db, { name: 'Autre' });
      return { a, b };
    }

    it('US-01 / R23 — lecture : GET /api/admin/periods/:id d\'une période de l\'autre répond 404', async () => {
      const { a, b } = twoOrganizers();
      const own = makePeriod(ctx.db, a.organizer.id, { title: 'Mars 2026' });
      const theirs = makePeriod(ctx.db, b.organizer.id, { title: 'Période secrète' });

      const ok = await ctx.http().get(`/api/admin/periods/${own.id}`).set(bearer(a.token));
      expect(ok.status).toBe(200);

      const res = await ctx.http().get(`/api/admin/periods/${theirs.id}`).set(bearer(a.token));
      expect(res.status).toBe(404);
      expect(res.body.error.code).toBe('NOT_FOUND');
      expect(JSON.stringify(res.body)).not.toContain('Période secrète');
    });

    it('US-01 / R23 — modification : PATCH /api/admin/players/:id d\'un joueur de l\'autre répond 404 et ne change rien', async () => {
      const { a, b } = twoOrganizers();
      const own = makePlayer(ctx.db, a.organizer.id, { name: 'Alice' });
      const theirs = makePlayer(ctx.db, b.organizer.id, { name: 'Bastien' });

      const ok = await ctx.http().patch(`/api/admin/players/${own.id}`).set(bearer(a.token)).send({ name: 'Alicia' });
      expect(ok.status).toBe(200);

      const res = await ctx
        .http()
        .patch(`/api/admin/players/${theirs.id}`)
        .set(bearer(a.token))
        .send({ name: 'Piraté' });
      expect(res.status).toBe(404);
      expect(res.body.error.code).toBe('NOT_FOUND');
      expect(JSON.stringify(res.body)).not.toContain('Bastien');

      const row = ctx.db.select().from(players).where(eq(players.id, theirs.id)).get();
      expect(row?.name).toBe('Bastien');
    });

    it('US-01 / R23 — action : POST /api/admin/players/:id/deactivate d\'un joueur de l\'autre répond 404 et ne change rien', async () => {
      const { a, b } = twoOrganizers();
      const own = makePlayer(ctx.db, a.organizer.id);
      const theirs = makePlayer(ctx.db, b.organizer.id);

      const ok = await ctx.http().post(`/api/admin/players/${own.id}/deactivate`).set(bearer(a.token));
      expect(ok.status).toBe(200);

      const res = await ctx.http().post(`/api/admin/players/${theirs.id}/deactivate`).set(bearer(a.token));
      expect(res.status).toBe(404);
      expect(res.body.error.code).toBe('NOT_FOUND');

      const row = ctx.db.select().from(players).where(eq(players.id, theirs.id)).get();
      expect(row?.active).toBe(true);
    });
  });

  describe('Jeton stocké haché, affiché une seule fois par le seed', () => {
    it('US-01 / R23 — aucune colonne de l\'organisateur ne contient le jeton en clair', () => {
      const { organizerId, token } = seedOrganizer(ctx.db, 'Phil');
      const row = ctx.db.select().from(organizers).where(eq(organizers.id, organizerId)).get();
      expect(row).toBeDefined();
      for (const value of Object.values(row ?? {})) {
        expect(String(value)).not.toContain(token);
      }
    });

    it('US-01 / R23 — le script de seed affiche le jeton en clair exactement une fois et stocke son SHA-256', () => {
      const serverDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
      const tsx = path.resolve(serverDir, '../node_modules/.bin/tsx');
      const dir = mkdtempSync(path.join(tmpdir(), 'gamenight-seed-'));
      const databasePath = path.join(dir, 'seed.db');
      try {
        const out = spawnSync(tsx, ['scripts/seed.ts', 'Phil'], {
          cwd: serverDir,
          env: { ...process.env, DATABASE_PATH: databasePath },
          encoding: 'utf8',
        });
        expect(out.status).toBe(0);

        const db = createDb(databasePath);
        const rows = db.select().from(organizers).all();
        db.$client.close();
        expect(rows).toHaveLength(1);
        const hash = rows[0]!.authTokenHash;

        // Le jeton affiché est le mot de la sortie dont le SHA-256 est le haché stocké.
        const words = out.stdout.split(/\s+/).filter((w) => w.length > 0);
        const shown = words.filter((w) => sha256(w) === hash);
        expect(shown).toHaveLength(1);
        const token = shown[0]!;
        expect(out.stdout.split(token)).toHaveLength(2);
        expect(out.stderr).not.toContain(token);
        expect(out.stdout).not.toContain(hash);
      } finally {
        rmSync(dir, { recursive: true, force: true });
      }
    }, 30_000);
  });
});
