import { useCallback, useEffect, useRef, useState } from 'react';
import { AppState, Pressable, View } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { router, useFocusEffect } from 'expo-router';
import { useQuery } from '@tanstack/react-query';
import { Icon, IconButton, PopShadow, Text, useFontScale, useTheme } from '@/design';
import { reachesWrapScale } from '@/design/type';
import { selectionFeedback } from '@/lib/haptics';
import { LANDING_URL } from '@/lib/landing-url';
import {
  POLL_BANNER,
  pollBannerAccessibilityLabel,
  pollDismissKey,
  pollQueryOptions,
  shouldShowPollBanner,
} from '@/lib/poll';
import { useIsOffline } from '@/lib/use-is-offline';
import { useSession } from '@/state/session';
import { supabase } from '@/supabase/client';

/** Le jeton de la session, rafraîchi par `supabase-js` s'il a expiré ; `null` sans session. */
export async function pollToken(): Promise<string | null> {
  const { data } = await supabase.auth.getSession();
  return data.session?.access_token ?? null;
}

/** Le sondage de la semaine du compte, partagé par le bandeau et la feuille. */
export function usePoll() {
  const viewerId = useSession((s) => s.user?.id ?? null);
  return useQuery(pollQueryOptions(fetch, LANDING_URL, viewerId, pollToken));
}

const RADIUS = 16;
const MEDALLION = 36;

/**
 * Le bandeau du sondage de la semaine, sous les onglets de La table, aux deux
 * onglets, hors de la liste : il ne défile pas avec le fil (chantier 38, §5.1,
 * D4).
 *
 * Une carte `yolk-100` au contour d'encre et à l'ombre franche courte : le
 * médaillon du Thermomètre, « Le sondage de la semaine » puis la question sur
 * une ligne (deux dès 130 %), ou « Tu as voté · Modifier » une fois voté (D6) ;
 * la croix à droite, 44 de cible, qui le range pour ce sondage et ce compte,
 * sur ce téléphone (D5).
 *
 * Il ne paraît que pour un sondage en cours avant sa date de fin (D12), en
 * ligne, la croix relue : toute panne de la landing le tait. Le sondage se
 * relit au retour sur La table et au retour de l'app au premier plan ; à sa
 * date de fin, le bandeau s'en va de lui-même.
 */
export function PollBanner({ sideInset }: { sideInset: number }) {
  const { colors, palette } = useTheme();
  const fontScale = useFontScale();
  const userId = useSession((s) => s.user?.id ?? null);
  const offline = useIsOffline();
  const poll = usePoll();
  const { refetch } = poll;
  const pollId = poll.data?.id ?? null;

  // `undefined` tant que la croix n'est pas relue : rien ne paraît avant.
  const [dismissed, setDismissed] = useState<boolean | undefined>(undefined);
  useEffect(() => {
    setDismissed(undefined);
    if (!pollId) return;
    if (!userId) {
      setDismissed(false);
      return;
    }
    let live = true;
    AsyncStorage.getItem(pollDismissKey(userId, pollId))
      .then((raw) => live && setDismissed(raw !== null))
      .catch(() => live && setDismissed(false));
    return () => {
      live = false;
    };
  }, [userId, pollId]);

  const dismiss = useCallback(() => {
    if (!pollId) return;
    selectionFeedback();
    setDismissed(true);
    if (!userId) return;
    AsyncStorage.setItem(pollDismissKey(userId, pollId), String(Date.now())).catch((e: unknown) =>
      console.warn('[sondage] croix', e),
    );
  }, [userId, pollId]);

  // Relu au retour sur La table (après la feuille, un article, « Garder mon
  // compte ») et au retour au premier plan ; pas à la première montée, que la
  // requête fait déjà.
  const mounted = useRef(false);
  useFocusEffect(
    useCallback(() => {
      if (mounted.current) void refetch();
      mounted.current = true;
    }, [refetch]),
  );
  useEffect(() => {
    const sub = AppState.addEventListener('change', (state) => {
      if (state === 'active') void refetch();
    });
    return () => sub.remove();
  }, [refetch]);

  // À la date de fin, le bandeau s'en va (D12) : un rendu de plus à l'échéance.
  const [now, setNow] = useState(() => Date.now());
  const endsAt = poll.data?.endsAt ?? null;
  useEffect(() => {
    setNow(Date.now());
    if (!endsAt) return;
    const wait = Date.parse(endsAt) - Date.now();
    if (wait <= 0 || wait > 2 ** 31 - 1) return;
    const timer = setTimeout(() => setNow(Date.now()), wait + 50);
    return () => clearTimeout(timer);
  }, [endsAt, poll.dataUpdatedAt]);

  const [pressed, setPressed] = useState(false);

  if (!shouldShowPollBanner({ poll: poll.data, dismissed, offline, now }) || !poll.data) {
    return null;
  }
  const data = poll.data;
  const lines = reachesWrapScale(fontScale) ? 2 : 1;

  return (
    <View style={{ paddingHorizontal: sideInset, paddingTop: 10, paddingBottom: 2 }}>
      <PopShadow level="pop-sm" radius={RADIUS}>
        <View
          style={{
            flexDirection: 'row',
            alignItems: 'center',
            borderRadius: RADIUS,
            borderWidth: 2,
            borderColor: colors.ink,
            backgroundColor: pressed ? palette['yolk-200'] : palette['yolk-100'],
            overflow: 'hidden',
          }}
        >
          <Pressable
            onPress={() => router.push('/poll')}
            onPressIn={() => setPressed(true)}
            onPressOut={() => setPressed(false)}
            accessibilityRole="button"
            accessibilityLabel={pollBannerAccessibilityLabel(data)}
            accessibilityHint="Ouvre le sondage."
            style={{
              flex: 1,
              minWidth: 0,
              flexDirection: 'row',
              alignItems: 'center',
              gap: 10,
              paddingVertical: 10,
              paddingLeft: 10,
            }}
          >
            <View
              style={{
                width: MEDALLION,
                height: MEDALLION,
                borderRadius: MEDALLION / 2,
                borderWidth: 2,
                borderColor: colors.ink,
                alignItems: 'center',
                justifyContent: 'center',
                backgroundColor: palette['yolk-300'],
              }}
            >
              <Icon name="thermometer-simple" size={20} weight="fill" tint={colors.ink} />
            </View>
            <View style={{ flex: 1, minWidth: 0 }}>
              <Text variant="eyebrow" color="ink" numberOfLines={lines}>
                {POLL_BANNER.eyebrow}
              </Text>
              <Text variant="subhead-strong" color="ink" numberOfLines={lines}>
                {data.myVote ? POLL_BANNER.voted : data.question}
              </Text>
            </View>
          </Pressable>
          <IconButton icon="x" label={POLL_BANNER.close} size="sm" onPress={dismiss} />
        </View>
      </PopShadow>
    </View>
  );
}
