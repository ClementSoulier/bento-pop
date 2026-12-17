import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { TAB_HREFS, TAB_ROUTES, originTab, showsTabBar, tabOfPage, tabOfRoute } from './tab-routes';

describe('showsTabBar', () => {
  it('voit la barre sous un onglet, un compte, un article, « Succès » et « Quoi de neuf ? » poussé', () => {
    assert.equal(showsTabBar('(tabs)'), true);
    assert.equal(showsTabBar('u'), true);
    assert.equal(showsTabBar('article'), true);
    assert.equal(showsTabBar('achievements'), true);
    assert.equal(showsTabBar('whats-new'), true);
    assert.equal(showsTabBar('album'), true);
    assert.equal(showsTabBar('find'), true);
  });

  it('ne la voit pas ailleurs', () => {
    for (const segment of [
      'settings',
      'follows',
      'matches',
      'report',
      'comments',
      'podcast',
      // Les pages des quiz : un thème et « Les thèmes » n'ont que leur retour.
      'quiz',
      undefined,
    ]) {
      assert.equal(showsTabBar(segment), false, String(segment));
    }
  });
});

describe('tabOfRoute', () => {
  it('rend l’onglet de chaque route de `app/(tabs)/`', () => {
    for (const [tab, route] of Object.entries(TAB_ROUTES)) assert.equal(tabOfRoute(route), tab);
  });

  it('ne rend rien pour une autre route', () => {
    assert.equal(tabOfRoute('u/[pseudo]'), undefined);
    assert.equal(tabOfRoute('settings'), undefined);
    assert.equal(tabOfRoute(undefined), undefined);
  });
});

describe('tabOfPage', () => {
  it('rend l’onglet des pages qui le disent elles-mêmes', () => {
    assert.equal(tabOfPage('quiz'), 'quiz');
    assert.equal(tabOfPage('find'), 'trouver');
    for (const other of ['(tabs)', 'u', 'settings', undefined]) {
      assert.equal(tabOfPage(other), undefined, String(other));
    }
  });
});

describe('TAB_HREFS', () => {
  it('mène chaque onglet à sa route', () => {
    for (const [tab, route] of Object.entries(TAB_ROUTES)) {
      assert.equal(TAB_HREFS[tab as keyof typeof TAB_HREFS], `/(tabs)/${route}`);
    }
  });
});

describe('originTab', () => {
  const tabs = (index: number | undefined) => ({
    name: '(tabs)',
    state: {
      index,
      routes: [
        { name: 'table' },
        { name: 'search' },
        { name: 'compose' },
        { name: 'notifications' },
        { name: 'profile' },
      ],
    },
  });

  it('rend l’onglet que les onglets montrent sous l’écran poussé', () => {
    assert.equal(originTab({ index: 1, routes: [tabs(0), { name: 'u/[pseudo]' }] }), 'table');
    assert.equal(originTab({ index: 1, routes: [tabs(2), { name: 'u/[pseudo]' }] }), 'compose');
    assert.equal(
      originTab({
        index: 2,
        routes: [tabs(4), { name: 'follows/[userId]' }, { name: 'u/[pseudo]' }],
      }),
      'profil',
    );
  });

  it('les trouve sous la route `__root` d’expo-router, comme au 17 Pro', () => {
    const root = {
      index: 0,
      routes: [
        { name: '__root', state: { index: 1, routes: [tabs(0), { name: 'u/[pseudo]/[slug]' }] } },
      ],
    };
    assert.equal(originTab(root), 'table');
  });

  it('ne rend rien sans les onglets montés sous lui', () => {
    assert.equal(originTab({ index: 0, routes: [{ name: 'u/[pseudo]' }] }), undefined);
    assert.equal(
      originTab({ index: 1, routes: [{ name: '(tabs)' }, { name: 'u/[pseudo]' }] }),
      undefined,
    );
    assert.equal(originTab(undefined), undefined);
  });

  it('ne devine pas l’onglet quand leur état ne le dit pas encore', () => {
    assert.equal(
      originTab({ index: 1, routes: [tabs(undefined), { name: 'u/[pseudo]' }] }),
      undefined,
    );
  });
});
