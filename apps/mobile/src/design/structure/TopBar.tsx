import type { ReactNode } from 'react';
import { Pressable, useWindowDimensions, View, type ViewStyle } from 'react-native';
import { IconButton } from '../actions/IconButton';
import { Logo } from '../brand/Logo';
import { Icon } from '../Icon';
import type { IconName } from '../icons';
import { Text } from '../Text';
import { GuestStamp, type GuestMark } from '../brand/GuestStamp';
import { STAMP_GAP } from '../brand/guest-stamp-rules';
import { useTheme } from '../theme';
import { useNavShape } from './column';
import { reachesWrapScale, textStyle } from '../type';

/**
 * Une action de droite : un bouton-icône, une pilule texte, un lien texte, ou une
 * étiquette décorative, la pilule sans rôle ni action, cachée aux lecteurs d'écran
 * (« Recherche » de Trouver, D1 du chantier 33 ; « Notifications » et sa cloche
 * dans « Quoi de neuf ? », D1 du chantier 34).
 */
export type TopBarAction =
  | { icon: IconName; label: string; onPress?: () => void; badge?: number; active?: boolean }
  | { kind: 'pill'; label: string; icon?: IconName; onPress?: () => void }
  | { kind: 'label'; label: string; icon?: IconName }
  | { label: string; onPress?: () => void; tone?: 'danger' };

export type TopBarProps = {
  /** `inline` pour un écran poussé, `large` pour une racine ou un parcours, `brand` pour La table. */
  variant?: 'inline' | 'large' | 'brand';
  title?: string;
  /**
   * Le tampon d'invité après le titre, quand le titre est un pseudo (chantier
   * 35, D22) : la page d'un bento. Muet pour le lecteur d'écran, l'en-tête du
   * profil le dit.
   */
  titleGuest?: GuestMark | null;
  /** Au-dessus du grand titre : le pseudo, par exemple. */
  eyebrow?: string;
  /** Le tampon d'invité après le sur-titre, quand c'est son pseudo (chantier 35). */
  eyebrowGuest?: boolean;
  /** Sous le grand titre. */
  subtitle?: string;
  /** Montre le bouton retour. */
  onBack?: () => void;
  backLabel?: string;
  /** Montre le bouton fermer, à la place du retour. */
  onClose?: () => void;
  closeLabel?: string;
  /** Deux au plus ; une troisième passe dans le menu `dots-three`. */
  actions?: TopBarAction[];
  /** À droite du grand titre, à la place des actions : la série, dans Compose (chantier 59). */
  aside?: ReactNode;
  /** Un filet en bas, quand le contenu défile dessous. */
  border?: boolean;
  /**
   * Sans fond, posée sur l'écran : l'avatar d'un profil monte dessous, entier,
   * tant que rien ne défile (D8 du chantier 33).
   */
  transparent?: boolean;
  /** Posés sous la barre. */
  children?: ReactNode;
};

/**
 * La barre du haut (chantier 30, famille de la structure), en trois versions.
 * Le titre en ligne tient sur une ligne et se coupe, et dès 130 % va à la
 * ligne plutôt que d'être coupé, une pilule à sa droite passant dessous (« Mes
 * doubles » perdait son « s » sur un iPhone SE) ; le grand titre va toujours à la ligne, et
 * dès 130 % ses actions passent sous lui.
 *
 * Le design écrit le sur-titre en 13/18 : `label-s` (13/16), sur une ligne de 18.
 */
