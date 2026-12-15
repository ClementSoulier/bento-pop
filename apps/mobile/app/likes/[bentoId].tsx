import { useEffect, useMemo, useRef, useState } from 'react';
import { FlatList, View, useWindowDimensions } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { useInfiniteQuery } from '@tanstack/react-query';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { popyKeyFor } from '@bento-pop/supabase-mobile/bento';
import { useGuestMarks } from '@/components/guest/use-guest-badges';
import { useToast } from '@/components/primitives';
import { ToastHost } from '@/components/ToastHost';
import {
  AccountRow,
  EmptyState,
  Icon,
  Sheet,
  Skeleton,
  Spinner,
  Text,
  popyTint,
  useTheme,
} from '@/design';
import {
  LIKERS_SUBTITLE,
  LIKERS_UNAVAILABLE,
  likerRow,
  likersCursor,
  likersSheet,
  likesTitle,
  type Liker,
  type LikersCursor,
  type LikersPage,
} from '@/lib/likers';
import { fetchLikers, likersKey } from '@/lib/likers-actions';
import { shareBento } from '@/lib/share';
import { socialErrorMessage } from '@/lib/social';
import { useOfflineInset } from '@/lib/use-offline-inset';
import { useOpenAccount } from '@/lib/use-open-account';
import { useBento } from '@/state/bento';
import { useBlocked } from '@/state/blocked';
import { useSession } from '@/state/session';
import { useSocial } from '@/state/social';
import { supabase } from '@/supabase/client';

/** Une `AccountRow` : 48 d'avatar, 10 au-dessus et au-dessous. */
const ROW_HEIGHT = 68;

/** Les lignes grises d'un chargement, quand le nombre de cœurs n'est pas connu. */
const ROWS_UNKNOWN = 3;

/** Ce que la feuille prend autour de sa liste : la poignée, l'en-tête et ses marges. */
const SHEET_FRAME = 95;

/**
 * Qui a aimé son bento, chantier 54 (`docs/UX-54-QUI-A-AIME.md`) : une feuille
 * sur la page, ouverte par le cœur de son propre bento ou par Notifs. Les
 * personnes du cœur le plus récent au plus ancien, chacune menant à son compte ;
 * à la fin, d'une seule ligne, les cœurs sans nom (D16).
 *
 * La base ne rend la liste qu'au propriétaire du bento. La feuille prend la
 * hauteur de son contenu, 82 % de l'écran au plus (D17), et garde la place des
 * lignes pendant le chargement : le nombre est déjà connu du cœur.
 */
