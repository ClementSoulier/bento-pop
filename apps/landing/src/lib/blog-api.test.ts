import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  BLOG_API_LIMIT,
  isBlogSlug,
  toApiArticle,
  toApiArticleSummaries,
  toApiArticleSummary,
  type BlogPostRow,
  type BlogSummaryRow,
} from './blog-api';
import type { PodcastEpisodeRow, ShowEpisodeRow } from './episodes-api';

const NOW = Date.parse('2026-12-02T12:00:00.000Z');
const SITE = 'https://bento-pop.com';

const summaryRow = (over: Partial<BlogSummaryRow> = {}): BlogSummaryRow => ({
  id: 'post-1',
  slug: 'control-resonant-univers-lore',
  title: "Control Resonant : l'univers de Control sort de sa boîte",
  excerpt: 'Le chapô.',
  cover_url: 'https://supabase.bento-pop.com/storage/v1/object/public/blog-media/covers/a.webp',
  cover_alt: 'Jesse Faden face au Bureau',
  published_at: '2026-11-27T07:00:00+00:00',
  reading_minutes: 4,
  landing_blog_categories: { slug: 'jeux-video', name: 'Jeux vidéo' },
  ...over,
});

const show = (over: Partial<ShowEpisodeRow & { status: string }> = {}) => ({
  id: 'show-1',
  slug: 'il-reprend-les-generiques',
  title: 'Il reprend les génériques',
  youtube_id: 'dQw4w9WgXcQ',
  thumbnail_url: null,
  duration_seconds: 2530,
  published_at: '2026-10-20T16:00:00+00:00',
  season: 2,
  episode_number: 5,
  status: 'published',
  ...over,
});

const podcast = (over: Partial<PodcastEpisodeRow & { status: string }> = {}) => ({
  id: 'podcast-1',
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
  audio_url: null,
  audio_image_url: null,
  description: null,
  audio_description: null,
  chapters: [],
  status: 'published',
  ...over,
});

const DOC = {
  type: 'doc',
  content: [
    { type: 'heading', attrs: { level: 2 }, content: [{ type: 'text', text: 'Le Bureau' }] },
    {
      type: 'paragraph',
      content: [
        { type: 'text', text: 'Voir ' },
        { type: 'text', text: 'le profil', marks: [{ type: 'link', attrs: { href: '/u/lea' } }] },
      ],
    },
    { type: 'image', attrs: { src: 'http://exemple.test/a.webp', alt: 'Une image' } },
    { type: 'nouveauNoeud', attrs: { quoi: 'plus tard' } },
  ],
};

const postRow = (over: Partial<BlogPostRow> = {}): BlogPostRow => ({
  ...summaryRow(),
  content: DOC,
  landing_blog_post_authors: [
    { display_order: 1, landing_team: { name: 'Keremasan', nick: 'Le Monteur' } },
    { display_order: 0, landing_team: [{ name: 'Dark Hifus', nick: 'Le Captain' }] },
    { display_order: 2, landing_team: null },
  ],
  landing_blog_post_episodes: [
    { display_order: 1, landing_show_episodes: null, landing_podcast_episodes: podcast() },
    { display_order: 0, landing_show_episodes: show(), landing_podcast_episodes: null },
    {
      display_order: 2,
      landing_show_episodes: show({ id: 'show-brouillon', status: 'draft' }),
      landing_podcast_episodes: null,
    },
    {
      display_order: 3,
      landing_show_episodes: [show({ id: 'show-programme', published_at: '2026-12-24T16:00:00+00:00' })],
      landing_podcast_episodes: null,
    },
    {
      display_order: 4,
      landing_show_episodes: null,
      landing_podcast_episodes: podcast({ id: 'podcast-brouillon', status: 'draft' }),
    },
  ],
  ...over,
});

describe('toApiArticleSummary', () => {
  it('rend les champs de la carte, la date en UTC à la milliseconde', () => {
    assert.deepEqual(toApiArticleSummary(summaryRow(), NOW), {
      id: 'post-1',
      slug: 'control-resonant-univers-lore',
      title: "Control Resonant : l'univers de Control sort de sa boîte",
      excerpt: 'Le chapô.',
      coverUrl: 'https://supabase.bento-pop.com/storage/v1/object/public/blog-media/covers/a.webp',
      coverAlt: 'Jesse Faden face au Bureau',
      category: { slug: 'jeux-video', name: 'Jeux vidéo' },
      publishedAt: '2026-11-27T07:00:00.000Z',
      readingMinutes: 4,
    });
  });

  it('ne rend une couverture qu’en https', () => {
    for (const cover_url of ['http://exemple.test/a.webp', 'pas une adresse', '', '   ', null]) {
      assert.equal(toApiArticleSummary(summaryRow({ cover_url }), NOW)?.coverUrl, null, String(cover_url));
    }
  });

  it('remplace un chapô, un texte alternatif ou une catégorie absents', () => {
    const article = toApiArticleSummary(
      summaryRow({ excerpt: null, cover_alt: null, landing_blog_categories: null }),
      NOW,
    );
    assert.equal(article?.excerpt, '');
    assert.equal(article?.coverAlt, '');
    assert.equal(article?.category, null);
  });

  it('lit la catégorie qu’elle soit rendue seule ou en tableau', () => {
    const row = summaryRow({ landing_blog_categories: [{ slug: 'thermometre', name: 'Le Thermomètre' }] });
    assert.deepEqual(toApiArticleSummary(row, NOW)?.category, { slug: 'thermometre', name: 'Le Thermomètre' });
  });

  it('donne au moins une minute de lecture', () => {
    for (const reading_minutes of [0, -3, null, Number.NaN]) {
      assert.equal(toApiArticleSummary(summaryRow({ reading_minutes }), NOW)?.readingMinutes, 1);
    }
    assert.equal(toApiArticleSummary(summaryRow({ reading_minutes: 12 }), NOW)?.readingMinutes, 12);
  });

  it('écarte un article sans date, programmé, ou à la date illisible (D19)', () => {
    for (const published_at of [null, '2026-12-02T12:00:01+00:00', 'demain']) {
      assert.equal(toApiArticleSummary(summaryRow({ published_at }), NOW), null, String(published_at));
    }
    assert.ok(toApiArticleSummary(summaryRow({ published_at: '2026-12-02T12:00:00+00:00' }), NOW));
  });
});

