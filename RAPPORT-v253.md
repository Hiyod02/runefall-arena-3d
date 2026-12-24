# Runefall Arena 3D — v253 (r1) : dessous transparent, téléporteurs, skins réels, Éther

23 décembre 2026. Complément à la v252 en ligne sur itch.io. Jeu original, aucune publicité, aucun argent réel. La version officielle reste la v249 ; la v253 est publiée en privé (page itch.io protégée par mot de passe, vérifiée). Le dépôt GitHub public n'a pas été modifié. Menu, boutique 3 coffres et cristaux petits ne sont pas refaits.

## 1. Sous l'arène : décor et sols spéciaux transparents
- Décor, falaises, rives, rampes, chemins, pièges, cristaux et sols spéciaux des étages 1 et 2 regroupés dans un calque à part (71 matériaux suivis dans `upperFadeMats`).
- Sous l'arène (alt. 0, r < 43) : calque au-dessus fondu à 0,066 d'opacité (sans écriture de profondeur) → le joueur, les ennemis et les cristaux du dessous restent visibles. Au spawn ou en sortant (r ≥ 43) : opacité 1, tout redevient opaque. Sous le sommet depuis les terrasses (alt. 1, r < 26,2) : seul l'étage 2 est fondu (35 matériaux) ; sur le reste des terrasses : opacité 1.
- Correction en cours de vérification : le premier jet réutilisait `hideT2` (qui masque tous les toits de l'étage 2 partout sous alt. 2) et fondait donc tout l'étage 2 même sur les terrasses. Remplacé par deux conditions ciblées `hideU1` / `hideU2`.

## 2. Téléporteurs sous l'arène vers les terrasses
- Deux nouveaux portails sous l'arène : `p0c` (0, 27) et `p0d` (0, −27), couleur cyan `0x5ff2ff`, arrivée sur les terrasses à (0, 33,5) et (0, −33,5).
- Visuel renforcé : anneau + halo au sol, faisceau, flèche lumineuse animée, lueur et cœur de faisceau plus marqués.
- Joueur : `p0c` marche de (0, 21,5 ; alt. 0) → arrivée alt. 1 à z 39,2 ; `p0d` → alt. 1. Bot de test placé sur `p0c` (temps 80 s) → alt. 1 à (1,9 ; 33,1), cooldown 6,03 s. Les bots utilisent donc bien les nouveaux portails.

## 3. Skins avec les vraies textures (plus de cartoon)
- Personnage en partie et dans le menu : paper-doll à 4 vues réelles du Drive (`skin-<fam>-{avant,droite,arriere,gauche}.webp`), armure superposée avec `armure-<fam>-*`, arme Nexus en sprite ; modèle 3D masqué pour garder les animations. Mode `drive-real`.
- `Héros & tenues` (menu des skins) : l'ancien SVG plat est remplacé par l'aperçu réel `.hero-real-doll` (skin + armure + arme équipés, images 512×512 du Drive/Nexus).
- Exemple vérifié avec armure Phénix, arme Lance-Orage, chapeau Abysse : `skin-abysse-avant.webp` + `armure-phenix-avant.webp` + `nexus-arme-lance-orage.webp`, vues avant/droite/arrière/gauche. 90 fichiers d'armures Drive présents (15 familles × 6 vues).

## 4. Équilibre d'Éther hors du cercle
- Nœud `fev` placé à x 92 %, y 7 % (en haut à droite, hors du cercle) avec la classe `grc-node-outside` ; `inCircle: false`, `special: true`.
- Mesures 844×390 : nœud x 356–386, y 51–71 ; cercle x 60–398, y 37–375 (centre 229, 206 ; rayon 169 px). Distance du centre au nœud : 203 px > 169 px, donc entièrement dehors.
- Fiche : « NIVEAU 7 EN PARTIE · HORS DU CERCLE · EN HAUT À DROITE · TRIPLE ».

## 5. Pouvoirs tous bien visibles (20 sorts vérifiés)
- Avant l'attaque : guide de visée au sol permanent pour les 20 sorts — cercle à rayon réel + trajectoire + flèches animées pour les sorts à zone, cône pour Jet torrentiel, couloir pour Lame de Marée, dash pour Pas de Tempête, ligne + flèche pour les 4 attaques de base et les projectiles.
- Au lancer : traînée lumineuse + flèches animées du lanceur vers la cible (présente pour les 20 sorts), avec cercle d'arrivée et flèche de déplacement pour Tornade, Serpent et Équilibre d'Éther.
- Télégraphe : disque plus opaque, liseré blanc extérieur, colonne lumineuse verticale au centre, durée 0,8 s.
- Zones d'effet : Vapeur, Nuage de Braise, Brume Tourbillonnante, Tornade et Serpent ont maintenant un double anneau de bordure (blanc + couleur) animé, un dôme et des volutes plus opaques ; impacts et zones colorées renforcés.
- Matrice des 20 sorts (guide, traînée, télégraphe, projectiles, zone avec anneau) dans `tests/v253/verifs-v253.json`. Captures avant / pendant / après pour la Vapeur.

## 6. Reprendre le même élément : triples possibles
- L'offre propose toujours Feu / Eau / Vent, même après un choix ; les choix gardent les répétitions.
- Vérifié : Vent → Vent → Vent = `vvv` « Pas de Tempête » ; Feu ×3 = `fff` « Cœur de Fournaise » ; Eau ×3 = `eee` « Lame de Marée ». Les 3 offres affichent bien feu/eau/vent à chaque niveau.

## 7. Grimoire : jamais utilisés en gris, colorés définitivement
- `profile.spellsUsed` enregistré à chaque sort lancé par le joueur ; nœud coloré (`.is-found`) seulement si utilisé au moins une fois, sinon gris désaturé (`.is-locked`).
- Vérifié : 20 gris au départ ; après Éclat d'apprenti + Vapeur brûlante → 2 colorés / 18 gris ; après rechargement complet de la page → toujours 2 colorés / 18 gris, bannière « 2/20 pouvoirs utilisés ». Fiche : « Utilisé en partie » / « Jamais utilisé ».

## 8. Bouton saut retiré
- Bouton `#btn-jump` retiré de `index.html`, masqué par sécurité dans `style-v253.css` ; commandes saut supprimées (joueur, bots, touche Espace). `touchUiInfo.jump = false`, `jumpRect = null`. La physique verticale reste pour les effets (geyser).

## 9. Bouton développeur dans les paramètres
- Bouton « Développeur » + champ « Code » + « Valider » dans Réglages, protégés par le code 12345.
- Code faux (`00000`) : « Code incorrect. », rien ne change (3 skins, 3 objets, seuls les sorts déjà utilisés restent colorés).
- Code `12345` : « Mode développeur activé : tous les skins, équipements et pouvoirs. » → 63 skins, 63 objets, boutique 45/45, Grimoire 20/20 en couleur (Éther inclus, `is-found grc-node-outside`), bannière 20/20.
- Sans code, rien ne change pour le joueur normal.

## Preuves (17 captures 844×390 dans `tests/v253/`)
- `accueil-844x390.png` — menu : personnage avec armure Phénix, arme Lance-Orage, couronne Abysse (vraies textures).
- `menu-skins-844x390.png` — Héros & tenues avec l'aperçu réel (skin + armure + arme du Drive).
- `partie-skin-texture-844x390.png` — partie : même équipement texturé.
- `dessous-arene-transparent-844x390.png` — sous l'arène, étages au-dessus transparents, personnage visible.
- `teleporteur-sous-arene-844x390.png` — portail cyan sous l'arène (anneau, faisceau, flèche).
- `arrivee-terrasses-844x390.png` — arrivée aux terrasses (alt. 1).
- `brume-avant-844x390.png`, `brume-telegraph-844x390.png`, `brume-apres-844x390.png` — Vapeur : guide au sol, télégraphe/traînée, nuage avec anneaux.
- `choix-elements-844x390.png`, `choix-vent-1-844x390.png`, `choix-vent-vent-vent-844x390.png` — offre 3 éléments, Vent puis Vent puis Vent, HUD « Pas de Tempête ».
- `grimoire-gris-844x390.png` — 20 pouvoirs gris, Éther hors du cercle en haut à droite avec sa fiche.
- `grimoire-utilises-en-couleur-844x390.png` — après rechargement : 2 colorés, 18 gris.
- `parametres-developpeur-844x390.png`, `parametres-code-12345-844x390.png` — bouton Développeur + code, puis activation.
- `grimoire-dev-tout-en-couleur-844x390.png` — 20/20 en couleur, Éther coloré hors du cercle.
- `verifs-v253.json`, `console.txt`.

## Console
0 erreur, 0 exception JavaScript, 0 requête échouée sur toute la passe ; 255 requêtes d'assets Drive en 200. Vérifié dans Chromium (mode paysage 844×390) sur le serveur de prévisualisation ; pas testé sur un téléphone physique.

## Publication
- **itch.io** `hiyod02/runefall-arena-3d:html5` : build **v253-r1 #2837640** (précédent #2827958), envoyé par Butler. Page vérifiée toujours protégée par mot de passe (non publique).
- **GitHub** : non modifié (aucune publication publique).
- Archive de jeu : `runefall-arena-3d-v253-itch.zip` — 405 entrées (identique à l'archive v252 + `style-v253.css`), 19 952 154 octets, sha256 `66b7c474ed2ba1ecf8f3634b127ac8a3e69211297faf5ebf0cebcfbfab500b32`.
- Sauvegarde avant delta : `backups/v253-avant-20261223-095436/`.
