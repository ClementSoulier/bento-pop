import 'server-only';
import type { Preview, ToolContext, ToolOutput } from '../tool';

/**
 * Ce qu'une rubrique sait supprimer : l'outil `supprimer` les réunit sous un seul nom, un
 * oui de la personne à chaque fois (chantier 66, §4).
 */
export type Deletion = {
  /** Ce que c'est, pour Claude : « une date de l'agenda du site ». */
  label: string;
  covers: readonly string[];
  adminOnly?: boolean;
  /** Ce qui disparaît et ce que ça entraîne. Refuse un identifiant inconnu. */
  preview(id: string, ctx: ToolContext): Promise<Preview>;
  run(id: string, ctx: ToolContext): Promise<string | ToolOutput>;
};
