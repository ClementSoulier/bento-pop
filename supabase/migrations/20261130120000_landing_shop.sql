-- Boutique de bento-pop.com (cf. docs/BOUTIQUE.md).
--
-- Base : Supabase de la landing et du back-office (supabase.bento-pop.com),
-- pas le projet mobile « My Bento Pop ».
--
-- Le catalogue (fiches, photos, variantes, stock, réglages) s'écrit au BO
-- sous la RLS des admins ; la landing le lit en anonyme. Les commandes ne
-- s'écrivent que par les fonctions `shop_*`, réservées au service-role et
-- appelées par la landing (panier, webhook de Stripe). Le BO lit les
-- commandes et ne change que leur statut d'expédition et le numéro de suivi.
--
-- Rejouable : chaque objet est créé « if not exists » ou remplacé.

-- ============================================================
-- 1. Réglages (une ligne)
-- ============================================================
create table if not exists public.shop_settings (
  id                       text primary key default 'singleton' check (id = 'singleton'),
  -- Fermée : les pages restent visibles, le paiement est refusé (D18).
  is_open                  boolean not null default false,
  -- Forfait d'envoi en France métropolitaine, TTC (D8).
  shipping_fee_cents       integer not null default 0 check (shipping_fee_cents between 0 and 10000),
  -- Envoi offert à partir de ce montant d'articles, TTC. Vide : jamais.
  free_shipping_from_cents integer check (free_shipping_from_cents > 0),
  shipping_delay_label     text not null default 'Expédié sous 5 jours ouvrés'
                             check (char_length(shipping_delay_label) between 1 and 80),
  -- Le retrait sur un événement se propose jusqu'à N jours avant (D9).
  pickup_cutoff_days       integer not null default 3 check (pickup_cutoff_days between 0 and 30),
  updated_at               timestamptz not null default now()
);

drop trigger if exists shop_settings_updated_at on public.shop_settings;
create trigger shop_settings_updated_at
  before update on public.shop_settings
  for each row execute function public.set_updated_at();

alter table public.shop_settings enable row level security;

drop policy if exists "anon read shop settings" on public.shop_settings;
create policy "anon read shop settings" on public.shop_settings
  for select to anon, authenticated using (true);

drop policy if exists "admins write shop settings" on public.shop_settings;
create policy "admins write shop settings" on public.shop_settings
  for all to authenticated
  using ((select public.is_admin()))
  with check ((select public.is_admin()));

insert into public.shop_settings (id) values ('singleton')
on conflict (id) do nothing;

-- ============================================================
-- 2. Fiches produit
-- ============================================================
create table if not exists public.shop_products (
  id              uuid primary key default gen_random_uuid(),
  slug            text not null unique check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
  name            text not null check (char_length(name) between 1 and 120),
  -- Document Tiptap, mêmes règles que le blog en plus restreint (D6).
  description     jsonb not null default '{"type":"doc","content":[]}'::jsonb,
  -- Prix TTC, le même pour toutes les variantes (D5).
  price_cents     integer not null check (price_cents between 1 and 100000),
  status          text not null default 'draft' check (status in ('draft', 'published', 'archived')),
  display_order   integer not null default 0,
  seo_description text check (char_length(seo_description) <= 300),
  created_at      timestamptz not null default now(),
  updated_at      timestamptz not null default now(),
  constraint shop_products_description_is_doc
    check (jsonb_typeof(description) = 'object' and description->>'type' = 'doc')
);

create index if not exists shop_products_status_order_idx
  on public.shop_products (status, display_order, name);

drop trigger if exists shop_products_updated_at on public.shop_products;
create trigger shop_products_updated_at
  before update on public.shop_products
  for each row execute function public.set_updated_at();

alter table public.shop_products enable row level security;

drop policy if exists "read published or admin shop products" on public.shop_products;
create policy "read published or admin shop products" on public.shop_products
  for select to anon, authenticated
  using (status = 'published' or (select public.is_admin()));

drop policy if exists "admins write shop products" on public.shop_products;
create policy "admins write shop products" on public.shop_products
  for all to authenticated
  using ((select public.is_admin()))
  with check ((select public.is_admin()));

-- ============================================================
-- 3. Photos d'une fiche (la première sert de couverture et part chez Stripe)
-- ============================================================
create table if not exists public.shop_product_images (
  id            uuid primary key default gen_random_uuid(),
  product_id    uuid not null references public.shop_products (id) on delete cascade,
  url           text not null,
  alt           text not null default '' check (char_length(alt) <= 200),
  width         integer not null check (width > 0),
  height        integer not null check (height > 0),
  display_order integer not null default 0,
  created_at    timestamptz not null default now()
);

create index if not exists shop_product_images_product_idx
  on public.shop_product_images (product_id, display_order);

alter table public.shop_product_images enable row level security;

drop policy if exists "read images of published shop products" on public.shop_product_images;
create policy "read images of published shop products" on public.shop_product_images
  for select to anon, authenticated
  using (
    exists (select 1 from public.shop_products p
            where p.id = product_id and p.status = 'published')
    or (select public.is_admin())
  );

drop policy if exists "admins write shop images" on public.shop_product_images;
create policy "admins write shop images" on public.shop_product_images
  for all to authenticated
  using ((select public.is_admin()))
  with check ((select public.is_admin()));

-- ============================================================
-- 4. Variantes et stock
-- ============================================================
-- Un article sans taille a une seule variante, « Taille unique ». Une
-- variante déjà commandée se masque (`archived`) plutôt que de s'effacer.
-- Le stock ne bouge que par le BO et par les fonctions de la section 8 : le
-- BO l'écrit sous condition de l'ancienne valeur, pour ne pas écraser une
-- réservation faite entre la lecture et l'enregistrement (lot 2).
create table if not exists public.shop_variants (
  id            uuid primary key default gen_random_uuid(),
  product_id    uuid not null references public.shop_products (id) on delete cascade,
  label         text not null check (char_length(label) between 1 and 40),
  stock         integer not null default 0 check (stock >= 0),
  archived      boolean not null default false,
  display_order integer not null default 0,
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now()
);

create index if not exists shop_variants_product_idx
  on public.shop_variants (product_id, display_order);
