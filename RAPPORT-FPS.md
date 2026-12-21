# Runefall Arena 3D — Rapport historique des vagues v150 à v245

> **Document d'archive (historique), mis à jour le 21 décembre 2026.** Les sections § 1 à § 13 couvrent les vagues v150 à v244, écrites pendant la période FPS puis pendant la transition vers la vue du dessus inclinée (v242). Les mentions « FPS », « première personne », « joystick droit », « 6 combinaisons » ou les versions v244 et antérieures décrivent ces versions anciennes et ne s'appliquent plus à la version actuelle **v245**. Pour la version actuelle, voir [RAPPORT-FINAL.md](RAPPORT-FINAL.md) et le résumé au § 14 ci-dessous ; le rapport final v244 est archivé dans [archives/RAPPORT-FINAL-v244.md](archives/RAPPORT-FINAL-v244.md). Les numéros de section (§ 7 à § 13) sont conservés pour les renvois du README.

## Archive — texte d'origine (v150 à v244)

## Rapport court v150 (refonte session 1 : combat juste, éléments Feu / Eau / Vent)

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

## 10. Reprise de l'équilibrage — coffre du sommet et combinaisons imposées (v192–v230, non publiée)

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

### 10.3 Versions : v221 (= v217 = v212 pour le code de combat), v222 (= v221 + correctif de trajectoire des bots, § 10.6), v223–v228 (essais de nerf de `vv` / `vvf`, § 10.9), v229 (= v222 + `vvf` nerfée, § 10.9), v230 = version retenue (`index.html` pointe `?v=230` = v229 + bots Vent découplés + `vv` du joueur baissée, § 10.10), v231 (essai intermédiaire de `vv`, écarté, § 10.11)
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

