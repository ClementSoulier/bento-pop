import { create } from 'zustand';

/**
 * L'étage de la dernière page ouverte (`pageLevel`, `lib/sheet-levels.ts`), tenu à
 * jour par la pile elle-même, `pages-over-sheets.ios.tsx` : au-dessus de zéro, une
 * page ouverte depuis une feuille, que la racine ne peut pas recouvrir. Toujours
 * zéro sur Android et dans un navigateur, où la racine passe devant tout.
 */
export const usePageLevel = create<{ level: number }>(() => ({ level: 0 }));
