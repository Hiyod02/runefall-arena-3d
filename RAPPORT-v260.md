# Runefall Arena 3D — Rapport v260 (images cassées et chevauchements)

**Statut :** **v260 = build de test** sur la page itch.io protégée par mot de passe (`260-r2`, build `#2863225`, précédent `#2862495`). **La version officielle reste la v256**, rien n'a été publié en public. **GitHub :** commit local créé sur la branche de travail ; poussée distante impossible depuis la VM faute de jeton (`GITHUB_TOKEN` / `GH_TOKEN` absents, voir § 9). Preuves : `tests/v260/` (23 captures 844×390) + `runefall-arena-3d-v260-itch.zip` (408 fichiers, 118 745 408 octets, sha256 `2cc69914a46f7374cbe045b38f782201345525db118a7977c7b4b72a9dc78a93`).

**Ce qui change en un paragraphe :** le skin de l'accueil est **fixe, de face, en grand**, avec ses capacités juste en dessous ; les **15 aperçus de niveaux** affichent la vraie image de chaque map (versions légères 480×480 des `map-<theme>-vue.png` du Drive, originaux intacts), les niveaux verrouillés sont gris avec un cadenas **SVG** par-dessus ; la boutique affiche les **3 vrais coffres en PNG** (simple / royal / légendaire) ; **tous les glyphes-icônes** (▲ ➤ ✦ ⛶ 🗗 ⏸ ▶ 🔒 ✓ ⚠ ★ ♛ ✎, préfixe `✦` des critiques, flèche `➜` du fil d'éliminations) sont remplacés par des **SVG vectoriels** ou du texte — plus aucun « ! » ni rectangle noir possible selon la police ; chaque icône du menu bas a un **petit libellé** dessous ; le HUD de partie regroupe **pause + plein écran + nom du niveau + vivants/temps/niveau** en une seule barre **en haut à gauche** (rien au centre, aucun chevauchement) ; **JOUER** ne recouvre plus le personnage, ses capacités ni le bouton plein écran, qui **fonctionne** (menu et partie) ; chaque carte de niveau montre **numéro, nom, étoiles de difficulté (1 à 5) et rareté des bots** ; un bouton **Désactiver** le mode développeur est visible dans le **menu**, l'écran **Niveaux** et les **Paramètres** quand le mode est actif, et rend la progression réelle sans rien perdre.

---

## 1. Accueil : personnage fixe, de face, en grand, capacités en dessous

- **Image** : `#menu-hero-img` = `assets/v258/skins-cut/skin-<clé>.png` (vue de face « avant »), `transform: none !important`, `animation: none !important`, `transition: none !important` (règle `#menu .v258-hero-art img` dans `style-v260.css`). Aucun canvas 3D, aucune rotation, aucun script d'animation sur ce skin.
- **Mesures 844×390** (`__runefall.menuInfo()`) : image **319 × 319 px** à `x 283..602, y 6..325`, centrée sur `cx = 442` ; `rotated: false`, `anim: "none"`, `transform: "none"`.
- **Capacités en dessous** : bloc `#menu-hero-info` (nom, badge de rareté avec icône, liste des pouvoirs `#menu-char-powers`) sous le personnage, `y 329..385`, largeur 223 à 264 px.
  - Skin commun (Paysan) : `Attaque élémentaire · Tir de base` + `Dash · Esquive rapide` (les communs n'ont pas de passif : on affiche les capacités de base au lieu d'un « Aucun pouvoir » sec).
  - Skin légendaire (Roi) : `Passif +10 % PV`, `Onde royale 16 s`, `Bouclier royal 24 s`.
- **Garde-fous** : `#menu .m3-top-right { z-index: 7 }`, grille `minmax(196px,.62fr) minmax(0,1.28fr) minmax(156px,.50fr)`, JOUER `padding clamp(7px,1.9vh,15px) clamp(11px,1.5vw,22px)` et texte `clamp(25px,9.3vh,50px)`.
- **Chevauchements mesurés** : `playHero:false`, `playInfo:false`, `playStage:false`, `playFs:false`, `playTopRight:false` ; JOUER `x 666..834, y 332..385` ; bouton plein écran `x 756..792, y 6..43`, cliquable (`elementFromPoint` = bouton).
- **Captures** : `tests/v260/01-accueil.png` (Paysan, skin par défaut), `tests/v260/01b-accueil-pouvoirs.png` (Roi, 3 capacités), `tests/v260/14-accueil-tactile.png` (mode tactile).

