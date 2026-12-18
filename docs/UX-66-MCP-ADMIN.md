# Chantier 66 · Le back-office depuis Claude (MCP admin)

**État** : demandé, arbitré et codé le 17 décembre 2026, en local. Rien n'est en ligne : restent la
fusion, la migration et l'allumage, sur l'accord de Clément (§11).

## 1. Ce que ça fait

Chaque membre de l'équipe branche son Claude (claude.ai, ordinateur, téléphone, Claude Code) au
back-office, une seule fois, avec son propre compte. Ensuite il demande, et Claude fait :

- « Quelles fiches attendent une validation ? Valide les sept premières, refuse la dernière. »
- « Prépare le bento de lundi sur le thème de l'hiver. »
- « Écris l'article sur le dernier épisode et mets-le en brouillon. »
- « Il reste quoi à expédier à la boutique ? »
- « Masque ce commentaire et dis-moi ce qui a été signalé cette semaine. »

**Tout** ce que fait le back-office est couvert : 152 gestes sur 160, par 120 outils. Les huit qui
restent dehors ne sont pas des gestes d'admin à confier à Claude : choisir son mot de passe, régler
les droits de Claude, valider à sa place (la liste et les raisons sont dans `coverage.test.ts`).

Coût : 0 €. Le serveur est une adresse de plus du back-office, et chacun utilise son abonnement
Claude. Un compte gratuit suffit, il accepte un seul connecteur de ce type.

## 2. Ce qu'on reprend de Liventure, et ce qu'on change

Le back-office Liventure a le même outil depuis le 13 octobre 2026 (101 outils). Sa session a donné
son retour d'expérience le 17 décembre.

| Leçon                                                                                    | Ce qu'on en fait                                                                          |
| ---------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------- |
| La connexion par l'identité publiée de Claude marche                                     | Reprise telle quelle                                                                      |
| Premier essai raté : session expirée, page d'accord perdue après la reconnexion          | `/login` et `/securite` gardent l'adresse **entière** ; aujourd'hui elles la coupent      |
| Claude garde la liste d'outils reçue à la connexion                                      | Choix « lire » ou « lire et modifier » sur la page d'accord ; consigne écrite sur l'écran |
| Un renouvellement de jeton perdu oblige à se reconnecter                                 | L'ancien jeton reste accepté deux minutes                                                 |
| Les confirmations affichées par Claude dépendent de ses réglages, elles ne protègent pas | Le serveur impose lui-même un code ou un clic (§4)                                        |
| Un outil qui refait sa propre requête finit par diverger de l'écran, et par tomber       | Un outil appelle l'action ou le chargeur de l'écran, jamais une copie                     |
| Des outils manquants découverts à l'usage, sur six lots                                  | Un test refuse toute action du back-office sans outil (§7)                                |
| Droits déclarés outil par outil, après coup                                              | Déclarés dès le premier, refusés par défaut                                               |

## 3. Comment ça marche

```
Claude ──HTTPS──▶ admin.bento-pop.com/mcp ──▶ les actions du back-office ──▶ les deux Supabase
                   jeton de la personne         mêmes règles, même journal
```

- **Dans le back-office lui-même**, pas un service à part : même déploiement, rien à surveiller.
- **Les actions du back-office sont appelées telles quelles.** `requireAdmin()` rend la personne portée par le
  jeton au lieu de lire les cookies. Les règles, les refus et le journal restent à un seul endroit.
  Essayé le 17 décembre : une vraie action répond par `/mcp`, et la même demande sans identité
  échoue.
- Kit officiel `@modelcontextprotocol/server` 2.5, qui sert aussi les clients plus anciens. Il
  demande Zod 4 : ajouté sous le nom `zod4`, le Zod 3 du reste du dépôt ne bouge pas.

### La connexion

1. La personne ajoute `https://admin.bento-pop.com/mcp` dans son Claude.
2. Claude ouvre le back-office. Elle se connecte comme d'habitude, double authentification comprise.
3. L'écran « Autoriser Claude » dit qui demande, au nom de quel compte, et propose **Lire seulement**
   ou **Lire et modifier**.
