import type { TextProps } from 'react-native';

export type TextLayoutHandler = NonNullable<TextProps['onTextLayout']>;

/**
 * Les lignes d'un texte posé à l'écran : React Native les mesure lui-même. Un
 * navigateur n'a pas cet événement, `text-layout.web.ts` les y mesure (chantier
 * 51, lot 2).
 */
export function useTextLayout(
  onTextLayout: TextLayoutHandler | undefined,
): Pick<TextProps, 'onTextLayout'> | undefined {
  return onTextLayout ? { onTextLayout } : undefined;
}

/** Ce qu'un navigateur doit couper en plus sous un titre raccourci : rien dans l'app. */
export function useCutEdge(_maxLines: number): CutEdge | undefined {
  return undefined;
}

export type CutEdge = { onTextLayout: TextLayoutHandler; style: object | null };
