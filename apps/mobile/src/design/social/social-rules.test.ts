import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { actionBarModel, type BentoSocial } from '@/lib/social';
import {
  BUTTON_ICON_ROOM,
  BUTTON_MD_FRAME,
  accountRowLabel,
  achievementColumns,
  achievementLabelWidth,
  achievementColumnsCap,
  MEDAL_BAR_MIN,
  medalProgressShare,
  medalProgressWidth,
  buttonsStack,
  composerStacks,
  actionTexts,
  commentLabel,
  medallionDrawing,
  metaLine,
  notificationRowLabel,
  notificationTimeText,
  popyPickColumns,
  profileStat,
  replyIndent,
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
    // Une réponse dit à qui (chantier 62) ; le commentaire visé parti, rien que « réponse ».
    assert.equal(
      commentLabel('@theo.pixel', 'il y a 1 h', 'Oui', false, { to: '@mina.vhs' }),
      '@theo.pixel, il y a 1 h, en réponse à @mina.vhs : Oui',
    );
    assert.equal(commentLabel('@theo.pixel', null, 'Oui', false, {}), '@theo.pixel, réponse : Oui');
    assert.equal(whyLabel('Film', 'Inception', 'Je le revois.'), 'Film, Inception : Je le revois.');
    assert.equal(whyLabel('Son', 'Billie Jean'), 'Son, Billie Jean');
  });
});