create unique index if not exists shop_variants_label_unique
  on public.shop_variants (product_id, lower(label)) where not archived;

drop trigger if exists shop_variants_updated_at on public.shop_variants;
create trigger shop_variants_updated_at
  before update on public.shop_variants
  for each row execute function public.set_updated_at();

alter table public.shop_variants enable row level security;

drop policy if exists "read variants of published shop products" on public.shop_variants;
create policy "read variants of published shop products" on public.shop_variants
  for select to anon, authenticated
  using (
    (not archived and exists (select 1 from public.shop_products p
                              where p.id = product_id and p.status = 'published'))
    or (select public.is_admin())
  );

drop policy if exists "admins write shop variants" on public.shop_variants;
create policy "admins write shop variants" on public.shop_variants
  for all to authenticated
  using ((select public.is_admin()))
  with check ((select public.is_admin()));

-- ============================================================
-- 5. Retrait sur un événement de l'agenda (D9)
-- ============================================================
alter table public.landing_events
  add column if not exists shop_pickup boolean not null default false;

-- ============================================================
-- 6. Commandes
-- ============================================================
create sequence if not exists public.shop_order_number_seq;

-- BP-0001 … BP-9999, puis BP-10000 : jamais tronqué.
create or replace function public.shop_next_order_number()
returns text
language sql
volatile
set search_path = ''
as $$
  select 'BP-' || case when n < 10000 then lpad(n::text, 4, '0') else n::text end
  from (select nextval('public.shop_order_number_seq') as n) s;
$$;

create table if not exists public.shop_orders (
  id                       uuid primary key default gen_random_uuid(),
  number                   text not null unique default public.shop_next_order_number(),
  -- pending : stock réservé, paiement en cours ; expired : stock rendu ;
  -- paid : à préparer ; shipped : envoyée ; ready : prête au retrait ;
  -- handed : remise sur l'événement ; refunded : remboursée en entier.
  status                   text not null default 'pending'
                             check (status in ('pending', 'expired', 'paid', 'shipped',
                                               'ready', 'handed', 'refunded')),
  delivery                 text not null check (delivery in ('shipping', 'pickup')),
  pickup_event_id          uuid references public.landing_events (id) on delete set null,
  -- Titre, date, lieu et stand de l'événement au moment de la commande.
  pickup_snapshot          jsonb,
  email                    text check (char_length(email) <= 320),
  name                     text check (char_length(name) <= 200),
  phone                    text check (char_length(phone) <= 40),
  shipping_address         jsonb,
  subtotal_cents           integer not null check (subtotal_cents > 0),
  shipping_cents           integer not null check (shipping_cents >= 0),
  total_cents              integer not null,
  vat_cents                integer not null check (vat_cents >= 0),
  refunded_cents           integer not null default 0,
  stripe_session_id        text unique,
  stripe_payment_intent_id text,
  terms_accepted_at        timestamptz,
  tracking_number          text check (char_length(tracking_number) between 1 and 60),
  paid_at                  timestamptz,
  shipped_at               timestamptz,
  ready_at                 timestamptz,
  handed_at                timestamptz,
  -- Le mail de l'étape en cours (« expédiée », « prête au retrait ») : parti,
  -- ou l'erreur de Resend pour proposer « Renvoyer le mail » (D12).
  mail_sent_at             timestamptz,
  mail_error               text check (char_length(mail_error) <= 500),
  -- La facture (D25), posée au paiement : numéro continu par année
  -- (F-BENTO-2026-0001), jeton de sa page publique, et l'envoi de son mail.
  invoice_number           text unique,
  invoice_token            uuid unique,
  invoiced_at              timestamptz,
  invoice_mail_sent_at     timestamptz,
  invoice_mail_error       text check (char_length(invoice_mail_error) <= 500),
  expires_at               timestamptz not null,
  created_at               timestamptz not null default now(),
  updated_at               timestamptz not null default now(),
  constraint shop_orders_total check (total_cents = subtotal_cents + shipping_cents),
  constraint shop_orders_refund check (refunded_cents between 0 and total_cents),
  constraint shop_orders_pickup check (
    (delivery = 'pickup' and pickup_snapshot is not null and shipping_cents = 0)
    or (delivery = 'shipping' and pickup_event_id is null and pickup_snapshot is null)
  ),
  constraint shop_orders_paid_fields check (
    status in ('pending', 'expired')
    or (paid_at is not null and email is not null and invoice_number is not null and invoice_token is not null)
  ),
  constraint shop_orders_shipped_is_shipping check (status <> 'shipped' or delivery = 'shipping'),
  constraint shop_orders_ready_is_pickup check (status not in ('ready', 'handed') or delivery = 'pickup')
);

comment on table public.shop_orders is
  'Commandes de la boutique de bento-pop.com, payées par Stripe Checkout (docs/BOUTIQUE.md).';

create index if not exists shop_orders_status_created_idx
  on public.shop_orders (status, created_at desc);
create index if not exists shop_orders_pickup_event_idx
  on public.shop_orders (pickup_event_id) where pickup_event_id is not null;
create index if not exists shop_orders_payment_intent_idx
  on public.shop_orders (stripe_payment_intent_id) where stripe_payment_intent_id is not null;
create index if not exists shop_orders_pending_idx
  on public.shop_orders (created_at) where status = 'pending';

drop trigger if exists shop_orders_updated_at on public.shop_orders;
create trigger shop_orders_updated_at
  before update on public.shop_orders
  for each row execute function public.set_updated_at();

-- Garde des statuts (D13). Le BO (rôle `authenticated`) ne fait que préparer
-- les commandes payées, et peut revenir d'un cran sur un clic de trop. Le
-- reste (paiement, expiration, remboursement) ne passe que par les fonctions
-- de la section 8, en service-role. Les dates d'étape se posent ici.
create or replace function public.shop_orders_guard()
returns trigger
language plpgsql
set search_path = ''
as $$
declare
  v_from text := old.status;
  v_to   text := new.status;
  v_step boolean;
