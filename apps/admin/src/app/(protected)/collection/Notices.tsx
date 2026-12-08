/** Le projet mobile n'est pas branché sur ce back-office. */
export function NotConfigured() {
  return (
    <div className="admin-card p-6 text-[14px] text-admin-muted">
      Supabase mobile non configuré (cf. <code>MOBILE_SUPABASE_URL</code> /
      <code>MOBILE_SUPABASE_SERVICE_ROLE_KEY</code>).
    </div>
  );
}

/**
 * La base ne connaît pas encore la collection : le back-office est déployé
 * avant la migration `20261208200000_collection_socle.sql`.
 */
export function NotMigrated() {
  return (
    <div className="admin-card p-6 text-[14px] text-admin-muted">
      La base de l’app ne connaît pas encore la collection : la migration{' '}
      <code className="font-mono">20261208200000_collection_socle.sql</code> n’est pas jouée. Le
      reste du back-office n’en dépend pas.
    </div>
  );
}
