/**
 * La collection de l'app mobile, côté back-office. Chantier 43, §7 de
 * `docs/UX-43-ALBUM-VIGNETTES.md`.
 *
 * Depuis la migration `20261208200000_collection_socle.sql`, une série est une
 * ligne de `vignette_series`, une vignette une case de sa série (de 1 à 9), un
 * exemplaire une ligne de `vignette_copies` d'un compte gardé. La base garde
 * les règles : une série se publie complète ; une case s'ajoute ou se retire
 * en brouillon seulement ; la rareté se fige au premier exemplaire ; une
 * vignette qui a des exemplaires ne se supprime pas ; seuls les comptes gardés
 * collectionnent. Le back-office les explique avant de se faire refuser.
 *
 * Deux moitiés, comme `achievements.ts`. Les fonctions pures d'abord,
 * testées par `collection.test.ts`. Les accès à la base ensuite, qui prennent
 * leur client en paramètre pour être rejoués contre le Supabase local par
 * `scripts/check-collection-bo.ts`.
 */
import type { SupabaseClient } from '@supabase/supabase-js';
import {
  RARITY_LABELS,
  SERIES_SIZE_MAX,
  SERIES_TEXT_MAX,
  VIGNETTE_CONTENTS,
  VIGNETTE_RARITIES,
  VIGNETTE_SERIES_KINDS,
  VIGNETTE_TEXT_MAX,
  isAchievementPopy,
  isAchievementTint,
  isImageContent,
  vignetteQuoteMeta,
} from '@bento-pop/supabase-mobile/bento';
import type {
  AchievementPopy,
  AchievementTint,
  Database,
  VignetteContent,
  VignetteCopySource,
  VignetteRarity,
  VignetteSeriesKind,
  VignetteSeriesStatus,
} from '@bento-pop/supabase-mobile/types';
import type { BoxItem, CoreVignette, Rarete } from './vignette/core';

export type MobileClient = SupabaseClient<Database>;

export type Checked<T> = { ok: true; value: T } | { ok: false; error: string };
export type Done<T = undefined> = Checked<T>;

// ─── Les mots ────────────────────────────────────────────────────────────

// Les listes fermées et les limites sont celles du paquet partagé (§8.1), que
// l'app et le site lisent aussi.
export {
  RARITY_LABELS,
  SERIES_SIZE_MAX,
  SERIES_TEXT_MAX,
  VIGNETTE_CONTENTS,
  VIGNETTE_RARITIES,
  VIGNETTE_TEXT_MAX,
  VIGNETTE_SERIES_KINDS as SERIES_KINDS,
  isImageContent,
};

export const SERIES_KIND_LABELS: Record<VignetteSeriesKind, string> = {
  permanent: 'Permanente',
  edition: 'Éditions',
  episode: 'Épisodes',
  event: 'Événement',
};

export const SERIES_STATUS_LABELS: Record<VignetteSeriesStatus, string> = {
  draft: 'Brouillon',
  scheduled: 'Programmée',
  published: 'Publiée',
  retired: 'Retirée',
};

export const CONTENT_LABELS: Record<VignetteContent, string> = {
  popy: 'Une Popy',
  cutout: 'Une photo détourée',
  full: 'Une photo pleine',
  wide: 'Une image 16:9',
  quote: 'Une réplique',
};

const RARITY_TO_CORE: Record<VignetteRarity, Rarete> = {
  common: 'courante',
  rare: 'rare',
  shiny: 'brillante',
  legendary: 'legendaire',
};

export const SOURCE_LABELS: Record<VignetteCopySource, string> = {
  gift: 'Don de l’équipe',
  capsule: 'Capsule',
  code: 'Code',
  event: 'Événement',
  trade: 'Échange',
};

// ─── Les règles, sans base ───────────────────────────────────────────────

/** En caractères, comme `char_length` : un emoji compte pour un. */
export function charCount(text: string): number {
  return Array.from(text).length;
}

/** Espaces de bord retirés, retours à la ligne et espaces multiples resserrés. */
function clean(text: string | null | undefined): string {
  return (text ?? '').replace(/\s+/g, ' ').trim();
}

/** Un texte facultatif : `null` s'il est vide, refusé s'il dépasse. */
function optionalText(
  raw: string | null | undefined,
  max: number,
  label: string,
): Checked<string | null> {
  const value = clean(raw);
  if (!value) return { ok: true, value: null };
  if (charCount(value) > max) return { ok: false, error: `${label} : ${max} caractères au plus.` };
  return { ok: true, value };
}

function requiredText(raw: string | null | undefined, max: number, label: string): Checked<string> {
  const value = clean(raw);
  if (!value) return { ok: false, error: `${label} : à remplir.` };
  if (charCount(value) > max) return { ok: false, error: `${label} : ${max} caractères au plus.` };
  return { ok: true, value };
}

const IMAGE_URL = /^https?:\/\/\S+$/;
const ISO_DATE = /^\d{4}-\d{2}-\d{2}$/;

function optionalDate(raw: string | null | undefined, label: string): Checked<string | null> {
  const value = clean(raw);
  if (!value) return { ok: true, value: null };
  if (!ISO_DATE.test(value) || Number.isNaN(Date.parse(`${value}T00:00:00Z`))) {
    return { ok: false, error: `${label} : une date.` };
  }
  return { ok: true, value };
}

/** Ce que la fiche d'une série envoie, tel que saisi. */
export type SeriesInput = {
  name: string;
  intro: string;
  kind: string;
  tint: string;
  coverUrl: string;
};

export type SeriesValues = {
  name: string;
  intro: string | null;
  kind: VignetteSeriesKind;
  /** Le couvercle d'une boîte complète sans illustration. */
  tint: AchievementTint;
  coverUrl: string | null;
};

export function validateSeriesInput(input: SeriesInput): Checked<SeriesValues> {
  const name = requiredText(input.name, SERIES_TEXT_MAX.name, 'Nom');
  if (!name.ok) return name;
  const intro = optionalText(input.intro, SERIES_TEXT_MAX.intro, 'Présentation');
  if (!intro.ok) return intro;
  if (!VIGNETTE_SERIES_KINDS.includes(input.kind as VignetteSeriesKind)) {
    return { ok: false, error: 'Choisis un type de série.' };
  }
  if (!isAchievementTint(input.tint)) return { ok: false, error: 'Choisis une teinte.' };
  const cover = clean(input.coverUrl);
  if (cover && !IMAGE_URL.test(cover)) return { ok: false, error: 'Illustration : une adresse.' };
  return {
    ok: true,
    value: {
      name: name.value,
      intro: intro.value,
      kind: input.kind as VignetteSeriesKind,
      tint: input.tint,
      coverUrl: cover || null,
    },
  };
}

/** Ce que la fiche d'une vignette envoie, tel que saisi. */
export type VignetteInput = {
  name: string;
  content: string;
  popy: string;
  imageUrl: string;
  quoteText: string;
  quoteEpisode: string;
  quoteDate: string;
  tint: string;
  rarity: string;
  provenance: string;
  backText: string;
  isGuest: boolean;
  guestConsentAt: string;
  guestConsentNote: string;
};

export type VignetteValues = {
  name: string;
  content: VignetteContent;
  popy: AchievementPopy | null;
  imageUrl: string | null;
  quoteText: string | null;
  quoteEpisode: string | null;
  quoteDate: string | null;
  tint: AchievementTint;
  rarity: VignetteRarity;
  provenance: string | null;
  backText: string | null;
  isGuest: boolean;
  guestConsentAt: string | null;
  guestConsentNote: string | null;
};

