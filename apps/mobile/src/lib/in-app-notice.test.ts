import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, it } from 'node:test';
import { MODAL_ROUTES, foregroundBehavior, showsInApp } from './in-app-notice';

const VALIDATION = {
  title: 'Proposition validée',
  body: '« Ponyo » est au catalogue : ta case est en ligne.',
};
const OPEN = { rootCovered: false, layers: 0 };

describe('la notification reçue app ouverte (D6 du chantier 34)', () => {
  it('se montre dans l’app quand rien ne couvre l’écran', () => {
    assert.equal(showsInApp(VALIDATION, OPEN), true);
  });

  it('reste au système sous une boîte, une feuille ou une route en modale (D21)', () => {
    assert.equal(showsInApp(VALIDATION, { rootCovered: false, layers: 1 }), false);
    assert.equal(showsInApp(VALIDATION, { rootCovered: true, layers: 0 }), false);
  });

  it('reste au système sans titre ou sans texte', () => {
    assert.equal(showsInApp({ title: VALIDATION.title, body: null }, OPEN), false);
    assert.equal(showsInApp({ title: '  ', body: VALIDATION.body }, OPEN), false);
    assert.equal(showsInApp({}, OPEN), false);
  });

  it('montrée dans l’app : ni bannière ni son, mais rangée dans le centre', () => {
    assert.deepEqual(foregroundBehavior(true), {
      shouldShowBanner: false,
      shouldShowList: true,
      shouldPlaySound: false,
      shouldSetBadge: false,
    });
  });

  it('laissée au système : la bannière et le son, comme avant (D23 du 17)', () => {
    assert.deepEqual(foregroundBehavior(false), {
      shouldShowBanner: true,
      shouldShowList: true,
      shouldPlaySound: true,
      shouldSetBadge: false,
    });
  });

  it('connaît toutes les routes que la pile présente en modale', () => {
    const layout = readFileSync(join(__dirname, '..', '..', 'app', '_layout.tsx'), 'utf8');
    const sheets = layout
      .split('<Stack.Screen')
      .filter((screen) => screen.includes("presentation: 'transparentModal'"))
      .map((screen) => screen.match(/name="([^"/]+)/)?.[1]);
    assert.ok(sheets.includes('comments'));
    assert.deepEqual([...MODAL_ROUTES].sort(), sheets.sort());
  });
});
