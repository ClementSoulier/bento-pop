import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Linking,
  ScrollView,
  View,
  useWindowDimensions,
  type NativeScrollEvent,
  type NativeSyntheticEvent,
} from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { useInfiniteQuery, useQuery } from '@tanstack/react-query';
import { popyKeyFor } from '@bento-pop/supabase-mobile/bento';
import { ShareCard } from '@/design/bento/ShareCard';
import { SkeletonBar, useSkeletonPulse } from '@/design/overlays/Skeleton';
import {
  ActionBar,
  ActionSheet,
  Avatar,
  BentoSkeleton,
  Button,
  Chip,
  Dialog,
  EmptyState,
  PostPlate,
  ProfileHeader,
  STICKER_RISE,
  Screen,
  SectionHeader,
  StatusPill,
  Text,
  TopBar,
  popyTint,
  profileStat,
  useTheme,
  type ActionSheetAction,
  type IconName,
  type ProfileHeaderStat,
  type TopBarAction,
} from '@/design';
import type { ProfileAction } from '@/design/social/ProfileHeader';
import { RouteTabBar } from '@/components/RouteTabBar';
import { warningFeedback } from '@/lib/haptics';
import { useBentoActions } from '@/components/social/use-bento-actions';
import { TablePost, stickerFor, tablePlateWidth, tableSideInset } from '@/components/feed';
import { useToast } from '@/components/primitives';
import {
  bentoMatchesQueryOptions,
  matchesPillAccessibilityLabel,
  visibleMatches,
} from '@/lib/matches';
import type { PublicBento, PublicBentoRef } from '@/lib/public-bento';
import { publicBentoQueryOptions } from '@/lib/public-bento-query';
import { publicPageState } from '@/lib/public-page-state';
import { sharedSlots } from '@/lib/compose-slots';
import { publicBentoLabel } from '@/lib/share';
import { shareBentoImage } from '@/lib/share-image';
import { useIsOffline } from '@/lib/use-is-offline';
import { bentoVisitsQueryOptions } from '@/lib/visits';
import { followSegment, profileDateLine, type FollowButtonModel } from '@/lib/follows';
import { useSocialLinks, useSocialLinksEnabled } from '@/components/social-links/use-social-links';
import {
  shownNetworks,
  socialLinkHint,
  socialLinkLabel,
  socialProfileUrl,
} from '@/lib/social-links';
import {
  useFollowButton,
  useFollowSummary,
  useFollowsEnabled,
  useViewer,
} from '@/components/follows/use-follows';
import { useBlocked } from '@/state/blocked';
import { useSession, useViewerAccount } from '@/state/session';
import { publicSupabase, supabase } from '@/supabase/client';
import { redirectPath, resolvePseudoQueryOptions } from '@/lib/pseudo-redirect';
import { accountBentosQueryOptions } from '@/lib/account-bentos';
import { bentoRoute } from '@/lib/bento-address';
import { accountBentoTitle, type FeedBento } from '@/lib/feed';
import { WhySection, PROFILE_SECTION_GAP } from '@/components/whys/WhySection';
import { AchievementSection } from '@/components/achievements/AchievementSection';

/** En route, `/u/<pseudo>`, ou dans l'onglet Profil pour son propre compte. */
type AccountMode = 'route' | 'tab';

/**
 * L'avatar monte de 18 sous la barre du haut, comme sur `r01` ; la barre reste
 * sans fond tant que rien ne défile, et l'avatar s'y voit entier (D8).
 */
const AVATAR_RISE = 18;

/** Au-delà, le pseudo est passé sous la barre : elle le prend pour titre (`r02`). */
const TITLE_AFTER = 120;

/** À cette distance du bas, la page suivante de la liste se charge. */
const LIST_NEAR_END = 600;

/** L'écart de la page entre les boutons de l'en-tête et le plateau, le 14 de `r01`. */
const PLATE_GAP = 14;

