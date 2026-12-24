# Runefall Arena 3D — Rapport v258 (personnages, coffres, 14 maps)

**Statut :** **v258 = build de test** sur la page itch.io protégée par mot de passe (`258-r1`, build `#2858872`). **La version officielle reste la v256**, rien n'a été publié en public. Dépôt GitHub : commit v258 créé en local (dernier commit de la branche) ; poussée distante impossible depuis la VM (voir § 7 et § 8). Preuves : `tests/v258/` (24 captures 844×390) + `runefall-arena-3d-v258-itch.zip`.

**Ce qui change en un paragraphe :** le système d'équipement (armes, armures, chapeaux, inventaire, sets, boutique d'objets, bouton et code développeur) est supprimé. À la place : 25 personnages (skins du Drive) répartis en 5 raretés avec pouvoirs propres, affichés en paper-doll 4 vues (la tenue du skin est toujours visible, rien par-dessus), 3 coffres de skins sans doublon, boutons de pouvoirs avec recharge en horloge, et 14 nouvelles maps 3D jouables en plus de l'arène (15 maps au total).

---

## 1. Suppressions (avec les nombres)

### 1.1 Code et interface supprimés
| Élément supprimé | Avant (v257) | Après (v258) |
|---|---|---|
| Bouton développeur dans les paramètres (`#btn-dev`) | 2 occurrences HTML + 6 `devPanel` + 1 `dev-code` | **0** (vérifié : panneau Réglages = Sensibilité, Aide à la visée, Volume effets, Volume musique, Muet, Qualité graphique, Rejouer le didacticiel ; `devPresent:false`) |
| Déblocage développeur (`devUnlock`, code secret, tout débloquer) | 18 références dans `script.js` | **0** code actif ; seule reste 1 ligne de migration qui efface `devUnlocked` d'une ancienne sauvegarde |
| API de triche (`grantItem`, `equip`, `recycle`, `devUnlock`, `devInfo`) | présents dans `window.__runefall` | **retirés** |
| Système d'équipement (armes, armures, chapeaux) | 189 références `gear*`, 58 `inventory`, 48 `armure`, 19 `chapeau` dans `script.js` ; écran `#inventory` dans `index.html` | écran et logique **supprimés** ; il ne reste que 13/21/4/3 occurrences = commentaires, migration de sauvegarde et objets factices de compatibilité d'animation (`armorPlanes: 0`) |
| Bonus d'ensemble (3 pièces / set complet) et bonus d'équipement par rareté | `allowFullSet`, `maxGearRarity`, sets complets | **retirés** des paliers de difficulté et du calcul des dégâts ; les capacités viennent uniquement du personnage |
| Anciens skins (tenues d'armure, sets d'objets) et skin de base t-shirt noir | ancien catalogue d'objets | **supprimés** ; catalogue remplacé par les 25 personnages du Drive ; `paysan` = seul personnage possédé au départ |
| Champs de sauvegarde obsolètes | `inventory`, `equipped`, `collectedSkins`, `devUnlocked` | supprimés à la migration (profil v5, même clé `runefall.profile.v1`) |
| Scripts de patch jetables | `tools/v258_*.py` (4) | supprimés |
| Captures de travail | `tests/v258/_dbg-*.png` | supprimés |

### 1.2 Fichiers d'assets supprimés : **369 fichiers**
| Dossier / fichiers | Fichiers | Taille | Contenu |
|---|---:|---:|---|
| `assets/drive/armures/` | 90 | 3,8 Mo | 15 armures × 6 vues |
| `assets/drive/skins/` | 90 | 4,2 Mo | 15 anciens skins × 6 vues |
| `assets/equip/` | 63 | 772 Ko | armes, armures, chapeaux (icônes et vues) |
| `assets/drive/v251-delta/` | 97 | 46 Mo | sources brutes v251 (dont 3 textures obsidienne et un zip) |
| `assets/drive/zombies/` | 6 | 196 Ko | ancien skin de zombie |
| `assets/heroes/` | 9 | 164 Ko | anciens portraits de héros |
| `assets/nexus/skins/` | 5 | 1,5 Mo | anciens skins Nexus |
| `assets/nexus/armes/` | 5 | 556 Ko | anciennes armes Nexus |
| `assets/drive/textures/texture-{robe,armure}-obsidienne.webp` + `texture-robes-elements.webp` | 3 | — | textures d'armure/robe (références retirées du code) |
| `assets/ui/menu-inventaire.webp` | 1 | — | icône de l'ancien menu inventaire |
| **Total** | **369** | **~57 Mo** | |

