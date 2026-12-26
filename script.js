import * as THREE from './vendor/three.module.min.js';

/* =====================================================================
   RUNEFALL ARENA 3D — jeu original de battle royale magique
   1. DONNÉES & RÈGLES
   ===================================================================== */
const TAU = Math.PI * 2;
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const lerp = (a, b, t) => a + (b - a) * t;
/* Hasard de jeu (combat, IA, cartes, butin, placements) : PRNG dédié, jamais Math.random global.
   Three.js consomme Math.random pour ses UUID d'objets ; les effets visuels ont leur propre flux vrand.
   Ainsi, ajouter ou modifier un effet ne change jamais le déroulé d'une partie simulée (tests/sim.js règle setGameSeed). */
let gameState = ((Date.now() ^ Math.floor(Math.random() * 0xffffffff)) >>> 0) || 0x1a2b3c4d;
const grandom = () => {
  gameState = (gameState + 0x6D2B79F5) | 0;
  let t = Math.imul(gameState ^ (gameState >>> 15), 1 | gameState);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
};
function seedGame(s) { gameState = (Number(s) >>> 0) || 0x1a2b3c4d; }
const rand = (a = 1, b) => (b === undefined ? grandom() * a : a + grandom() * (b - a));
const pick = (arr) => arr[Math.floor(grandom() * arr.length)];
/* PRNG dédié aux effets visuels (particules, phases, secousse, bruit audio, apparence des cristaux).
   Flux séparé du hasard de jeu : ajouter ou modifier un effet ne change jamais le déroulé d'une partie simulée. */
let fxState = ((Date.now() ^ 0x5bd1e995) >>> 0) || 0x9e3779b9;
const fxNext = () => {
  fxState = (fxState + 0x6D2B79F5) | 0;
  let t = Math.imul(fxState ^ (fxState >>> 15), 1 | fxState);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
};
const vrand = (a = 1, b) => (b === undefined ? fxNext() * a : a + fxNext() * (b - a));
const dist2d = (ax, az, bx, bz) => Math.hypot(ax - bx, az - bz);
const easeOut = (t) => 1 - Math.pow(1 - t, 3);
const easeInOut = (t) => (t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2);
const normAngle = (a) => {
  while (a > Math.PI) a -= TAU;
  while (a < -Math.PI) a += TAU;
  return a;
};
const fmtTime = (s) => {
  const t = Math.max(0, Math.floor(s));
  return `${String(Math.floor(t / 60)).padStart(2, '0')}:${String(t % 60).padStart(2, '0')}`;
};
function mulberry32(seed) {
  let a = seed >>> 0;
  return () => {
    a |= 0; a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const ALT_MULT = [1, 1.35, 1.8];
/* XP : clair bonus en hauteur et sur les éliminations (les PV et dégâts gardent ALT_MULT). */
// Refonte session 2 : XP des étages relevée (terrasses ×1,7 ; sommet ×2,4) pour que le niveau 5 arrive vers 2 min–2 min 30
// sans falaise après la première montée, et que le sommet reste la zone la plus rentable.
const ALT_XP_MULT = [1, 1.7, 2.4];
const LEVEL_Y = [0, 7.5, 15.5];
/* Refonte map v151 (+24 %) : l'altitude 0 est une pleine assiette (le dessous de la montagne est ouvert de part en part),
   l'anneau des terrasses va de r 25 à r 42, le sommet est un disque de r 25 porté par de grands poteaux. */
const LEVEL_R = [72, 42, 25];
const LEVEL_INNER = [0, 25, 0];
/* Niveau 12 maximum. Courbe de plus en plus raide après le niveau 5. */
const MAX_LEVEL = 12;
/* Ajustement v146 : seuils 1→2 et 2→3 relevés (100→115, 150→175) pour viser ~50 s au niveau 3 ; les paliers suivants sont inchangés.
   Les bots utilisent la même table via gainXp (gain ×0,62) : leurs niveaux 2 et 3 sont donc eux aussi retardés. */
const XP_TABLE = [0, 115, 175, 165, 250, 420, 560, 660, 760, 900, 1000, 1100];
const xpNeed = (level) => XP_TABLE[Math.min(Math.max(1, level), MAX_LEVEL - 1)];
/* Refonte session 1 : courbe du joueur régulière (palier ~tous les 30 à 45 s en jouant activement).
   XP_PLAYER_MULT ajuste l'XP reçue par le joueur ; paliers réglés par simulation (tests/sim.js, graines fixes). */
const XP_PLAYER_MULT = 1.0;
/* Vague 242 : multiplicateur de dégâts du joueur sur les bots (réglé par simulations sur le jeu A 101–112). */
const PLAYER_DMG_VS_BOTS = 1.0;
// Refonte session 2 : paliers 2 à 5 adoucis (195 / 270 / 380 / 360) pour retrouver niveau 2 ≈ 30 s, un niveau toutes les 30–45 s
// et un 3e emplacement (niveau 5) accessible vers 2 min–2 min 30 dans une partie normale.
/* Vague 245 : barème joueur recalibré par simulation (calcul et médianes dans tests/v245/RAPPORT-v245.md).
   0→1 = 190 XP ; 1→2 = 230 ; 2→3 = 290 ; 3→4 = 340 (cumul 1050) ; 4→5 = 240 ; 5→6 = 260 ; 6→7 = 290 (cumul 1840). */
const XP_PLAYER_TABLE = [0, 190, 230, 290, 340, 240, 260, 290, 420, 480, 540, 600];
const xpNeedFor = (e, level) => (e && e.isPlayer ? XP_PLAYER_TABLE[Math.min(Math.max(1, level + 1), MAX_LEVEL - 1)] : xpNeed(level));
/* Vague 245 : économie d'XP du joueur — cristaux simples, kills et coffre = vrais accélérateurs.
   - cristal : +5 (jardins, alt. 0), +5 (terrasses, alt. 1), +6 (sommet, alt. 2) ; cristal d'élimination : +3.
   - kill : (75 + 6 × niveau de la cible) × multiplicateur d'altitude (×1 / ×1,7 / ×2,4).
   - coffre d'Aether : +130 XP.
   Les bonus de personnage (+6 % Pip) et d'équipement (xpPct) s'ajoutent ensuite dans gainXp(). */
const CRYSTAL_XP_PLAYER = [5, 5, 6], CRYSTAL_XP_KILL = 3;
const KILL_XP_BASE = 75, KILL_XP_PER_LEVEL = 6, CHEST_XP = 130;
let xpStats = { crystals: 0, crystalXp: 0, kills: 0, killXp: 0, chests: 0, chestXp: 0, otherXp: 0 };
/* Bords intérieurs bloquants par altitude : aucun à l'alt. 0 (dessous ouvert), garde-corps de la terrasse à l'alt. 1
   (r 25,4 + marge de sécurité), aucun à l'alt. 2 (le bord du sommet fait tomber sur les terrasses). */
const CLIFF_RMIN = [0, 25.4 + 0.8, 0];
const MIST_INTERVAL = 45;
/* Rayons de brume agrandis dans la même proportion que l'arène (×1,24). */
const MIST_SEQ = [72, 62, 53, 46, 40, 35, 29, 21, 14, 7.5, 3, 0];
/* v259 : séquence de brume propre aux maps — le premier rayon couvre toute la map (aucun spawn hors zone),
   puis la brume se referme progressivement sur la zone du coffre. */
let mapMistSeq = null;
function mistSeq() { return mapMistSeq || MIST_SEQ; }
function buildMapMistSeq(def) {
  const fog = mapActive.fog; let far = 0;
  for (let alt = 0; alt < 3; alt++) for (const sh of (def.alts[alt] || [])) {
    if (sh.t === 'r') {
      for (const g of [[sh.x0, sh.y0], [sh.x1, sh.y0], [sh.x0, sh.y1], [sh.x1, sh.y1]]) { const w = mapG2W(g[0], g[1]); far = Math.max(far, Math.hypot(w.x - fog.x, w.z - fog.z)); }
    } else {
      const w = mapG2W(sh.cx, sh.cy); far = Math.max(far, Math.hypot(w.x - fog.x, w.z - fog.z) + (sh.t === 'd' ? sh.r : sh.r1) * MS);
    }
  }
  const C = Math.min(150, Math.ceil((far + 4) / 5) * 5);
  const seq = [C]; let v = C;
  while (v > 76 && seq.length < 6) { v = Math.round(v * 0.8); seq.push(v); }
  for (const r of MIST_SEQ) if (r < seq[seq.length - 1] - 1.5) seq.push(r);
  return seq;
}

const ZONES = [
  { name: 'Jardins brisés', tag: 'Altitude 0 · Facile', color: '#6fe3a1', desc: 'Cristaux abondants, arbres, ruines et rochers pour se couvrir.' },
  { name: 'Terrasses runiques', tag: 'Altitude 1 · Moyen', color: '#c0a1ff', desc: 'Pièges runiques au sol, mages adeptes, butin moyen.' },
  { name: 'Sommet d’Aether', tag: 'Altitude 2 · Difficile', color: '#ffc76e', desc: 'Coffre central, pulses de brume, champions et Légende.' }
];

const SPELLS = {
  lance: {
    key: 'lance', name: 'Lance d’Obsidienne', short: 'Lance', tag: 'Projectile rapide',
    desc: 'Portée 14 m. 14 dégâts, tir toutes les 0,45 s. Traverse le premier ennemi touché.',
    stats: '14 DMG · 0,45 S · PORTÉE 14 M · PERCE 1 CIBLE', baseDamage: 14, cooldown: 0.45, range: 14,
    accent: 0xc0a8ff, css: '#d9ccff', cloudColor: 0x9a7bff
  },
  spores: {
    key: 'spores', name: 'Brume de Spores', short: 'Spores', tag: 'Zone toxique',
    desc: 'Nuage de 4 s : 9 dégâts/s, ralentit de 30 %. Poison empilable jusqu’à 5 fois.',
    stats: '9 DMG/S · 4 S · POISON ×5', baseDps: 9, cooldown: 1.0, range: 13.5,
    accent: 0x7df29a, css: '#a9ffc4', cloudColor: 0x57df82
  },
  gravity: {
    key: 'gravity', name: 'Orbe de Gravité', short: 'Gravité', tag: 'Contrôle de zone',
    desc: 'Orbe toutes les 1,25 s : attire les ennemis pendant 1,6 s, puis implose pour 42 dégâts et ralentit de 35 % pendant 1,6 s.',
    stats: '42 DMG · 1,25 S · RALENTIT 35 %', baseDamage: 42, cooldown: 1.25, range: 11.5,
    accent: 0x70d3ff, css: '#b9eaff', cloudColor: 0x6a9bff
  }
};

/* =====================================================================
   1b. REFONTE SESSION 1 — ÉLÉMENTS FEU / EAU / VENT, 6 COMBINAISONS, CARTES
   ===================================================================== */
const ELEM_ORDER = ['feu', 'eau', 'vent'];
const ELEMENTS = {
  feu: { key: 'feu', name: 'Feu', css: '#ff9a52', hex: 0xff7a2e },
  eau: { key: 'eau', name: 'Eau', css: '#6fc9ff', hex: 0x3fa9ff },
  vent: { key: 'vent', name: 'Vent', css: '#a9f5d0', hex: 0x8ff0c4 }
};
/* Paires canoniques (l'ordre des deux emplacements ne change pas la combinaison : 3 mêmes + 3 mixtes = 6). */
const COMBO_BY_PAIR = { 'feu+feu': 'ff', 'eau+eau': 'ee', 'vent+vent': 'vv', 'feu+eau': 'fe', 'feu+vent': 'fv', 'eau+vent': 'ev' };
const COMBOS = {
  ff: { key: 'ff', pair: ['feu', 'feu'], name: 'Boule explosive', tag: 'Feu + Feu', icon: 'cbFf', color: 0xff7a2e, css: '#ffb066', snd: 'feu', cd: 0.85, range: 16, zoneR: 3.0, dmg: 15,
    desc: 'Boule de feu qui avance depuis le lanceur et explose au premier impact (3 m). Portée 16 m : dégâts moyens.' },
  ee: { key: 'ee', pair: ['eau', 'eau'], name: 'Jet torrentiel', tag: 'Eau + Eau', icon: 'cbEe', color: 0x3fa9ff, css: '#8fd8ff', snd: 'eau', cd: 0.85, range: 9.5, dmg: 14, push: 3.4, slow: 0.32, slowT: 1.2,
    desc: 'Jet d’eau court (9,5 m) qui part du lanceur : gros dégâts de près, repousse de 3,4 m et ralentit de 32 % pendant 1,2 s.' },
  // v230 : vv ne règle plus que le sort du joueur ; les bots Vent (Nina, Oscar, Yuna) gardent leur propre Lame de vent, aux stats d'origine (BOT_VV).
  // v229 (stats d'origine : cd 0,34 s / 24 m / 11 dégâts / crit + 20 %) : 19/20 en combo imposé, A 13/36, B 19/36.
  // v230 : cd 0,55 s / 20 m / 8 dégâts / crit + 10 % → 16/20 en combo imposé, A 15/36, B 9/36 ; essais : 0,55 s / 22 m → 18/20 ; 0,8 s / 20 m → 14/20 (A 9/36, B 10/36) ; 0,8 s / 20 m / 7 dégâts → 12/20 (A moyen 0/12, trop faible).
  // v231 (essai intermédiaire, écarté) : cd 0,45 s / 22 m / 9 dégâts / crit + 15 % → 17/20 en combo imposé ; A 10/36, B 17/36 (27/72) : B remonte mais A baisse, vv reste au-dessus de ev (15/20). Stats v230 conservées.
  vv: { key: 'vv', pair: ['vent', 'vent'], name: 'Lame de vent', tag: 'Vent + Vent', icon: 'cbVv', color: 0x8ff0c4, css: '#c4ffe4', snd: 'vent', cd: 0.55, range: 20, dmg: 8, speed: 46, crit: 0.10,
    desc: 'Trait rapide et précis (20 m) qui traverse une cible ; chance de critique renforcée.' },
  fe: { key: 'fe', pair: ['feu', 'eau'], name: 'Vapeur brûlante', tag: 'Feu + Eau', icon: 'cbFe', color: 0xe8f1f6, css: '#f1f7fa', snd: 'vapeur', cd: 1.15, range: 13, zoneR: 3.0, dmg: 7, blind: 1.5, zoneT: 2.2,
    desc: 'Vague de vapeur (3 m) qui part du lanceur et avance dans la direction visée : brûle, ralentit et aveugle 1,4 s là où elle passe.' },
  fv: { key: 'fv', pair: ['feu', 'vent'], name: 'Tornade de feu', tag: 'Feu + Vent', icon: 'cbFv', color: 0xff9b3d, css: '#ffc27a', snd: 'tornade', cd: 1.55, range: 13, zoneR: 2.0, dmg: 11, zoneT: 2.6, speed: 7.2,
    desc: 'Tornade de feu qui part du lanceur, avance dans la direction visée et brûle tous les ennemis sur son passage.' },
  ev: { key: 'ev', pair: ['eau', 'vent'], name: 'Éclats de glace', tag: 'Eau + Vent', icon: 'cbEv', color: 0x7fe6ff, css: '#b6f2ff', snd: 'glace', cd: 1.1, range: 22, dmg: 5.5, freeze: 0.8,
    desc: 'Éventail de 3 éclats qui avancent et gèlent brièvement (0,8 s). Très longue portée (22 m) : dégâts faibles.' }
};
const ELEM_COMBO_LIST = ['ff', 'ee', 'vv', 'fe', 'fv', 'ev'];
/* Refonte session 2 : 10 combinaisons à 3 éléments. L'ordre de saisie ne change pas le sort (clé triée). */
// Clés triées selon ELEM_ORDER (feu < eau < vent) : l'ordre de saisie des 3 éléments n'a aucun effet.
const COMBO_BY_TRIPLE = {
  'feu+feu+feu': 'fff', 'eau+eau+eau': 'eee', 'vent+vent+vent': 'vvv', 'feu+feu+eau': 'ffe', 'feu+feu+vent': 'ffv',
  'feu+eau+eau': 'eef', 'eau+eau+vent': 'eev', 'feu+vent+vent': 'vvf', 'eau+vent+vent': 'vve', 'feu+eau+vent': 'fev'
};
const TRIPLE_COMBO_LIST = ['fff', 'eee', 'vvv', 'ffe', 'ffv', 'eef', 'eev', 'vvf', 'vve', 'fev'];
/* Les 10 combinaisons à 3 éléments : recharges (cd) toutes plus longues que celles des 6 combinaisons à 2 éléments (max 1,55 s). */
const TRIPLE_COMBOS = {
  fff: { key: 'fff', triple: ['feu', 'feu', 'feu'], name: 'Cœur de Fournaise', tag: 'Feu + Feu + Feu', icon: 'cbFf', color: 0xff4a1f, css: '#ff7a45', snd: 'fournaise', cd: 4.6, range: 18, zoneR: 4.4, dmg: 30, three: true,
    desc: 'Grosse boule de feu qui avance depuis le lanceur et explose au premier impact (4,4 m). Longue recharge.' },
  eee: { key: 'eee', triple: ['eau', 'eau', 'eau'], name: 'Lame de Marée', tag: 'Eau + Eau + Eau', icon: 'cbEe', color: 0x2f8bff, css: '#7cc4ff', snd: 'maree', cd: 3.6, range: 17, zoneR: 4.4, dmg: 13, push: 9, slow: 0.55, slowT: 2.2, three: true,
    desc: 'Vague large qui part du lanceur et avance : repousse loin (9 m) et ralentit 2,2 s.' },
  vvv: { key: 'vvv', triple: ['vent', 'vent', 'vent'], name: 'Pas de Tempête', tag: 'Vent + Vent + Vent', icon: 'cbVv', color: 0xaef7e2, css: '#d6fff0', snd: 'tempete', cd: 2.6, range: 13, dmg: 19, three: true,
    desc: 'Dash offensif traversant qui part du lanceur : blesse sur le trajet et sert aussi à fuir.' },
  ffe: { key: 'ffe', triple: ['feu', 'feu', 'eau'], name: 'Nuage de Braise', tag: 'Feu + Feu + Eau', icon: 'cbFe', color: 0xff8a3a, css: '#ffb27a', snd: 'braise', cd: 3.4, range: 14, zoneR: 4.2, dmg: 6.5, zoneT: 4.2, three: true,
    desc: 'Vague de vapeur brûlante (4,2 m) qui part du lanceur et avance ; elle reste un peu sur place et brûle dans le temps (non cumulable).' },
  ffv: { key: 'ffv', triple: ['feu', 'feu', 'vent'], name: 'Serpent de Flamme', tag: 'Feu + Feu + Vent', icon: 'cbFv', color: 0xff6a1f, css: '#ffa64d', snd: 'serpent', cd: 3.8, range: 15, zoneR: 2.3, dmg: 7, zoneT: 4.2, speed: 6.0, three: true,
    desc: 'Tornade de feu qui part du lanceur, avance en serpentant et attire légèrement les ennemis.' },
  eef: { key: 'eef', triple: ['eau', 'eau', 'feu'], name: 'Source Bouillante', tag: 'Eau + Eau + Feu', icon: 'cbEe', color: 0x54e0ff, css: '#9ceaff', snd: 'source', cd: 3.6, range: 15, zoneR: 3.6, dmg: 16, three: true,
    desc: 'Orbe d’eau qui avance depuis le lanceur et éclate en geyser qui projette les ennemis en l’air : parfait pour déloger le sommet.' },
  eev: { key: 'eev', triple: ['eau', 'eau', 'vent'], name: 'Pluie de Givre', tag: 'Eau + Eau + Vent', icon: 'cbEv', color: 0x8fe9ff, css: '#c2f4ff', snd: 'givre', cd: 2.2, range: 20, dmg: 6, freeze: 0.9, three: true,
    desc: 'Éventail de 5 éclats de glace qui avancent et gèlent brièvement (0,9 s). Longue portée (20 m).' },
  vvf: { key: 'vvf', triple: ['vent', 'vent', 'feu'], name: 'Aile Incendiaire', tag: 'Vent + Vent + Feu', icon: 'cbFv', color: 0xffb347, css: '#ffd08a', snd: 'aile', cd: 2.8, range: 17, dmg: 6, three: true, // v223 : rafale 30 dégâts (5 × 6) toutes les 2,8 s, portée 17 m au lieu de 50 dégâts / 2,4 s / 22 m (vvf gagnait 15/20)
    desc: 'Rafale rapide de 5 lames de vent enflammées, précises.' },
  vve: { key: 'vve', triple: ['vent', 'vent', 'eau'], name: 'Brume Tourbillonnante', tag: 'Vent + Vent + Eau', icon: 'cbFe', color: 0x9fd9ff, css: '#c8ecff', snd: 'brume', cd: 3.2, range: 12, zoneR: 4.0, dmg: 6, zoneT: 3.6, three: true,
    desc: 'Vague de brume tourbillonnante (4 m) qui part du lanceur et avance dans la direction visée : aveugle et ralentit les ennemis qu’elle touche.' },
  fev: { key: 'fev', triple: ['feu', 'eau', 'vent'], name: 'Équilibre d’Éther', tag: 'Feu + Eau + Vent', icon: 'cbFe', color: 0xd9a8ff, css: '#e6c8ff', snd: 'ether', cd: 3.4, range: 16, zoneR: 3.8, dmg: 19, push: 6.5, three: true,
    desc: 'Orbe d’éther qui avance depuis le lanceur et éclate au contact en repoussant (6,5 m) ; vous soigne si elle touche.' }
};
Object.assign(COMBOS, TRIPLE_COMBOS);
/* Refonte session 3 : élément dominant de chaque bot (couleur de robe, bâton, icône au-dessus de la tête). */
const COMBO_DOM = { ff: 'feu', ee: 'eau', vv: 'vent', fe: 'eau', fv: 'feu', ev: 'eau', fff: 'feu', eee: 'eau', vvv: 'vent', ffe: 'eau', ffv: 'feu', eef: 'feu', eev: 'eau', vvf: 'vent', vve: 'eau', fev: 'vent' };
const ELEMENT_ICON_SVG = {
  feu: '<svg viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M12 2c1.4 3.4 5 5.6 5 10a5 5 0 0 1-10 0c0-1.7.7-3 1.7-4.2.4 1.2 1 1.8 1.7 2.2-.1-2.6.2-5.2 1.6-8z"/></svg>',
  eau: '<svg viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M12 2.5S5.5 9.6 5.5 14.6a6.5 6.5 0 0 0 13 0C18.5 9.6 12 2.5 12 2.5z"/></svg>',
  vent: '<svg viewBox="0 0 24 24" aria-hidden="true"><path fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" d="M3 8.5h10.5a2.8 2.8 0 1 0-2.6-3.8M3 12.5h15.5a2.9 2.9 0 1 1-2.7 3.9M3 16.5h8.5a2.4 2.4 0 1 1-2.3 3.2"/></svg>'
};
function dominantElemOf(e) {
  if (!e) return null;
  // Progression exacte : l'élément dominant vient du 1er élément choisi (aucun élément au niveau 0).
  if (Array.isArray(e.loadout) && e.loadout.length) return ELEMENTS[e.loadout[0]] ? e.loadout[0] : null;
  return e.isPlayer ? null : (COMBO_DOM[e.comboKey] || null);
}
/* Vague 242 : attaque de base (niveau 0) et sorts à 1 élément (niveaux 1 à 3). */
const BASIC_SPELLS = {
  base: { key: 'base', name: 'Éclat d’apprenti', tag: 'Attaque de base', icon: 'apprenti', color: 0xffe2b0, css: '#ffe2b0', snd: 'vent', cd: 0.55, range: 15, dmg: 9,
    desc: 'Tir neutre court (15 m) : 9 dégâts. Faible mais utilisable pour ramasser les premiers cristaux.' },
  feu: { key: 'feu', name: 'Jet de flamme', tag: 'Feu', icon: 'cbFf', color: 0xff8a3a, css: '#ffb066', snd: 'feu', cd: 0.5, range: 14, dmg: 11,
    desc: 'Projectile de feu rapide (14 m) : 11 dégâts.' },
  eau: { key: 'eau', name: 'Goutte vive', tag: 'Eau', icon: 'elEau', color: 0x6fc9ff, css: '#8fd8ff', snd: 'eau', cd: 0.55, range: 15, dmg: 10,
    desc: 'Projectile d’eau (15 m) : 10 dégâts.' },
  vent: { key: 'vent', name: 'Lame de vent', tag: 'Vent', icon: 'elVent', color: 0xa9f5d0, css: '#c4ffe4', snd: 'vent', cd: 0.48, range: 16, dmg: 9,
    desc: 'Projectile de vent rapide (16 m) : 9 dégâts.' }
};
const COMBO_ASSET_FILE = { ff: 'feu-feu', ee: 'eau-eau', vv: 'vent-vent', fe: 'feu-eau', fv: 'feu-vent', ev: 'eau-vent', fff: 'feu-feu-feu', eee: 'eau-eau-eau', vvv: 'vent-vent-vent', ffe: 'feu-feu-eau', ffv: 'feu-feu-vent', eef: 'feu-eau-eau', eev: 'eau-eau-vent', vvf: 'feu-vent-vent', vve: 'eau-vent-vent', fev: 'feu-eau-vent' };
function comboAsset(key) {
  if (BASIC_SPELLS[key] && key !== 'base') return `assets/icons/element-${key}.webp`;
  if (key === 'base') return 'assets/ui/montee-niveau.webp';
  return `assets/icons/${COMBO_ASSET_FILE[key] || 'feu-eau-vent'}.webp`;
}
function imgTag(src, cls = '', alt = '') { return `<img class="${cls}" src="${src}" alt="${alt}" draggable="false" loading="lazy" />`; }
function comboKeyResolved(loadout) {
  if (!loadout || !loadout.length) return 'base';
  if (loadout.length === 1) return ELEMENTS[loadout[0]] ? loadout[0] : 'base';
  if (loadout.length === 2) return comboKeyFromPair(loadout[0], loadout[1]);
  return comboKeyFromTriple(loadout[0], loadout[1], loadout[2]);
}
function comboDefByKey(key) { return BASIC_SPELLS[key] || COMBOS[key] || BASIC_SPELLS.base; }
function comboKeyFromPair(a, b) {
  const pair = [ELEMENTS[a] ? a : 'feu', ELEMENTS[b] ? b : 'feu'].sort((m, n) => ELEM_ORDER.indexOf(m) - ELEM_ORDER.indexOf(n)).join('+');
  return COMBO_BY_PAIR[pair] || 'ff';
}
function comboKeyFromTriple(a, b, c) {
  const triple = [ELEMENTS[a] ? a : 'feu', ELEMENTS[b] ? b : 'feu', ELEMENTS[c] ? c : 'feu'].sort((m, n) => ELEM_ORDER.indexOf(m) - ELEM_ORDER.indexOf(n)).join('+');
  return COMBO_BY_TRIPLE[triple] || 'fff';
}
function comboKeyOfLoadout(loadout, useThird) { return comboKeyResolved(loadout); }
function comboOf(e) {
  if (!e) return BASIC_SPELLS.base;
  if (e.isPlayer) return comboDefByKey(comboKeyResolved(e.loadout));
  return COMBOS[e.comboKey] || BASIC_SPELLS[e.comboKey] || BASIC_SPELLS.base;
}
/* v230 : découplage des bots Vent (Nina, Oscar, Yuna ; combo 'vv'). Leur Lame de vent garde les stats d'origine,
   indépendantes de COMBOS.vv : baisser vv ne change plus la puissance de ces bots. */
const BOT_VV = { cd: 0.34, range: 24, dmg: 11, speed: 46, crit: 0.20 };
function botComboOf(e) {
  if (!e || e.isPlayer) return comboOf(e);
  const cb = comboOf(e);
  if (cb.key !== 'vv') return cb;
  return cb._bot || (cb._bot = Object.assign({}, cb, BOT_VV));
}
/* Vague 242 : au niveau 0, un bot n'a aucun élément : il utilise l'attaque de base. */
function botBaseWeak(e) { return !e.isPlayer && (!e.loadout || e.loadout.length === 0); }
const TELEGRAPH_T = 0.8;      // télégraphe visible au sol avant toute zone de dégâts
const SPAWN_GRACE = 15;       // aucune agression des bots sur le joueur
const POWER_CD = 18;          // recharge de la Surcharge élémentaire (pouvoir majeur)
/* Dégâts des bots au joueur selon LEUR altitude : alt. 0 ≈ ancien 1,35 ÷ 3 ; la difficulté monte avec l'altitude. */
const BOT_DMG_ALT = [0.42, 0.80, 1.55];
/* Cartes de niveau : pouvoirs élémentaires et bonus qui changent la façon de jouer. */
const POWER_DEFS = {
  braise: { name: 'Braise rampante', icon: 'vampiric', rarity: 1, max: 1, catLabel: 'Élément · Feu', weight: 10, element: true,
    desc: () => 'Vos attaques de Feu embrasent : 5 dégâts/s pendant 2,5 s. La brûlure ne se cumule jamais et faiblit vite.' },
  geyser: { name: 'Geyser', icon: 'elEau', rarity: 1, max: 1, catLabel: 'Élément · Eau', weight: 10, element: true,
    desc: () => 'Le Jet torrentiel repousse 40 % plus loin et vous rend 6 PV par ennemi touché.' },
  rafale: { name: 'Rafale', icon: 'elVent', rarity: 1, max: 1, catLabel: 'Élément · Vent', weight: 10, element: true,
    desc: () => 'La Lame de vent traverse 2 ennemis de plus et les Éclats de glace lancent 1 éclat de plus.' },
  brouillard: { name: 'Brouillard aveuglant', icon: 'thickMist', rarity: 1, max: 1, catLabel: 'Élément · Vapeur', weight: 9, element: true,
    desc: () => 'La Vapeur brûlante dure 1 s de plus, aveugle 0,6 s de plus et ralentit de 25 % les ennemis dedans.' },
  tourbillon: { name: 'Grand tourbillon', icon: 'cbFv', rarity: 2, max: 1, catLabel: 'Élément · Feu + Vent', weight: 9, element: true,
    desc: () => 'La Tornade de feu est 30 % plus large, avance 25 % plus vite et dure 0,8 s de plus.' },
  givre: { name: 'Givre profond', icon: 'cbEv', rarity: 1, max: 1, catLabel: 'Élément · Glace', weight: 9, element: true,
    desc: () => 'Les Éclats de glace gèlent 0,5 s de plus ; un ennemi gelé subit 25 % de dégâts en plus.' },
  echo: { name: 'Écho élémentaire', icon: 'twinOrb', rarity: 2, max: 1, catLabel: 'Élément · Tous', weight: 8, element: true,
    desc: () => '1 tir sur 4 est lancé deux fois, sans recharge supplémentaire.' },
  cadence: { name: 'Flux maîtrisé', icon: 'focus', rarity: 0, max: 2, catLabel: 'Recharge', weight: 9,
    desc: (p) => `Recharge de toutes les combinaisons −15 % (rang ${(p.pw.cadence || 0) + 1}/2).` },
  dashElem: { name: 'Dash élémentaire', icon: 'spectral', rarity: 2, max: 2, catLabel: 'Dash', weight: 8,
    desc: (p) => `Votre dash libère une onde de 2,8 m : Feu embrase, Eau repousse et ralentit, Vent rend 35 % de la recharge. Rang ${(p.pw.dashElem || 0) + 1}/2 (dégâts et rayon accrus).` },
  bouclier: { name: 'Bouclier d’écume', icon: 'shield', rarity: 1, max: 2, catLabel: 'Bouclier', weight: 9,
    desc: (p) => `Absorbe ${(p.pw.bouclier || 0) === 0 ? 25 : 45} PV. Se recharge après 8 s sans subir de dégâts.` },
  regen: { name: 'Source vive', icon: 'regen', rarity: 1, max: 2, catLabel: 'Soin', weight: 9,
    desc: (p) => `Régénère ${(p.pw.regen || 0) === 0 ? '0,9' : '1,6'} PV/s en permanence.` },
  vitesse: { name: 'Bottes de rafale', icon: 'boots', rarity: 0, max: 2, catLabel: 'Vitesse', weight: 9,
    desc: (p) => `Vitesse de déplacement ${(p.pw.vitesse || 0) === 0 ? '+10 %' : '+18 %'} et dash 10 % plus rapide.` },
  surcharge: { name: 'Surcharge élémentaire', icon: 'surcharge', rarity: 3, max: 1, catLabel: 'Pouvoir majeur', weight: 0,
    desc: () => 'Débloque l’ultime (touche E ou bouton Surcharge) : une version dévastatrice de votre combinaison actuelle, toutes les 18 s.' },
  secondWind: { name: 'Second souffle', icon: 'phoenix', rarity: 3, max: 1, catLabel: 'Défense', weight: 5,
    desc: () => 'Une seule fois par partie : au lieu de mourir, vous revenez avec 35 % de vos PV max et 2 s d’invulnérabilité.' }
};
const ELEMENT_POWER_KEYS = ['braise', 'geyser', 'rafale', 'brouillard', 'tourbillon', 'givre', 'echo'];

/* v262 : numéro de build de test affiché dans les paramètres (session en ligne), séparé de la version officielle qui reste la v256. */
const GAME_BUILD = 'v266';
const OFFICIAL_VERSION = 'v256';

const TIERS = {
  novice: { label: 'Novice', color: '#59d98f', hex: 0x4fd487, css: '#6fe3a1', inaccuracy: 0.62, aggression: 0.4, speed: 8.3, dashChance: 0.35 },
  adepte: { label: 'Adepte', color: '#58b7ff', hex: 0x4aa9f5, css: '#74c4ff', inaccuracy: 0.42, aggression: 0.62, speed: 8.8, dashChance: 0.5 },
  champion: { label: 'Champion', color: '#b685ff', hex: 0xa976ff, css: '#c6a1ff', inaccuracy: 0.26, aggression: 0.88, speed: 9.2, dashChance: 0.65 },
  legende: { label: 'Légende', color: '#ffb54a', hex: 0xffae45, css: '#ffd08a', inaccuracy: 0.12, aggression: 1.04, speed: 9.6, dashChance: 0.8 }
};

/* =====================================================================
   v250 — RÉGLAGES CENTRAUX : VITESSE, PROJECTILES, RECHARGES, DIFFICULTÉ
   ===================================================================== */
const V250 = {
  version: 250,
  moveScale: 0.70,          // déplacement joueur + bots : −30 %
  projSpeedScale: 0.60,     // vitesse des projectiles : −40 %
  projSize: { one: 1.45, oneVent: 1.15, two: 2.05, three: 2.65 }, // multiplicateur de rayon/visuel
  cdSingle: { base: 1.0, feu: 1.0, eau: 1.05, vent: 0.92 },
  cdPair: { ff: 1.55, ee: 1.55, vv: 1.45, fe: 1.85, fv: 2.15, ev: 1.80 },
  cdTripleAdd: 0.8,
  baseProjSpeeds: { base: 34, feu: 34, eau: 32, vent: 40, vv: 46, ev: 34, eev: 38, vvf: 46 },
  projRadiusBase: 0.42
};
const V250_AVANT = {
  playerSpeed: 10.2, botSpeed: Object.fromEntries(Object.keys(TIERS).map((k) => [k, TIERS[k].speed])),
  cd: { base: BASIC_SPELLS.base.cd, feu: BASIC_SPELLS.feu.cd, eau: BASIC_SPELLS.eau.cd, vent: BASIC_SPELLS.vent.cd, ...Object.fromEntries(ELEM_COMBO_LIST.concat(TRIPLE_COMBO_LIST).map((k) => [k, COMBOS[k].cd])) },
  projSpeed: { ...V250.baseProjSpeeds, ff: 0, ee: 0, fe: 0, fv: 0, fev: 0, vvv: 0, fff: 0, ffe: 0, ffv: 0, eef: 0, vve: 0 },
  projRadius: { one: 0.42, two: 0.42, three: 0.42, note: 'rayon de collision historique : 0,42 pour lame de vent et éclat de glace' }
};
/* Application unique des nouveaux réglages aux données de sorts (les bots Vent utilisent la même base que COMBOS.vv). */
for (const k of ['base', 'feu', 'eau', 'vent']) BASIC_SPELLS[k].cd = V250.cdSingle[k];
for (const k of ELEM_COMBO_LIST) COMBOS[k].cd = V250.cdPair[k];
for (const k of TRIPLE_COMBO_LIST) COMBOS[k].cd = Math.round((COMBOS[k].cd + V250.cdTripleAdd) * 10) / 10;
BOT_VV.cd = COMBOS.vv.cd; BOT_VV.speed = V250.baseProjSpeeds.vv * V250.projSpeedScale;
const V250_APRES = {
  playerSpeed: 10.2 * V250.moveScale, botSpeed: Object.fromEntries(Object.keys(TIERS).map((k) => [k, TIERS[k].speed * V250.moveScale])),
  cd: { base: BASIC_SPELLS.base.cd, feu: BASIC_SPELLS.feu.cd, eau: BASIC_SPELLS.eau.cd, vent: BASIC_SPELLS.vent.cd, ...Object.fromEntries(ELEM_COMBO_LIST.concat(TRIPLE_COMBO_LIST).map((k) => [k, COMBOS[k].cd])) },
  projSpeed: { base: 34 * V250.projSpeedScale, feu: 34 * V250.projSpeedScale, eau: 32 * V250.projSpeedScale, vent: 40 * V250.projSpeedScale, vv: 46 * V250.projSpeedScale, ev: 34 * V250.projSpeedScale, eev: 38 * V250.projSpeedScale, vvf: 46 * V250.projSpeedScale }
};
function projElemCountForCombo(combo) { if (!combo) return 1; if (Array.isArray(combo.triple)) return 3; if (Array.isArray(combo.pair)) return 2; return 1; }
function projSizeForCombo(combo) {
  if (!combo) return V250.projSize.one;
  if (combo.key === 'vent') return V250.projSize.oneVent;
  const n = projElemCountForCombo(combo);
  return n >= 3 ? V250.projSize.three : n === 2 ? V250.projSize.two : V250.projSize.one;
}
function v250ProjSpeed(caster, baseSpeed) {
  const bonus = caster && caster.isPlayer ? clamp(caster.bonusProjSpeedPct || 0, 0, 1.5) : 0;
  return baseSpeed * V250.projSpeedScale * (1 + bonus);
}

/* =====================================================================
   DIFFICULTÉ : UN SEUL PARAMÈTRE (difficultyLevel) POUR TOUS LES BOTS
   Le niveau 1 est le seul réglé et utilisé ici ; les paliers suivants sont des structures prêtes à être équilibrées.
   ===================================================================== */
const DIFFICULTY_LEVELS = {};
/* v259 : un palier par niveau (1 à 15). Plus le niveau monte, plus les bots sont forts, agressifs et rares (skins). */
for (let lv = 1; lv <= 15; lv++) {
  const t = (lv - 1) / 14;
  const tierCap = lv <= 2 ? 'novice' : lv <= 5 ? 'adepte' : lv <= 10 ? 'champion' : 'legende';
  const skinRange = lv <= 2 ? [0, 0] : lv <= 5 ? [0, 1] : lv <= 9 ? [0, 2] : lv <= 12 ? [1, 3] : [2, 3];
  DIFFICULTY_LEVELS[lv] = {
    key: lv, label: `Niveau ${lv}`, tierCap, minSkinRarity: skinRange[0], maxSkinRarity: skinRange[1],
    botCharPowers: lv >= 6,
    botHpMult: +(0.66 + t * 1.18).toFixed(3),
    botDmgMult: +(0.42 + t * 0.98).toFixed(3),
    botCastMult: +(1.34 - t * 0.46).toFixed(3),
    aggroMult: +(0.80 + t * 0.55).toFixed(3),
    botXpMult: 1
  };
}
let difficultyLevel = 1;
function difficultyConfig() { return DIFFICULTY_LEVELS[clamp(difficultyLevel | 0, 1, 15)] || DIFFICULTY_LEVELS[1]; }
const TIER_RANK = { novice: 0, adepte: 1, champion: 2, legende: 3 };
const TIER_BY_RANK = ['novice', 'adepte', 'champion', 'legende'];
function botTierForDifficulty(defTier) {
  const cfg = difficultyConfig();
  return TIER_BY_RANK[Math.min(TIER_RANK[defTier] || 0, TIER_RANK[cfg.tierCap] || 0)];
}
/* Skins des bots selon le niveau : communs au début, épiques et légendaires à la fin. */
function botSkinPool(cfg = difficultyConfig()) {
  const lo = cfg.minSkinRarity != null ? cfg.minSkinRarity : 0, hi = cfg.maxSkinRarity != null ? cfg.maxSkinRarity : 1;
  const pool = CHARACTERS.filter((c) => c.rarity >= lo && c.rarity <= hi && c.rarity <= 3);
  return pool.length ? pool : CHARACTERS.filter((c) => c.rarity === 0);
}

/* Personnalités des bots : prudents, agressifs ou pillards (cristaux et coffre). */
/* Refonte session 3 : tous les bots fuient sous 25 % de vie (le prudent anticipe un peu, à 30 %). */
const BOT_PERSONAS = {
  prudent: { label: 'Prudent', prefAdd: 1.4, aggroMul: 0.88, fleeAt: 0.3, reactMul: 1.1, trackMul: 0.9, strafeMul: 0.92, chestAt: 0.55 },
  agressif: { label: 'Agressif', prefAdd: -0.6, aggroMul: 1.14, fleeAt: 0.22, reactMul: 0.86, trackMul: 1.1, strafeMul: 1.18, chestAt: 0.5 },
  pillard: { label: 'Pillard', prefAdd: 0.6, aggroMul: 0.92, fleeAt: 0.25, reactMul: 1.0, trackMul: 0.96, strafeMul: 1.0, chestAt: 0.3 }
};
const BOT_HEAL_FRAC = 0.4;   // un bot blessé à l'altitude 1 va se soigner à la relique des terrasses
const RELIC_BOT_RESPAWN = 26;
const BOT_PERSONA_ORDER = ['prudent', 'agressif', 'pillard'];

/* Niveaux de départ abaissés : aucun bot ne peut atteindre le niveau 9 avant 3 minutes (règle d'équilibrage). */
/* Refonte session 1 : chaque bot utilise une combinaison d'éléments (les 6 sont représentées à chaque altitude). */
/* v241 : tous les bots naissent à l'altitude 0 (en bas) et montent par vagues (voir botClimbOpen). */
const BOT_ROSTER = [
  { name: 'Milo Brindepousse', tier: 'novice', combo: 'ff', level: 0, alt: 0 },
  { name: 'Nina Clairvent', tier: 'novice', combo: 'vv', level: 0, alt: 0 },
  { name: 'Tao Mousseleine', tier: 'novice', combo: 'ee', level: 0, alt: 0 },
  { name: 'Lila Petiteflamme', tier: 'novice', combo: 'fv', level: 0, alt: 0 },
  { name: 'Gaspard Rosée-d’Aube', tier: 'novice', combo: 'fe', level: 0, alt: 0 },
  { name: 'Zélie Brins-de-Lune', tier: 'novice', combo: 'ev', level: 0, alt: 0 },
  { name: 'Oscar Moussegris', tier: 'novice', combo: 'vv', level: 0, alt: 0 },
  { name: 'Bastien Œil-de-Comète', tier: 'adepte', combo: 'ee', level: 0, alt: 0 },
  { name: 'Maëlle Rune-d’Argent', tier: 'adepte', combo: 'fv', level: 0, alt: 0 },
  { name: 'Sacha Vif-Silex', tier: 'adepte', combo: 'fe', level: 0, alt: 0 },
  { name: 'Inès Brumebleue', tier: 'adepte', combo: 'ev', level: 0, alt: 0 },
  { name: 'Raphaël Cœur-d’Ébène', tier: 'adepte', combo: 'ff', level: 0, alt: 0 },
  { name: 'Yuna Poussière-d’Étoile', tier: 'adepte', combo: 'vv', level: 0, alt: 0 },
  { name: 'Théa Lame-d’Aurore', tier: 'champion', combo: 'ffv', level: 0, alt: 0 },
  { name: 'Kael Orage-de-Jade', tier: 'champion', combo: 'fff', level: 0, alt: 0 },
  { name: 'Noor Voile-d’Ambre', tier: 'champion', combo: 'ffe', level: 0, alt: 0 },
  { name: 'Loup Rouge-Griffe', tier: 'champion', combo: 'eee', level: 0, alt: 0 },
  { name: 'Séléna Éclat-de-Givre', tier: 'champion', combo: 'eev', level: 0, alt: 0 },
  { name: 'Vesper Couronne-des-Cimes', tier: 'legende', combo: 'fev', level: 0, alt: 0 }
];
/* Niveau de départ de chaque bot (sert au classement et aux tests « aucun niveau 9 avant 3 min »). */
const BOT_LEVEL_GATE_T = 180;

/* Rampes : bas -> haut. Les bots utilisent les portails, le joueur peut utiliser les deux. */
const RAMPS = [
  // v151 : le sommet de chaque rampe arrive pile au bord de la dalle (r 42 pour les terrasses, r 25 pour le sommet) :
  // la rampe ne traverse plus aucune falaise, aucune dalle et aucun garde-corps.
  { id: 'r01s', from: 0, to: 1, bx: 0, bz: 56, tx: 0, tz: 42, w: 6.6, label: 'Rampes des jardins (sud)' },
  { id: 'r01w', from: 0, to: 1, bx: -56, bz: 0, tx: -42, tz: 0, w: 6.6, label: 'Rampes des jardins (ouest)' },
  { id: 'r12n', from: 1, to: 2, bx: 0, bz: -39, tx: 0, tz: -25, w: 6.0, label: 'Rampes des terrasses (nord)' },
  { id: 'r12e', from: 1, to: 2, bx: 39, bz: 0, tx: 25, tz: 0, w: 6.0, label: 'Rampes des terrasses (est)' }
].map((r) => {
  const dx = r.tx - r.bx, dz = r.tz - r.bz, len = Math.hypot(dx, dz);
  return { ...r, dx, dz, len, hx: dx / len, hz: dz / len, y0: LEVEL_Y[r.from], y1: LEVEL_Y[r.to] };
});

const PORTALS = [
  { id: 'p0a', alt: 0, x: 44, z: 35, toAlt: 1, tx: 24, tz: 17, color: 0x62e8ff },
  { id: 'p0b', alt: 0, x: -44, z: -35, toAlt: 1, tx: -24, tz: -17, color: 0x62e8ff },
  // v253 : téléporteurs sous l'arène vers les terrasses (2e étage), joueur et bots.
  { id: 'p0c', alt: 0, x: 0, z: 27, toAlt: 1, tx: 0, tz: 33.5, color: 0x5ff2ff, under: true },
  { id: 'p0d', alt: 0, x: 0, z: -27, toAlt: 1, tx: 0, tz: -33.5, color: 0x5ff2ff, under: true },
  { id: 'p1a', alt: 1, x: 31, z: -21, toAlt: 2, tx: 13, tz: -6, color: 0xffcf78 },
  { id: 'p1b', alt: 1, x: -31, z: 21, toAlt: 2, tx: -13, tz: 6, color: 0xffcf78 }
];
const PORTAL_RADIUS = 1.45;
const PORTAL_COOLDOWN = 6.5;

const TRAPS = [
  { x: 15, z: 28.5 }, { x: -15, z: 28.5 }, { x: 27, z: 10 }, { x: -27, z: -10 },
  { x: 11, z: -28.5 }, { x: -11, z: -28.5 }, { x: 20, z: 33.5 }, { x: -20, z: 33.5 }
].map((t, i) => ({ ...t, id: i, r: 2.05, alt: 1, cd: 0 }));

const CHEST = { x: 0, z: 0, alt: 2, r: 1.65, opened: false, by: null, openT: 0, prog: 0, holdT: 5, ringR: 4.2, byName: null, paused: false, announcedBy: null, startedBy: null, owner: null, emptyT: 0 };
/* Refonte session 2 : objectifs par altitude — relique temporaire des terrasses et pluie de cristaux (un seul événement). */
const RELIC = { alt: 1, x: 27, z: -7, r: 1.8, active: true, cooldown: 0, respawn: 45, buffT: 20, buffDmg: 0.2, buffSpeed: 0.12 };
const CRYSTAL_RAIN = { at: 120, dur: 32, active: false, done: false, alt: 1, x: 0, z: 34, t: 0, spawnT: 0, count: 0 };
/* v248 : autels de bénédiction (un par altitude, réutilisables après 45 s) et primes de l'arène (butin garanti). */
const SHRINES = [
  // v252 : l'autel de Fureur quitte le dessous de la montagne (qui reste vide) et s'installe dans les jardins ouest.
  { id: 'fury', name: 'Autel de Fureur', short: 'Fureur', alt: 0, x: -46, z: 24, r: 2.2, active: true, cd: 0, cdMax: 45, buff: 15, css: '#ff9a5a', hex: 0xff7a45 },
  { id: 'haste', name: 'Autel de Célérité', short: 'Célérité', alt: 1, x: -27, z: 7, r: 2.2, active: true, cd: 0, cdMax: 45, buff: 15, css: '#8ff5ff', hex: 0x62e8ff },
  { id: 'ward', name: 'Autel de Vie', short: 'Vie', alt: 2, x: 11, z: 11, r: 2.2, active: true, cd: 0, cdMax: 45, buff: 12, css: '#9dffc4', hex: 0x6ff0a8 }
];
let shrineVisuals = [];
const BOUNTY = { firstAt: 30, delay: 45, nextAt: 30, active: false, done: false, targetId: null, kills: 0 };
const BOUNTY_TABLE = [[2, 60], [3, 32], [4, 8]];
const SUMMIT_GRACE = 15;
const PULSE_PERIOD = 7.5;
/* Départ à 14 m du bord (r 72) et à 4 m sous le premier rétrécissement de brume (62 m) : jamais collé au bord. */
const PLAYER_START = { x: 0, z: 58 };
/* Vague 245 : point de départ tiré à chaque partie dans l'anneau des jardins (zone dégagée) ; PLAYER_START reste le repli. */
let playerSpawn = { x: PLAYER_START.x, z: PLAYER_START.z };

/* =====================================================================
   2. TALENTS — arbres par sort, ultime niveau 9, bonus communs, soins
   ===================================================================== */
const RARITIES = [
  { key: 'common', label: 'Commun', css: 'common' },
  { key: 'rare', label: 'Rare', css: 'rare' },
  { key: 'epic', label: 'Épique', css: 'epic' },
  { key: 'legendary', label: 'Légendaire', css: 'legendary' }
];
/* Poids de rareté : 55 / 30 / 12 / 3 avant le niveau 6, un peu plus d’Épique et de Légendaire ensuite. */
const RARITY_WEIGHTS_EARLY = [55, 30, 12, 3];
const RARITY_WEIGHTS_LATE = [46, 31, 16.5, 6.5];
const TALENT_GUARD_MS = 300;
const ARMOR_CAP = 0.45, FOCUS_CAP = 0.35, FRENZY_CAP = 0.8, CRIT_CHANCE_CAP = 0.6, CRIT_MULT_CAP = 2.25, SPEED_CAP = 0.5;
const HEAL_CAP_MIN = 4, HEAL_CAP_PCT = 0.04;
function rollRarity(level = 1) {
  const w = level >= 6 ? RARITY_WEIGHTS_LATE : RARITY_WEIGHTS_EARLY;
  let r = grandom() * 100;
  for (let i = 0; i < w.length; i++) { if (r < w[i]) return i; r -= w[i]; }
  return 0;
}
const fnum = (v, d = 1) => v.toFixed(d).replace('.', ',');

/* Arbres de talents : 6 talents par sort (prérequis, rangs max) + 2 ultimes au niveau 9.
   Rareté fixe des talents d’arbre : base = Commun, intermédiaire = Rare, fort = Épique.
   Les bonus communs et les soins, eux, tirent leur rareté (55/30/12/3) et sa force. */
const TALENT_TREES = {
  lance: {
    branches: [
      { key: 'salve', name: 'Salve', talents: ['doubleTip', 'crystalReturn'] },
      { key: 'perce', name: 'Perce', talents: ['perforation', 'shards', 'ricochet'] },
      { key: 'lame', name: 'Lame', talents: ['sharp'] }
    ],
    talents: [
      { key: 'doubleTip', name: 'Pointe double', icon: 'doubleTip', max: 2, req: null, rarity: 0,
        desc: (e, rk) => `Chaque tir lance ${1 + rk} lances. Dégâts par lance : −${15 * rk} % (${fnum(14 * (1 - 0.15 * rk))} dégâts de base).` },
      { key: 'crystalReturn', name: 'Retour du cristal', icon: 'crystalReturn', max: 1, req: 'doubleTip', rarity: 1,
        desc: () => `Les lances reviennent vers vous en boomerang après 0,55 s et infligent 60 % des dégâts au retour.` },
      { key: 'perforation', name: 'Perforation', icon: 'perforation', max: 2, req: null, rarity: 0,
        desc: (e, rk) => `La lance traverse ${rk} ennemi(s) de plus, soit ${2 + rk} au total.` },
      { key: 'shards', name: 'Éclats noirs', icon: 'shards', max: 3, req: 'perforation', rarity: 2,
        desc: (e, rk) => `À l’impact, la lance projette ${3 + rk} fragments en éventail. Chaque fragment inflige 40 % des dégâts de la lance.` },
      { key: 'ricochet', name: 'Ricochet runique', icon: 'ricochet', max: 2, req: 'shards', rarity: 2,
        desc: (e, rk) => `Après avoir touché ses cibles, la lance ricocheche ${rk} fois vers l’ennemi le plus proche et visible (9 m).` },
      { key: 'sharp', name: 'Lame affûtée', icon: 'sharp', max: 3, req: null, rarity: 1,
        desc: (e, rk) => `Dégâts des lances +${12 * rk} % (lances, éclats, boomerang et Pluie d’Obsidienne).` }
    ],
    ultimates: ['obsidianRain', 'voidBlade']
  },
  spores: {
    branches: [
      { key: 'tox', name: 'Toxicité', talents: ['voracious', 'contagion', 'vampiric'] },
      { key: 'etendue', name: 'Étendue', talents: ['thickMist', 'mushrooms'] },
      { key: 'voile', name: 'Voile', talents: ['toxicVeil'] }
    ],
    talents: [
      { key: 'voracious', name: 'Spores voraces', icon: 'voracious', max: 3, req: null, rarity: 0,
        desc: (e, rk) => `Brume : ${fnum(9 * (1 + 0.4 * rk))} dégâts/s au lieu de 9. Poison : +${40 * rk} % de dégâts (×${fnum(1 + 0.4 * rk, 2)}).` },
      { key: 'contagion', name: 'Contagion', icon: 'contagion', max: 1, req: 'voracious', rarity: 1,
        desc: () => `Quand un ennemi empoisonné meurt, son poison (jusqu’à 3 piles) se propage aux ennemis à moins de 4,5 m.` },
      { key: 'vampiric', name: 'Sève vampirique', icon: 'vampiric', max: 2, req: 'contagion', rarity: 2,
        desc: (e, rk) => `Vous récupérez ${8 * rk} % des dégâts de poison infligés. Soin plafonné à ${Math.round(healCapOf(e))} PV/s.` },
      { key: 'thickMist', name: 'Brume épaisse', icon: 'thickMist', max: 2, req: null, rarity: 0,
        desc: (e, rk) => `Brume : rayon ${fnum(5.2 * (1 + 0.35 * rk))} m (+${35 * rk} %) et durée ${4 + 2 * rk} s (+${2 * rk} s).` },
      { key: 'mushrooms', name: 'Champignons explosifs', icon: 'mushrooms', max: 2, req: 'thickMist', rarity: 2,
        desc: (e, rk) => `Des champignons poussent dans vos brumes (max ${2 + rk} par brume). Au passage d’un ennemi : ${10 + 6 * rk} dégâts de base (rayon ${fnum(2.3 + 0.3 * rk)} m) et 2 piles de poison.` },
      { key: 'toxicVeil', name: 'Voile toxique', icon: 'toxicVeil', max: 1, req: null, rarity: 1,
        desc: () => `Les ennemis empoisonnés infligent 15 % de dégâts en moins.` }
    ],
    ultimates: ['toxicForest', 'epidemic']
  },
  gravity: {
    branches: [
      { key: 'puits', name: 'Puits', talents: ['deepWell', 'reverseGravity'] },
      { key: 'orbes', name: 'Orbes', talents: ['twinOrb', 'satellites'] },
      { key: 'maitrise', name: 'Maîtrise', talents: ['soulMagnet', 'critMass'] }
    ],
    talents: [
      { key: 'deepWell', name: 'Puits profond', icon: 'deepWell', max: 2, req: null, rarity: 0,
        desc: (e, rk) => `Rayon de l’orbe (attraction et implosion) : ${fnum(5.8 * (1 + 0.4 * rk))} m, soit +${40 * rk} %.` },
      { key: 'reverseGravity', name: 'Gravité inversée', icon: 'reverseGravity', max: 1, req: 'deepWell', rarity: 2,
        desc: () => `L’implosion repousse violemment les ennemis (6,5 m). Dégâts +35 % s’ils sont près d’un bord ou d’un mur.` },
      { key: 'twinOrb', name: 'Double orbe', icon: 'twinOrb', max: 1, req: null, rarity: 0,
        desc: () => `Lance 2 orbes au lieu d’un. Dégâts d’implosion par orbe : −20 % (${fnum(42 * 0.8)} au lieu de 42).` },
      { key: 'satellites', name: 'Satellites', icon: 'satellites', max: 2, req: 'twinOrb', rarity: 1,
        desc: (e, rk) => `${1 + rk} orbes satellites tournent autour de vous et infligent 9 dégâts de base au contact (toutes les 0,7 s par ennemi).` },
      { key: 'soulMagnet', name: 'Aimant d’âmes', icon: 'soulMagnet', max: 2, req: null, rarity: 1,
        desc: (e, rk) => `Vos orbes attirent les cristaux dans un rayon de ${fnum(2 + 0.5 * rk)} m.${rk >= 2 ? ' Chaque élimination vous rend 5 % de vos PV max.' : ' Rang 2 : chaque élimination rend 5 % de vos PV max.'}` },
      { key: 'critMass', name: 'Masse critique', icon: 'critMass', max: 3, req: null, rarity: 1,
        desc: (e, rk) => `Dégâts d’implosion +${15 * rk} % (${fnum(42 * (1 + 0.15 * rk))} au lieu de 42).` }
    ],
    ultimates: ['aetherHole', 'gravNova']
  }
};

const ULTIMATES = {
  obsidianRain: {
    key: 'obsidianRain', spell: 'lance', name: 'Pluie d’Obsidienne', icon: 'rain', cd: 12,
    desc: (e) => `Toutes les 12 s, 12 lances tombent en deux vagues sur la zone visée (ou le groupe d’ennemis le plus proche) : ${Math.round(30 * powerScale(e) * (1 + (e.up.sharpPct || 0)))} dégâts par ennemi touché (une fois par pluie), rayon 3,0 m, ralentit de 15 % dans la zone.`
  },
  voidBlade: {
    key: 'voidBlade', spell: 'lance', name: 'Lame du Néant', icon: 'voidBlade', cd: 6, active: 2,
    desc: (e) => `Le tir devient un rayon perforant de 22 m pendant 2 s : ${Math.round(48 * powerScale(e) * (1 + (e.up.sharpPct || 0)))} dégâts par rayon à tous les ennemis traversés. Recharge ensuite 6 s.`
  },
  toxicForest: {
    key: 'toxicForest', spell: 'spores', name: 'Forêt Toxique', icon: 'forest', cd: 20,
    desc: (e) => `5 champignons géants poussent autour de vous. Zone toxique de 9 m pendant 10 s : ${fnum(9 * powerScale(e) * (1 + (e.up.potencyPct || 0)))} dégâts/s, 1 pile de poison toutes les 0,9 s, ralentit de 15 %. Recharge : 20 s.`
  },
  epidemic: {
    key: 'epidemic', spell: 'spores', name: 'Épidémie', icon: 'epidemic', cd: 18,
    desc: (e) => `Tous les ennemis empoisonnés explosent en chaîne : ${Math.round(34 * powerScale(e))} dégâts (rayon 4,3 m) et propagent 2 piles de poison aux ennemis proches. Recharge : 18 s.`
  },
  aetherHole: {
    key: 'aetherHole', spell: 'gravity', name: 'Trou d’Aether', icon: 'hole', cd: 22,
    desc: (e) => `Attraction géante de 4 s (rayon 10 m) qui aspire les ennemis, puis implosion de ${Math.round(72 * powerScale(e) * (1 + (e.up.critMassPct || 0)))} dégâts (rayon 10,5 m). Recharge : 22 s.`
  },
  gravNova: {
    key: 'gravNova', spell: 'gravity', name: 'Nova Gravitationnelle', icon: 'nova', cd: 16,
    desc: (e) => `3 explosions en chaîne sur les ennemis regroupés : ${Math.round(38 * powerScale(e) * (1 + (e.up.critMassPct || 0)))} dégâts par explosion (rayon 4,7 m). Recharge : 16 s.`
  }
};

/* Bonus communs : cumulables 3 fois (sauf Second souffle). La rareté augmente leur force. */
const BONUS_DEFS = {
  poisonChance: { name: 'Venin sournois', icon: 'venom', max: 3, vals: [0.2, 0.25, 0.31, 0.38],
    apply: (e, v) => { e.b.poisonChance += v; },
    desc: (e) => `Vos sorts ont ${Math.round(e.b.poisonChance * 100)} % de chance d’empoisonner l’ennemi pendant 3 s.` },
  shield: { name: 'Bouclier runique', icon: 'shield', max: 3, vals: [18, 24, 32, 42],
    apply: (e, v) => { e.b.shieldCap += v; e.b.shieldRechargeTime = 8; },
    desc: (e) => `Absorbe ${Math.round(e.b.shieldCap)} dégâts. Se recharge après 8 s sans subir de dégâts.` },
  spectral: { name: 'Pas spectral', icon: 'spectral', max: 3, vals: [0.15, 0.2, 0.26, 0.33], cdRed: [0.06, 0.08, 0.1, 0.13],
    apply: (e, v, ri, rank) => { e.b.dashSpeedPct += v; e.b.dashCdRed += BONUS_DEFS.spectral.cdRed[ri]; if (rank >= 3) e.b.dashMaxCharges = 2; },
    desc: (e, ri, rank) => `Dash : vitesse +${Math.round(e.b.dashSpeedPct * 100)} %, recharge −${Math.round(e.b.dashCdRed * 100)} %. ${rank >= 3 ? '2 charges de dash.' : 'Rang 3 : 2 charges de dash.'}` },
  regen: { name: 'Cœur de sève', icon: 'regen', max: 3, vals: [0.8, 1.1, 1.5, 2.0],
    apply: (e, v) => { e.b.regen += v; },
    desc: (e) => `Régénère ${fnum(e.b.regen)} PV par seconde (soins plafonnés à ${Math.round(healCapOf(e))} PV/s).` },
  magnet: { name: 'Aimant runique', icon: 'magnet', max: 3, vals: [0.25, 0.35, 0.5, 0.65],
    apply: (e, v) => { e.b.magnetPct += v; },
    desc: (e) => `Rayon de ramassage des cristaux : ${fnum(3.2 * (1 + e.b.magnetPct))} m (+${Math.round(e.b.magnetPct * 100)} %).` },
  boots: { name: 'Bottes du vent', icon: 'boots', max: 3, vals: [0.05, 0.07, 0.1, 0.13],
    apply: (e, v) => { e.b.speedPct = Math.min(SPEED_CAP, e.b.speedPct + v); },
    desc: (e) => `Vitesse de déplacement +${Math.round(e.b.speedPct * 100)} % (plafond ${Math.round(SPEED_CAP * 100)} %).` },
  crit: { name: 'Œil critique', icon: 'crit', max: 3, vals: [0.06, 0.08, 0.11, 0.15], mult: [0, 0.05, 0.1, 0.18],
    apply: (e, v, ri) => { e.b.crit = Math.min(CRIT_CHANCE_CAP, e.b.crit + v); e.b.critMult = Math.min(CRIT_MULT_CAP, e.b.critMult + BONUS_DEFS.crit.mult[ri]); },
    desc: (e) => `Chance de critique : ${Math.round(e.b.crit * 100)} %. Dégâts critiques : ×${fnum(e.b.critMult, 2)}.` },
  frenzy: { name: 'Frénésie', icon: 'frenzy', max: 3, vals: [0.15, 0.2, 0.27, 0.35],
    apply: (e, v) => { e.b.frenzyPct = Math.min(FRENZY_CAP, e.b.frenzyPct + v); },
    desc: (e) => `Après une élimination, cadence de tir +${Math.round(e.b.frenzyPct * 100)} % pendant 4,5 s (plafond ${Math.round(FRENZY_CAP * 100)} %).` },
  bark: { name: 'Peau d’écorce', icon: 'bark', max: 3, vals: [0.05, 0.06, 0.08, 0.1],
    apply: (e, v) => { e.b.armor = Math.min(ARMOR_CAP, e.b.armor + v); },
    desc: (e) => `Réduit les dégâts subis de ${Math.round(e.b.armor * 100)} % (plafond ${Math.round(ARMOR_CAP * 100)} %).` },
  focus: { name: 'Concentration', icon: 'focus', max: 3, vals: [0.06, 0.08, 0.1, 0.13],
    apply: (e, v) => { e.b.focusPct = Math.min(FOCUS_CAP, e.b.focusPct + v); },
    desc: (e) => `Recharges des sorts et du dash réduites de ${Math.round(e.b.focusPct * 100)} % (plafond ${Math.round(FOCUS_CAP * 100)} %).` },
  loot: { name: 'Chance du pillard', icon: 'loot', max: 3, vals: [0.1, 0.14, 0.19, 0.25], drop: [0.15, 0.2, 0.26, 0.34],
    apply: (e, v, ri) => { e.b.lootPct = Math.min(0.75, e.b.lootPct + v); e.b.lootDropChance = Math.min(1, e.b.lootDropChance + BONUS_DEFS.loot.drop[ri]); },
    desc: (e) => `Cristaux : +${Math.round(e.b.lootPct * 100)} % d’XP. Éliminations : ${Math.round(e.b.lootDropChance * 100)} % de chance de faire apparaître un cristal supplémentaire.` },
  secondWind: { name: 'Second souffle', icon: 'phoenix', max: 1, fixedRarity: 3,
    apply: (e) => { e.secondWind = true; },
    desc: () => `Une seule fois par partie : au lieu de mourir, vous revenez avec 30 % de vos PV max et 2 s d’invulnérabilité.` }
};
const BONUS_KEYS = Object.keys(BONUS_DEFS);
const BONUS_MULT_MAX = 3;
const BOT_BONUS_KEYS = ['poisonChance', 'regen', 'magnet', 'boots', 'crit', 'frenzy', 'bark', 'focus', 'spectral'];
const HEAL_PCT = [0.22, 0.32, 0.44, 0.56];
const HEAL_NAMES = ['Sève vive', 'Sève généreuse', 'Sève ancienne', 'Sève primordiale'];

/* Petites icônes dessinées en SVG inline (formes simples, aucun asset externe). */
const ICON_PATHS = {
  doubleTip: '<path d="M4 20 12 4l8 16M8 14h8"/>',
  perforation: '<path d="M3 12h16M13 6l6 6-6 6M6 8v8"/>',
  shards: '<path d="M12 12 5 4M12 12l8-6M12 12l-6 9M12 12l9 6M12 12l-9-1"/>',
  crystalReturn: '<path d="M4 16c2-8 10-10 16-4M20 12V6h-6"/>',
  ricochet: '<path d="M3 18l6-8 4 5 7-9M15 6h5v5"/>',
  sharp: '<path d="M5 19 19 5M14 5h5v5M4 20l3-1-2-2z"/>',
  voracious: '<circle cx="12" cy="12" r="3"/><path d="M12 3v4M12 17v4M3 12h4M17 12h4M6 6l2.5 2.5M15.5 15.5 18 18M18 6l-2.5 2.5M8.5 15.5 6 18"/>',
  thickMist: '<path d="M6 17h11a4 4 0 0 0 .5-7.97A6 6 0 0 0 6 9.5 3.8 3.8 0 0 0 6 17z"/>',
  contagion: '<circle cx="6" cy="6" r="2"/><circle cx="18" cy="8" r="2"/><circle cx="10" cy="18" r="2"/><path d="M8 6.6 16 7.8M7.2 8l2 8M16.6 9.6 11.6 16.4"/>',
  mushrooms: '<path d="M4 11a8 8 0 0 1 16 0zM10 11v7h4v-7M8 18h8"/>',
  vampiric: '<path d="M12 3c3 4.5 6 7.6 6 11a6 6 0 0 1-12 0c0-3.4 3-6.5 6-11z"/><path d="M9.5 14a2.5 2.5 0 0 0 2.5 2.5"/>',
  toxicVeil: '<path d="M4 5c5 2 11 2 16 0v7c0 5-4 8-8 9-4-1-8-4-8-9z"/><path d="M8 10h2M14 10h2M9 15c2 1 4 1 6 0"/>',
  deepWell: '<circle cx="12" cy="12" r="2.5"/><path d="M12 2v5M9.5 4.5 12 7l2.5-2.5M12 22v-5M9.5 19.5 12 17l2.5 2.5M2 12h5M4.5 9.5 7 12l-2.5 2.5M22 12h-5M19.5 9.5 17 12l2.5 2.5"/>',
  reverseGravity: '<circle cx="12" cy="12" r="2.5"/><path d="M12 3v4M10 5l2-2 2 2M12 21v-4M10 19l2 2 2-2M3 12h4M5 10l-2 2 2 2M21 12h-4M19 10l2 2-2 2"/>',
  twinOrb: '<circle cx="8" cy="12" r="4"/><circle cx="17" cy="12" r="3"/>',
  satellites: '<circle cx="12" cy="12" r="2.5"/><ellipse cx="12" cy="12" rx="9" ry="4.5"/><circle cx="20" cy="9.5" r="1.6" fill="currentColor" stroke="none"/><circle cx="4" cy="14.5" r="1.6" fill="currentColor" stroke="none"/>',
  soulMagnet: '<path d="M6 4v8a6 6 0 0 0 12 0V4h-4v8a2 2 0 0 1-4 0V4zM6 8h4M14 8h4"/>',
  critMass: '<path d="M12 2l2.4 6.6L21 11l-6.6 2.4L12 20l-2.4-6.6L3 11l6.6-2.4z"/>',
  rain: '<path d="M5 3v8M5 11l-2-2M5 11l2-2M12 2v9M12 11l-2-2M12 11l2-2M19 3v8M19 11l-2-2M19 11l2-2M3 16h18M6 20h12"/>',
  voidBlade: '<path d="M3 12h18M15 7l5 5-5 5M6 8l-2 4 2 4"/>',
  forest: '<path d="M7 10a5 5 0 0 1 10 0zM8 10v8h8v-8M6 18h12M3 14a2.5 2.5 0 0 1 5 0zM3.5 14h4M21 14a2.5 2.5 0 0 0-5 0zM20.5 14h-4"/>',
  epidemic: '<circle cx="12" cy="12" r="2"/><circle cx="5" cy="6" r="2"/><circle cx="19" cy="6" r="2"/><circle cx="5" cy="18" r="2"/><circle cx="19" cy="18" r="2"/><path d="M6.5 7.5 10 10.5M17.5 7.5 14 10.5M6.5 16.5 10 13.5M17.5 16.5 14 13.5"/>',
  hole: '<circle cx="12" cy="12" r="3.5"/><ellipse cx="12" cy="12" rx="9.5" ry="4" transform="rotate(-25 12 12)"/>',
  nova: '<path d="M12 2v20M2 12h20M5 5l14 14M19 5 5 19"/><circle cx="12" cy="12" r="3.2" fill="currentColor" stroke="none"/>',
  venom: '<path d="M12 3c3 4.5 6 7.6 6 11a6 6 0 0 1-12 0c0-3.4 3-6.5 6-11z"/><circle cx="10" cy="14" r="1" fill="currentColor" stroke="none"/><circle cx="14" cy="14" r="1" fill="currentColor" stroke="none"/><path d="M10.5 17h3"/>',
  shield: '<path d="M12 3 4.5 6v6c0 4.5 3 7.5 7.5 9 4.5-1.5 7.5-4.5 7.5-9V6z"/><path d="M9 12l2 2 4-4"/>',
  spectral: '<path d="M5 20V10a7 7 0 0 1 14 0v10l-2.5-2-2.5 2-2.5-2-2.5 2z"/><circle cx="9.5" cy="11" r="1" fill="currentColor" stroke="none"/><circle cx="14.5" cy="11" r="1" fill="currentColor" stroke="none"/>',
  regen: '<path d="M12 20s-7-4.4-7-10a4 4 0 0 1 7-2.6A4 4 0 0 1 19 10c0 5.6-7 10-7 10z"/><path d="M12 9v4M10 11h4"/>',
  magnet: '<path d="M6 4v8a6 6 0 0 0 12 0V4h-4v8a2 2 0 0 1-4 0V4zM6 8h4M14 8h4"/>',
  boots: '<path d="M7 3h5v10l5 3c1.5 1 1 4-1 4H7zM7 17h10"/>',
  crit: '<path d="M2 12s4-7 10-7 10 7 10 7-4 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/>',
  frenzy: '<path d="M13 2 5 14h6l-1 8 8-12h-6z"/>',
  bark: '<path d="M12 3 5 6v6c0 4.5 2.8 7.3 7 9 4.2-1.7 7-4.5 7-9V6z"/><path d="M12 7v10M9 9l3 2 3-2M9 14l3 2 3-2"/>',
  focus: '<circle cx="12" cy="12" r="8"/><path d="M12 8v4l3 2"/>',
  loot: '<path d="M6 4h12l3 5-9 11L3 9zM3 9h18M9 4l3 5 3-5M12 9v11"/>',
  phoenix: '<path d="M12 3c1 4 6 5.5 6 11a6 6 0 0 1-12 0c0-2.5 1.5-4.5 3-6 .5 2 1.5 2.8 2 3 .5-3 0-6 1-8z"/>',
  heal: '<path d="M9 3h6v6h6v6h-6v6H9v-6H3V9h6z"/>'
};
function talentIcon(key) {
  const body = ICON_PATHS[key] || '<path d="M12 3l2 7 7 2-7 2-2 7-2-7-7-2 7-2z"/>';
  return `<svg class="ticon" viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">${body}</svg>`;
}
/* Icônes originales des éléments, des combinaisons et du pouvoir majeur (SVG inline, aucun asset externe). */
Object.assign(ICON_PATHS, {
  elFeu: '<path d="M12 2c2.2 3.1 5.4 5.3 5.4 9.4A5.4 5.4 0 0 1 12 17a5.4 5.4 0 0 1-5.4-5.6C6.6 9 5.4 7.6 6.8 5c.2 1.4 1 2.3 2 2.8C8.9 5.9 10.3 4 12 2z"/><path d="M12 13.2c1.3 1.5 2 2.3 2 3.6a2 2 0 0 1-4 0c0-1.3.7-2.1 2-3.6z"/>',
  elEau: '<path d="M12 2.6C8.8 6.6 5.8 9.8 5.8 13.6a6.2 6.2 0 0 0 12.4 0c0-3.8-3-7-6.2-11z"/><path d="M9.2 13.8c.2 1.8 1.2 2.9 2.8 3.2"/>',
  elVent: '<path d="M3 8h10.2a2.6 2.6 0 1 0-2.5-3.3M3 12.4h15.2a2.8 2.8 0 1 1-2.7 3.5M3 16.8h8.4a2.2 2.2 0 1 1-2.1 2.8"/>',
  cbFf: '<path d="M12 2l1.8 5.4L19 5l-2.2 5 5.2 2-5.2 2L19 19l-5.2-2.4L12 22l-1.8-5.4L5 19l2.2-5L2 12l5.2-2L5 5l5.2 2.4z"/>',
  cbEe: '<path d="M2 8c2.5-2.4 5-2.4 7.5 0s5 2.4 7.5 0 3.5-1.6 5 0M2 13c2.5-2.4 5-2.4 7.5 0s5 2.4 7.5 0 3.5-1.6 5 0M2 18c2.5-2.4 5-2.4 7.5 0s5 2.4 7.5 0 3.5-1.6 5 0"/>',
  cbVv: '<path d="M3 20C7 9 13 4 21 3c-1 8-6 14-17 18zM6 18c4-6 8-9 12-11"/>',
  cbFe: '<path d="M7 18a4 4 0 0 1-.5-7.97A5.5 5.5 0 0 1 17.2 9.2 3.9 3.9 0 0 1 17 18zM8 6c1-1.2 1-2.2 0-3.4M13 6c1-1.2 1-2.2 0-3.4M18 6c1-1.2 1-2.2 0-3.4"/>',
  cbFv: '<path d="M4 4h16c-1 2-4 3-8 3s-4 .5-5 1.5M6 9h12c-1 2-3.5 2.6-7 2.6-2.4 0-3.2.6-3.8 1.4M9 14h7c-.8 1.8-2.4 2.4-4.4 2.4-1.2 0-2 .7-2.2 1.6M11 19.5c0 1-.8 1.8-2 2"/>',
  cbEv: '<path d="M12 2v20M4 6.5l16 11M20 6.5L4 17.5M9 3.5l3 2.5 3-2.5M9 20.5l3-2.5 3 2.5"/>',
  surcharge: '<path d="M12 2l2.4 6.6L21 11l-6.6 2.4L12 20l-2.4-6.6L3 11l6.6-2.4zM12 6.5v9M7.5 11h9"/>',
  apprenti: '<circle cx="12" cy="12" r="3"/><path d="M12 2v4M12 18v4M2 12h4M18 12h4M5 5l2.8 2.8M16.2 16.2 19 19M19 5l-2.8 2.8M7.8 16.2 5 19"/>'
});
const ELEM_ICON = { feu: 'elFeu', eau: 'elEau', vent: 'elVent' };

/* =====================================================================
   3. PROFIL, COLLECTION, ÉQUIPEMENT & RÉGLAGES (sauvegarde locale)
   ===================================================================== */
/* =====================================================================
   3. v258 — PERSONNAGES (25 skins), POUVOIRS, COFFRES & PROFIL
   ===================================================================== */
const CHAR_RARITIES = [
  { key: 'commun', label: 'Commun', css: '#b8c2d0' },
  { key: 'rare', label: 'Rare', css: '#58a6ff' },
  { key: 'epique', label: 'Épique', css: '#b276ff' },
  { key: 'legendaire', label: 'Légendaire', css: '#ff9f3f' },
  { key: 'mythique', label: 'Mythique', css: '#ff4d5e' }
];
const RARITY_ASSET = ['commun', 'rare', 'epique', 'legendaire', 'mythique'];
function rarityAsset(r) { return `assets/rarity/${RARITY_ASSET[r] || 'commun'}.webp`; }
const COIN_ICO = '<img class="cur-ico-img" src="assets/ui/monnaie-pieces.webp" alt="pièces" draggable="false" />';
/* Fichiers du Drive « Partage de fichier » utilisés tels quels (originaux dans assets/v258/skins, décors dans assets/v258/decor,
   textures dans assets/v258/textures). Les versions -cut sont les mêmes images avec le fond uni retiré (alpha), pour l'affichage. */
const SKIN_VIEWS = ['avant', 'arriere', 'gauche', 'droite', 'dessus', 'dessous'];
function skinRawPath(key, view = 'avant') { return `assets/v258/skins/skin-${key}${view === 'avant' ? '' : '-' + view}.png`; }
function skinCutPath(key, view = 'avant') { return `assets/v258/skins-cut/skin-${key}${view === 'avant' ? '' : '-' + view}.png`; }
const DRIVE_BONUS_ICONS = {
  poison: 'bonus-poison.png', melee: 'bonus-corps-a-corps.png', hp: 'bonus-pv.png', dmg: 'bonus-degats.png',
  projSpeed: 'bonus-projectiles-rapides.png', cooldown: 'bonus-recharge-reduite.png', speed: 'bonus-vitesse.png', zombies: 'bonus-invocation-zombies.png'
};
function driveBonusIcon(k) { return 'assets/drive/bonus/' + (DRIVE_BONUS_ICONS[k] || DRIVE_BONUS_ICONS.dmg); }
const POWER_ICON = {
  dmg: driveBonusIcon('dmg'), hp: driveBonusIcon('hp'), speed: driveBonusIcon('speed'), cd: driveBonusIcon('cooldown'),
  melee: driveBonusIcon('melee'), proj: driveBonusIcon('projSpeed'), poison: driveBonusIcon('poison'), zombies: 'assets/v258/icons/skin-pouvoir-zombies.png'
};
function familyForSpell(spell) { return spell === 'lance' ? 'obsidian' : spell === 'spores' ? 'spores' : 'gravity'; }
const DRIVE_DECOR = [
  { file: 'decor-arbre-runique', alt: 0, angle: 40, radius: 67.0, scale: 8.6 },
  { file: 'decor-cristaux-cyan', alt: 0, angle: 150, radius: 67.2, scale: 5.6 },
  { file: 'decor-arche-jardin', alt: 0, angle: 260, radius: 66.6, scale: 6.4 },
  { file: 'decor-cristaux-amethyste', alt: 1, angle: 56, radius: 38.2, scale: 5.6 },
  { file: 'decor-brasero', alt: 1, angle: 176, radius: 38.4, scale: 5.2 },
  { file: 'decor-pilier-violet', alt: 1, angle: 296, radius: 38.6, scale: 6.2 },
  { file: 'decor-obelisque-dore', alt: 2, angle: 72, radius: 21.0, scale: 6.4 },
  { file: 'decor-rochers-sommet', alt: 2, angle: 192, radius: 21.2, scale: 5.4 },
  { file: 'decor-pedestal-runique', alt: 2, angle: 312, radius: 21.0, scale: 5.2 }
];
function driveAssetCount() { return { bonus: Object.keys(DRIVE_BONUS_ICONS).length, decor: DRIVE_DECOR.length, skins: CHARACTERS.length * 7, zombies: 6, characters: CHARACTERS.length }; }
function powerDef(key, name, desc, icon, cd, kind) { return { key, name, desc, icon: POWER_ICON[icon] || POWER_ICON.dmg, cd, kind }; }
/* 25 personnages : 7 communs (aucun pouvoir), 7 rares (bonus passif), 6 épiques (1 actif + 1 passif),
   4 légendaires (2 actifs), 1 mythique (2 actifs très forts). Plus c'est rare, plus c'est fort. */
const CHARACTERS = [
  // --- Communs : aucun pouvoir ---
  { key: 'paysan', name: 'Paysan', rarity: 0, cost: 120, passive: {}, powers: [] },
  { key: 'marin', name: 'Marin', rarity: 0, cost: 120, passive: {}, powers: [] },
  { key: 'mineur', name: 'Mineur', rarity: 0, cost: 120, passive: {}, powers: [] },
  { key: 'cuisinier', name: 'Cuisinier', rarity: 0, cost: 120, passive: {}, powers: [] },
  { key: 'explorateur', name: 'Explorateur', rarity: 0, cost: 120, passive: {}, powers: [] },
  { key: 'pirate', name: 'Pirate', rarity: 0, cost: 120, passive: {}, powers: [] },
  { key: 'alchimiste', name: 'Alchimiste', rarity: 0, cost: 120, passive: {}, powers: [] },
  // --- Rares : petit bonus passif ---
  { key: 'samourai', name: 'Samouraï', rarity: 1, cost: 300, passive: { dmgPct: 8 }, passiveText: '+8 % de dégâts.', powers: [] },
  { key: 'valkyrie', name: 'Valkyrie', rarity: 1, cost: 300, passive: { hpPct: 10 }, passiveText: '+10 % PV max.', powers: [] },
  { key: 'pharaon', name: 'Pharaon', rarity: 1, cost: 300, passive: { xpPct: 10 }, passiveText: '+10 % XP gagnée.', powers: [] },
  { key: 'chevalier', name: 'Chevalier', rarity: 1, cost: 300, passive: { armorPct: 8 }, passiveText: '−8 % de dégâts subis.', powers: [] },
  { key: 'ninja', name: 'Ninja', rarity: 1, cost: 300, passive: { speedPct: 8 }, passiveText: '+8 % de vitesse.', powers: [] },
  { key: 'gladiateur', name: 'Gladiateur', rarity: 1, cost: 300, passive: { critPct: 6 }, passiveText: '+6 % de chance de critique.', powers: [] },
  { key: 'druide', name: 'Druide', rarity: 1, cost: 300, passive: { regen: 0.8 }, passiveText: '+0,8 PV/s (soins plafonnés).', powers: [] },
  // --- Épiques : 1 pouvoir actif + 1 bonus passif ---
  { key: 'mage-glace', name: 'Mage de glace', rarity: 2, cost: 600, passive: { dmgPct: 6 }, passiveText: '+6 % de dégâts.',
    powers: [powerDef('blizzard', 'Blizzard', 'Gèle et blesse les ennemis autour de la cible.', 'proj', 12, 'blizzard')] },
  { key: 'seigneur-lave', name: 'Seigneur de la lave', rarity: 2, cost: 600, passive: { hpPct: 10 }, passiveText: '+10 % PV max.',
    powers: [powerDef('eruption', 'Éruption', 'Fait jaillir la lave sous la cible et enflamme la zone.', 'poison', 14, 'eruption')] },
  { key: 'gardien-foret', name: 'Gardien de la forêt', rarity: 2, cost: 600, passive: { regen: 1.0 }, passiveText: '+1,0 PV/s (soins plafonnés).',
    powers: [powerDef('ronces', 'Ronces', 'Se soigne et blesse les ennemis proches.', 'hp', 14, 'ronces')] },
  { key: 'sorciere', name: 'Sorcière', rarity: 2, cost: 600, passive: { dmgPct: 8 }, passiveText: '+8 % de dégâts.',
    powers: [powerDef('malediction', 'Malédiction', 'Empoisonne tous les ennemis autour de la cible.', 'poison', 13, 'malediction')] },
  { key: 'robot', name: 'Robot', rarity: 2, cost: 600, passive: { focusPct: 10 }, passiveText: '−10 % de recharge des sorts et du dash.',
    powers: [powerDef('laser', 'Rayon laser', 'Rayon perçant qui blesse tous les ennemis alignés.', 'proj', 12, 'laser')] },
  { key: 'vampire', name: 'Vampire', rarity: 2, cost: 600, passive: { lifestealPct: 10 }, passiveText: '+10 % de vol de vie.',
    powers: [powerDef('drain', 'Drain', 'Blesse les ennemis proches et rend des PV.', 'melee', 12, 'drain')] },
  // --- Légendaires : 2 pouvoirs actifs ---
  { key: 'roi', name: 'Roi', rarity: 3, cost: 1200, passive: { hpPct: 10 }, passiveText: '+10 % PV max.',
    powers: [powerDef('onde-royale', 'Onde royale', 'Onde de choc qui blesse et ralentit.', 'melee', 16, 'onde-royale'), powerDef('bouclier-royal', 'Bouclier royal', 'Bouclier temporaire et soin.', 'hp', 24, 'bouclier-royal')] },
  { key: 'ange', name: 'Ange', rarity: 3, cost: 1200, passive: { regen: 1.0, armorPct: 5 }, passiveText: '+1,0 PV/s et −5 % de dégâts subis.',
    powers: [powerDef('jugement', 'Jugement', 'Colonne de lumière qui foudroie la zone visée.', 'dmg', 14, 'jugement'), powerDef('sanctuaire', 'Sanctuaire', 'Soin puissant et bouclier.', 'hp', 26, 'sanctuaire')] },
  { key: 'demon', name: 'Démon', rarity: 3, cost: 1200, passive: { dmgPct: 12 }, passiveText: '+12 % de dégâts.',
    powers: [powerDef('pluie-feu', 'Pluie de feu', 'Trois météores embrasent la zone visée.', 'dmg', 15, 'pluie-feu'), powerDef('pacte-sang', 'Pacte de sang', 'Explose autour de vous et rend des PV.', 'melee', 22, 'pacte-sang')] },
  { key: 'dragon-celeste', name: 'Dragon céleste', rarity: 3, cost: 1200, passive: { dmgPct: 15 }, passiveText: '+15 % de dégâts.',
    powers: [powerDef('souffle', 'Souffle céleste', 'Souffle en cône devant vous.', 'proj', 13, 'souffle'), powerDef('colere-dragon', 'Colère du dragon', 'Éclairs en cercle autour de vous.', 'dmg', 20, 'colere-dragon')] },
  // --- Mythique : 2 pouvoirs très forts ---
  { key: 'faucheur', name: 'Faucheur', rarity: 4, cost: 2500, passive: { dmgPct: 20, hpPct: 15 }, passiveText: '+20 % de dégâts et +15 % PV max.',
    powers: [powerDef('zombies', 'Invocation de zombies', 'Invoque 3 zombies faibles très rapides toutes les 30 s : ils foncent sur la cible la plus proche.', 'zombies', 30, 'zombies'),
      powerDef('faux-celeste', 'Faux céleste', 'Large fauchée qui blesse tous les ennemis devant vous.', 'melee', 16, 'faux-celeste')] }
];
for (const c of CHARACTERS) {
  const r = CHAR_RARITIES[c.rarity];
  c.rarityLabel = r.label; c.rarityCss = r.css;
  if (c.passiveText == null) c.passiveText = '';
  c.shortPassive = c.passiveText || 'Aucun pouvoir';
  c.powerCount = c.powers.length;
}
const CHAR_MAP = Object.fromEntries(CHARACTERS.map((c) => [c.key, c]));
function charById(key) { return CHAR_MAP[key] || CHARACTERS[0]; }
/* ---- Coffres de la boutique : skins uniquement, probabilités par rareté (%), sans doublon, remboursement si tout est possédé. ---- */
const SHOP_CHESTS = [
  { id: 'simple', name: 'Coffre simple', price: 120, asset: 'assets/v260/chests/coffre-simple.png', css: '#e0aa70', desc: 'Commun 70 %, rare 25 %, épique 4 %, légendaire 0,9 %, mythique 0,1 %.', odds: [70, 25, 4, 0.9, 0.1] },
  { id: 'royal', name: 'Coffre royal', price: 300, asset: 'assets/v260/chests/coffre-royal.png', css: '#bfe4ff', desc: 'Commun 35 %, rare 40 %, épique 20 %, légendaire 4,5 %, mythique 0,5 %.', odds: [35, 40, 20, 4.5, 0.5] },
  { id: 'legendaire', name: 'Coffre légendaire', price: 600, asset: 'assets/v260/chests/coffre-legendaire.png', css: '#ffd166', desc: 'Commun 10 %, rare 30 %, épique 40 %, légendaire 18 %, mythique 2 %.', odds: [10, 30, 40, 18, 2] }
];
const CHEST_ALIASES = { bois: 'simple', argent: 'royal', or: 'legendaire' };
function chestById(id) { const k = CHEST_ALIASES[id] || id; return SHOP_CHESTS.find((c) => c.id === k) || null; }

/* ---- Profil v6 : compte, pièces (monnaie unique), personnages possédés, niveaux débloqués, mode développeur (code 12345). ---- */
const DEFAULT_SETTINGS = { sens: 1, invertY: false, fov: 78, shake: true, bob: true, aimAssistOn: true, aimAssistStrength: 'normal', quality: 'auto', volume: 0.6, music: 0.35, mute: false };
const SAVE_KEY = 'runefall.profile.v1';
const STARTER_CHARACTER = 'paysan';
const DEFAULT_PROFILE = {
  version: 6, tutorialDone: false, selectedSpell: 'lance', selectedCharacter: STARTER_CHARACTER, coins: 300, characters: [STARTER_CHARACTER],
  levelsUnlocked: 1, selectedLevel: 1, devMode: false,
  pseudo: 'Apprenti', accountXp: 0, elementPicks: { 1: null, 4: null, 7: null }, claimedMissions: [], claimedRewards: [],
  shopChests: 0,
  records: { games: 0, wins: 0, kills: 0, bestLevel: 1, bestTime: 0, bestRank: 20, chests: 0 },
  combosFound: [], spellsUsed: [], settings: { ...DEFAULT_SETTINGS }
};
function defaultProfile() { return structuredClone(DEFAULT_PROFILE); }
/* Progression du compte (XP, niveaux, choix d'éléments du Grimoire). */
const ACCOUNT_XP_TABLE = [0, 40, 100, 180, 280, 400, 540, 700, 880, 1080, 1300, 1540, 1800, 2080, 2380, 2700, 3040, 3400, 3780, 4180, 4600];
const ACCOUNT_MAX_LEVEL = ACCOUNT_XP_TABLE.length - 1;
const ELEMENT_CHOICE_LEVELS = [1, 4, 7];
function accountLevelInfo(xp) {
  const v = Math.max(0, Number(xp) || 0);
  let level = 0;
  while (level < ACCOUNT_MAX_LEVEL && v >= ACCOUNT_XP_TABLE[level + 1]) level++;
  const cur = ACCOUNT_XP_TABLE[level];
  const next = level < ACCOUNT_MAX_LEVEL ? ACCOUNT_XP_TABLE[level + 1] : null;
  const frac = next == null ? 1 : clamp((v - cur) / Math.max(1, next - cur), 0, 1);
  return { level, xp: Math.floor(v), cur, next, frac, max: level >= ACCOUNT_MAX_LEVEL };
}
function emptyElementPicks() { return { 1: null, 4: null, 7: null }; }
let profile = loadProfile();
function loadProfile() {
  let raw = null;
  try { raw = localStorage.getItem(SAVE_KEY); } catch { raw = null; }
  if (!raw) return defaultProfile();
  try {
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) return defaultProfile();
    const def = defaultProfile();
    const p = { ...def, ...parsed, version: 6 };
    p.settings = { ...DEFAULT_SETTINGS, ...(parsed.settings && typeof parsed.settings === 'object' ? parsed.settings : {}) };
    p.settings.sens = clamp(Number(p.settings.sens) || 1, 0.3, 2.5);
    p.settings.fov = clamp(Number(p.settings.fov) || 78, 70, 90);
    if (typeof parsed.settings?.aimAssistOn !== 'boolean') p.settings.aimAssistOn = parsed.settings?.aimAssist === 0 ? false : true;
    else p.settings.aimAssistOn = parsed.settings.aimAssistOn;
    if (!['low', 'normal', 'high'].includes(p.settings.aimAssistStrength)) {
      const oldA = Number(parsed.settings?.aimAssist);
      p.settings.aimAssistStrength = Number.isFinite(oldA) ? (oldA < 0.3 ? 'low' : oldA > 0.6 ? 'high' : 'normal') : 'normal';
    }
    delete p.settings.aimAssist;
    p.settings.invertY = !!p.settings.invertY; p.settings.shake = p.settings.shake !== false; p.settings.bob = p.settings.bob !== false;
    if (!['auto', 'high', 'low'].includes(p.settings.quality)) p.settings.quality = 'auto';
    p.settings.volume = Number.isFinite(Number(p.settings.volume)) ? clamp(Number(p.settings.volume), 0, 1) : 0.6;
    p.settings.mute = !!p.settings.mute;
    p.tutorialDone = !!parsed.tutorialDone;
    if (!SPELLS[p.selectedSpell]) p.selectedSpell = 'lance';
    p.records = { ...def.records, ...(parsed.records && typeof parsed.records === 'object' ? parsed.records : {}) };
    p.records.games = Math.max(0, Math.floor(Number(p.records.games) || 0)); p.records.wins = clamp(Math.floor(Number(p.records.wins) || 0), 0, p.records.games);
    p.records.kills = Math.max(0, Math.floor(Number(p.records.kills) || 0));
    p.records.bestLevel = clamp(Math.floor(Number(p.records.bestLevel) || 1), 1, MAX_LEVEL);
    p.records.bestRank = clamp(Math.floor(Number(p.records.bestRank) || 20), 1, 20);
    p.records.bestTime = Math.max(0, Number(p.records.bestTime) || 0);
    p.records.chests = Math.max(0, Math.floor(Number(p.records.chests) || 0));
    // v259 : une seule monnaie (pièces). Les anciens éclats sont convertis en pièces (1 pour 1).
    p.coins = Math.max(0, Math.floor(Number(parsed.coins) || 0)) + Math.max(0, Math.floor(Number(parsed.shards) || 0));
    p.shopChests = Math.max(0, Math.floor(Number(parsed.shopChests) || 0));
    p.levelsUnlocked = clamp(Math.floor(Number(parsed.levelsUnlocked) || 1), 1, 15);
    p.devMode = parsed.devMode === true;
    p.accountXp = Math.max(0, Math.floor(Number(parsed.accountXp) || 0));
    p.pseudo = typeof parsed.pseudo === 'string' && parsed.pseudo.trim() ? sanitizePseudo(parsed.pseudo) : 'Apprenti';
    const epIn = parsed.elementPicks && typeof parsed.elementPicks === 'object' ? parsed.elementPicks : {};
    p.elementPicks = emptyElementPicks();
    for (const lvl of ELEMENT_CHOICE_LEVELS) p.elementPicks[lvl] = ELEMENTS[epIn[lvl]] ? epIn[lvl] : null;
    p.claimedMissions = Array.isArray(parsed.claimedMissions) ? parsed.claimedMissions.filter((k) => typeof k === 'string') : [];
    p.claimedRewards = Array.isArray(parsed.claimedRewards) ? parsed.claimedRewards.filter((k) => typeof k === 'string') : [];
    p.combosFound = Array.isArray(parsed.combosFound) ? parsed.combosFound.filter((k) => typeof k === 'string' && COMBOS[k]) : [];
    // v258 : seuls les personnages du nouveau catalogue sont conservés (les anciens héros et tenues supprimés ne sont pas repris).
    const chars = Array.isArray(parsed.characters) ? parsed.characters.filter((k) => typeof k === 'string' && CHAR_MAP[k]) : [];
    p.characters = [...new Set(chars)];
    if (!p.characters.includes(STARTER_CHARACTER)) p.characters.unshift(STARTER_CHARACTER);
    p.selectedCharacter = p.characters.includes(parsed.selectedCharacter) ? parsed.selectedCharacter : (p.devMode && CHAR_MAP[parsed.selectedCharacter] ? parsed.selectedCharacter : STARTER_CHARACTER);
    const selLv = clamp(Math.floor(Number(parsed.selectedLevel) || p.levelsUnlocked), 1, 15);
    p.selectedLevel = p.devMode ? selLv : Math.min(selLv, p.levelsUnlocked);
    p.spellsUsed = Array.isArray(parsed.spellsUsed) ? parsed.spellsUsed.filter((k) => typeof k === 'string' && /^[a-z]{2,4}$/.test(k)) : [];
    // Champs supprimés (équipement, anciens éclats, ancien verrou dev) : jamais conservés.
    delete p.inventory; delete p.equipped; delete p.collectedSkins; delete p.devUnlocked; delete p.shards;
    return p;
  } catch { return defaultProfile(); }
}
function saveProfile() { try { localStorage.setItem(SAVE_KEY, JSON.stringify(profile)); } catch { /* stockage indisponible */ } }
function sanitizePseudo(v) { return String(v == null ? '' : v).replace(/[<>]/g, '').replace(/\s+/g, ' ').trim().slice(0, 16) || 'Apprenti'; }
function devModeOn() { return profile.devMode === true; }
/* Un personnage est utilisable s'il est possédé normalement, ou si le mode développeur est actif (sans l'ajouter au profil). */
function ownsCharacter(key) { return !!CHAR_MAP[key] && (profile.characters.includes(key) || devModeOn()); }
function playerCharacterKey() { return ownsCharacter(profile.selectedCharacter) ? profile.selectedCharacter : STARTER_CHARACTER; }
function selectCharacter(key) { if (!ownsCharacter(key)) return false; profile.selectedCharacter = key; saveProfile(); return true; }
function resetProfile() { profile = defaultProfile(); try { localStorage.removeItem(SAVE_KEY); } catch { /* ignore */ } saveProfile(); }
/* ---- v259 : 15 niveaux progressifs (Niveau 1 = arène d'origine, puis les 14 maps) ---- */
const LEVEL_COUNT = 15;
function maxUnlockedLevel() { return clamp(Math.floor(Number(profile.levelsUnlocked) || 1), 1, LEVEL_COUNT); }
function levelUnlocked(n) { n = Math.floor(Number(n) || 0); return n >= 1 && n <= LEVEL_COUNT && (n <= maxUnlockedLevel() || devModeOn()); }
function currentLevel() { const n = clamp(Math.floor(Number(profile.selectedLevel) || 1), 1, LEVEL_COUNT); return levelUnlocked(n) ? n : maxUnlockedLevel(); }
function selectLevel(n) { n = Math.floor(Number(n) || 0); if (!levelUnlocked(n)) return false; profile.selectedLevel = n; saveProfile(); return true; }
/* Victoire au niveau n : débloque le suivant. Rejouer un niveau déjà débloqué ne retire rien. */
function completeLevel(n) {
  n = clamp(Math.floor(Number(n) || 1), 1, LEVEL_COUNT);
  let unlocked = null;
  if (n === maxUnlockedLevel() && n < LEVEL_COUNT) { profile.levelsUnlocked = n + 1; unlocked = n + 1; profile.selectedLevel = n + 1; }
  saveProfile(); return unlocked;
}
/* ---- v259 : mode développeur (code 12345 depuis la v265) — débloque tout à l'affichage sans modifier la progression réelle. ---- */
const DEV_CODE = '12345';
function setDevMode(on) {
  profile.devMode = !!on;
  if (!profile.devMode) {
    if (!profile.characters.includes(profile.selectedCharacter)) profile.selectedCharacter = profile.characters[0] || STARTER_CHARACTER;
    profile.selectedLevel = Math.min(clamp(Math.floor(Number(profile.selectedLevel) || 1), 1, LEVEL_COUNT), maxUnlockedLevel());
  } else {
    profile.selectedLevel = clamp(Math.floor(Number(profile.selectedLevel) || 1), 1, LEVEL_COUNT);
  }
  saveProfile();
  refreshDevSettings();
  if (state === 'menu') {
    refreshMenuUI();
    if (dom.collection && !dom.collection.classList.contains('hidden')) renderCollection();
    if (dom.levels && !dom.levels.classList.contains('hidden')) renderLevels();
    if (dom.grimoire && !dom.grimoire.classList.contains('hidden')) renderGrimoire(false);
    if (dom.rewards && !dom.rewards.classList.contains('hidden')) renderRewards();
    if (dom.missions && !dom.missions.classList.contains('hidden')) renderMissions();
  }
  return profile.devMode;
}
/* Bonus de personnage (passif + rareté) : remplace l'ancien équipement. */
function computeCharBonuses(key = playerCharacterKey()) {
  const c = charById(key), pas = c.passive || {};
  return {
    dmgBySpell: { lance: 0, spores: 0, gravity: 0 }, elemDmg: (pas.dmgPct || 0) / 100, dmgAllPct: (pas.dmgPct || 0) / 100,
    focusPct: (pas.focusPct || 0) / 100, armorPct: (pas.armorPct || 0) / 100, hpPct: (pas.hpPct || 0) / 100, xpPct: (pas.xpPct || 0) / 100,
    critPct: (pas.critPct || 0) / 100, shieldCap: pas.shieldCap || 0, speedPct: (pas.speedPct || 0) / 100, regen: pas.regen || 0,
    lifestealPct: (pas.lifestealPct || 0) / 100, crystalHeal: 0, dashCdRed: pas.dashCdRed || 0, charKey: c.key, rarity: c.rarity
  };
}
/* Sciences des dégâts du joueur : personnage seul, toujours plafonnées. */
function playerFocusOf(e) { return e.isPlayer ? clamp(e.b.focusPct + (e.charDef?.focusPct || 0) + ((e.shrineHasteT || 0) > 0 ? 0.25 : 0), 0, FOCUS_CAP) : clamp(e.b.focusPct, 0, FOCUS_CAP); }
function playerArmorOf(e) { return e.isPlayer ? clamp(e.b.armor + (e.charDef?.armorPct || 0), 0, ARMOR_CAP) : clamp(e.b.armor, 0, ARMOR_CAP); }
function playerCritOf(e) { return e.isPlayer ? clamp(e.b.crit + (e.charDef?.critPct || 0), 0, CRIT_CHANCE_CAP) : clamp(e.b.crit, 0, CRIT_CHANCE_CAP); }
function playerRegenOf(e) { return e.b.regen + (e.isPlayer ? (e.charDef?.regen || 0) : 0); }
const ULT_KINDS = new Set(['power', 'feu', 'vapeur', 'tornade', 'glace', 'vent', 'eau', 'explosion']);
const POISON_KINDS = new Set(['burn', 'vapeur', 'tornade', 'feu', 'explosion']);
function damageMultFor(caster, kind, target = null) {
  if (!caster) return 1;
  let m = 1;
  if (caster.isPlayer) {
    m += caster.bonusDmgPct || 0;
    if (target && caster._lastHitDist != null && caster._lastHitDist < 6.5) m += caster.closeDmgPct || 0;
    if (caster.charDef) m += caster.charDef.elemDmg || 0;
    if ((caster.shrineFuryT || 0) > 0) m += 0.25;
    if (caster.relicT > 0) m += RELIC.buffDmg; // relique temporaire des terrasses
  } else {
    m *= difficultyConfig().botDmgMult; // un seul paramètre de difficulté pour la force des bots
    if (caster.charDef) m += caster.charDef.elemDmg || 0; // passif du skin du bot (plus rare = plus fort)
  }
  return m;
}

/* =====================================================================
   4. DOM, RENDU 3D & MATÉRIAUX
   ===================================================================== */
const $ = (id) => document.getElementById(id);
const dom = {
  canvas: $('game-canvas'), hud: $('hud'), menu: $('menu'), pause: $('pause'), levelup: $('levelup'), result: $('result'),
  spellGrid: $('spell-grid'), btnCombat: $('btn-combat'), btnResume: $('btn-resume'), btnQuit: $('btn-quit'), btnPauseSettings: $('btn-pause-settings'),
  btnReplay: $('btn-replay'), btnMenu: $('btn-menu'), btnPause: $('btn-pause'),
  hudLevel: $('hud-level'), hudHpText: $('hud-hp-text'), hudHpFill: $('hud-hp-fill'), hudShieldFill: $('hud-shield-fill'), hpBar: document.querySelector('.hp-bar'),
  hudXpText: $('hud-xp-text'), hudXpFill: $('hud-xp-fill'), hudZone: $('hud-zone'), hudAltTag: $('hud-alt-tag'),
  hudTime: $('hud-time'), hudAlive: $('hud-alive'), hudKills: $('hud-kills'), hudMist: $('hud-mist'), hudMistRadius: $('hud-mist-radius'),
  hudSpellMini: $('hud-spell-mini'), mistLine: document.querySelector('.mist-line'), minimap: $('minimap'), altChips: [...document.querySelectorAll('.alt-chip')],
  dashIndicator: $('dash-indicator'), dashRingFill: $('dash-ring-fill'), dashText: $('dash-text'),
  joystick: $('joystick'), joystickKnob: $('joystick-knob'), btnFire: $('btn-fire'), fireIco: $('fire-ico'), fireLabel: $('fire-label'), btnDash: $('btn-dash'), touchDashCd: $('touch-dash-cd'),
  edgeChest: $('edge-chest'), edgeSafe: $('edge-safe'), edgeChestArrow: $('edge-chest-arrow'), edgeSafeArrow: $('edge-safe-arrow'), edgeChestDist: $('edge-chest-dist'),
  reticle: $('reticle'), nameplates: $('nameplates'), toasts: $('toasts'), vignette: $('vignette'), mistEdge: $('mist-edge'), pulseAlert: $('pulse-alert'),
  talentLevel: $('talent-level'), talentCards: $('talent-cards'), talentQueue: $('talent-queue'), levelCards: $('level-cards'),
  elemGlyph1: $('elem-glyph-1'), elemGlyph2: $('elem-glyph-2'), elemGlyph3: $('elem-glyph-3'), elemName1: $('elem-name-1'), elemName2: $('elem-name-2'), elemName3: $('elem-name-3'), slotElem1: $('slot-elem-1'), slotElem2: $('slot-elem-2'), slotElem3: $('slot-elem-3'),
  talentKicker: $('talent-kicker'), menuCombosCount: $('menu-combos-count'), btnCombos: $('btn-combos'), combos: $('combos'), combosGrid: $('combos-grid'), combosCount: $('combos-count'), btnCombosClose: $('btn-combos-close'),
  comboGlyph: $('combo-glyph'), comboName: $('combo-name'), comboCdFill: $('combo-cd-fill'), btnPower: $('btn-power'), powerGlyph: $('power-glyph'), powerText: $('power-text'),
  objectiveMarker: $('objective-marker'), objectiveArrow: $('objective-arrow'), objectiveText: $('objective-text'), objectiveAlt: $('objective-alt'), steamOverlay: $('steam-overlay'),
  ultLine: $('ult-line'), ultIco: $('ult-ico'), ultName: $('ult-name'), ultStatus: $('ult-status'), screenFlash: $('screen-flash'),
  treePanel: document.querySelector('.tree-panel'), treeSpellName: $('tree-spell-name'), treeLevel: $('tree-level'), treeBranches: $('tree-branches'), treeUltimates: $('tree-ultimates'), treeBonuses: $('tree-bonuses'),
  resultKicker: $('result-kicker'), resultTitle: $('result-title'), resultSubtitle: $('result-subtitle'), resultRank: $('result-rank'), resultKills: $('result-kills'), resultLevel: $('result-level'), resultTime: $('result-time'), resultBuild: $('result-build'), resultCrest: $('result-crest'), resultModal: document.querySelector('.result-modal'),
  resultShards: $('result-shards'), resultLoot: $('result-loot'),
  compass: $('compass'), hitmarker: $('hitmarker'), dmgArcs: $('dmg-arcs'), killfeed: $('killfeed'), lockHint: $('lock-hint'), rotateDevice: $('rotate-device'),
  zoneToast: $('zone-toast'), btnFullscreen: $('btn-fullscreen'), btnMenuFullscreen: $('btn-menu-fullscreen'), menuFullscreenLabel: $('menu-fullscreen-label'),
  crystalMarker: $('crystal-marker'), crystalMarkerArrow: $('crystal-marker-arrow'), crystalMarkerText: $('crystal-marker-text'), crystalMarkerAlt: $('crystal-marker-alt'),
  safeMarker: $('safe-marker'), safeMarkerArrow: $('safe-marker-arrow'), safeMarkerText: $('safe-marker-text'),
  dmgNumbers: $('dmg-numbers'), damageFlash: $('damage-flash'), mistAlert: $('mist-alert'), mistAlertText: $('mist-alert-text'), hudLastDmg: $('hud-last-dmg'), blessingHud: $('blessing-hud'),
  btnCollection: $('btn-collection'), btnInventory: $('btn-inventory'), btnSettings: $('btn-settings'), btnTutorial: $('btn-tutorial'),
  chestReveal: $('chest-reveal'), crChestImg: $('cr-chest-img'), crResult: $('cr-result'), crArt: $('cr-art'), crName: $('cr-name'), crRarity: $('cr-rarity'), crBadge: $('cr-rarity-badge'), crOk: $('cr-ok'), crKicker: $('cr-kicker'), crChestWrap: $('cr-anim'),
  tutoBox: $('tuto-box'), tutoTitle: $('tuto-title'), tutoText: $('tuto-text'), tutoStep: $('tuto-step'), tutoDots: $('tuto-dots'), btnTutoSkip: $('btn-tuto-skip'),
  tutoGuide: $('tuto-guide'), tutoGuideArrow: $('tuto-guide-arrow'), tutoGuideText: $('tuto-guide-text'), btnTutoNext: $('btn-tuto-next'),
  setVolume: $('set-volume'), setMute: $('set-mute'), valVolume: $('val-volume'), setMusic: $('set-music'), valMusic: $('val-music'), resultShardsDetail: $('result-shards-detail'), invSetBanner: $('inv-set-banner'),
  btnCollectionClose: $('btn-collection-close'), btnInventoryClose: $('btn-inventory-close'), btnSettingsClose: $('btn-settings-close'),
  menuHeroStage: $('menu-hero-stage'), menuCharName: $('menu-char-name'), menuCharPassive: $('menu-char-passive'), menuRecord: $('menu-record'), menuGearSummary: $('menu-gear-summary'), menuCollectionCount: $('menu-collection-count'), menuInventoryCount: $('menu-inventory-count'),
  collection: $('collection'), collectionBody: $('collection-body'), shopBody: $('shop-body'), shopSide: $('shop-side'), shopMain: $('shop-main'), collectionBuy: $('collection-buy'), collectionShardPill: $('collection-shard-pill'), collectionCoinPill: $('collection-coin-pill'), collectionCoins: $('collection-coins'), collectionStage: $('collection-stage'), collectionCharName: $('collection-char-name'), collectionCharRarity: $('collection-char-rarity'), collectionCharPassive: $('collection-char-passive'), collectionCharGear: $('collection-char-gear'), collectionGrid: $('collection-grid'), collectionShards: $('collection-shards'),
  inventory: $('inventory'), invEquipped: $('inv-equipped'), invTabs: $('inv-tabs'), invList: $('inv-list'), invCompare: $('inv-compare'), inventoryShards: $('inventory-shards'),
  settings: $('settings'), setSens: $('set-sens'), setFov: $('set-fov'), setAssist: $('set-assist'), setInvert: $('set-invert'), setShake: $('set-shake'), setBob: $('set-bob'), setQuality: $('set-quality-select'), valSens: $('val-sens'), valFov: $('val-fov'), valAssist: $('val-assist'), btnResetSave: $('btn-reset-save'),
  confirmModal: $('confirm-modal'), confirmKicker: $('confirm-kicker'), confirmTitle: $('confirm-title'), confirmText: $('confirm-text'), confirmYes: $('confirm-yes'), confirmNo: $('confirm-no'),
  // v240 : nouveau menu, grimoire, récompenses, missions, aides à la visée, marqueur d'accroche.
  aimMarker: $('aim-marker'),
  menuPseudo: $('menu-pseudo'), menuLevel: $('menu-account-level'), menuXpFill: $('menu-account-xp-fill'), menuXpText: $('menu-account-xp-text'), menuCoins: $('menu-coins'),
  levels: $('levels'), levelsGrid: $('levels-grid'), levelsCoins: $('levels-coins'), btnLevels: $('btn-levels'), btnLevelsClose: $('btn-levels-close'),
  btnDev: $('btn-dev'), devCodeBox: $('dev-code-box'), devCodeInput: $('dev-code-input'), devCodeOk: $('dev-code-ok'), devActiveBox: $('dev-active-box'), btnDevOff: $('btn-dev-off'),
  menuHeroCanvas: $('menu-hero-canvas'), menuHeroStage: $('menu-hero-stage'), menuHeroFallback: $('menu-hero-fallback'), menuCharName: $('menu-char-name'), menuCharPassive: $('menu-char-passive'), menuGearSlots: $('menu-gear-slots'),
  btnRewards: $('btn-rewards'), btnMissions: $('btn-missions'), btnShop: $('btn-shop'),
  grimoire: $('grimoire'), grimoireCircle: $('grimoire-circle'), grimoireCircleArt: $('grimoire-circle-art'), grimoireNodes: $('grimoire-nodes'), grimoireSpecial: $('grimoire-special'),
  grimoireSheetBody: $('grimoire-sheet-body'), grimoireProgress: $('grimoire-progress'), grimoireBanner: $('grimoire-banner'),
  btnGrimoireClose: $('btn-grimoire-close'),
  rewards: $('rewards'), rewardsList: $('rewards-list'), btnRewardsClose: $('btn-rewards-close'), missions: $('missions'), missionsList: $('missions-list'), btnMissionsClose: $('btn-missions-close'),
  setAssistOn: $('set-assist-on'), setAssistStrength: $('set-assist-strength'),
  collectionKicker: $('collection-kicker'), collectionTitle: $('collection-title'), collectionNote: $('collection-note')
};
/* =====================================================================
   SONS GÉNÉRÉS (WebAudio, aucun fichier externe)
   ===================================================================== */
const Sfx = (() => {
  let ctx = null, master = null, noiseBuf = null, unlocked = false, curPan = 0;
  const lastAt = {};
  function ensure() {
    if (ctx) return ctx;
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    try { ctx = new AC(); master = ctx.createGain(); master.gain.value = 0.6; master.connect(ctx.destination); } catch { ctx = null; }
    return ctx;
  }
  function unlock() {
    unlocked = true;
    const c = ensure();
    if (c && c.state === 'suspended') { try { c.resume(); } catch { /* ignore */ } }
    try { if (typeof Music !== 'undefined' && Music && Music.unlock) Music.unlock(); } catch { /* musique indisponible */ }
  }
  function vol() { const s = profile.settings; const v = s.mute ? 0 : clamp(Number(s.volume), 0, 1); return Number.isFinite(v) ? v : 0.6; }
  function tone(freq, dur, opts = {}) {
    const c = ctx; if (!c) return;
    try {
      const t0 = c.currentTime + (opts.delay || 0);
      const o = c.createOscillator(), g = c.createGain();
      o.type = opts.type || 'sine';
      o.frequency.setValueAtTime(freq, t0);
      if (opts.to) o.frequency.exponentialRampToValueAtTime(Math.max(20, opts.to), t0 + dur);
      const v = Math.max(0.0002, opts.vol ?? 0.3);
      g.gain.setValueAtTime(0.0001, t0);
      g.gain.exponentialRampToValueAtTime(v, t0 + Math.min(0.02, dur * 0.25));
      g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
      let node = o;
      const pan = opts.pan ?? curPan;
      if (pan && c.createStereoPanner) { const p = c.createStereoPanner(); p.pan.value = clamp(pan, -1, 1); node.connect(p); node = p; }
      node.connect(g); g.connect(master);
      o.start(t0); o.stop(t0 + dur + 0.03);
    } catch { /* audio indisponible */ }
  }
  function noise(dur, opts = {}) {
    const c = ctx; if (!c) return;
    try {
      if (!noiseBuf) { noiseBuf = c.createBuffer(1, Math.floor(c.sampleRate * 0.5), c.sampleRate); const d = noiseBuf.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = vrand() * 2 - 1; }
      const t0 = c.currentTime + (opts.delay || 0);
      const src = c.createBufferSource(); src.buffer = noiseBuf; src.loop = true;
      const f = c.createBiquadFilter(); f.type = opts.filter || 'bandpass'; f.frequency.setValueAtTime(opts.freq || 1200, t0);
      if (opts.to) f.frequency.exponentialRampToValueAtTime(Math.max(40, opts.to), t0 + dur);
      f.Q.value = opts.q ?? 1.2;
      const g = c.createGain(); const v = Math.max(0.0002, opts.vol ?? 0.25);
      g.gain.setValueAtTime(0.0001, t0); g.gain.exponentialRampToValueAtTime(v, t0 + Math.min(0.015, dur * 0.2)); g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
      let node = src; node.connect(f); node = f;
      const pan = opts.pan ?? curPan;
      if (pan && c.createStereoPanner) { const p = c.createStereoPanner(); p.pan.value = clamp(pan, -1, 1); node.connect(p); node = p; }
      node.connect(g); g.connect(master);
      src.start(t0); src.stop(t0 + dur + 0.03);
    } catch { /* audio indisponible */ }
  }
  const LIB = {
    click: () => { tone(660, 0.06, { type: 'triangle', vol: 0.16 }); tone(990, 0.05, { type: 'sine', vol: 0.08, delay: 0.02 }); },
    crystal: () => { tone(1320, 0.09, { type: 'triangle', vol: 0.14 }); tone(1760, 0.12, { type: 'sine', vol: 0.10, delay: 0.05 }); noise(0.05, { freq: 3200, vol: 0.05 }); },
    lance: () => { tone(880, 0.12, { type: 'sawtooth', to: 320, vol: 0.16 }); noise(0.08, { freq: 2600, to: 900, vol: 0.1 }); },
    spores: () => { noise(0.3, { freq: 520, to: 240, vol: 0.2, q: 0.8 }); tone(190, 0.26, { type: 'sine', to: 120, vol: 0.14 }); },
    gravity: () => { tone(170, 0.34, { type: 'sine', to: 420, vol: 0.2 }); tone(340, 0.3, { type: 'triangle', to: 680, vol: 0.08, delay: 0.04 }); },
    hit: () => { tone(1250, 0.05, { type: 'square', vol: 0.09 }); noise(0.04, { freq: 3200, vol: 0.08 }); },
    headshot: () => { noise(0.028, { freq: 5200, to: 2400, vol: 0.18, q: 2.4 }); tone(2350, 0.032, { type: 'square', to: 1500, vol: 0.11 }); tone(3200, 0.02, { type: 'triangle', vol: 0.06, delay: 0.012 }); },
    kill: () => { tone(520, 0.1, { type: 'triangle', vol: 0.2 }); tone(780, 0.14, { type: 'triangle', vol: 0.18, delay: 0.08 }); tone(1040, 0.2, { type: 'sine', vol: 0.16, delay: 0.16 }); },
    levelup: () => { [523, 659, 784, 1047].forEach((f, i) => tone(f, 0.22, { type: 'triangle', vol: 0.16, delay: i * 0.075 })); },
    talent: () => { tone(700, 0.1, { type: 'sine', vol: 0.16 }); tone(1050, 0.16, { type: 'sine', vol: 0.14, delay: 0.06 }); },
    chest: () => { [392, 523, 659, 784, 1047].forEach((f, i) => tone(f, 0.3, { type: 'triangle', vol: 0.15, delay: i * 0.07 })); noise(0.5, { freq: 1800, to: 600, vol: 0.08, delay: 0.05 }); },
    portal: () => { tone(300, 0.3, { type: 'sine', to: 1200, vol: 0.16 }); noise(0.3, { freq: 900, to: 3000, vol: 0.08 }); },
    mist: () => { tone(220, 0.5, { type: 'sine', to: 140, vol: 0.2 }); tone(165, 0.55, { type: 'triangle', to: 110, vol: 0.12, delay: 0.12 }); },
    pulse: () => { tone(140, 0.35, { type: 'sine', to: 70, vol: 0.22 }); noise(0.3, { freq: 300, to: 120, vol: 0.12 }); },
    ult: () => { tone(180, 0.5, { type: 'sawtooth', to: 720, vol: 0.18 }); noise(0.55, { freq: 700, to: 3200, vol: 0.14 }); tone(880, 0.3, { type: 'triangle', vol: 0.1, delay: 0.2 }); },
    victory: () => { [523, 659, 784, 1047, 1319].forEach((f, i) => tone(f, 0.34, { type: 'triangle', vol: 0.17, delay: i * 0.11 })); },
    defeat: () => { [392, 330, 262, 196].forEach((f, i) => tone(f, 0.4, { type: 'sine', vol: 0.18, delay: i * 0.14 })); },
    dash: () => { noise(0.14, { freq: 1800, to: 500, vol: 0.12 }); },
    jump: () => { tone(300, 0.12, { type: 'sine', to: 520, vol: 0.1 }); },
    hurt: () => { tone(160, 0.12, { type: 'square', to: 90, vol: 0.12 }); },
    // Refonte session 1 : sons des éléments et des combinaisons.
    feu: () => { noise(0.22, { freq: 900, to: 250, vol: 0.2 }); tone(240, 0.2, { type: 'sawtooth', to: 90, vol: 0.14 }); },
    eau: () => { noise(0.2, { freq: 1400, to: 600, vol: 0.16, q: 1.2 }); tone(420, 0.16, { type: 'sine', to: 180, vol: 0.12 }); },
    vent: () => { tone(1200, 0.09, { type: 'sawtooth', to: 420, vol: 0.1 }); noise(0.07, { freq: 3600, to: 1400, vol: 0.08 }); },
    vapeur: () => { noise(0.42, { freq: 2600, to: 900, vol: 0.16, q: 0.6 }); tone(320, 0.3, { type: 'sine', to: 520, vol: 0.08 }); },
    tornade: () => { noise(0.5, { freq: 300, to: 1400, vol: 0.2, q: 0.7 }); tone(120, 0.45, { type: 'sawtooth', to: 300, vol: 0.1 }); },
    glace: () => { tone(1700, 0.08, { type: 'triangle', to: 900, vol: 0.14 }); tone(2300, 0.1, { type: 'sine', vol: 0.08, delay: 0.03 }); },
    explosion: () => { noise(0.34, { freq: 520, to: 90, vol: 0.3 }); tone(110, 0.32, { type: 'sine', to: 48, vol: 0.24 }); },
    card: () => { tone(880, 0.08, { type: 'triangle', vol: 0.12 }); tone(1175, 0.1, { type: 'sine', vol: 0.1, delay: 0.05 }); },
    power: () => { tone(200, 0.4, { type: 'sawtooth', to: 900, vol: 0.2 }); noise(0.4, { freq: 600, to: 3600, vol: 0.16 }); tone(1320, 0.25, { type: 'triangle', vol: 0.1, delay: 0.16 }); },
    // Refonte session 2 : sons propres aux 10 combinaisons à 3 éléments (timbres et hauteurs distincts).
    fournaise: () => { noise(0.65, { freq: 260, to: 70, vol: 0.34 }); tone(82, 0.6, { type: 'sawtooth', to: 38, vol: 0.26 }); tone(196, 0.3, { type: 'triangle', vol: 0.14, delay: 0.05 }); },
    maree: () => { noise(0.7, { freq: 700, to: 300, vol: 0.2, q: 0.5 }); tone(294, 0.35, { type: 'sine', to: 147, vol: 0.16 }); noise(0.5, { freq: 1800, to: 500, vol: 0.12, delay: 0.18 }); },
    tempete: () => { noise(0.16, { freq: 1200, to: 4200, vol: 0.18 }); tone(1320, 0.12, { type: 'sawtooth', to: 520, vol: 0.14 }); tone(660, 0.18, { type: 'triangle', vol: 0.1, delay: 0.06 }); },
    braise: () => { noise(0.9, { freq: 3200, to: 800, vol: 0.15, q: 0.5 }); tone(392, 0.45, { type: 'sine', to: 196, vol: 0.1 }); },
    serpent: () => { tone(320, 0.55, { type: 'sawtooth', to: 180, vol: 0.16 }); tone(420, 0.5, { type: 'sawtooth', to: 240, vol: 0.12, delay: 0.14 }); noise(0.5, { freq: 500, to: 1600, vol: 0.14, delay: 0.05 }); },
    source: () => { noise(0.5, { freq: 500, to: 2400, vol: 0.22, q: 0.8 }); tone(233, 0.4, { type: 'sine', to: 932, vol: 0.16 }); tone(1175, 0.2, { type: 'triangle', vol: 0.08, delay: 0.2 }); },
    givre: () => { [2093, 2637, 3136].forEach((f, i) => tone(f, 0.1, { type: 'triangle', vol: 0.1, delay: i * 0.05 })); noise(0.2, { freq: 4200, to: 2200, vol: 0.1 }); },
    aile: () => { [660, 880, 1100, 1320, 1540].forEach((f, i) => tone(f, 0.07, { type: 'sawtooth', vol: 0.08, delay: i * 0.05 })); noise(0.3, { freq: 1600, to: 3800, vol: 0.14 }); },
    brume: () => { noise(0.8, { freq: 900, to: 450, vol: 0.18, q: 0.4 }); tone(523, 0.5, { type: 'sine', to: 392, vol: 0.1 }); tone(784, 0.4, { type: 'sine', to: 587, vol: 0.06, delay: 0.12 }); },
    ether: () => { tone(523, 0.5, { type: 'sine', to: 784, vol: 0.14 }); tone(784, 0.5, { type: 'triangle', to: 1047, vol: 0.1, delay: 0.12 }); tone(1047, 0.4, { type: 'sine', vol: 0.08, delay: 0.24 }); },
    // Vague 242 : trois temps distincts par sort (anticipation, voyage, impact) — timbre et hauteur propres à chaque sort.
    spellant: (o = {}) => { const dl = o.delay || 0, f = o.f || 520; tone(f, 0.12, { type: o.type || 'triangle', to: f * 1.55, vol: 0.10, delay: dl }); noise(0.08, { freq: f * 0.7, to: f * 1.5, vol: 0.05, delay: dl }); },
    spellgo: (o = {}) => { const dl = o.delay || 0, f = o.f || 520; noise(0.16, { freq: o.f2 || 1200, to: (o.f2 || 1200) * 0.5, vol: 0.09, q: 0.9, delay: dl }); tone(f * 1.3, 0.1, { type: 'sine', to: f * 0.85, vol: 0.055, delay: dl }); },
    spellhit: (o = {}) => { const dl = o.delay || 0, f = o.f || 520; noise(0.24, { freq: o.f2 || 1200, to: Math.max(90, (o.f2 || 1200) * 0.18), vol: 0.17, delay: dl }); tone(f * 0.55, 0.22, { type: 'sine', to: Math.max(50, f * 0.28), vol: 0.12, delay: dl }); }
  };
  function play(name, opts = {}) {
    const v = vol(); if (v <= 0.001) return;
    if (!ctx && !unlocked) return;
    const c = ensure(); if (!c) return;
    if (c.state === 'suspended') { try { c.resume(); } catch { /* ignore */ } }
    const now = performance.now();
    if (lastAt[name] && now - lastAt[name] < (opts.minGap ?? 45)) return;
    lastAt[name] = now;
    const fn = LIB[name]; if (!fn) return;
    curPan = opts.pan || 0;
    master.gain.value = clamp(v * (opts.volMul ?? 1), 0, 1);
    try { fn(opts); } catch { /* audio indisponible */ }
    curPan = 0;
  }
  return { play, unlock, isUnlocked: () => unlocked };
})();
function sfx(name, opts) { Sfx.play(name, opts); }
/* Musique d'ambiance discrète, générée en WebAudio (aucun fichier externe) : nappe douce + arpège lent.
   Volume réglable dans les paramètres (set-music) et coupée par le muet général. */
const Music = (() => {
  let ctx = null, out = null, timer = null, step = 0, unlocked = false;
  const SEQ = [220, 261.63, 293.66, 329.63, 392, 329.63, 293.66, 261.63];
  const ROOTS = [110, 98, 130.81, 123.47];
  function ensure() {
    if (ctx) return ctx;
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    try { ctx = new AC(); out = ctx.createGain(); out.gain.value = 1; out.connect(ctx.destination); } catch { ctx = null; }
    return ctx;
  }
  function vol() {
    const s = profile.settings || {};
    const v = s.mute ? 0 : clamp((Number(s.volume) + 0.4) * Number(s.music), 0, 1.4);
    return Number.isFinite(v) ? v : 0;
  }
  function note(freq, dur, delay, v, type) {
    if (!ctx || !out) return;
    try {
      const t0 = ctx.currentTime + delay;
      const o = ctx.createOscillator(), g = ctx.createGain();
      o.type = type || 'sine'; o.frequency.setValueAtTime(freq, t0);
      g.gain.setValueAtTime(0.0001, t0);
      g.gain.exponentialRampToValueAtTime(Math.max(0.0002, v), t0 + Math.min(0.9, dur * 0.3));
      g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
      o.connect(g); g.connect(out); o.start(t0); o.stop(t0 + dur + 0.05);
    } catch { /* audio indisponible */ }
  }
  function tick() {
    const v = vol(); if (v <= 0.001 || !ctx || ctx.state === 'suspended' || document.hidden) return;
    const root = ROOTS[Math.floor(step / 4) % ROOTS.length];
    if (step % 4 === 0) { note(root, 4.4, 0, 0.030 * v, 'sine'); note(root * 1.5, 4.2, 0.1, 0.016 * v, 'triangle'); }
    const n = SEQ[step % SEQ.length];
    note(n, 1.5, 0, 0.038 * v, 'sine');
    note(n * 1.5, 1.2, 0.45, 0.022 * v, 'triangle');
    if (step % 2 === 1) note(n * 2, 0.9, 0.9, 0.013 * v, 'sine');
    step++;
  }
  function unlock() {
    unlocked = true;
    const c = ensure(); if (!c) return;
    if (c.state === 'suspended') { try { c.resume(); } catch { /* ignore */ } }
    if (!timer) { timer = setInterval(tick, 1500); tick(); }
  }
  return { unlock, isRunning: () => !!timer && !!ctx, isUnlocked: () => unlocked, tickOnce: tick, get step() { return step; } };
})();
window.__rfMusic = Music;
// Son d'un bot/allié proche : volume selon la distance, panoramique simple gauche/droite (indication de direction).
function sfxAt(name, x, z, alt, baseVol = 0.6) {
  if (!player || !player.alive || player.alt !== alt) return;
  const dx = x - player.x, dz = z - player.z, d = Math.hypot(dx, dz);
  if (d > 26) return;
  const att = clamp(1 - d / 26, 0, 1);
  const pan = (-dx * Math.cos(camState.yaw) + dz * Math.sin(camState.yaw)) / (d || 1);
  Sfx.play(name, { volMul: att * baseVol, pan: pan * 0.8, minGap: 75 });
}
/* Vague 242 : sons d'anticipation / voyage / impact par sort. Volume baissé pour les bots lointains. */
const SPELL_SFX = {
  base: { f: 440, f2: 1200, type: 'sine', hit: 0.16 }, feu: { f: 260, f2: 900, type: 'sawtooth', hit: 0.18 }, eau: { f: 520, f2: 1600, type: 'sine', hit: 0.18 }, vent: { f: 880, f2: 2800, type: 'triangle', hit: 0.15 },
  ff: { f: 200, f2: 700, type: 'sawtooth', hit: 0.8 }, ee: { f: 430, f2: 1500, type: 'sine', hit: 0.16 }, vv: { f: 980, f2: 3200, type: 'triangle', hit: 0.15 }, fe: { f: 360, f2: 1300, type: 'sine', hit: 0.8 }, fv: { f: 300, f2: 1100, type: 'sawtooth', hit: 0.8 }, ev: { f: 1100, f2: 2400, type: 'triangle', hit: 0.17 },
  fff: { f: 120, f2: 520, type: 'sawtooth', hit: 0.8 }, eee: { f: 350, f2: 1100, type: 'sine', hit: 0.8 }, vvv: { f: 1040, f2: 3400, type: 'triangle', hit: 0.45 }, ffe: { f: 280, f2: 1000, type: 'sawtooth', hit: 0.8 }, ffv: { f: 240, f2: 860, type: 'sawtooth', hit: 0.8 }, eef: { f: 470, f2: 1900, type: 'sine', hit: 0.8 }, eev: { f: 1320, f2: 3000, type: 'triangle', hit: 0.45 }, vvf: { f: 760, f2: 2600, type: 'triangle', hit: 0.15 }, vve: { f: 620, f2: 1500, type: 'sine', hit: 0.8 }, fev: { f: 700, f2: 2000, type: 'sine', hit: 1.2 }
};
function spellSfx(caster, combo, phase) {
  if (!caster || !combo) return;
  const c = SPELL_SFX[combo.key] || SPELL_SFX.base;
  const name = phase === 'ant' ? 'spellant' : phase === 'go' ? 'spellgo' : 'spellhit';
  const delay = phase === 'ant' ? 0 : phase === 'go' ? 0.09 : (c.hit || 0.2);
  if (caster.isPlayer) { Sfx.play(name, { f: c.f, f2: c.f2, type: c.type, delay }); return; }
  if (!player) return;
  const dx = caster.x - player.x, dz = caster.z - player.z, d = Math.hypot(dx, dz);
  if (d > 32) return; // bot lointain : volume baissé jusqu'à zéro
  const att = clamp(1 - d / 32, 0, 1);
  const pan = (-dx * Math.cos(camState.yaw) + dz * Math.sin(camState.yaw)) / (d || 1);
  Sfx.play(name, { f: c.f, f2: c.f2, type: c.type, delay, volMul: 0.15 + att * 0.45, pan: pan * 0.8, minGap: 80 });
}

/* =====================================================================
   DIDACTICIEL EN JEU (première partie ou rejoué depuis le menu)
   ===================================================================== */
/* Vague 242 : didacticiel refait pour la vue du dessus et la progression (8 étapes courtes, < 60 s, Passer, rejouable). */
const TUTORIAL_STEPS = [
  { id: 'move', title: 'Se déplacer',
    pc: 'Vue du dessus : déplacez-vous avec ZQSD, WASD ou les flèches. Avancez de quelques pas.',
    touch: 'Vue du dessus : poussez le joystick GAUCHE pour marcher. Avancez de quelques pas.' },
  { id: 'look', title: 'Orienter le personnage',
    pc: 'Déplacez la souris : le réticule vise le sol et votre mage regarde vers ce point. Clique droit maintenu = visée précise.',
    touch: 'Le personnage se tourne dans la direction où vous poussez le stick GAUCHE. La caméra reste fixe, nord en haut. Le gros bouton d’attaque à droite tire droit devant lui.' },
  { id: 'fire', title: 'Tirer',
    pc: 'Clic gauche (maintenu) pour tirer l’attaque de base sur le mannequin doré. Vous n’avez encore aucun élément : c’est normal.',
    touch: 'Maintiens le gros bouton d’attaque à droite pour tirer l’attaque de base sur le mannequin doré. Elle vise automatiquement un adversaire dans le cône devant toi.' },
  { id: 'crystal', title: 'Ramassez des cristaux',
    pc: 'Ramassez les cristaux bleus autour de vous : ils donnent de l’XP pour passer niveau 1.',
    touch: 'Ramassez les cristaux bleus autour de vous : ils donnent de l’XP pour passer niveau 1.' },
  { id: 'element', title: 'Choisir son 1er élément (niveau 1)',
    pc: 'Niveau 1 : les 3 cartes ÉLÉMENT s’affichent en BAS, sans pause. Choisissez Feu, Eau ou Vent (clic ou touche 1, 2, 3).',
    touch: 'Niveau 1 : les 3 cartes ÉLÉMENT s’affichent en BAS, sans pause. Touchez Feu, Eau ou Vent.' },
  { id: 'talent', title: 'Choisir une carte de bonus',
    pc: 'Niveau 2 : les cartes de bonus s’affichent aussi en bas. Cliquez-en une ou tapez 1, 2 ou 3, le combat continue.',
    touch: 'Niveau 2 : les cartes de bonus s’affichent aussi en bas. Touchez celle que vous voulez, le combat continue.' },
  { id: 'beam', title: 'Repérer le coffre du sommet',
    pc: 'Le faisceau doré marque le coffre au sommet. Une flèche en bord d’écran l’indique en permanence : tournez la caméra vers lui.',
    touch: 'Le faisceau doré marque le coffre au sommet. La flèche « Coffre » en bord d’écran l’indique : pousse le stick GAUCHE dans sa direction pour avancer vers lui.' },
  { id: 'under', title: 'Brume et abri',
    pc: 'La brume violette se referme du bord vers le centre. Suivez l’indicateur vert « Zone sûre » et mettez-vous à l’abri sous la montagne.',
    touch: 'La brume violette se referme du bord vers le centre. Suivez l’indicateur vert « Zone sûre » et mettez-vous à l’abri sous la montagne.' },
];
const TUT_CLIMB_STEP = TUTORIAL_STEPS.findIndex((s) => s.id === 'climb');
const tut = { active: false, step: 0, flags: {}, x0: 0, z0: 0, lookAcc: 0, force: false, crystalsSpawned: false, casts: 0, hitArmedCast: 0 };
const _tutGuide = { key: '' };
const tutorialBlocksClimb = () => tut.active && tut.step < TUT_CLIMB_STEP;
function startTutorial(force) {
  tut.active = !!force || !profile.tutorialDone;
  tut.step = 0; tut.flags = {}; tut.lookAcc = 0; tut.force = false; tut.crystalsSpawned = false; tut.casts = 0; tut.hitArmedCast = 0;
  if (player) { tut.x0 = player.x; tut.z0 = player.z; tut.px = player.x; tut.pz = player.z; }
  tut.travel = 0;
  updateTutorialUI();
}
function enterTutorialStep(id) {
  if (!tut.active) return;
  if (id === 'fire') tut.hitArmedCast = tut.casts;
  if (id === 'crystal' && !tut.crystalsSpawned) { tut.crystalsSpawned = true; spawnTutorialCrystals(); }
  if (id === 'briefing') {
    // Le bouton final se clique à la souris : on libère la capture sans mettre en pause.
    exitPointerLock();
  }
}
function tutComplete(id) {
  if (!tut.active) return;
  const cur = TUTORIAL_STEPS[tut.step];
  if (!cur || cur.id !== id) return; // une seule consigne à la fois : on suit l'ordre des étapes
  tut.flags[id] = true;
  tut.step++;
  if (tut.step >= TUTORIAL_STEPS.length) { finishTutorial(false); return; }
  enterTutorialStep(TUTORIAL_STEPS[tut.step].id);
  updateTutorialUI();
}
function finishTutorial(skipped) {
  if (!tut.active) return;
  tut.active = false; tut.force = false;
  if (!profile.tutorialDone) { profile.tutorialDone = true; saveProfile(); }
  updateTutorialUI();
  // Le didacticiel se termine sur une vraie partie neuve : mannequins, brume et bots repartent à zéro.
  if (state === 'playing' || state === 'paused' || state === 'levelup') {
    startGame();
    if (!mapActive) showToast(skipped ? 'Didacticiel passé : à vous de jouer !' : 'Didacticiel terminé ! Bonne chance dans l\'arène.', skipped ? '' : 'good');
  } else updateTutorialUI();
}
function updateTutorialUI() {
  if (!dom.tutoBox) return;
  const show = tut.active && state === 'playing';
  dom.tutoBox.classList.toggle('hidden', !show);
  const stepId = show ? ((TUTORIAL_STEPS[Math.min(tut.step, TUTORIAL_STEPS.length - 1)] || {}).id) : '';
  if (dom.btnFire) dom.btnFire.classList.toggle('tuto-glow', stepId === 'fire' || stepId === 'hit');
  if (dom.joystick) dom.joystick.classList.toggle('tuto-glow', stepId === 'move');
  if (dom.btnDash) dom.btnDash.classList.toggle('tuto-glow', stepId === 'dash');
  if (!show) {
    if (dom.tutoGuide) dom.tutoGuide.classList.add('hidden');
    if (dom.btnTutoNext) dom.btnTutoNext.classList.add('hidden');
    _tutGuide.key = '';
    return;
  }
  const step = TUTORIAL_STEPS[Math.min(tut.step, TUTORIAL_STEPS.length - 1)];
  const touch = isTouchUi();
  if (dom.tutoTitle) dom.tutoTitle.textContent = step.title || '';
  dom.tutoText.textContent = touch ? step.touch : step.pc;
  dom.tutoStep.textContent = `Étape ${tut.step + 1} / ${TUTORIAL_STEPS.length}`;
  dom.btnTutoSkip.textContent = touch ? 'Passer' : 'Passer · K';
  if (dom.btnTutoNext) {
    dom.btnTutoNext.classList.toggle('hidden', step.id !== 'briefing');
    dom.btnTutoNext.textContent = touch ? 'J\'ai compris — Jouer' : 'J\'ai compris — Jouer (Entrée)';
  }
  dom.tutoDots.innerHTML = '';
  for (let i = 0; i < TUTORIAL_STEPS.length; i++) {
    const d = document.createElement('i');
    if (i < tut.step) d.className = 'done'; else if (i === tut.step) d.className = 'cur';
    dom.tutoDots.appendChild(d);
  }
  updateTutorialGuide(true);
}
function nearestUpRoute(alt, x, z) {
  let best = null, bestD = Infinity;
  for (const p of PORTALS) {
    if (p.alt !== alt) continue;
    const d = dist2d(x, z, p.x, p.z);
    if (d < bestD) { bestD = d; best = { x: p.x, z: p.z, label: `Portail → altitude ${p.toAlt}` }; }
  }
  for (const r of RAMPS) {
    if (r.from !== alt) continue;
    const d = dist2d(x, z, r.bx, r.bz);
    if (d < bestD) { bestD = d; best = { x: r.bx, z: r.bz, label: `Rampe → altitude ${r.to}` }; }
  }
  return best;
}
function updateTutorialGuide(force = false) {
  if (!dom.tutoGuide) return;
  if (!tut.active || state !== 'playing' || !player) { dom.tutoGuide.classList.add('hidden'); _tutGuide.key = ''; return; }
  const step = TUTORIAL_STEPS[Math.min(tut.step, TUTORIAL_STEPS.length - 1)];
  let target = null, label = '';
  if (step.id === 'fire') {
    let bd = Infinity;
    for (const b of bots) {
      if (!b.alive || !b._dummy || b.alt !== player.alt) continue;
      const d = dist2d(player.x, player.z, b.x, b.z);
      if (d < bd) { bd = d; target = b; label = `Mannequin · ${Math.max(1, Math.round(d))} m`; }
    }
  } else if (step.id === 'crystal' || step.id === 'element') {
    if (player.loadout.length < 1) {
      let best = null, bestScore = Infinity, bestD = 0;
      for (const p of pickups) {
        if (p.alt !== player.alt) continue;
        const d = dist2d(player.x, player.z, p.x, p.z);
        const score = d - (p._tutorial ? 100 : 0);
        if (score < bestScore) { bestScore = score; best = p; bestD = d; }
      }
      if (best) { target = best; label = `Cristal · ${Math.max(1, Math.round(bestD))} m`; }
    }
  } else if (step.id === 'climb') {
    if (player.alt < 1) {
      target = nearestUpRoute(player.alt, player.x, player.z);
      if (target) label = `${target.label} · ${Math.max(1, Math.round(dist2d(player.x, player.z, target.x, target.z)))} m`;
    }
  } else if (step.id === 'beam') {
    target = { x: CHEST.x, z: CHEST.z };
    label = `Faisceau du coffre · ${Math.max(1, Math.round(dist2d(player.x, player.z, CHEST.x, CHEST.z)))} m`;
  } else if (step.id === 'under') {
    const a0 = Math.atan2(player.z, player.x), rr0 = Math.hypot(player.x, player.z);
    if (player.alt > 0 || rr0 >= 38) {
      // Refonte session 3 : cible stable (angle fixe sûr le plus proche de l'angle du joueur) ; sa ligne radiale ne traverse aucune rampe
      // (sinon la flèche renvoyait droit dans une rampe et faisait remonter à l'étage du dessus).
      let ca = null, bestD = Infinity;
      for (let k = 0; k < 16; k++) {
        const c = (k / 16) * TAU, cx = Math.cos(c), cz = Math.sin(c);
        if (rampBlocked(0, cx * 49, cz * 49) || rampBlocked(0, cx * 40, cz * 40) || rampBlocked(0, cx * 32, cz * 32)) continue;
        if (pointBlockedForPickup(0, cx * 33, cz * 33, 0.2)) continue;
        let dd = Math.abs(c - a0); if (dd > Math.PI) dd = TAU - dd;
        if (dd < bestD) { bestD = dd; ca = c; }
      }
      if (ca === null) ca = a0;
      if (player.alt > 0) {
        const rr = LEVEL_R[player.alt] + 1.4;
        target = { x: Math.cos(ca) * rr, z: Math.sin(ca) * rr };
        label = `Descendre : bord extérieur des terrasses · ${Math.max(1, Math.round(Math.max(0, rr - rr0)))} m`;
      } else {
        const rr = 32;
        target = { x: Math.cos(ca) * rr, z: Math.sin(ca) * rr };
        label = `Abri sous la montagne · ${Math.max(1, Math.round(Math.max(0, rr0 - rr)))} m`;
      }
    }
  }
  if (!target) { dom.tutoGuide.classList.add('hidden'); _tutGuide.key = ''; return; }
  const dx = target.x - player.x, dz = target.z - player.z;
  const cy = Math.cos(camState.yaw), sy = Math.sin(camState.yaw);
  const fwd = dx * sy + dz * cy;
  const right = -dx * cy + dz * sy;
  dom.tutoGuideArrow.style.transform = `rotate(${(Math.atan2(right, fwd) * 180 / Math.PI).toFixed(0)}deg)`;
  if (force || _tutGuide.key !== label) { _tutGuide.key = label; dom.tutoGuideText.textContent = label; }
  dom.tutoGuide.classList.remove('hidden');
}
function spawnTutorialCrystals() {
  if (!player) return;
  const offsets = [[-0.35, 4.6], [0.35, 4.6], [0, 4.1], [-0.7, 5.2], [0.7, 5.2], [0, -3.6], [-0.9, -4.2], [0.9, -4.2], [0, 6.2]];
  const spots = [];
  for (const [off, dist] of offsets) {
    if (spots.length >= 4) break;
    const a = camState.yaw + off;
    const x = player.x + Math.sin(a) * dist, z = player.z + Math.cos(a) * dist;
    const pt = clampToWalkablePoint(player.alt, x, z, 0.4);
    if (pointBlockedForPickup(player.alt, pt.x, pt.z, 0)) continue;
    if (bots.some((b) => b._dummy && b.alive && b.alt === player.alt && dist2d(b.x, b.z, pt.x, pt.z) < 2.6)) continue;
    spots.push(pushOutObstacles(player.alt, pt.x, pt.z, 1.0));
  }
  while (spots.length < 4) spots.push({ x: player.x, z: player.z });
  // 4 cristaux à 125 XP : niveau 1 (160 XP) puis niveau 2 (360 XP) atteints en quelques secondes → cartes élément puis bonus.
  for (const s of spots) { const pk = spawnPickup(player.alt, s.x, s.z, 125, { size: 1.15 }); pk._tutorial = true; }
  syncPickupInstances();
  spawnRing(player.x, player.y + 0.15, player.z, 0x8ff5ff, 0.6, 4.2, 0.6, { opacity: 0.6, additive: true });
  showToast('De nouveaux cristaux apparaissent autour de vous !', 'good');
}

// Mode tactile : détecté par l'appareil ou forcé par ?touch=1 (tests au format téléphone).
const urlFlags = new URLSearchParams(location.search);
const FORCE_TOUCH = urlFlags.has('touch');
const isCoarse = FORCE_TOUCH || window.matchMedia('(pointer: coarse)').matches || (navigator.maxTouchPoints > 0 && !window.matchMedia('(hover: hover)').matches);
if (isCoarse) document.body.classList.add('touch-ui');
// Qualité automatique : basse sur téléphone / petit appareil (ombres coupées, moins de particules, résolution plafonnée).
function resolveQuality() {
  const want = profile.settings.quality;
  if (want === 'high') return 'high';
  if (want === 'low') return 'low';
  const small = Math.min(innerWidth, innerHeight) < 520;
  const mem = navigator.deviceMemory && navigator.deviceMemory <= 3;
  return (isCoarse || FORCE_TOUCH || small || mem) ? 'low' : 'high';
}
let MOBILE_Q = resolveQuality() === 'low';
function dprCap() { return MOBILE_Q ? 1.1 : 1.6; }
/* Plafond de pixels du canvas : évite les résolutions 4K/Retina qui font exploser le remplissage sur un GPU moyen. */
const PIXEL_BUDGET = { high: 3200000, low: 1300000 };
function targetPixelRatio(w = innerWidth, h = innerHeight) {
  const dpr = Math.min(window.devicePixelRatio || 1, dprCap());
  const cw = Math.max(1, w), ch = Math.max(1, h);
  const budget = MOBILE_Q ? PIXEL_BUDGET.low : PIXEL_BUDGET.high;
  if (cw * ch * dpr * dpr <= budget) return Math.round(dpr * 100) / 100;
  return Math.max(0.7, Math.round(Math.sqrt(budget / (cw * ch)) * 100) / 100);
}
const renderer = new THREE.WebGLRenderer({ canvas: dom.canvas, antialias: !MOBILE_Q, powerPreference: 'high-performance' });
// État réel du MSAA du contexte WebGL : cet attribut ne peut pas changer sans recréer le contexte.
const _glAttrs = renderer.getContext().getContextAttributes();
const rendererAA = !!( _glAttrs && _glAttrs.antialias );
renderer.setPixelRatio(targetPixelRatio());
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.22;
renderer.shadowMap.enabled = !MOBILE_Q;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;

const scene = new THREE.Scene();
scene.fog = new THREE.FogExp2(0x43265c, 0.0042); // brume violette crépusculaire
const camera = new THREE.PerspectiveCamera(46, 1, 0.16, 260);

// Ciel : dégradé procédural crépusculaire bleu nuit → violet → orange (aucune image externe)
(function buildSky() {
  const c = document.createElement('canvas'); c.width = 32; c.height = 512;
  const g = c.getContext('2d');
  const grad = g.createLinearGradient(0, 0, 0, 512);
  grad.addColorStop(0, '#070d28'); grad.addColorStop(0.3, '#141c4a'); grad.addColorStop(0.52, '#402a6e'); grad.addColorStop(0.7, '#a44d6e'); grad.addColorStop(0.84, '#ef8a4b'); grad.addColorStop(1, '#ffc070');
  g.fillStyle = grad; g.fillRect(0, 0, 32, 512);
  const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace;
  scene.background = tex;
})();

const skyGroup = new THREE.Group();
scene.add(skyGroup);
(function buildStarsAndMoon() {
  const srng = mulberry32(99173);
  const positions = [], colors = [];
  const col = new THREE.Color();
  const starN = 260;
  for (let i = 0; i < starN; i++) {
    const theta = srng() * TAU, phi = Math.acos(lerp(0.18, 1, srng()));
    const r = 160 + srng() * 40;
    positions.push(Math.sin(phi) * Math.cos(theta) * r, Math.cos(phi) * r + 20, Math.sin(phi) * Math.sin(theta) * r);
    col.setHSL(lerp(0.5, 0.68, srng()), lerp(0.2, 0.65, srng()), lerp(0.65, 1, srng()));
    colors.push(col.r, col.g, col.b);
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  const pts = new THREE.Points(geo, new THREE.PointsMaterial({ size: 1.5, vertexColors: true, transparent: true, opacity: 0.9, sizeAttenuation: true, depthWrite: false, fog: false }));
  skyGroup.add(pts);
  const moon = new THREE.Mesh(new THREE.IcosahedronGeometry(8.5, 2), new THREE.MeshBasicMaterial({ color: 0xffe8c0, fog: false }));
  moon.position.set(62, 66, -115); skyGroup.add(moon);
  const halo = new THREE.Mesh(new THREE.RingGeometry(9.5, 14, 36), new THREE.MeshBasicMaterial({ color: 0x8bd6e8, transparent: true, opacity: 0.12, side: THREE.DoubleSide, fog: false, depthWrite: false }));
  halo.position.copy(moon.position); halo.lookAt(0, 8, 0); skyGroup.add(halo);
})();

// Lumières
// v250 : lumière plus douce (soleil chaud moins dur, ciel plus clair, ombres adoucies par un rayon PCF).
const hemi = new THREE.HemisphereLight(0xffe4cc, 0x3b2f6a, 1.72);
scene.add(hemi);
const sun = new THREE.DirectionalLight(0xffd2a4, 2.38);
sun.position.set(46, 44, 30);
sun.target.position.set(0, 6, 0);
scene.add(sun, sun.target);
// Ombres configurées même en basse qualité pour pouvoir basculer la qualité sans recharger la page.
sun.castShadow = !MOBILE_Q;
sun.shadow.mapSize.set(2048, 2048);
sun.shadow.camera.left = -86; sun.shadow.camera.right = 86; sun.shadow.camera.top = 86; sun.shadow.camera.bottom = -86;
sun.shadow.camera.near = 1; sun.shadow.camera.far = 176;
sun.shadow.bias = -0.0005;
sun.shadow.normalBias = 0.035;
sun.shadow.radius = 4;
const rimLight = new THREE.DirectionalLight(0xa98cff, 1.05);
rimLight.position.set(-42, 26, -36);
scene.add(rimLight);

// Groupes de scène
const envGroup = new THREE.Group();
const staticEnvGroup = new THREE.Group(); // décor fixe fusionné au démarrage (moins d'appels de rendu)
/* v253 : décor et sols spéciaux des étages au-dessus (terrasses = 1, sommet = 2). Ils sont fusionnés à part et
   leurs matériaux passent en transparence quand le joueur est sous l'arène (ou sous le sommet), puis redeviennent opaques. */
const upperEnvGroup = new THREE.Group();
const upperFadeMats = [];
function addUpper(obj, tier) { obj.userData.upperTier = tier === 2 ? 2 : 1; upperEnvGroup.add(obj); return obj; }
/* v254 : inscrit tous les matériaux d'un groupe (ex. coffre du sommet) dans le fondu des étages du dessus.
   Les matériaux sont clonés pour ne pas modifier les matériaux partagés ; fadeTo = opacité cible une fois caché. */
function registerUpperFadeRoot(root, tier = 2, fadeTo = 0, occBox = null) {
  root.traverse((o) => {
    if (!o.isMesh && !o.isSprite) return;
    const mats = Array.isArray(o.material) ? o.material : [o.material];
    const out = mats.map((m) => {
      if (!m) return m;
      const c = m.clone();
      upperFadeMats.push({ m: c, base: m.opacity != null ? m.opacity : 1, baseTransparent: !!m.transparent, baseDepthWrite: m.depthWrite !== false, tier, faded: false, fadeTo, occBox, nodes: [o] });
      return c;
    });
    o.material = Array.isArray(o.material) ? out : out[0];
  });
}

/* =====================================================================
   v257 : EFFACEMENT PAR OCCLUSION CAMÉRA → JOUEUR (tous les décors, sols, rampes, plateformes)
   Un décor enregistré ici a ses PROPRES matériaux clonés (jamais partagés avec un autre décor). Quand il est
   entre la caméra et le joueur, ou au-dessus du joueur (étages sous l'arène), il passe à DECOR_FADE_OPACITY
   (0,15 maximum) avec depthWrite coupé, puis redevient opaque en douceur. Les collisions ne changent pas.
   Test exact par boîte orientée (OBB) de chaque maillage : une rampe en pente n'efface plus la dalle sur
   laquelle le joueur marche, et tous les objets fusionnés/groupés sont testés partie par partie.
   ===================================================================== */
const DECOR_FADE_OPACITY = 0.15;
const decorFadeGroup = new THREE.Group(); decorFadeGroup.name = 'decorFade';
const decorTmpGroup = new THREE.Group(); // parent temporaire pour addMesh avant enregistrement
const decorOccluders = [];
const _occBoxTmp = new THREE.Box3();
const _occA = new THREE.Vector3(), _occB = new THREE.Vector3();
const OCC_HEIGHTS = [0.8, 1.5, 2.0];
function matFadeState(m) { return { m, base: m.opacity != null ? m.opacity : 1, baseTransparent: !!m.transparent, baseDepthWrite: m.depthWrite !== false, baseAlphaTest: m.alphaTest || 0 }; }
function segHitsBox(ax, ay, az, bx, by, bz, box, tMax = 0.995) {
  let t0 = 0, t1 = tMax, d, a, b, t;
  d = bx - ax;
  if (Math.abs(d) < 1e-8) { if (ax < box.min.x || ax > box.max.x) return false; }
  else { a = (box.min.x - ax) / d; b = (box.max.x - ax) / d; if (a > b) { t = a; a = b; b = t; } if (a > t0) t0 = a; if (b < t1) t1 = b; if (t0 > t1) return false; }
  d = by - ay;
  if (Math.abs(d) < 1e-8) { if (ay < box.min.y || ay > box.max.y) return false; }
  else { a = (box.min.y - ay) / d; b = (box.max.y - ay) / d; if (a > b) { t = a; a = b; b = t; } if (a > t0) t0 = a; if (b < t1) t1 = b; if (t0 > t1) return false; }
  d = bz - az;
  if (Math.abs(d) < 1e-8) { if (az < box.min.z || az > box.max.z) return false; }
  else { a = (box.min.z - az) / d; b = (box.max.z - az) / d; if (a > b) { t = a; a = b; b = t; } if (a > t0) t0 = a; if (b < t1) t1 = b; if (t0 > t1) return false; }
  return t0 <= t1;
}
/* Le segment caméra → joueur (hauteurs 0,8 / 1,5 / 2,0 m) traverse-t-il une boîte monde ? */
function segmentHitsWorldBox(box) {
  if (state !== 'playing' || !player || !player.alive || !box) return false;
  const cx = camera.position.x, cy = camera.position.y, cz = camera.position.z;
  const px = player.x, pz = player.z, py = player.y || 0;
  for (const h of OCC_HEIGHTS) if (segHitsBox(cx, cy, cz, px, py + h, pz, box)) return true;
  return false;
}
/* Boîte orientée d'un maillage : boîte locale + matrice inverse monde → local (test exact, rampes comprises). */
function occPartFromObject(o) {
  if (o.isSprite) {
    const sx = Math.abs(o.scale.x) * 0.5, sy = Math.abs(o.scale.y) * 0.5;
    const p = o.getWorldPosition(new THREE.Vector3());
    const wb = new THREE.Box3(new THREE.Vector3(p.x - sx, p.y - sy, p.z - Math.max(sx, 0.6)), new THREE.Vector3(p.x + sx, p.y + sy, p.z + Math.max(sx, 0.6)));
    return { inv: new THREE.Matrix4(), box: wb.clone(), world: wb, maxY: wb.max.y, sprite: true };
  }
  const g = o.geometry; if (!g) return null;
  if (!g.boundingBox) g.computeBoundingBox();
  const lb = g.boundingBox; if (!lb || lb.isEmpty()) return null;
  const m = o.matrixWorld;
  const world = new THREE.Box3(); world.makeEmpty();
  for (let i = 0; i < 8; i++) {
    _occA.set(i & 1 ? lb.max.x : lb.min.x, i & 2 ? lb.max.y : lb.min.y, i & 4 ? lb.max.z : lb.min.z).applyMatrix4(m);
    world.expandByPoint(_occA);
  }
  return { inv: new THREE.Matrix4().copy(m).invert(), box: lb.clone(), world, maxY: world.max.y };
}
/* Un décor (ou groupe) masque-t-il le joueur ? Test rapide par la boîte englobante, puis test exact par partie. */
function decorOccludesPlayer(oc) {
  if (!oc || state !== 'playing' || !player || !player.alive) return false;
  if (!segmentHitsWorldBox(oc.box)) return false;
  if (!oc.parts || !oc.parts.length) return true;
  const cx = camera.position.x, cy = camera.position.y, cz = camera.position.z;
  const px = player.x, pz = player.z, py = player.y || 0;
  for (const pt of oc.parts) {
    if (pt.maxY <= py + 0.9) continue; // entièrement sous les pieds/chevilles : ne peut pas masquer le personnage
    if (!pt.sprite) {
      let near = false;
      for (const h of OCC_HEIGHTS) if (segHitsBox(cx, cy, cz, px, py + h, pz, pt.world)) { near = true; break; }
      if (!near) continue;
    }
    _occA.set(cx, cy, cz).applyMatrix4(pt.inv);
    for (const h of OCC_HEIGHTS) {
      _occB.set(px, py + h, pz).applyMatrix4(pt.inv);
      if (segHitsBox(_occA.x, _occA.y, _occA.z, _occB.x, _occB.y, _occB.z, pt.box)) return true;
    }
  }
  return false;
}
/* Le segment caméra → joueur traverse-t-il le cercle de rayon R (limite de zone) ? */
function segCrossesCircle(ax, az, bx, bz, R) {
  const da = Math.hypot(ax, az), db = Math.hypot(bx, bz);
  if (da < R && db < R) return false;
  if ((da < R) !== (db < R)) return true;
  const dx = bx - ax, dz = bz - az, l2 = dx * dx + dz * dz || 1;
  let t = -(ax * dx + az * dz) / l2; t = Math.max(0, Math.min(1, t));
  return Math.hypot(ax + dx * t, az + dz * t) < R;
}
/* Décor / groupe déjà construit : matériaux clonés PAR OBJET (jamais partagés), parties OBB, ajout au groupe d'effacement. */
function registerDecorOccluderTree(root, opts = {}) {
  decorFadeGroup.add(root);
  root.updateWorldMatrix(true, true);
  const mats = [], parts = [];
  root.traverse((o) => {
    if (!o.isMesh && !o.isSprite) return;
    const src = Array.isArray(o.material) ? o.material : [o.material];
    const out = src.map((m) => { if (!m) return m; const c = m.clone(); mats.push(matFadeState(c)); return c; });
    o.material = Array.isArray(o.material) ? out : out[0];
    const part = occPartFromObject(o);
    if (part) parts.push(part);
  });
  const box = new THREE.Box3(); for (const p of parts) box.union(p.world);
  if (box.isEmpty()) box.setFromObject(root);
  const entry = { name: opts.name || root.name || 'decor', kind: opts.kind || 'decor', tier: opts.tier | 0, mats, parts, box, fade: 0, faded: false, root, above: false };
  decorOccluders.push(entry);
  return entry;
}
function registerDecorOccluderObject(obj, opts = {}) { return registerDecorOccluderTree(obj, opts); }
/* Groupe de décor (obstacle 3D, rampe) : fusionné EN QUELQUES MAILLAGES, un par matière clonée par objet.
   Les parties opaques sans texture sont fusionnées en un seul maillage à couleurs par sommet (même rendu, moins d'appels). */
function registerDecorOccluderGroup(src, opts = {}) {
  src.updateMatrixWorld(true);
  const buckets = new Map();
  const parts = [];
  let meshCount = 0;
  src.traverse((o) => {
    if (!o.isMesh || !o.geometry || o.isInstancedMesh) return;
    const m0 = Array.isArray(o.material) ? o.material[0] : o.material; if (!m0) return;
    const occPart = occPartFromObject(o); if (occPart) parts.push(occPart);
    const opaque = !m0.transparent;
    const flatL = opaque && !m0.map && m0.isMeshLambertMaterial && !(m0.emissive && (m0.emissive.r + m0.emissive.g + m0.emissive.b) > 0.001);
    const flatB = opaque && !m0.map && m0.isMeshBasicMaterial;
    const kind = flatL ? 'lambert-vc' : flatB ? 'basic-vc' : 'mat';
    const key = kind !== 'mat' ? kind : [m0.type, m0.color ? m0.color.getHexString() : '', m0.emissive ? m0.emissive.getHexString() : '', m0.emissiveIntensity || 0, m0.map ? m0.map.uuid : '', m0.transparent ? 1 : 0, m0.opacity != null ? m0.opacity : 1, m0.side || 0, m0.blending != null ? m0.blending : 1, m0.depthWrite ? 1 : 0, m0.depthTest === false ? 0 : 1, m0.alphaTest || 0, m0.flatShading ? 1 : 0, m0.wireframe ? 1 : 0, m0.toneMapped ? 1 : 0].join('|');
    let b = buckets.get(key);
    if (!b) { b = { kind, mat0: m0, pos: [], nor: [], uv: [], col: [] }; buckets.set(key, b); }
    let g; try { g = o.geometry.index ? o.geometry.toNonIndexed() : o.geometry.clone(); } catch { return; }
    g.applyMatrix4(o.matrixWorld);
    const p = g.getAttribute('position'); if (!p || !p.count) { g.dispose(); return; }
    meshCount++;
    for (let i = 0; i < p.count; i++) b.pos.push(p.getX(i), p.getY(i), p.getZ(i));
    const n = g.getAttribute('normal'); if (n) for (let i = 0; i < n.count; i++) b.nor.push(n.getX(i), n.getY(i), n.getZ(i));
    if (kind === 'mat' && m0.map) { const u = g.getAttribute('uv'); if (u) for (let i = 0; i < u.count; i++) b.uv.push(u.getX(i), u.getY(i)); }
    if (kind !== 'mat' && m0.color) { const c = m0.color; for (let i = 0; i < p.count; i++) b.col.push(c.r, c.g, c.b); }
    g.dispose();
  });
  const grp = new THREE.Group(); grp.name = 'occ:' + (opts.name || 'decor');
  const mats = [], box = new THREE.Box3();
  for (const b of buckets.values()) {
    if (!b.pos.length) continue;
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(b.pos, 3));
    if (b.nor.length === b.pos.length) geo.setAttribute('normal', new THREE.Float32BufferAttribute(b.nor, 3)); else geo.computeVertexNormals();
    if (b.kind === 'mat' && b.mat0.map && b.uv.length === (b.pos.length / 3) * 2) geo.setAttribute('uv', new THREE.Float32BufferAttribute(b.uv, 2));
    if (b.col.length === b.pos.length) geo.setAttribute('color', new THREE.Float32BufferAttribute(b.col, 3));
    geo.computeBoundingBox(); geo.computeBoundingSphere();
    if (box.isEmpty()) box.copy(geo.boundingBox); else box.union(geo.boundingBox);
    let m;
    if (b.kind === 'lambert-vc') m = new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true });
    else if (b.kind === 'basic-vc') m = new THREE.MeshBasicMaterial({ vertexColors: true });
    else m = b.mat0.clone();
    mats.push(matFadeState(m));
    const mesh = new THREE.Mesh(geo, m);
    mesh.castShadow = !!opts.castShadow; mesh.receiveShadow = !!opts.castShadow;
    grp.add(mesh);
  }
  decorFadeGroup.add(grp);
  if (!parts.length) { const wb = new THREE.Box3().setFromObject(grp); parts.push({ inv: new THREE.Matrix4(), box: wb.clone(), world: wb, maxY: wb.max.y }); }
  const entry = { name: opts.name || 'decor', kind: opts.kind || 'groupe', tier: opts.tier | 0, mats, parts, box, fade: 0, faded: false, root: grp, above: false, sourceMeshes: meshCount, drawMeshes: grp.children.length };
  decorOccluders.push(entry);
  return entry;
}
/* Vague 242 : toits des altitudes 1 (terrasses) et 2 (sommet). Ils passent en fondu quand le joueur est dessous
   (jardins sous les terrasses ; terrasses/jardins sous le sommet) pour voir personnage, poteaux et bots. */
const roofGroup = new THREE.Group();
const roofFadeMats = [];
/* v251 : visibilité sous l'arène — lampes du dessous renforcées, lampe d'appoint sur le joueur, toits et plafonds presque transparents. */
const UNDER_LIGHTS = [];
let underLight = null;
const underState = { blend: 0, roofOpacity: 0, lightScale: 1, active: false, upperOpacity: 1, upperFaded: 0, chestFade: 0 };
const tuftMeshes = []; // v266 : herbes par étage (0, 1, 2), masquées avec leur sol quand le joueur est en dessous.
const pickupsGroup = new THREE.Group();
const actorsGroup = new THREE.Group();
const projectilesGroup = new THREE.Group();
const cloudsGroup = new THREE.Group();
const orbsGroup = new THREE.Group();
const fxGroup = new THREE.Group();
const mushroomsGroup = new THREE.Group();
const satellitesGroup = new THREE.Group();
const zonesGroup = new THREE.Group();
scene.add(envGroup, roofGroup, decorFadeGroup, pickupsGroup, actorsGroup, projectilesGroup, zonesGroup, cloudsGroup, orbsGroup, fxGroup, mushroomsGroup, satellitesGroup);

// Textures procédurales
function makeGlowTexture(inner = 'rgba(255,255,255,1)', outer = 'rgba(255,255,255,0)') {
  const c = document.createElement('canvas'); c.width = c.height = 64;
  const g = c.getContext('2d');
  const gr = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  gr.addColorStop(0, inner); gr.addColorStop(0.35, inner.replace(/[\d.]+\)$/, '0.55)')); gr.addColorStop(1, outer);
  g.fillStyle = gr; g.fillRect(0, 0, 64, 64);
  const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}
const glowTex = makeGlowTexture();
const fogTex = makeGlowTexture('rgba(214,224,255,1)', 'rgba(160,150,255,0)');

// Matériaux & géométries partagés
const mat = (color, opts = {}) => new THREE.MeshLambertMaterial({ color, flatShading: true, ...opts });
const basic = (color, opts = {}) => new THREE.MeshBasicMaterial({ color, ...opts });
const GEO = {
  cone4: new THREE.ConeGeometry(0.5, 1, 4),
  box: new THREE.BoxGeometry(1, 1, 1),
  ico1: new THREE.IcosahedronGeometry(0.5, 1),
  octa: new THREE.OctahedronGeometry(0.5, 0),
  ringUnit: new THREE.RingGeometry(0.82, 1, 32),
  torusUnit: new THREE.TorusGeometry(1, 0.055, 6, 28),
  sphere: new THREE.SphereGeometry(0.5, 8, 6)
};
/* Ressources partagées (géométries/matériaux réutilisés par plusieurs objets) : jamais libérées avec un objet. */
const SHARED_RES = new WeakSet();
function markShared(...items) { for (const it of items) if (it) SHARED_RES.add(it); return items[0]; }
function disposeObject3D(root) {
  if (!root) return;
  const geos = new Set(), mats = new Set();
  root.traverse((o) => {
    if (o.geometry && !o.isSprite && !SHARED_RES.has(o.geometry)) geos.add(o.geometry);
    const m = o.material;
    if (m) { const list = Array.isArray(m) ? m : [m]; for (const x of list) if (x && !SHARED_RES.has(x)) mats.add(x); }
  });
  for (const g of geos) g.dispose();
  for (const m of mats) m.dispose();
}
markShared(...Object.values(GEO));

/* =====================================================================
   5. ARÈNE : ÎLE FLOTTANTE, RUINES, RAMPES, PORTAILS, PIÈGES, COFFRE
   ===================================================================== */
const OBSTACLES = [[], [], []];
const TRAP_MESHES = [];
const portalMeshes = [];
const beaconMeshes = []; // faisceaux de lumière verticaux : portails et rampes visibles de loin
let spawnBotMaxLevel = 0; // niveau maximal des bots au spawn (mesure de preuve : doit rester 0)
let chestGroup = null, chestLid = null, chestBeam = null, chestGlow = null;
let chestRingGroup = null, chestProgressRing = null, chestCircleRing = null, chestFillDisc = null, pendingChestOffer = false;
let fogWall = null, fogPoints = null;
/* v254 : anneau au sol à la limite de la brume (repère de danger visible sous l'arène). */
const mistRing = { core: null, glow: null, r: -1 };
const floaters = [];

function addBox(parent, w, h, d, material, x, y, z, opts = {}) {
  const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), material);
  m.position.set(x, y, z);
  if (opts.rx) m.rotation.x = opts.rx; if (opts.ry) m.rotation.y = opts.ry; if (opts.rz) m.rotation.z = opts.rz;
  if (opts.shadow !== false) { m.castShadow = opts.cast !== false; m.receiveShadow = true; }
  parent.add(m); return m;
}
function addMesh(parent, geo, material, x, y, z, sx = 1, sy = 1, sz = 1) {
  const m = new THREE.Mesh(geo, material);
  m.position.set(x, y, z); m.scale.set(sx, sy, sz);
  m.castShadow = true; m.receiveShadow = true;
  parent.add(m); return m;
}

/* Vague 242 : sols texturés légèrement (CanvasTexture procédurale, aucun fichier externe) — jardins verts, terrasses violettes, sommet doré. */
function makeGroundTexture(kind, repeat) {
  const c = document.createElement('canvas'); c.width = c.height = 256; const g = c.getContext('2d');
  const pal = kind === 'grass' ? ['#2f9a6c', '#3fb37a', '#277a5b', '#6fd6a0'] : kind === 'purple' ? ['#5b4a98', '#7360b8', '#463a7c', '#9a86e0'] : kind === 'gold' ? ['#b98a43', '#d9a856', '#8f6a32', '#ffe08a'] : ['#4a5678', '#5d6d94', '#3a4464', '#8e9cc4'];
  g.fillStyle = pal[0]; g.fillRect(0, 0, 256, 256);
  const rng = mulberry32(kind === 'grass' ? 771 : kind === 'purple' ? 882 : kind === 'gold' ? 993 : 664);
  for (let i = 0; i < 1000; i++) { g.fillStyle = pal[1 + (i % 3)]; g.globalAlpha = 0.08 + 0.16 * rng(); const s = 2 + 6 * rng(); g.fillRect(rng() * 256, rng() * 256, s * 2.2, s); }
  g.globalAlpha = kind === 'gold' ? 0.24 : 0.14; g.strokeStyle = kind === 'grass' ? '#d6ffe8' : kind === 'purple' ? '#eadfff' : '#fff3c4'; g.lineWidth = 2;
  for (let k = 0; k < 4; k++) {
    const cx = 64 + (k % 2) * 128, cy = 64 + Math.floor(k / 2) * 128;
    g.beginPath(); g.arc(cx, cy, 26, 0, Math.PI * 2); g.stroke();
    g.beginPath(); g.moveTo(cx, cy - 26); g.lineTo(cx + 26, cy); g.lineTo(cx, cy + 26); g.lineTo(cx - 26, cy); g.closePath(); g.stroke();
  }
  g.globalAlpha = 1;
  const tex = new THREE.CanvasTexture(c); tex.wrapS = tex.wrapT = THREE.RepeatWrapping; tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 4; tex.repeat.set(repeat, repeat);
  return tex;
}
/* =====================================================================
   v251 DELTA — VRAIE 3D : TEXTURES DRIVE, TERRAIN À RELIEF, DÉCOR COMPLET
   ===================================================================== */
const V251_TEX_BASE = 'assets/drive/textures/';
const V251_DECOR_BASE = 'assets/drive/decor-map/';
const v251TexCache = new Map();
function deltaTexture(path, opts = {}) {
  const key = path + '|' + (opts.repeat === false ? 'c' : 'r');
  if (v251TexCache.has(key)) return v251TexCache.get(key);
  const tex = new THREE.TextureLoader().load(path + (path.includes('?') ? '&' : '?') + 'v=251d1');
  if (THREE.SRGBColorSpace) tex.colorSpace = THREE.SRGBColorSpace;
  if (opts.repeat !== false) { tex.wrapS = THREE.RepeatWrapping; tex.wrapT = THREE.RepeatWrapping; }
  tex.anisotropy = opts.aniso || (MOBILE_Q ? 2 : 4);
  v251TexCache.set(key, tex);
  return tex;
}
const V251_TEX = {
  jardins: deltaTexture(V251_TEX_BASE + 'terrain-jardins.webp'),
  terrasses: deltaTexture(V251_TEX_BASE + 'terrain-terrasses.webp'),
  sommet: deltaTexture(V251_TEX_BASE + 'terrain-sommet.webp'),
  chemin: deltaTexture(V251_TEX_BASE + 'terrain-chemin.webp'),
  falaise: deltaTexture(V251_TEX_BASE + 'terrain-falaise.webp')
};
/* Relief du sol : chaque altitude a de vraies bosses (normales + ombres), aplaties autour des rampes, portails et décors. */
const RELIEF_AMP = [0.07, 0.055, 0.05];
const RELIEF_BASE_Y = [0.025, 7.53, 15.53];
const RELIEF_TILE = [14, 10, 9];
const RELIEF_FLATS = [[], [], []];
function addReliefFlat(alt, x, z, r, soft = 2.4) { if (!RELIEF_FLATS[alt]) return; RELIEF_FLATS[alt].push({ x, z, r, soft }); }
function smoothStep01(a, b, x) { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); }
function reliefOffset(alt, x, z) {
  const A = RELIEF_AMP[alt] != null ? RELIEF_AMP[alt] : 0.05;
  const n = Math.sin(x * 0.27 + 1.3 + alt * 2.1) * Math.cos(z * 0.23 - 0.7 + alt * 1.3) * 0.55 + Math.sin(x * 0.11 - 0.6 + alt) * Math.cos(z * 0.14 + 1.9 - alt) * 0.45;
  const rr = Math.hypot(x, z);
  let edge = 1;
  if (alt === 0) edge = clamp((71.3 - rr) / 1.6, 0, 1);
  else if (alt === 1) edge = Math.min(clamp((41.3 - rr) / 1.2, 0, 1), clamp((rr - 25.7) / 1.2, 0, 1));
  else edge = clamp((24.3 - rr) / 1.2, 0, 1);
  let f = edge;
  for (const fz of RELIEF_FLATS[alt]) {
    const d = Math.hypot(x - fz.x, z - fz.z);
    if (d < fz.r + fz.soft) f *= smoothStep01(fz.r, fz.r + fz.soft, d);
  }
  return n * A * f;
}
function terrainSurfaceY(alt, x, z) { return RELIEF_BASE_Y[alt] + reliefOffset(alt, x, z); }
function makeReliefRingGeometry(innerR, outerR, radialSeg, thetaSeg, baseY, alt, tile, ampScale = 1) {
  const pos = [], uv = [], idx = [];
  for (let i = 0; i <= radialSeg; i++) {
    const r = lerp(innerR, outerR, i / radialSeg);
    for (let j = 0; j <= thetaSeg; j++) {
      const a = (j / thetaSeg) * TAU;
      const x = Math.cos(a) * r, z = Math.sin(a) * r;
      const y = baseY + (ampScale ? reliefOffset(alt, x, z) * ampScale : 0);
      pos.push(x, y, z); uv.push(x / tile, z / tile);
    }
  }
  for (let i = 0; i < radialSeg; i++) for (let j = 0; j < thetaSeg; j++) {
    const a = i * (thetaSeg + 1) + j, b = (i + 1) * (thetaSeg + 1) + j, c = a + 1, d = b + 1;
    idx.push(a, c, b, b, c, d);
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  geo.setIndex(idx); geo.computeVertexNormals();
  const nor = geo.getAttribute('normal');
  if (nor && nor.count && nor.getY(Math.floor(nor.count / 3)) < 0) {
    const arr = geo.getIndex().array;
    for (let k = 0; k < arr.length; k += 3) { const t = arr[k + 1]; arr[k + 1] = arr[k + 2]; arr[k + 2] = t; }
    geo.getIndex().needsUpdate = true; geo.computeVertexNormals();
  }
  return geo;
}
function texturedCliffGeometry(geo, repeatU) { const uv = geo.getAttribute('uv'); if (uv) for (let i = 0; i < uv.count; i++) uv.setX(i, uv.getX(i) * repeatU); return geo; }
function texturedBoxGeo(w, h, d, uvU, uvV) { const g = new THREE.BoxGeometry(w, h, d); const uv = g.getAttribute('uv'); if (uv) for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * uvU, uv.getY(i) * uvV); return g; }

/* ---- Configurations du décor complet (40 sprites decor-map-*.png du Drive, détourés en WebP) ---- */
const D2R = Math.PI / 180;
const P = (alt, a, r, extra = {}) => ({ alt, a, r, ...extra });
const spotXZ = (s) => (s.x != null ? { x: s.x, z: s.z } : { x: Math.cos((s.a || 0) * D2R) * (s.r || 0), z: Math.sin((s.a || 0) * D2R) * (s.r || 0) });
const tangentRot = (x, z) => -(Math.atan2(z, x) + Math.PI / 2);
const DECOR_ASPECT = {
  'decor-map-anneau-runique-sol': 1.008, 'decor-map-arbre-fruitier': 1.013, 'decor-map-arbre-runique-grand': 0.872, 'decor-map-arche-celeste': 0.703,
  'decor-map-arche-pierre': 1.006, 'decor-map-banniere-doree': 0.695, 'decor-map-barriere-cristal': 0.918, 'decor-map-bord-falaise': 1.016,
  'decor-map-brasero-sacre': 0.633, 'decor-map-brasero': 0.586, 'decor-map-buisson-fleuri': 1.225, 'decor-map-cascade-energie': 0.664,
  'decor-map-champignons': 1.123, 'decor-map-coffre-ferme': 1.019, 'decor-map-coffre-ouvert': 0.836, 'decor-map-colonne-brisee': 0.938,
  'decor-map-cristal-geant-dore': 0.810, 'decor-map-cristal-xp-sol': 0.883, 'decor-map-cristaux-amethyste': 0.703, 'decor-map-escalier-pierre': 1.061,
  'decor-map-fontaine-runique': 1.035, 'decor-map-lanterne-jardin': 0.832, 'decor-map-nuage-brume': 0.957, 'decor-map-obelisque-dore': 0.641,
  'decor-map-obelisque-moyen': 0.578, 'decor-map-panneau-runique': 0.879, 'decor-map-piedestal-coffre': 0.956, 'decor-map-piege-runique-sol': 0.980,
  'decor-map-pilier-violet': 0.578, 'decor-map-plateforme-flottante': 0.953, 'decor-map-pont-bois': 1.438, 'decor-map-portail-sommet': 0.698,
  'decor-map-portail-terrasse': 0.794, 'decor-map-rampe-pierre': 1.011, 'decor-map-rocher-moussu': 1.169, 'decor-map-rochers-sommet': 0.953,
  'decor-map-statue-gardien-doree': 0.586, 'decor-map-statue-mage': 0.565, 'decor-map-torche-murale': 0.566, 'decor-map-zone-spawn': 0.961
};
const V251_PATHS = [
  { alt: 0, x1: 0, z1: 68.5, x2: 0, z2: 57.5, w: 2.8 }, { alt: 0, x1: 6.5, z1: 41.5, x2: 22, z2: 33.5, w: 2.4 }, { alt: 0, x1: 22, z1: 33.5, x2: 42, z2: 34.6, w: 2.4 },
  { alt: 0, x1: -46, z1: 4.5, x2: -51, z2: -12, w: 2.4 }, { alt: 0, x1: -51, z1: -12, x2: -44.5, z2: -32.5, w: 2.4 }, { alt: 0, x1: 14, z1: 66, x2: 40, z2: 52, w: 2.2 },
  { alt: 0, x1: -41, z1: 5.6, x2: 41, z2: 5.6, w: 2.6 },
  { alt: 1, x1: 0, z1: 41.2, x2: 0, z2: 33.8, w: 2.5 }, { alt: 1, x1: -41.2, z1: 0, x2: -33.8, z2: 0, w: 2.5 },
  { alt: 1, x1: 31, z1: -21, x2: 23.5, z2: -14.5, w: 2.2 }, { alt: 1, x1: -31, z1: 21, x2: -23.5, z2: 14.5, w: 2.2 },
  { alt: 2, x1: 0, z1: -23.2, x2: 0, z2: -7.2, w: 2.5 }, { alt: 2, x1: 23.2, z1: 0, x2: 7.2, z2: 0, w: 2.5 },
  { alt: 2, x1: 13, z1: -6, x2: 6.8, z2: -3.2, w: 2.1 }, { alt: 2, x1: -13, z1: 6, x2: -6.8, z2: 3.2, w: 2.1 }
];
const V251_PROPS = [
  // ---- ALTITUDE 0 — JARDINS (r 42..72) ----
  { file: 'decor-map-arbre-runique-grand', sort: 'jardins', h: 5.2, planes: 3, col: 0.85, flat: 1.9, spots: [P(0, 40, 68.6), P(0, 200, 68.4)] },
  { file: 'decor-map-arbre-fruitier', sort: 'jardins', h: 3.6, planes: 3, col: 0.7, flat: 1.7, spots: [P(0, 112, 68.2), P(0, 258, 68.4), P(0, 322, 68.0)] },
  { file: 'decor-map-buisson-fleuri', sort: 'jardins', h: 1.3, planes: 2, flat: 1.1, spots: [P(0, 20, 66.6), P(0, 128, 66.8), P(0, 300, 66.4)] },
  { file: 'decor-map-champignons', sort: 'jardins', h: 1.0, planes: 2, flat: 1.0, spots: [P(0, 47, 65.6), P(0, 207, 65.4), P(0, 332, 65.2)] },
  { file: 'decor-map-rocher-moussu', sort: 'jardins', h: 2.2, planes: 3, col: 0.95, flat: 1.7, spots: [P(0, 160, 68.4), P(0, 5, 68.9)] },
  { file: 'decor-map-arche-pierre', sort: 'jardins', h: 4.6, planes: 3, pillars: 1.75, pillarCol: 0.55, flat: 2.2, spots: [P(0, 260, 67.4)] },
  { file: 'decor-map-colonne-brisee', sort: 'jardins', h: 2.6, planes: 2, col: 0.7, flat: 1.4, spots: [P(0, 86, 67.2), P(0, 232, 67.2)] },
  { file: 'decor-map-lanterne-jardin', sort: 'jardins', h: 1.9, planes: 2, flat: 1.1, glow: { color: 0xffd27a, y: 1.55, op: 0.45 }, spots: [P(0, 55, 66.8), P(0, 175, 66.8), P(0, 346, 66.8)] },
  { file: 'decor-map-panneau-runique', sort: 'jardins', h: 1.5, planes: 2, flat: 1.0, spots: [P(0, 63, 66.9), P(0, 297, 66.9)] },
  // ---- ALTITUDE 1 — TERRASSES (r 25..42) ----
  { file: 'decor-map-pilier-violet', sort: 'terrasses', h: 4.2, planes: 3, col: 0.85, flat: 1.6, spots: [P(1, 50, 39.6), P(1, 230, 39.6)] },
  { file: 'decor-map-brasero', sort: 'terrasses', h: 1.4, planes: 2, col: 0.6, flat: 1.1, glow: { color: 0xffa24a, y: 1.25, op: 0.5 }, spots: [P(1, 135, 39.7), P(1, 315, 39.8)] },
  { file: 'decor-map-cristaux-amethyste', sort: 'terrasses', h: 2.2, planes: 3, col: 0.85, flat: 1.5, spots: [P(1, 82, 39.8), P(1, 112, 39.7), P(1, 252, 39.6)] },
  { file: 'decor-map-statue-mage', sort: 'terrasses', h: 3.8, planes: 3, col: 0.95, flat: 1.6, spots: [P(1, 160, 39.2)] },
  { file: 'decor-map-fontaine-runique', sort: 'terrasses', h: 3.1, planes: 3, col: 1.35, flat: 2.0, spots: [P(1, 130, 36.2)] },
  { file: 'decor-map-escalier-pierre', sort: 'terrasses', h: 2.8, planes: 2, flat: 2.0, spots: [P(1, 35, 40.6)] },
  { file: 'decor-map-torche-murale', sort: 'terrasses', h: 1.7, planes: 2, flat: 1.0, glow: { color: 0xffb066, y: 1.4, op: 0.4 }, spots: [P(1, 70, 41.0), P(1, 110, 41.0), P(1, 200, 40.9), P(1, 290, 41.0)] },
  { file: 'decor-map-barriere-cristal', sort: 'terrasses', h: 2.1, planes: 3, col: 1.0, flat: 1.6, spots: [P(1, 12, 39.9), P(1, 285, 39.9)] },
  { file: 'decor-map-obelisque-moyen', sort: 'terrasses', h: 3.8, planes: 3, col: 0.9, flat: 1.5, spots: [P(1, 30, 39.4)] },
  { file: 'decor-map-portail-terrasse', sort: 'terrasses', h: 3.8, planes: 2, flat: 0, spots: [{ alt: 1, x: 31, z: -21, label: 'portail p1a' }, { alt: 1, x: -31, z: 21, label: 'portail p1b' }] },
  // ---- ALTITUDE 2 — SOMMET (r 0..25) ----
  { file: 'decor-map-obelisque-dore', sort: 'sommet', h: 5.2, planes: 3, col: 0.95, flat: 1.6, spots: [P(2, 72, 21.6), P(2, 200, 22.8)] },
  { file: 'decor-map-cristal-geant-dore', sort: 'sommet', h: 4.2, planes: 3, col: 1.0, flat: 1.6, spots: [P(2, 252, 21.4), P(2, 120, 21.4)] },
  { file: 'decor-map-arche-celeste', sort: 'sommet', h: 5.2, planes: 3, pillars: 1.75, pillarCol: 0.55, flat: 2.2, spots: [P(2, 172, 22.4)] },
  { file: 'decor-map-statue-gardien-doree', sort: 'sommet', h: 4.2, planes: 3, col: 1.0, flat: 1.6, spots: [P(2, 150, 22.2)] },
  { file: 'decor-map-brasero-sacre', sort: 'sommet', h: 1.6, planes: 2, col: 0.6, flat: 1.1, glow: { color: 0xffc46b, y: 1.4, op: 0.5 }, spots: [P(2, 20, 22.8), P(2, 218, 22.8)] },
  { file: 'decor-map-rochers-sommet', sort: 'sommet', h: 2.8, planes: 3, col: 1.1, flat: 1.8, spots: [P(2, 160, 23.0), P(2, 340, 23.0)] },
  { file: 'decor-map-banniere-doree', sort: 'sommet', h: 3.1, planes: 2, flat: 1.0, spots: [P(2, 55, 23.4), P(2, 235, 23.4), P(2, 300, 23.4)] },
  { file: 'decor-map-portail-sommet', sort: 'sommet', h: 3.8, planes: 2, flat: 0, spots: [{ alt: 2, x: 13, z: -6, label: 'arrivée portail +' }, { alt: 2, x: -13, z: 6, label: 'arrivée portail -' }] },
  // ---- COMMUNS posés sur les altitudes ----
  { file: 'decor-map-bord-falaise', sort: 'communs', h: 1.5, planes: 2, flat: 1.4, spots: [P(0, 125, 71.2), P(0, 302, 71.2), P(1, 15, 41.4), P(2, 235, 24.4)] },
  { file: 'decor-map-rampe-pierre', sort: 'communs', h: 3.0, planes: 2, flat: 1.8, spots: [{ alt: 0, x: 4.9, z: 53.0 }, { alt: 1, x: 36.0, z: 4.9 }] }
];
const V251_DECALS = [
  { file: 'decor-map-zone-spawn', sort: 'communs', w: 3.4, h: 3.4, opacity: 0.9, spots: [{ alt: 0, x: 0, z: 58, rot: 0 }, P(0, 45, 52), P(0, 135, 52), P(0, 225, 52), P(0, 315, 52), P(1, 225, 36), P(2, 300, 20)] },
  { file: 'decor-map-cristal-xp-sol', sort: 'communs', w: 1.7, h: 1.7, opacity: 0.92, spots: [P(0, 52, 67.4), P(0, 142, 67.4), P(0, 222, 67.4), P(0, 282, 67.4), P(1, 340, 40.4), P(1, 200, 40.4)] },
  { file: 'decor-map-piege-runique-sol', sort: 'communs', w: 4.3, h: 4.3, opacity: 0.9, spots: TRAPS.map((t) => ({ alt: 1, x: t.x, z: t.z, rot: 0 })) },
  { file: 'decor-map-anneau-runique-sol', sort: 'communs', w: 11.0, h: 11.0, opacity: 0.95, spots: [{ alt: 2, x: 0, z: 0, rot: 0 }] },
  { file: 'decor-map-pont-bois', sort: 'jardins', w: 3.2, h: 5.2, opacity: 0.96, raised: 0.06, spots: [{ alt: 0, x: 27, z: 59, rot: Math.atan2(26, -14) }] }
];
const V251_DYN = [
  { file: 'decor-map-plateforme-flottante', sort: 'communs', kind: 'float', h: 6.4, planes: 3, spots: [{ alt: 'hors-arène', a: 85, r: 86, y: 0.5 }, { alt: 'hors-arène', a: 265, r: 88, y: 2.0 }, { alt: 'hors-arène', a: 35, r: 92, y: 3.5 }] },
  { file: 'decor-map-cascade-energie', sort: 'communs', kind: 'fx', opacity: 0.9, planes: 2, h: 7.35, spots: [{ alt: 1, a: 288, r: 42.9, y: 0.12, h: 7.35 }, { alt: 2, a: 325, r: 25.55, y: 7.62, h: 7.8 }] },
  { file: 'decor-map-nuage-brume', sort: 'communs', kind: 'fx', opacity: 0.42, planes: 2, h: 4.4, spots: [{ alt: 0, a: 300, r: 82, y: 4.0, h: 5.0 }, { alt: 0, a: 60, r: 80, y: 3.2, h: 5.0 }, { alt: 1, a: 150, r: 39.5, y: 10.4, h: 4.0 }, { alt: 2, a: 300, r: 24.6, y: 17.6, h: 3.6 }] }
];
function prepareReliefFlats() {
  for (const arr of RELIEF_FLATS) arr.length = 0;
  for (const r of RAMPS) {
    for (let i = 0; i <= 7; i++) {
      const t = i / 7, x = lerp(r.bx, r.tx, t), z = lerp(r.bz, r.tz, t);
      addReliefFlat(r.from, x, z, r.w / 2 + 1.5, 2.2); addReliefFlat(r.to, x, z, r.w / 2 + 1.5, 2.2);
    }
  }
  for (const p of PORTALS) { addReliefFlat(p.alt, p.x, p.z, 2.9, 2.2); addReliefFlat(p.toAlt, p.tx, p.tz, 2.9, 2.2); }
  for (const t of TRAPS) addReliefFlat(1, t.x, t.z, 3.0, 1.8);
  addReliefFlat(2, CHEST.x, CHEST.z, 6.6, 2.6);
  addReliefFlat(1, RELIC.x, RELIC.z, 2.9, 1.8);
  for (const s of SHRINES) addReliefFlat(s.alt, s.x, s.z, 2.9, 1.8);
  for (const p of V251_PATHS) {
    const n = 5;
    for (let i = 0; i <= n; i++) { const t = i / n; addReliefFlat(p.alt, lerp(p.x1, p.x2, t), lerp(p.z1, p.z2, t), p.w / 2 + 0.8, 1.4); }
  }
  for (const d of V251_PROPS) {
    if (d.flat === 0) continue;
    for (const s of d.spots) { const pt = spotXZ(s); addReliefFlat(s.alt, pt.x, pt.z, s.flat != null ? s.flat : (d.flat || 1.6), 1.8); }
  }
  for (const d of V251_DECALS) {
    for (const s of d.spots) { const pt = spotXZ(s); addReliefFlat(s.alt, pt.x, pt.z, (d.w || 3) / 2 + 0.5, 1.4); }
  }
}

function buildIslandTiers() {
  prepareReliefFlats();
  const falaise = V251_TEX.falaise;
  const cliffMat = new THREE.MeshLambertMaterial({ map: falaise, color: 0xd8d5ec, side: THREE.DoubleSide });
  const cliffDeepMat = new THREE.MeshLambertMaterial({ map: falaise, color: 0x716d9c, side: THREE.DoubleSide });
  const rimRockMat = new THREE.MeshLambertMaterial({ map: falaise, color: 0xbfc0e0, flatShading: true });
  /* ---- Niveau 0 : assiette épaisse de rayon 72, côtés de falaise texturés, jardins à relief (terrain-jardins) ---- */
  // v257 : sols et falaises enregistrés eux aussi dans l'effacement par occlusion (matériaux clonés par objet).
  const base0 = addMesh(decorTmpGroup, texturedCliffGeometry(new THREE.CylinderGeometry(72.0, 61.0, 6.2, 96, 3, true), 12), cliffMat, 0, -3.05, 0);
  base0.castShadow = false; base0.receiveShadow = false;
  const cone0 = addMesh(decorTmpGroup, texturedCliffGeometry(new THREE.ConeGeometry(61, 26, 24, 4, true), 7), cliffDeepMat, 0, -19.1, 0); cone0.rotation.x = Math.PI; cone0.castShadow = false; cone0.receiveShadow = false;
  const lawn0 = addMesh(decorTmpGroup, makeReliefRingGeometry(42, 72, 9, 144, RELIEF_BASE_Y[0], 0, RELIEF_TILE[0]), new THREE.MeshStandardMaterial({ map: V251_TEX.jardins, roughness: 0.94, metalness: 0.01 }), 0, 0, 0);
  lawn0.receiveShadow = true; lawn0.castShadow = false;
  const floor0 = addMesh(decorTmpGroup, makeReliefRingGeometry(0.02, 42, 6, 96, 0.03, 0, 7, 0.6), new THREE.MeshStandardMaterial({ map: V251_TEX.chemin, color: 0xa9b2d6, roughness: 0.95, metalness: 0.02 }), 0, 0, 0);
  floor0.receiveShadow = true; floor0.castShadow = false;
  registerDecorOccluderObject(base0, { kind: 'terrain-falaise', name: 'terrain:falaise-0', tier: 0 });
  registerDecorOccluderObject(cone0, { kind: 'terrain-falaise', name: 'terrain:cone-0', tier: 0 });
  registerDecorOccluderObject(lawn0, { kind: 'sol', name: 'sol:jardins', tier: 0 });
  registerDecorOccluderObject(floor0, { kind: 'sol', name: 'sol:arene', tier: 0 });

  /* ---- Niveau 1 : anneau r 25..42, dalle texturée terrain-terrasses à relief, falaises épaisses (1,38 m) ---- */
  const roof1Mat = new THREE.MeshStandardMaterial({ map: V251_TEX.terrasses, roughness: 0.93, metalness: 0.02 });
  roofFadeMats.push({ m: roof1Mat, base: 1, tier: 1, baseTransparent: false, baseDepthWrite: true, faded: false });
  const ring1 = addMesh(roofGroup, makeReliefRingGeometry(25, 42, 6, 144, RELIEF_BASE_Y[1], 1, RELIEF_TILE[1]), roof1Mat, 0, 0, 0);
  ring1.castShadow = false; ring1.receiveShadow = true;
  // v257 : bords de plateforme (falaises de rive) et plafonds effaçables par occlusion, matériaux clonés par objet.
  const rimCliff1o = addMesh(decorTmpGroup, texturedCliffGeometry(new THREE.CylinderGeometry(42.0, 42.2, 1.38, 96, 2, true), 10), cliffMat, 0, 6.85, 0); rimCliff1o.castShadow = false;
  const rimCliff1i = addMesh(decorTmpGroup, texturedCliffGeometry(new THREE.CylinderGeometry(24.92, 25.06, 1.38, 96, 2, true), 7), cliffMat, 0, 6.85, 0); rimCliff1i.castShadow = false;
  registerDecorOccluderObject(rimCliff1o, { kind: 'bord-plateforme', name: 'bord:terrasses-ext', tier: 1 });
  registerDecorOccluderObject(rimCliff1i, { kind: 'bord-plateforme', name: 'bord:terrasses-int', tier: 1 });
  const under1Mat = new THREE.MeshLambertMaterial({ map: falaise, color: 0xaaa2e8, side: THREE.DoubleSide });
  roofFadeMats.push({ m: under1Mat, base: 1, tier: 1, baseTransparent: false, baseDepthWrite: true, faded: false, under: true });
  const under1 = addMesh(roofGroup, makeReliefRingGeometry(25.02, 42, 3, 96, 6.88, 1, 18, 0), under1Mat, 0, 0, 0); under1.castShadow = false; under1.receiveShadow = false;
  // Liseré lumineux à plat sur le bord extérieur.
  const rim1Mat = basic(0xa88fe8, { transparent: true, opacity: 0.55, depthWrite: false, side: THREE.DoubleSide });
  roofFadeMats.push({ m: rim1Mat, base: 0.55, tier: 1, baseTransparent: true, baseDepthWrite: false });
  const rim1 = addMesh(roofGroup, new THREE.RingGeometry(41.25, 41.75, 72, 1), rim1Mat, 0, RELIEF_BASE_Y[1] + 0.095, 0); rim1.rotation.x = -Math.PI / 2; rim1.castShadow = false; rim1.receiveShadow = false;
  // Garde-corps du bord intérieur.
  const railM = mat(0x8b7bd0);
  const railTop = addMesh(decorTmpGroup, new THREE.TorusGeometry(25.42, 0.11, 5, 72), mat(0xc7b3ff), 0, 8.44, 0); railTop.rotation.x = Math.PI / 2; railTop.castShadow = false;
  const railMid = addMesh(decorTmpGroup, new THREE.TorusGeometry(25.42, 0.06, 5, 72), mat(0x8b7bd0), 0, 8.04, 0); railMid.rotation.x = Math.PI / 2; railMid.castShadow = false;
  registerDecorOccluderObject(railTop, { kind: 'bord-plateforme', name: 'garde-corps:haut', tier: 1 });
  registerDecorOccluderObject(railMid, { kind: 'bord-plateforme', name: 'garde-corps:milieu', tier: 1 });
  const railPostsG = new THREE.Group(); railPostsG.name = 'railPosts';
  for (let i = 0; i < 36; i++) { const a = (i / 36) * TAU; const post = addMesh(railPostsG, new THREE.CylinderGeometry(0.065, 0.065, 0.95, 5), mat(0x8b7bd0), Math.cos(a) * 25.42, 8.0, Math.sin(a) * 25.42); post.castShadow = false; }
  registerDecorOccluderGroup(railPostsG, { kind: 'bord-plateforme', name: 'garde-corps:poteaux', tier: 1, castShadow: false });

  /* ---- Niveau 2 : sommet r 25, dalle terrain-sommet à relief, falaise épaisse (1,55 m) ---- */
  const roof2Mat = new THREE.MeshStandardMaterial({ map: V251_TEX.sommet, roughness: 0.9, metalness: 0.04 });
  roofFadeMats.push({ m: roof2Mat, base: 1, tier: 2, baseTransparent: false, baseDepthWrite: true, faded: false });
  const top2 = addMesh(roofGroup, makeReliefRingGeometry(0.02, 25, 10, 144, RELIEF_BASE_Y[2], 2, RELIEF_TILE[2]), roof2Mat, 0, 0, 0);
  top2.castShadow = false; top2.receiveShadow = true;
  const rimCliff2 = addMesh(decorTmpGroup, texturedCliffGeometry(new THREE.CylinderGeometry(25.0, 25.2, 1.55, 96, 2, true), 8), cliffMat, 0, 14.765, 0); rimCliff2.castShadow = false;
  registerDecorOccluderObject(rimCliff2, { kind: 'bord-plateforme', name: 'bord:sommet', tier: 2 });
  const under2Mat = new THREE.MeshLambertMaterial({ map: falaise, color: 0xbba3d8, side: THREE.DoubleSide });
  roofFadeMats.push({ m: under2Mat, base: 1, tier: 2, baseTransparent: false, baseDepthWrite: true, faded: false, under: true });
  const under2 = addMesh(roofGroup, makeReliefRingGeometry(0.02, 25.02, 4, 72, 14.68, 2, 16, 0), under2Mat, 0, 0, 0); under2.castShadow = false; under2.receiveShadow = false;
  const rim2Mat = basic(0xffc66b, { transparent: true, opacity: 0.6, depthWrite: false, side: THREE.DoubleSide });
  roofFadeMats.push({ m: rim2Mat, base: 0.6, tier: 2, baseTransparent: true, baseDepthWrite: false });
  const rim2 = addMesh(roofGroup, new THREE.RingGeometry(24.3, 24.78, 64, 1), rim2Mat, 0, RELIEF_BASE_Y[2] + 0.085, 0); rim2.rotation.x = -Math.PI / 2; rim2.castShadow = false; rim2.receiveShadow = false;

  // Anneaux runiques lumineux au sol (au-dessus du relief)
  const runeMat0 = basic(0x7de6c6, { transparent: true, opacity: 0.2, depthWrite: false, side: THREE.DoubleSide });
  const runeMatU = basic(0x86f2ff, { transparent: true, opacity: 0.34, depthWrite: false, side: THREE.DoubleSide });
  const runeMat1 = basic(0xd6bdff, { transparent: true, opacity: 0.26, depthWrite: false, side: THREE.DoubleSide });
  const runeMat2 = basic(0xfff0c4, { transparent: true, opacity: 0.42, depthWrite: false, side: THREE.DoubleSide });
  roofFadeMats.push({ m: runeMat1, base: 0.26, tier: 1, baseTransparent: true, baseDepthWrite: false }, { m: runeMat2, base: 0.42, tier: 2, baseTransparent: true, baseDepthWrite: false });
  const rr = (inner, outer, y, m, parent = staticEnvGroup) => { const r = addMesh(parent, new THREE.RingGeometry(inner, outer, 64, 1), m, 0, y, 0); r.rotation.x = -Math.PI / 2; r.castShadow = false; r.receiveShadow = false; return r; };
  rr(64.5, 64.75, 0.16, runeMat0); rr(58.5, 58.66, 0.16, runeMat0); rr(52.8, 52.96, 0.16, runeMat0);
  rr(37.2, 37.52, 0.14, runeMatU); rr(30.0, 30.2, 0.14, runeMatU);
  rr(33.4, 33.65, RELIEF_BASE_Y[1] + 0.085, runeMat1, roofGroup); rr(27.6, 27.78, RELIEF_BASE_Y[1] + 0.085, runeMat1, roofGroup);
  rr(20.4, 20.7, RELIEF_BASE_Y[2] + 0.085, runeMat2, roofGroup); rr(12.3, 12.5, RELIEF_BASE_Y[2] + 0.085, runeMat2, roofGroup); rr(6.3, 6.44, RELIEF_BASE_Y[2] + 0.085, runeMat2, roofGroup);
  // v265 : chaque matériau de toit sait quels maillages masquer complètement quand l'étage est caché.
  for (const rm of roofFadeMats) rm.nodes = [];
  roofGroup.traverse((o) => { if ((o.isMesh || o.isSprite) && o.material) for (const m of (Array.isArray(o.material) ? o.material : [o.material])) { const rm = roofFadeMats.find((r) => r.m === m); if (rm) rm.nodes.push(o); } });

  // Rochers 3D texturés (terrain-falaise) sur les bords de falaise des trois altitudes.
  const drng = mulberry32(4411);
  const rockCluster = (x, y, z, sc, tier = 0) => {
    // v256 : rochers de bordure enregistrés eux aussi dans l'effacement par occlusion (matériau cloné par rocher).
    const m = addMesh(decorTmpGroup, new THREE.DodecahedronGeometry(0.82, 0), rimRockMat, x, y, z, sc, sc * (0.72 + drng() * 0.35), sc * (0.85 + drng() * 0.3));
    m.rotation.set(drng() * 0.9, drng() * TAU, drng() * 0.6);
    m.castShadow = !MOBILE_Q; m.receiveShadow = true;
    registerDecorOccluderObject(m, { kind: 'rock-rim', name: 'rock-rim', tier });
    return m;
  };
  // Bord des jardins (r 70.4..71.7)
  for (let i = 0; i < 30; i++) {
    const a = (i / 30) * TAU + 0.09;
    if (nearAngleDeg(a, [[90, 7]])) continue;
    const r = 70.4 + drng() * 1.15, sc = 0.75 + drng() * 0.85;
    rockCluster(Math.cos(a) * r, RELIEF_BASE_Y[0] + 0.22 + drng() * 0.2, Math.sin(a) * r, sc);
    if (drng() < 0.45) { const a2 = a + 0.06; rockCluster(Math.cos(a2) * 71.5, -0.4 - drng() * 0.8, Math.sin(a2) * 71.5, sc * 0.9); }
  }
  // Rive des terrasses (r 40.5..41.6) — on laisse libres les arrivées de rampes (0°, 90°, 180°, 270°)
  for (let i = 0; i < 26; i++) {
    const a = (i / 26) * TAU + 0.17;
    if (nearAngleDeg(a, [[0, 8], [90, 8], [180, 8], [270, 8]])) continue;
    const r = 40.5 + drng() * 0.95, sc = 0.6 + drng() * 0.7;
    rockCluster(Math.cos(a) * r, RELIEF_BASE_Y[1] + 0.2 + drng() * 0.16, Math.sin(a) * r, sc, 1);
  }
  // Rive du sommet (r 23.3..24.4) — arrivées de rampes libres (0°, 270°)
  for (let i = 0; i < 20; i++) {
    const a = (i / 20) * TAU + 0.22;
    if (nearAngleDeg(a, [[0, 9], [270, 9]])) continue;
    const r = 23.3 + drng() * 0.9, sc = 0.55 + drng() * 0.65;
    rockCluster(Math.cos(a) * r, RELIEF_BASE_Y[2] + 0.19 + drng() * 0.15, Math.sin(a) * r, sc, 2);
  }
  // Rognons rocheux sous les dalles (rappel des falaises)
  for (let i = 0; i < 16; i++) {
    const a = drng() * TAU, k = i % 2;
    const r = k === 0 ? 42.2 + drng() * 0.5 : 25.2 + drng() * 0.4;
    const y = k === 0 ? 6.45 + drng() * 0.3 : 14.15 + drng() * 0.3;
    rockCluster(Math.cos(a) * r, y, Math.sin(a) * r, 0.55 + drng() * 0.45, k === 0 ? 1 : 2);
  }
}
function nearAngleDeg(a, list) {
  const d = a * 180 / Math.PI;
  for (const [deg, tol] of list) {
    let diff = Math.abs(((d - deg) % 360 + 540) % 360 - 180);
    if (diff <= tol) return true;
  }
  return false;
}

function buildRampMesh(r) {
  const g = new THREE.Group();
  const len3 = Math.hypot(r.len, r.y1 - r.y0);
  const mx = (r.bx + r.tx) / 2, mz = (r.bz + r.tz) / 2, my = (r.y0 + r.y1) / 2;
  g.position.set(mx, my, mz);
  g.rotation.order = 'YXZ';
  g.rotation.y = Math.atan2(r.dx, r.dz);
  g.rotation.x = -Math.atan2(r.y1 - r.y0, r.len);
  // v251 delta : rampe en vraie pente 3D, tablier en pierre texturé (terrain-chemin), flancs de falaise texturés (terrain-falaise).
  const deckMat = new THREE.MeshLambertMaterial({ map: V251_TEX.chemin, color: 0xe2dff0 });
  const cliffRampMat = new THREE.MeshLambertMaterial({ map: V251_TEX.falaise, color: 0xc4bfe0 });
  const railMat = mat(0x3d506e), stepMat = mat(0x516987);
  const deck = addMesh(g, texturedBoxGeo(r.w, 0.34, len3, r.w / 2.4, len3 / 2.4), deckMat, 0, -0.18, 0); deck.castShadow = false; deck.receiveShadow = true;
  const body = addMesh(g, texturedBoxGeo(r.w - 0.45, 1.15, len3 - 0.08, len3 / 2.8, 0.62), cliffRampMat, 0, -0.74, 0); body.castShadow = false; body.receiveShadow = false;
  addBox(g, 0.34, 0.8, len3, railMat, -r.w / 2 + 0.17, 0.28, 0);
  addBox(g, 0.34, 0.8, len3, railMat, r.w / 2 - 0.17, 0.28, 0);
  for (let i = 0; i < 9; i++) {
    const z = -len3 / 2 + (i + 0.5) * (len3 / 9);
    const st = addBox(g, r.w - 0.9, 0.05, 0.28, stepMat, 0, 0.015, z); st.castShadow = false;
  }
  const glowC = new THREE.Color(0x8feaff);
  const runeMat = basic(glowC, { transparent: true, opacity: 0.65, depthWrite: false });
  for (let i = 0; i < 4; i++) {
    const z = -len3 / 2 + (i + 0.5) * (len3 / 4);
    for (const side of [-1, 1]) {
      const sp = addBox(g, 0.26, 0.09, 0.5, runeMat, side * (r.w / 2 - 0.2), 0.73, z, { cast: false, shadow: false });
      sp.castShadow = false; sp.receiveShadow = false;
    }
  }
  // v256 : le tablier de la rampe (dallage de pierre, garde-corps, marches) est un décor effaçable par occlusion.
  // v266 : la rampe appartient à son étage de départ (r.from) : visible sur place, cachée seulement si le joueur est plus bas.
  registerDecorOccluderGroup(g, { kind: 'ramp', name: 'ramp:' + r.id, tier: r.from, castShadow: false });
  // v256 : piliers de soutien et poteaux lumineux de la rampe : mêmes coordonnées monde, groupe d'effacement dédié.
  const extraG = new THREE.Group();
  // Piliers de soutien 3D sous la rampe (posés sur le sol de l'étage de départ).
  for (const f of [0.34, 0.67]) {
    const px = lerp(r.bx, r.tx, f), pz = lerp(r.bz, r.tz, f);
    const deckY = lerp(r.y0, r.y1, f) - 0.95;
    const baseY = LEVEL_Y[r.from] + 0.03;
    const h = Math.max(0.35, deckY - baseY);
    const pier = addMesh(extraG, texturedCliffGeometry(new THREE.CylinderGeometry(0.44, 0.66, h, 8, 1, true), 1), cliffRampMat, px, baseY + h / 2, pz);
    pier.castShadow = false; pier.receiveShadow = false;
    const pierCap = addMesh(extraG, new THREE.BoxGeometry(1.15, 0.22, 1.15), railMat, px, baseY + h + 0.02, pz); pierCap.castShadow = false; pierCap.receiveShadow = false;
  }
  // Poteaux lumineux aux extrémités
  for (const [px, pz, py] of [[r.bx, r.bz, r.y0], [r.tx, r.tz, r.y1]]) {
    for (const side of [-1, 1]) {
      const offX = -r.hz * side * (r.w / 2 + 0.5), offZ = r.hx * side * (r.w / 2 + 0.5);
      const post = addMesh(extraG, new THREE.CylinderGeometry(0.12, 0.16, 1.7, 5), mat(0x34465f), px + offX, py + 0.85, pz + offZ);
      post.castShadow = false; post.receiveShadow = false;
      const orb = addMesh(extraG, GEO.octa, basic(0x8feaff), px + offX, py + 1.95, pz + offZ, 0.34, 0.5, 0.34); orb.castShadow = false; orb.receiveShadow = false;
    }
    // Faisceau vertical au-dessus de chaque extrémité de rampe (cyan pour 0→1, doré pour 1→2).
    const bCol = r.to === 2 ? 0xffd98a : 0x8feaff;
    const bx = px - r.hz * (r.w / 2 + 1.0), bz = pz + r.hx * (r.w / 2 + 1.0);
    const beam = addMesh(envGroup, new THREE.CylinderGeometry(0.2, 0.46, 19, 8, 1, true), basic(bCol, { transparent: true, opacity: 0.12, side: THREE.DoubleSide, depthWrite: false, blending: THREE.AdditiveBlending }), bx, py + 9.5, bz);
    beam.castShadow = false; beam.receiveShadow = false;
    beaconMeshes.push({ mesh: beam, phase: bx * 0.7 + bz * 0.3, base: 0.09, amp: 0.05, speed: 2.0, tier: r.from });
  }
  if (extraG.children.length) registerDecorOccluderGroup(extraG, { kind: 'ramp-structure', name: 'ramp-structure:' + r.id, tier: r.from, castShadow: false });
}

function buildPortalMesh(p) {
  const g = new THREE.Group();
  g.position.set(p.x, LEVEL_Y[p.alt], p.z);
  const c = p.color;
  const baseMat = mat(0x4c5d7c), glowM = basic(c, { transparent: true, opacity: 0.85 });
  addMesh(g, new THREE.CylinderGeometry(1.72, 1.9, 0.24, 12), baseMat, 0, 0.12, 0);
  const floorRing = addMesh(g, GEO.ringUnit, basic(c, { transparent: true, opacity: 0.72, side: THREE.DoubleSide, depthWrite: false }), 0, 0.28, 0, 1.5, 1.5, 1); floorRing.rotation.x = -Math.PI / 2; floorRing.castShadow = false;
  const floorDisc = addMesh(g, new THREE.CircleGeometry(1.15, 20), basic(c, { transparent: true, opacity: 0.18, side: THREE.DoubleSide, depthWrite: false }), 0, 0.27, 0); floorDisc.rotation.x = -Math.PI / 2; floorDisc.castShadow = false;
  const ring = addMesh(g, new THREE.TorusGeometry(1.22, 0.1, 6, 28), glowM, 0, 1.86, 0); ring.castShadow = false;
  const ring2 = addMesh(g, new THREE.TorusGeometry(0.86, 0.055, 5, 24), basic(0xffffff, { transparent: true, opacity: 0.55 }), 0, 1.86, 0); ring2.castShadow = false;
  for (const side of [-1, 1]) {
    addMesh(g, new THREE.CylinderGeometry(0.16, 0.24, 2.9, 6), baseMat, side * 1.75, 1.45, 0);
    addMesh(g, GEO.octa, glowM, side * 1.75, 3.12, 0, 0.4, 0.58, 0.4).castShadow = false;
  }
  const glow = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex, color: c, transparent: true, opacity: 0.34, depthWrite: false, blending: THREE.AdditiveBlending }));
  glow.position.set(0, 1.86, 0); glow.scale.set(4.6, 4.6, 1); g.add(glow);
  // Faisceau vertical visible de loin (portail).
  const beam = addMesh(g, new THREE.CylinderGeometry(0.46, 0.92, 30, 10, 1, true), basic(c, { transparent: true, opacity: 0.13, side: THREE.DoubleSide, depthWrite: false, blending: THREE.AdditiveBlending }), 0, 15.4, 0);
  beam.castShadow = false; beam.receiveShadow = false; beam.renderOrder = 2;
  const beamCore = addMesh(g, new THREE.CylinderGeometry(0.12, 0.24, 30, 6, 1, true), basic(0xffffff, { transparent: true, opacity: 0.2, side: THREE.DoubleSide, depthWrite: false, blending: THREE.AdditiveBlending }), 0, 15.4, 0);
  beamCore.castShadow = false; beamCore.receiveShadow = false; beamCore.renderOrder = 2;
  // v253 : téléporteurs du dessous — effet clair : grand halo au sol, flèche lumineuse vers le haut et 2e anneau.
  let upArrow = null, haloRing = null;
  if (p.under) {
    glow.scale.set(6.4, 6.4, 1); glow.material.opacity = 0.46;
    beam.material.opacity = 0.2; beamCore.material.opacity = 0.34;
    floorDisc.material.opacity = 0.3;
    haloRing = addMesh(g, GEO.ringUnit, basic(0xffffff, { transparent: true, opacity: 0.55, side: THREE.DoubleSide, depthWrite: false }), 0, 0.3, 0, 1.95, 1.95, 1); haloRing.rotation.x = -Math.PI / 2; haloRing.castShadow = false;
    const arrowMat = basic(0xb8fbff, { transparent: true, opacity: 0.92, depthWrite: false, blending: THREE.AdditiveBlending });
    upArrow = new THREE.Group();
    const tip = new THREE.Mesh(new THREE.ConeGeometry(0.48, 1.05, 4), arrowMat); tip.position.y = 0.62; upArrow.add(tip);
    const shaft = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.55, 0.2), arrowMat); shaft.position.y = -0.25; upArrow.add(shaft);
    upArrow.position.set(0, 3.65, 0); upArrow.renderOrder = 3; g.add(upArrow);
  }
  // v257 : le portail entier (socle, anneaux, halo, faisceau, flèche) entre dans l'effacement par occlusion.
  // Sous l'arène, le grand faisceau blanc des téléporteurs ne masque plus le joueur.
  registerDecorOccluderTree(g, { kind: 'portail', name: 'portail:' + p.id, tier: p.alt });
  portalMeshes.push({ portal: p, group: g, ring, ring2, glow, floorRing, floorDisc, beam, beamCore, under: !!p.under, haloRing, upArrow, phase: vrand(TAU) });
}

function buildTrapMesh(t) {
  const g = new THREE.Group();
  g.position.set(t.x, LEVEL_Y[1] + 0.05, t.z);
  const magenta = 0xff5d86, orange = 0xffa24a;
  const ringMat = basic(magenta, { transparent: true, opacity: 0.86, side: THREE.DoubleSide });
  const ring = addMesh(g, new THREE.TorusGeometry(1.85, 0.085, 5, 30), ringMat, 0, 0.08, 0); ring.rotation.x = Math.PI / 2; ring.castShadow = false;
  const cross = addMesh(g, new THREE.TorusGeometry(1.25, 0.055, 5, 24), basic(orange, { transparent: true, opacity: 0.8 }), 0, 0.1, 0); cross.rotation.x = Math.PI / 2; cross.castShadow = false;
  const core = addMesh(g, new THREE.CircleGeometry(1.8, 24), basic(magenta, { transparent: true, opacity: 0.14, side: THREE.DoubleSide, depthWrite: false }), 0, 0.03, 0); core.rotation.x = -Math.PI / 2; core.castShadow = false;
  // Pointes et runes fixes : ajoutées au décor fusionné (12 maillages en moins par piège).
  const sg = new THREE.Group();
  sg.position.set(t.x, LEVEL_Y[1] + 0.05, t.z);
  const runeMat = basic(0xffd0c0, { transparent: true, opacity: 0.8 });
  const spikeMat = basic(0xff6a8a, { transparent: true, opacity: 0.9 });
  const spikeGeo = new THREE.ConeGeometry(0.2, 0.62, 4);
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * TAU;
    const spike = addMesh(sg, spikeGeo, spikeMat, Math.cos(a) * 1.52, 0.3, Math.sin(a) * 1.52);
    spike.castShadow = false; spike.receiveShadow = false;
    const mark = addBox(sg, 0.1, 0.04, 0.42, runeMat, Math.cos(a + 0.52) * 0.92, 0.07, Math.sin(a + 0.52) * 0.92, { cast: false, shadow: false });
    mark.rotation.y = -(a + 0.52) + Math.PI / 2; mark.castShadow = false; mark.receiveShadow = false;
  }
  addUpper(sg, 1);
  envGroup.add(g);
  trapMeshesPush(t, { group: g, ring, cross, core, phase: vrand(TAU), flash: 0 });
}
function trapMeshesPush(t, obj) { TRAP_MESHES.push(obj); }

let chestClosedMesh = null, chestOpenMesh = null;
function buildChest() {
  chestGroup = new THREE.Group();
  const baseY = LEVEL_Y[2] + 0.03;
  const PED_H = 1.05;
  chestGroup.position.set(CHEST.x, baseY, CHEST.z);
  chestLid = null;
  // v251 delta : piédestal 3D + coffre texturé (decor-map-piedestal-coffre, coffre-ferme, coffre-ouvert) en plans croisés.
  addBox(chestGroup, 2.3, 0.2, 2.3, mat(0x8f6a38), 0, 0.1, 0);
  addBox(chestGroup, 1.96, PED_H - 0.28, 1.96, new THREE.MeshStandardMaterial({ map: V251_TEX.falaise, color: 0xe3c18a, roughness: 0.86, metalness: 0.08 }), 0, 0.2 + (PED_H - 0.28) / 2, 0);
  addBox(chestGroup, 2.2, 0.14, 2.2, mat(0xe0b45f), 0, PED_H - 0.07, 0);
  const pedMat = decorMaterial('decor-map-piedestal-coffre', { kind: 'prop' });
  const pedH = PED_H * 1.06, pedW = pedH * DECOR_ASPECT['decor-map-piedestal-coffre'];
  const pedMesh = new THREE.Mesh(crossedPlanesGeometry(pedW, pedH, 2), pedMat);
  pedMesh.position.y = 0.02; pedMesh.castShadow = false; pedMesh.receiveShadow = false; chestGroup.add(pedMesh);
  const chestW = 2.25, chestH = chestW / DECOR_ASPECT['decor-map-coffre-ferme'], chestOH = chestW / DECOR_ASPECT['decor-map-coffre-ouvert'];
  const closedMat = decorMaterial('decor-map-coffre-ferme', { kind: 'prop' });
  const openMat = decorMaterial('decor-map-coffre-ouvert', { kind: 'prop' });
  chestClosedMesh = new THREE.Mesh(crossedPlanesGeometry(chestW, chestH, 3), closedMat);
  chestOpenMesh = new THREE.Mesh(crossedPlanesGeometry(chestW, chestOH, 3), openMat);
  chestClosedMesh.position.y = PED_H - 0.05; chestOpenMesh.position.y = PED_H - 0.05;
  chestClosedMesh.castShadow = false; chestOpenMesh.castShadow = false; chestOpenMesh.visible = false;
  chestGroup.add(chestClosedMesh, chestOpenMesh);
  addDecorShadow(CHEST.x, CHEST.z, 1.9, 1.25, 2, null);
  // Faisceau du coffre : colonne haute (26 m au-dessus du coffre) et large, double épaisseur (halo doré + cœur clair)
  // pour rester lisible de l'altitude 0 et depuis le dessous de la montagne, à travers les ouvertures.
  chestBeam = addMesh(chestGroup, new THREE.CylinderGeometry(0.75, 2.3, 30, 20, 1, true), basic(0xffd67d, { transparent: true, opacity: 0.2, side: THREE.DoubleSide, depthWrite: false, blending: THREE.AdditiveBlending }), 0, 15, 0);
  chestBeam.castShadow = false; chestBeam.receiveShadow = false;
  const chestBeamCore = addMesh(chestGroup, new THREE.CylinderGeometry(0.26, 0.62, 30, 12, 1, true), basic(0xfff3c4, { transparent: true, opacity: 0.55, side: THREE.DoubleSide, depthWrite: false, blending: THREE.AdditiveBlending }), 0, 15, 0);
  chestBeamCore.castShadow = false; chestBeamCore.receiveShadow = false;
  // Descente du faisceau sous le sommet : depuis le dessous de la montagne, on voit la colonne de lumière du coffre passer par l'ouverture.
  const chestBeamDown = addMesh(chestGroup, new THREE.CylinderGeometry(1.5, 2.4, 9.0, 20, 1, true), basic(0xffd67d, { transparent: true, opacity: 0.16, side: THREE.DoubleSide, depthWrite: false, blending: THREE.AdditiveBlending }), 0, -4.55, 0);
  chestBeamDown.castShadow = false; chestBeamDown.receiveShadow = false;
  const chestBeamDownCore = addMesh(chestGroup, new THREE.CylinderGeometry(0.5, 0.9, 9.0, 12, 1, true), basic(0xfff3c4, { transparent: true, opacity: 0.42, side: THREE.DoubleSide, depthWrite: false, blending: THREE.AdditiveBlending }), 0, -4.55, 0);
  chestBeamDownCore.castShadow = false; chestBeamDownCore.receiveShadow = false;
  chestGlow = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex, color: 0xffc866, transparent: true, opacity: 0.55, depthWrite: false, blending: THREE.AdditiveBlending }));
  chestGlow.position.set(0, 2.0, 0); chestGlow.scale.set(5.2, 5.2, 1); chestGroup.add(chestGlow);
  envGroup.add(chestGroup);
  // Refonte session 2 : cercle d'ouverture au sol (rayon 4,2 m) + anneau de progression visible.
  chestRingGroup = new THREE.Group(); chestRingGroup.position.set(CHEST.x, LEVEL_Y[2] + 0.16, CHEST.z);
  chestCircleRing = new THREE.Mesh(TELE_RING_GEO, basic(0xffd67d, { transparent: true, opacity: 0.8, side: THREE.DoubleSide, depthWrite: false }));
  chestCircleRing.rotation.x = -Math.PI / 2; chestCircleRing.scale.setScalar(CHEST.ringR); chestCircleRing.castShadow = false; chestRingGroup.add(chestCircleRing);
  chestFillDisc = new THREE.Mesh(TELE_CIRCLE_GEO, basic(0xffd67d, { transparent: true, opacity: 0.1, side: THREE.DoubleSide, depthWrite: false }));
  chestFillDisc.rotation.x = -Math.PI / 2; chestFillDisc.scale.setScalar(CHEST.ringR); chestFillDisc.castShadow = false; chestRingGroup.add(chestFillDisc);
  chestProgressRing = new THREE.Mesh(GEO.ringUnit, basic(0xfff0b0, { transparent: true, opacity: 0.9, side: THREE.DoubleSide, depthWrite: false, blending: THREE.AdditiveBlending }));
  chestProgressRing.rotation.x = -Math.PI / 2; chestProgressRing.position.y = 0.06; chestProgressRing.scale.setScalar(0.6); chestProgressRing.visible = false; chestProgressRing.castShadow = false; chestRingGroup.add(chestProgressRing);
  envGroup.add(chestRingGroup);
  // v254 : le coffre du sommet, son halo et ses faisceaux (blanc/jaune) sont fondus quand le joueur est sous l'arène
  // ou sous le sommet depuis les terrasses : sans cela, le faisceau et le coffre cachaient le joueur sous l'arène.
  registerUpperFadeRoot(chestGroup, 2, 0, new THREE.Box3(new THREE.Vector3(CHEST.x - 1.7, LEVEL_Y[2], CHEST.z - 1.7), new THREE.Vector3(CHEST.x + 1.7, LEVEL_Y[2] + 3.4, CHEST.z + 1.7)));
  registerUpperFadeRoot(chestRingGroup, 2);
}

function buildFog() {
  // v257 : plus aucun voile blanc à la limite de zone. Seulement un mur vertical très faible (0,02 / 0,008, depthWrite coupé),
  // effacé presque entièrement quand il passe devant le joueur ou sous l'arène. L'anneau au sol et le message de distance suffisent.
  fogWall = new THREE.Mesh(new THREE.CylinderGeometry(1, 1, 34, 56, 1, true), basic(0x9a86ff, { transparent: true, opacity: 0.02, side: THREE.DoubleSide, depthWrite: false, blending: THREE.AdditiveBlending }));
  fogWall.position.y = 8.5; fogWall.renderOrder = 3; scene.add(fogWall);
  const wall2 = new THREE.Mesh(new THREE.CylinderGeometry(1.015, 1.015, 34, 56, 1, true), basic(0xd3c7ff, { transparent: true, opacity: 0.008, side: THREE.DoubleSide, depthWrite: false, blending: THREE.AdditiveBlending }));
  wall2.position.y = 8.5; fogWall.add(wall2); wall2.scale.set(1.015, 1, 1.015);
  // v257 : les 190 volutes de brume (grosses particules additives qui formaient le voile blanc) sont supprimées.
  fogPoints = new THREE.Points(new THREE.BufferGeometry(), new THREE.PointsMaterial({ size: 0.01, transparent: true, opacity: 0, depthWrite: false }));
  fogPoints.visible = false; scene.add(fogPoints);
  // v254 : anneau au sol à la limite de la brume. Sous l'arène, le mur haut est abaissé et les volutes sont masquées :
  // cet anneau reste le repère de danger au sol, sans jamais former de voile blanc sur le joueur.
  mistRing.core = new THREE.Mesh(new THREE.RingGeometry(0.75, 1, 128), basic(0xf3e8ff, { transparent: true, opacity: 0.5, side: THREE.DoubleSide, depthWrite: false }));
  mistRing.core.rotation.x = -Math.PI / 2; mistRing.core.position.y = 0.135; mistRing.core.renderOrder = 5; mistRing.core.visible = false; mistRing.core.frustumCulled = false;
  scene.add(mistRing.core);
  mistRing.glow = new THREE.Mesh(new THREE.RingGeometry(0.45, 1, 128), basic(0xa889ff, { transparent: true, opacity: 0.1, side: THREE.DoubleSide, depthWrite: false, blending: THREE.AdditiveBlending }));
  mistRing.glow.rotation.x = -Math.PI / 2; mistRing.glow.position.y = 0.125; mistRing.glow.renderOrder = 4; mistRing.glow.visible = false; mistRing.glow.frustumCulled = false;
  scene.add(mistRing.glow);
  mistRing.r = -1;
}
/* v254 : met à jour l'anneau de brume au sol (rayon réel, trait de 0,30 m, pulsation douce). */
function updateMistRing(R) {
  if (!mistRing.core) return;
  const show = state === 'playing' && R > 0.6;
  mistRing.core.visible = show; mistRing.glow.visible = show;
  if (!show) return;
  if (Math.abs(R - mistRing.r) > 0.04) {
    mistRing.r = R;
    const w = 0.15;
    mistRing.core.geometry.dispose(); mistRing.core.geometry = new THREE.RingGeometry(Math.max(0.04, R - w), R + w, 128);
    mistRing.glow.geometry.dispose(); mistRing.glow.geometry = new THREE.RingGeometry(Math.max(0.02, R - Math.min(1.25, R * 0.5)), R, 128);
  }
  const ub = underState.blend || 0, pulse = 0.82 + 0.18 * Math.sin(gameTime * 3.4);
  mistRing.core.material.opacity = lerp(0.42, 0.96, ub) * pulse;
  mistRing.glow.material.opacity = lerp(0.07, 0.20, ub) * pulse;
}

function buildObstacleVisual(o) {
  const g = new THREE.Group();
  g.position.set(o.x, LEVEL_Y[o.alt], o.z);
  const stone = mat(0x5d6685), stoneLight = mat(0x808aac), moss = mat(0x4f9a72), gold = mat(0xd7a34e);
  if (o.type === 'tree') {
    addMesh(g, new THREE.CylinderGeometry(0.3, 0.48, 2.2, 6), mat(0x5d4435), 0, 1.1, 0);
    addMesh(g, new THREE.IcosahedronGeometry(1.25, 0), mat(0x2f8f73), 0, 3.0, 0, 1, 0.88, 1);
    addMesh(g, new THREE.IcosahedronGeometry(0.9, 0), mat(0x49b28a), 0.55, 3.65, 0.25, 1, 0.9, 1);
    addMesh(g, new THREE.IcosahedronGeometry(0.72, 0), mat(0x6fcfa2), -0.5, 3.5, -0.3);
  } else if (o.type === 'column') {
    addBox(g, 1.7, 0.45, 1.7, stone, 0, 0.22, 0);
    addMesh(g, new THREE.CylinderGeometry(0.62, 0.75, 3.2, 7), stoneLight, 0, 2.05, 0);
    const top = addMesh(g, new THREE.CylinderGeometry(0.5, 0.64, 1.0, 7), stone, 0.08, 4.1, 0.06); top.rotation.z = 0.16;
    addMesh(g, new THREE.TorusGeometry(0.72, 0.06, 5, 16), basic(0x8fe8ee, { transparent: true, opacity: 0.6 }), 0, 2.5, 0).rotation.x = Math.PI / 2;
    addMesh(g, new THREE.IcosahedronGeometry(0.3, 0), moss, -0.3, 0.5, 0.45, 1, 0.6, 1);
  } else if (o.type === 'obelisk') {
    addBox(g, 1.65, 0.4, 1.65, stone, 0, 0.2, 0);
    const shaft = addMesh(g, new THREE.CylinderGeometry(0.34, 0.82, 3.6, 4), stoneLight, 0, 2.15, 0); shaft.rotation.y = Math.PI / 4;
    addMesh(g, GEO.octa, basic(0x8be9ff), 0, 4.3, 0, 0.42, 0.72, 0.42).castShadow = false;
    addMesh(g, new THREE.TorusGeometry(0.58, 0.05, 5, 4), basic(0xb3f4ff, { transparent: true, opacity: 0.8 }), 0, 2.4, 0).rotation.x = Math.PI / 2;
  } else if (o.type === 'statue') {
    addBox(g, 1.8, 0.55, 1.8, stone, 0, 0.275, 0);
    addBox(g, 1.45, 0.45, 1.45, stoneLight, 0, 0.78, 0);
    addMesh(g, new THREE.ConeGeometry(0.72, 2.25, 6), mat(0x7b86a8), 0, 2.1, 0);
    addMesh(g, new THREE.SphereGeometry(0.35, 8, 6), mat(0x99a4c2), 0, 3.45, 0);
    addMesh(g, new THREE.ConeGeometry(0.5, 0.9, 6), mat(0x5b6688), 0, 3.95, -0.06);
    addBox(g, 0.22, 1.3, 0.26, mat(0x99a4c2), -0.66, 2.55, 0.28, { rz: 0.35 });
    addBox(g, 0.22, 1.3, 0.26, mat(0x99a4c2), 0.66, 2.55, 0.28, { rz: -0.35 });
    addMesh(g, new THREE.TorusGeometry(0.74, 0.06, 5, 14), basic(0x76e6ff, { transparent: true, opacity: 0.72 }), 0, 1.2, 0).rotation.x = Math.PI / 2;
  } else if (o.type === 'pillar') {
    addBox(g, 1.75, 0.5, 1.75, mat(0x6e638f), 0, 0.25, 0);
    addMesh(g, new THREE.CylinderGeometry(0.62, 0.76, 3.5, 7), mat(0x9b90be), 0, 2.25, 0);
    addBox(g, 1.85, 0.42, 1.85, mat(0xb4a6d4), 0, 4.2, 0);
    addMesh(g, new THREE.TorusGeometry(0.7, 0.055, 5, 18), basic(0xffd57d, { transparent: true, opacity: 0.85 }), 0, 2.9, 0).rotation.x = Math.PI / 2;
    addMesh(g, GEO.octa, basic(0xa9efff), 0, 4.85, 0, 0.36, 0.56, 0.36).castShadow = false;
  } else if (o.type === 'support' || o.type === 'tall') {
    // Poteaux porteurs du dessous de la montagne (v151) : socle, fût légèrement conique, chapiteau, bandes et gemmes lumineuses.
    const H = o.h || (o.type === 'support' ? 6.9 : 14.7), bandC = o.band || 0x8fe8ee;
    const shaftTop = H - 0.6, y0 = 0.5, sh = shaftTop - y0;
    const rAt = (y) => lerp(1.34, 1.08, clamp((y - y0) / sh, 0, 1));
    addMesh(g, new THREE.CylinderGeometry(1.75, 1.95, 0.5, 10), mat(0x4a5375), 0, 0.25, 0);
    addMesh(g, new THREE.CylinderGeometry(1.08, 1.34, sh, 10), mat(0x737c9e), 0, y0 + sh / 2, 0);
    addMesh(g, new THREE.CylinderGeometry(1.95, 1.25, 0.54, 10), mat(0x8f97b8), 0, H - 0.29, 0);
    const bandM = basic(bandC, { transparent: true, opacity: 0.72 });
    for (const yy of [1.5, y0 + sh * 0.5, H - 1.35]) {
      addMesh(g, new THREE.TorusGeometry(rAt(yy) + 0.05, 0.07, 5, 18), bandM, 0, yy, 0).rotation.x = Math.PI / 2;
    }
    for (let k = 0; k < 4; k++) {
      const a = k * Math.PI / 2 + Math.PI / 4, gr = rAt(H - 1.0) + 0.13;
      addMesh(g, GEO.octa, basic(bandC), Math.cos(a) * gr, H - 1.0, Math.sin(a) * gr, 0.26, 0.4, 0.26).castShadow = false;
    }
  } else if (o.type === 'rock') {
    // Rocher bas-poly : couverture basse en FPS (on voit par-dessus, on se cache derrière).
    const R0 = Math.max(1.05, o.r * 1.02);
    const b1 = addMesh(g, new THREE.DodecahedronGeometry(R0, 0), mat(0x6b7290), 0, R0 * 0.58, 0, 1.15, 0.86, 1.0);
    b1.rotation.set(0.3, 0.7, 0.15);
    const b2 = addMesh(g, new THREE.DodecahedronGeometry(R0 * 0.6, 0), mat(0x7f88a8), R0 * 0.74, R0 * 0.34, R0 * 0.3, 1, 0.85, 1);
    b2.rotation.set(0.9, 0.2, 0.4);
    const b3 = addMesh(g, new THREE.IcosahedronGeometry(R0 * 0.46, 0), mat(0x59617f), -R0 * 0.68, R0 * 0.28, -R0 * 0.26, 1, 0.8, 1);
    b3.rotation.set(0.2, 1.1, 0.5);
    addMesh(g, new THREE.IcosahedronGeometry(R0 * 0.34, 0), moss, R0 * 0.24, R0 * 1.02, -R0 * 0.12, 1.3, 0.42, 1.1);
    addBox(g, 0.46, 0.06, 0.46, basic(0x8fe8ee, { transparent: true, opacity: 0.62 }), -R0 * 0.18, R0 * 0.95, R0 * 0.5, { cast: false, shadow: false });
  } else if (o.type === 'ruin') {
    // Ruine : pan de mur brisé avec arche, blocs éboulés et mousse (couverture haute).
    const W0 = Math.max(2.7, o.r * 2.1);
    addBox(g, W0 + 0.6, 0.5, 1.6, stone, 0, 0.25, 0);
    addBox(g, W0, 2.7, 0.85, stoneLight, 0, 1.85, 0);
    addBox(g, W0 * 0.42, 1.55, 0.85, stone, -W0 * 0.28, 3.95, 0, { rz: 0.03 });
    addBox(g, W0 * 0.3, 0.95, 0.85, stoneLight, W0 * 0.3, 3.65, 0.02, { rz: -0.07 });
    addBox(g, 0.55, 1.15, 0.85, stone, W0 * 0.06, 3.0, 0, { rz: 0.05 });
    addBox(g, 0.9, 0.6, 0.8, stone, W0 * 0.52 + 0.25, 0.32, 0.95, { ry: 0.5, rx: 0.2 });
    addBox(g, 0.7, 0.5, 0.7, stoneLight, -W0 * 0.54, 0.3, 1.0, { ry: 1.0 });
    addMesh(g, new THREE.TorusGeometry(0.62, 0.07, 5, 16), basic(0x8fe8ee, { transparent: true, opacity: 0.6 }), 0.05, 2.05, 0.47).castShadow = false;
    addBox(g, 0.9, 0.08, 0.5, moss, -W0 * 0.2, 4.74, 0, { cast: false });
    addBox(g, 0.55, 0.07, 0.42, moss, W0 * 0.34, 3.12, 0.46, { cast: false });
  }
  // v256 : chaque obstacle 3D (arbre, rocher, ruine, colonne, statue, obélisque, pilier, poteau) entre dans l'effacement par occlusion.
  registerDecorOccluderGroup(g, { kind: 'obstacle-' + o.type, name: 'obstacle:' + o.type, tier: o.alt, castShadow: o.alt === 0 });
}

/* Chemins en pierre texturés (terrain-chemin), posés sur les altitudes 0, 1 et 2 (sans collision). */
let _pathMat = null;
function pathMat() {
  if (!_pathMat) _pathMat = new THREE.MeshStandardMaterial({ map: V251_TEX.chemin, roughness: 0.92, metalness: 0.02 });
  return _pathMat;
}
function addGroundPath(x1, z1, x2, z2, w = 2.6, alt = 0) {
  const dx = x2 - x1, dz = z2 - z1, len = Math.hypot(dx, dz);
  const y = RELIEF_BASE_Y[alt] + 0.052;
  const m = addMesh(staticEnvGroup, texturedBoxGeo(w, 0.09, len + w * 0.45, w / 2.0, (len + w * 0.45) / 2.0), pathMat(), (x1 + x2) / 2, y, (z1 + z2) / 2, { cast: false });
  m.rotation.y = Math.atan2(dx, dz);
  if (alt >= 1) addUpper(m, alt);
  m.receiveShadow = alt < 1; m.castShadow = false;
  return m;
}

/* ---- Décor v251 delta : plans croisés texturés (40 decor-map-*.webp), ombres au sol, halos, décalques, fx animés ---- */
const decorMatCache = new Map();
let decorFxGroup = null;
const decorHalos = [], decorDyn = [];
const decorPlacedCounts = {};
function decorMaterial(file, opts = {}) {
  const kind = opts.kind || 'prop';
  const op = opts.opacity != null ? opts.opacity : 1;
  const key = kind + '|' + file + '|' + op;
  if (decorMatCache.has(key)) return decorMatCache.get(key);
  const tex = deltaTexture(V251_DECOR_BASE + file + '.webp', { repeat: false });
  let m;
  if (kind === 'prop') {
    m = new THREE.MeshBasicMaterial({ map: tex, transparent: false, alphaTest: 0.36, side: THREE.DoubleSide, depthWrite: true, toneMapped: false });
  } else if (kind === 'decal') {
    m = new THREE.MeshBasicMaterial({ map: tex, transparent: true, opacity: op, side: THREE.DoubleSide, depthWrite: false, toneMapped: false, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3 });
  } else {
    m = new THREE.MeshBasicMaterial({ map: tex, transparent: true, opacity: op, side: THREE.DoubleSide, depthWrite: false, toneMapped: false });
  }
  decorMatCache.set(key, m);
  return m;
}
function crossedPlanesGeometry(w, h, planes = 2) {
  const pos = [], uv = [], nor = [], idx = [];
  let v = 0;
  for (let i = 0; i < planes; i++) {
    const a = (i / planes) * Math.PI;
    const c = Math.cos(a), s = Math.sin(a);
    const hx = (w / 2) * c, hz = -(w / 2) * s;
    const nx = -s, nz = -c;
    pos.push(-hx, 0, -hz, hx, 0, hz, hx, h, hz, -hx, h, -hz);
    uv.push(0, 0, 1, 0, 1, 1, 0, 1);
    for (let k = 0; k < 4; k++) nor.push(nx, 0, nz);
    idx.push(v, v + 1, v + 2, v, v + 2, v + 3); v += 4;
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(idx);
  return g;
}
function flatDecalGeometry(w, h) {
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute([-w / 2, 0, h / 2, w / 2, 0, h / 2, w / 2, 0, -h / 2, -w / 2, 0, -h / 2], 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute([0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0], 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute([0, 0, 1, 0, 1, 1, 0, 1], 2));
  g.setIndex([0, 1, 2, 0, 2, 3]);
  return g;
}
let _decorBlobMat = null, _decorShadowGeo = null, _decorBlobTex = null;
function decorBlobTexture() {
  if (_decorBlobTex) return _decorBlobTex;
  const c = document.createElement('canvas'); c.width = c.height = 64;
  const g = c.getContext('2d');
  const gr = g.createRadialGradient(32, 32, 2, 32, 32, 30);
  gr.addColorStop(0, 'rgba(4,2,14,0.82)'); gr.addColorStop(0.55, 'rgba(4,2,14,0.46)'); gr.addColorStop(1, 'rgba(4,2,14,0)');
  g.fillStyle = gr; g.fillRect(0, 0, 64, 64);
  _decorBlobTex = new THREE.CanvasTexture(c);
  return _decorBlobTex;
}
function addDecorShadow(x, z, rx, rz, alt, baseY) {
  if (!_decorBlobMat) _decorBlobMat = new THREE.MeshBasicMaterial({ map: decorBlobTexture(), transparent: true, opacity: 0.9, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
  if (!_decorShadowGeo) { _decorShadowGeo = new THREE.PlaneGeometry(1, 1); _decorShadowGeo.rotateX(-Math.PI / 2); }
  const m = new THREE.Mesh(_decorShadowGeo, _decorBlobMat);
  const y = baseY != null ? baseY + 0.06 : terrainSurfaceY(alt, x, z) + 0.06;
  m.position.set(x, y, z); m.scale.set(rx * 2, 1, rz * 2);
  m.castShadow = false; m.receiveShadow = false;
  // v266 : l'ombre d'un décor d'étage (ou du coffre) disparaît avec lui quand le joueur est en dessous.
  if (alt >= 1) addUpper(m, alt); else staticEnvGroup.add(m);
  return m;
}
function addDecorGlow(x, y, z, color, op, size, parent, tier) {
  const sm = new THREE.SpriteMaterial({ map: glowTex, color, transparent: true, opacity: op, depthWrite: false });
  const sp = new THREE.Sprite(sm); sp.position.set(x, y, z); sp.scale.set(size * 0.62, size * 0.72, 1); sp.castShadow = false;
  (parent || decorFxGroup || envGroup).add(sp);
  const hw = size * 0.31, hh = size * 0.36;
  decorHalos.push({ sp, base: op, phase: x * 0.6 + z * 0.4, tier: tier || 0, fade: 1, box: new THREE.Box3(new THREE.Vector3(x - hw, y - hh, z - hw), new THREE.Vector3(x + hw, y + hh, z + hw)) });
  return sp;
}
function buildDecorMap() {
  decorFxGroup = new THREE.Group(); decorFxGroup.name = 'decorFx'; envGroup.add(decorFxGroup);
  const count = (file) => { decorPlacedCounts[file] = (decorPlacedCounts[file] || 0) + 1; };
  const geoCache = new Map();
  for (const k in decorPlacedCounts) delete decorPlacedCounts[k];
  // 1) Éléments posés (plans croisés 2 ou 3 plans, texturés, avec ombre au sol et collision éventuelle)
  for (const d of V251_PROPS) {
    const mat = decorMaterial(d.file, { kind: 'prop' });
    const asp = DECOR_ASPECT[d.file] || 1;
    for (const s of d.spots) {
      const pt = spotXZ(s), x = pt.x, z = pt.z;
      const y = terrainSurfaceY(s.alt, x, z) - 0.02;
      const h = s.h || d.h, w = s.w || h * asp;
      const planes = d.planes || 2;
      const gk = planes + '|' + h.toFixed(2) + '|' + w.toFixed(2);
      let geo = geoCache.get(gk);
      if (!geo) { geo = crossedPlanesGeometry(w, h, planes); geoCache.set(gk, geo); }
      // v256 : matériau cloné PAR objet et enregistrement dans l'effacement par occlusion (plus de fusion globale).
      const mesh = new THREE.Mesh(geo, mat.clone());
      const rot = s.rot != null ? s.rot : tangentRot(x, z) + (s.turn || 0);
      mesh.position.set(x, y, z); mesh.rotation.y = rot;
      mesh.castShadow = false; mesh.receiveShadow = false;
      registerDecorOccluderObject(mesh, { kind: 'prop', name: d.file, tier: s.alt });
      const shs = s.sh || 1;
      addDecorShadow(x, z, Math.max(0.8, w * 0.46) * shs, Math.max(0.62, w * 0.3) * shs, s.alt, null);
      if (d.col) OBSTACLES[s.alt].push({ x, z, type: 'decor', r: d.col, h: h * 0.85, decor: d.file });
      if (d.pillars) {
        const tx = Math.cos(rot), tz = -Math.sin(rot);
        for (const sgn of [-1, 1]) {
          const px = x + tx * d.pillars * sgn, pz = z + tz * d.pillars * sgn;
          addDecorShadow(px, pz, 0.85, 0.7, s.alt, null);
          if (d.pillarCol) OBSTACLES[s.alt].push({ x: px, z: pz, type: 'decor', r: d.pillarCol, h: h * 0.9, decor: d.file + ':pilier' });
        }
      }
      if (d.glow) addDecorGlow(x, y + d.glow.y, z, d.glow.color, d.glow.op, 2.6, null, s.alt);
      count(d.file);
    }
  }
  // 2) Décalques au sol (plans plats, posés sur le relief aplati localement)
  for (const d of V251_DECALS) {
    const mat = decorMaterial(d.file, { kind: 'decal', opacity: d.opacity != null ? d.opacity : 0.9 });
    for (const s of d.spots) {
      const pt = spotXZ(s), x = pt.x, z = pt.z;
      const y = terrainSurfaceY(s.alt, x, z) + (d.raised != null ? d.raised : 0.048) + 0.004 * ((decorPlacedCounts[d.file] || 0) % 3);
      const mesh = new THREE.Mesh(flatDecalGeometry(d.w, d.h), mat);
      mesh.position.set(x, y, z);
      mesh.rotation.y = s.rot != null ? s.rot : 0;
      mesh.renderOrder = 1; mesh.castShadow = false; mesh.receiveShadow = false;
      if (s.alt >= 1) addUpper(mesh, s.alt); else staticEnvGroup.add(mesh); count(d.file);
    }
  }
  // 3) Éléments animés (plateformes flottantes autour de l'île, cascade d'énergie, nuages de brume)
  for (const d of V251_DYN) {
    const mat = decorMaterial(d.file, { kind: 'fx', opacity: d.opacity != null ? d.opacity : 1 });
    const asp = DECOR_ASPECT[d.file] || 1;
    for (const s of d.spots) {
      const pt = spotXZ(s);
      const h = s.h || d.h, w = h * asp;
      // v255 : matériau propre à chaque emplacement pour pouvoir l'effacer sous la map (décor Nexus / decor-map).
      const matF = mat.clone(); matF.transparent = true; matF.depthWrite = false;
      const tierD = typeof s.alt === 'number' ? s.alt : 0;
      if (d.kind === 'float') {
        const mesh = new THREE.Mesh(crossedPlanesGeometry(w, h, d.planes || 3), matF);
        mesh.position.set(pt.x, s.y, pt.z); mesh.rotation.y = tangentRot(pt.x, pt.z);
        decorFxGroup.add(mesh); count(d.file);
        const halo = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex, color: 0xb8f0ff, transparent: true, opacity: 0.2, depthWrite: false, blending: THREE.AdditiveBlending }));
        halo.position.set(pt.x, s.y + h * 0.42, pt.z); halo.scale.set(w * 1.25, w * 1.05, 1); halo.castShadow = false; decorFxGroup.add(halo);
        decorDyn.push({ kind: 'float', mesh, halo, baseY: s.y, phase: pt.x * 0.13 + pt.z * 0.07, tier: tierD, fade: 1, box: new THREE.Box3().setFromObject(mesh).expandByScalar(0.5) });
      } else {
        const isCascade = d.file.indexOf('cascade') >= 0, isCloud = d.file.indexOf('nuage') >= 0;
        const mesh = new THREE.Mesh(crossedPlanesGeometry(w, h, d.planes || 2), matF);
        mesh.position.set(pt.x, s.y, pt.z); mesh.rotation.y = tangentRot(pt.x, pt.z);
        mesh.renderOrder = 2; decorFxGroup.add(mesh); count(d.file);
        if (isCascade) addDecorGlow(pt.x, s.y + h * 0.55, pt.z, 0x7fe8ff, 0.26, 3.6, decorFxGroup, tierD);
        const ddBox = isCloud ? null : new THREE.Box3().setFromObject(mesh).expandByScalar(0.4);
        const ddHalf = isCloud ? new THREE.Vector3(w * 0.5, h * 0.5, w * 0.5) : null;
        decorDyn.push({ kind: 'fx', mesh, baseY: s.y, phase: pt.x * 0.21 + pt.z * 0.17, isCascade, isCloud, tier: tierD, fade: 1, box: ddBox, half: ddHalf });
      }
    }
  }
}
function decorMapInfo() {
  const list = [];
  const push = (d, kind) => {
    for (const s of d.spots) {
      const pt = spotXZ(s);
      list.push({ file: 'decor-map-' + d.file.replace(/^decor-map-/, '') + '.png', kind, alt: s.alt, x: +pt.x.toFixed(2), z: +pt.z.toFixed(2), angleDeg: s.a != null ? s.a : null, radius: s.r != null ? s.r : null, collision: !!d.col || !!d.pillars, h: s.h || d.h || null, planes: d.planes || (kind === 'decal' ? 1 : 2) });
    }
  };
  for (const d of V251_PROPS) push(d, 'plan-croise');
  for (const d of V251_DECALS) push(d, 'decalque-sol');
  for (const d of V251_DYN) push(d, d.kind === 'float' ? 'plateforme-flottante' : 'fx-anime');
  push({ file: 'piedestal-coffre', h: 1.05, spots: [{ alt: 2, x: CHEST.x, z: CHEST.z }] }, 'plan-croise');
  push({ file: 'coffre-ferme', h: 2.2, spots: [{ alt: 2, x: CHEST.x, z: CHEST.z }] }, 'plan-croise');
  push({ file: 'coffre-ouvert', h: 2.2, spots: [{ alt: 2, x: CHEST.x, z: CHEST.z }] }, 'plan-croise');
  return list;
}

/* v250 : décor stylisé supplémentaire (lanternes runiques, arbres à étages, arches en ruine, rochers moussus,
   cristaux décoratifs) + liserés colorés par altitude. Tout est fusionné dans le décor statique (aucun appel de rendu en plus),
   sans collision : ce sont des éléments purement visuels placés près des bords. */
const V250_T_DECK = 7.52, V250_S_DECK = 15.52; // hauteurs des terrasses et du sommet (miroir des constantes locales de buildIslandTiers)
/* Correctif v250 : les 9 décors du Drive (3 par altitude), détourés, posés en sprites/billboards dans l'arène. */
let driveDecorGroup = null;
const driveDecorSprites = [];
function buildDriveDecorSprites() {
  driveDecorGroup = new THREE.Group(); driveDecorGroup.name = 'driveDecor'; scene.add(driveDecorGroup);
  for (const d of DRIVE_DECOR) {
    const path = `assets/drive/decor-cut/${d.file}.webp`;
    const spr = new THREE.Sprite(new THREE.SpriteMaterial({ map: driveTex(path), transparent: true, alphaTest: 0.18, depthWrite: false }));
    const a = d.angle * Math.PI / 180, x = Math.cos(a) * d.radius, z = Math.sin(a) * d.radius;
    spr.center.set(0.5, 0.02);
    spr.position.set(x, LEVEL_Y[d.alt] + 0.05, z);
    spr.scale.set(d.scale, d.scale, 1);
    spr.renderOrder = 1; spr.castShadow = false;
    driveDecorGroup.add(spr);
    driveDecorSprites.push({ file: d.file, source: `assets/drive/decor/${d.file}.png`, spritePath: path, alt: d.alt, x: +x.toFixed(2), z: +z.toFixed(2), sprite: spr });
  }
}
/* v250 Nexus : les 10 décors fournis dans assets/nexus/decor/ (fichiers d'origine tels quels, ratio conservé).
   Répartition par altitude : 4 jardins (bas), 3 terrasses (milieu), 3 sommet (haut). */
const NEXUS_DECOR = [
  { file: 'nexus-decor-arbre-luciole', alt: 0, angle: 95, radius: 67.6, h: 7.0, aspect: 512 / 768 },
  { file: 'nexus-decor-arbre-ancien', alt: 0, angle: 205, radius: 68.0, h: 8.4, aspect: 768 / 1024 },
  { file: 'nexus-decor-rocher-mousse', alt: 0, angle: 315, radius: 67.2, h: 4.2, aspect: 1 },
  { file: 'nexus-decor-ruine-arche', alt: 0, angle: 355, radius: 66.8, h: 4.6, aspect: 2 },
  { file: 'nexus-decor-ruine-colonne', alt: 1, angle: 116, radius: 38.3, h: 5.6, aspect: 256 / 768 },
  { file: 'nexus-decor-rocher-runique', alt: 1, angle: 236, radius: 38.6, h: 3.8, aspect: 1 },
  { file: 'nexus-decor-lanterne-runique', alt: 1, angle: 356, radius: 38.2, h: 4.4, aspect: 256 / 512 },
  { file: 'nexus-decor-portail-ancien', alt: 2, angle: 12, radius: 20.6, h: 5.4, aspect: 512 / 768 },
  { file: 'nexus-decor-statue-gardien', alt: 2, angle: 132, radius: 20.9, h: 5.2, aspect: 512 / 768 },
  { file: 'nexus-decor-cristal-geant', alt: 2, angle: 252, radius: 21.0, h: 4.8, aspect: 384 / 512 }
];
let nexusDecorGroup = null;
const nexusDecorSprites = [];
function buildNexusDecorSprites() {
  nexusDecorGroup = new THREE.Group(); nexusDecorGroup.name = 'nexusDecor'; scene.add(nexusDecorGroup);
  for (const d of NEXUS_DECOR) {
    const path = `assets/nexus/decor/${d.file}.webp`;
    const spr = new THREE.Sprite(new THREE.SpriteMaterial({ map: driveTex(path), transparent: true, alphaTest: 0.12, depthWrite: false }));
    const a = d.angle * Math.PI / 180, x = Math.cos(a) * d.radius, z = Math.sin(a) * d.radius;
    spr.center.set(0.5, 0.02);
    spr.position.set(x, LEVEL_Y[d.alt] + 0.05, z);
    spr.scale.set(d.h * d.aspect, d.h, 1);
    spr.renderOrder = 1; spr.castShadow = false;
    nexusDecorGroup.add(spr);
    nexusDecorSprites.push({ file: d.file, sourcePath: path, alt: d.alt, angle: d.angle, radius: d.radius, width: +(d.h * d.aspect).toFixed(2), height: d.h, x: +x.toFixed(2), z: +z.toFixed(2), sprite: spr });
  }
}
function buildV250Decor(drng) {
  const T_DECK = V250_T_DECK, S_DECK = V250_S_DECK;
  const lanternCols = [0x6ff5d0, 0xc5a6ff, 0xffd27a];
  const mOrb = lanternCols.map((c) => mat(c, { emissive: c, emissiveIntensity: 0.85 }));
  // Liserés lumineux colorés par altitude (lisibilité immédiate de l'étage).
  const band = (r, y, col, rad) => { const m = addMesh(staticEnvGroup, new THREE.TorusGeometry(r, rad, 5, 72), mat(col, { emissive: col, emissiveIntensity: 0.55 }), 0, y, 0); m.rotation.x = Math.PI / 2; m.castShadow = false; };
  band(71.1, 0.16, 0x4fe0b0, 0.20); band(41.7, T_DECK + 0.08, 0xb290ff, 0.15); band(24.72, S_DECK + 0.08, 0xffc866, 0.16);
  for (const m of staticEnvGroup.children.slice()) {
    if (m.geometry && m.geometry.type === 'TorusGeometry' && m.geometry.parameters && m.geometry.parameters.radius > 24) addUpper(m, m.geometry.parameters.radius > 30 ? 1 : 2);
  }
  // Amas de cristaux décoratifs aux bords (les arbres, arches, rochers et lanternes viennent maintenant des décors decor-map du Drive).
  for (const [r, y, ci, n] of [[69.6, 0, 0, 5], [40.8, T_DECK, 1, 5], [23.7, S_DECK, 2, 3]]) {
    for (let i = 0; i < n; i++) {
      const a = (i / n) * TAU + 0.5 + ci * 0.3, x = Math.cos(a) * r, z = Math.sin(a) * r;
      for (let k = 0; k < 3; k++) {
        const ox = (drng() - 0.5) * 0.8, oz = (drng() - 0.5) * 0.8, h = 0.5 + drng() * 0.8;
        // v256 : cristaux décoratifs enregistrés dans l'effacement par occlusion (matériau cloné par cristal).
        const c = addMesh(decorTmpGroup, GEO.octa, mOrb[ci], x + ox, y + h * 0.55, z + oz, 0.38, h, 0.38);
        c.rotation.y = drng() * TAU; c.rotation.z = (drng() - 0.5) * 0.35; c.castShadow = false; c.receiveShadow = false;
        registerDecorOccluderObject(c, { kind: 'crystal-deco', name: 'crystal-deco', tier: ci });
      }
    }
  }
}

function buildEnvironment() {
  buildIslandTiers();
  RAMPS.forEach(buildRampMesh);
  PORTALS.forEach(buildPortalMesh);
  TRAPS.forEach(buildTrapMesh);
  buildChest();

  // Chemins en pierre texturés sur les trois altitudes (relient départs, rampes, portails et centres).
  for (const p of V251_PATHS) addGroundPath(p.x1, p.z1, p.x2, p.z2, p.w, p.alt);

  const defs = [
    // Niveau 0 — Jardins brisés (anneau r 42..72, positions ×1,24)
    { x: 22.32, z: 59.52, alt: 0, type: 'tree', r: 1.15 }, { x: 34.72, z: 49.6, alt: 0, type: 'column', r: 1.2 }, { x: -22.32, z: 59.52, alt: 0, type: 'column', r: 1.15 },
    { x: 59.52, z: 19.84, alt: 0, type: 'tree', r: 1.2 }, { x: 62, z: -9.92, alt: 0, type: 'obelisk', r: 1.1 }, { x: 34.72, z: -44.64, alt: 0, type: 'tree', r: 1.15 },
    { x: 9.92, z: -64.48, alt: 0, type: 'column', r: 1.2 }, { x: -14.88, z: -62, alt: 0, type: 'tree', r: 1.15 }, { x: -59.52, z: -17.36, alt: 0, type: 'column', r: 1.15 },
    { x: -62, z: 17.36, alt: 0, type: 'tree', r: 1.15 }, { x: 14.88, z: 44.64, alt: 0, type: 'obelisk', r: 1.05 },
    // Niveau 0 — décor enrichi : ruines, rochers, arbres, colonnes et obélisques (couvertures FPS)
    { x: 12.4, z: 49.6, alt: 0, type: 'tree', r: 1.15 }, { x: 27.28, z: 59.52, alt: 0, type: 'rock', r: 1.5 }, { x: 40.92, z: 49.6, alt: 0, type: 'ruin', r: 1.7 },
    { x: 52.08, z: 39.68, alt: 0, type: 'rock', r: 1.4 }, { x: 62, z: 27.28, alt: 0, type: 'obelisk', r: 1.05 },
    { x: 47.12, z: 14.88, alt: 0, type: 'tree', r: 1.15 }, { x: 54.56, z: 4.96, alt: 0, type: 'rock', r: 1.5 }, { x: 49.6, z: -17.36, alt: 0, type: 'tree', r: 1.2 },
    { x: 44.64, z: -34.72, alt: 0, type: 'ruin', r: 1.7 }, { x: 54.56, z: -42.16, alt: 0, type: 'rock', r: 1.4 }, { x: 34.72, z: -57.04, alt: 0, type: 'column', r: 1.1 },
    { x: 17.36, z: -52.08, alt: 0, type: 'rock', r: 1.4 }, { x: -9.92, z: -47.12, alt: 0, type: 'tree', r: 1.15 }, { x: -34.72, z: -44.64, alt: 0, type: 'ruin', r: 1.7 },
    { x: -47.12, z: -49.6, alt: 0, type: 'tree', r: 1.2 }, { x: -42.16, z: -14.88, alt: 0, type: 'rock', r: 1.5 }, { x: -47.12, z: -4.96, alt: 0, type: 'rock', r: 1.3 },
    { x: -34.72, z: 32.24, alt: 0, type: 'ruin', r: 1.7 }, { x: -12.4, z: 49.6, alt: 0, type: 'rock', r: 1.3 },
    { x: -44.64, z: 47.12, alt: 0, type: 'rock', r: 1.4 }, { x: -54.56, z: 42.16, alt: 0, type: 'tree', r: 1.2 }, { x: -27.28, z: 59.52, alt: 0, type: 'ruin', r: 1.7 },
    { x: -64.48, z: 7.44, alt: 0, type: 'rock', r: 1.4 },
    // Niveau 0 — dessous de la montagne : aucun rocher ni décor (v252) ; seuls les poteaux porteurs et les rampes restent.
    // Niveau 1 — Terrasses runiques (anneau r 25..42)
    { x: 23.6, z: 26, alt: 1, type: 'statue', r: 1.15 }, { x: -30.2, z: 7.6, alt: 1, type: 'column', r: 1.1 }, { x: 7.6, z: 30.2, alt: 1, type: 'obelisk', r: 1.0 },
    { x: -22.4, z: -27.4, alt: 1, type: 'statue', r: 1.15 }, { x: 22.1, z: -31.9, alt: 1, type: 'column', r: 1.1 }, { x: -7.6, z: 30.2, alt: 1, type: 'column', r: 1.0 },
    { x: 33.4, z: 14.8, alt: 1, type: 'statue', r: 1.1 }, { x: -34.4, z: -17.2, alt: 1, type: 'column', r: 1.1 },
    // Niveau 2 — Sommet d'Aether (disque r 25)
    { x: 10, z: 10, alt: 2, type: 'pillar', r: 1.15 }, { x: 10, z: -10, alt: 2, type: 'pillar', r: 1.15 },
    { x: -10, z: 10, alt: 2, type: 'pillar', r: 1.15 }, { x: -10, z: -10, alt: 2, type: 'pillar', r: 1.15 },
    // Couvertures du Sommet : rochers bas et pans de ruine pour casser les lignes de vue.
    { x: 17.5, z: 7.5, alt: 2, type: 'rock', r: 1.45 }, { x: -7.5, z: 17.5, alt: 2, type: 'rock', r: 1.45 },
    { x: -17.5, z: -7.5, alt: 2, type: 'rock', r: 1.45 }, { x: 7.5, z: -17.5, alt: 2, type: 'rock', r: 1.45 },
    { x: 15.2, z: -15.2, alt: 2, type: 'ruin', r: 1.6 }, { x: -15.2, z: 15.2, alt: 2, type: 'ruin', r: 1.6 },
    { x: CHEST.x, z: CHEST.z, alt: 2, type: 'chest', r: CHEST.r }
  ];
  // Poteaux porteurs du dessous de la montagne (alt. 0 seulement) : colonnade des terrasses (r 33,5, 10 fûts)
  // et grands poteaux du sommet (r 20,5, 8 fûts). Ce sont les obstacles principaux du dessous ; ils bloquent joueurs, bots, tirs et zones.
  for (let i = 0; i < 10; i++) { const a = (18 + i * 36) * Math.PI / 180; defs.push({ x: Math.cos(a) * 33.5, z: Math.sin(a) * 33.5, alt: 0, type: 'support', r: 1.8, h: 6.9, band: 0x8fe8ee }); }
  for (let i = 0; i < 8; i++) { const a = (22.5 + i * 45) * Math.PI / 180; defs.push({ x: Math.cos(a) * 20.5, z: Math.sin(a) * 20.5, alt: 0, type: 'tall', r: 1.8, h: 14.7, band: 0xffd98a }); }
  for (const o of defs) {
    if (o.type === 'pillarless') { o.type = 'column'; } // fallback lisible
    if (o.type === 'chest') { OBSTACLES[2].push(o); continue; }
    OBSTACLES[o.alt].push(o);
    buildObstacleVisual(o);
  }

  // Touffes d'herbe et cristaux décoratifs (InstancedMesh, sans collision)
  // v266 : une InstancedMesh par étage (85 / 33 / 12) pour masquer les herbes des étages du dessus avec leur sol.
  const drng = mulberry32(2027);
  const tuftGeo = new THREE.ConeGeometry(0.16, 0.62, 4);
  const dummy = new THREE.Object3D();
  const tcol = new THREE.Color();
  for (const [alt, n] of [[0, 85], [1, 33], [2, 12]]) {
    const tufts = new THREE.InstancedMesh(tuftGeo, mat(0x57c08d), n);
    for (let i = 0; i < n; i++) {
      const r = alt === 0 ? randSeeded(drng, 44.5, 70.5) : alt === 1 ? randSeeded(drng, 27, 40.5) : randSeeded(drng, 5, 23.5);
      const a = drng() * TAU; const x = Math.cos(a) * r, z = Math.sin(a) * r;
      dummy.position.set(x, LEVEL_Y[alt] + 0.3, z);
      dummy.rotation.set(0, drng() * TAU, (drng() - 0.5) * 0.3);
      const s = 0.7 + drng() * 0.9; dummy.scale.set(s, s, s); dummy.updateMatrix();
      tufts.setMatrixAt(i, dummy.matrix);
      tcol.setHSL(lerp(0.38, 0.46, drng()), lerp(0.35, 0.62, drng()), lerp(0.42, 0.62, drng()));
      tufts.setColorAt(i, tcol);
    }
    tufts.castShadow = false; tufts.receiveShadow = false; envGroup.add(tufts);
    tuftMeshes.push(tufts);
  }
  // Petits cristaux décoratifs
  const cGeo = new THREE.OctahedronGeometry(0.32, 0);
  for (let i = 0; i < 26; i++) {
    const alt = i < 14 ? 0 : i < 22 ? 1 : 2;
    let r, a = drng() * TAU;
    if (alt === 0) r = randSeeded(drng, 44.5, 70.5); else if (alt === 1) r = randSeeded(drng, 27, 40.5); else r = randSeeded(drng, 5, 23.5);
    const x = Math.cos(a) * r, z = Math.sin(a) * r;
    const cc = alt === 0 ? 0x64d8e8 : alt === 1 ? 0x7fa8ff : 0xffc46b;
    const m = addMesh(staticEnvGroup, cGeo, mat(cc, { emissive: cc, emissiveIntensity: 0.35 }), x, LEVEL_Y[alt] + 0.36, z, 0.75 + drng() * 0.6, 1.2 + drng() * 0.8, 0.75 + drng() * 0.6);
    m.rotation.y = drng() * TAU; m.rotation.z = (drng() - 0.5) * 0.4; m.castShadow = false;
    if (alt >= 1) addUpper(m, alt);
  }
  // Fragments rocheux flottants autour de l'île
  for (let i = 0; i < 16; i++) {
    const a = (i / 16) * TAU + drng() * 0.4;
    const rad = i % 2 ? 79 + drng() * 8 : 57 + drng() * 10;
    const y = i % 2 ? -5 - drng() * 8 : -8 - drng() * 6;
    const g = new THREE.Group(); g.position.set(Math.cos(a) * rad, y, Math.sin(a) * rad);
    addMesh(g, new THREE.ConeGeometry(1.2 + drng() * 1.4, 3 + drng() * 3, 5, 1), i % 3 ? mat(0x3a3f5a) : mat(0x4b5277), 0, 0, 0).rotation.x = Math.PI;
    addMesh(g, new THREE.IcosahedronGeometry(1.0 + drng() * 0.7, 0), mat(0x3a3f5a), 0, 1.2 + drng(), 0);
    g.userData.baseY = y; g.userData.phase = drng() * TAU; g.traverse((c) => { if (c.isMesh) c.castShadow = false; });
    envGroup.add(g); floaters.push(g);
  }
  // Poussières lumineuses ambiantes
  const pPos = [], pCol = []; const pc1 = new THREE.Color(0x7fe8ff), pc2 = new THREE.Color(0xffd18a);
  for (let i = 0; i < 90; i++) {
    const a = drng() * TAU, rr = Math.sqrt(drng()) * 74;
    pPos.push(Math.cos(a) * rr, drng() * 21, Math.sin(a) * rr);
    const c = pc1.clone().lerp(pc2, drng()); pCol.push(c.r, c.g, c.b);
  }
  // Poussières du dessous : petites spores cyan dans le volume ouvert sous les dalles (ambiance distincte du dessus).
  const pcU = new THREE.Color(0x9ff4ff);
  for (let i = 0; i < 60; i++) {
    const a = drng() * TAU, rr = Math.sqrt(drng()) * 40;
    pPos.push(Math.cos(a) * rr, 0.7 + drng() * 6.4, Math.sin(a) * rr);
    const c = pc1.clone().lerp(pcU, drng()); pCol.push(c.r, c.g, c.b);
  }
  const pGeo = new THREE.BufferGeometry();
  pGeo.setAttribute('position', new THREE.Float32BufferAttribute(pPos, 3));
  pGeo.setAttribute('color', new THREE.Float32BufferAttribute(pCol, 3));
  const motes = new THREE.Points(pGeo, new THREE.PointsMaterial({ size: 0.55, map: glowTex, vertexColors: true, transparent: true, opacity: 0.75, depthWrite: false, blending: THREE.AdditiveBlending }));
  envGroup.add(motes);

  // Lumière du dessous (v151) : 3 lampes froides sous la terrasse + 1 grande lampe chaude sous le sommet.
  // Sans ombre : on voit les poteaux, les bots et les sorties, avec une ambiance plus froide que le dessus ensoleillé.
  for (const [lx, ly, lz, lc, li, ld] of [[-33.5, 5.6, 0, 0x9fdcff, 240, 34], [16.75, 5.6, 29, 0x9fdcff, 240, 34], [16.75, 5.6, -29, 0x9fdcff, 240, 34], [0, 11.2, 0, 0xffd9a2, 300, 46]]) {
    const pl = new THREE.PointLight(lc, li, ld, 2); pl.position.set(lx, ly, lz); pl.castShadow = false; scene.add(pl);
    UNDER_LIGHTS.push({ pl, base: li });
  }
  // v251 : lampe d'appoint qui suit le joueur sous l'arène (intensité pilotée par underState.blend).
  underLight = new THREE.PointLight(0xd8f4ff, 0, 19, 1.5); underLight.castShadow = false; underLight.position.set(0, 4, 0); scene.add(underLight);

  // v250 : couleurs franches par altitude (3 lampes sans ombre, une par étage) + décor stylisé supplémentaire.
  for (const [lx, ly, lz, lc, li, ld] of [[-50, 5.5, 22, 0x63ffc4, 120, 52], [0, V250_T_DECK + 4.5, -34, 0xb18cff, 130, 44], [0, V250_S_DECK + 5.5, 0, 0xffd27a, 150, 30]]) {
    const pl = new THREE.PointLight(lc, li, ld, 2); pl.position.set(lx, ly, lz); pl.castShadow = false; scene.add(pl);
  }
  buildV250Decor(drng);
  // v251 delta : décor complet des 40 decor-map du Drive (plans croisés, décalques, fx), puis fusion du décor fixe.
  buildDecorMap();

  mergeStaticEnvironment();
  buildFog();
}

/* Fusionne le décor fixe (île, rampes, obstacles, chemins, cristaux décoratifs) par matériau :
   quelques dizaines d'appels de rendu au lieu de plusieurs centaines. Le décor animé (portails, pièges, coffre)
   reste séparé dans envGroup. */
function mergeStaticEnvironment() {
  const mergeSrc = (src, dest, opts = {}) => {
    if (!src.children.length) return;
    src.updateMatrixWorld(true);
    const groups = new Map();
    src.traverse((o) => {
      if (!o.isMesh || !o.geometry || o.isInstancedMesh) return;
      const mat0 = Array.isArray(o.material) ? o.material[0] : o.material;
      if (!mat0) return;
      let tier = 0;
      if (opts.upper) { let p = o; while (p && p !== src) { if (p.userData && p.userData.upperTier) { tier = p.userData.upperTier === 2 ? 2 : 1; break; } p = p.parent; } if (!tier) tier = 1; }
      const key = [mat0.type, mat0.color ? mat0.color.getHexString() : '', mat0.emissive ? mat0.emissive.getHexString() : '', mat0.emissiveIntensity || 0, mat0.transparent ? 1 : 0, mat0.opacity != null ? mat0.opacity : 1, mat0.side || 0, mat0.blending != null ? mat0.blending : 1, mat0.depthWrite ? 1 : 0, mat0.depthTest === false ? 0 : 1, mat0.flatShading ? 1 : 0, mat0.wireframe ? 1 : 0, mat0.vertexColors ? 1 : 0, mat0.alphaTest || 0, mat0.map ? mat0.map.uuid : '', tier].join('|');
      let grp = groups.get(key);
      if (!grp) { grp = { mat: mat0, items: [], cast: false, receive: false, tier }; groups.set(key, grp); }
      grp.items.push(o); if (o.castShadow) grp.cast = true; if (o.receiveShadow) grp.receive = true;
    });
    const merged = new THREE.Group(); merged.name = opts.upper ? 'upper-merged' : 'static-merged';
    const seenGeo = new Set(), seenMat = new Set();
    for (const grp of groups.values()) {
      const parts = []; let total = 0;
      for (const m of grp.items) {
        let geo;
        try { geo = m.geometry.index ? m.geometry.toNonIndexed() : m.geometry.clone(); } catch { continue; }
        geo.applyMatrix4(m.matrixWorld);
        const pos = geo.getAttribute('position'), nor = geo.getAttribute('normal'), uv0 = geo.getAttribute('uv');
        if (!pos || !pos.count) { geo.dispose(); continue; }
        parts.push({ pos, nor, uv: uv0 }); total += pos.count;
      }
      if (!total) continue;
      const posArr = new Float32Array(total * 3);
      const hasNor = parts.every((p) => !!p.nor);
      const norArr = hasNor ? new Float32Array(total * 3) : null;
      const hasUv = parts.every((p) => !!p.uv);
      const uvArr = hasUv && grp.mat.map ? new Float32Array(total * 2) : null;
      let off = 0;
      for (const p of parts) { posArr.set(p.pos.array, off * 3); if (hasNor) norArr.set(p.nor.array, off * 3); if (uvArr) uvArr.set(p.uv.array, off * 2); off += p.pos.count; }
      const geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.BufferAttribute(posArr, 3));
      if (hasNor) geo.setAttribute('normal', new THREE.BufferAttribute(norArr, 3));
      if (uvArr) geo.setAttribute('uv', new THREE.BufferAttribute(uvArr, 2));
      geo.computeBoundingSphere();
      let outMat = grp.mat, upperEntry = null;
      if (opts.upper) {
        outMat = grp.mat.clone();
        upperEntry = { m: outMat, base: grp.mat.opacity != null ? grp.mat.opacity : 1, baseTransparent: !!grp.mat.transparent, baseDepthWrite: grp.mat.depthWrite !== false, tier: grp.tier === 2 ? 2 : 1, faded: false, nodes: [] };
        upperFadeMats.push(upperEntry);
      }
      const mesh = new THREE.Mesh(geo, outMat); mesh.castShadow = grp.cast; mesh.receiveShadow = grp.receive;
      if (upperEntry) upperEntry.nodes.push(mesh);
      merged.add(mesh);
      if (!opts.upper) {
        for (const m of grp.items) {
          const g0 = m.geometry;
          if (g0 && !SHARED_RES.has(g0) && !seenGeo.has(g0)) { seenGeo.add(g0); g0.dispose(); }
          const mats = Array.isArray(m.material) ? m.material : [m.material];
          for (const x of mats) if (x && x !== grp.mat && !SHARED_RES.has(x) && !seenMat.has(x)) { seenMat.add(x); x.dispose(); }
        }
      }
    }
    while (src.children.length) src.remove(src.children[0]);
    dest.add(merged);
  };
  // Les étages du dessus d'abord (matériaux clonés et enregistrés pour le fondu), puis le décor fixe du dessous.
  mergeSrc(upperEnvGroup, envGroup, { upper: true });
  mergeSrc(staticEnvGroup, envGroup, { upper: false });
}
function randSeeded(rng, a, b) { return a + rng() * (b - a); }

/* =====================================================================
   5b. VUE FPS : ARME EN PREMIÈRE PERSONNE, RETOUR VISUEL, ORIENTATION
   ===================================================================== */
scene.add(camera);
const viewGroup = new THREE.Group();
camera.add(viewGroup);
viewGroup.visible = false;
const weaponView = { group: null, kick: 0, kickVel: 0, basePos: { x: 0.47, y: -0.4, z: -1.05 }, baseRot: { x: -0.3, y: 0.42, z: -0.4 } };
let pausedByRotate = false;

/* Bâton en première personne (visuel de vue subjective) : forme et couleur selon la famille du sort et la rareté du personnage. */
function buildWeaponView() {
  disposeObject3D(viewGroup);
  while (viewGroup.children.length) viewGroup.remove(viewGroup.children[0]);
  const spell = player ? player.spell : selectedSpell;
  const famKey = familyForSpell(spell);
  const rar = CHAR_RARITIES[Math.min(3, charById(playerCharacterKey()).rarity)];
  const rarCol = new THREE.Color(rar.color).getHex();
  const famCol = player ? comboOf(player).color : COMBOS.ff.color;
  const g = new THREE.Group();
  const shaftCol = new THREE.Color(rarCol).multiplyScalar(0.5).getHex();
  const shaftMat = mat(shaftCol);
  const trimMat = mat(rarCol, { emissive: rarCol, emissiveIntensity: 0.35 });
  const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.028, 0.042, 0.92, 6), shaftMat); shaft.position.set(0, 0.05, 0); g.add(shaft);
  const guard = new THREE.Mesh(new THREE.TorusGeometry(0.07, 0.02, 6, 14), trimMat); guard.position.set(0, 0.16, 0); guard.rotation.x = Math.PI / 2; g.add(guard);
  const grip = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.052, 0.18, 6), mat(0x2a2228)); grip.position.set(0, -0.32, 0.02); g.add(grip);
  const tip = new THREE.Group(); tip.position.set(0, 0.56, 0);
  if (famKey === 'obsidian') {
    const blade = new THREE.Mesh(new THREE.ConeGeometry(0.09, 0.48, 4), mat(0x2a2140, { emissive: famCol, emissiveIntensity: 0.55 })); blade.position.y = 0.2; blade.rotation.y = Math.PI / 4; blade.scale.z = 0.42; tip.add(blade);
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.115, 0.024, 5, 16), trimMat); ring.position.y = 0.01; ring.rotation.x = Math.PI / 2; tip.add(ring);
    const wing = new THREE.Mesh(new THREE.ConeGeometry(0.05, 0.3, 4), trimMat); wing.position.set(0.11, 0.09, 0); wing.rotation.z = -0.7; tip.add(wing);
    const wing2 = new THREE.Mesh(new THREE.ConeGeometry(0.05, 0.3, 4), trimMat); wing2.position.set(-0.11, 0.09, 0); wing2.rotation.z = 0.7; tip.add(wing2);
  } else if (famKey === 'spores') {
    const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.115, 8, 5), new THREE.MeshLambertMaterial({ color: 0xb7a877, emissive: 0x3d5a2a, emissiveIntensity: 0.35, flatShading: true })); bulb.position.y = 0.08; bulb.scale.y = 0.72; tip.add(bulb);
    const cap = new THREE.Mesh(new THREE.SphereGeometry(0.17, 9, 5, 0, TAU, 0, Math.PI / 2), new THREE.MeshLambertMaterial({ color: 0x69e08e, emissive: 0x2f9c57, emissiveIntensity: 0.5, flatShading: true })); cap.position.y = 0.16; tip.add(cap);
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.165, 0.022, 5, 14), trimMat); ring.position.y = 0.16; ring.rotation.x = Math.PI / 2; tip.add(ring);
    const dot = new THREE.Mesh(new THREE.SphereGeometry(0.04, 5, 4), basic(0xe8ffd9)); dot.position.set(0.07, 0.27, 0.05); tip.add(dot);
  } else {
    const orb = new THREE.Mesh(new THREE.IcosahedronGeometry(0.11, 1), mat(0x1b2c4a, { emissive: famCol, emissiveIntensity: 0.7 })); orb.position.y = 0.15; tip.add(orb);
    const ring1 = new THREE.Mesh(new THREE.TorusGeometry(0.19, 0.022, 5, 20), trimMat); ring1.position.y = 0.15; ring1.rotation.x = Math.PI / 2.4; tip.add(ring1);
    const ring2 = new THREE.Mesh(new THREE.TorusGeometry(0.15, 0.016, 5, 18), trimMat); ring2.position.y = 0.15; ring2.rotation.x = -Math.PI / 3; tip.add(ring2);
    const prong = new THREE.Mesh(new THREE.ConeGeometry(0.03, 0.22, 4), trimMat); prong.position.set(0.13, 0.25, 0); prong.rotation.z = -0.45; tip.add(prong);
    const prong2 = new THREE.Mesh(new THREE.ConeGeometry(0.03, 0.22, 4), trimMat); prong2.position.set(-0.13, 0.25, 0); prong2.rotation.z = 0.45; tip.add(prong2);
  }
  const gem = new THREE.Mesh(new THREE.OctahedronGeometry(0.06, 0), new THREE.MeshBasicMaterial({ color: famCol })); gem.position.y = 0.19; gem.scale.y = 1.4; tip.add(gem);
  g.add(tip);
  const glow = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex, color: famCol, transparent: true, opacity: 0.5, depthWrite: false, blending: THREE.AdditiveBlending })); glow.scale.set(0.55, 0.55, 1); glow.position.y = 0.76; g.add(glow);
  if (charById(playerCharacterKey()).rarity === 4) {
    const halo = new THREE.Mesh(new THREE.TorusGeometry(0.14, 0.012, 5, 20), new THREE.MeshBasicMaterial({ color: 0xff4d5e, transparent: true, opacity: 0.75 })); halo.position.y = 0.8; halo.rotation.x = Math.PI / 2; g.add(halo);
  }
  g.traverse((c) => { if (c.isMesh) { c.castShadow = false; c.receiveShadow = false; } });
  g.position.set(weaponView.basePos.x, weaponView.basePos.y, weaponView.basePos.z);
  g.rotation.set(weaponView.baseRot.x, weaponView.baseRot.y, weaponView.baseRot.z);
  g.scale.setScalar(0.44);
  viewGroup.add(g);
  weaponView.group = g; weaponView.kick = 0; weaponView.kickVel = 0;
  viewGroup.visible = state === 'playing';
}
function triggerWeaponKick() {
  weaponView.kickVel = 6.2;
  camState.recoilVel += 0.55;
}
function updateWeaponView(dt, moving) {
  if (!weaponView.group) return;
  const show = state === 'playing' && player && player.alive && !rotatingNow();
  viewGroup.visible = show;
  if (!show) return;
  weaponView.kickVel -= weaponView.kick * 95 * dt + weaponView.kickVel * 10 * dt;
  weaponView.kick = Math.max(0, weaponView.kick + weaponView.kickVel * dt * 4.2);
  const kk = Math.min(1.4, weaponView.kick), mv = moving ? 1 : 0;
  const swayX = Math.sin(camState.bobT * 0.5) * 0.012 * mv;
  const swayY = Math.abs(Math.cos(camState.bobT)) * 0.01 * mv;
  const g = weaponView.group, bp = weaponView.basePos, br = weaponView.baseRot;
  // v240 : en visée précise, la baguette se recentre et reste stable (moins de balancement et de recul visuel).
  const aim = state === 'playing' ? (camState.aimBlend || 0) : 0;
  const kMul = 1 - 0.72 * aim, swayMul = 1 - 0.7 * aim;
  const px = lerp(bp.x, 0.0, aim) + (swayX - kk * 0.022) * swayMul;
  const py = lerp(bp.y, -0.25, aim) - swayY + kk * 0.02 * kMul;
  const pz = lerp(bp.z, -0.86, aim) + kk * 0.11 * kMul;
  g.position.set(px, py, pz);
  g.rotation.set(lerp(br.x - kk * 0.36, -0.08, aim), lerp(br.y + kk * 0.06, 0.04, aim), lerp(br.z + kk * 0.1, -0.06, aim));
}

/* Retour visuel : marqueur de touche, arc de direction des dégâts, fil des éliminations. */
function showHitmarker(crit, headshot) {
  const el = dom.hitmarker; if (!el) return;
  if (!isTouchUi()) el.style.transform = `translate(${input.mousePx.x.toFixed(1)}px, ${input.mousePx.y.toFixed(1)}px)`;
  el.classList.remove('show', 'crit', 'head'); void el.offsetWidth; el.classList.add('show'); if (crit) el.classList.add('crit'); if (headshot) el.classList.add('head');
}
/* Refonte session 1 : flèche directionnelle franche quand le joueur reçoit des dégâts (0° = devant, +90° = à droite). */
function showDamageArc(sx, sz, strength = 0) {
  if (!dom.dmgArcs || !player || simQuiet) return;
  const dx = sx - player.x, dz = sz - player.z;
  if (Math.hypot(dx, dz) < 0.2) return;
  const cy = Math.cos(camState.yaw), sy = Math.sin(camState.yaw);
  const fwd = dx * sy + dz * cy, right = -dx * cy + dz * sy;
  const ang = Math.atan2(right, fwd) * 180 / Math.PI;
  const el = document.createElement('div');
  el.className = 'dmg-arc' + (strength >= 9 ? ' big' : '');
  el.style.transform = `rotate(${ang.toFixed(1)}deg)`;
  el.innerHTML = '<i></i>';
  dom.dmgArcs.appendChild(el);
  while (dom.dmgArcs.children.length > 5) dom.dmgArcs.removeChild(dom.dmgArcs.firstChild);
  setTimeout(() => { if (el.parentNode) el.parentNode.removeChild(el); }, 1250);
}
/* Source lisible d'un dégât reçu : bot (nom), brume, piège, chute, pulse, poison. */
function damageSourceLabel(source, kind) {
  if (kind === 'mist') return 'Brume';
  if (kind === 'trap') return 'Piège';
  if (kind === 'pulse') return 'Pulse';
  if (kind === 'fall') return 'Chute';
  if (kind === 'burn') { if (source && !source.isPlayer) return `Brûlure · ${source.name.split(' ')[0]}`; return 'Brûlure'; }
  if (source && !source.isPlayer) return `${source.name.split(' ')[0]} · ${comboOf(source).name}`;
  if (source && source.isPlayer) return 'Vous';
  return kind === 'test' ? 'Test' : 'Dégâts';
}
let _dmgFlashAt = 0, _dmgFlashTimer = 0, _lastDmgTimer = 0;
function flashDamage() {
  const el = dom.damageFlash; if (!el) return;
  const now = performance.now();
  if (now - _dmgFlashAt < 240) return;
  _dmgFlashAt = now;
  el.classList.remove('show'); void el.offsetWidth; el.classList.add('show');
  clearTimeout(_dmgFlashTimer); _dmgFlashTimer = setTimeout(() => el.classList.remove('show'), 430);
}
function showLastDamage() { /* retiré du HUD (refonte session 1) : la source est portée par la flèche et le chiffre flottant */ }
function showDamageNumber(amount, style, label, wx, wz, wy) {
  if (!dom.dmgNumbers || !player) return;
  const val = amount >= 10 ? Math.round(amount) : Math.round(amount * 10) / 10;
  if (!(val > 0)) return;
  const el = document.createElement('div');
  el.className = 'dmg-num ' + (style || '');
  const small = document.createElement('small'); small.textContent = label;
  el.appendChild(small); el.appendChild(document.createTextNode('−' + String(val).replace('.', ',')));
  let x = innerWidth * 0.5, y = innerHeight * 0.58;
  if (wx != null && wz != null) {
    const v = new THREE.Vector3(wx, wy != null ? wy : LEVEL_Y[player.alt] + 1.9, wz).project(camera);
    if (v.z < 1 && v.z > -1) {
      x = clamp((v.x * 0.5 + 0.5) * innerWidth, 70, innerWidth - 70);
      y = clamp((-v.y * 0.5 + 0.5) * innerHeight, 76, innerHeight - 130);
    }
  } else { x += vrand(-72, 72); y += vrand(-12, 24); }
  // Jamais posé sur le viseur : on décale vers le bas si le point est au centre.
  if (Math.abs(x - innerWidth / 2) < 52 && Math.abs(y - innerHeight / 2) < 38) y += 46;
  el.style.left = x.toFixed(0) + 'px'; el.style.top = y.toFixed(0) + 'px';
  dom.dmgNumbers.appendChild(el);
  while (dom.dmgNumbers.children.length > 8) dom.dmgNumbers.removeChild(dom.dmgNumbers.firstChild);
  setTimeout(() => { if (el.parentNode) el.parentNode.removeChild(el); }, 1050);
}
/* v147 : chiffres de dégâts infligés aux ennemis (flottants au-dessus de la cible touchée). */
function showEnemyDamageNumber(amount, crit, wx, wz, wy) {
  if (!dom.dmgNumbers || !player) return;
  const val = amount >= 10 ? Math.round(amount) : Math.round(amount * 10) / 10;
  if (!(val > 0)) return;
  const el = document.createElement('div');
  el.className = 'dmg-num enemy' + (crit ? ' crit precision' : '');
  el.textContent = String(val).replace('.', ',');
  if (crit) { const tag = document.createElement('small'); tag.className = 'crit-tag'; tag.textContent = 'PRÉCISION ×1,75'; el.appendChild(tag); }
  const v = new THREE.Vector3(wx, wy, wz).project(camera);
  if (!(v.z < 1 && v.z > -1)) return;
  const x = clamp((v.x * 0.5 + 0.5) * innerWidth, 40, innerWidth - 40);
  const y = clamp((-v.y * 0.5 + 0.5) * innerHeight, 60, innerHeight - 120);
  el.style.left = x.toFixed(0) + 'px'; el.style.top = y.toFixed(0) + 'px';
  dom.dmgNumbers.appendChild(el);
  while (dom.dmgNumbers.children.length > 10) dom.dmgNumbers.removeChild(dom.dmgNumbers.firstChild);
  setTimeout(() => { if (el.parentNode) el.parentNode.removeChild(el); }, 850);
}
function addKillFeed(source, target, isPlayerKill, kind) {
  return; // HUD allégé (refonte session 1) : plus de fil des éliminations
  if (!dom.killfeed) return;
  let text, cls = '';
  if (source) { text = `${source.name} → ${target.name}`; if (isPlayerKill) cls = 'you'; }
  else text = kind === 'mist' ? `La brume emporte ${target.name}` : kind === 'trap' ? `Piège runique : ${target.name}` : kind === 'pulse' ? `Pulse : ${target.name}` : `${target.name} est éliminé`;
  const row = document.createElement('div'); row.className = 'kf-row ' + cls; row.textContent = text;
  dom.killfeed.appendChild(row);
  while (dom.killfeed.children.length > 4) dom.killfeed.removeChild(dom.killfeed.firstChild);
  setTimeout(() => { row.classList.add('out'); setTimeout(() => { if (row.parentNode) row.parentNode.removeChild(row); }, 450); }, 4200);
}
let _lockHintShown = null;
function updateLockHint() {
  if (!dom.lockHint) return;
  const show = state === 'playing' && !isTouchUi() && !input.locked && !rotatingNow();
  if (show === _lockHintShown) return;
  _lockHintShown = show;
  dom.lockHint.classList.toggle('hidden', !show);
}

/* Orientation : sur téléphone en portrait, le jeu se met en pause et affiche « Tourne ton téléphone ». */
function rotatingNow() { return document.body.classList.contains('rotate-forced'); }
function checkOrientation() {
  const portrait = innerHeight > innerWidth;
  const need = portrait && (isCoarse || FORCE_TOUCH || innerWidth <= 760);
  const was = rotatingNow();
  if (need && !was) {
    document.body.classList.add('rotate-forced');
    if (state === 'playing') { pausedByRotate = true; togglePause(true); }
    clearInput();
  } else if (!need && was) {
    document.body.classList.remove('rotate-forced');
    if (pausedByRotate && state === 'paused') { pausedByRotate = false; togglePause(false); }
    pausedByRotate = false;
  }
}
function applyFov() {
  camera.fov = state === 'menu' ? 60 : profile.settings.fov;
  camera.updateProjectionMatrix();
}

/* =====================================================================
   6. ÉTAT DE PARTIE, MAGES, CRISTAUX & APPARITIONS
   ===================================================================== */
let state = 'menu';
/* Conservé pour la famille visuelle de l'équipement (bâton, portrait) ; le jeu utilise les éléments (e.loadout). */
let selectedSpell = 'lance';
let gameTime = 0, combatants = [], bots = [], player = null;
let projectiles = [], zones = [], clouds = [], orbs = [], pickups = [], mushrooms = [], effects = [];
let simQuiet = false; // simulations (tests/sim.js) : pas de nœuds DOM à chaque dégât
let freezeBots = false; // captures/tests : fige l'IA des bots (mannequins)
let fallingLances = [], beams = [], ultTimers = [], telegraphs = [];
let offerMode = 'normal', offerGuardUntil = 0, armTimer = 0, flashTimer = 0;
let pendingLevelUps = 0, pendingElemChoices = 0, currentOffer = [], killCount = 0, aliveCount = 20, playerRank = 20;
let zombieMinions = [], zombieSummonCount = 0; // pouvoir du skin Nébuleuse mythique (3 petits zombies faibles toutes les 30 s)
let nextEntityId = 1, nextPickupId = 1, crystalSpawnTimer = 0, gameSpeed = 1;
let endStats = null, lastFrame = performance.now(), uiAccum = 0, minimapAccum = 0, lastHudSeconds = -1;
/* Mesure de performance (dev / rapport) : temps par section de frame et i/s réels (rAF). */
const perf = { frames: 0, acc: {}, max: {}, frameMs: 0, fpsFrames: 0, last: 0 };
function perfAdd(k, ms) { perf.acc[k] = (perf.acc[k] || 0) + ms; if (perf.max[k] === undefined || ms > perf.max[k]) perf.max[k] = ms; }
function perfReset() { perf.frames = 0; perf.acc = {}; perf.max = {}; perf.frameMs = 0; perf.fpsFrames = 0; perf.last = 0; return true; }
function perfReport() {
  const n = Math.max(1, perf.frames), fn = Math.max(1, perf.fpsFrames);
  const sections = {};
  for (const k in perf.acc) sections[k] = { avg: +(perf.acc[k] / n).toFixed(3), max: +(perf.max[k] || 0).toFixed(2) };
  return { frames: perf.frames, avgFrameMs: +(perf.frameMs / fn).toFixed(2), fps: +(1000 / Math.max(0.001, perf.frameMs / fn)).toFixed(1), sections };
}
const mist = { phase: 0, current: MIST_SEQ[0], from: MIST_SEQ[0], to: MIST_SEQ[0], t: 1, dur: 8, nextShrinkAt: MIST_INTERVAL, firstWarned: false };
const pulse = { timer: 9, warn: false, warnT: 0, count: 0 };
const PLAYER_BASE_HP = 130;
/* v148 : jeu rapide — ennemis bien moins résistants (520 → 80 PV de base) pour des éliminations en quelques tirs. */
const BOT_BASE_HP = 80;
/* PV des bots par tier : progression douce pour que même la Légende tombe vite avec les talents. */
const BOT_TIER_HP = { novice: 1.0, adepte: 1.1, champion: 1.35, legende: 1.55 }; // session 3 : sommet plus résistant, champion annoncé
const BOT_CAST_MULT = { novice: 2.6, adepte: 2.5, champion: 2.35, legende: 2.05 };
// Les duels entre bots restent moins létaux que contre le joueur, mais avec les PV réduits (v148)
// les combats entre bots se terminent aussi plus vite.
const BOT_VS_BOT = 0.47; // bots↔bots : réglé par simulation (vivants ≈ 14 à 2 min, ≈ 8 à 4 min)
// v148 : ennemis fragiles mais dangereux — les dégâts des bots sur le joueur remontent (0,28 → 1,35)
// pour que la partie reste disputée sans redonner de PV aux ennemis.
const BOT_TO_PLAYER = 1.35;
// Les bots lancent leurs ultimes moins souvent que le joueur : leurs ultimes restent une menace
// (dégâts et effets complets), mais l'ultime du joueur reste un avantage décisif.
const BOT_ULT_CD_MULT = 1.6;
const CRYSTAL_TARGET = [40, 32, 18];
/* v252 r2 : cristaux d'XP petits, colorés et lisibles — gemme compacte, discrète lueur colorée et fin anneau au sol, sans faisceau. */
const CRYSTAL_COLORS = [0x1fd3ff, 0x4f8dff, 0xffb02e];
const CRYSTAL_MATS = CRYSTAL_COLORS.map((c) => new THREE.MeshLambertMaterial({ color: c, emissive: c, emissiveIntensity: 0.3, flatShading: true }));
const CRYSTAL_GEO = new THREE.OctahedronGeometry(0.34, 0);
const CRYSTAL_HALO_GEO = new THREE.SphereGeometry(0.46, 8, 6);
const CRYSTAL_RING_GEO = new THREE.RingGeometry(0.4, 0.54, 22); CRYSTAL_RING_GEO.rotateX(-Math.PI / 2);
const CRYSTAL_HALO_MATS = CRYSTAL_COLORS.map((c) => new THREE.MeshBasicMaterial({ color: c, transparent: true, opacity: 0.18, depthWrite: false, blending: THREE.AdditiveBlending }));
const CRYSTAL_RING_MATS = CRYSTAL_COLORS.map((c) => new THREE.MeshBasicMaterial({ color: c, transparent: true, opacity: 0.6, depthWrite: false, side: THREE.DoubleSide }));
markShared(CRYSTAL_GEO, ...CRYSTAL_MATS, CRYSTAL_HALO_GEO, CRYSTAL_RING_GEO, ...CRYSTAL_HALO_MATS, ...CRYSTAL_RING_MATS);
/* Cristaux rendus en InstancedMesh (un jeu par altitude) : 3 appels de rendu au lieu d'un par cristal. */
const PICKUP_CAP = 160; // 40 cristaux fixes + traînées + 19 bots × 4 cristaux de mort
const pickupInstances = CRYSTAL_COLORS.map((c, alt) => {
  const im = new THREE.InstancedMesh(CRYSTAL_GEO, CRYSTAL_MATS[alt], PICKUP_CAP);
  im.count = 0; im.frustumCulled = false; im.castShadow = false; im.receiveShadow = false;
  pickupsGroup.add(im);
  return im;
});
const haloInstances = CRYSTAL_COLORS.map((c, alt) => {
  const im = new THREE.InstancedMesh(CRYSTAL_HALO_GEO, CRYSTAL_HALO_MATS[alt], PICKUP_CAP);
  im.count = 0; im.frustumCulled = false; im.castShadow = false; im.receiveShadow = false; im.renderOrder = 1;
  pickupsGroup.add(im);
  return im;
});
const ringInstances = CRYSTAL_COLORS.map((c, alt) => {
  const im = new THREE.InstancedMesh(CRYSTAL_RING_GEO, CRYSTAL_RING_MATS[alt], PICKUP_CAP);
  im.count = 0; im.frustumCulled = false; im.castShadow = false; im.receiveShadow = false; im.renderOrder = 1;
  pickupsGroup.add(im);
  return im;
});
const _pkM = new THREE.Matrix4(), _pkQ = new THREE.Quaternion(), _pkE = new THREE.Euler(), _pkP = new THREE.Vector3(), _pkS = new THREE.Vector3();
function syncPickupInstances() {
  const counts = [0, 0, 0];
  for (const p of pickups) {
    // v266 : les cristaux des étages cachés (au-dessus du joueur) ne sont pas dessinés.
    const alt = p.alt; if (alt < 0 || alt > 2 || altAbovePlayer(alt)) continue;
    const idx = counts[alt]; if (idx >= PICKUP_CAP) continue; counts[alt]++;
    const bob = Math.sin(p.phase) * 0.07;
    _pkE.set(0, p.rot || 0, 0); _pkQ.setFromEuler(_pkE);
    _pkP.set(p.x, p.baseY + bob, p.z);
    _pkS.set(p.size, p.size * 1.5, p.size);
    _pkM.compose(_pkP, _pkQ, _pkS);
    pickupInstances[alt].setMatrixAt(idx, _pkM);
    // Petite lueur colorée autour de la gemme : le cristal reste coloré et lisible.
    _pkQ.identity();
    _pkS.setScalar((p.trailKey ? 1.05 : 0.95) * (0.94 + 0.06 * Math.sin(p.phase * 1.7)));
    _pkP.set(p.x, p.baseY + bob, p.z);
    _pkM.compose(_pkP, _pkQ, _pkS);
    haloInstances[alt].setMatrixAt(idx, _pkM);
    // Fin anneau coloré au sol : repère le cristal de loin, sans faisceau.
    _pkS.setScalar((p.trailKey ? 0.95 : 0.85) * (0.96 + 0.05 * Math.sin(p.phase * 1.4)));
    _pkP.set(p.x, p.baseY - 0.65, p.z);
    _pkM.compose(_pkP, _pkQ, _pkS);
    ringInstances[alt].setMatrixAt(idx, _pkM);
  }
  for (let alt = 0; alt < 3; alt++) {
    for (const arr of [pickupInstances, haloInstances, ringInstances]) { const im = arr[alt]; im.count = counts[alt]; im.instanceMatrix.needsUpdate = true; }
  }
}

const levelFactor = (e) => 1 + 0.12 * (e.level - 1);
const powerScale = (e) => levelFactor(e) * (e.isPlayer ? 1 : ALT_MULT[e.alt]);
// Ralentissement : slowMul est la vitesse résiduelle (0,65 = −35 % pour l'implosion de Gravité du joueur, 0,70 = −30 % pour ses brumes, 0,85 = −15 % sinon).
function slowEntity(t, dur, mul) { if (dur >= t.slowTime || mul < t.slowMul) { t.slowTime = Math.max(t.slowTime, dur); t.slowMul = mul; } }
const moveSpeedOf = (e) => (e.freeze > 0 ? 0 : (e.isPlayer ? 10.2 : TIERS[e.tier].speed) * V250.moveScale * (1 + Math.min(SPEED_CAP, e.b.speedPct + (e.charDef?.speedPct || 0)) + (e.relicT > 0 ? RELIC.buffSpeed : 0) + (e.isPlayer && (e.shrineHasteT || 0) > 0 ? 0.20 : 0)) * (e.slowTime > 0 ? (e.slowMul || 0.85) : 1) * (e.onRamp ? 0.86 : 1));
/* Refonte session 1 : cadence = recharge de la combinaison équipée (réduite par la recharge, multipliée pour les bots). */
const spellCooldownOf = (e) => botComboOf(e).cd;
const getCastInterval = (e) => spellCooldownOf(e) * Math.max(0.35, 1 - playerFocusOf(e)) * (e.isPlayer ? 1 : BOT_CAST_MULT[e.tier] * difficultyConfig().botCastMult) / (e.frenzyTime > 0 ? 1 + clamp(e.b.frenzyPct, 0, FRENZY_CAP) : 1);
const getDashMax = (e) => Math.max(1.3, 3.6 * (1 - playerFocusOf(e)) * (1 - clamp(e.b.dashCdRed, 0, 0.5)) * (1 - (e.isPlayer ? (e.charDef?.dashCdRed || 0) : 0)));
/* v147 : aimantation du joueur portée à 5,4 m (les cristaux visés par le marqueur à ~5 m sont attirés). */
const pickupRadiusOf = (e) => (e.isPlayer ? 5.4 : 2.25) * (1 + (e.b.magnetPct || 0));
const getEntityById = (id) => combatants.find((c) => c.id === id) || null;
const healCapOf = (e) => Math.max(HEAL_CAP_MIN, e.maxHp * HEAL_CAP_PCT);
function healFromTalent(e, amount) {
  if (!e || !e.alive || amount <= 0) return 0;
  const left = Math.max(0, healCapOf(e) - (e.healWindowUsed || 0));
  const healed = Math.min(amount, left, e.maxHp - e.hp);
  if (healed > 0) { e.hp += healed; e.healWindowUsed = (e.healWindowUsed || 0) + healed; }
  return healed;
}
function addTempShield(e, amount, time) {
  if (!e || !e.alive || amount <= 0) return;
  e.tempShield = (e.tempShieldT > 0 ? (e.tempShield || 0) : 0) + amount;
  e.tempShieldT = Math.max(e.tempShieldT || 0, time);
  e.shield = (e.shield || 0) + amount;
}
function enemiesOf(e, maxDist) {
  const out = [];
  for (const t of combatants) {
    if (!t.alive || t === e || t.alt !== e.alt) continue;
    const d = dist2d(e.x, e.z, t.x, t.z);
    if (d <= maxDist) out.push({ t, d });
  }
  return out;
}

function makeUpState() {
  return { doubleTip: 0, crystalReturn: 0, perforation: 0, shardsRank: 0, ricochet: 0, sharpPct: 0, potencyPct: 0, areaPct: 0, cloudTimeBonus: 0, contagion: 0, mushrooms: 0, leechPct: 0, weakenPct: 0, widePct: 0, twin: 0, twinDmgPct: 0, satellites: 0, satDmg: 0, repulse: 0, repulsePct: 0, orbMagnet: 0, soulHeal: 0, critMassPct: 0 };
}
function makeBonusState() {
  return { poisonChance: 0, shieldCap: 0, shieldRechargeTime: 8, shieldInit: false, dashCdRed: 0, dashSpeedPct: 0, dashMaxCharges: 1, regen: 0, magnetPct: 0, speedPct: 0, crit: 0, critMult: 1.75, frenzyPct: 0, armor: 0, focusPct: 0, lootPct: 0, lootDropChance: 0 };
}
/* Recalcule tous les effets dérivés de l’arbre à partir des rangs pris (joueur et bots). */
function refreshSpellDerived(e) {
  const r = (k) => e.upCount[k] || 0;
  const u = e.up;
  u.doubleTip = r('doubleTip');
  u.crystalReturn = r('crystalReturn') ? 1 : 0;
  u.perforation = r('perforation');
  u.shardsRank = r('shards');
  u.ricochet = r('ricochet');
  u.sharpPct = 0.12 * r('sharp');
  u.potencyPct = 0.4 * r('voracious');
  u.areaPct = 0.35 * r('thickMist');
  u.cloudTimeBonus = 2 * r('thickMist');
  u.contagion = r('contagion');
  u.mushrooms = r('mushrooms');
  u.leechPct = 0.08 * r('vampiric');
  u.weakenPct = r('toxicVeil') ? 0.15 : 0;
  u.widePct = 0.4 * r('deepWell');
  u.twin = r('twinOrb');
  u.twinDmgPct = r('twinOrb') ? -0.2 : 0;
  u.satellites = r('satellites') ? 1 + r('satellites') : 0;
  u.satDmg = 9;
  u.repulse = r('reverseGravity') ? 1 : 0;
  u.repulsePct = 0.35;
  // v148 : aimant d’âmes réduit (2,5 m / 3 m au lieu de 9 m / 12 m) pour que Gravité ne prenne pas
  // une avance d’XP excessive sur Lance et Spores.
  u.orbMagnet = r('soulMagnet') ? 2 + 0.5 * r('soulMagnet') : 0;
  u.soulHeal = r('soulMagnet') >= 2 ? 0.05 : 0;
  u.critMassPct = 0.15 * r('critMass');
}

/* Géométries partagées des mages : un seul exemplaire en mémoire, fusionnées par mage en 2 maillages (corps + bâton).
   Réduit fortement les appels de rendu et les ressources GPU (les 19 bots passent de ~23 maillages chacun à 5). */
const ACTOR_GEO = {
  robe: markShared(new THREE.ConeGeometry(0.82, 1.85, 6)),
  belt: markShared(new THREE.CylinderGeometry(0.36, 0.44, 0.34, 6)),
  chestTrim: markShared(new THREE.ConeGeometry(0.66, 0.7, 6)),
  armorPlate: markShared(new THREE.BoxGeometry(0.74, 0.62, 0.2)),
  mask: markShared(new THREE.BoxGeometry(0.46, 0.12, 0.16)),
  hatBrim: markShared(new THREE.CylinderGeometry(0.68, 0.7, 0.1, 8)),
  hatCone: markShared(new THREE.ConeGeometry(0.5, 1.08, 6)),
  hatRing: markShared(new THREE.TorusGeometry(0.42, 0.06, 5, 12)),
  crownBase: markShared(new THREE.CylinderGeometry(0.44, 0.46, 0.16, 8)),
  crownSpike: markShared(new THREE.ConeGeometry(0.09, 0.28, 4)),
  staffShaft: markShared(new THREE.CylinderGeometry(0.055, 0.08, 2.5, 5)),
  staffRing: markShared(new THREE.TorusGeometry(0.22, 0.05, 5, 12)),
  staffCone: markShared(new THREE.ConeGeometry(0.07, 0.36, 4)),
  orb: markShared(new THREE.OctahedronGeometry(0.25, 0)),
  bubble: markShared(new THREE.IcosahedronGeometry(1.22, 1)),
  // Vague 243 : bloc de glace, croûte au sol et pointes pour l'ennemi figé (Pluie de Givre / Éclats de glace).
  iceShell: markShared(new THREE.CylinderGeometry(0.98, 1.18, 3.0, 6)),
  iceCrust: markShared(new THREE.CircleGeometry(1.26, 20)),
  iceSpike: markShared(new THREE.ConeGeometry(0.15, 0.8, 4)),
  decalDisc: markShared(new THREE.CircleGeometry(1, 22))
};
const ACTOR_LIT_MAT = markShared(new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true }));
const _basicMatCache = new Map();
function sharedBasicMat(color, opts = {}) {
  const key = color + '|' + JSON.stringify(opts);
  if (!_basicMatCache.has(key)) _basicMatCache.set(key, markShared(new THREE.MeshBasicMaterial({ color, ...opts })));
  return _basicMatCache.get(key);
}
const _spriteMatCache = new Map();
function sharedSpriteMat(color, opacity = 0.5) {
  const key = color + '|' + opacity;
  if (!_spriteMatCache.has(key)) _spriteMatCache.set(key, markShared(new THREE.SpriteMaterial({ map: glowTex, color, transparent: true, opacity, depthWrite: false, blending: THREE.AdditiveBlending })));
  return _spriteMatCache.get(key);
}
const _partM = new THREE.Matrix4(), _partQ = new THREE.Quaternion(), _partE = new THREE.Euler(), _partV = new THREE.Vector3(), _partS = new THREE.Vector3();
function mergeActorParts(parts) {
  let total = 0;
  const prepared = [];
  for (const p of parts) {
    const g = p.geo.index ? p.geo.toNonIndexed() : p.geo.clone();
    _partE.set(p.rx || 0, p.ry || 0, p.rz || 0);
    _partQ.setFromEuler(_partE);
    _partM.compose(_partV.set(p.x || 0, p.y || 0, p.z || 0), _partQ, _partS.set(p.sx ?? 1, p.sy ?? 1, p.sz ?? 1));
    g.applyMatrix4(_partM);
    const pos = g.getAttribute('position'), nor = g.getAttribute('normal');
    if (pos && pos.count) { prepared.push({ pos, nor, col: p.col }); total += pos.count; }
    g.dispose();
  }
  const posArr = new Float32Array(total * 3), norArr = new Float32Array(total * 3), colArr = new Float32Array(total * 3);
  let off = 0;
  for (const p of prepared) {
    posArr.set(p.pos.array, off * 3);
    if (p.nor) norArr.set(p.nor.array, off * 3);
    const r = p.col.r, gg = p.col.g, b = p.col.b;
    for (let i = 0; i < p.pos.count; i++) { const j = (off + i) * 3; colArr[j] = r; colArr[j + 1] = gg; colArr[j + 2] = b; }
    off += p.pos.count;
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(posArr, 3));
  geo.setAttribute('normal', new THREE.BufferAttribute(norArr, 3));
  geo.setAttribute('color', new THREE.BufferAttribute(colArr, 3));
  geo.computeBoundingSphere();
  return geo;
}
function _tint(hex, mul = 1, addHex = null, addK = 0) {
  const c = new THREE.Color(hex);
  c.r *= mul; c.g *= mul; c.b *= mul;
  if (addHex != null && addK) { const e = new THREE.Color(addHex); c.r += e.r * addK; c.g += e.g * addK; c.b += e.b * addK; }
  return c;
}
/* v258 : le personnage est SON skin du Drive (images skin-<nom>.png / vues), sans aucun équipement par-dessus.
   Les 4 vues avant/droite/arrière/gauche sont posées en plans croisés : on voit le bon côté quand il se tourne. */
const SKIN_SPRITE = { y: 1.72, s: 3.35 };
const driveTexCache = new Map();
function driveTex(path) {
  const hit = driveTexCache.get(path);
  if (hit) return hit;
  const tex = new THREE.TextureLoader().load(path);
  if (THREE.SRGBColorSpace) tex.colorSpace = THREE.SRGBColorSpace;
  try { tex.anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy()); } catch { /* avant création du moteur */ }
  driveTexCache.set(path, tex);
  return tex;
}
/* Texture en cours de chargement : on renvoie tout de suite la texture (Three la complète dès réception). */
function driveTexPeek(path) { return driveTex(path); }
const PAPER_DOLL_GEO = markShared(new THREE.PlaneGeometry(1, 1));
function botSkinKeyFor(e) { if (e && e.charKey && CHAR_MAP[e.charKey]) return e.charKey; const pool = botSkinPool(); return pool[Math.abs(((e && e.id) || 1) * 7 + 3) % pool.length].key; }
function driveRealLook(e) {
  const key = e.isPlayer ? playerCharacterKey() : botSkinKeyFor(e);
  return { key, skinPath: skinCutPath(key, 'avant') };
}
/* v259 : UN SEUL personnage en partie. Un sprite (jamais 4 planches empilées) dont la texture change
   selon la direction : avant (face caméra), droite, arrière, gauche. Net, détouré (alpha), ombre au sol séparée. */
const SKIN_VIEWS_4 = ['avant', 'droite', 'arriere', 'gauche'];
function skinViewForRel(rel) {
  let q = Math.round(rel / (Math.PI / 2)) % 4; if (q < 0) q += 4;
  return SKIN_VIEWS_4[q];
}
function buildRealSkinDoll(e, look) {
  const group = new THREE.Group(); group.name = 'skin-sprite';
  const firstPath = skinCutPath(look.key, 'avant');
  const mat = new THREE.SpriteMaterial({ map: driveTex(firstPath), transparent: true, alphaTest: 0.16, depthWrite: false, toneMapped: false });
  const spr = new THREE.Sprite(mat);
  spr.scale.set(SKIN_SPRITE.s, SKIN_SPRITE.s, 1); spr.position.set(0, SKIN_SPRITE.y, 0); spr.center.set(0.5, 0.5); spr.renderOrder = 2;
  spr.userData.realArt = { kind: 'skin', key: look.key, view: 'avant', path: firstPath };
  group.add(spr);
  return { group, mats: [mat], sprite: spr, skinFirst: spr, view: 'avant', key: look.key };
}
function createMageVisual(e) {
  const isPlayer = e.isPlayer;
  const tier = TIERS[e.tier] || TIERS.novice;
  const domKey = isPlayer ? null : dominantElemOf(e);
  const domHex = domKey ? ELEMENTS[domKey].hex : 0xffd27a;
  const g = new THREE.Group();
  const body = new THREE.Group(); g.add(body);
  const look = driveRealLook(e);
  const doll = buildRealSkinDoll(e, look);
  body.add(doll.group);
  // Objets factices (compatibilité des animations et de l'API) : plus d'arme, plus d'armure, plus de chapeau.
  const staff = new THREE.Group(); staff.visible = false; body.add(staff);
  const staffMesh = new THREE.Mesh(GEO.box, new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0 })); staff.add(staffMesh);
  const orb = new THREE.Mesh(GEO.octa, new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0 })); orb.visible = false; body.add(orb);
  const orbBase = new THREE.Vector3(1, 1, 1);
  const orbGlow = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex, color: 0x8ff4ff, transparent: true, opacity: 0, depthWrite: false })); orbGlow.visible = false; body.add(orbGlow);
  const underAura = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex, color: isPlayer ? 0x8ff4ff : 0xffd27a, transparent: true, opacity: 0, depthWrite: false, depthTest: false, blending: THREE.AdditiveBlending }));
  underAura.position.set(0, 1.42, 0); underAura.scale.set(3.4, 3.0, 1); underAura.renderOrder = 6; underAura.visible = false; body.add(underAura);
  const ringCol = isPlayer ? 0x7af4ff : domHex;
  const ringMat = sharedBasicMat(ringCol, { transparent: true, opacity: isPlayer ? 0.8 : 0.36, side: THREE.DoubleSide, depthWrite: false });
  const groundRing = addMesh(g, GEO.ringUnit, ringMat, 0, 0.06, 0, isPlayer ? 1.22 : 0.95, isPlayer ? 1.22 : 0.95, 1);
  groundRing.rotation.x = -Math.PI / 2; groundRing.castShadow = false; groundRing.receiveShadow = false;
  const bubble = addMesh(g, ACTOR_GEO.bubble, new THREE.MeshBasicMaterial({ color: 0x7de9ff, transparent: true, opacity: 0.24, wireframe: true, depthWrite: false }), 0, 1.3, 0);
  bubble.visible = false; bubble.castShadow = false;
  let iceBlock = null, iceCrackMat = null;
  if (!isPlayer) {
    iceBlock = new THREE.Group(); iceBlock.visible = false;
    const iceMat = new THREE.MeshBasicMaterial({ color: 0xaeeaff, transparent: true, opacity: 0.30, depthWrite: false });
    const shell = new THREE.Mesh(ACTOR_GEO.iceShell, iceMat); shell.position.y = 1.55; iceBlock.add(shell);
    iceCrackMat = new THREE.MeshBasicMaterial({ color: 0x1d5688, transparent: true, opacity: 0.85, depthWrite: false });
    const crustMat = new THREE.MeshBasicMaterial({ color: 0xcff6ff, transparent: true, opacity: 0.55, depthWrite: false });
    const crust = new THREE.Mesh(ACTOR_GEO.iceCrust, crustMat); crust.rotation.x = -Math.PI / 2; crust.position.y = 0.085; iceBlock.add(crust);
    for (let i = 0; i < 6; i++) {
      const a = i / 6 * TAU + 0.25, spk = new THREE.Mesh(ACTOR_GEO.iceSpike, crustMat);
      spk.position.set(Math.sin(a) * 1.22, 0.34, Math.cos(a) * 1.22); spk.rotation.set(Math.cos(a) * 0.55, 0, -Math.sin(a) * 0.55); spk.scale.setScalar(0.75 + (i % 2) * 0.35); iceBlock.add(spk);
    }
    g.add(iceBlock);
  }
  const driveArt = {
    skinSpr: doll.skinFirst,
    art: { mode: 'skin-png', skin: look.skinPath, skinKey: look.key, skinFam: look.key, armor: null, weapon: null, hat: null, pieces: ['skin-drive-4-vues'], elemGroup: domKey || 'cosmos', family: look.key, rarity: isPlayer ? charById(look.key).rarity : 0 }
  };
  const bodyMats = doll.mats.slice();
  g.userData = { body, bodyMesh: null, clothMesh: null, armorMesh: null, skinMesh: null, staff, staffMesh, orb, orbGlow, orbBase, groundRing, bubble, bodyMat: bodyMats[0], bodyMats, paperDoll: doll.group, skinSprite: doll.sprite, skinView: 'avant', skinKey: look.key, iceBlock, iceCrackMat, underAura, driveArt, elemGroup: look.key, family: look.key };
  g.scale.setScalar(1.12);
  actorsGroup.add(g);
  const blob = new THREE.Mesh(new THREE.CircleGeometry(0.9, 20), new THREE.MeshBasicMaterial({ color: 0x06030f, transparent: true, opacity: 0.46, depthWrite: false }));
  blob.rotation.x = -Math.PI / 2; blob.position.set(e.x, LEVEL_Y[e.alt] + 0.085, e.z); blob.renderOrder = 1; blob.castShadow = false;
  actorsGroup.add(blob); e.blobShadow = blob;
  e.mesh = g; e.visual = g.userData; e.colorCss = isPlayer ? '#8ff5ff' : (domKey ? ELEMENTS[domKey].css : tier.css);
  g.userData.dom = domKey;
}

function createCombatantBase(id, name, isPlayer, spell, tierKey) {
  return {
    id, name, isPlayer, spell, tier: tierKey, level: 0, alt: 0, x: 0, z: 0, y: 0, aimX: 0, aimZ: 0, facing: 0,
    // Vague 242 : niveau 0 au départ, aucun élément imposé ; les choix arrivent aux niveaux 1, 4 et 7.
    loadout: [], comboKey: 'base', pw: {}, pwState: { echoN: 0 }, dot: null, freeze: 0, freezeImmune: 0, blind: 0, powerCd: 0, ultUnlocked: false,
    alive: true, radius: 0.8, hp: 100, maxHp: 100, xp: 0, kills: 0,
    fireTimer: 0, dashCd: 0, dashCdMax: 3.6, dashCharges: 1, dashT: 0, dashDirX: 0, dashDirZ: -1, dashSpeed: 0, invuln: 0, portalCd: 0, trapCd: 0,
    shield: 0, shieldRecharge: 0, shieldDelay: 0, noDamageT: 0,
    poisonStacks: 0, poisonTime: 0, poisonTick: 0, poisonSrc: null, poisonDps: 0, poisonLeech: 0, slowTime: 0, slowMul: 0.85,
    flash: 0, fallDrop: 0, onRamp: null, regenAcc: 0, lastHitBy: null, lastHitT: -99,
    upCount: {}, up: makeUpState(), b: makeBonusState(), bonusStacks: {}, frenzyTime: 0, pendingLevelUps: 0, satHits: new Map(), satMeshes: [],
    ult: null, ultCd: 0, ultActiveT: 0, secondWind: false, secondWindUsed: false, healWindowT: 0, healWindowUsed: 0, levelTimes: {},
    airY: 0, jumpV: 0, grounded: true, maxAltReached: 0, reactT: 0,
    bonusDmgPct: 0, bonusHpPct: 0, closeDmgPct: 0, poisonBonusPct: 0, bonusProjSpeedPct: 0,
    mesh: null, visual: null, colorCss: '#ffffff', ai: null, np: null
  };
}

function recalcMaxHp(e, healFrac = 0) {
  const old = e.maxHp;
  const base = e.isPlayer ? PLAYER_BASE_HP * (1 + (e.charDef?.hpPct || 0) + (e.bonusHpPct || 0)) : BOT_BASE_HP * (BOT_TIER_HP[e.tier] || 1) * difficultyConfig().botHpMult;
  e.maxHp = Math.round(base * powerScale(e));
  if (e.alive) {
    e.hp = clamp(e.hp + Math.max(0, e.maxHp - old) + healFrac * e.maxHp, 1, e.maxHp);
  }
}

/* Vague 245 : point de départ varié — anneau des jardins (r 47–59 m), zone dégagée de 3 m, loin des obstacles et des traînées de cristaux. */
function pickPlayerSpawn() {
  if (mapActive) return mapPickPlayerSpawn();
  buildTrailPoints();
  for (let i = 0; i < 160; i++) {
    const a = grandom() * TAU, r = rand(47, 59);
    const x = Math.cos(a) * r, z = Math.sin(a) * r;
    if (pointBlockedForPickup(0, x, z, 1.4)) continue;
    let clear = true;
    for (let k = 0; k < 8; k++) {
      const aa = (k / 8) * TAU, qx = x + Math.cos(aa) * 3.0, qz = z + Math.sin(aa) * 3.0;
      if (Math.hypot(qx, qz) > 67 || pointBlockedForPickup(0, qx, qz, 0.4)) { clear = false; break; }
    }
    if (!clear) continue;
    for (const o of OBSTACLES[0]) if (dist2d(x, z, o.x, o.z) < o.r + 3.2) { clear = false; break; }
    if (!clear) continue;
    if (trailPoints.some((tp) => tp.alt === 0 && dist2d(tp.x, tp.z, x, z) < 9)) continue;
    return { x, z };
  }
  return { x: PLAYER_START.x, z: PLAYER_START.z };
}
function findSpawnPoint(alt, { avoidPlayer = false, minR, maxR } = {}) {
  if (mapActive) return mapFindSpawn(alt, avoidPlayer);
  // Spawns à au moins ~4,5 m du bord extérieur de l'étage, 5,5 m de tout autre bot, 9 m du joueur et hors obstacles.
  const lo = alt === 0 ? 46.5 : alt === 1 ? 28.2 : 13.5;
  const hi = alt === 0 ? 67.5 : alt === 1 ? 38.8 : 21.8;
  for (let tries = 0; tries < 420; tries++) {
    const a = grandom() * TAU;
    const r = rand(minR ?? lo, maxR ?? Math.max(lo + 0.2, hi));
    const x = Math.cos(a) * r, z = Math.sin(a) * r;
    if (avoidPlayer && dist2d(x, z, playerSpawn.x, playerSpawn.z) < 9) continue;
    let ok = true;
    for (const b of bots) if (b.alt === alt && dist2d(x, z, b.x, b.z) < 5.5) { ok = false; break; }
    if (!ok) continue;
    for (const o of OBSTACLES[alt]) if (dist2d(x, z, o.x, o.z) < o.r + 1.4) { ok = false; break; }
    if (!ok) continue;
    for (const p of PORTALS) {
      if (p.alt === alt && dist2d(x, z, p.x, p.z) < 3.6) { ok = false; break; }
      if (p.toAlt === alt && dist2d(x, z, p.tx, p.tz) < 2.6) { ok = false; break; }
    }
    if (!ok) continue;
    for (const t of TRAPS) if (alt === 1 && dist2d(x, z, t.x, t.z) < t.r + 1.8) { ok = false; break; }
    if (!ok) continue;
    for (const rp of RAMPS) {
      if (rp.from !== alt && rp.to !== alt) continue;
      const s = ((x - rp.bx) * rp.hx + (z - rp.bz) * rp.hz) / rp.len;
      const lat = Math.abs((x - rp.bx) * rp.hz - (z - rp.bz) * rp.hx);
      if (s > -0.08 && s < 1.08 && lat < rp.w / 2 + 1.6) { ok = false; break; }
    }
    if (ok) return { x, z };
  }
  // Repli déterministe (19 bots au même étage) : balayage d'anneaux, espacement réduit à 3,8 m.
  for (let ring = 0; ring < 4; ring++) {
    const rr2 = lo + (hi - lo) * (0.08 + ring * 0.28);
    const n = Math.max(12, Math.round((TAU * rr2) / 7.5));
    for (let k = 0; k < n; k++) {
      const a = (k / n) * TAU + ring * 0.37 + alt * 0.7;
      const x = Math.cos(a) * rr2, z = Math.sin(a) * rr2;
      let ok = true;
      if (avoidPlayer && dist2d(x, z, playerSpawn.x, playerSpawn.z) < 6.5) ok = false;
      if (ok) for (const b of bots) if (b.alt === alt && dist2d(x, z, b.x, b.z) < 3.8) { ok = false; break; }
      if (ok) for (const o of OBSTACLES[alt]) if (dist2d(x, z, o.x, o.z) < o.r + 1.1) { ok = false; break; }
      if (ok) for (const p of PORTALS) {
        if (p.alt === alt && dist2d(x, z, p.x, p.z) < 3.0) { ok = false; break; }
        if (p.toAlt === alt && dist2d(x, z, p.tx, p.tz) < 2.4) { ok = false; break; }
      }
      if (ok) return { x, z };
    }
  }
  return { x: Math.cos(alt * 2.1) * ((lo + hi) / 2), z: Math.sin(alt * 2.1) * ((lo + hi) / 2) };
}

function createPlayerEntity(spellKey) {
  const p = createCombatantBase(nextEntityId++, 'Vous', true, spellKey, 'joueur');
  p.level = 0; p.alt = 0; p.x = playerSpawn.x; p.z = playerSpawn.z; p.y = LEVEL_Y[0];
  p.aimX = p.x; p.aimZ = p.z - 12; p.facing = Math.PI;
  p.loadout = []; p.comboKey = 'base'; // niveau 0 : aucun élément, attaque de base seulement
  // Refonte session 2 : 3e emplacement (débloqué par le choix du niveau 7), relique temporaire, bouclier temporaire du coffre.
  p.slot3Unlocked = false; p.selectedSlot3 = false; p.relicT = 0; p.tempShield = 0; p.tempShieldT = 0; p.launchT = 0;
  p.shrineFuryT = 0; p.shrineHasteT = 0;
  p.fireTimer = 0; p.dashCharges = 1; p.dashCdMax = 3.6;
  p.bonusDmgPct = 0; p.bonusHpPct = 0; p.closeDmgPct = 0; p.poisonBonusPct = 0; p.bonusProjSpeedPct = 0;
  // Personnage choisi dans le menu : bonus passif + pouvoirs actifs (rareté = puissance). Aucun équipement.
  p.charKey = playerCharacterKey(); p.charDef = computeCharBonuses(p.charKey);
  p.charPowers = (CHAR_MAP[p.charKey].powers || []).map((pw) => ({ ...pw, left: 0, wasReady: true }));
  p.zombieT = 0; p.zombieActive = p.charKey === 'faucheur'; p.zombieSummons = 0;
  refreshSpellDerived(p);
  p.dashCdMax = getDashMax(p); p.dashCharges = p.b.dashMaxCharges || 1;
  if (p.charDef.shieldCap > 0) { p.b.shieldCap += p.charDef.shieldCap; p.b.shieldRechargeTime = 8; p.shield = p.b.shieldCap; }
  recalcMaxHp(p, 0); p.hp = p.maxHp;
  p.invuln = 1.2; // grâce de spawn : les bots n'agressent pas le joueur pendant SPAWN_GRACE (15 s)
  createMageVisual(p);
  p.mesh.position.set(p.x, p.y, p.z);
  p.mesh.visible = true; // vue du dessus : le personnage est visible en entier
  if (p.blobShadow) p.blobShadow.visible = true;
  p.airY = 0; p.jumpV = 0; p.grounded = true;
  return p;
}

let botSpawnCounter = 0;
function botIntentForSlot(slot) { const k = ((slot % 19) + 19) % 19; return k < 5 ? 'summit' : k < 12 ? 'terrace' : 'garden'; }

function addNameplate(e) {
  const tier = TIERS[e.tier] || TIERS.novice;
  const root = document.createElement('div'); root.className = 'nameplate';
  const name = document.createElement('div'); name.className = 'np-name'; name.style.color = tier.css;
  const domEl = dominantElemOf(e);
  const elem = document.createElement('span'); elem.className = 'np-elem ' + (domEl ? 'np-elem-' + domEl : 'np-elem-none'); elem.style.color = domEl ? ELEMENTS[domEl].css : '#ffe2b0';
  elem.innerHTML = domEl ? ELEMENT_ICON_SVG[domEl] : '<svg viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M12 3l6 9-6 9-6-9z"/></svg>';
  name.appendChild(elem);
  const lvl = document.createElement('span'); lvl.className = 'np-level'; lvl.textContent = `Nv ${e.level}`;
  root.dataset.entityId = String(e.id);
  name.appendChild(lvl);
  if (e.tier === 'legende') { const c = document.createElement('span'); c.className = 'np-crown'; c.innerHTML = SVG_CROWN; name.appendChild(c); }
  name.appendChild(document.createTextNode(e.name));
  if (e.persona && BOT_PERSONAS[e.persona]) { const p = document.createElement('span'); p.className = 'np-persona'; p.textContent = BOT_PERSONAS[e.persona].label; name.appendChild(p); }
  const bar = document.createElement('div'); bar.className = 'np-bar';
  const fill = document.createElement('i'); bar.appendChild(fill);
  fill.style.background = ({ novice: '#6fe3a1', adepte: '#6bb8ff', champion: '#c295ff', legende: '#ffbd5e' })[e.tier] || '#6fe3a1';
  root.append(name, bar);
  dom.nameplates.appendChild(root);
  e.np = { root, lvl, bar, fill, elem, domEl, lastHp: -1, lastLvl: -1, lastAlt: e.alt, shown: null, opacity: null, transform: null, mist: null };
}

function createBotEntity(def) {
  const id = nextEntityId++;
  const tierKey = botTierForDifficulty(def.tier);
  const b = createCombatantBase(id, def.name, false, def.combo, tierKey);
  // Vague 242 : tous les bots suivent la même progression que le joueur (niveau 0, choix d'élément aux niveaux 1, 4, 7).
  b.elemPlan = (COMBOS[def.combo].triple || COMBOS[def.combo].pair).slice(); b.targetComboKey = def.combo;
  b.comboKey = 'base'; b.loadout = [];
  // v259 : skin du bot selon le niveau (commun au début, épique/légendaire à la fin) + pouvoirs du skin.
  b.charKey = botSkinKeyFor({ id, charKey: null });
  b.charDef = computeCharBonuses(b.charKey);
  b.charPowers = (difficultyConfig().botCharPowers ? (CHAR_MAP[b.charKey].powers || []) : []).map((pw) => ({ ...pw, left: rand(5, 12), wasReady: true }));
  // v250 : répartition par intention dès le départ — 5 au sommet (coffre), 7 au deuxième étage, 7 en bas (cristaux).
  const intent = botIntentForSlot(botSpawnCounter++);
  const spawnAlt = intent === 'summit' ? 2 : intent === 'terrace' ? 1 : 0;
  b.level = 0; b.alt = spawnAlt; b.baseLevel = 0; b.maxAltReached = spawnAlt;
  const sp = findSpawnPoint(spawnAlt, { avoidPlayer: true });
  b.x = sp.x; b.z = sp.z; b.y = LEVEL_Y[spawnAlt];
  createMageVisual(b);
  b.maxHp = Math.round(BOT_BASE_HP * (BOT_TIER_HP[b.tier] || 1) * difficultyConfig().botHpMult * (1 + (b.charDef.hpPct || 0)) * powerScale(b)); b.hp = b.maxHp;
  b.fireTimer = rand(1.8, 3.4); b.portalCd = rand(1.5, 3.5); b.dashCd = rand(1, 3);
  b.aimX = 0; b.aimZ = 0;
  const tier = TIERS[tierKey];
  b.persona = tierKey === 'legende' ? 'prudent' : BOT_PERSONA_ORDER[(id - 2) % 3];
  b.spawnIntent = intent;
  b.ai = {
    think: rand(0.4, 1.2), targetId: null, lastTargetId: null, reactT: 0, goal: intent === 'summit' ? 'chest' : 'crystal', goalX: sp.x, goalZ: sp.z, strafeDir: grandom() < 0.5 ? -1 : 1,
    strafeT: rand(0.6, 1.6), wanderT: 0, dashCheckT: 0, retreatT: 0, climbT: 0, inaccuracy: tier.inaccuracy, aggr: tier.aggression, dashChance: tier.dashChance,
    lastGoalX: sp.x, lastGoalZ: sp.z, stuckT: 0, rampId: null, spawnIntent: intent,
    persona: b.persona, trackX: null, trackZ: null, lastSeenX: null, lastSeenZ: null, lastSeenT: -99, gardenSince: null, underSince: null
  };
  b.mesh.position.set(b.x, b.y, b.z);
  addNameplate(b);
  return b;
}

/* ---------- Pouvoir du skin le plus fort : Nébuleuse mythique (chapeau) ----------
   Toutes les 30 s : 3 petits zombies faibles apparaissent autour du joueur, vont vers la cible la plus proche et l'attaquent.
   Uniquement ce skin : ce n'est pas une carte bonus et aucun autre skin ne l'obtient. */
const ZOMBIE_POWER_PERIOD = 30, ZOMBIE_COUNT = 3, ZOMBIE_DMG = 5, ZOMBIE_SPEED = 16, ZOMBIE_LIFE = 22, ZOMBIE_ATK_CD = 0.8, ZOMBIE_RANGE = 1.7;
function playerHasZombieSkin() { return playerCharacterKey() === 'faucheur'; }
function summonNebuleuseZombies() {
  if (!player || !player.alive) return 0;
  const texPath = 'assets/v258/zombies-cut/zombie-nebuleuse-avant.png';
  let n = 0;
  for (let i = 0; i < ZOMBIE_COUNT; i++) {
    const a = player.facing + 0.7 + i * (TAU / ZOMBIE_COUNT);
    const rawX = player.x + Math.cos(a) * 2.0, rawZ = player.z + Math.sin(a) * 2.0;
    const safe = pushOutObstacles(player.alt, rawX, rawZ, 0.45);
    const mat = new THREE.SpriteMaterial({ map: driveTex(texPath), transparent: true, alphaTest: 0.12, depthWrite: false });
    const spr = new THREE.Sprite(mat);
    spr.scale.set(1.45, 1.45, 1); spr.renderOrder = 2;
    spr.position.set(safe.x, LEVEL_Y[player.alt] + 0.95, safe.z);
    actorsGroup.add(spr);
    zombieMinions.push({ mesh: spr, x: safe.x, z: safe.z, alt: player.alt, life: ZOMBIE_LIFE, atk: 0.25, phase: a, targetId: null, hitT: 0, spawnT: 0 });
    n++;
  }
  zombieSummonCount++;
  spawnRing(player.x, LEVEL_Y[player.alt] + 0.14, player.z, 0xd5a6ff, 0.5, 3.4, 0.5, { opacity: 0.85 });
  sfx('portal');
  if (!mapActive) showToast('Faucheur : 3 zombies rapides invoqués !', 'violet');
  return n;
}
function updateNebuleuseZombies(dt) {
  if (!player || !player.alive) return;
  if (player.zombieActive) player.zombieT = (player.zombieT || 0) + dt;
  for (let i = zombieMinions.length - 1; i >= 0; i--) {
    const z = zombieMinions[i];
    z.mesh.visible = !altAbovePlayer(z.alt); // v266 : zombie d'un étage caché masqué
    z.life -= dt; z.atk -= dt; z.spawnT += dt; z.hitT = Math.max(0, z.hitT - dt);
    if (z.life <= 0) { if (z.mesh.parent) z.mesh.parent.remove(z.mesh); if (z.mesh.material) z.mesh.material.dispose(); zombieMinions.splice(i, 1); continue; }
    let best = null, bd = 1e9;
    for (const b of bots) {
      if (!b.alive || b._dummy || b.alt !== z.alt) continue;
      const d = dist2d(z.x, z.z, b.x, b.z);
      if (d < bd) { bd = d; best = b; }
    }
    let tx, tz, target = null;
    if (best) { tx = best.x; tz = best.z; target = best; z.targetId = best.id; } else { tx = player.x - Math.cos(z.phase) * 2.2; tz = player.z - Math.sin(z.phase) * 2.2; z.targetId = null; }
    const dx = tx - z.x, dz = tz - z.z, d = Math.hypot(dx, dz);
    if (target && d <= ZOMBIE_RANGE) {
      if (z.atk <= 0) {
        z.atk = ZOMBIE_ATK_CD;
        applyDamage(target, ZOMBIE_DMG, player, { kind: 'zombie' });
        z.hitT = 0.18;
        spawnRing(target.x, LEVEL_Y[target.alt] + 1.0, target.z, 0x9dffc0, 0.2, 1.3, 0.28, { opacity: 0.8 });
      }
    } else if (d > 0.15) {
      const step = Math.min(d, ZOMBIE_SPEED * dt);
      const safe = pushOutObstacles(z.alt, z.x + (dx / d) * step, z.z + (dz / d) * step, 0.4);
      z.x = safe.x; z.z = safe.z;
    }
    const hop = Math.abs(Math.sin(gameTime * 8 + z.phase)) * 0.12;
    z.mesh.position.set(z.x, LEVEL_Y[z.alt] + 0.95 + hop, z.z);
    const sc = (0.35 + 0.65 * Math.min(1, z.spawnT / 0.28)) * (z.hitT > 0 ? 1.16 : 1);
    z.mesh.scale.set(1.45 * sc, 1.45 * sc, 1);
  }
}
function syncSatellites(e) {
  if (!e) return;
  if (e.satMeshes) for (const s of e.satMeshes) { disposeObject3D(s.group); if (s.group.parent) s.group.parent.remove(s.group); }
  e.satMeshes = [];
  const count = Math.floor(e.up.satellites || 0);
  if (!count) return;
  const col = SPELLS[e.spell].accent;
  for (let i = 0; i < count; i++) {
    const g = new THREE.Group();
    const core = new THREE.Mesh(new THREE.OctahedronGeometry(0.3, 0), basic(col));
    core.scale.set(1, 1.45, 1); core.castShadow = false;
    const halo = new THREE.Mesh(new THREE.TorusGeometry(0.48, 0.045, 5, 18), basic(e.isPlayer ? 0xffffff : col, { transparent: true, opacity: 0.55 }));
    halo.rotation.x = Math.PI / 2; halo.castShadow = false;
    const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex, color: col, transparent: true, opacity: 0.55, depthWrite: false, blending: THREE.AdditiveBlending }));
    sp.scale.set(1.7, 1.7, 1);
    g.add(core, halo, sp);
    g.userData = { core, halo };
    g.visible = false;
    satellitesGroup.add(g); e.satMeshes.push({ group: g, idx: i });
  }
}

/* =====================================================================
   7. CRISTAUX D'XP
   ===================================================================== */
function pointBlockedForPickup(alt, x, z, margin = 0) {
  for (const o of OBSTACLES[alt]) if (dist2d(x, z, o.x, o.z) < o.r + 0.9 + margin) return true;
  for (const p of PORTALS) if (p.alt === alt && dist2d(x, z, p.x, p.z) < 2.6) return true;
  for (const t of TRAPS) if (alt === 1 && dist2d(x, z, t.x, t.z) < t.r + 1.1) return true;
  for (const rp of RAMPS) {
    if (rp.from !== alt && rp.to !== alt) continue;
    const s = ((x - rp.bx) * rp.hx + (z - rp.bz) * rp.hz) / rp.len;
    const lat = Math.abs((x - rp.bx) * rp.hz - (z - rp.bz) * rp.hx);
    if (s > -0.05 && s < 1.05 && lat < rp.w / 2 + 0.9) return true;
  }
  return false;
}
function findCrystalPoint(alt) {
  if (mapActive) return mapFindCrystalPoint(alt);
  // Alt. 0 : toute l'assiette (jardins + dessous de la montagne), tirage uniforme en surface :
  // environ un tiers des cristaux pousse sous la structure.
  const lo = alt === 0 ? 8 : alt === 1 ? 27.6 : 4.4;
  const hi = alt === 0 ? 69 : alt === 1 ? 39.6 : 22.2;
  // Vague 245 : aucun cristal aléatoire (ni réapparition) à moins de 12 m du départ du joueur, ni à moins de 11 m de sa position.
  const nearSpawnOrPlayer = (x, z) => (alt === 0 && dist2d(x, z, playerSpawn.x, playerSpawn.z) < 12) || (player && player.alive && dist2d(x, z, player.x, player.z) < 11);
  for (let attempt = 0; attempt < 3; attempt++) {
    for (let i = 0; i < 40; i++) {
      const a = grandom() * TAU, r = alt === 0 ? Math.sqrt(rand(lo * lo, hi * hi)) : rand(lo, hi);
      const x = Math.cos(a) * r, z = Math.sin(a) * r;
      if (!pointBlockedForPickup(alt, x, z) && !nearSpawnOrPlayer(x, z)) return { x, z };
    }
  }
  for (let k = 0; k < 28; k++) {
    const a = grandom() * TAU, r = alt === 0 ? 56 : alt === 1 ? 33 : 13;
    const pt = findSafeDropPoint(alt, Math.cos(a) * r, Math.sin(a) * r);
    if (!pointBlockedForPickup(alt, pt.x, pt.z) && !nearSpawnOrPlayer(pt.x, pt.z)) return pt;
  }
  const fa = grandom() * TAU;
  return findSafeDropPoint(alt, Math.cos(fa) * ((lo + hi) / 2), Math.sin(fa) * ((lo + hi) / 2));
}
/* Point de dépôt sûr : ni dans un obstacle, une rampe, un portail ou un piège, ni collé au bord. */
function findSafeDropPoint(alt, x, z) {
  for (let i = 0; i < 20; i++) {
    const a = i === 0 ? 0 : grandom() * TAU, r = i === 0 ? 0 : rand(0.7, 2.8);
    const pt = clampToWalkablePoint(alt, x + Math.cos(a) * r, z + Math.sin(a) * r, 0.5);
    if (!pointBlockedForPickup(alt, pt.x, pt.z, 0.2)) return pt;
  }
  return clampToWalkablePoint(alt, x, z, 0.5);
}
function spawnPickup(alt, x, z, baseXp, opts = {}) {
  const size = opts.size || vrand(0.95, 1.25);
  const p = { id: nextPickupId++, alt, x, z, baseXp, value: (opts.value != null ? opts.value : baseXp) * ALT_XP_MULT[alt], phase: vrand(TAU), rot: vrand(TAU), baseY: LEVEL_Y[alt] + 0.72, temp: !!opts.temp, killDrop: !!opts.killDrop, expire: opts.temp ? 38 : 0, size, pullX: 0, pullZ: 0, owner: opts.owner || null, trailKey: opts.trailKey || null };
  pickups.push(p);
  return p;
}
/* Traînées de cristaux : petits chemins lumineux qui guident vers les portails et rampes (altitudes supérieures). */
const CRYSTAL_TRAIL_DEFS = [
  // Alt. 0 — vers le portail est (p0a)
  { alt: 0, pts: [[56, 43], [53.4, 41.4], [51, 39.9], [48.6, 38.4], [46.6, 37.1]] },
  // Alt. 0 — vers le portail ouest (p0b)
  { alt: 0, pts: [[-34, -54], [-37.2, -49.4], [-40.4, -45], [-43, -41], [-45.5, -38.2]] },
  // Alt. 0 — sous la montagne : du centre vers la sortie sud-est
  { alt: 0, pts: [[12, 10], [16, 14], [20, 18.5], [24, 23], [27.5, 27]] },
  // Alt. 0 — vers la rampe ouest (r01w)
  { alt: 0, pts: [[-64, 13], [-61.6, 11.2], [-59.2, 9.2], [-57, 7], [-55.6, 4.9]] },
  // Alt. 1 — vers la rampe nord (r12n)
  { alt: 1, pts: [[12.5, -36.5], [10.2, -37.4], [8.2, -38], [6.4, -38.5], [4.9, -39]] },
  // Alt. 1 — vers le portail p1a (est)
  { alt: 1, pts: [[39.5, -11], [37.6, -13.2], [35.8, -15.4], [34.1, -17.3], [32.8, -18.9]] },
  // Alt. 1 — vers le portail p1b (ouest)
  { alt: 1, pts: [[-39.5, 11], [-37.6, 13.2], [-35.8, 15.4], [-34.1, 17.3], [-32.8, 18.9]] }
];
let trailSeq = 0; const trailPoints = [];
function buildTrailPoints() {
  if (trailPoints.length) return;
  for (const def of CRYSTAL_TRAIL_DEFS) {
    for (const [x, z] of def.pts) {
      const blocked = pointBlockedForPickup(def.alt, x, z, 0);
      const pt = blocked ? findSafeDropPoint(def.alt, x, z) : clampToWalkablePoint(def.alt, x, z, 0.3);
      trailPoints.push({ key: `t${trailSeq++}`, alt: def.alt, x: pt.x, z: pt.z, xp: def.alt === 0 ? 8.5 : 11, respawnAt: 0 });
    }
  }
}
// Les cristaux des traînées font partie du total d'origine (CRYSTAL_TARGET) : l'économie d'XP reste celle validée.
const CRYSTAL_TRAIL_COUNT = [0, 0, 0], CRYSTAL_BASE_TARGET = CRYSTAL_TARGET.slice();
function initCrystalTargets() {
  buildTrailPoints();
  CRYSTAL_TRAIL_COUNT[0] = CRYSTAL_TRAIL_COUNT[1] = CRYSTAL_TRAIL_COUNT[2] = 0;
  for (const tp of trailPoints) CRYSTAL_TRAIL_COUNT[tp.alt]++;
  for (let alt = 0; alt < 3; alt++) CRYSTAL_BASE_TARGET[alt] = Math.max(0, CRYSTAL_TARGET[alt] - CRYSTAL_TRAIL_COUNT[alt]);
}
function spawnTrailCrystals() {
  buildTrailPoints();
  for (const tp of trailPoints) spawnPickup(tp.alt, tp.x, tp.z, tp.xp, { trailKey: tp.key, value: tp.xp });
}
/* Groupe de cristaux autour d'un point : visibles de loin, mais assez espacés pour demander de se déplacer. */
function spawnCrystalCluster(alt, want) {
  const c = findCrystalPoint(alt);
  let placed = 0;
  for (let j = 0; j < want * 4 && placed < want; j++) {
    const a = rand(TAU), rr = placed === 0 ? 0 : rand(3.0, 7.2);
    const pt = clampToWalkablePoint(alt, c.x + Math.cos(a) * rr, c.z + Math.sin(a) * rr, 0.4);
    if (placed > 0 && pointBlockedForPickup(alt, pt.x, pt.z, 0)) continue;
    if (placed > 0 && pickups.some((p) => p.alt === alt && dist2d(p.x, p.z, pt.x, pt.z) < 2.5)) continue;
    // Vague 245 : un groupe ne doit jamais poser un cristal dans la zone d'aimantation du joueur (départ ou position actuelle).
    if ((alt === 0 && dist2d(pt.x, pt.z, playerSpawn.x, playerSpawn.z) < 11.5) || (player && player.alive && dist2d(pt.x, pt.z, player.x, player.z) < 10.5)) continue;
    spawnPickup(alt, pt.x, pt.z, crystalBaseXp(alt));
    placed++;
  }
  return placed;
}
/* Vague 245 : groupe de cristaux visible autour du point de départ du joueur, hors rayon d'aimantation (≥ 7,2 m). */
function spawnSpawnCrystals(want) {
  const spots = [[-6.5, -5.8], [6.5, -5.8], [-9.2, -1.0], [9.2, -1.0], [0, -9.4], [-5.2, 7.4], [5.2, 7.4]];
  let placed = 0;
  for (const [ptx, ptz] of spots) {
    if (placed >= want) break;
    const pt = clampToWalkablePoint(0, playerSpawn.x + ptx, playerSpawn.z + ptz, 0.4);
    if (pointBlockedForPickup(0, pt.x, pt.z, 0)) continue;
    if (dist2d(pt.x, pt.z, playerSpawn.x, playerSpawn.z) < 7.2) continue;
    if (pickups.some((p) => p.alt === 0 && dist2d(p.x, p.z, pt.x, pt.z) < 2.2)) continue;
    spawnPickup(0, pt.x, pt.z, crystalBaseXp(0));
    placed++;
  }
  return placed;
}
function refillCrystals(dt, force = false) {
  crystalSpawnTimer -= dt;
  if (!force && crystalSpawnTimer > 0) return;
  crystalSpawnTimer = 0.85;
  for (let alt = 0; alt < 3; alt++) {
    let count = 0, total = 0;
    for (const p of pickups) if (p.alt === alt && !p.temp) { total++; if (!p.trailKey) count++; }
    if (count < CRYSTAL_BASE_TARGET[alt]) {
      const pt = findCrystalPoint(alt);
      spawnPickup(alt, pt.x, pt.z, crystalBaseXp(alt));
    }
    // Traînées : un cristal ramassé réapparaît après 35 s, sans dépasser le total d'origine de l'étage.
    for (const tp of trailPoints) {
      if (tp.alt !== alt) continue;
      if (pickups.some((p) => p.trailKey === tp.key)) continue;
      if (gameTime < tp.respawnAt) continue;
      if (total >= CRYSTAL_TARGET[alt]) break;
      spawnPickup(tp.alt, tp.x, tp.z, tp.xp, { trailKey: tp.key, value: tp.xp }); total++;
      break;
    }
  }
}
function crystalBaseXp(alt) { return alt === 0 ? rand(7.5, 9.5) : alt === 1 ? rand(10, 12) : rand(13, 15); }

/* =====================================================================
   8. PARTIE : DÉMARRAGE, XP, TALENTS, PAUSE, FIN, HUD
   ===================================================================== */
const isTouchUi = () => document.body.classList.contains('touch-ui');
function clearGroup(g) { while (g.children.length) g.remove(g.children[0]); }

function resetSession() {
  for (const g of [actorsGroup, projectilesGroup, zonesGroup, cloudsGroup, orbsGroup, fxGroup, mushroomsGroup, satellitesGroup, viewGroup]) { disposeObject3D(g); clearGroup(g); }
  for (const im of pickupInstances) im.count = 0;
  for (const im of haloInstances) im.count = 0;
  for (const im of ringInstances) im.count = 0;
  // Les satellites des bots sont rattachés aux entités : on vide aussi leurs listes.
  if (combatants) for (const c of combatants) c.satMeshes = [];
  zombieMinions = []; zombieSummonCount = 0; // leurs sprites sont dans actorsGroup, vidé juste au-dessus
  dom.nameplates.innerHTML = '';
  dom.toasts.innerHTML = '';
  discoveredCombos.clear(); objectiveChest = false;
  if (dom.killfeed) dom.killfeed.innerHTML = '';
  projectiles = []; zones = []; clouds = []; orbs = []; pickups = []; mushrooms = []; effects = []; fallingLances = []; beams = []; ultTimers = []; telegraphs = [];
  for (const k in dmgTotals) delete dmgTotals[k];
  currentOffer = []; offerMode = 'normal'; offerGuardUntil = 0; clearTimeout(armTimer);
  xpStats = { crystals: 0, crystalXp: 0, kills: 0, killXp: 0, chests: 0, chestXp: 0, otherXp: 0 };
  combatants = []; bots = []; player = null;
  gameTime = 0; killCount = 0; aliveCount = 20; playerRank = 20; pendingLevelUps = 0; pendingElemChoices = 0; currentOffer = [];
  nextEntityId = 1; nextPickupId = 1; botSpawnCounter = 0; crystalSpawnTimer = 0; endStats = null;
  if (dom.levelCards) dom.levelCards.classList.add('hidden');
  if (dom.talentCards) { dom.talentCards.innerHTML = ''; dom.talentCards.classList.remove('arming'); }
  if (dom.steamOverlay) dom.steamOverlay.classList.remove('show');
  mist.phase = 0; mist.current = MIST_SEQ[0]; mist.from = MIST_SEQ[0]; mist.to = MIST_SEQ[0]; mist.t = 1; mist.nextShrinkAt = MIST_INTERVAL; mist.firstWarned = false;
  pulse.timer = 9; pulse.warn = false; pulse.warnT = 0; pulse.count = 0;
  // Correctif de reproductibilité : le tick de brume repart à zéro à chaque partie (sinon sa phase dérive d'une partie à l'autre).
  mistTickT = 0;
  hideZoneToast();
  if (dom.dmgNumbers) dom.dmgNumbers.innerHTML = '';
  if (dom.hudLastDmg) dom.hudLastDmg.classList.add('hidden');
  if (dom.objectiveMarker) dom.objectiveMarker.classList.add('hidden');
  if (dom.crystalMarker) dom.crystalMarker.classList.add('hidden');
  if (dom.safeMarker) dom.safeMarker.classList.add('hidden');
  if (dom.mistAlert) dom.mistAlert.classList.remove('show', 'danger');
  if (dom.damageFlash) dom.damageFlash.classList.remove('show');
  CHEST.opened = false; CHEST.by = null; CHEST.openT = 0; CHEST.prog = 0; CHEST.byName = null; CHEST.startedBy = null; CHEST.paused = false; CHEST.pausedSoftT = 0; CHEST.owner = null; CHEST.emptyT = 0;
  pendingChestOffer = false; pendingLevelUps = 0; pendingElemChoices = 0;
  RELIC.active = true; RELIC.cooldown = 0; RELIC.t = 0;
  CRYSTAL_RAIN.active = false; CRYSTAL_RAIN.done = false; CRYSTAL_RAIN.t = 0; CRYSTAL_RAIN.spawnT = 0; CRYSTAL_RAIN.count = 0; CRYSTAL_RAIN.alt = 1;
  resetCrystalRainBeam();
  for (const s of SHRINES) { s.active = true; s.cd = 0; }
  for (const v of shrineVisuals) v.group.visible = true;
  BOUNTY.nextAt = BOUNTY.firstAt; BOUNTY.active = false; BOUNTY.done = false; BOUNTY.targetId = null; BOUNTY.kills = 0;
  if (chestLid) chestLid.rotation.x = 0;
  if (chestClosedMesh) chestClosedMesh.visible = true;
  if (chestOpenMesh) chestOpenMesh.visible = false;
  if (chestGroup) chestGroup.visible = true;
  if (chestRingGroup) { chestRingGroup.visible = true; chestProgressRing.visible = false; }
  if (chestBeam) chestBeam.visible = true;
  if (chestGlow) chestGlow.material.opacity = 0.55;
  for (const t of TRAPS) { t.cd = 0; }
  for (const tm of TRAP_MESHES) { tm.flash = 0; tm.group.scale.setScalar(1); }
  dom.mistEdge.classList.remove('outside'); dom.vignette.classList.remove('low'); dom.pulseAlert.classList.remove('show');
  photoZoom = 1; photoCentered = false; photoFaceAngle = null; photoPitch = null;
  input.keys.clear(); input.fire = false; input.autoFire = false; input.firePending = false; input.power = false; input.powerPending = false; input.joyX = 0; input.joyY = 0; input.joyId = null; input.aiming = false;
  input.aimJoyId = null; input.aimJoyX = 0; input.aimJoyY = 0; input.aimFiring = false; camState.topReady = false; camState.yaw = Math.PI; camState.pitch = 0; camState.aimBlend = 0;
  dom.joystickKnob.style.transform = 'translate(0px, 0px)'; dom.btnFire.classList.remove('pressed');
  if (dom.aimJoystickKnob) dom.aimJoystickKnob.style.transform = 'translate(0px, 0px)';
  underState.blend = 0; underState.chestFade = 0; underState.active = false;
  mist.wallFade = 0;
  if (fogWall) {
    fogWall.scale.set(mist.current, 1, mist.current); fogWall.position.y = 8.5; fogWall.material.opacity = 0.02;
    const wall2 = fogWall.children[0]; if (wall2 && wall2.material) wall2.material.opacity = 0.008;
    fogPoints.scale.set(mist.current, 1, mist.current); fogPoints.material.opacity = 0; fogPoints.visible = false;
  }
  if (mistRing.core) { mistRing.core.visible = false; mistRing.glow.visible = false; mistRing.r = -1; }
}

function setupTutorialScene() {
  if (!tut.active || !player) return;
  // Quatre mannequins d'entraînement immobiles, devant le joueur (vers le nord, quel que soit le point de départ).
  const bx = playerSpawn.x, bz = playerSpawn.z;
  const spots = [[-5.6, -4.5], [5.6, -4.5], [-9.4, -9.5], [9.4, -9.5]];
  let n = 0;
  for (const b of bots) {
    if (n >= spots.length) break;
    if (b.alt !== 0) continue;
    const [ox, oz] = spots[n++];
    const pt = clampToWalkablePoint(0, bx + ox, bz + oz, 0.6);
    const safe = pushOutObstacles(0, pt.x, pt.z, b.radius + 0.6);
    b.x = safe.x; b.z = safe.z; b.y = LEVEL_Y[0]; b.alt = 0; b.onRamp = null; b.dashT = 0;
    b.mesh.position.set(b.x, b.y, b.z);
    b._dummy = true; b._dummySpot = { x: safe.x, z: safe.z }; b._dummyDownT = 0;
    // v148 : mannequins fragiles (2 tirs de Lance, 1 orbe de Gravité) et réapparaissent après 2,2 s.
    b.maxHp = 24; b.hp = b.maxHp; b.shield = 0;
    if (b.ai) { b.ai.targetId = null; b.ai.think = 999; b.ai.goal = 'wander'; b.ai.goalX = b.x; b.ai.goalZ = b.z; }
    b.fireTimer = 999; b.portalCd = 999;
    if (b.np) {
      b.np.lvl.textContent = 'Cible';
      const nameEl = b.np.root.querySelector('.np-name');
      if (nameEl) {
        const per = nameEl.querySelector('.np-persona'); if (per) per.remove();
        for (const node of [...nameEl.childNodes]) if (node.nodeType === 3) nameEl.removeChild(node);
        nameEl.appendChild(document.createTextNode('Mannequin'));
        nameEl.style.color = '#ffd67d';
      }
    }
  }
  updateHud(true);
  updateTutorialUI();
}

function startGame(spellKey) {
  resetSession();
  applyMapForMatch();
  grimoireMatchPicks.length = 0; // nouveau match : les éléments choisis en partie repartent de zéro (le Grimoire garde ceux du dernier match au menu).
  playerSpawn = pickPlayerSpawn(); // Vague 245 : départ différent à chaque partie
  state = 'playing';
  document.body.classList.remove('menu-open');
  camState.yaw = Math.PI; camState.pitch = -0.03; camState.recoil = 0; camState.recoilVel = 0; camState.bobT = 0; camState.lookId = null; camState.aimBlend = 0;
  player = createPlayerEntity('lance');
  combatants.push(player);
  charPowerButtonsInit();
  buildWeaponView();
  spawnBotMaxLevel = 0;
  for (const def of BOT_ROSTER) { const b = createBotEntity(def); spawnBotMaxLevel = Math.max(spawnBotMaxLevel, b.level || 0); bots.push(b); combatants.push(b); }
  initCrystalTargets();
  for (let alt = 0; alt < 3; alt++) {
    let placed = alt === 0 ? spawnSpawnCrystals(Math.min(5, CRYSTAL_BASE_TARGET[0])) : 0, guard = 0;
    while (placed < CRYSTAL_BASE_TARGET[alt] && guard++ < 40) placed += spawnCrystalCluster(alt, Math.min(2 + Math.floor(grandom() * 2), CRYSTAL_BASE_TARGET[alt] - placed));
    while (placed < CRYSTAL_BASE_TARGET[alt]) { const pt = findCrystalPoint(alt); spawnPickup(alt, pt.x, pt.z, crystalBaseXp(alt)); placed++; }
  }
  spawnTrailCrystals();
  syncPickupInstances();
  closeSubPanels();
  dom.menu.classList.add('hidden'); dom.pause.classList.add('hidden'); dom.result.classList.add('hidden');
  if (dom.levelup) dom.levelup.classList.add('hidden');
  if (dom.levelCards) dom.levelCards.classList.add('hidden');
  dom.hud.classList.remove('hidden');
  dom.btnPause.innerHTML = SVG_PAUSE;
  attCam.ready = false;
  lastFrame = performance.now(); lastHudSeconds = -1; uiAccum = 0; minimapAccum = 0;
  updateHud(true);
  applyFov();
  const forceTut = tut.force; tut.force = false;
  startTutorial(forceTut);
  if (tut.active) {
    setupTutorialScene();
    if (!mapActive) showToast('Didacticiel : suivez les étapes pour apprendre à jouer.', 'good');
  } else if (!mapActive) {
    // v259 : messages de départ réservés à l'arène (les maps annoncent déjà « Niveau N · Nom »).
    showZoneToast('Jardins brisés · Alt. 0', 'good');
    // Annonce courte de départ : tout le monde sait que le coffre est au sommet (faisceau doré visible de partout).
    scheduleUlt(1.4, () => { if (state === 'playing' && !tut.active) { showToast('Le coffre d’Aether est apparu au sommet : montez par les rampes ou les portails pour tenter de l’ouvrir !', 'gold'); sfx('portal'); } });
  }
}

function showMenu() {
  if (state === 'playing' || state === 'paused' || state === 'levelup') { /* abandon propre */ }
  exitPointerLock();
  clearInput();
  resetSession();
  state = 'menu';
  dom.hud.classList.add('hidden'); dom.pause.classList.add('hidden'); dom.result.classList.add('hidden');
  if (dom.levelup) dom.levelup.classList.add('hidden');
  closeSubPanels();
  dom.menu.classList.remove('hidden');
  document.body.classList.add('menu-open');
  dom.reticle.classList.remove('active', 'enemy', 'aiming', 'locked');
  if (dom.aimMarker) dom.aimMarker.classList.remove('show');
  aimLockState = { active: false, targetId: null, targetName: '', angleDeg: 0, dist: 0, point: null, dir: null, strength: aimAssistSettings().strength, coneDeg: aimAssistSettings().deg, range: aimAssistSettings().range };
  hideZoneToast();
  if (dom.objectiveMarker) dom.objectiveMarker.classList.add('hidden');
  if (dom.crystalMarker) dom.crystalMarker.classList.add('hidden');
  if (dom.safeMarker) dom.safeMarker.classList.add('hidden');
  if (dom.mistAlert) dom.mistAlert.classList.remove('show', 'danger');
  if (dom.steamOverlay) dom.steamOverlay.classList.remove('show');
  tut.active = false; updateTutorialUI();
  applyFov();
  refreshMenuUI();
}

function refreshSpellCards() { /* les cartes de sorts du menu ont été remplacées par les éléments (v150) */ }

function togglePause(force) {
  if (state === 'playing') {
    if (force === false) return;
    state = 'paused'; renderTreeScreen(); dom.pause.classList.remove('hidden'); dom.btnPause.innerHTML = SVG_PLAY; updateTutorialUI();
    clearInput(); camState.lookId = null;
    camState.lastPauseAt = performance.now();
    exitPointerLock();
  } else if (state === 'paused') {
    if (force === true) return;
    closeSubPanels();
    state = 'playing'; dom.pause.classList.add('hidden'); dom.btnPause.innerHTML = SVG_PAUSE; lastFrame = performance.now(); updateTutorialUI();
    /* vue du dessus : pas de capture souris */
  }
}

function showToast(text, kind = '') {
  const el = document.createElement('div'); el.className = 'toast' + (kind ? ' ' + kind : ''); el.textContent = text;
  dom.toasts.appendChild(el);
  while (dom.toasts.children.length > 4) dom.toasts.removeChild(dom.toasts.firstChild);
  setTimeout(() => { if (el.parentNode) el.parentNode.removeChild(el); }, 2650);
}
/* Toast de zone : un seul élément, en haut, court, jamais empilé ; anti-répétition (même texte < 5 s, changement < 0,6 s). */
let _zoneToastAt = -9999, _zoneToastText = '', _zoneToastTimer = 0, _zoneToastHide = 0;
function showZoneToast(text, kind = '') {
  if (!dom.zoneToast) return;
  const now = performance.now();
  if (text === _zoneToastText && now - _zoneToastAt < 5000) return;
  if (now - _zoneToastAt < 600) return;
  _zoneToastAt = now; _zoneToastText = text;
  clearTimeout(_zoneToastTimer); clearTimeout(_zoneToastHide);
  dom.zoneToast.textContent = text;
  dom.zoneToast.className = kind || '';
  dom.zoneToast.classList.remove('hidden');
  void dom.zoneToast.offsetWidth; dom.zoneToast.classList.add('show');
  _zoneToastTimer = setTimeout(() => {
    dom.zoneToast.classList.remove('show');
    _zoneToastHide = setTimeout(() => { if (!dom.zoneToast.classList.contains('show')) dom.zoneToast.classList.add('hidden'); }, 240);
  }, 2100);
}
function hideZoneToast() {
  if (!dom.zoneToast) return;
  clearTimeout(_zoneToastTimer); clearTimeout(_zoneToastHide);
  dom.zoneToast.classList.remove('show'); dom.zoneToast.classList.add('hidden'); _zoneToastText = ''; _zoneToastAt = -9999;
}
function flashScreen(kind = 'gold') {
  const el = dom.screenFlash;
  if (!el) return;
  el.className = '';
  void el.offsetWidth;
  el.className = 'show ' + kind;
  clearTimeout(flashTimer);
  flashTimer = setTimeout(() => { el.className = ''; }, 950);
}

function playerXpMult(e) { return XP_PLAYER_MULT * (1 + clamp((e.charDef?.xpPct || 0), 0, 0.4)); }
/* Correctif v250 : gainXp accepte un montant déjà final (opts.final) pour que le montant affiché au kill
   soit exactement celui crédité. Retourne le montant crédité (avant conversion en niveaux). */
function gainXp(e, amount, source = null, opts = {}) {
  if (!e || !e.alive || amount <= 0) return 0;
  if (!opts.final) {
    if (e.isPlayer) amount *= playerXpMult(e);
    else amount *= 0.62;
  }
  const credited = amount;
  if (e.isPlayer) {
    if (source === 'crystal') { xpStats.crystals++; xpStats.crystalXp += amount; }
    else if (source === 'kill') { xpStats.kills++; xpStats.killXp += amount; }
    else if (source === 'chest') { xpStats.chests++; xpStats.chestXp += amount; }
    else xpStats.otherXp += amount;
  }
  e.xp += amount;
  let ups = 0;
  const oldLevel = e.level;
  while (e.level < MAX_LEVEL && e.xp >= xpNeedFor(e, e.level)) {
    // Règle d'équilibrage : aucun bot ne passe niveau 9 avant 3 minutes de jeu.
    if (!e.isPlayer && e.level >= 8 && gameTime < BOT_LEVEL_GATE_T) break;
    e.xp -= xpNeedFor(e, e.level); e.level++; ups++;
  }
  if (e.level >= MAX_LEVEL) e.xp = 0;
  if (ups > 0) {
    for (let lv = oldLevel + 1; lv <= e.level; lv++) e.levelTimes[lv] = gameTime;
    if (e.isPlayer) {
      pendingLevelUps += ups;
      // Progression exacte : choix d'élément aux niveaux 1, 4 et 7 uniquement ; petits bonus aux autres niveaux.
      for (let lv = oldLevel + 1; lv <= e.level; lv++) if (lv === 1 || lv === 4 || lv === 7) pendingElemChoices++;
      // v263 : la Surcharge élémentaire se débloque en atteignant le niveau 10 (même effet que la carte ; le bonus de niveau reste dû).
      if (e.level >= 10 && !e.ultUnlocked && applyPowerCard(e, 'surcharge')) { updateHud(true); showToast('Surcharge élémentaire débloquée : touche E ou bouton Surcharge !', 'gold'); flashScreen('gold'); }
      sfx('levelup');
      recalcMaxHp(e, 0.12);
      // Cartes de niveau sans pause : le combat continue (state reste 'playing' et les entrées ne sont pas vidées).
      if (state === 'playing') {
        if (!currentOffer.length) presentTalentOffer(); else updateTalentQueueLabel();
      }
    } else {
      for (let lv = oldLevel + 1; lv <= e.level; lv++) botProgressOnLevel(e, lv);
      recalcMaxHp(e, 0.15);
      if (e.np) e.np.lvl.textContent = `Nv ${e.level}`;
    }
  }
  return credited;
}
/* Vague 242 : même progression pour les bots — 1er élément au niveau 1, 2e au niveau 4, 3e au niveau 7 ; bonus ailleurs. */
function botProgressOnLevel(b, lv) {
  const plan = b.elemPlan || [];
  if (lv === 1 && plan[0]) { b.loadout = [plan[0]]; b.comboKey = comboKeyResolved(b.loadout); }
  else if (lv === 4 && plan[1]) { b.loadout = [plan[0], plan[1]]; b.comboKey = comboKeyResolved(b.loadout); }
  else if (lv === 7 && plan[2]) { b.loadout = [plan[0], plan[1], plan[2]]; b.comboKey = comboKeyResolved(b.loadout); }
  else if (lv >= 2) botPickForLevel(b, lv);
  const dom = dominantElemOf(b);
  if (dom && b.visual) { b.colorCss = ELEMENTS[dom].css; b.visual.orb.material.color.setHex(ELEMENTS[dom].hex); b.visual.orbGlow.material.color.setHex(ELEMENTS[dom].hex); }
  if (dom && b.np && b.np.elem && b.np.domEl !== dom) {
    b.np.domEl = dom; b.np.elem.className = 'np-elem np-elem-' + dom; b.np.elem.style.color = ELEMENTS[dom].css; b.np.elem.innerHTML = ELEMENT_ICON_SVG[dom];
  }
}

/* ---------- Talents : arbre par sort, cartes, ultimes, arbre en pause ---------- */
function frDecimals(s) { return s.replace(/(\d)\.(\d)/g, '$1,$2'); }
function snapshotTalentState(p) { return { upCount: { ...p.upCount }, up: { ...p.up }, b: { ...p.b }, bonusStacks: { ...p.bonusStacks }, dashCharges: p.dashCharges, dashCdMax: p.dashCdMax, secondWind: p.secondWind, shield: p.shield, shieldRecharge: p.shieldRecharge, noDamageT: p.noDamageT }; }
function restoreTalentState(p, s) { p.upCount = s.upCount; p.up = s.up; p.b = s.b; p.bonusStacks = s.bonusStacks; p.dashCharges = s.dashCharges; p.dashCdMax = s.dashCdMax; p.secondWind = s.secondWind; p.shield = s.shield; p.shieldRecharge = s.shieldRecharge; p.noDamageT = s.noDamageT; }

function canTakeTalent(e, def) { return (e.upCount[def.key] || 0) < def.max && (!def.req || (e.upCount[def.req] || 0) >= 1); }

function applySpellTalent(e, key) {
  const def = TALENT_TREES[e.spell].talents.find((t) => t.key === key);
  if (!def) return false;
  if ((e.upCount[key] || 0) >= def.max) return false;
  if (def.req && (e.upCount[def.req] || 0) < 1) return false;
  e.upCount[key] = (e.upCount[key] || 0) + 1;
  refreshSpellDerived(e);
  if (key === 'satellites') syncSatellites(e);
  return true;
}

function applyBonusPick(e, key, ri) {
  const def = BONUS_DEFS[key];
  if (!def) return false;
  const rank = (e.bonusStacks[key] || 0) + 1;
  if (rank > (def.max || BONUS_MULT_MAX)) return false;
  e.bonusStacks[key] = rank;
  const v = def.fixedRarity != null ? 0 : def.vals[ri];
  def.apply(e, v, ri, rank);
  if (key === 'secondWind') e.secondWind = true;
  if (key === 'shield') { e.shield = e.b.shieldCap; e.shieldRecharge = 0; e.noDamageT = 0; }
  if (key === 'spectral' && e.b.dashMaxCharges > 1) e.dashCharges = e.b.dashMaxCharges;
  e.dashCdMax = getDashMax(e);
  return true;
}

/* Les bots choisissent aussi un talent à chaque niveau (logique simplifiée : arbre + quelques bonus). */
function botPickForLevel(b, newLevel) {
  const tree = TALENT_TREES[b.spell];
  // Vague 242 : les bots utilisent les combinaisons (pas les arbres de sorts historiques) → bonus simples à chaque niveau.
  if (!tree) {
    const keys0 = BOT_BONUS_KEYS.filter((k) => (b.bonusStacks[k] || 0) < 3);
    if (keys0.length) applyBonusPick(b, pick(keys0), rollRarity(Math.max(6, b.level)));
    return;
  }
  if (newLevel >= 9 && !b.ult) {
    b.ult = pick(tree.ultimates);
    b.ultCd = rand(3, 7);
    return;
  }
  const avail = tree.talents.filter((t) => canTakeTalent(b, t));
  if (avail.length && grandom() < 0.82) {
    applySpellTalent(b, pick(avail).key);
    return;
  }
  const keys = BOT_BONUS_KEYS.filter((k) => (b.bonusStacks[k] || 0) < 3);
  if (keys.length) { const key = pick(keys); applyBonusPick(b, key, rollRarity(Math.max(6, b.level))); }
  else if (avail.length) applySpellTalent(b, pick(avail).key);
}

/* ---------- Cartes de niveau (refonte session 1) : pouvoirs élémentaires et bonus variés ---------- */
function makePowerCard(p, key, exclude) {
  const def = POWER_DEFS[key]; if (!def) return null;
  const id = 'p_' + key; if (exclude.has(id)) return null;
  const next = (p.pw[key] || 0) + 1; if (next > def.max) return null;
  exclude.add(id);
  return { id, cat: 'power', key, name: def.name, icon: def.icon, rarity: def.rarity, desc: frDecimals(def.desc(p)), catLabel: def.catLabel, pips: def.max > 1 ? { n: next, max: def.max } : { n: 1, max: 1 } };
}
function makeHealCard(p, exclude, allowDup = false, suffix = '') {
  const id = 'heal' + suffix;
  if (!allowDup && exclude.has('heal')) return null;
  const ri = rollRarity(p.level);
  const pct = HEAL_PCT[ri];
  const amount = Math.round(pct * p.maxHp);
  const card = { id, cat: 'heal', key: 'heal', name: HEAL_NAMES[ri], icon: 'heal', rarity: ri, desc: `Rend ${Math.round(pct * 100)} % de vos PV max (${amount} PV).`, catLabel: 'Soin immédiat', pips: null, pct };
  exclude.add(id);
  return card;
}
/* v250 — Cartes de niveau classiques : une image, un nom court, un chiffre. Rien d'autre. */
const V250_BONUS_CARDS = [
  { key: 'poison', name: 'Dégâts de poison', value: '+12 %', icon: driveBonusIcon('poison'), detail: 'Dégâts de poison +12 %' },
  { key: 'melee', name: 'Corps à corps', value: '+15 %', icon: driveBonusIcon('melee'), detail: 'Dégâts à moins de 6,5 m +15 %' },
  { key: 'hp', name: '+PV max', value: '+12 %', icon: driveBonusIcon('hp'), detail: 'PV maximum +12 %' },
  { key: 'dmg', name: '+Dégâts', value: '+8 %', icon: driveBonusIcon('dmg'), detail: 'Tous les dégâts +8 %' },
  { key: 'projSpeed', name: 'Projectiles rapides', value: '+10 %', icon: driveBonusIcon('projSpeed'), detail: 'Vitesse des projectiles +10 %' },
  { key: 'cooldown', name: 'Recharge réduite', value: '−8 %', icon: driveBonusIcon('cooldown'), detail: 'Recharge des sorts −8 %' },
  { key: 'speed', name: '+Vitesse', value: '+6 %', icon: driveBonusIcon('speed'), detail: 'Vitesse de déplacement +6 %' }
];
function applyV250Bonus(p, key) {
  if (!p) return false;
  if (key === 'poison') p.poisonBonusPct = (p.poisonBonusPct || 0) + 0.12;
  else if (key === 'melee') p.closeDmgPct = (p.closeDmgPct || 0) + 0.15;
  else if (key === 'hp') { p.bonusHpPct = (p.bonusHpPct || 0) + 0.12; recalcMaxHp(p, 0.10); }
  else if (key === 'dmg') p.bonusDmgPct = (p.bonusDmgPct || 0) + 0.08;
  else if (key === 'projSpeed') p.bonusProjSpeedPct = (p.bonusProjSpeedPct || 0) + 0.10;
  else if (key === 'cooldown') p.b.focusPct = Math.min(FOCUS_CAP, p.b.focusPct + 0.08);
  else if (key === 'speed') p.b.speedPct = Math.min(SPEED_CAP, p.b.speedPct + 0.06);
  else return false;
  p.dashCdMax = getDashMax(p);
  return true;
}
function buildTalentOffer(p) {
  const pool = V250_BONUS_CARDS.slice(), out = [];
  while (out.length < 3 && pool.length) {
    const def = pool.splice(Math.floor(grandom() * pool.length), 1)[0];
    out.push({ id: 'v250_' + def.key, cat: 'bonus', key: def.key, v250: true, name: def.name, number: def.value, icon: def.icon, desc: def.detail });
  }
  return out;
}
function applyPowerCard(p, key) {
  const def = POWER_DEFS[key]; if (!def) return false;
  const rank = (p.pw[key] || 0) + 1; if (rank > def.max) return false;
  p.pw[key] = rank;
  if (key === 'cadence') p.b.focusPct = Math.min(FOCUS_CAP, p.b.focusPct + 0.15);
  else if (key === 'bouclier') { const add = rank === 1 ? 25 : 20; p.b.shieldCap += add; p.b.shieldRechargeTime = 8; p.shield = Math.min(p.b.shieldCap, p.shield + add); p.noDamageT = 0; }
  else if (key === 'regen') p.b.regen += rank === 1 ? 0.9 : 0.7;
  else if (key === 'vitesse') { p.b.speedPct = Math.min(SPEED_CAP, p.b.speedPct + (rank === 1 ? 0.10 : 0.08)); p.b.dashSpeedPct += 0.10; }
  else if (key === 'secondWind') p.secondWind = true;
  else if (key === 'surcharge') { p.ultUnlocked = true; p.powerCd = 0; p.powerCharges = 0; p.powerT = 0; }
  p.dashCdMax = getDashMax(p);
  return true;
}

function armTalentGuard() {
  offerGuardUntil = performance.now() + TALENT_GUARD_MS;
  dom.talentCards.classList.add('arming');
  clearTimeout(armTimer);
  armTimer = setTimeout(() => dom.talentCards.classList.remove('arming'), TALENT_GUARD_MS + 30);
}

function updateTalentQueueLabel() {
  if (dom.talentQueue) dom.talentQueue.textContent = pendingLevelUps > 1 ? `Encore ${pendingLevelUps - 1} choix` : '';
}
/* Vague 242 : choix d'élément EN PARTIE (niveaux 1, 4 et 7) — 3 cartes en bas, sans pause, clic/tap/1-2-3. */
function buildElementOffer(p) {
  const idx = clamp(p.loadout.length, 0, 2);
  const ordinal = ['1er élément', '2e élément', '3e élément'][idx];
  const hints = [
    'Débloque ton attaque élémentaire (niveaux 1 à 3).',
    'Débloque les combinaisons à 2 éléments (niveaux 4 à 6).',
    'Débloque les 10 combinaisons à 3 éléments (niveau 7 et plus).'
  ];
  const descs = {
    feu: 'Dégâts directs, brûlures et explosions.',
    eau: 'Projectiles rapides, ralentissement et contrôle.',
    vent: 'Tirs perforants, vitesse et mobilité.'
  };
  // v253 : un élément déjà pris peut être repris — doubles purs et triples purs (Feu+Feu+Feu, Eau+Eau+Eau, Vent+Vent+Vent).
  return ELEM_ORDER.map((key) => ({
    id: 'elem_' + idx + '_' + key, cat: 'elem', key, name: ELEMENTS[key].name, icon: key === 'feu' ? 'cbFf' : key === 'eau' ? 'elEau' : 'elVent',
    rarity: 1, desc: `${descs[key]} ${hints[idx]}`, catLabel: `${ordinal} · emplacement ${idx + 1}`, pips: { n: idx + 1, max: 3 }, asset: `assets/icons/element-${key}.webp`
  }));
}
/* Coffre du sommet : 3 cartes de bonus rare au choix, en bas, sans pause. Jamais d'élément gratuit. */
function buildChestOffer(p) {
  const cards = [], ids = new Set();
  // 1) Pouvoir élémentaire rare (bonus lié aux sorts déjà débloqués, jamais un nouvel élément).
  const pool = ELEMENT_POWER_KEYS.filter((k) => (p.pw[k] || 0) < POWER_DEFS[k].max);
  if (pool.length) { const c = makePowerCard(p, pick(pool), ids); if (c) { c.rarity = 3; c.catLabel = 'Pouvoir rare du coffre'; c.id = 'chest_' + c.id; cards.push(c); } }
  // 2) Dash élémentaire renforcé.
  if ((p.pw.dashElem || 0) < 2) cards.push({ id: 'chest_dash', cat: 'dash', key: 'dashElem', name: 'Dash élémentaire renforcé', icon: 'spectral', rarity: 3, desc: `Votre dash libère une onde élémentaire plus puissante (rang ${(p.pw.dashElem || 0) + 1}/2 : rayon et dégâts accrus).`, catLabel: 'Bonus rare · dash', pips: { n: (p.pw.dashElem || 0) + 1, max: 2 } });
  // 3) Soin doré du coffre (jamais un élément, jamais un niveau qui offrirait un élément).
  let g = 0;
  while (cards.length < 3 && g++ < 5) { const h = makeHealCard(p, ids, true, '_chest' + cards.length); if (h) { h.rarity = 3; h.catLabel = 'Soin rare du coffre'; cards.push(h); } }
  return cards.slice(0, 3);
}
/* Cartes de niveau SANS PAUSE : state reste 'playing', le combat continue, les entrées ne sont pas vidées. */
function presentTalentOffer(mode = 'normal') {
  if (!player) return;
  if (mode === 'chest') {
    offerMode = 'chest';
    currentOffer = buildChestOffer(player);
    if (dom.talentKicker) dom.talentKicker.textContent = 'COFFRE';
    dom.talentLevel.textContent = '';
    if (dom.talentQueue) dom.talentQueue.textContent = 'Récompense du coffre';
  } else {
    if (pendingLevelUps <= 0) return;
    offerMode = 'normal';
    if (pendingElemChoices > 0) {
      currentOffer = buildElementOffer(player);
      if (dom.talentKicker) dom.talentKicker.textContent = 'ÉLÉMENT';
      dom.talentLevel.textContent = String(player.level);
      if (dom.talentQueue) dom.talentQueue.textContent = `Choix d’élément ${Math.min(3, player.loadout.length + 1)}/3`;
    } else {
      currentOffer = buildTalentOffer(player);
      if (dom.talentKicker) dom.talentKicker.textContent = 'NIVEAU';
      dom.talentLevel.textContent = String(player.level);
      updateTalentQueueLabel();
    }
  }
  renderTalentOffer();
  dom.levelCards.classList.remove('hidden');
  dom.talentCards.classList.remove('pop'); void dom.talentCards.offsetWidth; dom.talentCards.classList.add('pop');
  armTalentGuard();
  sfx('card');
  // PC : la souris est libérée pour permettre le clic sur une carte, sans mettre le jeu en pause (pendingUnlock).
  if (input.locked) { camState.pendingUnlock = true; exitPointerLock(); }
}

function renderTalentOffer() {
  dom.talentCards.innerHTML = '';
  const elemOnly = offerMode === 'normal' && currentOffer.length > 0 && currentOffer.every((c) => c.cat === 'elem');
  const classic = offerMode === 'normal' && currentOffer.length > 0 && currentOffer.every((c) => c.v250);
  dom.levelCards.classList.toggle('elem-only', elemOnly);
  dom.levelCards.classList.toggle('classic-only', classic);
  dom.talentCards.classList.toggle('two', currentOffer.length === 2 && !elemOnly);
  dom.talentCards.classList.toggle('one', currentOffer.length === 1);
  dom.talentCards.classList.toggle('v250-elem-row', elemOnly);
  dom.talentCards.classList.toggle('v250-bonus-row', classic);
  currentOffer.forEach((card, i) => {
    const btn = document.createElement('button');
    btn.type = 'button'; btn.dataset.index = String(i); btn.dataset.cat = card.cat;
    btn.style.animationDelay = `${i * 0.05}s`;
    if (elemOnly) {
      // Niveaux 1, 4, 7 : uniquement l'icône de l'élément de base, rien en dessous.
      btn.className = 'talent-card v250-elem-card'; btn.setAttribute('aria-label', card.name);
      btn.innerHTML = `<img class="v250-elem-img" src="${card.asset}" alt="${card.name}" draggable="false" />`;
    } else if (classic) {
      // Autres niveaux : une image, un nom court, un chiffre. Rien d'autre.
      btn.className = 'talent-card v250-bonus-card';
      btn.setAttribute('aria-label', `${card.name} ${card.number}`);
      btn.innerHTML = `<span class="v250-bonus-ico"><img src="${card.icon}" alt="" draggable="false" /></span><span class="v250-bonus-name">${card.name}</span><span class="v250-bonus-val">${card.number}</span>`;
    } else {
      const R = RARITIES[card.rarity] || RARITIES[0];
      btn.className = `talent-card rarity-${R.css}`;
      const pips = card.pips ? `<span>Rang ${card.pips.n}/${card.pips.max}</span><span class="tc-pips">${Array.from({ length: card.pips.max }, (_, k) => `<i class="${k < card.pips.n ? 'on' : ''}"></i>`).join('')}</span>` : '<span>Soin immédiat</span>';
      btn.innerHTML = `<span class="tc-key">${i + 1}</span><span class="tc-rarity">${R.label}</span><span class="tc-glyph">${card.asset ? imgTag(card.asset, 'tc-ico-img', card.name) : talentIcon(card.icon)}</span><div class="tc-name">${card.name}</div><div class="tc-cat">${card.catLabel}</div><p class="tc-desc">${card.desc}</p><div class="tc-foot">${pips}</div>`;
    }
    btn.addEventListener('click', (e) => { e.preventDefault(); e.stopPropagation(); chooseTalent(i); });
    dom.talentCards.appendChild(btn);
  });
}

function applyCard(p, card) {
  if (card.v250) {
    applyV250Bonus(p, card.key);
    showToast(`${card.name} : ${card.number}`, 'good');
    updateHud(true);
    return;
  }
  if (card.cat === 'elem') {
    // Choix d'élément en partie : l'élément choisi remplit le prochain emplacement (1, 4 ou 7).
    const idx = p.loadout.length;
    if (idx >= 3 || !ELEMENTS[card.key]) return;
    p.loadout[idx] = card.key;
    if (grimoireMatchPicks.length > idx) grimoireMatchPicks.length = idx;
    grimoireMatchPicks.push(card.key);
    p.comboKey = comboKeyResolved(p.loadout);
    p.slot3Unlocked = p.loadout.length >= 3; p.selectedSlot3 = p.loadout.length >= 3;
    pendingElemChoices = Math.max(0, pendingElemChoices - 1);
    const cb = comboOf(p);
    if (idx === 0) showToast(`Premier élément : ${ELEMENTS[card.key].name} — ${cb.name}.`, 'gold');
    else { showToast(`${idx === 1 ? 'Deuxième' : 'Troisième'} élément : ${ELEMENTS[card.key].name} — ${cb.name} !`, 'gold'); rememberCombo(cb); announceCombo(cb); }
    sfx('levelup'); flashScreen('gold'); tutComplete('element');
    updateHud(true);
    return;
  }
  if (card.cat === 'power') {
    applyPowerCard(p, card.key);
    if (card.key === 'surcharge') { showToast('Surcharge élémentaire débloquée : touche E ou bouton Surcharge !', 'gold'); flashScreen('gold'); }
    else if (card.key === 'secondWind') showToast('Second souffle : vous reviendrez une fois avec 35 % de vie.', 'gold');
    else showToast(`${card.name} obtenu !`, 'good');
  } else if (card.cat === 'heal') {
    p.hp = Math.min(p.maxHp, p.hp + Math.round((card.pct || HEAL_PCT[card.rarity] || 0.3) * p.maxHp));
  } else if (card.cat === 'slot3') {
    unlockSlot3(p, 'chest');
  } else if (card.cat === 'dash') {
    applyPowerCard(p, 'dashElem');
    showToast('Dash élémentaire renforcé !', 'gold');
  } else if (card.cat === 'level') {
    gainXp(p, Math.max(1, xpNeedFor(p, p.level) - p.xp));
    showToast('Niveau gratuit obtenu !', 'gold');
  }
  p.dashCdMax = getDashMax(p);
}

function resolveTalentChoice(index, force = false) {
  if (state !== 'playing' || !player || !currentOffer.length) return false;
  if (!force && performance.now() < offerGuardUntil) return false;
  const card = currentOffer[index];
  if (!card) return false;
  applyCard(player, card);
  sfx('talent');
  if (offerMode === 'chest') {
    offerMode = 'normal'; currentOffer = [];
    if (pendingLevelUps > 0 && state === 'playing') presentTalentOffer('normal');
    else {
      dom.levelCards.classList.add('hidden');
      dom.talentCards.classList.remove('arming', 'pop');
      /* vue du dessus : pas de capture souris */
    }
  } else {
    pendingLevelUps = Math.max(0, pendingLevelUps - 1);
    if (pendingChestOffer && state === 'playing') { pendingChestOffer = false; presentTalentOffer('chest'); }
    else if (pendingLevelUps > 0) {
      presentTalentOffer('normal');
    } else {
      currentOffer = []; offerMode = 'normal';
      dom.levelCards.classList.add('hidden');
      dom.talentCards.classList.remove('arming', 'pop');
      /* vue du dessus : pas de capture souris */
    }
  }
  // Vague 243 : le choix d'un élément (étape « element ») ne valide plus l'étape « talent » par le même clic
  // quand une carte de bonus est déjà en attente (avant, l'étape bonus était sautée et l'offre restait affichée).
  if (card.cat !== 'elem') tutComplete('talent');
  if (tut.active) updateTutorialUI();
  updateHud(true);
  return true;
}
function chooseTalent(index) { return resolveTalentChoice(index, false); }

function getBuildTags(e) {
  const tags = [];
  const combo = comboOf(e);
  const cEls = combo.triple || combo.pair || [combo.key];
  tags.push(`${cEls.map((k) => (ELEMENTS[k] ? ELEMENTS[k].name : 'Neutre')).join(' + ')} · ${combo.name}`);
  for (const key of Object.keys(POWER_DEFS)) if ((e.pw[key] || 0) > 0) tags.push(`${POWER_DEFS[key].name}${POWER_DEFS[key].max > 1 ? ' ×' + e.pw[key] : ''}`);
  return tags;
}

/* ---------- Écran de pause : combinaison et pouvoirs de la partie ---------- */
function renderTreeScreen() {
  if (!player || !dom.treeBonuses) return;
  const p = player, combo = comboOf(p);
  dom.treeLevel.textContent = `Niveau ${p.level}`;
  const cEls = combo.triple || combo.pair || [combo.key];
  let html = `<span class="tree-bonus" style="border-color:${combo.css};color:${combo.css}">${talentIcon(combo.icon)}${cEls.map((k) => (ELEMENTS[k] ? ELEMENTS[k].name : 'Neutre')).join(' + ')} · ${combo.name}</span>`;
  for (const key of Object.keys(POWER_DEFS)) {
    const n = p.pw[key] || 0;
    if (n > 0) {
      const def = POWER_DEFS[key];
      html += `<span class="tree-bonus" title="${def.name}">${talentIcon(def.icon)}${def.name}<b>${def.max > 1 ? '×' + n + '/' + def.max : ''}</b></span>`;
    }
  }
  html += `<span class="tree-bonus" title="Objectif">Objectif · ${p.alt < 2 ? 'monter et survivre' : 'dernier mage debout'}</span>`;
  dom.treeBonuses.innerHTML = html;
}

/* =====================================================================
   INTERFACE : MENU, COLLECTION, INVENTAIRE, PARAMÈTRES, CONFIRMATION
   ===================================================================== */
/* v255 : aperçu du héros dans « Héros & tenues » — UN SEUL personnage (le skin du héros sélectionné, en grand),
   gris s'il n'est pas possédé. Plus d'images empilées (skin + armure + arme). */
function refreshMenuUI() {
  refreshAccountUI();
  renderMenuHero();
  refreshDevSettings();
}
function passiveShortText(c) {
  const p = c.passive || {}, out = [];
  if (p.dmgPct) out.push(`+${p.dmgPct} % dégâts`);
  if (p.hpPct) out.push(`+${p.hpPct} % PV`);
  if (p.xpPct) out.push(`+${p.xpPct} % XP`);
  if (p.armorPct) out.push(`−${p.armorPct} % subis`);
  if (p.speedPct) out.push(`+${p.speedPct} % vitesse`);
  if (p.critPct) out.push(`+${p.critPct} % critique`);
  if (p.regen) out.push(`+${String(p.regen).replace('.', ',')} PV/s`);
  if (p.focusPct) out.push(`−${p.focusPct} % recharge`);
  if (p.lifestealPct) out.push(`+${p.lifestealPct} % vol de vie`);
  return out.join(' · ');
}
/* v260 : icônes SVG vectorielles (aucun glyphe Unicode d'icône : plus de « ! » selon les polices). */
const SVG_LOCK = '<svg class="ico ico-lock" viewBox="0 0 24 24" aria-hidden="true"><rect x="5" y="10.4" width="14" height="10.2" rx="2.4" fill="currentColor"/><path d="M8 10.4V8a4 4 0 0 1 8 0v2.4" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"/><circle cx="12" cy="15.4" r="1.6" fill="#0a1620"/></svg>';
const SVG_CHECK = '<svg class="ico ico-check" viewBox="0 0 24 24" aria-hidden="true"><path d="M4.6 12.6l5 5 9.8-11" fill="none" stroke="currentColor" stroke-width="3.2" stroke-linecap="round" stroke-linejoin="round"/></svg>';
const SVG_CROWN = '<svg class="ico ico-crown" viewBox="0 0 24 24" aria-hidden="true"><path d="M3 8l4.6 3.6L12 5l4.4 6.6L21 8l-1.8 10H4.8z" fill="currentColor"/></svg>';
const SVG_STAR = '<svg class="ico ico-star" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 2.6l2.9 5.9 6.5.9-4.7 4.6 1.1 6.5L12 17.4 6.2 20.5l1.1-6.5L2.6 9.4l6.5-.9z" fill="currentColor"/></svg>';
const SVG_FS_ENTER = '<svg class="ico ico-fs" viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M4 9V4.5h5M20 9V4.5h-5M4 15v4.5h5M20 15v4.5h-5"/></svg>';
const SVG_FS_EXIT = '<svg class="ico ico-fs" viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M9 4.5V9H4.5M15 4.5V9h4.5M9 19.5V15H4.5M15 19.5V15h4.5"/></svg>';
const SVG_PAUSE = '<svg class="ico ico-pause" viewBox="0 0 24 24" aria-hidden="true"><rect x="6" y="4.5" width="4.2" height="15" rx="1.3" fill="currentColor"/><rect x="13.8" y="4.5" width="4.2" height="15" rx="1.3" fill="currentColor"/></svg>';
const SVG_PLAY = '<svg class="ico ico-play" viewBox="0 0 24 24" aria-hidden="true"><path d="M7.5 4.6v14.8L20 12z" fill="currentColor"/></svg>';
/* v259 : icônes + chiffres essentiels seulement (plus de phrases de description). */
function charPowerListHtml(ch) {
  const items = [];
  if (ch.rarity >= 1 && ch.passiveText) items.push(`<span class="pw-item passive"><img class="pw-ico" src="${POWER_ICON.hp}" alt="" draggable="false"/><span class="pw-copy"><b>Passif</b><small>${passiveShortText(ch)}</small></span></span>`);
  for (const pw of ch.powers) items.push(`<span class="pw-item active" data-kind="${pw.kind}"><img class="pw-ico" src="${pw.icon}" alt="" draggable="false"/><span class="pw-copy"><b>${pw.name}</b><small>${pw.cd} s</small></span></span>`);
  if (!items.length) items.push(`<span class="pw-item active" data-kind="base"><img class="pw-ico" src="${POWER_ICON.dmg}" alt="" draggable="false"/><span class="pw-copy"><b>Attaque élémentaire</b><small>Tir de base</small></span></span><span class="pw-item passive" data-kind="dash"><img class="pw-ico" src="${POWER_ICON.speed}" alt="" draggable="false"/><span class="pw-copy"><b>Dash</b><small>Esquive rapide</small></span></span>`);
  return items.join('');
}
function refreshLevelChip() {
  const n = currentLevel(), def = MAP_DEFS[n - 1] || MAP_DEFS[0];
  const chip = $('menu-level-chip'); if (!chip) return;
  chip.dataset.level = String(n);
  const num = $('menu-level-num'); if (num) num.textContent = 'N' + n;
  const nm = $('menu-level-name'); if (nm) nm.textContent = def ? def.name : '';
}
function renderMenuHero() {
  const ch = charById(playerCharacterKey());
  const img = $('menu-hero-img');
  if (img) { img.src = skinCutPath(ch.key, 'avant'); img.alt = ch.name; }
  const rar = $('menu-char-rarity'); if (rar) { rar.innerHTML = `<img src="${rarityAsset(ch.rarity)}" alt="" draggable="false"/><span>${ch.rarityLabel}</span>`; rar.style.color = ch.rarityCss; rar.style.borderColor = ch.rarityCss; }
  if (dom.menuCharName) { dom.menuCharName.textContent = ch.name; dom.menuCharName.style.color = ch.rarityCss; }
  if (dom.menuCharPassive) { dom.menuCharPassive.textContent = ''; dom.menuCharPassive.classList.add('hidden'); }
  const pw = $('menu-char-powers'); if (pw) pw.innerHTML = charPowerListHtml(ch);
  if (dom.menuCollectionCount) dom.menuCollectionCount.textContent = `${profile.characters.length} / ${CHARACTERS.length}`;
  refreshLevelChip();
}

let confirmAction = null;
function hideConfirm() { if (dom.confirmModal) dom.confirmModal.classList.add('hidden'); confirmAction = null; }
function askConfirm(kicker, title, text, yesLabel, onYes, noLabel) {
  dom.confirmKicker.textContent = kicker; dom.confirmTitle.textContent = title; dom.confirmText.textContent = text; dom.confirmYes.textContent = yesLabel || 'Confirmer';
  if (dom.confirmNo) dom.confirmNo.textContent = noLabel || 'Annuler';
  confirmAction = onYes; dom.confirmModal.classList.remove('hidden');
}
/* v259 : les skins s'obtiennent uniquement dans les coffres. Aucun achat direct, aucun prix affiché. */
/* v262 : fiche d'un héros non possédé — personnage en gris, aucun bouton d'achat, mention des coffres uniquement. */
function renderCollectionBuy(ch, ownedSel) {
  if (!dom.collectionBuy) return;
  dom.collectionBuy.innerHTML = ownedSel ? '' : `<span class="collection-lock-note">${SVG_LOCK}<span>À débloquer dans les coffres</span></span>`;
}
function closeSubPanels() {
  for (const el of [dom.collection, dom.inventory, dom.settings, dom.combos, dom.grimoire, dom.rewards, dom.missions, dom.levels, dom.confirmModal]) if (el) el.classList.add('hidden');
  document.body.classList.remove('sub-open');
  confirmAction = null;
  if (typeof stopGrimoireAnim === 'function') stopGrimoireAnim();
}
/* Écran simple des combinaisons découvertes (menu) : 10 combinaisons à 3 éléments + rappel des 6 à 2 éléments. */
function combosFoundSet() {
  const s = new Set(Array.isArray(profile.combosFound) ? profile.combosFound : []);
  for (const k of discoveredCombos) s.add(k);
  return s;
}
function renderCombosScreen() {
  if (!dom.combosGrid) return;
  const found = combosFoundSet();
  const n3 = TRIPLE_COMBO_LIST.filter((k) => found.has(k)).length;
  if (dom.combosCount) dom.combosCount.textContent = `${n3} / 10`;
  let html = '';
  for (const k of TRIPLE_COMBO_LIST) {
    const c = COMBOS[k], ok = found.has(k);
    const icons = c.triple.map((el) => `<span class="cmb-el" style="color:${ELEMENTS[el].css}">${ELEMENTS[el].name}</span>`).join('<i>+</i>');
    html += `<article class="combo-tile ${ok ? 'found' : 'unknown'}" style="--cc:${c.css}">
      <div class="cmb-glyph">${ok ? talentIcon(c.icon) : '?'}</div>
      <div class="cmb-body"><div class="cmb-tag">${icons}</div><strong class="cmb-name">${ok ? c.name : 'Combinaison inconnue'}</strong><p class="cmb-desc">${ok ? c.desc : 'Découvrez-la en jeu pour révéler son nom et son effet.'}</p></div></article>`;
  }
  html += `<div class="combo-two-line"><span>À 2 éléments (6) :</span>${ELEM_COMBO_LIST.map((k) => { const c = COMBOS[k], ok = found.has(k); return `<b class="${ok ? 'ok' : ''}" style="color:${c.css}">${c.name}</b>`; }).join('')}</div>`;
  dom.combosGrid.innerHTML = html;
}
/* =====================================================================
   GRIMOIRE EN CERCLES RUNIQUES : 20 emplacements
   ===================================================================== */
const GR_RING_R = { 1: 0.186, 4: 0.322, 7: 0.442 };
const GR_TRIPLE_OFFSET = 27;
const GR_PATH_MARKS = [
  'M0 -9 L0 9 M0 -4 L6 0', 'M-5 -9 L0 -2 L5 -9 M-5 2 L5 2 M0 -2 L0 9', 'M-5 9 L0 -9 L5 9 M-3 3 L3 3',
  'M-5 -9 L-5 9 M-5 -9 L5 0 L-5 4', 'M5 -9 L-5 0 L5 9 M-5 0 L5 0', 'M-5 -9 L5 -9 L-5 9 L5 9',
  'M0 -9 L5 0 L0 9 L-5 0 Z', 'M-5 9 L0 -9 L5 9 M0 0 L5 0'
];
const GRIMOIRE_NODES = (() => {
  const mk = (id, key, kind, level, ring, angle, recipe, label, color) => ({
    id, key, kind, level, ring, angle, radius: ring ? GR_RING_R[ring] : 0, recipe, elements: [...new Set(recipe)], label,
    color: color || COMBOS[key].css
  });
  return [
    mk('base', 'base', 'base', 0, 0, 0, [], 'Aucun élément', '#d8e0e8'),
    mk('feu', 'feu', 'single', 1, 1, -90, ['feu'], 'Feu', '#ffb066'),
    mk('vent', 'vent', 'single', 1, 1, 30, ['vent'], 'Vent', '#c4ffe4'),
    mk('eau', 'eau', 'single', 1, 1, 150, ['eau'], 'Eau', '#8fd8ff'),
    mk('ff', 'ff', 'pair', 4, 4, -90, ['feu', 'feu'], COMBOS.ff.name),
    mk('vv', 'vv', 'pair', 4, 4, 30, ['vent', 'vent'], COMBOS.vv.name),
    mk('ee', 'ee', 'pair', 4, 4, 150, ['eau', 'eau'], COMBOS.ee.name),
    mk('fv', 'fv', 'pair', 4, 4, -30, ['feu', 'vent'], COMBOS.fv.name),
    mk('ev', 'ev', 'pair', 4, 4, 90, ['vent', 'eau'], COMBOS.ev.name),
    mk('fe', 'fe', 'pair', 4, 4, 210, ['feu', 'eau'], COMBOS.fe.name),
    mk('fff', 'fff', 'triple', 7, 7, -90, ['feu', 'feu', 'feu'], COMBOS.fff.name),
    mk('vvv', 'vvv', 'triple', 7, 7, 30, ['vent', 'vent', 'vent'], COMBOS.vvv.name),
    mk('eee', 'eee', 'triple', 7, 7, 150, ['eau', 'eau', 'eau'], COMBOS.eee.name),
    mk('ffv', 'ffv', 'triple', 7, 7, -30 - GR_TRIPLE_OFFSET, ['feu', 'feu', 'vent'], COMBOS.ffv.name),
    mk('vvf', 'vvf', 'triple', 7, 7, -30 + GR_TRIPLE_OFFSET, ['vent', 'vent', 'feu'], COMBOS.vvf.name),
    mk('vve', 'vve', 'triple', 7, 7, 90 - GR_TRIPLE_OFFSET, ['vent', 'vent', 'eau'], COMBOS.vve.name),
    mk('eev', 'eev', 'triple', 7, 7, 90 + GR_TRIPLE_OFFSET, ['eau', 'eau', 'vent'], COMBOS.eev.name),
    mk('eef', 'eef', 'triple', 7, 7, 210 - GR_TRIPLE_OFFSET, ['eau', 'eau', 'feu'], COMBOS.eef.name),
    mk('ffe', 'ffe', 'triple', 7, 7, 210 + GR_TRIPLE_OFFSET, ['feu', 'feu', 'eau'], COMBOS.ffe.name),
    mk('fev', 'fev', 'triple', 7, 7, -30, ['feu', 'eau', 'vent'], 'Éther')
  ];
})();
let grimoireSelected = null;
let grimoireMatchPicks = [];
/* v253 : Équilibre d'Éther (fev) est placé en haut à droite, bien en dehors du cercle runique. */
const GR_OUTSIDE_POS = { fev: { x: 92, y: 7 } };
function grimoireNode(id) { return GRIMOIRE_NODES.find((n) => n.id === id) || null; }
function grimoireDef(node) { return node && (node.kind === 'base' || node.kind === 'single') ? BASIC_SPELLS[node.key] : COMBOS[node.key]; }
function grimoireReq(node) { return node ? node.recipe.slice() : []; }
/* Éléments choisis en partie pendant la manche en cours : état d'affichage seulement, aucun niveau de compte. */
function grimoireChosenElements() {
  // v253 : les choix comptent les répétitions (Vent, Vent, Vent = 3 choix).
  return grimoireMatchPicks.filter((e) => ELEMENTS[e]);
}
/* v253 : un pouvoir est en couleur seulement s'il a été utilisé au moins une fois en partie (ou mode développeur). */
function markSpellUsed(key) {
  if (!key) return false;
  if (!Array.isArray(profile.spellsUsed)) profile.spellsUsed = [];
  if (profile.spellsUsed.includes(key)) return false;
  profile.spellsUsed.push(key); saveProfile(); return true;
}
function grimoireAvailable(node) {
  if (!node) return false;
  if (devModeOn()) return true; // mode développeur : tous les pouvoirs colorés
  return Array.isArray(profile.spellsUsed) && profile.spellsUsed.includes(node.key);
}
function grimoireDiscoveredCount() { return GRIMOIRE_NODES.filter((n) => grimoireAvailable(n)).length; }
function grimoireNextLevel(chosen = grimoireChosenElements()) { return chosen.length === 0 ? 1 : chosen.length === 1 ? 4 : chosen.length === 2 ? 7 : null; }
function grimoireNextLabel(chosen = grimoireChosenElements()) {
  if (chosen.length === 0) return 'Prochain choix : Niv. 1 · 1er élément';
  if (chosen.length === 1) return 'Prochain choix : Niv. 4 · 2e élément (même élément accepté)';
  if (chosen.length === 2) return 'Prochain choix : Niv. 7 · 3e élément (même élément accepté)';
  return 'Les 3 éléments sont choisis';
}
function grimoireNextNode(node, chosen) { return node.kind === 'single' && chosen.length === 0; }
function grimoirePos(node) {
  if (!node) return null;
  if (GR_OUTSIDE_POS[node.id]) return { x: GR_OUTSIDE_POS[node.id].x, y: GR_OUTSIDE_POS[node.id].y };
  if (node.angle === null || node.angle === undefined) return null;
  const rad = node.angle * Math.PI / 180;
  return { x: +(50 + Math.cos(rad) * node.radius * 100).toFixed(2), y: +(50 + Math.sin(rad) * node.radius * 100).toFixed(2) };
}
function grimoireIconHtml(node) {
  if (node.kind === 'base') return `<span class="grc-ico-svg" aria-hidden="true">${talentIcon('apprenti')}</span>`;
  return `<img class="grc-ico-img" src="${comboAsset(node.key)}" alt="" draggable="false" />`;
}
/* Pastilles colorées : « Feu ×1 » pour un élément seul, « Feu » + « Eau » pour un mélange, « Feu ×2 » + « Eau » sinon. */
function elementPillsHtml(req) {
  if (!req.length) return `<span class="grc-pill grc-pill-neutral" title="Aucun élément"><i></i><span>Aucun élément</span></span>`;
  const counts = new Map();
  for (const e of req) if (ELEMENTS[e]) counts.set(e, (counts.get(e) || 0) + 1);
  const entries = [...counts.entries()];
  const showOne = entries.length === 1;
  return entries.map(([e, n]) => `<span class="grc-pill" style="--ec:${ELEMENTS[e].css}" title="${ELEMENTS[e].name} ×${n}"><i></i><span>${ELEMENTS[e].name}${showOne || n > 1 ? ` ×${n}` : ''}</span></span>`).join('');
}
function grimoireCircleArtHtml(nextLevel) {
  const cx = 500, cy = 500, R = 492;
  const pt = (aDeg, r) => { const a = aDeg * Math.PI / 180; return [cx + Math.cos(a) * r, cy + Math.sin(a) * r]; };
  const fmt = (v) => v.toFixed(1);
  const sector = (a0, a1) => { const [x0, y0] = pt(a0, R), [x1, y1] = pt(a1, R); return `M ${cx} ${cy} L ${fmt(x0)} ${fmt(y0)} A ${R} ${R} 0 0 1 ${fmt(x1)} ${fmt(y1)} Z`; };
  const rings = [1, 4, 7].map((lvl) => `<circle class="grc-art-ring${nextLevel === lvl ? ' is-next' : ''}" cx="${cx}" cy="${cy}" r="${GR_RING_R[lvl] * 1000}" />`).join('');
  const seps = [-150, -30, 90].map((a) => { const [x, y] = pt(a, R); return `<line class="grc-art-sep" x1="${cx}" y1="${cy}" x2="${fmt(x)}" y2="${fmt(y)}" />`; }).join('');
  let runes = '';
  for (let i = 0; i < 24; i++) {
    const a = i * 15 + 7.5; const [x, y] = pt(a, 482);
    runes += `<g transform="translate(${fmt(x)} ${fmt(y)}) rotate(${fmt(a + 90)}) scale(0.5)"><path d="${GR_PATH_MARKS[i % GR_PATH_MARKS.length]}"/></g>`;
  }
  const lineRunes = [-150, -30, 90].map((a, i) => { const [x, y] = pt(a, 112); return `<g transform="translate(${fmt(x)} ${fmt(y)}) rotate(${a + 90}) scale(0.68)"><path d="${GR_PATH_MARKS[(i + 2) % GR_PATH_MARKS.length]}"/></g>`; }).join('');
  return `<svg viewBox="0 0 1000 1000" role="img" aria-label="Grand cercle runique coupé en 3 tiers égaux : rouge en haut, vert en bas à droite, bleu en bas à gauche">
    <defs>
      <radialGradient id="grcCoreGrad" cx="50%" cy="50%" r="50%"><stop offset="0%" stop-color="#102a3c"/><stop offset="100%" stop-color="#06121d"/></radialGradient>
      <linearGradient id="grcSectFeu" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stop-color="#ff4354" stop-opacity=".46"/><stop offset="100%" stop-color="#8e1826" stop-opacity=".30"/></linearGradient>
      <linearGradient id="grcSectVent" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stop-color="#3fe08b" stop-opacity=".42"/><stop offset="100%" stop-color="#0f6e46" stop-opacity=".28"/></linearGradient>
      <linearGradient id="grcSectEau" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stop-color="#4f95ff" stop-opacity=".46"/><stop offset="100%" stop-color="#173f96" stop-opacity=".30"/></linearGradient>
    </defs>
    <circle cx="500" cy="500" r="498" fill="url(#grcCoreGrad)" stroke="rgba(255,220,140,.42)" stroke-width="5"/>
    <path class="grc-art-sector" d="${sector(-150, -30)}" fill="url(#grcSectFeu)"/>
    <path class="grc-art-sector" d="${sector(-30, 90)}" fill="url(#grcSectVent)"/>
    <path class="grc-art-sector" d="${sector(90, 210)}" fill="url(#grcSectEau)"/>
    <circle class="grc-art-rim" cx="500" cy="500" r="489" />
    <circle class="grc-art-rim inner" cx="500" cy="500" r="468" />
    ${rings}${seps}${lineRunes}<g class="grc-art-runes">${runes}</g>
  </svg>`;
}
/* v250 : libellés courts lisibles sur les petites cartes du Grimoire (nom complet dans la fiche à droite). */
const GR_SHORT_LABELS = { ff: 'Boule', vv: 'Lame', ee: 'Torrent', fv: 'Tornade', ev: 'Éclats', fe: 'Vapeur', fff: 'Fournaise', vvv: 'Tempête', eee: 'Marée', ffv: 'Serpent', vvf: 'Aile', vve: 'Brume', eev: 'Givre', eef: 'Source', ffe: 'Nuage', fev: 'Éther' };
function renderGrimoire() {
  if (!dom.grimoireNodes) return;
  const chosen = grimoireChosenElements();
  const nextLevel = grimoireNextLevel(chosen);
  if (dom.grimoireCircleArt) dom.grimoireCircleArt.innerHTML = grimoireCircleArtHtml(nextLevel);
  dom.grimoireNodes.innerHTML = GRIMOIRE_NODES.filter((n) => n.angle !== null).map((node) => {
    const pos = grimoirePos(node);
    const avail = grimoireAvailable(node, chosen);
    const isBase = node.kind === 'base';
    const isNext = grimoireNextNode(node, chosen);
    const def = grimoireDef(node);
    const req = grimoireReq(node);
    const pills = isBase ? '' : `<span class="grc-node-pills">${elementPillsHtml(req)}</span>`;
    const outside = !!GR_OUTSIDE_POS[node.id];
    const aria = `${node.label}${def && def.name !== node.label ? ` (${def.name})` : ''} — niveau ${node.level} en partie — ${outside ? 'hors du cercle, en haut à droite — ' : ''}${avail ? 'en couleur' : 'en gris'}`;
    const rot = 0; // v250 : toutes les cartes du Grimoire restent à l'endroit (texte horizontal)
    const cls = ['grc-node', isBase ? 'grc-node-base' : `grc-lvl-${node.level}`, avail ? 'is-found' : 'is-locked', outside && 'grc-node-outside', grimoireSelected === node.id && 'sel', isNext && 'is-next'].filter(Boolean).join(' ');
    return `<button class="${cls}" type="button" data-node="${node.id}" style="--x:${pos.x}%;--y:${pos.y}%;--nc:${node.color};--rot:${rot}deg" aria-label="${aria}" aria-pressed="${grimoireSelected === node.id}">
      <span class="grc-node-ic" aria-hidden="true">${grimoireIconHtml(node)}</span>
      <strong class="grc-node-nm"><span class="nm-full">${node.label}</span><span class="nm-short">${GR_SHORT_LABELS[node.id] || node.label}</span></strong>${pills}
    </button>`;
  }).join('');
  if (dom.grimoireProgress) dom.grimoireProgress.textContent = grimoireNextLabel(chosen);
  if (dom.grimoireBanner) dom.grimoireBanner.textContent = `Cercle runique · ${grimoireDiscoveredCount()}/20 pouvoirs utilisés · ${chosen.length}/3 choix`;
  const onPick = (e) => { e.stopPropagation(); openGrimoireSheet(e.currentTarget.dataset.node); };
  for (const b of dom.grimoireNodes.querySelectorAll('.grc-node')) b.addEventListener('click', onPick);
  if (grimoireSelected) openGrimoireSheet(grimoireSelected);
}

function openGrimoire() {
  if (state !== 'menu' || !dom.grimoire) return;
  closeSubPanels();
  document.body.classList.add('sub-open');
  dom.grimoire.classList.remove('hidden');
  grimoireSelected = 'base';
  renderGrimoire();
}
function grimoireSheetRefreshSelection() {
  if (dom.grimoireNodes) for (const b of dom.grimoireNodes.querySelectorAll('.grc-node')) {
    const on = b.dataset.node === grimoireSelected;
    b.classList.toggle('sel', on); b.setAttribute('aria-pressed', String(on));
  }
}
function openGrimoireSheet(nodeId) {
  const node = grimoireNode(nodeId); if (!node || !dom.grimoireSheetBody) return;
  const def = grimoireDef(node); if (!def) return;
  grimoireSelected = nodeId;
  grimoireSheetRefreshSelection();
  const chosen = grimoireChosenElements();
  const avail = grimoireAvailable(node, chosen);
  const req = grimoireReq(node);
  const fmtN = (v) => String(Math.round(v * 100) / 100).replace('.', ',');
  const dmgTxt = (node.kind === 'base' || node.kind === 'single') ? fmtN(def.dmg) : def.key === 'vvf' ? `${fmtN(def.dmg)} × 5 lames` : def.zoneT ? `${fmtN(def.dmg)} + ${fmtN(def.dmg)}/tick` : fmtN(def.dmg);
  const lvlNote = node.kind === 'base' ? 'Attaque de base · aucun élément' : node.kind === 'single' ? `1er élément · ${node.label}` : GR_OUTSIDE_POS[node.id] ? 'Hors du cercle · en haut à droite · triple' : node.kind === 'pair' ? '2e élément · double' : '3e élément · triple';
  const stateTxt = avail ? 'Utilisé en partie' : 'Jamais utilisé';
  const alias = def.name !== node.label ? `<span class="grc-sheet-alias">${node.label}</span>` : '';
  dom.grimoireSheetBody.innerHTML = `
    <div class="grc-sheet-head" style="--nc:${node.color}">
      <span class="grc-sheet-ic" aria-hidden="true">${grimoireIconHtml(node)}</span>
      <div class="grc-sheet-title">
        <small>Niveau ${node.level} en partie · ${lvlNote}</small>
        <h3>${def.name}</h3>
        ${alias}
      </div>
      <span class="grc-state ${avail ? 'ok' : 'locked'}">${stateTxt}</span>
    </div>
    <div class="grc-sheet-recipe"><span class="grc-k">Recette</span><div class="grc-sheet-pills">${elementPillsHtml(req)}</div></div>
    <p class="grc-sheet-desc">${def.desc}</p>
    <div class="grc-anim-wrap"><canvas id="grimoire-anim" class="grc-anim" width="640" height="240" aria-label="Animation de ${def.name}"></canvas></div>
    <div class="grc-sheet-stats">
      <div><span>Dégâts</span><strong>${dmgTxt}</strong></div>
      <div><span>Portée</span><strong>${fmtN(def.range)} m</strong></div>
      <div><span>Recharge</span><strong>${fmtN(def.cd)} s</strong></div>
      <div><span>Obtention</span><strong>Niveau ${node.level} en partie</strong></div>
    </div>`;
  startGrimoireAnim(def.key);
}
/* =====================================================================
   v251 — ANIMATION DE CHAQUE POUVOIR DANS SA FICHE DU GRIMOIRE
   Le projectile part, touche la cible, puis produit son effet (zone, poussée, gel, soin…)
   ===================================================================== */
const SPELL_ANIM_DEFS = {
  base: { mode: 'bolt', c1: '#ffe2b0', c2: '#ffd27a' },
  feu: { mode: 'bolt', c1: '#ffb066', c2: '#ff5a1f', trail: true },
  eau: { mode: 'droplet', c1: '#8fd8ff', c2: '#2f8bff' },
  vent: { mode: 'blade', c1: '#c4ffe4', c2: '#8ff0c4' },
  ff: { mode: 'bomb', c1: '#ffb066', c2: '#ff5a1f', radius: 52 },
  ee: { mode: 'jet', c1: '#8fd8ff', c2: '#2f8bff', push: true },
  vv: { mode: 'blade', c1: '#c4ffe4', c2: '#8ff0c4', fast: true, pierce: true },
  fe: { mode: 'cloud', c1: '#f1f7fa', c2: '#ffb066', radius: 50, tint: '#bfe9ff' },
  fv: { mode: 'tornado', c1: '#ffc27a', c2: '#ff6a1f', radius: 40 },
  ev: { mode: 'fan', count: 3, c1: '#b6f2ff', c2: '#7fe6ff', freeze: true },
  fff: { mode: 'nova', c1: '#ff7a45', c2: '#ff3a1f', radius: 70 },
  eee: { mode: 'wave', c1: '#7cc4ff', c2: '#2f8bff', push: true },
  vvv: { mode: 'dash', c1: '#d6fff0', c2: '#aef7e2' },
  ffe: { mode: 'cloud', c1: '#ffb27a', c2: '#ff5a1f', radius: 58, embers: true },
  ffv: { mode: 'serpent', c1: '#ffa64d', c2: '#ff6a1f' },
  eef: { mode: 'geyser', c1: '#9ceaff', c2: '#54e0ff' },
  eev: { mode: 'fan', count: 5, c1: '#c2f4ff', c2: '#8fe9ff', freeze: true },
  vvf: { mode: 'fan', count: 5, c1: '#ffd08a', c2: '#ffb347', flame: true },
  vve: { mode: 'vortex', c1: '#c8ecff', c2: '#9fd9ff', radius: 54 },
  fev: { mode: 'orb', c1: '#e6c8ff', c2: '#c27dff', radius: 58, heal: true }
};
let grcAnimRAF = 0, grcAnimStart = 0, grcAnimKey = '', grcAnimFrames = 0, grcAnimT = 0;
function stopGrimoireAnim() {
  if (grcAnimRAF) cancelAnimationFrame(grcAnimRAF);
  grcAnimRAF = 0; grcAnimKey = '';
}
function startGrimoireAnim(key) {
  stopGrimoireAnim();
  const cv = $('grimoire-anim'); const cfg = SPELL_ANIM_DEFS[key];
  if (!cv || !cfg) return;
  const ctx = cv.getContext('2d'); if (!ctx) return;
  grcAnimKey = key; grcAnimStart = performance.now(); grcAnimFrames = 0; grcAnimT = 0; cv.dataset.key = key;
  const W = cv.width, H = cv.height, DUR = 2.6;
  const draw = (now) => {
    if (!cv.isConnected || !dom.grimoire || dom.grimoire.classList.contains('hidden')) { stopGrimoireAnim(); return; }
    if (grcAnimKey !== key) return;
    const t = ((now - grcAnimStart) / 1000 % DUR) / DUR;
    grcAnimT = t; grcAnimFrames++;
    drawSpellAnim(ctx, W, H, cfg, t, now / 1000);
    grcAnimRAF = requestAnimationFrame(draw);
  };
  grcAnimRAF = requestAnimationFrame(draw);
}
function animRgba(hex, a) {
  const h = String(hex || '#ffffff').replace('#', ''); const n = parseInt(h.length === 3 ? h.split('').map((c) => c + c).join('') : h, 16);
  return `rgba(${(n >> 16) & 255},${(n >> 8) & 255},${n & 255},${a})`;
}
function animCircle(ctx, x, y, r, fill, stroke, lw) {
  ctx.beginPath(); ctx.arc(x, y, Math.max(0, r), 0, Math.PI * 2);
  if (fill) { ctx.fillStyle = fill; ctx.fill(); }
  if (stroke) { ctx.strokeStyle = stroke; ctx.lineWidth = lw || 2; ctx.stroke(); }
}
function animMage(ctx, x, groundY, cfg, t, active) {
  // Mage lanceur : chapeau, robe, bâton et orbe (couleur du sort).
  const robe = '#254b74', robe2 = '#143252', skin = '#f0d2b2';
  const bob = Math.sin(t * Math.PI * 18) * 1.2;
  ctx.save(); ctx.translate(x, groundY);
  ctx.fillStyle = 'rgba(0,0,0,.35)'; ctx.beginPath(); ctx.ellipse(0, 3, 34, 8, 0, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = robe2; ctx.beginPath(); ctx.moveTo(-24, 0); ctx.quadraticCurveTo(-20, -62, 0, -74); ctx.quadraticCurveTo(20, -62, 24, 0); ctx.closePath(); ctx.fill();
  ctx.fillStyle = robe; ctx.beginPath(); ctx.moveTo(-18, 0); ctx.quadraticCurveTo(-13, -52, 0, -66); ctx.quadraticCurveTo(13, -52, 18, 0); ctx.closePath(); ctx.fill();
  animCircle(ctx, 0, -84 + bob, 13, skin, 'rgba(10,20,35,.8)', 2);
  ctx.fillStyle = robe2; ctx.beginPath(); ctx.ellipse(0, -96 + bob, 25, 7, 0, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.moveTo(-15, -97 + bob); ctx.quadraticCurveTo(-4, -128 + bob, 14, -120 + bob); ctx.quadraticCurveTo(5, -112 + bob, 15, -97 + bob); ctx.closePath(); ctx.fill();
  ctx.fillStyle = cfg.c1; ctx.beginPath(); ctx.ellipse(0, -100 + bob, 16, 3.5, 0, 0, Math.PI * 2); ctx.fill();
  // Bâton à droite.
  ctx.strokeStyle = '#b98a54'; ctx.lineWidth = 5; ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(30, 2); ctx.lineTo(38, -112 + bob); ctx.stroke();
  const glow = active ? 1 : 0.65;
  animCircle(ctx, 38, -114 + bob, active ? 14 + Math.sin(t * 70) * 2 : 10, animRgba(cfg.c1, 0.22 * glow), null);
  animCircle(ctx, 38, -114 + bob, active ? 7.5 : 6, cfg.c1, cfg.c2, 2);
  ctx.restore();
  return { tipX: x + 38, tipY: groundY - 114 + bob };
}
function animTarget(ctx, x, groundY, cfg, t, hitAge, status) {
  // Cible d'entraînement : cristal runique sur socle ; réagit à l'impact (recul, gel, éjection, brûlure).
  const push = status.push ? Math.min(1, Math.max(0, hitAge / 0.12)) * 18 : 0;
  const launch = status.launch ? Math.max(0, Math.sin(Math.min(1, Math.max(0, hitAge / 0.42)) * Math.PI)) * 54 : 0;
  const x2 = x + push;
  ctx.save(); ctx.translate(x2, groundY);
  // Cercle runique au sol.
  ctx.save(); ctx.scale(1, 0.32); ctx.strokeStyle = animRgba(cfg.c2, 0.55); ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(0, 0, 46, 0, Math.PI * 2); ctx.stroke(); ctx.setLineDash([8, 7]); ctx.strokeStyle = animRgba(cfg.c1, 0.4); ctx.beginPath(); ctx.arc(0, 0, 58, 0, Math.PI * 2); ctx.stroke(); ctx.restore();
  ctx.translate(0, -launch);
  // Socle.
  ctx.fillStyle = '#172f49'; ctx.beginPath(); ctx.ellipse(0, 0, 27, 8, 0, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#285274'; ctx.beginPath(); ctx.moveTo(-22, 0); ctx.lineTo(-14, -28); ctx.lineTo(14, -28); ctx.lineTo(22, 0); ctx.closePath(); ctx.fill();
  // Corps cristal.
  const flash = hitAge >= 0 && hitAge < 0.12;
  ctx.fillStyle = flash ? '#ffffff' : '#3b78ba'; ctx.strokeStyle = '#9fe0ff'; ctx.lineWidth = 2.5;
  ctx.beginPath(); ctx.moveTo(0, -92); ctx.lineTo(19, -58); ctx.lineTo(13, -28); ctx.lineTo(-13, -28); ctx.lineTo(-19, -58); ctx.closePath(); ctx.fill(); ctx.stroke();
  ctx.strokeStyle = 'rgba(220,246,255,.75)'; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.moveTo(0, -86); ctx.lineTo(0, -32); ctx.moveTo(-16, -58); ctx.lineTo(16, -58); ctx.stroke();
  animCircle(ctx, 0, -64, 7, flash ? '#ffffff' : cfg.c1, 'rgba(10,25,45,.8)', 2);
  // Effets d'état sur la cible.
  if (status.freeze && hitAge >= 0 && hitAge < 0.48) {
    ctx.strokeStyle = animRgba('#c9f4ff', 0.9); ctx.lineWidth = 2.5;
    for (let i = 0; i < 5; i++) { const a = i * 1.257 + 0.4; ctx.beginPath(); ctx.moveTo(Math.cos(a) * 20, -55 + Math.sin(a) * 34); ctx.lineTo(Math.cos(a) * 38, -55 + Math.sin(a) * 52); ctx.stroke(); }
    ctx.fillStyle = 'rgba(170,235,255,.30)'; ctx.beginPath(); ctx.moveTo(0, -98); ctx.lineTo(27, -60); ctx.lineTo(19, -22); ctx.lineTo(-19, -22); ctx.lineTo(-27, -60); ctx.closePath(); ctx.fill();
  }
  if (status.burn && hitAge >= 0 && hitAge < 0.5) {
    for (let i = 0; i < 5; i++) { const px = -20 + i * 10, py = -46 - Math.abs(Math.sin(t * 30 + i)) * 42; animCircle(ctx, px, py, 5 + (i % 2) * 2, animRgba('#ffb347', 0.85), null); }
  }
  if (status.blind && hitAge >= 0 && hitAge < 0.5) {
    ctx.strokeStyle = 'rgba(235,248,255,.85)'; ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(0, -78, 12, 0, Math.PI * 1.6); ctx.stroke(); animCircle(ctx, 0, -78, 4, cfg.c1, null);
  }
  ctx.restore();
}
function drawSpellAnim(ctx, W, H, cfg, t, sec) {
  const groundY = H * 0.80, casterX = W * 0.19, targetX = W * 0.74;
  const hit = cfg.hit || 0.46, end = 0.88;
  const hitAge = t >= hit ? t - hit : -1;
  const travel = Math.min(1, Math.max(0, (t - 0.10) / (hit - 0.10)));
  const fade = t > end ? Math.max(0, 1 - (t - end) / 0.11) : 1;
  // Fond.
  const bg = ctx.createLinearGradient(0, 0, 0, H); bg.addColorStop(0, '#071624'); bg.addColorStop(0.72, '#0b2134'); bg.addColorStop(1, '#07131f');
  ctx.fillStyle = bg; ctx.fillRect(0, 0, W, H);
  ctx.save(); ctx.globalAlpha = 0.25; ctx.strokeStyle = '#4f88a8'; ctx.lineWidth = 1;
  for (let x = 20; x < W; x += 52) { ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, groundY); ctx.stroke(); }
  for (let y = 30; y < groundY; y += 42) { ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(W, y); ctx.stroke(); }
  ctx.restore();
  ctx.fillStyle = '#081522'; ctx.fillRect(0, groundY, W, H - groundY);
  ctx.strokeStyle = 'rgba(130,215,240,.35)'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(0, groundY); ctx.lineTo(W, groundY); ctx.stroke();
  // Halo coloré derrière la zone d'impact.
  const halo = ctx.createRadialGradient(targetX, groundY - 54, 4, targetX, groundY - 54, 150); halo.addColorStop(0, animRgba(cfg.c2, 0.16)); halo.addColorStop(1, animRgba(cfg.c2, 0));
  ctx.fillStyle = halo; ctx.fillRect(targetX - 170, groundY - 190, 340, 240);
  const status = { push: !!cfg.push, freeze: !!cfg.freeze, burn: cfg.mode === 'cloud' && cfg.embers, blind: cfg.mode === 'vortex', launch: cfg.mode === 'geyser' };
  const casting = t < hit;
  const mage = animMage(ctx, casterX, groundY, cfg, t, casting);
  const tx = targetX, ty = groundY - 58;
  const projAt = (p) => ({ x: mage.tipX + (tx - mage.tipX) * p, y: mage.tipY + (ty - mage.tipY) * p - Math.sin(p * Math.PI) * 28 });
  const p = travel;
  const ease = p * p * (3 - 2 * p);
  ctx.save(); if (t > end) ctx.globalAlpha = fade;
  const mode = cfg.mode;
  if (mode === 'bolt' || mode === 'droplet' || mode === 'blade') {
    if (p > 0 && p < 1) {
      const pos = projAt(p); const trailN = mode === 'blade' ? 5 : 4;
      for (let i = 0; i < trailN; i++) { const pp = Math.max(0, p - i * 0.035); if (pp <= 0) continue; const q = projAt(pp); animCircle(ctx, q.x, q.y, (mode === 'blade' ? 9 : 7) - i * 1.2, animRgba(cfg.c1, 0.35 - i * 0.07), null); }
      if (mode === 'blade') { ctx.save(); ctx.translate(pos.x, pos.y); ctx.rotate(-0.42); ctx.fillStyle = cfg.c1; ctx.beginPath(); ctx.ellipse(0, 0, 30, 6, 0, 0, Math.PI * 2); ctx.fill(); ctx.fillStyle = '#ffffff'; ctx.beginPath(); ctx.ellipse(5, 0, 16, 2.4, 0, 0, Math.PI * 2); ctx.fill(); ctx.restore(); }
      else if (mode === 'droplet') { animCircle(ctx, pos.x, pos.y, 9, animRgba(cfg.c2, 0.35), null); ctx.fillStyle = cfg.c1; ctx.beginPath(); ctx.ellipse(pos.x, pos.y, 6, 8.5, 0.4, 0, Math.PI * 2); ctx.fill(); animCircle(ctx, pos.x - 2, pos.y - 2, 2, '#ffffff', null); }
      else { animCircle(ctx, pos.x, pos.y, 8, cfg.c1, cfg.c2, 2.5); animCircle(ctx, pos.x, pos.y, 3.5, '#ffffff', null); if (cfg.trail) for (let i = 0; i < 3; i++) animCircle(ctx, pos.x - 10 - i * 7, pos.y + 2 + Math.sin(sec * 20 + i) * 3, 4 - i, animRgba('#ff7a2a', 0.6 - i * 0.15), null); }
    }
    if (hitAge >= 0 && hitAge < 0.3) {
      const k = hitAge / 0.3; animCircle(ctx, tx, ty, 10 + k * 42, null, animRgba(cfg.c2, (1 - k) * 0.9), 4 * (1 - k) + 1);
      for (let i = 0; i < 8; i++) { const a = i * 0.785 + 0.3, r = 10 + k * 58; animCircle(ctx, tx + Math.cos(a) * r, ty + Math.sin(a) * r, 5 * (1 - k) + 1, animRgba(i % 2 ? cfg.c1 : cfg.c2, 1 - k), null); }
      if (cfg.pierce) { ctx.strokeStyle = animRgba(cfg.c1, 1 - k); ctx.lineWidth = 5 * (1 - k) + 1; ctx.beginPath(); ctx.moveTo(tx - 40, ty); ctx.lineTo(tx + 36 + k * 70, ty + 4); ctx.stroke(); }
    }
  } else if (mode === 'bomb' || mode === 'nova' || mode === 'orb') {
    const R = cfg.radius || 50;
    // Télégraphe au sol avant l'impact.
    if (p > 0.15 && hitAge < 0) { const k = Math.min(1, (p - 0.15) / 0.7); ctx.save(); ctx.translate(tx, groundY); ctx.scale(1, 0.32); const pulse = 0.75 + 0.25 * Math.sin(sec * 22); animCircle(ctx, 0, 0, R * k, animRgba(cfg.c2, 0.14), animRgba(cfg.c2, 0.75 * pulse), 3.5); ctx.restore(); }
    if (p > 0 && p < 1) {
      const pos = projAt(p); const pr = mode === 'orb' ? 13 : mode === 'nova' ? 11 : 9;
      if (mode === 'orb') { animCircle(ctx, pos.x, pos.y, 19, animRgba(cfg.c2, 0.25), null); ctx.save(); ctx.translate(pos.x, pos.y); ctx.rotate(sec * 3.2); ctx.strokeStyle = animRgba(cfg.c1, 0.9); ctx.lineWidth = 2.5; ctx.beginPath(); ctx.ellipse(0, 0, 26, 9, 0, 0, Math.PI * 2); ctx.stroke(); ctx.rotate(1.1); ctx.beginPath(); ctx.ellipse(0, 0, 22, 7, 0, 0, Math.PI * 2); ctx.stroke(); ctx.restore(); }
      else for (let i = 4; i >= 0; i--) { const q = projAt(Math.max(0, p - i * 0.045)); animCircle(ctx, q.x, q.y, pr * (1 - i * 0.14), animRgba(i ? cfg.c2 : cfg.c1, i ? 0.35 : 0.95), i ? null : '#fff'); }
    }
    if (hitAge >= 0) {
      const k = Math.min(1, hitAge / 0.34); const r = R * (0.25 + 0.95 * Math.min(1, k * 1.6));
      animCircle(ctx, tx, ty, r * 0.72, animRgba(cfg.c1, (1 - k) * 0.38), null);
      animCircle(ctx, tx, ty, r, null, animRgba(cfg.c2, (1 - k) * 0.95), 5 * (1 - k) + 1);
      ctx.save(); ctx.translate(tx, groundY); ctx.scale(1, 0.32); animCircle(ctx, 0, 0, r * 1.05, null, animRgba(cfg.c1, (1 - k) * 0.8), 3); ctx.restore();
      for (let i = 0; i < 10; i++) { const a = i * 0.628 + 0.2, rr = r * (0.35 + 0.65 * k); animCircle(ctx, tx + Math.cos(a) * rr, ty + Math.sin(a) * rr * 0.9, 6 * (1 - k) + 1.5, animRgba(i % 2 ? cfg.c1 : cfg.c2, (1 - k) * 0.95), null); }
      if (mode === 'orb' && cfg.heal && hitAge > 0.2) { for (let i = 0; i < 6; i++) { const age = Math.min(1, (hitAge - 0.2) / 0.42), px = casterX - 28 + i * 12, py = groundY - 10 - age * 70 - (i % 2) * 8; animCircle(ctx, px, py, 4, animRgba('#8dffc0', (1 - age) * 0.95), '#eaffef', 1.2); } }
    }
  } else if (mode === 'jet') {
    if (p > 0 && p < 1) { for (let i = 0; i < 22; i++) { const pp = Math.max(0, p - (i % 8) * 0.03); if (pp <= 0) continue; const q = projAt(pp); const spread = Math.sin(i * 2.3) * 8 * pp; animCircle(ctx, q.x, q.y + spread, 7 - (i % 3) * 1.5, animRgba(i % 2 ? cfg.c1 : cfg.c2, 0.75), i % 4 === 0 ? '#e8fbff' : null, 1); } }
    if (hitAge >= 0 && hitAge < 0.42) { const k = hitAge / 0.42; for (let i = 0; i < 9; i++) { const a = -0.9 + i * 0.22, r = 16 + k * 46; animCircle(ctx, tx + Math.cos(a) * r, ty + Math.sin(a) * r, 6 * (1 - k) + 1, animRgba(cfg.c1, 1 - k), null); } for (let i = 0; i < 3; i++) animCircle(ctx, tx - 20 - k * 22 - i * 12, groundY - 8 - (i % 2) * 12, 7 * (1 - k) + 1, animRgba(cfg.c2, 0.75 * (1 - k)), null); }
  } else if (mode === 'cloud' || mode === 'vortex') {
    if (p > 0 && p < 1) { const pos = projAt(p); animCircle(ctx, pos.x, pos.y, 9, cfg.c1, cfg.c2, 2); animCircle(ctx, pos.x - 8, pos.y + 3, 6, animRgba(cfg.c2, 0.5), null); }
    if (hitAge >= 0) {
      const R = cfg.radius || 50, k = Math.min(1, hitAge / 0.18);
      ctx.save(); ctx.translate(tx, groundY); ctx.scale(1, 0.32); animCircle(ctx, 0, 0, R * (0.7 + 0.3 * k), animRgba(cfg.c2, 0.12), animRgba(cfg.c2, 0.55), 2.5); ctx.restore();
      for (let i = 0; i < 16; i++) {
        const a = (mode === 'vortex' ? sec * (1.8 + (i % 3) * 0.5) : sec * 0.45 * ((i % 2) ? 1 : -1)) + i * 1.7;
        const rr = R * (0.25 + 0.65 * ((i * 0.37) % 1)); const px = tx + Math.cos(a) * rr, py = ty + 24 + Math.sin(a) * rr * 0.42 - ((i % 4) * 6);
        const cr = (i % 3 === 0 ? 15 : 11) * (0.75 + 0.25 * Math.sin(sec * 3 + i));
        animCircle(ctx, px, py, cr, animRgba(i % 3 === 0 ? cfg.c1 : cfg.c2, (cfg.embers ? 0.42 : 0.34) * k), null);
        if (cfg.embers && i % 2 === 0) animCircle(ctx, px + Math.sin(sec * 9 + i) * 6, py - 10 - Math.abs(Math.sin(sec * 16 + i)) * 16, 3.5, animRgba('#ffd27a', 0.9 * k), null);
        if (mode === 'vortex' && i % 3 === 0) { ctx.strokeStyle = animRgba('#e8f8ff', 0.5 * k); ctx.lineWidth = 1.5; ctx.beginPath(); ctx.arc(px, py, cr + 4, a, a + 2.2); ctx.stroke(); }
      }
      if (cfg.mode === 'cloud' && cfg.tint) for (let i = 0; i < 4; i++) animCircle(ctx, tx - 26 + i * 17, ty + Math.sin(sec * 6 + i) * 7, 2.5, animRgba(cfg.tint, 0.85 * k), null);
    }
  } else if (mode === 'tornado') {
    const R = cfg.radius || 40; const px = mage.tipX + (tx - mage.tipX) * Math.min(1, Math.max(0, (t - 0.08) / 0.62));
    if (t > 0.08) {
      const fadeOut = t > 0.8 ? Math.max(0, 1 - (t - 0.8) / 0.1) : 1;
      ctx.save(); ctx.globalAlpha = fadeOut;
      for (let i = 0; i < 8; i++) { const k = i / 7, yy = groundY - 8 - k * 92, ww = R * (0.25 + k * 0.85), sway = Math.sin(sec * 7 + i * 0.8) * 7 * (1 - k * 0.4); ctx.strokeStyle = animRgba(i % 2 ? cfg.c1 : cfg.c2, 0.8 - k * 0.25); ctx.lineWidth = 6 - k * 3; ctx.beginPath(); ctx.ellipse(px + sway, yy, ww, ww * 0.28, 0, 0, Math.PI * 1.65); ctx.stroke(); }
      for (let i = 0; i < 7; i++) { const k = (i * 0.19 + sec * 1.7) % 1; animCircle(ctx, px + Math.cos(k * 9 + i) * R * (0.3 + k * 0.6), groundY - 10 - k * 92, 3.2, animRgba('#ffd27a', 0.9), null); }
      ctx.restore();
    }
    if (hitAge >= 0 && hitAge < 0.4) { const k = hitAge / 0.4; animCircle(ctx, tx, ty, R * (0.35 + k * 0.8), null, animRgba(cfg.c1, (1 - k) * 0.8), 4 * (1 - k) + 1); }
  } else if (mode === 'fan') {
    const n = cfg.count || 3, spread = cfg.flame ? 0.34 : 0.28;
    if (p > 0 && p < 1) {
      for (let i = 0; i < n; i++) {
        const off = n === 1 ? 0 : (i / (n - 1) - 0.5) * 2;
        const dx = tx - mage.tipX, dy = ty - mage.tipY; const ang = Math.atan2(dy, dx) + off * spread; const len = Math.hypot(dx, dy) * (0.94 + 0.04 * Math.cos(off));
        const x = mage.tipX + Math.cos(ang) * len * p, y = mage.tipY + Math.sin(ang) * len * p;
        for (let k = 3; k >= 1; k--) { const pp = Math.max(0, p - k * 0.035); const qx = mage.tipX + Math.cos(ang) * len * pp, qy = mage.tipY + Math.sin(ang) * len * pp; animCircle(ctx, qx, qy, (cfg.flame ? 7 : 6) - k, animRgba(cfg.flame ? '#ff7a2a' : cfg.c1, 0.45 - k * 0.1), null); }
        if (cfg.flame) { ctx.save(); ctx.translate(x, y); ctx.rotate(ang); ctx.fillStyle = animRgba(cfg.c2, 0.85); ctx.beginPath(); ctx.moveTo(18, 0); ctx.lineTo(-12, -7); ctx.lineTo(-4, 0); ctx.lineTo(-12, 7); ctx.closePath(); ctx.fill(); ctx.fillStyle = cfg.c1; ctx.beginPath(); ctx.moveTo(12, 0); ctx.lineTo(-6, -3.5); ctx.lineTo(0, 0); ctx.lineTo(-6, 3.5); ctx.closePath(); ctx.fill(); ctx.restore(); }
        else { ctx.save(); ctx.translate(x, y); ctx.rotate(ang); ctx.fillStyle = cfg.c1; ctx.beginPath(); ctx.moveTo(14, 0); ctx.lineTo(-8, -5); ctx.lineTo(-3, 0); ctx.lineTo(-8, 5); ctx.closePath(); ctx.fill(); ctx.restore(); }
      }
    }
    if (hitAge >= 0 && hitAge < 0.36) {
      const k = hitAge / 0.36; for (let i = 0; i < n; i++) { const off = n === 1 ? 0 : (i / (n - 1) - 0.5) * 2, a = off * 0.7 + 0.4; animCircle(ctx, tx + Math.cos(a) * (8 + k * 34), ty + Math.sin(a) * (8 + k * 34), 5 * (1 - k) + 1, animRgba(cfg.flame ? cfg.c1 : '#e8fbff', 1 - k), null); }
      if (cfg.freeze) { for (let i = 0; i < 4; i++) { const a = i * 1.57 + 0.2; animCircle(ctx, tx + Math.cos(a) * (8 + k * 38), ty + Math.sin(a) * (8 + k * 38), 4 * (1 - k), animRgba('#d8f8ff', 0.9), null); } }
    }
  } else if (mode === 'wave') {
    const px = mage.tipX + (tx + 46 - mage.tipX) * Math.min(1, Math.max(0, (t - 0.08) / 0.58));
    if (t > 0.08) {
      const fadeOut = t > 0.8 ? Math.max(0, 1 - (t - 0.8) / 0.1) : 1; ctx.save(); ctx.globalAlpha = fadeOut;
      for (let j = 0; j < 3; j++) { ctx.strokeStyle = animRgba(j === 1 ? cfg.c1 : cfg.c2, 0.85 - j * 0.2); ctx.lineWidth = 9 - j * 2.5; ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(px - 30 - j * 14, groundY - 10 - j * 12); ctx.quadraticCurveTo(px - 8, groundY - 66 - j * 12, px + 28, groundY - 14 - j * 8); ctx.stroke(); }
      for (let i = 0; i < 6; i++) { const k = (i * 0.21 + sec * 1.5) % 1; animCircle(ctx, px - 28 + k * 54, groundY - 42 - Math.sin(k * Math.PI) * 38, 4.2, animRgba('#e8fbff', 0.9), null); }
      ctx.restore();
    }
    if (hitAge >= 0 && hitAge < 0.38) { const k = hitAge / 0.38; for (let i = 0; i < 8; i++) { const a = -2.2 + i * 0.28; animCircle(ctx, tx + Math.cos(a) * (14 + k * 44), ty + Math.sin(a) * (14 + k * 44) * 0.8, 5 * (1 - k) + 1, animRgba(i % 2 ? cfg.c1 : cfg.c2, 1 - k), null); } }
  } else if (mode === 'dash') {
    const dp = Math.min(1, Math.max(0, (t - 0.12) / 0.20)), back = Math.min(1, Math.max(0, (t - 0.38) / 0.20));
    const cx2 = casterX + (tx + 26 - casterX) * dp - (tx + 26 - casterX) * back;
    const fadeOut = t > 0.8 ? Math.max(0, 1 - (t - 0.8) / 0.1) : 1; ctx.save(); ctx.globalAlpha = fadeOut;
    if (dp > 0 && t < 0.68) {
      for (let i = 0; i < 7; i++) { const pp = Math.max(0, dp - i * 0.12); const gx = casterX + (tx + 26 - casterX) * (pp - back); animCircle(ctx, gx, groundY - 45, 18 - i * 1.6, animRgba(cfg.c1, 0.24 - i * 0.025), null); }
      ctx.strokeStyle = animRgba(cfg.c1, 0.85); ctx.lineWidth = 4; ctx.beginPath(); ctx.moveTo(casterX, groundY - 42); ctx.lineTo(Math.min(tx + 26, cx2), groundY - 42); ctx.stroke();
      for (let i = 0; i < 6; i++) { const k = Math.min(1, Math.max(0, (t - 0.18 - i * 0.025) / 0.24)); if (k > 0 && k < 1) animCircle(ctx, mage.tipX + (tx - mage.tipX) * k, ty + Math.sin(i * 1.7) * 20, 6 * (1 - k) + 1, animRgba(i % 2 ? cfg.c1 : cfg.c2, 0.8), null); }
      if (t > 0.18 && t < 0.55) { // silhouette du mage en dash
        ctx.save(); ctx.globalAlpha *= 0.9; animMage(ctx, tx + 60, groundY, cfg, t, false); ctx.restore();
      }
    }
    if (hitAge >= 0 && hitAge < 0.32) { const k = hitAge / 0.32; ctx.strokeStyle = animRgba(cfg.c1, 1 - k); ctx.lineWidth = 5 * (1 - k) + 1; ctx.beginPath(); ctx.moveTo(tx - 44, ty - 16); ctx.lineTo(tx + 54 + k * 38, ty + 16); ctx.stroke(); animCircle(ctx, tx, ty, 12 + k * 36, null, animRgba(cfg.c2, 1 - k), 4 * (1 - k) + 1); }
    ctx.restore();
  } else if (mode === 'serpent') {
    if (p > 0 && p < 1) {
      for (let i = 0; i < 16; i++) { const pp = p - i * 0.024; if (pp <= 0) continue; const q = projAt(pp); const wy = q.y + Math.sin(pp * Math.PI * 4.2 - sec * 6) * 17; const rr = 11 - i * 0.55; if (i === 0) { animCircle(ctx, q.x, wy, 19, animRgba(cfg.c2, 0.24), null); animCircle(ctx, q.x, wy, rr, cfg.c1, '#fff2c8', 2); } else animCircle(ctx, q.x, wy, rr, animRgba(i % 2 ? cfg.c1 : cfg.c2, 0.85 - i * 0.035), null); }
    }
    if (hitAge >= 0 && hitAge < 0.4) { const k = hitAge / 0.4; for (let i = 0; i < 12; i++) { const a = i * 0.523 + sec * 2, r = 12 + k * 48; animCircle(ctx, tx + Math.cos(a) * r, ty + Math.sin(a) * r * 0.8 - Math.abs(Math.sin(k * Math.PI)) * 24, 7 * (1 - k) + 1, animRgba(i % 2 ? cfg.c1 : cfg.c2, 1 - k), null); } }
  } else if (mode === 'geyser') {
    if (p > 0.05 && hitAge < 0) { const k = Math.min(1, p / 0.95); ctx.save(); ctx.translate(tx, groundY); ctx.scale(1, 0.32); animCircle(ctx, 0, 0, 44, animRgba(cfg.c2, 0.12 + 0.15 * k), animRgba(cfg.c1, 0.85), 3.5); ctx.restore(); for (let i = 0; i < 8; i++) { const a = i * 0.785 + sec * 2, rr = 72 - k * 47; animCircle(ctx, tx + Math.cos(a) * rr, groundY - 8 - Math.sin(a) * rr * 0.22, 3.5, animRgba(cfg.c1, 0.8), null); } }
    if (hitAge >= 0) {
      const k = Math.min(1, hitAge / 0.34), fadeOut = hitAge > 0.4 ? Math.max(0, 1 - (hitAge - 0.4) / 0.18) : 1; ctx.save(); ctx.globalAlpha = fadeOut;
      const colW = 30 * (1 - k * 0.3), colH = 150 * (0.55 + 0.45 * Math.min(1, k * 2));
      const grad = ctx.createLinearGradient(tx, groundY, tx, groundY - colH); grad.addColorStop(0, animRgba(cfg.c2, 0.55)); grad.addColorStop(0.55, animRgba(cfg.c1, 0.9)); grad.addColorStop(1, animRgba('#ffffff', 0.15));
      ctx.fillStyle = grad; ctx.beginPath(); ctx.moveTo(tx - colW * 0.55, groundY); ctx.quadraticCurveTo(tx - colW * 1.15, groundY - colH * 0.45, tx - colW * 0.35, groundY - colH); ctx.lineTo(tx + colW * 0.35, groundY - colH); ctx.quadraticCurveTo(tx + colW * 1.15, groundY - colH * 0.45, tx + colW * 0.55, groundY); ctx.closePath(); ctx.fill();
      for (let i = 0; i < 12; i++) { const a = i * 0.523; const rr = 20 + k * 70; animCircle(ctx, tx + Math.cos(a) * rr, groundY - 8 - Math.abs(Math.sin(k * Math.PI * 0.8)) * (50 + i * 5) - Math.sin(a) * rr * 0.2, 5.5 * (1 - k * 0.4), animRgba(i % 2 ? cfg.c1 : '#e8fbff', 0.9), null); }
      ctx.restore();
    }
  }
  ctx.restore();
  // La cible est dessinée par-dessus le fond, sous les effets d'impact : on la redessine pour rester lisible.
  if (!(mode === 'dash' && t > 0.18 && t < 0.55)) animTarget(ctx, tx, groundY, cfg, t, hitAge, status);
  // Léger voile lumineux au moment de l'impact.
  if (hitAge >= 0 && hitAge < 0.10) { ctx.fillStyle = animRgba(cfg.c1, 0.10 * (1 - hitAge / 0.10)); ctx.fillRect(0, 0, W, H); }
}

function openPanel(which, mode) {
  closeSubPanels();
  document.body.classList.add('sub-open');
  if (which === 'collection') { collectionMode = mode === 'shop' ? 'shop' : 'heroes'; dom.collection.classList.remove('hidden'); renderCollection(); }
  else if (which === 'combos') { openGrimoire(); return; }
  else if (which === 'grimoire') { openGrimoire(); return; }
  else if (which === 'rewards') { dom.rewards.classList.remove('hidden'); renderRewards(); }
  else if (which === 'missions') { dom.missions.classList.remove('hidden'); renderMissions(); }
  else if (which === 'levels') { dom.levels.classList.remove('hidden'); renderLevels(); }
  else { dom.settings.classList.remove('hidden'); syncSettingsUI(); }
}
function closePanel() { closeSubPanels(); if (state === 'paused') { if (dom.pause) dom.pause.classList.remove('hidden'); return; } refreshMenuUI(); }

/* =====================================================================
   v240 — MENU PRINCIPAL : COMPTE, MONNAIES, ÉQUIPEMENTS, HÉROS 3D
   ===================================================================== */
const CHOICE_LABELS = { 1: '1er élément', 4: '2e élément', 7: '3e élément' };
const CHOICE_ORDINAL = { 1: '1er', 4: '2e', 7: '3e' };
function accountProgression(prof = profile) {
  const info = accountLevelInfo(prof.accountXp);
  const raw = prof.elementPicks || {};
  const picks = { 1: null, 4: null, 7: null };
  for (const lvl of ELEMENT_CHOICE_LEVELS) picks[lvl] = ELEMENTS[raw[lvl]] ? raw[lvl] : null;
  const chosen = ELEMENT_CHOICE_LEVELS.map((l) => picks[l]).filter(Boolean);
  let nextLevel = null;
  for (const lvl of ELEMENT_CHOICE_LEVELS) if (!picks[lvl]) { nextLevel = lvl; break; }
  const pending = nextLevel != null && info.level >= nextLevel;
  const missing = ELEM_ORDER.filter((e) => !chosen.includes(e));
  const tierLevels = [0, 1, 4, 7];
  const tier = tierLevels[chosen.length];
  return { ...info, picks, chosen, nextLevel, pending, missing, tier };
}
function chooseElementAt(level, elem) {
  const prog = accountProgression();
  if (level !== prog.nextLevel || !prog.pending || !ELEMENTS[elem]) return false;
  profile.elementPicks[level] = elem; saveProfile(); return true;
}
function awardAccountProgress(victory, kills, level) {
  const xpGain = 25 + kills * 5 + level * 8 + (victory ? 50 : 0);
  const before = accountLevelInfo(profile.accountXp).level;
  profile.accountXp += xpGain;
  const after = accountLevelInfo(profile.accountXp).level;
  return { xpGain, levelBefore: before, levelAfter: after };
}
function refreshAccountUI() {
  const prog = accountProgression();
  if (dom.menuLevel) dom.menuLevel.textContent = String(prog.level);
  if (dom.menuXpFill) dom.menuXpFill.style.width = (prog.frac * 100).toFixed(1) + '%';
  if (dom.menuXpText) dom.menuXpText.textContent = prog.max ? `${prog.xp} XP · niveau max` : `${prog.xp} / ${prog.next} XP`;
  if (dom.menuPseudo && document.activeElement !== dom.menuPseudo) dom.menuPseudo.value = profile.pseudo || 'Apprenti';
  if (dom.menuCoins) dom.menuCoins.textContent = String(profile.coins || 0);
  refreshLevelChip();
  // Vague 245 : le menu ne montre plus « 0 / 16 connus » ni un « prochain choix d'école » qui contredit les niveaux 1/4/7 du match.
  if (dom.menuCombosCount) dom.menuCombosCount.textContent = '20 emplacements · cercle runique';
  const tEl = $('menu-next-choice-title'), dEl = $('menu-next-choice-desc'), cEl = $('menu-next-choice');
  if (tEl && dEl) {
    tEl.textContent = 'Niveaux 1 · 4 · 7';
    dEl.textContent = 'Choix d’élément en partie : 1er au niveau 1, 2e au niveau 4, 3e au niveau 7 — cartes en bas, sans pause.';
  }
  if (cEl) cEl.classList.remove('pending');
  const rwEl = $('menu-rewards-count'), msEl = $('menu-missions-count');
  if (rwEl) { const n = REWARD_TIERS.filter((t) => rewardTierInfo(t).claimable).length; rwEl.textContent = n ? `${n} à récupérer` : `Niveau ${prog.level}`; }
  if (msEl) { const n = MISSIONS.filter((m) => { const s = missionState(m); return s.done && !s.claimed; }).length; msEl.textContent = n ? `${n} à récupérer` : 'Objectifs de l\'arène'; }
}

/* ---------- Menu principal : personnage FIXE de face (image du skin), capacités en dessous, gros JOUER ---------- */
/* ---------- Boutique : 3 coffres (skins uniquement), probabilités affichées, solde de pièces, ouverture animée ---------- */
let shopReveal = null;
function ownedCharSet() { return new Set(Array.isArray(profile.characters) ? profile.characters : []); }
function unownedShopSkins() { const owned = ownedCharSet(); return CHARACTERS.filter((c) => !owned.has(c.key)); }
/* Tirage d'un coffre : rareté selon les probabilités ; si tous les skins de cette rareté sont possédés, glisse sur la rareté au-dessus.
   Si tout est possédé à partir de cette rareté, remboursement en pièces. Aucun doublon possible. */
function rollChestReward(chest, owned = ownedCharSet()) {
  let r = grandom() * 100, rolled = 4;
  for (let i = 0; i < 5; i++) { if (r < chest.odds[i]) { rolled = i; break; } r -= chest.odds[i]; }
  for (let rar = rolled; rar < 5; rar++) {
    const cands = CHARACTERS.filter((c) => c.rarity === rar && !owned.has(c.key));
    if (cands.length) { const c = cands[Math.floor(grandom() * cands.length) % cands.length]; return { ok: true, key: c.key, rarity: rar, rolledRarity: rolled, slid: rar > rolled }; }
  }
  return { ok: false, refund: true };
}
function openShopChest(chestId, opts = {}) {
  const chest = chestById(chestId);
  if (!chest) return null;
  const coins = profile.coins || 0;
  if (coins < chest.price) { if (!opts.silent) showToast(`Il manque ${chest.price - coins} pièces pour ${chest.name}.`, 'danger'); return { ok: false, reason: 'coins', missing: chest.price - coins }; }
  const owned = ownedCharSet();
  const roll = rollChestReward(chest, owned);
  if (!roll.ok) {
    // Tout possédé : remboursement en pièces (le solde ne bouge pas).
    if (!opts.silent) showToast(`${chest.name} : collection complète, coffre remboursé (${chest.price} pièces rendues).`, 'info');
    return { ok: true, refund: true, chestId: chest.id, price: chest.price, coins: profile.coins || 0 };
  }
  profile.coins -= chest.price;
  if (!profile.characters.includes(roll.key)) profile.characters.push(roll.key);
  profile.shopChests = (profile.shopChests || 0) + 1;
  const c = CHAR_MAP[roll.key];
  saveProfile();
  shopReveal = { key: c.key, name: c.name, rarity: c.rarity, chestId: chest.id };
  if (!opts.silent) { showChestReveal(shopReveal, chest); try { sfx('chest'); } catch { /* audio indisponible */ } }
  return { ok: true, key: c.key, name: c.name, rarity: c.rarity, rarityLabel: c.rarityLabel, rolledRarity: roll.rolledRarity, slid: roll.slid, chestId: chest.id, coins: profile.coins, owned: profile.characters.length };
}
/* Simulation (tests) : n ouvertures indépendantes (collection neuve à chaque tirage) + série sans doublon jusqu'à collection complète. */
function simulateChests(chestId, n = 1000) {
  const chest = chestById(chestId); if (!chest) return null;
  const counts = [0, 0, 0, 0, 0], rolledCounts = [0, 0, 0, 0, 0];
  for (let i = 0; i < n; i++) { const r = rollChestReward(chest, new Set()); if (r.ok) { counts[r.rarity]++; rolledCounts[r.rolledRarity]++; } }
  // Série réelle sans doublon : on ouvre jusqu'à tout posséder (max 200 coffres).
  const owned = new Set([STARTER_CHARACTER]); let opened = 0, refunds = 0, duplicates = 0, obtained = 0, seqRefundAt = null;
  while (opened < 200) {
    const before = owned.size; const r = rollChestReward(chest, owned); opened++;
    if (!r.ok) { refunds++; if (seqRefundAt == null) seqRefundAt = opened; if (refunds >= 5) break; continue; }
    if (owned.has(r.key)) duplicates++; else { owned.add(r.key); obtained++; }
    if (before === owned.size && !r.ok) break;
  }
  const pct = counts.map((c) => +(c / n * 100).toFixed(2));
  return { chestId: chest.id, n, odds: chest.odds.slice(), obtainedPct: pct, rolledPct: rolledCounts.map((c) => +(c / n * 100).toFixed(2)), duplicates, series: { opened, obtained, refunds, allOwnedAt: seqRefundAt, totalOwned: owned.size, totalCharacters: CHARACTERS.length } };
}
function showChestReveal(rev, chest) {
  if (!dom.chestReveal) { showToast(`Coffre ouvert : ${rev.name} (${charById(rev.key).rarityLabel}) !`, 'gold'); return; }
  dom.chestReveal.classList.remove('hidden');
  dom.chestReveal.classList.remove('revealed'); void dom.chestReveal.offsetWidth; dom.chestReveal.classList.add('opening');
  if (dom.crChestImg && chest) dom.crChestImg.src = chest.asset;
  if (dom.crResult) dom.crResult.classList.add('hidden');
  clearTimeout(showChestReveal._t);
  showChestReveal._t = setTimeout(() => {
    const c = charById(rev.key), rar = CHAR_RARITIES[c.rarity];
    if (dom.crArt) dom.crArt.innerHTML = `<img src="${skinCutPath(c.key, 'avant')}" alt="${c.name}" draggable="false" />`;
    if (dom.crName) { dom.crName.textContent = c.name; dom.crName.style.color = rar.css; }
    if (dom.crRarity) { dom.crRarity.textContent = rar.label + (rev.slid ? ' · rareté supérieure' : ''); dom.crRarity.style.color = rar.css; }
    if (dom.crBadge) dom.crBadge.src = rarityAsset(c.rarity);
    if (dom.crResult) dom.crResult.classList.remove('hidden');
    dom.chestReveal.classList.remove('opening'); dom.chestReveal.classList.add('revealed');
    if (window.renderCollection) { /* pas de re-rendu pendant l'animation */ }
  }, 950);
}
function hideChestReveal() {
  if (!dom.chestReveal) return;
  clearTimeout(showChestReveal._t);
  dom.chestReveal.classList.add('hidden'); dom.chestReveal.classList.remove('opening', 'revealed');
  if (state === 'menu') { if (dom.collection && !dom.collection.classList.contains('hidden')) renderCollection(); refreshMenuUI(); }
}
function renderShop() {
  if (!dom.shopMain) return;
  const coins = profile.coins || 0;
  if (dom.collectionCoins) dom.collectionCoins.textContent = String(coins);
  if (dom.levelsCoins) dom.levelsCoins.textContent = String(coins);
  const pctTxt = (w) => String(w).replace('.', ',');
  dom.shopMain.innerHTML = `<div class="shop-top"><span class="shop-balance" id="shop-balance">${COIN_ICO}<b id="shop-coins">${coins}</b><small>pièces</small></span><span class="shop-owned">${profile.characters.length} / ${CHARACTERS.length}</span><span class="shop-nodup">Sans doublon</span></div>` +
    `<div class="shop-chests">${SHOP_CHESTS.map((chest) => {
    const poor = coins < chest.price;
    const oddsHtml = chest.odds.map((w, i) => `<span class="odds-row" style="--oc:${CHAR_RARITIES[i].css}"><img class="odds-ico" src="${rarityAsset(i)}" alt="" draggable="false"/><em>${CHAR_RARITIES[i].label}</em><b>${pctTxt(w)} %</b></span>`).join('');
    return `<button type="button" class="chest-card chest-buy chest-${chest.id}${poor ? ' poor' : ''}" data-chest="${chest.id}" style="--rc:${chest.css}" ${poor ? 'aria-disabled="true"' : ''} aria-label="${chest.name} — ${chest.price} pièces${poor ? ' (solde insuffisant)' : ''}">
      <span class="chest-art"><img src="${chest.asset}" alt="${chest.name}" draggable="false" width="256" height="256" decoding="async" /></span>
      <span class="chest-name">${chest.name}</span>
      <span class="chest-price">${COIN_ICO}<b>${chest.price}</b><small>pièces</small></span>
      <span class="chest-odds" id="shop-odds-${chest.id}">${oddsHtml}</span>
      <span class="chest-rule"><i class="chest-nodup-ico">${SVG_CHECK}</i> Sans doublon</span>
    </button>`;
  }).join('')}</div>`;
  for (const btn of dom.shopMain.querySelectorAll('.chest-buy')) {
    btn.addEventListener('click', () => {
      if (btn.classList.contains('poor') || btn.disabled) return;
      const res = openShopChest(btn.dataset.chest);
      if (res && res.ok && res.refund) { renderShop(); refreshMenuUI(); }
    });
  }
}
let collectionSelected = null;
let collectionMode = 'heroes';
function renderCollection() {
  const shop = collectionMode === 'shop';
  if (dom.collection) dom.collection.classList.toggle('shop-mode', shop);
  if (dom.collectionKicker) dom.collectionKicker.textContent = '';
  if (dom.collectionTitle) dom.collectionTitle.textContent = shop ? 'Boutique' : 'Skins';
  if (dom.collectionNote) { dom.collectionNote.classList.add('hidden'); dom.collectionNote.textContent = ''; }
  if (dom.collectionBody) dom.collectionBody.classList.toggle('hidden', shop);
  if (dom.shopBody) dom.shopBody.classList.toggle('hidden', !shop);
  if (dom.collectionShardPill) dom.collectionShardPill.classList.add('hidden');
  if (dom.collectionCoinPill) dom.collectionCoinPill.classList.remove('hidden');
  if (dom.collectionCoins) dom.collectionCoins.textContent = String(profile.coins || 0);
  if (shop) { renderShop(); return; }
  const selKey = collectionSelected && CHAR_MAP[collectionSelected] ? collectionSelected : playerCharacterKey();
  const ch = charById(selKey);
  const ownedSel = ownsCharacter(ch.key), activeSel = playerCharacterKey() === ch.key;
  if (dom.collectionStage) dom.collectionStage.innerHTML = `<div class="hero-real-doll hero-pick${ownedSel ? '' : ' locked'}${activeSel ? ' active' : ''}" data-char="${ch.key}" data-owned="${ownedSel ? '1' : '0'}" role="img" aria-label="${ch.name}${ownedSel ? '' : ' (non possédé)'}"><img class="hrd-skin" src="${skinCutPath(ch.key, 'avant')}" alt="" draggable="false" /></div>`;
  if (dom.collectionCharName) { dom.collectionCharName.textContent = ch.name; dom.collectionCharName.style.color = ch.rarityCss; }
  const rarEl = $('collection-char-rarity');
  if (rarEl) { rarEl.innerHTML = `<img src="${rarityAsset(ch.rarity)}" alt="" draggable="false"/><span>${ch.rarityLabel}</span>`; rarEl.style.color = ch.rarityCss; rarEl.style.borderColor = ch.rarityCss; }
  if (dom.collectionCharPassive) { dom.collectionCharPassive.textContent = ''; dom.collectionCharPassive.classList.add('hidden'); }
  const pwBox = $('collection-char-powers'); if (pwBox) pwBox.innerHTML = charPowerListHtml(ch);
  renderCollectionBuy(ch, ownedSel);
  if (dom.collectionGrid) {
    dom.collectionGrid.innerHTML = '';
    for (let rar = 0; rar < CHAR_RARITIES.length; rar++) {
      const group = CHARACTERS.filter((c) => c.rarity === rar);
      if (!group.length) continue;
      const meta = CHAR_RARITIES[rar];
      const head = document.createElement('div'); head.className = 'rar-group-head'; head.style.setProperty('--rc', meta.css);
      head.innerHTML = `<img src="${rarityAsset(rar)}" alt="" draggable="false"/><span>${meta.label}</span><b>${group.filter((c) => profile.characters.includes(c.key)).length} / ${group.length}</b>`;
      dom.collectionGrid.appendChild(head);
      for (const c of group) {
        const owned = ownsCharacter(c.key), active = playerCharacterKey() === c.key;
        const btn = document.createElement('button'); btn.type = 'button';
        btn.className = 'char-card' + (active ? ' active' : '') + (owned ? ' owned' : ' locked') + (collectionSelected === c.key ? ' selected' : '');
        btn.dataset.char = c.key; btn.dataset.rarity = c.rarityLabel; btn.style.setProperty('--rc', c.rarityCss);
        btn.innerHTML = `<span class="cc-portrait" style="--rc:${c.rarityCss}"><img class="cc-portrait-img" src="${skinCutPath(c.key, 'avant')}" alt="${c.name}" draggable="false" loading="lazy" /><img class="cc-rar-badge" src="${rarityAsset(c.rarity)}" alt="${c.rarityLabel}" draggable="false" loading="lazy" /></span>` +
          `<span class="cc-body"><strong>${c.name}</strong><span class="cc-state">${owned ? (active ? SVG_CHECK : '') : SVG_LOCK}</span></span>`;
        btn.addEventListener('click', () => {
          collectionSelected = c.key;
          if (owned && !active) { selectCharacter(c.key); showToast(`${c.name} équipé.`, 'good'); }
          renderCollection(); refreshMenuUI();
        });
        dom.collectionGrid.appendChild(btn);
      }
    }
  }
}

/* ---------- Niveaux : 15 niveaux progressifs, verrouillés en gris avec cadenas ---------- */
/* v260 : aperçu réel de la map (map-<theme>-vue du Drive, versions légères 480x480), étoiles de difficulté, rareté des bots. */
function levelPreviewPath(def) { return `assets/v260/maps/map-${def.theme || 'arene'}-vue.webp`; }
function levelStars(n) { return Math.max(1, Math.min(5, Math.ceil((Number(n) || 1) / 3))); }
const LEVEL_BOT_LABELS = ['Bots : communs', 'Bots : rares', 'Bots : épiques', 'Bots : légendaires'];
function levelBotRarity(n) { const c = DIFFICULTY_LEVELS[clamp(Number(n) || 1, 1, 15)]; return clamp(c && c.maxSkinRarity != null ? c.maxSkinRarity : 0, 0, 3); }
function levelBotLabel(n) { return LEVEL_BOT_LABELS[levelBotRarity(n)]; }
function renderLevels() {
  if (!dom.levelsGrid) return;
  if (dom.levelsCoins) dom.levelsCoins.textContent = String(profile.coins || 0);
  const lvBar = $('levels-dev-bar'); if (lvBar) lvBar.classList.toggle('hidden', !devModeOn());
  const sel = currentLevel();
  dom.levelsGrid.innerHTML = MAP_DEFS.map((def, i) => {
    const n = i + 1, unlocked = levelUnlocked(n), cleared = n < maxUnlockedLevel(), isSel = n === sel;
    const stars = levelStars(n), botRar = levelBotRarity(n), botTxt = LEVEL_BOT_LABELS[botRar];
    const starHtml = Array.from({ length: 5 }, (_, k) => `<i class="lv-star${k < stars ? ' on' : ''}"></i>`).join('');
    return `<button type="button" class="level-card${unlocked ? ' unlocked' : ' locked'}${cleared ? ' cleared' : ''}${isSel ? ' selected' : ''}" data-level="${n}" data-stars="${stars}" data-bots="${botRar}" title="${def.name} — difficulté ${stars}/5 — ${botTxt}${unlocked ? '' : ' (verrouillé)'}" ${unlocked ? '' : 'aria-disabled="true"'}>
      <span class="lv-thumb"><img class="lv-img" src="${levelPreviewPath(def)}" alt="Aperçu : ${def.name}" draggable="false" loading="lazy" decoding="async" /><span class="lv-lock" aria-hidden="true">${SVG_LOCK}</span></span>
      <span class="lv-top"><b class="lv-num">${n}</b><span class="lv-stars" role="img" aria-label="Difficulté ${stars} sur 5">${starHtml}</span>${unlocked && cleared ? `<span class="lv-done" aria-label="Terminé">${SVG_CHECK}</span>` : ''}</span>
      <span class="lv-name">${def.name}</span>
      <span class="lv-meta"><img class="lv-bot-ico" src="${rarityAsset(botRar)}" alt="" draggable="false" loading="lazy" /><span>${botTxt}</span></span>
    </button>`;
  }).join('');
  for (const btn of dom.levelsGrid.querySelectorAll('.level-card')) {
    btn.addEventListener('click', () => {
      const n = Number(btn.dataset.level) || 0;
      if (!levelUnlocked(n)) { showToast('Niveau verrouillé — finis le niveau précédent.', 'info'); return; }
      selectLevel(n); renderLevels(); refreshMenuUI();
      startGame(); // v265 : choisir un niveau lance directement la partie
    });
  }
  refreshLevelChip();
}
/* ---------- Paramètres ---------- */
function syncSettingsUI() {
  const s = profile.settings;
  if (dom.setSens) { dom.setSens.value = s.sens; dom.valSens.textContent = Number(s.sens).toFixed(2).replace('.', ','); }
  if (dom.setAssistOn) dom.setAssistOn.checked = s.aimAssistOn !== false;
  if (dom.setQuality) dom.setQuality.value = s.quality;
  if (dom.setVolume) { dom.setVolume.value = s.volume; dom.valVolume.textContent = Math.round(s.volume * 100) + ' %'; }
  if (dom.setMute) dom.setMute.checked = !!s.mute;
  if (dom.setMusic) { const mv = s.music != null ? s.music : 0.35; dom.setMusic.value = mv; dom.valMusic.textContent = Math.round(mv * 100) + ' %'; }
  const bOff = $('set-build-official'), bNum = $('set-build-num');
  if (bOff) bOff.textContent = OFFICIAL_VERSION;
  if (bNum) bNum.textContent = GAME_BUILD;
  refreshDevSettings();
}
/* v259 : panneau Paramètres — bouton développeur (code 12345), puis bouton pour DÉSACTIVER le mode développeur. */
function refreshDevSettings() {
  const on = devModeOn();
  if (dom.btnDev) dom.btnDev.classList.toggle('hidden', on);
  if (dom.devCodeBox && on) dom.devCodeBox.classList.add('hidden');
  if (dom.devActiveBox) dom.devActiveBox.classList.toggle('hidden', !on);
  if (dom.devCodeInput && on) dom.devCodeInput.value = '';
  const menuBar = $('menu-dev-bar'); if (menuBar) menuBar.classList.toggle('hidden', !on);
}

/* ---------- Fin de partie ---------- */
function ordinal(n) { return n === 1 ? '1er' : `${n}e`; }
function endGame(victory, cause) {
  if (state === 'victory' || state === 'defeat') return;
  state = victory ? 'victory' : 'defeat';
  sfx(victory ? 'victory' : 'defeat');
  if (tut.active) { tut.active = false; updateTutorialUI(); }
  if (dom.levelCards) dom.levelCards.classList.add('hidden');
  if (dom.talentCards) dom.talentCards.classList.remove('arming', 'pop');
  if (dom.steamOverlay) dom.steamOverlay.classList.remove('show');
  clearInput(); camState.lookId = null;
  exitPointerLock();
  dom.btnFire.classList.remove('pressed');
  dom.reticle.classList.remove('active', 'enemy');
  dom.pulseAlert.classList.remove('show'); dom.mistEdge.classList.remove('outside');
  if (mistRing.core) { mistRing.core.visible = false; mistRing.glow.visible = false; }
  const time = gameTime, level = player.level, kills = killCount, rank = victory ? 1 : playerRank;
  // v259 : une seule monnaie — pièces gagnées uniquement en jouant.
  const shBase = 14, shRank = Math.round((20 - rank) * 2.2), shKills = kills * 5, shLevel = level * 3, shWin = victory ? 40 : 0;
  const shardGain = Math.max(5, shBase + shRank + shKills + shLevel + shWin);
  profile.coins += shardGain;
  const accGain = awardAccountProgress(victory, kills, level); // XP de compte (les pièces sont comptées ci-dessus)
  // v259 : gagner la partie débloque le niveau suivant.
  const unlockedNext = victory ? completeLevel(typeof matchLevel === 'number' ? matchLevel : currentLevel()) : null;
  endStats = { victory, time, level, kills, rank, cause, tags: getBuildTags(player), spell: player.spell, coins: shardGain, shards: shardGain, unlockedLevel: unlockedNext, loot: [] };
  profile.records.games++; if (victory) profile.records.wins++; profile.records.kills += kills;
  profile.records.bestLevel = Math.max(profile.records.bestLevel || 1, level);
  profile.records.bestTime = Math.max(profile.records.bestTime || 0, time);
  profile.records.bestRank = Math.min(profile.records.bestRank || 20, rank); saveProfile();
  dom.resultModal.classList.toggle('defeat', !victory);
  dom.resultCrest.innerHTML = victory ? SVG_CROWN : SVG_STAR;
  dom.resultKicker.textContent = victory ? 'DERNIER MAGE DEBOUT' : 'ÉLIMINÉ DANS L’ARÈNE';
  dom.resultTitle.textContent = victory ? 'Victoire !' : 'Défaite';
  dom.resultSubtitle.textContent = victory ? (unlockedNext ? `Niveau ${matchLevel} terminé — niveau ${unlockedNext} débloqué !` : `Niveau ${matchLevel} terminé !`) : (cause || 'La brume et les autres mages ont eu raison de vous.');
  dom.resultRank.textContent = `${ordinal(rank)} / 20`;
  dom.resultKills.textContent = String(kills);
  dom.resultLevel.textContent = String(level);
  dom.resultTime.textContent = fmtTime(time);
  if (dom.resultShards) dom.resultShards.textContent = `+${shardGain}`;
  if (dom.resultShardsDetail) dom.resultShardsDetail.textContent = `Base ${shBase} + classement ${shRank} + élims ${shKills} + niveau ${shLevel}${shWin ? ` + victoire ${shWin}` : ''} = ${shardGain} pièces · +${accGain.xpGain} XP de compte${accGain.levelAfter > accGain.levelBefore ? ` · Niveau de compte ${accGain.levelAfter} !` : ''}`;
  if (dom.resultLoot) { dom.resultLoot.textContent = 'Aucun objet — les personnages s’obtiennent à la boutique'; dom.resultLoot.style.color = ''; }
  dom.resultBuild.innerHTML = '';
  if (endStats.tags.length) { for (const t of endStats.tags.slice(0, 10)) { const s = document.createElement('span'); s.textContent = t; dom.resultBuild.appendChild(s); } }
  else { const s = document.createElement('span'); s.textContent = comboOf(player).name; dom.resultBuild.appendChild(s); }
  if (dom.levelup) dom.levelup.classList.add('hidden');
  dom.pause.classList.add('hidden');
  dom.result.classList.remove('hidden');
  if (unlockedNext) showToast(`Niveau ${unlockedNext} débloqué !`, 'gold');
  dom.reticle.classList.remove('active', 'enemy', 'aiming', 'locked');
  if (dom.aimMarker) dom.aimMarker.classList.remove('show');
}

/* =====================================================================
   v240 — RÉCOMPENSES & MISSIONS (gagnées uniquement en jouant)
   ===================================================================== */
const MISSIONS = [
  { id: 'play1', name: 'Premier pas dans l’arène', desc: 'Jouer 1 partie', target: 1, reward: 20, value: (p) => p.records.games },
  { id: 'kills10', name: 'Chasseur de mages', desc: 'Éliminer 10 mages', target: 10, reward: 30, value: (p) => p.records.kills },
  { id: 'level5', name: 'Ascension', desc: 'Atteindre le niveau 5 en une partie', target: 5, reward: 40, value: (p) => p.records.bestLevel },
  { id: 'win1', name: 'Maître de l’arène', desc: 'Gagner 1 partie', target: 1, reward: 60, value: (p) => p.records.wins }
];
function missionState(m, prof = profile) {
  const v = Math.min(m.target, Math.max(0, Math.floor(Number(m.value(prof)) || 0)));
  const claimed = (prof.claimedMissions || []).includes(m.id);
  return { id: m.id, name: m.name, desc: m.desc, target: m.target, reward: m.reward, value: v, done: v >= m.target, claimed };
}
function claimMission(id) {
  const m = MISSIONS.find((x) => x.id === id); if (!m) return 0;
  const st = missionState(m); if (!st.done || st.claimed) return 0;
  profile.claimedMissions.push(id); profile.coins += m.reward; saveProfile(); return m.reward;
}
const REWARD_TIERS = (() => {
  const out = [];
  const special = {
    1: ['Premier élément', 'Choisis ton 1er élément dans le Grimoire : ses sorts à 1 élément s’ouvrent.', 20],
    4: ['Deuxième élément', 'Choisis ton 2e élément : les paires mixtes s’ouvrent.', 35],
    7: ['Troisième élément', 'Choisis ton 3e élément : les 10 combinaisons à 3 éléments s’ouvrent.', 50]
  };
  for (let lv = 1; lv <= 12; lv++) {
    const sp = special[lv];
    out.push({ key: 'lvl' + lv, level: lv, name: sp ? `Niveau ${lv} — ${sp[0]}` : `Palier de compte ${lv}`, desc: sp ? sp[1] : 'Récompense de progression du compte.', shards: sp ? sp[2] : 10 + lv * 2 });
  }
  return out;
})();
function rewardTierInfo(t, prog = accountProgression()) {
  const claimed = (profile.claimedRewards || []).includes(t.key);
  const reached = prog.level >= t.level;
  return { ...t, reached, claimed, claimable: reached && !claimed };
}
function claimReward(key) {
  const t = REWARD_TIERS.find((x) => x.key === key); if (!t) return 0;
  const st = rewardTierInfo(t); if (!st.claimable) return 0;
  profile.claimedRewards.push(key); profile.coins += t.shards; saveProfile(); return t.shards;
}
function renderRewards() {
  if (!dom.rewardsList) return;
  const prog = accountProgression();
  if ($('rewards-coins')) $('rewards-coins').textContent = String(profile.coins || 0);
  dom.rewardsList.innerHTML = REWARD_TIERS.map((t) => {
    const st = rewardTierInfo(t, prog);
    const cls = st.claimed ? 'claimed' : st.claimable ? 'claimable' : st.reached ? 'claimed' : 'locked';
    return `<article class="rm-row ${cls}">
      <span class="rm-badge">Niv. ${t.level}</span>
      <div class="rm-copy"><strong>${t.name}</strong><small>${t.desc}</small></div>
      <span class="rm-reward">${COIN_ICO} ${t.shards}</span>
      <button class="rm-btn" type="button" data-reward="${t.key}" ${st.claimable ? '' : 'disabled'}>${st.claimed ? 'Récupéré' : st.reached ? 'Récupérer' : 'Niveau ' + t.level}</button>
    </article>`;
  }).join('');
  for (const b of dom.rewardsList.querySelectorAll('[data-reward]')) b.addEventListener('click', () => {
    const v = claimReward(b.dataset.reward); if (v > 0) { showToast(`Récompense récupérée : +${v} pièces.`, 'gold'); renderRewards(); refreshMenuUI(); }
  });
}
function renderMissions() {
  if (!dom.missionsList) return;
  if ($('missions-coins')) $('missions-coins').textContent = String(profile.coins || 0);
  dom.missionsList.innerHTML = MISSIONS.map((m) => {
    const st = missionState(m), pct = Math.round(st.value / st.target * 100);
    return `<article class="rm-row ${st.claimed ? 'claimed' : st.done ? 'claimable' : 'locked'}">
      <span class="rm-badge">${st.value} / ${st.target}</span>
      <div class="rm-copy"><strong>${m.name}</strong><small>${m.desc}</small><div class="rm-bar"><i style="width:${pct}%"></i></div></div>
      <span class="rm-reward">${COIN_ICO} ${m.reward}</span>
      <button class="rm-btn" type="button" data-mission="${m.id}" ${st.done && !st.claimed ? '' : 'disabled'}>${st.claimed ? 'Récupéré' : st.done ? 'Récupérer' : 'En cours'}</button>
    </article>`;
  }).join('');
  for (const b of dom.missionsList.querySelectorAll('[data-mission]')) b.addEventListener('click', () => {
    const v = claimMission(b.dataset.mission); if (v > 0) { showToast(`Mission accomplie : +${v} pièces.`, 'gold'); renderMissions(); refreshMenuUI(); }
  });
}

/* ---------- HUD ---------- */
/* Cache du HUD : n'écrit dans le DOM que lorsque la valeur change (évite des dizaines de recalculs de style par seconde). */
const hudCache = {};
function hudText(key, el, val, force) { if (!el) return; if (force || hudCache[key] !== val) { hudCache[key] = val; el.textContent = val; } }
function hudWidth(key, el, val, force) { if (!el) return; if (force || hudCache[key] !== val) { hudCache[key] = val; el.style.width = val; } }
function hudClass(key, el, cls, on, force) { if (!el) return; if (force || hudCache[key] !== on) { hudCache[key] = on; el.classList.toggle(cls, on); } }
function hudVar(key, el, prop, val, force) { if (!el) return; if (force || hudCache[key] !== val) { hudCache[key] = val; el.style.setProperty(prop, val); } }
function updateHud(force = false) {
  if (!player) return;
  const p = player;
  const combo = comboOf(p);
  // --- Vie, XP, niveau ---
  const hpPct = clamp(p.hp / p.maxHp, 0, 1) * 100;
  hudWidth('hpW', dom.hudHpFill, hpPct.toFixed(1) + '%', force);
  const shieldPct = clamp(p.shield / p.maxHp, 0, 1) * 100;
  hudWidth('shW', dom.hudShieldFill, (p.shield > 0 ? Math.max(shieldPct, 1.5) : 0) + '%', force);
  hudText('hpT', dom.hudHpText, `${Math.ceil(p.hp)} / ${p.maxHp}${p.shield > 0.5 ? ` (+${Math.round(p.shield)})` : ''}`, force);
  hudClass('hpLow', dom.hpBar, 'low', hpPct < 30, force);
  const xpNeedNow = xpNeedFor(p, p.level);
  hudWidth('xpW', dom.hudXpFill, (p.level >= MAX_LEVEL ? 100 : clamp(p.xp / xpNeedNow, 0, 1) * 100).toFixed(1) + '%', force);
  hudText('xpT', dom.hudXpText, p.level >= MAX_LEVEL ? 'Niveau max' : `${Math.floor(p.xp)} / ${xpNeedNow}`, force);
  // --- Vivants, temps, altitude ---
  hudText('alive', dom.hudAlive, String(aliveCount), force);
  hudText('time', dom.hudTime, fmtTime(gameTime), force);
  if (force || hudCache.alt !== p.alt) { hudCache.alt = p.alt; for (const chip of dom.altChips) chip.classList.toggle('active', Number(chip.dataset.alt) === p.alt); }
  // --- Brume ---
  const left = Math.max(0, mist.nextShrinkAt - gameTime);
  const _mseq = mistSeq();
  const lastPhase = mist.phase >= _mseq.length - 1;
  const nextR = mist.phase < _mseq.length - 1 ? _mseq[mist.phase + 1] : mist.current;
  const pRadius = Math.hypot(p.x, p.z);
  if (tut.active) {
    hudText('mist', dom.hudMist, 'Brume en pause', force);
    hudText('mistR', dom.hudMistRadius, 'Didacticiel', force);
    hudClass('mistWarn', dom.mistLine, 'warn', false, force);
    hudClass('mistAlertShow', dom.mistAlert, 'show', false, force);
  } else {
    const shrinking = mist.t < 1;
    const warnWin = !lastPhase && left <= 10;
    hudText('mist', dom.hudMist, lastPhase ? 'Brume finale' : `Brume dans ${fmtTime(left)}`, force);
    const radTxt = shrinking ? `Rayon ${Math.round(mist.current)} à ${Math.round(mist.to)} m` : warnWin ? `Rayon ${Math.round(mist.current)} à ${Math.round(nextR)} m` : `Rayon ${Math.round(mist.current)} m`;
    hudText('mistR', dom.hudMistRadius, radTxt, force);
    const _dSafe = mapActive ? Math.hypot(p.x - mapActive.fog.x, p.z - mapActive.fog.z) : pRadius;
    hudClass('mistWarn', dom.mistLine, 'warn', warnWin || _dSafe > mist.current, force);
    let alertTxt = '', alertDanger = false;
    if (p.alive) {
      // HUD allégé : le bandeau du haut donne déjà le compte à rebours et le rayon de brume.
      // Le grand bandeau rouge ne s'affiche que lorsque le joueur est réellement hors zone sûre.
      if (_dSafe > mist.current) { alertTxt = `Hors zone sûre — revenez dans le cercle (rayon ${Math.round(mist.current)} m)`; alertDanger = true; }
    }
    hudText('mistAlert', dom.mistAlertText, alertTxt, force);
    hudClass('mistAlertShow', dom.mistAlert, 'show', !!alertTxt, force);
    hudClass('mistAlertDanger', dom.mistAlert, 'danger', alertDanger, force);
  }
  // --- Dash ---
  const maxCharges = p.b.dashMaxCharges || 1;
  const dashAvail = (p.dashCharges || 0) > 0;
  const dashFrac = p.dashCd > 0 ? clamp(1 - p.dashCd / p.dashCdMax, 0, 1) : 1;
  hudClass('dashReady', dom.dashIndicator, 'ready', dashAvail, force);
  const cdDeg = `${(p.dashCd > 0 ? (1 - dashFrac) * 360 : 0).toFixed(0)}deg`;
  hudVar('dashDeg', dom.dashRingFill, '--cd', cdDeg, force);
  hudVar('dashDegT', dom.touchDashCd, '--cd', cdDeg, force);
  hudText('dashText', dom.dashText, maxCharges > 1 ? (dashAvail ? `Prêt ×${p.dashCharges}` : `${p.dashCd.toFixed(1)} s`) : (p.dashCd > 0 ? `${p.dashCd.toFixed(1)} s` : 'Prêt'), force);
  // --- Éléments : un emplacement s'ouvre au niveau 1, le 2e au niveau 4, le 3e au niveau 7 ---
  const unlockLv = [1, 4, 7];
  for (let i = 0; i < 3; i++) {
    const gEl = i === 0 ? dom.elemGlyph1 : i === 1 ? dom.elemGlyph2 : dom.elemGlyph3;
    const nEl = i === 0 ? dom.elemName1 : i === 1 ? dom.elemName2 : dom.elemName3;
    const sEl = i === 0 ? dom.slotElem1 : i === 1 ? dom.slotElem2 : dom.slotElem3;
    if (!gEl) continue;
    const chosen = ELEMENTS[p.loadout[i]] || null;
    const key = chosen ? chosen.key : 'lock' + i;
    const label = chosen ? chosen.name : `Niv. ${unlockLv[i]}`;
    const css = chosen ? chosen.css : '#8b93a6';
    if (force || hudCache['elG' + i] !== key) {
      hudCache['elG' + i] = key;
      if (!chosen) { gEl.innerHTML = `<span class="elem-lock">${SVG_LOCK}</span>`; nEl.textContent = label; }
      else { gEl.innerHTML = imgTag(`assets/icons/element-${chosen.key}.webp`, 'elem-ico-img', chosen.name); nEl.textContent = label; }
      gEl.style.color = css;
      if (sEl) { sEl.style.setProperty('--ec', css); sEl.classList.remove('swap'); void sEl.offsetWidth; sEl.classList.add('swap'); }
    }
    if (sEl) {
      const isLocked = !chosen;
      if (force || hudCache['elLock' + i] !== isLocked) {
        hudCache['elLock' + i] = isLocked;
        sEl.classList.toggle('locked', isLocked);
        sEl.classList.remove('inactive', 'third-on');
      }
    }
  }
  if (force || hudCache.comboKey !== combo.key) {
    hudCache.comboKey = combo.key;
    dom.comboGlyph.innerHTML = imgTag(comboAsset(combo.key), 'combo-ico-img', combo.name);
    dom.comboName.textContent = combo.name; dom.comboName.style.color = combo.css;
    dom.comboCdFill.style.background = combo.css;
  }
  // Vague 245 : le gros bouton d'attaque tactile porte l'icône, la couleur et le nom du pouvoir/élément en cours.
  if (dom.btnFire && (force || hudCache.fireKey !== combo.key)) {
    hudCache.fireKey = combo.key;
    dom.btnFire.style.setProperty('--fc', combo.css);
    if (dom.fireIco) { dom.fireIco.src = comboAsset(combo.key); dom.fireIco.alt = ''; }
    if (dom.fireLabel) dom.fireLabel.textContent = combo.key === 'base' ? 'ATTAQUE' : combo.tag;
    dom.btnFire.setAttribute('aria-label', `Attaquer — ${combo.name}${combo.key === 'base' ? '' : ' (' + combo.tag + ')'}`);
  }
  // Recharge courte et lisible : barre qui se remplit entre deux tirs de la combinaison.
  const interval = Math.max(0.05, getCastInterval(p));
  const cdLeft = clamp(p.fireTimer, 0, interval);
  hudWidth('comboCd', dom.comboCdFill, ((interval - cdLeft) / interval * 100).toFixed(1) + '%', force);
  hudClass('comboReady', dom.comboCdFill, 'ready', cdLeft <= 0.001, force);
  // v258 : recharge en horloge sur le gros bouton Attaquer (tout gris à l'appui, la couleur revient en tournant, petit éclat à la fin).
  if (dom.btnFire) {
    const waitFrac = clamp((interval - cdLeft) / interval, 0, 1);
    hudVar('fireCol', dom.btnFire, '--col', (waitFrac * 360).toFixed(1) + 'deg', force);
    hudClass('fireWait', dom.btnFire, 'cd-wait', cdLeft > 0.001, force);
    if (cdLeft <= 0.001 && !hudCache.fireReady) { hudCache.fireReady = true; dom.btnFire.classList.remove('cd-ready'); void dom.btnFire.offsetWidth; dom.btnFire.classList.add('cd-ready'); }
    else if (cdLeft > 0.001) hudCache.fireReady = false;
  }
  updateCharPowerHud(force);
  // --- Surcharge (pouvoir majeur, E / bouton) ---
  if (dom.btnPower) {
    let cls, txt;
    if (!p.ultUnlocked) { cls = 'locked'; txt = 'Bonus'; }
    else if (p.powerCharges > 0) { cls = 'active'; txt = `${p.powerCharges} tir${p.powerCharges > 1 ? 's' : ''}`; }
    else if (p.powerCd > 0.05) { cls = 'cool'; txt = `${p.powerCd.toFixed(1)} s`; }
    else { cls = 'ready'; txt = 'Prêt · E'; }
    if (force || hudCache.pwCls !== cls) { hudCache.pwCls = cls; dom.btnPower.classList.remove('locked', 'ready', 'cool', 'active'); dom.btnPower.classList.add(cls); }
    hudText('pwTxt', dom.powerText, txt, force);
    // v262 : recharge en horloge comme ATTAQUE et les pouvoirs — gris à l'appui, la couleur revient en tournant, éclat quand c'est prêt.
    const wait = p.ultUnlocked && p.powerCd > 0.05;
    const pct = !p.ultUnlocked ? 0 : clamp(1 - p.powerCd / POWER_CD, 0, 1) * 100;
    hudVar('pwCd', dom.btnPower, '--pcd', pct.toFixed(1) + '%', force);
    hudVar('pwCol', dom.btnPower, '--col', (pct * 3.6).toFixed(1) + 'deg', force);
    hudClass('pwWait', dom.btnPower, 'cd-wait', wait, force);
    if (cls === 'ready') {
      if (hudCache.pwReady !== true) { hudCache.pwReady = true; dom.btnPower.classList.remove('cd-ready'); void dom.btnPower.offsetWidth; dom.btnPower.classList.add('cd-ready'); }
    } else hudCache.pwReady = false;
  }
  // --- Alertes d'ambiance ---
  const _outR = mapActive ? Math.hypot(p.x - mapActive.fog.x, p.z - mapActive.fog.z) : pRadius;
  const outside = !tut.active && p.alive && _outR > mist.current;
  hudClass('outside', dom.mistEdge, 'outside', outside, force);
  hudClass('vignette', dom.vignette, 'low', p.alive && p.hp / p.maxHp < 0.3, force);
  hudClass('pulse', dom.pulseAlert, 'show', !tut.active && p.alive && p.alt === 2 && pulse.warn, force);
  // Bénédictions d'autel actives (Fureur / Célérité), avec compte à rebours.
  if (dom.blessingHud) {
    const bless = [];
    if ((p.shrineFuryT || 0) > 0) bless.push({ key: 'fury', label: 'Fureur', sec: Math.ceil(p.shrineFuryT), css: '#ff9a5a' });
    if ((p.shrineHasteT || 0) > 0) bless.push({ key: 'haste', label: 'Célérité', sec: Math.ceil(p.shrineHasteT), css: '#8ff5ff' });
    const bKey = bless.map((b) => b.key + b.sec).join('|');
    if (force || hudCache.bless !== bKey) {
      hudCache.bless = bKey;
      dom.blessingHud.innerHTML = bless.map((b) => `<span class="blessing-pill" style="--bc:${b.css}"><b>${b.label}</b><span>${b.sec} s</span></span>`).join('');
      dom.blessingHud.classList.toggle('hidden', !bless.length);
    }
  }
}
/* Objectif actuel unique : zone sûre si l'on est dehors ou menacé, sinon cristaux les plus intéressants (avec distance). */
function angleToward(dx, dz) {
  const cy = Math.cos(camState.yaw), sy = Math.sin(camState.yaw);
  return Math.atan2(-dx * cy + dz * sy, dx * sy + dz * cy) * 180 / Math.PI;
}
function updateHudMarkers() {
  const active = state === 'playing' && !!player && player.alive && !tut.active && !rotatingNow();
  if (!dom.objectiveMarker) return;
  let show = false, txt = '', ang = 0, altTxt = '', danger = false;
  if (active) {
    const _f = mapActive ? mapActive.fog : { x: 0, z: 0 };
    const r = Math.hypot(player.x - _f.x, player.z - _f.z);
    const left = Math.max(0, mist.nextShrinkAt - gameTime);
    const _mseq2 = mistSeq();
    const nextR = mist.phase < _mseq2.length - 1 ? _mseq2[mist.phase + 1] : mist.current;
    const outside = r > mist.current;
    const preWarn = mist.phase === 0 && left <= 10 && r > nextR - 1.5;
    if (outside || preWarn || r > mist.current - 5) {
      // Priorité : rejoindre la zone sûre.
      show = true; danger = outside;
      ang = angleToward(_f.x - player.x, _f.z - player.z);
      txt = outside ? `Zone sûre · ${Math.round(r)} m` : `Zone sûre · centre à ${Math.round(r)} m`;
    } else if (BOUNTY.active) {
      const bt = bountyTarget();
      if (bt) {
        show = true;
        const dB = Math.round(dist2d(player.x, player.z, bt.x, bt.z));
        ang = angleToward(bt.x - player.x, bt.z - player.z);
        txt = `Prime · ${bt.name.split(' ')[0]} · ${dB} m`;
        if (bt.alt !== player.alt) altTxt = bt.alt > player.alt ? 'monter' : 'descendre';
      }
    } else if (objectiveChest && !CHEST.opened) {
      // Objectif choisi par le joueur : le coffre du sommet, avec distance et indication pour monter (pas de flèche permanente).
      show = true;
      const dC = Math.round(dist2d(player.x, player.z, CHEST.x, CHEST.z));
      if (player.alt === 2) { ang = angleToward(CHEST.x - player.x, CHEST.z - player.z); txt = `Coffre · ${dC} m · au sommet`; }
      else {
        let gx = 0, gz = 0, bd = Infinity;
        for (const rp of RAMPS) { if (rp.from === player.alt) { const dd = dist2d(player.x, player.z, rp.bx, rp.bz); if (dd < bd) { bd = dd; gx = rp.bx; gz = rp.bz; } } }
        for (const pt of PORTALS) { if (pt.alt === player.alt && pt.toAlt === player.alt + 1) { const dd = dist2d(player.x, player.z, pt.x, pt.z); if (dd < bd) { bd = dd; gx = pt.x; gz = pt.z; } } }
        ang = angleToward(gx - player.x, gz - player.z);
        altTxt = 'monter';
        txt = `Coffre · ${dC} m · monter`;
      }
    } else if (player.alt === RELIC.alt && RELIC.active) {
      // Terrasse : la relique temporaire est annoncée par l'objectif (priorité sur les cristaux).
      show = true;
      ang = angleToward(RELIC.x - player.x, RELIC.z - player.z);
      txt = `Relique · ${Math.round(dist2d(player.x, player.z, RELIC.x, RELIC.z))} m`;
    } else {
      // Sinon : le groupe de cristaux le plus intéressant, toutes altitudes (flèche ▲ monter / ▼ descendre).
      const bestByAlt = [null, null, null];
      for (let alt = 0; alt < 3; alt++) {
        let best = null, bestScore = -Infinity, bestCnt = 0, bestD = 0;
        for (const p of pickups) {
          if (p.alt !== alt) continue;
          const d = dist2d(player.x, player.z, p.x, p.z);
          if (d > 46) continue;
          if (alt === player.alt && d < 3.6) continue;
          let cnt = 0;
          for (const q of pickups) { if (q.alt === alt && q !== p && dist2d(q.x, q.z, p.x, p.z) < 5.5) cnt++; }
          const cluster = cnt + 1;
          const score = cluster * 9 + (p.trailKey ? 14 : 0) + (p.temp ? -4 : 0) - d * 0.55 - (alt === player.alt ? 0 : 6);
          if (score > bestScore) { bestScore = score; best = p; bestCnt = cluster; bestD = d; }
        }
        if (best) bestByAlt[alt] = { p: best, cnt: bestCnt, d: bestD, score: bestScore };
      }
      let chosenAlt = player.alt, chosen = bestByAlt[player.alt];
      for (let alt = 0; alt < 3; alt++) {
        if (alt === player.alt || !bestByAlt[alt]) continue;
        if (!chosen || (bestByAlt[alt].score > chosen.score + 18 && bestByAlt[alt].d < 30)) { chosenAlt = alt; chosen = bestByAlt[alt]; }
      }
      if (chosen) {
        show = true;
        if (chosenAlt === player.alt) {
          ang = angleToward(chosen.p.x - player.x, chosen.p.z - player.z);
          txt = `Cristaux ×${chosen.cnt} · ${Math.round(chosen.d)} m`;
        } else {
          let gx = 0, gz = 0, bd = Infinity;
          for (const rp of RAMPS) {
            if (chosenAlt > player.alt && rp.from === player.alt && rp.to === chosenAlt) { const d = dist2d(player.x, player.z, rp.bx, rp.bz); if (d < bd) { bd = d; gx = rp.bx; gz = rp.bz; } }
            if (chosenAlt < player.alt && rp.to === player.alt && rp.from === chosenAlt) { const d = dist2d(player.x, player.z, rp.tx, rp.tz); if (d < bd) { bd = d; gx = rp.tx; gz = rp.tz; } }
          }
          for (const pt of PORTALS) {
            if (chosenAlt > player.alt && pt.alt === player.alt && pt.toAlt === chosenAlt) { const d = dist2d(player.x, player.z, pt.x, pt.z); if (d < bd) { bd = d; gx = pt.x; gz = pt.z; } }
          }
          if (bd === Infinity) { gx = chosen.p.x; gz = chosen.p.z; }
          ang = angleToward(gx - player.x, gz - player.z);
          altTxt = chosenAlt > player.alt ? 'monter' : 'descendre';
          txt = `Cristaux ×${chosen.cnt} · ${chosenAlt > player.alt ? 'monter' : 'descendre'} · ${Math.round(chosen.d)} m`;
        }
      }
    }
  }
  // --- Indicateurs en bord d'écran : coffre du sommet (toujours visible tant qu'il est fermé) et direction sûre (brume) ---
  if (dom.edgeChest || dom.edgeSafe) {
    const place = (el, arrowEl, deg, vis) => {
      if (!el) return;
      el.classList.toggle('hidden', !vis);
      if (!vis) return;
      const rad = deg * Math.PI / 180, cx = innerWidth * 0.5;
      const smallH = innerHeight < 480;
      let x, y;
      if (isTouchUi()) {
        // Vague 245 (revue visuelle) : sur tactile, l'indicateur reste dans une bande centrale dégagée (sous le HUD haut, au-dessus des sorts et boutons).
        const rx = Math.max(70, innerWidth * 0.5 - 150);
        const ry = smallH ? 40 : 58;
        const yMid = smallH ? 126 : innerHeight * 0.26;
        x = cx + Math.sin(rad) * rx; y = yMid - Math.cos(rad) * ry;
      } else {
        const rx = innerWidth * 0.5 - (smallH ? 62 : 70);
        // Marge haute plus grande pour ne jamais recouvrir le bandeau HUD ni l'objectif.
        const topPad = smallH ? 96 : 124, botPad = smallH ? 64 : 74;
        const ry = (innerHeight - topPad - botPad) * 0.5, yMid = (innerHeight + topPad - botPad) * 0.5;
        x = cx + Math.sin(rad) * rx; y = yMid - Math.cos(rad) * ry;
      }
      el.style.transform = `translate(${x.toFixed(1)}px, ${y.toFixed(1)}px) translate(-50%, -50%)`;
      if (arrowEl) arrowEl.style.transform = `rotate(${deg.toFixed(0)}deg)`;
    };
    let showChestEdge = false, chestAng = 0, chestTxt = '';
    let showSafeEdge = false, safeAng = 0;
    if (active) {
      const _fs = mapActive ? mapActive.fog : { x: 0, z: 0 };
      const r = Math.hypot(player.x - _fs.x, player.z - _fs.z);
      const left = Math.max(0, mist.nextShrinkAt - gameTime);
      const _mseq3 = mistSeq();
      const nextR = mist.phase < _mseq3.length - 1 ? _mseq3[mist.phase + 1] : mist.current;
      const outside = r > mist.current;
      const preWarn = mist.phase === 0 && left <= 10 && r > nextR - 1.5;
      if (outside || preWarn || (left <= 12 && r > mist.current - 6)) { showSafeEdge = true; safeAng = angleToward(_fs.x - player.x, _fs.z - player.z); }
      if (!CHEST.opened) {
        const dC = Math.round(dist2d(player.x, player.z, CHEST.x, CHEST.z));
        const nearTop = player.alt === 2 && dC < 8;
        if (!nearTop) {
          showChestEdge = true;
          if (player.alt === 2) chestAng = angleToward(CHEST.x - player.x, CHEST.z - player.z);
          else {
            let gx = CHEST.x, gz = CHEST.z, bd = Infinity;
            for (const rp of RAMPS) { if (rp.from === player.alt) { const dd = dist2d(player.x, player.z, rp.bx, rp.bz); if (dd < bd) { bd = dd; gx = rp.bx; gz = rp.bz; } } }
            for (const pt of PORTALS) { if (pt.alt === player.alt && pt.toAlt === player.alt + 1) { const dd = dist2d(player.x, player.z, pt.x, pt.z); if (dd < bd) { bd = dd; gx = pt.x; gz = pt.z; } } }
            chestAng = angleToward(gx - player.x, gz - player.z);
          }
          chestTxt = `Coffre ${dC} m`;
        }
      }
    }
    place(dom.edgeChest, dom.edgeChestArrow, chestAng, showChestEdge);
    if (showChestEdge && dom.edgeChestDist && dom.edgeChestDist.textContent !== chestTxt) dom.edgeChestDist.textContent = chestTxt;
    place(dom.edgeSafe, dom.edgeSafeArrow, safeAng, showSafeEdge);
    if (dom.edgeSafe) dom.edgeSafe.classList.toggle('danger', showSafeEdge && danger);
  }
  dom.objectiveMarker.classList.toggle('hidden', !show);
  dom.objectiveMarker.classList.toggle('danger', danger);
  if (show) {
    if (dom.objectiveArrow) dom.objectiveArrow.style.transform = `rotate(${ang.toFixed(0)}deg)`;
    if (dom.objectiveText.textContent !== txt) dom.objectiveText.textContent = txt;
    if (dom.objectiveAlt) {
      if (altTxt) dom.objectiveAlt.textContent = altTxt;
      dom.objectiveAlt.classList.toggle('hidden', !altTxt);
    }
  }
}

/* =====================================================================
   9. DÉPLACEMENT, RAMPES, ALTITUDES & EFFETS VISUELS
   ===================================================================== */
let cameraShake = 0;
function rampCoords(r, x, z) {
  const relX = x - r.bx, relZ = z - r.bz;
  return { s: (relX * r.hx + relZ * r.hz) / r.len, latSigned: relX * r.hz - relZ * r.hx, lat: Math.abs(relX * r.hz - relZ * r.hx) };
}
const RAMP_ATTACH_BOTTOM = 0.08;
const RAMP_ATTACH_TOP = 0.94;
const RAMP_PAD = 0.25;
const RAMP_UNDER_CLEAR = 3.3; // hauteur de dalle (m) au-delà de laquelle on circule librement SOUS la rampe
/* Emprise solide d'une rampe vue d'une altitude (côté bas : s > 0,08 ; côté haut : 0,001 < s < 0,94) :
   un seul calcul pour le blocage, la profondeur d'enfoncement et le pas de sortie toléré. */
function rampSolidAt(alt, x, z) {
  let best = null;
  for (const r of RAMPS) {
    if (r.from !== alt && r.to !== alt) continue;
    const c = rampCoords(r, x, z);
    if (c.lat > r.w / 2 + RAMP_PAD) continue;
    const inFrom = r.from === alt && c.s > RAMP_ATTACH_BOTTOM && c.s < 1.02;
    const inTo = r.to === alt && c.s > 0.001 && c.s < RAMP_ATTACH_TOP;
    if (!inFrom && !inTo) continue;
    // v257 : le volume SOUS la rampe est libre dès que le tablier laisse passer le personnage (dessous à ~1,3 m sous la dalle).
    // Avant, toute l'emprise de la rampe était solide à l'altitude de départ : mur invisible sous la rampe.
    if (inFrom) { const deckH = lerp(r.y0, r.y1, c.s) - LEVEL_Y[alt]; if (deckH > RAMP_UNDER_CLEAR) continue; }
    const dLat = (r.w / 2 + RAMP_PAD) - c.lat;
    const dAlong = (inFrom ? c.s - RAMP_ATTACH_BOTTOM : c.s - 0.001) * r.len;
    const depth = Math.min(dLat, dAlong);
    if (!best || depth > best.depth) best = { r, s: c.s, lat: c.lat, depth };
  }
  return best;
}
function rampBlocked(alt, x, z) { return rampSolidAt(alt, x, z) !== null; }
function rampHardDepth(alt, x, z) { const hit = rampSolidAt(alt, x, z); return hit ? hit.depth : 0; }
function surfaceY(alt, x, z, yRef) {
  for (const r of RAMPS) {
    if (r.from !== alt && r.to !== alt) continue;
    const c = rampCoords(r, x, z);
    if (c.s > 0 && c.s < 1 && c.lat < r.w / 2) {
      const ry = lerp(r.y0, r.y1, c.s);
      // v257 : avec yRef (entité au sol sous la rampe), on ne renvoie la pente que si l'entité est réellement sur la rampe.
      if (yRef == null || !Number.isFinite(yRef) || Math.abs(ry - yRef) <= 1.6) return ry;
    }
  }
  return LEVEL_Y[alt];
}
function pushOutObstacles(alt, x, z, radius) {
  for (let iter = 0; iter < 3; iter++) {
    for (const o of OBSTACLES[alt]) {
      const dx = x - o.x, dz = z - o.z, d = Math.hypot(dx, dz), min = o.r + radius;
      if (d < min) {
        if (d < 0.0001) { x += min; } else { const k = min / d; x = o.x + dx * k; z = o.z + dz * k; }
      }
    }
  }
  // v147 : coin entre deux obstacles (exclusions qui se chevauchent) → glissement perpendiculaire pour débloquer.
  let overlaps = 0, deep = null, deepOver = 0;
  for (const o of OBSTACLES[alt]) { const over = o.r + radius - Math.hypot(x - o.x, z - o.z); if (over > 0) { overlaps++; if (over > deepOver) { deepOver = over; deep = o; } } }
  if (overlaps >= 1 && deepOver > 0.02 && deep) {
    const dx = x - deep.x, dz = z - deep.z, d = Math.hypot(dx, dz) || 1, dist = deep.r + radius + 0.05;
    const cands = [{ x: deep.x + (-dz / d) * dist, z: deep.z + (dx / d) * dist }, { x: deep.x + (dz / d) * dist, z: deep.z + (-dx / d) * dist }];
    let best = null, bestScore = -Infinity;
    for (const c of cands) {
      let worst = 0;
      for (const o of OBSTACLES[alt]) worst = Math.max(worst, o.r + radius - Math.hypot(c.x - o.x, c.z - o.z));
      const rr = Math.hypot(c.x, c.z), out = alt < 2 && rr < CLIFF_RMIN[alt] ? (CLIFF_RMIN[alt] - rr) * 6 : 0;
      const sc = -worst * 12 - out - (rr > LEVEL_R[alt] - 0.8 ? 6 : 0) - Math.hypot(c.x - x, c.z - z) * 0.1;
      if (sc > bestScore) { bestScore = sc; best = c; }
    }
    if (best) { x = best.x; z = best.z; }
  }
  return { x, z };
}
function clampToWalkablePoint(alt, x, z, margin = 0) {
  if (mapActive) { const c = mapClamp(alt, x, z, margin); return { x: c.x, z: c.z }; }
  let r = Math.hypot(x, z);
  if (alt === 0) r = clamp(r, CLIFF_RMIN[0] + margin, LEVEL_R[0] - 1.1 - margin);
  else if (alt === 1) r = clamp(r, CLIFF_RMIN[1] + margin, LEVEL_R[1] - 1.0 - margin);
  else r = Math.min(r, LEVEL_R[2] - 1.0 - margin);
  if (r < 0.001) return { x: 0, z: 0 };
  const a = Math.atan2(z, x); return { x: Math.cos(a) * r, z: Math.sin(a) * r };
}
function hasLineOfSight(alt, ax, az, bx, bz) {
  const dx = bx - ax, dz = bz - az, len2 = dx * dx + dz * dz || 1;
  for (const o of OBSTACLES[alt]) {
    const t = clamp(((o.x - ax) * dx + (o.z - az) * dz) / len2, 0, 1);
    const px = ax + dx * t, pz = az + dz * t;
    if (Math.hypot(o.x - px, o.z - pz) < o.r * 0.82) return false;
  }
  return true;
}
function pointNearBoundary(alt, e, d = 1.9) {
  if (mapActive) { for (const o of OBSTACLES[alt]) if (dist2d(e.x, e.z, o.x, o.z) - o.r < d) return true; return mapNearBoundary(alt, e.x, e.z, d); }
  const rr = Math.hypot(e.x, e.z);
  if (LEVEL_R[alt] - rr < d) return true;
  if (alt === 1 && rr - LEVEL_INNER[1] < d) return true;
  for (const o of OBSTACLES[alt]) if (dist2d(e.x, e.z, o.x, o.z) - o.r < d) return true;
  return false;
}

function onAltitudeChanged(e, fell = false) {
  e.y = LEVEL_Y[e.alt];
  if (e.isPlayer) e.maxAltReached = Math.max(e.maxAltReached || 0, e.alt);
  if (e.isPlayer && !fell) {
    if (e.alt === 1) tutComplete('climb');
    else if (e.alt >= 2) tutComplete('climb2');
  }
  recalcMaxHp(e, 0);
  if (e.isPlayer) {
    // Un seul message court par changement d'altitude, en haut, jamais empilé.
    const z = ZONES[e.alt];
    showZoneToast(`${z.name} · Alt. ${e.alt}`, fell ? 'danger' : e.alt === 2 ? 'gold' : e.alt === 1 ? '' : 'good');
    e.invuln = Math.max(e.invuln, 0.8);
    if (e.np) e.np.lastAlt = e.alt;
  } else {
    e.portalCd = Math.max(e.portalCd, 1.2);
    if (e.ai) { e.ai.think = 0.15; e.ai.targetId = null; }
  }
}

function fallToLower(e) {
  if (e.onRamp || e.alt <= 0 || !e.alive) return;
  const oldAlt = e.alt, newAlt = oldAlt - 1;
  if (mapActive) { mapFallToLower(e, newAlt); return; }
  let ang = Math.atan2(e.z, e.x), rr = Math.hypot(e.x, e.z);
  rr = clamp(rr, CLIFF_RMIN[newAlt] + 0.3, LEVEL_R[newAlt] - 1.6);
  let nx = Math.cos(ang) * rr, nz = Math.sin(ang) * rr;
  for (let i = 0; i < 12; i++) {
    const cand = pushOutObstacles(newAlt, nx, nz, e.radius + 0.2);
    const cr = Math.hypot(cand.x, cand.z);
    const okR = cr > CLIFF_RMIN[newAlt] + 0.15 && cr < LEVEL_R[newAlt] - 0.9;
    if (!rampBlocked(newAlt, cand.x, cand.z) && okR) { nx = cand.x; nz = cand.z; break; }
    ang += 0.28; nx = Math.cos(ang) * rr; nz = Math.sin(ang) * rr;
  }
  const rawDmg = Math.min(14, Math.max(4, 3 + 0.06 * e.maxHp));
  e.alt = newAlt; e.dashT = 0; e.onRamp = null; e.x = nx; e.z = nz; e.y = LEVEL_Y[newAlt]; e.fallDrop = 5.5; e.trapCd = Math.max(e.trapCd, 0.7);
  e.airY = 0; e.jumpV = 0; e.grounded = true;
  onAltitudeChanged(e, true);
  e.hp = Math.max(1, e.hp - rawDmg); // une chute ne tue jamais
  e.flash = 0.25; e.invuln = Math.max(e.invuln, 0.45);
  spawnRing(e.x, e.y + 0.1, e.z, e.isPlayer ? 0xffdf9a : 0xb9a8ff, 0.5, 3.4, 0.5, { opacity: 0.8 });
  if (e.isPlayer) {
    showDamageNumber(rawDmg, 'fall', 'Chute', null, null, null);
    showLastDamage('Chute', rawDmg, 'fall'); flashDamage();
    cameraShake = Math.min(1, cameraShake + 0.35);
  }
}

function moveEntity(e, dx, dz, dt) {
  if (!e.alive) return;
  const dist = Math.hypot(dx, dz);
  if (dist <= 0.45) { moveEntityStep(e, dx, dz, dt); return; }
  // Déplacement long (dash, recul, attraction) : on le découpe en petits pas pour ne pas traverser murs et rampes.
  const steps = Math.min(24, Math.ceil(dist / 0.45));
  const startAlt = e.alt;
  for (let i = 0; i < steps && e.alive; i++) {
    moveEntityStep(e, dx / steps, dz / steps, dt);
    if (e.alt !== startAlt) break; // rampe franchie ou chute : le reste du déplacement est abandonné
  }
}

function moveEntityStep(e, dx, dz, dt) {
  if (!e.alive) return;
  // 1) Déjà sur une rampe : suivre la pente, borné latéralement
  if (e.onRamp) {
    const r = e.onRamp;
    const nx = e.x + dx, nz = e.z + dz;
    const c = rampCoords(r, nx, nz);
    const rawS = c.s;
    const s = clamp(rawS, 0, 1);
    const maxLat = r.w / 2 - 0.38;
    const lat = clamp(c.latSigned, -maxLat, maxLat);
    const px = r.bx + r.hx * (s * r.len) + r.hz * lat;
    const pz = r.bz + r.hz * (s * r.len) - r.hx * lat;
    if (rawS <= 0 && s <= 0.0001) {
      e.onRamp = null; e.alt = r.from; e.x = px; e.z = pz; e.y = LEVEL_Y[r.from]; return;
    }
    if (rawS >= 1 && s >= 0.9999) {
      e.onRamp = null; e.alt = r.to; e.x = px; e.z = pz; e.y = LEVEL_Y[r.to];
      onAltitudeChanged(e, false); return;
    }
    e.x = px; e.z = pz; e.y = lerp(r.y0, r.y1, s); return;
  }
  // 2) Tentative d'accroche à une rampe (bas ou haut)
  let nx = e.x + dx, nz = e.z + dz;
  for (const r of RAMPS) {
    if (r.from !== e.alt && r.to !== e.alt) continue;
    const c = rampCoords(r, nx, nz);
    if (c.lat > r.w / 2 - 0.38) continue;
    if (r.from === e.alt && c.s > 0 && c.s <= RAMP_ATTACH_BOTTOM) {
      if (e.isPlayer && tutorialBlocksClimb()) {
        // La rampe s'ouvre seulement à l'étape « Monter à l'altitude 1 ».
      } else if (!e.isPlayer && !botClimbOpen(e)) {
        // v241 : un bot n'accroche une rampe que lorsque sa vague de montée est ouverte.
      } else {
        const s = clamp(c.s, 0, 1); const lat = clamp(c.latSigned, -(r.w / 2 - 0.38), r.w / 2 - 0.38);
        e.onRamp = r; e.x = r.bx + r.hx * (s * r.len) + r.hz * lat; e.z = r.bz + r.hz * (s * r.len) - r.hx * lat; e.y = lerp(r.y0, r.y1, s);
        return;
      }
    }
    // Les bots n'accrochent une rampe que par le bas : ils ne redescendent jamais par erreur.
    // v151 : accroche par le haut seulement si la position visée est AU-DELÀ du bord de la dalle (s < 1).
    // Avant, un joueur qui continuait d'avancer après le haut de la rampe était ramené sur le sommet à chaque image
    // (il restait bloqué / traversait la dalle) ; désormais il marche simplement sur l'étage.
    if (r.to === e.alt && !e.ai && c.s >= RAMP_ATTACH_TOP && c.s < 1) {
      const s = Math.min(c.s, 1); const lat = clamp(c.latSigned, -(r.w / 2 - 0.38), r.w / 2 - 0.38);
      e.onRamp = r; e.x = r.bx + r.hx * (s * r.len) + r.hz * lat; e.z = r.bz + r.hz * (s * r.len) - r.hx * lat; e.y = lerp(r.y0, r.y1, s);
      return;
    }
  }
  // 3) Sol : obstacles, rampes surélevées, bords
  // Sécurité anti-blocage : si l'entité se trouve déjà dans l'emprise d'une rampe sans être dessus
  // (glissement, dash, projection), on la laisse ressortir au lieu de la figer sur place.
  if (rampBlocked(e.alt, nx, nz)) {
    const depth0 = rampHardDepth(e.alt, e.x, e.z);
    const okStep = (qx, qz) => !rampBlocked(e.alt, qx, qz) || rampHardDepth(e.alt, qx, qz) <= depth0 + 0.0005;
    if (depth0 > 0) {
      // Déjà dans l'emprise (poussée, détachement) : on tolère seulement les pas qui n'enfoncent pas davantage.
      if (!okStep(nx, nz)) {
        if (okStep(nx, e.z)) nz = e.z;
        else if (okStep(e.x, nz)) nx = e.x;
        else { nx = e.x; nz = e.z; }
      }
    } else if (okStep(nx, e.z)) nz = e.z;
    else if (okStep(e.x, nz)) nx = e.x;
    else { nx = e.x; nz = e.z; }
  }
  let p = pushOutObstacles(e.alt, nx, nz, e.radius);
  if (mapActive) {
    // v258 : bords de la map du thème (forme réelle : rectangle, disque, anneau, îlots...).
    if (mapWalkable(e.alt, p.x, p.z, 0.15)) { e.x = p.x; e.z = p.z; e.y = LEVEL_Y[e.alt]; }
    else if (mapWalkable(e.alt, p.x, e.z, 0.15)) { e.x = p.x; e.y = LEVEL_Y[e.alt]; }
    else if (mapWalkable(e.alt, e.x, p.z, 0.15)) { e.z = p.z; e.y = LEVEL_Y[e.alt]; }
    else if (e.alt > 0 && !e.ai) { e.x = p.x; e.z = p.z; fallToLower(e); return; }
    else { e.y = LEVEL_Y[e.alt]; }
  } else {
  let rr = Math.hypot(p.x, p.z);
  if (e.alt === 0) {
    const rmin = CLIFF_RMIN[0], rmax = LEVEL_R[0] - 0.75;
    if (rr < rmin) { const k = rmin / Math.max(rr, 0.001); p.x *= k; p.z *= k; rr = rmin; }
    else if (rr > rmax) { const k = rmax / rr; p.x *= k; p.z *= k; }
  } else if (e.alt === 1) {
    if (rr > LEVEL_R[1] + 0.22) {
      // Les bots restent sur leur étage (pas de chute accidentelle) ; le joueur, lui, tombe à l'étage inférieur.
      if (e.ai) { const k = (LEVEL_R[1] - 0.9) / rr; p.x *= k; p.z *= k; }
      else { e.x = p.x; e.z = p.z; fallToLower(e); return; }
    }
    const rmin = CLIFF_RMIN[1];
    if (rr < rmin) { const k = rmin / Math.max(rr, 0.001); p.x *= k; p.z *= k; }
  } else if (e.alt === 2) {
    if (rr > LEVEL_R[2] + 0.16) {
      if (e.ai) { const k = (LEVEL_R[2] - 0.9) / rr; p.x *= k; p.z *= k; }
      else { e.x = p.x; e.z = p.z; fallToLower(e); return; }
    }
  }
  e.x = p.x; e.z = p.z; e.y = LEVEL_Y[e.alt];
  }
  // v151 : sur le seuil bas d'une rampe (la courte bande d'1,1 m avant la zone bloquée), on marche SUR le tablier
  // (hauteur de la pente) au lieu de s'enfoncer dedans : aucun clipping des jambes quand on longe le pied d'une rampe.
  const syA = surfaceY(e.alt, e.x, e.z, e.y);
  if (syA > e.y && syA - e.y <= 0.9) e.y = syA;
}

/* ---------- Effets visuels ---------- */
function spawnRing(x, y, z, color, fromR, toR, dur = 0.45, opts = {}) {
  // v256 : un anneau d'effet au sol dure 1 s au maximum, s'efface en fondu puis est retiré de la scène et libéré (updateEffects).
  dur = Math.min(1, Math.max(0.05, Number(dur) || 0.45));
  const m = new THREE.Mesh(GEO.ringUnit, basic(color, { transparent: true, opacity: opts.opacity ?? 0.85, side: THREE.DoubleSide, depthWrite: false, blending: opts.additive ? THREE.AdditiveBlending : THREE.NormalBlending }));
  m.rotation.x = -Math.PI / 2; m.position.set(x, y, z); m.scale.setScalar(fromR); m.castShadow = false; m.renderOrder = 2;
  fxGroup.add(m);
  effects.push({ mesh: m, life: dur, dur, fromR, toR, opacity: opts.opacity ?? 0.85, rise: opts.rise || 0 });
}
function spawnBeamFlash(x, y, z, color) {
  spawnRing(x, y + 0.05, z, color, 0.25, 1.25, 0.22, { opacity: 0.8, additive: true });
}
function updateEffects(dt) {
  for (let i = effects.length - 1; i >= 0; i--) {
    const ef = effects[i]; ef.life -= dt;
    const t = clamp(1 - ef.life / ef.dur, 0, 1);
    ef.mesh.scale.setScalar(lerp(ef.fromR, ef.toR, easeOut(t)));
    ef.mesh.material.opacity = ef.opacity * (1 - t);
    if (ef.rise) ef.mesh.position.y += ef.rise * dt;
    if (ef.life <= 0) { fxGroup.remove(ef.mesh); disposeObject3D(ef.mesh); effects.splice(i, 1); }
  }
}

/* =====================================================================
   10. DÉGÂTS, POISON, MORTS & XP
   ===================================================================== */
/* Refonte session 1 : un seul effet dans le temps par entité (jamais cumulable). La brûlure décroît avec le temps
   et s'arrête dès que la source meurt (contact rompu). */
function applyIgnite(target, source, dps, duration = 2.5) {
  if (!target || !target.alive || !source) return;
  const cap = Math.min(duration, 2.8);
  const t = target.dot;
  if (t && t.kind === 'burn') {
    // Non cumulable : on garde le plus fort, la durée est plafonnée (elle ne s'allonge pas indéfiniment).
    if (dps > t.dps) t.dps = dps;
    t.time = Math.max(t.time, cap); t.src = source; t.srcId = source.id;
    if (t.tick <= 0) t.tick = 0.4;
    return;
  }
  target.dot = { kind: 'burn', dps, time: cap, maxTime: cap, src: source, srcId: source.id, tick: 0.4 };
}
function applyPoison(target, stacks, source, duration = 3.2) { applyIgnite(target, source, 3.0 * (1 + (source && source.isPlayer ? (source.poisonBonusPct || 0) : 0)), Math.min(duration, 2.5)); }
/* Gel : les bots sont immobilisés brièvement (puis immunisés 2,2 s) ; le joueur est seulement ralenti, jamais bloqué. */
function applyFreeze(target, time, source) {
  if (!target || !target.alive) return;
  if (target.isPlayer) { slowEntity(target, Math.min(1.0, time * 0.8), 0.55); return; }
  if (target.freezeImmune > 0 || target.freeze > 0) return;
  if (target.tier === 'legende' && source && !source.isPlayer) time *= 0.65;
  target.freeze = Math.max(target.freeze, time);
  target.freezeImmune = time + 2.2;
  target.slowTime = 0; target.slowMul = 0.85;
  spawnRing(target.x, surfaceY(target.alt, target.x, target.z, target.y) + 0.12, target.z, 0x9feaff, 0.35, 1.9, 0.45, { opacity: 0.85, additive: true });
  spawnRing(target.x, surfaceY(target.alt, target.x, target.z, target.y) + 0.16, target.z, 0xe6fbff, 0.25, 1.25, 0.35, { opacity: 0.9, additive: true });
  addBurst(target.x, surfaceY(target.alt, target.x, target.z, target.y) + 1.1, target.z, 0xcff6ff, 0.5, 1.9, 0.32, 0.85);
}
/* Aveuglement : les bots perdent leur cible et tirent au hasard ; le joueur voit un voile de vapeur (#steam-overlay). */
function applyBlind(target, time, source) {
  if (!target || !target.alive) return;
  if (target.isPlayer) {
    target.blind = Math.max(target.blind || 0, Math.min(1.4, time * 0.85));
    if (dom.steamOverlay) dom.steamOverlay.classList.add('show');
    return;
  }
  target.blind = Math.max(target.blind || 0, Math.min(2.2, time));
  if (target.ai) { target.ai.targetId = null; target.ai.lastTargetId = null; target.ai.reactT = 0.5; }
}

const dmgTotals = {};
let lastHitInfo = null; // preuve/tests : dernier coup infligé (dégâts, critique, tête)
let noRandomCrit = false; // tests : désactive les critiques aléatoires (le critique tête reste garanti)
const combatStats = { headshotsDealt: 0, headshotsTaken: 0, critsDealt: 0, critsTaken: 0, hitsDealt: 0, hitsTaken: 0, maxCritDealt: 0, maxCritTaken: 0, maxCritTakenPct: 0 };
function trackDamage(kind, dealt, caster) { if (dealt > 0 && (!caster || caster.isPlayer)) dmgTotals[kind] = (dmgTotals[kind] || 0) + dealt; }
function hitWithEffects(caster, target, baseAmount, opts = {}) {
  if (!target.alive || !caster) return 0;
  let amount = baseAmount, crit = false, headshot = false;
  const kind = opts.kind || 'other';
  caster._lastHitDist = dist2d(caster.x, caster.z, target.x, target.z);
  amount *= damageMultFor(caster, kind, target);
  // Vague 242, équilibrage : le joueur commence niveau 0 (sans combo) ; léger bonus de dégâts contre les bots pour tenir la cible 20–40 % de victoires.
  if (caster.isPlayer && !target.isPlayer) amount *= PLAYER_DMG_VS_BOTS;
  if (caster.pw && caster.pw.givre && target.freeze > 0) amount *= 1.25; // Givre profond
  // Vague 242 : critique de PRÉCISION (plus de critique tête). Seuls les tirs directs (canCrit: true) peuvent critiquer :
  // un tir direct au CENTRE de la cible (opts.precision) inflige ×1,75 ; un tir sur le bord ne critique pas (joueur).
  // Les zones, le poison et les brûlures arrivent sans canCrit et ne critiquent jamais. Les bots critiques rarement (6 %).
  const allowCrit = opts.canCrit === true;
  if (allowCrit) {
    if (opts.precision && caster.isPlayer) {
      crit = true; headshot = false;
      amount *= PRECISION_CRIT_MULT;
    } else if (!caster.isPlayer && !noRandomCrit && grandom() < BOT_PRECISION_CRIT_CHANCE) {
      crit = true; headshot = false;
      amount *= Math.min(caster.b.critMult || PRECISION_CRIT_MULT, PRECISION_CRIT_MULT);
    }
  }
  // v240 : le plafond de 30 % des PV max pour un critique de bot est appliqué dans applyDamage, APRÈS les multiplicateurs
  // (altitude, amortissement des triples, armure), sinon le critique final pouvait dépasser 30 % (38,1 % mesuré à l'altitude 2).
  const dealt = applyDamage(target, amount, caster, { ...opts, crit, headshot });
  trackDamage(kind, dealt, caster);
  if (dealt > 0) {
    lastHitInfo = { at: gameTime, targetId: target.id, target: target.name, kind, base: +baseAmount.toFixed(3), amount: +dealt.toFixed(3), crit, precision: !!opts.precision, precisionD: opts.precisionD != null ? +opts.precisionD.toFixed(3) : null, targetRadius: target.radius, headshot, casterIsPlayer: !!caster.isPlayer, caster: caster.name, targetAlive: target.alive };
    if (headshot) { if (caster.isPlayer) combatStats.headshotsDealt++; else if (target.isPlayer) combatStats.headshotsTaken++; }
    if (crit) { if (caster.isPlayer) combatStats.critsDealt++; else if (target.isPlayer) combatStats.critsTaken++; }
    if (caster.isPlayer) { combatStats.hitsDealt++; if (crit) combatStats.maxCritDealt = Math.max(combatStats.maxCritDealt, dealt); }
    else if (target.isPlayer) {
      combatStats.hitsTaken++;
      if (crit) { combatStats.maxCritTaken = Math.max(combatStats.maxCritTaken, dealt); combatStats.maxCritTakenPct = Math.max(combatStats.maxCritTakenPct, +(dealt / Math.max(1, target.maxHp)).toFixed(3)); }
    }
  }
  if (dealt > 0 && caster.isPlayer && target !== caster) { showHitmarker(crit, false); sfx(crit ? 'headshot' : 'hit', { minGap: 55 }); }
  if (crit && target.alive) spawnRing(target.x, surfaceY(target.alt, target.x, target.z, target.y) + 1.3, target.z, 0xffe18a, 0.3, 1.9, 0.32, { opacity: 0.95, additive: true });
  if (target.alive && dealt > 0) {
    if (opts.ignite && caster.pw && caster.pw.braise) applyIgnite(target, caster, 5 * powerScale(caster) * (caster.isPlayer ? 1 : 0.6), 2.5);
    if (opts.freeze != null && !(caster.isPlayer === false && target.isPlayer && gameTime < SPAWN_GRACE)) applyFreeze(target, opts.freeze, caster);
    if (opts.blind != null) applyBlind(target, opts.blind, caster);
  }
  return dealt;
}

function applyDamage(target, rawAmount, source, opts = {}) {
  if (!target.alive || rawAmount <= 0) return 0;
  if (target.invuln > 0) return 0; // invulnérabilité réelle : dash, second souffle, arrivée sur un étage, chute
  // Grâce de spawn : aucun bot n'agresse le joueur pendant les 15 premières secondes (tirs, zones, brûlure).
  if (target.isPlayer && source && !source.isPlayer && gameTime < SPAWN_GRACE) return 0;
  let amount = rawAmount;
  if (source && source.poisonStacks > 0) {
    const w = (source.poisonSrc && source.poisonSrc.up.weakenPct) || 0;
    if (w > 0) amount *= 1 - w;
  }
  if (source && !source.isPlayer) {
    if (target.isPlayer) {
      // Refonte session 1 : DPS de contact divisé par ~3 à l'altitude 0 ; la difficulté monte avec l'altitude du bot (0/1/2).
      const alt = clamp(source.alt != null ? source.alt : 0, 0, 2);
      amount *= BOT_DMG_ALT[alt];
      // Refonte session 2 : les combinaisons à 3 éléments des bots du sommet sont amorties sur le joueur (menaçantes mais pas quasi létales en un sort).
      const cbSrc = source.comboKey ? COMBOS[source.comboKey] : null;
      if (cbSrc && cbSrc.triple) amount *= 0.62;
    } else {
      // Duels entre bots : assez létaux en début de partie (vivants ≈ 14 à 2 min), puis amortis quand le joueur monte en puissance (≈ 8 à 4 min).
      const lateK = clamp((gameTime - 100) / 60, 0, 1);
      const bvb = BOT_VS_BOT * (1 - 0.08 * lateK);
      amount *= bvb;
    }
  }
  const totalArmor = playerArmorOf(target);
  if (totalArmor > 0) amount *= 1 - totalArmor;
  // Bots : un critique (tête) reste rare et ne peut jamais tuer en un seul tir : au plus 30 % des PV max de la cible.
  // Appliqué ici sur le montant final (après BOT_DMG_ALT, amortissement triple et armure) pour que la perte de PV réelle soit bornée.
  if (opts.crit && source && !source.isPlayer) amount = Math.min(amount, Math.max(1, target.maxHp * 0.30));
  let absorbed = 0;
  if (target.shield > 0) {
    absorbed = Math.min(target.shield, amount);
    target.shield -= absorbed; amount -= absorbed;
    if (target.shield <= 0.001) target.shield = 0;
  }
  if (amount > 0) target.hp -= amount;
  target.noDamageT = 0;
  target.lastHitBy = source || null; target.lastHitT = gameTime; if (source) target.lastHitName = source.name;
  target.flash = 0.16;
  if (target.isPlayer) {
    if (amount > 0.3) {
      sfx('hurt', { minGap: 130 });
      cameraShake = Math.min(1, cameraShake + Math.min(0.55, amount / Math.max(45, target.maxHp) * 1.3));
      // Source toujours lisible : arc directionnel, chiffre flottant avec le nom de la source, flash discret, dernier coup en HUD.
      const dmgKind = opts.kind || 'other';
      const label = damageSourceLabel(source, dmgKind);
      let wx = null, wz = null, wy = null;
      if (opts.fromX != null) { wx = opts.fromX; wz = opts.fromZ; wy = opts.fromY != null ? opts.fromY : LEVEL_Y[target.alt] + 1.8; }
      else if (source && source !== target && source.alt === target.alt) { wx = source.x; wz = source.z; wy = LEVEL_Y[source.alt] + 2.0; }
      else if (dmgKind === 'mist') { const rr = Math.hypot(target.x, target.z) || 1; wx = target.x + (target.x / rr) * 7; wz = target.z + (target.z / rr) * 7; wy = LEVEL_Y[target.alt] + 1.4; }
      if (wx != null && dmgKind !== 'fall') {
        // Flèche franche à chaque coup ; pour la brûlure (ticks), une flèche par seconde maximum.
        if (dmgKind !== 'burn') showDamageArc(wx, wz, amount);
        else if (!target._lastBurnArcT || gameTime - target._lastBurnArcT > 1.0) { target._lastBurnArcT = gameTime; showDamageArc(wx, wz, amount); }
      }
      if (dmgKind !== 'burn' || !target._lastBurnNumT || gameTime - target._lastBurnNumT > 0.5) { if (dmgKind === 'burn') target._lastBurnNumT = gameTime; showDamageNumber(amount, opts.crit ? 'headshot' : dmgKind, label + (opts.crit ? ' · Précision' : ''), wx, wz, wy); }
      flashDamage();
    }
    if (target.b.shieldCap > 0 && target.shield < target.b.shieldCap) target.shieldRecharge = target.b.shieldRechargeTime;
  } else if (source && source.isPlayer && amount > 0.3) {
    // v147 : chiffres de dégâts infligés aux ennemis (throttle par cible pour les dégâts continus).
    const now = performance.now();
    if (!simQuiet && (!target._lastDmgNumAt || now - target._lastDmgNumAt > 140)) {
      target._lastDmgNumAt = now;
      showEnemyDamageNumber(amount, !!opts.crit, target.x, target.z, surfaceY(target.alt, target.x, target.z, target.y) + 2.2);
    }
  }
  if (tut.active) {
    // Didacticiel : le joueur ne peut pas mourir ; les mannequins peuvent être mis à terre puis reviennent.
    if (target.isPlayer && target.hp < 1) { target.hp = 1; if (target.shield < 0) target.shield = 0; }
  }
  if (tut.active && source && source.isPlayer && !target.isPlayer && amount > 0 && tut.casts > tut.hitArmedCast) tutComplete('hit');
  if (tut.active && target._dummy && target.hp <= 0 && target.alive) {
    // Mannequin à terre : pas de kill feed ni de compteur, il se relève après 2,2 s.
    target.hp = 0; target.alive = false; target.mesh.visible = false;
    if (target.np) { target.np.root.style.display = 'none'; target.np.shown = false; }
    target._dummyDownT = gameTime + 2.2;
    spawnRing(target.x, surfaceY(target.alt, target.x, target.z, target.y) + 0.14, target.z, 0xffd67d, 0.4, 3.2, 0.45, { opacity: 0.9, additive: true });
    return amount;
  }
  if (target.hp <= 0) { target.hp = 0; killEntity(target, source, opts); }
  return amount;
}

function spawnKillCrystals(target, extra = 0, owner = null) {
  const n = 2 + (target.level >= 6 ? 1 : 0) + extra;
  for (let i = 0; i < n; i++) {
    const a = grandom() * TAU, off = rand(0.9, 2.4);
    const pt = findSafeDropPoint(target.alt, target.x + Math.cos(a) * off, target.z + Math.sin(a) * off);
    // v148 : les cristaux d'une élimination du joueur sont marqués à son nom (attirés de plus loin).
    spawnPickup(target.alt, pt.x, pt.z, 5 + target.level * 0.8, { temp: true, owner, killDrop: true });
  }
}

function killEntity(target, source, opts = {}) {
  if (!target.alive) return;
  // Second souffle (carte de défense, 1 seule fois) : le joueur revit avec 35 % de vie.
  if (target.isPlayer && target.secondWind && !target.secondWindUsed) {
    target.secondWindUsed = true;
    target.hp = Math.round(target.maxHp * 0.35);
    target.dot = null; target.slowTime = 0; target.freeze = 0; target.blind = 0;
    if (dom.steamOverlay) dom.steamOverlay.classList.remove('show');
    target.invuln = Math.max(target.invuln, 2.0);
    target.flash = 0.5; target.noDamageT = 0;
    const gy = surfaceY(target.alt, target.x, target.z, target.y);
    spawnRing(target.x, gy + 0.15, target.z, 0xffd67d, 0.5, 5.5, 0.8, { opacity: 0.95, additive: true });
    spawnRing(target.x, gy + 0.15, target.z, 0xfff3d1, 3.6, 0.5, 0.6, { opacity: 0.9 });
    spawnRing(target.x, gy + 0.15, target.z, 0x8ff5ff, 0.5, 3.6, 0.65, { opacity: 0.8, additive: true });
    const beam = new THREE.Mesh(new THREE.CylinderGeometry(0.75, 1.4, 14, 14, 1, true), basic(0xffe2a1, { transparent: true, opacity: 0.62, side: THREE.DoubleSide, depthWrite: false, blending: THREE.AdditiveBlending }));
    beam.position.set(target.x, gy + 7, target.z); fxGroup.add(beam);
    beams.push({ mesh: beam, life: 1.1, maxLife: 1.1, core: beam, outer: null, tip: null, alt: target.alt });
    const burst = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex, color: 0xffe6b0, transparent: true, opacity: 0.95, depthWrite: false, blending: THREE.AdditiveBlending }));
    burst.position.set(target.x, gy + 1.4, target.z); burst.scale.set(3, 3, 1); fxGroup.add(burst);
    effects.push({ mesh: burst, life: 0.85, dur: 0.85, fromR: 3, toR: 9, opacity: 0.95, rise: 0.6 });
    flashScreen('gold'); cameraShake = 1;
    showToast('Second souffle ! Vous revenez avec 35 % de vie.', 'gold');
    return;
  }
  const rankAtDeath = aliveCount;
  target.alive = false; target.hp = 0; aliveCount = Math.max(0, aliveCount - 1);
  target.dashT = 0; target.onRamp = null; target.mesh.visible = false;
  if (target.blobShadow) target.blobShadow.visible = false;
  if (target.np) { target.np.root.remove(); target.np = null; }
  const sy = surfaceY(target.alt, target.x, target.z, target.y);
  const deathColor = target.isPlayer ? 0x8ff5ff : (TIERS[target.tier]?.hex || 0xffffff);
  spawnRing(target.x, sy + 0.14, target.z, deathColor, 0.5, 4.2, 0.65, { opacity: 0.85 });
  if (target.isPlayer) {
    playerRank = rankAtDeath;
    let cause;
    if (opts.kind === 'mist') cause = 'La brume extérieure vous a consumé.';
    else if (opts.kind === 'trap') cause = 'Un piège runique vous a foudroyé sur les Terrasses.';
    else if (opts.kind === 'pulse') cause = 'La pulse de brume du Sommet d’Aether vous a terrassé.';
    else if (source) cause = `Éliminé par ${source.name} (${comboOf(source).name}).`;
    else cause = 'Éliminé dans l’arène.';
    endGame(false, cause);
    return;
  }
  if (source && source.alive) {
    source.frenzyTime = 4.5;
    addKillFeed(source, target, source.isPlayer);
    // Correctif v250 : le toast de kill affiche exactement l'XP créditée (multiplicateurs de compte et d'équipement inclus).
    // À 0 XP, un kill garantit le niveau 1 : le complément est inclus dans le montant affiché et crédité.
    if (source.isPlayer) {
      const base = Math.round((KILL_XP_BASE + target.level * KILL_XP_PER_LEVEL) * ALT_XP_MULT[target.alt]);
      let xpGain = Math.round(base * playerXpMult(source));
      if (source.level === 0) {
        const need = xpNeedFor(source, 0) - source.xp;
        if (need > 0 && xpGain < need) xpGain = Math.ceil(need);
      }
      sfx('kill');
      killCount++; source.kills++;
      gainXp(source, xpGain, 'kill', { final: true });
      showToast(target.tier === 'legende' ? `Vesper, la Légende, est tombée ! +${xpGain} XP` : `${target.name} éliminé ! +${xpGain} XP`, 'gold');
      if ((source.up.soulHeal || 0) > 0) source.hp = Math.min(source.maxHp, source.hp + source.up.soulHeal * source.maxHp);
      if (target.bounty) finishBounty(target, true);
    } else {
      gainXp(source, Math.round((12 + target.level * 5) * ALT_XP_MULT[target.alt]), null);
    }
  } else {
    addKillFeed(null, target, false, opts.kind);
  }
  const extraLoot = source && source.isPlayer && source.b.lootDropChance > 0 && grandom() < source.b.lootDropChance ? 1 : 0;
  spawnKillCrystals(target, extraLoot, source && source.isPlayer ? source : null);
  // Contagion : un ennemi qui meurt empoisonné propage son poison aux ennemis proches.
  if (target.poisonStacks > 0 && target.poisonSrc && target.poisonSrc.alive) {
    const src = target.poisonSrc;
    if ((src.up.contagion || 0) > 0) {
      const stacks = Math.min(3, Math.max(1, target.poisonStacks));
      spawnRing(target.x, sy + 0.2, target.z, 0xb6ff5c, 0.4, 4.5, 0.45, { opacity: 0.85 });
      for (const near of combatants) {
        if (!near.alive || near === src || near === target || near.alt !== target.alt) continue;
        if (dist2d(target.x, target.z, near.x, near.z) > 4.5 + near.radius * 0.3) continue;
        applyPoison(near, stacks, src, 3.5);
      }
    }
  }
  if (target.bounty) finishBounty(target, false);
  if (player && player.alive && aliveCount <= 1) endGame(true);
}

/* =====================================================================
   11. SORTS : LANCE D'OBSIDIENNE, BRUME DE SPORES, ORBE DE GRAVITÉ
   ===================================================================== */
const LANCE_BODY_GEO = new THREE.ConeGeometry(0.16, 1.05, 5); LANCE_BODY_GEO.rotateX(Math.PI / 2);
const LANCE_TIP_GEO = new THREE.OctahedronGeometry(0.18, 0);
const PROJ_STYLE = {
  player: { body: mat(0x24213f, { emissive: 0x2b7c8f, emissiveIntensity: 0.65 }), glow: basic(0xa9f8ff), sprite: new THREE.SpriteMaterial({ map: glowTex, color: 0x6fe9ff, transparent: true, opacity: 0.6, depthWrite: false, blending: THREE.AdditiveBlending }) },
  enemy: { body: mat(0x421c2a, { emissive: 0x9e2d45, emissiveIntensity: 0.6 }), glow: basic(0xff9cad), sprite: new THREE.SpriteMaterial({ map: glowTex, color: 0xff697f, transparent: true, opacity: 0.55, depthWrite: false, blending: THREE.AdditiveBlending }) }
};
const CLOUD_PUFF_GEO = new THREE.IcosahedronGeometry(1, 1);
const CLOUD_PUFF_MAT = new THREE.MeshLambertMaterial({ color: 0x58da86, emissive: 0x1d6b41, emissiveIntensity: 0.4, transparent: true, opacity: 0.3, depthWrite: false, flatShading: true });
const CLOUD_PUFF_MAT_CONTAGION = new THREE.MeshLambertMaterial({ color: 0xb6f05d, emissive: 0x5c7a18, emissiveIntensity: 0.4, transparent: true, opacity: 0.28, depthWrite: false, flatShading: true });
const MUSH_STEM_GEO = new THREE.CylinderGeometry(0.11, 0.16, 0.5, 6);
const MUSH_CAP_GEO = new THREE.SphereGeometry(0.42, 7, 4, 0, TAU, 0, Math.PI / 2);
markShared(LANCE_BODY_GEO, LANCE_TIP_GEO, PROJ_STYLE.player.body, PROJ_STYLE.player.glow, PROJ_STYLE.player.sprite, PROJ_STYLE.enemy.body, PROJ_STYLE.enemy.glow, PROJ_STYLE.enemy.sprite, CLOUD_PUFF_GEO, CLOUD_PUFF_MAT, CLOUD_PUFF_MAT_CONTAGION, MUSH_STEM_GEO, MUSH_CAP_GEO);

/* ---------- Visée FPS : direction caméra, point au sol, aide à la visée, lancer en cloche ---------- */
const EYE_H = 1.72;
function dirFromYawPitch(yaw, pitch) {
  const cp = Math.cos(pitch);
  return { x: Math.sin(yaw) * cp, y: Math.sin(pitch), z: Math.cos(yaw) * cp };
}
function rayGroundTarget(ox, oy, oz, dir, alt, maxRange) {
  // Point visé au sol : intersection du rayon avec le sol de l'étage, sinon point à portée sur l'horizontale.
  const dx = dir.x, dz = dir.z; const hl = Math.hypot(dx, dz) || 0.0001;
  const gy = LEVEL_Y[alt] + 0.05;
  let hx, hz;
  if (dir.y < -0.02) {
    const t = (gy - oy) / dir.y;
    if (t > 0 && t * hl <= maxRange + 0.01) { hx = ox + dx * t; hz = oz + dz * t; }
  }
  if (hx === undefined) { hx = ox + (dx / hl) * maxRange; hz = oz + (dz / hl) * maxRange; }
  return clampToWalkablePoint(alt, hx, hz, 0);
}
/* =====================================================================
   v240 — AIDE À LA VISÉE (TÉLÉPHONE) & ZONES DE TÊTE
   ===================================================================== */
/* Vague 245 : cône d'aide à la visée élargi pour le tir tactile (demi-angle : 12° / 18° / 24°, soit 24° / 36° / 48° de cône total). */
const AIM_STRENGTH = { low: { deg: 12, range: 18, label: 'Faible' }, normal: { deg: 18, range: 24, label: 'Normale' }, high: { deg: 24, range: 30, label: 'Forte' } };
const HEAD_MIN_Y = 1.70, HEAD_MAX_Y = 2.40, HEAD_CENTER_Y = 1.98, HEAD_HIT_RADIUS = 0.46;
const DIRECT_AIM_COMBOS = new Set(['base', 'feu', 'eau', 'vent', 'vv', 'ev', 'eev', 'vvf']); // sorts directs (dont attaque de base et 1er élément) : l'accroche téléphone vise le centre du corps
const BOT_HEADSHOT_CHANCE = 0.07; // les bots visent la tête rarement (critique plafonné pour ne jamais tuer en un tir)
let aimLockState = { active: false, targetId: null, targetName: '', angleDeg: 0, dist: 0, point: null, dir: null, strength: 'normal', coneDeg: 7, range: 24 };
let pilotAssistOverride = null; // tests : force l'aide ('on'|'off') sans dépendre de l'appareil
function aimAssistSettings() {
  const s = profile.settings;
  const strength = AIM_STRENGTH[s.aimAssistStrength] ? s.aimAssistStrength : 'normal';
  const on = pilotAssistOverride != null ? pilotAssistOverride === 'on' : s.aimAssistOn !== false;
  return { on, strength, ...AIM_STRENGTH[strength] };
}
/* Vague 242 : plus de critique tête — le critique est la précision au centre de la cible (voir hitWithEffects/updateProjectiles). */
function rayHitsHead(o, d, t) { return false; }
function computeAimLock(origin, dir, cfg, forPlayer) {
  // Cône autour du viseur (6–8°), portée réglée, même étage, ligne de vue libre (murs/poteaux), cible la plus proche du centre.
  // L'aide vise le centre du corps (jamais la tête) et se coupe dès que le viseur monte sur la tête (pour laisser le critique tête manuel).
  let best = null;
  for (const t of combatants) {
    if (!t.alive || t === forPlayer || t.alt !== forPlayer.alt) continue;
    const ty = (t.y || 0) + (t.airY || 0);
    const bx = t.x, by = ty + 1.35, bz = t.z;
    const vx = bx - origin.x, vy = by - origin.y, vz = bz - origin.z;
    const dist = Math.hypot(vx, vy, vz);
    if (dist < 1.2 || dist > cfg.range) continue;
    if (!hasLineOfSight(forPlayer.alt, forPlayer.x, forPlayer.z, t.x, t.z)) continue;
    const dot = clamp((vx * dir.x + vy * dir.y + vz * dir.z) / dist, -1, 1);
    const ang = Math.acos(dot);
    if (ang > cfg.coneRad) continue;
    if (rayHitsHead(origin, dir, t)) continue; // le joueur relève lui-même sur la tête : l'aide se retire
    if (!best || ang < best.ang) best = { target: t, ang, dist, point: { x: bx, y: by, z: bz }, vx, vy, vz };
  }
  if (!best) return null;
  const l = Math.hypot(best.vx, best.vy, best.vz) || 1;
  best.dir = { x: best.vx / l, y: best.vy / l, z: best.vz / l };
  return best;
}
function playerEyeOrigin(e = player) { return { x: e.x, y: (e.y || 0) + (e.airY || 0) + EYE_H, z: e.z }; }
function getAimLockForPlayer(dir) {
  if (!player || !player.alive) return null;
  const cfg = aimAssistSettings();
  if (!cfg.on) return null;
  if (pilotAssistOverride == null && !isTouchUi()) return null;
  cfg.coneRad = cfg.deg * Math.PI / 180;
  return computeAimLock(playerEyeOrigin(), dir, cfg, player);
}
function refreshAimLock() {
  // Vague 245 : sur téléphone, le cône d'aide part de la direction où regarde le personnage (celle du stick).
  const touch = isTouchUi() && player;
  const dir = touch ? { x: Math.sin(player.facing || 0), y: 0, z: Math.cos(player.facing || 0) } : dirFromYawPitch(camState.yaw, camState.pitch);
  const cfg = aimAssistSettings();
  const lock = state === 'playing' && player && player.alive ? getAimLockForPlayer(dir) : null;
  if (lock) {
    aimLockState = { active: true, targetId: lock.target.id, targetName: lock.target.name, angleDeg: +(lock.ang * 180 / Math.PI).toFixed(2), dist: +lock.dist.toFixed(2), point: lock.point, dir: lock.dir, strength: cfg.strength, coneDeg: cfg.deg, range: cfg.range };
  } else {
    aimLockState = { active: false, targetId: null, targetName: '', angleDeg: 0, dist: 0, point: null, dir: null, strength: cfg.strength, coneDeg: cfg.deg, range: cfg.range };
  }
  return aimLockState;
}
function directShotVy(caster, info, speed) {
  if (caster.isPlayer) return (info.dir ? info.dir.y : 0) * speed;
  if (info.botHead) {
    // v240 : tir de bot ajusté vers le centre de la tête (1,98 m) au point d'impact réel.
    // Le projectile naît 0,70 m devant le bot et touche dès que son centre est à 0,42 + 0,80 m de la cible :
    // on retire ces 1,92 m de la distance pour que la montée (0,73 m depuis 1,25 m) arrive dans la bande 1,70–2,40 m à toute portée.
    const impactDist = Math.max(1.6, (info.dist || 8) - 1.92);
    return (0.73 / impactDist) * speed;
  }
  return 0;
}
function aimAssistDir(e, dir) { return dir; } // v240 : remplacé par l'accroche (computeAimLock), réservée aux sorts directs
/* ---------- Éléments : choix de l'ordre (R / F au clavier, boutons tactiles) ---------- */
const discoveredCombos = new Set();
let objectiveChest = false; // objectif choisi par le joueur (touche C ou clic sur le marqueur d'objectif) : le coffre du sommet
function toggleObjectiveChest() {
  if (state !== 'playing' || !player || !player.alive) return;
  if (CHEST.opened) { objectiveChest = false; showToast('Le coffre du sommet est déjà ouvert.', 'info'); updateHudMarkers(); return; }
  objectiveChest = !objectiveChest;
  showToast(objectiveChest ? 'Objectif : coffre du sommet (C ou clic sur l’objectif pour revenir aux cristaux).' : 'Objectif : cristaux et relique.', objectiveChest ? 'gold' : 'info');
  updateHudMarkers();
}
function rememberCombo(combo) {
  if (!combo || !COMBOS[combo.key]) return;
  discoveredCombos.add(combo.key);
  if (!Array.isArray(profile.combosFound)) profile.combosFound = [];
  if (!profile.combosFound.includes(combo.key)) { profile.combosFound.push(combo.key); saveProfile(); }
}
function announceCombo(combo) {
  if (!combo || !COMBOS[combo.key]) return;
  if (!discoveredCombos.has(combo.key)) {
    rememberCombo(combo);
    showToast(`Nouvelle combinaison : ${combo.tag} — ${combo.name} ! ${combo.desc}`, 'gold');
    sfx('card');
  } else {
    showToast(`${combo.tag} · ${combo.name}`, '');
  }
}
/* Compatibilité API/captures : force le 3e emplacement (jamais utilisé par la progression normale). */
function unlockSlot3(p, src = 'api') {
  if (!p || p.slot3Unlocked) return false;
  p.slot3Unlocked = true; p.selectedSlot3 = true;
  while (p.loadout.length < 3) p.loadout.push('vent');
  p.comboKey = comboKeyResolved(p.loadout);
  updateHud(true);
  return true;
}
/* Vague 242 : les éléments ne se changent plus librement en partie. Ils se choisissent aux niveaux 1, 4 et 7. */
function setPlayerElement(slot, elem) {
  if (!player || !ELEMENTS[elem]) return false;
  showToast('Les éléments se choisissent aux niveaux 1, 4 et 7 (cartes en bas de l’écran).', 'info');
  return false;
}
function cycleElement(slot) {
  if (state !== 'playing' || !player || !player.alive) return null;
  const need = [1, 4, 7][Math.min(2, player.loadout.length)];
  showToast(player.loadout.length >= 3 ? 'Tes trois éléments sont fixés pour cette partie.' : `Prochain élément : niveau ${need} (choix en bas de l’écran, sans pause).`, 'info');
  const el = slot === 0 ? dom.slotElem1 : slot === 1 ? dom.slotElem2 : dom.slotElem3;
  if (el) { el.classList.remove('shake'); void el.offsetWidth; el.classList.add('shake'); }
  return null;
}

function castSpell(caster, tx, tz, aimDir = null) {
  if (!caster || !caster.alive) return;
  const combo = botComboOf(caster);
  caster.fireTimer = getCastInterval(caster);
  const castCombo = botComboOf(caster);
  if (caster.isPlayer && castCombo) markSpellUsed(castCombo.key);
  // ---- Direction de tir ----
  let info;
  if (caster.isPlayer) {
    const touch = isTouchUi();
    // Vague 245 : sur téléphone, le tir part dans la direction du personnage (stick), avec correction vers l'ennemi dans le cône.
    const yaw = touch ? (Number.isFinite(caster.facing) ? caster.facing : Math.PI) : camState.yaw;
    let dir = aimDir || (touch ? { x: Math.sin(yaw), y: 0, z: Math.cos(yaw) } : dirFromYawPitch(yaw, camState.pitch));
    const lock = getAimLockForPlayer(dir);
    if (lock && (touch || DIRECT_AIM_COMBOS.has(combo.key))) {
      dir = { x: lock.dir.x, y: 0, z: lock.dir.z }; // accroche (téléphone) : le tir part vers le centre du corps, à l'horizontale
    }
    const hl = Math.hypot(dir.x, dir.z) || 0.0001;
    info = { dir, ux: dir.x / hl, uz: dir.z / hl, eyeY: (caster.y || 0) + (caster.airY || 0) + EYE_H, yaw };
    tut.casts++; tutComplete('fire');
  } else {
    let dx = tx - caster.x, dz = tz - caster.z;
    let d = Math.hypot(dx, dz);
    if (d < 0.01) { dx = Math.sin(caster.facing); dz = Math.cos(caster.facing); d = 1; }
    info = { dir: null, ux: dx / d, uz: dz / d, eyeY: (caster.y || 0) + 1.28, dist: d, botHead: DIRECT_AIM_COMBOS.has(combo.key) && grandom() < BOT_HEADSHOT_CHANCE };
  }
  caster.facing = Math.atan2(info.ux, info.uz);
  caster.aimX = caster.x + info.ux * 15; caster.aimZ = caster.z + info.uz * 15;
  // ---- Surcharge élémentaire : les prochains tirs sont chargés ----
  let power = false;
  if (caster.isPlayer && caster.powerCharges > 0) {
    caster.powerCharges--; caster.powerT = 0; power = true;
    sfx('power', { minGap: 90 }); flashScreen('gold'); cameraShake = Math.min(1, cameraShake + 0.2);
  }
  // ---- Écho élémentaire : 1 tir sur 4 est lancé deux fois ----
  let echo = false;
  if (caster.isPlayer && caster.pw && caster.pw.echo) {
    caster.pwState.echoN = (caster.pwState.echoN || 0) + 1;
    if (caster.pwState.echoN >= 4) { caster.pwState.echoN = 0; echo = true; }
  }
  spellSfx(caster, combo, 'ant');
  castComboEffect(caster, combo, info, { power, echo: false });
  if (echo) castComboEffect(caster, combo, info, { power: false, echo: true });
  spellSfx(caster, combo, 'go');
  spellSfx(caster, combo, 'hit');
  if (caster.isPlayer) sfx(combo.snd, { minGap: 40 }); else sfxAt(combo.snd, caster.x, caster.z, caster.alt, 0.5);
  const fx = caster.x + info.ux * 0.85, fz = caster.z + info.uz * 0.85;
  const fy = caster.isPlayer ? caster.y + 0.06 : caster.y + 1.05;
  spawnBeamFlash(fx, fy, fz, combo.color);
}

/* Point d'impact au sol d'une zone (joueur : rayon caméra ; bot : cible bornée à la portée). */
function castGroundPoint(caster, info, maxRange) {
  if (caster.isPlayer) {
    // Vue du dessus : la zone se pose au point visé au sol par la souris (ou devant le joystick droit), borné à la portée.
    // Si un ennemi est proche de ce point (≤ 1,6 m), la zone se centre sur lui.
    let tx = caster.aimX, tz = caster.aimZ;
    if (!Number.isFinite(tx) || !Number.isFinite(tz)) { tx = caster.x + info.ux * maxRange * 0.8; tz = caster.z + info.uz * maxRange * 0.8; }
    let hd = Math.hypot(tx - caster.x, tz - caster.z) || 1;
    if (hd > maxRange) { const k = maxRange / hd; tx = caster.x + (tx - caster.x) * k; tz = caster.z + (tz - caster.z) * k; hd = maxRange; }
    let best = null, bestD = 1.8;
    for (const t of combatants) {
      if (!t.alive || t === caster || t.alt !== caster.alt) continue;
      const d = Math.hypot(t.x - tx, t.z - tz);
      if (d > bestD) continue;
      const dC = Math.hypot(t.x - caster.x, t.z - caster.z);
      if (dC > maxRange + t.radius) continue;
      if (!hasLineOfSight(caster.alt, caster.x, caster.z, t.x, t.z)) continue;
      bestD = d; best = t;
    }
    if (best) return clampToWalkablePoint(caster.alt, best.x, best.z, 0);
    return clampToWalkablePoint(caster.alt, tx, tz, 0);
  }
  const d = Math.min(info.dist != null ? info.dist : maxRange, maxRange);
  return clampToWalkablePoint(caster.alt, caster.x + info.ux * d, caster.z + info.uz * d, 0);
}

/* v255 : attaques qui AVANCENT — helpers communs. */
function spellDir(ux, uz, off = 0) { if (!off) return { ux, uz }; const a = Math.atan2(ux, uz) + off; return { ux: Math.sin(a), uz: Math.cos(a) }; }
/* Grosse attaque qui avance depuis le lanceur (boule de feu, orbe d'eau) et éclate au premier impact ou en fin de portée.
   On comprend l'attaque : elle part du personnage, file dans la direction visée, et explose là où elle touche. */
function spawnHeavyShot(caster, ux, uz, alt, o = {}) {
  if (!caster || !caster.alive) return null;
  const isP = caster.isPlayer, col = o.color, sz = o.size || 1, range = o.range || 15;
  const speed = o.speed || 26;
  const x = caster.x + ux * 0.8, z = caster.z + uz * 0.8;
  const y = isP ? (caster.y + (caster.airY || 0) + EYE_H - 0.14) : (caster.y + 1.25);
  const g = new THREE.Group();
  const core = new THREE.Mesh(FX_BALL_GEO, mat(o.core != null ? o.core : 0xffb066, { emissive: o.emissive != null ? o.emissive : col, emissiveIntensity: 1.15 })); core.scale.setScalar(1.3 * sz); core.castShadow = false; g.add(core);
  const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex, color: col, transparent: true, opacity: 0.88, depthWrite: false, blending: THREE.AdditiveBlending })); sp.scale.set(3.4 * sz, 3.4 * sz, 1); g.add(sp);
  g.position.set(x, y, z); projectilesGroup.add(g);
  projectiles.push({ kind: 'heavyshot', owner: caster, alt, x, z, y, vx: ux * speed, vz: uz * speed, speed, life: range / speed, radius: 0.58, color: col, sz, comboKey: o.comboKey || 'ff', dmg: o.dmg || 0, power: !!o.power, echo: !!o.echo, blastR: o.blastR || 3, onBurst: o.onBurst || null, mesh: g, t: 0, trailT: 0, hitSet: new Set() });
  if (isP) {
    spawnSpellLane(caster, caster.x + ux * range, caster.z + uz * range, alt, col, { mode: 'line', len: range, dur: 0.45 });
    spawnRing(caster.x, surfaceY(alt, caster.x, caster.z, caster.y) + 0.14, caster.z, col, 0.5, 1.6 + sz * 0.3, 0.34, { opacity: 0.9, additive: true });
  }
  return true;
}
/* Vague de brume / vapeur / braise qui part du personnage et avance dans la direction visée jusqu'à sa portée.
   Origine : anneau au sol du lanceur + couloir ; trajet : dôme et cercles qui glissent ; impact : le cercle du dôme, là où il touche. */
function spawnAdvCloud(owner, ux, uz, alt, o = {}) {
  if (!owner || !owner.alive) return null;
  const rng = o.range || 12, R = o.radius || 3;
  const sx = owner.x + ux * 0.7, sz = owner.z + uz * 0.7, gy = surfaceY(alt, sx, sz);
  const g = new THREE.Group(); g.position.set(sx, gy, sz);
  const col = o.color, col2 = o.color2 || 0xffffff;
  const domeMat = basic(col, { transparent: true, opacity: 0.36, depthWrite: false, side: THREE.DoubleSide });
  const dome = new THREE.Mesh(FX_DOME_GEO, domeMat); dome.scale.set(R, R * 0.55, R); dome.position.y = 0.05; g.add(dome);
  const ring = new THREE.Mesh(GEO.ringUnit, basic(col2, { transparent: true, opacity: 0.88, side: THREE.DoubleSide, depthWrite: false })); ring.rotation.x = -Math.PI / 2; ring.position.y = 0.09; ring.scale.setScalar(R); g.add(ring);
  const ring2 = new THREE.Mesh(GEO.ringUnit, basic(col, { transparent: true, opacity: 0.8, side: THREE.DoubleSide, depthWrite: false })); ring2.rotation.x = -Math.PI / 2; ring2.position.y = 0.1; ring2.scale.setScalar(R * 0.62); g.add(ring2);
  const puffs = [];
  for (let i = 0; i < 6; i++) {
    const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex, color: i % 2 ? col2 : col, transparent: true, opacity: 0.56, depthWrite: false }));
    const a = i / 6 * TAU, rr = R * 0.55;
    sp.position.set(Math.cos(a) * rr, 0.75 + (i % 3) * 0.45, Math.sin(a) * rr); sp.scale.set(R * 1.1, R * 0.9, 1); g.add(sp); puffs.push(sp);
  }
  zonesGroup.add(g);
  const speed = o.speed || 10;
  const travel = Math.max(0.5, rng - 0.7), travelDur = travel / speed;
  const z = {
    kind: 'advcloud', sub: o.sub || 'fe', owner, alt, sx, sz, x: sx, z: sz, ux, uz, r: R, col, col2,
    t: 0, travelT: 0, travelDur, moving: true, speed, dur: travelDur + (o.linger != null ? o.linger : 1.0),
    tickT: 0.12, tickEvery: o.tickEvery || 0.5, dmg: o.dmg || 0, blindT: o.blindT || 0, slowMul: o.slowMul || 0, slowT: o.slowT || 0.6,
    ignite: !!o.ignite, igniteDps: o.igniteDps || 0, spin: o.spin != null ? o.spin : 0.8,
    mesh: g, domeMat, ring, ring2, puffs
  };
  zones.push(z);
  spawnRing(owner.x, surfaceY(alt, owner.x, owner.z, owner.y) + 0.14, owner.z, col, 0.6, 1.4 + R * 0.35, 0.4, { opacity: 0.9, additive: o.sub !== 'ffe' });
  if (owner.isPlayer) spawnSpellLane(owner, owner.x + ux * rng, owner.z + uz * rng, alt, col, { mode: 'corridor', len: rng, width: R * 2, dur: 0.9 });
  return z;
}
/* Applique l'effet d'une des 6 combinaisons. opts.power = tir de Surcharge, opts.echo = second lancer de l'Écho. */
function castComboEffect(caster, combo, info, opts = {}) {
  const power = !!opts.power, echo = !!opts.echo;
  const alt = caster.alt, scale = powerScale(caster);
  // Visée précise (clic droit maintenu) : dispersion réduite de 45 %.
  const tight = (caster.isPlayer && input.aiming && !isTouchUi()) ? 0.55 : 1;
  switch (combo.key) {
    case 'base': case 'feu': case 'eau': case 'vent': {
      // Niveau 0 : attaque de base neutre ; niveaux 1 à 3 : attaque du 1er élément choisi.
      const dmg = combo.dmg * scale * (power ? 1.5 : 1) * (echo ? 0.8 : 1);
      if (caster.isPlayer) spawnSpellLane(caster, caster.x + info.ux * (combo.range || 15), caster.z + info.uz * (combo.range || 15), alt, combo.color, { mode: 'line', len: combo.range || 15, dur: 0.4 });
      const baseSpeed = combo.key === 'vent' ? 40 : combo.key === 'eau' ? 32 : 34;
      const speed = v250ProjSpeed(caster, baseSpeed);
      spawnWindBlade(caster, info.ux, info.uz, alt, dmg, power, { range: combo.range, color: combo.color, speed, size: projSizeForCombo(combo), single: true, critBonus: 0, ignite: combo.key === 'feu', vy: directShotVy(caster, info, speed) });
      break;
    }
    case 'ff': {
      // v255 : boule de feu qui AVANCE depuis le lanceur ; explose au premier impact ou en fin de portée (plus de rond posé au loin).
      const radius = combo.zoneR * (power ? 1.3 : 1) * (echo ? 0.85 : 1);
      const dmg = combo.dmg * scale * (power ? 1.7 : 1) * (echo ? 0.8 : 1);
      const pow = power, d = spellDir(info.ux, info.uz, echo ? 0.10 : 0);
      spawnHeavyShot(caster, d.ux, d.uz, alt, { comboKey: 'ff', color: combo.color, core: 0xffb066, emissive: 0xff6a1e, range: combo.range, speed: 26, size: projSizeForCombo(combo), dmg, blastR: radius, power: pow, echo, onBurst: (ow, bx, bz, ba) => bombExplode(ow, bx, bz, ba, radius, dmg, pow, 'ff') });
      break;
    }
    case 'ee': {
      // Jet torrentiel : cône court, repousse et ralentit ; Geyser renforce le recul et soigne.
      const range = combo.range * (power ? 1.2 : 1);
      const half = 0.32 + (power ? 0.10 : 0);
      const geyser = !!(caster.pw && caster.pw.geyser);
      const push = (combo.push || 4.4) * (power ? 1.5 : 1) * (geyser ? 1.4 : 1);
      const slowMul = 1 - (combo.slow || 0.4);
      const dmgBase = combo.dmg * scale * (power ? 1.55 : 1);
      if (caster.isPlayer) spawnSpellLane(caster, caster.x + info.ux * range, caster.z + info.uz * range, alt, combo.color, { mode: 'cone', len: range, width: Math.max(1.8, range * 0.62), dur: 0.55 });
      for (const t of combatants) {
        if (!t.alive || t === caster || t.alt !== alt) continue;
        const dx = t.x - caster.x, dz = t.z - caster.z, d = Math.hypot(dx, dz);
        if (d > range + t.radius) continue;
        if (d > 0.7) {
          const dot = (dx * info.ux + dz * info.uz) / d;
          if (Math.acos(clamp(dot, -1, 1)) > half + Math.atan2(t.radius, Math.max(d, 1))) continue;
        }
        if (!hasLineOfSight(alt, caster.x, caster.z, t.x, t.z)) continue;
        const dealt = hitWithEffects(caster, t, dmgBase, { kind: 'eau', canCrit: false });
        if (dealt > 0 && t.alive) {
          // v151 : recul poussé par moveEntity (pas de téléportation à travers ou dans un poteau / une rampe / un rocher).
          moveEntity(t, (dx / (d || 1)) * push, (dz / (d || 1)) * push, 0.35);
          if (!t.alive) break;
          slowEntity(t, combo.slowT || 1.5, slowMul);
          spawnRing(t.x, surfaceY(alt, t.x, t.z, t.y) + 0.12, t.z, combo.color, 0.3, 1.6, 0.32, { opacity: 0.85, additive: true });
          if (geyser && caster.isPlayer) healFromTalent(caster, 6);
        }
        if (state !== 'playing') break;
      }
      spawnJetFx(caster, info, range, combo.color, power ? 1.3 : 1);
      break;
    }
    case 'vv': {
      // Lame de vent : projectile rapide et perforant, critique renforcé.
      if (caster.isPlayer) spawnSpellLane(caster, caster.x + info.ux * combo.range, caster.z + info.uz * combo.range, alt, combo.color, { mode: 'line', len: combo.range, dur: 0.42 });
      const count = 1 + (power ? 2 : 0) + (echo ? 1 : 0);
      const baseA = Math.atan2(info.ux, info.uz) + (echo ? 0.07 : 0);
      const stepA = power ? 0.10 : 0.09;
      for (let i = 0; i < count; i++) {
        const a = baseA + (count > 1 ? lerp(-stepA * (count - 1) / 2, stepA * (count - 1) / 2, i / (count - 1)) : 0);
        const vvSpeed = v250ProjSpeed(caster, combo.speed || 46);
        spawnWindBlade(caster, Math.sin(a), Math.cos(a), alt, combo.dmg * scale * (power ? 1.35 : 1) * (echo ? 0.75 : 1), power, { range: combo.range, speed: vvSpeed, size: projSizeForCombo(combo), critBonus: combo.crit != null ? combo.crit : 0.20, vy: directShotVy(caster, info, vvSpeed) });
      }
      break;
    }
    case 'fe': {
      // v255 : vague de vapeur brûlante qui part du lanceur et avance dans la direction visée ; aveugle et ralentit (Brouillard).
      const radius = combo.zoneR * (power ? 1.3 : 1) * (echo ? 0.85 : 1);
      const brouillard = !!(caster.pw && caster.pw.brouillard), d = spellDir(info.ux, info.uz, echo ? 0.12 : 0);
      spawnAdvCloud(caster, d.ux, d.uz, alt, {
        sub: 'fe', color: 0xdfeaf0, color2: 0xffffff, range: combo.range, radius,
        dmg: combo.dmg * scale * (power ? 1.4 : 1) * (echo ? 0.85 : 1), tickEvery: 0.5,
        speed: 11, linger: 1.1 + (brouillard ? 0.6 : 0) + (power ? 0.4 : 0),
        blindT: combo.blind + (brouillard ? 0.6 : 0) + (power ? 0.3 : 0), slowMul: brouillard ? 0.75 : 0, slowT: 0.6, spin: 0.6
      });
      break;
    }
    case 'fv': {
      // v255 : la tornade part du lanceur et avance dans la direction visée (elle ralentit puis s'éteint en fin de portée).
      const tourb = !!(caster.pw && caster.pw.tourbillon);
      const radius = combo.zoneR * (tourb ? 1.3 : 1) * (power ? 1.3 : 1) * (echo ? 0.85 : 1);
      const speed = combo.speed * (tourb ? 1.25 : 1) * (power ? 1.15 : 1);
      const d = spellDir(info.ux, info.uz, echo ? 0.16 : 0);
      if (caster.isPlayer) {
        spawnSpellLane(caster, caster.x + d.ux * combo.range, caster.z + d.uz * combo.range, alt, combo.color, { mode: 'corridor', len: combo.range, width: radius * 1.8, dur: 1.0 });
        spawnRing(caster.x, surfaceY(alt, caster.x, caster.z, caster.y) + 0.14, caster.z, combo.color, 0.5, 1.9, 0.38, { opacity: 0.9, additive: true });
      }
      createTornado(caster, caster.x + d.ux * 0.9, caster.z + d.uz * 0.9, alt, d.ux, d.uz, radius, power, echo, { dur: combo.range / speed + 0.8 });
      break;
    }
    case 'ev': {
      // Éclats de glace : éventail d'éclats qui gèlent brièvement.
      const givre = !!(caster.pw && caster.pw.givre);
      let count = 3 + ((caster.pw && caster.pw.rafale) ? 1 : 0) + (power ? 2 : 0) + (echo ? 1 : 0);
      const yaw0 = Math.atan2(info.ux, info.uz);
      const spread = 0.15 * (count - 1) / 2 * (power ? 1.2 : 1) * tight;
      const freezeT = (combo.freeze || 1.1) + (givre ? 0.5 : 0) + (power ? 0.4 : 0);
      const dmgBase = combo.dmg * scale * (power ? 1.4 : 1) * (echo ? 0.75 : 1);
      if (caster.isPlayer) spawnSpellLane(caster, caster.x + info.ux * combo.range, caster.z + info.uz * combo.range, alt, combo.color, { mode: 'line', len: combo.range, dur: 0.42 });
      for (let i = 0; i < count; i++) {
        const a = yaw0 + (count > 1 ? lerp(-spread, spread, i / (count - 1)) : 0);
        const evSpeed = v250ProjSpeed(caster, 34);
        spawnIceShard(caster, a, alt, dmgBase, freezeT, power, { speed: evSpeed, size: projSizeForCombo(combo), vy: directShotVy(caster, info, evSpeed) });
      }
      break;
    }
    /* ---------- Refonte session 2 : les 10 combinaisons à 3 éléments ---------- */
    case 'fff': {
      // v255 : grosse boule de feu qui avance depuis le lanceur et explose au premier impact (4,4 m).
      const radius = combo.zoneR * (power ? 1.25 : 1) * (echo ? 0.85 : 1);
      const dmg = combo.dmg * scale * (power ? 1.6 : 1) * (echo ? 0.8 : 1);
      const pow = power, d = spellDir(info.ux, info.uz, echo ? 0.10 : 0);
      spawnHeavyShot(caster, d.ux, d.uz, alt, { comboKey: 'fff', color: combo.color, core: 0xffd0a0, emissive: 0xff3a10, range: combo.range, speed: 24, size: projSizeForCombo(combo) * 1.35, dmg, blastR: radius, power: pow, echo, onBurst: (ow, bx, bz, ba) => bombExplode(ow, bx, bz, ba, radius, dmg, pow, 'fff') });
      break;
    }
    case 'eee': {
      // v255 : la vague part du lanceur immédiatement et avale le couloir visé.
      const dmg = combo.dmg * scale * (power ? 1.5 : 1) * (echo ? 0.85 : 1);
      const d = spellDir(info.ux, info.uz, echo ? 0.14 : 0);
      const range = combo.range * (power ? 1.15 : 1);
      if (caster.isPlayer) {
        spawnSpellLane(caster, caster.x + d.ux * range, caster.z + d.uz * range, alt, combo.color, { mode: 'corridor', len: range, width: combo.zoneR * 1.8, dur: 1.0 });
        spawnRing(caster.x, surfaceY(alt, caster.x, caster.z, caster.y) + 0.14, caster.z, combo.color, 0.5, 2.0, 0.4, { opacity: 0.9, additive: true });
      }
      launchWave(caster, d.ux, d.uz, alt, { range, halfW: combo.zoneR, speed: 28, dmg, push: combo.push * (power ? 1.25 : 1), slow: combo.slow, slowT: combo.slowT, color: combo.color, power });
      break;
    }
    case 'vvv': {
      // v255 : le dash part directement du lanceur, dans la direction visée (ou du stick).
      let ux = info.ux, uz = info.uz;
      if (caster.isPlayer) { const mv = getMoveInput(); const ml = Math.hypot(mv.x, mv.z); if (ml > 0.25) { ux = mv.x / ml; uz = mv.z / ml; } }
      const range = combo.range * (power ? 1.15 : 1);
      if (caster.isPlayer) {
        spawnSpellLane(caster, caster.x + ux * range, caster.z + uz * range, alt, combo.color, { mode: 'dash', len: range, width: 3.6, dur: 0.7 });
        spawnRing(caster.x, surfaceY(alt, caster.x, caster.z, caster.y) + 0.14, caster.z, combo.color, 0.5, 2.0, 0.36, { opacity: 0.9, additive: true });
      }
      stormDashNow(caster, ux, uz, alt, combo.dmg * scale * (power ? 1.45 : 1) * (echo ? 0.85 : 1), range, power);
      break;
    }
    case 'ffe': {
      // v255 : vague de vapeur brûlante qui part du lanceur et avance ; elle reste un peu sur place (brûlure non cumulable).
      const radius = combo.zoneR * (power ? 1.25 : 1) * (echo ? 0.85 : 1);
      const d = spellDir(info.ux, info.uz, echo ? 0.12 : 0);
      spawnAdvCloud(caster, d.ux, d.uz, alt, {
        sub: 'ffe', color: 0xffa050, color2: 0xffb066, range: combo.range, radius,
        dmg: combo.dmg * scale * (power ? 1.45 : 1) * (echo ? 0.85 : 1), tickEvery: 0.5,
        speed: 10.5, linger: Math.min(2.4, combo.zoneT * 0.55 + (power ? 0.4 : 0)), ignite: true, igniteDps: COMBOS.ffe.dmg * 0.5, spin: 1.2
      });
      break;
    }
    case 'ffv': {
      // v255 : le serpent de flamme part du lanceur, avance en serpentant jusqu'à sa portée puis tourne sur place un instant.
      const radius = combo.zoneR * (power ? 1.2 : 1);
      const speed = combo.speed * (power ? 1.15 : 1);
      const d = spellDir(info.ux, info.uz, echo ? 0.16 : 0);
      if (caster.isPlayer) {
        spawnSpellLane(caster, caster.x + d.ux * combo.range, caster.z + d.uz * combo.range, alt, combo.color, { mode: 'corridor', len: combo.range, width: radius * 2, dur: 1.0 });
        spawnRing(caster.x, surfaceY(alt, caster.x, caster.z, caster.y) + 0.14, caster.z, combo.color, 0.5, 2.0, 0.38, { opacity: 0.9, additive: true });
      }
      spawnFlameSerpent(caster, caster.x + d.ux * 0.9, caster.z + d.uz * 0.9, alt, d.ux, d.uz, { power, echo, radius, dmg: combo.dmg * scale * (power ? 1.45 : 1) * (echo ? 0.85 : 1), dur: combo.range / speed + 1.1, maxTravel: combo.range, speed });
      break;
    }
    case 'eef': {
      // v255 : orbe d'eau qui avance depuis le lanceur et éclate en geyser au premier impact ou en fin de portée.
      const radius = combo.zoneR * (power ? 1.15 : 1) * (echo ? 0.85 : 1);
      const dmg = combo.dmg * scale * (power ? 1.45 : 1) * (echo ? 0.85 : 1);
      const pow = power, ech = echo, d = spellDir(info.ux, info.uz, echo ? 0.10 : 0);
      spawnHeavyShot(caster, d.ux, d.uz, alt, { comboKey: 'eef', color: combo.color, core: 0x9fe8ff, emissive: 0x2f8bff, range: combo.range, speed: 25, size: projSizeForCombo(combo), dmg, blastR: radius, power: pow, echo: ech, onBurst: (ow, bx, bz, ba) => geyserErupt(ow, bx, bz, ba, radius, dmg, pow, ech) });
      break;
    }
    case 'eev': {
      const count = 5 + (power ? 1 : 0) + (echo ? 1 : 0);
      const yaw0 = Math.atan2(info.ux, info.uz), spread = 0.22 * tight;
      const dmg = combo.dmg * scale * (power ? 1.35 : 1) * (echo ? 0.75 : 1);
      if (caster.isPlayer) spawnSpellLane(caster, caster.x + info.ux * combo.range, caster.z + info.uz * combo.range, alt, combo.color, { mode: 'line', len: combo.range, dur: 0.45 });
      for (let i = 0; i < count; i++) {
        const a = yaw0 + (count > 1 ? lerp(-spread, spread, i / (count - 1)) : 0);
        const eevSpeed = v250ProjSpeed(caster, 38);
        spawnIceShard(caster, a, alt, dmg, combo.freeze + (power ? 0.25 : 0), power, { range: combo.range, color: combo.color, speed: eevSpeed, size: projSizeForCombo(combo), vy: directShotVy(caster, info, eevSpeed) });
      }
      break;
    }
    case 'vvf': {
      const count = 5 + (power ? 1 : 0);
      const yaw0 = Math.atan2(info.ux, info.uz), dmg = combo.dmg * scale * (power ? 1.35 : 1) * (echo ? 0.85 : 1);
      if (caster.isPlayer) spawnSpellLane(caster, caster.x + info.ux * combo.range, caster.z + info.uz * combo.range, alt, combo.color, { mode: 'line', len: combo.range, dur: 0.45 });
      for (let i = 0; i < count; i++) {
        const c = caster, delay = i * 0.055;
        scheduleUlt(delay, () => {
          if (!c || !c.alive || state !== 'playing') return;
          const a = yaw0 + (i - (count - 1) / 2) * 0.035 * tight;
          const vvfSpeed = v250ProjSpeed(c, 46);
          spawnWindBlade(c, Math.sin(a), Math.cos(a), alt, dmg, power, { range: combo.range, color: combo.color, speed: vvfSpeed, size: projSizeForCombo(COMBOS.vvf), ignite: true, single: true, vy: directShotVy(c, info, vvfSpeed) });
        });
      }
      break;
    }
    case 'vve': {
      // v255 : la brume tourbillonnante est une vague qui part du lanceur et avance dans la direction visée (d'où elle part, où elle va, où elle touche).
      const radius = combo.zoneR * (power ? 1.2 : 1) * (echo ? 0.85 : 1);
      const d = spellDir(info.ux, info.uz, echo ? 0.12 : 0);
      spawnAdvCloud(caster, d.ux, d.uz, alt, {
        sub: 'vve', color: 0x9fd9ff, color2: 0xffffff, range: combo.range, radius,
        dmg: combo.dmg * scale * (power ? 1.4 : 1) * (echo ? 0.85 : 1), tickEvery: 0.5,
        speed: 9.5, linger: 1.3 + (power ? 0.4 : 0), blindT: 0.95, slowMul: 0.72, slowT: 0.75, spin: 3.2
      });
      break;
    }
    case 'fev': {
      // v255 : orbe d'éther qui avance depuis le lanceur et éclate au contact (ou en fin de portée), sans télégraphe.
      const radius = combo.zoneR * (power ? 1.2 : 1) * (echo ? 0.85 : 1);
      const d = spellDir(info.ux, info.uz, echo ? 0.10 : 0);
      if (caster.isPlayer) spawnSpellLane(caster, caster.x + d.ux * combo.range, caster.z + d.uz * combo.range, alt, combo.color, { mode: 'line', len: combo.range, dur: 0.45 });
      const savedFacing = caster.facing; caster.facing = Math.atan2(d.ux, d.uz);
      spawnEtherOrb(caster, caster.x + d.ux * (combo.range - 0.8), caster.z + d.uz * (combo.range - 0.8), alt, { radius, dmg: combo.dmg * scale * (power ? 1.5 : 1) * (echo ? 0.8 : 1), push: combo.push * (power ? 1.3 : 1), power, echo, size: projSizeForCombo(combo) });
      caster.facing = savedFacing;
      break;
    }
  }
}

/* ---------- Refonte session 2 : helpers des combinaisons à 3 éléments ---------- */
/* Pas de Tempête : dash traversant (blesse sur le trajet, traverse les obstacles bas via moveEntity, sert à fuir). */
function stormDashNow(caster, ux, uz, alt, dmg, range, power) {
  if (!caster || !caster.alive) return;
  const steps = 9, stepLen = range / steps;
  caster.invuln = Math.max(caster.invuln, 0.4);
  const hitSet = new Set(), sx = caster.x, sz = caster.z, v = caster.visual;
  const gy0 = surfaceY(alt, sx, sz);
  // Vague 243 : anneau de vent au départ + images fantômes du personnage le long du trajet.
  spawnRing(sx, gy0 + 0.14, sz, COMBOS.vvv.color, 0.7, 3.4, 0.4, { opacity: 0.95, additive: true });
  spawnRing(sx, gy0 + 0.18, sz, 0xeafff8, 0.3, 1.7, 0.32, { opacity: 0.85, additive: true });
  if (v && v.bodyMesh) {
    for (let g = 1; g <= 3; g++) {
      const f = g / 3.6, gxp = sx + ux * range * f, gzp = sz + uz * range * f;
      const gm = new THREE.MeshBasicMaterial({ color: 0x9dffdc, transparent: true, opacity: 0.42, depthWrite: false, blending: THREE.AdditiveBlending });
      const gh = new THREE.Mesh(v.bodyMesh.geometry, gm);
      gh.position.set(gxp, surfaceY(alt, gxp, gzp) + 0.08, gzp); gh.rotation.y = caster.facing;
      zonesGroup.add(gh);
      zones.push({ kind: 'fx', mesh: gh, t: 0, dur: 0.32 + g * 0.05, fromR: 1.14, toR: 1.19, op: 0.42 });
    }
  }
  for (let i = 0; i < steps; i++) {
    moveEntity(caster, ux * stepLen, uz * stepLen, 0.03);
    if (!caster.alive || caster.alt !== alt) break;
    spawnRing(sx + (caster.x - sx) * (i / steps), surfaceY(caster.alt, caster.x, caster.z, caster.y) + 0.16, sz + (caster.z - sz) * (i / steps), COMBOS.vvv.color, 0.5, 2.2, 0.3, { opacity: 0.6, additive: true });
    for (const t of combatants) {
      if (!t.alive || t === caster || t.alt !== alt || hitSet.has(t.id)) continue;
      if (dist2d(caster.x, caster.z, t.x, t.z) > 2.0 + t.radius) continue;
      if (!hasLineOfSight(alt, caster.x, caster.z, t.x, t.z)) continue;
      hitSet.add(t.id);
      const dealt = hitWithEffects(caster, t, dmg, { kind: 'vent', canCrit: false });
      if (dealt > 0 && t.alive) {
        moveEntity(t, ux * 2.4, uz * 2.4, 0.28);
        // Éclat vert sur les ennemis traversés.
        spawnRing(t.x, surfaceY(alt, t.x, t.z, t.y) + 1.1, t.z, 0x8fffd0, 0.25, 1.45, 0.24, { opacity: 0.95, additive: true });
        spawnRing(t.x, surfaceY(alt, t.x, t.z, t.y) + 1.2, t.z, 0xffffff, 0.15, 0.8, 0.2, { opacity: 0.85, additive: true });
      }
      if (state !== 'playing') return;
    }
  }
  const gy = surfaceY(caster.alt, caster.x, caster.z, caster.y);
  spawnRing(caster.x, gy + 0.15, caster.z, COMBOS.vvv.color, 0.6, 3.2, 0.42, { opacity: 0.9, additive: true });
  spawnRing(caster.x, gy + 0.2, caster.z, 0xffffff, 0.25, 1.6, 0.3, { opacity: 0.85, additive: true });
  addBurst(caster.x, gy + 1.1, caster.z, COMBOS.vvv.color, 1.2, 3.6, 0.34, 0.82);
  // Feuilles aspirées le long du trajet et tourbillonnant autour du point d'arrivée.
  const lg = new THREE.Group(); zonesGroup.add(lg);
  const leaves = [];
  for (let i = 0; i < 10; i++) {
    const along = i < 7 ? (i + 0.5) / 7 : 1;
    const bx = sx + (caster.x - sx) * along, bz = sz + (caster.z - sz) * along, by = surfaceY(caster.alt, bx, bz) + 0.5;
    const mat = new THREE.MeshBasicMaterial({ color: i % 2 ? 0x8ff5c8 : 0xd6fff0, transparent: true, opacity: 0.95, side: THREE.DoubleSide, depthWrite: false });
    const leaf = new THREE.Mesh(GEO.octa, mat); leaf.scale.set(0.26, 0.05, 0.42); leaf.position.set(bx, by, bz); lg.add(leaf);
    const ang = vrand(TAU), spd = vrand(1.2, 3.0);
    leaves.push({ mesh: leaf, x: bx, y: by, z: bz, vx: Math.cos(ang) * spd + ux * 1.5, vy: vrand(1.2, 2.8), vz: Math.sin(ang) * spd + uz * 1.5, rx: vrand(-7, 7), rz: vrand(-9, 9), floor: surfaceY(caster.alt, bx, bz) + 0.12, baseOp: 0.95 });
  }
  zones.push({ kind: 'drops', group: lg, drops: leaves, t: 0, dur: 0.7, grav: 3.2 });
}
/* Lame de Marée : vague large qui avale tout sur un couloir de 8,8 m et repousse loin. */
function launchWave(owner, ux, uz, alt, o) {
  const g = new THREE.Group();
  const arc = new THREE.Mesh(GEO.ringUnit, basic(o.color, { transparent: true, opacity: 0.6, side: THREE.DoubleSide, depthWrite: false, blending: THREE.AdditiveBlending }));
  arc.rotation.x = -Math.PI / 2; arc.scale.set(o.halfW * 1.12, o.halfW * 0.5, 1); g.add(arc);
  const foam = new THREE.Mesh(GEO.ringUnit, basic(0xdff6ff, { transparent: true, opacity: 0.55, side: THREE.DoubleSide, depthWrite: false, blending: THREE.AdditiveBlending }));
  foam.rotation.x = -Math.PI / 2; foam.position.y = 0.05; foam.scale.set(o.halfW * 0.8, o.halfW * 0.32, 1); g.add(foam);
  g.position.set(owner.x, surfaceY(alt, owner.x, owner.z, owner.y) + 1.0, owner.z); g.rotation.y = Math.atan2(ux, uz);
  zonesGroup.add(g);
  // Vague 243 : traînée d'eau au sol derrière la vague (spec Lame de Marée).
  const trailG = new THREE.Group();
  const trailMat = new THREE.MeshBasicMaterial({ color: o.color, transparent: true, opacity: 0.36, depthWrite: false });
  const trail = new THREE.Mesh(ACTOR_GEO.decalDisc, trailMat); trail.rotation.x = -Math.PI / 2; trail.position.y = 0.06; trailG.add(trail);
  zonesGroup.add(trailG);
  zones.push({ kind: 'wave', owner, alt, sx: owner.x, sz: owner.z, x: owner.x, z: owner.z, ux, uz, r: o.halfW, t: 0, dur: o.range / o.speed, speed: o.speed, dmg: o.dmg, push: o.push, slow: o.slow, slowT: o.slowT, color: o.color, hit: new Set(), mesh: g, arc, foam, trailG, trail, trailMat, trailAcc: 0, tickT: 0 });
}
/* Nuage de Braise : vapeur brûlante persistante ; la brûlure ne se cumule jamais (une seule source par cible). */
function spawnBraiseCloud(owner, x, z, alt, o) {
  const gy = surfaceY(alt, x, z);
  const g = new THREE.Group(); g.position.set(x, gy, z);
  const col = COMBOS.ffe.color;
  const domeMat = basic(col, { transparent: true, opacity: 0.24, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending });
  const dome = new THREE.Mesh(FX_DOME_GEO, domeMat); dome.scale.set(o.radius, o.radius * 0.6, o.radius); dome.position.y = 0.05; g.add(dome);
  const ring = new THREE.Mesh(GEO.ringUnit, basic(0xffb066, { transparent: true, opacity: 0.7, side: THREE.DoubleSide, depthWrite: false })); ring.rotation.x = -Math.PI / 2; ring.position.y = 0.05; ring.scale.setScalar(o.radius); g.add(ring);
  const puffs = [];
  for (let i = 0; i < 7; i++) {
    const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex, color: i % 2 ? 0xff8a3a : 0xffd08a, transparent: true, opacity: 0.42, depthWrite: false, blending: THREE.AdditiveBlending }));
    const a = i / 7 * TAU, rr = o.radius * 0.55;
    sp.position.set(Math.cos(a) * rr, 0.7 + (i % 3) * 0.5, Math.sin(a) * rr); sp.scale.set(o.radius * 1.0, o.radius * 0.85, 1); g.add(sp); puffs.push(sp);
  }
  // Vague 243 : braises orange qui montent en spirale (spec Nuage de Braise).
  const embers = [];
  for (let i = 0; i < 7; i++) {
    const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex, color: i % 2 ? 0xffb347 : 0xff6a1f, transparent: true, opacity: 0.9, depthWrite: false, blending: THREE.AdditiveBlending }));
    sp.scale.set(0.3, 0.3, 1); sp.position.set(0, 0.5, 0); g.add(sp); embers.push(sp);
  }
  zonesGroup.add(g);
  zones.push({ kind: 'braise', owner, alt, x, z, r: o.radius, t: 0, dur: o.dur, tickT: 0.1, dmg: o.dmg, power: o.power, echo: o.echo, mesh: g, domeMat, ring, puffs, embers, col });
}
/* Serpent de Flamme : tornade qui avance en serpentant et attire légèrement les ennemis. */
function spawnFlameSerpent(owner, x, z, alt, ux, uz, o) {
  const gy = surfaceY(alt, x, z);
  const g = new THREE.Group(); g.position.set(x, gy, z);
  const col = COMBOS.ffv.color;
  const cone = new THREE.Mesh(FX_CONE_GEO, basic(col, { transparent: true, opacity: 0.62, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending }));
  cone.scale.set(o.radius * 0.9, 3.6, o.radius * 0.9); cone.position.y = 1.8; g.add(cone);
  const core = new THREE.Mesh(FX_CONE_GEO, basic(0xffe08a, { transparent: true, opacity: 0.55, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending }));
  core.scale.set(o.radius * 0.45, 2.8, o.radius * 0.45); core.position.y = 1.4; g.add(core);
  // Tête de serpent au sommet de la tornade (lecture immédiate du sort en vue du dessus).
  const head = new THREE.Group();
  const skull = new THREE.Mesh(FX_BALL_GEO, basic(0xff7a2a, { transparent: true, opacity: 0.92 })); skull.scale.set(0.62, 0.4, 0.9); head.add(skull);
  const jaw = new THREE.Mesh(FX_CONE_GEO, basic(0xffc247, { transparent: true, opacity: 0.85 })); jaw.rotation.x = Math.PI / 2; jaw.scale.set(0.32, 0.7, 0.26); jaw.position.set(0, -0.1, 0.55); head.add(jaw);
  for (const sx of [-0.24, 0.24]) { const eye = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex, color: 0xfff3a8, transparent: true, opacity: 0.95, depthWrite: false, blending: THREE.AdditiveBlending })); eye.position.set(sx, 0.16, 0.34); eye.scale.set(0.34, 0.34, 1); head.add(eye); }
  head.position.set(0, 3.65, 0.12); g.add(head);
  // v253 : anneau au sol : bord de la zone brûlée par le serpent en mouvement.
  const ring = new THREE.Mesh(GEO.ringUnit, basic(col, { transparent: true, opacity: 0.9, side: THREE.DoubleSide, depthWrite: false })); ring.rotation.x = -Math.PI / 2; ring.position.y = 0.12; ring.scale.setScalar(o.radius); g.add(ring);
  const sprites = [];
  for (let i = 0; i < 5; i++) {
    const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex, color: i % 2 ? 0xffc247 : 0xff5a1f, transparent: true, opacity: 0.6, depthWrite: false, blending: THREE.AdditiveBlending }));
    const a = i * 1.3; sp.position.set(Math.cos(a) * o.radius * 0.55, 0.8 + i * 0.55, Math.sin(a) * o.radius * 0.55); sp.scale.set(o.radius * 1.25, o.radius * 1.25, 1); g.add(sp); sprites.push(sp);
  }
  zonesGroup.add(g);
  zones.push({ kind: 'serpent', owner, alt, baseX: x, baseZ: z, x, z, ux, uz, r: o.radius, t: 0, dur: o.dur, speed: o.speed, maxTravel: o.maxTravel != null ? o.maxTravel : null, traveled: 0, phase: 0, dmg: o.dmg, power: o.power, echo: o.echo, mesh: g, cone, core, ring, sprites, head, col, tickT: 0.1 });
}
/* Brume Tourbillonnante : nuage qui aveugle et ralentit les ennemis dedans, dégâts faibles (fuite). */
function spawnMaelstrom(owner, x, z, alt, o) {
  const gy = surfaceY(alt, x, z);
  const g = new THREE.Group(); g.position.set(x, gy, z);
  const col = COMBOS.vve.color;
  const domeMat = basic(col, { transparent: true, opacity: 0.32, depthWrite: false, side: THREE.DoubleSide });
  const dome = new THREE.Mesh(FX_DOME_GEO, domeMat); dome.scale.set(o.radius, o.radius * 0.6, o.radius); dome.position.y = 0.05; g.add(dome);
  const ring = new THREE.Mesh(GEO.ringUnit, basic(0xdff4ff, { transparent: true, opacity: 0.92, side: THREE.DoubleSide, depthWrite: false })); ring.rotation.x = -Math.PI / 2; ring.position.y = 0.05; ring.scale.setScalar(o.radius); g.add(ring);
  // v253 : second anneau blanc tournant, bord de la Brume Tourbillonnante bien lisible.
  const ringO = new THREE.Mesh(GEO.ringUnit, basic(0xffffff, { transparent: true, opacity: 0.7, side: THREE.DoubleSide, depthWrite: false })); ringO.rotation.x = -Math.PI / 2; ringO.position.y = 0.07; ringO.scale.setScalar(o.radius * 1.06); g.add(ringO);
  const puffs = [];
  for (let i = 0; i < 8; i++) {
    const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex, color: i % 2 ? 0xbfe6ff : 0xffffff, transparent: true, opacity: 0.46, depthWrite: false }));
    const a = i / 8 * TAU, rr = o.radius * 0.6;
    sp.position.set(Math.cos(a) * rr, 0.8 + (i % 3) * 0.5, Math.sin(a) * rr); sp.scale.set(o.radius * 0.95, o.radius * 0.8, 1); g.add(sp); puffs.push(sp);
  }
  // Vague 243 : silhouettes floues (de l'extérieur) et gouttelettes en spirale dans la brume (spec Brume Tourbillonnante).
  const shadows = [];
  for (let i = 0; i < 6; i++) {
    const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex, color: 0x1f3550, transparent: true, opacity: 0.3, depthWrite: false }));
    sp.position.set(0, 1.1, 0); sp.scale.set(0.9, 1.9, 1); g.add(sp); shadows.push(sp);
  }
  const swirls = [];
  for (let i = 0; i < 8; i++) {
    const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex, color: i % 2 ? 0xe6f6ff : 0x9fd9ff, transparent: true, opacity: 0.6, depthWrite: false, blending: THREE.AdditiveBlending }));
    sp.scale.set(0.24, 0.24, 1); sp.position.set(0, 1.2, 0); g.add(sp); swirls.push(sp);
  }
  zonesGroup.add(g);
  zones.push({ kind: 'vve', owner, alt, x, z, r: o.radius, t: 0, dur: o.dur, tickT: 0.1, dmg: o.dmg, power: o.power, echo: o.echo, mesh: g, domeMat, ring, ringO, puffs, shadows, swirls, col });
}
/* Source Bouillante : geyser qui projette les ennemis en l'air (les interrupt pour un temps). */
function launchEntity(t, alt, dur, height) {
  if (t.isPlayer) {
    t.airY = Math.max(t.airY || 0, 0.25); t.jumpV = 8.2; t.grounded = false; t.launchT = dur; t.onRamp = null;
  } else {
    t.launchT = Math.max(t.launchT || 0, dur); t.launchDur = dur; t.launchH = height;
    if (t.ai) { t.ai.think = Math.max(t.ai.think || 0, dur); t.ai.reactT = 0.5; }
  }
  spawnRing(t.x, surfaceY(alt, t.x, t.z, t.y) + 0.2, t.z, COMBOS.eef.color, 0.4, 2.0, 0.35, { opacity: 0.9, additive: true });
}
function geyserErupt(owner, x, z, alt, radius, dmg, power, echo) {
  if (!owner) return;
  const gy = surfaceY(alt, x, z), col = COMBOS.eef.color;
  const geo = new THREE.CylinderGeometry(radius * 0.3, radius * 0.62, 8.2, 16, 1, true);
  const m = new THREE.Mesh(geo, basic(col, { transparent: true, opacity: 0.6, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending }));
  m.position.set(x, gy + 4.0, z); zonesGroup.add(m);
  zones.push({ kind: 'fx', mesh: m, t: 0, dur: 0.6, fromR: 0.55, toR: 1.15, op: 0.6, ownGeo: geo });
  const geo2 = new THREE.CylinderGeometry(radius * 0.14, radius * 0.3, 9.5, 12, 1, true);
  const m2 = new THREE.Mesh(geo2, basic(0xfff0d0, { transparent: true, opacity: 0.55, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending }));
  m2.position.set(x, gy + 4.6, z); zonesGroup.add(m2);
  zones.push({ kind: 'fx', mesh: m2, t: 0, dur: 0.5, fromR: 0.6, toR: 1.1, op: 0.55, ownGeo: geo2 });
  spawnRing(x, gy + 0.12, z, col, radius * 0.4, radius * 1.18, 0.45, { opacity: 0.95 });
  addBurst(x, gy + 1.5, z, col, radius * 0.4, radius * 1.25, 0.45, 0.88);
  addBurst(x, gy + 2.8, z, 0xfff2d0, radius * 0.3, radius * 0.95, 0.5, 0.82);
  // Vague 243 : fissures persistantes + gouttes projetées partout (spec Source Bouillante).
  const fiss = new THREE.Group(); fiss.position.set(x, gy + 0.075, z); zonesGroup.add(fiss);
  const fsMats = [];
  for (let i = 0; i < 7; i++) {
    const a = i / 7 * TAU + 0.2, m = new THREE.MeshBasicMaterial({ color: i % 2 ? 0x3fb6e8 : 0xffc48a, transparent: true, opacity: 0.85, depthWrite: false, side: THREE.DoubleSide }); fsMats.push(m);
    for (let s = 0; s < 3; s++) {
      const bar = new THREE.Mesh(GEO.box, m), d0 = radius * (0.3 + s * 0.28), off = (s % 2 ? 1 : -1) * radius * 0.09;
      bar.position.set(Math.cos(a) * d0 - Math.sin(a) * off, 0.01, Math.sin(a) * d0 + Math.cos(a) * off);
      bar.scale.set(0.14, 0.02, radius * 0.32); bar.rotation.y = Math.PI / 2 - a + (s - 1) * 0.5; fiss.add(bar);
    }
  }
  zones.push({ kind: 'fx', mesh: fiss, t: 0, dur: 1.3, fromR: 0.9, toR: 1.06, op: 0.85, groupMats: fsMats });
  spawnDrops(x, gy + 0.5, z, 0x7fd4ff, 16, radius * 0.8, 0.95, 9.0);
  for (const t of combatants) {
    if (!t.alive || t.alt !== alt || t === owner) continue;
    if (dist2d(x, z, t.x, t.z) > radius + t.radius * 0.4) continue;
    if (!hasLineOfSight(alt, x, z, t.x, t.z)) continue;
    const dealt = hitWithEffects(owner, t, dmg, { kind: 'eau', canCrit: false });
    if (dealt > 0 && t.alive) launchEntity(t, alt, 0.85, 2.6);
    if (state !== 'playing') return;
  }
}
/* Équilibre d'Éther : orbe lente, télégraphe 0,8 s à l'arrivée, explosion qui repousse et soigne le lanceur si elle touche. */
function spawnEtherOrb(caster, tx, tz, alt, o) {
  const dx = Math.sin(caster.facing), dz = Math.cos(caster.facing);
  const sx = caster.x + dx * 0.8, sz = caster.z + dz * 0.8;
  const sy = caster.isPlayer ? (caster.y + (caster.airY || 0) + EYE_H - 0.2) : (caster.y + 1.3);
  const dist = Math.hypot(tx - sx, tz - sz), speed = 8.5;
  const g = new THREE.Group();
  const szk = (o.size || V250.projSize.two) / V250.projSize.two;
  const core = new THREE.Mesh(FX_BALL_GEO, mat(0xe8dcff, { emissive: COMBOS.fev.color, emissiveIntensity: 1.1 })); core.scale.setScalar(1.05 * szk); core.castShadow = false;
  // Trois rubans Rouge / Bleu / Vert en spirale autour de l'orbe violette (spec Équilibre d'Éther).
  const ring1 = new THREE.Mesh(new THREE.TorusGeometry(0.55, 0.06, 6, 20), basic(0xff6b6b, { transparent: true, opacity: 0.9 })); ring1.rotation.x = 1.1;
  const ring2 = new THREE.Mesh(new THREE.TorusGeometry(0.8, 0.045, 6, 20), basic(0x6bb8ff, { transparent: true, opacity: 0.85 })); ring2.rotation.x = -0.6; ring2.rotation.y = 0.8;
  const ring3 = new THREE.Mesh(new THREE.TorusGeometry(1.02, 0.036, 6, 20), basic(0x7dffa8, { transparent: true, opacity: 0.8 })); ring3.rotation.x = 0.35; ring3.rotation.y = -0.7;
  const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex, color: COMBOS.fev.color, transparent: true, opacity: 0.8, depthWrite: false, blending: THREE.AdditiveBlending })); sp.scale.set(2.8 * szk, 2.8 * szk, 1);
  ring1.scale.setScalar(szk); ring2.scale.setScalar(szk); ring3.scale.setScalar(szk);
  g.add(core, ring1, ring2, ring3, sp); g.position.set(sx, sy, sz); projectilesGroup.add(g);
  projectiles.push({ kind: 'etherorb', owner: caster, alt, x: sx, z: sz, y: sy, sx, sz, tx, tz, t: 0, dur: clamp(dist / speed, 0.35, 1.9), radius: o.radius, dmg: o.dmg, push: o.push, power: !!o.power, echo: !!o.echo, mesh: g, ring1, ring2, ring3 });
}
function etherExplode(owner, x, z, alt, radius, dmg, push) {
  if (!owner) return;
  const gy = surfaceY(alt, x, z);
  let hits = 0;
  for (const t of combatants) {
    if (!t.alive || t.alt !== alt || t === owner) continue;
    if (dist2d(x, z, t.x, t.z) > radius + t.radius * 0.45) continue;
    if (!hasLineOfSight(alt, x, z, t.x, t.z)) continue;
    const dealt = hitWithEffects(owner, t, dmg, { kind: 'ether', canCrit: false });
    if (dealt > 0) hits++;
    if (t.alive) { const dx = t.x - x, dz = t.z - z, dl = Math.hypot(dx, dz) || 1; moveEntity(t, (dx / dl) * push, (dz / dl) * push, 0.35); }
    if (state !== 'playing') return;
  }
  // Explosion en anneau tricolore (rouge, bleu, vert) + onde de repoussée.
  spawnRing(x, gy + 0.14, z, 0xff6b6b, 0.5, radius * 1.22, 0.5, { opacity: 0.95 });
  spawnRing(x, gy + 0.18, z, 0x6bb8ff, 0.4, radius * 1.08, 0.55, { opacity: 0.9 });
  spawnRing(x, gy + 0.22, z, 0x7dffa8, 0.3, radius * 0.92, 0.6, { opacity: 0.85 });
  spawnRing(x, gy + 0.26, z, 0xffd9a0, radius * 0.6, 0.6, 0.34, { opacity: 0.9 });
  addBurst(x, gy + 1.2, z, COMBOS.fev.color, radius * 0.4, radius * 1.3, 0.5, 0.86);
  addBurst(x, gy + 1.0, z, 0x9fe8ff, radius * 0.5, radius * 1.5, 0.45, 0.8);
  if (hits > 0 && owner.alive && owner.isPlayer) {
    healFromTalent(owner, 10 + 4 * owner.level);
    spawnRing(owner.x, (owner.y || 0) + 0.4, owner.z, 0x9fffc8, 0.3, 2.2, 0.45, { opacity: 0.85, additive: true });
    // Croix de soin dorées autour du lanceur (spec Équilibre d'Éther).
    for (const [ox, oz] of [[0.7, 0], [-0.7, 0], [0, 0.7], [0, -0.7]]) spawnRing(owner.x + ox, (owner.y || 0) + 0.5, owner.z + oz, 0xffe08a, 0.12, 0.5, 0.5, { opacity: 0.95, additive: true });
    showToast('Équilibre d’Éther : vous récupérez un peu de vie.', 'good');
  }
}

/* Surcharge élémentaire (pouvoir majeur, touche E / bouton) : 3 tirs chargés dans les 5 s, recharge 18 s. */
function tryUsePower() {
  const p = player;
  if (state !== 'playing' || !p || !p.alive) return false;
  if (!p.ultUnlocked) { showToast('Surcharge : débloquée en atteignant le niveau 10.', 'info'); return false; }
  if (p.powerCd > 0.05) return false;
  if (p.freeze > 0) return false;
  p.powerCd = POWER_CD; p.powerCharges = 3; p.powerT = 5;
  sfx('power'); flashScreen('gold');
  showToast('Surcharge élémentaire ! Vos 3 prochains tirs sont dévastateurs.', 'gold');
  return true;
}


/* =====================================================================
   v258 — POUVOIRS DES PERSONNAGES (boutons à côté d'Attaquer, recharge en horloge)
   ===================================================================== */
function healPlayerFlat(e, amount) { if (!e || !e.alive) return 0; const before = e.hp; e.hp = Math.min(e.maxHp, e.hp + Math.max(0, amount)); return e.hp - before; }
function charPowerFxRing(x, y, z, col, from, to, dur = 0.7, add = true) { spawnRing(x, y, z, col, from, to, dur, { opacity: 0.9, additive: add }); }
function castCharPower(p, idx, auto = false) {
  const slot = p && p.charPowers ? p.charPowers[idx] : null;
  if (!slot || !p.alive || state !== 'playing') return false;
  if (slot.left > 0.01) return false;
  if (p.freeze > 0 && !auto) return false;
  slot.left = slot.cd; slot.wasReady = false;
  const alt = p.alt, lvl = p.level || 0, y = LEVEL_Y[alt] + 0.16;
  let dx = p.aimX - p.x, dz = p.aimZ - p.z, dl = Math.hypot(dx, dz);
  if (!Number.isFinite(dl) || dl < 0.01) { dx = Math.sin(p.facing || 0); dz = Math.cos(p.facing || 0); dl = 1; }
  const ux = dx / dl, uz = dz / dl;
  const at = (range) => ({ x: p.x + ux * Math.min(range, dl), z: p.z + uz * Math.min(range, dl) });
  const sc = 1 + lvl * 0.06;
  const dmg = (v) => v * sc;
  const foes = () => enemiesOf(p, 60).map((e) => e.t).filter((t) => !t.isPlayer && t.alive);
  let col = 0xffd27a;
  switch (slot.kind) {
    case 'zombies': if (!p.isPlayer) break; summonNebuleuseZombies(); col = 0xd5a6ff; break;
    case 'blizzard': {
      const t = at(17); col = 0x9fe8ff;
      aoeDamage(p, alt, t.x, t.z, 6.2, dmg(58), { kind: 'power', excludeOwner: true });
      for (const e of foes()) if (dist2d(t.x, t.z, e.x, e.z) <= 6.8) applyFreeze(e, 2.2, p);
      charPowerFxRing(t.x, y, t.z, 0x9fe8ff, 6.6, 0.5, 0.8); charPowerFxRing(t.x, y - 0.02, t.z, 0xffffff, 0.4, 6.2, 0.6, false);
      addBurst(t.x, y + 1.3, t.z, 0x9fe8ff, 0.8, 6, 0.7, 0.9); break;
    }
    case 'eruption': {
      const t = at(17); col = 0xff7a2e;
      aoeDamage(p, alt, t.x, t.z, 5.6, dmg(72), { kind: 'power', excludeOwner: true });
      for (const e of foes()) if (dist2d(t.x, t.z, e.x, e.z) <= 6) applyIgnite(e, p, 8 * sc, 3);
      charPowerFxRing(t.x, y, t.z, 0xff7a2e, 5.8, 0.5, 0.75); charPowerFxRing(t.x, y - 0.02, t.z, 0xffd166, 0.6, 5.4, 0.65, false);
      addBurst(t.x, y + 1.6, t.z, 0xff8a3c, 0.6, 5.2, 0.75, 0.95); break;
    }
    case 'ronces': {
      col = 0x6ff0a8; healPlayerFlat(p, p.maxHp * 0.25);
      aoeDamage(p, alt, p.x, p.z, 5.2, dmg(46), { kind: 'power', excludeOwner: true });
      for (const e of foes()) if (dist2d(p.x, p.z, e.x, e.z) <= 5.6) slowEntity(e, 2.5, 0.5);
      charPowerFxRing(p.x, y, p.z, 0x6ff0a8, 0.6, 5.6, 0.7); addBurst(p.x, y + 1.2, p.z, 0x6ff0a8, 0.6, 4.6, 0.6, 0.85); break;
    }
    case 'malediction': {
      const t = at(18); col = 0xb6f05d;
      for (const e of foes()) if (dist2d(t.x, t.z, e.x, e.z) <= 7) { applyPoison(e, 3, p, 3.5); applyDamage(e, dmg(36), p, { kind: 'power' }); }
      charPowerFxRing(t.x, y, t.z, 0xb6f05d, 7.2, 0.5, 0.8); addBurst(t.x, y + 1.0, t.z, 0x9de04f, 0.6, 5.4, 0.7, 0.8); break;
    }
    case 'laser': {
      col = 0x7df3ff; let hits = 0;
      for (const e of foes()) {
        const rx = e.x - p.x, rz = e.z - p.z, proj = rx * ux + rz * uz;
        if (proj < 0 || proj > 21) continue;
        if (Math.abs(rx * uz - rz * ux) > 2.0) continue;
        if (e.alt !== alt) continue;
        hitWithEffects(p, e, dmg(88), { kind: 'power', canCrit: false }); hits++;
      }
      for (let k = 1; k <= 5; k++) charPowerFxRing(p.x + ux * k * 4, y, p.z + uz * k * 4, 0x7df3ff, 1.7, 0.5, 0.42);
      if (p.isPlayer) showToast(`Rayon laser : ${hits} ennemi${hits > 1 ? 's' : ''} touché${hits > 1 ? 's' : ''}.`, 'good'); break;
    }
    case 'drain': {
      col = 0xff5d7a; let hits = 0;
      for (const e of foes()) if (e.alt === alt && dist2d(p.x, p.z, e.x, e.z) <= 6.8) { hitWithEffects(p, e, dmg(60), { kind: 'power', canCrit: false }); hits++; }
      healPlayerFlat(p, p.maxHp * 0.30);
      charPowerFxRing(p.x, y, p.z, 0xff5d7a, 6.8, 0.5, 0.75); charPowerFxRing(p.x, y - 0.02, p.z, 0xffb0c0, 0.5, 5.5, 0.55, false); break;
    }
    case 'onde-royale': {
      const t = at(14); col = 0xffd166;
      aoeDamage(p, alt, t.x, t.z, 8.2, dmg(92), { kind: 'power', excludeOwner: true });
      for (const e of foes()) if (e.alt === alt && dist2d(t.x, t.z, e.x, e.z) <= 8.4) slowEntity(e, 1.6, 0.55);
      charPowerFxRing(t.x, y, t.z, 0xffd166, 8.4, 0.5, 0.85); charPowerFxRing(t.x, y - 0.02, t.z, 0xfff0b0, 0.4, 7.6, 0.65, false);
      addBurst(t.x, y + 1.4, t.z, 0xffd166, 0.8, 7.4, 0.7, 0.9); break;
    }
    case 'bouclier-royal': {
      col = 0xffd166; addTempShield(p, 120, 20); healPlayerFlat(p, p.maxHp * 0.30);
      charPowerFxRing(p.x, y, p.z, 0xffd166, 0.6, 4.2, 0.8); addBurst(p.x, y + 1.5, p.z, 0xffe6a0, 0.5, 3.6, 0.65, 0.9); break;
    }
    case 'jugement': {
      const t = at(18); col = 0xfff0b0;
      aoeDamage(p, alt, t.x, t.z, 5.4, dmg(118), { kind: 'power', excludeOwner: true });
      charPowerFxRing(t.x, y, t.z, 0xfff0b0, 5.8, 0.4, 0.8); charPowerFxRing(t.x, y - 0.02, t.z, 0xffd166, 0.5, 5.0, 0.6, false);
      addBurst(t.x, y + 1.8, t.z, 0xfff0b0, 0.6, 5.2, 0.8, 0.95); if (p.isPlayer) flashScreen('gold'); break;
    }
    case 'sanctuaire': {
      col = 0x9dffc4; healPlayerFlat(p, p.maxHp * 0.45); addTempShield(p, 90, 18);
      charPowerFxRing(p.x, y, p.z, 0x9dffc4, 0.5, 4.6, 0.85); addBurst(p.x, y + 1.5, p.z, 0xbfffd8, 0.5, 3.8, 0.7, 0.9); break;
    }
    case 'pluie-feu': {
      const base = at(17); col = 0xff6a2e;
      const spots = [{ x: base.x, z: base.z }, { x: base.x + 4.2, z: base.z - 2.4 }, { x: base.x - 3.8, z: base.z + 2.8 }];
      for (const s of spots) {
        aoeDamage(p, alt, s.x, s.z, 3.4, dmg(62), { kind: 'power', excludeOwner: true });
        for (const e of foes()) if (e.alt === alt && dist2d(s.x, s.z, e.x, e.z) <= 3.6) applyIgnite(e, p, 7 * sc, 3);
        charPowerFxRing(s.x, y, s.z, 0xff6a2e, 3.6, 0.4, 0.7); charPowerFxRing(s.x, y - 0.02, s.z, 0xffd166, 0.4, 3.0, 0.55, false);
        addBurst(s.x, y + 1.4, s.z, 0xff8a3c, 0.5, 3.2, 0.7, 0.9);
      }
      break;
    }
    case 'pacte-sang': {
      col = 0xff3b5c;
      aoeDamage(p, alt, p.x, p.z, 7.2, dmg(104), { kind: 'power', excludeOwner: true });
      healPlayerFlat(p, p.maxHp * 0.25);
      charPowerFxRing(p.x, y, p.z, 0xff3b5c, 7.4, 0.5, 0.8); charPowerFxRing(p.x, y - 0.02, p.z, 0xffb0c0, 0.5, 6.4, 0.6, false);
      addBurst(p.x, y + 1.4, p.z, 0xff5d7a, 0.7, 6.2, 0.7, 0.9); break;
    }
    case 'souffle': {
      col = 0x8fe8ff; let hits = 0;
      for (const e of foes()) {
        if (e.alt !== alt) continue; const rx = e.x - p.x, rz = e.z - p.z, d = Math.hypot(rx, rz);
        if (d > 14.5 || d < 0.01) continue; if ((rx * ux + rz * uz) / d < 0.45) continue;
        hitWithEffects(p, e, dmg(96), { kind: 'power', canCrit: false }); applyIgnite(e, p, 6 * sc, 2.5); hits++;
      }
      for (let k = 1; k <= 4; k++) charPowerFxRing(p.x + ux * k * 3.4, y, p.z + uz * k * 3.4, 0x8fe8ff, 0.6 + k * 0.5, 0.4, 0.5);
      addBurst(p.x + ux * 7, y + 1.3, p.z + uz * 7, 0x8fe8ff, 0.8, 5.5, 0.65, 0.85); break;
    }
    case 'colere-dragon': {
      col = 0xffe066;
      aoeDamage(p, alt, p.x, p.z, 9.0, dmg(128), { kind: 'power', excludeOwner: true });
      for (const e of foes()) if (e.alt === alt && dist2d(p.x, p.z, e.x, e.z) <= 9.2) applyFreeze(e, 1.2, p);
      charPowerFxRing(p.x, y, p.z, 0xffe066, 9.2, 0.5, 0.9); charPowerFxRing(p.x, y - 0.02, p.z, 0x8fe8ff, 0.5, 8.4, 0.7, false);
      addBurst(p.x, y + 1.6, p.z, 0xffe066, 0.8, 8.0, 0.75, 0.95); flashScreen('gold'); cameraShake = Math.min(1, cameraShake + 0.25); break;
    }
    case 'faux-celeste': {
      const t = at(11); col = 0x9ff4ff;
      aoeDamage(p, alt, t.x, t.z, 8.6, dmg(150), { kind: 'power', excludeOwner: true });
      for (const e of foes()) if (e.alt === alt && dist2d(t.x, t.z, e.x, e.z) <= 8.8) slowEntity(e, 2.0, 0.5);
      charPowerFxRing(t.x, y, t.z, 0x9ff4ff, 9.0, 0.4, 0.85); charPowerFxRing(t.x, y - 0.02, t.z, 0xd5a6ff, 0.5, 8.0, 0.7);
      addBurst(t.x, y + 1.7, t.z, 0x9ff4ff, 0.8, 7.8, 0.75, 0.95); cameraShake = Math.min(1, cameraShake + 0.25); break;
    }
    default: break;
  }
  if (!auto) showToast(`${slot.name} !`, 'good');
  try { sfx('power'); } catch { /* audio indisponible */ }
  return true;
}
function triggerCharPower(idx) {
  const p = player;
  if (!p || !p.alive || state !== 'playing') return false;
  const ok = castCharPower(p, idx, false);
  if (!ok && p.charPowers && p.charPowers[idx] && p.charPowers[idx].left > 0.01) showToast(`${p.charPowers[idx].name} : encore ${Math.ceil(p.charPowers[idx].left)} s.`, 'info');
  updateCharPowerHud(true);
  return ok;
}
function charPowerButtonsInit() {
  if (!player) return;
  for (let i = 0; i < 2; i++) {
    const btn = $('btn-cpower-' + (i + 1)); if (!btn) continue;
    const pw = player.charPowers[i];
    btn.classList.toggle('hidden', !pw);
    if (!pw) continue;
    const img = $('cpower-ico-' + (i + 1)); if (img) img.src = pw.icon;
    const nm = $('cpower-name-' + (i + 1)); if (nm) nm.textContent = pw.name;
    btn.style.setProperty('--pc', i === 0 ? '#ffd166' : '#8ff5ff');
    btn.setAttribute('aria-label', `Pouvoir : ${pw.name} — ${pw.desc} (${pw.cd} s)`);
    btn.dataset.cd = String(pw.cd); btn.dataset.kind = pw.kind;
  }
  updateCharPowerHud(true);
}
function updateCharPowerHud(force = false) {
  if (!player || !player.charPowers) return;
  for (let i = 0; i < 2; i++) {
    const btn = $('btn-cpower-' + (i + 1)); const pw = player.charPowers[i]; if (!btn) continue;
    if (!pw) { btn.classList.add('hidden'); continue; }
    btn.classList.remove('hidden');
    const frac = pw.left > 0.001 ? clamp(pw.left / Math.max(0.1, pw.cd), 0, 1) : 0; // 1 = tout gris, 0 = prêt
    btn.style.setProperty('--col', ((1 - frac) * 360).toFixed(1) + 'deg');
    btn.classList.toggle('cd-wait', pw.left > 0.01);
    const cdEl = $('cpower-cd-' + (i + 1)); if (cdEl) cdEl.textContent = pw.left > 0.05 ? String(Math.ceil(pw.left)) : '';
    if (pw.left <= 0.01) {
      if (!pw.wasReady) { pw.wasReady = true; btn.classList.remove('cd-ready'); void btn.offsetWidth; btn.classList.add('cd-ready'); }
    } else pw.wasReady = false;
  }
}
function updateCharPowers(dt) {
  const p = player; if (!p || !p.alive || !p.charPowers) return;
  for (let i = 0; i < p.charPowers.length; i++) {
    const pw = p.charPowers[i];
    if (pw.left > 0) pw.left = Math.max(0, pw.left - dt);
  }
  // Faucheur : invocation automatique toutes les 30 s (le bouton permet aussi de la lancer dès qu'elle est prête).
  const z = p.charPowers[0];
  if (p.zombieActive && z && z.kind === 'zombies' && z.left <= 0.01) castCharPower(p, 0, true);
  updateCharPowerHud(false);
}

/* ---------- Visuels et projectiles des combinaisons ---------- */
const FX_BALL_GEO = markShared(new THREE.SphereGeometry(0.3, 12, 8));
const FX_SHARD_GEO = markShared(new THREE.OctahedronGeometry(0.34, 0));
const FX_CONE_GEO = markShared(new THREE.CylinderGeometry(0.35, 1, 1, 12, 1, true));
const FX_DOME_GEO = markShared(new THREE.SphereGeometry(1, 16, 8, 0, TAU, 0, Math.PI / 2));

function addBurst(x, y, z, color, fromR, toR, dur, opacity = 0.9, normalBlend = false) {
  const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex, color, transparent: true, opacity, depthWrite: false, blending: normalBlend ? THREE.NormalBlending : THREE.AdditiveBlending }));
  sp.position.set(x, y, z); sp.scale.set(fromR, fromR, 1); zonesGroup.add(sp);
  zones.push({ kind: 'fx', mesh: sp, t: 0, dur, fromR, toR, op: opacity });
}
/* ---------- Vague 243 : particules et marques d'impact des triples (budget léger, géométries partagées) ---------- */
/* Gouttes / éclats / feuilles : petits sprites ou maillages projetés puis retombés (un seul groupe par jet). */
function spawnDrops(x, y, z, color, count, spread, dur = 0.55, up = 5.2, grav = 7.5) {
  const g = new THREE.Group(); zonesGroup.add(g);
  const drops = [];
  for (let i = 0; i < count; i++) {
    const a = vrand(TAU), rr0 = vrand(spread * 0.25, spread * 0.7);
    const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex, color: i % 2 ? 0xdff6ff : color, transparent: true, opacity: 0.9, depthWrite: false, blending: THREE.AdditiveBlending }));
    sp.position.set(x + Math.cos(a) * rr0 * 0.3, y, z + Math.sin(a) * rr0 * 0.3); sp.scale.set(0.3, 0.42, 1); g.add(sp);
    drops.push({ sp, x, y, z, vx: Math.cos(a) * rr0 * 2.4, vy: vrand(up * 0.55, up), vz: Math.sin(a) * rr0 * 2.4, floor: y - 0.25, baseOp: 0.9 });
  }
  zones.push({ kind: 'drops', group: g, drops, t: 0, dur, grav });
}
/* Impact de la Pluie de Givre / des Éclats de glace : croûte de glace au sol + pointes projetées. */
function spawnIceCrash(x, alt, z, color, big = true) {
  const gy = surfaceY(alt, x, z), r = big ? 1.55 : 1.05;
  spawnRing(x, gy + 0.12, z, 0xdff8ff, r * 0.3, r, 0.32, { opacity: 0.95, additive: true });
  const m = new THREE.Mesh(ACTOR_GEO.iceCrust, new THREE.MeshBasicMaterial({ color: 0xcff3ff, transparent: true, opacity: 0.58, depthWrite: false }));
  m.rotation.x = -Math.PI / 2; m.rotation.z = vrand(TAU); m.position.set(x, gy + 0.065, z); m.scale.setScalar(r * 0.35); zonesGroup.add(m);
  zones.push({ kind: 'fx', mesh: m, t: 0, dur: big ? 1.15 : 0.8, fromR: r * 0.35, toR: r * 0.95, op: 0.58 });
  const g = new THREE.Group(); zonesGroup.add(g);
  const shards = [], n = big ? 6 : 4;
  for (let i = 0; i < n; i++) {
    const a = i / n * TAU + vrand(0.5), mesh = new THREE.Mesh(ACTOR_GEO.iceSpike, new THREE.MeshBasicMaterial({ color: i % 2 ? 0xe8fbff : 0x8fe9ff, transparent: true, opacity: 0.92 }));
    mesh.position.set(x, gy + 0.25, z); mesh.scale.setScalar(big ? 0.62 : 0.45); mesh.rotation.set(vrand(TAU), vrand(TAU), 0); g.add(mesh);
    shards.push({ mesh, x, y: gy + 0.25, z, vx: Math.sin(a) * vrand(2.2, 4.0), vy: vrand(3.2, 5.0), vz: Math.cos(a) * vrand(2.2, 4.0), rx: vrand(-6, 6), rz: vrand(-6, 6), floor: gy + 0.1, baseOp: 0.92 });
  }
  zones.push({ kind: 'drops', group: g, drops: shards, t: 0, dur: 0.48, grav: 13 });
}
/* Impact d'une lame de vent : croix d'entailles nettes (menthe pour Lame de vent, orange pour Aile Incendiaire). */
function spawnWindHit(x, y, z, color) {
  const g = new THREE.Group(); g.position.set(x, y, z);
  const m1 = new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.95, depthWrite: false, blending: THREE.AdditiveBlending });
  const m2 = new THREE.MeshBasicMaterial({ color: 0xfff0c0, transparent: true, opacity: 0.9, depthWrite: false, blending: THREE.AdditiveBlending });
  for (const [rz, mat, len] of [[0.7, m1, 1.9], [-0.7, m1, 1.6], [1.57, m2, 1.2]]) {
    const bar = new THREE.Mesh(GEO.box, mat); bar.scale.set(0.11, len, 0.11); bar.rotation.z = rz; bar.rotation.y = vrand(-0.5, 0.5); g.add(bar);
  }
  zonesGroup.add(g);
  zones.push({ kind: 'fx', mesh: g, t: 0, dur: 0.26, fromR: 0.75, toR: 1.25, op: 0.95, groupMats: [m1, m2] });
}
/* Cœur de Fournaise : anneau de flammes au sol + braises projetées qui retombent. */
function spawnFireRing(x, alt, z, radius) {
  const gy = surfaceY(alt, x, z), g = new THREE.Group(); g.position.set(x, gy, z); zonesGroup.add(g);
  const flames = [];
  for (let i = 0; i < 12; i++) {
    const a = i / 12 * TAU, rr = radius * (0.86 + (i % 2) * 0.1);
    const outer = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex, color: i % 2 ? 0xff6a1f : 0xffa040, transparent: true, opacity: 0.9, depthWrite: false, blending: THREE.AdditiveBlending }));
    outer.position.set(Math.cos(a) * rr, 0.55, Math.sin(a) * rr); outer.scale.set(1.3, 1.9, 1); g.add(outer);
    const inner = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex, color: 0xffe6a8, transparent: true, opacity: 0.9, depthWrite: false, blending: THREE.AdditiveBlending }));
    inner.position.set(Math.cos(a) * rr, 0.95, Math.sin(a) * rr); inner.scale.set(0.6, 1.0, 1); g.add(inner);
    flames.push(outer, inner);
  }
  const embers = [];
  for (let i = 0; i < 10; i++) {
    const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex, color: i % 2 ? 0xffc247 : 0xff5a1f, transparent: true, opacity: 0.95, depthWrite: false, blending: THREE.AdditiveBlending }));
    sp.scale.set(0.32, 0.32, 1); g.add(sp); embers.push({ sp, a: vrand(TAU), r0: radius * vrand(0.15, 0.75), ph: vrand() });
  }
  zones.push({ kind: 'firering', group: g, flames, embers, radius, t: 0, dur: 1.25 });
}
function spawnJetFx(caster, info, range, color, mul = 1) {
  const geo = new THREE.CylinderGeometry(0.5 * mul, 0.16 * mul, 1, 10, 1, true);
  const m = new THREE.Mesh(geo, basic(color, { transparent: true, opacity: 0.6, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending }));
  const oy = caster.isPlayer ? (caster.y + (caster.airY || 0) + EYE_H - 0.25) : (caster.y + 1.25);
  m.position.set(caster.x + info.ux * (range * 0.5 + 0.4), oy, caster.z + info.uz * (range * 0.5 + 0.4));
  m.scale.set(1, range, 1);
  m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), new THREE.Vector3(info.ux, 0, info.uz));
  zonesGroup.add(m);
  zones.push({ kind: 'fx', mesh: m, t: 0, dur: 0.3, fromR: 1, toR: 0.2, op: 0.6, jet: true, ownGeo: geo });
}
function spawnBomb(caster, tx, tz, alt, opts = {}) {
  const dx = Math.sin(caster.facing), dz = Math.cos(caster.facing);
  const sx = caster.x + dx * 0.7, sz = caster.z + dz * 0.7;
  const sy = caster.isPlayer ? (caster.y + (caster.airY || 0) + EYE_H - 0.22) : (caster.y + 1.3);
  const dist = Math.hypot(tx - sx, tz - sz);
  const ty = surfaceY(alt, tx, tz) + 0.3;
  const g = new THREE.Group();
  const bcol = opts.color || COMBOS.ff.color;
  const szk = (opts.size || V250.projSize.two) / V250.projSize.two;
  const core = new THREE.Mesh(FX_BALL_GEO, mat(opts.color ? 0xffd0a0 : 0xffb066, { emissive: opts.color ? 0xff3a10 : 0xff6a1e, emissiveIntensity: 1.0 })); core.castShadow = false; if (opts.color || szk !== 1) core.scale.setScalar((opts.color ? 1.9 : 1) * szk);
  const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex, color: bcol, transparent: true, opacity: 0.8, depthWrite: false, blending: THREE.AdditiveBlending }));
  sp.scale.set((opts.color ? 4.6 : 2.0) * szk, (opts.color ? 4.6 : 2.0) * szk, 1);
  g.add(core, sp); g.position.set(sx, sy, sz); projectilesGroup.add(g);
  projectiles.push({ kind: 'bomb', owner: caster, alt, x: sx, z: sz, y: sy, sx, sy, sz, tx, tz, ty, t: 0, dur: clamp(0.24 + dist * 0.024, 0.26, 0.55), arc: 1.0 + dist * 0.14, radius: opts.radius || 3.2, dmg: opts.dmg || 20, power: !!opts.power, comboKey: opts.comboKey || 'ff', mesh: g });
}
function spawnWindBlade(caster, dx, dz, alt, dmg, power, opts = {}) {
  const isP = caster.isPlayer, col = opts.color || COMBOS.vv.color, size = opts.size || 1;
  const g = new THREE.Group();
  const body = new THREE.Mesh(FX_SHARD_GEO, basic(col, { transparent: true, opacity: 0.92, depthWrite: false, blending: THREE.AdditiveBlending }));
  body.scale.set(2.5 * size, 0.36 * size, 1.05 * size); g.add(body);
  const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex, color: col, transparent: true, opacity: 0.7, depthWrite: false, blending: THREE.AdditiveBlending }));
  sp.scale.set(2.1 * size, 1.2 * size, 1); g.add(sp);
  const y = isP ? (caster.y + (caster.airY || 0) + EYE_H - 0.12) : (caster.y + 1.25);
  const x = caster.x + dx * 0.7, z = caster.z + dz * 0.7;
  g.position.set(x, y, z); g.rotation.order = 'YXZ'; g.rotation.y = Math.atan2(dx, dz); projectilesGroup.add(g);
  const speed = opts.speed || (46 * V250.projSpeedScale);
  // v230 : portée et bonus de critique portés par l'appelant (stats du joueur ou BOT_VV pour les bots) ; single = lame sans perforation (Aile Incendiaire).
  projectiles.push({ kind: 'windblade', owner: caster, alt, x, z, y, vy: opts.vy || 0, vx: dx * speed, vz: dz * speed, speed, life: (opts.range || COMBOS.vv.range) / speed, damage: dmg, pierce: opts.single ? 0 : (1 + ((caster.pw && caster.pw.rafale) ? 2 : 0) + (power ? 1 : 0)), radius: 0.42 * size, color: col, hitSet: new Set(), mesh: g, isPlayer: isP, ignite: !!opts.ignite, burnT: opts.ignite ? 1.6 : 0, critBonus: opts.critBonus != null ? opts.critBonus : (opts.ignite ? 0.05 : 0.20) });
}
function spawnIceShard(caster, a, alt, dmg, freeze, power, opts = {}) {
  const isP = caster.isPlayer, col = opts.color || COMBOS.ev.color, size = opts.size || 1;
  const dx = Math.sin(a), dz = Math.cos(a);
  const g = new THREE.Group();
  const body = new THREE.Mesh(FX_SHARD_GEO, mat(0x2b5f86, { emissive: col, emissiveIntensity: 0.95 })); body.scale.set(0.62 * size, 0.95 * size, 2.5 * size); g.add(body);
  const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex, color: col, transparent: true, opacity: 0.65, depthWrite: false, blending: THREE.AdditiveBlending }));
  sp.scale.set(1.45 * size, 1.45 * size, 1); g.add(sp);
  const y = isP ? (caster.y + (caster.airY || 0) + EYE_H - 0.14) : (caster.y + 1.25);
  const x = caster.x + dx * 0.7, z = caster.z + dz * 0.7;
  g.position.set(x, y, z); g.rotation.order = 'YXZ'; g.rotation.y = Math.atan2(dx, dz); projectilesGroup.add(g);
  const speed = opts.speed || (34 * V250.projSpeedScale);
  projectiles.push({ kind: 'iceshard', owner: caster, alt, x, z, y, vy: opts.vy || 0, vx: dx * speed, vz: dz * speed, speed, life: (opts.range || COMBOS.ev.range) / speed, damage: dmg, freeze, radius: V250.projRadiusBase * size, size, color: col, hitSet: new Set(), mesh: g, isPlayer: isP });
}

function findRicochetTarget(pr, owner) {
  let best = null, bestD = 9.2;
  for (const t of combatants) {
    if (!t.alive || t === owner || t.alt !== pr.alt || pr.hitSet.has(t.id)) continue;
    const d = dist2d(pr.x, pr.z, t.x, t.z);
    if (d < bestD && hasLineOfSight(pr.alt, pr.x, pr.z, t.x, t.z)) { best = t; bestD = d; }
  }
  return best;
}

function removeProjectileAt(i) {
  const pr = projectiles[i];
  if (pr.mesh) { disposeObject3D(pr.mesh); if (pr.mesh.parent) pr.mesh.parent.remove(pr.mesh); }
  projectiles.splice(i, 1);
}

const OB_H_DEFAULT = { tree: 5.2, column: 4.8, obelisk: 4.8, statue: 4.6, pillar: 5.4, chest: 1.7, rock: 2.1, ruin: 4.8, support: 6.9, tall: 14.7 };
function obstacleHeight(o) { return o.h || OB_H_DEFAULT[o.type] || 4.5; }
function projOutOfBounds(alt, x, z) {
  const rr = Math.hypot(x, z);
  if (alt === 0) return rr > LEVEL_R[0] + 1.5 || rr < LEVEL_INNER[0] - 0.4;
  if (alt === 1) return rr > LEVEL_R[1] + 1.5 || rr < LEVEL_INNER[1] - 0.6;
  return rr > LEVEL_R[2] + 1.5;
}
/* Point le plus proche d'un segment 2D : évite qu'un projectile rapide traverse une cible entre deux images. */
function closestOnSegment2d(ax, az, bx, bz, cx, cz) {
  const dx = bx - ax, dz = bz - az, l2 = dx * dx + dz * dz;
  const t = l2 > 1e-6 ? clamp(((cx - ax) * dx + (cz - az) * dz) / l2, 0, 1) : 0;
  return { t, d: Math.hypot(cx - (ax + dx * t), cz - (az + dz * t)) };
}
function updateProjectiles(dt) {
  for (let i = projectiles.length - 1; i >= 0; i--) {
    const pr = projectiles[i];
    if (pr.mesh) pr.mesh.visible = !altAbovePlayer(pr.alt); // v266 : projectile d'un étage caché masqué
    if (!pr.owner) { removeProjectileAt(i); continue; }
    if (pr.kind === 'bomb') {
      // Bombe incendiaire : arc visuel puis télégraphe 0,8 s au sol avant l'explosion.
      pr.t += dt;
      const u = clamp(pr.t / pr.dur, 0, 1);
      pr.x = lerp(pr.sx, pr.tx, u); pr.z = lerp(pr.sz, pr.tz, u);
      pr.y = lerp(pr.sy, pr.ty, u) + Math.sin(Math.PI * u) * pr.arc;
      pr.mesh.position.set(pr.x, pr.y, pr.z); pr.mesh.rotation.x += dt * 9; pr.mesh.rotation.z += dt * 6;
      if (u >= 1) {
        const { tx, tz, alt, radius, dmg, power, owner } = pr, ck = pr.comboKey || 'ff';
        removeProjectileAt(i);
        spawnTelegraph(tx, tz, alt, radius, TELEGRAPH_T, COMBOS[ck].color, owner, () => bombExplode(owner, tx, tz, alt, radius, dmg, power, ck));
      }
      continue;
    }
    // v255 : grosse attaque qui avance (boule de feu ff/fff, orbe d'eau eef) — elle part du lanceur et éclate au premier impact ou en fin de portée.
    if (pr.kind === 'heavyshot') {
      pr.t += dt; pr.life -= dt; pr.trailT -= dt;
      const px0 = pr.x, pz0 = pr.z;
      pr.x += pr.vx * dt; pr.z += pr.vz * dt;
      pr.mesh.position.set(pr.x, pr.y, pr.z);
      if (pr.trailT <= 0) { pr.trailT = 0.045; addBurst(pr.x, pr.y, pr.z, pr.color, 0.5 * pr.sz, 1.3 * pr.sz, 0.24, 0.5); }
      let boom = pr.life <= 0 || projOutOfBounds(pr.alt, pr.x, pr.z);
      if (!boom) for (const o of OBSTACLES[pr.alt]) { const h = closestOnSegment2d(px0, pz0, pr.x, pr.z, o.x, o.z); if (h.d < o.r + 0.35) { const oy = surfaceY(pr.alt, o.x, o.z); if (pr.y <= oy + obstacleHeight(o) && pr.y >= oy - 0.4) { boom = true; break; } } }
      if (!boom) for (const t of combatants) {
        if (!t.alive || t === pr.owner || t.alt !== pr.alt || pr.hitSet.has(t.id)) continue;
        const h = closestOnSegment2d(px0, pz0, pr.x, pr.z, t.x, t.z);
        if (h.d > 0.58 + t.radius) continue;
        const ty = (t.y || 0) + (t.airY || 0);
        if (pr.y < ty - 0.4 || pr.y > ty + 3.2) continue;
        pr.hitSet.add(t.id); boom = true; break;
      }
      if (boom) {
        const { x, z, alt, owner, onBurst } = pr;
        removeProjectileAt(i);
        if (owner && owner.alive && onBurst) onBurst(owner, x, z, alt);
      }
      continue;
    }
    // Équilibre d'Éther (v255) : orbe qui avance ; elle éclate au contact ou en fin de portée, sans télégraphe.
    if (pr.kind === 'etherorb') {
      pr.t += dt; const u = clamp(pr.t / pr.dur, 0, 1);
      const ox = pr.x, oz = pr.z;
      pr.x = lerp(pr.sx, pr.tx, u); pr.z = lerp(pr.sz, pr.tz, u);
      const gy = surfaceY(pr.alt, pr.x, pr.z);
      pr.y = gy + 1.15 + Math.sin(Math.PI * u) * 0.9;
      pr.mesh.position.set(pr.x, pr.y, pr.z); pr.ring1.rotation.z += dt * 3.2; pr.ring2.rotation.z -= dt * 4.0; if (pr.ring3) pr.ring3.rotation.z += dt * 5.1;
      let stop = u >= 1 || projOutOfBounds(pr.alt, pr.x, pr.z);
      // v255 : l'orbe d'éther éclate au premier ennemi qu'elle touche (ou en fin de portée).
      if (!stop) for (const t of combatants) {
        if (!t.alive || t === pr.owner || t.alt !== pr.alt) continue;
        const h = closestOnSegment2d(ox, oz, pr.x, pr.z, t.x, t.z);
        if (h.d <= 0.62 + t.radius) { stop = true; break; }
      }
      if (!stop) for (const o of OBSTACLES[pr.alt]) { if (dist2d(pr.x, pr.z, o.x, o.z) < o.r + 0.35) { stop = true; break; } }
      if (stop) {
        const { x, z, alt, radius, dmg, push, owner } = pr;
        removeProjectileAt(i);
        if (owner && owner.alive) etherExplode(owner, x, z, alt, radius, dmg, push);
      }
      continue;
    }
    if (pr.kind !== 'windblade' && pr.kind !== 'iceshard') { removeProjectileAt(i); continue; }
    const isIce = pr.kind === 'iceshard';
    pr.life -= dt;
    const px0 = pr.x, pz0 = pr.z;
    pr.x += pr.vx * dt; pr.z += pr.vz * dt;
    if (pr.vy) pr.y += pr.vy * dt; // v240 : les projectiles directs suivent le tangage (tir en tête possible)
    if (pr.life <= 0 || projOutOfBounds(pr.alt, pr.x, pr.z) || pr.y > LEVEL_Y[pr.alt] + 18 || pr.y < LEVEL_Y[pr.alt] - 1.5) { removeProjectileAt(i); continue; }
    let dead = false;
    for (const o of OBSTACLES[pr.alt]) {
      const hitO = closestOnSegment2d(px0, pz0, pr.x, pr.z, o.x, o.z);
      if (hitO.d < o.r + 0.2) {
        const oy = surfaceY(pr.alt, o.x, o.z);
        if (pr.y <= oy + obstacleHeight(o) && pr.y >= oy - 0.4) { dead = true; break; }
      }
    }
    // v151 : le projectile bute sur la pente d'une rampe (jamais à travers le sol d'un étage ni sous une rampe plus haute que lui).
    if (!dead) {
      for (let k = 1; k <= 3 && !dead; k++) {
        const qx = lerp(px0, pr.x, k / 3), qz = lerp(pz0, pr.z, k / 3);
        for (const r of RAMPS) {
          if (r.from !== pr.alt && r.to !== pr.alt) continue;
          const c = rampCoords(r, qx, qz);
          if (c.s > 0.015 && c.s < 0.985 && c.lat < r.w / 2 + 0.05) {
            const ry = lerp(r.y0, r.y1, c.s);
            if (pr.y <= ry + 0.45 && pr.y >= r.y0 - 0.5) { dead = true; break; }
          }
        }
      }
    }
    if (!dead) {
      for (const target of combatants) {
        if (!target.alive || target === pr.owner || target.alt !== pr.alt || pr.hitSet.has(target.id)) continue;
        const hitT = closestOnSegment2d(px0, pz0, pr.x, pr.z, target.x, target.z);
        if (hitT.d > pr.radius + target.radius) continue;
        const ty = (target.y || 0) + (target.airY || 0);
        if (pr.y < ty - 0.3 || pr.y > ty + 3.2) continue;
        // Vague 242 : critique de précision — distance LATÉRALE de la trajectoire au CENTRE de la cible (≤ 45 % du rayon).
        // Un tir au centre critique (×1,75) ; un tir sur le bord (entre 45 % et 100 % du rayon) touche sans critique.
        // Les zones, le poison et les brûlures ne critiquent jamais.
        const spd = Math.hypot(pr.vx, pr.vz) || 1;
        const latD = Math.abs((target.x - px0) * pr.vz - (target.z - pz0) * pr.vx) / spd;
        const precision = !!(pr.owner && pr.owner.isPlayer && latD <= target.radius * 0.45);
        pr.hitSet.add(target.id);
        const dealt = hitWithEffects(pr.owner, target, pr.damage, { kind: isIce ? 'glace' : 'vent', canCrit: true, precision, precisionD: latD, critBonus: isIce ? 0 : pr.critBonus, freeze: isIce ? pr.freeze : null });
        if (dealt > 0 && pr.ignite && target.alive) applyIgnite(target, pr.owner, 3.2 * powerScale(pr.owner) * (pr.owner.isPlayer ? 1 : 0.6), 1.6);
        if (dealt > 0) spawnRing(target.x, Math.min(pr.y, ty + 1.6), target.z, pr.color, 0.25, 1.25, 0.24, { opacity: 0.85, additive: true });
        // Vague 243 : marques d'impact lisibles (croûte de glace pour les éclats, entailles pour les lames de vent).
        if (dealt > 0 && isIce) spawnIceCrash(target.x, pr.alt, target.z, pr.color, !!(pr.owner && pr.owner.isPlayer));
        if (dealt > 0 && !isIce) spawnWindHit(target.x, ty + 1.35, target.z, pr.color);
        if (state !== 'playing') break;
        if (isIce) { dead = true; break; }
        if (pr.pierce > 0) { pr.pierce--; continue; }
        dead = true; break;
      }
    }
    if (dead) { removeProjectileAt(i); continue; }
    pr.mesh.position.set(pr.x, pr.y, pr.z);
    pr.mesh.rotation.order = 'YXZ';
    pr.mesh.rotation.y = Math.atan2(pr.vx, pr.vz);
    pr.mesh.rotation.z += dt * (isIce ? 9 : 16);
    if (state !== 'playing') break;
  }
}

function aoeDamage(owner, alt, x, z, radius, baseAmount, opts = {}) {
  let hits = 0;
  for (const t of combatants) {
    if (!t.alive || t.alt !== alt) continue;
    if (opts.excludeId !== undefined && t.id === opts.excludeId) continue;
    if (opts.excludeOwner && owner && t === owner) continue;
    if (dist2d(x, z, t.x, t.z) > radius + t.radius * 0.45) continue;
    // v151 : les poteaux (et tout obstacle plein) coupent aussi les zones : pas de dégâts à travers un fût.
    if (opts.useLos && !hasLineOfSight(alt, x, z, t.x, t.z)) continue;
    hitWithEffects(owner, t, baseAmount, { kind: opts.kind || 'aoe', canCrit: false }); // v240 : les dégâts de zone ne critiquent jamais
    hits++;
    if (opts.poisonStack && owner && owner.alive && t.alive) applyPoison(t, opts.poisonStack, owner, 2.5);
    if (state !== 'playing') break;
  }
  return hits;
}

/* ---------- Brumes de spores, champignons, orbes de gravité ---------- */
function spawnCloudFromSource(owner, x, z, alt, opts = {}) {
  const isC = !!opts.contagion;
  const isUlt = !!opts.ult;
  const power = powerScale(owner);
  const pot = 1 + (owner.up.potencyPct || 0);
  // v148 : rayon de base de la brume du joueur porté à 5,2 m (au lieu de 3,9 m) pour réduire l'écart de victoires avec la Lance ;
  // les brumes des bots gardent 3,9 m.
  const radius = opts.radius ?? (owner.isPlayer ? 5.2 : 3.9) * (1 + (owner.up.areaPct || 0));
  const maxTime = opts.timeLeft ?? (4 + (owner.up.cloudTimeBonus || 0));
  const dpsBase = opts.dps ?? SPELLS.spores.baseDps;
  const y = surfaceY(alt, x, z) + 0.16;
  const g = new THREE.Group(); g.position.set(x, y, z);
  const ringCol = isUlt ? 0xb6ff6b : isC ? 0xd6ff86 : owner.isPlayer ? 0x8fffd0 : 0xffb36b;
  const ring = new THREE.Mesh(GEO.ringUnit, basic(ringCol, { transparent: true, opacity: isUlt ? 0.4 : 0.65, side: THREE.DoubleSide, depthWrite: false }));
  ring.rotation.x = -Math.PI / 2; ring.position.y = 0.03; ring.scale.setScalar(radius); ring.castShadow = false; ring.renderOrder = 2; g.add(ring);
  // Brume en anneau (le centre reste lisible en FPS) et très translucide : on voit l'action à travers.
  const puffMat = (isC ? CLOUD_PUFF_MAT_CONTAGION : CLOUD_PUFF_MAT).clone();
  puffMat.opacity = isUlt ? 0.11 : 0.2;
  const puffs = [];
  const n = qualityFactor().puffs;
  for (let i = 0; i < n; i++) {
    const a = (i / n) * TAU + vrand(0.5), rr = radius * vrand(0.38, 0.72);
    const size = radius * vrand(0.2, 0.32);
    const m = new THREE.Mesh(CLOUD_PUFF_GEO, puffMat);
    m.position.set(Math.cos(a) * rr, vrand(0.28, 0.82), Math.sin(a) * rr);
    m.scale.set(size, size * 0.6, size);
    m.castShadow = false; m.receiveShadow = false; m.renderOrder = 1;
    g.add(m);
    puffs.push({ mesh: m, bx: m.position.x, by: m.position.y, bz: m.position.z, phase: vrand(TAU), size });
  }
  // Quelques spores lumineuses
  const sporeGeo = new THREE.BufferGeometry();
  const spPos = [];
  const sporeN = qualityFactor().spores;
  for (let i = 0; i < sporeN; i++) { const a = vrand(TAU), rr = Math.sqrt(vrand()) * radius * 0.8; spPos.push(Math.cos(a) * rr, vrand(0.25, 1.5), Math.sin(a) * rr); }
  sporeGeo.setAttribute('position', new THREE.Float32BufferAttribute(spPos, 3));
  const spores = new THREE.Points(sporeGeo, new THREE.PointsMaterial({ size: isUlt ? 0.32 : 0.42, map: glowTex, color: isUlt || isC ? 0xd8ff7c : 0xa6ffc2, transparent: true, opacity: isUlt ? 0.45 : 0.8, depthWrite: false, blending: THREE.AdditiveBlending }));
  spores.castShadow = false; g.add(spores);
  // Forêt Toxique : 5 champignons géants poussent autour de la zone.
  const props = [];
  if (opts.giants) {
    for (let i = 0; i < opts.giants.length; i++) {
      const gp = opts.giants[i];
      const gm = makeGiantMushroom(gp.x - x, surfaceY(alt, gp.x, gp.z) - y, gp.z - z, i);
      gm.scale.setScalar(0.05); g.add(gm);
      props.push({ group: gm, phase: vrand(TAU), delay: 0.08 * i });
    }
  }
  cloudsGroup.add(g);
  const mushRank = Math.max(0, owner.up.mushrooms || 0);
  clouds.push({
    owner, ownerId: owner.id, isPlayer: owner.isPlayer, alt, x, z, y, radius, timeLeft: maxTime, maxTime, dps: dpsBase * power * pot, leech: owner.up.leechPct || 0,
    contagion: isC, ult: isUlt, tickT: 0.06, stackT: 0.12, stackInterval: opts.stackInterval || (owner.isPlayer ? 0.45 : 0.55), stackCount: opts.stackCount || 1,
    mushroom: !isC && !isUlt && mushRank > 0, mushRank, mushBase: 10 + 6 * mushRank, mushRadius: 2.3 + 0.3 * mushRank,
    maxMush: 2 + mushRank, mushSpawned: 0, mushT: 0.55, mushInterval: Math.max(0.75, 1.05 - 0.12 * mushRank),
    mesh: g, ring, puffs, spores, phase: vrand(TAU), props, puffMat
  });
  return clouds[clouds.length - 1];
}
function qualityFactor() {
  return MOBILE_Q ? { puffs: 4, spores: 8, motes: 60, stars: 200, shadow: false } : { puffs: 5, spores: 10, motes: 130, stars: 420, shadow: true };
}
/* Forêt Toxique : champignons plus petits et semi-transparents (encore plus quand le joueur est dessous). */
function makeGiantMushroom(lx, ly, lz, idx) {
  const g = new THREE.Group(); g.position.set(lx, ly, lz);
  const stemMat = new THREE.MeshLambertMaterial({ color: 0xf1e2c4, emissive: 0x4a3d2a, emissiveIntensity: 0.2, flatShading: true, transparent: true, opacity: 0.5, depthWrite: false });
  const capColors = [0x7dff8f, 0x9dff6b, 0x5cf2b0, 0xc8ff6e, 0x6df7c8];
  const capC = capColors[idx % capColors.length];
  const capMat = new THREE.MeshLambertMaterial({ color: capC, emissive: capC, emissiveIntensity: 0.28, flatShading: true, side: THREE.DoubleSide, transparent: true, opacity: 0.3, depthWrite: false });
  const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.34, 1.85, 7), stemMat); stem.position.y = 0.925; stem.castShadow = false;
  const cap = new THREE.Mesh(new THREE.SphereGeometry(1.02, 9, 5, 0, TAU, 0, Math.PI / 2), capMat); cap.position.y = 1.8; cap.scale.set(1, 0.82, 1); cap.castShadow = false;
  const rim = new THREE.Mesh(new THREE.TorusGeometry(1.0, 0.075, 5, 18), basic(0xe3ffd0, { transparent: true, opacity: 0.28 })); rim.rotation.x = Math.PI / 2; rim.position.y = 1.8;
  const ring = new THREE.Mesh(GEO.ringUnit, basic(0xc8ff8a, { transparent: true, opacity: 0.34, side: THREE.DoubleSide, depthWrite: false })); ring.rotation.x = -Math.PI / 2; ring.position.y = 0.05; ring.scale.setScalar(1.25);
  const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex, color: 0xb6ff6b, transparent: true, opacity: 0.17, depthWrite: false, blending: THREE.AdditiveBlending })); sp.position.y = 1.95; sp.scale.set(3.4, 2.1, 1);
  for (let i = 0; i < 3; i++) { const a = (i / 3) * TAU + idx; const spot = new THREE.Mesh(new THREE.SphereGeometry(0.15, 6, 4), basic(0xf4ffe4, { transparent: true, opacity: 0.75 })); spot.position.set(Math.cos(a) * 0.52, 2.05, Math.sin(a) * 0.52); spot.scale.y = 0.45; g.add(spot); }
  g.add(stem, cap, rim, ring, sp);
  g.userData = { capMat, stemMat };
  return g;
}

function removeCloudAt(i) {
  const c = clouds[i];
  disposeObject3D(c.mesh);
  if (c.mesh.parent) c.mesh.parent.remove(c.mesh);
  for (let k = mushrooms.length - 1; k >= 0; k--) {
    if (mushrooms[k].cloud === c) { const m = mushrooms[k]; disposeObject3D(m.mesh); if (m.mesh.parent) m.mesh.parent.remove(m.mesh); mushrooms.splice(k, 1); }
  }
  clouds.splice(i, 1);
}
function tickCloudDamage(c, dt) {
  if (!c.owner) return;
  for (const t of combatants) {
    if (!t.alive || t === c.owner || t.alt !== c.alt) continue;
    if (dist2d(c.x, c.z, t.x, t.z) > c.radius + t.radius * 0.35) continue;
    // v148 : les brumes du joueur ralentissent de 30 % (les brumes des bots restent à 15 %, comme la Pluie d’Obsidienne).
    slowEntity(t, 0.45, c.isPlayer ? 0.70 : 0.85);
    const kind = c.ult ? 'toxiccloud' : 'cloud';
          trackDamage(kind, applyDamage(t, c.dps * dt * damageMultFor(c.owner, kind, t), c.owner, { kind }), c.owner);
    if (state !== 'playing') return;
  }
}

function updateClouds(dt) {
  for (let i = clouds.length - 1; i >= 0; i--) {
    const c = clouds[i];
    c.mesh.visible = !altAbovePlayer(c.alt); // v266 : brume d'un étage caché masquée
    c.timeLeft -= dt;
    const elapsed = c.maxTime - c.timeLeft;
    const fade = clamp(Math.min(elapsed * 4.5, c.timeLeft * 2.2 + 0.1), 0.05, 1);
    c.ring.scale.setScalar(c.radius * (0.9 + 0.06 * Math.sin(gameTime * 2.6 + c.phase)) * fade);
    c.ring.rotation.z += dt * 0.5;
    c.spores.rotation.y += dt * 0.35;
    const inside = player && player.alive && player.alt === c.alt && dist2d(player.x, player.z, c.x, c.z) < c.radius + 0.4;
    if (c.puffMat) c.puffMat.opacity = lerp(c.puffMat.opacity, inside ? (c.ult ? 0.03 : 0.07) : (c.ult ? 0.11 : 0.2), Math.min(1, dt * 6));
    for (const pf of c.puffs) {
      pf.mesh.position.x = pf.bx + Math.sin(gameTime * 0.9 + pf.phase) * 0.24;
      pf.mesh.position.y = pf.by + Math.sin(gameTime * 1.35 + pf.phase) * 0.16;
      pf.mesh.position.z = pf.bz + Math.cos(gameTime * 0.8 + pf.phase) * 0.24;
      pf.mesh.scale.setScalar(pf.size * fade); pf.mesh.scale.y *= 0.6;
      pf.mesh.rotation.y += dt * 0.25;
    }
    if (c.props && c.props.length) {
      const end = c.timeLeft < 0.5 ? Math.max(0.05, c.timeLeft / 0.5) : 1;
      for (const p of c.props) {
        const grow = clamp((elapsed - p.delay) / 0.5, 0, 1);
        const wx = c.x + p.group.position.x, wz = c.z + p.group.position.z;
        const under = player && player.alive && player.alt === c.alt && dist2d(player.x, player.z, wx, wz) < 2.5;
        const ud = p.group.userData;
        if (ud.capMat) ud.capMat.opacity = lerp(ud.capMat.opacity, under ? 0.05 : 0.3, Math.min(1, dt * 7));
        if (ud.stemMat) ud.stemMat.opacity = lerp(ud.stemMat.opacity, under ? 0.09 : 0.5, Math.min(1, dt * 7));
        const shrink = under ? 0.55 : 0.86;
        p.group.scale.setScalar(Math.max(0.05, easeOut(grow) * end * shrink * (1 + 0.025 * Math.sin(gameTime * 2.4 + p.phase))));
      }
    }
    c.tickT -= dt;
    while (c.tickT <= 0) { c.tickT += 0.25; tickCloudDamage(c, 0.25); if (state !== 'playing') break; }
    if (state !== 'playing') return;
    c.stackT -= dt;
    if (c.stackT <= 0) {
      c.stackT += c.stackInterval || 0.55;
      for (const t of combatants) {
        if (!t.alive || t === c.owner || t.alt !== c.alt) continue;
        if (dist2d(c.x, c.z, t.x, t.z) <= c.radius + t.radius * 0.35) applyPoison(t, c.stackCount || 1, c.owner, 2.7);
      }
    }
    if (c.mushroom) {
      c.mushT -= dt;
      if (c.mushT <= 0 && c.mushSpawned < c.maxMush && mushrooms.length < 36) {
        c.mushT += c.mushInterval || 0.9; c.mushSpawned++;
        spawnMushroom(c);
      }
    }
    if (c.timeLeft <= 0) removeCloudAt(i);
  }
}

function spawnMushroom(cloud) {
  if (!cloud.owner) return;
  const a = rand(TAU), rr = Math.sqrt(grandom()) * cloud.radius * 0.72;
  const pt = clampToWalkablePoint(cloud.alt, cloud.x + Math.cos(a) * rr, cloud.z + Math.sin(a) * rr, 0);
  const gy = surfaceY(cloud.alt, pt.x, pt.z);
  const g = new THREE.Group(); g.position.set(pt.x, gy + 0.08, pt.z);
  const stem = new THREE.Mesh(MUSH_STEM_GEO, mat(0xf3e4c8)); stem.position.y = 0.25; stem.castShadow = false;
  const capM = new THREE.MeshLambertMaterial({ color: 0xff806f, emissive: 0x9c3325, emissiveIntensity: 0.45, flatShading: true, side: THREE.DoubleSide });
  const cap = new THREE.Mesh(MUSH_CAP_GEO, capM); cap.position.y = 0.48; cap.scale.set(1.3, 0.95, 1.3); cap.castShadow = false;
  const ring = new THREE.Mesh(GEO.ringUnit, basic(0xc8ff8a, { transparent: true, opacity: 0.6, side: THREE.DoubleSide, depthWrite: false })); ring.rotation.x = -Math.PI / 2; ring.position.y = 0.04; ring.scale.setScalar(1.7);
  const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex, color: 0xffa88a, transparent: true, opacity: 0.35, depthWrite: false, blending: THREE.AdditiveBlending })); sp.position.y = 0.55; sp.scale.set(1.8, 1.8, 1);
  g.add(stem, cap, ring, sp); g.scale.setScalar(0.05); mushroomsGroup.add(g);
  mushrooms.push({ owner: cloud.owner, cloud, alt: cloud.alt, x: pt.x, z: pt.z, y: gy + 0.16, growT: 0.7, maxGrow: 0.7, armed: false, radius: cloud.mushRadius || 2.6, triggerR: 1.7, dmgBase: cloud.mushBase || 16, mesh: g, capM, ring, sp, phase: vrand(TAU) });
}

/* Champignons explosifs : ils poussent, restent armés dans la brume et explosent quand un ennemi passe dessus. */
function updateMushrooms(dt) {
  for (let i = mushrooms.length - 1; i >= 0; i--) {
    const m = mushrooms[i];
    m.mesh.visible = !altAbovePlayer(m.alt); // v266 : champignon d'un étage caché masqué
    if (m.growT > 0) {
      m.growT = Math.max(0, m.growT - dt);
      const t = clamp(1 - m.growT / m.maxGrow, 0, 1);
      m.mesh.scale.setScalar(Math.max(0.05, easeOut(t) * (1 + 0.06 * Math.sin(t * 22))));
      if (m.growT <= 0) m.armed = true;
      continue;
    }
    if (!m.armed) continue;
    m.ring.scale.setScalar(1.55 + 0.16 * Math.sin(gameTime * 5 + m.phase));
    m.sp.material.opacity = 0.3 + 0.15 * Math.sin(gameTime * 6 + m.phase);
    let boom = null;
    for (const t of combatants) {
      if (!t.alive || t === m.owner || t.alt !== m.alt) continue;
      if (dist2d(m.x, m.z, t.x, t.z) <= m.triggerR + t.radius * 0.3) { boom = t; break; }
    }
    if (!boom) continue;
    disposeObject3D(m.mesh);
    if (m.mesh.parent) m.mesh.parent.remove(m.mesh);
    mushrooms.splice(i, 1);
    const owner = m.owner;
    spawnRing(m.x, m.y + 0.12, m.z, 0xbcff78, 0.4, m.radius, 0.36, { opacity: 0.9 });
    spawnRing(m.x, m.y + 0.9, m.z, 0xffb08a, 0.3, m.radius * 0.7, 0.28, { opacity: 0.7, additive: true });
    if (!owner) continue;
    for (const target of combatants) {
      if (!target.alive || target.alt !== m.alt || target === owner) continue;
      if (dist2d(m.x, m.z, target.x, target.z) > m.radius + target.radius * 0.45) continue;
      hitWithEffects(owner, target, m.dmgBase * powerScale(owner), { kind: 'mushroom' });
      if (target.alive && owner.alive) applyPoison(target, 2, owner, 3.0);
      if (state !== 'playing') return;
    }
  }
}

const ORB_CORE_GEO = new THREE.IcosahedronGeometry(0.46, 1);
const ORB_SHELL_GEO = new THREE.IcosahedronGeometry(0.78, 1);
markShared(ORB_CORE_GEO, ORB_SHELL_GEO);
function spawnGravityOrb(owner, x, z, alt, opts = {}) {
  // v148 : rayon de base de l'orbe du joueur porté à 5,8 m (au lieu de 4,6 m) ; celui des bots garde 4,6 m.
  const radius = opts.radius ?? (owner.isPlayer ? 5.8 : 4.6) * (1 + (owner.up.widePct || 0));
  // Équilibrage : l'orbe du joueur inflige 42 dégâts de base (SPELLS.gravity.baseDamage) ; celui des bots garde 38.
  const damage = opts.damage ?? (owner.isPlayer ? SPELLS.gravity.baseDamage : 38) * powerScale(owner) * (1 + (owner.up.twinDmgPct || 0)) * (1 + (owner.up.critMassPct || 0));
  // v148 : l'orbe du joueur implose au bout de 1,6 s (au lieu de 2 s) pour réduire l'écart de victoires avec la Lance ;
  // celui des bots garde 2 s.
  const timeLeft = opts.timeLeft ?? (owner.isPlayer ? 1.6 : 2.0);
  const y = surfaceY(alt, x, z) + (opts.ult ? 1.7 : 1.3);
  const color = owner.isPlayer ? (opts.ult ? 0xb08cff : 0x7ee9ff) : 0xff7d9a;
  const g = new THREE.Group(); g.position.set(x, y, z);
  const core = new THREE.Mesh(ORB_CORE_GEO, mat(color, { emissive: color, emissiveIntensity: 0.8 })); core.castShadow = false;
  const shell = new THREE.Mesh(ORB_SHELL_GEO, basic(0xffffff, { wireframe: true, transparent: true, opacity: 0.5 })); shell.castShadow = false;
  const glow = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex, color, transparent: true, opacity: 0.55, depthWrite: false, blending: THREE.AdditiveBlending })); glow.scale.set(3.6, 3.6, 1);
  const ring = new THREE.Mesh(GEO.ringUnit, basic(color, { transparent: true, opacity: 0.5, side: THREE.DoubleSide, depthWrite: false, blending: THREE.AdditiveBlending }));
  ring.rotation.x = -Math.PI / 2; ring.position.y = -((opts.ult ? 1.7 : 1.3)) + 0.12; ring.scale.setScalar(radius); ring.castShadow = false;
  if (opts.ult) {
    core.scale.setScalar(1.7); shell.scale.setScalar(2.1); glow.scale.set(8.5, 8.5, 1);
    const ring2 = new THREE.Mesh(new THREE.TorusGeometry(1.5, 0.11, 6, 36), basic(0xe0d2ff, { transparent: true, opacity: 0.65, blending: THREE.AdditiveBlending })); ring2.rotation.x = Math.PI / 2; g.add(ring2);
  }
  g.add(core, shell, glow, ring); orbsGroup.add(g);
  orbs.push({
    owner, ownerId: owner.id, isPlayer: owner.isPlayer, alt, x, z, y, radius, implodeRadius: opts.implodeRadius ?? radius, timeLeft, maxTime: timeLeft, damage,
    repulsePct: owner.up.repulsePct || 0, repulse: (owner.up.repulse || 0) > 0,
    // v148 : attraction de l'orbe du joueur renforcée à 12,0 (au lieu de 5,7) pour dépasser la vitesse des bots ; celle des bots garde 5,7.
    magnet: opts.magnet ?? (owner.isPlayer ? owner.up.orbMagnet || 0 : 0), pull: opts.pull ?? (owner.isPlayer ? 12.0 : 5.7), ult: !!opts.ult,
    mesh: g, core, shell, ring, color, phase: vrand(TAU)
  });
}

function implodeOrb(i) {
  const o = orbs[i];
  disposeObject3D(o.mesh);
  if (o.mesh.parent) o.mesh.parent.remove(o.mesh);
  orbs.splice(i, 1);
  const owner = o.owner;
  const gy = surfaceY(o.alt, o.x, o.z);
  const rr = o.implodeRadius || o.radius;
  spawnRing(o.x, o.y, o.z, o.color, 0.45, rr * 1.08, o.ult ? 0.65 : 0.46, { opacity: 0.9 });
  spawnRing(o.x, gy + 0.14, o.z, o.color, 0.3, rr, o.ult ? 0.8 : 0.58, { opacity: 0.55 });
  if (o.ult) {
    spawnRing(o.x, gy + 0.2, o.z, 0xe6dcff, 0.6, rr * 1.2, 0.75, { opacity: 0.8, additive: true });
    if (owner && owner.isPlayer) { flashScreen('violet'); cameraShake = Math.min(1, cameraShake + 0.6); }
  }
  for (const t of combatants) {
    if (!t.alive || t.alt !== o.alt || t === owner) continue;
    if (dist2d(o.x, o.z, t.x, t.z) > rr + t.radius * 0.5) continue;
    const nearWall = o.repulse && pointNearBoundary(t.alt, t, 2.2);
    let dmg = o.damage; if (nearWall) dmg *= 1 + o.repulsePct;
    hitWithEffects(owner, t, dmg, { kind: o.ult ? 'aether' : 'gravity' });
    // Équilibrage : l'implosion de l'orbe du joueur ralentit les ennemis touchés de 35 % pendant 1,6 s.
    if (t.alive && o.isPlayer && !o.ult) slowEntity(t, 1.6, 0.65);
    if (t.alive && o.repulse && owner && (owner.isPlayer || t.isPlayer)) {
      // Le joueur peut projeter les ennemis dans les murs / hors d'altitude ; les bots repoussent le joueur,
      // mais ne se projettent pas entre eux d'un étage à l'autre.
      const dx = t.x - o.x, dz = t.z - o.z, d = Math.hypot(dx, dz) || 1;
      const push = 6.5 + (nearWall ? 3.2 : 0);
      moveEntity(t, (dx / d) * push, (dz / d) * push, 0.016);
    }
    if (state !== 'playing') return;
  }
}

function updateOrbs(dt) {
  for (let i = orbs.length - 1; i >= 0; i--) {
    const o = orbs[i];
    o.mesh.visible = !altAbovePlayer(o.alt); // v266 : orbe d'un étage caché masqué
    o.timeLeft -= dt;
    o.core.rotation.x += dt * 3.2; o.core.rotation.z += dt * 2.1; o.shell.rotation.y -= dt * 1.6; o.shell.rotation.x += dt * 0.9;
    o.ring.scale.setScalar(o.radius * (1 + 0.07 * Math.sin(gameTime * 7 + o.phase)));
    const maxPull = o.pull || 5.7;
    for (const t of combatants) {
      if (!t.alive || t === o.owner || t.alt !== o.alt) continue;
      const dx = o.x - t.x, dz = o.z - t.z, d = Math.hypot(dx, dz);
      if (d > o.radius + t.radius * 0.3 || d < 0.05) continue;
      const strength = maxPull * (0.36 + 0.64 * clamp(d / o.radius, 0, 1));
      moveEntity(t, (dx / d) * strength * dt, (dz / d) * strength * dt, dt);
      if (state !== 'playing') return;
    }
    if (o.magnet > 0 && o.owner && o.owner.alive) {
      const mr = o.magnet;
      for (const p of pickups) {
        if (p.alt !== o.alt) continue;
        if (dist2d(p.x, p.z, o.x, o.z) > mr) continue;
        const dx = o.owner.x - p.x, dz = o.owner.z - p.z, d = Math.hypot(dx, dz);
        if (d > 0.2) { const step = Math.min(d, 19 * dt); p.x += (dx / d) * step; p.z += (dz / d) * step; }
      }
    }
    if (o.timeLeft <= 0) { implodeOrb(i); if (state !== 'playing') return; }
  }
}

function updateSatellites(dt) {
  for (const e of combatants) {
    const meshes = e.satMeshes || [];
    const count = meshes.length;
    if (!count) continue;
    const baseA = gameTime * 2.15 + e.id * 0.7;
    for (const s of meshes) {
      const g = s.group;
      g.visible = e.alive && !altAbovePlayer(e.alt); // v266 : satellites d'un personnage caché masqués
      if (!e.alive) continue;
      const a = baseA + (s.idx / count) * TAU;
      const x = e.x + Math.cos(a) * 2.35, z = e.z + Math.sin(a) * 2.35, y = e.y + 1.25 + Math.sin(gameTime * 3 + s.idx * 1.7) * 0.24;
      g.position.set(x, y, z);
      g.userData.core.rotation.y += dt * 4; g.userData.halo.rotation.z += dt * 2.4;
      if (tut.active && !e.isPlayer) continue;
      for (const t of combatants) {
        if (!t.alive || t === e || t.alt !== e.alt) continue;
        if (dist2d(x, z, t.x, t.z) > 1.15) continue;
        const last = e.satHits.get(t.id) ?? -99;
        if (gameTime - last < 0.7) continue;
        e.satHits.set(t.id, gameTime);
        hitWithEffects(e, t, (e.up.satDmg || 9) * powerScale(e), { kind: 'satellite' });
        spawnRing(t.x, t.y + 1.15, t.z, SPELLS[e.spell].accent, 0.2, 0.95, 0.22, { opacity: 0.8, additive: true });
        if (state !== 'playing') return;
      }
    }
  }
}

/* =====================================================================
   11b. ULTIMES (niveau 9) — automatiques dès que la recharge est prête
   ===================================================================== */
function scheduleUlt(delay, fn) { ultTimers.push({ t: delay, fn }); }
function updateUltTimers(dt) {
  if (!ultTimers.length) return;
  for (const it of ultTimers) it.t -= dt;
  let ran = 0;
  while (ran < 40) {
    let idx = -1;
    for (let i = 0; i < ultTimers.length; i++) if (ultTimers[i].t <= 0) { idx = i; break; }
    if (idx < 0) break;
    const it = ultTimers.splice(idx, 1)[0];
    it.fn(); ran++;
    if (state !== 'playing') return;
  }
}
function updateBeams(dt) {
  for (let i = beams.length - 1; i >= 0; i--) {
    const b = beams[i];
    b.mesh.visible = !altAbovePlayer(b.alt); // v266 : rayon d'un étage caché masqué
    b.life -= dt;
    const k = clamp(b.life / b.maxLife, 0, 1);
    if (b.core) b.core.material.opacity = (b.outer ? 0.95 : 0.62) * k;
    if (b.outer) b.outer.material.opacity = 0.45 * k;
    if (b.tip) b.tip.material.opacity = 0.9 * k;
    if (b.life <= 0) { disposeObject3D(b.mesh); if (b.mesh.parent) b.mesh.parent.remove(b.mesh); beams.splice(i, 1); }
  }
}

/* Pluie d’Obsidienne : 12 lances tombent sur le groupe d’ennemis le plus proche (ou la zone visée). */
/* Zones d'avertissement au sol : anneaux qui se remplissent avant chaque chute de lance. */
const TELE_CIRCLE_GEO = markShared(new THREE.CircleGeometry(1, 24));
const TELE_RING_GEO = markShared(new THREE.RingGeometry(0.84, 1, 26));
const TELE_INNER_MAT = sharedBasicMat(0xffffff, { transparent: true, opacity: 0.6, side: THREE.DoubleSide, depthWrite: false });
/* Refonte session 1 : télégraphe au sol (0,8 s) avant toute zone de dégâts ; aucun ralentissement caché.
   onDone est appelé quand le délai est écoulé. */
function spawnTelegraph(x, z, alt, radius, dur, color, owner = null, onDone = null, kind = null) {
  const gy = surfaceY(alt, x, z) + 0.07;
  const g = new THREE.Group(); g.position.set(x, gy, z);
  const disc = new THREE.Mesh(TELE_CIRCLE_GEO, basic(color, { transparent: true, opacity: 0.22, side: THREE.DoubleSide, depthWrite: false }));
  disc.rotation.x = -Math.PI / 2; disc.scale.setScalar(radius); g.add(disc);
  const ring = new THREE.Mesh(TELE_RING_GEO, basic(color, { transparent: true, opacity: 0.95, side: THREE.DoubleSide, depthWrite: false }));
  ring.rotation.x = -Math.PI / 2; ring.position.y = 0.02; ring.scale.setScalar(radius); g.add(ring);
  // v253 : liseré blanc extérieur + colonne lumineuse au centre : la zone d'arrivée du sort se voit de loin.
  const outer = new THREE.Mesh(TELE_RING_GEO, basic(0xffffff, { transparent: true, opacity: 0.55, side: THREE.DoubleSide, depthWrite: false }));
  outer.rotation.x = -Math.PI / 2; outer.position.y = 0.015; outer.scale.setScalar(radius * 1.12); g.add(outer);
  const beacon = new THREE.Mesh(new THREE.CylinderGeometry(Math.max(0.18, radius * 0.07), Math.max(0.32, radius * 0.13), 6.5, 10, 1, true), basic(color, { transparent: true, opacity: 0.2, side: THREE.DoubleSide, depthWrite: false, blending: THREE.AdditiveBlending }));
  beacon.position.y = 3.25; g.add(beacon);
  const inner = new THREE.Mesh(GEO.ringUnit, basic(color, { transparent: true, opacity: 0.42, side: THREE.DoubleSide, depthWrite: false }));
  inner.rotation.x = -Math.PI / 2; inner.position.y = 0.03; inner.scale.setScalar(radius * 0.2); g.add(inner);
  fxGroup.add(g);
  // Vague 243, Source Bouillante : fissures orange au sol + jets de vapeur d'avertissement pendant le télégraphe.
  let cracksMat = null; const steams = [];
  if (kind === 'geyser') {
    cracksMat = new THREE.MeshBasicMaterial({ color: 0xff8a3a, transparent: true, opacity: 0.9, depthWrite: false, side: THREE.DoubleSide });
    for (let i = 0; i < 7; i++) {
      const a = i / 7 * TAU + 0.3, len = radius * (0.72 + (i % 3) * 0.12);
      for (let s = 0; s < 3; s++) {
        const bar = new THREE.Mesh(GEO.box, cracksMat), d0 = len * (0.2 + s * 0.3), off = (s % 2 ? 1 : -1) * 0.2;
        bar.position.set(Math.cos(a) * d0 - Math.sin(a) * off, 0.035 + s * 0.002, Math.sin(a) * d0 + Math.cos(a) * off);
        bar.scale.set(0.12 + (s === 0 ? 0.05 : 0), 0.02, len * 0.36); bar.rotation.y = Math.PI / 2 - a + (s - 1) * 0.5;
        g.add(bar);
      }
    }
    for (let i = 0; i < 6; i++) {
      const a = i / 6 * TAU + 0.15, rr = radius * (0.28 + (i % 3) * 0.22);
      const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex, color: 0xe8f1f6, transparent: true, opacity: 0.4, depthWrite: false }));
      sp.position.set(Math.cos(a) * rr, 0.3, Math.sin(a) * rr); sp.scale.set(0.7, 0.9, 1); g.add(sp);
      steams.push({ sp, bx: Math.cos(a) * rr, bz: Math.sin(a) * rr, ph: i / 6 });
    }
  }
  telegraphs.push({ t: 0, dur, mesh: g, ring, inner, disc, outer, beacon, phase: vrand(TAU), alt, x, z, radius, owner, onDone, color, kind, cracksMat, steams });
}
function updateTelegraphs(dt) {
  for (let i = telegraphs.length - 1; i >= 0; i--) {
    const tg = telegraphs[i]; tg.t += dt;
    tg.mesh.visible = !altAbovePlayer(tg.alt); // v266 : télégraphe d'un étage caché masqué
    const u = clamp(tg.t / tg.dur, 0, 1);
    tg.inner.scale.setScalar(tg.radius * (0.2 + 0.8 * u + 0.03 * Math.sin(gameTime * 16 + tg.phase)));
    tg.disc.material.opacity = 0.18 + 0.22 * u + 0.03 * Math.sin(gameTime * 18 + tg.phase);
    tg.ring.material.opacity = 0.6 + 0.4 * Math.abs(Math.sin(gameTime * 12 + tg.phase));
    if (tg.outer) tg.outer.material.opacity = 0.4 + 0.3 * Math.abs(Math.sin(gameTime * 6 + tg.phase));
    if (tg.beacon) tg.beacon.material.opacity = 0.14 + 0.16 * u;
    if (tg.kind === 'geyser') {
      if (tg.cracksMat) tg.cracksMat.opacity = 0.55 + 0.45 * Math.abs(Math.sin(gameTime * 14 + tg.phase));
      for (let k = 0; k < tg.steams.length; k++) {
        const st = tg.steams[k], cyc = ((tg.t * 1.5 + st.ph) % 1);
        st.sp.position.set(st.bx, 0.25 + cyc * 2.9, st.bz); st.sp.scale.set(0.55 + cyc * 0.9, 0.7 + cyc * 1.3, 1);
        st.sp.material.opacity = 0.48 * Math.sin(cyc * Math.PI) * Math.min(1, tg.t / 0.12);
      }
    }
    if (tg.t >= tg.dur) {
      const cb = tg.onDone;
      disposeObject3D(tg.mesh); if (tg.mesh.parent) tg.mesh.parent.remove(tg.mesh);
      telegraphs.splice(i, 1);
      if (cb) cb();
      if (state !== 'playing') break;
    }
  }
}

/* v253 : traînée lumineuse de trajectoire au moment du lancer (lanceur → cible, flèche dans le sens du sort).
   S'ajoute au guide de visée (avant) et au télégraphe/zone d'effet (après) pour que chaque sort soit lisible. */
const LANE_ARROW_GEO = markShared((() => { const t = new THREE.BufferGeometry(); t.setAttribute('position', new THREE.Float32BufferAttribute([-0.8, 0, 0, 0.8, 0, 0, 0, 1.5, 0], 3)); t.computeVertexNormals(); return t; })());
const LANE_STRIP_GEO = markShared(new THREE.PlaneGeometry(1, 1));
const LANE_RING_GEO = markShared(new THREE.RingGeometry(0.88, 1, 40));
const LANE_DISC_GEO = markShared(new THREE.CircleGeometry(1, 36));
const LANE_START_GEO = markShared(new THREE.RingGeometry(0.82, 1, 32));
function spawnSpellLane(caster, tx, tz, alt, color, o = {}) {
  if (!caster || !caster.isPlayer) return null;
  const sx = caster.x, sz = caster.z, mode = o.mode || 'zone';
  let ex = tx, ez = tz;
  if (mode !== 'zone') {
    const dl = Math.hypot(tx - sx, tz - sz) || 1, len0 = o.len || 10;
    ex = sx + (tx - sx) / dl * len0; ez = sz + (tz - sz) / dl * len0;
  }
  const dx = ex - sx, dz = ez - sz, len = Math.hypot(dx, dz);
  if (len < 0.6) return null;
  const gy = surfaceY(alt, sx, sz) + 0.17, ang = Math.atan2(dx, dz), ux = dx / len, uz = dz / len;
  const g = new THREE.Group(); g.name = 'spell-lane';
  const mats = [];
  const mk = (op) => { const m = new THREE.MeshBasicMaterial({ color, transparent: true, opacity: op, depthWrite: false, depthTest: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, toneMapped: false }); m.userData.baseOp = op; mats.push(m); return m; };
  const width = o.width || (mode === 'zone' ? 0.85 : 1.5);
  const strip = new THREE.Mesh(LANE_STRIP_GEO, mk(0.42));
  strip.rotation.order = 'YXZ'; strip.rotation.y = ang; strip.rotation.x = Math.PI / 2;
  strip.position.set((sx + ex) / 2, gy, (sz + ez) / 2); strip.scale.set(width, len, 1); strip.renderOrder = 11; g.add(strip);
  if (mode === 'cone' || mode === 'corridor' || mode === 'dash') {
    const px = Math.cos(ang), pz = -Math.sin(ang);
    for (const sgn of [-1, 1]) {
      const rail = new THREE.Mesh(LANE_STRIP_GEO, mk(0.9));
      rail.rotation.order = 'YXZ'; rail.rotation.y = ang; rail.rotation.x = Math.PI / 2;
      rail.position.set((sx + ex) / 2 + px * sgn * width * 0.5, gy + 0.02, (sz + ez) / 2 + pz * sgn * width * 0.5);
      rail.scale.set(0.09, len, 1); rail.renderOrder = 12; g.add(rail);
    }
  }
  const path = [{ x: sx, z: sz }, { x: ex, z: ez }];
  if (mode === 'zone' && o.radius) {
    const tgy = surfaceY(alt, ex, ez) + 0.17;
    const ring = new THREE.Mesh(LANE_RING_GEO, mk(0.95)); ring.rotation.x = -Math.PI / 2; ring.position.set(ex, tgy + 0.03, ez); ring.scale.setScalar(o.radius); ring.renderOrder = 13; g.add(ring);
    const fill = new THREE.Mesh(LANE_DISC_GEO, mk(0.18)); fill.rotation.x = -Math.PI / 2; fill.position.set(ex, tgy + 0.01, ez); fill.scale.setScalar(o.radius); fill.renderOrder = 12; g.add(fill);
    if (o.travel && o.travel.len > 0.5) {
      const tdx = o.travel.ux, tdz = o.travel.uz, tl = o.travel.len, tang = Math.atan2(tdx, tdz);
      const tStrip = new THREE.Mesh(LANE_STRIP_GEO, mk(0.34));
      tStrip.rotation.order = 'YXZ'; tStrip.rotation.y = tang; tStrip.rotation.x = Math.PI / 2;
      tStrip.position.set(ex + tdx * tl / 2, tgy + 0.015, ez + tdz * tl / 2); tStrip.scale.set((o.radius || 2) * 1.3, tl, 1); tStrip.renderOrder = 11; g.add(tStrip);
      const tHead = new THREE.Mesh(LANE_ARROW_GEO, mk(0.88)); tHead.rotation.order = 'YXZ'; tHead.rotation.y = tang; tHead.rotation.x = Math.PI / 2;
      tHead.position.set(ex + tdx * tl - tdx * 0.6, tgy + 0.04, ez + tdz * tl - tdz * 0.6); tHead.scale.setScalar(1.3); tHead.renderOrder = 13; g.add(tHead);
      path.push({ x: ex + tdx * tl, z: ez + tdz * tl });
    }
  }
  const head = new THREE.Mesh(LANE_ARROW_GEO, mk(0.95)); head.rotation.order = 'YXZ'; head.rotation.y = ang; head.rotation.x = Math.PI / 2;
  head.position.set(ex - ux * 0.62, gy + 0.04, ez - uz * 0.62); head.scale.setScalar(mode === 'zone' ? 1.0 : 1.25); head.renderOrder = 14; g.add(head);
  const oR = new THREE.Mesh(LANE_START_GEO, mk(0.85)); oR.rotation.x = -Math.PI / 2; oR.position.set(sx, gy + 0.01, sz); oR.scale.setScalar(1.15); oR.renderOrder = 13; g.add(oR);
  const chevrons = [];
  for (let i = 0; i < 4; i++) {
    const cm = new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.9, depthWrite: false, depthTest: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, toneMapped: false });
    const c = new THREE.Mesh(LANE_ARROW_GEO, cm); c.rotation.order = 'YXZ'; c.rotation.x = Math.PI / 2; c.scale.setScalar(0.72); c.renderOrder = 14; c.visible = false; g.add(c);
    chevrons.push({ mesh: c });
  }
  zonesGroup.add(g);
  zones.push({ kind: 'lane', t: 0, dur: o.dur || 0.95, group: g, mats, chevrons, path, gy });
  return { len: +len.toFixed(2), mode, target: { x: +ex.toFixed(2), z: +ez.toFixed(2) } };
}

/* ---------- Explosion de la Boule explosive ---------- */
function bombExplode(caster, x, z, alt, radius, dmg, power, comboKey = 'ff') {
  if (!caster) return;
  const gy = surfaceY(alt, x, z);
  aoeDamage(caster, alt, x, z, radius, dmg, { kind: comboKey === 'fff' ? 'explosion' : 'feu', ignite: true, excludeOwner: true, useLos: true });
  spawnRing(x, gy + 0.13, z, 0xff6a1e, 0.5, radius * 1.18, 0.5, { opacity: 0.95 });
  spawnRing(x, gy + 0.22, z, 0xffd08a, radius * 0.6, 0.6, 0.36, { opacity: 0.9 });
  addBurst(x, gy + 1.0, z, 0xff7a22, radius * 0.55, radius * 1.35, 0.5, 0.86, true);
  addBurst(x, gy + 0.8, z, 0xff8a2a, radius * 0.7, radius * 1.7, 0.46, 0.9);
  addBurst(x, gy + 2.1, z, 0xffb066, radius * 0.45, radius * 1.25, 0.55, 0.8);
  addBurst(x, gy + 1.2, z, 0xfff0c8, radius * 0.3, radius * 0.9, 0.3, 0.9);
  // Cœur de Fournaise : colonne de feu et souffle rouge, lisibles de loin.
  if (comboKey === 'fff') {
    spawnRing(x, gy + 0.3, z, 0xff4a1f, radius * 0.95, 0.7, 0.55, { opacity: 0.95 });
    addBurst(x, gy + 3.4, z, 0xff5a1f, radius * 0.55, radius * 1.55, 0.75, 0.9);
    addBurst(x, gy + 5.4, z, 0xffb066, radius * 0.4, radius * 1.15, 0.85, 0.82);
    addBurst(x, gy + 7.0, z, 0xffe2b0, radius * 0.25, radius * 0.65, 0.9, 0.7);
    // Vague 243 : anneau de flammes au sol + braises projetées + sol noirci quelques secondes.
    spawnFireRing(x, alt, z, radius);
    const scorchMat = new THREE.MeshBasicMaterial({ color: 0x150b07, transparent: true, opacity: 0.42, depthWrite: false });
    const sc = new THREE.Mesh(ACTOR_GEO.decalDisc, scorchMat); sc.rotation.x = -Math.PI / 2; sc.rotation.z = vrand(TAU); sc.position.set(x, gy + 0.06, z); sc.scale.setScalar(radius * 0.9); zonesGroup.add(sc);
    zones.push({ kind: 'fx', mesh: sc, t: 0, dur: 4.2, fromR: radius * 0.88, toR: radius * 0.96, op: 0.42 });
  }
  if (player && player.alt === alt) {
    const d = dist2d(player.x, player.z, x, z);
    if (d < 22) { cameraShake = Math.min(1, cameraShake + 0.35 * (1 - d / 22)); if (d < 13) sfx('explosion', { minGap: 90 }); }
  } else if (caster.isPlayer) sfx('explosion', { minGap: 90 });
}

/* ---------- Nuage de Vapeur brûlante ---------- */
function createSteamCloud(owner, x, z, alt, radius, power, echo) {
  const gy = surfaceY(alt, x, z);
  const g = new THREE.Group(); g.position.set(x, gy, z);
  const domeMat = basic(COMBOS.fe.color, { transparent: true, opacity: 0.3, depthWrite: false, side: THREE.DoubleSide });
  const dome = new THREE.Mesh(FX_DOME_GEO, domeMat); dome.scale.set(radius, radius * 0.55, radius); dome.position.y = 0.05; g.add(dome);
  // v253 : bordure nette de la zone (double anneau blanc/coloré) pour voir exactement où la vapeur attaque.
  const ring = new THREE.Mesh(GEO.ringUnit, basic(0xffffff, { transparent: true, opacity: 0.85, side: THREE.DoubleSide, depthWrite: false })); ring.rotation.x = -Math.PI / 2; ring.position.y = 0.09; ring.scale.setScalar(radius); g.add(ring);
  const ring2 = new THREE.Mesh(GEO.ringUnit, basic(COMBOS.fe.color, { transparent: true, opacity: 0.8, side: THREE.DoubleSide, depthWrite: false })); ring2.rotation.x = -Math.PI / 2; ring2.position.y = 0.1; ring2.scale.setScalar(radius * 0.62); g.add(ring2);
  const puffs = [];
  for (let i = 0; i < 6; i++) {
    const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex, color: i % 2 ? 0xffffff : 0xdfeaf0, transparent: true, opacity: 0.46, depthWrite: false }));
    const a = i / 6 * TAU, rr = radius * 0.55;
    sp.position.set(Math.cos(a) * rr, 0.75 + (i % 3) * 0.45, Math.sin(a) * rr); sp.scale.set(radius * 1.1, radius * 0.9, 1); g.add(sp); puffs.push(sp);
  }
  zonesGroup.add(g);
  const brouillard = !!(owner.pw && owner.pw.brouillard);
  const dur = (COMBOS.fe.zoneT + (brouillard ? 1.0 : 0) + (power ? 0.6 : 0)) * (echo ? 0.85 : 1);
  zones.push({ kind: 'steam', owner, alt, x, z, r: radius, t: 0, dur, tickT: 0.12, blindT: 0, blindDur: COMBOS.fe.blind + (brouillard ? 0.6 : 0) + (power ? 0.3 : 0), slow: brouillard, power, echo, mesh: g, domeMat, ring, ring2, puffs });
}

/* ---------- Tornade de feu ---------- */
function createTornado(owner, x, z, alt, ux, uz, radius, power, echo, opts = {}) {
  const gy = surfaceY(alt, x, z);
  const g = new THREE.Group(); g.position.set(x, gy, z);
  const col = COMBOS.fv.color;
  const cone = new THREE.Mesh(FX_CONE_GEO, basic(col, { transparent: true, opacity: 0.62, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending }));
  cone.scale.set(radius * 0.85, 3.4, radius * 0.85); cone.position.y = 1.7; g.add(cone);
  const core = new THREE.Mesh(FX_CONE_GEO, basic(0xffe2a8, { transparent: true, opacity: 0.55, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending }));
  core.scale.set(radius * 0.4, 2.6, radius * 0.4); core.position.y = 1.3; g.add(core);
  // v253 : anneaux au sol (bord de la zone de brûlure de la tornade).
  const ring = new THREE.Mesh(GEO.ringUnit, basic(col, { transparent: true, opacity: 0.9, side: THREE.DoubleSide, depthWrite: false })); ring.rotation.x = -Math.PI / 2; ring.position.y = 0.12; ring.scale.setScalar(radius); g.add(ring);
  const ring2 = new THREE.Mesh(GEO.ringUnit, basic(0xffffff, { transparent: true, opacity: 0.65, side: THREE.DoubleSide, depthWrite: false })); ring2.rotation.x = -Math.PI / 2; ring2.position.y = 0.13; ring2.scale.setScalar(radius * 0.66); g.add(ring2);
  const sprites = [];
  for (let i = 0; i < 4; i++) {
    const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex, color: i % 2 ? 0xffd27a : col, transparent: true, opacity: 0.6, depthWrite: false, blending: THREE.AdditiveBlending }));
    const a = i * 1.7; sp.position.set(Math.cos(a) * radius * 0.5, 0.7 + i * 0.6, Math.sin(a) * radius * 0.5); sp.scale.set(radius * 1.2, radius * 1.2, 1); g.add(sp); sprites.push(sp);
  }
  zonesGroup.add(g);
  const tourb = !!(owner.pw && owner.pw.tourbillon);
  const dur = opts.dur != null ? opts.dur : (COMBOS.fv.zoneT + (tourb ? 0.8 : 0) + (power ? 0.5 : 0)) * (echo ? 0.85 : 1);
  const speed = COMBOS.fv.speed * (tourb ? 1.25 : 1) * (power ? 1.15 : 1);
  zones.push({ kind: 'tornado', owner, alt, x, z, ux, uz, r: radius, t: 0, dur, speed, tickT: 0.1, power, echo, mesh: g, cone, core, ring, ring2, sprites, col });
}

/* ---------- Mise à jour des zones (vapeur, tornade, effets visuels) ---------- */
function updateZones(dt) {
  for (let i = zones.length - 1; i >= 0; i--) {
    const z = zones[i];
    if (z.mesh && z.alt != null) z.mesh.visible = !altAbovePlayer(z.alt); // v266 : zone d'un étage caché masquée
    // v253 : traînée de trajectoire d'un sort (flèches animées du lanceur vers la cible).
    if (z.kind === 'lane') {
      z.t += dt; const u = clamp(z.t / z.dur, 0, 1), fade = Math.min(1, (1 - u) * 1.8);
      for (const m of z.mats) m.opacity = m.userData.baseOp * fade;
      let total = 0; for (let k = 1; k < z.path.length; k++) total += Math.hypot(z.path[k].x - z.path[k - 1].x, z.path[k].z - z.path[k - 1].z);
      for (let i = 0; i < z.chevrons.length; i++) {
        const ch = z.chevrons[i].mesh, ph = (u * 1.25 + i / z.chevrons.length) % 1; let d = ph * total, a = z.path[0], b = z.path[1], sl = 1;
        for (let seg = 0; seg < z.path.length - 1; seg++) {
          a = z.path[seg]; b = z.path[seg + 1]; sl = Math.hypot(b.x - a.x, b.z - a.z);
          if (d <= sl || seg === z.path.length - 2) break; d -= sl;
        }
        const f = sl > 0.001 ? clamp(d / sl, 0, 1) : 0;
        ch.visible = ph > 0.06 && ph < 0.94;
        ch.position.set(a.x + (b.x - a.x) * f, z.gy + 0.045, a.z + (b.z - a.z) * f); ch.rotation.y = Math.atan2(b.x - a.x, b.z - a.z);
        ch.material.opacity = (0.25 + 0.75 * Math.sin(Math.PI * ph)) * fade;
      }
      if (z.t >= z.dur) { zonesGroup.remove(z.group); disposeObject3D(z.group); zones.splice(i, 1); }
      continue;
    }
    // Vague 243 : gouttes, éclats de glace et feuilles (petits objets projetés puis retombés).
    if (z.kind === 'drops') {
      z.t += dt; const grav = z.grav || 7.5;
      for (const d of z.drops) {
        d.vy -= grav * dt; d.x += d.vx * dt; d.y += d.vy * dt; d.z += d.vz * dt;
        if (d.y < d.floor) { d.y = d.floor; d.vy = 0; d.vx *= 0.84; d.vz *= 0.84; d.rx = (d.rx || 0) * 0.8; d.rz = (d.rz || 0) * 0.8; }
        if (d.sp) d.sp.position.set(d.x, d.y, d.z);
        else if (d.mesh) { d.mesh.position.set(d.x, d.y, d.z); if (d.rx) d.mesh.rotation.x += d.rx * dt; if (d.rz) d.mesh.rotation.z += d.rz * dt; }
      }
      const fade = 1 - clamp(z.t / z.dur, 0, 1);
      for (const d of z.drops) { const mm = d.sp ? d.sp.material : d.mesh.material; mm.opacity = (d.baseOp || 0.9) * fade; }
      if (z.t >= z.dur) { if (z.group && z.group.parent) z.group.parent.remove(z.group); disposeObject3D(z.group); zones.splice(i, 1); }
      continue;
    }
    // Vague 243, Cœur de Fournaise : anneau de flammes au sol + braises qui retombent.
    if (z.kind === 'firering') {
      z.t += dt; const u = clamp(z.t / z.dur, 0, 1), fade = Math.min(1, z.t / 0.06) * (1 - u);
      z.group.rotation.y += dt * 0.9;
      for (const f of z.flames) f.material.opacity = 0.9 * fade;
      for (const em of z.embers) {
        const cyc = ((em.ph + z.t * 0.95) % 1), rr = em.r0 * (1 + cyc * 0.5), a = em.a + z.t * 1.1;
        em.sp.position.set(Math.cos(a) * rr, 0.5 + cyc * 4.2, Math.sin(a) * rr);
        em.sp.material.opacity = 0.95 * fade * Math.sin(cyc * Math.PI);
      }
      if (z.t >= z.dur) { if (z.group.parent) z.group.parent.remove(z.group); disposeObject3D(z.group); zones.splice(i, 1); }
      continue;
    }
    if (z.kind === 'fx') {
      z.t += dt; const u = clamp(z.t / z.dur, 0, 1);
      if (z.jet) { const k = lerp(1, z.toR, u); z.mesh.scale.x = k; z.mesh.scale.z = k; z.mesh.material.opacity = z.op * (1 - u); }
      else if (z.groupMats) {
        const r = lerp(z.fromR, z.toR, 1 - (1 - u) * (1 - u)); z.mesh.scale.set(r, r, r);
        for (const m of z.groupMats) m.opacity = z.op * (1 - u);
      }
      else { const r = lerp(z.fromR, z.toR, 1 - (1 - u) * (1 - u)); z.mesh.scale.set(r, r, 1); z.mesh.material.opacity = z.op * (1 - u); }
      if (u >= 1) { if (z.ownGeo) z.ownGeo.dispose(); disposeObject3D(z.mesh); if (z.mesh.parent) z.mesh.parent.remove(z.mesh); zones.splice(i, 1); }
      continue;
    }
    z.t += dt;
    const owner = z.owner;
    // v255 : vague de brume / vapeur / braise qui avance depuis le lanceur (dôme + cercles = zone d'impact qui glisse).
    if (z.kind === 'advcloud') {
      const fadeIn = clamp(z.t / 0.22, 0, 1), fadeOut = clamp((z.dur - z.t) / 0.45, 0, 1), fade = Math.min(fadeIn, fadeOut);
      if (z.moving) {
        const step = z.speed * dt;
        z.travelT += dt;
        const nx = z.x + z.ux * step, nz = z.z + z.uz * step;
        let blocked = z.travelT >= z.travelDur || projOutOfBounds(z.alt, nx, nz);
        if (!blocked) for (const o of OBSTACLES[z.alt]) { if (dist2d(nx, nz, o.x, o.z) < o.r + z.r * 0.4) { blocked = true; break; } }
        if (blocked) { z.moving = false; z.dur = Math.min(z.dur, z.t + 0.9); }
        else { z.x = nx; z.z = nz; }
      }
      const gy = surfaceY(z.alt, z.x, z.z);
      z.mesh.position.set(z.x, gy, z.z);
      z.domeMat.opacity = 0.36 * fade;
      z.ring.material.opacity = 0.9 * fade * (0.85 + 0.15 * Math.sin(gameTime * 6));
      z.ring2.material.opacity = 0.75 * fade * (0.8 + 0.2 * Math.sin(gameTime * 7 + 1));
      z.ring2.rotation.z -= dt * 1.1;
      for (const s of z.puffs) s.material.opacity = 0.56 * fade;
      z.mesh.rotation.y += dt * z.spin;
      z.tickT -= dt;
      if (z.tickT <= 0) {
        z.tickT = z.tickEvery;
        const doBlind = z.blindT > 0 && z.t > 0.12;
        for (const t of combatants) {
          if (!t.alive || t.alt !== z.alt || t === z.owner) continue;
          if (dist2d(t.x, t.z, z.x, z.z) > z.r + t.radius * 0.3) continue;
          if (!hasLineOfSight(z.alt, z.x, z.z, t.x, t.z)) continue;
          if (z.sub === 'ffe') {
            if (t.braiseSrc && t.braiseSrc !== z && t.braiseUntil > gameTime) continue;
            t.braiseSrc = z; t.braiseUntil = gameTime + 0.65;
          }
          const dealt = hitWithEffects(z.owner, t, z.dmg, { kind: z.sub === 'ffe' ? 'vapeur' : z.sub === 'vve' ? 'brume' : 'vapeur', canCrit: false });
          if (dealt > 0 && t.alive) {
            if (z.ignite) applyIgnite(t, z.owner, z.igniteDps * powerScale(z.owner) * (z.owner.isPlayer ? 1 : 0.6), 1.2);
            if (doBlind) applyBlind(t, z.blindT, z.owner);
            if (z.slowMul > 0) slowEntity(t, z.slowT, z.slowMul);
          }
          if (state !== 'playing') return;
        }
        spawnRing(z.x, surfaceY(z.alt, z.x, z.z) + 0.1, z.z, z.col, z.r * 0.55, z.r * 1.02, 0.4, { opacity: 0.5, additive: z.sub !== 'ffe' });
      }
      if (z.t >= z.dur) { disposeObject3D(z.mesh); if (z.mesh.parent) z.mesh.parent.remove(z.mesh); zones.splice(i, 1); }
      continue;
    }
    if (z.kind === 'steam') {
      const fadeIn = clamp(z.t / 0.3, 0, 1);
      const fadeOut = clamp((z.dur - z.t) / 0.5, 0, 1);
      const fade = Math.min(fadeIn, fadeOut);
      z.domeMat.opacity = 0.3 * fade;
      for (const s of z.puffs) s.material.opacity = 0.46 * fade;
      if (z.ring) { z.ring.material.opacity = (0.68 + 0.25 * Math.sin(gameTime * 5)) * fade; z.ring.rotation.z += dt * 0.5; }
      if (z.ring2) { z.ring2.material.opacity = (0.55 + 0.25 * Math.sin(gameTime * 6 + 1)) * fade; z.ring2.rotation.z -= dt * 0.9; z.ring2.scale.setScalar(z.r * (0.55 + 0.07 * Math.sin(gameTime * 3))); }
      z.mesh.rotation.y += dt * 0.6;
      z.blindT -= dt;
      z.tickT -= dt;
      if (z.tickT <= 0) {
        z.tickT = 0.5;
        const doBlind = z.blindT <= 0; if (doBlind) z.blindT = 0.75;
        const dmg = COMBOS.fe.dmg * powerScale(owner) * (z.power ? 1.4 : 1) * (z.echo ? 0.85 : 1);
        for (const t of combatants) {
          if (!t.alive || t.alt !== z.alt || t === owner) continue;
          if (dist2d(t.x, t.z, z.x, z.z) > z.r + t.radius * 0.3) continue;
          if (!hasLineOfSight(z.alt, z.x, z.z, t.x, t.z)) continue;
          const dealt = hitWithEffects(owner, t, dmg, { kind: 'vapeur', canCrit: false });
          if (t.alive && dealt > 0) {
            if (doBlind) applyBlind(t, z.blindDur, owner);
            if (z.slow) slowEntity(t, 0.6, 0.75);
          }
          if (state !== 'playing') return;
        }
        spawnRing(z.x, surfaceY(z.alt, z.x, z.z) + 0.1, z.z, COMBOS.fe.color, z.r * 0.5, z.r * 1.04, 0.42, { opacity: 0.6 });
      }
      if (z.t >= z.dur) { disposeObject3D(z.mesh); if (z.mesh.parent) z.mesh.parent.remove(z.mesh); zones.splice(i, 1); }
      continue;
    }
    if (z.kind === 'tornado') {
      const fade = Math.min(clamp(z.t / 0.2, 0, 1), clamp((z.dur - z.t) / 0.35, 0, 1));
      z.cone.material.opacity = 0.62 * fade; z.core.material.opacity = 0.55 * fade;
      for (const s of z.sprites) s.material.opacity = 0.6 * fade;
      if (z.ring) { z.ring.material.opacity = 0.85 * fade; z.ring.rotation.z -= dt * 1.6; }
      if (z.ring2) { z.ring2.material.opacity = 0.6 * fade; z.ring2.rotation.z += dt * 2.4; }
      if (z.speed > 0 && z.ux !== 0 || z.uz !== 0) {
        const nx = z.x + z.ux * z.speed * dt, nz = z.z + z.uz * z.speed * dt;
        if (projOutOfBounds(z.alt, nx, nz) || !hasLineOfSight(z.alt, z.x, z.z, nx, nz)) { z.ux = 0; z.uz = 0; z.dur = Math.min(z.dur, z.t + 0.35); }
        else { z.x = nx; z.z = nz; }
      }
      z.mesh.position.set(z.x, surfaceY(z.alt, z.x, z.z), z.z);
      z.mesh.rotation.y += dt * 9;
      const pulse = 1 + 0.06 * Math.sin(gameTime * 20 + z.x);
      z.cone.scale.x = z.r * 0.85 * pulse; z.cone.scale.z = z.r * 0.85 * pulse;
      z.tickT -= dt;
      if (z.tickT <= 0) {
        z.tickT = 0.45;
        const dmg = COMBOS.fv.dmg * powerScale(owner) * (z.power ? 1.45 : 1) * (z.echo ? 0.85 : 1);
        for (const t of combatants) {
          if (!t.alive || t.alt !== z.alt || t === owner) continue;
          if (dist2d(t.x, t.z, z.x, z.z) > z.r + t.radius * 0.3) continue;
          if (!hasLineOfSight(z.alt, z.x, z.z, t.x, t.z)) continue;
          const dealt = hitWithEffects(owner, t, dmg, { kind: 'tornade', canCrit: false });
          if (dealt > 0) spawnRing(t.x, surfaceY(z.alt, t.x, t.z) + 0.2, t.z, z.col, 0.3, 1.5, 0.28, { opacity: 0.8, additive: true });
          if (state !== 'playing') return;
        }
      }
      if (z.t >= z.dur) { disposeObject3D(z.mesh); if (z.mesh.parent) z.mesh.parent.remove(z.mesh); zones.splice(i, 1); }
      continue;
    }
    if (z.kind === 'wave') {
      const step = z.speed * dt; z.x += z.ux * step; z.z += z.uz * step;
      const gy = surfaceY(z.alt, z.x, z.z);
      z.mesh.position.set(z.x, gy + 1.02, z.z); z.mesh.rotation.y = Math.atan2(z.ux, z.uz);
      const fade = Math.max(0.25, Math.min(1, z.t / 0.08, (z.dur - z.t) / 0.14));
      z.arc.material.opacity = 0.6 * fade; z.foam.material.opacity = 0.55 * fade;
      // Vague 243 : traînée d'eau au sol derrière la vague + flaques laissées sur le passage.
      const lenW = Math.hypot(z.x - z.sx, z.z - z.sz);
      z.trailG.position.set((z.x + z.sx) / 2, gy + 0.06, (z.z + z.sz) / 2);
      z.trailG.rotation.y = Math.atan2(z.ux, z.uz);
      z.trail.scale.set(z.r * 0.95 + 0.3 * Math.sin(z.t * 9), Math.max(0.4, lenW / 2 + 0.6), 1);
      z.trailMat.opacity = Math.min(0.38, 0.42 * (1 - 0.55 * z.t / z.dur)) * fade;
      z.trailAcc -= dt;
      if (z.trailAcc <= 0) {
        z.trailAcc = 0.11;
        const pud = new THREE.Mesh(ACTOR_GEO.decalDisc, new THREE.MeshBasicMaterial({ color: 0x7fd4ff, transparent: true, opacity: 0.42, depthWrite: false }));
        pud.rotation.x = -Math.PI / 2; pud.position.set(z.x, gy + 0.07, z.z); pud.scale.setScalar(z.r * 0.66); zonesGroup.add(pud);
        zones.push({ kind: 'fx', mesh: pud, t: 0, dur: 0.55, fromR: z.r * 0.66, toR: z.r * 0.98, op: 0.42 });
      }
      z.tickT -= dt;
      if (z.tickT <= 0) {
        z.tickT = 0.07;
        for (const t of combatants) {
          if (!t.alive || t.alt !== z.alt || t === z.owner || z.hit.has(t.id)) continue;
          const dx = t.x - z.x, dz = t.z - z.z;
          const along = dx * z.ux + dz * z.uz, lat = Math.abs(-dx * z.uz + dz * z.ux);
          if (Math.abs(along) > 1.8 || lat > z.r + t.radius * 0.4) continue;
          if (!hasLineOfSight(z.alt, z.x, z.z, t.x, t.z)) continue;
          z.hit.add(t.id);
          const dealt = hitWithEffects(z.owner, t, z.dmg, { kind: 'eau', canCrit: false });
          if (dealt > 0 && t.alive) {
            moveEntity(t, z.ux * z.push, z.uz * z.push, 0.35);
            if (t.alive) slowEntity(t, z.slowT, 1 - z.slow);
            spawnRing(t.x, surfaceY(z.alt, t.x, t.z) + 0.2, t.z, z.color, 0.3, 2.2, 0.32, { opacity: 0.9, additive: true });
            // Vague 243 : gouttes bleues à l'impact et traînée d'eau au sol pendant le ralentissement.
            if (t.alive) { t.wetT = z.slowT; t._wetAcc = 0; t._wetX = t.x; t._wetZ = t.z; }
            spawnDrops(t.x, surfaceY(z.alt, t.x, t.z) + 0.5, t.z, 0x8fdcff, 5, 0.9, 0.45, 3.6);
          }
          if (state !== 'playing') return;
        }
      }
      if (z.t >= z.dur || projOutOfBounds(z.alt, z.x, z.z)) {
        if (z.trailG) { zonesGroup.remove(z.trailG); disposeObject3D(z.trailG); }
        disposeObject3D(z.mesh); if (z.mesh.parent) z.mesh.parent.remove(z.mesh); zones.splice(i, 1);
      }
      continue;
    }
    if (z.kind === 'braise' || z.kind === 'vve') {
      const fade = Math.min(clamp(z.t / 0.3, 0, 1), clamp((z.dur - z.t) / 0.5, 0, 1));
      z.domeMat.opacity = (z.kind === 'braise' ? 0.32 : 0.32) * fade;
      if (z.ring) z.ring.material.opacity = 0.88 * fade * (0.82 + 0.18 * Math.sin(gameTime * 5));
      if (z.ringO) { z.ringO.material.opacity = 0.62 * fade * (0.75 + 0.25 * Math.sin(gameTime * 6 + 1)); z.ringO.rotation.z -= dt * 0.7; }
      for (const s of z.puffs) s.material.opacity = (z.kind === 'braise' ? 0.48 : 0.46) * fade;
      z.mesh.rotation.y += dt * (z.kind === 'braise' ? 1.2 : 3.4);
      // Vague 243 : braises en spirale (Nuage de Braise) ; silhouettes floues + gouttelettes en spirale (Brume Tourbillonnante).
      if (z.kind === 'braise' && z.embers) {
        for (let k = 0; k < z.embers.length; k++) {
          const cyc = ((z.t * 0.42 + k * 0.19) % 1), ang = k * 1.1 + z.t * 1.7 + cyc * 2.4, rr = z.r * (0.2 + 0.6 * cyc);
          const em = z.embers[k]; em.position.set(Math.cos(ang) * rr, 0.35 + cyc * 3.0, Math.sin(ang) * rr);
          const es = 0.28 + 0.22 * Math.sin(cyc * Math.PI); em.scale.set(es, es * 1.25, 1); em.material.opacity = fade * (0.35 + 0.6 * Math.sin(cyc * Math.PI));
        }
      }
      if (z.kind === 'vve' && z.shadows) {
        for (let k = 0; k < z.shadows.length; k++) {
          const a = k / z.shadows.length * TAU + z.t * 0.45, rr = z.r * (0.32 + 0.3 * Math.sin(z.t * 0.7 + k * 1.3));
          const sh = z.shadows[k]; sh.position.set(Math.cos(a) * rr, 1.0 + 0.12 * Math.sin(z.t * 2 + k), Math.sin(a) * rr);
          sh.material.opacity = 0.30 * fade * (0.8 + 0.2 * Math.sin(z.t * 1.7 + k));
        }
        for (let k = 0; k < z.swirls.length; k++) {
          const cyc = ((z.t * 0.55 + k * 0.125) % 1), a = k * 0.9 - z.t * 2.2 + cyc * 3.0, rr = z.r * (0.85 - cyc * 0.6);
          const sw = z.swirls[k]; sw.position.set(Math.cos(a) * rr, 0.4 + cyc * 1.6, Math.sin(a) * rr);
          sw.material.opacity = 0.6 * fade * Math.sin(cyc * Math.PI);
        }
      }
      z.tickT -= dt;
      if (z.tickT <= 0) {
        z.tickT = 0.5;
        const dmg = z.dmg * powerScale(owner) * (z.power ? 1.4 : 1) * (z.echo ? 0.85 : 1);
        for (const t of combatants) {
          if (!t.alive || t.alt !== z.alt || t === owner) continue;
          if (dist2d(t.x, t.z, z.x, z.z) > z.r + t.radius * 0.3) continue;
          if (!hasLineOfSight(z.alt, z.x, z.z, t.x, t.z)) continue;
          if (z.kind === 'braise') {
            // Non cumulable : une cible ne subit qu'une seule source de braise à la fois (pas d'empilement de zones).
            if (t.braiseSrc && t.braiseSrc !== z && t.braiseUntil > gameTime) continue;
            t.braiseSrc = z; t.braiseUntil = gameTime + 0.65;
            const dealt = hitWithEffects(owner, t, dmg, { kind: 'vapeur', canCrit: false });
            if (dealt > 0 && t.alive) applyIgnite(t, owner, COMBOS.ffe.dmg * 0.5 * powerScale(owner) * (owner.isPlayer ? 1 : 0.6), 1.2);
          } else {
            const dealt = hitWithEffects(owner, t, dmg, { kind: 'brume', canCrit: false });
            if (dealt > 0 && t.alive) { applyBlind(t, 0.95, owner); slowEntity(t, 0.75, 0.72); }
          }
          if (state !== 'playing') return;
        }
        if (z.kind === 'braise') spawnRing(z.x, surfaceY(z.alt, z.x, z.z) + 0.1, z.z, z.col, z.r * 0.4, z.r, 0.4, { opacity: 0.4 });
        else spawnRing(z.x, surfaceY(z.alt, z.x, z.z) + 0.1, z.z, z.col, z.r * 0.85, z.r * 0.35, 0.45, { opacity: 0.5, additive: true });
      }
      if (z.t >= z.dur) { disposeObject3D(z.mesh); if (z.mesh.parent) z.mesh.parent.remove(z.mesh); zones.splice(i, 1); }
      continue;
    }
    if (z.kind === 'serpent') {
      const fade = Math.min(clamp(z.t / 0.2, 0, 1), clamp((z.dur - z.t) / 0.35, 0, 1));
      z.cone.material.opacity = 0.62 * fade; z.core.material.opacity = 0.55 * fade;
      for (const s of z.sprites) s.material.opacity = 0.6 * fade;
      // v255 : le serpent avance jusqu'à sa portée (maxTravel), puis tourne sur place jusqu'à la fin de sa durée.
      const adv = z.maxTravel != null ? Math.min(z.speed * dt, Math.max(0, z.maxTravel - (z.traveled || 0))) : z.speed * dt;
      z.traveled = (z.traveled || 0) + adv;
      const nx = z.baseX + z.ux * adv, nz = z.baseZ + z.uz * adv;
      z.baseX = nx; z.baseZ = nz;
      if (projOutOfBounds(z.alt, nx, nz)) z.dur = Math.min(z.dur, z.t);
      z.phase += dt * 4.4;
      const lat = Math.sin(z.phase) * 2.7;
      const pt = clampToWalkablePoint(z.alt, z.baseX - z.uz * lat, z.baseZ + z.ux * lat, 0.3);
      z.x = pt.x; z.z = pt.z;
      const gy = surfaceY(z.alt, z.x, z.z);
      z.mesh.position.set(z.x, gy, z.z); z.mesh.rotation.y += dt * 10;
      if (z.head) { z.head.rotation.y = -z.mesh.rotation.y + Math.sin(z.phase * 1.2) * 0.45; z.head.position.x = Math.sin(z.phase * 0.9) * z.r * 0.25; } // la tête de serpent regarde devant, pas en tornade
      const pulse = 1 + 0.07 * Math.sin(gameTime * 20 + z.x);
      z.cone.scale.x = z.r * 0.9 * pulse; z.cone.scale.z = z.r * 0.9 * pulse;
      for (const t of combatants) {
        if (!t.alive || t.alt !== z.alt || t === z.owner) continue;
        const dx = z.x - t.x, dz = z.z - t.z, dd = Math.hypot(dx, dz);
        if (dd > z.r * 2.6 || dd < 0.3 
|| dd <= z.r) continue;
        moveEntity(t, (dx / dd) * 1.5 * dt, (dz / dd) * 1.5 * dt, 0.02);
      }
      z.tickT -= dt;
      if (z.tickT <= 0) {
        z.tickT = 0.45;
        const dmg = COMBOS.ffv.dmg * powerScale(owner) * (z.power ? 1.45 : 1) * (z.echo ? 0.85 : 1);
        for (const t of combatants) {
          if (!t.alive || t.alt !== z.alt || t === z.owner) continue;
          if (dist2d(t.x, t.z, z.x, z.z) > z.r + t.radius * 0.3) continue;
          if (!hasLineOfSight(z.alt, z.x, z.z, t.x, t.z)) continue;
          const dealt = hitWithEffects(owner, t, dmg, { kind: 'tornade', canCrit: false, ignite: true });
          if (dealt > 0 && t.alive) applyIgnite(t, owner, COMBOS.ffv.dmg * 0.35 * powerScale(owner) * (owner.isPlayer ? 1 : 0.6), 1.4);
          if (state !== 'playing') return;
        }
      }
      if (z.t >= z.dur) { disposeObject3D(z.mesh); if (z.mesh.parent) z.mesh.parent.remove(z.mesh); zones.splice(i, 1); }
      continue;
    }
    zones.splice(i, 1);
  }
}

/* Pluie d’Obsidienne : 12 lances tombent sur la zone visée (joueur) ou le groupe le plus proche (bots). */
const RAIN_COUNT = 12, RAIN_RADIUS = 3.0, RAIN_SPREAD = 5.5, RAIN_DMG_BASE = 30, RAIN_AIM_RANGE = 26;
let rainCastSeq = 0;
function clusterTargetOf(e, foes) {
  let best = null, bestScore = -Infinity;
  for (const { t } of foes) {
    let cnt = 0; for (const { t: o } of foes) if (dist2d(t.x, t.z, o.x, o.z) <= 5.2) cnt++;
    const score = cnt * 100 - dist2d(e.x, e.z, t.x, t.z);
    if (score > bestScore) { bestScore = score; best = t; }
  }
  return best ? { x: best.x + (best._vx || 0) * 0.25, z: best.z + (best._vz || 0) * 0.25 } : null;
}
function castObsidianRain(e) {
  const foes = enemiesOf(e, RAIN_AIM_RANGE);
  let tx = e.aimX, tz = e.aimZ, aimed = false;
  if (e.isPlayer) {
    // Le joueur vise le sol : la pluie tombe exactement sur la zone regardée si le rayon touche le sol à portée.
    const dir = dirFromYawPitch(camState.yaw, camState.pitch);
    const eyeY = (e.y || 0) + (e.airY || 0) + EYE_H;
    if (dir.y < -0.02) {
      const t = (LEVEL_Y[e.alt] + 0.05 - eyeY) / dir.y;
      const hx = e.x + dir.x * t, hz = e.z + dir.z * t;
      if (t > 0 && Math.hypot(hx - e.x, hz - e.z) <= RAIN_AIM_RANGE) { tx = hx; tz = hz; aimed = true; }
    }
  }
  if (!aimed && foes.length) { const ct = clusterTargetOf(e, foes); if (ct) { tx = ct.x; tz = ct.z; } }
  const pt = clampToWalkablePoint(e.alt, tx, tz, 0.5);
  const alt = e.alt, gy = surfaceY(alt, pt.x, pt.z);
  const color = e.isPlayer ? 0xb48cff : 0xff8a9a;
  spawnRing(pt.x, gy + 0.15, pt.z, color, RAIN_SPREAD + 0.5, 0.8, 1.25, { opacity: 0.45 });
  spawnRing(pt.x, gy + 0.15, pt.z, color, 1.0, RAIN_SPREAD + 0.2, 1.2, { opacity: 0.35 });
  const dmgBase = RAIN_DMG_BASE * powerScale(e) * (1 + (e.up.sharpPct || 0));
  const castId = ++rainCastSeq;
  const scatter = () => { const a = rand(TAU), rr = Math.sqrt(grandom()) * RAIN_SPREAD; return clampToWalkablePoint(alt, pt.x + Math.cos(a) * rr, pt.z + Math.sin(a) * rr, 0.2); };
  const dropLance = (lx, lz, delay) => {
    spawnTelegraph(lx, lz, alt, RAIN_RADIUS, delay + 0.18, color, e);
    scheduleUlt(delay, () => spawnFallingLance(e, lx, lz, alt, dmgBase, RAIN_RADIUS, color, castId));
  };
  // Ennemis proches de la zone visée : les lances les visent directement (groupe figé bien placé = 4/4 touchés, 120-150 dégâts).
  const nearFoes = foes.map((f) => f.t).filter((t) => t.alive && t.alt === alt && dist2d(t.x, t.z, pt.x, pt.z) <= RAIN_SPREAD + 3.2);
  // Vague 1 : 8 lances rapides (0,10 à 0,35 s) — les bots qui dashent consomment leur dash.
  const wave1 = 8;
  for (let i = 0; i < wave1; i++) {
    let lx, lz;
    if (nearFoes.length) { const t = nearFoes[i % nearFoes.length]; const lp = clampToWalkablePoint(alt, t.x + rand(-1.0, 1.0), t.z + rand(-1.0, 1.0), 0.2); lx = lp.x; lz = lp.z; }
    else { const lp = scatter(); lx = lp.x; lz = lp.z; }
    dropLance(lx, lz, 0.10 + i * 0.03 + rand(0.02));
  }
  // Vague 2 : 4 lances retardées (0,65 s) qui reprennent les positions actuelles des ennemis encore dans la zone.
  scheduleUlt(0.6, () => {
    if (state !== 'playing') return;
    const live = combatants.filter((t) => t.alive && t !== e && t.alt === alt && dist2d(t.x, t.z, pt.x, pt.z) <= RAIN_SPREAD + 5.0);
    for (let i = 0; i < RAIN_COUNT - wave1; i++) {
      let lx, lz;
      if (live.length) { const t = live[i % live.length]; const lp = clampToWalkablePoint(alt, t.x + rand(-0.7, 0.7), t.z + rand(-0.7, 0.7), 0.2); lx = lp.x; lz = lp.z; }
      else { const lp = scatter(); lx = lp.x; lz = lp.z; }
      dropLance(lx, lz, 0.12 + i * 0.03);
    }
  });
  if (e.isPlayer) { flashScreen('violet'); cameraShake = Math.min(1, cameraShake + 0.25); }
}
function spawnFallingLance(owner, x, z, alt, dmgBase, radius, color, castId) {
  const gy = surfaceY(alt, x, z);
  const g = new THREE.Group();
  const style = owner && owner.isPlayer ? PROJ_STYLE.player : PROJ_STYLE.enemy;
  const body = new THREE.Mesh(LANCE_BODY_GEO, style.body); body.scale.set(1.9, 1.9, 2.6); body.castShadow = false;
  const tip = new THREE.Mesh(LANCE_TIP_GEO, style.glow); tip.position.z = 1.35; tip.scale.set(1.4, 1.4, 3); tip.castShadow = false;
  const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex, color, transparent: true, opacity: 0.75, depthWrite: false, blending: THREE.AdditiveBlending })); sp.scale.set(3, 3, 1);
  g.add(body, tip, sp);
  g.position.set(x, gy + 15, z);
  g.rotation.x = Math.PI / 2;
  fxGroup.add(g);
  fallingLances.push({ owner, alt, x, z, gy, radius, dmgBase, mesh: g, t: 0, dur: 0.16, y0: gy + 15, castId });
}
function updateFallingLances(dt) {
  for (let i = fallingLances.length - 1; i >= 0; i--) {
    const fl = fallingLances[i];
    fl.mesh.visible = !altAbovePlayer(fl.alt); // v266 : lance d'un étage caché masquée
    fl.t += dt;
    const k = clamp(fl.t / fl.dur, 0, 1);
    fl.mesh.position.y = lerp(fl.y0, fl.gy + 0.4, k * k);
    if (k >= 1) {
      disposeObject3D(fl.mesh);
      if (fl.mesh.parent) fl.mesh.parent.remove(fl.mesh);
      fallingLances.splice(i, 1);
      spawnRing(fl.x, fl.gy + 0.14, fl.z, fl.owner && fl.owner.isPlayer ? 0xc9a8ff : 0xff9aa8, 0.4, fl.radius, 0.34, { opacity: 0.9 });
      spawnRing(fl.x, fl.gy + 0.16, fl.z, 0xffffff, 0.2, fl.radius * 0.6, 0.22, { opacity: 0.6, additive: true });
      // Pluie d'Obsidienne : chaque ennemi ne peut être touché qu'une fois par pluie (dégâts de zone plafonnés).
      for (const t of combatants) {
        if (!t.alive || t === fl.owner || t.alt !== fl.alt) continue;
        if (dist2d(t.x, t.z, fl.x, fl.z) > fl.radius + t.radius * 0.45) continue;
        if (t._rainHitId === fl.castId) continue;
        t._rainHitId = fl.castId;
        // Pas de critique sur la pluie : un groupe de 3 à 4 bots reste dans la cible 120-180 dégâts.
        hitWithEffects(fl.owner, t, fl.dmgBase, { kind: 'rain', canCrit: false });
        if (state !== 'playing') return;
      }
    }
  }
}

/* Lame du Néant : rayon perforant géant pendant 2 s. */
function fireVoidBeam(e, ux, uz) {
  const len = 22, halfW = 1.7;
  const dmg = 48 * powerScale(e) * (1 + (e.up.sharpPct || 0));
  for (const t of combatants) {
    if (!t.alive || t === e || t.alt !== e.alt) continue;
    const rx = t.x - e.x, rz = t.z - e.z;
    const proj = rx * ux + rz * uz;
    if (proj < 0 || proj > len) continue;
    const perp = Math.abs(rx * uz - rz * ux);
    if (perp > halfW + t.radius) continue;
    hitWithEffects(e, t, dmg, { kind: 'voidbeam' });
      spawnRing(t.x, t.y + 1.1, t.z, 0xd9c7ff, 0.3, 1.6, 0.28, { opacity: 0.9, additive: true });
    spawnRing(t.x, t.y + 0.12, t.z, 0x7d6bff, 0.3, 1.3, 0.3, { opacity: 0.6 });
    if (state !== 'playing') break;
  }
  const g = new THREE.Group();
  const core = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 0.55, len, 8, 1, true), basic(0xe9dcff, { transparent: true, opacity: 0.95, depthWrite: false, blending: THREE.AdditiveBlending }));
  core.rotation.x = Math.PI / 2; core.position.set(0, 0, len / 2); core.castShadow = false;
  const outer = new THREE.Mesh(new THREE.CylinderGeometry(1.45, 1.45, len, 10, 1, true), basic(e.isPlayer ? 0x9a6bff : 0xff5d86, { transparent: true, opacity: 0.45, depthWrite: false, blending: THREE.AdditiveBlending }));
  outer.rotation.x = Math.PI / 2; outer.position.set(0, 0, len / 2); outer.castShadow = false;
  const tip = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex, color: e.isPlayer ? 0xc9a8ff : 0xff8fa3, transparent: true, opacity: 0.9, depthWrite: false, blending: THREE.AdditiveBlending }));
  tip.position.set(0, 0, len); tip.scale.set(6, 6, 1);
  g.add(core, outer, tip);
  g.position.set(e.x, e.y + 1.25, e.z); g.rotation.y = Math.atan2(ux, uz);
  fxGroup.add(g);
  beams.push({ mesh: g, life: 0.32, maxLife: 0.32, core, outer, tip, alt: e.alt });
  if (e.isPlayer) { cameraShake = Math.min(1, cameraShake + 0.24); flashScreen('violet'); }
}

/* Forêt Toxique : 5 champignons géants + zone toxique de 9 m pendant 10 s. */
function castToxicForest(e) {
  const pt = clampToWalkablePoint(e.alt, e.x, e.z, 0);
  const giants = [];
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * TAU + rand(-0.25, 0.25);
    const rr = 3.0 + rand(0, 1.6);
    giants.push(clampToWalkablePoint(e.alt, pt.x + Math.cos(a) * rr, pt.z + Math.sin(a) * rr, 0.5));
  }
  const c = spawnCloudFromSource(e, pt.x, pt.z, e.alt, { radius: 9, timeLeft: 10, dps: 9, stackInterval: 0.9, stackCount: 1, ult: true, giants });
  for (const t of combatants) {
    if (!t.alive || t === e || t.alt !== e.alt) continue;
    if (dist2d(pt.x, pt.z, t.x, t.z) <= 9 + t.radius * 0.35) applyPoison(t, 2, e, 3.2);
  }
  spawnRing(pt.x, c.y + 0.1, pt.z, 0x9dff6b, 0.6, 9.4, 0.7, { opacity: 0.6 });
  // Pas de flash plein écran : la Forêt Toxique reste lisible en FPS (seule une légère secousse signale le lancer).
  if (e.isPlayer) cameraShake = Math.min(1, cameraShake + 0.18);
}

/* Épidémie : tous les ennemis empoisonnés explosent en chaîne et propagent le poison. */
function castEpidemic(e) {
  const snaps = [];
  for (const t of combatants) if (t.alive && t !== e && t.alt === e.alt && t.poisonStacks > 0) snaps.push({ x: t.x, z: t.z, alt: t.alt });
  if (!snaps.length) return 0;
  const dmg = 34 * powerScale(e);
  const c0 = e.isPlayer ? 0xb6ff5c : 0xffa36b, c1 = e.isPlayer ? 0x73ff9e : 0xff6b8a;
  snaps.forEach((s, idx) => {
    scheduleUlt(0.06 + idx * 0.24, () => {
      if (!e.alive) return;
      const gy = surfaceY(s.alt, s.x, s.z);
      spawnRing(s.x, gy + 0.14, s.z, c0, 0.4, 4.3, 0.42, { opacity: 0.9 });
      spawnRing(s.x, gy + 1.1, s.z, c1, 0.3, 2.4, 0.34, { opacity: 0.8, additive: true });
      for (const o of combatants) {
        if (!o.alive || o === e || o.alt !== s.alt) continue;
        if (dist2d(s.x, s.z, o.x, o.z) > 4.3 + o.radius * 0.45) continue;
        hitWithEffects(e, o, dmg, { kind: 'epidemic' });
        if (o.alive) applyPoison(o, 2, e, 3.5);
        if (state !== 'playing') return;
      }
    });
  });
  if (e.isPlayer) { flashScreen('green'); cameraShake = Math.min(1, cameraShake + 0.25); }
  return snaps.length;
}

/* Trou d’Aether : attraction géante 4 s (ennemis + cristaux) puis implosion massive. */
function castAetherHole(e) {
  const foes = enemiesOf(e, 12).sort((a, b) => a.d - b.d);
  let tx = e.aimX, tz = e.aimZ;
  if (foes.length) { tx = foes[0].t.x; tz = foes[0].t.z; }
  const pt = clampToWalkablePoint(e.alt, tx, tz, 0);
  const gy = surfaceY(e.alt, pt.x, pt.z);
  const dmg = 72 * powerScale(e) * (1 + (e.up.critMassPct || 0));
  // v148 : le Trou d’Aether n’aspire plus les cristaux (les cristaux d’élimination reviennent déjà au joueur)
  // pour équilibrer la montée en XP de Gravité par rapport à Lance et Spores.
  spawnGravityOrb(e, pt.x, pt.z, e.alt, { radius: 10, implodeRadius: 10.5, timeLeft: 4.0, damage: dmg, pull: 8.6, magnet: 0, ult: true });
  spawnRing(pt.x, gy + 0.2, pt.z, 0xb08cff, 10.5, 1.0, 0.6, { opacity: 0.75, additive: true });
  spawnRing(pt.x, gy + 0.2, pt.z, 0xe6dcff, 1.0, 10.5, 3.6, { opacity: 0.35 });
  if (e.isPlayer) { flashScreen('violet'); cameraShake = Math.min(1, cameraShake + 0.35); }
}

/* Nova Gravitationnelle : 3 explosions en chaîne sur les ennemis regroupés. */
function castGravNova(e) {
  const foes = enemiesOf(e, 12).sort((a, b) => a.d - b.d);
  if (!foes.length) return 0;
  const alt = e.alt;
  const used = new Set([foes[0].t.id]);
  const centers = [{ x: foes[0].t.x, z: foes[0].t.z }];
  let last = foes[0].t;
  while (centers.length < 3) {
    let next = null, bestD = 11;
    for (const t of combatants) {
      if (!t.alive || t === e || t.alt !== alt || used.has(t.id)) continue;
      const d = dist2d(last.x, last.z, t.x, t.z);
      if (d < bestD) { bestD = d; next = t; }
    }
    if (!next && centers.length === 1) {
      // Repli : aucun voisin du groupe, on garde une seule explosion.
      break;
    }
    if (!next) break;
    used.add(next.id); centers.push({ x: next.x, z: next.z }); last = next;
  }
  const dmg = 38 * powerScale(e) * (1 + (e.up.critMassPct || 0));
  const color = e.isPlayer ? 0x7ee9ff : 0xff7d9a;
  centers.forEach((c, idx) => {
    scheduleUlt(0.06 + idx * 0.24, () => {
      if (!e.alive) return;
      const gy = surfaceY(alt, c.x, c.z);
      spawnRing(c.x, gy + 0.2, c.z, color, 0.5, 4.7, 0.42, { opacity: 0.9 });
      spawnRing(c.x, gy + 0.2, c.z, 0xb08cff, 3.8, 0.5, 0.36, { opacity: 0.7, additive: true });
      for (const t of combatants) {
        if (!t.alive || t === e || t.alt !== alt) continue;
        if (dist2d(c.x, c.z, t.x, t.z) > 4.7 + t.radius * 0.45) continue;
        hitWithEffects(e, t, dmg, { kind: 'nova' });
        if (state !== 'playing') return;
      }
    });
  });
  if (e.isPlayer) { flashScreen('cyan'); cameraShake = Math.min(1, cameraShake + 0.25); }
  return centers.length;
}

function updateUltimates(dt) {
  for (const e of combatants) {
    if (!e.alive) continue;
    if (!e.isPlayer && tut.active) continue;
    if (e.ultActiveT > 0) e.ultActiveT = Math.max(0, e.ultActiveT - dt);
    if (e.ultCd > 0) e.ultCd = Math.max(0, e.ultCd - dt);
    if (!e.ult || e.ultCd > 0) continue;
    const k = e.ult;
    let ready = false;
    if (k === 'obsidianRain') ready = enemiesOf(e, 24).length > 0;
    else if (k === 'voidBlade') ready = e.ultActiveT <= 0 && enemiesOf(e, 20).length > 0 && (!e.isPlayer || input.fire || input.autoFire);
    else if (k === 'toxicForest') ready = enemiesOf(e, 10.5).length > 0;
    else if (k === 'epidemic') ready = combatants.some((t) => t.alive && t !== e && t.alt === e.alt && t.poisonStacks > 0);
    else if (k === 'aetherHole') ready = enemiesOf(e, 10.5).length > 0;
    else if (k === 'gravNova') ready = enemiesOf(e, 11.5).length > 0;
    if (!ready) continue;
    if (e.isPlayer) sfx('ult', { minGap: 200 }); else sfxAt('ult', e.x, e.z, e.alt, 0.5);
    const cdMult = e.isPlayer ? 1 : BOT_ULT_CD_MULT;
    if (k === 'voidBlade') {
      e.ultActiveT = 2.0; e.ultCd = 8.0 * cdMult;
      if (e.isPlayer) { showToast('Lame du Néant !', 'violet'); flashScreen('violet'); }
    } else if (k === 'obsidianRain') { castObsidianRain(e); e.ultCd = 12 * cdMult; }
    else if (k === 'toxicForest') { castToxicForest(e); e.ultCd = 20 * cdMult; }
    else if (k === 'epidemic') { castEpidemic(e); e.ultCd = 18 * cdMult; }
    else if (k === 'aetherHole') { castAetherHole(e); e.ultCd = 22 * cdMult; }
    else if (k === 'gravNova') { castGravNova(e); e.ultCd = 16 * cdMult; }
  }
}

function updateStatusEffects(dt) {
  for (const e of combatants) {
    if (!e.alive) continue;
    e.invuln = Math.max(0, e.invuln - dt);
    e.portalCd = Math.max(0, e.portalCd - dt);
    e.trapCd = Math.max(0, e.trapCd - dt);
    e.fireTimer -= dt;
    if (e.dashCd > 0) {
      e.dashCd = Math.max(0, e.dashCd - dt);
      if (e.dashCd <= 0) {
        const maxC = e.b.dashMaxCharges || 1;
        const curC = e.dashCharges ?? 1;
        if (curC < maxC) { e.dashCharges = curC + 1; if (e.dashCharges < maxC) e.dashCd = e.dashCdMax || getDashMax(e); }
      }
    }
    if (e.frenzyTime > 0) e.frenzyTime = Math.max(0, e.frenzyTime - dt);
    if (e.slowTime > 0) { e.slowTime = Math.max(0, e.slowTime - dt); if (e.slowTime <= 0) e.slowMul = 0.85; }
    // Vague 243 : les ennemis repoussés par la Lame de Marée laissent une traînée d'eau au sol et des gouttes bleues.
    if (e.wetT > 0) {
      e.wetT = Math.max(0, e.wetT - dt);
      e._wetAcc = (e._wetAcc || 0) - dt;
      if (e._wetAcc <= 0) {
        const moved = Math.hypot(e.x - (e._wetX ?? e.x), e.z - (e._wetZ ?? e.z));
        if (moved > 0.06) {
          e._wetX = e.x; e._wetZ = e.z; e._wetAcc = 0.09;
          const gyW = surfaceY(e.alt, e.x, e.z, e.y) + 0.065;
          const pud = new THREE.Mesh(ACTOR_GEO.decalDisc, new THREE.MeshBasicMaterial({ color: 0x5cc4ff, transparent: true, opacity: 0.5, depthWrite: false }));
          pud.rotation.x = -Math.PI / 2; pud.position.set(e.x, gyW, e.z); pud.scale.setScalar(0.55); zonesGroup.add(pud);
          zones.push({ kind: 'fx', mesh: pud, t: 0, dur: 0.5, fromR: 0.55, toR: 0.85, op: 0.5 });
          e._dropAcc = (e._dropAcc || 0) - 1;
          if (e._dropAcc <= 0) { e._dropAcc = 2; spawnDrops(e.x, surfaceY(e.alt, e.x, e.z, e.y) + 0.6, e.z, 0x8fdcff, 2, 0.5, 0.4, 2.6); }
        } else { e._wetAcc = 0.03; }
      }
    }
    if (e.flash > 0) e.flash = Math.max(0, e.flash - dt);
    // Refonte session 1 : gel, aveuglement, recharge de la Surcharge, charges chargées.
    if (e.powerCd > 0) e.powerCd = Math.max(0, e.powerCd - dt);
    if (e.freezeImmune > 0) e.freezeImmune = Math.max(0, e.freezeImmune - dt);
    if (e.freeze > 0) {
      e.freeze = Math.max(0, e.freeze - dt);
      if (e.freeze <= 0) spawnRing(e.x, surfaceY(e.alt, e.x, e.z, e.y) + 0.1, e.z, 0xcff6ff, 0.3, 1.4, 0.3, { opacity: 0.7, additive: true });
    }
    if (e.blind > 0) {
      e.blind = Math.max(0, e.blind - dt);
      if (e.blind <= 0 && e.isPlayer && dom.steamOverlay) dom.steamOverlay.classList.remove('show');
    }
    if (e.isPlayer && e.powerT > 0) { e.powerT -= dt; if (e.powerT <= 0) { e.powerT = 0; e.powerCharges = 0; } }
    // Soins de talents : budget par seconde (plafond de soin par seconde)
    e.healWindowT = (e.healWindowT || 0) + dt;
    if (e.healWindowT >= 1) { e.healWindowT -= 1; e.healWindowUsed = 0; }
    const regen = playerRegenOf(e);
    if (regen > 0 && e.hp < e.maxHp) healFromTalent(e, regen * dt);
    // Effet dans le temps (brûlure) : un seul par entité, jamais cumulable ; il faiblit avec le temps
    // et s'arrête net si la source meurt (contact rompu).
    if (e.dot) {
      const d = e.dot, src = d.src;
      if (!src || !src.alive || src.alt !== e.alt || dist2d(src.x, src.z, e.x, e.z) > 26) {
        e.dot = null;
      } else {
        d.time -= dt; d.tick -= dt;
        const fade = clamp(d.time / d.maxTime, 0, 1);
        if (d.tick <= 0) {
          d.tick = 0.5;
          const dmg = d.dps * 0.5 * (0.55 + 0.45 * fade) * damageMultFor(src, 'burn', e);
          const dealt = applyDamage(e, dmg, src, { kind: 'burn', canCrit: false });
          trackDamage('burn', dealt, src);
          if (state !== 'playing') return;
          if (dealt > 0 && e.alive) spawnRing(e.x, surfaceY(e.alt, e.x, e.z, e.y) + 0.6, e.z, 0xff9a52, 0.2, 0.9, 0.26, { opacity: 0.6, additive: true });
          if (!e.alive) continue;
        }
        if (d.time <= 0) e.dot = null;
      }
      if (!e.alive) continue;
    }
    // Bots : récupération lente hors combat (1,1 %/s après 6 s sans dégâts) pour éviter l'attrition passive.
    if (!e.isPlayer && e.hp < e.maxHp) {
      e.noDamageT += dt;
      if (e.noDamageT > 6) e.hp = Math.min(e.maxHp, e.hp + e.maxHp * 0.013 * dt);
    }
    if (e.isPlayer) {
      e.noDamageT += dt;
      // Récupération naturelle hors combat (plafonnée par healFromTalent) : 1,4 %/s après 5 s sans dégâts.
      if (e.noDamageT > 5 && e.hp < e.maxHp) healFromTalent(e, e.maxHp * 0.014 * dt);
      if (e.b.shieldCap > 0 && e.shield < e.b.shieldCap - 0.01) {
        e.shieldRecharge = Math.max(0, e.b.shieldRechargeTime - e.noDamageT);
        if (e.noDamageT >= e.b.shieldRechargeTime) {
          e.shield = e.b.shieldCap; e.shieldRecharge = 0;
          spawnRing(e.x, e.y + 0.3, e.z, 0x7de9ff, 0.4, 2.2, 0.45, { opacity: 0.8, additive: true });
        }
      } else if (e.b.shieldCap > 0) e.shieldRecharge = 0;
    }
  }
}

/* =====================================================================
   12. CRISTAUX : RAMASSAGE, AIMANT, APPARITION
   ===================================================================== */
function collectPickup(i, collector) {
  const p = pickups[i];
  pickups.splice(i, 1);
  if (p.trailKey) { const tp = trailPoints.find((t) => t.key === p.trailKey); if (tp) tp.respawnAt = gameTime + 35; }
  let val;
  if (collector.isPlayer) {
    // Vague 245 : XP de cristal lisible et fixe pour le joueur (les bots gardent l'ancien barème via p.value).
    // Les cristaux du didacticiel gardent leur valeur 125 XP pour ouvrir les cartes en quelques secondes.
    val = p._tutorial ? 125 : p.killDrop ? CRYSTAL_XP_KILL : (CRYSTAL_XP_PLAYER[p.alt] ?? 5);
    if (collector.b.lootPct > 0) val *= 1 + collector.b.lootPct;
  } else {
    val = p.value;
    // Moins d'XP des cristaux du niveau 0 après le niveau 5 : il faut monter ou éliminer.
    if (p.alt === 0 && collector.level >= 6) val *= 0.55;
    if (collector.b.lootPct > 0) val *= 1 + collector.b.lootPct;
  }
  if (collector.isPlayer) {
    tutComplete('crystal');
    sfx('crystal', { minGap: 35 });
    if (collector.charDef?.crystalHeal > 0) healFromTalent(collector, collector.charDef.crystalHeal);
  }
  gainXp(collector, val, collector.isPlayer ? 'crystal' : null);
}
function updatePickups(dt) {
  for (let i = pickups.length - 1; i >= 0; i--) {
    const p = pickups[i];
    p.phase += dt * 2.2; p.rot += dt * 1.4;
    if (p.temp) { p.expire -= dt; if (p.expire <= 0) pickups.splice(i, 1); }
  }
  for (const c of combatants) {
    if (!c.alive) continue;
    if (tut.active && !c.isPlayer) continue; // didacticiel : les mannequins ne ramassent pas les cristaux
    const pr = pickupRadiusOf(c);
    for (let i = pickups.length - 1; i >= 0; i--) {
      const p = pickups[i];
      if (p.alt !== c.alt) continue;
      const dx = c.x - p.x, dz = c.z - p.z, d = Math.hypot(dx, dz);
      // v148 : les cristaux laissés par les éliminations du joueur reviennent vers lui dans un rayon de 30 m
      // (les éliminations à distance, notamment à la Lance, ne laissent plus leur butin derrière).
      const rad = (p.temp && p.owner === c) ? Math.max(pr, 30) : pr;
      if (d > rad) continue;
      if (d < 1.02) { collectPickup(i, c); if (state !== 'playing') { syncPickupInstances(); return; } }
      else {
        const step = Math.min(d - 0.85, 18 * dt);
        p.x += (dx / d) * step; p.z += (dz / d) * step;
      }
    }
  }
  refillCrystals(dt);
  syncPickupInstances();
}

/* =====================================================================
   13. ENTRÉES, JOUEUR, DASH, PORTAILS, PIÈGES, COFFRE, BRUME, PULSES
   ===================================================================== */
/* ---------- Caméra FPS : lacet (yaw) et tangage (pitch). yaw = PI regarde vers -Z (centre de l'île). ---------- */
const camState = { yaw: Math.PI, pitch: 0, bobT: 0, recoil: 0, recoilVel: 0, lookId: null, lastLX: 0, lastLY: 0, lastPauseAt: 0, pendingUnlock: false, aimBlend: 0,
  topReady: false, pos: new THREE.Vector3(), look: new THREE.Vector3(), aimLine: null, aimLinePos: null };
/* Vue du dessus inclinée : élévation de la caméra mesurée depuis l'horizontale (55–65° demandés). */
const TOP_PITCH_DEG = 58;
const TOP_PITCH = TOP_PITCH_DEG * Math.PI / 180;
const TOP_DIST = 21.5, TOP_FOV = 50;
const input = { keys: new Set(), fire: false, autoFire: false, firePending: false, power: false, powerPending: false, joyX: 0, joyY: 0, joyId: null, simX: 0, simZ: 0, locked: false, aiming: false,
  mouseNdc: new THREE.Vector2(0, -0.12), mousePx: { x: innerWidth * 0.5, y: innerHeight * 0.34 }, mouseRawPx: { x: innerWidth * 0.5, y: innerHeight * 0.34 }, aimJoyX: 0, aimJoyY: 0, aimFiring: false, aimJoyId: null };
const tmpVec = new THREE.Vector3();
const aimPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
const raycaster = new THREE.Raycaster();
const PRECISION_CRIT_MULT = 1.75;
const BOT_PRECISION_CRIT_CHANCE = 0.06;
let mouseAimOff = false; // simulations : désactive la visée souris pour piloter par API
let mistTickT = 0;

function getMoveInput() {
  const k = input.keys;
  let mf = 0, mr = 0;
  if (k.has('KeyW') || k.has('KeyZ') || k.has('ArrowUp')) mf += 1;
  if (k.has('KeyS') || k.has('ArrowDown')) mf -= 1;
  if (k.has('KeyD') || k.has('ArrowRight')) mr += 1;
  if (k.has('KeyA') || k.has('KeyQ') || k.has('ArrowLeft')) mr -= 1;
  mf += -input.joyY; mr += input.joyX;
  const yaw = camState.yaw;
  const fx = Math.sin(yaw), fz = Math.cos(yaw), rx = -fz, rz = fx;
  let x = fx * mf + rx * mr, z = fz * mf + rz * mr;
  x += input.simX || 0; z += input.simZ || 0;
  const len = Math.hypot(x, z);
  if (len > 1) { x /= len; z /= len; }
  return { x, z, len: Math.min(1, len) };
}

function pickAutoTarget(e, range = 28) {
  let best = null, bestScore = Infinity;
  for (const t of combatants) {
    if (!t.alive || t === e || t.alt !== e.alt) continue;
    const d = dist2d(e.x, e.z, t.x, t.z);
    if (d > range) continue;
    const visible = hasLineOfSight(e.alt, e.x, e.z, t.x, t.z);
    const score = d + (visible ? 0 : 26) + (t.tier === 'legende' ? 1.5 : 0);
    if (score < bestScore) { bestScore = score; best = t; }
  }
  return best;
}

function computeMouseAim() {
  if (!player) return;
  // Souris au sol : le rayon écran coupe le plan horizontal du joueur ; le personnage vise et regarde ce point.
  aimPlane.constant = -(player.y + 0.15);
  raycaster.setFromCamera(input.mouseNdc, camera);
  const hit = raycaster.ray.intersectPlane(aimPlane, tmpVec);
  if (hit) {
    let tx = hit.x, tz = hit.z;
    const rr = Math.hypot(tx, tz); if (rr > 80) { tx *= 80 / rr; tz *= 80 / rr; }
    const dx = tx - player.x, dz = tz - player.z, d = Math.hypot(dx, dz);
    // v251 : la caméra reste fixe ; seule la visée au sol suit la souris (plus de rotation camera qui fait « bouger partout »).
    if (d > 0.35) { player.aimX = tx; player.aimZ = tz; }
  }
}
/* v251 : lissage de la souris (filtre exponentiel) — la visée au sol et le réticule suivent la souris sans crantage ni saut. */
const MOUSE_SMOOTH_TAU = 0.032;
function updateMouseAim(dt) {
  if (isTouchUi()) {
    input.mouseRawPx.x = innerWidth * 0.5; input.mouseRawPx.y = innerHeight * 0.42;
    input.mousePx.x = input.mouseRawPx.x; input.mousePx.y = input.mouseRawPx.y;
  } else {
    const dtM = Math.min(Math.max(dt || 0, 0), 0.033);
    const k = dtM > 0 ? 1 - Math.exp(-dtM / MOUSE_SMOOTH_TAU) : 0;
    const dx = input.mouseRawPx.x - input.mousePx.x, dy = input.mouseRawPx.y - input.mousePx.y;
    if (Math.abs(dx) < 0.015 && Math.abs(dy) < 0.015) { input.mousePx.x = input.mouseRawPx.x; input.mousePx.y = input.mouseRawPx.y; }
    else { input.mousePx.x += dx * k; input.mousePx.y += dy * k; }
  }
  input.mouseNdc.x = (input.mousePx.x / innerWidth) * 2 - 1;
  input.mouseNdc.y = -(input.mousePx.y / innerHeight) * 2 + 1;
}

function requestDash() {
  if (state !== 'playing' || !player || !player.alive) return;
  if (player.freeze > 0) return; // gelé : pas de dash
  const maxCharges = player.b.dashMaxCharges || 1;
  if ((player.dashCharges || 0) <= 0 || player.dashT > 0) return;
  const mv = getMoveInput();
  let dx = mv.x, dz = mv.z;
  if (Math.hypot(dx, dz) < 0.15) {
    // Vague 245 : en tactile, stick au repos, le dash suit l'orientation du personnage (la caméra ne tourne plus).
    if (isTouchUi() && Number.isFinite(player.facing)) { dx = Math.sin(player.facing); dz = Math.cos(player.facing); }
    else { dx = Math.sin(camState.yaw); dz = Math.cos(camState.yaw); }
    const d = Math.hypot(dx, dz) || 1; dx /= d; dz /= d;
  } else { const d = Math.hypot(dx, dz) || 1; dx /= d; dz /= d; }
  player.dashCharges = Math.max(0, (player.dashCharges ?? maxCharges) - 1);
  player.dashDirX = dx; player.dashDirZ = dz; player.dashT = 0.18;
  player.dashSpeed = 31 * (1 + (player.b.dashSpeedPct || 0));
  if (player.dashCd <= 0) { player.dashCd = getDashMax(player); player.dashCdMax = player.dashCd; }
  player.invuln = Math.max(player.invuln, 0.28);
  spawnRing(player.x, player.y + 0.12, player.z, 0x7df3ff, 0.5, 2.6, 0.34, { opacity: 0.8, additive: true });
  // Dash élémentaire : une onde de 2,8 m se déclenche au départ du dash, selon le 1er élément équipé.
  if (player.pw && player.pw.dashElem) {
    const rank = player.pw.dashElem, r = 2.8 + 0.5 * (rank - 1), el = player.loadout[0];
    const dmg = (rank >= 2 ? 16 : 11) * levelFactor(player);
    spawnRing(player.x, player.y + 0.15, player.z, ELEMENTS[el].hex, 0.4, r, 0.4, { opacity: 0.9, additive: true });
    for (const t of combatants) {
      if (!t.alive || t === player || t.alt !== player.alt) continue;
      if (dist2d(player.x, player.z, t.x, t.z) > r + t.radius) continue;
      const dealt = hitWithEffects(player, t, dmg, { kind: el, ignite: el === 'feu', canCrit: false });
      if (dealt > 0 && t.alive) {
        if (el === 'feu') applyIgnite(t, player, 4 * levelFactor(player), 2.0);
        else if (el === 'eau') {
          slowEntity(t, 1.2, 0.6);
          const dx = t.x - player.x, dz = t.z - player.z, dl = Math.hypot(dx, dz) || 1;
          moveEntity(t, (dx / dl) * 1.6, (dz / dl) * 1.6, 0.35); // v151 : poussée avec collisions (poteaux, rampes, rochers)
          if (!t.alive) break;
        } else player.dashCd = Math.max(0, player.dashCd - 0.35 * getDashMax(player));
      }
    }
  }
  sfx('dash');
  tutComplete('dash');
}

function checkPortals(e) {
  if (e.portalCd > 0) return false;
  if (!e.isPlayer && !botClimbOpen(e)) return false; // v241 : pas de portail avant la vague de montée du bot
  if (e.isPlayer && tutorialBlocksClimb()) return false;
  for (const p of PORTALS) {
    if (p.alt !== e.alt) continue;
    if (dist2d(e.x, e.z, p.x, p.z) > 1.38) continue;
    spawnRing(p.x, LEVEL_Y[p.alt] + 0.2, p.z, p.color, 0.3, 3.0, 0.5, { opacity: 0.9, additive: true });
    e.x = p.tx; e.z = p.tz; e.alt = p.toAlt; e.y = LEVEL_Y[p.toAlt]; e.onRamp = null; e.portalCd = PORTAL_COOLDOWN; e.dashT = 0; e.fallDrop = 0;
    onAltitudeChanged(e, false);
    spawnRing(e.x, e.y + 0.2, e.z, p.color, 3.2, 0.4, 0.55, { opacity: 0.85, additive: true });
    if (e.isPlayer) { cameraShake = Math.min(1, cameraShake + 0.18); sfx('portal'); } else sfxAt('portal', e.x, e.z, e.alt, 0.5);
    if (e.ai) { e.ai.think = 0.15; e.ai.targetId = null; e.ai.goal = 'crystal'; e.ai.goalX = e.x; e.ai.goalZ = e.z; }
    return true;
  }
  return false;
}

function checkTraps(e) {
  if (tut.active || e.alt !== 1 || e.trapCd > 0) return;
  for (const t of TRAPS) {
    if (dist2d(e.x, e.z, t.x, t.z) > t.r) continue;
    e.trapCd = 0.8;
    t.flash = 1;
    spawnRing(t.x, LEVEL_Y[1] + 0.2, t.z, 0xff6c8c, 2.3, 0.5, 0.34, { opacity: 0.9, additive: true });
    const trapDmg = Math.round(Math.max(9, 4 + 0.035 * e.maxHp));
    applyDamage(e, trapDmg, null, { kind: 'trap', fromX: t.x, fromZ: t.z, fromY: LEVEL_Y[1] + 0.7 });
    break;
  }
}

/* ---------- Coffre du sommet (refonte session 2) : rester 5 s seul dans le cercle au sol ---------- */
function chestOccupants() {
  const list = [];
  for (const e of combatants) {
    if (!e.alive || e.alt !== 2) continue;
    if (dist2d(e.x, e.z, CHEST.x, CHEST.z) <= CHEST.ringR) list.push(e);
  }
  return list;
}
/* Un seul progresse à la fois ; plusieurs dans le cercle = pause ; sortir = pause sans remise à zéro ; les dégâts n'annulent rien. */
function updateChest(dt) {
  if (state !== 'playing') return;
  if (CHEST.opened) { if (chestRingGroup) chestRingGroup.visible = false; return; }
  if (!chestRingGroup) return;
  const occ = chestOccupants();
  const alone = occ.length === 1 ? occ[0] : null;
  CHEST.paused = occ.length > 1;
  // Un bot seul ne fait progresser le coffre que s'il est venu pour ça (goal 'chest') et après le début de partie ; sinon rien n'avance.
  // v192 : en plus, le bot doit être tranquille — aucune cible ennemie à moins de 9,5 m de lui, et aucun coup reçu depuis 1,5 s.
  let botCalm = true;
  if (alone && !alone.isPlayer) {
    const tgt = alone.ai ? getEntityById(alone.ai.targetId) : null;
    // v203 : seule une cible réellement visible à moins de 6 m empêche d'ouvrir (le coffre au centre peut masquer la vue : sans ça, un bot tournait en rond sans jamais progresser).
    if (tgt && tgt.alive && tgt.alt === 2 && dist2d(alone.x, alone.z, tgt.x, tgt.z) < 9.5 && botCanSee(alone, tgt)) botCalm = false;
    if (alone.lastHitT != null && gameTime - alone.lastHitT < 1.2) botCalm = false;
  }
  const botCanProgress = !alone || alone.isPlayer || (gameTime >= 70 && alone.ai && alone.ai.goal === 'chest' && botCalm);
  // v193 : l'ouverture appartient à celui qui l'a lancée depuis zéro ; un bot ne poursuit pas l'ouverture d'un autre.
  // v204 : sans propriétaire (progression à zéro), n'importe qui seul dans le cercle peut lancer l'ouverture ; le joueur peut reprendre une ouverture de bot abandonnée.
  const ownerOk = !!alone && (alone.isPlayer || CHEST.owner == null || CHEST.owner === alone.id);
  // v198 : un coup reçu par l'ouvreur (joueur ou bot) interrompt la progression pendant 0,9 s, sans rien annuler.
  const reeling = !!alone && alone.lastHitT != null && gameTime - alone.lastHitT < 0.9;
  const canProgress = !!(alone && ownerOk && botCanProgress && !reeling);
  if (canProgress) {
    CHEST.pausedSoftT = 0; CHEST.emptyT = 0;
    const was = CHEST.prog;
    if (was <= 0.001 || (alone.isPlayer && CHEST.owner !== alone.id)) CHEST.owner = alone.id;
    CHEST.prog = Math.min(CHEST.holdT, CHEST.prog + dt);
    CHEST.by = alone.id; CHEST.byName = alone.id;
    if (was <= 0.001 && CHEST.startedBy !== alone.id) {
      CHEST.startedBy = alone.id;
      const d = player && player.alive ? Math.round(dist2d(player.x, player.z, CHEST.x, CHEST.z)) : null;
      if (alone.isPlayer) showToast('Ouverture du coffre commencée ! Restez dans le cercle 5 s.', 'gold');
      else if (player && player.alive) showToast(`${alone.name} ouvre le coffre au sommet — à ${d} m de vous${player.alt < 2 ? ' (montez !)' : ''}`, 'danger');
    }
    if (CHEST.prog >= CHEST.holdT) { openChest(alone); return; }
  } else if (occ.length === 0) {
    CHEST.pausedSoftT = (CHEST.pausedSoftT || 0) + dt;
    CHEST.emptyT = (CHEST.emptyT || 0) + dt;
    if (CHEST.pausedSoftT > 1.5) { CHEST.startedBy = null; CHEST.pausedSoftT = 0; }
    // v193 : ouverture abandonnée — personne dans le cercle pendant 5 s → la progression retombe à zéro (une sortie courte reste en pause sans remise à zéro).
    if (CHEST.prog > 0 && CHEST.emptyT > 5) {
      CHEST.prog = 0; CHEST.owner = null; CHEST.startedBy = null; CHEST.emptyT = 0;
      if (player && player.alive) showToast('Ouverture du coffre abandonnée : la progression est retombée à zéro.', 'info');
    }
  } else {
    CHEST.emptyT = 0;
    CHEST.pausedSoftT = 0; // contesté par plusieurs (ou bot présent sans venir ouvrir) : la progression attend
  }
  // v193 : si l'ouvreur meurt ou disparaît (change d'étage), son ouverture est abandonnée.
  if (!CHEST.opened && CHEST.prog > 0 && CHEST.owner != null) {
    const ow = getEntityById(CHEST.owner);
    if (!ow || !ow.alive || ow.alt !== 2) {
      CHEST.prog = 0; CHEST.owner = null; CHEST.startedBy = null; CHEST.emptyT = 0;
      if (player && player.alive) showToast('Ouverture du coffre abandonnée : la progression est retombée à zéro.', 'info');
    }
  }
  const u = clamp(CHEST.prog / CHEST.holdT, 0, 1);
  // v266 : le cercle du coffre est masqué quand le joueur est sous le sommet.
  chestRingGroup.visible = !tierAbovePlayer(2);
  if (!chestRingGroup.visible) return;
  chestCircleRing.material.color.setHex(CHEST.paused ? 0xff8a5a : 0xffd67d);
  chestCircleRing.material.opacity = 0.5 + 0.32 * Math.abs(Math.sin(gameTime * 3));
  chestFillDisc.material.opacity = 0.06 + 0.22 * u;
  chestFillDisc.material.color.setHex(CHEST.paused ? 0xff8a5a : 0xffd67d);
  chestProgressRing.visible = u > 0.001;
  chestProgressRing.scale.setScalar(Math.max(0.6, 0.6 + (CHEST.ringR - 0.7) * u));
  chestProgressRing.material.color.setHex(CHEST.paused ? 0xff8a5a : 0xfff0b0);
  chestProgressRing.material.opacity = CHEST.paused ? 0.5 + 0.35 * Math.abs(Math.sin(gameTime * 9)) : 0.9;
}

function openChest(e) {
  if (CHEST.opened) return;
  CHEST.opened = true; CHEST.by = e.id; CHEST.openT = 0; CHEST.byName = e.id;
  if (chestBeam) chestBeam.visible = false;
  if (chestRingGroup) chestRingGroup.visible = false;
  if (chestGlow) chestGlow.material.opacity = 0.16;
  if (chestGroup) chestGroup.visible = false; // le coffre disparaît avec son faisceau
  spawnRing(CHEST.x, LEVEL_Y[2] + 0.35, CHEST.z, 0xffd67d, 0.6, 7.5, 0.8, { opacity: 0.95, additive: true });
  spawnRing(CHEST.x, LEVEL_Y[2] + 0.2, CHEST.z, 0x8ff5ff, 0.3, 4.5, 0.65, { opacity: 0.8, additive: true });
  addBurst(CHEST.x, LEVEL_Y[2] + 1.4, CHEST.z, 0xffe2a0, 1.0, 7.0, 0.7, 0.9);
  if (e.isPlayer) {
    // Récompense : soin complet, bouclier temporaire, puis 3 cartes au bas de l'écran sans pause.
    e.hp = e.maxHp;
    addTempShield(e, 45, 25);
    sfx('chest'); tutComplete('chest'); flashScreen('gold'); cameraShake = Math.min(1, cameraShake + 0.3);
    gainXp(e, CHEST_XP, 'chest'); // Vague 245 : le coffre donne aussi +100 XP
    showToast(`Coffre d’Aether ouvert ! +${CHEST_XP} XP, soin complet, bouclier temporaire +45 (25 s) et 3 cartes de récompense.`, 'gold');
    scheduleUlt(0.45, () => {
      if (state !== 'playing' || !player || !player.alive || offerMode === 'chest') return;
      if (currentOffer.length) pendingChestOffer = true; else presentTalentOffer('chest');
    });
  } else {
    e.hp = e.maxHp; e.shield = Math.max(e.shield || 0, 45);
    if (player && player.alive) showToast(`Le coffre du sommet a été ouvert par ${e.name}${player.alt < 2 ? ' — montez vite !' : ''}`, 'danger');
  }
}

function handleEntityInteractions(e) {
  if (!e.alive) return;
  checkPortals(e);
  if (!e.alive) return;
  checkTraps(e);
}

/* =====================================================================
   Refonte session 2 : objectifs par altitude — relique des terrasses, pluie de cristaux
   ===================================================================== */
let relicGroup = null, relicBeam = null, rainBeamGroup = null, rainBeam = null, rainBeamCore = null;
function buildRelicSite() {
  if (relicGroup) return;
  const pt = clampToWalkablePoint(RELIC.alt, RELIC.x, RELIC.z, 1.6);
  const safe = pushOutObstacles(RELIC.alt, pt.x, pt.z, 2.2);
  RELIC.x = safe.x; RELIC.z = safe.z;
  const gy = surfaceY(RELIC.alt, RELIC.x, RELIC.z);
  relicGroup = new THREE.Group(); relicGroup.position.set(RELIC.x, gy, RELIC.z);
  const base = new THREE.Mesh(new THREE.CylinderGeometry(1.15, 1.45, 0.35, 10), mat(0x31566a, { emissive: 0x1c4a5a, emissiveIntensity: 0.6 })); base.position.y = 0.18; base.castShadow = false; relicGroup.add(base);
  const ring = new THREE.Mesh(GEO.ringUnit, basic(0x7dffd2, { transparent: true, opacity: 0.75, side: THREE.DoubleSide, depthWrite: false })); ring.rotation.x = -Math.PI / 2; ring.position.y = 0.05; ring.scale.setScalar(RELIC.r + 0.3); ring.castShadow = false; relicGroup.add(ring);
  const gem = new THREE.Mesh(GEO.octa, mat(0x9fffe6, { emissive: 0x46f0c0, emissiveIntensity: 0.9 })); gem.position.y = 1.65; gem.scale.set(0.5, 0.8, 0.5); gem.castShadow = false; relicGroup.add(gem); relicGroup.userData.gem = gem;
  const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex, color: 0x7dffd2, transparent: true, opacity: 0.6, depthWrite: false, blending: THREE.AdditiveBlending })); sp.position.y = 1.65; sp.scale.set(3.6, 3.6, 1); relicGroup.add(sp);
  relicBeam = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.7, 11, 12, 1, true), basic(0x7dffd2, { transparent: true, opacity: 0.14, side: THREE.DoubleSide, depthWrite: false, blending: THREE.AdditiveBlending })); relicBeam.position.y = 5.6; relicBeam.castShadow = false; relicGroup.add(relicBeam);
  envGroup.add(relicGroup);
}
function resetCrystalRainBeam() {
  if (rainBeamGroup) { disposeObject3D(rainBeamGroup); if (rainBeamGroup.parent) rainBeamGroup.parent.remove(rainBeamGroup); }
  rainBeamGroup = null; rainBeam = null; rainBeamCore = null;
}
function buildCrystalRainBeam() {
  resetCrystalRainBeam();
  const gy = surfaceY(CRYSTAL_RAIN.alt, CRYSTAL_RAIN.x, CRYSTAL_RAIN.z);
  rainBeamGroup = new THREE.Group(); rainBeamGroup.position.set(CRYSTAL_RAIN.x, gy, CRYSTAL_RAIN.z);
  // Faisceau violet/cyan de la pluie de cristaux : couleur et forme différentes du faisceau doré du coffre.
  rainBeam = new THREE.Mesh(new THREE.CylinderGeometry(1.15, 2.3, 18, 16, 1, true), basic(0xb48cff, { transparent: true, opacity: 0.14, side: THREE.DoubleSide, depthWrite: false, blending: THREE.AdditiveBlending })); rainBeam.position.y = 9; rainBeam.castShadow = false; rainBeamGroup.add(rainBeam);
  rainBeamCore = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.5, 18, 10, 1, true), basic(0x9ff2ff, { transparent: true, opacity: 0.3, side: THREE.DoubleSide, depthWrite: false, blending: THREE.AdditiveBlending })); rainBeamCore.position.y = 9; rainBeamCore.castShadow = false; rainBeamGroup.add(rainBeamCore);
  const r = new THREE.Mesh(GEO.ringUnit, basic(0xb48cff, { transparent: true, opacity: 0.6, side: THREE.DoubleSide, depthWrite: false })); r.rotation.x = -Math.PI / 2; r.position.y = 0.1; r.scale.setScalar(14); r.castShadow = false; rainBeamGroup.add(r);
  envGroup.add(rainBeamGroup);
}
const RAIN_ALT_NAMES = ['les jardins (altitude 0)', 'les terrasses (altitude 1)', 'le sommet (altitude 2)'];
function pickCrystalRainSpot() {
  const alt = CRYSTAL_RAIN.forcedAlt != null ? CRYSTAL_RAIN.forcedAlt : (grandom() < 0.45 ? 1 : (grandom() < 0.55 ? 0 : 2));
  CRYSTAL_RAIN.alt = alt;
  let sx, sz;
  if (alt === 2) { sx = -13; sz = 9; } else if (alt === 1) { sx = 0; sz = 34; } else { sx = 26; sz = 25; }
  const pt = clampToWalkablePoint(alt, sx, sz, 1.2);
  CRYSTAL_RAIN.x = pt.x; CRYSTAL_RAIN.z = pt.z;
}
function buildShrineSites() {
  if (shrineVisuals.length) return;
  for (const s of SHRINES) {
    const pt = clampToWalkablePoint(s.alt, s.x, s.z, 1.6);
    const safe = pushOutObstacles(s.alt, pt.x, pt.z, 2.2);
    s.x = safe.x; s.z = safe.z;
    const gy = surfaceY(s.alt, s.x, s.z);
    const g = new THREE.Group(); g.position.set(s.x, gy, s.z);
    const base = new THREE.Mesh(new THREE.CylinderGeometry(0.85, 1.15, 0.38, 8), mat(0x2a3a52, { emissive: 0x152c3a, emissiveIntensity: 0.65 })); base.position.y = 0.19; base.castShadow = false; g.add(base);
    const pillar = new THREE.Mesh(new THREE.CylinderGeometry(0.36, 0.5, 1.25, 6), mat(0x40506a, { emissive: s.hex, emissiveIntensity: 0.22 })); pillar.position.y = 0.95; pillar.castShadow = false; g.add(pillar);
    const ring = new THREE.Mesh(GEO.ringUnit, basic(s.hex, { transparent: true, opacity: 0.75, side: THREE.DoubleSide, depthWrite: false })); ring.rotation.x = -Math.PI / 2; ring.position.y = 0.06; ring.scale.setScalar(s.r + 0.35); ring.castShadow = false; g.add(ring);
    const gem = new THREE.Mesh(GEO.octa, mat(s.hex, { emissive: s.hex, emissiveIntensity: 0.85 })); gem.position.y = 1.95; gem.scale.set(0.42, 0.68, 0.42); gem.castShadow = false; g.add(gem);
    const halo = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex, color: s.hex, transparent: true, opacity: 0.55, depthWrite: false, blending: THREE.AdditiveBlending })); halo.position.y = 1.95; halo.scale.set(3.2, 3.2, 1); g.add(halo);
    const beam = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.48, 9, 10, 1, true), basic(s.hex, { transparent: true, opacity: 0.14, side: THREE.DoubleSide, depthWrite: false, blending: THREE.AdditiveBlending })); beam.position.y = 4.6; beam.castShadow = false; g.add(beam);
    envGroup.add(g);
    shrineVisuals.push({ group: g, gem, halo, ring, beam });
  }
}
function claimShrine(s) {
  if (!s.active || !player || !player.alive) return;
  s.active = false; s.cd = s.cdMax;
  const y = surfaceY(s.alt, s.x, s.z);
  spawnRing(s.x, y + 0.2, s.z, s.hex, 0.4, 4.2, 0.6, { opacity: 0.9, additive: true });
  spawnRing(s.x, y + 0.18, s.z, 0xffffff, 3.2, 0.5, 0.5, { opacity: 0.85 });
  addBurst(s.x, y + 1.5, s.z, s.hex, 0.7, 4.6, 0.55, 0.85);
  sfx('talent'); flashScreen('gold'); cameraShake = Math.min(1, cameraShake + 0.18);
  if (s.id === 'fury') {
    player.shrineFuryT = s.buff;
    showToast(`Autel de Fureur : +25 % de dégâts pendant ${s.buff} s !`, 'gold');
  } else if (s.id === 'haste') {
    player.shrineHasteT = s.buff;
    showToast(`Autel de Célérité : +20 % de vitesse et −25 % de recharge pendant ${s.buff} s !`, 'gold');
  } else {
    player.hp = Math.min(player.maxHp, player.hp + 0.28 * player.maxHp);
    addTempShield(player, 20, 12);
    showToast('Autel de Vie : +28 % de PV et bouclier de 20 pendant 12 s !', 'gold');
  }
}
function updateShrines(dt) {
  buildShrineSites();
  for (let i = 0; i < SHRINES.length; i++) {
    const s = SHRINES[i], v = shrineVisuals[i];
    if (!s.active) {
      s.cd -= dt;
      if (s.cd <= 0) { s.cd = 0; if (!mapActive) { s.active = true; if (player && player.alive) showToast(`${s.name} réapparaît.`, 'good'); } }
    }
    if (v) {
      v.group.visible = s.active && !tierAbovePlayer(s.alt); // v266 : autel d'un étage caché masqué
      if (v.group.visible) {
        const t = gameTime * 2.1 + i * 1.7;
        v.gem.rotation.y += dt * 1.7; v.gem.position.y = 1.95 + Math.sin(t) * 0.14;
        v.ring.material.opacity = 0.62 + 0.18 * Math.sin(t * 1.3);
        v.beam.material.opacity = 0.10 + 0.05 * Math.sin(t * 1.5);
        v.halo.material.opacity = 0.48 + 0.12 * Math.sin(t);
      }
    }
    if (s.active && player && player.alive && !player.onRamp && player.alt === s.alt && dist2d(player.x, player.z, s.x, s.z) <= s.r) claimShrine(s);
  }
}
function bountyTarget() { const b = bots.find((x) => x.id === BOUNTY.targetId); return b && b.alive ? b : null; }
function startBounty() {
  if (BOUNTY.active || BOUNTY.done || !player || !player.alive) return false;
  // v249 : la prime vise une cible accessible — même étage que le joueur, dans la zone sûre, de niveau proche du sien.
  const lvl = player.level || 0;
  const tierOrder = lvl <= 2 ? ['novice', 'adepte', 'champion', 'legende'] : lvl <= 4 ? ['adepte', 'novice', 'champion', 'legende'] : ['champion', 'legende', 'adepte', 'novice'];
  const safeR = Math.max(4, mist.current - 2.5);
  const onAlt = bots.filter((b) => b.alive && !b._dummy && b.alt === player.alt && !b.onRamp && Math.hypot(b.x, b.z) <= safeR);
  if (!onAlt.length) {
    if (!bots.some((b) => b.alive && !b._dummy)) { BOUNTY.done = true; return false; }
    BOUNTY.nextAt = gameTime + 8; return false; // personne d'accessible pour l'instant : nouvel essai dans 8 s
  }
  let target = null;
  for (const tier of tierOrder) {
    const pool = onAlt.filter((b) => b.tier === tier);
    if (!pool.length) continue;
    pool.sort((a, b) => {
      const da = Math.hypot(a.x - player.x, a.z - player.z), db = Math.hypot(b.x - player.x, b.z - player.z);
      return ((da > 28 ? 1 : 0) - (db > 28 ? 1 : 0)) || (da - db) || (b.level - a.level) || (a.id - b.id);
    });
    target = pool[0]; break;
  }
  if (!target) { BOUNTY.nextAt = gameTime + 8; return false; }
  BOUNTY.active = true; BOUNTY.targetId = target.id; target.bounty = true;
  if (target.np && target.np.root) {
    target.np.root.classList.add('bounty');
    const nameEl = target.np.root.querySelector('.np-name');
    if (nameEl && !nameEl.querySelector('.np-bounty')) { const tag = document.createElement('span'); tag.className = 'np-bounty'; tag.textContent = 'Prime'; nameEl.appendChild(tag); target.np.bountyTag = tag; }
  }
  showToast(`Prime de l’arène : éliminez ${target.name} (${(TIERS[target.tier] || TIERS.novice).label}) pour un butin garanti !`, 'gold');
  sfx('portal');
  return true;
}
function finishBounty(target, byPlayer) {
  if (!BOUNTY.active || BOUNTY.targetId !== target.id) return;
  BOUNTY.active = false; target.bounty = false;
  const np = target.np; if (np && np.root) np.root.classList.remove('bounty');
  BOUNTY.kills += byPlayer ? 1 : 0;
  BOUNTY.nextAt = gameTime + BOUNTY.delay;
  if (byPlayer && player && player.alive) {
    player.hp = Math.min(player.maxHp, player.hp + player.maxHp * 0.15);
    const y = surfaceY(target.alt, target.x, target.z, target.y);
    spawnRing(target.x, y + 0.18, target.z, 0xffd67d, 0.5, 5.2, 0.75, { opacity: 0.95, additive: true });
    addBurst(target.x, y + 1.4, target.z, 0xffd67d, 0.8, 5.4, 0.65, 0.9);
    flashScreen('gold'); sfx('chest');
    showToast('Prime accomplie ! +15 % PV.', 'gold');
  } else if (player && player.alive) {
    showToast('La prime de l’arène est terminée : la cible est tombée avant vous.', 'info');
  }
}
function updateBounty() {
  if (BOUNTY.active) {
    if (!bountyTarget()) { BOUNTY.active = false; BOUNTY.nextAt = gameTime + BOUNTY.delay; }
    return;
  }
  if (!BOUNTY.done && gameTime >= BOUNTY.nextAt) startBounty();
}

function updateObjectives(dt) {
  if (state !== 'playing' || tut.active) return;
  // v259 : les maps n'ont ni relique ni prime : rien à réactiver ici.
  if (mapActive) { if (relicGroup) relicGroup.visible = false; const bb = $('bounty-marker'); if (bb) bb.classList.add('hidden'); return; }
  // Relique temporaire des terrasses : disponible, ramassée par le joueur, puis réapparaît après 45 s.
  buildRelicSite();
  if (!RELIC.active) { RELIC.cooldown -= dt; if (RELIC.cooldown <= 0) { RELIC.active = true; if (relicGroup) relicGroup.visible = true; if (player && player.alive) showToast('La relique des terrasses est de retour.', 'good'); } }
  if (relicGroup) {
    relicGroup.visible = RELIC.active && !tierAbovePlayer(RELIC.alt); // v266 : relique des terrasses masquée depuis le dessous
    const gem = relicGroup.userData.gem; if (gem) { gem.rotation.y += dt * 1.8; gem.position.y = 1.65 + Math.sin(gameTime * 2.4) * 0.16; }
    if (relicBeam) relicBeam.material.opacity = 0.11 + 0.05 * Math.sin(gameTime * 2.6);
  }
  if (RELIC.active && player && player.alive && player.alt === RELIC.alt && !player.onRamp && dist2d(player.x, player.z, RELIC.x, RELIC.z) <= RELIC.r) {
    RELIC.active = false; RELIC.cooldown = RELIC.respawn; if (relicGroup) relicGroup.visible = false;
    player.relicT = RELIC.buffT;
    player.hp = Math.min(player.maxHp, player.hp + 0.15 * player.maxHp);
    spawnRing(RELIC.x, surfaceY(RELIC.alt, RELIC.x, RELIC.z) + 0.2, RELIC.z, 0x7dffd2, 0.4, 4.0, 0.6, { opacity: 0.9, additive: true });
    sfx('talent'); flashScreen('gold');
    showToast('Relique temporaire : +20 % de dégâts, +12 % de vitesse et +15 % de vie pendant 20 s !', 'gold');
  } else if (RELIC.active && bots.length) {
    // Refonte session 3 : un bot blessé à l'altitude 1 peut consommer la relique pour se soigner (soin des terrasses).
    for (const b of bots) {
      if (!b.alive || b._dummy || b.alt !== RELIC.alt || b.onRamp || b.hp >= b.maxHp * 0.72) continue;
      if (dist2d(b.x, b.z, RELIC.x, RELIC.z) > RELIC.r + 0.7) continue;
      RELIC.active = false; RELIC.cooldown = RELIC_BOT_RESPAWN; if (relicGroup) relicGroup.visible = false; b._relicHeals = (b._relicHeals || 0) + 1;
      b.hp = Math.min(b.maxHp, b.hp + 0.35 * b.maxHp);
      spawnRing(RELIC.x, surfaceY(RELIC.alt, RELIC.x, RELIC.z) + 0.2, RELIC.z, 0x7dffd2, 0.4, 4.0, 0.6, { opacity: 0.9, additive: true });
      break;
    }
  }
  if (player && player.relicT > 0) { player.relicT = Math.max(0, player.relicT - dt); if (player.relicT === 0 && player.alive) showToast('Relique temporaire terminée.', 'info'); }
  // Un seul événement en plus : la pluie de cristaux vers 2 minutes, annoncée par un faisceau violet distinct de celui du coffre.
  if (!CRYSTAL_RAIN.done && !CRYSTAL_RAIN.active && gameTime >= CRYSTAL_RAIN.at) {
    pickCrystalRainSpot(); CRYSTAL_RAIN.active = true; CRYSTAL_RAIN.t = 0; CRYSTAL_RAIN.spawnT = 0; CRYSTAL_RAIN.count = 0;
    buildCrystalRainBeam(); sfx('portal');
    if (player && player.alive) showToast(`Pluie de cristaux sur ${RAIN_ALT_NAMES[CRYSTAL_RAIN.alt]} ! Suivez le faisceau violet.`, 'gold');
  }
  if (CRYSTAL_RAIN.active) {
    if (rainBeamGroup) rainBeamGroup.visible = !tierAbovePlayer(CRYSTAL_RAIN.alt); // v266 : faisceau masqué depuis le dessous
    CRYSTAL_RAIN.t += dt; CRYSTAL_RAIN.spawnT -= dt;
    if (rainBeam) { rainBeam.rotation.y += dt * 0.7; rainBeam.material.opacity = 0.11 + 0.06 * Math.sin(gameTime * 3.1); }
    if (rainBeamCore) rainBeamCore.material.opacity = 0.24 + 0.1 * Math.sin(gameTime * 4.3);
    if (CRYSTAL_RAIN.spawnT <= 0 && CRYSTAL_RAIN.count < 46) {
      CRYSTAL_RAIN.spawnT = 0.55;
      const a = rand(TAU), rr = Math.sqrt(grandom()) * 15;
      const pt = clampToWalkablePoint(CRYSTAL_RAIN.alt, CRYSTAL_RAIN.x + Math.cos(a) * rr, CRYSTAL_RAIN.z + Math.sin(a) * rr, 0.6);
      spawnPickup(CRYSTAL_RAIN.alt, pt.x, pt.z, crystalBaseXp(CRYSTAL_RAIN.alt) * 1.1, { temp: true });
      CRYSTAL_RAIN.count++;
      if (CRYSTAL_RAIN.count === 1 || CRYSTAL_RAIN.count % 6 === 0) spawnRing(pt.x, surfaceY(CRYSTAL_RAIN.alt, pt.x, pt.z) + 0.2, pt.z, 0xb48cff, 0.3, 1.6, 0.4, { opacity: 0.85, additive: true });
    }
    if (CRYSTAL_RAIN.t >= CRYSTAL_RAIN.dur) {
      CRYSTAL_RAIN.active = false; CRYSTAL_RAIN.done = true;
      resetCrystalRainBeam();
      if (player && player.alive) showToast('La pluie de cristaux est terminée.', 'info');
    }
  }
  updateShrines(dt);
  updateBounty();
}

function updatePlayer(dt) {
  const p = player;
  if (!p || !p.alive) return;
  updateCharPowers(dt);
  // Bouclier temporaire du coffre : +45 PV absorbés pendant 25 s, puis il se dissipe.
  if ((p.shrineFuryT || 0) > 0) p.shrineFuryT = Math.max(0, p.shrineFuryT - dt);
  if ((p.shrineHasteT || 0) > 0) p.shrineHasteT = Math.max(0, p.shrineHasteT - dt);
  if (p.tempShieldT > 0) {
    p.tempShieldT -= dt;
    if (p.tempShieldT <= 0) { p.tempShieldT = 0; p.shield = Math.max(0, p.shield - (p.tempShield || 0)); p.tempShield = 0; showToast('Bouclier temporaire dissipé.', 'info'); }
  }
  // v253 : plus de saut (bouton et commandes retirés). La physique verticale reste pour les projections de sorts (géyser).
  if (!p.grounded || p.airY > 0) {
    p.jumpV -= 25 * dt; p.airY = (p.airY || 0) + p.jumpV * dt;
    if (p.airY <= 0) { p.airY = 0; p.jumpV = 0; p.grounded = true; }
  }
  const mv = getMoveInput();
  if (p.dashT > 0) {
    p.dashT -= dt;
    const px0 = p.x, pz0 = p.z;
    moveEntity(p, p.dashDirX * p.dashSpeed * dt, p.dashDirZ * p.dashSpeed * dt, dt);
    if (vrand() < 0.75) spawnRing(px0, p.y + 0.1, pz0, 0x7df3ff, 0.25, 0.85, 0.25, { opacity: 0.45, additive: true });
  } else if (mv.len > 0.04) {
    const precise = input.aiming && !isTouchUi();
    const sp = moveSpeedOf(p) * (precise ? 0.62 : 1); // visée précise : déplacement plus lent
    moveEntity(p, mv.x * sp * dt, mv.z * sp * dt, dt);
    camState.bobT += dt * 7.4 * mv.len;
  }
  // Visée : souris au sol sur PC ; sur téléphone, le stick GAUCHE déplace ET oriente le personnage, la caméra reste fixe (nord en haut).
  if (isTouchUi()) {
    camState.yaw = Math.PI;
    input.mouseRawPx.x = innerWidth * 0.5; input.mouseRawPx.y = innerHeight * 0.42;
    input.mousePx.x = innerWidth * 0.5; input.mousePx.y = innerHeight * 0.42;
    if (mv.len > 0.08) {
      const wantFace = Math.atan2(mv.x, mv.z);
      p.facing = normAngle(p.facing + normAngle(wantFace - p.facing) * Math.min(1, dt * 14));
      p.touchFacing = p.facing;
      if (tut.active && !tut.flags.look) { tut.lookAcc += dt * 60 * mv.len; if (tut.lookAcc > 30) tutComplete('look'); }
    }
    const fy = Number.isFinite(p.facing) ? p.facing : Math.PI;
    p.aimX = p.x + Math.sin(fy) * 14; p.aimZ = p.z + Math.cos(fy) * 14;
  } else if (!mouseAimOff) {
    computeMouseAim();
  } else {
    // Tests / simulations : la visée vient de setAimPoint / setLook / lookAt, pas de la souris.
    if (!Number.isFinite(p.aimX) || !Number.isFinite(p.aimZ)) { p.aimX = p.x + Math.sin(camState.yaw) * 12; p.aimZ = p.z + Math.cos(camState.yaw) * 12; }
    if (photoFaceAngle != null) {
      // v251 delta (captures uniquement) : fige l'orientation du personnage et la caméra au sud pour voir face / dos / profil.
      p.aimX = p.x + Math.sin(photoFaceAngle) * 14; p.aimZ = p.z + Math.cos(photoFaceAngle) * 14; p.facing = photoFaceAngle;
      camState.yaw = photoYaw;
    } else camState.yaw = Math.atan2(p.aimX - p.x, p.aimZ - p.z);
  }
  p.facing = Math.atan2(p.aimX - p.x, p.aimZ - p.z);
  // v147 : déblocage si le joueur est coincé dans une falaise ou un obstacle (téléportation, dash, chute).
  if (!p.onRamp) {
    if (p.alt < 2) { const rr0 = Math.hypot(p.x, p.z); if (rr0 < CLIFF_RMIN[p.alt]) { const k = CLIFF_RMIN[p.alt] / Math.max(rr0, 0.001); p.x *= k; p.z *= k; } }
    const pushed = pushOutObstacles(p.alt, p.x, p.z, p.radius);
    if (Math.hypot(pushed.x - p.x, pushed.z - p.z) > 0.001) { p.x = pushed.x; p.z = pushed.z; }
  }
  if (tut.active && !tut.flags.move) {
    // Refonte session 3 : distance réellement parcourue (2,4 m). Marcher droit devant bute sur la rampe à 3,1 m du départ.
    tut.travel = (tut.travel || 0) + Math.hypot(p.x - (tut.px ?? p.x), p.z - (tut.pz ?? p.z));
    tut.px = p.x; tut.pz = p.z;
    if (tut.travel > 2.4) tutComplete('move');
  }
  if (state !== 'playing') return;
  handleEntityInteractions(p);
  if (state !== 'playing') return;
  if (tut.active) {
    const sid = (TUTORIAL_STEPS[tut.step] || {}).id;
    if (sid === 'climb' && p.alt >= 1) tutComplete('climb');
    else if (sid === 'beam') {
      // Vague 243 : le faisceau se repère depuis n'importe quelle altitude (le tutoriel n'a plus d'étape « monter »).
      // Regarder vers le coffre (faisceau doré au sommet) : direction à ±24°.
      const ang = Math.atan2(CHEST.x - p.x, CHEST.z - p.z);
      let diff = ang - camState.yaw; while (diff > Math.PI) diff -= TAU; while (diff < -Math.PI) diff += TAU;
      if (Math.abs(diff) < 0.42) tutComplete('beam');
    } else if (sid === 'under' && p.alt === 0 && Math.hypot(p.x, p.z) < 38) tutComplete('under');
  }
  // Tir : maintenir pour enchaîner les sorts ; un clic/tap bref est mis en file (firePending)
  // pour partir à l'image suivante même si le bouton a été relâché entre deux images.
  if ((input.fire || input.aimFiring || input.autoFire || input.firePending) && p.fireTimer <= 0) {
    castSpell(p, null, null);
    triggerWeaponKick();
  }
  input.firePending = false;
}

function updateMist(dt) {
  if (tut.active) return;
  const _mseq = mistSeq();
  if (gameTime >= mist.nextShrinkAt && mist.phase < _mseq.length - 1) {
    mist.from = mist.current; mist.phase++;
    mist.to = _mseq[mist.phase]; mist.t = 0; mist.dur = 8; mist.nextShrinkAt += MIST_INTERVAL;
    // L'annonce vit dans le bandeau HUD (#mist-alert) : même rayon et même compte à rebours que le HUD.
    if (player && player.alive) sfx('mist');
  }
  const left = Math.max(0, mist.nextShrinkAt - gameTime);
  if (player && player.alive && mist.phase === 0 && !mist.firstWarned && left <= 10 && left > 0) {
    mist.firstWarned = true;
    sfx('mist');
  }
  if (mist.t < 1) { mist.t = Math.min(1, mist.t + dt / mist.dur); mist.current = lerp(mist.from, mist.to, easeInOut(mist.t)); }
  if (fogWall) {
    const R = Math.max(0.05, mist.current), ub = underState.blend || 0;
    const _f = mapActive ? mapActive.fog : { x: 0, z: 0 };
    fogWall.position.x = _f.x; fogWall.position.z = _f.z; fogPoints.position.x = _f.x; fogPoints.position.z = _f.z;
    // v257 : mur vertical très faible (0,02 / 0,008 max), sans aucune particule ni voile blanc. Il s'efface devant le joueur
    // (segment caméra → joueur qui traverse le cercle) ou sous l'arène : 0,004 / 0,0015. L'anneau au sol reste.
    const crossing = state === 'playing' && !!player && segCrossesCircle(camera.position.x, camera.position.z, player.x, player.z, R);
    mist.wallFade = (mist.wallFade || 0) + (((crossing || ub > 0.02) ? 1 : 0) - (mist.wallFade || 0)) * (1 - Math.exp(-dt * 8));
    const wf = Math.max(mist.wallFade || 0, ub);
    fogWall.scale.set(R, 1, R);
    fogWall.position.y = 8.5;
    fogWall.material.opacity = lerp(0.02, 0.004, wf);
    const wall2 = fogWall.children[0]; if (wall2 && wall2.material) wall2.material.opacity = lerp(0.008, 0.0015, wf);
    fogPoints.scale.set(R, 1, R); fogPoints.material.opacity = 0; fogPoints.visible = false;
    fogWall.rotation.y += dt * 0.05;
  }
  updateMistRing(Math.max(0.05, mist.current));
  if (mistRing.core) { const _f = mapActive ? mapActive.fog : { x: 0, z: 0 }; mistRing.core.position.x = _f.x; mistRing.core.position.z = _f.z; if (mistRing.glow) { mistRing.glow.position.x = _f.x; mistRing.glow.position.z = _f.z; } }
  mistTickT -= dt;
  if (mistTickT <= 0) {
    mistTickT += 0.5;
    // Dégâts progressifs : doux au début (2,5 PV/s), plus forts à chaque palier (jusqu'à ~27 PV/s).
    const dps = 2.5 + mist.phase * 2.2;
    const _f = mapActive ? mapActive.fog : { x: 0, z: 0 };
    for (const e of combatants) {
      if (!e.alive) continue;
      if (Math.hypot(e.x - _f.x, e.z - _f.z) > mist.current + 0.12) {
        // Montée en puissance sur ~8 s hors zone : le temps de réagir au premier rétrécissement.
        e.mistT = Math.min(24, (e.mistT || 0) + 0.5);
        const ramp = clamp(0.35 + e.mistT * 0.08, 0.35, 1);
        applyDamage(e, dps * 0.5 * ramp, null, { kind: 'mist' });
        if (state !== 'playing') return;
      } else if (e.mistT) e.mistT = Math.max(0, e.mistT - 1);
    }
  }
}

function doPulse() {
  sfx('pulse', { volMul: player && player.alive && player.alt === 2 ? 1 : 0.4 });
  const gy = LEVEL_Y[2] + 0.2;
  spawnRing(0, gy, 0, 0xffc777, 1.5, 26, 0.95, { opacity: 0.85, additive: true });
  spawnRing(0, gy, 0, 0xff8f6b, 0.4, 26, 0.72, { opacity: 0.5 });
  spawnRing(0, gy + 2.0, 0, 0xffe3ad, 1.0, 22.5, 0.6, { opacity: 0.35, additive: true });
  for (const e of combatants) {
    if (!e.alive || e.alt !== 2) continue;
    const pulseDmg = (e.isPlayer ? 4.5 + 0.015 * e.maxHp + pulse.count * 0.16 : (6 + 0.02 * e.maxHp + pulse.count * 0.4) * 0.2);
    applyDamage(e, pulseDmg, null, { kind: 'pulse', fromX: 0, fromZ: 0, fromY: LEVEL_Y[2] + 1.5 });
    if (state !== 'playing') return;
  }
  if (player && player.alive && player.alt === 2) { showToast('Pulse de brume ! Le Sommet gronde.', 'danger'); cameraShake = Math.min(1, cameraShake + 0.35); }
}

function updatePulse(dt) {
  if (tut.active) return;
  pulse.timer -= dt;
  if (!pulse.warn && pulse.timer <= 1.5 && pulse.timer > 0) {
    pulse.warn = true;
    spawnRing(0, LEVEL_Y[2] + 0.24, 0, 0xffb45c, 25.5, 1.0, 1.5, { opacity: 0.6, additive: true });
  }
  if (pulse.timer <= 0) {
    pulse.timer += PULSE_PERIOD; pulse.warn = false; pulse.count++;
    doPulse();
  }
}

/* =====================================================================
   14. INTELLIGENCE DES BOTS (19 mages, 4 tiers)
   ===================================================================== */
/* Refonte session 1 : portée de vue, portées de combat et ciblage dérivés de la combinaison d'éléments du bot. */
function botSightOf(b) { const tier = TIERS[b.tier]; return (15 + tier.aggression * 6 + (b.alt === 2 ? 4 : 0)) * (difficultyConfig().aggroMult || 1); }
function botPrefRangeOf(b) { const c = botComboOf(b); return Math.max(5.0, c.range * 0.55) + (c.zoneR ? 1.5 : 0); }
function botCastRangeOf(b) { return botComboOf(b).range; }
const PLAYER_TARGET_CAP = [1, 2, 2]; // un seul bot vise le joueur à l'altitude 0 ; deux aux altitudes supérieures
function countBotsOnPlayer(except) {
  if (!player || !player.alive) return 0;
  let n = 0;
  for (const ob of bots) if (ob.alive && ob !== except && ob.ai && ob.ai.targetId === player.id) n++;
  return n;
}

function findNearestEnemy(b, maxRange) {
  let best = null, bestD = maxRange;
  for (const t of combatants) {
    if (!t.alive || t === b || t.alt !== b.alt) continue;
    const d = dist2d(b.x, b.z, t.x, t.z);
    if (d < bestD) { bestD = d; best = t; }
  }
  return best;
}
function findNearestPickupForBot(b, maxD = 46) {
  let best = null, bestD = maxD;
  for (const p of pickups) {
    if (p.alt !== b.alt) continue;
    const d = dist2d(b.x, b.z, p.x, p.z) - (p.temp ? 0 : 3);
    if (d < bestD) { bestD = d; best = p; }
  }
  return best;
}
function nearestPortalFor(b, targetAlt) {
  let best = null, bestD = Infinity;
  for (const p of PORTALS) {
    if (p.alt !== b.alt || p.toAlt !== targetAlt) continue;
    const d = dist2d(b.x, b.z, p.x, p.z);
    if (d < bestD) { bestD = d; best = p; }
  }
  return best;
}
function nearestRampFor(b, targetAlt) {
  let best = null, bestD = Infinity;
  for (const r of RAMPS) {
    if (r.from !== b.alt || r.to !== targetAlt) continue;
    const d = dist2d(b.x, b.z, r.bx, r.bz);
    if (d < bestD) { bestD = d; best = r; }
  }
  return best;
}

function botCanSee(b, t) {
  if (b.blind > 0) return false; // aveuglé par la Vapeur : ne voit plus personne
  const d = dist2d(b.x, b.z, t.x, t.z);
  if (d > botSightOf(b)) return false;
  return hasLineOfSight(b.alt, b.x, b.z, t.x, t.z);
}

/* v241 : montée progressive des bots depuis le bas. Chaque bot naît à l'altitude 0 ; il monte d'abord aux
   terrasses (35 s pour un niveau 8, jusqu'à 70 s pour un niveau 1), puis au sommet (80 s à 136 s).
   La brume peut forcer la montée avant l'horaire si l'étage devient mortel. */
const BOT_CLIMB_ALT1_T = 35, BOT_CLIMB_ALT1_STEP = 5;
const BOT_CLIMB_ALT2_T = 80, BOT_CLIMB_ALT2_STEP = 8;
function botClimbOpen(b) {
  // v250 : les intentions de départ sont respectées longtemps (les jardiniers restent en bas, les terrassiers au 2e étage).
  if (b.spawnIntent === 'summit' && b.alt === 2) return false;
  if (b.spawnIntent === 'garden' && gameTime < 95) return false;
  if (b.spawnIntent === 'terrace' && b.alt === 1 && gameTime < 150) return false;
  const lv = clamp(8 - (b.level || 1), 0, 7);
  if (b.alt === 0) return gameTime >= BOT_CLIMB_ALT1_T + lv * BOT_CLIMB_ALT1_STEP;
  if (b.alt === 1) return gameTime >= BOT_CLIMB_ALT2_T + lv * BOT_CLIMB_ALT2_STEP;
  return false;
}

function mapShapeIndexAt(alt, x, z) {
  const shapes = mapActive && mapActive.def.alts[alt]; if (!shapes) return -1;
  for (let i = 0; i < shapes.length; i++) if (mapInShape(shapes[i], x, z, 0)) return i;
  return -1;
}
function mapRandomPointInShape(alt, sh, margin = 1.4) {
  if (!sh) return null;
  const shapes = mapActive && mapActive.def.alts[alt]; const idx = shapes ? shapes.indexOf(sh) : -1;
  const mg = margin / MS;
  for (let i = 0; i < 50; i++) {
    let gx, gy;
    if (sh.t === 'r') { if (sh.x1 - sh.x0 <= mg * 2.1 || sh.y1 - sh.y0 <= mg * 2.1) break; gx = rand(sh.x0 + mg, sh.x1 - mg); gy = rand(sh.y0 + mg, sh.y1 - mg); }
    else if (sh.t === 'd') { if (sh.r <= mg * 1.5) break; const a = grandom() * TAU, rr = Math.sqrt(grandom()) * (sh.r - mg); gx = sh.cx + Math.cos(a) * rr; gy = sh.cy + Math.sin(a) * rr; }
    else { const r0m = sh.r0 + mg, r1m = Math.max(r0m, sh.r1 - mg); if (r1m <= r0m) break; const a = grandom() * TAU, rr = rand(r0m, r1m); gx = sh.cx + Math.cos(a) * rr; gy = sh.cy + Math.sin(a) * rr; }
    const w = mapG2W(gx, gy);
    if (mapWalkable(alt, w.x, w.z, margin * 0.5) && (idx < 0 || mapShapeIndexAt(alt, w.x, w.z) === idx || mapInShape(sh, gx, gy, 0))) return w;
  }
  const c = mapG2W(sh.t === 'r' ? (sh.x0 + sh.x1) / 2 : sh.cx, sh.t === 'r' ? (sh.y0 + sh.y1) / 2 : sh.cy);
  const cl = mapClamp(alt, c.x, c.z, margin * 0.6);
  return mapWalkable(alt, cl.x, cl.z, 0) ? cl : null;
}
/* v259 : IA des bots sur les nouvelles maps (formes, rampes et portails réels de la map ; aucun blocage). */
function botMapThink(b, ai) {
  const tier = TIERS[b.tier];
  const per = BOT_PERSONAS[b.persona] || BOT_PERSONAS.prudent;
  const hpFrac = b.hp / b.maxHp;
  const fog = mapActive.fog;
  const rFog = dist2d(b.x, b.z, fog.x, fog.z);
  const mistOutside = rFog > Math.max(1.4, mist.current - 1.4);
  const grace = gameTime < SPAWN_GRACE;
  let target = getEntityById(ai.targetId);
  if (target && (!target.alive || target.alt !== b.alt)) target = null;
  if (target && target.isPlayer && grace) target = null;
  if (b.blind > 0) target = null;
  if (b.blind <= 0 && b.lastHitBy && b.lastHitBy.alive && b.lastHitBy !== b && b.lastHitBy.alt === b.alt && gameTime - b.lastHitT < 3.2) {
    const lhb = b.lastHitBy;
    if (!lhb.isPlayer || (gameTime >= SPAWN_GRACE && countBotsOnPlayer(b) < (PLAYER_TARGET_CAP[b.alt] || 1))) target = lhb;
  }
  const aggro = botSightOf(b);
  let near = null, nearD = aggro;
  for (const t of combatants) {
    if (!t.alive || t === b || t.alt !== b.alt || t._dummy) continue;
    if (t.isPlayer && grace) continue;
    if (t.isPlayer && countBotsOnPlayer(b) >= (PLAYER_TARGET_CAP[b.alt] || 1)) continue;
    const d = dist2d(b.x, b.z, t.x, t.z);
    if (d >= nearD) continue;
    if (!botCanSee(b, t)) continue;
    near = t; nearD = d;
  }
  if (!target && near) target = near;
  if (target) {
    const dT = dist2d(b.x, b.z, target.x, target.z);
    if (!botCanSee(b, target)) {
      ai.lastSeenX = target.x; ai.lastSeenZ = target.z; ai.lastSeenT = gameTime;
      if (gameTime - ai.lastSeenT > 2.6 || dT > aggro * 1.3) target = near || null;
    } else { ai.lastSeenX = target.x; ai.lastSeenZ = target.z; ai.lastSeenT = gameTime; }
  }
  if (target && target.isPlayer && countBotsOnPlayer(b) >= (PLAYER_TARGET_CAP[b.alt] || 1)) target = null;
  ai.targetId = target ? target.id : null;
  if (ai.lastTargetId !== ai.targetId) {
    ai.lastTargetId = ai.targetId;
    if (ai.targetId) {
      const nt = getEntityById(ai.targetId);
      ai.trackX = nt ? nt.x : null; ai.trackZ = nt ? nt.z : null;
      const reactBase = b.tier === 'novice' ? 1.0 : b.tier === 'adepte' ? 0.75 : b.tier === 'champion' ? 0.55 : 0.4;
      ai.reactT = (reactBase + rand(0.18)) * per.reactMul;
    }
  }
  const threatD = target ? dist2d(b.x, b.z, target.x, target.z) : 99;
  const shIdx = mapShapeIndexAt(b.alt, b.x, b.z);
  const shapes = mapActive.def.alts[b.alt] || [];
  let curShape = shIdx >= 0 ? shapes[shIdx] : null;
  if (!curShape) {
    // Repli : forme la plus proche du point courant (le clamp du déplacement ramènera le bot dessus)
    const c = mapClamp(b.alt, b.x, b.z, 1.2); const ci = mapShapeIndexAt(b.alt, c.x, c.z);
    curShape = ci >= 0 ? shapes[ci] : (shapes[0] || null);
  }
  let goal = 'roam', gx = null, gz = null;
  // 1) Fuite : PV bas ou joueur beaucoup plus fort
  if (hpFrac < per.fleeAt || (target && target.isPlayer && threatD < 12 && target.level >= b.level + 3 && hpFrac < 0.72)) {
    let fx = 0, fz = 0;
    if (target) { const dx = b.x - target.x, dz = b.z - target.z, d = Math.hypot(dx, dz) || 1; fx = dx / d; fz = dz / d; }
    else { const dx = b.x - fog.x, dz = b.z - fog.z, d = Math.hypot(dx, dz) || 1; fx = dx / d; fz = dz / d; }
    const pt = mapClamp(b.alt, b.x + fx * 9, b.z + fz * 9, 1.0);
    goal = 'flee'; gx = pt.x; gz = pt.z;
  }
  // 2) Monter : rampe ou portail dont le départ est sur la forme du bot
  if (goal !== 'flee' && b.alt < 2 && (botClimbOpen(b) || mistOutside)) {
    const cands = [];
    for (const rp of RAMPS) if (rp.from === b.alt && mapShapeIndexAt(b.alt, rp.bx, rp.bz) === (curShape ? shapes.indexOf(curShape) : shIdx)) cands.push({ kind: 'ramp', x: rp.bx, z: rp.bz, d: dist2d(b.x, b.z, rp.bx, rp.bz) });
    for (const p of PORTALS) if (p.alt === b.alt && p.toAlt === b.alt + 1 && mapShapeIndexAt(b.alt, p.x, p.z) === (curShape ? shapes.indexOf(curShape) : shIdx)) cands.push({ kind: 'climb', x: p.x, z: p.z, d: dist2d(b.x, b.z, p.x, p.z), p });
    cands.sort((a, c) => a.d - c.d);
    if (cands.length) {
      const c = cands[0];
      if (c.kind === 'ramp') { goal = 'ramp'; ai.rampId = RAMPS.find((rp) => rp.from === b.alt && rp.bx === c.x && rp.bz === c.z)?.id || null; ai.portalId = null; gx = c.x; gz = c.z; }
      else {
        goal = 'climb'; ai.portalId = c.p.id; ai.rampId = null;
        if (b.portalCd > 0.55) { const a = gameTime * 0.9 + b.id * 1.7; const pt = mapClamp(b.alt, c.x + Math.cos(a) * 3.7, c.z + Math.sin(a) * 3.7, 1.0); gx = pt.x; gz = pt.z; }
        else { gx = c.x; gz = c.z; }
      }
    }
  }
  // 3) Objectifs de la map : coffre du sommet, cristaux sur la même forme, repli vers la zone sûre
  if (goal === 'roam') {
    const chestDB = dist2d(b.x, b.z, CHEST.x, CHEST.z);
    const chestContest = b.alt === 2 && !CHEST.opened && (CHEST.prog || 0) > 0.04 && hpFrac > 0.2 && chestDB < 30;
    if (mapShapeIndexAt(2, CHEST.x, CHEST.z) === mapShapeIndexAt(b.alt, b.x, b.z) && b.alt === 2) {
      if (chestContest || (b.spawnIntent === 'summit' && !CHEST.opened && hpFrac > 0.28 && !(target && threatD < 9))) {
        const pt = mapClamp(2, CHEST.x, CHEST.z, 1.4); goal = 'chest'; gx = pt.x; gz = pt.z;
      }
    }
    if (goal === 'roam' && target && botCanSee(b, target) && (hpFrac >= 0.36 || threatD < 11)) goal = 'hunt';
    if (goal === 'roam' && mistOutside) {
      const dx = fog.x - b.x, dz = fog.z - b.z, d = Math.hypot(dx, dz) || 1;
      const pt = mapClamp(b.alt, b.x + (dx / d) * 9, b.z + (dz / d) * 9, 1.0); goal = 'center'; gx = pt.x; gz = pt.z;
    }
    if (goal === 'roam') {
      let pk = null, bd = 60;
      for (const q of pickups) {
        if (q.alt !== b.alt || q.temp) continue;
        if (mapShapeIndexAt(b.alt, q.x, q.z) !== (curShape ? shapes.indexOf(curShape) : shIdx)) continue;
        const d = dist2d(b.x, b.z, q.x, q.z);
        if (d < bd) { bd = d; pk = q; }
      }
      if (pk) { goal = 'crystal'; gx = pk.x; gz = pk.z; }
      else {
        const pt = mapRandomPointInShape(b.alt, curShape, 1.6);
        if (pt) { goal = 'wander'; gx = pt.x; gz = pt.z; }
      }
    }
  }
  ai.goal = goal; ai.goalX = gx != null ? gx : b.x; ai.goalZ = gz != null ? gz : b.z;
  ai.think = rand(0.28, 0.5);
  if (ai.strafeT <= 0) { ai.strafeDir *= -1; ai.strafeT = rand(1.0, 2.4); }
}
function botThink(b, ai) {
  if (mapActive) { botMapThink(b, ai); return; }
  const tier = TIERS[b.tier];
  const per = BOT_PERSONAS[b.persona] || BOT_PERSONAS.prudent;
  const hpFrac = b.hp / b.maxHp;
  const r = Math.hypot(b.x, b.z);
  let target = getEntityById(ai.targetId);
  if (target && (!target.alive || target.alt !== b.alt)) target = null;
  // Grâce de spawn : le joueur est ignoré par tous les bots pendant les 15 premières secondes.
  if (target && target.isPlayer && gameTime < SPAWN_GRACE) target = null;
  // Aveuglé par la Vapeur : plus de cible du tout.
  if (b.blind > 0) target = null;
  // Riposte : dernier attaquant (jamais le joueur pendant la grâce), sans surcharger le joueur.
  if (b.blind <= 0 && b.lastHitBy && b.lastHitBy.alive && b.lastHitBy !== b && b.lastHitBy.alt === b.alt && gameTime - b.lastHitT < 3.2) {
    const lhb = b.lastHitBy;
    const lhbPlayerOk = lhb.isPlayer && gameTime >= SPAWN_GRACE && !(lhb === player && countBotsOnPlayer(b) >= (PLAYER_TARGET_CAP[b.alt] || 1));
    if (!lhb.isPlayer || lhbPlayerOk) {
      if (!target || dist2d(b.x, b.z, lhb.x, lhb.z) < 12) target = lhb;
    }
  }
  const aggro = botSightOf(b);
  const grace = gameTime < SPAWN_GRACE;
  // Ligne de vue réelle : on n'acquiert une cible que si on la voit (murs et étages bloquent).
  let nearBot = null, nearBotD = aggro, nearPlayer = null, nearPlayerD = aggro;
  for (const t of combatants) {
    if (!t.alive || t === b || t.alt !== b.alt) continue;
    if (t._dummy) continue;
    if (t.isPlayer && grace) continue; // aucun bot n'agresse le joueur les 15 premières secondes
    const d = dist2d(b.x, b.z, t.x, t.z);
    if (d >= aggro) continue;
    if (t.isPlayer && b.alt === 0 && d > aggro * 0.8) continue; // alt. 0 : le joueur n'est vu qu'à courte portée
    if (!botCanSee(b, t)) continue;
    if (t.isPlayer) { if (d < nearPlayerD) { nearPlayerD = d; nearPlayer = t; } }
    else if (d < nearBotD) { nearBotD = d; nearBot = t; }
  }
  // Ciblage du joueur : plafonné (1 bot à l'altitude 0, 2 au-dessus) ; les autres se battent entre eux.
  let near = nearBot;
  if (nearPlayer) {
    const onPlayer = countBotsOnPlayer(b);
    const cap = PLAYER_TARGET_CAP[b.alt] || 1;
    if (onPlayer >= cap) near = nearBot; // plafond atteint : seulement un autre bot s'il est visible
    else if (onPlayer === 0) near = grandom() < 0.6 ? nearPlayer : (nearBot || nearPlayer); // v255 : au moins 1 bot sur le joueur presque tout le temps
    else if (nearBot && grandom() < 0.82) near = nearBot; // v255 : les autres préfèrent nettement se battre entre eux
    else near = nearPlayer;
  }
  if (!target && near) target = near;
  // v255 : s'il n'y a aucun bot sur le joueur à cet étage, un bot qui voit le joueur peut le prendre pour cible (jamais plus que le plafond).
  if (nearPlayer && gameTime >= SPAWN_GRACE && !b._dummy && countBotsOnPlayer(b) < (PLAYER_TARGET_CAP[b.alt] || 1) && !(target && target.isPlayer)) {
    if (!target) target = nearPlayer;
    else if (grandom() < (countBotsOnPlayer(b) === 0 ? 0.24 : 0.06)) target = nearPlayer;
  }
  // v197 : une ouverture du coffre en cours au sommet attire les bots sur l'ouvreur (sans dépasser le plafond de bots sur le joueur).
  if (b.alt === 2 && !CHEST.opened && (CHEST.prog || 0) > 0.04 && CHEST.owner != null && CHEST.owner !== b.id) {
    const ow = getEntityById(CHEST.owner);
    if (ow && ow.alive && ow.alt === 2 && Math.hypot(ow.x - b.x, ow.z - b.z) < 18 && botCanSee(b, ow)) {
      const capOw = ow.isPlayer ? (PLAYER_TARGET_CAP[b.alt] || 1) : 99;
      if (!(ow.isPlayer && target !== ow && countBotsOnPlayer(b) >= capOw)) target = ow;
    }
  }
  if (target && target.isPlayer && (grace || (target._dummy))) target = null;
  if (target) {
    const dT = dist2d(b.x, b.z, target.x, target.z);
    if (botCanSee(b, target)) { ai.lastSeenX = target.x; ai.lastSeenZ = target.z; ai.lastSeenT = gameTime; }
    else if (target.isPlayer ? (gameTime - ai.lastSeenT > 1.2 || dT > aggro * 1.15) : (dT > aggro * 1.45 || gameTime - ai.lastSeenT > (b.tier === 'legende' ? 4.2 : b.tier === 'champion' ? 3.6 : b.tier === 'adepte' ? 3.0 : 2.4))) {
      // Mémoire courte : on cherche au dernier endroit connu, puis on abandonne (1,2 s pour le joueur).
      target = near || null;
    }
  }
  // v255 : plafond strict — jamais plus de 1 (alt. 0) ou 2 (alt. 1/2) bot qui cible le joueur, même après riposte, coffre ou mémoire.
  // Les autres bots visent un autre bot visible (le reste se bat entre eux) au lieu de s'entasser sur le joueur.
  if (target && target.isPlayer && countBotsOnPlayer(b) >= (PLAYER_TARGET_CAP[b.alt] || 1)) target = null;
  if (!target) {
    let rival = nearBot && nearBot.alive && nearBot.alt === b.alt ? nearBot : null;
    if (!rival || !botCanSee(b, rival)) {
      rival = null; let bestD = botSightOf(b) * 1.4;
      for (const t of combatants) {
        if (!t.alive || t === b || t.alt !== b.alt || t.isPlayer || t._dummy) continue;
        const d = dist2d(b.x, b.z, t.x, t.z);
        if (d < bestD && botCanSee(b, t)) { bestD = d; rival = t; }
      }
    }
    if (rival) target = rival;
  }
  ai.targetId = target ? target.id : null;
  const targetVisible = target ? botCanSee(b, target) : false;
  if (target && targetVisible) { ai.lastSeenX = target.x; ai.lastSeenZ = target.z; ai.lastSeenT = gameTime; }
  if (!target) { ai.trackX = null; ai.trackZ = null; }
  // Temps de réaction selon le tier : un bot ne tire pas instantanément sur une nouvelle cible.
  if (ai.lastTargetId !== ai.targetId) {
    ai.lastTargetId = ai.targetId;
    if (ai.targetId) {
      const nt = getEntityById(ai.targetId);
      ai.trackX = nt ? nt.x : null; ai.trackZ = nt ? nt.z : null;
      const reactBase = b.tier === 'novice' ? 1.0 : b.tier === 'adepte' ? 0.75 : b.tier === 'champion' ? 0.55 : 0.4;
      ai.reactT = (reactBase + rand(0.18)) * per.reactMul * (b.alt === 0 && nt && nt.isPlayer ? 1.3 : 1);
    }
  }
  const threat = target || near;
  const threatD = threat ? dist2d(b.x, b.z, threat.x, threat.z) : 99;
  const strongFoe = target && target.isPlayer && targetVisible && target.level >= b.level + 3;
  const panicking = strongFoe && threatD < 12 && hpFrac < 0.72;
  // Un bot qui n'est plus blessé doit reprendre un objectif : sinon il resterait en fuite pour toujours.
  if (ai.goal === 'flee') ai.goal = 'crystal';

  // 1) Fuite (seuil selon la personnalité) ou joueur beaucoup plus fort : on s'éloigne, à couvert si possible.
  if (hpFrac < per.fleeAt || panicking) {
    ai.goal = 'flee';
    let gx = 0, gz = 0, cover = null;
    if (threat) {
      const dx = b.x - threat.x, dz = b.z - threat.z, d = Math.hypot(dx, dz) || 1;
      gx = b.x + (dx / d) * 9; gz = b.z + (dz / d) * 9;
      // Couverture : point derrière l'obstacle le plus proche, à l'opposé de la menace.
      let bestScore = Infinity;
      for (const o of OBSTACLES[b.alt]) {
        const od = dist2d(b.x, b.z, o.x, o.z);
        if (od > 15 || od < 1.4) continue;
        const tx2 = o.x - threat.x, tz2 = o.z - threat.z, tl = Math.hypot(tx2, tz2) || 1;
        const cx = o.x + (tx2 / tl) * (o.r + 1.7), cz = o.z + (tz2 / tl) * (o.r + 1.7);
        const score = dist2d(b.x, b.z, cx, cz) + dist2d(threat.x, threat.z, cx, cz) * 0.2;
        if (score < bestScore) { bestScore = score; cover = { x: cx, z: cz }; }
      }
    } else { gx = Math.cos(rand(TAU)) * (LEVEL_INNER[b.alt] + 5); gz = Math.sin(rand(TAU)) * (LEVEL_INNER[b.alt] + 5); }
    if (cover) { gx = cover.x; gz = cover.z; } else { gx -= b.x * 0.35; gz -= b.z * 0.35; }
    const pt = clampToWalkablePoint(b.alt, gx, gz, 0.8);
    ai.goalX = pt.x; ai.goalZ = pt.z;
    ai.retreatT = 0.8;
    // fuite prioritaire : on saute les objectifs inférieurs, sauf la brume imminente
  }

  // 2) Brume : sortir de la zone mortelle / monter si l'étage est condamné
  const mistOutside = r > mist.current - 1.4;
  // Altitude 1 : les bots tiennent le rebord intérieur (r ≈ 21-23) tant que la brume ne l'atteint pas (~270 s).
  // Seuils adaptés à la nouvelle taille : alt. 0 condamnée quand la brume entre sous les terrasses (r < 42 + 6),
  // alt. 1 quand elle atteint le garde-corps du sommet (r < 25 + 1,5).
  const floorDoomed = (b.alt === 0 && (mist.current < 49 || mistOutside)) || (b.alt === 1 && mist.current < 26.5);
  // v241 : tous les bots partent du bas et ne montent qu'à l'heure de leur vague (ou si la brume condamne l'étage).
  const mustClimb = b.alt < 2 && (floorDoomed || botClimbOpen(b));
  if (ai.goal === 'flee' && mistOutside) {
    if (mustClimb) ai.goal = 'climb';
    else { const pt = clampToWalkablePoint(b.alt, b.x * 0.55, b.z * 0.55, 1.0); ai.goalX = pt.x; ai.goalZ = pt.z; }
  }

  if (ai.goal !== 'flee') {
    const keepHeal = b.alt === 1 && RELIC.active && hpFrac < BOT_HEAL_FRAC && !(target && targetVisible && threatD < 8.5);
    // Contestation du coffre : dès qu'une ouverture est en cours, les bots du sommet à moins de 34 m accourent dans le cercle (la progression se met en pause).
    // v192 : un bot en plein combat rapproché (cible visible à moins de 9,5 m) ne va pas ouvrir le coffre, il se bat.
    const chestThreat = !!(target && targetVisible && threatD < 6);
    const chestDB = dist2d(b.x, b.z, CHEST.x, CHEST.z);
    // v193 : l'ouverture appartient à celui qui l'a lancée ; un bot ne campe pas dans le cercle d'une ouverture abandonnée.
    // v194 : les bots accourent contester tant que l'ouvreur est dans le cercle, et bloquent le cercle ; dès qu'il en sort, ils reprennent leurs affaires.
    const chestOwnerEnt = CHEST.owner != null ? getEntityById(CHEST.owner) : null;
    const chestOwnerInRing = !!(chestOwnerEnt && chestOwnerEnt.alive && chestOwnerEnt.alt === 2 && dist2d(chestOwnerEnt.x, chestOwnerEnt.z, CHEST.x, CHEST.z) <= CHEST.ringR + 0.5);
    const chestCamp = CHEST.owner != null && CHEST.owner !== b.id && chestDB <= CHEST.ringR + 0.5;
    // v195–v199 : une ouverture du joueur rameute tous les bots du sommet (même blessés, même en train de se battre) pour bloquer le cercle.
    // v201 : les bots ne bloquent pas l'ouverture d'un autre bot ; ils ne contestent que celle du joueur (l'ouvreur bot garde sa chance tant que le joueur ne vient pas).
    const chestOwnerIsPlayer = !!(chestOwnerEnt && chestOwnerEnt.isPlayer);
    const summitRush = b.spawnIntent === 'summit' && b.alt === 2;
    const chestContest = b.alt === 2 && !CHEST.opened && (CHEST.prog || 0) > 0.04 && hpFrac > 0.2 && chestDB < 30 && chestOwnerInRing && (chestOwnerIsPlayer || summitRush);
    if (mustClimb) {
      const p = nearestPortalFor(b, b.alt + 1);
      const rp = nearestRampFor(b, b.alt + 1);
      const rampCloser = rp && (!p || dist2d(b.x, b.z, rp.bx, rp.bz) < dist2d(b.x, b.z, p.x, p.z) * 0.82);
      if (rampCloser) {
        ai.goal = 'ramp'; ai.rampId = rp.id; ai.portalId = null; ai.goalX = rp.bx; ai.goalZ = rp.bz;
      } else if (p) {
        ai.goal = 'climb'; ai.portalId = p.id; ai.rampId = null;
        if (b.portalCd > 0.55) {
          const a = gameTime * 0.9 + b.id * 1.7;
          ai.goalX = p.x + Math.cos(a) * 3.7; ai.goalZ = p.z + Math.sin(a) * 3.7;
        } else { ai.goalX = p.x; ai.goalZ = p.z; }
      }
    } else if (keepHeal) {
      // Refonte session 3 : soin des terrasses — on rejoint la relique (les bots peuvent la consommer).
      ai.goal = 'heal'; ai.goalX = RELIC.x; ai.goalZ = RELIC.z;
    } else if (b.alt === 2 && mistOutside) {
      // Replier vers le centre sûr du Sommet
      const safeR = Math.max(1.0, Math.min(6.5, mist.current - 1.0));
      const a = Math.atan2(b.z, b.x) + 0.7;
      ai.goal = 'center'; ai.goalX = Math.cos(a) * safeR; ai.goalZ = Math.sin(a) * safeR;
    } else if (b.tier === 'legende') {
      // v212–v216 : la Légende garde le cercle du coffre (patrouille 2,2–3,8 m, donc dans l'anneau de 4,2 m) et n'en sort qu'à courte portée.
      // Tant qu'elle tient le cercle, personne ne peut ouvrir : il faut l'éliminer ou l'entraîner au loin.
      if (target && targetVisible && threatD < 12) ai.goal = 'hunt';
      else {
        const a = gameTime * 0.32 + b.id * 1.3, rr = 3.0 + 0.8 * Math.sin(gameTime * 0.45 + b.id);
        ai.goal = 'defend'; ai.goalX = Math.cos(a) * rr; ai.goalZ = Math.sin(a) * rr;
      }
    } else if (b.alt === 2 && !CHEST.opened && (chestContest || (summitRush && !chestThreat && !chestCamp && hpFrac > 0.28 && (!target || chestDB < 22 || threatD > 9)) || (hpFrac > per.chestAt + 0.12 && !chestThreat && !chestCamp && (!target || chestDB < (b.persona === 'pillard' ? 24 : 17)) && gameTime > (b.persona === 'pillard' ? 175 : 205)))) {
      // Refonte session 3 : les bots du sommet ouvrent le coffre plus tard, mais accourent contester dès que quelqu'un l'ouvre.
      ai.goal = 'chest'; ai.goalX = CHEST.x; ai.goalZ = CHEST.z;
    } else if (target && targetVisible && (hpFrac >= 0.36 || threatD < 11)) {
      ai.goal = 'hunt';
    } else if (target && !targetVisible && ai.lastSeenX != null && gameTime - ai.lastSeenT < 4.5) {
      // Recherche au dernier endroit connu (mémoire courte).
      ai.goal = 'search'; ai.goalX = ai.lastSeenX; ai.goalZ = ai.lastSeenZ;
    } else if (hpFrac < 0.38 && !(target && targetVisible && threatD < 11)) {
      // Se soigner en s'éloignant : pas de chasse, on s'écarte des ennemis proches.
      let fx = 0, fz = 0;
      for (const t of combatants) {
        if (!t.alive || t === b || t.alt !== b.alt) continue;
        const d = dist2d(b.x, b.z, t.x, t.z);
        if (d < 15 && d > 0.01) { const w = (15 - d) / 15; fx += ((b.x - t.x) / d) * w; fz += ((b.z - t.z) / d) * w; }
      }
      let gx, gz;
      if (Math.hypot(fx, fz) > 0.05) { gx = b.x + fx * 10; gz = b.z + fz * 10; }
      else { const pk = findNearestPickupForBot(b, 34); if (pk) { gx = pk.x; gz = pk.z; } else { const a = Math.atan2(b.z, b.x) + rand(-1.2, 1.2); gx = Math.cos(a) * (LEVEL_INNER[b.alt] + 6); gz = Math.sin(a) * (LEVEL_INNER[b.alt] + 6); } }
      const pt = clampToWalkablePoint(b.alt, gx, gz, 0.8);
      ai.goal = 'heal'; ai.goalX = pt.x; ai.goalZ = pt.z;
    } else {
      // v151 : à l'altitude 0, les bots vont régulièrement chercher les cristaux du dessous de la montagne (≈ 1 fois sur 3)
      // quand ils sont dans les jardins ; ensuite ils en ressortent pour les cristaux des jardins ou pour monter.
      let pk = null;
      if (b.alt === 0) {
        // v151 : va-et-vient lisible entre les jardins et le dessous de la montagne.
        // Sous la montagne depuis plus de ~7,5 s : on ressort vers le cristal le plus proche des jardins (r ≥ 46).
        // Dans les jardins depuis plus de ~4 s (et assez loin du bord) : de temps en temps, excursion vers un cristal du dessous.
        const inside = r <= 41.5;
        if (inside) { if (ai.underSince == null) ai.underSince = gameTime; ai.gardenSince = null; }
        else { if (ai.gardenSince == null) ai.gardenSince = gameTime; ai.underSince = null; }
        if (inside && gameTime - ai.underSince > 7.5) {
          let bd = 95;
          for (const q of pickups) {
            if (q.alt !== 0 || q.temp) continue;
            if (q.expire && gameTime > q.expire) continue;
            if (Math.hypot(q.x, q.z) < 46) continue;
            const d = dist2d(b.x, b.z, q.x, q.z);
            if (d < bd) { bd = d; pk = q; }
          }
        } else if (!inside && r > 46 && gameTime - ai.gardenSince > 4 && grandom() < 0.07) {
          let bd = 78;
          for (const q of pickups) {
            if (q.alt !== 0 || q.temp) continue;
            if (q.expire && gameTime > q.expire) continue;
            if (Math.hypot(q.x, q.z) > 39.5) continue;
            const d = dist2d(b.x, b.z, q.x, q.z);
            if (d < bd) { bd = d; pk = q; }
          }
        }
      }
      if (!pk) pk = findNearestPickupForBot(b, b.persona === 'pillard' ? 60 : 46);
      if (pk) { ai.goal = 'crystal'; ai.goalX = pk.x; ai.goalZ = pk.z; }
      else {
        const a = Math.atan2(b.z, b.x) + rand(-1.4, 1.4);
        // Depuis le dessous (r < 41,5), on ressort ; depuis les jardins, on s'aventure parfois dessous.
        const rr = b.alt === 0 ? (r < 41.5 ? rand(46, LEVEL_R[0] - 3.5) : (grandom() < 0.4 ? rand(10, 36) : rand(LEVEL_INNER[0] + 3.5, LEVEL_R[0] - 3.0))) : rand(LEVEL_INNER[b.alt] + 3.5, LEVEL_R[b.alt] - 3.0);
        const pt = clampToWalkablePoint(b.alt, Math.cos(a) * rr, Math.sin(a) * rr, 0.6);
        ai.goal = 'wander'; ai.goalX = pt.x; ai.goalZ = pt.z; ai.wanderT = 2.5;
      }
    }
  }
  // Éviter de camper dans la brume quand on fuit sans pouvoir monter
  if ((ai.goal === 'crystal' || ai.goal === 'wander') && mistOutside) {
    const pt = clampToWalkablePoint(b.alt, b.x * 0.5, b.z * 0.5, 1.0); ai.goal = 'center'; ai.goalX = pt.x; ai.goalZ = pt.z;
  }
  ai.think = rand(0.24, 0.42);
  if (ai.strafeT <= 0) { ai.strafeDir *= -1; ai.strafeT = rand(1.0, 2.4); }
}

function startBotDash(b, dx, dz) {
  if (b.freeze > 0) return; // gelé : pas de dash
  let ddx = dx, ddz = dz; const d = Math.hypot(ddx, ddz) || 1; ddx /= d; ddz /= d;
  // Près du bord, un dash de bot ne le propulse pas hors de son étage.
  if (mapActive) {
    const cD = mapClamp(b.alt, b.x + ddx * 5.5, b.z + ddz * 5.5, 1.5);
    const lD = Math.hypot(cD.x - b.x, cD.z - b.z);
    if (lD < 2.2) return; // pas de dash vers un bord ou un vide
    ddx = (cD.x - b.x) / lD; ddz = (cD.z - b.z) / lD;
  } else {
    const rr = Math.hypot(b.x, b.z) || 0.001, rx = b.x / rr, rz = b.z / rr;
    const maxR = b.alt === 0 ? LEVEL_R[0] - 1.2 : LEVEL_R[b.alt] - 1.8;
    const outward = ddx * rx + ddz * rz;
    if (rr > maxR - 4 && outward > 0 && b.alt > 0) {
      ddx -= rx * outward; ddz -= rz * outward;
      const l = Math.hypot(ddx, ddz);
      if (l < 0.05) { ddx = -rz; ddz = rx; } else { ddx /= l; ddz /= l; }
    }
  }
  b.dashDirX = ddx; b.dashDirZ = ddz; b.dashT = 0.16; b.dashSpeed = (27 + TIERS[b.tier].aggression * 2) * (1 + (b.b.dashSpeedPct || 0));
  b.dashCd = Math.max(1.4, (3.4 - TIERS[b.tier].aggression * 0.6) * (1 - clamp(b.b.dashCdRed, 0, 0.5))); b.invuln = Math.max(b.invuln, 0.2);
  spawnRing(b.x, b.y + 0.12, b.z, TIERS[b.tier].hex, 0.4, 1.8, 0.28, { opacity: 0.65, additive: true });
}

function botAvoidIncoming(b, dt, ai) {
  ai.dashCheckT -= dt;
  if (ai.dashCheckT > 0) return;
  ai.dashCheckT = 0.16;
  if (b.dashCd > 0 || b.dashT > 0 || b.alt !== 0 && b.onRamp) return;
  for (const pr of projectiles) {
    if (pr.alt !== b.alt || pr.owner === b) continue;
    if (pr.kind === 'bomb') {
      // Bombe en vol : on sort de la zone visée avant l'explosion.
      if (dist2d(b.x, b.z, pr.tx, pr.tz) > pr.radius + 0.7) continue;
      if (grandom() > ai.dashChance * 0.5) continue;
      const bx = b.x - pr.tx, bz = b.z - pr.tz;
      startBotDash(b, bx || Math.cos(b.id), bz || Math.sin(b.id));
      return;
    }
    if (pr.kind !== 'windblade' && pr.kind !== 'iceshard') continue;
    const dx = b.x - pr.x, dz = b.z - pr.z, d = Math.hypot(dx, dz);
    if (d > 7.5 || d < 0.2) continue;
    const approach = pr.vx * dx + pr.vz * dz;
    if (approach <= 0) continue;
    if (grandom() > ai.dashChance * 0.4) continue;
    // Esquive perpendiculaire au projectile, du côté qui éloigne du projectile.
    let px = -pr.vz, pz = pr.vx; const pl = Math.hypot(px, pz) || 1; px /= pl; pz /= pl;
    if (px * dx + pz * dz < 0) { px = -px; pz = -pz; }
    startBotDash(b, px, pz);
    return;
  }
  // Esquive d'ultime annoncé : dash hors d'une zone de Pluie d'Obsidienne ou d'un orbe d'Aether.
  for (const tg of telegraphs) {
    if (tg.alt !== b.alt || tg.owner === b) continue;
    const dx = b.x - tg.x, dz = b.z - tg.z, d = Math.hypot(dx, dz);
    if (d > tg.radius + 0.9) continue;
    if (grandom() > ai.dashChance * 0.55) continue;
    startBotDash(b, dx || Math.cos(b.id), dz || Math.sin(b.id));
    return;
  }
  for (const o of orbs) {
    if (o.alt !== b.alt || o.owner === b || !o.ult) continue;
    const dx = b.x - o.x, dz = b.z - o.z, d = Math.hypot(dx, dz);
    if (d > o.radius + 1.0) continue;
    if (grandom() > ai.dashChance * 0.5) continue;
    startBotDash(b, dx || Math.cos(b.id), dz || Math.sin(b.id));
    return;
  }
}

function botMoveAndCast(b, dt) {
  const ai = b.ai;
  ai.think -= dt; ai.strafeT -= dt; ai.wanderT -= dt;
  if (ai.think <= 0) botThink(b, ai);
  // Un bot ne garde jamais une cible d'un autre étage : si le joueur change d'altitude, il est relâché aussitôt
  // (plafond strict : 1 seul bot cible le joueur à l'altitude 0, 2 au-dessus).
  if (ai.targetId) { const tgAlt = getEntityById(ai.targetId); if (!tgAlt || !tgAlt.alive || tgAlt.alt !== b.alt) { ai.targetId = null; ai.trackX = null; ai.trackZ = null; ai.think = 0; } }
  botAvoidIncoming(b, dt, ai);
  // Visée avec retard humain : le point suivi rejoint la cible à vitesse limitée (une cible qui strafe prend de l'avance).
  const tgtNow = ai.targetId ? getEntityById(ai.targetId) : null;
  if (tgtNow && tgtNow.alive) {
    if (ai.trackX == null) { ai.trackX = tgtNow.x; ai.trackZ = tgtNow.z; }
    const perT = BOT_PERSONAS[b.persona] || BOT_PERSONAS.prudent;
    const trackSpeed = (4.2 + TIERS[b.tier].aggression * 3.2) * perT.trackMul;
    const tdx = tgtNow.x - ai.trackX, tdz = tgtNow.z - ai.trackZ, td = Math.hypot(tdx, tdz);
    if (td > 0.001) { const step = Math.min(td, trackSpeed * dt); ai.trackX += (tdx / td) * step; ai.trackZ += (tdz / td) * step; }
  } else { ai.trackX = null; ai.trackZ = null; }
  if (ai.reactT > 0) ai.reactT = Math.max(0, ai.reactT - dt);
  // v253 : les bots ne sautent plus non plus.

  if (b.onRamp) {
    // Sur une rampe : les bots la remontent toujours (jamais de descente accidentelle depuis le haut).
    const rr2 = b.onRamp, dirR = 1;
    moveEntity(b, rr2.hx * dirR * moveSpeedOf(b) * dt, rr2.hz * dirR * moveSpeedOf(b) * dt, dt);
    b.aimX = b.x + rr2.hx * dirR * 5; b.aimZ = b.z + rr2.hz * dirR * 5;
  } else if (b.dashT > 0) {
    b.dashT -= dt;
    moveEntity(b, b.dashDirX * b.dashSpeed * dt, b.dashDirZ * b.dashSpeed * dt, dt);
  } else {
    let vx = 0, vz = 0;
    const target = ai.targetId ? getEntityById(ai.targetId) : null;
    if (ai.goal === 'hunt' && target && target.alive && target.alt === b.alt) {
      const dx = target.x - b.x, dz = target.z - b.z, d = Math.hypot(dx, dz) || 1;
      const dirX = dx / d, dirZ = dz / d;
      const perH = BOT_PERSONAS[b.persona] || BOT_PERSONAS.prudent;
      const pref = botPrefRangeOf(b) + perH.prefAdd;
      let radial = clamp((d - pref) / 2.6, -0.8, 1.15);
      if (d > 15) radial = 1.2;
      if (d < 2.6) radial = -1.0;
      vx = dirX * radial - dirZ * ai.strafeDir * 0.8 * perH.strafeMul;
      vz = dirZ * radial + dirX * ai.strafeDir * 0.8 * perH.strafeMul;
      // La Légende ne s'éloigne pas du sommet pour poursuivre.
      if (!mapActive && b.tier === 'legende') { const rrL = Math.hypot(b.x, b.z) || 1; if (rrL > 14.5) { vx -= (b.x / rrL) * 1.7; vz -= (b.z / rrL) * 1.7; } }
    } else if (ai.goal === 'flee') {
      let dx = ai.goalX - b.x, dz = ai.goalZ - b.z, d = Math.hypot(dx, dz) || 1;
      vx = dx / d; vz = dz / d;
      if (target && target.alive) {
        const tx = b.x - target.x, tz = b.z - target.z, td = Math.hypot(tx, tz) || 1;
        vx += (tx / td) * 0.7; vz += (tz / td) * 0.7;
        if (ai.strafeDir) { vx += -(tz / td) * 0.35; vz += (tx / td) * 0.35; }
      }
    } else {
      let dx = ai.goalX - b.x, dz = ai.goalZ - b.z, d = Math.hypot(dx, dz) || 1;
      if (d < 0.75 && ai.goal !== 'chest') { ai.think = 0; }
      vx = dx / d; vz = dz / d;
    }
    // Évitement des obstacles, des pièges et des portails non désirés
    // Contournement : en plus de repousser, on glisse sur le côté de l'obstacle qui mène vers l'objectif.
    const steerMag = Math.hypot(vx, vz), steerX = steerMag > 0.05 ? vx / steerMag : 0, steerZ = steerMag > 0.05 ? vz / steerMag : 0;
    for (const o of OBSTACLES[b.alt]) {
      const ox = b.x - o.x, oz = b.z - o.z, od = Math.hypot(ox, oz), edge = o.r + b.radius + 2.1;
      if (od < edge && od > 0.001) {
        const w = ((edge - od) / 2.1) * 1.7; vx += (ox / od) * w; vz += (oz / od) * w;
        if (steerMag > 0.05) {
          const side = (ox * steerZ - oz * steerX) >= 0 ? 1 : -1, tw = w * 0.9;
          vx += (-oz / od) * tw * side; vz += (ox / od) * tw * side;
        }
      }
    }
    if (b.alt === 1) {
      for (const t of TRAPS) {
        const ox = b.x - t.x, oz = b.z - t.z, od = Math.hypot(ox, oz), edge = t.r + 1.35;
        if (od < edge && od > 0.001) { const w = ((edge - od) / 1.35) * 2.1; vx += (ox / od) * w; vz += (oz / od) * w; }
      }
    }
    // Refonte session 3 : un bot qui ne monte pas contourne le corps de la rampe de son étage (jamais de traversée du tablier).
    // v222 : le contournement s'amorce 1,4 m avant le bord haut (sr < 1,02 + 1,4 / longueur), pour tous les objectifs sauf 'climb'.
    // Avant, un bot placé sous le toit, pile dans l'axe du haut de la rampe (bouche du dessous, r ≈ 41,5) et qui visait la base
    // de cette rampe, fonçait tête baissée dans la zone solide : chaque pas était annulé et il restait figé (graine 110, bot 6, 143 s).
    if (ai.goal !== 'climb' && !b.onRamp) {
      for (const rp of RAMPS) {
        if (rp.from !== b.alt) continue;
        const rx = b.x - rp.bx, rz = b.z - rp.bz;
        const sr = (rx * rp.hx + rz * rp.hz) / rp.len;
        const latS = rx * rp.hz - rz * rp.hx, latA = Math.abs(latS);
        const edgeR = rp.w / 2 + b.radius + 0.55;
        const topMargin = 1.02 + 1.4 / rp.len;
        if (sr > 0.05 && sr < topMargin && latA < edgeR) {
          const w = ((edgeR - latA) / 0.9) * 2.2, sg = latS >= 0 ? 1 : -1;
          vx += rp.hz * sg * w - rp.hx * w * 0.55; vz += -rp.hx * sg * w - rp.hz * w * 0.55;
        }
      }
    }
    for (const c of clouds) {
      if (c.alt !== b.alt || c.owner === b) continue;
      const ox = b.x - c.x, oz = b.z - c.z, od = Math.hypot(ox, oz), edge = c.radius + 2.0;
      if (od < edge && od > 0.001) { const w = ((edge - od) / 2.0) * 2.4; vx += (ox / od) * w; vz += (oz / od) * w; }
    }
    for (const m of mushrooms) {
      if (m.alt !== b.alt) continue;
      const ox = b.x - m.x, oz = b.z - m.z, od = Math.hypot(ox, oz), edge = m.radius + 1.5;
      if (od < edge && od > 0.001) { const w = ((edge - od) / 1.5) * 2.2; vx += (ox / od) * w; vz += (oz / od) * w; }
    }
    // Zones élémentaires des autres (vapeur, tornade) : on s'en écarte.
    for (const z of zones) {
      if (z.alt !== b.alt || z.owner === b || z.kind === 'fx') continue;
      const ox = b.x - z.x, oz = b.z - z.z, od = Math.hypot(ox, oz), edge = z.r + 2.2;
      if (od < edge && od > 0.001) { const w = ((edge - od) / 2.2) * 2.8; vx += (ox / od) * w; vz += (oz / od) * w; }
    }
    // Ultimes annoncés : sortir des zones de Pluie d'Obsidienne (télégraphes) et des orbes d'Aether.
    for (const tg of telegraphs) {
      if (tg.alt !== b.alt || tg.owner === b) continue;
      const ox = b.x - tg.x, oz = b.z - tg.z, od = Math.hypot(ox, oz), edge = tg.radius + 1.4;
      if (od < edge) { const w = ((edge - od) / edge) * 3.2 + 0.7; vx += (ox / Math.max(0.01, od)) * w; vz += (oz / Math.max(0.01, od)) * w; }
    }
    for (const o of orbs) {
      if (o.alt !== b.alt || o.owner === b) continue;
      const ox = b.x - o.x, oz = b.z - o.z, od = Math.hypot(ox, oz), edge = o.radius + 1.8;
      if (od < edge) { const w = ((edge - od) / edge) * 2.8 + 0.5; vx += (ox / Math.max(0.01, od)) * w; vz += (oz / Math.max(0.01, od)) * w; }
    }
    if (ai.goal !== 'climb' && !(mapActive && ai.goal === 'ramp')) {
      for (const p of PORTALS) {
        if (p.alt !== b.alt) continue;
        const ox = b.x - p.x, oz = b.z - p.z, od = Math.hypot(ox, oz);
        if (od < 3.1 && od > 0.001) { const w = ((3.1 - od) / 3.1) * 1.5; vx += (ox / od) * w; vz += (oz / od) * w; }
      }
    }
    // Rester éloigné des bords et des falaises (arène radiale uniquement ; les maps ont leurs propres formes)
    if (!mapActive) {
      const rr = Math.hypot(b.x, b.z) || 0.001;
      if (b.alt > 0) {
        const maxR = LEVEL_R[b.alt] - 1.5;
        if (rr > maxR) { const w = ((rr - maxR) / 1.5) * 2.2; vx -= (b.x / rr) * w; vz -= (b.z / rr) * w; }
      }
      if (b.alt === 1) {
        const minR = LEVEL_INNER[1] + 1.35;
        if (rr < minR) { const w = ((minR - rr) / 1.35) * 2.2; vx += (b.x / rr) * w; vz += (b.z / rr) * w; }
      }
    } else {
      // Maps : ne pas se coller au bord de la forme (glissement doux vers l'intérieur)
      const cM = mapClamp(b.alt, b.x, b.z, 1.7);
      const bdM = Math.hypot(cM.x - b.x, cM.z - b.z);
      if (bdM > 0.05) { vx += ((cM.x - b.x) / bdM) * 1.6; vz += ((cM.z - b.z) / bdM) * 1.6; }
    }
    // v255 : un bot qui ne cible pas le joueur ne reste pas collé à lui (le joueur n'est jamais encerclé).
    if (player && player.alive && b.alt === player.alt && ai.targetId !== player.id) {
      const px = b.x - player.x, pz = b.z - player.z, pd = Math.hypot(px, pz);
      if (pd < 4.4 && pd > 0.001) { const w = ((4.4 - pd) / 4.4) * 2.4; vx += (px / pd) * w; vz += (pz / pd) * w; }
    }
    const vl = Math.hypot(vx, vz);
    if (vl > 0.05) {
      vx /= Math.max(1, vl); vz /= Math.max(1, vl);
      const sp = moveSpeedOf(b) * Math.min(1, vl);
      moveEntity(b, vx * sp * dt, vz * sp * dt, dt);
      b.aimX = b.x + vx * 5; b.aimZ = b.z + vz * 5;
    }
  }
  if (state !== 'playing' || !b.alive) return;
  handleEntityInteractions(b);
  if (state !== 'playing' || !b.alive) return;

  // Tir sur la cible avec temps de réaction et imprécision selon le tier (jamais d'aimbot parfait).
  // Un bot gelé ou aveuglé ne tire pas.
  const target = ai.targetId ? getEntityById(ai.targetId) : null;
  if (target && target.alive && target.alt === b.alt && b.fireTimer <= 0 && (ai.reactT || 0) <= 0 && b.freeze <= 0 && !(b.blind > 0)) {
    const combo = botComboOf(b);
    const d = dist2d(b.x, b.z, target.x, target.z);
    // Refonte session 3 : un champion du sommet n'utilise sa combinaison à 3 éléments contre le joueur
    // qu'après l'avoir annoncée (1,4 s) : le joueur comprend le danger et peut fuir.
    const tripleOk = !combo.triple || !target.isPlayer || (b._champAnnT != null && gameTime - b._champAnnT >= 1.4 && d <= 24);
    if (tripleOk && d <= botCastRangeOf(b) + 0.4 && hasLineOfSight(b.alt, b.x, b.z, target.x, target.z)) {
      // Visée avec retard humain : on tire vers le point suivi (qui traîne derrière une cible qui strafe).
      const ax = ai.trackX != null ? ai.trackX : target.x, az = ai.trackZ != null ? ai.trackZ : target.z;
      // Refonte session 3 : à l'altitude 0 (et sous la montagne), les tirs sur le joueur ratent souvent.
      const lowMiss = (b.alt === 0 && target.isPlayer) ? 1.3 : 1;
      const off = (grandom() + grandom() - 1) * ai.inaccuracy * 1.5 * lowMiss;
      const miss = ai.inaccuracy * (combo.zoneR ? 5.0 : 2.4) * lowMiss;
      let tx = ax + rand(-miss, miss), tz = az + rand(-miss, miss);
      let ddx = tx - b.x, ddz = tz - b.z, dd = Math.hypot(ddx, ddz) || 1;
      // Le point visé reste dans la portée de la combinaison ; les projectiles reçoivent en plus un écart d'angle.
      if (dd > combo.range) { tx = b.x + (ddx / dd) * combo.range; tz = b.z + (ddz / dd) * combo.range; }
      else if (!combo.zoneR) { const a2 = Math.atan2(ddx, ddz) + off; tx = b.x + Math.sin(a2) * dd; tz = b.z + Math.cos(a2) * dd; }
      b.aimX = tx; b.aimZ = tz;
      b.facing = Math.atan2(tx - b.x, tz - b.z);
      castSpell(b, tx, tz);
    }
  }
  // v259 : pouvoirs actifs du skin (épiques, légendaires) à partir du niveau 6.
  if (b.alive && b.charPowers && b.charPowers.length && target && target.alive && target.alt === b.alt && b.freeze <= 0) {
    const dPw = dist2d(b.x, b.z, target.x, target.z);
    if (dPw <= 17 && hasLineOfSight(b.alt, b.x, b.z, target.x, target.z)) {
      for (let i = 0; i < b.charPowers.length; i++) {
        const pw = b.charPowers[i];
        if (pw.left > 0.01 || pw.kind === 'zombies') continue;
        b.aimX = target.x; b.aimZ = target.z; b.facing = Math.atan2(target.x - b.x, target.z - b.z);
        if (castCharPower(b, i, true)) break;
      }
    }
  }
}

/* v255 : contrôle final du plafond — 1 bot max sur le joueur à l'altitude 0, 2 aux altitudes 1 et 2.
   Les bots les plus proches du joueur gardent leur cible ; les autres la lâchent (et repartent sur un autre bot). */
function enforcePlayerTargetCap() {
  if (!player || !player.alive || !Array.isArray(bots)) return;
  const onP = bots.filter((b) => b && b.alive && !b._dummy && b.ai && b.ai.targetId === player.id);
  if (!onP.length) return;
  onP.sort((a, b) => dist2d(a.x, a.z, player.x, player.z) - dist2d(b.x, b.z, player.x, player.z));
  const counts = [0, 0, 0];
  for (const b of onP) {
    const k = clamp(b.alt | 0, 0, 2), cap = PLAYER_TARGET_CAP[k] || 1;
    if (counts[k] >= cap) {
      b.ai.targetId = null; b.ai.lastTargetId = null; b.ai.think = 0; b.ai.trackX = null; b.ai.trackZ = null;
    } else counts[k]++;
  }
}

function updateBots(dt) {
  for (const b of bots) {
    if (b.freeze > 0 && b.dashT > 0) b.dashT = 0;
    if (b._dummy && !b.alive) {
      // v148 : un mannequin à terre se relève après 2,2 s, au même endroit.
      if (tut.active && b._dummyDownT && gameTime >= b._dummyDownT) {
        b.alive = true; b.hp = b.maxHp; b.shield = 0; b.poisonStacks = 0; b.poisonTime = 0; b.dot = null; b.freeze = 0; b.blind = 0; b.slowTime = 0; b._dummyDownT = 0;
        if (b._dummySpot) { b.x = b._dummySpot.x; b.z = b._dummySpot.z; }
        b.y = LEVEL_Y[0]; b.alt = 0; b.mesh.position.set(b.x, b.y, b.z); b.mesh.visible = true;
        if (b.np) { b.np.root.style.display = 'flex'; b.np.shown = null; }
        spawnRing(b.x, b.y + 0.14, b.z, 0xffd67d, 2.2, 0.4, 0.4, { opacity: 0.85 });
      }
      continue;
    }
    if (!b.alive) continue;
    if (b._driftVx || b._driftVz) { b.x += (b._driftVx || 0) * dt; b.z += (b._driftVz || 0) * dt; b.y = surfaceY(b.alt, b.x, b.z); b.mesh.position.set(b.x, b.y, b.z); } // tests : cible mobile
    if (freezeBots) continue; // bots figés (captures/tests uniquement)
    if (b.charPowers) for (const pw of b.charPowers) if (pw.left > 0) pw.left = Math.max(0, pw.left - dt);
    // Source Bouillante : projeté en l'air, le bot retombe sans pouvoir agir.
    if (b.launchT > 0) {
      b.launchT -= dt; b.dashT = 0;
      b.airY = Math.max(0, Math.sin(Math.PI * clamp(1 - b.launchT / (b.launchDur || 0.85), 0, 1)) * (b.launchH || 2.6));
      if (b.launchT <= 0) { b.launchT = 0; b.airY = 0; }
      continue;
    }
    if (tut.active) {
      // Didacticiel : les bots ne font rien. Les mannequins regardent simplement le joueur.
      if (b._dummy && player && player.alive) { b.aimX = player.x; b.aimZ = player.z; }
      continue;
    }
    botMoveAndCast(b, dt);
    if (state !== 'playing') return;
    // Anti-clipping : un bot ne reste pas dans la caméra du joueur (distance minimale ~2 m).
    if (player && player.alive && b.alive && b.alt === player.alt && !b.onRamp && !player.onRamp) {
      const dx = b.x - player.x, dz = b.z - player.z, d = Math.hypot(dx, dz), minD = 2.05;
      if (d < minD) {
        const ux = d > 0.001 ? dx / d : Math.sin(b.facing || 0), uz = d > 0.001 ? dz / d : Math.cos(b.facing || 0);
        moveEntity(b, ux * (minD - d), uz * (minD - d), 0.016);
      }
    }
  }
  enforcePlayerTargetCap();
}

/* =====================================================================
   15. ANIMATIONS, NAMEPLATES, CAMÉRA & MINIMAP
   ===================================================================== */
const npVec = new THREE.Vector3();
let attractAngle = 0.7;
const attCam = { ready: false };
let photoZoom = 1, photoCentered = false; // zoom de capture (API de test uniquement) ; 1 = caméra de jeu normale
let photoFaceAngle = null, photoYaw = Math.PI, photoPitch = null; // captures face / dos / profil (API de test uniquement)
const camLook = new THREE.Vector3(0, 7.5, 0);
const camDesired = new THREE.Vector3();
const camTarget = new THREE.Vector3();
const MINI_PX = 328;
let mapCtx = null;

/* v266 : règle unique des étages du dessus. Tout élément (décor, personnage, effet) plus haut que le joueur est caché. */
function altAbovePlayer(alt) { return state === 'playing' && !!player && alt > player.alt; }
function tierAbovePlayer(tier) { return tier > 0 && altAbovePlayer(tier); }
/* v266 : masquage commun à tous les matériaux d'étage (toits, sols, décors, coffre).
   hideT = étage au-dessus du joueur ; hideOcc = occlusion du coffre. Opacité 0 puis maillages masqués. */
function applyUpperFade(um, hideT, hideOcc, kf) {
  const hide = hideT || hideOcc;
  if (um.baseTransparent) {
    const target = hideT ? 0 : hideOcc ? (um.fadeTo ?? um.base * 0.06) : um.base;
    um.m.opacity += (target - um.m.opacity) * kf;
  } else if (um.faded !== hide) {
    um.faded = hide;
    um.m.transparent = hide ? true : um.baseTransparent;
    um.m.depthWrite = hide ? false : um.baseDepthWrite;
    um.m.opacity = hide ? (hideT ? 0 : (um.fadeTo ?? 0.07)) : um.base;
    um.m.needsUpdate = true;
  }
  const vis = !(hide && um.m.opacity < 0.01);
  if (um.nodes) for (const n of um.nodes) if (n.visible !== vis) n.visible = vis;
  return hide;
}

function updateEnvironmentAnimations(dt) {
  const t = gameTime;
  // v266 : un seul calcul par image. hideU1 = terrasses cachées (joueur en bas), hideU2 = sommet caché (joueur en bas ou aux terrasses).
  const hideU1 = tierAbovePlayer(1), hideU2 = tierAbovePlayer(2);
  const kf = dt > 0 ? 1 - Math.exp(-dt * 9) : 1;
  // v259 : sous les étages, on éclaircit le dessous.
  const underNow = state === 'playing' && !!player && player.alt <= 1;
  underState.active = underNow;
  underState.blend += ((underNow ? 1 : 0) - underState.blend) * kf;
  const ub = underState.blend;
  for (const ul of UNDER_LIGHTS) ul.pl.intensity = ul.base * (1 + 1.55 * ub);
  underState.lightScale = 1 + 1.02 * ub;
  if (underLight && player) { underLight.intensity = 88 * ub; underLight.position.set(player.x, player.y + 3.4, player.z); }
  // Toits, falaises et runes des étages du dessus : opacité 0 puis maillages masqués.
  let roofOp = 1;
  for (const rm of roofFadeMats) {
    applyUpperFade(rm, tierAbovePlayer(rm.tier), false, kf);
    if (rm.tier === 1 && !rm.under) roofOp = rm.m.opacity;
  }
  underState.roofOpacity = roofOp;
  // Sols, rampes, portails, décors et coffre des étages du dessus : mêmes règles.
  underState.chestFade += ((hideU2 ? 1 : 0) - underState.chestFade) * kf;
  underState.hideU1 = hideU1; underState.hideU2 = hideU2;
  let upperFadedN = 0, upperSum = 0, upperCnt = 0, upperHiddenN = 0;
  for (const um of upperFadeMats) {
    const hideT = tierAbovePlayer(um.tier);
    const hideOcc = !hideT && um.occBox ? segmentHitsWorldBox(um.occBox) : false;
    if (applyUpperFade(um, hideT, hideOcc, kf)) { upperFadedN++; upperSum += um.m.opacity; upperCnt++; }
    if (hideT) upperHiddenN++;
  }
  underState.upperFaded = upperFadedN; underState.upperHidden = upperHiddenN;
  underState.upperOpacity = upperCnt ? +(upperSum / upperCnt).toFixed(3) : 1;
  // Herbes des étages du dessus masquées avec leur sol.
  for (let a = 0; a < tuftMeshes.length; a++) { const v = !tierAbovePlayer(a); if (tuftMeshes[a].visible !== v) tuftMeshes[a].visible = v; }
  for (const pm of portalMeshes) {
    pm.ring.rotation.y = t * 1.25 + pm.phase;
    pm.ring2.rotation.y = -t * 2.0 + pm.phase;
    pm.ring.position.y = 1.86 + Math.sin(t * 2.1 + pm.phase) * 0.1;
    pm.ring2.position.y = pm.ring.position.y;
    pm.floorRing.rotation.z += dt * 0.55;
    pm.glow.material.opacity = (pm.under ? 0.4 : 0.3) + 0.1 * Math.sin(t * 3 + pm.phase);
    if (pm.beam) pm.beam.material.opacity = (pm.under ? 0.18 : 0.11) + 0.045 * Math.sin(t * 2.3 + pm.phase);
    if (pm.beamCore) pm.beamCore.material.opacity = (pm.under ? 0.3 : 0.16) + 0.07 * Math.sin(t * 3.1 + pm.phase);
    if (pm.under) {
      if (pm.haloRing) { pm.haloRing.rotation.z -= dt * 0.8; pm.haloRing.scale.setScalar(1.85 + 0.12 * Math.sin(t * 2.6 + pm.phase)); }
      if (pm.upArrow) { pm.upArrow.position.y = 3.65 + Math.sin(t * 2.4 + pm.phase) * 0.18; pm.upArrow.rotation.y = t * 1.6; const s = 1 + 0.08 * Math.sin(t * 4 + pm.phase); pm.upArrow.scale.set(s, s, s); }
    }
  }
  for (const bm of beaconMeshes) {
    const vis = !tierAbovePlayer(bm.tier); // v266 : faisceaux des rampes du dessus masqués
    bm.mesh.visible = vis;
    if (vis) bm.mesh.material.opacity = bm.base + bm.amp * Math.sin(t * bm.speed + bm.phase);
  }
  const trapHide = tierAbovePlayer(1); // v266 : pièges des terrasses cachés sous les terrasses, visibles sur place
  for (const tm of TRAP_MESHES) {
    tm.ring.rotation.z += dt * 0.5; tm.cross.rotation.z -= dt * 0.85;
    const pulseA = 0.5 + 0.5 * Math.sin(t * 3.4 + tm.phase);
    const trapFade = trapHide ? (1 - ub) : 1;
    tm.group.visible = trapFade > 0.01;
    tm.ring.material.opacity = (0.62 + 0.25 * pulseA) * trapFade;
    tm.core.material.opacity = (0.1 + 0.08 * pulseA) * trapFade;
    tm.cross.material.opacity = 0.8 * trapFade;
    if (tm.flash > 0) { tm.flash = Math.max(0, tm.flash - dt * 2.8); tm.group.scale.setScalar(1 + tm.flash * 0.13); }
  }
  if (chestLid) {
    const goal = CHEST.opened ? -1.08 : 0;
    chestLid.rotation.x = lerp(chestLid.rotation.x, goal, 1 - Math.exp(-dt * 5));
  }
  // v251 delta : coffre texturé fermé / ouvert (bascule de visibilité, sans pièce mobile).
  if (chestClosedMesh && chestOpenMesh) { chestClosedMesh.visible = !CHEST.opened; chestOpenMesh.visible = CHEST.opened; }
  if (chestBeam && !CHEST.opened) { chestBeam.rotation.y += dt * 0.5; chestBeam.material.opacity = (0.09 + 0.045 * Math.sin(t * 2.3)) * (1 - underState.chestFade); }
  if (chestGlow && !CHEST.opened) chestGlow.material.opacity = (0.46 + 0.15 * Math.sin(t * 2.8)) * (1 - underState.chestFade);
  for (const f of floaters) { f.position.y = f.userData.baseY + Math.sin(t * 0.42 + f.userData.phase) * 0.8; f.rotation.y += dt * 0.09; }
  // v251 delta : décor animé (plateformes flottantes, cascade d'énergie, nuages de brume) et halos des lanternes/braseros.
  // v266 : les décors animés (fx, halos) d'un étage au-dessus du joueur sont masqués (règle unique tierAbovePlayer).
  let decorHiddenN = 0;
  const occPlay = state === 'playing' && !!player && player.alive;
  for (const dd of decorDyn) {
    let ddOcc = false;
    if (occPlay) {
      let bx = dd.box;
      if (!bx && dd.half) { const c = dd.mesh.position; _occBoxTmp.min.set(c.x - dd.half.x, c.y, c.z - dd.half.z); _occBoxTmp.max.set(c.x + dd.half.x, c.y + dd.half.y * 2, c.z + dd.half.z); bx = _occBoxTmp; }
      if (bx && segmentHitsWorldBox(bx)) ddOcc = true;
    }
    const ddHide = tierAbovePlayer(dd.tier) || ddOcc;
    dd.fade += ((ddHide ? 0 : 1) - dd.fade) * kf;
    const fd = dd.fade;
    if (dd.kind === 'float') {
      const yy = dd.baseY + Math.sin(t * 0.5 + dd.phase) * 0.6;
      dd.mesh.position.y = yy; dd.mesh.rotation.y += dt * 0.16;
      dd.mesh.material.opacity = fd;
      if (dd.halo) { dd.halo.position.y = yy + 2.7 + Math.sin(t * 0.5 + dd.phase) * 0.2; dd.halo.material.opacity = (0.16 + 0.07 * Math.sin(t * 1.7 + dd.phase)) * fd; dd.halo.visible = fd > 0.01; }
    } else if (dd.isCascade) {
      dd.mesh.position.y = dd.baseY + Math.sin(t * 3.2 + dd.phase) * 0.06;
      dd.mesh.material.opacity = (0.8 + 0.1 * Math.sin(t * 5.0 + dd.phase)) * fd;
    } else if (dd.isCloud) {
      dd.mesh.position.x += Math.cos(dd.phase) * dt * 0.16; dd.mesh.position.z += Math.sin(dd.phase) * dt * 0.16;
      dd.mesh.material.opacity = (0.46 + 0.12 * Math.sin(t * 0.8 + dd.phase)) * fd;
    }
    dd.mesh.visible = fd > 0.01;
    if (fd < 0.1) decorHiddenN++;
  }
  for (const hl of decorHalos) {
    const hlOcc = occPlay && hl.box && segmentHitsWorldBox(hl.box);
    const hlHide = tierAbovePlayer(hl.tier) || hlOcc;
    hl.fade += ((hlHide ? 0 : 1) - hl.fade) * kf;
    hl.sp.material.opacity = hl.base * (0.82 + 0.18 * Math.sin(t * 2.9 + hl.phase)) * hl.fade;
    hl.sp.visible = hl.fade > 0.01;
    if (hl.fade < 0.1) decorHiddenN++;
  }
  underState.decorFaded = decorHiddenN;
  // v256 : effacement par OCCLUSION caméra→joueur de tous les décors enregistrés (matériaux propres à chaque décor).
  let occFadedN = 0, occHiddenN = 0;
  for (const oc of decorOccluders) {
    const above = tierAbovePlayer(oc.tier);
    const occ = !above && occPlay && decorOccludesPlayer(oc);
    const hide = above || occ;
    oc.hide = hide; oc.above = !!above;
    oc.fade += ((hide ? 1 : 0) - oc.fade) * kf;
    const f = oc.fade;
    if (f > 0.004) {
      if (!oc.faded) { oc.faded = true; for (const ms of oc.mats) { ms.m.transparent = true; ms.m.depthWrite = false; if (ms.baseAlphaTest) ms.m.alphaTest = 0; ms.m.needsUpdate = true; } }
      for (const ms of oc.mats) { const to = Math.min(ms.base, above ? 0 : DECOR_FADE_OPACITY); ms.m.opacity = ms.base + (to - ms.base) * f; }
    } else if (oc.faded) {
      oc.faded = false;
      for (const ms of oc.mats) { ms.m.transparent = ms.baseTransparent; ms.m.depthWrite = ms.baseDepthWrite; ms.m.alphaTest = ms.baseAlphaTest; ms.m.opacity = ms.base; ms.m.needsUpdate = true; }
    }
    // v265 : décor d'un étage du dessus : totalement invisible (opacité 0 puis groupe masqué).
    if (oc.root) { const vis = !(above && f > 0.97); if (oc.root.visible !== vis) oc.root.visible = vis; }
    if (f > 0.5) occFadedN++;
    if (above && f > 0.97) occHiddenN++;
  }
  underState.occFaded = occFadedN; underState.occHidden = occHiddenN; underState.occTotal = decorOccluders.length;
}

function updateActorVisuals(dt) {
  const t = gameTime;
  for (const e of combatants) {
    if (!e.alive || !e.mesh) continue;
    const visAct = !altAbovePlayer(e.alt); // v266 : aucun personnage visible sur un étage caché (au-dessus du joueur)
    if (e.mesh.visible !== visAct) e.mesh.visible = visAct;
    if (e.blobShadow && e.blobShadow.visible !== visAct) e.blobShadow.visible = visAct;
    const v = e.visual;
    const moving = e.dashT > 0 || Math.abs(e.x - (e._px ?? e.x)) + Math.abs(e.z - (e._pz ?? e.z)) > 0.002;
    e._px = e.x; e._pz = e.z;
    e.fallDrop = Math.max(0, (e.fallDrop || 0) - dt * 18);
    const bob = moving ? Math.abs(Math.sin(t * 9 + e.id * 1.3)) * 0.085 : Math.sin(t * 2.2 + e.id) * 0.028;
    e.mesh.position.set(e.x, e.y + e.fallDrop + (e.dashT > 0 ? 0.12 : 0) + (e.hopY || 0) + (e.ai ? (e.airY || 0) : 0), e.z);
    // Ombre au sol sous chaque personnage : reste sur le sol de l'étage, rétrécit quand le personnage saute/dash.
    if (e.blobShadow) {
      const bs = e.blobShadow; bs.visible = visAct;
      const airH = Math.max(0, (e.airY || 0)) + (e.dashT > 0 ? 0.5 : 0);
      bs.position.set(e.x, (e.y != null ? e.y : LEVEL_Y[e.alt]) + 0.085, e.z);
      const sc = clamp(1 - airH * 0.14, 0.55, 1) * (e.isPlayer ? 1.16 : 0.98);
      bs.scale.setScalar(sc);
      bs.material.opacity = 0.44 * clamp(1 - airH * 0.12, 0.45, 1);
    }
    let desiredFace = Math.atan2(e.aimX - e.x, e.aimZ - e.z);
    if (!Number.isFinite(desiredFace)) desiredFace = e.facing;
    e.facing += normAngle(desiredFace - e.facing) * Math.min(1, dt * 14);
    e.mesh.rotation.y = e.facing;
    // v259 : un seul sprite, orienté selon la direction par rapport à la caméra (avant / droite / arrière / gauche).
    if (v.skinSprite) {
      const camDx = camera.position.x - e.x, camDz = camera.position.z - e.z, camL = Math.hypot(camDx, camDz) || 1;
      const tx = camDx / camL, tz = camDz / camL;
      const fx = Math.sin(e.facing || 0), fz = Math.cos(e.facing || 0);
      const view = skinViewForRel(Math.atan2(fx * tz - fz * tx, fx * tx + fz * tz));
      if (v.skinView !== view) {
        v.skinView = view;
        const path = skinCutPath(v.skinKey || 'paysan', view);
        v.skinSprite.material.map = driveTex(path);
        v.skinSprite.material.needsUpdate = true;
        if (v.skinSprite.userData.realArt) { v.skinSprite.userData.realArt.view = view; v.skinSprite.userData.realArt.path = path; }
      }
    }
    e.mesh.rotation.x = e.dashT > 0 ? lerp(e.mesh.rotation.x, 0.22, Math.min(1, dt * 18)) : lerp(e.mesh.rotation.x, 0, Math.min(1, dt * 12));
    if (e.flash > 0) { const k = 1 + Math.sin(e.flash * 85) * 0.035; v.body.scale.setScalar(k); } else if (v.body.scale.x !== 1) v.body.scale.setScalar(1);
    v.body.position.y = bob;
    // v251 delta : léger balancement en marchant (robe 3D) + orbe qui brille et pulse.
    const swayK = Math.min(1, dt * 10);
    const swayZ = moving ? Math.sin(t * 9 + e.id * 1.3) * 0.065 : Math.sin(t * 2.0 + e.id) * 0.014;
    v.body.rotation.z = lerp(v.body.rotation.z || 0, swayZ, swayK);
    v.body.rotation.x = lerp(v.body.rotation.x || 0, moving ? 0.045 : 0, swayK);
    v.staff.rotation.z = -0.14 + Math.sin(t * 3.1 + e.id) * 0.04 + (moving ? Math.sin(t * 9 + e.id * 1.3) * 0.05 : 0);
    v.staff.rotation.x = lerp(v.staff.rotation.x || 0, moving ? Math.sin(t * 9 + e.id * 1.3) * 0.08 : 0, swayK);
    v.orbGlow.material.opacity = 0.5 + 0.2 * Math.sin(t * 4.2 + e.id);
    if (v.orbBase) { const pk = 1 + 0.1 * Math.sin(t * 4.2 + e.id); v.orb.scale.set(v.orbBase.x * pk, v.orbBase.y * pk, v.orbBase.z * pk); }
    v.orb.rotation.y += dt * 1.6;
    v.groundRing.rotation.z += dt * (e.isPlayer ? 0.55 : 0.25);
    if (e.isPlayer) { const sc = 1.22 + 0.055 * Math.sin(t * 3); v.groundRing.scale.set(sc, sc, 1); }
    v.bubble.visible = e.shield > 0.5;
    if (v.bubble.visible) { v.bubble.rotation.y += dt * 0.8; v.bubble.rotation.x += dt * 0.4; v.bubble.material.opacity = 0.16 + 0.08 * Math.sin(t * 5); }
    // v251 : contour lumineux (halo) sur le joueur et les ennemis quand on est sous l'arène.
    if (v.underAura) {
      const ubA = underState.blend || 0;
      const on = ubA > 0.03 && !!player && e.alt === player.alt;
      v.underAura.visible = on;
      if (on) {
        const pulse = 0.86 + 0.14 * Math.sin(t * 4 + e.id * 1.7), sc = 1 + 0.05 * Math.sin(t * 3.2 + e.id);
        v.underAura.material.opacity = (e.isPlayer ? 0.32 : 0.3) * Math.min(1, ubA * 1.15) * pulse;
        v.underAura.scale.set(3.5 * sc, 3.1 * sc, 1);
      }
    }
    // Vague 243 : ennemi gelé dans un bloc de glace semi-transparent qui se fissure ; lanceur semi-transparent dans la Brume Tourbillonnante.
    const inMael = zones.some((z) => z.kind === 'vve' && z.alt === e.alt && z.t > 0.05 && z.t < z.dur - 0.05 && dist2d(e.x, e.z, z.x, z.z) <= z.r + 0.2);
    const frozen = !e.isPlayer && e.freeze > 0 && !!v.iceBlock;
    const mode = frozen ? 1 : (inMael ? 2 : 0);
    if (mode !== e._iceMode) {
      e._iceMode = mode;
      if (v.iceBlock) v.iceBlock.visible = frozen;
      const bodyMats = v.bodyMats || (v.bodyMat ? [v.bodyMat] : []);
      for (const bm of bodyMats) {
        bm.transparent = mode !== 0; bm.opacity = frozen ? 0.55 : inMael ? 0.4 : 1; bm.depthWrite = mode === 0;
        bm.color.setHex(frozen ? 0x9fdcff : inMael ? 0xdff2ff : 0xffffff);
        bm.needsUpdate = true;
      }
    }
    if (frozen) {
      const k = 1 + 0.03 * Math.sin(t * 30 + e.id);
      v.iceBlock.scale.set(k, 1, 1 / k);
      v.iceBlock.rotation.y = 0.22 + Math.sin(t * 7 + e.id) * 0.045;
      if (v.iceCrackMat) v.iceCrackMat.opacity = 0.62 + 0.32 * Math.abs(Math.sin(t * 10 + e.id));
    }
    // Nuage de Braise : petites flammes sur les épaules des ennemis qui sont dedans.
    if (!e.isPlayer) {
      const inBraise = zones.some((z) => z.kind === 'braise' && z.alt === e.alt && z.t > 0.12 && z.t < z.dur - 0.3 && dist2d(e.x, e.z, z.x, z.z) <= z.r + 0.3);
      if (inBraise && !e.braiseFx) {
        const bg = new THREE.Group();
        for (const s of [-1, 1]) {
          const f1 = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex, color: 0xff7a22, transparent: true, opacity: 0.9, depthWrite: false, blending: THREE.AdditiveBlending }));
          f1.position.set(s * 0.74, 2.16, 0.06); f1.scale.set(0.62, 0.98, 1); bg.add(f1);
          const f2 = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex, color: 0xffe08a, transparent: true, opacity: 0.9, depthWrite: false, blending: THREE.AdditiveBlending }));
          f2.position.set(s * 0.74, 2.46, 0.06); f2.scale.set(0.34, 0.62, 1); bg.add(f2);
        }
        bg.visible = false; e.mesh.add(bg); e.braiseFx = bg;
      }
      if (e.braiseFx) {
        e.braiseFx.visible = inBraise;
        if (inBraise) {
          const fl = 1 + 0.16 * Math.sin(t * 19 + e.id * 2.1) + 0.08 * Math.sin(t * 31 + e.id);
          e.braiseFx.scale.set(1, fl, 1);
          e.braiseFx.children.forEach((c, ci) => { c.material.opacity = 0.78 + 0.18 * Math.sin(t * 23 + ci * 2 + e.id); c.material.rotation = Math.sin(t * 9 + ci + e.id) * 0.14; });
        }
      }
    }
  }
}

/* v262 : rectangles des boutons d'action visibles (ATTAQUE, DASH, pouvoirs du personnage, Surcharge) pour garder les étiquettes des bots lisibles. */
function nameplateHudRects() {
  const out = [];
  for (const idEl of ['btn-fire', 'btn-dash', 'btn-cpower-1', 'btn-cpower-2', 'btn-power']) {
    const el = document.getElementById(idEl);
    if (!el || el.classList.contains('hidden')) continue;
    const cs = getComputedStyle(el);
    if (cs.display === 'none' || cs.visibility === 'hidden' || Number(cs.opacity) === 0) continue;
    const r = el.getBoundingClientRect();
    if (r.width < 2 || r.height < 2) continue;
    out.push({ left: r.left - 4, top: r.top - 4, right: r.right + 4, bottom: r.bottom + 4 });
  }
  return out;
}
/* Étiquette (centre cx, cy ; demi-taille halfW x halfH) : si elle chevauche un bouton, elle monte au-dessus, sinon elle se décale à côté. */
function nameplateAvoidHud(cx, cy, halfW, halfH, W, topSafe, rects) {
  const over = (x, y) => rects.filter((r) => x + halfW > r.left && x - halfW < r.right && y + halfH > r.top && y - halfH < r.bottom);
  let hits = over(cx, cy);
  if (!hits.length) return { sx: cx, sy: cy };
  // 1) monter au-dessus des boutons qui gênent (au plus haut d'entre eux).
  for (let pass = 0; pass < 3; pass++) {
    const y = Math.min(...hits.map((r) => r.top)) - halfH;
    if (y - halfH < topSafe) break;
    hits = over(cx, y);
    if (!hits.length) return { sx: cx, sy: y };
  }
  // 2) se décaler à gauche ou à droite du bouton, du côté le plus proche de la position d'origine.
  const side = [];
  for (const r of hits) {
    const lx = r.left - halfW, rx = r.right + halfW;
    if (lx - halfW >= 4 && !over(lx, cy).length) side.push({ sx: lx, sy: cy });
    if (rx + halfW <= W - 4 && !over(rx, cy).length) side.push({ sx: rx, sy: cy });
  }
  if (side.length) { side.sort((a, b) => Math.abs(a.sx - cx) - Math.abs(b.sx - cx)); return side[0]; }
  // 3) repli : juste au-dessus du bouton qui gêne, sans sortir de l'écran.
  const top = Math.min(...rects.filter((r) => cx + halfW > r.left && cx - halfW < r.right).map((r) => r.top));
  if (Number.isFinite(top)) return { sx: cx, sy: Math.max(topSafe + halfH, Math.min(cy, top - halfH)) };
  return { sx: cx, sy: cy };
}
function updateNameplates() {
  if (!player) return;
  const W = innerWidth, H = innerHeight;
  const eyeY = (player.y || 0) + (player.airY || 0) + EYE_H;
  const dir = dirFromYawPitch(camState.yaw, camState.pitch);
  let hudRects = null;
  for (const b of bots) {
    if (!b.np) continue;
    const root = b.np.root;
    if (!b.alive) { if (b.np.shown !== false) { root.style.display = 'none'; b.np.shown = false; } continue; }
    const dPlayer = dist2d(b.x, b.z, player.x, player.z);
    // Pas de nom à travers les murs, ni depuis un autre étage : visé (centre de l'écran) ou proche (< 7,5 m).
    // Refonte session 1 : nom + barre de vie visibles à mi-distance (28 m, même altitude, ligne de vue),
    // Refonte session 3 : icône d'élément dominant devant le nom (Feu, Eau, Vent).
    // sans condition de visée au centre de l'écran.
    let visible = b.alt === player.alt && dPlayer < 28;
    if (visible && !hasLineOfSight(player.alt, player.x, player.z, b.x, b.z)) visible = false;
    if (visible) {
      npVec.set(b.x, (b.y || 0) + (b.hopY || 0) + 2.95, b.z).project(camera);
      const rawSx = (npVec.x * 0.5 + 0.5) * W, rawSy = (-npVec.y * 0.5 + 0.5) * H;
      visible = npVec.z < 1 && npVec.z > -1 && rawSx > -12 && rawSx < W + 12 && rawSy > -12 && rawSy < H + 12;
      if (visible) {
        if (b.np.shown !== true) { root.style.display = 'flex'; b.np.shown = true; }
        const sc = clamp(1.12 - dPlayer / 60, 0.82, 1.08);
        // Vague 245 : étiquette maintenue entièrement dans l'écran, jamais coupée aux bords.
        if (!b.np.w) { b.np.w = root.offsetWidth || 128; b.np.h = root.offsetHeight || 34; }
        // v262 : taille réelle à l'écran (translate(-100%) puis scale autour du centre) pour un placement exact.
        const halfW = b.np.w * sc * 0.5, halfH = b.np.h * sc * 0.5, baseHalfH = b.np.h * 0.5;
        // Vague 245 (revue visuelle) : l'étiquette reste sous le bandeau HUD haut au lieu de passer derrière (desktop et tactile).
        const topSafe = isTouchUi() ? 84 : 82;
        let sx = clamp(rawSx, halfW + 6, Math.max(halfW + 6, W - halfW - 6));
        let sy = clamp(rawSy, topSafe + baseHalfH + halfH, Math.max(topSafe + baseHalfH + halfH, H - 4 + baseHalfH - halfH));
        // v262 : l'étiquette ne passe plus sous ATTAQUE, DASH, pouvoirs et Surcharge : elle monte au-dessus ou se décale.
        if (hudRects === null) hudRects = nameplateHudRects();
        if (hudRects.length) { const pos = nameplateAvoidHud(sx, sy - baseHalfH, halfW, halfH, W, topSafe, hudRects); sx = pos.sx; sy = pos.sy + baseHalfH; }
        const tr = `translate3d(${sx.toFixed(1)}px, ${sy.toFixed(1)}px, 0) translate(-50%, -100%) scale(${sc.toFixed(2)})`;
        if (b.np.transform !== tr) { b.np.transform = tr; root.style.transform = tr; }
        const op = clamp(1.25 - dPlayer / 34, 0.65, 1).toFixed(2);
        if (b.np.opacity !== op) { b.np.opacity = op; root.style.opacity = op; }
      } else if (b.np.shown !== false) { root.style.display = 'none'; b.np.shown = false; }
    } else if (b.np.shown !== false) { root.style.display = 'none'; b.np.shown = false; }
    if (b.np.shown !== true) continue;
    const hpFrac = clamp(b.hp / b.maxHp, 0, 1);
    if (Math.abs(hpFrac - b.np.lastHp) > 0.004) { b.np.fill.style.width = (hpFrac * 100).toFixed(1) + '%'; b.np.lastHp = hpFrac; }
    const inMist = Math.hypot(b.x, b.z) > mist.current + 0.1;
    if (inMist !== b.np.mist) { b.np.mist = inMist; b.np.bar.classList.toggle('np-mist', inMist); }
    if (b.np.lastLvl !== b.level) { b.np.lvl.textContent = `Nv ${b.level}`; b.np.lastLvl = b.level; }
  }
}

/* Refonte session 3 : le champion du sommet (combinaison à 3 éléments) est annoncé quand le joueur approche. */
const champAlert = { active: false, botId: null, name: '', comboKey: '', text: '', at: -999 };
function updateChampionAlerts() {
  if (!player || !player.alive || state !== 'playing' || tut.active) { champAlert.active = false; return; }
  if (player.alt !== 2) { champAlert.active = false; return; }
  for (const b of bots) {
    if (!b.alive || b._dummy || b.alt !== 2) continue;
    const combo = COMBOS[b.comboKey];
    if (!combo || !combo.triple) continue;
    if (gameTime - (b._champAnnT == null ? -999 : b._champAnnT) < 24) continue;
    if (!hasLineOfSight(2, player.x, player.z, b.x, b.z)) continue;
    const d = dist2d(player.x, player.z, b.x, b.z);
    if (d > 22) continue;
    b._champAnnT = gameTime;
    const txt = `Champion du sommet : ${b.name} — ${combo.name} (${combo.tag}) !`;
    champAlert.active = true; champAlert.botId = b.id; champAlert.name = b.name; champAlert.comboKey = combo.key; champAlert.text = txt; champAlert.at = gameTime;
    showToast(txt, 'danger');
    showZoneToast(`${b.name} · ${combo.name} (3 éléments)`, 'danger');
    sfx('portal');
    break;
  }
}

function updateCamera(dt) {
  if (state === 'menu' || !player) {
    // Caméra d'attraction du menu (l'arène tourne en arrière-plan).
    attractAngle += dt * 0.055;
    const rad = 78;
    camDesired.set(Math.cos(attractAngle) * rad, 40 + Math.sin(attractAngle * 0.8) * 4, Math.sin(attractAngle) * rad);
    if (!attCam.ready) { camera.position.copy(camDesired); camLook.set(0, 7.2, 0); attCam.ready = true; }
    else { camera.position.lerp(camDesired, 1 - Math.exp(-dt * 1.3)); camLook.lerp(camTarget.set(0, 7.2, 0), 1 - Math.exp(-dt * 2)); }
    camera.up.set(0, 1, 0);
    camera.lookAt(camLook);
    if (camera.fov !== 60) { camera.fov = 60; camera.updateProjectionMatrix(); }
    viewGroup.visible = false;
    return;
  }
  // ---- Vague 242 : vue du dessus inclinée (~58°), caméra douce derrière le joueur et décalée vers la visée ----
  const st = profile.settings;
  const aimingNow = input.aiming && state === 'playing' && player.alive && !isTouchUi();
  camState.aimBlend = (camState.aimBlend || 0) + ((aimingNow ? 1 : 0) - (camState.aimBlend || 0)) * (1 - Math.exp(-dt * 14));
  if (camState.aimBlend < 0.002) camState.aimBlend = 0;
  const aim = camState.aimBlend;
  const touchCam = isTouchUi();
  // v251 : sous l'arène, la caméra se rapproche et se redresse légèrement pour mieux voir le joueur, les ennemis et les cristaux.
  camState.underBlend = (camState.underBlend || 0) + ((underState.blend || 0) - (camState.underBlend || 0)) * (1 - Math.exp(-dt * 8));
  if (camState.underBlend < 0.002) camState.underBlend = 0;
  const ubCam = camState.underBlend;
  const dist = (touchCam ? TOP_DIST + 2.0 : TOP_DIST) * (1 - 0.17 * aim) * (1 - 0.18 * ubCam) * photoZoom; // léger zoom en visée précise ; photoZoom = 1 en jeu
  const fy = Math.sin(camState.yaw), fz = Math.cos(camState.yaw);
  // Vague 245 : sur téléphone, caméra fixe (yaw = π) et décalage réduit : le personnage reste près du centre, suivi sans à-coup.
  const pitch = photoPitch != null ? photoPitch : (photoCentered ? 0.62 : TOP_PITCH + 0.10 * ubCam);
  const lead = photoCentered ? 0 : (touchCam ? 1.2 : 2.4 + aim * 1.8);
  const px = player.x - fy * dist * Math.cos(pitch);
  const py = player.y + 1.1 + dist * Math.sin(pitch) + Math.max(0, player.fallDrop || 0) * 0.25;
  const pz = player.z - fz * dist * Math.cos(pitch);
  const lx = player.x + fy * lead, ly = player.y + (photoPitch != null ? 1.9 : photoCentered ? 1.75 : 1.05) + ubCam * 0.25, lz = player.z + fz * lead;
  if (!camState.topReady) { camState.pos.set(px, py, pz); camState.look.set(lx, ly, lz); camState.topReady = true; }
  else {
    const kp = 1 - Math.exp(-dt * (touchCam ? 9.5 : 8.5)), kl = 1 - Math.exp(-dt * (touchCam ? 12 : 11));
    camState.pos.x += (px - camState.pos.x) * kp; camState.pos.y += (py - camState.pos.y) * kp; camState.pos.z += (pz - camState.pos.z) * kp;
    camState.look.x += (lx - camState.look.x) * kl; camState.look.y += (ly - camState.look.y) * kl; camState.look.z += (lz - camState.look.z) * kl;
  }
  cameraShake = Math.max(0, cameraShake - dt * 2.9);
  let shX = 0, shY = 0;
  if (st.shake && cameraShake > 0.001) { shX = (vrand() - 0.5) * cameraShake * 0.55; shY = (vrand() - 0.5) * cameraShake * 0.42; }
  camera.position.set(camState.pos.x + shX, camState.pos.y, camState.pos.z + shY);
  camera.up.set(0, 1, 0);
  camera.lookAt(camState.look.x, camState.look.y, camState.look.z);
  const targetFov = (isTouchUi() ? TOP_FOV + 2 : TOP_FOV) * (1 - 0.10 * aim);
  if (Math.abs(camera.fov - targetFov) > 0.01) { camera.fov = targetFov; camera.updateProjectionMatrix(); }
  viewGroup.visible = false;
  updateAimGuide(aimingNow);
}
/* v255 : guide de visée au sol pour les 20 sorts — tous avancent depuis le lanceur dans la direction visée.
   « advance » (couloir large + cercle d'impact en bout de course) : Boule explosive, Vapeur, Tornade, Cœur de Fournaise,
   Nuage de Braise, Serpent, Source Bouillante, Brume Tourbillonnante, Équilibre d'Éther, Lame de Marée.
   Cône : Jet torrentiel. Dash : Pas de Tempête. Ligne + flèche : les 4 attaques de base et les projectiles (Lame de vent, Éclats, Pluie de Givre, Aile Incendiaire). */
const AIM_ADVANCE_COMBOS = { ff: 1, fe: 1, fv: 1, fff: 1, ffv: 1, ffe: 1, eef: 1, vve: 1, fev: 1, eee: 1 };
const aimGuide = { ready: false, group: null, ring: null, fill: null, line: null, railA: null, railB: null, head: null, chevrons: [], mats: [], info: { visible: false, combo: 'base', mode: 'line', radius: 0, len: 0, target: null } };
function ensureAimGuide() {
  if (aimGuide.ready) return aimGuide;
  const g = new THREE.Group(); g.name = 'aim-guide';
  const mk = (op) => { const m = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: op, depthWrite: false, depthTest: false, side: THREE.DoubleSide }); m.userData.baseOp = op; aimGuide.mats.push(m); return m; };
  const stripGeo = new THREE.PlaneGeometry(1, 1);
  const triGeo = new THREE.BufferGeometry(); triGeo.setAttribute('position', new THREE.Float32BufferAttribute([-0.8, 0, 0, 0.8, 0, 0, 0, 1.5, 0], 3)); triGeo.computeVertexNormals();
  const ringGeo = new THREE.RingGeometry(0.9, 1, 48);
  const fillGeo = new THREE.CircleGeometry(1, 40);
  aimGuide.fill = new THREE.Mesh(fillGeo, mk(0.16)); aimGuide.fill.rotation.x = -Math.PI / 2; aimGuide.fill.renderOrder = 12; g.add(aimGuide.fill);
  aimGuide.ring = new THREE.Mesh(ringGeo, mk(0.92)); aimGuide.ring.rotation.x = -Math.PI / 2; aimGuide.ring.renderOrder = 13; g.add(aimGuide.ring);
  aimGuide.line = new THREE.Mesh(stripGeo, mk(0.32)); aimGuide.line.rotation.order = 'YXZ'; aimGuide.line.renderOrder = 12; g.add(aimGuide.line);
  aimGuide.railA = new THREE.Mesh(stripGeo, mk(0.8)); aimGuide.railA.rotation.order = 'YXZ'; aimGuide.railA.renderOrder = 13; g.add(aimGuide.railA);
  aimGuide.railB = new THREE.Mesh(stripGeo, mk(0.8)); aimGuide.railB.rotation.order = 'YXZ'; aimGuide.railB.renderOrder = 13; g.add(aimGuide.railB);
  aimGuide.head = new THREE.Mesh(triGeo, mk(0.95)); aimGuide.head.rotation.order = 'YXZ'; aimGuide.head.renderOrder = 14; g.add(aimGuide.head);
  for (let i = 0; i < 3; i++) { const c = new THREE.Mesh(triGeo, mk(0.85)); c.rotation.order = 'YXZ'; c.renderOrder = 14; g.add(c); aimGuide.chevrons.push(c); }
  g.visible = false; scene.add(g);
  aimGuide.group = g; aimGuide.ready = true; g.traverse((o) => { if (o.isMesh) o.frustumCulled = false; });
  return aimGuide;
}
function updateAimGuide(precise) {
  // Trajectoire pointillée courte pendant la visée précise (clic droit maintenu) — existant v242.
  if (!camState.aimLine) {
    const geo = new THREE.BufferGeometry();
    const pos = new Float32Array(14 * 3);
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    const lm = new THREE.LineDashedMaterial({ color: 0xffe6a8, dashSize: 0.6, gapSize: 0.38, transparent: true, opacity: 0.95, depthTest: false });
    camState.aimLine = new THREE.Line(geo, lm); camState.aimLine.frustumCulled = false; camState.aimLine.renderOrder = 15; camState.aimLine.visible = false;
    scene.add(camState.aimLine); camState.aimLinePos = pos;
  }
  const L = camState.aimLine;
  const showDashed = !!precise && !!player && player.alive;
  if (!showDashed) L.visible = false;
  else {
    L.visible = true;
    const adx = player.aimX - player.x, adz = player.aimZ - player.z, adl = Math.hypot(adx, adz) || 1;
    const fx = adx / adl, fz = adz / adl, gy = (player.y || 0) + 0.26, len = Math.min(14, Math.max(2.5, adl));
    for (let i = 0; i < 14; i++) { const d = 1.1 + (len - 1.1) * (i / 13); camState.aimLinePos[i * 3] = player.x + fx * d; camState.aimLinePos[i * 3 + 1] = gy; camState.aimLinePos[i * 3 + 2] = player.z + fz * d; }
    L.geometry.attributes.position.needsUpdate = true; L.computeLineDistances(); L.material.opacity = 0.7 + 0.25 * Math.sin(performance.now() * 0.012);
  }
  const guide = ensureAimGuide();
  const show = state === 'playing' && !!player && player.alive;
  if (!show) { guide.group.visible = false; guide.info.visible = false; return; }
  const combo = comboOf(player), key = combo.key, color = combo.color != null ? combo.color : 0xffffff, range = combo.range || 15;
  let dx = player.aimX - player.x, dz = player.aimZ - player.z, dl = Math.hypot(dx, dz);
  if (!(dl > 0.2) || !Number.isFinite(dl)) { dx = Math.sin(player.facing || 0); dz = Math.cos(player.facing || 0); dl = 1; }
  dx /= dl; dz /= dl;
  const mode = key === 'ee' ? 'cone' : key === 'vvv' ? 'dash' : AIM_ADVANCE_COMBOS[key] ? 'advance' : 'line';
  const radius = mode === 'advance' ? (combo.zoneR || 2.5) : 0.95;
  const len = range;
  const tx = player.x + dx * len, tz = player.z + dz * len;
  const ang = Math.atan2(dx, dz), now = performance.now() * 0.001;
  const gy = (player.y || 0) + 0.24, gyT = surfaceY(player.alt, tx, tz, player.y) + 0.24;
  for (const m of guide.mats) m.color.setHex(color);
  guide.group.visible = true;
  guide.info = { visible: true, combo: key, name: combo.name, mode, radius: +radius.toFixed(2), len: +len.toFixed(2), target: { x: +tx.toFixed(2), z: +tz.toFixed(2) }, dir: { x: +dx.toFixed(2), z: +dz.toFixed(2) } };
  const showCircle = mode === 'advance' || mode === 'line';
  guide.ring.visible = showCircle; guide.fill.visible = showCircle;
  if (showCircle) {
    guide.ring.position.set(tx, gyT + 0.02, tz); guide.ring.scale.setScalar(radius); guide.fill.position.set(tx, gyT, tz); guide.fill.scale.setScalar(radius);
    guide.fill.material.opacity = 0.13 + 0.04 * Math.sin(now * 6); guide.ring.material.opacity = 0.82 + 0.14 * Math.abs(Math.sin(now * 3.5));
  }
  const w = mode === 'cone' ? Math.max(1.6, range * 0.5) : mode === 'advance' ? (combo.zoneR || 2.5) * 2 : mode === 'dash' ? 3.6 : 0.72;
  const lx = (player.x + tx) / 2, lz = (player.z + tz) / 2;
  guide.line.position.set(lx, gy + 0.01, lz); guide.line.rotation.y = ang; guide.line.rotation.x = Math.PI / 2; guide.line.scale.set(w, len, 1);
  guide.line.material.opacity = (mode === 'cone' || mode === 'dash') ? 0.24 : mode === 'advance' ? 0.2 : 0.3;
  const showRails = mode === 'advance' || mode === 'line';
  guide.railA.visible = showRails; guide.railB.visible = showRails;
  if (showRails) {
    const px = Math.cos(ang), pz = -Math.sin(ang), ro = mode === 'advance' ? w * 0.5 : 0.36;
    for (const [rail, sgn] of [[guide.railA, -1], [guide.railB, 1]]) {
      rail.position.set(lx + px * sgn * ro, gy + 0.02, lz + pz * sgn * ro); rail.rotation.y = ang; rail.rotation.x = Math.PI / 2; rail.scale.set(0.075, len, 1);
    }
  }
  const hs = mode === 'line' || mode === 'advance' ? 0.85 : 1.35;
  guide.head.position.set(tx - dx * 0.8 * hs, gyT + 0.04, tz - dz * 0.8 * hs); guide.head.rotation.y = ang; guide.head.rotation.x = Math.PI / 2; guide.head.scale.setScalar(hs);
  for (let i = 0; i < guide.chevrons.length; i++) {
    const c = guide.chevrons[i], ph = (now * 1.15 + i / 3) % 1, d = 1.2 + (len - 1.8) * ph;
    c.position.set(player.x + dx * d, gy + 0.04, player.z + dz * d); c.rotation.y = ang; c.rotation.x = Math.PI / 2; c.scale.setScalar((mode === 'line' || mode === 'advance' ? 0.55 : 0.8) * (0.7 + 0.3 * ph));
    c.material.opacity = 0.25 + 0.75 * Math.sin(Math.PI * ph);
  }
}

/* ---------- Boussole (ruban en haut au centre) ---------- */
const COMPASS_NAMES = ['N', 'E', 'S', 'O'];
function headingOfDir(x, z) { return ((Math.PI - Math.atan2(x, z)) * 180 / Math.PI + 360) % 360; }
let _compassGrad = null, _compassKey = '';
/* v260 : pictos vectoriels de la boussole / mini-carte (couronne = coffre fermé, étoile = coffre ouvert) — aucun glyphe de police. */
function drawMapGlyph(ctx, kind, x, y, r, color) {
  ctx.save();
  ctx.translate(x, y); ctx.fillStyle = color; ctx.strokeStyle = 'rgba(4,14,22,0.85)'; ctx.lineWidth = 1.4;
  ctx.beginPath();
  if (kind === 'crown') {
    ctx.moveTo(-r, -r * 0.45); ctx.lineTo(-r * 0.55, r * 0.25); ctx.lineTo(0, -r * 0.85); ctx.lineTo(r * 0.55, r * 0.25); ctx.lineTo(r, -r * 0.45);
    ctx.lineTo(r * 0.8, r * 0.7); ctx.lineTo(-r * 0.8, r * 0.7); ctx.closePath();
  } else {
    for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + i * Math.PI / 5, rr = i % 2 ? r * 0.45 : r; const px = Math.cos(a) * rr, py = Math.sin(a) * rr; if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py); }
    ctx.closePath();
  }
  ctx.fill(); ctx.stroke();
  ctx.restore();
}
function drawCompass() {
  const cv = dom.compass; if (!cv || !player) return;
  const ctx = cv.getContext('2d'); const W = cv.width, H = cv.height;
  ctx.clearRect(0, 0, W, H);
  const heading = headingOfDir(Math.sin(camState.yaw), Math.cos(camState.yaw));
  const cx = W / 2, ppd = 2.9, span = cx / ppd;
  const key = W + 'x' + H;
  if (!_compassGrad || _compassKey !== key) {
    _compassKey = key; _compassGrad = ctx.createLinearGradient(0, 0, W, 0);
    _compassGrad.addColorStop(0, 'rgba(6,18,28,0)'); _compassGrad.addColorStop(0.16, 'rgba(6,18,28,0.7)'); _compassGrad.addColorStop(0.84, 'rgba(6,18,28,0.7)'); _compassGrad.addColorStop(1, 'rgba(6,18,28,0)');
  }
  ctx.fillStyle = _compassGrad; ctx.fillRect(0, 0, W, H);
  const start = Math.floor((heading - span) / 15) * 15;
  for (let d = start; d <= heading + span; d += 15) {
    const delta = d - heading; if (Math.abs(delta) > span) continue;
    const x = cx + delta * ppd;
    const norm = ((d % 360) + 360) % 360;
    const major = norm % 90 === 0;
    const fade = 1 - Math.pow(Math.abs(delta) / span, 2);
    ctx.globalAlpha = clamp(fade, 0, 1);
    ctx.strokeStyle = major ? 'rgba(255,232,190,0.95)' : 'rgba(160,200,215,0.65)';
    ctx.lineWidth = major ? 2.5 : 1.5;
    ctx.beginPath(); ctx.moveTo(x, 5); ctx.lineTo(x, major ? 17 : 12); ctx.stroke();
    if (major) {
      ctx.fillStyle = norm === 0 ? '#ffd67d' : '#e9f6fa'; ctx.font = 'bold 19px Trebuchet MS, sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'top';
      ctx.fillText(COMPASS_NAMES[norm / 90], x, 19);
    } else if (norm % 45 === 0) {
      ctx.fillStyle = 'rgba(180,210,220,0.7)'; ctx.font = 'bold 11px Trebuchet MS, sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'top'; ctx.fillText(String(norm), x, 19);
    }
  }
  ctx.globalAlpha = 1;
  // Marqueurs : portails, rampes et sommet/coffre.
  const markers = [];
  for (const p of PORTALS) if (p.alt === player.alt) markers.push({ x: p.x, z: p.z, col: p.toAlt === 2 ? '#ffcf7a' : '#68e3ff', kind: 'portal' });
  for (const r of RAMPS) if (r.from === player.alt) markers.push({ x: r.bx, z: r.bz, col: '#aef0ff', kind: 'ramp' });
  if (player.alt < 2) markers.push({ x: 0, z: 0, col: '#ffd67d', kind: 'summit' });
  for (const m of markers) {
    const bearing = headingOfDir(m.x - player.x, m.z - player.z);
    const delta = ((bearing - heading + 540) % 360) - 180;
    if (Math.abs(delta) > span - 4) continue;
    const x = cx + delta * ppd;
    const fade = 1 - Math.pow(Math.abs(delta) / (span - 4), 2);
    ctx.globalAlpha = clamp(fade + 0.15, 0, 1);
    if (m.kind === 'summit') {
      drawMapGlyph(ctx, player.alt === 2 && CHEST.opened ? 'star' : 'crown', x, 11, 9, m.col);
    } else if (m.kind === 'portal') {
      ctx.strokeStyle = 'rgba(4,14,22,0.9)'; ctx.lineWidth = 2.5; ctx.fillStyle = m.col;
      ctx.beginPath(); ctx.moveTo(x, 1); ctx.lineTo(x + 6, 10); ctx.lineTo(x + 2.2, 10); ctx.lineTo(x + 2.2, 15); ctx.lineTo(x - 2.2, 15); ctx.lineTo(x - 2.2, 10); ctx.lineTo(x - 6, 10); ctx.closePath(); ctx.fill(); ctx.stroke();
    } else {
      ctx.strokeStyle = m.col; ctx.lineWidth = 2.4; ctx.lineJoin = 'round';
      ctx.beginPath(); ctx.moveTo(x - 5, 12); ctx.lineTo(x, 6); ctx.lineTo(x + 5, 12); ctx.moveTo(x - 5, 18); ctx.lineTo(x, 12); ctx.lineTo(x + 5, 18); ctx.stroke();
    }
  }
  ctx.globalAlpha = 1;
  ctx.fillStyle = 'rgba(8,22,34,0.92)'; ctx.fillRect(cx - 1.5, 0, 3, 7);
  ctx.fillStyle = '#ffe6b0'; ctx.beginPath(); ctx.moveTo(cx, 30); ctx.lineTo(cx - 6, 40); ctx.lineTo(cx + 6, 40); ctx.closePath(); ctx.fill();
}

function initMinimapSize() {
  dom.minimap.width = MINI_PX; dom.minimap.height = MINI_PX;
  mapCtx = dom.minimap.getContext('2d');
}
function drawMinimap() {
  if (!mapCtx || !player) return;
  const ctx = mapCtx, W = MINI_PX, cx = W / 2, cy = W / 2, scale = (W * 0.5 - 14) / 58;
  ctx.clearRect(0, 0, W, W);
  ctx.save();
  ctx.beginPath(); ctx.arc(cx, cy, W * 0.485, 0, TAU); ctx.clip();
  ctx.fillStyle = 'rgba(4, 15, 25, 0.9)'; ctx.fillRect(0, 0, W, W);
  // Altitude 0 — Jardins brisés (vert)
  ctx.beginPath(); ctx.arc(cx, cy, 58 * scale, 0, TAU); ctx.fillStyle = 'rgba(47, 144, 109, 0.42)'; ctx.fill(); ctx.strokeStyle = 'rgba(111, 227, 161, 0.6)'; ctx.lineWidth = 2; ctx.stroke();
  // Altitude 1 — Terrasses runiques (violet)
  ctx.beginPath(); ctx.arc(cx, cy, 34 * scale, 0, TAU); ctx.arc(cx, cy, LEVEL_INNER[1] * scale, 0, TAU, true); ctx.fillStyle = 'rgba(98, 82, 158, 0.78)'; ctx.fill(); ctx.strokeStyle = 'rgba(192, 161, 255, 0.72)'; ctx.lineWidth = 1.5; ctx.stroke();
  // Altitude 2 — Sommet d'Aether (doré)
  ctx.beginPath(); ctx.arc(cx, cy, 20 * scale, 0, TAU); ctx.fillStyle = 'rgba(168, 128, 62, 0.9)'; ctx.fill(); ctx.strokeStyle = 'rgba(255, 207, 122, 0.9)'; ctx.lineWidth = 1.8; ctx.stroke();
  // Numéros d'altitude
  ctx.font = 'bold 15px Trebuchet MS, sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillStyle = 'rgba(220, 255, 238, 0.78)'; ctx.fillText('0', cx + 46 * scale, cy + 2);
  ctx.fillStyle = 'rgba(232, 222, 255, 0.85)'; ctx.fillText('1', cx + 27.3 * scale, cy + 2);
  ctx.fillStyle = 'rgba(255, 240, 205, 0.95)'; ctx.fillText('2', cx + 11 * scale, cy + 2);
  // Anneau de brume et zone extérieure mortelle
  const mr = Math.max(0.1, Math.min(58, mist.current)) * scale;
  ctx.beginPath(); ctx.rect(0, 0, W, W); ctx.arc(cx, cy, mr, 0, TAU, true); ctx.fillStyle = 'rgba(118, 82, 214, 0.38)'; ctx.fill('evenodd');
  ctx.beginPath(); ctx.arc(cx, cy, mr, 0, TAU); ctx.strokeStyle = 'rgba(202, 175, 255, 0.95)'; ctx.lineWidth = 3; ctx.setLineDash([8, 6]); ctx.stroke(); ctx.setLineDash([]);
  // Pièges (Niveau 1)
  ctx.fillStyle = 'rgba(255, 108, 140, 0.85)';
  for (const t of TRAPS) { ctx.beginPath(); ctx.arc(cx + t.x * scale, cy + t.z * scale, 3.4, 0, TAU); ctx.fill(); }
  // Rampes (tirets + point d'arrivée)
  for (const r of RAMPS) {
    const active = r.from === player.alt || r.to === player.alt;
    ctx.strokeStyle = active ? (r.to === 2 ? 'rgba(255, 207, 122, 0.92)' : 'rgba(143, 234, 255, 0.88)') : 'rgba(150, 170, 190, 0.3)';
    ctx.lineWidth = active ? 3 : 1.5; ctx.setLineDash([4, 3]);
    ctx.beginPath(); ctx.moveTo(cx + r.bx * scale, cy + r.bz * scale); ctx.lineTo(cx + r.tx * scale, cy + r.tz * scale); ctx.stroke(); ctx.setLineDash([]);
    ctx.fillStyle = active ? '#fff3d6' : 'rgba(200, 210, 220, 0.45)';
    ctx.beginPath(); ctx.arc(cx + r.tx * scale, cy + r.tz * scale, active ? 3.2 : 2, 0, TAU); ctx.fill();
  }
  // Portails (icônes flèche vers le haut)
  for (const p of PORTALS) {
    const active = p.alt === player.alt;
    const x = cx + p.x * scale, y = cy + p.z * scale;
    ctx.globalAlpha = active ? 1 : 0.45;
    ctx.fillStyle = p.toAlt === 2 ? '#ffcf7a' : '#68e3ff';
    ctx.beginPath(); ctx.moveTo(x, y - 7); ctx.lineTo(x + 5.2, y + 2.5); ctx.lineTo(x + 2, y + 2.5); ctx.lineTo(x + 2, y + 6); ctx.lineTo(x - 2, y + 6); ctx.lineTo(x - 2, y + 2.5); ctx.lineTo(x - 5.2, y + 2.5); ctx.closePath(); ctx.fill();
    ctx.strokeStyle = 'rgba(4, 14, 22, 0.85)'; ctx.lineWidth = 1.4; ctx.stroke();
    ctx.globalAlpha = 1;
  }
  // Cristaux
  ctx.globalAlpha = 0.7;
  for (const p of pickups) {
    ctx.fillStyle = p.alt === 0 ? '#6ff2de' : p.alt === 1 ? '#c7b3ff' : '#ffd078';
    ctx.beginPath(); ctx.arc(cx + p.x * scale, cy + p.z * scale, 2, 0, TAU); ctx.fill();
  }
  ctx.globalAlpha = 1;
  // Marqueur sommet / coffre (au centre de la carte)
  const pulseA = 0.65 + 0.35 * Math.sin(gameTime * 5);
  ctx.strokeStyle = `rgba(255, 214, 130, ${0.45 + 0.4 * pulseA})`; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.arc(cx, cy, 6 + pulseA * 3, 0, Math.PI * 2); ctx.stroke();
  drawMapGlyph(ctx, CHEST.opened ? 'star' : 'crown', cx, cy + 1, 8, CHEST.opened ? 'rgba(190, 180, 160, 0.85)' : '#ffd67d');
  // Mages (bots) — plus estompés s'ils sont à un autre étage
  for (const b of bots) {
    if (!b.alive) continue;
    const x = cx + b.x * scale, y = cy + b.z * scale;
    const col = TIERS[b.tier]?.css || '#fff';
    ctx.globalAlpha = b.alt === player.alt ? 1 : 0.55;
    ctx.beginPath(); ctx.arc(x, y, b.tier === 'legende' ? 6.2 : 4.4, 0, TAU); ctx.fillStyle = col; ctx.fill();
    ctx.lineWidth = b.tier === 'legende' ? 2.4 : 1.2; ctx.strokeStyle = b.tier === 'legende' ? '#fff3cf' : 'rgba(4, 14, 22, 0.85)'; ctx.stroke();
    if (Math.hypot(b.x, b.z) > mist.current) { ctx.beginPath(); ctx.arc(x, y, b.tier === 'legende' ? 8.8 : 6.8, 0, TAU); ctx.strokeStyle = 'rgba(190, 160, 255, 0.9)'; ctx.lineWidth = 1.4; ctx.stroke(); }
    ctx.globalAlpha = 1;
  }
  // Joueur : flèche lumineuse orientée par la caméra
  const px = cx + player.x * scale, py = cy + player.z * scale;
  const fx = Math.sin(camState.yaw), fz = Math.cos(camState.yaw), rx = -fz, rz = fx;
  ctx.beginPath();
  ctx.moveTo(px + fx * 13, py + fz * 13);
  ctx.lineTo(px - fx * 8 + rx * 8, py - fz * 8 + rz * 8);
  ctx.lineTo(px - fx * 3.5, py - fz * 3.5);
  ctx.lineTo(px - fx * 8 - rx * 8, py - fz * 8 - rz * 8);
  ctx.closePath();
  ctx.fillStyle = '#9df7ff'; ctx.fill(); ctx.lineWidth = 3; ctx.strokeStyle = '#ffffff'; ctx.stroke();
  ctx.beginPath(); ctx.arc(px, py, 18 + 3 * Math.sin(gameTime * 4), 0, TAU); ctx.strokeStyle = 'rgba(141, 245, 255, 0.3)'; ctx.lineWidth = 2; ctx.stroke();
  ctx.restore();
}

/* =====================================================================
   16. BOUCLE DE JEU, ÉVÉNEMENTS & DÉMARRAGE
   ===================================================================== */
const _retCache = { show: null, enemy: null, aiming: null, locked: null, marker: null };
const _aimVec = new THREE.Vector3();
function updateReticle() {
  const show = state === 'playing' && !!player && player.alive && !isTouchUi();
  if (show !== _retCache.show) { _retCache.show = show; dom.reticle.classList.toggle('active', show); }
  const lock = state === 'playing' ? refreshAimLock() : null; // accroche douce téléphone (corps uniquement, cône 6–8°, ligne de vue)
  const locked = !!(state === 'playing' && lock && lock.active);
  const aiming = !!(show && input.aiming);
  let onEnemy = false;
  if (show) {
    // Réticule au curseur souris : ennemi survolé = réticule rouge (lecture directe du plan de jeu).
    const mx = input.mousePx.x, my = input.mousePx.y;
    for (const b of bots) {
      if (!b.alive || b.alt !== player.alt) continue;
      if (Math.hypot(b.x - player.x, b.z - player.z) > 34) continue;
      _aimVec.set(b.x, (b.y || 0) + (b.airY || 0) + 1.2, b.z).project(camera);
      if (_aimVec.z < -1 || _aimVec.z > 1) continue;
      const sx = (_aimVec.x * 0.5 + 0.5) * innerWidth, sy = (-_aimVec.y * 0.5 + 0.5) * innerHeight;
      if (Math.hypot(sx - mx, sy - my) < 48 && hasLineOfSight(player.alt, player.x, player.z, b.x, b.z)) { onEnemy = true; break; }
    }
    dom.reticle.style.left = '0px'; dom.reticle.style.top = '0px';
    dom.reticle.style.transform = `translate(${mx.toFixed(1)}px, ${my.toFixed(1)}px) translate(-50%, -50%)`;
  }
  if (onEnemy !== _retCache.enemy) { _retCache.enemy = onEnemy; dom.reticle.classList.toggle('enemy', onEnemy); }
  if (aiming !== _retCache.aiming) { _retCache.aiming = aiming; dom.reticle.classList.toggle('aiming', aiming); }
  if (locked !== _retCache.locked) { _retCache.locked = locked; dom.reticle.classList.toggle('locked', locked); }
  // Marqueur d'accroche : petit losange à quatre coins autour de la cible visée (au centre du corps).
  const mk = dom.aimMarker;
  if (mk) {
    let mx = 0, my = 0, ok = false;
    if (locked && lock.point) {
      _aimVec.set(lock.point.x, lock.point.y, lock.point.z).project(camera);
      if (_aimVec.z < 1 && _aimVec.z > -1) {
        mx = (_aimVec.x * 0.5 + 0.5) * innerWidth; my = (-_aimVec.y * 0.5 + 0.5) * innerHeight;
        ok = mx > -40 && mx < innerWidth + 40 && my > -40 && my < innerHeight + 40;
      }
    }
    if (ok !== _retCache.marker) { _retCache.marker = ok; mk.classList.toggle('show', ok); }
    if (ok) mk.style.transform = `translate(${mx.toFixed(1)}px, ${my.toFixed(1)}px)`;
  }
}

function updateTrackedVelocities(dt) {
  if (dt <= 0) return;
  for (const e of combatants) {
    if (!e.alive) continue;
    if (e._lastX === undefined) { e._lastX = e.x; e._lastZ = e.z; e._vx = 0; e._vz = 0; continue; }
    const nvx = (e.x - e._lastX) / dt, nvz = (e.z - e._lastZ) / dt;
    e._vx = (e._vx || 0) * 0.45 + nvx * 0.55; e._vz = (e._vz || 0) * 0.45 + nvz * 0.55;
    e._lastX = e.x; e._lastZ = e.z;
  }
}

function updateGame(dt) {
  if (state !== 'playing') return;
  updateTrackedVelocities(dt);
  gameTime += dt;
  refreshAimLock();
  updateMist(dt); if (state !== 'playing') return;
  updatePulse(dt); if (state !== 'playing') return;
  updateStatusEffects(dt); if (state !== 'playing') return;
  updatePlayer(dt); if (state !== 'playing') return;
  updateBots(dt); if (state !== 'playing') return;
  updateNebuleuseZombies(dt); if (state !== 'playing') return;
  updateUltimates(dt); if (state !== 'playing') return;
  updateUltTimers(dt); if (state !== 'playing') return;
  updateProjectiles(dt); if (state !== 'playing') return;
  updateClouds(dt); if (state !== 'playing') return;
  updateMushrooms(dt); if (state !== 'playing') return;
  updateOrbs(dt); if (state !== 'playing') return;
  updateSatellites(dt); if (state !== 'playing') return;
  updateFallingLances(dt); if (state !== 'playing') return;
  updateTelegraphs(dt); if (state !== 'playing') return;
  updateZones(dt); if (state !== 'playing') return;
  updateEffects(dt);
  updateBeams(dt);
  updateChest(dt); if (state !== 'playing') return;
  updateObjectives(dt); if (state !== 'playing') return;
  updateChampionAlerts();
  updatePickups(dt);
}

/* Écran de chargement : retiré après la première image rendue. */
let loadingScreenDone = false;
function hideLoadingScreen() {
  if (loadingScreenDone) return;
  loadingScreenDone = true;
  const el = document.getElementById('loading-screen');
  if (!el) return;
  el.classList.add('is-hidden');
  setTimeout(() => { if (el.parentNode) el.parentNode.removeChild(el); }, 700);
}

function frame(now) {
  requestAnimationFrame(frame);
  const p0 = performance.now();
  let dt = (now - lastFrame) / 1000;
  lastFrame = now;
  if (!(dt > 0)) dt = 0.016;
  dt = Math.min(dt, 0.05);
  updateMouseAim(dt);
  if (state === 'playing') { const a = performance.now(); updateGame(dt * gameSpeed); perfAdd('game', performance.now() - a); }
  { const a = performance.now(); updateEnvironmentAnimations(dt); perfAdd('envAnim', performance.now() - a); }
  if (state === 'menu' || !player) {
    const a = performance.now(); updateCamera(dt); perfAdd('camera', performance.now() - a);
  } else {
    let a = performance.now(); updateActorVisuals(dt); perfAdd('actorVis', performance.now() - a);
    a = performance.now(); updateCamera(dt); perfAdd('camera', performance.now() - a);
    a = performance.now(); updateHud(); perfAdd('hud', performance.now() - a);
    // Interface secondaire à 30 Hz (noms, réticule) et objectif à 15 Hz : moins de DOM par image (plus de minimap).
    uiAccum += dt;
    if (uiAccum >= 1 / 30) {
      uiAccum = 0;
      a = performance.now(); updateNameplates(); perfAdd('nameplates', performance.now() - a);
      if (tut.active) { a = performance.now(); updateTutorialGuide(); perfAdd('tutoGuide', performance.now() - a); }
    }
    minimapAccum += dt;
    if (minimapAccum >= 1 / 15) {
      minimapAccum = 0;
      a = performance.now(); updateHudMarkers(); perfAdd('hudMarkers', performance.now() - a);
    }
  }
  { const a = performance.now(); updateReticle(); perfAdd('reticle', performance.now() - a); }
  { const a = performance.now(); updateLockHint(); perfAdd('lockHint', performance.now() - a); }
  { const a = performance.now(); renderer.render(scene, camera); perfAdd('render', performance.now() - a); }
  if (!loadingScreenDone) hideLoadingScreen();
  perfAdd('frame', performance.now() - p0);
  perf.frames++;
  if (perf.last) { perf.frameMs += now - perf.last; perf.fpsFrames++; }
  perf.last = now;
}

function clearInput() {
  input.keys.clear(); input.fire = false; input.autoFire = false; input.firePending = false; input.power = false; input.powerPending = false; input.aiming = false;
  input.joyId = null; input.joyX = 0; input.joyY = 0; input.simX = 0; input.simZ = 0;
  input.aimJoyId = null; input.aimJoyX = 0; input.aimJoyY = 0; input.aimFiring = false;
  if (dom.joystickKnob) dom.joystickKnob.style.transform = 'translate(0px, 0px)';
  if (dom.aimJoystickKnob) dom.aimJoystickKnob.style.transform = 'translate(0px, 0px)';
  if (dom.btnFire) dom.btnFire.classList.remove('pressed');
  camState.lookId = null; camState.aimBlend = 0;
}

/* Regard : en vue du dessus, le glissement tactile fait tourner la caméra autour du joueur (le tangage reste fixe à 58°). */
function applyLookDelta(dx, dy, scale) {
  if (state !== 'playing' || rotatingNow()) return;
  const s = profile.settings.sens * scale * (1 - 0.45 * (camState.aimBlend || 0));
  camState.yaw = normAngle(camState.yaw - dx * s);
  camState.pitch = 0;
  if (tut.active && !tut.flags.look) { tut.lookAcc += Math.abs(dx) + Math.abs(dy); if (tut.lookAcc > 240) tutComplete('look'); }
}
/* Vague 242 : plus de capture de souris (pas de pointer lock) — la souris vise directement au sol en vue du dessus. */
function wantsPointerLock() { return false; }
function requestPointerLock() { /* désactivé en vue du dessus */ }
function exitPointerLock() {
  try {
    if (document.pointerLockElement) {
      camState.pendingUnlock = true; // la prochaine levée de capture vient du jeu, pas du joueur
      document.exitPointerLock();
    }
  } catch { /* ignore */ }
}
/* Plein écran interne (embarqué itch.io ou navigateur) : bouton visible dans le menu et dans le HUD. */
function isFullscreen() { return !!(document.fullscreenElement || document.webkitFullscreenElement); }
function updateFullscreenUI() {
  const on = isFullscreen();
  const ico = on ? SVG_FS_EXIT : SVG_FS_ENTER;
  const label = on ? 'Quitter le plein écran' : 'Passer en plein écran';
  if (dom.btnFullscreen) { dom.btnFullscreen.innerHTML = ico; dom.btnFullscreen.setAttribute('aria-label', label); dom.btnFullscreen.title = on ? 'Quitter le plein écran' : 'Plein écran'; }
  if (dom.btnMenuFullscreen) { dom.btnMenuFullscreen.innerHTML = ico; dom.btnMenuFullscreen.setAttribute('aria-label', label); dom.btnMenuFullscreen.title = on ? 'Quitter le plein écran' : 'Plein écran'; }
  if (dom.menuFullscreenLabel) dom.menuFullscreenLabel.textContent = on ? 'Quitter' : 'Activer';
}
function toggleFullscreen() {
  try {
    if (!isFullscreen()) {
      const de = document.documentElement;
      const req = de.requestFullscreen || de.webkitRequestFullscreen;
      if (req) { const pr = req.call(de); if (pr && pr.catch) pr.catch(() => {}); }
      if (isCoarse && screen.orientation && screen.orientation.lock) { try { const pr2 = screen.orientation.lock('landscape'); if (pr2 && pr2.catch) pr2.catch(() => {}); } catch { /* refusé */ } }
    } else {
      const ex = document.exitFullscreen || document.webkitExitFullscreen;
      if (ex) { const pr = ex.call(document); if (pr && pr.catch) pr.catch(() => {}); }
    }
  } catch { /* plein écran refusé : le bouton reste sans effet */ }
  setTimeout(updateFullscreenUI, 120);
}
function askSkipTutorial() {
  if (!tut.active || state !== 'playing') return;
  exitPointerLock(); clearInput();
  askConfirm('DIDACTICIEL', 'Passer le didacticiel ?', 'Une vraie partie va démarrer immédiatement : les 19 mages vous attaqueront et la brume se refermera. Vous pourrez le rejouer depuis le menu.', 'Passer et jouer', () => finishTutorial(true));
}
/* Tir : un appui bref est mémorisé jusqu'à l'image suivante (input.firePending). */
function pressFire() {
  if (state !== 'playing') return;
  input.fire = true; input.firePending = true;
}

function bindJoystick() {
  const joy = dom.joystick;
  const update = (e) => {
    const r = joy.getBoundingClientRect();
    const cx = r.left + r.width / 2, cy = r.top + r.height / 2;
    let nx = (e.clientX - cx) / (r.width * 0.3), ny = (e.clientY - cy) / (r.height * 0.3);
    const l = Math.hypot(nx, ny);
    if (l > 1) { nx /= l; ny /= l; }
    input.joyX = nx; input.joyY = ny;
    const travel = r.width * 0.27;
    dom.joystickKnob.style.transform = `translate(${(nx * travel).toFixed(1)}px, ${(ny * travel).toFixed(1)}px)`;
  };
  joy.addEventListener('pointerdown', (e) => {
    if (state !== 'playing') return;
    if (e.pointerType && e.pointerType !== 'mouse') document.body.classList.add('touch-ui');
    e.preventDefault(); e.stopPropagation(); input.joyId = e.pointerId;
    try { joy.setPointerCapture(e.pointerId); } catch { /* ignore */ }
    update(e);
  });
  joy.addEventListener('pointermove', (e) => { if (input.joyId !== e.pointerId) return; e.preventDefault(); e.stopPropagation(); update(e); });
  const end = (e) => { if (input.joyId !== e.pointerId) return; input.joyId = null; input.joyX = 0; input.joyY = 0; dom.joystickKnob.style.transform = 'translate(0px, 0px)'; };
  joy.addEventListener('pointerup', end); joy.addEventListener('pointercancel', end); joy.addEventListener('lostpointercapture', end);

  // Vague 245 : plus de second joystick ni de rotation au doigt — le stick gauche oriente le personnage, la caméra reste fixe.
  // Boutons tactiles : ATTAQUE maintenue, DASH, SAUT (propagation stoppée, capture du pointeur).
  const hold = (el, onDown, onUp) => {
    if (!el) return;
    el.addEventListener('pointerdown', (e) => {
      if (state !== 'playing') return;
      e.preventDefault(); e.stopPropagation(); el.classList.add('pressed'); onDown(e);
      try { el.setPointerCapture(e.pointerId); } catch { /* ignore */ }
    });
    const up = (e) => { if (e) e.stopPropagation(); el.classList.remove('pressed'); if (onUp) onUp(); };
    el.addEventListener('pointerup', up); el.addEventListener('pointercancel', up); el.addEventListener('lostpointercapture', up);
  };
  let firePointerT = -1e9, btnFireMouseDown = false;
  hold(dom.btnFire, () => { firePointerT = performance.now(); btnFireMouseDown = false; pressFire(); }, () => { firePointerT = performance.now(); input.fire = false; });
  // Filet de sécurité : certains WebViews tactiles n'envoient que mousedown/mouseup (sans pointerdown) sur les boutons.
  if (dom.btnFire) {
    dom.btnFire.addEventListener('mousedown', (e) => {
      if (e.button !== 0 || state !== 'playing' || performance.now() - firePointerT < 700) return;
      e.preventDefault(); e.stopPropagation();
      btnFireMouseDown = true; dom.btnFire.classList.add('pressed'); pressFire();
    });
    window.addEventListener('mouseup', (e) => {
      if (e.button !== 0 || !btnFireMouseDown) return;
      btnFireMouseDown = false; dom.btnFire.classList.remove('pressed'); input.fire = false;
    });
  }
  hold(dom.btnDash, () => requestDash(), null);

  // Un premier toucher sur le canvas active les commandes tactiles (tablettes/hybrides où la détection initiale a échoué).
  // Aucun glissement ne fait tourner la caméra : elle garde son orientation fixe.
  dom.canvas.addEventListener('pointerdown', (e) => {
    if (e.pointerType === 'mouse' || e.pointerType === 'pen') return;
    if (!document.body.classList.contains('touch-ui')) document.body.classList.add('touch-ui');
  });
}

function onResize() {
  const w = Math.max(1, innerWidth), h = Math.max(1, innerHeight);
  renderer.setPixelRatio(targetPixelRatio(w, h));
  renderer.setSize(w, h, false);
  camera.aspect = w / h;
  applyFov();
}
/* Libère la shadow map GPU quand les ombres sont coupées à chaud (Three la recrée si on les rallume). */
function freeShadowMap() {
  if (sun.shadow && sun.shadow.map) { sun.shadow.map.dispose(); sun.shadow.map = null; }
}
/* Applique la qualité courante : ombres, résolution plafonnée, taille du canvas.
   Le MSAA (antialias) est fixé à la création du contexte WebGL et ne peut pas être désactivé à chaud.
   Le panneau Paramètres n'étant accessible que depuis le menu, tout changement qui modifie le MSAA
   (high ↔ low, ou auto qui résout autrement) recharge proprement la page avec le réglage déjà sauvegardé. */
function applyQuality() {
  const low = resolveQuality() === 'low';
  if ((!low) !== rendererAA) {
    location.reload();
    return;
  }
  MOBILE_Q = low;
  const wantShadows = !MOBILE_Q;
  if (renderer.shadowMap.enabled !== wantShadows) {
    renderer.shadowMap.enabled = wantShadows;
    sun.castShadow = wantShadows;
    if (!wantShadows) freeShadowMap();
    const mats = new Set();
    scene.traverse((o) => { if (o.material) (Array.isArray(o.material) ? o.material : [o.material]).forEach((m) => mats.add(m)); });
    mats.forEach((m) => { m.needsUpdate = true; });
  }
  onResize();
}

function bindEvents() {
  const MOVE_KEYS = new Set(['KeyW', 'KeyZ', 'KeyS', 'KeyA', 'KeyQ', 'KeyD', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight']);
  // Audio : déverrouillé au premier geste ; clic de menu générique sur tous les boutons.
  window.addEventListener('pointerdown', () => Sfx.unlock(), { passive: true });
  window.addEventListener('keydown', () => Sfx.unlock(), { passive: true });
  document.addEventListener('click', (e) => {
    const b = e.target && e.target.closest ? e.target.closest('button') : null;
    if (b && !b.disabled) { Sfx.unlock(); sfx('click'); }
  }, true);
  window.addEventListener('keydown', (e) => {
    // Champs de saisie du menu (pseudo) : le clavier reste dans le champ, Échap le libère.
    if (e.target && /^(INPUT|SELECT|TEXTAREA)$/.test(e.target.tagName)) { if (e.code === 'Escape') e.target.blur(); return; }
    // Confirmation ouverte (passer le didacticiel, recyclage…) : Entrée valide, Échap annule, le jeu n'obéit pas aux autres touches.
    if (dom.confirmModal && !dom.confirmModal.classList.contains('hidden')) {
      if (e.code === 'Escape') { e.preventDefault(); hideConfirm(); return; }
      if ((e.code === 'Enter' || e.code === 'NumpadEnter') && !e.repeat) { e.preventDefault(); if (dom.confirmYes) dom.confirmYes.click(); return; }
      if (MOVE_KEYS.has(e.code) || e.code === 'Space') e.preventDefault();
      return;
    }
    if (e.code === 'Escape') {
      if (state === 'paused' && document.body.classList.contains('sub-open')) {
        e.preventDefault(); closePanel(); return;
      }
      if (state === 'playing' || state === 'paused') {
        e.preventDefault();
        if (state === 'playing') togglePause(true);
        else if (performance.now() - camState.lastPauseAt > 260) togglePause(false);
      } else if (document.body.classList.contains('sub-open')) {
        e.preventDefault();
        if (dom.confirmModal.classList.contains('hidden')) closePanel(); else hideConfirm();
      }
      return;
    }
    if (document.body.classList.contains('sub-open')) return;
    if (state === 'menu' || state === 'victory' || state === 'defeat') {
      if (e.code === 'Enter' && !e.repeat) { e.preventDefault(); startGame(); }
      return;
    }
    if (state !== 'playing') return;
    // Cartes de niveau SANS PAUSE : touche 1, 2 ou 3 (le combat continue, le déplacement reste actif).
    if (currentOffer.length && !e.repeat) {
      let idx = -1;
      if (e.code === 'Digit1' || e.code === 'Numpad1') idx = 0;
      else if (e.code === 'Digit2' || e.code === 'Numpad2') idx = 1;
      else if (e.code === 'Digit3' || e.code === 'Numpad3') idx = 2;
      if (idx >= 0 && currentOffer[idx]) { e.preventDefault(); chooseTalent(idx); return; }
    }
    // Éléments : R = emplacement 1, F = emplacement 2, E = Surcharge élémentaire.
    if (e.code === 'KeyR' && !e.repeat) { e.preventDefault(); cycleElement(0); return; }
    if (e.code === 'KeyF' && !e.repeat) { e.preventDefault(); cycleElement(1); return; }
    if (e.code === 'KeyG' && !e.repeat) { e.preventDefault(); cycleElement(2); return; }
    if (e.code === 'KeyC' && !e.repeat) { e.preventDefault(); toggleObjectiveChest(); return; }
    if (e.code === 'KeyE' && !e.repeat) { e.preventDefault(); tryUsePower(); return; }
    if (e.code === 'KeyT' && !e.repeat) { e.preventDefault(); triggerCharPower(0); return; }
    if (e.code === 'KeyY' && !e.repeat) { e.preventDefault(); triggerCharPower(1); return; }
    if (tut.active && !e.repeat && (e.code === 'Enter' || e.code === 'NumpadEnter') && ((TUTORIAL_STEPS[tut.step] || {}).id === 'briefing')) { e.preventDefault(); finishTutorial(false); return; }
    if (e.code === 'KeyK' && tut.active && !e.repeat) { e.preventDefault(); askSkipTutorial(); return; }
    if (MOVE_KEYS.has(e.code) || e.code === 'Space' || e.code === 'ShiftLeft' || e.code === 'ShiftRight') e.preventDefault();
    if (MOVE_KEYS.has(e.code)) { input.keys.add(e.code); return; }
    if ((e.code === 'ShiftLeft' || e.code === 'ShiftRight') && !e.repeat) requestDash();
  });
  window.addEventListener('keyup', (e) => { input.keys.delete(e.code); });
  window.addEventListener('blur', () => clearInput());
  document.addEventListener('visibilitychange', () => { if (document.hidden && state === 'playing') togglePause(true); });

  // Souris (vue du dessus, sans capture) : la position du curseur vise au sol ; clic gauche = tir ; clic droit maintenu = visée précise.
  window.addEventListener('pointermove', (e) => {
    if (e.pointerType && e.pointerType !== 'mouse' && e.pointerType !== 'pen') return;
    input.mouseRawPx.x = e.clientX; input.mouseRawPx.y = e.clientY;
    if (state === 'playing' && tut.active && !tut.flags.look && !isTouchUi()) { tut.lookAcc += Math.abs(e.movementX || 0) + Math.abs(e.movementY || 0); if (tut.lookAcc > 240) tutComplete('look'); }
    if (state === 'playing' && input.locked && !rotatingNow()) applyLookDelta(e.movementX || 0, e.movementY || 0, 0.0023);
  });
  dom.canvas.addEventListener('pointerdown', (e) => {
    if ((e.pointerType || 'mouse') !== 'mouse' || state !== 'playing') return;
    if (e.button === 0) {
      pressFire();
    } else if (e.button === 2) {
      e.preventDefault(); input.aiming = true;
    }
  });
  // Filet de sécurité souris (même sans capture, un clic sur le HUD/canvas déclenche le tir).
  document.addEventListener('mousedown', (e) => {
    if (state !== 'playing' || isTouchUi()) return;
    if (e.target !== dom.canvas) return;
    if (e.button === 0) {
      pressFire();
    } else if (e.button === 2) {
      e.preventDefault(); input.aiming = true;
    }
  });
  window.addEventListener('pointerup', (e) => {
    if ((e.pointerType || 'mouse') !== 'mouse') return;
    if (e.button === 0) input.fire = false; else if (e.button === 2) input.aiming = false;
  });
  window.addEventListener('pointercancel', (e) => { if ((e.pointerType || 'mouse') === 'mouse') { input.fire = false; input.aiming = false; } });
  window.addEventListener('mouseup', (e) => { if (isTouchUi()) return; if (e.button === 0) input.fire = false; else if (e.button === 2) input.aiming = false; });
  // v240 : le menu contextuel du navigateur ne s'ouvre jamais en partie (capture pour tout le document).
  document.addEventListener('contextmenu', (e) => { if (state === 'playing' || e.target === dom.canvas) { e.preventDefault(); e.stopPropagation(); } }, true);
  document.addEventListener('pointerlockchange', () => {
    const nowLocked = document.pointerLockElement === dom.canvas;
    const wasLocked = input.locked;
    input.locked = nowLocked;
    if (nowLocked) {
      // Une capture obtenue alors que le jeu ne la veut plus (fin de partie, pause, choix, briefing) est relâchée.
      if (!wantsPointerLock()) exitPointerLock();
      return;
    }
    if (camState.pendingUnlock) { camState.pendingUnlock = false; return; }
    // On ne met en pause que si le joueur perd une capture réellement active.
    if (wasLocked && state === 'playing' && !rotatingNow()) togglePause(true);
  });
  document.addEventListener('pointerlockerror', () => { input.locked = false; });

  dom.btnCombat.addEventListener('click', () => {
    if (state !== 'menu') return;
    // Téléphone : tente plein écran + verrouillage paysage quand le navigateur l'autorise, sans bloquer si refusé.
    if (isCoarse) {
      try {
        const de = document.documentElement; const req = de.requestFullscreen || de.webkitRequestFullscreen;
        if (req) { const pr = req.call(de); if (pr && pr.catch) pr.catch(() => {}); }
      } catch { /* plein écran refusé */ }
      try {
        if (screen.orientation && screen.orientation.lock) { const pr2 = screen.orientation.lock('landscape'); if (pr2 && pr2.catch) pr2.catch(() => {}); }
      } catch { /* verrouillage d'orientation refusé : le jeu continue */ }
    }
    openPanel('levels'); // v265 : JOUER ouvre le menu de choix du niveau ; le clic sur un niveau lance la partie.
  });
  dom.btnPause.addEventListener('click', () => togglePause());
  if (dom.slotElem1) dom.slotElem1.addEventListener('click', (e) => { e.preventDefault(); e.stopPropagation(); cycleElement(0); });
  if (dom.slotElem2) dom.slotElem2.addEventListener('click', (e) => { e.preventDefault(); e.stopPropagation(); cycleElement(1); });
  if (dom.slotElem3) dom.slotElem3.addEventListener('click', (e) => { e.preventDefault(); e.stopPropagation(); cycleElement(2); });
  if (dom.objectiveMarker) dom.objectiveMarker.addEventListener('click', (e) => { e.preventDefault(); e.stopPropagation(); toggleObjectiveChest(); });
  if (dom.btnPower) dom.btnPower.addEventListener('click', (e) => { e.preventDefault(); e.stopPropagation(); tryUsePower(); });
  for (const i of [0, 1]) { const bp = $('btn-cpower-' + (i + 1)); if (bp) bp.addEventListener('click', (e) => { e.preventDefault(); e.stopPropagation(); triggerCharPower(i); }); }
  if (dom.crOk) dom.crOk.addEventListener('click', hideChestReveal);
  if (dom.chestReveal) dom.chestReveal.addEventListener('click', (e) => { if (e.target === dom.chestReveal) hideChestReveal(); });
  if (dom.btnFullscreen) dom.btnFullscreen.addEventListener('click', () => toggleFullscreen());
  if (dom.btnMenuFullscreen) dom.btnMenuFullscreen.addEventListener('click', () => toggleFullscreen());
  if (!(document.documentElement.requestFullscreen || document.documentElement.webkitRequestFullscreen)) {
    if (dom.btnFullscreen) dom.btnFullscreen.classList.add('hidden');
    if (dom.btnMenuFullscreen) dom.btnMenuFullscreen.classList.add('hidden');
  }
  updateFullscreenUI();
  dom.btnResume.addEventListener('click', () => togglePause(false));
  dom.btnQuit.addEventListener('click', () => showMenu());
  dom.btnReplay.addEventListener('click', () => startGame());
  dom.btnMenu.addEventListener('click', () => showMenu());

  // Panneaux du menu : Grimoire, Héros, Boutique, Récompenses, Missions, Inventaire, Paramètres, confirmations.
  dom.btnCollection.addEventListener('click', () => { if (state === 'menu') openPanel('collection', 'heroes'); });
  if (dom.btnCombos) dom.btnCombos.addEventListener('click', () => { if (state === 'menu') openGrimoire(); });
  if (dom.btnShop) dom.btnShop.addEventListener('click', () => { if (state === 'menu') openPanel('collection', 'shop'); });
  if (dom.btnRewards) dom.btnRewards.addEventListener('click', () => { if (state === 'menu') openPanel('rewards'); });
  if (dom.btnMissions) dom.btnMissions.addEventListener('click', () => { if (state === 'menu') openPanel('missions'); });
  dom.btnSettings.addEventListener('click', () => { if (state === 'menu') openPanel('settings'); });
  if (dom.btnPauseSettings) dom.btnPauseSettings.addEventListener('click', () => { if (state === 'paused') openPanel('settings'); });
  // v259 : panneau des niveaux (15 niveaux progressifs)
  if (dom.btnLevels) dom.btnLevels.addEventListener('click', () => { if (state === 'menu') openPanel('levels'); });
  if (dom.btnLevelsClose) dom.btnLevelsClose.addEventListener('click', closePanel);
  const levelChip = $('menu-level-chip'); if (levelChip) levelChip.addEventListener('click', () => { if (state === 'menu') openPanel('levels'); });
  // v259 : mode développeur (code 12345) + bouton de désactivation (progression réelle conservée)
  if (dom.btnDev) dom.btnDev.addEventListener('click', () => {
    if (!dom.devCodeBox) return;
    dom.devCodeBox.classList.toggle('hidden');
    if (!dom.devCodeBox.classList.contains('hidden')) { if (dom.devCodeInput) { dom.devCodeInput.value = ''; dom.devCodeInput.focus(); } }
  });
  const submitDevCode = () => {
    const v = String(dom.devCodeInput ? dom.devCodeInput.value : '').trim();
    if (v === DEV_CODE) { setDevMode(true); showToast('Mode développeur activé.', 'gold'); }
    else {
      showToast('Code incorrect.', 'danger');
      if (dom.devCodeBox) { dom.devCodeBox.classList.remove('shake'); void dom.devCodeBox.offsetWidth; dom.devCodeBox.classList.add('shake'); }
    }
  };
  if (dom.devCodeOk) dom.devCodeOk.addEventListener('click', submitDevCode);
  if (dom.devCodeInput) dom.devCodeInput.addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); submitDevCode(); } });
  if (dom.btnDevOff) dom.btnDevOff.addEventListener('click', () => { setDevMode(false); showToast('Mode développeur désactivé — progression normale conservée.', 'good'); });
  for (const id of ['btn-menu-dev-off', 'btn-levels-dev-off']) { const b = $(id); if (b) b.addEventListener('click', (e) => { e.preventDefault(); e.stopPropagation(); setDevMode(false); showToast('Mode développeur désactivé — progression réelle conservée.', 'good'); }); }
  dom.btnTutorial.addEventListener('click', () => { if (state !== 'menu' && state !== 'paused') return; tut.force = true; closeSubPanels(); startGame(); });
  if (dom.btnGrimoireClose) dom.btnGrimoireClose.addEventListener('click', closePanel);
  if (dom.btnRewardsClose) dom.btnRewardsClose.addEventListener('click', closePanel);
  if (dom.btnMissionsClose) dom.btnMissionsClose.addEventListener('click', closePanel);
  if (dom.menuPseudo) {
    const commitPseudo = () => { const v = sanitizePseudo(dom.menuPseudo.value); profile.pseudo = v; dom.menuPseudo.value = v; saveProfile(); };
    dom.menuPseudo.addEventListener('change', commitPseudo);
    dom.menuPseudo.addEventListener('blur', commitPseudo);
    dom.menuPseudo.addEventListener('keydown', (e) => { if (e.code === 'Enter') { e.preventDefault(); dom.menuPseudo.blur(); } });
  }
  dom.btnTutoSkip.addEventListener('click', (e) => { e.stopPropagation(); askSkipTutorial(); });
  if (dom.btnTutoNext) dom.btnTutoNext.addEventListener('click', (e) => { e.stopPropagation(); if (tut.active && ((TUTORIAL_STEPS[tut.step] || {}).id === 'briefing')) finishTutorial(false); });
  dom.btnCollectionClose.addEventListener('click', () => { collectionSelected = null; collectionMode = 'heroes'; closePanel(); });
  if (dom.btnCombosClose) dom.btnCombosClose.addEventListener('click', closePanel);
  dom.btnSettingsClose.addEventListener('click', closePanel);
  dom.confirmYes.addEventListener('click', () => { const fn = confirmAction; hideConfirm(); if (fn) fn(); });
  dom.confirmNo.addEventListener('click', hideConfirm);

  // Réglages allégés (v251) : application immédiate + sauvegarde.
  if (dom.setSens) dom.setSens.addEventListener('input', () => {
    profile.settings.sens = clamp(Number(dom.setSens.value) || 1, 0.3, 2.5);
    dom.valSens.textContent = profile.settings.sens.toFixed(2).replace('.', ','); saveProfile();
  });
  if (dom.setAssistOn) dom.setAssistOn.addEventListener('change', () => {
    profile.settings.aimAssistOn = dom.setAssistOn.checked; saveProfile();
  });
  if (dom.setVolume) dom.setVolume.addEventListener('input', () => {
    profile.settings.volume = clamp(Number(dom.setVolume.value) || 0, 0, 1);
    dom.valVolume.textContent = Math.round(profile.settings.volume * 100) + ' %'; saveProfile();
  });
  if (dom.setMusic) dom.setMusic.addEventListener('input', () => {
    profile.settings.music = clamp(Number(dom.setMusic.value) || 0, 0, 1);
    dom.valMusic.textContent = Math.round(profile.settings.music * 100) + ' %'; saveProfile();
  });
  if (dom.setMute) dom.setMute.addEventListener('change', () => { profile.settings.mute = dom.setMute.checked; saveProfile(); });
  if (dom.setQuality) dom.setQuality.addEventListener('change', () => {
    profile.settings.quality = ['auto', 'high', 'low'].includes(dom.setQuality.value) ? dom.setQuality.value : 'auto';
    saveProfile(); applyQuality();
  });

  window.addEventListener('resize', () => { onResize(); checkOrientation(); });
  window.addEventListener('orientationchange', () => setTimeout(() => { onResize(); checkOrientation(); }, 160));
  document.addEventListener('fullscreenchange', () => { updateFullscreenUI(); setTimeout(checkOrientation, 140); });
  document.addEventListener('webkitfullscreenchange', () => { updateFullscreenUI(); setTimeout(checkOrientation, 140); });
  bindJoystick();
}

/* Crochet de test interne (sans interface) : lecture d'état et avance rapide pour vérifier une partie. */
window.__runefall = {
  get state() { return state; }, get time() { return gameTime; }, get player() { return player; }, get bots() { return bots; },
  // v240 : hooks de test (visée, critique tête, compte, grimoire, menu 3D).
  get aimLock() { return { ...aimLockState, settings: { ...aimAssistSettings() } }; },
  get lastHit() { return lastHitInfo ? { ...lastHitInfo } : null; },
  get combatStats() { return { ...combatStats }; },
  setRandomCrit(v) { noRandomCrit = !v; return !noRandomCrit; },
  // Vague 244 : hasards séparés (tests d'équilibrage : effets et Three.js ne consomment jamais le PRNG de jeu).
  setGameSeed(v) { seedGame(v); return gameState; },
  setVisualSeed(v) { fxState = (Number(v) >>> 0) || 0x9e3779b9; return fxState; },
  visualRand(n = 1) { return vrand(n); },
  forceAimAssist(v) { pilotAssistOverride = v === 'on' ? 'on' : v === 'off' ? 'off' : null; return { ...refreshAimLock() }; },
  refreshAim() { return { ...refreshAimLock() }; },
  fireOnce() { if (!player || !player.alive) return null; const combo = comboOf(player).key; castSpell(player, null, null); triggerWeaponKick(); return { combo, lock: { ...aimLockState } }; },
  setBotDrift(i, vx, vz) { const b = bots[i]; if (!b) return null; b._driftVx = Number(vx) || 0; b._driftVz = Number(vz) || 0; return { x: b.x, z: b.z }; },
  stopBotDrift() { for (const b of bots) { b._driftVx = 0; b._driftVz = 0; } return true; },
  get progression() { const p = accountProgression(); return { level: p.level, xp: p.xp, next: p.next, frac: p.frac, picks: { ...p.picks }, chosen: [...p.chosen], nextLevel: p.nextLevel, pending: p.pending, missing: [...p.missing], tier: p.tier }; },
  addAccountXp(n) { profile.accountXp = Math.max(0, profile.accountXp + Math.round(Number(n) || 0)); saveProfile(); refreshMenuUI(); if (dom.grimoire && !dom.grimoire.classList.contains('hidden')) renderGrimoire(false); return accountProgression().level; },
  setAccountLevel(level) { const l = clamp(Math.floor(Number(level) || 0), 0, ACCOUNT_MAX_LEVEL); profile.accountXp = ACCOUNT_XP_TABLE[l]; saveProfile(); refreshMenuUI(); if (dom.grimoire && !dom.grimoire.classList.contains('hidden')) renderGrimoire(false); return l; },
  chooseElement(level, elem) { const ok = chooseElementAt(level, elem); if (ok) { refreshMenuUI(); if (dom.grimoire && !dom.grimoire.classList.contains('hidden') && state === 'menu') { renderGrimoire(false); if (grimoireSelected) openGrimoireSheet(grimoireSelected); } } return ok; },
  resetAccountChoices() { profile.elementPicks = emptyElementPicks(); profile.accountXp = 0; saveProfile(); refreshMenuUI(); if (dom.grimoire && !dom.grimoire.classList.contains('hidden')) renderGrimoire(false); return true; },
  setPseudo(v) { profile.pseudo = sanitizePseudo(v); saveProfile(); refreshMenuUI(); return profile.pseudo; },
  claimMissionById(id) { const v = claimMission(id); if (state === 'menu') { renderMissions(); refreshMenuUI(); } return v; },
  claimRewardByKey(key) { const v = claimReward(key); if (state === 'menu') { renderRewards(); refreshMenuUI(); } return v; },
  grimoireState() { const chosen = grimoireChosenElements(), nextLevel = grimoireNextLevel(chosen); return { count: GRIMOIRE_NODES.length, circleCount: GRIMOIRE_NODES.filter((n) => n.angle !== null).length, discovered: grimoireDiscoveredCount(chosen), chosen: chosen.slice(), nextLevel, nextElements: ELEM_ORDER.filter((e) => !chosen.includes(e)), nextLabel: grimoireNextLabel(chosen), nodes: GRIMOIRE_NODES.map((n) => { const pos = grimoirePos(n); const def = grimoireDef(n); return { id: n.id, key: n.key, name: def.name, label: n.label, level: n.level, ring: n.ring, kind: n.kind, angle: n.angle, inCircle: n.angle !== null && !GR_OUTSIDE_POS[n.id], x: pos ? pos.x : null, y: pos ? pos.y : null, recipe: grimoireReq(n), state: grimoireAvailable(n) ? 'discovered' : 'locked', special: !!GR_OUTSIDE_POS[n.id] }; }), view: { zoom: 1, pan: false } }; },
  get grimoireAnimInfo() { return { key: grcAnimKey, frames: grcAnimFrames, t: +grcAnimT.toFixed(3), active: !!grcAnimRAF, canvas: !!$('grimoire-anim') }; },
  get spellAnimKeys() { return Object.keys(SPELL_ANIM_DEFS); },
  grimoireOpenSheet(id) { if (state === 'menu') openGrimoireSheet(id); return grimoireSelected; },
  menuInfo() {
    const rect = (el) => { if (!el) return null; const b = el.getBoundingClientRect(); return { x: Math.round(b.x), y: Math.round(b.y), w: Math.round(b.width), h: Math.round(b.height), right: Math.round(b.right), bottom: Math.round(b.bottom), cx: Math.round(b.x + b.width / 2), cy: Math.round(b.y + b.height / 2) }; };
    const overlap = (a, b) => !!(a && b && a.w > 0 && b.w > 0 && a.x < b.right && a.right > b.x && a.y < b.bottom && a.bottom > b.y);
    const img = $('menu-hero-img'); const cs = img ? getComputedStyle(img) : null;
    const anim = cs ? cs.animationName : ''; const tf = cs ? cs.transform : '';
    const heroR = rect(img), infoR = rect($('menu-hero-info')), stageR = rect(dom.menuHeroStage), playR = rect(dom.btnCombat), fsR = rect(dom.btnMenuFullscreen), trR = rect(document.querySelector('.m3-top-right'));
    const labels = [...document.querySelectorAll('#menu .m3-ico-lab')].map((e) => { const b = e.closest('button'); const er = e.getBoundingClientRect(), br = b ? b.getBoundingClientRect() : null; return { text: e.textContent, visible: er.width > 0 && er.height > 0, inside: br ? (er.x >= br.x - 1 && er.right <= br.right + 1 && er.bottom <= br.bottom + 1) : false }; });
    const clickable = (el) => { if (!el) return false; const r = el.getBoundingClientRect(); if (r.width <= 0 || r.height <= 0) return false; const t = document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2); return !!(t && (t === el || el.contains(t))); };
    return { heroFixed: { img: img ? img.getAttribute('src') : null, rect: heroR, name: dom.menuCharName ? dom.menuCharName.textContent : '', rotated: !(anim === 'none' && (tf === 'none' || tf === 'matrix(1, 0, 0, 1, 0, 0)')), anim, transform: tf }, heroStage: stageR, heroInfo: infoR, heroInfoHtml: $('menu-hero-info') ? $('menu-hero-info').innerText.replace(/\s+/g, ' ').trim() : '', powers: $('menu-char-powers') ? $('menu-char-powers').children.length : 0, play: playR, playHtml: dom.btnCombat ? dom.btnCombat.innerHTML : '', topRight: trR, fullscreenBtn: fsR, fullscreenClickable: clickable(dom.btnMenuFullscreen), overlaps: { playHero: overlap(playR, heroR), playInfo: overlap(playR, infoR), playStage: overlap(playR, stageR), playFs: overlap(playR, fsR), playTopRight: overlap(playR, trR) }, labels, right: rect(document.querySelector('.m3-right')), left: rect(document.querySelector('.m3-left')), overlayScroll: { w: dom.menu.scrollWidth, cw: dom.menu.clientWidth, h: dom.menu.scrollHeight, ch: dom.menu.clientHeight } };
  },
  get aliveCount() { return aliveCount; }, get kills() { return killCount; }, get pendingLevelUps() { return pendingLevelUps; },
  get currentOffer() { return currentOffer; }, get offerMode() { return offerMode; }, get offerGuardUntil() { return offerGuardUntil; }, get input() { return input; },
  get aimGuideInfo() { return aimGuide.info ? { ...aimGuide.info, visible: !!(aimGuide.info.visible && state === 'playing' && player && player.alive) } : { visible: false }; },
  get spellFxInfo() { const kinds = {}; for (const z of zones) kinds[z.kind] = (kinds[z.kind] || 0) + 1; const projKinds = {}; for (const p of projectiles) projKinds[p.kind] = (projKinds[p.kind] || 0) + 1; return { zones: zones.length, kinds, projKinds, lanes: zones.filter((z) => z.kind === 'lane').length, advancing: zones.filter((z) => ['advcloud', 'wave', 'tornado', 'serpent'].includes(z.kind)).length, telegraphs: telegraphs.length, telegraphKinds: telegraphs.map((t) => t.kind || 'zone'), teleRadii: telegraphs.map((t) => t.radius), zonesList: zones.filter((z) => ['advcloud', 'steam', 'tornado', 'vve', 'braise', 'serpent', 'wave'].includes(z.kind)).map((z) => ({ kind: z.kind, sub: z.sub || null, r: z.r, hasRing: !!z.ring, moving: z.moving != null ? !!z.moving : null, x: +z.x.toFixed(2), z: +z.z.toFixed(2) })) }; },
  get mist() { return { phase: mist.phase, current: mist.current, target: mist.to, nextShrinkAt: mist.nextShrinkAt, firstWarned: !!mist.firstWarned, t: mist.t }; },
  get ui() {
    const id = (x) => x || null;
    return {
      fullscreen: isFullscreen(),
      zoneToast: dom.zoneToast ? { text: dom.zoneToast.textContent, visible: !dom.zoneToast.classList.contains('hidden') && dom.zoneToast.classList.contains('show'), count: document.querySelectorAll('#zone-toast').length } : null,
      crystalMarker: dom.crystalMarker ? { visible: !dom.crystalMarker.classList.contains('hidden'), text: dom.crystalMarkerText.textContent, rot: dom.crystalMarkerArrow.style.transform, alt: dom.crystalMarkerAlt ? dom.crystalMarkerAlt.textContent : '' } : null,
      safeMarker: dom.safeMarker ? { visible: !dom.safeMarker.classList.contains('hidden'), danger: dom.safeMarker.classList.contains('danger'), text: dom.safeMarkerText.textContent, rot: dom.safeMarkerArrow.style.transform } : null,
      mistAlert: dom.mistAlert ? { shown: dom.mistAlert.classList.contains('show'), danger: dom.mistAlert.classList.contains('danger'), text: dom.mistAlertText.textContent, hudText: dom.hudMist.textContent, hudRadius: dom.hudMistRadius.textContent } : null,
      objective: dom.objectiveMarker ? { visible: !dom.objectiveMarker.classList.contains('hidden'), danger: dom.objectiveMarker.classList.contains('danger'), text: dom.objectiveText ? dom.objectiveText.textContent : '', rot: dom.objectiveArrow ? dom.objectiveArrow.style.transform : '', alt: dom.objectiveAlt ? dom.objectiveAlt.textContent : '' } : null,
      lastDmg: dom.hudLastDmg ? { visible: !dom.hudLastDmg.classList.contains('hidden') } : null,
      minimap: !!dom.minimap, levelCards: dom.levelCards ? !dom.levelCards.classList.contains('hidden') : false,
      cards: currentOffer.map((c) => ({ name: c.name, cat: c.cat, key: c.key, desc: c.desc })),
      combo: dom.comboName ? dom.comboName.textContent : '',
      elems: dom.elemName1 ? [dom.elemName1.textContent, dom.elemName2.textContent, dom.elemName3 ? dom.elemName3.textContent : ''] : [],
      power: dom.btnPower ? { text: dom.powerText ? dom.powerText.textContent : '', locked: dom.btnPower.classList.contains('locked'), ready: dom.btnPower.classList.contains('ready'), active: dom.btnPower.classList.contains('active'), cool: dom.btnPower.classList.contains('cool'), wait: dom.btnPower.classList.contains('cd-wait'), cdReady: dom.btnPower.classList.contains('cd-ready'), col: dom.btnPower.style.getPropertyValue('--col'), pcd: dom.btnPower.style.getPropertyValue('--pcd') } : null,
      dmgNums: dom.dmgNumbers ? dom.dmgNumbers.children.length : 0,
      dmgNumsText: dom.dmgNumbers ? Array.from(dom.dmgNumbers.children).map((e) => e.textContent) : [],
      arcs: dom.dmgArcs ? dom.dmgArcs.children.length : 0,
      flash: dom.damageFlash ? dom.damageFlash.classList.contains('show') : false,
      confirmOpen: !!(dom.confirmModal && !dom.confirmModal.classList.contains('hidden')),
      confirmTitle: dom.confirmTitle ? dom.confirmTitle.textContent : '',
      rotateScreen: rotatingNow(),
      desktopHelp: (() => { const el = document.querySelector('.desktop-help'); if (!el) return null; const cs = getComputedStyle(el); return cs.display !== 'none' && cs.visibility !== 'hidden' && el.offsetParent !== null; })(),
      mobileHelp: (() => { const el = document.querySelector('.mobile-help'); if (!el) return null; const cs = getComputedStyle(el); return cs.display !== 'none' && cs.visibility !== 'hidden' && el.offsetParent !== null; })(),
      weapon: weaponView.group ? { scale: weaponView.group.scale.x, baseZ: weaponView.basePos.z, kick: weaponView.kick } : null,
      cameraNear: camera.near,
      scroll: (() => { const out = {}; for (const k of ['settings', 'collection', 'inventory', 'confirmModal']) { const el = id(dom[k]); if (el) out[k] = { scrollW: el.scrollWidth, clientW: el.clientWidth, scrollH: el.scrollHeight, clientH: el.clientHeight, hidden: el.classList.contains('hidden') }; } return out; })()
    };
  },
  get pulse() { return { timer: pulse.timer, count: pulse.count, warn: pulse.warn }; }, get chest() { return { ...CHEST }; }, get relic() { return { ...RELIC }; }, get crystalRain() { return { ...CRYSTAL_RAIN }; }, get slot3() { return player ? { unlocked: !!player.slot3Unlocked, selected: !!player.selectedSlot3, loadout: player.loadout.slice() } : null; },
  get shrines() { return SHRINES.map((s) => ({ id: s.id, name: s.name, alt: s.alt, x: +s.x.toFixed(2), z: +s.z.toFixed(2), r: s.r, active: s.active, cd: +Math.max(0, s.cd).toFixed(2), buff: s.buff, css: s.css })); },
  get bounty() { const t = BOUNTY.active ? bountyTarget() : null; return { active: BOUNTY.active, nextAt: +BOUNTY.nextAt.toFixed(1), targetId: BOUNTY.targetId, targetName: t ? t.name : null, targetTier: t ? t.tier : null, targetAlt: t ? t.alt : null, kills: BOUNTY.kills }; },
  get gearInfo() { if (!player) return null; const g = player.charDef || computeCharBonuses(); return { ...g, dmgBySpell: { ...g.dmgBySpell }, character: player.charKey, dashCdMax: +player.dashCdMax.toFixed(2), maxHp: player.maxHp, crit: +playerCritOf(player).toFixed(3), focus: +playerFocusOf(player).toFixed(3), armor: +playerArmorOf(player).toFixed(3), regen: +playerRegenOf(player).toFixed(2), speed: +moveSpeedOf(player).toFixed(2), fury: +(player.shrineFuryT || 0).toFixed(2), haste: +(player.shrineHasteT || 0).toFixed(2), hp: +player.hp.toFixed(1) }; },
  get pickups() { return pickups; }, get traps() { return TRAPS; }, get clouds() { return clouds; }, get projectiles() { return projectiles; }, get obstacles() { return OBSTACLES; },
  get orbs() { return orbs; }, get mushrooms() { return mushrooms; }, get zones() { return zones; }, get combos() { return COMBOS; }, get basicSpells() { return BASIC_SPELLS; }, get elements() { return ELEMENTS; }, get cards() { return POWER_DEFS; }, get fallingLances() { return fallingLances; }, get beams() { return beams; }, get ultTimers() { return ultTimers; },
  get counts() { return { projectiles: projectiles.length, zones: zones.length, clouds: clouds.length, orbs: orbs.length, pickups: pickups.length, mushrooms: mushrooms.length, effects: effects.length, timers: ultTimers.length, falling: fallingLances.length }; },
  get talents() { return TALENT_TREES; }, get ultimates() { return ULTIMATES; }, get bonusDefs() { return BONUS_DEFS; }, get rarities() { return RARITIES; },
  get portals() { return PORTALS; }, get ramps() { return RAMPS; }, get levelY() { return LEVEL_Y; }, get endStats() { return endStats; },
  get levelR() { return LEVEL_R; }, get levelInner() { return LEVEL_INNER; }, get cliffRmin() { return CLIFF_RMIN; }, get mistSeq() { return mistSeq(); }, get obstacles() { return OBSTACLES; }, get traps() { return TRAPS; }, get pulsePeriod() { return PULSE_PERIOD; },
  get settings() { return profile.settings; }, get profile() { return profile; }, get selectedSpell() { return selectedSpell; }, get telegraphs() { return telegraphs; },
  get gameBuild() { return { build: GAME_BUILD, official: OFFICIAL_VERSION }; },
  get gearArt() { if (!player || !player.visual) return null; const v = player.visual; const art = v.driveArt && v.driveArt.art ? v.driveArt.art : null; const key = v.skinKey || (art ? art.skinKey : playerCharacterKey()); const view = v.skinView || 'avant'; const spr = v.skinSprite || null; const path = skinCutPath(key, view); return { mode: 'skin-sprite', skin: art ? art.skin : null, armor: null, weapon: null, hat: null, skinKey: key, single: true, spriteCount: spr ? 1 : 0, planeCount: 0, activeView: view, visiblePath: path, realArt: { planes: 0, skinPlanes: 0, armorPlanes: 0, stampPlanes: 0, sprite: !!spr, views: [view], loadedViews: SKIN_VIEWS_4.slice(), skinPaths: [path], armorPaths: [] }, hasArmorSprite: false, hasWeaponSprite: false, meshes3d: { cloth: false, armor: false, skin: false, staff: false, orb: false }, bodyMats: (v.bodyMats || []).length }; },
  get underInfo() { const W = innerWidth, H = innerHeight; const project = (x, y, z) => { const vec = new THREE.Vector3(x, y, z).project(camera); return { sx: Math.round((vec.x * 0.5 + 0.5) * W), sy: Math.round((-vec.y * 0.5 + 0.5) * H), visible: vec.z > -1 && vec.z < 1 && Math.abs(vec.x) <= 1 && Math.abs(vec.y) <= 1 }; }; const pl = player ? project(player.x, player.y + 1.4, player.z) : null; const enemy = (typeof bots !== 'undefined' ? bots : []).filter((b) => b.alive && player && b.alt === player.alt).map((b) => ({ name: b.name, ...project(b.x, b.y + 1.4, b.z) })); const crystals = (typeof pickups !== 'undefined' ? pickups : []).filter((q) => player && q.alt === player.alt).map((q) => ({ x: q.x, z: q.z, ...project(q.x, (q.y != null ? q.y : (LEVEL_Y[q.alt] || 0)) + 0.8, q.z) })); return { active: underState.active, blend: +underState.blend.toFixed(3), roofOpacity: +underState.roofOpacity.toFixed(3), upperMats: upperFadeMats.length, upperFaded: underState.upperFaded, upperOpacity: underState.upperOpacity, lightScale: +underState.lightScale.toFixed(3), underLight: underLight ? +underLight.intensity.toFixed(1) : 0, roofFade: roofFadeMats.map((rm) => ({ tier: rm.tier, under: !!rm.under, opacity: +rm.m.opacity.toFixed(2), transparent: !!rm.m.transparent })), camUnder: +(camState.underBlend || 0).toFixed(3), player: pl, playerAura: !!(player && player.visual && player.visual.underAura && player.visual.underAura.visible), enemyAuras: (typeof bots !== 'undefined' ? bots : []).filter((b) => b.alive && b.alt === 0 && b.visual && b.visual.underAura && b.visual.underAura.visible).length, enemies: enemy, crystals, playerCrystalDist: player ? (pickups || []).filter((q) => q.alt === 0).map((q) => +dist2d(player.x, player.z, q.x, q.z).toFixed(1)).sort((a, b) => a - b).slice(0, 5) : [], chestFade: +(underState.chestFade || 0).toFixed(3), fog: fogWall ? { scaleY: +fogWall.scale.y.toFixed(3), y: +fogWall.position.y.toFixed(2), opacity: +fogWall.material.opacity.toFixed(3), wall2Opacity: fogWall.children[0] ? +fogWall.children[0].material.opacity.toFixed(3) : null, pointsOpacity: +fogPoints.material.opacity.toFixed(3), pointsVisible: !!fogPoints.visible, wallFade: +(mist.wallFade || 0).toFixed(3), crossing: !!(state === 'playing' && player && segCrossesCircle(camera.position.x, camera.position.z, player.x, player.z, Math.max(0.05, mist.current))), baseOpacity: 0.02, baseWall2Opacity: 0.008, depthWrite: !!fogWall.material.depthWrite } : null, mistRing: mistRing.core ? { visible: !!mistRing.core.visible, r: +mistRing.r.toFixed(1), opacity: +mistRing.core.material.opacity.toFixed(2), y: mistRing.core.position.y } : null }; },
  get camPos() { return { x: camera.position.x, y: camera.position.y, z: camera.position.z }; },
  camSync(dt = 1 / 60) { updateCamera(dt); return { x: camera.position.x, y: camera.position.y, z: camera.position.z }; },
  setPhotoZoom(z = 1, centered = false) { photoZoom = clamp(Number(z) || 1, 0.22, 1.6); photoCentered = !!centered; camState.topReady = false; return { zoom: photoZoom, centered: photoCentered }; },
  photoFace(deg = 0, pitch = null) { if (!player) return null; const rad = Number(deg) * Math.PI / 180; photoFaceAngle = rad; photoYaw = Math.PI; photoPitch = pitch != null ? clamp(Number(pitch), 0.02, 1.2) : null; camState.yaw = Math.PI; camState.topReady = false; player.aimX = player.x + Math.sin(rad) * 14; player.aimZ = player.z + Math.cos(rad) * 14; player.facing = rad; return { deg: Number(deg), facing: +player.facing.toFixed(3), yaw: camState.yaw, pitch: pitch != null ? photoPitch : null }; },
  photoOff() { photoFaceAngle = null; photoPitch = null; return null; },
  get decorInfo() { const placed = decorMapInfo(); const files = Array.from(new Set(placed.map((p) => p.file))).sort(); const byAlt = { 0: 0, 1: 0, 2: 0, horsArene: 0 }; for (const p of placed) { if (p.alt === 0 || p.alt === 1 || p.alt === 2) byAlt[p.alt]++; else byAlt.horsArene++; } return { totalSprites: 40, filesPlaced: files.length, totalPlacements: placed.length, byAlt, counts: { ...decorPlacedCounts }, dynamic: decorDyn.length, halos: decorHalos.length, underFaded: decorDyn.filter((d) => d.fade < 0.1).length + decorHalos.filter((h) => h.fade < 0.1).length, halosFaded: decorHalos.filter((h) => h.fade < 0.1).length, sprites2D: 0, staticMerged: staticEnvGroup.children.length === 0, list: placed }; },
  // v256 : effacement par occlusion caméra→joueur (preuves : nombre d'objets enregistrés, opacité, état).
  get occInfo() {
    const list = decorOccluders.map((o) => ({ name: o.name, kind: o.kind, tier: o.tier, hide: !!o.hide, fade: +o.fade.toFixed(3), opacity: o.mats.length ? +o.mats[0].m.opacity.toFixed(3) : null, depthWrite: o.mats.length ? !!o.mats[0].m.depthWrite : null, transparent: o.mats.length ? !!o.mats[0].m.transparent : null, mats: o.mats.length, box: { min: [+o.box.min.x.toFixed(1), +o.box.min.y.toFixed(1), +o.box.min.z.toFixed(1)], max: [+o.box.max.x.toFixed(1), +o.box.max.y.toFixed(1), +o.box.max.z.toFixed(1)] } }));
    const byKind = {}; for (const o of decorOccluders) byKind[o.kind] = (byKind[o.kind] || 0) + 1;
    return { total: decorOccluders.length, byKind, fadeOpacity: DECOR_FADE_OPACITY, faded: list.filter((o) => o.fade > 0.5).length, hidden: list.filter((o) => o.hide).length, maxFadedOpacity: list.filter((o) => o.fade > 0.9).reduce((m, o) => Math.max(m, o.opacity || 0), 0), dyn: decorDyn.length, halos: decorHalos.length, chestOccMats: upperFadeMats.filter((u) => u.occBox).length, player: player ? { x: +player.x.toFixed(2), y: +player.y.toFixed(1), z: +player.z.toFixed(2), alt: player.alt } : null, under: { hideU1: !!underState.hideU1, hideU2: !!underState.hideU2, upperFaded: underState.upperFaded, upperOpacity: underState.upperOpacity, roofOpacity: +underState.roofOpacity.toFixed(3), occFaded: underState.occFaded || 0 }, list };
  },
  // v256 : anneaux d'effet au sol (preuves : durée max 1 s, retrait et libération, aucun anneau blanc résiduel).
  get ringInfo() {
    const scan = (root) => { let rings = 0, white = 0, meshes = 0; root.traverse((o) => { if (!o.isMesh) return; meshes++; if (o.geometry && o.geometry.type === 'RingGeometry') { rings++; const m = o.material; if (o.visible && m && m.color && m.color.r > 0.8 && m.color.g > 0.8 && m.color.b > 0.8 && (m.opacity == null || m.opacity > 0.02)) white++; } }); return { meshes, rings, white }; };
    return { effects: effects.length, list: effects.map((e) => ({ life: +Math.max(0, e.life).toFixed(2), dur: +e.dur.toFixed(2), opacity: +((e.mesh.material && e.mesh.material.opacity) || 0).toFixed(3) })), fx: scan(fxGroup), zones: scan(zonesGroup), fxChildren: fxGroup.children.length, zonesChildren: zonesGroup.children.length, zonesCount: zones.length, maxDur: 1 };
  },
  get terrainInfo() { return { reliefAmp: RELIEF_AMP.slice(), reliefTile: RELIEF_TILE.slice(), baseY: RELIEF_BASE_Y.slice(), textures: Object.keys(V251_TEX), paths: V251_PATHS.length, cliffTextured: true, reliefFlats: RELIEF_FLATS.map((a) => a.length), samples: [[0, 50, 40], [0, -55, 12], [1, 34, 10], [1, -30, -20], [2, 12, -8]].map(([a, x, z]) => ({ alt: a, x, z, y: +terrainSurfaceY(a, x, z).toFixed(3), relief: +reliefOffset(a, x, z).toFixed(3) })) }; },
  get dmgTotals() { return dmgTotals; }, get cam() { return { yaw: camState.yaw, pitch: camState.pitch, locked: input.locked, fov: camera.fov, rotating: rotatingNow(), touch: isTouchUi(), aiming: input.aiming, aimBlend: camState.aimBlend }; },
  get xpTable() { return { bots: XP_TABLE, player: XP_PLAYER_TABLE }; }, get playerL2Xp() { return XP_PLAYER_TABLE[1]; }, get xpPlayerMult() { return XP_PLAYER_MULT; }, get altXpMult() { return ALT_XP_MULT; }, get botGateT() { return BOT_LEVEL_GATE_T; },
  get xpStats() { return { ...xpStats }; },
  get xpConfig() { return { table: XP_PLAYER_TABLE.slice(), crystal: { jardins: CRYSTAL_XP_PLAYER[0], terrasses: CRYSTAL_XP_PLAYER[1], sommet: CRYSTAL_XP_PLAYER[2], elimination: CRYSTAL_XP_KILL }, killBase: KILL_XP_BASE, killPerLevel: KILL_XP_PER_LEVEL, chest: CHEST_XP, playerMult: XP_PLAYER_MULT, altMult: ALT_XP_MULT.slice(), pipBonus: 0.06, aimStrength: AIM_STRENGTH }; },
  get spawn() { return { x: +playerSpawn.x.toFixed(2), z: +playerSpawn.z.toFixed(2), r: +Math.hypot(playerSpawn.x, playerSpawn.z).toFixed(2) }; },
  get touchUiInfo() {
    const rect = (el) => { if (!el) return null; const b = el.getBoundingClientRect(); return { x: Math.round(b.x), y: Math.round(b.y), w: Math.round(b.width), h: Math.round(b.height), right: Math.round(b.right), bottom: Math.round(b.bottom) }; };
    const vis = (el) => !!el && getComputedStyle(el).display !== 'none' && getComputedStyle(el).visibility !== 'hidden' && el.getClientRects().length > 0;
    return { touch: isTouchUi(), joystick: vis(dom.joystick), aimJoystick: !!document.getElementById('aim-joystick'), fire: vis(dom.btnFire), dash: vis(dom.btnDash), jump: false, power: vis(dom.btnPower), fireIcon: dom.fireIco ? dom.fireIco.getAttribute('src') : null, fireLabel: dom.fireLabel ? dom.fireLabel.textContent : '', fireColor: dom.btnFire ? dom.btnFire.style.getPropertyValue('--fc') : '', joystickRect: rect(dom.joystick), fireRect: rect(dom.btnFire), dashRect: rect(dom.btnDash), jumpRect: null, powerRect: rect(dom.btnPower), cardsRect: rect(dom.levelCards), viewport: { w: innerWidth, h: innerHeight } };
  },
  get nameplateBoxes() { if (!player || !dom.nameplates) return []; const W = innerWidth, H = innerHeight; return bots.filter((b) => b.np && b.np.shown === true).map((b) => { const r = b.np.root.getBoundingClientRect(); return { name: b.name, left: Math.round(r.left), top: Math.round(r.top), right: Math.round(r.right), bottom: Math.round(r.bottom), w: W, h: H, inside: r.left >= -1 && r.top >= -1 && r.right <= W + 1 && r.bottom <= H + 1 }; }); },
  get discoveredCombos() { return [...discoveredCombos]; }, get spawnGrace() { return SPAWN_GRACE; }, get botDmgAlt() { return BOT_DMG_ALT; }, get comboDefs() { return COMBOS; },
  get champAlert() { return { ...champAlert }; },
  get botElements() { return bots.map((b) => ({ name: b.name, dom: dominantElemOf(b), comboKey: b.comboKey, alt: b.alt, persona: b.persona, relicHeals: b._relicHeals || 0, goal: b.ai ? b.ai.goal : null })); },
  // v255 : ciblage des bots (preuve du plafond 1–2 sur le joueur et des duels entre bots).
  get botTargets() {
    const list = bots.filter((b) => b && b.alive && !b._dummy).map((b) => {
      const t = b.ai && b.ai.targetId != null ? getEntityById(b.ai.targetId) : null;
      return { name: b.name, alt: b.alt, goal: b.ai ? b.ai.goal : null, targetId: b.ai ? b.ai.targetId : null, targetName: t ? t.name : null, onPlayer: !!(t && t.isPlayer), dPlayer: player ? +dist2d(b.x, b.z, player.x, player.z).toFixed(1) : null };
    });
    const onPlayerByAlt = [0, 1, 2].map((a) => list.filter((x) => x.onPlayer && x.alt === a).length);
    return { caps: PLAYER_TARGET_CAP.slice(), onPlayerByAlt, onPlayerTotal: list.filter((x) => x.onPlayer).length, onOtherBots: list.filter((x) => x.targetName && !x.onPlayer).length, noTarget: list.filter((x) => !x.targetName).length, bots: list };
  },
  get tutorial() { return { active: tut.active, step: tut.step, id: (TUTORIAL_STEPS[tut.step] || {}).id || null, guide: _tutGuide.key, done: !!profile.tutorialDone, flags: { ...tut.flags }, steps: TUTORIAL_STEPS.length }; },
  get audio() { return { unlocked: Sfx.isUnlocked(), volume: profile.settings.volume, mute: !!profile.settings.mute, music: profile.settings.music, musicState: window.__rfMusic ? { unlocked: window.__rfMusic.isUnlocked(), running: window.__rfMusic.isRunning(), step: window.__rfMusic.step } : null }; },
  // v250 : réglages mesurables, difficulté courante et emplacements d'images Nexus.
  tuning() {
    const sizes = { ...V250.projSize };
    return {
      version: V250.version, moveScale: V250.moveScale, projSpeedScale: V250.projSpeedScale, projSize: sizes,
      projRadius: { one: +(V250.projRadiusBase * sizes.one).toFixed(3), oneVent: +(V250.projRadiusBase * sizes.oneVent).toFixed(3), two: +(V250.projRadiusBase * sizes.two).toFixed(3), three: +(V250.projRadiusBase * sizes.three).toFixed(3) },
      avant: { ...V250_AVANT, projSpeed: { ...V250_AVANT.projSpeed } }, apres: { ...V250_APRES },
      playerSpeed: player ? +moveSpeedOf(player).toFixed(3) : V250_APRES.playerSpeed,
      botMoveSpeed: Object.fromEntries(Object.keys(TIERS).map((k) => [k, +(TIERS[k].speed * V250.moveScale).toFixed(3)])),
      projectiles: projectiles.slice(0, 12).map((p) => ({ kind: p.kind || null, owner: p.owner && (p.owner.isPlayer ? 'player' : 'bot'), speed: +Math.hypot(p.vx || 0, p.vz || 0).toFixed(2), radius: p.r != null ? p.r : null, size: p.size != null ? p.size : null })),
      difficultyLevel, difficultyConfig: { ...difficultyConfig() }
    };
  },
  get difficulty() { return { level: difficultyLevel, config: { ...difficultyConfig() }, levels: DIFFICULTY_LEVELS }; },
  setDifficulty(level) { const l = clamp(Math.floor(Number(level) || 1), 1, 15); difficultyLevel = l; return { level: difficultyLevel, config: { ...difficultyConfig() } }; },
  // Correctif v250 : images réellement intégrées depuis le Drive (noms de fichiers d'origine).
  get driveAssets() {
    return {
      counts: driveAssetCount(),
      bonus: Object.values(DRIVE_BONUS_ICONS).map((n) => 'assets/drive/bonus/' + n),
      decor: driveDecorSprites.map((s) => ({ file: s.file, source: s.source, spritePath: s.spritePath, alt: s.alt, x: s.x, z: s.z, loaded: !!(s.sprite.material.map && s.sprite.material.map.image) })),
      skins: CHARACTERS.map((c) => ({ key: c.key, skin: skinRawPath(c.key, 'avant'), cut: skinCutPath(c.key, 'avant') })),
      views: { skins: 175, zombies: 6, total: 181 },
      zombiePower: { period: ZOMBIE_POWER_PERIOD, count: ZOMBIE_COUNT, dmg: ZOMBIE_DMG, life: ZOMBIE_LIFE, icon: POWER_ICON.zombies, sprite: 'assets/v258/zombies-cut/zombie-nebuleuse-avant.png' },
      missing: []
    };
  },
  // Images Nexus fournies : 5 skins, 5 armes, 10 décors (fichiers d'origine dans assets/nexus/).
  get nexusAssets() {
    return {
      counts: { skins: 0, armes: 0, decor: nexusDecorSprites.length, total: nexusDecorSprites.length },
      decor: nexusDecorSprites.map((s) => ({ file: s.file, path: s.sourcePath, alt: s.alt, angle: s.angle, radius: s.radius, width: s.width, height: s.height, x: s.x, z: s.z, loaded: !!(s.sprite.material.map && s.sprite.material.map.image) }))
    };
  },
  get zombies() { return { active: !!(player && player.zombieActive), timer: player ? +(player.zombieT || 0).toFixed(2) : 0, period: ZOMBIE_POWER_PERIOD, summons: zombieSummonCount, list: zombieMinions.map((z) => ({ x: +z.x.toFixed(2), z: +z.z.toFixed(2), alt: z.alt, life: +z.life.toFixed(1), targetId: z.targetId })) }; },
  summonZombies() { return summonNebuleuseZombies(); },
  skipTutorial() { finishTutorial(true); return tut.active; },
  resetDmgTotals() { for (const k of Object.keys(dmgTotals)) delete dmgTotals[k]; },
  los(alt, ax, az, bx, bz) { return hasLineOfSight(alt, ax, az, bx, bz); },
  teleportBot(i, x, z, alt) { const b = bots[i]; if (!b) return null; if (x != null) b.x = x; if (z != null) b.z = z; if (alt != null) { b.alt = alt; b.y = LEVEL_Y[alt]; } b.onRamp = null; return { x: b.x, z: b.z, alt: b.alt }; },
  mouseAim(on) { mouseAimOff = !on; return { mouseAim: !mouseAimOff }; },
  setLook(yaw, pitch = 0) { camState.yaw = yaw; camState.pitch = 0; camState.recoil = 0; camState.recoilVel = 0; if (player) { player.aimX = player.x + Math.sin(yaw) * 12; player.aimZ = player.z + Math.cos(yaw) * 12; } return { yaw: camState.yaw, pitch: camState.pitch }; },
  look(dx, dy) { applyLookDelta(dx, dy, 0.0023); return { yaw: camState.yaw, pitch: camState.pitch }; },
  lookAt(x, y, z) {
    if (!player) return null;
    const dx = x - player.x, dz = z - player.z;
    const yaw = Math.atan2(dx, dz);
    camState.yaw = yaw; camState.pitch = 0; camState.recoil = 0; camState.recoilVel = 0;
    player.aimX = x; player.aimZ = z;
    return { yaw, pitch: 0 };
  },
  teleport(x, z, alt) {
    if (!player) return null;
    const a = alt == null ? player.alt : clamp(alt | 0, 0, 2);
    player.x = x; player.z = z;
    if (a !== player.alt) { player.alt = a; player.y = LEVEL_Y[a]; onAltitudeChanged(player, a); }
    player.airY = 0; player.jumpV = 0; player.fallDrop = 0; player.onRamp = null; player.grounded = false;
    camState.topReady = false;
    return { x: player.x, z: player.z, alt: player.alt, y: player.y };
  },
  setAimPoint(x, z, snapCam = true) {
    if (!player) return null;
    player.aimX = x; player.aimZ = z; camState.yaw = Math.atan2(x - player.x, z - player.z);
    if (snapCam) camState.topReady = false;
    return { yaw: camState.yaw };
  },
  setAiming(v) { input.aiming = !!v; return input.aiming; },
  mouseMove(x, y) { input.mouseRawPx.x = x; input.mouseRawPx.y = y; input.mousePx.x = x; input.mousePx.y = y; input.mouseNdc.x = (x / innerWidth) * 2 - 1; input.mouseNdc.y = -(y / innerHeight) * 2 + 1; return { x, y }; },
  get mouseInfo() { return { raw: { x: +input.mouseRawPx.x.toFixed(2), y: +input.mouseRawPx.y.toFixed(2) }, smooth: { x: +input.mousePx.x.toFixed(2), y: +input.mousePx.y.toFixed(2) }, ndc: { x: +input.mouseNdc.x.toFixed(4), y: +input.mouseNdc.y.toFixed(4) }, reticle: dom.reticle ? dom.reticle.style.transform : '', tau: MOUSE_SMOOTH_TAU, aim: player ? { x: +player.aimX.toFixed(2), z: +player.aimZ.toFixed(2) } : null }; },
  get playerState() { return player ? { level: player.level, xp: +player.xp.toFixed(2), loadout: player.loadout.slice(), comboKey: comboKeyResolved(player.loadout), comboName: comboOf(player).name, pendingElemChoices, pendingLevelUps, alt: player.alt, x: +player.x.toFixed(2), z: +player.z.toFixed(2), hp: +player.hp.toFixed(1), maxHp: player.maxHp, alive: player.alive, ultUnlocked: !!player.ultUnlocked, pw: { ...player.pw } } : null; },
  get lastHit() { return lastHitInfo ? { ...lastHitInfo } : null; },
  get botLevels() { return bots.map((b) => ({ name: b.name, level: b.level, base: b.baseLevel, alt: b.alt, comboKey: b.comboKey, loadout: b.loadout ? b.loadout.slice() : [] })); },
  get roofFade() { return roofFadeMats.map((rm) => ({ tier: rm.tier, opacity: +rm.m.opacity.toFixed(2), transparent: !!rm.m.transparent, depthWrite: !!rm.m.depthWrite, base: rm.base, visible: rm.nodes ? rm.nodes.some((n) => n.visible) : null })); },
  // v265 (tests) : état des étages du dessus quand le joueur est en dessous (tout doit être à opacité 0 et masqué).
  get layerInfo() {
    const alt = state === 'playing' && player ? player.alt : null;
    const roof = roofFadeMats.map((rm) => ({ tier: rm.tier, hide: tierAbovePlayer(rm.tier), opacity: +rm.m.opacity.toFixed(3), visible: rm.nodes ? rm.nodes.some((n) => n.visible) : null }));
    const up = upperFadeMats.map((um) => ({ tier: um.tier, hide: tierAbovePlayer(um.tier), opacity: +um.m.opacity.toFixed(3), visible: um.nodes ? um.nodes.some((n) => n.visible) : null }));
    const pick = (arr) => { const a = arr.filter((x) => x.hide); return { total: a.length, maxOpacity: a.length ? Math.max(...a.map((x) => x.opacity)) : 0, stillVisible: a.filter((x) => x.visible !== false && x.opacity > 0.001).length }; };
    const occ = [1, 2].map((tier) => { const b = alt == null ? [] : decorOccluders.filter((oc) => oc.tier === tier && oc.above); return { tier, above: b.length, hidden: b.filter((oc) => oc.fade > 0.97 && oc.mats.every((ms) => ms.m.opacity < 0.01) && (!oc.root || oc.root.visible === false)).length, maxOpacity: b.length ? +Math.max(...b.map((oc) => oc.mats.reduce((m, ms) => Math.max(m, ms.m.opacity), 0))).toFixed(3) : 0 }; });
    const botsAbove = alt == null ? { total: 0, visible: 0, minions: 0 } : { total: bots.filter((b) => b.alive && b.alt > alt).length, visible: bots.filter((b) => b.alive && b.alt > alt && b.mesh && b.mesh.visible).length, minions: zombieMinions.filter((z) => altAbovePlayer(z.alt) && z.mesh.visible).length };
    const crystalsAboveInstances = alt == null ? 0 : [1, 2].filter((a) => a > alt).reduce((s, a) => s + pickupInstances[a].count + haloInstances[a].count + ringInstances[a].count, 0);
    // v266 : tout ce qui reste visible au-dessus du joueur (doit rester à 0).
    const visAbove = (list, isVis) => list.filter((x) => altAbovePlayer(x.alt) && isVis(x)).length;
    const fxAbove = visAbove(projectiles, (x) => !!x.mesh && x.mesh.visible) + visAbove(telegraphs, (x) => !!x.mesh && x.mesh.visible)
      + visAbove(zones.filter((z) => z.alt != null), (x) => !!x.mesh && x.mesh.visible) + visAbove(clouds, (x) => x.mesh.visible) + visAbove(orbs, (x) => x.mesh.visible)
      + visAbove(mushrooms, (x) => x.mesh.visible) + visAbove(fallingLances, (x) => x.mesh.visible) + visAbove(beams, (x) => x.mesh.visible)
      + bots.filter((b) => altAbovePlayer(b.alt)).reduce((s, b) => s + (b.satMeshes || []).filter((m) => m.group.visible).length, 0);
    const decorAbove = decorDyn.filter((d) => tierAbovePlayer(d.tier) && (d.mesh.visible || (d.halo && d.halo.visible))).length + decorHalos.filter((h) => tierAbovePlayer(h.tier) && h.sp.visible).length;
    const shown = (o) => { for (let p = o; p; p = p.parent) if (!p.visible) return false; return true; };
    const envAbove = tuftMeshes.filter((m, a) => tierAbovePlayer(a) && shown(m)).length + beaconMeshes.filter((b) => tierAbovePlayer(b.tier) && shown(b.mesh)).length
      + (rainBeamGroup && tierAbovePlayer(CRYSTAL_RAIN.alt) && shown(rainBeamGroup) ? 1 : 0) + (relicGroup && tierAbovePlayer(RELIC.alt) && shown(relicGroup) ? 1 : 0)
      + shrineVisuals.filter((v, i) => SHRINES[i] && tierAbovePlayer(SHRINES[i].alt) && shown(v.group)).length
      + (chestRingGroup && tierAbovePlayer(2) && shown(chestRingGroup) && chestRingGroup.children.some((c) => shown(c)) ? 1 : 0);
    return { state, playerAlt: alt, roof: pick(roof), upper: pick(up), occ, botsAbove, crystalsAboveInstances, crystalCounts: [0, 1, 2].map((a) => pickupInstances[a].count), trapsVisible: TRAP_MESHES.filter((tm) => tm.group && tm.group.visible).length, fxAbove, decorAbove, envAbove };
  },
  pickElement(elem) {
    if (state !== 'playing' || !currentOffer.length) return { ok: false, reason: 'no-offer' };
    const idx = currentOffer.findIndex((c) => c.cat === 'elem' && c.key === elem);
    if (idx < 0) return { ok: false, reason: 'not-in-offer', offer: currentOffer.map((c) => c.cat + ':' + c.key) };
    const ok = resolveTalentChoice(idx, true);
    return { ok, player: this.playerState };
  },
  get precisionInfo() { return { mult: PRECISION_CRIT_MULT, centerRadiusFrac: 0.45, botCritChance: BOT_PRECISION_CRIT_CHANCE, directCombos: [...DIRECT_AIM_COMBOS] }; },
  matchInfo() {
    const out = { cameraAngleDeg: TOP_PITCH_DEG, topPitch: TOP_PITCH_DEG, topDist: TOP_DIST, topFov: TOP_FOV, fovNow: +camera.fov.toFixed(2), pointerLock: wantsPointerLock(), roof: this.roofFade, precision: this.precisionInfo };
    if (player) {
      const dx = camera.position.x - player.x, dy = camera.position.y - (player.y + 1.1), dz = camera.position.z - player.z;
      const horiz = Math.hypot(dx, dz);
      out.angleMeasuredDeg = +(Math.atan2(dy, horiz) * 180 / Math.PI).toFixed(2);
      out.distNow = +Math.hypot(dx, dy, dz).toFixed(2);
      out.aimBlend = +(camState.aimBlend || 0).toFixed(2);
      out.player = this.playerState;
    }
    out.botMaxLevelAtSpawn = spawnBotMaxLevel;
    return out;
  },
  quiet(v) { simQuiet = !!v; return simQuiet; },
  usePower() { return tryUsePower(); },
  unlockUlt(v = true) { if (player) { player.ultUnlocked = !!v; player.powerCd = 0; player.powerCharges = 0; updateHud(true); } return player ? !!player.ultUnlocked : false; },
  setElement(slot, elem) { return setPlayerElement(slot, elem); },
  cycleElement(slot) { return cycleElement(slot); },
  setLoadout(a, b, c) {
    // API de test/captures : 1, 2 ou 3 éléments valides (les autres arguments sont ignorés).
    if (!player) return null;
    const arr = [];
    for (const x of [a, b, c]) if (ELEMENTS[x]) arr.push(x);
    if (!arr.length) arr.push('feu');
    player.loadout = arr.slice(0, 3);
    player.slot3Unlocked = player.loadout.length >= 3; player.selectedSlot3 = player.loadout.length >= 3;
    player.comboKey = comboKeyResolved(player.loadout);
    const cb = comboOf(player); discoveredCombos.add(cb.key); updateHud(true); return { loadout: player.loadout.slice(), combo: cb.name, key: cb.key };
  },
  unlockSlot3(src = 'api') { return player ? unlockSlot3(player, src) : false; },
  toggleObjective() { toggleObjectiveChest(); return objectiveChest; },
  hudMarkers() { updateHudMarkers(); return { visible: dom.objectiveMarker ? !dom.objectiveMarker.classList.contains('hidden') : false, text: dom.objectiveText ? dom.objectiveText.textContent : '', alt: dom.objectiveAlt ? dom.objectiveAlt.textContent : '' }; },
  killBot(id) { const b = bots.find((x) => x.id === id); if (b && b.alive) killEntity(b, player, {}); return b ? { id: b.id, name: b.name, alive: b.alive } : null; },
  killBotByEnv(id) { const b = bots.find((x) => x.id === id); if (b && b.alive) killEntity(b, null, { kind: 'mist' }); return b ? { id: b.id, name: b.name, alive: b.alive } : null; },
  addBot(comboKey, x, z, alt, tier = 'novice') {
    // Bot de test/capture : équipé du combo demandé (niveau 7, 3 éléments), immobile, 100 PV.
    if (!player || !COMBOS[comboKey]) return null;
    const b = createBotEntity({ name: 'Test ' + comboKey, tier, combo: comboKey, level: 7, alt: alt == null ? player.alt : alt });
    if (x != null) b.x = x; if (z != null) b.z = z; b.alt = alt == null ? player.alt : alt; b.y = LEVEL_Y[b.alt];
    b.fireTimer = 99; b.ai.think = 99; b.ai.targetId = null; b.baseLevel = 7; b.level = 7;
    b.loadout = b.elemPlan.slice(); b.comboKey = comboKeyResolved(b.loadout);
    b.maxHp = 100; b.hp = 100; b.portraitNeutral = true;
    if (b.np) { b.np.lvl.textContent = 'Nv 7'; const dom = dominantElemOf(b); b.np.domEl = dom; b.np.elem.className = 'np-elem np-elem-' + dom; b.np.elem.style.color = ELEMENTS[dom].css; b.np.elem.innerHTML = ELEMENT_ICON_SVG[dom]; }
    bots.push(b); combatants.push(b); freezeBots = true; return b;
  },
  unfreezeBots() { freezeBots = false; return true; },
  freezeAI(v = true) { freezeBots = !!v; return freezeBots; },
  xp(amount) { if (player) gainXp(player, amount); return player ? { level: player.level, xp: player.xp, pending: pendingLevelUps } : null; },
  addCoins(n) { profile.coins = Math.max(0, profile.coins + Math.round(Number(n) || 0)); saveProfile(); refreshMenuUI(); return profile.coins; },
  setCoins(n) { profile.coins = Math.max(0, Math.round(Number(n) || 0)); saveProfile(); refreshMenuUI(); return profile.coins; },
  openChest(id, opts) { const res = openShopChest(id, opts || { silent: true }); if (state === 'menu') { if (dom.collection && !dom.collection.classList.contains('hidden')) renderCollection(); refreshMenuUI(); } return res; },
  simulateChest(id, n) { return simulateChests(id, n == null ? 1000 : n); },
  get charactersInfo() { return { total: CHARACTERS.length, rarities: CHAR_RARITIES.map((r, i) => ({ key: r.key, label: r.label, css: r.css, total: CHARACTERS.filter((c) => c.rarity === i).length, owned: CHARACTERS.filter((c) => c.rarity === i && profile.characters.includes(c.key)).length })), owned: profile.characters.slice(), selected: profile.selectedCharacter, list: CHARACTERS.map((c) => ({ key: c.key, name: c.name, rarity: c.rarity, rarityLabel: c.rarityLabel, cost: c.cost, passive: c.passiveText || null, powers: c.powers.map((p) => ({ key: p.key, name: p.name, cd: p.cd, desc: p.desc, icon: p.icon })) })) }; },
  get charPowers() { return player && player.charPowers ? player.charPowers.map((pw) => ({ key: pw.key, name: pw.name, cd: pw.cd, left: +pw.left.toFixed(2), kind: pw.kind, icon: pw.icon })) : []; },
  castPower(i) { return triggerCharPower(i | 0); },
  get powerButtons() { return [0, 1].map((i) => { const b = $('btn-cpower-' + (i + 1)); if (!b) return null; const r = b.getBoundingClientRect(); return { visible: !b.classList.contains('hidden') && getComputedStyle(b).display !== 'none', x: Math.round(r.x), y: Math.round(r.y), w: Math.round(r.width), h: Math.round(r.height), name: ($('cpower-name-' + (i + 1)) || {}).textContent || '', cdText: ($('cpower-cd-' + (i + 1)) || {}).textContent || '', col: b.style.getPropertyValue('--col'), wait: b.classList.contains('cd-wait'), ready: b.classList.contains('cd-ready') }; }).filter(Boolean); },
  get skinShop() { const pool = unownedShopSkins(); return { total: CHARACTERS.length, owned: CHARACTERS.length - pool.length, pool: pool.length, coins: profile.coins || 0, chestsOpened: profile.shopChests || 0, chests: SHOP_CHESTS.map((c) => ({ id: c.id, name: c.name, price: c.price, odds: c.odds.slice() })) }; },
  get collectionInfo() { return { title: dom.collectionTitle ? dom.collectionTitle.textContent : '', kicker: dom.collectionKicker ? dom.collectionKicker.textContent : '', coinPill: dom.collectionCoinPill ? !dom.collectionCoinPill.classList.contains('hidden') : false, shardPill: dom.collectionShardPill ? !dom.collectionShardPill.classList.contains('hidden') : false, buyBtns: document.querySelectorAll('#collection .collection-buy button, #collection-buy-btn').length, cards: Array.from(document.querySelectorAll('#collection-grid .char-card')).map((b) => ({ char: b.dataset.char, locked: b.classList.contains('locked'), text: b.textContent.trim() })), selectedName: dom.collectionCharName ? dom.collectionCharName.textContent : '', powers: document.querySelectorAll('#collection-char-powers .pw-item').length, passiveHidden: dom.collectionCharPassive ? dom.collectionCharPassive.classList.contains('hidden') : null, gridText: dom.collectionGrid ? dom.collectionGrid.textContent : '' }; },
  // v257 : preuves de l'achat de skin (aperçu, bouton ACHETER, confirmation) et du solde de la boutique.
  get skinBuyInfo() {
    const sel = collectionSelected && CHAR_MAP[collectionSelected] ? collectionSelected : playerCharacterKey();
    const c = CHAR_MAP[sel], buy = $('collection-buy');
    return { selected: sel, name: c ? c.name : null, owned: !!(c && ownsCharacter(c.key)), realOwned: !!(c && profile.characters.includes(c.key)), cost: null, coins: profile.coins || 0, selectedCharacter: playerCharacterKey(), buyBtn: !!(buy && buy.querySelector('#collection-buy-btn')), buyText: buy ? buy.textContent.trim() : '', previewLocked: !!document.querySelector('#collection-stage .hero-real-doll.locked'), confirmOpen: !!(dom.confirmModal && !dom.confirmModal.classList.contains('hidden')), confirmTitle: dom.confirmTitle ? dom.confirmTitle.textContent : '', confirmText: dom.confirmText ? dom.confirmText.textContent : '', confirmYes: dom.confirmYes ? dom.confirmYes.textContent : '', confirmNo: dom.confirmNo ? dom.confirmNo.textContent : '', devMode: devModeOn() };
  },
  // v259 : niveaux, mode développeur, monnaie unique.
  get levelsInfo() { return { count: LEVEL_COUNT, unlocked: maxUnlockedLevel(), selected: currentLevel(), devMode: devModeOn(), list: MAP_DEFS.map((m, i) => ({ level: i + 1, key: m.key, name: m.name, unlocked: levelUnlocked(i + 1), cleared: i + 1 < maxUnlockedLevel(), selected: i + 1 === currentLevel(), minSkinRarity: DIFFICULTY_LEVELS[i + 1].minSkinRarity, maxSkinRarity: DIFFICULTY_LEVELS[i + 1].maxSkinRarity, tierCap: DIFFICULTY_LEVELS[i + 1].tierCap, botHpMult: DIFFICULTY_LEVELS[i + 1].botHpMult, botDmgMult: DIFFICULTY_LEVELS[i + 1].botDmgMult, botCharPowers: DIFFICULTY_LEVELS[i + 1].botCharPowers, preview: levelPreviewPath(m), stars: levelStars(i + 1), botLabel: levelBotLabel(i + 1) })) }; },
  selectLevel(n) { const ok = selectLevel(n); if (ok && state === 'menu') { if (dom.levels && !dom.levels.classList.contains('hidden')) renderLevels(); refreshMenuUI(); } return { ok, selected: currentLevel() }; },
  completeLevel(n) { const u = completeLevel(n == null ? currentLevel() : n); if (state === 'menu') { if (dom.levels && !dom.levels.classList.contains('hidden')) renderLevels(); refreshMenuUI(); } return { unlocked: u, maxUnlocked: maxUnlockedLevel(), selected: currentLevel() }; },
  toggleFullscreen() { toggleFullscreen(); return { fullscreen: isFullscreen(), supported: !!(document.documentElement.requestFullscreen || document.documentElement.webkitRequestFullscreen) }; },
  setDevMode(on) { const v = setDevMode(!!on); return { devMode: v, maxUnlocked: maxUnlockedLevel(), selected: currentLevel(), selectedCharacter: playerCharacterKey(), owned: profile.characters.slice(), charactersCount: profile.characters.length, grimoireDiscovered: grimoireDiscoveredCount() }; },
  submitDevCode(code) { if (String(code) === DEV_CODE) { setDevMode(true); return { ok: true, devMode: true }; } return { ok: false, devMode: devModeOn() }; },
  grantAllCharacters() { for (const c of CHARACTERS) if (!profile.characters.includes(c.key)) profile.characters.push(c.key); saveProfile(); if (state === 'menu') refreshMenuUI(); return profile.characters.length; },
  get devInfo() { const on = devModeOn(); return { devMode: on, btnDevVisible: !!(dom.btnDev && !dom.btnDev.classList.contains('hidden')), btnDevOffVisible: !!(dom.btnDevOff && dom.devActiveBox && !dom.devActiveBox.classList.contains('hidden')), maxUnlocked: maxUnlockedLevel(), allLevelsUnlocked: MAP_DEFS.every((m, i) => levelUnlocked(i + 1)), allSkinsUsable: CHARACTERS.every((c) => ownsCharacter(c.key)), grimoireDiscovered: grimoireDiscoveredCount(), grimoireTotal: GRIMOIRE_NODES.length, grimoireAllColored: GRIMOIRE_NODES.every((n) => grimoireAvailable(n)), realCharacters: profile.characters.slice(), realLevelsUnlocked: profile.levelsUnlocked, realSelectedCharacter: profile.selectedCharacter, selectedCharacter: playerCharacterKey() }; },
  get economyInfo() { return { coins: profile.coins || 0, hasShards: Object.prototype.hasOwnProperty.call(profile, 'shards'), currencies: ['coins'], shopPrices: SHOP_CHESTS.map((c) => ({ id: c.id, price: c.price, odds: c.odds.slice() })), directSkinBuy: !!(typeof askBuySkin === 'function') }; },
  get botSkins() { return bots.map((b) => ({ name: b.name, tier: b.tier, charKey: b.charKey || null, rarity: b.charDef ? b.charDef.rarity : null, powers: (b.charPowers || []).map((pw) => ({ key: pw.key, cd: pw.cd, left: +pw.left.toFixed(1) })) })); },
  get shopInfo() {
    const c = $('shop-coins');
    const cards = Array.from(document.querySelectorAll('#shop-main .chest-buy')).map((b) => { const pr = b.querySelector('.chest-price'), img = b.querySelector('.chest-art img'), od = b.querySelector('.chest-odds'); return { id: b.dataset.chest, poor: b.classList.contains('poor'), ariaDisabled: b.getAttribute('aria-disabled'), priceColor: pr ? getComputedStyle(pr).color : null, priceText: pr ? pr.textContent.replace(/\s+/g, ' ').trim() : '', rule: b.querySelector('.chest-rule') ? b.querySelector('.chest-rule').textContent.trim() : '', oddsText: od ? od.textContent.replace(/\s+/g, ' ').trim() : '', artSrc: img ? img.getAttribute('src') : null, artBox: img ? Math.round(img.getBoundingClientRect().width) : 0, rect: (() => { const r = b.getBoundingClientRect(); return { x: Math.round(r.x), y: Math.round(r.y), w: Math.round(r.width), h: Math.round(r.height) }; })() }; });
    return { coins: c ? +c.textContent : null, balanceVisible: !!c, balanceText: $('shop-balance') ? $('shop-balance').textContent.replace(/\s+/g, ' ').trim() : '', noDup: document.querySelector('.shop-nodup') ? document.querySelector('.shop-nodup').textContent.trim() : '', cards };
  },
  selectCharacter(key) { return selectCharacter(key); },
  openPanel(which, mode) { if (state === 'menu') openPanel(which, mode); return state; },
  closePanel() { closePanel(); },
  resetSave() { resetProfile(); selectedSpell = 'lance'; freezeBots = false; refreshMenuUI(); refreshSpellCards(); },
  resetSpellsUsed() { profile.spellsUsed = []; saveProfile(); if (dom.grimoire && !dom.grimoire.classList.contains('hidden')) renderGrimoire(); return true; },
  refreshUI() { refreshMenuUI(); if (dom.collection && !dom.collection.classList.contains('hidden')) renderCollection(); },
  setQuality(q) { profile.settings.quality = q; saveProfile(); applyQuality(); return MOBILE_Q; },
  gfx() { const r = renderer.info.render; return { calls: r.calls, triangles: r.triangles, points: r.points, lines: r.lines, geometries: renderer.info.memory.geometries, textures: renderer.info.memory.textures, programs: renderer.info.programs ? renderer.info.programs.length : 0, mobileQ: MOBILE_Q, aa: rendererAA, shadows: renderer.shadowMap.enabled, sunCast: sun.castShadow, shadowMapAllocated: !!(sun.shadow && sun.shadow.map), shadowMapSize: sun.shadow && sun.shadow.map ? [sun.shadow.map.width, sun.shadow.map.height] : null, canvas: [dom.canvas.width, dom.canvas.height], css: [innerWidth, innerHeight], dpr: window.devicePixelRatio || 1, pixelRatio: renderer.getPixelRatio() }; },
  perfReset() { return perfReset(); },
  perf() { return perfReport(); },
  dbg() {
    const count = (g) => { let meshes = 0, cast = 0, sprites = 0, points = 0, geos = new Set(); g.traverse((o) => { if (o.isMesh) { meshes++; if (o.castShadow) cast++; if (o.geometry) geos.add(o.geometry); } else if (o.isSprite) sprites++; else if (o.isPoints) points++; }); return { meshes, cast, sprites, points, geos: geos.size }; };
    return { env: count(envGroup), actors: count(actorsGroup), pickups: count(pickupsGroup), projectiles: count(projectilesGroup), clouds: count(cloudsGroup), fx: count(fxGroup), mushrooms: count(mushroomsGroup), satellites: count(satellitesGroup), orbs: count(orbsGroup) };
  },
  // Vague 243 (tests/captures uniquement) : met à jour les visuels d'acteurs et rend une image sans avancer le temps de jeu.
  renderNow() { if (player) { updateActorVisuals(0); updateCamera(0); } renderer.render(scene, camera); return true; },
  envPump(seconds = 1, step = 1 / 30) { let left = Math.min(6, Math.max(0, Number(seconds) || 0)); while (left > 0.0001) { const dt = Math.min(step, left); left -= dt; updateEnvironmentAnimations(dt); } if (player) { updateActorVisuals(0); updateCamera(0); } renderer.render(scene, camera); return { active: underState.active, blend: +underState.blend.toFixed(3), upperFaded: underState.upperFaded, upperOpacity: underState.upperOpacity, roofOpacity: +underState.roofOpacity.toFixed(3), upperMats: upperFadeMats.length }; },
  // Vague 243 (tests uniquement) : applique du poison à une cible pour vérifier qu'il ne se cumule jamais (un seul dot par entité).
  testPoison(i, stacks = 1, duration = 3.2) { const t = i === 'player' ? player : (i === 'dummy' ? bots[bots.length - 1] : bots[i]); if (!t || !player) return null; applyPoison(t, stacks, player, duration); return { dot: t.dot ? { kind: t.dot.kind, dps: t.dot.dps, time: +t.dot.time.toFixed(2), maxTime: t.dot.maxTime } : null, heap: 1 }; },
  dash() { if (player && player.alive) requestDash(player); return player ? player.dashCharges : 0; },
  hurt(amount, kind = 'test') { if (player && player.alive) applyDamage(player, amount, null, { kind }); return player ? { hp: player.hp, alive: player.alive, state, swUsed: player.secondWindUsed, invuln: player.invuln } : null; },
  start() { startGame(); return state; },
  sceneInfo() { return { roots: scene.children.map((c) => ({ type: c.type, name: c.name || '', vis: c.visible, kids: c.children ? c.children.length : 0 })), envVis: envGroup.visible, staticVis: staticEnvGroup.visible, upperVis: upperEnvGroup.visible, roofVis: roofGroup.visible, decorVis: decorFadeGroup.visible, driveVis: driveDecorGroup ? driveDecorGroup.visible : null, mapGroupVis: mapGroup ? mapGroup.visible : null, calls: renderer.info.render.calls, tris: renderer.info.render.triangles }; },
  setMap(key) { forcedMapKey = key && MAP_BY_KEY[key] ? key : null; return { forced: forcedMapKey }; },
  get mapsList() { return MAP_DEFS.map((m, i) => ({ index: i, level: i + 1, key: m.key, name: m.name, arene: !!m.arene, chest: m.chest ? { x: m.chest[0], z: m.chest[1] } : null, ramps: m.ramps ? m.ramps.length : 0, portals: m.portals ? m.portals.length : 0, decors: m.decors || [], texture: m.theme ? `assets/v258/textures/terrain-${m.theme}.png` : null })); },
  mapInfo() { const d = mapActive ? mapActive.def : MAP_BY_KEY.arene; return { key: currentMapKey, name: d.name, index: d.index != null ? d.index : 0, level: (d.index != null ? d.index : 0) + 1, levelLabel: `Niveau ${(d.index != null ? d.index : 0) + 1} · ${d.name}`, difficulty: difficultyConfig().key, arene: !mapActive, chest: { x: +CHEST.x.toFixed(2), z: +CHEST.z.toFixed(2), alt: CHEST.alt }, fogCenter: mapActive ? mapActive.fog : { x: 0, z: 0 }, radiusNow: +mist.current.toFixed(2), ramps: RAMPS.length, portals: PORTALS.length, obstacles: OBSTACLES.map((a) => a.length), decors: d.decors || [], worldGroup: mapGroup ? mapGroup.name : null, shapes: d.alts ? d.alts.map((a) => a.map((sh) => sh.t)) : null, nameHud: ($('map-name-hud') || {}).textContent || '' }; },
  get mapNameHudVisible() { const el = $('map-name-hud'); return !!(el && !el.classList.contains('hidden') && el.classList.contains('show')); },
  teleportPlayer(x, z, alt) { if (!player) return null; if (x != null) player.x = x; if (z != null) player.z = z; if (alt != null) { player.alt = alt; player.y = LEVEL_Y[alt]; } player.onRamp = null; return { x: +player.x.toFixed(2), z: +player.z.toFixed(2), alt: player.alt }; },
  chooseTalent(i) { return resolveTalentChoice(i, false); },
  pickTalent(i, force = true) { return resolveTalentChoice(i, !!force); },
  advance(seconds, opts = {}) {
    const step = opts.step || 1 / 30; let remaining = seconds, guard = 0;
    while (remaining > 0.0001 && state === 'playing' && guard++ < 900000) {
      if (opts.autoTalents && currentOffer.length) {
        const pickIdx = opts.talentPick != null ? opts.talentPick : Math.floor(grandom() * currentOffer.length);
        resolveTalentChoice(Math.min(Math.max(0, pickIdx | 0), currentOffer.length - 1), true);
      }
      updateGame(step); remaining -= step;
    }
    lastFrame = performance.now();
    return { state, time: gameTime, level: player?.level ?? 0, kills: killCount, alive: aliveCount, hp: Math.round(player?.hp ?? 0), alt: player?.alt ?? -1, x: +(player?.x ?? 0).toFixed(1), z: +(player?.z ?? 0).toFixed(1), rank: playerRank, pending: pendingLevelUps, powerCd: player?.powerCd || 0, powerCharges: player?.powerCharges || 0, ultUnlocked: !!player?.ultUnlocked, combo: player ? comboOf(player).name : '' };
  }
};


/* =====================================================================
   v258 — 14 NOUVELLES MAPS 3D (formes, 3 étages, coffre décalé, dessous ouvert)
   Chaque map reprend un thème du Drive : decor-<theme>-*.png + terrain-<theme>.png.
   Grille de conception 100×100 (x ouest→est, y sud→nord) convertie en monde 130×130.
   ===================================================================== */
const MS = 1.3;
const MR = (x0, y0, x1, y1) => ({ t: 'r', x0, y0, x1, y1 });
const MD = (cx, cy, r) => ({ t: 'd', cx, cy, r });
const MA = (cx, cy, r0, r1) => ({ t: 'a', cx, cy, r0, r1 });
const MAP_DEFS = [
  { key: 'arene', name: 'Arène des Trois Cimes', arene: true },
  { key: 'desert', name: 'Désert des dunes', theme: 'desert', sky: 0x2b1a2e, fogCol: 0x6b3a2a, decors: ['palmier', 'cactus', 'obelisque', 'rocher'],
    alts: [[MR(0, 0, 100, 100)], [MR(35, 22, 85, 70)], [MR(8, 72, 40, 98)]], chest: [24, 86],
    ramps: [[0, 86, 16, 72, 34], [1, 44, 60, 28, 78]], portals: [[0, 12, 86, 1, 44, 50]] },
  { key: 'volcan', name: 'Volcan de lave', theme: 'volcan', sky: 0x1a0d12, fogCol: 0x5a1e12, decors: ['rocher-lave', 'geyser', 'obsidienne', 'arche'],
    alts: [[MA(50, 50, 35, 50)], [MA(50, 50, 22, 35), MR(42, 8, 58, 22), MR(42, 78, 58, 92), MR(8, 42, 22, 58), MR(78, 42, 92, 58)], [MD(50, 76, 11)]], chest: [50, 78],
    ramps: [[0, 50, 99, 50, 87], [0, 99, 50, 87, 50], [0, 50, 1, 50, 13], [0, 1, 50, 13, 50], [1, 50, 88, 50, 74]], portals: [[0, 50, 90, 1, 50, 82]] },
  { key: 'glacier', name: 'Glacier', theme: 'glacier', sky: 0x101d2e, fogCol: 0x6f8aa8, decors: ['pic', 'sapin-neige', 'arche-glace', 'cristal-glace'],
    alts: [[MR(0, 8, 35, 92)], [MR(35, 8, 70, 92)], [MR(70, 8, 100, 92)]], chest: [88, 50],
    ramps: [[0, 31, 25, 39, 25], [0, 31, 50, 39, 50], [0, 31, 75, 39, 75], [1, 66, 25, 74, 25], [1, 66, 50, 74, 50], [1, 66, 75, 74, 75]], portals: [[0, 17, 50, 1, 45, 50]] },
  { key: 'foret', name: 'Forêt ancienne', theme: 'foret', sky: 0x0e1c14, fogCol: 0x24402c, decors: ['arbre-ancien', 'souche', 'lanterne', 'pont'],
    alts: [[MR(2, 2, 98, 98)], [MR(44, 14, 56, 86), MR(12, 44, 88, 56)], [MD(80, 20, 12)]], chest: [80, 20],
    ramps: [[0, 50, 6, 50, 15], [0, 6, 50, 15, 50], [1, 50, 22, 76, 20]], portals: [[0, 50, 38, 1, 50, 44], [0, 40, 64, 1, 44, 60]] },
  { key: 'iles', name: 'Îles flottantes', theme: 'iles', sky: 0x1c1330, fogCol: 0x4a3270, decors: ['arbre-flottant', 'cascade', 'ilot', 'teleporteur'],
    alts: [[MD(17, 17, 12), MD(83, 17, 12), MD(17, 83, 12), MD(83, 83, 12)], [MD(20, 50, 9), MD(50, 50, 10), MD(82, 36, 9)], [MD(50, 86, 14)]], chest: [50, 88],
    ramps: [[0, 24, 24, 20, 42], [0, 77, 24, 80, 28]], portals: [[0, 12, 26, 1, 50, 44], [0, 88, 26, 1, 82, 30], [0, 17, 83, 1, 20, 46], [0, 83, 83, 1, 78, 40], [1, 20, 46, 1, 44, 50], [1, 78, 40, 1, 56, 50], [1, 50, 56, 2, 50, 74]] },
  { key: 'marais', name: 'Marais brumeux', theme: 'marais', sky: 0x0f1a16, fogCol: 0x2d4438, decors: ['roseaux', 'saule', 'lanterne', 'passerelle'],
    alts: [[MR(0, 0, 100, 100)], [MR(46, 18, 54, 86), MR(16, 46, 86, 54), MD(50, 50, 12)], [MR(74, 40, 100, 60)]], chest: [88, 50],
    ramps: [[0, 50, 8, 50, 20], [0, 8, 50, 18, 50], [1, 68, 50, 77, 50]], portals: [[0, 90, 50, 1, 82, 50]] },
  { key: 'cristal', name: 'Caverne de cristal', theme: 'cristal', sky: 0x0b0a1c, fogCol: 0x2a2450, decors: ['pilier', 'grappe', 'stalactite', 'arche'],
    alts: [[MR(4, 4, 96, 96)], [MR(5, 18, 20, 82), MR(80, 18, 95, 82)], [MR(30, 80, 70, 96)]], chest: [50, 90],
    ramps: [[1, 86, 76, 64, 86], [1, 14, 76, 36, 86]], portals: [[0, 44, 50, 1, 13, 50], [0, 56, 50, 1, 87, 50]] },
  { key: 'observatoire', name: 'Observatoire de nuit étoilée', theme: 'observatoire', sky: 0x070b1c, fogCol: 0x141d40, decors: ['telescope', 'globe', 'pilier-etoile', 'coupole'],
    alts: [[MR(6, 6, 94, 94)], [MD(30, 50, 14), MR(40, 46, 64, 54), MR(62, 40, 86, 60)], [MD(30, 50, 7)]], chest: [30, 50],
    ramps: [[0, 56, 50, 41, 50], [1, 30, 39, 30, 45]], portals: [[0, 88, 50, 1, 76, 50]] },
  { key: 'automne', name: 'Verger d’automne', theme: 'automne', sky: 0x2a1810, fogCol: 0x6a3c1e, decors: ['arbre-orange', 'meule', 'grange', 'cloture'],
    alts: [[MR(0, 0, 100, 100)], [MD(52, 50, 22)], [MD(15, 52, 14)]], chest: [15, 52],
    ramps: [[0, 52, 18, 52, 31], [0, 82, 50, 68, 50], [1, 34, 50, 24, 52]], portals: [[0, 30, 54, 1, 36, 52]] },
  { key: 'lagon', name: 'Lagon', theme: 'lagon', sky: 0x0d2230, fogCol: 0x2b6a78, decors: ['palmier', 'corail', 'coquillage', 'phare'],
    alts: [[MD(48, 50, 42), MR(48, 28, 76, 72)], [MD(22, 50, 11)], [MD(50, 75, 13)]], chest: [50, 75],
    ramps: [[0, 38, 46, 28, 49]], portals: [[1, 22, 50, 2, 42, 68], [0, 72, 34, 1, 26, 44]] },
  { key: 'ruines', name: 'Ruines antiques', theme: 'ruines', sky: 0x1a1712, fogCol: 0x4c4432, decors: ['colonne', 'statue', 'autel', 'arc'],
    alts: [[MR(0, 0, 100, 100)], [MR(4, 78, 96, 92), MR(4, 4, 16, 78)], [MR(0, 70, 30, 100)]], chest: [15, 85],
    ramps: [[0, 88, 66, 88, 83], [1, 36, 86, 23, 86]], portals: [[0, 15, 78, 1, 10, 84]] },
  { key: 'champignons', name: 'Champignons géants', theme: 'champignons', sky: 0x141026, fogCol: 0x3a2a58, decors: ['geant', 'maison', 'lanterne', 'grappe'],
    alts: [[MR(0, 0, 100, 100)], [MD(50, 42, 11), MD(22, 42, 10), MD(78, 42, 10), MD(34, 68, 10), MD(66, 68, 10)], [MD(50, 12, 16)]], chest: [50, 12],
    ramps: [[1, 50, 35, 50, 25]], portals: [[0, 12, 84, 1, 22, 46], [0, 88, 84, 1, 78, 46], [0, 50, 90, 1, 42, 68], [1, 22, 44, 1, 42, 42], [1, 78, 44, 1, 58, 42], [1, 50, 46, 1, 60, 64], [1, 60, 64, 1, 42, 44], [1, 34, 66, 1, 42, 44]] },
  { key: 'orage', name: 'Ciel d’orage', theme: 'orage', sky: 0x0c1018, fogCol: 0x2c3a4e, decors: ['paratonnerre', 'bobine', 'antenne', 'caisse-metal'],
    alts: [[MR(6, 10, 46, 60), MR(38, 6, 90, 26)], [MR(36, 40, 64, 72), MR(56, 44, 78, 56), MR(70, 34, 94, 62)], [MR(72, 70, 96, 96)]], chest: [85, 85],
    ramps: [[0, 40, 58, 48, 50], [1, 86, 58, 86, 75]], portals: [[0, 62, 16, 1, 84, 48]] },
  { key: 'ville', name: 'Ville runique', theme: 'ville', sky: 0x1a1226, fogCol: 0x3c2c54, decors: ['maison', 'tour-horloge', 'lampadaire', 'enseigne-runique'],
    alts: [[MR(2, 2, 98, 98)], [MR(30, 52, 50, 72), MR(56, 52, 76, 72), MR(30, 24, 50, 44), MR(56, 24, 76, 44)], [MR(2, 42, 26, 58)]], chest: [12, 50],
    ramps: [[0, 40, 79, 40, 65], [0, 66, 14, 66, 27], [0, 22, 38, 30, 40], [1, 36, 56, 23, 50]], portals: [[0, 50, 48, 1, 66, 60], [1, 42, 62, 1, 64, 62], [1, 42, 60, 1, 42, 36], [1, 40, 34, 1, 62, 34]] }
];
const MAP_BY_KEY = Object.fromEntries(MAP_DEFS.map((m, i) => [m.key, { ...m, index: i }]));
let mapActive = null;       // null = arène d'origine (code radial inchangé)
let mapGroup = null;
let forcedMapKey = null;
let arenaFadeCount = -1;    // nombre de matériaux de fondu de l'arène (les étages des maps sont ajoutés puis retirés)
let currentMapKey = 'arene';
const ARENA_SAVE = { ramps: RAMPS.slice(), portals: PORTALS.slice(), traps: TRAPS.slice(), shrines: SHRINES.map((x) => ({ ...x })), chest: { ...CHEST }, relic: { ...RELIC }, obstacles: OBSTACLES.map((a) => a.slice()) };
function mapG2W(gx, gy) { return { x: (gx - 50) * MS, z: (gy - 50) * MS }; }
function mapW2G(x, z) { return { gx: x / MS + 50, gy: z / MS + 50 }; }
function mapInShape(sh, gx, gy, mg) {
  if (sh.t === 'r') return gx >= sh.x0 + mg && gx <= sh.x1 - mg && gy >= sh.y0 + mg && gy <= sh.y1 - mg;
  const dx = gx - sh.cx, dy = gy - sh.cy, d = Math.hypot(dx, dy);
  if (sh.t === 'd') return d <= sh.r - mg;
  return d >= sh.r0 + mg && d <= sh.r1 - mg;
}
function mapWalkable(alt, x, z, margin = 0) {
  if (!mapActive) return true;
  const shapes = mapActive.def.alts[alt]; if (!shapes) return false;
  const g = mapW2G(x, z), mg = Math.max(0, margin) / MS;
  for (const sh of shapes) if (mapInShape(sh, g.gx, g.gy, mg)) return true;
  return false;
}
function mapClamp(alt, x, z, margin = 0) {
  const shapes = mapActive.def.alts[alt]; const g = mapW2G(x, z), mg = Math.max(0, margin) / MS;
  if (!shapes || !shapes.length) return { x, z };
  let best = null, bd = Infinity;
  for (const sh of shapes) {
    let cx, cy;
    if (sh.t === 'r') { cx = clamp(g.gx, sh.x0 + mg, sh.x1 - mg); cy = clamp(g.gy, sh.y0 + mg, sh.y1 - mg); }
    else if (sh.t === 'd') { const dx = g.gx - sh.cx, dy = g.gy - sh.cy, d = Math.hypot(dx, dy) || 1, rr = Math.min(Math.max(0, sh.r - mg), d); cx = sh.cx + dx / d * rr; cy = sh.cy + dy / d * rr; }
    else { const dx = g.gx - sh.cx, dy = g.gy - sh.cy, d = Math.hypot(dx, dy) || 1, rr = clamp(d, sh.r0 + mg, sh.r1 - mg); cx = sh.cx + dx / d * rr; cy = sh.cy + dy / d * rr; }
    const dd = Math.hypot(cx - g.gx, cy - g.gy);
    if (dd < bd) { bd = dd; best = { x: (cx - 50) * MS, z: (cy - 50) * MS }; }
  }
  return best;
}
function mapNearBoundary(alt, x, z, d) {
  if (!mapWalkable(alt, x, z, 0)) return true;
  for (let k = 0; k < 4; k++) { const a = k * Math.PI / 2 + 0.4; if (!mapWalkable(alt, x + Math.cos(a) * d, z + Math.sin(a) * d, 0)) return true; }
  return false;
}
function mapPointFree(alt, x, z, margin, opts = {}) {
  if (!mapWalkable(alt, x, z, margin)) return false;
  for (const o of OBSTACLES[alt]) if (dist2d(x, z, o.x, o.z) < o.r + (opts.obsPad != null ? opts.obsPad : 1.4)) return false;
  for (const p of PORTALS) {
    if (p.alt === alt && dist2d(x, z, p.x, p.z) < (opts.portalPad != null ? opts.portalPad : 3.2)) return false;
    if (p.toAlt === alt && dist2d(x, z, p.tx, p.tz) < 2.6) return false;
  }
  if (CHEST.alt === alt && dist2d(x, z, CHEST.x, CHEST.z) < (opts.chestPad != null ? opts.chestPad : 4.2)) return false;
  for (const rp of RAMPS) {
    if (rp.from !== alt && rp.to !== alt) continue;
    const s = ((x - rp.bx) * rp.hx + (z - rp.bz) * rp.hz) / rp.len;
    const lat = Math.abs((x - rp.bx) * rp.hz - (z - rp.bz) * rp.hx);
    if (s > -0.10 && s < 1.10 && lat < rp.w / 2 + 1.3) return false;
  }
  return true;
}
function mapSample(alt, margin = 1.4) {
  const shapes = mapActive.def.alts[alt]; if (!shapes || !shapes.length) return null;
  const mg = margin / MS;
  for (let i = 0; i < 60; i++) {
    const sh = shapes[Math.floor(grandom() * shapes.length) % shapes.length];
    let gx, gy;
    if (sh.t === 'r') { gx = rand(sh.x0 + mg, sh.x1 - mg); gy = rand(sh.y0 + mg, sh.y1 - mg); }
    else { const a = grandom() * TAU, r0 = sh.t === 'd' ? mg : sh.r0 + mg, r1 = sh.t === 'd' ? sh.r - mg : sh.r1 - mg; if (r1 <= r0) continue; const rr = rand(r0, r1); gx = sh.cx + Math.cos(a) * rr; gy = sh.cy + Math.sin(a) * rr; }
    const w = mapG2W(gx, gy);
    if (mapWalkable(alt, w.x, w.z, margin)) return w;
  }
  return null;
}
function mapPickPlayerSpawn() {
  for (let i = 0; i < 600; i++) {
    const w = mapSample(0, 2.2); if (!w) break;
    if (!mapPointFree(0, w.x, w.z, 2.2, { obsPad: 2.4, portalPad: 4, chestPad: 5 })) continue;
    return w;
  }
  const w = mapSample(0, 1.0) || mapClamp(0, 0, 0, 1.5); return { x: w.x, z: w.z };
}
function mapFindSpawn(alt, avoidPlayer) {
  for (let i = 0; i < 700; i++) {
    const w = mapSample(alt, 1.3); if (!w) break;
    if (!mapPointFree(alt, w.x, w.z, 1.3, { obsPad: 1.8, portalPad: 3.6, chestPad: 4.4 })) continue;
    if (avoidPlayer && playerSpawn && dist2d(w.x, w.z, playerSpawn.x, playerSpawn.z) < 9) continue;
    let ok = true;
    for (const b of bots) if (b.alt === alt && dist2d(w.x, w.z, b.x, b.z) < 5.2) { ok = false; break; }
    if (ok) return w;
  }
  // Repli : balayage autour des formes avec espacement réduit.
  for (let ring = 0; ring < 5 && alt != null; ring++) {
    const pad = 5.2 - ring * 0.9;
    for (let i = 0; i < 200; i++) {
      const w = mapSample(alt, 1.1); if (!w) break;
      let ok = dist2d(w.x, w.z, CHEST.x, CHEST.z) > 3 || CHEST.alt !== alt;
      if (!ok) continue;
      for (const b of bots) if (b.alt === alt && dist2d(w.x, w.z, b.x, b.z) < pad) { ok = false; break; }
      if (ok) return w;
    }
  }
  return mapClamp(alt, 0, 0, 1.2);
}
function mapFindCrystalPoint(alt) {
  for (let i = 0; i < 300; i++) {
    const w = mapSample(alt, 1.2); if (!w) break;
    if (mapPointFree(alt, w.x, w.z, 1.2, { obsPad: 1.6, portalPad: 2.8, chestPad: 4.5 })) return w;
  }
  return mapSample(alt, 0.8) || mapClamp(alt, 0, 0, 1);
}
function mapFallToLower(e, newAlt) {
  const c = mapClamp(newAlt, e.x, e.z, 0.7);
  let nx = c.x, nz = c.z;
  for (let i = 0; i < 10; i++) {
    const cand = pushOutObstacles(newAlt, nx, nz, e.radius + 0.2);
    if (mapWalkable(newAlt, cand.x, cand.z, 0.2)) { nx = cand.x; nz = cand.z; break; }
    const w = mapSample(newAlt, 0.8); if (w) { nx = w.x; nz = w.z; }
  }
  const rawDmg = Math.min(14, Math.max(4, 3 + 0.06 * e.maxHp));
  e.alt = newAlt; e.dashT = 0; e.onRamp = null; e.x = nx; e.z = nz; e.y = LEVEL_Y[newAlt]; e.fallDrop = 5.5; e.trapCd = Math.max(e.trapCd, 0.7);
  e.airY = 0; e.jumpV = 0; e.grounded = true;
  onAltitudeChanged(e, true);
  e.hp = Math.max(1, e.hp - rawDmg);
  e.flash = 0.25; e.invuln = Math.max(e.invuln, 0.45);
  spawnRing(e.x, e.y + 0.1, e.z, e.isPlayer ? 0xffdf9a : 0xb9a8ff, 0.5, 3.4, 0.5, { opacity: 0.8 });
  if (e.isPlayer) { showDamageNumber(rawDmg, 'fall', 'Chute', null, null, null); showLastDamage('Chute', rawDmg, 'fall'); flashDamage(); cameraShake = Math.min(1, cameraShake + 0.35); }
}

/* ---------- Rendu 3D des maps : plateformes épaisses texturées, rampes, téléporteurs, décors du Drive, coffre ---------- */
let mapTerrainCache = {};
function mapTerrainTex(theme) {
  if (mapTerrainCache[theme]) return mapTerrainCache[theme];
  const t = new THREE.TextureLoader().load(`assets/v258/textures/terrain-${theme}.png`);
  t.wrapS = THREE.RepeatWrapping; t.wrapT = THREE.RepeatWrapping; t.repeat.set(0.16, 0.16);
  if (THREE.SRGBColorSpace) t.colorSpace = THREE.SRGBColorSpace;
  mapTerrainCache[theme] = t; return t;
}
function mapShapeGeo(sh, thick) {
  // Forme dessinée en (x, -z) puis tournée : rotateX(-90°) envoie (sx, sy, sz) → (sx, sz, -sy) ; sy = -z donne donc z monde.
  const S2 = (gx, gy) => [(gx - 50) * MS, -(gy - 50) * MS];
  const shape = new THREE.Shape();
  if (sh.t === 'r') {
    const a = S2(sh.x0, sh.y0), b = S2(sh.x1, sh.y1);
    shape.moveTo(a[0], a[1]); shape.lineTo(b[0], a[1]); shape.lineTo(b[0], b[1]); shape.lineTo(a[0], b[1]); shape.closePath();
  } else if (sh.t === 'd') {
    const c = S2(sh.cx, sh.cy); shape.absarc(c[0], c[1], sh.r * MS, 0, TAU, false);
  } else {
    const c = S2(sh.cx, sh.cy);
    shape.absarc(c[0], c[1], sh.r1 * MS, 0, TAU, false);
    const hole = new THREE.Path(); hole.absarc(c[0], c[1], sh.r0 * MS, 0, TAU, true); shape.holes.push(hole);
  }
  return new THREE.ExtrudeGeometry(shape, { depth: thick, bevelEnabled: false, curveSegments: 30, steps: 1 });
}
function mapDecorPlane(file, h) {
  const g = new THREE.Group();
  const tex = driveTex(file);
  const mat = new THREE.MeshBasicMaterial({ map: tex, transparent: true, alphaTest: 0.1, side: THREE.DoubleSide, toneMapped: false });
  for (const ry of [0, Math.PI / 2]) {
    const m = new THREE.Mesh(PAPER_DOLL_GEO, mat); m.scale.set(h, h, 1); m.position.y = h / 2; m.rotation.y = ry; g.add(m);
  }
  const sh = new THREE.Mesh(new THREE.CircleGeometry(h * 0.34, 14), new THREE.MeshBasicMaterial({ color: 0x05030c, transparent: true, opacity: 0.4, depthWrite: false }));
  sh.rotation.x = -Math.PI / 2; sh.position.y = 0.06; g.add(sh);
  return g;
}
function buildMapWorld(def) {
  if (mapGroup) { scene.remove(mapGroup); disposeObject3D(mapGroup); mapGroup = null; }
  mapGroup = new THREE.Group(); mapGroup.name = 'map-' + def.key;
  const theme = def.theme, tex = mapTerrainTex(theme);
  const altTint = [0xffffff, 0xdfe8ff, 0xfff0d8];
  const thick = [2.2, 1.3, 1.3];
  for (let alt = 0; alt < 3; alt++) {
    const grp = new THREE.Group(); grp.name = 'floor-' + alt;
    const mat = new THREE.MeshLambertMaterial({ map: tex, color: altTint[alt] });
    for (const sh of def.alts[alt]) {
      const geo = mapShapeGeo(sh, thick[alt]);
      const mesh = new THREE.Mesh(geo, mat);
      mesh.rotation.x = -Math.PI / 2; mesh.position.y = LEVEL_Y[alt] - thick[alt];
      mesh.castShadow = false; mesh.receiveShadow = false; grp.add(mesh);
    }
    if (alt > 0) registerUpperFadeRoot(grp, alt); // v266 : étage du dessus caché (opacité 0 + maillages masqués) quand le joueur est en dessous
    mapGroup.add(grp);
  }
  // Rampes texturées (une rampe monte vers l'étage r.to : elle s'efface quand on est en dessous)
  const rampMat = new THREE.MeshLambertMaterial({ map: tex, color: 0xfff2dc });
  for (const r of mapActive.ramps) {
    const dx = r.tx - r.bx, dz = r.tz - r.bz, len = Math.hypot(dx, dz), dy = r.y1 - r.y0;
    const slope = Math.hypot(len, dy), ang = Math.atan2(dy, len);
    const grp = new THREE.Group(); grp.name = 'ramp-' + r.id;
    grp.position.set((r.bx + r.tx) / 2, (r.y0 + r.y1) / 2 - 0.18, (r.bz + r.tz) / 2);
    grp.rotation.y = Math.atan2(dx, dz);
    const deck = new THREE.Mesh(new THREE.BoxGeometry(r.w, 0.36, slope + 0.4), rampMat);
    deck.rotation.x = -ang; deck.position.y = 0.18; grp.add(deck);
    mapGroup.add(grp);
    registerUpperFadeRoot(grp, r.from); // v266 : la rampe appartient à son étage de départ (visible sur place)
  }
  // Téléporteurs (ceux des étages du dessus s'effacent quand on est en dessous)
  for (const p of mapActive.portals) {
    const y = LEVEL_Y[p.alt] + 0.14, col = p.color || 0x62e8ff;
    const pg = new THREE.Group(); pg.name = 'portal-' + p.id;
    const ring = new THREE.Mesh(new THREE.TorusGeometry(1.4, 0.12, 8, 28), new THREE.MeshBasicMaterial({ color: col }));
    ring.rotation.x = -Math.PI / 2; ring.position.set(p.x, y, p.z); pg.add(ring);
    const disc = new THREE.Mesh(new THREE.CircleGeometry(1.25, 24), new THREE.MeshBasicMaterial({ color: col, transparent: true, opacity: 0.35, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide }));
    disc.rotation.x = -Math.PI / 2; disc.position.set(p.x, y - 0.03, p.z); pg.add(disc);
    const beam = new THREE.Mesh(new THREE.CylinderGeometry(0.75, 1.15, 5.5, 16, 1, true), new THREE.MeshBasicMaterial({ color: col, transparent: true, opacity: 0.12, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide }));
    beam.position.set(p.x, y + 2.7, p.z); pg.add(beam);
    mapGroup.add(pg);
    if (p.alt > 0) registerUpperFadeRoot(pg, p.alt);
  }
  // Décors du Drive : 4 images decor-<theme>-*.png posées en plans croisés avec ombre au sol
  const decorAlt = [0, 1, 1, 2];
  for (let i = 0; i < def.decors.length; i++) {
    const name = def.decors[i], file = `assets/v258/decor-cut/decor-${theme}-${name}.png`, alt = decorAlt[i % decorAlt.length];
    let pos = null;
    for (let t = 0; t < 80; t++) {
      const w = mapSample(alt, 1.9); if (!w) break;
      if (!mapPointFree(alt, w.x, w.z, 1.6, { obsPad: 2.6, portalPad: 4, chestPad: 5 })) continue;
      pos = w; break;
    }
    if (!pos) { const w = mapSample(0, 2) || { x: 0, z: 0 }; pos = w; alt; }
    const h = (alt === 2 ? 3.0 : 3.2) + (i % 2) * 0.4;
    const pl = mapDecorPlane(file, h); pl.position.set(pos.x, LEVEL_Y[alt], pos.z); mapGroup.add(pl);
    if (alt > 0) registerUpperFadeRoot(pl, alt);
  }
  // Coffre (contesté) à l'emplacement du design — étage 2 : transparent quand on est en dessous
  const cy = LEVEL_Y[2];
  const chestGrp = new THREE.Group(); chestGrp.name = 'map-chest';
  const ped = new THREE.Mesh(new THREE.CylinderGeometry(1.25, 1.5, 0.5, 10), new THREE.MeshLambertMaterial({ map: tex, color: 0xe0b45f })); ped.position.set(CHEST.x, cy + 0.25, CHEST.z); chestGrp.add(ped);
  const chestImg = mapDecorPlane('assets/drive/decor-map/decor-map-coffre-ferme.webp', 2.3); chestImg.position.set(CHEST.x, cy + 0.5, CHEST.z); chestGrp.add(chestImg);
  const beam = new THREE.Mesh(new THREE.CylinderGeometry(0.5, 1.5, 30, 16, 1, true), new THREE.MeshBasicMaterial({ color: 0xffd67d, transparent: true, opacity: 0.16, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide }));
  beam.position.set(CHEST.x, cy + 15, CHEST.z); chestGrp.add(beam); mapActive.beam = beam;
  const beamCore = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.42, 30, 10, 1, true), new THREE.MeshBasicMaterial({ color: 0xfff3c4, transparent: true, opacity: 0.4, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide }));
  beamCore.position.copy(beam.position); chestGrp.add(beamCore);
  registerUpperFadeRoot(chestGrp, 2);
  mapGroup.add(chestGrp);
  scene.add(mapGroup);
}
function setArenaEnvVisible(v) {
  for (const g of [envGroup, staticEnvGroup, upperEnvGroup, roofGroup, decorFadeGroup]) if (g) g.visible = v;
  if (driveDecorGroup) driveDecorGroup.visible = v;
  if (nexusDecorGroup) nexusDecorGroup.visible = v;
}
function showMapNameHud(name) {
  const el = $('map-name-hud'); if (!el) return;
  el.textContent = name; el.classList.remove('hidden'); el.classList.add('show');
}
function restoreArenaMap() {
  if (arenaFadeCount >= 0) upperFadeMats.length = arenaFadeCount;
  mapMistSeq = null;
  mapActive = null; currentMapKey = 'arene';
  RAMPS.length = 0; RAMPS.push(...ARENA_SAVE.ramps);
  PORTALS.length = 0; PORTALS.push(...ARENA_SAVE.portals);
  TRAPS.length = 0; TRAPS.push(...ARENA_SAVE.traps);
  for (let i = 0; i < 3; i++) { OBSTACLES[i].length = 0; OBSTACLES[i].push(...ARENA_SAVE.obstacles[i]); }
  SHRINES.forEach((x, i) => Object.assign(x, ARENA_SAVE.shrines[i]));
  Object.assign(CHEST, ARENA_SAVE.chest); Object.assign(RELIC, ARENA_SAVE.relic);
  if (mapGroup) { scene.remove(mapGroup); disposeObject3D(mapGroup); mapGroup = null; }
  setArenaEnvVisible(true);
  if (scene.fog) scene.fog.color.setHex(0x43265c);
  if (chestRingGroup) chestRingGroup.visible = true;
}
function applyMapDef(def) {
  if (!def || def.arene) { restoreArenaMap(); return; }
  if (arenaFadeCount < 0) arenaFadeCount = upperFadeMats.length; else upperFadeMats.length = arenaFadeCount;
  mapActive = { def, fog: { x: 0, z: 0 }, ramps: [], portals: [], beam: null };
  currentMapKey = def.key;
  // Ramps (coordonnées monde, même format que l'arène)
  RAMPS.length = 0;
  def.ramps.forEach((r, i) => {
    const a = mapG2W(r[1], r[2]), b = mapG2W(r[3], r[4]);
    const dx = b.x - a.x, dz = b.z - a.z, len = Math.hypot(dx, dz) || 0.01;
    RAMPS.push({ id: def.key + '-r' + i, from: r[0], to: r[0] + 1, bx: a.x, bz: a.z, tx: b.x, tz: b.z, w: 6.4, dx, dz, len, hx: dx / len, hz: dz / len, y0: LEVEL_Y[r[0]], y1: LEVEL_Y[r[0] + 1] });
  });
  mapActive.ramps = RAMPS.slice();
  // Portails (téléporteurs)
  PORTALS.length = 0;
  def.portals.forEach((p, i) => {
    const a = mapG2W(p[1], p[2]), b = mapG2W(p[4], p[5]);
    PORTALS.push({ id: def.key + '-p' + i, alt: p[0], x: a.x, z: a.z, toAlt: p[3], tx: b.x, tz: b.z, color: p[3] === 2 ? 0xffcf78 : 0x62e8ff });
  });
  mapActive.portals = PORTALS.slice();
  // Plus d'autels, de relique, de pièges ni de prime sur les nouvelles maps (hors design).
  TRAPS.length = 0; SHRINES.forEach((x) => { x.active = false; });
  RELIC.active = false;
  // Coffre décalé + brume centrée sur la zone du coffre
  const c = mapG2W(def.chest[0], def.chest[1]);
  CHEST.x = c.x; CHEST.z = c.z; CHEST.alt = 2; CHEST.opened = false; CHEST.by = null; CHEST.prog = 0; CHEST.owner = null;
  mapActive.fog = { x: c.x, z: c.z };
  mapMistSeq = buildMapMistSeq(def);
  mist.phase = 0; mist.current = mapMistSeq[0]; mist.from = mapMistSeq[0]; mist.to = mapMistSeq[0]; mist.t = 1; mist.dur = 8; mist.nextShrinkAt = gameTime + MIST_INTERVAL; mist.firstWarned = false;
  // Obstacles : 6 couverts répartis sur la map (au sol et au 1er étage)
  for (let i = 0; i < 3; i++) OBSTACLES[i].length = 0;
  for (let i = 0; i < 6; i++) {
    const alt = i < 4 ? 0 : (def.alts[1] && def.alts[1].length ? 1 : 0);
    for (let t = 0; t < 60; t++) {
      const w = mapSample(alt, 2.2); if (!w) break;
      if (!mapPointFree(alt, w.x, w.z, 2.0, { obsPad: 3.2, portalPad: 4.5, chestPad: 6 })) continue;
      if (dist2d(w.x, w.z, 0, 0) < 4) continue;
      OBSTACLES[alt].push({ x: w.x, z: w.z, r: 1.25, type: 'decor', mapObs: true }); break;
    }
  }
  // Décor 3D + ambiance
  setArenaEnvVisible(false);
  if (chestRingGroup) { chestRingGroup.visible = true; chestRingGroup.position.set(CHEST.x, LEVEL_Y[2] + 0.16, CHEST.z); }
  buildMapWorld(def);
  if (scene.fog) scene.fog.color.setHex(def.fogCol || 0x43265c);
  // Obstacles visibles : un décor croisé à l'emplacement de chaque couvert
  for (let alt = 0; alt < 3; alt++) for (const o of OBSTACLES[alt]) {
    if (!o.mapObs || !mapGroup) continue;
    const file = `assets/v258/decor-cut/decor-${def.theme}-${def.decors[alt % def.decors.length]}.png`;
    const pl = mapDecorPlane(file, 2.4); pl.position.set(o.x, LEVEL_Y[alt], o.z); mapGroup.add(pl);
    if (alt > 0) registerUpperFadeRoot(pl, alt);
  }
}
let matchLevel = 1;
function pickMapKey() {
  if (forcedMapKey) { const k = forcedMapKey; forcedMapKey = null; return MAP_BY_KEY[k] ? k : MAP_DEFS[0].key; }
  const n = currentLevel();
  return (MAP_DEFS[n - 1] || MAP_DEFS[0]).key;
}
function applyMapForMatch() {
  const key = pickMapKey(), def = MAP_BY_KEY[key];
  const lv = (def.index != null ? def.index : 0) + 1;
  matchLevel = lv;
  difficultyLevel = lv; // v259 : la difficulté suit le niveau joué
  applyMapDef(def);
  showMapNameHud(`Niveau ${lv} · ${def.name}`);
}
const AREA_DECOR_NAMES = MAP_DEFS.filter((m) => !m.arene).map((m) => m.theme);

function init() {
  buildEnvironment();
  bindEvents();
  onResize();
  checkOrientation();
  camera.position.set(51, 36, 42); camera.lookAt(0, 7.2, 0); camLook.set(0, 7.2, 0);
  selectedSpell = 'lance';
  showMenu();
  lastFrame = performance.now();
  requestAnimationFrame(frame);
}
init();










