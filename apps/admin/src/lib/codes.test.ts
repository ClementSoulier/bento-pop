import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { describe, it } from 'node:test';
import {
  CODE_WORDS,
  autoProvenance,
  CODES_NOT_MIGRATED,
  checkCutReason,
  checkWindow,
  codeHash,
  codeKey,
  codeState,
  codeWindowText,
  codeWordOf,
  codeWordProblem,
  codesError,
  defaultCodeEnd,
  defaultLastDay,
  endOfParisDay,
  episodeLabel,
  episodeName,
  instantOfParisInput,
  parisDay,
  parisInputOf,
  proposedOpening,
  shuffled,
  validateEpisodeCode,
  windowChange,
  withoutAccents,
} from './codes';

// Vendredi 11 décembre 2026, 15 h à Paris.
const maintenant = new Date('2026-12-11T14:00:00Z');
const EPISODE = '0b9f6c2e-8a51-4d0e-9f3a-1c2d3e4f5a6b';
const VIGNETTE = '7e3d2c1b-0a9f-4e8d-8c7b-6a5f4e3d2c1b';

describe('le mot', () => {
  it('se tape en capitales, sans espace ni tiret, comme episode_code_word', () => {
    assert.equal(codeWordOf(' ra-mu ne '), 'RAMUNE');
    assert.equal(codeWordOf('Mochi'), 'MOCHI');
  });

  it('fait de 4 à 12 lettres sans accent ou chiffres (D1, D10)', () => {
    assert.equal(codeWordProblem('ramune'), null);
    assert.equal(codeWordProblem('K7MX-2QPA'), null);
    assert.equal(codeWordProblem(''), 'Le mot manque.');
    assert.equal(codeWordProblem('   '), 'Le mot manque.');
    assert.equal(codeWordProblem('abc'), 'Au moins 4 signes.');
    assert.equal(codeWordProblem('A'.repeat(13)), 'Au plus 12 signes.');
    assert.equal(codeWordProblem('A'.repeat(12)), null);
    assert.equal(codeWordProblem('MO_CHI'), 'Des lettres sans accent et des chiffres seulement.');
  });

  it('avec un accent, propose sa forme sans accent', () => {
    assert.equal(codeWordProblem('crêpe'), 'Pas d’accent dans un code : « CREPE » ?');
    assert.equal(codeWordProblem('Éclair'), 'Pas d’accent dans un code : « ECLAIR » ?');
    assert.equal(withoutAccents('ÇAÏ'), 'CAI');
  });

  it('se compare comme les codes d’invité : O vaut 0, I et L valent 1', () => {
    assert.equal(codeKey('mochi'), 'M0CH1');
    assert.equal(codeKey('M0CH1'), 'M0CH1');
    assert.equal(codeKey('k7mx-2qpa'), 'K7MX2QPA');
    assert.equal(codeKey('LOL'), '101');
    // Une lettre accentuée disparaît, comme dans `guest_code_hash`.
    assert.equal(codeKey('crêpe'), 'CRPE');
  });

  it('a l’empreinte de la base : sha256 de sa forme comparée', async () => {
    const attendu = `\\x${createHash('sha256').update('M0CH1').digest('hex')}`;
    assert.equal(await codeHash('mochi'), attendu);
    assert.equal(await codeHash('M0CH1'), attendu);
    assert.equal(await codeHash('M-O-C-H-I'), attendu);
  });

  it('la liste proposée : des mots valides, sans doublon même lus pareil', () => {
    for (const w of CODE_WORDS) assert.equal(codeWordProblem(w), null, w);
    const keys = CODE_WORDS.map(codeKey);
    assert.equal(new Set(keys).size, keys.length);
    assert.ok(CODE_WORDS.length >= 40);
  });

  it('se mélange sans rien perdre', () => {
    let seed = 1;
    const random = () => ((seed = (seed * 16807) % 2147483647) - 1) / 2147483646;
    const out = shuffled(CODE_WORDS, random);
    assert.deepEqual([...out].sort(), [...CODE_WORDS].sort());
    assert.notDeepEqual(out, [...CODE_WORDS]);
  });
});

