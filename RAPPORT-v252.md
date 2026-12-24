# Runefall Arena 3D — v252 (r4) : menu, boutique, dessous de carte, cristaux

22 décembre 2026. Complément à la v251 delta. Jeu original, aucune publicité, aucun argent réel. La version officielle reste la v249 : la v252 est publiée sans être rendue publique (page itch.io protégée par mot de passe, vérifiée). Le dépôt GitHub `Hiyod02/runefall-arena-3d` est public : il n'a pas été modifié (voir Publication).

## 1. Accueil : arme, armure, chapeau à droite au milieu, au-dessus de JOUER
- L'équipement équipé est dans une colonne à droite, centrée verticalement, juste au-dessus du bouton JOUER ; le personnage 3D reste en grand au centre.
- Mesures 844×390 : équipement x 657–835, y 118–257 (centre y 187 pour un écran à 195) ; JOUER x 651–835, y 328–385 ; centres x 746 et 743. Noms complets, aucun débordement.
- Contrôle PC 1280×720 : équipement x 1050–1266, y 248–445 ; JOUER y 616–712 ; noms complets non tronqués.
- `#menu-gear-slots` déplacé dans `.m3-gear-mid` (`index.html`) + surcharges dans `style-v252.css`.

## 2. Skin du menu = vrai équipement (plus de cartoon turquoise)
- Le menu n'affiche plus aucun rendu 2D : seul le modèle 3D du jeu est rendu (`createMageVisual`, même usine que la partie), avec les textures réelles, le manteau, l'armure, la peau, le bâton et l'orbe (4 matières, 0 sprite). En cas d'absence de WebGL, le repli est un simple texte, pas un personnage cartoon.
- Les 3 cartes d'équipement affichent les vraies images `.webp` (`assets/equip/...`), chargées et vérifiées.
- Mise à jour immédiate sans rechargement dès que l'équipement change : testée sur Obsidienne par défaut (rare 0), Braise (rare 1), Givre (rare 3), Nébuleuse (mythique 4) et un mélange Foudre/Spores/Aurore — modèle du menu conforme à chaque fois.
- Persistance : après rechargement complet de la page, Braise r1, Givre r3 et Nébuleuse r4 réaffichent le bon modèle et les bonnes images.
- Menu = partie : mêmes type élémentaire, famille, variante, rareté, pièces d'armure et 4 matières pour Braise r1, Givre r3, Nébuleuse r4 ; 0 sprite en partie.

## 3. Boutique : uniquement les 3 coffres
- Trois cartes verticales seulement, chacune avec image, nom et prix en pièces : Coffre de bois 120 pièces, Coffre d'argent 300 pièces, Coffre d'or 600 pièces.
- Compteur « 0 / 45 » supprimé (plus dans le DOM), panneau latéral retiré, barre de progression, pourcentages, collection, liste de tenues et solde de pièces retirés.
- Textes visibles : « Boutique », « Retour » et les 3 coffres. Vérifié à 844×390 et 1280×720, boutique ouverte par le vrai bouton.

## 4. Dessous de la carte : dégagé et traversable
- Retirés ou déplacés : 8 rochers sous le rayon 42 (3 des jardins + 5 « dessous de la montagne »), autel de Fureur déplacé de (-24 ; -26) à (-46 ; 24) (rayon 51,9, hors de l'arène), 4 petits cristaux décoratifs sortis de l'arène.
- Sous la carte : 18 collisions seulement = 10 poteaux porteurs + 8 poteaux hauts ; 0 décor (sur 96 placements / 40 fichiers), 0 autel. Restent les poteaux, les rampes et les cristaux à ramasser (non bloquants). Décors du reste de la carte inchangés.
- Personnage visible sous la carte (toit à opacité 0,07, aura du joueur).
- Circulation : marche réelle (même vitesse que le joueur) sur 7 anneaux (r 5 / 11 / 16 / 24 / 28 / 37,5 / 39,2) et 4 diamètres (0° / 45° / 90° / 135°) → **536/536 objectifs atteints**, 0 échec, 0 coincement, 0 pas bloqué, 0 contact, marge mini 0,56 m aux poteaux, 3 197 cellules parcourues, 238,9 s simulées, 1 704,1 m parcourus. Joueur vivant à l'arrivée, partie toujours en cours.

## 5. Cristaux d'XP plus petits, colorés, sans faisceau
- Gemme compacte : octaèdre rayon 0,34 (contre 0,62), hauteur ×1,5, taille 0,95–1,25 → environ 1,0–1,3 m de haut et 0,65–0,85 m de large (contre 1,8–2,2 m avant).
- Couleurs vives par altitude : cyan (jardins), bleu (terrasses), ambre (sommet) ; émissivité 0,3 (contre 1,5) pour garder la couleur au lieu d'un losange blanc.
- Grosse lueur additive réduite : sphère 0,46 et opacité 0,18 (contre 0,95 et 0,42).
- Faisceau géant supprimé (cylindres de 4,0–5,2 m, opacité 0,55) ; remplacé par un fin anneau coloré au sol. Les cristaux restent repérables sans écraser l'écran.
- 90 cristaux en jeu (40 / 32 / 18 selon l'altitude), dont 35 de traînées et 5 sous la carte ; tous non bloquants.

## Preuves (844×390 dans `tests/v252/`)
- `accueil-844x390.png` — Obsidienne (défaut) : skin 3D au centre, arme/armure/chapeau à droite au milieu au-dessus de JOUER, vraies images.
- `accueil-braise-r1-844x390.png`, `accueil-givre-r3-844x390.png`, `accueil-nebuleuse-r4-844x390.png` — changements à chaud.
- `verif-reload-braise-r1-844x390.png` — après rechargement complet.
- `boutique-844x390.png` — les 3 coffres seuls.
- `sous-map-degage-844x390.png`, `sous-map-degage-2-844x390.png` — dessous dégagé, poteaux et rampes seuls, personnage visible.
- `partie-cristaux-xp-petits-844x390.png`, `partie-cristaux-xp-petits-2-844x390.png` — cristaux d'XP petits et colorés en partie.
- `partie-meme-equipement-braise-r1-844x390.png`, `partie-meme-equipement-givre-r3-844x390.png`, `partie-meme-equipement-nebuleuse-r4-844x390.png` — même équipement en partie.
- `verif-pc-accueil-1280x720.png`, `verif-pc-boutique-1280x720.png` — contrôle PC.
- `verifs-v252.json`, `console.txt` — mesures et relevé console.

## Console
0 erreur, 0 exception JavaScript, 0 avertissement, 0 requête échouée sur toute la passe (accueil, changements d'équipement, rechargement, boutique, partie, dessous, cristaux, circulation, contrôle PC).

## Publication
- **itch.io** `hiyod02/runefall-arena-3d:html5` : build **v252-r4 #2827958** (précédent #2824181), envoyé par Butler. Page vérifiée toujours protégée par mot de passe, non publique.
- **GitHub** : dépôt `Hiyod02/runefall-arena-3d` public → non modifié pour ne rien publier en public.
- Archive de jeu : `runefall-arena-3d-v252-itch.zip` — 404 entrées (identique à l'archive v251 + `style-v252.css`), 19 936 352 octets, sha256 `7df0c1d76877629848063ddeafaee7d811b453208ecdd31b31985e17b41b8e35`.
- Sauvegarde avant delta : `backups/v252-avant-20261222-175324/`. Archive v251 de référence conservée.
