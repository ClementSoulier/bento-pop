import { Image } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import { useState } from 'react';
import { PixelRatio, Platform, Pressable, StyleSheet, View } from 'react-native';
import Animated, { useAnimatedStyle } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import type { QuizTint } from '@/lib/quiz';
import { displayAccentRoom } from '@/lib/display-title';
import type { CategoryKey } from '@/supabase/types';
import { Button } from '../actions/Button';
import { usePress } from '../actions/usePress';
import { BentoTile } from '../bento/BentoTile';
import { tileTitleSize } from '../bento/bento-rules';
import { Tag } from '../bento/Tag';
import { Popy } from '../brand/Popy';
import { Icon } from '../Icon';
import type { IconName } from '../icons';
import { useNavShape } from '../structure/column';
import { Text, useFontScale } from '../Text';
import { useTheme } from '../theme';
import { reachesWrapScale, resizedTextStyle } from '../type';
import { BACK_ROW, OVERSCROLL } from './QuizBanner';
import { QuizGround } from './QuizGround';
import { quizLook, quizShare } from './quiz-look';

/**
 * Le quiz d'une œuvre et celui d'un bento (chantier 60, §4) : leurs cartes, la ligne
 * qui y invite, et le haut de la page d'une œuvre.
 */

export type QuizWorkCardItem = {
  id: string;
  name: string;
  image: string | null;
  /** La couleur de sa puce ; `null`, le jaune. */
  category: CategoryKey | null;
  /** « Série », « Manga ». */
  kind: string;
  /** « 1 étape finie sur 3 ». */
  progress: string;
  done: number;
  steps: number;
};

const GAP = 10;
/** Une carte de la rangée, à la taille de texte par défaut. */
export const WORK_CARD = { width: 148, height: 160 };
const GRID_HEIGHT = 164;

/**
 * Une œuvre : une case de bento, son image, son nom, où l'on en est, et sa barre. On y
 * retrouve ce qu'on a mis dans son bento.
 */
export function QuizWorkCard({
  work,
  width,
  height = WORK_CARD.height,
  onPress,
}: {
  work: QuizWorkCardItem;
  width: number;
  height?: number;
  onPress: () => void;
}) {
  return (
    <View style={{ width, minHeight: height }}>
      <BentoTile
        mode="view"
        size="l"
        category={work.category}
        label={work.kind}
        stamp={work.kind}
        item={{ title: work.name, subtitle: work.progress, imageUrl: work.image ?? undefined }}
        gauge={quizShare(work.done, work.steps)}
        width={width}
        minHeight={height}
        hint="Ouvre son quiz"
        onPress={onPress}
      />
    </View>
  );
}

/** Toutes les œuvres, deux par rangée, et une seule dès 130 %, comme les thèmes. */
export function QuizWorkGrid({
  works,
  width,
  onOpen,
}: {
  works: readonly QuizWorkCardItem[];
  /** La largeur disponible, en points. */
  width: number;
  onOpen: (id: string) => void;
}) {
  const alone = reachesWrapScale(useFontScale());
  const cell = alone ? width : Math.floor((width - GAP) / 2);
  return (
    <View
      accessibilityRole="list"
      style={{ flexDirection: 'row', flexWrap: 'wrap', gap: GAP, alignItems: 'stretch' }}
    >
      {works.map((work) => (
        <QuizWorkCard
          key={work.id}
          work={work}
          width={cell}
          height={GRID_HEIGHT}
          onPress={() => onOpen(work.id)}
        />
      ))}
    </View>
  );
}

