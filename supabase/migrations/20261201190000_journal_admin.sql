-- Journal des actions sensibles du back-office (01/12/2026).
--
-- Base : Supabase web (supabase.bento-pop.com), pas le projet mobile.
-- Rejouable. À jouer AVANT le déploiement du back-office qui l'écrit (sinon
-- ses écritures échouent en silence, sans bloquer les actions).
--
-- Le serveur du back-office écrit chaque action sensible (comptes de l'app
-- supprimés ou modérés, commandes et rétractations, envois de la newsletter,
-- réglages, suppressions de contenus) avec la clé de service. Les admins le
-- lisent ; personne ne le modifie ni ne l'efface, même avec la clé de service.

create table if not exists public.admin_audit_log (
  id bigint generated always as identity primary key,
  created_at timestamptz not null default now(),
  -- Le compte d'équipe (auth.users de cette base), gardé même s'il disparaît.
  actor_id uuid,
  actor_email text not null,
  -- Un identifiant stable, par exemple `compte.supprime` ou `newsletter.envoi`.
  action text not null check (action ~ '^[a-z_]+(\.[a-z_]+)+$'),
  -- La cible lisible : un pseudo, un numéro de commande, un identifiant.
  target text,
  details jsonb not null default '{}'::jsonb
);

create index if not exists admin_audit_log_created_at_idx
  on public.admin_audit_log (created_at desc);

comment on table public.admin_audit_log is
  'Actions sensibles du back-office, écrites par son serveur (clé de service), '
  'lisibles par les admins, jamais modifiées ni effacées.';

alter table public.admin_audit_log enable row level security;
revoke all on public.admin_audit_log from public, anon, authenticated;
grant select on public.admin_audit_log to authenticated;

drop policy if exists "admins read audit log" on public.admin_audit_log;
create policy "admins read audit log"
  on public.admin_audit_log
  for select
  to authenticated
  using ((select public.is_admin()));

-- Ajout seul : ni modification ni suppression, quel que soit le rôle.
create or replace function public.admin_audit_log_append_only()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  raise exception 'Le journal du back-office ne se modifie pas.' using errcode = '42501';
end;
$$;

revoke all on function public.admin_audit_log_append_only() from public, anon, authenticated;

drop trigger if exists admin_audit_log_append_only on public.admin_audit_log;
create trigger admin_audit_log_append_only
  before update or delete on public.admin_audit_log
  for each row execute function public.admin_audit_log_append_only();

revoke truncate on public.admin_audit_log from service_role;

notify pgrst, 'reload schema';
