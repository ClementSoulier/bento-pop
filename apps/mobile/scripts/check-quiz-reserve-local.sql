-- Contrôles « la réserve de questions », chantier 57, lot 1.
--
-- À rejouer sur le Supabase LOCAL après avoir appliqué les migrations du
-- dépôt. Tout se passe dans une transaction annulée à la fin : le script ne
-- laisse rien derrière lui et peut se relancer autant de fois qu'on veut.
--
--   docker exec -i supabase_db_bento-pop-mobile \
--     psql -U postgres -d postgres -q < apps/mobile/scripts/check-quiz-reserve-local.sql
--
-- Chaque ligne « ok » est un comportement tenu, chaque « KO » un défaut. Le
-- décompte final doit annoncer zéro manqué. Pour la production, en lecture
-- seule : `check-quiz-reserve.sql`.
--
-- Les questions d'essai sont inventées : le dépôt est public (D18).
--
-- Ce que ces contrôles gardent, §3 et §8 de la spécification :
--
--   1. deux textes qui ne diffèrent que par la casse, un accent ou une
--      apostrophe sont le même ;
--   2. une question prête a quatre réponses différentes, des textes à la
--      bonne taille, un niveau, un rayon, une source et une date (D1, D2, D12,
--      D13) ; une question à vérifier peut être incomplète ;
--   3. une douteuse dit pourquoi, et sa décision efface le doute (D14) ;
--   4. la même question n'entre pas deux fois, sauf si la première est écartée ;
--   5. trancher une question qui a changé est refusé, et rien n'est écrit ;
--   6. un refus au milieu ne laisse ni étiquette ni œuvre derrière lui ;
--   7. la reprise se rejoue sans rien ajouter, même après correction ;
--   8. deux fiches fusionnées, leurs questions suivent, sans doublon ; un
--      rattachement en échec n'empêche pas la fusion (D10) ;
--   9. les nombres de la page ;
--  10. aucun client de l'app ne lit les tables ni n'appelle les fonctions, et
--      le back-office, lui, peut tout faire (D19) ;
--  11. une relecture a un nom et une date, ne change pas la question, et tombe
--      dès que la passe la réécrit (D21).

begin;

-- ─── Outils du contrôle ──────────────────────────────────────────────────

create temp table tally (ok boolean) on commit drop;
grant all on tally to service_role, authenticated, anon;

create function pg_temp.expect(p_label text, p_ok boolean, p_detail text default null)
returns void language plpgsql as $$
begin
  insert into pg_temp.tally values (coalesce(p_ok, false));
  if coalesce(p_ok, false) then
    raise notice 'ok  %', p_label;
  else
    raise warning 'KO  %  →  %', p_label, coalesce(p_detail, '');
  end if;
end $$;

-- Ce que répond une instruction : 'passe', ou l'erreur. Une contrainte rend
-- son nom, que le back-office traduira.
create function pg_temp.attempt(p_sql text) returns text language plpgsql as $$
declare
  v_constraint text;
begin
  execute p_sql;
  return 'passe';
exception when others then
  get stacked diagnostics v_constraint = constraint_name;
  return coalesce(nullif(v_constraint, ''), sqlerrm);
end $$;

-- Une question complète et juste, que chaque contrôle abîme d'une seule façon.
create function pg_temp.q(p_change jsonb default '{}') returns jsonb language sql as $$
  select jsonb_build_object(
    'prompt', 'Quelle est la couleur du cheval blanc ' || md5(random()::text) || ' ?',
    'good', 'Blanc', 'wrong', jsonb_build_array('Noir', 'Gris', 'Alezan'),
    'note', 'La réponse était dans la question.', 'level', 1,
    'sources', jsonb_build_array('https://exemple.test/cheval'),
    'tags', jsonb_build_array('cinema')
  ) || p_change;
$$;

create function pg_temp.save(p_status text, p_change jsonb default '{}') returns text language sql as $$
  select pg_temp.attempt(format('select public.admin_quiz_save(null, null, %L, %L::jsonb)',
                                p_status, pg_temp.q(p_change)));
$$;

create function pg_temp.new(p_status text, p_change jsonb default '{}') returns uuid language sql as $$
  select (public.admin_quiz_save(null, null, p_status, pg_temp.q(p_change)) ->> 'id')::uuid;
$$;

create function pg_temp.rev(p_id uuid) returns int language sql as $$
  select q.revision from public.quiz_questions q where q.id = p_id;
$$;

-- Une fiche du catalogue, déjà validée.
create function pg_temp.item(p_title text, p_type text default 'series') returns uuid language sql as $$
  insert into public.items (title, type_id, external_source, status)
  select p_title, t.id, 'admin', 'validated' from public.item_types t where t.key = p_type
  returning id;
