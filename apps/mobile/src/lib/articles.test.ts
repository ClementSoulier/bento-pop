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
      title: "Control Resonant : l'univers de Control sort de sa boîte",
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
      "Article du blog : Control Resonant : l'univers de Control sort de sa boîte, Jeux vidéo, il y a 2 jours, 4 minutes de lecture",
    );
  });

  it('se passe de la catégorie absente, et accorde une minute', () => {
    const short = parseArticle(raw({ category: null, readingMinutes: 1 }))!;
    assert.equal(
      articleAccessibilityLabel(short, NOW),
      "Article du blog : Control Resonant : l'univers de Control sort de sa boîte, il y a 2 jours, 1 minute de lecture",
    );
  });

  it('écrit le pied de la carte, signe l’en-tête comme un épisode et dit où mène le tap', () => {
    assert.equal(articleActionLabel(article), 'Lire l’article · 4 min');
    assert.equal(ARTICLE_AUTHOR, 'Bento Pop - Le blog');
    assert.equal(ARTICLE_OPEN_HINT, 'S’ouvre dans l’app.');
  });
});
