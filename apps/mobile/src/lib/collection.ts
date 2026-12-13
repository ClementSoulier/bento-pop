import {
  COLLECTION_MIN_NATIVE_VERSION,
  boxAccessibilityLabel,
  boxProgressLabel,
  collectionCountLabel,
  isVignetteCopySource,
  parseCollectionCatalogue,
  vignetteAccessibilityLabel,
  type CatalogueSeries,
  type CatalogueVignette,
} from '@bento-pop/supabase-mobile/bento';
import type { AccountCollectionRow, MyCollectionRow, VignetteCopySource } from '@/supabase/types';
import { upcomingEpisodeCase } from './codes';
import { parisDayMonth, parisTimeLabel, parisWeekday } from './paris-time';
import { compareVersions } from './version';

/**
 * L'album de vignettes, chantier 43 (§8.1 de `docs/UX-43-ALBUM-VIGNETTES.md`),
 * sans React ni réseau : quand la collection s'allume, ce que possède un
 * compte, l'album qui en sort (les boîtes, leurs cases, « ×3 », « Nouvelle »,
 * « 7/9 », « 23 vignettes sur 42 ») et sa copie gardée sur le téléphone.
 *
 * Le catalogue lui-même, ses listes fermées et les libellés du lecteur
 * d'écran vivent dans `@bento-pop/supabase-mobile/bento`, partagés avec le
 * back-office et le site.
 */

// ─── Quand la collection s'allume (D12) ─────────────────────────────────

/**
 * La première version native qui montre la collection, dans le paquet partagé
 * depuis le 44. Une 2.0.0 qui reçoit le code du 43 par une mise à jour à
 * distance reste éteinte, interrupteur allumé ou non : sa barre et ses écrans
 * n'ont pas été recettés avec.
 */
export { COLLECTION_MIN_NATIVE_VERSION };

/** Vrai pour une version native lisible, 2.5.0 ou plus. */
export function isCollectionNativeVersion(version: string | null | undefined): boolean {
  const v = version?.trim();
  if (!v || !/^\d+(\.\d+){0,3}$/.test(v)) return false;
  return compareVersions(v, COLLECTION_MIN_NATIVE_VERSION) >= 0;
}

/**
 * La collection est allumée : l'interrupteur de la base, sa dernière valeur
 * connue hors connexion (D13), et une version native qui la sait montrer.
 * L'option de développement du banc lève la garde de version seule :
 * l'interrupteur décide toujours, pour recetter la barre de la 2.0.0.
 */
export function isCollectionOn({
  switchOn,
  nativeVersion,
  devOverride,
}: {
  switchOn: boolean;
  nativeVersion: string | null | undefined;
  devOverride: boolean;
}): boolean {
  return switchOn && (devOverride || isCollectionNativeVersion(nativeVersion));
}

// ─── Ce que possède un compte ──────────────────────────────────────────

/** Ce qu'un compte possède d'une vignette. */
export type Holding = {
  /** Ses exemplaires vivants, au moins un. */
  copies: number;
  /** « Nouvelle » : un exemplaire pas encore vu (D20) ; jamais pour un autre compte. */
  isNew: boolean;
  /** Son premier exemplaire, pour la fiche de la vignette. */
  firstObtainedAt: string;
  /** D'où vient ce premier exemplaire ; inconnu pour un autre compte. */
  firstSource: VignetteCopySource | null;
};

/** Par identifiant de vignette. */
export type Holdings = ReadonlyMap<string, Holding>;

const isText = (value: unknown): value is string => typeof value === 'string' && value !== '';

/**
 * Ses exemplaires tels que `my_collection` les rend, vérifiés ligne à ligne :
 * une ligne illisible se saute, sans faire tomber l'album.
 */
export function parseMyCollection(data: unknown): MyCollectionRow[] {
  if (!Array.isArray(data)) return [];
  const rows: MyCollectionRow[] = [];
  for (const row of data) {
    if (!row || typeof row !== 'object') continue;
    const r = row as Record<string, unknown>;
    if (!isText(r.copy_id) || !isText(r.vignette_id) || !isText(r.obtained_at)) continue;
    if (!isVignetteCopySource(r.source)) continue;
    rows.push({
      copy_id: r.copy_id,
      vignette_id: r.vignette_id,
      source: r.source,
      obtained_at: r.obtained_at,
      seen_at: isText(r.seen_at) ? r.seen_at : null,
      serial: typeof r.serial === 'number' && Number.isInteger(r.serial) ? r.serial : null,
    });
  }
  return rows;
}

