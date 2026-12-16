import { useEffect, useLayoutEffect, useRef } from 'react';
import type { FlatList, NativeScrollEvent, NativeSyntheticEvent, ScrollView } from 'react-native';
import type { ThreadItem } from '@/lib/comment-threads';
import { ON_WEB } from '@/lib/on-web';

/** Le temps de tenir une ligne : celui que la feuille et le clavier prennent à se poser. */
const HOLD_MS = 1200;
/** Une ligne pas encore mesurée : on y revient, dix fois au plus. */
const RETRY_MS = 60;
const RETRIES = 10;

type Row = { key: string; position: number };
type Hold = 'end' | Row | null;
type Timer = ReturnType<typeof setTimeout>;

/** L'identifiant d'une ligne dans un navigateur. */
export const rowId = (key: string) => `commentaire-${key}`;

/**
 * Où se tient la liste des commentaires (chantiers 33 et 62). À l'ouverture,
 * en bas, sur les plus récents, le temps que ses lignes et le pied de la
 * feuille prennent leur place ; elle est au lecteur dès qu'elle en bouge, au
 * doigt, au lecteur d'écran ou pour un envoi.
 *
 * Elle sait aussi tenir une ligne : le commentaire auquel on répond, juste
 * au-dessus du champ pendant que le clavier monte, ou celui qu'annonçait une
 * notification. Pas plus d'un instant : rien ne retient la liste ensuite.
 */
export function useCommentPlace(items: readonly ThreadItem[]) {
  const list = useRef<FlatList<ThreadItem>>(null);
  const hold = useRef<Hold>('end');
  const retry = useRef<{ row: Row; animated: boolean; left: number } | null>(null);
  const timers = useRef<{ hold?: Timer; retry?: Timer }>({});
  const shown = useRef(items);
  useLayoutEffect(() => {
    shown.current = items;
  }, [items]);
  useEffect(() => {
    const running = timers.current;
    return () => {
      clearTimeout(running.hold);
      clearTimeout(running.retry);
    };
  }, []);

  const goTo = (row: Row, animated: boolean) => {
    const index = shown.current.findIndex((item) => item.key === row.key);
    if (index < 0) return;
    if (ON_WEB && row.position === 1) {
      // Pas de clavier qui couvre la moitié de l'écran : ne bouger que si elle est cachée.
      document.getElementById(rowId(row.key))?.scrollIntoView({ block: 'nearest' });
      return;
    }
    list.current?.scrollToIndex({ index, viewPosition: row.position, animated });
  };

  const apply = () => {
    if (hold.current === null) return;
    if (hold.current !== 'end') return goTo(hold.current, false);
    // Le bas que mesure le téléphone, pas celui de `FlatList.scrollToEnd` : elle
    // l'estime d'après ses lignes, dont aucune n'est mesurée au premier affichage.
    // Elle répondait zéro, et la feuille s'ouvrait sur le plus ancien.
    // Ses types en font un élément ; c'est le `ScrollView` de la liste.
    const scroll = list.current?.getScrollResponder() as unknown as ScrollView | undefined;
    scroll?.scrollToEnd({ animated: false });
  };

  const release = () => {
    hold.current = null;
    retry.current = null;
  };

  return {
    list,
    /** Se tient de nouveau en bas. */
    holdEnd: () => {
      hold.current = 'end';
      apply();
    },
    /**
     * Tient une ligne un instant : à mi-hauteur (0,5), ou juste au-dessus du
     * champ (1). `now` à faux attend que la feuille change de hauteur : le
     * clavier arrive, la liste ne bouge pas deux fois.
     */
    holdRow: (key: string, position: 0.5 | 1, now = true) => {
      const row = { key, position };
      hold.current = row;
      clearTimeout(timers.current.hold);
      timers.current.hold = setTimeout(() => {
        if (hold.current === row) hold.current = null;
      }, HOLD_MS);
      retry.current = { row, animated: false, left: RETRIES };
      if (now) apply();
    },
    /** Va à une ligne qui vient d'arriver, sans la tenir. */
    showRow: (key: string) => {
      const row = { key, position: 1 };
      hold.current = null;
      retry.current = { row, animated: true, left: RETRIES };
      goTo(row, true);
    },
    release,
    listProps: {
      onContentSizeChange: apply,
      onLayout: apply,
      onScroll: ({ nativeEvent }: NativeSyntheticEvent<NativeScrollEvent>) => {
        if (hold.current !== 'end') return;
        const { contentOffset, contentSize, layoutMeasurement } = nativeEvent;
        if (contentSize.height - layoutMeasurement.height - contentOffset.y > 1) release();
      },
      // Au doigt, la liste est à lui, même si une ligne était tenue.
      onScrollBeginDrag: release,
      onScrollToIndexFailed: () => {
        const wanted = retry.current;
        if (!wanted || wanted.left === 0) return;
        wanted.left -= 1;
        clearTimeout(timers.current.retry);
        timers.current.retry = setTimeout(() => {
          if (retry.current === wanted) goTo(wanted.row, wanted.animated);
        }, RETRY_MS);
      },
    },
  };
}
