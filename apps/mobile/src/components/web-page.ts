import { useEffect } from 'react';
import { usePathname } from 'expo-router';
import { pageTitle } from '@/lib/page-title';

/**
 * Ce qu'un navigateur attend d'une page, et que la pile d'écrans ne fait pas
 * (chantier 51, D14). Seulement pour `WideFrame.web.tsx`.
 *
 * L'app garde ses écrans les uns sous les autres, dans une seule page. On suit donc la
 * page telle qu'elle est affichée, et on y tient à jour : un titre de niveau 1, le
 * premier, et le nom de l'onglet avec lui ; le nom des fenêtres ; le focus, qui va au
 * titre d'un écran neuf et revient où il était au retour ; l'écran du dessous, hors
 * d'atteinte sous un panneau.
 */

const HIDDEN = '[aria-hidden="true"], [inert]';
const REACHABLE =
  'a[href], button:not([disabled]), input:not([disabled]), textarea:not([disabled]), select, [tabindex="0"]';

const isShown = (element: Element) =>
  element.getClientRects().length > 0 && !element.closest(HIDDEN);

const shown = (selector: string, within: ParentNode = document) =>
  Array.from(within.querySelectorAll<HTMLElement>(selector)).filter(isShown);

/** Le panneau ouvert dans sa route, ou `null` : `layer-keys.web.ts` le marque. */
const heldPanel = () => shown('[data-holds]').at(-1) ?? null;

const HEADINGS = 'h1, h2, h3, h4, [role="heading"]';
const textOf = (element: Element) => element.getAttribute('aria-label') ?? element.textContent;

/** Le titre de niveau 1, posé ici, et rendu au suivant. */
let marked: Element | null = null;

function nameThePage(path: string): HTMLElement | null {
  const first = shown(HEADINGS, heldPanel() ?? document)[0] ?? null;
  if (first !== marked) {
    marked?.removeAttribute('aria-level');
    first?.setAttribute('aria-level', '1');
    marked = first;
  }
  const title = pageTitle(path, first ? textOf(first) : null);
  if (document.title !== title) document.title = title;
  return first;
}

/** Une fenêtre porte le nom de son titre, sinon de sa première phrase. */
function nameTheDialogs() {
  for (const dialog of shown('[role="dialog"], [role="alertdialog"]')) {
    const from = shown(HEADINGS, dialog)[0] ?? shown('[dir="auto"]', dialog)[0];
    const name = from ? textOf(from) : null;
    if (name && dialog.getAttribute('aria-label') !== name) dialog.setAttribute('aria-label', name);
  }
}

/**
 * Sous un panneau, la pile cache l'écran au lecteur d'écran sans l'ôter du clavier.
 * À côté de la recherche d'une case, le composer reste vivant : il se lit aussi.
 */
function settleTheScreensBelow() {
  const live = document.querySelector('[data-live]');
  for (const column of Array.from(document.querySelectorAll<HTMLElement>('[data-column]'))) {
    const screen = column.closest<HTMLElement>('[aria-hidden]:not([aria-hidden="false"]), [inert]');
    if (screen === null) continue;
    const hidden = screen.getAttribute('aria-hidden') === 'true';
    if (live && hidden && column.dataset.column === 'feed' && column.getClientRects().length > 0) {
      screen.removeAttribute('aria-hidden');
      screen.inert = false;
    } else if (screen.inert !== hidden) screen.inert = hidden;
  }
}

/** Une image sans texte décore : ce qui l'entoure la dit déjà (`alt` vide, D14). */
function silenceThePictures() {
  for (const image of Array.from(document.querySelectorAll('img:not([alt])'))) {
    image.setAttribute('alt', '');
  }
}

/** Firefox ne sait pas faire grandir un champ avec son texte (`field-sizing`). */
const GROWS = typeof CSS !== 'undefined' && CSS.supports('field-sizing', 'content');
function growTheFields() {
  if (GROWS) return;
  for (const field of Array.from(document.querySelectorAll('textarea'))) {
    field.style.height = 'auto';
    field.style.height = `${field.scrollHeight}px`;
  }
}

/**
 * Les derniers éléments touchés de chaque adresse : y revenir rend le focus au plus
 * récent encore là. Plusieurs, car le champ d'un panneau prend le focus avant que
 * l'adresse ne change, et se range donc sous la page qu'il quitte.
 */
