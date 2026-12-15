import { router, useGlobalSearchParams, usePathname, type Href } from 'expo-router';
import { useNavShape } from '@/design/structure/column';
import type { CaseSearch } from './case-search';

const SEARCH = '/search-modal';

/**
 * La recherche à côté du bento (chantier 51, D13, planche 2) : une seule route,
 * dont la case change. « Précédent » la ferme en une fois, quel que soit le nombre
 * de cases vues. Sous 768 points, la feuille du téléphone.
 */
export function useCaseSearch(): CaseSearch {
  const beside = useNavShape() !== 'bar';
  const shown = usePathname() === SEARCH;
  const { category } = useGlobalSearchParams<{ category?: string }>();
  const open = beside && shown;
  return {
    beside,
    openKey: open ? (category ?? null) : null,
    openCase: (key) => {
      if (open) router.setParams({ category: key });
      else router.push({ pathname: SEARCH, params: { category: key } });
    },
    leaveFor: (href: Href) => (open ? router.replace(href) : router.push(href)),
  };
}
