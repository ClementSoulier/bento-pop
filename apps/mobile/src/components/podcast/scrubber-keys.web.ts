import { SKIP_BACK_SECONDS, SKIP_FORWARD_SECONDS } from '@/lib/player-rules';

/** Une flèche avance de 5 secondes ; « page suivante », autant que le bouton. */
const STEP = 5;

export function scrubberKeys(
  position: number,
  duration: number,
  onSeek: (position: number) => void,
): object {
  const moves: Record<string, number> = {
    ArrowRight: position + STEP,
    ArrowUp: position + STEP,
    ArrowLeft: position - STEP,
    ArrowDown: position - STEP,
    PageUp: position + SKIP_FORWARD_SECONDS,
    PageDown: position - SKIP_BACK_SECONDS,
    Home: 0,
    End: duration,
  };
  return {
    tabIndex: 0,
    'aria-valuemin': 0,
    'aria-valuemax': Math.round(duration),
    'aria-valuenow': Math.round(position),
    onKeyDown: (event: { key: string; preventDefault: () => void }) => {
      const next = moves[event.key];
      if (next === undefined || duration <= 0) return;
      event.preventDefault();
      onSeek(Math.min(Math.max(next, 0), duration));
    },
  };
}
