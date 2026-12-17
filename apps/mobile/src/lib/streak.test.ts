import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import type { AchievementLookup } from './achievements';
import {
  guestCard,
  isStreakRun,
  jokerNotice,
  jokersLabel,
  keepGains,
  monthStart,
  parseAccountStreak,
  parseStreak,
  parseStreakMonth,
  playedToday,
  profileStreak,
  publishToast,
  streakAhead,
  streakBadge,
  streakBox,
  streakCalendar,
  streakCapsules,
  streakCard,
  streakStory,
  streakWaitsForPlay,
  type Streak,
  type StreakReply,
} from './streak';

const TODAY = '2026-12-21';
const YESTERDAY = '2026-12-20';
const RUN = 'b6f6ad5c-5b0d-4f4d-9d61-0f3c4d6f0a11';

/** Une série de `n` jours, la journée déjà gagnée. */
function series(n: number, over: Partial<Streak> = {}): Streak {
  return {
    kept: true,
    visible: true,
    today: TODAY,
    streak: n,
    best: n,
    jokers: 1,
    rewarded: n >= 3,
    waiting: false,
    lastDay: TODAY,
    last: { source: 'quiz', run: RUN },
    jokerWon: false,
    record: false,
    spent: [],
    ended: null,
    ...over,
  };
}
const reply = (s: Streak): StreakReply => ({ open: true, member: true, ...s });

const TITLES: Record<string, string> = {
  streak_seven: 'Boîte pleine',
  streak_thirty: 'Un mois à table',
  streak_hundred: 'Cent jours',
};
const achievements = ((key: string) =>
  TITLES[key] ? { key, title: TITLES[key] } : null) as unknown as AchievementLookup;
const ALL = { capsules: true, achievements };
const NOTHING = { capsules: false, achievements: null };

describe('parseStreak', () => {
  it('éteinte, sans pseudo, et tout ce qui ne se lit pas', () => {
    assert.deepEqual(parseStreak({ open: false }), { open: false });
    assert.deepEqual(parseStreak({ open: true, member: false }), { open: true, member: false });
    for (const raw of [null, [], 'non', {}, { open: true }, { open: true, member: true }]) {
      assert.equal(parseStreak(raw), null);
    }
  });

  it('la réponse de la base, contrôlée', () => {
    const s = parseStreak({
      open: true,
      member: true,
      kept: false,
      today: TODAY,
      streak: 3,
      best: 5,
      jokers: 0,
      waiting: true,
      last_day: TODAY,
      last: { source: 'quiz', run: RUN },
      spent: ['2026-12-18', 'hier'],
      ended: { streak: 5, on: '2026-12-10' },
    });
    assert.ok(s?.open && s.member);
    assert.equal(s.waiting, true);
    assert.equal(s.visible, true);
    assert.equal(s.ended, 5);
    assert.deepEqual(s.spent, ['2026-12-18']);
    assert.deepEqual(s.last, { source: 'quiz', run: RUN });
  });
});

describe('streakBox', () => {
  const states = (box: ReturnType<typeof streakBox>) =>
    box.cells.map((cell) => cell.state[0]).join('');

  it('avance d’une case, la suivante attend aujourd’hui', () => {
    const box = streakBox({ streak: 4, played: false });
    assert.equal(states(box), 'ddddtee');
    assert.equal(box.label, '4 bouchées sur 7 dans la boîte');
    assert.equal(states(streakBox({ streak: 4, played: true })), 'ddddeee');
  });

  it('pleine, elle reste devant jusqu’au lendemain, puis la suivante garde le compte', () => {
    assert.equal(states(streakBox({ streak: 7, played: true })), 'ddddddd');
    const next = streakBox({ streak: 7, played: false });
    assert.equal(states(next), 'teeeeee');
    assert.deepEqual(
      next.cells.map((cell) => cell.day),
      [8, 9, 10, 11, 12, 13, 14],
    );
  });

  it('vide, la première case attend ; arrêtée à trois jours, la quatrième est fermée', () => {
    assert.equal(states(streakBox({ streak: 0, played: false })), 'teeeeee');
    assert.equal(states(streakBox({ streak: 3, played: false, waiting: true })), 'dddleee');
  });
});

