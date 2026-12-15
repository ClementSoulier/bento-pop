/**
 * Le clavier d'une feuille posée dans sa route (chantier 51, D14). Rien à faire dans
 * l'app : le système garde le focus, et le retour d'Android la ferme. Le navigateur
 * a son fichier, `layer-keys.web.ts`.
 */

/** Échap ferme la feuille du dessus. `covered` : une `Modal` est ouverte par-dessus. */
export function useEscape(_onClose: () => void, _active: boolean, _covered: () => boolean): void {}

/**
 * Le titre d'une boîte reçoit le focus à l'ouverture, plutôt que son premier bouton :
 * « Supprimer » ne part pas d'un second appui sur Entrée.
 */
export const DIALOG_START: object = {};

/** Ce qui fait d'un panneau une fenêtre pour le lecteur d'écran. */
export function dialogProps(_live: boolean): object {
  return {};
}
