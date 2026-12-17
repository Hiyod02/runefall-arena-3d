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
- `script.js` — logique et rendu du jeu (v140)
- `vendor/three.module.min.js` — Three.js r160

## Commandes

- PC : ZQSD / WASD pour se déplacer, souris pour viser, clic (ou clic maintenu) pour tirer, Maj pour le dash, Espace pour sauter, Échap pour la pause, K pour passer le didacticiel.
- Téléphone : joystick virtuel, glisser sur l'écran pour viser, boutons TIR / DASH / SAUT.
