import { Image } from 'expo-image';
import { router } from 'expo-router';
import { Pressable, StyleSheet, View } from 'react-native';
import { Icon, Popy, PostHeader, Sticker, Text, ThemeProvider, useTheme } from '@/design';
import {
  ARTICLE_AUTHOR,
  ARTICLE_OPEN_HINT,
  articleAccessibilityLabel,
  articleActionLabel,
  type FeedArticle,
} from '@/lib/articles';
import { relativeDate } from '@/lib/relative-date';

/** Le rayon de la carte, 20, et celui de la couverture, posée dans ses 12 de marge. */
const CARD_RADIUS = 20;
const COVER_RADIUS = 12;

type ArticlePostProps = {
  article: FeedArticle;
  /** Horloge injectable, pour des captures et des tests reproductibles. */
  now?: number;
  /** Ouvrir l'article ; par défaut, son écran dans l'app. Le catalogue le remplace. */
  onPress?: () => void;
};

/**
 * Un article du blog dans La table (chantier 36, §5.1), sur le dessin de la
 * carte d'un épisode (D3 du 33) : l'en-tête d'un post signé « Bento Pop - Le
 * blog », Popy content sur jaune, puis la carte, fond `ramune-300` pour se
 * distinguer de l'épisode (`wasabi-300`), contour encre de 2, rayon 20.
 *
 * La couverture en 16:9, ou sans elle un aplat jaune avec Popy (D12) ; la
 * catégorie en `Sticker` au coin, comme la pastille d'un épisode ; le titre en
 * trois lignes au plus, le chapô en deux ; au pied, « Lire l'article · 4 min ».
 *
 * Le tap ouvre l'article dans l'app (D1), et non sur le site : la flèche du pied
 * va vers la droite, quand celle d'un épisode, qui quitte l'app, monte.
 *
 * **Accessibilité.** Un seul élément, comme un post : « Article du blog :
 * titre, catégorie, il y a 2 jours, 4 minutes de lecture », l'indication que
 * l'article s'ouvre dans l'app. Rôle « lien ».
 */
export function ArticlePost({ article, now, onPress }: ArticlePostProps) {
  const { palette } = useTheme();
  const open =
    onPress ?? (() => router.push({ pathname: '/article/[slug]', params: { slug: article.slug } }));

  return (
    <Pressable
      onPress={open}
      accessible
      accessibilityRole="link"
      accessibilityLabel={articleAccessibilityLabel(article, now)}
      accessibilityHint={ARTICLE_OPEN_HINT}
    >
      <View
        accessibilityElementsHidden
        importantForAccessibility="no-hide-descendants"
        style={{ gap: 10 }}
      >
        <PostHeader
          handle={ARTICLE_AUTHOR}
          time={relativeDate(article.publishedAt, now)}
          mood="content"
          color="yolk"
        />
        {/* Bleue dans les deux thèmes, donc tout ce qu'elle contient en clair (55, D3). */}
        <ThemeProvider scheme="light">
          <View
            style={{
              gap: 12,
              padding: 12,
              borderRadius: CARD_RADIUS,
              borderWidth: 2,
              borderColor: palette['nori-900'],
              backgroundColor: palette['ramune-300'],
            }}
          >
            <View
              style={{
                aspectRatio: 16 / 9,
                borderRadius: COVER_RADIUS,
                overflow: 'hidden',
                backgroundColor: palette['yolk-300'],
              }}
            >
              {article.coverUrl ? (
                <Image
                  source={{ uri: article.coverUrl }}
                  style={StyleSheet.absoluteFill}
                  contentFit="cover"
                  cachePolicy="memory-disk"
                  transition={160}
                  recyclingKey={article.coverUrl}
                />
              ) : (
                <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center' }}>
                  <Popy mood="content" size={72} tilt={-4} />
                </View>
              )}
            </View>
            {/* La catégorie, dans la marge de la carte, sur le coin de la couverture. */}
            {article.category ? (
              <View style={{ position: 'absolute', top: 12, left: 12, maxWidth: '80%' }}>
                <Sticker label={article.category.name} tone="rice" tilt={0} compact />
              </View>
            ) : null}
            <View style={{ gap: 4 }}>
              <Text variant="title-3" numberOfLines={3}>
                {article.title}
              </Text>
              {article.excerpt ? (
                <Text variant="subhead" numberOfLines={2}>
                  {article.excerpt}
                </Text>
              ) : null}
            </View>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
              <Text variant="label-s">{articleActionLabel(article)}</Text>
              <Icon name="arrow-right" size={14} />
            </View>
          </View>
        </ThemeProvider>
      </View>
    </Pressable>
  );
}
