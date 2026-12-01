import { useCallback, useEffect } from 'react';
import { AppState } from 'react-native';
import { useQuery, useQueryClient, type QueryClient } from '@tanstack/react-query';
import type { GuestMark } from '@/design';
import {
  NO_GUEST_BADGES,
  fetchGuestBadges,
  hasGuestBadge,
  isComposedByTeam,
  type GuestBadges,
} from '@/lib/guest-claim';
import { useGuestSheet } from './guest-sheet';
import { publicSupabase } from '@/supabase/client';

/**
 * La liste des comptes à tampon, chantier 35 (D17, révisée au lot 1) : une
 * seule requête pour toute l'app, gardée dix minutes et relue au retour au
 * premier plan. Chaque surface qui affiche un pseudo y regarde.
 *
 * Lue à la clé anonyme, comme le web : le tampon est public.
 */
export const GUEST_BADGES_KEY = ['guest-badges'] as const;

const STALE_MS = 10 * 60_000;

/**
 * Un seul écouteur du premier plan pour toute l'app, et non un par ligne de
 * liste : chaque pseudo affiché appelle le crochet.
 */
let listening: QueryClient | null = null;

function refreshOnForeground(client: QueryClient): void {
  if (listening === client) return;
  listening = client;
  AppState.addEventListener('change', (next) => {
    if (next === 'active') void client.invalidateQueries({ queryKey: GUEST_BADGES_KEY });
  });
}

export function useGuestBadges(): GuestBadges {
  const client = useQueryClient();
  useEffect(() => refreshOnForeground(client), [client]);
  const query = useQuery({
    queryKey: GUEST_BADGES_KEY,
    queryFn: () => fetchGuestBadges(publicSupabase),
    staleTime: STALE_MS,
  });
  return query.data ?? NO_GUEST_BADGES;
}

/** Ce compte porte-t-il le tampon ? Par son identifiant, à défaut son pseudo. */
export function useHasGuestBadge(account: { id?: string | null; pseudo?: string | null }): boolean {
  return hasGuestBadge(useGuestBadges(), account);
}

/**
 * De quoi poser le tampon d'un compte, ou `null` s'il n'en porte pas : à
 * donner tel quel à la prop `guest` d'un composant du design, qui le pose et
 * ouvre sa feuille au toucher. Une fonction, pour les listes : un seul
 * crochet par écran, appelé pour chaque ligne.
 */
export function useGuestMarks(): (account: { id?: string | null; pseudo?: string | null }) => GuestMark | null {
  const badges = useGuestBadges();
  const open = useGuestSheet((s) => s.open);
  return useCallback(
    (account) => {
      if (!hasGuestBadge(badges, account)) return null;
      const pseudo = (account.pseudo ?? '').replace(/^@/, '');
      return { onPress: () => open(pseudo, isComposedByTeam(badges, account)) };
    },
    [badges, open],
  );
}
