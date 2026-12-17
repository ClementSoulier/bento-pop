/**
 * La demande de notifications, chantier 63 : une seule, la même partout, et « Activer »
 * allume tout. Quand elle se pose, et ce qu'elle dit, sans module natif pour être testé ;
 * le branchement vit dans `push-runtime.ts`. Cf. `docs/UX-63-DEMANDER-LES-NOTIFICATIONS.md`.
 */

import type { DeviceSettings, PushPermission } from './push';

/** Ce qu'on vient de faire, et donc le titre de la demande. */
export type NotificationMoment =
  /** La dernière case d'un bento vient d'être remplie. */
  | 'bento'
  /** Le composer s'ouvre sur un bento déjà complet : les membres d'avant la 2.5. */
  | 'visit'
  | 'item'
  | 'publish'
  | 'edition'
  | 'quiz'
  | 'streak';

/**
 * Ce que l'accord du système n'allume pas tout seul : les autres lignes naissent allumées,
 * celles-ci demandent un oui (Apple, règle 4.5.4, et D12 du 59).
 */
export type AskedSetting = 'editorial' | 'streak';
const ASKED: readonly AskedSetting[] = ['editorial', 'streak'];

export function isAskedSetting(setting: string): setting is AskedSetting {
  return (ASKED as readonly string[]).includes(setting);
}

/** Ce qu'on a déjà répondu, par compte et par téléphone. */
export type AskMemory = {
  /** Combien de fois la demande s'est refermée sans accord. */
  count: number;
  /** La dernière fois, en millisecondes. */
  at: number;
  /** Ce qu'on a éteint à la main dans les réglages : « Activer » n'y revient pas (R3). */
  cut: readonly AskedSetting[];
};

export const NO_ASK_MEMORY: AskMemory = { count: 0, at: 0, cut: [] };

/** « Plus tard » : pas avant trois jours, et trois fois au plus (arbitré le 17 décembre 2026). */
export const ASK_AGAIN_MS = 3 * 24 * 60 * 60 * 1000;
export const ASK_MAX = 3;

/** La mémoire rangée sur le téléphone, ou une neuve si elle ne se lit pas. */
export function parseAskMemory(raw: string | null): AskMemory {
  if (!raw) return NO_ASK_MEMORY;
  try {
    const { count, at, cut } = JSON.parse(raw) as Partial<Record<keyof AskMemory, unknown>>;
    if (typeof count !== 'number' || typeof at !== 'number') return NO_ASK_MEMORY;
    return { count, at, cut: Array.isArray(cut) ? cut.filter(isAskedSetting) : [] };
  } catch {
    return NO_ASK_MEMORY;
  }
}

/** « Plus tard », la feuille refermée, ou un refus dans la boîte du système. */
export function postponedAsk(memory: AskMemory, now: number): AskMemory {
  return { ...memory, count: memory.count + 1, at: now };
}

/** Un interrupteur touché dans les réglages. */
export function switchedByHand(memory: AskMemory, setting: AskedSetting, on: boolean): AskMemory {
  const others = memory.cut.filter((line) => line !== setting);
  return { ...memory, cut: on ? others : [...others, setting] };
}

/** Ce que « Activer » allume. La série éteinte n'est pas nommée : elle ne s'allume pas non plus. */
export function settingsToTurnOn(memory: AskMemory, streakOpen: boolean): AskedSetting[] {
  return ASKED.filter(
    (setting) => !memory.cut.includes(setting) && (setting !== 'streak' || streakOpen),
  );
}

/**
 * Poser la demande ? Jamais quand le système ne peut plus demander : « Activer »
 * n'ouvrirait rien. Ouvrir le composer n'est pas un geste : il ne la pose que la première
 * fois. Une date à venir, l'horloge reculée, ne retient rien.
 */
