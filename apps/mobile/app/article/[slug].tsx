import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Image } from 'expo-image';
import { router, useLocalSearchParams } from 'expo-router';
import { useCallback, useRef, useState, type ReactNode } from 'react';
import { Linking, Platform, StyleSheet, View } from 'react-native';
import { ArticleContent } from '@/components/article/ArticleContent';
import { EpisodePost } from '@/components/feed';
import { useToast } from '@/components/primitives';
import { RouteTabBar } from '@/components/RouteTabBar';
import {
  Button,
  EmptyState,
  Screen,
  SectionHeader,
  Skeleton,
  Sticker,
  Text,
  TopBar,
  useTheme,
  useWordFit,
  type TopBarAction,
} from '@/design';
import { ScrollView } from '@/design/structure/scroll';
import { articleLinkTarget } from '@/lib/article-links';
import {
  ARTICLES_QUERY_KEY,
  articleMetaAccessibilityLabel,
  articleMetaLine,
  articleQueryOptions,
  articlePublicUrl,
  articleShareContent,
  isArticleSlug,
  type FeedArticle,
  type FullArticle,
} from '@/lib/articles';
import { EPISODES_QUERY_KEY, type FeedEpisode } from '@/lib/episodes';
import { LANDING_URL } from '@/lib/landing-url';
import { canPlayPodcasts } from '@/lib/player-runtime';
import { LINK_COPIED, shareContent } from '@/lib/share';
import { useOpenAccount } from '@/lib/use-open-account';

/** Le haut d'un intertitre suivi par un lien `#…`, un peu sous la barre du haut. */
const ANCHOR_MARGIN = 12;

/**
 * L'écran d'un article du blog, poussé depuis La table (chantier 36, §5.2),
 * dessiné par l'app (D1) avec sa barre d'onglets (D15) : la couverture pleine
 * largeur, la catégorie, le titre, « Par Léa et Thomas · 27 nov. 2026 ·
 * 4 min », le chapô, le corps (`ArticleContent`), les épisodes liés, et au
 * pied l'article sur le site.
 *
 * La carte du fil a déjà la couverture, la catégorie et le titre : l'écran
 * les montre dès l'ouverture, le reste attend la route. Un article retiré
 * entre le fil et le tap donne un état vide (§2, 6), une panne l'erreur du
 * guide avec « Réessayer ».
 *
 * Les liens restent dans l'app quand l'app a l'écran (D7,
 * `articleLinkTarget`) ; « Partager » donne l'adresse publique (D14).
 */
export default function ArticleScreen() {
  const { slug: rawSlug } = useLocalSearchParams<{ slug: string }>();
  const slug = typeof rawSlug === 'string' ? rawSlug : '';
  const valid = isArticleSlug(slug);
  const queryClient = useQueryClient();
  const showToast = useToast((s) => s.show);
  const account = useOpenAccount();

  const { data, isError, isPending, refetch, isRefetching } = useQuery({
    ...articleQueryOptions(fetch, LANDING_URL, slug),
    enabled: valid,
  });
  const summary = valid
    ? queryClient.getQueryData<FeedArticle[]>(ARTICLES_QUERY_KEY)?.find((a) => a.slug === slug)
    : undefined;
  const article: FullArticle | null = data ?? null;
  const head = article ?? summary ?? null;

  const scroll = useRef<ScrollView>(null);
  const bodyY = useRef(0);
  const anchors = useRef(new Map<string, number>());
  const [scrolled, setScrolled] = useState(false);

  const openOnSite = useCallback(() => {
    Linking.openURL(`${LANDING_URL}/blog/${slug}`).catch(() => {});
  }, [slug]);

  /** Une émission connue de l'app : un épisode lié, ou un épisode du fil. */
  const showUrl = useCallback(
    (show: string) => {
      const known = [
        ...(article?.episodes ?? []),
        ...(queryClient.getQueryData<FeedEpisode[]>(EPISODES_QUERY_KEY) ?? []),
      ].find((e) => e.kind === 'show' && e.slug === show && e.platform === 'youtube');
      return known?.openUrl ?? null;
    },
    [article, queryClient],
  );

  const onLink = useCallback(
    (href: string) => {
      const target = articleLinkTarget(href, {
        landingUrl: LANDING_URL,
        showUrl,
        podcastsInApp: canPlayPodcasts(),
      });
      if (!target) return;
      switch (target.kind) {
        case 'account':
          account.open(
            target.pseudo,
            target.slug ? { slug: target.slug, isPrimary: false } : undefined,
          );
          return;
        case 'article':
          if (target.slug === slug) scroll.current?.scrollTo({ y: 0, animated: true });
          else router.push({ pathname: '/article/[slug]', params: { slug: target.slug } });
          return;
        case 'anchor': {
          const y = anchors.current.get(target.anchor);
          if (y !== undefined) {
            scroll.current?.scrollTo({
              y: Math.max(0, bodyY.current + y - ANCHOR_MARGIN),
              animated: true,
            });
          }
          return;
        }
        case 'poll':
          router.push('/poll');
          return;
        case 'podcast':
          router.push({ pathname: '/podcast/[slug]', params: { slug: target.slug } });
          return;
        case 'open':
          Linking.openURL(target.url).catch(() => {});
          return;
      }
    },
    [account, showUrl, slug],
  );

  const share = useCallback(() => {
    if (!head) return;
    const { content } = articleShareContent(head, Platform.OS);
    void shareContent(content, articlePublicUrl(head.slug)).then((outcome) => {
      if (outcome === 'copied') showToast(LINK_COPIED, { variant: 'neutral' });
    });
  }, [head, showToast]);

  const gone = !valid || (data === null && !isPending);
  const actions: TopBarAction[] =
    head && !gone ? [{ icon: 'share-fat', label: 'Partager', onPress: share }] : [];

  return (
    <Screen>
      <TopBar
        onBack={() => (router.canGoBack() ? router.back() : router.replace('/(tabs)/table'))}
        actions={actions}
        border={scrolled}
      />
      {gone ? (
        <Centered>
          <EmptyState
            mood="surpris"
            title="Article introuvable"
            message="Il n’est plus en ligne : il a peut-être été retiré du blog."
          />
        </Centered>
      ) : isError && !article ? (
        <Centered>
          <EmptyState
            mood="gene"
            title="Connexion perdue"
            message="L’article n’a pas pu se charger."
            action="Réessayer"
            actionAccessibilityLabel="Réessayer de charger l’article"
            actionVariant="secondary"
            onAction={() => void refetch()}
          />
        </Centered>
      ) : (
        <ScrollView
          ref={scroll}
          onScroll={(event) => setScrolled(event.nativeEvent.contentOffset.y > 0)}
          scrollEventThrottle={32}
          contentContainerStyle={{ paddingBottom: 32 }}
        >
          {head ? <Head article={head} full={article} /> : null}
          {article ? (
            <>
              <View
                style={{ paddingHorizontal: 16, paddingTop: 24 }}
                onLayout={(event) => {
                  bodyY.current = event.nativeEvent.layout.y + 24;
                }}
              >
                <ArticleContent
                  blocks={article.body}
                  onLink={onLink}
                  onElsewhere={openOnSite}
                  onHeadingLayout={(anchor, y) => anchors.current.set(anchor, y)}
                />
              </View>
              {article.episodes.length > 0 ? (
                <View style={{ paddingHorizontal: 16, paddingTop: 40, gap: 16 }}>
                  <SectionHeader title="À écouter, à regarder" />
                  <View style={{ gap: 22 }}>
                    {article.episodes.map((episode) => (
                      <EpisodePost key={episode.key} episode={episode} />
                    ))}
                  </View>
                </View>
              ) : null}
              <View style={{ paddingHorizontal: 16, paddingTop: 40 }}>
                <Button
                  // Le liant après le tiret garde l'adresse entière : iOS la coupait en « bento- » et « pop.com ».
                  label={'Lire sur bento-\u2060pop.com'}
                  accessibilityLabel="Lire sur bento-pop.com"
                  variant="secondary"
                  iconRight="arrow-up-right"
                  accessibilityHint="S’ouvre dans le navigateur."
                  onPress={openOnSite}
                />
              </View>
            </>
          ) : (
            <View
              accessible
              accessibilityLabel={isRefetching ? 'Nouvel essai' : 'Chargement de l’article'}
              style={{ paddingTop: 16 }}
            >
              <Skeleton kind="list" rows={4} />
            </View>
          )}
        </ScrollView>
      )}
      <RouteTabBar />
    </Screen>
  );
}

