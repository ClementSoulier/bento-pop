import { createServer, type Server, type ServerResponse } from 'node:http';

/**
 * Bouchon PostgREST pour les tests d'intégration.
 *
 * On bouchonne au niveau du **protocole**, pas du client : le vrai
 * `@supabase/supabase-js` construit ses requêtes, le vrai serveur Next les
 * déclenche, le vrai rendu s'exécute. Un `mock` du client aurait laissé
 * hors couverture tout ce qui casse en pratique — forme du `select`,
 * comportement du joker `ilike`, normalisation des relations.
 *
 * Aucun branchement de test dans le code de production, et aucun
 * identifiant Supabase requis en CI.
 */

const YEAR = '2026-05-15T15:05:24.848+00:00';

/**
 * Des identifiants de la forme d'un UUID, comme en base : la route des
 * visites refuse tout autre forme sans interroger la base. Chantier 8.
 */
export const bentoId = (n: number) => `00000000-0000-4000-8000-${String(n).padStart(12, '0')}`;

/**
 * Le compteur de chaque bento, tel que `bento_visit_count` le rend au
 * visiteur : zéro pour `buyt.k`, nul pour `invite`, dont le propriétaire
 * masque ses visites. Trois pour les autres.
 */
const VISITS: Record<string, number | null> = {
  [bentoId(1)]: 47,
  [bentoId(2)]: 0,
  [bentoId(6)]: null,
};
const visitsOf = (id: string | undefined) => (id && id in VISITS ? VISITS[id]! : 3);

/** L'identifiant du n-ième compte du jeu de données, comme en base. Chantier 23. */
export const userId = (n: number) => `00000000-0000-4000-9000-${String(n).padStart(12, '0')}`;

/**
 * Les nombres de chaque compte, tels que `follow_summary` les rend à la clé
 * anonyme, chantier 23 : des abonnés pour `keremasan`, seulement des
 * abonnements pour `buyt.k`, rien pour les autres.
 */
const FOLLOWS: Record<string, { followers: number; following: number }> = {
  keremasan: { followers: 4, following: 2 },
  'buyt.k': { followers: 0, following: 3 },
  'avant.vingttrois': { followers: 5, following: 0 },
};

/**
 * Les réseaux de chaque compte, tels que `social_links` les rend à la clé
 * anonyme, chantier 25 : les deux pour `keremasan`, TikTok seul pour
 * `buyt.k`, rien pour les autres, ni pour qui les masque, que la base ne rend
 * pas.
 */
const LINKS: Record<string, { instagram: string | null; tiktok: string | null }> = {
  keremasan: { instagram: 'keremasan_ig', tiktok: 'keremasan.tt' },
  'buyt.k': { instagram: null, tiktok: 'buytk' },
  'avant.vingtcinq': { instagram: 'avant_ig', tiktok: null },
};

/**
 * Les succès de chaque compte, tels que `account_achievements_of` les rend à
 * la clé anonyme, chantier 27 : quatre pour `keremasan`, dans le désordre pour
 * que la page les range, avec une clé que le catalogue ne connaît pas et
 * Ancien, du chantier 42 ; deux pour `troisbentos` ; deux pour le repli du 42 ;
 * rien pour les autres.
 */
const ACHIEVEMENTS: Record<string, { key: string; unlocked_at: string }[]> = {
  keremasan: [
    { key: 'first_item', unlocked_at: '2026-04-01T10:00:00.000Z' },
    { key: 'five_items', unlocked_at: '2026-05-01T10:00:00.000Z' },
    { key: 'first_bento', unlocked_at: '2026-06-01T10:00:00.000Z' },
    { key: 'first_like', unlocked_at: '2026-06-02T10:00:00.000Z' },
    { key: 'one_year', unlocked_at: '2026-06-03T10:00:00.000Z' },
  ],
  troisbentos: [
    { key: 'first_bento', unlocked_at: '2026-02-01T10:00:00.000Z' },
    { key: 'three_bentos', unlocked_at: '2026-09-01T10:00:00.000Z' },
  ],
  'avant.vingtsept': [{ key: 'first_bento', unlocked_at: '2026-01-01T10:00:00.000Z' }],
  'avant.quarantedeux': [
    { key: 'first_item', unlocked_at: '2026-04-01T10:00:00.000Z' },
    { key: 'first_bento', unlocked_at: '2026-06-01T10:00:00.000Z' },
  ],
};

/**
 * Le catalogue des succès, chantier 42, tel que `achievement_catalogue` le
 * rend à la clé anonyme : les onze de la migration, rendus dans le désordre
 * pour que la page les range par position, avec une ligne sans titre que la
 * lecture saute.
 */
const ACHIEVEMENT_CATALOGUE = [
  ['one_year', 'account_days', 365, 'Ancien', 'intello-enerve', 'shiso', 110],
  ['first_bento', 'bentos_published', 1, 'Premier bento', 'content', 'yolk', 10],
  ['three_bentos', 'bentos_published', 3, 'Trois bentos', 'content', 'thon', 20],
  ['same_item_ten', 'same_item_bentos', 10, 'Inconditionnel', 'fille', 'ume', 30],
  ['first_item', 'items_validated', 1, 'Défricheur', 'intello', 'ramune', 40],
  ['five_items', 'items_validated', 5, 'Éclaireur', 'intello', 'wasabi', 50],
  ['ten_items', 'items_validated', 10, 'Pionnier', 'intello', 'shiso', 60],
  ['first_follower', 'followers', 1, 'Premier abonné', 'fille', 'sakura', 70],
  ['ten_followers', 'followers', 10, 'Dix abonnés', 'fille', 'yolk', 80],
  ['ten_comments', 'comments', 10, 'Commentateur', 'nani', 'ramune', 90],
  ['five_edition_bentos', 'edition_bentos_published', 5, 'Habitué des éditions', 'gene', 'sakura', 100],
  ['sans_titre', 'comments', 1, '', 'nani', 'ume', 5],
].map(([key, counter, threshold, title, popy, tint, position]) => ({
  key,
  counter,
  threshold,
  title,
  rule: 'La règle.',
  reward: 'Ce qu’il récompense.',
  tip: 'Le conseil.',
  popy,
  tint,
  position,
  active: true,
}));

/**
 * Le catalogue de la collection, chantier 48, tel que `collection_catalogue`
 * le rend à la clé anonyme, une ligne par vignette : « Les Popys », trois
 * cases, et « La bande », deux cases, rendues dans le désordre pour que la
 * page les range ; une série d'épisodes dont la case à venir est masquée par
 * la base (45), qui doit garder sa boîte ; un salon d'une légendaire de 200
 * exemplaires (46).
 */
