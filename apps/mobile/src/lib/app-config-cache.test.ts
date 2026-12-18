import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import type { AppConfig } from './app-config';
import {
  APP_CONFIG_CACHE_KEY,
  parseStoredAppConfig,
  serializeAppConfig,
  withoutMissingColumn,
} from './app-config-cache';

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
  quizEnabled: true,
  streakEnabled: true,
  quizWorksEnabled: true,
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
      quizEnabled: _z,
      streakEnabled: _s,
      ...older
    } = config;
    const back = parseStoredAppConfig(JSON.stringify(older));
    assert.equal(back?.collectionEnabled, false);
    assert.equal(back?.capsulesEnabled, false);
    assert.equal(back?.codesEnabled, false);
    assert.equal(back?.tradesEnabled, false);
    assert.equal(back?.likersEnabled, false);
    assert.equal(back?.quizEnabled, false);
    assert.equal(back?.streakEnabled, false);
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

describe('une colonne que la base ne connaît pas encore', () => {
  const columns = ['collection_enabled', 'likers_enabled', 'quiz_enabled'];
  const message = (column: string) => `column app_config.${column} does not exist`;

  it('ne retire que la colonne nommée, même si une plus récente existe', () => {
    assert.deepEqual(withoutMissingColumn(columns, message('likers_enabled')), [
      'collection_enabled',
      'quiz_enabled',
    ]);
  });

  it('lit aussi le message sans la table, ou avec des guillemets', () => {
    const rest = ['collection_enabled', 'likers_enabled'];
    assert.deepEqual(withoutMissingColumn(columns, 'column quiz_enabled does not exist'), rest);
    assert.deepEqual(withoutMissingColumn(columns, 'column "quiz_enabled" does not exist'), rest);
  });

  it('retire la plus récente quand le message ne dit rien', () => {
    const rest = ['collection_enabled', 'likers_enabled'];
    assert.deepEqual(withoutMissingColumn(columns, 'autre chose'), rest);
    assert.deepEqual(withoutMissingColumn(columns, message('maintenance_mode')), rest);
  });

  it('raccourcit toujours la liste, donc la relecture s’arrête', () => {
    let left: readonly string[] = columns;
    let turns = 0;
    while (left.length > 0) {
      left = withoutMissingColumn(left, message(left[0] ?? ''));
      turns += 1;
    }
    assert.equal(turns, columns.length);
  });
});