**Conservés** (utilisés par le jeu) : `assets/v258/{skins-cut, decor-cut, textures, zombies-cut, icons}` (runtime), `assets/v258/{skins, decor, maps, planches}` (sources du Drive telles quelles, hors zip itch), `assets/drive/{bonus, decor, decor-cut, decor-map, textures}`, `assets/nexus/decor`, `assets/ui/*`, `assets/rarity/*`, `assets/icons/*`.

---

## 2. 25 personnages par rareté

- **7 communs** (aucun pouvoir) : paysan, marin, mineur, cuisinier, explorateur, pirate, alchimiste — 120 éclats.
- **7 rares** (1 bonus passif) : samouraï, valkyrie, pharaon, chevalier, ninja, gladiateur, druide — 300 éclats.
- **6 épiques** (1 actif + 1 passif) : mage-glace, seigneur-lave, gardien-forêt, sorcière, robot, vampire — 600 éclats.
- **4 légendaires** (2 actifs) : roi (Onde royale 16 s, Bouclier royal 24 s), ange, démon, dragon-céleste — 1200 éclats.
- **1 mythique** : **Faucheur** — 2500 éclats. *Invocation de zombies* (30 s) : 3 zombies faibles rapides qui foncent sur la cible la plus proche ; *Faux céleste* (16 s) : grosse faux qui blesse tous les ennemis devant. `ZOMBIE_SPEED = 16` (contre 5,4 avant), 3 zombies à chaque invocation, 30 s de recharge, durée de vie 22 s.
- **Vitesse des zombies mesurée** : 6,3 unités de jeu en 0,9 s réelles sous Playwright (jeu ralenti ~0,45×) ≈ **16 u/s en jeu** ; cible la plus proche assignée (`targetId` présent sur chaque zombie).
- **Rendu** : paper-doll 4 vues PNG du Drive (`assets/v258/skins-cut/skin-<clé>[-avant|-droite|-arriere|-gauche].png`), `armorPlanes: 0`, aucun objet par-dessus. Les bots utilisent aussi des skins du Drive (rareté ≤ 3).
- **Menu principal** : personnage fixe, de face, ne tourne pas (`heroFixed.rect = 240×240`, `rotated:false`), nom, rareté, ligne de bonus, pouvoirs avec icônes en dessous, gros bouton **JOUER** (194×58).
- **Menu Personnages (collection)** : 25 cartes groupées par rareté (Commun 2/7, Rare 0/7, Épique 0/6, Légendaire 0/4, Mythique 1/1 sur le profil de test), possédés en couleur, non possédés **grisés**, personnage sélectionné en grand (138×138) avec ses pouvoirs et icônes. Achat en éclats : clic sur un personnage non possédé = aperçu gris + prix + bouton **ACHETER** → fenêtre de confirmation (solde avant/après, CONFIRMER / ANNULER) ; jamais en 1 clic. Vérifié : Roi légendaire grisé, 2 pouvoirs, 1200 éclats ; confirmation ; Faucheur acheté → possédé + équipé, 3000 → 500 éclats.

---

## 3. Boutons de pouvoirs et recharge en horloge

- **Disposition** : gros bouton **ATTAQUER** (100×100) + **DASH** + 0/1/2 boutons de pouvoirs (54×54) selon la rareté : commun 0, rare 0 (passif), épique 1, légendaire et mythique 2.
- **Recharge en horloge** : à l'appui `--col = 0deg` (tout gris, `rgba(74,82,94,0.93)`), puis la couleur revient dans le sens des aiguilles (`--col = temps écoulé / recharge × 360deg`) ; à la moitié, `--col = 180deg` → moitié droite colorée, moitié gauche grise ; à la fin `--col = 360deg` + éclat `.cd-ready`.
- **Mesure en jeu** (Faucheur, Faux céleste 16 s, à 7,6 s restantes) : `--col = 189.3deg`, gradient calculé `transparent 0deg → 189.3deg`, gris `189.3deg → 360deg`, classe `cd-wait` ; attaquer après un tir : `--col = 102.0deg`, `cd-wait` ; Invocation de zombies (30 s) : `134.8deg` puis `197.6deg`.
- **Même horloge sur ATTAQUER** après chaque attaque (même `conic-gradient`, même classe).

---

## 4. Coffres = skins, probabilités, sans doublon