export const BOX_POPYS = '48000000-0000-4000-8000-00000000000a';
export const BOX_BANDE = '48000000-0000-4000-8000-00000000000b';
export const BOX_SALON = '46000000-0000-4000-8000-00000000000d';
const COLLECTION_SERIES = [
  { id: BOX_POPYS, key: 'serie-popys', name: 'Les Popys', kind: 'permanent', position: 10, tint: 'sakura', size: 3 },
  { id: BOX_BANDE, key: 'serie-bande', name: 'La bande', kind: 'permanent', position: 20, tint: 'ume', size: 2 },
  { id: '48000000-0000-4000-8000-00000000000c', key: 'serie-episodes', name: 'Les répliques', kind: 'episode', position: 30, tint: 'yolk', size: 2 },
  { id: BOX_SALON, key: 'serie-salon', name: 'Japan Expo 2027', kind: 'event', position: 40, tint: 'ume', size: 1 },
] as const;
const COLLECTION_CATALOGUE = COLLECTION_SERIES.flatMap((series) =>
  Array.from({ length: series.size }, (_, i) => {
    const hidden = series.kind === 'episode' && i === 1;
    return {
      series_id: series.id,
      series_name: series.name,
      series_intro: null,
      series_kind: series.kind,
      series_position: series.position,
      series_retired: false,
      series_cover_url: null,
      series_tint: series.tint,
      series_size: series.size,
      series_in_capsules: false,
      vignette_id: `${series.key}-${i + 1}`,
      number: i + 1,
      name: hidden ? null : `${series.name} ${i + 1}`,
      content: hidden ? null : series.kind === 'episode' ? 'quote' : 'popy',
      popy: series.kind === 'episode' || hidden ? null : 'content',
      image_url: null,
      quote_text: series.kind === 'episode' && !hidden ? 'On va faire simple.' : null,
      quote_episode: null,
      quote_date: null,
      tint: 'yolk',
      rarity: series.kind === 'event' ? 'legendary' : 'common',
      provenance: null,
      back_text: null,
      event_name: series.kind === 'event' ? series.name : null,
      event_place: series.kind === 'event' ? 'Paris Nord Villepinte' : null,
      event_stand: null,
      event_starts_on: series.kind === 'event' ? '2027-07-01' : null,
      event_ends_on: series.kind === 'event' ? '2027-07-04' : null,
      event_logo_url: null,
      event_day: series.kind === 'event' ? '2027-07-01' : null,
      event_total: series.kind === 'event' ? 200 : null,
      edition_id: null,
      edition_released_at: null,
      vignette_hidden: hidden,
      code_episode_season: hidden ? 2 : null,
      code_episode_number: hidden ? 11 : null,
      code_opens_at: null,
      code_ends_at: null,
    };
  }),
).reverse();

/**
 * Ce que possède chaque compte, tel que `account_collection_of` le rend :
 * `keremasan` a toutes les Popys (dont une en double) et une de la bande ;
 * `brouillon`, sans bento publié, a toutes les Popys, sa boîte se partage
 * quand même, et l'exemplaire 37 de la légendaire du salon ; rien pour les
 * autres, comme un compte pas gardé.
 */
const COLLECTIONS: Record<
  string,
  { vignette_id: string; copies: number; first_obtained_at: string; serial?: number }[]
> = {
  keremasan: [
    { vignette_id: 'serie-popys-1', copies: 2, first_obtained_at: '2026-12-01T10:00:00.000Z' },
    { vignette_id: 'serie-popys-2', copies: 1, first_obtained_at: '2026-12-02T10:00:00.000Z' },
    { vignette_id: 'serie-popys-3', copies: 1, first_obtained_at: '2026-12-03T10:00:00.000Z' },
    { vignette_id: 'serie-bande-2', copies: 1, first_obtained_at: '2026-12-04T10:00:00.000Z' },
  ],
  brouillon: [
    ...[1, 2, 3].map((n) => ({
      vignette_id: `serie-popys-${n}`,
      copies: 1,
      first_obtained_at: '2026-12-05T10:00:00.000Z',
    })),
    { vignette_id: 'serie-salon-1', copies: 1, first_obtained_at: '2026-12-06T10:00:00.000Z', serial: 37 },
  ],
};

/** L'écran du stand (46), par clé ; aucune ligne pour une autre, comme la base. */
export const STAND_LIVE = 'a'.repeat(32);
export const STAND_PAUSED = 'b'.repeat(32);
const STANDS: Record<string, object> = Object.fromEntries(
  [STAND_LIVE, STAND_PAUSED].map((key) => [
    key,
    {
      state: key === STAND_LIVE ? 'live' : 'paused',
      event_name: 'Japan Expo 2027',
      logo_url: null,
      vignette_name: 'Popy au stand',
      popy: 'content',
      total: 200,
      remaining: 113,
      last_day: false,
      token: key === STAND_LIVE ? 'YDBLKGUVM536' : null,
      token_seconds_left: key === STAND_LIVE ? 22.4 : null,
    },
  ]),
);

/** Un appel de `record_bento_visit_web`, tel que la landing l'envoie. */
export type VisitCall = { p_bento: string; p_fingerprint: string; p_secret: string };

/**
 * Les épisodes de la landing, chantier 19, tels que la base les rendrait…
 * sans appliquer de filtre : un épisode programmé et un épisode sans date en
 * font partie, et c'est à la route de les écarter. Les filtres qu'elle
 * demande à la base sont relevés à part, cf. `/__episodes`.
 */
const SHOW_EPISODES = [
  {
    id: 'show-1',
    slug: 'il-reprend-les-generiques',
    title: 'Il reprend les génériques avec les vraies voix FR',
    youtube_id: 'dQw4w9WgXcQ',
    thumbnail_url: null,
    duration_seconds: 2530,
    published_at: '2026-10-20T16:00:00+00:00',
    season: 2,
    episode_number: 5,
  },
  {
    id: 'show-2',
    slug: 'vivre-de-tiktok-a-20-ans',
    title: 'Vivre de TikTok à 20 ans',
    youtube_id: 'aBcDeF12345',
    thumbnail_url: 'https://cdn.bento-pop.test/miniature.jpg',
    duration_seconds: null,
    published_at: '2026-10-06T16:00:00+00:00',
    season: 2,
    episode_number: 3,
  },
  {
    id: 'show-programmee',
    slug: 'pas-encore-sortie',
    title: 'Pas encore sortie',
    youtube_id: 'zZzZzZzZzZz',
    thumbnail_url: null,
    duration_seconds: 1800,
    published_at: '2099-01-01T16:00:00+00:00',
    season: 3,
    episode_number: 1,
  },
  {
    id: 'show-sans-date',
    slug: 'sans-date',
    title: 'Sans date',
    youtube_id: 'yYyYyYyYyYy',
    thumbnail_url: null,
    duration_seconds: 1200,
    published_at: null,
    season: 1,
    episode_number: null,
  },
];

/** Un podcast sans rien à écouter : les colonnes du chantier 37, vides. */
const NO_AUDIO = {
  audio_url: null,
  audio_image_url: null,
  description: null,
  audio_description: null,
  chapters: [],
};