/**
 * Vérifie une fiche de vignette avec les limites de la base. Les champs d'un
 * autre contenu sont vidés : une Popy n'a pas d'image, une réplique pas de
 * Popy. Une case incomplète passe ici (un brouillon s'enregistre en
 * chemin) ; `vignetteMissing` dit ce qui manque.
 */
export function validateVignetteInput(
  input: VignetteInput,
  seriesKind: VignetteSeriesKind,
): Checked<VignetteValues> {
  const name = requiredText(input.name, VIGNETTE_TEXT_MAX.name, 'Nom');
  if (!name.ok) return name;
  if (!VIGNETTE_CONTENTS.includes(input.content as VignetteContent)) {
    return { ok: false, error: 'Choisis le contenu de la vignette.' };
  }
  const content = input.content as VignetteContent;
  if (!isAchievementTint(input.tint)) return { ok: false, error: 'Choisis une teinte.' };
  if (!VIGNETTE_RARITIES.includes(input.rarity as VignetteRarity)) {
    return { ok: false, error: 'Choisis une rareté.' };
  }
  const rarity = input.rarity as VignetteRarity;
  if (rarity === 'legendary' && seriesKind !== 'event') {
    return { ok: false, error: 'La légendaire est réservée aux séries d’événement.' };
  }

  let popy: AchievementPopy | null = null;
  if (content === 'popy' && input.popy) {
    if (!isAchievementPopy(input.popy)) return { ok: false, error: 'Choisis une Popy.' };
    popy = input.popy;
  }
  let imageUrl: string | null = null;
  if (isImageContent(content)) {
    const url = clean(input.imageUrl);
    if (url && !IMAGE_URL.test(url)) return { ok: false, error: 'Image : une adresse.' };
    imageUrl = url || null;
  }
  let quoteText: string | null = null;
  let quoteEpisode: string | null = null;
  let quoteDate: string | null = null;
  if (content === 'quote') {
    const text = optionalText(input.quoteText, VIGNETTE_TEXT_MAX.quoteText, 'Réplique');
    if (!text.ok) return text;
    const episode = optionalText(input.quoteEpisode, VIGNETTE_TEXT_MAX.quoteEpisode, 'Épisode');
    if (!episode.ok) return episode;
    const date = optionalDate(input.quoteDate, 'Date de la réplique');
    if (!date.ok) return date;
    quoteText = text.value;
    quoteEpisode = episode.value;
    quoteDate = date.value;
  }
  const provenance = optionalText(input.provenance, VIGNETTE_TEXT_MAX.provenance, 'Provenance');
  if (!provenance.ok) return provenance;
  const backText = optionalText(input.backText, VIGNETTE_TEXT_MAX.backText, 'Texte du dos');
  if (!backText.ok) return backText;

  let guestConsentAt: string | null = null;
  let guestConsentNote: string | null = null;
  if (input.isGuest) {
    const at = optionalDate(input.guestConsentAt, 'Date de l’accord');
    if (!at.ok) return at;
    const note = optionalText(
      input.guestConsentNote,
      VIGNETTE_TEXT_MAX.guestConsentNote,
      'Trace de l’accord',
    );
    if (!note.ok) return note;
    guestConsentAt = at.value;
    guestConsentNote = note.value;
  }

  return {
    ok: true,
    value: {
      name: name.value,
      content,
      popy,
      imageUrl,
      quoteText,
      quoteEpisode,
      quoteDate,
      tint: input.tint,
      rarity,
      provenance: provenance.value,
      backText: backText.value,
      isGuest: input.isGuest,
      guestConsentAt,
      guestConsentNote,
    },
  };
}

/**
 * Ce qui manque à une case pour être complète, la règle de
 * `vignette_complete` : le contenu de son type, et l'accord écrit d'un invité.
 */
export function vignetteMissing(
  v: Pick<
    VignetteValues,
    | 'content'
    | 'popy'
    | 'imageUrl'
    | 'quoteText'
    | 'isGuest'
    | 'guestConsentAt'
    | 'guestConsentNote'
  >,
): string[] {
  const missing: string[] = [];
  if (v.content === 'popy' && !v.popy) missing.push('la Popy');
  if (isImageContent(v.content) && !v.imageUrl) missing.push('l’image');
  if (v.content === 'quote' && !v.quoteText) missing.push('la réplique');
  if (v.isGuest && (!v.guestConsentAt || !v.guestConsentNote)) {
    missing.push('l’accord écrit de l’invité');
  }
  return missing;
}

/** « a, b et c ». */
export function frenchList(parts: readonly string[]): string {
  if (parts.length <= 1) return parts[0] ?? '';
  return `${parts.slice(0, -1).join(', ')} et ${parts[parts.length - 1]}`;
}

/**
 * Pourquoi une série ne se publie pas encore, ou `[]` : la règle de
 * `vignette_series_guard`, en phrases.
 */
export function publishBlockers(
  vignettes: readonly (Parameters<typeof vignetteMissing>[0] & { name: string; number: number })[],
): string[] {
  if (vignettes.length === 0) return ['Ajoute au moins une vignette.'];
  const blockers: string[] = [];
  if (vignettes.length > SERIES_SIZE_MAX) {
    blockers.push(`${SERIES_SIZE_MAX} vignettes au plus par série.`);
  }
  const numbers = vignettes.map((v) => v.number).sort((a, b) => a - b);
  if (numbers.some((n, i) => n !== i + 1)) {
    blockers.push(`Les cases se suivent, de 1 à ${vignettes.length}.`);
  }
  for (const v of [...vignettes].sort((a, b) => a.number - b.number)) {
    const missing = vignetteMissing(v);
    if (missing.length > 0) {
      blockers.push(`Case ${v.number}, « ${v.name} » : il manque ${frenchList(missing)}.`);
    }
  }
  return blockers;
}

/**
 * Le statut à montrer : une série programmée dont l'heure est passée est
 * sortie (D7), sans que personne ne touche au back-office.
 */
export function effectiveStatus(
  s: { status: VignetteSeriesStatus; publishAt: string | null },
  now: Date = new Date(),
): VignetteSeriesStatus {
  if (s.status === 'scheduled' && s.publishAt && Date.parse(s.publishAt) <= now.getTime()) {
    return 'published';
  }
  return s.status;
}

/** Sortie : publiée, programmée passée ou retirée. On peut alors en donner. */
export function isReleased(
  s: { status: VignetteSeriesStatus; publishAt: string | null },
  now: Date = new Date(),
): boolean {
  const st = effectiveStatus(s, now);
  return st === 'published' || st === 'retired';
}

export type SeriesAction = 'publish' | 'schedule' | 'draft' | 'retire' | 'republish';

/**
 * Les gestes possibles sur une série, selon son statut et ses exemplaires :
 * un brouillon se publie ou se programme ; une série programmée se publie
 * tout de suite, se reprogramme ou revient en brouillon ; une série sortie
 * se retire, et revient en brouillon tant que personne n'en a ; une série
 * retirée se republie.
 */
export function seriesActions(
  s: { status: VignetteSeriesStatus; publishAt: string | null },
  copies: number,
  now: Date = new Date(),
): SeriesAction[] {
  const st = effectiveStatus(s, now);
  if (st === 'draft') return ['publish', 'schedule'];
  if (st === 'scheduled') return ['publish', 'schedule', 'draft'];
  if (st === 'published') return copies > 0 ? ['retire'] : ['retire', 'draft'];
  return ['republish'];
}

/** Une heure de sortie, saisie en heure de Paris, à venir. */
export function checkScheduleDate(iso: string, now: Date = new Date()): Checked<string> {
  const t = Date.parse(iso);
  if (Number.isNaN(t)) return { ok: false, error: 'Choisis une date et une heure.' };
  if (t <= now.getTime()) {
    return { ok: false, error: 'L’heure de sortie est passée : publie tout de suite.' };
  }
  return { ok: true, value: new Date(t).toISOString() };
}

