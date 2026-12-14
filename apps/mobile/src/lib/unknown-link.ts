import { APP_LINK_PREFIXES } from './app-links';

/**
 * Une adresse que cette version ne connaît pas, chantier 49 (D2 ; §3.1 de
 * `docs/UX-49-SORTIE-2-5.md`) : un lien mal copié, ou celui d'un écran venu
 * après elle (une carte, un échange). Avant, expo-router montrait son propre
 * écran d'erreur, en anglais.
 */
export type UnknownLinkView = {
  title: string;
  message: string;
  /** « Mettre à jour » passe en premier quand le store a plus récent. */
  update: string | null;
  back: string;
};

/** Le premier segment des liens que le site et les cartes donnent à ouvrir. */
function isSharedLink(pathname: string): boolean {
  const path = pathname.toLowerCase();
  return APP_LINK_PREFIXES.some((prefix) => path.startsWith(prefix));
}

export function unknownLinkView({
  pathname,
  updateAvailable,
  alwaysLatest = false,
}: {
  pathname: string;
  updateAvailable: boolean;
  /** Le web sert toujours la dernière version (chantier 51, D8) : rien à attendre. */
  alwaysLatest?: boolean;
}): UnknownLinkView {
  const back = 'Revenir à l’app';
  if (updateAvailable) {
    return {
      title: 'Un lien tout neuf',
      message:
        'Ce lien demande peut-être la dernière version de l’app. Mets-la à jour, puis rouvre-le.',
      update: 'Mettre à jour',
      back,
    };
  }
  return {
    title: 'Rien par ici',
    message:
      !alwaysLatest && isSharedLink(pathname)
        ? 'Cette version de l’app ne sait pas ouvrir ce lien. Réessaie après sa prochaine mise à jour.'
        : 'Ce lien ne mène nulle part. Il est peut-être mal copié.',
    update: null,
    back,
  };
}
