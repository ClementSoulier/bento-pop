import { createContext, type ReactNode } from 'react';
import { useWindowDimensions } from 'react-native';
import type { Column, FloatingFrame, FloatingIn, LayerPlace, NavShape } from './wide-rules';

/**
 * La largeur d'un écran, sur iPhone et Android : celle de la fenêtre, comme
 * avant. La version d'un navigateur, `column.web.ts`, range l'écran dans une
 * colonne (chantier 51, D12). Ici, rien ne change et rien ne s'ajoute.
 */

/** La largeur du calque ou de la colonne qui porte ce qu'on dessine ; `null`, la fenêtre. */
export const FrameWidth = createContext<number | null>(null);

/** La largeur dont dispose l'écran, sa navigation et ses marges d'ordinateur retirées. */
export function useScreenWidth(_column?: Column): number {
  return useWindowDimensions().width;
}

/** La navigation : toujours la barre du bas dans l'app. */
export function useNavShape(): NavShape {
  return 'bar';
}

/** L'air au-dessus d'un écran, en plus de la zone sûre : aucun dans l'app. */
export function useScreenAir(): number {
  return 0;
}

/** Ce que prend une feuille : elle monte toujours du bas dans l'app. */
export function useLayerPlace(_height: 'auto' | 'large' | 'full', _visible: boolean): LayerPlace {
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

/** Ce qui range un écran dans sa colonne : rien dans l'app. */
export function columnProps(_column: Column): object {
  return {};
}

/** Ce qui garde toute la largeur à côté d'une colonne, le mini-lecteur : rien dans l'app. */
export const FULL_BLEED: object = {};

/** Sur un cadre qui porte lui-même la marge d'écran autour d'une liste : rien dans l'app. */
export const COLUMN_INSET: object = {};
