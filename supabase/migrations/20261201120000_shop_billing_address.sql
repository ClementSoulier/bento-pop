-- Boutique : l'adresse de facturation des commandes (docs/BOUTIQUE.md, D28).
--
-- Une facture porte le nom et l'adresse du client (art. 242 nonies A de
-- l'annexe II du CGI). Une commande en envoi n'avait que l'adresse de
-- livraison, une commande en retrait aucune. Stripe Checkout demande désormais
-- l'adresse de facturation à chaque paiement, et le webhook la garde ici.
--
-- `shop_mark_paid` prend un dernier argument facultatif, `p_billing_address`.
-- L'ancienne version à huit arguments est retirée : sinon deux fonctions du
-- même nom répondraient au même appel. Les appels sans ce dernier argument
-- (la landing d'avant ce correctif) restent valides, l'adresse reste vide.

alter table public.shop_orders
  add column if not exists billing_address jsonb;

comment on column public.shop_orders.billing_address is
  'Nom et adresse de facturation donnés à Stripe au paiement (D28) : {name, line1, line2, postal_code, city, state, country}.';

drop function if exists public.shop_mark_paid(uuid, text, text, text, text, text, jsonb, boolean);

-- `or replace` : rejouer ce fichier une seconde fois ne change rien.
create or replace function public.shop_mark_paid(
  p_order_id          uuid,
  p_session_id        text,
  p_payment_intent_id text,
  p_email             text,
  p_name              text default null,
  p_phone             text default null,
  p_shipping_address  jsonb default null,
  p_terms_accepted    boolean default false,
  p_billing_address   jsonb default null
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
      billing_address          = case when jsonb_typeof(p_billing_address) = 'object'
                                      then p_billing_address end,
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

revoke all on function public.shop_mark_paid(uuid, text, text, text, text, text, jsonb, boolean, jsonb)
  from public, anon, authenticated;
grant execute on function public.shop_mark_paid(uuid, text, text, text, text, text, jsonb, boolean, jsonb)
  to service_role;

-- PostgREST relit la structure tout de suite, sans attendre un redémarrage.
notify pgrst, 'reload schema';