/**
 * Page publique d'un compte, `/u/<pseudo>`, et d'un bento nommé,
 * `/u/<pseudo>/<slug>` : cible des liens de partage et, depuis le chantier 6,
 * de toute la recherche. Lecture seule.
 *
 * Les deux routes rendent ce même écran. Sans `slug`, le contenu principal est
 * le bento principal du compte, et ses autres bentos sont listés dessous : les
 * liens déjà partagés gardent donc leur contenu (chantier 16, D5).
 *
 * Cet écran ne décide rien, il rend. Les données viennent de `public-bento.ts`
 * par `public-bento-query.ts`, et l'état à montrer de `public-page-state.ts`,
 * testés sans appareil. Cf. `docs/UX-07-PAGE-BENTO-PUBLIQUE-MOBILE.md`.
 *
 * Depuis le chantier 21, c'est le profil du compte (D1), et l'onglet Profil rend
 * ce même écran pour son propre compte (D3), cf. `AccountScreen`. Depuis le
 * chantier 33 (lot 4, `r01` à `r06`, `u04`, `u06`), il a le dessin du design :
 * une page qui défile, sur le fond clair, sous la barre d'onglets (D7), son
 * `ProfileHeader`, son plateau en `feed`, sa barre d'actions, ses pourquoi, ses
 * succès et ses autres bentos ; sa logique est celle d'avant (D5).
 */
export default function PublicBentoRoute() {
  const { pseudo: rawPseudo, slug: rawSlug } = useLocalSearchParams<{
    pseudo: string;
    slug?: string;
  }>();
  // `undefined` sur `/u/<pseudo>` : c'est la page du compte, pas celle d'un
  // bento nommé, et les deux ont leur propre entrée de cache.
  return <AccountScreen pseudo={rawPseudo ?? ''} slug={rawSlug ?? null} mode="route" />;
}

/**
 * La page d'un compte, en route, `/u/<pseudo>`, ou dans l'onglet Profil pour
 * son propre compte (chantier 21, D3). Dans l'onglet, la barre du haut porte
 * « Modifier le profil » et « Réglages » plutôt que le retour.
 */
