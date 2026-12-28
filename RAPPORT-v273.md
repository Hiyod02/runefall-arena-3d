# Rapport v273 — Runefall Arena 3D

- **Date** : 27 décembre 2026
- **Build** : `v273` (`GAME_BUILD = 'v273'`, liens `style.css?v=273&r=1` / `script.js?v=273&r=1`, affichage `Build v273`)
- **Version officielle** : `v256` (inchangée)
- **Base** : v272 (branche `v272`, itch.io `272-r1`, build `#2924508`, commit `0094169`)
- **État** : correctif et vérifications terminés, publié (GitHub branche `v273`, itch.io `273-r1`, build `#2926090`) — voir section 9.

## 1. Les 3 messages `console.error` THREE au chargement du menu

**Symptôme** : à chaque chargement du menu, 3 messages `console.error` apparaissaient (vers 600–700 ms) :

```
THREE.BufferGeometry.computeBoundingSphere(): Computed radius is NaN. The "position" attribute is likely to have NaN values.
```

Pile relevée par crochet console : `computeBoundingSphere` ← `mergeSrc` (`script.js` ligne 2738) ← `mergeStaticEnvironment` (lignes 2761 et 2762 : fusion `upperEnvGroup` puis `staticEnvGroup`) ← `buildEnvironment` ← `init`.

**Diagnostic** (crochet de contrôle dans `mergeSrc`, test `Number.isFinite` sur les positions après `applyMatrix4`) : 15 maillages `BoxGeometry` (36 sommets chacun, matériau `MeshStandardMaterial` blanc à texture `terrain-chemin.webp`, matériau `pathMat()`) avaient des positions NaN après transformation par leur matrice monde : 7 à l'étage 0, 4 à l'étage 1, 4 à l'étage 2. Ce sont les 15 chemins en pierre de `V251_PATHS`, construits par `addGroundPath`.

**Cause** : `addMesh(parent, geo, material, x, y, z, sx = 1, sy = 1, sz = 1)` attend des nombres pour l'échelle. `addGroundPath` lui passait en 7e argument (paramètre `sx`) un objet d'options `{ cast: false }` :

```js
addMesh(staticEnvGroup, texturedBoxGeo(…), pathMat(), (x1 + x2) / 2, y, (z1 + z2) / 2, { cast: false });
```

`mesh.scale.set({ cast: false }, 1, 1)` mettait `scale.x` à `NaN`, donc `matrixWorld` à `NaN`, donc les positions des géométries fusionnées à `NaN`. `computeBoundingSphere()` émettait alors 1 message par groupe fusionné contenant des chemins (étage 1, étage 2, étage 0) = 3 messages. Les lignes suivantes de `addGroundPath` fixaient déjà `m.receiveShadow = alt < 1` et `m.castShadow = false` : l'objet passé était inutile. Le défaut existait déjà en v271 (identifié pendant la vérification v272).

**Effet de bord visible** : ces 15 chemins en pierre n'étaient pas affichés en jeu (géométries NaN). Ils sont de nouveau valides et visibles après le correctif.

## 2. Correctif (v273)

