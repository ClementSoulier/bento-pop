import { useState } from 'react';
import { Image, View } from 'react-native';
import { CataloguePage, Specimen } from '@/components/dev/CataloguePage';
import {
  AccountRow,
  Achievements,
  ActionBar,
  Comment,
  CommentComposer,
  GoneComment,
  Medallion,
  NotificationRow,
  PopyPicks,
  Post,
  ProfileHeader,
  ReplyBanner,
  Thumb,
  WhyEntry,
  WhyField,
  popyImage,
  profileStat,
  type BentoSlot,
  type BentoTileItem,
  type MedallionKind,
  type PopyPicksOption,
} from '@/design';
import { EpisodePost } from '@/components/feed';
import type { EpisodeListening } from '@/lib/episode-listening';
import type { FeedEpisode } from '@/lib/episodes';
import { ownHeart } from '@/lib/likers';
import { matchReasonLabel, type BentoMatch } from '@/lib/matches';
import { actionBarModel, type BentoSocial } from '@/lib/social';

/** Une image du bundle, le temps du catalogue : la Popy « content » en guise de photo. */
const IMAGE = Image.resolveAssetSource(popyImage('content')).uri;

const TMDB = 'Affiche : The Movie Database (TMDb)';

/** Trois items en commun, le plus rare d'abord, comme les rend `bento_matches` (chantier 39). */
const SHARED_THREE: Pick<BentoMatch, 'items' | 'shared'> = {
  shared: 3,
  items: [
    { id: 'amixem', title: 'Amixem', categoryId: 5 },
    { id: 'dune', title: 'Dune', categoryId: 1 },
    { id: 'arcane', title: 'Arcane', categoryId: 2 },
  ],
};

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

/** Les cinq médaillons de l'aperçu, dans son ordre (chantier 34). */
const MEDALLIONS: readonly MedallionKind[] = [
  'like',
  'validated',
  'refused',
  'edition',
  'achievement',
];

/** Les six Popy de `g09`, sous leurs noms de la maquette (chantier 34). */
const SIX: readonly PopyPicksOption[] = [
  { key: 'content', mood: 'content', label: 'Popy content' },
  { key: 'intello', mood: 'intello', label: 'Popy intello' },
  { key: 'bisou', mood: 'bisou', label: 'Popy bisou' },
  { key: 'gene', mood: 'gene', label: 'Popy gêné' },
  { key: 'surpris', mood: 'surpris', label: 'Popy surpris' },
  { key: 'diable', mood: 'diable', label: 'Popy diable' },
];

/** Les trois de l'aperçu de `PopyPick`. */
const TRIO: readonly PopyPicksOption[] = SIX.filter((option) =>
  ['content', 'gene', 'diable'].includes(option.key),
);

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
  audioUrl: null,
  coverUrl: null,
  description: '',
  chapters: [],
};

/** Le même, écouté dans l'app (chantier 37) : les trois états de son bouton. */
const PODCAST: FeedEpisode = { ...EPISODE, audioUrl: 'https://bento-pop.com/episode.mp3' };
const LISTENINGS: EpisodeListening[] = [
  { kind: 'new', percent: 0, minutesLeft: null },
  { kind: 'started', percent: 72, minutesLeft: 12 },
  { kind: 'playing', percent: 4, minutesLeft: 46 },
];

/**
 * `bentopop://dev/catalogue/social` : les composants sociaux des chantiers 33 et
 * 34, aux contenus des aperçus du dossier (`components/<Nom>/preview.html`), pour
 * les y comparer un à un (`?only=`), puis les états que les écrans demandent.
 */
