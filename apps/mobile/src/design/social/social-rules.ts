/**
 * Ce que disent les composants sociaux (chantier 33) : les textes de la barre
 * d'actions, les nombres d'un profil et leurs accords, ce que lit le lecteur
 * d'écran d'une ligne. Le chantier 34 y ajoute le dessin des médaillons, la
 * ligne d'une notification et les colonnes du choix de Popy. Aucun import de
 * `react-native` : les tests lisent ce module sous `node:test`.
 */
import { formatCount, type ActionPill } from '@/lib/social';
import type { IconName } from '../icons';
import type { PaletteToken } from '../tokens';

/**
 * Ce que la barre écrit à côté du cœur et de la bulle, d'après le modèle de
 * `actionBarModel`, qui garde ses libellés lus. Le dessin n'écrit rien sous un
 * cœur à zéro, et « Commenter » tant que personne n'a commenté.
 */
export function actionTexts(
  heart: ActionPill | null,
  bubble: ActionPill | null,
): { heart: string | null; bubble: string | null } {
  return {
    heart: heart ? (heart.count > 0 ? formatCount(heart.count) : '') : null,
    bubble: bubble ? (bubble.count > 0 ? formatCount(bubble.count) : 'Commenter') : null,
  };
}

/** « Léa · il y a 4 semaines » : les parties présentes, jointes d'un point médian. */
export function metaLine(...parts: (string | null | undefined)[]): string {
  return parts
    .map((part) => part?.trim())
    .filter(Boolean)
    .join(' · ');
}

export type StatKind = 'followers' | 'following' | 'visits' | 'matches';

const STAT_WORDS: Record<StatKind, [singular: string, plural: string]> = {
  followers: ['abonné', 'abonnés'],
  following: ['abonnement', 'abonnements'],
  visits: ['visite', 'visites'],
  matches: ['même goût', 'mêmes goûts'],
};

/**
 * Le libellé d'un nombre de profil, accordé : au singulier jusqu'à 1, comme on
 * écrit « 0 visite » (D16). La maquette écrit « 1 mêmes goûts ».
 */
export function statLabel(kind: StatKind, count: number): string {
  const [singular, plural] = STAT_WORDS[kind];
  return count > 1 ? plural : singular;
}

export type ProfileStat = {
  value: string;
  label: string;
  /** Ce que lit le lecteur d'écran, le nombre entier : « 1 234 abonnés ». */
  accessibilityLabel: string;
};

/** Un nombre de l'en-tête d'un profil, sa valeur affichée et son libellé. */
export function profileStat(kind: StatKind, count: number): ProfileStat {
  const label = statLabel(kind, count);
  return { value: formatCount(count), label, accessibilityLabel: `${count} ${label}` };
}

/** Une ligne de compte, lue d'une traite : « @noxito, Noé, Artiste : Hans Zimmer ». */
export function accountRowLabel({
  handle,
  name,
  detail,
  detailLabel,
  guest = false,
}: {
  handle: string;
  name?: string | null;
  detail?: string | null;
  /** La catégorie de l'item en commun, « Artiste ». */
  detailLabel?: string | null;
  /** Le tampon d'invité, dit après le pseudo (chantier 35, D23). */
  guest?: boolean;
}): string {
  const shown = detail?.trim();
  const what = shown ? (detailLabel ? `${detailLabel} : ${shown}` : shown) : null;
  return [handle, guest ? GUEST_LABEL : null, name?.trim(), what].filter(Boolean).join(', ');
}

/**
 * Ce que le lecteur d'écran dit du tampon d'invité, après le pseudo, dans une
 * ligne ou une carte (chantier 35, D23). Même texte que `GUEST_BADGE_LABEL`
 * de `lib/guest-claim.ts`, ici sans dépendance vers `lib`.
 */
export const GUEST_LABEL = 'invité de Bento Pop';

/**
 * Un commentaire, lu d'une traite : « @noxito, il y a 2 semaines : Inception… ».
 * Une réponse (chantier 62) dit à qui : « @noxito, il y a 2 h, en réponse à
 * @lea.cine : … » ; `to` vide, le commentaire visé n'est plus là.
 */
export function commentLabel(
  handle: string,
  time: string | null | undefined,
  text: string,
  guest = false,
  reply: { to?: string | null } | null = null,
): string {
  const answers = reply ? (reply.to ? `en réponse à ${reply.to}` : 'réponse') : null;
  const who = [handle, guest ? GUEST_LABEL : null, time?.trim(), answers]
    .filter(Boolean)
    .join(', ');
  return `${who} : ${text.trim()}`;
}