export default function LikesScreen() {
  const { bentoId } = useLocalSearchParams<{ bentoId: string }>();
  const viewerId = useSession((s) => s.user?.id ?? null);
  const pseudo = useSession((s) => s.profile?.pseudo ?? null);
  const bento = useBento((s) => s.own.find((b) => b.id === bentoId) ?? null);
  const known = useSocial((s) => s.byId[bentoId]?.likes ?? null);
  const syncLikes = useSocial((s) => s.syncLikes);
  const blocked = useBlocked((s) => s.index);
  const showToast = useToast((s) => s.show);
  const offlineInset = useOfflineInset();
  const insets = useSafeAreaInsets();
  const { height } = useWindowDimensions();
  const listMax = height * 0.82 - insets.bottom - SHEET_FRAME;

  // La feuille : montée à l'ouverture, elle redescend avant que la route parte,
  // comme celle des commentaires.
  const [open, setOpen] = useState(true);
  const left = useRef(false);
  const alive = useRef(true);
  useEffect(
    () => () => {
      alive.current = false;
    },
    [],
  );
  const leaveDepth = useRef(1);
  // La route part une fois, et seulement si elle est encore là ; si la sortie de
  // la feuille n'aboutissait pas, elle part d'elle-même au bout d'une seconde.
  const leave = () => {
    if (left.current || !alive.current) return;
    left.current = true;
    if (leaveDepth.current > 1) router.dismiss(leaveDepth.current);
    else router.back();
  };
  useEffect(() => {
    if (open) return;
    const fallback = setTimeout(leave, 1000);
    return () => clearTimeout(fallback);
    // `leave` ne lit que des refs : seule la fermeture compte.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);
  // Un compte s'ouvre par-dessus la feuille ; déjà ouvert dessous, la feuille
  // redescend et l'on y revient.
  const account = useOpenAccount();
  const openLiker = (name: string) => {
    const depth = account.depth(name);
    if (depth === null || depth === 0) {
      account.open(name);
      return;
    }
    leaveDepth.current = depth;
    setOpen(false);
  };

  const query = useInfiniteQuery({
    queryKey: likersKey(bentoId, viewerId),
    initialPageParam: null as LikersCursor | null,
    // Un visiteur du web n'a pas de compte (chantier 51, D5) : rien n'est à lui.
    queryFn: async ({ pageParam }) =>
      viewerId === null ? null : fetchLikers(supabase, bentoId, pageParam),
    getNextPageParam: (last) => (last ? likersCursor(last) : null),
    // Un cœur de plus se voit à l'ouverture suivante, pas une minute après.
    staleTime: 0,
  });

  const read = query.data?.pages;
  const refused = read?.[0] === null;
  const pages = useMemo(
    () => (read ?? []).filter((page): page is LikersPage => page !== null),
    [read],
  );
  // Personne n'a aimé, et le cœur le dit déjà : rien à attendre.
  const sheet = useMemo(
    () => likersSheet(pages.length === 0 && known === 0 ? [NOBODY] : pages, blocked),
    [pages, known, blocked],
  );
  const total = pages[pages.length - 1]?.total ?? null;
  const count = total ?? known;

  // La liste vient d'être lue : son nombre est le plus frais, le cœur le prend.
  useEffect(() => {
    if (total !== null) syncLikes(bentoId, total);
  }, [bentoId, total, syncLikes]);

  const share = async () => {
    if (!pseudo) return;
    const outcome = await shareBento(pseudo, bento?.slug, bento?.isPrimary ?? true);
    // Sur le web seulement, comme sur la page d'un compte.
    if (outcome === 'copied') {
      showToast('Lien copié. Tu peux le coller où tu veux.', { variant: 'neutral' });
    } else if (outcome === 'unsupported') {
      showToast('Partage non supporté sur ce navigateur.', { variant: 'danger' });
    }
  };

  const body = () => {
    if (refused) return <EmptyState size={96} mood="gene" message={LIKERS_UNAVAILABLE} />;
    if (sheet?.state === 'empty') {
      return (
        <EmptyState
          size={96}
          mood="gene"
          title={sheet.title}
          message={sheet.message}
          action={pseudo ? sheet.action : undefined}
          onAction={() => void share()}
        />
      );
    }
    if (sheet?.state === 'unnamed') {
      return <EmptyState size={96} title={sheet.title} message={sheet.message} />;
    }
    if (sheet) {
      return (
        <FlatList
          data={sheet.people}
          keyExtractor={(liker) => liker.userId}
          // Toutes celles qui tiennent à l'écran dès le premier rendu : la
          // feuille prend sa hauteur d'un coup.
          initialNumToRender={16}
          style={{ maxHeight: listMax }}
          ListHeaderComponent={<Subtitle />}
          renderItem={({ item }) => (
            <LikerLine liker={item} onPress={() => openLiker(item.pseudo)} />
          )}
          ListFooterComponent={
            query.isFetchingNextPage ? (
              <View style={{ alignItems: 'center', paddingVertical: 12 }}>
                <Spinner />
              </View>
            ) : sheet.others ? (
              <Others title={sheet.others.title} message={sheet.others.message} />
            ) : null
          }
          onEndReached={() => {
            if (query.hasNextPage && !query.isFetchingNextPage) void query.fetchNextPage();
          }}
          onEndReachedThreshold={0.6}
        />
      );
    }
    if (query.isError) {
      return (
        <EmptyState
          size={96}
          mood="gene"
          message={socialErrorMessage(query.error)}
          action="Réessayer"
          actionAccessibilityLabel="Réessayer le chargement"
          actionVariant="secondary"
          onAction={() => void query.refetch()}
        />
      );
    }
    // Autant de lignes que de cœurs, jusqu'à la hauteur de la feuille : elle ne
    // grandit pas d'un coup quand la liste arrive.
    const rows = Math.min(known ?? ROWS_UNKNOWN, Math.ceil(listMax / ROW_HEIGHT));
    return (
      <View style={{ maxHeight: listMax, overflow: 'hidden' }}>
        <Subtitle />
        <View style={{ height: rows * ROW_HEIGHT, paddingTop: 10 }}>
          <Skeleton kind="list" rows={rows} />
        </View>
      </View>
    );
  };

  return (
    <View style={{ flex: 1, marginTop: offlineInset }}>
      <Sheet
        visible={open}
        onClose={() => setOpen(false)}
        onHidden={leave}
        inScreen
        title={count === null ? "J'aime" : likesTitle(count)}
      >
        {body()}
      </Sheet>
      {/* Une route transparente couvre l'hôte de la racine sur iOS. */}
      <ToastHost scope="modal" />
    </View>
  );
}

/** Un bento que personne n'a aimé, d'après son cœur. */
const NOBODY: LikersPage = { total: 0, people: [] };

/** Qui voit cette liste (D2). Il défile avec elle (D17). */
function Subtitle() {
  return (
    <Text variant="subhead" color="text-secondary" style={{ marginBottom: 4 }}>
      {LIKERS_SUBTITLE}
    </Text>
  );
}

/** Une personne ; toute la ligne ouvre son compte (D6). */
function LikerLine({ liker, onPress }: { liker: Liker; onPress: () => void }) {
  const guest = useGuestMarks()({ id: liker.userId, pseudo: liker.pseudo });
  const row = likerRow(liker, { guest: guest !== null });
  const popy = popyKeyFor(liker.pseudo, liker.avatar);
  return (
    <AccountRow
      handle={row.handle}
      name={row.meta}
      // Un long nom, ou le texte agrandi, passe à la ligne : la date ne se coupe pas.
      nameLines={3}
      mood={popy}
      color={popyTint(popy)}
      guest={guest}
      onPress={onPress}
      accessibilityLabel={row.accessibilityLabel}
      accessibilityHint="Ouvre son profil"
    />
  );
}

/** Les cœurs sans nom, au bout de la liste : une ligne qui ne se touche pas (D16). */
function Others({ title, message }: { title: string; message: string }) {
  const { colors } = useTheme();
  return (
    <View
      accessible
      accessibilityLabel={`${title}. ${message}`}
      style={{ flexDirection: 'row', gap: 12, paddingVertical: 10 }}
    >
      <View
        style={{
          width: 48,
          height: 48,
          borderRadius: 24,
          alignItems: 'center',
          justifyContent: 'center',
          backgroundColor: colors['bg-sunken'],
        }}
      >
        <Icon name="heart" size={22} weight="bold" color="text-secondary" />
      </View>
      <View style={{ flex: 1, minWidth: 0 }}>
        <Text variant="body-strong">{title}</Text>
        <Text variant="subhead" color="text-secondary">
          {message}
        </Text>
      </View>
    </View>
  );
}
