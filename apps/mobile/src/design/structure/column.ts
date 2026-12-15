import { createContext, type ReactNode } from 'react';
import { useWindowDimensions } from 'react-native';
import type { Column, FloatingFrame, FloatingIn, LayerPlace, NavShape, Side } from './wide-rules';

/**
 * La largeur d'un écran, sur iPhone et Android : celle de la fenêtre, comme
 * avant. La version d'un navigateur, `column.web.ts`, range l'écran dans une
 * colonne (chantier 51, D12). Ici, rien ne change et rien ne s'ajoute.
 */

/** La largeur du calque ou de la colonne qui porte ce qu'on dessine ; `null`, la fenêtre. */
export const FrameWidth = createContext<number | null>(null);

/**
 * La largeur dont dispose l'écran, sa navigation et ses marges d'ordinateur retirées ;
 * `beside`, quand un panneau s'ouvre à côté de lui sans le couvrir.
 */
export function useScreenWidth(_column?: Column, _beside?: boolean): number {
  return useWindowDimensions().width;
}

/** La navigation : toujours la barre du bas dans l'app. */
/**
 * La largeur de la seconde colonne, à droite du fil (planches 1 et 4) : `null`
 * partout où l'écran n'en a qu'une, donc toujours dans l'app.
 */
export function useSideWidth(_side: Side): number | null {
  return null;
}

/** Ce que porte la seconde colonne, d'où le navigateur tire la place à lui laisser. */
export function sideProps(_side: Side): object {
  return {};
}

/** Ce qui reste en vue à côté d'une colonne plus longue que la fenêtre. */
export const STAYS: object = {};

export function useNavShape(): NavShape {
  return 'bar';
}

/** L'air au-dessus d'un écran, en plus de la zone sûre : aucun dans l'app. */
export function useScreenAir(): number {
  return 0;
}

/** Ce que prend une feuille : elle monte toujours du bas dans l'app. */
export function useLayerPlace(
  _height: 'auto' | 'large' | 'full',
  _visible: boolean,
  _beside?: boolean,
): LayerPlace {
  return 'sheet';
}

/** Où se pose un message passager : 12 de chaque côté. */
export function useFloatingFrame(_within: FloatingIn = 'screen'): FloatingFrame {
  return { left: 12, right: 12 };
}

/** Ce qui donne à un écran la largeur de sa colonne : rien de plus dans l'app. */
export function ColumnFrame({ children }: { column: Column; children?: ReactNode }): ReactNode {
  return children;
}

/** Ce qui range un écran dans sa colonne, et dit un écran jaune : rien dans l'app. */
export function columnProps(_column: Column, _light?: boolean): object {
  return {};
}

/**
 * Sur une surface qui garde sa couleur claire en thème sombre (chantier 55) : le
 * contour du clavier d'un navigateur y reste noir. Rien dans l'app.
 */
export const LIGHT_GROUND: object = {};

/**
 * Sur un panneau d'ordinateur dont l'écran, à côté, reste vivant : la recherche
 * d'une case, le bento à sa gauche. Rien dans l'app, où la feuille le couvre.
 */
export const LIVE_BESIDE: object = {};

/** Sur ce qu'un message passager ne couvre pas, le bouton du composer : rien dans l'app. */
export const KEEP_CLEAR: object = {};

/** La distance d'un message passager au bas de l'écran : celle qu'on lui donne. */
export function useClearBottom(bottom: number, _token: unknown): number {
  return bottom;
}

/** Ce qui garde toute la largeur à côté d'une colonne, le mini-lecteur : rien dans l'app. */
export const FULL_BLEED: object = {};

/** Sur un cadre qui porte lui-même la marge d'écran autour d'une liste : rien dans l'app. */
export const COLUMN_INSET: object = {};
