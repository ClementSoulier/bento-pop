import { useState } from 'react';
import { Image, View } from 'react-native';
import { CataloguePage, Specimen } from '@/components/dev/CataloguePage';
import {
  AccountRow,
  Achievements,
  ActionBar,
  Comment,
  CommentComposer,
  Post,
  ProfileHeader,
  Thumb,
  WhyEntry,
  WhyField,
  popyImage,
  profileStat,
  type BentoSlot,
  type BentoTileItem,
} from '@/design';
import { EpisodePost } from '@/components/feed';
import type { FeedEpisode } from '@/lib/episodes';
import { actionBarModel, type BentoSocial } from '@/lib/social';

/** Une image du bundle, le temps du catalogue : la Popy « content » en guise de photo. */
const IMAGE = Image.resolveAssetSource(popyImage('content')).uri;

const TMDB = 'Affiche : The Movie Database (TMDb)';

/** Le bento de Léa, celui des aperçus du dossier (`Post`, `t03`). */
const LEA: BentoTileItem[] = [
  { title: 'Inception', subtitle: '2010', credit: TMDB, imageUrl: IMAGE },
  { title: 'Breaking Bad', subtitle: '2008', credit: TMDB, imageUrl: IMAGE },
  {
    title: 'Lady Gaga',
    subtitle: 'chanteuse américaine',
    credit: 'Photo : Agustina Arán',
    imageUrl: IMAGE,
  },
  { title: 'Billie Jean', subtitle: 'Thriller, Michael Jackson', imageUrl: IMAGE },
  { title: 'Squeezie', subtitle: 'vidéaste web français', imageUrl: IMAGE },
  { title: 'Paris', subtitle: 'France', imageUrl: IMAGE },
];

/** Le bento de Théo, sans images ou presque (`t01`, `r01`). */
const THEO: BentoTileItem[] = [
  { title: 'Ponyo' },
  { title: 'The Office' },
  {
    title: 'Hans Zimmer',
    subtitle: 'compositeur de films',
    credit: 'Photo : ColliderVideo',
    imageUrl: IMAGE,
  },
  {
    title: 'How To Train Your Dragon',
    subtitle: 'John Powell',
    credit: 'Photo : DreamWorks',
    imageUrl: IMAGE,
  },
  {
    title: 'Squeezie',
    subtitle: 'vidéaste web français',
    credit: 'Photo : Zack Nani',
    imageUrl: IMAGE,
  },
  { title: 'Le Pont Neuf' },
];

const MAIN: readonly Pick<BentoSlot, 'key' | 'category' | 'label' | 'stamp'>[] = [
  { key: 'film', category: 'film', label: 'Film', stamp: 'FILM' },
  { key: 'series', category: 'series', label: 'Série', stamp: 'SÉRIE' },
  { key: 'artist', category: 'artist', label: 'Artiste', stamp: 'ARTISTE' },
  { key: 'track', category: 'track', label: 'Chanson', stamp: 'SON' },
  { key: 'creator', category: 'creator', label: 'Créateur de contenu', stamp: 'CRÉA' },
  { key: 'place', category: 'place', label: 'Lieu', stamp: 'LIEU' },
];

const slots = (items: readonly BentoTileItem[]): BentoSlot[] =>
  MAIN.map((slot, index) => ({ ...slot, item: items[index] ?? null }));

const social = (over: Partial<BentoSocial> = {}): BentoSocial => ({
  likes: 4,
  liked: false,
  comments: 2,
  acceptsLikes: true,
  acceptsComments: true,
  ...over,
});

const bar = (over: Partial<BentoSocial> = {}, isOwn = false) =>
  actionBarModel(social(over), { isOwn });

const noop = () => {};

/** Les trois étiquettes de La table (D21) : invité, une édition, coup de cœur. */
const STICKERS = [
  { label: 'Invité', tone: 'ink' },
  { label: 'Le duel du samedi', tone: 'yolk' },
  { label: 'Coup de cœur', tone: 'rice' },
] as const;

/** Une horloge figée, pour une date relative qui ne bouge pas d'une capture à l'autre. */
const NOW = Date.parse('2026-11-29T12:00:00Z');

/** L'épisode de `t02` : saison 2, épisode 4, la vignette en Popy le temps du catalogue. */
const EPISODE: FeedEpisode = {
  key: 'episode:podcast:catalogue',
  id: 'catalogue',
  kind: 'podcast',
  slug: 'catalogue',
  title: 'Les films qui nous ont fait pleurer, et ceux qui nous ont fait rire',
  publishedAt: '2026-11-28T13:00:00.000Z',
  publishedAtMs: Date.parse('2026-11-28T13:00:00.000Z'),
  season: 2,
  episodeNumber: 4,
  durationSeconds: 3 * 3600 + 12 * 60,
  thumbnailUrl: IMAGE,
  platform: 'spotify',
  openUrl: 'https://open.spotify.com/',
};

