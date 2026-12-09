import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, it } from 'node:test';
import {
  isAchievementCounter,
  isAchievementPopy,
  isAchievementTint,
} from '@bento-pop/supabase-mobile/bento';
import { popyTint } from '@/design/brand/popy-tint';
import type { AchievementProgressRow, AchievementRow, NotificationRow } from '@/supabase/types';
import {
  ACHIEVEMENTS,
  ACHIEVEMENT_KEYS,
  CODE_CATALOGUE,
  PROFILE_MEDAL_CAP,
  achievementAccessibilityLabel,
  achievementGesture,
  achievementProgress,
  achievementProgressText,
  achievementSection,
  achievementSpokenProgress,
  allAchievementGroups,
  tallyAccessibilityLabel,
  achievementLookup,
  achievementTally,
  achievementViews,
  codeAchievementLookup,
  isCounted,
  nearestLocked,
  parseCatalogue,
  profileMedals,
  progressShare,
  tallyLabel,
  type AchievementCatalogue,
  type AchievementView,
  type CatalogueAchievement,
} from './achievements';
import {
  CELEBRATION_WINDOW_MS,
  celebratedStorageKey,
  freshUnlocks,
  parseCelebrated,
  pendingUnlocks,
} from './achievement-celebration';
import { toNotification } from './notifications';

/**
 * Les données des succès du chantier 42 (§8.1 de
 * `docs/UX-42-SUCCES-VISIBLES.md`), sans réseau ni React : le catalogue lu et
 * vérifié, son repli sur celui du code (D12), les médailles d'un compte et
 * leur progression, « N sur M », les plus proches, le lecteur d'écran et
 * Notifs.
 *
 * **Les onze succès de la migration** servent de catalogue : ils sont lus
 * dans le SQL, comme le catalogue du 27 l'était, pour qu'un texte changé en
 * base ne laisse pas les tests sur une copie périmée.
 */

const MIGRATION = join(
  __dirname,
  '..',
  '..',
  'supabase',
  'migrations',
  '20261207200000_succes_en_base.sql',
);

