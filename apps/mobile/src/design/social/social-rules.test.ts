import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { actionBarModel, type BentoSocial } from '@/lib/social';
import {
  BUTTON_ICON_ROOM,
  BUTTON_MD_FRAME,
  accountRowLabel,
  achievementColumns,
  buttonsStack,
  composerStacks,
  actionTexts,
  commentLabel,
  metaLine,
  profileStat,
  statLabel,
  whyLabel,
} from './social-rules';

const social = (over: Partial<BentoSocial> = {}): BentoSocial => ({
  likes: 3,
  liked: false,
  comments: 2,
  acceptsLikes: true,
  acceptsComments: true,
  ...over,
});

describe('la barre d’actions du design', () => {
  it('écrit les nombres, et rien sous un cœur à zéro', () => {
    const bar = actionBarModel(social(), { isOwn: false });
    assert.deepEqual(actionTexts(bar.heart, bar.bubble), { heart: '3', bubble: '2' });
    const empty = actionBarModel(social({ likes: 0, comments: 0 }), { isOwn: false });
    assert.deepEqual(actionTexts(empty.heart, empty.bubble), { heart: '', bubble: 'Commenter' });
  });

  it('garde les libellés lus du modèle, « J’aime, 0 » compris', () => {
    const empty = actionBarModel(social({ likes: 0, comments: 0 }), { isOwn: false });
    assert.equal(empty.heart?.accessibilityLabel, "J'aime, 0");
    assert.equal(empty.bubble?.accessibilityLabel, 'Commenter');
  });

  it('n’a rien à écrire pour ce que le propriétaire refuse', () => {
    const closed = actionBarModel(
      social({ likes: null, acceptsLikes: false, comments: null, acceptsComments: false }),
      { isOwn: false },
    );
    assert.deepEqual(actionTexts(closed.heart, closed.bubble), { heart: null, bubble: null });
  });

  // Une espace fine insécable, celle de `formatCount`.
  it('abrège les grands nombres comme aujourd’hui', () => {
    const bar = actionBarModel(social({ likes: 12_500, comments: 1_234 }), { isOwn: false });
    assert.deepEqual(actionTexts(bar.heart, bar.bubble), {
      heart: '12\u202fk',
      bubble: '1\u202f234',
    });
  });
});

describe('les lignes de méta', () => {
  it('joignent ce qui est là d’un point médian', () => {
    assert.equal(metaLine('Léa', 'il y a 4 semaines'), 'Léa · il y a 4 semaines');
    assert.equal(metaLine(null, 'il y a 1 min'), 'il y a 1 min');
    assert.equal(metaLine(' ', undefined), '');
  });
});

describe('les nombres d’un profil (D16)', () => {
  it('s’accordent au singulier jusqu’à 1', () => {
    assert.equal(statLabel('visits', 0), 'visite');
    assert.equal(statLabel('visits', 1), 'visite');
    assert.equal(statLabel('visits', 2), 'visites');
    assert.equal(statLabel('matches', 1), 'même goût');
    assert.equal(statLabel('matches', 3), 'mêmes goûts');
    assert.equal(statLabel('followers', 4), 'abonnés');
    assert.equal(statLabel('following', 1), 'abonnement');
  });

  it('se lisent en entier, même abrégés à l’écran', () => {
    assert.deepEqual(profileStat('followers', 12_500), {
      value: '12\u202fk',
      label: 'abonnés',
      accessibilityLabel: '12500 abonnés',
    });
  });
});

describe('ce que lit le lecteur d’écran', () => {
  it('une ligne de compte, l’item en commun avec sa catégorie', () => {
    assert.equal(
      accountRowLabel({
        handle: '@noxito',
        name: 'Noé',
        detail: 'Hans Zimmer',
        detailLabel: 'Artiste',
      }),
      '@noxito, Noé, Artiste : Hans Zimmer',
    );
    assert.equal(accountRowLabel({ handle: '@sam.joue', name: ' ' }), '@sam.joue');
  });

  it('un commentaire et un pourquoi, d’une traite', () => {
    assert.equal(
      commentLabel('@rosalie', 'il y a 4 jours', ' Paris, pour une fois. '),
      '@rosalie, il y a 4 jours : Paris, pour une fois.',
    );
    assert.equal(whyLabel('Film', 'Inception', 'Je le revois.'), 'Film, Inception : Je le revois.');
    assert.equal(whyLabel('Son', 'Billie Jean'), 'Son, Billie Jean');
  });
});

describe('rien ne se coupe au milieu d’un mot, aux grandes tailles', () => {
  it('garde trois colonnes de succès, ou moins quand le plus long mot ne tient plus', () => {
    // Le 17 Pro, 370 de large ; « Défricheur » mesure 63 à la taille par défaut.
    assert.equal(achievementColumns(370, 63), 3);
    assert.equal(achievementColumns(0, 63), 3);
    // Au-delà de 200 % sur le SE (343) : 126 ne tient plus en 109, mais en 167.
    assert.equal(achievementColumns(343, 126), 2);
    assert.equal(achievementColumns(343, 200), 1);
  });

  it('empile les deux boutons d’un profil quand l’un déborde de sa moitié', () => {
    const partager = (label: number) => label + BUTTON_MD_FRAME + BUTTON_ICON_ROOM;
    // 15 pt à 100 % : « Partager » vaut 64 ; 30 pt à 200 % : 128.
    assert.equal(buttonsStack(370, [partager(54), partager(64)]), false);
    assert.equal(buttonsStack(343, [partager(108), partager(128)]), true);
    assert.equal(buttonsStack(343, [partager(128)]), false);
  });

  it('passe « Envoyer » sous le champ quand « commentaire… » n’y tient plus', () => {
    assert.equal(composerStacks(370, 102, 100), false);
    assert.equal(composerStacks(343, 164, 200), true);
    assert.equal(composerStacks(0, 102, 100), false);
  });
});