4. Le compte, son rôle et sa double authentification sont relus à chaque appel : un compte fermé, ou
   une connexion coupée, ne passe plus aussitôt. Retirer un accès ou changer de mot de passe coupe
   tous les Claude de la personne, pour de bon.

Technique : OAuth 2.1, PKCE S256, liste blanche des deux identités publiées par Anthropic, aucun
enregistrement de client, aucune redirection vers une adresse non vérifiée. Jeton d'accès d'une
heure, renouvellement de 30 jours. Ils sont opaques et gardés hachés : **aucun secret à poser dans
Coolify**. Un jeton de renouvellement déjà remplacé et rendu quand même, au-delà de deux minutes,
coupe la connexion : il est en deux mains. Une panne du serveur de comptes, elle, ne coupe rien.

### L'interrupteur

Le serveur arrive **éteint**. Un admin l'allume sur la page « Accès Claude », et l'éteint pour tout le
monde d'un geste. Éteint, les adresses répondent 404.

## 4. Quatre niveaux de gestes

Claude lira des textes écrits par des membres : pseudos, commentaires, fiches proposées, messages de
rétractation. L'un d'eux peut contenir une consigne piégée. Le serveur doit donc tenir seul, sans
compter sur la prudence de Claude.

| Niveau       | Quoi                                                                                                  | Comment                                                                             |
| ------------ | ----------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------- |
| **Lire**     | Tous les écrans, adresses et téléphones compris                                                       | Direct                                                                              |
| **Modifier** | Ce qui se corrige : fiches, textes, ordre, commandes, modération. **Publier aussi, si on le demande** | Direct, avec une connexion « Lire et modifier ». Tout est noté au journal           |
| **Un oui**   | Ce qui part vers tout le monde ou ne se rattrape pas                                                  | Claude montre ce qui va se passer, la personne répond oui, le serveur exige un code |
| **Un clic**  | Ce qui coupe l'app, efface un compte ou donne un accès                                                | Claude prépare, la personne valide sur une page du back-office                      |

Les choix de Clément, cas par cas :

| Geste                                                                    | Niveau                                                         |
| ------------------------------------------------------------------------ | -------------------------------------------------------------- |
| Envoyer, programmer ou relancer la newsletter                            | Un oui                                                         |
| Annoncer une boîte, programmer une édition                               | Un oui                                                         |
| Les sept interrupteurs de l'app, ouvrir ou fermer la boutique            | Un oui                                                         |
| Supprimer un contenu ou un inscrit                                       | Un oui                                                         |
| Fusionner des fiches                                                     | Un oui                                                         |
| Couper un code ou des cartes, annuler un échange, reprendre une vignette | Un oui                                                         |
| Offrir une capsule ou une vignette                                       | Un oui                                                         |
| Tirer le code d'un profil invité                                         | Un oui, le code et le message s'écrivent dans la conversation  |
| Salons : tirer des cartes, changer le lien de l'écran                    | Un oui, les codes et le lien ne s'affichent qu'au back-office  |
| Maintenance, versions minimales                                          | **Un clic**                                                    |
| Supprimer un compte, bannir                                              | **Un clic**                                                    |
| Comptes de l'équipe au back-office                                       | **Un clic**, le lien d'invitation ne s'affiche que sur la page |

**Le oui** : le premier appel ne fait rien et rend un aperçu avec un code. Le second, avec ce code et
les mêmes valeurs, agit. Le code sert une fois, dix minutes, pour cette demande seulement. Au moment
d'agir, le serveur refait l'aperçu : si ce que la personne a lu a changé depuis (un numéro retouché,
un inscrit de plus), il ne fait rien et le remontre avec un nouveau code. Le serveur ne peut pas
prouver que le oui vient de la personne : c'est la limite acceptée de ce niveau.

