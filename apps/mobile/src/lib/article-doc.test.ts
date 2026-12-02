import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  groupDigits,
  headingAnchor,
  inlineText,
  parseArticleDoc,
  pollFooter,
  pollOptionAccessibilityLabel,
  pollPercentages,
  readPoll,
  safeHref,
  youtubeVideoId,
  type ArticleBlock,
} from './article-doc';

const doc = (...content: unknown[]) => ({ type: 'doc', content });
const text = (value: string, marks?: unknown[]) => ({
  type: 'text',
  text: value,
  ...(marks ? { marks } : {}),
});
const p = (...content: unknown[]) => ({ type: 'paragraph', content });
const NO_MARKS = { bold: false, italic: false, underline: false, strike: false };
const plain = (value: string) => ({ type: 'text', text: value, marks: NO_MARKS, href: null });

describe('parseArticleDoc', () => {
  it('rend un paragraphe, ses retours à la ligne, et oublie un paragraphe vide ou blanc', () => {
    assert.deepEqual(
      parseArticleDoc(doc(p(text('Un'), { type: 'hardBreak' }, text('deux')), p(), p(text('   ')))),
      [{ type: 'paragraph', content: [plain('Un'), { type: 'break' }, plain('deux')] }],
    );
  });

  it('lit les cinq marques ; une marque inconnue est oubliée, son texte reste', () => {
    const [block] = parseArticleDoc(
      doc(
        p(
          text('tout', [
            { type: 'bold' },
            { type: 'italic' },
            { type: 'underline' },
            { type: 'strike' },
            { type: 'link', attrs: { href: '/u/lea' } },
          ]),
          text('surligné', [{ type: 'highlight' }]),
        ),
      ),
    );
    assert.deepEqual(block, {
      type: 'paragraph',
      content: [
        {
          type: 'text',
          text: 'tout',
          marks: { bold: true, italic: true, underline: true, strike: true },
          href: '/u/lea',
        },
        plain('surligné'),
      ],
    });
  });

  it('garde le texte d’un lien refusé, sans lien', () => {
    const [block] = parseArticleDoc(
      doc(p(text('piège', [{ type: 'link', attrs: { href: 'javascript:alert(1)' } }]))),
    );
    assert.deepEqual(block, { type: 'paragraph', content: [plain('piège')] });
  });

  it('rend les intertitres 2 et 3 avec l’ancre du site ; un autre niveau passe en 2', () => {
    const blocks = parseArticleDoc(
      doc(
        { type: 'heading', attrs: { level: 2 }, content: [text('Le retour de Zelda')] },
        { type: 'heading', attrs: { level: 3 }, content: [text('Le retour de Zelda')] },
        { type: 'heading', attrs: { level: 4 }, content: [text('Où ?')] },
      ),
    );
    assert.deepEqual(
      blocks.map((b) => (b.type === 'heading' ? [b.level, b.anchor] : b.type)),
      [
        [2, 'le-retour-de-zelda'],
        [3, 'le-retour-de-zelda-2'],
        [2, 'ou'],
      ],
    );
  });

  it('compte l’ancre d’un intertitre vide, comme le site, sans le rendre', () => {
    const blocks = parseArticleDoc(
      doc(
        { type: 'heading', attrs: { level: 2 }, content: [] },
        { type: 'heading', attrs: { level: 2 }, content: [text('!!!')] },
      ),
    );
    assert.deepEqual(blocks, [
      { type: 'heading', level: 2, content: [plain('!!!')], anchor: 'section-2' },
    ]);
  });

  it('rend les listes, numéros de départ et imbrication compris', () => {
    const [list] = parseArticleDoc(
      doc({
        type: 'orderedList',
        attrs: { start: 3 },
        content: [
          { type: 'listItem', content: [p(text('trois'))] },
          {
            type: 'listItem',
            content: [
              p(text('quatre')),
              { type: 'bulletList', content: [{ type: 'listItem', content: [p(text('dedans'))] }] },
            ],
          },
        ],
      }),
    );
    assert.deepEqual(list, {
      type: 'list',
      ordered: true,
      start: 3,
      items: [
        [{ type: 'paragraph', content: [plain('trois')] }],
        [
          { type: 'paragraph', content: [plain('quatre')] },
          {
            type: 'list',
            ordered: false,
            start: 1,
            items: [[{ type: 'paragraph', content: [plain('dedans')] }]],
          },
        ],
      ],
    });
  });

  it('rend la citation, le filet, et oublie une citation vide', () => {
    assert.deepEqual(
      parseArticleDoc(
        doc(
          { type: 'blockquote', content: [p(text('Dit-il.'))] },
          { type: 'horizontalRule' },
          { type: 'blockquote', content: [p()] },
        ),
      ),
      [
        { type: 'quote', content: [{ type: 'paragraph', content: [plain('Dit-il.')] }] },
        { type: 'rule' },
      ],
    );
  });

  it('rend une image à son ratio, sa légende et son texte alternatif', () => {
    const [image] = parseArticleDoc(
      doc({
        type: 'image',
        attrs: {
          src: 'https://x.test/a.webp',
          alt: ' Jesse ',
          title: ' Le Bureau ',
          width: 1600,
          height: 900,
        },
      }),
    );
    assert.deepEqual(image, {
      type: 'image',
      src: 'https://x.test/a.webp',
      alt: 'Jesse',
      caption: 'Le Bureau',
      ratio: 1600 / 900,
    });
  });

  it('renvoie au site une image en http, et n’affiche rien d’une image sans adresse', () => {
    assert.deepEqual(
      parseArticleDoc(
        doc(
          { type: 'image', attrs: { src: 'http://x.test/a.webp', alt: 'a' } },
          { type: 'image', attrs: { src: 'pas une adresse', alt: 'b' } },
        ),
      ),
      [{ type: 'elsewhere' }],
    );
  });

  it('rend la vidéo YouTube en vignette, et rien d’une adresse inconnue', () => {
    assert.deepEqual(
      parseArticleDoc(
        doc(
          { type: 'youtube', attrs: { src: 'https://youtu.be/dQw4w9WgXcQ' } },
          { type: 'youtube', attrs: { src: 'https://vimeo.com/1' } },
        ),
      ),
      [
        {
          type: 'youtube',
          videoId: 'dQw4w9WgXcQ',
          thumbnailUrl: 'https://i.ytimg.com/vi/dQw4w9WgXcQ/hqdefault.jpg',
          watchUrl: 'https://www.youtube.com/watch?v=dQw4w9WgXcQ',
        },
      ],
    );
  });

  it('remplace un nœud inconnu par une seule ligne « sur le site », le reste se lit', () => {
    assert.deepEqual(
      parseArticleDoc(
        doc(p(text('avant')), { type: 'carousel' }, { type: 'table' }, p(text('après'))),
      ),
      [
        { type: 'paragraph', content: [plain('avant')] },
        { type: 'elsewhere' },
        { type: 'paragraph', content: [plain('après')] },
      ],
    );
  });

  it('garde un paragraphe dont un fragment est inconnu, et renvoie au site après lui', () => {
    assert.deepEqual(
      parseArticleDoc(doc(p(text('Salut '), { type: 'mention', attrs: { id: 1 } }))),
      [{ type: 'paragraph', content: [plain('Salut ')] }, { type: 'elsewhere' }],
    );
  });

  it('renvoie au site un élément de liste inconnu et ce qui dépasse la profondeur', () => {
    let deep: unknown = p(text('fond'));
    for (let i = 0; i < 12; i += 1) deep = { type: 'blockquote', content: [deep] };
    const blocks = parseArticleDoc(
      doc(
        {
          type: 'bulletList',
          content: [{ type: 'listItem', content: [p(text('a'))] }, { type: 'task' }],
        },
        deep,
      ),
    );
    assert.equal(blocks[0]?.type, 'list');
    assert.equal(blocks[1]?.type, 'elsewhere');
    const inner = (b: ArticleBlock | undefined): ArticleBlock | undefined =>
      b?.type === 'quote' ? inner(b.content[0]) : b;
    assert.equal(inner(blocks[2])?.type, 'elsewhere');
  });

  it('lit un document illisible comme un passage à lire sur le site, un document vide comme rien', () => {
    assert.deepEqual(parseArticleDoc(null), [{ type: 'elsewhere' }]);
    assert.deepEqual(parseArticleDoc({ type: 'paragraph' }), [{ type: 'elsewhere' }]);
    assert.deepEqual(parseArticleDoc({ type: 'doc' }), []);
  });

  it('donne le texte d’une suite de fragments', () => {
    const [block] = parseArticleDoc(doc(p(text('a'), { type: 'hardBreak' }, text('b'))));
    assert.equal(block?.type === 'paragraph' ? inlineText(block.content) : '', 'a\nb');
  });
});

