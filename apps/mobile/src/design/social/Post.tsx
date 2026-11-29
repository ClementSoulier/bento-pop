import { Pressable, View, type StyleProp, type ViewStyle } from 'react-native';
import type { ActionPill } from '@/lib/social';
import { Bento, type BentoSlot } from '../bento/Bento';
import { Avatar, type PantryColor } from '../brand/Avatar';
import type { Mood } from '../brand/popy-images';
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
};

/**
 * L'auteur d'un bento (chantier 33, famille sociale) : l'avatar de 44, le pseudo
 * en 600 16/20, « Léa · il y a 4 semaines » en 400 13/18, hauteur minimale 44,
 * comme `.mbp-post__head`. Sans libellé à lui : le post le dit en entier.
 */
export function PostHeader({ handle, name, time, mood, color }: PostAuthor) {
  const fontScale = useFontScale();
  const meta = metaLine(name, time);
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, minHeight: 44 }}>
      <Avatar mood={mood} color={color} size="md" />
      <View style={{ flex: 1, minWidth: 0 }}>
        <Text
          variant="body-strong"
          numberOfLines={1}
          style={resizedTextStyle('body-strong', fontScale, 16, 20)}
        >
          {handle}
        </Text>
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
 * Un bento dans La table ou sur un profil (chantier 33, famille sociale) :
 * l'auteur, le plateau en `feed`, la barre d'actions, en colonne d'écart 10, comme
 * `.mbp-post`. L'auteur et le plateau sont un seul élément pour le lecteur
 * d'écran, le cœur et la bulle à côté, atteignables un à un, comme aujourd'hui.
 */
export function Post({
  slots,
  width,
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
      <Bento slots={slots} density="feed" mode="view" width={width} />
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
