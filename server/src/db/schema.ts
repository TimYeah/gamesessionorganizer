/**
 * Schéma de la base GameNight V0.1 — 14 tables (spec, section « Modèle de données »).
 * Toute modification passe par `npm run db:generate -w server` pour produire une migration.
 */
import { sql } from 'drizzle-orm';
import { index, integer, primaryKey, sqliteTable, text } from 'drizzle-orm/sqlite-core';
import type { Weight } from '@gamenight/shared';

const id = () => text('id').primaryKey();
const createdAt = () => text('created_at').notNull().default(sql`(strftime('%Y-%m-%dT%H:%M:%fZ','now'))`);
const updatedAt = () => text('updated_at').notNull().default(sql`(strftime('%Y-%m-%dT%H:%M:%fZ','now'))`);

export const organizers = sqliteTable('organizers', {
  id: id(),
  name: text('name').notNull(),
  /** SHA-256 hexadécimal du jeton (R23). Le jeton en clair n'est jamais stocké. */
  authTokenHash: text('auth_token_hash').notNull().unique(),
  createdAt: createdAt(),
});

export const players = sqliteTable(
  'players',
  {
    id: id(),
    organizerId: text('organizer_id').notNull().references(() => organizers.id),
    /** NULL seulement après anonymisation (R5). */
    token: text('token').unique(),
    /** NULL seulement après anonymisation (R5). */
    name: text('name'),
    contactMethod: text('contact_method', { enum: ['sms', 'whatsapp', 'discord', 'email'] }),
    contactInfo: text('contact_info'),
    notifyWeights: text('notify_weights', { mode: 'json' }).$type<Weight[]>().notNull().default(sql`'[]'`),
    active: integer('active', { mode: 'boolean' }).notNull().default(true),
    anonymizedAt: text('anonymized_at'),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [index('players_organizer_idx').on(t.organizerId)],
);

export const games = sqliteTable(
  'games',
  {
    id: id(),
    organizerId: text('organizer_id').notNull().references(() => organizers.id),
    name: text('name').notNull(),
    description: text('description'),
    weight: text('weight', { enum: ['chill', 'medium', 'heavy'] }).notNull(),
    minPlayers: integer('min_players'),
    maxPlayers: integer('max_players'),
    active: integer('active', { mode: 'boolean' }).notNull().default(true),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [index('games_organizer_idx').on(t.organizerId)],
);

export const playerGameFollows = sqliteTable(
  'player_game_follows',
  {
    playerId: text('player_id').notNull().references(() => players.id),
    gameId: text('game_id').notNull().references(() => games.id),
    createdAt: createdAt(),
  },
  (t) => [primaryKey({ columns: [t.playerId, t.gameId] })],
);

export const periods = sqliteTable(
  'periods',
  {
    id: id(),
    organizerId: text('organizer_id').notNull().references(() => organizers.id),
    title: text('title').notNull(),
    note: text('note'),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [index('periods_organizer_idx').on(t.organizerId)],
);

export const sessions = sqliteTable(
  'sessions',
  {
    id: id(),
    organizerId: text('organizer_id').notNull().references(() => organizers.id),
    periodId: text('period_id').references(() => periods.id),
    /** Dérivé du titre et de la date à la création, ne change plus (R8). */
    slug: text('slug').notNull().unique(),
    title: text('title').notNull(),
    /** YYYY-MM-DD */
    date: text('date').notNull(),
    timeOfDay: text('time_of_day', { enum: ['afternoon', 'evening', 'allday'] }),
    note: text('note'),
    capacity: integer('capacity'),
    published: integer('published', { mode: 'boolean' }).notNull().default(false),
    status: text('status', { enum: ['pending', 'confirmed', 'cancelled'] }).notNull().default('pending'),
    openSpots: integer('open_spots', { mode: 'boolean' }).notNull().default(false),
    needsReview: integer('needs_review', { mode: 'boolean' }).notNull().default(false),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [
    index('sessions_organizer_idx').on(t.organizerId),
    index('sessions_period_idx').on(t.periodId),
    index('sessions_date_idx').on(t.date),
  ],
);

/** Jeux proposés. */
export const sessionGames = sqliteTable(
  'session_games',
  {
    sessionId: text('session_id').notNull().references(() => sessions.id),
    gameId: text('game_id').notNull().references(() => games.id),
    createdAt: createdAt(),
  },
  (t) => [primaryKey({ columns: [t.sessionId, t.gameId] })],
);

/** Jeux validés à la confirmation (R12). */
export const sessionConfirmedGames = sqliteTable(
  'session_confirmed_games',
  {
    sessionId: text('session_id').notNull().references(() => sessions.id),
    gameId: text('game_id').notNull().references(() => games.id),
    createdAt: createdAt(),
  },
  (t) => [primaryKey({ columns: [t.sessionId, t.gameId] })],
);

export const sessionInvitations = sqliteTable(
  'session_invitations',
  {
    sessionId: text('session_id').notNull().references(() => sessions.id),
    playerId: text('player_id').notNull().references(() => players.id),
    source: text('source', { enum: ['matching', 'manual', 'link', 'signup'] }).notNull(),
    createdAt: createdAt(),
  },
  (t) => [primaryKey({ columns: [t.sessionId, t.playerId] })],
);

export const sessionResponses = sqliteTable(
  'session_responses',
  {
    sessionId: text('session_id').notNull().references(() => sessions.id),
    playerId: text('player_id').notNull().references(() => players.id),
    answer: text('answer', { enum: ['yes', 'no', 'maybe'] }).notNull(),
    comment: text('comment'),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [primaryKey({ columns: [t.sessionId, t.playerId] })],
);

/** Jeux préférés d'une réponse. */
export const responseGames = sqliteTable(
  'response_games',
  {
    sessionId: text('session_id').notNull().references(() => sessions.id),
    playerId: text('player_id').notNull().references(() => players.id),
    gameId: text('game_id').notNull().references(() => games.id),
    createdAt: createdAt(),
  },
  (t) => [primaryKey({ columns: [t.sessionId, t.playerId, t.gameId] })],
);

export const sessionParticipants = sqliteTable(
  'session_participants',
  {
    sessionId: text('session_id').notNull().references(() => sessions.id),
    playerId: text('player_id').notNull().references(() => players.id),
    createdAt: createdAt(),
  },
  (t) => [primaryKey({ columns: [t.sessionId, t.playerId] })],
);

export const sessionComments = sqliteTable(
  'session_comments',
  {
    id: id(),
    sessionId: text('session_id').notNull().references(() => sessions.id),
    /** NULL = écrit par l'organisateur (R20). */
    playerId: text('player_id').references(() => players.id),
    body: text('body').notNull(),
    createdAt: createdAt(),
  },
  (t) => [index('session_comments_session_idx').on(t.sessionId)],
);

export const signupLinks = sqliteTable(
  'signup_links',
  {
    id: id(),
    organizerId: text('organizer_id').notNull().references(() => organizers.id),
    token: text('token').notNull().unique(),
    sessionId: text('session_id').references(() => sessions.id),
    expiresAt: text('expires_at').notNull(),
    usedAt: text('used_at'),
    usedByPlayerId: text('used_by_player_id').references(() => players.id),
    revokedAt: text('revoked_at'),
    createdAt: createdAt(),
  },
  (t) => [index('signup_links_organizer_idx').on(t.organizerId)],
);
