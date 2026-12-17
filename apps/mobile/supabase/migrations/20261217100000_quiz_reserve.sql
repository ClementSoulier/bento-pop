-- ─────────────────────────────────────────────────────────────────────────
-- La réserve de questions des quiz
-- ─────────────────────────────────────────────────────────────────────────
--
-- Chantier 57. Cf. `docs/UX-57-RESERVE-DE-QUESTIONS.md`, §3 et §5.
-- Base visée : « My Bento Pop » (projet mobile). Rejouable.
--
-- ⚠️ À jouer APRÈS l'envoi de la 2.5 aux stores et la migration du chantier 56.
--
-- ─── Ce que cette migration pose ─────────────────────────────────────────
--
--   1. deux fonctions de comparaison, pour que « Pokémon » et « pokemon »
--      ne fassent pas deux réponses différentes ;
--   2. `quiz_questions`, `quiz_tags` (rayons et angles), et les deux tables
--      qui relient une question à ses étiquettes et aux fiches du catalogue ;
--   3. un déclencheur sur `items` : deux fiches fusionnées, leurs questions
--      suivent la fiche gardée ;
--   4. l'écriture et la reprise, par le seul back-office ;
--   5. les nombres que lit la page « Quiz » du back-office.
--
-- ─── Fermée à l'app ──────────────────────────────────────────────────────
--
-- La bonne réponse est écrite en clair dans la table : aucun client de l'app
-- ne doit pouvoir la lire. Le chantier 58 ouvrira une seule porte, qui envoie
-- une question sans dire laquelle des quatre réponses est juste.
--
-- ─── Aucune question ici ─────────────────────────────────────────────────
--
-- Le dépôt est public : une question écrite ici donnerait sa réponse (D18).
--
-- ─── Compatible avec les versions publiées ───────────────────────────────
--
-- Aucune ne lit ces tables. Le déclencheur du §3 ne part qu'à la fusion de
-- deux fiches, un geste du back-office, et toute erreur y est avalée.
--
-- ─── Appliquée par ───────────────────────────────────────────────────────
--
-- L'éditeur SQL du projet, ou le MCP sur accord de Clément. Puis, en lecture
-- seule : `apps/mobile/scripts/check-quiz-reserve.sql`. Les comportements se
-- contrôlent en local : `apps/mobile/scripts/check-quiz-reserve-local.sql`.

-- ─── 1. Comparer deux textes ─────────────────────────────────────────────

