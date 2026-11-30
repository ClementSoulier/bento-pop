# Boutique de bento-pop.com

Spécification de la boutique de la landing, de son catalogue et de ses commandes dans le back-office, avec un paiement par Stripe. Arbitrée le 30/11/2026 en deux séries de questions.

> **Statut au 30/11/2026 : lots 1 (la base), 2 (le catalogue au BO), 3 (la vitrine) et 5 (les commandes au BO) faits et recettés en local** (§13 à §16), sur la branche `feat/boutique`. Restent le lot 4 (le paiement, qui attend le compte Stripe) et le lot 6. Avant le lot 4, Clément doit ouvrir le compte Stripe (le mode test suffit). Avant la mise en service, il faut régler les points juridiques du §9.

## 1. Le besoin

Vendre le merch Bento Pop (t-shirts, tote bags, stickers, posters) sur `bento-pop.com/boutique`. Les articles, les prix, les photos et le stock se gèrent dans le back-office, sans développeur. L'équipe prépare et poste les colis, ou les remet sur un événement de l'agenda.

Non demandé en V1 : produits numériques, billets, précommandes, comptes clients, codes promo (cf. §11).

## 2. Contraintes vérifiées le 30/11/2026

- **Tarifs Stripe** : pas d'abonnement. Une commission par paiement : 1,5 % + 0,25 € pour une carte européenne standard, plus pour les cartes premium, professionnelles ou hors EEE. Stripe garde ses frais quand une commande est remboursée. Les factures jointes à un paiement Checkout coûtent 0,4 % du total, plafonné à 2 $ par facture (non retenues, D12).
- **Session Checkout** : son expiration (`expires_at`) se règle entre 30 minutes et 24 heures après sa création (24 heures par défaut). À l'expiration, Stripe envoie l'événement `checkout.session.expired`, que Stripe propose lui-même pour remettre en stock ce qui était réservé.
- **CGV dans Checkout** : `consent_collection[terms_of_service] = required` ajoute une case que l'acheteur doit cocher avant de payer. Il faut avoir renseigné l'adresse des CGV dans les réglages publics du compte Stripe. La session garde ensuite `consent.terms_of_service = accepted`.
- **Frais de port dans Checkout hébergé** : les options de livraison sont fixées à la création de la session. Le calcul dynamique selon l'adresse n'existe que pour le Checkout intégré. La documentation ne dit pas si une option « retrait » dispense de l'adresse quand la collecte est activée. Le mode de livraison se choisit donc avant Stripe (D8).
- **Resend** (cf. [NEWSLETTER-ENVOI.md](./NEWSLETTER-ENVOI.md), §2) : les 3 domaines du plan gratuit sont pris (`auth.`, `moderation.` et `news.`). Les mails classiques sont limités à 100 par jour pour tout le compte, codes de connexion de l'app compris, et refusés au-delà.
- **Liventure SAS** est assujettie à la TVA (FR25992458091, page Mentions légales).
- **Médiateur de la consommation** : obligatoire pour toute vente à des particuliers. Son coût est entièrement à la charge du professionnel et varie selon le médiateur (aucune grille officielle). Le médiateur doit être référencé par la CECMC.
- **REP textile** : toute entreprise qui met des textiles sur le marché français adhère à Refashion et reçoit un identifiant unique (IDU), obligatoire depuis 2022 et renouvelé chaque année. Reste à savoir si Liventure est « metteur en marché » pour des t-shirts achetés vierges puis imprimés : à vérifier avec Refashion (§9).

