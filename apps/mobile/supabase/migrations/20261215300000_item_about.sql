-- Le texte d'une fiche : deux phrases qui disent qui c'est, ou ce que c'est
-- (chantier 53, docs/UX-53-SAVOIR-PLUS-CASE.md).
--
-- Base : projet mobile « My Bento Pop » (ggjgktbcqumfxrixcdyx), pas la base
-- de la landing. Rejouable.
--
--   1. `items.about`, le texte, écrit par l'équipe ou par la passe de la
--      semaine (docs/MON-BENTO-POP-CATALOG.md §17).
--   2. `items.about_checked_at`, la date où une passe a cherché sans rien
--      trouver de sûr : elle ne recommence pas chaque semaine, et la fiche
--      revient à l'équipe.
--   3. Un membre qui propose un item ne peut remplir ni l'un ni l'autre.
--
-- Compatible avec les versions de l'app déjà sur les stores : aucune ne lit ces
-- colonnes, aucun droit ne change. À jouer AVANT la version de l'app qui les
-- lit : la lecture d'un bento échouerait sur une colonne absente.

alter table public.items
  add column if not exists about text,
  add column if not exists about_checked_at timestamptz;

comment on column public.items.about is
  'Deux phrases qui présentent l''item, écrites par nous. Null : pas encore.';
comment on column public.items.about_checked_at is
  'Dernière passe qui a cherché sans rien trouver de sûr. Null : pas cherché, ou texte trouvé.';

-- Le plafond de la base est plus large que la règle d'écriture (240 signes) :
-- il arrête une erreur, il ne corrige pas le style.
alter table public.items drop constraint if exists items_about_length;
alter table public.items add constraint items_about_length
  check (about is null or (btrim(about) <> '' and char_length(about) <= 400));

-- La fonction du 1er décembre 2026, telle quelle, plus les deux colonnes.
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
    new.about := null;
    new.about_checked_at := null;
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
-- Vérification, en lecture seule. Attendu : true partout.
-- ============================================================
-- select
--   (select count(*) = 2 from information_schema.columns
--     where table_schema = 'public' and table_name = 'items'
--       and column_name in ('about', 'about_checked_at')) as colonnes,
--   exists (select 1 from pg_constraint
--     where conname = 'items_about_length') as plafond,
--   (select prosrc like '%new.about := null%' from pg_proc
--     where oid = 'public.items_set_status_on_insert()'::regprocedure) as garde_fou,
--   not has_table_privilege('anon', 'public.items', 'update')
--     and not has_table_privilege('authenticated', 'public.items', 'update') as clients;
