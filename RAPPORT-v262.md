# Runefall Arena 3D — Rapport v262 (finitions)

**Statut :** **v262 = build de test** sur la page itch.io protégée par mot de passe (`262-r1`, build `#2883874`, précédent `#2864464`). **La version officielle reste la v256**, rien n'a été publié en public. **GitHub :** commit local créé sur la branche de travail ; poussée distante impossible depuis la VM car `GITHUB_TOKEN` et `GH_TOKEN` sont absents de l'environnement (voir § 6). Preuves : `tests/v262/` (8 captures 844×390 + `verifs-v262.json`) + `runefall-arena-3d-v262-itch.zip` (412 fichiers, 118 748 844 octets, sha256 `163efbee343f7a8af84790dbb48530ea1d3b39b508f220e2a5a83363dd86b7f7`).

**Ce qui change en un paragraphe :** fiche d'un héros non possédé entièrement grise avec la mention « À débloquer dans les coffres » (aucun bouton d'achat) ; les étiquettes des bots ne passent plus sous ATTAQUE, DASH, les 2 boutons pouvoirs ni Surcharge ; la Surcharge a maintenant sa recharge en horloge comme les pouvoirs, avec éclat à l'état prêt ; le Faucheur est vérifié (3 zombies rapides toutes les 30 s qui foncent sur la cible la plus proche) ; les Paramètres affichent un petit numéro de build séparé de la version officielle (« Version officielle v256 · Build v262 »). **Aucune valeur de jeu, rareté, probabilité, les 25 héros, les 15 niveaux, la monnaie unique, le personnage d'accueil fixe ni la version officielle n'ont été modifiés.**

---

## 1. Fiche héros verrouillé en gris

- **Code** (`script.js`, `renderCollectionBuy`, lignes 4549-4552) : si le héros sélectionné est possédé, la zone d'achat est vide ; sinon elle contient uniquement `<span class="collection-lock-note">🔒 À débloquer dans les coffres</span>` (cadenas `SVG_LOCK` + texte). Aucun bouton, aucun prix, aucune action d'achat.
- **Rendu gris** (`style-v262.css`, section 1) : `#collection-stage .hero-real-doll.hero-pick.locked .hrd-skin { filter: grayscale(1) brightness(0.58) contrast(0.95) drop-shadow(...); opacity: 1; }` — le personnage de la fiche détail est entièrement gris, comme dans la grille, avant de l'avoir. Le nom, la rareté et les pastilles de pouvoirs ne reçoivent aucun filtre : ils restent lisibles.
- **Vérifié sur la capture `01-fiche-heros-verrouille.png` (844×390)** : Faucheur (Mythique) non possédé → personnage gris dans la fiche, nom **Faucheur**, badge **MYTHIQUE**, pastilles **Passif**, **Invocation de zombies**, **Faux céleste** lisibles, mention « À débloquer dans les coffres », **0 bouton d'achat** dans la fiche (`buyBtns = 0`, `buyText = "À débloquer dans les coffres"`). La grille à droite reste inchangée (personnages non possédés gris + cadenas, 300 pièces de test).

## 2. Étiquettes des bots jamais sous les boutons

- **Code** (`script.js`, lignes 10602-10680) : `nameplateHudRects()` collecte les rectangles visibles des 5 boutons `btn-fire`, `btn-dash`, `btn-cpower-1`, `btn-cpower-2`, `btn-power` (marge de 4 px) ; `nameplateAvoidHud()` utilise la taille réelle de l'étiquette à l'écran (`w × sc`, `h × sc`) et :
  1. si l'étiquette chevauche un bouton, elle **monte au-dessus** du plus haut bouton gênant (jusqu'à 3 passes, sans franchir le bandeau HUD haut : 82 px bureau, 84 px tactile) ;
  2. sinon elle **se décale à gauche ou à droite** du bouton, du côté le plus proche de sa position d'origine ;
  3. en dernier recours, elle reste juste au-dessus du bouton, bornée dans l'écran.