**Le clic** : la page montre ce qui va se passer, relu en base au moment où elle s'ouvre. L'action part
avec la session de la personne, double authentification comprise. Une demande expire au bout d'une
heure, ne sert qu'une fois, et seule la personne qui l'a faite peut la valider.

Une demande réglée est vidée : il n'en reste que le titre et l'issue, pas les valeurs.

## 5. Les 120 outils

Un outil par geste parlant, pas par bouton. Les noms disent la rubrique, car le connecteur Liventure
a déjà un `creer_episode`, un `sondages` ou un `creer_evenement` qui veulent dire autre chose.

| Rubrique                 | Lire                                                                                                 | Modifier                                                                                                                                                                                                      |
| ------------------------ | ---------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Général                  | `accueil`, `rechercher_bento_pop`, `journal_bento_pop`, `demandes_claude`, `image_deposee`           | `deposer_image`, `supprimer_bento_pop` ⚠                                                                                                                                                                      |
| Membres, bentos          | `membres`, `membre`, `bentos`, `bento`, `frequentation`                                              | `modifier_membre`, `creer_profil_invite`, `ajouter_bento`, `coup_de_coeur`, `compter_membres` ⚠, `code_membre` ⚠, `offrir` ⚠, `reprendre_vignette` ⚠, `supprimer_compte` ⚠, `supprimer_comptes_sans_profil` ⚠ |
| Modération               | `signalements`, `commentaires`                                                                       | `moderer`, `effacer_reseaux` ⚠, `bannir` ⚠                                                                                                                                                                    |
| Catalogue                | `catalogue`, `fiche`, `images_proposees`, `types_de_fiche`                                           | `creer_fiche`, `modifier_fiche`, `valider_fiches`, `refuser_fiche`, `illustrer_fiche`, `regler_type`, `fusionner_fiches` ⚠                                                                                    |
| Agenda du site           | `agenda_site`                                                                                        | `enregistrer_date_agenda`                                                                                                                                                                                     |
| Émissions, podcasts      | `episodes_site`, `episode_site`                                                                      | `enregistrer_emission`, `enregistrer_podcast`                                                                                                                                                                 |
| Blog                     | `articles`, `article`                                                                                | `enregistrer_article` (en Markdown), `apercu_article`, `enregistrer_categorie`                                                                                                                                |
| Sondages                 | `sondages_site`                                                                                      | `enregistrer_sondage`, `ouvrir_sondage`, `clore_sondage`                                                                                                                                                      |
| Équipe, réglages du site | `equipe_site`, `reglages_site`                                                                       | `enregistrer_membre_equipe`, `modifier_reglages_site`                                                                                                                                                         |
| Newsletter               | `newsletter`, `numero`                                                                               | `enregistrer_numero`, `envoyer_essai`, `annuler_envoi`, `envoyer_numero` ⚠                                                                                                                                    |
| Boutique                 | `produits`, `produit`, `commandes`, `commande`, `retractations`                                      | `enregistrer_produit`, `ranger_produits`, `regler_boutique`, `avancer_commande`, `traiter_retractation`                                                                                                       |
| Collection               | `collection`, `boite`, `capsules`, `succes`                                                          | `enregistrer_boite`, `enregistrer_vignette`, `ranger_boite`, `publier_boite`, `enregistrer_succes`, `activer_succes`, `annoncer_boite` ⚠                                                                      |
| Codes, échanges          | `codes`, `echanges`                                                                                  | `enregistrer_code`, `regler_echanges_membre`, `couper_code` ⚠, `annuler_echange` ⚠                                                                                                                            |
| Salons                   | `salons`, `salon`                                                                                    | `enregistrer_salon`, `ecran_stand`, `changer_lien_stand` ⚠, `cartes_salon` ⚠                                                                                                                                  |
| Éditions                 | `editions`, `edition`                                                                                | `enregistrer_edition`, `vignette_edition`, `programmer_edition` ⚠                                                                                                                                             |
| Quiz                     | `quiz`, `questions_quiz`, `etapes_quiz`, `oeuvres_quiz`, `quiz_du_jour`, `choix_quiz`, `series_quiz` | `enregistrer_question`, `trancher_questions`, `enregistrer_etape_quiz`, `enregistrer_oeuvre_quiz`, `regler_themes_quiz`, `choisir_quiz_du_jour`, `proteger_journee` ⚠                                         |
| App, comptes             | `reglages_app`, `comptes_admin`                                                                      | `interrupteur` ⚠, `regler_app` ⚠, `gerer_compte_admin` ⚠                                                                                                                                                      |

