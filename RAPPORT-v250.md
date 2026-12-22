# Runefall Arena 3D — Rapport v250 (refonte locale, non publiée)

Date : 22 décembre 2026. Version locale **v250** : rien n'a été poussé ni publié. Le dépôt GitHub et la version officielle restent en v249.

## 1. Sauvegarde v249

- Dossier : `sauvegarde-v249-avant-refonte/` (copie complète de la v249 avant toute modification).
- Archive : `runefall-arena-3d-v249-sauvegarde.zip` (2,5 Mo).
- Intégrité vérifiée avant refonte : `sha256sum -c SHA256.txt --quiet` OK.

## 2. Fichiers modifiés / ajoutés

| Fichier | État | Rôle |
|---|---|---|
| `index.html` | modifié | HUD minimal, menu icônes, écran équipement/skins, réglage musique, lien `style-v250.css`, refs cache `v=250` |
| `script.js` | modifié | réglages centraux V250, vitesse/projectiles/recharges, difficulté, kill = niveau 1, cartes, menu, équipement, audio, grimoire, graphismes, API de test |
| `style-v250.css` | ajouté | surcharges v250 (menu, HUD, cartes, Grimoire mobile, équipement/skins) |
| `assets/icons/bonus/*.svg` | ajoutés (13) | 7 icônes de bonus, 3 icônes de stats, 3 icônes de catégories |
| `assets/nexus/A-FOURNIR-NEXUS.md`, `assets/nexus/manifest.json`, dossiers `skins/`, `armes/`, `decor/` | ajoutés | emplacements réservés aux images Nexus (aucune image inventée) |
| `tests/v250/` | ajouté | captures, `verifs.json`, `console.txt` |
| `RAPPORT-v250.md` | ajouté | ce rapport |
| `style.css`, `style-vue.css` | inchangés | — |

## 3. Les 12 points

