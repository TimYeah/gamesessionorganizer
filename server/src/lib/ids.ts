import { v7 } from 'uuid';

/** Identifiant de clé primaire (UUID v7, triable par date de création). */
export const newId = (): string => v7();
