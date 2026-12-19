-- ─────────────────────────────────────────────────────────────────────────
-- Le cosplay dans son thème
-- ─────────────────────────────────────────────────────────────────────────
--
-- Retour d'un joueur, le 18/12/2026 : des questions de couture sortaient sous
-- l'étiquette « Manga et animé ». Une question prête a toujours un rayon (D7),
-- et aucun ne convient à l'atelier d'un cosplayeur : ces questions ont reçu
-- `manga_anime` faute de mieux. Le quiz du jour et les étapes de Manga et
-- animé pouvaient donc les tirer.
--
-- Base visée : « My Bento Pop » (projet mobile). Rejouable.
--
-- ⚠️ À jouer APRÈS celle du chantier 65 (20261220100000), dont elle reprend
-- `quiz_pick` et `quiz_step_pick`.
--
-- ─── Ce que cette migration pose ─────────────────────────────────────────
--
--   1. `quiz_tags.apart` : les questions d'une étiquette à part ne sortent que
--      dans son thème. Seul `cosplay` l'est ;
--   2. le quiz du jour et le remplissage d'une étape les laissent de côté ;
--   3. les quiz du jour déjà composés, que personne n'a commencés, perdent
--      les leurs.
--
-- Les étapes de Manga et animé n'en ont plus depuis le 19/12/2026 (correction
-- des données, faite à part). Le quiz d'une œuvre et celui d'un bento suivent
-- les fiches, pas les rayons : ils ne changent pas. Le back-office peut
-- toujours en poser une à la main dans une étape : c'est un choix de personne.
--
-- ─── Compatible avec les versions publiées ───────────────────────────────
--
-- Rien ne change dans ce que l'app reçoit.
--
-- ─── Appliquée par ───────────────────────────────────────────────────────
--
-- Le MCP, sur accord de Clément. Les comportements se contrôlent en local :
-- `apps/mobile/scripts/check-quiz-local.sql`, §10.

-- ─── 1. Une étiquette à part ─────────────────────────────────────────────

alter table public.quiz_tags
  add column if not exists apart boolean not null default false;

comment on column public.quiz_tags.apart is
  'Ses questions ne sortent que dans son thème : ni le quiz du jour ni les étapes d''un autre thème ne les tirent.';

update public.quiz_tags set apart = true where key = 'cosplay' and not apart;

-- Vrai si la question porte une étiquette à part autre que `p_tag`.
create or replace function public.quiz_kept_apart(p_question uuid, p_tag text)
returns boolean
language sql
stable
set search_path = ''
as $$
  select exists (
    select 1
    from public.quiz_question_tags l
    join public.quiz_tags g on g.key = l.tag_key
    where l.question_id = p_question and g.apart and g.key is distinct from p_tag
  );
$$;

-- ─── 2. Les tirages ──────────────────────────────────────────────────────

-- Reprise du 65 : une question à part ne remplit que les étapes de son thème.
create or replace function public.quiz_step_pick(
  p_theme text, p_level integer, p_taken uuid[], p_first uuid[] default '{}'
)
returns uuid
language sql
volatile
set search_path = ''
as $$
  with taken as (
    select array(select public.quiz_norm(q.good) from public.quiz_questions q
                 where q.id = any (p_taken) and q.good is not null) as goods,
           array(select i.item_id from public.quiz_question_items i
                 where i.question_id = any (p_taken)
                 group by i.item_id having count(*) >= 2) as items
  )
  select q.id
  from public.quiz_questions q
  join public.quiz_question_tags l on l.question_id = q.id and l.tag_key = p_theme
  cross join taken t
  where q.status = 'ready' and q.level = p_level and q.id <> all (p_taken)
    and not exists (select 1 from public.quiz_steps s where q.id = any (s.question_ids))
    and not public.quiz_kept_apart(q.id, p_theme)
  order by
    q.id <> all (p_first),
    public.quiz_norm(q.good) = any (t.goods)
      or exists (select 1 from public.quiz_question_items i
                 where i.question_id = q.id and i.item_id = any (t.items)),
    (select count(*) from public.quiz_question_tags o where o.question_id = q.id),
    random()
  limit 1;
