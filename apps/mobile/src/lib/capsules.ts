import {
  CAPSULE_ODDS,
  CAPSULE_ORIGINS,
  CAPSULE_RARITIES,
  CAPSULE_REPORT,
  RARITY_LABELS,
  capsuleShares,
  type CapsuleRarity,
  type CapsuleWeek,
  type CatalogueSeries,
  type CatalogueVignette,
  type MyCapsule,
} from '@bento-pop/supabase-mobile/bento';
import type {
  CapsuleOrigin,
  CapsuleWeekTrigger,
  VignetteRarity,
} from '@bento-pop/supabase-mobile/types';
import { calendarDayLabel, parisDayMonth, parisDayNumber, parisWeekday } from './paris-time';

/**
 * Les capsules dans l'app, chantier 44 (§8.1 de `docs/UX-44-CAPSULES.md`),
 * sans React ni réseau : ce que disent la carte de l'album, les lignes de
 * « Tes capsules », le toast, le point de l'onglet et les chances. La base
 * pose, tire et ouvre ; ici, seulement les phrases.
 */

// ─── La provenance ──────────────────────────────────────────────────────

/** Le pictogramme de l'autocollant d'une provenance. */
export type CapsulePicto = 'calendar' | 'trophy' | 'star' | 'gift' | 'onigiri';

/** La teinte de la coque, qui redit la provenance sans jamais la dire seule. */
export type CapsuleTint = 'ramune' | 'wasabi' | 'sakura' | 'shiso' | 'thon';

export type CapsuleLook = {
  /** Le mot de l'autocollant, « Semaine ». */
  sticker: string;
  /** « Capsule de la semaine » : le titre d'une ligne, le sur-titre de la carte. */
  title: string;
  picto: CapsulePicto;
  tint: CapsuleTint;
};

/**
 * Les provenances (§5, LISEZMOI du 44) : la semaine en ramune, un succès en
 * wasabi, une édition en sakura. La capsule offerte (D16) dit OFFERTE, sur le
 * shiso, avec un cadeau. Celle de la série (chantier 59, D10), en thon.
 */
export const CAPSULE_LOOKS: Readonly<Record<CapsuleOrigin, CapsuleLook>> = {
  week: { sticker: 'Semaine', title: 'Capsule de la semaine', picto: 'calendar', tint: 'ramune' },
  achievement: { sticker: 'Succès', title: 'Capsule d’un succès', picto: 'trophy', tint: 'wasabi' },
  edition: { sticker: 'Édition', title: 'Capsule de l’édition', picto: 'star', tint: 'sakura' },
  gift: { sticker: 'Offerte', title: 'Capsule offerte', picto: 'gift', tint: 'shiso' },
  streak: { sticker: 'Série', title: 'Capsule de ta série', picto: 'onigiri', tint: 'thon' },
};

/** Une capsule tirée au hasard montre ses chances ; celle d'une édition dit ce qu'elle contient. */
export const isRandomCapsule = (origin: CapsuleOrigin): boolean => origin !== 'edition';

// ─── La raison ──────────────────────────────────────────────────────────

/** Les gestes de la semaine, dans les phrases (D6). */
export const WEEK_GESTURES = 'publier ou retoucher ton bento, commenter, proposer un item';

const GESTURE_NOUNS: Readonly<Record<CapsuleWeekTrigger, string>> = {
  publish: 'ton bento publié',
  retouch: 'ton bento retouché',
  comment: 'ton commentaire',
  item: 'ton item proposé',
};

/**
 * Quand : « aujourd’hui », « lundi » dans les six jours, sinon « le 7
 * décembre », heure de Paris ; `null` pour une date illisible.
 */
function when(at: string, now: number): { day: string; today: boolean } | null {
  const ms = Date.parse(at);
  if (Number.isNaN(ms)) return null;
  const ago = parisDayNumber(now) - parisDayNumber(ms);
  if (ago <= 0) return { day: 'aujourd’hui', today: true };
  if (ago < 7) return { day: parisWeekday(ms), today: false };
  return { day: `le ${parisDayMonth(ms)}`, today: false };
}

