-- Migration : un compte de démonstration pour les examinateurs des stores.
--
-- Base : projet mobile « My Bento Pop » (ggjgktbcqumfxrixcdyx), pas la base
-- de la landing. Rejouable.
--
-- ─── Le besoin ───────────────────────────────────────────────────────────
--
-- Google a refusé la 2.5.0 le 17 décembre 2026 : « Vous n'avez fourni ni un
-- compte démo actif, ni un nom d'utilisateur et un mot de passe valides. »
-- L'examinateur s'est arrêté sur « J'ai déjà un compte », qui demande une
-- adresse puis un code reçu par mail. Il n'a pas la boîte, et ses identifiants
-- doivent rester valables tout le temps.
--
-- ─── Ce qui change ───────────────────────────────────────────────────────
--
-- Pour les seuls comptes inscrits dans `review_sign_in`, le code envoyé est
-- toujours le même, choisi par l'équipe. L'app ne change pas : même écran,
-- même demande, même vérification. Pour tous les autres comptes, rien ne bouge.
--
-- Un déclencheur remplace l'empreinte du code tiré par celle du code choisi,
-- au moment où l'authentification la range. Elle la range à deux endroits,
-- `auth.users` et `auth.one_time_tokens`, et ne lit que le premier aujourd'hui
-- (v2.200.0) ; le second attend son tour derrière un réglage de Supabase
-- (`EnableOTTAsSourceOfTruth`). Les deux sont donc couverts. Une panne ici ne
-- bloque jamais une connexion : le code tiré reste alors le bon.
--
-- ─── Ce qui ne s'écrit nulle part ici ────────────────────────────────────
--
-- Ni l'adresse du compte, ni son code : le dépôt est public. Ils se posent dans
-- l'éditeur SQL, `select public.set_review_code('<adresse>', '<6 chiffres>');`,
-- et se retirent par `select public.set_review_code('<adresse>', null);`.

create table if not exists public.review_sign_in (
  user_id uuid primary key references auth.users (id) on delete cascade,
  -- L'empreinte que l'authentification attend : SHA-224 de l'adresse et du code.
  token_hash text not null check (token_hash ~ '^[0-9a-f]{56}$'),
  updated_at timestamptz not null default now()
);
alter table public.review_sign_in enable row level security;
revoke all on public.review_sign_in from public, anon, authenticated, service_role;

comment on table public.review_sign_in is
  'Comptes de démonstration des stores, dont le code de connexion ne change pas. '
  'Lu par le seul déclencheur `keep_review_code`.';

-- ─── Poser, changer ou retirer le code : éditeur SQL seulement ───────────

create or replace function public.set_review_code(p_email text, p_code text)
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_email text := lower(btrim(p_email));
  v_user  uuid;
begin
  select u.id into v_user
  from auth.users u
  where u.email = v_email and u.email_confirmed_at is not null and not u.is_anonymous;
  if v_user is null then
    raise exception 'Aucun compte gardé à cette adresse.';
  end if;

  if p_code is null then
    delete from public.review_sign_in r where r.user_id = v_user;
    return 'Code retiré : ce compte reçoit de nouveau un code par mail.';
  end if;
  if p_code !~ '^[0-9]{6}$' then
    raise exception 'Le code doit faire six chiffres.';
  end if;

  insert into public.review_sign_in (user_id, token_hash)
  values (v_user, encode(extensions.digest(v_email || p_code, 'sha224'), 'hex'))
  on conflict (user_id) do update
    set token_hash = excluded.token_hash, updated_at = now();
  return 'Code posé : il marche dès la prochaine demande.';
end;
$$;
revoke all on function public.set_review_code(text, text)
  from public, anon, authenticated, service_role;

-- ─── Le code choisi à la place du code tiré ──────────────────────────────

create or replace function public.keep_review_code()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_hash text;
begin
  if tg_table_name = 'users' then
    select r.token_hash into v_hash from public.review_sign_in r where r.user_id = new.id;
    if v_hash is not null then
      new.recovery_token := v_hash;
    end if;
  else
    select r.token_hash into v_hash from public.review_sign_in r where r.user_id = new.user_id;
    if v_hash is not null then
      new.token_hash := v_hash;
    end if;
  end if;
  return new;
exception when others then
  return new;
end;
$$;
revoke all on function public.keep_review_code() from public, anon, authenticated, service_role;

-- Seulement quand un code de reconnexion vient d'être tiré, jamais quand il
-- s'efface après usage.
drop trigger if exists keep_review_code on auth.users;
create trigger keep_review_code
  before update of recovery_token on auth.users
  for each row
  when (new.recovery_token is distinct from old.recovery_token and new.recovery_token <> '')
  execute function public.keep_review_code();

drop trigger if exists keep_review_code on auth.one_time_tokens;
create trigger keep_review_code
  before insert on auth.one_time_tokens
  for each row
  when (new.token_type = 'recovery_token')
  execute function public.keep_review_code();
