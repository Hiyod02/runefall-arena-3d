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
6. **Textures réellement utilisées — REMPLACÉ PAR LE DELTA 3D (voir « Delta v251 (r13) » ci-dessous).** Les captures `tests/v251/v251-partie-*.png` montrent l'ancien rendu par sprites et ne servent plus de preuve pour ce point.
7. **Sous l'arène : visibilité — FAIT.** Toits/plafonds presque transparents (opacité 0,07), lumières ×2,55, lampe d'appoint 130, halo sur le joueur et les ennemis, caméra rapprochée et surélevée, cristaux plus lumineux avec faisceau et halo. Relevé : joueur visible, 3 ennemis visibles, 1–2 cristaux visibles à l'écran.
   Preuves : `tests/v251/v251-sous-arene-pc.png`, `tests/v251/v251-sous-arene-844x390.png`; chiffres dans `verifs.json`.
8. **Souris vérifiée — FAIT.** Plus de rotation caméra ni de crantage : la caméra reste fixe (lacet 3,14159 constant) et la visée au sol suit la souris lissée. Test : 1366×768, souris déplacée régulièrement de (400, 500) à (700, 380) en 60 pas de 5,385 px, puis arrêt. Réticule : pas min 4,717 / médian 5,385 / max 5,385 px, moyenne 5,37 px ; 0 dépassement, 0 retour en arrière ; démarrage progressif 3,454 → 4,717 → 5,162 → 5,385 ; arrêt 1,931 → 0,671 → 0,300 → 0,141 → 0 ; position finale exacte (700, 380). Visée au sol : 0,121 à 0,170 m par frame, de (44,54 ; 0,75) à (52,50 ; −3,23).
   Preuves : `tests/v251/mouse-test.json` (relevé complet).
9. **Paramètres dans le menu pause — FAIT.** Boutons Reprendre / Paramètres / Quitter. Paramètres ouvre les mêmes réglages allégés pendant que la pause reste derrière ; Échap ferme les réglages puis reprend la partie ; « Rejouer le didacticiel » fonctionne depuis la pause.
   Preuves : `tests/v251/v251-pause-pc.png`, `tests/v251/v251-pause-844x390.png`, `tests/v251/v251-pause-reglages-pc.png`, `tests/v251/v251-pause-reglages-844x390.png`.

## Console
0 erreur console, 0 erreur JavaScript, 0 requête HTTP ≥ 400 sur toutes les sessions (`tests/v251/console.txt`).

## Publication (sans rendre public)
- **GitHub** `Hiyod02/runefall-arena-3d`, branche `main` : v251 poussée dans le commit `fd07b55acae4f9edbdf21bb308987b31a1094276` (workflow temporaire retiré ensuite, commit `0b9a9cf2800e0d31245fc65207544d2e43cefb08`). Fichiers distants vérifiés identiques aux fichiers locaux.
- **itch.io** `hiyod02/runefall-arena-3d:html5` : build **v251 #2821583** (upload #21757520), récupérée par Butler et vérifiée identique aux fichiers locaux (`index.html` r12, `script.js` et `style-v251.css` mêmes empreintes). Page toujours protégée par mot de passe, non publique.

---

## Delta v251 (r13) — VRAIE 3D, TERRAIN, DÉCOR (22 décembre 2026)

Remplace le point 6 et ajoute les points 10 et 11. Les points 1 à 5 et 7 à 9 ne sont pas modifiés. La version officielle reste la v249 ; rien n'est publié en public.

### Fichiers modifiés / ajoutés
- `script.js` — personnage 3D texturé, terrain à relief, décor complet des 40 `decor-map`, API de capture (`photoFace`, `decorInfo`, `terrainInfo`).
- `index.html` — liens `?v=251&r=13`.
- `assets/drive/textures/` — 8 WebP optimisés (776 Ko) : `texture-robe-obsidienne`, `texture-armure-obsidienne`, `texture-robes-elements`, `terrain-jardins`, `terrain-terrasses`, `terrain-sommet`, `terrain-chemin`, `terrain-falaise`.
- `assets/drive/decor-map/` — 40 WebP détourés (alpha, 1,3 Mo), un par `decor-map-*.png` du Drive.
- `assets/drive/v251-delta/` — sources Drive d'origine, `LISEZ-MOI-decor.txt`, planche de contrôle (hors archive de jeu).
- `tests/v251-delta/` — 19 captures, `verifs-delta.json`, `console.txt`.

