-- Chantier 38 : le vote du Thermomètre depuis l'app Mon Bento Pop
-- (docs/UX-38-SONDAGE-DE-LA-SEMAINE.md, §6.1, D8 à D11).
--
-- Un vote de l'app vit dans la même table que celui du site, rattaché au
-- compte de l'app (`app_user_id`) au lieu du cookie du site (`anon_id`). La
-- vue `landing_vote_results` compte les lignes d'où qu'elles viennent : les
-- résultats, l'accueil et l'article de clôture n'ont rien à changer.
--
-- Le site n'écrit que des `anon_id` : il marche avant, pendant et après.
-- Rejouable.

alter table public.landing_vote_responses
  alter column anon_id drop not null;

alter table public.landing_vote_responses
  add column if not exists app_user_id uuid;

-- Le dernier vote d'un compte de l'app, quand il change de réponse ;
-- `voted_at` garde le premier (D11). Vide pour un vote du site.
alter table public.landing_vote_responses
  add column if not exists updated_at timestamptz;

-- Un votant et un seul : le cookie du site ou le compte de l'app.
alter table public.landing_vote_responses
  drop constraint if exists landing_vote_responses_one_voter;
alter table public.landing_vote_responses
  add constraint landing_vote_responses_one_voter
  check ((anon_id is null) <> (app_user_id is null));

-- Une réponse par compte et par sondage. Les votes du site, à `app_user_id`
-- vide, ne se gênent pas : deux valeurs nulles ne sont jamais égales.
alter table public.landing_vote_responses
  drop constraint if exists landing_vote_responses_week_id_app_user_id_key;
alter table public.landing_vote_responses
  add constraint landing_vote_responses_week_id_app_user_id_key
  unique (week_id, app_user_id);

notify pgrst, 'reload schema';
