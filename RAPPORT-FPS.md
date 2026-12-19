# Runefall Arena 3D — Rapport court v150 (refonte session 1 : combat juste, éléments Feu / Eau / Vent)

Date : 19 décembre 2026. Version locale : refonte **v150** (`index.html` pointe `style.css?v=155` et `script.js?v=155`, numéro anti-cache). La map en étages à 3 altitudes est conservée. **Rien n'a été publié ni poussé** (ni GitHub, ni itch.io, ni zip régénéré). Aucun argent réel, aucun service tiers.

## 1. Sauvegarde

- `backups/v149/` : copie intacte avant la refonte (`index.html`, `style.css`, `script.js`, `README.md`, `RAPPORT-FPS.md`, `chargement.webp`, `vendor/`).
- `runefall-arena-3d-v149-sauvegarde.zip` : archive de la v149 (1 072 792 octets).
- sha1 de `backups/v149/script.js` : `133269c4eb8c1d66e6e3b0463a7f533322ad3156` ; `backups/v149/style.css` : `b2928917f6d1f64ad04aa8b9af1e21d0143b496d` ; `backups/v149/index.html` : `a475b71e259efe10042d8f97e2381be9d3ed3423`.

## 2. Fichiers modifiés / ajoutés / supprimés

- `script.js` (6 744 lignes, réécrit en grande partie) : éléments et 6 combinaisons, Surcharge, cartes de niveau sans pause, XP joueur, bots (grâce, ciblage, dégâts par altitude, télégraphes, effets dans le temps), HUD, API de test `window.__runefall` (`freezeAI` ajouté). sha1 `c3237a3fe01d3d62b44abd6eef90654d80f79c2c`.
- `style.css` (2 046 lignes) : bloc refonte ajouté en fin (HUD allégé, cartes, éléments, flèche de dégâts, nameplates, écrans tactiles, chiffres de dégâts agrandis). sha1 `44cdd645bf41c37b12a3eee61345608825a04e06`.
- `index.html` : liens `?v=155`, conteneurs HUD/menu v150 (minimap retirée, pas de kills/dernier coup, menu 3 éléments + 6 combinaisons).
- `tests/sim.js` (302 lignes) : harnais de simulation réécrit pour la refonte (3 profils, PRNG mulberry32 à graine fixe, dt 1/30).
- `README.md`, `RAPPORT-FPS.md` (ce rapport).
- `captures/v150-*.png` : 13 captures (liste au § 5).
- Supprimés : `_patch_combat.py`, `_patch_events.py`, `_patch_hud.py`, `_refonte.css` (fichiers de travail temporaires).
- Non modifiés : `vendor/three.module.min.js`, `chargement.webp`, `FICHE-ITCH.md`, `runefall-arena-3d-v3.2.zip`, anciennes sauvegardes.

## 3. Points demandés — fait ou non, avec preuve

### 3.1 HUD allégé — fait
- Minimap supprimée : `ui.minimap = false` (absente du DOM) ; capture `v150-hud.png`.
- Il ne reste à l'écran que : vie, XP et niveau (panneau haut gauche) ; vivants, temps, altitude, brume (bandeau haut) ; objectif actuel avec distance (pastille « Cristaux ×1 · 12 m ») ; dash ; 2 éléments équipés + nom de la combinaison + recharge ; bouton Surcharge (niveau requis / prêt).
- Retirés : boussole, fil des éliminations, dernier coup, badge de zone, grand bandeau de brume permanent (le bandeau rouge ne s'affiche plus que « Hors zone sûre »).
- Vérifié aussi en 844×390 tactile (`?touch=1`, `body.touch-ui`) : le bandeau haut a été décalé à droite du panneau joueur (plus de chevauchement : panneau 50–264 px, bandeau 272–702 px). Captures `v150-mobile.png`, `v150-mobile-cartes.png`.

### 3.2 Bots justes avant d'être forts — fait
- **Grâce de spawn 15 s** : `SPAWN_GRACE = 15`, joueur ignoré par les bots et dégâts bots → joueur nuls avant 15 s. Mesuré : `graceDamage = 0` sur les 36 parties simulées (12 graines × 3 profils).
- **Bots entre eux, joueur seulement à vue** : ligne de vue réelle (`hasLineOfSight`), portée de vue ; à l'altitude 0 le joueur n'est vu qu'à 80 % de cette portée ; quand un autre bot est visible, il est préféré 62 % du temps.
- **Un seul bot cible le joueur à l'altitude 0** : `PLAYER_TARGET_CAP = [1, 2, 2]` ; une cible d'un autre étage est relâchée dès la frame suivante après un changement d'altitude. Mesuré sur le profil actif : `onPlayerAlt0Max = 1` (11 graines) ou 0 (1 graine), jamais 2 ; tous étages : max 2. Idem profil passif : 1 sur 12/12.
- **Télégraphe 0,8 s au sol avant toute zone de dégâts** : `TELEGRAPH_T = 0.8` pour Boule explosive, Vapeur brûlante, Tornade de feu, et tirs de bots. Capture `v150-telegraphe.png` (anneau orange au sol autour de Milo, avant explosion).
- **Effets dans le temps** : une seule brûlure par entité (jamais cumulable), puissance qui décroît avec le temps, s'arrête net si la source meurt, change d'altitude ou s'éloigne de plus de 26 m ; ralentissement temporaire (Jet torrentiel 40 % / 1,5 s) puis retour à la vitesse normale. Gel des bots : 1,1 s max puis immunité 2,2 s ; le joueur n'est jamais bloqué par le gel (ralenti seulement).
- **DPS de contact ÷ ~3 à l'altitude 0** : facteur `BOT_DMG_ALT = [0,42 ; 0,72 ; 1,05]` (contre 1,35 en v149, soit ÷3,2 à l'altitude 0), croissant avec l'altitude du bot.
- **Nom + barre de vie à mi-distance** : nameplates agrandis (nom 13 px gras, barre 76×8 px), visibles sur toutes les captures de combat.
- **Flèche directionnelle franche** : triangle rouge 52×48 px (`#dmg-arcs`) pointé vers la source, + chiffre et libellé source. Capture `v150-degats-direction.png` (attaqué par Milo : flèche rouge vers lui, « Milo · Boule explosive −8 », vie 135 → 127, flash rouge).
- **Mesures (voir § 4)** : prudent actif 12/12 survivent à 260 s ; immobile décède entre 71,6 s et 117 s (médiane 115 s), dont 2 seuls par un bot.

### 3.3 Éléments Feu / Eau / Vent, 2 emplacements, 6 combinaisons — fait
- 2 emplacements dès le départ (`Feu + Feu`), choix de l'ordre avec **R** (emplacement 1) et **F** (emplacement 2) au clavier, boutons tactiles pour chaque emplacement ; l'ordre des deux emplacements ne change pas la combinaison (Feu+Eau = Eau+Feu).
- 6 combinaisons, couleurs, effets et retours sonores distincts (`COMBOS`) :
  - Feu+Feu **Boule explosive** : bombe, télégraphe 0,8 s, explosion de zone 3,2 m. Test réel : 22 dégâts.
  - Eau+Eau **Jet torrentiel** : cône court, repousse et ralentit. Test réel : 10 dégâts, recul 2,85 m, ralenti 0,87 s restant.
  - Vent+Vent **Lame de vent** : projectile rapide (46 m/s, 24 m) perforant. Test réel : 12 dégâts.
  - Feu+Eau **Vapeur brûlante** : nuage 3 m / 2,2 s, dégâts répétés + aveuglement 1,5 s. Test réel : 18 dégâts, aveuglement 1,35 s restant.
  - Feu+Vent **Tornade de feu** : tornade mobile 2,6 s. Test réel : 14 dégâts.
  - Eau+Vent **Éclats de glace** : éventail de 3 éclats, gel 1,1 s. Test réel : 23 dégâts, gel 1,08 s restant.
