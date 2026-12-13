import { codeDisplay, codeFromLink, codeSpokenValue } from '@bento-pop/supabase-mobile/bento';

/**
 * La page `bento-pop.com/vignette/<code>`, chantier 48 (w03, §7 de
 * `docs/UX-48-WEB.md`), sans réseau : le code du lien, lu par la règle de
 * l'app, et les boutons des stores selon le téléphone.
 *
 * La page ne lit pas la base (D1) : le site n'a pas de session, donc pas de
 * plafond d'essais par compte, et une page qui dirait la série d'un code
 * rendrait la liste des codes devinable (D11, D12 du 45).
 */

/** Le code du lien, prêt à montrer ; `null` pour un lien qui ne peut pas en être un (404). */
export type PageCode = {
  /** Tel que l'app l'envoie et que « Copier le code » le copie : « K7MX2QPA ». */
  code: string;
  /** Tel qu'il s'écrit en grand : « K7MX-2QPA », « RAMUNE ». */
  display: string;
  /** Ce que lit le lecteur d'écran : « K 7 M X 2 Q P A ». */
  spoken: string;
};

export function pageCode(raw: string): PageCode | null {
  const code = codeFromLink(raw);
  if (!code) return null;
  return { code, display: codeDisplay(code), spoken: codeSpokenValue(code) };
}

/** Les stores à proposer : celui du téléphone, ou les deux (D42 de la roadmap). */
export type StoreChoice = 'ios' | 'android' | 'both';

/**
 * Le téléphone d'après l'agent du navigateur. Un iPad sous iPadOS se dit
 * Macintosh : il voit les deux, comme un ordinateur.
 */
export function storeChoice(userAgent: string | null | undefined): StoreChoice {
  const ua = userAgent ?? '';
  if (/Android/i.test(ua)) return 'android';
  if (/iPhone|iPad|iPod/i.test(ua)) return 'ios';
  return 'both';
}
