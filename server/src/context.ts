import type { Db } from './db/client.js';

/** Dépendances injectées dans l'application ; les tests fournissent les leurs. */
export interface AppContext {
  db: Db;
  /** Horloge injectable : les tests la figent pour les expirations (R21) et le portail (US-13). */
  now: () => Date;
  /** Base des URLs envoyées aux joueurs, sans slash final. Ex. https://gamenight.example.com */
  publicUrl: string;
}
