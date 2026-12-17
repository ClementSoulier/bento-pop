-- Migration : cacher les comptes de test.
--
-- Base : projet mobile « My Bento Pop » (ggjgktbcqumfxrixcdyx), pas la base
-- de la landing. Rejouable.
--
-- ─── Le besoin ───────────────────────────────────────────────────────────
--
-- Les comptes de test et ceux des examinateurs des stores publient pour de
-- vrai : leurs bentos s'affichent sur « La table », dans la recherche et sur le
-- site. Les supprimer est définitif, et impossible pour le compte de
-- démonstration, dont Google se sert à chaque mise à jour. Les dépublier ne
-- tient que jusqu'à la prochaine publication.
--
-- ─── Ce qui change ───────────────────────────────────────────────────────
--
-- Un compte caché garde tout : il se connecte, publie, joue. Mais ses bentos ne
-- sont lus que par lui. Tout passe par une seule règle de lecture sur `bentos`,
-- que l'app et le site suivent déjà : aucune version nouvelle, et les cases
-- (`bento_items`) suivent, leur règle lisant `bentos`. Le site se refait dans
-- les cinq minutes.
--
-- Le back-office, qui lit avec la clé serveur, voit toujours tout.
--
-- ─── S'en servir : éditeur SQL seulement ─────────────────────────────────
--
--   select public.set_account_hidden('<pseudo>', true);   -- cacher
--   select public.set_account_hidden('<pseudo>', false);  -- montrer de nouveau

create table if not exists public.hidden_accounts (
  user_id uuid primary key references public.users (id) on update cascade on delete cascade,
  hidden_at timestamptz not null default now()
);
alter table public.hidden_accounts enable row level security;
revoke all on public.hidden_accounts from public, anon, authenticated;
grant select, insert, delete on public.hidden_accounts to service_role;

comment on table public.hidden_accounts is
  'Comptes de test et d''examinateurs : leurs bentos ne sont lus que par eux.';

-- ─── La règle de lecture ─────────────────────────────────────────────────

-- Un tableau, et non une question par compte : enveloppée dans un `select`,
-- elle ne tourne qu'une fois par requête, quel que soit le nombre de bentos.
create or replace function public.hidden_account_ids()
returns uuid[]
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce(array_agg(h.user_id), '{}'::uuid[]) from public.hidden_accounts h;
$$;
revoke all on function public.hidden_account_ids() from public;
grant execute on function public.hidden_account_ids() to anon, authenticated, service_role;

-- Restrictive : elle s'ajoute à `bentos_read_published` sans y toucher.
drop policy if exists "bentos_hidden_accounts" on public.bentos;
create policy "bentos_hidden_accounts" on public.bentos
  as restrictive
  for select
  using (
    user_id = (select auth.uid())
    or user_id <> all ((select public.hidden_account_ids())::uuid[])
  );

-- ─── Cacher ou montrer un compte ─────────────────────────────────────────

create or replace function public.set_account_hidden(p_pseudo text, p_hidden boolean)
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user uuid;
begin
  select u.id into v_user from public.users u where lower(u.pseudo) = lower(btrim(p_pseudo));
  if v_user is null then
    raise exception 'Aucun compte @%.', p_pseudo;
  end if;

  if p_hidden then
    insert into public.hidden_accounts (user_id) values (v_user) on conflict do nothing;
    return format('@%s est caché : lui seul voit ses bentos.', p_pseudo);
  end if;
  delete from public.hidden_accounts h where h.user_id = v_user;
  return format('@%s est de nouveau visible.', p_pseudo);
end;
$$;
revoke all on function public.set_account_hidden(text, boolean) from public, anon, authenticated;
grant execute on function public.set_account_hidden(text, boolean) to service_role;
