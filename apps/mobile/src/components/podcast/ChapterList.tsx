import { forwardRef } from 'react';
import { Pressable, View } from 'react-native';
import { Icon, Text, useTheme } from '@/design';
import { reachesWrapScale, textStyle } from '@/design/type';
import { useFontScale } from '@/design/Text';
import { formatClock, type Chapter } from '@/lib/player-rules';
import { spokenChapterStart } from '@/lib/podcast-screen';
import { useDeepLine } from './useDeepLine';

export type ChapterListProps = {
  /** Dans l'ordre (`sortedChapters`). */
  chapters: readonly Chapter[];
  /** Le rang du chapitre en cours, -1 avant le premier. */
  current: number;
  playing: boolean;
  onSelect: (chapter: Chapter) => void;
};

const LABEL_GAP = 12;

/**
 * Les chapitres de l'écran d'un podcast (chantier 37, §5.2), sous les commandes :
 * une ligne par chapitre, son heure, le courant en gras ; le tap y saute, sans
 * lancer la lecture d'un épisode en pause (D26). L'en-tête prend le focus du
 * lecteur d'écran quand la ligne du chapitre en cours y mène.
 */
export const ChapterList = forwardRef<View, ChapterListProps>(function ChapterList(
  { chapters, current, playing, onSelect },
  ref,
) {
  const { colors, border, type } = useTheme();
  const fontScale = useFontScale();
  // La colonne des heures, 58 à la taille par défaut, grandit avec son texte :
  // les titres restent alignés quand la police grandit.
  const timeWidth = Math.ceil(
    (58 * textStyle('label-m', fontScale).fontSize) / type['label-m'].fontSize,
  );
  // `subhead` et `subhead-strong` ont la même hauteur de ligne.
  const deepLine = useDeepLine('subhead');
  return (
    <View>
      <View
        ref={ref}
        accessible
        accessibilityRole="header"
        accessibilityLabel={`Chapitres, ${chapters.length}`}
        style={{ paddingTop: 14, paddingBottom: 6 }}
      >
        <Text variant="title-3">
          {'Chapitres  '}
          <Text variant="footnote" color="text-tertiary">
            {String(chapters.length)}
          </Text>
        </Text>
      </View>
      {chapters.map((chapter, index) => {
        const on = index === current;
        return (
          <Pressable
            key={`${chapter.startSeconds}-${chapter.label}`}
            accessibilityRole="button"
            accessibilityLabel={`${chapter.label}, ${spokenChapterStart(chapter.startSeconds)}`}
            accessibilityHint="Va à ce chapitre."
            accessibilityState={{ selected: on }}
            onPress={() => onSelect(chapter)}
            style={{
              flexDirection: 'row',
              alignItems: 'flex-start',
              paddingVertical: 10,
              borderBottomWidth: border.hairline,
              borderBottomColor: colors['border-subtle'],
            }}
          >
            <View style={{ width: timeWidth, flexDirection: 'row', alignItems: 'center', gap: 5 }}>
              {on ? <Icon name={playing ? 'pause' : 'play'} weight="fill" size={13} /> : null}
              <Text
                variant="label-m"
                color={on ? 'text-primary' : 'text-tertiary'}
                style={{ fontVariant: ['tabular-nums'] }}
              >
                {formatClock(chapter.startSeconds)}
              </Text>
            </View>
            <Text
              variant={on ? 'subhead-strong' : 'subhead'}
              style={[{ flex: 1, marginLeft: LABEL_GAP }, deepLine]}
            >
              {chapter.label}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
});

export type CurrentChapterProps = {
  /** « 7. Akira Toriyama, le révolutionnaire du shōnen », ou le nombre de chapitres. */
  line: string;
  onPress: () => void;
};

/**
 * Le chapitre en cours, sous la jauge : une ligne qui mène à la liste. Une
 * ligne coupée, deux dès 130 % du texte.
 */
export function CurrentChapter({ line, onPress }: CurrentChapterProps) {
  const { colors, radius } = useTheme();
  const fontScale = useFontScale();
  const deepLine = useDeepLine('label-m');
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`Chapitre en cours : ${line}`}
      accessibilityHint="Montre la liste des chapitres."
      onPress={onPress}
      style={{
        flexDirection: 'row',
        alignItems: 'center',
        gap: 10,
        paddingVertical: 10,
        paddingHorizontal: 12,
        borderRadius: radius.md,
        backgroundColor: colors['bg-sunken'],
      }}
    >
      <Icon name="list-checks" size={20} />
      <Text
        variant="label-m"
        numberOfLines={reachesWrapScale(fontScale) ? 2 : 1}
        style={[{ flex: 1 }, deepLine]}
      >
        {line}
      </Text>
      <Icon name="caret-right" size={16} />
    </Pressable>
  );
}
