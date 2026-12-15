import { Pressable, View, type StyleProp, type ViewStyle } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';
import type { ActionPill } from '@/lib/social';
import { Icon } from '../Icon';
import type { IconName } from '../icons';
import { Text } from '../Text';
import { timingConfig, useMotion } from '../useMotion';
import { actionTexts } from './social-rules';

export type ActionBarProps = {
  /** Le cœur, d'après `actionBarModel` ; `null` quand le propriétaire cache ses j'aime. */
  heart: ActionPill | null;
  /** La bulle ; `null` quand le propriétaire ferme ses commentaires. */
  bubble: ActionPill | null;
  onLike?: () => void;
  onComment?: () => void;
  style?: StyleProp<ViewStyle>;
};

/**
 * J'aime et commenter, sous un bento (chantier 33, famille sociale) : le cœur et
 * la bulle en 26, leur nombre en 600 15/20, hauteur 44, décalée de 10 à gauche
 * pour que l'icône s'aligne sur le plateau, comme `.mbp-actionbar`. Aimé, le cœur
 * passe plein en `like`. Les libellés lus sont ceux du modèle d'aujourd'hui. Celui
 * de son propre bento ouvre la liste de ceux qui l'ont aimé (chantier 54).
 */
export function ActionBar({ heart, bubble, onLike, onComment, style }: ActionBarProps) {
  const texts = actionTexts(heart, bubble);
  return (
    <View
      style={[
        { flexDirection: 'row', alignItems: 'center', gap: 4, marginLeft: -10, minHeight: 44 },
        style,
      ]}
    >
      {heart ? (
        <Action
          icon="heart"
          pill={heart}
          text={texts.heart ?? ''}
          selectable={heart.accessibilityHint === undefined}
          onPress={onLike}
        />
      ) : null}
      {bubble ? (
        <Action icon="chat-circle" pill={bubble} text={texts.bubble ?? ''} onPress={onComment} />
      ) : null}
    </View>
  );
}

function Action({
  icon,
  pill,
  text,
  selectable,
  onPress,
}: {
  icon: IconName;
  pill: ActionPill;
  text: string;
  /** Le cœur se dit sélectionné quand on l'aime ; celui de son propre bento, jamais. */
  selectable?: boolean;
  onPress?: () => void;
}) {
  const motion = useMotion();
  const press = useSharedValue(1);
  const iconScale = useAnimatedStyle(() => ({ transform: [{ scale: press.value }] }));
  const squeeze = (to: number) => {
    press.value = withTiming(to, timingConfig(motion.move('base', 'pop')));
  };
  const content = (
    <>
      <Animated.View style={iconScale}>
        <Icon
          name={icon}
          size={26}
          weight={pill.active ? 'fill' : 'bold'}
          color={pill.active ? 'like' : 'text-primary'}
        />
      </Animated.View>
      {text ? (
        <Text variant="subhead-strong" style={{ fontVariant: ['tabular-nums'] }}>
          {text}
        </Text>
      ) : null}
    </>
  );
  const frame: ViewStyle = {
    height: 44,
    paddingHorizontal: 10,
    gap: 6,
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: 999,
  };
  if (!pill.pressable || !onPress) {
    return (
      <View accessible accessibilityLabel={pill.accessibilityLabel} style={frame}>
        {content}
      </View>
    );
  }
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={pill.accessibilityLabel}
      accessibilityHint={pill.accessibilityHint}
      accessibilityState={selectable ? { selected: pill.active } : undefined}
      onPress={onPress}
      onPressIn={() => squeeze(0.86)}
      onPressOut={() => squeeze(1)}
      style={frame}
    >
      {content}
    </Pressable>
  );
}
