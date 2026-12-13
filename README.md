# GameNight

Application web self-hostée pour organiser des soirées jeux de société : proposer des sessions, prévenir les bons joueurs selon leurs préférences, recueillir leurs réponses et confirmer les soirées.

- Spécification : [`docs/spec.md`](docs/spec.md)
- Consignes de développement et déroulement TDD à trois agents : [`CLAUDE.md`](CLAUDE.md)

## Démarrer

```bash
npm install
npm test                          # tests du serveur (SQLite en mémoire)
npm run seed -w server -- "Phil"  # crée l'organisateur et affiche son jeton une fois
npm run dev:server                # API sur http://localhost:3000
npm run dev:client                # interface sur http://localhost:5173
```

Node 22.13 ou plus requis (`nvm install` lit `.nvmrc`). Stack : TypeScript, Express, SQLite (better-sqlite3 + Drizzle), Zod, React + Vite, Vitest.

## État

Lot 0 (socle) en place : structure, schéma de base (14 tables), contrats d'API, outillage de test, CI, configuration des agents. Les fonctionnalités arrivent story par story (US-01 à US-22).
