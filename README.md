# Runefall Arena 3D — V3.2

FPS battle royale magique en HTML5 / Three.js (PC et téléphone).

## Lancer le jeu

Le jeu charge des modules ES : sers le dossier avec un petit serveur HTTP, puis ouvre l'adresse dans le navigateur.

```bash
python3 -m http.server 8000
```

Puis ouvrir http://localhost:8000/ (ou `index.html`).

## Fichiers du jeu

- `index.html` — page et interface
- `style.css` — styles
- `script.js` — logique et rendu du jeu (v143)
- `vendor/three.module.min.js` — Three.js r160

## Didacticiel

Au premier lancement (ou via le bouton « Didacticiel » du menu) : 11 étapes guidées, une par une, avec une flèche vers l'objectif.

- Se déplacer, regarder/viser, lancer un sort, toucher un mannequin, esquiver.
- Ramasser un cristal, atteindre le niveau 2 et choisir un talent.
- Monter à l'altitude 1 puis 2, ouvrir le coffre d'Aether, puis briefing final.

Pendant le didacticiel, les bots sont figés (mannequins d'entraînement), la brume et les pulses sont en pause et le joueur ne peut pas mourir. À la fin (ou avec « Passer » / K), une partie neuve démarre.

## Commandes

- PC : ZQSD / WASD pour se déplacer, souris pour viser, clic (ou clic maintenu) pour tirer, Maj pour le dash, Espace pour sauter, Échap pour la pause, K pour passer le didacticiel.
- Téléphone : joystick virtuel, glisser sur l'écran pour viser, boutons TIR / DASH / SAUT.