const PODCAST_EPISODES = [
  {
    ...NO_AUDIO,
    // De quoi être écouté dans l'app, chapitres en désordre compris.
    audio_url: 'https://cdn.bento-pop.test/fuji.mp3',
    audio_image_url: 'https://i.ytimg.com/vi/fuji/hq.jpg',
    description: 'Le manga face aux catastrophes.',
    audio_description: '<p>Laissez 5 étoiles</p>',
    chapters: [
      { label: 'Fukushima', start_seconds: 900 },
      { label: 'Le mont Fuji', start_seconds: 0 },
      { label: 'Après la fin', start_seconds: 9000 },
    ],
    id: 'podcast-1',
    slug: 'du-mont-fuji-a-fukushima',
    title: 'Du mont Fuji à Fukushima',
    spotify_episode_id: '4rOoJ6Egrf8K2IrywzwOMk',
    audio_platform: 'spotify',
    audio_show_id: null,
    thumbnail_url: null,
    duration_seconds: 2280,
    published_at: '2026-10-13T16:00:00+00:00',
    season: 2,
    episode_number: 4,
  },
  {
    // Pas encore repris par Spotify, comme 3 podcasts sur 20 au 23 octobre
    // 2026 : il s'ouvre sur sa page du site (D13).
    ...NO_AUDIO,
    id: 'podcast-a-remplacer',
    slug: 'ambiance-tokyo-a-la-maison',
    title: 'Ambiance Tokyo à la maison',
    spotify_episode_id: 'A_REMPLACER',
    audio_platform: 'spotify',
    audio_show_id: null,
    thumbnail_url: null,
    duration_seconds: 2000,
    published_at: '2026-10-01T16:00:00+00:00',
    season: 2,
    episode_number: 3,
  },
  {
    ...NO_AUDIO,
    id: 'podcast-2',
    slug: 'le-plus-grand-musee-du-jeu-video',
    title: 'Le plus grand musée du jeu vidéo',
    spotify_episode_id: '1000650000001',
    audio_platform: 'apple',
    audio_show_id: '1234567890',
    thumbnail_url: null,
    duration_seconds: 2400,
    published_at: '2026-09-29T16:00:00+00:00',
    season: 2,
    episode_number: 2,
  },
  {
    ...NO_AUDIO,
    id: 'podcast-3',
    slug: 'le-petit-chaperon-rouge-en-manga',
    title: 'Le Petit Chaperon rouge en manga',
    spotify_episode_id: '700000001',
    audio_platform: 'deezer',
    audio_show_id: null,
    thumbnail_url: null,
    duration_seconds: 2100,
    published_at: '2026-09-15T16:00:00+00:00',
    season: 2,
    episode_number: 1,
  },
];

/** La sélection légère de `/api/episodes`, que seule la route demande. */
const EPISODE_SELECTS: Record<string, string> = {
  '/rest/v1/landing_show_episodes':
    'id,slug,title,youtube_id,thumbnail_url,duration_seconds,published_at,season,episode_number',
  '/rest/v1/landing_podcast_episodes':
    'id,slug,title,spotify_episode_id,audio_platform,audio_show_id,thumbnail_url,duration_seconds,published_at,season,episode_number,audio_url,audio_image_url,description,audio_description,chapters',
};

/** Une lecture d'épisodes telle que la base l'a reçue : la table et ses paramètres. */
export type EpisodeQuery = { table: string; params: Record<string, string[]> };

/**
 * Les articles du blog, chantier 36, tels que la base les rendrait… sans
 * appliquer de filtre : un article programmé et un article sans date en font
 * partie, et c'est aux routes de les écarter (D19). Les filtres qu'elles
 * demandent à la base sont relevés à part, cf. `/__blog`.
 */
export const BLOG_DOC = {
  type: 'doc',
  content: [
    { type: 'heading', attrs: { level: 2 }, content: [{ type: 'text', text: 'Le Bureau' }] },
    {
      type: 'paragraph',
      content: [
        { type: 'text', text: 'Un ' },
        { type: 'text', text: 'profil', marks: [{ type: 'link', attrs: { href: '/u/keremasan' } }] },
      ],
    },
    { type: 'youtube', attrs: { src: 'https://www.youtube-nocookie.com/embed/JkEwC9RjvnA?rel=0' } },
    { type: 'nouveauNoeud', attrs: { quoi: 'plus tard' } },
  ],
};

const blogShow = (id: string, status: string, published_at: string) => ({
  id,
  slug: `${id}-slug`,
  title: `Émission ${id}`,
  youtube_id: 'dQw4w9WgXcQ',
  thumbnail_url: null,
  duration_seconds: 2530,
  published_at,
  season: 2,
  episode_number: 5,
  status,
});

const BLOG_POSTS = [
  {
    id: 'blog-1',
    slug: 'control-resonant-univers-lore',
    title: "Control Resonant : l'univers de Control sort de sa boîte",
    excerpt: 'Le chapô.',
    cover_url: 'https://cdn.bento-pop.test/blog-media/covers/a.webp',
    cover_alt: 'Jesse Faden face au Bureau',
    published_at: '2026-11-27T07:00:00+00:00',
    reading_minutes: 4,
    landing_blog_categories: { slug: 'jeux-video', name: 'Jeux vidéo' },
    content: BLOG_DOC,
    landing_blog_post_authors: [
      { display_order: 1, landing_team: { name: 'Keremasan', nick: 'Le Monteur' } },
      { display_order: 0, landing_team: { name: 'Dark Hifus', nick: 'Le Captain' } },
    ],
    landing_blog_post_episodes: [
      {
        display_order: 1,
        landing_show_episodes: null,
        landing_podcast_episodes: {
          ...NO_AUDIO,
          id: 'podcast-lie',
          slug: 'ambiance-tokyo-a-la-maison',
          title: 'Ambiance Tokyo à la maison',
          spotify_episode_id: 'A_REMPLACER',
          audio_platform: 'spotify',
          audio_show_id: null,
          thumbnail_url: null,
          duration_seconds: 1800,
          published_at: '2026-11-01T16:00:00+00:00',
          season: 2,
          episode_number: 3,
          status: 'published',
        },
      },
      { display_order: 0, landing_show_episodes: blogShow('show-lie', 'published', '2026-10-20T16:00:00+00:00'), landing_podcast_episodes: null },
      { display_order: 2, landing_show_episodes: blogShow('show-brouillon', 'draft', '2026-10-21T16:00:00+00:00'), landing_podcast_episodes: null },
      { display_order: 3, landing_show_episodes: blogShow('show-programme', 'published', '2099-01-01T16:00:00+00:00'), landing_podcast_episodes: null },
    ],
  },
  {
    id: 'blog-2',
    slug: 'thermometre-en-convention',
    title: 'Résultats du Thermomètre : En convention, tu fonces d’abord vers… ?',
    excerpt: 'Vous avez été 47 personnes à répondre.',
    cover_url: 'http://cdn.bento-pop.test/couverture.webp',
    cover_alt: '',
    published_at: '2026-11-30T13:27:16.123456+00:00',
    reading_minutes: 1,
    landing_blog_categories: null,
    content: { type: 'doc', content: [] },
    landing_blog_post_authors: [],
    landing_blog_post_episodes: [],
  },
  {
    id: 'blog-programme',
    slug: 'article-programme',
    title: 'Un article programmé',
    excerpt: '',
    cover_url: null,
    cover_alt: '',
    published_at: '2099-01-01T07:00:00+00:00',
    reading_minutes: 1,
    landing_blog_categories: null,
    content: { type: 'doc', content: [] },
    landing_blog_post_authors: [],
    landing_blog_post_episodes: [],
  },
  {
    id: 'blog-sans-date',
    slug: 'article-sans-date',
    title: 'Un article sans date',
    excerpt: '',
    cover_url: null,
    cover_alt: '',
    published_at: null,
    reading_minutes: 1,
    landing_blog_categories: null,
    content: { type: 'doc', content: [] },
    landing_blog_post_authors: [],
    landing_blog_post_episodes: [],
  },
];