---

## 2. Images cassées à réparer

### 2.1 Aperçus des 15 niveaux

- **Source** : les 14 `assets/v258/maps/map-<theme>-vue.png` du Drive (1600×1600, **originaux intacts**) + pour le niveau 1 (Arène des Trois Cimes, absent du Drive) une capture propre du jeu, HUD masqué.
- **Dérivés v260** : 15 fichiers **`assets/v260/maps/map-<theme>-vue.webp`**, 480×480, qualité 88, 25 à 72 Ko chacun (total < 1 Mo), chargés en `loading="lazy"`.
- **Rendu de la carte** : `<img class="lv-img">` en fond du cadre `.lv-thumb` (plus de `--thumb` sur la texture de terrain, plus de dégradé vide), numéro, nom, étoiles, libellé bots.

| Niv. | Thème / clé | Fichier affiché | Source | Taille |
|---:|---|---|---|---:|
| 1 | `arene` — Arène des Trois Cimes | `assets/v260/maps/map-arene-vue.webp` | capture propre du jeu (HUD masqué), Drive sans `map-arene-vue.png` | 25 Ko |
| 2 | `desert` | `assets/v260/maps/map-desert-vue.webp` | `assets/v258/maps/map-desert-vue.png` (Drive) | 49 Ko |
| 3 | `volcan` | `assets/v260/maps/map-volcan-vue.webp` | `assets/v258/maps/map-volcan-vue.png` (Drive) | 52 Ko |
| 4 | `glacier` | `assets/v260/maps/map-glacier-vue.webp` | `assets/v258/maps/map-glacier-vue.png` (Drive) | 46 Ko |
| 5 | `foret` | `assets/v260/maps/map-foret-vue.webp` | `assets/v258/maps/map-foret-vue.png` (Drive) | 56 Ko |
| 6 | `iles` | `assets/v260/maps/map-iles-vue.webp` | `assets/v258/maps/map-iles-vue.png` (Drive) | 56 Ko |
| 7 | `marais` | `assets/v260/maps/map-marais-vue.webp` | `assets/v258/maps/map-marais-vue.png` (Drive) | 57 Ko |
| 8 | `cristal` | `assets/v260/maps/map-cristal-vue.webp` | `assets/v258/maps/map-cristal-vue.png` (Drive) | 54 Ko |
| 9 | `observatoire` | `assets/v260/maps/map-observatoire-vue.webp` | `assets/v258/maps/map-observatoire-vue.png` (Drive) | 61 Ko |
| 10 | `automne` | `assets/v260/maps/map-automne-vue.webp` | `assets/v258/maps/map-automne-vue.png` (Drive) | 55 Ko |
| 11 | `lagon` | `assets/v260/maps/map-lagon-vue.webp` | `assets/v258/maps/map-lagon-vue.png` (Drive) | 54 Ko |
| 12 | `ruines` | `assets/v260/maps/map-ruines-vue.webp` | `assets/v258/maps/map-ruines-vue.png` (Drive) | 63 Ko |
| 13 | `champignons` | `assets/v260/maps/map-champignons-vue.webp` | `assets/v258/maps/map-champignons-vue.png` (Drive) | 62 Ko |
| 14 | `orage` | `assets/v260/maps/map-orage-vue.webp` | `assets/v258/maps/map-orage-vue.png` (Drive) | 56 Ko |
| 15 | `ville` | `assets/v260/maps/map-ville-vue.webp` | `assets/v258/maps/map-ville-vue.png` (Drive) | 70 Ko |

