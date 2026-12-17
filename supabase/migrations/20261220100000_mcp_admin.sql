-- Le back-office depuis Claude (chantier 66, docs/UX-66-MCP-ADMIN.md).
--
-- Base : Supabase web (supabase.bento-pop.com), pas le projet mobile.
-- Rejouable. À jouer AVANT le déploiement du back-office qui la lit : sans elle,
-- la page « Accès Claude » dit que l'accès est indisponible, rien d'autre ne casse.
--
-- Cinq tables que seul le serveur du back-office lit et écrit, avec la clé de
-- service : ni visiteur, ni compte connecté n'y a le moindre droit. Les jetons,
-- les codes et les confirmations n'y sont que sous forme d'empreinte (SHA-256).
--
-- L'accès arrive ÉTEINT : un admin l'allume sur la page « Accès Claude ».

-- ============================================================
-- 1. L'interrupteur
-- ============================================================
create table if not exists public.mcp_settings (
  id smallint primary key default 1 check (id = 1),
  enabled boolean not null default false,
  updated_at timestamptz not null default now()
);
insert into public.mcp_settings (id) values (1) on conflict (id) do nothing;

comment on table public.mcp_settings is
  'Chantier 66 : Claude peut-il se brancher au back-office. Une seule ligne.';

-- ============================================================
-- 2. Les connexions : un Claude branché par une personne
-- ============================================================
create table if not exists public.mcp_connections (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  -- L'identité publiée du client (une adresse de claude.ai), et son nom lisible.
  client_id text not null,
  client_name text not null,
  -- « Lire et modifier » ; faux : « Lire seulement ».
  can_write boolean not null default false,
  created_at timestamptz not null default now(),
  -- Posé quand Claude a échangé son code : avant, la connexion n'existe pas pour la personne.
  activated_at timestamptz,
  last_used_at timestamptz,
  revoked_at timestamptz
);
create index if not exists mcp_connections_user_id_idx on public.mcp_connections (user_id);

comment on table public.mcp_connections is
  'Chantier 66 : les Claude branchés au back-office, par personne.';

-- ============================================================
-- 3. Les jetons : code d'autorisation, accès, renouvellement, dépôt d'image
-- ============================================================
create table if not exists public.mcp_tokens (
  hash text primary key check (hash ~ '^[0-9a-f]{64}$'),
  connection_id uuid not null references public.mcp_connections (id) on delete cascade,
  kind text not null check (kind in ('code', 'access', 'refresh', 'upload')),
  -- Pour un code : le défi PKCE et l'adresse de retour. Pour un dépôt : l'usage,
  -- puis l'image rangée.
  data jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  expires_at timestamptz not null
);
create index if not exists mcp_tokens_connection_id_idx on public.mcp_tokens (connection_id);
create index if not exists mcp_tokens_expires_at_idx on public.mcp_tokens (expires_at);

comment on table public.mcp_tokens is
  'Chantier 66 : empreintes des jetons de Claude, jamais les jetons.';

-- ============================================================
-- 4. Les gestes à confirmer : un oui dans la conversation, ou un clic au back-office
-- ============================================================
create table if not exists public.mcp_requests (
  id uuid primary key default gen_random_uuid(),
  connection_id uuid not null references public.mcp_connections (id) on delete cascade,
  user_id uuid not null references auth.users (id) on delete cascade,
  kind text not null check (kind in ('oui', 'clic')),
  tool text not null check (tool ~ '^[a-z][a-z0-9_]{2,63}$'),
  args jsonb not null,
  -- Ce que la personne a vu : le titre du geste et ses lignes « quoi : valeur ».
  title text not null,
  preview jsonb not null default '[]'::jsonb,
  -- L'empreinte du code que Claude doit rendre après un oui ; nulle pour un clic.
  code_hash text check (code_hash ~ '^[0-9a-f]{64}$'),
  status text not null default 'pending'
    check (status in ('pending', 'running', 'done', 'refused', 'failed')),
  -- Ce que le geste a rendu, sans secret.
  result text,
  created_at timestamptz not null default now(),
  expires_at timestamptz not null,
  settled_at timestamptz
);
create index if not exists mcp_requests_user_id_idx
  on public.mcp_requests (user_id, created_at desc);
create index if not exists mcp_requests_connection_id_idx
  on public.mcp_requests (connection_id);

