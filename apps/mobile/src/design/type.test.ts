import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, it } from 'node:test';
import { type } from './tokens';
import {
  DEEP_TEXT_LINE_SLACK,
  DISPLAY_CAP_MATCH,
  breakableWords,
  categoryOf,
  displayFit,
  fittedTextStyle,
  lineSlackStyle,
  lineWidths,
  sameWidths,
  reachesWrapScale,
  resizedTextStyle,
  textStyle,
  type TextVariant,
} from './type';

const VARIANTS = Object.keys(type) as TextVariant[];

/**
 * La taille de texte du design system v2 (chantier 30, D1 et D8) : lecture et
 * action jusqu'à 200 %, le fixe à 130 %, taille, hauteur de ligne et approche
 * grandissant du même facteur.
 */
describe('styles de texte du design system v2', () => {
  it('rangent les 22 styles en trois catégories', () => {
    const by = (category: string) => VARIANTS.filter((v) => categoryOf(v) === category);
    assert.deepEqual(by('action'), ['label-l', 'label-m', 'label-s']);
    assert.deepEqual(by('fixe'), [
      'display-xl',
      'display-l',
      'display-m',
      'tile-xl',
      'tile-l',
      'tile-m',
      'tile-s',
      'tab-label',
    ]);
    assert.equal(by('lecture').length, 11);
  });

  it('suivent la taille du système jusqu’à 200 % pour la lecture et l’action', () => {
    for (const variant of ['body', 'title-1', 'caption', 'label-l'] as const) {
      const base = type[variant];
      assert.deepEqual(
        [
          textStyle(variant, 1.5).fontSize,
          textStyle(variant, 2).fontSize,
          textStyle(variant, 3.1).fontSize,
        ],
        [base.fontSize * 1.5, base.fontSize * 2, base.fontSize * 2],
        variant,
      );
    }
  });

  it('arrêtent à 130 % les cases, les titres d’affiche et les onglets', () => {
    for (const variant of ['tile-xl', 'display-xl', 'tab-label'] as const) {
      const base = type[variant];
      const { fontSize, lineHeight } = textStyle(variant, 2);
      const match = variant === 'display-xl' ? DISPLAY_CAP_MATCH : 1;
      assert.equal(fontSize, Math.round(base.fontSize * 1.3 * match * 100) / 100, variant);
      assert.equal(lineHeight, base.lineHeight * 1.3, variant);
    }
  });

  /** Gasoek One à la hauteur de capitales qu'Extenda avait dans le design : 0,664 em. */
  it('rendent la police d’affiche à la hauteur de capitales du design', () => {
    const extendaCaps = (1360 / 2048) * type['display-xl'].fontSize;
    const gasoekCaps = 0.77 * textStyle('display-xl', 1).fontSize;
    assert.ok(Math.abs(gasoekCaps - extendaCaps) < 0.05, `${gasoekCaps} pour ${extendaCaps}`);
    assert.equal(textStyle('display-xl', 1).lineHeight, type['display-xl'].lineHeight);
  });

  it('font grandir l’approche avec la taille', () => {
    assert.equal(textStyle('display-xl', 1).letterSpacing, 0.38);
    assert.equal(textStyle('display-xl', 2).letterSpacing, 0.49);
    assert.equal(textStyle('body', 2).letterSpacing, undefined);
  });

  it('donnent à chaque rôle sa police, une famille par graisse', () => {
    assert.equal(textStyle('display-xl', 1).fontFamily, 'GasoekOne');
    assert.equal(textStyle('tile-m', 1).fontFamily, 'FredokaSemiCondensed-Bold');
    assert.equal(textStyle('title-1', 1).fontFamily, 'Fredoka-SemiBold');
    assert.equal(textStyle('tab-label', 1).fontFamily, 'Fredoka-Medium');
    assert.equal(textStyle('caption', 1).fontFamily, undefined);
    assert.equal(textStyle('caption', 1).fontWeight, '500');
    assert.equal(textStyle('title-1', 1).fontWeight, undefined);
  });

  it('changent de graisse le temps d’un état, jamais de taille', () => {
    // L'onglet courant : le libellé des onglets passe de 500 à 600.
    assert.equal(textStyle('tab-label', 1, 600).fontFamily, 'Fredoka-SemiBold');
    assert.equal(textStyle('tab-label', 1, 700).fontFamily, 'Fredoka-Bold');
    assert.deepEqual(
      { ...textStyle('tab-label', 1.3, 600), fontFamily: undefined },
      { ...textStyle('tab-label', 1.3), fontFamily: undefined },
    );
    // La police du système prend la graisse elle-même.
    assert.equal(textStyle('caption', 1, 600).fontWeight, '600');
    assert.equal(textStyle('caption', 1, 600).fontFamily, undefined);
  });

  it('ne nomment que des polices que l’app charge', () => {
    const fonts = readFileSync(join(__dirname, '..', 'lib', 'fonts.ts'), 'utf8');
    const families = new Set(VARIANTS.map((v) => textStyle(v, 1).fontFamily).filter(Boolean));
    for (const family of families) {
      assert.match(fonts, new RegExp(`^\\s*'?${family}'?:`, 'm'), `${family} absente de FONTS`);
    }
  });

  it('gardent les majuscules du design aux cases, aux titres de marque et aux sur-titres', () => {
    const upper = VARIANTS.filter((v) => textStyle(v, 1).textTransform === 'uppercase');
    assert.equal(upper.length, 8);
    assert.ok(upper.includes('eyebrow'));
  });

  it('passent à la ligne dès 130 %, y compris le 1,3 en flottant simple d’Android', () => {
    assert.equal(reachesWrapScale(Math.fround(1.3)), true);
    assert.equal(reachesWrapScale(1.3), true);
    assert.equal(reachesWrapScale(1.353), true);
    assert.equal(reachesWrapScale(1.235), false);
    assert.equal(reachesWrapScale(1), false);
  });

  it('rapetissent une affiche juste assez pour que son plus long mot tienne', () => {
    assert.equal(displayFit(322, 305), 1);
    assert.equal(displayFit(0, 305), 1);
    // « COMPOSE » à 130 % dans l'affiche d'un iPhone SE : 305 pour 295.
    const fit = displayFit(295, 305);
    assert.ok(fit < 1);
    assert.ok(305 * fit <= 294);
    assert.ok(305 * (fit + 0.002) > 294);
  });
});

