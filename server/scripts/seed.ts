/**
 * Crée l'organisateur de la V0.1 et affiche son jeton une seule fois.
 * Usage : npm run seed -w server -- "Phil"
 */
import { mkdirSync } from 'node:fs';
import path from 'node:path';
import { createDb } from '../src/db/client.js';
import { seedOrganizer } from '../src/seed.js';

const name = process.argv[2] ?? 'Organisateur';
const databasePath = process.env.DATABASE_PATH ?? './data/gamenight.db';
mkdirSync(path.dirname(databasePath), { recursive: true });

const db = createDb(databasePath);
const { organizerId, token } = seedOrganizer(db, name);
console.log(`Organisateur « ${name} » créé (${organizerId}).`);
console.log(`Jeton d'administration (à conserver, il ne sera plus affiché) :\n${token}`);
