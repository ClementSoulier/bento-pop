import type {
  AchievementCounter,
  AchievementKey,
  AchievementPopy,
  AchievementTint,
  CategoryKey,
  VignetteContent,
  VignetteCopySource,
  VignetteRarity,
  VignetteSeriesKind,
  CapsuleOrigin,
  CapsuleWeekTrigger,
  AccountCollectionRow,
} from './types';

/**
 * Domaine bento partagé — constantes indépendantes de la plateforme.
 *
 * Ce module est consommé par `apps/mobile` (React Native), `apps/admin`
 * (BO) et `apps/landing` (page publique `/u/[pseudo]` et son image Open
 * Graph). Il ne contient **que** des données et des fonctions pures : pas
 * d'import d'asset, pas de `react-native`, pas de `next`. Chaque app mappe
 * ensuite ces clés vers ses propres composants et ses propres fichiers
 * d'images.
 *
 * Pourquoi ici plutôt que dupliqué par app : l'apparence d'un même bento
 * doit être identique dans l'app, sur la page web et dans l'image de
 * partage. Une divergence de palette ou d'ordre de catégories se voit
 * immédiatement et passe pour un bug.
 */

// ─── Catégories ────────────────────────────────────────────────────────

/**
 * Correspondance clé → `bento_categories.id`.
 * Doit rester alignée avec le seed de la migration
 * `20260511000000_initial_schema.sql`.
 */
export const CATEGORY_IDS: Readonly<Record<CategoryKey, number>> = {
  film: 1,
  series: 2,
  artist: 3,
  track: 4,
  creator: 5,
  place: 6,
};

/**
 * Correspondance inverse. Volontairement typée avec `| undefined` : une
 * 7e catégorie peut être ajoutée en base avant que les clients ne soient
 * déployés, et l'appelant doit gérer ce cas plutôt que de faire confiance
 * à un `Record` total.
 */
export const CATEGORY_BY_ID: Readonly<Record<number, CategoryKey | undefined>> =
  Object.fromEntries(
    Object.entries(CATEGORY_IDS).map(([key, id]) => [id, key as CategoryKey]),
  );

/** Ordre d'affichage canonique, du grand compartiment au plus petit. */
export const CATEGORY_ORDER: readonly CategoryKey[] = [
  'film',
  'series',
  'artist',
  'track',
  'creator',
  'place',
];

/**
 * Libellés FR et tampons tout-caps affichés sur les tuiles.
 *
 * `gender` porte le genre grammatical du libellé. Il existe parce que toute
 * phrase construite autour du libellé doit s'accorder : sans lui, la modale
 * de recherche affichait « Cherche un chanson… » et « Cherche un série… ».
 * Le genre est une propriété du mot, pas de l'écran qui l'emploie, donc il
 * vit ici avec le libellé et non recopié chez chaque appelant.
 */
export const CATEGORY_META: Readonly<
  Record<
    CategoryKey,
    { readonly label: string; readonly stamp: string; readonly gender: 'm' | 'f' }
  >
> = {
  film: { label: 'Film', stamp: 'FILM', gender: 'm' },
  series: { label: 'Série', stamp: 'SÉRIE', gender: 'f' },
  artist: { label: 'Artiste', stamp: 'ARTISTE', gender: 'm' },
  track: { label: 'Chanson', stamp: 'SON', gender: 'f' },
  creator: { label: 'Créateur de contenu', stamp: 'CRÉA', gender: 'm' },
  place: { label: 'Lieu', stamp: 'LIEU', gender: 'm' },
};

// ─── Une case, telle qu'un rendu la voit ───────────────────────────────

/**
 * Ce qu'un dessin de la boîte doit savoir d'une case pour la tracer.
 *
 * **Le type qui remplace `CategoryKey` dans les rendus**, et c'est le cœur du
 * chantier 13. Les cinq dessins prenaient un dictionnaire indexé par
 * catégorie, `Partial<Record<CategoryKey, …>>`. Une édition n'a pas de
 * catégories : elle a des cases ordonnées, dont deux peuvent porter le même
 * type. Ce dictionnaire ne pouvait pas la représenter, et le type l'interdisait
 * littéralement, puisque `CategoryKey` est une union fermée de six littéraux.
 *
 * Les rendus prennent donc une **liste ordonnée**. Pour le bento principal,
 * `MAIN_CASES` la fabrique à partir des constantes de l'app, inchangées ; pour
 * une édition, elle vient de la base.
 */
export type CaseMeta = {
  /** Identifiant stable : clé de catégorie, ou clé de case d'édition. */
  readonly key: string;
  /** Ce que lit l'utilisateur sur une case vide. Pour une édition, la question. */
  readonly prompt: string;
  /** Tampon court de la tuile pleine, capitales. */
  readonly stamp: string;
  /** Genre grammatical de `prompt`, pour accorder « Cherche un film ». */
  readonly gender: 'm' | 'f';
};

/**
 * Les six cases du bento principal, dans l'ordre de lecture.
 *
 * Dérivées des constantes que l'app compile depuis toujours : aucune version
 * déployée ne change d'affichage. La base porte les mêmes valeurs depuis le
 * chantier 13, et `bento-cases-vs-app.test.ts` échoue si les deux divergent.
 */
export const MAIN_CASES: readonly CaseMeta[] = CATEGORY_ORDER.map((key) => ({
  key,
  prompt: CATEGORY_META[key].label,
  stamp: CATEGORY_META[key].stamp,
  gender: CATEGORY_META[key].gender,
}));

/**
 * Ce que l'étiquette d'une case **remplie** affiche.
 *
 * Le tampon pour une case du bento principal, « FILM », qui ne change pas. La
 * question pour une case d'édition, « Le film qui t'a fait pleurer ».
 *
 * Avant, une case d'édition remplie n'affichait que son tampon : les deux
 * cases de « Le duel du samedi » disaient FILM et FILM, et la question, qui
 * est tout le sens d'une édition, disparaissait de la page publique, du fil
 * et de l'image de partage. Proposition A de la planche du 16 septembre 2026.
 *
 * La clé suffit à trancher : les six cases du bento principal portent les clés
 * de `CATEGORY_ORDER`, uniques en base, et une case d'édition n'en porte
 * jamais une.
 */
export function filledCaseLabel(meta: Pick<CaseMeta, 'key' | 'prompt' | 'stamp'>): string {
  return isMainCaseKey(meta.key) ? meta.stamp : meta.prompt;
}

/**
 * La case appartient-elle au bento principal ?
 *
 * Les six cases du bento principal portent les clés de `CATEGORY_ORDER`,
 * uniques en base ; une case d'édition n'en porte jamais une.
 */
export function isMainCaseKey(key: string): boolean {
  return (CATEGORY_ORDER as readonly string[]).includes(key);
}

// ─── Dispositions de la boîte ──────────────────────────────────────────

/**
 * Comment la boîte se découpe, de 2 à 6 cases.
 *
 * **Une seule table, lue par les cinq dessins de la boîte** : la grille de
 * l'app, son squelette de chargement, la grille web, l'aperçu de lien
 * 1200×630 et l'image de partage 1080×1920. Avant le chantier 13, chacun
 * portait ses propres nombres, écrits à la main : c'est ainsi que l'aperçu
 * de lien a dessiné pendant des mois des rangées de 160 points au lieu de
 * 233 / 142 / 106, sans que rien ne le signale.
 *
 * **Dessinées par Rob, validées le 16 septembre 2026.** Deux règles les
 * tiennent, et elles se lisent dans les nombres :
 *
 * - **le compartiment vedette reste** : toute disposition ouvre sur une
 *   rangée d'une seule case, parce que c'est ce qui fait lire une boîte
 *   bento plutôt qu'une grille ;
 * - **une rangée de trois cases n'apparaît qu'à six**. Mesuré à la police
 *   réelle : une case de rangée à trois offre 80 points utiles, et un
 *   intitulé tient sur deux lignes sans réduction, donc « Le film qui t'a
 *   fait pleurer » y demanderait trois lignes. Les éditions portent des
 *   questions, pas des mots courts.
 *
 * De 4 à 6 cases, les hauteurs ne changent pas : 220 / 134 / 100, celles de
 * l'existant. Seule la dernière rangée se divise autrement. Les cinq rendus
 * gardent donc exactement les nombres qu'ils avaient pour le bento
 * principal, ce qui est la raison de ce découpage.
 */

/** Gabarit d'une case, déduit du nombre de cases de sa rangée. */
export type TileSize = 'lg' | 'md' | 'sm';

export type BoxRow = {
  /** 1, 2 ou 3. Au-delà, une case ne saurait plus porter de texte. */
  readonly cases: 1 | 2 | 3;
  /** Hauteur de la rangée à l'échelle 1, en points. */
  readonly height: number;
};

/** Largeur intérieure du cadre, à l'échelle 1 : 361 moins cadre et marge. */
export const BOX_INNER_WIDTH = 323;

/** Hauteur intérieure du cadre, à l'échelle 1 : 512 moins cadre et marge. */
export const BOX_INNER_HEIGHT = 474;

/** Écart entre rangées, et entre cases d'une même rangée. */
export const BOX_GAP = 10;

/**
 * Colonnes de la grille web. 6 est le plus petit commun multiple de 1, 2 et
 * 3 : une case couvre 6, 3 ou 2 colonnes, ce qui reproduit exactement les
 * largeurs d'une disposition en rangées tout en gardant une liste plate dans
 * le DOM.
 */
export const BOX_COLUMNS = 6;

export const BOX_LAYOUTS: Readonly<Record<number, readonly BoxRow[]>> = {
  2: [
    { cases: 1, height: 280 },
    { cases: 1, height: 184 },
  ],
  3: [
    { cases: 1, height: 220 },
    { cases: 2, height: 244 },
  ],
  4: [
    { cases: 1, height: 220 },
    { cases: 2, height: 134 },
    { cases: 1, height: 100 },
  ],
  5: [
    { cases: 1, height: 220 },
    { cases: 2, height: 134 },
    { cases: 2, height: 100 },
  ],
  6: [
    { cases: 1, height: 220 },
    { cases: 2, height: 134 },
    { cases: 3, height: 100 },
  ],
};

/**
 * Micro-rotations par position, dans l'ordre de lecture.
 *
 * L'ordre est significatif : les six premières valeurs sont **exactement**
 * celles que le bento principal portait avant le chantier 13, écrites une à
 * une dans le JSX. Les changer ferait bouger la boîte de tout le monde.
 * Une case vide en applique la moitié, comme avant.
 */
export const BOX_ROTATIONS: readonly number[] = [-0.5, 0.4, -0.3, -0.3, 0.5, -0.2];

/** Où une case se pose dans la boîte, tout ce dont un rendu a besoin. */
export type TilePlacement = {
  /** Rang dans l'ordre de lecture, à partir de 0. */
  readonly index: number;
  /** Rangée, à partir de 1. */
  readonly row: number;
  /** Nombre de cases de cette rangée. */
  readonly casesInRow: 1 | 2 | 3;
  /** Hauteur de la rangée, à l'échelle 1. */
  readonly height: number;
  readonly size: TileSize;
  /** Colonnes couvertes dans la grille web. */
  readonly span: number;
  readonly rotate: number;
};

const SIZE_BY_ROW: Readonly<Record<1 | 2 | 3, TileSize>> = { 1: 'lg', 2: 'md', 3: 'sm' };

/**
 * La disposition d'une boîte de `count` cases, à plat.
 *
 * Rend un tableau vide pour un nombre hors des dispositions dessinées, plutôt
 * que de lever : un rendu qui reçoit une édition d'un nombre inconnu doit
 * dégrader, pas planter. Les appelants traitent déjà le cas vide, puisqu'une
 * case de catégorie inconnue était déjà sautée.
 */
