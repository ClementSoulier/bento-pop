import { useCallback, useRef, useState } from 'react';
import { router } from 'expo-router';
import { AskSheet } from '@/design';
import { TAB_HREFS } from '@/lib/tab-routes';
import { openStore } from '@/lib/open-store';
import { useSession } from '@/state/session';
import { tradeRefusalView, type TradeRefusalInfo, type TradeRefusalView } from '@/lib/trades';
import type { TradeMode } from '@/supabase/types';

/**
 * Les refus d'un échange (chantier 47, x08) : une feuille, un pictogramme, ce
 * qui bloque et la suite. `show` l'ouvre, `sheet` se pose dans l'écran.
 *
 * Ce que fait le bouton vient une fois la feuille sortie : sous iOS, un écran
 * poussé pendant qu'elle est là s'ouvrirait derrière elle. `onReload` relit
 * ce qui a changé entre-temps ; `onLeave`, quand l'écran n'a plus rien à
 * montrer, part avec la feuille.
 */
export function useTradeRefusal({
  onReload,
  onLeave,
}: { onReload?: () => void; onLeave?: () => void } = {}) {
  const [view, setView] = useState<TradeRefusalView | null>(null);
  const [visible, setVisible] = useState(false);
  const after = useRef<(() => void) | null>(null);

  const showView = useCallback((next: TradeRefusalView) => {
    after.current = null;
    setView(next);
    setVisible(true);
  }, []);
  const show = useCallback(
    (refusal: TradeRefusalInfo, mode: TradeMode = 'remote') =>
      showView(tradeRefusalView(refusal, mode, useSession.getState().profile !== null)),
    [showView],
  );

  const closeWith = (next: (() => void) | null) => {
    after.current = next;
    setVisible(false);
  };

  const leave = onLeave ?? null;
  const onPrimary = () => {
    if (!view) return;
    const { tradeId } = view;
    switch (view.next) {
      case 'see':
        if (!tradeId) return closeWith(leave);
        return closeWith(() => router.push({ pathname: '/trades/[tradeId]', params: { tradeId } }));
      case 'keep':
        return closeWith(() => {
          // L'écran qui n'a plus rien à montrer cède sa place : y revenir n'aurait pas de sens.
          if (leave) router.replace('/account/keep');
          else router.push('/account/keep');
        });
      case 'compose':
        return closeWith(() =>
          // Les règles d'abord, si elles attendent : l'entrée de l'app y mène.
          router.canGoBack() ? router.dismissTo(TAB_HREFS.compose) : router.replace('/'),
        );
      case 'update':
        return openStore();
      case 'reload':
        return closeWith(() => {
          onReload?.();
          leave?.();
        });
      case 'close':
        return closeWith(leave);
    }
  };

  const sheet = view ? (
    <AskSheet
      visible={visible}
      icon={view.icon}
      title={view.title}
      message={view.message}
      primary={view.primary}
      onPrimary={onPrimary}
      secondary={view.secondary}
      onClose={() => closeWith(leave)}
      onHidden={() => {
        const next = after.current;
        after.current = null;
        next?.();
      }}
    />
  ) : null;

  return { show, showView, sheet, open: visible };
}