/** Les deux sélections de `/api/blog` et `/api/blog/<slug>`, que seules ces routes demandent. */
const BLOG_LIST_SELECT =
  'id,slug,title,excerpt,cover_url,cover_alt,published_at,reading_minutes,landing_blog_categories(slug,name)';
const BLOG_POST_SELECT =
  `${BLOG_LIST_SELECT},content,landing_blog_post_authors(display_order,landing_team(name,nick)),` +
  'landing_blog_post_episodes(display_order,landing_show_episodes(' +
  'id,slug,title,youtube_id,thumbnail_url,duration_seconds,published_at,season,episode_number,status),' +
  'landing_podcast_episodes(' +
  'id,slug,title,spotify_episode_id,audio_platform,audio_show_id,thumbnail_url,duration_seconds,published_at,season,episode_number,audio_url,audio_image_url,description,audio_description,chapters,status))';

/**
 * La boutique (docs/BOUTIQUE.md, lot 3), telle que la clé anonyme la voit :
 * deux fiches publiées et un brouillon que le filtre `status=eq.published`
 * doit écarter. Le t-shirt a une taille épuisée et une presque épuisée.
 */
export const shopVariantId = (n: number) => `00000000-0000-4000-b000-${String(n).padStart(12, '0')}`;

type StubShopProduct = {
  id: string;
  slug: string;
  name: string;
  price_cents: number;
  status: 'draft' | 'published';
  description: unknown;
  seo_description: string | null;
  updated_at: string;
  shop_product_images: { url: string; alt: string; width: number; height: number; display_order: number }[];
  shop_variants: { id: string; label: string; stock: number; display_order: number }[];
};

export const SHOP_PRODUCTS: StubShopProduct[] = [
  {
    id: '00000000-0000-4000-c000-000000000001',
    slug: 'tshirt-e2e',
    name: 'T-shirt e2e',
    price_cents: 2500,
    status: 'published',
    description: {
      type: 'doc',
      content: [{ type: 'paragraph', content: [{ type: 'text', text: 'Coton bio, imprimé Popy.' }] }],
    },
    seo_description: null,
    updated_at: YEAR,
    shop_product_images: [
      { url: 'https://supabase.bento-pop.test/shop-media/products/t.webp', alt: 'Le t-shirt de face', width: 1600, height: 1600, display_order: 0 },
    ],
    shop_variants: [
      { id: shopVariantId(1), label: 'S', stock: 2, display_order: 0 },
      { id: shopVariantId(2), label: 'M', stock: 0, display_order: 1 },
    ],
  },
  {
    id: '00000000-0000-4000-c000-000000000002',
    slug: 'stickers-e2e',
    name: 'Stickers e2e',
    price_cents: 500,
    status: 'published',
    description: { type: 'doc', content: [] },
    seo_description: 'Six stickers Popy.',
    updated_at: YEAR,
    shop_product_images: [],
    shop_variants: [{ id: shopVariantId(3), label: 'Taille unique', stock: 10, display_order: 0 }],
  },
  {
    id: '00000000-0000-4000-c000-000000000003',
    slug: 'brouillon-e2e',
    name: 'Brouillon e2e',
    price_cents: 900,
    status: 'draft',
    description: { type: 'doc', content: [] },
    seo_description: null,
    updated_at: YEAR,
    shop_product_images: [],
    shop_variants: [{ id: shopVariantId(4), label: 'Taille unique', stock: 5, display_order: 0 }],
  },
];

const SHOP_SETTINGS = {
  is_open: true,
  shipping_fee_cents: 590,
  free_shipping_from_cents: 5000,
  shipping_delay_label: 'Expédié sous 5 jours ouvrés',
  pickup_cutoff_days: 3,
};

/** Un événement de retrait lointain : le filtre de date le laisse toujours passer. */
const PICKUP_EVENTS = [
  { id: '00000000-0000-4000-d000-000000000001', title: 'Convention e2e', date: '2099-06-01', place: 'Paris', stand: 'Stand 1' },
];

/** `eq.x`, `in.(a,b)` : les deux filtres que la boutique pose. */
function shopFilter(params: URLSearchParams, column: string): ((value: unknown) => boolean) | null {
  const raw = params.get(column);
  if (raw === null) return null;
  if (raw.startsWith('eq.')) return (value) => String(value) === raw.slice(3);
  const list = raw.match(/^in\.\((.*)\)$/)?.[1];
  if (list !== undefined) {
    const values = new Set(list.split(',').map((v) => v.replace(/^"|"$/g, '')));
    return (value) => values.has(String(value));
  }
  return () => false;
}

/** Les lectures de la boutique, ou `null` si la route n'en est pas une. */
function shopResponse(url: URL): { status: number; body: unknown } | null {
  const select = url.searchParams.get('select') ?? '';
  if (url.pathname === '/rest/v1/shop_settings') {
    return { status: 200, body: [SHOP_SETTINGS] };
  }
  if (url.pathname === '/rest/v1/shop_products') {
    const status = shopFilter(url.searchParams, 'status');
    const slug = shopFilter(url.searchParams, 'slug');
    let rows = SHOP_PRODUCTS.filter((p) => (!status || status(p.status)) && (!slug || slug(p.slug)));
    const limit = Number(url.searchParams.get('limit') ?? Number.NaN);
    if (Number.isFinite(limit)) rows = rows.slice(0, limit);
    // Seules les colonnes demandées, comme PostgREST : une colonne oubliée dans
    // le `select` se voit à l'écran au lieu de passer inaperçue.
    const columns = select.replace(/\([^)]*\)/g, '').split(',').filter(Boolean);
    return {
      status: 200,
      body: rows.map((p) => Object.fromEntries(columns.map((c) => [c, p[c as keyof StubShopProduct]]))),
    };
  }
  if (url.pathname === '/rest/v1/shop_variants' && select.includes('shop_products!inner')) {
    const id = shopFilter(url.searchParams, 'id');
    const rows = SHOP_PRODUCTS.filter((p) => p.status === 'published').flatMap((p) =>
      p.shop_variants
        .filter((v) => !id || id(v.id))
        .map((v) => ({
          id: v.id,
          label: v.label,
          stock: v.stock,
          shop_products: {
            id: p.id,
            slug: p.slug,
            name: p.name,
            price_cents: p.price_cents,
            shop_product_images: p.shop_product_images,
          },
        })),
    );
    return { status: 200, body: rows };
  }
  if (url.pathname === '/rest/v1/landing_events' && select === 'id,title,date,place,stand') {
    return { status: 200, body: url.searchParams.get('shop_pickup') === 'eq.true' ? PICKUP_EVENTS : [] };
  }
  return null;
}

type StubItem = {
  id: string;
  title: string;
  subtitle: string | null;
  year: number | null;
  image_url: string | null;
  image_credit: string | null;
};

