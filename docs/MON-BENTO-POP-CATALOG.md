# Mon Bento Pop — Catalogue maison

> **Statut : implémenté** (mai 2026, mobile v1.1+). Cette spec reste comme document de référence sur les décisions architecturales et le plan de déploiement initial. Voir les PRs #23 → #32 pour l'historique d'implémentation. Le strict `can_publish_bento` SQL reste volontairement non posé tant que la base d'utilisateurs n'est pas majoritairement sur 1.1.0+ ; la gate est appliquée côté UI uniquement.

Spécification du passage d'un catalogue alimenté par APIs externes (TMDb, MusicBrainz, Wikidata, OSM) à un catalogue **maison modéré**, alimenté par les utilisateurs et validé par l'équipe Bento Pop.

## 1. Objectif

Reprendre la main sur la donnée du catalogue (`items`) pour :

1. Éliminer les doublons et les données incomplètes héritées des APIs externes.
2. Garantir que chaque item visible dans la recherche est un item canonique, modéré, illustré.
3. Permettre à l'utilisateur d'ajouter ce qui lui manque (long-tail), sans pouvoir publier de contenu non modéré.

**Hors scope** : auth, bentos featured, pseudos, reports. On ne touche qu'à la couche `items + recherche + soumission + admin validation`.

## 2. Modèle de données

### 2.1 Évolution de `public.items`

```sql
alter type or create type item_status as enum (
  'draft',      -- créé en admin, pas encore prêt
  'pending',    -- proposé par un user, en attente de modération
  'validated',  -- visible en recherche publique
  'rejected',   -- refusé par un admin
  'merged'      -- fusionné dans un autre item canonique
);

alter table public.items
  add column status item_status not null default 'validated',
  add column submitted_by uuid references public.users(id) on delete set null,
  add column submitted_at timestamptz,
  add column validated_by uuid references public.admin_users(user_id) on delete set null,
  add column validated_at timestamptz,
  add column rejected_by uuid references public.admin_users(user_id) on delete set null,
  add column rejected_at timestamptz,
  add column merged_into_id uuid references public.items(id) on delete set null,
  add column image_credit text;  -- "Photo : Auteur — CC BY-SA via Wikimedia"
```

- `external_source` reste utilisé pour la traçabilité historique mais devient `'user'` ou `'admin'` pour les nouvelles soumissions, et son utilité opérationnelle disparait.
- `(external_source, external_id)` reste UNIQUE pour ne pas casser l'existant ; les nouveaux items ont `external_id = null`.

### 2.2 Aliases

```sql
create table public.item_aliases (
  id uuid primary key default gen_random_uuid(),
  item_id uuid not null references public.items(id) on delete cascade,
  alias text not null,
  created_at timestamptz not null default now(),
  unique (item_id, lower(alias))
);

create index item_aliases_trgm_idx
  on public.item_aliases using gin (alias extensions.gin_trgm_ops);
```

- Alimentée **uniquement** par l'admin :
  - manuellement via la fiche item,
  - automatiquement au moment d'un merge (les titres des items perdants deviennent des alias du gagnant).

### 2.3 Suggestion d'illustration Wikipedia

```sql
create table public.item_image_suggestions (
  id uuid primary key default gen_random_uuid(),
  item_id uuid not null references public.items(id) on delete cascade,
  source_url text not null,        -- URL Wikimedia originale
  thumbnail_url text,              -- 480px preview
  attribution text,                -- auteur + licence (à afficher mini)
  license_code text,               -- 'cc-by-sa-4.0', 'public-domain', etc.
  wikipedia_page_url text,         -- la page d'origine (pour l'admin)
  fetched_at timestamptz not null default now(),
  status text not null default 'pending' check (status in ('pending','accepted','dismissed')),
  unique (item_id, source_url)
);
```

- Le background job peut créer plusieurs suggestions par item (top N résultats).
- L'admin n'en accepte qu'une à la fois ; au moment de l'accept on télécharge l'image dans Supabase Storage.

### 2.4 Storage

Bucket privé `item-images`, lecture publique via URL signée long-vie ou via `image_url` rendue publique :

```
item-images/
  {item_id}/main.{jpg|png|webp}
```

À l'acceptation d'une suggestion : download depuis `source_url` côté Edge Function → upload Storage → mise à jour `items.image_url` (URL Supabase publique) + `items.image_credit` (depuis `attribution`).

### 2.5 Récapitulatif RLS

| Table | SELECT | INSERT | UPDATE | DELETE |
|---|---|---|---|---|
| `items` | `status='validated' OR submitted_by=auth.uid()` | authenticated, force `status='pending'` et `submitted_by=auth.uid()` | admin uniquement (service role) | admin uniquement |
| `item_aliases` | public lecture | admin uniquement | admin uniquement | admin uniquement |
| `item_image_suggestions` | admin uniquement | service role (job) + admin | admin uniquement | admin uniquement |
| `bento_items` | lecture si bento publié **et** item `validated` ; le propriétaire lit toujours | inchangé | inchangé | inchangé |

Le filtre `item validated` dans la lecture publique de `bento_items` est une ceinture/bretelle : la règle "republication impossible si un item est non validé" est appliquée à l'écriture, mais on protège quand même la lecture si une régression arrive.

## 3. Cycle de vie d'un item

```
                  ┌───────────────┐
admin crée  ───▶  │     draft     │  ──▶ validated
                  └───────────────┘

user soumet ───▶  ┌───────────────┐  validate ─▶  validated
                  │    pending    │  reject   ─▶  rejected
                  └───────────────┘
                          │
                          └─ merge ──▶ merged (→ merged_into_id)

validated  ──┬─ merge ──▶ merged (→ merged_into_id)
             └─ reject ─▶ rejected  (dépublie tous les bentos qui le portent)
```

- **`pending` est invisible en recherche** pour tout le monde, y compris l'auteur (sauf via la lecture directe par `id` dans son propre bento).
- ~~**`rejected` post-publication** dépublie tous les bentos qui le contiennent (trigger SQL : à la transition `validated → rejected`, set `published_at = null` sur les bentos concernés). Hypothèse : ça arrive rarement, c'est un cas explicite admin.~~ → jamais implémenté, relevé le 23 septembre 2026 : aucun trigger ne dépublie, et le back-office ne refuse que depuis la file des items `pending`. Mesuré le même jour en production : aucune case d'un bento publié ne porte un item refusé.
- **`merged`** : on **réécrit** physiquement `bento_items.item_id` du loser vers le winner au moment du merge (transaction). `merged_into_id` reste comme trace + redirect d'éventuels caches.
- ~~**Pas de notification user** sur refus en V1.~~ → depuis le chantier 17, l'auteur est prévenu de la validation, de la fusion et du refus de sa proposition, avec la raison d'un refus quand l'admin en donne une, cf. [`UX-17-NOTIFICATIONS-PUSH.md`](./UX-17-NOTIFICATIONS-PUSH.md). Les versions publiées n'enregistrent aucun appareil : les notifications arrivent avec la prochaine sortie store.

## 4. Flow utilisateur (mobile)

### 4.1 Recherche

`search-modal.tsx` n'appelle plus les APIs externes. Au lieu de ça :

```ts
// pseudo-code
const { data } = await supabase
  .rpc('search_items', { q: query, category_key: categoryKey, limit: 20 });
```

La fonction SQL `search_items(q text, category_key text, limit int)` :
- filtre `items.status = 'validated'` et `items.category_id = ...`,
- score par `similarity(title, q)` + `max(similarity(alias, q))` joint sur `item_aliases`,
- retourne les meilleurs résultats triés par score.

### 4.2 Pas trouvé → ajouter

Si aucun résultat ou si l'utilisateur veut quand même soumettre :

