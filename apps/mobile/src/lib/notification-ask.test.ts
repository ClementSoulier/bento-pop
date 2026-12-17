import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  ASK_AGAIN_MS,
  ASK_MAX,
  NO_ASK_MEMORY,
  mayAskNotifications,
  notificationAsk,
  parseAskMemory,
  postponedAsk,
  settingsToTurnOn,
  switchedByHand,
  type AskMemory,
  type NotificationMoment,
} from './notification-ask';
import type { DeviceSettings } from './push';

const NOW = Date.UTC(2026, 11, 18, 12);
const ASKABLE = { granted: false, canAskAgain: true };
const MOMENTS: NotificationMoment[] = [
  'bento',
  'visit',
  'item',
  'publish',
  'edition',
  'quiz',
  'streak',
];
const may = (moment: NotificationMoment, memory: AskMemory, permission = ASKABLE, now = NOW) =>
  mayAskNotifications({ moment, memory, permission, device: null, streakOpen: true, now });

const GRANTED = { granted: true, canAskAgain: false };
const REGISTERED: DeviceSettings = {
  transactional: true,
  editorial: false,
  social_followers: true,
  social_likes: true,
  social_comments: true,
  social_following: true,
  achievements: true,
  trades: true,
  streak: false,
};
const moments = (
  device: Partial<DeviceSettings> | null,
  { streakOpen = true, memory = NO_ASK_MEMORY } = {},
) =>
  MOMENTS.filter((moment) =>
    mayAskNotifications({
      moment,
      memory,
      permission: GRANTED,
      device: device && { ...REGISTERED, ...device },
      streakOpen,
      now: NOW,
    }),
  );

describe('mayAskNotifications', () => {
  it('la première fois, à tous les moments', () => {
    for (const moment of MOMENTS) assert.equal(may(moment, NO_ASK_MEMORY), true, moment);
  });

  it('jamais quand le système ne peut plus demander : « Activer » n’ouvrirait rien', () => {
    const refused = { granted: false, canAskAgain: false };
    for (const moment of MOMENTS) assert.equal(may(moment, NO_ASK_MEMORY, refused), false, moment);
  });

  it('le système accorde déjà : elle se pose encore tant que les éditions manquent', () => {
    assert.deepEqual(moments({}), MOMENTS);
    assert.deepEqual(moments({}, { streakOpen: false }), MOMENTS);
    assert.deepEqual(moments({ editorial: true, streak: true }), []);
  });

  it('il ne manque que la série : seulement au soir d’une bouchée, et série allumée', () => {
    assert.deepEqual(moments({ editorial: true }), ['streak']);
    assert.deepEqual(moments({ editorial: true }, { streakOpen: false }), []);
    assert.deepEqual(moments({ editorial: true, streak: null }), [], 'base d’avant la série');
  });

  it('coupée à la main, une ligne ne se redemande pas (R3)', () => {
    const cut = (...lines: ('editorial' | 'streak')[]) => ({
      memory: { ...NO_ASK_MEMORY, cut: lines },
    });
    assert.deepEqual(moments({}, cut('editorial', 'streak')), []);
    assert.deepEqual(moments({}, cut('editorial')), ['streak']);
    assert.deepEqual(moments({}, cut('streak')), MOMENTS);
  });

  it('les réglages ne se lisent pas : on ne sait pas, on ne demande pas', () => {
    assert.deepEqual(moments(null), []);
  });

  it('« Plus tard » : trois jours d’écart, trois fois au plus', () => {
    let memory = NO_ASK_MEMORY;
    let now = NOW;
    let asked = 0;
    for (let day = 0; day < 30; day += 1) {
      if (may('quiz', memory, ASKABLE, now)) {
        asked += 1;
        assert.equal(day, (asked - 1) * 3, 'le jour de la demande');
        memory = postponedAsk(memory, now);
      }
      now += ASK_AGAIN_MS / 3;
    }
    assert.equal(asked, ASK_MAX);
  });

  it('ouvrir le composer ne la pose qu’une fois, remplir un bento la repose', () => {
    const once = postponedAsk(NO_ASK_MEMORY, NOW - 10 * ASK_AGAIN_MS);
    assert.equal(may('visit', once), false);
    assert.equal(may('bento', once), true);
  });

  it('une date à venir, l’horloge reculée, ne retient rien', () => {
    assert.equal(may('quiz', { count: 1, at: NOW + ASK_AGAIN_MS, cut: [] }), true);
  });
});