/** Les onze lignes semées par la migration : clé, compteur, seuil, titre, Popy, teinte, place. */
function seededRows(): Record<string, unknown>[] {
  const sql = readFileSync(MIGRATION, 'utf8');
  const values = sql.slice(sql.indexOf('insert into public.achievements'));
  const tuple =
    /\(\s*'([a-z_]+)',\s*'([a-z_]+)',\s*(\d+),\s*'((?:[^']|'')*)',\s*'((?:[^']|'')*)',\s*'((?:[^']|'')*)',\s*'((?:[^']|'')*)',\s*'(?:[^']|'')*',\s*'(?:[^']|'')*',\s*'([a-z-]+)',\s*'([a-z]+)',\s*(\d+)\)/g;
  return [...values.matchAll(tuple)].map((m) => ({
    key: m[1],
    counter: m[2],
    threshold: Number(m[3]),
    title: m[4],
    rule: m[5],
    reward: m[6],
    tip: m[7],
    popy: m[8],
    tint: m[9],
    position: Number(m[10]),
    active: true,
  }));
}

const SEEDED = seededRows();
const BASE: AchievementCatalogue = { source: 'base', items: parseCatalogue(SEEDED) };

const byKey = (key: string): CatalogueAchievement => {
  const found = BASE.items.find((a) => a.key === key);
  assert.ok(found, key);
  return found;
};

const at = (day: number) => `2026-11-${String(day).padStart(2, '0')}T12:00:00.000Z`;
const got = (...keys: string[]): AchievementRow[] =>
  keys.map((key, i) => ({ key, unlocked_at: at(i + 1) }));
const progress = (
  values: Partial<Record<AchievementProgressRow['counter'], number>>,
): AchievementProgressRow[] =>
  Object.entries(values).map(([counter, value]) => ({ counter, value }) as AchievementProgressRow);

describe('les onze de la migration', () => {
  it('sont lus dans le SQL, dans l’ordre, avec des compteurs, des Popys et des teintes connus', () => {
    assert.equal(SEEDED.length, 11);
    assert.deepEqual(
      BASE.items.map((a) => a.key),
      [
        'first_bento',
        'three_bentos',
        'same_item_ten',
        'first_item',
        'five_items',
        'ten_items',
        'first_follower',
        'ten_followers',
        'ten_comments',
        'five_edition_bentos',
        'one_year',
      ],
    );
    for (const row of SEEDED) {
      assert.ok(isAchievementCounter(row.counter), String(row.key));
      assert.ok(isAchievementPopy(row.popy), String(row.key));
      assert.ok(isAchievementTint(row.tint), String(row.key));
    }
    // Les douze couples Popy et teinte du design sont tous différents (D20 de la roadmap).
    assert.equal(new Set(BASE.items.map((a) => `${a.popy}/${a.tint}`)).size, BASE.items.length);
  });
});

describe('le catalogue du code, le repli de la 2.0.0 (D12)', () => {
  it('les huit, dans leur ordre, avec le compteur et le seuil que la migration leur donne', () => {
    assert.equal(CODE_CATALOGUE.source, 'code');
    assert.deepEqual(
      CODE_CATALOGUE.items.map((a) => a.key),
      [...ACHIEVEMENT_KEYS],
    );
    for (const a of CODE_CATALOGUE.items) {
      const seeded = byKey(a.key);
      assert.equal(a.counter, seeded.counter, a.key);
      assert.equal(a.threshold, seeded.threshold, a.key);
      assert.equal(a.title, seeded.title, a.key);
    }
  });

  it('les Popys, les teintes et la phrase de la 2.0.0', () => {
    for (const a of CODE_CATALOGUE.items) {
      const meta = ACHIEVEMENTS[a.key as keyof typeof ACHIEVEMENTS];
      assert.equal(a.popy, meta.popy, a.key);
      assert.equal(a.tint, popyTint(meta.popy), a.key);
      assert.equal(a.reward, meta.rule, a.key);
      assert.equal(a.active, true, a.key);
    }
  });
});

describe('parseCatalogue : ce qui vient du réseau', () => {
  const good = {
    key: 'bavard',
    counter: 'comments',
    threshold: 3,
    title: 'Bavard',
    popy: 'nani',
    tint: 'ramune',
    position: 5,
  };

  it('garde une ligne juste telle quelle', () => {
    assert.deepEqual(
      parseCatalogue([{ ...good, rule: 'r', reward: 'w', tip: 't', active: false }]),
      [{ ...good, rule: 'r', reward: 'w', tip: 't', active: false }],
    );
  });

  it('saute une ligne sans clé, sans titre ou sans seuil entier, et une clé en double', () => {
    const rows = parseCatalogue([
      { ...good, key: '' },
      { ...good, key: 'sans_titre', title: '  ' },
      { ...good, key: 'zero', threshold: 0 },
      { ...good, key: 'demi', threshold: 2.5 },
      { ...good, key: 'texte', threshold: '3' },
      null,
      'nawak',
      good,
      { ...good, title: 'Doublon' },
    ]);
    assert.deepEqual(
      rows.map((r) => [r.key, r.title]),
      [['bavard', 'Bavard']],
    );
  });

  it('un compteur inconnu devient `null` ; une Popy ou une teinte inconnues, celles de Premier bento', () => {
    const [row] = parseCatalogue([
      { ...good, counter: 'boxes_completed', popy: 'licorne', tint: 'matcha' },
    ]);
    assert.equal(row?.counter, null);
    assert.equal(row?.popy, 'content');
    assert.equal(row?.tint, 'yolk');
  });

  it('range par place, puis par clé ; rien de lisible, une liste vide', () => {
    const rows = parseCatalogue([
      { ...good, key: 'c', position: 20 },
      { ...good, key: 'b', position: 10 },
      { ...good, key: 'a', position: 20 },
    ]);
    assert.deepEqual(
      rows.map((r) => r.key),
      ['b', 'a', 'c'],
    );
    for (const data of [null, undefined, {}, 'x', 3]) assert.deepEqual(parseCatalogue(data), []);
  });
});

describe('achievementLookup : nommer un succès par sa clé', () => {
  it('le catalogue de la base d’abord, même pour un succès créé après la mise à jour', () => {
    const lookup = achievementLookup(BASE);
    assert.equal(lookup('ten_comments')?.title, 'Commentateur');
    // Éclaireur change de Popy à la migration (D20 de la roadmap).
    assert.equal(lookup('five_items')?.popy, 'intello');
    assert.equal(lookup('five_items')?.tint, 'wasabi');
  });

  it('celui du code en attendant, ou pour une clé que la base ne rend plus', () => {
    assert.equal(achievementLookup(null)('five_items')?.popy, 'nani');
    assert.equal(
      achievementLookup({ source: 'base', items: [] })('first_bento')?.title,
      'Premier bento',
    );
    assert.equal(codeAchievementLookup('ten_comments'), null);
    assert.equal(achievementLookup(BASE)('inconnu'), null);
  });
});

describe('achievementViews : les médailles d’un compte', () => {
  it('son profil : ses obtenus, puis ceux à débloquer, chacun dans l’ordre du back-office (b01)', () => {
    const views = achievementViews({
      catalogue: BASE,
      unlocked: got('first_follower', 'first_bento'),
      progress: progress({ bentos_published: 1, followers: 2, comments: 7, account_days: 41 }),
      isOwn: true,
    });
    assert.equal(views.length, 11);
    assert.deepEqual(
      views.slice(0, 3).map((v) => v.key),
      ['first_bento', 'first_follower', 'three_bentos'],
    );
    assert.equal(views[0]?.unlockedAt, at(2));
    assert.equal(views[2]?.unlockedAt, null);
    const value = (key: string) => views.find((v) => v.key === key)?.value;
    assert.equal(value('three_bentos'), 1);
    assert.equal(value('ten_comments'), 7);
    assert.equal(value('one_year'), 41);
    // Un compteur sans ligne vaut zéro.
    assert.equal(value('five_items'), 0);
  });

  it('la progression pas encore lue, ou la fonction absente : pas de valeur', () => {
    for (const p of [undefined, null]) {
      const views = achievementViews({ catalogue: BASE, unlocked: [], progress: p, isOwn: true });
      assert.ok(views.every((v) => v.value === null));
    }
  });

  it('le profil d’un autre : ses obtenus seuls, sans progression (b04)', () => {
    const views = achievementViews({
      catalogue: BASE,
      unlocked: got('ten_comments', 'first_bento'),
      progress: progress({ comments: 10 }),
      isOwn: false,
    });
    assert.deepEqual(
      views.map((v) => [v.key, v.value]),
      [
        ['first_bento', null],
        ['ten_comments', null],
      ],
    );
  });

  it('un succès désactivé : montré à qui l’a, à personne d’autre (D8)', () => {
    const catalogue: AchievementCatalogue = {
      source: 'base',
      items: BASE.items.map((a) => (a.key === 'ten_comments' ? { ...a, active: false } : a)),
    };
    const has = achievementViews({ catalogue, unlocked: got('ten_comments'), isOwn: true });
    assert.equal(has[0]?.key, 'ten_comments');
    const hasNot = achievementViews({ catalogue, unlocked: [], isOwn: true });
    assert.ok(!hasNot.some((v) => v.key === 'ten_comments'));
    assert.equal(hasNot.length, 10);
  });

  it('avec le catalogue du code, comme la 2.0.0 : ses obtenus seuls, sur son profil aussi', () => {
    const views = achievementViews({
      catalogue: CODE_CATALOGUE,
      unlocked: got('ten_comments', 'five_items'),
      progress: null,
      isOwn: true,
    });
    assert.deepEqual(
      views.map((v) => v.key),
      ['five_items'],
    );
  });

  it('interrupteur éteint, le catalogue est vide : rien, même obtenu', () => {
    const views = achievementViews({
      catalogue: { source: 'base', items: [] },
      unlocked: got('first_bento'),
      isOwn: true,
    });
    assert.deepEqual(views, []);
  });

  it('une clé obtenue deux fois garde sa première date', () => {
    const views = achievementViews({
      catalogue: BASE,
      unlocked: [
        { key: 'first_bento', unlocked_at: at(3) },
        { key: 'first_bento', unlocked_at: at(9) },
      ],
      isOwn: false,
    });
    assert.deepEqual(
      views.map((v) => v.unlockedAt),
      [at(3)],
    );
  });
});

describe('« N sur M » (b04, D8)', () => {
  it('ses obtenus, sur les actifs plus les inactifs qu’il a', () => {
    const catalogue: AchievementCatalogue = {
      source: 'base',
      items: BASE.items.map((a) =>
        a.key === 'ten_comments' || a.key === 'one_year' ? { ...a, active: false } : a,
      ),
    };
    const tally = achievementTally(
      catalogue,
      got('first_bento', 'ten_comments', 'first_item', 'first_follower'),
    );
    assert.deepEqual(tally, { unlocked: 4, total: 10 });
    assert.equal(tally && tallyLabel(tally), '4 sur 10');
  });

  it('les onze, rien d’obtenu : « 0 sur 11 » ; le catalogue du code ne compte pas', () => {
    assert.deepEqual(achievementTally(BASE, []), { unlocked: 0, total: 11 });
    assert.equal(achievementTally(CODE_CATALOGUE, got('first_bento')), null);
  });
});

/** Une médaille à débloquer, pour les tests de l'ordre. */
const locked = (
  key: string,
  threshold: number,
  value: number | null,
  position: number,
): AchievementView => ({
  key,
  counter: 'items_validated',
  threshold,
  title: key,
  rule: '',
  reward: '',
  tip: '',
  popy: 'content',
  tint: 'yolk',
  position,
  active: true,
  unlockedAt: null,
  value,
});

describe('la progression', () => {
  it('se compte : un compteur connu et plus d’un pas (« Se compte » du design)', () => {
    assert.equal(isCounted(byKey('first_bento')), false);
    assert.equal(isCounted(byKey('first_item')), false);
    assert.equal(isCounted(byKey('five_items')), true);
    assert.equal(isCounted(byKey('one_year')), true);
    assert.equal(isCounted({ counter: null, threshold: 5 }), false);
  });

  it('la part faite, bornée de 0 à 1', () => {
    assert.equal(progressShare(locked('a', 5, 3, 1)), 0.6);
    assert.equal(progressShare(locked('a', 5, 9, 1)), 1);
    assert.equal(progressShare(locked('a', 5, null, 1)), null);
    assert.equal(progressShare(locked('a', 1, 0, 1)), null);
  });
});

describe('les trois plus proches (b10)', () => {
  it('4/5 avant 8/10 avant 23/30, puis ce qui ne se compte pas', () => {
    const views = [
      locked('premier', 1, 0, 1),
      locked('vingt_trois', 30, 23, 2),
      locked('huit', 10, 8, 3),
      locked('quatre', 5, 4, 4),
      locked('sans', 5, null, 5),
    ];
    assert.deepEqual(
      nearestLocked(views, 5).map((v) => v.key),
      ['quatre', 'huit', 'vingt_trois', 'premier', 'sans'],
    );
    assert.deepEqual(
      nearestLocked(views).map((v) => v.key),
      ['quatre', 'huit', 'vingt_trois'],
    );
  });

  it('à part égale, le moins qui reste ; à égalité encore, l’ordre du back-office', () => {
    const views = [locked('b', 10, 5, 2), locked('a', 2, 1, 3), locked('c', 2, 1, 1)];
    assert.deepEqual(
      nearestLocked(views).map((v) => v.key),
      ['c', 'a', 'b'],
    );
  });

  it('jamais un obtenu', () => {
    const views = [{ ...locked('fait', 5, 5, 1), unlockedAt: at(1) }, locked('reste', 5, 1, 2)];
    assert.deepEqual(
      nearestLocked(views).map((v) => v.key),
      ['reste'],
    );
  });
});

describe('son profil, resserré au-delà de 15 (b10, D23 de la roadmap)', () => {
  const many = (n: number, obtained: number): AchievementView[] =>
    Array.from({ length: n }, (_, i) => ({
      ...locked(`s${i}`, 10, i % 10, i),
      unlockedAt: i < obtained ? at(1) : null,
    }));

  it('jusqu’à 15, tout', () => {
    const { medals, total, collapsed } = profileMedals(many(PROFILE_MEDAL_CAP, 2));
    assert.equal(medals.length, 15);
    assert.equal(total, 15);
    assert.equal(collapsed, false);
  });

  it('au-delà, ses obtenus et les trois plus proches, et le total pour « Voir les 18 succès »', () => {
    const { medals, total, collapsed } = profileMedals(many(18, 4));
    assert.equal(total, 18);
    assert.equal(collapsed, true);
    assert.deepEqual(
      medals.map((v) => v.key),
      ['s0', 's1', 's2', 's3', 's9', 's8', 's7'],
    );
  });
});

describe('le lecteur d’écran (D9, §5)', () => {
  it('« Éclaireur, à débloquer, 3 sur 5 items validés »', () => {
    const view: AchievementView = { ...byKey('five_items'), unlockedAt: null, value: 3 };
    assert.equal(
      achievementAccessibilityLabel(view),
      'Éclaireur, à débloquer, 3 sur 5 items validés',
    );
  });

  it('l’ancienneté en jours, une valeur au-delà du seuil bornée', () => {
    assert.equal(
      achievementAccessibilityLabel({ ...byKey('one_year'), unlockedAt: null, value: 41 }),
      'Ancien, à débloquer, 41 sur 365 jours',
    );
    assert.equal(
      achievementAccessibilityLabel({ ...byKey('ten_comments'), unlockedAt: null, value: 14 }),
      'Commentateur, à débloquer, 10 sur 10 commentaires',
    );
  });

  it('un obtenu ; un succès qui ne se compte pas, ou sans progression lue', () => {
    assert.equal(
      achievementAccessibilityLabel({ ...byKey('first_bento'), unlockedAt: at(1), value: 1 }),
      'Premier bento, obtenu',
    );
    assert.equal(
      achievementAccessibilityLabel({ ...byKey('first_bento'), unlockedAt: null, value: 0 }),
      'Premier bento, à débloquer',
    );
    assert.equal(
      achievementAccessibilityLabel({ ...byKey('five_items'), unlockedAt: null, value: null }),
      'Éclaireur, à débloquer',
    );
  });
});

describe('Notifs nomme tout succès du catalogue (§8.1)', () => {
  const viewer = { id: 'f0e1d2c3-b4a5-4968-8776-655443322110', pseudo: 'alice' };
  const row = (detail: string): NotificationRow => ({
    kind: 'achievement',
    group_key: `achievement:${detail}`,
    is_new: true,
    latest_at: '2026-12-07T10:00:00.000Z',
    events: 1,
    actors: 0,
    actor_pseudos: [],
    actor_avatar: null,
    bento_id: null,
    bento_slug: null,
    bento_primary: null,
    edition_title: null,
    owner_pseudo: null,
    item_id: null,
    kept_item_id: null,
    item_status: null,
    item_titles: [],
    detail,
  });
  const lookup = achievementLookup(BASE);

  it('un succès créé après la mise à jour : son nom, sa Popy sur sa teinte, sa feuille', () => {
    const n = toNotification(row('ten_comments'), viewer, lookup);
    assert.equal(n.text, 'Succès débloqué : Commentateur');
    assert.deepEqual(n.avatar, { kind: 'achievement', popy: 'nani', tint: 'ramune' });
    assert.deepEqual(n.target, {
      kind: 'achievement',
      key: 'ten_comments',
      unlockedAt: '2026-12-07T10:00:00.000Z',
    });
  });

  it('un succès créé au back-office, que le code ne connaît pas', () => {
    const bavard: CatalogueAchievement = {
      ...byKey('ten_comments'),
      key: 'bavard',
      title: 'Bavard',
      threshold: 3,
    };
    const n = toNotification(
      row('bavard'),
      viewer,
      achievementLookup({ source: 'base', items: [bavard] }),
    );
    assert.equal(n.text, 'Succès débloqué : Bavard');
    assert.equal(n.target?.kind, 'achievement');
  });

  it('la Popy et la teinte de la base, pas celles du code', () => {
    assert.deepEqual(toNotification(row('five_items'), viewer, lookup).avatar, {
      kind: 'achievement',
      popy: 'intello',
      tint: 'wasabi',
    });
  });

  it('une clé inconnue partout : sans nom, vers sa page, comme la 2.0.0', () => {
    const n = toNotification(row('collectionneur'), viewer, lookup);
    assert.equal(n.text, 'Nouveau succès débloqué');
    assert.deepEqual(n.avatar, { kind: 'team' });
    assert.deepEqual(n.target, { kind: 'page', href: '/u/alice' });
  });
});

// ─── Lot 4 : les écrans (§8.2) ───────────────────────────────────────────

/** Ses médailles, comme son profil les reçoit : ses obtenus, sa progression. */
const ownViews = (keys: string[], values: Parameters<typeof progress>[0] = {}): AchievementView[] =>
  achievementViews({
    catalogue: BASE,
    unlocked: got(...keys),
    progress: progress(values),
    isOwn: true,
  });

describe('la section « Succès » de son profil (b01, b09, b10)', () => {
  it('b01 : « Obtenus », puis « À débloquer », et « 5 sur 11 »', () => {
    const views = ownViews(
      ['first_bento', 'three_bentos', 'first_item', 'first_follower', 'ten_comments'],
      {
        items_validated: 3,
      },
    );
    const model = achievementSection({
      views,
      tally: achievementTally(
        BASE,
        got('first_bento', 'three_bentos', 'first_item', 'first_follower', 'ten_comments'),
      ),
      isOwn: true,
      source: 'base',
    });
    assert.ok(model);
    assert.deepEqual(model.tally, { unlocked: 5, total: 11 });
    assert.equal(model.hint, null);
    assert.equal(model.seeAll, null);
    assert.deepEqual(
      model.groups.map((g) => [g.title, g.items.length]),
      [
        ['Obtenus', 5],
        ['À débloquer', 6],
      ],
    );
  });

  it('b09 : rien d’obtenu, une phrase pour le premier, la liste sans intitulé', () => {
    const model = achievementSection({
      views: ownViews([]),
      tally: { unlocked: 0, total: 11 },
      isOwn: true,
      source: 'base',
    });
    assert.ok(model);
    assert.equal(model.hint, 'Publie ton bento pour débloquer le premier.');
    assert.deepEqual(
      model.groups.map((g) => [g.title, g.items.length]),
      [[null, 11]],
    );
    assert.equal(model.groups[0]?.items[0]?.key, 'first_bento');
  });

  it('b10 : au-delà de 15, ses obtenus sans intitulé, « Les plus proches », « Voir les 18 succès »', () => {
    const extra = Array.from({ length: 7 }, (_, i) => ({
      ...byKey('ten_comments'),
      key: `extra_${i}`,
      position: 200 + i,
    }));
    const catalogue: AchievementCatalogue = { source: 'base', items: [...BASE.items, ...extra] };
    const views = achievementViews({
      catalogue,
      unlocked: got('first_bento', 'first_item'),
      progress: progress({ items_validated: 4, followers: 8, comments: 2 }),
      isOwn: true,
    });
    const model = achievementSection({
      views,
      tally: { unlocked: 2, total: 18 },
      isOwn: true,
      source: 'base',
    });
    assert.ok(model);
    assert.equal(model.seeAll, 18);
    assert.deepEqual(
      model.groups.map((g) => [g.title, g.items.map((v) => v.key)]),
      [
        [null, ['first_bento', 'first_item']],
        ['Les plus proches', ['five_items', 'ten_followers', 'ten_items']],
      ],
    );
  });

  it('l’écran poussé montre tout : « Obtenus », puis « À débloquer »', () => {
    const groups = allAchievementGroups(ownViews(['first_bento']));
    assert.deepEqual(
      groups.map((g) => [g.title, g.items.length]),
      [
        ['Obtenus', 1],
        ['À débloquer', 10],
      ],
    );
    assert.deepEqual(
      allAchievementGroups(ownViews([])).map((g) => g.title),
      ['À débloquer'],
    );
  });

  it('interrupteur éteint, catalogue vide : pas de section', () => {
    assert.equal(
      achievementSection({
        views: [],
        tally: { unlocked: 0, total: 0 },
        isOwn: true,
        source: 'base',
      }),
      null,
    );
  });
});

describe('la section sur le profil d’un autre (b04) et sans la base migrée (D12)', () => {
  it('b04 : ses obtenus sous « Obtenus », et « 4 sur 11 »', () => {
    const rows = got('first_bento', 'three_bentos', 'first_follower', 'ten_followers');
    const views = achievementViews({ catalogue: BASE, unlocked: rows, isOwn: false });
    const model = achievementSection({
      views,
      tally: achievementTally(BASE, rows),
      isOwn: false,
      source: 'base',
    });
    assert.ok(model);
    assert.deepEqual(
      model.groups.map((g) => [g.title, g.items.length]),
      [['Obtenus', 4]],
    );
    assert.equal(model.tally && tallyLabel(model.tally), '4 sur 11');
    assert.equal(model.tally && tallyAccessibilityLabel(model.tally), '4 sur 11 obtenus');
  });

  it('rien d’obtenu chez un autre : pas de section (D11 du 27)', () => {
    const views = achievementViews({ catalogue: BASE, unlocked: [], isOwn: false });
    assert.equal(
      achievementSection({
        views,
        tally: { unlocked: 0, total: 11 },
        isOwn: false,
        source: 'base',
      }),
      null,
    );
  });

  it('le catalogue du code : ses obtenus, sans intitulé ni compte, sur son profil aussi', () => {
    const views = achievementViews({
      catalogue: CODE_CATALOGUE,
      unlocked: got('first_bento'),
      isOwn: true,
    });
    const model = achievementSection({ views, tally: null, isOwn: true, source: 'code' });
    assert.ok(model);
    assert.deepEqual(
      model.groups.map((g) => [g.title, g.items.length]),
      [[null, 1]],
    );
    assert.equal(model.tally, null);
    assert.equal(model.hint, null);
    const none = achievementViews({ catalogue: CODE_CATALOGUE, unlocked: [], isOwn: true });
    assert.equal(
      achievementSection({ views: none, tally: null, isOwn: true, source: 'code' }),
      null,
    );
  });
});

describe('une médaille à débloquer et sa feuille (b01, b03)', () => {
  it('la progression « 3/5 », bornée ; rien pour un obtenu, un succès d’un seul geste, ou sans valeur', () => {
    assert.deepEqual(achievementProgress({ ...byKey('five_items'), unlockedAt: null, value: 3 }), {
      value: 3,
      total: 5,
    });
    assert.deepEqual(
      achievementProgress({ ...byKey('ten_comments'), unlockedAt: null, value: 14 }),
      { value: 10, total: 10 },
    );
    assert.equal(
      achievementProgress({ ...byKey('five_items'), unlockedAt: at(1), value: 5 }),
      null,
    );
    assert.equal(
      achievementProgress({ ...byKey('first_bento'), unlockedAt: null, value: 0 }),
      null,
    );
    assert.equal(
      achievementProgress({ ...byKey('five_items'), unlockedAt: null, value: null }),
      null,
    );
  });

  it('« 3 / 5 items validés » dans la feuille, « 41/365 » pour l’ancienneté', () => {
    assert.equal(
      achievementProgressText({ ...byKey('five_items'), unlockedAt: null, value: 3 }),
      '3 / 5 items validés',
    );
    assert.equal(
      achievementProgressText({ ...byKey('one_year'), unlockedAt: null, value: 41 }),
      '41/365',
    );
    assert.equal(
      achievementSpokenProgress({ ...byKey('one_year'), unlockedAt: null, value: 41 }),
      '41 sur 365 jours',
    );
  });

  it('le bouton suit le compteur ; aucun pour l’ancienneté ni un compteur inconnu (§8.2)', () => {
    assert.deepEqual(achievementGesture('bentos_published'), {
      kind: 'compose',
      label: 'Composer un bento',
    });
    assert.deepEqual(achievementGesture('edition_bentos_published'), {
      kind: 'compose',
      label: 'Composer un bento',
    });
    assert.deepEqual(achievementGesture('same_item_bentos'), {
      kind: 'compose',
      label: 'Composer un bento',
    });
    assert.deepEqual(achievementGesture('items_validated'), {
      kind: 'propose',
      label: 'Proposer un item',
    });
    assert.deepEqual(achievementGesture('followers'), {
      kind: 'share',
      label: 'Partager mon bento',
    });
    assert.deepEqual(achievementGesture('comments'), { kind: 'table', label: 'Voir La table' });
    assert.equal(achievementGesture('account_days'), null);
    assert.equal(achievementGesture(null), null);
  });
});

describe('la fête d’un succès (b05)', () => {
  const NOW = Date.parse('2026-12-08T10:00:00.000Z');
  const ago = (ms: number) => new Date(NOW - ms).toISOString();
  const lookup = achievementLookup(BASE);

  it('ce qui vient d’arriver et n’est pas encore fêté, dans l’ordre du back-office', () => {
    const fresh = freshUnlocks({
      rows: [
        { key: 'ten_comments', unlocked_at: ago(5_000) },
        { key: 'first_bento', unlocked_at: ago(10_000) },
        { key: 'first_item', unlocked_at: ago(CELEBRATION_WINDOW_MS) },
        { key: 'three_bentos', unlocked_at: ago(1_000) },
      ],
      celebrated: new Set(['three_bentos']),
      now: NOW,
      lookup,
    });
    assert.deepEqual(
      fresh.map((a) => a.key),
      ['first_bento', 'ten_comments'],
    );
  });

  it('Collectionneur se fête à l’ouverture de sa boîte, quel que soit son âge (43, v08)', () => {
    const pending = pendingUnlocks({
      rows: [
        { key: 'ten_comments', unlocked_at: ago(1_000) },
        { key: 'first_bento', unlocked_at: ago(7 * 24 * 3_600_000) },
        { key: 'three_bentos', unlocked_at: ago(1_000) },
      ],
      celebrated: new Set(['three_bentos']),
      keys: ['first_bento', 'three_bentos', 'inconnu'],
      lookup,
    });
    assert.deepEqual(
      pending.map((a) => a.key),
      ['first_bento'],
    );
  });

  it('une date à venir compte, une date illisible ou une clé inconnue jamais', () => {
    const fresh = freshUnlocks({
      rows: [
        { key: 'first_bento', unlocked_at: new Date(NOW + 30_000).toISOString() },
        { key: 'five_items', unlocked_at: 'nawak' },
        { key: 'inconnu', unlocked_at: ago(1_000) },
      ],
      celebrated: new Set(),
      now: NOW,
      lookup,
    });
    assert.deepEqual(
      fresh.map((a) => a.key),
      ['first_bento'],
    );
  });

  it('ce que ce téléphone a fêté se relit, même abîmé', () => {
    assert.deepEqual(
      [...parseCelebrated('["first_bento","ten_comments",3]')],
      ['first_bento', 'ten_comments'],
    );
    assert.deepEqual([...parseCelebrated('nawak')], []);
    assert.deepEqual([...parseCelebrated('{"a":1}')], []);
    assert.deepEqual([...parseCelebrated(null)], []);
    assert.equal(celebratedStorageKey('u1'), 'bento:succes-fetes:u1');
  });
});