function Centered({ children }: { children: ReactNode }) {
  return <View style={{ flex: 1, justifyContent: 'center', paddingBottom: 48 }}>{children}</View>;
}

/**
 * Le haut de l'article : la couverture pleine largeur en 16:9, la catégorie,
 * le titre, la ligne des auteurs, le chapô. Sans couverture, l'écran commence
 * à la catégorie ; l'aplat jaune reste à la carte du fil (D12).
 */
function Head({ article, full }: { article: FeedArticle; full: FullArticle | null }) {
  const { colors } = useTheme();
  const [titleWidth, setTitleWidth] = useState(0);
  // Le titre ne coupe pas un mot (D24 du 30) : « Thermomètre » se coupait à 200 %.
  const title = useWordFit([article.title], 'title-1', titleWidth);
  return (
    <View>
      {article.coverUrl ? (
        <View
          accessible={article.coverAlt !== ''}
          accessibilityRole="image"
          accessibilityLabel={article.coverAlt || undefined}
          accessibilityElementsHidden={article.coverAlt === ''}
          importantForAccessibility={article.coverAlt === '' ? 'no-hide-descendants' : 'yes'}
          style={{
            aspectRatio: 16 / 9,
            backgroundColor: colors['bg-sunken'],
            borderBottomWidth: 2,
            borderBottomColor: colors.ink,
          }}
        >
          <Image
            source={{ uri: article.coverUrl }}
            style={StyleSheet.absoluteFill}
            contentFit="cover"
            cachePolicy="memory-disk"
            transition={160}
            recyclingKey={article.coverUrl}
          />
        </View>
      ) : null}
      <View style={{ paddingHorizontal: 16, paddingTop: article.coverUrl ? 20 : 8, gap: 12 }}>
        {article.category ? (
          <View style={{ flexDirection: 'row' }}>
            <Sticker label={article.category.name} tone="yolk" />
          </View>
        ) : null}
        {title.probe}
        <Text
          variant="title-1"
          accessibilityRole="header"
          style={title.style}
          onLayout={(event) => setTitleWidth(event.nativeEvent.layout.width)}
        >
          {article.title}
        </Text>
        {/* Sa ligne réservée dès l'ouverture : le chapô ne saute pas à l'arrivée des auteurs. */}
        <Text
          variant="footnote"
          color="text-secondary"
          accessibilityElementsHidden={!full}
          importantForAccessibility={full ? 'auto' : 'no-hide-descendants'}
          accessibilityLabel={full ? articleMetaAccessibilityLabel(full) : undefined}
        >
          {full ? articleMetaLine(full) : '\u00a0'}
        </Text>
        {article.excerpt ? (
          <Text variant="body-l" weight={600}>
            {article.excerpt}
          </Text>
        ) : null}
      </View>
    </View>
  );
}
