import 'server-only';
import * as z from 'zod4';
import { deleteShowEpisode, saveShowEpisode } from '@/app/(protected)/emissions/actions';
import type { ShowEpisodeRow } from '@/app/(protected)/emissions/EmissionsClient';
import { loadShowEpisodes } from '@/app/(protected)/emissions/load';
import { deletePodcastEpisode, savePodcastEpisode } from '@/app/(protected)/podcasts/actions';
import type { PodcastEpisodeRow } from '@/app/(protected)/podcasts/PodcastsClient';
import { loadPodcastEpisodes } from '@/app/(protected)/podcasts/load';
import type { TeamMemberOption } from '@/components/episodes/HostsField';
import { youtubeIdFromUrl } from '@/lib/blog/document';
import { POST_STATE_LABELS, postState, type PostState } from '@/lib/blog/status';
import { CODE_STATE_LABELS, codeWindowText, loadCodesByEpisode } from '@/lib/codes';
import { secondsToTimecode, timecodeToSeconds } from '@/lib/episodes/format';
import {
  MENTION_TYPE_LABELS,
  type EpisodeChapter,
  type EpisodeMention,
  type PodcastEpisodePayload,
  type ShowEpisodePayload,
} from '@/lib/episodes/schemas';
import { SLUG_PATTERN, slugify } from '@/lib/slugify';
import { createServerClient } from '@/lib/supabase/server';
import { count, fields, list, mergeList, patch, quoted, when, yesNo } from '../format';
import type { ImageUseId } from '../image-uses';
import { ToolError, defineTool, must, type ToolDef, type ToolOutput } from '../tool';
import type { Deletion } from './deletions';
import { id, image, limit, mobileDb, needOne, parisTime, plain } from './input';
import { changes, imageUrl, loaded, moment, sitePage, teamIds, teamNames } from './site-common';

/** Les émissions (YouTube) et les podcasts de bento-pop.com, et leur sortie dans les applis d'écoute. */

type Episode = Omit<ShowEpisodeRow, 'youtube_id'>;
type Form = Omit<ShowEpisodePayload, 'youtube_id'>;

const STATUSES = { brouillon: 'draft', publie: 'published' } as const;
const STATES = {
  publie: 'published',
  programme: 'scheduled',
  brouillon: 'draft',
} as const satisfies Record<string, PostState>;
const WORKS = {
  jeu: 'game',
  film: 'movie',
  serie: 'series',
  livre: 'book',
  autre: 'other',
} as const;
const AUDIO_TYPES = { complet: 'full', bande_annonce: 'trailer', bonus: 'bonus' } as const;
const keys = <T extends Record<string, string>>(map: T) =>
  Object.keys(map) as [keyof T & string, ...(keyof T & string)[]];

const stateOf = (e: Episode) => POST_STATE_LABELS[postState(e.status, e.published_at)];
const numberOf = (e: Pick<Episode, 'season' | 'episode_number'>) =>
  `S${e.season}${e.episode_number === null ? '' : ` · E${e.episode_number}`}`;
const workName = (m: EpisodeMention) => `${quoted(m.title)} (${MENTION_TYPE_LABELS[m.type]})`;
const chapterName = (c: EpisodeChapter) => `${secondsToTimecode(c.start_seconds)} ${c.label}`;

function pick<T extends Episode>(episodes: readonly T[], episodeId: string, what: string): T {
  const episode = episodes.find((e) => e.id === episodeId);
  if (!episode) throw new ToolError(`${what} introuvable : ${episodeId}`);
  return episode;
}

// ------------------------------------------------------------------ lire

