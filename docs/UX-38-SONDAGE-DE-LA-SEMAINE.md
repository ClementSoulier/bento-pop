# Chantier 38 · Le sondage de la semaine dans « La table »

> Spécification écrite le 2 décembre 2026, à partir du code de `main`
> (`03c23d3`, le chantier 35 fusionné) et de lectures publiques de bento-pop.com. Aucune écriture en
> production.
>
> **Demandé par Clément le 2 décembre 2026**, avec quatre autres évolutions
> (chantiers 36 à 40) à intégrer à la 2.0.0 : « Dans la table, ajouter un
> petit bandeau fixe « Le sondage de la semaine » (fermable via une croix).
> Quand on clique dessus ça ouvre le sondage de la semaine et ça permet de
> voter. Le vote reste modifiable. Par contre quand on ferme le bandeau on le
> voit plus jusqu'au prochain sondage. » **Arbitré le même jour en QCM** :
> on vote depuis l'app avec un compte gardé, comme pour commenter (D1, choix
> de Clément, plutôt que tout compte, l'option recommandée) ; les écrans sont
> composés avec le design system v2 et validés sur capture (D2). D3 à D19 sont
> pris par la spécification, D20 à la planification.
>
> **Planifié le 2 décembre 2026** (§12) sur `feat/ux-38-sondage-semaine`,
> depuis `feat/ux-36-articles-la-table` (`ef4fce7`, PR #158, fusionnée
> d'abord) : le chantier reprend du 36 La table, les liens d'un article et le
> calcul des pourcentages. **Arbitré le même jour en QCM**, l'option
> recommandée chaque fois : à la suppression d'un compte, son vote reste
> compté sans personne derrière (D20) ; l'icône du thermomètre téléchargée
> du dépôt officiel de Phosphor (D19).
>
> **Fait et recetté le 2 décembre 2026** (§13), quatre lots enchaînés à la
> demande de Clément, absent (« enchaîne tous les lots restants sans
> interruption. Merge tout. Build les app et envoie-les en tests ») : les
> captures (D2) restent à valider par lui après coup. D21 et D22 prises à la
> recette. PR #159 fusionnée le même soir (`17f8d3d`), la route en
> production (§13.6). La migration du site jouée par Clément le 3 décembre
> dans le Studio de `supabase.bento-pop.com`, vérifiée en lecture (§13.7).
>
> Cf. [la roadmap](./MON-BENTO-POP-UX-ROADMAP.md) chantier 38 ;
> [le blog](./BLOG.md), D15 à D19, pour l'article de résultats publié à la
> clôture ; [le chantier 28](./UX-28-COMPTE-RECUPERABLE.md) pour le compte
> gardé ; [le chantier 36](./UX-36-ARTICLES-LA-TABLE.md) pour les contenus du
> site dans l'app.

---

## 1. Intention

### 1.1 Le besoin

Le sondage de la semaine existe déjà : c'est « Le Thermomètre » de la page
d'accueil de bento-pop.com, une question et de deux à huit réponses, publié
depuis le back-office, dont les résultats deviennent un article du blog à la
clôture. On ne peut y voter que sur le site. L'app le fait remonter en haut
de La table, dans un bandeau qu'on peut fermer, et laisse voter et revoter.

### 1.2 Mesuré le 2 décembre 2026

- Deux sondages clos ont donné leur article de résultats (le dernier le 30
  novembre), lus dans le flux du blog.
- Sur le site, le vote est **anonyme** : un cookie `bp_anon_id` posé sur
  `/`, une ligne par cookie et par sondage (`unique (week_id, anon_id)`),
  **sans retour possible** (insertion seule).

### 1.3 Ce qui rend le chantier simple

- Un seul sondage en cours à la fois, garanti par la base (index unique
  partiel `landing_vote_weeks_one_current`).
- Les résultats sont une vue (`landing_vote_results`) : un vote de l'app y
  compte comme un vote du site, et l'article de résultats le compte aussi.
- La landing sait déjà reconnaître un compte gardé de l'app : la route de la
  newsletter (`apps/landing/src/app/api/newsletter/app/route.ts`) vérifie le
  jeton de session auprès de l'authentification du Supabase mobile et rend
  403 `not_kept` à un compte anonyme.
- L'app sait déjà ranger un bandeau fermé par compte (`newsletter.ts:27-61`).

## 2. Objectif et critères de succès

1. Quand un sondage est en cours et ouvert, un bandeau « Le sondage de la
   semaine » se tient sous les onglets de La table, sur « Tout le monde »
   comme sur « Abonnements », et ne défile pas avec le fil.
2. Le tap ouvre le sondage dans une feuille : la question, les réponses.
3. Un compte gardé vote d'un tap ; il voit aussitôt les résultats, sa réponse
   marquée ; il peut changer de réponse tant que le sondage est ouvert.
4. Un compte qui n'est pas gardé voit la question et les réponses, et
   « Garde ton compte pour voter », qui mène au parcours du 28 puis revient
   au sondage.
5. La croix range le bandeau jusqu'au prochain sondage : un autre sondage
   publié le fait revenir.
6. Le vote compte dans les résultats du site et dans l'article publié à la
   clôture.
7. À la clôture (date de fin passée, ou sondage archivé ou remplacé), le
   bandeau disparaît.

## 3. Périmètre

**Dans le chantier** : la base du site (le votant de l'app), deux routes de
la landing, le bandeau, la feuille du sondage, le passage par « Garde ton
compte », la politique de confidentialité, la recette.

**Hors du chantier** :
- rendre le vote modifiable sur le site (§9, D18) ;
- la clôture automatique à la date de fin et une cadence imposée (le
  back-office reste le seul à publier, archiver ou remplacer) ;
- un push « nouveau sondage » ;
- les sondages passés dans l'app (leurs résultats sont des articles, lus au
  36).

## 4. Ce que disent le code et la base

### 4.1 Les tables du site

- `landing_vote_weeks` (`supabase/migrations/20260509000000_landing_initial.sql:12-21`) :
  `id`, `week_tag`, `question`, `options` (`[{id, label}]`), `starts_at`,
  `ends_at`, `is_current` ; un seul `is_current` à la fois. Lecture anonyme.
- `landing_vote_responses` (`:38-45`) : `id`, `week_id`, `option_id`,
  `anon_id` (uuid, obligatoire), `voted_at`, `unique (week_id, anon_id)` ;
  écriture par la clé de service seulement.
- `landing_vote_results` : `(week_id, option_id, votes)`, lisible par tous.

### 4.2 Voter sur le site

- Une Server Action, `castVote(weekId, optionId)`
  (`apps/landing/src/lib/votes/actions.ts:34-88`) : sondage en cours et non
  fermé, option connue (`voteRefusal`, `guard.ts:32-45`) ; 10 votes par
  adresse et par quart d'heure ; un doublon rend `alreadyVoted`.
- **Une date de fin passée ne clôt rien** : le sondage reste en cours et
  affiché, seuls les votes sont refusés (`guard.ts:42-43`).
- Les résultats : cachés avant de voter (barres à 0 %), montrés après.

### 4.3 Le back-office

`publishPoll` pose `is_current` ; `archivePoll` le retire ; publier un autre
sondage clôt le précédent. Les deux publient l'article de résultats
(`publishPollResults`), sauf sans vote.

### 4.4 L'app

- Rien sur le Thermomètre.
- L'app sait déjà exiger un compte gardé pour commenter (chantier 22) ;
  `app/account/keep.tsx` est le parcours pour le garder.
- `app/(tabs)/table.tsx:163-181` : la barre de marque et les onglets se
  tiennent hors de la liste ; le bandeau prend place juste dessous.
- Le bandeau hors connexion du 33 (`Banner`, que `Screen` réserve) est le
  précédent d'un bandeau qui pousse l'écran.

## 5. Design (D2)

Composé avec le design v2, à valider par Clément sur capture aux lots 2 et 3.

### 5.1 Le bandeau

Sous les onglets de La table, pleine largeur moins les marges du fil, une
rangée en carte `yolk-100`, contour encre, ombre franche courte :

- à gauche, le médaillon du Thermomètre, icône `thermometer-simple` de
  Phosphor, ajoutée au jeu (D19) ;
- au centre, « Le sondage de la semaine » en étiquette, puis la question sur
  une ligne, coupée ;
- si le compte a voté : « Tu as voté · Modifier » à la place de la question ;
- à droite, la croix, cible de 44 points.

Le bandeau est un bouton, lu « Le sondage de la semaine : <question>.
Ouvre le sondage » ; la croix est un second bouton, lu « Masquer le sondage
jusqu'au prochain ». À 200 %, la question passe sur deux lignes au plus.

### 5.2 La feuille du sondage

Une `Sheet` du design dans une route en `transparentModal`
(`app/poll.tsx`), comme le signalement (D12 du 33) :

- l'étiquette de la semaine (`week_tag`) et la date de fin, « jusqu'à jeudi
  18 h » ;
- la question en titre ;
- **avant de voter** : une ligne par réponse, en boutons radio ;
- **après** : une barre par réponse, pourcentage et nombre, sa réponse
  marquée d'une coche, le total « 128 votes » ; « Changer ma réponse »
  repasse aux boutons, l'ancienne réponse cochée ;
- **compte pas gardé** : les réponses sans bouton, le total, et en pied
  « Garde ton compte pour voter », avec une ligne d'aide : « Un vote par
  compte, modifiable jusqu'à la fin du sondage. » ;
- **sondage clos pendant la lecture** : « Ce sondage est terminé », les
  résultats si on a voté.

Voter donne le retour haptique de sélection et le toast « Vote enregistré » ;
le changer, « Vote modifié ». Les pourcentages se calculent au plus fort
reste, pour totaliser 100, comme l'article de résultats.

## 6. Le site

### 6.1 La base (migration de la landing)

- `landing_vote_responses.anon_id` devient facultatif ;
  `app_user_id uuid` s'ajoute, l'identifiant du compte de l'app ; une
  contrainte exige l'un ou l'autre, pas les deux ;
  `unique (week_id, app_user_id)`.
- `updated_at` s'ajoute, posé à chaque changement de réponse.
- La vue des résultats ne change pas : elle compte les lignes, d'où qu'elles
  viennent.

Le site n'écrit que des `anon_id` : il continue de marcher avant, pendant et
après la migration.

### 6.2 Les routes

Sur le modèle de la route de la newsletter : jeton de session de l'app en
`Authorization: Bearer`, vérifié auprès de l'authentification du Supabase
mobile ; réponses `no-store`, `noindex` ; 60 appels par adresse et par quart
d'heure.

**`GET /api/thermometre/app`**, jeton facultatif :

```json
{
  "poll": {
    "id": "…",
    "weekTag": "Vote · Semaine 49",
    "question": "En convention, tu fonces d'abord vers… ?",
    "options": [{ "id": "stands", "label": "Les stands" }],
    "endsAt": "2026-12-03T17:00:00.000Z",
    "open": true,
    "total": 128,
    "myVote": "stands",
    "results": [{ "id": "stands", "votes": 54 }]
  }
}
```

`poll` vaut `null` sans sondage en cours. `myVote` n'est rendu que pour un
compte gardé ; `results` seulement s'il a voté (ou si le sondage est clos et
qu'il avait voté), comme sur le site.

**`POST /api/thermometre/app`**, `{ weekId, optionId }`, compte gardé
exigé (403 `not_kept` sinon) : refusé si le sondage n'est plus en cours ou
fermé (409 `closed`) ou si l'option est inconnue (400) ; sinon la réponse du
compte est créée ou remplacée. Rend le même corps que le `GET`. 10 votes par
compte et par quart d'heure. Le vote revalide la page d'accueil, comme
`castVote`.

## 7. L'app

- `src/lib/poll.ts` : chargement et validation, `pollQueryOptions` (clé
  `['poll', viewerId]`), écriture, règle des pourcentages, tout pur et testé.
- Le bandeau rangé par sondage : `AsyncStorage`, clé
  `poll-dismissed:<compte>:<sondage>` ; il revient pour un autre sondage, ou
  pour un autre compte sur le même téléphone.
- Le sondage se relit à l'ouverture de La table, au retour au premier plan
  et au tirer pour rafraîchir ; le bandeau disparaît quand `open` est faux
  ou `endsAt` passé.
- « Garde ton compte pour voter » ouvre `app/account/keep.tsx` ; au retour,
  compte gardé, la feuille se rouvre sur les boutons.
- Un lien `/#thermometre` dans un article (36) ouvre cette feuille.

## 8. Lots

1. **Le site** : la migration, les deux routes, leurs tests, la recette
   contre la base locale du site avec une vraie session de l'app locale ;
   le site de la page d'accueil inchangé (son e2e).
2. **Le bandeau** : données, bandeau, croix rangée par sondage ; captures
   validées par Clément ; rien d'autre ne bouge dans La table.
3. **La feuille** : voter, voir, changer, compte pas gardé puis gardé, clos
   pendant la lecture ; captures validées par Clément.
4. **La recette d'ensemble et la mise en service** : 17 Pro, SE, Pixel 8,
   130 et 200 %, VoiceOver et TalkBack, hors connexion ; le vote de l'app
   compté dans l'article de résultats à la clôture (pile locale) ; la
   politique de confidentialité ; la migration jouée par Clément dans le
   Studio de `supabase.bento-pop.com`, puis la landing redéployée ; la part
   du 29.

## 9. Ce qui reste au site

Le vote du site reste non modifiable et anonyme (D18). L'aligner sur l'app
tient en peu de chose (le cookie comme clé de remplacement au lieu d'une
insertion seule), mais change le Thermomètre de la page d'accueil, qui n'est
pas demandé. Proposé en suivi.

## 10. Définition de terminé

1. Le bandeau sous les onglets dès qu'un sondage est ouvert, aux deux
   onglets, fixe au défilement.
2. Un compte gardé vote, voit les résultats, change de réponse ; le total ne
   bouge pas à un changement.
3. Un compte anonyme est mené à garder son compte, puis vote.
4. La croix range le bandeau ; un nouveau sondage publié au back-office le
   fait revenir.
5. Clos au back-office, le bandeau disparaît à la relecture suivante ;
   l'article de résultats compte les votes de l'app.
6. 130 et 200 % sans mot coupé, VoiceOver et TalkBack lisent bandeau, croix,
   réponses et résultats.
7. La migration du site en production, la landing redéployée, la route
   vérifiée en lecture.
8. La politique de confidentialité dit qu'un vote depuis l'app est rattaché
   au compte.
9. CI locale verte, e2e de la landing compris ; part du 29 versée.

## 11. Décisions

| # | Décision | Pourquoi |
|---|---|---|
| **D1** | On vote depuis l'app avec un compte gardé ; un compte anonyme est mené à le garder | Rendue par Clément en QCM le 2 décembre 2026, plutôt que tout compte (l'option recommandée) : la même règle que pour commenter (D3 du 22), un vote qu'on ne perd pas |
| **D2** | Les écrans composés avec le design system v2, validés sur capture | Rendue par Clément en QCM le même jour, l'option recommandée, commune aux 36, 37 et 38 |
| **D3** | « Le sondage de la semaine » est le Thermomètre du site, le même sondage | Un seul sondage en cours, une seule question pour le site et l'app, des résultats communs |
| **D4** | Le bandeau se tient sous les onglets, aux deux onglets, hors de la liste | « Bandeau fixe » ; « Abonnements » n'est pas une autre app |
| **D5** | La croix range le bandeau pour ce sondage et ce compte, sur ce téléphone | Demandé par Clément : jusqu'au prochain sondage ; le rangement par téléphone suit le précédent de la newsletter |
| **D6** | Le bandeau reste après le vote, « Tu as voté · Modifier » | Le vote est modifiable ; seule la croix le range |
| **D7** | Les résultats se voient après avoir voté | Comme sur le site : ne pas orienter le vote |
| **D8** | Le vote de l'app vit dans la même table que celui du site, rattaché au compte de l'app | Les résultats, la vue et l'article de clôture le comptent sans rien changer |
| **D9** | Un compte de l'app est une identité à part d'un cookie du site | Un même humain peut voter une fois sur le site et une fois dans l'app ; rien ne relie les deux sans compte sur le site |
| **D10** | La landing vérifie le jeton auprès de l'authentification mobile | Le précédent de la newsletter ; le site ne détient aucun secret du projet mobile |
| **D11** | Changer de réponse remplace la ligne, `voted_at` garde le premier vote, `updated_at` le dernier | Le total ne bouge pas ; la date du premier vote reste celle de la participation |
| **D12** | Le bandeau disparaît à la date de fin, même si le sondage reste « en cours » au back-office | Le site refuse déjà les votes après cette date : un bandeau qui ouvre un vote impossible tromperait |
| **D13** | Une feuille en `transparentModal`, pas un écran poussé | Un geste court, comme le signalement ; La table reste dessous |
| **D14** | Pourcentages au plus fort reste | Totalisent 100, comme l'article de résultats (`buildPollSnapshot`) |
| **D15** | Pas de push « nouveau sondage » | Non demandé ; il demanderait le régime éditorial et son accord (17) |
| **D16** | 10 votes par compte et par quart d'heure | Le changement de réponse est libre, pas le martèlement |
| **D17** | La politique de confidentialité du site est mise à jour | Le vote de l'app est une donnée rattachée au compte, rangée par le site |
| **D18** | Le vote du site reste tel quel | Non demandé ; proposé en suivi (§9) |
| **D19** | L'icône du thermomètre est prise au même jeu, Phosphor, en bold et fill, versée dans `docs/design-v2/design-system/icones/` et générée par `pnpm design:icons` | Les 72 icônes du dossier sont des Phosphor (licence MIT) et aucune ne dit le sondage ; pas de dessin nouveau à commander |
| **D20** | À la suppression d'un compte de l'app, son vote reste compté, sans personne derrière | Rendue par Clément en QCM à la planification, l'option recommandée : la suppression ne touche que la base de l'app ; la base du site ne garde que l'identifiant du compte, qui ne désigne plus personne une fois le compte supprimé ; la politique de confidentialité le dit (D17). Comme la newsletter, le vote n'entre pas dans l'export des données de l'app |
| **D21** | « Garde ton compte pour voter » collé en bas de la feuille ; dès 130 %, dans le contenu qui défile, sous les réponses | Prise à la recette (lot 3) : collée en bas, l'invite prenait toute la feuille au SE à 200 % et cachait la question et les réponses |
| **D22** | Avant la migration du site en production, l'app se tait sans casser : un compte gardé ne voit pas le bandeau, un compte anonyme le voit et est mené à garder son compte | Prise à la recette : la route lit `app_user_id` pour un compte gardé et rend 503 tant que la colonne manque, ce qui tait le bandeau ; le Thermomètre de l'accueil n'en dépend pas |

