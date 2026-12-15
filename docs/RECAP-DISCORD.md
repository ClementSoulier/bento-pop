# Récap Discord quotidien

Chaque matin à 8 h, heure de Paris, quatre chiffres de l'app Mon Bento Pop dans le salon Discord de l'équipe, par le webhook qui y annonce déjà la newsletter. Arbitré le 07/12/2026.

Depuis le chantier 43 (9 décembre 2026), trois de plus sur les dernières 24 h : les succès débloqués, et, collection allumée, les vignettes données et les boîtes complétées (D6 à D9).

Depuis le chantier 44 (10 décembre 2026), deux de plus, capsules allumées : les capsules données, par provenance, et les capsules ouvertes (D10).

Depuis le chantier 45, une ligne de plus, collection allumée : les vignettes remises par code, par épisode, et les codes en attente d'un compte gardé (D11).

Depuis le chantier 56, une ligne en tête, tous les jours : les membres venus la veille, et combien sont repartis sans rien faire (D12).

## 1. Le message

```
☀️ **Récap App Mon Bento Pop du lundi 7 décembre**
• 👀 Membres venus hier : **6**, dont **2** sans rien faire
Sur les dernières 24 h :
• 👤 Nouveaux comptes gardés : **2**
• 💬 Commentaires postés : **5**
• 🏅 Succès débloqués : **9**
• 🎴 Vignettes données : **12**
• 🍱 Boîtes complétées : **1**
• 🎁 Capsules données : **7** (semaine 3, succès 2, édition 1, offertes 1)
• 🔓 Capsules ouvertes : **5**
• 🔑 Vignettes par code : **14** (épisode 11 de la saison 2 : 12, cartes : 2), en attente : **3**
Catalogue en ce moment :
• 🗂️ À valider : **0**
• 🖼️ Sans illustration : **17**
```

Collection éteinte, les lignes des vignettes et des boîtes n'y sont pas : le récap ne parle pas d'une collection que personne ne voit. Les lignes des capsules non plus, ni quand les capsules seules sont éteintes. La ligne des codes suit la collection seule : codes éteints, les codes mis de côté arrivent encore, et se comptent.

Rien que des nombres : aucun pseudo, aucune adresse, aucun titre. Discord ne reçoit aucune donnée personnelle, comme pour la newsletter (NEWSLETTER.md, D4).

## 2. Décisions