export function mayAskNotifications(input: {
  moment: NotificationMoment;
  memory: AskMemory;
  permission: PushPermission;
  /** Les réglages de l'appareil, l'autorisation accordée ; `null` s'ils ne se lisent pas. */
  device: DeviceSettings | null;
  streakOpen: boolean;
  now: number;
}): boolean {
  const { moment, memory, permission, device, streakOpen, now } = input;
  if (permission.granted) {
    const missing = settingsToTurnOn(memory, streakOpen).filter(
      (setting) => device?.[setting] === false,
    );
    // Il ne manque que le signe du soir : il se propose au soir d'une bouchée.
    if (!missing.includes('editorial') && !(missing.length > 0 && moment === 'streak')) {
      return false;
    }
  } else if (!permission.canAskAgain) return false;
  if (memory.count >= ASK_MAX) return false;
  if (memory.count === 0) return true;
  if (moment === 'visit') return false;
  const elapsed = now - memory.at;
  return !(elapsed >= 0 && elapsed < ASK_AGAIN_MS);
}

/** Une notification telle qu'elle arrive, en exemple sur la feuille. */
export type NotificationPreview = { title: string; body: string };

/** Ce que disent nos envois, au mot près (`apps/admin/src/lib/push/content.ts`). */
const PREVIEWS = {
  likes: { title: '3 nouveaux j’aime', body: '3 personnes ont aimé ton bento.' },
  edition: { title: 'Nouvelle édition', body: 'Compose ton bento de la semaine.' },
  streak: {
    title: 'Ta boîte attend sa 3e bouchée',
    body: 'Le quiz du jour prend deux minutes.',
  },
  item: { title: 'Proposition validée', body: 'Ta case est en ligne.' },
} satisfies Record<string, NotificationPreview>;

/** L'exemple qui parle du geste qu'on vient de faire passe en tête. */
const FIRST: Partial<Record<NotificationMoment, keyof typeof PREVIEWS>> = {
  item: 'item',
  edition: 'edition',
  quiz: 'edition',
  streak: 'streak',
};

const TITLES: Record<Exclude<NotificationMoment, 'item'>, string> = {
  bento: 'On te tient au courant ?',
  visit: 'On te tient au courant ?',
  publish: 'On te dit quand ton bento plaît ?',
  edition: 'On te prévient quand une édition sort ?',
  quiz: 'On te tient au courant ?',
  streak: 'On te fait signe le soir ?',
};

/** « Interstellar » dit quelque chose, « ton item » presque rien (§5.1 du 17). */
function itemTitle(title: string | undefined): string {
  const name = title?.trim();
  return name
    ? `On te prévient quand « ${name} » est validé ?`
    : 'On te prévient quand ton item est validé ?';
}

/**
 * Ce qu'on allume, les éditions en toutes lettres, et où tout couper : c'est l'accord que
 * demande la règle 4.5.4 d'Apple pour ce que l'équipe décide d'envoyer. La série ne se
 * nomme qu'allumée.
 */
export function notificationPromise(streakOpen: boolean): string {
  return `Les j’aime et les commentaires, les éditions du lundi, ${streakOpen ? 'ta série' : 'tes items validés'}.`;
}
export const NOTIFICATIONS_OFF_SWITCH = 'Tu règles tout dans ton profil.';

export type NotificationAsk = {
  title: string;
  message: string;
  primary: string;
  secondary: string;
  previews: readonly NotificationPreview[];
};

export function notificationAsk(input: {
  moment: NotificationMoment;
  /** L'item qu'on vient de proposer. */
  item?: string;
  streakOpen: boolean;
  /** Le système laisse déjà passer une partie des notifications. */
  granted: boolean;
}): NotificationAsk {
  const { moment, item, streakOpen, granted } = input;
  const order: (keyof typeof PREVIEWS)[] = ['likes', 'edition', streakOpen ? 'streak' : 'item'];
  const first = FIRST[moment];
  const keys = first ? [first, ...order.filter((key) => key !== first)].slice(0, 3) : order;
  return {
    title: moment === 'item' ? itemTitle(item) : TITLES[moment],
    message: `${notificationPromise(streakOpen)}\n${NOTIFICATIONS_OFF_SWITCH}`,
    primary: granted ? 'Tout activer' : 'Activer les notifications',
    secondary: 'Plus tard',
    previews: keys.map((key) => PREVIEWS[key]),
  };
}

export const NOTIFICATIONS_ON = 'Notifications activées';
export const NOTIFICATIONS_FAILED =
  'Les notifications n’ont pas pu s’activer. Vérifie ta connexion.';
