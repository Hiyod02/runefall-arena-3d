# Runefall Arena 3D — v256 « Dessous de la map : transparence par occlusion »

**Version officielle v256** (24 décembre 2026) : build `256-r1` en ligne sur itch.io (`https://hiyod02.itch.io/runefall-arena-3d`, page encore en mode Restreint avec mot de passe) et dépôt GitHub `Hiyod02/runefall-arena-3d` de nouveau **public**, branche `main` au commit `419cdca` (v256). Rien de ce qui était validé n'a été refait (menu skin, HUD messages, attaques, bots, mode développeur, triples purs).

## Mise en ligne officielle (24 décembre 2026)

- **GitHub** : dépôt `Hiyod02/runefall-arena-3d` repassé en **public** (visible sans compte : page HTTP 200, API `"private": false`, `"visibility": "public"`). Branche `main` : commit **`419cdca3f4c9c43be5956af07ec65ebdd98463bc`** « v256 : transparence par occlusion des decors, brume de zone et anneaux (version officielle) » (poussé par le workflow temporaire `push-v256`, retiré depuis) ; cette section est ajoutée par le commit de documentation suivant. Fichiers en ligne identiques au disque : `index.html` sha256 `7843ff1b…` (8 liens `?v=256&r=1`), `script.js` sha256 `3244db2d…` (850 024 octets), `style-v255.css` sha256 `63f53b2e…`, `README.md` sha256 `48f43383…` (en-tête v256). Ajouts : `style-v252.css`, `style-v253.css`, `style-v255.css`, `RAPPORT-v252.md` à `RAPPORT-v256.md`, `tests/v256/` (17 fichiers). `assets/`, `vendor/`, `style.css`, `style-vue.css`, `style-v250.css`, `style-v251.css` : inchangés et identiques. Description du dépôt mise à jour (v256) et lien vers la page itch.io.
- **itch.io** : build **`256-r1`** (#2856230, upload #21757520, état `completed`) sur `https://hiyod02.itch.io/runefall-arena-3d`. Sans mot de passe, la page répond toujours HTTP 200 avec `game_password_page` et sans `game_drop` : elle reste en mode **Restreint** avec mot de passe. Le réglage se fait dans le tableau de bord itch.io, page du jeu → **Edit** → section **Visibility & access** (bas de page) → **Public** ; Butler et la clé API ne permettent pas de modifier une page, et la connexion au compte itch.io n'est pas accessible ici.

## Publication privée initiale sur itch.io (24 décembre 2026)

- **Butler** : `hiyod02/runefall-arena-3d:html5`, version **`256-r1`**, build **`#2856230`** (précédent `#2840391`), upload `#21757520`, état `completed` (406 fichiers, 20 dossiers).
- **Archive** : `runefall-arena-3d-v256-itch.zip` — 426 entrées (406 fichiers, 20 dossiers), 19 987 704 octets, sha256 `5387a152911256a5bd28addb64c9fecd16955a296d649c845c8a73b5042a032c` (base v255 + `index.html`, `script.js` ; les 404 autres fichiers sont identiques à la v255). `index.html` : 8 liens `?v=256&r=1`.
- **Page** : https://hiyod02.itch.io/runefall-arena-3d — sans mot de passe : HTTP 200, `game_password_page` présent, aucun cadre de jeu → **toujours protégée par mot de passe, rien en public**. Aucun réglage de visibilité n'a été modifié ; seul le build HTML5 a été remplacé.
- **Build en ligne vérifié** : récupéré avec Butler (`butler fetch`) puis comparé au disque : `script.js` sha256 `3244db2d…`, `index.html` sha256 `7843ff1b…` identiques.
- **Page ouverte dans le navigateur cloud** avec le secret `ITCH_PAGE_PASSWORD` (valeur jamais écrite dans un fichier ni affichée) : iframe réelle `https://html-classic.itch.zone/html/21757520-2856230/index.html`, `script.js?v=256&r=1`, `style-v255.css?v=256&r=1`, bouton plein écran → jeu en **844×390**.
- **GitHub** : non touché lors de cette étape privée (dernier commit local `6e1941a`, inchangé) ; version officielle alors inchangée (v249).

## Cause du bug

1. **Décors opaques** : la v255 ne fondait que par **étage** (`hideU1`/`hideU2`, groupes fusionnés des terrasses et du sommet). Les décors individuels — 61 props `decor-map-*.png` (cristal violet, muret lilas, statue, arches, arbres…), 70 obstacles, rampes, rochers, cristaux — n'étaient dans aucun groupe effaçable et gardaient leurs matériaux d'origine. Aucun test caméra→joueur n'existait.
2. **Voile blanc** : le mur de brume de limite de zone était un cylindre vertical opacité 0,105 / 0,055, encore **abaissé à 0,30** sous l'arène ; la brume de points restait allumée.
3. **Anneaux blancs** : `updateEffects(dt)` n'était **jamais appelée** dans `updateGame`. Les anneaux d'effet (`fxGroup`) et de zone (`zonesGroup`) n'étaient donc jamais retirés et s'accumulaient sans fin. La durée de `spawnRing` n'était pas plafonnée.

## Correction

- **Occlusion caméra→joueur** (`decorOccluders`, v256) : chaque décor effaçable a ses **propres matériaux clonés** (jamais partagés). Test AABB sur le segment caméra→joueur (hauteurs +0,8 / +1,5 / +2,0 m, tMax 0,995). S'il masque le joueur (ou s'il est au-dessus de lui, règle d'étage conservée), il passe à l'**opacité 0,16** (0,15–0,2 max), `depthWrite` coupé, `transparent`, `alphaTest` 0, puis **retour doux** à l'identique (opacité 1, `transparent=false`, `depthWrite=true`). Personnage, ennemis et cristaux d'XP restent hors système (100 %). Collisions inchangées.
- **Limite de zone** : mur vertical à **0,035 / 0,016** max, `depthWrite` désactivé, sans abaissement ni 0,30 ; il s'efface à **0,006 / 0,003** quand le joueur est sous l'arène **ou** quand le mur est entre la caméra et le joueur (`segCrossesCircle`). Brume de points à 0 sous l'arène. L'anneau au sol et le message HUD sont conservés.
- **Anneaux** : appel `updateEffects(dt)` ajouté dans `updateGame` ; durée plafonnée à **1 s** dans `spawnRing` ; chaque anneau est retiré du groupe et libéré (`disposeObject3D`) à la fin ; les anneaux de zone partent avec leur groupe.

## Objets enregistrés et opacité

- **274 décors individuels**, **379 matériaux clonés** : 61 props `decor-map-*.png` ; 70 obstacles (11 arbres, 9 colonnes, 4 obélisques, 14 rochers, 7 ruines, 3 statues, 4 piliers, 10 supports, 8 grands) ; 4 rampes (tablier) + 4 structures de rampe (piliers, poteaux, orbes) ; 96 rochers de bordure ; 39 cristaux décoratifs. S'y ajoutent le coffre du sommet (1 objet, 11 matériaux), 9 décors dynamiques et 13 halos → **297 objets** au total. **Opacité d'effacement : 0,16.**
- **Non enregistrés (et pourquoi)** : terrains et dalles des étages (fondus par étage à 0,065–0,10 quand le joueur est dessous) ; décalques plats, chemins de pierre au sol, bandes/anneaux runiques, ombres au sol, marques d'autel et pièges (au ras du sol, ne peuvent pas masquer le joueur) ; touffes d'herbe instanciées, poussières, étoiles, points (minuscules) ; faisceaux verticaux de portails/rampes (additifs fins, éléments de jeu). Le **cristal violet** au même étage ne peut pas passer entre la caméra et le joueur : son socle de collision repousse le joueur (~1,6 m) et la caméra plongeante passe au-dessus ; sous la carte il est bien effacé (opacité 0,16). Les sprites Nexus/Drive ne sont pas construits (fonctions jamais appelées).

## Preuves locales (navigateur, 844×390, mode téléphone `MOBILE_Q`)

| Preuve | Résultat | Capture |
|---|---|---|
| Bord sud (2,5 ; 40,5), **au-dessus** alt 1 | 0 décor effacé, **274/274 opaques 100 %**, joueur (422,217) visible | `tests/v256/v256-01-dessus-opaque.png` |
| **Même endroit, dessous** alt 0 | **141 décors effacés à 0,160**, `depthWrite=false`, transparent ; 133 restants opaques 100 % ; joueur (422,228) bien visible ; brume 0,006/0,003, points 0, plus aucun voile | `tests/v256/v256-02-dessous-transparent.png` |
| Derrière la statue alt 1 (occlusion seule) | 1 seul décor effacé (statue, 0,161, `dw=false`), `hideU1/U2=false`, 273 autres opaques 100 % ; retour à 274/274 opaques 100 % | `v256-03a-devant-statue-opaque.png`, `v256-03b-derriere-statue.png` |
| Sous la rampe hors arène (0 ; 44,5) | 2 décors effacés (tablier + piliers/poteaux, 0,160), `hideU1=false`, 272 autres opaques 100 % | `v256-03c-sous-rampe.png` |
| Sous l'arène (t = 3:22, anneau r = 40) | 139 décors effacés (0,162) ; brume 0,006/0,003 ; **anneau de zone lisible au sol** (r 40, opacité 0,81–0,83) + message « Zone sûre · centre à 36 m » ; aucun voile | `v256-04-sous-arene-sans-voile.png` |
| Limite hors arène | caméra dans la zone : mur 0,035/0,016, `wallFade=0` ; caméra hors zone (segment traverse) : `crossing=true`, `wallFade=1`, 0,006/0,003 | `v256-05-limite-faible.png`, `v256-06-limite-traversee.png` |
| Anneaux après combat | 6 combos (fff, vve, fe, eef, fev, vvv) : durée max **1,0 s**, anneaux blancs compris ; tous les fx/zones à 0 (1,3–5,5 s). 12 sorts rapides : 17 anneaux fx + 12 zones → **0 après 2,6 s** (`fxGroup` vide, `dbgFx={0}`, `counts.effects=0, zones=0`). 24 sorts de plus : géométries stables 502, textures 62, programmes 32 → aucun anneau accumulé | `v256-07-apres-combat.png` |

- **Console** : 0 erreur, 0 exception, 0 rejet sur toute la session (hooks `error`, `unhandledrejection`, `console.error`).
- **Performances** (même VM, avant → après v256) : rendu 3,63 → 3,25–3,90 ms ; appels 194 → 124–215 ; jeu 0,19–0,27 ms ; animations env 0,104 → 0,148 ms (les 274 tests d'occlusion coûtent ~0,04 ms). Mode téléphone conservé (`MOBILE_Q`, pas d'AA, pas d'ombres, dpr 1). FPS cloud bridé (rAF ~5,5–8,6) non significatif.
- Détail chiffré : `tests/v256/verifs-v256.json`.

## Test du build en ligne 256-r1 (page itch.io privée, 844×390)

| Preuve | Résultat | Capture |
|---|---|---|
| Bord sud (2,5 ; 40,5), **au-dessus** alt 1 | 0 effacé, **274/274 opaques 100 %**, `hideU1/U2=false` | `tests/v256/itch-256-01-dessus-opaque.png` |
| **Même endroit, dessous** alt 0 | **141 effacés à 0,160** (`depthWrite=false`, transparent), 133/133 opaques 100 %, `hideU1/U2=true` ; brume **0,006/0,003**, points 0, `wallFade=1`, aucun voile | `tests/v256/itch-256-02-dessous-transparent.png` |
| Statue alt 1 (occlusion seule) | derrière (23,6 ; 23,2) : **1 effacé** (statue tier 1, 0,160, `dw=false`), 273/273 opaques ; devant (23,6 ; 29,2) : 0 effacé, 274/274 opaques | `itch-256-03a-devant-statue-opaque.png`, `itch-256-03b-derriere-statue.png` |
| Sous l'arène (t = 3:23, anneau r = 40) | 139 effacés (0,16), `hideU1/U2=true` ; brume 0,006/0,003, points 0, `crossing=true` ; **anneau au sol r 40 visible (opacité 0,96)** + « Zone sûre · centre à 36 m » ; aucun voile | `tests/v256/itch-256-04-sous-arene-sans-voile.png` |
| Anneaux après combat | 6 combos : durée max mesurée **0,95 s** (blancs compris) ; 24 sorts rapides : jusqu'à 112 anneaux/effets et 11 blancs au pic, puis **tout à 0 après 3,5 s** (`fxGroup` vide, `dbgFx` 0, `counts.effects=0, zones=0`) ; géométries 509→509→509, textures 61, programmes 33 | `tests/v256/itch-256-07-apres-combat.png` |

- **Console** (page itch.io + iframe réelle) : **0 erreur, 0 exception** ; seuls messages : avertissements d'iframe itch.io (`monetization`, `xr`, `allowfullscreen`) et messages de performance WebGL `ReadPixels` pendant les captures.
- Détail chiffré : `tests/v256/verifs-itch-256.json`.

## Fichiers

`script.js` (occlusion, brume, anneaux), `index.html` (liens `?v=256&r=1`), `runefall-arena-3d-v256-itch.zip` (archive poussée), `tests/v256/*.png` (9 captures locales + 6 captures de la page itch.io, toutes 844×390), `tests/v256/verifs-v256.json`, `tests/v256/verifs-itch-256.json`, `RAPPORT-v256.md`. Sauvegarde avant édition : `backups/v256-avant-20261223-191945/`.
