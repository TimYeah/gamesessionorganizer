# GameNight — Spécification V0.1

Dec 13, 2026 · @Phil

## Objet et périmètre

GameNight V0.1 permet à un organisateur unique de proposer des sessions de jeux, de prévenir les bons joueurs et de confirmer des soirées à partir de leurs réponses. Ce document complète *Architecture technique* et *Récap des décisions* et les remplace là où ils divergent. Il sert d'entrée à l'écriture des tests.

**Dans la V0.1**

- Authentification de l'organisateur par jeton ; structure multi-organisateur en place mais non exposée.
- Joueurs : création, modification, désactivation, anonymisation, régénération du lien personnel.
- Ludothèque : jeux avec poids et nombre de joueurs, actifs ou inactifs.
- Sessions : création unitaire ou par période, publication, matching avec aperçu, gestion des invités.
- Réponses des joueurs : oui / non / peut-être, jeux préférés, commentaire.
- Confirmation : jeux validés, participants, places ouvertes ou non, annulation, signalement « à réévaluer ».
- Commentaires sur les sessions confirmées.
- Liens d'inscription à usage unique pour de nouveaux joueurs.
- Messages pré-rédigés à copier-coller (invitation, confirmation, modification ou annulation).

**Hors V0.1**

- Envoi automatique des messages (e-mail, Discord, SMS, WhatsApp).
- Interface d'inscription des organisateurs, co-organisateurs, partage de joueurs.
- Historique et statistiques, préférences horaires, rappels automatiques, export .ics.
- Répartition des participants par jeu à l'intérieur d'une soirée.

## Stack et conventions

La stack reste celle du document d'architecture, passée en TypeScript, avec un outillage choisi pour que les tests tournent vite et que les contrats soient partagés.

| Couche | Choix | Rôle |
| --- | --- | --- |
| Langage | TypeScript (mode strict) | Partout : client, serveur, types partagés |
| Dépôt | Un seul dépôt, workspaces npm : `client/`, `server/`, `shared/` | `shared/` contient les schémas Zod et les types d'API |
| Interface | React + Vite | SPA, build statique servi par Caddy |
| Serveur | Node 20+ + Express | API REST sous `/api` |
| Validation | Zod | Valide chaque entrée ; les schémas servent de contrat d'API |
| Base de données | SQLite (better-sqlite3) + Drizzle ORM | Requêtes typées et migrations versionnées |
| Tests | Vitest + supertest | SQLite en mémoire, base neuve pour chaque test |
| Déploiement | Caddy + systemd sur le VPS | HTTPS automatique, redémarrage automatique |

Conventions :

- Identifiants : UUID v7 pour les clés primaires ; dates en ISO 8601 ; une date de session au format `YYYY-MM-DD`, sans heure ni fuseau.
- JSON de l'API en camelCase, colonnes SQL en snake\_case.
- Toute route d'administration filtre par `organizer_id` ; une ressource d'un autre organisateur répond 404.
- Sauvegarde quotidienne par l'API de backup SQLite (`sqlite3 … ".backup …"`), jamais par une copie du fichier en cours d'utilisation.

## Glossaire

| Terme | Définition |
| --- | --- |
| Organisateur | Celui qui crée les sessions et décide de tout. Un seul en V0.1. |
| Joueur | Une personne avec un profil et un lien personnel `/p/{token}`. Pas de mot de passe. |
| Poids | Catégorie d'un jeu : `chill`, `medium` ou `heavy`. |
| Ludothèque | Le catalogue de jeux de l'organisateur. |
| Jeu suivi | Un jeu de la ludothèque pour lequel un joueur veut être prévenu, quel que soit son poids. |
| Session | Une date (avec créneau optionnel) et une liste de jeux proposés. Unité de réponse et de confirmation. |
| Période | Un regroupement de sessions créées en lot avec les mêmes jeux (ex. « Mars 2026 »). Optionnelle. |
| Invité | Un joueur prévenu pour une session. La liste des invités n'est jamais montrée aux joueurs. |
| Réponse | L'intérêt d'un joueur pour une session : oui, non ou peut-être, avec jeux préférés et commentaire. |
| Participant | Un joueur retenu par l'organisateur pour une session confirmée. |
| Lien d'inscription | Un lien à usage unique qui permet à une personne sans profil de créer le sien. |
| Matching | La règle qui propose les invités d'une session à partir des préférences des joueurs. |