| N° | Décision |
| --- | --- |
| D1 | **Nouveaux comptes = comptes gardés.** Un compte que l'app reconnaît comme gardé : non anonyme, avec une adresse vérifiée (chantier 28). Il compte le jour où son adresse est vérifiée, date de création de son identité `email`, et non le jour où l'app l'a ouvert en anonyme. Les ouvertures anonymes de l'app ne comptent pas, ni les profils invités du back-office, qui n'ont pas de compte. |
| D2 | **Commentaires = ceux du fil de l'app** (`bento_comments`, chantier 22). Le blog n'a pas de commentaires. Tous ceux postés dans les 24 h comptent, y compris ceux masqués depuis par l'équipe. |
| D3 | **Les files du centre de tri** (MON-BENTO-POP-CATALOG.md, §14). « À valider » : propositions des utilisateurs (`pending`) et brouillons (`draft`), comme la file « À valider ». « Sans illustration » : items validés sans image, vide ou absente, comme la file « Images ». Ces deux chiffres sont l'état du catalogue au moment de l'envoi, pas sur 24 h. |
| D4 | **Déclenché par `pg_cron` et `pg_net` sur le Supabase mobile** (« My Bento Pop »), comme le battement des notifications push. Tout est en SQL : aucun code dans la landing ni le back-office, aucune variable Coolify, aucun redéploiement. Le webhook est une copie de `NEWSLETTER_DISCORD_WEBHOOK_URL` dans le coffre du projet (`recap_discord_webhook_url`), posée par Clément. Sans ce secret, rien ne part. 0 €. |
| D5 | **8 h de Paris, été comme hiver.** `pg_cron` compte en UTC et Supabase ne laisse pas changer son fuseau : le travail passe à 6 h et à 7 h UTC, et seul le passage qui tombe à 8 h de Paris poste (7 h UTC en hiver, 6 h UTC en été). Les 24 heures vont de 8 h la veille à 8 h. |
| D6 | **Succès débloqués = ceux datés des 24 h** (chantier 43, promis au 42). Un succès est daté de l'évènement qui l'a fait gagner (chantier 27) : celui qu'on vient de gagner compte ; celui qu'un rattrapage accorde pour un évènement ancien, non. Ils comptent même succès éteints, pour l'équipe. |
| D7 | **Vignettes données = exemplaires offerts par l'équipe** (`gift`) dans les 24 h, pas encore retirés (D39 du 43). Les capsules, les codes et les échanges auront leurs lignes avec leurs chantiers (44 à 47). Collection allumée seulement. |
| D8 | **Boîtes complétées = celles dont la dernière vignette est arrivée dans les 24 h** (D40 du 43) : chaque vignette de la série a un exemplaire non retiré, la boîte datée de la dernière obtenue, comme Collectionneur. Collection allumée seulement. |
| D9 | **Un texte écrit d'un jeu de chiffres** (`daily_recap_text`, un jsonb) : une ligne par chiffre présent. Les chantiers suivants (capsules ouvertes, codes, échanges, §12.9 de la roadmap 2.5) y ajoutent les leurs sans changer de signature ni rien supprimer. |
| D10 | **Capsules données = celles arrivées dans les 24 h, par provenance ; capsules ouvertes = celles ouvertes dans les 24 h** (§9 du 44). Une capsule compte à son arrivée, celles du passé posées à l'allumage comprises (D1 du 44) : le premier récap après l'allumage les compte toutes. Les provenances à zéro ne s'écrivent pas. Capsules allumées seulement (`capsules_open()`, la collection et son interrupteur). |
| D11 | **Vignettes par code = usages remis dans les 24 h, par épisode, les cartes ensemble ; en attente = codes mis de côté dans les 24 h par un compte pas encore gardé** (§6.8 du 45). Un code mis de côté puis remis le même jour compte dans les deux. Le détail et l'attente à zéro ne s'écrivent pas. Les numéros d'épisode ne sont pas des données personnelles. Collection allumée seulement, même codes éteints (D15 du 45). |
| D12 | **Membres venus hier = ceux qui ont ouvert l'app la veille, de minuit à minuit, heure de Paris**, et non sur les 24 h du reste (D17 du 56) : le relevé ne garde que des jours. La ligne est donc au-dessus de « Sur les dernières 24 h ». Équipe et comptes d'essai exclus quand leur interrupteur « Compter dans la fréquentation » est éteint ; invités du back-office et ouvertures sans pseudo toujours. Elle part même à zéro ; « sans rien faire » ne s'écrit pas à zéro. Relevé arrêté depuis la veille, elle dit « le relevé ne tourne plus » plutôt qu'un nombre trop bas. Le même nombre se lit sur la page « Fréquentation » du back-office. |

## 3. Fonctionnement

Migration `apps/mobile/supabase/migrations/20261207100000_recap_discord_quotidien.sql`, sur « My Bento Pop » :

- `daily_recap_counts(p_at)` rend les quatre chiffres, les 24 heures finissant à `p_at` ;
- `daily_recap_message(...)` écrit le texte, jours et mois en français à la main (`to_char` parle anglais chez Supabase), milliers séparés par une espace fine insécable ;
- `daily_recap_send(p_force, p_at)` vérifie l'heure de Paris (sauf `p_force`), lit le secret, vérifie que c'est bien une adresse de webhook Discord, et poste par `net.http_post`, `allowed_mentions` vide (aucun @everyone possible). Elle rend une phrase : « Envoyé : requête pg_net N. », ou la raison pour laquelle rien n'est parti ;
- le travail `recap-discord`, `0 6,7 * * *`.