- **Verrouillé** : la carte garde son image, grisée (`filter: grayscale(1) brightness(.56)` sur `.lv-img` uniquement, plus de `filter` global sur la carte) avec un **cadenas SVG** centré (`.lv-lock`, 20–30 px) par-dessus. L'ancien cadenas emoji venait de `style-v259.css` (`.level-card.locked .lv-thumb::after { content:"🔒" }`) : neutralisé par `content: none !important` dans `style-v260.css`.
- **Vérifié** : 15/15 cartes avec `img.complete && naturalWidth > 0` (profil réel : 1 débloqué + 14 verrouillés ; mode dev : 15 débloqués), 0 image cassée, 0 en attente. Captures `tests/v260/02-niveaux.png`, `02b-niveaux-bas.png`, `03-niveaux-dev-actif.png`.

### 2.2 Coffres Royal et Légendaire (boutique)

- **Dérivés v260** : conversions **PNG sans perte 256×256** des illustrations existantes, référencées dans `SHOP_CHESTS` et pour le coffre de révélation (`#cr-chest-img` → coffre simple).

| Coffre | Fichier affiché | Source | Poids |
|---|---|---|---:|
| Simple | `assets/v260/chests/coffre-simple.png` | `assets/ui/coffre-bois.webp` | 91 Ko |
| Royal | `assets/v260/chests/coffre-royal.png` | `assets/ui/coffre-argent.webp` | 90 Ko |
| Légendaire | `assets/v260/chests/coffre-legendaire.png` | `assets/ui/coffre-or.webp` | 90 Ko |

- **Vérifié** : les 3 cartes de la boutique affichent un coffre distinct et reconnaissable — bois doré (simple), argent/glace (royal), or/rouge phénix (légendaire) — `naturalWidth = 256`, aucune image cassée ; halo de rareté, prix et « Sans doublon » (coche désormais **SVG**) conservés. Révélation de coffre testée avec `coffre-royal.png` (`cr-chest-img` chargé, 256×256). Captures `tests/v260/04-boutique.png`, `16-coffre-reveal.png`.

### 2.3 Icônes « ! » et glyphes remplacés par de vraies icônes (SVG / images)

Tous les glyphes Unicode utilisés comme icônes ont été retirés du HTML et du JS ; ils sont remplacés par des **SVG inline** (constantes `SVG_LOCK`, `SVG_CHECK`, `SVG_CROWN`, `SVG_STAR`, `SVG_FS_ENTER`, `SVG_FS_EXIT`, `SVG_PAUSE`, `SVG_PLAY` dans `script.js`, SVG écrits en dur dans `index.html`) ou par du texte. Un scan statique de `index.html` et `script.js` (hors commentaires) ne trouve plus aucun de ces glyphes.

| Glyphe retiré | Où il servait | Remplacement v260 |
|---|---|---|
| `➤` | DASH (anneau `#dash-glyph`, bouton tactile `#btn-dash`) | SVG double chevron `.ico-dash` |
| `✦` | bouton SURCHARGE `#power-glyph`, crête de résultat, toast Vesper | SVG éclair (Surcharge), SVG étoile `.ico-star` (résultat) ; toast en texte |
| `⛶` / `🗗` | bouton plein écran (menu et partie), `updateFullscreenUI()` | SVG `.ico-fs` / `.ico-fs` « sortie » (4 coins), libellé et `title` mis à jour |
| `⏸` / `▶` | bouton pause / reprise (`#btn-pause`) | SVG `.ico-pause` / `.ico-play` |
| `🔒` | cartes de niveaux (CSS `::after`), cartes de skins, 3 emplacements d'éléments verrouillés, emplacement verrouillé | SVG `.ico-lock` (cadenas à anse + serrure) |
| `✓` | niveau terminé, skin équipé, « Sans doublon » de la boutique | SVG `.ico-check` |
| `⚠` | `#pulse-alert`, `#mist-alert`, toasts (hors zone, coffre au sommet, combo) | texte seul + pastille animée CSS sur les deux alertes |
| `★` | étiquette « Prime » des nameplates | texte « Prime » |
| `♛` | couronne des nameplates, crête de victoire, marqueur coffre boussole/mini-carte, toast Vesper | SVG `.ico-crown`, `drawMapGlyph(ctx,'crown',…)` vectoriel |
| `✎` | crayon du pseudo (accueil) | SVG `.ico-pencil` |
| `▲` | flèches objectif / coffre / zone sûre / guide du didacticiel | SVG `.ico-arrow` (rotation inchangée par `style.transform`) |
| `✦ ` (préfixe) | chiffres de dégâts critiques | retiré (la classe `crit` et le tag « PRÉCISION ×1,75 » suffisent) |
| `➜` | fil d'éliminations (désactivé) | `→` (texte) |
| `→` | textes « Rayon 30 → 25 m » | « Rayon 30 à 25 m » |

