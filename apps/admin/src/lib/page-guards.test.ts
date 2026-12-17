import assert from 'node:assert/strict';
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join, relative } from 'node:path';
import { test } from 'node:test';

/**
 * Garde-fou statique : l'accès se vérifie dans chaque page et chaque fichier
 * qui lit le projet mobile, jamais dans le seul layout `(protected)`. Next peut
 * rendre une page sans son layout ; la page doit donc se suffire à elle-même.
 */

const SRC = join(process.cwd(), 'src');

function filesUnder(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const path = join(dir, name);
    return statSync(path).isDirectory() ? filesUnder(path) : [path];
  });
}

const all = filesUnder(SRC).filter((f) => /\.tsx?$/.test(f) && !f.endsWith('.test.ts'));
const rel = (f: string) => relative(SRC, f);

/** Les routes appelées par `pg_net` avec leur jeton porteur, sans session : elles vérifient le jeton. */
const TOKEN_ROUTES = new Set(['lib/push/runtime.ts']);

/** Les outils de Claude : la personne est vérifiée avec le jeton, puis portée par le contexte. */
const GUARD = /await requireAdmin\(\)|if \(!mcpActor\(\)\) throw/;

test('chaque page protégée appelle requireAdmin', () => {
  // `(impression)` : hors du gabarit du back-office, mais des codes en clair (chantier 46).
  const pages = all.filter(
    (f) => /^app\/\((protected|impression)\)\//.test(rel(f)) && f.endsWith('page.tsx'),
  );
  assert.ok(pages.length > 20, `pages trouvées : ${pages.length}`);
  const missing = pages
    .filter((f) => !/await requireAdmin\(\)/.test(readFileSync(f, 'utf8')))
    .map(rel);
  assert.deepEqual(missing, []);
});

test('chaque fichier qui lit le projet mobile en clé de service vérifie l’accès', () => {
  const users = all.filter(
    (f) =>
      rel(f) !== 'lib/supabase/mobile.ts' && /createMobileClient\(/.test(readFileSync(f, 'utf8')),
  );
  assert.ok(users.length > 10, `fichiers trouvés : ${users.length}`);
  const missing = users
    .filter((f) => !TOKEN_ROUTES.has(rel(f)) && !GUARD.test(readFileSync(f, 'utf8')))
    .map(rel);
  assert.deepEqual(missing, []);
});
