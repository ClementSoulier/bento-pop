import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  attachTelemetry,
  buildOrphanRows,
  buildUserRows,
  countRecentWebVisits,
  computeFunnel,
  filterUsers,
  funnelShare,
  type AuthAccount,
  type BentoRow,
  type ProfileRow,
} from './user-funnel';

const account = (id: string, createdAt = '2026-01-01T00:00:00Z'): AuthAccount => ({
  id,
  createdAt,
});

const profile = (id: string, over: Partial<ProfileRow> = {}): ProfileRow => ({
  id,
  pseudo: `p${id}`,
  display_name: null,
  kind: 'member',
  created_at: '2026-01-01T00:00:00Z',
  last_seen_at: null,
  platform: null,
  app_version: null,
  ...over,
});

let compteur = 0;
const bento = (userId: string, over: Partial<BentoRow> = {}): BentoRow => ({
  id: `b-${(compteur += 1)}`,
  user_id: userId,
  slug: 'mon-bento',
  is_primary: true,
  published_at: null,
  is_featured: false,
  slots: 0,
  ...over,
});

/** Un bento secondaire du même compte : slug distinct, non principal. */
const secondaire = (userId: string, over: Partial<BentoRow> = {}): BentoRow =>
  bento(userId, { slug: `hebdo-${compteur}`, is_primary: false, ...over });

describe('computeFunnel', () => {
  /**
   * Les chiffres réels du 12 septembre 2026, qui ont motivé cet écran :
   * 106 installations, 70 profils, 56 bentos, 26 publiés. Ce test fige la
   * forme du calcul sur un jeu réduit mais de même nature.
   */
  it('sépare installations, membres, bentos commencés et publiés', () => {
    const accounts = [account('a'), account('b'), account('c'), account('d')];
    const profiles = [profile('a'), profile('b'), profile('c')];
    const bentos = [bento('a', { published_at: '2026-02-01T00:00:00Z' }), bento('b')];

    assert.deepEqual(computeFunnel(accounts, profiles, bentos), {
      installs: 4,
      members: 3,
      started: 2,
      published: 1,
      editorial: 0,
      orphans: 1,
    });
  });

  /**
   * Le point qui compte : un profil éditorial n'a pas installé l'app et son
   * bento a été composé par l'équipe. Le compter fausserait le seul chiffre
   * qui sert à juger l'adoption.
   */
  it('exclut les profils éditoriaux de tous les compteurs d\'usage', () => {
    const accounts = [account('a')];
    const profiles = [profile('a'), profile('edito', { kind: 'editorial' })];
    const bentos = [
      bento('a', { published_at: '2026-02-01T00:00:00Z' }),
      bento('edito', { published_at: '2026-02-02T00:00:00Z', is_featured: true }),
    ];

    const f = computeFunnel(accounts, profiles, bentos);
    assert.equal(f.installs, 1, 'un profil éditorial ne crée pas d\'installation');
    assert.equal(f.members, 1);
    assert.equal(f.started, 1, 'le bento éditorial ne compte pas comme commencé');
    assert.equal(f.published, 1, 'ni comme publié');
    assert.equal(f.editorial, 1, 'il a son propre compteur');
    assert.equal(f.orphans, 0, 'et ne compte pas comme installation sans pseudo');
  });

  it('compte les installations sans profil', () => {
    const accounts = [account('a'), account('b'), account('c')];
    assert.equal(computeFunnel(accounts, [profile('a')], []).orphans, 2);
  });

  it('ne jette pas sur une base vide', () => {
    assert.deepEqual(computeFunnel([], [], []), {
      installs: 0,
      members: 0,
      started: 0,
      published: 0,
      editorial: 0,
      orphans: 0,
    });
  });

  /**
   * Un profil sans compte d'authentification qui n'est pas éditorial est un
   * état anormal, produit par une suppression faite hors du back-office.
   * Le calcul ne doit pas le nier : il reste un membre, et il apparaîtra
   * dans la liste sans compte, ce qui est exactement le signal recherché.
   */
  it('compte un membre orphelin de compte comme membre', () => {
    const f = computeFunnel([], [profile('perdu')], []);
    assert.equal(f.members, 1);
    assert.equal(f.installs, 0);
  });
});

