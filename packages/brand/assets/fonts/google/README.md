# Polices Google, servies en local

Fichiers copiés le 01/12/2026 depuis Google Fonts, pour que les builds (CI
GitHub, Coolify) ne téléchargent plus de police : `next/font/google` faisait
tomber le build quand `fonts.gstatic.com` ne répondait pas.

Ce sont exactement les fichiers que `next/font/google` embarquait, même
empreinte : le sous-ensemble **latin** de chaque police (le français y est
entier : accents, « », ’, €, espaces insécables). Fredoka et JetBrains Mono
sont des polices variables, un seul fichier couvre toutes les graisses.

| Fichier | Police | Graisses utilisées | Apps |
| --- | --- | --- | --- |
| `gasoek-one-latin.woff2` | Gasoek One, la police d'affiche | 400, déclarée de 100 à 900 | landing, admin, quiz-wheel |
| `gasoek-one.ttf` | Gasoek One, fichier complet (coréen compris) | 400 | app mobile, aperçus de lien de la landing |
| `fredoka-latin.woff2` | Fredoka | 400 à 700 | landing, admin, quiz-wheel |
| `bungee-latin.woff2` | Bungee | 400 | landing, quiz-wheel |
| `yuji-syuku-latin.woff2` | Yuji Syuku | 400 | landing (`font-nick`) |
| `jetbrains-mono-latin.woff2` | JetBrains Mono | 400 à 600 | admin |
| `fredoka-semicondensed-bold.ttf` | Fredoka SemiCondensed, la police des noms de vignettes | 700 | admin |

Licence : SIL Open Font License 1.1, texte de chaque police dans le fichier
`*-OFL.txt` voisin.

**Gasoek One**, ajoutée le 01/12/2026 à la place d'Extenda 100 Yotta (tâche 12
ter) : le woff2 latin pris à Google Fonts comme les autres, le TTF complet pris
au paquet `@expo-google-fonts/gasoek-one` 0.4.1, mêmes glyphes. Les tables de
largeurs de `packages/supabase-mobile/src/gasoek.ts` sont tirées du TTF, et
`gasoek-metrics.test.ts` les relit.

**Fredoka SemiCondensed Bold**, ajoutée le 08/12/2026 (chantier 43) : la
copie exacte de `apps/mobile/assets/fonts/FredokaSemiCondensed-Bold.ttf`, que
l'app charge pour les titres de cases et les noms de vignettes. Le back-office
dessine l'aperçu d'une vignette avec elle, pour mesurer comme l'app si un nom
tient en deux lignes (D9 du 43). Licence : celle de Fredoka, `fredoka-OFL.txt`.

Pour les mettre à jour : demander la CSS de Google Fonts avec l'agent de
`next/font` (`Chrome/104.0.0.0`), prendre l'adresse du bloc `/* latin */` et
remplacer le fichier. Un caractère hors du sous-ensemble latin (alphabet
hébreu, cyrillique, japonais…) s'affiche dans la police de repli.