/** L'avatar d'une réponse, et l'écart avec son texte (chantier 62). */
export const REPLY_AVATAR = 28;
export const REPLY_GAP = 10;

/**
 * Le retrait d'une réponse (chantier 62) : l'avatar de son commentaire et son
 * écart, 36 et 12, pour qu'elle commence sous son texte. Dès 150 % de texte, la
 * largeur compte plus que l'alignement : la moitié.
 */
export function replyIndent(fontScale: number): number {
  return fontScale >= 1.5 ? 24 : 48;
}

/** Un pourquoi, lu d'une traite : « Film, Inception : Je le revois chaque année… ». */
export function whyLabel(categoryLabel: string, title: string, quote?: string | null): string {
  const head = `${categoryLabel}, ${title}`;
  const said = quote?.trim();
  return said ? `${head} : ${said}` : head;
}

/**
 * Le nombre de colonnes des succès : trois, comme le dossier, ou moins quand le
 * plus long mot d'un libellé ne tiendrait plus dans sa colonne (« Défricheur »
 * au-delà de 200 % sur un iPhone SE) : un mot ne se coupe jamais (D24 du 30).
 */
export function achievementColumns(width: number, widestWord: number, gap = 8): number {
  if (width <= 0 || widestWord <= 0) return 3;
  for (let columns = 3; columns > 1; columns -= 1) {
    if (widestWord + 2 <= (width - gap * (columns - 1)) / columns) return columns;
  }
  return 1;
}

/**
 * Deux médailles par rangée au plus dès 150 % de texte (chantier 42, « Texte à
 * 200 % » du design), trois sinon : les titres y tiennent sur trois lignes.
 */
export function achievementColumnsCap(fontScale: number): number {
  return fontScale >= 1.5 ? 2 : 3;
}

/** La largeur du « 0 » de Fredoka SemiBold, en em : l'unité `ch` du CSS. */
export const ACHIEVEMENT_CH = 0.572;

/**
 * La largeur du nom d'une médaille : 12 caractères au plus par ligne
 * (`max-width: 12ch`), mais jamais moins que son plus long mot, mesuré à
 * l'écran (`widestWord`, 0 avant la mesure). Le CSS laisse un mot dépasser ;
 * React Native le couperait : sous Android, « Commentateur » passait à
 * « Commentateu / r » (lot 6 du 42).
 */
export function achievementLabelWidth(fontSize: number, widestWord: number): number {
  const ch = fontSize * ACHIEVEMENT_CH * 12;
  return widestWord > 0 ? Math.max(ch, Math.ceil(widestWord) + 1) : ch;
}

/** La part faite d'une médaille à débloquer, de 0 à 1 ; `null` sans pas à faire. */
export function medalProgressShare(progress: { value: number; total: number }): number | null {
  if (!(progress.total > 0) || !Number.isFinite(progress.value)) return null;
  return Math.min(1, Math.max(0, progress.value / progress.total));
}

/** La barre d'une médaille à débloquer ne descend pas sous 24 : en deçà, « 3/5 » passe dessous. */
export const MEDAL_BAR_MIN = 24;

/**
 * La largeur de la ligne « barre et 3/5 » : 96 au design, grandie comme son
 * texte (`scale`, la taille rendue de la légende sur sa taille de base). À
 * 200 %, « 48/365 » n'écrase plus la barre d'Ancien en un point (lot 6 du 42).
 */
export function medalProgressWidth(scale: number): number {
  return Math.round(96 * Math.max(1, Number.isFinite(scale) ? scale : 1));
}

/** Ce qu'un bouton `md` prend de large autour de son libellé : 18 de chaque côté, son contour. */
export const BUTTON_MD_FRAME = 2 * 18 + 2 * 2;

/** Son icône, 20, et l'écart qui la sépare du libellé, 8. */
export const BUTTON_ICON_ROOM = 20 + 8;

/**
 * Les boutons côte à côte passent l'un sous l'autre quand l'un d'eux ne tient plus
 * dans sa moitié : au-delà de 200 %, « Partager » se coupait en « Partag / er ».
 */
export function buttonsStack(width: number, needs: readonly number[], gap = 8): boolean {
  if (width <= 0 || needs.length < 2) return false;
  const each = (width - gap * (needs.length - 1)) / needs.length;
  return needs.some((need) => need > each);
}

/**
 * La barre d'un commentaire passe « Envoyer » sous le champ quand le plus long mot
 * de son texte d'exemple ne tiendrait plus dans le champ, ses 16 de marge et son
 * contour compris.
 */
