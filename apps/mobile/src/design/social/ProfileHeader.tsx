import { useState, type ReactNode } from 'react';
import { Pressable, View } from 'react-native';
import { Button, type ButtonVariant } from '../actions/Button';
import { IconButton } from '../actions/IconButton';
import { Avatar, type PantryColor } from '../brand/Avatar';
import type { Mood } from '../brand/popy-images';
import type { IconName } from '../icons';
import { Text, useFontScale } from '../Text';
import { GuestStamp, type GuestMark } from '../brand/GuestStamp';
import { STAMP_GAP } from '../brand/guest-stamp-rules';
import { useTheme } from '../theme';
import { resizedTextStyle } from '../type';
import { useWidest } from '../useWidest';
import {
  BUTTON_ICON_ROOM,
  BUTTON_MD_FRAME,
  buttonsStack,
  metaLine,
  type ProfileStat,
} from './social-rules';

export type ProfileSocial = {
  network: 'instagram' | 'tiktok';
  /** « Instagram de @lea.cine : @lea_cine ». */
  accessibilityLabel: string;
  accessibilityHint?: string;
  onPress: () => void;
};

export type ProfileHeaderStat = ProfileStat & {
  /** Un nombre qui mène à sa liste se souligne et se touche. */
  onPress?: () => void;
};

/** Un des deux boutons de l'en-tête, `md` : « Modifier » et « Partager », « Abonné »… */
export type ProfileAction = {
  label: string;
  icon?: IconName;
  variant?: ButtonVariant;
  onPress: () => void;
  loading?: boolean;
  accessibilityLabel?: string;
  accessibilityHint?: string;
};

export type ProfileHeaderProps = {
  handle: string;
  /**
   * Le tampon d'invité, collé au pseudo (chantier 35, D22) : ici, un bouton
   * pour le lecteur d'écran, « Invité de Bento Pop » (D23).
   */
  guest?: GuestMark | null;
  name?: string | null;
  /** « publié le 28 sept. 2026 ». */
  meta?: string | null;
  /**
   * Ce que lit le lecteur d'écran de la ligne, la date en toutes lettres, « sept. »
   * pouvant s'entendre « sept » : « Léa, bento publié le 28 septembre 2026 ».
   */
  metaAccessibilityLabel?: string;
  mood: Mood;
  color: PantryColor;
  socials?: readonly ProfileSocial[];
  stats?: readonly ProfileHeaderStat[];
  /** Deux boutons `md`, côte à côte, ou l'un sous l'autre quand un libellé ne tient plus. */
  actions?: readonly ProfileAction[];
  /**
   * `row`, dans la seconde colonne d'un ordinateur (chantier 51, planche 4) :
   * l'avatar à gauche du pseudo et de la date, `trailing` au bout de la ligne.
   */
  layout?: 'centered' | 'row';
  /** Les boutons que la barre du haut porte ailleurs : « … », « Modifier le profil ». */
  trailing?: ReactNode;
};

/**
 * L'en-tête d'un profil (chantier 33, famille sociale), comme `.mbp-profile` : en
 * colonne centrée d'écart 10, l'avatar de 96, le pseudo en Fredoka 600 22/28,
 * « Léa · publié le 28 sept. 2026 » en 400 14/20 et les réseaux en boutons de 36,
 * les nombres (600 18/24 sur 400 13/18, séparés d'un filet, un lien souligné),
 * puis les deux boutons.
 */
