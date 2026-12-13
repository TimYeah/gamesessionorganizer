#!/usr/bin/env node
/**
 * Tests figés : une fois validés par l'organisateur, les fichiers de test ne doivent plus bouger.
 *
 *   node scripts/frozen-tests.mjs check            → échoue si un fichier figé a changé ou disparu (CI)
 *   node scripts/frozen-tests.mjs freeze --all     → fige tout server/test/** (action humaine)
 *   node scripts/frozen-tests.mjs freeze <fichiers> → fige les fichiers donnés (action humaine)
 *   node scripts/frozen-tests.mjs list             → liste les fichiers figés
 *
 * Le verrou est tests.lock.json (chemin → SHA-256). Les agents n'ont pas le droit d'y toucher.
 */
import { createHash } from 'node:crypto';
import { existsSync, readFileSync, readdirSync, statSync, writeFileSync } from 'node:fs';
import path from 'node:path';

const root = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..');
const lockPath = path.join(root, 'tests.lock.json');
const testRoot = 'server/test';

const hash = (file) => createHash('sha256').update(readFileSync(path.join(root, file))).digest('hex');
const readLock = () => (existsSync(lockPath) ? JSON.parse(readFileSync(lockPath, 'utf8')) : { files: {} });
const writeLock = (lock) => {
  const files = Object.fromEntries(Object.entries(lock.files).sort(([a], [b]) => a.localeCompare(b)));
  writeFileSync(lockPath, JSON.stringify({ files }, null, 2) + '\n');
};
const walk = (dir) =>
  readdirSync(path.join(root, dir)).flatMap((name) => {
    const rel = path.posix.join(dir, name);
    return statSync(path.join(root, rel)).isDirectory() ? walk(rel) : rel.endsWith('.ts') ? [rel] : [];
  });

const [command, ...args] = process.argv.slice(2);
const lock = readLock();

if (command === 'check') {
  const problems = [];
  for (const [file, expected] of Object.entries(lock.files)) {
    if (!existsSync(path.join(root, file))) problems.push(`supprimé : ${file}`);
    else if (hash(file) !== expected) problems.push(`modifié  : ${file}`);
  }
  if (problems.length) {
    console.error('Des tests figés ont changé sans nouvelle validation :\n' + problems.map((p) => '  ' + p).join('\n'));
    console.error("Si c'est voulu, l'organisateur relance : npm run tests:freeze -- <fichiers>");
    process.exit(1);
  }
  console.log(`${Object.keys(lock.files).length} fichier(s) de test figé(s), tous intacts.`);
} else if (command === 'freeze') {
  const files = args.includes('--all') ? walk(testRoot) : args.map((f) => path.relative(root, path.resolve(f)).split(path.sep).join('/'));
  if (!files.length) {
    console.error('Indiquer des fichiers ou --all.');
    process.exit(1);
  }
  for (const file of files) {
    if (!existsSync(path.join(root, file))) {
      console.error(`Introuvable : ${file}`);
      process.exit(1);
    }
    lock.files[file] = hash(file);
    console.log(`figé : ${file}`);
  }
  writeLock(lock);
} else if (command === 'list') {
  Object.keys(lock.files).forEach((f) => console.log(f));
} else {
  console.error('Usage : frozen-tests.mjs check | freeze --all | freeze <fichiers> | list');
  process.exit(1);
}
