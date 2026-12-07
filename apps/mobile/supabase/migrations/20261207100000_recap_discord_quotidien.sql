-- ─────────────────────────────────────────────────────────────────────────
-- Le récap quotidien de l'équipe sur Discord
-- ─────────────────────────────────────────────────────────────────────────
--
-- Chaque matin à 8 h, heure de Paris, quatre chiffres dans le salon Discord
-- de l'équipe, par le webhook qui y annonce déjà la newsletter
-- (docs/RECAP-DISCORD.md) :
--
--   1. les comptes gardés dans les 24 dernières heures (D1) ;
--   2. les commentaires postés dans les 24 dernières heures (D2) ;
--   3. les items du catalogue à valider, propositions et brouillons (D3) ;
--   4. les items validés sans illustration (D3).
--
-- ─── Ce que cette migration pose ─────────────────────────────────────────
--
--   1. `daily_recap_counts`, les quatre chiffres ;
--   2. `daily_recap_message`, le texte posté ;
--   3. `daily_recap_send`, qui lit le webhook dans le coffre et poste ;
--   4. un travail planifié `recap-discord`, à 6 h et 7 h UTC : une seule des
--      deux heures tombe à 8 h de Paris, en hiver comme en été (D5).
--
-- ─── Inerte tant que le secret manque ────────────────────────────────────
--
-- `daily_recap_send` ne poste rien sans le secret de coffre
-- `recap_discord_webhook_url`, que Clément pose lui-même (la même URL que
-- `NEWSLETTER_DISCORD_WEBHOOK_URL` de la landing). Jusque-là, le travail
-- passe deux fois par matin, lit le coffre et rend « rien envoyé ».
--
-- ─── Compatible avec les versions publiées ───────────────────────────────
--
-- Aucune table ni colonne ne change. Les trois fonctions sont fermées aux
-- clients (`anon`, `authenticated`) : la 1.1, la 0.1.0 et la 2.0.0 n'en
-- voient aucune.

-- ─── 1. Les quatre chiffres ──────────────────────────────────────────────
--
-- D1. Un compte « gardé » est celui que l'app reconnaît comme tel
-- (`post_comment`, chantier 28) : non anonyme, avec une adresse. Il le
-- devient quand son adresse est vérifiée, et c'est à ce moment que Supabase
-- crée son identité `email` : la date de cette identité est donc celle où
-- il a été gardé, pas celle de la première ouverture de l'app. Les profils
-- invités du back-office n'ont pas de compte et ne comptent pas.
--
-- D2. Le blog n'a pas de commentaires : seuls ceux du fil de l'app
-- comptent, tous ceux postés, y compris ceux masqués depuis.
--
-- D3. Les deux files du centre de tri (docs/MON-BENTO-POP-CATALOG.md, §14) :
-- « À valider » réunit propositions (`pending`) et brouillons (`draft`) ;
-- « Images » ne garde que les items validés sans image, vide ou absente.
--
-- La fenêtre de 24 heures se termine à `p_at`, compris : le contrôle la
-- déplace pour tester l'heure d'été et d'hiver.

create or replace function public.daily_recap_counts(p_at timestamptz default now())
returns table (
  kept_accounts bigint,
  comments      bigint,
  to_validate   bigint,
  without_image bigint
)
language sql
stable
set search_path = ''
as $$
  select
    (select count(*)
       from auth.identities i
       join auth.users u on u.id = i.user_id
      where i.provider = 'email'
        and not coalesce(u.is_anonymous, true)
        and u.email is not null
        and i.created_at >  p_at - interval '24 hours'
        and i.created_at <= p_at),
    (select count(*)
       from public.bento_comments c
      where c.created_at >  p_at - interval '24 hours'
        and c.created_at <= p_at),
    (select count(*)
       from public.items it
      where it.status in ('pending', 'draft')),
    (select count(*)
       from public.items it
      where it.status = 'validated'
        and coalesce(it.image_url, '') = '');
$$;

revoke all on function public.daily_recap_counts(timestamptz)
  from public, anon, authenticated;

comment on function public.daily_recap_counts(timestamptz) is
  'Les quatre chiffres du récap Discord quotidien (docs/RECAP-DISCORD.md).';

-- ─── 2. Le texte posté ───────────────────────────────────────────────────
--
-- Les jours et les mois en français écrits à la main : la langue de
-- `to_char` dépend de `lc_time`, que Supabase laisse en anglais. Les
-- milliers séparés par une espace fine insécable, comme `Intl` en `fr-FR`
-- dans les messages de la landing.

