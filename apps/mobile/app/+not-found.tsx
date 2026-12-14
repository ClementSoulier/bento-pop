import { useState } from 'react';
import { View } from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { router, useNavigation, usePathname } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Button, Display, Popy, Screen, Text } from '@/design';
import { ScrollView } from '@/design/structure/scroll';
import { getCurrentAppVersion } from '@/lib/app-config';
import { ON_WEB } from '@/lib/on-web';
import { openStore } from '@/lib/open-store';
import { unknownLinkView } from '@/lib/unknown-link';
import { isUpdateAvailable } from '@/lib/version';
import { useAppStatus } from '@/state/app-status';

/** Les 30 caractères de la maquette des écrans pleins, comme `AppBlocker`. */
const MESSAGE_MAX_WIDTH = 322;

/**
 * Une adresse inconnue de cette version, chantier 49 (D2). Le dessin de la
 * mise à jour requise (`AppBlocker`), avec une issue : l'app reste ouverte.
 *
 * Le refus de l'invitation (« Plus tard » sur le bandeau) ne compte pas ici :
 * c'est le lien qui demande la mise à jour, pas l'app.
 */
export default function UnknownLink() {
  const pathname = usePathname();
  const latest = useAppStatus((s) => s.latestVersion);
  const insets = useSafeAreaInsets();
  const view = unknownLinkView({
    pathname,
    updateAvailable: isUpdateAvailable(getCurrentAppVersion(), latest),
    alwaysLatest: ON_WEB,
  });
  // Par-dessus un écran, on y revient : remplacé, il gardait l'app entière dans
  // la feuille d'un lien ouvert juste avant. Seul dans la pile (l'app ouverte à
  // froid par le lien), `/` décide : le composer, les règles ou l'accueil. Lu
  // dans la pile, comme la feuille d'une vignette.
  const navigation = useNavigation();
  const [standalone] = useState(() => (navigation.getState()?.index ?? 0) === 0);
  const back = () => {
    if (standalone) router.replace('/');
    else router.back();
  };
  return (
    <Screen column="form" tone="brand">
      <StatusBar style="dark" />
      <ScrollView
        style={{ flex: 1 }}
        contentContainerStyle={{
          flexGrow: 1,
          alignItems: 'center',
          justifyContent: 'center',
          paddingHorizontal: 28,
          paddingVertical: 16,
          gap: 16,
        }}
        showsVerticalScrollIndicator={false}
        alwaysBounceVertical={false}
      >
        <Popy mood="surpris" size={184} wiggle />
        <View style={{ alignSelf: 'stretch' }}>
          <Display text={view.title} size="l" align="center" />
        </View>
        <Text variant="body-l" style={{ maxWidth: MESSAGE_MAX_WIDTH, textAlign: 'center' }}>
          {view.message}
        </Text>
      </ScrollView>
      <View style={{ paddingHorizontal: 16, paddingBottom: insets.bottom + 12, gap: 8 }}>
        {view.update ? (
          <Button variant="on-brand" block label={view.update} onPress={openStore} />
        ) : null}
        <Button
          variant={view.update ? 'tertiary' : 'on-brand'}
          block
          label={view.back}
          onPress={back}
        />
      </View>
    </Screen>
  );
}
