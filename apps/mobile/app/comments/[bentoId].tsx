import { useEffect, useMemo, useRef, useState } from 'react';
import { useGuestMarks } from '@/components/guest/use-guest-badges';
import {
  FlatList,
  Keyboard,
  Platform,
  View,
  type NativeScrollEvent,
  type NativeSyntheticEvent,
  type ScrollView,
} from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { useInfiniteQuery, useQueryClient, type InfiniteData } from '@tanstack/react-query';
import { popyKeyFor } from '@bento-pop/supabase-mobile/bento';
import {
  ActionSheet,
  Button,
  Comment,
  CommentComposer,
  Dialog,
  EmptyState,
  PromptCard,
  Sheet,
  SheetFooter,
  Skeleton,
  Text,
  popyTint,
  type ActionSheetAction,
} from '@/design';
import { FieldError } from '@/design/inputs/TextField';
import { KeepPlace } from '@/components/KeepPlace';
import { ToastHost } from '@/components/ToastHost';
import { warningFeedback } from '@/lib/haptics';
import { keptEmail } from '@/lib/account';
import { isBlockedAccount } from '@/lib/blocked-accounts';
import { ON_WEB, webOr } from '@/lib/on-web';
import { relativeDate } from '@/lib/relative-date';
import {
  COMMENT_WARN_REMAINING,
  canSendComment,
  commentGate,
  commentRemaining,
  socialErrorKey,
  socialErrorMessage,
} from '@/lib/social';
import { COMMENTS_PAGE, deleteComment, fetchComments, postComment } from '@/lib/social-actions';
import { celebrateNewAchievements } from '@/components/achievements/celebrate';
import { announceNewCapsules } from '@/components/collection/use-capsules';
import { useOfflineInset } from '@/lib/use-offline-inset';
import { useOpenAccount } from '@/lib/use-open-account';
import { useAppStatus } from '@/state/app-status';
import { useBento } from '@/state/bento';
import { useBlocked } from '@/state/blocked';
import { needAccount } from '@/state/need-account';
import { useSession } from '@/state/session';
import { useSocial } from '@/state/social';
import { usePublicationRecheck } from '@/state/use-publication-recheck';
import { supabase } from '@/supabase/client';
import type { BentoCommentRow } from '@/supabase/types';

type Pages = InfiniteData<BentoCommentRow[], string | null>;

const commentsQueryKey = (bentoId: string) => ['comments', bentoId] as const;

/** La liste garde sa place autour de son premier commentaire visible. */
const STAY = { minIndexForVisible: 0 };

/** Ce que la confirmation ouverte fera : supprimer un commentaire, ou bloquer son auteur. */
type Confirm = { kind: 'delete' | 'block'; comment: BentoCommentRow };

/**
 * Les commentaires d'un bento, chantier 22 (§5.2) : la liste dans l'ordre où ils
 * ont été écrits, ouverte sur les plus récents, en bas, puis le champ, au-dessus
 * du clavier.
 *
 * Écrire demande d'avoir publié son bento et gardé son compte (D3) : sans, le
 * champ laisse place à ce qui manque, une étape à la fois (§5.3). Un
 * propriétaire qui refuse les commentaires, ou l'interrupteur éteint (D15),
 * ferment le champ et vident la liste, ce que la base fait de son côté.
 *
 * Depuis le chantier 33 (`s01` à `s03`, D13), une feuille du design sur la page,
 * à 82 % de l'écran, dans une route transparente : les `Comment`, « Voir les
 * précédents », le menu d'un commentaire en `ActionSheet`, « Supprimer » et
 * « Bloquer » confirmés par un `Dialog` (D11) ; au pied, le `CommentComposer`, ou
 * la `PromptCard` de l'étape à franchir. Les erreurs se disent sous le champ ; les
 * toasts, dont le merci d'un signalement, par l'hôte de la feuille.
 */
