-- ─────────────────────────────────────────────────────────────────────────
-- Les succès en base
-- ─────────────────────────────────────────────────────────────────────────
--
-- Chantier 42, lot 1. Cf. `docs/UX-42-SUCCES-VISIBLES.md`, §6 et §14.
--
-- ─── Ce que cette migration pose ─────────────────────────────────────────
--
--   1. `achievements`, le catalogue : un succès par ligne, ses textes, sa
--      Popy et sa teinte, rempli des onze succès du 42 (D5, D20 de la
--      roadmap) ; `account_achievements` y pointe ;
--   2. les compteurs, `achievement_events`, et des règles génériques :
--      `achievement_candidates` cherche le N-ième évènement du compteur de
--      chaque succès actif (D6) ;
--   3. le commentaire, nouveau geste qui pose les succès (D1) ;
--   4. les lectures : le catalogue pour tous, la progression pour soi
--      (`achievement_catalogue`, `my_achievement_progress`) ;
--   5. l'accord d'un succès à tous ceux qui le méritent, en silence (D4,
--      D7) ;
--   6. le push d'un succès qui vient d'être gagné, et son réglage par
--      appareil (D2) ;
--   7. la tâche du matin, qui pose Ancien le jour des un an (D3) ;
--   8. le rattrapage des trois nouveaux succès.
--
-- ─── Compatible avec les versions publiées ───────────────────────────────
--
-- Les huit clés de la 2.0.0 gardent leur nom (D5), leurs règles et leurs
-- dates : `account_achievements_of` et `notification_events` ne changent
-- pas. La 2.0.0 sans la mise à jour saute les clés qu'elle ne connaît pas ;
-- la 1.1 et la 0.1.0 ne lisent rien des succès, et leurs gestes les posent
-- comme avant. Contrôles de `scripts/check-achievements.mjs`.
--
-- ─── Après le récap Discord ──────────────────────────────────────────────
--
-- `register_push_token` est redéfinie, celle du 40 ; `push_tickets` et
-- `push_health` élargies après lui.
--
-- ─── Des écritures de données ────────────────────────────────────────────
--
-- Les onze lignes du catalogue, et le rattrapage de §8, qui n'écrit que dans
-- `account_achievements`. Aucune donnée existante n'est modifiée.

-- ─── 1. Le catalogue ─────────────────────────────────────────────────────

