# Rapport v272 — Runefall Arena 3D

- **Date** : 27 décembre 2026
- **Build** : `v272` (`GAME_BUILD = 'v272'`, liens `style.css?v=272&r=1` / `script.js?v=272&r=1`, affichage `Build v272`)
- **Version officielle** : `v256` (inchangée)
- **Base** : v271 (branche `v271`, itch.io `271-r1`, build `#2922004`)
- **État** : correctif et nettoyage terminés, publié (GitHub branche `v272`, itch.io `272-r1`) — voir section 8.

## 1. Correction : couverts dégagés devant le pied des rampes

- `script.js`, fonction `mapPointFree` (lignes 11132 à 11141 après nettoyage) : en plus de la bande de rampe, deux zones d'approche sont protégées autour de chaque rampe :
  - **devant le pied** (`alt = rp.from`) : segment de 2,5 m avant le pied ; un point est refusé si la distance de son centre à ce segment est inférieure à 2,5 m ;
  - **derrière le haut** (`alt = rp.to`) : même protection sur 2,5 m après le haut (sortie de la rampe).
- Constantes (lignes 5567-5568 après nettoyage) : `RAMP_END_CLEAR = 2.5` (longueur protégée) et `RAMP_END_PAD = 2.5` (rayon libre). 2,5 m = rayon d'un couvert (1,25 m) + rayon du joueur (0,8 m) + marge (0,45 m).
- `mapPointFree` sert à placer les 6 couverts aléatoires de chaque map (boucle d'`applyMapDef`) ; les spawns, décors et cristaux évitent aussi ces zones. Le nombre de couverts ne change pas : **6 par partie** (4 à l'altitude 0, 2 à l'altitude 1).
- Cas signalé : un couvert près du pied de `ville-r3` gênait l'approche. Graine 510 en v271 : couvert à (-18,19 ; 6,90) pour un pied de rampe à (-19,5 ; 7,15), soit 0,246 m de la zone d'approche ; le joueur placé à 0,9 m devant le pied était poussé de 1,571 m dès la première image. En v272, ce couvert n'est plus placé là ; les 6 couverts restent présents.

## 2. Placement des couverts : 8400 parties contrôlées

14 maps × 600 graines (graines 1 à 600) sur le code v271 publié puis sur v272 ; contrôle géométrique du centre de chaque couvert contre les zones protégées (pied et haut).

| | Couverts par partie | Graines avec couvert dans la zone du pied | Graines avec couvert près du haut | Distance min au pied | Distance min au haut |
|---|---:|---:|---:|---:|---:|
| v271 publié | 6 | 257 / 8400 (258 couverts) | 211 / 8400 (213 couverts) | 0,075 m | 0,045 m |
| v272 | 6 | **0 / 8400** | **0 / 8400** | 2,503 m | 2,506 m |

- Avant, toutes les maps étaient concernées (ex. : glacier 43 graines avec un couvert dans la zone du pied, îles 39, observatoire 30, volcan 28, automne 21, orage 18, marais 17, lagon 14, cristal 13, ville 12, forêt 10, ruines 8, désert 3, champignons 1).
- Après : 0 violation au pied comme au haut sur les 8400 parties ; le seuil de 2,5 m est respecté au centimètre près (minimum 2,503 m au pied, 2,506 m au haut).

## 3. Les 38 rampes avec les couverts conservés

- **428 vérifications** = 38 rampes × 10 graines (1 à 10) sur les 14 maps + 12 graines de ville déjà problématiques en v271 (135, 162, 212, 386, 412, 418, 420, 510, 537, 560, 577, 588). Chaque vérification = montée + descente.
- **Couverts conservés** : les 6 couverts aléatoires du match restent en place (aucun n'est retiré). Bots neutralisés, horloge de partie remise à 0 avant chaque sens.
- Montée depuis 0,9 m devant le pied, descente depuis 0,55 m après le haut. Le point de départ est vérifié libre (walkable, poussée 0, marge positive). Critères : accroche de la rampe, Y au milieu = 3,75 / 7,5 / 11,5 m (±0,08), sortie à moins de 0,8 m du bout, 10 images d'appui maintenu puis 30 images à l'arrêt, déplacement après sortie entre 0,5 et 2,4 m, aucun contact avec un couvert, aucun saut de position > 0,6 m par image, aucune chute.

| État | Vérifications | OK | Montées OK | Descentes OK | Échecs |
|---|---:|---:|---:|---:|---:|
| v271 publié | 428 | 422 | 423 | 422 | 6 |
| v272 | 428 | **428** | 428 | 428 | 0 |

Les 6 échecs de v271, tous causés par un couvert dans la zone d'approche du pied ou du haut :

| Rampe | Graine | Couvert mesuré | Échec v271 | v272 |
|---|---:|---|---|---|
| `glacier-r3` | 7 | à 0,76 m du pied | poussée au départ | OK |
| `lagon-r0` | 2 | à 0,51 m du haut | poussée au départ (descente) | OK |
| `orage-r1` | 3 | à 0,69 m du pied | poussée au départ | OK |
| `ville-r2` | 5 | à 0,75 m du haut | poussée au départ (descente) + contacts | OK |
| `ville-r3` | 418 | à 1,75 m du pied | poussée au départ | OK |
| `ville-r3` | 510 | à 0,25 m du pied | poussée de 1,571 m à la 1re image | OK |

Détail par map (vérifications = parties × rampes × 2 sens) :

| Map | Rampes | Vérifications | v271 OK | v272 OK |
|---|---:|---:|---:|---:|
| desert | 2 | 20 | 20 | 20 |
| volcan | 5 | 50 | 50 | 50 |
| glacier | 6 | 60 | 59 | 60 |
| foret | 3 | 30 | 30 | 30 |
| iles | 2 | 20 | 20 | 20 |
| marais | 3 | 30 | 30 | 30 |
| cristal | 2 | 20 | 20 | 20 |
| observatoire | 2 | 20 | 20 | 20 |
| automne | 3 | 30 | 30 | 30 |
| lagon | 1 | 10 | 9 | 10 |
| ruines | 2 | 20 | 20 | 20 |
| champignons | 1 | 10 | 10 | 10 |
| orage | 2 | 20 | 19 | 20 |
| ville | 4 | 88 | 85 | 88 |
| **Total** | **38** | **428** | **422** | **428** |

- En v272 : 428 / 428 OK, 0 contact avec un couvert, 0 rejet, 0 chute. Les 12 graines de ville où un couvert était proche du pied en v271 passent toutes les 4 rampes (48 vérifications).

## 4. Contrôle en temps réel (ville-r3, graine 510, couverts conservés)

- Départ 2 m avant le pied de `ville-r3` (altitude 1, grille 36,54 ; 55,5), point libre (poussée 0, aucun couvert à moins de 43,3 m de ce point) ; 6 couverts présents (4 alt. 0, 2 alt. 1), distances minimales : 3,688 m au pied, 8,921 m au haut.
- Approche puis montée en temps réel : sommet altitude 2 atteint à `gameTime` 2,37 s (grille 25,23 ; 55,5 ; Y 15,5 m ; 114 / 114 PV ; `fallDrop` 0 ; `walkable`). Après arrêt (`gameTime` 2,82 s) : toujours altitude 2, Y 15,5 m, 114 / 114 PV, état `playing`. Aucune chute.
- Captures : `02` (approche au pied de la rampe avec les couverts) et `03` (sommet altitude 2).
- Jeu réel `index.html?v=272` (sans crochet de test) : Paramètres « Version officielle v256 · Build v272 », 0 erreur console, `window.__rf` absent (capture `01`).

## 5. Build et fichiers modifiés

- `GAME_BUILD = 'v272'`, `index.html` : `style.css?v=272&r=1`, `script.js?v=272&r=1`, `#set-build-num` = v272.
- `script.js` : ligne 303 (`GAME_BUILD`), lignes 5567-5568 (constantes `RAMP_END_CLEAR`, `RAMP_END_PAD`), lignes 11132-11141 (`mapPointFree`, capsules d'approche du pied et du haut), après nettoyage (section 6).
- `index.html` : versions de cache v272, texte de build v272 (inchangé depuis le correctif).
- `style.css` : simplifié (section 6) : 4 047 lignes, 249 890 octets.
- Images supprimées : `assets/ui/menu-parametres.webp` et `assets/ui/cristal-xp.webp` (section 6).
- Nouveaux : `RAPPORT-v272.md`, `tests/v272/*` (6 captures + JSON).
- Empreintes SHA-256 finales (après nettoyage) : `script.js` `f8d571cbfc9ada43fc57afeea4419bbcbe334fb5f64f9e74a408fdb353782268`, `index.html` `b777a9ca7ef0631deda9a4d1579c7bc1c7809d84aee428356c15ccfb4504eea5`, `style.css` `76e0f7a2340ff8639347e9ea2aa05e912d99745745166f088b80711c6d657607`.

## 6. Nettoyage et simplification (même build v272)

- **CSS** : `style.css` passe de 4 674 à 4 047 lignes et de 327 290 à 249 890 octets (-77 400 octets, -23,7 %). 750 règles mortes supprimées (766 sélecteurs, dont 441 sélecteurs distincts) qui visaient des éléments ou d'anciennes interfaces retirés (anciens menus `.m2-*`, `.menu-*`, `.inv-v250-*`, ancien arbre `.tree-node`/`.tree-branch`, `#objective-marker`, `#btn-jump`, `.elem-feu/eau/vent`, `.rune-*`, `.grc-special*`, etc.). Les classes générées dynamiquement (`np-elem-*`, `rarity-*`, `chest-*`, `grc-lvl-*`) et tous les jetons encore présents dans le HTML/JS sont conservés ; toutes les règles `@keyframes` et `@media` sont conservées. 127 règles mixtes (sélecteurs vivants + morts) sont gardées telles quelles.
- **Contrôle des sélecteurs supprimés** : les 441 sélecteurs retirés ont été testés avec `document.querySelectorAll` pendant un parcours complet du jeu (menu, Niveaux, Boutique, Héros, Récompenses, Missions, Grimoire, Paramètres, didacticiel, partie, pause, paramètres en pause, coffre ouvert) : **0 correspondance** dans tous les états. Comparaison des captures avant/après : écarts de pixels limités aux animations (0,4 à 1,2 % sur Niveaux, Boutique, Héros, Récompenses et Missions ; 2,3 % sur Paramètres ; 2,8 % sur le Grimoire et son animation ; fond 3D animé du menu).
- **JavaScript** : suppression de la ligne d'exposition de test `window.__rfMusic = Music;` (aucun appel dans le jeu). `script.js` : 11 431 → 11 430 lignes. `node --check script.js` : OK.
- **Images supprimées** (inutilisées) : `assets/ui/menu-parametres.webp` (cité uniquement par la règle CSS morte `.m2-settings::before`) et `assets/ui/cristal-xp.webp` (aucune référence ; `decor-map-cristal-xp-sol.webp` est un autre fichier). `assets/` : 353 → 351 images.
- **Images restantes** : 351 images dans `assets/` + `chargement.webp` = **352 images, toutes référencées et présentes** ; 0 référence manquante, 0 image non référencée ; **352 / 352 chargées et décodées** dans le navigateur (0 échec). Aucun autre fichier de jeu inutilisé. Les rapports et preuves des versions déjà publiées (v269 à v271) sont conservés.
- **Vérifications après nettoyage** (tactile simulé, 844×390) :
  - rampes avec les 6 couverts conservés : **428 / 428 OK** (428 montées, 428 descentes ; 912 couverts présents sur 152 parties ; 0 violation de placement, 0 contact, 0 rejet, 0 chute) ;
  - placement des couverts sur 8 400 parties (14 maps × 600 graines) : **0 violation** au pied comme au haut (minimum 2,503 m / 2,506 m), 6 couverts par partie (0 écart) ;
  - parcours du jeu réel : 15 niveaux (aperçu de la map), 3 coffres, 25 héros, 12 récompenses, 4 missions, 20 nœuds du Grimoire, Paramètres « Version officielle v256 · Build v272 », didacticiel passé, partie (114 / 114 PV, 20 vivants, déplacement, attaque, pause, paramètres en pause, reprise, retour au menu), achat et ouverture d'un coffre simple (Gardien de la forêt, Épique) — **0 erreur console, 0 requête en erreur** ;
  - jeu réel sans crochet : `window.__rf` absent, `window.__rfMusic` absent.

## 7. Preuves fournies

Dossier `tests/v272/` :

| Fichier | Contenu |
|---|---|
| `01-parametres-build-v272-844x390.png` | Paramètres du jeu réel : Version officielle v256 · Build v272 |
| `02-rampe-ville-r3-couverts-844x390.png` | Temps réel, graine 510 : approche au pied de `ville-r3`, couverts conservés |
| `03-rampe-ville-r3-sommet-couverts-844x390.png` | Temps réel, graine 510 : sommet altitude 2 atteint (114 / 114 PV) |
| `04-menu-apres-nettoyage-844x390.png` | Menu réel après nettoyage (Paysan, 300 pièces) |
| `05-partie-apres-nettoyage-844x390.png` | Partie réelle après nettoyage (niveau 1, 114 / 114 PV, 20 vivants, HUD et mini-carte) |
| `06-coffre-ouvert-apres-nettoyage-844x390.png` | Coffre simple acheté et ouvert après nettoyage (Gardien de la forêt, Épique) |
| `verifications-couverts-rampes-v272.json` | Placement des couverts (8400 graines avant/après), 428 vérifications de rampes avec couverts conservés avant/après, détail des échecs v271, contrôle en temps réel, empreintes, section `nettoyage_v272` (CSS, images, vérifications après nettoyage) |

## 8. Publication et vérification en ligne

- **GitHub** : branche `v272` poussée (https://github.com/Hiyod02/runefall-arena-3d/tree/v272) ; commit de code, de preuves et de rapport `cc0b9bf`, puis commit de documentation. Arbre Git complet comparé par l'API GitHub (`git/ref/heads/v272` + `git/trees?recursive=1`) : 407 / 407 fichiers identiques au dépôt local (mêmes chemins, mêmes SHA-1 Git).
- **itch.io** : `butler push` des 356 fichiers (109,21 Mio) sur `hiyod02/runefall-arena-3d:html5`, version `272-r1`, build `#2924508` (précédent : `#2922004` / `271-r1`), statut ✓ traité.
- **Vérification itch.io** : `butler fetch` de la version `272-r1` dans un dossier vide → 356 / 356 fichiers reçus, 356 / 356 SHA-256 identiques aux fichiers locaux, 0 différence ; les 2 images supprimées (`menu-parametres.webp`, `cristal-xp.webp`) ne sont pas en ligne.
- **Fichiers de jeu en ligne** : `script.js` `f8d571cbfc9ada43fc57afeea4419bbcbe334fb5f64f9e74a408fdb353782268`, `index.html` `b777a9ca7ef0631deda9a4d1579c7bc1c7809d84aee428356c15ccfb4504eea5`, `style.css` `76e0f7a2340ff8639347e9ea2aa05e912d99745745166f088b80711c6d657607`, `chargement.webp` `0134d5b15fdc8d3c92b913e1cc7080a9a22beabd07df115a2245cc006949b6ad` — identiques aux fichiers locaux testés en v272 après nettoyage.
