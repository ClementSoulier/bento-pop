import 'server-only';
import type { Json } from '@bento-pop/supabase/types';
import type { AdminSession } from '@/lib/access';
import { mcpActor } from '@/lib/mcp/actor';
import { createAdminClient } from '@/lib/supabase/admin';

/**
 * Le journal des actions sensibles du back-office (table `admin_audit_log` du
 * Supabase web, migration `20261201190000_journal_admin.sql`), consultable sur
 * /journal. Une action journalisée l'est APRÈS avoir réussi.
 *
 * Écrit avec la clé de service : la table n'accepte aucune écriture d'un client.
 * Un échec d'écriture est signalé dans les journaux du serveur sans bloquer
 * l'action, qui a déjà eu lieu.
 */
export type AuditAction =
  // Comptes du back-office (/comptes) : la cible est l'identifiant du compte
  | 'acces.compte_cree'
  | 'acces.revoque'
  | 'acces.retabli'
  | 'acces.lien_tire'
  | 'acces.mot_de_passe_choisi'
  // Comptes de l'app et modération
  | 'compte.supprime'
  | 'compte.modifie'
  | 'compte.banni'
  | 'comptes.orphelins_supprimes'
  // Chantier 35 : les codes des profils invités, et le tampon
  | 'invite.code_tire'
  | 'invite.code_annule'
  | 'compte.tampon'
  // Chantier 56 : compter ou non un membre dans la fréquentation
  | 'compte.frequentation'
  // Chantier 50 : les codes des membres qui ont perdu leur compte
  | 'compte.code_tire'
  | 'compte.code_annule'
  | 'registre_suppressions.purge'
  | 'moderation.signalement_classe'
  | 'moderation.commentaire_masque'
  | 'moderation.commentaire_retabli'
  | 'moderation.pourquoi_masque'
  | 'moderation.pourquoi_retabli'
  | 'moderation.reseaux_effaces'
  // Boutique
  | 'commande.prete'
  | 'commande.expediee'
  | 'commande.remise'
  | 'commande.etape_annulee'
  | 'commande.mail_renvoye'
  | 'retractation.traitee'
  | 'boutique.reglages'
  | 'boutique.produit_supprime'
  // Newsletter
  | 'newsletter.envoi'
  | 'newsletter.envoi_relance'
  | 'newsletter.envoi_annule'
  | 'newsletter.numero_supprime'
  | 'newsletter.inscrit_supprime'
  // Chantier 42 : les succès de l'app
  | 'succes.cree'
  | 'succes.modifie'
  | 'succes.active'
  | 'succes.desactive'
  | 'succes.ordre'
  // Chantier 43 : la collection de l'app
  | 'collection.serie_creee'
  | 'collection.serie_modifiee'
  | 'collection.serie_statut'
  | 'collection.serie_ordre'
  | 'collection.vignette_creee'
  | 'collection.vignette_modifiee'
  | 'collection.vignette_ordre'
  | 'collection.vignette_donnee'
  | 'collection.exemplaire_retire'
  // Chantier 44 : les capsules
  | 'collection.serie_capsules'
  | 'collection.serie_annoncee'
  | 'collection.vignette_edition'
  | 'collection.capsule_offerte'
  // Chantier 45 : les codes à vignette
  | 'collection.code_cree'
  | 'collection.code_modifie'
  | 'collection.code_coupe'
  // Chantier 46 : les salons, leur écran et leurs cartes
  | 'collection.salon_enregistre'
  | 'collection.stand_etat'
  | 'collection.stand_lien_revoque'
  | 'collection.cartes_creees'
  | 'collection.cartes_ouvertes'
  | 'collection.cartes_coupees'
  | 'collection.carte_coupee'
  // Chantier 47 : les échanges
  | 'collection.echange_annule'
  | 'collection.echange_coupe'
  | 'collection.echange_rendu'
  // Chantier 57 : la réserve de questions des quiz, sans leurs réponses
  | 'quiz.question_creee'
  | 'quiz.question_modifiee'
  | 'quiz.question_tranchee'
  | 'quiz.question_ecartee'
  // Chantier 58 : les quiz du jour, les thèmes, les niveaux
  | 'quiz.niveau_change'
  | 'quiz.jour_choisi'
  | 'quiz.jour_recompose'
  | 'quiz.theme_ouvert'
  | 'quiz.theme_ferme'
  | 'quiz.themes_ranges'
  // Chantier 65 : les étapes, leurs dates, l'ouverture d'un thème à une date
  | 'quiz.theme_programme'
  | 'quiz.etape_creee'
  | 'quiz.etape_questions'
  | 'quiz.etape_nommee'
  | 'quiz.etape_programmee'
  | 'quiz.etape_supprimee'
  | 'quiz.sorties_decalees'
  // Chantier 60 : les œuvres qui ont leur quiz
  | 'quiz.oeuvre_creee'
  | 'quiz.oeuvre_modifiee'
  | 'quiz.oeuvre_masquee'
  | 'quiz.oeuvre_remontree'
  // Chantier 59 : une journée protégée, sans effet sur les séries
  | 'quiz.journee_protegee'
  // Réglages
  | 'reglages.site'
  | 'reglages.app'
  // Suppressions de contenus
  | 'contenu.supprime'
  // Chantier 66 : Claude branché, coupé, et l'interrupteur général
  | 'claude_acces.branche'
  | 'claude_acces.coupe'
  | 'claude_acces.interrupteur'
  // Un geste de Claude que son écran ne journalise pas : `claude.<outil>`
  | `claude.${string}`;

export type AuditEntry = {
  action: AuditAction;
  /** La cible lisible : un pseudo, un numéro de commande, un identifiant. */
  target?: string | null;
  /** Le contexte utile à une relecture, jamais de mot de passe ni de jeton. */
  details?: { [key: string]: Json | undefined };
};

export async function logAdminAction(admin: AdminSession, entry: AuditEntry): Promise<void> {
  const client = createAdminClient();
  if (!client) {
    console.error(`[journal] clé de service absente : « ${entry.action} » non journalisée.`);
    return;
  }
  // Un geste fait par Claude porte la même ligne que le même geste à l'écran, marquée.
  const actor = mcpActor();
  if (actor) actor.journaled += 1;
  const via = actor ? { via: actor.human ? 'claude, validé au back-office' : 'claude' } : {};
  const { error } = await client.from('admin_audit_log').insert({
    actor_id: admin.userId,
    actor_email: admin.email,
    action: entry.action,
    target: entry.target ?? null,
    details: { ...entry.details, ...via },
  });
  if (error) console.error(`[journal] « ${entry.action} » non journalisée :`, error.message);
}
