import Link from 'next/link';
import { PageShell } from '@/components/AppShell/PageShell';
import { createMobileClient } from '@/lib/supabase/mobile';
import { loadStreaks } from '@/lib/frequentation';
import { latestCodeStates, type GuestCodeRow } from '@/lib/guest-claim';
import {
  attachTelemetry,
  buildOrphanRows,
  buildUserRows,
  computeFunnel,
  type AuthAccount,
  type BentoRow,
  type ProfileRow,
  type TelemetryRow,
} from '@/lib/user-funnel';
import { purgeDeletionRegistry } from './actions';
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

  const [accounts, profiles, bentos, codes] = await Promise.all([
    listAuthAccounts(mobile),
    loadProfiles(mobile),
    loadBentos(mobile),
    loadGuestCodes(mobile),
  ]);

  // Chantier 56 : les jours d'affilée, vides tant que sa migration n'est pas jouée.
  const streaks = await loadStreaks(
    mobile,
    profiles.filter((p) => p.kind === 'member').map((p) => p.id),
  );

  const funnel = computeFunnel(accounts, profiles, bentos);
  // Chantier 28 : l'adresse des comptes gardés, pour la ligne de chacun.
  const keptEmails = new Map(
    accounts.flatMap((a) => (a.email ? [[a.id, a.email] as const] : [])),
  );
  const rows = buildUserRows(
    profiles,
    bentos,
    new Set(accounts.map((a) => a.id)),
    keptEmails,
    latestCodeStates(codes),
    streaks ?? undefined,
  );
  const orphans = buildOrphanRows(accounts, profiles);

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

type Mobile = NonNullable<ReturnType<typeof createMobileClient>>;

/**
 * Parcourt `auth.users` par pages de 200.
 *
 * La pagination n'est pas du zèle : à 106 comptes un seul appel suffirait,
 * mais le compteur se figerait silencieusement à 200 le jour où la base
 * grossira, et un entonnoir faux est pire qu'un entonnoir absent.
 */
async function listAuthAccounts(mobile: Mobile): Promise<AuthAccount[]> {
  const all: AuthAccount[] = [];
  for (let page = 1; ; page += 1) {
    const { data, error } = await mobile.auth.admin.listUsers({ page, perPage: 200 });
    if (error) throw new Error(`Lecture des comptes échouée : ${error.message}`);
    const users = data?.users ?? [];
    all.push(
      ...users.map((u) => ({
        id: u.id,
        createdAt: u.created_at,
        // Une adresse en attente de son code vit dans `new_email`, et un
        // compte anonyme n'en a pas : seule celle d'un compte gardé compte.
        email: !u.is_anonymous && u.email ? u.email : null,
      })),
    );
    if (users.length < 200) return all;
  }
}

const PROFILE_COLUMNS = 'id, pseudo, display_name, kind, created_at, last_seen_at, platform, app_version';

async function loadProfiles(mobile: Mobile): Promise<ProfileRow[]> {
  const [profiles, telemetry] = await Promise.all([readProfiles(mobile), loadTelemetry(mobile)]);
  return attachTelemetry(profiles, telemetry);
}

/**
 * Les profils, avec le tampon et la date de réclamation du chantier 35.
 *
 * Une colonne encore absente fait échouer toute la lecture (`42703`) : on
 * relit alors sans elles. Le back-office peut ainsi partir avant la
 * migration `20261202100000_guest_claims.sql`, sans casser la liste.
 */
async function readProfiles(mobile: Mobile): Promise<ProfileRow[]> {
  const withGuest = await mobile
    .from('users')
    .select(`${PROFILE_COLUMNS}, guest_badge_at, claimed_at`);
  if (!withGuest.error) return withGuest.data ?? [];
  if (withGuest.error.code !== '42703') {
    throw new Error(`Lecture des profils échouée : ${withGuest.error.message}`);
  }
  const { data, error } = await mobile.from('users').select(PROFILE_COLUMNS);
  if (error) throw new Error(`Lecture des profils échouée : ${error.message}`);
  return data ?? [];
}

/**
 * Les codes de récupération des profils invités, sans leur empreinte : le
 * back-office n'en a pas l'usage. Une table encore absente (`PGRST205`) rend
 * une liste vide, comme la télémétrie plus bas.
 */
async function loadGuestCodes(mobile: Mobile): Promise<GuestCodeRow[]> {
  const { data, error } = await mobile
    .from('guest_claim_codes')
    .select('id, user_id, created_at, created_by, expires_at, revoked_at, used_at');
  if (error?.code === 'PGRST205') return [];
  if (error) throw new Error(`Lecture des codes d'invité échouée : ${error.message}`);
  return data ?? [];
}

/**
 * La télémétrie, rangée dans `user_telemetry` depuis la migration
 * `20260915000000_close_privilege_gaps.sql`.
 *
 * Une table encore absente rend une liste vide plutôt qu'une erreur : le
 * back-office peut ainsi être déployé avant la migration, et continue
 * d'afficher les colonnes de `users` en attendant. PostgREST signale une table
 * inconnue par `PGRST205`. Même règle pour la visite web du chantier 51, une
 * colonne encore absente (`42703`) : on relit sans elle.
 */
async function loadTelemetry(mobile: Mobile): Promise<TelemetryRow[]> {
  const withWeb = await mobile
    .from('user_telemetry')
    .select('user_id, last_seen_at, platform, app_version, web_seen_at');
  if (!withWeb.error) return withWeb.data ?? [];
  const { data, error } = await mobile
    .from('user_telemetry')
    .select('user_id, last_seen_at, platform, app_version');
  if (error?.code === 'PGRST205') return [];
  if (error) throw new Error(`Lecture de la télémétrie échouée : ${error.message}`);
  return data ?? [];
}

/**
 * Les bentos, avec le nombre de cases remplies.
 *
 * `bento_items(count)` fait compter par PostgREST plutôt que de ramener les
 * lignes : à 282 cases la différence est modeste, elle ne le restera pas.
 */
async function loadBentos(mobile: Mobile): Promise<BentoRow[]> {
  const { data, error } = await mobile
    .from('bentos')
    // `id`, `slug` et `is_primary` depuis le chantier 16 : sans eux, deux
    // bentos d'un même compte sont indiscernables une fois chargés.
    .select('id, user_id, slug, is_primary, published_at, is_featured, bento_items(count)')
    .order('is_primary', { ascending: false })
    .order('created_at', { ascending: true });
  if (error) throw new Error(`Lecture des bentos échouée : ${error.message}`);

  return (data ?? []).map((b) => {
    // PostgREST rend l'agrégat sous la forme `[{ count: n }]`.
    const items = b.bento_items as unknown as { count: number }[] | null;
    return {
      id: b.id,
      user_id: b.user_id,
      slug: b.slug,
      is_primary: b.is_primary,
      published_at: b.published_at,
      is_featured: b.is_featured,
      slots: items?.[0]?.count ?? 0,
    };
  });
}