## 12. Planification

Faite le 2 décembre 2026, sur `feat/ux-38-sondage-semaine`.

**La base de la branche.** Partie de `feat/ux-36-articles-la-table`
(`ef4fce7`), pas de `main` : le bandeau prend place dans
`app/(tabs)/table.tsx` que le 36 a remanié, le lien `/#thermometre` d'un
article passe par `src/lib/article-links.ts` du 36, et la feuille reprend
`pollPercentages`, le plus fort reste de `src/lib/article-doc.ts` (D14). La
PR du 38 attend donc la fusion de la #158.

**Relu à la planification**, sur le code de `main` (`b3a6762`) et de la
branche du 36 :

- Les tables et la vue du §4.1 sont celles de la migration initiale ; seule
  `20261201170000_contenus_et_medias.sql` les a touchées depuis, pour borner
  la longueur de `option_id`. `ends_at` est obligatoire : D12 vaut pour tout
  sondage.
- Tout ce qui compte les votes lit la vue `landing_vote_results` : l'accueil
  du site, `castVote`, le tableau de bord, la page des sondages, l'article de
  résultats (`poll-results.ts`). Un vote de l'app y comptera sans autre
  changement (D8). Les types générés (`packages/supabase/src/database.types.ts`)
  suivront la migration.
- La route de la newsletter de l'app est le modèle annoncé (§6.2) :
  `createMobileAnonClient`, `auth.getUser(jeton)`, `verifiedAppEmail` pour
  le compte gardé, 403 `not_kept`, le limiteur en mémoire de
  `newsletter/rate-limit.ts`, `no-store` et `noindex`.
