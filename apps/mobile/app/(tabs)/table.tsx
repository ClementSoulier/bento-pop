import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Platform,
  RefreshControl,
  View,
  type NativeScrollEvent,
  type NativeSyntheticEvent,
} from 'react-native';
import { router } from 'expo-router';
import { useInfiniteQuery, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  ArticlePost,
  EpisodePost,
  TablePost,
  tablePlateWidth,
  tableSideInset,
  useTableAside,
} from '@/components/feed';
import { useFollowSummary, useFollowsEnabled, useViewer } from '@/components/follows/use-follows';
import { TableBubble, useTableBell } from '@/components/notifications/TableBell';
import { PollBanner } from '@/components/poll/PollBanner';
import { useOpenFind } from '@/components/search/use-open-find';
import { EmptyState, Screen, Skeleton, Spinner, Tabs, Text, TopBar, useTheme } from '@/design';
import { useScreenWidth } from '@/design/structure/column';
import { FlatList } from '@/design/structure/scroll';
import { articlesQueryOptions, type FeedArticle } from '@/lib/articles';
import { isBlockedAccount } from '@/lib/blocked-accounts';
import { EPISODES_GRACE_MS, episodesQueryOptions, type FeedEpisode } from '@/lib/episodes';
import {
  FEED_QUERY_KEY,
  PAGE_SIZE,
  followingFeedQueryKey,
  loadFeedPage,
  loadFollowingPage,
  type FeedCursor,
} from '@/lib/feed';
import { interleaveFeed, type FeedItem, type SiteContent } from '@/lib/feed-merge';
import { selectionFeedback } from '@/lib/haptics';
import { LANDING_URL } from '@/lib/landing-url';
import { ON_WEB } from '@/lib/on-web';
import { usePulledRefresh } from '@/lib/use-pulled-refresh';
import { useBlocked } from '@/state/blocked';
import { useTableFilter } from '@/state/table-filter';
import { supabase } from '@/supabase/client';

/** Des références stables tant que la landing n'a rien rendu, pour `useMemo`. */
const NO_EPISODES: FeedEpisode[] = [];
const NO_ARTICLES: FeedArticle[] = [];
const NO_SITE_CONTENT: SiteContent[] = [];

/** Lu par un lecteur d'écran, jamais vu : le titre de la page dans un navigateur. */
const FOR_EARS = { position: 'absolute', width: 1, height: 1, overflow: 'hidden' } as const;

/** Rien entre deux posts qu'un espace de 22, comme le dossier (`t02`). */
const POST_GAP = 22;

/** Le haut de la liste, sous les onglets, comme `t01`. */
const LIST_TOP = 12;

/**
 * Onglet « La table » : le fil des bentos publiés, du plus récent au plus
 * ancien, coups de cœur compris et distingués sur place, et les épisodes de
 * l'émission et du podcast, chacun à sa date parmi eux.
 *
 * Cf. `docs/UX-02-FIL-LA-TABLE.md`, `docs/UX-19-EPISODES-LA-TABLE.md`, et pour son
 * dessin `docs/UX-33-TABLE-PROFILS-ET-SOCIAL.md` (lot 2) : `t01` à `t03`, la barre
 * de marque et les onglets restés en haut, les `Post` du design, sa logique
 * inchangée (D5).
 *
 * `FlatList` et non `ScrollView` : le défilement infini a besoin
 * d'`onEndReached`, et un post fait plus de 500 pt, donc monter les bentos
 * publiés d'un coup représenterait près de deux mille vues natives.
 */