- **Mesures bureau 844×390** (`03-etiquettes-bots.png`) :

| Étiquette | Boîte (left, top, right, bottom) | Dans l'écran |
|---|---|---|
| Noor Voile-d’Ambre (bot naturel) | 650, 105, 838, 129 | oui |
| Test ff | 539, 185, 680, 214 | oui |
| Test vv | 682, 187, 813, 214 | oui |

| Bouton | Boîte (left, top, right, bottom) |
|---|---|
| ATTAQUE `btn-fire` | 728, 273, 830, 375 |
| DASH `btn-dash` | 624, 303, 666, 345 |
| Pouvoir 1 `btn-cpower-1` | 672, 272, 722, 322 |
| Pouvoir 2 `btn-cpower-2` | 672, 326, 722, 376 |
| SURCHARGE `btn-power` | 678, 218, 828, 262 |

- **Chevauchements étiquettes / boutons : 0** en bureau (contrôle refait après la capture), **0** en mode tactile `body.touch-ui` (Test ff 509-649 × 266-295, Test vv 628-759 × 192-219), **0** dans la scène Faucheur. Les étiquettes Test ff et Test vv sont visibles juste au-dessus de SURCHARGE et d'ATTAQUE, avec le nom, le niveau et la barre de vie complets.

## 3. Surcharge et pouvoirs en partie

### 3.1 Recharge en horloge de la Surcharge et des 2 boutons pouvoirs

- **Surcharge** (`script.js` bloc HUD `#btn-power`, lignes 5568-5577 ; `style-v262.css` section 2) : `--pcd = 1 − powerCd / 18` et `--col = pct × 3,6 deg`. Le glyphe `#power-glyph` reçoit un anneau `::after` en `conic-gradient` (partie transparente = couleur visible, partie grise `rgba(74,82,94,0.95)` = temps restant). Classe `cd-wait` quand `ultUnlocked && powerCd > 0.05` : filtre `saturate(0.28) brightness(0.8)`, anneau opaque. À l'état `ready` : classe `cd-ready` + animation `powerClockReady` 0,55 s (éclat blanc/doré, `scale(1.2)` → `1`), désactivée si `prefers-reduced-motion`. L'API de test expose `power.cool`, `power.wait`, `power.cdReady`, `power.col`, `power.pcd`.
- **Pouvoirs du personnage** : horloge déjà présente (`--col` + `cd-wait` + `cpowerReady`), vérifiée à nouveau sur le Roi avec Surcharge débloquée pour le test (`window.__runefall.unlockUlt()`).
- **Mesures (Roi, 844×390, `verifs-v262.json`)** :

| Étape | Surcharge (18 s) | Onde royale (16 s) | Bouclier royal (24 s) |
|---|---|---|---|
| **Appui** (t = 0,37 s) | texte « 3 tirs », `active` + `cd-wait`, `--col 4,0deg`, `pcd 1,1 %`, filtre `saturate(0.28) brightness(0.8)` | texte « 16 », `--col 4,5deg`, `cd-wait`, filtre `saturate(0.3) brightness(0.8)` | texte « 24 », `--col 3,0deg`, `cd-wait`, filtre `saturate(0.3) brightness(0.8)` |
| **Mi-recharge** (t = 9,88 s) | texte « 8.3 s », `--col 194,3deg` (54,0 %), `cd-wait`, opacité horloge 1 | texte « 7 », `--col 218,6deg` (6,28 s restantes), opacité 1 | texte « 15 », `--col 145,7deg` (14,28 s restantes), opacité 1 |
| Après capture (t = 10,48 s) | `--col 206,3deg` (57,3 %) | `--col 232,1deg` | `--col 154,7deg` |
| **Prêt** | t = 18,26 s : « Prêt · E », `ready`, `--col 360,0deg`, filtre `none`, animation `powerClockReady` en cours | t = 16,4 s : `ready`, `--col 360,0deg`, animation `cpowerReady` en cours | t = 24,16 s : `ready`, `--col 360,0deg` |

