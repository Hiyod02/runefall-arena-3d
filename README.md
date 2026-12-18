# Runefall Arena 3D — V3.2

FPS battle royale magique en HTML5 / Three.js (PC et téléphone). Version du jeu : **v146**.

## Lancer le jeu

Le jeu charge des modules ES : sers le dossier avec un petit serveur HTTP, puis ouvre l'adresse dans le navigateur.

```bash
python3 -m http.server 8000
```

Puis ouvrir http://localhost:8000/ (ou `index.html`).

## Fichiers du jeu

- `index.html` — page et interface
- `style.css` — styles
- `script.js` — logique et rendu du jeu (v146)
- `vendor/three.module.min.js` — Three.js r160

Le dépôt contient directement les fichiers du jeu, sans archive zip.

## Commandes

- PC : ZQSD / WASD pour se déplacer, souris pour viser, clic (ou clic maintenu) pour tirer, Maj pour le dash, Espace pour sauter, Échap pour la pause, K pour passer le didacticiel (avec confirmation).
- Téléphone : joystick virtuel, glisser sur l'écran pour viser, boutons TIR / DASH / SAUT.
- Plein écran : bouton ⛶ dans le menu et dans le HUD (PC et téléphone).
- Portrait : écran « Tourne ton téléphone » et combat en pause ; reprise automatique au retour en paysage.
- L'aide affichée dans le menu et les Paramètres dépend de l'appareil (PC ou tactile).

## Didacticiel

Au premier lancement (ou via le bouton « Didacticiel » du menu) : 11 étapes guidées, une par une, avec une flèche vers l'objectif.

- Se déplacer, regarder/viser, lancer un sort, toucher un mannequin, esquiver.
- Ramasser un cristal, atteindre le niveau 2 et choisir un talent.
- Monter à l'altitude 1 puis 2, ouvrir le coffre d'Aether, puis briefing final.

Pendant le didacticiel, les bots sont figés (mannequins d'entraînement), la brume et les pulses sont en pause et le joueur ne peut pas mourir. À la fin, une partie neuve démarre. « Passer » ou K ouvre une confirmation avant de lancer une vraie partie.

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