comment on table public.mcp_requests is
  'Chantier 66 : gestes préparés par Claude, en attente d''un oui ou d''un clic. Vidés une fois réglés, effacés après 30 jours.';

-- ============================================================
-- 5. Le compte des appels, sans leur contenu
-- ============================================================
create table if not exists public.mcp_calls (
  id bigint generated always as identity primary key,
  created_at timestamptz not null default now(),
  connection_id uuid references public.mcp_connections (id) on delete cascade,
  tool text not null,
  status text not null check (status in ('ok', 'refused', 'error', 'asked')),
  duration_ms integer not null default 0
);
create index if not exists mcp_calls_created_at_idx on public.mcp_calls (created_at);
create index if not exists mcp_calls_connection_id_idx on public.mcp_calls (connection_id);

comment on table public.mcp_calls is
  'Chantier 66 : les appels d''outils de Claude, sans leur contenu. Effacés après 90 jours.';

-- ============================================================
-- 6. Fermées à tous, sauf au serveur du back-office
-- ============================================================
do $$
declare
  t text;
begin
  foreach t in array array['mcp_settings', 'mcp_connections', 'mcp_tokens', 'mcp_requests', 'mcp_calls']
  loop
    execute format('alter table public.%I enable row level security', t);
    execute format('revoke all on public.%I from public, anon, authenticated', t);
    execute format('grant select, insert, update, delete on public.%I to service_role', t);
  end loop;
end;
$$;

-- ============================================================
-- 7. Le ménage : appelé par le serveur à chaque jeton rendu
-- ============================================================
create or replace function public.mcp_cleanup()
returns void
language sql
set search_path = ''
as $$
  -- Un jeton de renouvellement remplacé reste un mois : s'il revient, la connexion est coupée.
  delete from public.mcp_tokens
    where expires_at < now() - case when kind = 'refresh' then interval '30 days' else interval '1 day' end;
  -- Une demande sans réponse, ou coupée en route, porte encore ses valeurs : un jour, pas plus.
  delete from public.mcp_requests
    where created_at < now() - interval '30 days'
       or (status in ('pending', 'running') and expires_at < now() - interval '1 day');
  delete from public.mcp_calls where created_at < now() - interval '90 days';
  -- Une autorisation donnée que Claude n'a jamais échangée.
  delete from public.mcp_connections
    where activated_at is null and created_at < now() - interval '1 day';
$$;
revoke all on function public.mcp_cleanup() from public, anon, authenticated;
grant execute on function public.mcp_cleanup() to service_role;

-- ============================================================
-- 8. La boutique : le serveur du back-office peut enregistrer et ranger les produits
-- ============================================================
-- Ces deux fonctions exigeaient une session d'admin. Le serveur, lui, a déjà
-- vérifié la personne avant d'agir pour elle avec la clé de service.
create or replace function public.is_admin_or_server()
returns boolean
language sql
stable
set search_path = ''
as $$
  select coalesce((select public.is_admin()), false)
      or coalesce(current_setting('request.jwt.claims', true)::jsonb ->> 'role', '') = 'service_role';
$$;
revoke all on function public.is_admin_or_server() from public, anon;
grant execute on function public.is_admin_or_server() to authenticated, service_role;

-- Seule la garde de tête change : le corps vient de la fonction en place, quelle
-- que soit sa version. Rejouée, la migration ne trouve plus l'ancienne garde et
-- ne touche à rien ; introuvable autrement, elle s'arrête sans rien changer.
do $$
declare
  f regprocedure;
  def text;
  old_guard constant text := 'coalesce((select public.is_admin()), false)';
  new_guard constant text := '(select public.is_admin_or_server())';
begin
  foreach f in array array[
    'public.shop_admin_save_product(jsonb, jsonb, jsonb)'::regprocedure,
    'public.shop_admin_reorder_products(uuid[])'::regprocedure
  ]
  loop
    def := pg_get_functiondef(f);
    if position(new_guard in def) > 0 then
      continue;
    end if;
    if position(old_guard in def) = 0 then
      raise exception '% : garde introuvable, rien n''est changé', f;
    end if;
    execute replace(def, old_guard, new_guard);
  end loop;
end;
$$;
grant execute on function public.shop_admin_save_product(jsonb, jsonb, jsonb) to service_role;
grant execute on function public.shop_admin_reorder_products(uuid[]) to service_role;

notify pgrst, 'reload schema';