- Les autres icônes restent des **images réelles** déjà présentes : icônes du menu (`assets/ui/menu-*.webp`, `montee-niveau.webp`), pièce (`monnaie-pieces.webp`), icônes de rareté (`assets/rarity/*.webp`), icônes de pouvoirs (`assets/drive/bonus/bonus-*.png`, `assets/v258/icons/skin-pouvoir-zombies.png`), icône du gros bouton ATTAQUE (`montee-niveau.webp`), icônes des boutons pouvoirs (`cpower-ico-*`).
- **Vérifié écran par écran** (Chromium cloud, 844×390) : aucun glyphe-icône visible, aucune image cassée, aucun rectangle noir (voir § 5).

---

## 3. Libellés sous les icônes du menu bas

- Chaque bouton-icône de la colonne gauche du menu contient désormais un `<span class="m3-ico-lab">` sous l'image : **Grimoire**, **Missions** (haut), **Niveaux**, **Boutique**, **Héros**, **Récomp.** (bas).
- **CSS** : `#menu .m3-left-main` et `#menu .m3-left-bottom` en ligne (`flex-wrap: nowrap` en bas), boutons `flex-direction: column`, icône 22–31 px, libellé `clamp(6.8px,1.8vh,9px)`, largeur `clamp(42px,12.6vh,54px)`.
- **Mesures** (`menuInfo().labels`) : les 6 libellés sont **visibles** et **entièrement à l'intérieur** de leur bouton (`visible:true, inside:true` pour les 6) ; les 4 boutons du bas tiennent dans la colonne gauche `x 10..219` en 844×390.
- **Captures** : `tests/v260/15-menu-bas-libelles.png` (bande du bas agrandie ×2 : icônes + libellés + capacités + JOUER), `01b-accueil-pouvoirs.png`, `14-accueil-tactile.png`.

---

## 4. Chevauchements (HUD de partie, JOUER, plein écran, boutons du bas)

### 4.1 Barre haute regroupée en haut à gauche

- **Structure** (`index.html`) : `#hud-topleft` (nouveau conteneur, `position:absolute; left:8px; top:6px; display:flex; gap:5px`) contient dans l'ordre : `#btn-pause`, `#btn-fullscreen`, `#map-name-hud` (nom du niveau, **toujours visible**, plus de minuterie de 12 s), puis `.hud-top.hud-mini` (Vivants, Temps, Niv., barre XP). Les anciens boutons pause/plein écran en bas du DOM et le `.hud-top` centré (`left:50%; transform:translateX(-50%)`) sont neutralisés (`position:static !important; left/top/transform:none !important`).
- **Mesures 844×390, niveau 9 (nom le plus long), 19 bots + joueur** :

| Élément | x | y | largeur × hauteur |
|---|---:|---:|---|
| Pause (`#btn-pause`) | 8..42 | 6..40 | 34 × 34 |
| Plein écran (`#btn-fullscreen`) | 47..80 | 6..40 | 34 × 34 |
| Nom `Niveau 9 · Observatoire de nuit étoilée` | 85..261 | 14..31 | 176 × 17 |
| Vivants / Temps / Niv. / XP | 266..513 | 13..33 | 247 × 20 |
| Barre de vie compacte (`.hud-vitals-mini`) | 8..109 | 48..69 | 101 × 21 |

- **Chevauchements** : `pauseFs:false`, `fsMap:false`, `mapTop:false`, `pauseMap:false`, `topVitals:false`. La barre entière tient dans `x 8..513` (fin à 61 % de la largeur), **rien n'est centré** en haut (`left:50%` supprimé), le nom du niveau ne touche plus le compteur VIVANTS. Les 60 à 65 % de droite restent libres (minimap, etc.).
- Le toast en double « Niveau N · nom » à l'entrée en partie est supprimé (`applyMapForMatch`), le nom restant affiché en permanence dans la pastille.