const episodesSite = defineTool({
  name: 'episodes_site',
  title: 'Voir les émissions et les podcasts du site',
  description: 'Les épisodes de bento-pop.com, brouillons compris, saison la plus récente d’abord.',
  level: 'read',
  input: z.strictObject({
    rubrique: z.enum(['emission', 'podcast']).optional(),
    recherche: z
      .string()
      .trim()
      .max(120)
      .optional()
      .describe('Dans le titre et le nom des invités'),
    statut: z.enum(keys(STATES)).optional(),
    limite: limit(30),
  }),
  async run({ rubrique, recherche, statut, limite }) {
    const [shows, podcasts] = await Promise.all([
      loadShowEpisodes().then(loaded),
      loadPodcastEpisodes().then(loaded),
    ]);
    const wanted = plain(recherche ?? '');
    const found = [
      ...shows.episodes.map((e) => ({ kind: 'emission', e: e as Episode })),
      ...podcasts.episodes.map((e) => ({ kind: 'podcast', e: e as Episode })),
    ].filter(
      ({ kind, e }) =>
        (!rubrique || kind === rubrique) &&
        (!statut || postState(e.status, e.published_at) === STATES[statut]) &&
        plain([e.title, ...e.guests.map((g) => g.name)].join(' ')).includes(wanted),
    );
    return `${count(found.length, 'épisode')}\n${list(
      found,
      ({ kind, e }) =>
        [
          kind,
          numberOf(e),
          quoted(e.title),
          stateOf(e),
          e.published_at ? when(e.published_at) : 'sans date',
          teamNames(shows.team, e.host_ids),
          e.audio_published_at && `dans les applis d’écoute le ${when(e.audio_published_at)}`,
          e.id,
        ]
          .filter(Boolean)
          .join(' | '),
      { max: limite },
    )}`;
  },
});

/** Le code de vignette d'une émission. Il vit dans la base de l'app : sans elle, la fiche se lit quand même. */
async function codeOf(episodeId: string): Promise<string> {
  try {
    const code = (await loadCodesByEpisode(mobileDb())).get(episodeId);
    return code
      ? `${code.word}, ${CODE_STATE_LABELS[code.state]}, ${codeWindowText(code.opensAt, code.endsAt)}`
      : 'aucun';
  } catch {
    return 'illisible pour l’instant';
  }
}

const episodeSite = defineTool({
  name: 'episode_site',
  title: 'Voir un épisode du site',
  description:
    'La fiche complète d’une émission ou d’un podcast : textes, invités, œuvres citées, chapitres, sortie audio.',
  level: 'read',
  input: z.strictObject({ id: id('de l’épisode') }),
  async run({ id: episodeId }) {
    const [shows, podcasts] = await Promise.all([
      loadShowEpisodes().then(loaded),
      loadPodcastEpisodes().then(loaded),
    ]);
    const show = shows.episodes.find((e) => e.id === episodeId);
    const podcast = podcasts.episodes.find((e) => e.id === episodeId);
    const e = show ?? podcast;
    if (!e) throw new ToolError(`Épisode introuvable : ${episodeId}`);
    return [
      fields([
        ['Rubrique', show ? 'émission' : 'podcast'],
        ['Titre', e.title],
        ['Numéro', numberOf(e)],
        ['État', stateOf(e)],
        ['Date de publication', e.published_at ? when(e.published_at) : 'sans date'],
        ['Page', sitePage(`/${show ? 'emissions' : 'podcasts'}/${e.slug}`)],
        ['Vidéo', show && `https://youtu.be/${show.youtube_id}`],
        [
          'Lecteur',
          podcast &&
            (podcast.spotify_episode_id
              ? `${podcast.audio_platform ?? 'spotify'}, épisode ${podcast.spotify_episode_id}`
              : 'pas encore'),
        ],
        ['Émission Apple Podcasts', podcast?.audio_show_id],
        ['Durée', secondsToTimecode(e.duration_seconds)],
        ['Animateurs', teamNames(shows.team, e.host_ids)],
        ['Miniature', e.thumbnail_url || 'aucune'],
        ['Ordre', e.display_order],
        ['Titre pour Google', e.seo_title],
        ['Description pour Google', e.seo_description],
        ['Code de vignette', show && (await codeOf(e.id))],
        ['Identifiant', e.id],
      ]),
      `Description\n${e.description || '(vide)'}`,
      `Invités\n${list(e.guests, (g) => [g.name, g.role, g.photo_url].filter(Boolean).join(' | '), { empty: 'Aucun.' })}`,
      `Œuvres citées\n${list(e.mentions, (m) => [workName(m), m.url, m.cover_url].filter(Boolean).join(' | '), { empty: 'Aucune.', max: 100 })}`,
      `Chapitres\n${list(e.chapters, chapterName, { empty: 'Aucun.', max: 100 })}`,
      `Applis d’écoute\n${fields([
        [
          'Fichier',
          e.audio_url
            ? `${e.audio_url} (${(e.audio_bytes / 1_000_000).toLocaleString('fr-FR', { maximumFractionDigits: 1 })} Mo)`
            : 'aucun',
        ],
        ['Sortie', e.audio_published_at ? when(e.audio_published_at) : 'pas prévue'],
        ['Titre', e.audio_title || 'celui de la fiche'],
        ['Description', e.audio_description || 'celle de la fiche'],
        ['Pochette', e.audio_image_url || 'celle du podcast'],
        ['Type', keys(AUDIO_TYPES).find((k) => AUDIO_TYPES[k] === e.episode_type)],
        ['Explicite', yesNo(e.explicit)],
      ])}`,
    ].join('\n\n');
  },
});

