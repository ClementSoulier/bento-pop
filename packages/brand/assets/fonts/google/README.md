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
| `fredoka-latin.woff2` | Fredoka | 400 à 700 | landing, admin, quiz-wheel |
| `bungee-latin.woff2` | Bungee | 400 | landing, quiz-wheel |
| `yuji-syuku-latin.woff2` | Yuji Syuku | 400 | landing (`font-nick`) |
| `jetbrains-mono-latin.woff2` | JetBrains Mono | 400 à 600 | admin |

Licence : SIL Open Font License 1.1, texte de chaque police dans le fichier
`*-OFL.txt` voisin.

Pour les mettre à jour : demander la CSS de Google Fonts avec l'agent de
`next/font` (`Chrome/104.0.0.0`), prendre l'adresse du bloc `/* latin */` et
remplacer le fichier. Un caractère hors du sous-ensemble latin (alphabet
hébreu, cyrillique, japonais…) s'affiche dans la police de repli.