- Boutique : **3 coffres seuls**, aucun autre article. Solde de pièces visible (`4880 pièces`), aucune monnaie réelle.
- **Coffre simple 120 pièces** : commun 70 %, rare 25 %, épique 4 %, légendaire 0,9 %, mythique 0,1 %.
- **Coffre royal 300 pièces** : 35 / 40 / 20 / 4,5 / 0,5 %.
- **Coffre légendaire 600 pièces** : 10 / 30 / 40 / 18 / 2 %.
- Probabilités affichées dans chaque carte de coffre (vérifié dans le DOM).
- **Sans doublon** : si la rareté tirée est complète, le tirage glisse sur la rareté au-dessus ; si tout est possédé, le coffre est remboursé en pièces (solde inchangé, aucun doublon). Testé : profil avec les 25 personnages, `openChest('simple')` → `refund:true`, solde 500 → 500.
- **Ouverture** : animation de révélation, skin en grand, nom, rareté en couleur ; le skin obtenu est ajouté au profil, les pièces débitées (test : simple 5000 → 4880 pièces, Marin obtenu, 0 doublon).
- **Simulation `simulateChest(id, 1000)`** (1000 tirages par coffre, profil de départ = `paysan` seul) :

| Coffre | Commun | Rare | Épique | Légendaire | Mythique | Doublons | Série complète (25 possédés) |
|---|---:|---:|---:|---:|---:|---:|---|
| Simple (attendu 70 / 25 / 4 / 0,9 / 0,1) | **70,9 %** | **23,9 %** | **4,4 %** | **0,7 %** | **0,1 %** | **0** | 29 coffres ouverts : 24 skins + 5 remboursés, 25/25 |
| Royal (attendu 35 / 40 / 20 / 4,5 / 0,5) | **35,8 %** | **38,1 %** | **20,5 %** | **5,1 %** | **0,5 %** | **0** | 29 coffres : 24 skins + 5 remboursés, 25/25 |
| Légendaire (attendu 10 / 30 / 40 / 18 / 2) | **8,6 %** | **29,6 %** | **38,7 %** | **20,7 %** | **2,4 %** | **0** | 19 coffres : 14 skins + 5 remboursés, 15/15 (série arrêtée à 5 remboursements) |

'`duplicates = 0` dans les trois cas.

---

## 5. 14 maps supplémentaires (15 avec l'arène)

Moteur data-driven greffé sur le moteur radial existant : grille 100×100 → monde 130×130 (`MS = 1.3`), formes par étage rect / disque / anneau (`alts`), rampes, portails (téléporteurs torus + faisceau), 4 décors `decor-<thème>-*.png` en plans croisés, sols texturés `terrain-<thème>.png` (ExtrudeGeometry épais, transparents quand on est dessous via `registerUpperFadeRoot`), coffre contesté sur socle avec `decor-map-coffre-ferme.webp` + faisceau, brume recentrée sur le coffre, 20 vivants répartis sur les 3 niveaux, spawn sûr, nom affiché en haut à gauche (`Carte : <nom>`).

| # | Clé | Nom affiché | Coffre (x ; z ; étage) | Rampes | Portails | Vivants | Console |
|---:|---|---|---|---:|---:|---:|---|
| 1 | `arene` | Arène des Trois Cimes (map actuelle, code radial inchangé) | 0 ; 0 ; 2 | 4 | 6 | 20 | 0 erreur |
| 2 | `desert` | Désert des dunes | −45,5 ; 45,5 ; 2 | 2 | 1 | 20 | 0 erreur |
| 3 | `volcan` | Volcan de lave | 0 ; 36,4 ; 2 | — | ≥ 1 | 20 | 0 erreur |
| 4 | `glacier` | Glacier | 49,4 ; 0 ; 2 | 6 | 1 | 20 | 0 erreur |
| 5 | `foret` | Forêt ancienne | 39 ; −39 ; 2 | 3 | 2 | 20 | 0 erreur |
| 6 | `iles` | Îles flottantes | 0 ; 49,4 ; 2 | 2 | 3 | 20 | 0 erreur |
| 7 | `marais` | Marais brumeux | 49,4 ; 0 ; 2 | 3 | 1 | 20 | 0 erreur |
| 8 | `cristal` | Caverne de cristal | 0 ; 52 ; 2 | 2 | 2 | 20 | 0 erreur |
| 9 | `observatoire` | Observatoire de nuit étoilée | −26 ; 0 ; 2 | 2 | 1 | 20 | 0 erreur |
| 10 | `automne` | Verger d'automne | −45,5 ; 2,6 ; 2 | 3 | 1 | 20 | 0 erreur |
| 11 | `lagon` | Lagon | 0 ; 32,5 ; 2 | 1 | 2 | 20 | 0 erreur |
| 12 | `ruines` | Ruines antiques | −45,5 ; 45,5 ; 2 | 2 | 1 | 20 | 0 erreur |
| 13 | `champignons` | Champignons géants | 0 ; −49,4 ; 2 | 1 | 3 | 20 | 0 erreur |
| 14 | `orage` | Ciel d'orage | 45,5 ; 45,5 ; 2 | 2 | 1 | 20 | 0 erreur |
| 15 | `ville` | Ville runique | −49,4 ; 0 ; 2 | 4 | 1 | 20 | 0 erreur |