type StubUser = {
  pseudo: string;
  display_name: string | null;
  /** `member` par défaut ; `editorial` pour un bento composé par l'équipe. */
  kind?: string;
  /**
   * « Apparaître dans la recherche », chantier 20. Absent, comme avant sa
   * migration : la landing le lit alors allumé.
   */
  searchable?: boolean;
  /** Le Popy choisi, chantier 21. Absent : celui du pseudo. */
  avatar?: string | null;
  /** Le tampon d'invité, chantier 35. Absent : pas de tampon. */
  guest_badge_at?: string | null;
  /**
   * Objet tant que `bentos_user_id_key` existe, TABLEAU dès qu'elle est
   * levée : PostgREST choisit la forme d'après les contraintes, et le change
   * même pour un compte qui n'a qu'un bento. Les deux formes sont donc
   * représentées ici, parce que la landing doit traverser la migration sans
   * rien changer (chantier 16, §4.3 de la spéc).
   */
  bentos: StubBento | StubBento[] | null;
};

type StubBento = {
  id: string;
  slug: string;
  is_primary: boolean;
  /** Nul pour un bento libre ; le bouchon le pose s'il manque. */
  edition_id?: number | null;
  published_at: string;
  is_featured: boolean;
  bento_items: { category_id: number; items: StubItem | null; bento_whys?: { body: string } | null }[];
};

const item = (id: string, title: string, extra: Partial<StubItem> = {}): StubItem => ({
  id,
  title,
  subtitle: null,
  year: null,
  image_url: null,
  image_credit: null,
  ...extra,
});

/** Six cases complètes, titres distinctifs pour les assertions. */
const fullItems = [
  { category_id: 1, items: item('it-film', 'Interstellar', { year: 2014, subtitle: '2014' }) },
  { category_id: 2, items: item('it-serie', 'Severance') },
  { category_id: 3, items: item('it-artiste', 'Orelsan') },
  { category_id: 4, items: item('it-chanson', 'La Quete') },
  { category_id: 5, items: item('it-crea', 'Squeezie') },
  { category_id: 6, items: item('it-lieu', 'Japan Expo') },
];

/**
 * Jeu de données. La casse stockée de `Keremasan` est volontairement
 * différente de celle qu'on demandera dans l'URL : c'est ce qui permet de
 * vérifier la redirection canonique.
 */