$$;

-- ─── 1. Comparer deux textes ─────────────────────────────────────────────

do $$
begin
  perform pg_temp.expect('casse et accents ne font pas deux réponses',
    public.quiz_norm('Pokémon') = public.quiz_norm('POKEMON'));
  perform pg_temp.expect('apostrophe courbe ou droite, espace insécable ou non',
    public.quiz_norm('L’Œuvre' || chr(160) || 'au noir') = public.quiz_norm('l''oeuvre au  noir '));
  perform pg_temp.expect('deux titres différents restent différents',
    public.quiz_norm('Alien') <> public.quiz_norm('Aliens'));
  perform pg_temp.expect('un texte en japonais ne s''efface pas',
    public.quiz_norm('千と千尋') = '千と千尋', public.quiz_norm('千と千尋'));
end $$;

do $$
declare
  v_id uuid := pg_temp.new('to_check', '{"prompt": "Où vit Pikachu ?", "good": "À Kantô", "emojis": "⚡🐭"}');
  v    text;
begin
  select q.search into v from public.quiz_questions q where q.id = v_id;
  perform pg_temp.expect('la recherche lit la question, la réponse et les emojis, sans accents',
    v = 'ou vit pikachu ? a kanto ⚡🐭', v);
  perform public.admin_quiz_save(v_id, pg_temp.rev(v_id), 'to_check', pg_temp.q('{"prompt": "Où vit Évoli ?", "good": null}'));
  perform pg_temp.expect('et suit une correction',
    (select q.search = 'ou vit evoli ?' from public.quiz_questions q where q.id = v_id));
end $$;

-- ─── 2. Ce qui fait une question prête ───────────────────────────────────

do $$
declare
  v text;
begin
  perform pg_temp.expect('une question complète devient prête', pg_temp.save('ready') = 'passe', pg_temp.save('ready'));
  v := pg_temp.save('ready', '{"wrong": ["Noir", "Gris"]}');
  perform pg_temp.expect('trois réponses : refusée', v = 'quiz_ready_answers', v);
  v := pg_temp.save('ready', '{"wrong": ["Noir", "Gris", "Alezan", "Pie"]}');
  perform pg_temp.expect('cinq réponses : refusée', v <> 'passe', v);
  perform pg_temp.expect('quatre mauvaises dont deux pareilles ne font pas le compte',
    not public.quiz_answers_ok('Blanc', array['Noir', 'Gris', 'Alezan', 'Alezan']));
  perform pg_temp.expect('une réponse absente ne fait pas le compte',
    not public.quiz_answers_ok('Blanc', array['Noir', 'Gris', null]));
  v := pg_temp.save('ready', '{"wrong": ["Noir", "BLANC", "Gris"]}');
  perform pg_temp.expect('la bonne réponse aussi parmi les mauvaises : refusée', v = 'quiz_ready_answers', v);
  v := pg_temp.save('ready', '{"wrong": ["Azuré", "azure", "Gris"]}');
  perform pg_temp.expect('deux mauvaises identiques à un accent près : refusée', v = 'quiz_ready_answers', v);
  v := pg_temp.save('ready', '{"good": null}');
  perform pg_temp.expect('sans bonne réponse : refusée', v = 'quiz_ready_answers', v);
  v := pg_temp.save('ready', '{"wrong": ["Noir", "", "Gris"]}');
  perform pg_temp.expect('une réponse vide : refusée', v = 'quiz_ready_answers', v);
  v := pg_temp.save('ready', jsonb_build_object('good', repeat('a', 41)));
  perform pg_temp.expect('une réponse de 41 signes : refusée', v = 'quiz_ready_answers', v);
  v := pg_temp.save('ready', jsonb_build_object('good', repeat('a', 40)));
  perform pg_temp.expect('une réponse de 40 signes : acceptée', v = 'passe', v);
  v := pg_temp.save('ready', jsonb_build_object('prompt', repeat('a', 121)));
  perform pg_temp.expect('une question de 121 signes : refusée', v = 'quiz_ready_texts', v);
  v := pg_temp.save('ready', jsonb_build_object('prompt', repeat('b', 120)));
  perform pg_temp.expect('une question de 120 signes : acceptée', v = 'passe', v);
  v := pg_temp.save('ready', jsonb_build_object('note', repeat('a', 161)));
  perform pg_temp.expect('une phrase de 161 signes : refusée', v = 'quiz_ready_texts', v);
  v := pg_temp.save('ready', '{"note": null}');
  perform pg_temp.expect('sans phrase : acceptée', v = 'passe', v);
  v := pg_temp.save('ready', '{"sources": []}');
  perform pg_temp.expect('sans source : refusée', v = 'quiz_ready_checked', v);
  v := pg_temp.save('ready', '{"sources": ["Wikipédia"]}');
  perform pg_temp.expect('une source qui n''est pas une adresse : refusée', v = 'quiz_sources_are_links', v);
  v := pg_temp.save('ready', '{"level": null}');
  perform pg_temp.expect('sans niveau : refusée', v = 'quiz_ready_checked', v);
  v := pg_temp.save('ready', '{"tags": []}');
  perform pg_temp.expect('sans étiquette : refusée', v = 'quiz_shelf_missing', v);
  v := pg_temp.save('ready', '{"tags": ["emojis"]}');
  perform pg_temp.expect('un angle sans rayon : refusée', v = 'quiz_shelf_missing', v);
  v := pg_temp.save('ready', '{"tags": ["cinema", "series_tele", "emojis"]}');
  perform pg_temp.expect('deux rayons et un angle : acceptée', v = 'passe', v);
  v := pg_temp.save('ready', '{"tags": ["cuisine"]}');
  perform pg_temp.expect('une étiquette inconnue : refusée', v = 'quiz_question_tags_tag_key_fkey', v);

  perform pg_temp.expect('elle porte la date de sa vérification',
    (select bool_and(q.checked_at is not null) from public.quiz_questions q where q.status = 'ready'));
  v := pg_temp.attempt(format('update public.quiz_questions set checked_at = null where id = %L', pg_temp.new('ready')));
  perform pg_temp.expect('prête sans date de vérification : refusée', v = 'quiz_ready_checked', v);

  v := pg_temp.save('to_check', '{"good": null, "wrong": [], "level": null, "sources": [], "tags": []}');
  perform pg_temp.expect('à vérifier : une question incomplète entre', v = 'passe', v);
