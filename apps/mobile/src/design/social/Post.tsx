import { Pressable, View, type StyleProp, type ViewStyle } from 'react-native';
import type { ActionPill } from '@/lib/social';
import { Bento, type BentoSlot } from '../bento/Bento';
import { Avatar, type PantryColor } from '../brand/Avatar';
import { GuestStamp, type GuestMark } from '../brand/GuestStamp';
import { STAMP_GAP } from '../brand/guest-stamp-rules';
import type { Mood } from '../brand/popy-images';
import { Sticker, type StickerProps } from '../brand/Sticker';
import { Text, useFontScale } from '../Text';
import { resizedTextStyle } from '../type';
import { ActionBar } from './ActionBar';
import { metaLine } from './social-rules';

export type PostAuthor = {
  /** « @lea.cine », ou « Bento Pop - Podcast » pour un épisode, sans arobase. */
  handle: string;
  name?: string | null;
  /** « il y a 4 semaines ». */
  time?: string | null;
  mood: Mood;
  color: PantryColor;
  /** Le tampon d'invité, collé au pseudo (chantier 35, D22). */
  guest?: GuestMark | null;
};

/**
 * L'auteur d'un bento (chantier 33, famille sociale) : l'avatar de 44, le pseudo
 * en 600 16/20, « Léa · il y a 4 semaines » en 400 13/18, hauteur minimale 44,
 * comme `.mbp-post__head`. Sans libellé à lui : le post le dit en entier.
 */
export function PostHeader({ handle, name, time, mood, color, guest }: PostAuthor) {
  const fontScale = useFontScale();
  const meta = metaLine(name, time);
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, minHeight: 44 }}>
      <Avatar mood={mood} color={color} size="md" />
      <View style={{ flex: 1, minWidth: 0 }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: STAMP_GAP }}>
          <Text
            variant="body-strong"
            numberOfLines={1}
            style={[resizedTextStyle('body-strong', fontScale, 16, 20), { flexShrink: 1 }]}
          >
            {handle}
          </Text>
          {guest ? <GuestStamp variant="body-strong" onPress={guest.onPress} /> : null}
        </View>
        {meta ? (
          <Text variant="footnote" color="text-secondary" numberOfLines={1}>
            {meta}
          </Text>
        ) : null}
      </View>
    </View>
  );
}

export type PostProps = PostAuthor & {
  /** De 2 à 6 cases, en densité `feed`. */
  slots: readonly BentoSlot[];
  /** La largeur du plateau, quand l'écran la connaît. */
  width?: number;
  /**
   * L'étiquette au coin du plateau, « Invité », une édition, « Coup de cœur »
   * (D21 du chantier 33) : le lecteur d'écran la lit dans le libellé du post.
   */
  sticker?: { label: string; tone: NonNullable<StickerProps['tone']> } | null;
  /** Ce que lit le lecteur d'écran du post entier, cf. `feedAccessibilityLabel`. */
  accessibilityLabel: string;
  /** Ouvrir le bento. Sans lui, le post se lit sans se toucher. */
  onPress?: () => void;
  heart: ActionPill | null;
  bubble: ActionPill | null;
  onLike?: () => void;
  onComment?: () => void;
  style?: StyleProp<ViewStyle>;
};

/**
 * Ce dont l'étiquette dépasse au-dessus du plateau, quelle que soit la taille du
 * texte : elle grandit vers le bas. Un écran qui pose le plateau sous autre chose
 * que l'auteur d'un post garde cette hauteur libre au-dessus (la page d'un
 * compte, sous ses deux boutons).
 */
export const STICKER_RISE = 14;

/**
 * Le plateau d'un post, en `feed`, et son étiquette au coin (D21 du chantier 33) :
 * celui de La table, et celui de la page d'un compte, sous son en-tête, où
 * toucher une case ouvre sa fiche (chantier 53). Dans La table, le post entier se
 * touche, pas ses cases.
 */
export function PostPlate({
  slots,
  width,
  sticker,
  onSlotPress,
}: Pick<PostProps, 'slots' | 'width' | 'sticker'> & { onSlotPress?: (key: string) => void }) {
  return (
    <View>
      <Bento slots={slots} density="feed" mode="view" width={width} onSlotPress={onSlotPress} />
      {/* Après le plateau : il passe dessus aux deux plateformes, sans `zIndex`.
          Droite et 14 au-dessus : penchée, une longue édition (« La semaine du
          film qui pique ») descendait de son bout gauche sur la question de la
          grande case, posée 20 sous le haut du plateau, à l'iPhone SE ; ainsi
          elle s'arrête à 18, et ne monte pas plus haut que la date. */}
      {sticker ? (
        <View
          pointerEvents="none"
          style={{ position: 'absolute', top: -STICKER_RISE, right: -6, maxWidth: '75%' }}
        >
          <Sticker label={sticker.label} tone={sticker.tone} tilt={0} />
        </View>
      ) : null}
    </View>
  );
}

/**
 * Un bento dans La table ou sur un profil (chantier 33, famille sociale) :
 * l'auteur, le plateau en `feed`, la barre d'actions, en colonne d'écart 10, comme
 * `.mbp-post`. L'auteur et le plateau sont un seul élément pour le lecteur
 * d'écran, le cœur et la bulle à côté, atteignables un à un, comme aujourd'hui.
 */
export function Post({
  slots,
  width,
  sticker,
  accessibilityLabel,
  onPress,
  heart,
  bubble,
  onLike,
  onComment,
  style,
  ...author
}: PostProps) {
  const body = (
    <View
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      style={{ gap: 10 }}
    >
      <PostHeader {...author} />
      <PostPlate slots={slots} width={width} sticker={sticker} />
    </View>
  );
  return (
    <View style={[{ gap: 10 }, style]}>
      {onPress ? (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={accessibilityLabel}
          onPress={onPress}
        >
          {body}
        </Pressable>
      ) : (
        <View accessible accessibilityLabel={accessibilityLabel}>
          {body}
        </View>
      )}
      <ActionBar heart={heart} bubble={bubble} onLike={onLike} onComment={onComment} />
    </View>
  );
}