create or replace function public.daily_recap_message(
  p_at            timestamptz,
  p_kept_accounts bigint,
  p_comments      bigint,
  p_to_validate   bigint,
  p_without_image bigint
)
returns text
language plpgsql
stable
set search_path = ''
as $$
declare
  v_local timestamp := p_at at time zone 'Europe/Paris';
  v_day   int       := extract(day from v_local)::int;
  v_days  text[]    := array['lundi', 'mardi', 'mercredi', 'jeudi',
                               'vendredi', 'samedi', 'dimanche'];
  v_months text[]   := array['janvier', 'février', 'mars', 'avril', 'mai',
                               'juin', 'juillet', 'août', 'septembre',
                               'octobre', 'novembre', 'décembre'];
  v_n     bigint[]  := array[p_kept_accounts, p_comments, p_to_validate,
                               p_without_image];
  v_txt   text[]    := '{}';
  v_i     int;
begin
  for v_i in 1 .. 4 loop
    v_txt := v_txt || regexp_replace(
      coalesce(v_n[v_i], 0)::text, '(\d)(?=(\d{3})+$)', '\1' || chr(8239), 'g'
    );
  end loop;

  return concat_ws(
    E'\n',
    format('☀️ **Récap App Mon Bento Pop du %s %s %s**',
      v_days[extract(isodow from v_local)::int],
      case when v_day = 1 then '1er' else v_day::text end,
      v_months[extract(month from v_local)::int]),
    'Sur les dernières 24 h :',
    format('• 👤 Nouveaux comptes gardés : **%s**', v_txt[1]),
    format('• 💬 Commentaires postés : **%s**', v_txt[2]),
    'Catalogue en ce moment :',
    format('• 🗂️ À valider : **%s**', v_txt[3]),
    format('• 🖼️ Sans illustration : **%s**', v_txt[4])
  );
end;
$$;

revoke all on function public.daily_recap_message(timestamptz, bigint, bigint, bigint, bigint)
  from public, anon, authenticated;

-- ─── 3. L'envoi ──────────────────────────────────────────────────────────
--
-- D5. `pg_cron` compte en UTC (`cron.timezone` vaut GMT chez Supabase) et
-- Paris change d'heure deux fois par an. Le travail passe donc à 6 h et à
-- 7 h UTC, et seul le passage qui tombe à 8 h de Paris poste : 7 h UTC en
-- hiver, 6 h UTC en été. `p_force` passe outre l'heure, pour un envoi
-- d'essai à la main.
--
-- Le webhook ne sort jamais du coffre : la fonction le lit, vérifie que
-- c'est bien une adresse de webhook Discord (une faute de copie ne doit
-- pas envoyer les chiffres ailleurs), et le donne à `pg_net`.
--
-- `allowed_mentions` vide : aucun @everyone ni @here possible, comme dans
-- `postToDiscord` de la landing.
--
-- Rend une phrase lisible, et le numéro de la requête `pg_net` quand elle
-- part : la réponse de Discord se lit ensuite dans `net._http_response`
-- (204 attendu), gardée 6 heures.
--
-- Sans `security definer` : seul `pg_cron` l'appelle, au nom de celui qui a
-- programmé le travail, et l'équipe à la main depuis l'éditeur SQL.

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
  v_counts  record;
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

  select * into v_counts from public.daily_recap_counts(p_at);

  select net.http_post(
    url     := v_url,
    headers := jsonb_build_object('Content-Type', 'application/json'),
    body    := jsonb_build_object(
      'content', public.daily_recap_message(
        p_at,
        v_counts.kept_accounts,
        v_counts.comments,
        v_counts.to_validate,
        v_counts.without_image
      ),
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

-- ─── 4. Le travail planifié ──────────────────────────────────────────────
--
-- `cron.schedule` remplace un travail du même nom : la migration se rejoue
-- sans doublon. L'historique de `pg_cron` est déjà purgé chaque nuit par
-- `push_purge` (7 jours).

select cron.schedule('recap-discord', '0 6,7 * * *', 'select public.daily_recap_send()');

-- ─── Contrôle ────────────────────────────────────────────────────────────
-- Sur le Supabase local, après application :
--
--   docker exec -i supabase_db_bento-pop-mobile \
--     psql -U postgres -d postgres -q < apps/mobile/scripts/check-recap-discord.sql
