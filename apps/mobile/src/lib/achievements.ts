import {
  ACHIEVEMENTS,
  ACHIEVEMENT_COUNTER_META,
  achievementProgressLabel,
  ACHIEVEMENT_KEYS,
  achievementLabel,
  isAchievementCounter,
  isAchievementKey,
  isAchievementPopy,
  isAchievementTint,
  shownAchievements,
  type PopyKey,
  type ShownAchievement,
} from '@bento-pop/supabase-mobile/bento';
import { popyTint } from '@/design/brand/popy-tint';
import type {
  AchievementCounter,
  AchievementKey,
  AchievementPopy,
  AchievementProgressRow,
  AchievementRow,
  AchievementTint,
} from '@/supabase/types';

/**
 * Les succès, chantier 27 : la base les pose et les date (§4) ; le catalogue,
 * leurs noms et leurs Popys sont partagés avec le web. Ici, ce que la page
 * d'un compte en fait : combien de médailles par rangée, et leur taille.
 *
 * Depuis le chantier 42 (§8.1 de `docs/UX-42-SUCCES-VISIBLES.md`), le
 * catalogue vient de la base, `achievement_catalogue` : l'équipe crée ses
 * succès au back-office. Ici, sans React ni réseau, ce que l'app en fait :
 * le catalogue lu et vérifié, son repli sur celui du code quand la base n'est
 * pas migrée (D12), les médailles d'un compte avec leur progression, « 4 sur
 * 11 », les trois plus proches et ce que lit le lecteur d'écran.
 */

export {
  ACHIEVEMENTS,
  ACHIEVEMENT_KEYS,
  achievementLabel,
  isAchievementKey,
  shownAchievements,
  type ShownAchievement,
};

// ─── Chantier 42 : le catalogue ──────────────────────────────────────────

/** Un succès du catalogue, tel que l'app s'en sert. */
export type CatalogueAchievement = {
  key: string;
  /**
   * Le compteur, ou `null` pour un compteur qu'une base plus récente connaît
   * et pas cette version (ceux des vignettes, aux chantiers 43 à 47) : la
   * médaille se montre, sans progression ni bouton du geste.
   */
  counter: AchievementCounter | null;
  threshold: number;
  title: string;
  /** La règle, dans la feuille d'un succès à débloquer. */
  rule: string;
  /** Ce qu'il récompense, dans la feuille d'un obtenu. */
  reward: string;
  tip: string;
  popy: AchievementPopy;
  tint: AchievementTint;
  position: number;
  active: boolean;
};

export type AchievementCatalogue = {
  /**
   * `base` : lu par `achievement_catalogue` ; `code` : la fonction manque, la
   * base n'est pas encore migrée, et l'app fait comme la 2.0.0 (D12), ses
   * obtenus seuls, avec les huit du code.
   */
  source: 'base' | 'code';
  /** Dans l'ordre de l'app, celui du back-office. */
  items: readonly CatalogueAchievement[];
};

/** Le compteur et le seuil des huit de la 2.0.0, ceux que la migration du 42 leur donne. */
const CODE_RULES: Readonly<
  Record<AchievementKey, { counter: AchievementCounter; threshold: number }>
> = {
  first_bento: { counter: 'bentos_published', threshold: 1 },
  three_bentos: { counter: 'bentos_published', threshold: 3 },
  same_item_ten: { counter: 'same_item_bentos', threshold: 10 },
  first_item: { counter: 'items_validated', threshold: 1 },
  five_items: { counter: 'items_validated', threshold: 5 },
  ten_items: { counter: 'items_validated', threshold: 10 },
  first_follower: { counter: 'followers', threshold: 1 },
  ten_followers: { counter: 'followers', threshold: 10 },
};

/** La teinte que la Popy donnait à la médaille dans la 2.0.0 : toutes sont des teintes de médaille. */
function codeTint(popy: PopyKey): AchievementTint {
  const tint = popyTint(popy);
  return isAchievementTint(tint) ? tint : 'yolk';
}

/**
 * Le catalogue du code, celui de la 2.0.0 (D12) : ses noms, ses Popys, la
 * teinte que la Popy donnait, et la phrase de sa feuille (« Se débloque en
 * publiant un premier bento. »), qui sert de récompense comme de règle.
 */
export const CODE_CATALOGUE: AchievementCatalogue = {
  source: 'code',
  items: ACHIEVEMENT_KEYS.map((key, index) => {
    const meta = ACHIEVEMENTS[key];
    return {
      key,
      ...CODE_RULES[key],
      title: meta.title,
      rule: meta.rule,
      reward: meta.rule,
      tip: '',
      popy: meta.popy,
      tint: codeTint(meta.popy),
      position: (index + 1) * 10,
      active: true,
    };
  }),
};