/** « Le quiz de ton bento », en tête de la rangée : Popy, et le jaune de la maison. */
export function QuizMixCard({
  progress,
  gauge,
  width,
  onPress,
}: {
  /** « 8 questions, 5 œuvres », puis « Question 4 sur 8 ». */
  progress: string;
  /** Où l'on en est, en pour cent ; rien avant de commencer. */
  gauge?: number;
  width: number;
  onPress: () => void;
}) {
  const { palette, radius, scheme } = useTheme();
  const look = quizLook('yolk', scheme);
  const fontScale = useFontScale();
  const { pressed, onPressIn, onPressOut } = usePress();
  const scale = useAnimatedStyle(() => ({ transform: [{ scale: 1 - 0.02 * pressed.value }] }));
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`Le quiz de ton bento, ${progress}`}
      accessibilityHint="Lance la partie"
      onPress={onPress}
      onPressIn={onPressIn}
      onPressOut={onPressOut}
      style={{ width, minHeight: WORK_CARD.height }}
    >
      <Animated.View
        style={[
          {
            flexGrow: 1,
            padding: 12,
            borderRadius: radius.lg,
            backgroundColor: palette[look.ground],
          },
          scale,
        ]}
      >
        <QuizGround look={look} radius={radius.lg} />
        <Popy mood="content" size={56} tilt={-6} />
        <View style={{ flex: 1, justifyContent: 'flex-end', paddingTop: 8, gap: 4 }}>
          <Text variant="tile-l" style={{ color: palette[look.ink] }}>
            Le quiz de ton bento
          </Text>
          <Text
            variant="footnote"
            weight={500}
            style={[
              resizedTextStyle('footnote', fontScale, 13, 16),
              { color: palette[look.soft], fontVariant: ['tabular-nums'] },
            ]}
          >
            {progress}
          </Text>
          {gauge === undefined ? null : (
            <View
              style={{
                height: 6,
                marginTop: 4,
                borderRadius: 3,
                overflow: 'hidden',
                backgroundColor: look.track,
              }}
            >
              <View
                style={{
                  width: `${gauge}%`,
                  height: '100%',
                  borderRadius: 3,
                  backgroundColor: palette[look.fill],
                }}
              />
            </View>
          )}
        </View>
      </Animated.View>
    </Pressable>
  );
}

export type QuizInviteProps = {
  /** L'icône du rayon ; sans elle, Popy : le mélange d'un bento. */
  icon?: IconName;
  tint: QuizTint | null;
  title: string;
  message: string;
  action: { label: string; accessibilityLabel: string; onPress: () => void };
};

/**
 * Une ligne qui invite à jouer : « Le quiz Breaking Bad » sur la fiche d'une case,
 * « Le quiz de son bento » sous la boîte d'un autre. Le bouton passe dessous en texte
 * agrandi : à côté, il ne laissait au nom que la largeur d'un mot.
 */
export function QuizInvite({ icon, tint, title, message, action }: QuizInviteProps) {
  const { colors, palette, scheme } = useTheme();
  const below = reachesWrapScale(useFontScale());
  const button = (
    <Button
      size="md"
      label={action.label}
      accessibilityLabel={action.accessibilityLabel}
      onPress={action.onPress}
    />
  );
  return (
    <View
      style={{
        flexDirection: 'row',
        alignItems: 'center',
        gap: 12,
        paddingVertical: 12,
        paddingLeft: 12,
        paddingRight: 14,
        borderRadius: 20,
        backgroundColor: colors['bg-sunken'],
      }}
    >
      <View
        style={{
          width: 46,
          height: 46,
          borderRadius: 14,
          alignItems: 'center',
          justifyContent: 'center',
          backgroundColor: palette[quizLook(tint, scheme).tile],
        }}
      >
        {icon ? (
          <Icon name={icon} size={24} tint={palette['nori-900']} />
        ) : (
          <Popy mood="content" size={36} />
        )}
      </View>
      <View style={{ flex: 1, gap: below ? 10 : 0 }}>
        <View accessible accessibilityLabel={`${title}. ${message}`} style={{ gap: 1 }}>
          <Text variant="label-l">{title}</Text>
          <Text variant="subhead" color="text-secondary" style={{ fontVariant: ['tabular-nums'] }}>
            {message}
          </Text>
        </View>
        {below ? <View style={{ alignItems: 'flex-start' }}>{button}</View> : null}
      </View>
      {below ? null : button}
    </View>
  );
}