- `script.js`, `addGroundPath` (ligne 2362) : suppression de l'argument `{ cast: false }` ; `addMesh` reçoit sa valeur par défaut `sx = 1`. Commentaire v273 ajouté.
- `script.js` (ligne 303) : `GAME_BUILD = 'v273'`.
- `index.html` : `style.css?v=273&r=1`, `script.js?v=273&r=1`, `Build v273` (`#set-build-num`).
- `style.css`, `assets/`, `vendor/`, `chargement.webp` : inchangés (mêmes empreintes SHA-256 qu'en v272). Version officielle `v256` inchangée.

| Fichier | SHA-256 v273 | SHA-256 v272 |
|---|---|---|
| `script.js` | `c5c36ddea80342f1cd2614b46f9e7585e915283e2de9c1e93d7c40fce44ffdf8` | `f8d571cbfc9ada43fc57afeea4419bbcbe334fb5f64f9e74a408fdb353782268` |
| `index.html` | `e95abeef3977bbfcba6db24d034dfa34c911cebf440475f97fe7169564274816` | `b777a9ca7ef0631deda9a4d1579c7bc1c7809d84aee428356c15ccfb4504eea5` |
| `style.css` | `76e0f7a2340ff8639347e9ea2aa05e912d99745745166f088b80711c6d657607` | identique |
| `chargement.webp` | `0134d5b15fdc8d3c92b913e1cc7080a9a22beabd07df115a2245cc006949b6ad` | identique |

## 3. Démarrage vérifié : plus aucun message THREE

| Contrôle | Vrai `index.html?touch=1` 844×390 | Vrai `index.html` sans tactile 1024×768 | Page de test `_p.html?touch=1` 844×390 |
|---|---:|---:|---:|
| `console.error` | **0** | **0** | **0** |
| `console.warn` | 0 | 0 | 0 |
| Exceptions JS / promesses rejetées | 0 | 0 | 0 |
| Requêtes HTTP ≥ 400 / échouées | 0 / 0 | 0 / 0 | 0 / 0 |
| Build affiché | `v273` (Paramètres : « Version officielle v256 · Build v273 ») | `v273` | `v273` |

- **Scène au menu** (600 maillages) : 0 position NaN, 0 sphère englobante NaN, 0 matrice monde NaN.
- **Chemins en pierre** : 3 maillages fusionnés (252 + 144 + 144 = **540 sommets** = 15 × 36), sphères et boîtes finies :
  - étage 0 (`static-merged`) : rayon 65,4 ; y de 0,03 à 0,12 ;
  - étage 1 (`upper-merged`) : rayon 47,77 ; y de 7,54 à 7,63 ;
  - étage 2 (`upper-merged`) : rayon 23,69 ; y de 15,54 à 15,63.
- Avant le correctif, le même contrôle sur `index.html?touch=1` donnait **3 messages `console.error` THREE** à chaque chargement (v271, v272 et v273 avant correctif).

## 4. 15 niveaux, 15 héros et 16 pouvoirs

Méthode : page de test temporaire `_p.html` / `_p.js` (copie de `index.html` + `script.js` avec crochet `window.__t`, supprimée après les tests ; le build réel n'a aucun crochet). Chaque niveau est lancé par appuis tactiles réels (CDP `Input.dispatchTouchEvent`, 844×390) : JOUER (`#btn-combat`), carte `.level-card[data-level=N]`, puis « Jouer ce niveau » (`#lp-play`). Sortie par Pause (`#btn-pause`) puis Quitter (`#btn-quit`). Héros choisi via `selectCharacter` en mode développeur.

Chaque pouvoir est lancé par appui tactile réel sur `#btn-cpower-1/2` : une cible (bot vivant, 400 PV max) est placée devant le joueur (4,5 m pour les pouvoirs autour du lanceur, le laser, le souffle et Colère du dragon ; 13,5 m pour les pouvoirs à portée centrés sur la visée : Blizzard, Éruption, Malédiction, Onde royale, Jugement, Pluie de feu) ; le joueur est descendu à 50 % de ses PV avant chaque pouvoir. Relevé : nom du niveau (`Niveau N` + `Map · difficulté`), état `playing`, `matchLevel N`, map (`mapKey` + nom), héros (classe, rareté, passif, PV max), 1 ou 2 boutons de pouvoirs (nom, icône `assets/…`, rectangle dans l'écran), effet du pouvoir, recharge (`cp.left > 0`), toast `Nom !`, audit DOM avant/après, retour au menu.

| Niveau | Carte | Héros (rareté) | PV max | Pouvoirs testés — effet relevé |
|---:|---|---|---:|---|
| 1 | Arène des Trois Cimes | Faucheur (Mythique) | 132 | Invocation de zombies (+3 zombies) ; Faux céleste (400 → 205 PV, ralentissement 1,55 s) |
| 2 | Désert des dunes | Mage de glace (Épique) | 114 | Blizzard (400 → 338,52 PV, gel 1,4 s) |
| 3 | Volcan de lave | Seigneur de la lave (Épique) | 126 | Éruption (400 → 324,28 PV, brûlure 8 PV/s) |
| 4 | Glacier | Gardien de la forêt (Épique) | 114 | Ronces (400 → 354 PV, ralentissement 1,72 s, soin 57 → 86,58 PV) |
| 5 | Forêt ancienne | Sorcière (Épique) | 114 | Malédiction (400 → 362,51 PV, brûlure 3 PV/s) |
| 6 | Îles flottantes | Robot (Épique) | 114 | Rayon laser (400 → 312 PV) |
| 7 | Marais brumeux | Vampire (Épique) | 114 | Drain (400 → 340 PV, soin 57 → 91,2 PV) |
| 8 | Caverne de cristal | Roi (Légendaire) | 126 | Onde royale (400 → 308 PV, ralentissement 0,83 s) ; Bouclier royal (soin 63 → 100,8 PV, bouclier 120) |
| 9 | Observatoire de nuit étoilée | Ange (Légendaire) | 114 | Jugement (400 → 282 PV) ; Sanctuaire (soin 57 → 109,35 PV, bouclier 90) |
| 10 | Verger d’automne | Démon (Légendaire) | 114 | Pluie de feu (400 → 326,9 PV, brûlure 7 PV/s) ; Pacte de sang (400 → 283,52 PV, soin 57 → 85,5 PV) |
| 11 | Lagon | Dragon céleste (Légendaire) | 114 | Souffle céleste (400 → 286,43 PV, brûlure 6 PV/s) ; Colère du dragon (400 → 252,8 PV, gel 0,75 s) |
| 12 | Ruines antiques | Samouraï (Rare) | 114 | Passif `dmgPct: 8` (+8 % de dégâts) ; 0 bouton de pouvoir (2 boutons masqués) |
| 13 | Champignons géants | Valkyrie (Rare) | 126 | Passif `hpPct: 10` (+10 % PV max) ; 0 bouton de pouvoir |
| 14 | Ciel d’orage | Ninja (Rare) | 114 | Passif `speedPct: 8` (+8 % de vitesse) ; 0 bouton de pouvoir |
| 15 | Ville runique | Chevalier (Rare) | 114 | Passif `armorPct: 8` (−8 % de dégâts subis) ; 0 bouton de pouvoir |

- **15 / 15 niveaux OK** (sélection, lancement, map, héros, boutons, retour au menu).
- **15 / 15 héros OK** : 11 héros à pouvoirs actifs (16 pouvoirs, tous les boutons visibles et fonctionnels) et 4 héros passifs rares (bonus vérifié dans `charPassive` / `charDef`, aucun bouton affiché).
- **16 / 16 pouvoirs OK** : dégâts, gel, brûlure, ralentissement, soin, bouclier, zombies, recharge et toast relevés pour chacun.
- Pour les 15 niveaux, l'audit DOM avant/après ne trouve **aucune image cassée visible** (voir section 6).

## 5. Surcharge au niveau 10

Niveau 10 · Verger d’automne avec le Démon (Légendaire), 844×390, appuis tactiles réels :

1. **Avant le niveau 10** : niveau 0, `ultUnlocked = false`, bouton Surcharge `Bonus` (classe `locked`), 0 charge, `comboKey base`. Appui réel sur `#btn-power` : rien ne s'active (0 charge, 0 recharge), toast « Surcharge : débloquée en atteignant le niveau 10. ».
2. **Montée au niveau 10 par XP réelle** (`gainXp`, 10 montées) : niveaux 1 à 9 → `ult = false` ; niveau 10 → `ult = true` ; `pendingLevelUps = 10`, `pendingElemChoices = 3` ; toast « Surcharge élémentaire débloquée : touche E ou bouton Surcharge ! ».
3. **10 choix résolus** (3 choix d'élément `feu` + 7 bonus : cooldown, speed, poison, melee, dmg, melee, poison) : `loadout = ['feu', 'feu', 'feu']`, `comboKey = 'fff'`, `pendingLevelUps = 0`, `pendingElemChoices = 0`, panneau de cartes refermé, bouton Surcharge « Prêt · E ».
4. **Activation par appui réel** sur `#btn-power` : 3 charges, bouton « 3 tirs », recharge lancée (`cd = 17,4 s`), toast « Surcharge élémentaire ! Vos 3 prochains tirs sont dévastateurs. ».
5. **3 tirs chargés par appuis réels** sur `#btn-fire` (attente de la recharge du combo `fff` avant chaque tir, projectile `heavyshot` observé) :

| Tir | Projectile relevé | Dégâts | Charges après | Bouton Surcharge après |
|---:|---|---:|---:|---|
| 1 | `heavyshot`, `power: true`, `comboKey: 'fff'` | 99,84 | 3 → 2 | « 2 tirs » |
| 2 | `heavyshot`, `power: true`, `comboKey: 'fff'` | 99,84 | 2 → 1 | « 1 tir » |
| 3 | `heavyshot`, `power: true`, `comboKey: 'fff'` | 99,84 | 1 → 0 | recharge « 4.8 s » (classe `cool`) |

6. **Après les 3 tirs** : 0 charge, bouton en recharge « 4.4 s » (classe `cool`).
7. **Tir de contrôle sans charge** (après recharge du combo, 0 charge restante) : 1 `heavyshot` `power: false`, `comboKey: 'fff'`, 62,4 dégâts, 0 charge — aucun tir chargé en plus.
8. **Quitter** : Pause puis Quitter → retour au menu (`state = menu`).

Total sur la Surcharge : 4 projectiles `heavyshot` observés (3 chargés `power: true` + 1 normal `power: false`), **0 erreur console, 0 avertissement, 0 exception, 0 requête en erreur**.

## 6. Images, console et réseau

- **Images** : audit des **352 URLs** (351 fichiers de `assets/` + `chargement.webp`) chargées dans le navigateur (`naturalWidth > 0`) : **352 / 352 chargées**, 0 manquante, 0 dimension invalide (2,6 s). Répartition : `assets/v258` 247, `assets/drive` 53, `assets/icons` 19, `assets/v260` 18, `assets/ui` 9, `assets/rarity` 5, `chargement.webp` 1.
- **Audit DOM** : menu + 15 niveaux avant/après lancement — **0 image cassée visible**. 3 `<img>` masqués à `src` vide sont comptés à part (`cpower-ico-1`, `cpower-ico-2`, `cr-rarity-badge` : icônes de boutons de pouvoir inutilisés et badge de rareté du panneau de coffre caché).
- **Fonds CSS** : aucun fond CSS `url()` dans le DOM, au menu comme en partie (images en `<img>` ou en canvas) — 0 manquant.
- **Console et réseau, toutes séries** (démarrage tactile réel, démarrage bureau, niveaux 1–4, 5–8, 9–11, 12–15, Surcharge, audit images) : **0 `console.error`, 0 `console.warn`, 0 exception JS, 0 promesse rejetée, 0 réponse HTTP ≥ 400, 0 requête échouée**.

## 7. Preuves

Dossier `tests/v273/` :

- `verifications-v273.json` : agrégat complet (correctif, empreintes, démarrage tactile / bureau / page de test, scène et chemins, 352 images, audit DOM, 15 niveaux et 16 pouvoirs, Surcharge, journal console et réseau par série, limites, verdict `OK`).
- `01-parametres-build-v273-844x390.png` : Paramètres, « Version officielle v256 · Build v273 » (vrai `index.html`).
- `02-menu-v273-844x390.png` : menu principal après correctif.
- `03-niveau-1-faucheur-pouvoirs-844x390.png` : niveau 1 · Arène des Trois Cimes, Faucheur (2 boutons, zombies invoqués, cooldowns 29 s et 15 s).
- `04-niveau-8-roi-pouvoirs-844x390.png` : niveau 8 · Caverne de cristal, Roi (Bouclier royal actif : 101 / 126 PV + 120 de bouclier).
- `05-niveau-10-surcharge-active-844x390.png` : niveau 10 · Verger d’automne, Surcharge active « 3 tirs » (Démon, combo Feu+Feu+Feu, 270 / 270 PV).
- `06-niveau-15-ville-runique-844x390.png` : niveau 15 · Ville runique, Chevalier (héros passif, aucun bouton de pouvoir).

## 8. Limites

- Tests en **tactile simulé** (Chromium cloud, 844×390, événements tactiles CDP), **pas sur un vrai téléphone** ; démarrage bureau vérifié en 1024×768 sans tactile.
- La page de test `_p.html` / `_p.js` et le crochet `window.__t` étaient temporaires et ont été supprimés ; seul `index.html` + `script.js` réel fait le build.
- Vérification ciblée sur la demande : démarrage (tactile et bureau), scène / NaN, 15 niveaux avec 15 héros, 16 pouvoirs, 4 passifs, Surcharge, 352 images. Pas de nouvelle campagne de 8 400 parties ni de parcours complet de tous les menus.
- Le correctif change aussi le visuel : les 15 chemins en pierre, invisibles tant que le NaN était là (y compris en v271), s'affichent de nouveau.

## 9. Publication et vérification en ligne

- **GitHub** : branche `v273`, commit de code + preuves + rapport `c3e20cb` (« v273 : corrige les 3 erreurs THREE du menu et vérifie niveaux, pouvoirs et Surcharge »), puis commit de documentation (ce fichier + `README.md`, aucun changement de code). Vérification par l'API GitHub (`git/ref/heads/v273` → `git/commits/<sha>` → `git/trees/<tree>?recursive=1`) comparée à `git ls-tree -r HEAD` : **420 / 420 blobs identiques, 0 différence**. Après le commit de documentation : **420 / 420 blobs identiques, 0 différence** (même nombre de fichiers, seuls `README.md` et `RAPPORT-v273.md` changent).
- **itch.io** : version `273-r1`, build `#2926090` (build précédent `#2924508` / `272-r1`), canal `html5`, 356 fichiers (109,21 Mio ; 18 dossiers, 0 lien symbolique ; 99,76 % réemployé, 115,12 Kio de patch). Build en ligne téléchargé par `butler fetch` dans `/tmp/itch-v273-fetched` et comparé au dossier de staging par SHA-256 : **356 / 356 fichiers identiques, 0 différence** (`index.html`, `script.js`, `style.css`, `chargement.webp` compris).
- `tests/v273/verifications-v273.json` a été produit avant la publication ; les empreintes des fichiers publiés sont identiques.

## 10. Vérification des autres écrans et d'une partie complète (28 décembre 2026, build v273 inchangé)

**Demande** : vérifier qu'aucun message `console.error` ni `console.warn` n'apparaît dans boutique, récompenses, missions, grimoire, paramètres, pause et pendant une partie complète, en tactile simulé 844×390. Aucun code du jeu n'a changé (build v273 déjà publié, `index.html` et `script.js` inchangés).

**Méthode** : vrai `index.html?touch=1` en 844×390, appuis tactiles réels (CDP `Input.dispatchTouchEvent`), crochet console temporaire dans le navigateur de test (`window.__errs`, `window.__warns`, `pageerror`, réponses HTTP ≥ 400, requêtes échouées). Le réglage « Qualité graphique : Basse » a été appliqué une fois dans Paramètres pour accélérer le rendu logiciel (profil du navigateur uniquement, pas dans le dépôt). Résultats détaillés : `tests/v273/verifications-ecrans-partie-v273.json`.

### 10.1 Écrans du menu et pause (tactile réel)

| Écran | Ouvert par | Vérifié | `console.error` | `console.warn` |
|---|---|---|---:|---:|
| Boutique | `#btn-shop` | Panneau « Boutique », 3 coffres (simple 120, royal 300, légendaire 600), achat du coffre simple : Marin (Commun), solde 300 → 180 pièces, retour | 0 | 0 |
| Récompenses | `#btn-rewards` | Panneau « Paliers & écoles », 12 paliers affichés, aucun bouton actif (compte niveau 0), retour | 0 | 0 |
| Missions | `#btn-missions` | Panneau « Objectifs du jour », 4 objectifs, « Tout récupérer » désactivé avant la partie, retour | 0 | 0 |
| Grimoire | `#btn-combos` | Cercle runique, 20 nœuds, appui sur un nœud : fiche « Éclat d’apprenti » affichée, retour | 0 | 0 |
| Paramètres | `#btn-settings` | Réglages, case Muet cochée puis remise, « Version officielle v256 · Build v273 », retour | 0 | 0 |
| Pause | `#btn-pause` en partie | Pause « COMBAT EN SUSPENS », Paramètres depuis la pause puis retour, Reprendre, Pause, Quitter → menu | 0 | 0 |

Sur chaque écran : 0 exception JS, 0 promesse rejetée, 0 réponse HTTP ≥ 400, 0 requête échouée, 0 image cassée visible.

### 10.2 Partie complète (niveau 1, tactile réel)

Niveau 1 · Arène des Trois Cimes, héros par défaut Paysan (Commun, 114 PV), partie lancée par appuis tactiles (JOUER, carte 1, « Jouer ce niveau »), didacticiel déjà passé. Commandes tactiles réelles : bouton ATTAQUE maintenu (`#btn-fire`) et stick (`#joystick`) piloté (balayage sur place, déplacement vers la zone sûre indiquée par la flèche de bord d'écran).

- **Déroulement** : 20 mages au départ ; 1er mage tombé à 02:39 (19 vivants) ; 17 à 03:29 ; 13 à 04:09 ; 10 à 04:56 ; 8 à 05:24. Contrôlée en 10 segments (≈ 13 min de temps réel cumulé ; rendu logiciel : le temps de jeu avance à environ 0,45×, la partie continue entre les appels).
- **Écran de fin atteint naturellement à 05:27 de jeu** : **Défaite** (« ÉLIMINÉ DANS L’ARÈNE — La brume extérieure vous a consumé. »), **8e / 20**, 0 élimination, niveau 0, **+40 pièces** (solde 180 → 220).
- **0 `console.error`, 0 `console.warn`, 0 exception JS, 0 promesse rejetée, 0 réponse HTTP ≥ 400, 0 requête échouée, 0 image cassée visible** du chargement jusqu'à l'écran de fin.
- **Après la partie** (retour par Menu) : Missions « Tout récupérer (1) » → +20 pièces (solde 240), message « Mission accomplie : +20 pièces. », « Premier pas dans l’arène » 1 / 1 récupéré ; Récompenses s'ouvre (0 bouton actif) ; Boutique : coffre simple acheté 120 pièces → Gladiateur (Rare), solde 120, retour au menu — **0 message**.
- **Limites** : un seul écran de fin a été atteint (Défaite au niveau 1 ; la victoire n'a pas été testée dans cette session, les niveaux 1 à 15, les 16 pouvoirs et la Surcharge restent couverts par la section 4 et la section 5). Un essai de partie en 1024×768 a été interrompu après 19 s de jeu lors du changement de qualité (0 message). Tests en tactile simulé, pas sur un vrai téléphone.
- **Preuves** : captures `07` à `16` dans `tests/v273/` et `tests/v273/verifications-ecrans-partie-v273.json`.
- **Publication de la vérification** : commit `1a72e56` poussé sur GitHub branche `v273` ; vérification par l'API GitHub : **432 / 432 blobs identiques** (après le commit de documentation, 432 / 432 aussi). itch.io inchangé (aucun fichier du jeu modifié) : build `#2926090`, version `273-r1`, 356 / 356 fichiers identiques au staging.