describe('la carte de l’onglet Quiz', () => {
  it('sans pseudo : la première boîte, et Compose une fois le quiz du jour fini (D6)', () => {
    assert.equal(guestCard(false, true).action, null);
    const card = guestCard(true, true);
    assert.equal(card.action?.kind, 'compose');
    assert.equal(card.jokers, null);
  });

  it('à jouer, jouée, en attente', () => {
    const toPlay = series(4, { lastDay: YESTERDAY });
    assert.equal(streakCard(toPlay, true).title, '4 jours de série');
    assert.match(streakCard(toPlay, true).message, /Un quiz aujourd’hui/);
    assert.match(streakCard(series(4), true).message, /C’est gagné/);
    const waiting = streakCard(series(3, { waiting: true, kept: false, rewarded: false }), true);
    assert.equal(waiting.action?.kind, 'keep');
    assert.match(waiting.message, /passer au 4e jour/);
    assert.equal(waiting.jokers, null);
  });

  it('arrêtée : une nouvelle boîte, et rien qui gronde', () => {
    const over = { lastDay: null, last: null, best: 12 };
    const long = streakCard(series(0, { ...over, ended: 12 }), true);
    assert.equal(long.title, 'Une nouvelle boîte');
    assert.match(
      long.message,
      /Ta série de 12 jours s’est arrêtée\. Ton record reste, tes capsules/,
    );
    assert.doesNotMatch(streakCard(series(0, { ...over, ended: 12 }), false).message, /capsule/);
    assert.doesNotMatch(streakCard(series(0, { ...over, ended: 2 }), true).message, /arrêtée/);
    assert.equal(streakCard(series(0, { ...over, best: 0 }), true).title, 'Ta première boîte');
  });

  it('les capsules fermées, rien n’en parle (D11)', () => {
    const texts = [guestCard(false, false), streakCard(series(0, { best: 0 }), false)];
    for (const { message } of texts) assert.doesNotMatch(message, /capsule/);
  });
});

describe('la pastille et le point', () => {
  it('le point part quand la journée est gagnée, ou quand la série attend (R33)', () => {
    assert.equal(streakWaitsForPlay(series(4, { lastDay: YESTERDAY })), true);
    assert.equal(streakWaitsForPlay(series(4)), false);
    assert.equal(streakWaitsForPlay(series(3, { lastDay: YESTERDAY, waiting: true })), false);
    assert.equal(playedToday(series(0, { lastDay: null })), false);
  });

  it('« Jouer » à zéro, le nombre ensuite', () => {
    assert.deepEqual(streakBadge(series(0, { lastDay: null })), {
      text: 'Jouer',
      done: false,
      label: 'Jouer aux quiz',
    });
    assert.equal(streakBadge(series(12)).text, '12');
    assert.equal(streakBadge(series(12)).label, '12 jours de série, c’est gagné pour aujourd’hui');
  });
});