- **Captures** : `04-boutons-appui-gris.png` (les 3 boutons gris, horloge à peine commencée), `05-boutons-mi-recharge.png` (**mi-recharge** : Surcharge 7.9 s avec moitié d'horloge, Onde royale 7, Bouclier royal 15), `06-eclat-pouvoir-pret.png` (éclat d'Onde royale prêt, flash `cpowerReady` figé à 130 ms pour la capture), `07-eclat-surcharge-prete.png` (Surcharge dorée « Prêt · E » avec éclat `powerClockReady` figé à 140 ms, Onde royale prête, Bouclier royal en cours).
- **Remarque de test** : `advance()` de l'API de test ne rafraîchit pas `updateHud` ; les mesures DOM sont lues après 1 à 2 `requestAnimationFrame`. Les éclats des captures 06 et 07 sont des animations CSS réelles mises en pause à ~130 ms par `document.getAnimations()` pour être visibles sur l'image fixe.

### 3.2 Faucheur : 3 zombies rapides toutes les 30 s

- **Test déterministe** (graine 262, Faucheur, `freezeAI(true)` pour que les bots restent des cibles fixes, bot `Test ff` champion ajouté à ~9,4 m, `verifs-v262.json`) :

| Mesure | Résultat |
|---|---|
| Invocation au départ | 3 zombies, vie 21,9 s chacun, cible = bot le plus proche (id 21, `Test ff`) |
| Vitesse / approche | distance minimale 1,25 m ; les 3 zombies foncent sur la cible |
| Dégâts | 5 PV par zombie toutes les 0,8 s, 3 zombies → 15 PV par salve : bot 100 → 90 (0,6 s) → 85 (0,7 s) → 75 (1,4 s) → 70 (1,6 s) → 60 (2,2 s) → 55 (2,4 s) → 45 (3,1 s) → 40 (3,2 s) → 30 (3,9 s) → 25 (4,1 s) → 15 (4,7 s) ; bot éliminé à 5,6 s |
| Cadence | invocation 2 à **30,07 s**, 3 à **60,07 s**, 4 à **90,07 s**, 5 à **120,07 s** (période 30,00 s) ; 3 nouveaux zombies à chaque fois, vie 21,9 s, cible = bot le plus proche encore désigné (id 19 à 30,07 s) |
| Boutons | Invocation de zombies : recharge 30 s (HUD à t = 10,18 s : texte « 20 », `--col 122,0deg`, `cd-wait`) ; Faux céleste : recharge 16 s, prêt (`--col 360deg`) |
| État | `playing` pendant les 4 cycles ; le joueur immobile finit par tomber à 124,5 s (état `defeat`), après les mesures |

- **Capture** : `08-faucheur-zombies.png` (844×390) — Faucheur au centre, message « Faucheur : 3 zombies rapides invoqués ! », les **3 zombies** visibles entre le joueur et le bot `Test ff` (nom + barre de vie lisibles, dégâts 5), bouton Invocation de zombies en début de recharge (« 30 »). Pour figer les 3 zombies en vol sur l'image, la boucle `requestAnimationFrame` du test a été suspendue juste après l'invocation puis relancée (aucune modification du jeu).

## 4. Étiquette de build discrète

- **Constantes** (`script.js` lignes 306-307) : `GAME_BUILD = 'v262'`, `OFFICIAL_VERSION = 'v256'`. `syncSettingsUI()` remplit `#set-build-official` et `#set-build-num` ; l'API de test expose `gameBuild` → `{ build: "v262", official: "v256" }`.
- **Affichage** (`index.html` lignes 382-385, `style-v262.css` section 3) : ligne discrète en bas à droite du panneau **Paramètres** : « Version officielle **v256** · `Build v262` » (petite taille 8,5-10,5 px, pastille sombre, chiffre doré). Séparée visuellement de la version officielle.
- **Capture** : `02-parametres-build.png` (844×390) — panneau Réglages complet, ligne lisible en bas à droite, sans chevauchement.
- **Cache** : `index.html` pointe `style-v260.css?v=262&r=1`, `style-v262.css?v=262&r=1` et `script.js?v=262&r=1`.