// ------------------------------------------------------------------ écrire

const timecode = z.string().trim().max(8).describe('mm:ss ou h:mm:ss');

const COMMON = {
  id: id('de l’épisode à modifier').optional(),
  titre: z.string().trim().min(1).max(200).optional(),
  slug: z
    .string()
    .trim()
    .max(120)
    .regex(SLUG_PATTERN, 'Minuscules, chiffres et tirets uniquement')
    .optional()
    .describe(
      'Fin de l’adresse, tirée du titre par défaut. La changer casse les liens déjà partagés',
    ),
  description: z.string().max(5000).optional().describe('Texte simple, sans Markdown, puces « • »'),
  miniature: image.optional(),
  duree: timecode.optional(),
  date_publication: parisTime('Date de publication').optional(),
  saison: z.number().int().min(1).max(99).optional(),
  numero: z.number().int().min(1).max(9999).nullable().optional(),
  statut: z
    .enum(keys(STATUSES))
    .optional()
    .describe(
      'brouillon par défaut à la création. publie le montre sur le site, à partir de date_publication si elle est à venir',
    ),
  ordre: z.number().int().min(-9999).max(9999).optional(),
  titre_seo: z.string().trim().max(200).optional(),
  description_seo: z.string().trim().max(500).optional(),
  animateurs: z
    .array(z.string().trim().min(1).max(80))
    .max(10)
    .optional()
    .describe('Pseudos de l’équipe du site, la liste complète'),
  invites: z
    .array(
      z.strictObject({
        nom: z.string().trim().min(1).max(120),
        role: z.string().trim().max(120).optional(),
        photo: image.optional(),
      }),
    )
    .max(20)
    .optional()
    .describe('La liste complète. Un invité au même nom garde ce qui n’est pas redonné'),
  oeuvres: z
    .array(
      z.strictObject({
        type: z.enum(keys(WORKS)),
        titre: z.string().trim().min(1).max(200),
        lien: z
          .string()
          .trim()
          .max(500)
          .regex(/^(https?:\/\/\S+)?$/, 'Adresse web attendue')
          .optional(),
        image: image.optional(),
      }),
    )
    .max(100)
    .optional()
    .describe(
      'Les œuvres citées, la liste complète. Une œuvre au même type et au même titre garde ce qui n’est pas redonné',
    ),
  chapitres: z
    .array(z.strictObject({ debut: timecode, titre: z.string().trim().min(1).max(120) }))
    .max(100)
    .optional()
    .describe('La liste complète'),
  audio: z
    .strictObject({
      sortie: parisTime('Sortie dans les applis d’écoute').optional(),
      titre: z.string().trim().max(200).optional(),
      description: z.string().max(4000).optional(),
      image: image.optional(),
      type: z.enum(keys(AUDIO_TYPES)).optional(),
      explicite: z.boolean().optional(),
    })
    .optional()
    .describe(
      'La version des applis d’écoute (Spotify, Apple, Deezer). Vide, titre et description reprennent ceux de la fiche. Le fichier son se dépose au back-office',
    ),
};
type Common = Omit<z.infer<z.ZodObject<typeof COMMON>>, 'id'>;