begin
  if v_from is not distinct from v_to then
    return new;
  end if;

  v_step := (v_from = 'paid'    and v_to = 'shipped')
         or (v_from = 'paid'    and v_to = 'ready')
         or (v_from = 'ready'   and v_to = 'handed')
         or (v_from = 'shipped' and v_to = 'paid')
         or (v_from = 'ready'   and v_to = 'paid')
         or (v_from = 'handed'  and v_to = 'ready');

  if current_user = 'authenticated' then
    if not v_step then
      raise exception 'shop_orders : passage de « % » à « % » refusé au back-office', v_from, v_to
        using errcode = 'check_violation';
    end if;
  elsif not (
       v_step
    or (v_from = 'pending' and v_to in ('paid', 'expired'))
    or (v_from = 'expired' and v_to = 'paid')
    or (v_from in ('paid', 'shipped', 'ready', 'handed') and v_to = 'refunded')
  ) then
    raise exception 'shop_orders : passage de « % » à « % » refusé', v_from, v_to
      using errcode = 'check_violation';
  end if;

  -- Le mail suivi est celui de l'étape d'expédition ou de retrait : il repart
  -- de zéro quand on la quitte vers « payée » ou qu'on y entre depuis
  -- « payée ». Entre « prête au retrait » et « remise », il reste noté.
  if v_from = 'paid' or v_to = 'paid' then
    new.mail_sent_at := null;
    new.mail_error := null;
  end if;
  if v_to = 'shipped' then new.shipped_at := now(); end if;
  if v_to = 'ready'   then new.ready_at   := now(); end if;
  if v_to = 'handed'  then new.handed_at  := now(); end if;
  -- Une expédition annulée oublie aussi son numéro de suivi : il se ressaisit.
  if v_from = 'shipped' and v_to = 'paid'  then new.shipped_at := null; new.tracking_number := null; end if;
  if v_from = 'ready'   and v_to = 'paid'  then new.ready_at   := null; end if;
  if v_from = 'handed'  and v_to = 'ready' then new.handed_at  := null; end if;
  return new;
end;
$$;

drop trigger if exists shop_orders_guard on public.shop_orders;
create trigger shop_orders_guard
  before update on public.shop_orders
  for each row execute function public.shop_orders_guard();

alter table public.shop_orders enable row level security;

drop policy if exists "admins read shop orders" on public.shop_orders;
create policy "admins read shop orders" on public.shop_orders
  for select to authenticated
  using ((select public.is_admin()));

drop policy if exists "admins update shop orders" on public.shop_orders;
create policy "admins update shop orders" on public.shop_orders
  for update to authenticated
  using ((select public.is_admin()))
  with check ((select public.is_admin()));

-- Le BO ne crée ni n'efface de commande, et ne touche qu'au statut, au suivi
-- et à l'état du mail de l'étape.
revoke all on public.shop_orders from anon;
revoke insert, update, delete on public.shop_orders from authenticated;
grant update (status, tracking_number, mail_sent_at, mail_error) on public.shop_orders to authenticated;

-- ============================================================
-- 7. Lignes d'une commande : une copie figée de la fiche au moment d'acheter
-- ============================================================
create table if not exists public.shop_order_items (
  id               uuid primary key default gen_random_uuid(),
  order_id         uuid not null references public.shop_orders (id) on delete cascade,
  product_id       uuid references public.shop_products (id) on delete set null,
  variant_id       uuid references public.shop_variants (id) on delete set null,
  product_name     text not null,
  variant_label    text not null,
  unit_price_cents integer not null check (unit_price_cents > 0),
  quantity         integer not null check (quantity between 1 and 10),
  created_at       timestamptz not null default now()
);

create index if not exists shop_order_items_order_idx on public.shop_order_items (order_id);
create index if not exists shop_order_items_variant_idx on public.shop_order_items (variant_id);
create index if not exists shop_order_items_product_idx on public.shop_order_items (product_id);

alter table public.shop_order_items enable row level security;

drop policy if exists "admins read shop order items" on public.shop_order_items;
create policy "admins read shop order items" on public.shop_order_items
  for select to authenticated
  using ((select public.is_admin()));

revoke all on public.shop_order_items from anon;
revoke insert, update, delete on public.shop_order_items from authenticated;

-- ============================================================
-- 7 bis. Factures et avoirs (D25) : numéros continus, sans trou
-- ============================================================
-- Une suite par série et par année civile (heure de Paris), qui repart à 1 au
-- 1er janvier : F-BENTO-2026-0001 pour les factures, A-BENTO-2026-0001 pour
-- les avoirs. Pas de séquence Postgres, qui peut sauter des numéros : un
-- compteur verrouillé, incrémenté dans la transaction qui pose le numéro. Si
-- elle échoue, l'incrément est annulé avec elle.
create table if not exists public.shop_document_counters (
  series text    not null check (series in ('F-BENTO', 'A-BENTO')),
  year   integer not null check (year between 2026 and 2999),
  last   integer not null check (last > 0),
  primary key (series, year)
);

comment on table public.shop_document_counters is
  'Dernier numéro de facture ou d''avoir de la boutique, par année (docs/BOUTIQUE.md, D25).';

alter table public.shop_document_counters enable row level security;
revoke all on public.shop_document_counters from anon, authenticated;

create or replace function public.shop_next_document_number(p_series text)
returns text
language plpgsql
set search_path = ''
as $$
declare
  v_year integer := extract(year from (now() at time zone 'Europe/Paris'))::integer;
  v_n    integer;
begin
  insert into public.shop_document_counters as c (series, year, last)
  values (p_series, v_year, 1)
  on conflict (series, year) do update set last = c.last + 1
  returning last into v_n;
  return p_series || '-' || v_year || '-' || case when v_n < 1000 then lpad(v_n::text, 4, '0') else v_n::text end;
end;
$$;

revoke all on function public.shop_next_document_number(text) from public, anon, authenticated;
grant execute on function public.shop_next_document_number(text) to service_role;

-- Un avoir par remboursement reçu de Stripe : le montant remboursé de plus,
-- TVA comprise, rattaché à la facture de la commande. Jamais modifié.
create table if not exists public.shop_credit_notes (
  id           uuid primary key default gen_random_uuid(),
  order_id     uuid not null references public.shop_orders (id) on delete restrict,
  number       text not null unique,
  amount_cents integer not null check (amount_cents > 0),
  vat_cents    integer not null check (vat_cents >= 0),
  created_at   timestamptz not null default now()
);

