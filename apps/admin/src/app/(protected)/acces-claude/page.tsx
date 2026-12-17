import type { Metadata } from 'next';
import Link from 'next/link';
import { PageShell } from '@/components/AppShell/PageShell';
import { requireAdmin } from '@/lib/auth';
import { mcpResource } from '@/lib/mcp/config';
import { when } from '@/lib/mcp/format';
import { loadRequests, requestState, type ClaudeRequest } from '@/lib/mcp/requests';
import { createAdminClient } from '@/lib/supabase/admin';
import { AccessSwitch, CopyAddress, CutButton } from './AccessClient';

export const metadata: Metadata = { title: 'Accès Claude' };

export const dynamic = 'force-dynamic';

type Connection = {
  id: string;
  client_name: string;
  can_write: boolean;
  created_at: string;
  last_used_at: string | null;
};

async function load(userId: string) {
  const client = createAdminClient();
  if (!client) throw new Error('SUPABASE_SERVICE_ROLE_KEY manquante sur le serveur.');
  const [settings, connections, requests] = await Promise.all([
    client.from('mcp_settings').select('enabled').eq('id', 1).maybeSingle(),
    client
      .from('mcp_connections')
      .select('id, client_name, can_write, created_at, last_used_at')
      .eq('user_id', userId)
      .not('activated_at', 'is', null)
      .is('revoked_at', null)
      .order('last_used_at', { ascending: false }),
    loadRequests(userId),
  ]);
  const failure = settings.error ?? connections.error;
  if (failure) throw new Error(failure.message);
  return {
    enabled: settings.data?.enabled === true,
    connections: (connections.data ?? []) as Connection[],
    requests,
  };
}

const OUTCOME: Partial<Record<ReturnType<typeof requestState>, string>> = {
  running: 'commencé, à vérifier',
  done: 'fait',
  refused: 'refusé',
  failed: 'échec',
  expired: 'expiré',
};

/** Brancher son Claude au back-office, voir ce qu'il attend, le couper (chantier 66). */
export default async function ClaudeAccessPage() {
  const session = await requireAdmin();
  const loaded = await load(session.userId).catch((e: unknown) => ({
    error: e instanceof Error ? e.message : 'erreur inconnue',
  }));

  if ('error' in loaded) {
    return (
      <PageShell crumbs="Système" title="Accès Claude">
        <div role="alert" className="admin-card border-l-4 border-l-bento-red p-4 text-[13px]">
          L’accès de Claude est indisponible : {loaded.error}
        </div>
      </PageShell>
    );
  }

  const { enabled, connections, requests } = loaded;
  const { pending } = requests;
  const settled = requests.settled.slice(0, 6);

  return (
    <PageShell crumbs={`Système · ${enabled ? 'allumé' : 'éteint'}`} title="Accès Claude">
      <div className="max-w-[720px] space-y-4">
        {pending.length > 0 ? (
          <section className="admin-card p-5">
            <h2 className="mb-1 text-[16px] font-semibold">
              À valider <span className="admin-badge admin-badge-warn ml-1">{pending.length}</span>
            </h2>
            <ul className="divide-y divide-admin-border">
              {pending.map((r) => (
                <li key={r.id} className="flex items-center gap-4 py-3">
                  <div className="min-w-0 flex-1">
                    <p className="font-semibold">{r.title}</p>
                    <p className="text-[13px] text-admin-muted">demandé {when(r.created_at)}</p>
                  </div>
                  <Link
                    href={`/acces-claude/demandes/${r.id}`}
                    className="admin-btn admin-btn-accent admin-btn-sm"
                  >
                    Voir
                  </Link>
                </li>
              ))}
            </ul>
          </section>
        ) : null}

        <section className="admin-card p-5">
          <h2 className="mb-2 text-[16px] font-semibold">Brancher ton Claude</h2>
          <ol className="mb-4 list-decimal space-y-1 pl-5 text-[13px]">
            <li>Dans Claude : Paramètres, Connecteurs, Ajouter un connecteur personnalisé.</li>
            <li>Nomme-le « Bento Pop », colle l’adresse ci-dessous, puis Connecter.</li>
            <li>Connecte-toi ici, choisis « Lire et modifier », puis Autoriser.</li>
          </ol>
          <CopyAddress address={mcpResource()} />
          <p className="mt-3 text-[13px] text-admin-muted">
            Claude garde la liste d’outils reçue ce jour-là. Quand le back-office en gagne, coupe
            puis reconnecte le connecteur dans Claude.
          </p>
        </section>

        <section className="admin-card p-5">
          <h2 className="mb-1 text-[16px] font-semibold">Tes connexions</h2>
          {connections.length === 0 ? (
            <p className="text-[13px] text-admin-muted">Aucun Claude branché à ton compte.</p>
          ) : (
            <ul className="divide-y divide-admin-border">
              {connections.map((c) => (
                <li key={c.id} className="flex items-center gap-4 py-3">
                  <div className="min-w-0 flex-1">
                    <p className="font-semibold">
                      {c.client_name}{' '}
                      <span
                        className={`admin-badge ml-1 ${c.can_write ? 'admin-badge-success' : 'admin-badge-muted'}`}
                      >
                        {c.can_write ? 'Lire et modifier' : 'Lire seulement'}
                      </span>
                    </p>
                    <p className="text-[13px] text-admin-muted">
                      branché {when(c.created_at)}, utilisé {when(c.last_used_at)}
                    </p>
                  </div>
                  <CutButton id={c.id} name={c.client_name} />
                </li>
              ))}
            </ul>
          )}
        </section>

        <AccessSwitch enabled={enabled} canChange={session.role === 'admin'} />

        {settled.length > 0 ? (
          <section className="admin-card p-5">
            <h2 className="mb-1 text-[16px] font-semibold">Dernières demandes</h2>
            <ul className="divide-y divide-admin-border text-[13px]">
              {settled.map((r: ClaudeRequest) => (
                <li key={r.id} className="flex items-baseline gap-4 py-2.5">
                  <span className="min-w-0 flex-1">{r.title}</span>
                  <span className="text-admin-muted">
                    {OUTCOME[requestState(r)]}, {when(r.settled_at ?? r.expires_at)}
                  </span>
                </li>
              ))}
            </ul>
          </section>
        ) : null}
      </div>
    </PageShell>
  );
}
