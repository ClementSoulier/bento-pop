import 'server-only';
import { CARD_BUCKET, storageVault, type CardVault } from '@/lib/fair-cards';
import { createAdminClient } from '@/lib/supabase/admin';

/**
 * Le coffre des cartes à code, ouvert avec la clé de service du site
 * (chantier 46, E2) : le bucket n'a aucune règle, la session d'un admin n'y
 * lit rien. `null` sans cette clé. À n'appeler qu'après `requireAdmin()`.
 */
export function openCardVault(): CardVault | null {
  const site = createAdminClient();
  return site ? storageVault(site.storage.from(CARD_BUCKET)) : null;
}
