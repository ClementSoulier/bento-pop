/**
 * La notification reçue app ouverte, chantier 34 (D6) : l'app la montre
 * elle-même, en `InAppNotice`, et le système ne la montre plus en bannière, ni
 * ne sonne ; elle reste dans son centre de notifications.
 *
 * Sauf quand rien ne la verrait : une boîte, une feuille ou une route en
 * modale couvre l'écran, dans sa propre fenêtre, et l'`InAppNotice` de la
 * racine resterait dessous. Le système la montre alors comme avant (D21). Et
 * une notification sans titre ou sans texte n'a rien à montrer dans l'app.
 *
 * Aucun import de `react-native` : les tests lisent ce module.
 */

/** Ce que porte une notification reçue, tel que le système le rend. */
export type NoticeContent = { title?: string | null; body?: string | null };

/** Ce qui couvre l'écran au moment où elle arrive. */
export type NoticeVenue = {
  /**
   * Une route présentée en modale est devant, la recherche d'une case, les
   * commentaires… ; ou, sur iPhone, une page ouverte depuis l'une d'elles.
   */
  rootCovered: boolean;
  /** Les boîtes et les feuilles ouvertes, chacune dans sa `Modal`. */
  layers: number;
};

/** L'app la montre-t-elle elle-même ? */
export function showsInApp(content: NoticeContent, venue: NoticeVenue): boolean {
  const readable = Boolean(content.title?.trim()) && Boolean(content.body?.trim());
  return readable && !venue.rootCovered && venue.layers === 0;
}

/**
 * Ce que le système en fait, app ouverte : rangée dans son centre, toujours ;
 * en bannière et avec son son seulement quand l'app ne la montre pas.
 */
export function foregroundBehavior(inApp: boolean): {
  shouldShowBanner: boolean;
  shouldShowList: boolean;
  shouldPlaySound: boolean;
  shouldSetBadge: boolean;
} {
  return {
    shouldShowBanner: !inApp,
    shouldShowList: true,
    shouldPlaySound: !inApp,
    shouldSetBadge: false,
  };
}

/**
 * Les routes présentées en modale (`app/_layout.tsx`), chacune dans sa propre
 * fenêtre sur iOS, au-dessus de la racine. Un test les compare à la pile : une
 * feuille oubliée ici laisse la notification, et les toasts d'une page ouverte
 * depuis elle, derrière elle.
 */
export const MODAL_ROUTES: ReadonlySet<string> = new Set([
  'search-modal',
  'comments',
  'likes',
  'report',
  'whys',
  'poll',
  'vignette',
]);