$$;

-- Reprise du 65. Le quiz du jour ne demande jamais une étiquette à part : il
-- n'en tire donc aucune. C'est le seul refus ferme ; le reste se relâche
-- comme avant, de la droite vers la gauche.
create or replace function public.quiz_pick(p_tag text, p_level integer, p_day date, p_taken uuid[])
returns uuid
language sql
volatile
set search_path = ''
as $$
  with used as (
    select x.id, min(abs(d.day - p_day)) as gap
    from public.quiz_days d
    cross join unnest(d.question_ids) as x(id)
    where d.day <> p_day
    group by x.id
  ),
  in_steps as (
    select distinct x.id
    from public.quiz_steps_ranked() s
    cross join unnest(s.question_ids) as x(id)
    where s.at < (p_day + 16)::timestamp at time zone 'Europe/Paris'
  ),
  taken as (
    select array(select public.quiz_norm(q.good) from public.quiz_questions q
                 where q.id = any (p_taken) and q.good is not null) as goods,
           array(select l.item_id from public.quiz_question_items l
                 where l.question_id = any (p_taken)) as items
  )
  select q.id
  from public.quiz_questions q
  cross join taken t
  left join used u on u.id = q.id
  left join in_steps i on i.id = q.id
  where q.status = 'ready' and q.id <> all (p_taken)
    and not public.quiz_kept_apart(q.id, p_tag)
  order by
    not exists (select 1 from public.quiz_question_tags l
                where l.question_id = q.id and l.tag_key = p_tag),
    coalesce(u.gap < 60, false),
    public.quiz_norm(q.good) = any (t.goods)
      or exists (select 1 from public.quiz_question_items l
                 where l.question_id = q.id and l.item_id = any (t.items)),
    q.level <> p_level,
    i.id is not null,
    u.gap desc nulls first,
    random()
  limit 1;
$$;

-- ─── 3. Les quiz du jour déjà composés ───────────────────────────────────

-- Seulement ceux que personne n'a commencés : une partie en cours garde ses
-- questions. La remplaçante prend la place, le rayon et le niveau.
do $$
declare
  v_day     record;
  v_ids     uuid[];
  v_shelves text[];
  v_row     record;
  v_new     uuid;
begin
  perform pg_advisory_xact_lock(hashtext('public.quiz_days'));
  for v_day in
    select d.day, d.question_ids from public.quiz_days d
    where d.day >= public.quiz_today()
      and not exists (select 1 from public.quiz_runs r where r.kind = 'daily' and r.day = d.day)
      and exists (select 1 from unnest(d.question_ids) as x(id)
                  where public.quiz_kept_apart(x.id, null))
    order by d.day
    for update
  loop
    v_ids := v_day.question_ids;
    v_shelves := public.quiz_shelves(v_ids);
    for v_row in
      select x.pos, q.level
      from unnest(v_ids) with ordinality as x(id, pos)
      join public.quiz_questions q on q.id = x.id
      where public.quiz_kept_apart(x.id, null)
      order by x.pos
    loop
      v_new := public.quiz_pick(v_shelves[v_row.pos], v_row.level, v_day.day, v_ids);
      if v_new is not null then
        v_ids[v_row.pos] := v_new;
      end if;
    end loop;
    update public.quiz_days d
    set question_ids = v_ids, revision = d.revision + 1, updated_at = now()
    where d.day = v_day.day and d.question_ids <> v_ids;
  end loop;
end $$;

-- ─── 4. Les droits ───────────────────────────────────────────────────────

revoke all on function public.quiz_kept_apart(uuid, text) from public, anon, authenticated, service_role;

comment on function public.quiz_kept_apart(uuid, text) is
  'Vrai si la question porte une étiquette à part (cosplay) autre que celle demandée.';

notify pgrst, 'reload schema';
