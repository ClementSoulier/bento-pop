import { useCallback, useMemo, useRef, useState } from 'react';
import { Pressable, ScrollView, View, useWindowDimensions } from 'react-native';
import { useSegments } from 'expo-router';
import { useQuery } from '@tanstack/react-query';
import { popyKeyFor, type CaseMeta } from '@bento-pop/supabase-mobile/bento';
import {
  Avatar,
  Icon,
  ItemHero,
  QuizInvite,
  Sheet,
  Tag,
  Text,
  caseCategory,
  popyTint,
  useFontScale,
  onSheet,
  useTheme,
} from '@/design';
import { openQuizWork } from '@/components/quiz/open-quiz';
import { shelfOf } from '@/components/quiz/shelf';
import { useWorksOnABento } from '@/components/quiz/use-quiz';
import { useOpenFind } from '@/components/search/use-open-find';
import { selectionFeedback } from '@/lib/haptics';
import { itemBentosQueryOptions, otherBentos, type ItemBento } from '@/lib/item-bentos';
import {
  heroHeight,
  isLargeText,
  otherBentosAccessibilityLabel,
  otherBentosLabel,
  sheetAbout,
  sheetEyebrow,
  sheetEyebrowAccessibilityLabel,
  sheetSubtitle,
  sheetTitle,
  sheetWhyTitle,
} from '@/lib/item-sheet';
import type { PublicBento, PublicTile } from '@/lib/public-bento';
import { workInvite, workOfItem, type QuizWork } from '@/lib/quiz-works';
import { sharedItemQuery } from '@/lib/search';
import { whyLines, type WhyLine } from '@/lib/whys';
import { useAppStatus } from '@/state/app-status';
import { useBlocked } from '@/state/blocked';
import { useOwnWhys } from '@/state/own-whys';
import { useSearchRequest } from '@/state/search-request';
import { useViewerAccount } from '@/state/session';
import { publicSupabase } from '@/supabase/client';

/**
 * La case touchée sur la page d'un bento, et sa feuille. Elle garde sa case le
 * temps de redescendre : la feuille part avec son contenu.
 */
export function useItemSheet() {
  const [shown, setShown] = useState<{ caseKey: string | null; visible: boolean }>({
    caseKey: null,
    visible: false,
  });
  const open = useCallback((caseKey: string) => {
    selectionFeedback();
    setShown({ caseKey, visible: true });
  }, []);
  const onClose = useCallback(() => setShown((s) => ({ ...s, visible: false })), []);
  return { open, sheet: { ...shown, onClose } };
}

/**
 * En savoir plus sur une case (chantier 53, `docs/UX-53-SAVOIR-PLUS-CASE.md`) :
 * ce que la case coupe, en entier, et les deux phrases de l'équipe, arrivées avec
 * la page. Seul « Dans 9 autres bentos » se lit à l'ouverture ; s'il ne vient pas,
 * la feuille se suffit. Quand l'œuvre a un quiz, une ligne y mène (chantier 60).
 */
export function ItemSheet({
  bento,
  isOwn,
  caseKey,
  visible,
  onClose,
}: {
  bento: PublicBento;
  isOwn: boolean;
  caseKey: string | null;
  visible: boolean;
  onClose: () => void;
}) {
  const meta = bento.cases.find((c) => c.key === caseKey);
  const tile = caseKey ? bento.slots[caseKey] : undefined;

  const whysOn = useAppStatus((s) => s.config?.whysEnabled ?? true);
  // Les siens, masqués compris, que la section des pourquoi a lus.
  const ownWhys = useOwnWhys((s) => s.byBento[bento.id]);
  const why =
    meta && whysOn
      ? whyLines([meta], bento.slots, bento.whys, isOwn && ownWhys ? ownWhys : null)[0]
      : undefined;

  const { data: rows } = useQuery({
    ...itemBentosQueryOptions(publicSupabase, tile?.itemId ?? ''),
    enabled: visible && tile !== undefined,
  });
  const blocked = useBlocked((s) => s.index);
  const viewer = useViewerAccount();
  const others = useMemo(
    () => otherBentos(rows ?? [], { bentoId: bento.id }, blocked, viewer),
    [rows, bento.id, blocked, viewer],
  );

  const works = useWorksOnABento();
  const quiz = workOfItem(works, tile?.itemId);

  // Trouver s'ouvre une fois la feuille redescendue : en s'ouvrant, il referme la
  // page qui la porte, et la feuille disparaîtrait d'un coup. Le quiz aussi, qui
  // s'ouvrirait dessous.
  const after = useRef<(() => void) | null>(null);
  const openFind = useOpenFind();
  const inTabs = useSegments()[0] === '(tabs)';
  const onHidden = () => {
    const go = after.current;
    after.current = null;
    go?.();
  };
  const leaveFor = (go: () => void) => {
    selectionFeedback();
    after.current = go;
    onClose();
  };

  return (
    <ItemSheetView
      visible={visible}
      onClose={onClose}
      onHidden={onHidden}
      meta={meta}
      item={tile}
      pseudo={bento.pseudo}
      isOwn={isOwn}
      why={why}
      others={others}
      onOthers={() => {
        if (!tile) return;
        const q = sharedItemQuery(tile);
        leaveFor(() => {
          useSearchRequest.getState().request(q);
          openFind(!inTabs);
        });
      }}
      quiz={quiz}
      onQuiz={() => quiz && leaveFor(() => openQuizWork(quiz.id))}
    />
  );
}