export function AccountScreen({
  pseudo,
  slug,
  mode,
}: {
  pseudo: string;
  slug: string | null;
  mode: AccountMode;
}) {
  const { size } = useTheme();
  const ownPseudo = useSession((s) => s.profile?.pseudo);
  const isOffline = useIsOffline();

  // Client sans session : la page ne doit jamais attendre l'authentification,
  // cf. `supabase/public-reads.ts`.
  const { data, isError, isFetching, refetch } = useQuery(
    publicBentoQueryOptions(publicSupabase, pseudo, slug),
  );
  const state = publicPageState({ ownPseudo, data, isError, isFetching, isOffline });

  // Chantier 8 : chaque affichage d'un bento trouvé compte une visite, par le
  // client avec session, le seul qui laisse la base reconnaître le
  // propriétaire, pour qui elle ne compte rien. Une requête à part : le
  // compteur n'attend jamais la page, et la page ne l'attend pas.
  const { data: visits } = useQuery({
    ...bentoVisitsQueryOptions(supabase, state.kind === 'found' ? state.bento.id : '', 'visit'),
    enabled: state.kind === 'found',
  });

  // Chantier 20 : les mêmes goûts, une requête à part elle aussi, par le client
  // sans session, les matchs étant les mêmes pour tous. Sans les comptes bloqués
  // sur l'appareil (D13 du 20), ni les bentos de qui regarde : le nombre est
  // celui de la liste qu'il ouvre.
  const { data: matches } = useQuery({
    ...bentoMatchesQueryOptions(publicSupabase, state.kind === 'found' ? state.bento.id : ''),
    enabled: state.kind === 'found',
  });
  const blocked = useBlocked((s) => s.index);
  const viewer = useViewerAccount();
  const matchCount = matches ? visibleMatches(matches, blocked, viewer).length : 0;

  // De retour en ligne après un échec, la page se recharge d'elle-même : sans
  // ça, « Connexion perdue » resterait affiché une fois le bandeau hors ligne
  // disparu. Seulement au retour : relancer à chaque erreur doublerait les
  // tentatives et repousserait l'écran d'erreur au-delà de sa borne.
  const wasOffline = useRef(isOffline);
  useEffect(() => {
    const cameBackOnline = wasOffline.current && !isOffline;
    wasOffline.current = isOffline;
    if (cameBackOnline && isError) void refetch();
  }, [isOffline, isError, refetch]);

  // Chantier 21 (D6) : un pseudo introuvable a peut-être changé. La base dit
  // quel pseudo l'a remplacé, et l'adresse est remplacée, le bento nommé
  // compris. Le temps de la réponse, la page reste en chargement plutôt que de
  // dire « introuvable ».
  const redirect = useQuery({
    ...resolvePseudoQueryOptions(publicSupabase, pseudo),
    enabled: mode === 'route' && state.kind === 'not-found' && pseudo !== '',
  });
  const redirectTo = redirect.data ?? null;
  useEffect(() => {
    if (redirectTo) router.replace(redirectPath(redirectTo, slug));
  }, [redirectTo, slug]);
  const resolving =
    mode === 'route' &&
    state.kind === 'not-found' &&
    (redirect.fetchStatus === 'fetching' || redirectTo !== null);

  // La barre du haut prend son fond dès que la page défile, puis le pseudo pour
  // titre et un filet, comme `r02` ; React ne rend rien tant que rien ne change.
  const [under, setUnder] = useState(false);
  const [titled, setTitled] = useState(false);
  const onScrollY = useCallback((y: number) => {
    setUnder(y > 0);
    setTitled(y > TITLE_AFTER);
  }, []);

  const [optionsOpen, setOptionsOpen] = useState(false);
  const optionsFor =
    state.kind === 'found' && !state.isOwn
      ? { pseudo: state.bento.pseudo, bentoId: state.bento.id, userId: state.bento.userId }
      : null;
  // Arrivé par un lien partagé sur `/u/<pseudo>/<slug>`, il n'y a rien
  // derrière : « Retour » mène alors au compte, pas au composer, sinon la page
  // d'un bento nommé est un cul-de-sac.
  const fallback = slug && pseudo ? (`/u/${pseudo}` as const) : '/(tabs)/compose';
  const actions: TopBarAction[] =
    mode === 'tab'
      ? [
          {
            icon: 'pencil-simple-line',
            label: 'Modifier le profil',
            onPress: () => router.push('/profile/edit'),
          },
          { icon: 'gear-six', label: 'Réglages', onPress: () => router.push('/settings') },
        ]
      : optionsFor
        ? [
            {
              icon: 'dots-three',
              label: `Options pour @${optionsFor.pseudo}`,
              onPress: () => setOptionsOpen(true),
            },
          ]
        : [];
  const shownPseudo = state.kind === 'found' ? state.bento.pseudo : pseudo;

  return (
    <Screen>
      <View style={{ flex: 1 }}>
        {state.kind === 'found' ? (
          <FoundPage
            bento={state.bento}
            others={state.others}
            visits={visits}
            isOwn={state.isOwn}
            matchCount={matchCount}
            top={size.topbar - AVATAR_RISE}
            onScrollY={onScrollY}
          />
        ) : (
          <View style={{ flex: 1, marginTop: size.topbar }}>
            {state.kind === 'loading' || resolving ? (
              <LoadingPage pseudo={pseudo} />
            ) : state.kind === 'not-found' ? (
              <Centered>
                <EmptyState
                  mood="surpris"
                  title="Bento introuvable"
                  message={
                    slug
                      ? `Aucun bento publié à l'adresse @${pseudo}/${slug}.`
                      : `Aucun bento publié à l'adresse @${pseudo}. Il a peut-être été supprimé, ou le pseudo n'existe pas (encore).`
                  }
                />
              </Centered>
            ) : state.kind === 'nothing-online' ? (
              // Avec un slug, l'adresse nomme un bento précis : dire « ce compte
              // n'a rien en ligne » serait faux, il peut en avoir d'autres.
              slug ? (
                <Centered>
                  <EmptyState
                    mood="surpris"
                    title="Bento introuvable"
                    message={`@${state.pseudo} n'a pas de bento à l'adresse ${slug}.`}
                    action="Voir son bento"
                    actionAccessibilityLabel={`Voir le bento de @${state.pseudo}`}
                    actionVariant="secondary"
                    onAction={() => router.replace(`/u/${state.pseudo}` as const)}
                  />
                </Centered>
              ) : state.isOwn ? (
                <NotPublished
                  pseudo={state.pseudo}
                  label="Pas en ligne"
                  onResume={() => router.replace('/(tabs)/compose')}
                />
              ) : (
                <Centered>
                  <EmptyState
                    title="Rien en ligne"
                    message={`@${state.pseudo} n'a pas de bento en ligne.`}
                  />
                </Centered>
              )
            ) : (
              <Centered>
                <EmptyState
                  mood="gene"
                  title="Connexion perdue"
                  message={`Le bento de @${pseudo} n'a pas pu se charger.`}
                  action="Réessayer"
                  actionAccessibilityLabel={`Réessayer de charger le bento de @${pseudo}`}
                  actionVariant="secondary"
                  onAction={() => void refetch()}
                />
              </Centered>
            )}
          </View>
        )}
        {/* Posée sur la page, qui défile dessous. */}
        <View style={{ position: 'absolute', top: 0, left: 0, right: 0 }}>
          <TopBar
            title={titled ? `@${shownPseudo}` : undefined}
            border={titled}
            transparent={!under}
            onBack={
              mode === 'route'
                ? () => (router.canGoBack() ? router.back() : router.replace(fallback))
                : undefined
            }
            actions={actions}
          />
        </View>
      </View>
      {/* Poussée sur les onglets, la page garde leur barre (D7 ; D4 du 31). */}
      {mode === 'route' ? <RouteTabBar /> : null}
      {optionsFor ? (
        <OptionsSheet
          visible={optionsOpen}
          onClose={() => setOptionsOpen(false)}
          pseudo={optionsFor.pseudo}
          bentoId={optionsFor.bentoId}
          userId={optionsFor.userId}
        />
      ) : null}
    </Screen>
  );
}

