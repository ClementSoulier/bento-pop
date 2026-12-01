import assert from 'node:assert/strict';
import { test } from 'node:test';

import { isAllowedImageSource } from './image-source';

test('un fichier de Wikimedia Commons est accepté', () => {
  assert.equal(
    isAllowedImageSource(
      'https://upload.wikimedia.org/wikipedia/commons/thumb/a/ab/Affiche.jpg/500px-Affiche.jpg',
    ),
    true,
  );
});

test('toute autre adresse est refusée', () => {
  for (const raw of [
    'http://upload.wikimedia.org/wikipedia/commons/a/ab/Affiche.jpg',
    'https://upload.wikimedia.org:8443/wikipedia/commons/a/ab/Affiche.jpg',
    'https://user:pass@upload.wikimedia.org/wikipedia/commons/a/ab/Affiche.jpg',
    'https://upload.wikimedia.org.exemple.test/a.jpg',
    'https://exemple.test/upload.wikimedia.org/a.jpg',
    'http://169.254.169.254/latest/meta-data/',
    'http://localhost:8000/rest/v1/',
    'file:///etc/passwd',
    'pas une adresse',
    '',
  ]) {
    assert.equal(isAllowedImageSource(raw), false, raw);
  }
});
