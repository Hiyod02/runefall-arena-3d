# Runefall Arena 3D — v268 (build de test ; version officielle inchangée : v256)

Battle royale magique en 3D (HTML5 / Three.js), jouable sur PC et sur téléphone : 25 héros, 15 niveaux à 3 étages, 5 raretés (Commun, Rare, Épique, Légendaire, Mythique), monnaie unique.

- **Build actuel** : `v268` (`GAME_BUILD = 'v268'`), `OFFICIAL_VERSION = 'v256'`.
- **Déjà publié** : `v268` (itch.io `268-r1`, build `#2917201` ; GitHub https://github.com/Hiyod02/runefall-arena-3d , branche `v268`, commit `607271b`). Build précédent : `v267` (itch.io `267-r1`, build `#2903010` ; branche `v267`).
- **Code du mode développeur** : `12345` (inchangé).

## Lancer le jeu

Le jeu est en modules ES et charge des images locales : il faut un serveur HTTP.

```
python3 -m http.server 3000
```

Puis ouvrir http://localhost:3000/ . Sur téléphone, le mode tactile s'active tout seul.

## Contenu du dossier

```
index.html            page unique du jeu (HUD, menus, overlays)
script.js             tout le code du jeu (Three.js), 11 383 lignes
style.css             feuille de style unique (toutes les surcharges réunies)
chargement.webp       image de chargement
vendor/               three.module.min.js
assets/               353 images utilisées par le jeu
README.md             ce fichier
```

## v267 — nettoyage et simplification

- **Dossier nettoyé** : 2 806 fichiers / 1,9 Go → **359 fichiers / 111 Mo**. Supprimés : anciennes sauvegardes et zips (`sauvegarde-*`, `backups/`, `runefall-arena-3d-v*.zip`), captures et références, tests et rapports, archives, 276 images sources inutilisées (`assets/v258/skins`, `decor`, `maps`, `planches`, `zombies`), 40 images jamais chargées (10 décors Nexus, 18 décors Drive, 7 icônes UI, 5 vues zombies), 13 feuilles CSS.
- **CSS simplifié** : les 14 feuilles (`style.css`, `style-vue.css`, `style-v250.css` … `style-v265.css`) sont fusionnées en **une seule `style.css`** dans l'ordre de cascade d'origine. Vérifié : 0 différence de style calculé sur 7 écrans (menu, paramètres, niveaux, boutique, collection, missions, récompenses).
- **JavaScript simplifié** : `script.js` passe de 12 326 à **11 344 lignes** (-982 lignes, -97 Ko).
  - suppression du crochet de test interne `window.__runefall` (360 lignes, sans effet sur le jeu) ;
  - suppression de 85 déclarations mortes (~620 lignes) : anciens décors Drive/Nexus, mini-carte et boussole inutilisées, sorts et aides jamais appelés, tables de test ;
  - suppression des groupes de décors Drive/Nexus jamais créés.
- **Aucune valeur de jeu modifiée** : raretés, probabilités, 25 héros, 15 niveaux, monnaie unique, personnage d'accueil fixe, masquage des étages du dessus (v266) inchangés pour la v267.
- **Vérifié dans le navigateur (844×390, tactile simulé)** : menu, collection (25 héros), boutique, niveaux, niveau 1 (Arène des Trois Cimes) et niveau 2 (Désert des dunes) — partie lancée, déplacement et tirs : **0 erreur console, 0 ressource manquante**, build `v267` / version officielle `v256` affichés. Testé en tactile simulé, pas sur un vrai téléphone.

## v268 — corrections demandées

- **Menu** : bouton de choix de niveau retiré en haut à gauche (l'icône « Niveaux » du bas et le bouton JOUER ouvrent toujours la liste des 15 niveaux).
- **Niveaux** : plus d'indication de rareté des bots (« Bots : … » et son icône retirés) ; il reste le numéro, les étoiles de difficulté et le nom.
- **Missions** : bouton « Tout récupérer » dans l'en-tête — prend en une fois toutes les récompenses prêtes (le bouton indique leur nombre et se désactive quand tout est pris).
- **Multi-touch en partie** : déplacer, tirer, dasher, utiliser un pouvoir de héros, la Surcharge et choisir une carte de niveau en même temps. Les boutons de pouvoirs, la Surcharge et les cartes réagissent dès l'appui du doigt (pointerdown) au lieu d'attendre le clic ; les commandes bloquent les gestes du navigateur (zoom, sélection).
- **Étages du dessus** : un étage n'est caché que si le joueur est vraiment en dessous (dans son empreinte au sol). S'il est à côté (bord de terrasse, jardin central, extérieur), l'étage reste visible. Même règle sur les 15 maps.
- **Didacticiel** : il se joue toujours sur sa map dédiée (Arène des Trois Cimes, niveau 1), même si un autre niveau est sélectionné. La partie normale reprend ensuite sur le niveau choisi.
- **Victoire** : l'écran de fin s'affiche 3 s après la victoire (la défaite reste immédiate) et il est allégé (classement, pièces, 3 statistiques, Rejouer / Menu ; lignes de détail, butin et étiquettes retirés).
- **Code et styles nettoyés** : restes du bouton de niveau du menu et de la rareté des bots retirés (HTML, CSS, JS), anciennes règles CSS et références de l'écran de fin supprimées, `endStats` / `getBuildTags` devenus inutiles retirés, minuteur de victoire regroupé dans `cancelResultReveal()`, gestion des appuis simplifiée.
- **Aucune valeur de jeu modifiée** : raretés, probabilités, 25 héros, 15 niveaux, monnaie unique, personnage d'accueil fixe. Aucun nouvel asset.
- **Vérifié dans le navigateur (844×390, tactile simulé, multi-touch CDP)** : multi-touch joystick + ATTAQUE / pouvoir de héros / Surcharge / cartes de niveau, bouton de récupération des missions, listes des niveaux, didacticiel, étages (arène et désert), délai de 3 s de la victoire — **0 erreur console, 0 ressource manquante, 0 image cassée**. Testé en tactile simulé, pas sur un vrai téléphone.