function Centered({ children }: { children: React.ReactNode }) {
  return <View style={{ flex: 1, justifyContent: 'center', paddingBottom: 48 }}>{children}</View>;
}

/**
 * Un compte sans bento en ligne, sur son propre profil (`r03`) : son avatar, son
 * pseudo, « Pas encore publié » et de quoi reprendre son bento. Avant la première
 * publication, il n'a pas encore de pseudo (chantier 9) : « @… » et Popy content.
 */
export function NotPublished({
  pseudo,
  label = 'Pas encore publié',
  onResume,
}: {
  pseudo: string | null;
  label?: string;
  onResume: () => void;
}) {
  // L'avatar choisi au profil, suivi s'il change ; sans pseudo, Popy content.
  const avatar = useSession((s) => s.profile?.avatar);
  const popy = pseudo ? popyKeyFor(pseudo, avatar) : 'content';
  return (
    <View style={{ alignItems: 'center', gap: 14, paddingTop: 40, paddingHorizontal: 24 }}>
      <Avatar mood={popy} color={popyTint(popy)} size="xl" />
      <Text
        variant="title-2"
        accessibilityRole="header"
        style={{ marginTop: 6, textAlign: 'center' }}
      >
        {pseudo ? `@${pseudo}` : '@…'}
      </Text>
      <StatusPill label={label} tone="pending" />
      <View style={{ alignSelf: 'stretch', marginTop: 10 }}>
        <Button
          block
          icon="squares-four"
          label="Reprendre mon bento"
          accessibilityLabel="Reprendre mon bento dans le composer"
          onPress={onResume}
        />
      </View>
    </View>
  );
}

/**
 * Le chargement tient la place de la page à venir : l'avatar, le pseudo, la date,
 * puis le plateau, au gabarit du guide (D10). Un seul élément pour le lecteur
 * d'écran, qui dit ce qui charge.
 */
function LoadingPage({ pseudo }: { pseudo: string }) {
  const pulse = useSkeletonPulse();
  const { width } = useWindowDimensions();
  return (
    <View
      accessible
      accessibilityLabel={`Chargement du bento de @${pseudo}`}
      style={{ alignItems: 'center', gap: 10, paddingHorizontal: tableSideInset(width) }}
    >
      <SkeletonBar pulse={pulse} style={{ width: 96, height: 96, borderRadius: 48 }} />
      <SkeletonBar pulse={pulse} style={{ width: 160, height: 24, borderRadius: 6 }} />
      <SkeletonBar pulse={pulse} style={{ width: 200, height: 16, borderRadius: 6 }} />
      <View style={{ alignSelf: 'stretch', marginTop: 16 }}>
        <BentoSkeleton count={6} />
      </View>
    </View>
  );
}

/** « Suivre », « Abonné » et « Demandé » au dessin des boutons de `r04` et `r14`. */
function followLook(model: FollowButtonModel): { icon: IconName; primary: boolean } {
  if (model.label === 'Abonné') return { icon: 'check', primary: false };
  if (model.label === 'Demandé') return { icon: 'clock', primary: false };
  return { icon: 'user-plus', primary: true };
}

