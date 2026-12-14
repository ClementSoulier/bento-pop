import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { KeptImages, imageKey } from './kept';

const image = (n: number) => new Uint8Array([n]);

describe('KeptImages', () => {
  it('rend ce qu’on lui a donné, et rien d’autre', () => {
    const kept = new KeptImages(2);
    kept.set('a', image(1));
    assert.deepEqual(kept.get('a'), image(1));
    assert.equal(kept.get('b'), null);
  });

  it('ne dépasse jamais sa taille, et sort la moins demandée', () => {
    const kept = new KeptImages(2);
    kept.set('a', image(1));
    kept.set('b', image(2));
    kept.get('a');
    kept.set('c', image(3));
    assert.equal(kept.get('b'), null);
    assert.deepEqual(kept.get('a'), image(1));
    assert.deepEqual(kept.get('c'), image(3));
  });
});

describe('imageKey', () => {
  it('change dès que ce que l’image montre change', () => {
    const bento = { pseudo: 'keremasan', slots: { film: { title: 'Interstellar' } } };
    assert.equal(imageKey(bento), imageKey(structuredClone(bento)));
    assert.notEqual(imageKey(bento), imageKey({ ...bento, slots: { film: { title: 'Dune' } } }));
  });
});
