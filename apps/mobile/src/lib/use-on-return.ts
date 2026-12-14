import { useCallback, useEffect, useRef } from 'react';
import { AppState } from 'react-native';
import { useFocusEffect } from 'expo-router';

/**
 * Rejoue `onReturn` à chaque retour sur l'écran, et quand l'app revient au
 * premier plan, l'écran affiché. Les onglets restent montés : sans cela, ce
 * qu'ils ont lu à leur ouverture ne bouge plus jusqu'à la relance de l'app.
 * Jamais à la première arrivée, où l'écran vient de tout lire.
 */
export function useOnReturn(onReturn: () => void, enabled = true): void {
  const latest = useRef(onReturn);
  useEffect(() => {
    latest.current = onReturn;
  });
  const arrived = useRef(false);
  useFocusEffect(
    useCallback(() => {
      if (!enabled) return;
      if (arrived.current) latest.current();
      arrived.current = true;
      const subscription = AppState.addEventListener('change', (state) => {
        if (state === 'active') latest.current();
      });
      return () => subscription.remove();
    }, [enabled]),
  );
}