describe('settingsToTurnOn', () => {
  it('les éditions, et la série si elle est allumée, sauf ce qu’on a coupé', () => {
    assert.deepEqual(settingsToTurnOn(NO_ASK_MEMORY, true), ['editorial', 'streak']);
    assert.deepEqual(settingsToTurnOn(NO_ASK_MEMORY, false), ['editorial']);
    const cut = switchedByHand(NO_ASK_MEMORY, 'editorial', false);
    assert.deepEqual(settingsToTurnOn(cut, true), ['streak']);
    assert.deepEqual(settingsToTurnOn(switchedByHand(cut, 'editorial', true), true), [
      'editorial',
      'streak',
    ]);
  });

  it('coupée deux fois, retenue une fois, le reste de la mémoire gardé', () => {
    const once = switchedByHand({ count: 2, at: NOW, cut: [] }, 'streak', false);
    assert.deepEqual(switchedByHand(once, 'streak', false), {
      count: 2,
      at: NOW,
      cut: ['streak'],
    });
  });
});

describe('parseAskMemory', () => {
  it('relit ce qu’elle a rangé', () => {
    const memory: AskMemory = { count: 2, at: NOW, cut: ['streak'] };
    assert.deepEqual(parseAskMemory(JSON.stringify(memory)), memory);
    assert.deepEqual(parseAskMemory(`{"count":1,"at":${NOW},"cut":["streak","autre",3]}`), {
      count: 1,
      at: NOW,
      cut: ['streak'],
    });
    assert.deepEqual(parseAskMemory(`{"count":1,"at":${NOW}}`).cut, []);
  });

  it('une valeur illisible repart de zéro', () => {
    for (const raw of [null, '', 'oui', '3', 'null', '{"count":"2","at":1}', '[]']) {
      assert.deepEqual(parseAskMemory(raw), NO_ASK_MEMORY, String(raw));
    }
  });
});

describe('notificationAsk', () => {
  const ask = (over: Partial<Parameters<typeof notificationAsk>[0]> = {}) =>
    notificationAsk({ moment: 'bento', streakOpen: true, granted: false, ...over });

  it('dit les éditions et où tout couper, à tous les moments (règle 4.5.4 d’Apple)', () => {
    for (const moment of MOMENTS) {
      const { message, previews } = ask({ moment });
      assert.match(message, /les éditions du lundi/, moment);
      assert.match(message, /Tu règles tout dans ton profil\.$/, moment);
      assert.equal(previews.length, 3, moment);
      assert.ok(
        previews.some((preview) => preview.title === 'Nouvelle édition'),
        moment,
      );
    }
  });

  it('nomme l’item proposé', () => {
    const title = (item?: string) => ask({ moment: 'item', item }).title;
    assert.equal(title(' Dune '), 'On te prévient quand « Dune » est validé ?');
    assert.equal(title('  '), 'On te prévient quand ton item est validé ?');
    assert.equal(title(), 'On te prévient quand ton item est validé ?');
  });

  it('le geste qu’on vient de faire passe en tête', () => {
    assert.equal(ask({ moment: 'streak' }).previews[0]?.title, 'Ta boîte attend sa 3e bouchée');
    assert.equal(ask({ moment: 'item' }).previews[0]?.title, 'Proposition validée');
    assert.equal(ask({ moment: 'edition' }).previews[0]?.title, 'Nouvelle édition');
    assert.equal(ask().previews[0]?.title, '3 nouveaux j’aime');
  });

  it('série éteinte, elle ne s’en dit rien', () => {
    for (const moment of MOMENTS.filter((m) => m !== 'streak')) {
      const { title, message, previews } = ask({ moment, streakOpen: false });
      assert.doesNotMatch(
        [title, message, ...previews.flatMap((p) => [p.title, p.body])].join(' '),
        /série|boîte|quiz/,
        moment,
      );
    }
  });

  it('une partie passe déjà : « Tout activer »', () => {
    assert.equal(ask({ granted: true }).primary, 'Tout activer');
    assert.equal(ask().primary, 'Activer les notifications');
  });
});
