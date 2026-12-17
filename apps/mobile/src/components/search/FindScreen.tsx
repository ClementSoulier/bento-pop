import { useEffect, useMemo, useState, type ReactNode } from 'react';
import { useGuestMarks } from '@/components/guest/use-guest-badges';
import { View } from 'react-native';
import { router, useIsFocused } from 'expo-router';
import { useQuery } from '@tanstack/react-query';
import { CATEGORY_META, popyKeyFor } from '@bento-pop/supabase-mobile/bento';
import {
  AccountRow,
  Chip,
  EmptyState,
  Screen,
  SearchField,
  Skeleton,
  Text,
  TopBar,
  popyTint,
} from '@/design';
import { RouteTabBar } from '@/components/RouteTabBar';
import { BentoGrid } from '@/components/search/BentoGrid';
import { COLUMN_INSET, useNavShape } from '@/design/structure/column';
import { ScrollView, SectionList } from '@/design/structure/scroll';
import { bentoRoute } from '@/lib/bento-address';
import { selectionFeedback } from '@/lib/haptics';
import {
  byBox,
  isEmpty,
  isSearchable,
  loadSharedItems,
  matchAccessibilityLabel,
  searchBentos,
  sharedItemAccessibilityLabel,
  sharedItemQuery,
  splitResults,
  type SearchMatch,
  type SharedItem,
} from '@/lib/search';
import { TAB_HREFS } from '@/lib/tab-routes';
import { cleanTitle } from '@/lib/text';
import { useDebouncedValue } from '@/lib/use-debounced-value';
import { useBlocked } from '@/state/blocked';
import { useViewerAccount } from '@/state/session';
import type { CategoryKey } from '@/supabase/types';
import { useSearchRequest } from '@/state/search-request';
import { supabase } from '@/supabase/client';

/**
 * « Trouver », dans son onglet, ou en page quand les quiz ont pris sa place dans la
 * barre (chantier 58, D17) : la même recherche, avec un retour et la barre
 * d'onglets dessous. Cf. `use-open-find.ts`.
 *
 * Cherche par pseudo **et** par contenu de la boîte, en un seul appel, et ne
 * propose que des bentos publiés. Cf. `docs/UX-06-TROUVER.md`, et pour son dessin
 * `docs/UX-33-TABLE-PROFILS-ET-SOCIAL.md` (lot 3) : `t04` à `t06`, la pastille
 * « Recherche » décorative (D1), les suggestions en `Chip`, les résultats en
 * `AccountRow`, sa logique inchangée (D5).
 *
 * Ce que cet écran corrige : il ne cherchait que par préfixe de pseudo, et ne
 * filtrait pas les comptes sans bento publié. Au 13 septembre 2026, **46 des
 * 72 comptes**, soit 64 %, étaient proposés et menaient tous à « Bento
 * introuvable ». Le filtre vit maintenant dans la fonction SQL, pas ici :
 * un filtre côté écran se contourne en oubliant de l'appeler.
 *
 * Cache : 5 minutes par requête. Retaper une recherche déjà faite dans la
 * session ne redéclenche aucun aller-retour.
 */
