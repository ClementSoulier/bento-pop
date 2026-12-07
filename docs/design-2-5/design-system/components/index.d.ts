// Mon Bento Pop — composants (window.MonBentoPop). Types de documentation.
// Toutes les props acceptent aussi leur forme texte ("true", "4") pour être posées en attributs dans un canevas.
import type { ReactNode } from 'react';

export type Category = 'film' | 'serie' | 'artiste' | 'son' | 'crea' | 'lieu';
export type Mood = 'content' | 'bisou' | 'fille' | 'intello' | 'gene' | 'surpris' | 'nani' | 'enerve' | 'intello-enerve' | 'malade' | 'diable';
export type PantryColor = 'yolk' | 'ume' | 'thon' | 'sakura' | 'shiso' | 'ramune' | 'wasabi' | 'rice' | 'white';
export type DemoArt = 'dusk' | 'ocean' | 'forest' | 'neon' | 'sunset' | 'stage' | 'city' | 'studio' | 'night' | 'meadow';

/** Un item du catalogue posé dans une case. */
export interface Item {
  title: string;
  /** Année, métier, interprète… */
  subtitle?: string;
  /** Crédit de l'image, obligatoire quand la licence le demande. */
  credit?: string;
  /** Adresse de l'image (affiche, photo). */
  image?: string;
  /** Visuel de démonstration pour les maquettes, à la place d'une image. */
  art?: DemoArt;
  /** Lettre géante d'une case sans image (par défaut : la première lettre du titre). */
  initial?: string;
  /** Proposé au catalogue, en attente de validation. */
  pending?: boolean;
}

/** Une case d'édition : sa catégorie, sa question, son item. */
export interface Slot { category: Category; prompt?: string; item?: Item | null; next?: boolean }

export interface IconProps { name: string; size?: number; weight?: 'bold' | 'fill' | 'regular'; label?: string }
export interface SpinnerProps { size?: number; label?: string }
export interface BadgeProps { count?: number; dot?: boolean; label?: string }
export interface PopyProps { mood?: Mood; size?: number; tilt?: number; wiggle?: boolean; alt?: string }
export interface AvatarProps { mood?: Mood; color?: PantryColor; size?: 'xs' | 'sm' | 'md' | 'lg' | 'xl' | number; label?: string }
export interface LogoProps { height?: number }
export interface AppIconProps { size?: number }
export interface StickerProps { label?: string; children?: ReactNode; tone?: 'ink' | 'yolk' | 'rice'; tilt?: number }
export interface DisplayProps { size?: 'xl' | 'l' | 'm'; text?: string; children?: ReactNode; outline?: string; align?: 'left' | 'center' }

export interface ButtonProps {
  variant?: 'primary' | 'secondary' | 'outline' | 'tertiary' | 'tertiary-danger' | 'danger' | 'inverse' | 'on-brand';
  size?: 'lg' | 'md' | 'sm';
  icon?: string; iconRight?: string;
  block?: boolean; loading?: boolean; disabled?: boolean;
  label?: string; children?: ReactNode; href?: string;
}
export interface IconButtonProps { icon: string; label: string; variant?: 'plain' | 'tonal' | 'outline' | 'media'; size?: 'md' | 'sm'; weight?: 'bold' | 'fill' | 'regular'; badge?: number; active?: boolean }

