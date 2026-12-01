/**
 * Les files de travail du catalogue (centre de tri de /catalogue) : ce qui
 * attend une décision, rangé par urgence. Fonctions pures, testées dans
 * `catalogue-insights.test.ts` ; la page les nourrit avec une seule lecture
 * des items et de leur usage dans les bentos.
 *
 * Cf. docs/MON-BENTO-POP-CATALOG.md §14.
 */
import { normalizeTitle, type ItemStatus } from './catalogue-types';

/** D'où vient un item, pour la lecture humaine des nouveautés. */
export type ItemSource = 'utilisateur' | 'equipe' | 'liste' | 'import';

export type InsightItem = {
  id: string;
  title: string;
  subtitle: string | null;
  year: number | null;
  typeId: number;
  status: ItemStatus;
  imageUrl: string | null;
  createdAt: string;
  bentoCount: number;
  source: ItemSource;
};

/** La source lisible d'un item, depuis `external_source` et `external_id`. */
export function sourceOf(externalSource: string | null, externalId: string | null): ItemSource {
  if (externalSource === 'user') return 'utilisateur';
  if (externalId?.startsWith('starter:')) return 'liste';
  if (externalSource === 'admin') return 'equipe';
  return 'import';
}

// ─── Similarité de titres ──────────────────────────────────────────────

function trigramSet(normalized: string): Set<string> {
  const padded = `  ${normalized} `;
  const set = new Set<string>();
  for (let i = 0; i < padded.length - 2; i++) set.add(padded.slice(i, i + 3));
  return set;
}

/** Similarité trigramme (Jaccard) de deux titres, de 0 à 1, comme `pg_trgm`. */
export function titleSimilarity(a: string, b: string): number {
  const ta = trigramSet(normalizeTitle(a));
  const tb = trigramSet(normalizeTitle(b));
  let shared = 0;
  for (const t of ta) if (tb.has(t)) shared++;
  const union = ta.size + tb.size - shared;
  return union === 0 ? 0 : shared / union;
}

const ROMAN = /^(i{1,3}|iv|v|vi{1,3}|ix|x)$/;

/** La numérotation d'un titre (« Rocky 2 », « Final Fantasy VII », « Paris 13e ») : chiffres et romains. */
export function numberingOf(title: string): string {
  return normalizeTitle(title)
    .split(' ')
    .filter((w) => /\d/.test(w) || ROMAN.test(w))
    .join(' ');
}

/** Mots qui précisent un titre sans changer d'œuvre : « Inception (film) ». */
const GENERIC_WORDS = new Set([
  'film',
  'le',
  'la',
  'les',
  'l',
  'de',
  'du',
  'des',
  'serie',
  'anime',
  'manga',
  'jeu',
  'video',
  'chanson',
  'version',
  'vf',
  'vo',
  'officiel',
  'officielle',
  'original',
  'the',
  'movie',
  'remastered',
  'edition',
]);

/**
 * Deux titres dont l'un prolonge l'autre par des mots qui changent d'œuvre :
 * « Super Mario Bros. » et « Super Mario Bros. Wonder », ou deux volets d'une
 * série (« Le Seigneur des anneaux : Les Deux Tours » et « … Le Retour du
 * roi »). Un ajout générique (« film ») ou le sous-titre de l'autre item
 * (« Tokyo, Japon » face à Tokyo, Japon) ne compte pas.
 */
function distinctInstalment(
  a: Pick<InsightItem, 'title' | 'subtitle'>,
  b: Pick<InsightItem, 'title' | 'subtitle'>,
): string | null {
  const wa = normalizeTitle(a.title).split(' ');
  const wb = normalizeTitle(b.title).split(' ');
  let p = 0;
  while (p < wa.length && p < wb.length && wa[p] === wb[p]) p++;
  if (p === 0) return null;
  const restA = wa.slice(p);
  const restB = wb.slice(p);
  if (restA.length > 0 && restB.length > 0) {
    return titleSimilarity(restA.join(' '), restB.join(' ')) < 0.5
      ? 'fins de titre différentes'
      : null;
  }
  const [rest, other] = restA.length > 0 ? [restA, b] : [restB, a];
  if (rest.length === 0) return null;
  const restText = rest.join(' ');
  if (other.subtitle && normalizeTitle(other.subtitle) === restText) return null;
  return rest.some((w) => !GENERIC_WORDS.has(w)) ? 'un titre prolonge l’autre' : null;
}

/** Les mots porteurs d'un texte : sans articles ni précisions génériques. */
function significantWords(text: string | null): string[] {
  if (!text) return [];
  return normalizeTitle(text)
    .split(' ')
    .filter((w) => w.length > 0 && !GENERIC_WORDS.has(w));
}

/**
 * Les mots porteurs d'un titre se retrouvent tous dans le titre et le
 * sous-titre de l'autre item : « Zelda breath of the wild » dans « The Legend
 * of Zelda: Breath of the Wild », « Tokyo, Japon » dans Tokyo (Japon). Il en
 * faut deux au moins, sauf si les deux titres disent exactement la même chose
 * (« Inception (film) » et « Inception »).
 */
