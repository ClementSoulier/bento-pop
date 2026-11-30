import type { ShopOrderStatus } from '@bento-pop/supabase/types';
import type { StatusKind } from '@/components/StatusBadge';

/** La pastille d'un statut de commande : « À préparer » ressort, le reste s'efface. */
export const ORDER_BADGE: Record<ShopOrderStatus, StatusKind> = {
  pending: 'archived',
  expired: 'archived',
  paid: 'draft',
  shipped: 'done',
  ready: 'soon',
  handed: 'done',
  refunded: 'archived',
};
