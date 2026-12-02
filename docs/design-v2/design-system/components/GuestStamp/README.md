# GuestStamp

Le tampon d'invité : un petit sceau collé au pseudo d'un compte passé dans l'émission. Chantier 35, cf. `docs/UX-35-RECLAMER-UN-PROFIL-INVITE.md` §5.4 à §5.7.

**Le consommateur fournit** : `variant`, le style du texte qu'il suit (`body-strong` par défaut), ou `size` en points ; `onPress` pour ouvrir sa feuille ; `accessibleButton` dans l'en-tête d'un profil seulement.

- Le sceau dentelé de l'icône `seal-check`, en plein, rouge `ume-500`, contour `nori-900`, coche `rice-0`, penché de −6°. Le même dessin que sur le web.
- À plat, sans ombre : les ombres franches sont réservées au bouton principal, au plateau, aux dialogues et aux médailles.
- Un carré d'un peu plus que la taille du texte qu'il suit, soit deux caractères de large au plus. Il grandit avec la taille du texte, plafonnée à 130 %, comme le `Sticker`.
- Collé au pseudo, 4 points d'écart, centré sur la ligne. Sur une ligne étroite, le pseudo se tronque, le tampon reste entier.
- Partout où le pseudo dit qui est le compte : `PostHeader`, `ProfileHeader`, la barre du haut de la page d'un bento, `AccountRow`, `Comment`, `NotificationRow`, l'image partagée. Jamais dans une phrase.
- Au toucher, la feuille du tampon (`GuestStampSheet`), sur 44 points de zone. Dans une ligne ou une carte, il l'emporte sur le `Pressable` qui l'entoure.
- Lecteur d'écran : un bouton « Invité de Bento Pop » dans l'en-tête d'un profil ; ailleurs, il se tait et la ligne ajoute « invité de Bento Pop » à son libellé.