- `castVote` et `voteRefusal` (`votes/guard.ts`) refusent déjà un sondage qui
  n'est plus en cours ou dont la date de fin est passée ; la route de l'app
  les reprendra telles quelles.
- Dans l'app, la feuille des commentaires (`app/comments/[bentoId].tsx`) est
  le précédent de « Garde ton compte » : `router.push('/account/keep')`
  depuis une feuille, qui se relit au retour ; quatre routes de `app/_layout.tsx`
  sont déjà en `transparentModal`. Le rangement par compte suit
  `newsletterSnoozeKey`. Aucun module natif : rien à recompiler, la build de
  développement du banc suffit.
- La suppression d'un compte (`deleteOwnAccount`, fonction de la base
  mobile) ne touche pas la base du site : D20.
- L'icône `thermometer-simple` existe au dépôt officiel de Phosphor
  (`phosphor-icons/core`), en regular, bold et fill (351, 354 et 211
  octets) ; le générateur ne lit que bold et fill, au format d'un seul tracé
  sur 256 : les fichiers seront ramenés à ce format.

**En production**, lu sur la page publique : un sondage ouvert, « Vote ·
Semaine 49 », « Quel jeu mérite le titre de GOTY 2026 ? », six réponses, un
vote, « clôture jeudi 18h ». La feuille doit tenir six réponses et plus, le
site en permettant huit.

