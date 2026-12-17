import { useCallback, useEffect, useMemo, useState } from 'react';
import { useWindowDimensions } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { router } from 'expo-router';
import { Coachmark, reachesWrapScale, useTheme, type TopBarAction } from '@/design';
import { useScreenWidth } from '@/design/structure/column';
import { useCollectionEnabled } from '@/components/collection/use-collection';
import { useFindIsPage, useOpenFind } from '@/components/search/use-open-find';
import { notificationsLabel } from '@/lib/notifications';
import { tableCoachmark, type TableCoachmark } from '@/lib/table-coachmark';
import { useAsk } from '@/state/ask';
import { useNotificationBadge, useNotificationsEnabled } from './use-notifications';

/**
 * Les boutons de l'en-tête de La table, et leur bulle.
 *
 * - **La cloche**, chantier 43 (A1 du design de la 2.5, §8.2 de
 *   `docs/UX-43-ALBUM-VIGNETTES.md`). La collection allumée, Notifs quitte la
 *   barre d'onglets pour l'en-tête de La table : la cloche, son compteur, et
 *   « Quoi de neuf ? » qu'elle pousse (D15). Notifs coupé, la cloche disparaît.
 * - **La loupe**, chantier 58 (D17). Les quiz allumés, Trouver leur laisse sa
 *   place dans la barre et s'ouvre d'ici, à gauche de la cloche. Sur un
 *   ordinateur, il reste dans la colonne : pas de loupe (D18).
 *
 * La collection et les quiz éteints, rien de tout cela.
 *
 * Chaque bulle paraît à la première ouverture de La table, une fois : elle part
 * avec « Compris » ou au premier toucher sur son bouton, et ne revient jamais. Ce
 * téléphone le retient, pour tous ses comptes. Jamais deux ensemble : celle de la
 * cloche passe d'abord (`lib/table-coachmark.ts`).
 */

/** Ce téléphone a vu la bulle. */
export const BELL_COACHMARK_KEY = 'bento:bulle-cloche';
export const LOUPE_COACHMARK_KEY = 'bento:bulle-loupe';

const COACHMARKS: Record<TableCoachmark, { title: string; message: string; action: string }> = {
  bell: {
    title: 'Tes notifications sont ici',
    message: 'La cloche les garde. Leur place dans la barre est maintenant celle de ta collection.',
    action: 'Compris',
  },
  loupe: {
    title: 'Trouver est ici',
    message:
      'La loupe garde ta recherche de bentos. Sa place dans la barre est maintenant celle des quiz.',
    action: 'Compris',
  },
};

/** Retenu en mémoire une fois lu : La table remontée ne la refait pas paraître. */
const seenOnDevice = new Map<string, boolean>();

/** La bulle de la cloche a paru depuis le lancement : la loupe attend le suivant. */
let bellShownThisRun = false;

/** Une bulle déjà vue sur ce téléphone ? `null` tant que ce n'est pas lu. */
function useSeenOnce(key: string, on: boolean): [seen: boolean | null, dismiss: () => void] {
  const [seen, setSeen] = useState<boolean | null>(seenOnDevice.get(key) ?? null);

  useEffect(() => {
    if (!on || seen !== null) return;
    let live = true;
    // Un stockage illisible : la bulle ne paraît pas, plutôt qu'à chaque lancement.
    AsyncStorage.getItem(key)
      .then((value) => value === '1')
      .catch(() => true)
      .then((value) => {
        seenOnDevice.set(key, value);
        if (live) setSeen(value);
      });
    return () => {
      live = false;
    };
  }, [key, on, seen]);

  const dismiss = useCallback(() => {
    seenOnDevice.set(key, true);
    setSeen(true);
    void AsyncStorage.setItem(key, '1').catch(() => {});
  }, [key]);

  return [seen, dismiss];
}

export function useTableBell(): {
  /** Les actions de la barre de La table, ou rien. */
  actions: TopBarAction[] | undefined;
  /** La bulle à montrer, s'il y en a une. */
  coachmark: TableCoachmark | null;
  dismiss: () => void;
} {
  const collectionOn = useCollectionEnabled();
  const notifsOn = useNotificationsEnabled();
  const bellOn = collectionOn && notifsOn;
  const loupeOn = useFindIsPage();
  const openFind = useOpenFind();
  const count = useNotificationBadge();
  const [bellSeen, dismissBell] = useSeenOnce(BELL_COACHMARK_KEY, bellOn);
  const [loupeSeen, dismissLoupe] = useSeenOnce(LOUPE_COACHMARK_KEY, loupeOn);

  // Une feuille de demande ouverte (« Ton joker a servi hier », chantier 59) : elle attend.
  const asking = useAsk((s) => s.shown);
  const coachmark = asking
    ? null
    : tableCoachmark(
        { on: bellOn, seen: bellSeen },
        { on: loupeOn, seen: loupeSeen },
        bellShownThisRun,
      );
  useEffect(() => {
    if (coachmark === 'bell') bellShownThisRun = true;
  }, [coachmark]);

  const actions = useMemo<TopBarAction[] | undefined>(() => {
    const shown: TopBarAction[] = [];
    if (loupeOn) {
      shown.push({
        icon: 'magnifying-glass',
        label: 'Trouver',
        onPress: () => {
          dismissLoupe();
          openFind();
        },
      });
    }
    if (bellOn) {
      shown.push({
        icon: 'bell',
        label: notificationsLabel(count),
        badge: count > 0 ? count : undefined,
        onPress: () => {
          dismissBell();
          router.push('/whats-new');
        },
      });
    }
    return shown.length > 0 ? shown : undefined;
  }, [loupeOn, bellOn, count, dismissBell, dismissLoupe, openFind]);

  return { actions, coachmark, dismiss: coachmark === 'loupe' ? dismissLoupe : dismissBell };
}

/**
 * La bulle sous son bouton (t01-25) : 270 de large, à 10 du bord droit, la flèche
 * sous le centre du bouton. Les boutons font 44, le dernier à 8 du bord : la
 * cloche est à 30, la loupe aussi quand elle est seule, à 74 à sa gauche. Dès
 * 130 %, toute la largeur moins 10 de chaque côté. À poser dans un conteneur qui
 * commence avec la barre de La table, après tout le reste.
 */
export function TableBubble({
  which,
  beside,
  onDismiss,
}: {
  which: TableCoachmark;
  /** Combien de boutons sont à droite du sien. */
  beside: number;
  onDismiss: () => void;
}) {
  const { size } = useTheme();
  const { fontScale } = useWindowDimensions();
  const screen = useScreenWidth();
  const width = reachesWrapScale(fontScale) ? screen - 20 : Math.min(270, screen - 20);
  const fromRight = 8 + 22 + 44 * beside;
  const { title, message, action } = COACHMARKS[which];
  return (
    <Coachmark
      title={title}
      message={message}
      action={action}
      onDismiss={onDismiss}
      width={width}
      arrowX={width - (fromRight - 10)}
      style={{ position: 'absolute', top: size.topbar / 2 + 24, right: 10 }}
    />
  );
}
