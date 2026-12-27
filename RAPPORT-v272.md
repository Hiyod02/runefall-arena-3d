# Rapport v272 — Runefall Arena 3D

- **Date** : 27 décembre 2026
- **Build** : `v272` (`GAME_BUILD = 'v272'`, liens `style.css?v=272&r=1` / `script.js?v=272&r=1`, affichage `Build v272`)
- **Version officielle** : `v256` (inchangée)
- **Base** : v271 (branche `v271`, itch.io `271-r1`, build `#2922004`)
- **État** : correctif et nettoyage terminés, publié (GitHub branche `v272`, itch.io `272-r1`) — voir section 8 ; vérification complémentaire 15 niveaux / héros / pouvoirs / Surcharge : OK — voir section 9.

## 1. Correction : couverts dégagés devant le pied des rampes

- `script.js`, fonction `mapPointFree` (lignes 11132 à 11141 après nettoyage) : en plus de la bande de rampe, deux zones d'approche sont protégées autour de chaque rampe :
  - **devant le pied** (`alt = rp.from`) : segment de 2,5 m avant le pied ; un point est refusé si la distance de son centre à ce segment est inférieure à 2,5 m ;
  - **derrière le haut** (`alt = rp.to`) : même protection sur 2,5 m après le haut (sortie de la rampe).
