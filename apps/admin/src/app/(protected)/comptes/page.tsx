import type { Metadata } from 'next';
import { PageShell } from '@/components/AppShell/PageShell';
import { requireAdmin } from '@/lib/auth';
import { createAdminClient } from '@/lib/supabase/admin';
import { canManageAccounts } from '@/lib/team-accounts';
import { loadTeamAccounts, type TeamAccounts } from '@/lib/team-accounts-data';
import { AccountsClient } from './AccountsClient';

export const metadata: Metadata = { title: 'Comptes admin' };

export const dynamic = 'force-dynamic';

/**
 * Qui peut entrer dans le back-office. À ne pas confondre avec /utilisateurs
 * (les comptes de l'app) ni /team (l'équipe présentée sur le site).
 */
export default async function AccountsPage() {
  const session = await requireAdmin();

  let accounts: TeamAccounts = { open: [], closed: [] };
  let error: string | null = null;
  const client = createAdminClient();
  if (!client) {
    error = 'SUPABASE_SERVICE_ROLE_KEY manquante sur le serveur.';
  } else {
    try {
      accounts = await loadTeamAccounts(client);
    } catch (e) {
      error = e instanceof Error ? e.message : 'erreur inconnue';
    }
  }
  const count = accounts.open.length;

  return (
    <PageShell
      crumbs={error ? 'Système' : `Système · ${count} compte${count > 1 ? 's' : ''} avec accès`}
      title="Comptes admin"
    >
      {error ? (
        <div role="alert" className="admin-card border-l-4 border-l-bento-red p-4 text-[13px]">
          Les comptes n’ont pas pu être lus : {error}
        </div>
      ) : (
        <AccountsClient
          accounts={accounts}
          selfId={session.userId}
          canManage={canManageAccounts(session)}
          now={new Date().toISOString()}
        />
      )}
    </PageShell>
  );
}