export function ProfileHeader({
  handle,
  guest,
  name,
  meta,
  metaAccessibilityLabel,
  mood,
  color,
  socials = [],
  stats = [],
  actions = [],
  layout = 'centered',
  trailing,
}: ProfileHeaderProps) {
  const fontScale = useFontScale();
  const line = metaLine(name, meta);
  // Au-delà de 200 % sur un SE, « Partager » se coupait en « Partag / er » : les
  // boutons passent l'un sous l'autre dès qu'un libellé ne tient plus dans sa moitié.
  const [row, setRow] = useState(0);
  const labels = useWidest(
    actions.map((action) => action.label),
    'label-m',
  );
  const need =
    labels.widest +
    BUTTON_MD_FRAME +
    (actions.some((a) => a.icon || a.loading) ? BUTTON_ICON_ROOM : 0);
  const stacked = buttonsStack(
    row,
    actions.map(() => need),
  );
  const inRow = layout === 'row';
  const align = inRow ? 'flex-start' : 'center';
  const textAlign = inRow ? 'left' : 'center';
  const title = inRow ? 'title-1' : 'title-2';
  const avatar = <Avatar mood={mood} color={color} size="xl" />;
  const who = (
    <>
      <View
        style={{
          marginTop: inRow ? 0 : 4,
          flexDirection: 'row',
          alignItems: 'center',
          justifyContent: align,
          gap: STAMP_GAP,
          maxWidth: '100%',
        }}
      >
        <Text variant={title} accessibilityRole="header" style={{ textAlign, flexShrink: 1 }}>
          {handle}
        </Text>
        {guest ? <GuestStamp variant={title} onPress={guest.onPress} accessibleButton /> : null}
      </View>
      {line || socials.length ? (
        <View
          style={{
            marginTop: -6,
            flexDirection: 'row',
            flexWrap: 'wrap',
            alignItems: 'center',
            justifyContent: align,
            columnGap: 6,
            rowGap: 2,
          }}
        >
          {line ? (
            <Text
              variant="subhead"
              color="text-secondary"
              accessibilityLabel={metaAccessibilityLabel}
              style={[
                resizedTextStyle('subhead', fontScale, 14, 20),
                // Aussi haute que le bouton d'un réseau, sans rien déplacer : iOS
                // range les éléments par position, et la ligne se lit avant lui.
                { textAlign, paddingVertical: 8, marginVertical: -8 },
              ]}
            >
              {line}
            </Text>
          ) : null}
          {socials.length ? (
            <View style={{ flexDirection: 'row', marginVertical: -10, marginLeft: 2 }}>
              {socials.map((social) => (
                <IconButton
                  key={social.network}
                  icon={social.network === 'tiktok' ? 'tiktok-logo' : 'instagram-logo'}
                  label={social.accessibilityLabel}
                  size="sm"
                  onPress={social.onPress}
                />
              ))}
            </View>
          ) : null}
        </View>
      ) : null}
    </>
  );
  return (
    <View style={{ alignItems: 'center', gap: 10 }}>
      {inRow ? (
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 18, width: '100%' }}>
          {avatar}
          <View style={{ flex: 1, minWidth: 0, gap: 10 }}>{who}</View>
          {trailing}
        </View>
      ) : (
        <>
          {avatar}
          {who}
        </>
      )}
      {stats.length ? (
        <View
          style={{ marginTop: 4, width: '100%', flexDirection: 'row', justifyContent: 'center' }}
        >
          {stats.map((stat, index) => (
            <Stat key={`${stat.label}-${index}`} stat={stat} first={index === 0} />
          ))}
        </View>
      ) : null}
      {actions.length ? (
        <View
          onLayout={(event) => setRow(event.nativeEvent.layout.width)}
          style={{ marginTop: 6, width: '100%', flexDirection: stacked ? 'column' : 'row', gap: 8 }}
        >
          {labels.probe}
          {actions.map((action) => (
            <View key={action.label} style={stacked ? undefined : { flex: 1, minWidth: 0 }}>
              <Button
                label={action.label}
                icon={action.icon}
                variant={action.variant ?? 'secondary'}
                size="md"
                block
                loading={action.loading}
                accessibilityLabel={action.accessibilityLabel}
                accessibilityHint={action.accessibilityHint}
                onPress={action.onPress}
              />
            </View>
          ))}
        </View>
      ) : null}
    </View>
  );
}

function Stat({ stat, first }: { stat: ProfileHeaderStat; first: boolean }) {
  const { colors } = useTheme();
  const link = Boolean(stat.onPress);
  const content = (
    <>
      <Text variant="title-3" style={{ fontVariant: ['tabular-nums'] }}>
        {stat.value}
      </Text>
      <Text
        variant="footnote"
        color="text-secondary"
        // Sur deux lignes plutôt que coupé, aux grandes tailles : « mêmes / goûts ».
        style={[
          { textAlign: 'center' },
          link
            ? { textDecorationLine: 'underline', textDecorationColor: colors['border-strong'] }
            : null,
        ]}
      >
        {stat.label}
      </Text>
    </>
  );
  const frame = {
    flex: 1,
    maxWidth: 120,
    minWidth: 0,
    alignItems: 'center' as const,
    paddingVertical: 6,
    paddingHorizontal: 4,
    borderLeftWidth: first ? 0 : 1,
    borderLeftColor: colors['border-subtle'],
  };
  if (stat.onPress) {
    return (
      <Pressable
        accessibilityRole="link"
        accessibilityLabel={stat.accessibilityLabel}
        onPress={stat.onPress}
        style={frame}
      >
        {content}
      </Pressable>
    );
  }
  return (
    <View accessible accessibilityLabel={stat.accessibilityLabel} style={frame}>
      {content}
    </View>
  );
}
