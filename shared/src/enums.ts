import { z } from 'zod';

/** Poids d'un jeu (glossaire). */
export const Weight = z.enum(['chill', 'medium', 'heavy']);
export type Weight = z.infer<typeof Weight>;

/** Moyen de contact préféré d'un joueur (R1). */
export const ContactMethod = z.enum(['sms', 'whatsapp', 'discord', 'email']);
export type ContactMethod = z.infer<typeof ContactMethod>;

/** Créneau optionnel d'une session (R8). */
export const TimeOfDay = z.enum(['afternoon', 'evening', 'allday']);
export type TimeOfDay = z.infer<typeof TimeOfDay>;

/** Statut d'une session (R11). « À réévaluer » est un indicateur séparé (R19). */
export const SessionStatus = z.enum(['pending', 'confirmed', 'cancelled']);
export type SessionStatus = z.infer<typeof SessionStatus>;

/** Réponse d'un joueur à une session (R17). */
export const Answer = z.enum(['yes', 'no', 'maybe']);
export type Answer = z.infer<typeof Answer>;

/** Origine d'une invitation (R15, R16, R18, R21). */
export const InvitationSource = z.enum(['matching', 'manual', 'link', 'signup']);
export type InvitationSource = z.infer<typeof InvitationSource>;

/** Type de message pré-rédigé (R22). */
export const MessageType = z.enum(['invitation', 'confirmation', 'update']);
export type MessageType = z.infer<typeof MessageType>;
