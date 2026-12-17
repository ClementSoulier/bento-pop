import { Redirect } from 'expo-router';
import { FindScreen } from '@/components/search/FindScreen';
import { useFindIsPage } from '@/components/search/use-open-find';
import { TAB_HREFS } from '@/lib/tab-routes';

/**
 * « Trouver » en page (chantier 58, D17), ouvert par la loupe de La table. Les quiz
 * éteints, ou sur un ordinateur (D18), Trouver est un onglet : cette adresse y mène.
 */
export default function FindPage() {
  return useFindIsPage() ? <FindScreen page /> : <Redirect href={TAB_HREFS.trouver} />;
}