**Le banc**, dans `~/.cache/bento-recette/c38` : la pile locale du site du 36
(`bento-pop-c36`, API 55621), sa migration en plus, des sondages de recette
(ouvert, fermé, date de fin passée, huit réponses) ; la pile mobile du 40
(`bento-pop-c40`, API 54361) pour les sessions de l'app, un compte anonyme
et un compte gardé ; la landing du worktree sur 3236 avec
`NEXT_PUBLIC_MOBILE_SUPABASE_URL` et `MOBILE_SUPABASE_ANON_KEY` pointées sur
cette pile mobile, que la landing du 36 laissait vides ; Metro 8081 et les
builds de développement déjà installées (17 Pro, SE, Pixel 8).

**Les lots**, ceux du §8, chacun validé par Clément avant le suivant :

1. **Le site** : la migration, `/api/thermometre/app` en `GET` et `POST`,
   leurs tests ; recette contre la pile locale avec de vrais jetons de
   l'app, anonyme et gardé, chaque refus du §6.2 provoqué ; l'e2e de la
   landing, l'accueil inchangé.
2. **Le bandeau** : `src/lib/poll.ts`, l'icône, le bandeau aux deux onglets,
   la croix rangée par sondage et par compte ; captures à valider ; rien
   d'autre ne bouge dans La table, mesuré au pixel.
