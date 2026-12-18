import { Pressable, View } from 'react-native';
import type { QuizStep, QuizTint } from '@/lib/quiz';
import { stepLabel, stepLines } from '@/lib/quiz';
import { Button } from '../actions/Button';
import { Icon } from '../Icon';
import { Text, useFontScale } from '../Text';
import { useTheme } from '../theme';
import { reachesWrapScale } from '../type';
import { QuizBite } from './QuizBite';
import { quizLook } from './quiz-look';

const TILE = 64;
const RADIUS = 20;
/** L'anneau jaune de l'étape à jouer. */
const RING = 5;

/**
 * Le chemin d'un niveau (chantier 58, §4) : les étapes finies, une bouchée sur la
 * couleur du thème et leur meilleur score ; celle à jouer, cerclée de jaune ; les
 * fermées, un cadenas ; au bout, la prochaine, un calendrier et son jour (65). Elles
 * s'ouvrent dans l'ordre (D1). Quelques dizaines au plus : pas besoin d'une liste qui
 * recycle ses lignes.
 */
export function QuizPath({
  steps,
  tint,
  onPlay,
  onOpenStep,
}: {
  steps: readonly QuizStep[];
  tint: QuizTint | null;
  onPlay: (step: number) => void;
  /** La hauteur où commence l'étape à jouer, pour la mettre en vue. */
  onOpenStep?: (y: number) => void;
}) {
  return (
    <View accessibilityRole="list">
      {steps.map((step, index) => (
        <Row
          key={step.step}
          step={step}
          last={index === steps.length - 1}
          above={index === 0 ? null : steps[index - 1]!.state === 'done'}
          tint={tint}
          onPlay={() => onPlay(step.step)}
          onTop={step.state === 'open' ? onOpenStep : undefined}
        />
      ))}
    </View>
  );
}

function Row({
  step,
  last,
  above,
  tint,
  onPlay,
  onTop,
}: {
  step: QuizStep;
  last: boolean;
  /** L'étape d'avant est-elle finie ? `null` sur la première. */
  above: boolean | null;
  tint: QuizTint | null;
  onPlay: () => void;
  onTop?: (y: number) => void;
}) {
  // Dès 130 %, le bouton passe sous son étape : à côté, il ne laissait au texte que
  // la largeur d'un mot.
  const below = reachesWrapScale(useFontScale());
  const locked = step.state === 'locked';
  const reached = step.state === 'done';
  const { title, detail } = stepLines(step);
  const action = step.action ? (
    step.state === 'open' ? (
      <Button
        size="md"
        label={step.action}
        accessibilityLabel={`${step.action} l’étape ${step.step}`}
        onPress={onPlay}
      />
    ) : (
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`${step.action} l’étape ${step.step}`}
        onPress={onPlay}
        hitSlop={{ left: 8, right: 8 }}
        style={{ minHeight: 44, justifyContent: 'center' }}
      >
        <Text variant="label-m" color="text-secondary" style={{ textDecorationLine: 'underline' }}>
          {step.action}
        </Text>
      </Pressable>
    )
  ) : null;
  return (
    <View
      onLayout={onTop ? (event) => onTop(event.nativeEvent.layout.y) : undefined}
      style={{ flexDirection: 'row', alignItems: 'center', gap: 14, minHeight: 88 }}
    >
      {/* Le trait entre deux étapes, une moitié chacune : en texte agrandi, elles n'ont
          pas la même hauteur, et d'un seul tenant il manquait la tuile ou la dépassait. */}
      {above === null ? null : <Stem reached={above} half="top" />}
      {last ? null : <Stem reached={reached} half="bottom" />}
      <Tile step={step} tint={tint} />
      <View style={{ flex: 1, paddingVertical: 10, gap: below ? 6 : 0 }}>
        <View accessible accessibilityLabel={stepLabel(step)} style={{ gap: 2 }}>
          <Text variant="label-l" color={locked ? 'text-secondary' : 'text-primary'}>
            {title}
          </Text>
          <Text variant="subhead" color="text-secondary">
            {detail}
          </Text>
        </View>
        {below && action ? <View style={{ alignItems: 'flex-start' }}>{action}</View> : null}
      </View>
      {below ? null : action}
    </View>
  );
}

/** Une moitié du trait, sous la tuile de son étape. */
function Stem({ reached, half }: { reached: boolean; half: 'top' | 'bottom' }) {
  const { colors, palette, scheme } = useTheme();
  return (
    <View
      pointerEvents="none"
      style={{
        position: 'absolute',
        left: (TILE - 4) / 2,
        top: half === 'top' ? 0 : '50%',
        bottom: half === 'top' ? '50%' : 0,
        width: 4,
        backgroundColor: reached
          ? scheme === 'dark'
            ? palette['yolk-300']
            : palette['nori-900']
          : colors['border-default'],
      }}
    />
  );
}

function Tile({ step, tint }: { step: QuizStep; tint: QuizTint | null }) {
  const { colors, palette, border, scheme } = useTheme();
  const frame = {
    width: TILE,
    height: TILE,
    borderRadius: RADIUS,
    alignItems: 'center',
    justifyContent: 'center',
  } as const;
  const hidden = {
    accessibilityElementsHidden: true,
    importantForAccessibility: 'no-hide-descendants',
  } as const;
  if (step.state === 'locked' || step.state === 'soon') {
    const soon = step.state === 'soon';
    return (
      <View
        {...hidden}
        style={[
          frame,
          { backgroundColor: colors['bg-sunken'] },
          soon && { borderWidth: border.control, borderColor: colors['border-strong'] },
        ]}
      >
        <Icon
          name={soon ? 'calendar-blank' : 'lock-simple'}
          size={soon ? 24 : 20}
          color={soon ? 'text-secondary' : 'text-tertiary'}
        />
      </View>
    );
  }
  if (step.state === 'done') {
    return (
      <View
        {...hidden}
        style={[
          frame,
          {
            borderWidth: border.ink,
            borderColor: colors.ink,
            backgroundColor: palette[quizLook(tint, scheme).tile],
          },
        ]}
      >
        <QuizBite step={step.step} />
      </View>
    );
  }
  return (
    <View
      {...hidden}
      style={{
        margin: -RING,
        padding: RING,
        borderRadius: RADIUS + RING,
        backgroundColor: palette['yolk-300'],
      }}
    >
      <View
        style={[
          frame,
          {
            borderWidth: border.ink,
            borderColor: colors.ink,
            backgroundColor: palette['neutral-0'],
          },
        ]}
      >
        <Text variant="title-2" fixed style={{ color: palette['nori-900'] }}>
          {String(step.step)}
        </Text>
      </View>
    </View>
  );
}
