/**
 * Largeurs des caractères de Gasoek One, la police d'affiche de la marque depuis le
 * 1er décembre 2026, en unités de sa grille : 1000 par em.
 *
 * Gasoek One remplace Extenda, que sa licence de bureau ne laissait ni embarquer
 * dans l'app ni servir sur le site (tâche 12 ter). Police libre, SIL Open Font
 * License 1.1, de JAMO (https://github.com/JAMO-TYPEFACE/Gasoek).
 *
 * Tirées de `packages/brand/assets/fonts/google/gasoek-one.ttf`, tables `cmap` et
 * `hmtx` ; `apps/mobile/src/components/bento/gasoek-metrics.test.ts` les relit dans
 * le fichier et échoue si la police change. N'y figurent que les 159 caractères
 * qu'un titre en capitales peut afficher : latin, ponctuation et symboles
 * monétaires. Les minuscules en sont absentes, `textTransform: 'uppercase'` ne les
 * rend jamais. Gasoek One n'a ni grec ni cyrillique : une police de secours les
 * dessine, et ils comptent pour le plus large glyphe.
 *
 * **Partagé depuis le chantier 13**, comme les largeurs de Bungee dans
 * `bento.ts` : l'app mesure ses titres avec, et l'aperçu de lien de la landing
 * y coupe la question d'une édition, dans la police d'affiche, la seule qu'il
 * embarque. Aucune dépendance : données et fonction pures.
 */

export const GASOEK_UNITS_PER_EM = 1000;

/**
 * La part de sa taille que garde Gasoek One partout où elle remplace Extenda.
 * Les tailles de l'app et du site sont écrites pour Extenda, dont les capitales
 * montent à 0,664 em (1 360 sur 2 048) ; celles de Gasoek One à 0,77. Rendue à
 * 0,862 de la taille demandée, elle en garde la hauteur de capitales, et y est
 * 10 % plus étroite. L'app l'applique à la taille de ses styles
 * (`DISPLAY_CAP_MATCH`), le site par `size-adjust` dans sa déclaration de la
 * police, l'aperçu de lien en agrandissant la grille de la police en mémoire :
 * toute mesure d'un texte rendu ainsi passe donc `fontSize * GASOEK_CAP_MATCH`.
 */
export const GASOEK_CAP_MATCH = 0.862;

/**
 * Le plus large glyphe de la police, « ‰ », soit 1.28 em : la largeur
 * prêtée à un caractère qu'elle n'a pas, et qu'une police de secours dessine à
 * sa place.
 */
export const GASOEK_WIDEST = 1278;

/** Largeur → caractères de cette largeur. */
const WIDTHS: Record<number, string> = {
  261: ' ',
  270: '\'',
  279: '‘’',
  288: ',:;‚',
  297: '.',
  306: '|¦',
  351: '!¡',
  360: '()[]°',
  364: 'IÌÍÎÏ',
  378: 'ª²³¹',
  386: 'º',
  396: '-/\\{}',
  414: '‹›',
  421: 'ȷ',
  450: '`¯´¸',
  468: '–',
  475: '®',
  504: '*',
  522: '"',
  530: 'J',
  540: '_“”†‡',
  549: '„',
  594: '·•',
  612: '¶',
  630: '+<=>^§¬±×÷—',
  639: '~',
  653: 'F',
  655: '¢',
  659: 'EÈÉÊË',
  663: 'L',
  666: '?¿',
  684: '#¤',
  707: 'Z',
  720: '0123456789£',
  725: '$',
  729: 'S',
  738: '¥',
  740: 'P',
  742: 'UÙÚÛÜ',
  743: 'Þ',
  752: 'T',
  753: 'BR',
  756: 'DYÝŶŸỲ',
  765: 'NÑ',
  770: '©',
  772: 'CÇ',
  774: 'GOVÒÓÔÕÖ',
  776: 'K',
  778: 'H',
  783: 'Øẞ',
  797: 'Ð€',
  799: 'X',
  808: 'AQÀÁÂÃÄÅ',
  810: '&«»',
  819: '™',
  864: '%¼½¾⁄',
  891: '…',
  900: '₩',
  918: '―',
  945: 'M',
  981: 'Œ',
  1030: 'WŴẀẂẄ',
  1048: 'Æ',
  1134: '@',
  1278: '‰',
};

export const GASOEK_ADVANCES: ReadonlyMap<string, number> = new Map(
  Object.entries(WIDTHS).flatMap(([width, chars]) =>
    [...chars].map((char) => [char, Number(width)] as const),
  ),
);

/**
 * Espaces insécables et traits d'union Unicode que la police n'aurait pas :
 * comptés comme l'espace et le trait d'union, plutôt qu'au plus large glyphe,
 * qui gonflerait la mesure d'un caractère étroit.
 */
const ALIASES: Readonly<Record<string, string>> = {
  '\u00a0': ' ',
  '\u2007': ' ',
  '\u202f': ' ',
  '\u2010': '-',
  '\u2011': '-',
};

/**
 * Largeur d'un texte en Gasoek One, à la taille `fontSize`.
 *
 * Sans crénage. Entre deux caractères de titre, la police resserre 1 040 paires
 * et n'en écarte que 74, de 10 unités au plus, soit 1 % de la taille, sauf trois
 * paires de I accentués, « ÎÏ », « ÏÌ » et « ÍÎ », qui ne se rencontrent pas : la
 * mesure majore donc le rendu, comme celle d'Extenda. Mesuré dans Chrome, crénage
 * compris, « MEGALOVA » de 12 px avec 0,5 d'approche occupe 75,78 px, pour 78,46 ici. L'espacement `letterSpacing` compte pour chaque caractère, dernier
 * compris : une majoration encore, quelle que soit la façon dont la plateforme le
 * répartit.
 */
export function gasoekTextWidth(text: string, fontSize: number, letterSpacing: number): number {
  let units = 0;
  let count = 0;
  for (const char of text) {
    units += GASOEK_ADVANCES.get(ALIASES[char] ?? char) ?? GASOEK_WIDEST;
    count += 1;
  }
  return (units / GASOEK_UNITS_PER_EM) * fontSize + letterSpacing * count;
}