export default function SocialCatalogue() {
  // Le deuxième rang de l'aperçu : aimé, 1, et « Commenter ». Il se touche.
  const [liked, setLiked] = useState(true);
  const [comment, setComment] = useState('');
  const [why, setWhy] = useState('');
  // Le choix de Popy se touche : « Popy gêné », comme l'aperçu et `g09`.
  const [trio, setTrio] = useState('gene');
  const [pick, setPick] = useState('gene');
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
      <Specimen name="Podcast">
        <View style={{ gap: 22 }}>
          {LISTENINGS.map((listening) => (
            <EpisodePost key={listening.kind} episode={PODCAST} now={NOW} preview={listening} />
          ))}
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
      <Specimen name="ActionBar, le sien">
        <View style={{ gap: 6 }}>
          {/* Chantier 54 : le même cœur, qui ouvre la liste ; éteint, il ne se touche pas. */}
          <ActionBar
            heart={ownHeart(bar({ likes: 12 }, true).heart, true)}
            bubble={bar().bubble}
            onLike={noop}
            onComment={noop}
          />
          <ActionBar
            heart={ownHeart(bar({ likes: 12 }, true).heart, false)}
            bubble={bar().bubble}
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
      {/* Chantier 42 (b01, b09) : à débloquer, en retrait, avec la progression
          de ceux qui se comptent ; rien pour un succès d'un seul geste. */}
      <Specimen name="Achievements, à débloquer">
        <Achievements
          items={[
            { key: 'comments', label: 'Commentateur', mood: 'nani', color: 'ramune' },
            {
              key: 'unconditional',
              label: 'Inconditionnel',
              mood: 'fille',
              color: 'ume',
              locked: true,
              progress: { value: 4, total: 10 },
            },
            {
              key: 'scout5',
              label: 'Éclaireur',
              mood: 'intello',
              color: 'wasabi',
              locked: true,
              progress: { value: 3, total: 5 },
            },
            {
              key: 'first-locked',
              label: 'Premier bento',
              mood: 'content',
              color: 'yolk',
              locked: true,
            },
            {
              key: 'editions',
              label: 'Habitué des éditions',
              mood: 'gene',
              color: 'sakura',
              locked: true,
              progress: { value: 2, total: 5 },
            },
            {
              key: 'year',
              label: 'Ancien',
              mood: 'intello-enerve',
              color: 'shiso',
              locked: true,
              progress: { value: 41, total: 365 },
            },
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
      <Specimen name="Comment, réponses">
        {/* La planche du chantier 62 : un commentaire, ses réponses, puis un fil sans tête. */}
        <View>
          <Comment
            handle="@mina.vhs"
            time="il y a 2 h"
            text="Twin Peaks en série, je valide à 100 %. Tu as vu la saison 3 ?"
            mood="fille"
            color="sakura"
            onMore={noop}
            onReply={noop}
          />
          <View style={{ paddingTop: 6 }}>
            <Comment
              handle="@theo.pixel"
              time="il y a 1 h"
              text="Oui, deux fois ! L’épisode 8 m’a retourné le cerveau."
              mood="gene"
              color="shiso"
              reply={{ to: '@mina.vhs' }}
              onMore={noop}
              onReply={noop}
            />
          </View>
          <View style={{ paddingTop: 6 }}>
            <Comment
              handle="@joko.riz"
              time="il y a 20 min"
              text="Pareil, je m’en remets toujours pas."
              mood="content"
              color="yolk"
              reply={{ to: '@theo.pixel' }}
              mention="@theo.pixel"
              onMore={noop}
              onReply={noop}
            />
          </View>
          <View style={{ paddingTop: 16 }}>
            <GoneComment text="Ce commentaire n'est plus là." />
          </View>
        </View>
      </Specimen>
      <Specimen name="ReplyBanner">
        <ReplyBanner
          handle="@mina.vhs"
          text="Twin Peaks en série, je valide à 100 %. Tu as vu la saison 3 ?"
          onCancel={noop}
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
      <Specimen name="NotificationRow" bleed>
        {/* Les quatre lignes de l'aperçu, sur 402 de large. */}
        <View style={{ width: 402, maxWidth: '100%' }}>
          <NotificationRow
            kind="achievement"
            parts={[{ text: 'Succès débloqué : ' }, { text: 'Premier bento', strong: true }]}
            time="il y a 44 min"
          />
          <NotificationRow
            kind="comment"
            mood="bisou"
            color="sakura"
            parts={[{ text: '@rosalie', strong: true }, { text: ' a commenté ton bento' }]}
            time="il y a 45 min"
          />
          <NotificationRow
            kind="like"
            parts={[{ text: '4 personnes ont aimé ton bento' }]}
            time="il y a 46 min"
          />
          <NotificationRow
            kind="validated"
            parts={[{ text: 'Tes items « The Office », « Ponyo » et 1 autre sont validés' }]}
            time="il y a 55 min"
          />
        </View>
      </Specimen>
      <Specimen name="NotificationRow, nouvelles" bleed>
        {/* Les nouvelles sur le jaune doux (D4 du 34), le liseré du trophée compris ;
            un refus, sa raison longue ; des lignes qui mènent quelque part. */}
        <View>
          <NotificationRow
            fresh
            kind="achievement"
            mood="intello"
            color="ramune"
            parts={[{ text: 'Succès débloqué : ' }, { text: 'Défricheur', strong: true }]}
            time="il y a 2 min"
            onPress={noop}
          />
          <NotificationRow
            fresh
            kind="follow"
            mood="gene"
            color="shiso"
            parts={[
              { text: '@sam.joue', strong: true },
              { text: ' et ' },
              { text: '@noxito', strong: true },
              { text: ' te suivent' },
            ]}
            time="il y a 5 min"
            onPress={noop}
          />
          <NotificationRow
            kind="refused"
            parts={[
              {
                text: 'Ton item « Le Parrain » est refusé : Il est déjà au catalogue sous son titre original, The Godfather.',
              },
            ]}
            time="hier"
            onPress={noop}
          />
        </View>
      </Specimen>
      <Specimen name="Medallion">
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 14 }}>
          {MEDALLIONS.map((kind) => (
            <Medallion key={kind} kind={kind} />
          ))}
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
          {/* Les mêmes goûts à plusieurs items : le plus rare nommé, les autres comptés (chantier 39). */}
          <AccountRow
            handle="@lea.mtn"
            name="Léa"
            detail={matchReasonLabel(SHARED_THREE)}
            detailCategory="creator"
            mood="content"
            color="ramune"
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
      <Specimen name="PopyPick">
        {/* L'aperçu : trois Popy dans la grille du choix, sur 340 de large. */}
        <View style={{ width: 340, maxWidth: '100%' }}>
          <PopyPicks label="Ton Popy" options={TRIO} selected={trio} onSelect={setTrio} />
        </View>
      </Specimen>
      <Specimen name="PopyPick, les six">
        {/* Les six de `g09`, qui se touchent. */}
        <PopyPicks label="Ton Popy" options={SIX} selected={pick} onSelect={setPick} />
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