describe('l’heure de Paris', () => {
  it('lit et écrit un champ datetime-local à l’heure de Paris, hiver comme été', () => {
    assert.equal(
      instantOfParisInput('2027-01-14T18:00')?.toISOString(),
      '2027-01-14T17:00:00.000Z',
    );
    assert.equal(
      instantOfParisInput('2027-07-14T18:00')?.toISOString(),
      '2027-07-14T16:00:00.000Z',
    );
    assert.equal(parisInputOf(new Date('2027-01-14T17:00:00Z')), '2027-01-14T18:00');
    assert.equal(parisInputOf(new Date('2027-07-14T16:00:00Z')), '2027-07-14T18:00');
    assert.equal(instantOfParisInput('2027-02-30T18:00'), null);
    assert.equal(instantOfParisInput('demain'), null);
    assert.equal(instantOfParisInput('2027-01-14T24:00'), null);
  });

  it('le jour de Paris, même tard le soir en UTC', () => {
    assert.equal(parisDay(new Date('2027-01-14T23:30:00Z')), '2027-01-15');
    assert.equal(parisDay(new Date('2027-07-14T21:59:00Z')), '2027-07-14');
    assert.equal(parisDay(new Date('2027-07-14T22:00:00Z')), '2027-07-15');
  });

  it('la fin d’un jour : 23 h 59 min 59 s à Paris', () => {
    assert.equal(endOfParisDay('2027-01-20')?.toISOString(), '2027-01-20T22:59:59.000Z');
    assert.equal(endOfParisDay('2027-07-20')?.toISOString(), '2027-07-20T21:59:59.000Z');
    // Le dimanche du passage à l'heure d'été, puis à l'heure d'hiver.
    assert.equal(endOfParisDay('2027-03-28')?.toISOString(), '2027-03-28T21:59:59.000Z');
    assert.equal(endOfParisDay('2027-10-31')?.toISOString(), '2027-10-31T22:59:59.000Z');
    assert.equal(endOfParisDay('2027-02-29'), null);
  });

  it('la fin par défaut : le septième jour, celui de l’ouverture compris (D21, v07)', () => {
    // Dit le jeudi 14 janvier à 18 h : jusqu'au mercredi 20 à 23 h 59.
    const jeudi = new Date('2027-01-14T17:00:00Z');
    assert.equal(defaultLastDay(jeudi), '2027-01-20');
    assert.equal(defaultCodeEnd(jeudi).toISOString(), '2027-01-20T22:59:59.000Z');
    // Une semaine qui passe à l'heure d'été.
    assert.equal(
      defaultCodeEnd(new Date('2026-03-26T09:00:00Z')).toISOString(),
      '2026-04-01T21:59:59.000Z',
    );
    // 0 h 30 à Paris, encore la veille en UTC : le jour compté est celui de Paris.
    assert.equal(defaultLastDay(new Date('2027-01-13T23:30:00Z')), '2027-01-20');
    // D'un mois à l'autre, d'une année à l'autre.
    assert.equal(defaultLastDay(new Date('2026-12-28T10:00:00Z')), '2027-01-03');
  });

  it('l’ouverture proposée : la sortie de l’épisode tant que sa semaine court, sinon maintenant', () => {
    assert.equal(
      proposedOpening('2026-12-10T17:00:00Z', maintenant).toISOString(),
      '2026-12-10T17:00:00.000Z',
    );
    assert.equal(
      proposedOpening('2026-12-17T17:00:00Z', maintenant).toISOString(),
      '2026-12-17T17:00:00.000Z',
    );
    assert.equal(
      proposedOpening('2026-11-20T17:00:00Z', maintenant).toISOString(),
      '2026-12-11T14:00:00.000Z',
    );
    assert.equal(
      proposedOpening(null, new Date('2026-12-11T14:00:42.123Z')).toISOString(),
      '2026-12-11T14:00:00.000Z',
    );
  });
});