export interface ScreenProps { theme?: 'light' | 'dark'; tone?: 'app' | 'surface' | 'sunken' | 'brand'; safeTop?: boolean; label?: string; children?: ReactNode }
export interface TopBarAction { icon?: string; label: string; badge?: number; kind?: 'pill'; tone?: 'danger'; active?: boolean }
export interface TopBarProps {
  variant?: 'inline' | 'large' | 'brand';
  title?: string; eyebrow?: string; subtitle?: string;
  back?: boolean; backLabel?: string; close?: boolean; closeLabel?: string;
  actions?: TopBarAction[]; border?: boolean; children?: ReactNode;
}
export interface TabBarProps {
  active?: 'table' | 'trouver' | 'compose' | 'notifs' | 'collection' | 'profil'; notifs?: number; mood?: Mood; color?: PantryColor;
  /** 2.5 (A1) : l'onglet Collection prend la place de Notifs. Sans lui, la barre est celle de la 2.0.0 (collection coupée à distance). */
  collection?: boolean;
  /** 2.5 : nombre de capsules qui attendent ; un point sur Collection. */
  capsules?: number;
}
export interface TabsProps { items: string | Array<string | { label: string; count?: number }>; value?: number; fill?: boolean; border?: boolean }
export interface ChipProps { label?: string; children?: ReactNode; selected?: boolean; variant?: 'filter' | 'add' | 'suggestion'; count?: number; icon?: string }
export interface StepsProps { count?: number; index?: number; label?: string }
export interface ProgressProps { value?: number; total?: number; label?: string }
export interface SectionHeaderProps { title: string; action?: string; actionIcon?: string }

export interface TagProps { category: Category; variant?: 'media' | 'surface' | 'plain'; label?: string; icon?: boolean }
export interface BentoTileProps { item?: Item | null; category?: Category; size?: 'xl' | 'l' | 's'; mode?: 'view' | 'edit'; prompt?: string; next?: boolean }
export interface BentoProps {
  /** Six items dans l'ordre Film, Série, Artiste, Chanson, Créateur de contenu, Lieu ; null pour une case vide. */
  items?: Array<Item | null>;
  /** Six cases d'édition (catégorie et question au choix). */
  slots?: Slot[];
  prompts?: string | string[];
  mode?: 'view' | 'edit';
  density?: 'feed' | 'compose' | 'mini' | 'share';
  label?: string;
}
export interface ThumbProps { item?: Item; category?: Category; size?: number }
export interface ItemCardProps { item: Item; category?: Category }
export interface ItemGridProps { items: Array<Item & { category?: Category }>; category?: Category }
export interface ProposeRowProps { query: string; subtitle?: string }
export interface ShareCardProps { handle: string; items?: Array<Item | null>; slots?: Slot[]; scale?: number }

export interface ActionBarProps { likes?: number; liked?: boolean; comments?: number; commentLabel?: string; showLikes?: boolean; share?: boolean }
export interface PostHeaderProps { handle: string; name?: string; time?: string; mood?: Mood; color?: PantryColor }
export interface PostProps extends PostHeaderProps, ActionBarProps { items?: Array<Item | null>; slots?: Slot[] }
export interface Stat { value: number | string; label: string; link?: boolean }
export interface ProfileHeaderProps { handle: string; name?: string; meta?: string; mood?: Mood; color?: PantryColor; socials?: string | Array<'instagram' | 'tiktok'>; stats?: Stat[]; children?: ReactNode }
export interface StatusPillProps { label?: string; tone?: 'live' | 'pending' }
/** Une médaille de succès (2.5 : obtenue ou à débloquer, avec progression). */
export interface AchievementProps {
  label: string; mood?: Mood; color?: PantryColor;
  /** Pas encore obtenu : médaille en retrait et cadenas. */
  locked?: boolean;
  /** Progression d'un succès qui se compte : « 3/5 », { value: 3, total: 5 } ou [3, 5]. */
  progress?: string | { value: number; total: number } | [number, number];
  /** Ce qui se compte, pour le lecteur d'écran : « items validés ». */
  unit?: string;
  /** m dans la grille (68 pt), l dans la feuille du succès (128 pt). */
  size?: 'm' | 'l';
  hideLabel?: boolean;
}
export interface AchievementsProps { items: AchievementProps[] }
export interface WhyEntryProps { category: Category; title: string; quote?: string; item?: Item; more?: boolean }
export interface WhyFieldProps { category: Category; title: string; item?: Item; value?: string; placeholder?: string }
export interface CommentProps { handle: string; time?: string; text: string; mood?: Mood; color?: PantryColor }
export interface CommentComposerProps { placeholder?: string; value?: string; canSend?: boolean }
export interface MedallionProps { kind?: 'like' | 'validated' | 'refused' | 'edition' | 'achievement' | 'follow' | 'comment'; mood?: Mood; color?: PantryColor; size?: number }
export interface NotificationRowProps {
  /** 2.5 : capsule (chantier 44), trade (un échange, chantier 47). */
  kind?: MedallionProps['kind'] | 'capsule' | 'trade'; mood?: Mood; color?: PantryColor; time?: string; text?: string; children?: ReactNode;
  /** 2.5, kind « capsule » : d'où vient la capsule. */
  origin?: CapsuleOrigin;
}
export interface AccountRowProps { handle: string; name?: string; detail?: string; detailCategory?: Category; mood?: Mood; color?: PantryColor; trailing?: 'chevron' | 'none'; actions?: Array<{ label: string; variant?: ButtonProps['variant']; icon?: string }> }
export interface PopyPickProps { mood: Mood; label: string; selected?: boolean }