- **Captures** : `tests/v258/map-<clé>.png` pour les 15 maps (844×390, nom affiché en haut à gauche, 0 erreur JS, 0 requête 404).
- **Map au hasard** : 3 lancements successifs sans forcer → `volcan`, `glacier`, `marais` (3 maps différentes, 20 vivants, HUD visible, état `playing`).
- **Dessous traversable et transparence** : 3 parties lancées avec le joueur téléporté à l'étage 0 sous les étages pleins (desert (0 ; 0 ; 0), foret (0 ; 0 ; 0), ville (−13 ; 13 ; 0)) → état `playing`, 20 vivants, 0 erreur, captures `tests/v258/sous-desert.png`, `sous-foret.png`, `sous-ville.png` (les étages au-dessus s'effacent, le dessous reste praticable).
- **Coût de rendu** : 51 à 105 appels de dessin et 14 400 à 18 200 triangles sur les 14 nouvelles maps (arène : 147 appels, 37 117 triangles).
- **Zone sûre** : l'alerte et le marqueur « zone sûre » sont désormais calculés depuis le centre du coffre de la map (plus depuis l'origine de l'arène) ; plus de faux message « Hors zone sûre » sur les nouvelles maps.

---

## 6. Preuves (captures 844×390, `tests/v258/`)