- Constantes (lignes 5567-5568 après nettoyage) : `RAMP_END_CLEAR = 2.5` (longueur protégée) et `RAMP_END_PAD = 2.5` (rayon libre). 2,5 m = rayon d'un couvert (1,25 m) + rayon du joueur (0,8 m) + marge (0,45 m).
- `mapPointFree` sert à placer les 6 couverts aléatoires de chaque map (boucle d'`applyMapDef`) ; les spawns, décors et cristaux évitent aussi ces zones. Le nombre de couverts ne change pas : **6 par partie** (4 à l'altitude 0, 2 à l'altitude 1).
- Cas signalé : un couvert près du pied de `ville-r3` gênait l'approche. Graine 510 en v271 : couvert à (-18,19 ; 6,90) pour un pied de rampe à (-19,5 ; 7,15), soit 0,246 m de la zone d'approche ; le joueur placé à 0,9 m devant le pied était poussé de 1,571 m dès la première image. En v272, ce couvert n'est plus placé là ; les 6 couverts restent présents.

## 2. Placement des couverts : 8400 parties contrôlées

14 maps × 600 graines (graines 1 à 600) sur le code v271 publié puis sur v272 ; contrôle géométrique du centre de chaque couvert contre les zones protégées (pied et haut).

| | Couverts par partie | Graines avec couvert dans la zone du pied | Graines avec couvert près du haut | Distance min au pied | Distance min au haut |
|---|---:|---:|---:|---:|---:|
| v271 publié | 6 | 257 / 8400 (258 couverts) | 211 / 8400 (213 couverts) | 0,075 m | 0,045 m |
| v272 | 6 | **0 / 8400** | **0 / 8400** | 2,503 m | 2,506 m |

- Avant, toutes les maps étaient concernées (ex. : glacier 43 graines avec un couvert dans la zone du pied, îles 39, observatoire 30, volcan 28, automne 21, orage 18, marais 17, lagon 14, cristal 13, ville 12, forêt 10, ruines 8, désert 3, champignons 1).
- Après : 0 violation au pied comme au haut sur les 8400 parties ; le seuil de 2,5 m est respecté au centimètre près (minimum 2,503 m au pied, 2,506 m au haut).

## 3. Les 38 rampes avec les couverts conservés

- **428 vérifications** = 38 rampes × 10 graines (1 à 10) sur les 14 maps + 12 graines de ville déjà problématiques en v271 (135, 162, 212, 386, 412, 418, 420, 510, 537, 560, 577, 588). Chaque vérification = montée + descente.
- **Couverts conservés** : les 6 couverts aléatoires du match restent en place (aucun n'est retiré). Bots neutralisés, horloge de partie remise à 0 avant chaque sens.
- Montée depuis 0,9 m devant le pied, descente depuis 0,55 m après le haut. Le point de départ est vérifié libre (walkable, poussée 0, marge positive). Critères : accroche de la rampe, Y au milieu = 3,75 / 7,5 / 11,5 m (±0,08), sortie à moins de 0,8 m du bout, 10 images d'appui maintenu puis 30 images à l'arrêt, déplacement après sortie entre 0,5 et 2,4 m, aucun contact avec un couvert, aucun saut de position > 0,6 m par image, aucune chute.

| État | Vérifications | OK | Montées OK | Descentes OK | Échecs |
|---|---:|---:|---:|---:|---:|
| v271 publié | 428 | 422 | 423 | 422 | 6 |
| v272 | 428 | **428** | 428 | 428 | 0 |

Les 6 échecs de v271, tous causés par un couvert dans la zone d'approche du pied ou du haut :

| Rampe | Graine | Couvert mesuré | Échec v271 | v272 |
|---|---:|---|---|---|
| `glacier-r3` | 7 | à 0,76 m du pied | poussée au départ | OK |
| `lagon-r0` | 2 | à 0,51 m du haut | poussée au départ (descente) | OK |
| `orage-r1` | 3 | à 0,69 m du pied | poussée au départ | OK |
| `ville-r2` | 5 | à 0,75 m du haut | poussée au départ (descente) + contacts | OK |
| `ville-r3` | 418 | à 1,75 m du pied | poussée au départ | OK |
| `ville-r3` | 510 | à 0,25 m du pied | poussée de 1,571 m à la 1re image | OK |

Détail par map (vérifications = parties × rampes × 2 sens) :

| Map | Rampes | Vérifications | v271 OK | v272 OK |
|---|---:|---:|---:|---:|
| desert | 2 | 20 | 20 | 20 |
| volcan | 5 | 50 | 50 | 50 |
| glacier | 6 | 60 | 59 | 60 |
| foret | 3 | 30 | 30 | 30 |
| iles | 2 | 20 | 20 | 20 |
| marais | 3 | 30 | 30 | 30 |
| cristal | 2 | 20 | 20 | 20 |
| observatoire | 2 | 20 | 20 | 20 |
| automne | 3 | 30 | 30 | 30 |
| lagon | 1 | 10 | 9 | 10 |
| ruines | 2 | 20 | 20 | 20 |
| champignons | 1 | 10 | 10 | 10 |
| orage | 2 | 20 | 19 | 20 |
| ville | 4 | 88 | 85 | 88 |
| **Total** | **38** | **428** | **422** | **428** |

- En v272 : 428 / 428 OK, 0 contact avec un couvert, 0 rejet, 0 chute. Les 12 graines de ville où un couvert était proche du pied en v271 passent toutes les 4 rampes (48 vérifications).

## 4. Contrôle en temps réel (ville-r3, graine 510, couverts conservés)

- Départ 2 m avant le pied de `ville-r3` (altitude 1, grille 36,54 ; 55,5), point libre (poussée 0, aucun couvert à moins de 43,3 m de ce point) ; 6 couverts présents (4 alt. 0, 2 alt. 1), distances minimales : 3,688 m au pied, 8,921 m au haut.
- Approche puis montée en temps réel : sommet altitude 2 atteint à `gameTime` 2,37 s (grille 25,23 ; 55,5 ; Y 15,5 m ; 114 / 114 PV ; `fallDrop` 0 ; `walkable`). Après arrêt (`gameTime` 2,82 s) : toujours altitude 2, Y 15,5 m, 114 / 114 PV, état `playing`. Aucune chute.
- Captures : `02` (approche au pied de la rampe avec les couverts) et `03` (sommet altitude 2).
- Jeu réel `index.html?v=272` (sans crochet de test) : Paramètres « Version officielle v256 · Build v272 », 0 exception JS, `window.__rf` absent (capture `01`) ; les 3 messages `console.error` THREE du chargement du menu, préexistants et identiques en v271, sont détaillés en section 9.

## 5. Build et fichiers modifiés

- `GAME_BUILD = 'v272'`, `index.html` : `style.css?v=272&r=1`, `script.js?v=272&r=1`, `#set-build-num` = v272.
- `script.js` : ligne 303 (`GAME_BUILD`), lignes 5567-5568 (constantes `RAMP_END_CLEAR`, `RAMP_END_PAD`), lignes 11132-11141 (`mapPointFree`, capsules d'approche du pied et du haut), après nettoyage (section 6).
- `index.html` : versions de cache v272, texte de build v272 (inchangé depuis le correctif).
- `style.css` : simplifié (section 6) : 4 047 lignes, 249 890 octets.
- Images supprimées : `assets/ui/menu-parametres.webp` et `assets/ui/cristal-xp.webp` (section 6).
- Nouveaux : `RAPPORT-v272.md`, `tests/v272/*` (6 captures + JSON).
- Empreintes SHA-256 finales (après nettoyage) : `script.js` `f8d571cbfc9ada43fc57afeea4419bbcbe334fb5f64f9e74a408fdb353782268`, `index.html` `b777a9ca7ef0631deda9a4d1579c7bc1c7809d84aee428356c15ccfb4504eea5`, `style.css` `76e0f7a2340ff8639347e9ea2aa05e912d99745745166f088b80711c6d657607`.

## 6. Nettoyage et simplification (même build v272)

- **CSS** : `style.css` passe de 4 674 à 4 047 lignes et de 327 290 à 249 890 octets (-77 400 octets, -23,7 %). 750 règles mortes supprimées (766 sélecteurs, dont 441 sélecteurs distincts) qui visaient des éléments ou d'anciennes interfaces retirés (anciens menus `.m2-*`, `.menu-*`, `.inv-v250-*`, ancien arbre `.tree-node`/`.tree-branch`, `#objective-marker`, `#btn-jump`, `.elem-feu/eau/vent`, `.rune-*`, `.grc-special*`, etc.). Les classes générées dynamiquement (`np-elem-*`, `rarity-*`, `chest-*`, `grc-lvl-*`) et tous les jetons encore présents dans le HTML/JS sont conservés ; toutes les règles `@keyframes` et `@media` sont conservées. 127 règles mixtes (sélecteurs vivants + morts) sont gardées telles quelles.
- **Contrôle des sélecteurs supprimés** : les 441 sélecteurs retirés ont été testés avec `document.querySelectorAll` pendant un parcours complet du jeu (menu, Niveaux, Boutique, Héros, Récompenses, Missions, Grimoire, Paramètres, didacticiel, partie, pause, paramètres en pause, coffre ouvert) : **0 correspondance** dans tous les états. Comparaison des captures avant/après : écarts de pixels limités aux animations (0,4 à 1,2 % sur Niveaux, Boutique, Héros, Récompenses et Missions ; 2,3 % sur Paramètres ; 2,8 % sur le Grimoire et son animation ; fond 3D animé du menu).
- **JavaScript** : suppression de la ligne d'exposition de test `window.__rfMusic = Music;` (aucun appel dans le jeu). `script.js` : 11 431 → 11 430 lignes. `node --check script.js` : OK.
- **Images supprimées** (inutilisées) : `assets/ui/menu-parametres.webp` (cité uniquement par la règle CSS morte `.m2-settings::before`) et `assets/ui/cristal-xp.webp` (aucune référence ; `decor-map-cristal-xp-sol.webp` est un autre fichier). `assets/` : 353 → 351 images.
- **Images restantes** : 351 images dans `assets/` + `chargement.webp` = **352 images, toutes référencées et présentes** ; 0 référence manquante, 0 image non référencée ; **352 / 352 chargées et décodées** dans le navigateur (0 échec). Aucun autre fichier de jeu inutilisé. Les rapports et preuves des versions déjà publiées (v269 à v271) sont conservés.
- **Vérifications après nettoyage** (tactile simulé, 844×390) :
  - rampes avec les 6 couverts conservés : **428 / 428 OK** (428 montées, 428 descentes ; 912 couverts présents sur 152 parties ; 0 violation de placement, 0 contact, 0 rejet, 0 chute) ;
  - placement des couverts sur 8 400 parties (14 maps × 600 graines) : **0 violation** au pied comme au haut (minimum 2,503 m / 2,506 m), 6 couverts par partie (0 écart) ;
  - parcours du jeu réel : 15 niveaux (aperçu de la map), 3 coffres, 25 héros, 12 récompenses, 4 missions, 20 nœuds du Grimoire, Paramètres « Version officielle v256 · Build v272 », didacticiel passé, partie (114 / 114 PV, 20 vivants, déplacement, attaque, pause, paramètres en pause, reprise, retour au menu), achat et ouverture d'un coffre simple (Gardien de la forêt, Épique) — **0 exception JS, 0 requête en erreur** (3 messages `console.error` THREE au chargement du menu, préexistants et identiques en v271 : voir section 9) ;
  - jeu réel sans crochet : `window.__rf` absent, `window.__rfMusic` absent.

## 7. Preuves fournies

Dossier `tests/v272/` :

| Fichier | Contenu |
|---|---|
| `01-parametres-build-v272-844x390.png` | Paramètres du jeu réel : Version officielle v256 · Build v272 |
| `02-rampe-ville-r3-couverts-844x390.png` | Temps réel, graine 510 : approche au pied de `ville-r3`, couverts conservés |
| `03-rampe-ville-r3-sommet-couverts-844x390.png` | Temps réel, graine 510 : sommet altitude 2 atteint (114 / 114 PV) |
| `04-menu-apres-nettoyage-844x390.png` | Menu réel après nettoyage (Paysan, 300 pièces) |
| `05-partie-apres-nettoyage-844x390.png` | Partie réelle après nettoyage (niveau 1, 114 / 114 PV, 20 vivants, HUD et mini-carte) |
| `06-coffre-ouvert-apres-nettoyage-844x390.png` | Coffre simple acheté et ouvert après nettoyage (Gardien de la forêt, Épique) |
| `verifications-couverts-rampes-v272.json` | Placement des couverts (8400 graines avant/après), 428 vérifications de rampes avec couverts conservés avant/après, détail des échecs v271, contrôle en temps réel, empreintes, section `nettoyage_v272` (CSS, images, vérifications après nettoyage) |

## 8. Publication et vérification en ligne

- **GitHub** : branche `v272` poussée (https://github.com/Hiyod02/runefall-arena-3d/tree/v272) ; commit de code, de preuves et de rapport `cc0b9bf`, puis commit de documentation `b9e1fe4` : arbre Git complet comparé par l'API GitHub (`git/ref/heads/v272` + `git/trees?recursive=1`) : 407 / 407 fichiers identiques au dépôt local (mêmes chemins, mêmes SHA-1 Git). Après le commit des preuves de la vérification complémentaire (section 9), nouvel contrôle de l'API : **412 / 412 fichiers identiques** au dépôt local.
- **itch.io** : `butler push` des 356 fichiers (109,21 Mio) sur `hiyod02/runefall-arena-3d:html5`, version `272-r1`, build `#2924508` (précédent : `#2922004` / `271-r1`), statut ✓ traité.
- **Vérification itch.io** : `butler fetch` de la version `272-r1` dans un dossier vide → 356 / 356 fichiers reçus, 356 / 356 SHA-256 identiques aux fichiers locaux, 0 différence ; les 2 images supprimées (`menu-parametres.webp`, `cristal-xp.webp`) ne sont pas en ligne.
- **Fichiers de jeu en ligne** : `script.js` `f8d571cbfc9ada43fc57afeea4419bbcbe334fb5f64f9e74a408fdb353782268`, `index.html` `b777a9ca7ef0631deda9a4d1579c7bc1c7809d84aee428356c15ccfb4504eea5`, `style.css` `76e0f7a2340ff8639347e9ea2aa05e912d99745745166f088b80711c6d657607`, `chargement.webp` `0134d5b15fdc8d3c92b913e1cc7080a9a22beabd07df115a2245cc006949b6ad` — identiques aux fichiers locaux testés en v272 après nettoyage. La vérification complémentaire (section 9) n'a modifié aucun fichier de jeu : le build itch.io `272-r1` reste identique (356 / 356).

## 9. Vérification complémentaire — 15 niveaux, héros, pouvoirs et Surcharge (après nettoyage)

Vérification demandée après la publication et le nettoyage, sur le code v272 inchangé (`script.js`, `index.html`, `style.css` non modifiés : mêmes empreintes SHA-256 qu'à la publication ; build itch.io `272-r1` / `#2924508`). Détail complet : `tests/v272/verifications-niveaux-heros-v272.json`.

- **Mode** : navigateur cloud 844×390, tactile simulé (`?touch=1`, événements tactiles CDP `Input.dispatchTouchEvent`), pas sur un vrai téléphone.
- **Méthode** : page de test temporaire `_p.html` / `_p.js` (copie de `index.html` + `script.js` concaténé avec un crochet de lecture/état, supprimée après le test, aucun crochet dans le build). Chaque niveau est lancé par un appui réel sur JOUER, sur sa carte, puis sur « Jouer ce niveau » ; le héros est choisi en mode développeur (`selectCharacter`). Chaque pouvoir est déclenché par un appui tactile réel sur son bouton ; une cible (bot vivant) est placée devant le joueur (3 à 13 m selon la portée) pour mesurer dégâts et effets. Les PV max de la cible sont portés à 400 pour `Onde royale` et `Faux céleste` ; le joueur est descendu à 50 % de ses PV avant chaque pouvoir pour observer soin et bouclier.

### Résultat d'ensemble

| Contrôle | Résultat |
|---|---:|
| Niveaux lancés et joués | 15 / 15 |
| Héros testés | 15 (dont 11 avec pouvoirs et 4 passifs rares) |
| Pouvoirs actifs testés | 16 / 16 |
| Surcharge au niveau 10 (map 10, joueur niveau 10) | OK |
| Erreurs JavaScript (exceptions) | 0 |
| Erreurs console / avertissements pendant les niveaux, pouvoirs et Surcharge | 0 / 0 |
| Requêtes HTTP en erreur / requêtes échouées | 0 / 0 |
| Images cassées visibles / fonds CSS manquants | 0 / 0 |
| Images auditées (URLs) chargées | 352 / 352 |
| Images manquantes | 0 |
| Messages `console.error` THREE au chargement du menu (préexistants, identiques en v271) | 3 |

### Niveaux, héros et pouvoirs

| Niveau | Map | Héros (rareté) | Pouvoirs testés | Vérifications |
|---:|---|---|---|---|
| 1 | Arène des Trois Cimes | Faucheur (Mythique) | Invocation de zombies, Faux céleste | OK : Invocation de zombies (+3 zombies, recharge, toast) ; Faux céleste (dégâts 400 → 220, ralentissement 1,55 s, recharge, toast) |
| 2 | Désert des dunes | Mage de glace (Épique) | Blizzard | OK : Blizzard (dégâts 94 → 32,5, gel 1,52 s, recharge, toast) |
| 3 | Volcan de lave | Seigneur de la lave (Épique) | Éruption | OK : Éruption (dégâts 105 → 29,3, brûlure, recharge, toast) |
| 4 | Glacier | Gardien de la forêt (Épique) | Ronces | OK : Ronces (dégâts 116 → 70, soin 57 → 86,8 PV, ralentissement, recharge, toast) |
| 5 | Forêt ancienne | Sorcière (Épique) | Malédiction | OK : Malédiction (dégâts 126 → 88,5, brûlure, recharge, toast) |
| 6 | Îles flottantes | Robot (Épique) | Rayon laser | OK : Rayon laser (dégâts 137 → 49, recharge, toast) |
| 7 | Marais brumeux | Vampire (Épique) | Drain | OK : Drain (dégâts 148 → 88, soin 57 → 91,2 PV, recharge, toast) |
| 8 | Caverne de cristal | Roi (Légendaire) | Onde royale, Bouclier royal | OK : Onde royale (dégâts 400 → 308, ralentissement 0,95 s, recharge, toast) ; Bouclier royal (soin 63 → 100,8 PV, bouclier 120, recharge, toast) |
| 9 | Observatoire de nuit étoilée | Ange (Légendaire) | Jugement, Sanctuaire | OK : Jugement (dégâts 169 → 51, recharge, toast) ; Sanctuaire (soin 57 → 109,4 PV, bouclier 90, recharge, toast) |
| 10 | Verger d’automne | Démon (Légendaire) | Pluie de feu, Pacte de sang + Surcharge au niveau 10 | OK : Pluie de feu (dégâts 180 → 106,9, brûlure, recharge, toast) ; Pacte de sang (dégâts 180 → 63,5, soin 57 → 85,5 PV, recharge, toast) + Surcharge au niveau 10 (voir ci-dessous) |
| 11 | Lagon | Dragon céleste (Légendaire) | Souffle céleste, Colère du dragon | OK : Souffle céleste (dégâts 190 → 76,4, brûlure, recharge, toast) ; Colère du dragon (dégâts 190 → 42,8, gel 0,7 s, recharge, toast) |
| 12 | Ruines antiques | Samouraï (Rare) | — | OK : passif dmgPct=8, aucun bouton de pouvoir |
| 13 | Champignons géants | Valkyrie (Rare) | — | OK : passif hpPct=10 (126 PV max), aucun bouton de pouvoir |
| 14 | Ciel d’orage | Ninja (Rare) | — | OK : passif speedPct=8, aucun bouton de pouvoir |
| 15 | Ville runique | Chevalier (Rare) | — | OK : passif armorPct=8, aucun bouton de pouvoir |

Chaque pouvoir a aussi déclenché sa recharge et son toast (`Nom du pouvoir !`). Les 15 niveaux ont la bonne map, le bon héros, le bon numéro de niveau, le bon didacticiel inactif et les bons boutons de pouvoir (icônes chargées, 256×256, dans l'écran). Les 4 héros passifs (Samouraï +8 % dégâts, Valkyrie +10 % PV max, Ninja +8 % vitesse, Chevalier −8 % dégâts subis) n'affichent aucun bouton de pouvoir et appliquent bien leur bonus.

### Surcharge au niveau 10

Testée sur la map du niveau 10 (`Verger d’automne`) avec le Démon, en atteignant le niveau 10 du joueur par la vraie fonction d'XP (`gainXp`, 10 montées : 190, 230, 290, 340, 240, 260, 290, 420, 480, 540 XP) :

- **Avant le niveau 10** : bouton verrouillé (`power-btn glass locked`, texte « Bonus ») ; appui → toast « Surcharge : débloquée en atteignant le niveau 10. », 0 charge, aucun déblocage.
- **Montée au niveau 10** : `ult=false` du niveau 1 au niveau 9, `ult=true` au niveau 10 ; 10 montées en attente et 3 choix d'éléments ; toast « Surcharge élémentaire débloquée : touche E ou bouton Surcharge ! » ; bouton prêt (« Prêt · E », classes `ready` et `cd-ready`).
- **Cartes** : les 10 choix résolus par la vraie fonction `resolveTalentChoice` (3 choix Feu + 7 bonus) → combo Feu+Feu+Feu (`fff`), bouton « Prêt · E », aucune carte restante.
- **Activation par appui réel sur le bouton Surcharge** : 3 charges, recharge 18 s (17,53 s restantes après 210 ms), toast « Surcharge élémentaire ! Vos 3 prochains tirs sont dévastateurs. », bouton « 3 tirs » (classe `active`).
- **3 tirs chargés par appuis réels sur ATTAQUE** (combo Feu+Feu+Feu, recharge du combo 5,0 s respectée entre les tirs) : charges 3 → 2 → 1 → 0 ; chaque tir crée exactement 1 projectile chargé `heavyshot` avec `power=true` (combo `fff`) ; le bouton affiche « 2 tirs », « 1 tir », puis passe en recharge (« 3,9 s », classe `cool`).
- **Tir suivant sans charge** (après la recharge du combo) : projectile `heavyshot` normal `power=false`, 0 charge consommée, charges restantes 0.
- Capture : `tests/v272/09-niveau-10-surcharge-active-844x390.png`.

### Images, console et réseau

- **Audit des URLs (352)** : 351 images de `assets/` (dont `drive` 53, `v258` 247, `icons` 19, `v260` 18, `ui` 9, `rarity` 5) + `chargement.webp` → **352 / 352 chargées, 0 manquante**, dimensions toutes valides.
- **Audit DOM** après lancement et après pouvoirs sur les 15 niveaux : **0 image cassée visible, 0 fond CSS manquant** ; aucune image incomplète masquée. Les seuls `<img>` sans image chargée sont des emplacements masqués à `src` vide (icônes des boutons de pouvoir inutilisés, badge de rareté du panneau de coffre caché) : ce ne sont pas des images manquantes.
- **Console** : **0 exception JavaScript, 0 erreur console et 0 avertissement pendant les 15 niveaux, les 16 pouvoirs et la Surcharge**. Au chargement du menu (avant toute partie), 3 messages `console.error` THREE apparaissent : `THREE.BufferGeometry.computeBoundingSphere(): Computed radius is NaN...`. Contrôle : ces 3 mêmes messages apparaissent avec le script v271 (commit `8c95fba`) et avec la page v272 sans crochet → **préexistants**, sans exception JS, sans effet sur les niveaux ni sur les images ; ils ne réapparaissent pas pendant les tests.
- **Réseau** : **0 réponse HTTP ≥ 400, 0 requête échouée** sur les 6 séries de tests (niveaux 1 à 4, 5 à 8, 9 à 11, 12 à 15, Surcharge, audit des images).

### Preuves ajoutées

| Fichier | Contenu |
|---|---|
| `tests/v272/verifications-niveaux-heros-v272.json` | Résultats détaillés des 15 niveaux, 16 pouvoirs, 4 passifs, Surcharge, images, console et réseau |
| `tests/v272/07-niveau-1-faucheur-pouvoirs-844x390.png` | Niveau 1 · Arène des Trois Cimes avec le Faucheur (2 boutons de pouvoirs, zombies invoqués) |
| `tests/v272/08-niveau-8-roi-pouvoirs-844x390.png` | Niveau 8 · Caverne de cristal avec le Roi (Bouclier royal actif : 101 / 126 PV + 120 de bouclier) |
| `tests/v272/09-niveau-10-surcharge-active-844x390.png` | Niveau 10 · Verger d’automne : Surcharge active « 3 tirs » (Démon, combo Feu+Feu+Feu) |
| `tests/v272/10-niveau-15-ville-runique-844x390.png` | Niveau 15 · Ville runique avec le Chevalier (héros passif, aucun bouton de pouvoir) |