describe('le code', () => {
  const code = {
    opensAt: '2026-12-10T17:00:00Z',
    endsAt: '2026-12-16T22:59:59Z',
    cutAt: null as string | null,
  };

  it('est à venir, ouvert, fini ou coupé', () => {
    assert.equal(codeState(code, new Date('2026-12-10T16:59:59Z')), 'upcoming');
    assert.equal(codeState(code, new Date('2026-12-10T17:00:00Z')), 'open');
    assert.equal(codeState(code, new Date('2026-12-16T22:59:58Z')), 'open');
    assert.equal(codeState(code, new Date('2026-12-16T22:59:59Z')), 'ended');
    assert.equal(codeState({ ...code, cutAt: '2026-12-11T10:00:00Z' }, maintenant), 'cut');
  });

  it('écrit sur une case vide la même provenance que la base', () => {
    assert.equal(autoProvenance(2, 11), "Code de l'épisode 11, saison 2");
    assert.equal(autoProvenance(null, 11), "Code de l'épisode 11");
    assert.equal(autoProvenance(2, null), "Code d'un épisode");
  });

  it('se dit par son épisode et sa fenêtre, heure de Paris', () => {
    assert.equal(episodeLabel(2, 11, 'Le grand bento'), 'Épisode 11, saison 2 · Le grand bento');
    assert.equal(episodeLabel(null, 11, 'Le grand bento'), 'Épisode 11 · Le grand bento');
    assert.equal(episodeLabel(1, null, 'Hors-série'), 'Hors-série');
    assert.equal(episodeName(1, 11), 'Épisode 11, saison 1');
    assert.equal(episodeName(1, null), null);
    assert.equal(
      codeWindowText('2027-01-14T17:00:00Z', '2027-01-20T22:59:59Z'),
      'du jeudi 14 janvier 2027 à 18:00 au mercredi 20 janvier 2027 à 23:59',
    );
  });

  it('se vérifie avant d’être écrit', () => {
    const form = {
      episodeId: EPISODE,
      word: 'ra-mune',
      vignetteId: VIGNETTE,
      opening: '2026-12-17T18:00',
      lastDay: '2026-12-23',
    };
    const ok = validateEpisodeCode(form, maintenant);
    assert.ok(ok.ok);
    if (ok.ok) {
      assert.equal(ok.value.word, 'RAMUNE');
      assert.equal(ok.value.opensAt.toISOString(), '2026-12-17T17:00:00.000Z');
      assert.equal(ok.value.endsAt.toISOString(), '2026-12-23T22:59:59.000Z');
    }
    const refus = (over: Partial<typeof form>) => {
      const r = validateEpisodeCode({ ...form, ...over }, maintenant);
      return r.ok ? null : r.error;
    };
    assert.equal(refus({ episodeId: '' }), 'Choisis l’épisode.');
    assert.equal(refus({ word: 'crêpe' }), 'Pas d’accent dans un code : « CREPE » ?');
    assert.equal(refus({ vignetteId: 'x' }), 'Choisis la vignette.');
    assert.equal(refus({ opening: '' }), 'L’ouverture n’est pas une date.');
    assert.equal(refus({ lastDay: '' }), 'Le dernier jour n’est pas une date.');
    assert.equal(refus({ lastDay: '2026-12-16' }), 'Le dernier jour tombe avant l’ouverture.');
    assert.equal(
      refus({ opening: '2026-12-01T18:00', lastDay: '2026-12-10' }),
      'Le dernier jour est déjà passé : le code ne marcherait jamais.',
    );
    // Ouvert et fini le même jour : la fin du jour suit l'ouverture.
    assert.equal(refus({ opening: '2026-12-17T18:00', lastDay: '2026-12-17' }), null);
  });

  it('change sa fenêtre sans toucher à ce qui s’affichait tel quel', () => {
    const current = { opensAt: '2026-12-10T17:00:30Z', endsAt: '2026-12-16T22:59:59Z' };
    const shown = { opening: '2026-12-10T18:00', lastDay: '2026-12-16' };
    assert.deepEqual(windowChange(current, shown, maintenant), { ok: true, value: {} });
    const later = windowChange(current, { ...shown, lastDay: '2026-12-20' }, maintenant);
    assert.ok(later.ok);
    if (later.ok) {
      assert.equal(later.value.opensAt, undefined);
      assert.equal(later.value.endsAt?.toISOString(), '2026-12-20T22:59:59.000Z');
    }
    const earlier = windowChange(current, { ...shown, lastDay: '2026-12-09' }, maintenant);
    assert.deepEqual(earlier, { ok: false, error: 'Le dernier jour tombe avant l’ouverture.' });
    const past = windowChange(current, { ...shown, lastDay: '2026-12-10' }, maintenant);
    assert.deepEqual(past, { ok: false, error: 'Le dernier jour est déjà passé.' });
  });

  it('se coupe avec un motif de 1 à 200 signes', () => {
    assert.deepEqual(checkCutReason('  A fuité  '), { ok: true, value: 'A fuité' });
    assert.equal(checkCutReason(' ').ok, false);
    assert.equal(checkCutReason('x'.repeat(201)).ok, false);
    assert.equal(checkCutReason('x'.repeat(200)).ok, true);
  });
});

describe('les refus de la base', () => {
  it('en phrases, sans le nom de la table', () => {
    assert.equal(
      codesError({ message: 'vignette_codes : ce mot a déjà servi', code: '22023' }),
      'Ce mot a déjà servi.',
    );
    assert.equal(
      codesError({
        message:
          'vignette_codes : un code ouvert garde son mot, sa vignette, son épisode et son ouverture',
        code: 'P0001',
      }),
      'Un code ouvert garde son mot, sa vignette, son épisode et son ouverture.',
    );
    assert.equal(
      codesError({
        message: 'duplicate key value violates unique constraint "vignette_codes_hash_key"',
        code: '23505',
      }),
      'Ce mot a déjà servi.',
    );
    assert.equal(
      codesError({
        message:
          'duplicate key value violates unique constraint "vignette_codes_episode_vignette_live"',
        code: '23505',
      }),
      'Cette vignette a déjà son code.',
    );
    assert.equal(
      codesError({
        message:
          'new row for relation "vignette_codes" violates check constraint "vignette_codes_window"',
        code: '23514',
      }),
      'La fin doit suivre l’ouverture.',
    );
  });

  it('une base sans le 45 le dit', () => {
    assert.equal(
      codesError({ message: 'Could not find the function', code: 'PGRST202' }),
      CODES_NOT_MIGRATED,
    );
    assert.equal(
      codesError({ message: 'column does not exist', code: '42703' }),
      CODES_NOT_MIGRATED,
    );
  });
});

describe('la fenêtre seule', () => {
  it('refuse une fin passée', () => {
    assert.deepEqual(checkWindow('2026-12-01T18:00', '2026-12-05', maintenant), {
      ok: false,
      error: 'Le dernier jour est déjà passé : le code ne marcherait jamais.',
    });
  });
});