export interface ListProps { header?: string; footer?: string; plain?: boolean; children?: ReactNode }
export interface ListRowProps { icon?: string; title: string; subtitle?: string; note?: string; detail?: string; trailing?: 'chevron' | 'external' | 'switch' | 'spinner' | 'none'; checked?: boolean; tone?: 'default' | 'danger'; strong?: boolean }
export interface SwitchProps { checked?: boolean; disabled?: boolean; label: string }
export interface CheckboxProps { checked?: boolean; label?: string; children?: ReactNode }
export interface RadioRowProps { label: string; checked?: boolean }
export interface TextFieldProps { label?: string; placeholder?: string; value?: string; prefix?: string; helper?: string; helperRight?: string; counter?: string; error?: string; multiline?: boolean; focused?: boolean; id?: string }
export interface SearchFieldProps { placeholder?: string; value?: string; focused?: boolean }
export interface CodeFieldProps { length?: number; value?: string; focused?: boolean; label?: string }
export interface RuleProps { icon?: string; tone?: 'default' | 'no'; text?: string; children?: ReactNode }

export interface SheetProps { title?: string; eyebrow?: string; eyebrowCategory?: Category; subtitle?: string; height?: 'auto' | 'large' | 'full'; close?: 'icon' | 'text' | 'none'; closeLabel?: string; action?: string; actionTone?: 'danger'; grabber?: boolean; scrim?: boolean; children?: ReactNode }
export interface SheetFooterProps { flat?: boolean; children?: ReactNode }
export interface AskSheetProps {
  mood?: Mood; title: string; message?: string; primary?: string; secondary?: string; secondaryVariant?: ButtonProps['variant']; confetti?: boolean;
  /** 2.5 : un pictogramme (nom d'icône) à la place de la Popy, sur un écran qui montre des vignettes Popy. */
  icon?: string;
}
export interface ActionSheetProps { title?: string; actions: Array<{ label: string; icon?: string; tone?: 'danger' }>; cancelLabel?: string }
export interface DialogProps { title: string; message?: string; mood?: Mood; actions: Array<{ label: string; variant?: ButtonProps['variant'] }> }
export interface ToastProps {
  message: string; action?: string; icon?: string; offset?: number;
  /** 2.5 : sur-titre (« Succès débloqué »), le message devient le nom du succès. */
  title?: string;
  /** 2.5 : la médaille d'un succès à la place de l'icône. */
  mood?: Mood; color?: PantryColor;
  /** 2.5 : la capsule qui attend (semaine, succès, édition) à la place de l'icône. */
  origin?: CapsuleOrigin;
}
export interface BannerProps { tone?: 'offline' | 'update' | 'info'; title?: string; message?: string; action?: string; closable?: boolean }
export interface InAppNoticeProps { title: string; message: string; time?: string }
export interface EmptyStateProps { mood?: Mood; title?: string; message?: string; action?: string; actionVariant?: ButtonProps['variant']; size?: number }
export interface PromptCardProps { mood?: Mood; text: string; action?: string }
export interface ConfettiProps {}
export interface SkeletonProps { kind?: 'post' | 'list'; rows?: number }

