import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { TABS, tabAccessibilityLabel, tabBarHeight, visibleTabs } from './tab-items';

/** La barre d'onglets du design (chantier 31, D1 et D2). */
describe('les onglets de la barre', () => {
  it('suivent l’ordre du design, Compose au centre', () => {
    assert.deepEqual(
      TABS.map((tab) => tab.label),
      ['La table', 'Trouver', 'Quiz', 'Compose', 'Notifs', 'Collection', 'Profil'],
    );
    assert.deepEqual(visibleTabs(true), ['table', 'trouver', 'compose', 'notifs', 'profil']);
  });

  it('la collection éteinte, restent exactement ceux de la 2.0.0', () => {
    assert.deepEqual(visibleTabs(true, false), visibleTabs(true));
    assert.deepEqual(visibleTabs(false, false), visibleTabs(false));
  });

  it('la collection allumée, Collection prend la place de Notifs, coupé ou non (A1 du 43)', () => {
    const five = ['table', 'trouver', 'compose', 'collection', 'profil'];
    assert.deepEqual(visibleTabs(true, true), five);
    assert.deepEqual(visibleTabs(false, true), five);
    assert.equal(tabAccessibilityLabel('collection', 4, 5), 'Collection, onglet 4 sur 5');
    assert.equal(
      tabAccessibilityLabel('collection', 4, 5, 0, 1),
      'Collection, une capsule à ouvrir, onglet 4 sur 5',
    );
    assert.equal(
      tabAccessibilityLabel('collection', 4, 5, 3, 2),
      'Collection, 2 capsules à ouvrir, onglet 4 sur 5',
    );
  });

  it('les quiz allumés, Quiz prend la place de Trouver, et lui seul (D17 du 58)', () => {
    assert.deepEqual(visibleTabs(true, true, true), [
      'table',
      'quiz',
      'compose',
      'collection',
      'profil',
    ]);
    assert.deepEqual(visibleTabs(true, false, true), [
      'table',
      'quiz',
      'compose',
      'notifs',
      'profil',
    ]);
    assert.deepEqual(visibleTabs(false, false, true), ['table', 'quiz', 'compose', 'profil']);
    assert.equal(tabAccessibilityLabel('quiz', 2, 5), 'Quiz, onglet 2 sur 5');
    // Le point de la série (chantier 59, R33), et seulement sur Quiz.
    assert.equal(
      tabAccessibilityLabel('quiz', 2, 5, 0, 0, true),
      'Quiz, ta boîte attend sa bouchée, onglet 2 sur 5',
    );
    assert.equal(tabAccessibilityLabel('table', 1, 5, 0, 0, true), 'La table, onglet 1 sur 5');
  });

  it('les quiz éteints, restent exactement ceux d’avant, sur téléphone comme sur ordinateur (D19)', () => {
    for (const notifs of [true, false]) {
      for (const collection of [true, false]) {
        const before = visibleTabs(notifs, collection);
        assert.equal(before.includes('quiz'), false);
        assert.equal(before.includes('trouver'), true);
        assert.deepEqual(visibleTabs(notifs, collection, false), before);
        assert.deepEqual(visibleTabs(notifs, collection, false, true), before);
      }
    }
  });

  it('gardent Trouver à côté de Quiz dans la colonne d’ordinateur (D18)', () => {
    assert.deepEqual(visibleTabs(true, true, true, true), [
      'table',
      'trouver',
      'quiz',
      'compose',
      'collection',
      'profil',
    ]);
  });

  it('passent à quatre quand la zone de notifications est coupée, Compose troisième', () => {
    assert.deepEqual(visibleTabs(false), ['table', 'trouver', 'compose', 'profil']);
  });

  it('s’annoncent par leur place, à cinq comme à quatre', () => {
    assert.equal(tabAccessibilityLabel('table', 1, 5), 'La table, onglet 1 sur 5');
    assert.equal(tabAccessibilityLabel('compose', 3, 5), 'Compose, onglet 3 sur 5');
    assert.equal(tabAccessibilityLabel('profil', 5, 5), 'Profil, onglet 5 sur 5');
    assert.equal(tabAccessibilityLabel('profil', 4, 4), 'Profil, onglet 4 sur 4');
  });

  it('mesurent 56 points, plus le filet et la zone sûre du bas', () => {
    assert.equal(tabBarHeight(0), 57);
    assert.equal(tabBarHeight(34), 91);
    assert.equal(tabBarHeight(48), 105);
    assert.equal(tabBarHeight(Number.NaN), 57);
  });

  it('disent le nombre de nouveautés de Notifs', () => {
    assert.equal(tabAccessibilityLabel('notifs', 4, 5), 'Notifications, onglet 4 sur 5');
    assert.equal(
      tabAccessibilityLabel('notifs', 4, 5, 2),
      'Notifications, 2 nouvelles, onglet 4 sur 5',
    );
  });
});