Migration `apps/mobile/supabase/migrations/20261209100000_recap_discord_collection.sql` (chantier 43), sur « My Bento Pop » :

- `daily_recap_collection_counts(p_at)` rend les succès débloqués, les vignettes données, les boîtes complétées et l'état de l'interrupteur de la collection ;
- `daily_recap_figures(p_at)` réunit tous les chiffres en un jsonb, sans ceux de la collection quand elle est éteinte ;
- `daily_recap_text(p_at, chiffres)` écrit le texte, une ligne par chiffre présent ;
- `daily_recap_message(...)` garde sa signature et son texte au caractère près, en passant par `daily_recap_text` ;
- `daily_recap_send` garde sa signature, et poste le texte de tous les chiffres.

Migration `apps/mobile/supabase/migrations/20261209200000_capsules.sql` (chantier 44, partie 10), sur « My Bento Pop » :

- `daily_recap_capsule_counts(p_at)` rend les capsules données par provenance (semaine, succès, édition, offertes), les capsules ouvertes et l'état des capsules ;
- `daily_recap_figures` et `daily_recap_text` gardent leurs signatures et gagnent les deux lignes des capsules, après les boîtes.

Migration `apps/mobile/supabase/migrations/20261211100000_codes.sql` (chantier 45, partie 9), sur « My Bento Pop » :

- `daily_recap_code_counts(p_at)` rend les vignettes remises par code, les codes mis de côté, le détail par épisode et l'état de la collection ;
- `daily_recap_figures` et `daily_recap_text` gardent leurs signatures et gagnent la ligne des codes, après les capsules.

Migration `apps/mobile/supabase/migrations/20261216100000_mesurer_le_retour.sql` (chantier 56, partie 6), sur « My Bento Pop » :

- `daily_recap_member_counts(p_at)` rend les membres venus la veille de `p_at`, ceux venus sans rien faire, et si le relevé est passé depuis minuit ;
- `daily_recap_figures` et `daily_recap_text` gardent leurs signatures et gagnent la ligne des membres venus, sous le titre. Un jeu de chiffres sans elle rend le même texte qu'avant.

Le relevé passe à la minute 7 de chaque heure (travail `member-days`) : celui de 7 h 07 a fini la veille avant l'envoi de 8 h.

Rien ne se supprime, le travail `recap-discord` et le secret restent les mêmes. Aperçu du texte du moment, sans rien poster :

```sql
select public.daily_recap_text(now(), public.daily_recap_figures());
```

Toutes ces fonctions sont fermées aux clients de l'app (`anon`, `authenticated`). Aucune table ne change : la 1.1, la 0.1.0 et la 2.0.0 n'en voient rien.

## 4. Mise en service

Tout se joue sur **« My Bento Pop »**, ref `ggjgktbcqumfxrixcdyx`, sur supabase.com, dans l'éditeur SQL : https://supabase.com/dashboard/project/ggjgktbcqumfxrixcdyx/sql/new. Pas dans le Studio de `supabase.bento-pop.com`. Un nouvel onglet vide pour chaque requête.

