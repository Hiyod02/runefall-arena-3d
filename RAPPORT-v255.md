# Runefall Arena 3D — Rapport v255

23 décembre 2026. Complément privé à la v254 en ligne sur itch.io (page protégée par mot de passe, jamais publique). Jeu original, aucune publicité, aucun argent réel. La version officielle reste la v249 ; le dépôt GitHub public n'a pas été modifié. Rien de ce qui était validé n'a été refait (téléporteurs, skins texturés, Grimoire Éther hors cercle, saut retiré, bouton développeur 12345).
Preuves : `tests/v255/` — 13 captures 844×390, `verifs-v255.json`, `console.txt` (0 erreur, 0 exception).
Archive : `runefall-arena-3d-v255-itch.zip` — 426 entrées, 19 978 689 octets, sha256 `e9f2c9aa96632661e96ccb23d1161efb3a94d0f5f945f86d6f1f4d80c55bf27f` (base v254 + `index.html`, `script.js`, `style-v255.css`).
Butler : `hiyod02/runefall-arena-3d:html5` version `255-r1`, build `#2840391` (précédent `#2838937`). Page itch.io vérifiée : HTTP 200, `game_password_page` présent (toujours protégée par mot de passe, rien en public).

## Les 8 points

| # | Demande | Résultat | Preuve |
|---|---|---|---|
| 1 | Mode développeur : tous les skins, équipements, pouvoirs en couleur | **Fait.** Code `12345` → 9/9 héros, 63/63 skins, 63/63 équipements, 20/20 pouvoirs du Grimoire en couleur (« 20/20 pouvoirs utilisés »). Conservé après rechargement. | `v255-00-menu-dev.png`, `v255-01-dev-heros.png`, `v255-02-dev-grimoire.png`, `v255-03-dev-equipements.png` |
| 2 | Menu skin : le skin sélectionné, gris si non possédé | **Fait.** Aperçu en grand du héros sélectionné ; Pip possédé en couleur, Mira non possédée en gris avec badge « Non possédé ». | `v255-04-menu-skin-selectionne.png`, `v255-05-skin-non-possede-gris.png` |
| 3 | Menu skin : un seul personnage propre, vraies textures | **Fait.** Un seul plan billboard (1 image) : le personnage équipé (skin + armure + arme) sur son socle, plus de planches croisées empilées. | `v255-00-menu-dev.png`, `v255-04-menu-skin-selectionne.png` |
| 4 | En partie : enlever l'indicateur de pouvoirs à gauche | **Fait.** `#elements-hud` masqué (`display: none`) ; le combo reste sur le bouton d'attaque (ex. Feu+Feu+Feu = Cœur de Fournaise). | `v255-06-hud-sans-pouvoirs.png` |
| 5 | Trop d'écriture au milieu : messages petits, en haut à gauche | **Fait.** Objectif, toast de zone, alertes brume/pulse et liste des messages : colonne à gauche (x = 8), 8,5 à 9 px, sous la vie. Centre de l'écran libre. | `v255-06-hud-sans-pouvoirs.png`, `v255-11-bots.png` |
| 6 | Attaques : que des attaques qui avancent, équilibrées, brume lisible | **Fait.** 0 télégraphe au sol sur les 19 sorts testés. Projectiles (lames, éclats, orbes, grosses boules de feu), vagues (eau, vapeur, brume, tornade, serpent, dash). Courte portée = plus de dégâts (Cœur de Fournaise 30, zone 4,4 m ; Source Bouillante 16 ; Équilibre d'Éther 19), longue portée = moins (Lame de Marée 13 à 17 m, Brume 6/tick à 12 m, Éclats de glace 5,5 à 22 m). Brume : anneau de départ au lanceur + couloir de visée, nuage qui glisse (4,2 m à 0,34 s, touche le bot à 7 m, dégâts visibles), double anneau sur la cible. | `v255-07-brume-depart.png`, `v255-08-brume-impact.png`, `v255-09-vague-eau.png`, `v255-10-boule-de-feu.png` |
| 7 | Bots : 1 ou 2 max sur le joueur, le reste entre eux | **Fait.** Plafond strict par étage (1 à l'étage 0, 2 aux étages 1 et 2), les autres bots se ciblent entre eux, répulsion douce sous 4,4 m. Mesures : max 1 sur le joueur à l'étage 0, max 2 aux étages 1 et 2 ; 16 à 19 bots en duel ; 0 à 2 bots non ciblants proches du joueur sur 85 échantillons. | `v255-11-bots.png`, `verifs-v255.json` § 7 |
| 8 | Sous la carte : décors Nexus en transparent, y compris `decor-map-*.png` | **Fait.** Sous l'arène : 85 matériaux des étages hauts fondus (opacité 0,055), toit 0,07, 9 décors animés + 13 halos Nexus fondus (22/22). Plus aucun décor opaque ni arc doré sous la carte. | `v255-12-dessous-transparent.png` |

## Fichiers modifiés

- `script.js` — déblocages complets du mode développeur et réparation au chargement ; aperçu unique du héros (`CHAR_SKIN_FAMILY`, `heroRealHtml`) ; menu 3D à un seul plan (`buildMenuSingleHero`, 4 vues) ; nouveaux sorts avancés (`spawnHeavyShot`, `spawnAdvCloud`, `spellDir`, `createTornado`/`spawnFlameSerpent` mobiles, orbe d'éther au contact) + aide à la visée `advance` ; plafond de ciblage des bots (`enforcePlayerTargetCap`, `countBotsOnPlayer`, préférence pour les duels) ; fondu des décors Nexus sous l'arène (`decorDyn`, `decorHalos`, `underState.decorFaded`).
- `style-v255.css` — ajouté : aperçu skin (gris + badge « Non possédé »), `#elements-hud` masqué, messages et alertes en haut à gauche.
- `index.html` — lien `style-v255.css`, versions `?v=255&r=1`.

## Vérifications

- `node --check script.js` : OK.
- Navigateur (Chromium, 844×390), console : 0 erreur, 0 exception (seul message : champ mot de passe hors formulaire, DOM du navigateur, préexistant).
- Détail chiffré dans `tests/v255/verifs-v255.json`.

## Limites

- Les mesures des bots sont des instantanés sur 85 s de jeu simulé (3 étages), pas une garantie théorique : le plafond est appliqué à chaque image, donc jamais plus de 1 (étage 0) ou 2 (étages 1-2) bots ne ciblent le joueur.
- Les télégraphes au sol ont été retirés pour les 19 sorts ; les indications de visée (couloir + cercle d'impact en bout de portée) restent affichées avant le tir.

## Test du build en ligne 255-r1 (23 décembre 2026)

- Page itch.io : HTTP 200, formulaire `game_password_page` présent, aucun cadre de jeu dans le HTML → toujours protégée par mot de passe, rien en public. **La page n'a pas pu être ouverte** : le mot de passe n'est pas connu.
- Build en ligne récupéré avec Butler (`butler fetch hiyod02/runefall-arena-3d:html5`) : build **#2840391**, version **255-r1**, état `completed`, 406 fichiers. `script.js`, `index.html` et `style-v255.css` identiques au disque (mêmes SHA-256 : `1503376b…`, `d19e3325…`, `63f53b2e…`).
- Ce build exact, servi tel quel sur le serveur d'aperçu, a été testé dans Chromium en 844×390 : 0 erreur, 0 exception, 174 ressources (173 × HTTP 200, 1 × HTTP 204, 0 en 4xx/5xx).
- Les 8 points sont conformes : développeur 12345 (20/20 pouvoirs, 63/63 skins, 63/63 équipements, 9/9 héros, 20 nœuds `is-found`, conservé après rechargement) ; skin sélectionné en grand, Mira non possédée grise + badge « Non possédé », Pip en couleur ; un seul personnage ; `#elements-hud` masqué et combo sur le bouton d'attaque ; objectif (8, 66 ; 8,5 px), alertes (8, 86 ; 9 px), toasts (8, 108 ; 9 px), centre libre ; 19 sorts touchent, 0 télégraphe, tous avancent (brume : 4,5 m à 0,3 s, 6,12 par contact, fin 11,78 m), guides `advance` / `cone` / `dash` / `line` ; bots plafonnés à 1 (étage 0) et 2 (étages 1-2), 16 à 19 bots en duel ; sous l'arène 85 matériaux + 9 décors + 13 halos fondus (22/22), retour au sol opaque.
- Détail : `tests/v255/verifs-itch-r1.json`. Captures : `tests/v255/itch-255-r1-menu.png`, `itch-255-r1-grimoire.png`, `itch-255-r1-skin-gris.png`, `itch-255-r1-skin-couleur.png`, `itch-255-r1-hud.png`, `itch-255-r1-dessous.png`, `itch-255-r1-bots.png` (toutes 844×390).
- Limite : test du build en ligne hors du cadre de la page (mot de passe inconnu) et sans téléphone physique.

## Test de la page itch.io privée elle-même (23 décembre 2026)

- Page ouverte dans le navigateur cloud avec le secret `ITCH_PAGE_PASSWORD` (valeur jamais écrite dans un fichier ni affichée). Sans mot de passe : HTTP 200, `game_password_page` présent. Après mot de passe : titre « Runefall Arena 3D by Hiyod02. », bouton « Run game » cliqué.
- Iframe réelle chargée : `https://html-classic.itch.zone/html/21757520-2840391/index.html?v=1798042541` (build **#2840391 = 255-r1**), 640×360 dans la page, `script.js?v=255&r=1` + `htmlgame.js` d'itch.io, CSS `?v=255&r=1`.
- Bouton plein écran itch.io (`.fullscreen_btn`) : clic → `document.fullscreenElement` = l'iframe, jeu en **844×390** ; sortie → iframe 640×360, jeu jouable aussi dans l'iframe normale.
- Les 8 points sont conformes dans l'iframe réelle : développeur `12345` (20/20 pouvoirs, 63/63 skins, 63/63 équipements, 9/9 héros, 20 nœuds `is-found`, conservé après rechargement de l'iframe) ; Mira non possédée grise + badge « Non possédé », Pip en couleur ; un seul personnage (`hero3d` 330×380, 0 sprite) ; `#elements-hud` masqué, combo sur le bouton d'attaque ; objectif (8, 66 ; 8,5 px), alertes (8, 86 ; 9 px), toasts (8, 108 ; 9 px) ; 19 sorts touchent, 0 télégraphe, tous avancent (brume : 4,5 m à 0,3 s, 6,12 au premier contact, fin 11,79 m), guides `advance` / `cone` / `dash` / `line` ; bots plafonnés à 1 (étage 0) et 2 (étages 1-2), 18 à 19 bots en duel, 0 bot non ciblant à moins de 4,4 m ; sous l'arène 85 matériaux + 9 décors + 13 halos fondus (22/22), retour au sol opaque.
- Console : 0 erreur, 0 exception dans le jeu (110 ressources : 108 × HTTP 200, 2 × statut 0, 0 en 4xx/5xx) ; page itch.io : seulement un message `[verbose]` et 3 avertissements d'iframe (`monetization`, `xr`, `allowfullscreen`), sans erreur.
- Détail : `tests/v255/verifs-itch-page-r1.json`. Captures : `tests/v255/itch-page-ouverte.png`, `itch-page-844x390.png`, `itch-page-fullscreen.png`, `itch-page-menu.png`, `itch-page-grimoire.png`, `itch-page-skin-gris.png`, `itch-page-hud.png`, `itch-page-dessous.png`, `itch-page-bots.png`, `itch-page-iframe-normale.png`.
- Rien publié : page toujours protégée par mot de passe pour un visiteur sans mot de passe, build inchangé #2840391 / 255-r1, aucun envoi Butler ni GitHub.
