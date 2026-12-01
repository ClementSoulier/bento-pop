-- Garde-fous des écritures directes des clients (01/12/2026).
--
-- Base : projet mobile « My Bento Pop » (ggjgktbcqumfxrixcdyx), pas la base
-- de la landing. Rejouable.
--
-- Compatible avec la 1.1 et la 0.1.0 : aucune colonne ni aucun droit ne
-- change pour elles. Les déclencheurs bornent seulement ce qu'un client écrit
-- lui-même par PostgREST ; le back-office (clé de service) et les fonctions
-- `security definer` gardent la main.
--
--   1. Une proposition d'item : 30 par compte et par jour, titre et sous-titre
--      de 200 caractères, et rien d'autre que le titre et la case (l'app
--      n'envoie que cela depuis le 28/05/2026).
--   2. Un signalement direct : rattaché à son auteur, textes bornés, 20 par
--      compte et par jour, comme `submit_report`.
--   3. Une date de publication posée par un client devient l'heure du serveur.
--   4. `users.updated_at` n'avance plus pour la seule télémétrie de lancement.
--   5. Le bucket `item-images` n'est plus listable (ses fichiers restent
--      servis par leur adresse publique).
--   6. Aucun client ne peut vider une table (`truncate`).
--   7. La fonction du hook « Before User Created » : seuls les comptes
--      anonymes se créent. Elle n'agit qu'une fois branchée dans le tableau de
--      bord (Authentication > Hooks), réglage à poser à part.

-- ============================================================
-- 1. Items proposés par un client
-- ============================================================
create or replace function public.items_set_status_on_insert()
returns trigger
language plpgsql
as $$
begin
  if current_user in ('anon', 'authenticated') then
    -- 30 propositions par compte et par jour. La RLS laisse l'auteur lire
    -- ses propres items en attente : le décompte les voit tous.
    if (
      select count(*)
      from public.items i
      where i.submitted_by = (select auth.uid())
        and i.submitted_at > now() - interval '1 day'
    ) >= 30 then
      raise exception 'item_too_fast'
        using errcode = '54000', hint = '30 propositions par jour au plus.';
    end if;

    new.status := 'pending';
    new.submitted_by := (select auth.uid());
    new.submitted_at := now();
    new.validated_at := null;
    new.validated_by := null;
    new.rejected_at := null;
    new.rejected_by := null;
    new.rejected_reason := null;
    new.merged_into_id := null;

    -- Le titre et la case, rien d'autre : l'illustration et les données
    -- annexes viennent du back-office, à la validation.
    new.title := left(btrim(new.title), 200);
    new.subtitle := left(new.subtitle, 200);
    new.external_source := 'user';
    new.external_id := null;
    new.image_url := null;
    new.image_credit := null;
    new.metadata := '{}'::jsonb;
  elsif new.external_source = 'user' then
    new.status := 'pending';
    new.submitted_by := coalesce(new.submitted_by, (select auth.uid()));
    new.submitted_at := coalesce(new.submitted_at, now());
  elsif new.external_source = 'admin' then
    -- Service-role depuis le back-office : on respecte le statut posé.
    null;
  else
    new.status := 'validated';
  end if;
  return new;
end;
$$;

-- ============================================================
-- 2. Signalements directs
-- ============================================================
-- `security definer` pour compter les signalements de l'auteur, que la RLS
-- cache aux clients. Le rôle de l'appelant se lit dans son jeton : il vaut
-- aussi à l'intérieur de `submit_report`, qui pose déjà les mêmes règles.
create or replace function public.reports_guard_insert()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if coalesce(auth.jwt() ->> 'role', '') in ('anon', 'authenticated') then
    new.reporter_id := auth.uid();
    if new.reporter_id is null then
      raise exception 'report_needs_session' using errcode = '42501';
    end if;
    new.reason := left(new.reason, 500);
    new.target_pseudo := left(new.target_pseudo, 40);
    if (
      select count(*)
      from public.reports r
      where r.reporter_id = new.reporter_id
        and r.created_at > now() - interval '1 day'
    ) >= 20 then
      raise exception 'report_too_fast'
        using errcode = '54000', hint = '20 signalements par jour au plus.';
    end if;
  end if;
  return new;
end;
$$;

revoke all on function public.reports_guard_insert() from public, anon, authenticated;

drop trigger if exists reports_guard_insert on public.reports;
create trigger reports_guard_insert
  before insert on public.reports
  for each row execute function public.reports_guard_insert();

-- Le déclencheur pose l'auteur avant ce contrôle.
alter policy "reports_insert_authenticated" on public.reports
  with check (reporter_id = (select auth.uid()));

-- ============================================================
-- 3. Date de publication d'un bento
-- ============================================================
-- Nommé pour passer avant `bentos_set_first_published_at` et
-- `bentos_unmark_on_publish` (ordre alphabétique des déclencheurs).
create or replace function public.bentos_guard_publish()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if current_user in ('anon', 'authenticated')
     and new.published_at is not null
     and (tg_op = 'INSERT' or new.published_at is distinct from old.published_at) then
    new.published_at := now();
  end if;
  return new;
end;
$$;

revoke all on function public.bentos_guard_publish() from public, anon, authenticated;

drop trigger if exists bentos_a_guard_publish on public.bentos;
create trigger bentos_a_guard_publish
  before insert or update of published_at on public.bentos
  for each row execute function public.bentos_guard_publish();

-- ============================================================
-- 4. Dernière modification d'un profil
-- ============================================================
-- La télémétrie de lancement (`last_seen_at`, `platform`, `app_version`)
-- passe par `users_divert_telemetry`, qui tourne avant ; elle ne doit plus
-- faire avancer `updated_at`, lisible par tous.
create or replace function public.users_touch_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
declare
  telemetry constant text[] := array['updated_at', 'last_seen_at', 'platform', 'app_version'];
begin
  if (to_jsonb(new) - telemetry) is distinct from (to_jsonb(old) - telemetry) then
    new.updated_at := now();
  else
    new.updated_at := old.updated_at;
  end if;
  return new;
end;
$$;

revoke all on function public.users_touch_updated_at() from public, anon, authenticated;

drop trigger if exists users_touch_updated_at on public.users;
create trigger users_touch_updated_at
  before update on public.users
  for each row execute function public.users_touch_updated_at();

-- ============================================================
-- 5. Bucket des illustrations
-- ============================================================
drop policy if exists "item_images_public_read" on storage.objects;

-- ============================================================
-- 6. Vider une table
-- ============================================================
revoke truncate on all tables in schema public from anon, authenticated;

-- ============================================================
-- 7. Hook « Before User Created »
-- ============================================================
-- L'app ne crée que des comptes anonymes (`signInAnonymously`). Garder son
-- compte rattache une adresse à ce compte (`updateUser`), et le retrouver ne
-- crée rien (`shouldCreateUser: false`) : aucune création par adresse n'est
-- légitime. Les comptes éditoriaux du back-office ne passent pas par Auth.
create or replace function public.hook_before_user_created(event jsonb)
returns jsonb
language plpgsql
set search_path = ''
as $$
begin
  if coalesce((event -> 'user' ->> 'is_anonymous')::boolean, false) then
    return '{}'::jsonb;
  end if;
  return jsonb_build_object(
    'error',
    jsonb_build_object('http_code', 403, 'message', 'Les comptes se créent depuis l’app.')
  );
end;
$$;

grant usage on schema public to supabase_auth_admin;
grant execute on function public.hook_before_user_created(jsonb) to supabase_auth_admin;
revoke execute on function public.hook_before_user_created(jsonb) from public, anon, authenticated;

notify pgrst, 'reload schema';