export default function TableTab() {
  const width = useScreenWidth('feed');
  const { colors } = useTheme();
  const plateWidth = tablePlateWidth(width);
  const sideInset = tableSideInset(width);

  // Chantier 23 (D1, D7) : « Tout le monde » ou « Abonnements », pour qui a
  // un profil ; sans lui, la barre de marque seule.
  const followsOn = useFollowsEnabled();
  const { viewerId, hasProfile } = useViewer();
  const chosen = useTableFilter((s) => s.filter);
  const setFilter = useTableFilter((s) => s.setFilter);
  const showFilter = followsOn && hasProfile;
  const following = showFilter && chosen === 'following';

  const everyone = useInfiniteQuery({
    queryKey: FEED_QUERY_KEY,
    initialPageParam: null as FeedCursor | null,
    queryFn: ({ pageParam }) => loadFeedPage(supabase, pageParam),
    getNextPageParam: (lastPage) => lastPage.nextCursor,
    enabled: !following,
  });
  const followed = useInfiniteQuery({
    queryKey: followingFeedQueryKey(viewerId),
    initialPageParam: null as FeedCursor | null,
    queryFn: ({ pageParam }) => loadFollowingPage(supabase, pageParam),
    getNextPageParam: (lastPage) => lastPage.nextCursor,
    enabled: following,
  });
  const { data, isLoading, isError, isFetchingNextPage, hasNextPage, fetchNextPage, refetch } =
    following ? followed : everyone;
  // Vide, « Abonnements » dit si l'on ne suit personne ou si les comptes
  // suivis n'ont rien publié.
  const viewerSummary = useFollowSummary(following ? viewerId : null);

  const blocked = useBlocked((s) => s.index);
  const bentos = useMemo(
    () =>
      (data?.pages ?? [])
        .flatMap((page) => page.bentos)
        // Filtre local au device (AsyncStorage), donc inapplicable côté
        // serveur : une page de 8 peut rendre 7 posts. Sans importance sur un
        // défilement continu. Par compte depuis le chantier 21 (D8).
        .filter((bento) => !isBlockedAccount(blocked, bento)),
    [data, blocked],
  );

  // Les épisodes et les articles du blog (chantier 36) viennent de la
  // landing, chacun d'un bloc. En panne, elle laisse le fil sans eux et sans
  // message (D9 du 19) : l'erreur se lit comme une liste vide, et la
  // prochaine requête les redemandera.
  const episodesQuery = useQuery(episodesQueryOptions(fetch, LANDING_URL));
  const episodes = episodesQuery.data ?? NO_EPISODES;
  const articlesQuery = useQuery(articlesQueryOptions(fetch, LANDING_URL));
  const articles = articlesQuery.data ?? NO_ARTICLES;
  const siteContents = useMemo<SiteContent[]>(
    () => [...episodes, ...articles],
    [episodes, articles],
  );
  const bentosLoaded = data !== undefined;
  // Ce ne sont pas des comptes : « Abonnements » ne les attend pas et ne les
  // montre pas (D7 du 23, D3 du 36). La seconde de grâce vaut pour les deux
  // requêtes, lancées ensemble.
  const episodesWaitOver = useGrace(
    bentosLoaded,
    following || (episodesQuery.status !== 'pending' && articlesQuery.status !== 'pending'),
    EPISODES_GRACE_MS,
  );
  const waitingForEpisodes = bentosLoaded && !episodesWaitOver;

  // Le fil n'est complet qu'une fois sa dernière page chargée : avant, les
  // contenus du site plus anciens que le dernier bento attendent la suivante.
  const items = useMemo(
    () =>
      bentosLoaded && episodesWaitOver
        ? interleaveFeed(bentos, following ? NO_SITE_CONTENT : siteContents, !hasNextPage)
        : [],
    [bentosLoaded, episodesWaitOver, bentos, siteContents, hasNextPage, following],
  );

  const renderItem = useCallback(
    ({ item }: { item: FeedItem }) =>
      item.type === 'bento' ? (
        <TablePost bento={item.bento} width={plateWidth} />
      ) : item.type === 'episode' ? (
        <EpisodePost episode={item.episode} />
      ) : (
        <ArticlePost article={item.article} />
      ),
    [plateWidth],
  );

  const refetchEpisodes = episodesQuery.refetch;
  const refetchArticles = articlesQuery.refetch;
  const queryClient = useQueryClient();
  const refresh = useCallback(() => {
    void refetchEpisodes();
    void refetchArticles();
    // Le sondage de la semaine se relit aussi au tirer pour rafraîchir (chantier 38).
    void queryClient.invalidateQueries({ queryKey: ['poll'] });
    return refetch();
  }, [refetch, refetchEpisodes, refetchArticles, queryClient]);
  const pull = usePulledRefresh(refresh);

  const onEndReached = useCallback(() => {
    if (hasNextPage && !isFetchingNextPage) void fetchNextPage();
  }, [hasNextPage, isFetchingNextPage, fetchNextPage]);

  // Le filet de la barre, quand le fil défile dessous et qu'aucun onglet ne le
  // porte déjà. React ne rend rien tant que la valeur ne change pas.
  const [scrolled, setScrolled] = useState(false);
  const onScroll = useCallback((event: NativeSyntheticEvent<NativeScrollEvent>) => {
    setScrolled(event.nativeEvent.contentOffset.y > 0);
  }, []);

  // Chantier 43 (A1) : la collection allumée, la cloche des notifications et
  // sa bulle, une fois. Chantier 58 (D17) : les quiz allumés, la loupe de même.
  const bell = useTableBell();

  // Chantier 51 (planche 1) : sur un ordinateur, le sondage passe dans la seconde
  // colonne, à côté du fil.
  const aside = useTableAside();

  return (
    <Screen column="feed">
      {/* La page n'a pas de grand titre : un navigateur en veut un, pour les oreilles. */}
      {ON_WEB ? (
        <Text variant="title-1" accessibilityRole="header" style={FOR_EARS}>
          La table
        </Text>
      ) : null}
      {/* Un conteneur qui commence avec la barre : la bulle d'un bouton s'y
          pose par-dessus le fil, et y reçoit ses touchers. */}
      <View style={{ flex: 1 }}>
        {/* Hors de la liste : la barre de marque et les onglets restent en haut au
          défilement, comme `t02`. */}
        <TopBar variant="brand" border={!showFilter && scrolled} actions={bell.actions}>
          {showFilter ? (
            <Tabs
              items={['Tout le monde', 'Abonnements']}
              value={following ? 1 : 0}
              onChange={(index) => {
                // Une sélection légère au changement d'onglet, rien en retouchant
                // le courant (le guide, comme la barre d'onglets au 31).
                if (index !== (following ? 1 : 0)) selectionFeedback();
                setFilter(index === 1 ? 'following' : 'all');
              }}
            />
          ) : null}
        </TopBar>
        {/* Chantier 38 (D4) : le sondage de la semaine, sous les onglets, aux deux
          onglets, hors de la liste comme eux. */}
        {aside ? null : <PollBanner sideInset={sideInset} />}
        <FlatList
          data={items}
          keyExtractor={(item) => item.key}
          renderItem={renderItem}
          ItemSeparatorComponent={PostGap}
          ListHeaderComponent={aside}
          ListHeaderComponentStyle={aside ? { position: 'static' } : undefined}
          // La barre d'onglets est un frère de l'écran, pas un calque par-dessus :
          // la liste s'arrête déjà au-dessus d'elle. Il ne reste à réserver que de
          // quoi ne pas coller le pied de liste au bord. Des marges et non une
          // largeur, cf. `feedSideInset`.
          contentContainerStyle={{
            paddingTop: LIST_TOP,
            paddingBottom: 32,
            paddingHorizontal: sideInset,
          }}
          ListEmptyComponent={
            isLoading || waitingForEpisodes ? (
              <Loading />
            ) : isError ? (
              <EmptyState
                mood="gene"
                title="Oups, ça coince"
                message="On n'arrive pas à charger les bentos. Vérifie ta connexion et réessaie."
                action="Réessayer"
                actionVariant="secondary"
                onAction={pull.onRefresh}
              />
            ) : following ? (
              <FollowingEmpty followsSomeone={(viewerSummary.data?.following ?? 0) > 0} />
            ) : (
              <EmptyState
                title="La table est vide"
                message="Sois le premier à dresser la tienne."
                action="Composer mon bento"
                onAction={() => router.replace('/(tabs)/compose')}
              />
            )
          }
          ListFooterComponent={
            <Footer
              loadingMore={isFetchingNextPage}
              exhausted={!hasNextPage && bentos.length > PAGE_SIZE}
            />
          }
          onEndReached={onEndReached}
          onEndReachedThreshold={0.6}
          onScroll={onScroll}
          scrollEventThrottle={32}
          refreshControl={
            <RefreshControl
              refreshing={pull.refreshing}
              onRefresh={pull.onRefresh}
              tintColor={colors['text-primary']}
            />
          }
          // Un post occupe presque un écran : en monter deux d'avance suffit,
          // et `windowSize` à 3 borne à environ quatre posts vivants.
          initialNumToRender={2}
          maxToRenderPerBatch={2}
          windowSize={3}
          // Android seulement : sur iOS, cette option laisse des cellules
          // blanches sur les listes à cellules hautes, ce qui est exactement
          // notre cas.
          removeClippedSubviews={Platform.OS === 'android'}
        />
        {bell.coachmark ? (
          <TableBubble
            which={bell.coachmark}
            beside={bell.coachmark === 'loupe' ? (bell.actions?.length ?? 1) - 1 : 0}
            onDismiss={bell.dismiss}
          />
        ) : null}
      </View>
    </Screen>
  );
}

