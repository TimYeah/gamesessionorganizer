---
description: Étapes 3 à 5 d'une story — implémentation, revue, puis vérification complète, une fois les tests figés.
argument-hint: US-NN
---

Story : $ARGUMENTS

1. Vérifie que les tests de $ARGUMENTS sont figés : `npm run tests:check` doit passer et `node scripts/frozen-tests.mjs list` doit les lister. Sinon, arrête-toi et demande à l'organisateur de les figer.
2. Délègue au sous-agent `implementer` : « Fais passer les tests de $ARGUMENTS. »
3. Commite (`feat($ARGUMENTS): …`).
4. Délègue au sous-agent `reviewer` : « Relis l'implémentation de $ARGUMENTS. »
5. Commite les refactorings éventuels (`refactor($ARGUMENTS): …`).
6. Lance `npm test`, `npm run typecheck`, `npm run lint`, `npm run tests:check`. Tout doit être vert.
7. Présente à l'organisateur les deux rapports (implémentation et revue) et propose d'ouvrir la pull request.
