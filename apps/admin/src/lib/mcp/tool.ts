import type { ZodObject, output } from 'zod4';
import type { Json } from '@bento-pop/supabase/types';
import type { AdminSession } from '@/lib/access';
import { mcpActor } from './actor';

/**
 * Un outil que Claude peut appeler (chantier 66).
 *
 * Il appelle l'action ou le chargeur de l'écran, jamais une copie : mêmes règles,
 * mêmes refus, même journal. Il rend un texte écrit champ par champ, jamais une ligne
 * de base telle quelle.
 *
 * `level` dit ce que le serveur exige avant d'agir (docs/UX-66-MCP-ADMIN.md, §4) :
 *   - `read`  : rien ;
 *   - `write` : une connexion « Lire et modifier » ;
 *   - `yes`   : en plus, un oui de la personne, prouvé par un code à usage unique ;
 *   - `click` : en plus, un clic de la personne sur une page du back-office.
 */
export type Level = 'read' | 'write' | 'yes' | 'click';

/** Ce que la personne voit avant de dire oui ou de cliquer. */
export type Preview = {
  /** Le geste à l'infinitif : « Envoyer la newsletter ». */
  title: string;
  /** Des lignes « quoi : valeur », dans l'ordre de lecture. */
  lines: readonly (readonly [label: string, value: string])[];
  /** Ce qui ne se rattrape pas, en une phrase. */
  warning?: string;
  /** Jamais montré : le oui ne vaut plus si cette valeur, ou une ligne, change avant l'envoi. */
  version?: string;
};

export type ToolOutput = {
  text: string;
  /** La cible au journal : un pseudo, un titre, un identifiant. Jamais une adresse mail. */
  target?: string;
  details?: { [key: string]: Json | undefined };
  /**
   * Ce qui ne doit pas passer par la conversation (lien d'invitation) : montré une seule
   * fois, sur la page de validation du back-office. Réservé au niveau `click`.
   */
  secret?: { label: string; value: string };
  /** Rien n'a changé : pas de ligne au journal. */
  unchanged?: boolean;
};

export type ToolContext = { admin: AdminSession };

type Base<S extends ZodObject> = {
  /** Minuscules et tirets bas. Dit sa rubrique : le connecteur Liventure a des noms voisins. */
  name: string;
  title: string;
  description: string;
  input: S;
  /** Réservé au rôle `admin`, comme son écran. Absent : toute l'équipe. */
  adminOnly?: boolean;
  /** Les actions du back-office que l'outil appelle : `catalogue/actions.ts#validateItem`. */
  covers?: readonly string[];
  run(args: output<S>, ctx: ToolContext): Promise<string | ToolOutput>;
};

export type ToolDef<S extends ZodObject = ZodObject> = Base<S> &
  (
    | { level: 'read'; preview?: undefined }
    | { level: 'write'; preview?: undefined }
    | { level: 'yes' | 'click'; preview(args: output<S>, ctx: ToolContext): Promise<Preview> }
  );

/** Déclare un outil en gardant le type de ses valeurs d'entrée. */
export function defineTool<S extends ZodObject>(def: ToolDef<S>): ToolDef {
  return def as unknown as ToolDef;
}

/** Un refus attendu, dit tel quel à Claude. Toute autre erreur reste dans les journaux. */
export class ToolError extends Error {}

type ActionResult = { ok: true } | { ok: false; error: string };

/** Le résultat d'une vérification, ou son refus. Pour une action, prends `must`. */
export function check<R extends ActionResult>(result: R): Extract<R, { ok: true }> {
  if (!result.ok) throw new ToolError(result.error);
  return result as Extract<R, { ok: true }>;
}

/**
 * Le résultat d'une action du back-office, ou son refus. À mettre autour de CHAQUE action
 * d'un outil : c'est ce qui permet de noter un geste arrêté en chemin.
 */
export function must<R extends ActionResult>(result: R): Extract<R, { ok: true }> {
  const done = check(result);
  const actor = mcpActor();
  if (actor) actor.acted += 1;
  return done;
}
