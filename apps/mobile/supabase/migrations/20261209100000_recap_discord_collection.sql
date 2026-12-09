-- ─────────────────────────────────────────────────────────────────────────
-- Le récap Discord gagne les succès et la collection (chantier 43, lot 6)
-- ─────────────────────────────────────────────────────────────────────────
--
-- Le récap de 8 h (20261207100000_recap_discord_quotidien.sql,
-- docs/RECAP-DISCORD.md) gagne trois chiffres sur les dernières 24 heures
-- (docs/UX-43-ALBUM-VIGNETTES.md, §9) :
--
--   1. les succès débloqués, promis au chantier 42 ;
--   2. collection allumée, les vignettes données par l'équipe (D39) ;
--   3. collection allumée, les boîtes complétées (D40).
--
-- ─── Ce que cette migration pose ─────────────────────────────────────────
--
--   1. `daily_recap_collection_counts`, les trois chiffres et l'état de
--      l'interrupteur de la collection ;
--   2. `daily_recap_figures`, tous les chiffres du récap en un jsonb ;
--   3. `daily_recap_text`, le texte posté, écrit de ce jsonb : une ligne
--      par chiffre présent. Les chantiers suivants (capsules, codes,
--      échanges, §12.9 de la roadmap) y ajouteront les leurs sans changer
--      de signature ;
--   4. `daily_recap_message`, même signature, qui passe par
--      `daily_recap_text` : son texte ne change pas d'un caractère ;
--   5. `daily_recap_send`, même signature, qui poste le texte complet.
--
-- Rien ne se supprime : ni table, ni fonction, ni travail. Le travail
-- `recap-discord` et le secret du coffre restent ceux du 7 décembre.
--
-- ─── Compatible avec les versions publiées ───────────────────────────────
--
-- Aucune table ni colonne ne change. Les fonctions sont fermées aux clients
-- (`anon`, `authenticated`) : la 1.1, la 0.1.0 et la 2.0.0 n'en voient
-- aucune. Toujours rien que des nombres : Discord ne reçoit aucune donnée
-- personnelle.

-- ─── 1. Les trois chiffres ───────────────────────────────────────────────
--
-- Succès : ceux dont la date tombe dans les 24 heures. Un succès est daté de
-- l'évènement qui l'a fait gagner (chantier 27) : celui qu'on vient de gagner
-- compte, celui qu'un rattrapage accorde pour un évènement ancien, non.
--
-- D39. Vignettes données : les exemplaires offerts par l'équipe (`gift`),
-- pas encore retirés. Les capsules, les codes et les échanges auront leurs
-- lignes avec leurs chantiers (44 à 47).
--
-- D40. Boîtes complétées : une boîte est complète quand chaque vignette de sa
-- série a un exemplaire non retiré, et datée de la dernière obtenue, comme
-- Collectionneur (`achievement_events`, `complete_boxes`).

create or replace function public.daily_recap_collection_counts(p_at timestamptz default now())
returns table (
  achievements    bigint,
  vignettes_given bigint,
  boxes_completed bigint,
  collection_open boolean
)
language sql
stable
set search_path = ''
as $$
  with firsts as (
    select c.user_id, c.vignette_id, min(c.obtained_at) as first_at
    from public.vignette_copies c
    where c.revoked_at is null
    group by c.user_id, c.vignette_id
  ),
  boxes as (
    select f.user_id, v.series_id, count(*) as owned, max(f.first_at) as completed_at
    from firsts f
    join public.vignettes v on v.id = f.vignette_id
    group by f.user_id, v.series_id
  )
  select
    (select count(*)
       from public.account_achievements a
      where a.unlocked_at >  p_at - interval '24 hours'
        and a.unlocked_at <= p_at),
    (select count(*)
       from public.vignette_copies c
      where c.source = 'gift'
        and c.revoked_at is null
        and c.obtained_at >  p_at - interval '24 hours'
        and c.obtained_at <= p_at),
    (select count(*)
       from boxes b
      where b.owned = (select count(*) from public.vignettes v where v.series_id = b.series_id)
        and b.completed_at >  p_at - interval '24 hours'
        and b.completed_at <= p_at),
    public.collection_open();
$$;

