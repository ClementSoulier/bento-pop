import { router } from 'expo-router';
import { celebrateNewAchievements } from '@/components/achievements/celebrate';
import { announceNewCapsules } from '@/components/collection/use-capsules';
import { announceStreak } from '@/components/streak/streak-moments';
import { keptEmail } from '@/lib/account';
import { publishFirstBento } from '@/lib/bento-actions';
import { offerKeepAccount, postponeKeepOffer } from '@/lib/keep-offer';
import { ON_WEB } from '@/lib/on-web';
import { recordWebVisit } from '@/lib/telemetry';
import { useDraft } from '@/state/draft';
import { useSession } from '@/state/session';
import { useToast } from '@/state/toast';
import { supabase } from '@/supabase/client';

/**
 * Le premier bento d'un compte, du brouillon à sa page, chantier 9. Sorti de
 * l'écran du pseudo au chantier 51 : l'app et le web ont chacun le leur, et
 * publient pareil.
 *
 * `addressPending`, sur le web (D3) : l'adresse a été demandée, mais le mail
 * n'a pas pu partir. Le bento sort quand même, on le dit, et l'adresse sera
 * redemandée à la visite suivante plutôt que tout de suite, par la même panne.
 *
 * Lève l'échec de la publication ; le brouillon est alors intact.
 */
export async function publishFirst(
  pseudo: string,
  accountId: string,
  { addressPending = false }: { addressPending?: boolean } = {},
): Promise<void> {
  const { slots, termsAcceptedAt, clear } = useDraft.getState();
  const showToast = useToast.getState().show;
  const kept = keptEmail(useSession.getState().user) !== null;
  // Chantier 18, D3 : un item attend encore, la base crée le bento marqué et
  // le publiera à la validation. Il n'est pas en ligne : pas de page
  // publique à ouvrir, on revient au composer, qui dit « Bientôt en ligne ».
  const aLaValidation = Object.values(slots).some((slot) => slot?.pending);

  await publishFirstBento(pseudo, termsAcceptedAt, slots);
  // Le brouillon a trouvé sa place en base : le garder ferait ressurgir
  // d'anciennes cases au prochain démarrage.
  clear();
  if (addressPending) postponeKeepOffer();
  // Qui publie sur le web et n'y revient pas est quand même venu par le web (D9).
  if (ON_WEB) void recordWebVisit(supabase);
  await useSession.getState().refreshProfile();
  if (aLaValidation) {
    if (router.canGoBack()) router.back();
    else router.replace('/(tabs)/compose');
    showToast(
      addressPending
        ? 'Ton bento sortira dès la validation. Le mail n’est pas parti, on te redemandera ton adresse.'
        : 'Ton bento sortira dès la validation',
      { variant: 'success', durationMs: addressPending ? 6000 : 3500 },
    );
    // Chantier 28, D4 : un bento qui attend sa validation, c'est déjà
    // quelque chose à perdre. La feuille « Garde ton bento », une fois.
    void offerKeepAccount({ userId: accountId, kept, thenEditorial: false });
    return;
  }
  router.replace(`/u/${pseudo}` as const);
  if (addressPending) {
    showToast('Ton bento est en ligne ! Le mail n’est pas parti, on te redemandera ton adresse.', {
      variant: 'success',
      durationMs: 6000,
    });
  }
  // Chantier 17, D20 : juste après la première publication, l'accord pour
  // les éditions. Une seule fois par téléphone, et jamais bloquant.
  // Chantier 28, D11 : derrière la feuille « Garde ton bento », qui passe
  // d'abord ; l'accord suit sa fermeture. Chantier 32, D13 : la publication
  // célèbre, sur la feuille (`u02`), ou sur la page quand elle ne se propose pas.
  void offerKeepAccount({ userId: accountId, kept, thenEditorial: true, celebration: true });
  // Chantier 42 (D13) : Premier bento, fêté une fois les feuilles parties ;
  // puis sa capsule, pour un compte gardé (chantier 44).
  // Chantier 59 (D6) : le quiz fini avant le pseudo devient le premier jour de la série.
  void announceStreak(null).then(celebrateNewAchievements).then(announceNewCapsules);
}
