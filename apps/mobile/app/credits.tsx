import { Linking, View } from 'react-native';
import Constants from 'expo-constants';
import { router } from 'expo-router';
import { List, ListRow, Screen, Text } from '@/design';
import { LargeTitlePage } from '@/components/LargeTitlePage';

const PRIVACY_URL = 'https://bento-pop.com/confidentialite';
const TERMS_URL = 'https://bento-pop.com/mentions-legales';
const SITE_URL = 'https://bento-pop.com';

/** Les sources des données du catalogue, et ce que chacune demande d'écrire. */
const SOURCES: readonly { title: string; text: string; url: string }[] = [
  {
    title: 'Wikimedia',
    text: 'Les illustrations du catalogue proviennent majoritairement de Wikipedia / Wikimedia Commons (CC-BY-SA pour la plupart). Le crédit photo précis est affiché en mini sous chaque visuel.',
    url: 'https://commons.wikimedia.org/',
  },
  {
    title: 'TMDb',
    text: 'Les affiches de films et de séries proviennent de The Movie Database (TMDb). Ce produit utilise l’API TMDb mais n’est ni approuvé ni certifié par TMDb.',
    url: 'https://www.themoviedb.org/',
  },
  {
    title: 'MusicBrainz (legacy)',
    text: 'Certains artistes / chansons historiques proviennent de MusicBrainz (CC-BY-NC-SA 4.0). Plus utilisé en lecture active depuis le passage au catalogue maison.',
    url: 'https://musicbrainz.org/',
  },
  {
    title: 'OpenStreetMap (legacy)',
    text: 'Certains lieux historiques proviennent d’OpenStreetMap. © OpenStreetMap contributors. Plus utilisé en lecture active.',
    url: 'https://www.openstreetmap.org/copyright',
  },
  {
    title: 'Wikidata (legacy)',
    text: 'Certains créateurs sont identifiés via Wikidata (licence CC0). Plus utilisé en lecture active.',
    url: 'https://www.wikidata.org/',
  },
];

const openUrl = (url: string) => {
  Linking.openURL(url).catch(() => {
    // Rien à faire : l'adresse se lit dans le crédit.
  });
};

/**
 * Crédits et mentions légales, ouverts depuis les réglages (« À propos »).
 *
 * Couvre :
 *   - attribution Wikimedia/Wikipedia pour les illustrations du catalogue
 *     maison (CC-BY-SA notamment)
 *   - attribution TMDb, source active des affiches de films et de séries :
 *     Wikimedia Commons n'en héberge aucune de réutilisable
 *   - attribution des autres sources d'avant (MusicBrainz, OSM, Wikidata)
 *     pour les items historiques créés avant la bascule au catalogue maison
 *     (v1.1+) et toujours référencés dans des bentos
 *   - liens Confidentialité et Conditions d'utilisation (Apple guideline
 *     5.1.1(i) : une politique de confidentialité pour toute app qui collecte
 *     une donnée)
 *   - version et build de l'app
 *   - lien vers le site officiel
 *
 * Refaits au design au chantier 34 (`g10`) : le grand titre qui se replie (D9)
 * et la version en sous-titre, des `List` à en-tête, des lignes qui sortent de
 * l'app, chaque source en gras et son explication. Sous le pli (D7), Wikidata,
 * les polices et la phrase de pied ; OpenStreetMap garde son texte, que la
 * maquette coupe pour finir son cadre, la licence de ses données demandant sa
 * mention. Bungee ne figure plus parmi les polices : il part avec son dernier
 * emploi (D11).
 */
export default function CreditsPage() {
  const version = Constants.expoConfig?.version ?? '?';
  const build: string | undefined = (Constants as unknown as { nativeBuildVersion?: string })
    .nativeBuildVersion;

  return (
    <Screen>
      <LargeTitlePage
        title="Crédits"
        subtitle={`Mon Bento Pop · v${version}${build ? ` (${build})` : ''}`}
        onBack={() => (router.canGoBack() ? router.back() : router.replace('/(tabs)/profile'))}
        contentContainerStyle={{ paddingBottom: 40 }}
      >
        <View style={{ gap: 24, paddingTop: 8, paddingHorizontal: 16 }}>
          <List header="Légal">
            <ListRow
              title="Politique de confidentialité"
              trailing="external"
              onPress={() => openUrl(PRIVACY_URL)}
            />
            <ListRow
              title="Conditions d’utilisation"
              trailing="external"
              onPress={() => openUrl(TERMS_URL)}
            />
            <ListRow
              title="Site officiel · bento-pop.com"
              trailing="external"
              onPress={() => openUrl(SITE_URL)}
            />
          </List>

          <List header="Sources de données">
            {SOURCES.map((source) => (
              <ListRow
                key={source.title}
                title={source.title}
                strong
                subtitle={source.text}
                trailing="external"
                onPress={() => openUrl(source.url)}
              />
            ))}
          </List>

          <List header="Polices">
            <ListRow
              title="Fredoka"
              trailing="external"
              onPress={() => openUrl('https://fonts.google.com/specimen/Fredoka')}
            />
            <ListRow
              title="Gasoek One"
              trailing="external"
              onPress={() => openUrl('https://fonts.google.com/specimen/Gasoek+One')}
            />
          </List>

          <Text variant="footnote" color="text-secondary" style={{ textAlign: 'center' }}>
            Mon Bento Pop est une app companion de Bento Pop. Production : Liventure SAS.
          </Text>
        </View>
      </LargeTitlePage>
    </Screen>
  );
}