- **Toasts** : « Nouvelle combinaison : Feu + Eau — Vapeur brûlante ! … » (toast or) vérifié dans le DOM au premier choix par la touche R ; toast simple pour une combinaison déjà connue.
- **Captures des 6 combinaisons en action** : `v150-combo-feu-feu.png`, `v150-combo-eau-eau.png`, `v150-combo-vent-vent.png`, `v150-combo-feu-eau.png`, `v150-combo-feu-vent.png`, `v150-combo-eau-vent.png`.
- **Chiffres de dégâts lisibles** : chiffres ennemis agrandis (21 px, 27 px en critique, crème sur ombre portée), chiffres reçus 19 px avec libellé source (`-25`, `-22`, `-22`… visibles sur les captures).
- **Les bots utilisent aussi les éléments** : chaque bot a sa combinaison (observation : Milo Boule explosive, Nina Lame de vent, Tao Jet torrentiel, Gaspard Vapeur brûlante…) et lance les mêmes zones télégraphiées ; l'IA adverse a été mesurée en simulation (les bots s'entretuent et blessent le joueur immobile).
- Bugs corrigés pendant la session : la table des paires utilisait la clé « eau+feu » au lieu de « feu+eau » (Feu+Eau lançait Boule explosive) ; l'aveuglement de la Vapeur brûlante n'était appliqué qu'une frame sur ~22 (déplacé dans le tick de dégâts).
- Surcharge : proposée à coup sûr dès le niveau 5 tant qu'elle n'est pas prise (12/12 des parties actives l'ont choisie) ; `R.usePower()` → 3 charges chargées, recharge 18 s, tir chargé à 55 dégâts (vérifié au navigateur en début de session).

### 3.4 Niveaux sans pause, 3 cartes en bas — fait
- À chaque niveau : 3 cartes en bas au centre avec animation d'apparition (`lcRise`, `lcCardIn`), le combat continue (`state = 'playing'` pendant l'offre), choix au clic, au tap ou aux touches **1 / 2 / 3**. Test clavier réel : touche 1 → carte appliquée, cartes fermées, `pending = 0`, niveau conservé, état toujours `'playing'`.
- Contenu : pouvoirs élémentaires (« Geyser », « Rafale », « Givre profond », « Écho élémentaire », « Grand tourbillon », « Brouillard aveuglant », « Braise rampante », « Flux maîtrisé »), bonus de survie ou de mobilité (« Bouclier d'écume », « Source vive », « Second souffle ») et pouvoir majeur « Surcharge élémentaire ». Vus en capture : Geyser (Jet torrentiel repousse +40 % et soigne), Rafale (Lame de vent +2 cibles, Éclats +1), Bouclier d'écume (absorbe 25 PV, recharge 8 s).
- Courbe XP : `XP_PLAYER_TABLE = [0, 270, 300, 450, 480, 500, 520, 540, 560, 580, 600, 620]` ; mesurée sur 12 graines : niveau 2 médiane **30,8 s**, niveau 3 **64,6 s**, niveau 5 **134,7 s** (2:15), niveau 6 **172,8 s** (2:53) → un niveau toutes les ~35 s, pas de falaise.
- Aimant à cristaux conservé (5,4 m, inchangé).
- Captures : `v150-cartes.png` (3 cartes pendant le combat), `v150-mobile-cartes.png` (téléphone paysage), `v150-menu.png` (menu : 3 éléments + 6 combinaisons).

### 3.5 Console — aucune erreur
- 0 erreur console et 0 exception JavaScript lors du chargement, des 36 parties simulées, des tests clavier (R, F, 1) et du démarrage du didacticiel.

## 4. Mesures (12 parties par profil, graines fixes nommées)

Harnais : `tests/sim.js` injecté dans la page (`window.__sim`), PRNG mulberry32, graines **S1-01 = 101 … S1-12 = 112**, pas de temps 1/30 s, durée max 260 s, 18 bots au départ, 3 altitudes. Profils : **actif** (se déplace, esquive les télégraphes, ramasse les cristaux, tire en Lame de vent + Jet torrentiel, choisit les cartes, utilise la Surcharge), **passif** (Boule explosive, se tient à distance et tire peu), **immobile** (ne bouge ni ne tire). Build mesuré : `script.js?v=155`.

### Synthèse

| Mesure | Actif (vv) | Passif (ff) | Immobile | Cible |
|---|---|---|---|---|
| Survie | **12/12 à 260 s** | **12/12 à 260 s** | décès 71,6–117 s (méd. 115,0 s) | prudent ≥ 2 min ✓ |
| Niveau 2 (médiane, plage) | **30,8 s** (25,7–42,4) | 65,0 s (34,1–98,0) | — | ≈ 30 s ✓ |
| Niveau 3 (médiane, plage) | **64,6 s** (49,6–93,4) | — | — | +30 à 45 s ✓ |
| Niveau 5 (médiane, plage) | **134,7 s** = 2:15 (109,3–164,2) | — | — | pouvoir majeur niv. 5–6 ✓ |
| Niveau 6 (médiane, n=11) | **172,8 s** = 2:53 (127,5–186,8) | — | — | ~35 s après L5 ✓ |
| Vivants à 2 min (médiane, plage) | **14** (12–18), moyenne 14,25 | 19 (17–20) | — | ≈ 14 ✓ |
| Vivants à 4 min (médiane, plage) | **9** (6–11), moyenne 8,92 | 12 (9–14) | — | ≈ 8 ✓ |
| Surcharge prise (niv. 5–6) | 12/12 | 9/12 (parties plus lentes) | — | vers 5–6 ✓ |
| Dégâts pendant la grâce 15 s | 0 | 0 | 0 | 0 ✓ |
| Bots sur le joueur, alt. 0 (max) | 1 (11 graines) / 0 (1 graine) | 1 (12/12) | — | 1 ✓ |

Note : le profil passif survit 12/12 mais tue peu (0 à 5 éliminations), donc la population de bots y reste plus haute (19 à 2 min, 12 à 4 min) ; le profil actif est la référence d'équilibrage. Le compteur de debug `powerCount` du harnais est resté à 0 (champ de debug obsolète) ; la prise de la Surcharge est prouvée par la liste des cartes choisies (`Surcharge élémentaire` dans 12/12 des parties actives) et par le test navigateur `usePower()`.

### Détail par graine — profil actif (secondes ; vivants à 120 s / 240 s)

| Graine | L2 | L3 | L5 | L6 | Vivants 2 min | Vivants 4 min |
|---|---|---|---|---|---|---|
| S1-01 (101) | 36,0 | 57,7 | 130,4 | — | 14 | 9 |
| S1-02 (102) | 25,7 | 49,6 | 111,7 | 138,1 | 15 | 9 |
| S1-03 (103) | 28,2 | 64,3 | 109,3 | 143,8 | 12 | 9 |
| S1-04 (104) | 31,4 | 68,2 | 164,2 | 186,8 | 15 | 8 |
| S1-05 (105) | 28,7 | 51,7 | 111,4 | 127,5 | 13 | 6 |
| S1-06 (106) | 26,7 | 63,5 | 132,9 | 178,5 | 14 | 9 |
| S1-07 (107) | 38,5 | 64,8 | 140,4 | 178,6 | 12 | 10 |
| S1-08 (108) | 30,3 | 65,0 | 151,6 | 176,7 | 14 | 8 |
| S1-09 (109) | 30,7 | 50,8 | 134,2 | 163,5 | 13 | 8 |
| S1-10 (110) | 30,9 | 68,6 | 148,3 | 172,8 | 15 | 10 |
| S1-11 (111) | 36,0 | 81,7 | 135,1 | 160,4 | 18 | 10 |
| S1-12 (112) | 42,4 | 93,4 | 158,6 | 179,6 | 16 | 11 |

- Écarts médians entre niveaux : L2 → L3 +33,8 s ; L3 → L5 +70,1 s pour deux niveaux (~35 s/niveau) ; L5 → L6 +38,2 s.
- Fin de partie (260 s) : 4 à 9 éliminations, 192 à 248 PV restants, Surcharge prise à chaque fois.
- Immobile, détail : brume 10/12 (S1-01 106,5 ; S1-02 115 ; S1-03 117 ; S1-04 117 ; S1-05 117 ; S1-06 117 ; S1-07 115 ; S1-08 116,5 ; S1-09 115 ; S1-10 106) ; élimination par un bot 2/12 (S1-11 : Gaspard Rosée-d'Aube, Vapeur brûlante, 71,6 s ; S1-12 : Milo Brindepousse, Boule explosive, 104 s).

### Reproductibilité

1. Servir le dossier (`python3 -m http.server 8000`), ouvrir `index.html?v=163`.
2. Dans la console : injecter `tests/sim.js` (ou `page.addScriptTag` Playwright), puis `__sim({ seed: 101, mode: 'prudent', maxTime: 260, preferKey: 'vv' })` ; `mode: 'immobile'` ; `preferKey: 'ff'` pour le profil passif.

## 5. Liste des captures (`captures/`)

- `v150-hud.png` — HUD allégé sans minimap (combat, 3 bots, objectif « Cristaux ×1 · 12 m »).
- `v150-combo-feu-feu.png` — Boule explosive (« 22 » sur Milo, anneau au sol).
- `v150-combo-eau-eau.png` — Jet torrentiel (cône cyan, « 9,9 »).
- `v150-combo-vent-vent.png` — Lame de vent (lame verte visible, caméra décalée pour la voir de côté).
- `v150-combo-feu-eau.png` — Vapeur brûlante (dôme de vapeur autour de Milo, « 6,1 », aveuglé).
- `v150-combo-feu-vent.png` — Tornade de feu (« 14 », tornade orange).
- `v150-combo-eau-vent.png` — Éclats de glace (3 éclats en éventail sur Milo).
- `v150-cartes.png` — 3 cartes de niveau en bas au centre pendant le combat (Geyser / Rafale / Bouclier d'écume, « CLIC, TAP OU 1 · 2 · 3 »).
- `v150-telegraphe.png` — télégraphe au sol 0,8 s (anneau orange de la Boule explosive).
- `v150-degats-direction.png` — dégâts reçus avec direction (flèche rouge vers Milo, « Milo · Boule explosive −8 », vie 127/135).
- `v150-menu.png` — menu : 3 éléments, 6 combinaisons.
- `v150-mobile.png`, `v150-mobile-cartes.png` — téléphone paysage 844×390 (`?touch=1`) : HUD tactile, puis cartes pendant le combat.

## 6. Limites et reste à faire

- **Non testé sur un vrai téléphone** : le rendu tactile est vérifié en émulation navigateur 844×390 avec `?touch=1` (joystick, boutons SAUT / DASH / TIR, deux emplacements d'éléments et boutons de cartes visibles) ; les gestes tactiles réels (glisser pour viser, tap sur carte) n'ont pas été rejoués.
- **Pas de playtest humain** : les cibles d'équilibrage reposent sur le pilote simulé (`tests/sim.js`), qui reste une approximation d'un joueur prudent.
- **Didacticiel** : il se lance toujours (11 étapes, 20 vivants, aucune erreur console) mais son parcours complet n'a pas été rejoué après la refonte ; son texte peut encore parler des « sorts ».
- **Détails de debug** : `tests/sim.js` renvoie encore des champs de debug (`pwTries`, `pwFails`, `ultF`, `visUltF`, `cdUltF`, `chUltF`, `dbg`) sans effet sur le jeu ; `powerCount` n'est plus alimenté.
- **Captures** : prises dans le navigateur de test sans capture de souris ; l'indice « Cliquez dans l'arène pour capturer la souris et tirer » a été masqué pour les captures (il disparaît de lui-même en jeu réel une fois la souris capturée).
- **Non fait, comme demandé** : aucune publication, aucun envoi GitHub / itch.io, aucun zip v150 régénéré (`runefall-arena-3d-v3.2.zip` reste la version antérieure).

## 7. Refonte carte v151 (même session, non publiée)

Date : 19 décembre 2026. `index.html` pointe `style.css?v=163` et `script.js?v=163`. Sauvegarde d'avant session : `backups/v150/` + zip (intacts). Rien n'a été publié ni poussé ; `runefall-arena-3d-v3.2.zip` n'est pas régénéré.

### 7.1 Géométrie

- Altitudes inchangées : `LEVEL_Y = [0, 7.5, 15.5]`. Rayons : `LEVEL_R = [72, 42, 25]` (avant 58 / 34 / 20, soit +24 à +25 % en rayon et ×1,55 en surface au sol). Terrasse et sommet sont des dalles posées sur colonnade (dessus 7,52 / 15,52 ; dessous 6,9 / 14,7) ; `CLIFF_RMIN = [0, 26.2, 0]` : l'alt. 0 est continue sous la montagne.
- Rampes : `r01s (0,56)→(0,42)`, `r01w (−56,0)→(−42,0)` (largeur 6,6), `r12n (0,−39)→(0,−25)`, `r12e (39,0)→(25,0)` (largeur 6,0) ; le sommet de chaque rampe arrive au bord de la dalle.
- Brume `MIST_SEQ = [72, 62, 53, 46, 40, 35, 29, 21, 14, 7.5, 3, 0]` ; pulse 7,5 s ; portails p0a/p0b (44,35 ↔ 24,17) et p1a/p1b (31,−21 ↔ 13,−6) ; 8 pièges ; spawn joueur (0, 58) ; spawns bots : rayons [46,5–67,5] / [28,2–38,8] / [13,5–21,8], distance ≥ 5,5 m entre bots.
- Dessous : 10 poteaux `support` (r 33,5, angles 18° + 36k), 8 poteaux `tall` (r 20,5, angles 22,5° + 45k), 5 rochers bas, 4 PointLights (3 cyan à y 5,6, 1 chaude centrale à y 11,2) + poussières cyan. Aucun mur de remplissage.

### 7.2 Collisions (mapcheck, `tests/mapcheck-player-result.json`)

- 4 rampes : montée 1,90 s, descente 1,63 s, écart de hauteur 0, écart latéral 0 ; après le sommet, le joueur continue 12,2 m sur la dalle sans retomber ni traverser.
- Chocs : poteau `support` (terrasse, sommet) → arrêt à 2,6 m du centre, marge 0,38 m, caméra 0,50 m hors du fût ; ruine jardin marge 0,38 m ; côtés de rampes bloqués (x 3,56 / z 3,26) ; bord alt. 0 arrêté à r 71,25 ; garde-corps terrasse r 26,2 (caméra 26,35) ; chute terrasse → alt. 0 atterrissage r 42,25 (−11,1 PV) ; chute sommet → terrasse r 26,5, puis au bord ouest le joueur redescend la rampe r01w jusqu'à l'alt. 0 (r 56).
- Caméra sur rampe : écart max 0,01 m entre la caméra et le joueur (96 échantillons).
- Traversée du dessous de part en part : 84 m en 8,23 s (idéal 8,24 s à 10,2 m/s), marge mini 0,38 m aux poteaux, écart de trajectoire 0,35 m (aucun mur).
- Projectiles et zones : lame de vent, bombe, tornade bloquées derrière un poteau (100 PV intacts) et touchant en champ libre (88 / 78 / 86 PV) ; LOS coupée par un poteau ; bot alt. 0 intact sous une explosion alt. 1 ; les projectiles butent aussi sur la pente des rampes ; reculs par `moveEntity` (collisionnés).

### 7.3 Bots (12 graines fixes 101–112, profil prudent, combo Vent+Vent, 260 s max, `tests/sim-vv-audit.json`)

- 12/12 parties sans erreur ; 11/12 joueurs simulés vont au bout des 260 s (graine 103 : éliminée à 200 s) ; niveaux 2–4, 1 à 9 éliminations, 5 à 15 vivants.
- 0 bot coincé sous la montagne (seuil : immobile plus de 10 s ; immobilité max observée 1,4 s), 0 violation de poteau ou de rocher (avant correctif : plusieurs par graine), 0 traversée du corps d'une rampe.
- Le dessous est réellement utilisé : 52 bots distincts y sont passés (1 à 7 par graine), 164 entrées et 118 sorties (1 à 28 sorties par graine ; 1 à 7 bots ressortis par graine), temps cumulé sous le toit 1 211 s (6,9 à 312 s par graine).
- Correctifs associés : reculs (Jet torrentiel, vague d'eau du dash) via `moveEntity` ; emprise des rampes côté pied assainie ; seuil bas d'une rampe marché sur le tablier (plus de clipping des jambes).

### 7.4 Console et rendu

- 0 erreur console, 0 exception pendant les captures, le mapcheck et les 12 simulations (page v163).
- `R.gfx()` en partie (1366×768, 3 s après le départ) : 288 appels de rendu, 67 128 triangles, 17 programmes, 4 textures.
- Limites : pas de test sur un vrai téléphone pour cette refonte ; les 12 graines mesurent le joueur simulé « prudent » ; les bots ne descendent pas les rampes (comme avant : montée uniquement, redescente par portails ou brume).

### 7.5 Captures v151 (`captures/`)

- `v151-dessous-poteaux.png` — dessous ouvert : poteaux espacés, plafond violet et lampe centrale, cristaux, terrasse et jardins visibles par les ouvertures.
- `v151-rampe-montee.png` — joueur en cours de montée réel sur r01s (s = 0,48, y = 3,59) : tablier et bords visibles, aucun passage à travers.
- `v151-dessous-vers-sortie.png` — depuis le dessous vers la sortie est : allée claire, poteaux, jardins et cristaux au-delà.
- `v151-map-depuis-sommet.png` — depuis le bord du sommet : terrasse annulaire, pièges, rochers, puis jardins et bots en contrebas.

## 8. Refonte session 2 — 3e emplacement, 10 combinaisons, coffre du sommet (non publiée)

Date : 19 décembre 2026. Build mesuré : `index.html?v=179` (`style.css?v=179`, `script.js?v=179`). Rien n'a été publié, commité ni poussé ; le zip `runefall-arena-3d-v3.2.zip` n'est pas régénéré.

### 8.1 Sauvegarde

- `backups/v151/` (copie complète de la version livrée : `index.html`, `style.css`, `script.js`, `tests/`, `README.md`, `RAPPORT-FPS.md`, `vendor/`) et `runefall-arena-3d-v151-sauvegarde.zip` (sha1 `8dc22a0915e888f73122e279c933ff425dd5f0f7`), faits avant toute modification.

### 8.2 Étape 0 — vérification de la session 1

Contrôle de la sauvegarde v151 elle-même (12 graines 101–112, profil prudent Vent+Vent, 260 s, `tests/sim-v151-verify.json`) :

- Grâce de spawn 15 s : 0 dégât pendant la grâce sur les 12 parties ; 1 bot max sur le joueur à l'alt. 0, 2 max au sommet.
- Bots : 0 coincé, 0 violation de collision (poteau, rampe) ; dessous de montagne utilisé et traversé (1 à 7 bots par graine).
- 3 cartes en bas sans pause, HUD sans minimap, 6 combinaisons à 2 éléments : conformes (déjà vérifiés en session 1, revus en jeu).
- **Échec constaté sur la courbe XP de la version livrée** : niveau 2 médian 42,7 s, niveau 5 jamais atteint avant 260 s dans 8/12 parties (niveaux 2 à 4 seulement), vivants 15 à 2 min / 10 à 4 min ; survie 11/12 à 260 s (graine 103 : brume à 200 s).
- **Corrigé avant la suite** (constantes seulement) : `XP_PLAYER_TABLE = [0, 195, 270, 380, 360, 450, 480, 510, 540, 570, 600, 630]`, `ALT_XP_MULT = [1, 1.7, 2.4]`, `CRYSTAL_TARGET = [40, 32, 18]`, duels bots↔bots `BOT_VS_BOT = 0.47` (amortis après 100 s), dégâts des combinaisons à 3 éléments des bots amortis ×0,62 sur le joueur. Profil de contrôle Vent+Vent sur la v179 (`tests/sim-s2-refvv.json`, 12 graines, 260 s) : survie 12/12, niveau 2 médian 24 s (14,7–27), niveau 3 63,8 s, niveau 4 102,3 s, niveau 5 132,6 s, vivants 11 à 2 min / 8 à 4 min, grâce 0, 1 bot max à l'alt. 0, 2 max au sommet.

### 8.3 Étape 1 — 3e emplacement (fait)

- 2 emplacements au départ ; 3e débloqué au niveau 5 (`gainXp`) ou par la carte « 3e emplacement » du coffre (`unlockSlot3(p, src)`), selon ce qui arrive en premier. Annonce : toast doré « 3e emplacement d'élément débloqué !… », flash, son, secousse du bouton G si verrouillé.
- HUD : 3 boutons d'élément (R / F / G sur PC, 3 boutons tactiles), nom de la combinaison et recharge. Vérifié au navigateur : G verrouillé → toast + secousse, rien d'autre ; niveau 5 → `loadout [feu, feu, vent]`, combo « Serpent de Flamme » ; carte du coffre → `slot3 {unlocked: true, selected: true}`.
- Ordre indifférent : `comboKeyFromTriple` trie selon `ELEM_ORDER = ['feu', 'eau', 'vent']` ; les 27 arrangements retombent sur 10 clés (vérifié au navigateur : les 10 combinaisons lancent 10 effets distincts et infligent des dégâts).

### 8.4 Étape 2 — les 10 combinaisons à 3 éléments (fait)

- Recharges 2,2 à 4,6 s (paires : 0,34 à 1,55 s) ; télégraphe au sol 0,8 s avant chaque zone (relevé image par image : `fff` télégraphe 0,45→1,15 s puis explosion ; `eef`, `ffv`, `vve`, `eee`, `vvv` 0,10→0,75 s puis effet à 0,80 s). Dégâts, formes, couleurs et sons propres (10 entrées `sfx` : fournaise, maree, tempete, braise, serpent, source, givre, aile, brume, ether). DoT (Braise) non cumulable, décroissant à la sortie.
- Première découverte : toast « Nouvelle combinaison : … » + mémorisation dans `profile.combosFound` ; écran menu « Combinaisons » (10 tuiles à 3 éléments + ligne des 6 paires), compteur `x / 10` sur le bouton du menu. Capture : `s2-combos-decouverts.png` (10 / 10, 6 / 6 paires).
- Bots : paires aux alt. 0 et 1 ; au sommet, Théa `ffv`, Kael `fff`, Noor `ffe`, Loup `eee`, Séléna `eev`, Vesper `fev` (6 des 7 bots du sommet) ; jamais de triple à l'alt. 0. Couleurs des projectiles et zones identiques à celles du joueur.

### 8.5 Étape 3 — coffre du sommet (fait)

- Faisceau : halo doré + cœur clair, 30 m au-dessus du coffre, plus une descente de 9 m sous le sommet pour être vu du dessous de la montagne par les ouvertures (`s2-coffre-faisceau-alt0.png`, `s2-coffre-faisceau-dessous.png`).
- Objectif : touche **C** ou clic sur le marqueur → « Coffre · distance · monter » (ou « au sommet » à l'alt. 2) ; hors ciblage, le marqueur reprend les cristaux / la zone sûre / la relique. Aucune flèche permanente.
- Ouverture : rester dans le cercle (rayon 4,2 m) 5 s ; anneau de progression additif + disque qui se remplit (`s2-coffre-anneau.png` à 4,0 s). Vérifié : sortie à 1,2 s → pause, progression conservée ; dégâts → aucune remise à zéro ; bot dans le cercle → pause ; reprise → ouverture à 5,0 s. Un bot seul ne fait avancer le coffre que s'il est venu pour ça (objectif `chest`, après 95 s pour un pillard / 110 s sinon) ; sinon il bloque.
- Annonces : au départ (« Le coffre d'Aether est apparu au sommet… ») et quand quelqu'un commence (« … ouvre le coffre du sommet ! (à X m) »). Contestation : 2 bots max ciblent le joueur au sommet, 1 max à l'alt. 0 (simulation).
- Récompense : soin complet, bouclier +45 (25 s), puis 3 cartes en bas sans pause (`s2-coffre-cartes.png` : « 3e emplacement d'élément », « Dash élémentaire renforcé », « Niveau gratuit », kicker COFFRE, état `playing`). Si le 3e emplacement est déjà pris : pouvoir élémentaire rare, dash renforcé (rang < 2), niveau gratuit (repli soin si tout est pris). Le coffre et son faisceau disparaissent après ouverture ; un seul coffre par partie.

### 8.6 Étape 4 — objectifs par altitude et pluie de cristaux (fait)

- Alt. 0 et dessous : cristaux, couvertures, aucune relique ni coffre. Alt. 1 : autel-relique temporaire près de (27, −7) (rayon 1,8 m) → +15 % de vie, +20 % de dégâts, +12 % de vitesse pendant 20 s, réapparition 45 s ; prioritaire dans l'objectif quand il est actif. Alt. 2 : coffre.
- Un seul événement : `CRYSTAL_RAIN` à 120 s pendant 32 s sur une altitude tirée au sort, faisceau violet/cyan distinct de l'or du coffre, jusqu'à 46 cristaux temporaires (valeur ×1,1). Vérifié : actif à 122 s, terminé à 158 s, 46 cristaux ; objectif « Cristaux ×N · distance ».

### 8.7 Étape 5 et mesures (12 graines fixes 101–112, profil actif « équilibré »)

Profil mesuré : prudent, combine les 6 paires puis les 10 triples (rotation entre deux combats, au plus tard toutes les 8 s ; changement de combo forcé toutes les 4 s — `tests/sim.js` options `rotatePairs: true, useThird: true, seekChest: true, climbLvl1: 3`), vise le coffre, montée à l'alt. 2 dès le niveau 3, 480 s max, page fraîche v179. Résultats : `tests/sim-s2-main.json`.

| Graine | Niv. 2 | Niv. 3 | Niv. 4 | Niv. 5 | Niv. 6 | Vivants 120 s | Vivants 240 s | Fin | Coffre |
|---|---|---|---|---|---|---|---|---|---|
| 101 | 30,0 | 88,0 | 123,9 | 152,3 | 161,3 | 14 | 10 | victoire 322,5 s | joueur 122 s |
| 102 | 33,9 | 75,9 | 81,6 | 92,1 | 118,6 | 15 | 5 | victoire 363,0 s | joueur 84 s |
| 103 | 55,1 | 240,8 | 249,6 | 257,5 | 268,4 | 18 | 11 | victoire 398,0 s | bot 132 s |
| 104 | 23,0 | 61,5 | 97,4 | 100,9 | 130,2 | 12 | 4 | victoire 338,0 s | joueur 115 s |
| 105 | 53,0 | 114,0 | — | — | — | 12 | — | défaite 129,0 s (pulse du sommet) | non ouvert |
| 106 | 32,5 | 82,4 | 107,5 | 119,1 | 134,6 | 14 | 10 | victoire 374,2 s | bot 111 s |
| 107 | 28,5 | 112,8 | 118,6 | 131,6 | 166,2 | 16 | 9 | victoire 396,4 s | bot 109 s |
| 108 | 29,2 | 80,0 | 106,3 | 125,9 | 143,7 | 15 | 11 | victoire 364,5 s | bot 104 s |
| 109 | 18,8 | 68,3 | 104,1 | 111,8 | 129,4 | 14 | 7 | victoire 334,1 s | bot 108 s |
| 110 | 32,7 | 62,0 | 78,5 | 87,5 | 119,0 | 16 | 4 | victoire 338,1 s | joueur 69 s |
| 111 | 68,1 | 114,7 | 121,8 | 136,7 | 161,7 | 15 | 7 | victoire 345,7 s | bot 106 s |
| 112 | 68,6 | 93,1 | 121,5 | 144,1 | 152,8 | 13 | 5 | victoire 362,5 s | joueur 112 s |

- **Survie d'un joueur prudent** : 12/12 au-delà de 2 min (min 129 s) ; 11/12 victorieuses, 1 défaite (pulse de brume du sommet à 129 s).
- **Courbe XP** : niveau 2 médian 32,5 s (18,8–68,6 s), niveau 3 82,4 s, niveau 4 107,5 s, niveau 5 125,9 s (2:06 ; 11/12 avant 260 s, plage 87,5–257,5 s ; la 12e meurt avant), niveau 6 143,7 s, niveau 7 166,0 s. Écarts médians : 50 / 25 / 18 / 18 s (les paliers 4→5 et 5→6 sont souvent raccourcis par la carte « Niveau gratuit » du coffre).
- **Vivants** : 2 min médiane 14 (12–18, moyenne 14,5) ; 4 min médiane 7 (4–11, moyenne 7,55 sur 11). **Durée** : 11 victoires entre 322 et 398 s (5 min 22 à 6 min 38, médiane 5 min 46), 1 défaite à 129 s → partie de 5 à 7 min.
- **Coffre** : ouvert dans 11/12 parties, **5 fois par le joueur** (69–122 s) et 6 fois par un bot du sommet (104–132 s) ; 1 partie sans ouverture (défaite à 129 s) ; progression max 5 s partout, contestation observée.
- **Tirs par combinaison** (1 752 tirs, 12 parties) : Lame de vent 17,9 %, Éclats de glace 13,0 %, Boule explosive 12,2 %, Vapeur brûlante 7,2 %, Pluie de Givre 5,5 %, Tornade de feu 5,4 %, Aile Incendiaire 5,4 %, Nuage de Braise 4,4 %, Équilibre d'Éther 4,2 %, Source Bouillante 4,1 %, Jet torrentiel 3,9 %, Cœur de Fournaise 3,6 %, Pas de Tempête 3,4 %, Brume Tourbillonnante 3,4 %, Serpent de Flamme 3,3 %, Lame de Marée 3,1 %. **Aucune combinaison au-dessus de 50 %** ; pire partie : 31,9 % (graine 103, Lame de vent).
- **Découvertes** : 16 / 16 combinaisons découvertes dans 11/12 parties (6 dans la partie perdue à 129 s).
- **Bots (audit, 12 graines, 330 s, `tests/sim-s2-audit.json`)** : 0 bot coincé (immobilité max 1,5 s), 0 violation poteau/rocher/rampe sur les 12 graines ; dessous de montagne : 2 à 36 entrées, 1 à 31 sorties par graine, 2 à 6 bots distincts par graine, 29 à 226 s cumulées sous le toit (11/12 graines avec sorties = entrées ou entrées − 1). 1 bot max cible le joueur à l'alt. 0, 2 max au sommet ; 0 dégât pendant la grâce 15 s (premier dégât entre 16,1 et 121,5 s).
- **Console** : 0 erreur, 0 exception sur le lot final, les captures, le mapcheck et les trois lots de simulation (v179).

### 8.8 Mapcheck (v178, logique inchangée en v179) — `tests/mapcheck-player-result.json`

- Rampes : 4/4 montée et descente OK ; chocs, chutes, caméra sur rampe OK.
- Projectiles : poteau coupe lame / bombe / tornade ; bot alt. 0 intact sous une explosion alt. 1 ; **nouveau test `rampSlope`** : lame de vent tirée de l'alt. 0 dans l'axe de `r01s` → meurt sur la pente (s = 0,11, lat 0, hauteur 1,6 m), n'atteint ni le bot placé sur la terrasse au-delà du haut (alt. 1, 100 PV intacts) ni celui placé sous la terrasse au même endroit (alt. 0, 100 PV intacts). `ok: true`.

### 8.9 Captures session 2 (`captures/`)

- `s2-coffre-faisceau-alt0.png` — faisceau doré du coffre vu de l'altitude 0 (r 58 m), objectif « Coffre · 58 m · monter ».
- `s2-coffre-faisceau-dessous.png` — colonne de lumière du coffre vue du dessous de la montagne (alt. 0, r 34 m), objectif « Coffre · 34 m · monter ».
- `s2-coffre-anneau.png` — anneau d'ouverture en cours (4,6 / 5 s) autour du coffre, objectif « Coffre · 4 m · au sommet ».
- `s2-coffre-cartes.png` — 3 cartes de récompense du coffre en bas pendant le combat (soin complet, bouclier 45, temps 00:06).
- `s2-hud-3-emplacements.png` — HUD 3 emplacements (Feu + Eau + Vent) et « Équilibre d'Éther », orbe en vol.
- `s2-combo-fev.png` — Équilibre d'Éther après explosion (anneau de poussée, bot repoussé, soin).
- `s2-combo-fff.png` — Cœur de Fournaise (explosion de zone orange, « 56 » sur le bot).
- `s2-combo-eef.png` — Source Bouillante (colonne de geyser sur les bots).
- `s2-combo-ffv.png` — Serpent de Flamme (tornade serpentante sur le bot).
- `s2-combo-vve.png` — Brume Tourbillonnante (vortex blanc autour des bots).
- `s2-combo-eee.png`, `s2-combo-eev.png` — Lame de Marée et Pluie de Givre (HUD et combo visibles, effet peu lisible sur la capture pour `eee`).
- `s2-combos-decouverts.png` — écran menu « Combinaisons à 3 éléments : 10 / 10 » + 6 paires.

### 8.10 Ce qui reste pour la session 3

- Playtest humain (PC et vrai téléphone) : ressenti des 10 triple combos, lisibilité du faisceau, rythme du coffre ; les mesures reposent sur le pilote simulé.
- Le pilote simulé « équilibré » reste plus faible qu'un joueur Vent+Vent : les bots du sommet ont été amortis (×0,62) pour qu'un joueur de niveau 3–4 ne meure pas en un sort ; à réévaluer avec de vrais joueurs.
- Niveau 5 parfois tardif quand le coffre est déjà pris par un bot (graine 103 : 257 s) : envisager un rattrapage XP sur les terrasses après 150 s.
- `tests/sim.js` garde des champs de debug hérités (`pwTries`, `pwFails`, `ultF`…) sans effet sur le jeu ; unifier le test de pente des projectiles avec `rampSolidAt` si on retouche les rampes.
- Relique des terrasses : peu ramassée par le pilote simulé (1 partie sur 12 suivie jusqu'au bout) ; à vérifier en jeu réel.
- Non fait, comme demandé : aucune publication, aucun commit, aucun zip régénéré.

## 9. Refonte session 3 — bots élémentaires, équilibrage prouvé, didacticiel, finitions (non publiée, v191 ; reprise de l'équilibrage coffre au § 10, v221)

### 9.1 Sauvegarde et fichiers modifiés
- **Sauvegarde avant tout changement** : `backups/v179/` + `runefall-arena-3d-v179-sauvegarde.zip`, sha1 `10e9af2722daffde0b29aa60819e4a223636cf00`.
- **Fichiers modifiés** : `index.html` (`?v=191`, compteur didacticiel par défaut « Étape 1 / 8 »), `script.js` (bots élémentaires, alertes de champion, correctif rampe v188, didacticiel 8 étapes, guide « dessous » stable), `style.css` (bloc session 3 : `.np-elem`, taille des noms), `tests/sim.js` (profils prudent / moyen / agressif, `fixedCombo`, évasion sommet, clamps de brume), `tests/s3/*.json` (mesures), `captures/s3-*.png`, `FICHE-ITCH.md` (textes français), `README.md`, `RAPPORT-FPS.md` (ce § 9). Non modifiés : `vendor/`, `chargement.webp`. Rien n'est commité ni publié.
- **Builds** : v180 = bots + didacticiel ; v181–v187 = réglages d'équilibrage ; **v188 = dernier build d'équilibrage, mesuré** ; v189–v191 = correctifs du didacticiel uniquement (aucun changement de combat ni d'IA). Toutes les mesures de ce § ont été refaites sur v188.

### 9.2 Étape 0 — vérification de la session 2 (avant ajout, artefacts session 2)
- 3e emplacement : débloqué au niveau 5 ou par le coffre (vérifié sur les données de la session 2) ; 10 combinaisons à 3 éléments fonctionnelles (10 triples utilisées, 6 bots du sommet sur 7 en triple) ; coffre annoncé par faisceau, anneau d'ouverture 5 s contesté ; récompense en 3 cartes sans pause ; grâce de spawn 15 s (0 dégât subi avant 16 s) ; profil prudent survivant toujours plus de 2 min ; vivants médians 14 à 2 min et 7 à 4 min ; 0 bot coincé sous la montagne ; collisions sans traversée (mapcheck `ok: true`, 4/4 rampes).
- **Nouveau contrôle v187** : l'audit a trouvé 3 traversées du bas de la rampe `r01s` par un bot (graine 106, alt. 0, hors montée). **Corrigé en v188** : un bot qui ne monte pas contourne le corps de la rampe de son étage. Audit final : 0 violation.

### 9.3 Étape 1 — bots élémentaires lisibles et justes (fait, v180–v188)
- Élément dominant visible de loin : robe / chapeau teintés à 68 % vers la couleur de l'élément, cône / anneau / orbe du bâton à cette couleur, anneau au sol ; à moins de 28 m, même altitude et ligne de vue : icône d'élément + nom + barre de vie (`.np-elem`). Capture `s3-bot-elementaire.png`.
- Alt. 0 et dessous : paires seulement, 1 bot max cible le joueur (`onPlayerAlt0Max` = 1 sur les 72 parties), réaction lente, tirs souvent ratés (`lowMiss`), télégraphe au sol 0,8 s (conservé). Alt. 1 : 2 bots max sur le joueur, couvertures et rampes. Sommet : `onPlayerMax` = 2 sur toutes les parties ; un champion (ou la Légende) peut lancer une triple, annoncé dès l'approche (toast « Champion du sommet : … », toast de zone, son, 24 s de récupération) — vérifié : « Champion du sommet : Vesper Couronne-des-Cimes — Équilibre d'Éther (Feu + Eau + Vent) ! », capture `s3-champion-annonce.png` ; échappatoire par les rampes ou le dessous (pilote simulé : évasion sommet → alt. 1).
- Bots entre eux, fuite sous 25–30 % de vie, soin par la relique des terrasses (+35 % PV, réapparition 26 s, jusqu'à 4 soins par partie dans les mesures), contestation du coffre à 140 s (pillard) / 160 s. Aucun effet cumulable (inchangé). Grâce de spawn : 0 dégât dans les 72 parties.

### 9.4 Étape 2 — protocole reproductible
- **Protocole S3** : page neuve par graine, PRNG `mulberry32(seed)`, `tests/sim.js` injecté, options `{maxTime: 560, rotatePairs: true, useThird: true, seekChest: true, climbLvl1: 4}` + `profile`. Déterminisme vérifié en v180 : deux exécutions de la graine 101 donnent 19 champs identiques.
- **Graines nommées** : jeu A (réglage) **101–112** ; jeu B (validation, jamais utilisé pour régler) **201–212** ; combinaisons imposées **301–303** ; audit carte **101–112** (380 s, `botAudit`).
- **Règle** : on règle sur A, on valide sur B. Un résultat 0 % ou 100 % est traité comme test saturé : le pilote « agressif » v1 (esquive 0,22, pas de priorité cristaux) donnait 0/12 → diagnostic : le pilote simulé mourait au contact sans monter de niveau ; corrigé dans `tests/sim.js` (esquive 0,45, priorité cristaux, seuils 0,16 / 0,18 / 0,2) sans toucher au jeu. Aucun réglage n'a été fait sur B.

### 9.5 Résultats — jeu A (réglage) et jeu B (validation), v188, 12 parties par profil
| Jeu | Profil | Victoires | Durée des victoires (s) | Niv. 2 médian (s) | Niv. 5 atteint | Niv. 5 médian (s) | Vivants 120 s méd. (min–max) | Vivants 240 s méd. (min–max) | Coffre ouvert | Joueur / Bot |
|---|---|---|---|---|---|---|---|---|---|---|
| A | prudent | 6/12 (50 %) | 378,1–403,5 (méd. 389,0) | 34,9 | 11/12 | 153,9 | 15 (14–18) | 8 (6–15) | 11/12 | 2 / 9 |
| A | moyen | 5/12 (42 %) | 321,6–405,1 (méd. 384,0) | 39,1 | 11/12 | 131,3 | 15 (13–17) | 8 (3–11) | 11/12 | 4 / 7 |
| A | agressif | 6/12 (50 %) | 368,2–422,4 (méd. 394,9) | 37,3 | 11/12 | 137,1 | 15 (9–18) | 8 (4–11) | 10/12 | 2 / 8 |
| B | prudent | 8/12 (67 %) | 334,4–431,0 (méd. 365,1) | 32,6 | 10/12 | 131,8 | 15 (12–18) | 8 (7–13) | 11/12 | 3 / 8 |
| B | moyen | 7/12 (58 %) | 282,2–391,5 (méd. 378,5) | 34,5 | 11/12 | 152,4 | 16 (11–18) | 9 (4–12) | 11/12 | 6 / 5 |
| B | agressif | 7/12 (58 %) | 279,3–426,2 (méd. 341,3) | 30,5 | 11/12 | 139,6 | 14 (10–16) | 8 (4–10) | 11/12 | 4 / 7 |
- Ensemble : **39 victoires / 72 parties (54 %)** ; A 17/36, B 22/36. Aucun profil saturé. Les fichiers `tests/s3/setA-*.json` et `setB-*.json` contiennent désormais les mesures v221 (§ 10) ; les lignes v188 d'origine ne sont plus conservées (tableau ci-dessus = synthèse v188).
- Défaites : surtout la brume extérieure (le pilote simulé reste trop longtemps dehors en fin de partie), et 7 éliminations par des bots (Inès, Yuna, Vesper, Séléna) ou par la pulse du sommet. 2 victoires sous 5 min (279,3 s et 282,2 s), toutes les autres entre 5 et 7 min 11.
- **Combinaisons imposées** (`fixedCombo`, profil moyen, graines 301–303, 3 parties par combinaison, `tests/s3/combos.json`) : paires **9/18** (ff 2/3, ee 1/3, vv 3/3, fe 1/3, fv 0/3, ev 2/3) ; triples **10/30** (fff 0, eee 3, vvv 1, ffe 0, ffv 0, eef 1, eev 1, vvf 3, vve 1, fev 0) ; total 19/48 (40 %).
- **Usage** (audit 12 graines, 1 789 tirs) : 16/16 combinaisons utilisées ; part maximale **vv 458 tirs = 25,6 %** (aucune au-dessus de 50 %) ; puis ff 11,7 %, ev 10,7 %, fv 7,4 %, fe 7,3 %, ee 5,6 %, vvf 5,0 %, eev 3,9 %, vvv 3,4 %, fff 2,9 %, eee 3,1 %, fev 2,7 %, eef 2,7 %, ffe 2,7 %, ffv 2,6 %, vve 2,6 %.

### 9.6 Étape 3 — didacticiel et découverte (fait)
- 8 étapes : se déplacer, combiner deux éléments, tirer, toucher la cible, choisir une carte sans s'arrêter, monter d'altitude, voir le faisceau du coffre, fuir par le dessous. 4 cristaux de 70 XP à l'étape « carte ». Rejouable depuis le menu (`#btn-tutorial`).
- **Parcours réel mesuré** (v191, page neuve, entrées clavier réelles W / F, clic réel sur la carte de niveau, flèche du guide suivie) : déplacement 0,27 s · combiner 0,07 s · tirer 0,07 s · toucher 1,40 s · carte 0,20 s · monter 1,93 s · faisceau + descente + abri ≈ 1,5 s → **≈ 5,5 s de temps de jeu**, fin : `tutorial.active=false`, `tutDone=true`, nouvelle partie réelle (19 bots, HUD, 20 vivants). Objectif < 60 s atteint.
- **Deux bugs réels trouvés par ce test et corrigés** : (1) « Avancez de quelques pas » impossible droit devant — le joueur butait sur le pied de la rampe à 3,1 m du départ (< 3,5 m demandés) → distance parcourue comptée, seuil 2,4 m (v189) ; (2) la flèche « fuir par le dessous » visait une cible qui traversait une rampe et faisait remonter à l'étage → cible stable, angle sûr sans rampe (v190–v191).
- Combinaisons découvertes sur 10 dans le menu : 10 tuiles à 3 éléments avec effets simples + les 6 paires (inconnues tant que non découvertes) ; découvertes par le vrai chemin de sélection (`setPlayerElement`) : 10/10, sauvegardées, toast « Nouvelle combinaison : Feu + Feu + Feu — Cœur de Fournaise ! … » à chaque première découverte. Capture `s3-combinaisons.png`.
- Aide selon l'appareil : menu PC → aide PC visible, aide mobile masquée ; menu à 844×390 avec `?touch=1` → aide tactile visible, aide PC masquée.

### 9.7 Audit carte et bots (v188, 12 graines 101–112, 380 s, `tests/s3/audit-v188.json` ; audit v221 au § 10.6)
- **0 bot coincé**, **0 violation d'obstacle**, **0 traversée de rampe**, immobilité maximale 1,7 s ; dessous de montagne : 211 entrées, 180 sorties ; 1 bot max sur le joueur à l'alt. 0, 2 max ailleurs ; 0 dégât pendant la grâce.

### 9.8 Étape 4 — finitions
- **Nom** : « Runefall Arena 3D » harmonisé (5 endroits dans `index.html`, aucun dans `script.js` ni `style.css`) — liste complète au § 9.12.
- **Portrait** : à 390×844, `rotateScreen = true`, `state = paused`, écran « Tourne ton téléphone » visible (flex, opacité 1, 390×844), texte « Runefall Arena 3D se joue à l'horizontale, en paysage. Le combat est en pause. » Capture `s3-tourne-telephone.png`.
- **Plein écran interne** : clic réel sur « Plein écran » du menu → `document.fullscreenElement` actif, libellé « Quitter ». Le jeu remplit la fenêtre.
- **Petit format** : à 700×420, menu, paramètres, collection, inventaire : `scrollWidth = clientWidth`, `scrollHeight = clientHeight` (aucun débordement) ; la grille des combinaisons défile verticalement dans son panneau (zone de défilement prévue, texte non coupé).
- **Performances (VM sans GPU, rendu logiciel)** : coût CPU par image mesuré (compteurs internes) PC 1366×768 : **5,9 ms** (rendu 4,5 ms, jeu 1,0 ms ; 360 appels de rendu, 76 k triangles, ombres 2048, AA) ; format téléphone 844×390 `?touch=1` : **5,0 ms** (rendu 4,5 ms, jeu 0,2 ms ; qualité auto basse : `mobileQ = true`, ombres coupées, AA coupé, canvas 844×390). Budget 16,7 ms respecté côté CPU dans les deux cas. Images/s réellement affichées sur la VM : 2,2 (PC) et 8,4 (téléphone) — non représentatif (rendu logiciel). **60 images/s PC et 30 images/s téléphone NON vérifiés sur matériel réel.**
- **Sons** : timbres distincts par élément (`feu`, `eau`, `vent`), par paire (`explosion`, `vapeur`, `tornade`, `glace`, plus `lance`, `spores`, `gravity`) et par triple (10 sons dédiés : `fournaise`, `maree`, `tempete`, `braise`, `serpent`, `source`, `givre`, `aile`, `brume`, `ether`) ; la brume a son propre son (`mist`) et les alertes de brume gardent leur toast visuel. Volume (curseur 0–100 %) et muet dans les paramètres (master unique). Vérifié par lecture du code et API audio ; **non écouté à l'oreille**.
- **Textes itch.io** : `FICHE-ITCH.md` réécrit (accroche, description, contrôles PC / téléphone, tags, liste des captures). **Non publié.**

### 9.9 Non atteint / limites (honnête)
- **Coffre ouvert dans ~1 partie sur 2 : NON atteint en v188** — ouvert dans 65/72 parties (90 %), par le joueur 21 fois et par un bot 44 fois. Reprise en v192–v221 : voir § 10 (v221 : 49/72 = 68 %, dont 13 par un bot ; cible toujours pas validée sur le jeu B).
- **Aucune combinaison qui gagne presque toujours** : sur 3 graines seulement par combinaison imposée, `vv` (paire), `eee` et `vvf` (triples) gagnent 3/3. **Doute levé au § 10.5** (20 graines, v221) : `eee` est saine (9/20), `vv` (19/20) et `vvf` (15/20) sont confirmées trop fortes — rééquilibrage non fait.
- Durée : 2 victoires sous 5 min (279 s, 282 s), le reste 5–7 min ; vivants à 2 min médians 14–16 (cible ≈ 14, un peu haut) ; niveau 2 médian 30–39 s (cible ≈ 30 s).
- Performances réelles PC / téléphone et confort du didacticiel par un vrai débutant : non testés (VM sans GPU, pas d'appareil physique). Intégration dans une vraie iframe itch.io : non testée (test local `tests/iframe-640x360.html` seulement).

### 9.10 Captures session 3 (`captures/`, 1366×768 sauf mention)
- `s3-menu-final.png` — menu final.
- `s3-bot-elementaire.png` — deux bots nommés avec icône et couleur d'élément (Feu : Milo Brindepousse ; Vent : Nina Clairvent).
- `s3-champion-annonce.png` — sommet, faisceau du coffre, toast « Champion du sommet : Vesper Couronne-des-Cimes — Équilibre d'Éther (Feu + Eau + Vent) ! ».
- `s3-didacticiel.png` — didacticiel en cours : étape 3 / 8 « Tirer », mannequin et flèche « Mannequin · 6 m ».
- `s3-combinaisons.png` — « Combinaisons à 3 éléments : 10 / 10 » et effets simples.
- `s3-tourne-telephone.png` — écran portrait 390×844.

### 9.11 Console
- 0 erreur, 0 exception sur toutes les pages de mesure (A, B, combos, audit), le didacticiel réel, les tests de finition et toutes les captures (v188–v191).

### 9.12 Liste de tous les endroits où un nom du jeu apparaît
- Nom du jeu « Runefall Arena 3D » (in-game) : `index.html` l.7 `<title>` « Runefall Arena 3D — FPS magique » ; l.14 `aria-label` de l'écran de chargement ; l.22 `aria-label` du canvas ; l.137 titre du menu (deux spans : « Runefall » + « Arena 3D · Première personne ») ; l.359 écran « Tourne ton téléphone ». `script.js` : 0 occurrence. `style.css` : 0 occurrence.
- Noms de lieux et de sorts (à valider aussi pour la page) : « Sommet d’Aether » (script.js l.67 nom de zone, l.1625, l.4045 cause de défaite, l.7115) ; « Coffre d’Aether » (l.2711, l.6053) ; « Trou d’Aether » (l.409 nom du sort, l.5664–5672, l.5746) ; « Arène » (textes d'interface divers) ; « Runefall Arena 3D » dans le menu et « Arena 3D · Première personne » dans le titre.
- Documentation et archives (hors jeu) : `README.md`, `FICHE-ITCH.md`, `RAPPORT-FPS.md`, `backups/*/index.html` et `sauvegarde-*/index.html` (titres des versions antérieures : « Runefall Arena 3D » ou « Runefall Arena 3D — FPS »), `tests/iframe-640x360.html` (« Test embed local »).
- Captures (anciennes) : `captures/v3-01-menu.png` … `v3-09-portrait.png`, `captures/s2-*.png`, `captures/s3-*.png`.

## 10. Reprise de l'équilibrage — coffre du sommet et combinaisons imposées (v192–v229, non publiée)

### 10.1 Point de départ et méthode
- Constat v188 : coffre ouvert dans 65/72 parties (90 %), dont 44 par un bot ; `vv`, `eee`, `vvf` gagnaient 3/3 sur 3 graines seulement.
- **Règle** : tous les réglages sont faits sur le jeu A (101–112) ; le jeu B (201–212) ne sert qu'à valider, sans réglage. Un réglage n'est gardé que s'il ne casse pas les autres mesures (victoires non saturées, niveau 2 ≈ 30 s, niveau 5 atteint, vivants ≈ 14–16 à 120 s et ≈ 8 à 240 s, ≤ 2 bots sur le joueur, 0 grâce, 0 bot coincé, 0 violation).
- **Protocole** : identique au § 9.4 ; 6 séries de 12 graines par version (A puis B × prudent / moyen / agressif, 560 s max), `fixedCombo` pour les combinaisons (profil moyen, graines 301–320, 20 graines). Chaque série prend ≈ 60 s dans le navigateur (page neuve par graine). Déterminisme vérifié (v212 = v221 : graines 105 et 202 identiques au dixième).
- **Outils ajoutés à `tests/sim.js`** : options `chestLog` (log 1/s de la progression, de l'ouvreur, du blocage) et `chestDetail` (bots de l'altitude 2 : vie, distance au coffre, objectif, cible) ; `botAudit.stuckIds` donne maintenant l'objectif, le niveau, la vie et le tier du bot bloqué. Le comportement par défaut du simulateur ne change pas.

### 10.2 Ce qui a changé dans `script.js` (règles du coffre et de l'IA)
- **Coffre** : `owner` (ouvreur en cours) et `emptyT` (temps de cercle vide) ajoutés. Seul l'ouvreur fait progresser le coffre ; le joueur peut reprendre la main ; un autre bot dans le cercle ne bloque plus l'ouverture d'un bot (il ne bloque que celle du joueur) (v201, v204).
- **Bot qui ouvre seul** : calme (`botCalm` : aucune cible ennemie visible à moins de 9,5 m, pas de coup reçu depuis 1,2 s), vie > seuil de fuite + 0,12, aucune cible à moins de 6 m, aucun autre bot campant dans l'anneau, fenêtre : pillard 175 s, autres 205 s (v202–v206).
- **Pause et abandon** : l'ouverture est en pause 0,9 s quand l'ouvreur reçoit un coup ; elle est abandonnée (progression à 0, propriétaire effacé, toast « Ouverture du coffre abandonnée : la progression est retombée à zéro. ») si le cercle reste vide 5 s ou si l'ouvreur meurt ou quitte l'altitude 2 (v204–v205).
- **Contestation par les bots** : un bot de l'altitude 2 cible l'ouvreur s'il le voit à moins de 18 m (plafond 2 si l'ouvreur est le joueur) et accourt dès que la progression dépasse 0,04 (v197, v201).
- **La Légende gardienne** (v212, gardée en v221) : la Légende reste dans le cercle du coffre (patrouille 2,2–3,8 m dans l'anneau de 4,2 m) et ne poursuit qu'un ennemi visible à moins de 12 m. Tant qu'elle tient le cercle, personne n'ouvre sans l'éliminer ou l'entraîner au loin.
- **Abandonné après mesure** : règle « un autre mage à moins de 9 m (v214) ou 7 m (v215) du coffre met l'ouverture en pause » — elle faisait chuter le profil agressif (A 4/12 puis 3/12 victoires, B 2/12) ; Légende qui ne sort plus du cercle sous 8,5 m (v213) ; seuils de vie + 0,25 (v208) ; accès bot à 190/225 s (v207). Toutes ces pistes ont été mesurées sur A et écartées.

### 10.3 Versions : v221 (= v217 = v212 pour le code de combat), v222 (= v221 + correctif de trajectoire des bots, § 10.6), v223–v228 (essais de nerf de `vv` / `vvf`, § 10.9), v229 = version finale (`index.html` pointe `?v=229` = v222 + `vvf` nerfée)
- Pistes mesurées sur A avant de figer : v192–v204 (mise au point des règles ci-dessus, 4 à 9/12 coffre), v205–v208 (fenêtres et seuils de vie), v209–v212 (Légende gardienne, seuil de poursuite 6 m puis 9,5 m puis 12 m), v213–v216 (Légende bloquée dans le cercle, rayon d'exclusion 9 m ou 7 m), v217–v221 (retour à v212 ; essais de nerf de `vv` / `vvf` non gardés, § 10.5).

### 10.4 Résultats v221 — jeu A (réglage) et jeu B (validation), 12 parties par profil
| Jeu | Profil | Victoires | Durée des victoires (s) | Niv. 2 médian (s) | Niv. 5 atteint | Vivants 120 s méd. (min–max) | Vivants 240 s méd. (min–max) | Coffre ouvert | Joueur / Bot |
|---|---|---|---|---|---|---|---|---|---|
| A | prudent | 7/12 (58 %) | 340,3–458,0 (méd. 380,5) | 31,5 | 10/12 | 16 (13–19) | 9 (4–10) | 7/12 (58 %) | 5 / 2 |
| A | moyen | 4/12 (33 %) | 365,0–411,3 (méd. 404,1) | 30,6 | 12/12 | 15 (11–18) | 9 (8–13) | 6/12 (50 %) | 4 / 2 |
| A | agressif | 3/12 (25 %) | 371,0–454,9 (méd. 372,0) | 30,5 | 11/12 | 15,5 (11–18) | 10 (6–12) | 7/12 (58 %) | 6 / 1 |
| B | prudent | 9/12 (75 %) | 303,1–421,5 (méd. 407,5) | 38,3 | 12/12 | 16 (13–17) | 8 (5–12) | 11/12 (92 %) | 8 / 3 |
| B | moyen | 4/12 (33 %) | 350,1–431,5 (méd. 385,9) | 31,5 | 11/12 | 15,5 (13–18) | 9 (7–13) | 8/12 (67 %) | 5 / 3 |
| B | agressif | 4/12 (33 %) | 351,5–391,1 (méd. 378,1) | 39,0 | 12/12 | 15,5 (11–18) | 7 (5–13) | 10/12 (83 %) | 8 / 2 |
- **Coffre** : A **20/36 (56 %)**, B **29/36 (81 %)**, ensemble **49/72 (68 %)** ; ouvert par un bot 13 fois (5 sur A, 8 sur B), soit 27 % des ouvertures et 18 % des parties. Cible ≈ 1 partie sur 2 : **atteinte sur A (56 %), pas validée sur B (81 %, tirée par le profil prudent à 11/12)**.
- **Victoires** : A 14/36 (39 % : 7, 4, 3), B 17/36 (47 % : 9, 4, 4), ensemble 31/72 (43 %). Aucun profil saturé, mais baisse par rapport à v188 (54 % ; B 61 % → 47 %, A 47 % → 39 %), surtout en moyen et agressif (A agressif 6/12 → 3/12).
- **Autres mesures (v188 → v221)** : niveau 2 médian 30,5–39,0 s (identique) ; niveau 5 atteint 68/72 (94 % ; v188 65/72) ; vivants à 120 s médians 15–16 (v188 14–16), à 240 s 7–10 (v188 8–9) ; 2 bots maximum sur le joueur et 1 maximum à l'altitude 0 sur toutes les parties ; 24 soins par la relique ; durées des victoires 5–7 min 38 (v188 : 2 sous 5 min). Grâce de spawn : non remesurée en v221 (code inchangé depuis v188 où elle était à 0 dégât).
- **Écart connu** : `tests/s3/setA-*.json`, `setB-*.json` contiennent ces lignes v221 (les fichiers v188 ont été remplacés).

### 10.5 Combinaisons imposées sur 20 graines (301–320, profil moyen, `tests/s3/combos-ext.json`)
| Combinaison | Victoires v188 (3 graines) | Victoires v221 (20 graines) | Durée médiane des victoires | Verdict |
|---|---|---|---|---|
| `vv` Lame de vent | 3/3 | **19/20 (95 %)** | 187 s (135–323 s) | anormale : gagne presque toujours, vite |
| `eee` Lame de Marée | 3/3 | **9/20 (45 %)** | 379 s | saine ; le 3/3 de v188 était un hasard d'échantillon |
| `vvf` Aile Incendiaire | 3/3 | **15/20 (75 %)** | 321 s (188–335 s) | anormale : gagne trop souvent, souvent sous 5 min |
- **Doute levé** : `eee` est disculpée ; `vv` et `vvf` sont confirmées trop fortes (même en n'utilisant qu'un seul sort, sans rotation ni coffre volontaire).
- **Essais de nerf (écartés)** : v218 `vv` 0,42 s / 24 m / 8 dégâts → 18/20 ; v219 `vv` 0,5 s / 16 m / 7 → 16/20 ; v220 `vv` 0,5 s / 12 m / 8 → 19/20 (`vvf` nerfé au passage à 7 dégâts/lame, 2,8 s, 17 m puis 14 m, non retesté). Le nerf des chiffres ne suffit pas : même à 12 m et 16 tirs/s, `vv` gagne 19/20, parce que le pilote survit et que les bots s'éliminent entre eux. **Stats remises à l'identique en v221** ; il faut revoir la mécanique (tir qui traverse, critique renforcé, cadence très rapide) plutôt que les chiffres. Rééquilibrage de `vv` et `vvf` : **à faire**.
- **Usage des sorts** (audit v221, 1 512 tirs) : `vv` 467 tirs = **30,9 %** (v188 : 25,6 %), puis `ev` 11,1 %, `ff` 10,3 %, `ee` 6,7 %, `fe` 6,5 %, `fv` 5,4 %, `vvf` 4,0 %. Aucune combinaison au-dessus de 50 %.

### 10.6 Audit carte et bots (12 graines 101–112, 380 s, prudent)
- **v221 (`tests/s3/audit-v221.json`)** : 0 violation d'obstacle, 0 traversée de rampe, mais **1 bot immobile 143,3 s** (v188 : 0 bot coincé, immobilité max 1,7 s ; 181 entrées, 157 sorties) : graine 110, bot 6, novice, altitude 0, à (-41,5 ; 0), objectif `ramp` vers (-56 ; 0) (base de la rampe ouest `r01w`).
- **Cause** : le bot est juste sous le bord haut de `r01w` (bouche ouest du dessous, r ≈ 41,5). La zone solide de la rampe, vue de l'altitude 0, commence à r = 41,72 (s > 0,08) ; le contournement des rampes ne s'appliquait qu'à partir de s < 1,02 et pas du tout aux bots dont l'objectif est `ramp`. Le bot visait la base (-56 ; 0) droit devant : chaque pas entrait dans la zone solide et était annulé (ni glissement, ni collision : `obsViol` = 0).
- **Correctif v222** (`script.js`, bloc de contournement des rampes) : le contournement s'amorce 1,4 m avant le bord haut (`sr < 1,02 + 1,4 / longueur de la rampe`) et s'applique à tous les objectifs sauf `climb`. Le bot glisse sur le côté de la rampe, passe par la base et monte. Graine 110 vérifiée seule : bot 6 n'est plus immobile (immobilité max 0 s, 6 entrées / 6 sorties, 0 violation).
- **Audit v222 (`tests/s3/audit.json`) : 0 bot immobile, immobilité maximale 1,1 s (v188 : 1,7 s), 0 violation d'obstacle, 0 traversée de rampe** ; 165 entrées sous le toit, 146 sorties. Les trajectoires au bord des rampes changent un peu (plus de passages par le dessous sur certaines graines) ; 0 erreur de page pendant l'audit.
- Les tableaux A / B de v221 sont remplacés par ceux de v222 (§ 10.8) puis de v229 (§ 10.9, version finale).

### 10.7 Ce qui est atteint, ce qui ne l'est pas (v221)
- **Atteint** : coffre ramené de 90 % à 56 % sur A et 68 % sur l'ensemble ; ouvert par un bot dans 18 % des parties ; niveau 2, niveau 5, vivants et plafonds de ciblage tenus ; 0 violation de carte ; `eee` réhabilitée.
- **Non atteint** : cible ≈ 1/2 **non validée sur B** (81 %, prudent 11/12) ; **victoires en baisse** (43 % contre 54 %, agressif A 3/12, B moyen et agressif 4/12) ; **`vv` et `vvf` trop fortes** (19/20 et 15/20) sans correctif gardé.
- **Corrigé en v222** : le bot immobile 143 s de l'audit v221 (contournement des rampes, § 10.6) ; audit v222 : 0 bot immobile, 0 violation.
- **Non vérifié** : ressenti en vrai jeu (le pilote simulé campe le sommet et ouvre presque tout seul) ; aucune publication, aucun commit.

### 10.8 Relance des mesures A et B sur v222 (correctif de trajectoire des bots) — `tests/s3/setA-*-v222.json`, `setB-*-v222.json`, `set*` v229
Le correctif v222 change les trajectoires des bots : les tableaux v221 du § 10.4 étaient périmés. Mesures refaites sur v222 (12 graines par profil, même protocole) :
| Jeu | Profil | Victoires | Durée des victoires (s) | Niv. 2 médian (s) | Niv. 5 atteint | Vivants 120 s méd. (min–max) | Vivants 240 s méd. (min–max) | Coffre ouvert | Joueur / Bot |
|---|---|---|---|---|---|---|---|---|---|
| A | prudent | 7/12 (58 %) | 329,6–458,0 (méd. 373,4) | 31,9 | 9/12 | 16 (13–18) | 9 (5–12) | 8/12 (67 %) | 4 / 4 |
| A | moyen | 6/12 (50 %) | 252,2–369,5 (méd. 342,1) | 32,1 | 12/12 | 16 (11–18) | 8,5 (4–11) | 6/12 (50 %) | 4 / 2 |
| A | agressif | 4/12 (33 %) | 345,3–410,0 (méd. 355,9) | 31,1 | 11/12 | 16 (10–19) | 8 (6–9) | 8/12 (67 %) | 6 / 2 |
| B | prudent | 11/12 (92 %) | 288,0–421,5 (méd. 378,0) | 35,1 | 12/12 | 16 (14–17) | 9 (5–11) | 12/12 | 9 / 3 |
| B | moyen | 5/12 (42 %) | 324,0–403,5 (méd. 368,3) | 31,2 | 11/12 | 15 (13–18) | 8 (4–11) | 8/12 (67 %) | 5 / 3 |
| B | agressif | 7/12 (58 %) | 363,4–376,8 (méd. 370,5) | 35,0 | 11/12 | 15 (10–18) | 6 (5–13) | 9/12 (75 %) | 6 / 3 |
- **v222** : coffre **22/36 sur A (61 %)**, **29/36 sur B (81 %)**, **51/72 (71 %)** ; ouvert par un bot 17 fois (24 % des parties) ; **victoires 40/72 (56 %)** (A 17/36, B 23/36) ; niveau 5 : 66/72 (92 %) ; niveau 2 médian 31,1–35,1 s ; vivants médians 15–16 à 120 s et 6–9 à 240 s ; 2 bots max sur le joueur, 1 max à l'altitude 0 ; 0 erreur de page. Une seule victoire sous 5 min (252,2 s).
- **Écart v221 → v222** : +9 victoires (31 → 40/72), +2 coffres, +4 ouvertures par un bot. Le correctif de trajectoire a donc un effet réel sur les parties ; les tableaux v221 ne doivent plus servir de référence.
- **Séries archivées** : `setA-*-v221.json`, `setB-*-v221.json` (v221), `setA-*-v222.json`, `setB-*-v222.json` (v222) ; `setA-*.json`, `setB-*.json` = v229 (§ 10.9).

### 10.9 Rééquilibrage de `vv` et `vvf` (v223–v229 ; `tests/s3/combos-ext.json`)
- **`vvf` Aile Incendiaire — nerf gardé** : recharge 2,4 → 2,8 s, 5 lames × 6 dégâts = 30 par rafale (au lieu de 50), portée 22 → 17 m, vitesse 54 → 46 m/s, critique renforcé + 5 % (au lieu de + 20 %) (v223). Combo imposé (301–320, profil moyen) : **10/20 (50 %)** contre 15/20 avant ; victoires entre 311 et 419 s (aucune sous 5 min). Aucun bot n'utilise `vvf` : le nerf ne touche que le joueur.
- **`vv` Lame de vent — nerf non gardé, stats d'origine restaurées en v229** : dix réglages mesurés en combo imposé (dégâts par seconde 32 → 8) : 18/20, 16/20, 19/20, 16/20, 15/20, 8/20, 16/20, 14/20, 15/20, puis 19/20 aux stats d'origine. Le taux ne descend vraiment (≤ 70 %) qu'avec ≈ 10 dégâts/s ou moins ; mais ces réglages cassent la rotation : v227 (10,5 dégâts/s) → **A 9/36 victoires (agressif 1/12), B prudent 3/12** ; v228 (16 dégâts/s) → **A 11/36, B prudent 4/12, B moyen 1/12, un cas à 2 bots sur le joueur à l'altitude 0** ; v225 (8 dégâts/s) → A prudent 2/12. **Cause** : `vv` est la seule paire Vent ; trois bots (Nina, Oscar, Yuna) ne jouent que `vv` (paires seulement aux alt. 0 et 1), et le pilote simulé l'utilise aussi dans sa rotation ; baisser `vv` affaiblit surtout ces bots, les parties s'allongent (vivants à 120 s : 18–20) et le pilote meurt plus. **Conclusion** : rééquilibrer `vv` demande d'abord de découpler les bots Vent de `vv` (leur donner une autre paire, ou autoriser un triple Vent à l'alt. 1) ; en l'état, `vv` reste à 19/20 en combo imposé et à 29,8 % des tirs (audit v229, 1 568 tirs). À refaire.
- **Audit v229** (12 graines 101–112, 380 s, `tests/s3/audit.json`) : **0 bot immobile** (immobilité max 1,1 s), **0 violation d'obstacle, 0 traversée de rampe**, 165 entrées / 146 sorties sous le toit, 0 erreur de page. `vv` 468 tirs (29,8 %), `ev` 200 (12,8 %), `ff` 161 (10,3 %), `fe` 110, `fv` 95, `ee` 78.

#### Résultats de la version finale v229 (= v222 + `vvf` nerfée ; `vv` d'origine), 12 parties par profil
| Jeu | Profil | Victoires | Durée des victoires (s) | Niv. 2 médian (s) | Niv. 5 atteint | Vivants 120 s méd. (min–max) | Vivants 240 s méd. (min–max) | Coffre ouvert | Joueur / Bot |
|---|---|---|---|---|---|---|---|---|---|
| A | prudent | 6/12 (50 %) | 349,3–429,0 (méd. 388,2) | 31,9 | 9/12 | 16 (13–18) | 9 (6–10) | 7/12 (58 %) | 6 / 1 |
| A | moyen | 4/12 (33 %) | 334,8–398,0 (méd. 368,6) | 32,1 | 12/12 | 16 (11–18) | 9 (4–12) | 8/12 (67 %) | 7 / 1 |
| A | agressif | 3/12 (25 %) | 371,2–378,6 (méd. 376,0) | 31,1 | 11/12 | 16 (10–19) | 9 (7–11) | 10/12 (83 %) | 7 / 3 |
| B | prudent | 8/12 (67 %) | 350,0–438,5 (méd. 385,7) | 35,1 | 12/12 | 16 (14–17) | 9 (6–11) | 12/12 | 8 / 4 |
| B | moyen | 3/12 (25 %) | 367,5–379,5 (méd. 377,0) | 31,2 | 11/12 | 15 (13–18) | 8 (6–11) | 6/12 (50 %) | 3 / 3 |
| B | agressif | 8/12 (67 %) | 289,7–418,5 (méd. 364,9) | 35,0 | 11/12 | 15 (10–18) | 8 (3–13) | 10/12 (83 %) | 5 / 5 |
- **Coffre** : A **25/36 (69 %)**, B **28/36 (78 %)**, ensemble **53/72 (74 %)** ; ouvert par un bot 17 fois (24 % des parties). Cible ≈ 1/2 : toujours pas atteinte.
- **Victoires** : A 13/36 (36 % : 6, 4, 3), B 19/36 (53 % : 8, 3, 8), ensemble **32/72 (44 %)**. Comparé à v222 (56 %), la baisse (−12 points) vient du nerf de `vvf` ; comparé à v188 (54 %), −10 points ; profils sous 42 % : A agressif (25 %) et B moyen (25 %). Une victoire sous 5 min (289,7 s).
- **Autres mesures** : niveau 2 médian 31,1–35,1 s ; niveau 5 atteint 66/72 (92 %) ; vivants médians 15–16 à 120 s et 8–9 à 240 s ; 2 bots maximum sur le joueur et 1 maximum à l'altitude 0 sur les 72 parties ; 32 soins par la relique ; 0 violation, 0 bot immobile (audit v229).
- **Verdict** : `vvf` rééquilibrée (10/20) sans casser la carte ; **`vv` non rééquilibrée** (stats d'origine, 19/20 en combo imposé) faute de pouvoir la baisser sans effondrer les victoires ; les deux profils à 25 % (A agressif, B moyen) et le coffre à 74 % restent des écarts à traiter. Non vérifié : ressenti en vrai jeu.