/** L'image visible entre le retour et la puce : au-delà, la puce passe sous la barre. */
export const WORK_HERO_AIR = 64;
const HERO_SIDE = 20;

/**
 * Le haut de la page d'une œuvre : son image d'un bord à l'autre, jusque sous l'heure,
 * sa puce, son nom, où l'on en est. Sans image, le fond noir à pois d'un angle. Le
 * voile est assez sombre en haut pour le retour et l'heure, en blanc sur toute image.
 */
export function QuizWorkHero({
  image,
  category,
  kind,
  title,
  progress,
  width,
  onNameBottom,
}: {
  image: string | null;
  category: CategoryKey | null;
  kind: string;
  title: string;
  progress: string;
  width: number;
  /** Où finit le nom : la page l'écrit dans sa barre une fois passé dessous. */
  onNameBottom: (y: number) => void;
}) {
  const { colors, palette, scheme } = useTheme();
  const insets = useSafeAreaInsets();
  const fontScale = useFontScale();
  const wide = useNavShape() !== 'bar';
  const [failed, setFailed] = useState<string | null>(null);
  const shown = image && image !== failed ? image : null;
  const look = quizLook(null, scheme);
  const pixelRatio = Platform.OS === 'android' ? PixelRatio.get() : undefined;
  const base = resizedTextStyle('tile-xl', fontScale, 42, 41);
  const fontSize = tileTitleSize({
    title,
    textWidth: width - 2 * HERO_SIDE,
    fontSize: base.fontSize,
    letterSpacing: 0.42,
    pixelRatio,
  });
  const accentRoom = displayAccentRoom(title, fontSize, pixelRatio);
  return (
    <View
      style={[
        { backgroundColor: palette[look.ground] },
        // Sur ordinateur, la page flotte : ses coins, comme ceux du bandeau d'un thème.
        wide ? { borderTopLeftRadius: 24, borderTopRightRadius: 24, overflow: 'hidden' } : null,
      ]}
    >
      <View
        pointerEvents="none"
        style={{
          position: 'absolute',
          left: 0,
          right: 0,
          top: -OVERSCROLL,
          height: OVERSCROLL,
          backgroundColor: palette[look.ground],
        }}
      />
      {shown ? (
        <>
          <Image
            source={{ uri: shown }}
            style={StyleSheet.absoluteFill}
            contentFit="cover"
            cachePolicy="memory-disk"
            transition={160}
            onError={() => setFailed(shown)}
          />
          <LinearGradient
            colors={[
              'rgba(14,14,14,0.62)',
              'rgba(14,14,14,0.12)',
              'rgba(14,14,14,0.12)',
              'rgba(14,14,14,0.88)',
            ]}
            locations={[0, 0.38, 0.46, 1]}
            style={StyleSheet.absoluteFill}
            pointerEvents="none"
          />
        </>
      ) : (
        <QuizGround look={look} step={16} />
      )}
      <View
        style={{
          paddingTop: insets.top + BACK_ROW + WORK_HERO_AIR,
          paddingHorizontal: HERO_SIDE,
          paddingBottom: 20,
        }}
      >
        <Tag category={category} label={kind} />
        <Text
          variant="tile-xl"
          accessibilityRole="header"
          textBreakStrategy="simple"
          onLayout={({ nativeEvent: { layout } }) => onNameBottom(layout.y + layout.height)}
          style={{
            fontSize,
            lineHeight: (base.lineHeight * fontSize) / base.fontSize,
            letterSpacing: 0.42,
            paddingTop: accentRoom,
            marginTop: 10 - accentRoom,
            color: colors['text-on-media'],
          }}
        >
          {title}
        </Text>
        <Text
          variant="body"
          style={{
            marginTop: 6,
            color: palette[look.soft],
            fontVariant: ['tabular-nums'],
          }}
        >
          {progress}
        </Text>
      </View>
    </View>
  );
}