/** La place d'une série créée : après la dernière, de dix en dix. */
export function nextPosition(rows: readonly { position: number }[]): number {
  return rows.reduce((max, r) => Math.max(max, r.position), 0) + 10;
}

/**
 * Monte ou descend une ligne d'un cran, et renumérote de dix en dix : rend
 * seulement les lignes dont la place change. Rien quand elle est au bout.
 */
export function moveRow(
  rows: readonly { id: string; position: number }[],
  id: string,
  direction: 'up' | 'down',
): { id: string; position: number }[] {
  const order = [...rows].sort((a, b) => a.position - b.position || a.id.localeCompare(b.id));
  const from = order.findIndex((r) => r.id === id);
  const to = direction === 'up' ? from - 1 : from + 1;
  if (from < 0 || to < 0 || to >= order.length) return [];
  const moved = order[from];
  const other = order[to];
  if (!moved || !other) return [];
  order[from] = other;
  order[to] = moved;
  return order.flatMap((row, index) => {
    const position = (index + 1) * 10;
    return row.position === position ? [] : [{ id: row.id, position }];
  });
}

/**
 * Déplace un élément d'une liste à une autre place (le glisser-déposer),
 * sans toucher à l'original.
 */
export function moveInOrder<T>(order: readonly T[], from: number, to: number): T[] {
  const next = [...order];
  if (from < 0 || from >= next.length || to < 0 || to >= next.length || from === to) return next;
  const [item] = next.splice(from, 1);
  if (item === undefined) return [...order];
  next.splice(to, 0, item);
  return next;
}

/**
 * Les chiffres d'une série : exemplaires vivants, comptes qui l'ont
 * complétée. Une boîte est complète quand un compte a au moins un exemplaire
 * vivant de chacune de ses cases.
 */
export function seriesStats(
  vignetteIds: readonly string[],
  copies: readonly { vignetteId: string; userId: string }[],
): { copies: number; collectors: number; completedBy: number } {
  if (vignetteIds.length === 0) return { copies: 0, collectors: 0, completedBy: 0 };
  const ids = new Set(vignetteIds);
  const owned = new Map<string, Set<string>>();
  let count = 0;
  for (const c of copies) {
    if (!ids.has(c.vignetteId)) continue;
    count += 1;
    const set = owned.get(c.userId) ?? new Set<string>();
    set.add(c.vignetteId);
    owned.set(c.userId, set);
  }
  let completedBy = 0;
  for (const set of owned.values()) if (set.size === ids.size) completedBy += 1;
  return { copies: count, collectors: owned.size, completedBy };
}

/** « 3 sur 6 (50 %) », la part des comptes gardés qui ont complété une boîte. */
export function shareText(part: number, total: number): string {
  if (total <= 0) return '0';
  const pct = Math.round((part / total) * 100);
  return `${part.toLocaleString('fr-FR')} sur ${total.toLocaleString('fr-FR')} (${pct}\u00a0%)`;
}

/** \u00ab 1 exemplaire \u00bb, \u00ab 3 exemplaires \u00bb : 0 et 1 restent au singulier. */
export function plural(n: number, one: string, many: string): string {
  return `${n.toLocaleString('fr-FR')} ${n > 1 ? many : one}`;
}

/** « Ép. 138 · 17 déc. 2026 », ce que la réplique affiche sous son texte, comme dans l'app. */
export const quoteMeta = vignetteQuoteMeta;

/** Une vignette du back-office, dans les mots du dessin du design. */
export function toCoreVignette(
  v: Pick<
    VignetteValues,
    | 'name'
    | 'content'
    | 'popy'
    | 'imageUrl'
    | 'quoteText'
    | 'quoteEpisode'
    | 'quoteDate'
    | 'tint'
    | 'rarity'
    | 'provenance'
    | 'backText'
  > & { number?: number | null },
  series: { name: string; size: number },
): CoreVignette {
  const kind =
    v.content === 'cutout'
      ? 'photo'
      : v.content === 'full'
        ? 'full'
        : v.content === 'wide'
          ? 'image'
          : v.content === 'quote'
            ? 'quote'
            : 'popy';
  return {
    kind,
    mood: v.popy,
    src: v.imageUrl,
    quote: v.quoteText,
    quoteMeta: quoteMeta(v.quoteEpisode, v.quoteDate),
    name: v.name,
    series: series.name,
    number: v.number ?? null,
    total: series.size,
    rarity: RARITY_TO_CORE[v.rarity],
    tint: v.tint,
    back: v.backText,
    provenance: v.provenance,
  };
}

// ─── La fiche d'une vignette ─────────────────────────────────────────────

/**
 * La largeur où l'on mesure le nom (D9) : la plus petite vignette M de
 * l'app, une case de trois sixièmes dans la boîte d'un iPhone SE (343 points
 * de large). Tout le cadre suit `--u`, donc deux lignes ici en font deux
 * partout ; la plus petite largeur garde la marge des arrondis.
 */
export const NAME_PROBE_WIDTH = 158;

/**
 * Les images d'une vignette, recadrées à la fenêtre du cadre (D8) : la photo
 * détourée en PNG transparent, 50 sur 54 ; la photo pleine en 5:7, la
 * fenêtre de la petite vignette (la grande, presque carrée, en rogne un
 * huitième en haut et en bas) ; l'image en écran 16:9. Rangées dans le
 * bucket `vignettes` du Supabase du site, lues par l'optimiseur.
 */
export const IMAGE_SPECS = {
  cutout: {
    format: 'png',
    aspect: 50 / 54,
    targetSize: 800,
    prefix: 'detourees/',
    transparent: true,
    label: 'Photo détourée · PNG transparent · 50:54',
  },
  full: {
    format: 'webp',
    aspect: 5 / 7,
    targetSize: 800,
    prefix: 'photos/',
    transparent: false,
    label: 'Photo pleine · 5:7',
  },
  wide: {
    format: 'webp',
    aspect: 16 / 9,
    targetSize: 960,
    prefix: 'images/',
    transparent: false,
    label: 'Image · 16:9',
  },
} as const;

/**
 * La provenance proposée d'après le type de série (§6.2), écrite sur la case
 * vide : une valeur à prendre telle quelle, ou seulement un exemple à
 * compléter.
 */
export function provenanceSuggestion(kind: VignetteSeriesKind): {
  value: string | null;
  example: string;
} {
  switch (kind) {
    case 'permanent':
      return { value: 'Dans les capsules', example: 'Dans les capsules' };
    case 'edition':
      return { value: null, example: 'Édition du 4 janvier 2027' };
    case 'episode':
      return { value: null, example: 'Code de l’épisode 142' };
    case 'event':
      return { value: null, example: 'Au stand Bento Pop, du 8 au 11 juillet' };
  }
}

/** La fiche, remplie : celle d'une case, ou une case neuve de la série. */
export function vignetteInputOf(
  v: VignetteValues | null,
  seriesKind: VignetteSeriesKind,
): VignetteInput {
  if (!v) {
    return {
      name: '',
      content: 'popy',
      popy: '',
      imageUrl: '',
      quoteText: '',
      quoteEpisode: '',
      quoteDate: '',
      tint: 'yolk',
      rarity: 'common',
      provenance: provenanceSuggestion(seriesKind).value ?? '',
      backText: '',
      isGuest: false,
      guestConsentAt: '',
      guestConsentNote: '',
    };
  }
  return {
    name: v.name,
    content: v.content,
    popy: v.popy ?? '',
    imageUrl: v.imageUrl ?? '',
    quoteText: v.quoteText ?? '',
    quoteEpisode: v.quoteEpisode ?? '',
    quoteDate: v.quoteDate ?? '',
    tint: v.tint,
    rarity: v.rarity,
    provenance: v.provenance ?? '',
    backText: v.backText ?? '',
    isGuest: v.isGuest,
    guestConsentAt: v.guestConsentAt ?? '',
    guestConsentNote: v.guestConsentNote ?? '',
  };
}

