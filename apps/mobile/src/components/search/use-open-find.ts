import { useCallback } from 'react';
import { router } from 'expo-router';
import { useQuizEnabled } from '@/components/quiz/use-quiz';
import { useNavShape } from '@/design/structure/column';
import { TAB_HREFS } from '@/lib/tab-routes';

/**
 * Ouvrir Trouver, d'où que ce soit, chantier 58 (D17, D18).
 *
 * Les quiz éteints, ou sur un ordinateur, c'est un onglet, comme avant. Les quiz
 * allumés sur un téléphone, c'est une page posée sur l'écran d'où l'on vient : le
 * retour y ramène.
 */

/** Trouver s'ouvre en page, et plus par un onglet. */
export function useFindIsPage(): boolean {
  const quizOn = useQuizEnabled();
  const bar = useNavShape() === 'bar';
  return quizOn && bar;
}

/**
 * `stacked`, depuis un écran poussé sur les onglets : l'onglet se rejoint en
 * refermant ce qui est au-dessus de lui.
 */
export function useOpenFind(): (stacked?: boolean) => void {
  const asPage = useFindIsPage();
  return useCallback(
    (stacked = false) => {
      if (asPage) router.push('/find');
      else if (stacked) router.dismissTo(TAB_HREFS.trouver);
      else router.navigate(TAB_HREFS.trouver);
    },
    [asPage],
  );
}