---

## 5. Preuves (captures 844×390, `tests/v262/`)

Méthode : Chromium cloud, fenêtre **844×390**, `preview_playwright`, profils de test remis à zéro (`resetSave`), erreurs `console.error` et `pageerror` collectées à chaque parcours.

| Capture | Contenu vérifié |
|---|---|
| `01-fiche-heros-verrouille.png` | Écran Skins : Faucheur non possédé, personnage gris dans la fiche, nom / rareté / pouvoirs lisibles, mention « À débloquer dans les coffres », 0 bouton d'achat |
| `02-parametres-build.png` | Paramètres : ligne « Version officielle v256 · Build v262 » en bas à droite |
| `03-etiquettes-bots.png` | Partie : étiquettes `Test ff` et `Test vv` au-dessus de SURCHARGE et ATTAQUE, bot naturel Noor ; 0 chevauchement avec les 5 boutons |
| `04-boutons-appui-gris.png` | À l'appui : Surcharge « 3 tirs » + Onde royale « 16 » + Bouclier royal « 24 », les 3 boutons gris |
| `05-boutons-mi-recharge.png` | **Mi-recharge** : Surcharge « 7.9 s » à ~50 % d'horloge, Onde royale « 7 » à ~56 %, Bouclier royal « 15 » à ~47 % |
| `06-eclat-pouvoir-pret.png` | Onde royale prête avec éclat (`cpowerReady`), Surcharge et Bouclier royal encore en recharge |
| `07-eclat-surcharge-prete.png` | Surcharge prête « Prêt · E » avec éclat doré (`powerClockReady`), Onde royale prête, Bouclier royal en cours |
| `08-faucheur-zombies.png` | Faucheur : 3 zombies en route vers le bot `Test ff`, dégâts 5, message d'invocation, bouton zombies en recharge |

- **Console** : **0 erreur** (`console.error` et `pageerror`) sur tous les parcours (fiche, paramètres, étiquettes, horloge, Faucheur) ; `node --check script.js` OK.
- **Données** : `tests/v262/verifs-v262.json` (mesures des 4 points).

## 6. Publication

### itch.io (page protégée par mot de passe, rien en public)

- **Butler** : `hiyod02/runefall-arena-3d:html5`, version **`262-r1`**, build **`#2883874`** (précédent `#2864464`), upload `#21757520` ; paquet `runefall-arena-3d-v262-itch.zip` (**412 fichiers**, 114,56 MiB / 118 748 844 octets, 99,59 % réutilisé, 486,00 Kio de données nouvelles, correctif 195,04 Kio / 99,83 %, sha256 `163efbee343f7a8af84790dbb48530ea1d3b39b508f220e2a5a83363dd86b7f7`).
- **Contenu du zip** : identique au paquet v261-r1 pour tous les assets et CSS antérieurs, avec `index.html` et `script.js` mis à jour et `style-v262.css` ajouté. `unzip -t` : aucune erreur ; `index.html`, `script.js`, `style-v262.css` extraits du zip identiques aux fichiers du dépôt (`diff` vide).
- **Statut vérifié** : `butler status` → `✓ #2883874 (from #2864464) | 262-r1`. Page non connectée : https://hiyod02.itch.io/runefall-arena-3d → HTTP 200, page mot de passe présente, aucun cadre de jeu : toujours **protégée**, rien en public.

### GitHub

