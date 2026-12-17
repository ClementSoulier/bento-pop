import { collectionTabLabel } from '@/lib/capsules';
import { notificationsTabLabel } from '@/lib/notifications';
import type { IconName } from '../icons';
import { border, size } from '../tokens';

export type TabKey = 'table' | 'trouver' | 'quiz' | 'compose' | 'notifs' | 'collection' | 'profil';

/**
 * Les onglets du design, dans leur ordre (chantier 31) : La table, Trouver,
 * Compose au centre, Notifs, Profil. Compose et Profil n'ont pas d'icône : la
 * pastille jaune pour l'un, l'avatar de la personne pour l'autre. Collection
 * (chantier 43, A1) prend la place de Notifs quand la collection est allumée, et
 * Quiz (chantier 58, D17) celle de Trouver quand les quiz le sont.
 */
export const TABS: readonly { key: TabKey; label: string; icon?: IconName }[] = [
  { key: 'table', label: 'La table', icon: 'bowl-steam' },
  { key: 'trouver', label: 'Trouver', icon: 'magnifying-glass' },
  { key: 'quiz', label: 'Quiz', icon: 'lightbulb' },
  { key: 'compose', label: 'Compose' },
  { key: 'notifs', label: 'Notifs', icon: 'bell' },
  { key: 'collection', label: 'Collection', icon: 'sticker' },
  { key: 'profil', label: 'Profil' },
];

/**
 * Les onglets que la barre montre : les cinq de la 2.0.0, ou quatre quand la
 * zone de notifications est coupée depuis le back-office, Compose devenant le
 * troisième (D2 du 31). La collection allumée (chantier 43, A1), Collection
 * prend la place de Notifs, dont la cloche monte dans l'en-tête de La table :
 * la barre garde ses cinq onglets, Notifs coupé ou non.
 *
 * Les quiz allumés (chantier 58), Quiz prend la place de Trouver, qui s'ouvre par
 * une loupe dans La table (D17). `roomy`, la colonne d'ordinateur, garde les deux :
 * la place n'y manque pas (D18).
 */
export function visibleTabs(
  notificationsOn: boolean,
  collectionOn = false,
  quizOn = false,
  roomy = false,
): TabKey[] {
  return TABS.map((tab) => tab.key).filter((key) => {
    if (key === 'quiz') return quizOn;
    if (key === 'trouver') return roomy || !quizOn;
    if (key === 'collection') return collectionOn;
    if (key === 'notifs') return notificationsOn && !collectionOn;
    return true;
  });
}

/**
 * La hauteur de la barre : ses onglets (`size-tabbar`), son filet et la zone
 * sûre du bas, 57 points à l'iPhone SE, 91 aux iPhone à indicateur d'accueil.
 */
export function tabBarHeight(insetBottom: number): number {
  const inset = Number.isFinite(insetBottom) ? Math.max(0, insetBottom) : 0;
  return size.tabbar + border.hairline + inset;
}

/** Ce que dit le point de l'onglet Quiz (chantier 59, R33). */
export const QUIZ_DOT_LABEL = 'ta boîte attend sa bouchée';

/**
 * Ce que le lecteur d'écran entend d'un onglet : « La table, onglet 1 sur 5 » ;
 * Notifs avec le nombre de nouveautés, « Notifications, 2 nouvelles, onglet 4
 * sur 5 » (D20 du chantier 24).
 */
export function tabAccessibilityLabel(
  key: TabKey,
  position: number,
  total: number,
  notifications = 0,
  capsules = 0,
  quizWaits = false,
): string {
  if (key === 'notifs') return notificationsTabLabel(notifications, position, total);
  // Chantier 44 : le point d'une capsule qui attend se dit avec l'onglet.
  if (key === 'collection') return collectionTabLabel(capsules, position, total);
  const label = TABS.find((tab) => tab.key === key)?.label ?? key;
  // Chantier 59 : le point de la boîte qui attend, de même.
  if (key === 'quiz' && quizWaits) {
    return `${label}, ${QUIZ_DOT_LABEL}, onglet ${position} sur ${total}`;
  }
  return `${label}, onglet ${position} sur ${total}`;
}
