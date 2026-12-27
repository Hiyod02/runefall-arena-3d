# Rapport v269 — Runefall Arena 3D

- **Date** : 27 décembre 2026
- **Build** : `v269` (`GAME_BUILD = 'v269'`, liens `style.css?v=269&r=1` / `script.js?v=269&r=1`, affichage `Build v269`)
- **Version officielle** : `v256` (inchangée, affichée dans les Paramètres avec le build)
- **Base** : v268 (aucune valeur de jeu modifiée : raretés, probabilités, prix, 25 héros, 15 niveaux, monnaie unique, starter `paysan`, version officielle)

## 1. Coffres — prix, probabilités et tirage

Les trois coffres de la boutique utilisent les valeurs exactes suivantes, dans `SHOP_CHESTS` (prix, `odds` et texte `desc`), dans l'affichage de la boutique et dans le tirage `rollChestReward` :

| Coffre | Prix | Commun | Rare | Épique | Légendaire | Mythique |
|---|---|---:|---:|---:|---:|---:|
| Coffre simple | 120 pièces | 70 % | 25 % | 4 % | 0,9 % | 0,1 % |
| Coffre royal | 300 pièces | 35 % | 40 % | 20 % | 4,5 % | 0,5 % |
| Coffre légendaire | 600 pièces | 10 % | 30 % | 40 % | 18 % | 2 % |

- **Boutique (844×390)** : les 3 cartes sont entièrement visibles (prix, 5 lignes de taux, mention « Sans doublon » en tête et sur chaque carte). Libellés harmonisés : `Commun`, `Rare`, `Épique`, `Légendaire`, `Mythique` (majuscules et accents exacts). Capture : `tests/v269/01-boutique-3-coffres-844x390.png`.
- **Faucheur mythique** : le Faucheur est le seul héros de rareté 4 (Mythique) sur les 25 héros (répartition 7/7/6/4/1). Il est donc dans les taux des 3 coffres ; les lignes Mythique portent aussi `title` / `aria-label` « Mythique · Faucheur » / « Mythique — Faucheur ». La simulation ci-dessous le compte nominativement dans chaque coffre.
- **Tirage** : `rollChestReward` normalise sur la somme réelle des taux (`odds.reduce(...)`, soit 100 pour chaque coffre) et conserve la soustraction cumulée ; aucun changement de probabilité.
- **Sans doublon** : un héros déjà possédé n'est jamais retiré ; si tous les héros d'une rareté sont possédés, le tirage glisse sur la rareté au-dessus (`slid`), jusqu'au Mythique. Vérifié : 2000 tirages avec les 7 communs possédés (0 commun, 1437 glissements, 0 doublon), puis avec communs + rares possédés (minimum tiré = Épique).
- **Tout possédé** : `openShopChest` renvoie `{ ok: true, refund: true }` sans débiter le solde ; toast « collection complète, coffre remboursé ». Testé au clic réel avec 25/25 héros et 5000 pièces : solde 5000 avant / 5000 après, aucun écran d'ouverture.
- **Achat réel** : testé au clic sur le coffre royal (profil 1 héros, 5000 pièces) : « Cuisinier » (Commun) obtenu, solde 4700, 2 héros possédés, écran d'ouverture affiché. Capture : `tests/v269/04-ouverture-coffre-royal-844x390.png`.
- **Pas d'achat direct de skin** : `renderCollectionBuy` affiche « À débloquer dans les coffres » ; aucun bouton d'achat direct. Coffre trop cher : clic sans effet (`reason: 'coins'`), testé avec 100 pièces (il manque 20 pièces pour le coffre simple).
- **Monnaie unique** : pièces uniquement (solde, prix, remboursement).

## 2. Simulation — 10 000 ouvertures indépendantes par coffre

Méthode : appels à la vraie fonction `rollChestReward` de `script.js` (via un crochet de test temporaire retiré avant publication), collection vide à chaque tirage, graine PRNG fixe `2703`. Données complètes : `tests/v269/simulation-coffres.json`.