- **Commit local** sur la branche `freebuff/8d17e34ce4ab95f6c9abeeec` : `index.html`, `script.js`, `style-v262.css`, `README.md`, `RAPPORT-v262.md` (les preuves `tests/v262/` et le zip restent locaux, non suivis, comme en v261).
- **Poussée distante NON faite** : `GITHUB_TOKEN` et `GH_TOKEN` sont **absents** de l'environnement des commandes (seuls `ITCHIO_API_KEY` et `ITCH_PAGE_PASSWORD` sont présents). Le remote `origin` est `https://github.com/Hiyod02/runefall-arena-3d.git` ; `main` reste sur la v256 officielle (`8a3c9bb`), aucune poussée forcée, `main` non touché. Pour publier plus tard : enregistrer un jeton GitHub fin (`Contents: Read and write` sur `Hiyod02/runefall-arena-3d`) comme secret de projet **`GITHUB_TOKEN`** dans Freebuff → Settings → Project settings → Secrets, puis demander la poussée : `v262` (HEAD), `v261` (`5c34861`), `v260` (`9a03dfd`) et `v259` (`994c622`) pourront être poussées sans forcer.

---

## 7. Limites et remarques honnêtes

- **Surcharge non déblocable en jeu** : en v262, aucun parcours normal ne débloque la Surcharge (`buildTalentOffer` ne propose que des cartes bonus, `buildChestOffer` n'inclut pas la Surcharge) — comportement déjà présent en v261. Les captures 04 à 07 utilisent donc l'API de test `window.__runefall.unlockUlt()` ; l'équilibrage n'a pas été modifié pour cette session. À décider dans une prochaine session : l'ajouter aux choix de talents ou aux coffres.
- **Cibles des zombies** : les 3 zombies ciblent le bot le plus proche **au moment où ils sont invoqués** et le poursuivent ; si ce bot meurt, ils cherchent une autre cible. Dans le test, le bot `Test ff` tombe à 5,6 s ; à 30,07 s la nouvelle invocation cible le bot encore désigné (id 19), puis à 60 s et après aucune cible n'est disponible (`null`) : les zombies restent alors sans cible, ils n'attaquent pas le joueur.
- **Captures horloge** : les éclats (`cpowerReady`, `powerClockReady`) sont des animations de 0,55 s ; pour les rendre visibles sur une image fixe, elles sont mises en pause à ~130-140 ms au moment de la capture. La capture de mi-recharge est prise à ~54 % pour la Surcharge (la jauge avance encore un peu pendant l'encodage de l'image : 57,3 % mesurés juste après).
- **Capture Faucheur** : image figée par suspension temporaire de `requestAnimationFrame` dans le script de test juste après l'invocation (les 3 zombies sont en vol) ; la boucle est relancée après la capture.
- **Rendu** : Chromium cloud avec rendu logiciel, 844×390 ; pas de test sur téléphone physique, ni manette, ni audio. La page itch.io protégée n'a pas été rouverte avec le mot de passe dans le navigateur : le build est vérifié par `butler status` et par le contenu du zip.
- **GitHub** : voir § 6 — commit local seulement, poussée impossible sans `GITHUB_TOKEN`.

---

## 8. Fichiers

- **Modifiés** : `index.html` (liens `style-v260.css?v=262&r=1`, `style-v262.css?v=262&r=1`, `script.js?v=262&r=1`, ligne `#set-build`), `script.js` (constantes `GAME_BUILD`/`OFFICIAL_VERSION`, fiche héros `renderCollectionBuy`, étiquettes `nameplateHudRects`/`nameplateAvoidHud`/`updateNameplates`, horloge et éclat de `#btn-power`, `syncSettingsUI`, `hudInfo` étendu, API `gameBuild` et `unlockUlt`), `README.md` (en-tête v262, section v262).
- **Créés** : `style-v262.css` (74 lignes), `RAPPORT-v262.md`, `tests/v262/` (8 captures 844×390 + `verifs-v262.json`), `runefall-arena-3d-v262-itch.zip` (412 fichiers), `backups/v262-avant-20261225-212215/` (`index.html`, `script.js`, `style-v260.css`, `README.md`, `FICHE-ITCH.md`, `RAPPORT-v261.md` avant édition).
- **Inchangés** : `style-v260.css` et tous les CSS antérieurs, `assets/`, `vendor/`, les valeurs de jeu (raretés, probabilités, 25 héros, 15 niveaux, monnaie unique), le personnage d'accueil fixe, la visibilité de la page itch.io, la version officielle **v256**.
