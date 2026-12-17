import { useState } from 'react';
import { RefreshControl, View } from 'react-native';
import { Redirect, router } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import {
  Button,
  EmptyState,
  Icon,
  Jokers,
  Screen,
  Spinner,
  StreakBox,
  StreakCalendar,
  StreakNextList,
  StreakNumber,
  Text,
  TopBar,
  reachesWrapScale,
  useFontScale,
  useTheme,
} from '@/design';
import { useScreenWidth } from '@/design/structure/column';
import { ScrollView } from '@/design/structure/scroll';
import { tableSideInset } from '@/components/feed';
import { keepForStreak } from '@/components/streak/streak-moments';
import { useStreak, useStreakGifts, useStreakMonth } from '@/components/streak/use-streak';
import {
  STREAK_RULES,
  monthStart,
  playedToday,
  streakAhead,
  streakBox,
  streakCalendar,
  streakTitle,
  type Streak,
} from '@/lib/streak';
import { TAB_HREFS } from '@/lib/tab-routes';
import { usePulledRefresh } from '@/lib/use-pulled-refresh';

/**
 * « Ma série », chantier 59 (§4.4) : le nombre, les jokers, le record, la boîte, ce qui
 * arrive ensuite, les mois passés, et les règles en trois phrases.
 */
export default function MyStreakScreen() {
  const { colors, size } = useTheme();
  const insets = useSafeAreaInsets();
  const width = useScreenWidth('feed');
  const side = Math.max(tableSideInset(width), size['screen-margin']);
  const { reply, streak, isError, refetch } = useStreak();
  const pull = usePulledRefresh(refetch);

  // Éteinte, ou pas encore de pseudo : sa place est l'onglet Quiz.
  if (reply && !streak) return <Redirect href={TAB_HREFS.quiz} />;

  return (
    <Screen column="feed">
      <TopBar
        title="Ma série"
        onBack={() => (router.canGoBack() ? router.back() : router.replace(TAB_HREFS.quiz))}
      />
      <ScrollView
        contentContainerStyle={{ paddingTop: 4, paddingBottom: insets.bottom + 24 }}
        refreshControl={
          <RefreshControl
            refreshing={pull.refreshing}
            onRefresh={pull.onRefresh}
            tintColor={colors['text-primary']}
            colors={[colors['text-primary']]}
          />
        }
      >
        {streak ? (
          <MyStreak streak={streak} side={side} />
        ) : isError ? (
          <View style={{ paddingTop: 48 }}>
            <EmptyState
              mood="gene"
              message="On n’arrive pas à charger ta série. Vérifie ta connexion et réessaie."
              action="Réessayer"
              actionVariant="secondary"
              onAction={() => void refetch()}
            />
          </View>
        ) : (
          <View style={{ alignItems: 'center', paddingTop: 120 }}>
            <Spinner size={28} label="Ta série arrive" />
          </View>
        )}
      </ScrollView>
    </Screen>
  );
}

function MyStreak({ streak, side }: { streak: Streak; side: number }) {
  const { colors } = useTheme();
  const stacked = reachesWrapScale(useFontScale());
  const gifts = useStreakGifts();
  const [asked, setMonth] = useState<string | null>(null);
  const month = asked ?? monthStart(streak.today);
  const { data, isPlaceholderData } = useStreakMonth(month);
  const rows = streakAhead(streak, gifts);
  return (
    // Le décalage d'ombre de la boîte reste dans la marge de droite.
    <View style={{ paddingLeft: side, paddingRight: side + 2, gap: 18 }}>
      <View
        style={{
          flexDirection: stacked ? 'column' : 'row',
          alignItems: stacked ? 'flex-start' : 'flex-end',
          justifyContent: 'space-between',
          gap: 10,
        }}
      >
        <View accessible accessibilityRole="header" accessibilityLabel={streakTitle(streak.streak)}>
          <StreakNumber days={streak.streak} />
        </View>
        <View style={{ alignItems: stacked ? 'flex-start' : 'flex-end', gap: 8, paddingBottom: 6 }}>
          {streak.rewarded ? <Jokers count={streak.jokers} /> : null}
          {streak.best > 0 ? (
            <View
              accessible
              accessibilityLabel={`Record : ${streak.best}`}
              style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}
            >
              <Icon name="trophy" size={16} color="text-secondary" />
              <Text
                variant="label-s"
                color="text-secondary"
                // Le point de plus de `Jokers`, pour la même raison.
                style={{ fontVariant: ['tabular-nums'], paddingRight: 1, marginRight: -1 }}
              >
                {`Record\u00a0:\u00a0${streak.best}`}
              </Text>
            </View>
          ) : null}
        </View>
      </View>

      <StreakBox
        size="l"
        box={streakBox({
          streak: streak.streak,
          played: playedToday(streak),
          waiting: streak.waiting,
        })}
        capsules={gifts.capsules}
      />

      {streak.waiting ? (
        <View style={{ gap: 14 }}>
          <Text variant="body" color="text-secondary">
            {`Ta série t’attend à ${streak.streak} jours. Garde ton compte pour que la suite compte.`}
          </Text>
          <Button block label="Garder mon compte" onPress={keepForStreak} />
        </View>
      ) : (
        <StreakNextList rows={rows} />
      )}

      {data ? (
        <View style={{ opacity: isPlaceholderData ? 0.6 : 1 }}>
          <StreakCalendar month={streakCalendar(data, streak.today)} onMonth={setMonth} />
        </View>
      ) : null}

      <View style={{ gap: 12, paddingTop: 4 }}>
        <Text variant="title-3" accessibilityRole="header">
          Comment ça marche
        </Text>
        {STREAK_RULES.map((rule) => (
          <View
            key={rule.icon}
            accessible
            accessibilityLabel={`${rule.lead} ${rule.text}`}
            style={{ flexDirection: 'row', gap: 12 }}
          >
            <View style={{ paddingTop: 1 }}>
              <Icon name={rule.icon} size={20} />
            </View>
            <Text variant="body" style={{ flex: 1, color: colors['text-secondary'] }}>
              <Text variant="body-strong">{rule.lead}</Text>
              {` ${rule.text}`}
            </Text>
          </View>
        ))}
      </View>
    </View>
  );
}
