# Rapport v270 — Runefall Arena 3D

- **Date** : 27 décembre 2026
- **Build** : `v270` (`GAME_BUILD = 'v270'`, liens `style.css?v=270&r=1` / `script.js?v=270&r=1`, affichage `Build v270`)
- **Version officielle** : `v256` (inchangée, affichée dans les Paramètres avec le build)
- **Base** : v269

## 1. Escaliers des 14 maps (plus aucun sous la map, plus aucun au bord)

Les rampes des 14 maps (`ramps` de `MAP_DEFS`, format `[from, bx, by, tx, ty]` sur la grille 100×100, 1 grid = 1,3 m) ont toutes été refaites. L'arène (niveau 1) garde ses rampes d'origine : elles arrivent déjà au bord des dalles et ne passent sous aucun étage.

Critères vérifiés pour chaque nouvelle rampe (script de contrôle, grille 100×100) :

- **bas** dans l'étage de départ (`from`), à au moins 2 grid (2,6 m) du bord de la plateforme ;
- **haut** à 0,5 à 0,8 grid (0,65 à 1,04 m) à l'intérieur du côté de l'étage visé (`to`) : la rampe arrive sur le côté de l'étage auquel elle mène ;
- largeur praticable de ±2 grid sur l'étage visé (le haut ne tombe jamais dans un coin) ;
- **aucune partie de la rampe** (axe et largeur complète ±2,46 grid) sous un étage supérieur ;
- longueur de 9,5 à 16,5 grid (12,4 à 21,5 m) ;
- bas à au moins **8 grid des bords de la carte** (10,4 m), donc jamais collé au bord ;
- au moins 3,2 grid (4,2 m) des portails et 4,5 grid (5,9 m) du coffre ;
- aucune rampe n'en chevauche une autre.

Résultat : **38 rampes sur 38 valides, 0 échec**.

| Niveau | Map | Rampes `[from, bx, by, tx, ty]` |
|---:|---|---|
| 2 | Désert des dunes | `[0,20,50,35.5,50]`, `[1,37.7,63,37.7,72.5]` |
| 3 | Volcan de lave | `[0,27,14,42.5,14]`, `[0,73,88,57.5,88]`, `[0,14,73,14,57.5]`, `[0,86,27,86,42.5]`, `[1,72.1,66.5,59.6,71.9]` |
| 4 | Glacier | `[0,20,25,35.5,25]`, `[0,22,50,35.5,50]`, `[0,20,75,35.5,75]`, `[1,55,25,70.5,25]`, `[1,55,50,70.5,50]`, `[1,55,75,70.5,75]` |
| 5 | Forêt ancienne | `[0,29,20,44.5,20]`, `[0,71,70,55.5,70]`, `[1,53,20,68.5,20]` |
| 6 | Îles flottantes | `[0,20,25,20,41.5]`, `[0,75.5,19,79,28]` |
| 7 | Marais brumeux | `[0,30,66,30,53.5]`, `[0,50,8,50,18.5]`, `[1,61,50,74.5,50]` |
| 8 | Caverne de cristal | `[1,15.8,77.8,30.8,82.5]`, `[1,84.2,77.8,69.2,82.5]` |
| 9 | Observatoire de nuit étoilée | `[0,30,21,30,36.5]`, `[1,52,50,36.45,50]` |
| 10 | Verger d'automne | `[0,52,13,52,28.5]`, `[0,89,50,73.5,50]`, `[1,43.6,47.5,28.4,49.9]` |
| 11 | Lagon | `[0,47.5,55.2,32.3,52.1]` |
| 12 | Ruines antiques | `[0,40,63,40,78.5]`, `[1,45,85,29.6,85]` |
| 13 | Champignons géants | `[1,52,43,51.1,27.5]` |
| 14 | Ciel d'orage | `[0,21,50,36.5,50]`, `[1,78,55,78,70.5]` |
| 15 | Ville runique | `[0,40,84,40,71.5]`, `[0,66,12,66,24.5]`, `[0,18,34,30.5,34]`, `[1,35,55.5,25.5,55.5]` |

Les rampes sont aussi dessinées sur le plan de chaque map (mini-carte et aperçu de choix de niveau, sections 3 et 4) : on voit le bas dans l'étage de départ et la pointe sur le côté de l'étage visé.