1. CTA "Ajouter `{query}`".
2. **Anti-doublon** : avant de créer, on fait un second appel `similar_items(q, category_key, threshold=0.4)`. Si match :
   - popup `On a trouvé "Inception (2010)" qui ressemble. C'est ce que tu cherchais ?`,
   - boutons : `Oui, prendre celui-là` (utilise l'item existant) / `Non, ajouter quand même`.
3. À la création : `insert into items (category_id, external_source='user', title=q, submitted_by, submitted_at, status='pending')` + insertion immédiate dans `bento_items` du user.
4. Le composer affiche le slot avec un badge `En attente de validation` et désactive le bouton `Publier`. Depuis le chantier 18, un bento complet dont un item attend peut sortir tout seul à la validation (§4.3).

### 4.3 Composition / publication

- Le bento est publiable si et seulement si **tous** les `bento_items` pointent vers des items `status='validated'`.
- Côté UI : le bouton "Publier" est disabled tant qu'il y a un slot pending, avec tooltip explicite. Depuis le chantier 18, un bento complet dont un item attend a trois états : « En attente de validation » tant que la base ne l'a pas marqué, « Publication à la validation » une fois marqué, et, pour un compte sans profil, « Publier dès la validation », qui mène au pseudo.
- ~~Côté SQL : la mutation `set published_at = now()` est gardée par une fonction `can_publish_bento(bento_id) returns boolean`.~~ Jamais écrite, relevé le 26 septembre 2026 : la garde vit dans l'app, et la 0.1.0, qui ne connaît pas l'attente, publierait en erreur. Suivi du chantier 18.
- **La publication à la validation** (chantier 18, en production depuis le 26 septembre 2026) : un bento complet dont un item attend porte une marque, `publish_on_validation_at`, que pose la nouvelle app (`mark_publish_on_validation`). À la validation ou à la fusion de son dernier item en attente, la base le publie elle-même, `published_at` et `auto_published_at` à la date de la validation, si plus rien n'y attend ni n'y est refusé. La marque tombe quand l'auteur remplace l'item en attente ou vide une case, et au refus. Un bento d'édition suit la même règle sur ses propres cases. La 1.1 et la 0.1.0 ne marquent rien : leurs bentos gardent le comportement d'avant.

### 4.4 Que voit l'utilisateur si son item est validé / refusé ?

- **Validé** : une notification le prévient, « Proposition validée », l'item nommé dessous, et son tap ouvre le composer sur la case (chantier 17). À l'ouverture de l'app, le badge disparaît et le bouton "Publier" est dispo, brouillon sans profil compris depuis qu'il relit ses propositions en base (chantier 17, D25). **Quand la validation publie son bento** (§4.3), la notification dit « Bento publié », et son tap ouvre la page publique du bento ; l'app dit alors « En ligne » et « Voir mon bento public » (chantier 18).
- **Refusé** : une notification le prévient, raison comprise quand l'admin en donne une, et son tap ouvre la recherche sur la case (chantier 17). ~~Le `bento_items` correspondant est supprimé par un trigger ou par l'action admin.~~ Rien ne supprime le `bento_items`, relevé le 23 septembre 2026 : l'item refusé disparaît pour tous les autres lecteurs par la RLS, mais son auteur peut toujours le lire. C'est l'app qui vide la case (chantier 17, D28) ; avant, l'auteur voyait son item refusé comme accepté.
- **Mergé** : transparent (le `item_id` a été réécrit vers le canonique).

## 5. Flow admin (apps/admin)

Nouvelle section dans l'admin : **Catalogue**, avec 3 sous-pages.

### 5.1 `/catalogue/queue` — file de modération

Liste des `items where status = 'pending'`, triés par défaut **FIFO** (`submitted_at ASC`).

Filtres :
- par catégorie,
- recherche libre,
- "regrouper par similarité" (similarity > 0.5 sur le titre, pour faciliter les merges immédiats).

Pour chaque item, panneau latéral montrant :
- Le titre soumis et la catégorie.
- L'auteur (pseudo) + lien vers son profil.
- **Items similaires** déjà validés (top 5 par similarity), pour offrir un merge immédiat plutôt qu'une validation en doublon.
- Les suggestions d'illustration Wikipedia déjà préparées en background (cf. §6).

Actions disponibles :
- `Valider` (avec ou sans modif titre/sous-titre/année/image),
- `Refuser` (prompt optionnel `Bloquer aussi {pseudo} ?` qui marque l'user comme `blocked` — réutilise le mécanisme existant des blocked_pseudos),
- `Fusionner avec existant` (ouvre un sélecteur d'item validé).

### 5.2 `/catalogue/items` — catalogue complet

Liste paginée de tous les items, filtres par status et catégorie. Édition fiche par fiche : titre, sous-titre, année, image (upload manuel ou via suggestion), aliases (ajout/suppression).

### 5.3 `/catalogue/merge` — outil de fusion

UI :
1. Recherche d'items (toutes catégories, tous statuts sauf `merged`).
2. Sélection multiple (checkbox).
3. Choix du **canonique** (radio).
4. Preview du résultat : `N items → 1, M bento_items réécrits, K alias créés`.
5. Confirmation.

Côté SQL, fonction `admin_merge_items(canonical_id uuid, loser_ids uuid[])` (security definer, callable admin only) :

```sql
-- En une transaction :
update bento_items set item_id = canonical
  where item_id = any(loser_ids);
insert into item_aliases (item_id, alias)
  select canonical, title from items where id = any(loser_ids)
  on conflict do nothing;
update items
  set status = 'merged', merged_into_id = canonical
  where id = any(loser_ids);
```

### 5.4 Création admin manuelle

Sur `/catalogue/items` : bouton `Nouveau`. Crée un item `status='draft'`, l'admin remplit tout, valide quand prêt → `status='validated'`. Un `draft` n'apparait jamais dans la recherche user ni dans la queue user.

### 5.5 Permissions

- `role='admin'` : tout.
- `role='editor'` : valider/refuser/éditer items, mais pas le merge ni le bloc user (à confirmer plus tard si besoin).

## 6. Suggestion d'illustration Wikipedia (background)

### 6.1 Stratégie de source

**MediaWiki Search API** (Wikipedia FR puis EN) comme source principale :
- Plus large couverture qu'une recherche Wikidata pure (notamment pour les artistes, lieux peu connus).
- API simple, sans authentification.

Pour chaque résultat top 3 :
1. `https://fr.wikipedia.org/w/api.php?action=query&titles={title}&prop=pageimages|pageprops&pithumbsize=480`
2. Récupère `thumbnail.source` et `pageimage`.
3. Pour les crédits : `action=query&titles=File:{pageimage}&prop=imageinfo&iiprop=extmetadata` → `Artist`, `LicenseShortName`.

Si rien trouvé en FR, retry en EN.

Wikidata (P18) en backup V2 si la couverture FR/EN ne suffit pas pour les artistes français de niche par exemple.

### 6.2 Déclenchement

> **Périmé (septembre 2026)** : le Database Webhook n'a jamais été posé, et l'Edge Function a été supprimée au profit de `apps/admin/src/lib/wikimedia.ts`. Voir §10.3.

Edge Function Supabase `suggest-item-image`, déclenchée par un **Database Webhook** sur `items` INSERT où `status = 'pending' OR status = 'draft'`.

La fonction :
1. Cherche dans Wikipedia avec `items.title + ' ' + categorie_label` (ex: `"Inception film"`).
2. Pour les 3 meilleurs candidats, insère dans `item_image_suggestions` (status `pending`).
3. Pas de download de l'image à ce stade (on garde juste l'URL et les métadonnées).

### 6.3 Acceptation côté admin

L'admin voit les suggestions dans la fiche item. Click `Utiliser celle-ci` :
- Edge Function `accept-item-image(item_id, suggestion_id)` : download depuis `source_url`, upload vers `item-images/{item_id}/main.ext`, set `items.image_url` + `items.image_credit = attribution`.
- Suggestion passe en `accepted`, les autres `pending` du même item passent en `dismissed`.

Si aucune suggestion ne convient → upload manuel via le formulaire (image_credit reste vide ou à remplir à la main).

### 6.4 Affichage du crédit

Si `items.image_credit` n'est pas null, il se lit :

- **dans l'app et sa version web**, dans la fiche d'une case, sous l'image entière (chantier 53) ; les cases ne l'écrivent plus depuis le 15 décembre 2026, pour laisser la place au titre ;
- **sur l'image partagée**, en bas de chaque case : elle circule sans la fiche, et la licence des photos de Wikimedia demande leur auteur ;
- **sur la page publique du site**, sous la boîte (`BentoAttributions.tsx`).

## 7. Migration de l'existant

### 7.1 Migration SQL

`supabase/migrations/2026MMDDHHMMSS_items_catalog_maison.sql` (mobile project) :
1. Crée le type `item_status`.
2. Alter `items` (cf. §2.1) — toutes les lignes existantes prennent `status = 'validated'` (default).
3. Crée `item_aliases`, `item_image_suggestions`.
4. Trigger sur transition `validated → rejected` qui dépublie les bentos concernés.
5. Trigger sur insert de `bento_items` qui interdit `published_at != null` si l'item n'est pas `validated`.
6. Met à jour les RLS (cf. §2.5).
7. Crée les fonctions `search_items`, `similar_items`, `admin_merge_items`, `can_publish_bento`.
8. Configure le bucket Storage `item-images`.

### 7.2 Nettoyage code

À supprimer (ou réduire au strict nécessaire) :

```
apps/mobile/src/api/
  ├─ tmdb.ts          [DELETE]
  ├─ musicbrainz.ts   [DELETE]
  ├─ osm.ts           [DELETE]
  ├─ wikidata.ts      [DELETE]
  ├─ wikipedia.ts     [DELETE]
  ├─ search.ts        [DELETE]
  ├─ types.ts         [DELETE]
  └─ items.ts         [NEW] -- wrapper Supabase pour search/submit
```

- `apps/mobile/app/search-modal.tsx` : refactor pour utiliser le wrapper Supabase + gérer la branche "ajouter".
- `apps/mobile/.env.example` : retirer les clés TMDb/MusicBrainz/etc.
- `bento_categories.api_source` : on garde la colonne pour mémoire historique mais on n'en dépend plus côté code. À terme, drop dans une migration V2.

### 7.3 Données

- Items existants : tous `status = 'validated'` (cf. §7.1).
- Aucune purge automatique : si on repère des doublons hérités des APIs, on les nettoie au cas par cas via l'outil de merge admin (§5.3).

## 8. Plan d'implémentation suggéré

Ordre proposé, chaque étape mergeable indépendamment :

1. **Migration SQL** + RLS + seed minimal (PR `feat/catalog-schema`).
2. **Wrapper mobile `items.ts`** + recherche côté app branchée sur Supabase, **sans** flow de soumission. La recherche revient juste sur les items existants. Permet de retirer les APIs externes dès cette étape (PR `feat/mobile-search-supabase`).
3. **Flow soumission user** + popup anti-doublon + badge bento (PR `feat/mobile-item-submission`).
4. **Admin queue + fiche item + validate/reject** (PR `feat/admin-catalog-queue`).
5. **Outil merge admin** + fonction SQL (PR `feat/admin-catalog-merge`).
6. **Edge Function Wikipedia + acceptation admin + Storage** (PR `feat/admin-wikipedia-suggestions`).
7. **Affichage crédit photo** sur la landing + le profil public mobile (PR `feat/image-credit-display`).
8. Nettoyage final : drop colonnes/fichiers devenus inutiles (PR `chore/catalog-cleanup`).

## 9. Questions ouvertes / V2

- ~~Notifications utilisateur (push Expo) sur validation/refus.~~ → fait au chantier 17, cf. [`UX-17-NOTIFICATIONS-PUSH.md`](./UX-17-NOTIFICATIONS-PUSH.md) : validation, fusion et refus, plus la sortie d'une édition.
- Auto-rejet des items pending non-référencés dans un bento depuis > 7 jours.
- Quotas anti-abus automatiques (combien d'items pending par user).
- ~~Wikidata P18 + P31 sanity check comme deuxième source d'illustration.~~ → fait autrement, cf. §10 (description Wikidata comme contrôle de type).
- ~~Suggestion de merge automatique côté admin via similarity > 0.7 + même catégorie.~~ → fait, cf. §10.
- ~~Source d'images dédiée pour `film` / `series` (TMDb), là où Wikimedia n'a structurellement rien de réutilisable.~~ → fait, cf. §10.2.
- Possibilité pour l'admin de "promouvoir" un alias en titre principal (utile si l'admin change d'avis sur le canonique).

## 10. Automatisation du catalogue (septembre 2026)

Trois scripts Node dans `apps/admin/scripts/`, plus un écran de revue en BO.
Ils tapent le projet Supabase mobile en REST avec la service-role
(`MOBILE_SUPABASE_URL` / `MOBILE_SUPABASE_SERVICE_ROLE_KEY` dans
`apps/admin/.env`). Tous sont en dry-run par défaut : sans `--apply`, rien
n'est écrit.

```bash
pnpm --filter @bento-pop/admin catalog:audit               # état des lieux, lecture seule
pnpm --filter @bento-pop/admin catalog:merge               # doublons : ce qui serait fusionné
pnpm --filter @bento-pop/admin catalog:merge -- --apply
pnpm --filter @bento-pop/admin catalog:merge -- --same-image --apply
pnpm --filter @bento-pop/admin catalog:images -- --limit 10
pnpm --filter @bento-pop/admin catalog:images -- --apply --category place
pnpm --filter @bento-pop/admin catalog:images -- --rehost --apply   # mise en règle du stock
```

Le mode `--rehost` ne cherche rien : il rapatrie dans notre bucket les
images qui pointaient encore sur `upload.wikimedia.org` (héritage des APIs
externes) et leur pose enfin leur crédit. Wikimedia demande de ne pas être
hotlinké par une app, et une image CC BY-SA affichée sans attribution n'est
pas en règle. Les fichiers servis depuis un wiki local (`/wikipedia/en/`)
ne sont pas sur Commons : ce sont des fichiers en fair use, le script les
signale et n'y touche pas.

### 10.1 Dédoublonnage : deux niveaux de confiance

La similarité trigramme seule ne suffit pas à décider : `Rocky 2` et
`Rocky 3` sont à 0.86 l'un de l'autre. Le script sépare donc :

- **Fusion automatique** (`catalog:merge --apply`) : uniquement les titres
  identiques une fois neutralisés casse, accents, ponctuation et année entre
  parenthèses (`joueur du grenier` = `Joueur du Grenier`). Aucune perte
  possible, c'est le doublon d'import ou de saisie.
- **Même illustration** (`catalog:merge --same-image`) : deux items d'une
  même catégorie qui portent la même image sont le même item. Signal gratuit
  depuis que les affiches sont posées automatiquement, et il rattrape ce que
  la similarité de titre rate (« V pour Vendetta » et « V for Vendetta » sont
  à 0.53, sous le seuil). Hors défaut parce qu'il dépend d'un état du
  catalogue plutôt que du seul contenu des items.
- **Suggestion** (rapport `catalog:audit`) : score ≥ 0.55 sans être
  identique. Listé pour arbitrage humain, jamais appliqué.

Garde-fous communs, qui bloquent la fusion dans les deux cas : catégories
différentes, numérotation de franchise différente (chiffres arabes ou
romains), années renseignées et contradictoires, sous-titres renseignés et
contradictoires.

Le canonique est choisi dans cet ordre : le plus référencé dans les bentos,
puis illustré, puis complet, puis le plus ancien. Il hérite ensuite de ce
qui lui manque (image + crédit, année, sous-titre) et des alias de ses
perdants, et prend la meilleure graphie du groupe comme titre affiché
(`joueur du grenier` → `Joueur du Grenier`), l'ancienne devenant un alias.

L'héritage est aussi implémenté côté SQL par la migration
`20260907000000_admin_merge_items_enrichment.sql`, pour que le bouton
« fusionner » du BO se comporte comme le script.

### 10.2 Illustrations : Commons uniquement

`catalog:images` traite les items sans `image_url`, les plus utilisés dans
les bentos d'abord :

1. recherche Wikipedia FR puis EN, avec un indice de catégorie dans la
   requête (`Seven film`) ;
2. typage du candidat par sa **description Wikidata** (« film de Christopher
   Nolan », « vidéaste web française », « commune de France »), comparée à un
   motif par catégorie. C'est ce qui écarte les homonymes ;
3. **le fichier doit être hébergé sur Wikimedia Commons**. Commons n'accepte
   que du réutilisable ; en.wikipedia héberge en local les affiches et
   pochettes sous fair use, qu'on n'a pas le droit de republier. Un fichier
   absent de Commons est écarté ;
4. si titre (similarité ≥ 0.75), type, année et sous-titre concordent :
   téléchargement du rendu 800px, upload dans `item-images/{id}/main.ext`,
   `image_url` + `image_credit` posés sur l'item ;
5. sinon les candidats partent dans `item_image_suggestions` (`pending`).

**`film` et `series` ne passent pas par Wikimedia mais par TMDb.** L'affiche
n'étant jamais libre, ce que Commons propose pour ces pages est une image de
substitution, et 2 acceptations sur 3 étaient fausses (« Braveheart »
renvoyait le film de 1925 tombé dans le domaine public, « Iron Man » une
photo de cosplay).

Le chemin TMDb est plus simple et plus sûr : on interroge `/search/movie` ou
`/search/tv`, donc le type est garanti, et l'année sert à départager
homonymes et remakes (une année d'écart tolérée, TMDb datant la sortie
salle). Auto-acceptation si la similarité de titre est ≥ 0.75 et que l'année
concorde. **L'affiche reste servie par le CDN TMDb** plutôt que copiée dans
notre bucket : c'est ce que font déjà les items historiques, c'est prévu
pour par TMDb, et ça évite de payer l'egress Supabase sur des images qui ne
nous appartiennent pas. Crédit posé : `Affiche : The Movie Database (TMDb)`,
la mention complète exigée par leurs CGU vivant dans l'écran Crédits de
l'app.

Le token est le `EXPO_PUBLIC_TMDB_TOKEN` de `apps/mobile/.env` (token de
lecture v4), lu directement par le script pour ne pas le dupliquer. Il peut
être surchargé par `TMDB_READ_TOKEN` dans l'env du BO. Sans token, les deux
catégories retombent sur Wikimedia en suggestions uniquement.

### 10.3 Revue en BO

`/catalogue/illustrations` liste les items qui ont des suggestions
`pending`, triés par nombre de bentos. Une carte par item, ses candidats
avec vignette, description Wikidata, crédit et lien vers l'article : un clic
pour retenir une image (copiée dans le bucket, créditée), un clic pour tout
écarter. Un item illustré entre-temps sort de la file automatiquement.

La recherche live depuis la file de modération applique le même filtre
Commons et affiche la description Wikidata. Elle vit dans
`apps/admin/src/lib/wikimedia.ts` et non plus dans l'Edge Function
`suggest-item-image`, qui a été supprimée : elle n'avait besoin ni de secret
ni d'accès base, donc la garder imposait un artefact à déployer à part sur
Supabase, avec un compte qui n'est pas forcément celui du poste de travail.
Côté BO, le correctif part avec le déploiement Coolify habituel.

L'instance déployée sur le projet mobile n'appelle plus rien et n'écrit
rien ; elle peut être supprimée depuis le dashboard (Edge Functions →
suggest-item-image → Delete) quand l'occasion se présente.

## 11. Sous-titres (septembre 2026)

Le sous-titre est la seule ligne d'information sous le titre d'un élément :
dans les cases du composer, du fil et des bentos publics de l'app, dans les
résultats de recherche, sur la page publique de la landing et dans son image
de partage. Il tient sur une ligne, le reste est coupé. Mesuré le
17 septembre 2026 sur `bento-pop.com/u/dark_hifus`, à 375 px de large : une
case d'une rangée à deux en affiche environ 23 caractères (la case Artiste du
bento principal), une case d'une rangée à trois environ 16.

### 11.1 La règle

Arbitrée par Clément le 17 septembre 2026.

- **En français, court, et seulement quand il est sûr.** Sinon aucun
  sous-titre, ce qui est un cas normal. Jamais de code (« JP »), de
  vocabulaire de base de données (« Person ») ni de texte en anglais.
- **Ce qu'il dit dépend du type** :

| Type | Sous-titre | Exemples |
|---|---|---|
| Film, Série | l'année de sortie | 2010 |
| Personne | le rôle, en minuscules, avec la nationalité quand elle tient et qu'elle est sûre | rappeur français, compositeur de films |
| Chanson | l'artiste, sans année | Linkin Park |
| Lieu | le pays, dans sa forme courante | États-Unis |
| Livre | l'auteur | Victor Hugo |
| Jeu vidéo | le studio, rien quand il prête à discussion | Nintendo |
| Plat, Activité | rien | |

Les trois dernières lignes sont celles des listes de départ du chantier 15
(§5.7 de `UX-15-NOUVELLES-CATEGORIES.md`). Une chanson ne reprend pas
l'année : celle des anciens imports était souvent celle d'une réédition, et
une année douteuse est pire qu'une année absente. Les descriptions de
créateurs héritées de Wikidata (« vidéaste web et musicien français ») restent
telles quelles, même quand la petite case les coupe.

### 11.2 L'inventaire du 17 septembre 2026

Relevé en lecture seule (GET PostgREST, clé anonyme) après avoir vu
« 浦沢直樹 · JP · Person » sur la page de dark_hifus : 277 items validés, dont
151 avec un sous-titre, et 27 bentos publiés. Les types Jeu vidéo, Livre,
Plat et Activité n'avaient encore aucun item validé.

| Case d'origine | Items | Avec sous-titre | Source | Constat |
|---|---|---|---|---|
| Artiste | 48 | 25 | MusicBrainz | « pays · type · précision », en anglais, sur 19 des 27 bentos publiés |
| Créateur | 39 | 24 | Wikidata | en français, dont 4 hors sujet : Botch (en anglais), Ego, J., Laos |
| Chanson | 54 | 32 | MusicBrainz | « artiste · année », année fausse pour au moins 4 (Lithium 1994 pour 1991) |
| Film | 53 | 30 | TMDb | année de sortie |
| Série | 43 | 22 | TMDb | année de sortie |
| Lieu | 40 | 17 | OSM | pays en français, dont 2 « États-Unis d'Amérique » coupés sur téléphone |

Les items proposés depuis l'app n'ont presque jamais de sous-titre : 5 sur
130. Ces formats ne se recréent plus, les versions publiées n'appelant plus
aucune API (vérifié sur le code de la 0.1.0 du Play Store) : ils ne peuvent
revenir que par une saisie au back-office.

### 11.3 Le correctif

`apps/mobile/supabase/corrections/20260917130000_sous_titres_catalogue.sql`
change la seule colonne `subtitle` de 55 items, sans rien supprimer :

- **25 artistes** : 20 rôles (« mangaka japonais », « compositeur de
  films »…) et 5 sous-titres vidés faute de certitude ([unknown],
  AJ DiSpirito, Alan Lee, Interstate Intercourse, Yuston XIII) ;
- **5 créateurs** : les 4 descriptions hors sujet vidées, « Streameuse
  québécoise » en minuscule ;
- **23 chansons** : l'année retirée, l'artiste gardé ;
- **2 lieux** : « États-Unis d'Amérique » devient « États-Unis ».

Ce n'est pas une migration : aucun schéma ne change, et ces identifiants
n'existent qu'en production. Aucun outil ne lit le dossier `corrections/`.
Le fichier porte son mode d'emploi : aperçu en lecture seule, écriture qui
n'écrase jamais une retouche faite entre-temps, contrôle, retour arrière. Il
a été éprouvé sur le Supabase local, dans une transaction annulée.

**Appliqué en production le 17 septembre 2026**, par le serveur MCP, sur le
feu vert de Clément :

- la requête A a rendu les 55 items `validated`, et un doublon « Daft Punk »
  au statut `merged` qui portait le même sous-titre anglais, laissé tel quel
  puisqu'il ne s'affiche nulle part ;
- la requête B a écrit les 55 items, sans en ignorer aucun, et A relancée ne
  rend plus que ce doublon ;
- vérifié ensuite par GET : les 55 sous-titres sont ceux du fichier, et les
  222 autres items visibles n'ont pas bougé ;
- la page de dark_hifus affiche « 浦沢直樹 · mangaka japonais » depuis sa
  régénération, sous-titre entier à 375 px.

Restent hors du correctif : la colonne `year` des chansons, qui garde ces
années douteuses mais ne s'affiche nulle part hors du back-office, et le
titre « [unknown] », qui s'affiche vide (suivi ouvert par le chantier 7 dans
la roadmap).

## 12. Relecture du catalogue (décembre 2026)

Relecture complète des items validés le 1er décembre 2026, demandée par
Clément avant d'enrichir la base de plus de 500 items : doublons, coquilles,
items sans existence, orthographe, casse, sous-titres et illustrations.

### 12.1 Les règles arbitrées

Arbitrées par Clément le 1er décembre 2026, en plus du §11 :

- **Titre** : celui de la sortie en France, celui de l'affiche française de
  TMDb (« Rick et Morty », « Moi, quand je me réincarne en Slime »). Le titre
  original passe en alias, la recherche trouve les deux.
- **Casse** : majuscule aux noms propres, pas de tout-majuscule sauf pour un
  sigle (PLK, S.W.A.T., GTA). Une graphie stylisée (GIMS, ROSALÍA, AIZO,
  blink-182) devient « Gims », « Rosalía », « Aizo », « Blink-182 », et
  l'ancienne graphie reste en alias. Un nom en écriture japonaise passe en
  alphabet latin (« Naoki Urasawa »), l'original en alias.
- **Typographie française** : espace avant les deux-points (« Avengers :
  Endgame »).
- **Images**, par type :

| Type | Source | Hébergement | Crédit |
|---|---|---|---|
| Film, Série | affiche TMDb | CDN TMDb | `Affiche : The Movie Database (TMDb)` |
| Chanson | pochette Deezer | CDN Deezer | `Pochette : Deezer` |
| Personne célèbre, lieu | photo libre de Wikimedia Commons | bucket `item-images` | `Photo : auteur (licence), via Wikimedia Commons` |
| Artiste sans photo libre | photo d'artiste Deezer | CDN Deezer | `Photo : Deezer` |
| Créateur sans photo libre | avatar public de sa chaîne | bucket `item-images` | `Image : chaîne YouTube de X` |

  Une pochette n'est jamais libre de droits : comme l'affiche TMDb, elle reste
  servie par le CDN de son fournisseur et sert à identifier l'œuvre. Un
  avatar de chaîne se retire si le créateur le demande. Une image fausse vaut
  moins que pas d'image : un drapeau ou une carte à la place d'une photo de
  ville, un homonyme, ou un mot pris au pied de la lettre (« Lithium »
  illustré par le métal, « Papercut » par une coupure au doigt).
- **Items sans existence** : refusés s'ils ne sont dans aucun bento, gardés
  en l'état sinon, pour ne pas vider une case.

`cdn-images.dzcdn.net` a rejoint les hôtes d'images de la landing
(`next.config.ts`, `src/lib/images.ts`, `src/lib/og/images.ts`), limité aux
chemins `/images/cover/` et `/images/artist/`.

### 12.2 L'inventaire du 1er décembre 2026

Relevé en lecture seule (GET PostgREST, clé anonyme) : 367 items validés,
202 cases de bentos publiés. Les brouillons, les propositions en attente et
les bentos non publiés ne se lisent pas à la clé anonyme. Chaque nom ou titre
douteux a été vérifié par une recherche web, et chaque image regardée sur
une planche contact.

- **5 doublons** : « Kimi no na wa » et « Your Name », « Ryan reynolds » et
  « Rayan rainolds », deux « Cherish in the Dark » de CG5, « One piece » et
  « one piece (anime) », « le seigneur des anneaux » et « La Communauté de
  l'anneau ». Pour les deux derniers, l'affiche avait été posée par
  `catalog:images` sur le seul titre (la série en prises de vue réelles de
  2023, le dessin animé de 1978) : c'est elle qui faisait croire à deux
  œuvres distinctes.
- **Coquilles** : « inglorious basterds », « true man show », « qui veux la
  peau de roger rabbit », « red hot chilli pepers », « la légende de kora »,
  « l'assassinphonie » (L'Assasymphonie), « Telegraph Dow in the Rivers »
  (Down in the River, du groupe Telegraph), « Edgard Yves » (Edgar-Yves),
  « Cocotte » (Cocottee)…