describe('funnelShare', () => {
  it('rend un pourcentage arrondi', () => {
    assert.equal(funnelShare(70, 106), 66);
    assert.equal(funnelShare(26, 106), 25);
  });

  it('rend 0 plutôt que NaN quand il n\'y a aucune installation', () => {
    assert.equal(funnelShare(0, 0), 0);
    assert.equal(funnelShare(5, 0), 0);
    assert.equal(funnelShare(5, -1), 0);
  });
});

describe('buildUserRows', () => {
  it('rattache le bento à son auteur', () => {
    const rows = buildUserRows(
      [profile('a'), profile('b')],
      [bento('a', { slots: 6, published_at: '2026-03-01T00:00:00Z', is_featured: true })],
      new Set(['a', 'b']),
    );
    const a = rows.find((r) => r.id === 'a');
    assert.equal(a?.slots, 6);
    assert.equal(a?.isFeatured, true);
    const b = rows.find((r) => r.id === 'b');
    assert.equal(b?.slots, 0, 'sans bento, zéro case et non undefined');
    assert.equal(b?.publishedAt, null);
  });

  it('signale un profil sans compte d\'authentification', () => {
    const rows = buildUserRows([profile('a'), profile('e', { kind: 'editorial' })], [], new Set(['a']));
    assert.equal(rows.find((r) => r.id === 'a')?.hasAuthAccount, true);
    assert.equal(rows.find((r) => r.id === 'e')?.hasAuthAccount, false);
  });

  /** Chantier 28, D13 : l'adresse d'un compte gardé, en entier, sur sa ligne. */
  it('porte l\'adresse d\'un compte gardé, et rien pour un anonyme', () => {
    const rows = buildUserRows(
      [profile('g'), profile('a')],
      [],
      new Set(['g', 'a']),
      new Map([['g', 'popy@recette.test']]),
    );
    assert.equal(rows.find((r) => r.id === 'g')?.keptEmail, 'popy@recette.test');
    assert.equal(rows.find((r) => r.id === 'a')?.keptEmail, null);
  });

  it('ne suppose aucune adresse quand on ne lui en donne pas', () => {
    const rows = buildUserRows([profile('a')], [], new Set(['a']));
    assert.equal(rows[0]?.keptEmail, null);
  });

  /**
   * Tant que l'app instrumentée n'est pas déployée, `last_seen_at` est nul
   * pour tout le monde. Sans le repli sur la date d'inscription, la liste
   * sortirait dans un ordre arbitraire, ce qui donnerait l'impression d'un
   * bug alors que ce sont les données qui manquent.
   */
  it('trie sur la dernière visite, en repli sur l\'inscription', () => {
    const rows = buildUserRows(
      [
        profile('vieux', { created_at: '2026-01-01T00:00:00Z' }),
        profile('recent', { created_at: '2026-06-01T00:00:00Z' }),
        profile('vu', { created_at: '2026-01-02T00:00:00Z', last_seen_at: '2026-09-01T00:00:00Z' }),
      ],
      [],
      new Set(),
    );
    assert.deepEqual(
      rows.map((r) => r.id),
      ['vu', 'recent', 'vieux'],
    );
  });
});

describe('attachTelemetry', () => {
  const seen = { last_seen_at: '2026-09-15T10:00:00Z', platform: 'ios', app_version: '1.2.0' } as const;

  it('prend la télémétrie de la table privée', () => {
    const [row] = attachTelemetry([profile('a')], [{ user_id: 'a', ...seen }]);
    assert.equal(row?.last_seen_at, seen.last_seen_at);
    assert.equal(row?.platform, 'ios');
    assert.equal(row?.app_version, '1.2.0');
  });

  /**
   * Avant la migration, la table privée n'existe pas et `loadTelemetry` rend
   * une liste vide : les colonnes de `users` doivent rester affichées, sinon
   * déployer le back-office en premier effacerait la dernière visite de tous.
   */
  it('garde les colonnes du profil quand la table privée n\'a rien', () => {
    const [row] = attachTelemetry([profile('a', { ...seen, platform: 'android' })], []);
    assert.equal(row?.platform, 'android');
    assert.equal(row?.last_seen_at, seen.last_seen_at);
  });

  it('l\'emporte sur les colonnes vidées par le trigger', () => {
    const rows = attachTelemetry([profile('a'), profile('b')], [{ user_id: 'b', ...seen }]);
    assert.equal(rows.find((r) => r.id === 'a')?.platform, null);
    assert.equal(rows.find((r) => r.id === 'b')?.platform, 'ios');
  });
});