describe('un titre qui ne coupe pas un mot (lot 4 du 36)', () => {
  it('compte les mots aux espaces, les insécables gardant le deux-points collé', () => {
    assert.deepEqual(breakableWords('Résultats du Thermomètre\u00a0: En convention', null), [
      'Résultats',
      'du',
      'Thermomètre\u00a0:',
      'En',
      'convention',
    ]);
    assert.deepEqual(breakableWords('  a\nb\tc ', undefined, ''), ['a', 'b', 'c']);
  });

  it('relève la largeur de chaque mot de la copie invisible (lot 6 du 42)', () => {
    const widths = lineWidths([
      { text: 'Commentateur\n', width: 92.4 },
      { text: 'Premier\n', width: 52 },
      { text: 'Premier\n', width: 51 },
      { text: '\n', width: 0 },
      { text: 'bento', width: 38 },
    ]);
    assert.deepEqual(
      [...widths],
      [
        ['Commentateur', 92.4],
        ['Premier', 52],
        ['bento', 38],
      ],
    );
  });

  it('reconnaît un relevé inchangé, pour ne pas redessiner pour rien', () => {
    const one = lineWidths([{ text: 'Bavard', width: 41 }]);
    assert.equal(sameWidths(one, lineWidths([{ text: 'Bavard\n', width: 41 }])), true);
    assert.equal(sameWidths(one, lineWidths([{ text: 'Bavard', width: 42 }])), false);
    assert.equal(sameWidths(one, lineWidths([])), false);
  });

  it('rapetisse la taille, la ligne et l’approche du même facteur, ou rien', () => {
    assert.equal(fittedTextStyle('title-1', 2, 1), null);
    const base = textStyle('title-1', 2);
    const fitted = fittedTextStyle('title-1', 2, 0.9)!;
    assert.equal(fitted.fontSize, base.fontSize * 0.9);
    assert.equal(fitted.lineHeight, base.lineHeight * 0.9);
    const eyebrow = textStyle('eyebrow', 1);
    assert.ok(eyebrow.letterSpacing, 'eyebrow a une approche');
    assert.equal(fittedTextStyle('eyebrow', 1, 0.5)!.letterSpacing, eyebrow.letterSpacing! * 0.5);
  });
});