/** Ce qu'un autre compte possède, tel que `account_collection_of` le rend. */
export function parseAccountCollection(data: unknown): AccountCollectionRow[] {
  if (!Array.isArray(data)) return [];
  const rows: AccountCollectionRow[] = [];
  for (const row of data) {
    if (!row || typeof row !== 'object') continue;
    const r = row as Record<string, unknown>;
    if (!isText(r.vignette_id) || !isText(r.first_obtained_at)) continue;
    if (typeof r.copies !== 'number' || !Number.isInteger(r.copies) || r.copies < 1) continue;
    rows.push({
      vignette_id: r.vignette_id,
      copies: r.copies,
      first_obtained_at: r.first_obtained_at,
    });
  }
  return rows;
}

/** Ses exemplaires, comptés par vignette ; « Nouvelle » dès qu'un n'est pas vu. */
export function holdingsFromMine(rows: readonly MyCollectionRow[]): Map<string, Holding> {
  const holdings = new Map<string, Holding>();
  for (const row of rows) {
    const known = holdings.get(row.vignette_id);
    if (!known) {
      holdings.set(row.vignette_id, {
        copies: 1,
        isNew: row.seen_at === null,
        firstObtainedAt: row.obtained_at,
        firstSource: row.source,
      });
      continue;
    }
    known.copies += 1;
    known.isNew ||= row.seen_at === null;
    if (row.obtained_at < known.firstObtainedAt) {
      known.firstObtainedAt = row.obtained_at;
      known.firstSource = row.source;
    }
  }
  return holdings;
}

/** Ce que possède un autre compte : jamais « Nouvelle », c'est la sienne. */
export function holdingsFromAccount(rows: readonly AccountCollectionRow[]): Map<string, Holding> {
  const holdings = new Map<string, Holding>();
  for (const row of rows) {
    holdings.set(row.vignette_id, {
      copies: row.copies,
      isNew: false,
      firstObtainedAt: row.first_obtained_at,
      firstSource: null,
    });
  }
  return holdings;
}

// ─── L'album ───────────────────────────────────────────────────────────

/** Le mot de la pastille d'une vignette pas encore vue (D20). */
export const NEW_LABEL = 'Nouvelle';

/** « ×3 » : le nombre d'exemplaires, posé sur la case au-delà d'un. */
export function copiesBadge(copies: number): string | null {
  return copies > 1 ? `×${copies}` : null;
}

/** Une case d'une boîte : la vignette, obtenue ou non. */
export type AlbumCase = {
  vignette: CatalogueVignette;
  /** Zéro : la case est vide. */
  copies: number;
  isNew: boolean;
  /** « ×3 », ou `null` pour zéro ou un exemplaire. */
  badge: string | null;
  firstObtainedAt: string | null;
  firstSource: VignetteCopySource | null;
  accessibilityLabel: string;
};

/** Une boîte de l'étagère : une série, ses cases et sa progression. */
export type AlbumBox = {
  series: CatalogueSeries;
  cases: AlbumCase[];
  /** Ses vignettes obtenues, chacune comptée une fois. */
  owned: number;
  /** Toutes ses cases sont obtenues : la boîte se ferme. */
  complete: boolean;
  /** Une de ses vignettes est « Nouvelle ». */
  hasNew: boolean;
  /** « 7/9 ». */
  progressLabel: string;
  /** « Les Popys, 7 vignettes sur 9 ». */
  accessibilityLabel: string;
};

export type Album = {
  boxes: AlbumBox[];
  /** Les vignettes obtenues de l'album, chacune comptée une fois. */
  owned: number;
  /** Toutes les cases de l'album. */
  total: number;
  completeBoxes: number;
  /** Les vignettes « Nouvelle ». */
  newCount: number;
  /** « 23 vignettes sur 42 ». */
  countLabel: string;
};

/**
 * L'album d'un compte : chaque série du catalogue, dans son ordre, et ses
 * cases. Une série retirée ne paraît que chez qui en possède une vignette ;
 * la base le fait déjà, l'album le refait pour une copie gardée du catalogue.
 */