3. **La feuille** : voter, voir, changer, compte anonyme puis gardé, clos
   pendant la lecture, `/#thermometre` depuis un article ; captures à
   valider.
4. **La recette d'ensemble et la mise en service** : comme au §8 ; la
   migration jouée par Clément dans le Studio de `supabase.bento-pop.com`,
   le SQL fourni en bloc et en fichier, puis la landing redéployée et la
   route lue en production.

## 13. Livraison

Faite le 2 décembre 2026 sur `feat/ux-38-sondage-semaine`, en quatre lots
enchaînés sans validation intermédiaire, à la demande de Clément.

### 13.1 Lot 1, le site

- Migration `20261202210000_thermometre_app.sql` : `anon_id` facultatif,
  `app_user_id`, `updated_at`, un votant et un seul par ligne, une ligne par
  compte et par sondage. Rejouée deux fois sur la base locale du site ; une
  batterie SQL annulée : un vote du site et un vote de l'app acceptés, ni
  l'un ni l'autre ou les deux refusés, un doublon de compte refusé, le
  remplacement garde `voted_at`, la vue compte les deux.
- `/api/thermometre/app` (`GET`, `POST`) et `src/lib/votes/app.ts`, 8 tests ;
  3 tests de bout en bout (401 sans jeton ou à jeton illisible, 503 sans clé
  de service, en-têtes `no-store` et `noindex`).