Sources : [tarifs Stripe France](https://stripe.com/fr/pricing), [frais des remboursements](https://support.stripe.com/questions/understanding-fees-for-refunded-payments), [factures après paiement](https://support.stripe.com/questions/pricing-for-post-payment-invoices-for-one-time-purchases-via-checkout-and-payment-links), [stock limité et expiration](https://docs.stripe.com/payments/checkout/managing-limited-inventory), [CGV dans Checkout](https://docs.stripe.com/payments/checkout/customization/policies), [options de livraison](https://docs.stripe.com/payments/checkout/custom-shipping-options), [médiation de la consommation](https://entreprendre.service-public.gouv.fr/vosdroits/F33338), [Refashion, IDU](https://faq.refashion.fr/hc/fr/sections/7649901218205-D%C3%A9claration-Contribution-IDU).

## 3. Décisions

| N° | Décision |
| --- | --- |
| D1 | **Merch physique seulement** (arbitré). Le numérique et les billets viendront plus tard sans refaire la base : un produit a déjà un type implicite, « physique ». |
| D2 | **Stripe Checkout hébergé** (arbitré) : le serveur de la landing crée la session et redirige vers `checkout.stripe.com`, aux couleurs de Bento Pop (logo, jaune, rouge), puis l'acheteur revient sur bento-pop.com. Aucune donnée de carte ne passe chez nous, et aucune clé Stripe n'est exposée au navigateur. |
| D3 | **Le catalogue vit seulement dans Supabase.** Les lignes de la session passent en `price_data` (nom, photo, prix TTC lus en base au moment du paiement). Aucun produit n'est créé chez Stripe, donc rien à synchroniser. |
| D4 | **SDK officiel `stripe`** (MIT), côté serveur de la landing uniquement, version d'API épinglée. C'est le seul choix de cette spec qui n'a pas été arbitré : contrairement à Resend (D15 de la newsletter), l'API de Stripe attend des formulaires imbriqués, et le SDK apporte les types, la vérification de signature et les clés d'idempotence. |
| D5 | **Fiche produit et variantes** (arbitré) : une fiche (« T-shirt Popy ») avec ses variantes (S à XXL), chacune avec son stock saisi au BO. Un article sans taille a une seule variante, « Taille unique ». Le prix TTC est porté par la fiche, le même pour toutes les variantes. Une variante à 0 s'affiche « Épuisé ». Dès qu'il en reste 3 ou moins, elle affiche « Plus que 3 », « Plus que 2 »… |
| D6 | **Description rédigée avec l'éditeur du blog**, réduit aux paragraphes, au gras, à l'italique, aux listes et aux liens. La landing la rend avec le moteur de rendu du blog (`lib/blog/document.ts`). **Photos** : jusqu'à 6 par fiche, recadrées en carré (WebP, 1600 px), dans un bucket public `shop-media`. La première sert de couverture et de photo dans Stripe. La landing les sert par `next/image`. |
| D7 | **Panier dans le navigateur** (`localStorage`) : une liste de variantes et de quantités, 10 exemplaires au plus par variante. Le serveur relit les prix, le stock et les frais de port à chaque affichage du panier et au paiement. Il ne fait jamais confiance au prix envoyé par le navigateur. |
| D8 | **Livraison en France métropolitaine** (arbitré), Corse comprise (`allowed_countries: ['FR']`, qui doit exclure les DOM et Monaco : contrôlé au lot 4, §10). Un **forfait unique** et un **seuil de gratuité** facultatif, tous deux réglés au BO, ainsi que le délai affiché (« Expédié sous 5 jours ouvrés »). Le mode de livraison (envoi ou retrait) se choisit **au panier, avant Stripe**. Pour un envoi, la session collecte l'adresse et porte le forfait. Pour un retrait, elle ne demande pas d'adresse et le port vaut 0. |
| D9 | **Retrait lié à l'agenda** (arbitré) : la fiche d'un événement au BO prend une case « Retrait boutique ». Le panier propose « Retrait à <événement>, <date> » tant que l'événement a lieu au moins 3 jours plus tard (délai réglable). La commande garde une copie du titre, de la date et du lieu au cas où l'événement serait modifié ou supprimé. |
| D10 | **Stock réservé 30 minutes** (arbitré). Au clic sur « Payer », une fonction en base crée la commande « en attente de paiement » et décompte le stock de chaque ligne, **le tout ou rien**, dans une seule transaction. Si une ligne manque de stock, rien n'est retenu et le panier dit quoi retirer. La session Stripe expire 31 minutes après la commande (Stripe exige au moins 30 minutes après la création de la session, qui naît un peu après), et `checkout.session.expired` rend le stock. Une commande restée sans session Stripe (appel perdu) est rendue au bout d'une heure, à la réservation suivante. Une session payée n'est jamais rendue. Si son paiement arrive quand même après ce ménage (webhook retardé de plus d'une heure), la commande est payée, son stock repris sans descendre sous zéro, et Discord prévient l'équipe d'un manque possible. |
| D11 | **Webhook** `POST https://bento-pop.com/api/boutique/stripe`, sur la landing (qui a déjà la clé de service). La signature est vérifiée. Il traite trois événements : `checkout.session.completed` avec `payment_status = paid` fait passer la commande à « payée » et prévient Discord ; `checkout.session.expired` rend le stock ; `charge.refunded` enregistre le montant remboursé. Toutes les écritures sont conditionnelles et chaque fonction dit si elle a changé quelque chose : un événement livré deux fois ne change rien et ne prévient Discord qu'une fois. Pas de table des événements reçus, contrairement à la newsletter, dont les compteurs s'incrémentent. |
| D12 | **Mails à l'acheteur** (arbitré) : Stripe envoie le reçu (gratuit, à activer dans les réglages). Quand l'équipe marque la commande « expédiée » au BO avec le numéro de suivi, un mail part par Resend avec le lien La Poste. Pour un retrait, le mail part au passage à « prête au retrait » (événement, date, lieu, stand, numéro de commande à présenter). Expéditeur `Bento Pop <boutique@news.bento-pop.com>`, puisque les 3 domaines du plan gratuit sont pris, et réponses vers `contact@bento-pop.com`. Chaque mail compte dans les 100 du jour. Pas de facture Stripe (0,4 %). |
| D13 | **Statuts d'une commande** : en attente de paiement, expirée, payée (à préparer), expédiée ou prête au retrait, remise (retrait seulement), remboursée. Seul le BO fait passer une commande de « payée » à la suite. Un remboursement se fait dans le tableau de bord Stripe (lien depuis la commande au BO). Le stock n'est pas rendu tout seul après un remboursement, puisqu'on ne sait pas si l'article est revenu : l'équipe corrige le stock à la main. |
| D14 | **Numéro de commande** lisible, `BP-0001`, tiré d'une séquence en base, repris dans les mails, le BO et la description du paiement chez Stripe. |
| D15 | **TVA** : prix saisis TTC, TVA à 20 % calculée sur le total (articles et port) et stockée sur chaque commande pour la comptabilité. Stripe Tax n'est pas utilisé (payant, inutile pour la France seule). L'affichage de la TVA sur le reçu Stripe est à contrôler au lot 4 (§10). |
| D16 | **Moyens de paiement** : carte, Apple Pay et Google Pay, réglés dans le tableau de bord. Les moyens à paiement différé (prélèvement, virement) sont désactivés, et le webhook ne valide qu'un `payment_status = paid`. |
| D17 | **Discord** : « 🛍️ Commande BP-0042 : 3 articles, 54,80 €, envoi » ou « …, retrait à Japan Expo ». Jamais de nom ni d'adresse, comme pour la newsletter. Variable `BOUTIQUE_DISCORD_WEBHOOK_URL`, facultative. |
| D18 | **Boutique ouverte ou fermée** au BO : fermée, les pages restent visibles mais le panier affiche « La boutique fait une pause » et la création de session est refusée. Le lien « Boutique » de la nav apparaît dès qu'un article est publié. |
| D19 | **Pages publiques rendues à chaque requête**, comme `/emissions`, pour que le stock affiché soit juste. SEO : `Product` en JSON-LD (prix, disponibilité), Open Graph avec la première photo, sitemap. |
| D20 | **Variables runtime seulement** sur Coolify, jamais en Build Variable, et rien en `NEXT_PUBLIC_`. La landing porte les clés Stripe. Le BO n'appelle jamais Stripe en V1 : il n'a que la clé Resend de la boutique. |