⚠ : un oui ou un clic, selon le §4. `supprimer_bento_pop` réunit les suppressions de contenu de toutes
les rubriques.

Règles d'écriture, reprises de Liventure :

- **Seuls les champs donnés changent.** Les actions du back-office réécrivent la fiche entière :
  l'outil la relit et fusionne avant d'appeler.
- **Une liste se donne en entier, sans rien perdre** : une entrée déjà là garde ce qui n'est pas
  redonné (la photo d'un invité), et la réponse dit ce qui a disparu.
- **Un champ mal nommé est refusé**, jamais ignoré : sans cela, un brouillon vide passait pour créé.
- **Rien ne s'écrit tant que tout n'est pas compris** : un nom ambigu rend les candidats.
- **Par lot** quand le geste est en série : valider vingt fiches est un seul appel.
- Trente écritures et cent vingt appels par minute et par personne.
- La réponse dit ce qui a changé, avant et après, et qui a été prévenu.

## 6. Les images

Un appel MCP ne porte que du texte. `deposer_image` rend un lien valable quinze minutes, pour un
seul fichier :

- dans Claude Code, Claude y envoie le fichier lui-même ;
- sur téléphone ou claude.ai, la personne ouvre le lien et choisit la photo, avec le recadrage
  habituel.

Claude reçoit ensuite la référence et la pose où il faut. Les images de Wikimedia Commons proposées
pour le catalogue marchent sans dépôt. Le son des podcasts reste au back-office.

## 7. Ce qui garde l'ensemble juste

- **Un test compte les actions.** Chaque action exportée du back-office doit avoir son outil, ou une
  exception écrite avec sa raison. Un nouvel écran sans outil fait échouer la suite : l'écran et
  l'outil sortent ensemble.
- **Un outil déclare son niveau et ses droits** ; sans déclaration, il est refusé.
- **Tout ce que Claude modifie va au journal**, marqué « avec Claude », y compris les 45 gestes que le
  back-office ne note pas aujourd'hui (valider une fiche, enregistrer un article, ouvrir un
  sondage…). Les lectures sont comptées à part, 90 jours, sans leur contenu.

### Pièges relevés dans le code

| Piège                                                                                                | Parade                                                                         |
| ---------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------ |
| Sans cookies, le client du site lit en anonyme : une suppression toucherait 0 ligne et dirait « ok » | `createServerClient()` rend le client de service quand l'appel vient de Claude |
| `shop_admin_save_product` et `shop_admin_reorder_products` refusent le client de service             | La migration l'accepte                                                         |
| Enregistrer un épisode sans `feed_guid` en crée un neuf : les applis d'écoute le verraient en double | L'outil relit toujours la fiche                                                |
| Une date d'épisode illisible devient vide sans erreur                                                | L'outil la refuse avant                                                        |
| `sendIssue` n'aligne pas les désinscrits                                                             | L'outil passe toujours par `prepareSend`                                       |
| Onze rubriques rendent « ok » pour un identifiant inconnu                                            | L'outil vérifie que la fiche existe                                            |
| `createDraftItem` redirige au lieu de rendre l'identifiant                                           | La partie utile est sortie de l'action, les deux l'appellent                   |
| Ouvrir `/utilisateurs`, `/reports` ou `/commentaires` purge des données anciennes                    | Les outils de lecture n'écrivent rien                                          |

### Relecture de sécurité

Faite à part, en lecture seule, puis chaque défaut rejoué sur la base locale après correction :

