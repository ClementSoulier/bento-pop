import { Image } from 'expo-image';
import { useState, type ReactNode } from 'react';
import {
  Linking,
  Pressable,
  StyleSheet,
  Text as NativeText,
  View,
  type TextStyle,
} from 'react-native';
import Svg, { Path } from 'react-native-svg';
import {
  Icon,
  Text,
  THEMES,
  ThemeProvider,
  textStyle,
  useFontScale,
  useTheme,
  useWordFit,
  type TextVariant,
} from '@/design';
import {
  inlineText,
  percentLabel,
  pollEyebrow,
  pollFooter,
  pollFooterAccessibilityLabel,
  pollLetter,
  pollOptionAccessibilityLabel,
  type ArticleBlock,
  type ArticleInline,
  type ArticleMarks,
  type ArticlePoll,
} from '@/lib/article-doc';
import { articleDateLabel } from '@/lib/articles';

type ArticleContentProps = {
  blocks: readonly ArticleBlock[];
  /** Un lien du texte, tel que rangé : l'écran décide où il mène (`articleLinkTarget`). */
  onLink: (href: string) => void;
  /** La ligne « Ce passage se lit sur le site » : l'article sur le site. */
  onElsewhere: () => void;
  /** La position d'un intertitre dans le corps, pour suivre un lien `#…`. */
  onHeadingLayout?: (anchor: string, y: number) => void;
};

/** L'écart entre deux blocs du corps, et dans une liste ou une citation. */
const BLOCK_GAP = 16;
const NESTED_GAP = 8;
/** Le rayon des images et des vidéos, celui d'une couverture de carte. */
const MEDIA_RADIUS = 14;
/** Plus haute que large à ce point, une image tient dans sa case sans être recadrée (D16). */
const TALLEST_RATIO = 3 / 4;

const BODY: TextVariant = 'body-l';

type Context = Omit<ArticleContentProps, 'blocks' | 'onHeadingLayout'> & {
  /** La taille des intertitres de chaque niveau, rapetissée si un mot ne tient pas. */
  headingFit: Record<2 | 3, TextStyle | null>;
};

/** Le texte des intertitres d'un niveau, imbriqués compris. */
function headingTexts(blocks: readonly ArticleBlock[], level: 2 | 3): string[] {
  return blocks.flatMap((block) => {
    if (block.type === 'heading') return block.level === level ? [inlineText(block.content)] : [];
    if (block.type === 'quote') return headingTexts(block.content, level);
    if (block.type === 'list') return block.items.flatMap((item) => headingTexts(item, level));
    return [];
  });
}

/**
 * Le corps d'un article du blog, dessiné par l'app (chantier 36, §5.3, D1) :
 * chaque bloc revalidé par `parseArticleDoc` devient un texte ou un élément du
 * design system v2.
 *
 * - Le texte en `body-l`, les intertitres en `title-2` et `title-3`, rôle
 *   `header` : il grandit jusqu'à 200 %.
 * - Un lien est un fragment du texte, rôle `link`, lu dans sa phrase ; encre
 *   sur le surligneur jaune, souligné.
 * - Les images à leur ratio, leur texte alternatif lu ; la vidéo en vignette
 *   qui ouvre YouTube (D8) ; le sondage en résultats figés (D13).
 * - Ce que l'app ne sait pas dessiner renvoie au site (D6).
 */
export function ArticleContent({ blocks, onHeadingLayout, ...props }: ArticleContentProps) {
  const [width, setWidth] = useState(0);
  // Un intertitre ne coupe pas un mot (D24 du 30) : chaque niveau rapetisse
  // d'un bloc, si l'un de ses mots ne tient pas, pour garder une seule taille.
  const h2 = useWordFit(headingTexts(blocks, 2), 'title-2', width);
  const h3 = useWordFit(headingTexts(blocks, 3), 'title-3', width);
  const context: Context = { ...props, headingFit: { 2: h2.style, 3: h3.style } };
  return (
    <View style={{ gap: BLOCK_GAP }} onLayout={(event) => setWidth(event.nativeEvent.layout.width)}>
      {h2.probe}
      {h3.probe}
      {blocks.map((block, i) => (
        <Block
          key={i}
          block={block}
          context={context}
          first={i === 0}
          onHeadingLayout={onHeadingLayout}
        />
      ))}
    </View>
  );
}

function Blocks({
  blocks,
  context,
  italic,
}: {
  blocks: readonly ArticleBlock[];
  context: Context;
  italic?: boolean;
}) {
  return (
    <View style={{ gap: NESTED_GAP }}>
      {blocks.map((block, i) => (
        <Block key={i} block={block} context={context} italic={italic} first={i === 0} />
      ))}
    </View>
  );
}