/** La feuille sans ses lectures : celle de l'app, et ses états dans le catalogue. */
export function ItemSheetView({
  visible,
  onClose,
  onHidden,
  inline,
  meta,
  item,
  pseudo,
  isOwn,
  why,
  others,
  onOthers,
  quiz,
  onQuiz,
}: {
  visible: boolean;
  onClose: () => void;
  onHidden?: () => void;
  /** Posée dans le catalogue, sans `Modal`. */
  inline?: boolean;
  meta: CaseMeta | undefined;
  item:
    | Pick<PublicTile, 'title' | 'subtitle' | 'imageUrl' | 'imageCredit' | 'typeKey' | 'about'>
    | undefined;
  pseudo: string;
  isOwn: boolean;
  why?: Pick<WhyLine, 'body' | 'hidden' | 'hiddenReason'>;
  others: { bentos: readonly Pick<ItemBento, 'bentoId' | 'pseudo' | 'avatar'>[]; capped: boolean };
  onOthers: () => void;
  /** Le quiz de son œuvre, quand elle en a un. */
  quiz?: Pick<QuizWork, 'name' | 'shelf' | 'steps' | 'done'> | null;
  onQuiz?: () => void;
}) {
  const { colors, radius } = onSheet(useTheme());
  const fontScale = useFontScale();
  const { height } = useWindowDimensions();
  if (!meta || !item) return null;

  const category = caseCategory(meta);
  const about = sheetAbout(item);
  const subtitle = sheetSubtitle(item);
  // Texte agrandi, un long titre prend l'écran d'un petit iPhone : il défile avec
  // le reste, et l'en-tête ne garde que sa case et sa croix.
  const scrolls = isLargeText(fontScale);
  const othersLabel = otherBentosLabel(others.bentos.length, others.capped);
  const whyTitle = sheetWhyTitle(pseudo, isOwn);
  const notice = why?.hidden
    ? `Masqué par l'équipe${why.hiddenReason ? ` · ${why.hiddenReason}` : ''}`
    : null;

  return (
    <Sheet
      visible={visible}
      onClose={onClose}
      onHidden={onHidden}
      inline={inline}
      eyebrow={sheetEyebrow(meta, pseudo, isOwn)}
      eyebrowLeading={<Tag category={category} variant="surface" label={meta.stamp} />}
      eyebrowAccessibilityLabel={sheetEyebrowAccessibilityLabel(meta, pseudo, isOwn)}
      title={scrolls ? undefined : sheetTitle(item)}
      subtitle={scrolls ? undefined : (subtitle ?? undefined)}
    >
      <ScrollView
        style={{ flexGrow: 0 }}
        contentContainerStyle={{ gap: 16 }}
        alwaysBounceVertical={false}
      >
        {scrolls ? (
          <View style={{ gap: 4 }}>
            <Text variant="title-2" accessibilityRole="header">
              {sheetTitle(item)}
            </Text>
            {subtitle ? (
              <Text variant="subhead" color="text-secondary">
                {subtitle}
              </Text>
            ) : null}
          </View>
        ) : null}
        <View style={{ gap: 8 }}>
          <ItemHero
            category={category}
            title={item.title}
            imageUrl={item.imageUrl}
            height={heroHeight(height, fontScale, Boolean(item.imageUrl))}
          />
          {item.imageUrl && item.imageCredit ? (
            <Text variant="footnote" color="text-secondary">
              {item.imageCredit}
            </Text>
          ) : null}
        </View>
        {about ? <Text variant="body-l">{about}</Text> : null}
        {why ? (
          <View
            accessible
            accessibilityLabel={`${whyTitle} : ${why.body}${notice ? ` ${notice}.` : ''}`}
            style={{
              gap: 4,
              paddingVertical: 12,
              paddingHorizontal: 14,
              borderRadius: radius.md,
              backgroundColor: colors['bg-sunken'],
            }}
          >
            <Text variant="label-s" color="text-secondary">
              {whyTitle}
            </Text>
            <Text variant="body">{why.body}</Text>
            {notice ? (
              <Text variant="footnote" color="text-secondary">
                {notice}
              </Text>
            ) : null}
          </View>
        ) : null}
        {quiz && onQuiz ? (
          <QuizInvite
            {...shelfOf(quiz.shelf)}
            title={`Le quiz ${quiz.name}`}
            message={workInvite(quiz)}
            action={{
              label: 'Jouer',
              accessibilityLabel: `Jouer au quiz ${quiz.name}`,
              onPress: onQuiz,
            }}
          />
        ) : null}
        {othersLabel ? (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={otherBentosAccessibilityLabel(
              item,
              others.bentos.length,
              others.capped,
            )}
            onPress={onOthers}
            style={{ flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 48 }}
          >
            <Faces bentos={others.bentos} />
            <Text variant="body-strong" style={{ flex: 1 }}>
              {othersLabel}
            </Text>
            <Icon name="caret-right" size={18} />
          </Pressable>
        ) : null}
      </ScrollView>
    </Sheet>
  );
}

/** Trois têtes au plus, l'une sur l'autre, cerclées du fond de la feuille. */
function Faces({
  bentos,
}: {
  bentos: readonly Pick<ItemBento, 'bentoId' | 'pseudo' | 'avatar'>[];
}) {
  const { colors } = useTheme();
  return (
    <View style={{ flexDirection: 'row', marginLeft: -2 }}>
      {bentos.slice(0, 3).map((b, index) => {
        const popy = popyKeyFor(b.pseudo, b.avatar);
        return (
          <View
            key={b.bentoId}
            style={{
              marginLeft: index === 0 ? 0 : -12,
              padding: 2,
              borderRadius: 14,
              backgroundColor: colors['bg-elevated'],
            }}
          >
            <Avatar mood={popy} color={popyTint(popy)} size="xs" />
          </View>
        );
      })}
    </View>
  );
}