- l'adresse de la page d'accord pouvait répondre à la place de la personne (`&answer=allow`) ;
- `/login?next=/.//ailleurs` sortait du back-office. **Ce défaut-là est déjà en production** ;
- un accès retiré puis rétabli ranimait le Claude d'avant ;
- un redémarrage du serveur de comptes coupait les Claude branchés pour de bon ;
- un envoi groupé comptait pour un seul appel et pouvait priver le journal d'une ligne ;
- un jeton de renouvellement volé servait sans fin ;
- couper une connexion laissait les adresses de ses demandes en base ;
- un geste coupé en route se disait « fait » ;
- n'importe qui pouvait faire travailler la base par `/oauth/token`.

## 8. Les écrans et la base

- **« Autoriser Claude »** : qui demande, quel compte, lire ou modifier, Autoriser ou Refuser.
- **« Accès Claude »**, dans le menu : brancher son Claude (l'adresse à copier et les trois étapes),
  ses connexions avec « Couper », les demandes à valider, l'interrupteur général (admins).
- **La page d'une demande**, pour les gestes au clic : ce qui va se passer, en clair, « Valider » ou
  « Refuser ». Elle marche au téléphone.

Une migration sur la base du **site** (`supabase.bento-pop.com`), cinq tables fermées à tous sauf
au serveur : les connexions, leurs jetons (hachés), les demandes à valider (effacées après 30 jours),
le compte des appels (90 jours), l'interrupteur. Plus les deux fonctions de la boutique. Aucune migration sur la base de
l'app.

## 9. Les choix de Clément, le 17 décembre 2026

1. Gestes graves : au cas par cas (§4).
2. Mise en ligne : **Claude publie quand on le lui demande**, sans validation.
3. Adresses mail, postales et téléphones : **en entier**. La politique de confidentialité le dit,
   dans la même branche (§5 de la page, Anthropic Ireland).
4. Les sept lots d'affilée, en local, montrés à la fin.

## 10. Les lots

| Lot | Contenu                                                                              |
| --- | ------------------------------------------------------------------------------------ |
| 1   | Connexion, « Accès Claude », interrupteur, journal, demandes à valider, migration    |
| 2   | Tout lire, sur les deux bases                                                        |
| 3   | L'app : catalogue, collection, éditions, succès, codes, salons, échanges             |
| 4   | Le site : agenda, épisodes, blog, sondages, équipe, liens, newsletter, boutique      |
| 5   | Membres, modération, réglages, comptes du back-office, images                        |
| 6   | Quiz, avec les étapes du chantier 65                                                 |
| 7   | Recette avec un vrai Claude sur la base locale, puis tentatives de consignes piégées |

## 11. Mise en service, le moment venu

1. Jouer la migration sur la base du **site**.
2. Fusionner : le back-office et la politique de confidentialité se redéploient, l'accès reste éteint.
3. Allumer sur « Accès Claude ».
4. Ajouter le connecteur dans Claude, autoriser, poser une question.
5. Brancher le reste de l'équipe.

## 12. Trouvé en chemin

Corrigé dans la branche :

- l'accueil comptait les « événements à venir » parmi les cinq plus anciens seulement ;
- supprimer une édition qui a donné des vignettes échouait à moitié, sans le dire ;
- chaque enregistrement d'un sondage à l'écran avançait sa clôture d'une ou deux heures ;
- un lien de connexion fabriqué pouvait renvoyer vers un autre site (§7) ;
- si les photos ou les variantes d'un article de la boutique étaient illisibles, l'éditeur s'ouvrait
  quand même, vide : l'enregistrer les aurait effacées.

Laissé de côté, sans danger immédiat :

- changer l'adresse d'une émission ou d'un podcast ne rafraîchit pas l'ancienne page du site ;
- un sondage fermé avant sa date s'affiche « Brouillon » ;
- un envoi de newsletter refusé ne laisse pas de ligne au journal ;
- l'écran des rétractations s'arrête aux 200 dernières ;
- une photo partagée entre deux articles de la boutique disparaît avec le premier.
