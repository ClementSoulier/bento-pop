# Chantier 62 · Répondre à un commentaire

> Spécification écrite le 16 décembre 2026, à partir du code de `main`
> (`9b19920`) et de lectures de la production en lecture seule, projet « My
> Bento Pop ». Aucune écriture en production.
>
> **La demande**, reçue sur le Discord de l'équipe puis reprise par Clément :
> « à ajouter pour la 2.5 ». On ne peut pas répondre à un commentaire.
>
> **Arbitré par Clément le 16 décembre 2026**, sur planches : les réponses se
> rangent sous leur commentaire, en retrait (R1) ; on prévient la personne à
> qui l'on répond **et** le propriétaire du bento (R2) ; le chantier part dans
> les builds de la 2.5 (R3). Les autres décisions du §3 découlent de ces trois.
>
> Cf. [le chantier 22](./UX-22-LIKES-COMMENTAIRES.md) pour les commentaires,
> [le 24](./UX-24-ZONE-DE-NOTIFICATIONS.md) pour Notifs, [le 40](./UX-40-PUSH-SOCIAUX.md)
> pour les notifications du téléphone.

---

## 1. Intention

Les commentaires d'un bento sont à plat (D4 du 22). Quand deux personnes se
parlent, rien ne dit à qui s'adresse un commentaire, et celle à qui l'on répond
n'est jamais prévenue : seul le propriétaire du bento l'est (D4 du 40). Le 62
ajoute « Répondre » sous chaque commentaire, range la réponse dessous, et
prévient.

Le 22 avait écarté les réponses faute de zone de notifications. Elle existe
depuis le 24.

## 2. Ce qui est vrai aujourd'hui

| Point                     | Constat                                                                                                                                                                                |
| ------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| La base                   | `bento_comments`, une ligne par commentaire, sans lien entre elles. Aucun client ne la lit : tout passe par `post_comment`, `list_bento_comments`, `delete_comment` et `bento_social`. |
| L'app publiée (2.0.0)     | Appelle `post_comment` avec deux paramètres nommés et affiche ce que rend `list_bento_comments`, à plat.                                                                               |
| Notifs                    | Depuis la 2.5, l'app lit `list_notifications_v2`. Une sorte qu'elle ne connaît pas ne se montre pas (`isKnownNotification`).                                                           |
| Le téléphone              | Un push par commentaire, au propriétaire. Un index unique empêche deux push pour le même commentaire.                                                                                  |
| En production, 16/12/2026 | 7 commentaires, 5 auteurs, 6 bentos, 2 au plus sur le même bento, 1 écrit par le propriétaire lui-même.                                                                                |

## 3. Décisions

En gras, les trois arbitrées par Clément. Les autres sont à relire.

