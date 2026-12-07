# Récap Discord quotidien

Chaque matin à 8 h, heure de Paris, quatre chiffres de l'app Mon Bento Pop dans le salon Discord de l'équipe, par le webhook qui y annonce déjà la newsletter. Arbitré le 07/12/2026.

## 1. Le message

```
☀️ **Récap App Mon Bento Pop du lundi 7 décembre**
Sur les dernières 24 h :
• 👤 Nouveaux comptes gardés : **2**
• 💬 Commentaires postés : **5**
Catalogue en ce moment :
• 🗂️ À valider : **0**
• 🖼️ Sans illustration : **17**
```

Rien que des nombres : aucun pseudo, aucune adresse, aucun titre. Discord ne reçoit aucune donnée personnelle, comme pour la newsletter (NEWSLETTER.md, D4).

## 2. Décisions

| N° | Décision |
| --- | --- |
| D1 | **Nouveaux comptes = comptes gardés.** Un compte que l'app reconnaît comme gardé : non anonyme, avec une adresse vérifiée (chantier 28). Il compte le jour où son adresse est vérifiée, date de création de son identité `email`, et non le jour où l'app l'a ouvert en anonyme. Les ouvertures anonymes de l'app ne comptent pas, ni les profils invités du back-office, qui n'ont pas de compte. |
| D2 | **Commentaires = ceux du fil de l'app** (`bento_comments`, chantier 22). Le blog n'a pas de commentaires. Tous ceux postés dans les 24 h comptent, y compris ceux masqués depuis par l'équipe. |
| D3 | **Les files du centre de tri** (MON-BENTO-POP-CATALOG.md, §14). « À valider » : propositions des utilisateurs (`pending`) et brouillons (`draft`), comme la file « À valider ». « Sans illustration » : items validés sans image, vide ou absente, comme la file « Images ». Ces deux chiffres sont l'état du catalogue au moment de l'envoi, pas sur 24 h. |
| D4 | **Déclenché par `pg_cron` et `pg_net` sur le Supabase mobile** (« My Bento Pop »), comme le battement des notifications push. Tout est en SQL : aucun code dans la landing ni le back-office, aucune variable Coolify, aucun redéploiement. Le webhook est une copie de `NEWSLETTER_DISCORD_WEBHOOK_URL` dans le coffre du projet (`recap_discord_webhook_url`), posée par Clément. Sans ce secret, rien ne part. 0 €. |
| D5 | **8 h de Paris, été comme hiver.** `pg_cron` compte en UTC et Supabase ne laisse pas changer son fuseau : le travail passe à 6 h et à 7 h UTC, et seul le passage qui tombe à 8 h de Paris poste (7 h UTC en hiver, 6 h UTC en été). Les 24 heures vont de 8 h la veille à 8 h. |

## 3. Fonctionnement

Migration `apps/mobile/supabase/migrations/20261207100000_recap_discord_quotidien.sql`, sur « My Bento Pop » :

- `daily_recap_counts(p_at)` rend les quatre chiffres, les 24 heures finissant à `p_at` ;
- `daily_recap_message(...)` écrit le texte, jours et mois en français à la main (`to_char` parle anglais chez Supabase), milliers séparés par une espace fine insécable ;
- `daily_recap_send(p_force, p_at)` vérifie l'heure de Paris (sauf `p_force`), lit le secret, vérifie que c'est bien une adresse de webhook Discord, et poste par `net.http_post`, `allowed_mentions` vide (aucun @everyone possible). Elle rend une phrase : « Envoyé : requête pg_net N. », ou la raison pour laquelle rien n'est parti ;
- le travail `recap-discord`, `0 6,7 * * *`.

Les trois fonctions sont fermées aux clients de l'app (`anon`, `authenticated`). Aucune table ne change : la 1.1, la 0.1.0 et la 2.0.0 n'en voient rien.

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

## 5. Contrôles

- **En local** : `apps/mobile/scripts/check-recap-discord.sql`, 16 contrôles dans une transaction annulée, aucun appel ne part :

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
