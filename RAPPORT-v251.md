# Rapport Runefall Arena 3D v251

22 décembre 2026. Jeu original, aucune publicité, aucun argent réel. La version officielle reste la v249 : la v251 est publiée sans être rendue publique (page itch.io protégée par mot de passe).

## Sauvegarde
- v250 sauvegardée avant toute modification : `backups/v250-20261222-143358/` (dossier complet) et `runefall-arena-3d-v250-sauvegarde.zip`.
- Archive v250 de référence conservée : `runefall-arena-3d-v250-itch.zip`.

## Fichiers modifiés / ajoutés
- `index.html` — menu (canvas héros, engrenage, JOUER texte seul, détails compacts), réglages allégés, Grimoire (canvas d'animation, plus de bandeau spécial), bouton Paramètres dans la pause, liens `?v=251&r=12`.
- `script.js` — menu 2D (Drive + Nexus + secours SVG), boutique minimale, Équilibre d'Éther normal, animations des 20 pouvoirs, textures en partie, éclairage et caméra sous l'arène, souris lissée sans rotation caméra, pause → réglages.
- `style-v251.css` — nouveau style v251 (menu, réglages, boutique, Grimoire, pause).
- `tests/v251/` — captures, `mouse-test.json`, `verifs.json`, `console.txt`.
- `runefall-arena-3d-v251-itch.zip` — archive de jeu v251 (18 Mo, sha256 `893de99b…cf9ea`).
- `RAPPORT-v251.md` — ce rapport.

## Points demandés
1. **Menu principal refait — FAIT.** JOUER = texte seul, grand, en bas à droite, sans icône. Au centre, le skin équipé avec armure, arme et chapeau en grand et en entier. Détails armure/arme/chapeau en petit, en bas à gauche de JOUER, rapprochés. Engrenage simple en haut à droite. Sans équipement, le personnage complet et les médaillons s'affichent (pas trois grosses cartes).
   Preuves : `tests/v251/v251-menu-pc.png`, `tests/v251/v251-menu-844x390.png`, `tests/v251/v251-menu-defaut-pc.png`.
2. **Réglages allégés — FAIT.** Seulement : sensibilité, aide à la visée, volume effets, volume musique, muet, qualité graphique, rejouer le didacticiel.
   Preuves : `tests/v251/v251-reglages-pc.png`, `tests/v251/v251-reglages-844x390.png`.
3. **Boutique allégée — FAIT.** `0 / 45`, 3 coffres avec image et prix (120, 300, 600), 15 tenues en images. Aucun pourcentage, aucune chance, aucun texte inutile.
   Preuves : `tests/v251/v251-boutique-pc.png`, `tests/v251/v251-boutique-844x390.png`.
4. **Grimoire : Équilibre d'Éther normal — FAIT.** Bandeau « emplacement spécial doré hors cercle » supprimé, bloc spécial retiré du code. Éther est une petite case en haut à droite du cercle (x 88,28 / y 27,9 ; angle -30°), même style que les autres sorts, dans le cercle (`inCircle: true`, `special: false`).
   Preuves : `tests/v251/v251-grimoire-fev-pc.png`, `tests/v251/v251-grimoire-fev-844x390.png`.
5. **Animation de chaque pouvoir — FAIT.** Chaque fiche lance une animation canvas : projectile, impact, zone/effet. Les 20 pouvoirs ont été ouverts et testés : 20/20 animations actives avec la bonne clé.
   Preuves : `tests/v251/v251-grimoire-fev-anim-pc.png`, `tests/v251/v251-grimoire-fff-anim-pc.png`, `tests/v251/v251-grimoire-fev-pc.png`, `tests/v251/v251-grimoire-fev-844x390.png`; détail dans `tests/v251/verifs.json`.
6. **Textures réellement utilisées — FAIT.** En partie, le skin et l'armure Drive et l'arme Nexus sont des sprites images ; le chapeau est inclus dans le sprite du skin. `gearArt` confirme skin + armure + arme en sprites, bâton 3D masqué et corps 3D masqué. Trois familles prises de près, PC et téléphone : braise (Sceptre d'Aurore), givre (Lance d'Orage), nébuleuse (Orbe d'Éther).
   Preuves : `tests/v251/v251-partie-braise-pc.png`, `v251-partie-givre-pc.png`, `v251-partie-nebuleuse-pc.png` et les mêmes en `-844x390.png`.
7. **Sous l'arène : visibilité — FAIT.** Toits/plafonds presque transparents (opacité 0,07), lumières ×2,55, lampe d'appoint 130, halo sur le joueur et les ennemis, caméra rapprochée et surélevée, cristaux plus lumineux avec faisceau et halo. Relevé : joueur visible, 3 ennemis visibles, 1–2 cristaux visibles à l'écran.
   Preuves : `tests/v251/v251-sous-arene-pc.png`, `tests/v251/v251-sous-arene-844x390.png`; chiffres dans `verifs.json`.
8. **Souris vérifiée — FAIT.** Plus de rotation caméra ni de crantage : la caméra reste fixe (lacet 3,14159 constant) et la visée au sol suit la souris lissée. Test : 1366×768, souris déplacée régulièrement de (400, 500) à (700, 380) en 60 pas de 5,385 px, puis arrêt. Réticule : pas min 4,717 / médian 5,385 / max 5,385 px, moyenne 5,37 px ; 0 dépassement, 0 retour en arrière ; démarrage progressif 3,454 → 4,717 → 5,162 → 5,385 ; arrêt 1,931 → 0,671 → 0,300 → 0,141 → 0 ; position finale exacte (700, 380). Visée au sol : 0,121 à 0,170 m par frame, de (44,54 ; 0,75) à (52,50 ; −3,23).
   Preuves : `tests/v251/mouse-test.json` (relevé complet).
9. **Paramètres dans le menu pause — FAIT.** Boutons Reprendre / Paramètres / Quitter. Paramètres ouvre les mêmes réglages allégés pendant que la pause reste derrière ; Échap ferme les réglages puis reprend la partie ; « Rejouer le didacticiel » fonctionne depuis la pause.
   Preuves : `tests/v251/v251-pause-pc.png`, `tests/v251/v251-pause-844x390.png`, `tests/v251/v251-pause-reglages-pc.png`, `tests/v251/v251-pause-reglages-844x390.png`.

## Console
0 erreur console, 0 erreur JavaScript, 0 requête HTTP ≥ 400 sur toutes les sessions (`tests/v251/console.txt`).

## Publication (sans rendre public)
- **GitHub** `Hiyod02/runefall-arena-3d`, branche `main` : v251 poussée (après la v250).
- **itch.io** `hiyod02/runefall-arena-3d:html5` : build **v251 #2821583** (upload #21757520), récupérée par Butler et vérifiée identique aux fichiers locaux (`index.html` r12, `script.js` et `style-v251.css` mêmes empreintes). Page toujours protégée par mot de passe, non publique.
