import assert from 'node:assert/strict';
import { test } from 'node:test';

import { EMPTY_PRODUCT_DOC, productDocFromText, productDocToText, validateProductDoc } from './description';

const p = (...content: unknown[]) => ({ type: 'paragraph', content });
const t = (text: string, marks?: unknown[]) => (marks ? { type: 'text', text, marks } : { type: 'text', text });

test('une description vide ou simple passe', () => {
  assert.equal(validateProductDoc(EMPTY_PRODUCT_DOC).ok, true);
  const doc = {
    type: 'doc',
    content: [
      p(t('T-shirt '), t('100 % coton', [{ type: 'bold' }]), { type: 'hardBreak' }, t('bio', [{ type: 'italic' }])),
      { type: 'bulletList', content: [{ type: 'listItem', content: [p(t('Lavage à 30 °C'))] }] },
      { type: 'orderedList', content: [{ type: 'listItem', content: [p(t('Guide des tailles'))] }] },
      p(t('Voir l’émission', [{ type: 'link', attrs: { href: '/emissions/s2-e1' } }])),
    ],
  };
  assert.deepEqual(validateProductDoc(doc), { ok: true, doc });
});

test('ce que le blog accepte mais pas une fiche est refusé', () => {
  for (const block of [
    { type: 'heading', attrs: { level: 2 }, content: [t('Titre')] },
    { type: 'blockquote', content: [p(t('Citation'))] },
    { type: 'image', attrs: { src: 'https://exemple.test/a.webp', alt: 'A' } },
    { type: 'youtube', attrs: { src: 'https://youtu.be/abcdefghijk' } },
    { type: 'horizontalRule' },
  ]) {
    const result = validateProductDoc({ type: 'doc', content: [block] });
    assert.equal(result.ok, false, block.type);
  }
  for (const mark of ['underline', 'strike', 'code']) {
    const result = validateProductDoc({ type: 'doc', content: [p(t('x', [{ type: mark }]))] });
    assert.equal(result.ok, false, mark);
  }
});

test('un lien dangereux est refusé avec un message clair', () => {
  const result = validateProductDoc({
    type: 'doc',
    content: [p(t('clic', [{ type: 'link', attrs: { href: 'javascript:alert(1)' } }]))],
  });
  assert.equal(result.ok, false);
  assert.match(result.ok ? '' : result.error, /Lien refusé/);
});

test('un document mal formé ou trop gros est refusé', () => {
  assert.equal(validateProductDoc(null).ok, false);
  assert.equal(validateProductDoc({ type: 'paragraph' }).ok, false);
  assert.equal(validateProductDoc({ type: 'doc', content: [{ type: 'doc' }] }).ok, false);
  assert.equal(validateProductDoc({ type: 'doc', content: [p({ type: 'text' })] }).ok, false);
  const big = { type: 'doc', content: [p(t('x'.repeat(60_000)))] };
  assert.equal(validateProductDoc(big).ok, false);
});

test('une description écrite par Claude devient un document permis, et se relit pareil', () => {
  const text = [
    'T-shirt **100 % coton** *bio*,\ncoupe droite.',
    '- Lavage à 30 °C\n- Voir [l’émission](/emissions/s2-e1)',
    '1. Choisis ta taille\n2. ***Vérifie*** le guide',
    '3 * 4 * 5 ne change rien.',
  ].join('\n\n');
  const doc = productDocFromText(text);
  assert.deepEqual(validateProductDoc(doc), { ok: true, doc });
  assert.deepEqual(doc.content?.map((n) => n.type), ['paragraph', 'bulletList', 'orderedList', 'paragraph']);
  assert.deepEqual(doc.content?.[0]?.content?.slice(0, 2), [t('T-shirt '), t('100 % coton', [{ type: 'bold' }])]);
  assert.equal(productDocToText(doc), text);
  assert.deepEqual(productDocFromText('  \n'), EMPTY_PRODUCT_DOC);
});

test('un lien dangereux écrit par Claude est refusé aussi', () => {
  assert.equal(validateProductDoc(productDocFromText('[clic](javascript:alert)')).ok, false);
});
