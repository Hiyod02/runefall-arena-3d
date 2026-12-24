# Runefall Arena 3D — Rapport v261 (raretés et probabilités exactes)

**Statut :** **v261 = build de test** sur la page itch.io protégée par mot de passe (`261-r1`, build `#2864464`, précédent `#2863225`, lui-même après `#2862495`). **La version officielle reste la v256**, rien n'a été publié en public. **GitHub :** commit local créé sur la branche de travail ; poussée distante impossible depuis la VM car `GITHUB_TOKEN` et `GH_TOKEN` sont absents de l'environnement (voir § 6). Preuves : `tests/v261/` (5 captures 844×390 + `simulation-coffres.json`) + `runefall-arena-3d-v261-itch.zip` (408 fichiers, 118 745 405 octets, sha256 `d4098cd016976694f1c9264baaf20f3353e3c2e226c4da44fa269db80d55224f`).

**Ce qui change en un paragraphe :** les 5 raretés exactes (**Commun, Rare, Épique, Légendaire, Mythique**) et les probabilités exactes des 3 coffres (**70/25/4/0,9/0,1 %**, **35/40/20/4,5/0,5 %**, **10/30/40/18/2 %**) étaient **déjà celles du code v260**, héritées de v259 : aucune valeur de jeu n'a eu besoin d'être remplacée. La session v261 les contrôle de bout en bout (code, écrans, DOM, captures 844×390, recherche plein texte), ajoute la simulation demandée de **10 000 ouvertures par coffre** (0 doublon, écart maximal **0,46 point**), nettoie la documentation qui citait encore d'anciennes valeurs, passe le cache à `?v=261&r=1` et publie le build de test sur itch.io. Aucun changement de style ni de comportement visible.

---

## 1. Noms de raretés exacts, partout

- **Source unique** : `CHAR_RARITIES` (`script.js` lignes 711-717) = `Commun`, `Rare`, `Épique`, `Légendaire`, `Mythique`. Chaque personnage reçoit `rarityLabel` et `rarityCss` depuis cette table ; la boutique, l'ouverture de coffre, l'accueil, l'écran Skins et les niveaux utilisent tous `rarityLabel` / `title` / `rarityAsset`.
- **Aucun ancien libellé** : recherche `grep -rIi -E "peu[ -]*commun"` sur tout le dépôt (code servi, CSS, HTML, assets texte, README, rapports, sauvegardes) → **0 occurrence**. Contrôle DOM complémentaire (`/peu\s*commun/i.test(document.documentElement.innerHTML)`) sur l'accueil, l'écran Skins, la boutique, l'ouverture de coffre et la partie → **`false`** à chaque fois.
- **Les 25 personnages** (`charactersInfo` en navigateur, 844×390) :

| Rareté | Total | Personnages (nom affiché) | Pouvoirs |
|---|---:|---|---|
| **Commun** | 7 | Paysan, Marin, Mineur, Cuisinier, Explorateur, Pirate, Alchimiste | 0 (aucun pouvoir) |
| **Rare** | 7 | Samouraï, Valkyrie, Pharaon, Chevalier, Ninja, Gladiateur, Druide | 0 actif + 1 bonus passif |
| **Épique** | 6 | Mage de glace, Seigneur de la lave, Gardien de la forêt, Sorcière, Robot, Vampire | 1 actif + 1 bonus passif |
| **Légendaire** | 4 | Roi, Ange, Démon, Dragon céleste | 2 actifs (+ passif) |
| **Mythique** | 1 | Faucheur | 2 actifs : Invocation de zombies (3 zombies rapides, recharge 30 s) + Faux céleste (16 s) ; passif +20 % dégâts / +15 % PV |

- Les clés internes des 6 épiques sont exactement `mage-glace`, `seigneur-lave`, `gardien-foret`, `sorciere`, `robot`, `vampire` ; celles des 4 légendaires `roi`, `ange`, `demon`, `dragon-celeste` ; le mythique `faucheur`. Les libellés affichés mettent les accents et espaces habituels du jeu.
- **Écrans vérifiés** : accueil (pastille de rareté du héros), écran **Héros / Skins** (5 en-têtes de groupe : `Commun 7/7`, `Rare 7/7`, `Épique 6/6`, `Légendaire 4/4`, `Mythique 1/1`), **Boutique** (lignes de probabilités), **ouverture de coffre** (nom + rareté + badge), **partie** (aucun libellé de rareté hors des noms de personnages). `charactersInfo` renvoie 25 personnages, répartition 7/7/6/4/1.