## Règles métier

L'organisateur décide de tout ; le système ne fait que proposer, signaler et rédiger. Chaque règle porte un numéro cité par les tests.

### Joueurs

- **R1 — Profil.** Prénom obligatoire ; moyen de contact (`sms`, `whatsapp`, `discord`, `email`) et coordonnée optionnels. Le joueur comme l'organisateur peuvent les modifier.
- **R2 — Préférences de notification.** Deux listes indépendantes : les poids cochés (zéro à trois parmi `chill`, `medium`, `heavy` ; les trois = « toujours ») et les jeux suivis. Aucune des deux n'est obligatoire.
- **R3 — Lien personnel.** Chaque joueur a un jeton de 10 caractères tirés avec `crypto.randomInt` dans l'alphabet sans ambiguïté de 54 caractères. Régénérer le jeton invalide immédiatement l'ancien.
- **R4 — Désactivation.** Un joueur inactif n'est plus proposé par le matching ni dans les listes de sélection, et son lien personnel répond « lien désactivé ». Il reste visible dans l'historique. La réactivation rend le même lien valide.
- **R5 — Anonymisation.** Remplace la suppression définitive (demande RGPD). Prénom, coordonnées, jeton et jeux suivis sont effacés ; réponses et participations restent, affichées « Joueur inconnu ». Irréversible.

### Ludothèque

- **R6 — Jeux.** Nom et poids obligatoires ; description, nombre minimum et maximum de joueurs optionnels (minimum ≤ maximum).
- **R7 — Jeu inactif.** Ne peut plus être ajouté à une session ni suivi, disparaît du catalogue montré aux joueurs, mais reste affiché dans les sessions existantes. Un jeu n'est jamais supprimé.

### Sessions et périodes

- **R8 — Session.** Titre, date et au moins un jeu proposé obligatoires ; créneau (`afternoon`, `evening`, `allday`), note libre et nombre de places indicatif optionnels. Un slug unique est dérivé du titre et de la date (suffixe `-2`, `-3`… en cas de collision) et ne change plus.
- **R9 — Période.** Titre, note, jeux proposés et une liste de dates (avec créneau optionnel) créent une période et une session par date. Chaque session se modifie ensuite indépendamment. Une session peut exister sans période. Supprimer une session d'une période ne touche pas les autres.
- **R10 — Publication.** Une session naît non publiée. Non publiée, elle est invisible des joueurs, sauf pour ses participants si elle est confirmée. Publier et dépublier sont libres.
- **R11 — Statut.** `pending` (en attente, par défaut), `confirmed` ou `cancelled`. L'organisateur passe librement de l'un à l'autre.
- **R12 — Confirmation.** Confirmer exige au moins un jeu validé, choisi parmi les jeux actifs (proposés ou non). Les participants sont une liste distincte, sans lien avec les jeux. Une session confirmée porte un indicateur « places ouvertes » (vrai ou faux, faux par défaut).
- **R13 — Places.** Le nombre de places est indicatif : aucune règle ne bloque si les participants ou les réponses le dépassent.

### Matching et invitations

- **R14 — Matching.** Un joueur actif est proposé pour une session si au moins un jeu proposé a un poids qu'il a coché, **ou** s'il suit au moins un jeu proposé. Exemple : un joueur qui a coché `chill` et suit Barrage (`heavy`) est proposé pour toute session contenant un jeu chill ou Barrage.
- **R15 — Invités.** L'aperçu du matching ne change rien ; l'organisateur valide ensuite la liste des invités en ajoutant ou retirant librement des joueurs actifs. Chaque invitation garde son origine : `matching`, `manual`, `link` ou `signup`.
- **R16 — Accès par lien de session.** Un joueur actif non invité qui ouvre le lien d'une session publiée en attente, ou confirmée avec places ouvertes, peut la voir ; sa première réponse l'ajoute aux invités (origine `link`).

### Réponses