### 4.2 Plein écran

- **Menu** : `#btn-menu-fullscreen` (SVG) reste dans `.m3-top-right` (`z-index:7`), à `x 756..792, y 6..43` ; JOUER commence à `x 666, y 332` → aucun recouvrement, clic accessible (`elementFromPoint` = bouton).
- **Partie** : `#btn-fullscreen` dans `#hud-topleft`, clic testé → `document.fullscreenElement = <html>`, `aria-label` et icône passent à « Quitter le plein écran », second clic → sortie (`fullscreenElement = null`, libellé « Passer en plein écran »).
- **Menu, clic réel testé aussi** : `document.fullscreenElement = <html>`, libellé « Quitter le plein écran ».
- **Tactile** : l'ancienne règle `body.touch-ui #hud #btn-fullscreen { display:none }` est neutralisée (`display:grid !important` dans `style-v260.css`) ; le bouton est visible et cliquable en mode tactile (`fs:true`, `fsClickable:true`).

### 4.3 JOUER et boutons du bas (844×390)

- JOUER : `x 666..834, y 332..385` (168 × 53) — ne recouvre ni le personnage (`283..602, y 6..325`), ni le bloc capacités (`x 330..554, y 329..385`), ni le bouton plein écran, ni `.m3-top-right`.
- Menu tactile 844×390 : les 6 boutons-icônes avec libellés sont entièrement dans l'écran ; JOUER reste à droite.
- En partie tactile 844×390 : `#touch-actions` `x 624..830, y 272..376` — ATTAQUE `729..829` (100×100), DASH `620..670` (50×50), 2 boutons pouvoirs au-dessus, tous entièrement visibles ; la barre haute s'arrête à `x 525`, aucun chevauchement avec les boutons du bas (`topActions:false`).
- **Captures** : `tests/v260/10-partie-hud.png` (niveau 9, nom long), `10b-partie-plein-ecran.png`, `10c-pause.png`, `12-partie-tactile.png`, `14-accueil-tactile.png`.

---

## 5. Niveaux et difficulté visibles

- **Chaque carte** (`renderLevels` réécrit) affiche : **numéro** (`.lv-num`), **nom** (`.lv-name`), **étoiles de difficulté** (`.lv-stars`, 5 étoiles CSS `clip-path`, allumées = `ceil(n / 3)`) et **rareté des bots** (`.lv-meta` : icône de rareté + « Bots : communs / rares / épiques / légendaires »), plus la coche SVG si le niveau est terminé.
- **Barème** : 1 étoile N1–N3, 2 étoiles N4–N6, 3 étoiles N7–N9, 4 étoiles N10–N12, 5 étoiles N13–N15. **Bots** : communs N1–N2 (`maxSkinRarity 0`), rares N3–N5 (`1`), épiques N6–N9 (`2`), légendaires N10–N15 (`3`) — pools `DIFFICULTY_LEVELS[].maxSkinRarity` / `botSkinPool` inchangées.
- **Nouveaux accesseurs** : `levelPreviewPath(def)`, `levelStars(n)`, `levelBotRarity(n)`, `levelBotLabel(n)` ; `levelsInfo.list[]` expose `preview`, `stars`, `botLabel`, `minSkinRarity`, `maxSkinRarity`, `botHpMult`, `botDmgMult`, `botCharPowers`. Attributs DOM `data-stars`, `data-bots` et `title` complet sur chaque carte.
- **Vérifié sur les 15 cartes** : `1 s1 b0`, `2 s1 b0`, `3 s1 b1`, `4 s2 b1`, `5 s2 b1`, `6 s2 b2`, `7 s3 b2`, `8 s3 b2`, `9 s3 b2`, `10 s4 b3`, `11 s4 b3`, `12 s4 b3`, `13 s5 b3`, `14 s5 b3`, `15 s5 b3` (ex. carte 10 : « Bots : légendaires », 4 étoiles ; carte 1 : « Bots : communs », 1 étoile).
- **Mode développeur — bouton Désactiver visible quand actif** :
  - **Menu** : `#menu-dev-bar` (« Mode dev actif » + bouton `#btn-menu-dev-off` **Désactiver**) sous le solde de pièces ; masqué quand le mode est inactif.
  - **Niveaux** : `#levels-dev-bar` dans l'en-tête (à côté de « N pièces » et « Retour ») ; masqué quand inactif.
  - **Paramètres** : `#dev-active-box` + `#btn-dev-off` (existant v259, conservé).
  - **Test de désactivation** (profil : 5000 pièces, 25 skins, 1 niveau réellement débloqué) : clic sur `#btn-levels-dev-off` → `devMode:false`, bandeau masqué, 14 cartes verrouillées de nouveau, **pièces 5000 conservées, 25 skins conservés, `realLevelsUnlocked:1`** ; clic sur `#btn-menu-dev-off` → `devMode:false`, bandeau masqué, pièces et skins inchangés ; clic sur `#btn-dev-off` → `devMode:false`, `btnDevOffVisible:false`, pièces/skins inchangés. Toast « Mode développeur désactivé — progression réelle conservée. ».
