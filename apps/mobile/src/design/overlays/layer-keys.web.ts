import { useEffect, useRef } from 'react';

/** Les feuilles ouvertes, la dernière au-dessus : Échap n'en ferme qu'une. */
const open: symbol[] = [];

export function useEscape(onClose: () => void, active: boolean, covered: () => boolean): void {
  const latest = useRef({ onClose, covered });
  latest.current = { onClose, covered };
  useEffect(() => {
    if (!active) return;
    const me = Symbol('feuille');
    open.push(me);
    // Au relâchement, comme les `Modal` de react-native-web.
    const onKey = (event: KeyboardEvent) => {
      if (event.key !== 'Escape' || open[open.length - 1] !== me) return;
      if (latest.current.covered()) return;
      latest.current.onClose();
    };
    document.addEventListener('keyup', onKey);
    return () => {
      open.splice(open.indexOf(me), 1);
      document.removeEventListener('keyup', onKey);
    };
  }, [active]);
}

export const DIALOG_START: object = { tabIndex: -1 };

export function dialogProps(live: boolean): object {
  return live
    ? { role: 'dialog' }
    : { role: 'dialog', 'aria-modal': true, dataSet: { holds: 'true' } };
}
