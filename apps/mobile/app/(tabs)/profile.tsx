import { router } from 'expo-router';
import { Screen, TopBar } from '@/design';
import { useSession } from '@/state/session';
import { AccountScreen, NotPublished } from '../u/[pseudo]';

/**
 * L'onglet Profil, chantier 21 (D3) : sa propre page, telle que les autres la
 * voient, `AccountScreen`, avec « Modifier le profil » et « Réglages » dans la
 * barre du haut. Les réglages ont leur écran, `app/settings.tsx`.
 *
 * Avant sa première publication, le compte n'a pas encore de pseudo
 * (chantier 9) : l'onglet montre « Pas encore publié » et de quoi reprendre son
 * bento, avec les réglages, au dessin de `r03` (chantier 33).
 */
export default function ProfileTab() {
  const pseudo = useSession((s) => s.profile?.pseudo);
  if (pseudo) return <AccountScreen pseudo={pseudo} slug={null} mode="tab" />;
  return (
    <Screen>
      <TopBar
        actions={[{ icon: 'gear-six', label: 'Réglages', onPress: () => router.push('/settings') }]}
      />
      <NotPublished pseudo={null} onResume={() => router.push('/(tabs)/compose')} />
    </Screen>
  );
}