- **Mal rangés** : Bad Bunny et Chappell Roan, deux artistes, rangés en
  chansons.
- **Sans existence ou introuvables** : « chap » (saisie interrompue de
  Chappell Roan), « TeLeDire » et « retour vers le futur & les choristes »
  (deux films en un item), refusés ; « Laos » (le pays, pris dans Wikidata en
  créateur), « J. », « [unknown] », « G G. G », « Interstate Intercourse »,
  gardés parce qu'un bento publié les porte, et « samsung » (une marque, en
  créateur), « dawns7 », « Marko Ventura », gardés parce qu'un bento non
  publié les porte (trouvé à l'aperçu en production).
- **Sous-titres hors règle** : un réalisateur à la place de l'année (5
  films), « Sitcom », « Série Netflix » ou « Série CBS » à la place de
  l'année, « Ville de France » au lieu du pays, « Chanteuse » au lieu
  d'« Indila », rôles en majuscule ; environ 80 sous-titres manquants.
- **Images** : 116 items sans image ; 22 à remplacer (10 fausses, 7
  drapeaux ou cartes, 5 fichiers en usage loyal servis depuis en.wikipedia et
  1 pochette Cover Art Archive).

### 12.3 Le correctif

`apps/mobile/supabase/corrections/20261201120000_relecture_catalogue.sql`,
généré depuis la table de relecture (hors dépôt, dans
`~/.cache/bento-recette/catalogue-relecture/`) :

