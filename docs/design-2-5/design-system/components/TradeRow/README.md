# TradeRow

Une ligne de « Mes échanges » (x04) : les deux vignettes en petit, avec qui, ce qui s'échange, et l'état. Toute la ligne est un bouton qui ouvre l'échange.

**Le consommateur fournit** : `give` et `get`, `title` (le pseudo de l'autre), `detail` (« Popy diable contre Popy intello · envoyée hier »), `state` (`a-repondre`, `en-attente`, `accepte`, `refuse`, `expire`, `annule`), `time`.

- La pastille nomme l'état en un mot (« À toi », « En attente », « Échangé », « Refusé », « Expiré », « Annulé ») ; la liste est rangée par sections qui le disent en entier.
- Le lecteur d'écran lit la ligne d'un trait : « @sam.joue, La nuit des nanars contre Yanis Okafor, expire dans 2 jours, à toi de répondre ».
- À 200 % de texte, le détail passe sur plusieurs lignes ; la pastille reste à droite, centrée.