/**
 * `bentopop://dev/catalogue/social` : les composants sociaux du chantier 33, aux
 * contenus des aperçus du dossier (`components/<Nom>/preview.html`), pour les y
 * comparer un à un (`?only=`), puis les états que les écrans demandent.
 */
export default function SocialCatalogue() {
  // Le deuxième rang de l'aperçu : aimé, 1, et « Commenter ». Il se touche.
  const [liked, setLiked] = useState(true);
  const [comment, setComment] = useState('');
  const [why, setWhy] = useState('');
  const heart = bar({ liked, likes: liked ? 1 : 0 }).heart;
  return (
    <CataloguePage title="Social">
      <Specimen name="Post">
        <Post
          handle="@lea.cine"
          name="Léa"
          time="il y a 4 semaines"
          mood="content"
          color="yolk"
          slots={slots(LEA)}
          accessibilityLabel="Bento de @lea.cine, publié il y a 4 semaines."
          onPress={noop}
          heart={bar({ comments: 3 }).heart}
          bubble={bar({ comments: 3 }).bubble}
          onLike={noop}
          onComment={noop}
        />
      </Specimen>
      <Specimen name="Post, le sien">
        <Post
          handle="@theo.pixel"
          time="il y a 1 min"
          mood="gene"
          color="shiso"
          slots={slots(THEO)}
          accessibilityLabel="Ton bento, publié il y a 1 min."
          heart={bar({}, true).heart}
          bubble={bar({}, true).bubble}
          onComment={noop}
        />
      </Specimen>
      <Specimen name="Post, étiquettes">
        <View style={{ gap: 22 }}>
          {STICKERS.map((sticker) => (
            <Post
              key={sticker.label}
              handle="@lea.cine"
              name="Léa"
              time="il y a 4 semaines"
              mood="content"
              color="yolk"
              slots={slots(LEA)}
              sticker={sticker}
              accessibilityLabel={`Bento de @lea.cine, ${sticker.label}.`}
              onPress={noop}
              heart={bar().heart}
              bubble={bar().bubble}
              onLike={noop}
              onComment={noop}
            />
          ))}
        </View>
      </Specimen>
      <Specimen name="Épisode">
        <View style={{ gap: 22 }}>
          <EpisodePost episode={EPISODE} now={NOW} />
          <EpisodePost
            episode={{ ...EPISODE, kind: 'show', platform: 'youtube', thumbnailUrl: null }}
            now={NOW}
          />
        </View>
      </Specimen>
      <Specimen name="ActionBar">
        <View style={{ gap: 6 }}>
          <ActionBar heart={bar().heart} bubble={bar().bubble} onLike={noop} onComment={noop} />
          <ActionBar
            heart={heart}
            bubble={bar({ comments: 0 }).bubble}
            onLike={() => setLiked((value) => !value)}
            onComment={noop}
          />
          <ActionBar
            heart={bar({ likes: 0, comments: 0 }).heart}
            bubble={bar({ likes: 0, comments: 0 }).bubble}
            onLike={noop}
            onComment={noop}
          />
        </View>
      </Specimen>
      <Specimen name="ProfileHeader">
        <ProfileHeader
          handle="@lea.cine"
          name="Léa"
          meta="publié le 28 sept. 2026"
          mood="content"
          color="yolk"
          socials={[
            {
              network: 'instagram',
              accessibilityLabel: 'Instagram de @lea.cine : @lea_cine',
              onPress: noop,
            },
          ]}
          stats={[
            { ...profileStat('followers', 4), onPress: noop },
            profileStat('visits', 1),
            { ...profileStat('matches', 1), onPress: noop },
          ]}
          actions={[
            { label: 'Abonné', icon: 'check', onPress: noop },
            { label: 'Partager', icon: 'share-fat', onPress: noop },
          ]}
        />
      </Specimen>
      <Specimen name="ProfileHeader, le sien">
        <ProfileHeader
          handle="@theo.pixel"
          meta="publié le 28 oct. 2026"
          mood="gene"
          color="shiso"
          stats={[
            { ...profileStat('followers', 2), onPress: noop },
            profileStat('visits', 0),
            { ...profileStat('matches', 3), onPress: noop },
          ]}
          actions={[
            { label: 'Modifier', icon: 'squares-four', onPress: noop },
            { label: 'Préparation…', variant: 'primary', loading: true, onPress: noop },
          ]}
        />
      </Specimen>
      <Specimen name="Achievements">
        <Achievements
          items={[
            { key: 'first', label: 'Premier bento', mood: 'content', color: 'yolk' },
            { key: 'scout', label: 'Défricheur', mood: 'intello', color: 'ramune' },
            { key: 'follower', label: 'Premier abonné', mood: 'bisou', color: 'sakura' },
          ]}
        />
      </Specimen>
      <Specimen name="Achievements, quatre">
        <Achievements
          items={[
            { key: 'first', label: 'Premier bento', mood: 'content', color: 'yolk' },
            { key: 'scout', label: 'Défricheur', mood: 'intello', color: 'ramune' },
            { key: 'follower', label: 'Premier abonné', mood: 'bisou', color: 'sakura' },
            { key: 'trio', label: 'Trois bentos', mood: 'gene', color: 'shiso' },
          ]}
        />
      </Specimen>
      <Specimen name="WhyEntry">
        <View>
          <WhyEntry
            category="film"
            title="Inception"
            imageUrl={IMAGE}
            quote="Je le revois chaque année, et je découvre toujours un étage de plus."
            onMore={noop}
          />
          <WhyEntry
            category="track"
            title="Billie Jean"
            imageUrl={IMAGE}
            quote="La chanson qui lance toutes nos soirées depuis le lycée."
            onMore={noop}
          />
        </View>
      </Specimen>
      <Specimen name="WhyEntry, le sien">
        <View>
          <WhyEntry category="film" title="Ponyo" quote="Le premier film que j'ai vu au cinéma." />
          <WhyEntry
            category="place"
            title="Le Pont Neuf"
            quote="Une phrase que l'équipe a retirée."
            notice="Masqué par l'équipe"
          />
        </View>
      </Specimen>
      <Specimen name="WhyField">
        <WhyField category="film" title="Ponyo" value={why} onChangeText={setWhy} maxLength={120} />
      </Specimen>
      <Specimen name="WhyField, presque plein">
        <WhyField
          category="series"
          title="The Office"
          value="La série que je relance quand rien ne va, et qui me fait rire à chaque fois, même la dixième."
          counter="18"
          maxLength={120}
        />
      </Specimen>
      <Specimen name="Comment">
        <Comment
          handle="@noxito"
          time="il y a 2 semaines"
          text="Inception en premier, évidemment. On en reparle samedi ?"
          mood="surpris"
          color="ramune"
          onMore={noop}
        />
      </Specimen>
      <Specimen name="CommentComposer">
        <View style={{ gap: 10 }}>
          <CommentComposer value="" onSend={noop} canSend={false} />
          <CommentComposer
            value={comment || 'Trop bien ce bento !'}
            onChangeText={setComment}
            onSend={noop}
            canSend
          />
        </View>
      </Specimen>
      <Specimen name="AccountRow">
        <View>
          <AccountRow
            handle="@tomkun"
            name="Tom"
            mood="content"
            color="shiso"
            onPress={noop}
            actions={[
              {
                label: 'Accepter',
                accessibilityLabel: 'Accepter @tomkun',
                variant: 'primary',
                onPress: noop,
              },
              { label: 'Refuser', accessibilityLabel: 'Refuser @tomkun', onPress: noop },
            ]}
          />
          <AccountRow
            handle="@rosalie"
            name="Rosalie"
            detail="How To Train Your Dragon en commun"
            detailCategory="track"
            mood="bisou"
            color="sakura"
            onPress={noop}
          />
          <AccountRow
            handle="@noxito"
            name="Noé"
            mood="surpris"
            color="ramune"
            onPress={noop}
            actions={[{ label: 'Retirer', accessibilityLabel: 'Retirer @noxito', onPress: noop }]}
          />
        </View>
      </Specimen>
      <Specimen name="AccountRow, recherche">
        <View>
          <AccountRow
            handle="@noxito"
            name="Noé"
            detail="Hans Zimmer"
            detailCategory="artist"
            mood="surpris"
            color="ramune"
            onPress={noop}
            actions={[{ label: 'Voir', accessibilityLabel: 'Voir @noxito', onPress: noop }]}
          />
          <AccountRow handle="@theo.pixel" mood="gene" color="shiso" onPress={noop} />
        </View>
      </Specimen>
      <Specimen name="Thumb">
        <View style={{ flexDirection: 'row', gap: 12, alignItems: 'center' }}>
          <Thumb title="Ponyo" category="film" />
          <Thumb title="The Office" category="series" size={40} />
          <Thumb title="Hans Zimmer" category="artist" imageUrl={IMAGE} />
          <Thumb title="Elden Ring" category={null} />
        </View>
      </Specimen>
    </CataloguePage>
  );
}