comment on table public.shop_credit_notes is
  'Avoirs de la boutique, posés à chaque remboursement Stripe (docs/BOUTIQUE.md, D25).';

create index if not exists shop_credit_notes_order_idx on public.shop_credit_notes (order_id);

alter table public.shop_credit_notes enable row level security;

drop policy if exists "admins read shop credit notes" on public.shop_credit_notes;
create policy "admins read shop credit notes" on public.shop_credit_notes
  for select to authenticated
  using ((select public.is_admin()));

revoke all on public.shop_credit_notes from anon;
revoke insert, update, delete on public.shop_credit_notes from authenticated;

-- ============================================================
-- 8. Fonctions de la landing (service-role seulement)
-- ============================================================
-- Toutes leurs écritures sont conditionnelles : le webhook de Stripe peut
-- livrer deux fois le même événement, et le rejouer ne change rien. Chacune
-- dit si elle a changé quelque chose, pour que Discord ne parle qu'une fois.

-- Rend une commande « en attente » : son stock revient, elle passe à
-- « expirée ». Appelée quand Stripe refuse la session, quand la session
-- expire (`checkout.session.expired`), et par le ménage de
-- `shop_reserve_order`. Une commande payée n'est jamais rendue.
create or replace function public.shop_release_order(
  p_order_id   uuid,
  p_session_id text default null
)
returns boolean
language plpgsql
set search_path = ''
as $$
begin
  update public.shop_orders
  set status = 'expired'
  where id = p_order_id
    and status = 'pending'
    and (p_session_id is null or stripe_session_id is null or stripe_session_id = p_session_id);
  if not found then
    return false;
  end if;

  update public.shop_variants v
  set stock = v.stock + i.quantity
  from (select variant_id, sum(quantity)::int as quantity
        from public.shop_order_items
        where order_id = p_order_id and variant_id is not null
        group by variant_id) i
  where v.id = i.variant_id;
  return true;
end;
$$;

