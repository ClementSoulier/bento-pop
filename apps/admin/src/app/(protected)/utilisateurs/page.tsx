import Link from 'next/link';
import { PageShell } from '@/components/AppShell/PageShell';
import { createMobileClient } from '@/lib/supabase/mobile';
import { purgeDeletionRegistry } from './actions';
import { loadUsers } from './load';
import { UsersClient } from './UsersClient';
import { requireAdmin } from '@/lib/auth';

export const dynamic = 'force-dynamic';

/**
 * Liste des comptes de l'app mobile, et l'entonnoir d'usage.
 *
 * Trois sources, assemblées côté serveur :
 *
 *   - `auth.users`, par l'API d'administration. Ce n'est pas une table
 *     exposée par PostgREST, il n'y a donc pas de jointure possible : c'est
 *     la seule façon de connaître le nombre d'installations, et les comptes
 *     qui n'ont jamais choisi de pseudo ;
 *   - `public.users`, les profils, et `user_telemetry`, leur dernière visite,
 *     rangée à part pour que les clients ne la lisent pas ;
 *   - `bentos` et le compte de leurs cases.
 *
 * Cf. `docs/UX-14-BACK-OFFICE-UTILISATEURS.md`.
 */
export default async function UtilisateursPage() {
  // Chaque page vérifie l'accès elle-même, sans compter sur le layout.
  await requireAdmin();
  const mobile = createMobileClient();
  if (!mobile) {
    return (
      <PageShell crumbs="Mobile" title="Utilisateurs">
        <div className="admin-card p-6 text-[14px] text-admin-muted">
          Le projet Supabase <strong>mobile</strong> n&apos;est pas configuré. Renseigne{' '}
          <code className="font-mono">MOBILE_SUPABASE_URL</code> et{' '}
          <code className="font-mono">MOBILE_SUPABASE_SERVICE_ROLE_KEY</code> dans{' '}
          <code className="font-mono">apps/admin/.env</code>.
        </div>
      </PageShell>
    );
  }

  // La purge du registre à 12 mois se fait ici, faute d'ordonnanceur dans le
  // projet. Elle est lancée sans être attendue et n'est jamais remontée : une
  // purge ratée n'empêche personne de travailler et repassera au chargement
  // suivant. Cf. la décision D8 de la spec.
  void purgeDeletionRegistry();

  const { funnel, rows, orphans } = await loadUsers(mobile);

  return (
    <PageShell
      crumbs={`Mobile · ${funnel.installs} installations · ${funnel.members} inscrits`}
      title="Utilisateurs"
      actions={
        <Link href="/utilisateurs/nouveau" className="admin-btn admin-btn-primary admin-btn-sm">
          Nouveau bento invité
        </Link>
      }
    >
      <UsersClient funnel={funnel} rows={rows} orphans={orphans} />
    </PageShell>
  );
}