describe('safeHref', () => {
  it('accepte http(s), mailto, un chemin du site et une ancre', () => {
    for (const href of [
      'https://a.test/x?y=1',
      'http://a.test',
      'mailto:hello@bento-pop.com',
      '/u/lea',
      '#plus-bas',
    ]) {
      assert.equal(safeHref(href), href);
    }
  });

  it('refuse le reste', () => {
    for (const href of [
      'javascript:alert(1)',
      'data:text/html,x',
      '//evil.test',
      '#',
      '',
      'ftp://a.test',
      42,
    ]) {
      assert.equal(safeHref(href), null, String(href));
    }
  });
});

describe('youtubeVideoId', () => {
  it('lit les formes d’adresse courantes', () => {
    for (const url of [
      'https://www.youtube.com/watch?v=dQw4w9WgXcQ',
      'https://m.youtube.com/watch?feature=share&v=dQw4w9WgXcQ',
      'https://youtu.be/dQw4w9WgXcQ?t=42',
      'https://www.youtube.com/shorts/dQw4w9WgXcQ',
      'https://www.youtube.com/embed/dQw4w9WgXcQ',
      'https://www.youtube-nocookie.com/embed/dQw4w9WgXcQ',
      'https://www.youtube.com/live/dQw4w9WgXcQ',
      'https://music.youtube.com/watch?v=dQw4w9WgXcQ',
    ]) {
      assert.equal(youtubeVideoId(url), 'dQw4w9WgXcQ', url);
    }
  });

  it('refuse un autre hôte ou un identifiant invalide', () => {
    for (const url of [
      'https://vimeo.com/123456',
      'https://youtube.com/watch?v=a',
      'https://youtube.com/channel/x',
      'youtu.be/dQw4w9WgXcQ',
      null,
    ]) {
      assert.equal(youtubeVideoId(url), null, String(url));
    }
  });
});

