import { CATEGORY_META } from '@bento-pop/supabase-mobile/bento';
import { Pressable, View } from 'react-native';
import type { CategoryKey } from '@/supabase/types';
import { Button, type ButtonVariant } from '../actions/Button';
import { Tag } from '../bento/Tag';
import { Avatar, type PantryColor } from '../brand/Avatar';
import type { Mood } from '../brand/popy-images';
import { Icon } from '../Icon';
import { GuestStamp, type GuestMark } from '../brand/GuestStamp';
import { STAMP_GAP } from '../brand/guest-stamp-rules';
import { Text, useFontScale } from '../Text';
import { resizedTextStyle } from '../type';
import { accountRowLabel } from './social-rules';

export type AccountRowAction = {
  label: string;
  /** « Accepter @tomkun » : le libellé seul ne dit pas de qui il s'agit. */
  accessibilityLabel?: string;
  /** `secondary` par défaut ; « Accepter » en `primary`. */
  variant?: ButtonVariant;
  onPress: () => void;
  loading?: boolean;
  disabled?: boolean;
  /**
   * Le bouton ne fait que ce que fait la ligne, déjà lue en entier : caché aux
   * lecteurs d'écran, pour ne pas la dire deux fois (« Voir » de Trouver).
   */
  hidden?: boolean;
};

export type AccountRowProps = {
  handle: string;
  name?: string | null;
  /** Une par défaut ; deux quand la fin de la ligne ne doit pas se couper. */
  nameLines?: number;
  /** L'item en commun, « Hans Zimmer ». */
  detail?: string | null;
  detailCategory?: CategoryKey | null;
  mood: Mood;
  color: PantryColor;
  /** Ouvrir le compte : toute la ligne, ou la ligne sans ses boutons. */
  onPress?: () => void;
  /** Des boutons sur la ligne, à droite ; sans eux, un chevron. */
  actions?: readonly AccountRowAction[];
  /** `none` : ni bouton ni chevron. */
  trailing?: 'chevron' | 'none';
  /** Ce que lit le lecteur d'écran, quand la ligne ne suffit pas. */
  accessibilityLabel?: string;
  /** Où mène la ligne, pour le lecteur d'écran : « Ouvre son profil ». */
  accessibilityHint?: string;
  /** Le tampon d'invité, collé au pseudo (chantier 35, D22). */
  guest?: GuestMark | null;
};

/**
 * Un compte dans une liste (chantier 33, famille sociale), comme `.mbp-account` :
 * l'avatar de 48 (D20), le pseudo en 600 16/22, le nom ou l'item en commun en
 * 400 14/19 avec sa puce ; les boutons sur la ligne, ou un chevron. La ligne se
 * lit d'une traite, ses boutons ensuite, chacun avec le pseudo.
 */
export function AccountRow({
  handle,
  name,
  nameLines = 1,
  detail,
  detailCategory = null,
  mood,
  color,
  onPress,
  actions = [],
  trailing = 'chevron',
  accessibilityLabel,
  accessibilityHint,
  guest,
}: AccountRowProps) {
  const fontScale = useFontScale();
  const small = resizedTextStyle('subhead', fontScale, 14, 19);
  const label =
    accessibilityLabel ??
    accountRowLabel({
      handle,
      name,
      detail,
      detailLabel: detailCategory ? CATEGORY_META[detailCategory].label : null,
      guest: Boolean(guest),
    });
  const chevron = actions.length === 0 && trailing === 'chevron';
  const main = (
    <>
      <Avatar mood={mood} color={color} size={48} />
      <View style={{ flex: 1, minWidth: 0 }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: STAMP_GAP }}>
          <Text variant="body-strong" numberOfLines={1} style={{ flexShrink: 1 }}>
            {handle}
          </Text>
          {guest ? <GuestStamp variant="body-strong" onPress={guest.onPress} /> : null}
        </View>
        {name?.trim() ? (
          <Text variant="subhead" color="text-secondary" numberOfLines={nameLines} style={small}>
            {name}
          </Text>
        ) : null}
        {detail?.trim() ? (
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 2 }}>
            {detailCategory ? <Tag category={detailCategory} variant="plain" /> : null}
            <Text variant="subhead" style={[small, { flexShrink: 1 }]}>
              {detail}
            </Text>
          </View>
        ) : null}
      </View>
      {chevron ? (
        <View style={{ marginRight: -4 }}>
          <Icon name="caret-right" size={20} color="text-tertiary" />
        </View>
      ) : null}
    </>
  );
  // Le pseudo garde au moins 60 de large à côté de son avatar : au-delà de 200 %
  // sur un SE, « Accepter » et « Refuser » l'écrasaient ; ils passent dessous.
  const mainStyle = {
    flex: 1,
    minWidth: 120,
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    gap: 12,
    paddingVertical: 10,
    minHeight: 64,
  };
  return (
    <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', columnGap: 12 }}>
      {onPress ? (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={label}
          accessibilityHint={accessibilityHint}
          onPress={onPress}
          style={mainStyle}
        >
          {main}
        </Pressable>
      ) : (
        <View accessible accessibilityLabel={label} style={mainStyle}>
          {main}
        </View>
      )}
      {actions.length ? (
        <View style={{ marginLeft: 'auto', flexDirection: 'row', alignItems: 'center', gap: 8 }}>
          {actions.map((action) => (
            <View
              key={action.label}
              accessibilityElementsHidden={action.hidden}
              importantForAccessibility={action.hidden ? 'no-hide-descendants' : 'auto'}
            >
              <Button
                label={action.label}
                accessibilityLabel={action.accessibilityLabel}
                variant={action.variant ?? 'secondary'}
                size="sm"
                loading={action.loading}
                disabled={action.disabled}
                onPress={action.onPress}
              />
            </View>
          ))}
        </View>
      ) : null}
    </View>
  );
}
