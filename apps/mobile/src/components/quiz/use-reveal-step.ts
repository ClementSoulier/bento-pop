import { useCallback, useRef } from 'react';
import type { LayoutChangeEvent, ScrollView } from 'react-native';

/** Au-dessus de l'étape à jouer, celle qu'on vient de finir reste en vue. */
const ABOVE = 108;
/** Une étape, et un peu de la suivante. */
const ROOM = 128;

/**
 * À l'arrivée sur un chemin d'étapes, celle à jouer se met en vue si elle est plus bas
 * que l'écran. Une seule fois : ensuite, c'est le lecteur qui défile.
 *
 * `covered` : ce qu'une barre posée sur la page en cache, en haut.
 */
export function useRevealStep(covered = 0) {
  const scroll = useRef<ScrollView>(null);
  const at = useRef<{ frame?: number; path?: number; step?: number; done?: boolean }>({});
  const settle = useCallback(
    (part: { frame?: number; path?: number; step?: number }) => {
      const a = Object.assign(at.current, part);
      if (a.done || a.frame === undefined || a.path === undefined || a.step === undefined) return;
      a.done = true;
      const y = a.path + a.step;
      if (y + ROOM > a.frame) {
        scroll.current?.scrollTo({ y: y - ABOVE - covered, animated: false });
      }
    },
    [covered],
  );
  return {
    scroll,
    onFrame: useCallback(
      (e: LayoutChangeEvent) => settle({ frame: e.nativeEvent.layout.height }),
      [settle],
    ),
    onPath: useCallback(
      (e: LayoutChangeEvent) => settle({ path: e.nativeEvent.layout.y }),
      [settle],
    ),
    onStep: useCallback((step: number) => settle({ step }), [settle]),
  };
}