create table if not exists public.achievements (
  -- Immuable : la 2.0.0 installée lit les huit premières par leur nom.
  key text primary key check (key ~ '^[a-z][a-z0-9_]{2,39}$'),
  -- La liste fermée du code (D6) : un compteur neuf demande une migration.
  counter text not null check (counter in (
    'bentos_published', 'edition_bentos_published', 'items_validated',
    'same_item_bentos', 'followers', 'comments', 'account_days'
  )),
  threshold integer not null check (threshold between 1 and 100000),
  -- Le nom de la médaille, sous sa Popy.
  title text not null check (title = btrim(title) and char_length(title) between 1 and 24),
  -- La règle, dans la feuille d'un succès à débloquer.
  rule text not null check (rule = btrim(rule) and char_length(rule) between 1 and 160),
  -- Ce qu'il récompense, dans la feuille d'un obtenu.
  reward text not null check (reward = btrim(reward) and char_length(reward) between 1 and 200),
  -- Le conseil, sous la règle.
  tip text not null check (tip = btrim(tip) and char_length(tip) between 1 and 200),
  push_title text not null check (push_title = btrim(push_title) and char_length(push_title) between 1 and 60),
  push_body text not null check (push_body = btrim(push_body) and char_length(push_body) between 1 and 140),
  -- Un des neuf fichiers de `packages/brand/assets/mascot`.
  popy text not null check (popy in (
    'content', 'intello', 'fille', 'gene', 'nani', 'diable',
    'enerve', 'intello-enerve', 'malade'
  )),
  -- Une des sept teintes du garde-manger.
  tint text not null check (tint in ('yolk', 'ume', 'thon', 'sakura', 'shiso', 'ramune', 'wasabi')),
  position integer not null default 0,
  -- Un succès naît inactif (D7) : activé, il est accordé à ceux qui le
  -- méritent déjà ; désactivé, il reste à ceux qui l'ont.
  active boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.achievements enable row level security;
revoke all on public.achievements from anon, authenticated;

comment on table public.achievements is
  'Chantier 42 : le catalogue des succès, créés au back-office à partir des '
  'compteurs du code. Sans accès client : lu par `achievement_catalogue`.';

-- La clé ne change jamais ; le compteur et le seuil se figent au premier
-- déblocage. Les textes, la Popy, la teinte et l'ordre restent libres.
create or replace function public.achievements_guard()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if new.key is distinct from old.key then
    raise exception 'achievements : la clé d''un succès ne change pas'
      using errcode = '22023';
  end if;
  if (new.counter is distinct from old.counter or new.threshold is distinct from old.threshold)
     and exists (select 1 from public.account_achievements x where x.key = old.key) then
    raise exception 'achievements : compteur et seuil figés, le succès a été obtenu'
      using errcode = '22023';
  end if;
  new.updated_at := now();
  return new;
end;
$$;

drop trigger if exists achievements_guard on public.achievements;
create trigger achievements_guard
  before update on public.achievements
  for each row
  execute function public.achievements_guard();

-- Les onze du 42, textes de `docs/design-2-5/textes/succes-12.json`, Popy et
-- teinte du design (D20 de la roadmap), actifs. Trois textes y changent
-- avec le QCM : la règle de Commentateur (D1), la règle et le conseil
-- d'Ancien (D3). Rejouée, la migration ne touche pas à ce que l'équipe a
-- changé depuis.
insert into public.achievements
  (key, counter, threshold, title, rule, reward, tip, push_title, push_body, popy, tint, position, active)
select v.*, true
from (values
  ('first_bento', 'bentos_published', 1, 'Premier bento',
   'Publie ton premier bento.',
   'Ton premier bento est en ligne. Tout le monde peut le voir sur La table.',
   'Six cases, six choix : commence par le film que tu reverrais ce soir.',
   'Succès débloqué : Premier bento', 'Ton bento est en ligne. Ta première médaille est sur ton profil.',
   'content', 'yolk', 10),
  ('three_bentos', 'bentos_published', 3, 'Trois bentos',
   'Publie trois bentos, éditions comprises.',
   'Trois bentos publiés, éditions comprises.',
   'Les éditions comptent : chacune te donne un nouveau bento à composer.',
   'Succès débloqué : Trois bentos', 'Trois bentos publiés. Ta médaille est sur ton profil.',
   'content', 'thon', 20),
  ('same_item_ten', 'same_item_bentos', 10, 'Inconditionnel',
   'Mets le même item dans dix bentos.',
   'Le même item dans dix de tes bentos : ça, c’est de la fidélité.',
   'Ton item fétiche a sa place partout : glisse-le dans tes prochains bentos.',
   'Succès débloqué : Inconditionnel', 'Le même item dans dix bentos : ta médaille t’attend.',
   'fille', 'ume', 30),
  ('first_item', 'items_validated', 1, 'Défricheur',
   'Fais valider un item que tu as proposé.',
   'Un item que tu as proposé a été validé par l’équipe. Il est entré au catalogue, pour tout le monde.',
   'Un item manque au catalogue ? Propose-le depuis la recherche.',
   'Succès débloqué : Défricheur', 'Ton item est au catalogue, pour tout le monde.',
   'intello', 'ramune', 40),
  ('five_items', 'items_validated', 5, 'Éclaireur',
   'Fais valider cinq items que tu as proposés au catalogue.',
   'Cinq items que tu as proposés sont au catalogue.',
   'Quand une recherche ne donne rien, propose l’item : l’équipe le relit avant de le valider.',
   'Succès débloqué : Éclaireur', 'Cinq de tes items sont au catalogue. Va voir ta médaille.',
   'intello', 'wasabi', 50),
  ('ten_items', 'items_validated', 10, 'Pionnier',
   'Fais valider dix items que tu as proposés au catalogue.',
   'Dix items que tu as proposés sont au catalogue.',
   'Les items qui manquent viennent de vous : continue de proposer ce que tu ne trouves pas.',
   'Succès débloqué : Pionnier', 'Dix de tes items sont au catalogue. Va voir ta médaille.',
   'intello', 'shiso', 60),
  ('first_follower', 'followers', 1, 'Premier abonné',
   'Gagne ton premier abonné.',
   'Quelqu’un suit tes bentos.',
   'Partage ton bento : ceux qui l’aiment pourront te suivre.',
   'Succès débloqué : Premier abonné', 'Quelqu’un suit tes bentos. Ta médaille est sur ton profil.',
   'fille', 'sakura', 70),
  ('ten_followers', 'followers', 10, 'Dix abonnés',
   'Gagne dix abonnés.',
   'Dix personnes suivent tes bentos.',
   'Commente les bentos des autres : on suit volontiers ceux qui ont du goût.',
   'Succès débloqué : Dix abonnés', 'Dix personnes suivent tes bentos. Va voir ta médaille.',
   'fille', 'yolk', 80),
  ('ten_comments', 'comments', 10, 'Commentateur',
   'Écris dix commentaires sous les bentos des autres. Les commentaires masqués ne comptent pas.',
   'Dix commentaires écrits sous les bentos des autres.',
   'Un mot sous un bento fait toujours plaisir. Les commentaires masqués ne comptent pas.',
   'Succès débloqué : Commentateur', 'Dix commentaires écrits. Ta médaille est sur ton profil.',
   'nani', 'ramune', 90),
  ('five_edition_bentos', 'edition_bentos_published', 5, 'Habitué des éditions',
   'Publie cinq bentos d’édition.',
   'Cinq bentos d’édition publiés : tu ne rates pas un rendez-vous.',
   'Publie ton bento d’édition avant la fin de chaque édition.',
   'Succès débloqué : Habitué des éditions', 'Cinq bentos d’édition publiés : tu ne rates pas un rendez-vous.',
   'gene', 'sakura', 100),
  ('one_year', 'account_days', 365, 'Ancien',
   'Fête un an sur Mon Bento Pop. La médaille arrive le jour de tes un an.',
   'Un an sur Mon Bento Pop. Merci d’être là.',
   'Rien à faire, juste à rester : la médaille arrive le jour de tes un an.',
   'Un an sur Mon Bento Pop', 'Succès Ancien débloqué. Merci d’être là depuis un an.',
   'intello-enerve', 'shiso', 110)
) as v (key, counter, threshold, title, rule, reward, tip, push_title, push_body, popy, tint, position)
on conflict (key) do nothing;

-- Un succès obtenu ne se supprime pas : la clé étrangère l'interdit.
alter table public.account_achievements
  drop constraint if exists account_achievements_key_check;
alter table public.account_achievements
  drop constraint if exists account_achievements_key_fkey;
alter table public.account_achievements
  add constraint account_achievements_key_fkey foreign key (key)
    references public.achievements(key) on update restrict on delete restrict;

create index if not exists account_achievements_key
  on public.account_achievements (key);

-- ─── 2. Les compteurs et les règles (D6) ─────────────────────────────────

-- Les évènements de chaque compteur d'un compte, datés ; `grp` sépare les
-- items pour « le même item dans N bentos ». Mêmes lectures que les règles
-- du 27, pour que les huit succès gardent leurs dates. Un commentaire ne
-- compte que visible, sous le bento d'un autre (D1). L'ancienneté n'a pas
-- d'évènement : elle se compte en jours depuis la création du profil.
create or replace function public.achievement_events(p_user uuid)
returns table (counter text, grp text, at timestamptz)
language sql
stable
security definer
set search_path = ''
as $$
  select 'bentos_published'::text, ''::text, b.published_at
  from public.bentos b
  where b.user_id = p_user and b.published_at is not null

  union all
  select 'edition_bentos_published', '', b.published_at
  from public.bentos b
  where b.user_id = p_user and b.published_at is not null and b.edition_id is not null

  union all
  select 'same_item_bentos', bi.item_id::text, b.published_at
  from public.bento_items bi
  join public.bentos b on b.id = bi.bento_id
  where b.user_id = p_user and b.published_at is not null

  -- Une fusion d'avant le 24 n'a pas de date : la proposition la remplace.
  union all
  select 'items_validated', '', coalesce(i.validated_at, i.merged_at, i.submitted_at, i.created_at)
  from public.items i
  where i.submitted_by = p_user and i.status in ('validated', 'merged')

  union all
  select 'followers', '', coalesce(f.accepted_at, f.created_at)
  from public.account_follows f
  where f.followed_id = p_user and f.status = 'accepted'

  union all
  select 'comments', '', c.created_at
  from public.bento_comments c
  join public.bentos b on b.id = c.bento_id
  where c.author_id = p_user and c.status = 'visible' and b.user_id <> p_user;
$$;

-- Les succès actifs que les données d'un compte méritent, chacun daté du
-- N-ième évènement de son compteur (D9 du 27) ; pour le même item, le
-- premier item à l'atteindre. L'ancienneté, au jour anniversaire, une fois
-- passé.
create or replace function public.achievement_candidates(p_user uuid)
returns table (key text, unlocked_at timestamptz)
language sql
stable
security definer
set search_path = ''
as $$
  with ranked as (
    select e.counter, e.at,
           row_number() over (partition by e.counter, e.grp order by e.at) as n
    from public.achievement_events(p_user) e
  )
  select a.key, min(r.at)
  from public.achievements a
  join ranked r on r.counter = a.counter and r.n = a.threshold
  where a.active and a.counter <> 'account_days'
  group by a.key

  union all
  select a.key, u.created_at + make_interval(days => a.threshold)
  from public.achievements a
  join public.users u on u.id = p_user
  where a.active and a.counter = 'account_days'
    and u.created_at + make_interval(days => a.threshold) <= now();
$$;

-- `award_achievements` et `award_achievements_safely` ne changent pas : la
-- première lit les candidats ci-dessus, et ne pose rien pour un profil
-- éditorial (D21 du 27).

-- ─── 3. Le commentaire (D1) ──────────────────────────────────────────────

create or replace function public.achievements_on_comment()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  perform public.award_achievements_safely(new.author_id);
  return null;
end;
$$;

-- Écrit, ou rendu visible après un masquage.
drop trigger if exists bento_comments_achievements on public.bento_comments;
create trigger bento_comments_achievements
  after insert or update of status on public.bento_comments
  for each row
  when (new.status = 'visible')
  execute function public.achievements_on_comment();

-- ─── 4. Les lectures ─────────────────────────────────────────────────────

-- Le catalogue, pour l'app et le site : les succès actifs, plus les
-- inactifs que quelqu'un possède, qu'une médaille obtenue reste montrée ;
-- rien interrupteur éteint. Les textes du push restent au back-office.
create or replace function public.achievement_catalogue()
returns table (
  key text,
  counter text,
  threshold integer,
  title text,
  rule text,
  reward text,
  tip text,
  popy text,
  tint text,
  "position" integer,
  active boolean
)
language sql
stable
security definer
set search_path = ''
as $$
  select a.key, a.counter, a.threshold, a.title, a.rule, a.reward, a.tip,
         a.popy, a.tint, a.position, a.active
  from public.achievements a
  where public.achievements_open()
    and (a.active or exists (select 1 from public.account_achievements x where x.key = a.key))
  order by a.position, a.key;
$$;

-- Sa progression, compteur par compteur : pour soi seul (D21 de la
-- roadmap). Le même item : le plus avancé. Un compteur sans évènement n'a
-- pas de ligne et vaut zéro.
create or replace function public.my_achievement_progress()
returns table (counter text, value integer)
language sql
stable
security definer
set search_path = ''
as $$
  with per_group as (
    select e.counter, e.grp, count(*) as n
    from public.achievement_events((select auth.uid())) e
    group by e.counter, e.grp
  )
  select g.counter, max(g.n)::integer
  from per_group g
  where public.achievements_open()
  group by g.counter

  union all
  select 'account_days',
         greatest(0, floor(extract(epoch from now() - u.created_at) / 86400))::integer
  from public.users u
  where u.id = (select auth.uid())
    and public.achievements_open();
$$;

-- ─── 5. Accorder un succès à tous ceux qui le méritent (D4, D7) ──────────

-- Le back-office l'appelle à l'activation d'un succès : chaque membre qui
-- remplit la condition le reçoit, daté de ses données, sans push. Rend le
-- nombre de comptes.
create or replace function public.award_achievement_to_all(p_key text)
returns integer
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_count integer;
begin
  if not exists (select 1 from public.achievements a where a.key = p_key and a.active) then
    raise exception 'award_achievement_to_all : succès inconnu ou inactif'
      using errcode = '22023';
  end if;

  perform set_config('bento.achievements_silent', 'on', true);

  with ins as (
    insert into public.account_achievements (user_id, key, unlocked_at)
    select u.id, c.key, least(c.unlocked_at, now())
    from public.users u
    cross join lateral public.achievement_candidates(u.id) c
    where u.kind = 'member' and c.key = p_key
    on conflict (user_id, key) do nothing
    returning 1
  )
  select count(*)::integer into v_count from ins;

  perform set_config('bento.achievements_silent', '', true);
  return v_count;
end;
$$;

-- ─── 6. Le push (D2) ─────────────────────────────────────────────────────

alter table public.push_tokens
  add column if not exists achievements boolean not null default true;

comment on column public.push_tokens.achievements is
  'Chantier 42 (D2) : « Succès », quand le compte débloque un succès.';

grant update (achievements) on public.push_tokens to authenticated;

-- Celle du 40 : au changement de propriétaire, « Succès » revient aussi à
-- son défaut.
create or replace function public.register_push_token(p_token text, p_platform text)
returns public.push_tokens
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := (select auth.uid());
  v_row public.push_tokens;
begin
  if v_uid is null then
    raise exception 'register_push_token : session requise'
      using errcode = '42501';
  end if;

  if p_platform is null or p_platform not in ('ios', 'android') then
    raise exception 'register_push_token : plateforme inconnue'
      using errcode = '22023';
  end if;

  if p_token is null or p_token !~ '^Expo(nent)?PushToken\[[^]]+\]$' then
    raise exception 'register_push_token : jeton Expo attendu'
      using errcode = '22023';
  end if;

  insert into public.push_tokens as t (user_id, token, platform)
  values (v_uid, p_token, p_platform)
  on conflict (token) do update
    set user_id          = excluded.user_id,
        platform         = excluded.platform,
        last_seen_at     = now(),
        revoked_at       = null,
        transactional    = case when t.user_id = excluded.user_id
                                then t.transactional else true end,
        editorial        = case when t.user_id = excluded.user_id
                                then t.editorial else false end,
        social_followers = case when t.user_id = excluded.user_id
                                then t.social_followers else true end,
        social_likes     = case when t.user_id = excluded.user_id
                                then t.social_likes else true end,
        social_comments  = case when t.user_id = excluded.user_id
                                then t.social_comments else true end,
        social_following = case when t.user_id = excluded.user_id
                                then t.social_following else true end,
        achievements     = case when t.user_id = excluded.user_id
                                then t.achievements else true end
  returning t.* into v_row;

  return v_row;
end;
$$;

-- Ne sonne qu'un déblocage du moment : l'accord à tous et le rattrapage
-- posent en silence (D4), et une ligne datée de plus de deux jours ne sonne
-- jamais, celle que la réclamation d'un invité recopie par exemple. Le
-- back-office relit le succès et les réglages avant d'envoyer. Toute erreur
-- est avalée : un geste ne doit jamais échouer à cause d'un push.
create or replace function public.achievements_push()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if coalesce(current_setting('bento.achievements_silent', true), '') = 'on'
     or new.unlocked_at < now() - interval '2 days'
     or not public.achievements_open() then
    return null;
  end if;

  perform public.push_webhook_post(
    '/api/push',
    jsonb_build_object('type', 'achievement', 'userId', new.user_id, 'key', new.key)
  );
  return null;

exception when others then
  return null;
end;
$$;

drop trigger if exists account_achievements_push on public.account_achievements;
create trigger account_achievements_push
  after insert on public.account_achievements
  for each row
  execute function public.achievements_push();

alter table public.push_tickets drop constraint if exists push_tickets_kind_check;
alter table public.push_tickets
  add constraint push_tickets_kind_check
  check (kind in ('item_moderated', 'edition_released', 'social', 'achievement'));

alter table public.push_health drop constraint if exists push_health_last_sent_kind_check;
alter table public.push_health
  add constraint push_health_last_sent_kind_check
  check (last_sent_kind in ('item_moderated', 'edition_released', 'social', 'achievement'));

-- ─── 7. Le matin, Ancien (D3) ────────────────────────────────────────────

-- Pose les succès d'ancienneté dus, à 10 h à Paris, datés du jour
-- anniversaire, push compris : ils datent de moins de deux jours. Sert à
-- tout succès `account_days`. Rend le nombre de comptes servis.
create or replace function public.achievements_daily(
  p_at timestamptz default now(),
  p_force boolean default false
)
returns integer
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_user uuid;
  v_count integer := 0;
begin
  if not p_force
     and extract(hour from p_at at time zone 'Europe/Paris') <> 10 then
    return 0;
  end if;

  for v_user in
    select distinct u.id
    from public.users u
    join public.achievements a on a.active and a.counter = 'account_days'
    where u.kind = 'member'
      and u.created_at + make_interval(days => a.threshold) <= now()
      and not exists (
        select 1 from public.account_achievements x
        where x.user_id = u.id and x.key = a.key
      )
  loop
    perform public.award_achievements_safely(v_user);
    v_count := v_count + 1;
  end loop;

  return v_count;
end;
$$;

-- `cron.schedule` remplace un travail du même nom : la migration se rejoue
-- sans doublon. Heures en UTC : 8 h l'été, 9 h l'hiver font 10 h à Paris,
-- et la fonction ne travaille qu'à 10 h.
select cron.schedule('achievements-daily', '0 8,9 * * *', 'select public.achievements_daily()');

-- ─── Les droits ──────────────────────────────────────────────────────────
--
-- `revoke ... from public` ne suffit pas : Supabase accorde `execute` à
-- `anon` et `authenticated` par des privilèges par défaut.

revoke all on function public.achievements_guard() from public, anon, authenticated;
revoke all on function public.achievement_events(uuid) from public, anon, authenticated;
revoke all on function public.achievement_candidates(uuid) from public, anon, authenticated;
revoke all on function public.achievements_on_comment() from public, anon, authenticated;
revoke all on function public.achievement_catalogue() from public, anon, authenticated;
revoke all on function public.my_achievement_progress() from public, anon, authenticated;
revoke all on function public.award_achievement_to_all(text) from public, anon, authenticated;
revoke all on function public.register_push_token(text, text) from public, anon, authenticated;
revoke all on function public.achievements_push() from public, anon, authenticated;
revoke all on function public.achievements_daily(timestamptz, boolean) from public, anon, authenticated;

grant execute on function public.achievement_catalogue() to anon, authenticated;
grant execute on function public.my_achievement_progress() to authenticated;
grant execute on function public.register_push_token(text, text) to authenticated;
grant execute on function public.award_achievement_to_all(text) to service_role;

comment on function public.achievement_events(uuid) is
  'Chantier 42 (D6) : les évènements datés de chaque compteur d''un compte. '
  'Interne.';
comment on function public.achievement_candidates(uuid) is
  'Chantier 42 (D6) : les succès actifs que les données d''un compte '
  'méritent, datés du N-ième évènement de leur compteur. Interne.';
comment on function public.achievement_catalogue() is
  'Chantier 42 : le catalogue des succès, pour l''app et le site ; rien '
  'interrupteur éteint.';
comment on function public.my_achievement_progress() is
  'Chantier 42 : la valeur de chaque compteur pour le compte connecté.';
comment on function public.award_achievement_to_all(text) is
  'Chantier 42 (D4, D7) : accorde un succès actif à tous ceux qui le '
  'méritent, daté de leurs données, sans push. Back-office seulement.';
comment on function public.achievements_push() is
  'Chantier 42 (D2) : le push d''un succès qui vient d''être gagné.';
comment on function public.achievements_daily(timestamptz, boolean) is
  'Chantier 42 (D3) : chaque matin à 10 h à Paris, les succès d''ancienneté '
  'dus.';

-- ─── 8. Le rattrapage ────────────────────────────────────────────────────
--
-- Chaque succès actif, à tous ceux qui le méritent, en silence : les trois
-- nouveaux, et ce qui manquerait des huit. Au 7 décembre 2026, rien à poser
-- (§1.2 de la spécification).

select public.award_achievement_to_all(a.key)
from public.achievements a
where a.active
order by a.position;

notify pgrst, 'reload schema';

-- ─── Contrôle ────────────────────────────────────────────────────────────
-- Contre une pile locale à part, après application :
--
--   TARGET=… ANON_KEY=… SERVICE_KEY=… node apps/mobile/scripts/check-achievements.mjs
--
-- En production, en lecture seule : `apps/mobile/scripts/check-achievements.sql`.
