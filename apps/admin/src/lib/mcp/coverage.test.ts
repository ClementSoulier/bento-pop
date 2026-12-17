import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { dirname, join, relative } from 'node:path';
import { describe, it } from 'node:test';
import { fileURLToPath } from 'node:url';

/**
 * Chaque action du back-office a son outil, ou une exception écrite avec sa raison
 * (chantier 66, §7). Un écran qui gagne une action sans outil fait échouer ce test.
 *
 * Les outils importent des modules réservés au serveur : on lit les sources.
 */

const src = join(dirname(fileURLToPath(import.meta.url)), '..', '..');

const EXEMPT: Record<string, string> = {
  'invitation/actions.ts#openInvitation': 'la personne invitée, pas un admin',
  'invitation/actions.ts#chooseInvitationPassword': 'un mot de passe ne passe jamais par Claude',
  'oauth/authorize/actions.ts#answerAuthorization': 'c’est la connexion de Claude elle-même',
  'acces-claude/actions.ts#cutConnection': 'les droits de Claude se règlent sans Claude',
  'acces-claude/actions.ts#setClaudeAccess': 'les droits de Claude se règlent sans Claude',
  'acces-claude/actions.ts#answerRequest': 'le clic de la personne, pas celui de Claude',
  'utilisateurs/actions.ts#purgeDeletionRegistry':
    'un ménage fait à l’ouverture de l’écran, pas un geste',
  'acces-claude/actions.ts#keepUploadedImage': 'la page de dépôt, ouverte par la personne',
};

const files = (dir: string, wanted: (name: string) => boolean): string[] =>
  readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const path = join(dir, entry.name);
    if (entry.isDirectory()) return files(path, wanted);
    return wanted(entry.name) ? [path] : [];
  });

const actions = files(join(src, 'app'), (name) => name === 'actions.ts').flatMap((path) => {
  const key = relative(join(src, 'app'), path).replace('(protected)/', '');
  const names = readFileSync(path, 'utf8').matchAll(/^export async function (\w+)/gm);
  return [...names].map((m) => `${key}#${m[1]}`);
});

const tools = files(join(src, 'lib', 'mcp', 'tools'), (name) => name.endsWith('.ts'));
const covered = new Set(
  tools.flatMap((path) =>
    [...readFileSync(path, 'utf8').matchAll(/'([^'\s]+\/actions\.ts#\w+)'/g)].map((m) => m[1]!),
  ),
);

describe('couverture du back-office par Claude', () => {
  it('lit bien les sources', () => {
    assert.ok(actions.length > 140, `${actions.length} actions trouvées`);
    assert.ok(covered.size > 0);
  });

  it('chaque action a un outil ou une raison de ne pas en avoir', () => {
    const missing = actions.filter((a) => !covered.has(a) && !EXEMPT[a]);
    assert.deepEqual(missing, []);
  });

  it('un champ mal nommé est refusé, jamais ignoré en silence', () => {
    const loose = tools.filter((path) => /\.object\(/.test(readFileSync(path, 'utf8')));
    assert.deepEqual(
      loose.map((path) => relative(src, path)),
      [],
    );
  });

  it('aucun outil ni aucune exception ne cite une action disparue', () => {
    const known = new Set(actions);
    const gone = [...covered, ...Object.keys(EXEMPT)].filter((a) => !known.has(a));
    assert.deepEqual(gone, []);
  });

  it('une exception n’a pas d’outil', () => {
    assert.deepEqual(
      Object.keys(EXEMPT).filter((a) => covered.has(a)),
      [],
    );
  });
});
