import type { RefObject } from 'react';
import type { View } from 'react-native';

/** Le lecteur d'écran d'un navigateur suit le clavier : on le pose, sans contour ni défilement. */
export function readFrom(target: RefObject<View | null>): void {
  const node = target.current as unknown as HTMLElement | null;
  if (!node) return;
  node.tabIndex = -1;
  node.style.outline = 'none';
  node.focus({ preventScroll: true });
}
