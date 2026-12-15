import { useCallback, useEffect, useMemo, useState } from 'react';
import { useGuestBadges } from '@/components/guest/use-guest-badges';
import { useLikersEnabled } from '@/components/social/use-bento-actions';
import type { NotificationRowPart } from '@/design';
import { GUEST_BADGE_LABEL, hasGuestBadge } from '@/lib/guest-claim';
import { RefreshControl, View } from 'react-native';
import { router, useFocusEffect, useIsFocused, type Href } from 'expo-router';
import { useQueryClient } from '@tanstack/react-query';
import { popyKeyFor } from '@bento-pop/supabase-mobile/bento';
import type { CapsuleOrigin } from '@bento-pop/supabase-mobile/types';
import {
  EmptyState,
  NotificationRow,
  Screen,
  Skeleton,
  Spinner,
  Text,
  TopBar,
  popyTint,
  useTheme,
  type MedallionKind,
  type Mood,
  type PantryColor,
  type TopBarAction,
} from '@/design';
import { SectionList } from '@/design/structure/scroll';
import { AchievementSheet, type ShownMedal } from '@/components/achievements/AchievementSheet';
import { useAchievementLookup } from '@/components/achievements/use-achievements';
import {
  useCapsulesOpen,
  useCollectionEnabled,
  useVignetteLookup,
} from '@/components/collection/use-collection';
import { useViewer } from '@/components/follows/use-follows';
import { NewsletterOffer } from '@/components/notifications/NewsletterOffer';
import { PushOffer } from '@/components/notifications/PushOffer';
import {
  useNotificationList,
  useNotificationsReady,
} from '@/components/notifications/use-notifications';
import { RouteTabBar } from '@/components/RouteTabBar';
import { keptEmail } from '@/lib/account';
import { markNotificationsSeen, notificationBadgeKey } from '@/lib/notification-actions';
import {
  isKnownNotification,
  notificationAccessibilityLabel,
  notificationSections,
  seenUntil,
  toNotification,
  type Notification,
  type NotificationAvatar,
  type NotificationTarget,
} from '@/lib/notifications';
import { relativeDate } from '@/lib/relative-date';
import { TAB_HREFS } from '@/lib/tab-routes';
import { usePulledRefresh } from '@/lib/use-pulled-refresh';
import { usePushTarget } from '@/state/push-target';
import { useSession } from '@/state/session';
import { supabase } from '@/supabase/client';

const TITLE = 'Quoi de neuf ?';

/** La pilule de la maquette, décorative, sans rôle ni action (D1). */
const NOTIFICATIONS_LABEL: TopBarAction = { kind: 'label', label: 'Notifications', icon: 'bell' };

/**
 * « Quoi de neuf ? », la zone de notifications, chantier 24 (D1, D5) : l'onglet
 * Notifs ; et, la collection allumée (chantier 43, D15), l'écran que pousse la
 * cloche de La table (`pushed`), le même, avec son retour et la barre
 * d'onglets, La table active (n04-25). La collection allumée, il lit aussi les
 * sortes de la 2.5 : le don d'une vignette (D14, D18).
 *
 *
 * Une ligne par sujet, regroupée par la base (D6) ; les nouvelles en tête.
 * Arriver sur l'onglet relit la zone ; une fois affichée, la ligne la plus
 * récente devient la date de lecture (D8), et la pastille s'éteint. Les lignes
 * restent marquées pendant la visite : elles ne deviennent « plus tôt » qu'à la
 * lecture suivante.
 *
 * Sans profil, rien ne peut arriver : l'écran le dit, et propose de composer
 * (D12).
 *
 * Refait au design au chantier 34 (`n04`, `n05`), sa logique intacte (D5) : le
 * grand titre et la pilule « Notifications », décorative (D1), qui défilent
 * avec la liste ; passé sous la zone sûre, la barre prend le titre et un filet
 * (D9). Les sur-titres « Nouveau » et « Plus tôt », chaque nouvelle ligne sur
 * le jaune doux, sans point rouge (D4) ; une `NotificationRow` par ligne, son
 * médaillon (D12). Le chargement, l'erreur et le vide au guide (D8).
 *
 * Un succès débloqué ouvre sa feuille sur place (D3 du retour de recette de la
 * 2.0.0) : ce qu'il récompense et quand, comme sur sa page, sans l'empiler.
 *
 * En bas, au-dessus des onglets, le bandeau de la newsletter pour un compte
 * gardé pas encore inscrit (docs/NEWSLETTER.md, D11) : la liste défile
 * au-dessus.
 *
 * En tête de liste, sous le grand titre, la carte « Sois prévenu tout de
 * suite » pour qui n'a jamais été invité à autoriser les notifications
 * (chantier 40, D14).
 */