export function FindScreen({ page = false }: { page?: boolean }) {
  const [query, setQuery] = useState('');
  // « Dans 9 autres bentos », sur la fiche d'une case (chantier 53), arrive avec
  // son titre. En page, seule celle qui est devant la prend : une autre, plus bas
  // dans la pile, l'aurait prise à la place de celle qui s'ouvre.
  const asked = useSearchRequest((s) => s.pending);
  const focused = useIsFocused();
  const listening = !page || focused;
  useEffect(() => {
    if (!listening) return;
    const taken = useSearchRequest.getState().take();
    if (taken !== null) setQuery(taken);
  }, [asked, listening]);
  // 300 ms, inchangé : c'est la durée qui laisse finir un mot sans donner
  // l'impression d'attendre.
  const debounced = useDebouncedValue(query.trim(), 300);
  const enabled = isSearchable(debounced);

  const blocked = useBlocked((s) => s.index);
  const {
    data: rows = [],
    isFetching: loading,
    isError,
    refetch,
  } = useQuery({
    // La clé porte la chaîne brute : c'est elle que le SQL reçoit, et la
    // mettre en minuscules ici ferait diverger le cache de la requête.
    queryKey: ['search', debounced],
    enabled,
    staleTime: 5 * 60 * 1000,
    queryFn: () => searchBentos(supabase, debounced),
  });

  // Le découpage et le filtre des bloqués sont testés dans `lib/search.ts`.
  // `blocked` change quand on bloque quelqu'un depuis sa page : la
  // dépendance le fait disparaître des résultats sans refaire la requête. Son
  // propre bento ne sort que sur son pseudo, jamais dans « Dans les bentos ».
  const viewer = useViewerAccount();
  const { accounts, viaItems } = useMemo(
    () => splitResults(rows, blocked, viewer),
    [rows, blocked, viewer],
  );

  /**
   * Les items présents dans au moins deux bentos publiés.
   *
   * Le bloc n'est pas décoratif : ce sont exactement les recherches qui
   * ramènent plus d'une personne. Avec quelques dizaines de bentos publiés, une
   * barre nue est inutilisable, personne ne devine quoi taper.
   *
   * Cache long : la liste bouge à la vitesse des publications, pas à celle
   * de l'utilisateur. Aucune erreur n'est remontée à l'écran, un bloc de
   * suggestions absent n'est pas une panne de la recherche.
   */
  const { data: suggestions = [] } = useQuery({
    queryKey: ['shared-items'],
    staleTime: 30 * 60 * 1000,
    gcTime: 60 * 60 * 1000,
    queryFn: () => loadSharedItems(supabase),
  });

  const onPickSuggestion = (item: SharedItem) => {
    selectionFeedback();
    // On remplit la barre au lieu de sauter aux résultats : voir le texte
    // apparaître enseigne le geste, et laisse la possibilité de le modifier.
    // `sharedItemQuery` et non `item.title` : la barre doit porter ce que la
    // puce affiche, et surtout pas sa forme tronquée, qui ne trouverait rien.
    setQuery(sharedItemQuery(item));
  };

  const sections = useMemo(
    () =>
      [
        { title: 'Comptes', data: accounts },
        { title: 'Dans les bentos', data: viaItems },
      ].filter((s) => s.data.length > 0),
    [accounts, viaItems],
  );
  const firstSection = sections[0]?.title;
  const nothing = isEmpty({ accounts, viaItems });
  // Chantier 51 (planche 6) : un ordinateur a la place de montrer les boîtes.
  const boxes = useNavShape() !== 'bar';
  const found = useMemo(() => byBox(rows, accounts, viaItems), [rows, accounts, viaItems]);

  return (
    <Screen>
      {page ? (
        <TopBar
          title="Trouver"
          onBack={() => (router.canGoBack() ? router.back() : router.replace(TAB_HREFS.table))}
        />
      ) : (
        <TopBar
          variant="large"
          title="Trouve un bento."
          actions={[{ kind: 'label', label: 'Recherche' }]}
        />
      )}
      {/* 18 sous le champ au repos, 12 avec des résultats, comme `t04` et `t05`. */}
      <View
        {...COLUMN_INSET}
        style={[
          { flex: 1, paddingHorizontal: 16, gap: enabled ? 12 : 18 },
          page ? { paddingTop: 8 } : null,
        ]}
      >
        {/* Le « @ » peint en dur a disparu : la barre prend aussi des titres,
            et l'annoncer comme un pseudo serait faux. Il reste dans les
            résultats, où il désigne bien un compte. */}
        <SearchField
          value={query}
          onChangeText={setQuery}
          placeholder="pseudo, film, série, artiste…"
          accessibilityLabel="Chercher un pseudo ou un titre"
          autoCapitalize="none"
          autoCorrect={false}
        />
        {/* Les branches sans liste défilent aussi : à la plus grande taille
            système, le bloc de suggestions dépasse la hauteur de l'écran et
            devenait inatteignable. La `SectionList` défile déjà. */}
        <View style={{ flex: 1 }}>
          {!enabled ? (
            <Scroll>
              <Suggestions items={suggestions} onPick={onPickSuggestion} />
            </Scroll>
          ) : isError ? (
            <Scroll>
              <EmptyState
                mood="gene"
                size={88}
                message="Recherche indisponible. Vérifie ta connexion."
                action="Réessayer"
                actionVariant="secondary"
                onAction={() => void refetch()}
              />
            </Scroll>
          ) : nothing && loading ? (
            // Le premier passage d'une recherche : le squelette d'une liste (D10).
            <Skeleton kind="list" rows={3} />
          ) : nothing ? (
            <Scroll>
              <NoResult query={debounced} items={suggestions} onPick={onPickSuggestion} />
            </Scroll>
          ) : boxes ? (
            <Scroll>
              {found.accounts.length > 0 ? (
                <Eyebrow header style={{ marginTop: 6, marginBottom: 12 }}>
                  Comptes
                </Eyebrow>
              ) : null}
              {found.accounts.map((match) => (
                <Row key={match.bentoId} match={match} />
              ))}
              {found.boxes.length > 0 ? (
                <>
                  <Eyebrow
                    header
                    style={{ marginTop: found.accounts.length > 0 ? 18 : 6, marginBottom: 12 }}
                  >
                    Dans les bentos
                  </Eyebrow>
                  <BentoGrid matches={found.boxes} />
                </>
              ) : null}
            </Scroll>
          ) : (
            <SectionList
              sections={sections}
              keyExtractor={(m) => m.bentoId}
              renderSectionHeader={({ section }) => (
                <Eyebrow
                  header
                  style={{ marginTop: section.title === firstSection ? 6 : 18, marginBottom: 12 }}
                >
                  {section.title}
                </Eyebrow>
              )}
              renderItem={({ item }) => <Row match={item} />}
              contentContainerStyle={{ paddingBottom: 24 }}
              keyboardShouldPersistTaps="handled"
              stickySectionHeadersEnabled={false}
              showsVerticalScrollIndicator={false}
            />
          )}
        </View>
      </View>
      {page ? <RouteTabBar fallback="table" /> : null}
    </Screen>
  );
}