## 4. Données

Migration `supabase/migrations/20261130120000_landing_shop.sql`, sur le Supabase de la landing (`supabase.bento-pop.com`, **pas** « My Bento Pop »). Types dans `packages/supabase/src/database.types.ts`, avec les retours des fonctions (`ShopReserveResult`, `ShopMarkPaidResult`, `ShopRecordRefundResult`).

**`shop_products`** : `id`, `slug` unique (minuscules, chiffres et tirets), `name`, `description` (jsonb, D6), `price_cents` (int, TTC, de 0,01 à 1 000 €), `status` (`draft`, `published`, `archived`), `display_order`, `seo_description`, `created_at`, `updated_at`.

**`shop_product_images`** : `product_id` (cascade), `url`, `alt`, `width`, `height`, `display_order`.

**`shop_variants`** : `id`, `product_id` (cascade), `label` (« M », « Taille unique », unique sans tenir compte de la casse parmi les variantes visibles), `stock` (int, ≥ 0), `archived`, `display_order`. Une variante déjà commandée ne s'efface pas : elle se masque (`archived`). Le BO écrit le stock **sous condition de l'ancienne valeur** (`update … where id = … and stock = <lu>`), pour ne pas écraser une réservation faite entre l'ouverture du formulaire et l'enregistrement.

**`shop_orders`** :

| Colonne | Type | Rôle |
| --- | --- | --- |
| `id` | uuid | Clé |
| `number` | text, unique | `BP-0001` (D14) |
| `status` | text | D13 |
| `delivery` | text | `shipping` ou `pickup` |
| `pickup_event_id` | uuid, null si supprimé | Événement de retrait |
| `pickup_snapshot` | jsonb | Titre, date, lieu, stand au moment de la commande |
| `email`, `name`, `phone` | text | Repris de Stripe au paiement |
| `shipping_address` | jsonb | Adresse donnée à Stripe (envoi seulement) |
| `subtotal_cents`, `shipping_cents`, `total_cents`, `vat_cents` | int | Montants TTC et TVA (D15) |
| `refunded_cents` | int | Total remboursé (`charge.refunded`) |
| `stripe_session_id` | text, unique | Session Checkout |
| `stripe_payment_intent_id` | text | Paiement, pour le lien vers le tableau de bord |
| `terms_accepted_at` | timestamptz | Case des CGV cochée (D2, §2) |
| `tracking_number` | text | Suivi La Poste, effacé si l'expédition est annulée |
| `paid_at`, `shipped_at`, `ready_at`, `handed_at`, `expires_at` | timestamptz | Étapes |
| `mail_sent_at`, `mail_error` | timestamptz, text | Le mail de l'étape « expédiée » ou « prête au retrait » : parti, ou l'erreur de Resend (lot 5) |
| `created_at`, `updated_at` | | Traces |

**`shop_order_items`** : `order_id` (cascade), `variant_id` et `product_id` (mis à null si supprimés), `product_name`, `variant_label`, `unit_price_cents`, `quantity`. Une copie qui ne bouge plus, même si la fiche change.

**`shop_settings`** (une ligne) : `is_open` (fermée à la création), `shipping_fee_cents`, `free_shipping_from_cents` (facultatif), `shipping_delay_label`, `pickup_cutoff_days` (3).

**`landing_events`** prend `shop_pickup boolean default false`.

**Bucket `shop-media`** : public en lecture, écriture admin.

**RLS et droits** : lecture anonyme des fiches publiées, de leurs photos et de leurs variantes visibles (stock compris) et des réglages. Le catalogue s'écrit par les admins (`is_admin()`). Les commandes et leurs lignes se lisent par les admins seulement. Le BO **ne crée ni n'efface** de commande, et ne peut changer que `status` et `tracking_number` (droits par colonne).

**Garde des statuts** (déclencheur `shop_orders_guard`) : le BO fait passer une commande de « payée » à « expédiée » (envoi) ou « prête au retrait » (retrait), puis « remise », et peut revenir d'un cran sur un clic de trop. Les dates d'étape se posent et s'effacent toutes seules ; une expédition annulée oublie aussi son numéro de suivi. L'état du mail (`mail_sent_at`, `mail_error`) repart de zéro quand la commande quitte « payée » ou y revient, et reste noté entre « prête au retrait » et « remise ». « Payée », « expirée » et « remboursée » ne passent que par les fonctions de la landing. Une commande remboursée le reste. Le BO peut écrire `status`, `tracking_number`, `mail_sent_at` et `mail_error`, rien d'autre.

