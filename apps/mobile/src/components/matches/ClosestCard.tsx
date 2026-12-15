import { Pressable, View } from 'react-native';
import { useQuery } from '@tanstack/react-query';
import { popyKeyFor } from '@bento-pop/supabase-mobile/bento';
import { useFollowButton, useFollowsEnabled } from '@/components/follows/use-follows';
import { useGuestMarks } from '@/components/guest/use-guest-badges';
import { ActionSheet, Avatar, Button, GuestStamp, Text, popyTint, useTheme } from '@/design';
import { STAMP_GAP } from '@/design/brand/guest-stamp-rules';
import {
  bentoMatchesQueryOptions,
  closestAccounts,
  inCommonLabel,
  matchAccessibilityLabel,
  visibleMatches,
  type BentoMatch,
} from '@/lib/matches';
import { useOpenAccount } from '@/lib/use-open-account';
import { useBento } from '@/state/bento';
import { useBlocked } from '@/state/blocked';
import { useViewerAccount } from '@/state/session';
import { publicSupabase } from '@/supabase/client';

/** Trois comptes, comme la planche : la liste entière est sur la page de son bento. */
const SHOWN = 3;

/**
 * « Mêmes goûts que toi », dans la seconde colonne de La table (chantier 51,
 * planche 1) : les trois comptes les plus proches de son bento publié, la requête
 * de sa page (chantier 20), et « Suivre » à portée. Rien sans bento publié, ni
 * quand personne ne lui ressemble encore.
 */
export function ClosestCard() {
  const { colors, radius, border } = useTheme();
  const mine = useBento((s) => s.own.find((bento) => bento.isPrimary) ?? null);
  const bentoId = mine?.publishedAt ? mine.id : '';
  const { data } = useQuery({
    ...bentoMatchesQueryOptions(publicSupabase, bentoId),
    enabled: bentoId !== '',
  });
  const blocked = useBlocked((s) => s.index);
  const viewer = useViewerAccount();
  const closest = data ? closestAccounts(visibleMatches(data, blocked, viewer), SHOWN) : [];
  if (closest.length === 0) return null;
  return (
    <View
      style={{
        gap: 6,
        padding: 18,
        paddingBottom: 12,
        borderRadius: radius.lg,
        borderWidth: border.control,
        borderColor: colors['border-subtle'],
        backgroundColor: colors['bg-surface'],
      }}
    >
      <Text variant="title-3" accessibilityRole="header">
        Mêmes goûts que toi
      </Text>
      {closest.map((match) => (
        <ClosestRow key={match.bentoId} match={match} />
      ))}
    </View>
  );
}

function ClosestRow({ match }: { match: BentoMatch }) {
  const account = useOpenAccount();
  const followsOn = useFollowsEnabled();
  const follow = useFollowButton(match.userId ?? '', match.pseudo);
  const guest = useGuestMarks()({ pseudo: match.pseudo });
  const popy = popyKeyFor(match.pseudo, match.avatar);
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={matchAccessibilityLabel(match)}
        onPress={() => account.open(match.pseudo, { slug: match.slug, isPrimary: match.isPrimary })}
        style={{
          flex: 1,
          minWidth: 0,
          flexDirection: 'row',
          alignItems: 'center',
          gap: 12,
          paddingVertical: 8,
        }}
      >
        <Avatar mood={popy} color={popyTint(popy)} size={40} />
        <View style={{ flex: 1, minWidth: 0 }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: STAMP_GAP }}>
            <Text variant="body-strong" numberOfLines={1} style={{ flexShrink: 1 }}>
              @{match.pseudo}
            </Text>
            {guest ? <GuestStamp variant="body-strong" /> : null}
          </View>
          <Text variant="footnote" color="text-secondary" numberOfLines={1}>
            {inCommonLabel(match)}
          </Text>
        </View>
      </Pressable>
      {followsOn && match.userId ? (
        <>
          <Button
            label={follow.model.label}
            accessibilityLabel={follow.model.accessibilityLabel}
            variant="secondary"
            size="sm"
            loading={follow.busy}
            onPress={follow.onPress}
          />
          <ActionSheet {...follow.sheet} />
        </>
      ) : null}
    </View>
  );
}