export function boxPlacements(count: number): readonly TilePlacement[] {
  const rows = BOX_LAYOUTS[count];
  if (!rows) return [];

  const placements: TilePlacement[] = [];
  let index = 0;
  rows.forEach((row, r) => {
    for (let i = 0; i < row.cases; i += 1) {
      placements.push({
        index,
        row: r + 1,
        casesInRow: row.cases,
        height: row.height,
        size: SIZE_BY_ROW[row.cases],
        span: BOX_COLUMNS / row.cases,
        rotate: BOX_ROTATIONS[index % BOX_ROTATIONS.length] ?? 0,
      });
      index += 1;
    }
  });
  return placements;
}

/** Hauteurs de rangée d'une disposition, dans l'ordre. */
export function boxRowHeights(count: number): readonly number[] {
  return (BOX_LAYOUTS[count] ?? []).map((row) => row.height);
}

/**
 * Largeur d'une case à l'échelle 1, selon le nombre de cases de sa rangée :
 * 323, 156,5 ou 101.
 */
export function boxTileWidth(casesInRow: number): number {
  return (BOX_INNER_WIDTH - BOX_GAP * (casesInRow - 1)) / casesInRow;
}

/**
 * Largeur utile pour du texte dans une case, à l'échelle 1 : la case moins
 * son pointillé de 2 et sa marge de 8, des deux côtés. Vaut 303, 136,5 ou 81.
 *
 * C'est le nombre qui décide si un intitulé d'édition tient, et c'est
 * pourquoi il vit ici plutôt que dans l'app : le back-office doit appliquer
 * la même règle avant d'enregistrer une case.
 */
export function boxTileTextWidth(casesInRow: number): number {
  return boxTileWidth(casesInRow) - PROMPT_PADDING * 2 - PROMPT_BORDER * 2;
}

// ─── Un intitulé tient-il dans sa case ? ───────────────────────────────

/**
 * La règle qui décide si la question d'une édition peut s'afficher.
 *
 * **Elle vit ici pour qu'il n'y en ait qu'une.** Le back-office doit refuser
 * un intitulé trop long avant de l'enregistrer, et l'app doit le dessiner :
 * deux implémentations divergeraient, et l'équipe découvrirait le défaut une
 * fois l'édition sortie, quand plus personne ne peut la corriger sans casser
 * les bentos déjà composés.
 *
 * Ce que l'app fait, et que cette règle reproduit : un intitulé de plus d'un
 * mot s'affiche sur **deux lignes au plus, sans réduction de police**
 * (`tile-title.ts:47-53`). Au-delà, il est coupé.
 */

/** Marge intérieure d'une case vide, en points, non mise à l'échelle. */
const PROMPT_PADDING = 8;
/** Épaisseur du pointillé d'une case vide (`EMPTY_TILE_BORDER`). */
const PROMPT_BORDER = 2;
/** Taille de l'intitulé à l'échelle de référence (`emptyTileConf`). */
export const PROMPT_FONT_SIZE = 10;
/** Interlettrage de l'intitulé, en points. */
export const PROMPT_LETTER_SPACING = 1.2;
/** Lignes disponibles avant la coupe. */
export const PROMPT_MAX_LINES = 2;

/**
 * Part de la largeur utile au-delà de laquelle un intitulé devient serré.
 *
 * **Pas un refus, un avertissement**, et il est mesuré. La règle s'évalue à
 * l'échelle de référence, où la boîte fait 361 × 512. Elle se dessine plus
 * petit dans le fil, et deux choses la resserrent alors : la taille de police
 * a un plancher à 8, et ni la marge ni le pointillé d'une case vide ne sont
 * mis à l'échelle. La capacité, en largeur utile par point de police, se
 * dégrade donc :
 *
 * ```
 * partage    2,50   police 25   utile 231,5   capacité 9,26
 * composer   1,00   police 10   utile  81,0   capacité 8,10
 * fil 17 Pro 0,94   police  9   utile  74,7   capacité 8,30
 * fil SE     0,88   police  9   utile  68,6   capacité 7,62
 * ```
 *
 * Le fil sur iPhone SE est 6 % plus serré que l'échelle de référence. Un
 * intitulé qui occupe plus de 90 % d'une ligne y risque donc la coupe.
 *
 * ⚠️ Ce n'est pas théorique : « CRÉATEUR DE CONTENU », affiché dans la
 * rangée à trois du bento principal depuis le premier jour, occupe 77,5 des
 * 81 points utiles à l'échelle de référence, soit 96 %. Au calcul, il déborde
 * dans le fil sur iPhone SE. À vérifier sur appareil, cf. le chantier 29.
 */
export const PROMPT_TIGHT_RATIO = 0.9;

/**
 * Largeurs d'avance de Bungee, en em, par caractère.
 *
 * Extraites du vrai fichier de police, `Bungee_400Regular.ttf` de
 * `@expo-google-fonts/bungee` : tables `head`, `hhea`, `hmtx` et `cmap`.
 * `bungee-metrics.test.ts` les redérive du fichier et échoue si elles
 * divergent, donc ce tableau ne peut pas dormir périmé.
 *
 * Recoupées le 16 septembre 2026 avec une mesure au canevas dans un vrai
 * navigateur, police réellement chargée : « LE FILM QUI T'A FAIT PLEURER »
 * donne 199,8 ici contre 199,3 là, soit 0,3 % d'écart.
 */
const BUNGEE_GROUPS: readonly (readonly [string, number])[] = [
  ['  ', 0.225], ['/', 0.347], ["'", 0.356], [',.:;’', 0.384],
  ['-‐', 0.42], ['!', 0.424], ['()', 0.429], ['1', 0.601],
  ['IÎÏ', 0.605], ['F', 0.618], ['7', 0.627], ['CÇ', 0.628],
  ['3', 0.637], ['2', 0.639], ['5', 0.647], ['S', 0.65],
  ['EÈÉÊË', 0.654], ['?T', 0.656], ['Z', 0.66], ['P', 0.682],
  ['J', 0.688], ['69', 0.693], ['L', 0.695], ['YŸ', 0.705],
  ['G', 0.708], ['4', 0.709], ['8', 0.711], ['B', 0.725],
  ['0', 0.727], ['AVÀÂÄ', 0.73], ['+', 0.734],
  ['OQXÔÖ', 0.737], ['R', 0.743], ['DKUÙÛÜ', 0.746],
  ['NÑ', 0.753], ['H', 0.759], ['&', 0.766], ['«»', 0.812],
  ['W', 0.831], ['M', 0.849], ['Æ', 1.005], ['Œ', 1.015],
  ['%', 1.031], ['…', 1.11],
];

const BUNGEE_ADVANCE: ReadonlyMap<string, number> = new Map(
  BUNGEE_GROUPS.flatMap(([chars, width]) =>
    [...chars].map((c) => [c, width] as [string, number]),
  ),
);

/** Largeur du glyphe de remplacement, pour un caractère hors table. */
const BUNGEE_FALLBACK = 1;

/**
 * Largeur d'un texte en Bungee capitales, en points.
 *
 * L'interlettrage s'ajoute après chaque caractère, y compris le dernier :
 * c'est ce que font React Native et le navigateur.
 */
export function bungeeTextWidth(
  text: string,
  fontSize: number = PROMPT_FONT_SIZE,
  letterSpacing: number = PROMPT_LETTER_SPACING,
): number {
  const majuscules = [...text.toUpperCase()];
  let em = 0;
  for (const char of majuscules) {
    em += BUNGEE_ADVANCE.get(char) ?? BUNGEE_FALLBACK;
  }
  return em * fontSize + letterSpacing * majuscules.length;
}

/** Espace où la ligne peut se couper. Les insécables n'en sont pas. */
const COUPURE = /[^\S\u00a0\u2007\u202f]+/;

export type PromptFit = {
  /** L'intitulé s'affiche entier à l'échelle de référence, sans coupe. */
  readonly fits: boolean;
  /**
   * Il tient, mais de justesse : sa ligne la plus longue passe
   * `PROMPT_TIGHT_RATIO`, donc il risque la coupe sur un petit écran.
   */
  readonly tight: boolean;
  /** Lignes nécessaires. Au-delà de deux, l'app coupe. */
  readonly lines: number;
  /** Le mot qui ne tient pas sur une ligne à lui seul, s'il y en a un. */
  readonly tooLongWord: string | null;
  /** Largeur de la ligne la plus longue, en points. */
  readonly widestLine: number;
  /** Largeur utile d'une case de cette rangée, en points. */
  readonly usableWidth: number;
};

/**
 * Un intitulé tient-il dans une case d'une rangée de `casesInRow` ?
 *
 * Retour à la ligne glouton, comme le moteur de texte : chaque mot passe à la
 * ligne suivante dès qu'il ne rentre plus. Un mot plus large qu'une ligne
 * entière ne tient dans aucune disposition, et il est signalé à part pour que
 * le back-office puisse le nommer.
 */
export function promptFit(prompt: string, casesInRow: number): PromptFit {
  const usableWidth = boxTileTextWidth(casesInRow);
  const mots = prompt.trim().split(COUPURE).filter(Boolean);

  if (mots.length === 0) {
    return { fits: false, tight: false, lines: 0, tooLongWord: null, widestLine: 0, usableWidth };
  }

  let lines = 1;
  let courante = '';
  let widestLine = 0;
  for (const mot of mots) {
    if (bungeeTextWidth(mot) > usableWidth) {
      return {
        fits: false, tight: false, lines: PROMPT_MAX_LINES + 1,
        tooLongWord: mot, widestLine: bungeeTextWidth(mot), usableWidth,
      };
    }
    const essai = courante ? `${courante} ${mot}` : mot;
    const largeur = bungeeTextWidth(essai);
    if (largeur <= usableWidth) {
      courante = essai;
      widestLine = Math.max(widestLine, largeur);
    } else {
      lines += 1;
      courante = mot;
      widestLine = Math.max(widestLine, bungeeTextWidth(mot));
    }
  }

  const fits = lines <= PROMPT_MAX_LINES;
  return {
    fits,
    tight: fits && widestLine > usableWidth * PROMPT_TIGHT_RATIO,
    lines,
    tooLongWord: null,
    widestLine,
    usableWidth,
  };
}

// ─── La question sur une case remplie ──────────────────────────────────

/**
 * Lignes au plus de la question d'une édition dans l'étiquette d'une case
 * remplie. Proposition A, validée le 17 septembre 2026.
 */
export const QUESTION_LABEL_MAX_LINES = 2;

/**
 * Plancher de sa taille : 7, en points dans l'app, en pixels dans l'aperçu de
 * lien, en unités de design sur la page web. Le même que celui des tampons.
 */
export const QUESTION_LABEL_MIN_FONT = 7;

/**
 * Coupe un texte en lignes entre les mots, comme un moteur de texte : chaque
 * mot passe à la ligne suivante dès qu'il ne rentre plus, un mot plus large
 * que la ligne reste entier sur la sienne, et une espace insécable ne coupe
 * pas. Même coupure que `promptFit`, la règle du back-office.
 */
export function wrapWords(
  text: string,
  maxWidth: number,
  widthOf: (line: string) => number,
): string[] {
  const mots = text.trim().split(COUPURE).filter(Boolean);
  const lignes: string[] = [];
  let courante = '';
  for (const mot of mots) {
    const essai = courante ? `${courante} ${mot}` : mot;
    if (!courante || widthOf(essai) <= maxWidth) {
      courante = essai;
    } else {
      lignes.push(courante);
      courante = mot;
    }
  }
  if (courante) lignes.push(courante);
  return lignes;
}