const text = (value: unknown): string => (typeof value === 'string' ? value : '');

/**
 * Le catalogue tel que la base le rend, vérifié ligne à ligne : ce qui vient
 * du réseau ne fait jamais tomber l'écran. Une ligne sans clé, sans titre ou
 * sans seuil se saute ; une Popy ou une teinte inconnues prennent celles de
 * Premier bento ; un compteur inconnu devient `null`. Une clé en double garde
 * sa première ligne.
 */
export function parseCatalogue(data: unknown): CatalogueAchievement[] {
  if (!Array.isArray(data)) return [];
  const seen = new Set<string>();
  const items: CatalogueAchievement[] = [];
  data.forEach((row: unknown, index) => {
    if (!row || typeof row !== 'object') return;
    const r = row as Record<string, unknown>;
    const key = text(r.key);
    const title = text(r.title).trim();
    const threshold = r.threshold;
    if (!key || !title || seen.has(key)) return;
    if (typeof threshold !== 'number' || !Number.isInteger(threshold) || threshold < 1) return;
    seen.add(key);
    items.push({
      key,
      counter: isAchievementCounter(r.counter) ? r.counter : null,
      threshold,
      title,
      rule: text(r.rule),
      reward: text(r.reward),
      tip: text(r.tip),
      popy: isAchievementPopy(r.popy) ? r.popy : 'content',
      tint: isAchievementTint(r.tint) ? r.tint : 'yolk',
      position: typeof r.position === 'number' && Number.isFinite(r.position) ? r.position : index,
      active: r.active !== false,
    });
  });
  return items.sort(
    (a, b) => a.position - b.position || (a.key < b.key ? -1 : a.key > b.key ? 1 : 0),
  );
}

/** De quoi nommer un succès par sa clé, ou `null` s'il n'est nulle part. */
export type AchievementLookup = (key: string) => CatalogueAchievement | null;

const CODE_BY_KEY = new Map(CODE_CATALOGUE.items.map((a) => [a.key, a]));

/**
 * Notifs et la feuille nomment un succès par sa clé (§8.1) : le catalogue de
 * la base, même pour un succès créé après la mise à jour ; tant qu'il n'a
 * pas répondu, ou pour une clé qu'il ne rend plus, celui du code.
 */
export function achievementLookup(
  catalogue: AchievementCatalogue | null | undefined,
): AchievementLookup {
  const byKey = new Map((catalogue?.items ?? []).map((a) => [a.key, a]));
  return (key) => byKey.get(key) ?? CODE_BY_KEY.get(key) ?? null;
}

/** Le catalogue du code seul : les tests, et tout ce qui n'a pas le catalogue sous la main. */
export const codeAchievementLookup: AchievementLookup = achievementLookup(null);

// ─── Chantier 42 : les médailles d'un compte ─────────────────────────────

/** Une médaille sur la page d'un compte : le succès, sa date s'il est obtenu, et sa progression. */
export type AchievementView = CatalogueAchievement & {
  /** La date du déblocage, ou `null` : à débloquer. */
  unlockedAt: string | null;
  /**
   * La valeur de son compteur, pour son propre compte seulement (D21 de la
   * roadmap) ; `null` chez un autre, avant la réponse, ou pour un compteur
   * que cette version ne connaît pas.
   */
  value: number | null;
};

function unlockedByKey(rows: readonly AchievementRow[] | null | undefined): Map<string, string> {
  const byKey = new Map<string, string>();
  for (const row of rows ?? []) if (!byKey.has(row.key)) byKey.set(row.key, row.unlocked_at);
  return byKey;
}

/**
 * Les médailles d'un compte, dans l'ordre de b01 : ses obtenus, puis ceux à
 * débloquer, chacun dans l'ordre du back-office (§5).
 *
 * - Un succès inactif ne se montre qu'à ceux qui l'ont (D8).
 * - Chez un autre, ses obtenus seuls (b04, D21 de la roadmap) : rien de ce
 *   qui lui manque.
 * - Avec le catalogue du code, comme la 2.0.0 (D12) : ses obtenus seuls.
 * - Une clé obtenue absente du catalogue ne se montre pas : l'interrupteur
 *   éteint vide le catalogue, et tout disparaît.
 */
