import { useState } from 'react';
import { Image, View, useWindowDimensions } from 'react-native';
import { CataloguePage, Specimen } from '@/components/dev/CataloguePage';
import { themeCards } from '@/components/quiz/theme-cards';
import {
  Piments,
  QuizAnswerRow,
  QuizBannerTitle,
  QuizBento,
  QuizBite,
  QuizDayCard,
  QuizGameBar,
  QuizHeatPicker,
  QuizInvite,
  QuizMixCard,
  QuizNextTheme,
  QuizPanel,
  QuizPath,
  QuizScore,
  QuizThemeGrid,
  QuizTile,
  QuizWorkCard,
  QuizWorkGrid,
  QuizWorkHero,
  popyImage,
  type QuizPanelProps,
  type QuizWorkCardItem,
} from '@/design';
import {
  HEAT_LABELS,
  QUIZ_SHELVES,
  levelLabel,
  levelProgress,
  nextThemeMessage,
  quizSteps,
  quizThemeIcon,
  type QuizHeat,
  type QuizLevel,
  type QuizTheme,
} from '@/lib/quiz';

const HEATS = [1, 2, 3] as const;
const DAY = 'Mercredi 16 décembre';
const nothing = () => undefined;

const level = (heat: QuizHeat, steps: number, done: number): QuizLevel => ({
  level: heat,
  steps,
  done,
  best: Array.from({ length: done }, (_, i) => ({ score: 8 - (i % 3), total: 8 })),
  started: [],
  names: [],
  soon: null,
  fresh: false,
});

const LEVELS = [level(1, 10, 7), level(2, 10, 1), level(3, 4, 0)];
/** Des étapes nommées, et la prochaine au bout du chemin (chantier 65). */
const NAMED: QuizLevel = {
  ...level(1, 3, 1),
  names: ['Le riz d’abord', 'La boîte à trois étages', null],
  soon: { step: 4, name: 'Le dernier sushi', day: '2027-01-07' },
};
/** Tout est fini, la suite arrive. */
const WAITING: QuizLevel = {
  ...level(2, 2, 2),
  soon: { step: 3, name: null, day: '2027-02-04' },
};

/** Les sept rayons, dans leurs teintes, puis un angle, en noir. */
const THEMES: QuizTheme[] = [
  ...QUIZ_SHELVES.map(({ key, tint }, i) => ({ key, tint, kind: 'shelf' as const, done: i * 4 })),
  { key: 'emojis', tint: null, kind: 'angle' as const, done: 12 },
].map((t) => ({
  ...t,
  label: `Thème ${t.key.replace('_', ' ')}`,
  steps: 24,
  lastAt: null,
  lastLevel: null,
  levels: LEVELS,
  // Sur une teinte, et sur l'angle noir.
  fresh: t.key === 'cinema' || t.kind === 'angle',
}));

/** Des œuvres inventées : un long nom, un accent en tête, sans image, et sans couleur à elle. */
const WORKS: QuizWorkCardItem[] = [
  { name: 'Popy', kind: 'Série', category: 'series' as const, done: 1, image: true },
  { name: 'Été du bento', kind: 'Film', category: 'film' as const, done: 3, image: true },
  { name: 'Le Seigneur des onigiris', kind: 'Manga', category: 'artist' as const, done: 0 },
  { name: 'Super Baguettes', kind: 'Jeu', category: null, done: 2 },
].map(({ image, ...work }, i) => ({
  ...work,
  id: String(i),
  image: image ? Image.resolveAssetSource(popyImage('content')).uri : null,
  steps: 3,
  progress: work.done === 0 ? '3 étapes' : `${work.done} finies sur 3`,
}));

