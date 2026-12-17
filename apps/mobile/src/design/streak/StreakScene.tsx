import type { ReactNode, Ref } from 'react';
import { View, useWindowDimensions } from 'react-native';
import { streakTitle, type StreakBox as Box } from '@/lib/streak';
import { SceneActions, type SceneAction } from '../quiz/QuizEnd';
import { ScrollView } from '../structure/scroll';
import { Text, useFontScale } from '../Text';
import { resizedTextStyle } from '../type';
import { StreakBox } from './StreakBox';

/** Sous cette hauteur, un iPhone SE : tout se resserre pour garder les boutons en vue. */
const SHORT_SCREEN = 700;

/** La hauteur que prend une ligne de Gasoek One, en parts de sa taille (1160 + 288 sur 1000). */
const GASOEK_LINE = 1.45;

const J_TAIL = 8;

/**
 * Le nombre de jours, dans la police d'affiche. `big`, l'écran après un quiz, les jours
 * dessous ; sinon l'en-tête de « Ma série », les jours à côté.
 */
export function StreakNumber({ days, big }: { days: number; big?: boolean }) {
  const fontScale = useFontScale();
  const short = useWindowDimensions().height < SHORT_SCREEN;
  // Trois chiffres doivent tenir dans la largeur, au texte le plus grand aussi.
  const size = big && !short && days < 100 ? 124 : 84;
  const number = resizedTextStyle('display-xl', fontScale, size, Math.round(size * 0.92));
  // iOS ne recentre pas une ligne plus basse que celle de sa police : le chiffre montait de
  // 33 points. Il garde donc sa ligne entière, et les marges en retirent le trop.
  const line = Math.ceil(number.fontSize * GASOEK_LINE);
  const trim = (number.lineHeight - line) / 2;
  return (
    <View
      style={
        big
          ? { alignItems: 'center' }
          : { flexDirection: 'row', alignItems: 'baseline', gap: 10, flexShrink: 1 }
      }
    >
      <Text
        variant="display-xl"
        style={[number, { lineHeight: line, marginVertical: trim, letterSpacing: 0 }]}
      >
        {String(days)}
      </Text>
      {/* La queue du « j » sort de sa case à gauche : sans cette place, les téléphones la coupent. */}
      <Text
        variant="title-1"
        style={[
          resizedTextStyle('title-1', fontScale, 26, 32),
          { paddingLeft: J_TAIL, marginLeft: -J_TAIL },
        ]}
      >
        {days > 1 ? 'jours' : 'jour'}
      </Text>
    </View>
  );
}

/**
 * L'écran « Ta série », après un quiz (chantier 59, §4.2) : le nombre, la boîte où tombe
 * la bouchée du jour, ce qu'elle rapporte, et ce qui vient ensuite.
 */
export function StreakScene({
  days,
  box,
  capsules,
  lead,
  text,
  children,
  action,
  secondary,
  titleRef,
}: {
  days: number;
  box: Box;
  capsules: boolean;
  /** « Boîte pleine ! », en gras, et la suite. */
  lead: string | null;
  text: string | null;
  /** Les récompenses du jour. */
  children?: ReactNode;
  action: SceneAction;
  secondary?: SceneAction;
  titleRef?: Ref<View>;
}) {
  const short = useWindowDimensions().height < SHORT_SCREEN;
  return (
    <>
      <ScrollView
        contentContainerStyle={{
          flexGrow: 1,
          alignItems: 'center',
          paddingTop: short ? 0 : 16,
          paddingBottom: 20,
          paddingHorizontal: 20,
        }}
      >
        <View
          ref={titleRef}
          accessible
          accessibilityRole="header"
          accessibilityLabel={streakTitle(days)}
          style={{ alignItems: 'center', gap: short ? 2 : 8 }}
        >
          <Text variant="label-l" color="text-secondary">
            Ta série
          </Text>
          <StreakNumber days={days} big />
        </View>
        <View
          style={{
            alignSelf: 'stretch',
            marginTop: short ? 12 : 24,
            marginBottom: short ? 18 : 28,
          }}
        >
          <StreakBox box={box} size={short ? 's' : 'l'} capsules={capsules} fresh />
        </View>
        {lead ? (
          <Text variant="body-l" color="text-secondary" style={{ textAlign: 'center' }}>
            <Text variant="body-l" weight={600}>
              {lead}
            </Text>
            {text ? ` ${text}` : ''}
          </Text>
        ) : null}
        {children}
      </ScrollView>
      <SceneActions action={action} secondary={secondary} />
    </>
  );
}