**Fonctions de la landing**, réservées au service-role, toutes rejouables :

| Fonction | Appelée par | Rôle |
| --- | --- | --- |
| `shop_reserve_order(lignes, mode, événement)` | `POST /api/boutique/checkout` | D10. Rend la commande et ses lignes au prix de la base, ou `closed`, `pickup_unavailable`, `stock` avec les variantes en cause |
| `shop_attach_session(commande, session)` | idem, après Stripe | Note la session sur la commande en attente |
| `shop_release_order(commande, session)` | Stripe refuse ; `checkout.session.expired` | Commande expirée, stock rendu, une seule fois |
| `shop_mark_paid(commande, session, paiement, acheteur…)` | `checkout.session.completed` | Commande payée ; `shortage` si son stock avait été rendu et revendu |
| `shop_record_refund(paiement, total remboursé)` | `charge.refunded` | Montant remboursé, jamais en recul ; « remboursée » quand tout l'est |

**Fonctions du back-office**, réservées aux admins connectés (elles tournent avec leurs droits, RLS comprise) :

| Fonction | Rôle |
| --- | --- |
| `shop_admin_save_product(fiche, photos, variantes)` | Enregistre une fiche, ses photos (remplacées en bloc, 6 au plus) et ses variantes (1 à 20) **en une transaction**, sous le même verrou que la réservation. Le stock d'une variante ne s'écrit que s'il a été changé dans le formulaire (`stock` différent de `expected_stock`, la valeur lue à l'ouverture) et s'il n'a pas bougé depuis : sinon tout est annulé (erreur `BPST1`, variantes en cause dans le détail). Une variante retirée s'efface si elle n'a jamais été commandée, et se masque sinon. Une fiche créée se range en dernier |
| `shop_admin_reorder_products(identifiants)` | Range les fiches dans l'ordre donné |

## 5. Pages publiques

- **`/boutique`** (lot 3) : la grille des articles publiés (photo carrée, nom, prix, étiquette « Épuisé » ou « Plus que 2 »), dans l'habillage Bento Pop (cases crème, contours épais, ombre stamp), le bouton « Panier » avec le nombre d'articles, le bandeau de pause si la boutique est fermée, « Le merch arrive » sans article (ou sans base joignable).
- **`/boutique/[slug]`** (lot 3) : photos (la grande et les vignettes), nom, prix TTC, choix de la taille (une taille épuisée reste visible, barrée ; rien à choisir pour une « Taille unique »), quantité bornée par le stock et ce qui est déjà au panier, « Ajouter au panier » avec un message et le lien vers le panier, l'encadré de livraison (forfait, seuil, délai, événements de retrait possibles), puis la description rendue par le moteur du blog. `Product` et `BreadcrumbList` en JSON-LD, Open Graph avec la première photo.
- **`/boutique/panier`** (lot 3, hors index) : les lignes relues en base (quantité modifiable, retrait de la ligne), le choix « Envoi en France métropolitaine » ou « Retrait à <événement> », le récapitulatif (articles, port, total TTC dont TVA, ce qu'il manque pour l'envoi offert), le rappel du droit de rétractation et le lien vers les CGV, puis « Payer ». Une quantité au-delà du stock est ramenée au stock et le panier le dit ; une variante masquée ou épuisée depuis l'ajout est signalée, et bloque le paiement tant qu'elle n'est pas retirée. « Payer » reste inactif, « Paiement bientôt disponible », tant que `STRIPE_SECRET_KEY` manque ; au lot 4, il appelle `POST /api/boutique/checkout` et redirige vers Stripe.
- **`POST /api/boutique/panier`** (lot 3) : reçoit des identifiants de variantes et des quantités, rend pour chacune le nom, la taille, le prix, le stock et la photo lus en base (ou « plus en vente »), les règles d'envoi, les événements de retrait et l'état de la boutique. Rien de ce que le navigateur croit savoir des prix n'est repris. 60 lectures par minute et par adresse, `no-store`.
- **`/boutique/merci?session_id=…`** : « Commande BP-0042 confirmée, le reçu part à l'adresse donnée à Stripe », lue côté serveur. Le panier est vidé. Un retour par « Annuler » ramène au panier, intact.
- **`/cgv`**, lien dans le pied de page à côté des mentions légales.
- **Nav** : « Boutique » après « Blog » (D18), dès qu'un article est en ligne. Sur les pages mises en cache (articles du blog et épisodes, une heure ; pages légales, jusqu'au déploiement suivant), le lien suit avec ce retard, comme les boutons d'appel de la nav.
- **Sitemap** : `/boutique` et chaque article en ligne, seulement s'il y en a.

## 6. Écrans du BO

