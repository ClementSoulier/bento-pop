import { useCallback, useEffect, useMemo, useState } from 'react';
import { useWindowDimensions } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { router } from 'expo-router';
import { Coachmark, reachesWrapScale, useTheme, type TopBarAction } from '@/design';
import { useScreenWidth } from '@/design/structure/column';
import { useCollectionEnabled } from '@/components/collection/use-collection';
import { notificationsLabel } from '@/lib/notifications';
import { useNotificationBadge, useNotificationsEnabled } from './use-notifications';

/**
 * La cloche de La table et sa bulle, chantier 43 (A1 du design de la 2.5,
 * §8.2 de `docs/UX-43-ALBUM-VIGNETTES.md`). La collection allumée, Notifs
 * quitte la barre d'onglets pour l'en-tête de La table : la cloche, son
 * compteur, et « Quoi de neuf ? » qu'elle pousse (D15). Notifs coupé, la
 * cloche disparaît ; la collection éteinte, rien de tout cela.
 *
 * La bulle paraît à la première ouverture de La table, une fois : elle part
 * avec « Compris » ou au premier toucher sur la cloche, et ne revient jamais.
 * Ce téléphone le retient, pour tous ses comptes.
 */

/** Ce téléphone a vu la bulle. */
export const BELL_COACHMARK_KEY = 'bento:bulle-cloche';

export const BELL_COACHMARK = {
  title: 'Tes notifications sont ici',
  message: 'La cloche les garde. Leur place dans la barre est maintenant celle de ta collection.',
  action: 'Compris',
} as const;

/** Retenu en mémoire une fois lu : La table remontée ne la refait pas paraître. */
let seenOnDevice: boolean | null = null;

export function useTableBell(): {
  /** L'action de la barre de La table, ou rien. */
  actions: TopBarAction[] | undefined;
  /** La bulle est à montrer. */
  coachmark: boolean;
  dismiss: () => void;
} {
  const collectionOn = useCollectionEnabled();
  const notifsOn = useNotificationsEnabled();
  const on = collectionOn && notifsOn;
  const count = useNotificationBadge();
  const [seen, setSeen] = useState<boolean | null>(seenOnDevice);

  useEffect(() => {
    if (!on || seen !== null) return;
    let live = true;
    // Un stockage illisible : la bulle ne paraît pas, plutôt qu'à chaque lancement.
    AsyncStorage.getItem(BELL_COACHMARK_KEY)
      .then((value) => value === '1')
      .catch(() => true)
      .then((value) => {
        seenOnDevice = value;
        if (live) setSeen(value);
      });
    return () => {
      live = false;
    };
  }, [on, seen]);

  const dismiss = useCallback(() => {
    seenOnDevice = true;
    setSeen(true);
    void AsyncStorage.setItem(BELL_COACHMARK_KEY, '1').catch(() => {});
  }, []);

  const actions = useMemo<TopBarAction[] | undefined>(
    () =>
      on
        ? [
            {
              icon: 'bell',
              label: notificationsLabel(count),
              badge: count > 0 ? count : undefined,
              onPress: () => {
                dismiss();
                router.push('/whats-new');
              },
            },
          ]
        : undefined,
    [on, count, dismiss],
  );

  return { actions, coachmark: on && seen === false, dismiss };
}

/**
 * La bulle sous la cloche (t01-25) : 270 de large, à 10 du bord droit, la
 * flèche sous le centre de la cloche, dont le bouton de 44 est à 8 du bord.
 * Dès 130 %, toute la largeur moins 10 de chaque côté. À poser dans un
 * conteneur qui commence avec la barre de La table, après tout le reste.
 */
export function BellCoachmark({ onDismiss }: { onDismiss: () => void }) {
  const { size } = useTheme();
  const { fontScale } = useWindowDimensions();
  const screen = useScreenWidth();
  const width = reachesWrapScale(fontScale) ? screen - 20 : Math.min(270, screen - 20);
  // Le centre de la cloche, depuis le bord droit : 8 de marge, la moitié de 44.
  const bellFromRight = 8 + 22;
  return (
    <Coachmark
      title={BELL_COACHMARK.title}
      message={BELL_COACHMARK.message}
      action={BELL_COACHMARK.action}
      onDismiss={onDismiss}
      width={width}
      arrowX={width - (bellFromRight - 10)}
      style={{ position: 'absolute', top: size.topbar / 2 + 24, right: 10 }}
    />
  );
}
