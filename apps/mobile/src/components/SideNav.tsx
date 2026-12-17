import { router, useRootNavigationState, useSegments } from 'expo-router';
import { useState } from 'react';
import { Pressable, View } from 'react-native';
import { popyKeyFor } from '@bento-pop/supabase-mobile/bento';
import {
  useNotificationBadge,
  useNotificationsEnabled,
} from '@/components/notifications/use-notifications';
import { useWaitingCapsules } from '@/components/collection/use-capsules';
import { useCollectionEnabled } from '@/components/collection/use-collection';
import { useQuizEnabled } from '@/components/quiz/use-quiz';
import { useStreakDot } from '@/components/streak/use-streak';
import {
  Avatar,
  Badge,
  Icon,
  Logo,
  Popy,
  PopShadow,
  Text,
  popyTint,
  useTheme,
  visibleTabs,
  type IconName,
  type TabKey,
} from '@/design';
import { QUIZ_DOT_LABEL, TABS } from '@/design/structure/tab-items';
import { NAV_ICONS_WIDTH, NAV_NAMES_WIDTH } from '@/design/structure/wide-rules';
import { capsuleDotLabel } from '@/lib/capsules';
import { notificationsLabel } from '@/lib/notifications';
import { TAB_HREFS, TAB_ROUTES, originTab, tabOfPage, tabOfRoute } from '@/lib/tab-routes';
import { useOfflineInset } from '@/lib/use-offline-inset';
import { useDraft } from '@/state/draft';
import { useSession } from '@/state/session';

/**
 * La navigation d'ordinateur (chantier 51, D12, planches 1 et 8) : les onglets
 * de la barre du bas, dans une colonne à gauche. « Compose » y est le gros bouton
 * jaune sous les autres, « Réglages » tout en bas. Sous 1 100 points, elle se
 * réduit à ses icônes.
 *
 * Elle reste là sur les écrans poussés, et garde alors l'onglet d'où l'on vient.
 */
export function SideNav({ names }: { names: boolean }) {
  const { colors, border } = useTheme();
  const offlineInset = useOfflineInset();
  const segments = useSegments() as readonly string[];
  const root = useRootNavigationState();
  const notifsOn = useNotificationsEnabled();
  const collectionOn = useCollectionEnabled();
  const quizOn = useQuizEnabled();
  const notifications = useNotificationBadge();
  const capsules = useWaitingCapsules();
  const quizWaits = useStreakDot();
  const profile = useSession((s) => s.profile);
  const popy = profile?.pseudo ? popyKeyFor(profile.pseudo, profile.avatar) : 'content';
  const onTabs = segments[0] === '(tabs)';
  const onSettings = segments[0] === 'settings';
  // Le dernier onglet vu : l'état de la navigation ne le dit pas toujours quand
  // l'app s'est ouverte sur lui.
  const here = onTabs ? tabOfRoute(segments[1]) : tabOfPage(segments[0]);
  const [last, setLast] = useState(here);
  if (here && here !== last) setLast(here);
  const active = here ?? (onSettings ? undefined : (originTab(root) ?? last));

  const open = (tab: TabKey) => {
    // Sans les règles acceptées, composer commence par l'accueil, comme à
    // l'ouverture de l'app (`app/index.tsx`).
    const accepted = profile ? profile.terms_accepted_at : useDraft.getState().termsAcceptedAt;
    if (tab === 'compose' && !accepted) router.navigate('/');
    else if (onTabs) router.navigate(TAB_HREFS[tab]);
    else router.dismissTo(TAB_HREFS[tab]);
  };

  // Trouver et Quiz côte à côte : la place ne manque pas (chantier 58, D18).
  const tabs = visibleTabs(notifsOn, collectionOn, quizOn, true);
  return (
    <View
      role="navigation"
      aria-label="Navigation principale"
      style={
        {
          width: names ? NAV_NAMES_WIDTH : NAV_ICONS_WIDTH,
          paddingTop: 20 + offlineInset,
          paddingBottom: 20,
          paddingHorizontal: 16,
          gap: 6,
          alignItems: names ? 'stretch' : 'center',
          backgroundColor: colors['bg-surface'],
          borderRightWidth: border.hairline,
          borderRightColor: colors['border-subtle'],
          overflowY: 'auto',
        } as object
      }
    >
      <View style={{ paddingLeft: names ? 10 : 0, paddingBottom: 14 }}>
        {names ? <Logo height={30} /> : <Popy mood="content" size={44} />}
      </View>
      {TABS.filter((tab) => tab.key !== 'compose' && tabs.includes(tab.key)).map((tab) => (
        <NavLink
          key={tab.key}
          names={names}
          label={tab.label}
          spoken={
            tab.key === 'notifs'
              ? notificationsLabel(notifications)
              : tab.key === 'collection' && capsules > 0
                ? `Collection, ${capsuleDotLabel(capsules)}`
                : tab.key === 'quiz' && quizWaits
                  ? `Quiz, ${QUIZ_DOT_LABEL}`
                  : tab.label
          }
          icon={tab.icon}
          on={tab.key === active}
          count={tab.key === 'notifs' ? notifications : 0}
          dot={(tab.key === 'collection' && capsules > 0) || (tab.key === 'quiz' && quizWaits)}
          avatar={
            tab.key === 'profil' ? (
              <Avatar mood={popy} color={popyTint(popy)} size={26} />
            ) : undefined
          }
          href={`/${TAB_ROUTES[tab.key]}`}
          onPress={() => open(tab.key)}
        />
      ))}
      <View style={{ paddingTop: 10 }}>
        <ComposeButton names={names} on={active === 'compose'} onPress={() => open('compose')} />
      </View>
      <View style={{ flex: 1 }} />
      <NavLink
        names={names}
        label="Réglages"
        spoken="Réglages"
        icon="gear-six"
        on={onSettings}
        href="/settings"
        onPress={() => router.navigate('/settings')}
      />
    </View>
  );
}

