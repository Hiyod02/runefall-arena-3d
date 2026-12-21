# Runefall Arena 3D — Rapport final (v245, version actuelle)

Date : 21 décembre 2026. Version actuelle publiée sur le dépôt GitHub public `Hiyod02/runefall-arena-3d` (branche `main`, commit `d4a1268`) ; rien n'est publié sur itch.io ni sur un autre site. Build : `index.html` pointe `style.css?v=240`, `style-vue.css?v=245&r=2` et `script.js?v=245&r=4`. Archive publiée : `runefall-arena-3d-v245.zip` (69 fichiers, 1 871 759 octets) ; l'archive précédente `runefall-arena-3d-v3.2.zip` (v244) est conservée. Les tests (`tests/`), captures et sauvegardes restent locaux et ne sont pas dans le dépôt.

## Archives et rapports liés

- **Version actuelle** : ce rapport v245. Rapport détaillé de la vague : `tests/v245/RAPPORT-v245.md` (local, avec `tests/v245/sim-results.json`, `tests/v245/tests-tactiles-v245.json` et 21 captures dans `tests/v245/captures/`).
- **Rapport final v244 (archivé)** : [archives/RAPPORT-FINAL-v244.md](archives/RAPPORT-FINAL-v244.md). Il décrit la vague 244 (hasards séparés, A/C, audit bots/brume, aide à la visée, sons, effets, mobile, didacticiel) et ne doit plus être lu comme l'état de la version actuelle.
- **Rapport historique par vague (v150 → v245)** : [RAPPORT-FPS.md](RAPPORT-FPS.md). Les sections § 1 à § 13 sont conservées pour l'historique et les renvois du README ; le § 14 résume la v245. Les mentions FPS, première personne, joystick droit ou 6 combinaisons de ce document concernent les versions anciennes (v150 à v244).
- Les liens du README vers `RAPPORT-FINAL.md` et ses renvois à `RAPPORT-FPS.md` restent valides.

## Ce qui est fait en v245, avec preuves

### 1. Progression et XP

