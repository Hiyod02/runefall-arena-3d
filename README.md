# Runefall Arena 3D — V3.2 (refonte session 3)

FPS battle royale magique en HTML5 / Three.js (PC et téléphone). Version du jeu : **v229** (session 3 : bots élémentaires lisibles, équilibrage sur graines fixes, didacticiel refait en 8 étapes, finitions ; `index.html` pointe `style.css?v=229` et `script.js?v=229`). v188 = équilibrage d'origine de la session 3 ; v189–v191 = didacticiel ; v192–v221 = reprise de l'équilibrage du coffre (règles dans `script.js`) ; v222 = correctif de trajectoire des bots au bord des rampes ; v223–v229 = rééquilibrage des combinaisons (`vvf` nerfée, `vv` laissée d'origine). Mesures au § 10 de `RAPPORT-FPS.md`.

## Refonte session 3 — bots élémentaires, équilibrage prouvé, finitions (non publiée)

- **Sauvegarde d'avant session** : `backups/v179/` + `runefall-arena-3d-v179-sauvegarde.zip` (sha1 `10e9af2722daffde0b29aa60819e4a223636cf00`).
- **Bots élémentaires** : élément dominant visible de loin (robe et chapeau teintés à 68 %, cône / anneau / orbe du bâton à la couleur de l'élément, anneau au sol) ; au-dessus de la tête à moins de 28 m : icône d'élément + nom + barre de vie (`.np-elem`). Alt. 0 et dessous : paires seulement, 1 bot max cible le joueur, réaction lente, tirs souvent ratés (`lowMiss`), télégraphe au sol 0,8 s conservé. Alt. 1 et sommet : 2 bots max sur le joueur, couvertures et rampes. Sommet : un champion (ou la Légende) peut lancer une combinaison à 3 éléments, annoncée dès qu'on approche (toast « Champion du sommet : … » + toast de zone + son, 24 s de récupération) ; échappatoire par les rampes ou le dessous. Les bots se battent entre eux, fuient sous 25–30 % de vie, vont chercher la relique de soin des terrasses (+35 % PV, réapparition 26 s) et contestent le coffre. Effets dans le temps non cumulables (inchangé).
- **Équilibrage** (v188) : `BOT_DMG_ALT = [0.42, 0.80, 1.55]`, `BOT_TIER_HP` champion 1,35 / légende 1,55, seuils de fuite prudent 0,30 / agressif 0,22 / pillard 0,25, accès au coffre des bots à 140 s (pillard) / 160 s + contestation dans 26 m, combinaisons Éclats de glace (`ev`) et Eau+Eau (`ee`) amorties. Protocole et résultats au § 9.10 de `RAPPORT-FPS.md` et dans `tests/s3/`.
- **Didacticiel** : 8 étapes (bouger, combiner, tirer, toucher, carte sans s'arrêter, monter, voir le faisceau, fuir par le dessous), 4 cristaux de 70 XP, guide par flèche, rejouable depuis le menu ; parcours réel mesuré ≈ 5,5 s de temps de jeu (objectif < 60 s). Écran « Combinaisons » sur 10 avec effets simples, toast à chaque découverte, aide PC / téléphone selon l'appareil.
- **Finitions** : nom « Runefall Arena 3D » harmonisé partout (liste au § 9.15), plein écran interne au clic réel, écran « Tourne ton téléphone » avec pause, qualité automatique (ombres coupées et particules réduites sur téléphone), sons distincts par élément / paire / triple et son de brume dédié, volume et muet dans les paramètres, textes itch.io en français dans `FICHE-ITCH.md`, captures `captures/s3-*.png`.
- **Preuves** : `tests/s3/setA-*.json`, `setB-*.json`, `audit.json` (v229) ; `combos.json`, `audit-v188.json` (v188) ; `combos-ext.json` ; archives `audit-v221.json`, `audit-v222.json`, `set*-v221.json`, `set*-v222.json` ; détail aux § 9 et § 10 de `RAPPORT-FPS.md`. Rien n'est publié ni commité.

## Reprise de l'équilibrage — coffre et combinaisons imposées (v192–v229, non publiée)

- **Coffre du sommet** : un ouvreur (`owner`) ; lui seul fait progresser le coffre ; le joueur peut reprendre la main ; un autre bot dans le cercle ne bloque que l'ouverture du joueur. Un bot n'ouvre seul que s'il est calme (aucune cible visible à moins de 9,5 m, pas de coup reçu depuis 1,2 s), avec assez de vie, sans autre bot campant dans l'anneau, après 175 s (pillard) ou 205 s. Pause 0,9 s quand l'ouvreur est touché ; abandon (progression à 0, toast) si le cercle reste vide 5 s ou si l'ouvreur meurt ou quitte le sommet. Les bots du sommet ciblent l'ouvreur (visible à moins de 18 m) et accourent dès 4 % de progression. **La Légende gardienne** reste dans le cercle (patrouille 2,2–3,8 m) et ne poursuit qu'à moins de 12 m : impossible d'ouvrir sans l'éliminer ou l'entraîner au loin.
- **Correctif v222** : l'audit v221 montrait 1 bot immobile 143 s (graine 110, bot 6 coincé tête baissée contre le corps de la rampe ouest, sous le toit). Le contournement des rampes s'amorce 1,4 m avant le bord haut et s'applique aussi aux bots qui vont prendre la rampe. Audit v222 : **0 bot immobile (immobilité max 1,1 s), 0 violation d'obstacle, 0 traversée de rampe**.
- **Résultats v222** (relance A/B après le correctif, 12 graines par profil) : coffre **22/36 sur A (61 %)**, **29/36 sur B (81 %)**, **51/72 (71 %)** ; ouvert par un bot 17 fois (24 % des parties) ; **victoires 40/72 (56 %)** (A 17/36, B 23/36) ; niveau 5 : 66/72 ; niveau 2 médian 31,1–35,1 s ; vivants médians 15–16 à 120 s et 6–9 à 240 s ; ≤ 2 bots sur le joueur, ≤ 1 à l'altitude 0. Les tableaux v221 étaient périmés (+9 victoires avec le correctif).
- **Combinaisons imposées sur 20 graines (301–320)** : `vv` **19/20 (95 %)**, `vvf` **15/20 (75 %)**, `eee` 9/20 (45 %, saine). `vvf` est nerfée (2,8 s, 5 × 6 dégâts, 17 m, 46 m/s, critique + 5 %) et passe à **10/20 (50 %)** en combo imposé ; nerf gardé.
- **`vv` non rééquilibrée** : dix réglages testés (32 → 8 dégâts/s) ; le taux en combo imposé baisse (18, 16, 15, 14, 8/20) mais chaque nerf casse la rotation (**A 9/36** à 10,5 dégâts/s, **A 11/36 et B moyen 1/12** à 16 dégâts/s) car `vv` est la seule paire Vent et 3 bots (Nina, Oscar, Yuna) ne jouent qu'elle. Stats d'origine restaurées en v229 ; il faut découpler les bots Vent de `vv` avant de la baisser.
- **Version finale v229** (= v222 + `vvf` nerfée) : coffre **25/36 sur A (69 %)**, **28/36 sur B (78 %)**, **53/72 (74 %)** ; ouvert par un bot 17 fois (24 % des parties) ; **victoires 32/72 (44 %)** (A 13/36 : 6, 4, 3 ; B 19/36 : 8, 3, 8) ; niveau 5 : 66/72 (92 %) ; niveau 2 médian 31,1–35,1 s ; vivants médians 15–16 à 120 s et 8–9 à 240 s ; ≤ 2 bots sur le joueur, ≤ 1 à l'altitude 0 ; audit v229 : 0 bot immobile, 0 violation. Écarts restants : coffre 74 % (cible ≈ 1/2), A agressif et B moyen à 25 % de victoires.
- **Preuves** : `tests/s3/setA-*.json`, `setB-*.json`, `combos-ext.json`, `audit.json` (v229) ; archives `set*-v221.json`, `set*-v222.json`, `combos.json`, `audit-v188.json`, `audit-v221.json`, `audit-v222.json` ; § 10 de `RAPPORT-FPS.md`.


## Refonte session 2 — 3e emplacement, 10 combinaisons, coffre du sommet (non publiée)

- **Sauvegarde d'avant session** : `backups/v151/` + `runefall-arena-3d-v151-sauvegarde.zip` (sha1 `8dc22a0915e888f73122e279c933ff425dd5f0f7`).
- **3e emplacement d'élément** : débloqué au niveau 5 ou en ouvrant le coffre du sommet (le premier des deux), annoncé à l'écran (toast doré, flash, son) ; 3 emplacements visibles dans le HUD. **R** / **F** changent les emplacements 1 et 2, **G** active puis fait défiler le 3e ; boutons tactiles des 3 emplacements. L'ordre de saisie ne change pas le sort (clés triées feu < eau < vent) → exactement 10 combinaisons à 3 éléments.
- **Les 10 combinaisons à 3 éléments** (recharges 2,2 à 4,6 s, contre 0,34 à 1,55 s pour les paires ; télégraphe au sol 0,8 s avant chaque zone) : Feu+Feu+Feu Cœur de Fournaise, Eau+Eau+Eau Lame de Marée, Vent+Vent+Vent Pas de Tempête, Feu+Feu+Eau Nuage de Braise, Feu+Feu+Vent Serpent de Flamme, Eau+Eau+Feu Source Bouillante, Eau+Eau+Vent Pluie de Givre, Vent+Vent+Feu Aile Incendiaire, Vent+Vent+Eau Brume Tourbillonnante, Feu+Eau+Vent Équilibre d'Éther. Toast à la première découverte ; bouton « Combinaisons » dans le menu (écran x / 10 : 10 tuiles à 3 éléments + les 6 paires, sauvegardé dans le profil). Bots : paires aux alt. 0 et 1 ; au sommet seulement, 6 bots sur 7 ont une combinaison à 3 éléments (dégâts amortis ×0,62 sur le joueur).
- **Coffre du sommet** : faisceau doré vertical (halo + cœur, 30 m au-dessus du coffre, descente sous le sommet visible depuis le dessous de la montagne par les ouvertures) ; objectif « Coffre · distance · monter » activé / désactivé par **C** ou en cliquant le marqueur (aucune flèche permanente). Ouverture : rester 5 s dans le cercle au sol (rayon 4,2 m), anneau de progression ; sortir met en pause sans remettre à zéro, les dégâts n'annulent rien, un bot dans le cercle bloque la progression (un bot seul ne fait avancer le coffre que s'il est venu l'ouvrir, après 95 s pour un pillard / 110 s sinon). Annonce au départ et quand quelqu'un commence (avec distance). Récompense : soin complet, bouclier +45 (25 s), 3 cartes en bas sans pause : 3e emplacement s'il est verrouillé, sinon pouvoir élémentaire rare / dash renforcé / niveau gratuit. Un seul coffre par partie ; il disparaît avec son faisceau.
- **Objectifs par altitude** : alt. 0 et dessous = cristaux, couvertures, zone d'apprentissage ; alt. 1 = relique temporaire (autel près de (27, −7) : +15 % de vie, +20 % de dégâts, +12 % de vitesse pendant 20 s, réapparaît 45 s après) ; alt. 2 = coffre. Un seul événement : pluie de cristaux vers 2 min (120 s, 32 s) sur une altitude tirée au sort, annoncée par un faisceau violet / cyan différent de celui du coffre.
- **Équilibrage (v179)** : grâce de spawn 15 s, 1 bot max sur le joueur à l'alt. 0, 2 max au sommet, effets dans le temps non cumulables, `XP_PLAYER_TABLE = [0, 195, 270, 380, 360, 450, 480, …]`, `ALT_XP_MULT = [1, 1.7, 2.4]`, `CRYSTAL_TARGET = [40, 32, 18]`, duels bots↔bots `BOT_VS_BOT = 0.47`.
- **Mesures et preuves** : 12 graines fixes 101–112 (`tests/sim-s2-main.json`, `tests/sim-s2-audit.json`, `tests/sim-s2-refvv.json`, `tests/sim-v151-verify.json`), mapcheck avec test de pente de rampe (`tests/mapcheck.js`, `tests/mapcheck-player-result.json`), captures `captures/s2-*.png`, détail au § 8 de `RAPPORT-FPS.md`. Rien n'est publié ni commité.

## Refonte carte v151 (collisions, arène agrandie, dessous ouvert)

- **Collisions d'abord** : les 4 rampes (`r01s`, `r01w`, `r12n`, `r12e`) sont solides sur toute leur emprise et leur sommet arrive pile au bord de la dalle (plus de falaise ni de garde-corps traversé). Falaises, garde-corps de terrasse, poteaux (18 : 10 `support` r 33,5 et 8 `tall` r 20,5), rochers, ruines et coffre bloquent le joueur et les bots ; la caméra reste hors roche et hors murs, y compris sur les rampes. Les projectiles butent sur les poteaux et sur la pente des rampes, les zones (bombe, vapeur, tornade) sont coupées par les poteaux, et rien ne touche un étage voisin. Les reculs (Jet torrentiel, vague d'eau du dash) passent par le déplacement collisionné : plus de téléportation dans un obstacle ou une rampe.
- **Arène agrandie** : rayon 58 → 72 m (+24 %), terrasse 34 → 42 m, sommet 20 → 25 m (surface au sol ×1,55). Trois altitudes lisibles : jardins (alt. 0), terrasse annulaire (alt. 1, y 7,5), sommet et coffre (alt. 2, y 15,5). Brume (`MIST_SEQ` 72 → 0), portails, pièges, cristaux, traînées et spawns (joueur en (0, 58), bots jamais collés au bord ni à moins de 5,5 m l'un de l'autre) adaptés à la nouvelle taille.
- **Dessous de montagne ouvert** : tout l'espace sous la terrasse et le sommet (r < 42, alt. 0) est un rez-de-chaussée vide et traversable de part en part (84 m de diamètre, traversée mesurée en 8,23 s), éclairé par 4 lampes et des poussières cyan, sol bleu nuit et plafond violet. Seuls des poteaux espacés, quelques rochers bas, des cristaux (dont sous le toit, avec une traînée qui y mène) et des couvertures légères : aucune cloison. Les bots y entrent, y chassent et en ressortent.
- Mesures et preuves : `tests/mapcheck.js` (rampes, chocs, chutes, caméra, traversée, tirs), `tests/sim.js` avec `botAudit` (12 graines fixes 101–112 : 0 bot coincé, 0 violation), captures `captures/v151-*.png`, détail au § 7 de `RAPPORT-FPS.md`. Sauvegarde d'avant session : `backups/v150/` + zip.

## Refonte session 1 (v150)

- **HUD allégé** : plus de minimap, de boussole, de fil des éliminations ni de dernier coup. Restent : vie, XP, niveau, vivants, temps, altitude, brume, objectif avec distance, dash, 2 éléments équipés + combinaison + recharge, bouton Surcharge.
- **3 éléments, 2 emplacements, 6 combinaisons** : Feu+Feu Boule explosive, Eau+Eau Jet torrentiel (repousse et ralentit), Vent+Vent Lame de vent, Feu+Eau Vapeur brûlante (aveugle), Feu+Vent Tornade de feu, Eau+Vent Éclats de glace (gèlent). L'ordre des emplacements ne change pas la combinaison ; toast à la première découverte. Les bots utilisent les mêmes combinaisons.
- **Bots justes** : grâce de spawn 15 s, ciblage à vue (un seul bot vise le joueur à l'altitude 0, deux au-dessus), télégraphe au sol 0,8 s avant chaque zone de dégâts, effets dans le temps non cumulables et décroissants, dégâts des bots ÷ ~3 à l'altitude 0 et croissants avec l'altitude, nom + barre de vie lisibles, flèche rouge franche quand le joueur est touché.
- **Niveaux sans pause** : 3 cartes en bas au centre à chaque niveau (le combat continue), choix au clic, au tap ou aux touches 1 / 2 / 3 ; cartes à effet (Geyser, Rafale, Givre profond, Écho élémentaire, Grand tourbillon, Brouillard aveuglant, Braise rampante, Bouclier d'écume, Source vive, Flux maîtrisé…) et pouvoir majeur Surcharge garanti dès le niveau 5.
- Détails, mesures et captures : voir `RAPPORT-FPS.md` et `captures/v150-*.png`. Sauvegarde d'avant refonte : `backups/v149/` + `runefall-arena-3d-v149-sauvegarde.zip`.

## Lancer le jeu

Le jeu charge des modules ES : sers le dossier avec un petit serveur HTTP, puis ouvre l'adresse dans le navigateur.

```bash
python3 -m http.server 8000
```

Puis ouvrir http://localhost:8000/ (ou `index.html`).

## Fichiers du jeu

- `index.html` — page et interface (écran de chargement inclus)
- `style.css` — styles (v229)
- `script.js` — logique et rendu du jeu (v229)
- `chargement.webp` — illustration de l'écran de chargement (2048×1152, image d'origine)
- `vendor/three.module.min.js` — Three.js r160

Le dépôt contient directement les fichiers du jeu, ainsi que l'archive `runefall-arena-3d-v3.2.zip`, qui regroupe ces mêmes fichiers (sans `RAPPORT-FPS.md`).

## Commandes

- PC : ZQSD / WASD pour se déplacer, souris pour viser, clic (ou clic maintenu) pour tirer, **R** pour changer l'élément de l'emplacement 1, **F** pour l'emplacement 2, **G** pour activer / faire défiler le 3e emplacement (dès le niveau 5 ou le coffre), **C** pour cibler / décibler le coffre dans l'objectif, **E** pour la Surcharge (dès le niveau 5), **1 / 2 / 3** pour choisir une carte de niveau, Maj pour le dash, Espace pour sauter, Échap pour la pause, K pour passer le didacticiel (avec confirmation).
- Téléphone : joystick virtuel, glisser sur l'écran pour viser, boutons TIR / DASH / SAUT, boutons tactiles des 3 emplacements d'élément (le 3e s'active au niveau 5 ou au coffre) et de la Surcharge, tap sur le marqueur d'objectif pour cibler le coffre, tap sur les cartes de niveau. Un viseur constant reste affiché au centre de l'écran pendant le combat (il devient rouge sur un ennemi aligné).
- Plein écran : bouton ⛶ dans le menu et dans le HUD (PC et téléphone).
- Portrait : écran « Tourne ton téléphone » et combat en pause ; reprise automatique au retour en paysage.
- L'aide affichée dans le menu et les Paramètres dépend de l'appareil (PC ou tactile).

## Didacticiel

Au premier lancement (ou via le bouton « Didacticiel » du menu) : 11 étapes guidées, une par une, avec une flèche vers l'objectif.

- Se déplacer, regarder/viser, lancer un sort, toucher un mannequin, esquiver.
- Ramasser un cristal, atteindre le niveau 2 et choisir un talent.
- Monter à l'altitude 1 puis 2, ouvrir le coffre d'Aether, puis briefing final.

Pendant le didacticiel, les bots sont figés (mannequins d'entraînement), la brume et les pulses sont en pause et le joueur ne peut pas mourir. Les mannequins tombent en 2 tirs de Lance (1 orbe de Gravité) et réapparaissent 2,2 s plus tard au même endroit, sans compter comme élimination. À la fin, une partie neuve démarre. « Passer » ou K ouvre une confirmation avant de lancer une vraie partie.

## Écran de chargement (v149)

- Au démarrage, un écran plein écran affiche l'illustration d'origine `chargement.webp` (2048×1152, WebP, 778 Ko, fichier « Couverture Runefall Arena 3D.webp »), avec le texte « Chargement de l'arène… » et une barre animée.
- Il s'affiche dès l'ouverture de la page, avant le chargement du jeu, puis s'efface en fondu (0,45 s) après la première image rendue. En portrait, l'écran « Tourne ton téléphone » le recouvre.
- Vérifié dans le navigateur (1280×720) : image chargée en 2048×1152, écran retiré après le chargement, menu affiché, aucune erreur console. Capture : `captures/v149-ecran-chargement.png`.

## Corrections de la v148 (jeu rapide + viseur téléphone)

- **Ennemis rapides à éliminer** : PV de base des bots divisés par ~6,5 (520 → 80 ; novice 80 PV, adepte 147, champion 288, Légende 371 au départ, au lieu de ~520 à 1 674). Les duels bots↔bots sont réduits (`BOT_VS_BOT` 0,21 → 0,02 ; début de partie 0,42 → 0,04) pour que les bots restent une population à éliminer ; XP joueur ×1,333 pour la Lance, ×1,342 pour Spores, ×1,30 pour Gravité, et seuils du joueur : 8→9 à 560 XP pour Gravité et 785 XP pour la Lance, 1→2 à 85 XP et 8→9 à 805 XP pour Spores (au lieu de 90 et 760 ; bots inchangés, table `XP_TABLE` pour eux). Mesure finale reproductible sur 192 graines fixes par sort (576 parties, `tests/sim.js`, maxTime 400 s ; 768 parties Lance et Gravité identiques une à une à celles du sixième ajustement, 384 parties Spores identiques au candidat testé) : **347/576 victoires (60,2 %)** ; Lance 113/192 (58,9 %), Spores 114/192 (59,4 %), Gravité 120/192 (62,5 %), soit un écart maximal de 3,6 points (7 parties). Niveau 9 : 271/576 (47,0 %) — Lance 43,8 %, Spores 48,4 %, Gravité 49,0 % (écart 5,2 points). 8,4 éliminations par partie ; niveau 2 moyen 8,2 s ; niveau 3 moyen 28,5 s ; niveau 6 médian 1 min 45 ; niveau 9 médian 4 min 36 ; durée médiane 4 min 38 (21,9 s à 5 min 25) ; 0 violation du seuil bots, 0 bot descendu. Les deux runs précédents de 96 parties (32 par sort, non graines) donnaient 55/96 (57,3 %) puis 69/96 (71,9 %), soit 124/192 (64,6 %) ; le run à graines fixes les remplace comme référence. Validation sur un second jeu distinct de 192 graines fixes par sort (576 parties, même build) : **356/576 victoires (61,8 %)** ; Lance 122/192 (63,5 %), Spores 115/192 (59,9 %), Gravité 119/192 (62,0 %), écart 3,6 points (7 parties, contre 4,2 avant) ; niveau 9 : 281/576 (48,8 %) — Lance 44,8 %, Spores 52,1 %, Gravité 49,5 % (écart 7,3 points, contre 12,0 avant le septième ajustement). Ensemble des deux jeux (384 parties par sort, 1 152 parties) : **703/1 152 victoires (61,0 %)**, écart 2,6 points ; niveau 9 552/1 152 (47,9 %) — Lance 44,3 %, Spores 50,3 %, Gravité 49,2 % (écart 6,0 points, contre 8,8 avant). Les victoires globales ne dépassent pas celles du cinquième ajustement (347 / 356 / 703 contre 347 / 357 / 704) ; le sixième ajustement donnait 346 / 355 / 701 (soit +1, +1 et +2 victoires). Les réglages sont détaillés dans RAPPORT-FPS.md § 15.4–15.9.
- **Rééquilibrage** : les bots infligent plus de dégâts au joueur (`BOT_TO_PLAYER` 0,28 → 1,35) sans regagner de PV ni de résistance ; les cristaux d'élimination du joueur reviennent vers lui dans un rayon de 30 m ; côté Gravité, l'Aimant d'âmes passe à 2,5 m / 3,0 m et le Trou d'Aether n'aspire plus les cristaux. Pour réduire l'écart de victoires sans rendre les ennemis plus résistants, la Lance du joueur passe à 14 m de portée ; Spores est renforcé pour le joueur (brume 5,2 m, ralentissement 30 %) et Gravité aussi (orbe 5,8 m, attraction 12,0, cadence 1,25 s, 42 dégâts, ralentissement 35 % pendant 1,6 s après implosion). Les sorts des bots gardent leurs valeurs d'origine (brume 3,9 m / 15 %, orbe 4,6 m / 2,0 s / attraction 5,7 / 38 dégâts sans ralentissement, Lance 0,88 s ; cadence Gravité des bots 1,35 s). Pour égaliser le niveau 9, le seuil 8→9 du joueur Gravité passe à 560 XP (au lieu de 760) sans toucher aux bots ni à `XP_TABLE`. Sixième ajustement (écart de victoires) : XP joueur Lance ×1,34 → ×1,333 et seuil 8→9 du joueur Lance 760 → 785 XP (`XP_PLAYER_LANCE_L9`) ; XP joueur Spores ×1,34 → ×1,3412 ; Gravité, ennemis, dégâts et sorts inchangés. Septième ajustement (niveau 9 de Spores) : XP joueur Spores ×1,3412 → ×1,342, seuils du joueur Spores 1→2 90 → 85 XP (`XP_PLAYER_SPORES_L2`) et 8→9 760 → 805 XP (`XP_PLAYER_SPORES_L9`) ; Lance, Gravité, ennemis, dégâts et sorts inchangés. Correctif de reproductibilité : le tick de brume repart à zéro à chaque partie (`mistTickT = 0` dans `resetSession()`).
- **Mannequins du didacticiel** : 24 PV, tuables (2 tirs de Lance en 0,6 s, 1 orbe de Gravité), réapparition après 2,2 s au même endroit ; aucune élimination comptée et le didacticiel reste franchissable.
- **Viseur constant sur téléphone** : le viseur n'est plus masqué en mode tactile ; il reste affiché au centre de l'écran pendant toute la partie (34×34 px, rouge `#ff7387` lorsqu'un ennemi est aligné). Il reste masqué dans le menu et en mode « Tourne ton téléphone ».

## Corrections de la v147 (correctifs n°2)

- **XP et cristaux** : aimantation du joueur portée à 5,4 m (vitesse 18 m/s), cristaux agrandis (octaèdre 0,62) et plus brillants (halo et faisceau renforcés), groupe de cristaux garanti autour du spawn, marqueur avec flèche ▲/▼ et texte « monter / descendre » quand les cristaux sont à un autre étage. Seuils du joueur : 1→2 à 90 XP et 2→3 à 200 XP (cumul niveau 3 = 290, identique à la v146) ; les bots gardent toute la table `XP_TABLE`.
- **Caméra** : bords intérieurs réels des falaises (36,3 m à l'altitude 0, 22,4 m à l'altitude 1), caméra toujours hors roche et hors obstacles, déblocage du joueur coincé (falaise, obstacle ou coin entre deux obstacles), cristaux et apparitions replacés hors des falaises.
- **Dégâts** : source des bots avec leur sort (« Bot Nina · Lance », « Poison · Milo · Spores »), arc rouge directionnel visible 1,2 s, chiffres de dégâts flottants sur les ennemis touchés (✦ pour les coups critiques), tueur conservé sur l'écran de fin.
- **Début de partie** : protection de spawn de 4 s, dégâts des bots au joueur à 50 % → 100 % pendant la première minute, un seul bot maximum cible le joueur la 1re minute (les bots préfèrent se battre entre eux) ; duels bots↔bots inchangés.
- **Menu 640×360** : panneau personnage (Pip, équipement, record) réaffiché en version compacte (112 px de large) sans défilement.

## Corrections de la v146

- **Embed / plein écran** : bouton plein écran interne dans le menu et dans le HUD, visible sur PC et téléphone ; menu 640×360 et plein écran sans texte coupé (cartes des 3 sorts complètes : nom, description, chiffres) ; HUD compact qui laisse le centre libre.
- **Portrait téléphone** : écran « Tourne ton téléphone » avec pause du combat, reprise au retour en paysage.
- **Toasts de zone** : un seul toast par changement d'altitude, en haut, court, jamais sur le viseur, avec délai anti-répétition.
- **Aide contextuelle** : PC (ZQSD/WASD, souris, clic, Maj, Espace, Échap) sur desktop ; joystick/glisser/boutons sur téléphone ; jamais l'aide mobile sur desktop.
- **XP et cristaux** : lueur et faisceau sur les cristaux, traînées de cristaux vers les altitudes supérieures, aimant de base 3,2 m (+10 %), marqueur discret vers le groupe de cristaux le plus intéressant.
- **Bots** : les bots se battent entre eux (dégâts bot/bot renforcés en début de partie, régénération et montée ajustées) ; le joueur n'est plus ciblé par tout le monde ; fil des éliminations conservé.
- **Brume** : spawn à 12 m du bord (rayon 46 pour une brume initiale de 58 m), avertissement 10 s avant le premier rétrécissement, dégâts progressifs (2,5 PV/s au départ, montée sur 8 s), bandeau et HUD synchronisés (même rayon, même compte à rebours), marqueur vers la zone sûre.
- **Dégâts reçus** : arc rouge directionnel, flash discret, badge de source (Bot, Brume, Piège, Chute, Pulse, Poison) et chiffres flottants cohérents.
- **Caméra et arme** : caméra rapprochée des murs/bots sans clipping plein écran, bâton FPS réduit (échelle 0,44), recul et animation de tir conservés.
- **Pluie d'Obsidienne** : deux vagues (8 lances puis 4 relances sur les positions actuelles), 30 dégâts par bot, 120 au total sur 4 bots groupés, 4/4 touchés même avec dash ; avertissement au sol conservé.
- **Forêt Toxique** : champignons géants et nuage semi-transparents, anneaux discrets, plus de flash vert plein écran ; dégâts et durée inchangés.
- **Didacticiel, Paramètres, nom** : K et « Passer » demandent confirmation ; Paramètres sans barres de défilement visibles ; nom « Runefall Arena 3D » harmonisé dans le jeu.

## Corrections de la v145

- Pause souris : le jeu ne se met plus en pause quand on clique pour capturer la souris ou quand on clique sur « Rejouer » juste après une victoire. Seule la perte d'une capture réellement tenue par le joueur déclenche la pause ; les libérations demandées par le jeu sont ignorées, même si l'événement du navigateur arrive en retard. Une capture obtenue hors jeu (victoire, défaite, pause, choix de talent, briefing) est relâchée automatiquement.

## Corrections de la v144

Passe de chasse aux bugs sur les collisions, les bots, les talents et la fin de partie :

- Invulnérabilité (dash, Second souffle, arrivée d'étage, chute) réellement bloquante ; Voile toxique corrigé ; plus de bouclier fantôme à l'aperçu des cartes ; Chance du pillard appliquée à l'XP ; descriptions de talents mises à jour.
- Bots : reprise d'objectif après un soin, visée recalée sur un changement de cible, contournement des obstacles, montée de rampe, et Trou d'Aether qui aimante aussi les cristaux pour les bots.
- Collisions : déplacement en sous-pas (dash et marche ne traversent plus les obstacles), collision balayée des projectiles, cristaux de mort placés hors des zones bloquées.
- Ultimes retardés (Pluie d'Obsidienne, Nova Gravitationnelle) conservés sur l'étage du lancer.
- Fin de partie : un clic très rapide sur Rejouer ne met plus la nouvelle partie en pause ; butin, éclats et records vérifiés.
- Didacticiel guidé (v143) et correctif de tir (v140) conservés.
