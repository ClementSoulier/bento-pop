-- ─────────────────────────────────────────────────────────────────────────
-- Un compte supprimé quitte le site aussitôt
-- ─────────────────────────────────────────────────────────────────────────
--
-- Chantier 49, lot 2. Cf. `docs/UX-49-SORTIE-2-5.md`, §11.
-- Base visée : « My Bento Pop » (projet mobile). Rejouable. Sans lien avec
-- les codes (45) : peut passer avant ou après eux.
--
-- ─── Le défaut ───────────────────────────────────────────────────────────
--
-- `/suppression-compte` promet que la page d'un compte devient introuvable
-- immédiatement. Le site n'en savait rien : `bentos_revalidate_landing`
-- part bien avec la cascade, mais le compte n'existe déjà plus quand il
-- cherche son pseudo, et il se tait. La page restait servie depuis le cache
-- jusqu'à cinq minutes, et une fois de plus au premier visiteur d'après.
--
-- ─── Ce que cette migration pose ─────────────────────────────────────────
--
-- Un déclencheur AVANT la suppression, quand les bentos, les anciens pseudos
-- et les vignettes sont encore là. Il donne au site la page du compte, celles
-- de ses bentos publiés, ses anciens pseudos et le sitemap. Le site en déduit
-- les aperçus et les boîtes partagées (`src/lib/revalidate-plan.ts`).
--
-- L'envoi part par `pg_net`, donc une fois la suppression validée : annulée,
-- elle ne prévient personne.
--
-- ─── Compatible avec les versions publiées ───────────────────────────────
--
-- Aucune table, aucune signature ne change. Aucune écriture de données.
--
-- ─── Appliquée par ───────────────────────────────────────────────────────
--
-- L'éditeur SQL du projet, ou le MCP sur accord de Clément. Puis, en lecture
-- seule : `apps/mobile/scripts/check-suppression-site.sql`.

create or replace function public.users_leave_landing()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_paths jsonb;
begin
  -- Rien de public, rien à prévenir : un compte sans bento publié ni
  -- vignette n'a jamais eu de page.
  if not exists (select 1 from public.bentos b
                 where b.user_id = old.id and b.published_at is not null)
     and not exists (select 1 from public.vignette_copies c where c.user_id = old.id) then
    return old;
  end if;

  select jsonb_agg(p.path) into v_paths
  from (
    select '/u/' || lower(old.pseudo) as path
    union
    select '/u/' || lower(h.pseudo)
    from public.pseudo_history h
    where h.user_id = old.id
    union
    select '/u/' || lower(old.pseudo) || '/' || b.slug
    from public.bentos b
    where b.user_id = old.id and b.published_at is not null
    union
    select '/sitemap.xml'
  ) p
  where p.path is not null;

  perform public.revalidate_landing_paths(v_paths);
  return old;

exception when others then
  -- Jamais au détriment de la suppression : le site rattrapera à la
  -- régénération suivante, cinq minutes après.
  return old;
end;
$$;

revoke all on function public.users_leave_landing() from public, anon, authenticated;

comment on function public.users_leave_landing() is
  'Chantier 49 (docs/UX-49-SORTIE-2-5.md, §11) : prévient le site avant la '
  'suppression d''un compte, pour que ses pages partent aussitôt.';

drop trigger if exists users_leave_landing on public.users;
create trigger users_leave_landing
  before delete on public.users
  for each row
  execute function public.users_leave_landing();
