# Rapport v274 — Runefall Arena 3D : personnages 3D et écran de chargement

- **Date** : 28 décembre 2026
- **Build** : `v274` (`GAME_BUILD = 'v274'`, liens `style.css?v=274&r=2` / `script.js?v=274&r=2`, affichage `Build v274`) — révision publiée `274-r2`
- **Version officielle** : `v256` (inchangée)
- **Base** : v273 (branche `v273`, itch.io `273-r1`, build `#2926090`, commit `5f591d4`)
- **État** : terminé, vérifié et publié en révision `274-r2` (GitHub branche `v274`, itch.io `274-r2`, build `#2934074`) — voir section 10. Révision `274-r1` : builds `#2933702`.

## 1. Ce qui change en v274

### 1.1 Les 25 héros deviennent des modèles 3D en partie

- Chaque héros (joueur et 19 bots) est construit par `buildHeroModel(key)` : tronc commun (bottes, robe conique texturée, ourlet, torse, ceinture, gemme de rareté, épaules, manches, mains, tête, yeux, cou, cheveux, coiffe) + **arme 3D** (`fourche`, `rame`, `pioche`, `louche`, `sabre`, `orbe`, `katana`, `lance`, `crook`, `epee`, `dague`, `baton`, `sceptre`, `royal`, `trident`, `faux`) + **élément signature en vraie géométrie 3D** pour chacun des 25 héros (`applyHeroSignature`).
- Les signatures (25/25) : paysan chapeau de paille + fourche 3 dents ; marin bonnet à pompon + rame ; mineur casque à lampe + pioche ; cuisinier toque + tablier + louche ; explorateur chapeau + sac à dos ; pirate tricorne + sabre + cache-œil ; alchimiste lunettes + fioles + orbe ; samouraï casque à croissant + katana ; valkyrie ailes au casque + lance + cape ; pharaon némès + fausse barbe + sceptre crochet ; chevalier heaume à visière + épée + bouclier ; ninja masque + bandeau + dague ; gladiateur crête rouge + bouclier rond + épée ; druide bois de cerf + cape de feuilles + bâton ; mage de glace couronne d'éclats + éclats d'épaules + bâton ; seigneur de lave cornes + pointes + orbe enflammé ; gardien de la forêt bois de cerf + cape + bâton ; sorcière chapeau pointu + étoiles + bâton à cristal ; robot tête boîte + antennes + visière + cœur ; vampire cape à haut col + broche + orbe de sang + crocs ; roi couronne à pointes + cape royale + sceptre à orbe bleu ; ange auréole + grandes ailes blanches + bâton doré ; démon cornes + ailes + trident + cape déchirée ; dragon céleste ailes + cornes + queue + sceptre à orbe ; faucheur capuche d'ombre + cape déchirée + grande faux céleste.
- **Textures Nexus** : chaque matériau de tissu ou d'arme utilise un recadrage opaque d'une des 20 images `assets/nexus/` (CanvasTexture posée sur fond clair, jamais de trou transparent), teinté par la couleur du héros + 14 % de la couleur de rareté. Les gemmes, l'ourlet et la ceinture portent la couleur de rareté. Les yeux et les gemmes sont en `MeshBasicMaterial`.
- **Aucun sprite ni plan dans un héros** : `THREE.Sprite` = 0 et `PlaneGeometry` = 0 sur les 20 combattants en partie (audit section 4). Le halo « sous l'arène » est un anneau `TorusGeometry` 3D, la lueur d'orbe est une sphère additive, les zombies du Faucheur sont des groupes 3D `zombie3d` (7 maillages chacun).
- **Animations** : marche (bras gauche, pieds), cape, ailes, queue, orbe qui tourne et pulse, gel / maelström qui restaurent la teinte d'origine (`baseColor`).
- **Menu et fiches inchangés** : le menu, la collection et les fiches gardent les illustrations (`assets/v258/skins-cut/skin-<héros>.png`), pas de modèle 3D au menu.
- **Skins des bots** : `botSkinKeyFor` répartit les skins du palier de difficulté avec un hash par identifiant (`id × 2654435761`) au lieu de l'ancien modulo `id × 7 + 3` qui retombait toujours sur le même skin avec 7 communs. Niveau 1 : 19 bots, 5 skins différents (alchimiste 2, explorateur 6, pirate 4, cuisinier 5, mineur 2) ; palier 6 : 15 skins différents sur 20 ; palier 13/15 : 10 sur 10.

### 1.2 Écran de chargement avant le menu, chaque partie et le didacticiel