function Block({
  block,
  context,
  italic,
  first,
  onHeadingLayout,
}: {
  block: ArticleBlock;
  context: Context;
  italic?: boolean;
  first: boolean;
  onHeadingLayout?: (anchor: string, y: number) => void;
}) {
  const { colors } = useTheme();
  switch (block.type) {
    case 'paragraph':
      return (
        <Inlines content={block.content} variant={BODY} italic={italic} onLink={context.onLink} />
      );
    case 'heading':
      return (
        <View
          style={first ? undefined : { marginTop: block.level === 2 ? 12 : 4 }}
          onLayout={
            onHeadingLayout
              ? (event) => onHeadingLayout(block.anchor, event.nativeEvent.layout.y)
              : undefined
          }
        >
          <Inlines
            content={block.content}
            variant={block.level === 2 ? 'title-2' : 'title-3'}
            header
            fit={context.headingFit[block.level]}
            onLink={context.onLink}
          />
        </View>
      );
    case 'list':
      return <List block={block} context={context} italic={italic} />;
    case 'quote':
      return (
        <View
          style={{
            borderLeftWidth: 4,
            borderLeftColor: colors.accent,
            paddingLeft: 14,
            paddingVertical: 2,
          }}
        >
          <Blocks blocks={block.content} context={context} italic />
        </View>
      );
    case 'rule':
      return (
        <View
          accessibilityElementsHidden
          importantForAccessibility="no-hide-descendants"
          style={{
            height: 2,
            borderRadius: 1,
            marginVertical: 8,
            backgroundColor: colors['border-default'],
          }}
        />
      );
    case 'image':
      return <ArticleImage block={block} />;
    case 'youtube':
      return <YouTubeCard block={block} />;
    case 'poll':
      return <Poll poll={block} />;
    case 'elsewhere':
      return <Elsewhere onPress={context.onElsewhere} />;
  }
}

/**
 * Les marques d'un fragment. Sur la police du texte, celle du système, la
 * graisse suffit ; un intertitre en Fredoka change de famille, Android ne
 * choisissant pas une graisse dans une famille chargée à la main (D7 du 30).
 */
function markStyle(marks: ArticleMarks, header: boolean, link: boolean): TextStyle {
  const style: TextStyle = {};
  if (marks.bold) {
    if (header) style.fontFamily = 'Fredoka-Bold';
    else style.fontWeight = '700';
  } else if (link && !header) style.fontWeight = '600';
  if (marks.italic) style.fontStyle = 'italic';
  const underline = marks.underline || link;
  if (underline && marks.strike) style.textDecorationLine = 'underline line-through';
  else if (underline) style.textDecorationLine = 'underline';
  else if (marks.strike) style.textDecorationLine = 'line-through';
  return style;
}

const plain = (marks: ArticleMarks) =>
  !marks.bold && !marks.italic && !marks.underline && !marks.strike;

/**
 * Un paragraphe ou un intertitre : un seul texte, ses fragments imbriqués.
 * Chacun refuse la taille du système, que le texte parent applique déjà :
 * sans quoi il grandirait deux fois.
 */
function Inlines({
  content,
  variant,
  header = false,
  italic,
  fit,
  onLink,
}: {
  content: ArticleInline[];
  variant: TextVariant;
  header?: boolean;
  italic?: boolean;
  /** La taille rapetissée d'un intertitre dont un mot ne tiendrait pas. */
  fit?: TextStyle | null;
  onLink: (href: string) => void;
}) {
  const { colors } = useTheme();
  const children: ReactNode[] = content.map((inline, i) => {
    if (inline.type === 'break') return '\n';
    const { href } = inline;
    if (href) {
      return (
        <NativeText
          key={i}
          allowFontScaling={false}
          accessibilityRole="link"
          onPress={() => onLink(href)}
          style={[
            markStyle(inline.marks, header, true),
            { color: colors['on-accent'], backgroundColor: colors.accent },
          ]}
        >
          {inline.text}
        </NativeText>
      );
    }
    if (plain(inline.marks)) return inline.text;
    return (
      <NativeText key={i} allowFontScaling={false} style={markStyle(inline.marks, header, false)}>
        {inline.text}
      </NativeText>
    );
  });
  return (
    <Text
      variant={variant}
      accessibilityRole={header ? 'header' : undefined}
      style={[italic ? { fontStyle: 'italic' } : null, fit]}
    >
      {children}
    </Text>
  );
}

/**
 * Une liste à puces ou numérotée, imbrication gardée. Les marques sont dans
 * une colonne de largeur fixe, à la mesure du plus long numéro : le texte des
 * éléments reste aligné. La puce est muette pour le lecteur d'écran, le
 * numéro lu.
 */
