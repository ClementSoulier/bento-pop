import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useGuestMarks } from '@/components/guest/use-guest-badges';
import {
  AccessibilityInfo,
  Linking,
  View,
  type NativeScrollEvent,
  type NativeSyntheticEvent,
} from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { popyKeyFor } from '@bento-pop/supabase-mobile/bento';
import { ShareCard } from '@/design/bento/ShareCard';
import { SkeletonBar, useSkeletonPulse } from '@/design/overlays/Skeleton';
import {
  GuestStamp,
  ActionBar,
  IconButton,
  ActionSheet,
  Avatar,
  BentoSkeleton,
  Button,
  Chip,
  Dialog,
  EmptyState,
  PostPlate,
  ProfileHeader,
  QuizInvite,
  STICKER_RISE,
  Screen,
  StatusPill,
  StreakRow,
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
import { STAYS, sideProps, useScreenWidth, useSideWidth } from '@/design/structure/column';
import { ScrollView } from '@/design/structure/scroll';
import { SIDE_GAP } from '@/design/structure/wide-rules';
import type { ProfileAction } from '@/design/social/ProfileHeader';
import { RouteTabBar } from '@/components/RouteTabBar';
import { selectionFeedback, warningFeedback } from '@/lib/haptics';
import { useBentoActions } from '@/components/social/use-bento-actions';
import { stickerFor, tablePlateWidth, tableSideInset } from '@/components/feed';
import { useToast } from '@/components/primitives';
import {
  BENTO_MATCHES_QUERY_ROOT,
  bentoMatchesQueryOptions,
  matchesPillAccessibilityLabel,
  visibleMatches,
} from '@/lib/matches';
import { ON_WEB } from '@/lib/on-web';
import type { PublicBento, PublicBentoRef } from '@/lib/public-bento';
import { PUBLIC_BENTO_QUERY_ROOT, publicBentoQueryOptions } from '@/lib/public-bento-query';
import { publicPageState } from '@/lib/public-page-state';
import { sharedSlots } from '@/lib/compose-slots';
import { publicBentoLabel } from '@/lib/share';
import { shareBentoImage } from '@/lib/share-image';
import { useIsOffline } from '@/lib/use-is-offline';
import { useOnReturn } from '@/lib/use-on-return';
import { BENTO_VISITS_QUERY_ROOT, bentoVisitsQueryOptions } from '@/lib/visits';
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
import { FOLLOW_SUMMARY_ROOT } from '@/lib/follow-actions';
import { useBlocked } from '@/state/blocked';
import { useSession, useViewerAccount } from '@/state/session';
import { publicSupabase, supabase } from '@/supabase/client';
import { redirectPath, resolvePseudoQueryOptions } from '@/lib/pseudo-redirect';
import { accountBentoTitle } from '@/lib/feed';
import { WhySection } from '@/components/whys/WhySection';
import { ItemSheet, useItemSheet } from '@/components/bento/ItemSheet';
import { playBentoQuiz } from '@/components/quiz/open-quiz';
import { useQuizBento } from '@/components/quiz/use-quiz';
import { bentoInvite } from '@/lib/quiz-works';
import { AchievementSection } from '@/components/achievements/AchievementSection';
import { CollectionSection } from '@/components/collection/CollectionSection';
import { openMyStreak } from '@/components/streak/streak-moments';
import { useAccountStreak } from '@/components/streak/use-streak';
import { profileStreak } from '@/lib/streak';
import { STREAK_QUERY_ROOT } from '@/lib/streak-actions';
import { useAccountChoice } from '@/state/account-choice';

/** En route, `/u/<pseudo>`, ou dans l'onglet Profil pour son propre compte. */
type AccountMode = 'route' | 'tab';

/**
 * L'avatar monte de 18 sous la barre du haut, comme sur `r01` ; la barre reste
 * sans fond tant que rien ne défile, et l'avatar s'y voit entier (D8).
 */
const AVATAR_RISE = 18;

/** Ce que l'onglet Profil relit à chaque retour : sa page, ses nombres. */
const PROFILE_ROOTS = [
  PUBLIC_BENTO_QUERY_ROOT,
  BENTO_VISITS_QUERY_ROOT,
  BENTO_MATCHES_QUERY_ROOT,
  FOLLOW_SUMMARY_ROOT,
  STREAK_QUERY_ROOT,
];

/** Au-delà, le pseudo est passé sous la barre : elle le prend pour titre (`r02`). */
const TITLE_AFTER = 120;

/** L'écart de la page entre les boutons de l'en-tête et le plateau, le 14 de `r01`. */
const PLATE_GAP = 14;

/**
 * Page publique d'un compte, `/u/<pseudo>`, et d'un bento nommé,
 * `/u/<pseudo>/<slug>` : cible des liens de partage et, depuis le chantier 6,
 * de toute la recherche. Lecture seule.
 *
 * Les deux routes rendent ce même écran. Sans `slug`, le contenu principal est
 * le bento principal du compte : les liens déjà partagés gardent donc leur
 * contenu (chantier 16, D5). La bande de ses bentos en change sur place.
 *
 * Cet écran ne décide rien, il rend. Les données viennent de `public-bento.ts`
 * par `public-bento-query.ts`, et l'état à montrer de `public-page-state.ts`,
 * testés sans appareil. Cf. `docs/UX-07-PAGE-BENTO-PUBLIQUE-MOBILE.md`.
 *
 * Depuis le chantier 21, c'est le profil du compte (D1), et l'onglet Profil rend
 * ce même écran pour son propre compte (D3), cf. `AccountScreen`. Depuis le
 * chantier 33 (lot 4, `r01` à `r06`, `u04`, `u06`), il a le dessin du design :
 * une page qui défile, sur le fond clair, sous la barre d'onglets (D7), son
 * `ProfileHeader`, son plateau en `feed`, sa barre d'actions, ses pourquoi et ses
 * succès ; sa logique est celle d'avant (D5).
 *
 * Depuis le retour de recette de la 2.0.0 (1er décembre 2026, D1 et D2, choisis
 * par Clément), un compte à plusieurs bentos les a tous dans sa bande, celui
 * affiché en encre, et un tap en change **sur place** : ni page empilée, ni
 * historique qui repasse par chaque bento vu. La liste de ses autres bentos,
 * sous les succès, est partie avec.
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

  // Le bento montré (D1 du retour de recette de la 2.0.0) : celui de l'adresse,
  // puis celui choisi dans la bande, sur place. Le choix vaut pour cette adresse :
  // une autre, le pseudo changé dans l'onglet Profil, repart de la sienne.
  const address = `${pseudo.trim().toLowerCase()}|${slug ?? ''}`;
  const [choice, setChoice] = useState<{ address: string; slug: string | null } | null>(null);
  const chosen = choice?.address === address;
  const shownSlug = chosen ? choice.slug : slug;
  const choose = useCallback(
    (next: string | null) => setChoice({ address, slug: next }),
    [address],
  );

  // Ramené ici par la navigation, un compte n'étant jamais deux fois dans
  // l'historique (D4) : le bento demandé, un des mêmes goûts par exemple.
  const pending = useAccountChoice((s) => s.pending);
  useEffect(() => {
    if (mode !== 'route' || !pending) return;
    const taken = useAccountChoice.getState().take(pseudo);
    if (taken) choose(taken.slug);
  }, [mode, pending, pseudo, choose]);

  // Client sans session : la page ne doit jamais attendre l'authentification,
  // cf. `supabase/public-reads.ts`. Le compte se charge une fois, tous ses
  // bentos compris : en changer n'est qu'un autre choix dans la même réponse.
  const pageQuery = useMemo(
    () => publicBentoQueryOptions(publicSupabase, pseudo, shownSlug),
    [pseudo, shownSlug],
  );
  const { data, isError, isFetching, refetch } = useQuery(pageQuery);
  const state = publicPageState({ ownPseudo, data, isError, isFetching, isOffline });

  // Un bento choisi qui n'est plus en ligne, retiré depuis : la page revient à
  // celui de son adresse plutôt que de dire « introuvable ».
  const lost = chosen && data !== undefined && data !== null && data.bento === null;
  useEffect(() => {
    if (lost) setChoice(null);
  }, [lost]);

  // Chantier 8 : chaque affichage d'un bento trouvé compte une visite, par le
  // client avec session, le seul qui laisse la base reconnaître le
  // propriétaire, pour qui elle ne compte rien. Une requête à part : le
  // compteur n'attend jamais la page, et la page ne l'attend pas. Dans un
  // navigateur, on peut regarder sans compte (chantier 51) : on lit, sans compter.
  const unknownVisitor = useSession((s) => ON_WEB && s.user === null);
  const { data: visits } = useQuery({
    ...bentoVisitsQueryOptions(
      supabase,
      state.kind === 'found' ? state.bento.id : '',
      unknownVisitor ? 'own' : 'visit',
    ),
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

  // L'onglet Profil reste monté : sans relecture, les visites et les abonnés
  // arrivés depuis son ouverture n'y paraissaient qu'à la relance de l'app. Seul
  // ce qui est périmé se relit ; « Pas en ligne », toujours, un bento pouvant
  // sortir de lui-même à la validation de son dernier item (chantier 18).
  const queryClient = useQueryClient();
  useOnReturn(() => {
    for (const root of PROFILE_ROOTS) {
      const stale = root === PUBLIC_BENTO_QUERY_ROOT && state.kind !== 'found' ? undefined : true;
      void queryClient.refetchQueries({ queryKey: [root], type: 'active', stale });
    }
  }, mode === 'tab');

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
  // Le tampon d'invité, après le pseudo de la barre du haut (chantier 35).
  const guestMarks = useGuestMarks();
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

  // Chantier 51 (planche 4) : sur un ordinateur, le bento à gauche et tout le reste
  // à droite. Sans barre du haut : ses boutons passent à côté du pseudo, les
  // réglages sont dans la navigation, et le retour est celui du navigateur.
  const loading = state.kind === 'loading' || resolving;
  const pair = useSideWidth('page');
  const paired = pair !== null && (state.kind === 'found' || loading);

  return (
    <Screen column="feed">
      <View style={{ flex: 1 }}>
        {state.kind === 'found' ? (
          <FoundPage
            bento={state.bento}
            bentos={state.bentos}
            onSelect={(ref) => choose(ref.isPrimary ? null : ref.slug)}
            visits={visits}
            isOwn={state.isOwn}
            matchCount={matchCount}
            top={paired ? 0 : size.topbar - AVATAR_RISE}
            onScrollY={onScrollY}
            pair={pair}
            trailing={actions.map((action) =>
              !('kind' in action) && 'icon' in action && action.icon !== 'gear-six' ? (
                <IconButton
                  key={action.label}
                  icon={action.icon}
                  label={action.label}
                  onPress={action.onPress}
                />
              ) : null,
            )}
          />
        ) : (
          <View style={{ flex: 1, marginTop: paired ? 0 : size.topbar }}>
            {loading ? (
              <LoadingPage pseudo={pseudo} pair={pair} />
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
        {paired ? null : (
          <View style={{ position: 'absolute', top: 0, left: 0, right: 0 }}>
            <TopBar
              title={titled ? `@${shownPseudo}` : undefined}
              titleGuest={
                titled
                  ? guestMarks({
                      id: state.kind === 'found' ? state.bento.userId : null,
                      pseudo: shownPseudo,
                    })
                  : null
              }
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
        )}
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
  // Le tampon d'invité, ici aussi : un profil réclamé dont le bento n'est pas en
  // ligne reste un invité de l'émission (chantier 35, D22).
  const guest = useGuestMarks()({ pseudo });
  // Chantier 42 (b09) : ses succès sous le bouton, tous à débloquer.
  const userId = useSession((s) => s.user?.id ?? null);
  const width = useScreenWidth();
  return (
    <ScrollView contentContainerStyle={{ paddingBottom: 32 }} showsVerticalScrollIndicator={false}>
      <View style={{ alignItems: 'center', gap: 14, paddingTop: 40, paddingHorizontal: 24 }}>
        <Avatar mood={popy} color={popyTint(popy)} size="xl" />
        <View
          style={{
            marginTop: 6,
            flexDirection: 'row',
            alignItems: 'center',
            gap: 4,
            maxWidth: '100%',
          }}
        >
          <Text
            variant="title-2"
            accessibilityRole="header"
            style={{ textAlign: 'center', flexShrink: 1 }}
          >
            {pseudo ? `@${pseudo}` : '@…'}
          </Text>
          {guest ? <GuestStamp variant="title-2" onPress={guest.onPress} accessibleButton /> : null}
        </View>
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
      <View style={{ paddingHorizontal: tableSideInset(width) }}>
        <AchievementSection userId={userId} isOwn />
      </View>
    </ScrollView>
  );
}

/**
 * Le chargement tient la place de la page à venir : l'avatar, le pseudo, la date,
 * puis le plateau, au gabarit du guide (D10). Un seul élément pour le lecteur
 * d'écran, qui dit ce qui charge.
 */
function LoadingPage({ pseudo, pair }: { pseudo: string; pair: number | null }) {
  const pulse = useSkeletonPulse();
  const width = useScreenWidth();
  const sideInset = tableSideInset(width);
  if (pair !== null) {
    return (
      <View
        accessible
        accessibilityLabel={`Chargement du bento de @${pseudo}`}
        style={{ paddingHorizontal: sideInset }}
      >
        <TwoColumns
          width={pair}
          inset={sideInset}
          first={<BentoSkeleton count={6} />}
          second={
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 18 }}>
              <SkeletonBar pulse={pulse} style={{ width: 96, height: 96, borderRadius: 48 }} />
              <View style={{ gap: 10 }}>
                <SkeletonBar pulse={pulse} style={{ width: 180, height: 28, borderRadius: 6 }} />
                <SkeletonBar pulse={pulse} style={{ width: 140, height: 16, borderRadius: 6 }} />
              </View>
            </View>
          }
        />
      </View>
    );
  }
  return (
    <View
      accessible
      accessibilityLabel={`Chargement du bento de @${pseudo}`}
      style={{ alignItems: 'center', gap: 10, paddingHorizontal: sideInset }}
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

/**
 * Les deux colonnes d'un ordinateur (chantier 51, planche 4) : le bento, qui reste
 * en vue, et à sa droite tout ce que dit le compte, d'une longueur quelconque. La
 * seconde déborde de la colonne du fil, dans la place que `data-side` lui garde.
 */
function TwoColumns({
  width,
  inset,
  first,
  second,
}: {
  width: number;
  /** La marge du fil, de plus entre les deux. */
  inset: number;
  first: React.ReactNode;
  second: React.ReactNode;
}) {
  return (
    <View style={{ flexDirection: 'row', alignItems: 'flex-start', paddingTop: 24 }}>
      <View style={[{ width: '100%', flexShrink: 0 }, STAYS]}>{first}</View>
      <View
        {...sideProps('page')}
        style={{ width, flexShrink: 0, marginLeft: SIDE_GAP + inset, paddingRight: 4 }}
      >
        {second}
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
  bentos,
  onSelect,
  visits,
  isOwn,
  matchCount,
  top,
  onScrollY,
  pair,
  trailing,
}: {
  bento: PublicBento;
  /** Tous les bentos publiés du compte, `bento` compris. Un seul tant qu'il n'en a qu'un. */
  bentos: PublicBentoRef[];
  /** Un autre bento de la bande, à montrer sur place (D1 du retour de recette de la 2.0.0). */
  onSelect: (ref: PublicBentoRef) => void;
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
  /** La largeur de la seconde colonne sur un ordinateur, ou `null` (chantier 51). */
  pair: number | null;
  /** Les boutons de la barre du haut, à côté du pseudo quand il y a deux colonnes. */
  trailing: React.ReactNode;
}) {
  const width = useScreenWidth();
  const plateWidth = tablePlateWidth(width);
  const sideInset = tableSideInset(width);
  const showToast = useToast((s) => s.show);
  const shareImageRef = useRef<View>(null);
  const [sharing, setSharing] = useState(false);
  const shareSlots = useMemo(
    () => sharedSlots(bento.cases, bento.slots),
    [bento.cases, bento.slots],
  );
  // Chantier 53 : toucher une case ouvre sa fiche.
  const item = useItemSheet();
  const { heart, bubble, onLike, onComment } = useBentoActions(bento.id, bento.userId);
  const guest = useGuestMarks()({ id: bento.userId, pseudo: bento.pseudo });
  const onScroll = useCallback(
    ({ nativeEvent }: NativeSyntheticEvent<NativeScrollEvent>) =>
      onScrollY(nativeEvent.contentOffset.y),
    [onScrollY],
  );

  // Un autre bento de la bande : il s'affiche sur place, avec le retour d'une
  // sélection, et le lecteur d'écran dit lequel, la page changeant sous lui.
  const select = useCallback(
    (ref: PublicBentoRef) => {
      selectionFeedback();
      onSelect(ref);
      AccessibilityInfo.announceForAccessibility(`${accountBentoTitle(ref)}, affiché`);
    },
    [onSelect],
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

  // Chantier 59 (D8) : sa série et son record, à partir de trois jours.
  const account = useAccountStreak(ownerId);
  const streak = account ? profileStreak(account, isOwn) : null;

  // Chantier 60 : huit questions sur ses cases. Le sien se joue depuis l'onglet Quiz.
  const quiz = useQuizBento(bento.id, !isOwn);

  const popy = popyKeyFor(bento.pseudo, bento.avatar);
  // Une édition dit déjà son titre devant la date : l'étiquette le tait.
  const sticker = stickerFor(bento, { edition: false });

  const head = (
    <>
      <ProfileHeader
        handle={`@${bento.pseudo}`}
        guest={guest}
        name={bento.displayName}
        meta={meta}
        metaAccessibilityLabel={spokenMeta}
        mood={popy}
        color={popyTint(popy)}
        socials={socials}
        stats={stats}
        actions={[main, share]}
        layout={pair === null ? 'centered' : 'row'}
        trailing={trailing}
      />
      {streak ? (
        <View style={{ marginTop: 14 }}>
          <StreakRow {...streak} onPress={isOwn ? openMyStreak : undefined} />
        </View>
      ) : null}
      <BentoStrip
        bentos={bentos}
        shownId={bento.id}
        onSelect={select}
        sideInset={sideInset}
        wraps={pair !== null}
      />
    </>
  );
  const box = (
    <>
      <PostPlate slots={shareSlots} width={plateWidth} sticker={sticker} onSlotPress={item.open} />
      <View style={{ marginTop: 10 }}>
        <ActionBar heart={heart} bubble={bubble} onLike={onLike} onComment={onComment} />
      </View>
      {quiz ? (
        <View style={{ marginTop: 12 }}>
          <QuizInvite
            tint="yolk"
            title="Le quiz de son bento"
            message={bentoInvite(quiz)}
            action={{
              label: quiz.answered === null ? 'Jouer' : 'Reprendre',
              accessibilityLabel: `${quiz.answered === null ? 'Jouer au' : 'Reprendre le'} quiz du bento de ${bento.pseudo}`,
              onPress: () => playBentoQuiz(bento.id),
            }}
          />
        </View>
      ) : null}
    </>
  );
  const more = (
    <>
      {/* Chantier 43 (r02-25, r05-25) : sa collection, entre la boîte et les
          pourquoi, collection allumée. */}
      {bento.userId ? (
        <CollectionSection
          userId={bento.userId}
          pseudo={bento.pseudo}
          isOwn={isOwn}
          width={pair ?? plateWidth}
        />
      ) : null}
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
      {/* Chantier 27 (D2) : ses succès, après les pourquoi. Depuis le 42, sur
          son profil, tous, ceux à débloquer en retrait ; chez un autre, ses
          obtenus. Chacun se touche et ouvre sa feuille. */}
      <AchievementSection
        userId={bento.userId}
        isOwn={isOwn}
        onShare={isOwn ? () => void onShare() : undefined}
      />
    </>
  );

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
        {pair === null ? (
          <>
            {head}
            {/* L'étiquette dépasse du plateau de `STICKER_RISE` : il descend d'autant,
                et elle garde sous les boutons l'écart de 14 de la page, au lieu de
                se coller à « Partager » et de couvrir son ombre (retour de recette
                de la 2.0.0, 1er décembre 2026). */}
            <View style={{ marginTop: PLATE_GAP + (sticker ? STICKER_RISE : 0) }}>{box}</View>
            {more}
          </>
        ) : (
          <TwoColumns
            width={pair}
            inset={sideInset}
            first={box}
            second={
              <>
                {head}
                {more}
              </>
            }
          />
        )}
      </ScrollView>
      <ActionSheet {...follow.sheet} />
      <ItemSheet bento={bento} isOwn={isOwn} {...item.sheet} />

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
          guest={guest !== null}
        />
      </View>
    </View>
  );
}

/**
 * Les bentos du compte, en `Chip` sous les deux boutons (chantier 21, D2) :
 * « Bento principal » puis ses éditions et ses autres bentos, du plus récent au
 * plus ancien. Depuis le retour de recette de la 2.0.0 (D1, choisi par Clément),
 * ils y sont tous, celui affiché en encre (la puce choisie du design), et un tap
 * en change sur place. Rien tant que le compte n'en a qu'un. La bande déborde
 * jusqu'aux bords de l'écran, et garde la puce affichée en vue.
 */
function BentoStrip({
  bentos,
  shownId,
  onSelect,
  sideInset,
  wraps,
}: {
  bentos: PublicBentoRef[];
  shownId: string;
  onSelect: (ref: PublicBentoRef) => void;
  sideInset: number;
  /** À la ligne plutôt qu'en bande : une souris ne tire pas une bande de côté. */
  wraps: boolean;
}) {
  const scroller = useRef<ScrollView>(null);
  const width = useRef(0);
  const offset = useRef(0);
  const chips = useRef(new Map<string, { x: number; width: number }>());
  // La puce affichée hors de vue, au bout d'une longue bande : la bande défile
  // jusqu'à elle, à l'ouverture comme au choix.
  const reveal = useCallback(
    (animated: boolean) => {
      const chip = chips.current.get(shownId);
      if (!chip || width.current === 0) return;
      const left = chip.x - sideInset;
      const right = chip.x + chip.width + sideInset - width.current;
      if (left < offset.current) scroller.current?.scrollTo({ x: Math.max(0, left), animated });
      else if (right > offset.current) scroller.current?.scrollTo({ x: right, animated });
    },
    [shownId, sideInset],
  );
  useEffect(() => reveal(true), [reveal]);

  if (bentos.length < 2) return null;
  const chip = (ref: PublicBentoRef) => (
    <Chip
      label={accountBentoTitle(ref)}
      selected={ref.id === shownId}
      accessibilityHint={ref.id === shownId ? undefined : 'Affiche ce bento sur la page'}
      onPress={ref.id === shownId ? undefined : () => onSelect(ref)}
    />
  );
  if (wraps) {
    return (
      <View style={{ marginTop: 14, flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
        {bentos.map((ref) => (
          <View key={ref.id}>{chip(ref)}</View>
        ))}
      </View>
    );
  }
  return (
    <ScrollView
      ref={scroller}
      horizontal
      showsHorizontalScrollIndicator={false}
      onLayout={(event) => {
        width.current = event.nativeEvent.layout.width;
        reveal(false);
      }}
      onScroll={(event) => {
        offset.current = event.nativeEvent.contentOffset.x;
      }}
      scrollEventThrottle={32}
      style={{ marginTop: 14, marginHorizontal: -sideInset, flexGrow: 0 }}
      contentContainerStyle={{ paddingHorizontal: sideInset, gap: 8 }}
    >
      {bentos.map((ref) => {
        const shown = ref.id === shownId;
        return (
          <View
            key={ref.id}
            onLayout={(event) => {
              const { x, width: chipWidth } = event.nativeEvent.layout;
              chips.current.set(ref.id, { x, width: chipWidth });
              if (shown) reveal(false);
            }}
          >
            {chip(ref)}
          </View>
        );
      })}
    </ScrollView>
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