/** Des questions inventées : celles de la réserve n'entrent pas dans le dépôt (57-D18). */
const QUESTION = {
  prompt: 'Dans un bento, quel plat se mange en premier ?',
  shelf: { label: 'Cinéma', icon: 'film-slate', tint: 'ume' },
} as const;
const CHOICES = ['Le plat à gauche', 'Le riz', 'Le plat à droite', 'Les baguettes'];
const BENTOS = [
  { ...QUESTION, choices: CHOICES },
  { ...QUESTION, choices: CHOICES, picked: 'Le riz', waiting: true },
  { ...QUESTION, choices: CHOICES, picked: 'Le plat à gauche', good: 'Le plat à gauche' },
  {
    prompt: 'Quel repas se cache derrière ces emojis ?',
    emojis: '🍙🥢🍱',
    shelf: { label: 'Manga et animé', icon: 'sword', tint: 'sakura' } as const,
    choices: CHOICES,
    picked: 'Le plat à droite',
    good: 'Le plat à gauche',
  },
  {
    ...QUESTION,
    shelf: { label: 'Jeux vidéo', icon: 'game-controller', tint: 'yolk' } as const,
    choices: [...CHOICES.slice(0, 3), 'Une réponse bien trop longue pour tenir à deux par rangée'],
    picked: 'Le plat à droite',
    good: 'Le plat à gauche',
  },
];
const SIGNAL = { label: 'Signaler cette question', icon: 'flag', onPress: nothing } as const;
const PANELS: QuizPanelProps[] = [
  {
    tone: 'right',
    title: 'Bien vu\u00a0!',
    message: 'Une phrase qui apprend quelque chose, inventée pour le catalogue.',
    action: { label: 'Question suivante', onPress: nothing },
    link: SIGNAL,
  },
  {
    tone: 'wrong',
    title: 'Réponse\u00a0: Le plat à gauche',
    action: { label: 'Question suivante', onPress: nothing },
    link: { label: 'Merci, on regarde', icon: 'check' },
  },
  {
    tone: 'neutral',
    title: 'Pas de connexion',
    message: 'Ta réponse est gardée. Elle part dès que le réseau revient.',
    action: { label: 'Réessayer', variant: 'secondary', onPress: nothing },
  },
];

