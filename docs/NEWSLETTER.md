# Newsletter de bento-pop.com

Inscription à la newsletter sur la landing, liste des inscrits au back-office, message Discord à chaque inscription et désinscription. Arbitrée le 26/11/2026, passée en double validation le 01/12/2026 (D9 et D10).

## 1. Objectif

Récolter les adresses email des personnes qui veulent recevoir la newsletter de Bento Pop. Rien n'est envoyé par le site : la liste s'exporte du back-office vers l'outil d'envoi choisi le jour venu.

## 2. Décisions

| N° | Décision |
| --- | --- |
| D1 | **Une adresse email, rien d'autre.** ~~Pas de double validation par mail : l'inscription est enregistrée dès l'envoi du formulaire.~~ Remplacée par D9 le 01/12/2026 pour la validation ; le formulaire ne demande toujours que l'adresse. |
| D2 | **Deux formulaires** : une section « La newsletter » sur l'accueil, entre la Team et le pied de page (fond crème entre une section jaune et le footer noir), et un champ compact dans le pied de page des autres pages. Le footer de l'accueil n'a pas de champ, pour ne pas doubler la section juste au-dessus. |
| D3 | La provenance est gardée (`home` ou `footer`) et lisible au BO. |
| D4 | **Discord : le compteur seul.** « 📬 Nouvelle inscription à la newsletter (142 inscrits) », « 👋 Une désinscription de la newsletter (141 inscrits) ». Jamais d'adresse : Discord ne reçoit aucune donnée personnelle et n'a pas à figurer dans la politique de confidentialité. Une adresse déjà inscrite ne déclenche pas de message. Depuis D9, le message part à la confirmation, et le compteur ne compte que les inscrits confirmés. |
| D5 | ~~**Désinscription** par un formulaire sur `/confidentialite#newsletter` : l'adresse est effacée de la base, définitivement. La réponse est la même qu'elle soit inscrite ou non, pour que personne ne puisse tester qui est dans la liste. L'inscription répond de même.~~ Remplacée par D10 le 01/12/2026. |
| D6 | **Back-office** `/newsletter` : la liste (adresse, date, provenance), une recherche, un export CSV de toute la liste (`email,inscrit_le,provenance`) et un bouton pour retirer une adresse, par exemple sur une demande reçue par mail. Retirer depuis le BO ne prévient pas Discord. Depuis D9, la liste, l'export, le compteur du tableau de bord et l'envoi ne prennent que les inscrits confirmés, datés de leur confirmation ; les demandes en attente ne sont qu'un nombre, sous « 30 derniers jours ». |
| D7 | **Anti-abus** sans service tiers : un champ piège invisible (un robot qui le remplit reçoit un faux succès) et 5 envois par adresse IP et par quart d'heure pour chaque formulaire, en mémoire du conteneur de la landing. |
| D8 | Les écritures publiques passent par les actions serveur de la landing, en service-role : la table n'a aucune policy pour les visiteurs. Le BO lit et efface sous la RLS (`is_admin()`). |
| D9 | **Double validation par mail** (01/12/2026). Le formulaire enregistre une demande en attente et envoie un mail avec un lien de confirmation ; l'adresse n'est inscrite qu'une fois confirmée. Le lien mène à `/newsletter/confirmer`, qui ne confirme rien à l'ouverture (les antivirus des messageries ouvrent les liens tout seuls) : la page montre l'adresse et un bouton « Confirmer mon inscription », et seul ce clic inscrit. Le contact Resend est créé et Discord prévenu à ce moment-là. Le lien porte 32 octets aléatoires ; la base n'en garde que le SHA-256, effacé à la confirmation, et un second clic ne refait rien. Le lien vaut 7 jours, et une demande non confirmée est effacée au bout de 7 jours, par la landing elle-même après une inscription (pas de tâche planifiée). Les inscrits d'avant le 01/12/2026 restent inscrits. **Mails** : expéditeur `Bento Pop <newsletter@news.bento-pop.com>`, par la clé `RESEND_NEWSLETTER_API_KEY` déjà posée sur la landing ; ils comptent dans les 100 mails du jour du compte Resend, d'où 20 mails de confirmation par heure au plus, tous visiteurs confondus, et aucun renvoi à une même adresse moins d'une heure après le précédent, en plus des 5 envois par adresse IP et par quart d'heure de D7. **Réponse** : toujours « regarde ta boîte mail pour confirmer », que l'adresse soit nouvelle, en attente ou déjà inscrite, que le mail parte ou non (plafond atteint, clé absente). Une adresse déjà inscrite ne reçoit pas de mail. |
| D10 | **Désinscription** (01/12/2026) : par le lien personnel de Resend que porte chaque newsletter (NEWSLETTER-ENVOI.md, D8), ou en écrivant à `contact@bento-pop.com` (l'équipe retire l'adresse au BO). Le formulaire de `/confidentialite#newsletter` est retiré ; la page explique ces deux voies. |
| D11 | **Inscription depuis l'app** (01/12/2026), pour les comptes gardés seulement : leur adresse est déjà vérifiée par le code à 6 chiffres. Un bandeau en bas de l'onglet Notifs, fixé au-dessus des onglets (« La newsletter de Bento Pop », bouton « M'abonner »), puis une boîte de confirmation qui montre l'adresse masquée ; « M'abonner » inscrit l'adresse **confirmée d'office**, sans mail de confirmation, et un toast le dit. Le bandeau ne paraît que si l'adresse n'est pas inscrite ; une demande en attente du site compte comme non inscrite, et l'app la confirme. Sa croix le range 30 jours, par compte et par téléphone. **Circuit** : l'app appelle la landing (`GET` et `POST /api/newsletter/app`) avec le jeton de sa session ; la landing le fait vérifier par le GoTrue du Supabase mobile (`auth.getUser`) et n'inscrit que l'adresse qu'il rend, celle d'un compte non anonyme dont l'adresse est confirmée, jamais une adresse envoyée par l'app. Provenance `app`, contact Resend et message Discord comme une confirmation du site. 5 inscriptions par compte et 60 appels par adresse IP, par quart d'heure. Toute panne (landing injoignable, jeton refusé, route absente) tait le bandeau. Pas de désinscription dans l'app : D10 s'applique. Supprimer son compte de l'app ne désinscrit pas : l'inscription est un consentement à part, retiré par D10. |
| D12 | **Contre les spams** (13/12/2026) : après l'envoi du formulaire, le message ajoute « Rien reçu ? Jette un œil dans tes spams. » (le même pour toutes les adresses, comme le veut D9) ; une fois l'inscription confirmée, la page montre l'adresse d'envoi à ajouter à ses contacts et dit de signaler « Non spam » un numéro mal classé. Le mail de confirmation part du même domaine que la newsletter : s'il tombe dans les spams sans que la personne le sache, elle n'est jamais inscrite. L'inscription depuis l'app (D11) n'envoie pas de mail de confirmation ; son message n'est pas changé. |

## 3. Données

Table `landing_newsletter_subscribers` du Supabase de la landing, créée par la première migration et complétée par `20261126120000_landing_newsletter.sql` :

| Colonne | Type | Rôle |
| --- | --- | --- |
| `id` | uuid | Clé |
| `email` | citext, unique, 3 à 254 caractères | L'adresse, en minuscules à l'écriture ; l'unicité ignore la casse |
| `source` | text, `home`, `footer`, `app` ou `landing` | Le formulaire d'origine (`app` : compte gardé de l'app, D11 ; `landing` : valeur par défaut d'origine) |
| `consent_at` | timestamptz | Date de la demande d'inscription (la dernière, si un nouveau lien a été envoyé) |
| `confirmed_at` | timestamptz | Date de la confirmation ; vide pour une demande en attente. Défaut `now()`, gardé pour le code d'avant D9 ; le code actuel l'écrit toujours vide à la demande |
| `confirm_token_hash` | text, 64 caractères hexadécimaux, unique quand rempli | SHA-256 du jeton du lien ; effacé à la confirmation |
| `confirm_sent_at` | timestamptz | Dernier mail de confirmation : validité du lien (7 jours) et délai avant un renvoi (1 heure) |

Policies : `admins read newsletter` (select) et `admins delete newsletter` (delete), pour les admins. La migration répare au passage la tuile « Newsletter » du dashboard, qui lisait la table sans droit et affichait toujours 0.

La double validation (D9) vient de `20261201150000_newsletter_double_optin.sql` : colonnes, contraintes (format du haché, pas de jeton sur une ligne confirmée), index du haché et des demandes en attente. Les inscrits déjà présents y reçoivent `confirmed_at = consent_at`. La migration se joue avant la mise en ligne du nouveau code, et se rejoue sans jamais confirmer une demande en attente.

La provenance `app` (D11) vient de `20261201210000_newsletter_source_app.sql`, qui élargit la contrainte de `source`. Sans elle, une inscription depuis l'app est refusée par la base et l'app répond « réessaie ».

## 4. Code

- Landing : `src/lib/newsletter/` (actions serveur, jeton, délais et mail de confirmation dans `confirmation.ts`, message Discord, limites d'envois, lecture du formulaire), `src/components/newsletter/` (formulaire d'inscription, bouton de confirmation), `src/app/newsletter/confirmer/` (page du lien, `noindex`), `src/sections/Newsletter/`.
- Back-office : `src/app/(protected)/newsletter/`, `src/lib/newsletter/` (CSV, recherche, lecture des inscrits confirmés).
- Inscription depuis l'app (D11) : côté landing, `src/app/api/newsletter/app/route.ts` et `src/lib/newsletter/app.ts` ; côté mobile, `src/lib/newsletter.ts` (appels, croix, textes) et `src/components/notifications/NewsletterOffer.tsx`, posé par `app/(tabs)/notifications.tsx`.

## 5. Mise en service

1. Jouer la migration `supabase/migrations/20261126120000_landing_newsletter.sql` dans le Studio de `supabase.bento-pop.com` (base de la landing et du BO, pas « My Bento Pop »).
2. Créer un webhook dans le salon Discord choisi (Paramètres du salon, Intégrations, Webhooks) et copier son URL.
3. Dans Coolify, sur l'**app landing**, ajouter `NEWSLETTER_DISCORD_WEBHOOK_URL` en variable **runtime** (sans « Build Variable ») : elle est lue à chaque envoi, côté serveur. Sans elle, les formulaires marchent et rien ne part sur Discord.
4. Fusionner : la landing se redéploie seule, le back-office se redéploie à la main dans Coolify.

**Double validation (D9)**, dans cet ordre :

1. Jouer `supabase/migrations/20261201150000_newsletter_double_optin.sql` dans le Studio de `supabase.bento-pop.com`, avant la mise en ligne du code : le code en service continue d'inscrire directement, et ses inscrits sont confirmés d'office.
2. Aucune variable nouvelle : le mail de confirmation part par `RESEND_NEWSLETTER_API_KEY`, déjà posée en runtime sur l'app landing. Sans elle, l'inscription répond pareil mais n'enregistre rien (journal du serveur).
3. Fusionner, puis redéployer le back-office à la main.

**Inscription depuis l'app (D11)**, dans cet ordre :

1. Jouer `supabase/migrations/20261201210000_newsletter_source_app.sql` dans le Studio de `supabase.bento-pop.com`, avant la mise en ligne du code.
2. Aucune variable nouvelle : la route lit `NEXT_PUBLIC_MOBILE_SUPABASE_URL` et `MOBILE_SUPABASE_ANON_KEY`, déjà posées sur l'app landing pour les pages `/u/[pseudo]`. Sans elles, la route répond 503 et l'app ne montre pas le bandeau.
3. Fusionner : la landing et le back-office se redéploient seuls.
4. Côté app, le bandeau vient avec la prochaine build. Aux stores, l'adresse email d'un compte gardé sert désormais aussi, avec son accord, à lui envoyer la newsletter : les finalités à cocher en plus sont dans les fiches de la sortie, `UX-29-RECETTE-DE-SORTIE.md` §6.2 (Apple) et §6.4 (Google). Apple n'accepte de changer sa fiche qu'avec une nouvelle version de l'app : tout se remplit en une fois, à la sortie de la 2.0.0.

## 6. Le jour du premier envoi

> Depuis le 28/11/2026, l'envoi se prépare dans le BO lui-même, par Resend Broadcasts : cf. [NEWSLETTER-ENVOI.md](./NEWSLETTER-ENVOI.md), qui remplace cette section une fois en service.

- Exporter le CSV au BO et l'importer dans l'outil d'envoi.
- Ajouter cet outil aux destinataires de la politique de confidentialité (§5), puisqu'il recevra les adresses.
- Mettre dans chaque newsletter un lien de désinscription : celui de l'outil, ou `https://bento-pop.com/confidentialite#newsletter`. Une adresse désinscrite dans l'outil doit aussi être retirée au BO, et inversement, tant que les deux listes vivent séparément.

## 7. Hors V1

Préférences de contenu. Depuis, sont venus l'envoi depuis le BO, la synchronisation avec Resend et le lien de désinscription personnel (NEWSLETTER-ENVOI.md), puis la double validation par mail (D9).
