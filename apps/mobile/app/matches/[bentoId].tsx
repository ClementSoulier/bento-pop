import { View } from 'react-native';
import { useGuestMarks } from '@/components/guest/use-guest-badges';
import { router, useLocalSearchParams } from 'expo-router';
import { useQuery } from '@tanstack/react-query';
import { CATEGORY_BY_ID, popyKeyFor } from '@bento-pop/supabase-mobile/bento';
import { AccountRow, EmptyState, Screen, Skeleton, TopBar, popyTint } from '@/design';
import { ScrollView } from '@/design/structure/scroll';
import {
  bentoMatchesQueryOptions,
  matchAccessibilityLabel,
  matchReasonLabel,
  visibleMatches,
  type BentoMatch,
} from '@/lib/matches';
import { useOpenAccount } from '@/lib/use-open-account';
import { useBlocked } from '@/state/blocked';
import { useViewerAccount } from '@/state/session';
import { publicSupabase } from '@/supabase/client';

/**
 * « Ils ont les mêmes goûts », chantier 20 (D11) : les personnes dont un bento
 * ressemble le plus à un bento publié, chacune avec ce qu'ils ont en commun.
 *
 * Même requête que le nombre de la page du bento, `bentoMatchesQueryOptions`,
 * donc déjà en cache quand on arrive par lui. Cinquante lignes au plus : un
 * `ScrollView` suffit.
 *
 * `pseudo` et `own` viennent de la page : ils disent à qui l'on compare, « que
 * toi » sur son propre bento (D12).
 *
 * Depuis le chantier 33 (`r10`), au dessin du design : la `TopBar` au grand
 * titre, une `AccountRow` par compte, l'item en commun et sa catégorie, le
 * chevron ; les états du guide (D10), leurs textes d'aujourd'hui.
 */
export default function MatchesScreen() {
  const {
    bentoId = '',
    pseudo = '',
    own,
  } = useLocalSearchParams<{
    bentoId: string;
    pseudo?: string;
    own?: string;
  }>();
  const isOwn = own === '1';

  const { data, isError, isPending, refetch } = useQuery({
    ...bentoMatchesQueryOptions(publicSupabase, bentoId),
    enabled: bentoId !== '',
  });
  const blocked = useBlocked((s) => s.index);
  // Les mêmes que le nombre de la page : sans les bloqués, ni qui regarde.
  const viewer = useViewerAccount();
  const matches = data ? visibleMatches(data, blocked, viewer) : [];

  return (
    <Screen>
      <TopBar
        variant="large"
        title="Ils ont les mêmes goûts"
        subtitle={isOwn ? 'que toi' : pseudo ? `que @${pseudo}` : 'que ce bento'}
        onBack={() =>
          router.canGoBack()
            ? router.back()
            : router.replace(pseudo ? (`/u/${pseudo}` as const) : '/(tabs)/table')
        }
      />
      {isPending && bentoId !== '' ? (
        <View accessible accessibilityLabel="Chargement des bentos qui lui ressemblent">
          <Skeleton kind="list" rows={3} />
        </View>
      ) : isError ? (
        <Centered>
          <EmptyState
            mood="gene"
            message="On n'arrive pas à charger les bentos qui lui ressemblent. Vérifie ta connexion et réessaie."
            action="Réessayer"
            actionAccessibilityLabel="Réessayer le chargement"
            actionVariant="secondary"
            onAction={() => void refetch()}
          />
        </Centered>
      ) : matches.length === 0 ? (
        <Centered>
          <EmptyState
            mood="surpris"
            message="Personne n'a encore ces goûts-là. Reviens quand d'autres bentos seront en ligne."
          />
        </Centered>
      ) : (
        <ScrollView
          contentContainerStyle={{ paddingHorizontal: 16, paddingTop: 8, paddingBottom: 32 }}
        >
          {matches.map((match) => (
            <MatchRow key={match.bentoId} match={match} />
          ))}
        </ScrollView>
      )}
    </Screen>
  );
}

function Centered({ children }: { children: React.ReactNode }) {
  return <View style={{ flex: 1, justifyContent: 'center', paddingBottom: 48 }}>{children}</View>;
}

/**
 * Une ligne : l'avatar et le pseudo, l'édition ou le nom affiché, puis ce qu'ils
 * ont en commun, la catégorie du plus rare en puce. Lue d'une traite, tous les
 * items compris (`matchAccessibilityLabel`). Le tap ouvre ce bento, sur la page
 * de son compte déjà ouverte plus bas s'il y en a une (D4 du retour de recette
 * de la 2.0.0).
 */
function MatchRow({ match }: { match: BentoMatch }) {
  const account = useOpenAccount();
  const popy = popyKeyFor(match.pseudo, match.avatar);
  const guest = useGuestMarks()({ pseudo: match.pseudo });
  const first = match.items[0];
  // Une case d'édition n'a pas de puce, comme dans Trouver.
  const category = first?.categoryId != null ? (CATEGORY_BY_ID[first.categoryId] ?? null) : null;
  return (
    <AccountRow
      handle={`@${match.pseudo}`}
      guest={guest}
      name={match.editionTitle ? `« ${match.editionTitle} »` : match.displayName}
      detail={matchReasonLabel(match)}
      detailCategory={category}
      mood={popy}
      color={popyTint(popy)}
      onPress={() => account.open(match.pseudo, { slug: match.slug, isPrimary: match.isPrimary })}
      accessibilityLabel={matchAccessibilityLabel(match)}
      accessibilityHint="Ouvre son bento"
    />
  );
}
