-- Newsletter : l'inscription depuis l'app Mon Bento Pop (docs/NEWSLETTER.md, D11).
--
-- Base : Supabase de la landing et du back-office (supabase.bento-pop.com),
-- pas le projet mobile « My Bento Pop ».
--
-- Une nouvelle provenance, 'app' : l'adresse vérifiée d'un compte gardé,
-- inscrite d'un bouton dans l'onglet Notifs, confirmée d'office. Rien d'autre
-- ne change : l'écriture passe par la landing en service-role, comme pour le
-- site (D8).
--
-- À jouer avant la mise en ligne du code : sans elle, une inscription depuis
-- l'app est refusée par la contrainte (23514), et l'app répond « réessaie ».
-- Rejouable.

alter table public.landing_newsletter_subscribers
  drop constraint if exists landing_newsletter_subscribers_source_check;
alter table public.landing_newsletter_subscribers
  add constraint landing_newsletter_subscribers_source_check
  check (source in ('home', 'footer', 'landing', 'app'));

comment on column public.landing_newsletter_subscribers.source is
  'Provenance de la dernière demande : home (accueil), footer (pied de page), app (compte gardé de l''app, confirmé d''office), landing (valeur d''origine).';