---

## 2. Probabilités exactes des coffres

- **Code** (`SHOP_CHESTS`, `script.js` lignes 805-809) et **affichage** (`renderShop`) utilisent la même table `odds` ; aucun doublon de valeurs.

| Coffre | Prix | Commun | Rare | Épique | Légendaire | Mythique | Texte affiché dans la boutique (DOM) |
|---|---:|---:|---:|---:|---:|---:|---|
| **Coffre simple** | 120 pièces | 70 % | 25 % | 4 % | 0,9 % | 0,1 % | `Commun 70 % · Rare 25 % · Épique 4 % · Légendaire 0,9 % · Mythique 0,1 %` |
| **Coffre royal** | 300 pièces | 35 % | 40 % | 20 % | 4,5 % | 0,5 % | `Commun 35 % · Rare 40 % · Épique 20 % · Légendaire 4,5 % · Mythique 0,5 %` |
| **Coffre légendaire** | 600 pièces | 10 % | 30 % | 40 % | 18 % | 2 % | `Commun 10 % · Rare 30 % · Épique 40 % · Légendaire 18 % · Mythique 2 %` |

- **Appliquées** : `rollChestReward` tire `grandom() * 100` et parcourt les 5 poids dans l'ordre ; `simulateChest` et `openShopChest` passent par cette même fonction. Aucun autre barème de coffre n'existe dans le code.
- **Sans doublon** : mention présente en tête de boutique (`shop-nodup`) **et** sur chaque carte (`chest-rule` → « Sans doublon ») ; `shopInfo()` renvoie `noDup: "Sans doublon"` et trois cartes `rule: "Sans doublon"`.
- **Règle appliquée** : si la rareté tirée n'a plus aucun skin non possédé, le tirage glisse vers la rareté au-dessus ; si aucune rareté à partir de la rareté tirée n'a de skin disponible, le coffre est remboursé (le solde ne bouge pas). Quand les 25 personnages sont possédés, toute ouverture est remboursée sans débit. Aucun skin déjà possédé n'est jamais redonné.
- **Preuve visuelle** : `tests/v261/03-boutique-probabilites-exactes.png` (844×390, profil de test 5000 pièces / 25 sur 25).

---

## 3. Simulation 10 000 ouvertures par coffre

- **Méthode** : `window.__runefall.setGameSeed(2610)` puis `simulateChest(id, 10000)` pour chaque coffre. Chaque ouverture part d'une collection neuve (aucun glissement de rareté possible), puis une série réelle sans doublon est jouée via `openChest(id)` avec des pièces de test jusqu'à 25/25, suivie d'une ouverture supplémentaire. Deux passages successifs avec la même graine donnent exactement le même résultat (`reproductible: true`).
- **Résultats par rareté** (en %) :

| Coffre | Cible | Obtenu | Écart max | Doublons |
|---|---|---|---:|---:|
| **Simple** | 70 / 25 / 4 / 0,9 / 0,1 | **69,70 / 25,08 / 4,16 / 0,98 / 0,08** | 0,30 pt | **0** |
| **Royal** | 35 / 40 / 20 / 4,5 / 0,5 | **34,64 / 40,21 / 20,00 / 4,67 / 0,48** | 0,36 pt | **0** |
| **Légendaire** | 10 / 30 / 40 / 18 / 2 | **9,65 / 30,21 / 40,46 / 17,57 / 2,11** | 0,46 pt | **0** |

- **Écart maximal global : 0,46 point** (coffre légendaire, épique : 40 % annoncés, 40,46 % obtenus). **0 doublon** sur les 30 000 ouvertures simulées et sur les séries réelles.
- **Séries réelles sans doublon** (graine 2610, profil neuf, pièces de test) :

| Coffre | Ouvertures | Nouveautés | Remboursements avant 25/25 | Collection complète à | Pièces dépensées | Ouverture après 25/25 |
|---|---:|---:|---:|---:|---:|---|
| Simple | 24 | 24 | 0 | 24ᵉ | 2 880 (24 × 120) | remboursée, solde inchangé |
| Royal | 24 | 24 | 0 | 24ᵉ | 7 200 (24 × 300) | remboursée, solde inchangé |
| Légendaire | 68 | 24 | 44 | 68ᵉ | 14 400 (24 × 600) | remboursée, solde inchangé |

