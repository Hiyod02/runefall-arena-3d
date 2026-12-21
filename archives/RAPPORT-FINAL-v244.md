> **Archive — rapport final v244 (remplacé par la v245).** Ce texte décrit la vague 244 et ses mesures ; il est conservé pour l'historique et les renvois du README. Version actuelle : **v245** — voir [RAPPORT-FINAL.md](../RAPPORT-FINAL.md). Archive publiée le 21 décembre 2026.

# Archive — Runefall Arena 3D : Rapport final (vague 244 : hasards séparés, rééquilibrage A/C, audit bots/brume, aide à la visée, sons, effets, mobile, didacticiel)

Date : 20 décembre 2026. Version importée sur le dépôt GitHub public `Hiyod02/runefall-arena-3d` (branche `main`) le 20 décembre 2026 ; rien n'a été publié sur itch.io ni sur un site. Branche locale `freebuff/8d17e34ce4ab95f6c9abeeec` ; sauvegardes, archives de sauvegarde, `tests/` et `captures/` restent locaux. `index.html` pointe `style-vue.css?v=244` et `script.js?v=244&r=1`.

## Sauvegarde et fichiers

- **Sauvegarde d'avant refonte** : `sauvegarde-fps-avant-vue-dessus/` et son `.zip` (1 895 161 octets) intacts ; les 3 empreintes de `SHA1.txt` (`index.html`, `script.js`, `style.css`) sont vérifiées OK. Clé `localStorage` `runefall.profile.v1` inchangée.
- **Fichiers modifiés cette vague** : `script.js` (hasard de jeu dédié `grandom`/`rand`/`pick`, hasard visuel `vrand`, hooks `R.setGameSeed`/`R.setVisualSeed`, effets, didacticiel, `R.testPoison`), `tests/sim.js` (pilote simulé), `style-vue.css` (position Surcharge mobile), `index.html` (numéro anti-cache v244), `README.md`, `RAPPORT-FPS.md`, ce rapport.
- **Fichiers créés** : `tests/v244/sim-results.json` (mesures de référence, y compris les rejeux v244), `captures/v244-01` à `v244-09` (aide à la visée, sons, effets rejoués sur v244), `captures/v243-*.png` (13 captures : effets, didacticiel, mobile).

## Ce qui est fait, avec preuves

### 1. Hasard des effets visuels séparé du PRNG de jeu

- **Trois flux distincts** :
  - **Jeu** : `gameState` + `grandom()` ; `rand()`, `pick()` et tous les tirages de gameplay (IA, cartes, butin, placements, critique, pluie de lances, Forêt Toxique, etc.) passent par ce PRNG dédié. Seed de test : `R.setGameSeed(seed)`.
  - **Visuel** : `fxState` + `vrand()` pour particules, phases, secousse caméra, bruit audio, apparence des cristaux, chiffres de dégâts. Seed de test : `R.setVisualSeed(seed)`.
  - **`Math.random` global** : plus aucun code de gameplay ne l'appelle. Il reste utilisé par Three.js (UUID d'objets, ~8 appels par objet créé) et pour l'init du seed de partie.
- **Cause réelle de la dérive trouvée** : Three.js appelle `Math.random()` en interne à chaque création d'objet. Avant, ces appels consommaient le `Math.random` seedé par `tests/sim.js` ; ajouter un effet (ou un simple maillage) changeait donc le flux aléatoire du jeu. C'était la fuite principale, en plus des `rand()` visuels appelés directement.
- **`tests/sim.js`** : ne remplace plus `Math.random`. Il appelle `R.setGameSeed(seed)` pour le jeu et utilise un `mulberry32(seed)` local (`simRnd`) pour le pilote simulé. Option `visualSeed` pour les tests d'invariance.
- **Preuves d'invariance** (`tests/v244/sim-results.json`) :
  - `R.visualRand(1000)` : **0 appel** à `Math.random` ; même graine visuelle → même suite ; graines différentes → suites différentes.
  - Graine 101, profil prudent, 560 s, **pages fraîches** : `visualSeed` 1, 999, 424242, puis `visualSeed` 1 avec `Math.random` global remplacé par une constante → **résultat strictement identique** (défaite 463,5 s, 3 éliminations, niveau 12, 13 vivants à 120 s, 6 à 240 s, brume extérieure, 13 choix ; trace identique).
  - **Même page**, 4 exécutions (visuel 1, 1, 999, 4242 + `Math.random` bruité) → **identique**.