describe('rien ne se coupe au milieu d’un mot, aux grandes tailles', () => {
  it('réduit le retrait d’une réponse dès 150 % de texte (chantier 62)', () => {
    assert.equal(replyIndent(1), 48);
    assert.equal(replyIndent(1.3), 48);
    assert.equal(replyIndent(1.5), 24);
    assert.equal(replyIndent(3.1), 24);
  });

  it('garde trois colonnes de succès, ou moins quand le plus long mot ne tient plus', () => {
    // Le 17 Pro, 370 de large ; « Défricheur » mesure 63 à la taille par défaut.
    assert.equal(achievementColumns(370, 63), 3);
    assert.equal(achievementColumns(0, 63), 3);
    // Au-delà de 200 % sur le SE (343) : 126 ne tient plus en 109, mais en 167.
    assert.equal(achievementColumns(343, 126), 2);
    assert.equal(achievementColumns(343, 200), 1);
  });

  it('deux médailles par rangée au plus dès 150 % (chantier 42)', () => {
    assert.equal(achievementColumnsCap(1), 3);
    assert.equal(achievementColumnsCap(1.35), 3);
    assert.equal(achievementColumnsCap(1.5), 2);
    assert.equal(achievementColumnsCap(2), 2);
  });

  it('la barre d’une médaille à débloquer, bornée de 0 à 1', () => {
    assert.equal(medalProgressShare({ value: 3, total: 5 }), 0.6);
    assert.equal(medalProgressShare({ value: 9, total: 5 }), 1);
    assert.equal(medalProgressShare({ value: -1, total: 5 }), 0);
    assert.equal(medalProgressShare({ value: 1, total: 0 }), null);
  });

  it('le nom d’une médaille garde 12 caractères, jamais moins que son plus long mot', () => {
    // 13 pt : 12 « 0 » de 0,572 em, 89,232.
    assert.equal(achievementLabelWidth(13, 0), 13 * 0.572 * 12);
    assert.equal(achievementLabelWidth(13, 60), 13 * 0.572 * 12);
    // « Commentateur » plus large que 12ch sous Android : sa largeur, arrondie au-dessus, plus 1.
    assert.equal(achievementLabelWidth(13, 92.4), 94);
    // À 200 %, les 12 caractères doublent ; un mot plus large garde la sienne.
    assert.equal(achievementLabelWidth(26, 170), 26 * 0.572 * 12);
    assert.equal(achievementLabelWidth(26, 184.8), 186);
  });

  it('la ligne de progression grandit avec le texte, jamais sous 96', () => {
    assert.equal(medalProgressWidth(1), 96);
    assert.equal(medalProgressWidth(0.8), 96);
    assert.equal(medalProgressWidth(1.35), 130);
    assert.equal(medalProgressWidth(2), 192);
    assert.equal(medalProgressWidth(Number.NaN), 96);
    assert.equal(MEDAL_BAR_MIN, 24);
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

  it('le choix de Popy garde trois colonnes, puis en perd plutôt que de couper un nom', () => {
    // 343 au SE : trois colonnes de 109, un disque de 84 y tient.
    assert.equal(popyPickColumns(343, 60), 3);
    assert.equal(popyPickColumns(370, 0), 3);
    assert.equal(popyPickColumns(0, 60), 3);
    // « surpris » au-delà de 200 % : plus large que sa colonne.
    assert.equal(popyPickColumns(343, 112), 2);
    assert.equal(popyPickColumns(343, 200), 1);
  });

  it('une colonne du choix ne descend jamais sous son disque de 84', () => {
    // 260 de large : trois colonnes de 81, trop étroites pour le disque.
    assert.equal(popyPickColumns(260, 40), 2);
  });
});

describe('les médaillons du dossier (chantier 34)', () => {
  it('une icône sur son fond pour un j’aime, une validation, un refus, une édition', () => {
    assert.deepEqual(medallionDrawing('like'), {
      kind: 'icon',
      icon: { icon: 'heart', background: 'ume-300', weight: 'fill' },
    });
    assert.deepEqual(medallionDrawing('validated'), {
      kind: 'icon',
      icon: { icon: 'check', background: 'wasabi-300', weight: 'bold' },
    });
    assert.deepEqual(medallionDrawing('refused'), {
      kind: 'icon',
      icon: { icon: 'x', background: 'neutral-100', weight: 'bold' },
    });
    assert.deepEqual(medallionDrawing('edition'), {
      kind: 'icon',
      icon: { icon: 'sparkle', background: 'yolk-300', weight: 'bold' },
    });
  });

  it('la Popy d’un succès, sinon l’avatar d’un compte', () => {
    // Chantier 47 (x09) : la double flèche d'un échange.
    assert.deepEqual(medallionDrawing('trade'), {
      kind: 'icon',
      icon: { icon: 'arrows-left-right', background: 'yolk-300', weight: 'bold' },
    });
    assert.deepEqual(medallionDrawing('achievement'), { kind: 'achievement' });
    assert.deepEqual(medallionDrawing('capsule'), { kind: 'capsule' });
    assert.deepEqual(medallionDrawing('follow'), { kind: 'avatar' });
    assert.deepEqual(medallionDrawing('comment'), { kind: 'avatar' });
    assert.deepEqual(medallionDrawing(undefined), { kind: 'avatar' });
  });
});

describe('une ligne de « Quoi de neuf ? » (chantier 34)', () => {
  it('se lit d’une traite, la phrase puis l’heure', () => {
    const parts = [
      { text: '@rosalie', strong: true },
      { text: ' et ' },
      { text: '@lea.cine', strong: true },
      { text: ' ont commenté ton bento' },
    ];
    assert.equal(
      notificationRowLabel(parts, 'il y a 45 min'),
      '@rosalie et @lea.cine ont commenté ton bento, il y a 45 min',
    );
  });

  it('l’heure reste collée au dernier mot, sauf dès 130 %', () => {
    // Insécables : « Premier / bento · il y a 44 min », comme le `nowrap` du dossier.
    assert.equal(notificationTimeText('il y a 44 min', true), ' · il y a 44 min');
    assert.equal(notificationTimeText(' hier ', true), ' · hier');
    // Sécables aux grandes tailles : le bloc ne tiendrait plus sur une ligne.
    assert.equal(notificationTimeText('il y a 44 min', false), ' · il y a 44 min');
  });

  it('sans heure, la phrase seule', () => {
    assert.equal(
      notificationRowLabel([{ text: 'Succès débloqué : Premier bento' }]),
      'Succès débloqué : Premier bento',
    );
    assert.equal(
      notificationRowLabel([{ text: '4 personnes ont aimé ton bento ' }], '  '),
      '4 personnes ont aimé ton bento',
    );
  });
});
