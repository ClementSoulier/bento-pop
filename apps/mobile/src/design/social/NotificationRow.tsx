import type { CapsuleOrigin } from '@bento-pop/supabase-mobile/types';
import { Pressable, View, type ViewStyle } from 'react-native';
import type { PantryColor } from '../brand/Avatar';
import type { Mood } from '../brand/popy-images';
import { Text, useFontScale } from '../Text';
import { GuestStamp } from '../brand/GuestStamp';
import { useTheme } from '../theme';
import { reachesWrapScale } from '../type';
import { Medallion } from './Medallion';
import {
  notificationRowLabel,
  notificationTimeText,
  type MedallionKind,
  type NotificationRowPart,
} from './social-rules';

export type NotificationRowProps = {
  /** La sorte de son médaillon ; `follow` par défaut, l'avatar d'un compte. */
  kind?: MedallionKind;
  mood?: Mood;
  color?: PantryColor;
  /** La provenance de la capsule d'une ligne `capsule` (chantier 44, k11). */
  capsule?: CapsuleOrigin;
  /** La phrase, en morceaux : les pseudos et le nom d'un succès en gras. */
  parts: readonly NotificationRowPart[];
  /** « il y a 44 min », à la suite de la phrase. */
  time?: string | null;
  /** Une nouvelle, sur le jaune doux, sous « Nouveau » (D4 du 34). */
  fresh?: boolean;
  /** Ouvrir ce dont elle parle : toute la ligne. */
  onPress?: () => void;
  /** Ce que lit le lecteur d'écran, quand la phrase et l'heure ne suffisent pas. */
  accessibilityLabel?: string;
  /** Où mène la ligne : « Ouvre les commentaires ». */
  accessibilityHint?: string;
};

/**
 * Une ligne de « Quoi de neuf ? » (chantier 34, famille sociale), comme
 * `.mbp-notif` : le médaillon de 44, puis la phrase en 400 15/20, ses morceaux
 * forts en 600, et l'heure à la suite, « · il y a 44 min », en `text-tertiary`,
 * collée au dernier mot comme dans le dossier, sauf dès 130 %.
 * 12 de marge haute et basse, 16 sur les côtés ; ni carte ni filet.
 *
 * Un seul élément pour le lecteur d'écran, qui la lit d'une traite, comme au
 * chantier 24 (D20) ; un bouton quand elle mène quelque part.
 */
export function NotificationRow({
  kind = 'follow',
  mood,
  color,
  capsule,
  parts,
  time,
  fresh,
  onPress,
  accessibilityLabel,
  accessibilityHint,
}: NotificationRowProps) {
  const { colors, size } = useTheme();
  const fontScale = useFontScale();
  const label = accessibilityLabel ?? notificationRowLabel(parts, time);
  const when = time?.trim();
  const row: ViewStyle = {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 12,
    paddingVertical: 12,
    paddingHorizontal: size['screen-margin'],
    backgroundColor: fresh ? colors['accent-soft'] : undefined,
  };
  const content = (
    <>
      <Medallion
        kind={kind}
        mood={mood}
        color={color}
        capsule={capsule}
        surface={fresh ? 'accent-soft' : 'bg-app'}
      />
      <Text
        variant="subhead"
        color={fresh ? 'on-accent-soft' : 'text-primary'}
        style={{ flex: 1, minWidth: 0, paddingTop: 2 }}
      >
        {parts.map((part, index) =>
          part.strong ? (
            <Text
              key={index}
              variant="subhead-strong"
              color={fresh ? 'on-accent-soft' : 'text-primary'}
            >
              {part.text}
              {/* Le tampon dans la phrase : décoratif, la ligne entière s'ouvre au
                  toucher, et son libellé le dit déjà. */}
              {part.guest ? (
                <>
                  {' '}
                  <GuestStamp variant="subhead-strong" />
                </>
              ) : null}
            </Text>
          ) : (
            part.text
          ),
        )}
        {when ? (
          <Text variant="subhead" color="text-tertiary">
            {notificationTimeText(when, !reachesWrapScale(fontScale))}
          </Text>
        ) : null}
      </Text>
    </>
  );
  return onPress ? (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityHint={accessibilityHint}
      onPress={onPress}
      style={row}
    >
      {content}
    </Pressable>
  ) : (
    <View accessible accessibilityLabel={label} style={row}>
      {content}
    </View>
  );
}