export function WhatsNew({ pushed = false }: { pushed?: boolean }) {
  const { colors } = useTheme();
  const ready = useNotificationsReady();
  const v2 = useCollectionEnabled();
  // Poussé, un onglet s'ouvre en refermant l'écran, comme depuis sa barre.
  const go = useCallback(
    (href: Href) => (pushed ? router.dismissTo(href) : router.navigate(href)),
    [pushed],
  );
  const back = useCallback(
    () => (router.canGoBack() ? router.back() : router.replace(TAB_HREFS.table)),
    [],
  );
  const { viewerId, hasProfile } = useViewer();
  const pseudo = useSession((s) => s.profile?.pseudo ?? null);
  const list = useNotificationList(ready);
  const queryClient = useQueryClient();
  const focused = useIsFocused();
  const [titled, setTitled] = useState(false);
  // La feuille d'un succès : la médaille reste posée pendant sa sortie.
  const [medal, setMedal] = useState<ShownMedal | null>(null);
  const [medalOpen, setMedalOpen] = useState(false);
  const showMedal = useCallback((shown: ShownMedal) => {
    setMedal(shown);
    setMedalOpen(true);
  }, []);
  // Le bas du grand titre, mesuré : la barre le prend une fois qu'il est passé dessous.
  const [threshold, setThreshold] = useState(40);

  const rows = useMemo(() => (list.data?.pages ?? []).flat(), [list.data]);
  // Chantier 42 : un succès se nomme par le catalogue, même créé après la mise à jour.
  const achievements = useAchievementLookup();
  // Chantier 43 : une vignette aussi, par celui de la collection ; une sorte
  // que cette version ne sait pas dire ne se montre pas.
  const vignettes = useVignetteLookup();
  // Chantier 44 (k11) : capsules ouvertes, un succès dit la sienne (comptes gardés).
  const capsulesOpen = useCapsulesOpen();
  const kept = useSession((s) => keptEmail(s.user) !== null);
  const capsules = capsulesOpen && kept;
  // Chantier 54 (D10) : la liste des j'aime ouverte, un j'aime y mène.
  const likers = useLikersEnabled();
  const items = useMemo(
    () =>
      viewerId && pseudo
        ? rows
            .filter(isKnownNotification)
            .map((r) =>
              toNotification(
                r,
                { id: viewerId, pseudo },
                achievements,
                vignettes,
                capsules,
                likers,
              ),
            )
        : [],
    [rows, viewerId, pseudo, achievements, vignettes, capsules, likers],
  );
  const sections = useMemo(() => notificationSections(items), [items]);
  const firstSection = sections[0]?.title;

  // Chaque arrivée sur l'onglet relit la zone (D9) ; la première lecture
  // vient de la requête elle-même.
  const { isFetched, refetch } = list;
  const pull = usePulledRefresh(refetch);
  useFocusEffect(
    useCallback(() => {
      if (ready && isFetched) void refetch();
    }, [ready, isFetched, refetch]),
  );

  // La date de lecture (D8), posée tant que l'onglet est à l'écran et qu'il
  // montre du neuf ; puis la pastille, relue.
  const until = seenUntil(rows);
  const hasNew = rows.some((r) => r.is_new);
  useEffect(() => {
    if (!focused || !ready || !until || !hasNew) return;
    const key = notificationBadgeKey(viewerId, v2);
    markNotificationsSeen(supabase, until)
      .then(() => {
        queryClient.setQueryData(key, 0);
        void queryClient.invalidateQueries({ queryKey: key });
      })
      .catch((e: unknown) => console.warn('[notifications] lu', e));
  }, [focused, ready, until, hasNew, viewerId, v2, queryClient]);

  return (
    <Screen>
      <View style={{ flex: 1 }}>
        <SectionList
          sections={sections}
          keyExtractor={(n) => n.key}
          stickySectionHeadersEnabled={false}
          contentContainerStyle={{ paddingBottom: 24 }}
          scrollEventThrottle={16}
          onScroll={(event) => {
            const under = event.nativeEvent.contentOffset.y > threshold;
            setTitled((was) => (was === under ? was : under));
          }}
          refreshControl={
            ready ? (
              <RefreshControl
                refreshing={pull.refreshing}
                onRefresh={pull.onRefresh}
                tintColor={colors['text-primary']}
                colors={[colors['text-primary']]}
              />
            ) : undefined
          }
          ListHeaderComponent={
            <>
              <View onLayout={(event) => setThreshold(event.nativeEvent.layout.height - 10)}>
                <TopBar
                  variant="large"
                  title={TITLE}
                  actions={[NOTIFICATIONS_LABEL]}
                  onBack={pushed ? back : undefined}
                />
              </View>
              {/* Chantier 40 (D14) : sous le grand titre, que la barre mesure seul. */}
              <PushOffer />
            </>
          }
          renderSectionHeader={({ section }) => (
            <Text
              variant="eyebrow"
              color="text-secondary"
              accessibilityRole="header"
              style={{
                paddingTop: section.title === firstSection ? 6 : 18,
                paddingHorizontal: 16,
                paddingBottom: 2,
              }}
            >
              {section.title}
            </Text>
          )}
          renderItem={({ item }) => <Line item={item} onAchievement={showMedal} go={go} />}
          ListEmptyComponent={
            !hasProfile ? (
              <View style={{ paddingTop: 64 }}>
                <EmptyState
                  mood="content"
                  message="Ici arrivent les likes, les commentaires et les abonnés de ton bento."
                  action="Compose le tien"
                  onAction={() => go(TAB_HREFS.compose)}
                />
              </View>
            ) : list.isPending && ready ? (
              <View style={{ paddingTop: 6 }}>
                <Skeleton kind="list" rows={6} />
              </View>
            ) : list.isError ? (
              <View style={{ paddingTop: 64 }}>
                <EmptyState
                  mood="gene"
                  message="On n’arrive pas à charger tes notifications. Vérifie ta connexion et réessaie."
                  action="Réessayer"
                  actionVariant="secondary"
                  onAction={pull.onRefresh}
                />
              </View>
            ) : (
              <View style={{ paddingTop: 64 }}>
                <EmptyState
                  mood="content"
                  message="Rien de neuf pour l’instant. Les likes, les commentaires et les abonnés de tes bentos arriveront ici."
                />
              </View>
            )
          }
          ListFooterComponent={
            list.isFetchingNextPage ? (
              <View style={{ alignItems: 'center', paddingTop: 12 }}>
                <Spinner size={18} />
              </View>
            ) : null
          }
          onEndReached={() => {
            if (list.hasNextPage && !list.isFetchingNextPage) void list.fetchNextPage();
          }}
          onEndReachedThreshold={0.6}
        />
        {titled ? (
          <View style={{ position: 'absolute', top: 0, left: 0, right: 0 }}>
            <TopBar title={TITLE} border onBack={pushed ? back : undefined} />
          </View>
        ) : null}
      </View>
      <NewsletterOffer />
      {pushed ? <RouteTabBar /> : null}
      <AchievementSheet
        medal={medal}
        visible={medalOpen}
        isOwn
        onClose={() => setMedalOpen(false)}
      />
    </Screen>
  );
}