- **R17 — Réponse.** Une par joueur et par session : `yes`, `no` ou `maybe`, des jeux préférés (sous-ensemble des jeux proposés, vide accepté) et un commentaire optionnel. Absence de réponse = « n'a pas répondu ». Le joueur peut la modifier tant qu'il voit la session.

### Confirmation et suivi

- **R18 — Participants.** L'organisateur ajoute ou retire des participants à tout moment, qu'ils aient répondu ou non : un joueur existant, ou un nouveau joueur créé avec son seul prénom (invité automatiquement, origine `manual`).
- **R19 — À réévaluer.** Un indicateur séparé du statut, jamais montré aux joueurs. Le système le lève quand : (1) sur une session confirmée sans places ouvertes, un participant passe sa réponse à `no` ou `maybe` ; (2) sur une session confirmée avec places ouvertes, un joueur dont la réponse précédente était `yes` passe à `no` ou `maybe` (s'il n'avait pas répondu ou avait répondu `maybe`, rien ne change) ; (3) un non-participant répond `yes` ou `maybe` à une session confirmée avec places ouvertes ; (4) un joueur répond `yes` ou `maybe` à une session annulée. L'organisateur le baisse explicitement, ou en changeant le statut. Un participant n'est jamais retiré automatiquement : il reste participant et peut repasser à « oui ».
- **R20 — Commentaires.** Sur une session confirmée, les participants et l'organisateur écrivent et lisent des commentaires ; personne d'autre ne les voit. On ne peut plus en écrire si la session n'est plus confirmée, mais ils restent lisibles par les participants.

### Liens d'inscription

- **R21 — Lien d'inscription.** Généré par l'organisateur, rattaché ou non à une session, à usage unique, valable 30 jours, révocable. La personne saisit prénom (obligatoire), contact et préférences ; le profil est créé, invité à la session rattachée (origine `signup`) et redirigé vers sa réponse. Utilisé, expiré ou révoqué : page d'erreur.

### Messages

- **R22 — Messages pré-rédigés.** Le système rédige un texte par joueur, avec son lien personnel et son moyen de contact, pour : l'invitation (une session, ou toutes les sessions publiées d'une période dans un seul message), la confirmation aux participants, la modification ou l'annulation aux participants. Aucun envoi, aucun suivi d'envoi.

### Sécurité

- **R23 — Jetons et accès.** Le jeton organisateur est stocké haché (SHA-256). Les routes publiques sont limitées en débit. Une session ou un joueur invisible pour l'appelant répond 404, jamais 403, pour ne rien révéler. Les pages à jeton envoient `Referrer-Policy: no-referrer`.

## Visibilité côté joueur

Un joueur ne voit une session que s'il peut encore y faire quelque chose ; il ne voit jamais la liste des invités ni l'indicateur « à réévaluer ». Dans le tableau, « visible » veut dire qu'il voit la session et peut y répondre ; « — » qu'elle répond 404.

| Situation de la session | Invité non participant | Participant | Joueur actif non invité, via le lien |
| --- | --- | --- | --- |
| Non publiée, en attente ou annulée | — | — | — |
| Non publiée, confirmée | — | Visible « Confirmée » | — |
| Publiée, en attente | Visible « En attente » | Visible « En attente » | Visible ; sa réponse l'invite (R16) |
| Publiée, confirmée, places fermées | — | Visible « Confirmée » | — |
| Publiée, confirmée, places ouvertes | Visible « Confirmée » | Visible « Confirmée » | Visible ; sa réponse l'invite (R16) |
| Publiée, annulée | Visible « Annulée » | Visible « Annulée » | — |

Ce qu'un participant voit en plus sur une session confirmée : les jeux validés, la liste des autres participants (prénoms) et les commentaires. Un invité non participant voit les jeux proposés, la note, la date et sa propre réponse, jamais les réponses des autres.

Le portail `/p/{token}` liste, pour les sessions du jour et à venir : les sessions visibles regroupées par période, puis ses sessions confirmées où il est participant. Il donne aussi accès à l'édition du profil et des préférences.

## Modèle de données

