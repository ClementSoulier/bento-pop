import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { test } from 'node:test';

/**
 * Garde-fou statique : chaque action sensible du back-office écrit au journal
 * (`logAdminAction`, lib/audit.ts, page /journal). Retirer un appel, ou changer
 * l'action qu'il journalise, fait échouer ce test.
 */

const PROTECTED = join(process.cwd(), 'src', 'app', '(protected)');

type Expected = {
  file: string;
  fn: string;
  action: string;
  /** Pour `contenu.supprime` : le type de contenu attendu dans `details`. */
  type?: string;
};

const EXPECTED: Expected[] = [
  // Comptes du back-office
  { file: 'comptes/actions.ts', fn: 'createTeamAccount', action: 'acces.compte_cree' },
  { file: 'comptes/actions.ts', fn: 'issueAccessLink', action: 'acces.lien_tire' },
  { file: 'comptes/actions.ts', fn: 'revokeTeamAccount', action: 'acces.revoque' },
  { file: 'comptes/actions.ts', fn: 'restoreTeamAccount', action: 'acces.retabli' },
  // Comptes de l'app et modération
  { file: 'bentos/actions.ts', fn: 'deleteUserAccount', action: 'compte.supprime' },
  { file: 'utilisateurs/actions.ts', fn: 'deleteMobileUser', action: 'compte.supprime' },
  { file: 'utilisateurs/actions.ts', fn: 'updateMobileUser', action: 'compte.modifie' },
  {
    file: 'utilisateurs/actions.ts',
    fn: 'deleteOrphanAccounts',
    action: 'comptes.orphelins_supprimes',
  },
  {
    file: 'utilisateurs/actions.ts',
    fn: 'purgeDeletionRegistry',
    action: 'registre_suppressions.purge',
  },
  // Chantier 35 : les codes des profils invités, et le tampon
  { file: 'utilisateurs/actions.ts', fn: 'issueGuestCode', action: 'invite.code_tire' },
  { file: 'utilisateurs/actions.ts', fn: 'revokeGuestCode', action: 'invite.code_annule' },
  { file: 'utilisateurs/actions.ts', fn: 'setGuestBadge', action: 'compte.tampon' },
  // Chantier 50 : ceux des membres qui ont perdu leur compte
  { file: 'utilisateurs/actions.ts', fn: 'issueGuestCode', action: 'compte.code_tire' },
  { file: 'utilisateurs/actions.ts', fn: 'revokeGuestCode', action: 'compte.code_annule' },
  { file: 'reports/actions.ts', fn: 'banUser', action: 'compte.banni' },
  { file: 'reports/actions.ts', fn: 'dismissReport', action: 'moderation.signalement_classe' },
  { file: 'reports/actions.ts', fn: 'hideComment', action: 'moderation.commentaire_masque' },
  { file: 'reports/actions.ts', fn: 'restoreComment', action: 'moderation.commentaire_retabli' },
  { file: 'reports/actions.ts', fn: 'hideWhy', action: 'moderation.pourquoi_masque' },
  { file: 'reports/actions.ts', fn: 'restoreWhy', action: 'moderation.pourquoi_retabli' },
  { file: 'reports/actions.ts', fn: 'clearSocialLinks', action: 'moderation.reseaux_effaces' },
  // Boutique
  { file: 'boutique/commandes/actions.ts', fn: 'markReady', action: 'commande.prete' },
  { file: 'boutique/commandes/actions.ts', fn: 'shipOrder', action: 'commande.expediee' },
  { file: 'boutique/commandes/actions.ts', fn: 'markHanded', action: 'commande.remise' },
  { file: 'boutique/commandes/actions.ts', fn: 'undoOrderStep', action: 'commande.etape_annulee' },
  { file: 'boutique/commandes/actions.ts', fn: 'resendOrderMail', action: 'commande.mail_renvoye' },
  {
    file: 'boutique/retractations/actions.ts',
    fn: 'setWithdrawalHandled',
    action: 'retractation.traitee',
  },
  { file: 'boutique/actions.ts', fn: 'saveShopSettings', action: 'boutique.reglages' },
  { file: 'boutique/actions.ts', fn: 'deleteProduct', action: 'boutique.produit_supprime' },
  // Newsletter
  { file: 'newsletter/numeros/actions.ts', fn: 'sendIssue', action: 'newsletter.envoi' },
  { file: 'newsletter/numeros/actions.ts', fn: 'retrySend', action: 'newsletter.envoi_relance' },
  { file: 'newsletter/numeros/actions.ts', fn: 'cancelIssue', action: 'newsletter.envoi_annule' },
  {
    file: 'newsletter/numeros/actions.ts',
    fn: 'deleteIssue',
    action: 'newsletter.numero_supprime',
  },
  { file: 'newsletter/actions.ts', fn: 'deleteSubscriber', action: 'newsletter.inscrit_supprime' },
  // Chantier 42 : les succès de l'app
  { file: 'collection/succes/actions.ts', fn: 'createAchievementAction', action: 'succes.cree' },
  { file: 'collection/succes/actions.ts', fn: 'updateAchievementAction', action: 'succes.modifie' },
  {
    file: 'collection/succes/actions.ts',
    fn: 'activateAchievementAction',
    action: 'succes.active',
  },
  {
    file: 'collection/succes/actions.ts',
    fn: 'deactivateAchievementAction',
    action: 'succes.desactive',
  },
  { file: 'collection/succes/actions.ts', fn: 'moveAchievementAction', action: 'succes.ordre' },
  {
    file: 'collection/succes/actions.ts',
    fn: 'setAchievementsSwitchAction',
    action: 'reglages.app',
  },
  {
    file: 'collection/succes/actions.ts',
    fn: 'deleteAchievementAction',
    action: 'contenu.supprime',
    type: 'succes',
  },
  // Chantier 43 : la collection de l'app, ses séries et ses vignettes
  { file: 'collection/actions.ts', fn: 'setCollectionSwitchAction', action: 'reglages.app' },
  { file: 'collection/actions.ts', fn: 'createSeriesAction', action: 'collection.serie_creee' },
  { file: 'collection/actions.ts', fn: 'updateSeriesAction', action: 'collection.serie_modifiee' },
  { file: 'collection/actions.ts', fn: 'setSeriesStatusAction', action: 'collection.serie_statut' },
  { file: 'collection/actions.ts', fn: 'moveSeriesAction', action: 'collection.serie_ordre' },
  {
    file: 'collection/actions.ts',
    fn: 'deleteSeriesAction',
    action: 'contenu.supprime',
    type: 'serie',
  },
  {
    file: 'collection/actions.ts',
    fn: 'createVignetteAction',
    action: 'collection.vignette_creee',
  },
  {
    file: 'collection/actions.ts',
    fn: 'updateVignetteAction',
    action: 'collection.vignette_modifiee',
  },
  {
    file: 'collection/actions.ts',
    fn: 'reorderVignettesAction',
    action: 'collection.vignette_ordre',
  },
  {
    file: 'collection/actions.ts',
    fn: 'deleteVignetteAction',
    action: 'contenu.supprime',
    type: 'vignette',
  },
  // Chantier 43 (D4) : la fiche d'un compte, son album
  {
    file: 'utilisateurs/[id]/actions.ts',
    fn: 'giveVignetteAction',
    action: 'collection.vignette_donnee',
  },
  {
    file: 'utilisateurs/[id]/actions.ts',
    fn: 'revokeCopyAction',
    action: 'collection.exemplaire_retire',
  },
  // Chantier 56 (D10) : sortir un membre de la fréquentation, ou l'y remettre
  {
    file: 'utilisateurs/[id]/actions.ts',
    fn: 'setMemberCountedAction',
    action: 'compte.frequentation',
  },
  // Chantier 44 : les capsules
  { file: 'collection/actions.ts', fn: 'setCapsulesSwitchAction', action: 'reglages.app' },
  {
    file: 'collection/actions.ts',
    fn: 'setSeriesInCapsulesAction',
    action: 'collection.serie_capsules',
  },
  {
    file: 'collection/actions.ts',
    fn: 'announceSeriesAction',
    action: 'collection.serie_annoncee',
  },
  {
    file: 'editions/actions.ts',
    fn: 'setEditionVignetteAction',
    action: 'collection.vignette_edition',
  },
  {
    file: 'editions/actions.ts',
    fn: 'createEditionVignetteAction',
    action: 'collection.vignette_edition',
  },
  {
    file: 'utilisateurs/[id]/actions.ts',
    fn: 'giveCapsuleAction',
    action: 'collection.capsule_offerte',
  },
  // Chantier 45 : les codes à vignette
  { file: 'collection/codes/actions.ts', fn: 'setCodesSwitchAction', action: 'reglages.app' },
  {
    file: 'collection/codes/actions.ts',
    fn: 'createEpisodeCodeAction',
    action: 'collection.code_cree',
  },
  {
    file: 'collection/codes/actions.ts',
    fn: 'updateEpisodeCodeAction',
    action: 'collection.code_modifie',
  },
  { file: 'collection/codes/actions.ts', fn: 'cutCodeAction', action: 'collection.code_coupe' },
  // Chantier 46 : les salons
  {
    file: 'collection/evenements/actions.ts',
    fn: 'saveFairAction',
    action: 'collection.salon_enregistre',
  },
  {
    file: 'collection/evenements/actions.ts',
    fn: 'setStandStateAction',
    action: 'collection.stand_etat',
  },
  {
    file: 'collection/evenements/actions.ts',
    fn: 'rotateStandAction',
    action: 'collection.stand_lien_revoque',
  },
  {
    file: 'collection/evenements/actions.ts',
    fn: 'createCardLotAction',
    action: 'collection.cartes_creees',
  },
  {
    file: 'collection/evenements/actions.ts',
    fn: 'cutCardLotAction',
    action: 'collection.cartes_coupees',
  },
  {
    file: 'collection/evenements/actions.ts',
    fn: 'cutCardAction',
    action: 'collection.carte_coupee',
  },
  // Chantier 47 : les échanges
  {
    file: 'collection/echanges/actions.ts',
    fn: 'setTradesSwitchAction',
    action: 'reglages.app',
  },
  {
    file: 'collection/echanges/actions.ts',
    fn: 'voidTradeAction',
    action: 'collection.echange_annule',
  },
  {
    file: 'collection/echanges/actions.ts',
    fn: 'suspendTradesAction',
    action: 'collection.echange_coupe',
  },
  {
    file: 'collection/echanges/actions.ts',
    fn: 'restoreTradesAction',
    action: 'collection.echange_rendu',
  },
  // Chantier 57 : la réserve de questions, un seul geste et quatre actions
  { file: 'quiz/actions.ts', fn: 'saveQuestionAction', action: 'quiz.question_creee' },
  { file: 'quiz/actions.ts', fn: 'saveQuestionAction', action: 'quiz.question_modifiee' },
  { file: 'quiz/actions.ts', fn: 'saveQuestionAction', action: 'quiz.question_tranchee' },
  { file: 'quiz/actions.ts', fn: 'saveQuestionAction', action: 'quiz.question_ecartee' },
  // Chantier 58 : les quiz du jour, les thèmes, les niveaux, l'interrupteur
  { file: 'quiz/actions.ts', fn: 'setQuestionLevelAction', action: 'quiz.niveau_change' },
  { file: 'quiz/jour/actions.ts', fn: 'saveDayAction', action: 'quiz.jour_choisi' },
  { file: 'quiz/jour/actions.ts', fn: 'saveDayAction', action: 'quiz.jour_recompose' },
  { file: 'quiz/themes/actions.ts', fn: 'setThemeOpenAction', action: 'quiz.theme_ouvert' },
  { file: 'quiz/themes/actions.ts', fn: 'setThemeOpenAction', action: 'quiz.theme_ferme' },
  { file: 'quiz/themes/actions.ts', fn: 'sortThemesAction', action: 'quiz.themes_ranges' },
  { file: 'config/mobile/actions.ts', fn: 'setQuizSwitchAction', action: 'reglages.app' },
  // Chantier 65 : les étapes et leurs dates
  { file: 'quiz/themes/actions.ts', fn: 'setThemeOpenAction', action: 'quiz.theme_programme' },
  { file: 'quiz/themes/actions.ts', fn: 'shiftReleasesAction', action: 'quiz.sorties_decalees' },
  { file: 'quiz/etapes/actions.ts', fn: 'createStepAction', action: 'quiz.etape_creee' },
  { file: 'quiz/etapes/actions.ts', fn: 'saveStepQuestionsAction', action: 'quiz.etape_questions' },
  { file: 'quiz/etapes/actions.ts', fn: 'fillStepAction', action: 'quiz.etape_questions' },
  { file: 'quiz/etapes/actions.ts', fn: 'nameStepAction', action: 'quiz.etape_nommee' },
  { file: 'quiz/etapes/actions.ts', fn: 'releaseStepAction', action: 'quiz.etape_programmee' },
  { file: 'quiz/etapes/actions.ts', fn: 'deleteStepAction', action: 'quiz.etape_supprimee' },
  // Chantier 60 : les œuvres qui ont leur quiz, et leur interrupteur
  { file: 'quiz/oeuvres/actions.ts', fn: 'saveWorkAction', action: 'quiz.oeuvre_creee' },
  { file: 'quiz/oeuvres/actions.ts', fn: 'saveWorkAction', action: 'quiz.oeuvre_modifiee' },
  { file: 'quiz/oeuvres/actions.ts', fn: 'hideWorkAction', action: 'quiz.oeuvre_masquee' },
  { file: 'quiz/oeuvres/actions.ts', fn: 'hideWorkAction', action: 'quiz.oeuvre_remontree' },
  { file: 'config/mobile/actions.ts', fn: 'setQuizWorksSwitchAction', action: 'reglages.app' },
  // Chantier 59 : les journées protégées et l'interrupteur de la série
  { file: 'quiz/series/actions.ts', fn: 'protectDayAction', action: 'quiz.journee_protegee' },
  { file: 'config/mobile/actions.ts', fn: 'setStreakSwitchAction', action: 'reglages.app' },
  // Réglages
  { file: 'config/actions.ts', fn: 'updateSettings', action: 'reglages.site' },
  { file: 'config/mobile/actions.ts', fn: 'updateMobileConfig', action: 'reglages.app' },
  // Suppressions de contenus
  { file: 'blog/actions.ts', fn: 'deletePost', action: 'contenu.supprime', type: 'article' },
  {
    file: 'blog/categories/actions.ts',
    fn: 'deleteCategory',
    action: 'contenu.supprime',
    type: 'categorie',
  },
  {
    file: 'editions/actions.ts',
    fn: 'deleteEditionAction',
    action: 'contenu.supprime',
    type: 'edition',
  },
  {
    file: 'emissions/actions.ts',
    fn: 'deleteShowEpisode',
    action: 'contenu.supprime',
    type: 'emission',
  },
  { file: 'events/actions.ts', fn: 'deleteEvent', action: 'contenu.supprime', type: 'evenement' },
  {
    file: 'podcasts/actions.ts',
    fn: 'deletePodcastEpisode',
    action: 'contenu.supprime',
    type: 'podcast',
  },
  { file: 'polls/actions.ts', fn: 'deletePoll', action: 'contenu.supprime', type: 'sondage' },
  { file: 'team/actions.ts', fn: 'deleteMember', action: 'contenu.supprime', type: 'membre' },
  // Chantier 66 : l'accès de Claude
  { file: 'acces-claude/actions.ts', fn: 'cutConnection', action: 'claude_acces.coupe' },
  { file: 'acces-claude/actions.ts', fn: 'setClaudeAccess', action: 'claude_acces.interrupteur' },
  {
    file: '../oauth/authorize/actions.ts',
    fn: 'answerAuthorization',
    action: 'claude_acces.branche',
  },
];

