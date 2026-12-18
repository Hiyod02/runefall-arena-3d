# Runefall Arena 3D — V3.2

FPS battle royale magique en HTML5 / Three.js (PC et téléphone). Version du jeu : **v145**.

## Lancer le jeu

Le jeu charge des modules ES : sers le dossier avec un petit serveur HTTP, puis ouvre l'adresse dans le navigateur.

```bash
python3 -m http.server 8000
```

Puis ouvrir http://localhost:8000/ (ou `index.html`).

## Fichiers du jeu

- `index.html` — page et interface
- `style.css` — styles
- `script.js` — logique et rendu du jeu (v145)
- `vendor/three.module.min.js` — Three.js r160

Le dépôt contient directement les fichiers du jeu, sans archive zip.

## Didacticiel

Au premier lancement (ou via le bouton « Didacticiel » du menu) : 11 étapes guidées, une par une, avec une flèche vers l'objectif.

- Se déplacer, regarder/viser, lancer un sort, toucher un mannequin, esquiver.
- Ramasser un cristal, atteindre le niveau 2 et choisir un talent.
- Monter à l'altitude 1 puis 2, ouvrir le coffre d'Aether, puis briefing final.

Pendant le didacticiel, les bots sont figés (mannequins d'entraînement), la brume et les pulses sont en pause et le joueur ne peut pas mourir. À la fin (ou avec « Passer » / K), une partie neuve démarre.

## Commandes

- PC : ZQSD / WASD pour se déplacer, souris pour viser, clic (ou clic maintenu) pour tirer, Maj pour le dash, Espace pour sauter, Échap pour la pause, K pour passer le didacticiel.
- Téléphone : joystick virtuel, glisser sur l'écran pour viser, boutons TIR / DASH / SAUT.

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