/**
 * Bloc d'accueil : les items qu'on retrouve dans plusieurs bentos, en `Chip` de
 * suggestion avec leur nombre, comme `t04`.
 *
 * **Pas d'images.** Une douzaine de vignettes se téléchargeraient à chaque entrée
 * dans l'onglet, alors que les résultats ne s'affichent qu'après un geste
 * délibéré. « Trouver » est le seul écran de l'app dont l'ouverture ne
 * télécharge rien.
 *
 * Le bloc est additif : à moins de deux suggestions il ne se rend pas, et
 * l'on retombe sur l'indication de départ.
 */
function Suggestions({
  items,
  onPick,
  hint = 'On retrouve souvent',
}: {
  items: readonly SharedItem[];
  onPick: (item: SharedItem) => void;
  hint?: string;
}) {
  if (items.length < 2) return <Eyebrow>Tape pour chercher</Eyebrow>;
  return (
    <View style={{ gap: 10 }}>
      <Eyebrow>{hint}</Eyebrow>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
        {items.map((item) => (
          <Chip
            key={item.id}
            variant="suggestion"
            label={cleanTitle(item.title, CHIP_TITLE_MAX)}
            count={item.picks}
            accessibilityLabel={sharedItemAccessibilityLabel(item)}
            onPress={() => onPick(item)}
          />
        ))}
      </View>
    </View>
  );
}

/**
 * Longueur maximale d'un titre dans une puce.
 *
 * Sans elle, « Le Seigneur des anneaux : La Communauté de l'anneau », 51
 * caractères, occupe une rangée entière et se fait rogner à l'endroit exact
 * où il devenait informatif. Mesuré à l'écran sur iPhone 17 Pro : au-delà de
 * 28 caractères la puce cesse d'être une puce. La troncature de `cleanTitle`
 * coupe à la frontière de mot, donc « Le Seigneur des anneaux :… ».
 */
const CHIP_TITLE_MAX = 28;

/**
 * Zéro résultat, au gabarit du guide (D10) : ce qui a été cherché, quoi essayer,
 * et les suggestions, qui redeviennent utiles précisément là.
 */
function NoResult({
  query,
  items,
  onPick,
}: {
  query: string;
  items: readonly SharedItem[];
  onPick: (item: SharedItem) => void;
}) {
  return (
    <View style={{ gap: 12 }}>
      <EmptyState
        mood="surpris"
        size={88}
        title={`Rien pour « ${query} ».`}
        message="Essaie un titre de film, une série, un artiste, ou le pseudo de quelqu'un."
      />
      <Suggestions items={items} onPick={onPick} hint="Ou pioche ici" />
    </View>
  );
}

function Scroll({ children }: { children: ReactNode }) {
  return (
    <ScrollView
      contentContainerStyle={{ paddingBottom: 24 }}
      keyboardShouldPersistTaps="handled"
      showsVerticalScrollIndicator={false}
    >
      {children}
    </ScrollView>
  );
}

/** Le sur-titre d'un bloc, `eyebrow` du design ; un titre pour les lecteurs d'écran quand il ouvre une section. */
function Eyebrow({
  children,
  header,
  style,
}: {
  children: string;
  header?: boolean;
  style?: { marginTop?: number; marginBottom?: number };
}) {
  return (
    <Text
      variant="eyebrow"
      color="text-secondary"
      accessibilityRole={header ? 'header' : undefined}
      style={style}
    >
      {children}
    </Text>
  );
}

/**
 * Ligne de résultat, une `AccountRow` du design : l'avatar du compte (D18), son
 * pseudo, son nom, l'item en commun et sa catégorie, et « Voir ».
 *
 * Toute la ligne ouvre le bento trouvé, comme avant, et se lit d'une traite
 * (`matchAccessibilityLabel`) ; « Voir », qui fait la même chose, est caché aux
 * lecteurs d'écran pour ne pas la dire deux fois.
 */
function Row({ match }: { match: SearchMatch }) {
  const popy = popyKeyFor(match.pseudo, match.avatar);
  const guest = useGuestMarks()({ pseudo: match.pseudo });
  // L'adresse du bento trouvé, et non celle du compte : deux bentos d'une même
  // personne sont deux résultats, à deux adresses.
  const open = () => router.push(bentoRoute(match.pseudo, match.slug, match.isPrimary));
  // Une case d'édition n'a pas de puce : son titre seul, comme avant.
  const category =
    match.item && match.item.category in CATEGORY_META
      ? (match.item.category as CategoryKey)
      : null;
  return (
    <AccountRow
      handle={`@${match.pseudo}`}
      guest={guest}
      name={match.displayName}
      detail={match.item ? cleanTitle(match.item.title) : null}
      detailCategory={category}
      mood={popy}
      color={popyTint(popy)}
      onPress={open}
      accessibilityLabel={matchAccessibilityLabel(match, guest !== null)}
      actions={[{ label: 'Voir', onPress: open, hidden: true }]}
    />
  );
}