- **Captures** : `tests/v260/02-niveaux.png`, `02b-niveaux-bas.png`, `03-niveaux-dev-actif.png`, `03c-menu-dev-actif.png`, `06-reglages.png`, `06b-reglages-dev-actif.png`.

---

## 6. Vérification « 0 image cassée, 0 rectangle noir, 0 “!” » dans tous les écrans

Méthode (Chromium cloud, 844×390, `preview_playwright`) : à chaque écran, liste des `<img>` visibles avec `complete && naturalWidth === 0` (cassées), `!complete` (en attente), parcours de tous les nœuds texte visibles avec la regex `[▲▼➤➜✦⛶⏸▶🗗🔒🔓✓✔⚠★☆♛✎✏�]`, relevé des erreurs console et des requêtes en échec.

| Écran | Capture (`tests/v260/`) | Images visibles | Cassées | En attente | Glyphes-icônes | Erreurs console |
|---|---|---:|---:|---:|---:|---:|
| Accueil — Paysan (profil neuf) | `01-accueil.png` | 15 | 0 | 0 | 0 | 0 |
| Accueil — Roi légendaire + 3 capacités | `01b-accueil-pouvoirs.png` | 16 | 0 | 0 | 0 | 0 |
| Accueil tactile 844×390 | `14-accueil-tactile.png` | 16 | 0 | 0 | 0 | 0 |
| Niveaux — progression réelle (1 débloqué, 14 gris + cadenas) | `02-niveaux.png`, `02b-niveaux-bas.png` | 43 | 0 | 0 | 0 | 0 |
| Niveaux — mode dev actif (15 débloqués, bandeau + Désactiver) | `03-niveaux-dev-actif.png` | 43 | 0 | 0 | 0 | 0 |
| Menu — mode dev actif (bandeau + Désactiver) | `03c-menu-dev-actif.png` | 16 | 0 | 0 | 0 | 0 |
| Boutique — 3 coffres PNG | `04-boutique.png` | 34 | 0 | 0 | 0 | 0 |
| Héros / Skins — 25 cartes | `05-heros.png` | 73 | 0 | 0 | 0 | 0 |
| Réglages | `06-reglages.png` | 12 | 0 | 0 | 0 | 0 |
| Réglages — mode dev actif + Désactiver | `06b-reglages-dev-actif.png` | 12 | 0 | 0 | 0 | 0 |
| Grimoire (cercle runique + fiche) | `07-grimoire.png` | 31 | 0 | 0 | 0 | 0 |
| Missions | `08-missions.png` | 17 | 0 | 0 | 0 | 0 |
| Récompenses | `09-recompenses.png` | 25 | 0 | 0 | 0 | 0 |
| Partie — niveau 9, nom long, HUD haut gauche | `10-partie-hud.png` | 9 | 0 | 0 | 0 | 0 |
| Partie — plein écran (bouton cliqué) | `10b-partie-plein-ecran.png` | 9 | 0 | 0 | 0 | 0 |
| Pause | `10c-pause.png` | 9 | 0 | 0 | 0 | 0 |
| Partie tactile — niveau 9 | `12-partie-tactile.png` | 10 | 0 | 0 | 0 | 0 |
| Téléphone en portrait 390×844 | `13-portrait.png` | — | 0 | 0 | 0 | 0 |
| Didacticiel (étape 1/8, flèche SVG) | `18-didacticiel.png` | 8 | 0 | 0 | 0 | 0 |
| Révélation de coffre (coffre royal) | `16-coffre-reveal.png` | 4 | 0 | 0 | 0 | 0 |
| Résultat — défaite (crête étoile SVG) | `17-resultat.png` | 1 | 0 | 0 | 0 | 0 |