export const USERS: StubUser[] = [
  {
    pseudo: 'Keremasan',
    display_name: 'Clement',
    bentos: {
      id: bentoId(1),
      slug: 'mon-bento',
      is_primary: true,
      published_at: YEAR,
      is_featured: true,
      bento_items: fullItems,
    },
  },
  {
    pseudo: 'buyt.k',
    display_name: null,
    bentos: {
      id: bentoId(2),
      slug: 'mon-bento',
      is_primary: true,
      published_at: YEAR,
      is_featured: false,
      bento_items: fullItems,
    },
  },
  {
    // Un item rejeté après publication : la policy laisse passer la ligne
    // de liaison mais masque l'item. Le visiteur reçoit `items: null`.
    pseudo: 'rejete',
    display_name: null,
    bentos: {
      id: bentoId(3),
      slug: 'mon-bento',
      is_primary: true,
      published_at: YEAR,
      is_featured: false,
      bento_items: [...fullItems.slice(0, 5), { category_id: 6, items: null }],
    },
  },
  {
    // Bento invité : composé par l'équipe pour un créateur rencontré hors de
    // l'app, et **aussi** mis en avant, ce qui est le cas courant. Sert à
    // vérifier que la pastille « Invité » l'emporte sur « À la une » : c'est
    // la seule information que le visiteur ne peut déduire d'aucune autre.
    pseudo: 'invite',
    display_name: 'Créateur Invité',
    kind: 'editorial',
    // Chantier 35 : la base pose le tampon à la naissance d'un profil invité.
    guest_badge_at: YEAR,
    bentos: { id: bentoId(6), slug: 'mon-bento', is_primary: true, published_at: YEAR, is_featured: true, bento_items: fullItems },
  },
  {
    // Réservé au test de redirection canonique : aucun autre test ne doit
    // demander ce pseudo, sous quelque casse que ce soit. Sur un système
    // de fichiers insensible à la casse (macOS), le cache ISR de Next ne
    // distingue pas `/u/MaJuScUlE` de `/u/majuscule` : deux tests visant
    // le même pseudo à des casses différentes se contamineraient.
    pseudo: 'majuscule',
    display_name: null,
    bentos: { id: bentoId(4), slug: 'mon-bento', is_primary: true, published_at: YEAR, is_featured: false, bento_items: fullItems },
  },
  {
    // Deux bentos publiés, rendus en TABLEAU : c'est la forme que prend la
    // relation une fois `bentos_user_id_key` levée. Sert à vérifier que le
    // principal reste à `/u/deuxbentos` et que le second a sa propre adresse.
    pseudo: 'deuxbentos',
    display_name: null,
    bentos: [
      {
        id: bentoId(7),
        slug: 'hebdo-38',
        is_primary: false,
        published_at: '2026-02-01T10:00:00.000Z',
        is_featured: false,
        bento_items: fullItems,
      },
      {
        id: bentoId(8),
        slug: 'mon-bento',
        is_primary: true,
        published_at: YEAR,
        is_featured: false,
        bento_items: fullItems,
      },
    ],
  },
  {
    // Mis en avant par l'équipe, mais retiré de la recherche par son
    // propriétaire : `noindex`, et absent du sitemap (chantier 20, D7).
    pseudo: 'retire.recherche',
    display_name: null,
    searchable: false,
    bentos: { id: bentoId(9), slug: 'mon-bento', is_primary: true, published_at: YEAR, is_featured: true, bento_items: fullItems },
  },
  {
    // Réservé au test du repli d'avant la migration du chantier 20 : la page
    // doit se rendre quand la base ne connaît pas encore `searchable`. Jamais
    // demandé ailleurs, pour que le cache ISR ne serve pas un rendu antérieur.
    pseudo: 'avant.vingt',
    display_name: null,
    bentos: { id: bentoId(10), slug: 'mon-bento', is_primary: true, published_at: YEAR, is_featured: false, bento_items: fullItems },
  },
  {
    // Chantier 12 : deux cases expliquées, en objet comme PostgREST rend un
    // un-à-un, que la page doit montrer sous la boîte.
    pseudo: 'avec.pourquoi',
    display_name: null,
    bentos: {
      id: bentoId(18),
      slug: 'mon-bento',
      is_primary: true,
      published_at: YEAR,
      is_featured: false,
      bento_items: fullItems.map((row) =>
        row.category_id === 1
          ? { ...row, bento_whys: { body: 'Le premier film vu au cinéma avec mon père.' } }
          : row.category_id === 4
            ? { ...row, bento_whys: { body: 'Le refrain de mes vacances 🎶' } }
            : row,
      ),
    },
  },
  {
    // Réservé au test du repli d'avant la migration du chantier 12 : la base
    // ne connaît pas `bento_whys`, la page doit se rendre comme avant.
    pseudo: 'avant.douze',
    display_name: null,
    bentos: { id: bentoId(19), slug: 'mon-bento', is_primary: true, published_at: YEAR, is_featured: false, bento_items: fullItems },
  },
  {
    // Réservé au test du repli d'avant la migration du chantier 23 : la base
    // ne connaît pas `follow_summary`, la page doit se rendre comme avant.
    // Ses abonnés ne se liraient qu'après.
    pseudo: 'avant.vingttrois',
    display_name: null,
    bentos: { id: bentoId(20), slug: 'mon-bento', is_primary: true, published_at: YEAR, is_featured: false, bento_items: fullItems },
  },
  {
    // Chantier 21 : un Popy choisi, que la page doit montrer à la place de
    // celui que tire son pseudo.
    pseudo: 'popy.choisi',
    display_name: null,
    avatar: 'diable',
    bentos: { id: bentoId(11), slug: 'mon-bento', is_primary: true, published_at: YEAR, is_featured: false, bento_items: fullItems },
  },
  {
    // Chantier 21 : le compte qui portait `ancien.nom`, sous un pseudo à
    // majuscules, pour que la redirection mène à la forme canonique.
    pseudo: 'Nouveau.Nom',
    display_name: null,
    bentos: [
      { id: bentoId(12), slug: 'mon-bento', is_primary: true, published_at: YEAR, is_featured: false, bento_items: fullItems },
      { id: bentoId(13), slug: 'hebdo-1', is_primary: false, published_at: '2026-06-01T10:00:00.000Z', is_featured: false, bento_items: fullItems },
    ],
  },
  {
    // Chantier 21 : un principal et deux autres, publiés avant et après lui,
    // pour l'ordre de la liste sous la page.
    pseudo: 'troisbentos',
    display_name: null,
    bentos: [
      { id: bentoId(14), slug: 'ancien-hebdo', is_primary: false, published_at: '2026-02-01T10:00:00.000Z', is_featured: false, bento_items: fullItems },
      { id: bentoId(15), slug: 'mon-bento', is_primary: true, published_at: YEAR, is_featured: false, bento_items: fullItems },
      { id: bentoId(16), slug: 'hebdo-recent', is_primary: false, published_at: '2026-09-01T10:00:00.000Z', is_featured: false, bento_items: fullItems },
    ],
  },
  {
    // Réservé au test du repli d'avant la migration du chantier 21, comme
    // `avant.vingt` pour celle du 20. Mis en avant et retiré de la recherche :
    // le repli doit garder `searchable`, que la base connaît déjà, et la page
    // rester en `noindex`.
    pseudo: 'avant.vingtetun',
    display_name: null,
    searchable: false,
    bentos: { id: bentoId(17), slug: 'mon-bento', is_primary: true, published_at: YEAR, is_featured: true, bento_items: fullItems },
  },
  {
    // Profil existant sans bento publié : `bentos_read_published` renvoie
    // `null`, comme pour un bento qui n'existe pas encore.
    pseudo: 'brouillon',
    display_name: 'En cours',
    bentos: null,
  },
  {
    // Réservé au test du repli d'avant la migration du chantier 25 : la base
    // ne connaît pas `social_links`, la page doit se rendre comme avant. Ses
    // réseaux ne se liraient qu'après. En fin de liste, et à lui seul : une
    // page déjà rendue reste en cache, et un autre test l'aurait rendue avec
    // ses liens.
    pseudo: 'avant.vingtcinq',
    display_name: null,
    bentos: { id: bentoId(21), slug: 'mon-bento', is_primary: true, published_at: YEAR, is_featured: false, bento_items: fullItems },
  },
  {
    // Réservé au test du repli d'avant la migration du chantier 27 : la base
    // ne connaît pas `account_achievements_of`, la page doit se rendre comme
    // avant. En fin de liste et à lui seul, pour la raison de
    // `avant.vingtcinq`.
    pseudo: 'avant.vingtsept',
    display_name: null,
    bentos: { id: bentoId(22), slug: 'mon-bento', is_primary: true, published_at: YEAR, is_featured: false, bento_items: fullItems },
  },
  {
    // Chantier 35 : un invité qui a réclamé son profil. Membre désormais, sans
    // l'étiquette « Invité », mais il garde le tampon. Mis en avant, pour
    // vérifier que « À la une » revient avec la réclamation.
    pseudo: 'reclame',
    display_name: 'Créatrice Réclamée',
    guest_badge_at: YEAR,
    bentos: { id: bentoId(23), slug: 'mon-bento', is_primary: true, published_at: YEAR, is_featured: true, bento_items: fullItems },
  },
  {
    // Réservé au test du repli d'avant la migration du chantier 35 : la base
    // ne connaît pas `guest_badge_at`, la page doit se rendre comme avant,
    // sans tampon. En fin de liste et à lui seul, pour la raison de
    // `avant.vingtcinq`.
    pseudo: 'avant.trentecinq',
    display_name: null,
    guest_badge_at: YEAR,
    bentos: { id: bentoId(24), slug: 'mon-bento', is_primary: true, published_at: YEAR, is_featured: false, bento_items: fullItems },
  },
  {
    // Réservé au test du repli d'avant la migration du chantier 42 : la base
    // ne connaît pas `achievement_catalogue`, les succès se montrent comme
    // avant. En fin de liste et à lui seul, pour la raison de
    // `avant.vingtcinq`.
    pseudo: 'avant.quarantedeux',
    display_name: null,
    bentos: { id: bentoId(25), slug: 'mon-bento', is_primary: true, published_at: YEAR, is_featured: false, bento_items: fullItems },
  },
  {
    // Réservé au test du repli d'avant la migration du chantier 43 : la base
    // ne connaît pas `collection_catalogue`, la page doit se rendre comme
    // avant, sans « Sa collection » ni la phrase des vignettes. En fin de
    // liste et à lui seul, pour la raison de `avant.vingtcinq`.
    pseudo: 'avant.quarantehuit',
    display_name: null,
    bentos: { id: bentoId(26), slug: 'mon-bento', is_primary: true, published_at: YEAR, is_featured: false, bento_items: fullItems },
  },
];

/**
 * Les anciens pseudos, chantier 21, tels que `resolve_pseudo` les rend : le
 * pseudo d'aujourd'hui du compte qui les a portés. `ancien.avant` sert au
 * repli d'avant la migration, que personne d'autre ne demande.
 */
const MOVED: Record<string, string> = {
  'ancien.nom': 'Nouveau.Nom',
  'ancien.avant': 'Nouveau.Nom',
};

/** Les bentos d'un compte, quelle que soit la forme rendue par PostgREST. */
function bentosOf(user: StubUser): StubBento[] {
  if (!user.bentos) return [];
  return Array.isArray(user.bentos) ? user.bentos : [user.bentos];
}

/** Reproduit la sémantique d'`ILIKE` : `%` quelconque, `_` un caractère. */
function ilikeMatches(pattern: string, value: string): boolean {
  const escaped = pattern.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const regex = new RegExp(`^${escaped.replace(/%/g, '.*').replace(/_/g, '.')}$`, 'i');
  return regex.test(value);
}