describe('la visite web (chantier 51, D9)', () => {
  const phone = {
    last_seen_at: '2026-12-01T10:00:00Z',
    platform: 'ios',
    app_version: '2.0.0',
  } as const;
  const rowOf = (web: string | null | undefined) =>
    buildUserRows(
      attachTelemetry([profile('a')], [{ user_id: 'a', ...phone, web_seen_at: web }]),
      [],
      new Set(['a']),
    )[0];

  it('garde la version du téléphone et date la visite la plus récente', () => {
    const row = rowOf('2026-12-14T10:00:00Z');
    assert.equal(row?.appVersion, '2.0.0');
    assert.equal(row?.lastSeenAt, '2026-12-14T10:00:00Z');
    assert.equal(row?.webSeenAt, '2026-12-14T10:00:00Z');
    assert.equal(rowOf('2026-11-01T10:00:00Z')?.lastSeenAt, phone.last_seen_at);
  });

  it('avant la migration, la colonne absente ne change rien', () => {
    const row = rowOf(undefined);
    assert.equal(row?.webSeenAt, null);
    assert.equal(row?.lastSeenAt, phone.last_seen_at);
  });

  it('compte les visites des trente derniers jours', () => {
    const now = new Date('2026-12-14T12:00:00Z');
    const rows = ['2026-12-14T10:00:00Z', '2026-11-15T12:00:00Z', '2026-11-01T10:00:00Z', null];
    assert.equal(
      countRecentWebVisits(
        rows.map((webSeenAt) => ({ webSeenAt })),
        now,
      ),
      2,
    );
  });
});

describe('buildOrphanRows', () => {
  it('ne garde que les comptes sans profil, du plus récent au plus ancien', () => {
    const rows = buildOrphanRows(
      [
        account('connu', '2026-01-01T00:00:00Z'),
        account('vieux', '2026-02-01T00:00:00Z'),
        account('neuf', '2026-08-01T00:00:00Z'),
      ],
      [profile('connu')],
    );
    assert.deepEqual(
      rows.map((r) => r.id),
      ['neuf', 'vieux'],
    );
  });
});

describe('filterUsers', () => {
  const rows = buildUserRows(
    [
      profile('1', { pseudo: 'Eleonore', display_name: 'Éléonore Dupont' }),
      profile('2', { pseudo: 'dark_hifus', display_name: null }),
      profile('3', { pseudo: 'keremasan', display_name: 'Clément' }),
    ],
    [],
    new Set(),
    new Map([['2', 'Hifus.Dark@Exemple.fr']]),
  );

  /**
   * Chantier 28 : une demande de suppression arrive par mail, depuis
   * l'adresse qui garde le compte. Elle doit suffire à le retrouver.
   */
  it('cherche aussi dans l\'adresse d\'un compte gardé, sans tenir compte de la casse', () => {
    assert.deepEqual(
      filterUsers(rows, 'hifus.dark@exemple').map((r) => r.id),
      ['2'],
    );
  });

  it('rend tout sur une recherche vide', () => {
    assert.equal(filterUsers(rows, '').length, 3);
    assert.equal(filterUsers(rows, '   ').length, 3);
  });

  it('cherche dans le pseudo et le nom affiché', () => {
    assert.equal(filterUsers(rows, 'dark').length, 1);
    assert.equal(filterUsers(rows, 'Dupont').length, 1);
  });

  it('ignore la casse', () => {
    assert.equal(filterUsers(rows, 'KEREMASAN').length, 1);
  });

  /**
   * Chercher « clement » doit trouver « Clément ». Sans repli des accents,
   * la recherche rate exactement les noms français, c'est-à-dire la
   * majorité.
   */
  it('ignore les accents, des deux côtés', () => {
    assert.equal(filterUsers(rows, 'clement').length, 1, 'sans accent → avec accent');
    assert.equal(filterUsers(rows, 'éléonore').length, 1, 'avec accent → sans accent');
  });

  it('ne jette pas sur un nom affiché absent', () => {
    assert.equal(filterUsers(rows, 'zzz').length, 0);
  });
});

