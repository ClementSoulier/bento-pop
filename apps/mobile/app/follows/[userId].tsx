import { useMemo, useRef, useState } from 'react';
import { useGuestMarks } from '@/components/guest/use-guest-badges';
import { View } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { useInfiniteQuery, useQuery } from '@tanstack/react-query';
import { popyKeyFor } from '@bento-pop/supabase-mobile/bento';
import {
  AccountRow,
  Dialog,
  EmptyState,
  Screen,
  Skeleton,
  Spinner,
  Tabs,
  Text,
  TopBar,
  popyTint,
  useTheme,
} from '@/design';
import { FlatList } from '@/design/structure/scroll';
import {
  useFollowSummary,
  useFollowsEnabled,
  useFollowsRefresh,
  useViewer,
} from '@/components/follows/use-follows';
import { useToast } from '@/components/primitives';
import { isBlockedAccount, type BlockedAccounts } from '@/lib/blocked-accounts';
import { answerFollow, fetchFollowList, followListKey, removeFollower } from '@/lib/follow-actions';
import {
  followCursor,
  followErrorMessage,
  toFollowEntry,
  type FollowCursor,
  type FollowEntry,
} from '@/lib/follows';
import { selectionFeedback, warningFeedback } from '@/lib/haptics';
import { useOpenAccount } from '@/lib/use-open-account';
import { useBlocked } from '@/state/blocked';
import { needAccount } from '@/state/need-account';
import { supabase } from '@/supabase/client';

type Tab = 'followers' | 'following';

/**
 * Les abonnés et les abonnements d'un compte, chantier 23 (D8) : deux onglets,
 * ouverts par les nombres de sa page. Chaque ligne mène au profil. Sur sa propre
 * liste, les demandes en tête des abonnés, avec « Accepter » et « Refuser » (D3),
 * et « Retirer » sur chaque abonné.
 *
 * Les listes sont publiques (D2), sans les comptes que l'on a bloqués : la base
 * retire ceux de son blocage en base, l'écran ceux qui ne sont bloqués que sur
 * ce téléphone (D21).
 *
 * `pseudo` vient de la page : le titre n'attend pas la base.
 *
 * Depuis le chantier 33 (`r11` à `r13`), au dessin du design : la `TopBar` au
 * pseudo, les `Tabs` et leurs nombres, une `AccountRow` par compte, « Accepter »
 * et « Refuser » sur la ligne d'une demande, « Retirer » confirmé par un
 * `Dialog` (D11) ; les états du guide (D10), leurs textes d'aujourd'hui.
 */