function PostGap() {
  return <View style={{ height: POST_GAP }} />;
}

/**
 * Vrai dès que `settled`, ou `ms` après que `armed` l'est devenu.
 *
 * Le fil attend ainsi les épisodes une fois ses bentos arrivés, au plus
 * `EPISODES_GRACE_MS` : arrivés après, ils pousseraient vers le bas un fil
 * déjà affiché, l'épisode le plus récent se plaçant souvent en tête. Une
 * landing lente ou en panne ne retient pas le fil davantage (D9, D14 du 19).
 */
function useGrace(armed: boolean, settled: boolean, ms: number): boolean {
  const [expired, setExpired] = useState(false);
  useEffect(() => {
    if (!armed || settled || expired) return;
    const timer = setTimeout(() => setExpired(true), ms);
    return () => clearTimeout(timer);
  }, [armed, settled, expired, ms]);
  return settled || expired;
}

/**
 * Deux squelettes de post plutôt qu'un indicateur centré (D10) : la hauteur de
 * l'écran ne saute pas à l'arrivée des données, et l'on voit la forme de ce qui
 * arrive.
 */
function Loading() {
  return (
    <View style={{ gap: POST_GAP }}>
      <Skeleton kind="post" />
      <Skeleton kind="post" />
    </View>
  );
}