/* ---------- 2.5 · La collection (chantiers 43 à 45) ---------- */
export type Rarity = 'courante' | 'rare' | 'brillante' | 'legendaire';
export type VignetteTint = 'yolk' | 'ume' | 'thon' | 'sakura' | 'shiso' | 'ramune' | 'wasabi';
export type CapsuleOrigin = 'semaine' | 'succes' | 'edition';

/** Une vignette telle que le back-office la décrit (§12.2). */
export interface VignetteData {
  /** popy : une des 9 Popys ; photo : un PNG détouré ; image : une image 16:9 ; quote : une réplique, sans image. */
  kind: 'popy' | 'photo' | 'image' | 'quote';
  mood?: Mood; src?: string;
  /** Maquettes seulement : un dégradé abstrait à la place d'une photo (« studio », « dusk/night » pour un buste). */
  art?: string | [string, string];
  ep?: string; duration?: string; quote?: string; quoteMeta?: string;
  name: string; series: string; number: number; total: number;
  rarity: Rarity; tint: VignetteTint;
  /** Le texte du dos : l'anecdote, la réplique en entier, l'épisode. 220 signes au plus. */
  back?: string;
  /** Où l'obtenir, sur la case vide et dans la fiche : « Code de l'épisode 142 ». */
  provenance?: string;
  /** Le numéro de l'exemplaire d'une légendaire : « 37/200 ». Il appartient à l'exemplaire. */
  serial?: string;
  /** Chantier 46 · une vignette d'événement : le nom du salon, posé en badge sur l'image (« Japan Expo 2027 »), ou son logo. */
  eventName?: string; eventLogo?: string;
  /** Chantier 46 · le verso d'une carte à code (side « code ») : le code (8 signes, sans 0, O, 1 ni I), l'image du QR, la consigne. */
  code?: string; qr?: string; howto?: string;
}
export interface VignetteProps extends VignetteData {
  /** recto ; verso (le texte du dos) ; dos (le dos anonyme du tirage : série et rareté) ; code (le verso d'une carte à code, chantier 46). */
  side?: 'recto' | 'verso' | 'dos' | 'code';
  /** Largeur en points ; la hauteur suit (63 × 88). 189 par défaut. */
  width?: number;
  /** m : avec l'étiquette ; s : sans (le nom passe au lecteur d'écran). */
  size?: 'm' | 's';
  /** Pas encore obtenue : silhouette, numéro, rareté ; la provenance dans l'étiquette en taille M. */
  empty?: boolean;
  count?: number; isNew?: boolean; interactive?: boolean;
  /** Reflet de la brillante figé. */
  static?: boolean;
  label?: string;
}
/** La carte imprimée : 69 × 94 mm (63 × 88 et 3 mm de fond perdu), zone sûre à 5 mm de la coupe. */
export interface VignettePrintProps extends VignetteData {
  /** code : le verso de la carte à code (QR, code en clair, consigne), gabarit e05. */
  side?: 'recto' | 'verso' | 'code'; guides?: boolean; zoom?: number;
}
export interface BoxItem extends VignetteData { empty?: boolean; count?: number; isNew?: boolean }
export interface VignetteBoxProps {
  title: string; tint?: VignetteTint; items: BoxItem[];
  /** 370 par défaut. */
  width?: number;
  /** Une boîte complète : closed (le couvercle) ou open. */
  lid?: 'closed' | 'open';
  header?: boolean; heading?: number; interactive?: boolean; static?: boolean;
  /** L'illustration de boîte complète (§12.1), posée sur le couvercle. */
  illustration?: string;
}
export interface BoxShelfProps {
  boxes: Array<{ title: string; tint?: VignetteTint; items: BoxItem[]; note?: string }>; width?: number;
  /** Chantier 48 · 2 par défaut (l'app) ; 6 sur le site à 1240 de large. */
  columns?: number;
  /** Écart entre les boîtes, 14 par défaut. */
  gap?: number;
}
export interface CollectionSummaryProps { count: number; total: number; complete?: number }
export interface CollectionCardProps { title?: string; count: number; total: number; complete?: number; items?: VignetteData[]; itemWidth?: number }
export interface RarityPillProps { rarity: Rarity; size?: 'm' | 's' }
/** Les chances fixées dans le code (D17) : 85 / 12 / 3, jamais de légendaire. */
export interface CapsuleOddsProps { variant?: 'inline' | 'table' }
export interface CapsuleWrapProps {
  wrap?: 'capsule' | 'furoshiki' | 'onigiri'; origin?: CapsuleOrigin;
  state?: 'closed' | 'hold' | 'open1' | 'open2';
  /** Appui maintenu, de 0 à 1. */
  progress?: number;
  size?: number;
  /** La vignette dont le dos sort de l'emballage (état open2). */
  card?: VignetteData;
  label?: string;
}
export interface CapsuleCardProps {
  origin?: CapsuleOrigin; wrap?: CapsuleWrapProps['wrap']; state?: CapsuleWrapProps['state']; count?: number;
  eyebrow?: string; title?: string; detail?: string;
  /** « Ouvrir » par défaut ; none : pas de bouton (hors connexion, déjà ouverte). */
  action?: string; variant?: ButtonProps['variant']; icon?: string;
  oddsLink?: string; fixed?: boolean;
}
export interface CapsuleRowProps { origin?: CapsuleOrigin; wrap?: CapsuleWrapProps['wrap']; title?: string; detail?: string; fixed?: boolean }
export interface CoachmarkProps { title?: string; message?: string; action?: string; top?: number; left?: number; right?: number; bottom?: number; width?: number; arrowX?: number; arrow?: 'top' | 'bottom' }
export interface ShareCollectionProps { kind: 'vignette' | 'box'; handle: string; vignette?: VignetteData; box?: { title: string; tint?: VignetteTint; items: BoxItem[] }; sticker?: string; scale?: number }
export interface CodeInputProps { label?: string; value?: string; placeholder?: string; focused?: boolean; error?: string; helper?: string; disabled?: boolean }
/** Un pictogramme Phosphor de la collection : « sticker/fill », « hand-tap/bold »… */
export interface PictoProps { name: string; size?: number }