/**
 * Pourquoi une rareté n'est pas proposée, ou `null` : la légendaire est
 * réservée aux séries d'événement ; une case déjà distribuée garde la sienne.
 */
export function rarityLock(
  rarity: VignetteRarity,
  seriesKind: VignetteSeriesKind,
  before: { rarity: VignetteRarity; everCopied: boolean } | null,
): string | null {
  if (before?.everCopied && rarity !== before.rarity) {
    return 'Des comptes l’ont déjà : sa rareté ne change plus.';
  }
  if (rarity === 'legendary' && seriesKind !== 'event') {
    return 'Réservée aux séries d’événement.';
  }
  return null;
}

/**
 * La vignette telle qu'on la saisit, pour l'aperçu en direct : rien n'y est
 * refusé, un champ invalide est seulement ignoré.
 */
export function previewVignette(
  input: VignetteInput,
  series: { name: string },
  number: number,
  total: number,
): CoreVignette {
  const content = VIGNETTE_CONTENTS.includes(input.content as VignetteContent)
    ? (input.content as VignetteContent)
    : 'popy';
  const rarity = VIGNETTE_RARITIES.includes(input.rarity as VignetteRarity)
    ? (input.rarity as VignetteRarity)
    : 'common';
  const date = ISO_DATE.test(input.quoteDate) ? input.quoteDate : null;
  return toCoreVignette(
    {
      name: clean(input.name) || 'Nom de la vignette',
      content,
      popy: isAchievementPopy(input.popy) ? input.popy : null,
      imageUrl: IMAGE_URL.test(clean(input.imageUrl)) ? clean(input.imageUrl) : null,
      quoteText: clean(input.quoteText) || null,
      quoteEpisode: clean(input.quoteEpisode) || null,
      quoteDate: date,
      tint: isAchievementTint(input.tint) ? input.tint : 'yolk',
      rarity,
      provenance: clean(input.provenance) || null,
      backText: clean(input.backText) || null,
      number,
    },
    { name: clean(series.name), size: total },
  );
}

/**
 * Les cases de la boîte autour de celle qu'on édite, soulignée : les autres
 * telles qu'enregistrées, la courante telle que saisie, ajoutée au bout si
 * elle est neuve.
 */
export function previewBoxItems(
  series: { name: string },
  vignettes: readonly VignetteRow[],
  currentId: string | null,
  current: CoreVignette,
  emptyOthers = false,
): BoxItem[] {
  const total = vignettes.length + (currentId ? 0 : 1);
  const items: BoxItem[] = vignettes.map((v) =>
    v.id === currentId
      ? { ...current, number: v.number, total, current: true }
      : {
          ...toCoreVignette(v, { name: series.name, size: total }),
          empty: emptyOthers,
        },
  );
  if (!currentId) items.push({ ...current, number: total, total, current: true });
  return items;
}

// ─── La base ─────────────────────────────────────────────────────────────

export class CollectionNotMigrated extends Error {
  constructor() {
    super('La migration de la collection n’est pas encore jouée sur cette base.');
  }
}

/** Une table absente : la migration du 43 n'est pas jouée (`42P01`, `PGRST205`). */
function isMissingTable(error: { code?: string; message: string }): boolean {
  return error.code === '42P01' || error.code === 'PGRST205' || error.code === '42703';
}

export function fail(what: string, error: { code?: string; message: string }): never {
  if (isMissingTable(error)) throw new CollectionNotMigrated();
  throw new Error(`${what} : ${error.message}`);
}

/** Le message de la base, sans le nom de la table qu'il préfixe. */
export function dbError(error: { message: string; code?: string }): string {
  if (error.code === '23503')
    return 'Des comptes en ont des exemplaires : elle ne se supprime pas.';
  if (error.code === '23505') return 'Deux cases portent le même numéro.';
  const m = error.message.match(/^(?:vignette_series|vignettes|vignette_copies) : (.+)$/);
  if (m?.[1]) return m[1].charAt(0).toUpperCase() + m[1].slice(1) + '.';
  return error.message;
}

const PAGE = 1000;

/**
 * Lit des séries. Une base sans la migration du 44 (le back-office redéployé
 * avant elle) n'a pas `announced_at` : on relit sans elle, la série jamais
 * annoncée, et la rubrique du 43 marche comme avant. `in_capsules` vient du
 * 43 : elle se lit telle quelle (recette du lot 6).
 */
async function readSeries(
  what: string,
  read: (
    columns: string,
  ) => PromiseLike<{ data: unknown; error: { code?: string; message: string } | null }>,
): Promise<DbSeries[]> {
  let res = await read(SERIES_COLUMNS);
  const before44 = res.error?.code === '42703';
  if (before44) res = await read(SERIES_COLUMNS_43);
  if (res.error) fail(what, res.error);
  const rows = (res.data ?? []) as DbSeries[];
  return before44 ? rows.map((r) => ({ ...r, announced_at: null })) : rows;
}

/** Lit toutes les lignes, mille par mille (la limite de l'API). */

export async function readAll<T>(
  page: (
    from: number,
    to: number,
  ) => PromiseLike<{ data: T[] | null; error: { code?: string; message: string } | null }>,
  what: string,
): Promise<T[]> {
  const all: T[] = [];
  for (let from = 0; ; from += PAGE) {
    const { data, error } = await page(from, from + PAGE - 1);
    if (error) fail(what, error);
    const rows = data ?? [];
    all.push(...rows);
    if (rows.length < PAGE) return all;
  }
}

export type SeriesRow = {
  id: string;
  name: string;
  intro: string | null;
  kind: VignetteSeriesKind;
  position: number;
  status: VignetteSeriesStatus;
  publishAt: string | null;
  coverUrl: string | null;
  tint: AchievementTint;
  updatedAt: string;
  /** Chantier 44 : une série permanente cochée entre dans le tirage des capsules. */
  inCapsules: boolean;
  /** Chantier 44 : l'heure de son annonce par push, une seule fois. */
  announcedAt: string | null;
};

export type VignetteRow = VignetteValues & {
  id: string;
  seriesId: string;
  number: number;
  /** Ses exemplaires vivants. */
  copies: number;
  /** Tous ses exemplaires, retirés compris : la rareté se fige dès le premier. */
  everCopied: boolean;
};

export type SeriesListRow = SeriesRow & {
  size: number;
  incomplete: number;
  copies: number;
  completedBy: number;
};

const SERIES_COLUMNS =
  'id, name, intro, kind, position, status, publish_at, cover_url, tint, updated_at, in_capsules, announced_at';
/** Les colonnes d'une série avant le chantier 44, sans `announced_at`. */
const SERIES_COLUMNS_43 =
  'id, name, intro, kind, position, status, publish_at, cover_url, tint, updated_at, in_capsules';
const VIGNETTE_COLUMNS =
  'id, series_id, number, name, content, popy, image_url, quote_text, quote_episode, quote_date, tint, rarity, provenance, back_text, is_guest, guest_consent_at, guest_consent_note';

type DbSeries = Pick<
  Database['public']['Tables']['vignette_series']['Row'],
  | 'id'
  | 'name'
  | 'intro'
  | 'kind'
  | 'position'
  | 'status'
  | 'publish_at'
  | 'cover_url'
  | 'tint'
  | 'updated_at'
  | 'in_capsules'
  | 'announced_at'