| N°     | Décision                          | Option retenue                                                                                                                                                 | Pourquoi                                                                |
| ------ | --------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------- |
| **R1** | La forme                          | Les réponses se rangent sous leur commentaire, en retrait. Un seul niveau : répondre à une réponse la range au même endroit, précédée du « @pseudo » visé      | Arbitré sur planches, contre la citation                                |
| **R2** | Qui est prévenu                   | La personne à qui l'on répond, et le propriétaire comme aujourd'hui. Si c'est la même personne, une seule fois, « a répondu à ton commentaire »                | Arbitré                                                                 |
| **R3** | La sortie                         | Dans les builds de la 2.5. Si l'essai de jeudi soir n'est pas bon, la 2.5 part sans, et les réponses suivent par mise à jour à distance                        | Arbitré. Rien de natif n'est ajouté : les deux chemins marchent         |
| R4     | L'ordre                           | Les commentaires gardent l'ordre où ils ont été écrits, le plus récent en bas ; les réponses d'un commentaire, de la plus ancienne à la plus récente, sous lui | Une réponse à un vieux commentaire n'arrive donc pas en bas : R9 y mène |
| R5     | Les droits                        | Ceux de commenter : bento publié, compte gardé, filtre, 280 caractères, 5 par minute et 50 par jour. On ne répond qu'à un commentaire que l'on voit            | Une réponse est un commentaire                                          |
| R6     | Un compte bloqué                  | Qui m'a bloqué ne reçoit pas ma réponse : elle est refusée. Celui que j'ai bloqué, je ne le vois pas                                                           | Le blocage du 22 (D9) protège aussi dans les commentaires d'un autre    |
| R7     | Un commentaire supprimé ou masqué | Ses réponses restent. À sa place : « Ce commentaire n'est plus là. »                                                                                           | Supprimer les mots des autres avec les siens serait plus surprenant     |
| R8     | Les nombres                       | Une réponse compte comme un commentaire partout : la bulle, le succès « Commentateur », la capsule de la semaine, le récap du Discord                          | C'est déjà ce que comptent ces requêtes                                 |
| R9     | L'arrivée depuis une notification | La feuille s'ouvre sur le commentaire en question, pas en bas                                                                                                  | Conséquence de R4                                                       |
| R10    | Le réglage                        | « Commentaires » couvre les réponses. Son aide devient « Quand quelqu'un commente ton bento ou te répond. »                                                    | Pas de réglage de plus pour un même sujet                               |
| R11    | Les versions d'avant              | La 2.0.0 voit les réponses à plat, dans l'ordre. Elle reçoit le push d'une réponse, qui ouvre les commentaires, mais pas la ligne de Notifs                    | Sa pastille compterait une ligne qu'elle ne sait pas montrer            |
| R12    | Signaler, bloquer, supprimer      | Le menu d'une réponse est celui d'un commentaire. Au back-office, une réponse dit « en réponse à @pseudo »                                                     | Modérer demande le contexte                                             |
| R13    | Un interrupteur                   | Aucun de plus. `comments_enabled` ferme tout, réponses comprises                                                                                               | Rien à éteindre séparément                                              |

### Ce qui n'est pas fait

- Aimer un commentaire, mentionner quelqu'un qui n'est pas dans la discussion,
  modifier un commentaire.
- Replier les réponses. À deux commentaires par bento, une liste entière se lit
  mieux ; à revoir si un fil dépasse une dizaine de réponses.
- Les commentaires sur le site (D17 du 22).

## 4. Les écrans

### 4.1 La feuille des commentaires

- Sous le texte d'un commentaire, « Répondre », en texte. Pas sous un
  commentaire masqué par l'équipe, ni quand le champ est remplacé par l'étape
  « Publie ton bento » ou « Garde ton compte ».
- Une réponse est en retrait de 48, avatar de 28 au lieu de 36. Si elle vise une
  autre réponse, son texte commence par le « @pseudo » visé, en gras.
- Toucher « Répondre » ouvre le clavier. Au-dessus du champ, un bandeau :
  « Réponse à @pseudo », la première ligne du commentaire, et une croix « Ne plus
  répondre ». Le commentaire visé reste en vue, juste au-dessus. Le bandeau tient
  sur deux lignes à toutes les tailles de texte : sur trois, il poussait le champ
  sous le clavier d'un iPhone SE.
- La réponse envoyée se pose dans son fil et la liste y va.
- Un commentaire parti qui a des réponses laisse « Ce commentaire n'est plus
  là. » en tête de fil.

### 4.2 Notifs et le téléphone

| Qui                             | Notifs                                                                           | Téléphone                                                    |
| ------------------------------- | -------------------------------------------------------------------------------- | ------------------------------------------------------------ |
| La personne à qui l'on répond   | « **@theo.pixel** a répondu à ton commentaire : « … » », groupée par commentaire | « @theo.pixel a répondu à ton commentaire », puis la réponse |
| Le propriétaire du bento, sinon | « **@theo.pixel** a commenté ton bento : « … » », comme aujourd'hui              | « @theo.pixel a commenté ton bento », comme aujourd'hui      |

L'app lit toujours `list_notifications_v2` et `notification_badge_v2`, que la
collection soit ouverte ou non. Elle ne le faisait que collection ouverte :
éteinte, une réponse s'annonçait « a commenté ton bento ».

### 4.3 Le lecteur d'écran

Une réponse se lit « @b, il y a 2 h, en réponse à @a : … ». « Répondre » est un
bouton à part, « Répondre à @b ».

### 4.4 Les phrases

| Cas                                         | Phrase                                        |
| ------------------------------------------- | --------------------------------------------- |
| Le commentaire visé n'est plus là           | « Ce commentaire n'est plus là. »             |
| L'auteur visé m'a bloqué                    | « Tu ne peux pas répondre à ce commentaire. » |
| Supprimer un commentaire qui a des réponses | « Ses réponses restent. », sous la question   |

