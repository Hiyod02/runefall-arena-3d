# Runefall Arena 3D — v274 (build de test ; version officielle inchangée : v256)

Battle royale magique en 3D (HTML5 / Three.js), jouable sur PC et sur téléphone : 25 héros, 15 niveaux à 3 étages, 5 raretés (Commun, Rare, Épique, Légendaire, Mythique), monnaie unique.

- **Build actuel** : `v274` (`GAME_BUILD = 'v274'`), `OFFICIAL_VERSION = 'v256'`.
- **Déjà publié** : `v274` (itch.io `274-r1`, build `#2933702` ; GitHub https://github.com/Hiyod02/runefall-arena-3d , branche `v274`, commit de code + preuves `2c21593` puis commit de documentation ; vérifié : 376 / 376 fichiers identiques sur itch.io, 479 / 479 blobs sur GitHub au commit de code, 481 / 481 après le commit de documentation). Build précédent : `v273` (itch.io `273-r1`, build `#2926090` ; GitHub https://github.com/Hiyod02/runefall-arena-3d , branche `v273`, commits `c3e20cb` (code), `42721d0` (documentation) et `1a72e56` (vérification des écrans et d'une partie complète) ; vérifié : 356 / 356 fichiers identiques sur itch.io, 420 / 420 sur GitHub à la publication, 432 / 432 après la vérification des écrans et d'une partie complète, itch.io inchangé). Build précédent : `v272` (itch.io `272-r1`, build `#2924508` ; GitHub https://github.com/Hiyod02/runefall-arena-3d , branche `v272`, commit `0094169` ; vérifié à la publication : 356 / 356 fichiers identiques sur itch.io, 407 / 407 sur GitHub ; après la vérification complémentaire : 412 / 412 fichiers identiques sur GitHub, itch.io inchangé). Build précédent : `v271` (itch.io `271-r1`, build `#2922004` ; GitHub https://github.com/Hiyod02/runefall-arena-3d , branche `v271`, commit `eaeb783` ; vérifié à la publication : 358 / 358 fichiers identiques sur itch.io, 401 / 401 sur GitHub). Build précédent : `v270` (itch.io `270-r1`, build `#2921158` ; branche `v270`, commit `f0f5d01`). Build précédent : `v269` (itch.io `269-r2`, build `#2919295` ; branche `v269`, commit `eba7c66`). Build précédent : `v268` (itch.io `268-r1`, build `#2917201` ; branche `v268`, commit `607271b`). Build précédent : `v267` (itch.io `267-r1`, build `#2903010` ; branche `v267`).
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
script.js             tout le code du jeu (Three.js), 12 354 lignes
style.css             feuille de style unique simplifiée (4 100 lignes)
chargement.webp       image de chargement
vendor/               three.module.min.js
assets/               371 images (+ chargement.webp : 372 images, dont 20 textures Nexus dans assets/nexus/)
tests/v274/           captures 844×390 et vérifications (chargement, 25 héros 3D, bots, zombies, fichier manquant, multitouch, non-régression, performances)
tests/v273/           preuves de la session v273 (conservées)
RAPPORT-v274.md       rapport complet de la session v274
RAPPORT-v273.md       rapport complet de la session v273
README.md             ce fichier
```

## v274 — personnages 3D et écran de chargement avant chaque partie

- **Personnages 3D** : les 25 héros (joueur et 19 bots) sont de vrais modèles Three.js en partie (`buildHeroModel`, `MeshLambertMaterial` à plat, arme 3D, coiffe, élément signature en vraie géométrie pour chacun des 25) ; les zombies du Faucheur sont aussi des groupes 3D. Textures Nexus du Drive (`assets/nexus/`, 20 webp) recadrées sur un fond opaque et teintées par héros + rareté. Audit en partie : 20 / 20 combattants en `hero-3d`, **0 sprite, 0 plan**, 47 maillages et 4 625 triangles en moyenne par personnage. Menu, collection et fiches gardent les illustrations.
- **Textures Nexus** : 15 des 20 fichiers utilisés sur les héros (5 skins, 5 armes, 5 décors : rocher-runique chevalier, ruine-arche gladiateur, ruine-colonne roi, arbre-luciole druide, arbre-ancien faucheur) ; 5 décors présents mais non utilisés ; 0 manquant.
- **Écran de chargement** : avant le menu (75 assets), avant chaque niveau et avant le didacticiel — nom du niveau, barre de progression, pourcentage, étape ; la partie ne démarre que quand textures, décors et sons sont prêts. Un fichier manquant affiche « CHARGEMENT IMPOSSIBLE » avec le fichier en cause et « Retour au menu », sans lancer de partie cassée ; le rapport est dans `window.__loadAudit` (`boot`, `match`, `missingEver`, `nexus`).
- **Bots** : répartition variée des skins selon le palier de difficulté (`botSkinKeyFor`), au lieu d'un seul skin pour tous les bots du niveau 1.
- **Vérifié (844×390, tactile simulé ; pas un vrai téléphone)** : chargement du menu (profil vierge), niveau 1, niveau 2 (Désert), didacticiel, fichier manquant simulé (terrain-desert.png) puis nouvel essai réussi ; face / côté / dos en partie pour Faucheur, Roi, Ange, galerie des 25 héros, groupe 3D en partie, zombies 3D ; multi-touch réel (stick + ATTAQUE), pause, quitter, Paramètres « Version officielle v256 · Build v274 » ; 25 héros 7 / 7 / 6 / 4 / 1, 15 niveaux, coffres 120 / 300 / 600 aux probabilités exactes (30 000 tirages chacune), sans doublon, Mythique obtenu seul puis remboursement ; **0 `console.error`, 0 `console.warn`, 0 exception**. Performances cloud sans GPU : 6,9 à 8,5 i/s, JS du jeu ≈ 1,8 ms par image hors préparation de rendu (187 appels de dessin, 39 612 triangles) ; pas de mesure sur vrai téléphone. Preuves : `tests/v274/`, rapport : `RAPPORT-v274.md`.
- **Publication et vérification en ligne** : itch.io `274-r1` (build `#2933702`, 376 fichiers dont les 20 Nexus ; `butler fetch` + SHA-256 : 376 / 376 identiques) et branche GitHub `v274` (commit `2c21593` : 479 / 479 blobs identiques ; après commit de documentation : 481 / 481). Détail : `RAPPORT-v274.md`, section 9.

## v272 — couverts aléatoires dégagés devant le pied des rampes

- **Correction (`mapPointFree`)** : devant le pied (et derrière le haut) de chaque rampe, une zone d'approche de 2,5 m de long est protégée avec un rayon libre de 2,5 m (rayon d'un couvert 1,25 m + rayon du joueur 0,8 m + marge 0,45 m). Les couverts aléatoires ne peuvent plus se placer juste devant l'entrée d'une rampe. Toujours **6 couverts par partie** (4 à l'altitude 0, 2 à l'altitude 1).
- **Placement contrôlé sur 8400 parties** (14 maps × 600 graines) : en v271, 257 graines avaient un couvert dans la zone du pied et 211 près du haut ; en v272, **0 violation** (minimum 2,503 m au pied, 2,506 m au haut).
- **38 rampes avec les couverts conservés** : 428 vérifications (38 rampes × 10 graines + 12 graines de ville déjà problématiques). En v271 : 422 / 428 OK (6 échecs : `glacier-r3` graine 7, `lagon-r0` graine 2, `orage-r1` graine 3, `ville-r2` graine 5, `ville-r3` graines 418 et 510). En v272 : **428 / 428 OK**, 0 contact, 0 rejet, 0 chute.
- **Vérifié (844×390, tactile simulé)** : contrôle en temps réel sur `ville-r3` (graine 510, couverts conservés, sommet altitude 2 atteint, 114 / 114 PV), Paramètres « Version officielle v256 · Build v272 », 0 exception JS (3 messages `console.error` THREE au chargement du menu, préexistants et identiques en v271 : voir `RAPPORT-v272.md`, section 9). Testé en tactile simulé, pas sur un vrai téléphone. Preuves : `tests/v272/`, rapport : `RAPPORT-v272.md`.
- **Nettoyage et simplification (même build v272)** : `style.css` 4 674 → 4 047 lignes (750 règles mortes supprimées, -77,4 Ko ; 441 sélecteurs supprimés contrôlés : 0 correspondance dans le DOM) ; suppression de `window.__rfMusic` ; suppression des images inutilisées `assets/ui/menu-parametres.webp` et `assets/ui/cristal-xp.webp` (353 → 351 images dans `assets/`). Les 352 images du jeu (avec `chargement.webp`) sont toutes référencées, présentes et chargées (352 / 352). Aucun fichier de jeu inutilisé restant ; rapports et preuves des versions publiées conservés.
- **Vérifications après nettoyage** : 428 / 428 vérifications de rampes avec couverts conservés, 8 400 parties sans violation de placement, parcours complet du jeu réel (15 niveaux, boutique, 25 héros, récompenses, missions, grimoire, paramètres, didacticiel, partie, pause, coffre ouvert) — 0 exception JS, 0 requête en erreur (3 messages `console.error` THREE au chargement du menu, préexistants et identiques en v271 : voir `RAPPORT-v272.md`, section 9). Testé en tactile simulé (844×390), pas sur un vrai téléphone. Preuves : `tests/v272/` (captures `04` à `06` et JSON), rapport : `RAPPORT-v272.md` sections 6 et 8.
- **Publication et vérification en ligne** : itch.io `272-r1` (build `#2924508`, 356 fichiers) et branche GitHub `v272` (commit de code et de preuves `cc0b9bf`, puis commit de documentation, 407 fichiers à la publication, 412 après la vérification complémentaire) ; fichiers en ligne téléchargés et comparés aux fichiers locaux par SHA-256 : **356 / 356 identiques sur itch.io, 407 / 407 sur GitHub à la publication puis 412 / 412 après la vérification complémentaire, 0 différence** — détail dans `RAPPORT-v272.md`, section 8.
- **Vérification complémentaire (post-publication)** : 15 / 15 niveaux joués avec 15 héros (11 avec 16 pouvoirs actifs, 4 passifs rares) et Surcharge au niveau 10 (verrouillée avant, débloquée au niveau 10, 3 tirs chargés, puis tir normal sans charge) — 0 exception JS, 0 erreur console et 0 requête en erreur pendant les tests, 0 image cassée, 352 / 352 images chargées. 3 messages `console.error` THREE au chargement du menu, identiques en v271 (préexistants). Preuves : `tests/v272/verifications-niveaux-heros-v272.json`, captures `07` à `10`, rapport section 9 (tactile simulé, pas sur un vrai téléphone).

