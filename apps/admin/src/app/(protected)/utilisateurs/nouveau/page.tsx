import Link from 'next/link';
import { CATEGORY_META, CATEGORY_ORDER } from '@bento-pop/supabase-mobile/bento';
import { PageShell } from '@/components/AppShell/PageShell';
import { NewEditorialClient } from './NewEditorialClient';
import { requireAdmin } from '@/lib/auth';

export const dynamic = 'force-dynamic';

/**
 * Composition d'un bento éditorial, pour un créateur rencontré hors de l'app.
 *
 * Le profil créé ici n'a **pas de compte d'authentification** au départ, et ne
 * compte pas comme utilisateur. Cf. `docs/UX-14-BACK-OFFICE-UTILISATEURS.md`
 * §5.4. Depuis le chantier 35, l'invité peut le réclamer avec un code, et la
 * base lui pose le tampon d'invité à la création.
 * Cf. `docs/UX-35-RECLAMER-UN-PROFIL-INVITE.md`.
 */
export default async function NouveauBentoPage() {
  // Chaque page vérifie l'accès elle-même, sans compter sur le layout.
  await requireAdmin();
  const categories = CATEGORY_ORDER.map((key) => ({ key, label: CATEGORY_META[key].label }));

  return (
    <PageShell
      crumbs="Mobile · Utilisateurs"
      title="Nouveau bento invité"
      actions={
        <Link href="/utilisateurs" className="admin-btn admin-btn-ghost admin-btn-sm">
          Retour
        </Link>
      }
    >
      <NewEditorialClient categories={categories} />
    </PageShell>
  );
}