- Entrée **« Boutique »** de la barre latérale, après Newsletter (lot 2).
- **`/boutique`** (lot 2) : les fiches (couverture, nom, slug, prix, stock des variantes visibles ou « Épuisé », statut), filtres Tous, En ligne, Brouillons, Archivés, ordre changé par ↑ ↓ dans « Tous », « Réglages » et « Nouvel article ». Un bandeau rappelle quand la boutique est fermée.
- **`/boutique/[id]`** et **`/boutique/nouveau`** (lot 2) : nom, slug suivi du nom tant qu'il n'est pas retouché, description (éditeur réduit de D6), photos (envoi recadré en carré, WebP de 1600 px dans `shop-media/products/`, texte alternatif obligatoire, ordre, la première en couverture), variantes (libellé, stock, visible, ordre, raccourcis « Tailles S à XXL » et « Taille unique »), statut (Brouillon, En ligne, Archivé), prix TTC saisi en euros (« 25 », « 25,90 », « 1 000 »), description SEO avec l'aperçu Google. Un article en ligne exige une photo et une variante visible. Une variante masquée faute de pouvoir être effacée est signalée. Les photos retirées sont effacées du bucket après l'enregistrement. « Supprimer » n'existe que pour un article jamais commandé, sinon le BO propose « Archivé ». Le lien « Voir sur le site » vise la page du lot 3.
- **`/boutique/commandes`** (lot 5) : vues « À préparer » (de la plus ancienne à la plus récente), « Expédiées et retraits », « Remboursées », « Toutes », avec leur nombre ; les paniers en cours de paiement et abandonnés n'y figurent jamais. Raccourcis vers la liste des colis de chaque événement qui en a à remettre, filtre par événement. Une commande dont le mail n'est pas parti est signalée. La barre latérale compte les commandes à préparer, et la liste des articles y renvoie.
- **`/boutique/commandes/[id]`** (lot 5) : articles (liés à leur fiche), montants (port, TVA, remboursé), adresse ou événement (avec un avertissement si l'événement a été supprimé), acheteur, paiement (date, CGV acceptées, « Voir dans Stripe »), suivi La Poste. Selon l'étape : « Marquer expédiée et prévenir l'acheteur » (numéro de suivi saisi, nettoyé, 8 à 30 lettres et chiffres), « Prête au retrait : prévenir l'acheteur », « Remise à l'acheteur », et le retour d'un cran après confirmation. L'état du mail de l'étape, et « Envoyer » ou « Renvoyer le mail ».
- **`/boutique/retraits/[eventId]`** (lot 5) : la liste des colis d'un événement (numéro, nom, téléphone, articles, total, case « remis »), triée par nom, à imprimer (barre latérale et en-tête masqués) ou à tenir au stand sur le téléphone avec un bouton « Remise » par colis. Elle signale les colis encore à préparer, pour lesquels aucun mail n'est parti.
- **`/boutique/reglages`** (lot 2) : ouverte ou fermée, forfait d'envoi (0 à 100 €, 0 = toujours offert), seuil de gratuité facultatif (refusé avec un forfait à 0), délai affiché, retrait proposé jusqu'à N jours avant (0 à 30), et le nombre d'événements à venir qui proposent le retrait.
- **`/events`** (lot 2) : la case « Retrait boutique » dans la fiche d'un événement, et l'étiquette « Retrait boutique » dans la liste.

## 7. Les flux

**Payer.**

1. Le panier envoie ses lignes et son mode de livraison à `POST /api/boutique/checkout`, limité en fréquence comme l'inscription à la newsletter.
2. Le serveur vérifie que la boutique est ouverte et que l'événement de retrait est encore proposé. Il appelle `shop_reserve_order` (D10), qui rend le numéro, les montants et les lignes au prix de la base.
3. Il crée la session Checkout : `mode: payment`, `locale: fr`, lignes en `price_data`, `expires_at` repris de la commande (31 minutes), `consent_collection.terms_of_service: required`, `metadata.order_id`, `client_reference_id` (le numéro). Pour un envoi, il ajoute `shipping_address_collection` (FR) et une option de port. Il enregistre l'identifiant de la session sur la commande (`shop_attach_session`), puis répond par l'adresse de Stripe.
4. Si Stripe refuse, la commande est rendue tout de suite (`shop_release_order`) et le panier affiche l'erreur.

**Webhook** (D11) :

- `checkout.session.completed`, payé : la commande, retrouvée par `metadata.order_id`, passe à « payée » (écriture conditionnelle), avec l'acheteur, l'adresse, l'acceptation des CGV et le paiement. Puis le message Discord, après la réponse (`after()`), avec un avertissement si `shortage`.
- `checkout.session.expired` : la commande passe d'« en attente » à « expirée » et son stock revient.
- `charge.refunded` : `refunded_cents` mis à jour. La commande passe à « remboursée » quand tout est remboursé.

**Expédier.** Au BO, « Marquer expédiée » enregistre le suivi et la date, puis envoie le mail par Resend. Si Resend échoue, la commande reste expédiée, l'erreur est notée dessus et le BO propose « Envoyer le mail ». Chaque étape est une écriture conditionnelle sur le statut attendu : une page restée ouverte, un second onglet ou un second admin ne font passer la commande qu'une fois et n'envoient qu'un mail.

**Le lien de suivi La Poste** (`https://www.laposte.fr/outils/suivre-vos-envois?code=…`) : la page existe, mais un numéro inventé n'y est pas repris (le paramètre disparaît de l'adresse). Le mail donne donc toujours le numéro en clair. À contrôler avec le premier vrai colis.

## 8. Lots

Chaque lot est recetté en local. Les lots 4 et 5 le sont contre le **mode test de Stripe** (clés de test, cartes de test, `stripe listen` pour faire suivre les webhooks vers la landing locale), et contre Mailpit pour les mails.