/**
 * Mène au sujet d'une ligne (§5) ; la feuille d'un succès s'ouvre sur place.
 * `go` ouvre un onglet.
 */
function openTarget(
  target: NotificationTarget,
  onAchievement: (medal: ShownMedal) => void,
  go: (href: Href) => void,
): void {
  switch (target.kind) {
    case 'achievement':
      onAchievement({ key: target.key, unlockedAt: target.unlockedAt, value: null });
      return;
    case 'page':
      router.push(target.href);
      return;
    case 'comments':
      router.push({ pathname: '/comments/[bentoId]', params: { bentoId: target.bentoId } });
      return;
    case 'likers':
      router.push({ pathname: '/likes/[bentoId]', params: { bentoId: target.bentoId } });
      return;
    case 'followers':
      router.push({
        pathname: '/follows/[userId]',
        params: { userId: target.userId, pseudo: target.pseudo, tab: 'followers' },
      });
      return;
    case 'push':
      // Le chemin du tap du push du 17 (D10) : le composer suit la cible une
      // fois à l'écran.
      usePushTarget.getState().set(target.target);
      go(TAB_HREFS.compose);
      return;
    case 'whys':
      router.push({
        pathname: '/whys/[bentoId]',
        params: target.slug
          ? { bentoId: target.bentoId, pseudo: target.pseudo, slug: target.slug }
          : { bentoId: target.bentoId, pseudo: target.pseudo },
      });
      return;
    case 'collection':
    case 'capsules':
      // Chantier 43 : la vignette donnée attend dans l'album ; chantier 44, la capsule.
      go(TAB_HREFS.collection);
      return;
    case 'trade':
      // Chantier 47 (x03) : l'échange, à sa réponse ou à sa fin.
      router.push({ pathname: '/trades/[tradeId]', params: { tradeId: target.tradeId } });
      return;
  }
}

