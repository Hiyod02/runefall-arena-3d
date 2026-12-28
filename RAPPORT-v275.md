# Rapport v275 — Runefall Arena 3D : HUD lisible, attaque visible, équilibrage par niveau mesuré, chargement

- **Date** : 28 décembre 2026
- **Build** : `v275` (`GAME_BUILD = 'v275'`, liens `style.css?v=275&r=1` / `script.js?v=275&r=1`, affichage `Build v275`) — révision publiée `275-r1`
- **Version officielle** : `v256` (inchangée)
- **Base** : v274 révision `274-r2` (commit `6c2a6c3`, itch.io build `#2934074`, GitHub branche `v274`)
- **État** : terminé, vérifié et publié en révision `275-r1` (GitHub branche `v275`, commit de code + preuves `1c32d72` ; itch.io `275-r1`, build `#2936822`) — voir section 9.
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
- **Limites de la mesure** : un seul pilote (Paysan, sans dash ni pouvoir, débutant simulé), 20 graines par niveau, pas de vraie personne ni de vrai téléphone. La variance est élevée : le niveau 2 a donné 13/20, puis 5/20, puis 10/20 pour de petits changements de multiplicateurs ; le niveau 9 a donné 3/20, 0/20, puis 3/20. Un écart de ±1 à 2 victoires (5 à 10 points) est du bruit. Le petit palier à 15 % du niveau 9 après 10 % aux niveaux 6-8 est dans ce bruit. Les chiffres ci-dessus sont ceux de la table finale sur ces graines précises ; une autre série de graines les décalerait.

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
- L'équilibrage est mesuré avec **un seul pilote débutant simulé** (Paysan, sans dash ni pouvoir) sur 20 graines par niveau ; il ne dit rien des 25 héros joués par un humain. La variance est élevée (±1 à 2 victoires sur 20).
- Le test Surcharge utilise une **XP injectée** pour atteindre le niveau 12 ; les pouvoirs du Faucheur, eux, ont été testés sans aucune injection.
- Les preuves sont des captures 844×390 ; les effets les plus brefs (impact) sont visibles sur les images choisies mais restent fugaces en jeu.

## 8. Fichiers et preuves

- **Code** : `index.html` (459 lignes, sha256 `ac6477e2…`), `script.js` (12 435 lignes, `b48a84e0…`), `style.css` (4 189 lignes, `4582ad27…`). `chargement.webp`, `assets/` (371 fichiers dont 20 Nexus) et `vendor/` inchangés.
- **Preuves (`tests/v275/`)** : 13 captures PNG 844×390 (`chargement-niveau-1.png`, `hud-v275.png`, `attaque-depart.png`, `attaque-en-vol.png`, `attaque-impact.png`, `pouvoir-zombies.png`, `pouvoir-faux-celeste.png`, `surcharge-debloquee.png`, `surcharge-active.png`, `surcharge-tir.png`, `menu-v275.png`, `parametres-build-v275.png`, `collection-25-heros.png`), `verifications-v275.json`, `harnais-simulation-v275.js` (hors du jeu, pour rejouer les mesures).
- **Rapport** : ce fichier. **README** : mis à jour (v275).
- Aucun fichier temporaire `_v275_*` laissé dans le dossier.

## 9. Publication et vérification en ligne

- **GitHub** : branche `v275`, commit de code + preuves `1c32d723af32207e28ed5566127f8528070a9a8e` (« v275 : HUD lisible, attaque visible, équilibrage par niveau mesuré, écran de chargement », auteur `Runefall G`). Vérifié par l'API : `git/ref/heads/v275` → ce commit → arbre récursif (non tronqué) comparé à `git ls-tree -r HEAD` : **497 / 497 blobs identiques, 0 différence**. Commit de documentation `33b1107f27ced65e6195f2a51b3687b57d33944d`, arbre vérifié de la même façon : **499 / 499 blobs identiques**. Un petit commit de correction des chiffres de documentation suit (même arbre de 499 blobs, vérifié identique).
- **itch.io (test)** : `butler push /tmp/itch-v275-stage hiyod02/runefall-arena-3d:html5 --userversion 275-r1` (log `/tmp/butler-push-275.log`) → build **`#2936822`** (précédent `#2934074` = 274-r2), canal `html5`, version `275-r1`, 376 fichiers, 99,50 % réemployé. Build en ligne téléchargé par `butler fetch hiyod02/runefall-arena-3d:html5 /tmp/itch-v275-fetched` (log `/tmp/butler-fetch-275.log`) et comparé par SHA-256 au staging : **376 / 376 fichiers identiques, 0 différence** (`index.html`, `script.js`, `style.css` et `chargement.webp` identiques aux fichiers locaux). Rien d'autre n'a été publié en public : seule la révision de test `275-r1` a été poussée sur le canal `html5`.
