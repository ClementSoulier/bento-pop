import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  PLATE_MIN_IMAGE,
  chapterLine,
  chapterTicks,
  currentChapterIndex,
  plateImageHeight,
  podcastPublicUrl,
  podcastShareContent,
  podcastSubline,
  podcastSublineSpoken,
  positionAt,
  remainingClock,
  scrubberValueText,
  sortedChapters,
  speedAccessibilityLabel,
  splitEpisodeTitle,
  spokenChapterStart,
  spokenClock,
} from './podcast-screen';

const TITLE =
  'D’Hokusai à Dandadan : l’histoire du manga à travers les âges 📜 | Edouard Kamykowska';

describe('le titre et l’invité', () => {
  it('sépare l’invité du titre publié', () => {
    assert.deepEqual(splitEpisodeTitle(TITLE), {
      title: 'D’Hokusai à Dandadan : l’histoire du manga à travers les âges 📜',
      guest: 'Edouard Kamykowska',
    });
  });

  it('garde un titre sans invité tel quel', () => {
    assert.deepEqual(splitEpisodeTitle('  Podcast à venir sur Spotify '), {
      title: 'Podcast à venir sur Spotify',
      guest: null,
    });
  });

  it('coupe au dernier « | », et ignore un invité vide ou un titre vide', () => {
    assert.deepEqual(splitEpisodeTitle('A | B | Léa'), { title: 'A | B', guest: 'Léa' });
    assert.deepEqual(splitEpisodeTitle('Titre |  '), { title: 'Titre', guest: null });
    assert.deepEqual(splitEpisodeTitle('| Léa'), { title: '| Léa', guest: null });
  });

  it('écrit la ligne du dessous, avec ou sans invité', () => {
    const publishedAt = '2026-11-24T10:00:00Z';
    assert.equal(
      podcastSubline({ title: TITLE, publishedAt }),
      'avec Edouard Kamykowska\u00a0· 24\u00a0nov.\u00a02026',
    );
    // La date garde ses insécables (D28 du 36).
    assert.equal(podcastSubline({ title: 'Seul', publishedAt }), '24\u00a0nov.\u00a02026');
    assert.equal(
      podcastSublineSpoken({ title: TITLE, publishedAt, season: 2, episodeNumber: 6 }),
      'Saison 2, épisode 6, avec Edouard Kamykowska, publié le 24\u00a0novembre\u00a02026',
    );
    assert.equal(
      podcastSublineSpoken({ title: 'Seul', publishedAt, season: 1, episodeNumber: null }),
      'Saison 1, publié le 24\u00a0novembre\u00a02026',
    );
  });
});

describe('la jauge', () => {
  it('dit le temps restant, signe moins compris', () => {
    assert.equal(remainingClock(750, 2388), '−27:18');
    assert.equal(remainingClock(5000, 2388), '−0:00');
    assert.equal(remainingClock(10, 0), '');
  });

  it('dit un instant en mots', () => {
    assert.equal(spokenClock(750), '12 minutes 30');
    assert.equal(spokenClock(60), '1 minute');
    assert.equal(spokenClock(45), '45 secondes');
    assert.equal(spokenClock(1), '1 seconde');
    assert.equal(spokenClock(3720), '1 heure 2 minutes');
    assert.equal(spokenClock(7200), '2 heures');
    assert.equal(spokenClock(Number.NaN), '0 seconde');
    assert.equal(spokenChapterStart(537), 'à 8 minutes 57');
    assert.equal(spokenChapterStart(0), 'au début');
  });

  it('lit « 12 minutes 30 sur 48 minutes » (§5.5)', () => {
    assert.equal(scrubberValueText(750, 2880), '12 minutes 30 sur 48 minutes');
    assert.equal(scrubberValueText(750, 0), '12 minutes 30');
  });

  it('trouve la position sous le doigt, bornée', () => {
    assert.equal(positionAt(50, 200, 400), 100);
    assert.equal(positionAt(-20, 200, 400), 0);
    assert.equal(positionAt(260, 200, 400), 400);
    assert.equal(positionAt(50, 0, 400), 0);
    assert.equal(positionAt(50, 200, 0), 0);
  });

  it('nomme la vitesse à la française', () => {
    assert.equal(speedAccessibilityLabel(1), 'Vitesse, 1 fois');
    assert.equal(speedAccessibilityLabel(1.5), 'Vitesse, 1,5 fois');
    assert.equal(speedAccessibilityLabel(1.25), 'Vitesse, 1,25 fois');
  });
});

describe('les chapitres', () => {
  const chapters = [
    { label: 'Toriyama', startSeconds: 728 },
    { label: 'Intro', startSeconds: 0 },
    { label: 'Mizuki', startSeconds: 537 },
    { label: 'Hors durée', startSeconds: 9000 },
  ];

  it('les range et écarte ceux d’après la fin', () => {
    assert.deepEqual(
      sortedChapters(chapters, 2388).map((c) => c.label),
      ['Intro', 'Mizuki', 'Toriyama'],
    );
    assert.equal(sortedChapters(chapters, 0).length, 4);
  });

  it('pose un cran par chapitre, sauf au tout début', () => {
    assert.deepEqual(chapterTicks(chapters, 1000), [0.537, 0.728]);
    assert.deepEqual(chapterTicks(chapters, 0), []);
  });

  it('trouve le chapitre en cours et l’écrit numéroté', () => {
    const sorted = sortedChapters(chapters, 2388);
    assert.equal(currentChapterIndex(sorted, 750), 2);
    assert.equal(currentChapterIndex(sorted, 537), 1);
    assert.equal(chapterLine(sorted, 2), '3. Toriyama');
    assert.equal(
      currentChapterIndex(sortedChapters([{ label: 'A', startSeconds: 30 }], 0), 10),
      -1,
    );
    assert.equal(chapterLine(sorted, -1), '');
  });
});

describe('le partage (D19)', () => {
  const episode = { title: TITLE, slug: 'hokusai-dandadan' };

  it('donne la page du site', () => {
    assert.equal(
      podcastPublicUrl('hokusai-dandadan'),
      'https://bento-pop.com/podcasts/hokusai-dandadan',
    );
  });

  it('pose l’adresse à part sur iOS, dans le message sur Android', () => {
    assert.deepEqual(podcastShareContent(episode, 'ios'), {
      message: 'D’Hokusai à Dandadan : l’histoire du manga à travers les âges 📜',
      url: 'https://bento-pop.com/podcasts/hokusai-dandadan',
    });
    assert.deepEqual(podcastShareContent(episode, 'android'), {
      title: 'D’Hokusai à Dandadan : l’histoire du manga à travers les âges 📜',
      message:
        'D’Hokusai à Dandadan : l’histoire du manga à travers les âges 📜\nhttps://bento-pop.com/podcasts/hokusai-dandadan',
    });
  });
});

describe('le plateau', () => {
  it('prend toute la largeur quand la scène est haute', () => {
    // iPhone 17 Pro : 402 de large, l'image en 16:9 dans ses marges.
    assert.equal(plateImageHeight(402, 500), Math.floor(((402 - 48 - 23) * 9) / 16));
  });

  it('se réduit quand la scène est basse, jusqu’à un plancher', () => {
    assert.equal(plateImageHeight(375, 260), 260 - 88 - 23);
    assert.equal(plateImageHeight(375, 100), PLATE_MIN_IMAGE);
  });
});