export function achievementViews(input: {
  catalogue: AchievementCatalogue;
  unlocked: readonly AchievementRow[] | null | undefined;
  progress?: readonly AchievementProgressRow[] | null;
  isOwn: boolean;
}): AchievementView[] {
  const unlocked = unlockedByKey(input.unlocked);
  const values = new Map((input.progress ?? []).map((p) => [p.counter, p.value]));
  const withLocked = input.isOwn && input.catalogue.source === 'base';
  const views: AchievementView[] = [];
  for (const a of input.catalogue.items) {
    const unlockedAt = unlocked.get(a.key) ?? null;
    if (unlockedAt === null && !(withLocked && a.active)) continue;
    const value =
      input.isOwn && input.progress && a.counter !== null
        ? Math.max(0, values.get(a.counter) ?? 0)
        : null;
    views.push({ ...a, unlockedAt, value });
  }
  return [
    ...views.filter((v) => v.unlockedAt !== null),
    ...views.filter((v) => v.unlockedAt === null),
  ];
}

/**
 * « 4 sur 11 » (b04, D8) : ses obtenus, sur les succès actifs plus les
 * inactifs qu'il a. `null` avec le catalogue du code : la 2.0.0 ne comptait
 * pas.
 */
export function achievementTally(
  catalogue: AchievementCatalogue,
  rows: readonly AchievementRow[] | null | undefined,
): { unlocked: number; total: number } | null {
  if (catalogue.source !== 'base') return null;
  const unlocked = unlockedByKey(rows);
  let got = 0;
  let total = 0;
  for (const a of catalogue.items) {
    const has = unlocked.has(a.key);
    if (has) got += 1;
    if (has || a.active) total += 1;
  }
  return { unlocked: got, total };
}

/** « 4 sur 11 ». */
export function tallyLabel(tally: { unlocked: number; total: number }): string {
  return `${tally.unlocked} sur ${tally.total}`;
}

/**
 * Un succès qui se compte (« Se compte » du design) : un compteur connu, et
 * plus d'un pas. Premier bento ou Défricheur s'obtiennent d'un geste, sans
 * « 0/1 ».
 */
export function isCounted(a: Pick<CatalogueAchievement, 'counter' | 'threshold'>): boolean {
  return a.counter !== null && a.threshold > 1;
}

/** La part faite d'un succès à débloquer, de 0 à 1, ou `null` s'il ne se compte pas. */
export function progressShare(view: AchievementView): number | null {
  if (!isCounted(view) || view.value === null) return null;
  return Math.min(1, Math.max(0, view.value / view.threshold));
}

/**
 * Les `count` succès à débloquer les plus proches (b10) : la plus grande part
 * faite d'abord (4/5 avant 8/10), à égalité le moins qui reste, puis l'ordre
 * du back-office ; un succès qui ne se compte pas vient après.
 */
export function nearestLocked(views: readonly AchievementView[], count = 3): AchievementView[] {
  const rank = (v: AchievementView) => {
    const share = progressShare(v);
    return share === null
      ? { counted: 0, share: 0, left: Number.POSITIVE_INFINITY }
      : { counted: 1, share, left: v.threshold - Math.min(v.value ?? 0, v.threshold) };
  };
  return views
    .filter((v) => v.unlockedAt === null)
    .map((v) => ({ v, r: rank(v) }))
    .sort(
      (a, b) =>
        b.r.counted - a.r.counted ||
        b.r.share - a.r.share ||
        a.r.left - b.r.left ||
        a.v.position - b.v.position,
    )
    .slice(0, Math.max(0, count))
    .map(({ v }) => v);
}

/** Au-delà, son profil se resserre (D23 de la roadmap, b10). */
export const PROFILE_MEDAL_CAP = 15;

/** Les succès à débloquer que son profil garde, une fois resserré (b10). */
export const PROFILE_NEAREST = 3;

/**
 * Ce que son profil montre (b01, b10) : jusqu'à 15 succès, tous ; au-delà,
 * ses obtenus et les trois plus proches à débloquer, et `total` pour « Voir
 * les 18 succès », qui pousse l'écran « Succès ».
 */
export function profileMedals(views: readonly AchievementView[]): {
  medals: AchievementView[];
  total: number;
  collapsed: boolean;
} {
  if (views.length <= PROFILE_MEDAL_CAP)
    return { medals: [...views], total: views.length, collapsed: false };
  return {
    medals: [
      ...views.filter((v) => v.unlockedAt !== null),
      ...nearestLocked(views, PROFILE_NEAREST),
    ],
    total: views.length,
    collapsed: true,
  };
}

/** « 3 sur 5 items validés », « 41 sur 365 jours » : la progression dite en toutes lettres. */
function spokenProgress(counter: AchievementCounter, value: number, threshold: number): string {
  const shown = Math.min(value, threshold);
  const meta = ACHIEVEMENT_COUNTER_META[counter];
  const unit = counter === 'account_days' ? 'jours' : threshold > 1 ? meta.many : meta.one;
  return `${shown} sur ${threshold} ${unit}`;
}

