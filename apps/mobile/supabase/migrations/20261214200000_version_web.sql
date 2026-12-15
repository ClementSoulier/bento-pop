-- ─────────────────────────────────────────────────────────────────────────
-- La version web : sa visite, et les nombres pour un visiteur sans compte
-- ─────────────────────────────────────────────────────────────────────────
--
-- Chantier 51, M1. Cf. `docs/UX-51-VERSION-WEB.md`, §4 (D9) et §6.
-- Base visée : « My Bento Pop » (projet mobile). Rejouable.
--
-- ─── Ce que cette migration pose ─────────────────────────────────────────
--
--   1. `user_telemetry.web_seen_at`, la dernière visite d'un compte depuis un
--      navigateur, à part de la plateforme et de la version du téléphone ;
--   2. `record_web_visit()`, qui l'écrit pour le compte de la session ;
--   3. `bento_social` ouverte aux visiteurs sans compte.
--
-- ─── Pourquoi une colonne et une fonction à part ─────────────────────────
--
-- L'app écrit sa visite sur `users`, et le trigger `users_divert_telemetry`
-- la range en remplaçant date, plateforme et version ensemble. Une visite web
-- passée par là effaçait la version du téléphone, que lisent les envois de
-- notifications réservés à une version.
--
-- ─── Pourquoi ouvrir `bento_social` ──────────────────────────────────────
--
-- Sur le web, on se promène sans compte. La fonction ne rend que des nombres
-- sur des bentos déjà publiés, 100 au plus par appel, et `null` quand leur
-- auteur les refuse : sans session, `liked` est faux et personne n'est bloqué.
-- Son texte ne change pas, seul le droit de l'appeler.
--
-- ─── Compatible avec les versions publiées ───────────────────────────────
--
-- Aucune ne lit ni n'écrit la colonne, et `bento_social` répond pareil avec
-- une session. Aucune écriture de données.
--
-- ─── Appliquée par ───────────────────────────────────────────────────────
--
-- L'éditeur SQL du projet, ou le MCP sur accord de Clément. Puis, en lecture
-- seule : `apps/mobile/scripts/check-version-web.sql`.

-- ─── 1. La colonne ───────────────────────────────────────────────────────

alter table public.user_telemetry
  add column if not exists web_seen_at timestamptz;

comment on column public.user_telemetry.web_seen_at is
  'Dernière visite depuis un navigateur (chantier 51), écrite par '
  'record_web_visit(). Null : jamais venu par le web.';

-- ─── 2. La visite ────────────────────────────────────────────────────────

-- `security definer` : le membre n'a aucun droit sur `user_telemetry`. Elle
-- n'écrit que la ligne de la session, et seulement si le compte a un profil,
-- que la clé étrangère exige.
create or replace function public.record_web_visit()
returns void
language sql
volatile
security definer
set search_path = ''
as $$
  insert into public.user_telemetry (user_id, web_seen_at, updated_at)
  select u.id, now(), now()
  from public.users u
  where u.id = (select auth.uid())
  on conflict (user_id) do update
    set web_seen_at = excluded.web_seen_at,
        updated_at = excluded.updated_at;
$$;

revoke all on function public.record_web_visit() from public, anon, authenticated;
grant execute on function public.record_web_visit() to authenticated;

comment on function public.record_web_visit() is
  'Date la visite web du compte de la session, sans toucher à la plateforme ni '
  'à la version de son téléphone. Cf. 20261214200000_version_web.sql.';

-- ─── 3. Les nombres sans compte ──────────────────────────────────────────

grant execute on function public.bento_social(uuid[]) to anon;