| Fichier | Ce qu'on voit |
|---|---|
| `preuve-01-menu.png` | Menu principal : Faucheur fixe de face (240×240), rareté, bonus, 3 pouvoirs avec icônes en dessous, gros bouton JOUER |
| `preuve-02-collection.png` | Collection par rareté : 25 cartes (22 grisées), groupes Commun/Rare/Épique/Légendaire/Mythique, Roi légendaire grisé en grand avec ses 2 pouvoirs, 1200 éclats + ACHETER |
| `preuve-03-boutique.png` | Boutique : 3 coffres seuls (120 / 300 / 600 pièces), probabilités de chaque coffre, solde 4880 pièces, 3 / 25 personnages |
| `preuve-04-parametres.png` | Réglages sans bouton ni code développeur (Sensibilité, Aide à la visée, Volumes, Muet, Qualité graphique, Rejouer le didacticiel) |
| `preuve-05-faucheur-zombies.png` | Partie Faucheur (Verger d'automne) : toast « Faucheur : 3 zombies rapides invoqués ! », 3 zombies au contact de la cible, bouton Invocation en recharge |
| `preuve-06-recharge-horloge.png` | Partie Faucheur : bouton Faux céleste à mi-recharge (horloge `--col 197.6deg`, moitié droite colorée) + bouton ATTAQUER en cours d'horloge (`--col 107.9deg`) |
| `map-arene.png` … `map-ville.png` (15) | Une capture par map avec le nom affiché en haut à gauche |
| `sous-desert.png`, `sous-foret.png`, `sous-ville.png` | Joueur à l'étage 0 sous les étages pleins (dessous traversable, transparence active) |

**Console** : 0 erreur JS (`window.__errs` vide sur toutes les sessions), 0 requête HTTP ≥ 400 après correction du chemin du coffre (dernier contrôle : `errs: []`, `bad: []`). Testé en Chromium cloud 844×390 ; pas de test sur téléphone physique.

---

## 7. Publication

### itch.io (page protégée par mot de passe, rien en public)
- **Butler** : `hiyod02/runefall-arena-3d:html5`, version **`258-r1`**, build **`#2858872`** (précédent `#2857639`), upload `#21757520` ; paquet `runefall-arena-3d-v258-itch.zip` (388 fichiers, 117,6 Mo, 104,34 Mio de patch).
- Le zip contient uniquement les fichiers utiles à l'exécution : `index.html`, `script.js`, CSS `style*.css` (dont `style-v258.css`), `chargement.webp`, `vendor/three.module.min.js`, `assets/{drive/{bonus,decor,decor-cut,decor-map,textures}, nexus/decor, ui, rarity, icons, v258/{skins-cut,decor-cut,textures,zombies-cut,icons}}`. Les sources brutes du Drive (`assets/v258/{skins,decor,maps,planches}`) restent dans le dossier de travail, pas dans le zip.
- Page non connectée : https://hiyod02.itch.io/runefall-arena-3d → protégée par mot de passe (`game_password_page`), aucun cadre de jeu.

### GitHub
- **Commit local créé** (dernier commit de la branche `freebuff/8d17e34ce4ab95f6c9abeeec`) — « v258 : 25 personnages par rareté, 3 coffres de skins sans doublon, boutons pouvoirs à recharge horloge, 14 nouvelles maps 3D ; suppression du mode développeur et de l'équipement » (827 fichiers changés, 3 586 insertions, 1 690 suppressions), branche locale `freebuff/8d17e34ce4ab95f6c9abeeec`.
- **Poussée distante NON faite** : la VM n'a ni remote configuré ni identifiant git pour https://github.com/Hiyod02/runefall-arena-3d (`could not read Username for 'https://github.com'`). Le dépôt GitHub reste donc à son état antérieur (branche `main` = `8a3c9bb`, inchangée). Pour publier : ajouter un jeton GitHub en secret de projet (`GITHUB_TOKEN` ou `GH_TOKEN`) ou fournir l'accès, puis `git push` depuis ce dossier.

---

## 8. Limites, remarques honnêtes, assets manquants

- **Assets manquants dans le Drive** :
  - **Zombies** : un seul skin de zombie fourni (`zombie-nebuleuse-*`, 6 vues). Aucun skin dédié de zombie « rapide » : les 3 zombies rapides du Faucheur utilisent ce skin fourni (teinté violet par le rendu), aucune forme primitive ni image inventée.
  - **Vues des skins** : le Drive fournit 6 vues par skin (avant/arrière/gauche/droite/dessus/dessous) ; le paper-doll en utilise 4 (avant/droite/arrière/gauche) car les vues dessus/dessous ne sont pas exploitables en sprite debout. Les fichiers restent dans `assets/v258/skins-cut/`.
  - **Coffres** : les visuels de coffres fournis sont `assets/ui/coffre-{bois,argent,or}.webp` (boutique) et `assets/drive/decor-map/decor-map-coffre-{ferme,ouvert}.webp` (coffre de map). Le coffre de map utilise `decor-map-coffre-ferme.webp` (fichier fourni) ; l'ouverture du coffre de map reste l'animation d'effets existante (anneaux + burst), pas un échange de texture fermé → ouvert.
- **Coffre de map** : sur les nouvelles maps, le coffre du sommet est un visuel 3D fixe sur socle avec faisceau ; l'ouverture déclenche les effets et la récompense habituels.
- **Zone sûre** : le cercle de brume est recentré sur le coffre de la map ; les anciens autels (Célérité, Vie) et la relique restent désactivés sur les nouvelles maps (comme prévu par le design), mais leurs annonces textuelles d'arène peuvent encore s'afficher.
- **Boutons de pouvoir** : les icônes viennent de `assets/drive/bonus/*.png` (8 icônes fournies) ; les 16 types de pouvoirs réutilisent ces icônes par famille.
- **Tests** : navigateur cloud Chromium en 844×390 avec temps de jeu ralenti (~0,45×) ; pas de test sur téléphone physique. Les preuves de vitesse des zombies sont des mesures en unités de jeu.
- **GitHub** : le commit v258 existe en local, mais la poussée vers https://github.com/Hiyod02/runefall-arena-3d n'a pas pu être faite : aucun remote ni jeton git n'est disponible dans la VM. Rien n'a été modifié sur GitHub ; fournir un jeton GitHub (secret de projet) permet de pousser ce commit.

---

## 9. Fichiers

- **Modifiés** : `script.js` (data v258, profil v5, paper-doll, pouvoirs + HUD horloge, boutique 3 coffres + révélation, collection 25 personnages, maps, API de test), `index.html` (`style-v258.css`, `script.js?v=258&r=11`, `#touch-actions` pouvoirs, `#menu-hero-img`, `#menu-char-powers`, `#collection-char-powers`, `#chest-reveal`, `#map-name-hud`, plus d'inventaire/dev), `README.md` (en-tête v258).
- **Créés** : `style-v258.css`, `RAPPORT-v258.md`, `runefall-arena-3d-v258-itch.zip`, `tests/v258/` (24 captures), `assets/v258/` (291 fichiers du Drive + cutouts), `assets/rarity/*.webp` (5), `assets/ui/coffre-*.webp`.
- **Supprimés** : 369 fichiers d'assets (tableau § 1.2), `tools/v258_*.py`, `tests/v258/_dbg-*.png`.
- **Sauvegarde avant édition** : `backups/v258-avant-20261224-115851/` (v257).
- **Non touchés** : `vendor/`, `references/`, `archives/`, visibilité de la page itch.io, version officielle v256.