end $$;

-- ─── 3. Le doute ─────────────────────────────────────────────────────────

do $$
declare
  v    text;
  v_id uuid;
  v_q  public.quiz_questions;
begin
  v := pg_temp.save('doubt');
  perform pg_temp.expect('douteuse sans raison : refusée', v = 'quiz_doubt_has_reason', v);
  v := pg_temp.save('doubt', '{"doubt_reason": "bof"}');
  perform pg_temp.expect('raison inconnue : refusée', v <> 'passe', v);

  v_id := pg_temp.new('doubt', '{"doubt_reason": "two_answers", "doubt_note": "Deux robes se défendent.",
                                 "proposal": {"prompt": "Quelle robe ?"}}');
  perform pg_temp.expect('douteuse avec sa raison et une proposition : acceptée', v_id is not null);
  -- Sans rien d'autre à écrire : la version d'origine est gardée telle quelle.
  perform public.admin_quiz_save(v_id, pg_temp.rev(v_id), 'ready');
  select * into v_q from public.quiz_questions q where q.id = v_id;
  perform pg_temp.expect('prête, elle ne garde ni raison, ni mot, ni proposition',
    v_q.doubt_reason is null and v_q.doubt_note is null and v_q.proposal is null and v_q.good = 'Blanc');

  v_id := pg_temp.new('doubt', '{"doubt_reason": "sensitive", "doubt_note": "Trop cru."}');
  perform public.admin_quiz_save(v_id, pg_temp.rev(v_id), 'discarded');
  select * into v_q from public.quiz_questions q where q.id = v_id;
  perform pg_temp.expect('écartée, elle garde la raison', v_q.doubt_reason = 'sensitive' and v_q.doubt_note = 'Trop cru.');

  perform public.admin_quiz_save(v_id, pg_temp.rev(v_id), 'to_check');
  select * into v_q from public.quiz_questions q where q.id = v_id;
  perform pg_temp.expect('reprise, elle repart sans doute', v_q.status = 'to_check' and v_q.doubt_reason is null);

  v := pg_temp.attempt(format($x$update public.quiz_questions set doubt_reason = 'reported' where id = %L$x$,
                              pg_temp.new('ready')));
  perform pg_temp.expect('prête et douteuse à la fois : refusée', v = 'quiz_ready_settled', v);
end $$;

-- ─── 4. Une seule fois ───────────────────────────────────────────────────

do $$
declare
  v    text;
  v_id uuid;