Le modèle compte 14 tables ; `organizer_id` est porté par toutes les entités racines (joueurs, jeux, périodes, sessions, liens d'inscription). Toutes les tables ont `created_at` ; celles qui changent ont aussi `updated_at`. PK = clé primaire, FK = clé étrangère.

| Table | Colonnes | Notes |
| --- | --- | --- |
| `organizers` | id PK, name, auth\_token\_hash UNIQUE | Une ligne en V0.1, créée par script de seed |
| `players` | id PK, organizer\_id FK, token UNIQUE NULL, name NULL, contact\_method NULL, contact\_info NULL, notify\_weights (JSON), active, anonymized\_at NULL | name et token NULL seulement si anonymisé (R5) |
| `games` | id PK, organizer\_id FK, name, description NULL, weight, min\_players NULL, max\_players NULL, active | weight ∈ chill, medium, heavy |
| `player_game_follows` | player\_id FK, game\_id FK | PK (player\_id, game\_id) |
| `periods` | id PK, organizer\_id FK, title, note NULL |  |
| `sessions` | id PK, organizer\_id FK, period\_id FK NULL, slug UNIQUE, title, date, time\_of\_day NULL, note NULL, capacity NULL, published, status, open\_spots, needs\_review | status ∈ pending, confirmed, cancelled |
| `session_games` | session\_id FK, game\_id FK | Jeux proposés ; PK (session\_id, game\_id) |
| `session_confirmed_games` | session\_id FK, game\_id FK | Jeux validés (R12) ; PK (session\_id, game\_id) |
| `session_invitations` | session\_id FK, player\_id FK, source | source ∈ matching, manual, link, signup ; PK (session\_id, player\_id) |
| `session_responses` | session\_id FK, player\_id FK, answer, comment NULL | answer ∈ yes, no, maybe ; PK (session\_id, player\_id) |
| `response_games` | session\_id FK, player\_id FK, game\_id FK | Jeux préférés d'une réponse ; PK sur les trois |
| `session_participants` | session\_id FK, player\_id FK | PK (session\_id, player\_id) |
| `session_comments` | id PK, session\_id FK, player\_id FK NULL, body | player\_id NULL = écrit par l'organisateur |
| `signup_links` | id PK, organizer\_id FK, token UNIQUE, session\_id FK NULL, expires\_at, used\_at NULL, used\_by\_player\_id FK NULL, revoked\_at NULL | R21 |

Par rapport au document d'architecture : `sessions` devient l'unité d'une seule date ; `session_dates`, `response_dates`, `response_date_games` et `notifications` disparaissent ; `periods`, `session_invitations`, `session_confirmed_games`, `session_participants`, `session_comments` et `signup_links` apparaissent. Aucune suppression physique de ligne, sauf retrait explicite d'un invité, d'un participant ou d'un jeu d'une session.

## Contrats d'API

L'API compte 43 routes en trois familles : administration (en-tête `Authorization: Bearer {token}`), joueur (jeton dans l'URL) et inscription. Les corps exacts sont les schémas Zod de `shared/` ; ce tableau en fixe les champs et les erreurs.

Format d'erreur commun : `{ "error": { "code": "VALIDATION_ERROR", "message": "…", "details"?: […] } }`.

| Code HTTP | `code` | Quand |
| --- | --- | --- |
| 400 | `VALIDATION_ERROR` | Entrée refusée par Zod ou par une règle métier (jeu inactif, jeu hors session…) |
| 401 | `UNAUTHORIZED` | Jeton organisateur absent ou invalide |
| 404 | `NOT_FOUND` | Ressource inexistante, d'un autre organisateur, ou invisible pour le joueur (R23) |
| 410 | `PLAYER_INACTIVE` / `LINK_EXPIRED` / `LINK_USED` / `LINK_REVOKED` | Lien personnel désactivé (R4) ; lien d'inscription inutilisable (R21) |
| 429 | `RATE_LIMITED` | Trop de requêtes sur une route publique |

### Administration — joueurs et ludothèque