function List({
  block,
  context,
  italic,
}: {
  block: Extract<ArticleBlock, { type: 'list' }>;
  context: Context;
  italic?: boolean;
}) {
  const fontScale = useFontScale();
  const { fontSize } = textStyle(BODY, fontScale);
  const labels = block.items.map((_, i) => (block.ordered ? `${block.start + i}.` : '•'));
  const widest = Math.max(...labels.map((label) => label.length));
  const markerWidth = Math.ceil(fontSize * (block.ordered ? 0.6 * widest + 0.1 : 0.8));
  return (
    <View style={{ gap: NESTED_GAP }}>
      {block.items.map((item, i) => (
        <View key={i} style={{ flexDirection: 'row', gap: 6 }}>
          <Text
            variant={BODY}
            weight={700}
            accessibilityElementsHidden={!block.ordered}
            importantForAccessibility={block.ordered ? 'auto' : 'no'}
            style={{ width: markerWidth, textAlign: block.ordered ? 'right' : 'center' }}
          >
            {labels[i]}
          </Text>
          <View style={{ flex: 1 }}>
            <Blocks blocks={item} context={context} italic={italic} />
          </View>
        </View>
      ))}
    </View>
  );
}

function ArticleImage({ block }: { block: Extract<ArticleBlock, { type: 'image' }> }) {
  const { colors } = useTheme();
  const ratio = block.ratio ?? 16 / 9;
  const tall = ratio < TALLEST_RATIO;
  return (
    <View style={{ gap: 8 }}>
      <View
        accessible={block.alt !== ''}
        accessibilityRole="image"
        accessibilityLabel={block.alt || undefined}
        accessibilityElementsHidden={block.alt === ''}
        importantForAccessibility={block.alt === '' ? 'no-hide-descendants' : 'yes'}
        style={{
          aspectRatio: Math.max(ratio, TALLEST_RATIO),
          borderRadius: MEDIA_RADIUS,
          borderWidth: 2,
          borderColor: colors.ink,
          overflow: 'hidden',
          backgroundColor: colors['bg-sunken'],
        }}
      >
        <Image
          source={{ uri: block.src }}
          style={StyleSheet.absoluteFill}
          // Sans dimensions, ou trop haute : entière dans sa case, sans recadrage.
          contentFit={block.ratio && !tall ? 'cover' : 'contain'}
          cachePolicy="memory-disk"
          transition={160}
          recyclingKey={block.src}
        />
      </View>
      {block.caption ? (
        <Text variant="footnote" color="text-secondary" style={{ textAlign: 'center' }}>
          {block.caption}
        </Text>
      ) : null}
    </View>
  );
}

/** La vidéo d'un article : sa vignette, un bouton lecture, et le tap ouvre YouTube (D8). */
function YouTubeCard({ block }: { block: Extract<ArticleBlock, { type: 'youtube' }> }) {
  const { colors, palette } = useTheme();
  // Un état plutôt qu'un style en fonction de `pressed` (cf. `accessibilite.test.ts`).
  const [pressed, setPressed] = useState(false);
  return (
    <Pressable
      onPress={() => {
        Linking.openURL(block.watchUrl).catch(() => {});
      }}
      accessibilityRole="link"
      accessibilityLabel="Vidéo YouTube"
      accessibilityHint="S’ouvre dans YouTube."
      onPressIn={() => setPressed(true)}
      onPressOut={() => setPressed(false)}
      style={{ gap: 8, opacity: pressed ? 0.85 : 1 }}
    >
      <View
        style={{
          aspectRatio: 16 / 9,
          borderRadius: MEDIA_RADIUS,
          borderWidth: 2,
          borderColor: colors.ink,
          overflow: 'hidden',
          backgroundColor: palette['nori-900'],
        }}
      >
        <Image
          source={{ uri: block.thumbnailUrl }}
          style={StyleSheet.absoluteFill}
          // Les vignettes YouTube sont en 4:3, bandes noires comprises.
          contentFit="cover"
          cachePolicy="memory-disk"
          transition={160}
          recyclingKey={block.thumbnailUrl}
        />
        <View style={[StyleSheet.absoluteFill, { alignItems: 'center', justifyContent: 'center' }]}>
          <View
            style={{
              width: 64,
              height: 64,
              borderRadius: 32,
              borderWidth: 2,
              borderColor: colors.ink,
              backgroundColor: colors.accent,
              alignItems: 'center',
              justifyContent: 'center',
            }}
          >
            <Svg width={30} height={30} viewBox="0 0 24 24">
              <Path
                d="M8.5 5.6v12.8a.8.8 0 0 0 1.2.7l10-6.4a.8.8 0 0 0 0-1.4l-10-6.4a.8.8 0 0 0-1.2.7Z"
                fill={colors.ink}
              />
            </Svg>
          </View>
        </View>
      </View>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
        <Text variant="label-s">Regarder sur YouTube</Text>
        <Icon name="arrow-up-right" size={14} />
      </View>
    </Pressable>
  );
}