/**
 * De vrais liens : le clic du milieu et « Ouvrir dans un nouvel onglet » marchent. Un
 * clic simple garde la pile d'écrans, au lieu de recharger la page.
 */
function asLink(href: string, onPress: () => void): object {
  return {
    href,
    onPress: (event: Pick<MouseEvent, 'metaKey' | 'ctrlKey' | 'shiftKey' | 'preventDefault'>) => {
      if (event.metaKey || event.ctrlKey || event.shiftKey) return;
      event.preventDefault();
      onPress();
    },
  };
}

/** Une ligne : l'icône, pleine quand on y est, son nom, et ce qui attend. */
function NavLink({
  names,
  label,
  spoken,
  icon,
  avatar,
  on,
  count = 0,
  dot = false,
  href,
  onPress,
}: {
  names: boolean;
  label: string;
  spoken: string;
  icon?: IconName;
  avatar?: React.ReactNode;
  on: boolean;
  count?: number;
  dot?: boolean;
  href: string;
  onPress: () => void;
}) {
  const { colors } = useTheme();
  const [hovered, setHovered] = useState(false);
  const tint = on ? 'text-primary' : 'text-secondary';
  return (
    <Pressable
      accessibilityRole="link"
      accessibilityLabel={spoken}
      aria-current={on ? 'page' : undefined}
      {...asLink(href, onPress)}
      onHoverIn={() => setHovered(true)}
      onHoverOut={() => setHovered(false)}
      style={{
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: names ? 'flex-start' : 'center',
        gap: 12,
        width: names ? undefined : 52,
        height: names ? 48 : 52,
        paddingHorizontal: names ? 14 : 0,
        borderRadius: 14,
        backgroundColor: on || hovered ? colors['bg-sunken'] : 'transparent',
      }}
    >
      <View style={{ width: 26, height: 26, alignItems: 'center', justifyContent: 'center' }}>
        {avatar ??
          (icon ? <Icon name={icon} size={24} weight={on ? 'fill' : 'bold'} color={tint} /> : null)}
        {!names && count > 0 ? (
          <Badge count={count} style={{ position: 'absolute', top: -7, left: 15 }} />
        ) : null}
        {dot ? <Badge dot style={{ position: 'absolute', top: -3, left: 18 }} /> : null}
      </View>
      {names ? (
        <Text
          variant="label-l"
          weight={on ? 600 : 500}
          color={tint}
          numberOfLines={1}
          style={{ flex: 1 }}
        >
          {label}
        </Text>
      ) : null}
      {names && count > 0 ? <Badge count={count} /> : null}
    </Pressable>
  );
}

/** « Compose », le gros bouton jaune ; sans les noms, un carré de 52 et son plus. */
function ComposeButton({
  names,
  on,
  onPress,
}: {
  names: boolean;
  on: boolean;
  onPress: () => void;
}) {
  const { colors, border } = useTheme();
  const radius = names ? 25 : 16;
  return (
    <Pressable
      accessibilityRole="link"
      accessibilityLabel="Compose"
      aria-current={on ? 'page' : undefined}
      {...asLink(`/${TAB_ROUTES.compose}`, onPress)}
    >
      <PopShadow radius={radius}>
        <View
          style={{
            flexDirection: 'row',
            alignItems: 'center',
            justifyContent: 'center',
            gap: 8,
            width: names ? undefined : 52,
            height: names ? 50 : 52,
            borderRadius: radius,
            borderWidth: border.ink,
            borderColor: colors.ink,
            backgroundColor: on ? colors['accent-pressed'] : colors.accent,
          }}
        >
          <Icon name="plus" size={names ? 20 : 24} color="on-accent" />
          {names ? (
            <Text variant="label-l" color="on-accent">
              Compose
            </Text>
          ) : null}
        </View>
      </PopShadow>
    </Pressable>
  );
}
