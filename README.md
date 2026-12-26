# Runefall Arena 3D — v267 (build de test ; version officielle inchangée : v256)

Battle royale magique en 3D (HTML5 / Three.js), jouable sur PC et sur téléphone : 25 héros, 15 niveaux à 3 étages, 5 raretés (Commun, Rare, Épique, Légendaire, Mythique), monnaie unique.

- **Build actuel** : `v267` (`GAME_BUILD = 'v267'`), `OFFICIAL_VERSION = 'v256'`.
- **itch.io** : version `267-r1`, build `#2903010` — page protégée par mot de passe, rien en public.
- **GitHub** : dépôt public https://github.com/Hiyod02/runefall-arena-3d , branche `v267`.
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
script.js             tout le code du jeu (Three.js), ~11 300 lignes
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
- **Aucune valeur de jeu modifiée** : raretés, probabilités, 25 héros, 15 niveaux, monnaie unique, personnage d'accueil fixe, masquage des étages du dessus (v266) inchangés.
- **Vérifié dans le navigateur (844×390, tactile simulé)** : menu, collection (25 héros), boutique, niveaux, niveau 1 (Arène des Trois Cimes) et niveau 2 (Désert des dunes) — partie lancée, déplacement et tirs : **0 erreur console, 0 ressource manquante**, build `v267` / version officielle `v256` affichés. Testé en tactile simulé, pas sur un vrai téléphone.
