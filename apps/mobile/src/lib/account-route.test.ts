import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { accountRouteDepth, type NavigationTree } from './account-route';

/** La pile de l'app, sous la route `__root` d'expo-router, comme au 17 Pro. */
const app = (...routes: NavigationTree['routes']): NavigationTree => ({
  index: 0,
  routes: [{ name: '__root', state: { index: routes.length - 1, routes } }],
});

const tabs = { name: '(tabs)', state: { index: 0, routes: [{ name: 'table' }, { name: 'search' }] } };
const account = (pseudo: string, slug?: string) =>
  slug
    ? { name: 'u/[pseudo]/[slug]', params: { pseudo, slug } }
    : { name: 'u/[pseudo]', params: { pseudo } };

describe('accountRouteDepth', () => {
  it('ne trouve rien quand le compte n’est pas ouvert', () => {
    assert.equal(accountRouteDepth(app(tabs), 'keremasan'), null);
    assert.equal(accountRouteDepth(app(tabs, account('bensys')), 'keremasan'), null);
    assert.equal(accountRouteDepth(undefined, 'keremasan'), null);
  });

  it('compte les écrans à fermer pour y revenir : A, ses mêmes goûts, B, ses mêmes goûts', () => {
    const tree = app(
      tabs,
      account('keremasan'),
      { name: 'matches/[bentoId]', params: { bentoId: 'b-1' } },
      account('bensys'),
      { name: 'matches/[bentoId]', params: { bentoId: 'b-2' } },
    );
    assert.equal(accountRouteDepth(tree, 'keremasan'), 3);
    assert.equal(accountRouteDepth(tree, 'bensys'), 1);
  });

  it('rend 0 quand la page du compte est à l’écran', () => {
    assert.equal(accountRouteDepth(app(tabs, account('keremasan')), 'keremasan'), 0);
  });

  it('reconnaît la page d’un bento nommé du compte', () => {
    const tree = app(tabs, account('keremasan', 'avent'), {
      name: 'comments/[bentoId]',
      params: { bentoId: 'b-avent' },
    });
    assert.equal(accountRouteDepth(tree, 'keremasan'), 1);
  });

  it('compare les pseudos sans casse, comme les liens', () => {
    assert.equal(accountRouteDepth(app(tabs, account('Keremasan')), ' KEREMASAN '), 0);
  });

  it('revient à la plus proche quand l’historique en garde deux, d’avant la règle', () => {
    const tree = app(tabs, account('keremasan'), account('keremasan', 'avent'), {
      name: 'follows/[userId]',
    });
    assert.equal(accountRouteDepth(tree, 'keremasan'), 1);
  });

  it('ne prend pas un écran qui porte un pseudo sans être la page d’un compte', () => {
    const tree = app(tabs, { name: 'matches/[bentoId]', params: { bentoId: 'b', pseudo: 'keremasan' } });
    assert.equal(accountRouteDepth(tree, 'keremasan'), null);
  });

  it('lit une pile sans enveloppe, et un index qui dépasse', () => {
    const flat: NavigationTree = { index: 9, routes: [tabs, account('keremasan'), { name: 'settings' }] };
    assert.equal(accountRouteDepth(flat, 'keremasan'), 1);
  });
});
