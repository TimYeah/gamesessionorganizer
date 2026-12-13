---
description: Étape 1 d'une story — l'agent Tests écrit les tests, puis on s'arrête pour validation humaine.
argument-hint: US-NN
---

Story : $ARGUMENTS

1. Crée la branche `story/$ARGUMENTS` depuis `main` si elle n'existe pas.
2. Délègue au sous-agent `test-writer` : « Écris les tests de $ARGUMENTS selon docs/spec.md. »
3. Commite les tests (`test($ARGUMENTS): tests d'acceptation`).
4. **Arrête-toi.** Présente le rapport de l'agent à l'organisateur et demande-lui de relire les tests.
   Une fois validés, c'est lui qui lance `npm run tests:freeze -- <fichiers>` et commite `tests.lock.json`.