## 2. Pouvoir du Faucheur — invocation manuelle et zombies moins rapides

- **Plus d'invocation automatique** : `player.zombieActive` reste à `false`, l'appel automatique de `updateCharPowers` est supprimé. Le pouvoir part uniquement avec le bouton de pouvoir (ou la touche T).
- **Vitesse** : `ZOMBIE_SPEED` passe de 16 à **5,2 m/s**. Pour comparaison : joueur 7,14 m/s (10,2 × 0,70), bots 5,8 à 6,7 m/s. Les zombies sont donc plus lents que le joueur et que les bots.
- **Textes** : description du pouvoir « Invoque 3 zombies autour de vous : ils poursuivent la cible la plus proche et l'attaquent (recharge 30 s). » ; toast « Faucheur : 3 zombies invoqués ! ».
- **Vérifié (844×390, tactile simulé, Faucheur)** :
  - Niveau 7 (Marais brumeux), 3,6 s après le départ : bouton de pouvoir sans recharge (`cd-wait` absent), compteur vide, aucun zombie.
  - Appui sur T : recharge « 30 » affichée, 3 zombies visibles autour du joueur, toast « Invocation de zombies ! » (capture `tests/v270/12-partie-zombies-manuels-844x390.png`).
  - Niveau 3 (Volcan de lave), 4,5 s après le départ : même résultat, aucune recharge automatique ; après appui, 3 zombies visibles et recharge « 30 ».

## 3. Mini-carte en haut à droite

