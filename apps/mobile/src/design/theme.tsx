import { createContext, useContext, type ReactNode } from 'react';
import { border, colors, palette, radius, shadow, size, space, type } from './tokens';

/**
 * Le thème du design system v2 (chantier 30, D4) : les tokens générés depuis le
 * dossier de la refonte, lus par `useTheme()`.
 *
 * Deux thèmes depuis le chantier 55 (`docs/UX-55-THEME-SOMBRE.md`) : la racine
 * de l'app passe celui des Réglages ou du téléphone, et les composants lisent
 * leurs couleurs ici. `palette` ne change pas de thème : elle est pour les
 * surfaces qui gardent leur couleur.
 */
export type Scheme = 'light' | 'dark';

function themeFor(scheme: Scheme) {
  return {
    scheme,
    colors: colors[scheme],
    palette,
    type,
    space,
    radius,
    border,
    size,
    shadow: shadow[scheme],
  };
}

export type Theme = ReturnType<typeof themeFor>;

export const THEMES: Record<Scheme, Theme> = {
  light: themeFor('light'),
  dark: themeFor('dark'),
};

const ThemeContext = createContext<Theme>(THEMES.light);

/**
 * Le thème d'un sous-arbre, le clair par défaut. La racine de l'app le choisit ;
 * plus bas, `scheme="light"` tient une surface qui garde sa couleur en sombre, un
 * écran jaune ou une carte colorée, sans quoi ses textes passeraient en crème.
 */
export function ThemeProvider({
  scheme = 'light',
  children,
}: {
  scheme?: Scheme;
  children: ReactNode;
}) {
  return <ThemeContext.Provider value={THEMES[scheme]}>{children}</ThemeContext.Provider>;
}

export function useTheme(): Theme {
  return useContext(ThemeContext);
}