>;
type DbVignette = Pick<
  Database['public']['Tables']['vignettes']['Row'],
  | 'id'
  | 'series_id'
  | 'number'
  | 'name'
  | 'content'
  | 'popy'
  | 'image_url'
  | 'quote_text'
  | 'quote_episode'
  | 'quote_date'
  | 'tint'
  | 'rarity'
  | 'provenance'
  | 'back_text'
  | 'is_guest'
  | 'guest_consent_at'
  | 'guest_consent_note'
>;

function seriesFromDb(row: DbSeries): SeriesRow {
  return {
    id: row.id,
    name: row.name,
    intro: row.intro,
    kind: row.kind,
    position: row.position,
    status: row.status,
    publishAt: row.publish_at,
    coverUrl: row.cover_url,
    tint: row.tint,
    updatedAt: row.updated_at,
    inCapsules: row.in_capsules,
    announcedAt: row.announced_at,
  };
}

function vignetteFromDb(row: DbVignette, copies: number, everCopied: boolean): VignetteRow {
  return {
    id: row.id,
    seriesId: row.series_id,
    number: row.number,
    name: row.name,
    content: row.content,
    popy: row.popy,
    imageUrl: row.image_url,
    quoteText: row.quote_text,
    quoteEpisode: row.quote_episode,
    quoteDate: row.quote_date,
    tint: row.tint,
    rarity: row.rarity,
    provenance: row.provenance,
    backText: row.back_text,
    isGuest: row.is_guest,
    guestConsentAt: row.guest_consent_at,
    guestConsentNote: row.guest_consent_note,
    copies,
    everCopied,
  };
}

function vignetteToDb(v: VignetteValues) {
  return {
    name: v.name,
    content: v.content,
    popy: v.popy,
    image_url: v.imageUrl,
    quote_text: v.quoteText,
    quote_episode: v.quoteEpisode,
    quote_date: v.quoteDate,
    tint: v.tint,
    rarity: v.rarity,
    provenance: v.provenance,
    back_text: v.backText,
    is_guest: v.isGuest,
    guest_consent_at: v.guestConsentAt,
    guest_consent_note: v.guestConsentNote,
  };
}

type CopyLite = {
  id: string;
  vignetteId: string;
  userId: string;
  source: VignetteCopySource;
  revoked: boolean;
};

async function loadCopies(db: MobileClient, vignetteIds?: readonly string[]): Promise<CopyLite[]> {
  if (vignetteIds && vignetteIds.length === 0) return [];
  const rows = await readAll<{
    id: string;
    vignette_id: string;
    user_id: string;
    source: VignetteCopySource;
    revoked_at: string | null;
  }>((from, to) => {
    let q = db.from('vignette_copies').select('id, vignette_id, user_id, source, revoked_at');
    if (vignetteIds) q = q.in('vignette_id', [...vignetteIds]);
    return q.order('id').range(from, to);
  }, 'lecture des exemplaires');
  return rows.map((r) => ({
    id: r.id,
    vignetteId: r.vignette_id,
    userId: r.user_id,
    source: r.source,
    revoked: r.revoked_at !== null,
  }));
}

/** L'interrupteur de la collection, `app_config.collection_enabled`. */
export async function loadCollectionEnabled(db: MobileClient): Promise<boolean> {
  const { data, error } = await db
    .from('app_config')
    .select('collection_enabled')
    .eq('id', 1)
    .maybeSingle();
  if (error) fail('lecture de l’interrupteur de la collection', error);
  return data?.collection_enabled ?? false;
}

/** Les compteurs de la collection, muets tant qu'elle est éteinte. */
const COLLECTION_COUNTERS = ['distinct_vignettes', 'complete_boxes'] as const;

/**
 * Allume ou éteint la collection. Allumée, les succès actifs de ses
 * compteurs (Collectionneur) sont accordés à ceux qui les méritent déjà,
 * datés de leurs données et sans push : des vignettes données collection
 * éteinte ne posent rien (les compteurs se taisent). Rend le nombre de succès
 * ainsi rattrapés.
 */
export async function setCollectionEnabled(
  db: MobileClient,
  enabled: boolean,
): Promise<Done<{ awarded: number }>> {
  const { error } = await db.from('app_config').update({ collection_enabled: enabled }).eq('id', 1);
  if (error) return { ok: false, error: error.message };
  if (!enabled) return { ok: true, value: { awarded: 0 } };
  const { data: keys, error: readError } = await db
    .from('achievements')
    .select('key')
    .eq('active', true)
    .in('counter', [...COLLECTION_COUNTERS]);
  if (readError) {
    return {
      ok: false,
      error: `Allumée, mais le rattrapage des succès échoue : ${readError.message}`,
    };
  }
  let awarded = 0;
  for (const { key } of keys ?? []) {
    const res = await db.rpc('award_achievement_to_all', { p_key: key });
    if (res.error) {
      return {
        ok: false,
        error: `Allumée, mais le rattrapage de « ${key} » échoue : ${res.error.message}`,
      };
    }
    awarded += Number(res.data ?? 0);
  }
  return { ok: true, value: { awarded } };
}

/**
 * Les comptes qui collectionnent (D6) : un profil de membre dont le compte a
 * gardé son adresse, la règle de `is_kept_member`.
 */
export async function loadKeptMemberIds(db: MobileClient): Promise<Set<string>> {
  const withEmail = new Set<string>();
  for (let page = 1; ; page += 1) {
    const { data, error } = await db.auth.admin.listUsers({ page, perPage: 200 });
    if (error) throw new Error(`lecture des comptes : ${error.message}`);
    const users = data?.users ?? [];
    for (const u of users) if (!u.is_anonymous && u.email) withEmail.add(u.id);
    if (users.length < 200) break;
  }
  const members = await readAll<{ id: string }>(
    (from, to) => db.from('users').select('id').eq('kind', 'member').order('id').range(from, to),
    'lecture des profils',
  );
  return new Set(members.map((m) => m.id).filter((id) => withEmail.has(id)));
}

/** Toutes les séries, dans l'ordre de l'album, avec leurs chiffres. */
export async function loadSeriesList(
  db: MobileClient,
): Promise<{ rows: SeriesListRow[]; keptMembers: number }> {
  const series = await readSeries('lecture des séries', (columns) =>
    db.from('vignette_series').select(columns).order('position').order('name'),
  );
  const vignettes = await readAll<DbVignette>(
    (from, to) => db.from('vignettes').select(VIGNETTE_COLUMNS).order('id').range(from, to),
    'lecture des vignettes',
  );
  const [copies, kept] = await Promise.all([loadCopies(db), loadKeptMemberIds(db)]);
  const alive = copies
    .filter((c) => !c.revoked)
    .map((c) => ({ vignetteId: c.vignetteId, userId: c.userId }));
  const rows = series.map((s) => {
    const own = vignettes.filter((v) => v.series_id === s.id);
    const stats = seriesStats(
      own.map((v) => v.id),
      alive,
    );
    const incomplete = own.filter(
      (v) => vignetteMissing(vignetteFromDb(v, 0, false)).length > 0,
    ).length;
    return {
      ...seriesFromDb(s),
      size: own.length,
      incomplete,
      copies: stats.copies,
      completedBy: stats.completedBy,
    };
  });
  return { rows, keptMembers: kept.size };
}

