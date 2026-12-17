import { useEffect } from 'react';
import { useSegments } from 'expo-router';
import { requestStoreReview, useStoreReview } from '@/lib/store-review';
import { useAsk } from '@/state/ask';

/** Le temps de retrouver l'onglet avant que la fenêtre du système monte. */
const SETTLE_MS = 1_200;

/**
 * La fenêtre de note du store (chantier 64), une fois revenu sur un onglet et sans demande
 * de l'app en attente : jamais par-dessus une capsule ou une boîte qui se ferme.
 */
export function StoreReviewHost() {
  const due = useStoreReview((s) => s.due);
  const onTab = useSegments()[0] === '(tabs)';
  const asking = useAsk((s) => s.queue.length > 0);
  const calm = due && onTab && !asking;
  useEffect(() => {
    if (!calm) return;
    const timer = setTimeout(() => void requestStoreReview(), SETTLE_MS);
    return () => clearTimeout(timer);
  }, [calm]);
  return null;
}