/** La fiche en place, telle que l'action la reprend : identifiant de flux et fichier son compris. */
const formOf = <T extends Episode>(e: T) => ({
  ...e,
  thumbnail_url: e.thumbnail_url ?? '',
  published_at: e.published_at ?? '',
  seo_title: e.seo_title ?? '',
  seo_description: e.seo_description ?? '',
  audio_published_at: e.audio_published_at ?? '',
  // Vide, l'action en tire un nouveau et l'épisode sort en double dans les applis.
  feed_guid: e.feed_guid ?? '',
});

/** Les valeurs du formulaire vide, celles de l'écran. */
const BLANK: Omit<Form, 'id' | 'title' | 'slug' | 'season'> = {
  description: '',
  thumbnail_url: '',
  duration_seconds: null,
  published_at: '',
  episode_number: null,
  status: 'draft',
  display_order: 0,
  seo_title: '',
  seo_description: '',
  guests: [],
  mentions: [],
  chapters: [],
  host_ids: [],
  audio_url: '',
  audio_bytes: 0,
  audio_mime: 'audio/mpeg',
  audio_published_at: '',
  feed_guid: '',
  feed_season: null,
  feed_number: null,
  explicit: false,
  episode_type: 'full',
  audio_title: '',
  audio_description: '',
  audio_image_url: '',
};

function seconds(value: string): number {
  const at = timecodeToSeconds(value);
  if (at === null)
    throw new ToolError(`Durée illisible : ${quoted(value)}. Attendu : 42:18 ou 1:02:30.`);
  return at;
}

const workKey = <T extends { type: string; title: string }>(m: T) => ({
  ...m,
  cle: `${m.type} ${m.title}`,
});

/** Les champs donnés, vérifiés et prêts pour l'action. */
async function givenOf(
  args: Common,
  current: Episode | null,
  team: TeamMemberOption[],
  thumbnail: ImageUseId,
) {
  const { audio } = args;
  if (audio?.sortie && !current?.audio_url) {
    throw new ToolError(
      'Pas de date de sortie audio sans fichier son : il se dépose au back-office, sur la fiche de l’épisode.',
    );
  }
  const guests =
    args.invites &&
    mergeList(
      current?.guests ?? [],
      await Promise.all(
        args.invites.map(async (g) => ({
          name: g.nom,
          role: g.role,
          photo_url: await imageUrl(
            g.photo,
            'photo_invite',
            (current?.guests ?? []).map((p) => p.photo_url),
          ),
        })),
      ),
      'name',
    ).next.map((g) => ({ name: g.name, role: g.role ?? '', photo_url: g.photo_url ?? '' }));
  const mentions =
    args.oeuvres &&
    mergeList(
      (current?.mentions ?? []).map(workKey),
      await Promise.all(
        args.oeuvres.map(async (o) =>
          workKey({
            type: WORKS[o.type],
            title: o.titre,
            url: o.lien,
            cover_url: await imageUrl(
              o.image,
              'oeuvre_citee',
              (current?.mentions ?? []).map((m) => m.cover_url),
            ),
          }),
        ),
      ),
      'cle',
    ).next.map((m) => ({
      type: m.type,
      title: m.title,
      url: m.url ?? '',
      cover_url: m.cover_url ?? '',
    }));
  return {
    title: args.titre,
    slug: args.slug,
    description: args.description,
    thumbnail_url: await imageUrl(args.miniature, thumbnail, [current?.thumbnail_url]),
    duration_seconds:
      args.duree === undefined ? undefined : args.duree ? seconds(args.duree) : null,
    published_at: moment(args.date_publication, current?.published_at),
    season: args.saison,
    episode_number: args.numero,
    status: args.statut && STATUSES[args.statut],
    display_order: args.ordre,
    seo_title: args.titre_seo,
    seo_description: args.description_seo,
    host_ids: args.animateurs && teamIds(team, args.animateurs),
    guests,
    mentions,
    chapters: args.chapitres
      ?.map((c) => ({ label: c.titre, start_seconds: seconds(c.debut) }))
      .sort((a, b) => a.start_seconds - b.start_seconds),
    audio_published_at: moment(audio?.sortie, current?.audio_published_at),
    audio_title: audio?.titre,
    audio_description: audio?.description,
    audio_image_url: await imageUrl(audio?.image, 'image_audio', [current?.audio_image_url]),
    episode_type: audio?.type && AUDIO_TYPES[audio.type],
    explicit: audio?.explicite,
  };
}