- **Console** : 0 erreur JS (`pageerror`) et 0 message d'erreur console sur l'ensemble des parcours ; après création de `map-arene-vue.webp`, plus aucune requête 404 (le seul 404 observé en cours de route était ce fichier avant sa capture, corrigé et re-vérifié).
- **Rectangles noirs** : aucun emplacement média vide ou noir — les cartes de niveaux sans image (ancien dégradé sombre ou texture manquante du niveau 1) affichent désormais une image réelle chargée ; les 3 coffres affichent leur PNG ; les icônes sont des SVG ou des images chargées.
- **Portrait** : l'écran « Tourne ton téléphone » s'affiche normalement (`#rotate-device` visible, SVG inline intact).
- **Didacticiel** : flèche guide en SVG (`arrowSvg:true`), 0 glyphe, 0 image cassée, 0 erreur.

---

## 7. Publication

### itch.io (page protégée par mot de passe, rien en public)

- **Butler** : `hiyod02/runefall-arena-3d:html5`, version **`260-r2`**, build **`#2863225`** (précédent `#2862495`), upload `#21757520` ; paquet `runefall-arena-3d-v260-itch.zip` (**408 fichiers**, 114,55 MiB / 118 745 408 octets, 99,85 % réutilisé, 171 Ko de données nouvelles, correctif de simplification CSS/JS, sha256 `2cc69914a46f7374cbe045b38f782201345525db118a7977c7b4b72a9dc78a93`).
- **Contenu du zip** : le contenu v259 (389 fichiers) + `style-v260.css` + `assets/v260/chests/*.png` (3) + `assets/v260/maps/*.webp` (15), avec `index.html` (`style-v260.css?v=260&r=1`, `script.js?v=260&r=1`) et `script.js` v260. Les sources brutes du Drive (`assets/v258/{skins,decor,maps,planches}`), `tests/`, `tools/`, `backups/` restent hors zip.
- **Statut vérifié** : `butler status` → `✓ #2863225 (from #2862495) | 260-r2`. Page non connectée : https://hiyod02.itch.io/runefall-arena-3d → HTTP 200, page mot de passe (`password_page`) présente, aucun cadre de jeu : toujours **protégée**, rien en public.

### GitHub

- **Commit local** sur la branche `freebuff/8d17e34ce4ab95f6c9abeeec` (parent `994c622` = v259) : `index.html`, `script.js`, `style-v260.css`, `assets/v260/` (18 fichiers), `RAPPORT-v260.md`, `README.md`.
- **Poussée distante NON faite** : `GITHUB_TOKEN` et `GH_TOKEN` sont **absents** de l'environnement des commandes (seuls `ITCHIO_API_KEY` et `ITCH_PAGE_PASSWORD` sont présents). Le remote `origin` est configuré localement vers `https://github.com/Hiyod02/runefall-arena-3d.git` (sans identifiants) mais la branche distante `freebuff/8d17e34ce4ab95f6c9abeeec` pointe sur un ancien commit divergent (`92dd702`, v250) et `main` sur `8a3c9bb` (v256 officielle, sans les assets v258/v260) : une poussée forcée n'est pas faite et `main` n'est pas touché. Pour publier : enregistrer un jeton GitHub fin (fine-grained, `Contents: Read and write` sur `Hiyod02/runefall-arena-3d`) comme secret de projet **`GITHUB_TOKEN`** dans Freebuff → Settings → Project settings → Secrets, puis demander la poussée : la branche `v260` (et `v259`) sera poussée sans forcer. Le commit v259 (et v258) reste lui aussi local.

---

## 8. Limites, remarques honnêtes

