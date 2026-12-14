import { useState } from 'react';
import { Pressable, View } from 'react-native';
import { router } from 'expo-router';
import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { popyKeyFor } from '@bento-pop/supabase-mobile/bento';
import { useGuestMarks } from '@/components/guest/use-guest-badges';
import { BentoSkeleton, PostHeader, PostPlate, popyTint } from '@/design';
import { FrameWidth } from '@/design/structure/column';
import { bentoRoute } from '@/lib/bento-address';
import { sharedSlots } from '@/lib/compose-slots';
import { loadBentosById, type FeedBento } from '@/lib/feed';
import { matchAccessibilityLabel, type SearchMatch } from '@/lib/search';
import { publicSupabase } from '@/supabase/client';

/** L'air entre les deux colonnes, l'ombre d'un plateau comprise. */
const GAP = 34;

/**
 * « Dans les bentos » sur un ordinateur (chantier 51, planche 6) : les boîtes
 * elles-mêmes, deux par rangée, là où un téléphone n'a la place que d'une ligne. Le
 * compte se lit tout de suite, la recherche l'a déjà rendu ; sa boîte suit.
 */
export function BentoGrid({ matches }: { matches: readonly SearchMatch[] }) {
  const [width, setWidth] = useState(0);
  const each = Math.floor((width - GAP) / 2);
  const ids = matches.map((match) => match.bentoId);
  const { data } = useQuery({
    queryKey: ['search-bentos', ids],
    queryFn: () => loadBentosById(publicSupabase, ids),
    enabled: ids.length > 0,
    staleTime: 5 * 60 * 1000,
    placeholderData: keepPreviousData,
  });
  return (
    <View
      onLayout={(event) => setWidth(event.nativeEvent.layout.width)}
      style={{ flexDirection: 'row', flexWrap: 'wrap', columnGap: GAP, rowGap: 26 }}
    >
      {each > 0
        ? matches.map((match) => (
            <Found
              key={match.bentoId}
              match={match}
              bento={data?.find((bento) => bento.bentoId === match.bentoId) ?? null}
              width={each}
            />
          ))
        : null}
    </View>
  );
}

function Found({
  match,
  bento,
  width,
}: {
  match: SearchMatch;
  bento: FeedBento | null;
  width: number;
}) {
  const popy = popyKeyFor(match.pseudo, match.avatar);
  const guest = useGuestMarks()({ pseudo: match.pseudo });
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={matchAccessibilityLabel(match, guest !== null)}
      onPress={() => router.push(bentoRoute(match.pseudo, match.slug, match.isPrimary))}
      style={{ width, gap: 10 }}
    >
      <PostHeader
        handle={`@${match.pseudo}`}
        guest={guest}
        name={match.displayName}
        mood={popy}
        color={popyTint(popy)}
      />
      {bento ? (
        <PostPlate slots={sharedSlots(bento.cases, bento.slots)} width={width} />
      ) : (
        <FrameWidth.Provider value={width + 32}>
          <BentoSkeleton count={6} />
        </FrameWidth.Provider>
      )}
    </Pressable>
  );
}
