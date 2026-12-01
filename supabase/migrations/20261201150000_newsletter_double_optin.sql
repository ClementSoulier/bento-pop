-- Newsletter : double validation de l'inscription (docs/NEWSLETTER.md, D9).
--
-- Base : Supabase de la landing et du back-office (supabase.bento-pop.com),
-- pas le projet mobile « My Bento Pop ».
--
-- Une inscription crée une ligne en attente (`confirmed_at` vide) et envoie un
-- mail avec un lien de confirmation. Seul le haché SHA-256 du jeton du lien est
-- gardé ici (`confirm_token_hash`), effacé à la confirmation. Les demandes non
-- confirmées sont effacées au bout de 7 jours par la landing elle-même.
--
-- Compatible avec le code d'avant, qui sera encore en ligne quand cette
-- migration sera jouée : il n'envoie pas `confirmed_at`, et le défaut `now()`
-- confirme d'office ce qu'il inscrit. Le nouveau code envoie
-- `confirmed_at: null` explicitement. Les inscrits d'avant restent inscrits.
--
-- RLS inchangée : écritures publiques en service-role par la landing, lecture
-- et suppression pour les admins (20261126120000_landing_newsletter.sql).
--
-- Rejouable : le remplissage de `confirmed_at` ne tourne qu'à l'ajout de la
-- colonne, et ne confirme donc jamais une demande en attente.

-- ============================================================
-- 1. Date de confirmation
-- ============================================================
-- Ajoutée sans défaut, remplie pour les inscrits existants avec la date de
-- leur inscription, puis défaut `now()` pour le code d'avant. Le tout dans un
-- seul bloc : aucune inscription de l'ancien code ne peut s'y glisser sans
-- date de confirmation.
do $$
begin
  if not exists (
    select 1
    from information_schema.columns
    where table_schema = 'public'
      and table_name = 'landing_newsletter_subscribers'
      and column_name = 'confirmed_at'
  ) then
    alter table public.landing_newsletter_subscribers
      add column confirmed_at timestamptz;

    update public.landing_newsletter_subscribers
    set confirmed_at = coalesce(consent_at, now());

    alter table public.landing_newsletter_subscribers
      alter column confirmed_at set default now();
  end if;
end
$$;

comment on column public.landing_newsletter_subscribers.confirmed_at is
  'Confirmation par le lien du mail (D9). Vide : demande en attente, effacée au bout de 7 jours. Seules les lignes confirmées reçoivent la newsletter.';

-- ============================================================
-- 2. Jeton de confirmation
-- ============================================================
alter table public.landing_newsletter_subscribers
  add column if not exists confirm_token_hash text;

alter table public.landing_newsletter_subscribers
  add column if not exists confirm_sent_at timestamptz;

comment on column public.landing_newsletter_subscribers.confirm_token_hash is
  'SHA-256 (hexadécimal) du jeton du lien de confirmation, jamais le jeton lui-même. Effacé à la confirmation.';
comment on column public.landing_newsletter_subscribers.confirm_sent_at is
  'Dernier mail de confirmation envoyé : le lien vaut 7 jours, et aucun renvoi à la même adresse avant une heure.';

alter table public.landing_newsletter_subscribers
  drop constraint if exists landing_newsletter_subscribers_token_hash_format;
alter table public.landing_newsletter_subscribers
  add constraint landing_newsletter_subscribers_token_hash_format
  check (confirm_token_hash is null or confirm_token_hash ~ '^[0-9a-f]{64}$');

-- Une adresse confirmée ne garde pas de jeton.
alter table public.landing_newsletter_subscribers
  drop constraint if exists landing_newsletter_subscribers_confirmed_without_token;
alter table public.landing_newsletter_subscribers
  add constraint landing_newsletter_subscribers_confirmed_without_token
  check (confirmed_at is null or confirm_token_hash is null);

-- Le lien retrouve sa ligne par le haché, qui ne sert qu'une fois.
create unique index if not exists landing_newsletter_subscribers_confirm_token_idx
  on public.landing_newsletter_subscribers (confirm_token_hash)
  where confirm_token_hash is not null;

-- L'effacement des demandes en attente de plus de 7 jours.
create index if not exists landing_newsletter_subscribers_pending_idx
  on public.landing_newsletter_subscribers (consent_at)
  where confirmed_at is null;

notify pgrst, 'reload schema';