describe('toApiArticleSummaries', () => {
  it('range du plus récent au plus ancien, l’identifiant à date égale, sans les écartés', () => {
    const list = toApiArticleSummaries(
      [
        summaryRow({ id: 'b', published_at: '2026-11-27T07:00:00+00:00' }),
        summaryRow({ id: 'sans-date', published_at: null }),
        summaryRow({ id: 'c', published_at: '2026-11-30T13:27:16.123456+00:00' }),
        summaryRow({ id: 'a', published_at: '2026-11-27T07:00:00+00:00' }),
        summaryRow({ id: 'programme', published_at: '2026-12-25T07:00:00+00:00' }),
      ],
      NOW,
    );
    assert.deepEqual(
      list.map((a) => a.id),
      ['c', 'a', 'b'],
    );
    assert.equal(list[0]?.publishedAt, '2026-11-30T13:27:16.123Z');
  });

  it(`n’en rend jamais plus de ${BLOG_API_LIMIT} (D11)`, () => {
    const rows = Array.from({ length: BLOG_API_LIMIT + 5 }, (_, i) =>
      summaryRow({ id: `post-${String(i).padStart(2, '0')}` }),
    );
    assert.equal(toApiArticleSummaries(rows, NOW).length, BLOG_API_LIMIT);
  });
});

describe('toApiArticle', () => {
  it('rend les auteurs dans l’ordre du back-office, sans membre disparu', () => {
    assert.deepEqual(toApiArticle(postRow(), NOW, SITE)?.authors, [
      { name: 'Dark Hifus', nick: 'Le Captain' },
      { name: 'Keremasan', nick: 'Le Monteur' },
    ]);
  });

  it('rend le document tel que rangé, nœud inconnu et image en http compris (D5)', () => {
    assert.deepEqual(toApiArticle(postRow(), NOW, SITE)?.content, DOC);
  });

  it('rend un document vide plutôt qu’un contenu qui n’en est pas un', () => {
    for (const content of [null, 'texte', { type: 'paragraph' }, []]) {
      assert.deepEqual(toApiArticle(postRow({ content }), NOW, SITE)?.content, { type: 'doc', content: [] });
    }
  });

  it('rend les épisodes liés au format de /api/episodes, sans brouillon ni programmé', () => {
    const episodes = toApiArticle(postRow(), NOW, SITE)?.episodes ?? [];
    assert.deepEqual(
      episodes.map((e) => [e.id, e.platform, e.openUrl]),
      [
        ['show-1', 'youtube', 'https://www.youtube.com/watch?v=dQw4w9WgXcQ'],
        ['podcast-1', 'site', 'https://bento-pop.com/podcasts/ambiance-tokyo-a-la-maison'],
      ],
    );
    assert.equal(episodes[0]?.publishedAt, '2026-10-20T16:00:00.000Z');
    assert.equal(episodes[0]?.thumbnailUrl, 'https://i.ytimg.com/vi/dQw4w9WgXcQ/hqdefault.jpg');
    assert.ok(episodes.every((e) => !('status' in e)), 'le statut ne sort pas de la route');
  });

  it('rend des listes vides quand l’article n’a ni auteur ni épisode', () => {
    const article = toApiArticle(
      postRow({ landing_blog_post_authors: null, landing_blog_post_episodes: [] }),
      NOW,
      SITE,
    );
    assert.deepEqual(article?.authors, []);
    assert.deepEqual(article?.episodes, []);
  });

  it('écarte un article sans date ou programmé, comme la liste', () => {
    assert.equal(toApiArticle(postRow({ published_at: null }), NOW, SITE), null);
    assert.equal(toApiArticle(postRow({ published_at: '2026-12-03T07:00:00+00:00' }), NOW, SITE), null);
  });
});

describe('isBlogSlug', () => {
  it('accepte les adresses du back-office', () => {
    for (const slug of ['control-resonant-univers-lore', 'thermometre-en-convention-tu-fonces-dabord-vers', 'a', '2026']) {
      assert.ok(isBlogSlug(slug), slug);
    }
  });

  it('refuse le reste sans interroger la base', () => {
    for (const slug of ['', 'Control', 'a_b', '-a', 'a-', 'a--b', 'a/b', 'été', 'a b', 'x'.repeat(201)]) {
      assert.equal(isBlogSlug(slug), false, slug);
    }
  });
});