## v273 — correction des 3 messages `console.error` THREE au chargement du menu

- **Cause** : dans `addGroundPath`, l'appel `addMesh(…, { cast: false })` passait un objet d'options comme facteur d'échelle `sx` ; `scale.x` valait `NaN`, les 15 chemins en pierre (`V251_PATHS`) aussi, et les 3 groupes fusionnés contenant des chemins émettaient 3 `console.error` THREE (`computeBoundingSphere(): Computed radius is NaN`) à chaque chargement du menu (déjà en v271).
- **Correctif** : argument `{ cast: false }` retiré (`addMesh` reprend `sx = 1` ; `castShadow = false` et `receiveShadow` étaient déjà fixés juste après), commentaire ajouté ; build `v273`. `style.css`, `assets/`, `vendor/` et la version officielle `v256` inchangés. Les 15 chemins en pierre, invisibles à cause du NaN, s'affichent de nouveau.
- **Vérifié (844×390, tactile simulé ; démarrage bureau 1024×768)** : **0 `console.error`, 0 `console.warn`, 0 exception JS, 0 requête en erreur** au démarrage (vrai `index.html?touch=1` et `index.html` sans tactile), Paramètres « Version officielle v256 · Build v273 » ; scène : 0 position / sphère / matrice NaN, 3 maillages de chemins (252 + 144 + 144 = 540 sommets = 15 × 36) ; 352 / 352 images chargées, 0 image cassée visible ; 15 / 15 niveaux avec 15 héros (11 avec 16 pouvoirs actifs, 4 passifs rares) et Surcharge au niveau 10 (verrouillée avant, débloquée au niveau 10, 3 tirs chargés puis tir normal sans charge) : 0 erreur console, 0 exception, 0 requête en erreur. Testé en tactile simulé, pas sur un vrai téléphone. Preuves : `tests/v273/`, rapport : `RAPPORT-v273.md`.
- **Publication et vérification en ligne** : itch.io `273-r1` (build `#2926090`, 356 fichiers) et branche GitHub `v273` (commit `c3e20cb`, 420 fichiers) ; fichiers en ligne comparés aux fichiers locaux par SHA-256 : **356 / 356 identiques sur itch.io, 420 / 420 sur GitHub, 0 différence** — détail dans `RAPPORT-v273.md`, section 9.
- **Vérification des autres écrans et d'une partie complète (28 décembre 2026, tactile simulé 844×390)** : boutique (coffre simple ouvert : Marin), récompenses, missions, grimoire (fiche Éclat d'apprenti), paramètres (Muet coché puis remis) et pause (Paramètres depuis la pause, Reprendre, Quitter) : **0 `console.error`, 0 `console.warn`, 0 exception JS, 0 requête en erreur, 0 image cassée visible**. Partie complète niveau 1 (Paysan, Arène des Trois Cimes) jouée au stick et à ATTAQUE jusqu'à l'écran de fin : **Défaite par la brume extérieure à 05:27 de jeu, 8e / 20, +40 pièces**, puis Menu, mission « Premier pas dans l'arène » récupérée (+20 pièces) et coffre simple acheté (Gladiateur, Rare) : **0 message**. Preuves : `tests/v273/verifications-ecrans-partie-v273.json` et captures `07` à `16` ; rapport section 10. Commit `1a72e56` poussé sur GitHub branche `v273` : 432 / 432 fichiers identiques ; itch.io inchangé (build `#2926090`).

