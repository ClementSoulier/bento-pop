-- Double authentification exigée par la base pour tout droit d'admin
-- (01/12/2026).
--
-- Base : Supabase web (supabase.bento-pop.com), pas le projet mobile.
-- Rejouable.
--
-- À jouer APRÈS le déploiement du back-office qui demande la double
-- authentification, et une fois qu'un admin au moins s'y est connecté avec son
-- code : avant, une session par mot de passe seul (`aal1`) n'aurait plus aucun
-- droit d'admin.
--
-- Toutes les policies d'administration passent par `is_admin()` : un mot de
-- passe volé ne suffit plus, même en appelant l'API de la base directement
-- avec la clé publique. Les écritures du serveur (clé de service) ne passent
-- pas par la RLS et ne changent pas.

create or replace function public.is_admin(uid uuid default auth.uid())
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  -- L'argument ne peut désigner que la session en cours : la fonction ne dit
  -- pas si un autre compte est admin.
  -- Toujours vrai ou faux, jamais NULL, même sans session (`auth.uid()` vide).
  -- La session doit avoir passé la double authentification (`aal2`).
  select coalesce(uid = auth.uid(), false)
    and coalesce(auth.jwt() ->> 'aal', '') = 'aal2'
    and exists (select 1 from public.admin_users a where a.user_id = uid);
$$;
