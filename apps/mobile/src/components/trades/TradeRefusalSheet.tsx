import { useCallback, useRef, useState } from 'react';
import { router } from 'expo-router';
import { AskSheet } from '@/design';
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

  const show = useCallback((refusal: TradeRefusalInfo, mode: TradeMode = 'remote') => {
    after.current = null;
    setView(tradeRefusalView(refusal, mode));
    setVisible(true);
  }, []);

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
        return closeWith(() => router.push('/account/keep'));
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

  return { show, sheet, open: visible };
}