revoke all on function public.daily_recap_collection_counts(timestamptz)
  from public, anon, authenticated;

comment on function public.daily_recap_collection_counts(timestamptz) is
  'Chantier 43 : succès débloqués, vignettes données et boîtes complétées '
  'sur 24 h, pour le récap Discord (docs/RECAP-DISCORD.md).';

-- ─── 2. Tous les chiffres ────────────────────────────────────────────────
--
-- Collection éteinte, ses deux chiffres sont absents du jsonb : le texte
-- n'en dit rien, comme si elle n'existait pas.

create or replace function public.daily_recap_figures(p_at timestamptz default now())
returns jsonb
language plpgsql
stable
set search_path = ''
as $$
declare
  v_base record;
  v_more record;
  v_figures jsonb;
begin
  select * into v_base from public.daily_recap_counts(p_at);
  select * into v_more from public.daily_recap_collection_counts(p_at);
  v_figures := jsonb_build_object(
    'kept_accounts', v_base.kept_accounts,
    'comments',      v_base.comments,
    'achievements',  v_more.achievements,
    'to_validate',   v_base.to_validate,
    'without_image', v_base.without_image
  );
  if v_more.collection_open then
    v_figures := v_figures || jsonb_build_object(
      'vignettes_given', v_more.vignettes_given,
      'boxes_completed', v_more.boxes_completed
    );
  end if;
  return v_figures;
end;
$$;

revoke all on function public.daily_recap_figures(timestamptz)
  from public, anon, authenticated;

comment on function public.daily_recap_figures(timestamptz) is
  'Les chiffres du récap Discord en jsonb. Aperçu du texte sans rien poster : '
  'select public.daily_recap_text(now(), public.daily_recap_figures());';

-- ─── 3. Le texte ─────────────────────────────────────────────────────────
--
-- Celui du 7 décembre, une ligne de plus par chiffre présent : les succès et
-- la collection sous « Sur les dernières 24 h ». Un chiffre absent du jsonb
-- n'a pas de ligne ; présent mais nul, il vaut 0. Les jours et les mois en
-- français écrits à la main, les milliers séparés par une espace fine
-- insécable, comme avant.