/** Ce qui change dans une liste, entrée par entrée. */
function listChanges<T>(
  what: string,
  before: readonly T[],
  after: readonly T[],
  name: (item: T) => string,
): string[] {
  const text = (item: T | undefined) =>
    JSON.stringify(
      Object.entries(item ?? {})
        .filter(([, v]) => v !== '')
        .sort(),
    );
  const find = (items: readonly T[], item: T) =>
    items.find((i) => plain(name(i)) === plain(name(item)));
  const lines = [
    ...after.filter((i) => !find(before, i)).map((i) => `${what}, ajouté : ${name(i)}`),
    ...before.filter((i) => !find(after, i)).map((i) => `${what}, retiré : ${name(i)}`),
    ...after
      .filter((i) => find(before, i) && text(find(before, i)) !== text(i))
      .map((i) => `${what}, modifié : ${name(i)}`),
  ];
  return lines.length || before.map(name).join() === after.map(name).join()
    ? lines
    : [`${what} : ordre changé`];
}

const LABELS = {
  title: 'titre',
  slug: 'adresse',
  description: 'description',
  thumbnail_url: 'miniature',
  duration_seconds: ['durée', (s: number | null | undefined) => secondsToTimecode(s) || 'vide'],
  published_at: ['publication', (at: string) => (at ? when(at) : 'sans date')],
  season: 'saison',
  episode_number: 'numéro',
  status: ['statut', (s: Form['status']) => (s === 'published' ? 'publié' : 'brouillon')],
  display_order: 'ordre',
  seo_title: 'titre pour Google',
  seo_description: 'description pour Google',
  audio_published_at: ['sortie audio', (at: string) => (at ? when(at) : 'pas prévue')],
  audio_title: 'titre audio',
  audio_description: 'description audio',
  audio_image_url: 'pochette audio',
  episode_type: 'type audio',
  explicit: 'explicite',
} as const;

/** Enregistre la fiche et raconte ce qui a changé. */
async function write<F extends Form>(
  before: F | null,
  after: F,
  send: (form: F) => Promise<{ ok: true; id?: string } | { ok: false; error: string }>,
  {
    what,
    page,
    labels,
    team,
  }: { what: string; page: string; labels: Record<string, string>; team: TeamMemberOption[] },
): Promise<ToolOutput> {
  const done = before && [
    ...changes<Form>(before, after, { ...LABELS, ...labels }),
    ...(before.host_ids.join() === after.host_ids.join()
      ? []
      : [`animateurs : ${teamNames(team, before.host_ids)} → ${teamNames(team, after.host_ids)}`]),
    ...listChanges('invités', before.guests, after.guests, (g) => g.name),
    ...listChanges('œuvres', before.mentions, after.mentions, workName),
    ...listChanges('chapitres', before.chapters, after.chapters, chapterName),
  ];
  if (done?.length === 0)
    return { text: 'Rien n’a changé : la fiche avait déjà ces valeurs.', unchanged: true };
  const { id: episodeId } = must(await send(after));
  const state = postState(after.status, after.published_at || null);
  return {
    text: [
      `${what} ${done ? 'modifié' : 'créé'} : ${quoted(after.title)}, ${POST_STATE_LABELS[state].toLowerCase()}.`,
      ...(done ? [list(done, (c) => c, { max: 100 })] : [`Identifiant : ${episodeId}`]),
      ...(state === 'draft' ? [] : [`Page : ${sitePage(`/${page}/${after.slug}`)}`]),
      ...(state === 'published' && !after.published_at
        ? ['Publié sans date, il se range en dernier : donne date_publication.']
        : []),
      ...(after.audio_published_at
        ? [
            state === 'draft'
              ? 'Il n’entrera dans les applis d’écoute qu’une fois publié.'
              : `Applis d’écoute : ${when(after.audio_published_at)}.`,
          ]
        : []),
    ].join('\n'),
    target: after.title,
    details: { episode: episodeId, ...(done ? { changements: done } : { cree: true }) },
  };
}