/** Une série et ses cases, dans l'ordre, avec leurs exemplaires. */
export async function loadSeries(
  db: MobileClient,
  id: string,
): Promise<{ series: SeriesRow; vignettes: VignetteRow[] } | null> {
  const [data] = await readSeries('lecture de la série', (columns) =>
    db.from('vignette_series').select(columns).eq('id', id),
  );
  if (!data) return null;
  const { data: vignettes, error: vError } = await db
    .from('vignettes')
    .select(VIGNETTE_COLUMNS)
    .eq('series_id', id)
    .order('number');
  if (vError) fail('lecture des vignettes', vError);
  const rows = vignettes ?? [];
  const copies = await loadCopies(
    db,
    rows.map((v) => v.id),
  );
  return {
    series: seriesFromDb(data),
    vignettes: rows.map((v) =>
      vignetteFromDb(
        v,
        copies.filter((c) => c.vignetteId === v.id && !c.revoked).length,
        copies.some((c) => c.vignetteId === v.id),
      ),
    ),
  };
}

/** Une vignette avec sa série et la taille de sa boîte, pour son aperçu au cadre. */
export type VignetteInBox = { vignette: VignetteRow; series: SeriesRow; size: number };

/**
 * Des vignettes par leurs identifiants, avec leur série et la taille de sa
 * boîte (chantier 45, l'onglet Codes). Sans les exemplaires : `copies` à 0.
 */
export async function loadVignettesById(
  db: MobileClient,
  ids: readonly string[],
): Promise<Map<string, VignetteInBox>> {
  const wanted = [...new Set(ids)];
  if (wanted.length === 0) return new Map();
  const { data, error } = await db.from('vignettes').select(VIGNETTE_COLUMNS).in('id', wanted);
  if (error) fail('lecture des vignettes', error);
  const rows = data ?? [];
  const seriesIds = [...new Set(rows.map((v) => v.series_id))];
  if (seriesIds.length === 0) return new Map();
  const series = await readSeries('lecture des séries', (columns) =>
    db.from('vignette_series').select(columns).in('id', seriesIds),
  );
  const sizes = await readAll<{ series_id: string }>(
    (from, to) =>
      db
        .from('vignettes')
        .select('series_id')
        .in('series_id', seriesIds)
        .order('id')
        .range(from, to),
    'lecture des boîtes',
  );
  const bySeries = new Map(series.map((s) => [s.id, seriesFromDb(s)]));
  const out = new Map<string, VignetteInBox>();
  for (const v of rows) {
    const s = bySeries.get(v.series_id);
    if (!s) continue;
    out.set(v.id, {
      vignette: vignetteFromDb(v, 0, false),
      series: s,
      size: sizes.filter((r) => r.series_id === v.series_id).length,
    });
  }
  return out;
}

/** Les séries d'un type, dans l'ordre de l'album, avec leurs cases dans l'ordre. */
export async function loadSeriesOfKind(
  db: MobileClient,
  kind: VignetteSeriesKind,
): Promise<{ series: SeriesRow; vignettes: VignetteRow[] }[]> {
  const series = await readSeries('lecture des séries', (columns) =>
    db.from('vignette_series').select(columns).eq('kind', kind).order('position').order('name'),
  );
  if (series.length === 0) return [];
  const vignettes = await readAll<DbVignette>(
    (from, to) =>
      db
        .from('vignettes')
        .select(VIGNETTE_COLUMNS)
        .in(
          'series_id',
          series.map((s) => s.id),
        )
        .order('number')
        .order('id')
        .range(from, to),
    'lecture des vignettes',
  );
  return series.map((s) => ({
    series: seriesFromDb(s),
    vignettes: vignettes
      .filter((v) => v.series_id === s.id)
      .map((v) => vignetteFromDb(v, 0, false)),
  }));
}

/** Crée une série, en brouillon, à la suite des autres ; rend son identifiant. */
export async function createSeries(db: MobileClient, input: SeriesInput): Promise<Done<string>> {
  const checked = validateSeriesInput(input);
  if (!checked.ok) return checked;
  const { data: existing, error: readError } = await db.from('vignette_series').select('position');
  if (readError) return { ok: false, error: readError.message };
  const v = checked.value;
  const { data, error } = await db
    .from('vignette_series')
    .insert({
      name: v.name,
      intro: v.intro,
      kind: v.kind,
      tint: v.tint,
      cover_url: v.coverUrl,
      position: nextPosition(existing ?? []),
      status: 'draft',
    })
    .select('id')
    .single();
  return error ? { ok: false, error: dbError(error) } : { ok: true, value: data.id };
}

/** Enregistre la fiche d'une série ; rend les champs changés. */
export async function updateSeries(
  db: MobileClient,
  id: string,
  input: SeriesInput,
): Promise<Done<string[]>> {
  const checked = validateSeriesInput(input);
  if (!checked.ok) return checked;
  const current = await loadSeries(db, id);
  if (!current) return { ok: false, error: 'Cette série n’existe plus.' };
  const v = checked.value;
  const before = current.series;
  if (v.kind !== 'event' && current.vignettes.some((x) => x.rarity === 'legendary')) {
    return { ok: false, error: 'Elle a une légendaire : elle reste une série d’événement.' };
  }
  if (v.kind !== 'permanent' && before.inCapsules) {
    return {
      ok: false,
      error:
        'Elle est dans les capsules : décoche « Dans les capsules » avant de changer son type.',
    };
  }
  const changed = (
    [
      ['nom', v.name !== before.name],
      ['présentation', v.intro !== before.intro],
      ['type', v.kind !== before.kind],
      ['teinte', v.tint !== before.tint],
      ['illustration', v.coverUrl !== before.coverUrl],
    ] as const
  )
    .filter(([, c]) => c)
    .map(([f]) => f);
  if (changed.length === 0) return { ok: true, value: [] };
  const { error } = await db
    .from('vignette_series')
    .update({ name: v.name, intro: v.intro, kind: v.kind, tint: v.tint, cover_url: v.coverUrl })
    .eq('id', id);
  return error ? { ok: false, error: dbError(error) } : { ok: true, value: changed };
}

/**
 * Publie, programme, retire, republie une série, ou la remet en brouillon. La
 * base vérifie qu'elle est complète et qu'aucun exemplaire n'empêche le
 * retour en brouillon ; rend le statut d'avant.
 */
export async function setSeriesStatus(
  db: MobileClient,
  id: string,
  action: SeriesAction,
  publishAt?: string,
  now: Date = new Date(),
): Promise<Done<{ before: VignetteSeriesStatus; name: string }>> {
  const current = await loadSeries(db, id);
  if (!current) return { ok: false, error: 'Cette série n’existe plus.' };
  const s = current.series;
  const copies = current.vignettes.reduce((n, v) => n + v.copies, 0);
  if (!seriesActions(s, copies, now).includes(action)) {
    return { ok: false, error: 'Ce geste ne s’applique pas à cette série maintenant.' };
  }
  if (action === 'publish' || action === 'schedule') {
    const blockers = publishBlockers(current.vignettes);
    if (blockers.length > 0) return { ok: false, error: blockers.join(' ') };
  }
  let update: Database['public']['Tables']['vignette_series']['Update'];
  if (action === 'publish') update = { status: 'published', publish_at: null };
  else if (action === 'republish') update = { status: 'published' };
  else if (action === 'retire') update = { status: 'retired' };
  else if (action === 'draft') update = { status: 'draft', publish_at: null };
  else {
    const date = checkScheduleDate(publishAt ?? '', now);
    if (!date.ok) return date;
    update = { status: 'scheduled', publish_at: date.value };
  }
  const { error } = await db.from('vignette_series').update(update).eq('id', id);
  return error
    ? { ok: false, error: dbError(error) }
    : { ok: true, value: { before: s.status, name: s.name } };
}