/**
 * Chantier 16. L'entonnoir compte des personnes, pas des bentos, et la liste
 * des comptes n'en perd plus en route. Les deux défauts étaient invisibles
 * tant qu'un compte n'avait qu'un bento.
 */
describe('plusieurs bentos par compte', () => {
  it('compte des personnes, donc l’entonnoir reste monotone', () => {
    const accounts = [account('a'), account('b')];
    const profiles = [profile('a'), profile('b')];
    // `a` a trois bentos, dont deux publiés. C'est UNE personne qui a
    // commencé, et UNE qui a publié.
    const bentos = [
      bento('a', { published_at: '2026-02-01T00:00:00Z' }),
      secondaire('a', { published_at: '2026-03-01T00:00:00Z' }),
      secondaire('a'),
      bento('b'),
    ];

    const f = computeFunnel(accounts, profiles, bentos);
    assert.equal(f.started, 2, 'deux personnes ont commencé, pas quatre bentos');
    assert.equal(f.published, 1, 'une seule a publié');
    assert.ok(f.started <= f.members, 'l’entonnoir ne peut pas remonter');
    assert.ok(f.published <= f.started, 'l’entonnoir ne peut pas remonter');
  });

  it('ne dépasse jamais 100 % quand une personne a plusieurs bentos', () => {
    const accounts = [account('a')];
    const profiles = [profile('a')];
    const bentos = [bento('a'), secondaire('a'), secondaire('a')];
    const f = computeFunnel(accounts, profiles, bentos);
    assert.ok(funnelShare(f.started, f.installs) <= 100);
  });

  it('montre le bento principal dans la liste, pas le dernier chargé', () => {
    // L'ordre est volontairement défavorable : le secondaire arrive en tête,
    // comme PostgREST pourrait le rendre sans `order by`.
    const rows = buildUserRows(
      [profile('a')],
      [
        secondaire('a', { slots: 2 }),
        bento('a', { slots: 6, published_at: '2026-03-01T00:00:00Z', is_featured: true }),
      ],
      new Set(['a']),
    );
    const a = rows.find((r) => r.id === 'a');
    assert.equal(a?.slots, 6, 'la cellule montre le principal');
    assert.equal(a?.isFeatured, true);
    assert.equal(a?.publishedAt, '2026-03-01T00:00:00Z');
  });

  it('ne perd plus aucun bento en route', () => {
    const rows = buildUserRows(
      [profile('a')],
      [
        bento('a', { slots: 6, published_at: '2026-03-01T00:00:00Z' }),
        secondaire('a', { slots: 4, published_at: '2026-04-01T00:00:00Z' }),
        secondaire('a', { slots: 1 }),
      ],
      new Set(['a']),
    );
    const a = rows.find((r) => r.id === 'a');
    assert.equal(a?.bentoCount, 3, 'la suppression du compte en effacera trois');
    assert.equal(a?.publishedCount, 2);
  });

  it('dit zéro et non « undefined » pour un compte sans bento', () => {
    const rows = buildUserRows([profile('z')], [], new Set(['z']));
    const z = rows.find((r) => r.id === 'z');
    assert.equal(z?.bentoCount, 0);
    assert.equal(z?.publishedCount, 0);
    assert.equal(z?.slots, 0);
  });
});