-- Sans majuscules, sans accents, « œ » en deux lettres, espaces et apostrophes
-- unifiés. Sert aux contraintes : immuable, ce que `unaccent` n'est pas.
create or replace function public.quiz_norm(p_text text)
returns text
language sql
immutable
parallel safe
set search_path = ''
as $$
  select btrim(regexp_replace(
    replace(replace(lower(regexp_replace(
      normalize(translate(p_text, '’ʼ' || chr(160) || chr(8239), '''''  '), nfd),
      '[' || chr(768) || '-' || chr(879) || ']', '', 'g')), 'œ', 'oe'), 'æ', 'ae'),
    '\s+', ' ', 'g'));
$$;

-- Une bonne réponse et trois mauvaises, toutes différentes, aucune trop longue
-- (D1, D2). Faux, jamais nul, dès qu'il en manque une.
create or replace function public.quiz_answers_ok(p_good text, p_wrong text[])
returns boolean
language sql
immutable
parallel safe
set search_path = ''
as $$
  select coalesce(
    cardinality(p_wrong) = 3
    and (
      select bool_and(a.answer = btrim(a.answer)
                      and char_length(a.answer) between 1 and 40)
        and count(distinct public.quiz_norm(a.answer)) = 4
      from unnest(p_wrong || p_good) as a(answer)
    ), false);
$$;

-- ─── 2. Les tables ───────────────────────────────────────────────────────

create table if not exists public.quiz_questions (
  id uuid primary key default gen_random_uuid(),
  prompt text not null
    check (prompt = btrim(prompt) and char_length(prompt) between 5 and 300),
  -- À part du texte : l'écran les montre en grand (D3).
  emojis text
    check (emojis is null or (emojis = btrim(emojis) and char_length(emojis) between 1 and 60)),
  -- La bonne réponse a sa colonne, pour pouvoir envoyer une question sans la
  -- dire (D5). Nulle tant qu'une question reprise n'en a pas une seule.
  good text check (good is null or char_length(good) between 1 and 200),
  wrong text[] not null default '{}' check (cardinality(wrong) <= 3),
  -- La phrase d'après, facultative.
  note text check (note is null or (note = btrim(note) and char_length(note) between 1 and 300)),
  -- 1, un curieux trouve ; 2, il faut l'avoir vu ; 3, il faut l'avoir aimé (D6).
  level smallint check (level between 1 and 3),
  -- À vérifier, à trancher, prête, écartée (D12).
  status text not null default 'to_check'
    check (status in ('to_check', 'doubt', 'ready', 'discarded')),
  doubt_reason text
    check (doubt_reason in ('two_answers', 'not_found', 'sources_disagree',
                            'may_change', 'sensitive', 'reported')),
  doubt_note text
    check (doubt_note is null or (doubt_note = btrim(doubt_note) and char_length(doubt_note) between 1 and 500)),
  -- La version que propose la vérification. Nulle : elle propose d'écarter.
  proposal jsonb check (proposal is null or jsonb_typeof(proposal) = 'object'),
  -- Les pages ouvertes pour vérifier (D13). Jamais montrées aux membres.
  sources text[] not null default '{}',
  checked_at timestamptz,
  -- Relue par quelqu'un de l'équipe. Facultatif : une question vérifiée sort
  -- dans un quiz sans l'attendre (D21).
  reviewed_at timestamptz,
  -- Son compte au back-office, qui vit sur l'autre base : aucune adresse ici.
  reviewed_by uuid,
  origin text not null default 'team' check (origin in ('apc', 'pass', 'team')),
  -- Le numéro de la question dans la base d'origine : la reprise se rejoue
  -- sans rien ajouter, même après une correction.
  origin_ref text check (origin_ref is null or char_length(origin_ref) between 1 and 60),
  -- Change à chaque écriture : deux personnes qui tranchent la même question
  -- ne s'écrasent pas.
  revision integer not null default 1,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  -- Ce que parcourt la recherche du back-office : « pokemon » trouve « Pokémon ».
  search text not null generated always as (
    public.quiz_norm(prompt || ' ' || coalesce(good, '') || ' ' || coalesce(emojis, ''))
  ) stored,

  constraint quiz_sources_are_links check (
    cardinality(sources) = 0
    or (cardinality(sources) <= 5
        and array_to_string(sources, ' ', '') ~ '^https://[^ ]+( https://[^ ]+)*$')
  ),
  constraint quiz_doubt_has_reason check (status <> 'doubt' or doubt_reason is not null),
  -- Ce qui fait une question prête : rien de douteux, des textes à la bonne
  -- taille, quatre réponses, un niveau, et une vérification datée et sourcée.
  constraint quiz_ready_texts check (
    status <> 'ready' or (char_length(prompt) <= 120 and coalesce(char_length(note), 0) <= 160)
  ),
  constraint quiz_ready_answers check (status <> 'ready' or public.quiz_answers_ok(good, wrong)),
  constraint quiz_ready_checked check (
    status <> 'ready' or (checked_at is not null and cardinality(sources) >= 1 and level is not null)
  ),
  constraint quiz_ready_settled check (
    status <> 'ready' or (doubt_reason is null and doubt_note is null and proposal is null)
  ),
  -- Une relecture a une date et un nom, et ne vaut que pour une question prête.
  constraint quiz_review_is_ready check (
    (reviewed_at is null) = (reviewed_by is null) and (reviewed_at is null or status = 'ready')
  )
);

-- La file « À trancher » et les comptes par état.
create index if not exists quiz_questions_status on public.quiz_questions (status, created_at);

-- La reprise n'entre une question d'origine qu'une fois.
create unique index if not exists quiz_questions_origin
  on public.quiz_questions (origin, origin_ref) where origin_ref is not null;

-- La même question avec la même réponse n'existe pas deux fois. « Quel film se
-- cache derrière ces emojis ? » revient souvent : les emojis comptent.
create unique index if not exists quiz_questions_once
  on public.quiz_questions (
    public.quiz_norm(prompt), coalesce(emojis, ''), coalesce(public.quiz_norm(good), '')
  ) where status <> 'discarded';

create table if not exists public.quiz_tags (
  -- Immuable : les thèmes du 58 et la reprise le citent.
  key text primary key check (key ~ '^[a-z][a-z0-9_]{2,29}$'),
  -- Le rayon dit de quoi ça parle, l'angle sous quelle forme (D7, D8).
  kind text not null check (kind in ('shelf', 'angle')),
  label text not null check (label = btrim(label) and char_length(label) between 1 and 30),
  -- Une des sept teintes du garde-manger, pour un rayon.
  tint text check (tint in ('yolk', 'ume', 'thon', 'sakura', 'shiso', 'ramune', 'wasabi')),
  position smallint not null default 0,
  constraint quiz_shelf_has_tint check ((kind = 'shelf') = (tint is not null))
);

create table if not exists public.quiz_question_tags (
  question_id uuid not null references public.quiz_questions (id) on delete cascade,
  tag_key text not null references public.quiz_tags (key) on delete restrict,
  primary key (question_id, tag_key)
);

-- Dans l'autre sens : toutes les questions d'un rayon.
create index if not exists quiz_question_tags_tag
  on public.quiz_question_tags (tag_key, question_id);

create table if not exists public.quiz_question_items (
  question_id uuid not null references public.quiz_questions (id) on delete cascade,
  item_id uuid not null references public.items (id) on delete cascade,
  primary key (question_id, item_id)
);

-- Dans l'autre sens : le quiz d'une œuvre.
create index if not exists quiz_question_items_item
  on public.quiz_question_items (item_id, question_id);

insert into public.quiz_tags (key, kind, label, tint, position) values
  ('jeux_video',    'shelf', 'Jeux vidéo',       'yolk',   1),
  ('cinema',        'shelf', 'Cinéma',           'ume',    2),
  ('series_tele',   'shelf', 'Séries et télé',   'shiso',  3),
  ('manga_anime',   'shelf', 'Manga et animé',   'sakura', 4),
  ('musique',       'shelf', 'Musique',          'ramune', 5),
  ('livres_bd',     'shelf', 'Livres et BD',     'wasabi', 6),
  ('internet',      'shelf', 'Internet',         'thon',   7),
  ('emojis',        'angle', 'Emojis',           null,     1),
  ('resume',        'angle', 'Résumé absurde',   null,     2),
  ('qui_a_dit',     'angle', 'Qui a dit ?',      null,     3),
  ('annees_80_90',  'angle', 'Années 80 et 90',  null,     4),
  ('frissons',      'angle', 'Frissons',         null,     5),
  ('voix_francaises', 'angle', 'Voix françaises', null,    6),
  ('cosplay',       'angle', 'Cosplay',          null,     7)
on conflict (key) do nothing;

alter table public.quiz_questions enable row level security;
alter table public.quiz_tags enable row level security;
alter table public.quiz_question_tags enable row level security;
alter table public.quiz_question_items enable row level security;

-- Aucune politique, aucun droit (D19).
revoke all on public.quiz_questions from public, anon, authenticated;
revoke all on public.quiz_tags from public, anon, authenticated;
revoke all on public.quiz_question_tags from public, anon, authenticated;
revoke all on public.quiz_question_items from public, anon, authenticated;

grant select, insert, update, delete on public.quiz_questions to service_role;
grant select, insert, update, delete on public.quiz_tags to service_role;
grant select, insert, update, delete on public.quiz_question_tags to service_role;
grant select, insert, update, delete on public.quiz_question_items to service_role;

comment on table public.quiz_questions is
  'La réserve de questions des quiz. Fermée à l''app : la bonne réponse y est en '
  'clair. Cf. docs/UX-57-RESERVE-DE-QUESTIONS.md.';
comment on table public.quiz_tags is
  'Les rayons (de quoi ça parle) et les angles (sous quelle forme) des questions.';
comment on table public.quiz_question_tags is 'Les étiquettes d''une question. Un rayon au moins si elle est prête.';
comment on table public.quiz_question_items is
  'Les fiches du catalogue dont parle une question : le quiz d''une œuvre.';

-- ─── 3. La révision, et la fusion de deux fiches ─────────────────────────

create or replace function public.quiz_question_touch()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.revision := old.revision + 1;
  new.updated_at := now();
  return new;
end;
$$;

drop trigger if exists quiz_questions_touch on public.quiz_questions;
create trigger quiz_questions_touch
  before update on public.quiz_questions
  for each row execute function public.quiz_question_touch();

-- Un déclencheur plutôt qu'une ligne de plus dans `admin_merge_items` : cette
-- fonction a déjà été réécrite quatre fois, et une copie qui l'oublie perdrait
-- les quiz d'une œuvre sans que rien ne le dise.
create or replace function public.quiz_items_follow_merge()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.quiz_question_items (question_id, item_id)
  select l.question_id, new.merged_into_id
  from public.quiz_question_items l
  where l.item_id = new.id
  on conflict (question_id, item_id) do nothing;

  delete from public.quiz_question_items l where l.item_id = new.id;
  return null;
exception when others then
  -- La fusion passe avant tout (D10). Les liens restent sur l'ancienne fiche,
  -- et `check-quiz-reserve.sql` les compte.
  raise warning 'quiz_items_follow_merge: %', sqlerrm;
  return null;
end;
$$;

drop trigger if exists items_quiz_follow_merge on public.items;
create trigger items_quiz_follow_merge
  after update of merged_into_id on public.items
  for each row
  when (new.merged_into_id is not null and new.merged_into_id is distinct from old.merged_into_id)
  execute function public.quiz_items_follow_merge();

-- ─── 4. Écrire une question ──────────────────────────────────────────────

-- La seule porte d'écriture du back-office : créer, corriger, trancher,
-- écarter, reprendre. Question, étiquettes et œuvres vont ensemble ou pas du
-- tout.
--
--   p_id        nul pour une question neuve ;
--   p_revision  celle qu'on avait sous les yeux : si la question a bougé entre
--               temps, rien n'est écrit ;
--   p_content   nul pour ne changer que l'état ; sinon tout le contenu, une
--               clé absente vaut vide.
create or replace function public.admin_quiz_save(
  p_id uuid,
  p_revision integer,
  p_status text,
  p_content jsonb default null
)
returns jsonb
language plpgsql
volatile
set search_path = ''
as $$
declare
  v_id       uuid := p_id;
  v_question public.quiz_questions;
  v_tags     text[];
  v_items    uuid[];
begin
  if p_id is null then
    if p_content is null then
      raise exception 'quiz_question_empty' using errcode = '22023';
    end if;
    -- Emojis et bonne réponse dès l'insertion : ils disent si la question
    -- existe déjà.
    insert into public.quiz_questions (prompt, emojis, good, origin, origin_ref)
    values (p_content ->> 'prompt', p_content ->> 'emojis', p_content ->> 'good',
            coalesce(p_content ->> 'origin', 'team'), p_content ->> 'origin_ref')
    returning id into v_id;
  else
    select * into v_question from public.quiz_questions q where q.id = p_id for update;
    if not found then
      raise exception 'quiz_question_not_found' using errcode = 'P0002';
    end if;
    if v_question.revision is distinct from p_revision then
      -- Pas 40001, pourtant fait pour ça : l'API rejouerait l'appel toute seule.
      raise exception 'quiz_question_changed'
        using errcode = 'P0001', hint = 'La question a changé depuis qu''elle a été lue.';
    end if;
  end if;

  if p_content is not null then
    -- Les étiquettes et les œuvres d'abord : une question prête se contrôle
    -- une fois tout en place.
    v_tags := array(select distinct jsonb_array_elements_text(
      coalesce(nullif(p_content -> 'tags', 'null'::jsonb), '[]'::jsonb)));
    -- Une fiche fusionnée entre-temps mène à celle qui a été gardée.
    v_items := array(select distinct coalesce(i.merged_into_id, x.item_id::uuid)
      from jsonb_array_elements_text(
        coalesce(nullif(p_content -> 'items', 'null'::jsonb), '[]'::jsonb)) as x(item_id)
      left join public.items i on i.id = x.item_id::uuid);

    delete from public.quiz_question_tags t
    where t.question_id = v_id and t.tag_key <> all (v_tags);
    insert into public.quiz_question_tags (question_id, tag_key)
    select v_id, k from unnest(v_tags) as k
    on conflict (question_id, tag_key) do nothing;

    delete from public.quiz_question_items l
    where l.question_id = v_id and l.item_id <> all (v_items);
    insert into public.quiz_question_items (question_id, item_id)
    select v_id, k from unnest(v_items) as k
    on conflict (question_id, item_id) do nothing;
  end if;

  -- Une question prête a un rayon au moins (D7).
  if p_status = 'ready' and not exists (
    select 1 from public.quiz_question_tags t
    join public.quiz_tags g on g.key = t.tag_key
    where t.question_id = v_id and g.kind = 'shelf'
  ) then
    raise exception 'quiz_shelf_missing' using errcode = '23514';
  end if;

  update public.quiz_questions q
  set status = p_status,
      prompt = case when p_content is null then q.prompt else p_content ->> 'prompt' end,
      emojis = case when p_content is null then q.emojis else p_content ->> 'emojis' end,
      good   = case when p_content is null then q.good else p_content ->> 'good' end,
      wrong  = case when p_content is null then q.wrong else array(
                 select jsonb_array_elements_text(
                   coalesce(nullif(p_content -> 'wrong', 'null'::jsonb), '[]'::jsonb))) end,
      note   = case when p_content is null then q.note else p_content ->> 'note' end,
      level  = case when p_content is null then q.level else (p_content ->> 'level')::smallint end,
      sources = case when p_content is null then q.sources else array(
                 select jsonb_array_elements_text(
                   coalesce(nullif(p_content -> 'sources', 'null'::jsonb), '[]'::jsonb))) end,
      -- Prête ou à trancher : quelqu'un vient de la vérifier.
      checked_at = case when p_status in ('ready', 'doubt') then now() else q.checked_at end,
      -- Le doute s'efface avec la décision. Une question écartée garde le
      -- sien : il dit pourquoi.
      doubt_reason = case when p_status in ('ready', 'to_check') then null
                          when p_content is null then q.doubt_reason
                          else coalesce(p_content ->> 'doubt_reason', q.doubt_reason) end,
      doubt_note   = case when p_status in ('ready', 'to_check') then null
                          when p_content is null then q.doubt_note
                          else coalesce(p_content ->> 'doubt_note', q.doubt_note) end,
      proposal     = case when p_status <> 'doubt' then null
                          when p_content is null then q.proposal
                          else nullif(p_content -> 'proposal', 'null'::jsonb) end,
      -- Relue si quelqu'un de l'équipe l'enregistre prête. Toute autre
      -- écriture, celle de la passe comprise, la remet à relire.
      reviewed_by  = case when p_status = 'ready' then (p_content ->> 'reviewed_by')::uuid end,
      reviewed_at  = case when p_status = 'ready' and p_content ->> 'reviewed_by' is not null
                          then now() end
  where q.id = v_id
  returning q.* into v_question;

  return jsonb_build_object('id', v_question.id, 'revision', v_question.revision,
                            'status', v_question.status);
end;
$$;

-- « Ça me va » : la question ne change pas, on note qui l'a relue. Sans nom,
-- elle redevient à relire : c'est « Annuler ».
create or replace function public.admin_quiz_review(
  p_id uuid,
  p_revision integer,
  p_reviewer uuid default null
)
returns jsonb
language plpgsql
volatile
set search_path = ''
as $$
declare
  v_question public.quiz_questions;
begin
  select * into v_question from public.quiz_questions q where q.id = p_id for update;
  if not found then
    raise exception 'quiz_question_not_found' using errcode = 'P0002';
  end if;
  if v_question.revision is distinct from p_revision then
    raise exception 'quiz_question_changed'
      using errcode = 'P0001', hint = 'La question a changé depuis qu''elle a été lue.';
  end if;

  update public.quiz_questions q
  set reviewed_by = p_reviewer,
      reviewed_at = case when p_reviewer is not null then now() end
  where q.id = p_id
  returning q.* into v_question;

  return jsonb_build_object('id', v_question.id, 'revision', v_question.revision,
                            'status', v_question.status);
end;
$$;

-- La reprise : tout entre « à vérifier », ce qui est déjà là est laissé tel
-- quel. Rend le nombre de questions ajoutées ; rejouée, zéro.
create or replace function public.admin_quiz_import(p_questions jsonb)
returns integer
language plpgsql
volatile
set search_path = ''
as $$
declare
  v_row   jsonb;
  v_id    uuid;
  v_added integer := 0;
begin
  if jsonb_typeof(p_questions) is distinct from 'array' then
    raise exception 'quiz_import_not_a_list' using errcode = '22023';
  end if;

  for v_row in select * from jsonb_array_elements(p_questions) loop
    -- Sans numéro d'origine, la rejouer ajouterait les questions corrigées.
    if coalesce(v_row ->> 'origin_ref', '') = '' then
      raise exception 'quiz_import_without_ref' using errcode = '22023';
    end if;

    v_id := null;
    insert into public.quiz_questions (prompt, emojis, good, wrong, origin, origin_ref)
    values (
      v_row ->> 'prompt', v_row ->> 'emojis', v_row ->> 'good',
      array(select jsonb_array_elements_text(coalesce(nullif(v_row -> 'wrong', 'null'::jsonb), '[]'::jsonb))),
      'apc', v_row ->> 'origin_ref'
    )
    on conflict do nothing
    returning id into v_id;

    if v_id is null then
      continue;
    end if;
    v_added := v_added + 1;

    insert into public.quiz_question_tags (question_id, tag_key)
    select distinct v_id, t
    from jsonb_array_elements_text(coalesce(nullif(v_row -> 'tags', 'null'::jsonb), '[]'::jsonb)) as t;
  end loop;

  return v_added;
end;
$$;

-- ─── 5. Les nombres de la page « Quiz » ──────────────────────────────────

-- Des totaux, aucun membre. Les œuvres : celles qui ont déjà une question, et
-- les trente plus mises dans les bentos, pour voir ce qui manque avant qu'un
-- quiz s'ouvre (R29). Ni les lieux, ni les plats, ni les activités.
create or replace function public.admin_quiz_figures()
returns jsonb
language sql
stable
set search_path = ''
as $$
  with placed as (
    select bi.item_id, count(distinct b.user_id)::integer as members
    from public.bento_items bi
    join public.bentos b on b.id = bi.bento_id
    join public.users u on u.id = b.user_id and u.kind = 'member'
    join public.items i on i.id = bi.item_id and i.status = 'validated'
    join public.item_types t on t.id = i.type_id and t.key not in ('place', 'dish', 'activity')
    group by bi.item_id
  ),
  linked as (
    select l.item_id,
           count(*) filter (where q.status = 'ready')::integer as ready,
           count(*) filter (where q.status in ('to_check', 'doubt'))::integer as waiting
    from public.quiz_question_items l
    join public.quiz_questions q on q.id = l.question_id
    where q.status <> 'discarded'
    group by l.item_id
  ),
  wanted as (
    select p.item_id from placed p order by p.members desc, p.item_id limit 30
  ),
  works as (
    select i.id, i.title, i.subtitle, t.label_fr as type_label, i.status::text as status,
           coalesce(p.members, 0) as members,
           coalesce(l.ready, 0) as ready, coalesce(l.waiting, 0) as waiting
    from (select item_id from linked union select item_id from wanted) as w
    join public.items i on i.id = w.item_id
    join public.item_types t on t.id = i.type_id
    left join placed p on p.item_id = i.id
    left join linked l on l.item_id = i.id
  ),
  tags as (
    select g.key, g.kind, g.label, g.tint, g.position,
           count(q.id) filter (where q.status = 'ready')::integer as ready,
           count(q.id) filter (where q.status in ('to_check', 'doubt'))::integer as waiting,
           count(q.id) filter (where q.status = 'ready' and q.reviewed_at is null)::integer as to_review
    from public.quiz_tags g
    left join public.quiz_question_tags l on l.tag_key = g.key
    left join public.quiz_questions q on q.id = l.question_id
    group by g.key
  )
  select jsonb_build_object(
    'statuses', (
      select jsonb_object_agg(s.status, (select count(*) from public.quiz_questions q where q.status = s.status))
      from unnest(array['to_check', 'doubt', 'ready', 'discarded']) as s(status)
    ),
    -- Prêtes, et que personne de l'équipe n'a encore relues.
    'to_review', (
      select count(*) from public.quiz_questions q where q.status = 'ready' and q.reviewed_at is null
    ),
    'levels', (
      select jsonb_object_agg(v.level::text, (
        select count(*) from public.quiz_questions q where q.status = 'ready' and q.level = v.level))
      from generate_series(1, 3) as v(level)
    ),
    'tags', (select jsonb_agg(to_jsonb(g) order by g.kind desc, g.position) from tags g),
    'works', (
      select coalesce(jsonb_agg(to_jsonb(w) order by w.members desc, w.ready desc, w.title), '[]'::jsonb)
      from works w
    )
  );
$$;

-- ─── 6. Les droits des fonctions ─────────────────────────────────────────

revoke all on function public.quiz_norm(text) from public, anon, authenticated;
revoke all on function public.quiz_answers_ok(text, text[]) from public, anon, authenticated;
revoke all on function public.quiz_question_touch() from public, anon, authenticated;
revoke all on function public.quiz_items_follow_merge() from public, anon, authenticated;
revoke all on function public.admin_quiz_save(uuid, integer, text, jsonb) from public, anon, authenticated;
revoke all on function public.admin_quiz_review(uuid, integer, uuid) from public, anon, authenticated;
revoke all on function public.admin_quiz_import(jsonb) from public, anon, authenticated;
revoke all on function public.admin_quiz_figures() from public, anon, authenticated;

-- Les deux premières servent aux contraintes : qui écrit doit pouvoir les
-- appeler.
grant execute on function public.quiz_norm(text) to service_role;
grant execute on function public.quiz_answers_ok(text, text[]) to service_role;
grant execute on function public.admin_quiz_save(uuid, integer, text, jsonb) to service_role;
grant execute on function public.admin_quiz_review(uuid, integer, uuid) to service_role;
grant execute on function public.admin_quiz_import(jsonb) to service_role;
grant execute on function public.admin_quiz_figures() to service_role;

comment on function public.quiz_norm(text) is
  'Un texte sans majuscules ni accents, pour comparer deux réponses.';
comment on function public.quiz_answers_ok(text, text[]) is
  'Vrai si les quatre réponses existent, sont différentes et tiennent à l''écran.';
comment on function public.admin_quiz_save(uuid, integer, text, jsonb) is
  'Crée, corrige, tranche ou écarte une question, ses étiquettes et ses œuvres. '
  'Refuse si elle a changé depuis la lecture.';
comment on function public.admin_quiz_review(uuid, integer, uuid) is
  'Note qui a relu une question prête, sans la changer ; sans nom, elle redevient à relire.';
comment on function public.admin_quiz_import(jsonb) is
  'Reprend des questions d''une base d''origine, à vérifier. Rejouable.';
comment on function public.admin_quiz_figures() is
  'Les totaux de la page « Quiz » du back-office, sans aucun membre.';