/** Supprime un brouillon que personne n'a, ses cases avec ; rend son nom. */
export async function deleteSeries(db: MobileClient, id: string): Promise<Done<string>> {
  const current = await loadSeries(db, id);
  if (!current) return { ok: false, error: 'Cette série n’existe plus.' };
  if (current.series.status !== 'draft') {
    return { ok: false, error: 'Seul un brouillon se supprime ; une série sortie se retire.' };
  }
  if (current.vignettes.some((v) => v.everCopied)) {
    return { ok: false, error: 'Des comptes en ont des exemplaires : elle ne se supprime pas.' };
  }
  const { error } = await db.from('vignette_series').delete().eq('id', id).eq('status', 'draft');
  return error ? { ok: false, error: dbError(error) } : { ok: true, value: current.series.name };
}

/** Monte ou descend une série d'un cran ; rend le nombre de places changées. */
export async function reorderSeries(
  db: MobileClient,
  id: string,
  direction: 'up' | 'down',
): Promise<Done<number>> {
  const { data, error } = await db.from('vignette_series').select('id, position');
  if (error) return { ok: false, error: error.message };
  const updates = moveRow(data ?? [], id, direction);
  for (const u of updates) {
    const res = await db.from('vignette_series').update({ position: u.position }).eq('id', u.id);
    if (res.error) return { ok: false, error: res.error.message };
  }
  return { ok: true, value: updates.length };
}

/** Ajoute une case à un brouillon, à la suite ; rend son identifiant. */
export async function createVignette(
  db: MobileClient,
  seriesId: string,
  input: VignetteInput,
): Promise<Done<{ id: string; number: number }>> {
  const current = await loadSeries(db, seriesId);
  if (!current) return { ok: false, error: 'Cette série n’existe plus.' };
  if (current.series.status !== 'draft') {
    return { ok: false, error: 'Une case s’ajoute seulement à une série en brouillon.' };
  }
  if (current.vignettes.length >= SERIES_SIZE_MAX) {
    return { ok: false, error: `${SERIES_SIZE_MAX} vignettes au plus par série.` };
  }
  const checked = validateVignetteInput(input, current.series.kind);
  if (!checked.ok) return checked;
  const number = current.vignettes.length + 1;
  const { data, error } = await db
    .from('vignettes')
    .insert({ series_id: seriesId, number, ...vignetteToDb(checked.value) })
    .select('id')
    .single();
  return error
    ? { ok: false, error: dbError(error) }
    : { ok: true, value: { id: data.id, number } };
}

/** Enregistre une case ; rend les champs changés. */
export async function updateVignette(
  db: MobileClient,
  id: string,
  input: VignetteInput,
): Promise<Done<{ seriesId: string; changed: string[] }>> {
  const { data: row, error: readError } = await db
    .from('vignettes')
    .select(VIGNETTE_COLUMNS)
    .eq('id', id)
    .maybeSingle();
  if (readError) return { ok: false, error: readError.message };
  if (!row) return { ok: false, error: 'Cette vignette n’existe plus.' };
  const current = await loadSeries(db, row.series_id);
  if (!current) return { ok: false, error: 'Sa série n’existe plus.' };
  const before = current.vignettes.find((v) => v.id === id);
  if (!before) return { ok: false, error: 'Cette vignette n’existe plus.' };
  const checked = validateVignetteInput(input, current.series.kind);
  if (!checked.ok) return checked;
  const v = checked.value;
  if (before.everCopied && v.rarity !== before.rarity) {
    return { ok: false, error: 'Des comptes en ont des exemplaires : sa rareté ne change plus.' };
  }
  if (current.series.status !== 'draft') {
    const missing = vignetteMissing(v);
    if (missing.length > 0) {
      return {
        ok: false,
        error: `Sa série est sortie : la case reste complète, il manque ${frenchList(missing)}.`,
      };
    }
  }
  const changed = (Object.keys(v) as (keyof VignetteValues)[]).filter((f) => v[f] !== before[f]);
  if (changed.length === 0) return { ok: true, value: { seriesId: row.series_id, changed } };
  const { error } = await db.from('vignettes').update(vignetteToDb(v)).eq('id', id);
  return error
    ? { ok: false, error: dbError(error) }
    : { ok: true, value: { seriesId: row.series_id, changed } };
}

/**
 * Retire une case d'un brouillon, et resserre les numéros des suivantes ;
 * rend son nom et sa série.
 */
export async function deleteVignette(
  db: MobileClient,
  id: string,
): Promise<Done<{ name: string; seriesId: string }>> {
  const { data: row, error: readError } = await db
    .from('vignettes')
    .select('id, series_id, name')
    .eq('id', id)
    .maybeSingle();
  if (readError) return { ok: false, error: readError.message };
  if (!row) return { ok: false, error: 'Cette vignette n’existe plus.' };
  const current = await loadSeries(db, row.series_id);
  if (!current) return { ok: false, error: 'Sa série n’existe plus.' };
  if (current.series.status !== 'draft') {
    return { ok: false, error: 'Une case se retire seulement d’une série en brouillon.' };
  }
  const { error } = await db.from('vignettes').delete().eq('id', id);
  if (error) return { ok: false, error: dbError(error) };
  const rest = current.vignettes.filter((v) => v.id !== id).map((v) => v.id);
  if (rest.length > 0) {
    const renumber = await db.rpc('admin_reorder_vignettes', {
      p_series: row.series_id,
      p_order: rest,
    });
    if (renumber.error) {
      return {
        ok: false,
        error: `Case retirée, mais les numéros ne se resserrent pas : ${renumber.error.message}`,
      };
    }
  }
  return { ok: true, value: { name: row.name, seriesId: row.series_id } };
}

/** Range les cases d'une série dans l'ordre donné ; rend le nombre qui bougent. */
export async function reorderVignettes(
  db: MobileClient,
  seriesId: string,
  order: readonly string[],
): Promise<Done<number>> {
  const { data, error } = await db.rpc('admin_reorder_vignettes', {
    p_series: seriesId,
    p_order: [...order],
  });
  return error ? { ok: false, error: dbError(error) } : { ok: true, value: Number(data ?? 0) };
}

// ─── Les exemplaires d'un compte ─────────────────────────────────────────

export type AlbumCopy = {
  id: string;
  source: VignetteCopySource;
  obtainedAt: string;
  seenAt: string | null;
  revokedAt: string | null;
  serial: number | null;
  vignette: VignetteRow;
  series: SeriesRow;
  /** Le nombre de cases de sa boîte. */
  seriesSize: number;
};

/** Les exemplaires d'un compte, retirés compris, les plus récents d'abord. */
export async function loadAccountAlbum(db: MobileClient, userId: string): Promise<AlbumCopy[]> {
  const copies = await readAll<{
    id: string;
    vignette_id: string;
    source: VignetteCopySource;
    obtained_at: string;
    seen_at: string | null;
    revoked_at: string | null;
    serial: number | null;
  }>(
    (from, to) =>
      db
        .from('vignette_copies')
        .select('id, vignette_id, source, obtained_at, seen_at, revoked_at, serial')
        .eq('user_id', userId)
        .order('obtained_at', { ascending: false })
        .order('id')
        .range(from, to),
    'lecture de l’album',
  );
  if (copies.length === 0) return [];
  const vignetteIds = [...new Set(copies.map((c) => c.vignette_id))];
  const { data: vignettes, error } = await db
    .from('vignettes')
    .select(VIGNETTE_COLUMNS)
    .in('id', vignetteIds);
  if (error) fail('lecture des vignettes', error);
  const seriesIds = [...new Set((vignettes ?? []).map((v) => v.series_id))];
  const series = await readSeries('lecture des séries', (columns) =>
    db.from('vignette_series').select(columns).in('id', seriesIds),
  );
  const { data: cases, error: cError } = await db
    .from('vignettes')
    .select('series_id')
    .in('series_id', seriesIds);
  if (cError) fail('lecture des boîtes', cError);
  const sizes = new Map<string, number>();
  for (const c of cases ?? []) sizes.set(c.series_id, (sizes.get(c.series_id) ?? 0) + 1);
  const vById = new Map((vignettes ?? []).map((v) => [v.id, vignetteFromDb(v, 0, true)]));
  const sById = new Map(series.map((s) => [s.id, seriesFromDb(s)]));
  return copies.flatMap((c) => {
    const vignette = vById.get(c.vignette_id);
    const s = vignette ? sById.get(vignette.seriesId) : undefined;
    if (!vignette || !s) return [];
    return [
      {
        id: c.id,
        source: c.source,
        obtainedAt: c.obtained_at,
        seenAt: c.seen_at,
        revokedAt: c.revoked_at,
        serial: c.serial,
        vignette,
        series: s,
        seriesSize: sizes.get(s.id) ?? 0,
      },
    ];
  });
}

