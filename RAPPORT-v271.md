# Rapport v271 — Runefall Arena 3D

- **Date** : 27 décembre 2026
- **Build** : `v271` (`GAME_BUILD = 'v271'`, liens `style.css?v=271&r=1` / `script.js?v=271&r=1`, affichage `Build v271`)
- **Version officielle** : `v256` (inchangée, affichée dans les Paramètres avec le build)
- **Base** : v270 (`270-r1`, build itch.io `#2921158`)

## 1. Correction des rampes (ligne 9027)

- `script.js`, fonction `updatePlayer`, ligne 9027 : `if (p.alt < 2) { ... CLIFF_RMIN ... }` devient `if (p.alt < 2 && !mapActive) { ... }`.
- La garde radiale anti-blocage de l'arène (`CLIFF_RMIN[1] = 26,2 m`) ne s'applique plus sur les 14 maps. L'étage 1 d'une map peut rester dans un rayon de 26,2 m autour du centre (grille 50,50) sans que le joueur soit déporté.
- Avant : 11 rampes cassées (sortie du haut ou pied de rampe déporté à 26,2 m puis chute à l'altitude 0). Après : aucune éjection, aucune chute.

## 2. Portails vers l'altitude 1

- 35 portails dont la destination est l'altitude 1 : 31 sur les 14 maps + 4 dans l'arène (niveau 1).
- Test en jeu de chacun : approche à pied libre (1,6 à 2,4 m du portail, couverts du match conservés), déclenchement, arrivée exacte à destination, 40 images à l'arrêt, puis marche de 0,75 s vers le centre de la carte sur l'étage 1.
- **v270 publiée : 17 / 35 OK, 18 en échec** : 13 portails déportés après l'arrivée (`desert-p0`, `glacier-p0`, `foret-p0`, `foret-p1`, `iles-p0`, `iles-p4`, `iles-p5`, `automne-p0`, `champignons-p2`, `champignons-p3`, `champignons-p4`, `champignons-p7`, `ville-p0`) et 5 déportés avant même d'atteindre le portail (`champignons-p5`, `champignons-p6`, `ville-p1`, `ville-p2`, `ville-p3`). Les 4 portails de l'arène étaient OK.
- **Deuxième correction (données de map)** : la destination du portail `foret-p1` (niveau 5) était pile sur le bord ouest de la terrasse : grille (44, 60), marge 0. Le joueur arrivait sur le bord et son premier pas le faisait tomber à l'altitude 0. Destination déplacée à (45,5, 60), soit 1,5 grid (1,95 m) à l'intérieur : `portals: [[0, 50, 38, 1, 50, 44], [0, 40, 64, 1, 45.5, 60]]`. Les 30 autres destinations de map vers l'altitude 1 ont au moins 3 m de marge.
- **Après (v271) : 35 / 35 OK** (31 / 31 sur les 14 maps, 4 / 4 dans l'arène) : arrivée exacte, joueur stable à l'altitude 1, marche vers le centre sans chute ni déport.

## 3. Rampes des 14 maps après correction

Méthode : bots neutralisés, 6 couverts aléatoires retirés pour isoler la pente ; approche à pied, montée, 10 images d'appui maintenu puis 30 images à l'arrêt ; même chose à la descente ; Y au milieu de rampe contrôlé (3,75 / 7,5 / 11,5 m).

| État | Rampes OK | Montées | Descentes | Échecs |
|---|---:|---:|---:|---:|
| v270 publiée | 27 / 38 | 27 | 27 | 11 |
| v271 | **38 / 38** | 38 | 38 | 0 |

- Les 11 rampes qui échouaient en v270 sont OK : `desert-r0`, `desert-r1`, `glacier-r1`, `glacier-r4`, `marais-r2`, `observatoire-r1`, `automne-r2`, `lagon-r0`, `champignons-r0`, `orage-r0`, `ville-r3`.
- Remarque : sur un match, un couvert aléatoire peut être placé juste devant le pied d'une rampe (hors de l'emprise interdite, mais sa zone de collision mord sur le point d'approche) ; le joueur le contourne. Les couverts ont été retirés pour le test des rampes afin de mesurer uniquement la pente.

## 4. Contrôles en temps réel (requestAnimationFrame, 844×390, tactile simulé)

- `desert-r0` (niveau 2) : montée, sortie en haut à 3,95 s à l'altitude 1 (Y 7,5 m, grille 35,5 ; 50) ; reste à l'altitude 1 en continuant à marcher (grille 38,8 ; 50), 114 / 114 PV, aucune chute (capture `02`).
- `desert-p0` : téléportation à 0,23 s vers la grille (44 ; 50), altitude 1, Y 7,5 m, rayon 7,8 m du centre ; repos stable ; marche jusqu'à 3,16 m du centre, 114 / 114 PV, aucune chute (capture `03`).
- `foret-p1` : téléportation à 0,24 s vers la grille (45,5 ; 60) ; marche vers le centre jusqu'à 8,34 m du centre, altitude 1, Y 7,5 m, 114 / 114 PV, aucune chute (capture `04`).
- Jeu publié (`index.html?v=271`, sans crochet de test) : « Version officielle v256 · Build v271 » (capture `01`).
- 0 erreur console / JavaScript.

## 5. Build et fichiers modifiés

- `GAME_BUILD = 'v271'`, `index.html` : `style.css?v=271&r=1`, `script.js?v=271&r=1`, `#set-build-num` = v271.
- `script.js` : ligne 9027 (`&& !mapActive`), ligne 11042 destination du portail `foret-p1` (45,5 ; 60), `GAME_BUILD`.
- `index.html` : versions de cache v271, texte de build v271.
- `style.css` : inchangé.
- Nouveaux : `RAPPORT-v271.md`, `tests/v271/*` (4 captures + JSON).
- Empreintes SHA-256 : `script.js` `e82780e4facb5ca463cac025ad4780276f93bc798bee779525cdaae08becb7a2`, `index.html` `890a6ff2288a36eeea742d4263b2ea0d84e94f4362314bf5a9eb95e4a472779d`, `style.css` `3db0c6be3639619fe8d95b77000076e0258cdd54c7aa6fbdb3d5fae7370dea19`.

## 6. Preuves fournies

Dossier `tests/v271/` :

| Fichier | Contenu |
|---|---|
| `01-parametres-build-v271-844x390.png` | Paramètres : Version officielle v256 · Build v271 |
| `02-rampe-desert-r0-alt1-844x390.png` | Partie niveau 2 : joueur sur l'étage 1 après la rampe `desert-r0` (114 / 114 PV, toast « Alt. 1 ») |
| `03-portail-desert-alt1-844x390.png` | Partie niveau 2 : joueur sur l'étage 1 après le portail `desert-p0` (destination à 7,8 m du centre) |
| `04-portail-foret-p1-alt1-844x390.png` | Partie niveau 5 : joueur sur l'étage 1 après le portail `foret-p1` (destination déplacée à 45,5 ; 60) |
| `verifications-rampes-portails-v271.json` | Résultats détaillés : 38 rampes et 35 portails vers l'altitude 1 avant (v270) / après (v271), contrôles en temps réel, corrections |

## 7. Publication et vérification en ligne

- **GitHub** : branche `v271` poussée (https://github.com/Hiyod02/runefall-arena-3d/tree/v271) ; commit de code, de preuves et de rapport `eaeb783`, puis commit de documentation. Arbre Git complet comparé par l'API GitHub (`git/ref/heads/v271` + `git/trees?recursive=1`) : 401 / 401 fichiers identiques au dépôt local (mêmes chemins, mêmes SHA-1 Git).
- **itch.io** : `butler push` des 358 fichiers (109,31 Mio) sur `hiyod02/runefall-arena-3d:html5`, version `271-r1`, build `#2922004` (précédent : `#2921158` / `270-r1`), statut ✓ traité.
- **Vérification itch.io** : `butler fetch` de la version `271-r1` dans un dossier vide → 358 / 358 fichiers reçus, 358 / 358 SHA-256 identiques aux fichiers locaux (dont `script.js`, `index.html`, `style.css`), 0 différence.
- **Fichiers de jeu en ligne** : `script.js` `e82780e4facb5ca463cac025ad4780276f93bc798bee779525cdaae08becb7a2`, `index.html` `890a6ff2288a36eeea742d4263b2ea0d84e94f4362314bf5a9eb95e4a472779d`, `style.css` `3db0c6be3639619fe8d95b77000076e0258cdd54c7aa6fbdb3d5fae7370dea19` — identiques à ceux testés en v271.
