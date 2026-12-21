# Les plats des Fontaines

Petit site de vote pour le concours de cuisine de la semaine.

- Pour entrer, chacun choisit simplement son nom dans la liste.
- On ne peut noter que les autres équipes, et seulement à partir du jour de leur repas.
- Huit critères notés de 1 à 10 : goût, visuel, amabilité des serveurs, écologie, originalité, quantité, effort, local.
- Les notes de Grand Maman comptent double.
- On peut modifier ses notes jusqu'à la fin de la semaine.
- Les résultats (moyennes uniquement, sans les noms) restent cachés jusqu'à ce qu'on clique sur « Révéler les résultats » dans la page `/admin`.

## Les fichiers

| Fichier | Rôle |
| --- | --- |
| `index.html`, `style.css`, `app.js` | le site |
| `config.js` | les équipes, les dates, l'adresse du serveur |
| `apps-script/Code.gs` | le petit serveur qui enregistre les notes dans une feuille Google |

GitHub Pages ne sait afficher que des pages fixes : il faut un endroit pour garder les notes de tout le monde. C'est le rôle de la feuille Google.

## 1. Préparer la feuille Google

1. Créer une nouvelle feuille sur Google Sheets, par exemple « Petits plats ».
2. Menu **Extensions > Apps Script**.
3. Effacer le contenu de `Code.gs` et coller celui de `apps-script/Code.gs`.
4. Enregistrer, puis **Déployer > Nouveau déploiement**.
   - Type : **Application Web**
   - Exécuter en tant que : **Moi**
   - Qui a accès : **Tout le monde**
5. Autoriser l'accès quand Google le demande, puis copier l'**URL de l'application Web** (elle finit par `/exec`).

## 2. Brancher le site

Dans `config.js`, coller l'adresse :

```js
API_URL: "https://script.google.com/macros/s/..../exec",
```

Tant que `API_URL` est vide, le site affiche qu'il n'est pas encore relié à la feuille de notes.

## 3. Mettre en ligne sur GitHub

1. Créer un dépôt sur GitHub et y envoyer `index.html`, `style.css`, `app.js`, `config.js` et le dossier `admin`.
2. Dans le dépôt : **Settings > Pages**, source **Deploy from a branch**, branche `main`, dossier `/ (root)`.
3. Le site sera à l'adresse `https://<votre-pseudo>.github.io/<nom-du-depot>/`.

Il n'y a pas de mot de passe : toute personne qui a le lien peut entrer en choisissant un nom. Ne partagez donc le lien qu'avec la famille.

## Changer les dates ou les équipes

Modifier **à la fois** `config.js` et le haut de `Code.gs`, puis dans Apps Script : **Déployer > Gérer les déploiements > Modifier > Nouvelle version**.

## Petits dépannages

- **Les votes** sont dans l'onglet « Votes ». La propriétaire de la feuille peut donc les voir : pour garder la surprise, mieux vaut ne pas l'ouvrir avant dimanche.

## Page de contrôle

L'adresse `/admin` (par exemple `https://<votre-pseudo>.github.io/<nom-du-depot>/admin/`) affiche les résultats provisoires à tout moment, avec le nombre d'avis reçus par équipe, et le bouton pour révéler (ou cacher à nouveau) les résultats à toute la famille. Une fois révélés, les votes sont clos. Elle n'est pas protégée. Il faut aussi envoyer le dossier `admin` sur GitHub.
