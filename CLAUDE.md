# GameNight — consignes pour Claude

Application self-hostée d'organisation de soirées jeux. **La source de vérité est `docs/spec.md`** (règles R1–R23, visibilité, contrats d'API, user stories US-01 à US-22). En cas de doute, la spec l'emporte sur le code ; si la spec est ambiguë, on s'arrête et on pose la question.

## Commandes
| Action | Commande |
| --- | --- |
| Installer | `npm install` |
| Tous les tests | `npm test` |
| Un fichier de test | `npm test -w server -- test/lot2/us03-creer-joueur.test.ts` |
| Typage | `npm run typecheck` |
| Lint | `npm run lint` |
| Tests figés intacts ? | `npm run tests:check` |
| Nouvelle migration après modif du schéma | `npm run db:generate -w server` |
| Serveur de dev | `npm run dev:server` (API sur :3000) |
| Créer l'organisateur | `npm run seed -w server -- "Phil"` |

## Structure
```
shared/src/        Schémas Zod = contrats d'API (entrées et sorties). Importés par le serveur et le client.
server/src/
  app.ts           createApp(ctx) : monte les routeurs ; aucun effet de bord
  context.ts       AppContext { db, now, publicUrl } — horloge et URL injectées
  db/schema.ts     14 tables Drizzle ; toute modif → nouvelle migration dans server/drizzle/
  http/            errors.ts (ApiError, format d'erreur), validate.ts (parse), middlewares
  domain/          Fonctions pures (pas de base, pas d'Express) — testables en unitaire
  services/        Accès base par entité (players, games, sessions…)
  routes/          Routeurs Express : admin/*.ts, player.ts, signup.ts
server/test/
  helpers/         createTestContext() : base SQLite en mémoire + app neuve ; bearer()
  factories/       makeOrganizer, makePlayer, makeGame, makeSession, invite, respond, addParticipant…
  lot<N>/          us<NN>-<sujet>.test.ts — un fichier par story
client/            React + Vite (interface spécifiée plus tard)
```

## Où vit le code (contrat entre agent Tests et agent Implémentation)
Fonctions pures testées en unitaire, avec ces emplacements et signatures :
- `server/src/domain/tokens.ts` : `TOKEN_ALPHABET` (54 caractères), `generateToken(length = 10): string` (R3, US-02).
- `server/src/domain/slug.ts` : `slugify(title: string, date: string): string`, `uniqueSlug(base: string, exists: (slug: string) => boolean): string` (R8, US-02).

Tout le reste se teste par l'API HTTP (supertest). Si un nouveau besoin de fonction pure apparaît, on l'ajoute ici d'abord.

## Conventions
- TypeScript strict, ESM. Imports relatifs avec extension `.js`.
- JSON de l'API en camelCase, colonnes SQL en snake_case (Drizzle fait la correspondance).
- Chaque entrée est validée par le schéma Zod de `@gamenight/shared` via `parse()`.
- Erreurs : `throw new ApiError(code, message)` ; jamais de `res.status(...)` à la main pour une erreur.
- Ressource d'un autre organisateur ou invisible pour un joueur → 404 `NOT_FOUND`, jamais 403 (R23).
- Dates de session `YYYY-MM-DD` ; horodatages ISO 8601 UTC ; « aujourd'hui » = `ctx.now()`, jamais `new Date()` dans le code métier.
- Identifiants : `newId()` (UUID v7) de `server/src/lib/ids.ts`.
- Aucune suppression physique de joueur ou de jeu (R4, R5, R7).
- Écritures multiples liées → une transaction (`db.transaction`).
- Nom de test : `US-NN / Rxx — <comportement>`.

## Déroulement d'une story (TDD à trois agents)
1. `/story-tests US-NN` — l'agent `test-writer` écrit les tests (rouges). **Arrêt.**
2. L'organisateur relit les tests, puis les fige : `npm run tests:freeze -- <fichiers>` et commite `tests.lock.json`.
3. `/story-implement US-NN` — l'agent `implementer` fait passer les tests, puis l'agent `reviewer` relit et refactore.
4. Pull request : CI verte (typage, lint, tests, tests figés intacts), relecture et fusion par l'organisateur.

Les fichiers listés dans `tests.lock.json`, le verrou, ce mécanisme et la CI sont protégés : un hook bloque leur modification par un agent et la CI vérifie leur empreinte. Pour corriger un test figé, c'est l'organisateur qui le modifie et le refige.

## Git
- Une branche par story : `story/US-NN`. Commits : `test(US-NN): …`, `feat(US-NN): …`, `refactor(US-NN): …`.
- Ne jamais pousser sur `main` directement ; ne jamais fusionner sans l'organisateur.