describe('buildUserRows, chantier 35', () => {
  it('porte le tampon et la date de réclamation, sur tout compte', () => {
    const [row] = buildUserRows(
      [profile('1', { guest_badge_at: '2026-12-01T10:00:00Z', claimed_at: '2026-12-02T10:00:00Z' })],
      [],
      new Set(['1']),
    );
    assert.equal(row?.guestBadge, true);
    assert.equal(row?.claimedAt, '2026-12-02T10:00:00Z');
  });

  it('lit un profil sans les colonnes, avant la migration', () => {
    const [row] = buildUserRows([profile('1')], [], new Set(['1']));
    assert.equal(row?.guestBadge, false);
    assert.equal(row?.claimedAt, null);
  });

  it("donne l'état du code à qui peut en avoir un, « aucun » par défaut", () => {
    const rows = buildUserRows(
      [
        profile('1', { kind: 'editorial' }),
        profile('2', { kind: 'editorial' }),
        profile('3'),
        profile('4'),
      ],
      [],
      new Set(['3', '4']),
      new Map([['4', 'garde@exemple.fr']]),
      new Map([['1', { kind: 'revoked', revokedAt: '2026-12-01T10:00:00Z' }]]),
    );
    const byId = new Map(rows.map((r) => [r.id, r]));
    assert.equal(byId.get('1')?.guestCode?.kind, 'revoked');
    assert.deepEqual(byId.get('2')?.guestCode, { kind: 'none' });
    assert.deepEqual(byId.get('3')?.guestCode, { kind: 'none' }, 'un membre sans adresse');
    assert.equal(byId.get('4')?.guestCode, null, 'un compte gardé');
  });

  it('dit un compte récupéré, sans le confondre avec un profil réclamé', () => {
    const used = { kind: 'used' as const, usedAt: '2026-12-14T10:00:00Z' };
    const rows = buildUserRows(
      [profile('1'), profile('2', { claimed_at: '2026-12-14T10:00:00Z' }), profile('3')],
      [],
      new Set(['1', '2', '3']),
      new Map([
        ['1', 'a@exemple.fr'],
        ['2', 'b@exemple.fr'],
      ]),
      new Map([
        ['1', used],
        ['2', used],
      ]),
    );
    const byId = new Map(rows.map((r) => [r.id, r]));
    assert.equal(byId.get('1')?.recoveredAt, used.usedAt);
    assert.equal(byId.get('2')?.recoveredAt, null);
    assert.equal(byId.get('3')?.recoveredAt, null);
  });
});

describe('buildUserRows, chantier 56', () => {
  const streak = (over = {}) => ({
    user_id: '1',
    counted: true,
    last_day: '2026-12-15',
    current_days: 3,
    best_days: 4,
    ...over,
  });

  it('porte les jours d’affilée, et le dernier jour relevé s’il est plus récent', () => {
    const [row] = buildUserRows(
      [profile('1', { last_seen_at: '2026-12-13T10:00:00Z' })],
      [],
      new Set(['1']),
      new Map(),
      new Map(),
      new Map([['1', streak()]]),
    );
    assert.equal(row?.streakDays, 3);
    assert.equal(row?.counted, true);
    assert.equal(row?.lastSeenAt?.slice(0, 10), '2026-12-15');
  });

  it('range un membre à son dernier jour relevé', () => {
    const rows = buildUserRows(
      [profile('2', { last_seen_at: '2026-12-14T10:00:00Z' }), profile('1')],
      [],
      new Set(['1', '2']),
      new Map(),
      new Map(),
      new Map([['1', streak()]]),
    );
    assert.deepEqual(
      rows.map((r) => r.id),
      ['1', '2'],
    );
  });

  it('dit un membre sorti de la fréquentation, et compte les autres sans relevé', () => {
    const rows = buildUserRows(
      [profile('1'), profile('2')],
      [],
      new Set(['1', '2']),
      new Map(),
      new Map(),
      new Map([['1', streak({ counted: false, last_day: null, current_days: 0, best_days: 0 })]]),
    );
    const byId = new Map(rows.map((r) => [r.id, r]));
    assert.equal(byId.get('1')?.counted, false);
    assert.equal(byId.get('2')?.counted, true);
    assert.equal(byId.get('2')?.streakDays, 0);
  });
});