create or replace function public.daily_recap_figure(p_value jsonb)
returns text
language sql
immutable
set search_path = ''
as $$
  select regexp_replace(
    coalesce((p_value #>> '{}')::bigint, 0)::text, '(\d)(?=(\d{3})+$)', '\1' || chr(8239), 'g'
  );
$$;

revoke all on function public.daily_recap_figure(jsonb)
  from public, anon, authenticated;

create or replace function public.daily_recap_text(p_at timestamptz, p_figures jsonb)
returns text
language plpgsql
stable
set search_path = ''
as $$
declare
  v_local  timestamp := p_at at time zone 'Europe/Paris';
  v_day    int       := extract(day from v_local)::int;
  v_days   text[]    := array['lundi', 'mardi', 'mercredi', 'jeudi',
                                'vendredi', 'samedi', 'dimanche'];
  v_months text[]    := array['janvier', 'février', 'mars', 'avril', 'mai',
                                'juin', 'juillet', 'août', 'septembre',
                                'octobre', 'novembre', 'décembre'];
  v_lines  text[];
begin
  v_lines := array[
    format('☀️ **Récap App Mon Bento Pop du %s %s %s**',
      v_days[extract(isodow from v_local)::int],
      case when v_day = 1 then '1er' else v_day::text end,
      v_months[extract(month from v_local)::int]),
    'Sur les dernières 24 h :',
    format('• 👤 Nouveaux comptes gardés : **%s**', public.daily_recap_figure(p_figures -> 'kept_accounts')),
    format('• 💬 Commentaires postés : **%s**', public.daily_recap_figure(p_figures -> 'comments'))
  ];
  if p_figures ? 'achievements' then
    v_lines := array_append(v_lines,
      format('• 🏅 Succès débloqués : **%s**', public.daily_recap_figure(p_figures -> 'achievements')));
  end if;
  if p_figures ? 'vignettes_given' then
    v_lines := array_append(v_lines,
      format('• 🎴 Vignettes données : **%s**', public.daily_recap_figure(p_figures -> 'vignettes_given')));
  end if;
  if p_figures ? 'boxes_completed' then
    v_lines := array_append(v_lines,
      format('• 🍱 Boîtes complétées : **%s**', public.daily_recap_figure(p_figures -> 'boxes_completed')));
  end if;
  v_lines := array_append(v_lines, 'Catalogue en ce moment :');
  v_lines := array_append(v_lines,
    format('• 🗂️ À valider : **%s**', public.daily_recap_figure(p_figures -> 'to_validate')));
  v_lines := array_append(v_lines,
    format('• 🖼️ Sans illustration : **%s**', public.daily_recap_figure(p_figures -> 'without_image')));
  return array_to_string(v_lines, E'\n');
end;
$$;

revoke all on function public.daily_recap_text(timestamptz, jsonb)
  from public, anon, authenticated;

comment on function public.daily_recap_text(timestamptz, jsonb) is
  'Le texte du récap Discord, une ligne par chiffre présent (docs/RECAP-DISCORD.md).';

-- ─── 4. L'ancien texte, inchangé ─────────────────────────────────────────
--
-- Les quatre chiffres du 7 décembre, sans les nouveaux : le même texte au
-- caractère près, par `daily_recap_text`.

create or replace function public.daily_recap_message(
  p_at            timestamptz,
  p_kept_accounts bigint,
  p_comments      bigint,
  p_to_validate   bigint,
  p_without_image bigint
)
returns text
language sql
stable
set search_path = ''
as $$
  select public.daily_recap_text(p_at, jsonb_build_object(
    'kept_accounts', p_kept_accounts,
    'comments',      p_comments,
    'to_validate',   p_to_validate,
    'without_image', p_without_image
  ));
$$;

revoke all on function public.daily_recap_message(timestamptz, bigint, bigint, bigint, bigint)
  from public, anon, authenticated;

-- ─── 5. L'envoi ──────────────────────────────────────────────────────────
--
-- Celui du 7 décembre (D5 : 8 h de Paris, `p_force` pour un essai ; le
-- webhook vérifié sans sortir du coffre ; aucune mention possible), qui
-- poste désormais le texte de tous les chiffres.

create or replace function public.daily_recap_send(
  p_force boolean     default false,
  p_at    timestamptz default now()
)
returns text
language plpgsql
set search_path = ''
as $$
declare
  v_url     text;
  v_request bigint;
begin
  if not p_force
     and extract(hour from p_at at time zone 'Europe/Paris') <> 8 then
    return 'Pas 8 h à Paris : rien envoyé.';
  end if;

  select btrim(decrypted_secret) into v_url
  from vault.decrypted_secrets
  where name = 'recap_discord_webhook_url';

  if coalesce(v_url, '') = '' then
    return 'Pas de secret recap_discord_webhook_url dans le coffre : rien envoyé.';
  end if;

  if v_url !~ '^https://((canary|ptb)\.)?discord(app)?\.com/api/(v[0-9]+/)?webhooks/[0-9]+/[A-Za-z0-9_.-]+/?(\?.*)?$' then
    return 'Le secret recap_discord_webhook_url n''est pas une adresse de webhook Discord : rien envoyé.';
  end if;

  select net.http_post(
    url     := v_url,
    headers := jsonb_build_object('Content-Type', 'application/json'),
    body    := jsonb_build_object(
      'content', public.daily_recap_text(p_at, public.daily_recap_figures(p_at)),
      'allowed_mentions', jsonb_build_object('parse', jsonb_build_array())
    ),
    timeout_milliseconds := 5000
  ) into v_request;

  return format('Envoyé : requête pg_net %s.', v_request);
end;
$$;

revoke all on function public.daily_recap_send(boolean, timestamptz)
  from public, anon, authenticated;

comment on function public.daily_recap_send(boolean, timestamptz) is
  'Poste le récap quotidien sur Discord (docs/RECAP-DISCORD.md). '
  'select public.daily_recap_send(true) pour un envoi d''essai.';

-- ─── Contrôle ────────────────────────────────────────────────────────────
-- Sur un Supabase local, après application :
--
--   docker exec -i supabase_db_<projet> \
--     psql -U postgres -d postgres -q < apps/mobile/scripts/check-recap-discord.sql