describe('« Ta série », après un quiz', () => {
  it('ne se fête que pour la partie qui a gagné la journée (D7)', () => {
    assert.equal(isStreakRun(reply(series(4)), RUN), true);
    assert.equal(isStreakRun(reply(series(4)), 'une-autre'), false);
    assert.equal(isStreakRun({ open: true, member: false }, RUN), false);
    assert.equal(isStreakRun(null, RUN), false);
  });

  it('le 1er, le 2e, et un jour sans récompense', () => {
    assert.equal(streakStory(series(1, { jokers: 0 }), ALL).lead, 'Première bouchée !');
    const second = streakStory(series(2, { jokers: 0 }), ALL);
    assert.deepEqual([second.lead, second.text], ['Plus qu’un jour', 'avant ta première capsule.']);
    const fifth = streakStory(series(5), ALL);
    assert.deepEqual([fifth.lead, fifth.text], ['Plus que deux jours', 'avant ta capsule.']);
    assert.equal(streakStory(series(5), NOTHING).text, 'et la boîte est pleine.');
  });

  it('le 3e : garder son compte, puis la première capsule et le premier joker (D1)', () => {
    const waiting = streakStory(series(3, { waiting: true, rewarded: false, jokers: 0 }), ALL);
    assert.equal(waiting.lead, 'Trois jours !');
    assert.equal(waiting.capsule, false);
    const kept = streakStory(series(3, { jokerWon: true }), ALL);
    assert.deepEqual(
      kept.gains.map((gain) => gain.kind),
      ['capsule', 'joker'],
    );
    assert.equal(kept.capsule, true);
    const closed = streakStory(series(3, { jokerWon: true }), NOTHING);
    assert.deepEqual(
      closed.gains.map((gain) => gain.kind),
      ['joker'],
    );
    assert.equal(closed.capsule, false);
  });

  it('le 7e : la boîte, la capsule et le succès dans la même phrase', () => {
    const full = streakStory(series(7, { record: true }), ALL);
    assert.equal(full.lead, 'Boîte pleine !');
    assert.match(full.text ?? '', /une capsule, et le succès «\u00a0Boîte pleine\u00a0»/);
    assert.deepEqual(full.achievements, ['streak_seven']);
    assert.deepEqual(full.gains, []);
    // La deuxième fois, le succès est déjà là.
    const again = streakStory(series(7, { best: 20 }), ALL);
    assert.deepEqual(again.achievements, []);
    assert.equal(streakStory(series(14), NOTHING).text, 'Demain, tu en commences une autre.');
  });

  it('le 15e, le 30e, et trois jokers au plus', () => {
    const fifteenth = streakStory(series(15, { jokerWon: true, jokers: 2 }), ALL);
    assert.match(
      fifteenth.gains[0]?.detail ?? '',
      /Tu en as deux\. Le prochain arrive au 30e jour/,
    );
    const thirtieth = streakStory(series(30, { jokerWon: true, jokers: 3, record: true }), ALL);
    assert.match(thirtieth.gains[0]?.detail ?? '', /trois, le maximum/);
    assert.equal(thirtieth.gains[1]?.title, 'Un mois à table');
    assert.equal(thirtieth.capsule, true);
  });

  it('cent jours de suite : jamais une phrase vide, jamais « undefined »', () => {
    for (let n = 1; n <= 100; n += 1) {
      for (const gifts of [ALL, NOTHING]) {
        const jokerWon = n === 3 || n % 15 === 0;
        const story = streakStory(series(n, { jokerWon, record: true }), gifts);
        assert.ok(story.gains.length > 0 || (story.lead && story.text), `jour ${n}`);
        assert.doesNotMatch(JSON.stringify(story), /undefined|NaN/, `jour ${n}`);
      }
    }
  });

  it('ce que garder son compte débloque', () => {
    assert.equal(keepGains(true).length, 2);
    assert.deepEqual(
      keepGains(false).map((gain) => gain.kind),
      ['joker'],
    );
  });
});

describe('publishToast', () => {
  const edition = { source: 'edition', run: null } as const;

  it('seulement quand la publication a fait la journée', () => {
    assert.equal(
      publishToast(reply(series(5, { last: edition })), 'Le Bento du Nouvel An'),
      '5 jours de série : « Le Bento du Nouvel An » compte pour aujourd’hui.',
    );
    assert.equal(publishToast(reply(series(5)), 'Le Bento du Nouvel An'), null);
    assert.equal(publishToast(reply(series(5, { lastDay: YESTERDAY, last: edition })), 'X'), null);
    assert.equal(publishToast({ open: false }, 'X'), null);
  });

  it('le premier bento, après un quiz joué sans pseudo (D6)', () => {
    assert.match(publishToast(reply(series(1)), null) ?? '', /première bouchée/);
    assert.equal(publishToast(reply(series(1, { best: 8 })), null), null);
  });
});

describe('streakCapsules', () => {
  const now = Date.parse('2026-12-21T18:00:00Z');
  const capsule = (id: string, origin: string, achievementKey: string | null, hours: number) => ({
    id,
    origin,
    achievementKey,
    grantedAt: new Date(now - hours * 3_600_000).toISOString(),
  });

  it('la boîte et les succès de la série, du jour seulement, la plus récente d’abord', () => {
    const found = streakCapsules(
      [
        capsule('semaine', 'week', null, 1),
        capsule('succes', 'achievement', 'streak_seven', 2),
        capsule('autre', 'achievement', 'first_bento', 0),
        capsule('boite', 'streak', null, 1),
        capsule('vieille', 'streak', null, 30),
      ],
      now,
    );
    assert.deepEqual(
      found.map((c) => c.id),
      ['boite', 'succes'],
    );
  });
});

