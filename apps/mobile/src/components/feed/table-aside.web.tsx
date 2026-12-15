import type { ReactElement } from 'react';
import { View, type TextStyle, type ViewStyle } from 'react-native';
import { router } from 'expo-router';
import { ClosestCard } from '@/components/matches/ClosestCard';
import { PollCard } from '@/components/poll/PollCard';
import { Text, type TextProps } from '@/design';
import { sideProps, useSideWidth } from '@/design/structure/column';
import { SIDE_GAP } from '@/design/structure/wide-rules';
import { PRIVACY_URL, TERMS_URL } from '@/lib/legal-urls';
import { APP_STORE_URL, PLAY_STORE_URL } from '@/lib/open-store';

/**
 * La seconde colonne de La table (chantier 51, planche 1) : le sondage de la
 * semaine, les comptes aux mêmes goûts, et les liens du pied, ce qui existe déjà
 * dans l'app et tient à côté du fil quand la fenêtre a la place.
 *
 * Rendue par la liste, en tête, mais posée hors d'elle : elle la longe sur toute sa
 * hauteur, et ses cartes restent en haut pendant que le fil défile. La molette
 * marche ainsi partout, au-dessus d'elles comme au-dessus du fil.
 */
export function useTableAside(): ReactElement | null {
  const width = useSideWidth('aside');
  return width === null ? null : <TableAside width={width} />;
}

function TableAside({ width }: { width: number }) {
  return (
    <View
      {...sideProps('aside')}
      role="complementary"
      aria-label="À côté du fil"
      style={{ position: 'absolute', top: 0, bottom: 0, left: '100%', marginLeft: SIDE_GAP }}
    >
      <View style={[{ width, gap: 20, paddingTop: 12, paddingRight: 4 }, STAYS]}>
        <PollCard />
        <ClosestCard />
        <View style={{ gap: 2, paddingHorizontal: 6 }}>
          <Line>
            <FootLink onPress={() => router.push('/credits')}>Crédits</FootLink>
            {' · '}
            <FootLink url={PRIVACY_URL}>Confidentialité</FootLink>
            {' · '}
            <FootLink url={TERMS_URL}>Conditions</FootLink>
          </Line>
          <Line>
            {'Aussi sur '}
            <FootLink url={APP_STORE_URL}>iPhone</FootLink>
            {' et '}
            <FootLink url={PLAY_STORE_URL}>Android</FootLink>
          </Line>
        </View>
      </View>
    </View>
  );
}

/** Collée en haut de la fenêtre, sous les onglets, et défilant seule si elle est plus haute. */
const STAYS = {
  position: 'sticky',
  top: 0,
  maxHeight: 'calc(100vh - 84px)',
  overflowY: 'auto',
  scrollbarWidth: 'thin',
} as unknown as ViewStyle;

function Line({ children }: { children: TextProps['children'] }) {
  return (
    <Text variant="footnote" color="text-secondary">
      {children}
    </Text>
  );
}

const UNDERLINED: TextStyle = { textDecorationLine: 'underline' };

/** Un lien du pied : une page du site dans un autre onglet, ou un écran de l'app. */
function FootLink({
  url,
  onPress,
  children,
}: {
  url?: string;
  onPress?: () => void;
  children: string;
}) {
  const link = url ? { href: url, hrefAttrs: { target: '_blank', rel: 'noreferrer' } } : null;
  return (
    <Text
      variant="footnote"
      color="text-secondary"
      accessibilityRole="link"
      onPress={onPress}
      style={UNDERLINED}
      {...link}
    >
      {children}
    </Text>
  );
}
