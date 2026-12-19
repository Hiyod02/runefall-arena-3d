# Runefall Arena 3D — V3.2

FPS battle royale magique en HTML5 / Three.js (PC et téléphone). Version du jeu : **v149**.

## Lancer le jeu

Le jeu charge des modules ES : sers le dossier avec un petit serveur HTTP, puis ouvre l'adresse dans le navigateur.

```bash
python3 -m http.server 8000
```

Puis ouvrir http://localhost:8000/ (ou `index.html`).

## Fichiers du jeu

- `index.html` — page et interface (écran de chargement inclus)
- `style.css` — styles (v149)
- `script.js` — logique et rendu du jeu (v149)
- `chargement.webp` — illustration de l'écran de chargement (2048×1152, image d'origine)
- `vendor/three.module.min.js` — Three.js r160

Le dépôt contient directement les fichiers du jeu, ainsi que l'archive `runefall-arena-3d-v3.2.zip`, qui regroupe ces mêmes fichiers (sans `RAPPORT-FPS.md`).

## Commandes

- PC : ZQSD / WASD pour se déplacer, souris pour viser, clic (ou clic maintenu) pour tirer, Maj pour le dash, Espace pour sauter, Échap pour la pause, K pour passer le didacticiel (avec confirmation).
- Téléphone : joystick virtuel, glisser sur l'écran pour viser, boutons TIR / DASH / SAUT. Un viseur constant reste affiché au centre de l'écran pendant le combat (il devient rouge sur un ennemi aligné).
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