export default function FollowsScreen() {
  const {
    userId = '',
    pseudo = '',
    tab,
  } = useLocalSearchParams<{ userId: string; pseudo?: string; tab?: string }>();
  const { viewerId } = useViewer();
  const enabled = useFollowsEnabled();
  const isOwn = viewerId !== null && viewerId === userId;
  const [active, setActive] = useState<Tab>(tab === 'following' ? 'following' : 'followers');
  const { data: summary } = useFollowSummary(userId);
  const blocked = useBlocked((s) => s.index);

  const list = useInfiniteQuery({
    queryKey: followListKey(userId, active, viewerId),
    initialPageParam: null as FollowCursor | null,
    queryFn: async ({ pageParam }) => {
      await needAccount();
      return fetchFollowList(supabase, userId, active, pageParam);
    },
    getNextPageParam: (last) => followCursor(last),
    enabled: enabled && userId !== '',
  });
  const requests = useQuery({
    queryKey: followListKey(userId, 'requests', viewerId),
    queryFn: () => fetchFollowList(supabase, userId, 'requests'),
    enabled: enabled && isOwn && active === 'followers',
  });

  const entries = useMemo(
    () => withoutBlocked((list.data?.pages ?? []).flat().map(toFollowEntry), blocked),
    [list.data, blocked],
  );
  const pending = useMemo(
    () => withoutBlocked((requests.data ?? []).map(toFollowEntry), blocked),
    [requests.data, blocked],
  );
  const showRequests = isOwn && active === 'followers' && pending.length > 0;

  return (
    <Screen>
      <TopBar
        title={`@${pseudo}`}
        onBack={() =>
          router.canGoBack()
            ? router.back()
            : router.replace(pseudo ? (`/u/${pseudo}` as const) : '/(tabs)/table')
        }
      />
      <Tabs
        fill
        items={[
          { label: 'Abonnés', count: summary?.followers },
          { label: 'Abonnements', count: summary?.following },
        ]}
        value={active === 'followers' ? 0 : 1}
        onChange={(index) => {
          // Une sélection légère au changement d'onglet, rien en retouchant le
          // courant (le guide, comme la barre d'onglets au 31).
          if (index !== (active === 'followers' ? 0 : 1)) selectionFeedback();
          setActive(index === 0 ? 'followers' : 'following');
        }}
      />
      <FlatList
        data={entries}
        keyExtractor={(e) => e.userId}
        contentContainerStyle={{
          flexGrow: 1,
          paddingHorizontal: 16,
          paddingTop: 8,
          paddingBottom: 32,
        }}
        ListHeaderComponent={
          showRequests ? <Requests entries={pending} followers={entries.length > 0} /> : null
        }
        renderItem={({ item }) => (
          <FollowRow entry={item} removable={isOwn && active === 'followers'} />
        )}
        ListEmptyComponent={
          list.isPending && enabled ? (
            <View accessible accessibilityLabel="Chargement de la liste">
              <Skeleton kind="list" rows={4} />
            </View>
          ) : list.isError ? (
            <EmptyState
              mood="gene"
              message="On n'arrive pas à charger cette liste. Vérifie ta connexion et réessaie."
              action="Réessayer"
              actionAccessibilityLabel="Réessayer le chargement"
              actionVariant="secondary"
              onAction={() => void list.refetch()}
            />
          ) : showRequests ? null : (
            <EmptyState size={96} message={emptyLine(active, isOwn, pseudo)} />
          )
        }
        ListFooterComponent={
          list.isFetchingNextPage ? (
            <View style={{ alignItems: 'center', paddingTop: 12 }}>
              <Spinner />
            </View>
          ) : null
        }
        onEndReached={() => {
          if (list.hasNextPage && !list.isFetchingNextPage) void list.fetchNextPage();
        }}
        onEndReachedThreshold={0.6}
      />
    </Screen>
  );
}

/** Sans les comptes bloqués sur ce téléphone (D21). */
function withoutBlocked(entries: FollowEntry[], blocked: BlockedAccounts): FollowEntry[] {
  return entries.filter((e) => !isBlockedAccount(blocked, { userId: e.userId, pseudo: e.pseudo }));
}

function emptyLine(tab: Tab, isOwn: boolean, pseudo: string): string {
  if (tab === 'followers')
    return isOwn ? 'Personne ne te suit encore.' : `Personne ne suit encore @${pseudo}.`;
  return isOwn ? 'Tu ne suis encore personne.' : `@${pseudo} ne suit encore personne.`;
}

/** Le sur-titre d'un bloc de la liste, un titre pour les lecteurs d'écran. */
function Eyebrow({ children }: { children: string }) {
  return (
    <Text
      variant="eyebrow"
      color="text-secondary"
      accessibilityRole="header"
      style={{ marginTop: 6 }}
    >
      {children}
    </Text>
  );
}

/**
 * Les demandes reçues, en tête de ses abonnés (D3, D9), « Accepter » et
 * « Refuser » sur la ligne (`r13`). Une réponse retire la ligne tout de suite ;
 * la base dit ensuite les nombres. Un filet et « Abonnés » les séparent des
 * abonnés, s'il y en a.
 */