#### Résultats de la version v229 (= v222 + `vvf` nerfée ; `vv` d'origine), 12 parties par profil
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
- **Verdict** : `vvf` rééquilibrée (10/20) sans casser la carte ; **`vv` non rééquilibrée** (stats d'origine, 19/20 en combo imposé) faute de pouvoir la baisser sans effondrer les victoires ; les deux profils à 25 % (A agressif, B moyen) et le coffre à 74 % restent des écarts à traiter (repris en v230, § 10.10). Non vérifié : ressenti en vrai jeu.

### 10.10 v230 — bots Vent découplés de `vv`, `vv` du joueur baissée, relance A / B (`tests/s3/combos-ext.json`, `setA-*.json`, `setB-*.json`, `audit.json`)
- **Découplage (`script.js`)** : `BOT_VV = { cd 0,34 s, range 24, dmg 11, speed 46, crit 0,20 }` et `botComboOf(e)` : un bot qui lance `vv` (Nina, Oscar, Yuna) reçoit `BOT_VV`, les stats d'origine. `COMBOS.vv` ne règle plus que le sort du joueur (`cd`, `range`, `dmg`, `speed`, `crit`) ; `spellCooldownOf`, `botPrefRangeOf`, `botCastRangeOf`, `botMoveAndCast` et `castSpell` passent par `botComboOf` ; `spawnWindBlade` reçoit portée, vitesse et bonus de critique de l'appelant (`single` remplace l'ancien `opts.range` pour l'Aile Incendiaire).
- **Vérification du découplage** : avec `COMBOS.vv` remis aux stats d'origine (0,34 s / 24 m / 11 / +20 %), B agressif (201–212) redonne exactement les 12 lignes de v229 (8/12 victoires, mêmes temps, mêmes coffres) → les bots sont inchangés ; seul le sort du joueur change.
- **Essais `vv` en combo imposé (301–320, profil moyen)** : 0,55 s / 22 m / 8 / crit +10 % → 18/20 ; **0,55 s / 20 m / 8 / crit +10 % → 16/20 (retenu)** ; 0,8 s / 20 m / 8 / crit +10 % → 14/20 ; 0,8 s / 20 m / 7 / crit +10 % → 12/20. **Références mesurées en v230** (mêmes graines) : `ev` Éclats de glace, paire à projectiles inchangée, **15/20** ; `ff` Boule explosive, paire à zone télégraphiée, **2/20**. Le test en combo imposé favorise donc les projectiles précis : `vv` à 16/20 revient au niveau de `ev`, pas au niveau de `ff`.
- **`vv` retenue (v230)** : cd 0,55 s (au lieu de 0,34), portée 20 m (au lieu de 24), 8 dégâts (au lieu de 11), critique + 10 % (au lieu de + 20 %) → 15,6 dégâts/s moyens contre 37,2 en v229 (−58 %). Combo imposé : **16/20 (80 %)** contre 19/20 en v229 ; victoires entre 180 et 336 s (médiane 264 s), coffre 16/20.
- **Essais écartés** : 0,8 s / 20 m / 8 / +10 % (14/20) → A 9/36 (4, 3, 2), B 10/36 (6, 3, 1), ensemble 19/72 (26 %), coffre 42/72 ; 0,8 s / 20 m / 7 / +10 % (12/20) → A prudent 4/12, A moyen 0/12 (trop faible pour la rotation), arrêté après A moyen.
- **Résultats A / B de v230** (12 parties par profil, même protocole) :
| Jeu | Profil | Victoires | Durée des victoires (s) | Niv. 2 médian (s) | Niv. 5 atteint | Vivants 120 s méd. (min–max) | Vivants 240 s méd. (min–max) | Coffre ouvert | Joueur / Bot |
|---|---|---|---|---|---|---|---|---|---|
| A | prudent | 6/12 (50 %) | 342,1–459,5 (méd. 385,0) | 35,2 | 12/12 | 16 (14–20) | 10 (5–14) | 11/12 (92 %) | 7 / 4 |
| A | moyen | 6/12 (50 %) | 389,0–418,0 (méd. 404,4) | 33,0 | 11/12 | 17,5 (13–20) | 10 (7–12) | 9/12 (75 %) | 3 / 6 |
| A | agressif | 3/12 (25 %) | 339,0–389,5 (méd. 376,5) | 31,8 | 11/12 | 16 (12–19) | 10 (6–11) | 5/12 (42 %) | 4 / 1 |
| B | prudent | 4/12 (33 %) | 361,2–456,5 (méd. 427,4) | 31,4 | 11/12 | 16,5 (14–19) | 9 (7–12) | 8/12 (67 %) | 5 / 3 |
| B | moyen | 4/12 (33 %) | 348,0–408,0 (méd. 377,1) | 37,2 | 11/12 | 17 (14–19) | 8,5 (5–11) | 9/12 (75 %) | 6 / 3 |
| B | agressif | 1/12 (8 %) | 390,9 (méd. 390,9) | 36,9 | 8/12 | 15,5 (12–19) | 10,5 (6–12) | 4/12 (33 %) | 1 / 3 |
- **Coffre** : A **25/36 (69 %)**, B **21/36 (58 %)**, ensemble **46/72 (64 %)** ; ouvert par un bot 20 fois (10 sur A, 10 sur B), soit 28 % des parties.
- **Victoires** : A **15/36 (42 % : 6, 6, 3)**, B **9/36 (25 % : 4, 4, 1)**, ensemble **24/72 (33 %)** contre 32/72 (44 %) en v229. **A tient** (13/36 → 15/36, tous les profils ≥ 3/12) ; **B baisse de moitié** (19 → 9/36) : B agressif 8/12 → 1/12, B prudent 8 → 4, B moyen 3 → 4. Toutes les victoires sont entre 339 et 459,5 s.
- **Autres mesures** : niveau 2 médian 31,4–37,2 s ; niveau 5 atteint 64/72 (89 %) ; vivants médians 15,5–17,5 à 120 s et 8,5–10,5 à 240 s ; 2 bots maximum sur le joueur et 1 maximum à l'altitude 0 sur les 72 parties ; 33 soins par la relique ; 0 erreur de page.
- **Audit v230** (12 graines 101–112, 380 s, `tests/s3/audit.json`) : **0 bot immobile** (immobilité max 0,9 s), **0 violation d'obstacle, 0 traversée de rampe**, 146 entrées / 133 sorties, 0 erreur de page. 1 547 tirs dont **`vv` 352 (22,8 %**, contre 29,8 % en v229), `ev` 200, `ff` 190, `fe` 127, `fv` 90, `ee` 83.
- **Lecture** : le découplage est confirmé (bots inchangés), mais il ne rend pas `vv` indolore pour la rotation : le pilote simulé tire encore `vv` pour 22,8 % de ses tirs, donc baisser `vv` de 58 % lui coûte 20 points de victoires sur B. Entre 16/20 et 14/20 en combo imposé, il n'y a plus de place sans passer sous 30 % de victoires globales (et 12/20 donne A moyen 0/12).
- **Verdict** : bots Vent découplés de `vv` (fait et vérifié) ; `vv` baissée de 58 % et ramenée au niveau de `ev` (16/20 contre 15/20) mais encore au-dessus de `eee` (9/20) et `vvf` (10/20) ; A tient, **B baisse** ; coffre remonté à 64 % ; reste à traiter le poids de `vv` dans la rotation du pilote simulé, B agressif (1/12) et le coffre. Non vérifié : ressenti en vrai jeu.

### 10.11 Essai v231 — réglage intermédiaire de `vv` (0,45 s / 22 m / 9 dégâts / crit + 15 %), écarté (`tests/s3/setA-*-v231.json`, `setB-*-v231.json`, `combos-ext-v231.json`)
- **Réglage testé** : entre v229 (0,34 s / 24 m / 11 / +20 %) et v230 (0,55 s / 20 m / 8 / +10 %) : `COMBOS.vv` = cd 0,45 s, portée 22 m, 9 dégâts, critique + 15 % (22,3 dégâts/s ; bots Vent toujours découplés via `BOT_VV`). Mesuré sur A (101–112) et B (201–212), 12 graines par profil, même protocole ; aucune autre modification. `index.html` a été passé à `?v=231` le temps de la mesure, puis remis à `?v=230`.
- **Combo imposé `vv`** (301–320, profil moyen) : **17/20 (85 %)** contre 19/20 en v229 et 16/20 en v230 ; victoires entre 170,3 et 334,9 s (méd. 212,4 s), coffre 16/20. Reste au-dessus de `ev` (15/20).
- **Résultats A / B de l'essai v231** (12 parties par profil) :
| Jeu | Profil | Victoires | Durée des victoires (s) | Niv. 2 médian (s) | Niv. 5 atteint | Vivants 120 s méd. (min–max) | Vivants 240 s méd. (min–max) | Coffre ouvert | Joueur / Bot |
|---|---|---|---|---|---|---|---|---|---|
| A | prudent | 3/12 (25 %) | 401,0–432,9 (méd. 415,5) | 34,7 | 9/12 | 16 (14–19) | 9 (7–11) | 6/12 (50 %) | 3 / 3 |
| A | moyen | 4/12 (33 %) | 354,8–431,0 (méd. 394,0) | 32,7 | 9/12 | 16 (14–19) | 9 (7–12) | 7/12 (58 %) | 4 / 3 |
| A | agressif | 3/12 (25 %) | 390,5–429,0 (méd. 416,5) | 32,9 | 10/12 | 15,5 (13–19) | 9 (8–11) | 4/12 (33 %) | 3 / 1 |
| B | prudent | 7/12 (58 %) | 331,5–411,5 (méd. 379,5) | 40,1 | 12/12 | 16,5 (13–19) | 9,5 (5–13) | 8/12 (67 %) | 6 / 2 |
| B | moyen | 6/12 (50 %) | 372,5–461,0 (méd. 403,7) | 36,4 | 12/12 | 15 (13–19) | 10 (6–13) | 9/12 (75 %) | 5 / 4 |
| B | agressif | 4/12 (33 %) | 370,4–380,9 (méd. 377,0) | 34,9 | 11/12 | 16 (13–17) | 9 (4–12) | 8/12 (67 %) | 6 / 2 |
- **Coffre** : A **17/36 (47 %)**, B **25/36 (69 %)**, ensemble **42/72 (58 %)** ; ouvert par un bot 15 fois (7 sur A, 8 sur B), soit 21 % des parties.
- **Victoires** : A **10/36 (28 % : 3, 4, 3)**, B **17/36 (47 % : 7, 6, 4)**, ensemble **27/72 (37,5 %)**. Comparé à v230 : B remonte de 9 à 17/36 (agressif 1/12 → 4/12), A baisse de 15 à 10/36 ; face à v229 (32/72, A 13, B 19), l'ensemble reste plus bas.
- **Autres mesures** : niveau 2 médian 32,7–40,1 s ; niveau 5 atteint 63/72 (87,5 %) ; vivants médians 15–16,5 à 120 s et 9–10 à 240 s ; 2 bots maximum sur le joueur et 1 maximum à l'altitude 0 sur les 72 parties ; 31 soins par la relique ; victoires entre 331,5 et 461 s ; 0 erreur de page.
- **Verdict** : l'intermédiaire rend à B presque sa tenue de v229, mais il abaisse A (jeu de réglage) sous v229 et v230, et `vv` à 17/20 reste au-dessus de `ev` (15/20). **Essai non retenu** : `COMBOS.vv` et `index.html` restent en v230 (`?v=230`). Preuves archivées sous `-v231` ; piste restante : le poids de `vv` dans la rotation du pilote simulé (`tests/sim.js`). Non vérifié : ressenti en vrai jeu.

## 11. Refonte v240 — visée, critique tête, nouveau menu et Grimoire en réseau (non publiée)

Date : 20 décembre 2026. Build local : `index.html?v=240` (`style.css?v=240`, `script.js?v=240&r=4`). Aucun argent réel, aucune publicité, aucune monnaie achetée. Rapport court et mesures : `tests/v240/RAPPORT-v240.md`, `tests/v240/mesures-v240.json`, captures `tests/v240/*.png`. Contrôle après relance : § 11.8. Départs en bas et montée progressive : § 11.9. Fichiers publiés sur GitHub le 20 décembre 2026 (`Hiyod02/runefall-arena-3d`, branche `main`).

### 11.1 Sauvegarde et fichiers

- `backups/v230/` (copie intacte : `index.html`, `style.css`, `script.js`, `README.md`, `RAPPORT-FPS.md`, `vendor/`) et `runefall-arena-3d-v230-sauvegarde.zip` (1 147 263 octets, sha1 `f8e4dfc1db5199f02062eec845654ba8102463e9`). sha1 avant : `script.js` `d83f8d6018197b20321b883a0c7a978996b1b76d`, `style.css` `6a1924186e4c2385b122be6b6373cfb37ebc105f`, `index.html` `f666fb57e67167c8aae1516d064df4007ba3f7d1`.
- `script.js` (8 691 lignes, sha1 `d2f93ae3eb650f40950a6b499b2040dca145f8bd`) : compte et choix d'élément (niveaux 1/4/7), visée clic droit, aide à la visée téléphone, critique tête, personnage 3D du menu, Grimoire, récompenses, missions, boutique en éclats, hooks de test (`aimLock`, `lastHit`, `combatStats`, `progression`, `grimoireState`, `menuInfo`…). Corrigé après relance : plafond 30 % dans `applyDamage` après multiplicateurs, `directShotVy` au point d'impact, `hitHead` sur la trajectoire du projectile. Départs en bas et montée par vagues rééquilibrée (terrasses 35–70 s, sommet 80–136 s).
- `style.css` (2 390 lignes, sha1 `50c28bdf7534875b905050cfc2d06f940cdd26d3`) : bloc v240 (reticle `aiming`/`locked`, `#aim-marker`, chiffres critiques dorés, menu `.m2-*`, Grimoire, fiche, panneaux, adaptations téléphone).
- `index.html` (452 lignes, sha1 `465d24b9d8babc138591e8afca3f77417bd02b88`) : `?v=240`, `script.js?v=240&r=4` (casse-cache après correctifs, départs en bas et rééquilibrage), menu horizontal, Grimoire plein écran, panneaux Récompenses / Missions, paramètres avec aide à la visée.
- `README.md`, `RAPPORT-FPS.md` (ce § 11), `tests/v240/` (19 captures, `RAPPORT-v240.md`, `mesures-v240.json`, `bots-headshots-v240.json`), `tests/s3/set[AB]-*-v240.json`, `tests/s3/audit-v240.json` (mesures avant départs en bas), `tests/s3/v240-avant/` (première passe avant correctifs), `tests/s3/depart-bas/` (essai 1 lent et relance finale après départs en bas).

### 11.2 Étape 1 — visée PC (fait)

- Clic droit maintenu : FOV 78° → 66,28° (fondu `aimBlend` 0,94 après 650 ms), sensibilité du regard −45 % (lacet −0,1265 rad en visée contre −0,23 rad pour le même mouvement de 100 px), viseur resserré (`reticle.active.enemy.aiming`), baguette recentrée. Relâcher : FOV 78°, `aimBlend` 0.
- Clic gauche tire en visée (projectiles 0 → 1) ; `contextmenu` annulé en partie (`defaultPrevented = true`). Aucun bonus de dégâts lié à la visée. Capture `tests/v240/aim-pc-1280x720.png`.

### 11.3 Étape 2 — aide à la visée téléphone (fait)

- Forces dans les paramètres : faible 6° / 18 m, normale 7° / 24 m, forte 8° / 30 m (options visibles : « Faible (6° · 18 m) », « Normale (7° · 24 m) », « Forte (8° · 30 m) »). Angles maximaux accrochés mesurés : 5,99° / 6,99° / 7,99°. Portées : faible actif à 17,9 m / inactif à 18,2 m ; normale 23,9 / 24,2 m ; forte 29,9 / 30,2 m.
- Cible : centre du corps `y + 1,35 m` (point d'accroche exact), jamais la tête — viser `y = 1,98 m` met l'accroche inactive. Viseur décalé de 3,57° : accroche active, tir direct au corps (8,8 dégâts, non critique).
- Plusieurs cibles : la plus proche du centre du viseur l'emporte (cible à 2,5° choisie devant celle à ~6,3°). Obstacle : arbre entre joueur et cible à 6,3 m, `hasLineOfSight` faux → accroche inactive. Hors écran : le marqueur n'est affiché que si le point projeté est dans l'écran.
- Réglage activée/désactivée + force : libellé « Activée · Normale » / « Désactivée · Forte » mis à jour, sauvegarde du profil ; forçage de test off/on vérifié.
- Correctif trouvé au test : `rayHitsHead` utilisait une sphère trop large (l'accroche sautait pour un léger décalage du viseur sur le corps) ; remplacé par une projection du rayon sur le plan de la cible (bande tête 1,70–2,40 m, largeur 0,46 + 0,2 m). Vérifié en direct : reticle `active enemy locked`, marqueur `show` sur le corps. Capture `tests/v240/phone-aim-locked-844x390.png`.

### 11.4 Étape 3 — critique dans la tête (fait)

- Zone tête : bande verticale 1,70–2,40 m, centre 1,98 m, rayon 0,46 m ; le corps reste touché plus large (rayon 0,8 m). Multiplicateur `1,75` (ou `caster.b.critMult`).
- Cible immobile (Lame de vent, équipement d'obsidienne +10 % commun aux deux tirs) : corps **8,8** (base 8), tête **15,4** (base 8 × 1,75 × 1,10) → rapport exact **1,75**. Chiffre « ✦ 15 » en `.dmg-num.enemy.crit` doré 32 px + étiquette `.crit-tag` « TÊTE ×1,75 », hitmarker `show crit head`, son `headshot`.
- Cible en mouvement (1,3 m/s latéral) : corps **8,8** (non critique), tête **15,4** (critique, tête ; cible déplacée de 0,17 m pendant le vol).
- Seuls les tirs directs critiquent : Vapeur brûlante testée avec critiques aléatoires actifs → 4 touches `kind: 'vapeur'`, 0 critique. La brûlure appelle `applyDamage(..., { kind: 'burn', canCrit: false })` ; toutes les zones/DoT sont sans `canCrit` ; seuls `windblade` et `iceshard` passent `canCrit: true`.
- Bots : `BOT_HEADSHOT_CHANCE = 0.07` par tir direct, projectiles ajustés vers la tête (`directShotVy`), critique plafonné à 30 % des PV max de la cible. Banc dédié après correctifs (§ 11.8) : 13 scénarios × 150 s, **3 381 tirs directs, 271 tirs visant la tête, 2 960 touches, 199 têtes réelles = 199 critiques, 0 critique hors tête, maximum 30,0 % des PV max** (40,5/135 puis 45,3/151 après passage niveau 2), aucune mort en un tir. Détail : `tests/v240/bots-headshots-v240.json`.
- Captures : `tests/v240/hit-body-1280x720.png`, `tests/v240/headshot-crit-1280x720.png`.

### 11.5 Étape 4 — nouveau menu (fait)

- 1280×720 : 0 débordement, 0 texte coupé, `scrollWidth/Height` = 1280×720. Rectangles : gauche 14–257, héros 273–995 × 68–623 (canvas 3D 722×512), droite 1010–1266, équipements 273–995 × 631–710, JOUER 1010–1266 × 631–710 : aucun chevauchement. Personnage 3D prêt (`ready`), rotation auto mesurée +0,108 rad en 0,9 s (VM lente), glisser 120 px → yaw 0,688 → 3,808 avec inertie.
- 844×390 et 740×360 (`?touch=1`) : 0 débordement, 0 texte coupé, aucun scroll. En 844×390 : gauche 8–177, héros 184–652, droite 659–836, équipements et JOUER y 330–384 ; canvas 468×254, jamais recouvert.
- Contenu vérifié : pseudo modifiable et sauvegardé ; badge de niveau et barre d'XP ; éclats et pièces sans aucun bouton d'achat ni « + » ; Grimoire des sorts, Récompenses (12 paliers), Missions (4 objectifs), Héros (6 cartes), Boutique en éclats (mention « Éclats gagnés uniquement en jouant — aucun achat réel, aucune publicité, aucune monnaie achetée. ») ; 3 équipements avec nom court, niveau, rareté ; clic sur Armure → inventaire ouvert sur l'onglet Armure (2 lignes) ; clic réel sur JOUER → partie lancée (`state: playing`, menu masqué, reticle actif) ; paramètres avec aide à la visée.
- Fin de partie réelle (défaite test) : +33 XP de compte, +14 pièces, texte du résultat « +33 XP de compte · +14 pièces », puis menu : 14 pièces, « 33 / 40 XP », jauge 82,5 %.
- Captures : `menu-1280x720.png`, `menu-844x390.png`, `menu-740x360.png`, `panel-inventory-1280x720.png`, `panel-rewards-1280x720.png`, `panel-missions-1280x720.png`, `panel-shop-1280x720.png`, `panel-settings-1280x720.png`.

### 11.6 Étape 5 — Grimoire en réseau (fait)

- 17 nœuds : Apprenti (niveau 0) + 3 sorts à 1 élément (niveau 1 : `ff`, `ee`, `vv`) + 3 paires mixtes (niveau 4 : `fe`, `fv`, `ev`) + 10 combinaisons à 3 éléments (niveau 7). 27 arêtes colorées. 17 icônes SVG originales uniques (une par nœud).
- Disposition : Feu à gauche (rouge/orange), Eau à droite (bleu), Vent en bas (vert/blanc), combinaisons mixtes entre les branches, triples en haut. Emprise 1280×720 : 50–1230 × 87–703 px, échelle 0,748, 0 chevauchement.
- États : niveau 0 → Apprenti découvert, halo sur `ff`, `ee`, `vv`, 13 nœuds « ??? » ; niveau 7 avec Feu + Eau → 10 nœuds de niveau 7 en halo, fiche `ffv` avec bouton « Choisir Vent — 3e élément » ; après choix → 16 / 16 découverts.
- Navigation : glisser (70 px → 70 px), molette (0,748 → 0,970), pincement (pointer events), boutons +/−, recentrer (retour 0,748, x 26,45, y 12). Téléphone 844×390 : arbre entier à l'échelle 0,381, fiche dans l'écran.
- Fiche : recette en pastilles (Feu, Eau, Vent), effet, dégâts (26), recharge (3,4 s), obtention (Niveau 7), état. Exemple « Équilibre d’Éther ».
- Captures : `grimoire-full-1280x720.png`, `grimoire-lvl0-1280x720.png`, `grimoire-pending-1280x720.png`, `grimoire-sheet-1280x720.png`, `grimoire-sheet-next-1280x720.png`, `grimoire-844x390.png`, `grimoire-sheet-844x390.png`.

### 11.7 Performances et console

- VM sans GPU (rendu logiciel) : images/s affichées non représentatives (PC 2,8 ; téléphone 12,1). Coût CPU par image : PC 1280×720 **8,09 ms** (rendu 6,42, jeu 1,19, personnage de menu 0 hors menu ; 362 appels, 74 763 triangles, ombres 2048, AA) ; téléphone 844×390 `?touch=1` **4,11 ms** (rendu 3,07, jeu 0,44 ; qualité auto `mobileQ = true`, ombres et AA coupés, 480 appels, 79 273 triangles). Budget 16,7 ms respecté côté CPU.
- Optimisation faite : le personnage 3D du menu n'est plus mis à jour ni rendu pendant une partie (`menuHero` 0,43 → 0 ms en jeu).
- Console : 0 erreur, 0 exception sur tous les flux testés (menus 1280×720 / 844×390 / 740×360, panneaux, Grimoire, parties PC et téléphone, tête, fin de partie).

### 11.8 Contrôle v240 — relance A/B, audit 101–112 et preuve des tirs tête

- **Première passe v240 (avant correctifs)** : jeux A/B **29/72 (40,3 %)** contre 24/72 (33,3 %) en v230 (A 15, B 14 ; coffre 50/72 ; niveau 5 57/72) ; audit 101–112 : 0 coincé, 0 violation, immobilité max 3,8 s, `vv` 21,7 % des tirs (331/1528). Fichiers : `tests/s3/v240-avant/`.
- **Défauts trouvés** : (1) à l'altitude 2, un critique de bot faisait **51,45 sur 135 PV = 38,1 %** : le plafond de 30 % était appliqué dans `hitWithEffects` avant `BOT_DMG_ALT` (×1,55) et l'armure ; (2) la visée tête des bots (`directShotVy`) arrivait vers 1,7–1,8 m et la détection tête utilisait le point d'arrivée du pas : à 4,5 m, 0 tête sur 13 tirs visant la tête (classés corps).
- **Correctifs** : plafond déplacé dans `applyDamage`, après altitude, amortissement des triples (×0,62) et armure ; `directShotVy` vise le centre de la tête (montée 0,73 m) au point d'impact réel (`distance − 1,92 m`, né 0,70 m devant + collision 0,42 + 0,80 m) ; `hitHead` compare la distance latérale à la trajectoire du projectile (`headLineD`) et vérifie que la cible est devant. Tir tête du joueur revérifié à 4,5 m et 8 m : corps 8,8, tête 15,4, rapport 1,75.
- **Banc bots (13 scénarios × 150 s)** : altitudes 0/1/2, sorts `vv`, `ev`, `eev`, `vvf`, tiers novice/adepte/champion/légende, distances 4,5 à 12 m ; cible fixe à PV remis au max chaque pas, critiques aléatoires désactivées, 2 bots max (1 à l'altitude 0). Totaux : **3 381 tirs directs, 4 228 projectiles, 271 tirs visant la tête (8,0 % mesurés ; réglage 7 %), 2 960 touches, 199 têtes réelles = 199 critiques, 0 critique hors tête, plafond maximum 30,0 % des PV max**. À l'altitude 2 (légende `vv`) : 136 tirs visés tête, 114 têtes ; critique max 40,5/135 au niveau 1 puis 45,3/151 au niveau 2 = 30,0 % exactement (91 des 153 critiques échantillonnés au plafond). Aucune mort en un tir. Fichier : `tests/v240/bots-headshots-v240.json`.
- **Jeux A/B après correctifs** (même protocole : 12 graines × 3 profils par jeu, maxTime 560 ; script local corrigé, rendu du menu coupé avant simulation, résultat identique vérifié sur la graine 101) : A **10/36** (5, 3, 2), B **15/36** (7, 5, 3) → **25/72 (34,7 %)** contre 24/72 (33,3 %) en v230 (+1 victoire) ; coffre 44/72 contre 46/72 ; niveau 5 61/72 contre 64/72 ; vivants médians 15–17 à 120 s, 8–11 à 240 s ; 2 bots maximum sur le joueur, 1 maximum à l'altitude 0 ; 0 erreur de page. L'écart A/B (A −5, B +6) reste dans la variabilité d'échantillonnage (36 parties par jeu) et le total revient sur v230 : **aucun rééquilibrage des combinaisons ni des bots**. Fichiers : `tests/s3/setA-*-v240.json`, `tests/s3/setB-*-v240.json`.
- **Audit carte 101–112 après correctifs** : 0 bot coincé, 0 violation d'obstacle ou de rampe, immobilité max 1,1 s, 249 entrées / 216 sorties sous le toit, temps sous le toit 1 560,3 s, `vv` **20,6 %** des tirs (326/1586) contre 22,8 % en v230 (352/1547) et 21,7 % avant correctifs. Fichier : `tests/s3/audit-v240.json`.
- **Limite du banc** : bots immobilisés à distance fixe, PV remis au max, joueur sans riposte ; cela prouve la trajectoire, la détection tête et le plafond, pas le ressenti en partie réelle.

### 11.9 Départ en bas, montée progressive des bots et rééquilibrage

- **Tous en bas** : les 19 bots et le joueur commencent à l'altitude 0 (Jardins brisés). `BOT_ROSTER` passe tous les bots à `alt: 0` ; `createBotEntity` les place à l'altitude 0 ; `findSpawnPoint` fait 420 essais puis un balayage de repli pour loger 19 bots au même étage.
- **Montée par vagues (version finale)** : `botClimbOpen` ouvre le passage aux terrasses entre 35 s (niveau 8) et 70 s (niveau 1), puis au sommet entre 80 s et 136 s selon le niveau (pas de 5 s et 8 s par niveau). La brume peut forcer la montée avant l'horaire. Un bot n'utilise un portail (`checkPortals`) ou n'accroche une rampe (`moveEntityStep`) que si sa vague est ouverte.
- **Vérifié sur 300 s** (graine 4 242, joueur maintenu en vie) : 19/19 bots à l'altitude 0 à t=0, joueur aussi ; premier bot aux terrasses à 40,5 s (Noor, niveau 7) ; premier au sommet à 82,4 s (Vesper, niveau 8) ; plus aucun bot en bas à 80 s ; tous les survivants au sommet à 150 s. Altitudes (bas / terrasses / sommet) : 0 s 19/0/0, 30 s 19/0/0, 45 s 15/4/0, 60 s 6/11/0 (17 vivants), 80 s 0/17/0, 90 s 0/14/3, 120 s 0/7/10, 135 s 0/1/16, 150 s 0/0/17, 181 s 0/0/15, 240 s 0/0/7, 300 s 0/0/4. Espacement au départ : 6,38 m minimum entre bots, 12,42 m avec le joueur, 1,80 m hors obstacles, 0 chevauchement. 0 erreur de page. Fichier : `tests/s3/depart-bas/montee-300s.json`.
- **Montée en parties réelles** : `climbLog` présent dans les 72 parties A/B : 1 368/0/0 à t=1 s (72 × 19 en bas), 514/769/0 à 61 s, 23/934/263 à 91 s, 0/366/749 à 121 s, 0/14/982 à 151 s, 0/2/812 à 181 s, 0/0/618 à 211 s (tous les survivants au sommet ; 2 retardataires aux terrasses à 181 s). Audit : 87/129/0 à 61 s, 4/158/42 à 91 s, 0/65/129 à 121 s, 0/2/168 à 151 s, 0/0/142 à 181 s.
- **Premier essai (montée lente 60–102 s / 135–212 s)** : les bots restaient trop longtemps à l'altitude 0 où `BOT_DMG_ALT[0] = 0.42` ralentit les duels ; vivants médians à 240 s 10–12 (contre 8–10,5 en v230), **16/72 victoires (22,2 %)** (A 7/36, B 9/36), coffre 32/72, niveau 5 56/72 ; audit : 1/12 victoire (graine 105), 0 coincé, 0 violation, immobilité max 2,6 s, `vv` 24,9 %. Fichiers : `tests/s3/depart-bas/essai1-lent/`.
- **Rééquilibrage** : seules les heures de vague changent (terrasses 35–70 s, sommet 80–136 s) ; aucun changement de dégâts, PV, joueur ou coffre. Relance A/B (même protocole, page neuve par graine) : A **15/36** (6, 6, 3), B **12/36** (5, 5, 2) → **27/72 (37,5 %)** contre 24/72 (33,3 %) en v230 et 25/72 avant départs en bas ; coffre **50/72** (35 joueur, 15 bot), niveau 5 **67/72** ; niveau 2 médian 32,6–38,2 s ; vivants médians 15–17,5 à 120 s et 8,5–9,5 à 240 s ; 2 bots max sur le joueur, 1 max à l'altitude 0 ; 0 erreur de page. Fichiers : `tests/s3/depart-bas/final/setA-*.json`, `setB-*.json`, `resume.json`.
- **Audit 101–112 final** : 0 bot coincé, 0 violation d'obstacle ou de rampe, immobilité max 2,0 s (graine 110), 385 entrées / 349 sorties sous le toit, temps sous le toit 2 863,2 s, `vv` 21,2 % des tirs (384/1 810), 2 victoires (109 à 364,5 s, 110 à 370,9 s) ; 0 erreur. Fichier : `tests/s3/depart-bas/final/audit.json`.
- **État GitHub** : le dépôt `Hiyod02/runefall-arena-3d` (branche `main`) contient la version à montée lente publiée avant cette relance (arbre `678be279…`). Le rééquilibrage de la montée est local, non republié ; sauvegardes, archives zip et `tests/` restent locaux.

### 11.10 Limites

- Pas de test sur vrai téléphone ni GPU réel : gestes tactiles physiques (pincement, glisser) non rejoués ; 60 i/s PC / 30 i/s téléphone non vérifiés sur matériel réel.
- Banc bots : 13 scénarios de 150 s, 3 381 tirs directs et 199 têtes réelles ; la fréquence de 7 % est un réglage, mesuré à 8,0 % des tirs sur ce banc.
- Les 72 parties A/B et l'audit 101–112 après départs en bas ont été relancés (27/72, audit propre) ; le ressenti en vrai jeu reste à valider.

## 11. Vague 242 — vue du dessus, progression, assets, animations
Voir le rapport court et les preuves de cette vague : [RAPPORT-FINAL.md](RAPPORT-FINAL.md). Fichiers : `script.js`, `index.html`, `style-vue.css`, `tests/sim.js`, `assets/` (55 WebP, 668 Kio), `captures/v242-*.png`, `tests/v242/sim-results.json`. Sauvegarde avant refonte : `sauvegarde-fps-avant-vue-dessus/` et son `.zip`.

## 12. Vague 243 — rééquilibrage A/C, effets de sorts, Surcharge mobile, didacticiel

Date : 20 décembre 2026. Build local : `index.html` pointe `style-vue.css?v=243` et `script.js?v=243&r=1`. Rien n'a été publié, poussé ni commité. Rapport détaillé : [RAPPORT-FINAL.md](RAPPORT-FINAL.md) ; mesures : `tests/v243/sim-results.json` ; captures : `captures/v243-*.png`.

- **Équilibrage** : réglages uniquement sur A (`tests/sim.js` : montée alt. 1 dès l'étage 1, évasion sommet seulement si `mist.current > 44`, remise à zéro de `setRandomCrit`) ; aucune constante de gameplay changée. Code final, page fraîche, 12 graines × 3 profils, 560 s : **A 9/36 = 25 %** (prudent 8/12, moyen 1/12, agressif 0/12), **C neuf 12/36 = 33 %** (prudent 8/12, moyen 1/12, agressif 3/12). Cible 20–40 % atteinte sur les deux lots. Défaites A (27) : brume 17 (15 pulse du sommet, 2 extérieure), bots 10 ; C (24) : brume 10 (5 pulse, 5 extérieure), bots 14. Profils très inégaux, pilote simulé uniquement.
- **Effets de sorts** : détails manquants de la spec ajoutés et vérifiés par assertions (0 erreur console) : bloc de glace fissuré/croûte/corps semi-transparent `eev`, flammes d'épaules `ffe`, fissures/vapeur puis éruption `eef`, anneau de flammes 24 sprites + sol noirci 4,2 s `fff`, traînée/flaques/`wetT` `eee`, 3 fantômes + 10 feuilles `vvv`, 6 silhouettes + 8 gouttelettes + opacité 0,4 `vve`, entailles/croûte et impacts `vvf`. Captures `v243-01` à `v243-09` (`08` et `09` peu lisibles).
- **Mobile 844×390** : `body.touch-ui #hud #btn-power { bottom: calc(232px + var(--safe-bottom)); }` ; Surcharge x705 y121 131×37 (bas 158), actions x622 y170, TIR x758 y170, Dash x690 y176, joystick droit x704 y252, éléments x8 y201 ; 0 chevauchement. Capture `v243-20-mobile.png`.
- **Didacticiel** : validations `beam` (sans `p.alt >= 1`) et `talent` (seulement si `card.cat !== 'elem'`) corrigées ; parcours réel complet en 8 étapes (~15 s de temps de jeu, ~120 s d'horloge murale sur la VM à ~3 i/s), fin + nouvelle partie, rejeu menu, Passer avec confirmation. Captures `v243-10` à `v243-12`.
- **Aide à la visée** : cônes 6/7/8° (accroche max 5,99/6,98/7,98°), portées 18/24/30 m (17,5/23,5/29,5 m accrochés ; 19/25/31 m non), ligne de vue coupée par un obstacle, pas d'accroche à un autre étage, activation/forçage OK, accroche à 5,43° ramenant un tir à 185° vers 180° (centre du corps).
- **Bots / brume** : audit 12 graines A (moyen, 480 s) : 0 coincé (immobilité max 1,9 s), 0 violation d'obstacle/rampe, 554 entrées / 485 sorties sous le toit ; 0 dégât en grâce (12 + 3 parties immobiles), 2 bots max sur le joueur, 1 max à l'alt. 0, niveau bots au spawn 0 ; tir de bot conditionné à `hasLineOfSight` ; poison non cumulable (1 seul dot, DPS 3, durée plafonnée 2,5 s) ; brume 12 paliers tous les 45 s (transition 8 s), mesuré phase 1 à 46 s et palier 53 à 99 s.
- **Sons** : instrumentation WebAudio sur 20/20 combinaisons : 3 tons `f`, `1,3f`, `0,55f` à t+0 / +0,09 s / +hit (0,15–1,2 s) + 3 bruits ; muet = 0 nœud. **Jamais écoutés à l'oreille.**
- **Performances** : 60 i/s PC et 30 i/s téléphone réels non vérifiés (VM sans GPU) ; seuls les coûts CPU v242 restent valables (3,43 ms PC, 8,41 ms mobile). Console : 0 erreur sur tous les tests de la vague. Sauvegarde `sauvegarde-fps-avant-vue-dessus/` + zip intacts (SHA1 OK). Les chiffres d'équilibrage de ce § 12 (A 25 %, C 33 %) sont remplacés par ceux du § 13 (séparation des flux aléatoires).

## 13. Vague 244 — hasard des effets séparé du PRNG de jeu, A/C revérifiés

Date : 20 décembre 2026. Build local : `index.html` pointe `style-vue.css?v=244` et `script.js?v=244&r=1`. Version importée sur le dépôt GitHub public `Hiyod02/runefall-arena-3d` (branche `main`) le 20 décembre 2026 ; rien n'a été publié sur itch.io ni sur un site ; sauvegardes, archives de sauvegarde, `tests/` et `captures/` restent locaux. Mesures : `tests/v244/sim-results.json` ; rapport : [RAPPORT-FINAL.md](RAPPORT-FINAL.md).

- **Trois flux aléatoires distincts** : (1) jeu : `gameState`/`grandom()`, utilisé par `rand()`, `pick()` et tous les tirages de gameplay (IA, cartes, butin, placements, critique, pluie de lances, Forêt Toxique, etc.) ; (2) visuel : `fxState`/`vrand()` pour particules, phases, secousse caméra, bruit audio, apparence des cristaux et chiffres de dégâts ; (3) `Math.random` global, plus jamais appelé par le gameplay (Three.js l'utilise pour ses UUID d'objets, ~8 appels par objet créé ; c'était la fuite qui faisait dépendre les simulations des effets visuels).
- **Tests** : `R.setGameSeed(seed)` et `R.setVisualSeed(seed)` ; `tests/sim.js` n'écrase plus `Math.random` (jeu seedé par `setGameSeed`, pilote par un `mulberry32(seed)` local `simRnd`, option `visualSeed`).
- **Invariance** : `R.visualRand(1000)` → 0 appel à `Math.random`. Graine 101, prudent, 560 s, pages fraîches : `visualSeed` 1, 999, 424242 puis `Math.random` global remplacé par 0.123456789 → résultat et trace strictement identiques (défaite 463,5 s, 3 éliminations, niveau 12, 13 vivants à 120 s, 6 à 240 s, brume extérieure, 13 choix). Même page, 4 exécutions (visuel 1, 1, 999, 4242 + `Math.random` = 0.987654321) → identique.
- **A/C revérifiés, même protocole** (page fraîche par lot, rAF coupé, `tests/sim.js`, pas 1/30 s, 12 graines × 3 profils, 560 s, aucune constante de gameplay modifiée, aucun réglage sur C) : **A 12/36 = 33 %** (prudent 7/12, moyen 2/12, agressif 3/12 ; défaites 24 : brume 15 dont 9 pulse du sommet et 6 extérieure, bots 9) ; **C neuf 13/36 = 36 %** (prudent 8/12, moyen 5/12, agressif 0/12 ; défaites 23 : brume 14 dont 11 pulse du sommet et 3 extérieure, bots 9). Les deux lots restent dans la cible 20–40 %.
- **Audit bots et brume rejoué sur v244** (même protocole que le § 12 : 12 graines A 101–112, profil moyen, 480 s, `botAudit`) : 0 bot coincé (immobilité max 2,5 s), 0 violation d'obstacle (dépassement max 0), 0 traversée de rampe, 456 entrées / 397 sorties sous le toit, toutes les graines y passent et en ressortent, 5 025 s cumulées sous le toit ; les 12 parties redonnent exactement les lignes « moyen » du lot A ci-dessus. Grâce de 15 s : 0 dégât (12 parties + 3 immobiles de 70 s ; premier dégât 18,7 s en actif, 44,8 s en immobile) ; au plus 2 bots sur le joueur (1 max à l'alt. 0) ; niveau au spawn 0. Lignes de vue : `hasLineOfSight` l. 8145 et `botCanSee` l. 7665 ; sur l'obstacle support (31,86 ; 10,35 ; r 1,8) `losBetween false`, pas d'accroche derrière, accroche en champ libre à 10 m (2,12°, 10,01 m) ; test dynamique avec un vrai bot (Milo, novice, base) : 5 s derrière l'obstacle → 0 ciblage / 0 tir / 0 PV perdu, 5 s en champ libre à 10 m → 150 pas de ciblage / 3 tirs / 9,6 PV perdus. Poison non cumulable : identique (1 seul dot, DPS 3, plafond 2,5 s, cible contrôlée à 3 m). Brume progressive : identique (12 paliers, 45 s, transition 8 s ; t=46 phase 1 à 71,67 → 62, t=99 palier 53, prochain 135 s). **Aucune correction nécessaire : la séparation des flux aléatoires n'a rien dégradé.** Détail : `tests/v244/sim-results.json` (`botsBrume`).
- **Aide à la visée, sons, effets rejoués sur v244** : aide à la visée mobile 844×390 `?touch=1`, cible isolée : cônes 6/7/8° (accroche max 5,99/6,98/7,98° ; dernier angle horizontal actif 5,6/6,65/7,7°, premier inactif 5,65/6,7/7,75°), portées 18/24/30 m (17,5/23,5/29,5 m oui ; 19/25/31 m non), obstacle support (31,86 ; 10,35 ; 1,8) : pas d'accroche derrière / accroche à 10 m, autre étage non, activation (réglage on/off, forçage off/on), accroche 185° → 180° (verrou 5,43°, sans aide 185°, corps 180°), sorts directs `base, feu, eau, vent, vv, ev, eev, vvf` : **identique v243**. Sons : instrumentation WebAudio après clic réel, **20/20 combinaisons** (3 tons f / 1,3f / 0,55f à t+0 / +0,09 s / +hit, 3 bruits 0,11 / 0,19 / 0,27 s, son propre du sort), muet → 0 nœud : **identique v243**. Effets (page fraîche 1280×720, cible à 100 PV sur allée dégagée, télégraphes et vols inclus, captures `v244-01` à `v244-09`) : `eev` freeze 0,67, bloc visible, opacité 0,55, transparent, fissures 0,78 (formule dynamique 0,62–0,94 ; 0,66 en v243), bot 71 PV ; `ffe` 4 flammes d'épaules, 7 braises, bot 85 PV à zone t = 0,9 s ; `eef` geyser, 6 vapeurs, fissures, `launchT 0,85`, `launchH 2,6`, 16 gouttes, fissures persistantes, bot 80,6 PV ; `fff` 24 flammes, 10 braises, bot 61,3 PV, sol noirci 4,2 s ; `eee` traînée, flaques, `wetT 2,17`, `slowTime 2,17`, recul 9 m ; `vvv` 3 fantômes, 10 feuilles, dash 13 m, bot 78,7 PV ; `vve` 6 silhouettes, 8 gouttelettes, opacité 0,4 joueur et bot, aveuglé 0,78, ralenti 0,58 ; `vvf` 5 lames, 3 fx, brûlure 1,6 s, bot 57,9 PV avec cible centrée contre 74 PV en v243 (3 critiques de précision ×1,75 ; même base 5,28 par lame, non-critique 5,808, critique 10,164). **Aucune dégradation, aucune correction nécessaire** ; détail : `tests/v244/sim-results.json` (`aideViseeMobile`, `sons`, `effets`).
- **Limites** : agressif 0/12 sur C ; défaites majoritairement liées à la brume ; le didacticiel et la Surcharge mobile restent mesurés en v243 (inchangés). Console : 0 erreur sur les tests d'invariance, les lots A/C, l'audit bots/brume et les rejeux v244 (aide à la visée, sons, 8 effets + `vv`).

## 14. Vague 245 — version actuelle (contrôles tactiles, XP, Grimoire, DASH ; 21 décembre 2026)

Cette section est la seule du présent fichier qui décrit la version actuelle. Build publiée : `index.html` pointe `style.css?v=240`, `style-vue.css?v=245&r=2` et `script.js?v=245&r=4` ; dépôt `Hiyod02/runefall-arena-3d`, branche `main`, commit `d4a1268`. Rapport complet : [RAPPORT-FINAL.md](RAPPORT-FINAL.md) ; rapport final v244 archivé : [archives/RAPPORT-FINAL-v244.md](archives/RAPPORT-FINAL-v244.md).

- **Progression et XP** : départ niveau 0 et choix d'élément aux niveaux 1, 4 et 7 inchangés ; barème `XP_PLAYER_TABLE = [0, 190, 230, 290, 340, 240, 260, 290, 420, 480, 540, 600]` (cumul 190 / 1 050 / 1 840 XP aux niveaux 1 / 4 / 7) ; cristaux +5 / +5 / +6 / +3, élimination `(75 + 6 × niveau) × 1 / 1,7 / 2,4`, coffre +130 XP, 0 XP passif immobile. Simulation 132 parties : profil moyen (n = 36) médianes niveau 1 **34,6 s**, niveau 4 **128,1 s**, niveau 7 **299,4 s**, 24/36 au niveau 7, fin 341,5 s ; prudent 36,5 / 127,5 / 306,1 s (30/36, fin 447,8 s) ; agressif 31,9 / 121,9 / 266,4 s (9/36, fin 252,8 s) ; cristaux seuls 57,5 / 199,5 / 379,4 s (4/24, fin 362,4 s).
- **Spawn et anomalie XP** : départ tiré dans l'anneau r 47–59 m (40/40 distincts) ; cristaux exclus à moins de 12 m du départ et 11 m du joueur ; 220 graines immobiles 4 s → 0 XP (cristal le plus proche 6,17 m), contre 14/220 graines à 8,5–9,8 XP en v244.
- **Contrôles téléphone** : stick gauche unique (déplacement + orientation, `facing` lissé 14/s), plus de joystick droit ni de glissement caméra ; caméra fixe `camState.yaw = π` (nord en haut), vue inclinée 58°, distance 23,5 m, lead 1,2 m ; bouton d'attaque 100×100 px avec icône, libellé et couleur du combo ; aide à la visée « Normale » 18° de demi-angle (36° de cône total) et 24 m (Faible 12°/18 m, Forte 24°/30 m), même étage, ligne de vue, centre du corps ; mesures finales : verrou actif 15,22° / 8,01 m, inactif 26° / 8 m, tir assisté -105,00° pour cible -105,00°, orbe triple -105,02° pour facing -105°.
- **DASH et SAUT tactiles** : DASH/SAUT 50×50 px à gauche de l'attaque, Surcharge 131×37 px au-dessus ; DASH au repos suit `player.facing` (plus le nord de la caméra) ; recharge corrigée (`dashCharges ?? 1` au lieu de `|| 1`) : charges 1 → 0 → 1 après 3,05–3,15 s de temps de jeu ; dash 90° / 180° / -105° = 6,2 m ; SAUT `airY` 0 → 0,84 m puis retour au sol.
- **Cartes, Grimoire, menu, HUD** : cartes tactiles avec icône 24 px, description sur 2 lignes et rang x/3, panneau 500 px (844) / 430 px (740) sans chevauchement ; taps réels Feu → Eau → Vent aux niveaux 1/4/7 (loadouts et bouton d'attaque mis à jour, `state = playing`) ; Grimoire à 17 nœuds lisibles, ouverture tactile 0,73 (844) / 0,68 (740) avec 7 nœuds du cœur lisibles ; menu « PROGRESSION EN PARTIE — Niveaux 1 · 4 · 7 » et « 16 sorts · 3 branches » ; bouton plein écran HUD masqué en tactile ; étiquette de bot bornée sous le bandeau haut ([358, 83, 486, 109] dans 844×390).
- **Preuves et limites** : rejeu tactile final sur Chromium headless 844×390 `?touch=1` avec événements CDP (`tests/v245/tests-tactiles-v245.json`, `tests/v245/RAPPORT-v245.md` § 8, 21 captures dans `tests/v245/captures/`, locaux) ; archive `runefall-arena-3d-v245.zip` (69 fichiers) vérifiée après téléchargement depuis GitHub : menu affiché, partie lancée via JOUER (`playing`, HUD `00:01`, 20 vivants, 118/118 PV), 55/55 images `assets/**/*.webp` décodées, 0 erreur console/page, 0 requête échouée. Limites : pas de téléphone physique, ni Safari iOS / Chrome Android, ni GPU réel ; multi-touch simultané et ressenti non mesurés ; temps de jeu ralenti en WebGL logiciel ; équilibrage simulé par API clavier/souris, pas par le tactile ; 60/30 i/s réels non mesurés.
