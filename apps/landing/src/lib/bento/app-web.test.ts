import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { appWebUrl } from './app-web';

describe('appWebUrl (chantier 51, D4)', () => {
  it('rien tant que la variable n’est pas posée', () => {
    assert.equal(appWebUrl(undefined), null);
    assert.equal(appWebUrl('  '), null);
  });

  it('l’origine seule, en https', () => {
    assert.equal(appWebUrl('https://app.bento-pop.com/'), 'https://app.bento-pop.com');
    assert.equal(appWebUrl(' https://app.bento-pop.com/table '), 'https://app.bento-pop.com');
  });

  it('refuse une adresse en clair ou mal écrite, sauf en local', () => {
    assert.equal(appWebUrl('http://app.bento-pop.com'), null);
    assert.equal(appWebUrl('app.bento-pop.com'), null);
    assert.equal(appWebUrl('javascript:alert(1)'), null);
    assert.equal(appWebUrl('http://127.0.0.1:3353'), 'http://127.0.0.1:3353');
  });
});
