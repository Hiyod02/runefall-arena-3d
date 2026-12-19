# Runefall Arena 3D — Rapport court v146 (corrections après playtest itch.io)

Date : 18 décembre 2026. Version locale : **v146** (`style.css?v=146`, `script.js?v=146`). Rien n'a été publié (ni GitHub ni itch.io). L'ancien rapport V3 est archivé dans `backups/v145/RAPPORT-FPS.md`.

## 1. Sauvegarde
- `backups/v145/` : copie intacte de la v145 (`index.html`, `style.css`, `script.js`, `README.md`, `vendor/`, `RAPPORT-FPS.md`).
- `runefall-arena-3d-v145-sauvegarde.zip` : archive de la v145 (intacte).
- sha1 de `backups/v145/script.js` : `a55efe0a73656f68e648d4273aa2836552b14bda`.

## 2. Fichiers modifiés
- `index.html`, `style.css`, `script.js` (v146).
- `tests/sim.js` : saut du didacticiel dans le harnais de simulation.
- `README.md` (v146), `RAPPORT-FPS.md` (ce rapport).
- `captures/v146-*.png` (11 captures).
- `runefall-arena-3d-v3.2.zip` : régénéré avec les 5 fichiers v146.
- Non modifiés : les 3 sorts (hors Pluie d'Obsidienne et Forêt Toxique), l'arbre de talents, la collection, l'équilibrage global, `vendor/three.module.min.js`.

## 3. Points corrigés et preuves

1. **Embed / plein écran — corrigé.** `#btn-menu-fullscreen` (menu) et `#btn-fullscreen` (HUD) sont visibles sur PC et téléphone (HUD 40×40 en 1280×720, 34×34 en 844×390). Clic réel testé : menu → plein écran actif, libellé « Quitter », icône 🗗 ; re-clic → sortie, libellé « Activer » ; bouton HUD → actif puis sortie. Menu 640×360 : les 3 cartes affichent nom complet, description et chiffres, aucun texte coupé (`v146-menu-640x360.png`) ; 1280×720 : `v146-menu-1280x720.png`. HUD 844×390 : panneau joueur 220×66 en bas à gauche, panneau haut 229×64, minimap 112×137 à droite, centre libre (`v146-mobile-844x390.png`). Réserve : pas testé dans une vraie iframe itch.io (l'iframe doit autoriser le plein écran).
2. **Portrait téléphone — corrigé.** En 390×844 : `#rotate-device` affiché (display flex, 390×844), texte « Tourne ton téléphone / Runefall Arena 3D se joue à l'horizontale, en paysage. / Le combat est en pause. », état `paused` ; retour en paysage → `playing`. Capture `v146-portrait.png`.
3. **Toasts de zone — corrigé.** Un seul `#zone-toast` (count=1), en haut, court, jamais sur le viseur. 1280×720 : « Terrasses runiques · Alt. 1 » (`v146-altitude-toast.png`). 844×390 : toast y 72–90, sous le panneau HUD (fin y 69) et au-dessus du marqueur cristal (début y 100). Délai anti-répétition 600 ms.
4. **Aide selon l'appareil — corrigé.** Desktop : `.desktop-help` visible, `.mobile-help` masquée (`ui.desktopHelp=true`, `mobileHelp=false`) ; `?touch=1` : l'inverse. Paramètres 640×360 : aide PC seule, aucune barre de défilement visible (`v146-parametres-640x360.png`).
5. **XP et cristaux — corrigé.** Cristaux : halo + faisceau, 6 traînées de 5 cristaux (15 en alt. 0, 15 en alt. 1), aimant de base 3,2 m (+10 %), marqueur `#crystal-marker` (flèche, nombre, distance ; ex. « Cristaux ×3 · 13 m », rotation 135°). Cibles sur 24 parties : niveau 3 médiane **45,5 s** ; niveau 6 médiane **158,9 s** (2:39, n=20) ; niveau 9 médiane **305,3 s** (5:05, n=13, plage 239,6–331,5 s = 4:00–5:32) ; aucun niveau 9 en 86 s. Captures `v146-combat-hud.png`, `v146-altitude-toast.png`.
6. **Bots — corrigé (moyennes).** 24 parties : vivants moyens 19,08 (1 min) → **14,79** (2 min ; min 10, max 18 ; 20/24 ≤16) → 11,04 (3 min) → **8,91** (4 min ; max 12 ; 18/24 ≤10) → 4,36 (5 min). Ciblage : 6 bots autour du joueur pendant 10 s → au plus **2** bots ciblent le joueur (moyenne 1,5) alors que les 6 avaient une cible. Fil des éliminations alimenté (1 ligne à 67 s).
7. **Brume — corrigé.** Spawn (0, 46) soit 12 m de marge avec la brume initiale (rayon 58 m). À 36 s : bandeau « ⚠ BRUME DANS 00:08 · PROCHAIN RAYON 50 M » et HUD « Brume dans 00:08 / Rayon 58 → 50 m » ; pendant le rétrécissement : bandeau « LA BRUME SE REFERME · RAYON 52 → 50 M » et HUD « Rayon 52 → 50 m ». Dégâts : `dps = 2,5 + phase × 2,2`, montée ×0,35 → ×1 sur 8 s ; joueur hors zone : −4,05 PV en 2 s au début du palier 1, badge « Brume · −1,1 PV ». Marqueur `#safe-marker` vers la zone sûre (flèche + distance).
8. **Dégâts reçus — corrigé.** Capture `v146-degats-direction.png` (figée à l'instant de l'impact) : arc rouge au-dessus du viseur du côté du bot (« Bot Tao », à droite), chiffre flottant « Bot Tao −14 », badge « Bot Tao · −14 PV » au-dessus du panneau PV, flash rouge discret en vignette. Libellés : Bot, Brume, Piège, Chute, Pulse, Poison. Bugs corrigés : signe gauche/droite inversé et décalage de position de l'arc.
9. **Caméra et arme — corrigé.** `camera.near = 0,16`, caméra repoussée hors des obstacles/bots ; bâton FPS à l'échelle 0,44, position (0,47 ; −0,40 ; −1,05), lueur 0,55 ; recul et animation de tir conservés. Capture `v146-degats-direction.png` (mur proche à droite, aucun clipping plein écran).
10. **Pluie d'Obsidienne — corrigé.** Deux vagues (8 lances à 0,10–0,35 s, puis 4 relances à 0,6 s sur les positions actuelles), 30 dégâts par bot, rayon 3 m, avertissement au sol conservé. 4 bots figés ×3 essais : **120 dégâts** (30/30/30/30), 4/4 touchés à chaque essai. 4 bots normaux (IA + dash) ×3 essais : **120 dégâts** (30/30/30/30), 4/4 touchés à chaque essai, dashs 4/4/4 (2 dashs dans un essai). Cibles 120–150 et ≥1 bot normal sur 2 touché : atteintes. 24 parties : Lance 3/8 (37,5 %), Gravité 3/8 (37,5 %), Spores 5/8 (62,5 %) → 11 victoires/24 (45,8 %) ; la Lance ne domine pas (à égalité plus basse avec Gravité).
11. **Forêt Toxique — corrigé.** Nuage rayon 9 m, 10 s, dps 9 inchangés ; opacité mesurée 0,03 dans le nuage (0,11 hors nuage dans le code), anneau 0,4 ; champignons géants translucides (matériaux : capuchon 0,30 / pied 0,50, encore réduits sous le joueur) ; plus de flash vert plein écran (`#screen-flash` opacité 0, classe vide). Dégâts conservés : 26 PV en 3,2 s sur 2 bots figés dans le nuage. Capture `v146-foret-toxique.png`.
12. **Didacticiel, Paramètres, nom — corrigé.** K ouvre « Passer le didacticiel ? » (Échap annule ; Entrée ou bouton confirme → nouvelle partie réelle : 20 vivants, didacticiel inactif). Paramètres 640×360 : grille 193/193 px en hauteur, 2 px de débordement horizontal masqué (`overflow-x: hidden`, barres masquées), aucune barre visible. Nom harmonisé : « Runefall Arena 3D » (liste § 5).

## 4. Mesures récapitulatives (24 parties simulées, 3 sorts × 2 ultimes × 4)

| Mesure | Résultat | Cible |
|---|---|---|
| Niveau 3 (médiane) | 45,5 s | 45–60 s ✓ |
| Niveau 6 (médiane) | 158,9 s (2:39), n=20 | 2:30–3:30 ✓ |
| Niveau 9 (médiane) | 305,3 s (5:05), n=13, plage 239,6–331,5 s | 4–6 min ✓ |
| Vivants à 2 min | moyenne 14,79 (max 18 ; 20/24 ≤16) | ≤16 (moyenne ✓) |
| Vivants à 4 min | moyenne 8,91 (max 12 ; 18/24 ≤10) | ≤10 (moyenne ✓) |
| Pluie, 4 bots figés ×3 | 120 dégâts (4/4 touchés) ×3 | 120–150 ✓ |
| Pluie, 4 bots normaux ×3 | 120 dégâts (4/4 touchés), dash 4/4/4 | ≥1/2 touché ✓ |
| Victoires sur 24 parties | 11/24 (45,8 %) — Lance 3/8 (37,5 %), Gravité 3/8 (37,5 %), Spores 5/8 (62,5 %) | Lance ne domine pas ✓ |
| Cumul 120 parties (96 + 24) | Lance 10/40 (25 %), Gravité 15/40 (37,5 %), Spores 15/40 (37,5 %) | — |

- 0 bot niveau 9 avant 3 min, 0 bot descendu ; aucune défaite < 2 min (min 125,1 s, max fin 367,9 s).

## 5. Nom du jeu — où il apparaît
Dans le jeu :
- `index.html` l.7, balise `<title>` : « Runefall Arena 3D — FPS magique »
- `index.html` l.12, `aria-label` du canvas : « Arène de Runefall Arena 3D en vue première personne »
- `index.html` l.115, H1 du menu : « Runefall » + « Arena 3D · Première personne »
- `index.html` l.360, écran portrait : « Runefall Arena 3D se joue à l'horizontale, en paysage. »
- `script.js` l.4, commentaire d'en-tête : « RUNEFALL ARENA 3D »
- `script.js` l.402, clé localStorage : `runefall.profile.v1` (technique ; ne pas renommer sans migration)
- `script.js` l.6055, API de test : `window.__runefall` (technique, hors interface)

Hors interface / local :
- `README.md` l.1 : « Runefall Arena 3D — V3.2 »
- `FICHE-ITCH.md` l.1 et 4 : brouillon itch.io non publié
- `RAPPORT-FPS.md` l.1 (titre de ce rapport)
- Archive locale `runefall-arena-3d-v3.2.zip`, dossier `backups/v145/`, archive `runefall-arena-3d-v145-sauvegarde.zip`
- Dépôt GitHub `Hiyod02/runefall-arena-3d` (externe, non modifié)

Aucune occurrence dans `style.css`.

## 6. Console et performances
- Console : 0 erreur, 0 exception sur tous les parcours testés (menu, partie, tactile, portrait, collection, inventaire, fin, plein écran, forêt).
- PC 1280×720 high : 204 appels de rendu, 39 617 triangles, 231 géométries, 20 programmes, 4 textures ; JS ~6,3 ms/image (rendu 5,7 ms, jeu 0,19 ms, HUD 0,01 ms, marqueurs 0,01 ms).
- Téléphone 844×390 `?touch=1` : qualité mobile (sans AA ni ombres), 336 appels, 56 073 triangles, 208 géométries, 16 programmes, 3 textures ; JS ~7,5 ms/image (rendu 6,9 ms).
- Limite : VM sans GPU (rendu logiciel), i/s observés non représentatifs (4–15 i/s) ; les i/s réels PC/téléphone restent à confirmer sur appareils physiques.

## 7. Captures (dossier `captures/`)
- `v146-menu-640x360.png` — menu petit embed
- `v146-menu-1280x720.png` — menu plein écran
- `v146-portrait.png` — « Tourne ton téléphone » (390×844)
- `v146-combat-hud.png` — combat avec HUD (1280×720)
- `v146-mobile-844x390.png` — HUD tactile (844×390)
- `v146-altitude-toast.png` — changement d'altitude, toast unique
- `v146-degats-direction.png` — dégâts reçus (arc, chiffre, badge, flash)
- `v146-collection.png`, `v146-inventaire.png` — collection / inventaire
- `v146-fin.png` — écran de fin (victoire)
- `v146-parametres-640x360.png` — paramètres sans barres
- `v146-foret-toxique.png` — Forêt Toxique (champignons translucides)

## 8. Reste à faire
- Tester dans la vraie iframe itch.io : le bouton plein écran interne exige que l'iframe autorise le plein écran (option plein écran itch.io / `allowfullscreen`) ; non vérifiable ici.
- Valider les i/s sur PC et téléphone réels (VM sans GPU).
- 24 parties : 11 victoires (45,8 %) contre 30 % sur les 96 historiques ; Spores 5/8 (62,5 %) sur ce lot, Lance 3/8. Cumul 120 parties : Lance 25 %, Gravité 37,5 %, Spores 37,5 %. Échantillon à confirmer sur un plus grand lot et en parties humaines ; aucun autre sort retouché.
- Vivants : les moyennes atteignent les cibles, mais 4/24 parties dépassent 16 vivants à 2 min (max 18) et 6/24 dépassent 10 à 4 min (max 12). Si la cible doit être respectée sur chaque partie, renforcer encore les combats bot/bot précoces.
- Niveau 3 : médiane 45,5 s, en bas de la cible 45–60 s ; à surveiller avec des joueurs humains.
- Choisir le nom final de la page (liste § 5), puis renommer si besoin README, FICHE-ITCH, archive et dépôt.
- Rien n'est publié : GitHub et itch.io restent inchangés jusqu'à ton accord.

## 9. Mise à jour — iframe locale 640×360 et 96 parties (18 décembre 2026)

### Iframe locale 640×360 avec `allowfullscreen`
- Page de test ajoutée : `tests/iframe-640x360.html` (iframe `../index.html?v=146`, 640×360, `allowfullscreen`).
- iframe mesurée 640×360 (642×362 avec bordure), `allowFullscreen = true`. Menu dans l'iframe : 3 cartes complètes (Lance d'Obsidienne, Brume de Spores, Orbe de Gravité), aucune coupée, zone 640×360 sans défilement.
- Clic réel sur `#btn-menu-fullscreen` : `document.fullscreenElement` du parent = `IFRAME#game-frame`, iframe 900×600 (tout l'écran de test), `ui.fullscreen = true`, libellé « Quitter » ; re-clic → sortie, libellé « Activer ». Capture `captures/v146-iframe-fullscreen.png`.
- Clic réel sur `#btn-fullscreen` du HUD (34×34 à 48,6) : plein écran actif (iframe 900×600), icône 🗗 ; re-clic → sortie, icône ⛶. Capture `captures/v146-iframe-hud-fullscreen.png`.
- Console : 0 erreur, 0 requête en échec après ajout du favicon vide sur la page de test.

### 96 parties simulées (3 sorts × 2 ultimes × 16, harnais `tests/sim.js`)
| Mesure | Résultat |
|---|---|
| Victoires | **35/96 (36,5 %)** — Lance 13/32 (40,6 %), Spores 9/32 (28,1 %), Gravité 13/32 (40,6 %) |
| IC 95 % (Wilson) | Lance 25,5–57,7 % · Spores 15,6–45,4 % · Gravité 25,5–57,7 % |
| Par ultime | Pluie 3/16 (18,8 %) · Lame du Vide 10/16 (62,5 %) · Forêt Toxique 4/16 (25 %) · Épidémie 5/16 (31,3 %) · Trou d'Aether 5/16 (31,3 %) · Nova 8/16 (50 %) |
| Cumul 120 parties (24 précédentes + 96) | Lance 16/40 (40 %), Spores 14/40 (35 %), Gravité 16/40 (40 %) |
| Niveau 3 | médiane 45,3 s (P25 37,9 · P75 52,1 ; n=96) |
| Niveau 6 | médiane 155,3 s = 2:35 (P25 133,8 · P75 197,9 ; n=86) |
| Niveau 9 | médiane 296,7 s = 4:57 (P25 272,3 · P75 318,6 ; n=49 ; plage 218,2–352,4 s) ; 0 avant 86 s ; 4 avant 4 min ; 45 entre 4 et 6 min |
| Vivants moyens | 18,85 (1 min) · 13,16 (2 min) · 9,36 (3 min) · 7,05 (4 min) · 2,80 (5 min) |
| Vivants à 2 min | 88/96 ≤16 (max 19) |
| Vivants à 4 min | 87/96 ≤10 (max 12) |
| Autres | 0 bot niveau 9 avant 3 min, 0 bot descendu, 2 défaites < 2 min (109,8 s et 113,8 s), victoires 286,9–388,3 s, ultimes lancés 1,06 en moyenne |

- **Conclusion** : les 62,5 % de Spores sur le lot de 24 étaient un accident d'échantillon. Sur 96 parties, Spores est le plus bas (28,1 %) ; Lance et Gravité sont à égalité (40,6 %), avec des intervalles de confiance qui se recoupent largement. Aucun sort ne domine.
- À noter : Lance passe de 22 % (ancien cumul de 96) à 40,6 % sur ce lot, et le taux de victoire global de 30 % à 36,5 % ; sur les 120 parties du code v146 : 40 / 35 / 40 %. Écart à confirmer sur un plus grand lot ou en parties humaines ; aucun réglage supplémentaire n'a été fait.

## 10. Mise à jour — deuxième lot de 96 parties (18 décembre 2026)

Même harnais, mêmes réglages, aucun code modifié. 3 sorts × 2 ultimes × 16 = 96 nouvelles parties.

| Mesure | Deuxième lot (96) | Cumul 2 lots (192) | Cumul 3 lots (216, avec le lot de 24) |
|---|---|---|---|
| Victoires | **37/96 (38,5 %)** | 72/192 (37,5 %) | 83/216 (38,4 %) |
| Lance | **13/32 (40,6 %)** — IC 95 % 25,5–57,7 | 26/64 (40,6 %) — IC 29,5–52,9 | 29/72 (40,3 %) |
| Spores | 13/32 (40,6 %) — IC 25,5–57,7 | 22/64 (34,4 %) | 27/72 (37,5 %) |
| Gravité | 11/32 (34,4 %) — IC 20,4–51,7 | 24/64 (37,5 %) | 27/72 (37,5 %) |
| Niveau 3 (médiane) | 43,5 s (P25 33,8 · P75 54 ; 54/96 < 45 s) | — | — |
| Niveau 6 (médiane) | 157,6 s = 2:38 (n=88) | — | — |
| Niveau 9 (médiane) | 303,2 s = 5:03 (n=50 ; plage 235,7–354 s) | — | — |
| Vivants moyens 2 / 4 min | 13,38 / 7,45 (89/96 ≤16 ; 82/96 ≤10) | — | — |
| Autres | 0 bot niveau 9 avant 3 min, 0 bot descendu, 0 défaite < 2 min (min 124,6 s), victoires 282,4–392,9 s | — | — |

- **Lance à 40,6 % confirmé** : 13/32 sur ce deuxième lot, exactement comme le premier (26/64 = 40,6 % sur 192 parties). Les trois sorts restent proches (Lance 40,6 %, Gravité 37,5 %, Spores 34,4 % sur 192) avec des intervalles de confiance recoupés : aucun sort ne domine.
- **Niveau 9 avant 4 min** : 3 cas sur 96 dans ce lot (235,7 s · 236,1 s · 238,6 s, soit 3:56–3:59), tous avec Gravité (2 Trou d'Aether, 1 Nova), tous au niveau 9 atteint à l'altitude 1 avec 2–3 éliminations (1 victoire, 2 défaites). Avec le lot précédent : 7 cas sur 99 montées au niveau 9 (7 %), tous entre 218,2 s (3:38) et 238,6 s (3:59), aucun avant 3:38, aucun avant 86 s, aucun bot niveau 9 avant 3 min. Ce sont des fins de partie anticipées de peu, pas une régression du rythme.
- Niveau 3 : médiane 43,5 s sur ce lot, légèrement sous la borne 45 s (médiane 45,3 s au lot précédent) ; à surveiller.

## 11. Ajustement de la courbe d'XP et troisième lot de 96 parties (18 décembre 2026)

- **Changement** : `XP_TABLE` dans `script.js` passe de `[0, 100, 150, 165, 250, 420, 560, 660, 760, 900, 1000, 1100]` à `[0, 115, 175, 165, 250, 420, 560, 660, 760, 900, 1000, 1100]`. Seuls les seuils 1→2 (100→115) et 2→3 (150→175) augmentent, soit +40 XP cumulés pour le niveau 3 (250→290, +16 %). Les paliers suivants de la courbe, les sorts, les talents, la collection et les cristaux sont inchangés. **Correction : les bots ne sont pas inchangés** — ils utilisent la même table via `gainXp` (gain ×0,62) ; voir § 12 pour l'effet mesuré.
- **But** : ramener la médiane du niveau 3 d'environ 43,5 s à environ 50 s, sans décaler les niveaux 6 et 9.

| Mesure | Troisième lot (96, nouvelle courbe) | Cible |
|---|---|---|
| Victoires | **40/96 (41,7 %)** | — |
| Niveau 3 (médiane) | **49,2 s** (P25 42,8 · P75 59 ; n=95 ; 35 < 45 s, 37 dans 45–60 s, 23 > 60 s) | ~50 s (45–60 s) |
| Niveau 6 (médiane) | **172,2 s = 2:52** (P25 149,4 · P75 270 ; n=87 ; 35/87 dans 150–210 s) | 2:30–3:30 |
| Niveau 9 (médiane) | **307,9 s = 5:08** (P25 284,4 · P75 322 ; n=49 ; 48/49 dans 240–360 s, 0 > 360 s, 0 < 86 s) | 4–6 min |
| Lance | 12/32 (37,5 %) — IC 95 % 22,9–54,7 | — |
| Spores | 17/32 (53,1 %) — IC 36,4–69,1 | — |
| Gravité | 11/32 (34,4 %) — IC 20,4–51,7 | — |
| Par ultime | Pluie 3/16 · Lame du Vide 9/16 · Forêt Toxique 9/16 · Épidémie 8/16 · Trou d'Aether 6/16 · Nova 5/16 | — |
| Niveau 3 par sort (médiane) | Lance 49,3 s · Spores 48,8 s · Gravité 48,2 s | — |
| Vivants moyens 2 / 4 min | 13,53 / 7,16 (89/96 ≤16, max 19 ; 86/96 ≤10, max 15) | ≤16 / ≤10 |
| Autres | 0 bot niveau 9 avant 3 min, 0 bot descendu, aucune défaite < 2 min (min 128,9 s), victoires 292,5–390 s, niveau max 12 | — |

- **Niveau 3** : médiane 49,2 s, dans la cible (~50 s, plage 45–60 s) ; 1 partie sur 96 (Lance/Pluie) meurt à 153,7 s sans avoir atteint le niveau 3 (niveau 2).
- **Niveau 6** : médiane 172,2 s (2:52) dans la cible 2:30–3:30, mais la dispersion est large (P75 270 s ; 30/87 au-dessus de 3:30, 22/87 sous 2:30), sans autre changement de code que +40 XP au niveau 3.
- **Niveau 9** : médiane 307,9 s (5:08), 48/49 montées dans 4–6 min ; 1 seul cas avant 4 min (214 s = 3:34, Gravité/Nova, altitude 1, 5 éliminations, défaite à 294 s).
- **Équilibre des sorts** : sur ce lot, Spores est en tête (53,1 %) devant Lance (37,5 %) et Gravité (34,4 %), avec des intervalles de confiance qui se recoupent ; aucun sort ne domine de façon significative. En cumulé sur les 312 parties v146 (4 lots, dont 216 sur l'ancienne courbe) : Lance 41/104 (39,4 %), Spores 44/104 (42,3 %), Gravité 38/104 (36,5 %).

## 12. Effet du seuil d'XP sur les bots et quatrième lot de 96 parties (18 décembre 2026)

- **Correction** : le commentaire de `XP_TABLE` dans `script.js` et le § 11 disent maintenant explicitement que les bots utilisent la même table via `gainXp` (gain ×0,62). Les seuils 1→2 et 2→3 ne les laissent donc pas inchangés.
- **Ce qui change pour les bots** : en XP brut, il faut 100/0,62 = 161,3 → 115/0,62 = 185,5 XP pour le niveau 2 (+15 %) et 150/0,62 = 241,9 → 175/0,62 = 282,3 XP pour le 2→3 (+16,7 %), soit 403,2 → 467,7 XP cumulés du niveau 1 au niveau 3 (+16 %).
- **Bots concernés** : les 19 bots démarrent aux niveaux 1 à 8 (15,8 % niveau 1, 15,8 % niveau 2, 68,4 % niveau ≥3). Seuls ceux qui commencent aux niveaux 1 et 2 (31,6 %) passent par les seuils modifiés ; les bots niveau ≥3 n'ont pas à repasser ces paliers. Pour les bots niveau 1–2, le niveau 3 (déclencheur de la montée à l'altitude 1) demande donc ~16 % d'XP en plus, ce qui peut le retarder légèrement.
- **Mesure A/B** : 48 parties sur l'ancienne courbe (912 bots) et 96 parties sur la nouvelle courbe (1 824 bots), même harnais, même répartition des sorts. Résultats : niveau final moyen des bots 5,01 → 4,92 ; gains de niveau moyens par bot 0,64 → 0,55 ; part de bots restés à l'altitude 0 en fin de partie 2,4 % → 1,5 % ; bots de base ≥3 montés à l'étage supérieur 100 % → 100 %.
- **Temps de niveau des cohortes** (médianes, échantillons différents donc bruités) : base 1 → niveau 2 : 109,7 s → 103,7 s ; base 1 → niveau 3 : 179,3 s → 186,8 s ; base 2 → niveau 3 : 135,5 s → 123,2 s. Pas de décalage systématique visible ; la baisse des gains moyens (−0,09 niveau par bot) est le signal le plus net.
- **Cadence des bots** : vivants moyens à 1 / 2 / 3 / 4 / 5 min : 18,92 / 13,33 / 9,51 / 7,26 / 4,03 (ancienne courbe) contre 18,78 / 13,41 / 10,05 / 7,40 / 4,16 (nouvelle courbe) ; 0 bot niveau 9 avant 3 min, 0 bot descendu dans les deux cas. L'effet sur les parties est faible.

**Quatrième lot (96 parties, nouvelle courbe)**

| Mesure | Quatrième lot (96) | Nouvelle courbe cumulée (192) | Toutes parties v146 (408) |
|---|---|---|---|
| Victoires | **35/96 (36,5 %)** | 75/192 (39,1 %) | 158/408 (38,7 %) |
| Lance | 12/32 (37,5 %) — IC 22,9–54,7 | 24/64 (37,5 %) — IC 26,7–49,7 | 53/136 (39,0 %) |
| Spores | 10/32 (31,3 %) — IC 18,0–48,6 | 27/64 (42,2 %) — IC 30,9–54,4 | 54/136 (39,7 %) |
| Gravité | 13/32 (40,6 %) — IC 25,5–57,7 | 24/64 (37,5 %) — IC 26,7–49,7 | 51/136 (37,5 %) |
| Par ultime | Pluie 7/16 · Lame du Vide 5/16 · Forêt Toxique 6/16 · Épidémie 4/16 · Trou d'Aether 9/16 · Nova 4/16 | — | — |
| Niveau 3 (médiane) | **53,5 s** (P25 43,9 · P75 65,3 ; 26 < 45 s, 38 dans 45–60 s, 32 > 60 s) | 49,2 s puis 53,5 s (75/191 montées dans 45–60 s) | — |
| Niveau 6 (médiane) | **156,1 s = 2:36** (P25 140,3 · P75 202,5 ; n=80 ; 27/80 dans 150–210 s ; max 288,9 s) | — | — |
| Niveau 9 (médiane) | **296,8 s = 4:57** (P25 277,9 · P75 307,9 ; n=42 ; 37/42 dans 240–360 s, 5 < 240 s, 0 < 86 s, 0 > 360 s ; plage 220,8–335,9 s) | — | — |
| Vivants moyens 2 / 4 min | 13,41 / 7,40 (87/96 ≤16, max 17 ; 83/96 ≤10, max 12) | — | — |
| Autres | 0 bot niveau 9 avant 3 min, 0 bot descendu, 3 défaites < 2 min (110,3 · 116,1 · 118,5 s), victoires 281,1–390,4 s, niveau max 12 | — | — |

- **Équilibre des sorts** : sur les 192 parties de la nouvelle courbe, Lance 37,5 %, Spores 42,2 %, Gravité 37,5 % (intervalles de confiance recoupés) ; sur les 96 de ce lot, Gravité est en tête (40,6 %) et Spores en retrait (31,3 %), inverse du lot précédent. Aucun sort ne domine. Cumul des 408 parties v146 : 39,0 / 39,7 / 37,5 %.
- **Niveaux** : niveau 3 à 53,5 s (49,2 s au lot précédent ; les deux lots restent dans la plage 45–60 s) ; niveau 6 à 2:36 dans la cible 2:30–3:30 ; niveau 9 à 4:57 avec 5 cas avant 4 min (220,8 · 221,9 · 223,4 · 231,5 · 239,2 s), tous avec Gravité (3 Trou d'Aether, 2 Nova), à l'altitude 1, 1–3 éliminations (3 victoires, 2 défaites), aucun avant 3:41 et aucun avant 86 s.
- 0 erreur console pendant les 96 parties.

## 13. Montée des bots niveau 1–2 à l'altitude 1 et cadence (18 décembre 2026)

Mesure instrumentée : 48 parties par courbe (ancienne puis nouvelle), même répartition des sorts, suivi de chaque bot niveaux 1–2 (288 bots par courbe, tous partis à l'altitude 0) : heure de première arrivée à l'altitude 1, heure des niveaux 2 et 3, et cadence des parties.

| Mesure | Ancienne courbe | Nouvelle courbe |
|---|---|---|
| Bots base 1 : niveau 3 (médiane) | 175,0 s (n=53) | 168,3 s (n=46) |
| Bots base 2 : niveau 3 (médiane) | 116,9 s (n=81) | **136,3 s** (n=85) |
| Bots base 1 : montée altitude 1 (médiane) | 68,1 s | 65,0 s |
| Bots base 2 : montée altitude 1 (médiane) | 64,5 s | 62,5 s |
| Bots base 1–2 : montés à l'altitude 1 | 94,1 % (271/288) | 97,2 % (280/288) |
| … dont montés à 60 / 90 / 120 / 150 s | 41,7 / 63,5 / 88,9 / 94,1 % | 43,1 / 66,0 / 93,1 / 97,2 % |
| … jamais montés (morts à l'altitude 0) | 17 | 8 |
| Bots base 1–2 à l'altitude 2 en fin de partie | 54,2 % | 58,3 % |
| Victoires | 19/48 (39,6 %) | 19/48 (39,6 %) |
| Vivants moyens 1 / 2 / 3 / 4 / 5 min | 18,77 / 13,19 / 9,58 / 7,15 / 2,56 | 18,65 / 13,60 / 9,63 / 7,38 / 2,63 |
| Durée min / max ; victoires min–max | 152,9 / 391,4 s ; 282,3–371,2 s | 120,5 / 396,1 s ; 286,4–396,1 s |
| Bots niveau 9 avant 3 min ; bots descendus | 0 ; 0 | 0 ; 0 |

- **Constat** : le seuil retarde bien le niveau 3 des bots de base 2 (+19,4 s de médiane, cohérent avec +16,7 % d'XP), mais **pas leur montée à l'altitude 1** (médiane 64,5 → 62,5 s ; 97,2 % montent contre 94,1 %). La raison : la montée n'attend pas le niveau 3 — la plupart des bots niveaux 1–2 quittent l'altitude 0 avant, par un portail ou une rampe croisés en se déplaçant, ou en paniquant au niveau 2 ; et vers 139 s la brume (`mist.current < 41`) force de toute façon la montée. Le niveau 3 des bots de base 1 ne se retarde pas de façon nette dans cet échantillon.
- **Cadence** : aucune différence utile — mêmes victoires (19/48), vivants moyens à 2 et 4 min à ±0,4 bot (13,19/7,15 contre 13,60/7,38), durées de victoire qui se recoupent, aucun bot niveau 9 avant 3 min. Ces chiffres confirment les lots précédents (13,33/7,26 contre 13,41/7,40).
- **Décision** : aucun ajustement n'est proposé. Les seuils d'XP restent tels quels ; un correctif sur les bots serait sans effet mesurable sur leur montée ou la cadence.

## 14. Correctifs n°2 — v147 (18 décembre 2026)

Sauvegarde v146 intacte avant modification : `backups/v146/` et `runefall-arena-3d-v146-sauvegarde.zip` (sha1 `script.js` `3afab858dc154002b670af8721eb9418308e392a`). Version v147 : `index.html`, `style.css`, `script.js` (requêtes `?v=147`). Aucune publication.

### 1. XP et cristaux
- **Vérification du bug** : le ramassage fonctionne (XP gagnée à ~1 m ; un cristal placé à 3,1 m était aimanté et collecté, rien à 4,9 m car rayon 3,2 m). Pas de bug d'altitude côté ramassage (le marqueur filtrait déjà `p.alt === player.alt`). Causes réelles : rayon 3,2 m trop court face à un marqueur qui pointe un groupe à ~5 m, cristaux parfois pris par les bots, et aucun repère pour les cristaux d'un autre étage.
- **Corrections** : aimantation joueur 5,4 m (vitesse 18 m/s) ; cristal `OctahedronGeometry(0,62)`, taille 1,0–1,35, halo 0,95 (opacité 0,22), faisceau 0,30, émission 1,05 ; 5 cristaux garantis autour du spawn (7 cristaux à moins de 12 m du départ) sans changer le total `CRYSTAL_TARGET` ; marqueur avec flèche ▲ « monter » / ▼ « descendre » et direction vers la rampe ou le portail quand les cristaux sont à un autre étage.
- **Courbe joueur** : `xpNeedFor` n'abaissant que les seuils du joueur : 1→2 = 90 XP (au lieu de 115) et 2→3 = 200 XP (au lieu de 175). Cumul niveau 3 = 290 XP, identique à la v146 ; niveaux 4 à 12 inchangés. Les bots gardent `XP_TABLE` inchangée (seuils bots non modifiés).
- **Vérifications** : cristal placé à 5,0 m aimanté et collecté (XP 10,1) ; flèche ▼ affichée à l'altitude 2 sans cristal local (« Cristaux ×5 · descendre · 39 m »), flèche ▲ à l'altitude 0 (« Cristaux ×3 · monter · 42 m »).

### 2. Caméra
- **Cause reproduite** : la falaise du niveau 1 va jusqu'à r = 35,4 alors que `moveEntity` laissait le joueur à r = 35,15 (œil dans la roche, capture toute violette) ; même écart à l'altitude 1 (21,5 contre 21,15).
- **Corrections** : `CLIFF_RMIN = [36,3 ; 22,4 ; 0]` pour le joueur, les cristaux/apparitions et les chutes ; caméra repoussée hors roche et hors obstacles (2 passes) ; déblocage du joueur coincé dans une falaise ou un obstacle, avec glissement perpendiculaire dans un coin entre deux obstacles.
- **Vérifications** : téléportation à (30 ; 19,5) dans la falaise → joueur repoussé à r = 36,3, caméra hors roche ; téléportation au centre d'un arbre → joueur poussé hors des deux obstacles voisins (distances 2,00 m ≥ 1,95 m et 4,47 m ≥ 2,30 m), puis déplacement sans blocage. Capture : `captures/v147-camera-mur.png`.

### 3. Dégâts reçus lisibles
- **Corrections** : source des bots avec leur sort (« Bot Nina · Lance », « Poison · Milo · Spores »), arc rouge directionnel maintenu 1,2 s, chiffres flottants côté ennemis (`dmg-num enemy`, ✦ pour les coups critiques, limités par cible), tueur conservé sur l'écran de fin (« Éliminé par Vesper Couronne-des-Cimes (Spores). »).
- **Vérifications** : coup de Bot Nina · Lance → `arcs = 1`, `flash = true`, chiffre « Bot Nina · Lance −1,9 », HUD « Bot Nina · Lance · −1,9 PV » ; libellés Brume, Piège, Chute, Pulse testés ; dégâts infligés à un bot → chiffre « 15 » au-dessus de la cible. Capture : `captures/v147-degats-direction.png` (Bot Gaspard · Spores, arc rouge en bas, chiffre et badge).

### 4. Début de partie moins punitif
- **Corrections** : protection de spawn 4 s ; dégâts des bots au joueur multipliés par 0,5 → 1,0 sur la première minute ; pendant les 60 premières secondes, portée d'acquisition sur le joueur réduite à 72 %, un seul bot maximum cible le joueur et les bots préfèrent les autres bots (72 %). Les duels bots↔bots (`bvb`) et les seuils d'XP des bots sont inchangés.
- **Vérifications** : joueur immobile au spawn — 135/135 PV à 30 s et 44 s, 131/135 à 53 s (premier rétrécissement : rayon 58 → 50 m, petit poison), 94/135 à 1 min 00 et à 1 min 11, **pas de dégât de brume ni de mort à 1 min 11** (`mist.current = 50`, joueur à r = 46, `mistT = 0`). La mort par brume n'arrive qu'au deuxième rétrécissement (rayon 43 m à 90–98 s), vers 120 s pour un joueur resté immobile hors zone.

### 5. Vérifications
- **Panneau personnage** : présent et visible en 1280×720 et 844×390 ; il était masqué en 640×360 par la règle `@media (max-width:760px) and (max-height:460px)` (`display:none`), ce qui explique son absence dans l'embed. Réaffiché en version compacte (112×171 px : Pip, éclats, record, équipement) sans défilement ni débordement en 640×360. Captures : `v147-menu-1280x720.png`, `v147-menu-640x360.png`.
- **Plein écran (vrais clics)** : clic souris sur le bouton du menu → plein écran actif (`document.fullscreenElement`), libellé « Quitter » ; re-clic → sortie, libellé « Activer ». Clic souris sur le bouton du HUD en partie → plein écran actif, icône 🗗 ; re-clic → sortie. Testé dans le navigateur de préversion en 1280×720.
- **Brume** : voir § 4 ; spawn à r = 46, premier rétrécissement à 45–53 s vers 50 m, marge de 4 m, aucun dégât de brume au spawn avant le deuxième rétrécissement.

### Mesures — 24 parties avec joueur simulé actif (`tests/sim.js`, 8 Lance / 8 Spores / 8 Gravité, 400 s max)

| Mesure | v147 (24 parties) | Cible | v146 (référence) |
|---|---|---|---|
| Niveau 2 (médiane / max) | **10,8 s / 54,0 s** (24/24 avant 60 s) | < 60 s | ~10 s |
| Niveau 3 (médiane / moyenne) | **51,5 s / 56,7 s** (min 31,7 · max 101,7 ; 6 dans 45–60 s) | 45–60 s | 53,5 s |
| Niveau 6 (médiane / moyenne) | **159,6 s = 2:40 / 180,2 s = 3:00** (24/24 atteints ; 9 dans 150–210 s) | 2:30–3:30 | 2:36 |
| Niveau 9 (médiane / moyenne) | **292,0 s = 4:52 / 296,0 s = 4:56** (14/24 atteints ; 4:34–5:28 ; 0 avant 86 s) | 4–6 min | 4:57 |
| Vivants moyens à 2 min / 4 min | **13,8 / 8,2** (2 min : 10–18) | proches de 14 | 13,41 / 7,40 |
| Bots niveau 9 avant 3 min ; bots descendus | 0 ; 0 | 0 ; 0 | 0 ; 0 |

- **Lecture** : niveau 2 atteint dans les 54 s au pire, médiane 10,8 s ; niveau 3 médian 51,5 s (moyenne 56,7 s) dans la cible ; niveau 6 médian 2:40 et moyen 3:00 dans la cible ; niveau 9 médian 4:52, toutes les montées entre 4:34 et 5:28, aucune avant 86 s. Les 14 parties non montées au niveau 9 se terminent au niveau 6–8 (défaites vers 278–350 s ou victoire avant le niveau 9).
- **Bots** : `XP_TABLE` inchangée et `xpNeedFor` ne s'applique qu'au joueur ; cadence conservée (13,8 vivants à 2 min, 8,2 à 4 min, aucun bot niveau 9 avant 3 min, aucun bot descendu).
- **Console** : 0 erreur, 0 avertissement, 0 requête en échec sur les 24 parties et le parcours d'interface (menu, panneaux, didacticiel, partie).
- **Non-régression vérifiée** : cartes des sorts avec stats (y compris en 640×360), aide desktop/mobile selon l'appareil (`desktopHelp = true`, `mobileHelp = false` sur PC), paramètres sans défilement en 640×360 (640×360 exact), un seul toast de zone (`#zone-toast` count = 1), confirmation avant de passer le didacticiel (« Passer » → modale « Passer le didacticiel ? » → partie), panneau personnage visible, brume synchronisée, marqueur de cristaux avec distance.

### Preuves (captures horizontales, `captures/`)
- `v147-ramassage-aimantation.png` — cristaux agrandis et brillants, XP 10/90 après ramassage à 5,0 m, marqueur avec distance.
- `v147-premier-talent.png` — premier choix de talent (niveau 2 atteint).
- `v147-camera-mur.png` — joueur contre la falaise (r = 36,3), caméra hors roche, arène visible.
- `v147-degats-direction.png` — arc rouge directionnel, chiffre et badge « Bot Gaspard · Spores · −0,5 PV ».
- `v147-menu-1280x720.png` et `v147-menu-640x360.png` — menu avec panneau personnage (Pip, équipement, record).

## 15. Jeu rapide + viseur constant sur téléphone — v148 (18 décembre 2026)

Sauvegarde v147 intacte avant modification : `backups/v147/` et `runefall-arena-3d-v147-sauvegarde.zip` (sha1 `script.js` `cca44c0e80b6e517a91eef635674f10f14cf6a52`). Version v148 : `index.html`, `style.css`, `script.js` (requêtes `?v=148`). Aucune publication.

### 1. Ennemis et mannequins rapides à tuer
- **PV des bots** : `BOT_BASE_HP` 520 → 80 ; `BOT_TIER_HP` = novice 1,0 / adepte 1,1 / champion 1,25 / légende 1,4 (au lieu de 1,0 / 1,2 / 1,5 / 1,75). PV mesurés au départ : novice niveau 1 = 80 (au lieu de 520), adepte niveau 3 = 147 (823), champion niveau 6 = 288 (1 248), Légende niveau 8 = 371 (1 674).
- **Duels bots↔bots** : `BOT_VS_BOT` 0,21 → 0,02 et début de partie 0,42 → 0,04 pour compenser les PV divisés par ~6,5 : les bots s'éliminent toujours entre eux mais restent assez nombreux pour que le joueur enchaîne les éliminations. La protection de début de partie v147 est conservée ; `BOT_TO_PLAYER` final = 1,35 (voir § 5).
- **XP** : gain du joueur ×1,34 pour la Lance, ×1,34 pour Spores et ×1,30 pour Gravité (les bots gardent leur coefficient 0,62 et `XP_TABLE` inchangée) pour suivre le rythme des éliminations et équilibrer le niveau 9 ; les cristaux d'élimination du joueur reviennent vers lui dans un rayon de 30 m (voir § 5). Depuis le cinquième ajustement (§ 7), le joueur Gravité demande aussi 560 XP au lieu de 760 pour passer du niveau 8 au niveau 9 (`XP_PLAYER_GRAVITY_L9`) ; les bots gardent le seuil 760. Depuis le sixième ajustement (§ 8), le joueur Lance demande 785 XP pour le 8→9 (`XP_PLAYER_LANCE_L9`), avec un XP joueur ×1,333 ; Spores passe à ×1,3412 ; les bots gardent toute la table `XP_TABLE`.
- **Mannequins du didacticiel** : `maxHp = 24` ; ils tombent réellement (2 tirs de Lance en 0,6 s, 1 orbe de Gravité en 2,33 s) puis réapparaissent 2,2 s plus tard au même endroit avec 24 PV. Pas de kill feed, pas de compteur d'élimination, pas de baisse de `aliveCount` (vérifié : `aliveCount = 20`, `kills = 0` au sol et après réapparition). Le joueur reste invulnérable pendant le didacticiel. `updateTutorialGuide` ignore les mannequins à terre (flèche masquée au plus 2,2 s).

### 2. Viseur constant sur téléphone
- **Cause** : `#reticle` était masqué par deux règles `!important` (`@media (max-width: 820px)` et `body.touch-ui #reticle`), même avec la classe `active`.
- **Correction** : suppression de ces deux règles ; le viseur reste piloté par `updateReticle()` (affiché pendant `state === 'playing'`, classe `enemy` rouge quand un ennemi est aligné), masqué dans le menu et en mode « Tourne ton téléphone ».
- **Vérifications (`?touch=1`, 844×390)** : menu → `display: none` ; en jeu → classe `active`, `display: block`, 34×34 px, centre (422 ; 195) = centre exact de l'écran (844×390), toujours visible après 1,3 s de jeu ; sur un mannequin aligné → `active enemy`, bordure `rgb(255, 115, 135)`. Desktop 1280×720 : masqué dans le menu, `block` en jeu (inchangé). Capture : `captures/v148-viseur-tactile.png`.

### 3. Mesures sur 96 parties après troisième rééquilibrage — run 1 et run de confirmation (`tests/sim.js`, 32 parties par sort, maxTime 400 s)
Build final inchangé entre les deux runs : `script.js` sha1 `8928612ec97c8fa4a6c76d2ecd3056bf2f4bf706`.

| Mesure | Run 1 (96 parties) | Run 2 — confirmation (96 parties) | Ensemble (192 parties) | Run précédent (2e rééquilibrage, 96) |
|---|---|---|---|---|
| Niveau 2 (médiane / max) | **7,1 s / 27,4 s** (96/96 avant 60 s) | **8,5 s / 24,3 s** (96/96 avant 60 s) | — | non relevé |
| Niveau 3 (médiane / moyenne) | **27,0 s / 30,2 s** (min 13,1 · max 97,8) | **29,7 s / 31,2 s** (min 10,9 · max 92,4) | — | 28,9 s / 30,4 s |
| Niveau 6 (médiane / moyenne) | **105,3 s = 1:45 / 121,2 s = 2:01** (92/96) | **107,0 s = 1:47 / 135,2 s = 2:15** (93/96) | — | 107,5 s / 126,5 s |
| Niveau 9 (médiane / min–max) | **277,3 s = 4:37** (45/96 = 46,9 % ; 3:15–4:48) | **276,6 s = 4:37** (52/96 = 54,2 % ; 2:36–4:55) | **97/192 = 50,5 %** | 276,6 s ; 44/96 ; 3:02–4:53 |
| Éliminations du joueur (moyenne / min–max) | **8,2 / 2–13** | **8,9 / 3–14** | — | 9,0 / 3–14 |
| Durée de partie (médiane / moyenne / min–max) | **278,2 s = 4:38 / 268,6 s = 4:29 / 1:43–4:55** | **279,9 s = 4:40 / 272,3 s = 4:32 / 1:40–5:09** | — | 281,7 s / 273,8 s / 1:41–5:02 |
| Victoires | **55/96 (57,3 %)**, 41 défaites | **69/96 (71,9 %)**, 27 défaites | **124/192 (64,6 %)** | 71/96 (74,0 %) |
| Écart de victoires entre sorts | **50,0–62,5 % (12,5 points)** | **56,3–87,5 % (31,3 points)** | **53,1–75,0 % (21,9 points)** | 65,6–84,4 % (18,8 points) |
| Vivants moyens à 2 min / 4 min | **11,3 / 6,7** | **11,7 / 6,6** | — | 11,2 / 6,1 |
| Bots niveau 9 avant 3 min ; bots descendus | 0 ; 0 | 0 ; 0 | 0 ; 0 | 0 ; 0 |

| Sort (run 1, 32 parties) | Victoires | Éliminations moy. | Durée médiane | Niv. 3 médian | Niv. 6 médian | Niv. 9 atteint (médiane) | Vivants 2 min / 4 min |
|---|---|---|---|---|---|---|---|
| Lance | 20/32 (62,5 %) | 8,3 | 275,6 s = 4:36 | 26,6 s | 99,8 s = 1:40 | 16/32 (50,0 %) · 274,7 s = 4:35 | 11,0 / 6,7 |
| Spores | 16/32 (50,0 %) | 7,8 | 279,4 s = 4:39 | 27,0 s | 104,5 s = 1:45 | 12/32 (37,5 %) · 281,0 s = 4:41 | 11,7 / 7,0 |
| Gravité | 19/32 (59,4 %) | 8,6 | 283,4 s = 4:43 | 28,2 s | 111,3 s = 1:51 | 17/32 (53,1 %) · 282,7 s = 4:43 | 11,2 / 6,5 |

| Sort (run 2 — confirmation, 32 parties) | Victoires | Éliminations moy. | Durée médiane | Niv. 3 médian | Niv. 6 médian | Niv. 9 atteint (médiane) | Vivants 2 min / 4 min |
|---|---|---|---|---|---|---|---|
| Lance | 28/32 (87,5 %) | 9,1 | 279,0 s = 4:39 | 30,4 s | 108,8 s = 1:49 | 18/32 (56,3 %) · 276,3 s = 4:36 | 11,4 / 6,0 |
| Spores | 18/32 (56,3 %) | 8,3 | 281,3 s = 4:41 | 27,7 s | 106,1 s = 1:46 | 19/32 (59,4 %) · 276,0 s = 4:36 | 12,1 / 7,1 |
| Gravité | 23/32 (71,9 %) | 9,2 | 281,9 s = 4:42 | 29,9 s | 108,1 s = 1:48 | 15/32 (46,9 %) · 278,0 s = 4:38 | 11,5 / 6,6 |

| Ensemble des deux runs (192 parties) | Victoires | Niveau 9 atteint |
|---|---|---|
| Lance | 48/64 (75,0 %) | 34/64 (53,1 %) |
| Spores | 34/64 (53,1 %) | 31/64 (48,4 %) |
| Gravité | 42/64 (65,6 %) | 32/64 (50,0 %) |
| Total | **124/192 (64,6 %)** | **97/192 (50,5 %)** |

- **Confirmation non obtenue** : le run 2 sur le même build donne 69/96 victoires (71,9 %) contre 55/96 (57,3 %) au run 1, avec un écart de 31,3 points (Lance 87,5 %, Spores 56,3 %, Gravité 71,9 %) contre 12,5 points au run 1 (62,5 / 50,0 / 59,4 %). Le niveau 9 monte aussi : 52/96 (54,2 %) contre 45/96 (46,9 %), avec 56,3 / 59,4 / 46,9 % (écart 12,5 points) contre 50,0 / 37,5 / 53,1 % (écart 15,6 points).
- **Ensemble des deux runs (192 parties)** : Lance 75,0 %, Spores 53,1 %, Gravité 65,6 % (écart maximal 21,9 points ; Lance–Gravité 9,4 points ; Gravité–Spores 12,5 points). Niveau 9 : 97/192 (50,5 %) ; Lance 53,1 %, Spores 48,4 %, Gravité 50,0 % (écart 4,7 points, homogène).
- **Conclusion** : la réduction de l'écart de victoires observée au run 1 n'est pas confirmée. Sur les deux runs, la Lance reste très en tête (75,0 %) et Spores le plus faible (53,1 %), comme dans le constat initial (81 % contre 53 % et 56 %). Le niveau 9, lui, reste proche entre les sorts (48,4–53,1 % sur 192 parties). Les victoires globales se situent entre 57,3 % et 71,9 % selon le run (64,6 % sur 192 parties), contre 74,0 % au run précédent.
- **Lecture du run 2** : 69 victoires sur 96 (71,9 %) et 27 défaites ; durée médiane 4:40 (1:40–5:09) ; 8,9 éliminations par partie (3–14) ; niveau 2 médian 8,5 s (max 24,3 s) ; niveau 3 médian 29,7 s ; niveau 6 médian 1:47 (moyenne 2:15, 93/96) ; niveau 9 médian 4:37, atteint dans 52/96 parties (54,2 %), jamais avant 86 s (min 2:36) ; vivants moyens 11,7 à 2 min / 6,6 à 4 min ; hpMin moyen 0,50 ; XP total moyen 3 200 / 3 036 / 3 089. 0 violation du seuil bots et 0 bot descendu. Niveaux finaux : 1 partie niveau 3, 2 niveau 5, 7 niveau 6, 7 niveau 7, 27 niveau 8, 39 niveau 9, 11 niveau 10, 2 niveau 11.
- **Lecture du run 1** : 55 victoires sur 96 (57,3 %) et 41 défaites ; durée médiane 4:38 (1:43–4:55) ; 8,2 éliminations par partie (2–13) ; niveau 2 médian 7,1 s (max 27,4 s) ; niveau 3 médian 27,0 s ; niveau 6 médian 1:45 (moyenne 2:01, 92/96) ; niveau 9 médian 4:37, atteint dans 45/96 parties (46,9 %), jamais avant 86 s (min 3:15) ; vivants moyens 11,3 / 6,7 ; hpMin moyen 0,52 ; XP total moyen 2 931 / 2 710 / 3 058. 0 violation du seuil bots et 0 bot descendu. Niveaux finaux : 4 niveau 5, 8 niveau 6, 8 niveau 7, 31 niveau 8, 36 niveau 9, 8 niveau 10, 1 niveau 11.
- **Console** : 0 erreur JavaScript, 0 avertissement sur les 96 parties de chaque run.
- **Vérifications** : `node --check script.js` ; aucun changement de code entre les deux runs ; textes des sorts et talents à jour (voir § 5). Le didacticiel et le viseur tactile ne sont pas modifiés (vérifications v148 précédentes toujours valables).
- **Limite de mesure** : 32 parties par sort et par run ; la variance est très élevée (±10 à ±15 points entre deux runs identiques pour un même sort : Lance 62,5 % puis 87,5 %). Les deux runs sont fournis ; le run 1 seul ne suffit pas à conclure.

### 4. Quatrième rééquilibrage — 192 parties par sort à graines fixes (576 parties)

Build mesuré pour ce quatrième rééquilibrage : `script.js` sha1 `f867c28550f90e23fcff872100fb8774098fa3e7`, `index.html` sha1 `543715167c3751fad9e9f96f729dda234130e07e` (avant le cinquième ajustement ; voir § 7 pour le build final). Aucune publication.

- **Protocole stable** : `tests/sim.js` inchangé ; 192 graines fixes par sort (Lance 100000–100191, Spores 110000–110191, Gravité 120000–120191), `maxTime` 400 s, une partie de chauffe, puis `Math.random = mulberry32(graine)` avant chaque partie. Correctif de reproductibilité : `mistTickT = 0` dans `resetSession()` (le tick de brume gardait sa phase d'une partie à l'autre, ce qui rendait les parties suivantes non reproductibles). Contrôle : 24 parties rejouées (8 par sort, graines 40–47) donnent 24/24 résultats identiques (issue, durée, niveau, éliminations, niveau 9).
- **Comparaison avant / après sur les mêmes 576 graines** : l'« avant » est le build précédent (`script.js` sha1 `8928612ec97c8fa4a6c76d2ecd3056bf2f4bf706`) avec la même remise à zéro de `mistTickT` ; l'« après » est le build final. Les parties Lance et Spores sont identiques une à une (192/192 chacune) : seule Gravité change.

| Sort (192 parties) | Victoires avant | Victoires après | Niv. 9 avant | Niv. 9 après | Élim. moy. | Durée médiane | XP moyen | Vivants 2 min / 4 min |
|---|---|---|---|---|---|---|---|---|
| Lance | 117/192 (60,9 %) | **117/192 (60,9 %)** | 80/192 (41,7 %) | **80/192 (41,7 %)** | 7,95 | 276,5 s = 4:36 | 2 854 | 11,77 / 7,01 |
| Spores | 110/192 (57,3 %) | **110/192 (57,3 %)** | 95/192 (49,5 %) | **95/192 (49,5 %)** | 8,31 | 280,6 s = 4:41 | 2 957 | 11,25 / 6,59 |
| Gravité | 97/192 (50,5 %) | **117/192 (60,9 %)** | 75/192 (39,1 %) | **79/192 (41,1 %)** | 8,65 | 277,5 s = 4:38 | 2 884 | 10,80 / 6,03 |
| Total (576 parties) | 324/576 (56,3 %) | **344/576 (59,7 %)** | 250/576 (43,4 %) | **254/576 (44,1 %)** | 8,30 | 278,3 s = 4:38 | 2 898 | 11,27 / 6,54 |

- **Écart de victoires** : avant 60,9–50,5 % = **10,4 points** ; après 60,9–57,3 % = **3,6 points** (Lance–Spores 3,6 ; Lance–Gravité 0 ; Gravité–Spores 3,6). **Niveau 9** : avant 39,1–49,5 % = 10,4 points ; après 41,1–49,5 % = **8,4 points** (Lance 41,7 %, Spores 49,5 %, Gravité 41,1 %).
- **Victoires globales** : 59,7 % sur 576 parties, contre 56,3 % sur le même échantillon avant le changement (la hausse de +3,4 points vient uniquement de Gravité, ramenée au niveau de Lance et Spores ; Lance et Spores sont inchangés) ; ce taux reste inférieur aux 64,6 % du cumul des deux runs précédents de 96 parties (non graines) et aux 74,0 % du deuxième rééquilibrage. Cible 57–64 % respectée. Validation sur un second jeu de graines distinct : voir § 6 (écart de victoires 6,2 points ; niveau 9 à 39,6–52,6 %).
- **Stabilité par blocs** (64 parties par sort et par bloc) : bloc 0 (graines 0–63) Lance 35/64 (54,7 %), Spores 42/64 (65,6 %), Gravité 37/64 (57,8 %) ; bloc 1 (64–127) 40/64 (62,5 %), 34/64 (53,1 %), 40/64 (62,5 %) ; bloc 2 (128–191) 42/64 (65,6 %), 34/64 (53,1 %), 40/64 (62,5 %). Totaux 117 / 110 / 117 sur 192.
- **Cadence et divers** : niveau 2 moyen 8,46 s ; niveau 3 moyen 28,4 s ; niveau 6 médian 105,0 s = 1:45 ; niveau 9 médian 275,9 s = 4:36 ; durée médiane 4:38 (min 21,9 s, max 328,4 s = 5:28) ; 8,3 éliminations par partie ; 0 violation du seuil bots, 0 bot descendu, 0 erreur JavaScript.
- **Contraintes respectées** : `BOT_BASE_HP` 80, `BOT_TIER_HP` 1,0 / 1,1 / 1,25 / 1,4, `BOT_VS_BOT` 0,02 (0,04 en début de partie), `XP_TABLE` inchangée, bots à ×0,62 pour l'XP, `BOT_TO_PLAYER` 1,35 inchangé. Les sorts des bots gardent leurs valeurs : brume 3,9 m / 0,55 s / 15 %, orbe 4,6 m / 2,0 s / attraction 5,7 / 38 dégâts sans ralentissement, Lance 0,88 s (la cadence 1,25 s de Gravité n'est appliquée qu'au joueur via `spellCooldownOf`, les bots gardent 1,35 s).
- **Changement final (Gravité joueur uniquement)** : rayon de l'orbe 5,5 → 5,8 m ; attraction 7,0 → 12,0 ; cadence 1,35 → 1,25 s ; dégâts 42, implosion 1,6 s et ralentissement 35 % pendant 1,6 s inchangés ; XP joueur ×1,26 → ×1,30. `index.html` et les textes de la carte Gravité sont mis à jour (orbe toutes les 1,25 s, 42 dégâts, ralentit 35 %).

### 5. Rééquilibrages du 18 décembre 2026 (même version v148)
**Premier rééquilibrage** (difficulté et niveau 9) : 96 victoires sur 96 et niveau 9 atteint par 78,1 % des parties Gravité contre 40,6 % en Lance. Diagnostic : Gravité gagnait ~500 à 700 XP de plus par partie à cause de l'aspiration des cristaux par l'Aimant d'âmes (9 m / 12 m) et le Trou d'Aether (15 m). Correctifs : `BOT_TO_PLAYER` 0,28 → 0,88 ; XP joueur ×1,15 → ×1,25 ; cristaux d'élimination du joueur attirés vers lui dans un rayon de 30 m ; Aimant d'âmes 9 m / 12 m → 2,5 m / 3,0 m (talent et texte mis à jour) ; Trou d'Aether 15 m → 0 m (n'aspire plus les cristaux). Résultat : 61/96 victoires, niveau 9 à 43,8 / 50,0 / 46,9 %, mais Lance gagnait 81,3 % des parties contre 53,1 % (Spores) et 56,3 % (Gravité).

**Second rééquilibrage** (écart de victoires entre sorts) :
- **Ennemis inchangés (toujours fragiles)** : `BOT_BASE_HP` 80, `BOT_TIER_HP` 1,0 / 1,1 / 1,25 / 1,4, `BOT_VS_BOT` 0,02 (0,04 au début), `XP_TABLE` inchangée, bots à ×0,62 pour l'XP — aucun PV ni résistance ajoutés.
- **Difficulté** : `BOT_TO_PLAYER` 0,88 → 0,92 (protection de spawn v147 conservée).
- **Spores (joueur uniquement)** : rayon de la brume 3,9 → 4,6 m ; poison plus rapide (une pile toutes les 0,45 s au lieu de 0,55 s) ; ralentissement 15 % → 25 % (les brumes des bots restent à 3,9 m, 0,55 s et 15 %). Description du sort et talent Brume épaisse mis à jour (rayon 4,6 m).
- **Gravité (joueur uniquement)** : rayon de l'orbe 4,6 → 5,0 m ; implosion 2,0 → 1,6 s ; attraction 5,7 → 6,5 (les orbes des bots gardent 4,6 m, 2,0 s et 5,7). Description, statistiques et talent Puits profond mis à jour (rayon 5,0 m).
- **XP joueur** : ×1,25 pour la Lance, ×1,20 pour Spores et ×1,20 pour Gravité.
- **Résultat (96 parties)** : 71/96 victoires (74,0 %), écart maximal 18,8 points (Lance 84,4 %, Spores 71,9 %, Gravité 65,6 %), niveau 9 à 43,8 / 46,9 / 46,9 % (écart 3,1 points). **Points restants** : Lance gagne encore plus souvent, et les victoires globales sont remontées à 74 %.

**Troisième rééquilibrage** (écart de victoires et victoires globales) :
- **Ennemis inchangés (toujours fragiles)** : `BOT_BASE_HP` 80, `BOT_TIER_HP` 1,0 / 1,1 / 1,25 / 1,4, `BOT_VS_BOT` 0,02 (0,04 au début), `XP_TABLE` inchangée, bots à ×0,62 pour l'XP — aucun PV ni résistance ajoutés. Les sorts des bots gardent leurs valeurs : brume 3,9 m / 0,55 s / 15 %, orbe 4,6 m / 2,0 s / attraction 5,7 / 38 dégâts, Lance 0,88 s.
- **Difficulté** : `BOT_TO_PLAYER` 0,92 → 1,35 (les bots infligent plus de dégâts au joueur ; protection de spawn v147 conservée).
- **Lance (joueur uniquement)** : portée réduite de 26 à 14 m (temps de vol du projectile 0,88 → 0,37 s à 38 m/s ; les bots gardent 0,88 s) ; dégâts de base inchangés (14). Carte et statistiques mises à jour (« Portée 14 m », PORTÉE 14 M). XP joueur ×1,25 → ×1,34.
- **Spores (joueur uniquement)** : rayon de la brume 4,6 → 5,2 m ; ralentissement 25 % → 30 % (vitesse résiduelle 0,70) ; le poison reste à une pile toutes les 0,45 s. Talent Brume épaisse et textes mis à jour (rayon 5,2 m). XP joueur ×1,20 → ×1,34.
- **Gravité (joueur uniquement)** : rayon de l'orbe 5,0 → 5,5 m ; attraction 6,5 → 7,0 ; dégâts de base 38 → 42 ; l'implosion des orbes normaux du joueur ralentit les ennemis touchés de 35 % pendant 1,6 s (nouveau). Implosion toujours à 1,6 s. Textes et talents mis à jour (Puits profond 5,5 m, Double orbe et Masse critique sur 42). XP joueur ×1,20 → ×1,26. Les orbes des bots gardent 4,6 m, 2,0 s, attraction 5,7, 38 dégâts et ne ralentissent pas.
- **Résultat (deux runs de 96 parties sur le build final)** : voir § 3 — run 1 : 55/96 victoires (57,3 %), écart maximal 12,5 points (Lance 62,5 %, Spores 50,0 %, Gravité 59,4 %), niveau 9 à 45/96 (46,9 %) ; run 2 de confirmation : 69/96 victoires (71,9 %), écart maximal 31,3 points (Lance 87,5 %, Spores 56,3 %, Gravité 71,9 %), niveau 9 à 52/96 (54,2 %). **Ensemble (192 parties)** : 124/192 victoires (64,6 %), Lance 75,0 %, Spores 53,1 %, Gravité 65,6 % (écart 21,9 points), niveau 9 à 50,5 % (53,1 / 48,4 / 50,0 %). **Conclusion** : la réduction de l'écart de victoires n'est pas confirmée ; Lance reste très en tête et Spores le plus faible. Le niveau 9 reste homogène. Le build n'a pas été modifié après le run de confirmation.

**Quatrième rééquilibrage** (échantillon stable à graines fixes, remplace les valeurs Gravité du troisième ci-dessus) :
- **Ennemis inchangés** : mêmes PV, mêmes seuils, mêmes duels bots↔bots, même `XP_TABLE`, mêmes sorts de bots, `BOT_TO_PLAYER` toujours 1,35 ; aucun ennemi n'est plus résistant.
- **Gravité (joueur uniquement)** : rayon 5,8 m, attraction 12,0, cadence 1,25 s (bots 1,35 s), dégâts 42, implosion 1,6 s, ralentissement 35 % pendant 1,6 s ; XP joueur ×1,30. Lance et Spores inchangés par rapport au troisième rééquilibrage (XP ×1,34 chacun).
- **Correctif de reproductibilité** : `mistTickT = 0` dans `resetSession()` ; sans lui, la phase du tick de brume dérivait entre les parties et le même tirage ne redonnait pas le même résultat.
- **Résultat final (192 parties par sort, 576 parties, graines fixes)** : voir le tableau ci-dessus — 344/576 victoires (59,7 %) ; Lance 117/192 (60,9 %), Spores 110/192 (57,3 %), Gravité 117/192 (60,9 %) ; écart maximal 3,6 points (contre 10,4 points sur le même échantillon avant) ; niveau 9 : 254/576 (44,1 %), Lance 41,7 %, Spores 49,5 %, Gravité 41,1 % (écart 8,4 points, contre 10,4 avant) ; 24/24 parties de contrôle rejouées à l'identique. **Conclusion** : écart de victoires réduit à 3,6 points, victoires globales à 59,7 % (sous les 64,6 % du cumul précédent), ennemis inchangés.

### 6. Validation sur un deuxième jeu de 192 graines fixes par sort (576 parties)

Build inchangé lors de cette validation : `script.js` sha1 `f867c28550f90e23fcff872100fb8774098fa3e7`, `index.html` sha1 `543715167c3751fad9e9f96f729dda234130e07e` (avant le cinquième ajustement ; voir § 7). Aucune publication, aucun réglage modifié à ce stade.

- **Graines distinctes de l'échantillon de réglage** : Lance 200000–200191, Spores 210000–210191, Gravité 220000–220191 ; même protocole (`tests/sim.js` inchangé, `maxTime` 400 s, partie de chauffe, `Math.random = mulberry32(graine)` avant chaque partie). Contrôle : 12 parties rejouées (4 par sort, graines 64–67) donnent 12/12 résultats identiques.
- **Résultats** :

| Sort | Victoires réglage (192) | Victoires validation (192) | Victoires ensemble (384) | Niv. 9 réglage | Niv. 9 validation | Niv. 9 ensemble |
|---|---|---|---|---|---|---|
| Lance | 117/192 (60,9 %) | 125/192 (65,1 %) | 242/384 (63,0 %) | 80/192 (41,7 %) | 93/192 (48,4 %) | 173/384 (45,1 %) |
| Spores | 110/192 (57,3 %) | 113/192 (58,9 %) | 223/384 (58,1 %) | 95/192 (49,5 %) | 101/192 (52,6 %) | 196/384 (51,0 %) |
| Gravité | 117/192 (60,9 %) | 117/192 (60,9 %) | 234/384 (60,9 %) | 79/192 (41,1 %) | 76/192 (39,6 %) | 155/384 (40,4 %) |
| Total | 344/576 (59,7 %) | **355/576 (61,6 %)** | **699/1 152 (60,7 %)** | 254/576 (44,1 %) | **270/576 (46,9 %)** | **524/1 152 (45,5 %)** |

- **Écart de victoires** : validation 58,9–65,1 % = **6,2 points** (Lance–Spores 6,2 ; Lance–Gravité 4,2 ; Gravité–Spores 2,0), contre 3,6 points sur le jeu de réglage ; ensemble des deux jeux 58,1–63,0 % = **4,9 points**. L'écart reste donc du même ordre (autour de 4–6 points), mais il n'est pas exactement à 3–4 points sur ce second tirage.
- **Niveau 9** : validation 39,6–52,6 % = **13,0 points** (Lance 48,4 %, Spores 52,6 %, Gravité 39,6 %), contre 8,4 points sur le jeu de réglage ; ensemble 40,4–51,0 % = **10,7 points** (Lance 45,1 %, Spores 51,0 %, Gravité 40,4 %). Le niveau 9 n'est donc **pas homogène** sur ce second échantillon : Gravité l'atteint moins souvent que Lance et Spores.
- **Autres mesures (validation, 576 parties)** : 8,66 éliminations par partie ; durée médiane 279,0 s = 4:39 (moyenne 273,8 s = 4:34 ; min 102,5 s = 1:43 ; max 323,7 s = 5:24) ; niveau 2 moyen 8,51 s ; niveau 3 moyen 29,31 s ; niveau 6 médian 104,7 s = 1:45 ; niveau 9 médian 275,8 s = 4:36 ; vivants moyens 11,26 à 2 min / 6,26 à 4 min ; XP moyen 3 044 ; hpMin moyen 0,51 ; 0 violation du seuil bots, 0 bot descendu, 0 erreur JavaScript.
- **Stabilité par blocs (validation, 64 parties par sort et par bloc)** : bloc 0 (graines 0–63) Lance 46/64 (71,9 %), Spores 41/64 (64,1 %), Gravité 38/64 (59,4 %) ; bloc 1 (64–127) 42/64 (65,6 %), 35/64 (54,7 %), 41/64 (64,1 %) ; bloc 2 (128–191) 37/64 (57,8 %), 37/64 (57,8 %), 38/64 (59,4 %). Totaux 125 / 113 / 117 sur 192.
- **Conclusion de la validation** : le rééquilibrage final n'est pas modifié. Les victoires globales restent dans la cible (61,6 % sur le second jeu, 60,7 % sur l'ensemble des 1 152 parties, sous les 64,6 % du cumul précédent). L'écart de victoires se situe à 6,2 points sur le second jeu (4,9 points sur l'ensemble), un peu au-dessus des 3–4 points visés mais sans sort dominant net. En revanche, le niveau 9 n'est pas homogène sur ce second jeu (13,0 points d'écart, Gravité à 39,6 %) ni sur l'ensemble (10,7 points) ; une homogénéité stricte du niveau 9 demanderait un ajustement complémentaire de l'XP ou de la montée en niveau de Gravité.

### 7. Cinquième ajustement — niveau 9 de Gravité (seuil 8→9 à 560 XP), revalidation des deux jeux

Build final : `script.js` sha1 `9e4658aa6bfd6ce7c622159042c12ba89f786042`, `index.html` sha1 `543715167c3751fad9e9f96f729dda234130e07e`. `node --check script.js` OK. Aucune publication.

- **Changement (joueur Gravité uniquement)** : nouveau seuil `XP_PLAYER_GRAVITY_L9 = 560` dans `xpNeedFor` ; le joueur Gravité demande 760 → **560 XP** pour passer du niveau 8 au niveau 9 (cumul niveau 9 : 3 105 → 2 905 XP, −200 XP). Le multiplicateur d'XP Gravité reste ×1,30, ceux de Lance et Spores restent ×1,34. Aucune autre règle de niveau, aucun sort, aucun dégât et aucun texte d'interface ne changent.
- **Ennemis strictement inchangés** : `BOT_BASE_HP` 80, `BOT_TIER_HP` 1,0 / 1,1 / 1,25 / 1,4, `BOT_VS_BOT` 0,02 (0,04 en début de partie), `BOT_TO_PLAYER` 1,35, `XP_TABLE` inchangée, bots à ×0,62 pour l'XP. Le seuil 560 ne s'applique qu'au joueur (`e.isPlayer && e.spell === 'gravity'`) : les bots gardent 760 XP pour le 8→9. Leurs sorts gardent leurs valeurs (brume 3,9 m / 0,55 s / 15 %, orbe 4,6 m / 2,0 s / attraction 5,7 / 38 dégâts sans ralentissement, Lance 0,88 s, Gravité 1,35 s).
- **Protocole** : `tests/sim.js` inchangé, `maxTime` 400 s, partie de chauffe, `Math.random = mulberry32(graine)` avant chaque partie, 3 blocs de 64 parties. Les deux jeux de graines sont ceux du réglage et de la validation :
  - jeu de réglage : Lance 100000–100191, Spores 110000–110191, Gravité 120000–120191 ;
  - second jeu : Lance 200000–200191, Spores 210000–210191, Gravité 220000–220191.
- **Contrôles** : 24/24 parties rejouées à l'identique sur le build final (4 par sort et par jeu, graines 40–43 ; issue, durée, niveau, éliminations, niveau 9). Les 768 parties Lance et Spores des deux jeux (384 par sort) sont identiques une à une au build précédent ; seule Gravité change.
- **Avant / après sur les deux jeux** :

| Jeu (192 parties/sort) | Sort | Victoires avant | Victoires après | Niv. 9 avant | Niv. 9 après |
|---|---|---|---|---|---|
| Réglage | Lance | 117/192 (60,9 %) | 117/192 (60,9 %) | 80/192 (41,7 %) | 80/192 (41,7 %) |
| Réglage | Spores | 110/192 (57,3 %) | 110/192 (57,3 %) | 95/192 (49,5 %) | 95/192 (49,5 %) |
| Réglage | Gravité | 117/192 (60,9 %) | **120/192 (62,5 %)** | 79/192 (41,1 %) | **94/192 (49,0 %)** |
| Réglage | Total | 344/576 (59,7 %) | **347/576 (60,2 %)** | 254/576 (44,1 %) | **269/576 (46,7 %)** |
| Second jeu | Lance | 125/192 (65,1 %) | 125/192 (65,1 %) | 93/192 (48,4 %) | 93/192 (48,4 %) |
| Second jeu | Spores | 113/192 (58,9 %) | 113/192 (58,9 %) | 101/192 (52,6 %) | 101/192 (52,6 %) |
| Second jeu | Gravité | 117/192 (60,9 %) | **119/192 (62,0 %)** | 76/192 (39,6 %) | **95/192 (49,5 %)** |
| Second jeu | Total | 355/576 (61,6 %) | **357/576 (62,0 %)** | 270/576 (46,9 %) | **289/576 (50,2 %)** |
| Ensemble (384/sort) | Lance | 242/384 (63,0 %) | 242/384 (63,0 %) | 173/384 (45,1 %) | 173/384 (45,1 %) |
| Ensemble (384/sort) | Spores | 223/384 (58,1 %) | 223/384 (58,1 %) | 196/384 (51,0 %) | 196/384 (51,0 %) |
| Ensemble (384/sort) | Gravité | 234/384 (60,9 %) | **239/384 (62,2 %)** | 155/384 (40,4 %) | **189/384 (49,2 %)** |
| Ensemble (384/sort) | Total | 699/1 152 (60,7 %) | **704/1 152 (61,1 %)** | 524/1 152 (45,5 %) | **558/1 152 (48,4 %)** |

- **Écart de niveau 9** : réglage 49,0–49,5 % = **0,5 point entre Gravité et Spores** (Lance 41,7 % reste le plus bas ; écart maximal 7,8 points contre 8,4 avant) ; second jeu 48,4–52,6 % = **4,2 points** (contre 13,0 avant ; Gravité 49,5 % n'est plus le sort le plus bas) ; ensemble 45,1–51,0 % = **5,9 points** (contre 10,7 avant). Gravité passe de 39,6–41,1 % à **49,0–49,5 %** de niveau 9 selon le jeu (+15 et +19 parties sur 192). Le niveau 9 est donc homogène sur le second jeu et sur l'ensemble.
- **Écart de victoires** : réglage 57,3–62,5 % = **5,2 points** (contre 3,6 avant) ; second jeu 58,9–65,1 % = **6,2 points** (inchangé) ; ensemble 58,1–63,0 % = **4,9 points** (inchangé). Le réglage Gravité ne peut pas réduire l'écart du second jeu : celui-ci est entièrement entre **Lance (65,1 %) et Spores (58,9 %)**, deux sorts inchangés par ce cinquième ajustement. Gravité passe de 60,9 % à 62,0 % (2,0 % de plus en réglage, 1,1 % sur le second jeu) et se situe entre les deux. Pour viser 3–4 points sur le second jeu, il faudrait un ajustement séparé de Lance ou de Spores, non effectué ici.
- **Victoires globales** : 60,2 % (réglage), 62,0 % (second jeu), **61,1 % (ensemble)** contre 59,7 / 61,6 / 60,7 avant le changement. La hausse (+0,5 / +0,4 / +0,4 point) vient uniquement de Gravité ; ces taux restent sous les 64,6 % du cumul des deux runs précédents de 96 parties (non graines) et sous les 74,0 % du deuxième rééquilibrage. Cible 57–64 % respectée.
- **Stabilité par blocs (build final, 64 parties par sort et par bloc)** :
  - Réglage — bloc 0 : Lance 35/64, Spores 42/64, Gravité 40/64 (niveau 9 : 23 / 41 / 31) ; bloc 1 : 40, 34, 39 (26 / 28 / 28) ; bloc 2 : 42, 34, 41 (31 / 26 / 35). Totaux Gravité 40 + 39 + 41 = 120 ; niveau 9 31 + 28 + 35 = 94.
  - Second jeu — bloc 0 : Lance 46/64, Spores 41/64, Gravité 34/64 (niveau 9 : 35 / 36 / 29) ; bloc 1 : 42, 35, 42 (29 / 27 / 30) ; bloc 2 : 37, 37, 43 (29 / 38 / 36). Totaux Gravité 34 + 42 + 43 = 119 ; niveau 9 29 + 30 + 36 = 95.
- **Autres mesures (build final)** : réglage 8,31 éliminations par partie, durée médiane 278,3 s = 4:38 (moyenne 266,7 s = 4:27 ; min 21,9 s ; max 328,4 s = 5:28), niveau 2 moyen 8,46 s, niveau 3 moyen 28,41 s, niveau 6 médian 105,0 s = 1:45, niveau 9 médian 275,7 s = 4:36, vivants moyen 11,27 à 2 min / 6,55 à 4 min, hpMin moyen 0,50, XP total moyen 2 906. Second jeu : 8,67 éliminations, durée médiane 279,0 s = 4:39 (moyenne 273,7 s = 4:34 ; min 102,5 s = 1:43 ; max 323,7 s = 5:24), niveau 2 moyen 8,51 s, niveau 3 moyen 29,31 s, niveau 6 médian 104,7 s = 1:45, niveau 9 médian 275,7 s = 4:36, vivants 11,26 / 6,26, hpMin 0,51, XP moyen 3 038. Ensemble : 8,49 éliminations, durée médiane 4:38, XP moyen 2 972 (XP calculée avec le seuil Gravité 8→9 à 560). 0 violation du seuil bots, 0 bot descendu, 0 erreur JavaScript sur les 1 152 parties.
- **Essais écartés** : XP Gravité ×1,40 (64 graines par jeu : niveau 9 à 36/64 et 43/64, victoires 38/64 et 44/64, sur-correction) ; seuil 560 + XP ×1,38 / seuil 660 (niveau 9 35/64 et 33/64, victoires 40/64 et 42/64, sur-correction) ; seuil 560 + Spores ×1,35 (réglage 118 victoires et 102 niveaux 9, mais le niveau 9 Spores monte et l'essai Spores ×1,38 avec seuil 8→9 à 1000 donne 101 victoires et 84 niveaux 9 sur le second jeu, écarté). Le réglage Gravité seul est celui qui améliore le niveau 9 sans dégrader le second jeu.
- **Conclusion** : le niveau 9 est corrigé et homogène (49,0 / 49,5 / 48,4–52,6 % selon le jeu ; écarts 7,8 / 4,2 / 5,9 points). Les victoires globales restent dans la cible (61,1 % sur 1 152 parties). L'écart de victoires reste toutefois à 6,2 points sur le second jeu (4,9 points sur l'ensemble) : il est dû à Lance–Spores et ne peut pas être réduit par un changement limité à Gravité.

### 8. Sixième ajustement — XP de Lance et Spores, revalidation des deux jeux

Build final : `script.js` sha1 `275bcd5186f392c475bff67cdd4eeb9c20733f83`, `index.html` sha1 `543715167c3751fad9e9f96f729dda234130e07e`. `node --check script.js` OK. Aucune publication.

- **Changement (joueurs uniquement)** : Lance — XP joueur ×1,34 → **×1,333** et seuil 8→9 760 → **785 XP** (nouvelle constante `XP_PLAYER_LANCE_L9` dans `xpNeedFor`) ; Spores — XP joueur ×1,34 → **×1,3412**, seuil 8→9 inchangé (760) ; Gravité — inchangée (XP ×1,30, seuil 8→9 560 XP). Aucun sort, aucun dégât, aucune règle de niveau des bots et aucun texte d'interface ne changent.
- **Ennemis strictement inchangés** : `BOT_BASE_HP` 80, `BOT_TIER_HP` 1,0 / 1,1 / 1,25 / 1,4, `BOT_VS_BOT` 0,02 (0,04 en début de partie), `BOT_TO_PLAYER` 1,35, `XP_TABLE` inchangée, bots à ×0,62 pour l'XP. Les seuils 785 (Lance) et 560 (Gravité) ne s'appliquent qu'au joueur (`e.isPlayer`) : les bots gardent 760 XP pour le 8→9. Leurs sorts gardent leurs valeurs (brume 3,9 m / 0,55 s / 15 %, orbe 4,6 m / 2,0 s / attraction 5,7 / 38 dégâts sans ralentissement, Lance 0,88 s, Gravité 1,35 s).
- **But** : réduire l'écart de victoires entre Lance et Spores (5,2 points en réglage, 6,2 points sur le second jeu) avec un réglage léger d'XP et de seuil, sans relever les victoires globales.
- **Protocole** : `tests/sim.js` inchangé, `maxTime` 400 s, partie de chauffe, `Math.random = mulberry32(graine)` avant chaque partie, 3 blocs de 64 parties ; mêmes deux jeux de graines que le cinquième ajustement :
  - jeu de réglage : Lance 100000–100191, Spores 110000–110191, Gravité 120000–120191 ;
  - second jeu : Lance 200000–200191, Spores 210000–210191, Gravité 220000–220191.
- **Contrôles** : 24/24 parties rejouées à l'identique sur le build final (3 sorts × 2 jeux × graines 40–43 : issue, durée, niveau, éliminations, niveau 9). Gravité est identique une à une au build précédent (mêmes 120 victoires / 94 niveaux 9 en réglage et 119 / 95 sur le second jeu, mêmes blocs).
- **Avant / après sur les deux jeux** :

| Jeu (192 parties/sort) | Sort | Victoires avant | Victoires après | Niv. 9 avant | Niv. 9 après |
|---|---|---|---|---|---|
| Réglage | Lance | 117/192 (60,9 %) | 113/192 (58,9 %) | 80/192 (41,7 %) | 84/192 (43,8 %) |
| Réglage | Spores | 110/192 (57,3 %) | 113/192 (58,9 %) | 95/192 (49,5 %) | 95/192 (49,5 %) |
| Réglage | Gravité | 120/192 (62,5 %) | 120/192 (62,5 %) | 94/192 (49,0 %) | 94/192 (49,0 %) |
| Réglage | Total | 347/576 (60,2 %) | 346/576 (60,1 %) | 269/576 (46,7 %) | 273/576 (47,4 %) |
| Second jeu | Lance | 125/192 (65,1 %) | 122/192 (63,5 %) | 93/192 (48,4 %) | 86/192 (44,8 %) |
| Second jeu | Spores | 113/192 (58,9 %) | 114/192 (59,4 %) | 101/192 (52,6 %) | 109/192 (56,8 %) |
| Second jeu | Gravité | 119/192 (62,0 %) | 119/192 (62,0 %) | 95/192 (49,5 %) | 95/192 (49,5 %) |
| Second jeu | Total | 357/576 (62,0 %) | 355/576 (61,6 %) | 289/576 (50,2 %) | 290/576 (50,3 %) |
| Ensemble (384/sort) | Lance | 242/384 (63,0 %) | 235/384 (61,2 %) | 173/384 (45,1 %) | 170/384 (44,3 %) |
| Ensemble (384/sort) | Spores | 223/384 (58,1 %) | 227/384 (59,1 %) | 196/384 (51,0 %) | 204/384 (53,1 %) |
| Ensemble (384/sort) | Gravité | 239/384 (62,2 %) | 239/384 (62,2 %) | 189/384 (49,2 %) | 189/384 (49,2 %) |
| Ensemble (384/sort) | Total | 704/1 152 (61,1 %) | 701/1 152 (60,9 %) | 558/1 152 (48,4 %) | 563/1 152 (48,9 %) |

- **Écart de victoires** : réglage 62,5–58,9 % = **3,6 points** (7 parties ; Lance = Spores = 113), contre 5,2 points avant ; second jeu 63,5–59,4 % = **4,2 points** (8 parties), contre 6,2 avant ; ensemble 62,2–59,1 % = **3,1 points** (12 parties), contre 4,9 avant. L'écart Lance–Spores passe de 5,2 à 3,6 points (réglage) et de 6,2 à 4,2 points (second jeu).
- **Victoires globales** : 346/576 (60,1 %) en réglage, 355/576 (61,6 %) sur le second jeu, **701/1 152 (60,9 %)** sur l'ensemble, contre 347 / 357 / 704 (60,2 / 62,0 / 61,1 %) avant : aucune hausse (−1, −2 et −3 victoires). Ces taux restent dans la cible 57–64 % et sous les 64,6 % du cumul des deux runs précédents de 96 parties.
- **Niveau 9** : réglage 43,8–49,5 % = **5,7 points** (contre 7,8 avant) ; second jeu 44,8–56,8 % = **12,0 points** (contre 4,2 avant) : Lance monte moins souvent au niveau 9 (86 au lieu de 93) et Spores plus souvent (109 au lieu de 101) ; ensemble 44,3–53,1 % = **8,8 points** (contre 5,9 avant). La fréquence globale du niveau 9 reste stable : 273/576 (47,4 %), 290/576 (50,3 %), 563/1 152 (48,9 %). L'homogénéité du niveau 9 n'est donc plus garantie sur le second jeu ; elle n'était pas l'objet de ce sixième ajustement.
- **Stabilité par blocs (build final, 64 parties par sort et par bloc)** :
  - Réglage — bloc 0 : Lance 35/64 (niveau 9 : 27), Spores 42/64 (39), Gravité 40/64 (31) ; bloc 1 : 36 (26), 36 (29), 39 (28) ; bloc 2 : 42 (31), 35 (27), 41 (35).
  - Second jeu — bloc 0 : Lance 47/64 (34), Spores 38/64 (33), Gravité 34/64 (29) ; bloc 1 : 39 (28), 38 (34), 42 (30) ; bloc 2 : 36 (24), 38 (42), 43 (36).
- **Autres mesures (build final)** : réglage 8,40 éliminations par partie, durée médiane 278,35 s = 4:38 (moyenne 267,9 s = 4:28 ; min 21,9 s ; max 323,9 s = 5:24), niveau 2 moyen 8,45 s, niveau 3 moyen 28,47 s, niveau 6 médian 104,85 s = 1:45, niveau 9 médian 275,8 s = 4:36, vivants moyens 11,19 à 2 min / 6,44 à 4 min, hpMin moyen 0,50, XP totale moyenne 2 913. Second jeu : 8,67 éliminations, durée médiane 279,0 s = 4:39 (moyenne 274,1 s = 4:34 ; min 103,1 s = 1:43 ; max 321,0 s = 5:21), niveau 2 moyen 8,52 s, niveau 3 moyen 29,36 s, niveau 6 médian 104,6 s = 1:45, niveau 9 médian 275,6 s = 4:36, vivants 11,31 à 2 min / 6,26 à 4 min, hpMin 0,52, XP moyenne 3 039. Ensemble : 8,54 éliminations, durée médiane 278,6 s = 4:39, XP moyenne 2 976 (calculée avec les seuils 8→9 785 pour la Lance, 760 pour Spores, 560 pour Gravité). 0 violation du seuil bots, 0 bot descendu sur les 1 152 parties.
- **Essais écartés** (les petites variations de seuil ou d'XP déplacent les victoires de ±3 à ±17 parties sur les graines fixes, d'où de nombreux essais) :
  - Lance : XP ×1,32 (réglage 130 victoires, second jeu 108) ; XP ×1,30 + seuil 8→9 660 (réglage 134) ; seuil 8→9 780 ou 800 seul (réglage 112, mais second jeu 125–126) ; seuil 8→9 820 (réglage 110) ; XP ×1,333 + seuil 8→9 790 (112 / 124) ; XP ×1,332 + seuil 790 (108 / 118) ; XP ×1,334 + seuil 785 (117 / 122) ; XP ×1,335 + seuil 780 (117 / 123) ; seuils 1→2 et 2→3 relevés (réglage 119) ; seuil 7→8 700 + 8→9 720 (réglage 119). Retenu : XP ×1,333 + seuil 8→9 785 (réglage 113 / second jeu 122).
  - Spores : XP ×1,342 (114 / 118) ; ×1,345 (116 / 118) ; ×1,35 (118 / 123) ; ×1,342 + seuil 8→9 800 (111 / 116) ou 790–795 (110–111) ; seuil 8→9 730 seul (112 / 117) ; ×1,341 (111 / 116) ; ×1,3415 (112 / 117) ; ×1,343 + seuil 790–800 (réglage 116–117) ; ×1,344 + seuil 810 (113 / 121) ; seuils 1→2 ou 2→3 abaissés (réglage 119 / 116) ; seuils 7→8 620–650 + 8→9 800 (réglage 119 / 108) ; ×1,37 + seuil 830 (réglage 118). Retenu : XP ×1,3412 (réglage 113 / second jeu 114).
- **Conclusion** : l'écart de victoires est ramené à **3,6 points** sur le jeu de réglage et **4,2 points** sur le second jeu (3,1 points sur l'ensemble), contre 5,2 et 6,2 avant. Les victoires globales baissent légèrement (346 / 355 / 701 contre 347 / 357 / 704) et les ennemis restent strictement inchangés. Le niveau 9 reste stable en fréquence globale (48,9 %), mais il est plus dispersé sur le second jeu (12,0 points d'écart contre 4,2 avant) ; si une homogénéité stricte du niveau 9 sur ce jeu est exigée, il faudra un ajustement complémentaire ciblé sur le niveau 9.

### 9. Septième ajustement — niveau 9 de Spores (XP ×1,342, seuils 1→2 à 85 XP et 8→9 à 805 XP), revalidation des deux jeux

Build final : `script.js` sha1 `c6a1b3c031d46a9127dfc38791465532aa0708ba`, `index.html` sha1 `543715167c3751fad9e9f96f729dda234130e07e`. `node --check script.js` OK. Aucune publication.

- **Changement (joueur Spores uniquement)** : XP joueur Spores ×1,3412 → **×1,342** ; nouveau seuil 1→2 du joueur Spores à **85 XP** (au lieu de 90 ; `XP_PLAYER_SPORES_L2`) et seuil 8→9 du joueur Spores à **805 XP** (au lieu de 760 ; `XP_PLAYER_SPORES_L9`) dans `xpNeedFor`. Lance (XP ×1,333, seuil 8→9 785 XP) et Gravité (XP ×1,30, seuil 8→9 560 XP) sont inchangées par rapport au sixième ajustement ; aucun sort, aucun dégât, aucune règle de niveau des bots et aucun texte d'interface ne changent. Aucun levier de dégâts, de cadence, de portée ou de ralentissement n'est retenu.
- **Ennemis strictement inchangés** : `BOT_BASE_HP` 80, `BOT_TIER_HP` 1,0 / 1,1 / 1,25 / 1,4, `BOT_VS_BOT` 0,02 (0,04 en début de partie), `BOT_TO_PLAYER` 1,35, `XP_TABLE` inchangée, bots à ×0,62 pour l'XP. Les seuils 85, 805, 785 et 560 ne s'appliquent qu'au joueur (`e.isPlayer`) : les bots gardent toute la table `XP_TABLE` (1→2 à 115, 8→9 à 760). Leurs sorts gardent leurs valeurs (brume 3,9 m / 0,55 s / 15 %, orbe 4,6 m / 2,0 s / attraction 5,7 / 38 dégâts sans ralentissement, Lance 0,88 s, Gravité 1,35 s).
- **But** : garder l'écart de victoires à 3–4 points sur les deux jeux (idéalement ≤ 4,0 sur le second jeu) tout en rendant le niveau 9 homogène entre les sorts sur les deux jeux, sans relever les victoires globales ni toucher aux ennemis.
- **Protocole** : `tests/sim.js` inchangé, `maxTime` 400 s, partie de chauffe, `Math.random = mulberry32(graine)` avant chaque partie, 3 blocs de 64 parties ; mêmes deux jeux de graines :
  - jeu de réglage : Lance 100000–100191, Spores 110000–110191, Gravité 120000–120191 ;
  - second jeu : Lance 200000–200191, Spores 210000–210191, Gravité 220000–220191.
- **Contrôles** : sur le build final, les 768 parties Lance et Gravité des deux jeux sont identiques une à une à celles du sixième ajustement (mêmes blocs, mêmes victoires, mêmes niveaux 9 : Lance 113 / 122, Gravité 120 / 119) et les 384 parties Spores sont identiques une à une au candidat mesuré avant application (blocs 39/36/39 et 43/35/37, 114 / 115 victoires, 93 / 100 niveaux 9). Les résultats sont donc reproductibles à l'identique.
- **Avant / après sur les deux jeux** :

| Jeu (192 parties/sort) | Sort | Victoires avant | Victoires après | Niv. 9 avant | Niv. 9 après |
|---|---|---|---|---|---|
| Réglage | Lance | 113/192 (58,9 %) | 113/192 (58,9 %) | 84/192 (43,8 %) | 84/192 (43,8 %) |
| Réglage | Spores | 113/192 (58,9 %) | **114/192 (59,4 %)** | 95/192 (49,5 %) | **93/192 (48,4 %)** |
| Réglage | Gravité | 120/192 (62,5 %) | 120/192 (62,5 %) | 94/192 (49,0 %) | 94/192 (49,0 %) |
| Réglage | Total | 346/576 (60,1 %) | **347/576 (60,2 %)** | 273/576 (47,4 %) | **271/576 (47,0 %)** |
| Second jeu | Lance | 122/192 (63,5 %) | 122/192 (63,5 %) | 86/192 (44,8 %) | 86/192 (44,8 %) |
| Second jeu | Spores | 114/192 (59,4 %) | **115/192 (59,9 %)** | 109/192 (56,8 %) | **100/192 (52,1 %)** |
| Second jeu | Gravité | 119/192 (62,0 %) | 119/192 (62,0 %) | 95/192 (49,5 %) | 95/192 (49,5 %) |
| Second jeu | Total | 355/576 (61,6 %) | **356/576 (61,8 %)** | 290/576 (50,3 %) | **281/576 (48,8 %)** |
| Ensemble (384/sort) | Lance | 235/384 (61,2 %) | 235/384 (61,2 %) | 170/384 (44,3 %) | 170/384 (44,3 %) |
| Ensemble (384/sort) | Spores | 227/384 (59,1 %) | **229/384 (59,6 %)** | 204/384 (53,1 %) | **193/384 (50,3 %)** |
| Ensemble (384/sort) | Gravité | 239/384 (62,2 %) | 239/384 (62,2 %) | 189/384 (49,2 %) | 189/384 (49,2 %) |
| Ensemble (384/sort) | Total | 701/1 152 (60,9 %) | **703/1 152 (61,0 %)** | 563/1 152 (48,9 %) | **552/1 152 (47,9 %)** |

- **Écart de victoires** : réglage 58,9–62,5 % = **3,6 points** (7 parties : Gravité 120, Spores 114, Lance 113) ; second jeu 59,9–63,5 % = **3,6 points** (7 parties : Lance 122, Gravité 119, Spores 115), soit ≤ 4,0 points comme demandé et contre 4,2 avant ; ensemble 59,6–62,2 % = **2,6 points** (10 parties). L'écart reste dans la cible 3–4 points sur les deux jeux.
- **Niveau 9** : réglage 43,8–49,0 % = **5,2 points** (10 parties : Gravité 94, Spores 93, Lance 84), contre 5,7 avant ; second jeu 44,8–52,1 % = **7,3 points** (14 parties : Spores 100, Gravité 95, Lance 86), contre 12,0 avant ; ensemble 44,3–50,3 % = **6,0 points** (23 parties sur 384), contre 8,8 avant. La dispersion du niveau 9 est donc nettement réduite sur les deux jeux ; elle reste toutefois un peu au-dessus de l'idéal (≤ 5–6 points) sur le second jeu, où Lance (86) reste 14 parties sous Spores (100). Fréquence globale du niveau 9 : 271/576 (47,0 %), 281/576 (48,8 %), 552/1 152 (47,9 %).
- **Victoires globales** : 347/576 (60,2 %), 356/576 (61,8 %), **703/1 152 (61,0 %)**, contre 346 / 355 / 701 (60,1 / 61,6 / 60,9 %) au sixième ajustement, soit +1, +1 et +2 victoires (moins de 0,2 point). Elles restent dans la cible 57–64 % et ne dépassent pas celles du cinquième ajustement (347 / 357 / 704) ; aucune hausse n'a pu être évitée avec un couple trouvé.
- **Stabilité par blocs (build final, 64 parties par sort et par bloc)** :
  - Réglage — bloc 0 : Lance 35/64 (niveau 9 : 27), Spores 39/64 (33), Gravité 40/64 (31) ; bloc 1 : 36 (26), 36 (32), 39 (28) ; bloc 2 : 42 (31), 39 (28), 41 (35).
  - Second jeu — bloc 0 : Lance 47/64 (34), Spores 43/64 (37), Gravité 34/64 (29) ; bloc 1 : 39 (28), 35 (30), 42 (30) ; bloc 2 : 36 (24), 37 (33), 43 (36).
- **Autres mesures (build final)** : réglage 8,39 éliminations par partie, durée médiane 278,3 s = 4:38 (moyenne 268,5 s = 4:28 ; min 21,9 s ; max 325,0 s = 5:25), niveau 2 moyen 8,15 s, niveau 3 moyen 28,54 s, niveau 6 médian 104,55 s = 1:45, niveau 9 médian 275,8 s = 4:36, vivants moyens 11,17 à 2 min / 6,43 à 4 min, hpMin moyen 0,50, XP totale moyenne 2 918. Second jeu : 8,61 éliminations, durée médiane 278,55 s = 4:39 (moyenne 271,3 s = 4:31 ; min 99,5 s = 1:40 ; max 321,5 s = 5:22), niveau 2 moyen 8,30 s, niveau 3 moyen 28,85 s, niveau 6 médian 104,0 s = 1:44, niveau 9 médian 275,8 s = 4:36, vivants 11,35 à 2 min / 6,43 à 4 min, hpMin 0,52, XP moyenne 3 003. Ensemble : 8,50 éliminations, durée médiane 278,3 s = 4:38 (moyenne 269,9 s = 4:30), XP moyenne 2 960 (calculée avec les seuils 8→9 785 pour la Lance, 805 pour Spores, 560 pour Gravité, et 1→2 à 85 pour Spores). 0 violation du seuil bots, 0 bot descendu sur les 1 152 parties.
- **Essais écartés** (les petites variations d'XP, de seuil ou de sort déplacent les victoires de ±3 à ±17 parties sur les graines fixes, d'où de nombreux essais ; chaque candidat est mesuré sur les 192 graines du jeu de réglage, puis sur le second jeu s'il approche la cible) :
  - Lance : le réglage du sixième ajustement (XP ×1,333, seuil 8→9 785) reste le seul qui donne 113 victoires en réglage avec 122 sur le second jeu (niveau 9 84 / 86). Essayés sans succès : seuil 8→9 760, 765 ou 770 (réglage 113 / 112 / 112, second jeu 125 / 123 / 123), 780 (112 / 125, niveau 9 80 / 92), 800 (112 / 126), 820 (110 / 125) ; seuil 7→8 600, 605, 610, 620 ou 630 (réglage 114 à 123, second jeu jusqu'à 128) ; seuils 1→2 / 2→3 (110 + 230, 215, 95) ; cadence 0,46, 0,47, 0,475 ou 0,48 (réglage 117, 117, 114, 114 ; second jeu 114 pour 0,475–0,48) ; dégâts ×0,96, ×0,97, ×0,98 (réglage 116 / 131 / 120 ; second jeu 127 pour ×0,96) ; portée 0,34–0,36 s (réglage 124–125) ; combinaisons XP ×1,330–1,342 avec seuils 740–790 et cadence ou dégâts (réglage 112 à 130, jamais 113 avec 121–122 et niveau 9 ≥ 89).
  - Spores : XP ×1,342 + seuil 8→9 800 + seuil 1→2 85 (réglage 113 / second jeu 116, niveau 9 93 / 100) ; seuil 805 + 1→2 85 (retenu : 114 / 115, 93 / 100) ; seuil 806 ou 808 + 1→2 85 (réglage 114) ; seuil 802–803 + 1→2 85 (réglage 113 / second jeu 116) ; seuil 805 + 1→2 84 ou 86 (réglage 106 / 119) ; seuil 800 + 1→2 80 ou 87 (réglage 116 / 120) ; seuil 7→8 620–655 ou seuil 2→3 170–195 ; XP ×1,341 à 1.344 avec seuils 750–810 (réglage 109 à 121 ; ×1,344 + 810 : 113 / 121) ; ralentissement 0,67 ou 0,71 (114 / 121 et 105), rayon 5,4 (108), DPS ×0,99 (110), seuils 1→2 70 (119). Retenu : XP ×1,342, seuil 1→2 85, seuil 8→9 805.
- **Conclusion** : l'écart de victoires reste dans la cible **3,6 points sur le jeu de réglage et 3,6 points sur le second jeu** (2,6 points sur l'ensemble), avec un niveau 9 plus homogène sur les deux jeux (5,2 points en réglage et 7,3 points sur le second jeu, contre 5,7 et 12,0 avant ; 6,0 points sur l'ensemble contre 8,8). Les ennemis restent strictement inchangés. Deux limites sont signalées honnêtement : le second jeu garde 7,3 points d'écart de niveau 9 (Lance 44,8 %, Spores 52,1 %) et les victoires globales augmentent de 1 à 2 parties par rapport au sixième ajustement (347 / 356 / 703 contre 346 / 355 / 701), tout en restant sous celles du cinquième (347 / 357 / 704).

### Preuve
- `captures/v148-viseur-tactile.png` — téléphone 844×390 (`?touch=1`), viseur jaune constant au centre de l'écran, HUD et boutons tactiles visibles.

## 16. Écran de chargement — v149 (19 décembre 2026)

Build : `index.html` sha1 `a475b71e259efe10042d8f97e2381be9d3ed3423`, `style.css` sha1 `b2928917f6d1f64ad04aa8b9af1e21d0143b496d`, `script.js` sha1 `133269c4eb8c1d66e6e3b0463a7f533322ad3156`, `chargement.webp` sha1 `739699592e2dc236c27e95a299f3eff6ca3bd564`. `node --check script.js` OK.

- **Changement** : écran de chargement plein écran `#loading-screen` (z-index 150, sous `#rotate-device` à 200) affiché dès l'ouverture de la page avec l'image d'origine `chargement.webp` (2048×1152, WebP, 778 386 octets ; copie exacte du fichier « Couverture Runefall Arena 3D.webp » du dossier Drive partagé), le texte « Chargement de l'arène… » et une barre animée (fixe si `prefers-reduced-motion`). L'image est préchargée (`<link rel="preload" as="image" fetchpriority="high">`) et affichée en `object-fit: cover`.
- **Retrait** : dans `script.js`, `hideLoadingScreen()` est appelée après le premier `renderer.render(scene, camera)` de `frame()` ; l'écran passe en fondu (0,45 s, `opacity` + `visibility`) puis est retiré du DOM après 700 ms.
- **Versions** : `style.css?v=149`, `script.js?v=149` et `chargement.webp?v=149` dans `index.html`. Aucun changement de gameplay, d'équilibrage, de sort ou d'ennemi : `script.js` ne reçoit que le retrait de l'écran de chargement. Les 1 152 parties de la v148 n'ont pas été rejouées (changement visuel).
- **Vérification navigateur (1280×720)** : avant l'exécution de `script.js`, `#loading-screen` est visible, l'image est chargée (`naturalWidth` 2048, `naturalHeight` 1152) et le pied « Chargement de l'arène… » est centré en bas ; après exécution, `window.__runefall` est présent, `#loading-screen` est retiré du DOM et le menu est visible, sans erreur console. Capture : `captures/v149-ecran-chargement.png`.
- **Publication** : dépôt GitHub `Hiyod02/runefall-arena-3d` (branche `main`) mis à jour avec les fichiers du jeu (dont `chargement.webp`) et le zip `runefall-arena-3d-v3.2.zip` régénéré (6 fichiers, README et chargement.webp inclus).