- **Niveau 1 (Arène)** : le Drive ne contient pas de `map-arene-vue.png` (14 fichiers `map-<theme>-vue.png` seulement) ; son aperçu est donc une capture propre du jeu (HUD masqué), convertie en WebP 480×480. Les 14 autres aperçus sont les vraies images du Drive, simplement réduites (originaux intacts).
- **Coffres** : le Drive ne contient pas d'illustration « coffre royal » ou « coffre légendaire » séparée ; les PNG v260 sont les illustrations de coffres existantes (bois, argent, or) converties sans perte — visuellement distinctes et reconnaissables (bois doré / argent-glace / or-rouge).
- **Icône du bouton ATTAQUE tactile** : l'image existante `assets/ui/montee-niveau.webp` est conservée (elle se charge, aucun « ! ») ; DASH, SURCHARGE, pause, plein écran, cadenas, coches, couronnes, étoiles et flèches sont en SVG.
- **Nom le plus long** : « Niveau 9 · Observatoire de nuit étoilée » tient en 176 px dans la pastille (max 228 px) ; un nom plus long serait tronqué avec `…` (`text-overflow: ellipsis`), jamais superposé.
- **Apparence des étoiles** : étoiles CSS `clip-path` (remplies or pour la difficulté, gris clair pour les étoiles non acquises ; grisées sur les cartes verrouillées), pas des images.
- **Tests** : Chromium cloud 844×390 avec rendu logiciel et temps ralenti ; pas de test sur téléphone physique, ni manette, ni audio écouté. Le mode tactile est simulé par `?touch=1` (`body.touch-ui`).
- **GitHub** : voir § 7 — commit local seulement, poussée impossible sans `GITHUB_TOKEN`.

---

## 9. Fichiers

- **Modifiés** : `index.html` (lien `style-v260.css?v=260&r=2`, `script.js?v=260&r=2`, `#hud-topleft` avec pause/plein écran/nom du niveau/barre vivants, SVG inline à la place des glyphes, libellés `.m3-ico-lab`, bloc capacités `#menu-hero-info`, `#menu-dev-bar` + `#levels-dev-bar`, `#cr-chest-img` PNG), `script.js` (12 208 lignes : constantes SVG, `charPowerListHtml` avec capacités de base pour les communs, `renderMenuHero` rareté avec icône, `SHOP_CHESTS` PNG, `renderShop` / `renderCollection` SVG, `renderLevels` réécrit + `levelPreviewPath` / `levelStars` / `levelBotRarity` / `levelBotLabel`, `refreshDevSettings` + `refreshMenuUI`, `updateFullscreenUI` SVG sur les 2 boutons, `drawMapGlyph` boussole/mini-carte, `showMapNameHud` permanent, toast doublon supprimé, liaisons `#btn-menu-dev-off` / `#btn-levels-dev-off`, `menuInfo()` / `levelsInfo` enrichis, `toggleFullscreen()` dans l'API de test), `README.md` (en-tête v260).
- **Créés** : `style-v260.css` (219 lignes), `assets/v260/chests/coffre-simple.png`, `coffre-royal.png`, `coffre-legendaire.png` (256×256), `assets/v260/maps/map-<theme>-vue.webp` (15, 480×480), `RAPPORT-v260.md`, `runefall-arena-3d-v260-itch.zip` (408 fichiers), `tests/v260/` (23 captures 844×390), `backups/v260-avant-20261224-165103/` (`script.js`, `index.html`, `style-v259.css` avant édition).
- **Supprimés** : captures d'audit jetables `tests/v260-audit-*.png` (6), `tests/v260-diag-menu.png`, captures de travail `tests/v260/_arene-frame.png`, `_arene-src.png`, `audit-menu.png`, `16b-coffre-reveal-apres.png`, `03b-niveaux-apres-desactivation.png`.
- **Non touchés** : `vendor/`, les assets existants (`assets/ui/`, `assets/v258/`, `assets/drive/`, `assets/rarity/`, `assets/icons/`, `assets/nexus/`), les originaux du Drive, la visibilité de la page itch.io, la version officielle v256, `style-v259.css` et les CSS antérieurs (surchargés par `style-v260.css`).