export default function CommentsScreen() {
  const { bentoId } = useLocalSearchParams<{ bentoId: string }>();
  const queryClient = useQueryClient();
  const offlineInset = useOfflineInset();
  const listRef = useRef<FlatList<BentoCommentRow>>(null);

  const kept = useSession((s) => keptEmail(s.user) !== null);
  const hasPublished = useBento((s) => s.own.some((b) => b.publishedAt !== null));
  const recheckingPublication = usePublicationRecheck(hasPublished);
  const commentsEnabled = useAppStatus((s) => s.config?.commentsEnabled ?? true);
  const social = useSocial((s) => s.byId[bentoId]);
  const bumpComments = useSocial((s) => s.bumpComments);
  const blocked = useBlocked((s) => s.index);

  const [text, setText] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [menuFor, setMenuFor] = useState<BentoCommentRow | null>(null);
  const [confirm, setConfirm] = useState<Confirm | null>(null);
  // À l'ouverture, la liste se tient en bas, sur les plus récents, le temps que ses
  // lignes et le pied de la feuille prennent leur place ; elle est au lecteur dès
  // qu'elle en bouge, au doigt, au lecteur d'écran ou pour un envoi. Elle s'y tient
  // de nouveau quand le clavier d'Android se lève.
  const atEnd = useRef(true);
  const holdEnd = () => {
    if (!atEnd.current) return;
    // Le bas que mesure le téléphone, pas celui de `FlatList.scrollToEnd` : elle
    // l'estime d'après ses lignes, dont aucune n'est mesurée au premier affichage.
    // Elle répondait zéro, et la feuille s'ouvrait sur le plus ancien.
    // Ses types en font un élément ; c'est le `ScrollView` de la liste.
    const scroll = listRef.current?.getScrollResponder() as unknown as ScrollView | undefined;
    scroll?.scrollToEnd({ animated: false });
  };
  const releaseEnd = ({ nativeEvent }: NativeSyntheticEvent<NativeScrollEvent>) => {
    const { contentOffset, contentSize, layoutMeasurement } = nativeEvent;
    if (contentSize.height - layoutMeasurement.height - contentOffset.y > 1) atEnd.current = false;
  };
  // Ce que fera l'option choisie, une fois le menu sorti : iOS refuse une
  // fenêtre présentée pendant qu'une autre se ferme.
  const afterMenu = useRef<(() => void) | null>(null);

  // La feuille : montée à l'ouverture, elle redescend avant que la route parte.
  const [open, setOpen] = useState(true);
  const left = useRef(false);
  const alive = useRef(true);
  useEffect(
    () => () => {
      alive.current = false;
    },
    [],
  );
  // Combien d'écrans fermer en partant : la feuille, ou davantage pour revenir à
  // la page d'un auteur déjà ouverte plus bas (D4 du retour de recette de la
  // 2.0.0, un compte n'étant jamais deux fois dans l'historique).
  const leaveDepth = useRef(1);
  // La route part une fois, et seulement si elle est encore là ; si la sortie de
  // la feuille n'aboutissait pas, elle part d'elle-même au bout d'une seconde.
  const leave = () => {
    if (left.current || !alive.current) return;
    left.current = true;
    if (leaveDepth.current > 1) router.dismiss(leaveDepth.current);
    else router.back();
  };
  // Le profil d'un auteur : ouvert par-dessus la feuille, comme avant, ou, déjà
  // ouvert dessous, la feuille redescend et l'on y revient.
  const account = useOpenAccount();
  const openAuthor = (pseudo: string) => {
    const depth = account.depth(pseudo);
    if (depth === null || depth === 0) {
      account.open(pseudo);
      return;
    }
    leaveDepth.current = depth;
    setOpen(false);
  };
  useEffect(() => {
    if (open) return;
    const fallback = setTimeout(leave, 1000);
    return () => clearTimeout(fallback);
    // `leave` ne lit que des refs : seule la fermeture compte.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  useEffect(() => {
    // Ouvert par un lien, l'écran ne connaît pas encore les réglages du bento.
    void useSocial.getState().load([bentoId]);
  }, [bentoId]);

  // Le clavier levé, la feuille raccourcit au-dessus de lui : les derniers
  // commentaires restent en vue. Android le dit avant qu'elle ait raccourci, et la
  // liste s'arrêtait deux commentaires trop tôt : elle se tient en bas jusque-là.
  useEffect(() => {
    const shown = Keyboard.addListener('keyboardDidShow', () => {
      atEnd.current = Platform.OS === 'android';
      if (atEnd.current) return holdEnd();
      listRef.current?.scrollToEnd({ animated: true });
    });
    return () => shown.remove();
  }, []);

  const query = useInfiniteQuery({
    queryKey: commentsQueryKey(bentoId),
    initialPageParam: null as string | null,
    queryFn: async ({ pageParam }) => {
      await needAccount();
      return fetchComments(supabase, bentoId, pageParam);
    },
    // Une page pleine en laisse peut-être d'autres, plus anciennes que son
    // premier commentaire.
    getNextPageParam: (last) =>
      last.length === COMMENTS_PAGE ? (last[0]?.created_at ?? null) : null,
  });

  const comments = useMemo(
    () =>
      [...(query.data?.pages ?? [])]
        .reverse()
        .flat()
        // Bloquer prend effet tout de suite ; la base les retire aussi à la
        // lecture suivante (D9).
        .filter(
          (c) =>
            c.is_mine ||
            !isBlockedAccount(blocked, { userId: c.author_id, pseudo: c.author_pseudo }),
        ),
    [query.data, blocked],
  );

  // Des commentaires plus anciens sont à venir, ou déjà là. Dès la première page, pas à
  // l'appui sur « Voir les précédents » : si la réponse arrive dans la même image, le
  // téléphone n'a pas le temps de retenir sa place.
  const pageCount = query.data?.pages.length ?? 0;
  const older = query.hasNextPage || pageCount > 1;

  const closed = !commentsEnabled || social?.acceptsComments === false;
  const gate = commentGate({ hasPublished, kept });

  const setPages = (update: (pages: BentoCommentRow[][]) => BentoCommentRow[][]) =>
    queryClient.setQueryData<Pages>(commentsQueryKey(bentoId), (data) =>
      data ? { ...data, pages: update(data.pages) } : { pages: update([[]]), pageParams: [null] },
    );

  const send = async () => {
    if (busy || !canSendComment(text)) return;
    setBusy(true);
    setError(null);
    try {
      const row = await postComment(supabase, bentoId, text);
      atEnd.current = false;
      setPages((pages) => [[...(pages[0] ?? []), row], ...pages.slice(1)]);
      bumpComments(bentoId, 1);
      setText('');
      requestAnimationFrame(() => listRef.current?.scrollToEnd({ animated: true }));
      // Chantier 42 (D13) : un commentaire pose Commentateur ; il se fête ici,
      // sur la feuille, là où le geste a eu lieu (b05). Chantier 44 (k01) : la
      // capsule de la semaine ou d'un succès suit son toast.
      void celebrateNewAchievements().then(announceNewCapsules);
    } catch (e) {
      // Un refus attendu (filtre, rythme, droits) se dit à l'écran ; seul
      // l'inattendu se journalise.
      if (!socialErrorKey(e)) console.warn('[commentaires] envoi', e);
      setError(socialErrorMessage(e));
    } finally {
      setBusy(false);
    }
  };

  const remove = async (comment: BentoCommentRow) => {
    try {
      if (await deleteComment(supabase, comment.id)) {
        setPages((pages) => pages.map((page) => page.filter((c) => c.id !== comment.id)));
        if (comment.status === 'visible') bumpComments(bentoId, -1);
      }
    } catch (e) {
      // Un refus attendu (filtre, rythme, droits) se dit à l'écran ; seul
      // l'inattendu se journalise.
      if (!socialErrorKey(e)) console.warn('[commentaires] suppression', e);
      setError(socialErrorMessage(e));
    }
  };

  const block = (comment: BentoCommentRow) => {
    void useBlocked.getState().block({ userId: comment.author_id, pseudo: comment.author_pseudo });
    // Ses commentaires sortent du nombre : relu tout de suite.
    void useSocial.getState().load([bentoId], { force: true });
  };

  const ask = (next: Confirm) => () => {
    afterMenu.current = () => {
      setConfirm(next);
      // L'ouverture d'une confirmation destructive, le retour du guide.
      warningFeedback();
    };
  };

  const actionsFor = (comment: BentoCommentRow): ActionSheetAction[] => {
    const erase: ActionSheetAction = {
      label: 'Supprimer',
      icon: 'trash',
      tone: 'danger',
      onPress: ask({ kind: 'delete', comment }),
    };
    if (comment.is_mine) return [erase];
    const actions: ActionSheetAction[] = [
      {
        label: 'Signaler ce commentaire',
        icon: 'flag',
        onPress: () => {
          afterMenu.current = () =>
            router.push({
              pathname: '/report',
              params: { kind: 'comment', id: comment.id, pseudo: comment.author_pseudo },
            });
        },
      },
      {
        label: `Bloquer @${comment.author_pseudo}`,
        icon: 'prohibit',
        tone: 'danger',
        onPress: ask({ kind: 'block', comment }),
      },
    ];
    if (comment.can_delete) actions.push(erase);
    return actions;
  };

  // Demander de publier seulement une fois la base relue, cf. `usePublicationRecheck`.
  const silent = closed || (gate === 'publish' && recheckingPublication);
  const footer = silent ? undefined : gate ? (
    <SheetFooter>
      <PromptCard
        mood={gate === 'publish' ? 'content' : 'intello'}
        text={
          gate === 'publish'
            ? 'Publie ton bento pour commenter. Ton pseudo vient avec.'
            : `Garde ton compte pour commenter. Un code par mail, et tes commentaires te suivent d’un ${webOr('appareil', 'téléphone')} à l’autre.`
        }
        action={gate === 'publish' ? 'Composer mon bento' : 'Garder mon compte'}
        onAction={() => {
          if (gate === 'publish') {
            router.back();
            router.navigate('/(tabs)/compose');
          } else {
            router.push('/account/keep');
          }
        }}
      />
    </SheetFooter>
  ) : (
    <SheetFooter>
      <CommentComposer
        value={text}
        onChangeText={(value) => {
          setText(value);
          setError(null);
        }}
        canSend={!busy && canSendComment(text)}
        sending={busy}
        onSend={() => void send()}
      />
      <Remaining text={text} />
      {error ? <FieldError message={error} /> : null}
    </SheetFooter>
  );

  return (
    <View style={{ flex: 1, marginTop: offlineInset }}>
      <Sheet
        visible={open}
        onClose={() => setOpen(false)}
        onHidden={leave}
        inScreen
        height="large"
        title="Commentaires"
        footer={footer}
      >
        {closed ? (
          <Centered>
            <EmptyState size={96} message="Les commentaires sont fermés sur ce bento." />
          </Centered>
        ) : query.isLoading ? (
          <View accessible accessibilityLabel="Chargement des commentaires">
            <Skeleton kind="list" rows={3} />
          </View>
        ) : query.isError ? (
          <Centered>
            <EmptyState
              size={96}
              mood="gene"
              message="Les commentaires n'ont pas pu se charger."
              action="Réessayer"
              actionVariant="secondary"
              onAction={() => void query.refetch()}
            />
          </Centered>
        ) : (
          <FlatList
            ref={listRef}
            data={comments}
            keyExtractor={(c) => c.id}
            contentContainerStyle={{ paddingBottom: 12, flexGrow: 1 }}
            // Les 16 entre deux enfants de la feuille (`.mbp-sheet__body`).
            ItemSeparatorComponent={Gap}
            keyboardShouldPersistTaps="handled"
            // Une page entière d'un coup : par dix, la liste défilait sous les yeux.
            // Dans un navigateur, toutes : `KeepPlace` y mesure la liste entière.
            initialNumToRender={ON_WEB ? Math.max(COMMENTS_PAGE, comments.length) : COMMENTS_PAGE}
            // « Voir les précédents » les ajoute au-dessus : on reste sur le
            // commentaire qu'on lisait.
            maintainVisibleContentPosition={older ? STAY : undefined}
            onContentSizeChange={holdEnd}
            onLayout={holdEnd}
            onScroll={releaseEnd}
            ListHeaderComponent={
              query.hasNextPage ? (
                <View style={{ alignItems: 'center', paddingBottom: 4 }}>
                  <Button
                    variant="tertiary"
                    size="sm"
                    label={query.isFetchingNextPage ? 'Chargement…' : 'Voir les précédents'}
                    accessibilityLabel="Voir les commentaires précédents"
                    loading={query.isFetchingNextPage}
                    onPress={() => void query.fetchNextPage()}
                  />
                </View>
              ) : null
            }
            ListEmptyComponent={
              <Centered>
                <EmptyState
                  size={96}
                  message="Aucun commentaire pour l'instant. Lance la conversation."
                />
              </Centered>
            }
            renderItem={({ item }) => (
              <CommentRow
                comment={item}
                onAuthor={() => openAuthor(item.author_pseudo)}
                onMore={() => setMenuFor(item)}
              />
            )}
          />
        )}
      </Sheet>

      <ActionSheet
        visible={menuFor !== null}
        title={menuFor ? `Commentaire de @${menuFor.author_pseudo}` : undefined}
        actions={menuFor ? actionsFor(menuFor) : []}
        onClose={() => setMenuFor(null)}
        onHidden={() => {
          const run = afterMenu.current;
          afterMenu.current = null;
          run?.();
        }}
      />
      <Dialog
        visible={confirm !== null}
        mood={confirm?.kind === 'block' ? 'enerve' : 'gene'}
        title={
          confirm?.kind === 'block'
            ? `Bloquer @${confirm.comment.author_pseudo} ?`
            : 'Supprimer ce commentaire ?'
        }
        message={
          confirm?.kind === 'block'
            ? 'Il ne pourra plus commenter ni aimer tes bentos, et ses commentaires y disparaissent. Tu peux le débloquer depuis tes réglages.'
            : undefined
        }
        actions={[
          {
            label: confirm?.kind === 'block' ? 'Bloquer' : 'Supprimer',
            variant: 'danger',
            onPress: () => {
              if (confirm?.kind === 'block') block(confirm.comment);
              else if (confirm) void remove(confirm.comment);
              setConfirm(null);
            },
          },
          { label: 'Annuler', variant: 'secondary', onPress: () => setConfirm(null) },
        ]}
        onCancel={() => setConfirm(null)}
      />
      {/* Le merci d'un signalement, et ses propres toasts : une route
          transparente couvre l'hôte de la racine sur iOS. */}
      <ToastHost scope="modal" />
      {ON_WEB ? <KeepPlace list={listRef} pages={pageCount} /> : null}
    </View>
  );
}

