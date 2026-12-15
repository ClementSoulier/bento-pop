import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import type { AppConfig } from './app-config';
import { APP_CONFIG_CACHE_KEY, parseStoredAppConfig, serializeAppConfig } from './app-config-cache';

const config: AppConfig = {
  maintenanceMode: false,
  maintenanceTitle: 'Pause',
  maintenanceMessage: 'On revient.',
  iosMinVersion: '2.0.0',
  iosLatestVersion: '2.0.0',
  androidMinVersion: '2.0.0',
  androidLatestVersion: null,
  commentsEnabled: true,
  whysEnabled: false,
  followsEnabled: true,
  notificationsEnabled: false,
  socialLinksEnabled: true,
  achievementsEnabled: true,
  guestClaimsEnabled: true,
  collectionEnabled: true,
  capsulesEnabled: true,
  codesEnabled: true,
  tradesEnabled: true,
  likersEnabled: true,
};

/** La configuration gardée sur le téléphone (chantier 43, D13). */
describe('la dernière configuration connue', () => {
  it('se relit telle qu’elle a été gardée', () => {
    assert.deepEqual(parseStoredAppConfig(serializeAppConfig(config)), config);
    assert.equal(APP_CONFIG_CACHE_KEY, 'bp_app_config_last');
  });

  it('rend `null` sans copie lisible', () => {
    for (const raw of [null, '', '{', '[]', '42', 'null', '"x"']) {
      assert.equal(parseStoredAppConfig(raw), null, String(raw));
    }
  });

  it('donne sa valeur par défaut à un interrupteur que la copie ne connaît pas', () => {
    const {
      collectionEnabled: _c,
      guestClaimsEnabled: _g,
      capsulesEnabled: _k,
      codesEnabled: _q,
      tradesEnabled: _t,
      likersEnabled: _l,
      ...older
    } = config;
    const back = parseStoredAppConfig(JSON.stringify(older));
    assert.equal(back?.collectionEnabled, false);
    assert.equal(back?.capsulesEnabled, false);
    assert.equal(back?.codesEnabled, false);
    assert.equal(back?.tradesEnabled, false);
    assert.equal(back?.likersEnabled, false);
    assert.equal(back?.guestClaimsEnabled, false);
    assert.equal(back?.whysEnabled, false);
    assert.equal(back?.notificationsEnabled, false);
  });

  it('ignore un champ d’un autre type et un champ inconnu', () => {
    const back = parseStoredAppConfig(
      JSON.stringify({ ...config, collectionEnabled: 'oui', commentsEnabled: 0, demain: true }),
    );
    assert.equal(back?.collectionEnabled, false);
    assert.equal(back?.commentsEnabled, true);
    assert.equal(back && 'demain' in back, false);
    assert.equal(back?.androidLatestVersion, null);
    assert.equal(back?.androidMinVersion, '2.0.0');
  });
});
