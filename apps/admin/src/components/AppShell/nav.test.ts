import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import { join } from 'node:path';
import { test } from 'node:test';
import { activeNavId, NAV_SECTIONS } from './nav';

const items = NAV_SECTIONS.flatMap((s) => s.items);

test('chaque entrée du menu mène à une page qui existe', () => {
  const missing = items
    .map((i) => i.href)
    .filter((href) => !existsSync(join(process.cwd(), 'src/app/(protected)', href, 'page.tsx')));
  assert.deepEqual(missing, []);
});

test('aucune entrée en double', () => {
  assert.equal(new Set(items.map((i) => i.id)).size, items.length);
  assert.equal(new Set(items.map((i) => i.href)).size, items.length);
});

test('une seule configuration allumée à la fois', () => {
  assert.equal(activeNavId('/config'), 'config-site');
  assert.equal(activeNavId('/config/mobile'), 'config-app');
});

test('une sous-page allume sa rubrique, sans confondre les préfixes', () => {
  assert.equal(activeNavId('/'), 'dashboard');
  assert.equal(activeNavId('/utilisateurs/abc'), 'users');
  assert.equal(activeNavId('/collection/succes/x'), 'collection');
  assert.equal(activeNavId('/blogue'), null);
  assert.equal(activeNavId('/inconnue'), null);
});
