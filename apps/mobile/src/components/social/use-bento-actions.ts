import { useEffect } from 'react';
import { router } from 'expo-router';
import { useToast } from '@/components/primitives';
import { accountErrorMessage } from '@/lib/account';
import { errorFeedback, likeFeedback } from '@/lib/haptics';
import { ownHeart } from '@/lib/likers';
import { actionBarModel, socialErrorMessage } from '@/lib/social';
import { useAppStatus } from '@/state/app-status';
import { NoAccountError, needAccount } from '@/state/need-account';
import { useSession } from '@/state/session';
import { requestSocial, useSocial } from '@/state/social';

/** L'interrupteur de la liste des j'aime (D13 du 54), éteint tant que la configuration n'a pas répondu. */
export function useLikersEnabled(): boolean {
  return useAppStatus((s) => s.config?.likersEnabled ?? false);
}

/**
 * Le cœur et la bulle d'un bento, chantier 22 (§5.1), et ce qu'ils font : sorti
 * de l'ancienne barre au chantier 33, pour que l'`ActionBar` du design et
 * l'ancienne, gardée par la page d'un compte jusqu'au lot 4, le partagent.
 *
 * Les nombres se demandent en groupe, à la montée (`requestSocial`), après le
 * fil ou la page : le premier écran ne les attend pas (D16 du 22).
 */
export function useBentoActions(bentoId: string, ownerId: string | null, compact = false) {
  const userId = useSession((s) => s.user?.id ?? null);
  const social = useSocial((s) => s.byId[bentoId]);
  const toggleLike = useSocial((s) => s.toggleLike);
  // Fermé sans nouvelle version (D15 du 22). Sans configuration lue, ouvert : la
  // base refuse de toute façon ce qu'elle refuse.
  const commentsEnabled = useAppStatus((s) => s.config?.commentsEnabled ?? true);
  const likersEnabled = useLikersEnabled();
  const showToast = useToast((s) => s.show);

  useEffect(() => {
    requestSocial(bentoId);
  }, [bentoId]);

  const isOwn = ownerId !== null && ownerId === userId;
  const model = actionBarModel(social, { isOwn, compact });

  const onLike = async () => {
    // Le cœur de son bento ouvre la liste de ceux qui l'ont aimé (chantier 54).
    if (isOwn) {
      router.push({ pathname: '/likes/[bentoId]', params: { bentoId } });
      return;
    }
    likeFeedback();
    if (userId === null) {
      try {
        await needAccount();
        // Les nombres d'un visiteur sont relus avec son compte, avant d'y toucher.
        await useSocial.getState().load([bentoId], { force: true });
      } catch (e) {
        const reason = e instanceof NoAccountError ? e.reason : e;
        if (reason) showToast(accountErrorMessage(reason), { variant: 'danger' });
        return;
      }
    }
    const { error } = await toggleLike(bentoId);
    if (error) {
      errorFeedback();
      showToast(socialErrorMessage(error), { variant: 'danger' });
    }
  };
  const onComment = () => router.push({ pathname: '/comments/[bentoId]', params: { bentoId } });

  return {
    heart: isOwn ? ownHeart(model.heart, likersEnabled) : model.heart,
    bubble: commentsEnabled ? model.bubble : null,
    onLike,
    onComment,
  };
}