function FoundPage({
  bento,
  others,
  visits,
  isOwn,
  matchCount,
  top,
  onScrollY,
}: {
  bento: PublicBento;
  /** Les autres bentos publiés du compte. Vide tant qu'il n'en a qu'un. */
  others: PublicBentoRef[];
  /**
   * Le compteur de visites (chantier 8). `null` quand son propriétaire le masque,
   * `undefined` tant que la base n'a pas répondu.
   */
  visits: number | null | undefined;
  isOwn: boolean;
  /** Les mêmes goûts, bloqués retirés (chantier 20). */
  matchCount: number;
  /** Le haut de la page, sous la barre, l'avatar montant dessous (D8). */
  top: number;
  onScrollY: (y: number) => void;
}) {
  const { width } = useWindowDimensions();
  const plateWidth = tablePlateWidth(width);
  const sideInset = tableSideInset(width);
  const showToast = useToast((s) => s.show);
  const shareImageRef = useRef<View>(null);
  const [sharing, setSharing] = useState(false);
  const shareSlots = useMemo(
    () => sharedSlots(bento.cases, bento.slots),
    [bento.cases, bento.slots],
  );
  const { heart, bubble, onLike, onComment } = useBentoActions(bento.id, bento.userId);

  // Chantier 21 (D1, D2, D11) : ses autres bentos, sous la page, en entier. Par
  // le client sans session, comme la page, et à part d'elle : le premier écran
  // ne les attend jamais. Une page de plus quand on approche du bas.
  const accountBentos = useInfiniteQuery(
    accountBentosQueryOptions(publicSupabase, bento.userId ?? '', {
      id: bento.id,
      isPrimary: bento.isPrimary,
    }),
  );
  const listed = useMemo(
    () => (accountBentos.data?.pages ?? []).flatMap((page) => page.bentos),
    [accountBentos.data],
  );
  const { hasNextPage, isFetchingNextPage, fetchNextPage } = accountBentos;
  const onScroll = useCallback(
    ({ nativeEvent }: NativeSyntheticEvent<NativeScrollEvent>) => {
      const { layoutMeasurement, contentOffset, contentSize } = nativeEvent;
      onScrollY(contentOffset.y);
      if (!hasNextPage || isFetchingNextPage) return;
      if (layoutMeasurement.height + contentOffset.y >= contentSize.height - LIST_NEAR_END) {
        void fetchNextPage();
      }
    },
    [hasNextPage, isFetchingNextPage, fetchNextPage, onScrollY],
  );

  const onShare = async () => {
    if (sharing) return;
    setSharing(true);
    try {
      const imageUrls = Object.values(bento.slots)
        .map((s) => s?.imageUrl)
        .filter((u): u is string => Boolean(u));
      const outcome = await shareBentoImage(
        bento.pseudo,
        shareImageRef,
        imageUrls,
        bento.slug,
        bento.isPrimary,
      );
      // Sur le web seulement : un toast, comme les autres retours (D11).
      if (outcome === 'copied') {
        showToast('Lien copié. Tu peux le coller où tu veux.', { variant: 'neutral' });
      } else if (outcome === 'unsupported') {
        showToast('Partage non supporté sur ce navigateur.', { variant: 'danger' });
      }
    } finally {
      setSharing(false);
    }
  };

  // La date garde ses deux formes (D16) : courte avec les abonnés, « publié le 28
  // oct. 2026 », longue sans, « bento publié le 28 octobre 2026 » ; le titre de
  // l'édition devant elle. Le nom et les nombres ont leur place à eux.
  const followsOn = useFollowsEnabled();
  const { hasProfile } = useViewer();
  const { data: summary } = useFollowSummary(bento.userId);
  const segment = followsOn ? followSegment(summary) : null;
  const meta = profileDateLine({
    displayName: null,
    editionTitle: bento.editionTitle,
    publishedAt: bento.publishedAt,
    visits: null,
    segment,
  }).head;
  // Le lecteur d'écran entend la date en toutes lettres, comme avant : « sept. »
  // pourrait s'entendre « sept ».
  const spokenMeta = profileDateLine({
    displayName: bento.displayName,
    editionTitle: bento.editionTitle,
    publishedAt: bento.publishedAt,
    visits: null,
    segment: null,
  }).accessibilityLabel.replace(/ · /g, ', ');
  const ownerId = bento.userId;

  // Les nombres (D16) : les abonnés quand les abonnements sont ouverts, vers ses
  // listes ; les visites quand il les montre ; les mêmes goûts dès un compte en
  // commun, vers leur liste. Accordés au nombre.
  const stats: ProfileHeaderStat[] = [];
  if (followsOn && summary && ownerId) {
    stats.push({
      ...profileStat('followers', summary.followers),
      onPress: () =>
        router.push({
          pathname: '/follows/[userId]',
          params: { userId: ownerId, pseudo: bento.pseudo },
        }),
    });
  }
  if (typeof visits === 'number') stats.push(profileStat('visits', visits));
  if (matchCount > 0) {
    stats.push({
      ...profileStat('matches', matchCount),
      accessibilityLabel: matchesPillAccessibilityLabel(matchCount, isOwn),
      onPress: () =>
        router.push({
          pathname: '/matches/[bentoId]',
          params: { bentoId: bento.id, pseudo: bento.pseudo, own: isOwn ? '1' : '0' },
        }),
    });
  }

  // D5 du 23 : « Suivre » à la place de « Compose le tien », pour qui a un profil.
  // Rien quand la base a coupé les abonnements, qui rend alors `null`.
  const follow = useFollowButton(ownerId ?? '', bento.pseudo);
  const showFollow = followsOn && !isOwn && hasProfile && ownerId !== null && summary !== null;
  const look = followLook(follow.model);
  const main: ProfileAction = isOwn
    ? {
        label: 'Modifier',
        icon: 'squares-four',
        accessibilityLabel: 'Modifier mon bento',
        onPress: () => router.replace('/(tabs)/compose'),
      }
    : showFollow
      ? {
          label: follow.model.label,
          icon: look.icon,
          variant: look.primary ? 'primary' : 'secondary',
          loading: follow.busy,
          accessibilityLabel: follow.model.accessibilityLabel,
          accessibilityHint: follow.model.accessibilityHint,
          onPress: follow.onPress,
        }
      : {
          label: 'Compose le tien',
          icon: 'plus',
          variant: 'primary',
          onPress: () => router.replace('/(tabs)/compose'),
        };
  // « Partager » en principal sur son profil, en second ailleurs ; « Préparation… »
  // le temps de l'image (`u06`).
  const share: ProfileAction = {
    label: sharing ? 'Préparation…' : 'Partager',
    icon: sharing ? undefined : 'share-fat',
    variant: isOwn ? 'primary' : 'secondary',
    loading: sharing,
    accessibilityLabel: sharing ? "Génération de l'image en cours" : 'Partager le bento',
    onPress: () => void onShare(),
  };

  // Chantier 25 (D2, D3) : ses réseaux, s'il les montre.
  const socialOn = useSocialLinksEnabled();
  const { data: links } = useSocialLinks(ownerId);
  const socials = (socialOn ? shownNetworks(links ?? null) : []).map(({ network, handle }) => ({
    network,
    accessibilityLabel: socialLinkLabel(network, bento.pseudo, handle),
    accessibilityHint: socialLinkHint(network),
    onPress: () => void Linking.openURL(socialProfileUrl(network, handle)),
  }));

  const popy = popyKeyFor(bento.pseudo, bento.avatar);
  // Une édition dit déjà son titre devant la date : l'étiquette le tait.
  const sticker = stickerFor(bento, { edition: false });

  return (
    // La page commence sous la barre, l'avatar remontant de 18 dessous : elle y
    // passe en défilant, cachée par la barre devenue opaque. Posée plus bas que
    // la barre, elle se lit après elle, iOS rangeant les éléments par position.
    <View style={{ flex: 1, marginTop: top }}>
      <ScrollView
        onScroll={onScroll}
        scrollEventThrottle={32}
        contentContainerStyle={{ paddingBottom: 32, paddingHorizontal: sideInset }}
        showsVerticalScrollIndicator={false}
      >
        <ProfileHeader
          handle={`@${bento.pseudo}`}
          name={bento.displayName}
          meta={meta}
          metaAccessibilityLabel={spokenMeta}
          mood={popy}
          color={popyTint(popy)}
          socials={socials}
          stats={stats}
          actions={[main, share]}
        />
        <BentoStrip pseudo={bento.pseudo} others={others} sideInset={sideInset} />
        {/* L'étiquette dépasse du plateau de `STICKER_RISE` : il descend d'autant,
            et elle garde sous les boutons l'écart de 14 de la page, au lieu de
            se coller à « Partager » et de couvrir son ombre (retour de recette
            de la 2.0.0, 1er décembre 2026). */}
        <View style={{ marginTop: PLATE_GAP + (sticker ? STICKER_RISE : 0) }}>
          <PostPlate slots={shareSlots} width={plateWidth} sticker={sticker} />
        </View>
        <View style={{ marginTop: 10 }}>
          <ActionBar heart={heart} bubble={bubble} onLike={onLike} onComment={onComment} />
        </View>
        {/* Chantier 12 (D1) : sous la boîte. */}
        <WhySection
          bentoId={bento.id}
          pseudo={bento.pseudo}
          slug={bento.isPrimary ? null : bento.slug}
          cases={bento.cases}
          slots={bento.slots}
          whys={bento.whys}
          isOwn={isOwn}
        />
        {/* Chantier 27 (D2) : ses succès, après les pourquoi ; rien sans eux. Chacun
            se touche et dit ce qu'il récompense (D3 du retour de recette). */}
        <AchievementSection userId={bento.userId} pseudo={bento.pseudo} isOwn={isOwn} />
        <AccountBentoList bentos={listed} isOwn={isOwn} width={plateWidth} />
      </ScrollView>
      <ActionSheet {...follow.sheet} />

      {/*
        L'image partagée (D14 du 32), rendue HORS de la zone visible par
        `translateX`, pas par `opacity: 0` : iOS saute le rendu des textes à
        police custom d'une vue transparente, le pseudo manquait. Avec un
        transform, la vue est pleinement rendue, à 3000 pt à droite. Cachée
        aux lecteurs d'écran : ce n'est pas un élément de la page.

        Sœur du `ScrollView` et non enfant : absolue mais dimensionnée, elle
        n'a rien à faire dans un conteneur défilant.
      */}
      <View
        pointerEvents="none"
        collapsable={false}
        accessibilityElementsHidden
        importantForAccessibility="no-hide-descendants"
        style={{
          position: 'absolute',
          top: 0,
          left: 0,
          width: 1080,
          height: 1920,
          transform: [{ translateX: 3000 }],
        }}
      >
        <ShareCard
          ref={shareImageRef}
          pseudo={bento.pseudo}
          slots={shareSlots}
          editionTitle={bento.editionTitle}
          address={publicBentoLabel(bento.pseudo, bento.slug, bento.isPrimary)}
        />
      </View>
    </View>
  );
}

