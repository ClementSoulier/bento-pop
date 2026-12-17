import assert from 'node:assert/strict';
import { test } from 'node:test';
import { validateBlogDoc, type BlogDoc, type BlogNode } from './document';
import { docToMarkdown, markdownToDoc, MarkdownError } from './markdown';

const text = (value: string, ...marks: string[]): BlogNode => ({
  type: 'text',
  text: value,
  ...(marks.length
    ? {
        marks: marks.map((m) =>
          m.startsWith('/') ? { type: 'link', attrs: { href: m } } : { type: m },
        ),
      }
    : {}),
});
const p = (...content: BlogNode[]): BlogNode => ({ type: 'paragraph', content });
const item = (...content: BlogNode[]): BlogNode => ({ type: 'listItem', content });
const doc = (...content: BlogNode[]): BlogDoc => ({ type: 'doc', content });
const blocksOf = (markdown: string) => markdownToDoc(markdown).content;

test('un article complet se relit à l’identique', () => {
  const full = doc(
    p(
      text('Un '),
      text('mot gras', 'bold'),
      text(', un '),
      text('lien', '/emissions/x'),
      text('.'),
    ),
    { type: 'heading', attrs: { level: 2 }, content: [text('C’est 100 % « vrai »')] },
    {
      type: 'bulletList',
      content: [
        item(p(text('une puce'))),
        item(p(text('une autre')), {
          type: 'orderedList',
          content: [item(p(text('un'))), item(p(text('deux')))],
        }),
      ],
    },
    {
      type: 'orderedList',
      attrs: { start: 4 },
      content: [item(p(text('quatre')), p(text('et sa suite')))],
    },
    { type: 'blockquote', content: [p(text('Une citation', 'italic')), p(text('en deux temps'))] },
    {
      type: 'image',
      attrs: { src: 'https://a.fr/i_(1).webp', alt: 'Une [photo]', title: 'Dit « oui » ou "non"' },
    },
    { type: 'youtube', attrs: { src: 'https://youtu.be/dQw4w9WgXcQ' } },
    { type: 'poll', attrs: { weekId: '33fc5f49-ba4f-449a-85c1-85e0b7101120' } },
    { type: 'horizontalRule' },
    { type: 'heading', attrs: { level: 3 }, content: [text('Fin')] },
    p(text('Première ligne'), { type: 'hardBreak' }, text('et la seconde', 'underline', 'strike')),
  );
  assert.deepEqual(markdownToDoc(docToMarkdown(full)), full);
});

test('un texte qui ressemble à du Markdown reste du texte', () => {
  for (const value of [
    '# pas un titre',
    '- pas une liste',
    '1. pas une liste',
    '> pas une citation',
    '---',
    '2 * 3 * 4',
    'a**b**c',
    '_souligné_ et snake_case',
    '[note] (voir)',
    '[x](y)',
    '![x](y)',
    'un `mot`',
    '~~non~~',
    '<b>non</b>',
    '<3 et 5 < 6',
    'C:\\dossier\\*',
    '[[sondage 12]]',
    '| a | b |',
    'https://youtu.be/dQw4w9WgXcQ',
    '+1',
    '***',
  ]) {
    assert.deepEqual(markdownToDoc(docToMarkdown(doc(p(text(value))))), doc(p(text(value))), value);
  }
});

test('les mises en forme qui se touchent ou se chevauchent se relisent', () => {
  for (const content of [
    [text('gras', 'bold'), text('italique', 'italic')],
    [text('gras', 'bold'), text('les deux', 'bold', 'italic'), text('italique', 'italic')],
    [text('mot', 'italic'), text('mot', 'bold', 'italic')],
    [text('Bravo !'), text('ici', '/x')],
    [text('2*3', 'bold')],
  ]) {
    assert.deepEqual(markdownToDoc(docToMarkdown(doc(p(...content)))), doc(p(...content)));
  }
  // L'espace au bord d'un mot gras sort du gras.
  assert.equal(docToMarkdown(doc(p(text('gras ', 'bold'), text('puis')))), '**gras** puis');
});

test('deux listes du même genre qui se suivent restent deux listes', () => {
  const list: BlogNode = { type: 'orderedList', content: [item(p(text('un')))] };
  assert.deepEqual(markdownToDoc(docToMarkdown(doc(list, p(), list))), doc(list, list));
});

test('les écritures courantes du Markdown passent', () => {
  assert.deepEqual(blocksOf('une ligne\nà la suite'), [p(text('une ligne à la suite'))]);
  assert.deepEqual(blocksOf('fin  \nsuite'), [
    p(text('fin'), { type: 'hardBreak' }, text('suite')),
  ]);
  assert.deepEqual(blocksOf('__gras__ et _italique_'), [
    p(text('gras', 'bold'), text(' et '), text('italique', 'italic')),
  ]);
  assert.deepEqual(blocksOf('## Titre ##'), [
    { type: 'heading', attrs: { level: 2 }, content: [text('Titre')] },
  ]);
  assert.deepEqual(blocksOf('Intro :\n- a\n\n- b'), [
    p(text('Intro :')),
    { type: 'bulletList', content: [item(p(text('a'))), item(p(text('b')))] },
  ]);
  assert.deepEqual(blocksOf(''), []);
});

test('ce que le blog ne sait pas montrer est refusé, jamais perdu en silence', () => {
  for (const markdown of [
    '```\ncode\n```',
    'du `code`',
    '| a | b |\n|---|---|',
    '<div>x</div>',
    'mot ![x](https://a.fr/i.png) mot',
  ]) {
    assert.throws(() => markdownToDoc(markdown), MarkdownError, markdown);
  }
  // Le reste tombe dans la validation de l'article.
  for (const markdown of [
    '# Titre 1',
    '[x](javascript:alert(1))',
    '![](https://a.fr/i.png)',
    '> ![x](https://a.fr/i.png)',
  ]) {
    assert.equal(validateBlogDoc(markdownToDoc(markdown)).ok, false, markdown);
  }
});