| Coffre | Rareté | Cible | Tirages / 10 000 | Obtenu | Écart |
|---|---|---:|---:|---:|---:|
| Simple | Commun | 70 % | 7013 | 70,13 % | +0,13 |
| Simple | Rare | 25 % | 2501 | 25,01 % | +0,01 |
| Simple | Épique | 4 % | 387 | 3,87 % | -0,13 |
| Simple | Légendaire | 0,9 % | 86 | 0,86 % | -0,04 |
| Simple | Mythique | 0,1 % | 13 | 0,13 % | +0,03 |
| Royal | Commun | 35 % | 3478 | 34,78 % | -0,22 |
| Royal | Rare | 40 % | 4026 | 40,26 % | +0,26 |
| Royal | Épique | 20 % | 1985 | 19,85 % | -0,15 |
| Royal | Légendaire | 4,5 % | 462 | 4,62 % | +0,12 |
| Royal | Mythique | 0,5 % | 49 | 0,49 % | -0,01 |
| Légendaire | Commun | 10 % | 1001 | 10,01 % | +0,01 |
| Légendaire | Rare | 30 % | 3031 | 30,31 % | +0,31 |
| Légendaire | Épique | 40 % | 3966 | 39,66 % | -0,34 |
| Légendaire | Légendaire | 18 % | 1800 | 18,00 % | 0,00 |
| Légendaire | Mythique | 2 % | 202 | 2,02 % | +0,02 |

- **Écart maximal** : 0,34 point de pourcentage (Légendaire ; 0,13 pour le simple, 0,26 pour le royal).
- **Faucheur (Mythique)** : 13 tirages au coffre simple, 49 au royal, 202 au légendaire — présent dans les 3 coffres, dans l'ordre des taux 0,1 % / 0,5 % / 2 %.
- **Doublons** : 0 sur les 30 000 tirages indépendants et 0 sur les séries réelles sans doublon.

### Séries réelles sans doublon (jusqu'à 25/25)

| Coffre | Ouvertures | Nouveaux skins | Remboursements | Doublons | Possédés fin | Dépense | Faucheur obtenu | Remboursement après 25/25 |
|---|---:|---:|---:|---:|---:|---:|---:|---|
| Simple | 24 | 24 | 0 | 0 | 25 / 25 | 2 880 pièces | 1 | oui |
| Royal | 24 | 24 | 0 | 0 | 25 / 25 | 7 200 pièces | 1 | oui |
| Légendaire | 49 | 24 | 25 | 0 | 25 / 25 | 14 400 pièces | 1 | oui |

Le coffre légendaire rembourse les tirages Épique/Légendaire/Mythique (5 % des tirages, ≈ 99 sur 2000) lorsque ces raretés sont déjà complètes mais qu'il manque encore des communs/rares ; les autres tirages glissent vers le haut. Aucun doublon dans tous les cas.

## 3. Indicateur « Coffre · distance » en partie

Problème : sur tactile, l'indicateur mobile `#edge-chest` pouvait passer sous les commandes (DASH, ATTAQUE, pouvoirs, Surcharge).

Correctif `script.js` (`updateHudMarkers`, fonction `place`) : la position est calculée dans une zone dégagée à partir des **rectangles réels** des éléments visibles :

- bord haut = bas du HUD (`#hud-topleft`, `.hud-player`, `#objective-marker`) + hauteur de l'indicateur + 8 px ;
- bord bas = haut des commandes tactiles visibles (`#touch-actions` dont DASH/ATTAQUE, `#btn-power`, `#joystick`, et les boutons de pouvoirs `#btn-cpower-1/2` qui sont dans cette zone) − hauteur de l'indicateur − 10 px ;
- rayon horizontal et position verticale bornés dans cette bande, puis `x`/`y` bornés dans l'écran avec la taille réelle de l'indicateur (mesurée après affichage) ; en bureau, anneau borné au viewport.

Balayage complet : 72 directions (pas de 5°), joueur placé autour du coffre au sommet (alt. 2), `updateHudMarkers()` appelé pour chaque direction, mesure des rectangles après transformation.

| Contexte | Angles | Visibles | Hors écran | Chevauchements (DASH, ATTAQUE, pouvoirs, Surcharge, joystick, HUD, objectif) | Écart minimal aux commandes | Plage Y de l'indicateur |
|---|---:|---:|---:|---:|---:|---|
| 844×390, paysan | 72 | 72 | 0 | 0 | 17 px | 98 → 206 px |
| 844×390, Faucheur (2 boutons de pouvoirs visibles) | 72 | 72 | 0 | 0 | 17 px | 98 → 206 px |
| 667×375 | 72 | 72 | 0 | 0 | 10 px | 90 → 198 px |
| 568×320 | 72 | 72 | 0 | 0 | 10 px | 90 → 143 px |

