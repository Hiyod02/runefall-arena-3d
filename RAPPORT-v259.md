# Runefall Arena 3D — Rapport v259 (mode dev 1345, 15 niveaux progressifs, boutique et skins, 15 maps revues)

**Statut :** **v259 = build de test** sur la page itch.io protégée par mot de passe (`259-r1`, build `#2859849`, précédent `#2858872`). **La version officielle reste la v256**, rien n'a été publié en public. **GitHub :** commit local créé sur la branche de travail ; poussée distante impossible depuis la VM (aucun remote ni jeton git, voir § 8). Preuves : `tests/v259/` (27 captures 844×390 + `simulation-coffres.json`) + `runefall-arena-3d-v259-itch.zip`.

**Ce qui change en un paragraphe :** les 15 maps deviennent 15 niveaux jouables dans l'ordre (le niveau 1 est l'arène, une victoire débloque le suivant), le mode développeur revient dans les Paramètres avec le code **1345** et un bouton pour le désactiver sans rien perdre, la boutique n'a que 3 coffres à pièces avec des probabilités lisibles et la mention « Sans doublon », les éclats disparaissent (monnaie unique = pièces gagnées en jouant), l'écran Skins n'a plus aucun prix ni achat direct, chaque personnage n'a plus qu'**un seul sprite** en partie, les menus sont allégés, et les 15 maps ont été revues une par une (brume, spawns, bots, transparence des deux étages au-dessus, boutons ATTAQUE + 2 pouvoirs à horloge).

---

## 1. Mode développeur dans les Paramètres (code 1345)

- **Accès** : Paramètres → bouton **Mode développeur** → champ de code → saisie de **1345** → « Activer ». Une fois actif, un bandeau vert **« Mode développeur actif »** avec le bouton **Désactiver** remplace le champ.
- **Ce que fait le mode dev (additif uniquement)** : tous les skins utilisables, les 15 niveaux et toutes les maps accessibles, les 20 pouvoirs utiles du Grimoire colorés. Il ne modifie jamais la progression réelle : `devModeOn()`, `ownsCharacter()`, `levelUnlocked()` ajoutent le mode dev par-dessus le profil.
- **Désactivation** : le bouton **Désactiver** remet immédiatement l'affichage sur la progression réelle (et replace le skin et le niveau sélectionnés dans les limites réelles). Aucune donnée n'est perdue.
- **Sauvegarde** : profil **v6** (même clé `runefall.profile.v1`) avec le champ `devMode` ; migration des profils v5 et conversion des anciens éclats en pièces (1 pour 1).
- **Mesures sur le profil de test** (1500 pièces, 1 skin réel : paysan, niveaux 1–3 terminés, niveau 4 débloqué) :

| État | `devMode` | Niveaux débloqués | Skins utilisables | Grimoire | Sélection |
|---|---|---:|---|---|---|
| Mode dev activé (code 1345) | `true` | 15 / 15 (`allLevelsUnlocked:true`) | 25 / 25 (`allSkinsUsable:true`) | 20 / 20 colorés (`grimoireAllColored:true`) | faucheur / niveau 15 possibles |
| Après **Désactiver** | `false` | 4 / 15 (`realLevelsUnlocked:4`) | 1 / 25 (paysan seul) | 1 / 20 | `selectedCharacter` → paysan, `selectedLevel` → 4 |

- **Captures** : `preuve-06a-parametres-dev.png` (bouton dans les Paramètres), `preuve-06b-code-dev.png` (saisie du code), `preuve-06c-dev-actif.png` (bandeau vert + bouton **Désactiver**), `preuve-07-grimoire-dev.png` (Grimoire 20/20 pouvoirs colorés), `preuve-01b-niveaux-dev.png` (15 niveaux débloqués).

---

## 2. 15 niveaux progressifs (ordre fixe, facile → dur)

