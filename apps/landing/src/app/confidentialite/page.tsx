import type { Metadata } from 'next';
import { LegalPage } from '@/components/LegalPage';

export const metadata: Metadata = {
  title: 'Politique de confidentialité',
  description:
    'Politique de confidentialité de bento-pop.com — données collectées, finalités, droits des utilisateurs.',
  alternates: { canonical: '/confidentialite' },
  robots: { index: true, follow: true },
};

export default function ConfidentialitePage() {
  return (
    <LegalPage
      eyebrow="Données personnelles"
      title="Politique de confidentialité"
      updatedAt="17/12/2026"
    >
      <section>
        <h2>1. Responsable du traitement</h2>
        <p>
          Le responsable du traitement des données personnelles collectées sur{' '}
          <strong>bento-pop.com</strong> est&nbsp;:
        </p>
        <ul>
          <li>Liventure SAS</li>
          <li>9 rue des Chênes, 72 300 Souvigné-sur-Sarthe</li>
          <li>
            Contact :{' '}
            <a href="mailto:contact@bento-pop.com">contact@bento-pop.com</a>
          </li>
        </ul>
      </section>

      <section>
        <h2>2. Données collectées</h2>

        <h3>2.1 Site web bento-pop.com</h3>
        <ul>
          <li>
            <strong>Vote hebdomadaire</strong> : un identifiant anonyme aléatoire
            (UUID) stocké dans un cookie technique <code>bp_anon_id</code>{' '}
            (durée 1 an, httpOnly), pour empêcher qu&apos;un même navigateur vote
            plusieurs fois sur la même semaine. Aucune donnée personnelle (nom,
            email, IP) n&apos;est associée à ce vote.
          </li>
          <li>
            <strong>Cookies techniques d&apos;authentification</strong>{' '}
            (uniquement sur le backoffice <code>admin.bento-pop.com</code>) : pour
            maintenir la session des administrateurs connectés.
          </li>
          <li>
            <strong>Logs serveur</strong> : adresse IP, user-agent et URL
            consultée, conservés temporairement par OVH à des fins de sécurité
            et de diagnostic technique.
          </li>
          <li>
            <strong>Compteur de visites des bentos</strong> : quand la page
            d&apos;un bento publié s&apos;affiche dans un navigateur, le
            serveur forme une empreinte à partir de l&apos;adresse IP et du
            user-agent, et la base la hache (SHA-256) avec un sel aléatoire
            tiré chaque jour. Seule l&apos;empreinte hachée est gardée, le jour
            même, pour ne compter qu&apos;une visite par jour et par bento ;
            elle est effacée avec le sel la nuit suivante. Ne reste qu&apos;un
            nombre de visites par bento et par jour, qu&apos;aucune donnée ne
            relie à un visiteur. Le nombre de visites d&apos;un bento est
            affiché publiquement sur sa page. Aucun cookie ni traceur
            n&apos;est déposé dans le navigateur.
          </li>
          <li>
            <strong>Newsletter</strong> : l&apos;adresse email saisie dans le
            formulaire d&apos;inscription (sur l&apos;accueil ou en pied de
            page), avec la date de la demande et le formulaire d&apos;où elle
            vient. Un mail part à cette adresse avec un lien de confirmation :
            l&apos;adresse n&apos;est inscrite qu&apos;une fois ce lien ouvert
            et le bouton de confirmation de sa page utilisé, et la date de la
            confirmation est gardée. Du lien, seule une empreinte est
            conservée, effacée à la confirmation. Sans confirmation,
            l&apos;adresse ne reçoit rien d&apos;autre que ce mail. Depuis
            l&apos;app, un utilisateur qui a gardé son compte peut aussi y
            inscrire l&apos;adresse de son compte, déjà vérifiée par un code :
            après sa confirmation dans l&apos;app, elle est inscrite sans
            mail de confirmation, et la provenance « app » est gardée. Elle sert
            uniquement à envoyer la newsletter de Bento Pop, par Resend
            (§5) : elle n&apos;est jamais affichée publiquement, ni cédée. Une adresse qui n&apos;existe plus (le mail
            revient en erreur) ou qui signale la newsletter comme indésirable
            est retirée de la liste. L&apos;équipe est prévenue de chaque
            inscription, désinscription et retrait par un message qui ne donne
            que le nombre d&apos;inscrits, jamais l&apos;adresse. Nous ne
            mesurons ni les ouvertures ni les clics.
          </li>
          <li>
            <strong>Boutique</strong> : le panier est gardé dans votre
            navigateur (stockage local), sans cookie ni donnée personnelle.
            Après le paiement, Stripe nous transmet pour chaque commande votre
            adresse email, votre nom, votre téléphone si vous le donnez, votre
            adresse de livraison pour un envoi et l&apos;acceptation des
            conditions générales de vente. La commande garde aussi ses
            articles, ses montants, son mode de livraison (ou l&apos;événement
            de retrait), son numéro de suivi et les dates de ses étapes. Vos
            données de carte ne nous parviennent jamais : elles restent chez
            Stripe. Un paiement abandonné ne laisse aucune donnée personnelle.
          </li>
          <li>
            <strong>Rétractations</strong> : une rétractation envoyée par le
            lien <em>«&nbsp;Renoncer au contrat ici&nbsp;»</em> garde le nom, l&apos;adresse
            email, le numéro de commande et les articles indiqués, avec la date
            et l&apos;heure de l&apos;envoi, et l&apos;envoi de son accusé de
            réception. L&apos;équipe est prévenue de chaque commande et de
            chaque rétractation par un message qui ne donne ni nom ni adresse.
          </li>
        </ul>

        <h3>2.2 Application mobile « Mon Bento Pop »</h3>
        <p>
          L&apos;application iOS / Android collecte les données suivantes&nbsp;:
        </p>
        <ul>
          <li>
            <strong>Identifiant anonyme</strong> : un UUID généré automatiquement
            au premier lancement, gardé avec la session dans le stockage de
            l&apos;app, sur l&apos;appareil. Sert de clé pour relier
            l&apos;utilisateur à son bento. Aucune information personnelle (nom réel, téléphone)
            n&apos;y est associée, ni d&apos;adresse email, sauf si
            l&apos;utilisateur choisit de garder son compte (ci-dessous).
          </li>
          <li>
            <strong>Adresse email</strong> (facultative) : si
            l&apos;utilisateur choisit de <em>« garder son compte »</em>,
            l&apos;adresse qu&apos;il saisit, rattachée à son identifiant
            après la saisie d&apos;un code reçu à cette adresse. Elle sert à
            retrouver son compte sur un autre appareil ou après une
            réinstallation, par un nouveau code, et, si l&apos;équipe supprime
            le compte pour non-respect des règles, à lui en donner le motif.
            Elle n&apos;est jamais affichée publiquement, ni utilisée pour lui
            écrire autre chose, sauf s&apos;il l&apos;inscrit lui-même à la
            newsletter depuis l&apos;app (ci-dessous). Resend, qui envoie ces
            mails, la reçoit (§5).
          </li>
          <li>
            <strong>Vote au sondage de la semaine</strong> : quand un compte
            gardé vote au Thermomètre depuis l&apos;app, la réponse choisie,
            l&apos;identifiant de son compte et les dates du premier vote et
            du dernier changement, rangés par le site avec ses propres votes.
            Ils servent à compter un seul vote par compte et à le laisser
            modifier jusqu&apos;à la fin du sondage. Ni adresse ni pseudo
            n&apos;y sont joints, et les résultats publiés ne montrent que des
            totaux.
          </li>
          <li>
            <strong>Vérification anti-robot</strong> : à la création du
            compte anonyme et à chaque envoi d&apos;un code de connexion,
            l&apos;app ouvre une page de vérification de Cloudflare Turnstile,
            le plus souvent invisible ; une case à toucher ne s&apos;affiche
            que si Cloudflare a un doute. Cloudflare reçoit l&apos;adresse IP
            de l&apos;appareil et des signaux techniques du navigateur intégré
            à l&apos;app (user-agent, empreinte de la connexion chiffrée,
            résultats de petits tests exécutés dans la page), et peut y garder
            ses propres cookies et un stockage local, uniquement pour
            distinguer une personne d&apos;un robot. La page ne voit ni le
            pseudo, ni l&apos;adresse email, ni rien de ce qui est saisi dans
            l&apos;app. Elle rend un jeton à usage unique, que Supabase fait
            vérifier par Cloudflare avant de créer le compte ou d&apos;envoyer
            le code. Bento Pop ne garde ni ces signaux ni le jeton (§5).
          </li>
          <li>
            <strong>Pseudonyme</strong> : choisi par l&apos;utilisateur à la
            publication de son premier bento (3 à 20 caractères). Visible
            publiquement sur sa page et ses bentos. Il peut en changer une
            fois tous les 30 jours : ses anciens pseudos restent réservés à
            son compte, et leurs liens mènent au nouveau, jusqu&apos;à la
            suppression du compte.
          </li>
          <li>
            <strong>Nom d&apos;affichage</strong> (facultatif) : si renseigné par
            l&apos;utilisateur.
          </li>
          <li>
            <strong>Popy</strong> : l&apos;illustration de son profil, choisie
            parmi six, jamais une photo. Visible publiquement.
          </li>
          <li>
            <strong>Composition du bento</strong> : les films, séries, artistes,
            chansons, créateurs et lieux que l&apos;utilisateur a choisis dans
            son bento, ainsi que la date de publication. Visible publiquement.
          </li>
          <li>
            <strong>Profils d&apos;invités</strong> : pour un créateur passé
            dans l&apos;émission, l&apos;équipe peut composer un profil public
            (pseudo, nom d&apos;affichage, bento), marqué
            <em> «&nbsp;Invité&nbsp;»</em> et d&apos;un tampon d&apos;invité, sans
            compte ni adresse email. L&apos;invité peut le réclamer dans
            l&apos;app avec un code personnel que l&apos;équipe lui transmet :
            Bento Pop n&apos;en garde qu&apos;une empreinte, avec sa date, son
            échéance et l&apos;adresse du membre de l&apos;équipe qui l&apos;a
            créé, et note les essais de code erronés (identifiant du compte et
            date), contre les essais en série.
            Réclamer demande de garder son compte avec une adresse email : le
            profil, son bento et ses abonnés deviennent alors les siens, et la
            date de réclamation est gardée. Le tampon reste affiché à côté du
            pseudo. Un invité peut aussi demander la suppression du profil
            composé pour lui (§6).
          </li>
          <li>
            <strong>Items proposés</strong> : le titre qu&apos;un utilisateur
            propose d&apos;ajouter au catalogue, avec sa date, la décision de
            l&apos;équipe et, en cas de refus, son motif. Visible de lui seul
            jusqu&apos;à sa validation ; validé, l&apos;item entre au catalogue
            de tous.
          </li>
          <li>
            <strong>Compteur de visites</strong> : quand la page du bento
            d&apos;un autre compte s&apos;ouvre dans l&apos;app, l&apos;identifiant
            anonyme est haché (SHA-256) avec le sel du jour, comme sur le site,
            pour ne compter qu&apos;une visite par jour et par bento ; jamais
            pour le propriétaire du bento. Le réglage{' '}
            <em>« Afficher mes visites »</em> du profil masque le compteur aux
            autres, sans arrêter le comptage.
          </li>
          <li>
            <strong>Épisodes et articles dans « La table »</strong> :
            l&apos;app affiche les épisodes de l&apos;émission et du podcast
            Bento Pop et les articles du blog, lus sur bento-pop.com avec leurs
            images. Les vignettes des émissions se chargent depuis les serveurs
            de YouTube (<code>i.ytimg.com</code>), qui voient alors
            l&apos;adresse IP de l&apos;appareil, comme pour les lecteurs du
            site (§7). Un podcast s&apos;écoute dans l&apos;app : son fichier
            se lit depuis les serveurs de Bento Pop, comme sur le site, et le
            système du téléphone affiche son titre et sa pochette sur
            l&apos;écran verrouillé ; la position d&apos;écoute reste sur
            l&apos;appareil. Toucher une émission quitte l&apos;app pour
            YouTube, et les liens « Écouter sur » mènent à Spotify, Deezer ou
            Apple Podcasts, dont les règles s&apos;appliquent alors ; un lien
            d&apos;article s&apos;ouvre dans le navigateur.
          </li>
          <li>
            <strong>Pourquoi</strong> : la phrase facultative qu&apos;un
            utilisateur écrit pour une case de son bento, avec sa date,
            publique sous la boîte, dans l&apos;app et sur bento-pop.com. Elle
            s&apos;efface quand la case change d&apos;item ou se vide.
            L&apos;équipe peut en masquer une, avec un motif que seul son
            auteur voit.
          </li>
          <li>
            <strong>Commentaires</strong> : les commentaires qu&apos;un
            utilisateur écrit sous les bentos, avec leur date et son
            pseudonyme, visibles dans l&apos;app. Il peut supprimer les siens,
            et le propriétaire d&apos;un bento ceux de son bento. L&apos;équipe
            peut en masquer un, avec un motif que seul son auteur voit.
          </li>
          <li>
            <strong>J&apos;aime</strong> : les bentos qu&apos;un utilisateur
            aime, avec leur date. Le nombre est visible des autres. À partir de
            la version 2.5, le propriétaire d&apos;un bento, et lui seul, voit
            aussi dans l&apos;app qui a aimé ce bento (pseudonyme, nom
            d&apos;affichage et Popy) et quand, y compris pour les j&apos;aime
            donnés avant cette version. Retirer un j&apos;aime l&apos;efface de
            cette liste.
          </li>
          <li>
            <strong>Abonnements</strong> : les comptes qu&apos;un utilisateur
            suit et ceux qui le suivent, avec leur date, et les demandes en
            attente quand il valide ses abonnés. Les listes et leurs nombres
            sont publics dans l&apos;app, et le nombre d&apos;abonnés se lit
            aussi sur bento-pop.com. Seul le compte qui reçoit une demande la
            voit.
          </li>
          <li>
            <strong>Réseaux sociaux</strong> : le pseudo Instagram et le
            pseudo TikTok qu&apos;un utilisateur choisit d&apos;indiquer, tapés
            par lui et jamais vérifiés. Aucune connexion à ces réseaux, aucune
            photo ni aucun jeton n&apos;en est importé. Ils s&apos;affichent sur
            sa page, dans l&apos;app et sur bento-pop.com, tant qu&apos;il ne
            les masque pas.
          </li>
          <li>
            <strong>Succès</strong> : les médailles qu&apos;un compte gagne
            par ce qu&apos;il fait dans l&apos;app (publier ses bentos, voir
            ses propositions d&apos;items validées par l&apos;équipe, avoir des
            abonnés), avec leur date, déduites par la base de ces données. Elles
            s&apos;affichent sur sa page, dans l&apos;app et sur bento-pop.com.
          </li>
          <li>
            <strong>Collection de vignettes</strong> (à partir de la version
            2.5) : les vignettes qu&apos;un compte possède, d&apos;où elles
            viennent (capsule, code, échange, cadeau de l&apos;équipe), leur date, et
            si elles ont été vues ; les capsules reçues, ce qui les a données
            (une semaine où il a publié, retouché un bento, commenté ou
            proposé un item, sa série de jours, un succès, une édition, un
            cadeau de l&apos;équipe et son motif) et leur date d&apos;ouverture ; les codes de vignette utilisés et leur date.
            Un code saisi sans avoir gardé son compte est mis de côté pour
            lui jusqu&apos;à ce qu&apos;il le garde. Les essais de code
            erronés sont notés (identifiant du compte et date), contre les
            essais en série. Les vignettes d&apos;un compte gardé, leur nombre
            et leur date se voient sur sa page, dans l&apos;app et sur
            bento-pop.com, où une boîte complète a aussi sa propre page ; les
            capsules et les codes, jamais. L&apos;équipe peut donner une
            vignette ou en retirer une.
          </li>
          <li>
            <strong>Échanges de vignettes</strong> (à partir de la version
            2.5) : pour chaque échange proposé ou fait, les deux comptes, les
            deux vignettes, la date, son issue, et s&apos;il s&apos;est fait à
            distance ou face à face. L&apos;autre compte voit le pseudo et les
            vignettes en double de celui avec qui il échange. Une vignette
            garde son histoire : qui l&apos;a ensuite y lit le pseudo des
            comptes par lesquels elle est passée, sauf de ceux qui ont choisi
            de ne pas apparaître dans la recherche. L&apos;équipe peut annuler
            un échange ou suspendre ceux d&apos;un compte ; elle note alors
            son motif.
          </li>
          <li>
            <strong>Quiz</strong> (à partir de la version 2.5) : les
            quiz qu&apos;un compte joue, avec ou sans pseudo : lesquels, quand,
            sa première réponse à chaque question et son score, pour reprendre
            une partie, revoir ses réponses et ne pas reposer aussitôt les
            mêmes questions. Personne d&apos;autre ne les voit. Une question
            signalée garde le compte, le motif et le détail éventuel ;
            l&apos;équipe lit le motif et le détail, jamais le compte. Elle
            voit aussi, pour chaque question, combien de comptes l&apos;ont vue
            et combien ont eu juste, sans savoir qui. « Partager mon
            score » prépare un message sur l&apos;appareil : rien n&apos;est
            publié sans l&apos;utilisateur.
          </li>
          <li>
            <strong>Série de jours</strong> (à partir de la version 2.5) : les
            jours où un compte qui a un pseudo a fini un quiz ou publié
            l&apos;édition de la semaine, et lequel des deux a compté.
            L&apos;app en déduit sa série, son record et ses jokers. Les
            autres voient sur sa page, dans l&apos;app, son nombre de jours et
            son record, jamais les dates ; le réglage « Afficher ma série »
            les masque. L&apos;équipe en lit des totaux et, pour un compte,
            les capsules que sa série lui a données.
          </li>
          <li>
            <strong>Notifications</strong> : l&apos;onglet « Notifs » de
            l&apos;app montre à chacun les j&apos;aime, commentaires et abonnés
            de ses bentos, les bentos des comptes qu&apos;il suit, les
            décisions de l&apos;équipe sur ses contenus, ses succès, ses
            vignettes et ses capsules, des 90 derniers jours.
            Rien n&apos;y est recopié : l&apos;onglet relit ces données à chaque
            ouverture. Seule la date de sa dernière lecture est gardée, pour
            savoir ce qui est nouveau. Un j&apos;aime n&apos;y dit jamais qui
            l&apos;a donné ; à partir de la version 2.5, il ouvre la liste
            décrite plus haut, à « J&apos;aime ».
          </li>
          <li>
            <strong>Comptes bloqués</strong> : les comptes qu&apos;un
            utilisateur bloque, rangés avec son compte pour le suivre
            d&apos;un appareil à l&apos;autre. Ni les autres ni le compte
            bloqué ne le voient.
          </li>
          <li>
            <strong>Notifications push</strong> (facultatives) : si
            l&apos;utilisateur les autorise, le jeton de notification de son
            appareil, sa plateforme, ses réglages, un par sorte de
            notification (« Mes items », « Les éditions », « Abonnés »,
            « Ma série »…), et la date de sa dernière ouverture, pour le
            prévenir quand l&apos;équipe décide de ses items, quand son bento
            est publié, s&apos;il l&apos;a accepté, quand une édition sort,
            et, selon ses réglages, quand quelqu&apos;un le suit ou demande à
            le suivre, aime ou commente son bento, ou quand un compte
            qu&apos;il suit publie un bento. Pour ces dernières, un journal
            garde la sorte de notification, son destinataire, l&apos;auteur du
            geste, le bento ou le commentaire concerné et leurs dates, pour ne
            jamais prévenir deux fois du même geste. À partir de la version
            2.5, un rappel du soir, vers 19&nbsp;h, part si
            l&apos;utilisateur l&apos;a accepté et n&apos;a pas encore joué ;
            la date du dernier et le nombre de ceux restés sans suite sont
            gardés, pour s&apos;arrêter après deux. Le jeton passe par Expo,
            puis par Apple ou Google, qui livrent la notification (§5).
          </li>
          <li>
            <strong>Rappel de publication</strong> : si l&apos;utilisateur
            autorise les notifications, une seule pour un bento prêt et pas
            encore publié, programmée sur son appareil, qu&apos;elle ne quitte
            pas.
          </li>
          <li>
            <strong>Données techniques de l&apos;app</strong> : à chaque
            lancement d&apos;un compte qui a un pseudo, la date, la plateforme
            (iOS ou Android) et la version de l&apos;app, que seule
            l&apos;équipe lit, au back-office. Pour ses mises à jour,
            l&apos;app transmet aussi à Expo un identifiant d&apos;installation
            aléatoire, sa plateforme et sa version, sans lien avec le compte.
          </li>
          <li>
            <strong>Jours de visite de l&apos;app</strong> : pour chaque compte
            qui a un pseudo, les jours où l&apos;app a été ouverte, sur
            téléphone ou dans un navigateur, sans l&apos;heure ni la durée, et
            si quelque chose y a été fait ce jour-là (choisir un titre,
            commenter, aimer…), sans dire quoi. Ces jours sont déduits des
            connexions et de l&apos;activité du compte, y compris pour le
            passé, depuis le 11 mai 2026. Seule l&apos;équipe les lit, au
            back-office, sous forme de totaux et, pour un compte, du nombre de
            jours d&apos;affilée.
          </li>
          <li>
            <strong>Sur l&apos;appareil</strong> : la session, le brouillon
            d&apos;un bento avant sa publication, la liste des comptes bloqués,
            les réponses aux questions de l&apos;app, la position d&apos;écoute
            des podcasts, les sondages masqués, les réglages des quiz et une
            réponse de quiz que le réseau n&apos;a pas encore laissé partir,
            et une copie de sa collection, pour la montrer hors connexion,
            restent dans le stockage de
            l&apos;app, jusqu&apos;à la déconnexion, la suppression
            du compte ou la désinstallation.
          </li>
          <li>
            <strong>Signalements</strong> (table <code>reports</code>) : si
            l&apos;utilisateur signale un bento, un pourquoi, un commentaire ou
            un compte, le motif choisi, le détail éventuel et, pour un pourquoi
            ou un commentaire, une copie de son texte, conservés pour la
            modération. Le signalement
            est lié à l&apos;identifiant du signaleur (jamais visible
            publiquement).
          </li>
          <li>
            <strong>Logs Supabase</strong> : adresses IP et user-agent des
            requêtes API, conservés 1 jour par Supabase à des fins de sécurité
            et diagnostic.
          </li>
        </ul>
        <p>
          L&apos;application <strong>ne collecte ni téléphone, ni adresse
          réelle, ni identifiant publicitaire (IDFA / GAID)</strong>, et ne
          collecte une adresse email que si l&apos;utilisateur choisit de
          garder son compte.
          Aucun SDK de tracking tiers (Google Analytics, Meta SDK, Firebase
          Analytics…) n&apos;est intégré. Sur Android, les notifications push
          sont livrées par Firebase Cloud Messaging, de Google, sans aucune
          mesure d&apos;audience.
        </p>

        <h3>2.3 Catalogue et images</h3>
        <p>
          L&apos;app cherche les films, séries, artistes, chansons, créateurs
          et lieux dans le catalogue de Bento Pop, tenu par l&apos;équipe et
          complété par les propositions des utilisateurs : aucune recherche ne
          part vers un service tiers, et les termes recherchés ne sont pas
          conservés. Les images du catalogue se chargent depuis le stockage de
          Bento Pop ou depuis leurs hébergeurs, dont The Movie Database (TMDb)
          pour les affiches, qui voient alors l&apos;adresse IP de
          l&apos;appareil.
        </p>
      </section>

      <section>
        <h2>3. Finalités &amp; bases légales</h2>
        <ul>
          <li>
            <strong>Cookie anonyme de vote</strong> : empêcher la fraude au vote
            (intérêt légitime).
          </li>
          <li>
            <strong>Vote depuis l&apos;app</strong> : compter un seul vote par
            compte et le laisser modifier (intérêt légitime).
          </li>
          <li>
            <strong>Cookies de session admin</strong> : exécution du contrat de
            mise à disposition du backoffice (intérêt légitime).
          </li>
          <li>
            <strong>Identifiant anonyme app</strong> : authentification
            technique permettant la persistance du bento (intérêt légitime).
          </li>
          <li>
            <strong>Adresse email</strong> : retrouver son compte sur un autre
            appareil (consentement, donné en choisissant de garder son compte
            et retiré en supprimant son compte).
          </li>
          <li>
            <strong>Vérification anti-robot</strong> : protéger la création
            des comptes et l&apos;envoi des codes de connexion contre les
            robots (intérêt légitime). Ses cookies, strictement nécessaires à
            la sécurité de la connexion, ne demandent pas de consentement.
          </li>
          <li>
            <strong>Pseudonyme + composition de bento</strong> : exécution du
            service de partage culturel (consentement, recueilli à
            l&apos;acceptation des règles, avant la première publication, et
            révocable à tout moment via la suppression de compte).
          </li>
          <li>
            <strong>Pourquoi, commentaires, j&apos;aime et abonnements</strong> :
            exécution du service de partage culturel (consentement, donné en
            écrivant, en aimant ou en suivant, et retiré en effaçant le
            pourquoi, en supprimant le commentaire, le j&apos;aime ou son
            compte, ou en ne suivant plus).
          </li>
          <li>
            <strong>Comptes bloqués</strong> : protéger l&apos;utilisateur de
            ceux qu&apos;il ne veut plus voir ni lire (intérêt légitime).
          </li>
          <li>
            <strong>Notifications push</strong> : prévenir l&apos;utilisateur
            de ce qui le concerne (consentement, donné en autorisant les
            notifications, et retiré dans les réglages de l&apos;app ou du
            téléphone).
          </li>
          <li>
            <strong>Items proposés</strong> : compléter le catalogue
            (exécution du service).
          </li>
          <li>
            <strong>Anciens pseudos</strong> : garder les liens déjà partagés
            et empêcher un autre compte de prendre un ancien pseudo (intérêt
            légitime).
          </li>
          <li>
            <strong>Données techniques de l&apos;app</strong> : suivre les
            versions en usage et répondre aux demandes d&apos;aide (intérêt
            légitime).
          </li>
          <li>
            <strong>Jours de visite de l&apos;app</strong> : mesurer combien de
            membres reviennent, pour savoir si l&apos;app leur en donne envie
            (intérêt légitime).
          </li>
          <li>
            <strong>Registre des suppressions</strong> : pouvoir prouver
            qu&apos;une suppression a eu lieu (intérêt légitime).
          </li>
          <li>
            <strong>Date de lecture des notifications</strong> : distinguer ce
            qui est nouveau dans l&apos;onglet « Notifs » (exécution du service).
          </li>
          <li>
            <strong>Réseaux sociaux</strong> : les montrer sur sa page
            (consentement, donné en les indiquant, et retiré en les effaçant ou
            en les masquant).
          </li>
          <li>
            <strong>Succès</strong> : saluer sur sa page ce qu&apos;un compte
            fait dans l&apos;app (exécution du service).
          </li>
          <li>
            <strong>Collection de vignettes</strong> : tenir l&apos;album
            d&apos;un compte, lui donner ses capsules et n&apos;accepter chaque
            code qu&apos;une fois, lui laisser échanger ses doubles (exécution
            du service) ; limiter les essais de code erronés et les échanges
            abusifs (intérêt légitime).
          </li>
          <li>
            <strong>Quiz</strong> : jouer, reprendre, revoir ses réponses
            (exécution du service) ; corriger les questions et leur niveau
            (intérêt légitime).
          </li>
          <li>
            <strong>Série de jours</strong> : compter les jours joués, donner
            les jokers et les capsules qui vont avec, montrer la série sur sa
            page (exécution du service) ; rappeler le quiz du soir
            (consentement, donné dans l&apos;app et retiré dans ses réglages).
          </li>
          <li>
            <strong>Signalements et modération</strong> : modération des
            contenus utilisateurs (intérêt légitime, et obligations de la règle
            1.2 de l&apos;App Store et du règlement européen sur les services
            numériques).
          </li>
          <li>
            <strong>Newsletter</strong> : vous envoyer la newsletter
            (consentement, donné en vous inscrivant puis en confirmant
            l&apos;inscription par le lien reçu par mail, ou dans l&apos;app
            pour l&apos;adresse d&apos;un compte gardé, et retiré en vous
            désinscrivant, <a href="#newsletter">ci-dessous</a>).
          </li>
          <li>
            <strong>Commandes de la boutique</strong> : préparer, livrer ou
            remettre la commande, appliquer les garanties et le droit de
            rétractation (exécution du contrat de vente), et tenir la
            comptabilité (obligation légale).
          </li>
          <li>
            <strong>Rétractations</strong> : recevoir la rétractation et en
            accuser réception (obligation légale, articles L221-21 et D221-5
            du code de la consommation).
          </li>
          <li>
            <strong>Logs serveur</strong> : sécurité et diagnostic (intérêt
            légitime).
          </li>
          <li>
            <strong>Compteur de visites</strong> : dire à l&apos;auteur
            d&apos;un bento, et à ses visiteurs, combien de fois il a été
            ouvert (intérêt légitime).
          </li>
        </ul>
      </section>

      <section>
        <h2>4. Durée de conservation</h2>
        <ul>
          <li>Cookie <code>bp_anon_id</code> : 1 an (puis renouvellement).</li>
          <li>Votes anonymes en base : durée de la saison en cours, puis
            anonymisés à la clôture de la semaine concernée.</li>
          <li>Votes depuis l&apos;app : comme les votes du site. À la
            suppression du compte, le vote reste compté dans les résultats,
            rattaché à un identifiant qui ne désigne plus personne.</li>
          <li>
            <strong>Données utilisateur app mobile</strong> (pseudo, bento,
            composition, adresse email d&apos;un compte gardé) : conservées
            tant que l&apos;utilisateur n&apos;a pas supprimé son compte depuis
            l&apos;app. Sur demande par <em>« Supprimer mon compte »</em>, dans
            les réglages de l&apos;onglet Profil, le compte et toutes ses
            données sont supprimés immédiatement, sauf ce que les lignes
            suivantes gardent plus longtemps.
          </li>
          <li>
            <strong>Pourquoi, commentaires, j&apos;aime, abonnements et comptes
            bloqués</strong> : tant que l&apos;utilisateur ne les retire pas ou
            ne supprime pas son compte ; un pourquoi, tant que sa case garde
            son item ; un abonnement, tant que l&apos;un des deux comptes ne
            bloque pas l&apos;autre.
          </li>
          <li>
            <strong>Profils d&apos;invités et codes de récupération</strong> :
            un profil composé par l&apos;équipe, tant qu&apos;elle ne le
            supprime pas ou que l&apos;invité ne le réclame pas, puis comme
            les autres comptes ; l&apos;empreinte d&apos;un code, tant que le
            profil existe ; les essais de code erronés, effacés passé
            24&nbsp;heures, au plus tard au premier essai de code qui suit, et
            avec le compte qui les a faits.
          </li>
          <li>
            <strong>Date de lecture des notifications</strong> : tant que
            l&apos;utilisateur ne supprime pas son compte. L&apos;onglet ne
            remonte pas au-delà de 90 jours.
          </li>
          <li>
            <strong>Réseaux sociaux</strong> : tant que l&apos;utilisateur ne
            les efface pas ou ne supprime pas son compte, ou que l&apos;équipe
            ne les retire pas à la suite d&apos;un signalement.
          </li>
          <li>
            <strong>Succès</strong> : tant que l&apos;utilisateur ne supprime
            pas son compte. Un succès gagné le reste, même quand ce qui l&apos;a
            fait gagner disparaît.
          </li>
          <li>
            <strong>Vignettes, capsules, codes utilisés et échanges</strong> :
            tant que l&apos;utilisateur ne supprime pas son compte. Les
            essais de code erronés s&apos;effacent comme ceux d&apos;un code
            d&apos;invité, ci-dessus. Un compte supprimé disparaît de
            l&apos;histoire des vignettes qu&apos;il a données : elle dit « un
            autre compte ». Un code d&apos;échange montré et jamais lu
            s&apos;efface après un jour.
          </li>
          <li>
            <strong>Quiz joués, réponses et questions signalées</strong> : tant
            que l&apos;utilisateur ne supprime pas son compte. Restent ensuite
            les totaux de chaque question, qui ne désignent personne.
          </li>
          <li>
            <strong>Jours de série</strong> : tant que l&apos;utilisateur ne
            supprime pas son compte. La date du dernier rappel s&apos;efface
            avec eux.
          </li>
          <li>
            <strong>Jeton de notification</strong> : tant que l&apos;appareil
            s&apos;en sert ; muet depuis 60 jours, il ne reçoit plus rien.
            Accusés d&apos;envoi des notifications, et journal des
            notifications d&apos;abonnés, de j&apos;aime, de commentaires et
            de publications : 30 jours.
          </li>
          <li>
            <strong>Vérification anti-robot</strong> : Bento Pop ne garde rien,
            le jeton ne sert qu&apos;une fois. Cloudflare garde les signaux le
            temps nécessaire à la protection et à l&apos;amélioration de sa
            détection des robots, selon ses propres règles, qui ne fixent pas
            de durée ; ses cookies et son stockage local restent dans
            l&apos;app jusqu&apos;à leur expiration ou la désinstallation.
          </li>
          <li>
            <strong>Données techniques de l&apos;app</strong>,{' '}
            <strong>jours de visite</strong> et{' '}
            <strong>anciens pseudos</strong> : tant que le compte existe. Sur
            simple demande, les jours de visite d&apos;un compte sont effacés
            et ne sont plus relevés.
          </li>
          <li>
            <strong>Items proposés</strong> : tant qu&apos;ils sont au
            catalogue. Quand un compte est supprimé, ses propositions y
            restent, sans auteur.
          </li>
          <li>
            <strong>Registre des suppressions</strong> : l&apos;identifiant
            d&apos;un compte supprimé, la date et le motif, sans pseudo ni nom,
            12 mois.
          </li>
          <li>
            <strong>Signalements</strong>, et pourquoi ou commentaires masqués
            par l&apos;équipe : 1 an après leur traitement, puis effacés.
            Ceux qui visent un compte gardent son pseudo et une copie du texte
            signalé jusque-là, même s&apos;il est supprimé entre-temps.
          </li>
          <li>
            <strong>Adresse de la newsletter</strong> : une demande
            d&apos;inscription non confirmée est effacée au bout de 7 jours ;
            une adresse confirmée est gardée jusqu&apos;à la désinscription,
            qui l&apos;efface immédiatement de notre liste et de celle de
            Resend. Après un mail revenu en erreur ou une plainte
            pour courrier indésirable, Resend garde l&apos;adresse dans sa
            liste de blocage, pour ne plus jamais lui écrire.
          </li>
          <li>
            <strong>Commandes et rétractations</strong> : 10 ans après la fin
            de l&apos;exercice comptable de la vente, comme pièces comptables
            (article L123-22 du code de commerce), puis effacées. Elles ne
            servent jamais à de la prospection.
          </li>
          <li>Panier : dans votre navigateur, jusqu&apos;à ce que vous le
            vidiez ou que la commande soit payée.</li>
          <li>Logs serveur : 30 jours.</li>
          <li>
            Journaux d&apos;envoi chez Resend (codes de connexion, mails de
            modération, newsletter et mails de confirmation de
            l&apos;inscription, mails de la boutique) : 30 jours.
          </li>
          <li>
            Logs Supabase de l&apos;app : 1 jour. Sa base n&apos;a pas de
            sauvegarde automatique.
          </li>
          <li>
            Empreintes hachées des visiteurs d&apos;un bento, et leur sel :
            effacés la nuit suivant la visite. Nombres de visites : tant que
            le bento existe.
          </li>
        </ul>
      </section>

      <section>
        <h2>5. Destinataires des données</h2>
        <p>
          Les données techniques sont uniquement traitées par&nbsp;:
        </p>
        <ul>
          <li>
            <strong>OVH SAS</strong> (Roubaix, France) — hébergement front-end,
            traitement intégralement réalisé en Union européenne.
          </li>
          <li>
            <strong>Supabase Inc.</strong> (Singapour, instance UE) — bases de
            données PostgreSQL (deux projets distincts : un pour la landing /
            BO, un dédié à l&apos;app mobile).
          </li>
          <li>
            <strong>Plus Five Five, Inc.</strong> (Resend, San Francisco,
            États-Unis) : envoi des codes de connexion par email, pour les
            utilisateurs qui gardent leur compte, et des mails de modération :
            à l&apos;équipe, et à l&apos;adresse d&apos;un compte gardé que
            l&apos;équipe supprime, pour lui en donner le motif. Resend reçoit
            l&apos;adresse et le message. Resend envoie aussi le mail de
            confirmation de l&apos;inscription à la newsletter, puis la
            newsletter : il garde pour cela la liste des adresses inscrites
            (confirmées), effacées chez lui en même temps que chez nous, et le
            lien de désinscription de chaque newsletter mène à sa page. Il envoie enfin les mails de la
            boutique (commande expédiée ou prête au retrait, accusé de
            rétractation), avec l&apos;adresse et le contenu du mail. Le transfert hors de l&apos;Union européenne est
            encadré par les clauses contractuelles types de la Commission
            européenne, prévues par son accord de traitement des données.
          </li>
          <li>
            <strong>Stripe Payments Europe, Limited</strong> (Dublin, Irlande) :
            paiement des commandes de la boutique, sur sa propre page. Stripe
            reçoit ce que vous y saisissez (adresse email, nom, téléphone,
            adresse de livraison, données de carte) et le contenu de la
            commande. Il traite aussi ces données pour son propre compte,
            pour prévenir la fraude et remplir ses obligations légales, selon
            sa{' '}
            <a href="https://stripe.com/fr/privacy" target="_blank" rel="noopener noreferrer">
              politique de confidentialité
            </a>
            , et dépose ses propres cookies sur sa page de paiement.
          </li>
          <li>
            <strong>La Poste SA</strong> (Paris, France) : acheminement des
            colis de la boutique, avec le nom et l&apos;adresse inscrits sur
            l&apos;étiquette.
          </li>
          <li>
            <strong>650 Industries, Inc.</strong> (Expo, Palo Alto,
            États-Unis) : relais des notifications push, qui reçoit le jeton de
            l&apos;appareil, le titre et le texte de la notification, et
            service des mises à jour de l&apos;app, qui reçoit un identifiant
            d&apos;installation, la plateforme et la version. Le transfert hors
            de l&apos;Union européenne est encadré par les clauses
            contractuelles types de la Commission européenne, reprises dans ses
            conditions d&apos;utilisation.
          </li>
          <li>
            <strong>Cloudflare, Inc.</strong> (San Francisco, États-Unis) :
            vérification anti-robot de l&apos;app (Turnstile), à la création
            du compte anonyme et à l&apos;envoi d&apos;un code de connexion.
            Cloudflare reçoit de l&apos;appareil son adresse IP et les signaux
            techniques de son navigateur intégré (§2.2), puis de Supabase le
            jeton de la vérification et l&apos;adresse IP de la demande ;
            jamais le pseudo, l&apos;adresse email ni l&apos;identifiant du
            compte. Il traite ces données pour notre compte, et aussi pour le
            sien afin d&apos;améliorer sa détection des robots, sans chercher à
            identifier, profiler ni cibler personne, selon son{' '}
            <a
              href="https://www.cloudflare.com/turnstile-privacy-policy/"
              target="_blank"
              rel="noopener noreferrer"
            >
              avenant de confidentialité pour Turnstile
            </a>
            . Le transfert hors de l&apos;Union européenne repose sur la
            certification de Cloudflare au cadre de protection des données
            entre l&apos;Union européenne et les États-Unis (Data Privacy
            Framework) et, à défaut, sur les clauses contractuelles types de la
            Commission européenne, prévues par son accord de traitement des
            données.
          </li>
          <li>
            <strong>Anthropic Ireland, Limited</strong> (Dublin, Irlande) :
            l&apos;assistant Claude, que notre équipe utilise pour administrer
            le site et l&apos;app. Quand un membre de l&apos;équipe lui demande
            de consulter ou de modifier notre outil de gestion, Claude reçoit
            les informations nécessaires à sa réponse. Elles peuvent
            comprendre un pseudo, un bento, un commentaire ou un signalement,
            l&apos;adresse email d&apos;un compte gardé ou d&apos;une
            inscription à la newsletter, et, pour une commande, le nom,
            l&apos;adresse et le téléphone de livraison ; jamais un mot de
            passe ni un moyen de paiement. Claude ne décide de rien à votre
            sujet : un compte ne se supprime qu&apos;après la validation
            d&apos;une personne de l&apos;équipe. Ces données peuvent être
            traitées aux États-Unis ; ce transfert est encadré par les clauses
            contractuelles types de la Commission européenne, selon sa{' '}
            <a
              href="https://www.anthropic.com/legal/privacy"
              target="_blank"
              rel="noopener noreferrer"
            >
              politique de confidentialité
            </a>
            .
          </li>
          <li>
            <strong>Apple Inc.</strong> et <strong>Google LLC</strong> — pour
            les utilisateurs ayant téléchargé l&apos;app via App Store ou
            Play Store, ces plateformes reçoivent les données techniques liées
            à l&apos;installation (identifiants techniques de leurs propres
            services, gérés selon leurs CGU respectives). Pour les
            notifications push, Apple (APNs) et Google (Firebase Cloud
            Messaging) reçoivent le jeton de l&apos;appareil et le contenu de
            la notification, qu&apos;ils livrent.
          </li>
        </ul>
        <p>
          Aucune donnée n&apos;est transmise à des tiers à des fins commerciales
          ou publicitaires. Aucun SDK de tracking ni régie publicitaire
          n&apos;est intégré dans l&apos;app ou le site.
        </p>
      </section>

      <section>
        <h2>6. Vos droits</h2>
        <p>
          Conformément au Règlement Général sur la Protection des Données
          (RGPD) et à la loi Informatique et Libertés, vous disposez des droits
          suivants&nbsp;:
        </p>
        <ul>
          <li>droit d&apos;accès à vos données ;</li>
          <li>droit de rectification ;</li>
          <li>droit à l&apos;effacement (« droit à l&apos;oubli ») ;</li>
          <li>droit à la limitation du traitement ;</li>
          <li>droit d&apos;opposition ;</li>
          <li>droit à la portabilité.</li>
        </ul>
        <p>
          <strong>Pour les utilisateurs de l&apos;app mobile</strong> : le droit
          à l&apos;effacement s&apos;exerce depuis les réglages de l&apos;onglet
          Profil, <em>« Supprimer mon compte »</em>, ou par la page{' '}
          <a href="/suppression-compte">Supprimer mon compte</a> de ce site. La
          suppression est immédiate et définitive, hors ce que garde le §4. Le
          droit à la portabilité aussi : <em>« Exporter mes données »</em>, dans
          les mêmes réglages, remet un fichier de ses données.
        </p>

        <h3 id="newsletter" className="mb-2 mt-7 text-[18px] font-bold text-bento-ink">
          Se désinscrire de la newsletter
        </h3>
        <p>
          Chaque newsletter porte un lien de désinscription personnel : un
          clic suffit, et l&apos;adresse est effacée immédiatement et
          définitivement de notre liste et de celle de Resend. Vous pouvez
          aussi écrire à{' '}
          <a href="mailto:contact@bento-pop.com">contact@bento-pop.com</a> en
          indiquant l&apos;adresse à désinscrire : nous l&apos;effaçons de la
          même façon. Pour vous réinscrire plus tard, il suffira de la saisir à
          nouveau dans le formulaire d&apos;inscription, puis de confirmer
          par le lien reçu par mail.
        </p>
        <p>
          Pour exercer les autres droits, contactez-nous à{' '}
          <a href="mailto:contact@bento-pop.com">contact@bento-pop.com</a>. Une
          réponse vous sera apportée dans un délai maximal d&apos;un mois.
        </p>
        <p>
          Vous pouvez également introduire une réclamation auprès de la CNIL —{' '}
          <a href="https://www.cnil.fr" target="_blank" rel="noopener noreferrer">
            cnil.fr
          </a>
          .
        </p>
      </section>

      <section>
        <h2>7. Cookies tiers (lecteurs YouTube, Spotify, TikTok)</h2>
        <p>
          La page d&apos;accueil intègre des lecteurs YouTube, Spotify et TikTok.
          Ces lecteurs déposent leurs propres cookies (préférences de lecture,
          mesure d&apos;audience YouTube/Spotify/TikTok). Pour le lecteur
          YouTube, nous utilisons le domaine{' '}
          <code>youtube-nocookie.com</code> qui ne dépose pas de cookie tant que
          la vidéo n&apos;est pas lancée. Le lecteur TikTok, lui, n&apos;est
          chargé que lorsque vous cliquez sur la vidéo : rien n&apos;est demandé
          à TikTok avant.
        </p>
        <p>
          Vous pouvez gérer ces cookies tiers via les paramètres de votre
          navigateur, ou refuser le chargement de ces lecteurs en activant un
          bloqueur (par ex. uBlock Origin).
        </p>
      </section>

      <section>
        <h2>8. Âge minimum</h2>
        <p>
          L&apos;application est réservée aux personnes de 15 ans et plus,
          l&apos;âge auquel la loi Informatique et Libertés permet de consentir
          seul au traitement de ses données. Si vous apprenez qu&apos;un compte
          appartient à une personne plus jeune, écrivez à{' '}
          <a href="mailto:contact@bento-pop.com">contact@bento-pop.com</a> : il
          sera supprimé.
        </p>
      </section>
    </LegalPage>
  );
}