| Méthode | Route | Entrée → sortie | Règles |
| --- | --- | --- | --- |
| GET | `/api/admin/players?active=` | → tableau JSON de Player, sans enveloppe (avec jeux suivis) | R4 |
| POST | `/api/admin/players` | `name`, `contactMethod?`, `contactInfo?`, `notifyWeights?`, `followedGameIds?` → 201, joueur + `token` + `url` | R1–R3 |
| PATCH | `/api/admin/players/:id` | mêmes champs, tous optionnels → joueur | R1, R2, R7 |
| POST | `/api/admin/players/:id/deactivate` et `/activate` | → joueur | R4 |
| POST | `/api/admin/players/:id/regenerate-token` | → nouveau `token` + `url` | R3 |
| POST | `/api/admin/players/:id/anonymize` | → 204 | R5 |
| GET | `/api/admin/games?active=` | → liste des jeux | R7 |
| POST | `/api/admin/games` | `name`, `weight`, `description?`, `minPlayers?`, `maxPlayers?` → 201, jeu | R6 |
| PATCH | `/api/admin/games/:id` | mêmes champs, plus `active` → jeu | R6, R7 |

### Administration — périodes et sessions

| Méthode | Route | Entrée → sortie | Règles |
| --- | --- | --- | --- |
| GET | `/api/admin/periods` | → liste, avec nombre de sessions | R9 |
| POST | `/api/admin/periods` | `title`, `note?`, `gameIds`, `dates: [{ date, timeOfDay? }]`, `capacity?` → 201, période + sessions créées | R8, R9 |
| GET | `/api/admin/periods/:id` | → période + ses sessions | R9 |
| PATCH | `/api/admin/periods/:id` | `title?`, `note?` → période (ne touche pas aux sessions) | R9 |
| GET | `/api/admin/sessions?periodId=&status=&needsReview=&from=` | → liste résumée |  |
| POST | `/api/admin/sessions` | `title`, `date`, `gameIds`, `timeOfDay?`, `note?`, `capacity?`, `periodId?` → 201, session | R8 |
| GET | `/api/admin/sessions/:id` | → détail : jeux, invités, réponses (matrice joueur × réponse × jeux), participants, commentaires |  |
| PATCH | `/api/admin/sessions/:id` | `title?`, `date?`, `timeOfDay?`, `note?`, `capacity?`, `gameIds?` → session (slug inchangé) | R8, R7 |
| DELETE | `/api/admin/sessions/:id` | → 204 ; refusé (400) si la session a des réponses ou des participants | R9 |
| POST | `/api/admin/sessions/:id/publish` et `/unpublish` | → session | R10 |
| POST | `/api/admin/sessions/:id/status` | `status`, `confirmedGameIds?`, `openSpots?` → session | R11, R12, R19 |
| POST | `/api/admin/sessions/:id/clear-review` | → session | R19 |
| GET | `/api/admin/sessions/:id/matching` | → joueurs proposés, avec la raison (poids ou jeu suivi) et `alreadyInvited` | R14 |
| PUT | `/api/admin/sessions/:id/invitations` | `playerIds`, `source` (`matching` ou `manual`) → invités ; ajoute, ne retire pas | R15 |
| DELETE | `/api/admin/sessions/:id/invitations/:playerId` | → 204 | R15 |
| POST | `/api/admin/sessions/:id/participants` | `playerId` **ou** `newPlayerName` → participants | R18 |
| DELETE | `/api/admin/sessions/:id/participants/:playerId` | → 204 | R18 |
| GET / POST | `/api/admin/sessions/:id/comments` | `body` → commentaires | R20 |
| GET | `/api/admin/sessions/:id/messages?type=` | type ∈ `invitation`, `confirmation`, `update` → `[{ playerId, name, contactMethod, contactInfo, text }]` | R22 |
| GET | `/api/admin/periods/:id/messages?type=invitation` | → un message groupé par invité | R22 |
| GET / POST | `/api/admin/signup-links` | `sessionId?` → 201, lien + `url` + `expiresAt` | R21 |
| POST | `/api/admin/signup-links/:id/revoke` | → lien | R21 |

### Joueur et inscription