describe('les tailles que le guide ne nomme pas', () => {
  it('grandissent comme leur style voisin, au même plafond (chantier 33)', () => {
    assert.deepEqual(resizedTextStyle('body-strong', 1, 16, 20), { fontSize: 16, lineHeight: 20 });
    assert.deepEqual(resizedTextStyle('body-strong', 1.5, 16, 20), {
      fontSize: 24,
      lineHeight: 30,
    });
    // La lecture s'arrête à 200 %, le fixe à 130 %.
    assert.deepEqual(resizedTextStyle('subhead', 3, 14, 19), { fontSize: 28, lineHeight: 38 });
    const fixed = resizedTextStyle('tab-label', 3, 13, 16);
    assert.ok(Math.abs(fixed.fontSize - 13 * 1.3) < 1e-9, `${fixed.fontSize}`);
  });
});

/**
 * La dernière ligne perdue sous iOS (D46 du chantier 37, étendue à toute l'app
 * le 05/12/2026) : le `Text` du design ôte un centième de point à toute hauteur
 * de ligne sous iOS, pour qu'un cadre arrondi en flottant simple, plus bas que
 * sa mesure d'un millième de point au plus, garde toutes ses lignes.
 */
describe('la marge de hauteur de ligne sous iOS (D46 du 37)', () => {
  it('ôte un centième à la hauteur de ligne sous iOS, rien ailleurs', () => {
    assert.deepEqual(lineSlackStyle(20, 'ios'), { lineHeight: 20 - DEEP_TEXT_LINE_SLACK });
    assert.equal(lineSlackStyle(20, 'android'), null);
    assert.equal(lineSlackStyle(undefined, 'ios'), null);
    assert.equal(lineSlackStyle(0, 'ios'), null);
  });

  it('rend plus de marge que le flottant simple n’en ôte, jusqu’à 65 536 points', () => {
    // Un bord rangé en flottant simple s'écarte d'un demi-ulp à sa hauteur
    // (0,00012 point à 2 048, mesuré au 05/12) : compté ici à un ulp entier.
    const ulp = (y: number) => 2 ** (Math.floor(Math.log2(y)) - 23);
    for (const lines of [2, 3, 10]) {
      assert.ok(lines * DEEP_TEXT_LINE_SLACK > ulp(65536), `${lines} lignes`);
    }
  });

  it('garde la mesure au pixel jusqu’à 33 lignes (3x) et 49 (2x), à 100 %, et à 200 % pour la lecture et l’action', () => {
    const cases = VARIANTS.flatMap((variant) =>
      categoryOf(variant) === 'fixe'
        ? [{ variant, scale: 1 }]
        : [1, 2].map((scale) => ({ variant, scale })),
    );
    for (const { variant, scale } of cases) {
      const { lineHeight } = textStyle(variant, scale);
      const slacked = lineSlackStyle(lineHeight, 'ios')!.lineHeight;
      for (const [pixels, most] of [
        [3, 33],
        [2, 49],
      ] as const) {
        for (let lines = 1; lines <= most; lines++) {
          const measure = (line: number) => Math.ceil(lines * line * pixels - 1e-6);
          assert.equal(
            measure(slacked),
            measure(lineHeight),
            `${variant} à ${scale * 100} %, ${lines} lignes, écran ${pixels}x`,
          );
        }
      }
    }
  });
});