begin
  v_id := pg_temp.new('ready', '{"prompt": "Qui a peint le plafond ?", "good": "Michel-Ange"}');
  v := pg_temp.save('to_check', '{"prompt": "qui a peint le  PLAFOND ?", "good": "michel-ange"}');
  perform pg_temp.expect('la même question, la même réponse : refusée', v = 'quiz_questions_once', v);
  v := pg_temp.save('to_check', '{"prompt": "Qui a peint le plafond ?", "good": "Raphaël"}');
  perform pg_temp.expect('la même question, une autre réponse : acceptée', v = 'passe', v);

  perform public.admin_quiz_save(v_id, pg_temp.rev(v_id), 'discarded');
  v := pg_temp.save('ready', '{"prompt": "Qui a peint le plafond ?", "good": "Michel-Ange"}');
  perform pg_temp.expect('la première écartée, la seconde entre', v = 'passe', v);

  perform pg_temp.new('ready', '{"prompt": "Quel film ?", "emojis": "🐑🌙", "good": "Un"}');
  v := pg_temp.save('ready', '{"prompt": "Quel film ?", "emojis": "🐓🌙", "good": "Un"}');
  perform pg_temp.expect('mêmes mots, autres emojis : acceptée', v = 'passe', v);
  -- Une question sans réponse ni emojis ne gêne pas celles qui en ont.
  perform pg_temp.new('to_check', '{"prompt": "Quel film ?", "good": null, "wrong": []}');
  v := pg_temp.save('ready', '{"prompt": "Quel film ?", "emojis": "🐄🌙", "good": "Deux"}');
  perform pg_temp.expect('une incomplète aux mêmes mots ne bloque rien', v = 'passe', v);
end $$;

-- ─── 5 et 6. Deux personnes, et un refus au milieu ───────────────────────

do $$
declare
  v       text;
  v_id    uuid := pg_temp.new('ready', '{"tags": ["cinema"]}');
  v_first int := pg_temp.rev(v_id);
  v_work  uuid := pg_temp.item('Une série d''essai');
  v_next  uuid := pg_temp.item('Une autre série d''essai');
begin
  perform public.admin_quiz_save(v_id, v_first, 'ready', pg_temp.q('{"good": "Immaculé"}'));
  perform pg_temp.expect('chaque écriture change la révision', pg_temp.rev(v_id) > v_first);
  v := pg_temp.attempt(format('select public.admin_quiz_save(%L, %s, ''discarded'')', v_id, v_first));
  perform pg_temp.expect('trancher une version dépassée : refusé', v = 'quiz_question_changed', v);
  perform pg_temp.expect('et rien n''est écrit',
    (select q.status = 'ready' and q.good = 'Immaculé' from public.quiz_questions q where q.id = v_id));
  v := pg_temp.attempt(format('select public.admin_quiz_save(%L, null, ''discarded'')', v_id));
  perform pg_temp.expect('sans dire quelle version : refusé', v = 'quiz_question_changed', v);
  v := pg_temp.attempt(format('select public.admin_quiz_save(%L, 1, ''ready'')', gen_random_uuid()));
  perform pg_temp.expect('une question disparue : refusé', v = 'quiz_question_not_found', v);
  v := pg_temp.attempt('select public.admin_quiz_save(null, null, ''to_check'')');
  perform pg_temp.expect('une question neuve et vide : refusée', v = 'quiz_question_empty', v);

  v := pg_temp.attempt(format('select public.admin_quiz_save(%L, %s, ''ready'', %L::jsonb)', v_id, pg_temp.rev(v_id),
         pg_temp.q(jsonb_build_object('tags', jsonb_build_array('musique'), 'items', jsonb_build_array(v_work),
                                      'sources', '[]'::jsonb))));
  perform pg_temp.expect('un refus ne laisse ni étiquette ni œuvre',
    v = 'quiz_ready_checked'
    and (select array_agg(t.tag_key) = array['cinema'] from public.quiz_question_tags t where t.question_id = v_id)
    and not exists (select 1 from public.quiz_question_items l where l.question_id = v_id), v);

  perform public.admin_quiz_save(v_id, pg_temp.rev(v_id), 'ready',
    pg_temp.q(jsonb_build_object('tags', jsonb_build_array('musique', 'musique', 'series_tele'),
                                 'items', jsonb_build_array(v_work, v_work))));
  perform pg_temp.expect('étiquettes et œuvres sont remplacées, sans doublon',
    (select array_agg(t.tag_key order by t.tag_key) = array['musique', 'series_tele']
     from public.quiz_question_tags t where t.question_id = v_id)
    and (select count(*) = 1 from public.quiz_question_items l where l.question_id = v_id and l.item_id = v_work));

  perform public.admin_quiz_save(v_id, pg_temp.rev(v_id), 'ready',
    pg_temp.q(jsonb_build_object('tags', jsonb_build_array('musique', 'series_tele'), 'items', jsonb_build_array(v_next))));
  perform pg_temp.expect('une œuvre retirée ne reste pas',
    (select array_agg(l.item_id) = array[v_next] from public.quiz_question_items l where l.question_id = v_id));

  perform public.admin_quiz_save(v_id, pg_temp.rev(v_id), 'discarded');
  perform pg_temp.expect('changer l''état seul ne touche ni au texte ni au rangement',
    (select q.note is not null and q.good = 'Blanc' and cardinality(q.wrong) = 3
     from public.quiz_questions q where q.id = v_id)
    and (select count(*) = 2 from public.quiz_question_tags t where t.question_id = v_id));
