/**
 * Ce que purge `/api/revalidate` pour un chemin reçu, chantier 49.
 *
 * La base de l'app prévient le site par les pages d'un compte, `/u/<pseudo>`.
 * Ses boîtes partagées (`/boite/<pseudo>/<série>`, chantier 48) en dépendent
 * sans qu'elle les connaisse : un compte supprimé doit disparaître des deux à
 * la fois. Les aperçus de lien, eux, se dessinent à chaque demande.
 */
export type Purge = {
  path: string;
  /** Pour un motif, `[pseudo]` compris : toutes les pages qu'il a rendues. */
  type?: 'page';
};

/**
 * Next ne sait pas purger les boîtes d'un seul compte : le motif les purge
 * toutes. Chacune se recalcule à sa visite suivante, en trois lectures.
 */
const SHARED_BOXES: Purge = { path: '/boite/[pseudo]/[serie]', type: 'page' };

const ACCOUNT_PAGE = /^\/u\/[^/]+$/;

export function purgePlan(paths: readonly string[]): Purge[] {
  const plan = new Map<string, Purge>();
  const add = (purge: Purge) => plan.set(`${purge.path} ${purge.type ?? ''}`, purge);
  for (const path of paths) {
    add({ path });
    if (ACCOUNT_PAGE.test(path)) add(SHARED_BOXES);
  }
  return [...plan.values()];
}