const visited = new Map<string, HTMLElement[]>();
const KEPT = 6;

const isLost = () => {
  const here = document.activeElement;
  return !here || here === document.body || here.closest(HIDDEN) !== null;
};

/**
 * L'élément actif et ce qui l'entoure. « Suivre » laisse la place à « Abonné », qui est
 * un autre bouton : le focus va à ce qui remplace l'élément, au même endroit.
 */
let active: { element: HTMLElement; around: HTMLElement[] } | null = null;
const AROUND = 8;

function follow(element: HTMLElement) {
  const around: HTMLElement[] = [];
  for (let up = element.parentElement; up && around.length < AROUND; up = up.parentElement) {
    around.push(up);
  }
  active = { element, around };
}

function focusTheReplacement() {
  if (!active || active.element.isConnected || !isLost()) return;
  const around = active.around.filter((item) => item.isConnected && isShown(item));
  active = null;
  for (const place of around) {
    const found = shown(REACHABLE, place);
    const next = found.find((item) => item.tabIndex >= 0) ?? found[0];
    if (next) return next.focus({ preventScroll: true });
  }
}

function focusTitle(title: HTMLElement) {
  title.tabIndex = -1;
  title.focus({ preventScroll: true });
}

/** « Aller au contenu » : le titre de la page, d'où Tab continue dans l'écran. */
export function goToContent() {
  const title = nameThePage(window.location.pathname);
  if (title) focusTitle(title);
}

export function useWebPage(): void {
  const path = usePathname();

  useEffect(() => {
    let waiting: ReturnType<typeof setTimeout> | undefined;
    // Le premier écran garde le focus du navigateur : rien n'a encore été perdu.
    let arriving = visited.size > 0 || marked !== null;
    const settle = () => {
      waiting = undefined;
      settleTheScreensBelow();
      nameTheDialogs();
      silenceThePictures();
      growTheFields();
      const title = nameThePage(path);
      if (!arriving) return focusTheReplacement();
      if (!isLost()) {
        arriving = false;
        return;
      }
      const before = visited.get(path)?.findLast((item) => item.isConnected && isShown(item));
      if (before) before.focus({ preventScroll: true });
      else if (title) focusTitle(title);
      else return;
      arriving = false;
    };
    const soon = () => {
      waiting ??= setTimeout(settle, 80);
    };
    const remember = (event: Event) => {
      const target = event.target instanceof Element ? event.target : null;
      const element = target?.closest<HTMLElement>(REACHABLE);
      if (!element || !isShown(element)) return;
      if (event.type === 'focusin') follow(element);
      const others = (visited.get(path) ?? []).filter((item) => item !== element);
      visited.set(path, [...others, element].slice(-KEPT));
    };
    const observer = new MutationObserver(soon);
    observer.observe(document.body, {
      childList: true,
      subtree: true,
      characterData: true,
      attributes: true,
      attributeFilter: ['aria-hidden'],
    });
    document.addEventListener('focusin', remember);
    document.addEventListener('pointerdown', remember);
    document.addEventListener('input', growTheFields);
    soon();
    return () => {
      clearTimeout(waiting);
      observer.disconnect();
      document.removeEventListener('focusin', remember);
      document.removeEventListener('pointerdown', remember);
      document.removeEventListener('input', growTheFields);
    };
  }, [path]);

  // Tab tourne dans le panneau ouvert ; une `Modal` a déjà son propre garde.
  useEffect(() => {
    const hold = (event: KeyboardEvent) => {
      const panel = event.key === 'Tab' ? heldPanel() : null;
      if (!panel || shown('[role="dialog"]').at(-1) !== panel) return;
      const stops = shown(REACHABLE, panel).filter((stop) => stop.tabIndex >= 0);
      const first = stops[0];
      const last = stops.at(-1);
      const here = document.activeElement;
      const inside = here !== null && panel.contains(here);
      const next = event.shiftKey
        ? !inside || here === first || here === marked
          ? last
          : null
        : !inside || here === last
          ? first
          : null;
      if (!next) return;
      event.preventDefault();
      next.focus();
    };
    document.addEventListener('keydown', hold);
    return () => document.removeEventListener('keydown', hold);
  }, []);
}
