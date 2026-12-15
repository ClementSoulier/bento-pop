import { router } from 'expo-router';
import { useGuestClaimsEnabled } from '@/components/guest/use-guest-claims-enabled';
import { useWindowDimensions, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Button, Display, Logo, Popy, Screen, Steps, Sticker, Text } from '@/design';
import { ScrollView } from '@/design/structure/scroll';
import { WideSplash } from '@/components/onboarding/WideSplash';
import { useNavShape } from '@/design/structure/column';
import { webOr } from '@/lib/on-web';

/**
 * En dessous de cette hauteur, celle d'un iPhone SE ou d'un Android en 16:9
 * (731 points), Popy passe au bas de sa
 * fourchette de moment de marque et les espaces se resserrent : l'accueil y
 * tient alors sans défiler, ses deux liens compris, à la taille de texte par
 * défaut.
 */
const SHORT_SCREEN = 740;

/**
 * L'accueil, étape 1 sur 3 (`p01-accueil`, chantier 31).
 *
 * Les boutons ne sortent jamais de l'écran : le contenu défile au-dessus
 * d'eux dès que le texte du système ne le laisse plus tenir (chantier 11).
 */
export default function SplashOnboarding() {
  const insets = useSafeAreaInsets();
  const guestClaims = useGuestClaimsEnabled();
  const { height } = useWindowDimensions();
  const short = height < SHORT_SCREEN;
  // Chantier 51 (planche 5) : sur un ordinateur, deux moitiés côte à côte.
  const wide = useNavShape() === 'names';
  if (wide) return <WideSplash guestClaims={guestClaims} />;
  return (
    <Screen column="form" tone="brand">
      <View style={{ paddingTop: 8, paddingBottom: 8, paddingHorizontal: 16 }}>
        <Steps count={3} index={0} />
      </View>
      <ScrollView
        style={{ flex: 1 }}
        contentContainerStyle={{ paddingHorizontal: 16, paddingBottom: 16 }}
        showsVerticalScrollIndicator={false}
        alwaysBounceVertical={false}
      >
        <View style={{ alignItems: 'center', paddingTop: short ? 4 : 14 }}>
          <Logo height={40} />
        </View>
        <View
          style={{
            alignItems: 'center',
            paddingTop: short ? 8 : 18,
            paddingBottom: short ? 4 : 8,
          }}
        >
          <Popy mood="content" size={short ? 150 : 176} wiggle />
        </View>
        <View
          style={{
            flexDirection: 'row',
            justifyContent: 'center',
            paddingBottom: short ? 8 : 14,
          }}
        >
          <Sticker label={webOr('Dans ton navigateur', 'L’app companion')} tilt={-3} />
        </View>
        <Display text={'Compose\nton bento'} outline="pop culture." align="center" />
        <Text
          variant="body-l"
          style={{ marginTop: short ? 10 : 16, paddingHorizontal: 12, textAlign: 'center' }}
        >
          Ton film, ta série, ton artiste, ton lieu de cœur : six cases, une carte de visite
          culturelle.
        </Text>
      </ScrollView>
      <View style={{ paddingHorizontal: 16, paddingBottom: insets.bottom + 12, gap: 2 }}>
        <Button
          variant="on-brand"
          block
          label="Commencer"
          onPress={() => router.push('/onboarding/terms')}
        />
        {/* Chantier 28 : le premier écran d'un téléphone neuf, ou d'une
            réinstallation. Un compte gardé se retrouve d'ici. Chantier 35
            (D1, D20) : un invité de l'émission récupère le profil que l'équipe
            a composé pour lui, et depuis le 50 un membre son compte perdu. */}
        <Button
          variant="tertiary"
          size="md"
          label="J’ai déjà un compte"
          style={{ alignSelf: 'center' }}
          onPress={() => router.push('/account/sign-in')}
        />
        {guestClaims ? (
          <Button
            variant="tertiary"
            size="md"
            label="J’ai un code de récupération"
            style={{ alignSelf: 'center' }}
            onPress={() => router.push('/account/guest-code')}
          />
        ) : null}
      </View>
    </Screen>
  );
}