end $$;

-- ─── 7. La reprise ───────────────────────────────────────────────────────

do $$
declare
  v     text;
  v_lot jsonb := '[
    {"origin_ref": "essai-1", "prompt": "Première reprise ?", "good": "Oui", "wrong": ["Non", "Si", "Bof"], "tags": ["cinema", "emojis", "cinema"]},
    {"origin_ref": "essai-2", "prompt": "Deuxième reprise ?", "good": "Oui"},
    {"origin_ref": "essai-3", "prompt": "deuxieme  reprise ?", "good": "OUI"}
  ]';
  v_id  uuid;
begin
  perform pg_temp.expect('la reprise ajoute les neuves, pas les doublons', public.admin_quiz_import(v_lot) = 2);
  perform pg_temp.expect('tout entre à vérifier, avec ses étiquettes',
    (select bool_and(q.status = 'to_check' and q.origin = 'apc' and q.checked_at is null)
     from public.quiz_questions q where q.origin_ref like 'essai-%')
    and (select count(*) = 2 from public.quiz_question_tags t join public.quiz_questions q on q.id = t.question_id
         where q.origin_ref = 'essai-1'));
  perform pg_temp.expect('rejouée, elle n''ajoute rien', public.admin_quiz_import(v_lot) = 0);

  select q.id into v_id from public.quiz_questions q where q.origin_ref = 'essai-1';
  perform public.admin_quiz_save(v_id, pg_temp.rev(v_id), 'ready', pg_temp.q('{"prompt": "Reprise corrigée ?"}'));
  perform pg_temp.expect('une question corrigée n''est ni reprise ni écrasée',
    public.admin_quiz_import(v_lot) = 0
    and (select q.prompt = 'Reprise corrigée ?' and q.status = 'ready' from public.quiz_questions q where q.id = v_id));
  perform pg_temp.expect('corriger garde l''origine',
    (select q.origin = 'apc' and q.origin_ref = 'essai-1' from public.quiz_questions q where q.id = v_id));

  v := pg_temp.attempt($x$select public.admin_quiz_import('[{"prompt": "Sans numéro ?"}]')$x$);
  perform pg_temp.expect('sans numéro d''origine : refusée', v = 'quiz_import_without_ref', v);
  v := pg_temp.attempt($x$select public.admin_quiz_import('{"prompt": "Seule ?"}')$x$);
  perform pg_temp.expect('autre chose qu''une liste : refusée', v = 'quiz_import_not_a_list', v);
end $$;

-- ─── 8. Deux fiches fusionnées ───────────────────────────────────────────

do $$
declare
  v_kept  uuid := pg_temp.item('La fiche gardée');
  v_lost  uuid := pg_temp.item('La fiche en double');
  v_other uuid := pg_temp.item('Une autre fiche');
  v_both  uuid := pg_temp.new('ready', jsonb_build_object('items', jsonb_build_array(v_kept, v_lost)));
  v_one   uuid := pg_temp.new('ready', jsonb_build_object('items', jsonb_build_array(v_lost, v_other)));
  v_late  uuid;
begin
  perform public.admin_merge_items(v_kept, array[v_lost]);
  perform pg_temp.expect('les questions suivent la fiche gardée, sans doublon',
    (select array_agg(l.item_id) = array[v_kept] from public.quiz_question_items l where l.question_id = v_both)
    and (select count(*) = 2 and bool_or(l.item_id = v_kept) and bool_or(l.item_id = v_other)
         from public.quiz_question_items l where l.question_id = v_one));
  perform pg_temp.expect('plus aucun lien vers la fiche fusionnée',
    not exists (select 1 from public.quiz_question_items l where l.item_id = v_lost));

  v_late := pg_temp.new('ready', jsonb_build_object('items', jsonb_build_array(v_lost)));
  perform pg_temp.expect('une œuvre fusionnée pendant qu''on écrit mène à la gardée',
    (select array_agg(l.item_id) = array[v_kept] from public.quiz_question_items l where l.question_id = v_late));
end $$;

do $$
declare
  v_kept uuid := pg_temp.item('Gardée malgré la panne');
  v_lost uuid := pg_temp.item('Perdue malgré la panne');
  v_id   uuid := pg_temp.new('ready', jsonb_build_object('items', jsonb_build_array(v_lost)));
  v      text;
