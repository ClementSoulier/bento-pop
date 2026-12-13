import {
  buildAlbum,
  holdingsFromAccount,
  parseAccountCollection,
  parseCollectionCatalogue,
  type AlbumBox,
  type UpcomingEpisodeCase,
} from '@bento-pop/supabase-mobile/bento';

/**
 * La collection sur la page publique d'un compte, chantier 48 (§6 de
 * `docs/UX-48-WEB.md`), sans réseau ni image : ce que montre « Sa
 * collection », compté comme dans l'app par `buildAlbum`, du paquet partagé.
 *
 * Le catalogue vient de `collection_catalogue(p_owner)`, ce que possède le
 * compte de `account_collection_of(p_user)`, deux fonctions de la base de
 * l'app ouvertes aux visiteurs. Collection éteinte, les deux sont vides ;
 * pour un compte pas gardé, la seconde.
 */

/** La section, quand elle paraît. */
export type PublicCollection = {
  /** Ses vignettes obtenues, chacune comptée une fois. */
  owned: number;
  /** Toutes les cases de ses boîtes. */
  total: number;
  /** « 31 vignettes sur 42 ». */
  countLabel: string;
  /** « 2 boîtes complètes », ou `null` sans boîte complète. */
  completeLabel: string | null;
  /** La barre, de 0 à 100. */
  percent: number;
  /** L'étagère, dans l'ordre de l'album. */
  boxes: AlbumBox[];
};

/** Ce que la page sait de la collection d'un compte. */
export type SiteCollection = {
  /**
   * La collection est allumée et a au moins une série : « Compose le tien »
   * gagne sa phrase sur les vignettes (D4).
   */
  on: boolean;
  /** « Sa collection », ou `null` : collection éteinte, compte pas gardé, ou sans vignette (D3). */
  collection: PublicCollection | null;
};

export const NO_COLLECTION: SiteCollection = { on: false, collection: null };

/**
 * Les cases à venir, que la base masque aux visiteurs (44 et 45) : sur le
 * site, des silhouettes de l'étagère, jamais lues une à une. Un nom simple
 * suffit à les garder ; sans lui, leur série entière se sauterait.
 */
const upcomingName = (): string => 'À venir';
const upcomingEpisode = ({
  episodeSeason,
  episodeNumber,
}: {
  episodeSeason: number | null;
  episodeNumber: number | null;
}): UpcomingEpisodeCase => ({
  name: !episodeNumber
    ? 'Épisode à venir'
    : episodeSeason
      ? `Épisode ${episodeNumber}, saison\u00a0${episodeSeason}`
      : `Épisode ${episodeNumber}`,
  provenance: null,
});

/** « 1 boîte complète », « 2 boîtes complètes » ; rien sous une. */
export function completeBoxesLabel(count: number): string | null {
  if (count < 1) return null;
  return count > 1 ? `${count}\u00a0boîtes complètes` : '1\u00a0boîte complète';
}

/**
 * La collection d'un compte telle que la base la rend, relue ligne à ligne
 * par les mêmes contrôles que l'app : ce qui vient du réseau ne fait jamais
 * tomber la page.
 */
export function siteCollection(catalogue: unknown, holdings: unknown): SiteCollection {
  const series = parseCollectionCatalogue(catalogue, { upcomingName, upcomingEpisode });
  if (series.length === 0) return NO_COLLECTION;
  const album = buildAlbum(series, holdingsFromAccount(parseAccountCollection(holdings)));
  // D3, D31 du 43 : une carte « 0 vignette » n'apprend rien au visiteur.
  if (album.owned === 0 || album.total === 0) return { on: true, collection: null };
  return {
    on: true,
    collection: {
      owned: album.owned,
      total: album.total,
      countLabel: album.countLabel,
      completeLabel: completeBoxesLabel(album.completeBoxes),
      percent: Math.round((album.owned / album.total) * 100),
      boxes: album.boxes,
    },
  };
}
