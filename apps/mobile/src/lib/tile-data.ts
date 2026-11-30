import type { PaletteKey } from '@bento-pop/supabase-mobile/bento';

/**
 * Ce que porte une case remplie : le brouillon du composer, le fil, la page d'un
 * compte.
 *
 * Déclaré avec l'ancienne case, `Tile.tsx`, jusqu'à son retrait au chantier 33
 * (D17) : une donnée, que le store garde, n'a pas à vivre dans un composant.
 */
export type TileData = {
  title: string;
  subtitle?: string;
  /** URL d'une vraie image (poster TMDb, cover MusicBrainz…). */
  imageUrl?: string;
  /**
   * Texte d'attribution (auteur + licence) à afficher en mini sous le
   * visuel. Obligatoire pour les images Wikimedia CC-BY-SA. Si null/undef,
   * pas de crédit affiché.
   */
  imageCredit?: string;
  /**
   * Palette de l'ancienne case, gardée dans le brouillon que le store
   * enregistre ; les cases du design se teintent par leur catégorie.
   */
  paletteKey?: PaletteKey;
  /**
   * `true` si l'item référencé est `status='pending'` (proposé par
   * l'utilisateur, en attente de modération admin) : la case du design pose
   * sa pastille (`BentoTile`), et le bento ne se publie pas tant qu'au moins
   * un slot est dans cet état.
   */
  pending?: boolean;
};

/**
 * Les cases d'un bento publié, indexées par clé de case : celles que le fil et la
 * page d'un compte lisent en base.
 */
export type BentoItems = Partial<Record<string, TileData>>;