/**
 * Pourquoi elle est là, en une phrase (k02, k03) : « Pour ton bento retouché
 * lundi », « Succès débloqué : Commentateur », « Le Bento du Nouvel An ·
 * contient sa vignette », « L’équipe te l’a offerte ».
 */
export function capsuleReason(capsule: MyCapsule, now: number = Date.now()): string {
  switch (capsule.origin) {
    case 'week': {
      const trigger = capsule.weekTrigger;
      const moment = when(capsule.grantedAt, now);
      if (!trigger) return 'Pour ta semaine';
      const noun = GESTURE_NOUNS[trigger];
      if (!moment) return `Pour ${noun}`;
      if (trigger === 'comment') {
        if (moment.today) return 'Pour ton commentaire d’aujourd’hui';
        return moment.day.startsWith('le ')
          ? `Pour ton commentaire du ${moment.day.slice(3)}`
          : `Pour ton commentaire de ${moment.day}`;
      }
      return `Pour ${noun} ${moment.day}`;
    }
    case 'achievement':
      return capsule.achievementTitle
        ? `Succès débloqué : ${capsule.achievementTitle}`
        : 'Succès débloqué';
    case 'edition':
      return capsule.editionTitle
        ? `${capsule.editionTitle} · contient sa vignette`
        : 'Contient la vignette de l’édition';
    case 'gift':
      return 'L’équipe te l’a offerte';
    case 'streak':
      return capsule.streakBox === 0
        ? 'Pour tes trois premiers jours de série'
        : 'Pour ta boîte pleine';
  }
}

// ─── Plusieurs capsules ─────────────────────────────────────────────────

const COUNT = new Intl.NumberFormat('fr-FR');

/** « Une capsule t’attend », « 3 capsules t’attendent ». */
export function waitingTitle(count: number): string {
  return count > 1 ? `${COUNT.format(count)} capsules t’attendent` : 'Une capsule t’attend';
}

/**
 * « du Bento du Nouvel An », « de la Saint-Valentin », « des Oscars » : le
 * titre d'une édition après « de », l'article contracté ; sans article,
 * « de l’édition Bento d’hiver ».
 */
