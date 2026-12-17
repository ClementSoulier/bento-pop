import type { RefObject } from 'react';
import { AccessibilityInfo, type View } from 'react-native';

/**
 * Pose le lecteur d'écran sur `target` : une question qui en remplace une autre, un
 * bilan qui monte. Sans quoi VoiceOver et TalkBack restent sur un bouton qui n'est
 * plus là. Sans effet quand aucun lecteur ne tourne.
 *
 * Dans un navigateur, `read-from.web.ts`, qui pose aussi le clavier.
 */
export function readFrom(target: RefObject<View | null>): void {
  const view = target.current;
  if (view) AccessibilityInfo.sendAccessibilityEvent(view, 'focus');
}