export type LabelFit = {
  /** Taille à demander au rendu. */
  readonly fontSize: number;
  /** Les lignes, en capitales, toutes : au-delà de `maxLines`, le rendu coupe. */
  readonly lines: readonly string[];
  /** Largeur de la plus longue, à la taille dessinée. */
  readonly widest: number;
  /** Même au plancher, la question demande plus de `maxLines` lignes. */
  readonly truncated: boolean;
};

export type LabelFitOptions = {
  /**
   * Largeur d'une ligne telle que le rendu la dessine : Bungee dans l'app et
   * sur la page web, Gasoek One dans l'aperçu de lien. Bungee, interlettrage 1,
   * par défaut.
   */
  readonly measure?: (line: string, fontSize: number) => number;
  readonly minFontSize?: number;
  readonly maxLines?: number;
  /** Android seulement : la taille y est arrondie au pixel supérieur. */
  readonly pixelRatio?: number;
};

/**
 * La question d'une édition, prête à dessiner dans l'étiquette d'une case
 * remplie : `fontSize`, ou juste assez moins pour tenir en `maxLines` lignes,
 * sans descendre sous `minFontSize`.
 *
 * **Une seule implémentation pour les trois rendus**, l'app, la page web et
 * l'aperçu de lien : chacun lui passe sa police et sa largeur. Trois copies
 * auraient coupé la même question à trois endroits différents.
 *
 * Mesurée et non confiée au moteur de texte, pour la raison écrite dans
 * `tileTitleScale` côté app : la plateforme rétrécit mal, et satori ne sait
 * ni rétrécir ni couper proprement.
 */
export function fitLabel(
  label: string,
  textWidth: number,
  fontSize: number,
  options: LabelFitOptions = {},
): LabelFit {
  const {
    measure = (line: string, size: number) => bungeeTextWidth(line, size, 1),
    minFontSize = QUESTION_LABEL_MIN_FONT,
    maxLines = QUESTION_LABEL_MAX_LINES,
    pixelRatio,
  } = options;
  const texte = label.trim().toUpperCase();
  const drawn = (size: number) =>
    pixelRatio === undefined ? size : Math.ceil(size * pixelRatio) / pixelRatio;
  const snapped = (size: number) =>
    pixelRatio === undefined ? size : (Math.floor(size * pixelRatio) - 0.01) / pixelRatio;
  const lignesA = (size: number) =>
    textWidth <= 0
      ? [texte]
      : wrapWords(texte, textWidth, (line) => measure(line, drawn(size)));
  const tient = (size: number) => lignesA(size).length <= maxLines;

  let taille = fontSize;
  if (!tient(fontSize)) {
    const plancher = Math.min(fontSize, minFontSize);
    if (!tient(plancher)) {
      taille = plancher;
    } else {
      let ok = plancher;
      let trop = fontSize;
      // Vingt pas : il reste moins d'un cent-millième de point.
      for (let pas = 0; pas < 20; pas++) {
        const milieu = (ok + trop) / 2;
        if (tient(snapped(milieu))) ok = milieu;
        else trop = milieu;
      }
      taille = Math.max(plancher, snapped(ok));
    }
  }
  const lines = texte ? lignesA(taille) : [];
  const widest = lines.reduce((max, line) => Math.max(max, measure(line, drawn(taille))), 0);
  return { fontSize: taille, lines, widest, truncated: lines.length > maxLines };
}

// ─── Hash stable ───────────────────────────────────────────────────────

/**
 * djb2. Déterministe, stable entre plateformes et entre versions de Node,
 * suffisant pour distribuer quelques dizaines de valeurs.
 *
 * Le `| 0` force l'arithmétique 32 bits signée à chaque tour, sinon le
 * cumul dépasse `Number.MAX_SAFE_INTEGER` et le résultat dériverait selon
 * la précision flottante.
 */
export function stableHash(input: string): number {
  let h = 5381;
  for (let i = 0; i < input.length; i++) {
    h = ((h << 5) + h + input.charCodeAt(i)) | 0;
  }
  return Math.abs(h);
}

// ─── Palettes ──────────────────────────────────────────────────────────

export type Palette = {
  /** Couleurs du dégradé, de la première à la dernière étape. */
  readonly colors: readonly [string, string, ...string[]];
  /** Origine du dégradé, en coordonnées normalisées (0..1). */
  readonly start: { readonly x: number; readonly y: number };
  /** Fin du dégradé, en coordonnées normalisées (0..1). */
  readonly end: { readonly x: number; readonly y: number };
  /** Couleur du texte posé sur la tuile. */
  readonly ink: string;
  /** Couleur d'accent (badges, séparateurs). */
  readonly accent: string;
};

/**
 * Dégradés de repli, utilisés quand un item n'a pas d'illustration.
 *
 * `neutral` est le repli explicite et n'entre jamais dans la rotation
 * décorative (cf. `DECORATIVE_PALETTE_KEYS`).
 */
export const PALETTES = {
  duneSand: {
    colors: ['#c89968', '#8b5e34', '#4a2f1a'],
    start: { x: 0.2, y: 0 },
    end: { x: 0.8, y: 1 },
    ink: '#ffffff',
    accent: '#ffd599',
  },
  severance: {
    colors: ['#e8eef3', '#b8c5d1', '#4a5a6e'],
    start: { x: 0.5, y: 0 },
    end: { x: 0.5, y: 1 },
    ink: '#0a1a2e',
    accent: '#5a8fb8',
  },
  charliBrat: {
    colors: ['#c4f542', '#8fd61c', '#5a8d10'],
    start: { x: 0, y: 0 },
    end: { x: 1, y: 1 },
    ink: '#0a0a0a',
    accent: '#0a0a0a',
  },
  espresso: {
    colors: ['#f5d090', '#d49855', '#8b5a2b'],
    start: { x: 0, y: 0 },
    end: { x: 1, y: 1 },
    ink: '#ffffff',
    accent: '#3a1f08',
  },
  squeezie: {
    colors: ['#4b3d8f', '#2a1f5c'],
    start: { x: 0.2, y: 0 },
    end: { x: 0.8, y: 1 },
    ink: '#ffffff',
    accent: '#ff4477',
  },
  tokyo: {
    colors: ['#ff5577', '#ff8855', '#ffcc88'],
    start: { x: 0.5, y: 0 },
    end: { x: 0.5, y: 1 },
    ink: '#ffffff',
    accent: '#ffffff',
  },
  shogun: {
    colors: ['#1a2530', '#3a1e1e', '#d4202c'],
    start: { x: 0.5, y: 0 },
    end: { x: 0.5, y: 1 },
    ink: '#ffffff',
    accent: '#d4a85a',
  },
  fallout: {
    colors: ['#c9b270', '#7a6438', '#2a1e10'],
    start: { x: 0.2, y: 0 },
    end: { x: 0.8, y: 1 },
    ink: '#0a0a0a',
    accent: '#3eef74',
  },
  weeknd: {
    colors: ['#1a0510', '#5a0a20', '#d4202c'],
    start: { x: 0.5, y: 0 },
    end: { x: 0.5, y: 1 },
    ink: '#ffffff',
    accent: '#ffffff',
  },
  seoul: {
    colors: ['#ff88aa', '#ffaadd', '#aaccff'],
    start: { x: 0.5, y: 0 },
    end: { x: 0.5, y: 1 },
    ink: '#0a0a0a',
    accent: '#0a0a0a',
  },
  /** Repli neutre : item sans visuel et sans palette attribuée. */
  neutral: {
    colors: ['#fbf3de', '#f5e8c9'],
    start: { x: 0, y: 0 },
    end: { x: 1, y: 1 },
    ink: '#0a0a0a',
    accent: '#0a0a0a',
  },
} as const satisfies Record<string, Palette>;

export type PaletteKey = keyof typeof PALETTES;

/** Palettes entrant dans la rotation décorative, `neutral` exclue. */
export const DECORATIVE_PALETTE_KEYS: readonly PaletteKey[] = (
  Object.keys(PALETTES) as PaletteKey[]
).filter((key) => key !== 'neutral');

/**
 * Palette d'un item, dérivée de son identifiant.
 *
 * ⚠️ Historiquement, l'app dérivait la palette de **l'index de ligne** du
 * résultat Supabase (`PALETTE_KEYS[idx % ...]`). PostgreSQL ne garantit
 * aucun ordre sans `ORDER BY` : le même bento pouvait donc changer de
 * couleurs d'un chargement à l'autre, et n'avait aucune raison d'être
 * identique entre l'app, la page web et l'image de partage.
 *
 * Le hash de l'identifiant supprime le problème : même item, même palette,
 * partout et pour toujours.
 */
export function paletteKeyForItem(itemId: string): PaletteKey {
  const keys = DECORATIVE_PALETTE_KEYS;
  return keys[stableHash(itemId) % keys.length] ?? 'neutral';
}

// ─── Avatars Popy ──────────────────────────────────────────────────────

/**
 * Variantes de mascotte, dans l'ordre attendu par `popyKeyForPseudo`.
 * L'ordre est significatif : le changer réattribuerait un autre Popy à
 * chaque utilisateur existant.
 */
export const POPY_KEYS = [
  'content',
  'intello',
  'fille',
  'gene',
  'nani',
  'diable',
] as const;

export type PopyKey = (typeof POPY_KEYS)[number];

/**
 * Avatar déterministe par pseudo, insensible à la casse : le Popy d'un compte
 * qui n'en a pas choisi. Chaque app mappe ensuite la clé vers son propre
 * fichier d'image.
 */
export function popyKeyForPseudo(pseudo: string): PopyKey {
  return POPY_KEYS[stableHash(pseudo.toLowerCase()) % POPY_KEYS.length] ?? 'content';
}

/** Vrai pour une des six clés de `POPY_KEYS`. */
export function isPopyKey(value: unknown): value is PopyKey {
  return typeof value === 'string' && (POPY_KEYS as readonly string[]).includes(value);
}

/**
 * Le Popy d'un compte : celui qu'il a choisi, `users.avatar`, ou celui de son
 * pseudo (chantier 21, D7). Une valeur inconnue se lit comme pas de choix,
 * pour qu'une clé ajoutée en base avant les clients ne fasse rien planter.
 */
export function popyKeyFor(pseudo: string, avatar: string | null | undefined): PopyKey {
  return isPopyKey(avatar) ? avatar : popyKeyForPseudo(pseudo);
}

/**
 * La couleur de chaque Popy, derrière lui quand il dit une médaille du
 * chantier 27 ou l'auteur d'une notification : la même dans l'app et sur le
 * web.
 */
export const POPY_ACCENTS: Readonly<Record<PopyKey, string>> = {
  content: '#fbbf24',
  intello: '#3b82a8',
  fille: '#ff5588',
  gene: '#8b5cf6',
  nani: '#2ec4b6',
  diable: '#e63946',
};

const VISITS_NUMBER = new Intl.NumberFormat('fr-FR');

/**
 * « 0 visite », « 1 visite », « 1 234 visites » : le compteur de visites d'un
 * bento, chantier 8, écrit pareil sur la landing et dans l'app. Zéro et un au
 * singulier, et une espace insécable entre le nombre et le mot : ils ne se
 * séparent jamais en fin de ligne.
 */
export function formatVisits(count: number): string {
  return `${VISITS_NUMBER.format(count)}\u00a0${count < 2 ? 'visite' : 'visites'}`;
}