/**
 * « Abonnements » vide (D7 du 23) : on ne suit encore personne, et « Trouver »
 * y mène ; ou les comptes suivis n'ont encore rien publié.
 */
function FollowingEmpty({ followsSomeone }: { followsSomeone: boolean }) {
  const openFind = useOpenFind();
  return followsSomeone ? (
    <EmptyState title="Les comptes que tu suis n’ont encore rien publié." />
  ) : (
    <EmptyState
      title="Tu ne suis encore personne."
      action="Trouver des comptes"
      onAction={() => openFind()}
    />
  );
}

/**
 * Un défilement qui s'arrête sans rien dire laisse croire à un chargement
 * bloqué. Le message final n'apparaît qu'au-delà d'une page, sinon il
 * s'afficherait sous les deux ou trois premiers bentos d'une base neuve.
 */
function Footer({ loadingMore, exhausted }: { loadingMore: boolean; exhausted: boolean }) {
  if (loadingMore) {
    return (
      <View style={{ paddingVertical: 20, alignItems: 'center' }}>
        <Spinner />
      </View>
    );
  }
  if (!exhausted) return null;
  return (
    <Text
      variant="footnote"
      color="text-secondary"
      style={{ paddingTop: POST_GAP, paddingHorizontal: 16, textAlign: 'center' }}
    >
      C&apos;est tout pour l&apos;instant. À toi de jouer.
    </Text>
  );
}