### 6 (remplacé). Vrai personnage 3D texturé — FAIT
- Géométrie Three.js : robe conique évasée (tronc de cône à 10 pans), torse, ceinture, col, épaules, manches évasées, mains, tête, yeux, nez, barbe, chevelure arrière, chapeau pointu avec bord et bandeau, bâton avec orbe lumineuse (octaèdre + halo).
- Textures du Drive appliquées aux matériaux : `texture-robes-elements` (quadrant de la famille : fire / water / nature / cosmic) sur la robe, les manches, les épaules et le chapeau ; `texture-armure-obsidienne` sur le plastron, les épaulières et la cape ; `texture-robe-obsidienne` sur le bâton. Teintes par famille et par rareté en couleurs de sommets ; matériaux `MeshLambertMaterial` (pas d'éclairage PBR coûteux).
- L'armure équipée ajoute de vraies pièces 3D : plastron bombé + joyau, épaulières + anneaux + joyaux, cape galbée en 5×4 facettes ; variante de pièce d'armure selon la famille (col, tuiles de hanches, pointes, gorgerin).
- Le chapeau et l'arme changent de forme et de couleur selon la famille : 5 variantes de chapeau (droit, large bord incliné, couronne + anneau, cornes, haut + anneau flottant) et 5 variantes de tête de bâton (anneau, double anneau, trident, cristal, croissant).
- Ombre au sol (disque blob), anneau de joueur, léger balancement latéral/avant en marchant, balancement du bâton, orbe qui pulse et halo qui varie.
- Plus aucun sprite `skin-*.png` / `armure-*.png` ni arme Nexus en partie : `gearArt.mode = "3d"`, `hasSkinSprite = false`, `hasArmorSprite = false`, `hasWeaponSprite = false`, `spritesInGame = 0`. Ces vues restent utilisées par le menu et l'équipement (inchangés).
- Preuves (3 familles, face / dos / profil, PC) : `tests/v251-delta/partie-braise-{face,dos,profil}-pc.png`, `partie-givre-{face,dos,profil}-pc.png`, `partie-nebuleuse-{face,dos,profil}-pc.png` ; téléphone 844×390 : `partie-{braise,givre,nebuleuse}-face-844x390.png`.
- Relevé `gearArt` (nébuleuse, rareté 4) : `mode: "3d"`, `elemGroup: "cosmic"`, `familyVariant: { hat: 0, weapon: 0, armor: 0 }`, `meshes3d` cloth/armor/skin/staff/orb tous vrais, 4 matériaux de corps, 0 sprite.

### 10. Terrain en vraie 3D avec relief — FAIT
- Chaque altitude est une plateforme épaisse : assiette 0 (rayon 72, cylindre de 6,2 m + cône inférieur de 26 m), anneau 1 (r 25..42, dalle de 1,38 m), sommet 2 (r 25, dalle de 1,55 m). Côtés de falaise en cylindres texturés `terrain-falaise` (UV répétées) ; dessous des dalles et dessous de la montagne texturés `terrain-falaise` (teintes froides) et enregistrés dans `roofFadeMats` (`under`).
- Dessus texturés et tuilables en UV monde : `terrain-jardins` (r 42..72), `terrain-terrasses` (r 25..42), `terrain-sommet` (r 0..25) ; sol central sous la montagne en `terrain-chemin` teinté.
- Relief réel du sol : grilles annulaires/discs déformées par `reliefOffset` (amplitude 0,07 / 0,055 / 0,05 m ; motif sinusoïdal), normales recalculées → ombrage réel par la lumière. Zones aplaties autour des rampes, portails, pièges, coffre, relique, autels, chemins et décors (95 / 100 / 60 zones) pour que rien ne flotte ni ne traverse.
- Chemins en pierre texturés `terrain-chemin` : 15 tronçons sur les 3 altitudes (jardins + dessous, terrasses, sommet).
- Rampes en vraie pente 3D : tablier en pierre texturée, flancs de falaise texturés, marches, garde-corps, piliers de soutien 3D posés sur l'étage de départ.
- Rochers 3D texturés `terrain-falaise` sur les bords de falaise des trois altitudes (avec arrivées de rampes laissées libres), rognons sous les dalles, fragments rocheux flottants conservés.
- Preuves : `tests/v251-delta/terrain-falaises-relief-pc.png` (île entière : 3 plateformes, falaises, rampes, relief), `decor-alt*-*.png`, `sous-arene-pc.png`.

### 11. Décor complet de la map — FAIT
- 40 sprites `decor-map-*.png` du Drive sur 40 : 40 fichiers détourés et placés, 96 emplacements (jardins 36, terrasses 34, sommet 23, hors arène 3), 0 élément manquant.
- Mise en œuvre : plans croisés texturés (2 ou 3 plans verticaux par élément, `crossedPlanesGeometry`) fusionnés dans le décor statique (1 lot par matériau) + ombres au sol fusionnées (décalques blob) ; décalques au sol plats (`zone-spawn`, `cristal-xp-sol`, `piege-runique-sol`, `anneau-runique-sol`, `pont-bois`) ; fx animés séparés (3 plateformes flottantes, 2 cascades d'énergie, 4 nuages de brume) ; halos discrets sur lanternes, braseros et torches.
- Répartition par altitude selon le LISEZ-MOI : Jardins (alt 0) = arbre-runique-grand, arbre-fruitier, buisson-fleuri, champignons, rocher-moussu, arche-pierre (piliers avec passage), colonne-brisee, lanterne-jardin, panneau-runique, pont-bois, zone-spawn, cristal-xp-sol ; Terrasses (alt 1) = pilier-violet, brasero, cristaux-amethyste, statue-mage, fontaine-runique, escalier-pierre, torche-murale, barriere-cristal, obelisque-moyen, portail-terrasse, pièges runiques, zone-spawn, cristal-xp-sol ; Sommet (alt 2) = obelisque-dore, cristal-geant-dore, arche-celeste (piliers avec passage), statue-gardien-doree, brasero-sacre, rochers-sommet, banniere-doree, portail-sommet, anneau-runique-sol, zone-spawn ; Communs = rampe-pierre, plateforme-flottante, bord-falaise, cascade-energie, nuage-brume, + coffre sur piédestal 3D texturé (`piedestal-coffre`, `coffre-ferme`, `coffre-ouvert` : bascule visibilité fermé/ouvert) ; les décalques `zone-spawn`, `cristal-xp-sol`, `piege-runique-sol` sont répétés aux points de jeu.
- Collisions : `OBSTACLES[alt].push({type:'decor', r, h})` pour arbres, rochers, piliers, statues, obélisques, fontaines, barrières, braseros, colonnes, arch… (11 / 12 / 11 colliders). Contrôle géométrique : 0 conflit avec les chemins (marge ≥ 5 cm), les rampes, les portails, les pièges et le coffre. Arch passantes : seuls les piliers (r 0,55) bloquent.
- Les anciens sprites billboards Drive et Nexus ne sont plus appelés ; les anciens arbres/arches/rochers/lanternes de `buildV250Decor` sont retirés (bandes lumineuses et amas de cristaux conservés).
- Performances : décor statique fusionné (0 sprite 2D en jeu, `staticEnvGroup` vide après fusion), halos limités à 13, fx animés 9. Rendu mesuré : 151 appels / 53 489 triangles en vue de jeu (1280×720, ombres activées) ; au pire des gros plans mobiles : 190 appels / 64 948 triangles.

### Contrôles
- `node --check script.js` : OK.
- Collisions décors vs chemins / rampes / portails / pièges / coffre : 0 conflit (`verifs-delta.json`).
- Sous-arène : actif (toits opacité 0,087, lumières ×1,694, halo joueur + 7 halos ennemis) puis retour au-dessus (opacité 1) — `sous-arene-pc.png`.
- Simulation 15 s avec bots actifs : partie toujours en cours, joueur vivant, 20 combattants, aucun niveau de bot au spawn.
- Console : 0 erreur, 0 avertissement, 0 requête échouée (`tests/v251-delta/console.txt`).
- Preuves complémentaires : `portail-terrasse-pc.png`, `coffre-piedestal-pc.png`.

### Publication delta (sans rendre public)
- **GitHub** `Hiyod02/runefall-arena-3d`, branche `main` : delta v251 (r13) poussé dans le commit `40b48892ee7ef5cfe212336cd963234ca8044b21` (workflow temporaire retiré ensuite, commit `b1a35e1da7e90c0ea3787f7836eda40d2500eb8e`). Contrôle : `script.js` (784 763 o), `index.html` (26 887 o) et `RAPPORT-v251.md` distants identiques aux fichiers locaux (sha256), `assets/drive/textures` 8 fichiers (775 050 o), `assets/drive/decor-map` 40 fichiers (1 233 300 o), `tests/v251-delta` 21 fichiers (20 661 460 o).
- **itch.io** `hiyod02/runefall-arena-3d:html5` : build **v251-delta-r13 #2823309** (upload #21757520), archive `runefall-arena-3d-v251-itch.zip` 403 entrées, 19 942 039 octets, sha256 `71ffa3b374911c48dcb791262a0f2cae85d205e63425b793e7d676e14e87c995`. Page toujours protégée par mot de passe, non publique.
