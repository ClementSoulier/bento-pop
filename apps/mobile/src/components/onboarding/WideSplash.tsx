import { View } from 'react-native';
import { router } from 'expo-router';
import { useQuery } from '@tanstack/react-query';
import { Bento, BentoSkeleton, Button, Display, Logo, Popy, Screen, Sticker, Text } from '@/design';
import { FrameWidth } from '@/design/structure/column';
import { sharedSlots } from '@/lib/compose-slots';
import { loadShowcase } from '@/lib/feed';
import { webOr } from '@/lib/on-web';
import { publicSupabase } from '@/supabase/client';
import { TwoSides } from './TwoSides';

/** Le plateau de l'accueil, et ce dont il penche. */
const PLATE = 420;
const TILT = '2.4deg';

/**
 * L'accueil sur un ordinateur (chantier 51, planche 5) : les mêmes mots et les
 * mêmes boutons que sur un téléphone, et à leur droite un bento terminé, qui dit
 * d'un coup d'œil ce qu'on vient faire ici.
 */
export function WideSplash({ guestClaims }: { guestClaims: boolean }) {
  return (
    <Screen column="form" tone="brand">
      <TwoSides
        gap={96}
        width={540}
        first={
          <View style={{ alignItems: 'flex-start' }}>
            <Logo height={48} />
            <View style={{ marginTop: 24, marginBottom: 22 }}>
              <Sticker label={webOr('Dans ton navigateur', 'L’app companion')} tilt={-3} />
            </View>
            <View style={{ alignSelf: 'stretch' }}>
              <Display text={'Compose\nton bento'} outline="pop culture." grow={1.45} />
            </View>
            <Text variant="body-l" style={{ marginTop: 20, maxWidth: 440 }}>
              Ton film, ta série, ton artiste, ton lieu de cœur : six cases, une carte de visite
              culturelle.
            </Text>
            <View style={{ marginTop: 24, flexDirection: 'row', alignItems: 'center', gap: 8 }}>
              <Button
                variant="on-brand"
                label="Commencer"
                onPress={() => router.push('/onboarding/terms')}
              />
              <Button
                variant="tertiary"
                size="md"
                label="J’ai déjà un compte"
                onPress={() => router.push('/account/sign-in')}
              />
            </View>
            {guestClaims ? (
              <Button
                variant="tertiary"
                size="md"
                label="J’ai un code de récupération"
                style={{ alignSelf: 'flex-start', marginTop: 6, marginLeft: -10 }}
                onPress={() => router.push('/account/guest-code')}
              />
            ) : null}
          </View>
        }
        second={<Showcase />}
      />
    </Screen>
  );
}

/** Un vrai bento, le dernier coup de cœur de l'équipe ; Popy quand rien ne se charge. */
function Showcase() {
  const { data, isPending } = useQuery({
    queryKey: ['showcase'],
    queryFn: () => loadShowcase(publicSupabase),
    staleTime: Infinity,
    retry: false,
  });
  if (!data && !isPending) {
    return (
      <View style={{ width: PLATE, alignItems: 'center' }}>
        <Popy mood="content" size={280} wiggle />
      </View>
    );
  }
  return (
    <View
      role="img"
      aria-label="Un bento terminé"
      style={{ width: PLATE, transform: [{ rotate: TILT }] }}
    >
      {data ? (
        <Bento
          slots={sharedSlots(data.cases, data.slots)}
          density="feed"
          mode="view"
          width={PLATE}
        />
      ) : (
        <FrameWidth.Provider value={PLATE + 32}>
          <BentoSkeleton count={6} />
        </FrameWidth.Provider>
      )}
    </View>
  );
}