- 233 items aux textes corrigés (titre, sous-titre, année), dont les deux
  artistes rangés en chansons ;
- 51 alias (ancienne graphie, titre original) ;
- 86 images servies par TMDb ou Deezer ;
- 37 images proposées en suggestion, à retenir d'un clic dans
  `/catalogue/illustrations`, qui les copie dans le bucket ; les 9 items qui
  portaient une image fausse la perdent en attendant, la file n'affichant que
  les items sans image ;
- 5 fusions par `admin_merge_items` et 3 refus.

Même mode d'emploi qu'au §11.3 : aperçu, écriture en un bloc tout ou rien
qui s'arrête si un item a changé depuis l'aperçu, contrôle, retour arrière
(sauf les fusions). Éprouvé sur le Supabase local avec les 367 items de
production, dans une transaction annulée : compteurs justes, et le retour
arrière rend l'état d'origine à l'item près. Les auteurs des items fusionnés
ou refusés reçoivent la notification de modération habituelle.

**Appliqué en production le 1er décembre 2026**, dans l'éditeur SQL du
dashboard Supabase (le serveur MCP refusait la connexion), chaque requête
collée puis contrôlée par son empreinte SHA-1 avant d'être lancée :

- l'aperçu A a trouvé 3 des 6 refus prévus dans des bentos non publiés ; ils
  ont été retirés de la liste, et A relancé a rendu tous ses compteurs
  justes ;