Rappel des rectangles 844×390 : DASH `[620, 299, 670, 349]`, ATTAQUE `[729, 274, 829, 374]`, Surcharge `[705, 223, 836, 260]`, joystick `[14, 270, 122, 378]`, boutons de pouvoirs `[672, 272, 722, 322]` et `[672, 326, 722, 376]`. L'indicateur reste toujours au-dessus (bas ≤ 206 px, soit 17 px au-dessus de la Surcharge et 68 px au-dessus d'ATTAQUE).

- Capture de preuve (direction à droite, indicateur « Coffre 26 m » au-dessus des boutons) : `tests/v269/02-partie-indicateur-coffre-844x390.png`.
- Page réelle `index.html` (sans crochet), 844×390 : indicateur « Coffre 49 m » rectangle `[305, 98, 418, 126]`, dans l'écran, 0 chevauchement, 97 px au-dessus de la Surcharge.

## 4. Écran Pause

Problème : `renderTreeScreen()` écrivait `Niveau ${p.level}` (niveau du joueur, 0 au départ) au lieu du niveau de la map.

Correctif : la Pause affiche le texte du HUD (`#map-name-hud`) avec repli `Niveau ${matchLevel} · ${nom de la map}`. Vérifié :

- Niveau 1 : HUD « Niveau 1 · Arène des Trois Cimes » = Pause « Niveau 1 · Arène des Trois Cimes » (plus de « Niveau 0 ») ;
- Niveau 5 : HUD « Niveau 5 · Forêt ancienne » = Pause « Niveau 5 · Forêt ancienne » ;
- page réelle `index.html`, niveau 1 : identique.
- Capture : `tests/v269/03-pause-niveau-844x390.png`.

## 5. Paramètres et build

- `GAME_BUILD = 'v269'`, `index.html` : `style.css?v=269&r=1`, `script.js?v=269&r=1`, `#set-build-num` = `v269`.
- Paramètres : « Version officielle v256 · Build v269 » (capture : `tests/v269/05-parametres-build-v269-844x390.png`).
- Aucun nouvel asset ; `style.css` inchangé.

## 6. Non-régression vérifiée (v268 conservée)

- **15 niveaux** : les 15 niveaux (Arène des Trois Cimes → Ville runique) démarrent en mode `playing`, HUD « Niveau N · Nom » correct, 0 image cassée. Menu JOUER ouvre la liste des 15 cartes.
- **Didacticiel** : lancé depuis Paramètres → map `arene`, niveau 1, HUD « Niveau 1 · Arène des Trois Cimes », étape 1/8 (`tests/v269/08-didacticiel.png`).
- **Missions « Tout récupérer »** : 4 récompenses prêtes → bouton « Tout récupérer (4) » actif ; clic → +150 pièces (1000 → 1150), 4 → 0 prêtes, bouton désactivé, toast « 4 missions récupérées : +150 pièces. ».
- **Étages cachés seulement si vraiment dessous** : arène r = 12,8 → caché tier 2 uniquement `[false, true]` ; r = 30,3 → tier 1 uniquement `[true, false]` ; r = 50,4 → aucun `[false, false]`. Désert : sommet `[true, false]`, extérieur `[false, false]`, tour `[false, true]`.
- **Victoire après 3 s** : écran caché à 350 ms et 2700 ms (état `victory`), affiché à 3350 ms avec « Victoire ! » (`tests/v269/07-victoire-ecran.png`).
- **Multi-touch CDP** (joystick + ATTAQUE maintenus ensemble, 844×390 tactile simulé) : `joyX = 1`, attaque active, bouton ATTAQUE pressé, déplacement monde 1,78, projectile créé, relâchement propre (`joyX = 0`, `fire = false`) (`tests/v269/06-multitouch-joystick-attaque.png`).
- **Héros et raretés** : 25 héros, 5 raretés exactes `Commun / Rare / Épique / Légendaire / Mythique`, répartition 7/7/6/4/1, starter `paysan`, Faucheur mythique, monnaie unique pièces.
- **Inchangés** : menu, personnage d'accueil fixe, 15 cartes, CSS et assets.