export type AlbumBox = {
  series: SeriesRow;
  size: number;
  /** Les cases différentes qu'il a, exemplaires vivants seulement. */
  owned: number;
  complete: boolean;
  /** Ses exemplaires, vivants puis retirés, dans l'ordre des cases. */
  copies: AlbumCopy[];
};

/**
 * L'album d'un compte, boîte par boîte, dans l'ordre de l'album : ce qu'il
 * a de chaque série, complète ou non, retirés compris pour l'histoire.
 */
export function groupAlbum(copies: readonly AlbumCopy[]): AlbumBox[] {
  const boxes = new Map<string, AlbumBox>();
  for (const c of copies) {
    const box = boxes.get(c.series.id) ?? {
      series: c.series,
      size: c.seriesSize,
      owned: 0,
      complete: false,
      copies: [],
    };
    box.copies.push(c);
    boxes.set(c.series.id, box);
  }
  for (const box of boxes.values()) {
    box.owned = new Set(box.copies.filter((c) => !c.revokedAt).map((c) => c.vignette.id)).size;
    box.complete = box.size > 0 && box.owned === box.size;
    box.copies.sort(
      (a, b) =>
        Number(!!a.revokedAt) - Number(!!b.revokedAt) ||
        a.vignette.number - b.vignette.number ||
        b.obtainedAt.localeCompare(a.obtainedAt),
    );
  }
  return [...boxes.values()].sort(
    (a, b) =>
      a.series.position - b.series.position ||
      a.series.name.localeCompare(b.series.name, 'fr') ||
      a.series.id.localeCompare(b.series.id),
  );
}

export type GiftableSeries = {
  id: string;
  name: string;
  vignettes: { id: string; number: number; name: string; rarity: VignetteRarity }[];
};

/**
 * Ce que l'équipe peut donner : les vignettes des séries sorties, sauf les
 * légendaires, qui arrivent numérotées avec les événements (46).
 */
export async function loadGiftableSeries(
  db: MobileClient,
  now: Date = new Date(),
): Promise<GiftableSeries[]> {
  const series = await readSeries('lecture des séries', (columns) =>
    db.from('vignette_series').select(columns).order('position').order('name'),
  );
  const released = series.map(seriesFromDb).filter((s) => isReleased(s, now));
  if (released.length === 0) return [];
  const { data: vignettes, error: vError } = await db
    .from('vignettes')
    .select('id, series_id, number, name, rarity')
    .in(
      'series_id',
      released.map((s) => s.id),
    )
    .order('number');
  if (vError) fail('lecture des vignettes', vError);
  return released.map((s) => ({
    id: s.id,
    name: s.name,
    vignettes: (vignettes ?? [])
      .filter((v) => v.series_id === s.id && v.rarity !== 'legendary')
      .map((v) => ({ id: v.id, number: v.number, name: v.name, rarity: v.rarity })),
  }));
}

/** Donne une vignette à un membre gardé ; rend l'exemplaire et son nom. */
export async function giveVignette(
  db: MobileClient,
  userId: string,
  vignetteId: string,
): Promise<Done<{ copyId: string; vignette: string; series: string }>> {
  const { data: v, error: readError } = await db
    .from('vignettes')
    .select('id, name, series_id')
    .eq('id', vignetteId)
    .maybeSingle();
  if (readError) return { ok: false, error: readError.message };
  if (!v) return { ok: false, error: 'Cette vignette n’existe plus.' };
  const { data: s } = await db
    .from('vignette_series')
    .select('name')
    .eq('id', v.series_id)
    .maybeSingle();
  const { data, error } = await db.rpc('admin_give_vignette', {
    p_user: userId,
    p_vignette: vignetteId,
  });
  if (error) return { ok: false, error: dbError(error) };
  return { ok: true, value: { copyId: String(data), vignette: v.name, series: s?.name ?? '' } };
}

/** Retire un exemplaire : il reste dans l'histoire, il ne compte plus (D10). */
export async function revokeCopy(
  db: MobileClient,
  copyId: string,
): Promise<Done<{ userId: string; vignette: string }>> {
  const { data: copy, error: readError } = await db
    .from('vignette_copies')
    .select('id, user_id, vignette_id, revoked_at')
    .eq('id', copyId)
    .maybeSingle();
  if (readError) return { ok: false, error: readError.message };
  if (!copy) return { ok: false, error: 'Cet exemplaire n’existe plus.' };
  if (copy.revoked_at) return { ok: false, error: 'Cet exemplaire est déjà retiré.' };
  const { data: v } = await db
    .from('vignettes')
    .select('name')
    .eq('id', copy.vignette_id)
    .maybeSingle();
  const { error } = await db.rpc('admin_revoke_copy', { p_copy: copyId });
  return error
    ? { ok: false, error: dbError(error) }
    : { ok: true, value: { userId: copy.user_id, vignette: v?.name ?? '' } };
}

// ─── Le suivi ────────────────────────────────────────────────────────────

export type CollectionStats = {
  released: number;
  drafts: number;
  copies: number;
  revoked: number;
  collectors: number;
  keptMembers: number;
  completeBoxes: number;
  bySource: Record<VignetteCopySource, number>;
};

/**
 * Les chiffres du suivi (§7.1) : séries sorties, exemplaires distribués,
 * boîtes complètes, comptes qui collectionnent. Le reste du §12.9 de la
 * roadmap arrive avec ses chantiers.
 */
export async function loadCollectionStats(
  db: MobileClient,
  now: Date = new Date(),
): Promise<CollectionStats> {
  const series = await readSeries('lecture des séries', (columns) =>
    db.from('vignette_series').select(columns),
  );
  const vignettes = await readAll<{ id: string; series_id: string }>(
    (from, to) => db.from('vignettes').select('id, series_id').order('id').range(from, to),
    'lecture des vignettes',
  );
  const [copies, kept] = await Promise.all([loadCopies(db), loadKeptMemberIds(db)]);
  const alive = copies.filter((c) => !c.revoked);
  const all = series.map(seriesFromDb);
  let completeBoxes = 0;
  for (const s of all) {
    const ids = vignettes.filter((v) => v.series_id === s.id).map((v) => v.id);
    completeBoxes += seriesStats(
      ids,
      alive.map((c) => ({ vignetteId: c.vignetteId, userId: c.userId })),
    ).completedBy;
  }
  const bySource: Record<VignetteCopySource, number> = {
    gift: 0,
    capsule: 0,
    code: 0,
    event: 0,
    trade: 0,
  };
  for (const c of alive) bySource[c.source] += 1;
  return {
    released: all.filter((s) => isReleased(s, now)).length,
    drafts: all.filter((s) => s.status === 'draft').length,
    copies: alive.length,
    revoked: copies.length - alive.length,
    collectors: new Set(alive.map((c) => c.userId)).size,
    keptMembers: kept.size,
    completeBoxes,
    bySource,
  };
}