describe('headingAnchor', () => {
  it('fait l’ancre du site : sans accents ni apostrophes, en minuscules, numérotée au doublon', () => {
    const used = new Set<string>();
    assert.equal(headingAnchor('L’été de Zoé', used), 'lete-de-zoe');
    assert.equal(headingAnchor('L’été de Zoé', used), 'lete-de-zoe-2');
    assert.equal(headingAnchor('—', used), 'section');
    assert.equal(headingAnchor('a'.repeat(80), used), 'a'.repeat(60));
  });
});

describe('le sondage', () => {
  const attrs = {
    question: ' En convention, tu fonces d’abord vers… ? ',
    weekTag: 'Semaine 48',
    closedAt: '2026-11-30T19:00:00.000Z',
    total: 999,
    options: [
      { label: 'Le stand de goodies', votes: 46 },
      { label: 'Les dédicaces', votes: 33 },
      { label: 'Le food court', votes: 33 },
    ],
  };

  it('recalcule le total, les pourcentages au plus fort reste et l’option en tête', () => {
    const poll = readPoll(attrs);
    assert.equal(poll?.total, 112);
    assert.equal(poll?.question, 'En convention, tu fonces d’abord vers… ?');
    assert.deepEqual(
      poll?.options.map((o) => [o.percent, o.leading]),
      [
        [41, true],
        [30, false],
        [29, false],
      ],
    );
  });

  it('met les ex æquo en tête, personne sans vote', () => {
    const tie = readPoll({
      ...attrs,
      options: [
        { label: 'a', votes: 2 },
        { label: 'b', votes: 2 },
      ],
    });
    assert.deepEqual(
      tie?.options.map((o) => o.leading),
      [true, true],
    );
    const none = readPoll({
      ...attrs,
      options: [
        { label: 'a', votes: 0 },
        { label: 'b', votes: 0 },
      ],
    });
    assert.deepEqual(
      none?.options.map((o) => [o.percent, o.leading]),
      [
        [0, false],
        [0, false],
      ],
    );
  });

  it('écarte un sondage illisible, comme le site', () => {
    assert.equal(readPoll({ ...attrs, question: '' }), null);
    assert.equal(readPoll({ ...attrs, options: [{ label: 'seule', votes: 1 }] }), null);
    assert.equal(
      readPoll({
        ...attrs,
        options: [
          { label: 'a', votes: 1.5 },
          { label: 'b', votes: 1 },
        ],
      }),
      null,
    );
    assert.deepEqual(parseArticleDoc(doc({ type: 'poll', attrs: { question: 'x' } })), []);
  });

  it('fait 100 au plus fort reste', () => {
    assert.deepEqual(pollPercentages([1, 1, 1]), [34, 33, 33]);
    assert.deepEqual(pollPercentages([0, 0]), [0, 0]);
  });

  it('écrit les libellés : option lue, pied, milliers', () => {
    const poll = readPoll(attrs)!;
    assert.equal(
      pollOptionAccessibilityLabel(poll.options[0]!, 0),
      'A, Le stand de goodies : 41 %, 46 votes, en tête',
    );
    assert.equal(pollFooter(poll, '30 nov. 2026'), '112 votes · résultats arrêtés le 30 nov. 2026');
    assert.equal(pollFooter({ total: 1 }, ''), '1 vote');
    assert.equal(groupDigits(1234567), '1 234 567');
  });
});
