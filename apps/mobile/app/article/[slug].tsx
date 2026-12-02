import { useQueryClient } from '@tanstack/react-query';
import { router, useLocalSearchParams } from 'expo-router';
import { Linking, View } from 'react-native';
import { RouteTabBar } from '@/components/RouteTabBar';
import { Button, Screen, Text, TopBar, useTheme } from '@/design';
import { ARTICLES_QUERY_KEY, isArticleSlug, type FeedArticle } from '@/lib/articles';
import { LANDING_URL } from '@/lib/landing-url';

/**
 * L'écran d'un article du blog, poussé depuis La table (chantier 36, §5.2).
 *
 * Lot 2 : la route seulement, que la carte du fil ouvre, avec le titre lu
 * dans la liste déjà chargée et l'article sur le site. Le lot 3 dessine
 * l'article en entier (couverture, auteurs, corps, épisodes liés, partage).
 */
export default function ArticleScreen() {
  const { slug } = useLocalSearchParams<{ slug: string }>();
  const { space } = useTheme();
  const queryClient = useQueryClient();
  const valid = isArticleSlug(slug);
  const article = valid
    ? queryClient.getQueryData<FeedArticle[]>(ARTICLES_QUERY_KEY)?.find((a) => a.slug === slug)
    : undefined;

  return (
    <Screen>
      <TopBar
        onBack={() => (router.canGoBack() ? router.back() : router.replace('/(tabs)/table'))}
      />
      <View style={{ flex: 1, padding: space[4], gap: space[4] }}>
        <Text variant="title-2" accessibilityRole="header">
          {article?.title ?? 'Article du blog'}
        </Text>
        {valid ? (
          <Button
            label="Lire sur bento-pop.com"
            variant="secondary"
            iconRight="arrow-up-right"
            onPress={() => {
              Linking.openURL(`${LANDING_URL}/blog/${slug}`).catch(() => {});
            }}
          />
        ) : null}
      </View>
      <RouteTabBar />
    </Screen>
  );
}
