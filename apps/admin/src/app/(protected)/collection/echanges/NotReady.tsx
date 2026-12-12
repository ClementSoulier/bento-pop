import { TRADES_NOT_MIGRATED } from '@/lib/trades';

/** Le back-office est passé avant la migration du 47 : le reste n'en dépend pas. */
export function TradesNotReady() {
  return (
    <div className="admin-card p-6 text-[14px] text-admin-muted">
      {TRADES_NOT_MIGRATED} Le reste du back-office n’en dépend pas.
    </div>
  );
}