- Sur la série légendaire, les 44 ouvertures remboursées correspondent à des tirages dont la rareté (souvent Mythique, déjà possédée, ou Légendaire complet) n'avait plus aucun skin non possédé au-dessus : aucun doublon n'est créé, le solde n'est pas débité.
- **Détail complet** : `tests/v261/simulation-coffres.json`.

---

## 4. Preuves (captures 844×390, `tests/v261/`)

Méthode : Chromium cloud, fenêtre **844×390**, `preview_playwright`, profil neuf sauf mention contraire, erreurs console et `pageerror` collectées à chaque parcours.

| Capture | Contenu vérifié |
|---|---|
| `01-heros-haut-commun-rare-epique.png` | Écran **Skins** (profil de test 25/25, 5000 pièces) : en-têtes **Commun 7/7**, **Rare 7/7**, **Épique 6/6**, héros sélectionné **Roi** · **Légendaire** (3 pastilles : Passif, Onde royale, Bouclier royal) |
| `02-heros-bas-legendaire-mythique.png` | Même écran défilé : en-têtes **Épique 6/6**, **Légendaire 4/4**, **Mythique 1/1** ; héros sélectionné **Faucheur** · **Mythique**, avec **Invocation de zombies (30 s)** et **Faux céleste (16 s)** |
| `03-boutique-probabilites-exactes.png` | **Boutique** : 3 coffres (simple 120, royal 300, légendaire 600 pièces), les 5 lignes de probabilités exactes par coffre, « Sans doublon » en tête et sur les 3 cartes, solde 5000 pièces, 25/25 |
| `04-ouverture-coffre.png` | **Ouverture** d'un coffre royal : skin **Ange**, rareté **Légendaire**, badge de rareté, « Super ! » |
| `05-partie.png` | **Partie** (niveau 1, HUD à gauche, 20 vivants) : aucune erreur console, aucun ancien libellé de rareté |

- **Les 5 raretés exactes** sont visibles sur les deux captures Héros (01 : Commun, Rare, Épique ; 02 : Épique, Légendaire, Mythique) ; la zone de droite est défilante en 844×390, les 5 en-têtes ont été mesurés dans le DOM (`Commun 7/7`, `Rare 7/7`, `Épique 6/6`, `Légendaire 4/4`, `Mythique 1/1`).
- **Console** : **0 erreur** (`console.error` et `pageerror`) sur les parcours accueil → Skins → Boutique → ouverture → partie. Aucune image cassée visible sur les captures.
- **Avant publication** : les valeurs ont aussi été relues dans le code (`CHAR_RARITIES` 5 entrées, `CHARACTERS` 25 entrées 7/7/6/4/1, `SHOP_CHESTS` 3 coffres avec les `odds` exacts) ; `node --check script.js` OK.

---

## 5. Recherche « ancien libellé » dans tout le jeu

- Commande : `grep -rIi -E "peu[ -]*commun" .` (tout le dépôt, y compris README, rapports, assets et sauvegardes) → **0 résultat**.
- Fichiers servis seuls (`index.html`, `script.js`, `style*.css`, `assets/`) → **0 résultat**.
- DOM des écrans testés (accueil, Skins, Boutique, ouverture, partie) → **0 résultat**.
- Les seuls libellés de rareté du jeu sont les 5 demandés, plus les 4 paliers historiques des talents en partie (`Commun`, `Rare`, `Épique`, `Légendaire`), qui ne comportent pas d'autre nom.

---

## 6. Publication

### itch.io (page protégée par mot de passe, rien en public)

- **Butler** : `hiyod02/runefall-arena-3d:html5`, version **`261-r1`**, build **`#2864464`** (précédent `#2863225`), upload `#21757520` ; paquet `runefall-arena-3d-v261-itch.zip` (**408 fichiers**, 114,55 MiB / 118 745 405 octets, 99,97 % réutilisé, 32,03 Kio de données nouvelles, sha256 `d4098cd016976694f1c9264baaf20f3353e3c2e226c4da44fa269db80d55224f`).
- **Contenu du zip** : identique au paquet v260-r2 (`script.js`, `style-v260.css` et tous les assets inchangés) avec `index.html` mis à jour (`style-v260.css?v=261&r=1`, `script.js?v=261&r=1`). `unzip -t` : aucune erreur ; `index.html`, `script.js`, `style-v260.css` du zip identiques aux fichiers du dépôt.
- **Statut vérifié** : `butler status` → `✓ #2864464 (from #2863225) | 261-r1`. Page non connectée : https://hiyod02.itch.io/runefall-arena-3d → HTTP 200, page mot de passe (`password_page`) présente, aucun cadre de jeu : toujours **protégée**, rien en public.