## v271 — correction des rampes et des portails vers l'altitude 1

- **Rampes (ligne 9027)** : la garde radiale anti-blocage de l'arène (`CLIFF_RMIN[1] = 26,2 m`) ne s'applique plus sur les 14 maps (`if (p.alt < 2 && !mapActive)`). En v270, 11 rampes sur 38 déportaient le joueur à 26,2 m du centre puis le faisaient tomber à l'altitude 0.
- **Portails vers l'altitude 1** : 35 portails testés (31 sur les 14 maps + 4 dans l'arène). En v270 : 17 / 35 OK (déport radial après l'arrivée ou avant d'atteindre le portail). En plus de la ligne 9027, la destination du portail `foret-p1` (niveau 5, grille 44 ; 60) était pile sur le bord de la terrasse (chute au premier pas) : déplacée à 45,5 ; 60 (1,95 m à l'intérieur). En v271 : **35 / 35 OK**.
- **Rampes après correction** : **38 / 38 OK** (38 montées, 38 descentes) contre 27 / 38 en v270.
- **Vérifié (844×390, tactile simulé)** : tests en jeu des 38 rampes et des 35 portails, contrôles en temps réel (`desert-r0`, `desert-p0`, `foret-p1`), paramètres « Version officielle v256 · Build v271 », 0 erreur console. Testé en tactile simulé, pas sur un vrai téléphone. Preuves : `tests/v271/`, rapport : `RAPPORT-v271.md`.

## v270 — escaliers, zombies, mini-carte, aperçu des niveaux, objectifs journaliers

- **Escaliers des 14 maps refaits** (38 rampes) : le bas est dans l'étage de départ (à au moins 2,6 m du bord de la plateforme et 10,4 m du bord de la carte), le haut arrive sur le côté de l'étage visé (0,65 à 1,04 m à l'intérieur). Aucune partie de rampe ne passe sous un étage supérieur, aucune n'est au bord de la carte ; 38 / 38 valides. L'arène (niveau 1) garde ses rampes d'origine.
- **Faucheur** : le pouvoir de zombies n'est plus lancé automatiquement ; il part seulement avec le bouton (ou T). Vitesse des zombies 16 → **5,2 m/s** (joueur 7,14 m/s, bots 5,8–6,7 m/s).
- **Mini-carte en haut à droite** en partie : les 3 étages, les escaliers, les portails, le coffre et le joueur ; dessinée 15 fois par seconde. En 844×390 : 106×106 px à 6 px du bord droit, sans chevauchement du HUD ni de l'indicateur de coffre.
- **Choix du niveau** : un appui sur une carte la sélectionne et affiche un plan de la map (3 étages, escaliers, portails, coffre, légende) ; le bouton « Jouer ce niveau » lance la partie.
- **Plus de niveau affiché en partie** : retiré du HUD et de la Pause (« COMBAT EN SUSPENS » seulement).
- **Plus de pastille « objets proches signalés »** : `#objective-marker` retirée (calcul, clic et touche C). L'indicateur de coffre et l'indicateur de zone sûre restent.
- **Objectifs journaliers** : remis à zéro automatiquement à chaque changement de date locale (au chargement, à l'ouverture, au menu et toutes les 60 s) ; compteurs du jour dans `profile.daily`, panneau « Objectifs du jour ».
- **Vérifié (844×390, tactile simulé)** : reset d'un profil de la veille, récupération d'un objectif (+20 pièces), aperçu des 15 maps, partie niveaux 3 et 7, pouvoir manuel (3 zombies, recharge 30 s), mini-carte, pause — **0 erreur console, 0 requête en erreur**. Build `v270`, version officielle `v256`. Testé en tactile simulé, pas sur un vrai téléphone. Preuves : `tests/v270/`, rapport : `RAPPORT-v270.md`.
- **Publication et vérification en ligne** : itch.io `270-r1` (build `#2921158`, 358 fichiers) et branche GitHub `v270` (commit `f0f5d01`, 388 fichiers) ; fichiers en ligne téléchargés et comparés aux fichiers locaux par SHA-256 : 358 / 358 identiques sur itch.io, 388 / 388 sur GitHub, 0 différence — détail dans `RAPPORT-v270.md`, sections 11 et 12 et `tests/v270/verifications-v270.json`.
- **Vérification en jeu après publication (rampes et fin de partie)** : objectifs journaliers OK — victoire (niveau 2, 19 éliminations) : `games 1, wins 1, kills 19, bestLevel 12` ; défaite (3 éliminations puis mort) : `games 2, wins 1, kills 22, bestLevel 12` ; « Tout récupérer (4) » : +150 pièces (569 → 719), conservé après rechargement. Rampes : **27 / 38 OK** en v270 publiée ; les **11 rampes cassées** ont une extrémité à l'altitude 1 à moins de 26,2 m du centre, où la garde radiale de l'arène (`script.js` ligne 9027) déporte le joueur hors plateforme (chute). Correction candidate testée dans une copie temporaire (`if (p.alt < 2 && !mapActive)`) : **38 / 38**. Non appliquée : v270 reste figée, itch.io non repoussé. Détail : `RAPPORT-v270.md` section 13, `tests/v270/verifications-rampes-et-objectifs-v270.json`, captures `13` à `17`.

## v267 — nettoyage et simplification

- **Dossier nettoyé** : 2 806 fichiers / 1,9 Go → **359 fichiers / 111 Mo**. Supprimés : anciennes sauvegardes et zips (`sauvegarde-*`, `backups/`, `runefall-arena-3d-v*.zip`), captures et références, tests et rapports, archives, 276 images sources inutilisées (`assets/v258/skins`, `decor`, `maps`, `planches`, `zombies`), 40 images jamais chargées (10 décors Nexus, 18 décors Drive, 7 icônes UI, 5 vues zombies), 13 feuilles CSS.
- **CSS simplifié** : les 14 feuilles (`style.css`, `style-vue.css`, `style-v250.css` … `style-v265.css`) sont fusionnées en **une seule `style.css`** dans l'ordre de cascade d'origine. Vérifié : 0 différence de style calculé sur 7 écrans (menu, paramètres, niveaux, boutique, collection, missions, récompenses).
- **JavaScript simplifié** : `script.js` passe de 12 326 à **11 344 lignes** (-982 lignes, -97 Ko).
  - suppression du crochet de test interne `window.__runefall` (360 lignes, sans effet sur le jeu) ;
  - suppression de 85 déclarations mortes (~620 lignes) : anciens décors Drive/Nexus, mini-carte et boussole inutilisées, sorts et aides jamais appelés, tables de test ;
  - suppression des groupes de décors Drive/Nexus jamais créés.
- **Aucune valeur de jeu modifiée** : raretés, probabilités, 25 héros, 15 niveaux, monnaie unique, personnage d'accueil fixe, masquage des étages du dessus (v266) inchangés pour la v267.
- **Vérifié dans le navigateur (844×390, tactile simulé)** : menu, collection (25 héros), boutique, niveaux, niveau 1 (Arène des Trois Cimes) et niveau 2 (Désert des dunes) — partie lancée, déplacement et tirs : **0 erreur console, 0 ressource manquante**, build `v267` / version officielle `v256` affichés. Testé en tactile simulé, pas sur un vrai téléphone.

## v269 — correctif coffres, indicateur et pause

- **Coffres remis exactement** (boutique, ouverture, tirage) :
  - simple, 120 pièces : Commun 70 %, Rare 25 %, Épique 4 %, Légendaire 0,9 %, Mythique 0,1 % ;
  - royal, 300 pièces : Commun 35 %, Rare 40 %, Épique 20 %, Légendaire 4,5 %, Mythique 0,5 % ;
  - légendaire, 600 pièces : Commun 10 %, Rare 30 %, Épique 40 %, Légendaire 18 %, Mythique 2 %.
  - Mention « Sans doublon » en tête et sur chaque carte ; glissement vers la rareté au-dessus si une rareté est complète ; tout possédé = remboursement en pièces ; aucun achat direct de skin ; Faucheur mythique présent dans les 3 coffres (seul héros Mythique) ; `rollChestReward` normalise sur la somme réelle des taux.
- **Indicateur « Coffre · distance »** : placé dans une zone dégagée calculée depuis les rectangles réels du HUD et des commandes tactiles visibles (DASH, ATTAQUE, pouvoirs, Surcharge, joystick), puis borné dans l'écran. Balayage 72 directions : 0 chevauchement, 0 hors écran en 844×390 (écart minimal 17 px), 667×375 et 568×320 (10 px).
- **Pause** : affiche le niveau de la map comme le HUD (plus « Niveau 0 » au niveau 1) ; vérifié aussi au niveau 5.
- **Simulation** (`tests/v269/simulation-coffres.json`, graine 2703) : 10 000 ouvertures indépendantes par coffre avec la vraie fonction de tirage — écarts maximaux 0,13 / 0,26 / 0,34 point ; Faucheur tiré 13 / 49 / 202 fois (0,1 / 0,5 / 2 %) ; 0 doublon sur 30 000 tirages et sur les séries jusqu'à 25/25 (simple 24, royal 24, légendaire 49 ouvertures avec remboursements puis remboursement final).
- **Preuves** : `tests/v269/` — captures 844×390 (boutique, partie avec indicateur, pause, ouverture, paramètres, multi-touch, victoire, didacticiel), `simulation-coffres.json`, `verifications-v269.json` ; rapport détaillé `RAPPORT-v269.md`.
- **Vérification complémentaire (post-publication)** : 15/15 niveaux joués avec 15 héros (11 avec 16 pouvoirs actifs, 4 passifs rares) et Surcharge au niveau 10 (verrouillée avant, débloquée au niveau 10, 3 tirs chargés) — 0 erreur console/JS, 0 requête en erreur, 0 image cassée, 136/136 assets. Preuves : `tests/v269/verifications-niveaux-heros-v269.json`, captures `09` à `12`, rapport section 12 (tactile simulé, pas un vrai téléphone).
- **Non-régression vérifiée** : 15 niveaux, didacticiel sur sa map, missions « Tout récupérer », étages cachés seulement si dessous, victoire après 3 s, multi-touch joystick + ATTAQUE (CDP), 25 héros 7/7/6/4/1, 5 raretés exactes, monnaie unique, version officielle `v256` + build `v269` — **0 erreur console, 0 requête en erreur, 0 image cassée** (tactile simulé, pas un vrai téléphone).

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