/**
 * Les autres bentos publiés du compte, en `Chip` sous les deux boutons (D2) :
 * « Bento principal » puis ses éditions et ses autres bentos, comme la liste du
 * bas. Rien tant qu'il n'en a qu'un. La bande déborde jusqu'aux bords de l'écran.
 */
function BentoStrip({
  pseudo,
  others,
  sideInset,
}: {
  pseudo: string;
  others: PublicBentoRef[];
  sideInset: number;
}) {
  if (others.length === 0) return null;
  return (
    <ScrollView
      horizontal
      showsHorizontalScrollIndicator={false}
      style={{ marginTop: 14, marginHorizontal: -sideInset, flexGrow: 0 }}
      contentContainerStyle={{ paddingHorizontal: sideInset, gap: 8 }}
    >
      {others.map((other) => (
        <Chip
          key={other.id}
          label={accountBentoTitle(other)}
          accessibilityLabel={
            other.isPrimary
              ? `Voir le bento principal de @${pseudo}`
              : `Voir le bento ${accountBentoTitle(other)} de @${pseudo}`
          }
          onPress={() => router.push(bentoRoute(pseudo, other.slug, other.isPrimary))}
        />
      ))}
    </ScrollView>
  );
}

/**
 * Les autres bentos du compte, sous la page (chantier 21, D1, D2), en `Post` du
 * design (D2 du 33), chacun en entier, son en-tête disant son édition ou
 * « Bento principal » plutôt que son auteur, déjà en tête de page. Rien tant que
 * le compte n'a qu'un bento : la page ne change pas d'un point.
 */
