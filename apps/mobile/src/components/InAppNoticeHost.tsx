import { useEffect } from 'react';
import { useSegments } from 'expo-router';
import { InAppNotice } from '@/design';
import { MODAL_ROUTES } from '@/lib/in-app-notice';
import { pushTargetFromData } from '@/lib/push';
import { dismissDeliveredNotification } from '@/lib/push-runtime';
import { useInAppNotice } from '@/state/in-app-notice';
import { usePageLevel } from '@/state/page-level';
import { usePushTarget } from '@/state/push-target';

/**
 * L'hôte de la notification reçue app ouverte (chantier 34, D6), monté une fois
 * à la racine, au-dessus des onglets et des écrans poussés : l'`InAppNotice` du
 * design, en haut, 4 s, une à la fois, une nouvelle remplaçant celle qui est à
 * l'écran (`n01`, `n02`).
 *
 * La toucher mène où mène le tap de la notification : sa cible attend dans
 * `usePushTarget`, que `PushResponder` et le composer suivent (chantier 17) ;
 * elle quitte alors le centre de notifications. La glisser vers le haut la
 * ferme.
 *
 * Il dit aussi au gestionnaire des notifications quand une route présentée en
 * modale est devant, ou sur iPhone une page ouverte depuis elle : elles passent
 * au-dessus de lui, et la notification reste alors au système (D21).
 */
export function InAppNoticeHost() {
  const notice = useInAppNotice((s) => s.notice);
  const clear = useInAppNotice((s) => s.clear);
  const segments = useSegments();
  const routeCovered = MODAL_ROUTES.has(segments[0] ?? '');
  const rootCovered = usePageLevel((s) => s.level) > 0 || routeCovered;
  useEffect(() => {
    useInAppNotice.getState().setCovered({ routeCovered, rootCovered });
  }, [routeCovered, rootCovered]);

  if (!notice) return null;
  return (
    <InAppNotice
      key={notice.id}
      title={notice.title}
      message={notice.message}
      onPress={() => {
        const target = pushTargetFromData(notice.data);
        if (target) usePushTarget.getState().set(target);
        dismissDeliveredNotification(notice.id);
      }}
      onDismiss={() => clear(notice.id)}
    />
  );
}