begin
  -- Une panne du rattachement, provoquée : la table refuse toute écriture.
  create function pg_temp.broken() returns trigger language plpgsql as $x$
  begin raise exception 'panne provoquée'; end $x$;
  create trigger essai_panne before insert on public.quiz_question_items
    for each row execute function pg_temp.broken();
  v := pg_temp.attempt(format('select public.admin_merge_items(%L, array[%L]::uuid[])', v_kept, v_lost));
  drop trigger essai_panne on public.quiz_question_items;
  perform pg_temp.expect('un rattachement en échec n''empêche pas la fusion',
    v = 'passe' and (select i.status = 'merged' from public.items i where i.id = v_lost), v);
  perform pg_temp.expect('et le lien n''est pas perdu',
    exists (select 1 from public.quiz_question_items l where l.question_id = v_id and l.item_id = v_lost));
end $$;

-- ─── 9. Les nombres de la page ───────────────────────────────────────────

do $$
declare
  v_before jsonb := public.admin_quiz_figures();
  v_after  jsonb;
  v_work   uuid := pg_temp.item('Une œuvre comptée');
  v_place  uuid := pg_temp.item('Un lieu très mis', 'place');
  v_gone   uuid := pg_temp.item('Une œuvre aux questions écartées');
  v_bento  uuid;
  v_user   uuid;
  v_case   smallint;