## 7. Console et erreurs

- Navigateur cloud, 844×390, tactile simulé : **0 erreur JavaScript, 0 erreur console, 0 requête HTTP en erreur, 0 image cassée** sur les parcours boutique, ouverture, remboursement, pause, indicateur (4 balayages), paramètres, didacticiel, missions, 15 niveaux, victoire, multi-touch et page réelle `index.html`.
- Seuls avertissements : messages WebGL « GPU stall due to ReadPixels » du navigateur cloud, sans effet sur le jeu.
- Crochet de test temporaire (`_p.html`, `_p.js`) supprimé du dossier avant commit ; aucun crochet dans le build publié.

## 8. Preuves fournies

Dossier `tests/v269/` :

| Fichier | Contenu |
|---|---|
| `01-boutique-3-coffres-844x390.png` | Boutique 844×390 : 3 coffres, prix 120/300/600 pièces, 5 taux exacts, « Sans doublon » |
| `02-partie-indicateur-coffre-844x390.png` | Partie 844×390 : indicateur « Coffre 26 m » à droite, au-dessus des boutons |
| `03-pause-niveau-844x390.png` | Pause 844×390 : « Niveau 1 · Arène des Trois Cimes » |
| `04-ouverture-coffre-royal-844x390.png` | Ouverture réelle du coffre royal (Cuisinier, Commun) |
| `05-parametres-build-v269-844x390.png` | Paramètres : Version officielle v256 · Build v269 |
| `06-multitouch-joystick-attaque.png` | Multi-touch joystick + ATTAQUE (CDP) |
| `07-victoire-ecran.png` | Écran de victoire après 3 s |
| `08-didacticiel.png` | Didacticiel sur sa map (Arène des Trois Cimes) |
| `simulation-coffres.json` | 10 000 tirages par coffre, séries sans doublon, règles (glissement, remboursement, refus) |
| `verifications-v269.json` | Résultats détaillés boutique, pause, indicateur, non-régression, console |

## 9. Limites

- Tests réalisés en **tactile simulé** (Chromium, viewport 844×390 et contrôles CDP), pas sur un vrai téléphone.
- Les essais de l'indicateur couvrent 72 directions par taille (0 à 355° par pas de 5°) ; le clamp s'applique à toutes les directions.
- Le navigateur cloud émet des avertissements WebGL sans lien avec le jeu.

## 10. Fichiers modifiés

- `script.js` : `GAME_BUILD`, libellés `SHOP_CHESTS`, `rollChestReward` (total des taux), `renderShop` (info Faucheur), `renderTreeScreen` (niveau HUD), `updateHudMarkers`/`place` (zone dégagée).
- `index.html` : versions de cache `?v=269&r=1`, `#set-build-num` v269.
- `RAPPORT-v269.md`, `README.md`, `tests/v269/*`.
- `style.css` et `assets/` : inchangés.

## 11. Publication

- **GitHub** : branche `v269` poussée sur https://github.com/Hiyod02/runefall-arena-3d — commit `076016f` (code + preuves + rapport), puis commit docs (README et ce rapport avec le numéro de build).
- **itch.io** : version `269-r1` publiée sur `hiyod02/runefall-arena-3d:html5` — build `#2918054` (upload `#21757520`, 358 fichiers, 109,30 Mio, 327,97 Kio ajoutés, 137,90 Kio de patch). Même page protégée par mot de passe, inchangée. Contenu envoyé : `index.html`, `style.css`, `script.js`, `chargement.webp`, `assets/`, `vendor/` (sans les preuves ni le crochet de test).
- **Vérification complémentaire (27 décembre 2026)** : preuves de la section 12 poussées sur la branche `v269` (commit `eba7c66`, GitHub) ; itch.io : build `#2919295`, version `269-r2` (même contenu de jeu que `269-r1`, 358 fichiers, 100 % réutilisé, 0 octet de données neuves ; upload `#21757520`), puis commit docs (README et ce rapport avec le numéro du build `269-r2`).
- **État final** : dépôt git propre (seuls les fichiers du build et les preuves v269 suivis).

## 12. Vérification complémentaire — 15 niveaux, héros, pouvoirs et Surcharge