- **Limite** : aucune constante de gameplay n'a été modifiée ; seuls les flux aléatoires changent, donc les résultats par graine diffèrent de la v243 (attendu).

### 2. Équilibrage — cible 20–40 % atteinte sur A et sur le jeu neuf C

- **Méthode** : même protocole que la v243 — page fraîche par lot, `requestAnimationFrame` désactivé, `tests/sim.js` (`window.__sim`), PRNG mulberry32, pas 1/30 s, 18 bots, 3 profils (prudent, moyen, agressif), 12 graines, 560 s max. Réglage uniquement sur A ; C neuf sert seulement de validation, aucun réglage sur C. Aucune constante de gameplay, de dégâts ou d'IA modifiée pour ces chiffres.
- **Jeu A (réglage, 101–112)** : **12/36 = 33 %** — prudent 7/12 (58 %), moyen 2/12 (17 %), agressif 3/12 (25 %). Défaites (24) : brume 15 (9 pulse du sommet, 6 brume extérieure), bots 9.
- **Jeu neuf C (validation, 501–512)** : **13/36 = 36 %** — prudent 8/12 (67 %), moyen 5/12 (42 %), agressif 0/12 (0 %). Défaites (23) : brume 14 (11 pulse du sommet, 3 brume extérieure), bots 9.
- **Limite honnête** : les deux lots sont dans la cible, mais l'agressif reste à 0/12 sur C et 15/24 défaites de A (14/23 sur C) sont des morts dans la brume. C'est un pilote simulé, pas un joueur humain.
- Détail brut des 72 parties : `tests/v244/sim-results.json`.

### 3. Effets de sorts — ajoutés en v243, rejoués sur v244 (conformes)

