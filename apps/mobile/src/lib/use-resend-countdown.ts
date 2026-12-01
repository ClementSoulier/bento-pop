import { useEffect, useRef, useState, type RefObject } from 'react';
import type { TextInput } from 'react-native';
import { RESEND_DELAY_S } from '@/lib/account';

/**
 * Les secondes avant de pouvoir redemander un code, depuis `startedAt`. Le
 * délai est celui de la configuration (D7 du 28) : avant, GoTrue refuserait.
 * Sorti de `AccountParts` au lot 2 du 34, sans changer.
 */
export function useResendCountdown(startedAt: number | null): number {
  const [now, setNow] = useState(() => Date.now());
  const timer = useRef<ReturnType<typeof setInterval> | null>(null);
  useEffect(() => {
    if (startedAt === null) return;
    setNow(Date.now());
    timer.current = setInterval(() => setNow(Date.now()), 1000);
    return () => {
      if (timer.current) clearInterval(timer.current);
    };
  }, [startedAt]);
  if (startedAt === null) return 0;
  return Math.max(0, RESEND_DELAY_S - Math.floor((now - startedAt) / 1000));
}

/**
 * Le focus d'un champ redemandé une fois monté. `autoFocus` ne suffit pas sur
 * Android : monté au moment où le champ d'adresse rendait le focus, le champ du
 * code ne le prenait pas, relevé à l'émulateur Pixel 8 au lot 5 du 28. Repris de
 * `AccountParts` au lot 2 du 34.
 */
export function useFocusSoon(input: RefObject<TextInput | null>, when: boolean): void {
  useEffect(() => {
    if (!when) return;
    const t = setTimeout(() => input.current?.focus(), 150);
    return () => clearTimeout(t);
  }, [input, when]);
}
