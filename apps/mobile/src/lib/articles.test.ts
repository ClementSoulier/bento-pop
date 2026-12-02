import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  ARTICLE_AUTHOR,
  ARTICLE_OPEN_HINT,
  articleAccessibilityLabel,
  articleActionLabel,
  articlesQueryOptions,
  httpsImageUrl,
  isArticleSlug,
  loadArticles,
  parseArticle,
  parseArticles,
} from './articles';
import {
  ARTICLE_SITE,
  articleDateLabel,
  articleMetaAccessibilityLabel,
  articleMetaLine,
  articlePublicUrl,
  articleQueryKey,
  articleQueryOptions,
  articleShareContent,
  authorNames,
  loadArticle,
  parseFullArticle,
} from './articles';

const LANDING = 'https://bento-pop.com';
const NOW = Date.parse('2026-12-02T12:00:00.000Z');

const raw = (over: Record<string, unknown> = {}) => ({
  id: 'post-1',
  slug: 'control-resonant-univers-lore',
  title: "Control Resonant : l'univers de Control sort de sa boîte",
  excerpt: 'Le chapô.',
  coverUrl: 'https://supabase.bento-pop.com/storage/v1/object/public/blog-media/covers/a.webp',
  coverAlt: 'Jesse Faden face au Bureau',
  category: { slug: 'jeux-video', name: 'Jeux vidéo' },
  publishedAt: '2026-11-30T07:00:00.000Z',
  readingMinutes: 4,
  ...over,
});

function fakeFetch(status: number, body: unknown) {
  const calls: { url: string; init?: RequestInit }[] = [];
  const fn = (async (url: string | URL | Request, init?: RequestInit) => {
    calls.push({ url: String(url), init });
    return new Response(JSON.stringify(body), {
      status,
      headers: { 'Content-Type': 'application/json' },
    });
  }) as typeof fetch;
  return { fn, calls };
}

describe('parseArticle', () => {
  it('garde un article complet, avec sa clé de liste, sa sorte et sa date en millisecondes', () => {
    assert.deepEqual(parseArticle(raw()), {
      key: 'article:post-1',
      kind: 'article',
      id: 'post-1',
      slug: 'control-resonant-univers-lore',
      title: "Control Resonant\u00a0: l'univers de Control sort de sa boîte",
      excerpt: 'Le chapô.',
      coverUrl: 'https://supabase.bento-pop.com/storage/v1/object/public/blog-media/covers/a.webp',
      coverAlt: 'Jesse Faden face au Bureau',
      category: { slug: 'jeux-video', name: 'Jeux vidéo' },
      publishedAt: '2026-11-30T07:00:00.000Z',
      publishedAtMs: Date.parse('2026-11-30T07:00:00.000Z'),
      readingMinutes: 4,
    });
  });

  it('écarte un article dont un champ requis manque ou ne se lit pas', () => {
    for (const over of [
      { id: '' },
      { id: 3 },
      { slug: 'Pas-Une-Adresse' },
      { slug: '../etc' },
      { title: '  ' },
      { publishedAt: null },
      { publishedAt: 'hier' },
    ]) {
      assert.equal(parseArticle(raw(over)), null, JSON.stringify(over));
    }
    for (const body of [null, 'article', 42, []]) assert.equal(parseArticle(body), null);
  });

  it('garde un article sans couverture en https, sans couverture (D12)', () => {
    for (const coverUrl of ['http://exemple.test/a.webp', 'javascript:alert(1)', '', null, 7]) {
      assert.equal(parseArticle(raw({ coverUrl }))?.coverUrl, null, String(coverUrl));
    }
  });

  it('lit un chapô, un texte alternatif ou une catégorie absents comme rien', () => {
    const article = parseArticle(raw({ excerpt: null, coverAlt: 3, category: { slug: 'x' } }));
    assert.equal(article?.excerpt, '');
    assert.equal(article?.coverAlt, '');
    assert.equal(article?.category, null);
    assert.equal(parseArticle(raw({ category: 'jeux-video' }))?.category, null);
  });

  it('donne au moins une minute de lecture, en entier', () => {
    assert.equal(parseArticle(raw({ readingMinutes: 0 }))?.readingMinutes, 1);
    assert.equal(parseArticle(raw({ readingMinutes: 'quatre' }))?.readingMinutes, 1);
    assert.equal(parseArticle(raw({ readingMinutes: 6.6 }))?.readingMinutes, 7);
  });
});