/** Les champs sans lesquels un épisode n'existe pas. */
function starting(given: { title?: string; slug?: string; season?: number }) {
  const { title, season } = given;
  const slug = given.slug ?? slugify(title ?? '');
  if (!title || !season || !slug)
    throw new ToolError('Un nouvel épisode demande au moins titre et saison.');
  return { ...BLANK, title, slug, season };
}

function videoId(value: string): string {
  const found = youtubeIdFromUrl(value) ?? (/^[\w-]{6,20}$/.test(value) ? value : null);
  if (!found) throw new ToolError(`Vidéo YouTube non reconnue : ${value}`);
  return found;
}

const enregistrerEmission = defineTool({
  name: 'enregistrer_emission',
  title: 'Créer ou modifier une émission du site',
  description:
    'Crée la fiche d’une émission YouTube sur bento-pop.com, en brouillon, ou change les champs donnés si id est fourni.',
  level: 'write',
  input: z.strictObject({
    ...COMMON,
    youtube: z
      .string()
      .trim()
      .min(1)
      .max(300)
      .optional()
      .describe('Adresse ou identifiant de la vidéo'),
  }),
  covers: ['emissions/actions.ts#saveShowEpisode'],
  async run({ id: episodeId, youtube, ...args }) {
    const { episodes, team } = loaded(await loadShowEpisodes());
    const current = episodeId ? pick(episodes, episodeId, 'Émission') : null;
    const given = {
      ...(await givenOf(args, current, team, 'miniature_emission')),
      youtube_id: youtube === undefined ? undefined : videoId(youtube),
    };
    if (current) needOne(given);
    const before = current && formOf(current);
    if (!before && !given.youtube_id)
      throw new ToolError('Une nouvelle émission demande au moins titre, saison et youtube.');
    return write<ShowEpisodePayload>(
      before,
      patch(before ?? { ...starting(given), youtube_id: given.youtube_id! }, given),
      saveShowEpisode,
      {
        what: 'Épisode d’émission',
        page: 'emissions',
        labels: { youtube_id: 'vidéo YouTube' },
        team,
      },
    );
  },
});

const enregistrerPodcast = defineTool({
  name: 'enregistrer_podcast',
  title: 'Créer ou modifier un podcast du site',
  description:
    'Crée la fiche d’un podcast sur bento-pop.com, en brouillon, ou change les champs donnés si id est fourni.',
  level: 'write',
  input: z.strictObject({
    ...COMMON,
    lecteur: z
      .strictObject({
        plateforme: z.enum(['spotify', 'deezer', 'apple']),
        episode: z
          .string()
          .trim()
          .max(64)
          .regex(/^[A-Za-z0-9]*$/, 'Un identifiant, pas une adresse'),
        emission_apple: z
          .string()
          .trim()
          .max(64)
          .regex(/^\d*$/)
          .optional()
          .describe('Identifiant du podcast, demandé par Apple'),
      })
      .optional()
      .describe(
        'Le lecteur montré sur la page : la plateforme et l’identifiant de l’épisode chez elle',
      ),
  }),
  covers: ['podcasts/actions.ts#savePodcastEpisode'],
  async run({ id: episodeId, lecteur, ...args }) {
    const { episodes, team } = loaded(await loadPodcastEpisodes());
    const current = episodeId ? pick(episodes, episodeId, 'Podcast') : null;
    const given = {
      ...(await givenOf(args, current, team, 'miniature_podcast')),
      audio_platform: lecteur?.plateforme,
      spotify_episode_id: lecteur?.episode,
      audio_show_id: lecteur?.emission_apple,
    };
    if (current) needOne(given);
    const before = current && {
      ...formOf(current),
      audio_platform: current.audio_platform ?? ('spotify' as const),
      audio_show_id: current.audio_show_id ?? '',
    };
    return write<PodcastEpisodePayload>(
      before,
      patch(
        before ?? {
          ...starting(given),
          audio_platform: 'spotify',
          spotify_episode_id: '',
          audio_show_id: '',
        },
        given,
      ),
      savePodcastEpisode,
      {
        what: 'Épisode de podcast',
        page: 'podcasts',
        labels: {
          audio_platform: 'plateforme',
          spotify_episode_id: 'épisode du lecteur',
          audio_show_id: 'émission Apple',
        },
        team,
      },
    );
  },
});