- l'écriture B est passée sans exception, le contrôle C a rendu 233 textes,
  86 images, 37 suggestions, 5 perdants fusionnés et 3 refus, soit 359 items
  validés ;
- 20 des 37 suggestions pointaient vers une adresse fausse : des vignettes
  Commons de 800 px construites à la main, que Wikimedia refuse désormais (il
  n'accepte que des largeurs standard comme 960 ou 1 280 px ; l'API, elle, y
  arrondit seule), et un avatar mal découpé. Corrigées en base, puis les 37
  retenues dans `/catalogue/illustrations` ; les 8 suggestions anciennes et
  fausses de la file (« Sora (IA) », la lettre « J », « The Secret
  Garden »…) ont été écartées ;
- vérifié ensuite par GET à la clé anonyme : 359 items visibles, aucun écart
  avec la table de relecture, 178 images dans le bucket, 106 chez TMDb, 60
  chez Deezer, 15 items sans image faute de source sûre.

Le catalogue ne comptait ni brouillon ni proposition en attente : les 359
items validés sont tout le catalogue.

## 13. Enrichissement du catalogue (décembre 2026)

Le 1er décembre 2026, juste après la relecture (§12), le catalogue est passé
de 359 à 978 items validés.

### 13.1 Les arbitrages

Arbitrés par Clément le 1er décembre 2026 :

- **Répartition** : environ 670 candidats, livres compris. 168 films, 89
  séries, 174 chansons, 44 personnes et 33 lieux rédigés pour l'occasion, avec
  une part Noël pour l'édition en cours ; les 110 jeux vidéo et 110 livres des
  listes du chantier 15 (`apps/admin/src/lib/starter-lists/`), jamais
  importées jusque-là.
- **Statut** : validé quand le candidat concorde avec sa source d'image,
  brouillon sinon, à trancher au back-office.
- **Image des jeux vidéo** : la jaquette de la fiche Steam, servie par le CDN
  de Steam. Pour les livres, sur le même principe, la couverture d'Open
  Library.

Les données restent internes (§1 et chantier 15) : les listes sont saisies à
la main, les sources externes ne servent qu'à vérifier un candidat et à
l'illustrer.

### 13.2 La vérification, type par type