1. **La migration.** Coller tout le fichier de migration, puis Run. Résultat attendu : une ligne `schedule` avec un numéro de travail. Rien ne part encore.
2. **Le secret.** Copier la valeur de `NEWSLETTER_DISCORD_WEBHOOK_URL` dans Coolify (app landing, onglet des variables d'environnement), puis, dans l'éditeur SQL, dans le navigateur :

   ```sql
   select vault.create_secret(
     'COLLER_ICI_L_URL_DU_WEBHOOK',
     'recap_discord_webhook_url',
     'Webhook Discord du récap quotidien, le même que NEWSLETTER_DISCORD_WEBHOOK_URL de la landing'
   );
   ```

   Résultat attendu : un identifiant (uuid). Le récap part dès le lendemain 8 h.
3. **L'essai.** `select public.daily_recap_send(true);` rend « Envoyé : requête pg_net N. » et le message arrive dans le salon. Puis `select status_code, error_msg from net._http_response where id = N;` : `204` attendu (la réponse se garde 6 heures).

Aucune variable d'environnement nouvelle, ni sur la landing, ni sur le back-office.

**Chantier 56.** Rien à jouer à part : la partie 6 de la migration du relevé. L'aperçu montre la ligne dès qu'elle est jouée, car le passé est repris. Éteindre d'abord l'interrupteur des comptes de l'équipe, sans quoi ils comptent.

**Chantier 45.** Rien à jouer à part : la partie 9 de la migration des codes. L'aperçu rend le même texte qu'avant tant que la collection est éteinte.

**Chantier 44.** Rien à jouer à part : la partie 10 de la migration des capsules. L'aperçu `select public.daily_recap_text(now(), public.daily_recap_figures());` rend le même texte qu'avant tant que la collection est éteinte.

**Chantier 43.** Coller tout le fichier `20261209100000_recap_discord_collection.sql` dans un nouvel onglet vide, puis Run. Résultat attendu : « Success. No rows returned ». Puis l'aperçu, en lecture seule : `select public.daily_recap_text(now(), public.daily_recap_figures());` rend le texte qui partirait maintenant, avec la ligne des succès, sans celles de la collection tant qu'elle est éteinte. Ni secret ni travail à reposer.

## 5. Contrôles

- **En local** : `apps/mobile/scripts/check-recap-discord.sql`, 24 contrôles dans une transaction annulée, aucun appel ne part (le 10 pour le chantier 43 : succès, vignettes données, boîtes complétées, collection éteinte, texte complet ; le 11 pour le chantier 44 : capsules données et ouvertes, éteintes, texte). La ligne des codes (chantier 45) se contrôle dans `apps/mobile/scripts/check-codes.mjs`, partie 14, et celle des membres venus (chantier 56) dans `apps/mobile/scripts/check-member-days-local.sql`, partie 11 :

  ```bash
  docker exec -i supabase_db_bento-pop-mobile psql -U postgres -d postgres -q < apps/mobile/scripts/check-recap-discord.sql
  ```

- **En production, en lecture seule** :

  ```sql
  -- Le travail
  select jobname, schedule, command, active from cron.job where jobname = 'recap-discord';
  -- Le secret est là, et a la forme d'un webhook Discord (sans l'afficher)
  select count(*) from vault.decrypted_secrets
  where name = 'recap_discord_webhook_url'
    and btrim(decrypted_secret) ~ '^https://((canary|ptb)\.)?discord(app)?\.com/api/(v[0-9]+/)?webhooks/';
  -- Les chiffres du moment
  select * from public.daily_recap_counts();
  select * from public.daily_recap_collection_counts();
  select * from public.daily_recap_capsule_counts();
  select * from public.daily_recap_code_counts();
  select * from public.daily_recap_member_counts();
  -- Le texte qui partirait maintenant (chantier 43)
  select public.daily_recap_text(now(), public.daily_recap_figures());
  -- Les derniers passages
  select status, return_message, start_time from cron.job_run_details
  where command = 'select public.daily_recap_send()'
  order by start_time desc limit 4;
  ```

  `return_message` dit seulement `1 row` : la phrase rendue par la fonction ne s'y lit pas. Un passage `failed` porte l'erreur.

## 6. Changer, suspendre, arrêter

- **Nouveau webhook** : le changer aux deux endroits, dans Coolify (`NEWSLETTER_DISCORD_WEBHOOK_URL`, app landing, runtime) et dans le coffre :

  ```sql
  select vault.update_secret(
    (select id from vault.secrets where name = 'recap_discord_webhook_url'),
    'COLLER_ICI_LA_NOUVELLE_URL'
  );
  ```

- **Suspendre** : `select cron.alter_job((select jobid from cron.job where jobname = 'recap-discord'), active := false);` (`true` pour reprendre).
- **Changer d'heure** : la condition `<> 8` de `daily_recap_send` et les heures UTC du travail vont ensemble ; une nouvelle migration change les deux.
