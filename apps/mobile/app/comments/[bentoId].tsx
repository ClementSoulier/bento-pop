import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { useGuestMarks } from '@/components/guest/use-guest-badges';
import { FlatList, Keyboard, Platform, View, type TextInput } from 'react-native';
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
  GoneComment,
  PromptCard,
  ReplyBanner,
  Sheet,
  SheetFooter,
  Skeleton,
  Text,
  popyTint,
  type ActionSheetAction,
} from '@/design';
import { FieldError } from '@/design/inputs/TextField';
import { rowId, useCommentPlace } from '@/components/comments/use-comment-place';
import { KeepPlace } from '@/components/KeepPlace';
import { ToastHost } from '@/components/ToastHost';
import { warningFeedback } from '@/lib/haptics';
import { keptEmail } from '@/lib/account';
import { isBlockedAccount } from '@/lib/blocked-accounts';
import {
  GONE_COMMENT,
  arrivalKey,
  hasReplies,
  olderThanPage,
  toThreadItems,
  withPosted,
  withRemoved,
  type ThreadItem,
} from '@/lib/comment-threads';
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
import type { BentoThreadRow } from '@/supabase/types';

type Pages = InfiniteData<BentoThreadRow[], string | null>;

const commentsQueryKey = (bentoId: string) => ['comments', bentoId] as const;

/** La liste garde sa place autour de son premier commentaire visible. */
const STAY = { minIndexForVisible: 0 };

/** Ce que la confirmation ouverte fera : supprimer un commentaire, ou bloquer son auteur. */
type Confirm = { kind: 'delete' | 'block'; comment: BentoThreadRow };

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
 *
 * Chantier 62 : « Répondre » sous chaque commentaire, les réponses rangées
 * dessous en retrait, à qui l'on répond au-dessus du champ. Ouverte depuis une
 * notification, la feuille va au commentaire annoncé (R9) : `comment`, son
 * identifiant, ou `at`, sa date.
 */
