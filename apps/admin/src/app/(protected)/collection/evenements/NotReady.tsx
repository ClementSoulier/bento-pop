import { FAIRS_NOT_MIGRATED } from '@/lib/fairs';

/** Le back-office est passé avant la migration du 46 : le reste n'en dépend pas. */
export function FairsNotReady() {
  return (
    <div className="admin-card p-6 text-[14px] text-admin-muted">
      {FAIRS_NOT_MIGRATED} Le reste du back-office n’en dépend pas.
    </div>
  );
}