describe('jokerNotice', () => {
  it('hier, avant, plusieurs ; et plus rien une fois rejoué', () => {
    const base = { lastDay: '2026-12-19', jokers: 1 };
    const one = jokerNotice(series(12, { ...base, spent: [YESTERDAY] }));
    assert.equal(one?.title, 'Ton joker a servi hier');
    assert.match(one?.message ?? '', /restée à 12\u00a0jours\. Il t’en reste un\./);
    const two = jokerNotice(
      series(12, { lastDay: '2026-12-18', jokers: 0, spent: ['2026-12-19', YESTERDAY] }),
    );
    assert.equal(two?.title, 'Deux jokers ont servi');
    assert.match(two?.message ?? '', /Prochain joker au 15e jour/);
    assert.equal(jokerNotice(series(13, { spent: [YESTERDAY] })), null);
    assert.equal(jokerNotice(series(12)), null);
  });
});

describe('« Ma série »', () => {
  it('les prochaines récompenses, la plus proche d’abord, aujourd’hui compris', () => {
    const ahead = streakAhead(series(5), ALL);
    assert.deepEqual(
      ahead.map((row) => [row.kind, row.when]),
      [
        ['capsule', 'dans 2 jours'],
        ['achievement', 'dans 2 jours'],
        ['joker', 'dans 10 jours'],
      ],
    );
    const toPlay = streakAhead(series(6, { lastDay: YESTERDAY }), ALL);
    assert.equal(toPlay[0]?.when, 'aujourd’hui');
    assert.deepEqual(
      streakAhead(series(1, { jokers: 0 }), NOTHING).map((row) => [row.title, row.when]),
      [['Un joker', 'dans 2 jours']],
    );
    assert.equal(
      streakAhead(series(20, { jokers: 3 }), ALL).some((row) => row.kind === 'joker'),
      false,
    );
    assert.deepEqual(streakAhead(series(3, { waiting: true }), ALL), []);
  });

  it('un mois : le lundi d’abord, chaque état, et les mois où l’on peut aller', () => {
    const data = parseStreakMonth({
      open: true,
      month: '2026-12-01',
      since: '2026-11-28',
      played: ['2026-12-17', '2026-12-18'],
      jokers: ['2026-12-19'],
      protected: [YESTERDAY],
    });
    assert.ok(data);
    const month = streakCalendar(data, TODAY);
    assert.equal(month.title, 'Décembre');
    assert.equal(month.total, '2 jours joués');
    assert.equal(month.lead, 1);
    assert.equal(month.cells.length, 31);
    assert.deepEqual(
      [16, 17, 18, 19, 20, 21].map((index) => month.cells[index]?.state),
      ['played', 'played', 'joker', 'protected', 'none', 'future'],
    );
    assert.equal(month.cells[0]?.label, '1er décembre, pas joué');
    assert.equal(month.previous, '2026-11-01');
    assert.equal(month.next, null);
    const before = streakCalendar({ ...data, month: '2026-11-01', played: [] }, '2027-01-04');
    assert.equal(before.title, 'Novembre 2026');
    assert.equal(before.total, 'Aucun jour joué');
    assert.equal(before.previous, null);
    assert.equal(before.next, '2026-12-01');
    assert.equal(parseStreakMonth({ open: false }), null);
  });

  it('monthStart passe les années et les mois courts', () => {
    assert.equal(monthStart('2027-01-31', -1), '2026-12-01');
    assert.equal(monthStart('2026-12-31', 1), '2027-01-01');
    assert.equal(monthStart('2028-03-31', -1), '2028-02-01');
  });
});

describe('le profil (D8)', () => {
  it('rien sous trois jours de record, jamais « 0 jour »', () => {
    assert.equal(parseAccountStreak([]), null);
    assert.equal(parseAccountStreak([{ streak: 2, best: 2 }]), null);
    const past = parseAccountStreak([{ streak: 0, best: 12 }]);
    assert.ok(past);
    assert.equal(profileStreak(past, false).title, 'Record : 12 jours de série');
    assert.equal(profileStreak({ streak: 5, best: 12 }, false).detail, 'Son record : 12 jours');
    assert.equal(profileStreak({ streak: 12, best: 12 }, true).detail, 'C’est ton record');
  });
});

describe('les mots', () => {
  it('au singulier, au pluriel', () => {
    assert.deepEqual([0, 1, 3].map(jokersLabel), ['Aucun joker', '1 joker', '3 jokers']);
  });
});
