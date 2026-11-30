#!/usr/bin/env bash
# Deux paniers se disputent le dernier exemplaire (docs/BOUTIQUE.md, D10).
#
# À lancer sur un Supabase LOCAL de la landing, migrations du dépôt
# appliquées. Le conteneur de la base se passe en argument :
#
#   supabase/scripts/check-shop-concurrence.sh supabase_db_<project_id>
#
# Le panier A réserve le dernier exemplaire et garde sa transaction ouverte
# 3 secondes ; le panier B arrive pendant ce temps. B doit attendre le verrou
# de A, puis repartir avec un refus « stock » : jamais deux réservations pour
# un seul exemplaire. Les données de l'essai sont effacées à la fin, et l'état
# ouvert ou fermé de la boutique est remis tel quel.
set -euo pipefail

DB="${1:?conteneur de la base, ex. supabase_db_bento-pop}"
SLUG="concurrence-test-$$"
psql_db() { docker exec -i "$DB" psql -U postgres -d postgres -X -q -At -v ON_ERROR_STOP=1 "$@"; }

WAS_OPEN=$(psql_db -c "select is_open from public.shop_settings where id = 'singleton'")
VARIANT=$(psql_db <<SQL
update public.shop_settings set is_open = true where id = 'singleton';
with p as (
  insert into public.shop_products (slug, name, price_cents, status)
  values ('$SLUG', 'Dernier exemplaire', 1500, 'published') returning id
)
insert into public.shop_variants (product_id, label, stock)
select id, 'Taille unique', 1 from p returning id;
SQL
)

cleanup() {
  psql_db <<SQL >/dev/null
delete from public.shop_orders o
where exists (select 1 from public.shop_order_items i
              where i.order_id = o.id and i.variant_id = '$VARIANT');
delete from public.shop_products where slug = '$SLUG';
update public.shop_settings set is_open = '$WAS_OPEN'::boolean where id = 'singleton';
SQL
}
trap cleanup EXIT

LINES="[{\"variant_id\": \"$VARIANT\", \"quantity\": 1}]"
OUT_A=$(mktemp)
OUT_B=$(mktemp)

psql_db > "$OUT_A" <<SQL &
begin;
set local role service_role;
select public.shop_reserve_order('$LINES'::jsonb, 'shipping')->>'ok';
select pg_sleep(3);
commit;
SQL
PID_A=$!

sleep 1
START=$(date +%s)
# Une erreur de B (contrainte de stock levée faute de verrou, par exemple)
# doit finir en « KO » lisible, pas couper le script.
psql_db > "$OUT_B" 2>&1 <<SQL || true
set role service_role;
select coalesce(public.shop_reserve_order('$LINES'::jsonb, 'shipping')->>'error', 'ok');
SQL
WAITED=$(( $(date +%s) - START ))
wait "$PID_A" || true

A=$(grep -E '^(true|false)$' "$OUT_A" | head -1)
B=$(grep -vE '^$' "$OUT_B" | head -1)
STOCK=$(psql_db -c "select stock from public.shop_variants where id = '$VARIANT'")
rm -f "$OUT_A" "$OUT_B"

KO=0
check() { if [ "$1" = "$2" ]; then echo "ok  $3"; else echo "KO  $3 (attendu $2, obtenu $1)"; KO=$((KO + 1)); fi; }
check "$A" "true" "A réserve le dernier exemplaire"
check "$B" "stock" "B, arrivé pendant la transaction de A, est refusé"
check "$STOCK" "0" "le stock finit à 0, jamais sous zéro"
check "$([ "$WAITED" -ge 1 ] && echo oui || echo non)" "oui" "B a attendu le verrou de A (${WAITED} s)"
echo "4 contrôles, $KO manqués"
[ "$KO" -eq 0 ]