export function TopBar({
  variant = 'inline',
  title,
  titleGuest,
  eyebrow,
  eyebrowGuest = false,
  subtitle,
  onBack,
  backLabel = 'Retour',
  onClose,
  closeLabel = 'Fermer',
  actions: wanted = [],
  aside,
  border,
  transparent,
  children,
}: TopBarProps) {
  const { colors, size, border: borders } = useTheme();
  const { fontScale } = useWindowDimensions();
  // Le logotype est en haut de la navigation d'ordinateur (chantier 51, planche 1).
  const logoHere = useNavShape() === 'bar';
  // L'étiquette décorative redit l'onglet : la navigation d'ordinateur suffit.
  const actions = logoHere ? wanted : wanted.filter((a) => !('kind' in a && a.kind === 'label'));
  // Dès 130 %, les actions du grand titre passent dessous : à côté, elles lui
  // laissaient si peu de place qu'Android coupait « neuf » en deux à 200 %.
  const stacked = reachesWrapScale(fontScale) && (actions.length > 0 || Boolean(aside));
  const pillBelow = stacked && actions.some((a) => 'kind' in a && a.kind === 'pill');
  const lead = onBack ? (
    <IconButton icon="caret-left" label={backLabel} onPress={onBack} />
  ) : onClose ? (
    <IconButton icon="x" label={closeLabel} onPress={onClose} />
  ) : null;
  const trail = actions.length ? (
    <View
      style={{
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'flex-end',
        minWidth: 44,
      }}
    >
      {actions.map((action) => (
        <TopBarActionView key={action.label} action={action} />
      ))}
    </View>
  ) : null;
  const frame: ViewStyle = {
    backgroundColor: transparent ? 'transparent' : colors['bg-app'],
    borderBottomWidth: border ? borders.hairline : 0,
    borderBottomColor: colors['border-subtle'],
  };

  if (variant === 'large') {
    return (
      <View style={frame}>
        {lead ? (
          <View
            style={{
              flexDirection: 'row',
              alignItems: 'center',
              minHeight: 44,
              paddingTop: 4,
              paddingHorizontal: 8,
            }}
          >
            {lead}
          </View>
        ) : null}
        <View
          style={{
            flexDirection: stacked ? 'column' : 'row',
            alignItems: stacked ? 'flex-start' : 'flex-end',
            gap: 8,
            minHeight: size.topbar,
            paddingTop: 6,
            paddingRight: 8,
            paddingBottom: 10,
            paddingLeft: size['screen-margin'],
          }}
        >
          <View style={stacked ? { alignSelf: 'stretch', gap: 2 } : { flex: 1, gap: 2 }}>
            {eyebrow ? (
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: STAMP_GAP }}>
                <Text
                  variant="label-s"
                  color="text-secondary"
                  style={{ lineHeight: eyebrowLineHeight(fontScale), flexShrink: 1 }}
                >
                  {eyebrow}
                </Text>
                {eyebrowGuest ? <GuestStamp variant="label-s" /> : null}
              </View>
            ) : null}
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: STAMP_GAP }}>
              <Text variant="title-1" accessibilityRole="header" style={{ flexShrink: 1 }}>
                {title}
              </Text>
              {titleGuest ? <GuestStamp variant="title-1" onPress={titleGuest.onPress} /> : null}
            </View>
            {subtitle ? (
              <Text variant="subhead" color="text-secondary" style={{ marginTop: 2 }}>
                {subtitle}
              </Text>
            ) : null}
          </View>
          {aside ? <View style={{ marginRight: 8 }}>{aside}</View> : trail}
        </View>
        {children}
      </View>
    );
  }

  if (variant === 'brand') {
    return (
      <View style={frame}>
        {logoHere || trail ? (
          <View
            style={{
              flexDirection: 'row',
              alignItems: 'center',
              gap: 4,
              minHeight: size.topbar,
              paddingLeft: size['screen-margin'],
              paddingRight: 8,
            }}
          >
            {logoHere ? <Logo height={30} /> : null}
            <View style={{ flex: 1 }} />
            {trail}
          </View>
        ) : null}
        {children}
      </View>
    );
  }

  return (
    <View style={frame}>
      <View
        style={{
          flexDirection: 'row',
          alignItems: 'center',
          gap: 4,
          minHeight: size.topbar,
          paddingHorizontal: 8,
        }}
      >
        <View style={{ flexDirection: 'row', alignItems: 'center', minWidth: 44 }}>{lead}</View>
        {/* Sans titre, la place reste, mais aucun en-tête vide pour le lecteur
            d'écran : le retour seul, au-dessus d'un parcours (`u01`, chantier 32). */}
        {title ? (
          <View
            style={{
              flex: 1,
              flexDirection: 'row',
              alignItems: 'center',
              justifyContent: 'center',
              gap: STAMP_GAP,
            }}
          >
            <Text
              variant="label-l"
              numberOfLines={reachesWrapScale(fontScale) ? undefined : 1}
              accessibilityRole="header"
              style={{ flexShrink: 1, textAlign: 'center' }}
            >
              {title}
            </Text>
            {titleGuest ? <GuestStamp variant="label-l" onPress={titleGuest.onPress} /> : null}
          </View>
        ) : (
          <View style={{ flex: 1 }} />
        )}
        {pillBelow || !trail ? <View style={{ minWidth: 44 }} /> : trail}
      </View>
      {pillBelow ? (
        <View
          style={{
            alignItems: 'center',
            paddingHorizontal: size['screen-margin'],
            paddingBottom: 8,
          }}
        >
          {trail}
        </View>
      ) : null}
      {children}
    </View>
  );
}

/** La ligne de 18 du sur-titre, à la taille du système, comme `label-s`. */
function eyebrowLineHeight(fontScale: number): number {
  const { fontSize } = textStyle('label-s', fontScale);
  return (fontSize * 18) / 13;
}

function TopBarActionView({ action }: { action: TopBarAction }) {
  const { colors, radius } = useTheme();
  if ('kind' in action && action.kind === 'label') {
    // Un bouton de 32 sans action serait annoncé pour rien (D1 du 33). Avec son
    // icône, le dessin de la pilule : l'icône de 16, à 6 du libellé (D1 du 34).
    return (
      <View
        accessibilityElementsHidden
        importantForAccessibility="no-hide-descendants"
        style={[
          {
            justifyContent: 'center',
            minHeight: 32,
            paddingHorizontal: 12,
            marginHorizontal: 6,
            borderRadius: radius.full,
            backgroundColor: colors['bg-sunken'],
          },
          action.icon ? { flexDirection: 'row', alignItems: 'center', gap: 6 } : null,
        ]}
      >
        {action.icon ? <Icon name={action.icon} size={16} /> : null}
        <Text variant="label-s">{action.label}</Text>
      </View>
    );
  }
  if ('kind' in action) {
    return (
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={action.label}
        onPress={action.onPress}
        hitSlop={6}
        style={{
          flexDirection: 'row',
          alignItems: 'center',
          gap: 6,
          minHeight: 32,
          paddingHorizontal: 12,
          marginHorizontal: 6,
          borderRadius: radius.full,
          backgroundColor: colors['bg-sunken'],
        }}
      >
        {action.icon ? <Icon name={action.icon} size={16} /> : null}
        <Text variant="label-s">{action.label}</Text>
      </Pressable>
    );
  }
  if ('icon' in action) {
    return (
      <IconButton
        icon={action.icon}
        label={action.label}
        onPress={action.onPress}
        badge={action.badge}
        active={action.active}
      />
    );
  }
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={action.label}
      onPress={action.onPress}
      style={{ minHeight: 44, paddingHorizontal: 10, justifyContent: 'center' }}
    >
      <Text variant="label-m" color={action.tone === 'danger' ? 'text-danger' : 'text-primary'}>
        {action.label}
      </Text>
    </Pressable>
  );
}
