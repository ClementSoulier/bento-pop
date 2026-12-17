import { Platform, Share } from 'react-native';
import { sharedBoxPath } from '@bento-pop/supabase-mobile/bento';

/**
 * Partage d'un bento via le share natif de la plateforme.
 *
 * MVP : on partage uniquement l'URL publique (texte + lien). La génération
 * d'une image PNG façon story Instagram viendra en P3.x avec
 * `react-native-view-shot` + `expo-sharing.shareAsync(localUri)`.
 *
 * Web : utilise Web Share API si dispo (mobile Safari, Chrome Android),
 *       sinon fallback navigator.clipboard.writeText + return 'copied'.
 * Native : Share.share natif iOS/Android.
 */

const SITE = 'https://bento-pop.com';

/** Ce que dit un navigateur sans feuille de partage, le lien une fois copié. */
export const LINK_COPIED = 'Lien copié. Tu peux le coller où tu veux.';

export type ShareOutcome = 'shared' | 'copied' | 'cancelled' | 'unsupported';

/**
 * Adresse publique d'un bento, sous sa forme canonique.
 *
 * En minuscules : c'est la forme canonique côté web, où toute autre casse
 * déclenche une redirection 308. Partager directement la bonne évite un
 * aller-retour, et surtout évite qu'un aperçu de messagerie doive suivre
 * une redirection — certains robots ne le font pas et n'affichent alors
 * aucun aperçu.
 *
 * L'unicité étant posée en base sur `lower(pseudo)`, la minuscule désigne
 * sans ambiguïté la même personne.
 */
export function publicBentoUrl(
  pseudo: string,
  slug?: string | null,
  isPrimary = true,
): string {
  const compte = `${SITE}/u/${pseudo.trim().toLowerCase()}`;
  // Le principal se partage à l'adresse du compte, comme avant le chantier
  // 16 : c'est elle qui circule déjà, et c'est elle que la landing donne
  // pour canonique.
  return isPrimary || !slug ? compte : `${compte}/${slug}`;
}

/**
 * Adresse d'une boîte complète sur le site (chantier 48, D10) : une page qui
 * la montre, avec son aperçu de lien.
 */
export function publicBoxUrl(pseudo: string, seriesId: string): string {
  return `${SITE}${sharedBoxPath(pseudo, seriesId)}`;
}

/** Idem sans le protocole, pour l'afficher sur l'image de partage. */
export function publicBentoLabel(
  pseudo: string,
  slug?: string | null,
  isPrimary = true,
): string {
  return publicBentoUrl(pseudo, slug, isPrimary).replace(/^https:\/\//, '');
}

export async function shareBento(
  pseudo: string,
  slug?: string | null,
  isPrimary = true,
): Promise<ShareOutcome> {
  const url = publicBentoUrl(pseudo, slug, isPrimary);
  const title = `Mon Bento Pop · @${pseudo}`;
  return shareLink(title, `Mon Bento Pop @${pseudo} 🍱\n${url}`, url);
}

/** La boîte complète d'une série, par l'adresse de sa page (chantier 48, D10). */
export async function shareBox(
  pseudo: string,
  series: { id: string; name: string },
): Promise<ShareOutcome> {
  const url = publicBoxUrl(pseudo, series.id);
  return shareLink(
    `${series.name} · @${pseudo}`,
    `J’ai complété la boîte «\u00a0${series.name}\u00a0» 🍱\n${url}`,
    url,
  );
}

/**
 * Un article ou un podcast : la feuille de partage du système. Un navigateur qui n'en
 * a pas, Firefox sur ordinateur, copie le lien et rend `copied` (chantier 51).
 */
export async function shareContent(
  content: { title?: string; message: string; url?: string },
  url: string,
): Promise<ShareOutcome> {
  if (Platform.OS === 'web') {
    const title = content.title ?? content.message;
    return shareLink(title, title, url);
  }
  try {
    await Share.share(content);
    return 'shared';
  } catch {
    return 'unsupported';
  }
}

/**
 * Le score du quiz du jour (chantier 58, D11) : un texte seul, qui finit par
 * l'adresse. Un navigateur sans feuille de partage le copie en entier.
 */
export async function shareText(message: string): Promise<ShareOutcome> {
  if (Platform.OS !== 'web') {
    try {
      const res = await Share.share({ message });
      return res.action === Share.dismissedAction ? 'cancelled' : 'shared';
    } catch {
      return 'unsupported';
    }
  }
  const nav = typeof navigator !== 'undefined' ? navigator : null;
  if (nav?.share) {
    try {
      await nav.share({ text: message });
      return 'shared';
    } catch {
      return 'cancelled';
    }
  }
  if (!nav?.clipboard?.writeText) return 'unsupported';
  await nav.clipboard.writeText(message);
  return 'copied';
}

async function shareLink(title: string, message: string, url: string): Promise<ShareOutcome> {
  if (Platform.OS === 'web') {
    const nav = typeof navigator !== 'undefined' ? navigator : null;
    if (nav?.share) {
      try {
        await nav.share({ title, text: message, url });
        return 'shared';
      } catch (e) {
        // L'utilisateur a annulé — pas une vraie erreur.
        if ((e as { name?: string }).name === 'AbortError') return 'cancelled';
        return 'cancelled';
      }
    }
    if (nav?.clipboard?.writeText) {
      await nav.clipboard.writeText(url);
      return 'copied';
    }
    return 'unsupported';
  }

  try {
    const res = await Share.share({ title, message, url });
    return res.action === Share.dismissedAction ? 'cancelled' : 'shared';
  } catch {
    return 'unsupported';
  }
}