| Type | Source | Concordance | Image | Crédit |
|---|---|---|---|---|
| Film, Série | TMDb | titre (FR ou original) à 0,75, année à un an près | affiche, CDN TMDb | `Affiche : The Movie Database (TMDb)` |
| Chanson | Deezer | titre et artiste ; l'album d'origine plutôt qu'un live ou une compilation | pochette, CDN Deezer | `Pochette : Deezer` |
| Jeu vidéo | Steam | nom exact, ou suffixe de réédition (Remastered, Director's Cut, Royal…) ; quelques compilations choisies à la main | jaquette `library_600x900`, sinon `header`, CDN Steam | `Jaquette : Steam` |
| Livre | Open Library | titre et auteur | couverture, CDN Open Library | `Couverture : Open Library` |
| Personne, Lieu | Wikipédia FR | article existant, hors homonymie | photo Commons en 960 px, copiée dans le bucket | `Photo : auteur (licence), via Wikimedia Commons` |

Chaque image a été regardée sur une planche contact. Les pièges relevés :

- un titre seul trompe : « Mortal Kombat » tombe sur Mortal Kombat 1, « Tomb
  Raider » (Core Design, 1996) sur le reboot de 2013, « Doom » sur celui de
  2016. Dans le doute, brouillon sans image ;
- une pochette de compilation ou une reprise remonte souvent en premier
  (« Bande organisée 2 », une reprise de « Snake Eater ») : l'album d'origine
  se cherche explicitement ;
- l'image de tête d'un article de ville est souvent un drapeau ou un blason
  (Vienne, Berlin, Rio…) : remplacée par une photo choisie sur Commons ;
- Wikimedia limite le débit de son API : grouper les titres (jusqu'à 50 par
  requête) plutôt qu'une requête par item ;
- une vignette servie par `thumb.wikimedia.org` échoue à l'acceptation au
  back-office ; le même chemin sur `upload.wikimedia.org` passe.

Les hôtes `shared.akamai.steamstatic.com` (`/store_item_assets/steam/apps/`)
et `covers.openlibrary.org` (`/b/id/`) ont rejoint ceux de la landing, comme
Deezer au §12.

### 13.3 Le résultat

`apps/mobile/supabase/corrections/20261201180000_enrichissement_catalogue.sql`,
généré depuis les listes vérifiées (hors dépôt, dans
`~/.cache/bento-recette/catalogue-relecture/enrichissement/`). Chaque item
arrive en source `admin`, sans case d'origine, avec un identifiant
`starter:<type>:<titre>` (plus l'année pour un film ou une série, l'artiste
pour une chanson) : relancer l'écriture ne crée rien de plus. Un candidat dont
le titre existe déjà dans le type, quel que soit son statut, est sauté.

**Appliqué en production le 1er décembre 2026**, par l'éditeur SQL du
dashboard, après une épreuve en local dans une transaction annulée :

| Type | Validés | Brouillons | Illustrés |
|---|---|---|---|
| Films | 161 | 0 | 161 |
| Séries | 82 | 0 | 82 |
| Chansons | 163 | 6 | 163 |
| Jeux vidéo | 63 | 47 | 63 |
| Livres | 73 | 37 | 69 |
| Personnes | 44 | 0 | 43 |
| Lieux | 33 | 0 | 31 |
| **Total** | **619** | **90** | **612** |

Les 90 brouillons sont surtout des exclusivités Nintendo et des jeux absents
de Steam, des livres qu'Open Library ne connaît que sous leur titre anglais,
cinq musiques de jeu absentes de Deezer en version originale et « Ces soirées-là ». Ils restent
invisibles dans la recherche jusqu'à leur validation au back-office. Les jeux
vidéo et les livres ne sont cherchables que lorsque leur type est actif.

### 13.4 Les types ouverts et les jeux sans fiche Steam

Le même jour, sur la demande de Clément :

- **Les quatre types du chantier 15 sont actifs** (`item_types.is_active`) :
  Jeu vidéo, Livre, Plat et Activité. Avant, la case « Jeu au pied du
  sapin » de l'édition de Noël ne trouvait aucun jeu : `search_items` et
  `popular_items` ignorent un type inactif. Plat et Activité restent vides ;
  leurs listes de départ attendent dans `starter-lists/`.
- **Les jeux absents de Steam ont une image officielle** :
  - l'eShop européen de Nintendo, par sa recherche publique
    (`searching.nintendo-europe.com`) ;
  - l'App Store pour les jeux mobiles, par l'API de recherche d'iTunes ;
  - les pages de jeu de playstation.com et les sites officiels (balise
    `og:image`) ;
  - pour un vieux jeu, une compilation ou une réédition récente : Super Mario
    3D All-Stars pour Super Mario 64, Tomb Raider I-III Remastered, DOOM +
    DOOM II, PAC-MAN Museum+.

  Toutes sont servies par leur vitrine, comme les jaquettes Steam (crédits
  `Image : Nintendo eShop`, `Icône : App Store`, `Image : site officiel
  (hôte)`). Le back-office, redéployé le même jour avec la double
  authentification, n'accepte plus que des images de Wikimedia Commons :
  les 38 images hors Steam ont donc été posées par SQL, sur le feu vert
  explicite de Clément, et leurs suggestions marquées acceptées. Leurs cinq
  hôtes ont rejoint ceux de la landing : `www.nintendo.com`,
  `is1-ssl.mzstatic.com`, `image.api.playstation.com`,
  `blz-contentstack-images.akamaized.net` et `cmsassets.rgpub.io`.
- 44 jeux passent de brouillon à validé
  (`corrections/20261201200000_jeux_vitrines_officielles.sql`). Restent en
  brouillon, faute d'image fiable : Gran Turismo (1997), Tekken 3 et
  Mortal Kombat (1992). Le type Jeu vidéo compte alors 108 items validés,
  GTA VI compris, dont 107 illustrés ; le catalogue, 1 022 items validés.

### 13.5 Les listes Plat et Activité

Toujours le 1er décembre 2026, sur la demande de Clément, les deux types
ouverts mais vides ont reçu leurs listes de départ du chantier 15
(`corrections/20261201210000_plats_activites.sql`) :

- **Vérification** : l'article Wikipédia FR, en requêtes groupées par 45
  titres. Un nom de liste n'est pas toujours celui de l'article (« Burger »
  pour Hamburger, « Croissant » pour Croissant (viennoiserie), « Pêche » pour
  Pêche de loisir). Une page d'homonymie ou un mauvais sens ne compte pas :
  Cookie, Crochet, Blind test (l'article traite du test à l'aveugle) et
  Marathon de films restent en brouillon.
- **Photos** : l'image de tête de l'article, sur Commons, copiée dans le
  bucket par `/catalogue/illustrations`. Pour un sport, l'image de tête est
  souvent un pictogramme olympique qui s'affiche en noir. D'autres images ne
  vont pas : un lac pour l'île flottante, des santons pour les figurines, une
  statue sumérienne pour l'écriture. Toutes ont été remplacées par une photo
  choisie sur Commons. Panini, Géocaching, Collection de figurines, Randonnée
  et Musculation restent sans image, faute d'une photo convenable.
- **Vignettes Commons** : 960 px pour une photo. Il faut le suffixe `.png`
  pour un SVG (`…/960px-LEGO_logo.svg.png`) et la forme `960px--…webm.jpg`
  pour une vidéo. Sinon, Wikimedia répond 400 et le back-office refuse
  l'image.
- **Résultat** : 114 plats validés et 1 brouillon, 108 activités validées et
  3 brouillons, 217 photos. Aucun sous-titre, comme le veut le §11. Le
  catalogue compte alors 1 244 items validés.

### 13.6 Les derniers items sans image

Des 27 items validés encore sans image, 13 en ont reçu une
(`corrections/20261201220000_items_restants_images.sql`) :

- 10 photos Commons copiées dans le bucket : des gravures du domaine public
  pour Candide (Moreau), Le Comte de Monte-Cristo (Gavarni), Les Misérables
  (Cosette, Bayard) et Les Trois Mousquetaires (Leloir), la place centrale de
  Rovaniemi, un panini, une boîte de géocaching, la musculation, un sentier de
  randonnée et le logo Samsung ;
- 3 images servies par leur fournisseur : les pochettes Cover Art Archive de
  « Waka Waka Waka » et « Y Y Y », retrouvées par l'identifiant MusicBrainz
  de l'item, et l'affiche officielle de GTA VI sur rockstargames.com.

Les 14 restants n'ont pas d'image sûre :

- introuvables ou impossibles à identifier : « [unknown] », « J. »,
  « dawns7 », « Marko Ventura », « Interstate Intercourse », « Lease » ;
- chansons introuvables sur Deezer, sans pochette dans Cover Art Archive :
  « G G. G » et « The Secret » ;
- chansons ambiguës, sans artiste : « Si loin de toi » et « Wake Up World » ;
- sans photo libre : Eiichirō Oda, qui ne se laisse pas photographier, et
  Edgar-Yves ; Disneyland Paris, dont Commons n'offre que les châteaux
  d'Anaheim, d'Ussé ou de Neuschwanstein ; Collection de figurines.

Une adresse de vignette Commons se prend dans l'API (`iiurlwidth=960`), pas
en la construisant : les noms de fichier cachent parfois un caractère
invisible, et une image plus étroite que 960 px se sert depuis son original.
Un 429 sur le poste de travail ne vaut que pour lui : le back-office
télécharge depuis son propre serveur.

## 14. Centre de tri du back-office (décembre 2026)

Demande de Clément, le 1er décembre 2026 : revoir l'ergonomie du catalogue
dans le back-office pour voir bien plus facilement les nouveautés, ce qui
attend une validation, les fusions probables et les images à ajouter en
priorité. Avant, `/catalogue` empilait la file de modération, un encart de
doublons au titre exact et un tableau de 1 300 lignes rendu d'un coup.

### 14.1 La page

`/catalogue` s'ouvre sur cinq cartes chiffrées, qui servent d'onglets. La vue
ouverte vit dans l'URL (`?vue=`), sans recharger la page.

| Carte | `?vue=` | Contenu |
|---|---|---|
| À valider | `valider` | Les propositions des joueurs, la plus ancienne en tête, puis les brouillons de l'équipe |
| Fusions probables | `fusions` | Les items d'un même type au titre identique ou voisin, côte à côte |
| À illustrer | `images` | Les items validés sans image, ceux que des bentos portent en tête |
| Nouveautés | `nouveautes` | Les entrées des 7 ou 30 derniers jours, jour par jour, avec leur provenance |
| Tout le catalogue | `tout` | Le tableau complet, paginé par 50, avec vignettes et filtres |

Sans `?vue=`, la page ouvre la première file qui a du travail, dans cet
ordre : À valider, Fusions, À illustrer, sinon Nouveautés. `?type=&statut=`
(les liens de l'écran Types) ouvre le tableau filtré.

- **À valider** : chaque proposition montre les items validés qui lui
  ressemblent. Un doublon probable passe en tête, avec « Fusionner dedans »
  en bouton principal et « Valider quand même » en second. Le refus se fait en
  ligne, avec trois motifs prêts à l'emploi, envoyés à l'auteur dans sa
  notification. Les brouillons se valident un par un ou par lot ; « Cocher les
  N sans doublon » laisse de côté ceux qui ressemblent à un item validé.
- **Fusions probables** : on choisit l'item gardé (le plus utilisé est
  proposé), la carte dit combien de cases de bento passeront dessus, puis on
  fusionne par `admin_merge_items`. Garder une proposition plutôt que l'item
  validé la valide dans la foulée. « Pas un doublon » écarte la paire sur ce
  navigateur seulement (`localStorage`) : aucune table ne s'en souvient encore.
- **À illustrer** : recherche Wikimedia Commons en ligne (la même action que
  la file de modération), et renvoi vers `/catalogue/illustrations` pour les
  items où le script a déjà proposé des images.
- **Nouveautés** : provenance lue dans `external_source` et `external_id` :
  Joueur (`user`), Liste de départ (`starter:…`), Équipe (`admin`), Import.
- **Tout le catalogue** : filtres par type, statut (les fusionnés masqués par
  défaut), provenance, « Sans image » et « Dans un bento » ; tri par titre,
  type, année, statut, bentos et date d'ajout.

Les décisions s'annoncent par un message en bas d'écran, et les erreurs y
restent jusqu'à ce qu'on les ferme. Les `window.prompt` et `window.confirm` de
la file de modération ont disparu.

### 14.2 La règle des doublons

Le code vit dans `apps/admin/src/lib/catalogue-insights.ts`, en fonctions
pures testées. Il remplace `findDuplicateGroups`, qui ne rapprochait que les
titres identiques, sans garde-fou : « La vie est belle » de 1946 et celle de
1997 s'y retrouvaient.

- **Similarité** : Jaccard sur les trigrammes du titre normalisé, comme
  `pg_trgm`, au sein d'un même type.
- **Garde-fous**, en plus de ceux du §10.1 (numérotation, années à plus d'un
  an d'écart, sous-titres différents) :
  - une numérotation compte aussi « 13e » (Paris et Paris 13e) ;
  - **un titre prolonge l'autre** par des mots qui changent d'œuvre : Super
    Mario Bros. et Super Mario Bros. Wonder, Hollow Knight et Hollow Knight:
    Silksong ;
  - **fins de titre différentes** après un début commun : Le Seigneur des
    anneaux : Les Deux Tours et Le Retour du roi ;
  - un ajout générique (« Inception (film) ») ou le sous-titre de l'autre item
    (« Tokyo, Japon » face à Tokyo, sous-titre Japon) ne compte pas.
- **Doublon probable** : aucun garde-fou, et un score d'au moins 0,5 **ou** un
  titre contenu dans l'autre (tous ses mots porteurs, deux au moins, se
  retrouvent dans le titre et le sous-titre de l'autre : « Zelda breath of the
  wild » dans « The Legend of Zelda: Breath of the Wild »).
- **Item gardé** : le validé, puis le plus posé dans des bentos, puis
  l'illustré, puis le plus ancien.

**Calibrage sur les 1 244 items validés de la production, le 1er décembre
2026** : sans les nouveaux garde-fous, le seuil de 0,6 sortait 4 paires, toutes
fausses (les quatre exemples ci-dessus). Avec eux, aucune paire à 0,5 ni à
0,45, et aucune paire par titre contenu. Les premiers faux positifs
apparaissent à 0,4 : Éclair au chocolat et Pain au chocolat, Frites et
Moules-frites. Le seuil de 0,5 garde donc une marge, et attrape « Squeezy »
pour Squeezie (0,55).

### 14.3 La fiche item et les suggestions d'images

- Une proposition en attente se valide ou se refuse depuis sa fiche, motif
  compris.
- La fiche liste les items validés du même type qui lui ressemblent, avec
  « Fusionner ici ». Un doublon probable remonte en tête de page.
- La section Illustration cherche sur Commons sans quitter la fiche.
- `/catalogue/illustrations` passe à une ligne par item, ses candidats en
  vignettes de 148 px au lieu d'une grille pleine largeur. Elle affiche le type
  de l'item (et non plus sa case, « ? » pour un item créé sans case), et compte
  ses bentos par pages : la lecture d'un bloc était coupée à 1 000 lignes.

### 14.4 Ce qui n'a pas changé

Aucune migration ni aucune nouvelle action serveur : la refonte réutilise
`validateItem`, `rejectItem`, `mergeItems`, `validateDraftsAction`,
`suggestImageForItem`, `acceptImageSuggestion`, `acceptStoredSuggestion` et
`dismissItemSuggestions`. Les données viennent d'une seule lecture des items,
de leur usage dans les bentos et des suggestions d'images en attente.

Pistes laissées de côté : retenir « Pas un doublon » en base pour le partager
entre admins, des raccourcis clavier pour enchaîner les décisions.

## 15. Les 81 items sans image (décembre 2026)

Le 6 décembre 2026, la file « À illustrer » du back-office comptait 81 items
validés sans image :

- les 14 laissés de côté au §13.6 ;
- 50 brouillons de l'enrichissement, validés depuis au back-office : 37
  livres, 6 musiques, 3 jeux vidéo, Cookie, Crochet, Blind test et Marathon
  de films ;
- 17 saisies de joueurs du 4 au 6 décembre.

### 15.1 Les sources

Mêmes règles qu'au §12.1 et au §13.2 :

| Type | Source | Retenus |
|---|---|---|
| Livre | Open Library, édition française d'abord, tome 1 pour une série | 37 sur 37, dont 33 éditions françaises |
| Film, Série | affiche TMDb | 5 sur 5 |
| Chanson | pochette Deezer | 7 sur 14 |
| Jeu vidéo | jaquette Steam | 2 sur 4 |
| Personne | photo Commons, sinon photo d'artiste Deezer | 5 sur 13 |
| Lieu, Activité, Plat | photo Commons | 8 sur 8 |

Les livres étaient restés en brouillon parce qu'Open Library ne les trouvait
pas sous leur titre français. Il faut passer par l'œuvre, cherchée sous son
titre original et son auteur, puis lire ses éditions
(`/works/<id>/editions.json`) et garder celles en français
(`/languages/fre`) qui ont une couverture. Quatre livres n'ont pas d'édition
française illustrée : Invincible et Demon Slayer (édition américaine),
Nana (édition japonaise), et Solo Leveling, dont la couverture est celle de
Kbooks, l'éditeur français.

Cas tranchés par Clément le 6 décembre, tous gardés :

- Mortal Kombat (1992) prend la jaquette de Mortal Kombat: Legacy Kollection
  (2025), qui le contient, comme Tomb Raider au §13.4 ;
- Snake Eater prend la pochette de la compilation officielle de Konami
  « Metal Gear Solid Vocal Tracks » : l'enregistrement original de Cynthia
  Harrell, mais un visuel de Metal Gear Solid V ;
- Blind test (manette buzzer de Buzz!), Marathon de films (un enfant devant la
  télévision) et Collection de figurines (des rayons de figurines) : des photos
  d'ambiance plutôt que des images fausses.

Pièges relevés :

- une fiche Steam récente range ses images dans un dossier haché
  (`apps/<id>/<empreinte>/library_600x900.jpg`) : l'adresse sans empreinte
  répond 404. Le chemin se lit dans `IStoreBrowseService/GetItems` avec
  `include_assets`. Il reste sous le préfixe déjà permis par la landing ;
- l'adresse de vignette rendue par l'API de Commons porte un `?utm_source=…`,
  à retirer avant de l'enregistrer ;
- Commons a désormais des photos libres de Bob Lennon, DiabloX9 et Edgar-Yves
  (prise au Quai 54 en 2025). Celle de Disneyland Paris montre le Disneyland
  Hotel, à l'entrée du parc. Ado ne montre pas son visage : sa photo
  d'artiste Deezer est une illustration officielle.

### 15.2 Le résultat

Deux correctifs, éprouvés sur le Supabase local dans une transaction annulée,
puis appliqués en production le 6 décembre par le connecteur Supabase de
claude.ai (le plugin n'était pas connecté, choix de Clément) :

- `corrections/20261206190000_illustration_items_restants.sql` : 52 images
  servies par leur fournisseur (37 couvertures Open Library, 5 affiches TMDb,
  7 pochettes et 1 photo d'artiste Deezer, 2 jaquettes Steam), contrôlées au
  caractère près par une relecture à la clé publique. Il ajoute aussi 12 photos
  Commons en suggestion, retenues le même jour dans `/catalogue/illustrations`,
  qui les a copiées dans le bucket `item-images` avec leur crédit ;
- `corrections/20261206191000_textes_saisies_joueurs.sql` : 16 saisies de
  joueurs mises à la règle du §11. « mentalist » devient « Mentalist » (2008),
  « The Man Taylor Swift » devient « The Man » (Taylor Swift), « alan moore »
  devient « Alan Moore » (scénariste britannique)… L'item reçoit 7 alias : le
  titre original et l'ancienne saisie quand elle diffère au-delà de la casse.

Bilan : 64 des 81 items ont une image, 17 restent sans (§15.3). Le contrôle
final, fait en lecture seule, trouve les 12 photos servies par le bucket et
exactement ces 17 items validés sans image.

Retenir les 12 photos à la suite, à 4 secondes d'écart, a fait répondre
« Wikimedia 503 » trois fois : le serveur du back-office demandait trop vite.
Elles sont passées une par une, à 10 secondes d'écart. La vignette de
Marathon de films a échoué quatre fois, parce que Commons la génère par
à-coups : elle est passée après une pause. Un 503 ne dit donc rien de
l'image ; il faut attendre puis recliquer, sans rien changer en base.

### 15.3 Les 17 items restés sans image

- introuvables ou impossibles à identifier, déjà au §13.6 : « [unknown] »,
  « J. », « dawns7 », « Marko Ventura », « Interstate Intercourse » (artiste
  Deezer sans photo), « Lease » ;
- « brittany depalma », créatrice de contenu saisie le 5 décembre, introuvable
  sous ce nom ;
- chansons sans source sûre : « G G. G » et « The Secret » (déjà au §13.6),
  « Si loin de toi » et « Wake Up World » (sans artiste, homonymes nombreux),
  « Ces soirées-là » de Yannick (absente de Deezer, seules des reprises y
  sont), « Gerudo Valley » et « Zelda's Lullaby » de Koji Kondo (Nintendo ne
  publie pas ses bandes originales chez Deezer, seules des reprises y sont) ;
- jeux sans réédition : Tekken 3 et Gran Turismo (1997) ;
- sans photo libre : Eiichirō Oda.

## 16. Les 39 items sans image (13 décembre 2026)

La file « À illustrer » comptait 35 items : les 17 du §15.3, moins Gerudo
Valley, Zelda's Lullaby et Ces soirées-là, illustrés depuis, et 21 nouveaux,
surtout des saisies de joueurs. Quatre autres saisies sont arrivées pendant le
travail, soit 39. Bilan : 26 illustrés, 13 sans image.

### 16.1 Les images posées

**14 par la fiche de l'item au back-office** (envoi de fichier et crédit) :

- 7 photos Commons : Jean-Michel Basquiat, Raye, Bruno Cathala, Phoebe
  Bridgers, Amiens, Murcie, Norvège ;
- 2 photos d'équipe du site, bucket `team-photos` : Keremasan et Thodalf ;
- l'avatar de la chaîne YouTube d'Interstate Intercourse ;
- 4 images fournies par Clément, sans crédit faute de source connue :
  Alabasta, La Rue Ketanou, Megumi Ishitani et Gran Turismo (jaquette
  PlayStation de 1997).

**12 servies par leur fournisseur**, par
`corrections/20261213210000_illustration_affiches_pochettes.sql`, éprouvé en
local puis joué en production le 13 décembre par le connecteur Supabase de
claude.ai : 4 affiches TMDb, 7 pochettes Deezer et 1 pochette Cover Art
Archive. Contrôle fait à la clé publique : 12 sur 12 au caractère près, et
toutes passent par l'optimiseur d'images de la landing.

Saisies sans artiste, identifiées par les autres saisies de la même personne ou
de la même minute :

- « feel good » : Feel Good Inc. de Gorillaz, saisi une minute avant « clint
  eastwood » ;
- « almarita » : La Rue Ketanou, saisie à la même minute que le groupe ;
- « Nausicaa » : le film de Miyazaki (1984), déduit du titre seul.

Pièges relevés :

- Bruno Cathala a un homonyme sur Commons, photographié à son bureau : la bonne
  photo est celle du salon où l'auteur présente Cyclades ;
- Cover Art Archive a les singles japonais absents de Deezer, et son hôte est
  déjà admis par la landing ;
- TMDb rend la fiche de Nausicaä sous le titre « Le Vaisseau fantôme ».

### 16.2 Les 13 items restés sans image

- pas de vraies entrées : « [unknown] » (repère de MusicBrainz) et « J. »
  (une initiale dans Wikidata) ;
- impossibles à identifier : Lease, dawns7, Marko Ventura, brittany depalma ;
- sans photo libre : Eiichirō Oda et Sui Ishida ;
- chansons sans pochette sûre : G G. G, The Secret, Si loin de toi, Wake Up
  World ;
- sans jaquette trouvée : Tekken 3.

### 16.3 Les textes des saisies de joueurs

Appliqué en production le 13 décembre 2026, sur le feu vert de Clément, par
`corrections/20261213220000_textes_saisies_joueurs.sql` : les items saisis
depuis le 7 décembre passent à la règle du §11.

- **22 items** : casse et accents du titre, puis l'année pour un film ou une
  série, l'artiste pour une chanson, le rôle pour une personne, le pays pour un
  lieu. Keremasan et Thodalf restent sans sous-titre ;
- **13 alias** : l'ancienne saisie quand elle diffère au-delà de la casse
  (« l’hymne a lamour », « la rue ketanou »), et deux titres originaux
  (« Die Hard with a Vengeance », « Kusuriya no Hitorigoto »).

Deux de ces items avaient déjà leur image avant cette séance : Shaolin Soccer
et Where Is My Mind?. Norvège n'a besoin de rien : un pays n'a pas de
sous-titre.

Éprouvé en local dans une transaction annulée (écriture, second passage
refusé, retour arrière), puis contrôlé à la clé publique : 22 textes sur 22,
13 alias sur 13.

Laissé tel quel : « zelda ocarina of time (Switch 2) », à côté de « The Legend
of Zelda: Ocarina of Time » déjà au catalogue. Titre à corriger ou doublon à
fusionner, c'est à trancher dans le centre de tri (§14).

## 17. Les textes des fiches (à partir de décembre 2026)

Chantier 53 ([UX-53-SAVOIR-PLUS-CASE.md](./UX-53-SAVOIR-PLUS-CASE.md)) : toucher
une case d'un bento ouvre une feuille, et `items.about` y dit en deux phrases qui
c'est, ou ce que c'est. Une passe par semaine s'occupe des nouvelles fiches.

> La migration `20261215300000_item_about.sql` est jouée depuis le 15 décembre 2026.

### 17.1 Les règles d'un texte

Une ou deux phrases, **40 à 240 signes** : ce que c'est, puis pourquoi on le
connaît.

| Règle                          | En clair                                                                                       |
| ------------------------------ | ---------------------------------------------------------------------------------------------- |
| Deux sources concordantes      | Sinon, pas de texte. On n'invente rien, on ne devine pas entre deux homonymes                  |
| Nos mots                       | Jamais une phrase copiée : Wikipédia est en CC BY-SA, TMDb demande une mention                 |
| Des faits, pas des compliments | Ni « culte », ni « incontournable », ni « légendaire », ni « iconique »                        |
| Rien qui vieillisse            | Pas de nombre d'abonnés ni de vues, pas de « dernier album », pas d'« actuellement »           |
| Rien de privé                  | Pour une personne, son travail public : ni âge, ni vrai nom, ni famille, ni santé, ni opinions |
| Ne pas répéter la feuille      | Le titre et le sous-titre se lisent juste au-dessus : commencer par autre chose                |
| Ne pas gâcher                  | La situation de départ, jamais la fin                                                          |
| La langue de tous les jours    | Pas de tiret long, pas d'adresse web, un titre d'œuvre entre guillemets français               |

Deux exemples de l'essai du 15 décembre :

- **Matild** (chanteuse) : « Autrice, compositrice et pianiste, elle chante en
  français une pop entre piano et électronique. On la connaît pour « Paradis
  Bleu », avec Revers Gagnant. »
- **Eiichirō Oda** (mangaka japonais) : « Auteur de « One Piece », l'un des mangas
  les plus vendus au monde, publié au Japon depuis 1997. »

Jamais de texte pour un lieu à soi (« Chez moi », « Ma chambre »), que le script
écarte tout seul, ni pour un mot commun (« Train », « Cinéma », « Internat ») :
mettre `null`.

### 17.2 La passe, pas à pas

```bash
pnpm --filter @bento-pop/admin catalog:about
```

Elle écrit `.context/passes/<date>.json`, les fiches les plus posées d'abord.
`--posees` s'en tient à celles d'un bento publié, `--limit 40` fait un lot,
`--revoir` reprend aussi celles qu'une passe n'avait pas trouvées.

Pour chaque fiche du fichier :

- chercher selon son type, aux sources du §13.2, et **ouvrir les pages**, pas
  seulement les résultats de recherche ;
- `texte` : les deux phrases, ou `null` si rien n'est sûr ;
- `sources` : deux adresses au moins. Elles restent dans le fichier ;
- `sousTitreTrouve` : s'il n'y en avait pas, selon le §11 ;
- une image qui manque se pose au centre de tri (§14), selon le §12.1.

Puis le contrôle, qui n'écrit rien, et le rangement :

```bash
pnpm --filter @bento-pop/admin catalog:about -- --ranger .context/passes/<date>.json
```

```bash
pnpm --filter @bento-pop/admin catalog:about -- --ranger .context/passes/<date>.json --apply
```

Le script refuse un texte hors des règles qu'il sait vérifier, une fiche sans ses
deux sources, ou dont le titre a changé entre-temps. Il ne remplace jamais un
texte déjà là : une correction se fait sur la fiche, au back-office.

Une fiche à `null` porte la date de la passe (`about_checked_at`) : la passe
suivante la laisse, et c'est à l'équipe d'écrire.

### 17.3 Le rythme

Une fois par semaine : les membres proposent 17 fiches en moyenne, 36 au plus
(sept semaines mesurées au 14 décembre 2026). Pour commencer, les 347 fiches déjà
posées dans un bento, puis le reste du catalogue par lots.