1. **Base** (fait le 30/11/2026, §13) : migration, fonctions de réservation et de paiement, types partagés (`packages/supabase`). Éprouvée sur une base locale : réservation tout ou rien, deux réservations concurrentes du dernier exemplaire, rejouabilité de chaque fonction, RLS d'un non-admin.
2. **Catalogue au BO** (fait le 30/11/2026, §14) : fiches, photos, variantes, stock, réglages, case « Retrait boutique » des événements.
3. **Vitrine** (landing, fait le 30/11/2026, §15) : `/boutique`, fiche, panier, nav, SEO, sitemap. Le bouton « Payer » reste inactif tant que `STRIPE_SECRET_KEY` est absente. Ce lot peut donc partir en production avant les suivants, à un détail près : le lien « Conditions générales de vente » du panier mène à `/cgv`, qui n'existe qu'au lot 6.
4. **Paiement** (landing) : création de session, webhook, page de remerciement, Discord, et les contrôles du §10. **Demande le compte Stripe en mode test.**
5. **Commandes au BO** (fait le 30/11/2026, §16) : listes, détail, expédition, retrait, mails Resend, liste des colis par événement.
6. **Pages légales et recette d'ensemble** : `/cgv` (brouillon à faire relire), mise à jour des pages Confidentialité (commandes, durée de conservation, Stripe) et Mentions légales, pied de page. Puis lint, typage, tests, builds, e2e.

## 9. À régler hors du code, avant l'ouverture

- **CGV** : le brouillon du lot 6 est à faire relire (comptable ou juriste). Il couvre l'identité de Liventure SAS, les prix TTC, le port, les délais, le droit de rétractation de 14 jours avec le formulaire type, les garanties légales et le médiateur.
- **Médiateur de la consommation** : en choisir un référencé par la CECMC, sur devis. C'est une obligation légale avec un coût annuel, pas un choix technique.
- **Refashion** : vérifier si Liventure doit adhérer pour des t-shirts imprimés, selon le fournisseur des t-shirts vierges. Si oui, afficher l'IDU dans les CGV.
- **Comptabilité** : avec le comptable, l'export Stripe suffit-il pour les ventes, et faut-il une facture sur demande ?
- **Le stock de départ**, les photos, les prix, le forfait de port et le délai d'expédition.

## 10. À contrôler en mode test (lot 4)

- Une session sans collecte d'adresse pour un retrait (D8).
- Le reçu Stripe en français : TVA affichée ou non. Si elle doit l'être, un taux manuel « inclus » (gratuit) se pose sur les lignes.
- La case des CGV et le libellé du bouton final de Stripe en français, à faire valider avec les CGV.
- Une clé restreinte suffit-elle à créer des sessions en `price_data` ? Si non, prendre la clé secrète.
- Apple Pay et Google Pay sur la page hébergée.
- L'adresse : `FR` seul refuse-t-il bien les DOM et Monaco ?

## 11. Hors V1

Produits numériques, billets d'événements, précommandes et ventes limitées dans le temps, codes promo (natifs chez Stripe avec `allow_promotion_codes`, à ouvrir facilement), bloc « Boutique » sur la home, envoi hors de France métropolitaine, factures, comptes clients et historique de commandes, export comptable depuis le BO, achat dans l'app Mon Bento Pop.

## 12. Mise en service, par Clément, guidé pas à pas

1. **Stripe** : ouvrir le compte au nom de Liventure SAS (identité, IBAN). Le mode test est disponible tout de suite, la vérification ne bloque que les vrais paiements.
2. **Stripe, Branding** : logo, icône, couleur de marque `#fbbf24`, couleur d'accent `#e63946`.
3. **Stripe, Public details** : nom « Bento Pop », mail de support `contact@bento-pop.com`, adresse des CGV `https://bento-pop.com/cgv`, libellé du relevé bancaire « BENTO POP ».
4. **Stripe, Customer emails** : reçus des paiements réussis et des remboursements.
5. **Stripe, Payment methods** : carte, Apple Pay, Google Pay. Rien à paiement différé.
6. **Stripe, Webhooks** : point d'accès `https://bento-pop.com/api/boutique/stripe` avec `checkout.session.completed`, `checkout.session.expired`, `charge.refunded`. Copier son secret.
7. **Stripe, API keys** : une clé restreinte `boutique-landing` (ou la clé secrète, cf. §10).
8. **Resend** : une clé « sending access » limitée à `news.bento-pop.com`, nommée `boutique-bo`.
9. **Coolify**, en **runtime** :
   - app **landing** : `STRIPE_SECRET_KEY`, `STRIPE_WEBHOOK_SECRET`, `BOUTIQUE_DISCORD_WEBHOOK_URL` (facultative) ;
   - app **back-office** : `RESEND_BOUTIQUE_API_KEY`.
10. Jouer la migration dans le Studio de `supabase.bento-pop.com` (base de la landing et du BO, pas « My Bento Pop »).
11. Fusionner : la landing se redéploie seule, le BO à la main.
12. Première commande réelle par l'équipe (envoi et retrait), remboursée ensuite depuis Stripe. Les frais de ce paiement test restent chez Stripe (§2).

## 13. Recette du lot 1 (30/11/2026)