describe('parseArticles', () => {
  it('garde les articles valides, sans doublon, du plus récent au plus ancien', () => {
    const articles = parseArticles({
      articles: [
        raw({ id: 'b', publishedAt: '2026-11-27T07:00:00.000Z' }),
        raw({ id: 'invalide', title: '' }),
        raw({ id: 'c', publishedAt: '2026-11-30T13:27:16.123Z' }),
        raw({ id: 'a', publishedAt: '2026-11-27T07:00:00.000Z' }),
        raw({ id: 'c', publishedAt: '2026-11-30T13:27:16.123Z', title: 'Doublon' }),
      ],
    });
    assert.deepEqual(
      articles.map((a) => [a.id, a.title.slice(0, 7)]),
      [
        ['c', 'Control'],
        ['a', 'Control'],
        ['b', 'Control'],
      ],
    );
  });

  it('rend une liste vide pour une réponse qui n’en est pas une', () => {
    for (const body of [null, {}, { articles: 'non' }, [raw()], 'texte']) {
      assert.deepEqual(parseArticles(body), []);
    }
  });
});

describe('loadArticles', () => {
  it('demande la route de la landing, en JSON, et rend les articles valides', async () => {
    const { fn, calls } = fakeFetch(200, {
      articles: [raw(), raw({ id: 'post-2', slug: 'autre' })],
    });
    const articles = await loadArticles(fn, 'http://127.0.0.1:3236');
    assert.equal(calls[0]?.url, 'http://127.0.0.1:3236/api/blog');
    assert.equal((calls[0]?.init?.headers as Record<string, string>).Accept, 'application/json');
    assert.deepEqual(
      articles.map((a) => a.id),
      ['post-1', 'post-2'],
    );
  });

  it('lève sur une panne de la landing : l’écran la lira comme « aucun article »', async () => {
    const { fn } = fakeFetch(503, { error: 'Articles indisponibles' });
    await assert.rejects(loadArticles(fn, LANDING), /503/);
  });

  it('abandonne après le délai, sans réessai', async () => {
    const never = (async (_url: string | URL | Request, init?: RequestInit) =>
      new Promise<Response>((_, reject) => {
        init?.signal?.addEventListener('abort', () => reject(new Error('aborted')));
      })) as typeof fetch;
    const options = articlesQueryOptions(never, LANDING, 20);
    assert.equal(options.retry, false);
    await assert.rejects(
      options.queryFn({ signal: new AbortController().signal }),
      /Abandon après 20 ms/,
    );
  });
});

describe('adresses', () => {
  it('reconnaît les adresses d’articles du back-office', () => {
    assert.ok(isArticleSlug('thermometre-en-convention-tu-fonces-dabord-vers'));
    for (const slug of ['', 'A', 'a_b', 'a--b', '-a', 'a/b', 3, null, 'x'.repeat(201)]) {
      assert.equal(isArticleSlug(slug), false, String(slug));
    }
  });

  it('ne garde une image qu’en https', () => {
    assert.equal(
      httpsImageUrl('https://i.ytimg.com/vi/x/hqdefault.jpg'),
      'https://i.ytimg.com/vi/x/hqdefault.jpg',
    );
    for (const url of [
      'http://i.ytimg.com/a.jpg',
      'data:image/png;base64,AAAA',
      '//cdn/a.jpg',
      '',
      null,
    ]) {
      assert.equal(httpsImageUrl(url), null, String(url));
    }
  });
});