Ajouts en v243 (spec `references/drive/Runefall - animations des sorts.md`), rejoués le 20 décembre sur v244 : page fraîche 1280×720, pas 1/30 s, cible isolée à 100 PV sur une allée dégagée sans obstacle ni rampe, télégraphes 0,8 s et temps de vol inclus, `R.renderNow()` avant lecture des visuels. **Mêmes effets, aucune correction nécessaire.** Captures : `v244-01` à `v244-09`.
- **Pluie de Givre (`eev`)** : bloc de glace fissuré + croûte au sol + corps figé semi-transparent bleuté. Vérifié v244 : `freeze 0,67 s`, `iceBlock.visible`, `bodyMat.opacity 0,55`, `transparent true`, fissures `0,78` (formule dynamique 0,62–0,94 ; 0,66 en v243), bot à 71 PV (3 éclats touchés dont 1 critique). Capture `v244-01-pluie-de-givre.png`.
- **Nuage de Braise (`ffe`)** : braises spiralées + flammes sur les épaules (`e.braiseFx`). Vérifié v244 : `braiseFx.visible`, 4 sprites de flammes, 7 puffs, 7 braises, bot à 85 PV à zone t = 0,9 s (identique v243 ; 93,2 PV au premier tick), brûlure 3,08 dps. Capture `v244-02-nuage-de-braise.png`.
- **Source Bouillante (`eef`)** : fissures orange + vapeur au télégraphe, puis fissures persistantes et gouttes. Vérifié v244 : télégraphe `kind 'geyser'` centré sur la cible, 6 vapeurs, fissures, éruption `launchT 0,85`, `launchH 2,6`, 16 gouttes, fissures persistantes, bot à 80,6 PV. Captures `v244-03-source-bouillante-telegraphe.png`, `v244-04-source-bouillante.png`.
- **Cœur de Fournaise (`fff`)** : anneau de flammes (24 sprites) + 10 braises + sol noirci 4,2 s. Vérifié v244 : bot à 61,3 PV (61 en v243), sol noirci 4,2 s. Capture `v244-07-coeur-de-fournaise.png`.
- **Lame de Marée (`eee`)** : traînée d'eau + flaques + gouttes + `wetT`. Vérifié v244 : traînée et flaques présentes, `wetT 2,17`, `slowTime 2,17`, bot repoussé de 9 m (10 → 19 m du lanceur ; v243 : z 49 → 40). Capture `v244-05-lame-de-maree.png`.
- **Pas de Tempête (`vvv`)** : images fantômes (3) + 10 feuilles + anneaux départ/arrivée + éclat vert. Vérifié v244 : dash de 13 m (0 → 13 m ; v243 : z 64 → 51), bot à 78,7 PV (79 en v243) et poussé de 2,4 m. Capture `v244-06-pas-de-tempete.png`.
- **Brume Tourbillonnante (`vve`)** : silhouettes floues (6) + gouttelettes (8) + lanceur/ennemis à opacité 0,4 dans la zone. Vérifié v244 : 6 silhouettes, 8 gouttelettes, opacité 0,4 joueur et bot (joueur placé dans la zone après le premier tick, la zone étant posée à 12 m), aveuglé 0,78, ralenti 0,58 (`slowMul 0,72`). Capture `v244-08-brume-tourbillonnante.png`.
- **Aile Incendiaire (`vvf`)** : croix d'entailles (lames de vent) et croûte/pointes (éclats de glace) à l'impact + brûlure. Vérifié v244 : 5 lames touchent, 3 fx, brûlure 1,6 s ; bot à 57,9 PV avec une cible centrée contre 74 PV en v243 : même base (5,28 par lame = 6 × 0,88 ; non-critique 5,808 ; critique de précision 10,164 = ×1,75), mais 3 lames passent dans la bande de précision et critiquent. Capture `v244-09-aile-incendiaire.png`.
- Les effets visuels utilisent maintenant `vrand()` (flux séparé) ; les positions qui comptent pour le gameplay (lances de la Pluie d'Obsidienne, champignons de la Forêt Toxique, placements de cristaux) restent sur le PRNG de jeu.
- **Limite** : sur `v244-09`, l'impact reste discret (brûlure visible, entailles peu lisibles) ; les détails sont prouvés par les assertions et les captures `v244-01` à `v244-09` (les anciennes `v243-01` à `v243-09` restent pour l'historique).

### 4. Mobile 844×390 — Surcharge dégagée

- `style-vue.css` : `body.touch-ui #hud #btn-power { bottom: calc(232px + var(--safe-bottom)); }`.
- Mesures `?touch=1` : Surcharge x705 y121 131×37 (bas 158) ; actions x622 y170 206×70 ; TIR x758 y170 70×70 ; Dash x690 y176 60×60 ; joystick droit x704 y252 122×122 ; éléments x8 y201 280×47. Chevauchements Surcharge/actions, /TIR, /joystick, /éléments et actions/joystick : tous `false`. Capture `v243-20-mobile.png`.
- Limite : vérifié en émulation navigateur, pas sur un vrai téléphone.

### 5. Didacticiel — rejoué de bout en bout

