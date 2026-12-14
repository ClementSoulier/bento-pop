import { useEffect, useState } from 'react';
import { useSession } from './session';

/**
 * Relit ses bentos à l'ouverture d'un écran, quand l'app croit que rien n'est en
 * ligne. Un bento peut sortir de lui-même à la validation de son dernier item
 * (chantier 18), et seul le composer relisait la base : les commentaires
 * demandaient encore de publier un bento déjà en ligne (recette du 14 décembre
 * 2026). Vrai le temps de la réponse.
 */
export function usePublicationRecheck(published: boolean): boolean {
  const refreshProfile = useSession((s) => s.refreshProfile);
  const hasProfile = useSession((s) => s.profile !== null);
  const [checking, setChecking] = useState(!published && hasProfile);
  useEffect(() => {
    if (!checking) return;
    let alive = true;
    void refreshProfile().finally(() => {
      if (alive) setChecking(false);
    });
    return () => {
      alive = false;
    };
  }, [checking, refreshProfile]);
  return checking;
}
