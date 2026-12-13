import { mkdirSync } from 'node:fs';
import path from 'node:path';
import { createApp } from './app.js';
import { createDb } from './db/client.js';

const databasePath = process.env.DATABASE_PATH ?? './data/gamenight.db';
const port = Number(process.env.PORT ?? 3000);
const publicUrl = (process.env.PUBLIC_URL ?? `http://localhost:${port}`).replace(/\/$/, '');

mkdirSync(path.dirname(databasePath), { recursive: true });
const db = createDb(databasePath);
const app = createApp({ db, now: () => new Date(), publicUrl });

app.listen(port, () => {
  console.log(`GameNight API sur http://localhost:${port}`);
});