/**
 * « 1 abonné », « 4 abonnés », « 1 234 abonnements » : les nombres du
 * chantier 23 (D14), écrits comme les visites, pareil sur la landing et dans
 * l'app.
 */
export function formatFollowCount(count: number, word: 'abonné' | 'abonnement' | 'demande'): string {
  return `${VISITS_NUMBER.format(count)}\u00a0${count < 2 ? word : `${word}s`}`;
}

/**
 * Ce que la ligne de date ajoute après la date, chantier 23 (D2, D9, D16) :
 * le nombre d'abonnés dès le premier, à défaut celui des abonnements, puis
 * les demandes, que la base ne rend qu'à leur titulaire. `null` quand il n'y
 * a rien à dire : la ligne reste alors celle d'avant, au pixel près.
 */
export function followSegment(
  counts: { followers: number; following: number; requests?: number | null } | null | undefined,
): string | null {
  if (!counts) return null;
  const parts: string[] = [];
  if (counts.followers > 0) parts.push(formatFollowCount(counts.followers, 'abonné'));
  else if (counts.following > 0) parts.push(formatFollowCount(counts.following, 'abonnement'));
  const requests = counts.requests ?? 0;
  if (requests > 0) parts.push(formatFollowCount(requests, 'demande'));
  return parts.length > 0 ? parts.join(' · ') : null;
}

// ─── Chantier 25 : les comptes Instagram et TikTok ───────────────────────

/** Les deux réseaux, dans l'ordre où l'app et le web les montrent (D2). */
export const SOCIAL_NETWORKS = ['instagram', 'tiktok'] as const;
export type SocialNetworkName = (typeof SOCIAL_NETWORKS)[number];

export const SOCIAL_LABELS: Readonly<Record<SocialNetworkName, string>> = {
  instagram: 'Instagram',
  tiktok: 'TikTok',
};

