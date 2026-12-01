import { useCallback } from 'react';
import { router, useNavigationContainerRef } from 'expo-router';
import { useAccountChoice } from '@/state/account-choice';
import { accountRouteDepth, type NavigationTree } from './account-route';
import { bentoRoute } from './bento-address';

/** Un bento précis du compte ; sans lui, le compte tel que sa page le montre. */
export type AccountBento = { slug: string; isPrimary: boolean };

/**
 * Ouvrir la page d'un compte depuis un écran poussé (ses mêmes goûts, ses
 * abonnés, un commentaire), sans jamais l'empiler deux fois (D4 du retour de
 * recette de la 2.0.0) : déjà ouverte plus bas, la navigation y revient, et y
 * affiche le bento demandé ; sinon elle s'ouvre, comme avant.
 *
 * `depth` dit combien d'écrans séparent de cette page, pour qui doit d'abord
 * jouer sa sortie, la feuille des commentaires.
 */
export function useOpenAccount() {
  const navigation = useNavigationContainerRef();

  const depth = useCallback(
    (pseudo: string) =>
      accountRouteDepth(navigation.current?.getRootState() as NavigationTree | undefined, pseudo),
    [navigation],
  );

  const open = useCallback(
    (pseudo: string, bento?: AccountBento) => {
      const back = depth(pseudo);
      if (back === null) {
        router.push(bento ? bentoRoute(pseudo, bento.slug, bento.isPrimary) : bentoRoute(pseudo));
        return;
      }
      if (bento) useAccountChoice.getState().request({ pseudo, slug: bento.isPrimary ? null : bento.slug });
      if (back > 0) router.dismiss(back);
    },
    [depth],
  );

  return { open, depth };
}