/**
 * Ce que lit le lecteur d'écran sur une médaille (D9, §5) : le nom, l'état et
 * la progression, « Éclaireur, à débloquer, 3 sur 5 items validés ».
 */
export function achievementAccessibilityLabel(view: AchievementView): string {
  if (view.unlockedAt !== null) return `${view.title}, obtenu`;
  const spoken = achievementSpokenProgress(view);
  return spoken ? `${view.title}, à débloquer, ${spoken}` : `${view.title}, à débloquer`;
}

/** « 3 sur 5 items validés » : la progression d'un succès qui se compte, en toutes lettres. */
export function achievementSpokenProgress(view: AchievementView): string | null {
  if (!isCounted(view) || view.counter === null || view.value === null) return null;
  return spokenProgress(view.counter, view.value, view.threshold);
}

/** Les mois, comme les écrit le design : « 3 nov. 2026 ». */
const SHORT_MONTHS = [
  'janv.',
  'févr.',
  'mars',
  'avr.',
  'mai',
  'juin',
  'juil.',
  'août',
  'sept.',
  'oct.',
  'nov.',
  'déc.',
] as const;

/**
 * La pastille d'un succès obtenu, dans sa feuille (b02) : « Obtenu le 3 nov.
 * 2026 », à l'heure du téléphone, le premier du mois en « 1er ». Sans date
 * lisible, « Obtenu ».
 */
export function unlockedOnLabel(unlockedAt: string): string {
  const date = new Date(unlockedAt);
  if (Number.isNaN(date.getTime())) return 'Obtenu';
  const day = date.getDate();
  return `Obtenu le ${day === 1 ? '1er' : day} ${SHORT_MONTHS[date.getMonth()] ?? ''} ${date.getFullYear()}`;
}

/** La progression d'une médaille à débloquer qui se compte, « 3/5 » ; `null` sinon. */
export function achievementProgress(
  view: AchievementView,
): { value: number; total: number } | null {
  if (view.unlockedAt !== null || !isCounted(view) || view.value === null) return null;
  return { value: Math.min(view.value, view.threshold), total: view.threshold };
}

/**
 * Où mène le bouton de la feuille d'un succès à débloquer (§8.2) : il suit le
 * compteur, fixé dans le code. Aucun pour l'ancienneté, ni pour un compteur
 * que cette version ne connaît pas.
 */
export type AchievementGesture = 'compose' | 'propose' | 'share' | 'table';

const GESTURES: Readonly<Record<AchievementCounter, AchievementGesture | null>> = {
  bentos_published: 'compose',
  edition_bentos_published: 'compose',
  same_item_bentos: 'compose',
  items_validated: 'propose',
  followers: 'share',
  comments: 'table',
  account_days: null,
};

/** Le bouton du geste, « Proposer un item », ou `null`. */
export function achievementGesture(
  counter: AchievementCounter | null,
): { kind: AchievementGesture; label: string } | null {
  if (counter === null) return null;
  const kind = GESTURES[counter];
  const label = ACHIEVEMENT_COUNTER_META[counter].action;
  return kind && label ? { kind, label } : null;
}

/** « 3 / 5 items validés », « 41/365 » : la progression écrite dans la feuille (b03). */
export function achievementProgressText(view: AchievementView): string | null {
  const progress = achievementProgress(view);
  if (!progress || view.counter === null) return null;
  return achievementProgressLabel(view.counter, progress.value, progress.total);
}

/** Un groupe de médailles de la section : son intitulé en capitales, ou aucun. */
export type AchievementGroup = { title: string | null; items: AchievementView[] };

export type AchievementSectionModel = {
  /** « 5 sur 11 », à droite de « Succès » ; `null` avec le catalogue du code. */
  tally: { unlocked: number; total: number } | null;
  /** Rien d'obtenu encore, sur son profil : comment obtenir le premier (b09). */
  hint: string | null;
  groups: AchievementGroup[];
  /** Au-delà de 15 : « Voir les 18 succès », qui pousse l'écran « Succès » (b10). */
  seeAll: number | null;
};

/** La phrase de b09, quand rien n'est encore obtenu : le premier de la liste, et son geste. */
function firstHint(first: AchievementView | undefined): string | null {
  if (!first) return null;
  const counter = first.counter;
  if (
    counter === 'bentos_published' ||
    counter === 'edition_bentos_published' ||
    counter === 'same_item_bentos'
  ) {
    return 'Publie ton bento pour débloquer le premier.';
  }
  return first.rule || null;
}