/** Ce que l'on reconnaît d'une adresse de profil collée, réseau par réseau. */
const PROFILE_URL: Readonly<Record<SocialNetworkName, RegExp>> = {
  instagram: /^(?:https?:\/\/)?(?:www\.|m\.)?instagram\.com\/([^/?#\s]+)/i,
  tiktok: /^(?:https?:\/\/)?(?:www\.|m\.)?tiktok\.com\/@([^/?#\s]+)/i,
};

/**
 * Une saisie réduite à un pseudo (D4) : une adresse de profil collée donne
 * son pseudo, les « @ » de tête et les blancs partent, tout passe en
 * minuscules. `null` pour une saisie vide. Le format n'est pas vérifié ici,
 * cf. `isValidHandle`.
 */
export function handleFromInput(network: SocialNetworkName, input: string): string | null {
  const trimmed = input.trim();
  if (!trimmed) return null;
  const fromUrl = PROFILE_URL[network].exec(trimmed)?.[1];
  const handle = (fromUrl ?? trimmed).replace(/^@+/, '').toLowerCase();
  return handle || null;
}

/** Le format de chaque réseau, celui que tient la base (§4.1 du chantier 25). */
export function isValidHandle(network: SocialNetworkName, handle: string): boolean {
  if (network === 'instagram') {
    return /^[a-z0-9._]{1,30}$/.test(handle) && !/(^\.|\.$|\.\.)/.test(handle);
  }
  return /^[a-z0-9._]{2,24}$/.test(handle) && !/\.$/.test(handle);
}

/** L'adresse du profil sur le réseau (D5) : l'app du réseau l'ouvre si elle est là. */
export function socialProfileUrl(network: SocialNetworkName, handle: string): string {
  const safe = encodeURIComponent(handle);
  return network === 'instagram' ? `https://www.instagram.com/${safe}/` : `https://www.tiktok.com/@${safe}`;
}

// ─── Chantier 27 : les succès ────────────────────────────────────────────

/**
 * Les huit succès du lancement, dans l'ordre où l'app et le web les montrent
 * (§2 de la spécification, D4, D22) : les bentos, les items proposés, les
 * abonnés. Les règles vivent dans la base (D5) ; ici, le nom de chaque
 * médaille, ce qu'elle dit et son Popy (D6), pareils partout.
 */
export const ACHIEVEMENT_KEYS: readonly AchievementKey[] = [
  'first_bento',
  'three_bentos',
  'same_item_ten',
  'first_item',
  'five_items',
  'ten_items',
  'first_follower',
  'ten_followers',
];

export type AchievementMeta = {
  /** Le nom de la médaille, sous son Popy. */
  title: string;
  /** Ce qu'elle dit, pour le lecteur d'écran (D12). */
  description: string;
  /**
   * Ce qu'elle récompense, en une phrase, dans la feuille qu'ouvre la médaille
   * touchée (retour de recette de la 2.0.0, 1er décembre 2026, D3) : la règle
   * de §2 de la spécification, telle que la base l'applique.
   */
  rule: string;
  popy: PopyKey;
};

export const ACHIEVEMENTS: Readonly<Record<AchievementKey, AchievementMeta>> = {
  first_bento: {
    title: 'Premier bento',
    description: 'Un bento publié',
    rule: 'Se débloque en publiant un premier bento.',
    popy: 'content',
  },
  three_bentos: {
    title: 'Trois bentos',
    description: 'Trois bentos publiés',
    rule: 'Se débloque au troisième bento publié, éditions comprises.',
    popy: 'fille',
  },
  same_item_ten: {
    title: 'Inconditionnel',
    description: 'Le même item dans dix bentos',
    rule: 'Se débloque quand un même item est dans dix bentos publiés.',
    popy: 'gene',
  },
  first_item: {
    title: 'Défricheur',
    description: "Un item validé par l'équipe",
    rule: "Se débloque quand l'équipe valide un premier item proposé.",
    popy: 'intello',
  },
  five_items: {
    title: 'Éclaireur',
    description: 'Cinq items validés',
    rule: 'Se débloque au cinquième item proposé et validé.',
    popy: 'nani',
  },
  ten_items: {
    title: 'Pionnier',
    description: 'Dix items validés',
    rule: 'Se débloque au dixième item proposé et validé.',
    popy: 'diable',
  },
  first_follower: {
    title: 'Premier abonné',
    description: 'Un premier abonné',
    rule: 'Se débloque avec un premier abonné.',
    popy: 'fille',
  },
  ten_followers: {
    title: 'Dix abonnés',
    description: 'Dix abonnés',
    rule: 'Se débloque au dixième abonné.',
    popy: 'content',
  },
};

/** Vrai pour une des huit clés : une clé ajoutée en base avant les clients se saute. */
export function isAchievementKey(value: unknown): value is AchievementKey {
  return typeof value === 'string' && (ACHIEVEMENT_KEYS as readonly string[]).includes(value);
}

export type ShownAchievement = AchievementMeta & { key: AchievementKey; unlockedAt: string };

/**
 * Les médailles d'un compte, prêtes à montrer : celles qu'on connaît, une
 * fois chacune, dans l'ordre du catalogue (D22). Vide, la section ne s'affiche
 * pas (D11).
 */
export function shownAchievements(
  rows: readonly { key: string; unlocked_at: string }[] | null | undefined,
): ShownAchievement[] {
  const byKey = new Map<string, string>();
  for (const row of rows ?? []) if (!byKey.has(row.key)) byKey.set(row.key, row.unlocked_at);
  return ACHIEVEMENT_KEYS.flatMap((key) => {
    const unlockedAt = byKey.get(key);
    return unlockedAt === undefined ? [] : [{ key, unlockedAt, ...ACHIEVEMENTS[key] }];
  });
}

/** Ce que lit le lecteur d'écran sur une médaille (D12) : « Premier bento : un bento publié ». */
export function achievementLabel(key: AchievementKey): string {
  const { title, description } = ACHIEVEMENTS[key];
  return `${title} : ${description.charAt(0).toLowerCase()}${description.slice(1)}`;
}

// ─── Chantier 42 : les succès en base ────────────────────────────────────

/**
 * Les onze compteurs, dans l'ordre où le back-office les propose (§6.2 de la
 * spécification ; les deux de la collection au 43, §6.6 ; celui des échanges
 * au 47, celui de la série au 59). La liste est tenue par la base : un compteur neuf
 * demande une migration et du code.
 */
export const ACHIEVEMENT_COUNTERS: readonly AchievementCounter[] = [
  'bentos_published',
  'edition_bentos_published',
  'items_validated',
  'same_item_bentos',
  'followers',
  'comments',
  'account_days',
  'distinct_vignettes',
  'complete_boxes',
  'trades',
  'streak_days',
];

export type AchievementCounterMeta = {
  /** Ce qu'il compte, tel que le back-office le propose. */
  label: string;
  /** L'unité, au singulier et au pluriel : « 3 sur 5 items validés ». Vide : « 41/365 ». */
  one: string;
  many: string;
  /** Le bouton du geste dans la feuille d'un succès à débloquer (§8.2), ou aucun. */
  action: string | null;
};

export const ACHIEVEMENT_COUNTER_META: Readonly<Record<AchievementCounter, AchievementCounterMeta>> = {
  bentos_published: {
    label: 'Bentos publiés, éditions comprises',
    one: 'bento',
    many: 'bentos',
    action: 'Composer un bento',
  },
  edition_bentos_published: {
    label: 'Bentos d’édition publiés',
    one: 'bento d’édition',
    many: 'bentos d’édition',
    action: 'Composer un bento',
  },
  items_validated: {
    label: 'Items proposés et validés, fusions comprises',
    one: 'item validé',
    many: 'items validés',
    action: 'Proposer un item',
  },
  same_item_bentos: {
    label: 'Bentos publiés avec un même item',
    one: 'bento',
    many: 'bentos',
    action: 'Composer un bento',
  },
  followers: { label: 'Abonnés acceptés', one: 'abonné', many: 'abonnés', action: 'Partager mon bento' },
  comments: {
    label: 'Commentaires visibles sous les bentos des autres',
    one: 'commentaire',
    many: 'commentaires',
    action: 'Voir La table',
  },
  account_days: { label: 'Jours depuis la création du profil', one: '', many: '', action: null },
  distinct_vignettes: {
    label: 'Vignettes différentes, doubles non comptés (collection)',
    one: 'vignette',
    many: 'vignettes',
    action: null,
  },
  complete_boxes: {
    label: 'Boîtes de vignettes complètes (collection)',
    one: 'boîte complète',
    many: 'boîtes complètes',
    action: null,
  },
  trades: { label: 'Échanges de vignettes réussis (collection)', one: 'échange', many: 'échanges', action: null },
  streak_days: {
    label: 'Jours de la plus longue série (quiz)',
    one: 'jour de série',
    many: 'jours de série',
    action: 'Jouer aux quiz',
  },
};

/** Les neuf Popys d'une médaille, les fichiers `popy-<nom>.png` de la marque. */
export const ACHIEVEMENT_POPYS: readonly AchievementPopy[] = [
  'content',
  'intello',
  'fille',
  'gene',
  'nani',
  'diable',
  'enerve',
  'intello-enerve',
  'malade',
];

/** Les sept teintes d'une médaille, dans l'ordre du garde-manger. */
export const ACHIEVEMENT_TINTS: readonly AchievementTint[] = [
  'yolk',
  'ume',
  'thon',
  'sakura',
  'shiso',
  'ramune',
  'wasabi',
];

/**
 * La couleur du disque d'une médaille : la nuance 300 de chaque teinte du
 * design, la même que `pantryTone` dans l'app (un test de l'app y veille),
 * pour le back-office et le site.
 */
export const ACHIEVEMENT_TINT_HEX: Readonly<Record<AchievementTint, string>> = {
  yolk: '#ffc845',
  ume: '#ff8b7b',
  thon: '#ffb25c',
  sakura: '#ffadc6',
  shiso: '#c3a8ff',
  ramune: '#7fdaeb',
  wasabi: '#b5d88a',
};

export function isAchievementCounter(value: unknown): value is AchievementCounter {
  return typeof value === 'string' && (ACHIEVEMENT_COUNTERS as readonly string[]).includes(value);
}

export function isAchievementPopy(value: unknown): value is AchievementPopy {
  return typeof value === 'string' && (ACHIEVEMENT_POPYS as readonly string[]).includes(value);
}

export function isAchievementTint(value: unknown): value is AchievementTint {
  return typeof value === 'string' && (ACHIEVEMENT_TINTS as readonly string[]).includes(value);
}

/**
 * « 1 item validé », « 5 items validés », « 365 jours » : un seuil et l'unité
 * de son compteur. L'ancienneté se dit en jours.
 */
export function achievementCount(counter: AchievementCounter, n: number): string {
  if (counter === 'account_days') return `${n}\u00a0${n > 1 ? 'jours' : 'jour'}`;
  const meta = ACHIEVEMENT_COUNTER_META[counter];
  return `${n}\u00a0${n > 1 ? meta.many : meta.one}`;
}

/**
 * La progression d'un succès à débloquer : « 3 / 5 items validés », et pour
 * l'ancienneté « 41/365 » (D22 de la roadmap).
 */
export function achievementProgressLabel(counter: AchievementCounter, value: number, threshold: number): string {
  const shown = Math.min(value, threshold);
  if (counter === 'account_days') return `${shown}/${threshold}`;
  const meta = ACHIEVEMENT_COUNTER_META[counter];
  return `${shown} / ${threshold}\u00a0${threshold > 1 ? meta.many : meta.one}`;
}

/** Un succ\u00e8s du catalogue (`achievement_catalogue`), tel que l'app et le site s'en servent. */
export type CatalogueAchievement = {
  key: string;
  /**
   * Le compteur, ou `null` pour un compteur qu'une base plus r\u00e9cente conna\u00eet
   * et pas cette version (ceux des vignettes, aux chantiers 43 \u00e0 47) : la
   * m\u00e9daille se montre, sans progression ni bouton du geste.
   */
  counter: AchievementCounter | null;
  threshold: number;
  title: string;
  /** La r\u00e8gle, dans la feuille d'un succ\u00e8s \u00e0 d\u00e9bloquer. */
  rule: string;
  /** Ce qu'il r\u00e9compense, dans la feuille d'un obtenu. */
  reward: string;
  tip: string;
  popy: AchievementPopy;
  tint: AchievementTint;
  position: number;
  active: boolean;
};

const catalogueText = (value: unknown): string => (typeof value === 'string' ? value : '');

/**
 * Le catalogue tel que la base le rend, v\u00e9rifi\u00e9 ligne \u00e0 ligne, dans l'ordre
 * du back-office : ce qui vient du r\u00e9seau ne fait jamais tomber une page. Une
 * ligne sans cl\u00e9, sans titre ou sans seuil se saute ; une Popy ou une teinte
 * inconnues prennent celles de Premier bento ; un compteur inconnu devient
 * `null`. Une cl\u00e9 en double garde sa premi\u00e8re ligne. Le m\u00eame pour l'app et le
 * site (\u00a79 du chantier 42).
 */
export function parseAchievementCatalogue(data: unknown): CatalogueAchievement[] {
  if (!Array.isArray(data)) return [];
  const seen = new Set<string>();
  const items: CatalogueAchievement[] = [];
  data.forEach((row: unknown, index) => {
    if (!row || typeof row !== 'object') return;
    const r = row as Record<string, unknown>;
    const key = catalogueText(r.key);
    const title = catalogueText(r.title).trim();
    const threshold = r.threshold;
    if (!key || !title || seen.has(key)) return;
    if (typeof threshold !== 'number' || !Number.isInteger(threshold) || threshold < 1) return;
    seen.add(key);
    items.push({
      key,
      counter: isAchievementCounter(r.counter) ? r.counter : null,
      threshold,
      title,
      rule: catalogueText(r.rule),
      reward: catalogueText(r.reward),
      tip: catalogueText(r.tip),
      popy: isAchievementPopy(r.popy) ? r.popy : 'content',
      tint: isAchievementTint(r.tint) ? r.tint : 'yolk',
      position: typeof r.position === 'number' && Number.isFinite(r.position) ? r.position : index,
      active: r.active !== false,
    });
  });
  return items.sort((a, b) => a.position - b.position || (a.key < b.key ? -1 : a.key > b.key ? 1 : 0));
}

/**
 * \u00ab 4 sur 11 \u00bb (b04, D8) : ses obtenus, sur les succ\u00e8s actifs plus les
 * inactifs qu'il a. Une cl\u00e9 obtenue que le catalogue ne conna\u00eet pas ne compte
 * pas.
 */
export function countAchievements(
  items: readonly Pick<CatalogueAchievement, 'key' | 'active'>[],
  unlocked: ReadonlySet<string>,
): { unlocked: number; total: number } {
  let got = 0;
  let total = 0;
  for (const a of items) {
    const has = unlocked.has(a.key);
    if (has) got += 1;
    if (has || a.active) total += 1;
  }
  return { unlocked: got, total };
}

/** \u00ab 4 sur 11 \u00bb. */
export function tallyLabel(tally: { unlocked: number; total: number }): string {
  return `${tally.unlocked} sur ${tally.total}`;
}

/** \u00ab 4 sur 11 obtenus \u00bb : ce que lit le lecteur d'\u00e9cran. */
export function tallyAccessibilityLabel(tally: { unlocked: number; total: number }): string {
  return `${tally.unlocked} sur ${tally.total} obtenus`;
}

// ─── Chantier 43 : la collection ───────────────────────────────────────

/*
 * Les mots, les limites, le catalogue et la géométrie des boîtes de
 * vignettes, les mêmes pour l'app, le back-office et le site (§8.1 de
 * `docs/UX-43-ALBUM-VIGNETTES.md`). La base garde les règles ; ces listes
 * fermées disent ce que cette version sait montrer.
 */

/** Les types d'une série, dans l'ordre du back-office. */
export const VIGNETTE_SERIES_KINDS: readonly VignetteSeriesKind[] = ['permanent', 'edition', 'episode', 'event'];

/** Une Popy, une photo détourée, une photo pleine, une image 16:9, une réplique. */
export const VIGNETTE_CONTENTS: readonly VignetteContent[] = ['popy', 'cutout', 'full', 'wide', 'quote'];

/** Les contenus faits d'une image envoyée au back-office. */
export type VignetteImageContent = Extract<VignetteContent, 'cutout' | 'full' | 'wide'>;

/** Le contenu se compose-t-il d'une image (photo détourée, photo pleine, image 16:9) ? */
export function isImageContent(content: string): content is VignetteImageContent {
  return content === 'cutout' || content === 'full' || content === 'wide';
}

/** Les quatre raretés, de la plus courante à la plus rare. */
export const VIGNETTE_RARITIES: readonly VignetteRarity[] = ['common', 'rare', 'shiny', 'legendary'];

/** D'où vient un exemplaire : le don de l'équipe seul au 43. */
export const VIGNETTE_COPY_SOURCES: readonly VignetteCopySource[] = ['gift', 'capsule', 'code', 'event', 'trade'];

/** Le nom d'une rareté, sur la pastille et dans les fiches. */
export const RARITY_LABELS: Readonly<Record<VignetteRarity, string>> = {
  common: 'Courante',
  rare: 'Rare',
  shiny: 'Brillante',
  legendary: 'Légendaire',
};

/** Les limites de la base, en caractères (`char_length`). */
export const SERIES_TEXT_MAX = { name: 40, intro: 280 } as const;

export const VIGNETTE_TEXT_MAX = {
  name: 40,
  quoteText: 120,
  quoteEpisode: 40,
  provenance: 60,
  backText: 220,
  guestConsentNote: 200,
} as const;

/** Le plus de cases d'une boîte (D5) ; une boîte en a au moins une. */
export const SERIES_SIZE_MAX = 9;

export function isVignetteSeriesKind(value: unknown): value is VignetteSeriesKind {
  return typeof value === 'string' && (VIGNETTE_SERIES_KINDS as readonly string[]).includes(value);
}

export function isVignetteContent(value: unknown): value is VignetteContent {
  return typeof value === 'string' && (VIGNETTE_CONTENTS as readonly string[]).includes(value);
}

export function isVignetteRarity(value: unknown): value is VignetteRarity {
  return typeof value === 'string' && (VIGNETTE_RARITIES as readonly string[]).includes(value);
}

export function isVignetteCopySource(value: unknown): value is VignetteCopySource {
  return typeof value === 'string' && (VIGNETTE_COPY_SOURCES as readonly string[]).includes(value);
}

/**
 * Les rangées d'une boîte (E1, D15 du design) : `[vignettes de la rangée,
 * largeur de chacune en sixièmes du plateau]`, pour 1 à 9 cases. Des rangées
 * de deux portent le nom, celles de trois non.
 */
export const BOX_ROWS: Readonly<Record<number, readonly (readonly [number, 2 | 3])[]>> = {
  1: [[1, 3]],
  2: [[2, 3]],
  3: [[3, 2]],
  4: [
    [2, 3],
    [2, 3],
  ],
  5: [
    [3, 2],
    [2, 2],
  ],
  6: [
    [3, 2],
    [3, 2],
  ],
  7: [
    [2, 2],
    [3, 2],
    [2, 2],
  ],
  8: [
    [3, 2],
    [2, 2],
    [3, 2],
  ],
  9: [
    [3, 2],
    [3, 2],
    [3, 2],
  ],
};

/** Les rangées d'une boîte de `size` cases ; vide hors de 1 à 9. */
export function boxRows(size: number): readonly (readonly [number, 2 | 3])[] {
  return BOX_ROWS[size] ?? [];
}

/** Une vignette du catalogue, telle que l'app, le back-office et le site la montrent. */
export type CatalogueVignette = {
  id: string;
  /** La case, de 1 à la taille de la boîte. */
  number: number;
  name: string;
  content: VignetteContent;
  popy: AchievementPopy | null;
  /** L'adresse brute du Supabase du site, à lire par l'optimiseur (D8). */
  imageUrl: string | null;
  quoteText: string | null;
  quoteEpisode: string | null;
  quoteDate: string | null;
  tint: AchievementTint;
  rarity: VignetteRarity;
  provenance: string | null;
  backText: string | null;
  /**
   * Chantier 44 (D3, D20) : la vignette d'une édition pas encore sortie,
   * masquée par la base ; la date de sortie de l'édition. Son nom et sa
   * provenance sont alors la silhouette datée, « Édition du lundi 18
   * janvier », son contenu un paysage sans image.
   */
  upcomingAt?: string;
  /**
   * Chantier 45 (§6.5) : le code d'épisode de la case, ouvert ou à venir.
   * Tant qu'il n'est pas ouvert, la base masque la vignette (D16) : son nom
   * et sa provenance sont ceux de la case à venir, « Épisode 11, saison 2 ».
   */
  episodeCode?: EpisodeCodeCase;
  /**
   * Chantier 46 (§3.7) : le salon de sa série, pour le badge posé sur
   * l'image ; pour une légendaire, son jour et son tirage.
   */
  event?: VignetteEvent;
};

/** Chantier 46 : le salon d'une vignette, tel que le catalogue le dit. */
export type VignetteEvent = {
  /** 18 signes au plus : le badge, à la place du logo. */
  name: string;
  logoUrl: string | null;
  /** Le jour où elle se donne, `AAAA-MM-JJ` ; `null` tant qu'il n'est pas choisi. */
  day: string | null;
  /** Son tirage, pour « 37/200 ». */
  total: number | null;
};

/** Chantier 46 (§3.1) : le salon d'une série d'événement. */
export type SeriesEvent = {
  name: string;
  place: string;
  stand: string | null;
  /** Ses jours, `AAAA-MM-JJ`, à Paris. */
  startsOn: string;
  endsOn: string;
  logoUrl: string | null;
};

/** Chantier 45 (§6.5) : le code d'épisode d'une case, tel que le catalogue le dit. */
export type EpisodeCodeCase = {
  /** Sa saison (D25), `null` quand la base ne la dit pas. */
  episodeSeason: number | null;
  /** Le numéro de l'épisode, `null` pour un épisode sans numéro. */
  episodeNumber: number | null;
  /** Son ouverture, dite à l'antenne. */
  opensAt: string;
  /** Sa fin, ou sa coupure quand elle vient avant ; `null` sans fin. */
  endsAt: string | null;
  /** Pas encore ouvert : la vignette est masquée. */
  upcoming: boolean;
};

/** Ce qu'une case d'épisode masquée affiche : son nom et sa provenance (chantier 45). */
export type UpcomingEpisodeCase = { name: string; provenance: string | null };

/** Une série du catalogue et ses vignettes, dans l'ordre des cases. */
export type CatalogueSeries = {
  id: string;
  name: string;
  intro: string | null;
  kind: VignetteSeriesKind;
  position: number;
  /** Retirée : seulement dans l'album de qui en possède un exemplaire. */
  retired: boolean;
  coverUrl: string | null;
  tint: AchievementTint;
  /** Le nombre de cases, de 1 à 9 : celui de ses vignettes. */
  size: number;
  /** Chantier 44 (§6.5) : ses vignettes sortent des capsules ; faux sans la colonne. */
  inCapsules: boolean;
  /** Chantier 46 : son salon, pour une série d'événement qui a le sien. */
  event?: SeriesEvent;
  vignettes: CatalogueVignette[];
};

const optionalText = (value: unknown): string | null =>
  typeof value === 'string' && value.trim() ? value : null;

const isCase = (value: unknown, size: number): value is number =>
  typeof value === 'number' && Number.isInteger(value) && value >= 1 && value <= size;

/**
 * Le catalogue tel que `collection_catalogue` le rend, une ligne par vignette,
 * vérifié ligne à ligne : ce qui vient du réseau ne fait jamais tomber un
 * écran. Une ligne sans identifiant, sans nom ou d'un contenu, d'une rareté
 * ou d'un type de série que cette version ne connaît pas se saute ; une série
 * dont une case manque alors, ou qui n'a pas exactement les cases annoncées,
 * se saute entière, car sa boîte ne se dessinerait pas juste. Une teinte
 * inconnue prend le jaune, une Popy inconnue « content ». Séries dans l'ordre
 * de l'album, vignettes dans l'ordre des cases.
 *
 * Chantier 44 (D3) : la vignette d'une édition pas encore sortie arrive
 * masquée, sans nom ni contenu, avec la date de son édition. `upcomingName`
 * en écrit la silhouette datée ; sans lui, ou sans date lisible, sa série se
 * saute comme avant.
 *
 * Chantier 45 (D16) : la case d'une série d'épisode arrive masquée tant que
 * son code ne s'est pas ouvert, sans date d'édition, avec le numéro de
 * l'épisode et l'ouverture du code quand il existe. `upcomingEpisode` en
 * écrit le nom et la provenance ; sans lui, sa série se saute. Chaque case
 * qui a un code d'épisode le porte dans `episodeCode`.
 */
export function parseCollectionCatalogue(
  data: unknown,
  options: {
    upcomingName?: (releasedAt: string) => string | null;
    upcomingEpisode?: (code: {
      episodeSeason: number | null;
      episodeNumber: number | null;
      opensAt: string | null;
    }) => UpcomingEpisodeCase | null;
  } = {},
): CatalogueSeries[] {
  if (!Array.isArray(data)) return [];
  const series = new Map<string, CatalogueSeries>();
  const broken = new Set<string>();
  for (const row of data) {
    if (!row || typeof row !== 'object') continue;
    const r = row as Record<string, unknown>;
    const seriesId = optionalText(r.series_id);
    const size = r.series_size;
    if (!seriesId || typeof size !== 'number' || !Number.isInteger(size) || size < 1 || size > SERIES_SIZE_MAX) continue;
    let s = series.get(seriesId);
    if (!s) {
      const name = optionalText(r.series_name);
      const kind = r.series_kind;
      const event = parseSeriesEvent(r);
      s = {
        id: seriesId,
        name: name ?? '',
        intro: optionalText(r.series_intro),
        kind: isVignetteSeriesKind(kind) ? kind : 'permanent',
        position: typeof r.series_position === 'number' && Number.isFinite(r.series_position) ? r.series_position : 0,
        retired: r.series_retired === true,
        coverUrl: optionalText(r.series_cover_url),
        tint: isAchievementTint(r.series_tint) ? r.series_tint : 'yolk',
        size,
        inCapsules: r.series_in_capsules === true,
        ...(event ? { event } : {}),
        vignettes: [],
      };
      series.set(seriesId, s);
      if (!name || !isVignetteSeriesKind(kind)) broken.add(seriesId);
    }
    const id = optionalText(r.vignette_id);
    const episodeCode = parseEpisodeCode(r);
    if (r.vignette_hidden === true) {
      const releasedAt = optionalText(r.edition_released_at);
      const edition =
        releasedAt && !Number.isNaN(Date.parse(releasedAt)) ? options.upcomingName?.(releasedAt) : null;
      const episode =
        s.kind === 'episode' && !releasedAt && options.upcomingEpisode
          ? options.upcomingEpisode({
              episodeSeason: episodeNumberOf(r.code_episode_season),
              episodeNumber: episodeNumberOf(r.code_episode_number),
              opensAt: episodeCode?.opensAt ?? null,
            })
          : null;
      const upcoming = edition ?? episode?.name ?? null;
      if (
        !id ||
        !upcoming ||
        !isCase(r.number, s.size) ||
        !isVignetteRarity(r.rarity) ||
        s.vignettes.some((v) => v.id === id || v.number === r.number)
      ) {
        broken.add(seriesId);
        continue;
      }
      s.vignettes.push({
        id,
        number: r.number,
        name: upcoming,
        content: 'full',
        popy: null,
        imageUrl: null,
        quoteText: null,
        quoteEpisode: null,
        quoteDate: null,
        tint: isAchievementTint(r.tint) ? r.tint : 'yolk',
        rarity: r.rarity,
        provenance: edition ? upcoming : (episode?.provenance ?? null),
        backText: null,
        ...(edition ? { upcomingAt: releasedAt ?? undefined } : {}),
        ...(episodeCode ? { episodeCode: { ...episodeCode, upcoming: true } } : {}),
      });
      continue;
    }
    const name = optionalText(r.name);
    if (
      !id ||
      !name ||
      !isCase(r.number, s.size) ||
      !isVignetteContent(r.content) ||
      !isVignetteRarity(r.rarity) ||
      s.vignettes.some((v) => v.id === id || v.number === r.number)
    ) {
      broken.add(seriesId);
      continue;
    }
    s.vignettes.push({
      id,
      number: r.number,
      name,
      content: r.content,
      popy: isAchievementPopy(r.popy) ? r.popy : r.content === 'popy' ? 'content' : null,
      imageUrl: optionalText(r.image_url),
      quoteText: optionalText(r.quote_text),
      quoteEpisode: optionalText(r.quote_episode),
      quoteDate: optionalText(r.quote_date),
      tint: isAchievementTint(r.tint) ? r.tint : 'yolk',
      rarity: r.rarity,
      provenance: optionalText(r.provenance),
      backText: optionalText(r.back_text),
      ...(episodeCode ? { episodeCode } : {}),
      ...(s.event
        ? {
            event: {
              name: s.event.name,
              logoUrl: s.event.logoUrl,
              day: calendarDate(r.event_day),
              total: episodeNumberOf(r.event_total),
            },
          }
        : {}),
    });
  }
  return [...series.values()]
    .filter((s) => !broken.has(s.id) && s.vignettes.length === s.size)
    .map((s) => ({ ...s, vignettes: [...s.vignettes].sort((a, b) => a.number - b.number) }))
    .sort((a, b) => a.position - b.position || a.name.localeCompare(b.name, 'fr') || (a.id < b.id ? -1 : 1));
}

const episodeNumberOf = (value: unknown): number | null =>
  typeof value === 'number' && Number.isInteger(value) && value > 0 ? value : null;

const isDate = (value: string | null): value is string => value !== null && !Number.isNaN(Date.parse(value));

/** Une date du calendrier, `AAAA-MM-JJ`, ou `null`. */
const calendarDate = (value: unknown): string | null =>
  typeof value === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(value) && !Number.isNaN(Date.parse(value)) ? value : null;

/** Le salon d'une ligne du catalogue (chantier 46, §3.7) : rien sans son nom, son lieu et ses jours. */
function parseSeriesEvent(r: Record<string, unknown>): SeriesEvent | undefined {
  const name = optionalText(r.event_name);
  const place = optionalText(r.event_place);
  const startsOn = calendarDate(r.event_starts_on);
  const endsOn = calendarDate(r.event_ends_on);
  if (!name || !place || !startsOn || !endsOn) return undefined;
  return { name, place, stand: optionalText(r.event_stand), startsOn, endsOn, logoUrl: optionalText(r.event_logo_url) };
}

/** « 37/200 » : le numéro d'une légendaire, quand son tirage est connu (chantier 46). */
export function vignetteSerial(vignette: Pick<CatalogueVignette, 'event'>, serial: number | null | undefined): VignetteSerial | null {
  const total = vignette.event?.total ?? null;
  return serial && total ? { number: serial, total } : null;
}

/**
 * Le code d'épisode d'une ligne du catalogue (chantier 45, §6.5) : son
 * ouverture lisible, sinon rien. Une fin illisible vaut « sans fin ».
 */
function parseEpisodeCode(r: Record<string, unknown>): EpisodeCodeCase | undefined {
  const opensAt = optionalText(r.code_opens_at);
  if (!isDate(opensAt)) return undefined;
  const endsAt = optionalText(r.code_ends_at);
  return {
    episodeSeason: episodeNumberOf(r.code_episode_season),
    episodeNumber: episodeNumberOf(r.code_episode_number),
    opensAt,
    endsAt: isDate(endsAt) ? endsAt : null,
    upcoming: r.vignette_hidden === true,
  };
}

/**
 * Les largeurs que l'optimiseur de bento-pop.com accepte, celles de Next.js
 * par défaut : une autre lui fait répondre 400.
 */
export const OPTIMIZER_WIDTHS: readonly number[] = [16, 32, 48, 64, 96, 128, 256, 384, 640, 750, 828, 1080, 1200, 1920, 2048, 3840];

/**
 * L'image d'une vignette par l'optimiseur du site (D8 du 43, comme les
 * pochettes des podcasts au 37) : convertie, à la bonne taille, un an en
 * cache. `pixels` est la largeur affichée en pixels, points fois densité ;
 * la plus petite largeur permise qui la couvre est demandée.
 */
export function optimizedImageUrl(siteUrl: string, raw: string, pixels: number): string {
  const wanted = Number.isFinite(pixels) && pixels > 0 ? Math.ceil(pixels) : 640;
  const width = OPTIMIZER_WIDTHS.find((w) => w >= wanted) ?? OPTIMIZER_WIDTHS[OPTIMIZER_WIDTHS.length - 1];
  const base = siteUrl.replace(/\/+$/, '');
  return `${base}/_next/image?url=${encodeURIComponent(raw)}&w=${width}&q=75`;
}

/** « 23 vignettes sur 42 », « 1 vignette sur 9 » : zéro et un au singulier. */
export function collectionCountLabel(owned: number, total: number): string {
  return `${owned}\u00a0vignette${owned > 1 ? 's' : ''} sur ${total}`;
}

/** « 7/9 », la progression d'une boîte sur l'étagère. */
export function boxProgressLabel(owned: number, size: number): string {
  return `${owned}/${size}`;
}

/** « Les Popys, 7 vignettes sur 9 » : ce que lit le lecteur d'écran d'une boîte. */
export function boxAccessibilityLabel(name: string, owned: number, size: number): string {
  return `${name}, ${collectionCountLabel(owned, size).replace(' ', ' ')}`;
}

/**
 * Ce que lit le lecteur d'écran d'une case (§9 du design) : « Popy intello,
 * Les Popys, 6 sur 9, rare, pas encore obtenue » ; obtenue, « 3 exemplaires »
 * et « nouvelle » quand il y a lieu. Le texte imprimé sur la vignette suit sa
 * taille et non le réglage du texte : tout ce qu'il dit est ici.
 */
export function vignetteAccessibilityLabel(
  v: Pick<CatalogueVignette, 'name' | 'number' | 'rarity'> & { provenance?: string | null; upcomingAt?: string },
  series: Pick<CatalogueSeries, 'name' | 'size'>,
  state: { copies: number; isNew?: boolean; serial?: VignetteSerial | null },
): string {
  const parts = [v.name, series.name, `${v.number} sur ${series.size}`, RARITY_LABELS[v.rarity].toLowerCase()];
  // Chantier 44 (D3) : la silhouette datée d'une édition à venir ; son nom dit déjà la date.
  if (v.upcomingAt && state.copies <= 0) {
    parts.push('pas encore sortie');
  } else if (state.copies <= 0) {
    parts.push('pas encore obtenue');
    // Ce que la case vide imprime en taille M, et que la taille S tait.
    if (v.provenance) parts.push(v.provenance);
  } else {
    if (state.serial) parts.push(`exemplaire ${state.serial.number} sur ${state.serial.total}`);
    if (state.copies > 1) parts.push(`${state.copies} exemplaires`);
    if (state.isNew) parts.push('nouvelle');
  }
  return parts.join(', ');
}

// ─── Chantier 43, partagé au 48 : ce que possède un compte, l'album ─────

/**
 * Ce qu'un compte possède d'une vignette. L'album de l'app et celui du site
 * (chantier 48) sortent de `buildAlbum`, pour compter de la même façon.
 */
export type Holding = {
  /** Ses exemplaires vivants, au moins un. */
  copies: number;
  /** « Nouvelle » : un exemplaire pas encore vu (D20) ; jamais pour un autre compte. */
  isNew: boolean;
  /** Son premier exemplaire, pour la fiche de la vignette. */
  firstObtainedAt: string;
  /** D'où vient ce premier exemplaire ; inconnu pour un autre compte. */
  firstSource: VignetteCopySource | null;
  /** Chantier 46 : le numéro de ce premier exemplaire, pour une légendaire. */
  serial?: number | null;
};

/** Par identifiant de vignette. */
export type Holdings = ReadonlyMap<string, Holding>;

const isNonEmptyText = (value: unknown): value is string => typeof value === 'string' && value !== '';

/** Ce qu'un autre compte possède, tel que `account_collection_of` le rend. */
export function parseAccountCollection(data: unknown): AccountCollectionRow[] {
  if (!Array.isArray(data)) return [];
  const rows: AccountCollectionRow[] = [];
  for (const row of data) {
    if (!row || typeof row !== 'object') continue;
    const r = row as Record<string, unknown>;
    if (!isNonEmptyText(r.vignette_id) || !isNonEmptyText(r.first_obtained_at)) continue;
    if (typeof r.copies !== 'number' || !Number.isInteger(r.copies) || r.copies < 1) continue;
    rows.push({
      vignette_id: r.vignette_id,
      copies: r.copies,
      first_obtained_at: r.first_obtained_at,
      serial: episodeNumberOf(r.serial),
    });
  }
  return rows;
}

/** Ce que possède un autre compte : jamais « Nouvelle », c'est la sienne. */
export function holdingsFromAccount(rows: readonly AccountCollectionRow[]): Map<string, Holding> {
  const holdings = new Map<string, Holding>();
  for (const row of rows) {
    holdings.set(row.vignette_id, {
      copies: row.copies,
      isNew: false,
      firstObtainedAt: row.first_obtained_at,
      firstSource: null,
      serial: row.serial,
    });
  }
  return holdings;
}

/** « ×3 » : le nombre d'exemplaires, posé sur la case au-delà d'un. */
export function copiesBadge(copies: number): string | null {
  return copies > 1 ? `×${copies}` : null;
}

/** Une case d'une boîte : la vignette, obtenue ou non. */
export type AlbumCase = {
  vignette: CatalogueVignette;
  /** Zéro : la case est vide. */
  copies: number;
  isNew: boolean;
  /** « ×3 », ou `null` pour zéro ou un exemplaire. */
  badge: string | null;
  firstObtainedAt: string | null;
  firstSource: VignetteCopySource | null;
  /** Chantier 46 : « 37/200 », le sceau d'une légendaire obtenue. */
  serial: VignetteSerial | null;
  accessibilityLabel: string;
};

/** Une boîte de l'étagère : une série, ses cases et sa progression. */
export type AlbumBox = {
  series: CatalogueSeries;
  cases: AlbumCase[];
  /** Ses vignettes obtenues, chacune comptée une fois. */
  owned: number;
  /** Toutes ses cases sont obtenues : la boîte se ferme. */
  complete: boolean;
  /** Une de ses vignettes est « Nouvelle ». */
  hasNew: boolean;
  /** « 7/9 ». */
  progressLabel: string;
  /** « Les Popys, 7 vignettes sur 9 ». */
  accessibilityLabel: string;
};

export type Album = {
  boxes: AlbumBox[];
  /** Les vignettes obtenues de l'album, chacune comptée une fois. */
  owned: number;
  /** Toutes les cases de l'album. */
  total: number;
  completeBoxes: number;
  /** Les vignettes « Nouvelle ». */
  newCount: number;
  /** « 23 vignettes sur 42 ». */
  countLabel: string;
};

/**
 * L'album d'un compte : chaque série du catalogue, dans son ordre, et ses
 * cases. Une série retirée ne paraît que chez qui en possède une vignette ;
 * la base le fait déjà, l'album le refait pour une copie gardée du catalogue.
 */
export function buildAlbum(catalogue: readonly CatalogueSeries[], holdings: Holdings): Album {
  const boxes: AlbumBox[] = [];
  for (const series of catalogue) {
    const cases = series.vignettes.map((vignette): AlbumCase => {
      const held = holdings.get(vignette.id);
      const copies = held?.copies ?? 0;
      const isNew = copies > 0 && (held?.isNew ?? false);
      const serial = vignetteSerial(vignette, held?.serial);
      return {
        vignette,
        copies,
        isNew,
        badge: copiesBadge(copies),
        firstObtainedAt: held?.firstObtainedAt ?? null,
        firstSource: held?.firstSource ?? null,
        serial,
        accessibilityLabel: vignetteAccessibilityLabel(vignette, series, { copies, isNew, serial }),
      };
    });
    const owned = cases.filter((c) => c.copies > 0).length;
    if (series.retired && owned === 0) continue;
    boxes.push({
      series,
      cases,
      owned,
      complete: owned === series.size,
      hasNew: cases.some((c) => c.isNew),
      progressLabel: boxProgressLabel(owned, series.size),
      accessibilityLabel: boxAccessibilityLabel(series.name, owned, series.size),
    });
  }
  const owned = boxes.reduce((n, b) => n + b.owned, 0);
  const total = boxes.reduce((n, b) => n + b.series.size, 0);
  return {
    boxes,
    owned,
    total,
    completeBoxes: boxes.filter((b) => b.complete).length,
    newCount: boxes.reduce((n, b) => n + b.cases.filter((c) => c.isNew).length, 0),
    countLabel: collectionCountLabel(owned, total),
  };
}

/** Le numéro d'une légendaire et son tirage, « 37/200 » (chantier 46). */
export type VignetteSerial = { number: number; total: number };

const QUOTE_MONTHS = [
  'janv.',
  'févr.',
  'mars',
  'avr.',
  'mai',
  'juin',
  'juil.',
  'août',
  'sept.',
  'oct.',
  'nov.',
  'déc.',
] as const;

/**
 * « Ép. 138 · 17 déc. 2026 », ce que la réplique imprime sous son texte :
 * l'épisode tel que l'équipe l'a écrit, et la date de la base (« 2026-12-17 »)
 * au mois court, comme `Intl` en français, sans dépendre de lui.
 */
export function vignetteQuoteMeta(episode: string | null, date: string | null): string | null {
  const parts: string[] = [];
  if (episode) parts.push(episode);
  const day = date ? /^(\d{4})-(\d{2})-(\d{2})/.exec(date) : null;
  const month = day ? QUOTE_MONTHS[Number(day[2]) - 1] : undefined;
  if (day && month) parts.push(`${Number(day[3])} ${month} ${day[1]}`);
  return parts.length > 0 ? parts.join(' · ') : null;
}

// ─── Chantier 44 : les capsules ────────────────────────────────────────

/**
 * La première version native qui montre la collection (D12 du 43). L'app s'en
 * sert pour s'allumer ; le back-office, pour n'annoncer une série par push
 * qu'aux comptes qui la verront (§6.9 du 44).
 */
export const COLLECTION_MIN_NATIVE_VERSION = '2.5.0';

/*
 * Les chances d'une capsule et la règle du report, les mêmes pour l'app (« Les
 * chances », k11) et le back-office (« 1 000 capsules », D23). La base tire
 * avec `capsule_odds()` et `capsule_draw()` ; ces lignes les redisent, et un
 * test compare les deux (D22). Jamais de légendaire.
 */

/** Ce qu'une capsule peut donner, de la plus courante à la plus rare. */
export type CapsuleRarity = Exclude<VignetteRarity, 'legendary'>;

/** Les raretés d'une capsule, dans l'ordre du tirage. */
export const CAPSULE_RARITIES: readonly CapsuleRarity[] = ['common', 'rare', 'shiny'];

/** 85 % courante, 12 % rare, 3 % brillante (D17 de la roadmap). */
export const CAPSULE_ODDS: Readonly<Record<CapsuleRarity, number>> = {
  common: 0.85,
  rare: 0.12,
  shiny: 0.03,
};

/**
 * Où va la part d'une rareté sans vignette en jeu (D9) : sur celle du
 * dessous, sinon sur celle du dessus. Le premier de chaque liste est la
 * rareté elle-même.
 */
export const CAPSULE_REPORT: Readonly<Record<CapsuleRarity, readonly CapsuleRarity[]>> = {
  common: ['common', 'rare', 'shiny'],
  rare: ['rare', 'common', 'shiny'],
  shiny: ['shiny', 'rare', 'common'],
};

/** Les provenances d'une capsule. */
export const CAPSULE_ORIGINS: readonly CapsuleOrigin[] = ['week', 'streak', 'achievement', 'edition', 'gift'];

/**
 * La part de chaque rareté une fois le report fait, d'après le nombre de
 * vignettes en jeu dans chacune : une rareté vide vaut 0, sa part va à la
 * première rareté non vide de son report. Tout à 0 quand rien n'est en jeu :
 * la capsule reste fermée (D9).
 */
export function capsuleShares(
  pool: Readonly<Partial<Record<CapsuleRarity, number>>>,
): Record<CapsuleRarity, number> {
  const shares: Record<CapsuleRarity, number> = { common: 0, rare: 0, shiny: 0 };
  for (const rarity of CAPSULE_RARITIES) {
    const target = CAPSULE_REPORT[rarity].find((r) => (pool[r] ?? 0) > 0);
    if (target) shares[target] += CAPSULE_ODDS[rarity];
  }
  return shares;
}

/**
 * La chance d'une vignette donnée, d'après les vignettes en jeu : la part de
 * sa rareté, partagée à égalité entre les vignettes de cette rareté (§6.3).
 */
export function vignetteCapsuleChance(
  rarity: CapsuleRarity,
  pool: Readonly<Partial<Record<CapsuleRarity, number>>>,
): number {
  const count = pool[rarity] ?? 0;
  return count > 0 ? capsuleShares(pool)[rarity] / count : 0;
}

/**
 * Sur `total` capsules, combien de chaque rareté (D23) : un calcul exact
 * d'après la règle, arrondi au plus proche ; la plus grosse part prend
 * l'écart d'arrondi, pour que la somme fasse `total`. Tout à 0 quand rien
 * n'est en jeu.
 */
export function capsulesOutOf(
  total: number,
  pool: Readonly<Partial<Record<CapsuleRarity, number>>>,
): Record<CapsuleRarity, number> {
  const shares = capsuleShares(pool);
  const out: Record<CapsuleRarity, number> = {
    common: Math.round(shares.common * total),
    rare: Math.round(shares.rare * total),
    shiny: Math.round(shares.shiny * total),
  };
  const sum = out.common + out.rare + out.shiny;
  if (sum > 0 && sum !== total) {
    const biggest = CAPSULE_RARITIES.reduce((a, b) => (shares[b] > shares[a] ? b : a));
    out[biggest] += total - sum;
  }
  return out;
}

/** Les gestes qui donnent la capsule de la semaine (D6). */
export const CAPSULE_WEEK_TRIGGERS: readonly CapsuleWeekTrigger[] = ['publish', 'retouch', 'comment', 'item'];

/** Une capsule fermée du compte connecté, lue par `my_capsules()` (§6.5). */
export type MyCapsule = {
  id: string;
  origin: CapsuleOrigin;
  grantedAt: string;
  /** Le lundi de sa semaine, heure de Paris, pour une capsule de la semaine. */
  weekStart: string | null;
  /** Le geste qui l'a donnée, pour une capsule de la semaine. */
  weekTrigger: CapsuleWeekTrigger | null;
  achievementKey: string | null;
  achievementTitle: string | null;
  editionId: number | null;
  editionTitle: string | null;
  /** La vignette que donnera la capsule d'une édition, sans hasard. */
  editionVignetteId: string | null;
  /** Chantier 59 : la boîte de la série qui l'a donnée ; 0 pour celle du 3e jour. */
  streakBox: number | null;
};

const isCapsuleOrigin = (value: unknown): value is CapsuleOrigin =>
  typeof value === 'string' && (CAPSULE_ORIGINS as readonly string[]).includes(value);

const isWeekTrigger = (value: unknown): value is CapsuleWeekTrigger =>
  typeof value === 'string' && (CAPSULE_WEEK_TRIGGERS as readonly string[]).includes(value);

const isDateText = (value: unknown): value is string =>
  typeof value === 'string' && !Number.isNaN(Date.parse(value));

/**
 * Les capsules telles que `my_capsules()` les rend, vérifiées ligne à ligne :
 * une ligne sans identifiant, d'une provenance que cette version ne connaît
 * pas ou sans date lisible se saute ; un doublon aussi. Une raison qui manque
 * se lit `null`, et l'écran dit la capsule sans elle. Dans l'ordre de la base,
 * la plus ancienne d'abord.
 */
export function parseMyCapsules(data: unknown): MyCapsule[] {
  if (!Array.isArray(data)) return [];
  const out: MyCapsule[] = [];
  for (const row of data) {
    if (!row || typeof row !== 'object') continue;
    const r = row as Record<string, unknown>;
    const id = optionalText(r.capsule_id);
    if (!id || !isCapsuleOrigin(r.origin) || !isDateText(r.granted_at)) continue;
    if (out.some((c) => c.id === id)) continue;
    const editionId = r.edition_id;
    out.push({
      id,
      origin: r.origin,
      grantedAt: r.granted_at,
      weekStart: optionalText(r.week_start),
      weekTrigger: isWeekTrigger(r.week_trigger) ? r.week_trigger : null,
      achievementKey: optionalText(r.achievement_key),
      achievementTitle: optionalText(r.achievement_title),
      editionId: typeof editionId === 'number' && Number.isInteger(editionId) ? editionId : null,
      editionTitle: optionalText(r.edition_title),
      editionVignetteId: optionalText(r.edition_vignette_id),
      streakBox: typeof r.streak_box === 'number' ? r.streak_box : null,
    });
  }
  return out;
}

/** La capsule de la semaine en cours, lue par `my_capsule_week()` (k09). */
export type CapsuleWeek = {
  /** Le lundi, heure de Paris, `AAAA-MM-JJ`. */
  weekStart: string;
  /** `null` : pas encore reçue cette semaine. */
  receivedAt: string | null;
  /** `null` : pas encore ouverte. */
  openedAt: string | null;
};

/**
 * La semaine telle que `my_capsule_week()` la rend : sa seule ligne, ou
 * `null` sans ligne lisible (capsules fermées, base d'avant le 44).
 */
export function parseCapsuleWeek(data: unknown): CapsuleWeek | null {
  const row: unknown = Array.isArray(data) ? data[0] : data;
  if (!row || typeof row !== 'object') return null;
  const r = row as Record<string, unknown>;
  const weekStart = optionalText(r.week_start);
  if (!weekStart || !/^\d{4}-\d{2}-\d{2}$/.test(weekStart)) return null;
  return {
    weekStart,
    receivedAt: isDateText(r.received_at) ? r.received_at : null,
    openedAt: isDateText(r.opened_at) ? r.opened_at : null,
  };
}

/** Ce que rend `open_capsule()` (§6.4) : la vignette, « Nouvelle » ou son nombre. */
export type OpenedCapsule = {
  capsuleId: string;
  vignetteId: string;
  copyId: string;
  isNew: boolean;
  copies: number;
};

/** La réponse d'`open_capsule()`, ou `null` si elle ne se lit pas. */
export function parseOpenedCapsule(data: unknown): OpenedCapsule | null {
  const row: unknown = Array.isArray(data) ? data[0] : data;
  if (!row || typeof row !== 'object') return null;
  const r = row as Record<string, unknown>;
  const capsuleId = optionalText(r.capsule_id);
  const vignetteId = optionalText(r.vignette_id);
  const copyId = optionalText(r.copy_id);
  if (!capsuleId || !vignetteId || !copyId) return null;
  const copies = typeof r.copies === 'number' && Number.isInteger(r.copies) && r.copies > 0 ? r.copies : 1;
  return { capsuleId, vignetteId, copyId, isNew: r.is_new === true, copies };
}

// ─── Chantier 45, partagé au 48 : la règle d'un code ───────────────────

/** Un mot d'épisode fait de 4 à 12 signes (D1, D10) ; une carte du 46, 8. */
export const CODE_MIN_LENGTH = 4;
export const CODE_MAX_LENGTH = 12;

/**
 * Le code tel que l'app l'envoie : capitales, sans accent, sans espace, sans
 * tiret, ni rien d'autre qu'une lettre ou un chiffre (« k7mx-2qpa » donne
 * « K7MX2QPA », « Générique » donne « GENERIQUE »). O et 0, I, L et 1 restent
 * comme tapés : la base les lit comme le même signe (D1).
 */
export function normalizeCodeInput(raw: string): string {
  return cleanCode(raw).slice(0, CODE_MAX_LENGTH);
}

function cleanCode(raw: string): string {
  return raw
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[œŒ]/g, 'OE')
    .replace(/[æÆ]/g, 'AE')
    .toUpperCase()
    .replace(/[^A-Z0-9]/g, '');
}

/**
 * Le code d'un lien `bento-pop.com/vignette/<code>` (q04), nettoyé comme une
 * saisie ; `null` s'il ne peut pas être un code (trop court, trop long, ou
 * plusieurs segments) : la feuille dit alors un code inconnu sans
 * interroger la base, donc sans compter de raté.
 */
export function codeFromLink(raw: string | string[] | undefined): string | null {
  if (typeof raw !== 'string') return null;
  let decoded = raw;
  try {
    decoded = decodeURIComponent(raw);
  } catch {
    return null;
  }
  const code = cleanCode(decoded);
  return code.length >= CODE_MIN_LENGTH && code.length <= CODE_MAX_LENGTH ? code : null;
}

/** Le jeton d'un QR d'échange, chantier 47 (§3.6) : 12 signes sans O, I, 0 ni 1. */
const TRADE_TOKEN = /^[A-HJ-NP-Z2-9]{12}$/;

/**
 * Le jeton d'un lien `bento-pop.com/echange/<jeton>`, lu pareil par l'app et
 * par la page du site ; `null` s'il ne peut pas en être un.
 */
export function tradeTokenFromLink(raw: unknown): string | null {
  const token = typeof raw === 'string' ? raw.trim().toUpperCase() : '';
  return TRADE_TOKEN.test(token) ? token : null;
}

/** Un code qu'on peut valider : assez de signes. */
export function isCodeReady(code: string): boolean {
  return code.length >= CODE_MIN_LENGTH;
}

/**
 * Une carte du 46 : son alphabet n'a ni 0, ni O, ni 1, ni I, et porte un
 * chiffre. Un mot de l'émission en a rarement un.
 */
const CARD_LIKE = /^[2-9A-HJ-NP-Z]+$/;

/**
 * Le code tel que le champ le montre (§8.1) : « K7MX-2QPA » pour une carte,
 * coupé en deux dès le cinquième signe comme sur la carte imprimée ; un mot
 * de l'émission tel qu'il a été tapé, même de huit lettres (« ONIGIRIS » ne
 * devient pas « ONIG-IRIS »).
 */
export function codeDisplay(code: string): string {
  if (code.length < 5 || code.length > 8) return code;
  if (!CARD_LIKE.test(code) || !/[2-9]/.test(code)) return code;
  return `${code.slice(0, 4)}-${code.slice(4)}`;
}

/** Ce que lit le lecteur d'écran : la valeur signe par signe (§8.4). */
export function codeSpokenValue(code: string): string {
  return code.split('').join(' ');
}

// ─── Chantier 48 : l'adresse d'une boîte partagée ───────────────────────

/**
 * Le chemin de la page d'une boîte complète sur le site (§8 de
 * `docs/UX-48-WEB.md`), que le site sert et que l'app partage : hors de
 * `/u/` (D5), le pseudo en minuscules comme pour un bento, la série par son
 * identifiant, qui survit à un changement de nom (D12).
 */
export function sharedBoxPath(pseudo: string, seriesId: string): string {
  return `/boite/${pseudo.trim().toLowerCase()}/${seriesId}`;
}
