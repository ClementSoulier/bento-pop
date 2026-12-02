import { useCallback, useEffect, useState } from 'react';
import { AppState } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useFocusEffect } from 'expo-router';
import { Banner } from '@/design';
import { useViewer } from '@/components/follows/use-follows';
import {
  PUSH_OFFER,
  PUSH_OFFER_SNOOZE_KEY,
  parsePushOfferSnooze,
  shouldOfferPushCard,
  type PushPermission,
} from '@/lib/push';
import { enablePushFromProfile, readPermission } from '@/lib/push-runtime';

/**
 * La carte « Sois prévenu tout de suite », en tête de l'onglet Notifs
 * (chantier 40, D14).
 *
 * Sans elle, un compte qui ne propose jamais d'item n'est jamais invité à
 * autoriser les notifications, et aucun push d'abonné, de j'aime ou de
 * commentaire ne lui arrive. Elle ne paraît que pour un compte qui a un
 * profil, quand le système peut encore demander. Rien ne s'ouvre tout seul :
 * la boîte du système ne part que sur « Activer ». Sa croix, ou un refus dans
 * la boîte, la range 30 jours sur ce téléphone, comme le bandeau de la
 * newsletter. Accordée, elle s'en va : il n'y a plus rien à demander.
 */
export function PushOffer() {
  const { hasProfile } = useViewer();
  // `null` tant que l'autorisation n'est pas lue, `undefined` pour la date de
  // la croix : rien ne paraît avant les deux.
  const [permission, setPermission] = useState<PushPermission | null>(null);
  const [dismissedAt, setDismissedAt] = useState<number | null | undefined>(undefined);
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    try {
      setPermission(await readPermission());
    } catch {
      // Sans réponse du système, pas de carte : « Activer » n'ouvrirait rien.
      setPermission(null);
    }
  }, []);

  // À chaque arrivée sur l'onglet, et au retour des réglages du téléphone, où
  // l'autorisation a pu changer.
  useFocusEffect(
    useCallback(() => {
      void load();
      const subscription = AppState.addEventListener('change', (next) => {
        if (next === 'active') void load();
      });
      return () => subscription.remove();
    }, [load]),
  );

  useEffect(() => {
    let live = true;
    AsyncStorage.getItem(PUSH_OFFER_SNOOZE_KEY)
      .then((raw) => live && setDismissedAt(parsePushOfferSnooze(raw)))
      .catch(() => live && setDismissedAt(null));
    return () => {
      live = false;
    };
  }, []);

  const snooze = useCallback(() => {
    const now = Date.now();
    setDismissedAt(now);
    AsyncStorage.setItem(PUSH_OFFER_SNOOZE_KEY, String(now)).catch((e: unknown) =>
      console.warn('[push] carte de Notifs, croix', e),
    );
  }, []);

  const activate = useCallback(async () => {
    setBusy(true);
    try {
      const granted = await enablePushFromProfile();
      if (!granted) snooze();
      await load();
    } finally {
      setBusy(false);
    }
  }, [load, snooze]);

  const visible =
    permission !== null &&
    dismissedAt !== undefined &&
    shouldOfferPushCard({ permission, hasProfile, dismissedAt, now: Date.now() });
  if (!visible) return null;

  return (
    <Banner
      tone="info"
      title={PUSH_OFFER.title}
      message={PUSH_OFFER.message}
      action={busy ? PUSH_OFFER.busy : PUSH_OFFER.action}
      onAction={busy ? undefined : () => void activate()}
      onClose={busy ? undefined : snooze}
    />
  );
}