function Requests({
  entries,
  followers,
}: {
  entries: readonly FollowEntry[];
  /** Des abonnés suivent : leur sur-titre vient sous le filet. */
  followers: boolean;
}) {
  const { colors, border } = useTheme();
  const refresh = useFollowsRefresh();
  const showToast = useToast((s) => s.show);
  const [answered, setAnswered] = useState<ReadonlySet<string>>(new Set());
  // Un compte déjà ouvert plus bas y ramène (D4 du retour de recette de la 2.0.0).
  const account = useOpenAccount();
  const guestMarks = useGuestMarks();
  const shown = entries.filter((e) => !answered.has(e.userId));
  if (shown.length === 0) return null;

  const answer = async (entry: FollowEntry, accept: boolean) => {
    setAnswered((s) => new Set(s).add(entry.userId));
    try {
      await answerFollow(supabase, entry.userId, accept);
    } catch (e) {
      console.warn('[abonnements] répondre', e);
      setAnswered((s) => {
        const next = new Set(s);
        next.delete(entry.userId);
        return next;
      });
      showToast(followErrorMessage(e), { variant: 'danger' });
    } finally {
      refresh();
    }
  };

  return (
    <View>
      <Eyebrow>{shown.length > 1 ? `${shown.length} demandes` : '1 demande'}</Eyebrow>
      {shown.map((entry) => {
        const popy = popyKeyFor(entry.pseudo, entry.avatar);
        return (
          <AccountRow
            key={entry.userId}
            guest={guestMarks({ id: entry.userId, pseudo: entry.pseudo })}
            handle={`@${entry.pseudo}`}
            name={entry.displayName}
            mood={popy}
            color={popyTint(popy)}
            onPress={() => account.open(entry.pseudo)}
            accessibilityHint="Ouvre son profil"
            actions={[
              {
                label: 'Accepter',
                accessibilityLabel: `Accepter @${entry.pseudo}`,
                variant: 'primary',
                onPress: () => void answer(entry, true),
              },
              {
                label: 'Refuser',
                accessibilityLabel: `Refuser @${entry.pseudo}`,
                onPress: () => void answer(entry, false),
              },
            ]}
          />
        );
      })}
      {followers ? (
        <>
          <View
            style={{
              height: border.hairline,
              backgroundColor: colors['border-subtle'],
              marginTop: 10,
              marginBottom: 8,
            }}
          />
          <Eyebrow>Abonnés</Eyebrow>
        </>
      ) : null}
    </View>
  );
}

/**
 * Une ligne : l'avatar, le pseudo, le nom, lus d'une traite, qui mènent au
 * profil ; « Retirer » est un bouton à part, sur la ligne, qu'on entend après
 * elle (recette du 12), confirmé par un `Dialog` (D11). La ligne part tout de
 * suite, la boîte refermée ; elle revient si la base refuse.
 */
function FollowRow({ entry, removable }: { entry: FollowEntry; removable: boolean }) {
  const popy = popyKeyFor(entry.pseudo, entry.avatar);
  const guest = useGuestMarks()({ id: entry.userId, pseudo: entry.pseudo });
  const refresh = useFollowsRefresh();
  const showToast = useToast((s) => s.show);
  const [gone, setGone] = useState(false);
  const [confirming, setConfirming] = useState(false);
  // Le retrait, une fois la boîte sortie : la ligne qui la porte disparaît avec lui.
  const afterDialog = useRef<(() => void) | null>(null);
  // Un compte déjà ouvert plus bas y ramène (D4 du retour de recette de la 2.0.0).
  const account = useOpenAccount();
  if (gone) return null;

  const remove = () => {
    afterDialog.current = () => {
      setGone(true);
      removeFollower(supabase, entry.userId)
        .catch((e: unknown) => {
          console.warn('[abonnements] retirer', e);
          setGone(false);
          showToast(followErrorMessage(e), { variant: 'danger' });
        })
        .finally(refresh);
    };
    setConfirming(false);
  };

  return (
    <>
      <AccountRow
        handle={`@${entry.pseudo}`}
        guest={guest}
        name={entry.displayName}
        mood={popy}
        color={popyTint(popy)}
        onPress={() => account.open(entry.pseudo)}
        accessibilityHint="Ouvre son profil"
        actions={
          removable
            ? [
                {
                  label: 'Retirer',
                  accessibilityLabel: `Retirer @${entry.pseudo} de tes abonnés`,
                  onPress: () => {
                    setConfirming(true);
                    // L'ouverture d'une confirmation destructive, le retour du guide.
                    warningFeedback();
                  },
                },
              ]
            : []
        }
      />
      {removable ? (
        <Dialog
          visible={confirming}
          mood="gene"
          title={`Retirer @${entry.pseudo} ?`}
          message="Il ne te suivra plus, sans en être prévenu."
          actions={[
            { label: 'Retirer', variant: 'danger', onPress: remove },
            { label: 'Annuler', variant: 'secondary', onPress: () => setConfirming(false) },
          ]}
          onCancel={() => setConfirming(false)}
          onHidden={() => {
            const run = afterDialog.current;
            afterDialog.current = null;
            run?.();
          }}
        />
      ) : null}
    </>
  );
}
