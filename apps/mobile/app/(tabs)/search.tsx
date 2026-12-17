import { Redirect, useIsFocused } from 'expo-router';
import { FindScreen } from '@/components/search/FindScreen';
import { useFindIsPage } from '@/components/search/use-open-find';

/**
 * L'onglet « Trouver ». Les quiz allumés sur un téléphone, il a quitté la barre
 * (chantier 58, D17) : son adresse mène à la page.
 */
export default function SearchTab() {
  const asPage = useFindIsPage();
  const focused = useIsFocused();
  if (asPage && focused) return <Redirect href="/find" />;
  return <FindScreen />;
}