Vérification demandée après publication, sur le code v269 inchangé (`script.js`, `index.html`, `style.css` non modifiés ; builds itch.io `269-r1` / `#2918054` et `269-r2` / `#2919295` : mêmes fichiers de jeu). Détail complet : `tests/v269/verifications-niveaux-heros-v269.json`.

- **Mode** : navigateur cloud 844×390, tactile simulé (`?touch=1`, événements tactiles CDP `Input.dispatchTouchEvent`), pas un vrai téléphone.
- **Méthode** : page de test temporaire `_p.html` / `_p.js` (copie de `index.html` + `script.js` concaténé avec un crochet de lecture/état, supprimée après le test, aucun crochet dans le build). Chaque niveau est lancé par un clic réel sur JOUER puis sur sa carte ; le héros est choisi en mode développeur (`selectCharacter`). Chaque pouvoir est déclenché par un appui tactile réel sur son bouton ; une cible est placée devant le joueur (3 à 13 m selon la portée) pour mesurer dégâts et effets. Pour `Onde royale` et `Faux céleste`, les PV max de la cible sont portés à 400 pour qu'elle survive et que le ralentissement soit observable.

### Résultat d'ensemble

| Contrôle | Résultat |
|---|---:|
| Niveaux lancés et joués | 15 / 15 |
| Héros testés | 15 (dont 11 avec pouvoirs et 4 passifs rares) |
| Pouvoirs actifs testés | 16 / 16 |
| Surcharge au niveau 10 (map 10, joueur niveau 10) | OK |
| Erreurs JavaScript / erreurs console | 0 / 0 |
| Requêtes HTTP en erreur / requêtes échouées | 0 / 0 |
| Images cassées visibles / fonds CSS manquants | 0 / 0 |
| Images auditées (URLs) chargées | 136 / 136 |
| Images manquantes | 0 |

### Niveaux, héros et pouvoirs

| Niveau | Map | Héros (rareté) | Pouvoirs testés | Vérifications |
|---:|---|---|---|---|
| 1 | Arène des Trois Cimes | Faucheur (Mythique) | Invocation de zombies, Faux céleste | OK : Invocation de zombies (+3 zombies, recharge, toast) ; Faux céleste (dégâts, ralentissement, recharge, toast) |
| 2 | Désert des dunes | Mage de glace (Épique) | Blizzard | OK : Blizzard (dégâts, gel, recharge, toast) |
| 3 | Volcan de lave | Seigneur de la lave (Épique) | Éruption | OK : Éruption (dégâts, brûlure, recharge, toast) |
| 4 | Glacier | Gardien de la forêt (Épique) | Ronces | OK : Ronces (dégâts, soin, ralentissement, recharge, toast) |
| 5 | Forêt ancienne | Sorcière (Épique) | Malédiction | OK : Malédiction (dégâts, brûlure, recharge, toast) |
| 6 | Îles flottantes | Robot (Épique) | Rayon laser | OK : Rayon laser (dégâts, recharge, toast) |
| 7 | Marais brumeux | Vampire (Épique) | Drain | OK : Drain (dégâts, soin, recharge, toast) |
| 8 | Caverne de cristal | Roi (Légendaire) | Onde royale, Bouclier royal | OK : Onde royale (dégâts, ralentissement, recharge, toast) ; Bouclier royal (soin, bouclier, recharge, toast) |
| 9 | Observatoire de nuit étoilée | Ange (Légendaire) | Jugement, Sanctuaire | OK : Jugement (dégâts, recharge, toast) ; Sanctuaire (soin, bouclier, recharge, toast) |
| 10 | Verger d’automne | Démon (Légendaire) | Pluie de feu, Pacte de sang + Surcharge au niveau 10 | OK : Pluie de feu (dégâts, brûlure, recharge, toast) ; Pacte de sang (dégâts, soin, recharge, toast) + Surcharge au niveau 10 (voir ci-dessous) |
| 11 | Lagon | Dragon céleste (Légendaire) | Souffle céleste, Colère du dragon | OK : Souffle céleste (dégâts, brûlure, recharge, toast) ; Colère du dragon (dégâts, gel, recharge, toast) |
| 12 | Ruines antiques | Samouraï (Rare) | — | OK : passif dmgPct=8, aucun bouton de pouvoir |
| 13 | Champignons géants | Valkyrie (Rare) | — | OK : passif hpPct=10, aucun bouton de pouvoir |
| 14 | Ciel d’orage | Ninja (Rare) | — | OK : passif speedPct=8, aucun bouton de pouvoir |
| 15 | Ville runique | Chevalier (Rare) | — | OK : passif armorPct=8, aucun bouton de pouvoir |

