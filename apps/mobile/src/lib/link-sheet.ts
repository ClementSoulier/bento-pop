/**
 * Une seule feuille de lien à la fois, chantier 46.
 *
 * Chaque lien `bento-pop.com/vignette/<code>` ouvrait sa route : la carte
 * suivante, ou le QR du stand visé une deuxième fois, se posait par-dessus la
 * feuille d'avant. La vignette fermée, l'ancien refus revenait, et une fiche
 * ouverte de là s'affichait en carte flottante.
 *
 * La feuille dit si elle est devant ; le routeur la réutilise alors, avec le
 * nouveau code. Sous un autre écran, elle garde sa place : déplacer une
 * modale dans la pile peut figer iOS (`expo-router`, `dangerouslySingular`).
 */
let onTop = false;

export function setLinkSheetOnTop(value: boolean): void {
  onTop = value;
}

/** L'identité de la route pour le routeur : la même tant que la feuille est devant. */
export function linkSheetId(): string | undefined {
  return onTop ? 'vignette' : undefined;
}
