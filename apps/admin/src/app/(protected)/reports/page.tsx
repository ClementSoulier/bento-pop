import { redirect } from 'next/navigation';
import { PageShell } from '@/components/AppShell/PageShell';
import { createMobileClient } from '@/lib/supabase/mobile';
import { parseRecipients } from '@/lib/moderation/digest';
import { createMailer } from '@/lib/moderation/mailer';
import { purgeModeration } from '@/lib/moderation/store';
import { ModerationClient } from './ReportsClient';
import { loadReports, loadWhys } from './load';
import { requireAdmin } from '@/lib/auth';

export const dynamic = 'force-dynamic';

/**
 * La modération, chantier 22 (§5.7) : deux onglets, les commentaires ayant
 * leur propre page, `/commentaires`.
 *
 * - **Signalements**, en attente d'abord : la cible, son texte tel qu'il était
 *   au signalement, le motif et le détail, le signaleur. Masquer un
 *   commentaire ou un pourquoi, classer, bannir.
 * - **Pourquoi** : les 100 derniers écrits, chantier 12 (D9), à masquer ou
 *   rétablir ; c'est aussi là que l'équipe puise sa rubrique.
 *
 * Le mail à l'équipe mène ici (D11). Ce qui a plus d'un an, signalements
 * traités, commentaires et pourquoi masqués, s'efface à l'ouverture (D20).
 */
export default async function ReportsPage({
  searchParams,
}: {
  searchParams: Promise<{ onglet?: string }>;
}) {
  // Chaque page vérifie l'accès elle-même, sans compter sur le layout.
  await requireAdmin();
  const { onglet } = await searchParams;
  // L'ancien onglet, pour les favoris de l'équipe.
  if (onglet === 'commentaires') redirect('/commentaires');
  const tab = onglet === 'pourquoi' ? 'whys' : 'reports';

  const mobile = createMobileClient();
  if (!mobile) {
    return (
      <PageShell crumbs="Modération" title="Signalements">
        <div className="admin-card p-6 text-[14px] text-admin-muted">
          Supabase mobile non configuré (cf. <code>MOBILE_SUPABASE_URL</code> /
          <code>MOBILE_SUPABASE_SERVICE_ROLE_KEY</code>).
        </div>
      </PageShell>
    );
  }

  await purgeModeration(mobile).catch((e) => console.error('[modération] purge', e));

  const rows = await loadReports(mobile);
  const pending = rows.filter((r) => r.status === 'pending');
  const handled = rows.filter((r) => r.status !== 'pending');

  const whys = tab === 'whys' ? await loadWhys(mobile) : [];

  // 6. Le mail à l'équipe est-il en service ? L'écran le dit quand il ne l'est pas.
  const mailReady =
    Boolean(createMailer()) &&
    parseRecipients(process.env.MODERATION_ALERT_TO).length > 0 &&
    Boolean(process.env.ADMIN_PUBLIC_URL);

  return (
    <PageShell
      crumbs={`Modération · ${pending.length} en attente · ${handled.length} traités`}
      title="Modération"
    >
      <ModerationClient
        tab={tab}
        pending={pending}
        handled={handled}
        whys={whys}
        mailReady={mailReady}
      />
    </PageShell>
  );
}