/**
 * La section « Succès » d'un profil (§8.2) :
 *
 * - **son profil** (b01) : « Obtenus », puis « À débloquer », avec la
 *   progression ; rien d'obtenu (b09), la liste à débloquer seule, sans
 *   intitulé, sous une phrase pour le premier ; au-delà de 15 (b10), ses
 *   obtenus sans intitulé, « Les plus proches », et « Voir les N succès » ;
 * - **le profil d'un autre** (b04) : « Obtenus » ; rien sans obtenu (D11 du 27) ;
 * - **sans la base migrée** (D12) : ses obtenus sans intitulé ni compte, comme
 *   la 2.0.0 ; rien sans obtenu.
 *
 * `null` : la section ne s'affiche pas.
 */
export function achievementSection({
  views,
  tally,
  isOwn,
  source,
}: {
  views: readonly AchievementView[];
  tally: { unlocked: number; total: number } | null;
  isOwn: boolean;
  source: AchievementCatalogue['source'];
}): AchievementSectionModel | null {
  const unlocked = views.filter((v) => v.unlockedAt !== null);
  if (source !== 'base') {
    return unlocked.length > 0
      ? { tally: null, hint: null, groups: [{ title: null, items: unlocked }], seeAll: null }
      : null;
  }
  if (!isOwn) {
    return unlocked.length > 0
      ? { tally, hint: null, groups: [{ title: 'Obtenus', items: unlocked }], seeAll: null }
      : null;
  }
  if (views.length === 0) return null;
  const hint = unlocked.length === 0 ? firstHint(views.find((v) => v.unlockedAt === null)) : null;
  const { medals, total, collapsed } = profileMedals(views);
  const locked = medals.filter((v) => v.unlockedAt === null);
  const groups: AchievementGroup[] = [];
  if (unlocked.length > 0) groups.push({ title: collapsed ? null : 'Obtenus', items: unlocked });
  if (locked.length > 0) {
    groups.push({
      title: collapsed ? 'Les plus proches' : unlocked.length > 0 ? 'À débloquer' : null,
      items: locked,
    });
  }
  return { tally, hint, groups, seeAll: collapsed ? total : null };
}

/** L'écran poussé « Succès » (b10) : tout, « Obtenus » puis « À débloquer ». */
export function allAchievementGroups(views: readonly AchievementView[]): AchievementGroup[] {
  const unlocked = views.filter((v) => v.unlockedAt !== null);
  const locked = views.filter((v) => v.unlockedAt === null);
  return [
    ...(unlocked.length > 0 ? [{ title: 'Obtenus', items: unlocked }] : []),
    ...(locked.length > 0 ? [{ title: 'À débloquer', items: locked }] : []),
  ];
}

/** « Succès, 5 sur 11 obtenus » : ce que lit le lecteur d'écran du compte. */
export function tallyAccessibilityLabel(tally: { unlocked: number; total: number }): string {
  return `${tally.unlocked} sur ${tally.total} obtenus`;
}

/** L'écart entre deux médailles, en largeur comme en hauteur. */
export const MEDAL_GAP = 10;

/** Le cercle d'une médaille, à l'échelle 1. */
export const MEDAL_CIRCLE = 56;

/**
 * Le nom le plus large d'un seul mot, « Inconditionnel », en gras à 12 pt :
 * 88 pt mesurés au pixel au 17 Pro. Un mot plus large que sa médaille se
 * couperait au milieu, sur iOS : la recette l'a vu au SE, « Inconditionn »
 * puis « el », dans une médaille de 84 pt.
 */
export const LONGEST_WORD_WIDTH = 88;

/** La largeur d'une médaille, à l'échelle 1 : ce nom, et 4 pt de marge. */
const MEDAL_MIN_WIDTH = LONGEST_WORD_WIDTH + 4;

/**
 * La grille des médailles dans une largeur donnée : quatre par rangée au plus,
 * deux au moins, moins quand le texte agrandi ne tiendrait plus (D12). Les
 * médailles se partagent la rangée, au point près.
 */
export function medalGrid(
  width: number,
  textScale: number,
): { columns: number; medalWidth: number } {
  const scale = Math.max(textScale, 1);
  const fits = Math.floor((width + MEDAL_GAP) / (MEDAL_MIN_WIDTH * scale + MEDAL_GAP));
  const columns = Math.min(4, Math.max(2, fits));
  return { columns, medalWidth: Math.floor((width - MEDAL_GAP * (columns - 1)) / columns) };
}