- Nouveau bloc `#hud-minimap` dans le HUD : `<canvas id="minimap" width="252" height="252">`, dessiné 15 fois par seconde (`drawMinimap` → `drawMapSchematic`).
- Contenu : les **3 étages** (bleu = étage 0, vert = étage 1, or = étage 2), les **escaliers** (trait blanc, pointe vers l'étage visé), les **portails** (pointillés cyan), le **coffre** (pastille dorée avec un coffre) et le **joueur** (point blanc cerclé de bleu).
- La règle CSS qui masquait la mini-carte depuis la v150 est retirée ; styles v270 ajoutés (bureau : canvas 132 px, en haut à droite ; tactile 844×390 : canvas 96 px, à 6 px du bord droit et 5 px du bord haut).
- **Vérifié en 844×390 tactile simulé** : bloc `[732, 5 → 838, 111]` (106×106 px), affiché, 26 107 pixels dessinés sur le canvas. L'indicateur « Coffre » est placé dessous (ex. `[585, 126 → 698, 154]`) : aucun chevauchement. HUD gauche `[8, 6 → 301, 40]`, vie `[8, 48 → 109, 69]`.
- `#hud-minimap` est ajouté à la liste des éléments du HUD utilisés pour calculer la zone dégagée de l'indicateur de coffre (`getTouchBand`).

## 4. Choix du niveau — plan de la map avec les 3 étages et le coffre

- Le panneau `Niveaux` est passé en 2 colonnes : la grille des 15 cartes à gauche, un aperçu à droite (`#level-preview`).
- **Un appui sur une carte** (débloquée) la sélectionne et affiche son plan ; il ne lance plus la partie immédiatement. Le bouton **« Jouer ce niveau »** lance la partie. Carte verrouillée : toast « Niveau verrouillé — finis le niveau précédent. ».
- L'aperçu contient : titre « Niveau N », nom de la map et difficulté, plan `<canvas id="lp-canvas" width="360" height="360">`, légende (Étage 0, Étage 1, Étage 2, Escalier, Portail, Coffre), bouton « Jouer ce niveau ».
- Le plan utilise la même fonction que la mini-carte (sans le joueur) : **3 étages**, **escaliers** avec pointe vers l'étage visé, **portails**, **coffre** doré. L'arène (niveau 1) a son propre plan : 3 disques concentriques, coffre au centre, 4 rampes et 6 portails.
- **Vérifié (844×390 tactile simulé)** : 15 / 15 plans dessinés (de 35 591 à 99 165 pixels tracés selon la map). Panneau : grille `[28, 46, 584×330]`, aperçu `[621, 46, 194×330]`, canvas 179×179, bouton `[627, 347 → 809, 370]` dans l'écran. Captures : `02` (Arène), `03` (Volcan), `07` (Cristal), `10` (Marais), `08` (Ville).

## 5. Plus de niveau affiché en partie

- HUD : `#map-name-hud` supprimé (HTML, `showMapNameHud` retirée, appel retiré de `applyMapForMatch`). Le HUD de partie ne contient plus « Niveau N · Nom ».
- Pause : le texte « Niveau N » (`#tree-level`) est retiré ; la Pause affiche seulement « COMBAT EN SUSPENS » (et les combinaisons/pouvoirs de la partie).
- Captures : `04-partie-minimap-faucheur-844x390.png`, `06-pause-sans-niveau-844x390.png`, `11-partie-marais-minimap-844x390.png`, `12-partie-zombies-manuels-844x390.png` ; texte de la Pause relevé : « COMBAT EN SUSPENS / Pause / Reprendre / Paramètres / Quitter / … ».

## 6. Plus d'interface « objets proches signalés »

- La pastille `#objective-marker` (Cristaux ×N · distance, Relique, Prime, Coffre …) est supprimée : élément HTML retiré, bloc de calcul de l'objectif retiré de `updateHudMarkers`, clic sur la pastille retiré, touche C (`toggleObjectiveChest`) retirée.
- Conservés : l'indicateur de bord du coffre (`#edge-chest`, ex. « Coffre 116 m ») et l'indicateur de direction sûre (`#edge-safe`).

## 7. Objectifs journaliers remis à zéro chaque jour

- Nouveau champ de profil `profile.daily = { day: 'AAAA-MM-JJ', games, wins, kills, bestLevel, claimed: [] }` (date locale). L'ancien `claimedMissions` est supprimé du profil.
- `dayKeyNow()`, `freshDaily()` et `ensureDailyMissions()` : au chargement du profil, à l'ouverture des missions, au menu et toutes les 60 s (`setInterval` dans `init`), si la date du jour diffère de `daily.day`, les compteurs et les réclamations sont remis à zéro.
- `MISSIONS` lit `p.daily.games`, `p.daily.kills`, `p.daily.bestLevel`, `p.daily.wins` ; descriptions « … aujourd'hui » ; panneau renommé « Objectifs du jour » (sous-titre « OBJECTIFS JOURNALIERS · REMIS À ZÉRO CHAQUE JOUR »).
- `endGame` met à jour les compteurs du jour (parties, victoires, éliminations, meilleur niveau atteint dans la partie).
- **Vérifié (844×390 tactile simulé)** :
  - Profil avec `daily.day = '2026-12-26'`, 3 parties, 1 victoire, 25 éliminations, meilleur niveau 7, `play1` réclamé → rechargement le 2026-12-27 : `daily.day = '2026-12-27'`, 4 lignes à `0 / 1`, `0 / 10`, `0 / 5`, `0 / 1`, bouton « En cours », « Tout récupérer » désactivé (capture `01`).
  - Profil avec 1 partie jouée aujourd'hui : ligne « 1 / 1 », « Récupérer », « Tout récupérer (1) » ; clic → +20 pièces (500 → 520), ligne « Récupéré », `daily.claimed = ['play1']` enregistré (capture `09`).

## 8. Build et fichiers modifiés

- `GAME_BUILD = 'v270'`, `index.html` : `style.css?v=270&r=1`, `script.js?v=270&r=1` ; Paramètres : « Version officielle v256 · Build v270 » (capture `05`).
- `script.js` : rampes des 14 maps, pouvoir Faucheur (manuel, vitesse 5,2), objectifs journaliers, suppression de `showMapNameHud` / `toggleObjectiveChest` / pastille d'objectif, `drawMapSchematic` / `drawMinimap`, `renderLevels` + `renderLevelPreview` (aperçu), `#hud-minimap` dans `getTouchBand`.
- `index.html` : mini-carte, panneau Niveaux en 2 colonnes avec aperçu, retrait de `#map-name-hud`, `#objective-marker`, `#tree-level`, textes des missions, versions `?v=270&r=1`.
- `style.css` : mini-carte réaffichée + styles v270, styles de l'aperçu des niveaux.
- Nouveaux : `RAPPORT-v270.md`, `tests/v270/*`. Aucun nouvel asset.

## 9. Vérifications navigateur (844×390, tactile simulé)

- 0 erreur JavaScript, 0 erreur console, 0 requête HTTP en erreur sur les parcours testés (menu, missions, niveaux, aperçu des 15 maps, partie niveau 3 et niveau 7, pause, paramètres).
- Mode : Chromium du navigateur cloud, viewport 844×390, `touch-ui` (tactile simulé, pas un vrai téléphone).
- Limites : la vitesse des zombies (constante 5,2 m/s) est vérifiée par le code, pas mesurée en jeu ; les tests sont en tactile simulé, pas sur un vrai téléphone. La mise à jour des compteurs en fin de partie et les 38 rampes ont été vérifiées en jeu ensuite (section 13).

## 10. Preuves fournies

Dossier `tests/v270/` :

| Fichier | Contenu |
|---|---|
| `01-missions-journalieres-844x390.png` | Objectifs du jour remis à zéro (profil de la veille, 0 / 1, 0 / 10, 0 / 5, 0 / 1) |
| `02-niveaux-apercu-niveau-1-844x390.png` | Niveaux en 2 colonnes : aperçu Arène des Trois Cimes (3 étages + coffre) |
| `03-niveaux-apercu-volcan-844x390.png` | Aperçu Volcan de lave (3 étages, 4 rampes, coffre) |
| `04-partie-minimap-faucheur-844x390.png` | Partie 844×390 : mini-carte en haut à droite, HUD sans niveau, sans pastille d'objectif |
| `05-parametres-build-v270-844x390.png` | Paramètres : Version officielle v256 · Build v270 |
| `06-pause-sans-niveau-844x390.png` | Pause : « COMBAT EN SUSPENS », sans niveau |
| `07-apercu-cristal-844x390.png` | Aperçu Caverne de cristal (rampes 1 → 2 sur les côtés de l'étage 2) |
| `08-apercu-ville-844x390.png` | Aperçu Ville runique |
| `09-missions-journalieres-recompense-844x390.png` | Objectif « 1 / 1 » récupéré (+20 pièces), 520 pièces |
| `10-apercu-marais-844x390.png` | Aperçu Marais brumeux |
| `11-partie-marais-minimap-844x390.png` | Partie niveau 7 (Marais) : mini-carte avec les rampes, indicateur « Coffre 6 m » |
| `12-partie-zombies-manuels-844x390.png` | Faucheur : 3 zombies après appui manuel, recharge 29, mini-carte Marais |
| `13-victoire-resultat-844x390.png` | Écran de fin : « Victoire ! », 1er / 20, 19 éliminations, niveau 12, +227 pièces (section 13) |
| `14-objectifs-apres-victoire-844x390.png` | Objectifs du jour après la victoire : 4 lignes réclamables, 527 pièces |
| `15-defaite-resultat-844x390.png` | Écran de fin : « Défaite », 17e / 20, 3 éliminations, niveau 2, +42 pièces |
| `16-objectifs-apres-victoire-et-defaite-844x390.png` | Objectifs du jour après la défaite : 4 lignes réclamables, 569 pièces |
| `17-objectifs-reclames-844x390.png` | Objectifs réclamés : 4 lignes « Récupéré », 719 pièces, bouton global désactivé |
| `verifications-v270.json` | Résultats détaillés des contrôles (rampes, zombies, mini-carte, aperçu, objectifs, build, publication et comparaison en ligne) |
| `verifications-rampes-et-objectifs-v270.json` | Vérification en jeu des 38 rampes (v270 publiée et correction candidate) et des compteurs des objectifs après victoire et défaite (section 13) |

## 11. Publication

- **itch.io** : version `270-r1` publiée sur `hiyod02/runefall-arena-3d:html5` — build `#2921158` (upload `#21757520`, 358 fichiers, 109,31 Mio, 712,82 Kio ajoutés, 256,90 Kio de patch). Même page protégée par mot de passe, inchangée. Contenu envoyé : `index.html`, `style.css`, `script.js`, `chargement.webp`, `assets/`, `vendor/` (sans les preuves, docs ni rapports).
- **GitHub** : branche `v270` poussée sur https://github.com/Hiyod02/runefall-arena-3d — commit `f0f5d01` (code, preuves, rapport v270), puis commit docs (README et ce rapport avec le numéro de build et la vérification en ligne).
- **Comparaison en ligne** : section 12.

## 12. Vérification des fichiers en ligne

Comparaison après publication, par empreinte SHA-256, entre les fichiers récupérés en ligne et les fichiers locaux.

### itch.io — build `270-r1` (`#2921158`)

- Téléchargement du build publié avec `butler fetch hiyod02/runefall-arena-3d:html5` dans un dossier vide.
- **358 fichiers** téléchargés (18 dossiers, 0 lien), liste identique aux 358 fichiers envoyés (`index.html`, `style.css`, `script.js`, `chargement.webp`, `assets/` 353 fichiers, `vendor/three.module.min.js`).
- **358 / 358 empreintes SHA-256 identiques** aux fichiers locaux du dossier du projet, **0 différence**.

| Fichier | SHA-256 (local = en ligne) |
|---|---|
| `index.html` | `9a4c802c638fc7483e1c3e9c926de79a3b75e6fbbc8880b773b6d2aeca53fbd8` |
| `style.css` | `3db0c6be3639619fe8d95b77000076e0258cdd54c7aa6fbdb3d5fae7370dea19` |
| `script.js` | `4530067d539d812cd256cff17acad3a9f99f3cb6aea5ffe1de408244d982ff2e` |
| `chargement.webp` | `0134d5b15fdc8d3c92b913e1cc7080a9a22beabd07df115a2245cc006949b6ad` |
| `vendor/three.module.min.js` | `3e690ac7d180b0aadf0891bea39eec643e29e2d3e75c99b18689518665f69ba6` |

### GitHub — branche `v270`

- Archive de la branche `v270` téléchargée par l'API GitHub (`GET /repos/Hiyod02/runefall-arena-3d/tarball/v270`, HTTP 200, 118,6 Mio), extraite, puis comparée à tous les fichiers suivis du dépôt local.
- Commit `f0f5d01cf45e5156c21336a0abfb8ec552d7ccce` (arbre `6c2f505d39d6ae04cef586c3fe91c67f38974d1f`) : **388 fichiers** en ligne, **388 fichiers** locaux, liste identique, **388 / 388 empreintes SHA-256 identiques, 0 différence** (fichiers de jeu, `assets/`, `vendor/`, `tests/v270/`, README et rapports).
- Le commit docs suivant ne modifie que `README.md`, `RAPPORT-v270.md` et `tests/v270/verifications-v270.json` ; il est contrôlé de la même façon après la poussée (mêmes fichiers de jeu : `index.html`, `style.css`, `script.js` inchangés, empreintes ci-dessus).

### Fichiers en ligne et locaux

| Contenu | Envoyé | En ligne | Identiques |
|---|---:|---:|---|
| itch.io `html5` (build `270-r1`) | 358 fichiers | 358 fichiers | 358 / 358 (0 différence) |
| GitHub branche `v270` (commit code + preuves) | 388 fichiers | 388 fichiers | 388 / 388 (0 différence) |

Résultat : **les fichiers en ligne sur itch.io et sur GitHub sont identiques aux fichiers locaux**.

## 13. Vérification en jeu des 38 rampes et de la fin de partie (après publication)

Vérification demandée après la publication de `270-r1` ; fichiers de jeu inchangés (`script.js`, `index.html`, `style.css` : mêmes empreintes SHA-256 qu'en section 12). Page de test temporaire (`_p.html`/`_p.js`, crochet `window.__rf`), supprimée après les tests ; aucun crochet dans les fichiers publiés. Mode 844×390, tactile simulé ; déplacement par `input.simX/simZ` (même champ que le joystick tactile), boucle `updateGame(1/60 s)` du jeu, plus un contrôle en temps réel (`requestAnimationFrame`) sur `desert-r0`. 0 erreur console. Détail : `tests/v270/verifications-rampes-et-objectifs-v270.json`.

### Fin de partie — objectifs journaliers : OK

Parties lancées par l'interface réelle (Niveaux → niveau 2 → Jouer ce niveau) ; éliminations des bots et mort du joueur par `applyDamage` (mêmes fonctions `killEntity` / `endGame` que les combats).

| Étape | `daily` (jour 2026-12-27) | Pièces | Écran de fin |
|---|---|---|---|
| Départ (profil neuf) | `games 0, wins 0, kills 0, bestLevel 0` | 300 | — |
| Victoire (niveau 2 ; 19 bots éliminés ; joueur niveau 12) | `games 1, wins 1, kills 19, bestLevel 12` | 527 (+227) | « Victoire ! », 1er / 20, 19 éliminations, niveau 12, +227, affiché ~3 s après (capture 13) |
| Défaite (nouvelle partie niveau 2 ; 3 bots éliminés puis joueur tué par Lila Petiteflamme à 16 s) | `games 2, wins 1, kills 22, bestLevel 12` | 569 (+42) | « Défaite », 17e / 20, 3 éliminations, niveau 2, +42, immédiat (capture 15) |
| « Tout récupérer (4) » | `claimed = play1, kills10, level5, win1` | 719 (+150) | — (capture 17) |

- `wins` n'augmente qu'à la victoire ; `kills` additionne les éliminations des deux parties (19 + 3 = 22) ; `bestLevel` garde le maximum (12).
- Écriture immédiate dans `profile.daily` et `localStorage['runefall.profile.v1']` dans `endGame`, avant l'affichage différé de l'écran de victoire (écran encore masqué juste après la 19e élimination).
- Panneau « Objectifs du jour » après la victoire (capture 14) puis après la défaite (capture 16) : 4 lignes réclamables (1/1, 10/10, 5/5, 1/1), « Tout récupérer (4) ». Après réclamation et rechargement de la page : 719 pièces, 4 lignes « Récupéré », `daily` conservé.

### Rampes des 14 maps — 27 / 38 en v270 publiée, bug réel trouvé

Méthode par rampe : approche à pied depuis le bas (`from`), montée jusqu'à `to`, 10 images d'appui maintenu puis 30 images à l'arrêt ; même chose à la descente depuis le haut (`to`). Enregistré : altitude, Y au milieu de la rampe (attendu 3,75 / 7,5 / 11,5 m selon l'étage), position de sortie, chutes et sauts anormaux.

- **v270 publiée : 27 / 38 OK (27 montées, 27 descentes), 11 rampes cassées** : `desert-r0`, `desert-r1` (niveau 2), `glacier-r1`, `glacier-r4` (niveau 4), `marais-r2` (niveau 7), `observatoire-r1` (niveau 9), `automne-r2` (niveau 10), `lagon-r0` (niveau 11), `champignons-r0` (niveau 13), `orage-r0` (niveau 14), `ville-r3` (niveau 15).
- **Cause unique** : `script.js` ligne 9027, dans `updatePlayer` : `if (p.alt < 2) { const rr0 = Math.hypot(p.x, p.z); if (rr0 < CLIFF_RMIN[p.alt]) { ... } }` avec `CLIFF_RMIN = [0, 26.2, 0]`. Cette garde radiale anti-blocage de l'arène s'applique aussi sur les maps, hors rampe, à l'altitude 1. Or l'étage 1 d'une map peut se trouver à moins de 26,2 m du centre (grille 50,50) : les 11 rampes ci-dessus ont une extrémité à l'altitude 1 dans ce rayon. En sortant du haut d'une rampe 0→1 (ou au pied d'une rampe 1→2), le joueur est déporté radialement à 26,2 m du centre, souvent hors de la plateforme, puis tombe à l'altitude 0 (« Chute », −10 PV). Exemples mesurés : `desert-r0` sortie décalée de 7,35 m puis chute ; `glacier-r4` pied déporté de 20,6 m en une image puis chute ; `observatoire-r1` pied déporté de 22,7 m ; `lagon-r0` sortie décalée de 3,03 m.
- **Contrôle en temps réel** (niveau 2, `desert-r0`, appui maintenu) : en v270 publiée, le joueur monte la rampe puis retombe à l'altitude 0 (PV 114 → 104) et poursuit sous la rampe ; avec la correction candidate, il sort en haut à l'altitude 1 (Y 7,5 m, PV 114) et reste sur l'étage 1.
- **Correction candidate testée dans une copie temporaire** (jamais publiée) : ligne 9027 `if (p.alt < 2 && !mapActive)` → **38 / 38 rampes OK (38 montées, 38 descentes), 0 échec**. Non appliquée : `v270` reste figée et `270-r1` n'est pas repoussé sur itch.io.
- **Preuves ajoutées** : captures `13` à `17`, `tests/v270/verifications-rampes-et-objectifs-v270.json` (38 rampes en v270 publiée et avec la correction candidate, compteurs avant/après victoire et défaite). Commit docs sur la branche GitHub `v270` par-dessus `591536b` (fichiers de jeu inchangés).