## 5. La base

Migration `20261216200000_repondre_aux_commentaires.sql`, rejouable, sans
écriture de données : les commentaires existants restent tels quels.

### 5.1 La table

Trois colonnes sur `bento_comments`, vides pour un commentaire :

- `thread_id` : le commentaire en tête du fil. **Sans clé étrangère**, exprès :
  le fil garde son identité quand sa tête est supprimée (R7) ;
- `thread_at` : la date de cette tête, pour ranger et paginer les fils sans
  elle ;
- `reply_to` : le commentaire visé, qui se vide s'il est supprimé. C'est lui
  qui dit le « @pseudo » et qui l'on prévient.

Le pseudo visé n'est jamais copié : supprimer son commentaire retire aussi son
nom des réponses, et sa notification.

### 5.2 Les fonctions

| Fonction                                                 | Ce qui change                                                                                                                                                                                       |
| -------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `post_comment(p_bento, p_body, p_reply_to default null)` | Supprimée puis recréée : deux versions à la fois rendraient l'appel de la 2.0.0 ambigu. Deux refus de plus : `comment_reply_gone`, `comment_reply_not_allowed`. Rend aussi le fil et le pseudo visé |
| `list_bento_threads(p_bento, p_before, p_limit)`         | Neuve, lue par l'app. 50 fils, les plus récents, et toutes leurs réponses, dans l'ordre d'affichage. `p_before` : la date du plus ancien fil reçu                                                   |
| `list_bento_comments`                                    | Inchangée, pour la 2.0.0                                                                                                                                                                            |
| `notification_events_v2`                                 | Une sorte de plus, `comment_reply`. Le commentaire qui répond au lecteur n'y est plus aussi un `comment`                                                                                            |
| `notification_events`                                    | Inchangée, pour la 2.0.0                                                                                                                                                                            |
| `push_social_on_comment`, `push_social_verdict`          | La sorte `comment_reply` au journal ; relue avant l'envoi (encore visible, commentaires toujours ouverts, commentaire visé encore là)                                                               |

L'index « un push par commentaire » devient « un push par commentaire et par
personne ».

### 5.3 Une limite connue

L'API rend 1 000 lignes au plus. Cinquante fils de vingt réponses chacun
l'atteindraient. Le bento le plus commenté en a deux.

### 5.4 Le chantier 57

La série par jour (57) écrit aussi des migrations. Si elle recrée les
contraintes de `push_social_events` ou `notification_events_v2`, elle doit
partir de celles-ci.

## 6. Contrôles

- `apps/mobile/scripts/check-replies.mjs`, sur une base locale : ranger,
  paginer, refuser, bloquer, supprimer, prévenir, et l'appel de la 2.0.0.
- `apps/mobile/scripts/check-replies.sql`, en lecture seule, à jouer après la
  migration en production.
- Les tests de l'app et du back-office : fils, phrases, push.
- À la main, le 16/12/2026, sur une base locale : iPhone 17 Pro et SE, Android,
  web (Chrome, Safari, Firefox), en clair, en sombre et à la plus grande taille
  de texte ; les intitulés du lecteur d'écran ; la page « Commentaires » du
  back-office ; l'envoi d'une notification de bout en bout, vers un faux Expo.

Ce que la recette a corrigé : la phrase de Notifs collection éteinte (§4.2), le
bandeau sur trois lignes (§4.1), seize points de décalage à « Voir les
précédents », et le clavier d'Android, qui ne revenait pas à « Répondre » une
fois fermé par « retour ».

## 7. Mise en service

Dans cet ordre :

1. la migration en production, **avant** la fusion : `app.bento-pop.com` est
   servi depuis `main` et appelle aussitôt `list_bento_threads` ;
2. `check-replies.sql`, tous les verdicts à `true` ;
3. la fusion : le web et le back-office ;
4. les deux builds de la 2.5.

Revenir en arrière : annuler la fusion suffit. La migration peut rester, l'app
d'avant ne voit pas la différence.

## 8. Suivis

- Une ligne « Réponds à un commentaire » dans les nouveautés des stores.
- La politique de confidentialité ne change pas : une réponse est un
  commentaire, que l'export contient déjà.