begin
  perform pg_temp.new('ready', jsonb_build_object('tags', jsonb_build_array('livres_bd'), 'level', 3, 'items', jsonb_build_array(v_work)));
  perform pg_temp.new('doubt', jsonb_build_object('tags', jsonb_build_array('livres_bd'), 'level', 3, 'doubt_reason', 'not_found', 'items', jsonb_build_array(v_work)));
  perform pg_temp.new('discarded', jsonb_build_object('tags', jsonb_build_array('livres_bd'), 'items', jsonb_build_array(v_work)));

  perform pg_temp.new('discarded', jsonb_build_object('items', jsonb_build_array(v_gone)));

  -- Deux membres et un profil invité ont l'œuvre ; un membre, le lieu.
  for k in 1..3 loop
    v_user := gen_random_uuid();
    if k < 3 then
      insert into auth.users (id, instance_id, aud, role, is_anonymous)
      values (v_user, '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', true);
    end if;
    insert into public.users (id, pseudo, kind) values (v_user, 'essai_quiz_' || k, case k when 3 then 'editorial' else 'member' end);
    insert into public.bentos (user_id) values (v_user) returning id into v_bento;
    select c.id into v_case from public.bento_categories c where c.key = 'series';
    insert into public.bento_items (bento_id, category_id, item_id) values (v_bento, v_case, v_work);
    if k = 1 then
      select c.id into v_case from public.bento_categories c where c.key = 'place';
      insert into public.bento_items (bento_id, category_id, item_id) values (v_bento, v_case, v_place);
    end if;
  end loop;
  v_after := public.admin_quiz_figures();

  perform pg_temp.expect('une prête, une à trancher, deux écartées de plus',
    (v_after #>> '{statuses,ready}')::int - (v_before #>> '{statuses,ready}')::int = 1
    and (v_after #>> '{statuses,doubt}')::int - (v_before #>> '{statuses,doubt}')::int = 1
    and (v_after #>> '{statuses,discarded}')::int - (v_before #>> '{statuses,discarded}')::int = 2);
  perform pg_temp.expect('le niveau compte les prêtes',
    (v_after #>> '{levels,3}')::int - (v_before #>> '{levels,3}')::int = 1, v_after ->> 'levels');
  perform pg_temp.expect('le rayon : une prête, une en attente, l''écartée ne compte pas',
    (select (a ->> 'ready')::int - (b ->> 'ready')::int = 1
        and (a ->> 'waiting')::int - (b ->> 'waiting')::int = 1
     from jsonb_array_elements(v_after -> 'tags') a
     join jsonb_array_elements(v_before -> 'tags') b on b ->> 'key' = a ->> 'key'
     where a ->> 'key' = 'livres_bd'));
  perform pg_temp.expect('les rayons d'' abord, dans l''ordre, puis les angles',
    v_after #>> '{tags,0,key}' = 'jeux_video' and v_after #>> '{tags,6,key}' = 'internet'
    and v_after #>> '{tags,7,key}' = 'emojis' and jsonb_array_length(v_after -> 'tags') = 14, v_after ->> 'tags');
  perform pg_temp.expect('l''œuvre : deux membres, l''invité ne compte pas',
    (select (w ->> 'members')::int = 2 and (w ->> 'ready')::int = 1 and (w ->> 'waiting')::int = 1
     from jsonb_array_elements(v_after -> 'works') w where w ->> 'id' = v_work::text), v_after ->> 'works');
  perform pg_temp.expect('un lieu n''est pas une œuvre à interroger',
    not exists (select 1 from jsonb_array_elements(v_after -> 'works') w where w ->> 'id' = v_place::text));
  perform pg_temp.expect('une œuvre dont tout est écarté ne s''affiche pas',
    not exists (select 1 from jsonb_array_elements(v_after -> 'works') w where w ->> 'id' = v_gone::text));
  perform pg_temp.expect('aucun pseudo ne sort', v_after::text not like '%essai_quiz_%');
end $$;

-- ─── 10. Les droits ──────────────────────────────────────────────────────

do $$
declare
  v_role text;
  v_what text;
  v      text;
  v_open text := '';
  v_id   uuid := pg_temp.new('ready');
  v_rev  int  := pg_temp.rev(v_id);
begin
  foreach v_role in array array['anon', 'authenticated'] loop
    execute format('set local role %I', v_role);
    foreach v_what in array array[
      'select * from public.quiz_questions', 'select * from public.quiz_tags',
      'select * from public.quiz_question_tags', 'select * from public.quiz_question_items',
      'insert into public.quiz_questions (prompt) values (''Je passe ?'')',
      'update public.quiz_questions set status = ''ready''', 'delete from public.quiz_questions',
      'select public.admin_quiz_figures()', 'select public.admin_quiz_import(''[]'')',
      'select public.admin_quiz_save(null, null, ''to_check'', ''{"prompt": "Je passe ?"}'')',
      'select public.admin_quiz_review(gen_random_uuid(), 1)',
      'select public.quiz_answers_ok(''a'', array[''b'', ''c'', ''d''])', 'select public.quiz_norm(''a'')'
    ] loop
      v := pg_temp.attempt(v_what);
      if v not like 'permission denied%' then
        v_open := v_open || v_role || ' : ' || v_what || ' (' || v || ') ; ';
      end if;
    end loop;
    reset role;
  end loop;
  perform pg_temp.expect('un client de l''app ne lit, n''écrit ni n''appelle rien', v_open = '', v_open);

  perform pg_temp.expect('les huit fonctions sont fermées d''elles-mêmes',
    (select count(*) = 8
        and bool_and(not has_function_privilege('anon', p.oid, 'execute')
                     and not has_function_privilege('authenticated', p.oid, 'execute')
                     and array_to_string(p.proconfig, ',') = 'search_path=""')
     from pg_proc p where p.pronamespace = 'public'::regnamespace
       and p.proname in ('quiz_norm', 'quiz_answers_ok', 'quiz_question_touch', 'quiz_items_follow_merge',
                         'admin_quiz_save', 'admin_quiz_review', 'admin_quiz_import',
                         'admin_quiz_figures')));

  set local role service_role;
  v := pg_temp.save('ready');
  perform pg_temp.expect('le back-office écrit', v = 'passe', v);
  v := pg_temp.attempt('select public.admin_quiz_figures(), public.admin_quiz_import(''[]'')');
  perform pg_temp.expect('le back-office lit et reprend', v = 'passe', v);
  v := pg_temp.attempt(format('select public.admin_quiz_review(%L, %s, gen_random_uuid())', v_id, v_rev));
  perform pg_temp.expect('le back-office note une relecture', v = 'passe', v);
  reset role;

  perform pg_temp.expect('protection par ligne allumée partout, sans politique',
    (select count(*) = 4 and bool_and(c.relrowsecurity) from pg_class c
     where c.oid in ('public.quiz_questions'::regclass, 'public.quiz_tags'::regclass,
                     'public.quiz_question_tags'::regclass, 'public.quiz_question_items'::regclass))
    and not exists (select 1 from pg_policies p where p.schemaname = 'public' and p.tablename like 'quiz\_%'));
end $$;

-- ─── 11. La relecture par l'équipe ───────────────────────────────────────

do $$
declare
  v_who    uuid := gen_random_uuid();
  v_id     uuid := pg_temp.new('ready', '{"tags": ["internet", "emojis"], "good": "Immaculé"}');
  v_was    public.quiz_questions;
  v_q      public.quiz_questions;
  v_rev    int;
  v        text;
  v_before jsonb;
  v_after  jsonb;
begin
  -- Vérifiée avant-hier : relire ne refait pas la vérification.
  update public.quiz_questions q set checked_at = now() - interval '2 days' where q.id = v_id;
  select * into v_was from public.quiz_questions q where q.id = v_id;
  perform pg_temp.expect('la passe la dit prête : personne ne l''a relue',
    v_was.reviewed_at is null and v_was.reviewed_by is null);

  v_before := public.admin_quiz_figures();
  v := pg_temp.attempt(format('select public.admin_quiz_review(%L, %s, %L)', v_id, v_was.revision, v_who));
  select * into v_q from public.quiz_questions q where q.id = v_id;
  perform pg_temp.expect('relue, elle garde qui et quand',
    v = 'passe' and v_q.reviewed_by = v_who and v_q.reviewed_at = now(), v);
  perform pg_temp.expect('et rien d''autre ne change, pas même sa vérification',
    v_q.status = 'ready' and v_q.good = 'Immaculé' and v_q.checked_at = v_was.checked_at
    and (select count(*) = 2 from public.quiz_question_tags t where t.question_id = v_id));
  v_after := public.admin_quiz_figures();
  perform pg_temp.expect('les nombres : une de moins à relire, au total comme au rayon',
    (v_before ->> 'to_review')::int - (v_after ->> 'to_review')::int = 1
    and (select (t ->> 'to_review')::int from jsonb_array_elements(v_before -> 'tags') t where t ->> 'key' = 'internet')
      - (select (t ->> 'to_review')::int from jsonb_array_elements(v_after -> 'tags') t where t ->> 'key' = 'internet') = 1
    and v_before -> 'statuses' = v_after -> 'statuses');

  v := pg_temp.attempt(format('select public.admin_quiz_review(%L, %s, %L)', v_id, v_was.revision, gen_random_uuid()));
  perform pg_temp.expect('une seconde personne sur la même : refusée, la première reste',
    v = 'quiz_question_changed'
    and (select q.reviewed_by = v_who from public.quiz_questions q where q.id = v_id), v);
  v := pg_temp.attempt(format('select public.admin_quiz_review(%L, null, %L)', v_id, v_who));
  perform pg_temp.expect('relire sans dire quelle version : refusé', v = 'quiz_question_changed', v);
  v := pg_temp.attempt(format('select public.admin_quiz_review(%L, 1, %L)', gen_random_uuid(), v_who));
  perform pg_temp.expect('relire une question disparue : refusé', v = 'quiz_question_not_found', v);

  perform public.admin_quiz_review(v_id, v_q.revision);
  select * into v_q from public.quiz_questions q where q.id = v_id;
  perform pg_temp.expect('annuler la remet à relire', v_q.reviewed_at is null and v_q.reviewed_by is null);

  perform public.admin_quiz_save(v_id, v_q.revision, 'ready', pg_temp.q(jsonb_build_object('reviewed_by', v_who)));
  perform pg_temp.expect('corrigée par l''équipe, elle est relue',
    (select q.reviewed_by = v_who and q.reviewed_at = now() from public.quiz_questions q where q.id = v_id));
  perform public.admin_quiz_save(v_id, pg_temp.rev(v_id), 'ready', pg_temp.q());
  perform pg_temp.expect('réécrite par la passe, elle est de nouveau à relire',
    (select q.reviewed_by is null and q.reviewed_at is null from public.quiz_questions q where q.id = v_id));

  perform public.admin_quiz_review(v_id, pg_temp.rev(v_id), v_who);
  v := pg_temp.attempt(format('select public.admin_quiz_save(%L, %s, ''discarded'')', v_id, pg_temp.rev(v_id)));
  perform pg_temp.expect('relue puis écartée : sa relecture tombe',
    v = 'passe' and (select q.reviewed_at is null from public.quiz_questions q where q.id = v_id), v);
  v := pg_temp.attempt(format('select public.admin_quiz_review(%L, %s, %L)', v_id, pg_temp.rev(v_id), v_who));
  perform pg_temp.expect('une question écartée ne se relit pas', v = 'quiz_review_is_ready', v);

  v_id := pg_temp.new('doubt', jsonb_build_object('doubt_reason', 'sensitive', 'reviewed_by', v_who));
  perform pg_temp.expect('une douteuse n''est jamais relue, même si on le dit',
    (select q.reviewed_by is null from public.quiz_questions q where q.id = v_id));
  v_id := pg_temp.new('ready');
  v := pg_temp.attempt(format('update public.quiz_questions set reviewed_at = now() where id = %L', v_id));
  perform pg_temp.expect('une relecture sans nom : refusée', v = 'quiz_review_is_ready', v);
end $$;

-- ─── Le décompte ─────────────────────────────────────────────────────────

do $$
declare
  v_total int;
  v_bad   int;
begin
  select count(*), count(*) filter (where not ok) into v_total, v_bad from pg_temp.tally;
  if v_bad = 0 then
    raise notice '% contrôles tenus, aucun manqué', v_total;
  else
    raise warning '% contrôles, dont % manqués', v_total, v_bad;
  end if;
end $$;

rollback;