| # | Point | État | Preuve |
|---|---|---|---|
| 1 | Grimoire mobile : cartes réduites, cercle sans chevauchement, aucune carte tournée, fiche avec vraie icône | **Fait** | 19 nœuds dans le cercle : 0 chevauchement, 0 rotation, 0 hors-cercle en 844×390 et 740×360. Fiche Éclats de glace : icône `assets/icons/eau-vent.webp` 49×49 (affichée), nom, recette Vent+Eau, phrase d'effet, dégâts 6,5, portée 22 m, recharge 1,8 s, obtention Niveau 4. Captures `grimoire-844x390.png`, `grimoire-740x360.png`. |
| 2 | Vitesse : déplacement −30 %, projectiles −40 %, recharges ~0,9–1,2 s (1 élément), plus long en double/triple | **Fait** | Joueur 10,2 → 7,14 ; bots 8,3/8,8/9,2/9,6 → 5,81/6,16/6,44/6,72. Vitesse projectiles ×0,60 (base 34→20,4 ; eau 32→19,2 ; vent 40→24 ; vv 46→27,6). Recharges : base 0,55→1,00 ; feu 0,50→1,00 ; eau 0,55→1,05 ; vent 0,48→0,92 ; doubles 1,45–2,15 ; triples 3,0–5,4. Carte « Recharge réduite −8 % » applique bien le bonus. |
| 3 | Projectiles plus gros selon le nombre d'éléments, exception Vent | **Fait** | Multiplicateurs 1 élément 1,45 (Vent 1,15), 2 éléments 2,05, 3 éléments 2,65. Rayon de collision mesuré après tir réel : 0,609 / 0,483 (Vent) / 0,861 (2 él.) / 1,113 (3 él.) au lieu de 0,42. |
| 4 | Bots répartis par intention dès le départ, coffre du sommet contesté | **Fait** | 19 bots : 5 foncent au sommet, 7 aux terrasses, 7 aux jardins. À 0/10/20/30 s : 7 en bas, 7 au 2e étage, 5 au sommet. À 30 s : 5 bots à moins de 12 m du coffre, coffre en état « contesté » (`paused`). |
| 5 | Kill = niveau 1 minimum même à 0 XP, XP du kill affichée | **Fait** | Test : niveau 0, 0 XP → kill → niveau 1, 5,3 XP, offre Feu/Eau/Vent ; toast « … éliminé ! +180 XP » et HUD « Niv. 1 · 5 / 230 ». |
| 6 | Cartes simplifiées : icône seule aux niveaux 1/4/7 ; bonus = image + nom court + chiffre | **Fait** | Niveau 1 : 3 cartes image seule Feu/Eau/Vent (`.`v250-elem-card`, aucun texte). Niveaux 4 et 7 : même format image seule pour le 2e et 3e élément. Autres niveaux : 7 cartes (poison, corps à corps, +PV max, +dégâts, projectiles rapides, recharge réduite, +vitesse), chacune avec son SVG, un nom court et un chiffre (ex. « Corps à corps +15 % »). |
| 7 | Menu presque que des icônes | **Fait** | Capture `menu-844x390.png` : pseudo + niveau + barre XP à gauche, icônes Grimoire et missions dessous, boutique/collection/récompenses en bas à gauche, 3 icônes équipées au centre, gros JOUER à droite, paramètres + plein écran en haut à droite. Plus de textes explicatifs. |
| 8 | Écrans équipement et skins | **Fait** | Capture `ecran-armes-844x390.png` et `ecran-skins-844x390.png` : une seule catégorie à la fois, liste possédée à gauche, objet équipé en grand à droite, exactement 2 stats avec icônes, pouvoirs (0/1/1/2/2 selon rareté), bandeau unique de bonus d'ensemble en haut ; onglets armes (bas gauche), armures (bas milieu), chapeaux (bas droite). En partie : arme, armure et chapeau ont couleur de rareté + couleur et forme de famille (4 variantes de chapeau, 5 formes d'arme, cape/épaulettes d'armure) en plus de l'apparence du personnage. |
| 9 | HUD minimal | **Fait** | Capture `hud-844x390.png` : petit bandeau central 256×21 px (Vivants, Temps, Niv., barre XP) et vie compacte 101×21 px en haut à gauche ; brume/champignons/etc. masqués. |
| 10 | Musique et sons | **Fait** | Musique d'ambiance WebAudio discrète (nappe + arpège lent) + SFX tir, impact, dash, cristal, montée de niveau, kill, coffre, clics menu. Curseur musique (0–100 %) + mute général dans Paramètres ; test : réglé à 0,55 → label « 55 % », musique `running`, `unlocked`. |
| 11 | Graphismes + emplacements Nexus | **Fait (images Nexus en attente)** | Lumière plus douce (hémi 1,72, soleil 2,38, ombres PCF rayon 4, normalBias 0,035, exposition 1,22) ; 3 lampes + liserés colorés par altitude ; décor enrichi fusionné au décor statique (20 lanternes, 7 arbres stylisés, 3 arches en ruine, 9 rochers moussus, amas de cristaux). Perf mesurée en qualité mobile 844×390 : 256 appels, 52 479 triangles, ombres off, canvas 844×390. 20 emplacements Nexus réservés, listés ci-dessous. |
| 12 | Difficulté niveau 1 + structure à un seul paramètre | **Fait** | `difficultyLevel = 1` pilote tout via `DIFFICULTY_LEVELS[1]` : plafond novice, rareté max 0, aucun ensemble complet, 2 pièces max, PV ×0,70, dégâts ×0,50, cadence ×1,30, XP ×0,75. Contrôle : 19 bots tous `novice`, rareté équipement 0 partout, 0 ensemble complet. Paliers 2–5 seulement prévus dans la table (non construits). |

## 4. Chiffres avant / après

### Déplacement (unités/s)

| | Avant | Après | Variation |
|---|---:|---:|---:|
| Joueur | 10,2 | 7,14 | −30 % |
| Bot novice | 8,3 | 5,81 | −30 % |
| Bot adepte | 8,8 | 6,16 | −30 % |
| Bot champion | 9,2 | 6,44 | −30 % |
| Bot légende | 9,6 | 6,72 | −30 % |

### Projectiles par nombre d'éléments

| Éléments | Multiplicateur de taille | Rayon de collision avant | Rayon après | Vitesse exemple (avant → après) |
|---|---:|---:|---:|---|
| 1 (base/feu/eau) | 1,45 | 0,42 | 0,609 | 34 → 20,4 (eau 32 → 19,2) |
| 1 Vent (exception) | 1,15 | 0,42 | 0,483 | 40 → 24 |
| 2 (ex. ev, vv) | 2,05 | 0,42 | 0,861 | 46 → 27,6 (vv) ; 34 → 20,4 (ev) |
| 3 (ex. eev, vvf) | 2,65 | 0,42 | 1,113 | 38 → 22,8 (eev) ; 46 → 27,6 (vvf) |

### Recharges (s)

| Sort | Avant | Après |
|---|---:|---:|
| Base | 0,55 | 1,00 |
| Feu | 0,50 | 1,00 |
| Eau | 0,55 | 1,05 |
| Vent | 0,48 | 0,92 |
| ff / ee / vv | 0,85 / 0,85 / 0,55 | 1,55 / 1,55 / 1,45 |
| fe / fv / ev | 1,15 / 1,55 / 1,10 | 1,85 / 2,15 / 1,80 |
| fff / eee / vvv | 4,6 / 3,6 / 2,6 | 5,4 / 4,4 / 3,4 |
| ffe / ffv / eef / eev / vvf / vve / fev | 3,4 / 3,8 / 3,6 / 2,2 / 2,8 / 3,2 / 3,4 | 4,2 / 4,6 / 4,4 / 3,0 / 3,6 / 4,0 / 4,2 |

## 5. Tests demandés

- **Esquive à 10 m** : bot base niveau 0 à 10 m (distance moyenne 10,37 m), joueur niveau 0 en déplacement latéral/orbital à vitesse réelle pendant 28 s → **8 tirs de base (20,4 m/s), 0 touche, 100 % esquivés**, 124/124 PV.
- **Visée d'une cible en mouvement** : cible glissant à 5,81 m/s, joueur à 10 m, sort Feu (20,4 m/s), anticipation simple distance/vitesse via `setAimPoint` → **10 touches sur 16 tirs (62,5 %)**. Même API de visée pour souris et stick.
- **Répartition des bots** : voir point 4 (7/7/5 à 30 s, 5 bots autour du coffre, coffre contesté).
- **Kill à 0 XP** : voir point 5 (niveau 0 → niveau 1, offre Feu/Eau/Vent, +180 XP affiché).
- **Console sans erreur** : 0 `pageerror`, 0 `console.error`, 0 avertissement sur tous les parcours (`tests/v250/console.txt`).

## 6. Captures (format téléphone horizontal)

- `tests/v250/grimoire-844x390.png` et `grimoire-740x360.png` — Grimoire entier, cartes à l'endroit, fiche avec icône.
- `tests/v250/menu-844x390.png` — menu simplifié.
- `tests/v250/ecran-armes-844x390.png` — écran armes.
- `tests/v250/ecran-skins-844x390.png` — écran chapeaux/skins (mythique, 2 stats + 2 pouvoirs).
- `tests/v250/hud-844x390.png` — HUD en partie.
- `tests/v250/carte-element-844x390.png` et `carte-bonus-844x390.png` — cartes de niveau (élément seul, bonus classiques).

## 7. Images à fournir par Nexus (20)

Emplacements réservés, aucune image inventée en code. Liste machine : `assets/nexus/manifest.json` ; fiche : `assets/nexus/A-FOURNIR-NEXUS.md`.

**Skins / personnages — 512×768, fond transparent (5)**
- `assets/nexus/skins/nexus-skin-gardien-braise.webp`
- `assets/nexus/skins/nexus-skin-veilleur-maree.webp`
- `assets/nexus/skins/nexus-skin-marche-vent.webp`
- `assets/nexus/skins/nexus-skin-erudit-givre.webp`
- `assets/nexus/skins/nexus-skin-ombre-nebuleuse.webp`

**Armes — 512×512, fond transparent (5)**
- `assets/nexus/armes/nexus-arme-baton-aster.webp`
- `assets/nexus/armes/nexus-arme-sceptre-abime.webp`
- `assets/nexus/armes/nexus-arme-lance-orage.webp`
- `assets/nexus/armes/nexus-arme-orbe-aether.webp`
- `assets/nexus/armes/nexus-arme-faux-sylve.webp`

**Décor (10)**
- `assets/nexus/decor/nexus-decor-arbre-luciole.webp` — 512×768
- `assets/nexus/decor/nexus-decor-arbre-ancien.webp` — 768×1024
- `assets/nexus/decor/nexus-decor-rocher-mousse.webp` — 512×512
- `assets/nexus/decor/nexus-decor-rocher-runique.webp` — 512×512
- `assets/nexus/decor/nexus-decor-ruine-arche.webp` — 1024×512
- `assets/nexus/decor/nexus-decor-ruine-colonne.webp` — 256×768
- `assets/nexus/decor/nexus-decor-lanterne-runique.webp` — 256×512
- `assets/nexus/decor/nexus-decor-portail-ancien.webp` — 512×768
- `assets/nexus/decor/nexus-decor-statue-gardien.webp` — 512×768
- `assets/nexus/decor/nexus-decor-cristal-geant.webp` — 384×512

## 8. Ce qui reste / limites

- Les 20 images Nexus ci-dessus ne sont pas encore fournies : les emplacements et noms sont prêts, le jeu fonctionne sans elles avec les visuels actuels.
- Les niveaux de difficulté 2 à 5 ne sont que des paliers dans `DIFFICULTY_LEVELS` (structure prête, non équilibrés et non activés ; seul `difficultyLevel = 1` est réglé).
- Test d'esquive : 8 tirs sur 28 s (cadence de bot niveau 1 volontairement lente) ; 0 touche.
- Aucune publication ni aucun push : v250 reste locale.