/** Les pièces des quiz (chantier 58), état par état : la page Quiz, un thème, une partie. */
export default function CatalogueQuiz() {
  const inner = useWindowDimensions().width - 32;
  const [heat, setHeat] = useState<QuizHeat>(1);
  const shown = LEVELS.find((l) => l.level === heat) ?? LEVELS[0];
  return (
    <CataloguePage title="Quiz">
      <Specimen name="QuizDayCard">
        <QuizDayCard
          date={DAY}
          message="8 questions, 2 minutes. Les mêmes pour tout le monde."
          shelves={QUIZ_SHELVES.map((s) => ({ ...s, icon: quizThemeIcon(s.key) }))}
          action={{ label: 'Jouer', accessibilityLabel: 'Jouer', onPress: nothing }}
        />
        <QuizDayCard
          date={DAY}
          message="Tu en es à la question 4. Tes réponses sont gardées."
          progress={{ value: 3, total: 8 }}
          action={{ label: 'Reprendre', accessibilityLabel: 'Reprendre', onPress: nothing }}
        />
        <QuizDayCard
          date={DAY}
          result={{ label: 'Fini : 7 sur 8', onPress: nothing }}
          message="Le prochain arrive à minuit."
        />
      </Specimen>
      <Specimen name="QuizThemeGrid">
        <QuizThemeGrid themes={themeCards(THEMES)} width={inner} onOpen={nothing} />
        <QuizNextTheme
          label="Années 80 et 90"
          icon="cassette-tape"
          message={nextThemeMessage({ day: '2027-01-14' })}
        />
      </Specimen>
      <Specimen name="QuizWorkCard" style={{ flexDirection: 'row', gap: 10 }}>
        <QuizMixCard width={168} progress="8 questions, 5 œuvres" onPress={nothing} />
        {WORKS.slice(0, 1).map((work) => (
          <QuizWorkCard key={work.id} work={work} width={148} onPress={nothing} />
        ))}
      </Specimen>
      <Specimen name="QuizMixCard" style={{ flexDirection: 'row' }}>
        <QuizMixCard width={168} progress="Question 4 sur 8" gauge={38} onPress={nothing} />
      </Specimen>
      <Specimen name="QuizWorkGrid">
        <QuizWorkGrid works={WORKS} width={inner} onOpen={nothing} />
      </Specimen>
      <Specimen name="QuizInvite">
        <QuizInvite
          tint="shiso"
          icon="television-simple"
          title="Le quiz Popy"
          message="3 étapes de 8 questions"
          action={{ label: 'Jouer', accessibilityLabel: 'Jouer au quiz Popy', onPress: nothing }}
        />
        <QuizInvite
          tint="yolk"
          title="Le quiz de son bento"
          message="Question 4 sur 8"
          action={{ label: 'Reprendre', accessibilityLabel: 'Reprendre', onPress: nothing }}
        />
      </Specimen>
      <Specimen name="QuizWorkHero" bleed>
        {WORKS.slice(1, 3).map((work) => (
          <View key={work.id} style={{ overflow: 'hidden' }}>
            <QuizWorkHero
              image={work.image}
              category={work.category}
              kind={work.kind}
              title={work.name}
              progress="1 étape finie sur 3 · chez 12 membres"
              width={inner + 32}
              onNameBottom={nothing}
            />
          </View>
        ))}
      </Specimen>
      <Specimen name="QuizBanner" bleed>
        {THEMES.map((theme) => (
          <View key={theme.key} style={{ overflow: 'hidden' }}>
            <QuizBannerTitle
              tint={theme.tint}
              icon={quizThemeIcon(theme.key)}
              title={theme.label}
              progress="4 étapes finies sur 24"
            />
          </View>
        ))}
      </Specimen>
      <Specimen name="QuizHeatPicker">
        <QuizHeatPicker
          options={LEVELS.map((l) => ({
            heat: l.level,
            label: HEAT_LABELS[l.level],
            detail: levelProgress(l),
            accessibilityLabel: levelLabel(l),
          }))}
          value={heat}
          onChange={setHeat}
        />
      </Specimen>
      <Specimen name="QuizPath">
        {shown ? <QuizPath steps={quizSteps(shown)} tint="ume" onPlay={nothing} /> : null}
        <QuizPath steps={quizSteps(NAMED)} tint={null} onPlay={nothing} />
        <QuizPath steps={quizSteps(WAITING)} tint="sakura" onPlay={nothing} />
      </Specimen>
      <Specimen name="Piments" style={{ flexDirection: 'row', gap: 20 }}>
        {HEATS.map((h) => (
          <Piments key={h} heat={h} size={32} />
        ))}
      </Specimen>
      <Specimen name="QuizBite" style={{ flexDirection: 'row', flexWrap: 'wrap' }}>
        {[1, 2, 3, 4, 5, 6].map((step) => (
          <QuizBite key={step} step={step} size={48} />
        ))}
      </Specimen>
      <Specimen name="QuizGameBar" bleed>
        <QuizGameBar at={4} total={8} done={3} onClose={nothing} />
        <QuizGameBar at={2} total={2} done={2} again onClose={nothing} />
      </Specimen>
      <Specimen name="QuizBento">
        {BENTOS.map((bento, index) => (
          <QuizBento key={index} {...bento} width={inner} onAnswer={nothing} />
        ))}
      </Specimen>
      <Specimen name="QuizPanel" bleed>
        {PANELS.map((panel) => (
          <View key={panel.title} style={{ height: 250, overflow: 'hidden' }}>
            <QuizPanel {...panel} />
          </View>
        ))}
      </Specimen>
      <Specimen name="QuizTile" style={{ flexDirection: 'row', gap: 24, alignItems: 'center' }}>
        <QuizTile tint="sakura" icon="sword" />
        <QuizTile tint="ume" step={4} />
        <QuizTile tint={null} step={5} />
      </Specimen>
      <Specimen name="QuizScore">
        <QuizScore
          score={7}
          total={8}
          cases={[true, true, true, false, true, true, true, true]}
          line="Sept du premier coup, une rattrapée."
        />
      </Specimen>
      <Specimen name="QuizAnswerRow">
        <QuizAnswerRow
          {...QUESTION}
          good="Le plat à gauche"
          wrong="Le plat à droite"
          note="Une phrase qui apprend quelque chose, inventée pour le catalogue."
          reported={false}
          onReport={nothing}
        />
        <QuizAnswerRow
          {...QUESTION}
          emojis="🍙🥢🍱"
          good="Le plat du milieu"
          reported
          onReport={nothing}
        />
      </Specimen>
    </CataloguePage>
  );
}