| Méthode | Route | Entrée → sortie | Règles |
| --- | --- | --- | --- |
| GET | `/api/player/:token` | → profil, préférences, sessions visibles par période, sessions confirmées où il participe | R4, visibilité |
| PATCH | `/api/player/:token` | `name?`, `contactMethod?`, `contactInfo?`, `notifyWeights?`, `followedGameIds?` → profil | R1, R2, R7 |
| GET | `/api/player/:token/games` | → jeux actifs de la ludothèque | R7 |
| GET | `/api/player/:token/sessions/:slug` | → session vue par le joueur : statut affiché, jeux, sa réponse ; participants et commentaires s'il participe | Visibilité |
| PUT | `/api/player/:token/sessions/:slug/response` | `answer`, `preferredGameIds`, `comment?` → réponse | R16, R17, R19 |
| POST | `/api/player/:token/sessions/:slug/comments` | `body` → commentaire | R20 |
| GET | `/api/signup/:linkToken` | → validité + résumé de la session rattachée | R21 |
| POST | `/api/signup/:linkToken` | `name`, `contactMethod?`, `contactInfo?`, `notifyWeights?`, `followedGameIds?` → 201, `playerToken` + `redirectUrl` | R21 |

URLs de l'interface : `/p/{token}` (portail), `/p/{token}/edit` (profil), `/s/{slug}?p={token}` (réponse), `/join/{linkToken}` (inscription), `/admin` (organisateur).

## User stories et critères d'acceptation

22 stories, réparties en 7 lots à développer dans l'ordre ; chaque critère devient au moins un test. Les critères suivent la forme « Étant donné → Quand → Alors », abrégée.

Cloisonnement : chaque story qui introduit une route d'administration sur une ressource identifiée (`:id`) inclut le critère « ressource d'un autre organisateur → 404, et rien n'est modifié » (R23), testé au moment où la route arrive.

### Lot 1 — Socle

**US-01 — Authentification de l'organisateur.** En tant qu'organisateur, je veux que l'administration soit protégée par mon jeton.

- Sans en-tête, avec un jeton inconnu ou avec un en-tête mal formé (sans `Bearer`, `Bearer` vide) → toute route `/api/admin/*` répond 401, y compris une route d'administration qui n'existe pas. L'authentification passe avant la recherche de la ressource et avant la validation.
- Avec le bon jeton → `GET /api/admin/players` répond 200 et ne renvoie que les joueurs de cet organisateur.
- Le jeton n'est stocké qu'en haché, aucune colonne ne le contient en clair ; le script de seed l'affiche une seule fois.

**US-02 — Génération de jetons et de slugs.** (Unitaire.)

- Un jeton fait 10 caractères, tous dans l'alphabet de 54 caractères ; 10 000 jetons générés sont tous distincts.
- Le slug de « Soirée Brass » au 2026-03-07 est `soiree-brass-2026-03-07` ; un deuxième identique devient `…-2`.

### Lot 2 — Joueurs et ludothèque

**US-03 — Créer et modifier un joueur.**

- Création avec un prénom seul → 201, actif, `notifyWeights` vide, aucun jeu suivi, jeton et URL renvoyés.
- Prénom vide, poids inconnu ou `contactMethod` inconnu → 400.
- Suivre un jeu inactif ou inexistant → 400.
- La modification remplace les listes envoyées (poids, jeux suivis) et laisse les autres champs intacts.

**US-04 — Désactiver, réactiver, régénérer.**

- Joueur désactivé → `GET /api/player/:token` répond 410 `PLAYER_INACTIVE` ; réactivé → 200 avec le même jeton.
- Jeton régénéré → l'ancien répond 404, le nouveau 200.

**US-05 — Anonymiser un joueur.**

- Après anonymisation → son ancien jeton répond 404 ; ses jeux suivis sont supprimés.
- Sa réponse et sa participation à une session restent, avec un nom `null` affiché « Joueur inconnu ».
- Le réactiver ou le modifier → 400.

**US-06 — Gérer la ludothèque.**

- Création sans nom ou avec `minPlayers` > `maxPlayers` → 400.
- Jeu désactivé → absent de `/api/player/:token/games`, refusé (400) dans une nouvelle session, toujours affiché dans les sessions qui le contiennent déjà.

### Lot 3 — Sessions et périodes

**US-07 — Créer une session isolée.**

- Création valide → 201, non publiée, `pending`, `needsReview` faux, `openSpots` faux, slug unique.
- Sans jeu, sans date, date invalide ou jeu inactif → 400.
- Modifier le titre → le slug ne change pas.

**US-08 — Créer une période.**

- Période avec 4 dates → 4 sessions liées, mêmes jeux, même note, chacune avec son slug.
- Modifier les jeux d'une session de la période → les 3 autres sont inchangées.
- Supprimer une session sans réponse → 204 ; avec une réponse ou un participant → 400.

