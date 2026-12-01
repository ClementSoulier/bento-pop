import { useCallback, useEffect, useState } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Banner, Dialog } from '@/design';
import { withAbortTimeout } from '@/lib/abort-timeout';
import { keptEmail } from '@/lib/account';
import { successFeedback } from '@/lib/haptics';
import { LANDING_URL } from '@/lib/landing-url';
import {
  NEWSLETTER_OFFER,
  NEWSLETTER_STALE_MS,
  NEWSLETTER_TIMEOUT_MS,
  NewsletterError,
  fetchNewsletterStatus,
  isSnoozed,
  newsletterConfirmMessage,
  newsletterQueryKey,
  newsletterSnoozeKey,
  newsletterSubscribedMessage,
  parseSnooze,
  shouldOfferNewsletter,
  subscribeToNewsletter,
  type NewsletterStatus,
} from '@/lib/newsletter';
import { useIsOffline } from '@/lib/use-is-offline';
import { useSession } from '@/state/session';
import { useToast } from '@/state/toast';
import { supabase } from '@/supabase/client';

/** Le jeton de la session, rafraîchi par `supabase-js` s'il a expiré. */
async function accessToken(): Promise<string> {
  const { data } = await supabase.auth.getSession();
  const token = data.session?.access_token;
  if (!token) throw new NewsletterError(0);
  return token;
}

/**
 * Le bandeau de la newsletter, en bas de l'onglet Notifs, au-dessus des
 * onglets (docs/NEWSLETTER.md, D11).
 *
 * Pour un compte gardé seulement : son adresse, vérifiée par le code reçu,
 * s'inscrit d'un bouton puis d'une confirmation, sans mail de confirmation.
 * Il ne paraît que si la landing dit l'adresse pas encore inscrite ; sa croix
 * le range 30 jours, sur ce téléphone et pour ce compte. Une fois l'adresse
 * inscrite, un toast le dit et le bandeau s'en va pour de bon.
 *
 * Toute panne le tait : une landing injoignable, d'avant cette route, ou qui
 * refuse le jeton, et l'onglet reste tel qu'il était.
 */
export function NewsletterOffer() {
  const userId = useSession((s) => s.user?.id ?? null);
  const email = useSession((s) => keptEmail(s.user));
  const offline = useIsOffline();
  const queryClient = useQueryClient();
  const showToast = useToast((s) => s.show);

  // `undefined` tant que la date de la croix n'est pas relue : rien ne paraît
  // ni ne part avant.
  const [dismissedAt, setDismissedAt] = useState<number | null | undefined>(undefined);
  const [asking, setAsking] = useState(false);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    setDismissedAt(undefined);
    if (!userId || !email) return;
    let live = true;
    AsyncStorage.getItem(newsletterSnoozeKey(userId))
      .then((raw) => live && setDismissedAt(parseSnooze(raw)))
      .catch(() => live && setDismissedAt(null));
    return () => {
      live = false;
    };
  }, [userId, email]);

  const snoozed = dismissedAt === undefined || isSnoozed(dismissedAt, Date.now());
  const status = useQuery({
    queryKey: newsletterQueryKey(userId),
    queryFn: ({ signal }): Promise<NewsletterStatus> =>
      withAbortTimeout(
        async (attempt) => fetchNewsletterStatus(fetch, LANDING_URL, await accessToken(), attempt),
        NEWSLETTER_TIMEOUT_MS,
        signal,
      ),
    enabled: userId !== null && email !== null && !snoozed,
    staleTime: NEWSLETTER_STALE_MS,
    retry: false,
  });

  const dismiss = useCallback(() => {
    if (!userId) return;
    const now = Date.now();
    setDismissedAt(now);
    AsyncStorage.setItem(newsletterSnoozeKey(userId), String(now)).catch((e: unknown) =>
      console.warn('[newsletter] croix', e),
    );
  }, [userId]);

  const subscribe = useCallback(async () => {
    if (!email || busy) return;
    setBusy(true);
    try {
      await withAbortTimeout(
        async (attempt) => subscribeToNewsletter(fetch, LANDING_URL, await accessToken(), attempt),
        NEWSLETTER_TIMEOUT_MS,
      );
      queryClient.setQueryData<NewsletterStatus>(newsletterQueryKey(userId), 'subscribed');
      successFeedback();
      showToast(newsletterSubscribedMessage(email), { variant: 'success' });
    } catch (e) {
      console.warn('[newsletter] abonnement', e);
      showToast(NEWSLETTER_OFFER.failed, { variant: 'danger' });
    } finally {
      setBusy(false);
    }
  }, [email, busy, queryClient, userId, showToast]);

  const visible = shouldOfferNewsletter({
    email,
    status: status.data,
    snoozed,
    offline,
  });

  return (
    <>
      {visible ? (
        <Banner
          tone="info"
          title={NEWSLETTER_OFFER.title}
          message={NEWSLETTER_OFFER.message}
          action={busy ? NEWSLETTER_OFFER.busy : NEWSLETTER_OFFER.action}
          onAction={busy ? undefined : () => setAsking(true)}
          onClose={busy ? undefined : dismiss}
        />
      ) : null}
      {/* Hors du bandeau : la boîte finit de sortir même s'il s'en va. */}
      <Dialog
        visible={asking}
        mood="content"
        title={NEWSLETTER_OFFER.confirmTitle}
        message={email ? newsletterConfirmMessage(email) : undefined}
        actions={[
          {
            label: NEWSLETTER_OFFER.confirm,
            onPress: () => {
              setAsking(false);
              void subscribe();
            },
          },
          { label: NEWSLETTER_OFFER.cancel, variant: 'secondary', onPress: () => setAsking(false) },
        ]}
        onCancel={() => setAsking(false)}
      />
    </>
  );
}
