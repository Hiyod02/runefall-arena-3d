# Rapport v275 — Runefall Arena 3D : HUD lisible, attaque visible, équilibrage par niveau mesuré, chargement

- **Date** : 28 décembre 2026
- **Build** : `v275` (`GAME_BUILD = 'v275'`, liens `style.css?v=275&r=4` / `script.js?v=275&r=4`, affichage `Build v275`) — révisions publiées `275-r1`, `275-r2`, `275-r3` puis `275-r4`
- **Version officielle** : `v256` (inchangée)
- **Base** : v274 révision `274-r2` (commit `6c2a6c3`, itch.io build `#2934074`, GitHub branche `v274`)
- **État** : terminé, vérifié et publié en révision `275-r4` (creux du Faucheur aux niveaux 9 et 12 résorbés : carte Observatoire élargie autour de la rampe 1→2, niveau 12 PV des bots 1,32 et aggro 1,40, mesure 60 graines × 2 profils : GitHub branche `v275`, commit de code + preuves `c520f9a` (504 / 504 blobs), commit de documentation, itch.io `275-r4`, build `#2939648`). Révision `275-r3` : rééquilibrage (niveaux 8 et 14 modifiés) : commit de code + preuves `81a982e`, commit de documentation `e536aaf`, itch.io `275-r3`, build `#2938351`. Révision `275-r2` : commit de code + preuves `916ea55`, commit de documentation `1e24eeb`, itch.io `275-r2`, build `#2937525`. Révision `275-r1` : commit de code `1c32d72`, itch.io `275-r1`, build `#2936822` — voir sections 3.5 à 3.7 et 9.
- **Réponse en une phrase** : le HUD est plus lisible (HP et XP détachées, plus d'indicateur de coffre), l'attaque se voit partir, voyager et toucher, les 15 niveaux sont équilibrés par une table mesurée à graines fixes, et un écran de chargement précède chaque partie.

## 1. HUD

- **Barre de vie agrandie et détachée** : nouveau panneau `.hud-vitals-mini` en haut à gauche, sous la ligne pause / vivants / temps. Mesuré dans le vrai build 844×390 : panneau `x 8, y 49, 287 × 31 px`, barre de vie **181 × 14 px** (remplissage 179 px à 132 / 132 PV), texte `VIE 132 / 132`. Dans la capture `hud-v275.png`, le panneau est séparé de la ligne au-dessus et de la barre d'XP.
- **Barre d'XP bleue, agrandie, centrée en haut** : panneau `#hud-xp` mesuré `x 295, y 7, 253 × 24 px`, barre **144 × 11 px** avec remplissage bleu, badge de niveau (`Niv. 0`) et texte (`0 / 190 XP`, puis `20 / 190 XP` avec 11 px de remplissage sur la capture). Elle est détachée du temps / des vivants (en haut à gauche) et de la mini-carte (`x 737, y 10, 96 × 96 px`), sans chevauchement.
- **Plus d'indicateur vers le coffre** : l'élément `#edge-chest` (pastille « COFFRE 16 M » + flèche) est supprimé de `index.html`, du style et du script (`document.getElementById('edge-chest')` = `false`). En partie, l'apparition du coffre n'affiche plus qu'un message texte discret en haut à gauche (« Le coffre d'Aether est apparu au sommet : montez par les rampes ou les portails pour tenter de l'ouvrir ! »), sans pastille ni flèche.
- **Centre de l'écran libre, messages petits en haut à gauche** : la zone de messages `#toasts` est mesurée `x 8, y 116, 212 px` de large, sous le panneau de vie ; aucun élément au centre (captures `hud-v275.png`, `pouvoir-zombies.png`, `attaque-en-vol.png`).

## 2. Visée et attaque

- **Réglages V250 (v275)** dans `script.js` (l. 316-337) :
  - `moveScale = 0.60` : joueur 6,1 m/s, bots 5,0 à 5,8 m/s (déplacement ralenti) ;
  - `projSpeedScale = 0.46` : projectiles à 15-21 m/s au lieu de 32-46 m/s ;
  - `projSize = { one: 1.95, oneVent: 1.35, two: 2.55, twoFast: 2.1, three: 3.15, threeFast: 2.6 }` : plus d'éléments = projectile plus gros ; la famille rapide (Vent / glace) reste plus petite, avec Vent seul à 1,35 ;
  - recharges : simples 1,12 à 1,28 s ; paires 1,75 à 2,6 s ; triples = +1,35 s ;
  - dégâts augmentés (tables `COMBOS` et multiplicateurs de dégâts) pour compenser la baisse de cadence.
- **Lisibilité du tir** : éclat au départ (au bout de l'arme), grosse sphère lumineuse avec **traînée** derrière le projectile, **éclat d'impact** en étoile et anneaux au point de toucher ; les bots ont les mêmes projectiles lourds, visibles de loin.
- **Vérifié en jouant dans le vrai build** (`index.html?touch=1&v=275r1`, 844×390, deux doigts CDP : joystick maintenu + ATTAQUE maintenu, 14 captures toutes les ~95 ms) :
  - `attaque-depart.png` : flash de départ au bâton, repère de visée sur la cible, message de coffre en haut à gauche ;
  - `attaque-en-vol.png` : orbe lumineux avec traînée entre le joueur et la cible (XP passée de 0 à 10 / 190) ;
  - `attaque-impact.png` : éclat d'impact sur la cible (XP 10 → 15, un ennemi touché) ;
  - bouton ATTAQUE en `cd-wait` pendant le maintien, tirs répétés.
- **Multi-touch** : deux points de toucher simultanés (id 1 sur le stick déplacé, id 2 sur ATTAQUE), poignée du stick déplacée, aucun conflit.
- **Correction nécessaire trouvée pendant la mesure (`projOutOfBounds`)** : la fonction appliquait les rayons de l'arène (42 m / 25 m) aux cartes ; sur les niveaux à carte, tout projectile ou zone sortant de ce cadre disparaissait (donc aucun dégât à distance sur les maps). Désormais : `if (mapActive) return Math.abs(x) > 80 || Math.abs(z) > 80;`. Conséquence : les tirs atteignent et blessent enfin sur tous les niveaux à carte (visible dans les mesures : éliminations et dégâts sur les 15 niveaux).

## 3. Équilibrage mesuré par niveau

### 3.1 Méthode

- **Table explicite** `DIFFICULTY_TABLE` (15 lignes, `script.js` l. 355-371) remplace les formules linéaires : colonnes niveau, palier max, rareté min, rareté max des skins, pouvoirs des bots, `botHpMult`, `botDmgMult`, `botCastMult`, `aggroMult`. `DIFFICULTY_LEVELS` est construit depuis cette table.
- **Progression conservée** : paliers novice 1-3, adepte 4-7, champion 8-13, légende 14-15 ; rareté des skins [0,0] 1-4, [0,1] 5-7, [0,2] 8-10, [1,2] 11-13, [1,3] 14, [2,3] 15 ; pouvoirs de personnage des bots à partir du niveau 8 (colonne `powers` = vrai).
- **Harnais** : copie de `script.js` + `harnais-simulation-v275.js` (561 lignes, conservé dans `tests/v275/`, aucune modification de la logique du jeu). Le pilote est un **débutant simulé** : Paysan, stick vers la cible + ATTAQUE maintenu, sans dash ni pouvoir de personnage ; choix d'élément Feu, cartes préférées `hp`, `dmg`, `cooldown`…, premier choix au coffre, montée quand la brume menace, esquive des zones et télégraphes ; navigation A* sur la grille des 3 étages (rampes, portails). Il passe par les vraies fonctions `beginMatch`, `updateGame(dt)`, `castSpell`, `gainXp`, `resolveTalentChoice`.
- **Mesure finale** : 15 niveaux × 20 graines fixes (101 à 120) = **300 parties**, `dt = 1/30 s`, `maxTime = 640 s` (la brume finale tranche). Une victoire = joueur dernier vivant.

### 3.2 Table de difficulté finale (v275)

| Niv. | Palier | Skins | Pouvoirs bots | PV bots | Dégâts bots | Cadence bots | Aggro |
|---|---|---|---|---|---|---|---|
| 1 | novice | 0 → 0 | non | 0,95 | 0,69 | 1,21 | 1,24 |
| 2 | novice | 0 → 0 | non | 1,37 | 0,99 | 1,02 | 1,14 |
| 3 | novice | 0 → 0 | non | 1,10 | 0,82 | 1,10 | 1,06 |
| 4 | adepte | 0 → 0 | non | 1,38 | 1,06 | 1,08 | 1,06 |
| 5 | adepte | 0 → 1 | non | 1,38 | 0,94 | 1,04 | 1,12 |
| 6 | adepte | 0 → 1 | non | 1,30 | 0,90 | 1,08 | 1,06 |
| 7 | adepte | 0 → 1 | non | 1,46 | 1,04 | 1,00 | 1,14 |
| 8 | champion | 0 → 2 | oui | 1,44 | 1,02 | 1,02 | 1,10 |
| 9 | champion | 0 → 2 | oui | 1,08 | 0,68 | 1,18 | 0,94 |
| 10 | champion | 0 → 2 | oui | 1,22 | 0,72 | 1,14 | 1,02 |
| 11 | champion | 1 → 2 | oui | 1,20 | 0,70 | 1,10 | 0,96 |
| 12 | champion | 1 → 2 | oui | 1,60 | 1,02 | 0,92 | 1,18 |
| 13 | champion | 1 → 2 | oui | 1,64 | 1,06 | 0,94 | 1,18 |
| 14 | légende | 1 → 3 | oui | 1,40 | 0,60 | 1,18 | 1,00 |
| 15 | légende | 2 → 3 | oui | 2,15 | 1,02 | 0,92 | 1,26 |

Les multiplicateurs ne montent pas en ligne droite : ils sont réglés **niveau par niveau** pour compenser la géométrie de chaque carte (couloirs, rampes, îlots) et le profil des bots. Exemple : le niveau 9 (Observatoire, ponts entre formes) reçoit des multiplicateurs plus bas que le niveau 8 pour un résultat mesuré comparable. La difficulté qui compte est celle mesurée ci-dessous.

Ce tableau est la table de la mesure de référence (r1, graines 101-120). Elle a changé depuis : niveaux 8 et 14 en r3 (section 3.7), niveau 12 et carte du niveau 9 en r4 (section 3.8).

### 3.3 Résultats mesurés (20 graines 101-120 par niveau, pilote débutant)

| Niv. | Carte | Victoires / 20 (taux) | Survie ≥ 120 s / 20 | Durée moy. (s) | Élims moy. | Niveau final moy. | PV à 120 s |
|---|---|---|---|---|---|---|---|
| 1 | Arène des Trois Cimes | 11 (**55 %**) | **20 / 20** | 204,1 | 15,5 | 9,3 | 193 |
| 2 | Désert des dunes | 10 (50 %) | 20 / 20 | 242,3 | 10,8 | 7,0 | 163 |
| 3 | Volcan de lave | 7 (35 %) | 20 / 20 | 327,4 | 8,0 | 7,1 | 167 |
| 4 | Glacier | 6 (30 %) | 16 / 20 | 190,2 | 8,7 | 5,8 | 115 |
| 5 | Forêt ancienne | 5 (25 %) | 17 / 20 | 247,5 | 8,7 | 5,6 | 128 |
| 6 | Îles flottantes | 2 (10 %) | 20 / 20 | 283,2 | 4,9 | 3,8 | 145 |
| 7 | Marais brumeux | 2 (10 %) | 19 / 20 | 213,2 | 7,5 | 4,6 | 132 |
| 8 | Caverne de cristal | 2 (10 %) | 20 / 20 | 253,6 | 7,4 | 5,3 | 151 |
| 9 | Observatoire de nuit étoilée | 3 (15 %) | 20 / 20 | 308,7 | 8,8 | 6,5 | 162 |
| 10 | Verger d’automne | 1 (5 %) | 18 / 20 | 190,5 | 10,2 | 5,8 | 131 |
| 11 | Lagon | 1 (5 %) | 17 / 20 | 176,4 | 8,8 | 5,5 | 144 |
| 12 | Ruines antiques | 1 (5 %) | 18 / 20 | 223,5 | 6,7 | 3,6 | 136 |
| 13 | Champignons géants | 0 (0 %) | 20 / 20 | 224,7 | 6,2 | 3,3 | 158 |
| 14 | Ciel d’orage | 0 (0 %) | 10 / 20 | 134,4 | 5,3 | 3,5 | 68 |
| 15 | Ville runique | 0 (0 %) | 8 / 20 | 126,5 | 2,7 | 1,4 | 44 |

Total : 51 victoires sur 300 parties (17,0 %), survie ≥ 2 min : 263 / 300.

Détail des issues par graine (101 → 120, W = victoire, D = défaite) :

```
N1  WDWDDDWDDDWDWWWWWWDW
N2  WWDWDWWWDWWDDDDDWDWD
N3  DWWDWDWDDDDDDDWDDDWW
N4  DDWDDWWDDDDWDDDWWDDD
N5  DDDDDDDWWDDWWDDDWDDD
N6  DDDDDDDDWDDDDDDDDWDD
N7  DDDDDDWDDDDDDDDDDDWD
N8  DDDDDDDDDDWDDDWDDDDD
N9  DWDDDWDWDDDDDDDDDDDD
N10 DDDDDDDDWDDDDDDDDDDD
N11 DDDDDDDDDDDDDWDDDDDD
N12 DDDDDWDDDDDDDDDDDDDD
N13 DDDDDDDDDDDDDDDDDDDD
N14 DDDDDDDDDDDDDDDDDDDD
N15 DDDDDDDDDDDDDDDDDDDD
```

### 3.4 Lecture honnête

- **Cible du niveau 1 atteinte** : le débutant simulé survit 2 minutes dans 20 / 20 parties (193 PV à 120 s) et gagne 55 % des parties — la victoire est possible mais pas garantie.
- **Le début est facile, la fin est dure** : 55 %, 50 %, 35 %, 30 %, 25 % aux niveaux 1 à 5, puis un palier à 10-15 % (niveaux 6 à 9), 5 % (niveaux 10 à 12), 0 % (niveaux 13 à 15). Aux niveaux 14 et 15, le pilote débutant ne survit même plus 2 minutes dans la majorité des parties (10 / 20 et 8 / 20) et son niveau final moyen s'effondre (3,5 puis 1,4).
- **Compensation assumée** : les multiplicateurs baissent localement (niveau 9, niveaux 10-11) parce que la carte ou les bots y pèsent plus ; les paliers et la rareté des skins, eux, ne redescendent jamais.
- **Limites de la mesure** : un seul pilote (Paysan, sans dash ni pouvoir, débutant simulé), 20 graines par niveau, pas de vraie personne ni de vrai téléphone. La variance est élevée : le niveau 2 a donné 13/20, puis 5/20, puis 10/20 pour de petits changements de multiplicateurs ; le niveau 9 a donné 3/20, 0/20, puis 3/20. Un écart de ±1 à 2 victoires (5 à 10 points) est du bruit. Le petit palier à 15 % du niveau 9 après 10 % aux niveaux 6-8 est dans ce bruit. Les chiffres ci-dessus sont ceux de la table finale sur ces graines précises ; une autre série de graines les décalerait. Cette mesure de référence à 20 graines est complétée (et non remplacée) par la mesure étendue de la section 3.5.

### 3.5 Confirmation (révision 275-r2) : 60 nouvelles graines et second profil de pilote

- **But** : vérifier si la courbe de la section 3.3 tient avec plus de graines et avec un autre type de joueur. Mesure indépendante : **60 nouvelles graines par niveau (201 à 260)**, soit 900 parties par profil et **1 800 parties** au total, mêmes réglages (dt 1/30 s, maxTime 640 s), **0 erreur**. La mesure de référence (20 graines 101-120) n'est pas remplacée.
- **Second profil « confirmé »** : Faucheur (Mythique : +20 % dégâts, +15 % PV), même navigation que le débutant, mais il utilise le DASH (pression vers une cible lointaine, esquive sous 55 % de PV), ses 2 pouvoirs de personnage (Invocation de zombies dès qu'ils sont prêts, Faux céleste à moins de 8,5 m en tirant) et la Surcharge dès le niveau 10 ; il prend les éléments Feu puis Eau puis Vent et les cartes orientées dégâts puis recharge. Harnais : `tests/v275/harnais-simulation-v275-r2.js` (601 lignes, toujours sans modification de la logique du jeu).

**Profil débutant (Paysan, sans dash ni pouvoir) — 60 graines 201-260 par niveau**

| Niv. | 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9 | 10 | 11 | 12 | 13 | 14 | 15 |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| Victoires / 60 | 36 | 25 | 23 | 26 | 26 | 14 | 7 | 7 | 7 | 8 | 12 | 6 | 1 | 1 | 0 |
| Taux | 60,0 % | 41,7 % | 38,3 % | 43,3 % | 43,3 % | 23,3 % | 11,7 % | 11,7 % | 11,7 % | 13,3 % | 20,0 % | 10,0 % | 1,7 % | 1,7 % | 0 % |
| Présent à 120 s / 60 | 59 | 59 | 54 | 48 | 55 | 55 | 55 | 56 | 57 | 56 | 51 | 50 | 59 | 12 | 20 |
| Durée moy. (s) | 210,6 | 275,5 | 345,6 | 215,8 | 239,3 | 268,2 | 210,0 | 210,6 | 310,1 | 210,9 | 186,4 | 191,9 | 236,0 | 81,8 | 126,2 |
| PV à 120 s | 221 | 172 | 159 | 137 | 148 | 131 | 142 | 143 | 160 | 147 | 119 | 123 | 152 | 25 | 44 |

**Profil confirmé (Faucheur, dash + 2 pouvoirs + Surcharge) — 60 graines 201-260 par niveau**

| Niv. | 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9 | 10 | 11 | 12 | 13 | 14 | 15 |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| Victoires / 60 | 60 | 57 | 49 | 58 | 56 | 36 | 52 | 33 | 29 | 55 | 55 | 42 | 2 | 57 | 1 |
| Taux | 100 % | 95,0 % | 81,7 % | 96,7 % | 93,3 % | 60,0 % | 86,7 % | 55,0 % | 48,3 % | 91,7 % | 91,7 % | 70,0 % | 3,3 % | 95,0 % | 1,7 % |
| Présent à 120 s / 60 | 59 | 60 | 60 | 60 | 58 | 60 | 60 | 59 | 59 | 59 | 59 | 57 | 60 | 59 | 46 |
| Durée moy. (s) | 174,4 | 277,7 | 401,7 | 232,3 | 240,0 | 303,4 | 267,7 | 362,4 | 416,9 | 240,4 | 218,4 | 430,2 | 251,9 | 240,5 | 198,9 |
| Dash / partie | 10,4 | 8,7 | 6,8 | 9,2 | 8,8 | 3,9 | 9,8 | 8,3 | 5,6 | 10,6 | 7,1 | 7,6 | 4,8 | 11,3 | 5,9 |
| Pouvoirs perso / partie | 13,1 | 15,1 | 19,2 | 14,3 | 14,5 | 13,8 | 15,9 | 18,1 | 19,4 | 15,3 | 14,0 | 19,9 | 12,9 | 15,8 | 10,6 |
| Surcharge / partie | 0,5 | 0 | 0,3 | 0,1 | 0,1 | 0 | 0,4 | 0 | 0,1 | 0,5 | 0,1 | 0,1 | 0 | 0,1 | 0 |

Totaux : profil débutant **199 / 900 victoires (22,1 %)**, 746 / 900 présents à 120 s ; profil confirmé **642 / 900 (71,3 %)**, 875 / 900 présents à 120 s. Une présence à 120 s fausse peut être une victoire obtenue avant 120 s (une partie du profil confirmé au niveau 1). Détail par graine (W / D pour les 60 graines, dans l'ordre 201 → 260) : `tests/v275/mesure-etendue-v275-r2.json`.

**Ce que la confirmation dit**

- **Courbe du profil de référence (débutant) : confirmée dans sa forme.** Niveau 1 : 60,0 % (contre 55 % sur 101-120) et 59 / 60 présents à 120 s. Début facile (60 %), palier moyen (38 à 43 % aux niveaux 2-5), milieu plus dur (10 à 23 % aux niveaux 6-12), fin très dure : 1,7 %, 1,7 % et 0 % aux niveaux 13-15, avec effondrement de la présence à 120 s aux niveaux 14 (12 / 60) et 15 (20 / 60). Les chiffres restent proches de la mesure de référence à 20 graines.
- **Elle n'est pas strictement décroissante niveau par niveau.** Avec 60 graines, les niveaux 4-5 (43,3 %) passent devant les niveaux 2-3 (41,7 % et 38,3 %) et le niveau 11 (20,0 %) dépasse les niveaux 7-10 (11,7 à 13,3 %). Ces écarts de 5 à 8 points restent dans l'intervalle de confiance d'environ ±6 points par niveau pour 60 parties. La lecture correcte est une décroissance **par paliers** : 1 > 2-5 > 6 > 7-12 > 13-15.
- **Second profil : la courbe n'est pas la même, et c'est le résultat important.** Le Faucheur équipé et actif gagne presque tout jusqu'au niveau 12 (48,3 à 100 %), puis se heurte à un mur aux niveaux 13 (3,3 %) et 15 (1,7 %), alors que le niveau 14 reste facile (95,0 %). La difficulté par niveau n'est donc pas une propriété de la table seule : elle dépend du héros et de la façon de jouer. Les niveaux 13 et 15 sont très durs pour les deux profils ; le niveau 14 (bots légendaires mais dégâts 0,60 et aggro 1,00) écrase le débutant et se fait dominer par un héros mythique de niveau 10 et plus. Les niveaux 6, 8 et 9 sont les plus irréguliers pour le profil confirmé (48,3 à 60,0 %), contre 86,7 à 91,7 % aux niveaux 7, 10 et 11.
- **Conclusion** : la cible « facile au début, de plus en plus dur, derniers niveaux vraiment durs » est confirmée pour le pilote débutant (la référence de l'équilibrage) et pour l'extrémité de la courbe (13-15 durs ; niveau 1 simple pour tous). En revanche, la table n'est pas réglée pour un héros mythique qui utilise tous ses pouvoirs : pour lui, les niveaux 13 et 15 sont beaucoup plus durs que le 14. Si on veut une courbe monotone pour tous les héros, il faudra repasser les niveaux 13, 14 et 15 (et 6, 8, 9) avec ce second profil : ce n'est pas fait dans cette révision.

### 3.6 Correctif de commentaire (sans changement de jeu)

- Le commentaire au-dessus de `DIFFICULTY_TABLE` disait « pouvoirs de skin à partir du niveau 7 ». La table dit le contraire : la colonne « pouvoirs » vaut `false` au niveau 7 et `true` à partir du niveau 8. Le commentaire venait de l'ancienne formule et n'avait pas été relu quand la table a été réglée. Corrigé en « pouvoirs de personnage des bots à partir du niveau 8 (colonne « pouvoirs » = true au niveau 8 et après) ». L'ancien en-tête « Le niveau 1 est le seul réglé » était faux lui aussi depuis la table à 15 lignes : remplacé.
- **Aucune valeur de la table n'a changé.** Seuls des commentaires (`script.js`) et le numéro de révision des liens (`r=2` dans `index.html`) changent. Vérifié dans le vrai build : `script.js?v=275&r=2` chargé, commentaire présent, niveau 1 lancé (58 / 58 tâches), HUD affiché, 0 erreur console.

### 3.7 Rééquilibrage (révision 275-r3) : la fin reste dure pour un héros mythique

- **But** : en r2, le profil confirmé (Faucheur mythique : dash, 2 pouvoirs de personnage, Surcharge, Feu puis Eau puis Vent, cartes dégâts) gagnait 95,0 % au niveau 14 alors qu'il tombait à 3,3 % au niveau 13 et 1,7 % au niveau 15 ; les niveaux 6 (60,0 %), 8 (55,0 %) et 9 (48,3 %) formaient aussi des creux. Objectif : que 13, 14 et 15 restent vraiment durs pour ce héros, et regarder aussi 6, 8 et 9.
- **Calibration** : 20 graines 301-320, deux profils, mutation à chaud de `DIFFICULTY_LEVELS[niveau]` (botHpMult, botDmgMult, botCastMult, aggroMult), une page neuve par niveau. Détail : `tests/v275/mesure-rebalancee-v275-r3.json` (bloc `calibration_20_graines_301_320`).
- **Piège de mesure corrigé** : `buildTrailPoints()` construit les traînées de cristaux au premier niveau joué dans la page et ne les reconstruit plus ensuite ; mélanger deux niveaux dans la même page change donc les résultats (niveau 14 après le niveau 9 : 7 victoires au lieu de 2 sur 301-320 ; niveau 9 après les niveaux 6 et 8 : 13 au lieu de 15). Toutes les mesures r2 et r3 utilisent une page neuve par niveau : à table, graines et page égales, les issues sont identiques (niveau 14 confirmé, 301-320 : 3 essais dans la même page puis 2 rechargements = 2 victoires, mêmes issues ; préfixes 201-210 des niveaux 8 et 14 et 201-203 du niveau 6 retrouvés à l'identique).
- **Table finale r3 (seuls les niveaux 8 et 14 changent ; valeurs botHpMult / botDmgMult / botCastMult / aggroMult)** :
  - **Niveau 8** (Caverne de cristal) : 1,44 / 1,02 / 1,02 / 1,10 → **1,28 / 0,90 / 1,05 / 1,02** (adouci) ;
  - **Niveau 14** (Ciel d'orage) : 1,40 / 0,60 / 1,18 / 1,00 → **2,50 / 1,00 / 1,00 / 1,25** (durci : bots légendaires à 2,5 × PV, dégâts 1,00 au lieu de 0,60, aggro 1,25) ;
  - **Niveaux 6, 9, 13, 15** : inchangés (voir ci-dessous).
- **Niveaux examinés et laissés inchangés** :
  - **13 (Champignons géants)** : même très adouci (1,36 / 0,88 / 1,04 / 1,06 ou 1,24 / 0,80 / 1,08 / 1,00), le confirmé reste à 1-2 / 20 (5 à 10 %) et le débutant à 0-2 / 20 : la difficulté vient de la carte, pas des multiplicateurs. Déjà très dur en r2 (3,3 % confirmé, 1,7 % débutant) → inchangé.
  - **15 (Ville runique)** : déjà très dur (r2 : 1,7 % confirmé, 0 % débutant) → inchangé.
  - **9 (Observatoire)** : adoucir ne remonte pas le confirmé (75,0 % de base sur 301-320 ; 40 à 55 % avec des multiplicateurs plus faibles) et fait monter le débutant jusqu'à 35 % → inchangé. Sur 201-260 le confirmé reste à 48,3 % : creux de carte, pas de table.
  - **6 (Îles flottantes)** : candidat adouci (1,15 / 0,80 / 1,08 / 1,00) essayé à 60 graines (201-260) : confirmé 36 / 60 (60,0 %) comme avant, débutant 22 / 60 (36,7 %) contre 14 / 60 (23,3 %) → abandonné, inchangé.
  - **8 (Caverne de cristal)** : retenu ; sur 301-320, confirmé 9 / 20 → 16 / 20 (45,0 % → 80,0 %), débutant 0 / 20 → 2 / 20.
- **Nouvelle mesure r3 (60 graines 201-260, une page neuve par niveau, 1 800 parties, 0 erreur)** : niveaux 8 et 14 remesurés avec la table r3 ; autres niveaux repris de r2 (table inchangée, même harnais, mêmes graines). Harnais : `tests/v275/harnais-simulation-v275-r2.js` (601 lignes, inchangé) concaténé à `script.js` r3 dans une copie temporaire supprimée après mesure.

**Profil débutant (Paysan, sans dash ni pouvoir) — r3, 60 graines 201-260 par niveau**

| Niv. | 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9 | 10 | 11 | 12 | 13 | 14 | 15 |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| Victoires / 60 | 36 | 25 | 23 | 26 | 26 | 14 | 7 | **10** | 7 | 8 | 12 | 6 | 1 | **0** | 0 |
| Taux | 60,0 % | 41,7 % | 38,3 % | 43,3 % | 43,3 % | 23,3 % | 11,7 % | **16,7 %** | 11,7 % | 13,3 % | 20,0 % | 10,0 % | 1,7 % | **0 %** | 0 % |
| Présent à 120 s / 60 | 59 | 59 | 54 | 48 | 55 | 55 | 55 | **58** | 57 | 56 | 51 | 50 | 59 | **0** | 20 |

**Profil confirmé (Faucheur, dash + 2 pouvoirs + Surcharge) — r3, 60 graines 201-260 par niveau**

| Niv. | 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9 | 10 | 11 | 12 | 13 | 14 | 15 |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| Victoires / 60 | 60 | 57 | 49 | 58 | 56 | 36 | 52 | **42** | 29 | 55 | 55 | 42 | 2 | **9** | 1 |
| Taux | 100 % | 95,0 % | 81,7 % | 96,7 % | 93,3 % | 60,0 % | 86,7 % | **70,0 %** | 48,3 % | 91,7 % | 91,7 % | 70,0 % | 3,3 % | **15,0 %** | 1,7 % |
| Présent à 120 s / 60 | 59 | 60 | 60 | 60 | 58 | 60 | 60 | **60** | 59 | 59 | 59 | 57 | 60 | **22** | 46 |
| Durée moy. (s) | 174,4 | 277,7 | 401,7 | 232,3 | 240,0 | 303,4 | 267,7 | **325,9** | 416,9 | 240,4 | 218,4 | 430,2 | 251,9 | **115,0** | 198,9 |
| Dash / partie | 10,4 | 8,7 | 6,8 | 9,2 | 8,8 | 3,9 | 9,8 | **8,1** | 5,6 | 10,6 | 7,1 | 7,6 | 4,8 | **10,3** | 5,9 |
| Pouvoirs perso / partie | 13,1 | 15,1 | 19,2 | 14,3 | 14,5 | 13,8 | 15,9 | **16,6** | 19,4 | 15,3 | 14,0 | 19,9 | 12,9 | **9,5** | 10,6 |

Détail des deux niveaux modifiés (confirmé) : niveau 8, 42 / 60 (70,0 %), 60 / 60 présents à 120 s, 12,1 éliminations et 9,2 de niveau moyen, 200,7 PV à 120 s, 1,4 survivant moyen en fin de partie ; niveau 14, 9 / 60 (15,0 %), 22 / 60 présents à 120 s, 6,7 éliminations et 3,9 de niveau moyen, 75,1 PV à 120 s, 10,5 survivants moyens en fin de partie, Surcharge 0,0 (le niveau 10 n'est presque jamais atteint). Débutant au niveau 14 : 0 / 60, 0 / 60 présent à 120 s, 0,4 élimination, durée moyenne 38,1 s. Totaux r3 : débutant **201 / 900 (22,3 %)**, 736 / 900 présents à 120 s ; confirmé **603 / 900 (67,0 %)**, 839 / 900 présents à 120 s. Issues par graine : `tests/v275/mesure-rebalancee-v275-r3.json`.
- **Ce que le rééquilibrage change** :
  - **Fin de partie (13, 14, 15), confirmé** : 3,3 %, 95,0 %, 1,7 % (60 / 180 victoires, 33,3 %) → **3,3 %, 15,0 %, 1,7 % (12 / 180, 6,7 %)**, soit 168 défaites sur 180 pour un héros mythique équipé et joué par le profil le plus fort. Le niveau 14 passe de 57 / 60 à 9 / 60 victoires.
  - **Débutant** : 1,7 %, 1,7 %, 0 % → 1,7 %, 0 %, 0 % (1 / 180).
  - **Niveau 8** : confirmé 55,0 % → 70,0 % (+9 victoires), débutant 11,7 % → 16,7 % (+3) : le creux du niveau 8 est résorbé.
  - **Niveau 6** : inchangé (60,0 % confirmé, 23,3 % débutant) ; **niveau 9** : inchangé (48,3 % confirmé) ; **niveau 12** : inchangé (70,0 % confirmé). Ces creux viennent des cartes et bougent peu avec les multiplicateurs.
  - **À dire clairement** : pour le Faucheur, les niveaux 13 (3,3 %) et 15 (1,7 %) restent un peu plus durs que le 14 (15,0 %) ; les trois sont très durs (85 à 98 % de défaites). Les remettre exactement dans l'ordre 13 > 14 > 15 avec les seuls multiplicateurs n'a pas été possible : le niveau 13 reste bas même très adouci.
- **Limites** : pilotes simulés (pas un humain), 60 graines par niveau (±6 points) et calibration à 20 graines ; le niveau 14 mesuré à 15,0 % est un peu au-dessus de la cible (5 à 10 %) ; les candidats plus durs essayés sur 201-260 donnent 10,0 à 13,3 % (même marge).

### 3.8 Suppression des creux des niveaux 9 et 12 (révision 275-r4)

- **But** : en r3, le profil confirmé (Faucheur mythique : dash, 2 pouvoirs de personnage, Surcharge, Feu puis Eau puis Vent, cartes dégâts) tombait à **48,3 % au niveau 9** (29 / 60) et **70,0 % au niveau 12** (42 / 60), sous les niveaux 8 (70,0 %), 10 et 11 (91,7 %). Objectif : supprimer ces deux creux sans gonfler le taux du débutant.
- **Diagnostic du niveau 9 (carte Observatoire)** : la plateforme est de l'étage 1 mesure 10,4 m de large (`MR(40, 46, 64, 54)`) et la rampe 1→2 (base (2,6 ; 0), sommet (−17,6 ; 0), largeur 6,4) occupe presque toute cette largeur. Avec la marge d'évitement de la grille de navigation (0,55 m de chaque côté) il ne restait que 0,15 m de passage : le pilote ne pouvait pas contourner la rampe et restait bloqué à l'étage 1 (trace : `climb ramp:1`, alt 1, r ≈ 20, mort dans la brume vers 463-467 s). C'étaient 14 des 31 défaites du confirmé et 16 des 53 défaites du débutant sur 60. C'était donc un creux de carte, pas de table : adoucir la table en r3 ne remontait pas le confirmé et gonflait le débutant.
- **Correctif du niveau 9** : plateforme élargie de 10,4 à 13 m, `MR(40, 44, 64, 56)` dans `MAP_DEFS` (map `observatoire`). Rampes, portail et coffre inchangés (vérifié par `simDebug` : `observatoire-r1` base (2,6 ; 0), sommet (−17,6 ; 0), longueur 20,2, largeur 6,4 ; `observatoire-r0` et portail identiques). Couloir de 2,75 m de chaque côté de la rampe : le pilote monte à l'étage 2 et les duels / fins de brume se jouent normalement. **Table du niveau 9 inchangée** (1,08 / 0,68 / 1,18 / 0,94).
- **Diagnostic du niveau 12 (carte Ruines)** : sur 60 graines, le confirmé perd 17 parties : 7 duels de fin (t 504-572 s, dernier bot champion, zone de brume presque fermée, r 5-15 pour une brume de 8-21 m), 3 blocages sur la rampe 1→2 (vers 428 s) et 7 défaites précoces (35-199 s). Baisser les PV des bots seuls donne +2 victoires (1,32) ou rien (1,20, avec débutant gonflé) ; la cadence 1,30, l'XP des bots × 0,6 et l'aggro 0,85 ne donnent rien (ou font baisser les deux profils).
- **Correctif du niveau 12** : ligne 12 de `DIFFICULTY_TABLE` : **PV des bots 1,60 → 1,32** et **aggro 1,18 → 1,40** (dégâts 1,02 et cadence 0,92 inchangés). Les bots repèrent et attaquent de plus loin : le dernier bot vient au Faucheur au lieu de rester au bord de la zone, et le Faucheur gagne les duels de fin (52 / 60 au lieu de 42).
- **Essais au niveau 9** (60 graines 201-260, page neuve, débutant puis confirmé, sauf mention) : table r3 d'origine, 7 / 60 et 29 / 60 ; PV des bots 0,94 seul, 11 / 60 et 30 / 60 (rejeté) ; tables plus douces 0,96 / 0,60 / 1,20 / 0,88 puis 0,90 / 0,55 / 1,24 / 0,84 puis 0,88 / … puis 0,80 / … et bots sans pouvoirs, en 20 graines 201-220 en page partagée (protocole non fiable : 1 à 9 / 20 débutant, 8 à 13 / 20 confirmé, rejeté) ; XP des bots × 0,6 (colonne `botXpMult` essayée puis retirée du code), 6 / 60 et 26 / 60 (rejeté) ; carte élargie + aggro 1,25, 11 / 60 et 44 / 60 (rejeté : +2 débutant pour +1 confirmé) ; **carte élargie, table r3 : 9 / 60 (15,0 %) et 43 / 60 (71,7 %) — retenu**.
- **Essais au niveau 12** (même protocole) : table r3 d'origine, 6 / 60 et 42 / 60 ; PV des bots 1,32 seul, 6 / 60 et 44 / 60 (gardé comme base, insuffisant) ; PV 1,20, 10 / 60 et 41 / 60 (rejeté) ; cadence des bots 1,30, 9 / 60 et 36 / 60 (rejeté) ; XP des bots × 0,6, 7 / 60 et 42 / 60 (rejeté) ; aggro 0,85, 3 / 60 et 38 / 60 (rejeté) ; **PV 1,32 + aggro 1,40 : 7 / 60 (11,7 %) et 52 / 60 (86,7 %) — retenu**. Calibration à 20 graines 301-320 en page partagée (PV 1,44, dégâts 0,96, cadence 0,94, aggro 1,14 : 5 / 20 et 18 / 20 contre 12 / 20 de base) non retenue (bruit et page partagée).
- **Table finale r4** : une seule ligne de `DIFFICULTY_TABLE` change par rapport à r3, le niveau 12 : 1,60 / 1,02 / 0,92 / 1,18 → **1,32 / 1,02 / 0,92 / 1,40**. Les 14 autres lignes sont celles de r3. Côté carte, seule la plateforme est de l'étage 1 de l'Observatoire change.
- **Mesure r4** (60 graines 201-260, une page neuve par niveau, deux profils, 1 800 parties, 0 erreur) : niveaux 9 et 12 remesurés, chacun deux fois (essai de sélection puis mesure officielle) avec des issues identiques graine par graine ; les 13 autres niveaux sont repris de r3 (table inchangée ; préfixes r3 retrouvés à l'identique : niveau 1 sur 6 graines, niveau 8 sur 14, niveau 14 sur 15, les deux profils). Harnais : `tests/v275/harnais-simulation-v275-r2.js` (601 lignes, inchangé) concaténé à `script.js` r4 dans une copie temporaire supprimée après mesure. Détail : `tests/v275/mesure-rebalancee-v275-r4.json`.

**Profil débutant (Paysan, sans dash ni pouvoir) — r4, 60 graines 201-260 par niveau**

| Niv. | 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9 | 10 | 11 | 12 | 13 | 14 | 15 |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| Victoires / 60 | 36 | 25 | 23 | 26 | 26 | 14 | 7 | 10 | **9** | 8 | 12 | **7** | 1 | 0 | 0 |
| Taux | 60,0 % | 41,7 % | 38,3 % | 43,3 % | 43,3 % | 23,3 % | 11,7 % | 16,7 % | **15,0 %** | 13,3 % | 20,0 % | **11,7 %** | 1,7 % | 0 % | 0 % |
| Présent à 120 s / 60 | 59 | 59 | 54 | 48 | 55 | 55 | 55 | 58 | **55** | 56 | 51 | **53** | 59 | 0 | 20 |

**Profil confirmé (Faucheur, dash + 2 pouvoirs + Surcharge) — r4, 60 graines 201-260 par niveau**

| Niv. | 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9 | 10 | 11 | 12 | 13 | 14 | 15 |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| Victoires / 60 | 60 | 57 | 49 | 58 | 56 | 36 | 52 | 42 | **43** | 55 | 55 | **52** | 2 | 9 | 1 |
| Taux | 100 % | 95,0 % | 81,7 % | 96,7 % | 93,3 % | 60,0 % | 86,7 % | 70,0 % | **71,7 %** | 91,7 % | 91,7 % | **86,7 %** | 3,3 % | 15,0 % | 1,7 % |
| Présent à 120 s / 60 | 59 | 60 | 60 | 60 | 58 | 60 | 60 | 60 | **59** | 59 | 59 | **58** | 60 | 22 | 46 |

Détail des deux niveaux modifiés : confirmé au niveau 9, 43 / 60 (71,7 %), 59 / 60 présents à 120 s, 13,8 éliminations, 10,1 de niveau moyen, 214,5 PV à 120 s, 1,1 survivant moyen, dash 7,2, pouvoirs de personnage 18,9, Surcharge 0,2 ; confirmé au niveau 12, 52 / 60 (86,7 %), 58 / 60 présents à 120 s, 10,3 éliminations, 9,5 de niveau moyen, 179,9 PV à 120 s, 1,2 survivant moyen, dash 6,7, pouvoirs de personnage 19,3, Surcharge 0,0 ; débutant au niveau 9, 9 / 60 (15,0 %), 55 / 60 présents à 120 s, 8,9 éliminations, durée moyenne 222,5 s ; débutant au niveau 12, 7 / 60 (11,7 %), 53 / 60 présents à 120 s, 6,8 éliminations, durée moyenne 247,6 s. Totaux r4 : débutant **204 / 900 (22,7 %)**, 737 / 900 présents à 120 s ; confirmé **627 / 900 (69,7 %)**, 840 / 900 présents à 120 s. Issues par graine : `tests/v275/mesure-rebalancee-v275-r4.json`.
- **Ce que r4 change** :
  - **Niveau 9, confirmé** : 48,3 % → **71,7 %** (+14 victoires) ; il rejoint le niveau 8 (70,0 %) ; le débutant passe de 11,7 % à 15,0 % (+2 victoires).
  - **Niveau 12, confirmé** : 70,0 % → **86,7 %** (+10 victoires), proche des niveaux 10 et 11 (91,7 %) ; le débutant passe de 10,0 % à 11,7 % (+1 victoire).
  - **Débutant** : +3 victoires sur 900 au total (201 → 204, 22,3 % → 22,7 %), soit moins d'une demi-point de pourcentage : dans le bruit de ±6 points par niveau (±1 à 2 victoires sur 60).
  - **Inchangé** : la fin 13-15 pour le Faucheur (3,3 %, 15,0 %, 1,7 %) et le creux du niveau 6 (60,0 %).
- **Limites** : pilotes simulés (pas un humain), 60 graines par niveau (±6 points), essais de calibration à 20 graines en page partagée non fiables ; la cause exacte du blocage de la rampe 1→2 du niveau 12 (3 parties sur 60) n'est pas corrigée ; les 13 autres niveaux ne sont pas remesurés (préfixes vérifiés).

## 4. Écran de chargement

- L'écran `#loading-screen` (kicker, nom du niveau `#loading-level`, barre `#loading-bar` / `#loading-fill`, étape `#loading-text`, pourcentage `#loading-pct`, tag « Textures · décors · sons ») s'affiche **avant le menu, avant chaque partie et avant le didacticiel**. La partie n'est lancée que quand toutes les tâches sont chargées : `loadingReport.match.tasks === loadingReport.match.loaded`, puis l'écran passe en `is-hidden`.
- **Renforcé en v275** : durée d'affichage minimale de 1 000 ms (l'écran reste lisible même si le cache est chaud), compteur de tâches réel `(n / total)` dans l'étape, préchargement effectif des textures, décors et sons de la carte, rapport `window.__loadAudit.match { tasks, loaded, durationMs, done }`.
- **Mesuré dans le vrai build (844×390)** :
  - menu : 75 assets, 455 ms, `missing []` ;
  - niveau 1 : écran affiché 1,49 s, **58 / 58 tâches** ; lu à 47 % : « Niveau 1 / 15 — Arène des Trois Cimes », « Terrain et décors de l’arène (28/58) » ; capture `chargement-niveau-1.png` prise à 96 % : nom du niveau, barre remplie, « Sons (WebAudio) (58/58) » ;
  - niveau 2 (Désert des dunes) : **27 / 27 tâches**, 1 254 ms, écran visible 1,64 s ;
  - niveau 15 (Ville runique) : **27 / 27 tâches**, 495 ms, écran visible 1,12 s.
- En simulation, les 15 niveaux passent par le même chargement sans erreur.

## 5. Tests réels (844×390, tactile simulé)

- **Méthode** : Chromium cloud (Playwright), `index.html?touch=1&v=275r1` sans crochet pour le HUD, le chargement, les attaques, le multi-touch et les pouvoirs du Faucheur ; touchers réels CDP `Input.dispatchTouchEvent` (un ou deux doigts). Ce n'est pas un vrai téléphone.
- **Parcours vérifiés** : menu → JOUER → choix du niveau → écran de chargement → partie (niveaux 1, 2, 15) → pause → quitter ; HUD avec XP partielle ; tir maintenu en movement ; pouvoirs du Faucheur ; Surcharge verrouillée ; Paramètres ; collection.
- **Pouvoirs en partie (Faucheur, vrai build, sans injection)** :
  - *Invocation de zombies* (toucher `#btn-cpower-1`) : 3 zombies 3D apparaissent autour du joueur, toast « Faucheur : 3 zombies invoqués ! », rechargement de 30 s enclenché (affiché 29 puis 28) — `pouvoir-zombies.png` ;
  - *Faux céleste* (toucher `#btn-cpower-2`) : toast « Faux céleste ! », rechargement de 16 s enclenché (affiché 15-16) ; un second appui immédiat est bloqué avec « Faux céleste : encore 16 s. » — `pouvoir-faux-celeste.png` ;
  - *Surcharge verrouillée* au niveau 0 : le toucher de `#btn-power` affiche « Surcharge : débloquée en atteignant le niveau 10. ».
- **Surcharge en partie** : testée sur une **page de test temporaire** (copie de `script.js` avec accès au niveau du joueur, supprimée après le test, comme la page de capture de v274) car le niveau 10 ne s'atteint pas en quelques secondes de test. XP injectée jusqu'au niveau 12 → toast « Surcharge élémentaire débloquée : touche E ou bouton Surcharge ! », bouton « Prêt · E » (`surcharge-debloquee.png`) ; toucher réel du bouton Surcharge → « 3 tirs », toast « Surcharge élémentaire ! Vos 3 prochains tirs sont dévastateurs. » (`surcharge-active.png`, charges = 3) ; toucher réel d'ATTAQUE → **gros projectile doré** visible, compteur « 2 tirs », charges 3 → 2 (`surcharge-tir.png`). Les appuis, le tir et les compteurs sont réels ; seul le gain d'XP est injecté.
- **Console** : **0 `console.error`, 0 `console.warn`, 0 exception** sur toutes les sessions du vrai build et de la page de test.

## 6. Non-régression

- **Paramètres** : « Version officielle v256 · Build v275 » (`parametres-build-v275.png`).
- **Menu personnage fixe** : Faucheur (Mythique) de face, centré, 430 × 379 px, avec passif et 2 pouvoirs listés (`menu-v275.png`).
- **Héros** : 25 cartes dans la collection, raretés Commun / Rare / Épique / Légendaire / Mythique, aucun libellé « Peu commun » (`collection-25-heros.png`).
- **Niveaux** : 15 (les 15 cartes sont débloquées sur le profil de test).
- **Coffres** : code des coffres non modifié ; constantes relues dans `script.js` : 120 pièces → 70 / 25 / 4 / 0,9 / 0,1 % ; 300 pièces → 35 / 40 / 20 / 4,5 / 0,5 % ; 600 pièces → 10 / 30 / 40 / 18 / 2 % (Mythique sans doublon). Les 30 000 tirages par coffre de v274 n'ont pas été rejoués en v275.
- **Personnages 3D, 15 niveaux, raretés, monnaie, 25 héros** : inchangés (le code des modèles 3D et des cartes n'a pas été touché).

## 7. Limites

- Tests faits en **tactile simulé** (Chromium cloud, 844×390), pas sur un vrai téléphone ; les performances sur mobile réel ne sont pas mesurées ici.
- L'équilibrage est mesuré avec **deux pilotes simulés** (Paysan débutant sans dash ni pouvoir ; Faucheur mythique avec dash, 2 pouvoirs de personnage et Surcharge), 20 graines par niveau pour la mesure de référence, puis 60 graines par niveau (201-260) pour les mesures r2, r3 et r4, une page neuve par niveau ; il ne dit rien des 25 héros joués par un humain. La variance est élevée (±6 points par niveau sur 60 parties, ±1 à 2 victoires sur 20). En r4, seuls les niveaux 9 et 12 sont remesurés (les 13 autres sont repris de r3, préfixes vérifiés identiques) ; les essais à 20 graines en page partagée ne sont pas fiables.
- Le test Surcharge utilise une **XP injectée** pour atteindre le niveau 12 ; les pouvoirs du Faucheur, eux, ont été testés sans aucune injection.
- Les preuves sont des captures 844×390 ; les effets les plus brefs (impact) sont visibles sur les images choisies mais restent fugaces en jeu.

## 8. Fichiers et preuves

- **Code (r4)** : `index.html` (459 lignes, sha256 `cb5b160a…`), `script.js` (12 440 lignes, `983603b6…`), `style.css` (4 189 lignes, `4582ad27…`, inchangé depuis r1). `chargement.webp`, `assets/` (371 fichiers dont 20 Nexus) et `vendor/` inchangés. En r4 : la ligne 12 de `DIFFICULTY_TABLE` (PV 1,32, aggro 1,40), le commentaire de la table, la plateforme est de l'étage 1 de la carte `observatoire` (`MR(40, 44, 64, 56)`) avec un commentaire, et les liens `r=4` dans `index.html`. Aucune autre ligne du jeu ne change.
- **Code (r3)** : `index.html` `f599aa77…`, `script.js` `6d12bdfa…` (12 438 lignes). En r3 : seules les lignes des niveaux 8 et 14 de `DIFFICULTY_TABLE`, le commentaire de la table et les liens `r=3` dans `index.html` changent.
- **Code (r2)** : `index.html` `4ad4c0fd…`, `script.js` `104436d8…` (12 437 lignes). En r1 : `index.html` `ac6477e2…`, `script.js` `b48a84e0…` (12 435 lignes).
- **Preuves (`tests/v275/`)** : 20 fichiers — 14 captures PNG 844×390 (`chargement-niveau-1.png`, `hud-v275.png`, `attaque-depart.png`, `attaque-en-vol.png`, `attaque-impact.png`, `pouvoir-zombies.png`, `pouvoir-faux-celeste.png`, `surcharge-debloquee.png`, `surcharge-active.png`, `surcharge-tir.png`, `menu-v275.png`, `parametres-build-v275.png`, `collection-25-heros.png`, `niveau-9-observatoire-r4.png` : vrai build `?v=275r4`, niveau 9 lancé, HUD 114 / 114), `verifications-v275.json`, `harnais-simulation-v275.js` (561 lignes, mesure de référence 20 graines), `harnais-simulation-v275-r2.js` (601 lignes, second profil), `mesure-etendue-v275-r2.json` (60 graines × 15 niveaux × 2 profils, issues par graine), `mesure-rebalancee-v275-r3.json` (table r3, calibration 301-320, mesure r3, comparaison r2 → r3), `mesure-rebalancee-v275-r4.json` (table r4, essais niveaux 9 et 12, diagnostic, mesure r4 60 graines × 2 profils, comparaison r3 → r4).
- **Rapport** : ce fichier. **README** : mis à jour (v275).
- Aucun fichier temporaire `_v275_*` ou `_m275*` laissé dans le dossier.

## 9. Publication et vérification en ligne

- **GitHub** : branche `v275`.
  - **Code + preuves r4** : commit `c520f9aba1acc500d23c3cdb347f4c03a151ae83` (« v275-r4 : Faucheur niveaux 9 et 12 — carte Observatoire élargie autour de la rampe 1→2 (48 % -> 72 %), niveau 12 PV bots 1,32 et aggro 1,40 (70 % -> 87 %), mesure 60 graines deux profils », auteur `Runefall G`). Vérifié par l'API : `git/ref/heads/v275` → ce commit → arbre récursif (non tronqué, 534 entrées) comparé à `git ls-tree -r HEAD` : **504 / 504 blobs identiques, 0 différence**. Fichiers ajoutés : `tests/v275/mesure-rebalancee-v275-r4.json` et `tests/v275/niveau-9-observatoire-r4.png` ; modifiés : `index.html`, `script.js`.
  - **Documentation r4** : commit « v275-r4 : rapport, README et vérifications (creux 9 et 12 résorbés, build itch.io #2939648) » (empreinte dans l'historique de la branche `v275`) ; arbre vérifié de la même façon : **504 / 504 blobs identiques** (seuls des fichiers existants sont modifiés).
  - **Code + preuves r3** : commit `81a982e615e760c817b08edd81c9399ad7d98123` (« v275-r3 : niveau 8 adouci, niveau 14 durci (Faucheur 95 % -> 15 %), mesure 60 graines deux profils », auteur `Runefall G`). Vérifié par l'API : `git/ref/heads/v275` → ce commit → arbre récursif (non tronqué) comparé à `git ls-tree -r HEAD` : **502 / 502 blobs identiques, 0 différence**.
  - **Documentation r3** : commit « v275-r3 : rapport, README et vérifications » (empreinte dans l'historique de la branche `v275`) ; arbre vérifié de la même façon : **502 / 502 blobs identiques** (seuls des fichiers existants sont modifiés).
  - **Code + preuves r2** : commit `916ea550af815068aafc50fb95782fed13574806` (« v275-r2 : commentaire de DIFFICULTY_TABLE corrigé (pouvoirs au niveau 8) et mesure étendue », auteur `Runefall G`). Vérifié par l'API : `git/ref/heads/v275` → ce commit → arbre récursif (non tronqué) comparé à `git ls-tree -r HEAD` : **501 / 501 blobs identiques, 0 différence**.
  - **Documentation r2** : commit « v275-r2 : rapport, README et vérifications » (empreinte dans l'historique de la branche `v275`) ; arbre vérifié de la même façon : **501 / 501 blobs identiques** (seuls des fichiers existants sont modifiés).
  - **r1** : commit de code + preuves `1c32d72` (497 / 497 blobs), documentation `33b1107` (499 / 499), correction `9d9cf7d` (499 / 499).
- **itch.io (test)** : `butler push /tmp/itch-v275-stage hiyod02/runefall-arena-3d:html5 --userversion 275-r4` (log `/tmp/butler-push-275-r4.log`) → build **`#2939648`** (précédent `#2938351` = 275-r3), canal `html5`, version `275-r4`, 376 fichiers (`index.html`, `script.js`, `style.css`, `chargement.webp`, `assets/`, `vendor/`), 99,83 % réemployé. Build en ligne téléchargé par `butler fetch hiyod02/runefall-arena-3d:html5 /tmp/itch-v275-fetched-r4` (log `/tmp/butler-fetch-275-r4.log`) après la fin du traitement et comparé par SHA-256 au staging : **376 / 376 fichiers identiques, 0 différence** (`index.html` `cb5b160a…`, `script.js` `983603b6…`, `style.css` `4582ad27…`, `chargement.webp` `0134d5b1…`). Rien d'autre n'a été publié en public : seules les révisions de test `275-r1` à `275-r4` ont été poussées sur le canal `html5`.
- **itch.io r3** : `butler push /tmp/itch-v275-stage hiyod02/runefall-arena-3d:html5 --userversion 275-r3` (log `/tmp/butler-push-275-r3.log`) → build **`#2938351`** (précédent `#2937525` = 275-r2), canal `html5`, version `275-r3`, 376 fichiers (`index.html`, `script.js`, `style.css`, `chargement.webp`, `assets/`, `vendor/`). Build en ligne téléchargé par `butler fetch hiyod02/runefall-arena-3d:html5 /tmp/itch-v275-fetched-r3` (log `/tmp/butler-fetch-275-r3.log`) et comparé par SHA-256 au staging : **376 / 376 fichiers identiques, 0 différence** (`index.html` `f599aa77…`, `script.js` `6d12bdfa…`, `style.css` `4582ad27…`, `chargement.webp` `0134d5b1…`). Rien d'autre n'a été publié en public : seules les révisions de test `275-r1`, `275-r2` et `275-r3` ont été poussées sur le canal `html5`.
- **itch.io r2** : `butler push /tmp/itch-v275-stage hiyod02/runefall-arena-3d:html5 --userversion 275-r2` (log `/tmp/butler-push-275-r2.log`) → build **`#2937525`** (précédent `#2936822` = 275-r1), canal `html5`, version `275-r2`, 376 fichiers, 99,83 % réemployé. Build en ligne téléchargé par `butler fetch hiyod02/runefall-arena-3d:html5 /tmp/itch-v275-fetched` (log `/tmp/butler-fetch-275-r2.log`) et comparé par SHA-256 au staging : **376 / 376 fichiers identiques, 0 différence** (`index.html` `4ad4c0fd…`, `script.js` `104436d8…`, `style.css` `4582ad27…`, `chargement.webp` `0134d5b1…`). Rien d'autre n'a été publié en public : seules les révisions de test `275-r1` et `275-r2` ont été poussées sur le canal `html5`.
  - **r1** : `butler push ... --userversion 275-r1` (log `/tmp/butler-push-275.log`) → build `#2936822` (précédent `#2934074` = 274-r2), 376 fichiers, `butler fetch` + SHA-256 : 376 / 376 identiques.