describe('libellés', () => {
  const article = parseArticle(raw())!;

  it('dit la sorte, le titre, la catégorie, la date et la durée de lecture (§5.1)', () => {
    assert.equal(
      articleAccessibilityLabel(article, NOW),
      "Article du blog : Control Resonant\u00a0: l'univers de Control sort de sa boîte, Jeux vidéo, il y a 2 jours, 4 minutes de lecture",
    );
  });

  it('se passe de la catégorie absente, et accorde une minute', () => {
    const short = parseArticle(raw({ category: null, readingMinutes: 1 }))!;
    assert.equal(
      articleAccessibilityLabel(short, NOW),
      "Article du blog : Control Resonant\u00a0: l'univers de Control sort de sa boîte, il y a 2 jours, 1 minute de lecture",
    );
  });

  it('écrit le pied de la carte, signe l’en-tête comme un épisode et dit où mène le tap', () => {
    assert.equal(articleActionLabel(article), 'Lire l’article · 4\u00a0min');
    assert.equal(ARTICLE_AUTHOR, 'Bento Pop - Le blog');
    assert.equal(ARTICLE_OPEN_HINT, 'S’ouvre dans l’app.');
  });
});

const episode = (over: Record<string, unknown> = {}) => ({
  kind: 'show',
  id: 'show-1',
  slug: 's2-e4',
  title: 'S2 · E4',
  publishedAt: '2026-11-20T18:00:00.000Z',
  season: 2,
  episodeNumber: 4,
  durationSeconds: 3600,
  thumbnailUrl: 'https://i.ytimg.com/vi/x/hqdefault.jpg',
  platform: 'youtube',
  openUrl: 'https://www.youtube.com/watch?v=dQw4w9WgXcQ',
  ...over,
});

const full = (over: Record<string, unknown> = {}) => ({
  article: {
    ...raw(),
    authors: [
      { name: 'Dark Hifus', nick: 'Le Captain' },
      { name: '  ', nick: 'sans nom' },
      { name: 'Elda', nick: null },
    ],
    content: {
      type: 'doc',
      content: [{ type: 'paragraph', content: [{ type: 'text', text: 'Corps.' }] }],
    },
    episodes: [episode(), episode(), episode({ id: 'mauvais', openUrl: 'https://evil.test/x' })],
    ...over,
  },
});

describe('parseFullArticle', () => {
  it('garde la carte, les auteurs nommés, le corps revalidé et les épisodes valides, sans doublon', () => {
    const article = parseFullArticle(full(), LANDING);
    assert.equal(article?.key, 'article:post-1');
    assert.deepEqual(article?.authors, [
      { name: 'Dark Hifus', nick: 'Le Captain' },
      { name: 'Elda', nick: '' },
    ]);
    assert.equal(article?.body[0]?.type, 'paragraph');
    assert.deepEqual(
      article?.episodes.map((e) => e.key),
      ['episode:show:show-1'],
    );
  });

  it('se passe d’auteurs, d’épisodes et de corps absents', () => {
    const article = parseFullArticle({ article: raw() }, LANDING);
    assert.deepEqual(article?.authors, []);
    assert.deepEqual(article?.episodes, []);
    assert.deepEqual(article?.body, [{ type: 'elsewhere' }]);
  });

  it('rend null pour une réponse sans article ou un article invalide', () => {
    assert.equal(parseFullArticle({}, LANDING), null);
    assert.equal(parseFullArticle({ article: raw({ slug: 'Pas Un Slug' }) }, LANDING), null);
    assert.equal(parseFullArticle(null, LANDING), null);
  });
});