**US-09 — Publier.**

- Session non publiée → 404 pour un joueur invité ; publiée → visible ; dépubliée → 404 de nouveau.

### Lot 4 — Matching et invitations

**US-10 — Aperçu du matching.** Jeux : Azul (chill), Brass (heavy). Joueurs : A coche chill ; B coche heavy ; C ne coche rien et suit Barrage ; D ne coche rien et suit Azul ; E coche medium ; F coche chill mais est inactif.

- Session avec Azul → A (poids) et D (jeu suivi).
- Session avec Brass → B.
- Session avec Azul et Barrage (heavy) → A et B (poids), C et D (jeu suivi), chacun avec sa raison.
- E et F ne sont jamais proposés ; l'aperçu ne crée aucune invitation.

**US-11 — Gérer les invités.**

- Inviter une liste → invitations créées avec leur origine ; inviter un joueur déjà invité ne crée pas de doublon.
- Inviter un joueur inactif → 400 ; retirer une invitation → 204.

### Lot 5 — Côté joueur

**US-12 — Profil et préférences du joueur.**

- Le joueur modifie prénom, contact, poids et jeux suivis via son jeton ; un jeu inactif est refusé (400).

**US-13 — Portail joueur.**

- Le portail liste les sessions visibles du jour et à venir (tableau de visibilité), regroupées par période, puis les sessions confirmées où il participe.
- Une session passée, non publiée ou où il n'est pas invité n'apparaît pas.

**US-14 — Voir une session.** Un test par ligne et par colonne du tableau de visibilité.

- Le statut renvoyé est `pending`, `confirmed` ou `cancelled`, jamais l'indicateur « à réévaluer ».
- La réponse ne contient jamais la liste des invités ni les réponses des autres joueurs.
- Un participant reçoit en plus les jeux validés, les prénoms des participants et les commentaires.

**US-15 — Répondre à une session.**

- Réponse `yes` avec deux jeux proposés → enregistrée ; nouvelle réponse `maybe` sans jeu → remplace la précédente.
- Jeu préféré hors des jeux proposés ou `answer` inconnu → 400.
- Session invisible pour ce joueur → 404.
- Joueur non invité qui répond à une session publiée en attente → réponse enregistrée et invitation créée avec l'origine `link`.

### Lot 6 — Confirmation et suivi

**US-16 — Confirmer, annuler, rouvrir.**

- Confirmer sans jeu validé → 400 ; avec un jeu validé → `confirmed`.
- Les jeux validés peuvent être absents des jeux proposés, mais doivent être actifs.
- `openSpots` modifiable sur une session confirmée ; transitions libres entre les trois statuts.

**US-17 — Gérer les participants.**

- Ajouter un joueur existant qui n'a pas répondu → participant.
- Ajouter `newPlayerName: "Lucas"` → joueur créé (prénom seul), invité (`manual`) et participant.
- Retirer un participant → il ne voit plus la session si elle est confirmée et fermée.

**US-18 — Signalement « à réévaluer ».**

- Session confirmée sans places ouvertes : un participant passe à `no` ou `maybe` → `needsReview` vrai, et il reste participant.
- Session confirmée avec places ouvertes : un joueur passe de `yes` à `no` ou `maybe` → `needsReview` vrai ; de « pas de réponse » ou `maybe` à `no` → inchangé.
- `yes` ou `maybe` sur une session annulée → `needsReview` vrai ; `no` → inchangé.
- Non-participant qui répond `yes` sur une session confirmée avec places ouvertes → `needsReview` vrai.
- Réponse sur une session en attente → jamais de signalement.
- `clear-review` ou un changement de statut → `needsReview` faux. Le joueur ne voit jamais ce champ.

**US-19 — Commentaires.**

- Un participant commente une session confirmée → 201 ; un invité non participant → 404.
- Session repassée en attente ou annulée → nouveaux commentaires refusés (400), anciens toujours lisibles par les participants.
- Les commentaires de l'organisateur sont marqués comme tels.

### Lot 7 — Inscription et messages

**US-20 — Lien d'inscription.**