export default function CommentsScreen() {
  const { bentoId, comment, at } = useLocalSearchParams<{
    bentoId: string;
    comment?: string;
    at?: string;
  }>();
  const queryClient = useQueryClient();
  const offlineInset = useOfflineInset();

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
  const [menuFor, setMenuFor] = useState<BentoThreadRow | null>(null);
  const [confirm, setConfirm] = useState<Confirm | null>(null);
  // Le commentaire auquel on répond ; sans lui, on commente le bento.
  const [replyTo, setReplyTo] = useState<BentoThreadRow | null>(null);
  const field = useRef<TextInput>(null);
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

  const query = useInfiniteQuery({
    queryKey: commentsQueryKey(bentoId),
    initialPageParam: null as string | null,
    queryFn: async ({ pageParam }) => {
      await needAccount();
      return fetchComments(supabase, bentoId, pageParam);
    },
    // Une page pleine en laisse peut-être d'autres, plus anciennes que son
    // premier commentaire.
    getNextPageParam: (last) => olderThanPage(last, COMMENTS_PAGE),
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
  const items = useMemo(() => toThreadItems(comments), [comments]);
  const place = useCommentPlace(items);

  // Des commentaires plus anciens sont à venir, ou déjà là. Dès la première page, pas à
  // l'appui sur « Voir les précédents » : si la réponse arrive dans la même image, le
  // téléphone n'a pas le temps de retenir sa place.
  const pageCount = query.data?.pages.length ?? 0;
  const older = query.hasNextPage || pageCount > 1;

  const closed = !commentsEnabled || social?.acceptsComments === false;
  const gate = commentGate({ hasPublished, kept });

  // Le commentaire qu'annonçait la notification (R9). Absent d'une liste déjà
  // gardée, il vient d'arriver : on la relit une fois. Introuvable, la feuille
  // reste en bas.
  const wanted = useRef(comment || at ? { id: comment, at } : null);
  const reread = useRef(false);
  const { isSuccess, isFetching, refetch } = query;
  useLayoutEffect(() => {
    if (!wanted.current || !isSuccess) return;
    const key = arrivalKey(comments, wanted.current);
    if (key) {
      wanted.current = null;
      place.holdRow(key, 0.5);
    } else if (!isFetching) {
      if (reread.current) wanted.current = null;
      else void refetch();
      reread.current = true;
    }
    // `place` ne tient que des refs.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isSuccess, isFetching, refetch, comments]);

  // Le clavier levé, la feuille raccourcit au-dessus de lui : les derniers
  // commentaires restent en vue, ou celui auquel on répond. Android le dit avant
  // qu'elle ait raccourci, et la liste s'arrêtait deux commentaires trop tôt :
  // elle s'y tient jusque-là.
  const replyKey = replyTo?.id ?? null;
  useEffect(() => {
    const shown = Keyboard.addListener('keyboardDidShow', () => {
      if (replyKey) return place.holdRow(replyKey, 1);
      if (Platform.OS === 'android') return place.holdEnd();
      place.release();
      place.list.current?.scrollToEnd({ animated: true });
    });
    return () => shown.remove();
    // `place` ne tient que des refs.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [replyKey]);

  const reply = (to: BentoThreadRow) => {
    setReplyTo(to);
    setError(null);
    // Clavier fermé par « retour », le champ d'Android garde le curseur : le lui
    // redonner ne rouvrirait rien.
    if (Platform.OS === 'android' && !Keyboard.isVisible()) field.current?.blur();
    field.current?.focus();
    // Le clavier ou le bandeau raccourciront la liste : elle le gardera en vue.
    place.holdRow(to.id, 1, false);
  };
  const stopReplying = () => {
    setReplyTo(null);
    setError(null);
    place.release();
  };

  const setPages = (update: (pages: BentoThreadRow[][]) => BentoThreadRow[][]) =>
    queryClient.setQueryData<Pages>(commentsQueryKey(bentoId), (data) =>
      data ? { ...data, pages: update(data.pages) } : { pages: update([[]]), pageParams: [null] },
    );

  const send = async () => {
    if (busy || !canSendComment(text)) return;
    setBusy(true);
    setError(null);
    try {
      const row = await postComment(supabase, bentoId, text, replyTo?.id);
      place.release();
      setPages((pages) => withPosted(pages, row));
      bumpComments(bentoId, 1);
      setText('');
      setReplyTo(null);
      requestAnimationFrame(() => {
        if (row.thread_id) place.showRow(row.id);
        else place.list.current?.scrollToEnd({ animated: true });
      });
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

  const remove = async (comment: BentoThreadRow) => {
    try {
      if (await deleteComment(supabase, comment.id)) {
        setPages((pages) => withRemoved(pages, comment.id));
        if (replyTo?.id === comment.id) setReplyTo(null);
        if (comment.status === 'visible') bumpComments(bentoId, -1);
      }
    } catch (e) {
      // Un refus attendu (filtre, rythme, droits) se dit à l'écran ; seul
      // l'inattendu se journalise.
      if (!socialErrorKey(e)) console.warn('[commentaires] suppression', e);
      setError(socialErrorMessage(e));
    }
  };

  const block = (comment: BentoThreadRow) => {
    if (replyTo?.author_id === comment.author_id) setReplyTo(null);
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

  const actionsFor = (comment: BentoThreadRow): ActionSheetAction[] => {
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
      {replyTo ? (
        <ReplyBanner
          handle={`@${replyTo.author_pseudo}`}
          text={replyTo.body}
          onCancel={stopReplying}
        />
      ) : null}
      <CommentComposer
        inputRef={field}
        label={replyTo ? `Ta réponse à @${replyTo.author_pseudo}` : undefined}
        placeholder={replyTo ? 'Ta réponse…' : undefined}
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
            ref={place.list}
            data={items}
            keyExtractor={(item) => item.key}
            contentContainerStyle={{ paddingBottom: 12, flexGrow: 1 }}
            keyboardShouldPersistTaps="handled"
            // Une page entière d'un coup, réponses comprises : par dix, la liste
            // défilait sous les yeux. Dans un navigateur, toutes : `KeepPlace` y
            // mesure la liste entière.
            initialNumToRender={Math.max(
              COMMENTS_PAGE,
              ON_WEB ? items.length : (query.data?.pages[0]?.length ?? 0),
            )}
            // « Voir les précédents » les ajoute au-dessus : on reste sur le
            // commentaire qu'on lisait.
            maintainVisibleContentPosition={older ? STAY : undefined}
            {...place.listProps}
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
            renderItem={({ item, index }) => (
              // Les 16 entre deux enfants de la feuille (`.mbp-sheet__body`), 6
              // entre un commentaire et ses réponses. Sous la ligne, pas dessus :
              // « Voir les précédents » ne doit pas décaler celle qu'on lisait.
              <View
                nativeID={rowId(item.key)}
                style={{ paddingBottom: gapUnder(items[index + 1]) }}
              >
                {item.kind === 'gone' ? (
                  <GoneComment text={GONE_COMMENT} />
                ) : (
                  <CommentRow
                    item={item}
                    onAuthor={() => openAuthor(item.comment.author_pseudo)}
                    onMore={() => setMenuFor(item.comment)}
                    onReply={
                      gate === null && item.comment.status === 'visible'
                        ? () => reply(item.comment)
                        : undefined
                    }
                  />
                )}
              </View>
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
            : confirm && hasReplies(comments, confirm.comment)
              ? 'Ses réponses restent.'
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
      {ON_WEB ? <KeepPlace list={place.list} pages={pageCount} /> : null}
    </View>
  );
}

function Centered({ children }: { children: React.ReactNode }) {
  return <View style={{ flex: 1, justifyContent: 'center', paddingBottom: 24 }}>{children}</View>;
}

/** L'écart sous une ligne, selon celle qui la suit. */
function gapUnder(next: ThreadItem | undefined): number {
  return next ? (next.opens ? 16 : 6) : 0;
}

/**
 * Un commentaire, le `Comment` du design : l'avatar mène au profil de l'auteur ;
 * masqué par l'équipe, il le dit, avec son motif (pour son auteur seulement, la
 * base ne le rendant qu'à lui).
 */
function CommentRow({
  item,
  onAuthor,
  onMore,
  onReply,
}: {
  item: Extract<ThreadItem, { kind: 'comment' }>;
  onAuthor: () => void;
  onMore: () => void;
  onReply?: () => void;
}) {
  const { comment, reply, mention } = item;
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
      reply={reply ? { to: comment.reply_to_pseudo && `@${comment.reply_to_pseudo}` } : null}
      mention={mention}
      onAuthorPress={onAuthor}
      onMore={onMore}
      onReply={onReply}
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