describe('loadArticle', () => {
  it('demande l’article à la landing et le lit', async () => {
    const { fn, calls } = fakeFetch(200, full());
    const article = await loadArticle(fn, LANDING, 'control-resonant-univers-lore');
    assert.equal(calls[0]?.url, `${LANDING}/api/blog/control-resonant-univers-lore`);
    assert.equal(article?.title, "Control Resonant\u00a0: l'univers de Control sort de sa boîte");
  });

  it('rend null pour un article retiré (404), sans appel pour une adresse impossible', async () => {
    const gone = fakeFetch(404, { error: 'not_found' });
    assert.equal(await loadArticle(gone.fn, LANDING, 'retire'), null);
    const never = fakeFetch(200, full());
    assert.equal(await loadArticle(never.fn, LANDING, '../admin'), null);
    assert.equal(never.calls.length, 0);
  });

  it('lève sur une panne, que l’écran propose de réessayer', async () => {
    const { fn } = fakeFetch(503, { error: 'unavailable' });
    await assert.rejects(loadArticle(fn, LANDING, 'control-resonant'), /503/);
  });

  it('a sa clé de requête et son délai', async () => {
    const options = articleQueryOptions(fakeFetch(200, full()).fn, LANDING, 'a-b');
    assert.deepEqual(options.queryKey, articleQueryKey('a-b'));
    assert.deepEqual(options.queryKey, ['article', 'a-b']);
    assert.equal(options.retry, false);
    const slow = (async (_url: string | URL | Request, init?: RequestInit) =>
      new Promise((_, reject) => {
        init?.signal?.addEventListener('abort', () => reject(new Error('aborted')));
      })) as typeof fetch;
    const timed = articleQueryOptions(slow, LANDING, 'a-b', 20);
    await assert.rejects(timed.queryFn({ signal: new AbortController().signal }));
  });
});

describe('la ligne des auteurs', () => {
  it('nomme les auteurs, ou Bento Pop', () => {
    const a = (name: string) => ({ name, nick: '' });
    assert.equal(authorNames([]), 'Bento Pop');
    assert.equal(authorNames([a('Léa')]), 'Léa');
    assert.equal(authorNames([a('Léa'), a('Thomas')]), 'Léa et Thomas');
    assert.equal(authorNames([a('Léa'), a('Thomas'), a('Elda')]), 'Léa, Thomas et Elda');
  });

  it('date au jour, en court pour l’écran et en long pour le lecteur d’écran', () => {
    // À midi UTC : le même jour dans tous les fuseaux d'Europe et d'Amérique.
    assert.equal(articleDateLabel('2026-11-27T12:00:00.000Z'), '27\u00a0nov.\u00a02026');
    assert.equal(articleDateLabel('2026-02-03T12:00:00.000Z', true), '3\u00a0février\u00a02026');
    assert.equal(articleDateLabel('pas une date'), '');
  });

  it('écrit « Par … · date · durée » et sa version lue', () => {
    const article = {
      authors: [
        { name: 'Léa', nick: '' },
        { name: 'Thomas', nick: '' },
      ],
      publishedAt: '2026-11-27T12:00:00.000Z',
      readingMinutes: 4,
    };
    assert.equal(
      articleMetaLine(article),
      'Par Léa et Thomas · 27\u00a0nov.\u00a02026 · 4\u00a0min',
    );
    assert.equal(
      articleMetaAccessibilityLabel(article),
      'Par Léa et Thomas, le 27\u00a0novembre\u00a02026, 4 minutes de lecture',
    );
    assert.equal(
      articleMetaAccessibilityLabel({ ...article, authors: [], readingMinutes: 1 }),
      'Par Bento Pop, le 27\u00a0novembre\u00a02026, 1 minute de lecture',
    );
  });
});

describe('le partage', () => {
  it('donne l’adresse publique du site, même depuis une landing de recette (D14)', () => {
    assert.equal(ARTICLE_SITE, 'https://bento-pop.com');
    assert.equal(
      articlePublicUrl('control-resonant'),
      'https://bento-pop.com/blog/control-resonant',
    );
  });

  it('sépare titre et adresse sur iOS, les joint dans le message sur Android', () => {
    const article = { title: 'Control Resonant', slug: 'control-resonant' };
    assert.deepEqual(articleShareContent(article, 'ios'), {
      content: { message: 'Control Resonant', url: 'https://bento-pop.com/blog/control-resonant' },
    });
    assert.deepEqual(articleShareContent(article, 'android'), {
      content: {
        title: 'Control Resonant',
        message: 'Control Resonant\nhttps://bento-pop.com/blog/control-resonant',
      },
    });
  });
});