-- Réserve le stock d'un panier et crée la commande « en attente » (D10).
--
--   p_lines : [{"variant_id": "<uuid>", "quantity": 2}, …], 20 lignes au plus ;
--   p_delivery : 'shipping' ou 'pickup' ; p_pickup_event_id pour un retrait.
--
-- Tout ou rien : les variantes sont verrouillées (dans l'ordre de leur
-- identifiant, pour que deux paniers ne s'attendent jamais l'un l'autre),
-- vérifiées toutes, puis décomptées toutes. Les prix viennent de la base,
-- jamais du navigateur. Rend :
--
--   {"ok": true, "order_id", "number", "expires_at", "delivery",
--    "pickup_snapshot", "subtotal_cents", "shipping_cents", "total_cents",
--    "vat_cents", "lines": [{"variant_id", "product_id", "product_name",
--    "variant_label", "unit_price_cents", "quantity", "image_url"}]}
--
-- ou, sans rien écrire d'autre que le ménage :
--
--   {"ok": false, "error": "closed"}               boutique fermée ;
--   {"ok": false, "error": "pickup_unavailable"}   retrait plus proposé ;
--   {"ok": false, "error": "stock", "problems": [{"variant_id", "requested", "available"}]}
--
-- Un panier mal formé (quantité hors de 1 à 10, identifiant illisible,
-- mode inconnu) lève une erreur : la landing le valide avant d'appeler.
create or replace function public.shop_reserve_order(
  p_lines           jsonb,
  p_delivery        text,
  p_pickup_event_id uuid default null
)
returns jsonb
language plpgsql
set search_path = ''
as $$
declare
  v_settings  public.shop_settings;
  v_event     public.landing_events;
  v_snapshot  jsonb;
  v_ids       uuid[];
  v_qtys      integer[];
  v_lines     jsonb;
  v_problems  jsonb;
  v_subtotal  integer;
  v_shipping  integer;
  v_total     integer;
  v_order     public.shop_orders;
  v_stale     uuid;
begin
  -- Ménage : une commande restée sans session Stripe depuis une heure ne
  -- peut plus être payée (la session n'a jamais existé ou n'a pas été
  -- notée), son stock revient.
  for v_stale in
    select id from public.shop_orders
    where status = 'pending' and stripe_session_id is null
      and created_at < now() - interval '1 hour'
  loop
    perform public.shop_release_order(v_stale);
  end loop;

  if p_delivery is null or p_delivery not in ('shipping', 'pickup') then
    raise exception 'shop_reserve_order : mode de livraison inconnu (%)', p_delivery
      using errcode = 'invalid_parameter_value';
  end if;
  if jsonb_typeof(p_lines) is distinct from 'array'
     or jsonb_array_length(p_lines) not between 1 and 20 then
    raise exception 'shop_reserve_order : il faut de 1 à 20 lignes'
      using errcode = 'invalid_parameter_value';
  end if;

  select * into v_settings from public.shop_settings where id = 'singleton';
  if not found or not v_settings.is_open then
    return jsonb_build_object('ok', false, 'error', 'closed');
  end if;

  if p_delivery = 'pickup' then
    select * into v_event from public.landing_events
    where id = p_pickup_event_id and shop_pickup
      and date >= (now() at time zone 'Europe/Paris')::date + v_settings.pickup_cutoff_days;
    if not found then
      return jsonb_build_object('ok', false, 'error', 'pickup_unavailable');
    end if;
    v_snapshot := jsonb_build_object(
      'title', v_event.title, 'date', v_event.date,
      'place', v_event.place, 'stand', v_event.stand);
  elsif p_pickup_event_id is not null then
    raise exception 'shop_reserve_order : un envoi n''a pas d''événement de retrait'
      using errcode = 'invalid_parameter_value';
  end if;

  -- Le panier, une entrée par variante (deux lignes de la même taille
  -- s'additionnent), rangé par identifiant, puis le verrou sur ces variantes.
  select array_agg(s.variant_id order by s.variant_id),
         array_agg(s.requested order by s.variant_id)
  into v_ids, v_qtys
  from (select (l->>'variant_id')::uuid as variant_id,
               sum((l->>'quantity')::integer)::integer as requested
        from jsonb_array_elements(p_lines) l
        group by 1) s;

  if array_position(v_ids, null) is not null
     or exists (select 1 from unnest(v_qtys) q where q is null or q not between 1 and 10) then
    raise exception 'shop_reserve_order : quantité hors de 1 à 10 par variante'
      using errcode = 'invalid_parameter_value';
  end if;

  perform 1 from public.shop_variants
  where id = any (v_ids)
  order by id
  for update;

  select coalesce(jsonb_agg(jsonb_build_object(
           'variant_id', c.variant_id,
           'requested',  c.requested,
           'available',  case when v.id is null or v.archived or p.status <> 'published'
                              then 0 else v.stock end)
           order by c.variant_id), '[]'::jsonb)
  into v_problems
  from unnest(v_ids, v_qtys) as c (variant_id, requested)
  left join public.shop_variants v on v.id = c.variant_id
  left join public.shop_products p on p.id = v.product_id
  where v.id is null or v.archived or p.status <> 'published' or v.stock < c.requested;

  if jsonb_array_length(v_problems) > 0 then
    return jsonb_build_object('ok', false, 'error', 'stock', 'problems', v_problems);
  end if;

  select sum(p.price_cents * c.requested)::integer
  into v_subtotal
  from unnest(v_ids, v_qtys) as c (variant_id, requested)
  join public.shop_variants v on v.id = c.variant_id
  join public.shop_products p on p.id = v.product_id;

  v_shipping := case
    when p_delivery = 'pickup' then 0
    when v_settings.free_shipping_from_cents is not null
         and v_subtotal >= v_settings.free_shipping_from_cents then 0
    else v_settings.shipping_fee_cents
  end;
  v_total := v_subtotal + v_shipping;

  -- 31 minutes : Stripe exige au moins 30 minutes entre la création de la
  -- session et son expiration, et la session naît un peu après la commande.
  insert into public.shop_orders (
    delivery, pickup_event_id, pickup_snapshot,
    subtotal_cents, shipping_cents, total_cents, vat_cents, expires_at)
  values (
    p_delivery, case when p_delivery = 'pickup' then v_event.id end, v_snapshot,
    v_subtotal, v_shipping, v_total,
    -- TVA à 20 % comprise dans le total TTC : total × 20 / 120 (D15).
    round(v_total::numeric / 6)::integer,
    now() + interval '31 minutes')
  returning * into v_order;

  insert into public.shop_order_items (
    order_id, product_id, variant_id, product_name, variant_label, unit_price_cents, quantity)
  select v_order.id, p.id, v.id, p.name, v.label, p.price_cents, c.requested
  from unnest(v_ids, v_qtys) as c (variant_id, requested)
  join public.shop_variants v on v.id = c.variant_id
  join public.shop_products p on p.id = v.product_id;

  update public.shop_variants v
  set stock = v.stock - c.requested
  from unnest(v_ids, v_qtys) as c (variant_id, requested)
  where v.id = c.variant_id;

  -- Dans l'ordre du catalogue (fiches, puis tailles), pas dans l'ordre
  -- alphabétique qui rangerait L avant M et S.
  select jsonb_agg(jsonb_build_object(
           'variant_id',       v.id,
           'product_id',       p.id,
           'product_name',     p.name,
           'variant_label',    v.label,
           'unit_price_cents', p.price_cents,
           'quantity',         c.requested,
           'image_url',        (select img.url from public.shop_product_images img
                                where img.product_id = p.id
                                order by img.display_order, img.created_at
                                limit 1))
           order by p.display_order, p.name, v.display_order, v.label)
  into v_lines
  from unnest(v_ids, v_qtys) as c (variant_id, requested)
  join public.shop_variants v on v.id = c.variant_id
  join public.shop_products p on p.id = v.product_id;

  return jsonb_build_object(
    'ok',              true,
    'order_id',        v_order.id,
    'number',          v_order.number,
    'expires_at',      v_order.expires_at,
    'delivery',        v_order.delivery,
    'pickup_snapshot', v_order.pickup_snapshot,
    'subtotal_cents',  v_order.subtotal_cents,
    'shipping_cents',  v_order.shipping_cents,
    'total_cents',     v_order.total_cents,
    'vat_cents',       v_order.vat_cents,
    'lines',           v_lines);
end;
$$;

-- Note la session Stripe d'une commande en attente. Rend false si la
-- commande n'est plus en attente ou a déjà une session.
create or replace function public.shop_attach_session(
  p_order_id   uuid,
  p_session_id text
)
returns boolean
language plpgsql
set search_path = ''
as $$
begin
  update public.shop_orders
  set stripe_session_id = p_session_id
  where id = p_order_id and status = 'pending' and stripe_session_id is null;
  return found;
end;
$$;

-- Paiement reçu (`checkout.session.completed`, `payment_status = paid`).
--
-- La commande se retrouve par son identifiant (métadonnée de la session),
-- même si la session n'avait pas pu être notée. Elle passe à « payée » avec
-- l'acheteur, l'adresse et l'acceptation des CGV, et reçoit sa facture
-- (numéro continu de la série F-BENTO, jeton de sa page, D25). Rend :
--
--   {"changed": false}                    déjà traitée, ou inconnue ;
--   {"changed": true, "number", "delivery", "total_cents", "items",
--    "shortage": false, "order_id", "invoice_number", "invoice_token"}
--
-- `shortage` : la commande avait été rendue par le ménage (webhook en
-- retard de plus d'une heure après une session jamais notée). Le stock est
-- repris dans la mesure du possible, sans descendre sous zéro, et Discord
-- doit l'annoncer pour que l'équipe vérifie.
create or replace function public.shop_mark_paid(
  p_order_id          uuid,
  p_session_id        text,
  p_payment_intent_id text,
  p_email             text,
  p_name              text default null,
  p_phone             text default null,
  p_shipping_address  jsonb default null,
  p_terms_accepted    boolean default false
)
returns jsonb
language plpgsql
set search_path = ''
as $$
declare
  v_was      text;
  v_order    public.shop_orders;
  v_shortage boolean := false;
begin
  select status into v_was from public.shop_orders
  where id = p_order_id
    and (stripe_session_id is null or stripe_session_id = p_session_id)
  for update;
  if not found or v_was not in ('pending', 'expired') then
    return jsonb_build_object('changed', false);
  end if;

  if v_was = 'expired' then
    select bool_or(v.stock < i.quantity) into v_shortage
    from public.shop_order_items i
    join public.shop_variants v on v.id = i.variant_id
    where i.order_id = p_order_id;

    update public.shop_variants v
    set stock = greatest(v.stock - i.quantity, 0)
    from (select variant_id, sum(quantity)::int as quantity
          from public.shop_order_items
          where order_id = p_order_id and variant_id is not null
          group by variant_id) i
    where v.id = i.variant_id;
  end if;

  update public.shop_orders
  set status                   = 'paid',
      paid_at                  = now(),
      stripe_session_id        = p_session_id,
      stripe_payment_intent_id = p_payment_intent_id,
      email                    = p_email,
      name                     = p_name,
      phone                    = p_phone,
      shipping_address         = case when delivery = 'shipping' then p_shipping_address end,
      terms_accepted_at        = case when p_terms_accepted then now() end,
      invoice_number           = public.shop_next_document_number('F-BENTO'),
      invoice_token            = gen_random_uuid(),
      invoiced_at              = now()
  where id = p_order_id
  returning * into v_order;

  return jsonb_build_object(
    'changed',     true,
    'number',      v_order.number,
    'delivery',    v_order.delivery,
    'pickup_snapshot', v_order.pickup_snapshot,
    'total_cents', v_order.total_cents,
    'items',       (select coalesce(sum(quantity), 0) from public.shop_order_items
                    where order_id = p_order_id),
    'shortage',    coalesce(v_shortage, false),
    'order_id',      v_order.id,
    'invoice_number', v_order.invoice_number,
    'invoice_token',  v_order.invoice_token);
end;
$$;

-- Remboursement (`charge.refunded`) : `p_amount_refunded` est le total
-- remboursé du paiement selon Stripe, pas l'écart. Deux événements arrivés
-- dans le désordre ne font jamais reculer le montant. Rend :
--
--   {"changed": false} ou {"changed": true, "number", "refunded_cents", "full",
--    "credit_note_number", "credit_note_cents"}, l'avoir posé pour l'écart.
create or replace function public.shop_record_refund(
  p_payment_intent_id text,
  p_amount_refunded   integer
)
returns jsonb
language plpgsql
set search_path = ''
as $$
declare
  v_order  public.shop_orders;
  v_amount integer;
  v_delta  integer;
  v_note   text;
begin
  select * into v_order from public.shop_orders
  where stripe_payment_intent_id = p_payment_intent_id
    and status in ('paid', 'shipped', 'ready', 'handed', 'refunded')
  for update;
  if not found then
    return jsonb_build_object('changed', false);
  end if;

  v_amount := least(greatest(v_order.refunded_cents, coalesce(p_amount_refunded, 0)), v_order.total_cents);
  if v_amount = v_order.refunded_cents then
    return jsonb_build_object('changed', false);
  end if;

  v_delta := v_amount - v_order.refunded_cents;

  update public.shop_orders
  set refunded_cents = v_amount,
      status = case when v_amount >= total_cents then 'refunded' else status end
  where id = v_order.id
  returning * into v_order;

  -- L'avoir du montant remboursé de plus (D25), TVA à 20 % comprise.
  v_note := public.shop_next_document_number('A-BENTO');
  insert into public.shop_credit_notes (order_id, number, amount_cents, vat_cents)
  values (v_order.id, v_note, v_delta, round(v_delta::numeric / 6)::integer);

  return jsonb_build_object(
    'changed',            true,
    'number',             v_order.number,
    'refunded_cents',     v_order.refunded_cents,
    'full',               v_order.status = 'refunded',
    'credit_note_number', v_note,
    'credit_note_cents',  v_delta);
end;
$$;

revoke all on function public.shop_next_order_number() from public, anon, authenticated;
revoke all on sequence public.shop_order_number_seq from anon, authenticated;
-- Le numéro par défaut d'une commande se tire avec les droits de qui insère :
-- les fonctions de la landing, en service-role.
grant execute on function public.shop_next_order_number() to service_role;
grant usage on sequence public.shop_order_number_seq to service_role;
revoke all on function public.shop_release_order(uuid, text) from public, anon, authenticated;
revoke all on function public.shop_reserve_order(jsonb, text, uuid) from public, anon, authenticated;
revoke all on function public.shop_attach_session(uuid, text) from public, anon, authenticated;
revoke all on function public.shop_mark_paid(uuid, text, text, text, text, text, jsonb, boolean)
  from public, anon, authenticated;
revoke all on function public.shop_record_refund(text, integer) from public, anon, authenticated;

grant execute on function public.shop_release_order(uuid, text) to service_role;
grant execute on function public.shop_reserve_order(jsonb, text, uuid) to service_role;
grant execute on function public.shop_attach_session(uuid, text) to service_role;
grant execute on function public.shop_mark_paid(uuid, text, text, text, text, text, jsonb, boolean)
  to service_role;
grant execute on function public.shop_record_refund(text, integer) to service_role;

-- ============================================================
-- 9. Bucket shop-media : photos des fiches
-- ============================================================
insert into storage.buckets (id, name, public)
values ('shop-media', 'shop-media', true)
on conflict (id) do nothing;

drop policy if exists "anon read shop media" on storage.objects;
create policy "anon read shop media"
  on storage.objects for select
  to anon, authenticated
  using (bucket_id = 'shop-media');

drop policy if exists "admins insert shop media" on storage.objects;
create policy "admins insert shop media"
  on storage.objects for insert
  to authenticated
  with check (bucket_id = 'shop-media' and (select public.is_admin()));

drop policy if exists "admins update shop media" on storage.objects;
create policy "admins update shop media"
  on storage.objects for update
  to authenticated
  using (bucket_id = 'shop-media' and (select public.is_admin()))
  with check (bucket_id = 'shop-media' and (select public.is_admin()));

drop policy if exists "admins delete shop media" on storage.objects;
create policy "admins delete shop media"
  on storage.objects for delete
  to authenticated
  using (bucket_id = 'shop-media' and (select public.is_admin()));

-- ============================================================
-- 10. Fonctions du back-office (admins connectés)
-- ============================================================
-- Elles tournent avec les droits de l'admin (la RLS joue) et refusent tout
-- autre compte d'emblée, pour un message clair.

-- Enregistre une fiche, ses photos et ses variantes en une seule transaction.
--
--   p_product  : {"id"?, "slug", "name", "description", "price_cents",
--                 "status", "seo_description"} ; sans id, la fiche est créée
--                 en dernière position ;
--   p_images   : [{"url", "alt", "width", "height"}, …], 6 au plus, remplacées
--                 en bloc dans l'ordre reçu ;
--   p_variants : [{"id"?, "label", "stock", "expected_stock"?, "archived"}, …],
--                 de 1 à 20, dans l'ordre d'affichage.
--
-- Le stock d'une variante existante ne s'écrit que si le formulaire l'a changé
-- (`stock` différent de `expected_stock`, la valeur lue à l'ouverture), et
-- seulement s'il n'a pas bougé en base depuis : sinon tout est annulé avec
-- l'erreur BPST1, les variantes en cause dans le détail. Un stock laissé tel
-- quel garde la valeur de la base, réservations comprises.
--
-- Une variante retirée du formulaire s'efface si elle n'a jamais été
-- commandée, et se masque sinon. Rend {"id", "archived": [libellés masqués]}.
create or replace function public.shop_admin_save_product(
  p_product  jsonb,
  p_images   jsonb,
  p_variants jsonb
)
returns jsonb
language plpgsql
set search_path = ''
as $$
declare
  v_id        uuid := nullif(p_product->>'id', '')::uuid;
  v_conflicts text[];
  v_archived  text[];
  v_kept      uuid[];
begin
  if not coalesce((select public.is_admin()), false) then
    raise exception 'shop_admin_save_product : réservé aux admins'
      using errcode = 'insufficient_privilege';
  end if;
  if jsonb_typeof(p_images) is distinct from 'array' or jsonb_array_length(p_images) > 6 then
    raise exception 'shop_admin_save_product : 6 photos au plus'
      using errcode = 'invalid_parameter_value';
  end if;
  if jsonb_typeof(p_variants) is distinct from 'array'
     or jsonb_array_length(p_variants) not between 1 and 20 then
    raise exception 'shop_admin_save_product : de 1 à 20 variantes'
      using errcode = 'invalid_parameter_value';
  end if;

  if v_id is null then
    insert into public.shop_products (slug, name, description, price_cents, status, seo_description, display_order)
    values (
      p_product->>'slug', p_product->>'name',
      coalesce(p_product->'description', '{"type":"doc","content":[]}'::jsonb),
      (p_product->>'price_cents')::integer, coalesce(p_product->>'status', 'draft'),
      nullif(p_product->>'seo_description', ''),
      coalesce((select max(display_order) + 1 from public.shop_products), 0))
    returning id into v_id;
  else
    update public.shop_products
    set slug            = p_product->>'slug',
        name            = p_product->>'name',
        description     = coalesce(p_product->'description', '{"type":"doc","content":[]}'::jsonb),
        price_cents     = (p_product->>'price_cents')::integer,
        status          = coalesce(p_product->>'status', 'draft'),
        seo_description = nullif(p_product->>'seo_description', '')
    where id = v_id;
    if not found then
      raise exception 'shop_admin_save_product : fiche introuvable' using errcode = 'no_data_found';
    end if;
  end if;

  delete from public.shop_product_images where product_id = v_id;
  insert into public.shop_product_images (product_id, url, alt, width, height, display_order)
  select v_id, i->>'url', coalesce(i->>'alt', ''), (i->>'width')::integer,
         (i->>'height')::integer, (o - 1)::integer
  from jsonb_array_elements(p_images) with ordinality as t (i, o);

  -- Le même verrou que la réservation : un panier et un enregistrement ne
  -- se croisent jamais sur une variante.
  perform 1 from public.shop_variants where product_id = v_id order by id for update;

  select array_agg(v.label order by v.display_order, v.label)
  into v_conflicts
  from jsonb_array_elements(p_variants) s
  join public.shop_variants v
    on v.id = nullif(s->>'id', '')::uuid and v.product_id = v_id
  where (s->>'stock')::integer is distinct from (s->>'expected_stock')::integer
    and v.stock is distinct from (s->>'expected_stock')::integer;
  if v_conflicts is not null then
    raise exception 'shop_admin_save_product : stock modifié pendant l''édition'
      using errcode = 'BPST1', detail = array_to_string(v_conflicts, ', ');
  end if;

  select coalesce(array_agg(nullif(s->>'id', '')::uuid), '{}')
  into v_kept
  from jsonb_array_elements(p_variants) s
  where nullif(s->>'id', '') is not null;

  -- Retirées du formulaire : masquées si commandées, effacées sinon.
  with archived as (
    update public.shop_variants v
    set archived = true
    where v.product_id = v_id and not (v.id = any (v_kept)) and not v.archived
      and exists (select 1 from public.shop_order_items i where i.variant_id = v.id)
    returning v.label
  )
  select array_agg(label order by label) into v_archived from archived;

  delete from public.shop_variants v
  where v.product_id = v_id and not (v.id = any (v_kept))
    and not exists (select 1 from public.shop_order_items i where i.variant_id = v.id);

  update public.shop_variants v
  set label         = s.label,
      archived      = s.archived,
      display_order = s.position,
      stock         = case when s.stock is distinct from s.expected then s.stock else v.stock end
  from (select nullif(x->>'id', '')::uuid as id, x->>'label' as label,
               coalesce((x->>'archived')::boolean, false) as archived,
               (x->>'stock')::integer as stock, (x->>'expected_stock')::integer as expected,
               (o - 1)::integer as position
        from jsonb_array_elements(p_variants) with ordinality as t (x, o)) s
  where v.id = s.id and v.product_id = v_id;

  insert into public.shop_variants (product_id, label, stock, archived, display_order)
  select v_id, x->>'label', (x->>'stock')::integer,
         coalesce((x->>'archived')::boolean, false), (o - 1)::integer
  from jsonb_array_elements(p_variants) with ordinality as t (x, o)
  where nullif(x->>'id', '') is null;

  return jsonb_build_object('id', v_id, 'archived', coalesce(to_jsonb(v_archived), '[]'::jsonb));
end;
$$;

-- Range les fiches dans l'ordre donné (les autres gardent leur place après).
create or replace function public.shop_admin_reorder_products(p_ids uuid[])
returns void
language plpgsql
set search_path = ''
as $$
begin
  if not coalesce((select public.is_admin()), false) then
    raise exception 'shop_admin_reorder_products : réservé aux admins'
      using errcode = 'insufficient_privilege';
  end if;
  update public.shop_products p
  set display_order = (o - 1)::integer
  from unnest(p_ids) with ordinality as t (id, o)
  where p.id = t.id;
end;
$$;

revoke all on function public.shop_admin_save_product(jsonb, jsonb, jsonb) from public, anon;
revoke all on function public.shop_admin_reorder_products(uuid[]) from public, anon;
grant execute on function public.shop_admin_save_product(jsonb, jsonb, jsonb) to authenticated;
grant execute on function public.shop_admin_reorder_products(uuid[]) to authenticated;

-- ============================================================
-- 11. Rétractations : « Renoncer au contrat ici » (D21)
-- ============================================================
-- Depuis le 19/06/2026, un site marchand offre une fonctionnalité de
-- rétractation en ligne (code de la consommation, L221-21 et D221-5). Chaque
-- déclaration est gardée telle que l'acheteur l'a envoyée, avec sa date et son
-- heure, et rattachée à sa commande quand le numéro et l'adresse
-- correspondent. Sinon, elle reste à rapprocher à la main au BO.
create table if not exists public.shop_withdrawals (
  id           uuid primary key default gen_random_uuid(),
  order_id     uuid references public.shop_orders (id) on delete set null,
  -- Le numéro saisi, remis en forme (« bp 42 » devient « BP-0042 »).
  order_number text not null check (char_length(order_number) between 1 and 40),
  name         text not null check (char_length(name) between 1 and 120),
  email        text not null check (char_length(email) between 3 and 320),
  -- all : toute la commande ; partial : les articles décrits dans `items`.
  scope        text not null check (scope in ('all', 'partial')),
  items        text check (char_length(items) between 1 and 500),
  submitted_at timestamptz not null default now(),
  -- L'accusé de réception envoyé par mail, ou l'erreur de Resend.
  ack_sent_at  timestamptz,
  ack_error    text check (char_length(ack_error) <= 500),
  -- Posée au BO quand l'équipe a traité la rétractation (retour, remboursement).
  handled_at   timestamptz,
  constraint shop_withdrawals_items check ((scope = 'partial') = (items is not null))
);

comment on table public.shop_withdrawals is
  'Rétractations envoyées depuis « Renoncer au contrat ici » sur bento-pop.com (docs/BOUTIQUE.md, D21).';

create index if not exists shop_withdrawals_order_idx
  on public.shop_withdrawals (order_id) where order_id is not null;
create index if not exists shop_withdrawals_submitted_idx
  on public.shop_withdrawals (submitted_at desc);

alter table public.shop_withdrawals enable row level security;

drop policy if exists "admins read shop withdrawals" on public.shop_withdrawals;
create policy "admins read shop withdrawals" on public.shop_withdrawals
  for select to authenticated
  using ((select public.is_admin()));

drop policy if exists "admins update shop withdrawals" on public.shop_withdrawals;
create policy "admins update shop withdrawals" on public.shop_withdrawals
  for update to authenticated
  using ((select public.is_admin()))
  with check ((select public.is_admin()));

-- Une déclaration ne se réécrit pas : le BO ne fait que la marquer traitée.
revoke all on public.shop_withdrawals from anon;
revoke insert, update, delete on public.shop_withdrawals from authenticated;
grant update (handled_at) on public.shop_withdrawals to authenticated;

-- Enregistre une rétractation et la rattache à sa commande : même numéro,
-- même adresse (sans tenir compte de la casse), commande payée. Une
-- commande en attente ou expirée n'a pas été conclue : la déclaration est
-- gardée, sans commande. Rend l'identifiant, la date d'envoi et la commande
-- trouvée, pour l'accusé de réception.
create or replace function public.shop_record_withdrawal(
  p_order_number text,
  p_name         text,
  p_email        text,
  p_scope        text,
  p_items        text default null
)
returns jsonb
language plpgsql
set search_path = ''
as $$
declare
  v_number text := upper(regexp_replace(coalesce(p_order_number, ''), '\s+', '', 'g'));
  v_digits text;
  v_order  public.shop_orders;
  v_row    public.shop_withdrawals;
begin
  v_digits := substring(v_number from '^BP-?0*([0-9]{1,9})$');
  if v_digits is not null then
    v_number := 'BP-' || case when char_length(v_digits) < 4 then lpad(v_digits, 4, '0') else v_digits end;
  end if;

  select * into v_order
  from public.shop_orders o
  where o.number = v_number
    and lower(o.email) = lower(btrim(p_email))
    and o.status in ('paid', 'shipped', 'ready', 'handed', 'refunded');

  insert into public.shop_withdrawals (order_id, order_number, name, email, scope, items)
  values (v_order.id, v_number, btrim(p_name), btrim(p_email), p_scope,
          case when p_scope = 'partial' then nullif(btrim(p_items), '') end)
  returning * into v_row;

  return jsonb_build_object(
    'id',           v_row.id,
    'order_number', v_row.order_number,
    'order_id',     v_row.order_id,
    'matched',      v_row.order_id is not null,
    'submitted_at', v_row.submitted_at);
end;
$$;

revoke all on function public.shop_record_withdrawal(text, text, text, text, text)
  from public, anon, authenticated;
grant execute on function public.shop_record_withdrawal(text, text, text, text, text) to service_role;