function AccountBentoList({
  bentos,
  isOwn,
  width,
}: {
  bentos: readonly FeedBento[];
  isOwn: boolean;
  width: number;
}) {
  if (bentos.length === 0) return null;
  return (
    <View style={{ marginTop: PROFILE_SECTION_GAP, gap: 12 }}>
      <SectionHeader title={isOwn ? 'Tes autres bentos' : 'Ses autres bentos'} />
      <View style={{ gap: 22 }}>
        {bentos.map((other) => (
          <TablePost key={other.bentoId} bento={other} width={width} labelFor="bento" />
        ))}
      </View>
    </View>
  );
}

/**
 * Les options du bento d'autrui (`r07`) : signaler le bento ou son compte,
 * bloquer ou débloquer. Signaler ouvre la feuille « Signaler » (D12), et le
 * blocage s'écrit aussi en base (D9 du 22). Le menu et la confirmation sont ceux
 * du design (D11) ; le bouton est le `dots-three` de la barre.
 *
 * Ce qu'ouvre une option attend que le menu soit sorti, et le départ de la page
 * que la confirmation le soit : iOS refuse une fenêtre présentée pendant qu'une
 * autre se ferme, et l'app restait figée (lot 4 du 32).
 */
function OptionsSheet({
  visible,
  onClose,
  pseudo,
  bentoId,
  userId,
}: {
  visible: boolean;
  onClose: () => void;
  pseudo: string;
  bentoId: string;
  /** Le compte bloqué, retenu avec son pseudo (chantier 21, D8). */
  userId: string | null;
}) {
  const isBlocked = useBlocked((s) => s.isBlocked({ userId, pseudo }));
  const block = useBlocked((s) => s.block);
  const unblock = useBlocked((s) => s.unblock);
  const showToast = useToast((s) => s.show);
  const [confirming, setConfirming] = useState(false);
  // Ce que fera l'option choisie, une fois le menu sorti ; puis la confirmation.
  const afterMenu = useRef<(() => void) | null>(null);
  const afterDialog = useRef<(() => void) | null>(null);
  const later = (run: () => void) => () => {
    afterMenu.current = run;
  };
  const runLater = (slot: { current: (() => void) | null }) => () => {
    const run = slot.current;
    slot.current = null;
    run?.();
  };

  // Le menu qui débloque vit sur cette page, que le fil et la recherche ne
  // montrent plus une fois le blocage posé : les réglages sont désormais le
  // chemin de retour, et la phrase le dit (D4).
  const blockNow = () => {
    afterDialog.current = () => {
      void block({ userId, pseudo });
      showToast(`@${pseudo} est bloqué. Débloque-le depuis tes réglages.`, {
        variant: 'neutral',
        durationMs: 5000,
      });
      // On quitte la page du compte bloqué : y rester montrerait justement le
      // bento qu'on vient de masquer.
      if (router.canGoBack()) router.back();
      else router.replace('/(tabs)/table');
    };
    setConfirming(false);
  };

  const actions: ActionSheetAction[] = [
    {
      label: 'Signaler ce bento',
      icon: 'flag',
      onPress: later(() =>
        router.push({ pathname: '/report', params: { kind: 'bento', id: bentoId, pseudo } }),
      ),
    },
  ];
  if (userId) {
    actions.push({
      label: `Signaler @${pseudo}`,
      icon: 'warning-circle',
      onPress: later(() =>
        router.push({ pathname: '/report', params: { kind: 'account', id: userId, pseudo } }),
      ),
    });
  }
  actions.push(
    isBlocked
      ? {
          label: `Débloquer @${pseudo}`,
          icon: 'prohibit',
          onPress: () => {
            void unblock({ userId, pseudo });
            showToast(`@${pseudo} débloqué`, { variant: 'neutral' });
          },
        }
      : {
          label: `Bloquer @${pseudo}`,
          icon: 'prohibit',
          tone: 'danger',
          onPress: later(() => {
            setConfirming(true);
            // L'ouverture d'une confirmation destructive, le retour du guide.
            warningFeedback();
          }),
        },
  );

  return (
    <>
      <ActionSheet
        visible={visible}
        title={`Options pour @${pseudo}`}
        actions={actions}
        onClose={onClose}
        onHidden={runLater(afterMenu)}
      />
      <Dialog
        visible={confirming}
        mood="enerve"
        title="Bloquer cet utilisateur ?"
        message="Tu ne verras plus son bento dans La table ni dans la recherche. Il ne pourra plus commenter ni aimer tes bentos, et vous ne vous suivrez plus. Tu peux le débloquer depuis tes réglages."
        actions={[
          { label: 'Bloquer', variant: 'danger', onPress: blockNow },
          { label: 'Annuler', variant: 'secondary', onPress: () => setConfirming(false) },
        ]}
        onCancel={() => setConfirming(false)}
        onHidden={runLater(afterDialog)}
      />
    </>
  );
}