Sur une pile Supabase locale à part (`project_id` `bento-pop-boutique`, API 55521, base 55522, image Postgres 17.6.1.167), montée depuis `~/.cache/bento-recette/boutique/sb/`, pour ne gêner aucune autre session.

- **Migration** : appliquée deux fois de suite sans erreur, puis toute la chaîne rejouée sur une base vierge (`supabase db reset`). `supabase db lint` (plpgsql_check) : aucune erreur.
- **`supabase/scripts/check-shop.sql`** : 82 contrôles, 0 manqué. Il couvre la lecture anonyme (fiches publiées, ni brouillon ni variante masquée, aucune commande), le non-admin connecté, la réservation (tout ou rien, prix de la base, port forfaitaire et offert, TVA, ordre du catalogue, refus sans rien écrire), le retrait (J+10, pile à J-3, trop proche, événement sans retrait), la boutique fermée, la session, le paiement et son rejeu, l'expiration et son rejeu, le ménage, le paiement après ménage avec et sans stock, les remboursements (partiel, rejoué, dans le désordre, total), le BO (lecture, étapes et retours d'un cran, refus de « remboursée », de « payée », des montants, de l'acheteur, de la création et de l'effacement), les contraintes et la numérotation après BP-9999. Le script annule tout à la fin.
- **`supabase/scripts/check-shop-concurrence.sh`** : deux connexions se disputent le dernier exemplaire. 4 contrôles, 0 manqué : la seconde attend le verrou de la première (2 s), puis repart avec un refus « stock ».
- **Les contrôles savent échouer** : sur la base locale, la lecture des commandes ouverte à anon, la garde des statuts retirée et la remise en stock sans condition de session ont donné 9 contrôles manqués. Sans le verrou des variantes, la seconde réservation tombe sur la contrainte de stock au lieu d'un refus propre : 1 manqué. Tout est revenu à 0 en rejouant la migration.
- **Qualité** : lint, typage et tests du monorepo verts (admin 299, landing 258, app 1 149). Au premier passage, un test de l'app qui mesure un délai réseau a échoué sous la charge de turbo (417 ms), et le typage d'admin et de quiz-wheel a échoué faute de `next-env.d.ts` dans le worktree neuf. Les deux sont passés une fois relancés, sans rien changer.

Pour rejouer :

```bash
supabase start -x studio,logflare,vector,imgproxy,edge-runtime,realtime,mailpit,supavisor --workdir ~/.cache/bento-recette/boutique/sb
docker exec -i supabase_db_bento-pop-boutique psql -U postgres -d postgres -q < supabase/scripts/check-shop.sql
supabase/scripts/check-shop-concurrence.sh supabase_db_bento-pop-boutique
supabase stop --no-backup --workdir ~/.cache/bento-recette/boutique/sb
```

## 14. Recette du lot 2 (30/11/2026)

Sur la même pile locale que le lot 1, avec le BO du worktree lancé par `~/.cache/bento-recette/boutique/admin.sh` (port 3121, configuration `bo-boutique` du `.claude/launch.json` du dépôt principal) et une vraie session admin sur la pile locale, sans mot de passe (`session-admin.mjs`, lien magique du GoTrue local). La RLS a donc joué pour de vrai.