export function buildAlbum(catalogue: readonly CatalogueSeries[], holdings: Holdings): Album {
  const boxes: AlbumBox[] = [];
  for (const series of catalogue) {
    const cases = series.vignettes.map((vignette): AlbumCase => {
      const held = holdings.get(vignette.id);
      const copies = held?.copies ?? 0;
      const isNew = copies > 0 && (held?.isNew ?? false);
      return {
        vignette,
        copies,
        isNew,
        badge: copiesBadge(copies),
        firstObtainedAt: held?.firstObtainedAt ?? null,
        firstSource: held?.firstSource ?? null,
        accessibilityLabel: vignetteAccessibilityLabel(vignette, series, { copies, isNew }),
      };
    });
    const owned = cases.filter((c) => c.copies > 0).length;
    if (series.retired && owned === 0) continue;
    boxes.push({
      series,
      cases,
      owned,
      complete: owned === series.size,
      hasNew: cases.some((c) => c.isNew),
      progressLabel: boxProgressLabel(owned, series.size),
      accessibilityLabel: boxAccessibilityLabel(series.name, owned, series.size),
    });
  }
  const owned = boxes.reduce((n, b) => n + b.owned, 0);
  const total = boxes.reduce((n, b) => n + b.series.size, 0);
  return {
    boxes,
    owned,
    total,
    completeBoxes: boxes.filter((b) => b.complete).length,
    newCount: boxes.reduce((n, b) => n + b.cases.filter((c) => c.isNew).length, 0),
    countLabel: collectionCountLabel(owned, total),
  };
}

// ─── Les écrans de l'album (lot 5) ─────────────────────────────────────

/** Les doubles d'une boîte : chaque exemplaire au-delà du premier. */
export function boxDoubles(box: Pick<AlbumBox, 'cases'>): number {
  return box.cases.reduce((n, c) => n + Math.max(0, c.copies - 1), 0);
}

const doublesLabel = (doubles: number) => `${doubles} double${doubles > 1 ? 's' : ''}`;

/**
 * La ligne sous la présentation d'une série (v04, v08) : « 7 sur 9 · 3
 * doubles », « Boîte complète · 5 sur 5 · 1 double » ; rien des doubles sans
 * double.
 */
export function boxSummaryLine(
  box: Pick<AlbumBox, 'cases' | 'owned' | 'complete' | 'series'>,
): string {
  const parts = [`${box.owned} sur ${box.series.size}`];
  if (box.complete) parts.unshift('Boîte complète');
  const doubles = boxDoubles(box);
  if (doubles > 0) parts.push(doublesLabel(doubles));
  return parts.join(' · ');
}

/** « Les Popys · n° 6 sur 9 », la série d'une vignette dans sa fiche et sa feuille (v05, v07). */
export const seriesNumberLine = (series: string, number: number, size: number) =>
  `${series} · n° ${number} sur ${size}`;

/** Les exemplaires d'une vignette, dans sa fiche (v05) : « 1 », « 3, dont 2 doubles ». */
export function copiesLine(copies: number): string {
  return copies > 1 ? `${copies}, dont ${doublesLabel(copies - 1)}` : `${copies}`;
}

/** D'où vient un exemplaire, dans la fiche (v05) ; le don de l'équipe seul au 43. */
export const COPY_SOURCE_LABELS: Readonly<Record<VignetteCopySource, string>> = {
  gift: 'Offerte par l’équipe',
  capsule: 'Dans une capsule',
  code: 'Avec un code',
  event: 'À un événement',
  trade: 'Par un échange',
};

/**
 * « Obtenue » dans la fiche (v05) : « Offerte par l’équipe, 9 déc. 2026 » ;
 * la date seule quand la provenance manque, la provenance seule sans date
 * lisible ; `null` sans rien.
 */
export function obtainedLine(
  source: VignetteCopySource | null,
  at: string | null,
  dateLabel: (at: string) => string | null,
): string | null {
  const parts = [source ? COPY_SOURCE_LABELS[source] : null, at ? dateLabel(at) : null].filter(
    (part): part is string => part !== null,
  );
  return parts.length > 0 ? parts.join(', ') : null;
}

/** Une vignette obtenue, avec sa série, pour la carte d'un profil. */
export type OwnedVignette = { vignette: CatalogueVignette; series: CatalogueSeries };

/**
 * Les dernières vignettes arrivées dans une collection (r02-25, r05-25) :
 * par la date de leur premier exemplaire, la plus récente d'abord. Sans les
 * Popys quand l'écran en montre une libre (la carte « Pourquoi ces choix »).
 */
