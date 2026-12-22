# RUNEFALL v250 — Alignement des armures + intégration des 20 images Nexus

Branche de travail `freebuff/8d17e34ce4ab95f6c9abeeec`, base locale `6e1941a`. Version de test poussée sur GitHub `Hiyod02/runefall-arena-3d`, branche `main` (commit `v250 : refonte et images Nexus (version de test)`). La version officielle reste v249 (`30d798e`) tant que l'utilisateur ne l'a pas décidé après son test ; aucune publication sur itch.io ni sur un site.

## 1. Fait

### 1.1 Sauvegarde
- `sauvegarde-v250-correctif-avant-nexus/` et `sauvegarde-v250-correctif-avant-nexus.zip` (22 Mo), créés avant toute modification Nexus/Drive.

### 1.2 Alignement de l'armure sur le skin (15 familles)
- Les 15 familles ont été vérifiées en jeu en 844×390 (captures dans `tests/v250-nexus/align-raw/`, planche : `tests/v250-nexus/alignement-15-familles.png`).
- Décalages corrigés dans `DRIVE_ARMOR_ART` (`script.js`) : **roseau** (`y: 1.24, s: 2.28`) et **brume** (`y: 1.28, s: 2.35`) ; avant, le collet/la cape remontaient sur le visage.
- Les 13 autres familles (braise, galet, miel, sureau, cuivre, givre, sakura, abysse, faucon, tempete, emeraude, phenix, nebuleuse) étaient déjà alignées : aucun changement de réglage.
- Découverte pendant la vérification : les 186 vues détourées du Drive et les 9 décors détourés avaient les canaux R/B inversés (couleurs fausses) et deux armures gardaient un morceau de fond (roseau, tempete). Ils ont été **régénérés depuis les PNG sources** (195 fichiers dans `assets/drive/`) : couleurs réelles, détourage propre. Les images d'origine du Drive et les bonus PNG n'ont pas changé.

### 1.3 Les 20 images Nexus
- Dézippées telles quelles dans `assets/nexus/` (noms, tailles et contenus identiques au zip : **20/20 SHA-256 identiques**, aucun renommage, redimensionnement, SVG ni forme primitive).
- Skins 512×768 : `skins/nexus-skin-{gardien-braise,veilleur-maree,marche-vent,erudit-givre,ombre-nebuleuse}.webp`.
- Armes 512×512 : `armes/nexus-arme-{baton-aster,sceptre-abime,lance-orage,orbe-aether,faux-sylve}.webp`.
- Décors 10 fichiers dans `decor/` aux tailles du manifeste.

### 1.4 Branchement menu + écran équipement (art seulement)
Le nouvel art remplace uniquement l'image affichée (`equipAsset` / `nexusEquipAsset`) ; **stats, raretés, butin, coffres et progression sont inchangés**.

| Image Nexus | Emplacement / famille existante |
|---|---|
| `nexus-skin-gardien-braise.webp` | chapeau/skin `braise` |
| `nexus-skin-erudit-givre.webp` | chapeau/skin `givre` |
| `nexus-skin-marche-vent.webp` | chapeau/skin `roseau` |
| `nexus-skin-veilleur-maree.webp` | chapeau/skin `tide` |
| `nexus-skin-ombre-nebuleuse.webp` | chapeau/skin `nebuleuse` |
| `nexus-arme-baton-aster.webp` | arme `dawn` |
| `nexus-arme-lance-orage.webp` | arme `storm` |
| `nexus-arme-sceptre-abime.webp` | arme `abysse` |
| `nexus-arme-orbe-aether.webp` | arme `gravity` |
| `nexus-arme-faux-sylve.webp` | arme `spores` |

- Menu : les 3 emplacements centraux affichent l'art Nexus de l'arme et du skin équipés.
- Écran équipement : liste possédée à gauche, objet équipé en grand à droite (captures skins et armes).

### 1.5 Décors dans l'arène (sprites Three.js, sans collision, ratio conservé)

| Altitude | Fichier | Angle / rayon |
|---|---|---|
| Jardins (bas) | `nexus-decor-arbre-luciole` | 95° / 67,6 |
| Jardins (bas) | `nexus-decor-arbre-ancien` | 205° / 68,0 |
| Jardins (bas) | `nexus-decor-rocher-mousse` | 315° / 67,2 |
| Jardins (bas) | `nexus-decor-ruine-arche` | 355° / 66,8 |
| Terrasses (milieu) | `nexus-decor-ruine-colonne` | 116° / 38,3 |
| Terrasses (milieu) | `nexus-decor-rocher-runique` | 236° / 38,6 |
| Terrasses (milieu) | `nexus-decor-lanterne-runique` | 356° / 38,2 |
| Sommet (haut) | `nexus-decor-portail-ancien` | 12° / 20,6 |
| Sommet (haut) | `nexus-decor-statue-gardien` | 132° / 20,9 |
| Sommet (haut) | `nexus-decor-cristal-geant` | 252° / 21,0 |

### 1.6 Performance mobile 844×390 (R.gfx())
- Menu : **274 appels, 52 515 triangles**.
- En jeu, centre altitude 0 : **130 appels, 51 844 triangles**.
- En jeu, vue jardins : 108 appels, 33 731 triangles ; vue sommet : 238 appels, 61 576 triangles (le nombre varie selon l'angle et le frustum).
- `mobileQ: true`, ombres coupées (`shadows: false`, `shadowMapAllocated: false`), canvas 844×390.
- Référence v250 : 256 appels, ~52 000 triangles. Même ordre de grandeur ; les 10 sprites Nexus ajoutent +10 appels au menu par rapport aux 9 décors Drive (264 → 274).

### 1.7 Console et réseau
- 0 `pageerror`, 0 `console.error`, 0 avertissement, 0 requête échouée.
- 20/20 assets Nexus servis en HTTP 200 ; 10/10 décors Nexus chargés (`nexusAssets.decor[].loaded === true`).
- Non modifiés : version 250, difficulté niveau 1, vitesse, projectiles, bots, progression 0 puis 1/4/7, Grimoire circulaire, aucune publicité, aucun argent réel.

## 2. Preuves (captures 844×390)
- `tests/v250-nexus/menu-844x390.png`
- `tests/v250-nexus/equipement-skins-844x390.png`
- `tests/v250-nexus/equipement-armes-844x390.png`
- `tests/v250-nexus/partie-decor-jardins-844x390.png`
- `tests/v250-nexus/partie-decor-terrasses-844x390.png`
- `tests/v250-nexus/partie-decor-sommet-844x390.png`
- `tests/v250-nexus/grimoire-844x390.png`
- `tests/v250-nexus/alignement-15-familles.png` (+ 15 captures individuelles dans `tests/v250-nexus/align-raw/`)

## 3. Fichiers modifiés / ajoutés
- Modifiés : `script.js` (alignement roseau/brume, mapping Nexus, 10 décors, cache-buster textures Drive, getter `nexusAssets`), `index.html` (cache `r=7` sur `style-v250.css` et `script.js`), 195 WebP régénérés dans `assets/drive/{skins,armures,zombies,decor-cut}/`, `runefall-arena-3d-v245.zip` (déjà modifié avant ce travail).
- Ajoutés : `assets/nexus/` (20 fichiers), `sauvegarde-v250-correctif-avant-nexus/` + `.zip`, `tests/v250-nexus/`, ce rapport.

## 4. Pas fait
- Aucune publication publique (itch.io, site) ; la version officielle v249 reste la référence (README/FICHE inchangés).
- Les niveaux de difficulté 2 à 5 restent désactivés (hors demande).