- **Base** : `check-shop.sql` passe à 101 contrôles, 0 manqué ; la section 11 couvre la création, les photos dans l'ordre, la réservation faite pendant l'édition et gardée, le stock changé sur une valeur périmée (tout annulé, rien n'a bougé), le stock changé sur la valeur à jour, la variante commandée masquée et l'autre effacée, une variante d'une autre fiche ignorée, le slug déjà pris, sept photos, zéro variante, le réordonnancement, et le refus pour un non-admin et pour anon. Sans la garde du stock, 2 contrôles manquent. `check-shop-concurrence.sh` : 4 sur 4.
- **Écrans** : formulaire vide (nom, slug, prix requis) ; article en ligne sans photo refusé ; photo envoyée, recadrée et déposée (WebP 1600 × 1600 de 24 Ko dans `shop-media/products/`) ; photo sans texte alternatif refusée ; création en ligne avec cinq tailles, slug `t-shirt-popy-ete`, 2 590 centimes ; une commande prend un M pendant que la fiche est ouverte, puis passer M à 8 est refusé avec le message de `BPST1` ; après rechargement, une autre commande prend un M, et changer seulement le prix (27 €) garde M à 3 au lieu de l'écraser à 4, le formulaire affichant 3 ensuite ; M (commandée) et XXL (jamais) retirées : M masquée et signalée, XXL effacée, le bouton « Supprimer » remplacé par le conseil d'archiver ; liste, ordre changé et gardé au rechargement ; suppression d'un article jamais commandé ; photo retirée effacée du bucket ; réglages (seuil avec forfait à 0 refusé, puis 5,90 €, offert dès 50 €, boutique fermée) ; case « Retrait boutique » cochée sur un événement et son étiquette dans la liste.
- **Corrigé pendant la recette** : la première erreur affichée suit l'ordre de l'écran (le nom avant le slug), un prix vide dit « Prix requis », les deux cases à cocher ont un nom accessible.
- **Journaux** : aucune erreur dans la console ni dans le serveur, hors les refus d'un ancien jeton de session posé sur 127.0.0.1 par une recette précédente, avant la nouvelle session.
- **Qualité** : lint, typage, tests (admin 316, dont 17 de la boutique ; landing 258 ; app 1 149), builds, e2e de la landing (66). Le build de la landing est d'abord tombé dans `next/font` (« Cannot read properties of null (reading '1') », passager), puis est passé seul sans rien changer.
- **Typage** : le client Supabase typé du BO rend `never` pour les tables et les fonctions, comme partout ailleurs dans le BO ; les écrans de la boutique nomment donc les formes lues et envoyées avec les types partagés de `@bento-pop/supabase`.

## 15. Recette du lot 3 (30/11/2026)

Sur la même pile locale, avec la landing du worktree lancée par `~/.cache/bento-recette/boutique/landing.sh` (port 3221, configuration `landing-boutique`) et le jeu de données de `seed-vitrine.sh` : quatre fiches en ligne (t-shirt à trois tailles visibles dont XL épuisée, planche de stickers, poster dont il reste 2, tote bag épuisé), photos tirées des Popy du package brand et déposées dans `shop-media`, boutique ouverte (5,90 €, offert dès 50 €), un événement de retrait dans 40 jours et un autre dans 1 jour, que le délai de 3 jours doit écarter.

- **Écrans, en 1440 et en 375 px** : grille et étiquettes (« Plus que 2 », « Épuisé » en grisé) ; lien « Boutique » de la nav ; fiche du t-shirt (XL barrée, retrait proposé sur le seul événement à plus de 3 jours) ; « Ajouter au panier » sans taille refusé ; 2 puis 1 S ajoutés, puis « Déjà tout dans ton panier » au stock atteint ; « + » bloqué au stock du poster (2) ; tote bag « Épuisé pour le moment » ; panier à trois lignes (116 €, envoi offert, TVA 19,33 €), puis à 47 € (envoi 5,90 €, 52,90 €, TVA 8,82 €, « Plus que 3,00 € pour l'envoi offert »), puis en retrait (47 €, TVA 7,83 €) ; stock de S passé à 1 en base avec 3 au panier : quantité ramenée à 1 et message ; poster masqué en base : ligne « plus en vente », paiement bloqué jusqu'à son retrait ; boutique fermée en base : bandeau de pause dans le panier et sur les pages.
- **Réponses** : fiche inconnue en 404 ; `Product` en JSON-LD (prix `27.00`, `InStock`) ; panier en `noindex, follow` ; sitemap avec la boutique et ses quatre fiches ; API avec un panier illisible en 400 ; aucune erreur dans le journal du serveur.
- **Corrigé pendant la recette** : un `StampButton` inactif ressemblait à un bouton actif ; il est désormais terni et sans relief au survol (aucun autre écran de la landing n'en affiche d'inactif).
- **E2e** (bouchon PostgREST, 8 tests de plus, 74 en tout) : grille sans le brouillon et lien de la nav, fiche avec JSON-LD et tailles, 404 d'une fiche inconnue ou en brouillon, panier hors index, relecture du panier (prix de la base et non du navigateur, variante inconnue, variante d'un brouillon, identifiant illisible), 400 et 503, boutique debout sans base, sitemap.
- **Qualité** : lint, typage, tests (landing 271 dont 13 de la boutique ; admin 316 ; app 1 149), builds : les 22 tâches passent du premier coup.

## 16. Recette du lot 5 (30/11/2026)

Sur la même pile locale, avec le BO lancé par `admin.sh` (qui démarre aussi `faux-resend.mjs` sur le port 8798 : il garde chaque mail dans `mails/` et simule une panne par `/__panne?on=1`) et quatre commandes payées créées par les vraies fonctions de la base (`seed-commandes.sh` : un envoi, deux retraits sur un événement, un remboursement).

- **Base** : `check-shop.sql` passe à 108 contrôles (section 12 : l'échec puis l'envoi du mail notés, une expédition annulée qui efface le mail et le numéro de suivi, une nouvelle expédition qui repart sans mail, le mail gardé sans changement d'étape et entre « prête au retrait » et « remise », le refus pour un non-admin) ; toute la chaîne rejouée sur une base vierge, concurrence 4 sur 4, plpgsql_check sans erreur.
- **Écrans** : liste (3 à préparer, compteurs des vues, raccourci vers les 2 colis de l'événement, pastille de la barre latérale) ; numéro de suivi trop court refusé, puis « 6a 1234 5678 901 » enregistré en `6A12345678901` et le mail parti (expéditeur, réponse à, objet, numéro et lien de suivi, articles, total) ; « Prête au retrait » pendant une panne de Resend : la commande change d'étape, l'erreur s'affiche, « Envoyer le mail » après la panne le fait partir, et un seul mail est reçu ; liste des colis avec « Remise » au stand ; page restée ouverte après un changement fait ailleurs : refus avec « La commande a changé entre-temps » et aucun mail ; expédition annulée puis formulaire de suivi revenu. Le mail HTML s'affiche comme prévu (carte crème sur fond jaune).
- **Corrigé pendant la recette** : une expédition annulée gardait son numéro de suivi, et une remise annulée faisait croire qu'aucun mail « prête au retrait » n'était parti. La garde de la base règle les deux.
- **Journaux** : aucune erreur du serveur.
- **Qualité** : lint, typage, tests (admin 326 dont 10 de plus pour les commandes et les mails ; landing 271), builds. Trois tests de l'app mobile qui mesurent des délais (`boot-session`) ont échoué pendant que tout tournait en parallèle ; relancés seuls, les 1 149 passent. Le lot ne touche pas l'app.