export const EPISODES_TOOLS: readonly ToolDef[] = [
  episodesSite,
  episodeSite,
  enregistrerEmission,
  enregistrerPodcast,
];

// ------------------------------------------------------------------ supprimer

/** Les articles du blog qui renvoient à cet épisode : le lien disparaît avec lui. */
async function articlesWith(
  column: 'show_episode_id' | 'podcast_episode_id',
  episodeId: string,
): Promise<number> {
  const supabase = await createServerClient();
  const { count: n, error } = await supabase
    .from('landing_blog_post_episodes')
    .select('post_id', { count: 'exact', head: true })
    .eq(column, episodeId);
  if (error) throw new Error(`[mcp] articles liés : ${error.message}`);
  return n ?? 0;
}

function losses(e: Episode, articles: number): [string, string][] {
  const out = e.status === 'published' && e.audio_published_at;
  return [
    ['Numéro', numberOf(e)],
    ['État', stateOf(e)],
    ['Articles qui ne le citeront plus', String(articles)],
    ...(out
      ? [
          [
            'Applis d’écoute',
            Date.parse(out) > Date.now()
              ? `sa sortie du ${when(out)} est annulée`
              : 'il disparaît de Spotify, Apple Podcasts et Deezer',
          ] as [string, string],
        ]
      : []),
  ];
}

export const EPISODES_DELETIONS: Record<string, Deletion> = {
  emission: {
    label: 'une émission du site',
    covers: ['emissions/actions.ts#deleteShowEpisode'],
    async preview(episodeId) {
      const e = pick(loaded(await loadShowEpisodes()).episodes, episodeId, 'Émission');
      return {
        title: `Supprimer l’émission ${quoted(e.title)}`,
        lines: [
          ...losses(e, await articlesWith('show_episode_id', episodeId)),
          ['Code de vignette', await codeOf(episodeId)],
        ],
        warning:
          'Sa fiche, ses chapitres et ses œuvres citées sont perdus. La vidéo reste sur YouTube.',
      };
    },
    async run(episodeId) {
      const e = pick(loaded(await loadShowEpisodes()).episodes, episodeId, 'Émission');
      must(await deleteShowEpisode(episodeId));
      return { text: `Émission supprimée : ${quoted(e.title)}.`, target: e.title };
    },
  },
  podcast: {
    label: 'un podcast du site',
    covers: ['podcasts/actions.ts#deletePodcastEpisode'],
    async preview(episodeId) {
      const e: PodcastEpisodeRow = pick(
        loaded(await loadPodcastEpisodes()).episodes,
        episodeId,
        'Podcast',
      );
      return {
        title: `Supprimer le podcast ${quoted(e.title)}`,
        lines: losses(e, await articlesWith('podcast_episode_id', episodeId)),
        warning: 'Sa fiche, ses chapitres et ses œuvres citées sont perdus.',
      };
    },
    async run(episodeId) {
      const e = pick(loaded(await loadPodcastEpisodes()).episodes, episodeId, 'Podcast');
      must(await deletePodcastEpisode(episodeId));
      return { text: `Podcast supprimé : ${quoted(e.title)}.`, target: e.title };
    },
  },
};