export function latestVignettes(
  album: Pick<Album, 'boxes'>,
  { limit = 4, withoutPopys = false }: { limit?: number; withoutPopys?: boolean } = {},
): OwnedVignette[] {
  const owned: (OwnedVignette & { at: string })[] = [];
  for (const box of album.boxes) {
    for (const c of box.cases) {
      if (c.copies === 0 || c.firstObtainedAt === null) continue;
      if (withoutPopys && c.vignette.content === 'popy') continue;
      owned.push({ vignette: c.vignette, series: box.series, at: c.firstObtainedAt });
    }
  }
  return owned
    .sort((a, b) => (a.at < b.at ? 1 : a.at > b.at ? -1 : 0))
    .slice(0, limit)
    .map(({ vignette, series }) => ({ vignette, series }));
}

/**
 * Une boîte qui se complète sous les yeux (v08) : complète, et l'une de ses
 * vignettes encore « Nouvelle » à l'ouverture de la série. Ses vignettes
 * nouvelles arrivent, puis le couvercle se pose.
 */
export function closesNow(box: Pick<AlbumBox, 'complete' | 'hasNew'>): boolean {
  return box.complete && box.hasNew;
}

// ─── L'album gardé sur le téléphone (D21) ──────────────────────────────

/** Le dernier album lu, par compte : un autre compte sur le téléphone a le sien. */
export const albumCacheKey = (userId: string) => `bento:collection:${userId}`;

/**
 * Chantier 44 (D3) : la silhouette datée d'une édition pas encore sortie,
 * « Édition du lundi 18 janvier », à l'heure de Paris : la même que la
 * provenance que le back-office écrit à sa vignette (§7.3).
 */
export function upcomingEditionName(releasedAt: string): string | null {
  const ms = Date.parse(releasedAt);
  if (Number.isNaN(ms)) return null;
  return `Édition du ${parisWeekday(ms)} ${parisDayMonth(ms)}`;
}

/** « Comment l'obtenir », pour la silhouette datée d'une édition à venir (D2, D3). */
export function upcomingCaseHow(releasedAt: string): string {
  const ms = Date.parse(releasedAt);
  const when = Number.isNaN(ms)
    ? 'avec son édition'
    : `avec l’édition du ${parisWeekday(ms)} ${parisDayMonth(ms)}, à ${parisTimeLabel(ms)}`;
  return `Elle sort ${when}. Publie ton bento de cette édition avant la suivante : sa capsule te la donne.`;
}

/** « À venir », la pastille de la silhouette d'une édition pas encore sortie. */
export const UPCOMING_LABEL = 'À venir';

/**
 * Le catalogue de l'app : la silhouette d'une édition à venir y a sa date
 * (D3 du 44) ; la case d'un épisode dont le code n'est pas ouvert, son
 * numéro et le jour où il s'ouvre (D4, D16 du 45).
 */
export function parseAppCatalogue(data: unknown): CatalogueSeries[] {
  return parseCollectionCatalogue(data, {
    upcomingName: upcomingEditionName,
    upcomingEpisode: upcomingEpisodeCase,
  });
}

/** Ce que la base a rendu, tel quel : relu par les mêmes contrôles que le réseau. */
export type AlbumRaw = { catalogue: unknown; mine: unknown };

/** L'album prêt pour l'écran, du réseau ou de la copie gardée. */
export type MyAlbumData = {
  catalogue: CatalogueSeries[];
  mine: MyCollectionRow[];
  /** Quand la base l'a rendu. */
  savedAt: string;
  /** Vrai quand la base n'a pas répondu : c'est la copie gardée (v12). */
  offline: boolean;
};

export function albumFromRaw(raw: AlbumRaw, savedAt: string, offline: boolean): MyAlbumData {
  return {
    catalogue: parseAppCatalogue(raw.catalogue),
    mine: parseMyCollection(raw.mine),
    savedAt,
    offline,
  };
}

const ALBUM_CACHE_VERSION = 1;

export function serializeAlbumCache(raw: AlbumRaw, savedAt: string): string {
  return JSON.stringify({ v: ALBUM_CACHE_VERSION, savedAt, ...raw });
}

/**
 * La copie gardée, relue : `null` si elle manque, ne se lit pas ou vient d'une
 * autre forme ; ses lignes repassent par les contrôles du réseau.
 */
export function parseAlbumCache(stored: string | null): MyAlbumData | null {
  if (!stored) return null;
  try {
    const value: unknown = JSON.parse(stored);
    if (!value || typeof value !== 'object') return null;
    const v = value as Record<string, unknown>;
    if (v.v !== ALBUM_CACHE_VERSION || !isText(v.savedAt)) return null;
    if (!Array.isArray(v.catalogue) || !Array.isArray(v.mine)) return null;
    return albumFromRaw({ catalogue: v.catalogue, mine: v.mine }, v.savedAt, true);
  } catch {
    return null;
  }
}