Chaque pouvoir a aussi déclenché sa recharge et son toast (`Nom du pouvoir !`). Les 15 niveaux ont le bon HUD (`Niveau N · Nom`), l'état `playing`, le bon héros et les bons boutons de pouvoir (icônes chargées, 256×256). Les 4 héros passifs (Samouraï +8 % dégâts, Valkyrie +10 % PV max, Ninja +8 % vitesse, Chevalier −8 % dégâts subis) n'affichent aucun bouton de pouvoir et appliquent bien leur bonus.

### Surcharge au niveau 10

Testée sur la map du niveau 10 (`Verger d’automne`) avec le Démon, en atteignant le niveau 10 du joueur par la vraie fonction d'XP (`gainXp`, 10 montées de niveau, 3 choix d'éléments et 10 cartes résolues par `resolveTalentChoice`) :

- **Avant le niveau 10** : bouton verrouillé (`power-btn glass locked`, texte « Bonus ») ; appui → toast « Surcharge : débloquée en atteignant le niveau 10. », 0 charge, aucun déblocage.
- **Montée au niveau 10** : `ult=false` du niveau 1 au niveau 9, `ult=true` au niveau 10 ; toast « Surcharge élémentaire débloquée : touche E ou bouton Surcharge ! » ; bouton prêt (`Prêt · E`, classe `ready`).
- **Activation par appui réel sur le bouton Surcharge** : 3 charges, recharge 18 s (17.6 s restantes après 200 ms), toast « Surcharge élémentaire ! Vos 3 prochains tirs sont dévastateurs. », bouton « 3 tirs » (classe `active`).
- **3 tirs chargés par appuis réels sur ATTAQUE** (combo Feu+Feu+Feu, recharge 4,6 s respectée entre les tirs, direction libre) : charges 2 → 1 → 0 ; chaque tir lance un projectile chargé `heavyshot` avec le drapeau `power=true` observé sur les 3 tirs ; le bouton passe ensuite en recharge (« 6.2 s » puis « 5.8 s », classe `cool`).
- Capture : `tests/v269/11-niveau-10-surcharge-active-844x390.png`.

### Images et console

- **Audit des URLs (136)** : 25 héros × 4 vues = 100, 16 icônes de pouvoirs, 15 aperçus de maps, 14 textures de terrain, 1 sprite de zombie Faucheur → **136 chargées, 0 manquante**.
- **Audit DOM** après lancement et après pouvoirs sur les 15 niveaux : **0 image cassée visible, 0 fond CSS manquant** ; **0 requête HTTP ≥ 400, 0 requête échouée** ; **0 erreur JavaScript / console** (aucun avertissement sur ces séries).
- **Note niveau 10** : en tactile, le panneau `#elements-hud` (version bureau) est masqué (`display:none`). Son icône de combo paresseuse `img.combo-ico-img` (`loading="lazy"`, `assets/icons/feu-feu-feu.webp`) reste donc `complete=false` dans ce panneau caché. Le même fichier est chargé et affiché sur le bouton ATTAQUE (`#fire-ico` : `complete=true`, 256×256) et l'audit URL le charge. Ce n'est pas une image manquante.

### Preuves ajoutées

| Fichier | Contenu |
|---|---|
| `tests/v269/verifications-niveaux-heros-v269.json` | Résultats détaillés des 15 niveaux, 16 pouvoirs, 4 passifs, Surcharge, images et journaux |
| `tests/v269/09-niveau-1-faucheur-pouvoirs-844x390.png` | Niveau 1 · Arène des Trois Cimes avec le Faucheur (2 boutons de pouvoirs) |
| `tests/v269/10-niveau-8-roi-pouvoirs-844x390.png` | Niveau 8 · Caverne de cristal avec le Roi (2 boutons de pouvoirs) |
| `tests/v269/11-niveau-10-surcharge-active-844x390.png` | Niveau 10 · Verger d’automne : Surcharge active « 3 tirs » (Démon, combo Feu+Feu+Feu) |
| `tests/v269/12-niveau-15-ville-runique-844x390.png` | Niveau 15 · Ville runique avec le Chevalier |