export function titleContained(
  a: Pick<InsightItem, 'title' | 'subtitle'>,
  b: Pick<InsightItem, 'title' | 'subtitle'>,
): boolean {
  const wa = significantWords(a.title);
  const wb = significantWords(b.title);
  if (wa.length > 0 && wa.length === wb.length && wa.every((w) => wb.includes(w))) return true;
  const inside = (words: string[], other: Pick<InsightItem, 'title' | 'subtitle'>) => {
    const pool = new Set([...significantWords(other.title), ...significantWords(other.subtitle)]);
    return words.length >= 2 && words.every((w) => pool.has(w));
  };
  return inside(wa, b) || inside(wb, a);
}

/** Au-delà de ce score, deux titres sans garde-fou désignent sans doute la même œuvre. */
export const LIKELY_SCORE = 0.5;

/**
 * Pourquoi deux items d'un même titre ne sont pas la même œuvre, ou `null`.
 *
 * Les garde-fous du §10.1 : numérotation différente (Rocky 2 et Rocky 3),
 * années renseignées et éloignées de plus d'un an (La vie est belle de 1946
 * et de 1997), sous-titres renseignés et différents (Dernière danse d'Indila
 * et de Kyo). Un sous-titre qui n'est qu'une année ne compte pas deux fois.
 */
export function differenceBetween(
  a: Pick<InsightItem, 'title' | 'subtitle' | 'year' | 'typeId'>,
  b: Pick<InsightItem, 'title' | 'subtitle' | 'year' | 'typeId'>,
): string | null {
  if (a.typeId !== b.typeId) return 'types différents';
  if (numberingOf(a.title) !== numberingOf(b.title)) return 'numérotation différente';
  const instalment = distinctInstalment(a, b);
  if (instalment) return instalment;
  const yearA = a.year ?? yearInSubtitle(a.subtitle);
  const yearB = b.year ?? yearInSubtitle(b.subtitle);
  if (yearA !== null && yearB !== null && Math.abs(yearA - yearB) > 1) return 'années différentes';
  const subA = a.subtitle && yearInSubtitle(a.subtitle) === null ? normalizeTitle(a.subtitle) : '';
  const subB = b.subtitle && yearInSubtitle(b.subtitle) === null ? normalizeTitle(b.subtitle) : '';
  if (subA && subB && subA !== subB && titleSimilarity(subA, subB) < 0.5)
    return 'sous-titres différents';
  return null;
}

function yearInSubtitle(subtitle: string | null): number | null {
  if (!subtitle) return null;
  const m = subtitle.trim().match(/^(\d{4})$/);
  return m ? Number(m[1]) : null;
}

// ─── Fusions probables ─────────────────────────────────────────────────

export type MergeSuggestion = {
  /** `exact` : même titre une fois normalisé ; `proche` : titre voisin. */
  kind: 'exact' | 'proche';
  /** Similarité des titres (1 pour un titre identique). */
  score: number;
  /** L'item à garder en tête, puis ceux à fusionner dedans. */
  items: InsightItem[];
};

/** Rang d'un item pour être gardé : validé, posé dans des bentos, illustré, ancien. */
export function keeperRank(a: InsightItem, b: InsightItem): number {
  const validated = Number(b.status === 'validated') - Number(a.status === 'validated');
  if (validated !== 0) return validated;
  if (b.bentoCount !== a.bentoCount) return b.bentoCount - a.bentoCount;
  const image = Number(Boolean(b.imageUrl)) - Number(Boolean(a.imageUrl));
  if (image !== 0) return image;
  return a.createdAt.localeCompare(b.createdAt);
}

const ALIVE: ReadonlySet<ItemStatus> = new Set(['draft', 'pending', 'validated']);

/**
 * Les fusions probables du catalogue : les groupes au même titre, puis les
 * paires aux titres proches (similarité au moins `threshold`, ou titre contenu
 * dans l'autre), toujours au sein d'un même type et en respectant les
 * garde-fous de `differenceBetween`.
 * Les plus sûres et les plus utilisées en tête.
 */
