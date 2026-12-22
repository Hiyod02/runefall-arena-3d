# Runefall Arena 3D — correctif v250 : assets du Drive et XP de kill

Correctif limité aux deux points demandés. La refonte v250 n'est pas modifiée par ailleurs. Rien n'est publié (pas de release, pas de GitHub Pages, pas de changement de `main`) ; seule la branche de travail `freebuff/8d17e34ce4ab95f6c9abeeec` est poussée.

## 1. Fichiers remplacés / supprimés

- Supprimés : `assets/icons/bonus/*.svg` (13 icônes SVG inventées) et `assets/nexus/` (20 images aux noms inventés).
- Supprimées du code : la liste `NEXUS_ASSETS`, les fonctions `detectNexusAssets` / `nexusAssetUrl` et l'entrée API `nexusAssets`.
- La carte bonus « zombies » n'existe pas : rien de tel dans `V250_BONUS_CARDS`. Le pouvoir est porté par le skin.
- Ajoutés : `assets/drive/bonus/` (8 PNG), `assets/drive/decor/` (9 PNG d'origine), `assets/drive/decor-cut/` (9 WebP détourés), `assets/drive/skins/` (90 WebP), `assets/drive/armures/` (90 WebP), `assets/drive/zombies/` (6 WebP).
- Modifiés : `index.html` (icônes d'onglets équipement réelles, cache CSS/JS), `script.js` (cartes bonus PNG Drive, sprites skins/armures, décor par altitude, pouvoir Nébuleuse, XP de kill, API), `style-v250.css` (icône PNG du pouvoir, taille des icônes bonus).
- Captures et vérifications : `tests/v251/`.

## 2. Images du Drive intégrées (noms exacts)

Dossier Drive « Partage de fichier » ; archives et planches de référence vérifiées dans le Drive, non copiées dans le jeu.

### Icônes bonus (8 PNG, 256×256, dans `assets/drive/bonus/`)
- `bonus-poison.png`, `bonus-corps-a-corps.png`, `bonus-pv.png`, `bonus-degats.png`, `bonus-projectiles-rapides.png`, `bonus-recharge-reduite.png`, `bonus-vitesse.png`
- `bonus-invocation-zombies.png` (identique à `skin-pouvoir-zombies.png` ; sert d'icône au pouvoir du chapeau Nébuleuse)

Les 7 PNG remplacent les 13 SVG dans les cartes bonus ; vérifié : 3 cartes affichées avec `naturalWidth = 256`, et les 7 PNG se chargent en 256×256.

### Décor par altitude (9 PNG, 384×384, dans `assets/drive/decor/`, sprites détourés dans `assets/drive/decor-cut/`)
- Jardins (alt. 0) : `decor-arbre-runique.png`, `decor-cristaux-cyan.png`, `decor-arche-jardin.png`
- Terrasses (alt. 1) : `decor-cristaux-amethyste.png`, `decor-brasero.png`, `decor-pilier-violet.png`
- Sommet (alt. 2) : `decor-obelisque-dore.png`, `decor-rochers-sommet.png`, `decor-pedestal-runique.png`

Les 9 sprites sont chargés en partie dans les 3 altitudes (voir captures).

### Skins et armures (186 vues, WebP 512×512 détourés)
- 15 familles : `braise, roseau, galet, miel, sureau, brume, cuivre, givre, sakura, abysse, faucon, tempete, emeraude, phenix, nebuleuse`.
- 6 vues par famille : `avant, arriere, gauche, droite, dessus, dessous`.
- Skins : `skin-<famille>-<vue>.webp` dans `assets/drive/skins/` (15 × 6 = 90). Exemple : `skin-braise-avant.webp`, `skin-nebuleuse-avant.webp`.
- Armures : `armure-<famille>-<vue>.webp` dans `assets/drive/armures/` (15 × 6 = 90). Exemple : `armure-braise-avant.webp`, `armure-nebuleuse-avant.webp`.
- Zombies : `zombie-nebuleuse-avant.webp`, `zombie-nebuleuse-arriere.webp`, `zombie-nebuleuse-gauche.webp`, `zombie-nebuleuse-droite.webp`, `zombie-nebuleuse-dessus.webp`, `zombie-nebuleuse-dessous.webp` dans `assets/drive/zombies/` (6).
- En jeu : la vue `avant` est utilisée en sprite ; le corps 3D et le bâton 3D sont masqués quand un skin Drive est actif (le dessin du skin contient déjà son arme), l'anneau au sol, la bulle et les effets 3D sont conservés. L'armure équipée est dessinée par-dessus le skin (rendu supérieur). Pour Nébuleuse l'armure couvre tout le corps ; pour Braise la cape d'armure se superpose au skin visible.
- Planches et archives vérifiées dans le Drive : 33 planches (`planche-bonus.png`, `planche-decor.png`, 31 `planche-skin-*.png` / `planche-armure-*.png`) et les 2 ZIP `runefall-assets-bonus-decor.zip`, `runefall-skins-armures-vues.zip`.

### Pouvoir Nébuleuse
- Réservé au chapeau `nebuleuse` de rareté 4 (mythique), pas une carte bonus. La fiche du chapeau affiche 2 statistiques + 2 pouvoirs dont « Invocation mythique — 3 zombies faibles / 30 s » avec l'icône PNG Drive.
- Toutes les 30 s : 3 petits zombies apparaissent autour du joueur, ciblent le bot vivant le plus proche de la même altitude et l'attaquent (4 dégâts, cadence 1,1 s, durée 18 s).
- Vérifié : 3 zombies invoqués, tous ciblent le bot placé à 4 m (le plus proche) et le font passer de 89 à 65 PV ; aucun autre skin testé ne déclenche le pouvoir (Nébuleuse rareté 3 : inactif ; Braise mythique : inactif).

## 3. XP de kill cohérente

- Cause : le toast utilisait un montant calculé avant l'application réelle du gain (multiplicateur d'XP et minimum de niveau 1 non pris en compte), d'où « +180 XP » face à 5 XP affichés.
- Correction : un seul montant est calculé au kill (`base × multiplicateur d'XP`), arrondi ; si le joueur est niveau 0 et que ce montant ne suffit pas à atteindre le niveau 1, il est complété au montant requis. Ce montant exact est crédité, compté dans `xpStats.killXp`, puis affiché dans le toast. Le HUD est mis à jour dans la même image.
- Vérifié à 0 XP :
  - Kill d'un bot du sommet, niveau 0 : base 180 × 1,085 = 195 → toast « +195 XP », HUD « Niv. 1 · 5 / 230 », `killXp = 195`, choix Feu / Eau / Vent affiché.
  - Kill d'un bot des jardins, niveau 0 : base 80 × 1,085 ≈ 87, complété à 190 → toast « +190 XP », HUD « Niv. 1 · 0 / 230 », `killXp = 190`, choix Feu / Eau / Vent affiché.

## 4. Preuves (`tests/v251/`)

Captures en 844×390 (téléphone horizontal), Playwright, console sans erreur ni requête échouée sur tous les scénarios :
- `bonus-drive-844x390.png` : 3 cartes bonus avec les PNG du Drive (`bonus-recharge-reduite.png`, `bonus-poison.png`, `bonus-corps-a-corps.png`).
- `skin-nebuleuse-844x390.png` : skin Nébuleuse + armure Nébuleuse par-dessus en partie, avec les 3 zombies invoqués.
- `skin-braise-844x390.png` : skin Braise + armure Braise par-dessus en partie.
- `decor-alt0-844x390.png`, `decor-alt1-844x390.png`, `decor-alt2-844x390.png` : arbre runique (jardins), cristaux améthyste (terrasses), obélisque doré (sommet) en partie.
- `kill-0xp-844x390.png` : toast « +195 XP », HUD « Niv. 1 · 5 / 230 » et cartes Feu / Eau / Vent.

Les captures de skin ont été cadrées avec l'API de test `setPhotoZoom` (zoom de capture ; en jeu le zoom reste à 1) et les toasts transitoires ont été masqués pour dégager le personnage. Les scénarios de kill et de cartes utilisent le HUD et les toasts réels.

## 5. Ce qui manque

Aucun fichier demandé ne manque : tous les PNG bonus, les 9 décors, les 186 vues, les planches et les ZIP sont présents dans le Drive. Le Drive ne fournit pas de vues séparées d'armes (bâtons, orbes, anneaux) ; ce n'était pas demandé, les armes 3D existantes restent utilisées (masquées visuellement quand le skin Drive dessine déjà l'arme).