- Recette contre la pile locale du site et le GoTrue de la pile mobile du
  40, avec un vrai jeton anonyme et un vrai jeton gardé : chaque refus du
  §6.2 provoqué (401, 403 `not_kept`, 400, 409 `closed`), le vote, le
  changement de réponse (`voted_at` gardé, total inchangé), les résultats
  rendus seulement après le vote, y compris clos.

### 13.2 Lot 2, le bandeau

- L'icône `thermometer-simple` en regular, bold et fill (351, 354 et 211
  octets, téléchargée de `phosphor-icons/core`, dossier `assets`), versée
  dans `docs/design-v2/design-system/icones/` et générée : 73 icônes.
- `src/lib/poll.ts`, 21 tests : lecture et validation, insécables du 36,
  vote, plus fort reste, date de fin à l'heure du téléphone, libellés lus.
- `PollBanner` sous les onglets de La table, relu au retour sur La table, au
  premier plan et au tirer pour rafraîchir ; parti de lui-même à la date de
  fin.

### 13.3 Lot 3, la feuille

- `app/poll.tsx` en `transparentModal`, toasts dans la feuille (`OWN_HOST`),
  `/#thermometre` d'un article vers la feuille (`article-links.ts`, 2 tests
  de plus).

### 13.4 Lot 4, la recette d'ensemble