export function composerStacks(width: number, buttonWidth: number, widestWord: number): boolean {
  if (width <= 0 || buttonWidth <= 0 || widestWord <= 0) return false;
  return width - buttonWidth - 8 < widestWord + 2 * 16 + 3;
}

/**
 * Les sortes de médaillons du dossier (`Medallion`, chantier 34), celles d'une
 * ligne de « Quoi de neuf ? » : `follow` et `comment` sont l'avatar d'un compte.
 */
export type MedallionKind =
  | 'like'
  | 'validated'
  | 'refused'
  | 'edition'
  | 'achievement'
  | 'follow'
  | 'comment'
  | 'capsule'
  /** Un échange de vignettes (chantier 47, x09). */
  | 'trade';

/** Un médaillon à icône : la sienne, en 22, à l'encre, sur son fond du garde-manger. */
export type MedallionIcon = {
  icon: IconName;
  background: PaletteToken;
  /** Le cœur plein, comme un j'aime ; les autres au trait. */
  weight: 'bold' | 'fill';
};

const MEDALLION_ICONS: Readonly<
  Record<'like' | 'validated' | 'refused' | 'edition' | 'trade', MedallionIcon>
> = {
  like: { icon: 'heart', background: 'ume-300', weight: 'fill' },
  validated: { icon: 'check', background: 'wasabi-300', weight: 'bold' },
  refused: { icon: 'x', background: 'neutral-100', weight: 'bold' },
  edition: { icon: 'sparkle', background: 'yolk-300', weight: 'bold' },
  trade: { icon: 'arrows-left-right', background: 'yolk-300', weight: 'bold' },
};

export type MedallionDrawing =
  | { kind: 'icon'; icon: MedallionIcon }
  | { kind: 'achievement' }
  | { kind: 'capsule' }
  | { kind: 'avatar' };

/**
 * Le dessin d'un médaillon, comme `Medallion` dans `code-source/src/index.jsx` :
 * une icône sur son fond, la Popy d'un succès et son trophée, la capsule
 * fermée (chantier 44, k11), ou l'avatar d'un compte, y compris sans sorte.
 */
export function medallionDrawing(kind: MedallionKind | undefined): MedallionDrawing {
  if (kind === 'achievement') return { kind: 'achievement' };
  if (kind === 'capsule') return { kind: 'capsule' };
  if (kind && kind in MEDALLION_ICONS) {
    return { kind: 'icon', icon: MEDALLION_ICONS[kind as keyof typeof MEDALLION_ICONS] };
  }
  return { kind: 'avatar' };
}

/** Un morceau de la phrase d'une notification : un pseudo ou un nom de succès en gras. */
export type NotificationRowPart = {
  text: string;
  strong?: boolean;
  /** Un pseudo qui porte le tampon d'invité (chantier 35, D22). */
  guest?: boolean;
};

/** Une ligne de « Quoi de neuf ? », lue d'une traite : la phrase, puis l'heure. */
export function notificationRowLabel(
  parts: readonly NotificationRowPart[],
  time?: string | null,
): string {
  const sentence = parts
    .map((part) => (part.guest ? `${part.text}, ${GUEST_LABEL},` : part.text))
    .join('')
    .trim();
  const when = time?.trim();
  return when ? `${sentence}, ${when}` : sentence;
}

/**
 * L'heure à la suite de la phrase, « · il y a 44 min ». Le dossier ne la coupe
 * jamais (`white-space: nowrap`), et l'espace qui l'ouvre étant dedans, elle
 * reste collée au dernier mot : « Premier / bento · il y a 44 min » (`n04`). Des
 * espaces insécables font de même ; `glue` à `false` les rend sécables, dès 130 %,
 * où ce bloc ne tiendrait plus sur une ligne sans couper un mot (D24 du 30).
 */
export function notificationTimeText(time: string, glue: boolean): string {
  const text = ` · ${time.trim()}`;
  return glue ? text.replace(/ /g, ' ') : text;
}

/** Le disque d'une Popy à choisir (`.mbp-pick__disc`). */
export const POPY_PICK_DISC = 84;

/**
 * Les colonnes du choix de Popy (`.mbp-picker`) : trois, comme le dossier, ou moins
 * quand le plus long mot d'un nom ne tiendrait plus dans sa colonne, comme les
 * succès ; une colonne ne descend jamais sous son disque.
 */
export function popyPickColumns(width: number, widestWord: number): number {
  return achievementColumns(width, Math.max(POPY_PICK_DISC, widestWord));
}