/* ---------- 2.5 · Les événements et l'échange (chantiers 46 à 48) ---------- */
/** Un QR à montrer : l'échange en vrai (x05), l'écran du stand. Avec seconds, la barre du temps qui reste. */
export interface QrTileProps {
  /** L'image du QR (SVG ou PNG, noir 100 % sur blanc). */
  src: string;
  /** Côté de la tuile, 240 par défaut ; le QR garde 4 modules de silence. */
  size?: number;
  /** Secondes restantes et période (30 par défaut) : la barre se vide, linéaire. */
  seconds?: number; period?: number;
  /** Le texte sous la barre : « Nouveau code dans 23 s » par défaut. */
  caption?: string;
  /** Ce que dit le lecteur d'écran : « Code QR de l'échange ». */
  label?: string;
}
/** Un échange face à face : ce que tu donnes, ce que tu reçois (x02-4, x03, x05-3, x06). */
export interface TradeSummaryProps {
  give: VignetteData; get: VignetteData;
  /** Le pseudo de l'autre, pour le lecteur d'écran. */
  handle?: string;
  /** Largeur d'une vignette, 150 par défaut. */
  width?: number;
  /** « Tu donnes », « Tu reçois » par défaut ; « Donnée », « Reçue » une fois fait. */
  giveLabel?: string; getLabel?: string;
  /** Sous chaque vignette : « ton double ×2 », « de @lea.cine ». */
  giveTag?: string; getTag?: string;
  /** L'échange est fait : la flèche passe au vert. */
  done?: boolean;
}
/** Une ligne de « Mes échanges » (x04). Toute la ligne est un bouton. */
export interface TradeRowProps {
  give: VignetteData; get: VignetteData;
  /** Le pseudo de l'autre. */
  title: string;
  /** « Popy diable contre Popy intello · envoyée hier ». */
  detail?: string;
  state: 'a-repondre' | 'en-attente' | 'accepte' | 'refuse' | 'expire' | 'annule';
  time?: string;
}