function Centered({ children }: { children: React.ReactNode }) {
  return <View style={{ flex: 1, justifyContent: 'center', paddingBottom: 24 }}>{children}</View>;
}

function Gap() {
  return <View style={{ height: 16 }} />;
}

/**
 * Un commentaire, le `Comment` du design : l'avatar mène au profil de l'auteur ;
 * masqué par l'équipe, il le dit, avec son motif (pour son auteur seulement, la
 * base ne le rendant qu'à lui).
 */
function CommentRow({
  comment,
  onAuthor,
  onMore,
}: {
  comment: BentoCommentRow;
  onAuthor: () => void;
  onMore: () => void;
}) {
  const popy = popyKeyFor(comment.author_pseudo, comment.author_avatar);
  const hidden = comment.status === 'hidden';
  const guest = useGuestMarks()({ id: comment.author_id, pseudo: comment.author_pseudo });
  return (
    <Comment
      handle={`@${comment.author_pseudo}`}
      guest={guest}
      time={relativeDate(comment.created_at)}
      text={comment.body}
      mood={popy}
      color={popyTint(popy)}
      notice={
        hidden
          ? `Masqué par l'équipe${comment.hidden_reason ? ` · ${comment.hidden_reason}` : ''}`
          : null
      }
      onAuthorPress={onAuthor}
      onMore={onMore}
    />
  );
}

/** Ce qu'il reste à écrire, sous les 30 derniers caractères. */
function Remaining({ text }: { text: string }) {
  const remaining = commentRemaining(text);
  if (remaining > COMMENT_WARN_REMAINING) return null;
  return (
    <Text
      variant="footnote"
      color={remaining < 0 ? 'text-danger' : 'text-secondary'}
      accessibilityLiveRegion="polite"
      style={{ alignSelf: 'flex-end' }}
    >
      {remaining >= 0
        ? `${remaining} caractère${remaining > 1 ? 's' : ''} restant${remaining > 1 ? 's' : ''}`
        : `${-remaining} de trop`}
    </Text>
  );
}