export function findMergeSuggestions(
  items: readonly InsightItem[],
  threshold = LIKELY_SCORE,
): MergeSuggestion[] {
  const byType = new Map<number, InsightItem[]>();
  for (const item of items) {
    if (!ALIVE.has(item.status) || normalizeTitle(item.title).length === 0) continue;
    const list = byType.get(item.typeId) ?? [];
    list.push(item);
    byType.set(item.typeId, list);
  }

  const out: MergeSuggestion[] = [];
  for (const list of byType.values()) {
    // 1. Même titre normalisé : on regroupe, en séparant les œuvres distinctes.
    const byTitle = new Map<string, InsightItem[]>();
    for (const item of list) {
      const key = normalizeTitle(item.title);
      byTitle.set(key, [...(byTitle.get(key) ?? []), item]);
    }
    for (const same of byTitle.values()) {
      if (same.length < 2) continue;
      const clusters: InsightItem[][] = [];
      for (const item of [...same].sort(keeperRank)) {
        const home = clusters.find((c) => differenceBetween(c[0]!, item) === null);
        if (home) home.push(item);
        else clusters.push([item]);
      }
      for (const c of clusters) if (c.length > 1) out.push({ kind: 'exact', score: 1, items: c });
    }

    // 2. Titres proches, deux à deux.
    const grams = list.map((item) => trigramSet(normalizeTitle(item.title)));
    for (let i = 0; i < list.length; i++) {
      for (let j = i + 1; j < list.length; j++) {
        const a = list[i]!;
        const b = list[j]!;
        if (normalizeTitle(a.title) === normalizeTitle(b.title)) continue;
        let shared = 0;
        for (const t of grams[i]!) if (grams[j]!.has(t)) shared++;
        const score = shared / (grams[i]!.size + grams[j]!.size - shared);
        // Un titre abrégé (« Zelda breath of the wild ») reste un doublon
        // probable s'il est tout entier dans l'autre ; 0,2 écarte d'avance les
        // titres qui n'ont rien en commun.
        if (score < threshold && (score < 0.2 || !titleContained(a, b))) continue;
        if (differenceBetween(a, b) !== null) continue;
        out.push({ kind: 'proche', score, items: [a, b].sort(keeperRank) });
      }
    }
  }

  const weight = (s: MergeSuggestion) => s.items.reduce((n, i) => n + i.bentoCount, 0);
  return out.sort(
    (x, y) =>
      Number(y.kind === 'exact') - Number(x.kind === 'exact') ||
      y.score - x.score ||
      weight(y) - weight(x) ||
      x.items[0]!.title.localeCompare(y.items[0]!.title, 'fr'),
  );
}

/**
 * Les items validés qui ressemblent à une proposition : de quoi la fusionner
 * d'un clic plutôt que de la valider en doublon. `likely` marque un doublon
 * probable (titre très proche ou contenu dans l'autre, sans garde-fou) ; un
 * sosie qu'un garde-fou distingue reste affiché, avec la raison, en fin de
 * liste.
 */
export function lookalikesFor<T extends InsightItem>(
  item: Pick<InsightItem, 'id' | 'title' | 'subtitle' | 'year' | 'typeId'>,
  pool: readonly T[],
  limit = 3,
  threshold = 0.35,
): { item: T; score: number; warning: string | null; likely: boolean }[] {
  return pool
    .filter((p) => p.id !== item.id && p.typeId === item.typeId && p.status === 'validated')
    .map((p) => {
      const score = titleSimilarity(item.title, p.title);
      const warning = differenceBetween(item, p);
      return {
        item: p,
        score,
        warning,
        likely: warning === null && (score >= LIKELY_SCORE || titleContained(item, p)),
      };
    })
    .filter((m) => m.score >= threshold || m.likely)
    .sort(
      (a, b) =>
        Number(b.likely) - Number(a.likely) ||
        Number(a.warning !== null) - Number(b.warning !== null) ||
        b.score - a.score ||
        b.item.bentoCount - a.item.bentoCount,
    )
    .slice(0, limit);
}

// ─── Images à ajouter en priorité ──────────────────────────────────────

/**
 * Les items validés sans image, les plus utiles d'abord : ceux que des bentos
 * portent déjà, puis les plus récents.
 */
export function imagePriority<T extends InsightItem>(items: readonly T[]): T[] {
  return items
    .filter((i) => i.status === 'validated' && !i.imageUrl)
    .sort((a, b) => b.bentoCount - a.bentoCount || b.createdAt.localeCompare(a.createdAt));
}

// ─── Nouveautés ────────────────────────────────────────────────────────

export type DayGroup<T extends InsightItem = InsightItem> = {
  key: string;
  label: string;
  items: T[];
};

const DAY_MS = 24 * 60 * 60 * 1000;

/** Libellé d'un jour relatif à `now`, en heure de Paris. */
export function dayLabel(iso: string, now: Date): string {
  const day = (d: Date) => d.toLocaleDateString('fr-CA', { timeZone: 'Europe/Paris' });
  const target = day(new Date(iso));
  if (target === day(now)) return "Aujourd'hui";
  if (target === day(new Date(now.getTime() - DAY_MS))) return 'Hier';
  return new Date(iso).toLocaleDateString('fr-FR', {
    timeZone: 'Europe/Paris',
    weekday: 'long',
    day: 'numeric',
    month: 'long',
  });
}

/** Les items arrivés depuis `days` jours, rangés par jour, les plus récents d'abord. */
export function recentByDay<T extends InsightItem>(
  items: readonly T[],
  now: Date,
  days = 7,
): DayGroup<T>[] {
  const since = now.getTime() - days * DAY_MS;
  const groups = new Map<string, DayGroup<T>>();
  for (const item of [...items]
    .filter((i) => new Date(i.createdAt).getTime() >= since)
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt))) {
    const key = new Date(item.createdAt).toLocaleDateString('fr-CA', { timeZone: 'Europe/Paris' });
    const group = groups.get(key) ?? { key, label: dayLabel(item.createdAt, now), items: [] };
    group.items.push(item);
    groups.set(key, group);
  }
  return [...groups.values()];
}