- Bugs corrigés : l'étape `beam` exigeait `p.alt >= 1` (retiré) ; le clic sur une carte élément validait à tort l'étape bonus `talent` (`resolveTalentChoice` n'appelle `tutComplete('talent')` que si `card.cat !== 'elem'`).
- Parcours réel (clavier et souris réels) : `move → look → fire → crystal → element → talent → beam → under` validées dans l'ordre. Fin : `tutorial {active:false, done:true}`, nouvelle partie (niveau 0, XP 0, loadout vide, 118 PV), toast « Didacticiel terminé ! Bonne chance dans l'arène. », `#tuto-box` masqué, HUD visible. Captures `v243-10-didacticiel-element.png`, `v243-11-didacticiel-termine.png`.
- Rejeu depuis le menu vérifié (étape 0 « Se déplacer », « Passer · K ») : `v243-12-didacticiel-rejoue.png`. Bouton Passer : confirmation « Passer le didacticiel ? » → « Passer et jouer » → `tutorial.active=false`, nouvelle partie, toast « Didacticiel passé : à vous de jouer ! ».
- Durée : ~15 s de temps de jeu (horloge murale ~120 s sur la VM à ~3 i/s, à cause du rendu logiciel).

### 6. Aide à la visée mobile — rejouée sur v244 (cible isolée, identique à la v243)

- Rejeu v244 (page fraîche 844×390 `?touch=1`, cible isolée `Test vv`, forçage `R.forceAimAssist`) : **toutes les mesures ci-dessous sont identiques à la v243** (`tests/v244/sim-results.json`, section `aideViseeMobile`). Réglages : activée, normale, cône 7°, portée 24 m.
- Cônes 3D : faible 6° (accroche max 5,99°, dernier angle horizontal actif 5,6°, premier inactif 5,65°), normal 7° (6,98°, 6,65°, 6,7°), forte 8° (7,98°, 7,7°, 7,75°).
- Portées : faible 18 m (17,5 accroche / 19 non), normale 24 m (23,5 / 25), forte 30 m (29,5 / 31).
- Ligne de vue : obstacle (31,86 ; 10,35 ; r 1,8), `losBetween false` → pas d'accroche ; en champ libre à 10 m → accroche. Mauvais étage (bot alt 1, joueur alt 0) → pas d'accroche.
- Activation : réglage activé → accroche, désactivé → non ; `forceOff` → non, `forceOn` → oui.
- Accroche : visée à 185° (5° d'écart), verrou 5,43° ; projectile avec aide à 180° (centre du corps), sans aide à 185°, corps du joueur à 180°. Sorts directs : `base, feu, eau, vent, vv, ev, eev, vvf`.

### 7. Bots et brume — audit 101–112 rejoué sur v244 (aucune correction nécessaire)

- **Audit bots** (12 graines A 101–112, profil moyen, 480 s, `botAudit`) : 0 bot coincé (immobilité max 2,5 s ; seuil de signalement 10 s), 0 violation d'obstacle (dépassement max 0), 0 traversée de rampe ; 456 entrées / 397 sorties sous le toit, toutes les graines y passent et en ressortent (l'écart = bots encore vivants sous le toit à la fin) ; 5 025 s cumulées sous le toit. Les 12 parties redonnent exactement les lignes « moyen » du lot A de l'équilibrage v244 (issue, durée, cause, éliminations, vivants) : l'audit ne perturbe pas le déroulé.
- **Justice** : 0 dégât pendant la grâce de spawn 15 s (12 parties + 3 parties immobiles de 70 s ; premier dégât au plus tôt à 18,7 s en actif ; en immobile, graine 101 touchée à 44,8 s, graines 102 et 103 non touchées avant 70 s) ; au plus 2 bots sur le joueur (1 max à l'altitude 0) ; niveau max des bots au spawn 0.
- **Lignes de vue** : tout tir de bot est conditionné à `hasLineOfSight(b.alt, b.x, b.z, target.x, target.z)` (`script.js` l. 8145) et l'acquisition passe aussi par `botCanSee` (l. 7665-7670). Test aide à la visée sur l'obstacle support (31,86 ; 10,35 ; r 1,8, alt. 0) : `losBetween false`, pas d'accroche derrière l'obstacle, accroche en champ libre à 10 m (`Test fff`, 2,12°, 10,01 m). Test dynamique avec un vrai bot (Milo Brindepousse, novice, base) : 5 s (150 pas) de l'autre côté de l'obstacle → 0 ciblage du joueur, 0 tir, 0 PV perdu ; 5 s en champ libre à 10 m → 150 pas de ciblage, 3 tirs, 9,6 PV perdus.
- **Poison non cumulable** : `applyPoison` passe par `applyIgnite` (un seul `dot` par entité). Vérifié sur v244 avec `R.testPoison` (cible = bot 0 gardé à 3 m du joueur, même étage, IA gelée pour éviter la rupture du dot au-delà de 26 m) : après 3 applications (1, 3 puis 2 piles ; durées 1 s puis 2,5 s), un seul dot, DPS inchangé 3, durée plafonnée à 2,5 s (le `maxTime` d'origine est conservé), disparu après ~2,8 s de plus. Chiffres identiques à la v243.
- **Brume progressive** : 12 paliers `[72, 62, 53, 46, 40, 35, 29, 21, 14, 7.5, 3, 0]`, un toutes les 45 s, transition 8 s. Mesuré : t=1 phase 0 (72, prochain rétrécissement 45 s) ; t=46 phase 1 (71,67 → 62, prochain 90 s) ; t=99 palier 2 (53, prochain 135 s). Identique à la v243.
- **Conclusion** : la séparation des flux aléatoires n'a dégradé aucun de ces contrôles. Les écarts de compteurs avec la v243 (entrées/sorties, temps sous le toit, premier dégât) viennent de la nouvelle séquence de tirages de jeu, pas d'une régression.

### 8. Sons en 3 phases — vérifiés par instrumentation en v243, rejoués sur v244 (20/20), pas écoutés

- Rejeu v244 : instrumentation WebAudio (`createOscillator` / `createBufferSource`), déverrouillage par un vrai clic (`audio.unlocked true`, volume 0,6). **20/20 combinaisons** (base, 3 éléments seuls, 6 paires, 10 triples) : chaque tir crée 3 tons aux rapports `f` (0,12 s), `1,3f` (0,10 s), `0,55f` (0,22 s), programmés à t+0, t+0,09 s et t+hit (0,15 à 1,2 s selon le sort), plus 3 bruits (0,11 / 0,19 / 0,27 s) et le son propre du sort (2 à 3 nœuds ; 8 à 9 nœuds par tir). Muet → 0 nœud créé (`osc 0`, `src 0`). **Identique à la v243** (`tests/v244/sim-results.json`, section `sons`).
- **Limite** : aucun son n'a pu être écouté à l'oreille (VM sans sortie audio) ; c'est une preuve de déclenchement et de timbre programmé, pas un avis d'oreille.

### 9. Performances et console

- **Console : 0 erreur, 0 exception** sur les tests de la vague 243 (didacticiel, mobile, 72 simulations), sur les tests d'invariance et les lots A/C de la vague 244, sur l'audit bots/brume rejoué en v244 (12 graines, poison, brume, lignes de vue) et sur les rejeux v244 de l'aide à la visée, des sons et des 8 effets (contrôle console dédié : 8 sorts + `vv`, 21 s de jeu simulé, 0 message).
- **60 i/s PC et 30 i/s téléphone réels : non vérifiés.** Seuls les coûts CPU par image mesurés en v242 sur la VM sans GPU sont disponibles (PC 1280×720 : 3,43 ms ; mobile 844×390 : 8,41 ms). Les images/s affichées par la VM logicielle ne sont pas représentatives.

## Non fait / limites

- Pas de test sur matériel réel (vrai téléphone, GPU réel) ni de playtest humain.
- FPS réels 60/30 non mesurés ; sons non écoutés.
- Équilibrage inégal selon les profils simulés (agressif 0/12 sur C) et défaites encore majoritairement liées à la brume (15/24 sur A, 14/23 sur C).
- Tout le build v244 est mesuré sur la même version : invariance, équilibrage A/C, audit bots/brume, aide à la visée mobile, sons et effets (`tests/v244/sim-results.json`). Le didacticiel et la Surcharge mobile restent mesurés en v243 (code et captures inchangés, aucun élément v244 ne les touche).
- Captures `v243-08` et `v243-09` peu démonstratives ; les rejeux v244 (`v244-01` à `v244-09`) les remplacent.
- Aucune publication, aucun push, aucun commit ; zip de sauvegarde non régénéré.

## Captures (`captures/`, 1280×720 sauf mobile 844×390)

Rejeux v244 : `v244-01-pluie-de-givre.png` · `v244-02-nuage-de-braise.png` · `v244-03-source-bouillante-telegraphe.png` · `v244-04-source-bouillante.png` · `v244-05-lame-de-maree.png` · `v244-06-pas-de-tempete.png` · `v244-07-coeur-de-fournaise.png` · `v244-08-brume-tourbillonnante.png` · `v244-09-aile-incendiaire.png`. Vague 243 (didacticiel, mobile, historique des effets) : `v243-01` à `v243-09` · `v243-10-didacticiel-element.png` · `v243-11-didacticiel-termine.png` · `v243-12-didacticiel-rejoue.png` · `v243-20-mobile.png`.
