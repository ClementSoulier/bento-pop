# Boutique de bento-pop.com

Spécification de la boutique de la landing, de son catalogue et de ses commandes dans le back-office, avec un paiement par Stripe. Arbitrée le 30/11/2026 en deux séries de questions.

> **Statut au 30/11/2026 : les six lots sont faits et recettés en local** (§13 à §18), le paiement contre le mode test de Stripe, sur la branche `feat/boutique`. Avant la mise en service (§12), il faut régler les points juridiques du §9, dont la relecture des CGV, et les deux contrôles du §10 restés ouverts.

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
- **Facture** (vérifié le 30/11/2026) : pour une vente de biens à un particulier, service-public juge la facture obligatoire « pour les ventes à distance », sans demande du client ; l'article 289 du CGI ne la vise que pour les ventes à distance vers un autre pays de l'UE. Par prudence, une facture part pour chaque commande (D25). Une facture porte un numéro continu, sans trou.
- **Stripe Tax et Stripe Invoicing ne sont pas obligatoires** : aucun texte n'impose un outil de calcul de la TVA, que la boutique calcule elle-même (D15) pour la seule France. L'**e-reporting** des ventes aux particuliers (montants et TVA transmis à l'administration par une plateforme agréée) arrive pour les PME, annoncé au 1er septembre 2027 : il relève de la comptabilité de Liventure, pas de Stripe (§9).
- **Rétractation en ligne** : depuis le 19/06/2026 (ordonnance n° 2026-2 et décret n° 2026-3 du 5 janvier 2026, articles L221-21 et D221-5 du code de la consommation), un site marchand offre une fonctionnalité de rétractation gratuite, visible, directement accessible pendant tout le délai, identifiée par « renoncer au contrat ici » ou une formule analogue. L'acheteur y donne son nom, de quoi identifier le contrat et le moyen de recevoir l'accusé, puis confirme par « confirmer la rétractation » ou une formule analogue. L'accusé de réception, sur un support durable, reprend le contenu de la déclaration, sa date et son heure. Amende administrative jusqu'à 75 000 € pour une société.
- **CGV** : elles reprennent mot pour mot l'encadré sur les garanties légales (annexe de l'article D211-2) et le formulaire type de rétractation (annexe de l'article R221-1). Les deux textes du brouillon ont été comparés au texte de Légifrance le 30/11/2026 (un mot corrigé). La plateforme européenne de règlement en ligne des litiges a fermé le 20/07/2025 : plus de lien à donner.
- **REP textile** : toute entreprise qui met des textiles sur le marché français adhère à Refashion et reçoit un identifiant unique (IDU), obligatoire depuis 2022 et renouvelé chaque année. Reste à savoir si Liventure est « metteur en marché » pour des t-shirts achetés vierges puis imprimés : à vérifier avec Refashion (§9).

Sources : [tarifs Stripe France](https://stripe.com/fr/pricing), [frais des remboursements](https://support.stripe.com/questions/understanding-fees-for-refunded-payments), [factures après paiement](https://support.stripe.com/questions/pricing-for-post-payment-invoices-for-one-time-purchases-via-checkout-and-payment-links), [stock limité et expiration](https://docs.stripe.com/payments/checkout/managing-limited-inventory), [CGV dans Checkout](https://docs.stripe.com/payments/checkout/customization/policies), [options de livraison](https://docs.stripe.com/payments/checkout/custom-shipping-options), [médiation de la consommation](https://entreprendre.service-public.gouv.fr/vosdroits/F33338), [Refashion, IDU](https://faq.refashion.fr/hc/fr/sections/7649901218205-D%C3%A9claration-Contribution-IDU), [décret n° 2026-3](https://www.legifrance.gouv.fr/jorf/id/JORFTEXT000053298978), [article L221-21](https://www.legifrance.gouv.fr/codes/section_lc/LEGITEXT000006069565/LEGISCTA000032221365/?anchor=LEGIARTI000053310520), [encadré des garanties](https://www.legifrance.gouv.fr/codes/section_lc/LEGITEXT000006069565/LEGISCTA000032887060/?anchor=LEGIARTI000045981314), [formulaire type](https://www.legifrance.gouv.fr/codes/article_lc/LEGIARTI000045418600).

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
| D12 | **Mails à l'acheteur** (arbitré) : Stripe envoie le reçu (gratuit, à activer dans les réglages). Quand l'équipe marque la commande « expédiée » au BO avec le numéro de suivi, un mail part par Resend avec le lien La Poste. Pour un retrait, le mail part au passage à « prête au retrait » (événement, date, lieu, stand, numéro de commande à présenter). Expéditeur `Bento Pop <boutique@news.bento-pop.com>`, puisque les 3 domaines du plan gratuit sont pris, et réponses vers `contact@bento-pop.com`. Chaque mail compte dans les 100 du jour. Pas de facture Stripe (0,4 %) : la facture est faite par la boutique (D25). |
| D13 | **Statuts d'une commande** : en attente de paiement, expirée, payée (à préparer), expédiée ou prête au retrait, remise (retrait seulement), remboursée. Seul le BO fait passer une commande de « payée » à la suite. Un remboursement se fait dans le tableau de bord Stripe (lien depuis la commande au BO). Le stock n'est pas rendu tout seul après un remboursement, puisqu'on ne sait pas si l'article est revenu : l'équipe corrige le stock à la main. |
| D14 | **Numéro de commande** lisible, `BP-0001`, tiré d'une séquence en base, repris dans les mails, le BO et la description du paiement chez Stripe. |
| D15 | **TVA** : prix saisis TTC, TVA à 20 % calculée sur le total (articles et port) et stockée sur chaque commande pour la comptabilité. Stripe Tax n'est pas utilisé (payant, inutile pour la France seule). L'affichage de la TVA sur le reçu Stripe est à contrôler au lot 4 (§10). |
| D16 | **Moyens de paiement** : carte, Apple Pay et Google Pay, réglés dans le tableau de bord. Les moyens à paiement différé (prélèvement, virement) sont désactivés, et le webhook ne valide qu'un `payment_status = paid`. |
| D17 | **Discord** : « 🛍️ Commande BP-0042 : 3 articles, 54,80 €, envoi » ou « …, retrait à Japan Expo ». Jamais de nom ni d'adresse, comme pour la newsletter. Variable `BOUTIQUE_DISCORD_WEBHOOK_URL`, facultative. |
| D18 | **Boutique ouverte ou fermée** au BO : fermée, les pages restent visibles mais le panier affiche « La boutique fait une pause » et la création de session est refusée. Le lien « Boutique » de la nav apparaît dès qu'un article est publié. |
| D19 | **Pages publiques rendues à chaque requête**, comme `/emissions`, pour que le stock affiché soit juste. SEO : `Product` en JSON-LD (prix, disponibilité), Open Graph avec la première photo, sitemap. |
| D20 | **Variables runtime seulement** sur Coolify, jamais en Build Variable, et rien en `NEXT_PUBLIC_`. La landing porte les clés Stripe. Le BO n'appelle jamais Stripe en V1 : il n'a que la clé Resend de la boutique. |
| D21 | **Rétractation en ligne** (arbitré le 30/11/2026) : la page `/boutique/retractation`, par le lien « Renoncer au contrat ici » du pied de page de tout le site, des deux mails d'étape et (lot 4) de la page de remerciement. Le formulaire demande le nom et le prénom, le numéro de commande, l'adresse de la commande, et toute la commande ou une partie (articles décrits, sans lien), puis « Confirmer la rétractation ». La déclaration s'enregistre telle quelle, avec sa date et son heure, rattachée à la commande quand le numéro et l'adresse correspondent à une commande payée. L'accusé de réception part tout de suite par Resend depuis la landing, **même sans commande retrouvée**, comme la loi le demande ; s'il ne part pas, la page affichée en tient lieu et le BO le signale. Cinq envois par adresse IP et par quart d'heure. Discord est prévenu sans nom, sans adresse et sans texte saisi. Au BO : la liste des rétractations, le panneau sur la commande, « Marquer traitée ». Le remboursement se fait toujours dans Stripe. |
| D22 | **Frais de retour à la charge de l'acheteur** (arbitré), écrit dans les CGV et l'accusé. Remboursement des articles et du port payé dans les 14 jours, différable jusqu'au retour de l'article ou à la preuve de son envoi. |
| D23 | **Colis non retiré sur un événement** (arbitré) : l'équipe écrit à l'acheteur, qui choisit un envoi (au forfait de la boutique) ou le remboursement. Sans réponse sous 30 jours, la commande est annulée et remboursée. |
| D24 | **Pas d'échange** (arbitré) : pour une autre taille, rétractation puis nouvelle commande. |
| D25 | **Facture maison** (arbitré le 30/11/2026, au lieu de la facture de Stripe à 0,4 %, détail arbitré au lot 4) : au paiement, la commande reçoit un numéro de facture **`F-BENTO-2026-0001`**, une suite par année civile qui repart à 1 au 1er janvier, propre à la boutique (Liventure a d'autres factures). Il est tiré d'un compteur verrouillé dans la même transaction que `shop_mark_paid` : une séquence Postgres peut sauter des numéros, et les numéros `BP-` en ont (paniers abandonnés). La facture porte les mentions obligatoires (vendeur, forme et capital, siège, SIREN, TVA intracommunautaire, acheteur, adresse ou retrait, date, articles, prix unitaire HT, taux de TVA, totaux HT, TVA et TTC, port). Elle part **complète dans le mail** du paiement (« Merci pour ta commande », support durable) avec le lien de sa page imprimable `/boutique/facture/<jeton>`. Chaque remboursement reçu de Stripe pose un **avoir automatique** `A-BENTO-2026-0001` du montant remboursé de plus, TVA comprise, affiché sous la facture. Le téléphone n'est demandé que pour un retrait. |
| D26 | **Habillage par session** (arbitré le 30/11/2026) : le compte Stripe sert à tout Liventure, donc son nom public, ses couleurs et ses réglages restent ceux de Liventure. Chaque session de la boutique porte son habillage (`branding_settings`) : « Bento Pop », jaune `#fbbf24`, bouton rouge `#e63946`, et en production le logo et Popy servis par la landing (`/newsletter/logo-bento-pop.png`, `/newsletter/popy-content.png`). Le libellé bancaire du compte est déjà `LIVENTURE-BENTOPOP` : pas de suffixe. |
| D27 | **Colis perdu, abîmé ou revenu** (arbitré le 30/11/2026) : perdu ou abîmé, le risque reste au vendeur jusqu'à la remise ; nouvel envoi ou remboursement au choix de l'acheteur, sans attendre la réclamation La Poste. Revenu chez nous (non réclamé, adresse erronée) : nouvel envoi contre le forfait, ou remboursement complet, port compris. Un article indisponible après paiement est remboursé sous 14 jours au plus. |
| D28 | **Adresse de facturation et catégorie de l'opération** (demandé par Clément le 01/12/2026, après la revue de la facturation électronique) : une facture porte le nom et l'adresse du client (art. 242 nonies A de l'annexe II du CGI), or une commande en retrait n'en avait aucune. Chaque session Checkout demande l'adresse de facturation (`billing_address_collection: required`) ; pour un envoi, Stripe coche d'office « identique à la livraison », sans saisie de plus. Le webhook la garde dans `shop_orders.billing_address` (nom compris) par `shop_mark_paid` et son argument `p_billing_address`. La facture met dans « Client » le nom et l'adresse de facturation puis le mail, et garde dessous l'adresse de livraison ou l'événement du retrait. Elle porte aussi « Catégorie de l'opération : livraison de biens », sur la facture et sur chaque avoir : une des quatre mentions que le ministère annonce « à compter du 1er septembre 2026 », sans distinguer la taille de l'entreprise. Les trois autres ne visent pas la boutique (SIREN du client pour un client professionnel, option pour la TVA sur les débits pour des services, adresse de livraison déjà présente). Une commande payée avant le correctif garde sa facture sans adresse. Le BO affiche l'adresse de facturation dans « Acheteur ». |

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

**`shop_withdrawals`** (lot 6, D21) : `order_id` (la commande retrouvée, sinon null), `order_number` (le numéro saisi, remis en forme : « bp 42 » devient `BP-0042`), `name`, `email`, `scope` (`all` ou `partial`), `items` (les articles, pour une rétractation partielle), `submitted_at` (la date et l'heure qui font foi), `ack_sent_at` et `ack_error` (l'accusé parti ou l'erreur de Resend), `handled_at` (traitée au BO). Lue par les admins seulement ; le BO ne peut écrire que `handled_at`, ni créer, ni réécrire, ni effacer une déclaration.

**Bucket `shop-media`** : public en lecture, écriture admin.

**RLS et droits** : lecture anonyme des fiches publiées, de leurs photos et de leurs variantes visibles (stock compris) et des réglages. Le catalogue s'écrit par les admins (`is_admin()`). Les commandes et leurs lignes se lisent par les admins seulement. Le BO **ne crée ni n'efface** de commande, et ne peut changer que `status` et `tracking_number` (droits par colonne).

**Garde des statuts** (déclencheur `shop_orders_guard`) : le BO fait passer une commande de « payée » à « expédiée » (envoi) ou « prête au retrait » (retrait), puis « remise », et peut revenir d'un cran sur un clic de trop. Les dates d'étape se posent et s'effacent toutes seules ; une expédition annulée oublie aussi son numéro de suivi. L'état du mail (`mail_sent_at`, `mail_error`) repart de zéro quand la commande quitte « payée » ou y revient, et reste noté entre « prête au retrait » et « remise ». « Payée », « expirée » et « remboursée » ne passent que par les fonctions de la landing. Une commande remboursée le reste. Le BO peut écrire `status`, `tracking_number`, `mail_sent_at` et `mail_error`, rien d'autre.

**Factures et avoirs** (lot 4, D25) : sur `shop_orders`, `invoice_number` (unique), `invoice_token` (jeton de la page publique), `invoiced_at`, `invoice_mail_sent_at` et `invoice_mail_error` ; une commande payée a toujours sa facture (contrainte). **`shop_document_counters`** (série `F-BENTO` ou `A-BENTO`, année, dernier numéro ; aucun accès hors service-role) et `shop_next_document_number(série)`. **`shop_credit_notes`** : `order_id`, `number` (unique), `amount_cents` (TTC), `vat_cents`, `created_at` ; lus par les admins, jamais écrits par le BO.

**Fonctions de la landing**, réservées au service-role, toutes rejouables :

| Fonction | Appelée par | Rôle |
| --- | --- | --- |
| `shop_reserve_order(lignes, mode, événement)` | `POST /api/boutique/checkout` | D10. Rend la commande et ses lignes au prix de la base, ou `closed`, `pickup_unavailable`, `stock` avec les variantes en cause |
| `shop_attach_session(commande, session)` | idem, après Stripe | Note la session sur la commande en attente |
| `shop_release_order(commande, session)` | Stripe refuse ; `checkout.session.expired` | Commande expirée, stock rendu, une seule fois |
| `shop_mark_paid(commande, session, paiement, acheteur…)` | `checkout.session.completed` | Commande payée et facturée (numéro, jeton, date) ; `shortage` si son stock avait été rendu et revendu |
| `shop_record_refund(paiement, total remboursé)` | `charge.refunded` | Montant remboursé, jamais en recul ; « remboursée » quand tout l'est ; un avoir pour l'écart |
| `shop_record_withdrawal(numéro, nom, adresse, portée, articles)` | « Confirmer la rétractation » | D21. Enregistre la déclaration et la rattache à sa commande payée (même numéro, même adresse sans tenir compte de la casse) ; rend l'identifiant, le numéro remis en forme, la commande trouvée et la date d'envoi |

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
- **`/boutique/merci?session_id=…`** (lot 4, hors index) : « Commande BP-0042 confirmée », les articles, le total, la suite (envoi ou retrait), le lien vers la facture, puis « Renoncer au contrat ici » et les CGV. Lue en base par la session ; si le webhook n'est pas encore passé, Stripe dit si le paiement est acquis (« la confirmation arrive »), sinon « Paiement non abouti ». Le panier est vidé dès que le paiement est acquis. Un retour par la flèche de Stripe ramène au panier, intact.
- **`POST /api/boutique/checkout`** (lot 4) : réserve, crée la session (`allowed_payment_method_types: ['card']`, `payment_method_types` n'existant plus dans la version d'API épinglée), la note, répond par l'adresse de Stripe ; 409 avec la raison (stock par variante, boutique fermée, retrait retiré), 503 sans clé, 502 si Stripe refuse (commande rendue). Dix essais par adresse IP et par quart d'heure. Les sessions portent `metadata.source = boutique-bento-pop` : le compte Stripe sert à tout Liventure, le webhook ignore les autres.
- **`POST /api/boutique/stripe`** (lot 4) : signature vérifiée sur le corps brut, 400 sinon ; 500 si la base échoue, pour que Stripe renvoie l'événement.
- **`/boutique/facture/<jeton>`** (lot 4) : la facture et ses avoirs, document HTML autonome à imprimer ou enregistrer en PDF, jamais mis en cache ni indexé, sans référent.
- **`/cgv`** (lot 6) : le brouillon des conditions générales de vente (vendeur, champ, articles, prix, commande, paiement, livraison, retrait et colis non retiré, rétractation, encadré des garanties légales, données, médiation, textiles, formulaire type en annexe). Tant que `SHOP_LEGAL.draft` vaut `true` (`apps/landing/src/content/shop-legal.ts`), la page annonce une version provisoire, ne s'indexe pas et reste hors du sitemap ; le médiateur et l'IDU Refashion s'y affichent « à compléter ».
- **`/boutique/retractation`** (lot 6, D21, hors index) : « Renoncer à une commande », le formulaire, puis la déclaration envoyée avec sa date et son heure, et la suite (rien à renvoyer si la commande n'est pas partie, sinon l'adresse de retour et le remboursement). Le pied de page de tout le site porte « CGV » et « Renoncer au contrat ici ».
- **Confidentialité** et **Mentions légales** (lot 6) : les commandes et les rétractations (données, finalités, 10 ans comme pièces comptables), Stripe Payments Europe et La Poste parmi les destinataires, les mails de la boutique chez Resend, une section « Boutique » aux mentions légales.
- **Nav** : « Boutique » après « Blog » (D18), dès qu'un article est en ligne. Sur les pages mises en cache (articles du blog et épisodes, une heure ; pages légales, jusqu'au déploiement suivant), le lien suit avec ce retard, comme les boutons d'appel de la nav.
- **Sitemap** : `/boutique` et chaque article en ligne, seulement s'il y en a.

## 6. Écrans du BO

- Entrée **« Boutique »** de la barre latérale, après Newsletter (lot 2).
- **`/boutique`** (lot 2) : les fiches (couverture, nom, slug, prix, stock des variantes visibles ou « Épuisé », statut), filtres Tous, En ligne, Brouillons, Archivés, ordre changé par ↑ ↓ dans « Tous », « Réglages » et « Nouvel article ». Un bandeau rappelle quand la boutique est fermée.
- **`/boutique/[id]`** et **`/boutique/nouveau`** (lot 2) : nom, slug suivi du nom tant qu'il n'est pas retouché, description (éditeur réduit de D6), photos (envoi recadré en carré, WebP de 1600 px dans `shop-media/products/`, texte alternatif obligatoire, ordre, la première en couverture), variantes (libellé, stock, visible, ordre, raccourcis « Tailles S à XXL » et « Taille unique »), statut (Brouillon, En ligne, Archivé), prix TTC saisi en euros (« 25 », « 25,90 », « 1 000 »), description SEO avec l'aperçu Google. Un article en ligne exige une photo et une variante visible. Une variante masquée faute de pouvoir être effacée est signalée. Les photos retirées sont effacées du bucket après l'enregistrement. « Supprimer » n'existe que pour un article jamais commandé, sinon le BO propose « Archivé ». Le lien « Voir sur le site » vise la page du lot 3.
- **`/boutique/commandes`** (lot 5) : vues « À préparer » (de la plus ancienne à la plus récente), « Expédiées et retraits », « Remboursées », « Toutes », avec leur nombre ; les paniers en cours de paiement et abandonnés n'y figurent jamais. Raccourcis vers la liste des colis de chaque événement qui en a à remettre, filtre par événement. Une commande dont le mail n'est pas parti est signalée. La barre latérale compte les commandes à préparer, et la liste des articles y renvoie.
- **`/boutique/commandes/[id]`** (lot 5) : articles (liés à leur fiche), montants (port, TVA, remboursé), adresse ou événement (avec un avertissement si l'événement a été supprimé), acheteur, paiement (date, CGV acceptées, « Voir dans Stripe »), suivi La Poste. Selon l'étape : « Marquer expédiée et prévenir l'acheteur » (numéro de suivi saisi, nettoyé, 8 à 30 lettres et chiffres), « Prête au retrait : prévenir l'acheteur », « Remise à l'acheteur », et le retour d'un cran après confirmation. L'état du mail de l'étape, et « Envoyer » ou « Renvoyer le mail ».
- **`/boutique/retraits/[eventId]`** (lot 5) : la liste des colis d'un événement (numéro, nom, téléphone, articles, total, case « remis »), triée par nom, à imprimer (barre latérale et en-tête masqués) ou à tenir au stand sur le téléphone avec un bouton « Remise » par colis. Elle signale les colis encore à préparer, pour lesquels aucun mail n'est parti.
- **Facture sur la commande** (lot 4, D25) : numéro et date, état du mail (« Facture envoyée le… » ou l'erreur, avec « L'envoyer à la main » qui prépare un mail avec le lien), avoirs, « Voir la facture et les avoirs ».
- **`/boutique/retractations`** (lot 6, D21) : « À traiter » et « Toutes », de la plus récente à la plus ancienne : date et heure d'envoi, commande (ou « Commande introuvable : à rapprocher »), acheteur avec un lien pour répondre à la main qui reprend la déclaration, portée, état de l'accusé, « Marquer traitée » ou « Rouvrir » (écriture conditionnelle : une page restée ouverte est refusée). La commande concernée affiche le même panneau en tête de sa colonne, et la liste des commandes la signale. La pastille « Boutique » de la barre latérale compte les commandes à préparer et les rétractations à traiter.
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
4. **Paiement** (fait le 30/11/2026, §18) : création de session, webhook, page de remerciement (avec « Renoncer au contrat ici », D21), facture et avoirs (D25), Discord, et les contrôles du §10. Recetté avec la clé secrète de test collée par Clément dans `~/.cache/bento-recette/boutique/stripe-test.env` (jamais lue par l'agent) et la CLI Stripe 1.55.15, installée par npm (Homebrew refuse tout tant que Xcode n'est pas à jour) ; `stripe-listen.sh` passe la clé par `STRIPE_API_KEY`, sans `stripe login`.
5. **Commandes au BO** (fait le 30/11/2026, §16) : listes, détail, expédition, retrait, mails Resend, liste des colis par événement.
6. **Pages légales et rétractation en ligne** (fait le 30/11/2026, §17) : `/cgv` (brouillon à faire relire), la rétractation en ligne (D21) côté landing et BO, les pages Confidentialité et Mentions légales, le pied de page. Puis lint, typage, tests, builds, e2e.

## 9. À régler hors du code, avant l'ouverture

Revu le 30/11/2026, après la comparaison des CGV à six boutiques de produits dérivés (Bazar du Grenier, Traphic, Maliki, Entre Meufs, Wankul, OTP et Solary) et des recherches sur les médiateurs et les filières REP. Nos CGV étaient déjà plus complètes que l'échantillon (aucune n'a la rétractation en ligne ; plusieurs ont des clauses illégales : avoir au lieu du remboursement, port initial gardé, réclamation limitée à 7 ou 30 jours, refus d'un article porté).

- **CGV** (fait le 30/11/2026) : mention RCS (`RCS Le Mans 992 458 091`) et téléphone (`06 77 11 99 25`, celui déclaré chez Stripe), article indisponible après paiement, conservation 10 ans des commandes de 120 € et plus (L213-1, D213-1), colis perdu, abîmé ou revenu (D27), événement annulé, force majeure, propriété intellectuelle, tribunal du domicile (R631-3), langue. La facture porte aussi la mention RCS. Reste l'IDU Refashion, puis `SHOP_LEGAL.draft` à `false`.
- **Médiateur** : la **SMP** (Société Médiation Professionnelle, Alteritae, 5 rue Salvaing, 12000 Rodez, mediateur-consommation-smp.fr), 25 € HT pour 3 ans tant que le chiffre d'affaires TTC fait avec des particuliers reste sous 60 000 €, 150 € HT par médiation simple, seulement si un acheteur la demande. Formulaire rempli par l'agent dans Chrome le 30/11/2026 (secteur B01, CA particuliers 0 €, contact `contact@liventure.fr`) ; Clément coche l'anti-robot, envoie, signe la convention et paie. Affiché dans les CGV et les mentions légales.
- **Refashion** (REP textile) : obligatoire, Liventure met des t-shirts sur le marché sous la marque Bento Pop ; le fournisseur des t-shirts vierges ne la couvre pas. Déclaration **détaillée** : environ 4 centimes par t-shirt, 30 € de frais et environ 2 € de redevance ADEME, soit environ 45 € par an pour 300 t-shirts. L'espace adhérent est en maintenance depuis environ le 10/11/2026, sans date de reprise annoncée (la date du 1er décembre donnée le 30/11 n'avait aucune source) : demande envoyée par le formulaire de contact le 01/12/2026 (date de reprise, qui adhère pour un t-shirt vierge imprimé à notre marque, déclaration détaillée). Ensuite, inscription, puis IDU dans `SHOP_LEGAL.refashionIdu`. L'imprimeur ajoute le logo de tri (info-tri) dans l'encolure ou sur une étiquette. Les tote bags sont hors filière. Première déclaration des volumes 2026 du 13 janvier au 28 février 2027.
- **Emballages d'expédition** : achetés en France ou à La Poste, ils restent à la charge du fournisseur (une micro-entreprise n'en est plus le producteur depuis 2026). Rien à déclarer ni à afficher ; garder les factures. Achetés à l'étranger, il faudrait adhérer à Citeo au forfait (110 € HT par an).
- **Posters** (papier) : sous 5 tonnes par an, pas de contribution. Stickers vinyle : hors filière.
- **Invendus** : leur destruction est interdite ; les donner (avec une convention écrite) ou les recycler.
- **Stripe** : virements vers le Qonto en manuel (choix de Clément), délai de 3 jours ouvrables.
- **Facturation électronique** (revue le 01/12/2026, page de référence d'economie.gouv.fr ; impots.gouv.fr en maintenance ce jour-là) : la réception est obligatoire pour toutes les entreprises depuis le 1er septembre 2026, et Liventure reçoit déjà ses factures par Dougs (Clément, 01/12/2026). L'émission et l'e-reporting des petites entreprises commencent le 1er septembre 2027. Les ventes aux particuliers restent hors facture électronique : elles passeront par l'e-reporting (totaux par jour et par taux de TVA, par la plateforme agréée). Une entreprise qui achèterait sur la boutique devra recevoir une facture électronique à partir de cette date. Les quatre nouvelles mentions des factures sont traitées par D28.
- **Comptabilité** : avec le comptable, l'export Stripe et les factures de la boutique (D25) suffisent-ils pour les ventes ? Et comment l'e-reporting des ventes aux particuliers (septembre 2027) passera par Dougs ?
- **Le stock de départ**, les photos, les prix, le forfait de port et le délai d'expédition.

## 10. À contrôler en mode test (lot 4)

- **Fait** : une session de retrait ne demande ni adresse ni port, mais le téléphone (D8) ; la page de Stripe est en français, la case « J'accepte les conditions générales de vente de Bento Pop, dont le droit de rétractation de 14 jours » et le bouton « Payer » aussi ; le pays de livraison est verrouillé sur France (les DOM et Monaco ont leurs propres codes pays, hors de `FR`) ; seule la carte est proposée.
- **Le reçu de Stripe** : il n'a pas à porter la TVA, la facture de la boutique le fait (D25). Le mode test n'envoie pas de reçu par mail.
- **Reste ouvert** : la clé restreinte (la recette a pris la clé secrète ; à essayer au moment de la mise en service, sinon garder la clé secrète), et Apple Pay ou Google Pay, invisibles dans le navigateur de recette, à voir sur un téléphone lors du premier achat de l'équipe.

## 11. Hors V1

Produits numériques, billets d'événements, précommandes et ventes limitées dans le temps, codes promo (natifs chez Stripe avec `allow_promotion_codes`, à ouvrir facilement), bloc « Boutique » sur la home, envoi hors de France métropolitaine, factures, comptes clients et historique de commandes, export comptable depuis le BO, achat dans l'app Mon Bento Pop.

## 12. Mise en service, par Clément, guidé pas à pas

1. **Stripe** : compte ouvert au nom de Liventure SAS (fait le 30/11/2026). Les vrais paiements attendent la fin de son activation (identité, IBAN).
2. **Stripe, habillage** : rien à régler sur le compte, la boutique habille ses sessions elle-même (D26).
3. **Stripe, informations publiques** : laissées à Liventure (nom commercial « Bento Pop - Liventure », libellé bancaire `LIVENTURE-BENTOPOP`). Les CGV sont liées par la case de chaque session.
4. **Stripe, mails aux clients** : reçus des paiements réussis et des remboursements activés, en français (fait le 30/11/2026, par l'agent dans Chrome).
5. **Stripe, moyens de paiement** : rien à régler, la boutique ne propose que la carte, Apple Pay et Google Pay compris (`allowed_payment_method_types`).
6. **Stripe, webhook** : destination `boutique-bento-pop` créée en production le 30/11/2026 (`https://bento-pop.com/api/boutique/stripe`, charge utile instantanée, API `2026-11-18.endive`, `checkout.session.completed`, `checkout.session.expired`, `charge.refunded`). **Clément** révèle sa clé secrète de signature (`whsec_…`) et la colle dans `STRIPE_WEBHOOK_SECRET`. Tant que la PR n'est pas déployée, un remboursement d'un autre paiement Liventure y échouerait (404) : Stripe réessaie pendant trois jours.
7. **Stripe, clé API** : formulaire préparé le 30/11/2026 (clé `boutique-landing`, écriture sur Checkout Sessions seulement) ; **Clément** clique « Créer une clé » et la copie lui-même dans `STRIPE_SECRET_KEY`. Si elle ne suffit pas au premier achat, prendre la clé secrète du compte.
8. **Resend** : une clé « sending access » limitée à `news.bento-pop.com`, nommée `boutique`, posée sur le BO (mails d'étape) et sur la landing (accusés de rétractation).
9. **Coolify**, en **runtime** :
   - app **landing** : `STRIPE_SECRET_KEY`, `STRIPE_WEBHOOK_SECRET`, `RESEND_BOUTIQUE_API_KEY` (la même clé que le BO), `BOUTIQUE_DISCORD_WEBHOOK_URL` (facultative) ;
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

## 17. Recette du lot 6 (30/11/2026)

Sur la même pile locale, la landing lancée par `landing.sh` (qui envoie maintenant ses mails au faux Resend, comme le BO) et le BO par `admin.sh`, avec les commandes de `seed-commandes.sh`.

- **Base** : `check-shop.sql` passe à 125 contrôles (section 13 : « bp 0045 » avec l'adresse en capitales rattaché à sa commande, déclaration gardée nettoyée et datée, autre adresse ou numéro inconnu gardés sans commande, numéro hors format gardé tel quel, commande en attente jamais rattachée, partielle sans article et nom vide refusés, anon et membre connecté sans accès, l'admin qui lit et marque traitée mais ne réécrit ni n'efface).
- **Landing** : `/cgv` (bandeau provisoire, liste numérotée, guillemets insécables, encadré et formulaire type, médiateur « à compléter ») ; pied de page avec « CGV » et « Renoncer au contrat ici » ; formulaire envoyé vide (trois erreurs, rien enregistré) ; « bp 12 » avec l'adresse en capitales et une rétractation partielle : rattachée à BP-0012, page de confirmation avec la date et l'heure à la seconde, titre qui prend le focus, accusé reçu par le faux Resend (expéditeur, réponse à, objet, déclaration, adresse de retour, remboursement) ; BP-9999 pendant une panne de Resend : déclaration gardée, la page dit que l'accusé n'est pas parti et que la commande reste à retrouver.
- **BO** : pastille « Boutique » à 5 (3 commandes, 2 rétractations) ; liste des rétractations avec « Commande introuvable : à rapprocher » et « Accusé non parti : Resend a répondu 500 » ; panneau en tête de la commande BP-0012 ; « Marquer traitée » sur une page restée ouverte après un traitement fait ailleurs : refusée ; « Rouvrir » puis « Marquer traitée » : pastille à 4 ; mail « prête au retrait » de BP-0013 avec « Renoncer au contrat ici » et son lien.
- **Qualité** : lint, typage, tests (landing 284 dont 13 pour la rétractation ; admin 332 dont 6), builds, e2e (2 tests de plus : les CGV et le pied de page, la page de rétractation).

## 18. Recette du lot 4 (30/11/2026)

Contre le **mode test de Stripe** (environnement de test de Liventure, pays France, euro, version d'API `2026-11-18.endive`), avec `stripe-listen.sh` qui fait suivre les événements vers la landing locale, la landing (`landing.sh`, qui charge la clé de test et le secret d'écoute) et le BO (`admin.sh` et le faux Resend).

- **Base** : `check-shop.sql` passe à 138 contrôles (section 14 : facture, jeton et date sur chaque commande payée et jamais sur une commande en attente, cinq factures aux numéros consécutifs malgré les paiements rejoués, un numéro tiré dans une transaction annulée qui n'est pas perdu, deux avoirs pour deux remboursements et aucun pour les rejoués, la série `A-BENTO`, les droits du BO et d'anon) ; concurrence 4 sur 4.
- **Un achat complet** : stickers et poster au panier, « Payer 25,90 € », page de Stripe en français (adresse en France seulement, « Envoi La Poste 5,90 € », carte seule, case des CGV), carte de test publiée par Stripe, retour sur « Commande BP-0013 confirmée » et panier vidé. En base : payée, CGV acceptées, adresse gardée, stock décompté, facture `F-BENTO-2026-0001`, mail de facture reçu par le faux Resend (expéditeur, réponse à, objet, facture complète : 21,58 € HT, 4,32 € de TVA, 25,90 € TTC). La page de la facture s'imprime proprement.
- **Remboursement** de 5 € par l'API de test : `charge.refunded` reçu, 5 € notés, avoir `A-BENTO-2026-0001` (5 €, dont 0,83 € de TVA), visible au BO sous la facture.
- **Retrait** : session créée par la route sans adresse ni port, téléphone demandé, 15 €, expiration à 31 minutes ; expirée par l'API, la commande passe à « expirée » et le stock revient (36 → 39).
- **Webhook** : l'événement de paiement rejoué, signé, répond `paid-already` sans nouvelle facture ni mail ; une fausse signature répond 400.
- **Journaux** : aucune erreur, ni sur la landing ni sur le BO.
- **Qualité** : lint, typage, tests (landing 309 dont 25 pour le paiement, la facture et le webhook ; admin 335 dont 3 ; app 1 149), builds (22 tâches sans cache), e2e 79 sur 79 (3 de plus : paiement et webhook sans clé, page de remerciement sans paiement, en-têtes de la page de facture).

## 19. Recette de D28 (01/12/2026)

Sur le banc local (pile `bento-pop-boutique` remise à neuf, migrations du dépôt), avec le mode test de Stripe, `stripe-listen.sh`, la landing et le BO.

- **Base** : la migration `20261201120000_shop_billing_address.sql` passe sur la base de la migration de la boutique, puis une seconde fois sans erreur. `check-shop.sql` passe à 142 contrôles (section 15 : adresse de facturation gardée à côté de celle de livraison, appel à huit arguments de la landing d'avant D28 toujours accepté, une seule `shop_mark_paid`, réservée au service-role) ; concurrence 4 sur 4.
- **Retrait** (BP-0024, 5 €) : la page de Stripe ajoute « Informations de facturation » (nom, pays, adresse, code postal, ville) ; en base, `billing_address` porte le nom et l'adresse saisis. Facture `F-BENTO-2026-0001` : « Client » avec le nom, l'adresse et le mail, puis l'événement du retrait, et « Catégorie de l'opération : livraison de biens » ; même chose dans le texte brut du mail.
- **Envoi** (BP-0025, 10,90 €) : la case « Les informations de facturation sont identiques aux informations de livraison » est cochée d'office ; en base, les deux adresses sont identiques. Facture `F-BENTO-2026-0002` du « 1er décembre 2026 » (le premier du mois s'écrit désormais « 1er »).
- **BO** : la commande affiche « Facturation » et l'adresse sous l'acheteur.
- **Qualité** : lint, typage, tests (landing 314 dont 5 de plus ; admin 335), e2e 79 sur 79.
