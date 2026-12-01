import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  SHARE_PLATE_WIDTH,
  shareHandleType,
  shareStampRoom,
} from '../bento/share-card-rules';
import { gasoekTextWidth } from '@/components/bento/gasoek-metrics';
import { GUEST_BADGE_LABEL } from '@/lib/guest-claim';
import { GUEST_LABEL, accountRowLabel, commentLabel, notificationRowLabel } from './social-rules';

/** Chantier 35, D23 : le lecteur d'écran dit le tampon juste après le pseudo. */
describe('le tampon, dit au lecteur d’écran', () => {
  it('a le même texte côté design et côté app', () => {
    assert.equal(GUEST_LABEL, GUEST_BADGE_LABEL);
  });

  it('suit le pseudo dans une ligne de compte, et rien sans tampon', () => {
    assert.equal(
      accountRowLabel({ handle: '@elda', name: 'Elda', guest: true }),
      '@elda, invité de Bento Pop, Elda',
    );
    assert.equal(accountRowLabel({ handle: '@elda', name: 'Elda' }), '@elda, Elda');
  });

  it('suit le pseudo dans un commentaire', () => {
    assert.equal(
      commentLabel('@elda', 'il y a 2 h', 'Superbe', true),
      '@elda, invité de Bento Pop, il y a 2 h : Superbe',
    );
  });

  it('suit le pseudo dans une notification', () => {
    assert.equal(
      notificationRowLabel([{ text: '@elda', strong: true, guest: true }, { text: ' a aimé ton bento' }], 'il y a 2 h'),
      '@elda, invité de Bento Pop, a aimé ton bento, il y a 2 h',
    );
  });
});

describe('le tampon sur l’image partagée', () => {
  it('garde sa place : le pseudo et lui tiennent sur la ligne', () => {
    const handle = '@un_pseudo_tres_long';
    const type = shareHandleType(handle, true);
    const width = gasoekTextWidth(handle.toLocaleUpperCase('fr'), type.fontSize, type.letterSpacing);
    assert.ok(width + shareStampRoom() <= SHARE_PLATE_WIDTH + 1, `${width} + ${shareStampRoom()}`);
  });

  it('ne change rien sans tampon', () => {
    assert.deepEqual(shareHandleType('@theo.pixel', false), shareHandleType('@theo.pixel'));
  });
});
