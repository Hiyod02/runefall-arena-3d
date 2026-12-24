# Runefall Arena 3D — v254 (r1) : voile blanc sous l'arène corrigé, triples purs et pouvoirs visibles

23 décembre 2026. Complément privé à la v253 en ligne sur itch.io. Jeu original, aucune publicité, aucun argent réel. La version officielle reste la v249 ; la v254 est publiée en privé (page itch.io protégée par mot de passe, vérifiée). Le dépôt GitHub public n'a pas été modifié. Rien de ce qui était validé n'a été refait (téléporteurs, skins texturés, Grimoire Éther hors cercle et pouvoirs en gris, bouton saut enlevé, bouton développeur).

## 1. Voile blanc sous l'arène : cause et correction
Deux sources se cumulaient sous l'arène (le joueur est à l'alt. 0, la caméra à ~19 m au-dessus) :
- **Coffre du sommet** : `chestGroup` (coffre opaque + halo `chestGlow` 5,2 m + faisceaux additifs `chestBeam`, `chestBeamCore`, `chestBeamDown`, `chestBeamDownCore`) n'était pas dans `upperFadeMats` → gros bloc jaune-blanc qui recouvrait le joueur (capture `v254-00-avant-voile-arene-844x390.png`).
- **Brume** : `fogWall` (cylindre additif de 34 m de haut, y −8,5..25,5) + `fogPoints` (190 sprites additifs, taille 7,5, opacité 0,2) ; quand le cercle se referme, ils s'accumulent en voile blanc autour du joueur (capture `v254-00-avant-voile-brume-844x390.png`, brume 4,2 m). Mur + points cachés → scène parfaitement claire.

Correction dans `script.js` (aucun nouveau CSS ; `index.html` en `?v=254&r=1`) :
- `registerUpperFadeRoot(root, tier, fadeTo)` (clones des matériaux suivis dans `upperFadeMats`), appelé dans `buildChest()` sur `chestGroup` et `chestRingGroup` ; `upperFadeMats` accepte un `fadeTo` ; `underState.chestFade` lissée ; halo et faisceaux multipliés par `(1 - chestFade)`.
- **Anneau au sol de brume** : `mistRing` (cœur `0xf3e8ff`, lueur `0xa889ff` additive, y 0,135/0,125) reconstruit par `updateMistRing(R)` (trait 0,30 m, pulsation, opacité 0,42 hors arène → 0,96 sous l'arène).
- `updateMist` sous l'arène : `fogWall` écrasé (`scale.y` 1 → 0,06, y 8,5 → 0,65, opacité 0,105 → 0,30, `wall2` 0,055 → 0,16) et `fogPoints` coupés (opacité 0,2 → 0, `visible=false`) ; retour normal hors arène. `resetSession` et `endGame` remettent à zéro ; `underInfo` expose `chestFade`, `fog`, `mistRing`.

Mesures : sous l'arène `upperFaded=85`, opacité ≈ 0,055 (repliée), `chestFade=1`, brume `scaleY 0,06`, `y 0,65`, points cachés. Brume 14 m : anneau r 14 (opacité 0,77), joueur (422, 237), 2 ennemis et 3 cristaux visibles. Brume 3 m : anneau r 3 (opacité 0,94), joueur (422, 240), 2 ennemis et 3 cristaux visibles, HUD « Rayon 3 m », pastille « Zone sûre · centre à 1 m » avec flèche (rotation 180°). Sortie jardins : `upperOpacity=1`, `chestFade=0`, brume normale (`scaleY 1`, `y 8,5`, opacité 0,105, 0,2 avec points), 9 cristaux visibles. Captures : `v254-01-dessous-clair`, `v254-02-dessous-brume-14m`, `v254-03-dessous-brume-3m`, `v254-04-sortie-jardins` (toutes en 844×390).

## 2. Preuve des triples purs
Chaque offre des niveaux 1, 4 et 7 propose bien Feu / Eau / Vent ; reprendre le même élément donne le triple pur.

| Élément | Niveau 1 | Niveau 4 | Niveau 7 | Triple | Captures |
|---|---|---|---|---|---|
| Vent | Lame de vent | Lame de vent (Vent+Vent) | Vent+Vent+Vent → **Pas de Tempête** (`vvv`) | dash 13 m : (0,2) → (0,15), télégraphe r 2,2 | `v254-triple-vent-n1/n4/n7-choix`, `n7-obtenu`, `avant`, `telegraph`, `apres` |
| Feu | Jet de flamme | Boule explosive | Feu+Feu+Feu → **Cœur de Fournaise** (`fff`) | télégraphe r 5,2, anneau de flammes, 80 dégâts (bot 5000 → 4920,2 PV) | `v254-triple-feu-n1/n4/n7-choix`, `n7-obtenu`, `avant`, `telegraph`, `apres`, `apres2` |
| Eau | Goutte vive | Jet torrentiel | Eau+Eau+Eau → **Lame de Marée** (`eee`) | télégraphe 4,2, vague r 4,4, 36 dégâts, recul 9 m (bot 5000 → 4963,7 PV, z 19 → 28) | `v254-triple-eau-n1/n4/n7-choix`, `n7-obtenu`, `avant`, `telegraph`, `apres`, `apres2` |

Vent est prouvé en entier (les trois choix, le sort obtenu, puis le lancement en partie) ; Feu et Eau aussi.

## 3. Preuve des pouvoirs visibles
Sous l'arène (voile corrigé), partie réelle : niveaux gagnés par XP (1/4/7), bot de test placé dans la zone ; captures **avant** (guide de visée au sol), **télégraphe** (traînée + cercle + colonne), **après** (zone d'effet + impact). Caméra du jeu élargie (zoom photo 1,46) pour cadrer la zone sous l'arène.