- **Principe** : les 15 maps sont numérotées 1 à 15 (`DIFFICULTY_LEVELS[1..15]`). **Niveau 1 = Arène des Trois Cimes** (arène d'origine), puis désert, volcan, glacier, forêt, îles, marais, cristal, observatoire, automne, lagon, ruines, champignons, orage, ville.
- **Déblocage** : un profil neuf n'a que le **niveau 1** ouvert. Une **victoire** au niveau N débloque le niveau N+1 (`completeLevel`). Testé : `completeLevel(1)` → 2 débloqué, `completeLevel(2)` → 3 débloqué ; `selectLevel(5)` verrouillé → refusé, sélection inchangée.
- **Écran Niveaux** (bouton au menu, à côté du chip de niveau) : grille 5 colonnes ; débloqués en couleur avec ✓ si terminé, verrouillés **gris avec cadenas 🔒**, niveau sélectionné encadré or. Clic sur un niveau débloqué = sélection ; clic sur un verrouillé = refusé.
- **JOUER** lance le niveau sélectionné ; par défaut, le dernier niveau débloqué est sélectionné. Le chip en haut du menu affiche le niveau courant.
- **Bots de plus en plus forts** : PV ×0,66 → ×1,84, dégâts ×0,42 → ×1,40, palier de bots novice → adepte → champion → légende, et les **pouvoirs de personnage des bots** s'activent à partir du **niveau 6** (`botCharPowers:true`, sauf invocation de zombies). Les skins des bots sont tirés dans une pool qui se décale vers les raretés supérieures avec le niveau.

| Niv. | Clé | Nom affiché | Skin bots (rareté) | Palier bots | PV × | Dégâts × | Pouvoirs bots |
|---:|---|---|---|---|---:|---:|---|
| 1 | `arene` | Arène des Trois Cimes | commun | novice | 0,66 | 0,42 | non |
| 2 | `desert` | Désert des dunes | commun | novice | 0,744 | 0,49 | non |
| 3 | `volcan` | Volcan de lave | commun → rare | adepte | 0,829 | 0,56 | non |
| 4 | `glacier` | Glacier | commun → rare | adepte | 0,913 | 0,63 | non |
| 5 | `foret` | Forêt ancienne | commun → rare | adepte | 0,997 | 0,70 | non |
| 6 | `iles` | Îles flottantes | commun → épique | champion | 1,081 | 0,77 | oui |
| 7 | `marais` | Marais brumeux | commun → épique | champion | 1,166 | 0,84 | oui |
| 8 | `cristal` | Caverne de cristal | commun → épique | champion | 1,25 | 0,91 | oui |
| 9 | `observatoire` | Observatoire de nuit étoilée | commun → épique | champion | 1,334 | 0,98 | oui |
| 10 | `automne` | Verger d’automne | rare → légendaire | champion | 1,419 | 1,05 | oui |
| 11 | `lagon` | Lagon | rare → légendaire | légende | 1,503 | 1,12 | oui |
| 12 | `ruines` | Ruines antiques | rare → légendaire | légende | 1,587 | 1,19 | oui |
| 13 | `champignons` | Champignons géants | épique → légendaire | légende | 1,671 | 1,26 | oui |
| 14 | `orage` | Ciel d’orage | épique → légendaire | légende | 1,756 | 1,33 | oui |
| 15 | `ville` | Ville runique | épique → légendaire | légende | 1,84 | 1,40 | oui |

- **Captures** : `preuve-01-niveaux.png` (profil réel : 1–3 ✓, 4 en or, 5–15 gris 🔒), `preuve-01b-niveaux-dev.png` (15 niveaux débloqués en mode dev), `map-*.png` (les 15 maps).

---

## 3. Boutique revisitée (3 coffres, probabilités lisibles, « Sans doublon »)

- **Présentation** : 3 grandes cartes (255 px de large, illustration du coffre 90–108 px), coffres bois / argent / or immédiatement reconnaissables (simple / royal / légendaire), nom, **prix en gros** (120 / 300 / 600 pièces), tableau des 5 raretés avec pourcentage lisible, **pastille « Sans doublon » sur chaque carte** (et rappel en tête de panneau), **solde de pièces visible** en haut (`1500 pièces`), compteur `1 / 25`, bouton Retour. Les coffres trop chers sont assombris et refusés au clic.
- **Ouverture** : animation de révélation, skin en grand, nom, rareté en couleur ; pièces débitées, skin ajouté au profil. Testé : solde 300 → 180 (coffre simple) → 60, puis achat refusé faute de pièces (solde inchangé).
- **Probabilités affichées** (identiques au code `SHOP_CHESTS`) :

| Coffre | Prix | Commun | Rare | Épique | Légendaire | Mythique |
|---|---:|---:|---:|---:|---:|---:|
| Simple | 120 | 70 % | 25 % | 4 % | 0,9 % | 0,1 % |
| Royal | 300 | 35 % | 40 % | 20 % | 4,5 % | 0,5 % |
| Légendaire | 600 | 10 % | 30 % | 40 % | 18 % | 2 % |

- **Simulation 1000 coffres × 3** (graine fixe **522**, `setGameSeed(522)` puis `simulateChest(id, 1000)` ; deux passages successifs strictement identiques) :

| Coffre | Commun | Rare | Épique | Légendaire | Mythique | Doublons | Série sans doublon |
|---|---:|---:|---:|---:|---:|---:|---|
| Simple (attendu 70 / 25 / 4 / 0,9 / 0,1) | 69,4 % | 25,7 % | 3,8 % | 1,0 % | 0,1 % | **0** | 29 coffres : 24 nouveautés + 5 remboursés → 25/25 |
| Royal (attendu 35 / 40 / 20 / 4,5 / 0,5) | 35,4 % | 39,2 % | 20,5 % | 4,5 % | 0,4 % | **0** | 29 coffres : 24 nouveautés + 5 remboursés → 25/25 |
| Légendaire (attendu 10 / 30 / 40 / 18 / 2) | 9,5 % | 29,4 % | 40,6 % | 18,5 % | 2,0 % | **0** | 22 coffres : 17 nouveautés + 5 remboursés → 18/25 (arrêt à 5 remboursements) |

Écart maximal obtenu / annoncé : **0,8 point** (coffre royal, rare : 40 % annoncés, 39,2 % obtenus). **0 doublon** dans les trois cas. Détail complet : `tests/v259/simulation-coffres.json`.

- **Capture** : `preuve-02-boutique.png`.

---

## 4. Une seule monnaie (pièces) + écran Skins sans achat direct

- **Monnaie unique** : les **pièces** gagnées en jouant (fin de partie, récompenses, missions) remplacent les éclats. Les anciens éclats d'une sauvegarde sont convertis en pièces (1 pour 1) puis supprimés du profil. Vérifié dans le DOM et l'API : `economyInfo = { coins: 1500, hasShards: false, currencies: ['coins'], directSkinBuy: false }` ; plus aucun texte « éclats » dans les panneaux Boutique, Skins, Niveaux, Récompenses, Missions, Résultat (seulement des noms d'interface internes et le sort « Éclats de glace »).
- **Coffres uniquement** : aucun achat direct de skin (`directSkinBuy:false`), tous les skins non possédés sont gris avec cadenas ; aucun bouton ACHETER, aucun prix, aucune fenêtre de confirmation dans l'écran Skins (`buyBtns:0`, `cost:null`, `hasAcheter:false`, `hasPrix:false`).
- **Écran Skins** : personnage sélectionné en **grand** à gauche (aperçu gris s'il n'est pas possédé) avec nom, badge de rareté et **tous ses pouvoirs affichés** (ex. Dragon céleste : Passif, Souffle céleste, Colère du dragon) ; liste des 25 skins groupée par rareté (commun 1/7, rare 0/7, épique 0/6, légendaire 0/4, mythique 0/1), possédé en couleur avec ✓, non possédés gris avec cadenas ; pastille de solde en pièces en haut.
- **Capture** : `preuve-03-skins.png` (Dragon céleste légendaire gris, 3 pouvoirs, 1500 pièces, aucun prix).

---

## 5. Un seul sprite par personnage en partie

- **Rendu** : `buildRealSkinDoll` est remplacé par **UN seul `THREE.Sprite`** par combattant (aucune planche complète, aucun assemblage de plans). Le sprite choisit sa texture parmi **4 vues détourées** (avant / droite / arrière / gauche) selon la direction relative à la caméra (`skinViewForRel`, à partir de `atan2`), avec ombre au sol séparée.
- **Réglages** : échelle 3,35, `alphaTest: 0.16`, `depthWrite: false` (pas de bord carré, pas de trou de tri).
- **Vérifié** : `gearArt = { mode: 'skin-sprite', single: true, planeCount: 0, spriteCount: 1, activeView }` sur les **15 maps** (aucune planche, 0 plan, 1 sprite) ; ex. `preuve-04-partie-skin.png` (Ville runique, Faucheur, vue « avant », 1 sprite), `preuve-05-dessous-2-etages.png` (Marais, même sprite vu de dessus).
- **Boutons en partie** : gros bouton **ATTAQUE** (110 px, `cd-ready` visible sur `preuve-04`) + **2 boutons de pouvoirs** plus petits (54 px CSS, 50×50 px mesurés à l'écran) + DASH, visibles aussi sur PC (`preuve-04`). **Recharge en horloge** (`conic-gradient` gris → couleur, `--col` en degrés) sur les trois : mesures sur `preuve-04` : pouvoir 1 « Invocation de zombies » `--col 23.6deg`, classe `cd-wait`, texte « 29 s » ; pouvoir 2 « Faux céleste » `--col 360deg` prêt ; ATTAQUE `cd-ready`.

---

## 6. Menus et skins allégés

- **Nouveau CSS** : `style-v259.css` (274 lignes, chargé après `style-v258.css`).
- **Menu principal** : colonne d'icônes compacte à gauche (186 px, icônes à 74 %), identité (pseudo, niveau, pièces) en haut à gauche, chip du niveau sélectionné, réglages + plein écran en haut à droite, **centre totalement libre** pour le personnage, gros bouton JOUER en bas à droite. Plus de bloc d'informations héroïque ni de textes de collection superflus.
- **Messages** : les toasts et le nom de map s'affichent **petits en haut à gauche** (`Niveau N · Nom`, 12 s pour le HUD de map). Sur les maps, les annonces et objectifs de l'arène (Didacticiel, Jardins brisés, Autels, Faucheur, relique des terrasses) sont **supprimés** : seul reste le toast « Niveau N · Nom ».
- **Écran Skins** : titre court « Skins », en-tête réduit à la monnaie, compteurs par rareté, pastille « Non possédé » masquée (le gris + cadenas suffit), tag de rareté réduit à 15 px, aperçu 168 px.
- **Captures** : `preuve-00-menu.png`, `preuve-03-skins.png`.

---

## 7. Les 15 maps revues une par une

### 7.1 Corrections de structure et de jeu
- **Connectivité** : `MAP_DEFS` corrigées et repassées au validateur de connexité (sols, rampes, portails, anneaux, téléporteurs) : **15/15 maps entièrement connectées** (0 zone isolée, 0 rampe sans sortie, 0 portail orphelin). Portail du volcan corrigé (`[0,50,90,1,50,82]`, arrivée au sommet reliée au sol).
- **Nom de map** : titre « Niveau N · Nom » affiché en haut à gauche (HUD 12 s) + un seul toast à l'entrée en partie, sur les 15 maps.
- **Bots sur maps** : nouvelle IA `botMapThink` (suivi des rampes/portails de la map, contournement des obstacles), neutralisation radiale adaptée aux maps ; plus de bots bloqués dans les décors ou hors des zones praticables.
- **Autels, relique, didacticiel, annonces d'arène** : neutralisés sur les maps (`updateObjectives` et `updateShrines` sortent tôt quand une map est active, toasts d'arène coupés).
- **Brume des maps (corrigée)** : la brume était centrée sur le coffre avec un rayon initial de 72 m, plus petit que la carte (130×130) : le joueur et des bots pouvaient commencer **hors zone sûre** sur plusieurs maps (marais, ville, ruines…). Chaque map a maintenant sa propre séquence : le **premier rayon couvre toute la carte** (95 à 150 m selon la map), puis la brume se referme en 14–15 paliers (45 s par palier) sur la zone du coffre. Le HUD, le marqueur d'objectif, le bord d'écran, les dégâts de brume et l'IA des bots utilisent tous cette séquence.

### 7.2 Contrôle en jeu des 15 maps (après corrections, joueur + 19 bots, 0 erreur console)

| Niv. | Clé | Nom | Rayon brume initial | Joueur hors zone | Bots hors zone | Alerte « Hors zone » | PV après 2,5 s | Sprite | Toasts parasites |
|---:|---|---|---:|---:|---:|---|---:|---|---|
| 1 | `arene` | Arène des Trois Cimes | 72 m | non | 0 | non | 132 / 132 | 1 sprite, 0 plan | 0 |
| 2 | `desert` | Désert des dunes | 150 m | non | 0 | non | 132 / 132 | 1 sprite, 0 plan | 0 |
| 3 | `volcan` | Volcan de lave | 110 m | non | 0 | non | 132 / 132 | 1 sprite, 0 plan | 0 |
| 4 | `glacier` | Glacier | 135 m | non | 0 | non | 132 / 132 | 1 sprite, 0 plan | 0 |
| 5 | `foret` | Forêt ancienne | 150 m | non | 0 | non | 132 / 132 | 1 sprite, 0 plan | 0 |
| 6 | `iles` | Îles flottantes | 125 m | non | 0 | non | 132 / 132 | 1 sprite, 0 plan | 0 |
| 7 | `marais` | Marais brumeux | 140 m | non | 0 | non | 132 / 132 | 1 sprite, 0 plan | 0 |
| 8 | `cristal` | Caverne de cristal | 135 m | non | 0 | non | 132 / 132 | 1 sprite, 0 plan | 0 |
| 9 | `observatoire` | Observatoire de nuit étoilée | 105 m | non | 0 | non | 132 / 132 | 1 sprite, 0 plan | 0 |
| 10 | `automne` | Verger d’automne | 135 m | non | 0 | non | 132 / 132 | 1 sprite, 0 plan | 0 |
| 11 | `lagon` | Lagon | 95 m | non | 0 | non | 132 / 132 | 1 sprite, 0 plan | 0 |
| 12 | `ruines` | Ruines antiques | 150 m | non | 0 | non | 132 / 132 | 1 sprite, 0 plan | 0 |
| 13 | `champignons` | Champignons géants | 140 m | non | 0 | non | 132 / 132 | 1 sprite, 0 plan | 0 |
| 14 | `orage` | Ciel d’orage | 150 m | non | 0 | non | 132 / 132 | 1 sprite, 0 plan | 0 |
| 15 | `ville` | Ville runique | 135 m | non | 0 | non | 132 / 132 | 1 sprite, 0 plan | 0 |

- **Mouvement des bots** : 5 s sur les 15 maps → 18–19 bots / 19 en mouvement ; 24 s sur volcan, îles, champignons, ville → 0 bot coincé (déplacement minimal 16–32 m) ; 53 s sur ville → 0 bot coincé (le joueur finit éliminé par les bots, combat normal) ; après le correctif de brume, 20 s sur marais et ville → 19/19 et 16/19 bots déplacés, **0 bot hors brume, 0 alerte, joueur 132/132 PV**.
- **Captures** : `map-arene.png` … `map-ville.png` (15 fichiers, 844×390, nom en haut à gauche, aucune alerte, aucun toast d'arène).

### 7.3 Dessous : étage du dessus transparent, et les deux étages au-dessus transparents
- **Règle** : quand le joueur est à l'étage 0, **les deux étages au-dessus** (alt 1 et alt 2) deviennent transparents ; quand il est à l'étage 1, seul le sommet (alt 2) s'efface. `hideU1` / `hideU2` sont pilotés par l'altitude (`player.alt === 0` → les deux ; `player.alt === 1` → le sommet).
- **Rendu** : tous les éléments des étages hauts (sols, rampes, portails, décors, coffre) sont enregistrés dans `upperFadeRoots` et fondus vers une opacité fantôme : **sols 0,085** (0,07/0,10 par matériau), toits 0,07, décors ~0,04–0,06 ; `depthWrite=false` pendant le fondu, restauration à l'opacité d'origine en sortant. Éclairage du dessous adouci (lumière 130 → 88, échelle 1 + 1,02 × blend, aura 0,5 → 0,32) pour que le joueur, les ennemis proches et les cristaux restent **visibles à 100 %**.
- **Mesures** : Marais brumeux à l'étage 0 : `hideU1:true`, `hideU2:true`, `upperMats:56`, `upperFaded:56/56`, `roofOpacity:0.07`, opacité moyenne des matériaux d'étage 0,038, joueur visible à l'écran (422, 242), 1 bot proche visible, cristal visible, faisceau du coffre visible → `preuve-05-dessous-2-etages.png`. Ruines antiques à l'étage 0 : `hideU1:true`, `hideU2:true`, `upperMats:54`, `upperFaded:54/54`, plafond 0,07 → `preuve-05b-dessous-ruines.png`.
- **Captures** : `preuve-05-dessous-2-etages.png` (Marais : les deux étages au-dessus forment un voile fantôme visible à droite, le joueur, un bot et un cristal restent nets), `preuve-05b-dessous-ruines.png` (Ruines : mêmes règles sous les deux étages).

---

## 8. Preuves (captures 844×390, `tests/v259/`)

| Fichier | Ce qu'on voit |
|---|---|
| `preuve-00-menu.png` | Menu principal allégé : colonne d'icônes à gauche, solde 300 pièces, niveau, centre libre avec le Paysan, bouton JOUER |
| `preuve-01-niveaux.png` | Écran Niveaux (profil réel) : 1–3 ✓, 4 sélectionné en or, 5–15 gris avec cadenas, 300 pièces |
| `preuve-01b-niveaux-dev.png` | Écran Niveaux en mode dev : les 15 niveaux débloqués en couleur |
| `preuve-02-boutique.png` | Boutique : 3 grands coffres (120 / 300 / 600 pièces), probabilités par rareté, « Sans doublon » sur chaque carte, 1500 pièces, 1 / 25 |
| `preuve-03-skins.png` | Écran Skins : Dragon céleste gris (non possédé) en grand avec ses 3 pouvoirs, aucun prix ni bouton d'achat, liste par rareté, 1500 pièces |
| `preuve-04-partie-skin.png` | Partie Ville runique : Faucheur en **un seul sprite**, HUD « Niveau 15 · Ville runique », toast unique, bouton ATTAQUE prêt + 2 boutons pouvoirs (Invocation en horloge grise 23,6°, Faux céleste prêt) + DASH |
| `preuve-05-dessous-2-etages.png` | Marais brumeux, joueur à l'étage 0 sous les deux étages : voile fantôme des deux étages, joueur + bot proche + cristal + faisceau du coffre visibles |
| `preuve-05b-dessous-ruines.png` | Ruines antiques, joueur à l'étage 0 sous les deux étages (54/54 matériaux effacés, toit 0,07) |
| `preuve-06a-parametres-dev.png` | Paramètres : bouton « Mode développeur » (avant activation) |
| `preuve-06b-code-dev.png` | Paramètres : champ de saisie du code développeur |
| `preuve-06c-dev-actif.png` | Paramètres : « Mode développeur actif » + bouton **Désactiver** |
| `preuve-07-grimoire-dev.png` | Grimoire en mode dev : 20/20 pouvoirs utiles colorés |
| `map-arene.png` … `map-ville.png` (15) | Une capture par map avec « Niveau N · Nom » en haut à gauche, sans alerte ni toast d'arène |
| `simulation-coffres.json` | Résultat complet 1000 coffres × 3 (graine 522, reproductible, 0 doublon) |

**Console** : 0 erreur JS et 0 requête en échec sur le dernier contrôle complet (menu, panneaux Boutique / Skins / Grimoire / Niveaux, mode dev activé puis désactivé, partie Arène 6 s) : `errsAtStart: 0`, `errsEnd: 0`, `badRes: []`, `msgs: []`. Testé en Chromium cloud 844×390 (WebGL logiciel) ; pas de test sur téléphone physique.

---

## 9. Publication

### itch.io (page protégée par mot de passe, rien en public)
- **Butler** : `hiyod02/runefall-arena-3d:html5`, version **`259-r1`**, build **`#2859849`** (précédent `#2858872`), upload `#21757520` ; paquet `runefall-arena-3d-v259-itch.zip` (**389 fichiers**, 112,16 Mo / 113,45 MiB, 99,36 % réutilisé, patch 273,88 KiB, sha1 `ad9f17a06f2d11c4a61781b19f3d69881f997fbf`).
- Le zip contient uniquement les fichiers utiles à l'exécution : `index.html`, `script.js`, CSS `style*.css` (dont `style-v259.css`), `chargement.webp`, `vendor/three.module.min.js`, `assets/{drive/{bonus,decor,decor-cut,decor-map,textures}, nexus/decor, ui, rarity, icons, v258/{skins-cut,decor-cut,textures,zombies-cut,icons}}`. Les sources brutes du Drive (`assets/v258/{skins,decor,maps,planches}`), `tests/`, `tools/`, `backups/` restent dans le dossier de travail, hors zip.
- Page non connectée : https://hiyod02.itch.io/runefall-arena-3d → HTTP 200, page toujours **protégée par mot de passe** (formulaire de mot de passe présent, aucun cadre de jeu), rien en public.

### GitHub
- **Commit local créé** sur la branche `freebuff/8d17e34ce4ab95f6c9abeeec` — « v259 : mode dev 1345, 15 niveaux progressifs, boutique revisitée, monnaie unique, sprite unique et 15 maps revues » (5 fichiers : `script.js`, `index.html`, `style-v259.css`, `RAPPORT-v259.md`, `README.md` ; 1 086 insertions, 229 suppressions). Le commit v258 (`b7e6282`) est son parent ; l'historique local contient donc v258 + v259.
- **Poussée distante NON faite** : la VM n'a ni remote configuré ni identifiant git pour https://github.com/Hiyod02/runefall-arena-3d (`git remote -v` vide, `git push` → `No configured push destination` ; aucun secret `GITHUB_TOKEN` / `GH_TOKEN` dans l'environnement). Le dépôt GitHub reste à son état antérieur : branche `main` = `8a3c9bb` (« v256 », sans `style-v258.css` ni `assets/v258/`). La connexion GitHub de l'espace de travail ne permet pas de `git push` et un envoi partiel de 5 fichiers casserait le jeu en ligne (CSS et assets v258 manquants) ; il faut pousser la branche complète. Pour publier : ajouter un jeton GitHub en secret de projet (`GITHUB_TOKEN`) ou fournir l'accès, puis `git push` depuis ce dossier.

---

## 10. Limites, remarques honnêtes

- **Assets** : inchangés depuis le Drive (aucun nouvel asset créé en v259) ; les personnages utilisent 4 vues détourées sur les 6 fournies (dessus/dessous inutilisables en sprite debout) ; les zombies du Faucheur réutilisent l'unique skin de zombie fourni (`zombie-nebuleuse`). Le coffre de map reste le décor fixe fourni (`decor-map-coffre-ferme.webp`) avec faisceau, l'ouverture gardant les effets existants.
- **Simulation des coffres** : réalisée avec une graine fixe reproductible (522) ; l'écart max de 0,8 point est propre à cette graine (échantillonnage aléatoire de 1000 tirages), ce n'est pas une garantie sur une autre graine. Sur cette graine, aucun glissement de rareté n'a eu lieu.
- **Sans doublon** : quand la rareté tirée (ou au-dessus) est complète mais qu'il manque des skins de rareté inférieure, le coffre est **remboursé** en pièces (aucun doublon, solde inchangé) plutôt que de glisser vers le bas ; c'est la règle v258 conservée. C'est ce qui arrête la série du coffre légendaire à 5 remboursements (18/25).
- **Niveau 1 (Arène)** : c'est l'arène d'origine ; elle garde ses annonces et objectifs propres (Jardins brisés, relique, coffre d'Aether). Les maps 2 à 15 n'ont plus ces annonces.
- **Brume des maps** : le rayon initial couvre toute la carte puis se referme vers le coffre, avec 2 à 3 paliers de plus que l'arène (durée totale ~10–11 min au lieu de 9 min) ; c'est un choix pour ne jamais démarrer hors zone.
- **Boutons de pouvoirs** : 50×50 px mesurés à l'écran en 844×390 (54 px en CSS avant mise à l'échelle).
- **Tests** : navigateur cloud Chromium en 844×390 avec temps de jeu ralenti et rendu logiciel ; pas de test sur téléphone physique, ni manette, ni audio écouté.
- **GitHub** : voir § 9 — commit local seulement, poussée distante impossible sans jeton.

---

## 11. Fichiers

- **Modifiés** : `script.js` (profil v6 et mode dev 1345, niveaux 1–15 + écran Niveaux, boutique 3 coffres, monnaie unique pièces, sprite unique, brume par map, transparence des étages, IA bots maps, nettoyage des annonces d'arène, API de test), `index.html` (`style-v259.css?v=259&r=1`, `script.js?v=259&r=1`, panneau Niveaux, chip de niveau, bloc mode dev, monnaie unique), `README.md` (en-tête v259).
- **Créés** : `style-v259.css`, `RAPPORT-v259.md`, `runefall-arena-3d-v259-itch.zip`, `tests/v259/` (27 captures 844×390 + `simulation-coffres.json`), `backups/v259-avant-20261224-132046/` (sauvegarde avant édition : `script.js`, `index.html`, `style-v258.css`).
- **Supprimés** : scripts de patch jetables `tools/patch*.py` (4), captures de travail `tests/v259/_tmp-*.png`, fichier parasite `1---`.
- **Non touchés** : `vendor/`, `assets/` (inchangés), visibilité de la page itch.io, version officielle v256.
