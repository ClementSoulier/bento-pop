import assert from 'node:assert/strict';
import { test } from 'node:test';

import { isOptimizableImage } from './images';

test('un hôte connu passe par l’optimiseur en https seulement', () => {
  assert.equal(isOptimizableImage('https://i.ytimg.com/vi/x/hqdefault.jpg'), true);
  // `remotePatterns` n'autorise que le https : en http, next/image lèverait une erreur.
  assert.equal(isOptimizableImage('http://i.ytimg.com/vi/x/hqdefault.jpg'), false);
});

test('assets locaux acceptés, hôte inconnu ou adresse illisible refusés', () => {
  assert.equal(isOptimizableImage('/_next/static/media/popy.png'), true);
  assert.equal(isOptimizableImage('https://exemple.test/a.png'), false);
  assert.equal(isOptimizableImage('pas une url'), false);
});

test('un hôte connu hors de ses chemins d’images retombe sur un <img> brut', () => {
  assert.equal(isOptimizableImage('https://image.tmdb.org/t/p/w500/affiche.jpg'), true);
  assert.equal(isOptimizableImage('https://image.tmdb.org/autre/chose.jpg'), false);
  assert.equal(
    isOptimizableImage('https://upload.wikimedia.org/wikipedia/commons/a/ab/Photo.jpg'),
    true,
  );
  assert.equal(isOptimizableImage('https://coverartarchive.org/release/0000/1-500.jpg'), true);
  assert.equal(isOptimizableImage('https://coverartarchive.org/api/doc'), false);
  assert.equal(
    isOptimizableImage('https://cdn-images.dzcdn.net/images/cover/abc/500x500-000000-80-0-0.jpg'),
    true,
  );
  assert.equal(
    isOptimizableImage('https://cdn-images.dzcdn.net/images/artist/abc/500x500-000000-80-0-0.jpg'),
    true,
  );
  assert.equal(isOptimizableImage('https://cdn-images.dzcdn.net/autre/chose.jpg'), false);
  assert.equal(
    isOptimizableImage(
      'https://shared.akamai.steamstatic.com/store_item_assets/steam/apps/1145360/library_600x900.jpg',
    ),
    true,
  );
  assert.equal(isOptimizableImage('https://shared.akamai.steamstatic.com/autre/chose.jpg'), false);
  assert.equal(isOptimizableImage('https://covers.openlibrary.org/b/id/12345-L.jpg'), true);
  assert.equal(isOptimizableImage('https://covers.openlibrary.org/a/olid/OL1A-M.jpg'), false);
  assert.equal(
    isOptimizableImage('https://www.nintendo.com/eu/media/images/11_square_images/jeu.jpg'),
    true,
  );
  assert.equal(isOptimizableImage('https://www.nintendo.com/fr-fr/jeux/'), false);
  assert.equal(
    isOptimizableImage('https://is1-ssl.mzstatic.com/image/thumb/Purple221/v4/a/b/c/512x512bb.jpg'),
    true,
  );
  assert.equal(
    isOptimizableImage('https://image.api.playstation.com/vulcan/img/rnd/202011/0713/a.png'),
    true,
  );
  assert.equal(isOptimizableImage('https://img.youtube.com/vi/x/0.jpg'), true);
});