- Lien rattaché à une session, utilisé avec un prénom → joueur créé, invité (`signup`), `redirectUrl` vers sa réponse.
- Deuxième utilisation → 410 `LINK_USED` ; après 30 jours → 410 `LINK_EXPIRED` ; révoqué → 410 `LINK_REVOKED`.
- Lien sans session → joueur créé, `redirectUrl` vers son portail.

**US-21 — Message d'invitation.**

- Pour une session : un texte par invité, contenant titre, date, jeux, note et son URL `/s/{slug}?p={token}`.
- Pour une période : un seul texte par invité, listant toutes les sessions publiées où il est invité, avec un lien par date.
- Session non publiée → 400 ; joueurs inactifs ou anonymisés exclus.

**US-22 — Messages de confirmation et de modification.**

- `confirmation` : un texte par participant, avec date, jeux validés, prénoms des participants et son lien.
- `update` : un texte par participant, reprenant l'état actuel de la session (y compris « annulée »).
- Session sans participant → liste vide.

## Stratégie de test et pilotage par agents

Le serveur se développe en TDD, lot par lot, avec trois agents séparés et deux validations humaines par story.

Niveaux de test :

- **Unitaires** (Vitest) : jetons, slugs, règle de matching, calcul de visibilité, déclencheurs de « à réévaluer », rédaction des messages. Fonctions pures, sans base.
- **Intégration d'API** (Vitest + supertest) : chaque critère d'acceptation, sur une base SQLite en mémoire recréée et migrée avant chaque test.
- **Fabriques de données** dans `server/test/factories` (organisateur, joueur, jeu, session…) pour que les tests restent courts.
- Chaque test cite sa story et sa règle dans son nom, par exemple `US-18 / R19 — annulée + yes lève le signalement`.
- L'interface sera testée dans une seconde passe, après la spécification des écrans.

Déroulement pour chaque story :

1. **Agent Tests** : lit cette spec et les schémas de `shared/`, jamais le code d'implémentation. Écrit tous les tests de la story ; ils doivent échouer.
2. **Validation humaine des tests** : l'organisateur relit les tests (sa spec exécutable) et les fige.
3. **Agent Implémentation** : fait passer les tests. Interdiction technique de modifier `*.test.ts` (hook qui bloque l'écriture, et contrôle en CI que les tests figés n'ont pas changé).
4. **Agent Revue** : regard neuf sur le diff ; refactore si besoin, tous les tests restant verts ; signale les écarts avec la spec.
5. **Pull request** : CI verte (lint, typage strict, tests), puis relecture et fusion par l'organisateur.

Avant le lot 1 : créer le dépôt GitHub, le squelette des workspaces, la CI (GitHub Actions), le schéma Drizzle des 14 tables, les schémas Zod des contrats et le fichier `CLAUDE.md` (conventions, commandes, fichiers interdits à l'agent Implémentation).

## Décisions prises par défaut et points ouverts

Ces choix ont été faits pour compléter la spec ; chacun se change facilement avant l'écriture des tests.

| Sujet | Décision par défaut | Règle |
| --- | --- | --- |
| Expiration du lien d'inscription | 30 jours, plus usage unique et révocation | R21 |
| « À réévaluer » | Indicateur séparé du statut, pour que le joueur voie toujours le statut réel | R19 |
| Lien d'un joueur inactif | Répond « lien désactivé » ; réactiver le rend valide | R4 |
| Suppression d'un joueur | Anonymisation irréversible, jamais de suppression de ligne | R5 |
| Jeux validés à la confirmation | Tout jeu actif, même non proposé au départ | R12 |
| Portail joueur | Sessions du jour et à venir uniquement | US-13 |
| Commentaires après déconfirmation | Lisibles, plus modifiables | R20 |

Décisions confirmées :

- Seule la dernière réponse d'un joueur est conservée ; pas d'historique des changements.
- Un participant qui passe à `no` ou `maybe` n'est jamais retiré automatiquement et peut repasser à `yes`. Session confirmée fermée : elle est signalée « à réévaluer ». Session confirmée avec places ouvertes : signalée seulement si sa réponse précédente était `yes` (R19).
- Les écrans React seront spécifiés à partir des maquettes v2, dans une seconde passe.
