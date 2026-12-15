import { useCallback, useEffect, useState } from 'react';
import { Pressable, View } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { router } from 'expo-router';
import { Icon, IconButton, PopShadow, Text, ThemeProvider, useFontScale, useTheme } from '@/design';
import { LIGHT_GROUND } from '@/design/structure/column';
import { reachesWrapScale } from '@/design/type';
import { selectionFeedback } from '@/lib/haptics';
import {
  POLL_BANNER,
  pollBannerAccessibilityLabel,
  pollDismissKey,
  shouldShowPollBanner,
} from '@/lib/poll';
import { useIsOffline } from '@/lib/use-is-offline';
import { useSession } from '@/state/session';
import { useLivePoll } from './use-poll';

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
 * sur ce téléphone (D5). Jaune pâle dans les deux thèmes (chantier 55, D3).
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
  const { poll, now } = useLivePoll();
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

  const [pressed, setPressed] = useState(false);

  if (!shouldShowPollBanner({ poll: poll.data, dismissed, offline, now }) || !poll.data) {
    return null;
  }
  const data = poll.data;
  const lines = reachesWrapScale(fontScale) ? 2 : 1;

  return (
    <View style={{ paddingHorizontal: sideInset, paddingTop: 10, paddingBottom: 2 }}>
      <PopShadow level="pop-sm" radius={RADIUS}>
        <ThemeProvider scheme="light">
          <View
            {...LIGHT_GROUND}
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
        </ThemeProvider>
      </PopShadow>
    </View>
  );
}