À l'iPhone 17 Pro, au SE et au Pixel 8, contre la landing du worktree
branchée sur les deux piles locales :

- compte invité : le bandeau, la feuille en lecture, l'invite à garder son
  compte ; compte gardé (le compte invité du 17 Pro passé gardé dans la
  base locale, sa session rafraîchie) : les boutons, le vote (« Vote
  enregistré », la ligne écrite dans la base du site), les résultats cochés,
  « Changer ma réponse », « Vote modifié », le total inchangé, le bandeau
  « Tu as voté · Modifier » ;
- la croix : le bandeau rangé, toujours rangé après une relance à froid ; un
  nouveau sondage publié (huit réponses) le fait revenir au tirer pour
  rafraîchir ;
- clos pendant la lecture : le vote refusé, « Ce sondage vient de se
  terminer », la feuille en lecture, le bandeau parti derrière (D12) ;
- 100 et 200 % au 17 Pro, au SE et au Pixel : le bandeau sur deux lignes à
  200 %, les huit réponses atteintes au défilement ; **un défaut corrigé**,
  l'invite à garder son compte qui cachait tout au SE à 200 % (D21) ;
- VoiceOver (`idb`) et TalkBack (`uiautomator`) relus à l'arbre : le
  bandeau, un bouton lu « Le sondage de la semaine : <question> », la croix
  « Masquer le sondage jusqu'au prochain », le titre et la question en
  en-têtes, chaque résultat lu « GTA VI : 50 %, 1 vote, ta réponse » ;