export function startStub(port: number): Promise<Server> {
  let requests = 0;
  /** Le chemin de chaque requête comptée, pour dire laquelle une page a faite en trop. */
  let paths: string[] = [];
  let failing = false;
  let before20 = false;
  let before21 = false;
  let before12 = false;
  let before23 = false;
  let before25 = false;
  let before27 = false;
  let before35 = false;
  let before42 = false;
  let before43 = false;
  /** Les comptes supprimés pendant un test (chantier 49), en minuscules. */
  const deleted = new Set<string>();
  const visitCalls: VisitCall[] = [];
  const episodeQueries: EpisodeQuery[] = [];
  const blogQueries: EpisodeQuery[] = [];

  const server = createServer((req, res) => {
    const url = new URL(req.url ?? '/', `http://127.0.0.1:${port}`);

    if (url.pathname === '/__stats') {
      return json(res, 200, { requests, paths });
    }
    if (url.pathname === '/__visits') {
      return json(res, 200, visitCalls);
    }
    if (url.pathname === '/__episodes') {
      return json(res, 200, episodeQueries);
    }
    if (url.pathname === '/__blog') {
      return json(res, 200, blogQueries);
    }
    if (url.pathname === '/__reset') {
      requests = 0;
      paths = [];
      failing = false;
      before20 = false;
      before21 = false;
      before12 = false;
      before23 = false;
      before25 = false;
      before27 = false;
      before35 = false;
      before42 = false;
      before43 = false;
      deleted.clear();
      visitCalls.length = 0;
      episodeQueries.length = 0;
      blogQueries.length = 0;
      return json(res, 200, { ok: true });
    }
    if (url.pathname === '/__supprime') {
      deleted.add((url.searchParams.get('pseudo') ?? '').toLowerCase());
      return json(res, 200, { ok: true });
    }
    if (url.pathname === '/__fail') {
      failing = true;
      return json(res, 200, { ok: true });
    }
    if (url.pathname === '/__avant-20') {
      before20 = true;
      return json(res, 200, { ok: true });
    }
    if (url.pathname === '/__avant-21') {
      before21 = true;
      return json(res, 200, { ok: true });
    }
    if (url.pathname === '/__avant-12') {
      before12 = true;
      return json(res, 200, { ok: true });
    }
    if (url.pathname === '/__avant-23') {
      before23 = true;
      return json(res, 200, { ok: true });
    }
    if (url.pathname === '/__avant-25') {
      before25 = true;
      return json(res, 200, { ok: true });
    }
    if (url.pathname === '/__avant-27') {
      before27 = true;
      return json(res, 200, { ok: true });
    }
    if (url.pathname === '/__avant-35') {
      before35 = true;
      return json(res, 200, { ok: true });
    }
    if (url.pathname === '/__avant-42') {
      before42 = true;
      return json(res, 200, { ok: true });
    }
    if (url.pathname === '/__avant-43') {
      before43 = true;
      return json(res, 200, { ok: true });
    }

    // La boutique, sur le Supabase de la landing (lot 3 de docs/BOUTIQUE.md).
    // Pas comptée non plus dans `requests`.
    const shop = shopResponse(url);
    if (shop) {
      if (failing) return json(res, 500, { message: 'stub en panne simulée' });
      return json(res, shop.status, shop.body);
    }

    // Les articles de `/api/blog` et `/api/blog/<slug>`, chantier 36. Les
    // pages du blog, qui demandent d'autres colonnes, restent sur leur repli.
    if (url.pathname === '/rest/v1/landing_blog_posts') {
      if (failing) return json(res, 500, { message: 'stub en panne simulée' });
      const select = url.searchParams.get('select');
      if (select !== BLOG_LIST_SELECT && select !== BLOG_POST_SELECT) {
        return json(res, 404, { message: 'route non bouchonnée', path: url.pathname });
      }
      const params: Record<string, string[]> = {};
      for (const [key, value] of url.searchParams) (params[key] ??= []).push(value);
      blogQueries.push({ table: 'landing_blog_posts', params });
      const slug = url.searchParams.get('slug')?.replace(/^eq\./, '');
      return json(res, 200, slug === undefined ? BLOG_POSTS : BLOG_POSTS.filter((p) => p.slug === slug));
    }

    // Le Supabase de la landing, branché sur le même bouchon depuis le
    // chantier 19. Ses lectures ne comptent pas dans `requests`, qui dit si
    // la base mobile a été interrogée. Seule la sélection de `/api/episodes`
    // a des données : les pages du catalogue, du site et des épisodes, qui
    // demandent d'autres colonnes, restent sur leur repli comme avant.
    if (url.pathname.startsWith('/rest/v1/landing_')) {
      if (failing) return json(res, 500, { message: 'stub en panne simulée' });
      // La pochette de l'émission, pour un podcast sans la sienne (chantier 37).
      if (
        url.pathname === '/rest/v1/landing_podcast_settings' &&
        url.searchParams.get('select') === 'image_url'
      ) {
        return json(res, 200, [{ image_url: 'https://cdn.bento-pop.test/emission.png' }]);
      }
      const expected = EPISODE_SELECTS[url.pathname];
      if (!expected || url.searchParams.get('select') !== expected) {
        return json(res, 404, { message: 'route non bouchonnée', path: url.pathname });
      }
      const params: Record<string, string[]> = {};
      for (const [key, value] of url.searchParams) (params[key] ??= []).push(value);
      episodeQueries.push({ table: url.pathname.slice('/rest/v1/'.length), params });
      return json(
        res,
        200,
        url.pathname === '/rest/v1/landing_show_episodes' ? SHOW_EPISODES : PODCAST_EPISODES,
      );
    }

    requests += 1;
    paths.push(url.pathname);

    if (failing) {
      return json(res, 500, { message: 'stub en panne simulée' });
    }

    // Avant la migration du chantier 12, PostgREST ne connaît pas la relation.
    if (before12 && /\bbento_whys\b/.test(url.searchParams.get('select') ?? '')) {
      return json(res, 400, {
        code: 'PGRST200',
        message: "Could not find a relationship between 'bento_items' and 'bento_whys' in the schema cache",
      });
    }
    // Avant la migration du chantier 20, PostgREST refuse la colonne inconnue.
    if (before20 && (url.searchParams.get('select') ?? '').includes('searchable')) {
      return json(res, 400, { code: '42703', message: 'column users.searchable does not exist' });
    }
    // Avant celle du chantier 21, de même, et sa fonction n'existe pas.
    if (before21 && /\bavatar\b/.test(url.searchParams.get('select') ?? '')) {
      return json(res, 400, { code: '42703', message: 'column users.avatar does not exist' });
    }
    // Avant celle du chantier 35, de même pour le tampon.
    if (before35 && /\bguest_badge_at\b/.test(url.searchParams.get('select') ?? '')) {
      return json(res, 400, { code: '42703', message: 'column users.guest_badge_at does not exist' });
    }
    if (before21 && url.pathname === '/rest/v1/rpc/resolve_pseudo') {
      return json(res, 404, { code: 'PGRST202', message: 'Could not find the function public.resolve_pseudo' });
    }

    if (url.pathname === '/rest/v1/users') {
      const filter = url.searchParams.get('pseudo') ?? '';
      const pattern = filter.startsWith('ilike.') ? filter.slice('ilike.'.length) : null;
      const rows = pattern
        ? USERS.filter((u) => ilikeMatches(pattern, u.pseudo) && !deleted.has(u.pseudo.toLowerCase()))
        : [];
      // Les colonnes des migrations ne reviennent que demandées, comme chez
      // PostgREST : sans ça, un repli qui perd `searchable` passerait inaperçu.
      const select = url.searchParams.get('select') ?? '';
      const projected = rows.map((row) => {
        // `id` existe depuis toujours : il revient comme les colonnes d'origine.
        const copy: Partial<StubUser> & { id: string } = { id: userId(USERS.indexOf(row) + 1), ...row };
        if (!/\bsearchable\b/.test(select)) delete copy.searchable;
        if (!/\bavatar\b/.test(select)) delete copy.avatar;
        if (!/\bguest_badge_at\b/.test(select)) delete copy.guest_badge_at;
        // `edition_id` revient toujours, nul pour un bento libre, comme chez
        // PostgREST : absent, la landing lisait chaque bento du bouchon comme
        // une édition sans cases, et dessinait une boîte vide depuis le
        // chantier 13, relevé au 12. Les pourquoi, eux, ne reviennent que
        // demandés.
        const withWhys = /\bbento_whys\b/.test(select);
        const shape = (b: StubBento): StubBento => ({
          ...b,
          edition_id: b.edition_id ?? null,
          bento_items: withWhys ? b.bento_items : b.bento_items.map(({ bento_whys: _, ...rest }) => rest),
        });
        if (copy.bentos) {
          copy.bentos = Array.isArray(copy.bentos) ? copy.bentos.map(shape) : shape(copy.bentos);
        }
        return copy;
      });
      return json(res, 200, projected);
    }

    if (url.pathname === '/rest/v1/bentos') {
      // Une ligne par BENTO, comme PostgREST, et non par personne : c'est ce
      // qui rendait la duplication de pseudos dans le sitemap structurellement
      // intestable avant le chantier 16.
      const featured = USERS.flatMap((u) => bentosOf(u))
        .filter((b) => b.is_featured && b.published_at)
        .map((b, i) => ({
          featured_order: i,
          slug: b.slug,
          is_primary: b.is_primary,
          users: (({ pseudo, searchable }) => ({ pseudo, searchable }))(
            USERS.find((u) => bentosOf(u).includes(b))!,
          ),
        }));
      return json(res, 200, featured);
    }

    // Les fonctions du chantier 8, appelées en POST avec leurs arguments en
    // JSON. Une fonction scalaire répond par sa valeur seule, `null` compris.
    if (url.pathname.startsWith('/rest/v1/rpc/')) {
      let raw = '';
      req.on('data', (chunk) => (raw += chunk));
      req.on('end', () => {
        const args = (raw ? JSON.parse(raw) : {}) as Partial<VisitCall>;
        const fn = url.pathname.slice('/rest/v1/rpc/'.length);
        if (fn === 'bento_visit_count') return json(res, 200, visitsOf(args.p_bento));
        if (fn === 'resolve_pseudo') {
          const asked = String((args as { p_pseudo?: string }).p_pseudo ?? '').toLowerCase();
          return json(res, 200, MOVED[asked] ?? null);
        }
        if (fn === 'record_bento_visit_web') {
          visitCalls.push(args as VisitCall);
          return json(res, 200, visitsOf(args.p_bento));
        }
        // Chantier 23 : une ligne par compte connu, aucune pour un autre ;
        // avant sa migration, PostgREST ne trouve pas la fonction.
        if (fn === 'follow_summary') {
          if (before23) {
            return json(res, 404, { code: 'PGRST202', message: 'Could not find the function public.follow_summary' });
          }
          const asked = String((args as { p_user?: string }).p_user ?? '');
          const user = USERS.find((_, i) => userId(i + 1) === asked);
          if (!user) return json(res, 200, []);
          const counts = FOLLOWS[user.pseudo.toLowerCase()] ?? { followers: 0, following: 0 };
          return json(res, 200, [{ ...counts, requests: null, my_status: null, approval: false }]);
        }
        // Chantier 25 : une ligne par compte qui a des liens montrés, aucune
        // sinon ; avant sa migration, PostgREST ne trouve pas la fonction.
        if (fn === 'social_links') {
          if (before25) {
            return json(res, 404, { code: 'PGRST202', message: 'Could not find the function public.social_links' });
          }
          const asked = String((args as { p_user?: string }).p_user ?? '');
          const user = USERS.find((_, i) => userId(i + 1) === asked);
          const links = user ? LINKS[user.pseudo.toLowerCase()] : undefined;
          return json(res, 200, links ? [{ ...links, visible: true }] : []);
        }
        // Chantier 27 : les succès d'un compte, aucun pour un autre ; avant
        // sa migration, PostgREST ne trouve pas la fonction.
        if (fn === 'account_achievements_of') {
          if (before27) {
            return json(res, 404, {
              code: 'PGRST202',
              message: 'Could not find the function public.account_achievements_of',
            });
          }
          const asked = String((args as { p_user?: string }).p_user ?? '');
          const user = USERS.find((_, i) => userId(i + 1) === asked);
          return json(res, 200, (user && ACHIEVEMENTS[user.pseudo.toLowerCase()]) ?? []);
        }
        // Chantier 42 : le catalogue des succès ; avant sa migration (et a
        // fortiori avant celle du 27), PostgREST ne trouve pas la fonction.
        if (fn === 'achievement_catalogue') {
          if (before27 || before42) {
            return json(res, 404, {
              code: 'PGRST202',
              message: 'Could not find the function public.achievement_catalogue',
            });
          }
          return json(res, 200, ACHIEVEMENT_CATALOGUE);
        }
        // Chantier 48 : le catalogue de la collection et ce que possède un
        // compte, deux fonctions du chantier 43 ; avant sa migration,
        // PostgREST ne les trouve pas.
        if (fn === 'collection_catalogue' || fn === 'account_collection_of') {
          if (before43) {
            return json(res, 404, { code: 'PGRST202', message: `Could not find the function public.${fn}` });
          }
          if (fn === 'collection_catalogue') return json(res, 200, COLLECTION_CATALOGUE);
          const asked = String((args as { p_user?: string }).p_user ?? '');
          const user = USERS.find((_, i) => userId(i + 1) === asked);
          return json(res, 200, (user && COLLECTIONS[user.pseudo.toLowerCase()]) ?? []);
        }
        if (fn === 'stand_screen') {
          const stand = STANDS[String((args as { p_key?: string }).p_key ?? '')];
          return json(res, 200, stand ? [stand] : []);
        }
        return json(res, 404, { message: 'fonction non bouchonnée', path: url.pathname });
      });
      return;
    }

    return json(res, 404, { message: 'route non bouchonnée', path: url.pathname });
  });

  return new Promise((resolve) => {
    server.listen(port, '127.0.0.1', () => resolve(server));
  });
}

function json(res: ServerResponse, status: number, body: unknown): void {
  const payload = JSON.stringify(body);
  res.writeHead(status, {
    'Content-Type': 'application/json',
    'Content-Length': Buffer.byteLength(payload),
  });
  res.end(payload);
}
