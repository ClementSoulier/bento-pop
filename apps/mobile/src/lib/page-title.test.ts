import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { pageTitle } from './page-title';

describe('pageTitle', () => {
  it('nomme la page, puis l’app, sans le point final d’un titre', () => {
    assert.equal(pageTitle('/search', 'Trouve un bento.'), 'Trouve un bento · Mon Bento Pop');
    assert.equal(pageTitle('/u/keremasan', '@keremasan'), '@keremasan · Mon Bento Pop');
  });

  it('remet sur une ligne un titre d’affiche, et coupe un titre trop long', () => {
    assert.equal(pageTitle('/x', 'Compose\nton bento'), 'Compose ton bento · Mon Bento Pop');
    assert.match(pageTitle('/article/a', 'a'.repeat(200)), /^a{69}… · Mon Bento Pop$/);
  });

  it('garde le nom de l’app sur l’accueil, et tant que la page n’a pas de titre', () => {
    assert.equal(pageTitle('/', 'Compose ton bento'), 'Mon Bento Pop');
    assert.equal(pageTitle('/onboarding/splash', 'Compose ton bento'), 'Mon Bento Pop');
    assert.equal(pageTitle('/article/a', null), 'Mon Bento Pop');
  });
});