- Progression inchangée : départ niveau 0, choix d'élément aux niveaux 1, 4 et 7, cartes en bas sans pause.
- Barème joueur : `XP_PLAYER_TABLE = [0, 190, 230, 290, 340, 240, 260, 290, 420, 480, 540, 600]` ; cumul 190 / 1 050 / 1 840 XP pour les niveaux 1 / 4 / 7.
- Sources : cristaux +5 (jardins), +5 (terrasses), +6 (sommet), +3 (cristal d'élimination) ; élimination `(75 + 6 × niveau de la cible) × 1 / 1,7 / 2,4` selon l'altitude ; coffre d'Aether +130 XP ; aucun XP passif immobile. Les bonus Pip (+6 %) et d'équipement s'appliquent ensuite dans `gainXp`.
- Simulation (`tests/sim.js`, graines fixes, autopilote clavier/souris par API, pas 1/30 s, 560 s max) : **132 parties complètes** + 220 graines immobiles 4 s.

| Profil | n | Médiane niveau 1 | Médiane niveau 4 | Médiane niveau 7 | Parties avec niveau 7 | Médiane fin |
|---|---:|---:|---:|---:|---:|---:|
| moyen (référence) | 36 | 34,6 s | 128,1 s | 299,4 s | 24/36 | 341,5 s |
| prudent | 36 | 36,5 s | 127,5 s | 306,1 s | 30/36 | 447,8 s |
| agressif | 36 | 31,9 s | 121,9 s | 266,4 s | 9/36 | 252,8 s |
| cristaux seuls | 24 | 57,5 s | 199,5 s | 379,4 s | 4/24 | 362,4 s |

- Détail par graine : `tests/v245/sim-results.json` (local).

### 2. Anomalie « 8/240 XP à 00:02 » corrigée

- Cause en v244 : départ fixe à (0, 58) et cristaux aléatoires pouvant apparaître dans le rayon d'aimantation de 5,4 m ; 14/220 graines immobiles auto-ramassaient un cristal en 0,03–2,8 s (8,5–9,8 XP).
- Correctif : départ tiré dans l'anneau des jardins r 47–59 m (3 m dégagés, 40/40 départs distincts, r 47,02–58,36) ; aucun cristal aléatoire à moins de 12 m du départ (11,5 m pour les groupes) ni à moins de 11 m du joueur (10,5 m pour les groupes) ; groupe de départ à ≥ 7,2 m.
- Vérification : 220 graines immobiles 4 s → **0 XP**, 0 niveau, cristal le plus proche mesuré à 6,17 m.

### 3. Contrôles téléphone et caméra

- **Stick gauche uniquement** : il déplace le personnage et l'oriente (`p.facing` lissé 14/s, `aimX/aimZ` recalculés devant lui). Plus de joystick droit (`#aim-joystick` absent) ni de rotation par glissement du doigt.
- **Caméra fixe** : `camState.yaw = π` (nord en haut), vue du dessus inclinée 58°, distance 23,5 m, décalage avant réduit à 1,2 m, suivi lissé en position (9,5/s) et cible (12/s).
- **Gros bouton d'attaque** 100×100 px : icône, libellé et couleur du combo — base `montee-niveau.webp` / « ATTAQUE » / `#ffe2b0` ; Feu `element-feu.webp` / « Feu » / `#ffb066` ; Feu+Eau `feu-eau.webp` / « Feu + Eau » / `#f1f7fa` ; Feu+Eau+Vent `feu-eau-vent.webp` / « Feu + Eau + Vent » / `#e6c8ff`. Le tir part dans la direction du personnage.
- **Aide à la visée tactile** : réglage par défaut « Normale » = 18° de demi-angle (36° de cône total), portée 24 m (Faible 12°/18 m, Forte 24°/30 m), même étage et ligne de vue libres, accroche sur le centre du corps, corrige tous les sorts tactiles et aligne `p.facing` sur le tir corrigé.
- Rejeu final sur cible isolée : verrou actif à 15,22° / 8,01 m, inactif à 26° / 8 m ; tir brut à -120,00° pour un facing à -120° ; tir assisté à -105,00° pour une cible à -105,00° (bot 100 → 77,3 PV) ; combo Feu+Eau+Vent : orbe `etherorb` à -105,02° pour un facing à -105° (écart 0,02°).

### 4. DASH, SAUT et boutons tactiles

- DASH et SAUT 50×50 px empilés à gauche de l'attaque ; Surcharge 131×37 px au-dessus, sans chevauchement ; boutons masqués hors partie et sur PC. Bouton plein écran du HUD masqué en tactile.
- Deux défauts corrigés pendant le rejeu final : au repos, le DASH suit l'orientation du personnage (`player.facing`, `sin/cos`) et non plus le nord de la caméra fixe ; la recharge redonne la dernière charge (`dashCharges ?? 1` au lieu de `|| 1`, qui bloquait la recharge quand le maximum était de 1).
- Vérifié : facing 90° → dash à 90° (+6,2 m sur x) ; facing 180° → dash à 180° (-6,2 m sur z) ; facing -105° → dash à -105,01° ; charges 1 → 0 puis retour à 1 après 3,05–3,15 s de temps de jeu ; SAUT : `airY` 0 → 0,84 m, retour au sol.

### 5. Cartes de niveau, HUD et étiquettes

- **Tactile** : icône 24 px, description sur 2 lignes et « Rang x/3 » réaffichés ; panneau élargi et recentré (500 px à 844×390, 430 px à 740×360), sans chevauchement avec stick, DASH, SAUT, Surcharge ou attaque ; toasts masqués pendant le choix ; carte unique du niveau 7 centrée (280 px).
- **Desktop** : cartes remontées à 92 px du bas (plus de chevauchement avec le panneau d'éléments), toasts au-dessus des cartes, carte unique centrée (300 px).
- **Rejeu tactile** : taps réels sur Feu (niveau 1), Eau (niveau 4) et Vent (niveau 7) → loadouts `[feu]`, `[feu, eau]`, `[feu, eau, vent]`, bouton d'attaque mis à jour (icône, libellé, couleur), `state = playing`, pause masquée.
- **HUD** : indicateur de direction du coffre dans une bande centrale dégagée (844×390 : [407, 151, 123, 28] ; 740×360 : [413, 77, 123, 28]).
- **Étiquettes de bots** : bornées dans l'écran et sous le bandeau HUD haut (haut ≥ 84 px tactile, 82 px desktop ; boîte mesurée [358, 83, 486, 109] dans 844×390).

### 6. Grimoire et menu

- Les 17 nœuds (16 sorts + Apprenti) affichent leur vraie icône, leur nom et une fiche complète, sans « ??? » ; légende « Découvert (compte) / Prochain palier de compte / Verrouillé (niveau à atteindre) » ; bandeau simplifié « Compte niveau X · … · en partie : choix d'élément aux niveaux 1, 4 et 7 » ; recettes regroupées (« Feu ×2 ») ; titre desktop sur une ligne.
- En tactile, le Grimoire s'ouvre à l'échelle 0,73 (844) ou 0,68 (740), centré sur le départ : 7 nœuds du cœur lisibles (101×79 px à 844, 94×73 px à 740), pan/zoom et « Recentrer » pour le reste.
- Menu : bloc « PROGRESSION EN PARTIE — Niveaux 1 · 4 · 7 », sous-titre « 16 sorts · 3 branches ».

### 7. Didacticiel tactile

- 8 étapes, textes mis à jour (plus de joystick droit ni de rotation caméra) ; l'étape « orienter » se valide en poussant le stick.
- Rejeu final : départ étape 0 « Se déplacer » ; un vrai glissement du stick vers la droite valide `move` puis `look` et affiche l'étape 2 « Tirer » avec le texte tactile du gros bouton et du cône ; au relâchement, stick recentré.

## Preuves et vérifications

- **Rejeu fonctionnel tactile final** sur la build `style-vue.css?v=245&r=2` / `script.js?v=245&r=4` : Chromium headless (WebGL logiciel), viewport 844×390, `?touch=1`, événements tactiles réels via CDP ; mesures dans `tests/v245/tests-tactiles-v245.json` (local) et `tests/v245/RAPPORT-v245.md` § 8.
- **Revue visuelle** : 21 captures réelles dans `tests/v245/captures/` (desktop 1280×720, tactile 844×390 et 740×360) : menu, Grimoire, fiches, HUD de base, cartes niveaux 1/4/7, HUD combo complet, bouton d'attaque aux 4 états.
- **Contrôles de build** : `node --check script.js` et `tests/sim.js` OK ; JSON valides ; README, FICHE-ITCH et archive v245 vérifiés (69 fichiers, `unzip -t` OK, mêmes membres que le dossier local).
- **Vérification de l'archive publiée** (21 décembre 2026) : `runefall-arena-3d-v245.zip` téléchargée depuis GitHub, extraite dans un dossier temporaire, servie en local et chargée dans Chromium en 844×390. `index.html`, `style-vue.css` (111 règles chargées), `style.css`, `script.js` et `vendor/three.module.min.js` répondent 200 ; les 55 images `assets/**/*.webp` se chargent et se décodent (256×256 minimum) ; le menu s'affiche, un clic sur JOUER démarre la partie (`state = playing`, HUD visible, temps `00:01`, 20 vivants, vie `118 / 118`) ; aucune erreur console, aucune erreur de page, aucune requête échouée, aucune réponse 4xx/5xx.

## Limites

- Pas de test sur téléphone physique, ni Safari iOS / Chrome Android réels, ni GPU réel ; WebGL logiciel de la VM uniquement.
- Multi-touch simultané (stick + attaque + dash en même temps), ressenti et latence non mesurés ; l'ergonomie réelle du pouce reste à valider.
- En rendu logiciel headless, le temps de jeu avance moins vite que le temps réel (recharge DASH mesurée à 7,8 s murales pour 3,05–3,15 s de jeu).
- L'équilibrage est simulé avec l'autopilote clavier/souris par API, pas avec le contrôle tactile ; les médianes tactiles réelles peuvent différer. Le profil agressif reste dispersé (9/36 atteignent le niveau 7).
- 60 i/s PC et 30 i/s téléphone réels non mesurés ; sons non écoutés (instrumentation WebAudio seulement).
- Les tests, captures, sauvegardes et journaux locaux ne sont pas publiés dans le dépôt GitHub ni dans l'archive.

## Fichiers et publication

- **Fichiers du jeu v245** : `index.html`, `style-vue.css`, `script.js` (modifiés) ; `style.css`, `assets/` (55 WebP), `chargement.webp`, `vendor/three.module.min.js` (inchangés). Documentation : `README.md`, `FICHE-ITCH.md`, `RAPPORT-FINAL.md`, `RAPPORT-FPS.md`, `archives/RAPPORT-FINAL-v244.md`.
- **Archive** : `runefall-arena-3d-v245.zip` contient `README.md`, `index.html`, `style.css`, `style-vue.css`, `script.js`, `chargement.webp`, `vendor/` et `assets/` (69 entrées) ; elle ne contient ni tests, ni rapports, ni `FICHE-ITCH.md`, ni sauvegardes. L'ancienne archive `runefall-arena-3d-v3.2.zip` reste dans le dépôt.
- **Dépôt GitHub** : `Hiyod02/runefall-arena-3d`, branche `main`, commit `d4a1268` (21 décembre 2026). Aucune autre publication.