/**
 * Les résultats figés d'un sondage du Thermomètre (D13), au vocabulaire de
 * sa section sur le site : une barre jaune par option, l'option en tête en
 * rouge, les pourcentages au plus fort reste. Rien à voter. Ses lignes restent
 * claires en thème sombre, comme `PollResults` (chantier 55, D7).
 */
function Poll({ poll }: { poll: ArticlePoll }) {
  const { colors } = useTheme();
  const row = THEMES.light.colors;
  const fontScale = useFontScale();
  const [width, setWidth] = useState(0);
  const question = useWordFit([poll.question], 'title-3', width);
  // La pastille grandit avec sa lettre : à 26 de côté, la lettre à 200 % en débordait.
  const letterSize = Math.max(26, Math.ceil(textStyle('label-s', fontScale).lineHeight + 10));
  const closed = poll.closedAt ? articleDateLabel(poll.closedAt) : '';
  // Le lecteur d'écran a le mois en entier : « nov. » se lit mal à la voix.
  const closedLong = poll.closedAt ? articleDateLabel(poll.closedAt, true) : '';
  return (
    <View
      style={{
        gap: 14,
        padding: 16,
        borderRadius: 20,
        borderWidth: 2,
        borderColor: colors.ink,
        backgroundColor: colors['bg-surface'],
      }}
    >
      <View style={{ gap: 4 }} onLayout={(event) => setWidth(event.nativeEvent.layout.width)}>
        {question.probe}
        <Text variant="eyebrow" color="text-secondary">
          {pollEyebrow(poll)}
        </Text>
        <Text variant="title-3" style={question.style}>
          {poll.question}
        </Text>
      </View>
      <ThemeProvider scheme="light">
        <View style={{ gap: 8 }}>
          {poll.options.map((option, i) => (
            <View
              key={i}
              accessible
              accessibilityLabel={pollOptionAccessibilityLabel(option, i)}
              style={{
                borderRadius: 12,
                borderWidth: 2,
                borderColor: row.ink,
                overflow: 'hidden',
                backgroundColor: row['bg-surface'],
              }}
            >
              <View
                style={{
                  position: 'absolute',
                  top: 0,
                  bottom: 0,
                  left: 0,
                  width: `${option.percent}%`,
                  backgroundColor: option.leading ? row.like : row.accent,
                }}
              />
              <View
                style={{
                  flexDirection: 'row',
                  alignItems: 'center',
                  gap: 10,
                  paddingHorizontal: 12,
                  paddingVertical: 10,
                }}
              >
                <View
                  style={{
                    width: letterSize,
                    height: letterSize,
                    borderRadius: letterSize / 2,
                    alignItems: 'center',
                    justifyContent: 'center',
                    backgroundColor: row.ink,
                  }}
                >
                  <Text variant="label-s" color="text-on-inverse">
                    {pollLetter(i)}
                  </Text>
                </View>
                <Text variant="subhead-strong" style={{ flex: 1 }}>
                  {option.label}
                </Text>
                <Text variant="label-m" style={{ fontVariant: ['tabular-nums'] }}>
                  {percentLabel(option.percent)}
                </Text>
              </View>
            </View>
          ))}
        </View>
      </ThemeProvider>
      <Text
        variant="footnote"
        color="text-secondary"
        accessibilityLabel={pollFooterAccessibilityLabel(poll, closedLong)}
      >
        {pollFooter(poll, closed)}
      </Text>
    </View>
  );
}

/** Ce que l'app ne sait pas dessiner : une ligne qui ouvre l'article sur le site (D6). */
function Elsewhere({ onPress }: { onPress: () => void }) {
  const { colors } = useTheme();
  const [pressed, setPressed] = useState(false);
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="link"
      accessibilityLabel="Ce passage se lit sur le site"
      accessibilityHint="S’ouvre dans le navigateur."
      onPressIn={() => setPressed(true)}
      onPressOut={() => setPressed(false)}
      style={{
        flexDirection: 'row',
        alignItems: 'center',
        gap: 10,
        paddingHorizontal: 14,
        paddingVertical: 12,
        borderRadius: MEDIA_RADIUS,
        backgroundColor: pressed ? colors['bg-pressed'] : colors['bg-sunken'],
      }}
    >
      <Icon name="globe" size={20} />
      <Text variant="subhead-strong" style={{ flex: 1 }}>
        Ce passage se lit sur le site
      </Text>
      <Icon name="arrow-up-right" size={16} />
    </Pressable>
  );
}