export function ofEdition(title: string): string {
  const t = title.trim();
  const article = /^(?:(les|le|la)\s+|(l)['’]\s*)/i.exec(t);
  if (!article) return `de l’édition ${t}`;
  const rest = t.slice(article[0].length);
  switch ((article[1] ?? article[2])?.toLowerCase()) {
    case 'le':
      return `du ${rest}`;
    case 'les':
      return `des ${rest}`;
    case 'la':
      return `de la ${rest}`;
    default:
      return `de l’${rest}`;
  }
}

function joinFr(parts: readonly string[]): string {
  if (parts.length <= 1) return parts[0] ?? '';
  return `${parts.slice(0, -1).join(', ')} et ${parts[parts.length - 1]}`;
}

/**
 * Les capsules qui attendent dans l'ordre de k02 et de leur résumé : la
 * semaine, la série, puis les succès, les éditions, les cadeaux ; à provenance égale,
 * la plus ancienne d'abord. La carte de l'album montre la première.
 */
export function orderCapsules(capsules: readonly MyCapsule[]): MyCapsule[] {
  const at = (c: MyCapsule) => {
    const ms = Date.parse(c.grantedAt);
    return Number.isNaN(ms) ? 0 : ms;
  };
  return [...capsules].sort(
    (a, b) =>
      CAPSULE_ORIGINS.indexOf(a.origin) - CAPSULE_ORIGINS.indexOf(b.origin) || at(a) - at(b),
  );
}

/**
 * D'où viennent plusieurs capsules (k02) : « De la semaine, d’un succès et
 * du Bento du Nouvel An. », toujours dans cet ordre : semaine, série,
 * succès, édition, cadeau.
 */
export function capsulesSummary(capsules: readonly MyCapsule[]): string {
  const counts = new Map<CapsuleOrigin, number>();
  for (const c of capsules) counts.set(c.origin, (counts.get(c.origin) ?? 0) + 1);
  const order = CAPSULE_ORIGINS.filter((origin) => counts.has(origin));
  const parts = order.map((origin) => {
    const n = counts.get(origin) ?? 0;
    switch (origin) {
      case 'week':
        return n > 1 ? `de ${COUNT.format(n)} semaines` : 'de la semaine';
      case 'achievement':
        return n > 1 ? `de ${COUNT.format(n)} succès` : 'd’un succès';
      case 'edition': {
        const title = capsules.find((c) => c.origin === 'edition')?.editionTitle;
        if (n > 1) return `de ${COUNT.format(n)} éditions`;
        return title ? ofEdition(title) : 'd’une édition';
      }
      case 'gift':
        return n > 1 ? `de ${COUNT.format(n)} cadeaux de l’équipe` : 'd’un cadeau de l’équipe';
      case 'streak':
        return 'de ta série';
    }
  });
  const text = joinFr(parts);
  return text ? `${text.charAt(0).toUpperCase()}${text.slice(1)}.` : '';
}

// ─── La carte de l'album ────────────────────────────────────────────────

/**
 * La carte en tête de l'album (§8.2) :
 *
 * - `one` (k01) : une capsule attend, « Ouvrir » ;
 * - `many` (k02) : plusieurs, « Les voir » ouvre « Tes capsules » ;
 * - `week-opened` (k09) : celle de la semaine est ouverte, quand vient la
 *   prochaine ;
 * - `week-pending` : aucune n'attend, celle de la semaine pas encore reçue ;
 *   même carte que k09, sans bouton (hors du design, à valider) ;
 * - `first` (v02) : rien n'attend, aucune vignette encore : « Tes premières
 *   vignettes ».
 *
 * `null` quand les capsules sont fermées : la semaine ne se lit pas.
 */
export type CapsuleCardModel =
  | {
      kind: 'one';
      capsule: MyCapsule;
      eyebrow: string;
      title: string;
      detail: string;
      /** Sans réseau, pas de bouton : elle attend (v12). */
      offline: boolean;
    }
  | {
      kind: 'many';
      capsules: readonly MyCapsule[];
      origin: CapsuleOrigin;
      eyebrow: string;
      title: string;
      detail: string;
      offline: boolean;
    }
  | { kind: 'week-opened' | 'week-pending'; eyebrow: string; title: string; detail: string }
  | { kind: 'first' };

export function capsuleCardModel({
  capsules,
  week,
  owned,
  offline = false,
  now = Date.now(),
}: {
  capsules: readonly MyCapsule[];
  week: CapsuleWeek | null;
  owned: number;
  offline?: boolean;
  now?: number;
}): CapsuleCardModel | null {
  const first = capsules[0];
  if (first && capsules.length === 1) {
    return {
      kind: 'one',
      capsule: first,
      eyebrow: CAPSULE_LOOKS[first.origin].title,
      title: waitingTitle(1),
      detail: offline
        ? 'Il faut du réseau pour l’ouvrir : elle t’attend.'
        : capsuleReason(first, now),
      offline,
    };
  }
  if (first) {
    return {
      kind: 'many',
      capsules,
      origin: first.origin,
      eyebrow: 'Tes capsules',
      title: waitingTitle(capsules.length),
      detail: offline
        ? 'Il faut du réseau pour les ouvrir : elles t’attendent.'
        : capsulesSummary(capsules),
      offline,
    };
  }
  if (!week) return null;
  if (week.receivedAt && week.openedAt) {
    const next = calendarDayLabel(week.weekStart, 7);
    return {
      kind: 'week-opened',
      eyebrow: 'Capsule de la semaine',
      title: 'Ouverte cette semaine',
      detail: `La prochaine arrive dès ${next ?? 'lundi'}, à ton premier geste : ${WEEK_GESTURES}.`,
    };
  }
  if (owned === 0) return { kind: 'first' };
  return {
    kind: 'week-pending',
    eyebrow: 'Capsule de la semaine',
    title: 'Pas encore cette semaine',
    detail: `Elle arrive à ton premier geste : ${WEEK_GESTURES}.`,
  };
}

// ─── Le toast et le point ───────────────────────────────────────────────

/** Arrivée depuis moins longtemps, une capsule est « du moment » : elle a son toast. */
export const CAPSULE_TOAST_WINDOW_MS = 2 * 60_000;

/** Les capsules annoncées sur ce téléphone, par compte. */
export const announcedCapsulesKey = (userId: string) => `bento:capsules-annoncees:${userId}`;

/** Au-delà, les plus anciennes annoncées s'oublient : elles ne sont plus du moment. */
export const ANNOUNCED_CAPSULES_MAX = 100;

/**
 * Les capsules à annoncer par un toast (k01) : arrivées il y a moins de deux
 * minutes, pas encore annoncées sur ce téléphone. Une date à venir, quand
 * l'horloge du téléphone retarde sur la base, compte comme du moment.
 */
export function freshCapsules({
  capsules,
  announced,
  now,
}: {
  capsules: readonly MyCapsule[];
  announced: ReadonlySet<string>;
  now: number;
}): MyCapsule[] {
  return capsules.filter((c) => {
    if (announced.has(c.id)) return false;
    const at = Date.parse(c.grantedAt);
    return !Number.isNaN(at) && now - at < CAPSULE_TOAST_WINDOW_MS;
  });
}

/** Les identifiants annoncés, relus de leur forme rangée ; rien de lisible, aucun. */
export function parseAnnounced(stored: string | null): Set<string> {
  if (!stored) return new Set();
  try {
    const value: unknown = JSON.parse(stored);
    return new Set(
      Array.isArray(value) ? value.filter((k): k is string => typeof k === 'string') : [],
    );
  } catch {
    return new Set();
  }
}

/** Les identifiants à ranger : les anciens, puis les nouveaux, les plus récents gardés. */
export function serializeAnnounced(
  announced: ReadonlySet<string>,
  added: readonly string[],
): string {
  const all = [...announced, ...added.filter((id) => !announced.has(id))];
  return JSON.stringify(all.slice(-ANNOUNCED_CAPSULES_MAX));
}

/** « La capsule de l’édition t’attend » : le toast et la ligne du composer d'une capsule d'édition (u04-25, u05-25). */
export const EDITION_CAPSULE_TITLE = 'La capsule de l’édition t’attend';

/**
 * Le toast (k01) : le sur-titre, le message et la provenance de la capsule
 * dessinée. Une capsule d'édition seule (u04-25) : « La capsule de l’édition
 * t’attend », le titre de l'édition dessous.
 */
export function capsuleToast(
  fresh: readonly MyCapsule[],
  now: number = Date.now(),
): { title: string; message: string; origin: CapsuleOrigin } | null {
  const first = fresh[0];
  if (!first) return null;
  if (fresh.length === 1) {
    if (first.origin === 'edition' && first.editionTitle) {
      return { title: EDITION_CAPSULE_TITLE, message: first.editionTitle, origin: 'edition' };
    }
    return { title: waitingTitle(1), message: capsuleReason(first, now), origin: first.origin };
  }
  return {
    title: waitingTitle(fresh.length),
    message: capsulesSummary(fresh),
    origin: first.origin,
  };
}

/**
 * La capsule d'une édition qui attend (u05-25) : celle que le composer
 * montre au-dessus d'un bento de cette édition en ligne ; `null` sinon.
 */
export function editionCapsuleOf(
  capsules: readonly MyCapsule[],
  editionId: number | null | undefined,
): MyCapsule | null {
  if (editionId == null) return null;
  return capsules.find((c) => c.origin === 'edition' && c.editionId === editionId) ?? null;
}

/** La ligne du composer (u05-25) : « Elle contient la vignette du Bento du Nouvel An. » */
export function editionCapsuleLine(capsule: Pick<MyCapsule, 'editionTitle'>): {
  title: string;
  detail: string;
} {
  return {
    title: EDITION_CAPSULE_TITLE,
    detail: capsule.editionTitle
      ? `Elle contient la vignette ${ofEdition(capsule.editionTitle)}.`
      : 'Elle contient la vignette de l’édition.',
  };
}

/** Ce que dit le point de l'onglet Collection : « Une capsule à ouvrir ». */
export function capsuleDotLabel(count: number): string | null {
  if (!Number.isFinite(count) || count <= 0) return null;
  return count > 1
    ? `${COUNT.format(Math.floor(count))} capsules à ouvrir`
    : 'Une capsule à ouvrir';
}

/** L'onglet Collection pour le lecteur d'écran : « Collection, une capsule à ouvrir, onglet 4 sur 5 ». */
export function collectionTabLabel(capsules: number, position: number, total: number): string {
  const dot = capsuleDotLabel(capsules);
  return `Collection${dot ? `, ${dot.charAt(0).toLowerCase()}${dot.slice(1)}` : ''}, onglet ${position} sur ${total}`;
}

// ─── Les chances ────────────────────────────────────────────────────────

const RARITY_WORDS: Readonly<Record<CapsuleRarity, { label: string; plural: string }>> = {
  common: { label: 'Courante', plural: 'courantes' },
  rare: { label: 'Rare', plural: 'rares' },
  shiny: { label: 'Brillante', plural: 'brillantes' },
};

/** Les séries d'où sort une capsule (§6.3) : permanentes, sorties, cochées. */
export function capsuleSeries(catalogue: readonly CatalogueSeries[]): CatalogueSeries[] {
  return catalogue.filter((s) => s.inCapsules && s.kind === 'permanent' && !s.retired);
}

/** Les vignettes en jeu, par rareté. */
export function capsulePool(catalogue: readonly CatalogueSeries[]): Record<CapsuleRarity, number> {
  const pool: Record<CapsuleRarity, number> = { common: 0, rare: 0, shiny: 0 };
  for (const s of capsuleSeries(catalogue)) {
    for (const v of s.vignettes) {
      if (v.rarity === 'common' || v.rarity === 'rare' || v.rarity === 'shiny') pool[v.rarity] += 1;
    }
  }
  return pool;
}

export type CapsuleOdd = { rarity: CapsuleRarity; label: string; percent: number };

/**
 * Les chances affichées (D2, D17) : 85, 12 et 3 %, fixées dans le code. Une
 * rareté sans vignette en jeu reporte sa part (D9) : l'app dit alors ce que
 * tire vraiment la base, et `capsuleReportNotes` dit pourquoi. Sans le
 * catalogue, ou sans rien en jeu, les chances fixées.
 */
export function capsuleOdds(catalogue?: readonly CatalogueSeries[] | null): CapsuleOdd[] {
  const pool = catalogue ? capsulePool(catalogue) : null;
  const inPlay = pool ? pool.common + pool.rare + pool.shiny > 0 : false;
  const shares = pool && inPlay ? capsuleShares(pool) : CAPSULE_ODDS;
  return CAPSULE_RARITIES.map((rarity) => ({
    rarity,
    label: RARITY_WORDS[rarity].label,
    percent: Math.round(shares[rarity] * 100),
  }));
}

/** « 85 % », l'espace fine insécable du design. */
export const percentText = (percent: number) => `${percent} %`;

/** Les chances en une phrase, pour le lecteur d'écran : « Chances : courante 85 %, rare 12 %, brillante 3 % ». */
export function oddsAccessibilityLabel(odds: readonly CapsuleOdd[]): string {
  return `Chances : ${odds.map((o) => `${o.label.toLowerCase()} ${o.percent} %`).join(', ')}`;
}

/**
 * Pourquoi une chance a bougé : « Aucune vignette brillante en jeu pour
 * l’instant : sa part va aux rares. » Rien quand tout est en jeu, ou rien.
 */
export function capsuleReportNotes(catalogue: readonly CatalogueSeries[]): string[] {
  const pool = capsulePool(catalogue);
  if (pool.common + pool.rare + pool.shiny === 0) return [];
  return CAPSULE_RARITIES.filter((rarity) => pool[rarity] === 0).map((rarity) => {
    const target = CAPSULE_REPORT[rarity].find((r) => pool[r] > 0);
    const word = RARITY_WORDS[rarity].label.toLowerCase();
    return target
      ? `Aucune vignette ${word} en jeu pour l’instant : sa part va aux ${RARITY_WORDS[target].plural}.`
      : `Aucune vignette ${word} en jeu pour l’instant.`;
  });
}

/**
 * Le tirage, en une phrase (k08) : « La capsule tire d’abord la rareté, puis
 * une vignette de cette rareté parmi Les Popys, La bande et Les invités. »
 */
export function drawSentence(catalogue: readonly CatalogueSeries[] | null): string {
  const names = catalogue ? capsuleSeries(catalogue).map((s) => s.name) : [];
  const among = names.length > 0 ? joinFr(names) : 'les séries en jeu';
  return `La capsule tire d’abord la rareté, puis une vignette de cette rareté parmi ${among}.`;
}

/** D'où vient une capsule, dite en deux lignes. */
export type CapsuleSource = {
  origin: Exclude<CapsuleOrigin, 'gift'>;
  title: string;
  detail: string;
};

/** Celle de la série, quand elle est allumée (chantier 59, R10). */
const STREAK_SOURCE: CapsuleSource = {
  origin: 'streak',
  title: 'Une par boîte pleine',
  detail: 'Au 3e jour de ta série, puis tous les sept jours joués d’affilée.',
};

/** D'où viennent les capsules (k08, v02), une ligne par provenance. */
const CAPSULE_SOURCES: readonly CapsuleSource[] = [
  {
    origin: 'week',
    title: 'Une par semaine',
    detail:
      'Quand tu publies ou retouches ton bento, commentes ou proposes un item. La semaine commence le lundi.',
  },
  {
    origin: 'achievement',
    title: 'Une par succès',
    detail: 'Avec les mêmes chances que celle de la semaine.',
  },
  {
    origin: 'edition',
    title: 'Une par édition',
    detail: 'Avec ton bento d’édition. Elle contient sa vignette, sans hasard.',
  },
];

/** Les premières vignettes (v02) : comment elles viennent, sans les codes (45). */
const FIRST_VIGNETTES: readonly CapsuleSource[] = [
  {
    origin: 'week',
    title: 'Une capsule par semaine',
    detail: 'Publie ou retouche ton bento, commente, propose un item : ta semaine compte.',
  },
  {
    origin: 'achievement',
    title: 'Une capsule par succès',
    detail: 'Chaque succès débloqué en donne une, avec les mêmes chances.',
  },
  {
    origin: 'edition',
    title: 'La vignette des éditions',
    detail: 'Publie le bento d’une édition : sa vignette est pour toi.',
  },
];

/**
 * Une édition a sa vignette : une boîte d'éditions est dans l'album, même si sa
 * seule vignette est encore une silhouette datée. Sans elle, publier le bento
 * d'une édition ne donne rien : l'app n'en parle donc pas.
 */
export function editionsGiveVignettes(catalogue: readonly CatalogueSeries[] | null): boolean {
  return (catalogue ?? []).some(
    (s) => s.kind === 'edition' && !s.retired && s.vignettes.length > 0,
  );
}

/** D'où viennent les capsules, aujourd'hui : l'édition et la série quand elles en donnent. */
export function capsuleSources(
  catalogue: readonly CatalogueSeries[] | null,
  streakOn: boolean,
): readonly CapsuleSource[] {
  const editions = editionsGiveVignettes(catalogue);
  const sources = CAPSULE_SOURCES.filter((s) => s.origin !== 'edition' || editions);
  return streakOn ? [...sources, STREAK_SOURCE] : sources;
}

/** Comment viennent les premières vignettes, aujourd'hui. */
export function firstVignettes(
  catalogue: readonly CatalogueSeries[] | null,
): readonly CapsuleSource[] {
  const editions = editionsGiveVignettes(catalogue);
  return FIRST_VIGNETTES.filter((s) => s.origin !== 'edition' || editions);
}

/** Le lien et la feuille des chances détaillées (k08, v07). */
export const ODDS_LINK = 'Ce que contient une capsule';

/** Comment s'obtient une case vide d'une série en jeu (v07). */
export const EMPTY_CASE_IN_CAPSULES =
  'Elle peut sortir d’une capsule : celle de la semaine, ou celle d’un succès.';

/** La provenance imprimée sur la silhouette d'une vignette en jeu (v07). */
export const CAPSULE_PROVENANCE = 'Dans les capsules';

/**
 * Une vignette peut sortir d'une capsule : sa série est en jeu (§6.3), et
 * elle n'est pas légendaire, qui ne vient que d'un événement.
 */
export function vignetteInCapsules(
  vignette: { rarity: string },
  series: Pick<CatalogueSeries, 'inCapsules' | 'kind' | 'retired'>,
): boolean {
  return (
    series.inCapsules &&
    series.kind === 'permanent' &&
    !series.retired &&
    vignette.rarity !== 'legendary'
  );
}

// ─── Une ligne ──────────────────────────────────────────────────────────

/** Une ligne de « Tes capsules » pour le lecteur d'écran : provenance, raison, chances. */
export function capsuleRowLabel(
  capsule: MyCapsule,
  odds: readonly CapsuleOdd[],
  now: number = Date.now(),
): string {
  const parts = [CAPSULE_LOOKS[capsule.origin].title, capsuleReason(capsule, now)];
  if (isRandomCapsule(capsule.origin)) parts.push(oddsAccessibilityLabel(odds));
  return parts.join(', ');
}

// ─── Notifs ─────────────────────────────────────────────────────────────

/**
 * Le détail d'une ligne `capsule` de Notifs (§6.8) : `week|`,
 * `edition|Le Bento du Nouvel An`, `gift|`. `null` pour une provenance que
 * cette version ne connaît pas, ou un succès, qui a sa propre ligne.
 */
export function parseCapsuleNotification(
  detail: string | null,
): { origin: Exclude<CapsuleOrigin, 'achievement'>; editionTitle: string | null } | null {
  if (!detail) return null;
  const bar = detail.indexOf('|');
  const origin = bar < 0 ? detail : detail.slice(0, bar);
  const rest = bar < 0 ? '' : detail.slice(bar + 1).trim();
  if (origin !== 'week' && origin !== 'edition' && origin !== 'gift' && origin !== 'streak') {
    return null;
  }
  return { origin, editionTitle: origin === 'edition' && rest ? rest : null };
}

// ─── L'ouverture ────────────────────────────────────────────────────────

/** Ce que dit l'app quand l'ouverture n'a pas marché, d'après le message de la base. */
export function openCapsuleError(message: string | null | undefined): string {
  const m = message ?? '';
  if (m.includes('aucune vignette en jeu')) {
    return 'Aucune vignette n’est en jeu pour l’instant : ta capsule t’attend.';
  }
  if (m.includes('fermées') || m.includes('fermees')) {
    return 'Les capsules sont fermées pour l’instant : la tienne t’attend.';
  }
  return 'L’ouverture n’a pas marché. Réessaie.';
}

// ─── L'écran d'ouverture (lot 4) ────────────────────────────────────────

/**
 * La vignette qu'une capsule vient de donner, et sa série, lues dans le
 * catalogue de l'album ; `null` s'il ne la connaît pas encore.
 */
export function drawnVignette(
  catalogue: readonly CatalogueSeries[],
  vignetteId: string,
): { vignette: CatalogueVignette; series: CatalogueSeries } | null {
  for (const series of catalogue) {
    const vignette = series.vignettes.find((v) => v.id === vignetteId);
    if (vignette) return { vignette, series };
  }
  return null;
}

/** Les trois emballages d'une capsule (D14 du design), tirés au hasard. */
export const CAPSULE_WRAPS = ['capsule', 'furoshiki', 'onigiri'] as const;
export type CapsuleWrapKind = (typeof CAPSULE_WRAPS)[number];

/** Leur nom, pour le lecteur d'écran (`EMBALLAGES` du design). */
const WRAP_NAMES: Readonly<Record<CapsuleWrapKind, string>> = {
  capsule: 'capsule de distributeur',
  furoshiki: 'furoshiki',
  onigiri: 'onigiri',
};

/**
 * L'emballage d'une capsule, tiré d'après son identifiant (D11) : au hasard
 * pour l'œil, le même à chaque retour sur l'écran, sans rien garder. FNV-1a
 * sur 32 bits, puis le reste de la division par trois.
 */
export function capsuleWrap(capsuleId: string): CapsuleWrapKind {
  let hash = 0x811c9dc5;
  for (let i = 0; i < capsuleId.length; i += 1) {
    hash ^= capsuleId.charCodeAt(i);
    hash = Math.imul(hash, 0x01000193) >>> 0;
  }
  return CAPSULE_WRAPS[hash % CAPSULE_WRAPS.length] ?? 'capsule';
}

/** L'emballage décrit : « Capsule de la semaine, emballage furoshiki » (§8.3). */
export function wrapAccessibilityLabel(origin: CapsuleOrigin, wrap: CapsuleWrapKind): string {
  return `${CAPSULE_LOOKS[origin].title}, emballage ${WRAP_NAMES[wrap]}`;
}

/**
 * Le haut de l'écran d'ouverture (k03) : la provenance en sur-titre, la
 * raison en titre. L'objet n'y est pas nommé : devant un furoshiki,
 * « capsule » sonnerait faux. Sous l'emballage, une capsule d'édition dit ce
 * qu'elle contient, à la place des chances.
 */
export function openingHeading(
  capsule: MyCapsule,
  now: number = Date.now(),
): { eyebrow: string; title: string; contains: string | null } {
  switch (capsule.origin) {
    case 'week':
      return { eyebrow: 'Cette semaine', title: capsuleReason(capsule, now), contains: null };
    case 'achievement':
      return {
        eyebrow: 'Succès débloqué',
        title: capsule.achievementTitle ?? 'Un succès',
        contains: null,
      };
    case 'edition':
      return {
        eyebrow: 'Édition',
        title: 'Pour ton bento d’édition',
        contains: capsule.editionTitle
          ? `Contient la vignette de l’édition : ${capsule.editionTitle}.`
          : 'Contient la vignette de l’édition.',
      };
    case 'gift':
      return { eyebrow: 'Offerte', title: 'L’équipe te l’a offerte', contains: null };
    case 'streak':
      return {
        eyebrow: 'Ta série',
        title: capsule.streakBox === 0 ? 'Tes trois premiers jours' : 'Ta boîte est pleine',
        contains: null,
      };
  }
}

/** Sous l'emballage, au repos et pendant l'appui (k03, k04). */
export const HOLD_HINT = { idle: 'Maintiens pour ouvrir', holding: 'Continue d’appuyer…' } as const;

/** Ce que dit la révélation (k06). */
export type CapsuleReveal = {
  /** L'étiquette au-dessus : « Nouvelle », « Double · ×4 ». */
  badge: string;
  /** Une nouvelle s'imprime en encre, un double sur le riz. */
  badgeTone: 'ink' | 'rice';
  name: string;
  /** « Les Popys · n° 6 sur 9 ». */
  seriesLine: string;
  /** Un double, ou une brillante nouvelle tirée au hasard ; sinon rien. */
  note: string | null;
  /** Ce que lit le lecteur d'écran en arrivant. */
  announcement: string;
  /** Les confettis : une brillante nouvelle seulement. */
  confetti: boolean;
};

/**
 * La révélation d'une ouverture (k06) : nouvelle, double (« ×4 »), ou
 * brillante, avec sa part des capsules quand le hasard l'a donnée.
 */
export function capsuleReveal({
  vignette,
  series,
  isNew,
  copies,
  origin,
  odds,
}: {
  vignette: { name: string; number: number; rarity: VignetteRarity };
  series: { name: string; size: number };
  isNew: boolean;
  copies: number;
  origin: CapsuleOrigin;
  odds: readonly CapsuleOdd[];
}): CapsuleReveal {
  const count = Math.max(1, Math.floor(copies));
  const rarity = RARITY_LABELS[vignette.rarity];
  const shiny = vignette.rarity === 'shiny';
  const shinyPart = odds.find((o) => o.rarity === 'shiny')?.percent;
  let note: string | null = null;
  if (!isNew) note = `Tu l’avais déjà : elle rejoint sa case, ×${count}.`;
  else if (shiny && isRandomCapsule(origin) && shinyPart !== undefined) {
    note = `Brillante : ${percentText(shinyPart)} des capsules en donnent une.`;
  }
  const what = `${vignette.name}, ${series.name}, ${rarity.toLowerCase()}`;
  return {
    badge: isNew ? 'Nouvelle' : `Double · ×${count}`,
    badgeTone: isNew ? 'ink' : 'rice',
    name: vignette.name,
    seriesLine: `${series.name} · n° ${vignette.number} sur ${series.size}`,
    note,
    announcement: isNew ? `Nouvelle vignette : ${what}` : `Double : ${what}, ×${count}`,
    confetti: isNew && shiny,
  };
}