### GitHub

- **Commit local** sur la branche `freebuff/8d17e34ce4ab95f6c9abeeec` : `index.html`, `README.md`, `RAPPORT-v261.md`, plus le nettoyage v260 déjà publié (`script.js`, `style-v260.css`, `RAPPORT-v260.md`).
- **Poussée distante NON faite** : `GITHUB_TOKEN` et `GH_TOKEN` sont **absents** de l'environnement des commandes (seuls `ITCHIO_API_KEY` et `ITCH_PAGE_PASSWORD` sont présents). Le remote `origin` est `https://github.com/Hiyod02/runefall-arena-3d.git` ; la branche distante `freebuff/8d17e34ce4ab95f6c9abeeec` pointe sur un ancien commit divergent (`92dd702`, v250) et `main` sur `8a3c9bb` (v256 officielle). Aucune poussée forcée, `main` non touché. Pour publier plus tard : enregistrer un jeton GitHub fin (`Contents: Read and write` sur `Hiyod02/runefall-arena-3d`) comme secret de projet **`GITHUB_TOKEN`** dans Freebuff → Settings → Project settings → Secrets, puis demander la poussée : les branches `v261`, `v260` et `v259` pourront être poussées sans forcer.

---

## 7. Limites, remarques honnêtes

- **Aucune valeur de jeu modifiée** : les 5 libellés et les 3 tables de probabilités étaient déjà exacts en v260 (et en v259). Le travail v261 porte sur le contrôle exhaustif, la simulation de 10 000 ouvertures, les captures, la mise à jour de la documentation et le cache (`?v=261&r=1`), pas sur un remplacement de valeurs.
- **Remboursement** : quand la rareté tirée et toutes celles au-dessus sont complètes, le coffre est remboursé même s'il reste des skins dans des raretés inférieures (conséquence directe du glissement uniquement vers le haut, comportement déjà présent en v258-v260) ; aucun doublon n'est créé. Sur une collection complète (25/25), toute ouverture est remboursée sans débit.
- **Libellés des talents** : les cartes de talents en partie utilisent 4 paliers (`Commun`, `Rare`, `Épique`, `Légendaire`), sans Mythique ; ce sont des bonus de partie, pas des skins ni des coffres.
- **Captures Héros** : le profil de test possède les 25 skins pour afficher les compteurs 7/7, 6/6, 4/4, 1/1 ; la grille défile en 844×390, d'où deux captures complémentaires (01 et 02) pour montrer les 5 en-têtes.
- **Tests** : Chromium cloud 844×390 avec rendu logiciel ; pas de test sur téléphone physique, ni manette, ni audio. La graine 2610 est arbitraire mais fixe et reproductible.
- **GitHub** : voir § 6 — commit local seulement, poussée impossible sans `GITHUB_TOKEN`.

---

## 8. Fichiers

- **Modifiés** : `index.html` (cache `style-v260.css?v=261&r=1`, `script.js?v=261&r=1` uniquement), `README.md` (en-tête v261, section v261, note sur la description historique v249). Déjà modifiés par le nettoyage v260 non commité (inclus au commit v261) : `script.js` (libellé des bots factorisé, minuterie de nom de map supprimée, `levels-dev-bar` gérée par `renderLevels`), `style-v260.css` (doublons retirés), `RAPPORT-v260.md`.
- **Créés** : `RAPPORT-v261.md`, `runefall-arena-3d-v261-itch.zip` (408 fichiers), `tests/v261/` (5 captures 844×390 + `simulation-coffres.json`), `backups/v261-avant-20261224-191659/` (`index.html`, `script.js`, `style-v260.css`, `README.md`, `FICHE-ITCH.md`, `RAPPORT-v260.md` avant édition).
- **Inchangés** : `script.js` et `style-v260.css` (contenu v261 identique à celui publié en `260-r2`), `assets/`, `vendor/`, les CSS antérieurs, la visibilité de la page itch.io, la version officielle v256.
