import assert from 'node:assert/strict';
import { test } from 'node:test';

import { EMPTY_PRODUCT_DOC, validateProductDoc } from './description';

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
