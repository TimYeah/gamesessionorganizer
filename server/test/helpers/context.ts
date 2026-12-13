import request from 'supertest';
import type { Express } from 'express';
import { createApp } from '../../src/app.js';
import { createDb, type Db } from '../../src/db/client.js';
import type { AppContext } from '../../src/context.js';

export const TEST_PUBLIC_URL = 'https://gamenight.test';

export interface TestContext {
  db: Db;
  app: Express;
  /** Horloge figée, modifiable : ctx.setNow('2026-03-01T10:00:00Z'). */
  setNow: (iso: string) => void;
  /** Requête supertest sur l'application. */
  http: () => ReturnType<typeof request>;
}

/** Base SQLite en mémoire, migrée, et application neuve. Appeler dans beforeEach. */
export function createTestContext(initialNow = '2026-03-01T10:00:00.000Z'): TestContext {
  const db = createDb(':memory:');
  let now = new Date(initialNow);
  const ctx: AppContext = { db, now: () => new Date(now), publicUrl: TEST_PUBLIC_URL };
  const app = createApp(ctx);
  return {
    db,
    app,
    setNow: (iso) => {
      now = new Date(iso);
    },
    http: () => request(app),
  };
}

/** En-tête d'authentification organisateur. */
export const bearer = (token: string) => ({ Authorization: `Bearer ${token}` });