- `index.html` : nouvel écran `#loading-screen` (kicker, nom du niveau `#loading-level`, barre `#loading-bar`/`#loading-fill`, texte d'étape `#loading-text`, pourcentage `#loading-pct`, bouton `#loading-back`). `style.css` : styles de la barre déterminée, du pourcentage, du mode erreur (`.is-error`) et adaptation 844×390.
- Au démarrage (`bootGame`) : écran « Runefall Arena 3D / Chargement du menu », préchargement des 20 textures Nexus, des 37 images de l'arène (5 terrains + 32 décors), des 18 images d'interface et des sons WebAudio = **75 assets**, puis `fillArenaTextures()` et `init()`.
- Avant chaque partie (`startGame` → `beginMatch`) : écran avec le nom du niveau (`Niveau N / 15` ou `Didacticiel`, titre de la carte), barre et pourcentage ; préchargement des 20 textures Nexus, du terrain et des décors de la carte (ou des 37 images de l'arène), du coffre et des sons ; la partie ne démarre qu'une fois tout prêt (minimum 420 ms). `Loading.hideAfterMin()` masque l'écran puis attend la fin de la transition.
- **Fichier manquant** : `runPreloadTasks` collecte les échecs, `Loading.fail` affiche « CHARGEMENT IMPOSSIBLE », le nom du niveau, la liste des fichiers manquants, « Arrêté » et le bouton « Retour au menu » ; `window.__loadAudit.match.missing` et `window.__loadAudit.missingEver` sont renseignés ; `state` reste `menu`, aucun joueur n'est créé. Le bouton `#loading-back` referme l'écran et rend la main au menu.
- Le rapport de chargement est exposé dans `window.__loadAudit` (`boot`, `match`, `missingEver`, `nexus`).

### 1.3 Allègement des héros 3D (révision 274-r2)

- **Constat** : avec les 20 héros visibles en même temps (mesure section 6.2), chaque héros comptait 47,1 maillages en moyenne (39 à 50) et la scène demandait 1 131 appels de dessin : trop lourd pour un téléphone.
- **Fusion par matériau** : après `applyHeroSignature`, `mergeHeroGroup(root, [robeMesh, footL, footR])` regroupe les maillages fixes enfants directs de la racine par matériau en **un seul maillage** (`mergePartsGeometry` : `BufferGeometry` non indexée avec position, normale et uv, transformation `applyMatrix4` de chaque pièce). Les maillages de l'arme sont fusionnés de la même façon dans le groupe `staff` (`mergeHeroGroup(staff, [gemMesh, orbGlow])`).
- **Bras droit cuit dans le corps** : le bras droit ne bouge jamais (seul le bras gauche balance à la marche) ; `bakeGroupIntoRoot` applique sa matrice à ses pièces (manche + main) et les ajoute à la racine, où elles sont fusionnées avec les autres pièces de même matériau.
- **Pièces gardées séparées** (animation ou géométrie partagée) : la robe (`robeMesh`, géométrie partagée avec les fantômes de dash, ligne 7396), les deux pieds animés (`footL`, `footR`), le bras gauche animé (`armL`), le groupe `staff` (tourne avec la visée), la gemme/orbe et sa lueur (`orb`, `orbGlow` : échelle et opacité animées), la cape, les ailes et la queue (pivots animés), les effets (`groundRing`, `bubble`, `underAura`, `blobShadow`).
- **Résultat** : 29,9 maillages par héros en moyenne (20 à 32), 18,3 maillages portant ombre (avant 35,5), Faucheur 20 maillages (avant 39) ; **appels de dessin 1 131 → 797 (−29,5 %)** avec 20 héros visibles en même temps. Les triangles sont inchangés (4 625 par héros) : l'allègement porte sur les appels de dessin et les maillages, pas sur la géométrie.
- **Contrôle visuel** : `20-heros-apres.png` (20 héros alignés après fusion) et `planche-15-niveaux.png` (15 héros joueurs différents + 3 bots 3D chacun) montrent les coiffes, visages, armes, boucliers, capes, ourlets et textures Nexus complets, sans pièce manquante ni décalage.

## 2. Textures Nexus : 20 fichiers, 15 utilisés, 5 présents non utilisés, 0 manquant

Source : `runefall-v250-images-nexus.zip` (Drive, « Partage de fichier »), 20 webp copiés dans `assets/nexus/` (5 skins, 5 armes, 10 décors).

| Rôle | Fichier Nexus | Utilisé sur |
|---|---|---|
| Skin | `nexus-skin-marche-vent.webp` | paysan, explorateur, alchimiste, druide, gardien-foret |
| Skin | `nexus-skin-veilleur-maree.webp` | marin, pirate, faucheur |
| Skin | `nexus-skin-gardien-braise.webp` | mineur, samourai, gladiateur, seigneur-lave, demon |
| Skin | `nexus-skin-erudit-givre.webp` | cuisinier, valkyrie, pharaon, chevalier, mage-glace, robot, roi, ange |
| Skin | `nexus-skin-ombre-nebuleuse.webp` | ninja, sorciere, vampire, dragon-celeste |
| Arme | `nexus-arme-baton-aster.webp` | paysan, mage-glace, sorciere, roi, ange |
| Arme | `nexus-arme-sceptre-abime.webp` | marin, pirate, ninja, seigneur-lave, vampire, demon, dragon-celeste |
| Arme | `nexus-arme-lance-orage.webp` | mineur, explorateur, samourai, valkyrie, chevalier, gladiateur |
| Arme | `nexus-arme-orbe-aether.webp` | cuisinier, alchimiste, pharaon, robot |
| Arme | `nexus-arme-faux-sylve.webp` | druide, gardien-foret, faucheur |
| Décor | `nexus-decor-rocher-runique.webp` | bouclier du chevalier |
| Décor | `nexus-decor-ruine-arche.webp` | bouclier du gladiateur |
| Décor | `nexus-decor-arbre-luciole.webp` | cape de feuilles du druide |
| Décor | `nexus-decor-ruine-colonne.webp` | cape royale du roi |
| Décor | `nexus-decor-arbre-ancien.webp` | cape sombre du faucheur (teintée pour rester une cape d'ombre) |

**Présents non utilisés sur les personnages (5 décors, chargés quand même dans le préchargement Nexus)** : `nexus-decor-cristal-geant.webp`, `nexus-decor-lanterne-runique.webp`, `nexus-decor-portail-ancien.webp`, `nexus-decor-rocher-mousse.webp`, `nexus-decor-statue-gardien.webp`.

**Manquants : 0.** Les 20 fichiers sont présents dans `assets/nexus/` et dans le staging itch.io. Aucun autre asset n'est manquant (boot : `missing: []`).

## 3. Écran de chargement : preuves relevées

Toutes les captures sont en 844×390. Sauf mention contraire, mesures sur le vrai `index.html?touch=1` (tactile simulé CDP) ou sur la page de test temporaire (copie de `script.js` avec crochet, supprimée après les tests).

| Situation | Capture | Écran de chargement relevé | Fin |
|---|---|---|---|
| Premier lancement (profil vierge) | `chargement-premier-lancement.png` | « Runefall Arena 3D », « Chargement du menu », 12 % puis 18 %, « Textures Nexus — armes / décors » | `boot.done = true`, 75 assets, `missing: []`, 1 357 ms, menu (`menu-open touch-ui`) |
| Menu réel (vrai `index.html`) | — | — | boot 464 ms, 75 assets, `missing: []` |
| Partie niveau 1 (page de test) | `chargement-niveau-1.png` | « NIVEAU 1 / 15 », « Arène des Trois Cimes », barre 27 % → 88 %, « Textures Nexus — décors » | `match.done = true`, 100 %, `missing: []`, 1 946 ms, partie lancée |
| Partie niveau 1 (vrai `index.html`) | `chargement-reel.png` | « NIVEAU 1 / 15 », « Arène des Trois Cimes », 47 %, « Sons (WebAudio) » | `match.done = true`, 100 %, `missing: []`, 1 981 ms, HUD visible, 20 vivants |
| Partie niveau 2 | `chargement-niveau-2.png` | « NIVEAU 2 / 15 », « Désert des dunes », 57 %, « Textures Nexus — décors » | `match.done = true`, 100 %, `missing: []`, 1 618 ms, map `desert`, partie jouable (`niveau-2-desert.png`) |
| Didacticiel (profil vierge, `tutorialDone = false`) | `chargement-didacticiel.png` | « DIDACTICIEL », « Arène des Trois Cimes », 27 % → 81 %, « Terrain et décors de l'arène » | `match.done = true`, 100 %, `missing: []`, 1 929 ms, état `playing`, map `arene`, joueur Paysan 3D |
| **Fichier manquant** (requête `assets/v258/textures/terrain-desert.png` coupée) | `fichier-manquant.png` | « CHARGEMENT IMPOSSIBLE », « Désert des dunes », « Fichier manquant : assets/v258/textures/terrain-desert.png », « Arrêté », bouton « Retour au menu » | `match.done = false`, `match.missing = ["assets/v258/textures/terrain-desert.png"]`, `missingEver` idem, `state = menu`, **aucun joueur créé** |

- **Fichier manquant, suite** : appui sur « Retour au menu » → écran masqué (`is-hidden`), `state = menu`, pas de joueur. Nouvel essai du niveau 2 sans panne → chargement normal (1 618 ms, `missing: []`) et partie `desert` jouable ; `missingEver` garde l'historique du fichier manquant, `match.missing` est remis à zéro pour la nouvelle partie.
- Le boot complet (75 assets) n'a pas échoué pendant ce test : le terrain `terrain-desert.png` (`assets/v258/`) est propre à la carte et n'est chargé qu'au lancement de la partie.
- 0 `console.error`, 0 `console.warn`, 0 exception sur toutes ces séries.

## 4. Personnages 3D en partie : audit et captures

**Audit en partie (niveau 1, 20 combattants vivants, page de test)** :

- 20 / 20 combattants en mode `hero-3d` (0 mauvais), **0 sprite**, **0 plan**, **29,9 maillages** (20 à 32) et 4 625 triangles en moyenne par personnage après allègement (47,1 maillages avant, 39 à 50) ; 18,3 maillages portent une ombre (35,5 avant).
- Joueur Faucheur : **20 maillages** (39 avant), 4 804 triangles, 14 matériaux, 16 maillages portant ombre, 0 sprite, 0 plan ; pièces `robe-conique, torse, tete, epaules, manches, arme:faux, coiffe:reaper, signature:faucheur` ; textures `nexus-skin-veilleur-maree.webp`, `nexus-arme-faux-sylve.webp`, `nexus-decor-arbre-ancien.webp`.
- Didacticiel (Paysan) : 39 maillages et 4 164 triangles relevés avant allègement ; le Paysan reçoit la même fusion par matériau depuis la révision 274-r2.
- Zombies du Faucheur : 3 invoqués, chaque `zombie3d` = `Group` de 7 enfants 3D (capture `zombies-3d.png`) ; modèle inchangé par l'allègement.
- Les 25 héros ont été construits et capturés un par un dans la même partie (galerie `galerie-25-heros.png`, avant allègement), sans erreur ni avertissement ; après allègement, 15 héros joueurs différents + les bots 3D ont été revus sur les 15 niveaux (`planche-15-niveaux.png`) et 20 héros alignés sur `20-heros-apres.png`.

**Captures demandées** (844×390, HUD et guide de visée masqués par le test pour voir le personnage en entier ; caméra de capture `photoZoom`/`photoFaceAngle`, API de test) :

- Faucheur : `faucheur-face.png`, `faucheur-cote.png`, `faucheur-dos.png` — capuche noire, yeux cyan, robe à motifs Nexus, cape déchirée sombre, grande faux à lame verte texturée ; aucune zone vide, aucune feuille sprite ; contour complet de face, de profil et de dos.
- Roi : `roi-face.png`, `roi-cote.png`, `roi-dos.png` — couronne à pointes, robe rouge, cape royale à motif, sceptre à orbe bleu.
- Ange : `ange-face.png`, `ange-cote.png`, `ange-dos.png` — auréole, grandes ailes blanches, bâton doré, robe crème.
- Groupe en partie : `personnages-3d-groupe.png` — Faucheur (Mythique) + alchimiste, explorateur, pirate et cuisinier (bots du niveau 1) alignés dans l'arène, avec d'autres bots visibles sur les terrasses.
- Partie réelle sans crochet : `premiere-seconde-reelle.png` (Faucheur + un bot 3D « Yuna Poussière-d'Étoile » + HUD), `multitouch-partie.png`.

**Défauts visuels corrigés pendant les essais** :

- teinte des tissus trop pastel (mélange linéaire) → 14 % de rareté, plus de blanc ajouté ;
- recadrage de robe recentré sur le tissu et répété en miroir autour du cylindre (plus de couture dans le dos) ;
- faux du Faucheur : matériau `blade` avec recadrage `armeTop` (la lame prenait le fond clair du recadrage général) ;
- cape du Faucheur teintée en sombre avec la texture `arbre-ancien` (elle apparaissait rose clair) ;
- halo « sous l'arène » : `THREE.Sprite` remplacé par un anneau `TorusGeometry` 3D (0 sprite) ;
- l'ancien triangle clair vu de dos dans les essais était le **guide de visée** de l'interface tactile (plan semi-transparent sans test de profondeur), pas un trou du modèle : il est masqué dans les captures de personnage, le modèle est plein de face, de côté et de dos.

## 5. Non-régression

| Contrôle | Résultat |
|---|---|
| 25 héros, raretés | 25 héros : Commun 7, Rare 7, Épique 6, Légendaire 4, Mythique 1 ; libellés officiels Commun / Rare / Épique / Légendaire / Mythique ; libellé proscrit absent de `index.html`, `script.js`, `style.css` et du DOM (0 occurrence) |
| 15 niveaux | `LEVEL_COUNT = 15` ; 15 cartes dans `#levels-grid` (Arène des Trois Cimes … Ville runique) ; captures `panneau-niveaux.png`, partie niveau 2 `niveau-2-desert.png` ; **15 / 15 niveaux relancés en 274-r2 avec un héros différent + 3 bots 3D** : chargement OK, 0 fichier manquant, 20/20 combattants `hero-3d`, 0 sprite, 0 plan, 0 erreur (section 7, `planche-15-niveaux.png`) |
| Menu / fiches | Menu réel : Faucheur Mythique, illustration `assets/v258/skins-cut/skin-faucheur.png` (`menu-v274.png`) ; collection : fiche en illustration + groupes de raretés (`fiche-heros-menu.png`) ; pas de modèle 3D dans le menu |
| Paramètres | « Version officielle v256 · Build v274 » (`parametres-build.png`) |
| Coffres 120 / 300 / 600 | Probabilités inchangées : simple `[70, 25, 4, 0,9, 0,1]`, royal `[35, 40, 20, 4,5, 0,5]`, légendaire `[10, 30, 40, 18, 2]` (somme 100 chacune). Simulation de 30 000 tirages par coffre : simple 70,02 / 24,96 / 3,94 / 0,95 / 0,13 ; royal 35,48 / 39,57 / 20,01 / 4,51 / 0,42 ; légendaire 10,11 / 30,21 / 39,52 / 18,13 / 2,02 |
| Coffres sans doublon + Mythique | Collection neuve : 25 / 25 distincts (simple et royal) et 17 / 17 distincts (légendaire, règle de glissement vers le haut déjà en v273), 0 doublon. Avec tous les héros sauf le Mythique possédés : 500 tirages par coffre donnent tous `faucheur` (rareté 4, Mythique). Tout possédé : remboursement (`refund: true`) |
| Multi-touch réel (vrai `index.html`) | Deux touches simultanées CDP : stick (glissé +22/−30 puis +26/−34) + ATTAQUE maintenu. Bouton ATTAQUE `pressed` pendant l'appui puis relâché, stick déplacé, guide de visée orienté, projectile visible, temps HUD 00:00 → 00:03 (`multitouch-partie.png`) |
| HUD / pause / quitter | HUD complet en partie (`premiere-seconde-reelle.png`) ; appui réel sur Pause → overlay « Pause » ; appui réel sur Quitter → menu (`menu-open`, HUD masqué, pause masquée) |
| Console | 0 `console.error`, 0 `console.warn`, 0 exception JS, 0 promesse rejetée sur toutes les séries (boot frais, menu réel, paramètres, collection, niveaux, niveau 1 réel + multitouch + pause/quitter, niveau 2, fichier manquant, didacticiel, galerie 25 héros, simulation des coffres) ; en 274-r2 : vrai `index.html?touch=1` avec `script.js?v=274&r=2` et `style.css?v=274&r=2` (boot 75 assets, 15 cartes, niveau 1 chargé en 1 996 ms, HUD visible, 0 requête en échec) et les 15 niveaux avec plusieurs héros 3D : 0 erreur |

## 6. Performances (mesurées dans le cloud, pas sur un vrai téléphone)

### 6.1 Jeu normal (mesure v274-r1, avant allègement)

- Contexte : Chromium cloud **sans GPU** (rendu logiciel WebGL), 844×390, qualité **Basse** automatique (tactile : ombres coupées, antialias coupé, ratio de pixels plafonné).
- Niveau 1, 20 combattants vivants, bots actifs : **6,9 à 8,5 images/s** (deux mesures sur 5 s). Le temps logiciel JS est faible : `game` 0,69 ms, `actorVis` 0,22 ms, `envAnim` 0,23 ms, caméra 0,05 ms, HUD 0,06 ms, noms 0,26 ms, repères HUD 0,19 ms, préparation du rendu 3,51 ms ; le reste du temps d'image est le rastériseur logiciel du cloud (aucun GPU).
- Rendu moyen relevé : 187 appels de dessin, 39 612 triangles, 489 géométries, 53 textures. Pointe au premier rendu : 370,5 ms (compilation des shaders).
- 47 maillages par personnage en moyenne à l'époque (39 à 50). Aucun ralentissement du code de jeu mesurable (jeu + acteurs + HUD ≈ 1,8 ms par image), mais **aucune mesure sur un vrai téléphone** : le FPS réel sur mobile n'est pas prouvé ici.

### 6.2 Les 20 héros 3D visibles en même temps (avant / après allègement, 274-r2)

Protocole : niveau 1 (Arène des Trois Cimes), 20 combattants vivants placés en grille devant la caméra, 20 / 20 vérifiés visibles dans le cadre (projection NDC), bots gelés, HUD et guide de visée masqués ; `renderer.info.render.calls` et `triangles` lus sur la dernière image après stabilisation ; FPS = images réelles (`perf.fpsFrames`) ÷ temps écoulé (`performance.now`) sur 4,0 s ; JS = `perf.acc / frames`. Même scène et même disposition avant et après fusion. Captures : `20-heros-avant.png`, `20-heros-apres.png`.

| Mesure (20 héros visibles, 20 / 20) | Avant (274-r1) | Après allègement (274-r2) | Écart |
|---|---|---|---|
| Appels de dessin | 1 131 | **797** | **−29,5 %** |
| Triangles | 151 806 | 152 612 | +0,5 % (géométries inchangées) |
| Images par seconde (cloud sans GPU) | 5,1 i/s (22 images / 4,0 s) | 4,7 i/s (20 images / 4,0 s) | dans le bruit de mesure (±10 %) |
| Temps image JS total | 7,31 ms | 8,01 ms | bruit de mesure |
| dont préparation du rendu | 6,31 ms | 6,78 ms | bruit de mesure |
| Maillages par héros (moyenne, min–max) | 47,1 (39–50) | **29,9 (20–32)** | **−36,5 %** |
| Maillages portant une ombre par héros | 35,5 | **18,3** | **−48,5 %** |
| Matériaux par héros | 18,5 | 18,5 | inchangé |
| Triangles par héros | 4 625 | 4 625 | inchangé |
| Sprites / plans | 0 / 0 | 0 / 0 | — |

- **Coût des 20 héros** : scène sans acteurs (`actorsGroup` masqué, décor, arène, effets et ombres au sol restants) = 332 appels et 62 232 triangles ; les 20 héros ajoutent donc **465 appels et 90 380 triangles**, soit 23,3 appels par héros visible. Contrôle dans une seconde disposition (10 colonnes × 2 rangées) : 793 appels, 152 458 triangles, 20 / 20 visibles, 445 maillages d'acteurs visibles sur 617.
- **Lecture** : le FPS du cloud ne progresse pas (4,7 contre 5,1 i/s) car le rendu logiciel sans GPU est limité par le remplissage des pixels, pas par le nombre d'appels ; l'écart est dans le bruit de mesure. Le gain réel est de **334 appels de dessin en moins** (−29,5 %) et 17,2 maillages en moins par héros (−36,5 %), avec moitié moins de maillages à projeter dans la passe d'ombres sur un appareil où les ombres sont actives. Le nombre de triangles ne baisse pas (aucune simplification de géométrie). **Aucune mesure sur un vrai téléphone avec GPU** : le gain de FPS réel sur mobile reste à confirmer.

## 7. Test des 15 niveaux avec plusieurs héros 3D (274-r2)

Méthode : parties lancées par le vrai `startGame` (écran de chargement puis `beginMatch`) sur les 15 niveaux, profil avec tous les héros et les 15 niveaux débloqués ; **un héros joueur différent par niveau** (15 héros : paysan, marin, mineur, cuisinier, explorateur, pirate, alchimiste, chevalier, druide, mage-glace, sorciere, robot, roi, ange, faucheur) et **3 bots 3D placés près de lui** (4 héros 3D en vue) ; HUD et guide de visée visibles ; capture 844×390 par niveau, assemblées dans `planche-15-niveaux.png` (3 × 5). Page de test temporaire (crochet), supprimée après les tests.

| Niveau | Carte (clé) | Héros joueur | Bots 3D proches | Chargement | Appels de dessin (capture) | Audit 3D | Erreurs / avert. |
|---|---|---|---|---|---|---|---|
| 1 | Arène des Trois Cimes (`arene`) | paysan | alchimiste, explorateur, pirate | 2 111 ms | 341 | 20/20 `hero-3d`, 0 sprite, 0 plan | 0 / 0 |
| 2 | Désert des dunes (`desert`) | marin | alchimiste, explorateur, pirate | 2 059 ms | 169 | 20/20 `hero-3d`, 0 sprite, 0 plan | 0 / 0 |
| 3 | Volcan de lave (`volcan`) | mineur | druide, explorateur, pirate | 1 247 ms | 165 | 20/20 `hero-3d`, 0 sprite, 0 plan | 0 / 0 |
| 4 | Glacier (`glacier`) | cuisinier | druide, explorateur, pirate | 1 143 ms | 286 | 20/20 `hero-3d`, 0 sprite, 0 plan | 0 / 0 |
| 5 | Forêt ancienne (`foret`) | explorateur | druide, pirate, alchimiste | 1 104 ms | 404 | 20/20 `hero-3d`, 0 sprite, 0 plan | 0 / 0 |
| 6 | Îles flottantes (`iles`) | pirate | druide, mage-glace, vampire | 1 637 ms | 365 | 20/20 `hero-3d`, 0 sprite, 0 plan | 0 / 0 |
| 7 | Marais brumeux (`marais`) | alchimiste | druide, mage-glace, vampire | 1 764 ms | 134 | 20/20 `hero-3d`, 0 sprite, 0 plan | 0 / 0 |
| 8 | Caverne de cristal (`cristal`) | chevalier | druide, mage-glace, vampire | 1 073 ms | 138 | 20/20 `hero-3d`, 0 sprite, 0 plan | 0 / 0 |
| 9 | Observatoire de nuit étoilée (`observatoire`) | druide | mage-glace, vampire, explorateur | 1 552 ms | 233 | 20/20 `hero-3d`, 0 sprite, 0 plan | 0 / 0 |
| 10 | Verger d’automne (`automne`) | mage-glace | seigneur-lave, gardien-foret, sorciere | 1 154 ms | 152 | 20/20 `hero-3d`, 0 sprite, 0 plan | 0 / 0 |
| 11 | Lagon (`lagon`) | sorciere | seigneur-lave, gardien-foret, robot | 1 227 ms | 194 | 20/20 `hero-3d`, 0 sprite, 0 plan | 0 / 0 |
| 12 | Ruines antiques (`ruines`) | robot | seigneur-lave, gardien-foret, sorciere | 1 252 ms | 312 | 20/20 `hero-3d`, 0 sprite, 0 plan | 0 / 0 |
| 13 | Champignons géants (`champignons`) | roi | sorciere, robot, dragon-celeste | 1 798 ms | 250 | 20/20 `hero-3d`, 0 sprite, 0 plan | 0 / 0 |
| 14 | Ciel d’orage (`orage`) | ange | sorciere, robot, dragon-celeste | 1 190 ms | 144 | 20/20 `hero-3d`, 0 sprite, 0 plan | 0 / 0 |
| 15 | Ville runique (`ville`) | faucheur | sorciere, robot, dragon-celeste | 974 ms | 158 | 20/20 `hero-3d`, 0 sprite, 0 plan | 0 / 0 |

- **Résultat : 15 / 15 niveaux OK.** Chaque chargement se termine (`match.done = true`, `missing: []`, `missingEver: []`, durée 0,97 à 2,11 s), la carte et le titre affichés correspondent au niveau (`Niveau N / 15`), 20 / 20 combattants sont en `hero-3d` avec 0 sprite, 0 plan et 0 mauvais ; 0 `console.error`, 0 `console.warn`, 0 exception JS sur les 15 niveaux.
- **Affichage** : les 15 captures montrent le terrain et les décors de la carte, le HUD complet (PV, temps, vivants, mini-carte, joystick, DASH, ATTAQUE, pouvoirs, coffre) et 4 héros 3D visibles (joueur + 3 bots) avec coiffes, armes, capes et textures Nexus ; aucune texture manquante ni pièce cassée après l'allègement. Les appels de dessin varient de 134 à 404 selon le décor et le nombre de bots dans le cadre.
- **Vrai build 274-r2** (`index.html?touch=1`, sans crochet, cache désactivé) : `script.js?v=274&r=2` et `style.css?v=274&r=2` répondent 200, boot 75 assets (`missing: []`), 15 cartes dans `#levels-grid`, niveau 1 (« Niveau 1 / 15 », « Arène des Trois Cimes ») chargé en 1 996 ms avec HUD visible, 0 erreur, 0 avertissement, 0 requête en échec.

## 8. Preuves (`tests/v274/`)

- `verifications-v274.json` : agrégat complet (empreintes, chargement, Nexus, audit 3D, bots, non-régression, console, performances, allègement 3D, performances 20 héros, test des 15 niveaux, limites, verdict `OK`).
- Chargement : `chargement-premier-lancement.png`, `chargement-niveau-1.png`, `chargement-reel.png`, `chargement-niveau-2.png`, `chargement-didacticiel.png`, `fichier-manquant.png`.
- Personnages 3D : `faucheur-face.png`, `faucheur-cote.png`, `faucheur-dos.png`, `roi-face.png`, `roi-cote.png`, `roi-dos.png`, `ange-face.png`, `ange-cote.png`, `ange-dos.png`, `personnages-3d-groupe.png`, `galerie-25-heros.png`, `zombies-3d.png`.
- 20 héros visibles en même temps : `20-heros-avant.png`, `20-heros-apres.png`.
- 15 niveaux avec plusieurs héros 3D : `planche-15-niveaux.png` (15 captures 844×390 assemblées).
- Partie réelle tactile : `premiere-seconde.png`, `premiere-seconde-reelle.png`, `multitouch-partie.png`, `niveau-2-desert.png`.
- Menu / fiches : `menu-v274.png`, `fiche-heros-menu.png`, `panneau-niveaux.png`, `parametres-build.png`.

## 9. Limites

- Tests en **tactile simulé** (Chromium cloud, 844×390, événements tactiles CDP), **pas sur un vrai téléphone** ; pas de mesure de FPS sur mobile (rendu logiciel du cloud uniquement).
- **Performances des 20 héros** : mesurées dans le cloud sans GPU ; le FPS (4,7 à 5,1 i/s) n'est pas représentatif d'un téléphone avec GPU. L'allègement réduit les appels de dessin (−29,5 %) et les maillages par héros (−36,5 %) mais pas les triangles (4 625 par héros) ; le gain de FPS réel sur un vrai appareil n'est pas mesuré. Le scénario « 20 héros visibles en même temps » est un cas extrême (tous les combattants dans le cadre, caméra reculée), pas le jeu normal.
- **Test des 15 niveaux** : un lancement de partie par niveau avec 4 héros 3D en vue (joueur + 3 bots), sans rejouer chaque niveau jusqu'à la fin ; l'affichage, le chargement, l'audit 3D et la console ont été contrôlés.
- Les captures de face / côté / dos, la galerie des 25 héros, le gros plan de groupe et les captures des 20 héros / 15 niveaux utilisent la caméra de capture (API de test `photoZoom` / `photoFaceAngle` / `photoCentered`) et masquent parfois HUD et guide de visée ; en jeu réel, la caméra du dessus, le HUD et le guide de visée sont inchangés. La page de test temporaire (`_v274_test.html` / `_v274_test.js`) a été supprimée ; seul le vrai `index.html` + `script.js` fait le build.
- Le didacticiel a été vérifié jusqu'au lancement de la partie (écran « Didacticiel », état `playing`, carte Arène, Paysan 3D) ; il n'a pas été rejoué en entier.
- Pas de nouvelle partie complète jusqu'à l'écran de fin ni de campagne de 8 400 parties ; ces parcours restent couverts par v273.
- Hors demande : la répartition des skins des bots (`botSkinKeyFor`) a été rendue variée (avant, tous les bots du niveau 1 avaient le même skin). Les 5 décors Nexus non utilisés sur les héros restent dans `assets/nexus/` (présents non utilisés, 0 manquant).

## 10. Publication et vérification en ligne

- **Révision 274-r2 (allègement 3D + test des 15 niveaux)** :
  - **GitHub** : commit de code + preuves `b8c7e1c` sur la branche `v274` (« v274-r2 : allègement des héros 3D (fusion des maillages par matériau) et test des 15 niveaux avec plusieurs héros 3D » : `index.html`, `script.js`, `tests/v274/verifications-v274.json` et 3 captures). Vérification par l'API GitHub (`git/ref/heads/v274` → `git/commits/<sha>` → `git/trees/<tree>?recursive=1`) comparée à `git ls-tree -r HEAD` : **483 / 483 blobs identiques, 0 différence** (`truncated: false`). Commit de documentation (ce fichier + `README.md`, aucun changement de code) : vérification après push **483 / 483 blobs identiques, 0 différence**.
  - **itch.io** : `butler push /tmp/itch-v274-stage hiyod02/runefall-arena-3d:html5 --userversion 274-r2` (log `/tmp/butler-push-274-r2.log`) → build `#2934074` (précédent `#2933702` / `274-r1`), canal `html5`, version `274-r2`, **376 fichiers** (0 lien symbolique ; 99,77 % réemployé, 114,90 Kio de patch). Build en ligne téléchargé par `butler fetch hiyod02/runefall-arena-3d:html5 /tmp/itch-v274-fetched-r2` (log `/tmp/butler-fetch-274-r2.log`) et comparé par SHA-256 au staging et aux fichiers locaux : **376 / 376 fichiers identiques, 0 différence** (`index.html`, `script.js`, `style.css`, `chargement.webp`, les 371 fichiers de `assets/` dont les 20 `assets/nexus/` et `vendor/` compris).
  - Rien d'autre n'a été rendu public : seul le build de test `274-r2` a été poussé sur le canal `html5` existant du projet itch.io ; la visibilité de la page n'a pas été modifiée. Le commit de documentation ne touche pas au staging itch.io (build `#2934074` / `274-r2` inchangé).
- **Révision 274-r1 (livraison initiale)** : GitHub commit de code + preuves `2c21593` (479 / 479 blobs identiques), documentation `504ea06` puis correction du compte de blobs `c00d5af` (480 / 480) ; itch.io build `#2933702` / `274-r1`, 376 fichiers, `butler fetch` + SHA-256 : 376 / 376 identiques.
- `tests/v274/verifications-v274.json` a été mis à jour avant la publication 274-r2 ; les empreintes des fichiers publiés sont identiques (vérifié par SHA-256 ci-dessus).