function hintOf(target: NotificationTarget | null): string | undefined {
  switch (target?.kind) {
    case 'page':
      return 'Ouvre le bento';
    case 'comments':
      return 'Ouvre les commentaires';
    case 'likers':
      return 'Montre qui a aimé ton bento';
    case 'followers':
      return 'Ouvre tes abonnés';
    case 'push':
      return 'Ouvre le composer';
    case 'whys':
      return 'Ouvre tes pourquoi';
    case 'achievement':
      return 'Dit ce que récompense ce succès, et quand il a été débloqué';
    case 'collection':
    case 'capsules':
      return 'Ouvre ta collection';
    case 'trade':
      return "Ouvre l'échange";
    default:
      return undefined;
  }
}

/**
 * Le médaillon d'une ligne (D12) : l'avatar d'un compte, sa Popy et sa teinte
 * (D18 du 33) ; le cœur, la coche, la croix ; la Popy d'un succès sur sa teinte.
 * Sans compte à nommer, le Popy de Bento Pop.
 */
function medallionOf(avatar: NotificationAvatar): {
  kind: MedallionKind;
  mood?: Mood;
  color?: PantryColor;
  capsule?: CapsuleOrigin;
} {
  switch (avatar.kind) {
    case 'capsule':
      return { kind: 'capsule', capsule: avatar.origin };
    case 'like':
    case 'validated':
      return { kind: avatar.kind };
    case 'refused':
      return { kind: 'refused' };
    case 'trade':
      return { kind: 'trade' };
    case 'achievement':
      return { kind: 'achievement', mood: avatar.popy, color: avatar.tint };
    case 'account': {
      const key = popyKeyFor(avatar.pseudo, avatar.avatar);
      return { kind: 'follow', mood: key, color: popyTint(key) };
    }
    case 'team':
      return { kind: 'follow', mood: 'content', color: popyTint('content') };
  }
}

/**
 * Une ligne : la `NotificationRow` du design, la phrase puis l'heure. Un seul
 * élément pour le lecteur d'écran, qui lit la phrase en entier, « nouveau » et
 * l'heure (D20 du 24).
 */
function Line({
  item,
  onAchievement,
  go,
}: {
  item: Notification;
  onAchievement: (medal: ShownMedal) => void;
  go: (href: Href) => void;
}) {
  const { target } = item;
  const medallion = medallionOf(item.avatar);
  // Le tampon d'invité après un pseudo en gras (chantier 35, D22), et dans le
  // libellé, juste après lui (D23).
  const badges = useGuestBadges();
  const parts: NotificationRowPart[] = item.parts.map((part) =>
    part.strong && part.text.startsWith('@') && hasGuestBadge(badges, { pseudo: part.text })
      ? { ...part, guest: true }
      : part,
  );
  const label = parts.reduce(
    (said, part) =>
      part.guest ? said.replace(part.text, `${part.text}, ${GUEST_BADGE_LABEL},`) : said,
    notificationAccessibilityLabel(item),
  );
  return (
    <NotificationRow
      kind={medallion.kind}
      mood={medallion.mood}
      color={medallion.color}
      capsule={medallion.capsule}
      parts={parts}
      time={relativeDate(item.at) || null}
      fresh={item.isNew}
      onPress={target ? () => openTarget(target, onAchievement, go) : undefined}
      accessibilityLabel={label}
      accessibilityHint={hintOf(target)}
    />
  );
}