- l'article de résultats : tous les lecteurs des votes (accueil, `castVote`,
  tableau de bord, page des sondages, `poll-results.ts`) lisent la vue, qui
  compte les votes de l'app (D8) ;
- la politique de confidentialité (D17, D20), à jour du 2 décembre.
- CI locale sous Node 20, sans cache : 22 tâches vertes (app 1 324 tests,
  back-office 411, landing 372) ; e2e de la landing 93 sur 93.

Non fait sur appareil : le parcours « Garder mon compte » jusqu'au code,
la pile mobile du banc n'ayant pas de Mailpit (le retour à la feuille,
compte gardé, a été vu par la session rafraîchie) ; le hors connexion,
couvert par les tests (`shouldShowPollBanner`). À l'émulateur, le bandeau
derrière une feuille reste dans l'arbre de TalkBack, comme sous toute
feuille en route transparente depuis le 33 : rien de propre au 38.

### 13.5 La migration du site

Dans le Studio de `supabase.bento-pop.com` (la base du **site**, pas celle
de l'app), un onglet SQL vide : le contenu de la migration puis quatre
contrôles, qui doivent rendre `true` (fichier hors dépôt
`.context/sql/38-migration-site.sql`, rejoué sur la base locale du site).
Sans danger : aucune donnée touchée, le site n'écrit que des `anon_id`.
Avant elle, l'app se tait (D22).

### 13.6 Fusion et mise en service

Le 2 décembre 2026 au soir, sur la demande de Clément (« Merge tout ») : la
PR #158 du 36 d'abord, puis la PR #159 (`17f8d3d`), fusionnée pendant que
la vérification de GitHub tournait encore, la CI locale du même arbre étant
verte ; elle a fini verte ensuite, comme la CI de `main` sur la fusion.

**La route en production**, lue sans écriture, trois minutes après le
redéploiement de la landing : `GET /api/thermometre/app` sans jeton rend le
sondage en cours (« Quel jeu mérite le titre de GOTY 2026 ? », six
réponses), `Cache-Control: no-store` et `X-Robots-Tag: noindex` ; un jeton
illisible, 401. La page d'accueil affiche toujours le Thermomètre.

**Avant la migration du site** (§13.5), seule la lecture d'un compte gardé
échoue, en 503 : l'app tait alors le bandeau pour lui (D22). Un compte
anonyme voit le bandeau et la feuille, sans vote, comme prévu (D1).

**Les builds de test** iOS 19 et Android 18, construites depuis `main`
(`17f8d3d`) et envoyées dans la nuit du 2 au 3 décembre (App Store Connect
pour TestFlight, canal interne de Play), portent le 38 avec les 36, 39 et 40.

### 13.7 La migration du site, jouée

Par Clément, le 3 décembre 2026. Vérifiée en lecture par la clé publique de
la base du site, sans lire aucune ligne (`limit=0`) : `app_user_id` et
`updated_at` répondent, une colonne témoin inventée est refusée (42703), et
le schéma servi par PostgREST, relu, ne compte plus `anon_id` parmi les
colonnes obligatoires. Les deux contraintes ne se lisent pas par cette voie :
les contrôles du fichier les donnent dans le Studio. `GET
/api/thermometre/app` sans jeton répond toujours 200, le sondage ouvert.

D22 n'a donc plus lieu. Reste à voir sur les builds de test, avec un compte
gardé : le bandeau, un vote, un changement de réponse (DoD 1 en production).