const escape = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

const source = (file: string) => readFileSync(join(PROTECTED, file), 'utf8');

/**
 * Le corps d'une fonction exportée de premier niveau : de sa déclaration à la
 * première accolade fermante seule sur sa ligne, en début de ligne (fichiers
 * formatés). Celle d'un paramètre typé sur plusieurs lignes est suivie de `)`.
 */
function functionBody(file: string, fn: string): string | null {
  const text = source(file);
  const start = text.search(new RegExp(`^export async function ${escape(fn)}\\(`, 'm'));
  if (start < 0) return null;
  const rest = text.slice(start);
  const end = rest.search(/\n\}[ \t]*(\r?\n|$)/);
  return end < 0 ? rest : rest.slice(0, end);
}

/** Les appels à `logAdminAction`, arguments compris (un niveau de parenthèses imbriquées). */
function auditCalls(text: string): string[] {
  return text.match(/logAdminAction\((?:[^()]|\([^()]*\))*\)/g) ?? [];
}

test('chaque action sensible écrit au journal', () => {
  assert.equal(EXPECTED.length, 113);
  const failures = EXPECTED.flatMap(({ file, fn, action, type }) => {
    const body = functionBody(file, fn);
    if (body === null) return [`${file} : fonction ${fn} introuvable`];
    // `[^,]*` : une action peut se choisir entre deux (`membre ? 'a' : 'b'`).
    const call = auditCalls(body).find((c) =>
      new RegExp(`action:[^,]*'${escape(action)}'`).test(c),
    );
    if (!call) return [`${file} : ${fn} ne journalise pas « ${action} »`];
    if (type && !new RegExp(`type:\\s*'${escape(type)}'`).test(call)) {
      return [`${file} : ${fn} journalise « ${action} » sans le type « ${type} »`];
    }
    return [];
  });
  assert.deepEqual(failures, []);
});

test('aucune adresse mail n’entre au journal', () => {
  const files = [...new Set(EXPECTED.map((e) => e.file))];
  const leaks = files.flatMap((file) =>
    auditCalls(source(file))
      .filter((call) => /email/i.test(call))
      .map((call) => `${file} : ${call.replace(/\s+/g, ' ')}`),
  );
  assert.deepEqual(leaks, []);
});
