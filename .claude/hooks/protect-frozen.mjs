#!/usr/bin/env node
/**
 * Hook PreToolUse de Claude Code : refuse toute modification par un agent
 *  - des fichiers de test figés (listés dans tests.lock.json),
 *  - du verrou lui-même, du script de gel, de ce hook, de la config Claude et de la CI.
 * Code de sortie 2 = action bloquée ; le message sur stderr est renvoyé à l'agent.
 * La CI (npm run tests:check) reste le vrai garde-fou : ce hook n'est qu'une première barrière.
 */
import { existsSync, readFileSync } from 'node:fs';
import path from 'node:path';

const root = process.env.CLAUDE_PROJECT_DIR ?? process.cwd();
const input = JSON.parse(readFileSync(0, 'utf8') || '{}');
const tool = input.tool_name ?? '';
const toolInput = input.tool_input ?? {};

const lockFile = path.join(root, 'tests.lock.json');
const frozen = existsSync(lockFile) ? Object.keys(JSON.parse(readFileSync(lockFile, 'utf8')).files ?? {}) : [];
const alwaysProtected = ['tests.lock.json', 'scripts/frozen-tests.mjs', '.claude/hooks/', '.claude/settings.json', '.github/workflows/'];

const rel = (p) => path.relative(root, path.resolve(root, p)).split(path.sep).join('/');
const isProtected = (p) => {
  const r = rel(p);
  return frozen.includes(r) || alwaysProtected.some((a) => (a.endsWith('/') ? r.startsWith(a) : r === a));
};

const block = (why) => {
  process.stderr.write(
    `Bloqué : ${why}\nLes tests figés et le verrou ne peuvent être modifiés que par l'organisateur. ` +
      `Si un test te semble faux, arrête-toi et explique pourquoi dans ton rapport.\n`,
  );
  process.exit(2);
};

if (['Edit', 'Write', 'MultiEdit', 'NotebookEdit'].includes(tool)) {
  const target = toolInput.file_path ?? toolInput.notebook_path;
  if (target && isProtected(target)) block(`modification de ${rel(target)}`);
}

if (tool === 'Bash') {
  const cmd = String(toolInput.command ?? '');
  const writes = /(>|\bsed\s+-i|\bmv\b|\brm\b|\bcp\b|\btee\b|\btruncate\b|\bgit\s+(checkout|restore|rm|mv)\b|tests:freeze|frozen-tests\.mjs\s+freeze|writeFile)/;
  const touched = [...frozen, ...alwaysProtected].find((p) => cmd.includes(p));
  if (touched && writes.test(cmd)) block(`commande susceptible de modifier ${touched}`);
}

process.exit(0);