- **Vapeur brûlante** (`fe`, niv. 4) : guide zone r 3 ; télégraphe r 3 ; nuage `steam` r 3 (0, 17) avec anneau ; 8,7 dégâts. `v254-pouvoir-vapeur-{avant,telegraph,apres}`.
- **Nuage de Braise** (`ffe`, niv. 7) : r 4,2 ; `braise` r 4,2 (0, 18) + anneau ; 14 dégâts. `v254-pouvoir-braise-{avant,telegraph,apres}`.
- **Brume Tourbillonnante** (`vve`, niv. 7) : r 4 ; `vve` r 4 (0, 16) + anneau ; 7 dégâts. `v254-pouvoir-brume-tourbillon-{avant,telegraph,apres}`.
- **Tornade de feu** (`fv`, niv. 4) : r 2 ; `tornado` r 2 (0, 19,2) + anneau ; 21 dégâts. `v254-pouvoir-tornade-{avant,telegraph,apres}`.
- **Serpent de Flamme** (`ffv`, niv. 7) : r 2,3 ; `serpent` r 2,3 (−2,6 ; 20,8) + anneau ; 27 dégâts. `v254-pouvoir-serpent-{avant,telegraph,apres}`.
- **Équilibre d'Éther** (`fev`, niv. 7) : r 3,8 ; orbe lente (0,93 s / 1,67 s) ; explosion 52 dégâts, recul 5,2 m, soin du joueur. `v254-pouvoir-ether-{avant,orbe,telegraph,apres}`.
- **Source Bouillante** (`eef`, niv. 7) : r 3,6 ; geyser (5 anneaux + gouttes) ; 45 dégâts. `v254-pouvoir-source-{avant,telegraph,apres}`.
- **Boule explosive** (`ff`, niv. 4) : r 3,2 ; explosion ; 32 dégâts. `v254-pouvoir-boule-{avant,telegraph,apres}`.
- **Jet torrentiel** (`ee`, niv. 4) : cône 9,5 m ; impact 13 dégâts, recul 3,4 m. `v254-pouvoir-jet-{avant,apres}`.
- Triples en jeu : `v254-triple-feu-*`, `v254-triple-eau-*`, `v254-triple-vent-*`.
- **La brume** : avant `v254-00-avant-voile-brume`, après `v254-01-dessous-clair`, `v254-02-dessous-brume-14m`, `v254-03-dessous-brume-3m` (anneau au sol + flèche vers la zone sûre).

Matrice des 20 sorts sous l'arène (`verifs-v254.json`) : **20/20** guide visible, **20/20** traînée de lancer, **20/20** impact touché, 11 sorts à télégraphe, 5 zones avec anneau (Vapeur, Tornade, Nuage de Braise, Serpent, Brume Tourbillonnante).

## 4. Preuves (56 captures 844×390 dans `tests/v254/`)
- Voile / brume : `v254-00-avant-voile-arene`, `v254-00-avant-voile-brume`, `v254-01-dessous-clair`, `v254-02-dessous-brume-14m`, `v254-03-dessous-brume-3m`, `v254-04-sortie-jardins`.
- Triples : 4 captures Vent, 5 Feu, 5 Eau (choix des niveaux 1/4/7, obtenu, lancement).
- Pouvoirs : 3 captures Vapeur, Braise, Brume Tourbillonnante, Tornade, Serpent, Source, Boule ; 4 Éther ; 2 Jet.
- Données : `verifs-v254.json`, `console.txt`.

## 5. Console
0 erreur, 0 exception JavaScript, 0 requête 4xx/5xx : 172 ressources (171 en HTTP 200, 1 en HTTP 204), 1 seul message `[verbose]` du navigateur (champ mot de passe hors formulaire). Vérifié dans Chromium (mode paysage 844×390) sur le serveur de prévisualisation ; **pas testé sur un téléphone physique**.

## 6. Publication
- **itch.io** `hiyod02/runefall-arena-3d:html5` : build **v254-r1 #2838937** (précédent #2837640), envoyé par Butler ; page vérifiée toujours protégée par mot de passe (formulaire `game_password`).
- **GitHub** : non modifié (aucune publication publique).
- Archive de jeu : `runefall-arena-3d-v254-itch.zip` — 405 entrées (identique à l'archive v253, seuls `index.html` et `script.js` changent), 19 955 629 octets, sha256 `aaa61c9badd9dcaac73e48f5c5803a537f7128d13a10c0ca22e5499f340c4db2`.
- Sauvegarde avant delta : `backups/v254-avant-20261223-112509/`.
