import * as THREE from './vendor/three.module.min.js';

/* =====================================================================
   RUNEFALL ARENA 3D — jeu original de battle royale magique
   1. DONNÉES & RÈGLES
   ===================================================================== */
const TAU = Math.PI * 2;
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const lerp = (a, b, t) => a + (b - a) * t;
const rand = (a = 1, b) => (b === undefined ? Math.random() * a : a + Math.random() * (b - a));
const pick = (arr) => arr[Math.floor(Math.random() * arr.length)];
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
const ALT_XP_MULT = [1, 1.45, 2.0];
const LEVEL_Y = [0, 7.5, 15.5];
const LEVEL_R = [58, 34, 20];
const LEVEL_INNER = [34.6, 20.6, 0];
/* Niveau 12 maximum. Courbe de plus en plus raide après le niveau 5. */
const MAX_LEVEL = 12;
/* Ajustement v146 : seuils 1→2 et 2→3 relevés (100→115, 150→175) pour viser ~50 s au niveau 3 ; les paliers suivants sont inchangés.
   Les bots utilisent la même table via gainXp (gain ×0,62) : leurs niveaux 2 et 3 sont donc eux aussi retardés. */
const XP_TABLE = [0, 115, 175, 165, 250, 420, 560, 660, 760, 900, 1000, 1100];
const xpNeed = (level) => XP_TABLE[Math.min(Math.max(1, level), MAX_LEVEL - 1)];
/* v147 : seul le seuil 1→2 du joueur est abaissé (premier talent avant 1 min en jouant activement).
   Les bots gardent toute la table XP_TABLE : leurs seuils et leur cadence ne changent pas. */
const XP_PLAYER_L2 = 90;
const XP_PLAYER_L3 = 200;
/* Rééquilibrage : le joueur Gravité demande 560 XP (au lieu de 760) pour passer du niveau 8 au niveau 9,
   pour atteindre le niveau 9 aussi souvent que la Lance et Spores. Les bots gardent toute la table XP_TABLE. */
const XP_PLAYER_GRAVITY_L9 = 560;
/* Sixième ajustement : le joueur Lance demande 785 XP (au lieu de 760) pour passer du niveau 8 au niveau 9,
   pour réduire l'écart de victoires avec Spores sur les deux jeux de graines fixes. Les bots gardent 760 XP. */
const XP_PLAYER_LANCE_L9 = 785;
/* Septième ajustement : le joueur Spores demande 85 XP pour le niveau 2 (au lieu de 90) et 805 XP pour passer du niveau 8 au niveau 9 (au lieu de 760),
   pour rendre le niveau 9 homogène entre les sorts sur les deux jeux de graines fixes. Les bots gardent toute la table XP_TABLE. */
const XP_PLAYER_SPORES_L2 = 85;
const XP_PLAYER_SPORES_L9 = 805;
const xpNeedFor = (e, level) => (e && e.isPlayer ? (level === 1 ? (e.spell === 'spores' ? XP_PLAYER_SPORES_L2 : XP_PLAYER_L2) : level === 2 ? XP_PLAYER_L3 : (e.spell === 'gravity' && level === 8 ? XP_PLAYER_GRAVITY_L9 : e.spell === 'spores' && level === 8 ? XP_PLAYER_SPORES_L9 : e.spell === 'lance' && level === 8 ? XP_PLAYER_LANCE_L9 : xpNeed(level))) : xpNeed(level));
/* Bords intérieurs réels des falaises (rayon extérieur de la roche + marge de sécurité du joueur). */
const CLIFF_RMIN = [35.4 + 0.9, 21.5 + 0.9, 0];
const MIST_INTERVAL = 45;
const MIST_SEQ = [58, 50, 43, 37, 32, 28, 23, 17, 11, 6, 2.5, 0];

const ZONES = [
  { name: 'Jardins brisés', tag: 'Altitude 0 · Facile', color: '#6fe3a1', desc: 'Cristaux abondants, arbres, ruines et rochers pour se couvrir.' },
  { name: 'Terrasses runiques', tag: 'Altitude 1 · Moyen', color: '#c0a1ff', desc: 'Pièges runiques au sol, mages adeptes, butin moyen.' },
  { name: 'Sommet d’Aether', tag: 'Altitude 2 · Difficile', color: '#ffc76e', desc: 'Coffre central, pulses de brume, champions et Légende.' }
];

const SPELLS = {
  lance: {
    key: 'lance', name: 'Lance d’Obsidienne', short: 'Lance', glyph: '➤', tag: 'Projectile rapide',
    desc: 'Portée 14 m. 14 dégâts, tir toutes les 0,45 s. Traverse le premier ennemi touché.',
    stats: '14 DMG · 0,45 S · PORTÉE 14 M · PERCE 1 CIBLE', baseDamage: 14, cooldown: 0.45, range: 14,
    accent: 0xc0a8ff, css: '#d9ccff', cloudColor: 0x9a7bff
  },
  spores: {
    key: 'spores', name: 'Brume de Spores', short: 'Spores', glyph: '☁', tag: 'Zone toxique',
    desc: 'Nuage de 4 s : 9 dégâts/s, ralentit de 30 %. Poison empilable jusqu’à 5 fois.',
    stats: '9 DMG/S · 4 S · POISON ×5', baseDps: 9, cooldown: 1.0, range: 13.5,
    accent: 0x7df29a, css: '#a9ffc4', cloudColor: 0x57df82
  },
  gravity: {
    key: 'gravity', name: 'Orbe de Gravité', short: 'Gravité', glyph: '◉', tag: 'Contrôle de zone',
    desc: 'Orbe toutes les 1,25 s : attire les ennemis pendant 1,6 s, puis implose pour 42 dégâts et ralentit de 35 % pendant 1,6 s.',
    stats: '42 DMG · 1,25 S · RALENTIT 35 %', baseDamage: 42, cooldown: 1.25, range: 11.5,
    accent: 0x70d3ff, css: '#b9eaff', cloudColor: 0x6a9bff
  }
};

const TIERS = {
  novice: { label: 'Novice', color: '#59d98f', hex: 0x4fd487, css: '#6fe3a1', inaccuracy: 0.62, aggression: 0.4, speed: 8.3, dashChance: 0.35 },
  adepte: { label: 'Adepte', color: '#58b7ff', hex: 0x4aa9f5, css: '#74c4ff', inaccuracy: 0.42, aggression: 0.62, speed: 8.8, dashChance: 0.5 },
  champion: { label: 'Champion', color: '#b685ff', hex: 0xa976ff, css: '#c6a1ff', inaccuracy: 0.26, aggression: 0.88, speed: 9.2, dashChance: 0.65 },
  legende: { label: 'Légende', color: '#ffb54a', hex: 0xffae45, css: '#ffd08a', inaccuracy: 0.12, aggression: 1.04, speed: 9.6, dashChance: 0.8 }
};

/* Personnalités des bots : prudents, agressifs ou pillards (cristaux et coffre). */
const BOT_PERSONAS = {
  prudent: { label: 'Prudent', prefAdd: 1.4, aggroMul: 0.88, fleeAt: 0.32, reactMul: 1.1, trackMul: 0.9, strafeMul: 0.92, chestAt: 0.55 },
  agressif: { label: 'Agressif', prefAdd: -0.6, aggroMul: 1.14, fleeAt: 0.2, reactMul: 0.86, trackMul: 1.1, strafeMul: 1.18, chestAt: 0.5 },
  pillard: { label: 'Pillard', prefAdd: 0.6, aggroMul: 0.92, fleeAt: 0.25, reactMul: 1.0, trackMul: 0.96, strafeMul: 1.0, chestAt: 0.3 }
};
const BOT_PERSONA_ORDER = ['prudent', 'agressif', 'pillard'];

/* Niveaux de départ abaissés : aucun bot ne peut atteindre le niveau 9 avant 3 minutes (règle d'équilibrage). */
const BOT_ROSTER = [
  { name: 'Milo Brindepousse', tier: 'novice', spell: 'spores', level: 1, alt: 0 },
  { name: 'Nina Clairvent', tier: 'novice', spell: 'lance', level: 1, alt: 0 },
  { name: 'Tao Mousseleine', tier: 'novice', spell: 'gravity', level: 1, alt: 0 },
  { name: 'Lila Petiteflamme', tier: 'novice', spell: 'lance', level: 2, alt: 0 },
  { name: 'Gaspard Rosée-d’Aube', tier: 'novice', spell: 'spores', level: 2, alt: 0 },
  { name: 'Zélie Brins-de-Lune', tier: 'novice', spell: 'gravity', level: 2, alt: 0 },
  { name: 'Oscar Moussegris', tier: 'novice', spell: 'lance', level: 3, alt: 0 },
  { name: 'Bastien Œil-de-Comète', tier: 'adepte', spell: 'gravity', level: 3, alt: 1 },
  { name: 'Maëlle Rune-d’Argent', tier: 'adepte', spell: 'lance', level: 4, alt: 1 },
  { name: 'Sacha Vif-Silex', tier: 'adepte', spell: 'spores', level: 4, alt: 1 },
  { name: 'Inès Brumebleue', tier: 'adepte', spell: 'spores', level: 5, alt: 1 },
  { name: 'Raphaël Cœur-d’Ébène', tier: 'adepte', spell: 'gravity', level: 5, alt: 1 },
  { name: 'Yuna Poussière-d’Étoile', tier: 'adepte', spell: 'lance', level: 6, alt: 1 },
  { name: 'Théa Lame-d’Aurore', tier: 'champion', spell: 'lance', level: 6, alt: 2 },
  { name: 'Kael Orage-de-Jade', tier: 'champion', spell: 'gravity', level: 7, alt: 2 },
  { name: 'Noor Voile-d’Ambre', tier: 'champion', spell: 'spores', level: 7, alt: 2 },
  { name: 'Loup Rouge-Griffe', tier: 'champion', spell: 'lance', level: 8, alt: 2 },
  { name: 'Séléna Éclat-de-Givre', tier: 'champion', spell: 'gravity', level: 8, alt: 2 },
  { name: 'Vesper Couronne-des-Cimes', tier: 'legende', spell: 'spores', level: 8, alt: 2 }
];
/* Niveau de départ de chaque bot (sert au classement et aux tests « aucun niveau 9 avant 3 min »). */
const BOT_LEVEL_GATE_T = 180;

/* Rampes : bas -> haut. Les bots utilisent les portails, le joueur peut utiliser les deux. */
const RAMPS = [
  { id: 'r01s', from: 0, to: 1, bx: 0, bz: 44, tx: 0, tz: 30, w: 6.2, label: 'Rampes des jardins (sud)' },
  { id: 'r01w', from: 0, to: 1, bx: -44, bz: 0, tx: -30, tz: 0, w: 6.2, label: 'Rampes des jardins (ouest)' },
  { id: 'r12n', from: 1, to: 2, bx: 0, bz: -29, tx: 0, tz: -15, w: 5.6, label: 'Rampes des terrasses (nord)' },
  { id: 'r12e', from: 1, to: 2, bx: 29, bz: 0, tx: 15, tz: 0, w: 5.6, label: 'Rampes des terrasses (est)' }
].map((r) => {
  const dx = r.tx - r.bx, dz = r.tz - r.bz, len = Math.hypot(dx, dz);
  return { ...r, dx, dz, len, hx: dx / len, hz: dz / len, y0: LEVEL_Y[r.from], y1: LEVEL_Y[r.to] };
});

const PORTALS = [
  { id: 'p0a', alt: 0, x: 36, z: 28, toAlt: 1, tx: 20, tz: 14, color: 0x62e8ff },
  { id: 'p0b', alt: 0, x: -36, z: -28, toAlt: 1, tx: -20, tz: -14, color: 0x62e8ff },
  { id: 'p1a', alt: 1, x: 25, z: -17, toAlt: 2, tx: 7, tz: -7, color: 0xffcf78 },
  { id: 'p1b', alt: 1, x: -24, z: 17, toAlt: 2, tx: -7, tz: 7, color: 0xffcf78 }
];
const PORTAL_RADIUS = 1.45;
const PORTAL_COOLDOWN = 6.5;

const TRAPS = [
  { x: 12, z: 23 }, { x: -12, z: 23 }, { x: 22, z: 8 }, { x: -22, z: -8 },
  { x: 9, z: -23 }, { x: -9, z: -23 }, { x: 16, z: 27 }, { x: -16, z: 27 }
].map((t, i) => ({ ...t, id: i, r: 2.05, alt: 1, cd: 0 }));

const CHEST = { x: 0, z: 0, alt: 2, r: 1.65, opened: false, by: null, openT: 0 };
const PULSE_PERIOD = 7.5;
/* Départ à 12 m du bord et à 4 m sous le premier rayon de brume (50 m) : jamais collé au bord. */
const PLAYER_START = { x: 0, z: 46 };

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
  let r = Math.random() * 100;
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

/* =====================================================================
   3. PROFIL, COLLECTION, ÉQUIPEMENT & RÉGLAGES (sauvegarde locale)
   ===================================================================== */
const GEAR_RARITIES = [
  { key: 'common', label: 'Commun', mult: 1, color: '#aab5c4', css: 'common', recycle: 8 },
  { key: 'rare', label: 'Rare', mult: 1.35, color: '#58a6ff', css: 'rare', recycle: 18 },
  { key: 'epic', label: 'Épique', mult: 1.8, color: '#b276ff', css: 'epic', recycle: 42 },
  { key: 'legendary', label: 'Légendaire', mult: 2.5, color: '#ff9f3f', css: 'legendary', recycle: 95 },
  { key: 'mythic', label: 'Mythique', mult: 3.2, color: '#ff4d5e', css: 'mythic', recycle: 220 }
];
const GEAR_FAMILIES = {
  obsidian: { key: 'obsidian', label: 'Obsidienne', spell: 'lance', color: 0xb48cff, css: '#c9adff' },
  spores: { key: 'spores', label: 'Spores', spell: 'spores', color: 0x6ff09a, css: '#9dffc0' },
  gravity: { key: 'gravity', label: 'Gravité', spell: 'gravity', color: 0x6fdcff, css: '#8fe2ff' }
};
const ITEM_SLOTS = ['weapon', 'armor', 'hat'];
const SLOT_LABELS = { weapon: 'Arme', armor: 'Armure', hat: 'Chapeau' };
const GEAR_BASE_NAMES = {
  weapon: { obsidian: 'Bâton d’Obsidienne', spores: 'Bâton de Spores', gravity: 'Bâton de Gravité' },
  armor: { obsidian: 'Robe d’Obsidienne', spores: 'Cape de Spores', gravity: 'Cuirasse de Gravité' },
  hat: { obsidian: 'Chapeau d’Obsidienne', spores: 'Capuche de Spores', gravity: 'Diadème de Gravité' }
};
const RARITY_SUFFIX = ['', ' runique', ' éclatant', ' souverain', ' mythique'];
const MYTHIC_EFFECTS = {
  weapon: 'Perce-vent : +10 % de dégâts aux cibles à moins de 8 m.',
  armor: 'Égide : bouclier de 20 points au début du combat, recharge après 8 s sans dégâts.',
  hat: 'Perspicacité : +10 % d’XP gagnée.'
};

/* 6 personnages originaux, débloqués uniquement avec des éclats gagnés en jouant. */
const CHARACTERS = [
  { key: 'pip', name: 'Pip l’Apprenti', rarity: 0, cost: 0, passive: '+6 % d’XP gagnée.', short: 'XP +6 %',
    look: { robe: '#2c8f92', robeDark: '#174855', hat: '#1c6675', accent: '#ffcf70', skin: '#f0d0ae', armor: '#8d8271' } },
  { key: 'mira', name: 'Mira Brumelune', rarity: 1, cost: 240, passive: 'Régénère 0,6 PV/s (soins plafonnés).', short: 'Régén. 0,6 PV/s',
    look: { robe: '#3f62ad', robeDark: '#22335c', hat: '#2a427f', accent: '#a6dcff', skin: '#f3d6b8', armor: '#8ca6d8' } },
  { key: 'goran', name: 'Goran Pierre-vive', rarity: 1, cost: 300, passive: '−8 % de dégâts subis (plafond d’armure).', short: 'Armure +8 %',
    look: { robe: '#6d7c4b', robeDark: '#3c4528', hat: '#4c5933', accent: '#c9e27a', skin: '#e2bd96', armor: '#a09472' } },
  { key: 'seveNoire', name: 'Sève Noire', rarity: 2, cost: 320, passive: '+12 % de dégâts de poison et de brume.', short: 'Brume +12 %',
    look: { robe: '#32462d', robeDark: '#1a2818', hat: '#1e2d1b', accent: '#b8ff6e', skin: '#d9c7b0', armor: '#5d6e4c' } },
  { key: 'kael', name: 'Kael de Gravité', rarity: 2, cost: 460, passive: '−10 % de recharge des sorts et du dash (plafond de concentration).', short: 'Recharge −10 %',
    look: { robe: '#4a3d85', robeDark: '#281f4f', hat: '#2d2459', accent: '#9fd8ff', skin: '#dcc3a8', armor: '#8a7ec0' } },
  { key: 'reine', name: 'Reine d’Obsidienne', rarity: 3, cost: 700, passive: '+15 % de dégâts des ultimes.', short: 'Ultimes +15 %',
    look: { robe: '#3d2437', robeDark: '#21121d', hat: '#25141f', accent: '#ffb46b', skin: '#f0d6bd', armor: '#d7a34e' } }
];
const CHAR_MAP = Object.fromEntries(CHARACTERS.map((c) => [c.key, c]));
const DEFAULT_SETTINGS = { sens: 1, invertY: false, fov: 78, shake: true, bob: true, aimAssist: 0.35, quality: 'auto', volume: 0.6, mute: false };
const SAVE_KEY = 'runefall.profile.v1';

function newItem(slot, family, rarity, id) {
  return { id: id || 'it' + Date.now().toString(36) + (itemSeq++).toString(36) + Math.floor(Math.random() * 1296).toString(36), slot, family, rarity: clamp(rarity | 0, 0, 4) };
}
let itemSeq = 1;
function starterItems() {
  return [newItem('weapon', 'obsidian', 0, 'start-w'), newItem('armor', 'obsidian', 0, 'start-a'), newItem('hat', 'obsidian', 0, 'start-h')];
}
const DEFAULT_PROFILE = {
  version: 2, tutorialDone: false, selectedSpell: 'lance', selectedCharacter: 'pip', shards: 0, characters: ['pip'],
  inventory: [], equipped: { weapon: null, armor: null, hat: null },
  records: { games: 0, wins: 0, kills: 0, bestLevel: 1, bestTime: 0, bestRank: 20 },
  settings: { ...DEFAULT_SETTINGS }
};
function defaultProfile() {
  const p = structuredClone(DEFAULT_PROFILE);
  p.inventory = starterItems();
  p.equipped = { weapon: 'start-w', armor: 'start-a', hat: 'start-h' };
  return p;
}
let profile = loadProfile();
function loadProfile() {
  let raw = null;
  try { raw = localStorage.getItem(SAVE_KEY); } catch { raw = null; }
  if (!raw) return defaultProfile();
  try {
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) return defaultProfile();
    const def = defaultProfile();
    const p = { ...def, ...parsed, version: 2 };
    p.settings = { ...DEFAULT_SETTINGS, ...(parsed.settings && typeof parsed.settings === 'object' ? parsed.settings : {}) };
    p.settings.sens = clamp(Number(p.settings.sens) || 1, 0.3, 2.5);
    p.settings.fov = clamp(Number(p.settings.fov) || 78, 70, 90);
    p.settings.aimAssist = clamp(Number(p.settings.aimAssist), 0, 1);
    if (!Number.isFinite(p.settings.aimAssist)) p.settings.aimAssist = 0.35;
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
    p.shards = Math.max(0, Math.floor(Number(p.shards) || 0));
    p.characters = Array.isArray(parsed.characters) ? parsed.characters.filter((k) => CHAR_MAP[k]) : ['pip'];
    if (!p.characters.includes('pip')) p.characters.unshift('pip');
    if (!p.characters.includes(p.selectedCharacter)) p.selectedCharacter = 'pip';
    const inv = Array.isArray(parsed.inventory) ? parsed.inventory : [];
    p.inventory = inv.filter((it) => it && typeof it.id === 'string' && ITEM_SLOTS.includes(it.slot) && GEAR_FAMILIES[it.family] && Number.isInteger(it.rarity) && it.rarity >= 0 && it.rarity <= 4)
      .map((it) => ({ id: it.id, slot: it.slot, family: it.family, rarity: it.rarity }));
    const seen = new Set(); p.inventory = p.inventory.filter((it) => !seen.has(it.id) && seen.add(it.id));
    if (!p.inventory.length) p.inventory = def.inventory;
    p.equipped = { weapon: null, armor: null, hat: null };
    const savedEq = parsed.equipped && typeof parsed.equipped === 'object' ? parsed.equipped : {};
    for (const slot of ITEM_SLOTS) {
      const it = p.inventory.find((x) => x.id === savedEq[slot] && x.slot === slot);
      if (it) p.equipped[slot] = it.id;
      else { const any = p.inventory.find((x) => x.slot === slot); if (any) p.equipped[slot] = any.id; }
    }
    return p;
  } catch { return defaultProfile(); }
}
function saveProfile() {
  try { localStorage.setItem(SAVE_KEY, JSON.stringify(profile)); } catch { /* stockage indisponible */ }
}

/* ---------- Équipement : statistiques, noms, inventaire ---------- */
function itemById(id) { return profile.inventory.find((it) => it.id === id) || null; }
function itemName(it) { return GEAR_BASE_NAMES[it.slot][it.family] + RARITY_SUFFIX[it.rarity]; }
function itemStats(it) {
  const m = GEAR_RARITIES[it.rarity].mult;
  if (it.slot === 'weapon') return { dmg: 6 * m, focus: 1.5 * m };
  if (it.slot === 'armor') return { armor: 2.2 * m, hp: 3.5 * m };
  return { xp: 2.5 * m + (it.rarity === 4 ? 10 : 0), crit: 1.5 * m };
}
const fmtPct = (v) => (Math.round(v * 10) / 10).toString().replace('.', ',') + ' %';
function itemStatLines(it) {
  const st = itemStats(it), out = [];
  const fam = GEAR_FAMILIES[it.family];
  if (it.slot === 'weapon') {
    out.push({ key: 'dmg:' + fam.spell, label: `Dégâts ${fam.label}`, text: '+' + fmtPct(st.dmg) });
    out.push({ key: 'focus', label: 'Recharge des sorts', text: '−' + fmtPct(st.focus) });
  } else if (it.slot === 'armor') {
    out.push({ key: 'armor', label: 'Réduction des dégâts', text: '+' + fmtPct(st.armor) });
    out.push({ key: 'hp', label: 'PV max', text: '+' + fmtPct(st.hp) });
  } else {
    out.push({ key: 'xp', label: 'XP gagnée', text: '+' + fmtPct(st.xp) });
    out.push({ key: 'crit', label: 'Chance de critique', text: '+' + fmtPct(st.crit) });
  }
  return out;
}
function isEquipped(it) { return profile.equipped[it.slot] === it.id; }
function equippedItems() { return ITEM_SLOTS.map((s) => itemById(profile.equipped[s])); }
function computeGearBonuses() {
  const gb = { dmgBySpell: { lance: 0, spores: 0, gravity: 0 }, focusPct: 0, armorPct: 0, hpPct: 0, xpPct: 0, critPct: 0, shieldCap: 0, mythicWeapon: false, setFamily: null, setPieces: 0 };
  const famCount = {};
  for (const it of equippedItems()) {
    if (!it) continue;
    const st = itemStats(it), fam = GEAR_FAMILIES[it.family];
    famCount[it.family] = (famCount[it.family] || 0) + 1;
    if (it.slot === 'weapon') { gb.dmgBySpell[fam.spell] += st.dmg; gb.focusPct += st.focus; if (it.rarity === 4) gb.mythicWeapon = true; }
    else if (it.slot === 'armor') { gb.armorPct += st.armor; gb.hpPct += st.hp; if (it.rarity === 4) gb.shieldCap = 20; }
    else { gb.xpPct += st.xp; gb.critPct += st.crit; }
  }
  for (const famKey in famCount) if (famCount[famKey] >= 2) { gb.setFamily = famKey; gb.setPieces = famCount[famKey]; gb.dmgBySpell[GEAR_FAMILIES[famKey].spell] += 4; gb.armorPct += 2; }
  for (const k in gb.dmgBySpell) gb.dmgBySpell[k] = Math.min(0.30, gb.dmgBySpell[k] / 100);
  gb.focusPct = Math.min(0.20, gb.focusPct / 100); gb.armorPct = Math.min(0.20, gb.armorPct / 100); gb.hpPct = Math.min(0.20, gb.hpPct / 100);
  gb.xpPct = Math.min(0.25, gb.xpPct / 100); gb.critPct = Math.min(0.20, gb.critPct / 100);
  return gb;
}
function playerCharacterKey() { return profile.characters.includes(profile.selectedCharacter) ? profile.selectedCharacter : 'pip'; }
function familyForSpell(spell) { return spell === 'lance' ? 'obsidian' : spell === 'spores' ? 'spores' : 'gravity'; }
function equipItem(id) {
  const it = itemById(id); if (!it) return false;
  profile.equipped[it.slot] = it.id; saveProfile(); return true;
}
function recycleValue(it) { return GEAR_RARITIES[it.rarity].recycle; }
function recycleItem(id) {
  const it = itemById(id); if (!it || isEquipped(it)) return 0;
  const v = recycleValue(it); profile.shards += v; profile.inventory = profile.inventory.filter((x) => x.id !== it.id); saveProfile(); return v;
}
function unlockCharacter(key) {
  const c = CHAR_MAP[key]; if (!c || profile.characters.includes(key) || profile.shards < c.cost) return false;
  profile.shards -= c.cost; profile.characters.push(key); profile.selectedCharacter = key; saveProfile(); return true;
}
function selectCharacter(key) { if (!profile.characters.includes(key)) return false; profile.selectedCharacter = key; saveProfile(); return true; }
const LOOT_TABLES = [[[0, 70], [1, 30]], [[1, 65], [2, 35]], [[2, 72], [3, 28]]];
const CHEST_TABLE = [[2, 62], [3, 31], [4, 7]];
function rollTable(table) { let r = Math.random() * 100; for (const [rar, w] of table) { if (r < w) return rar; r -= w; } return table[0][0]; }
function rollGearItem(alt, table) {
  const slot = pick(ITEM_SLOTS);
  const ownFamily = familyForSpell(selectedSpell);
  const family = Math.random() < 0.45 ? ownFamily : pick(Object.keys(GEAR_FAMILIES));
  const rarity = rollTable(table || LOOT_TABLES[clamp(alt, 0, 2)]);
  const it = newItem(slot, family, rarity); profile.inventory.push(it); saveProfile(); return it;
}
function resetProfile() {
  profile = defaultProfile();
  try { localStorage.removeItem(SAVE_KEY); } catch { /* ignore */ }
  saveProfile();
}

/* Couleur d'équipement d'un bot selon son tier (visible de loin : gris, bleu, violet, orange, rouge). */
const TIER_GEAR_RARITY = { novice: 0, adepte: 1, champion: 2, legende: 3 };

/* Sciences des dégâts du joueur : équipement + personnage, toujours plafonnées. */
function playerFocusOf(e) { return e.isPlayer ? clamp(e.b.focusPct + (e.gearDef?.focusPct || 0) + (e.charKey === 'kael' ? 0.10 : 0), 0, FOCUS_CAP) : clamp(e.b.focusPct, 0, FOCUS_CAP); }
function playerArmorOf(e) { return e.isPlayer ? clamp(e.b.armor + (e.gearDef?.armorPct || 0) + (e.charKey === 'goran' ? 0.08 : 0), 0, ARMOR_CAP) : clamp(e.b.armor, 0, ARMOR_CAP); }
function playerCritOf(e) { return e.isPlayer ? clamp(e.b.crit + (e.gearDef?.critPct || 0), 0, CRIT_CHANCE_CAP) : clamp(e.b.crit, 0, CRIT_CHANCE_CAP); }
function playerRegenOf(e) { return e.b.regen + (e.isPlayer ? (e.charKey === 'mira' ? 0.6 : 0) : 0); }
const ULT_KINDS = new Set(['rain', 'voidbeam', 'ultimate', 'nova', 'aether', 'epidemic', 'toxiccloud']);
const POISON_KINDS = new Set(['cloud', 'poison', 'mushroom', 'epidemic', 'toxiccloud']);
function damageMultFor(caster, kind) {
  if (!caster) return 1;
  let m = 1;
  if (caster.isPlayer) {
    const g = caster.gearDef;
    if (g) {
      m += g.dmgBySpell[caster.spell] || 0;
      if (g.mythicWeapon && caster._lastHitDist != null && caster._lastHitDist < 8) m += 0.10;
    }
    if (caster.charKey === 'seveNoire' && POISON_KINDS.has(kind)) m += 0.12;
    if (caster.charKey === 'reine' && ULT_KINDS.has(kind)) m += 0.15;
  }
  return m;
}

const MAGE_SKINS = {
  initie: { name: 'Initié', robe: 0x218b8e, accent: 0xffcf70, dark: 0x123b4b, skin: 0xf0d0ae, hat: 0x17636f, staff: 0x7b5536, halo: 0x7cf3ff }
};

/* =====================================================================
   4. DOM, RENDU 3D & MATÉRIAUX
   ===================================================================== */
const $ = (id) => document.getElementById(id);
const dom = {
  canvas: $('game-canvas'), hud: $('hud'), menu: $('menu'), pause: $('pause'), levelup: $('levelup'), result: $('result'),
  spellGrid: $('spell-grid'), btnCombat: $('btn-combat'), btnResume: $('btn-resume'), btnQuit: $('btn-quit'),
  btnReplay: $('btn-replay'), btnMenu: $('btn-menu'), btnPause: $('btn-pause'),
  hudLevel: $('hud-level'), hudHpText: $('hud-hp-text'), hudHpFill: $('hud-hp-fill'), hudShieldFill: $('hud-shield-fill'), hpBar: document.querySelector('.hp-bar'),
  hudXpText: $('hud-xp-text'), hudXpFill: $('hud-xp-fill'), hudZone: $('hud-zone'), hudAltTag: $('hud-alt-tag'),
  hudTime: $('hud-time'), hudAlive: $('hud-alive'), hudKills: $('hud-kills'), hudMist: $('hud-mist'), hudMistRadius: $('hud-mist-radius'),
  hudSpellMini: $('hud-spell-mini'), mistLine: document.querySelector('.mist-line'), minimap: $('minimap'), altChips: [...document.querySelectorAll('.alt-chip')],
  dashIndicator: $('dash-indicator'), dashRingFill: $('dash-ring-fill'), dashText: $('dash-text'),
  joystick: $('joystick'), joystickKnob: $('joystick-knob'), btnFire: $('btn-fire'), btnDash: $('btn-dash'), touchDashCd: $('touch-dash-cd'),
  reticle: $('reticle'), nameplates: $('nameplates'), toasts: $('toasts'), vignette: $('vignette'), mistEdge: $('mist-edge'), pulseAlert: $('pulse-alert'),
  talentLevel: $('talent-level'), talentCards: $('talent-cards'), talentQueue: $('talent-queue'), talentTitle: $('talent-title'), talentSub: $('talent-sub'),
  ultLine: $('ult-line'), ultIco: $('ult-ico'), ultName: $('ult-name'), ultStatus: $('ult-status'), screenFlash: $('screen-flash'),
  treePanel: document.querySelector('.tree-panel'), treeSpellName: $('tree-spell-name'), treeLevel: $('tree-level'), treeBranches: $('tree-branches'), treeUltimates: $('tree-ultimates'), treeBonuses: $('tree-bonuses'),
  resultKicker: $('result-kicker'), resultTitle: $('result-title'), resultSubtitle: $('result-subtitle'), resultRank: $('result-rank'), resultKills: $('result-kills'), resultLevel: $('result-level'), resultTime: $('result-time'), resultBuild: $('result-build'), resultCrest: $('result-crest'), resultModal: document.querySelector('.result-modal'),
  resultShards: $('result-shards'), resultLoot: $('result-loot'),
  compass: $('compass'), hitmarker: $('hitmarker'), dmgArcs: $('dmg-arcs'), killfeed: $('killfeed'), lockHint: $('lock-hint'), rotateDevice: $('rotate-device'),
  zoneToast: $('zone-toast'), btnFullscreen: $('btn-fullscreen'), btnMenuFullscreen: $('btn-menu-fullscreen'), menuFullscreenLabel: $('menu-fullscreen-label'),
  crystalMarker: $('crystal-marker'), crystalMarkerArrow: $('crystal-marker-arrow'), crystalMarkerText: $('crystal-marker-text'), crystalMarkerAlt: $('crystal-marker-alt'),
  safeMarker: $('safe-marker'), safeMarkerArrow: $('safe-marker-arrow'), safeMarkerText: $('safe-marker-text'),
  dmgNumbers: $('dmg-numbers'), damageFlash: $('damage-flash'), mistAlert: $('mist-alert'), mistAlertText: $('mist-alert-text'), hudLastDmg: $('hud-last-dmg'),
  btnJump: $('btn-jump'), btnCollection: $('btn-collection'), btnInventory: $('btn-inventory'), btnSettings: $('btn-settings'), btnTutorial: $('btn-tutorial'),
  tutoBox: $('tuto-box'), tutoTitle: $('tuto-title'), tutoText: $('tuto-text'), tutoStep: $('tuto-step'), tutoDots: $('tuto-dots'), btnTutoSkip: $('btn-tuto-skip'),
  tutoGuide: $('tuto-guide'), tutoGuideArrow: $('tuto-guide-arrow'), tutoGuideText: $('tuto-guide-text'), btnTutoNext: $('btn-tuto-next'),
  setVolume: $('set-volume'), setMute: $('set-mute'), valVolume: $('val-volume'), resultShardsDetail: $('result-shards-detail'),
  btnCollectionClose: $('btn-collection-close'), btnInventoryClose: $('btn-inventory-close'), btnSettingsClose: $('btn-settings-close'),
  menuHeroStage: $('menu-hero-stage'), menuCharName: $('menu-char-name'), menuCharPassive: $('menu-char-passive'), menuShards: $('menu-shards'), menuRecord: $('menu-record'), menuGearSummary: $('menu-gear-summary'), menuCollectionCount: $('menu-collection-count'), menuInventoryCount: $('menu-inventory-count'),
  collection: $('collection'), collectionStage: $('collection-stage'), collectionCharName: $('collection-char-name'), collectionCharRarity: $('collection-char-rarity'), collectionCharPassive: $('collection-char-passive'), collectionCharGear: $('collection-char-gear'), collectionGrid: $('collection-grid'), collectionShards: $('collection-shards'),
  inventory: $('inventory'), invEquipped: $('inv-equipped'), invTabs: $('inv-tabs'), invList: $('inv-list'), invCompare: $('inv-compare'), inventoryShards: $('inventory-shards'),
  settings: $('settings'), setSens: $('set-sens'), setFov: $('set-fov'), setAssist: $('set-assist'), setInvert: $('set-invert'), setShake: $('set-shake'), setBob: $('set-bob'), setQuality: $('set-quality-select'), valSens: $('val-sens'), valFov: $('val-fov'), valAssist: $('val-assist'), btnResetSave: $('btn-reset-save'),
  confirmModal: $('confirm-modal'), confirmKicker: $('confirm-kicker'), confirmTitle: $('confirm-title'), confirmText: $('confirm-text'), confirmYes: $('confirm-yes'), confirmNo: $('confirm-no')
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
      if (!noiseBuf) { noiseBuf = c.createBuffer(1, Math.floor(c.sampleRate * 0.5), c.sampleRate); const d = noiseBuf.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; }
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
    lance: () => { tone(880, 0.12, { type: 'sawtooth', to: 320, vol: 0.16 }); noise(0.08, { freq: 2600, to: 900, vol: 0.1 }); },
    spores: () => { noise(0.3, { freq: 520, to: 240, vol: 0.2, q: 0.8 }); tone(190, 0.26, { type: 'sine', to: 120, vol: 0.14 }); },
    gravity: () => { tone(170, 0.34, { type: 'sine', to: 420, vol: 0.2 }); tone(340, 0.3, { type: 'triangle', to: 680, vol: 0.08, delay: 0.04 }); },
    hit: () => { tone(1250, 0.05, { type: 'square', vol: 0.09 }); noise(0.04, { freq: 3200, vol: 0.08 }); },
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
    hurt: () => { tone(160, 0.12, { type: 'square', to: 90, vol: 0.12 }); }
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
    try { fn(); } catch { /* audio indisponible */ }
    curPan = 0;
  }
  return { play, unlock, isUnlocked: () => unlocked };
})();
function sfx(name, opts) { Sfx.play(name, opts); }
// Son d'un bot/allié proche : volume selon la distance, panoramique simple gauche/droite (indication de direction).
function sfxAt(name, x, z, alt, baseVol = 0.6) {
  if (!player || !player.alive || player.alt !== alt) return;
  const dx = x - player.x, dz = z - player.z, d = Math.hypot(dx, dz);
  if (d > 26) return;
  const att = clamp(1 - d / 26, 0, 1);
  const pan = (-dx * Math.cos(camState.yaw) + dz * Math.sin(camState.yaw)) / (d || 1);
  Sfx.play(name, { volMul: att * baseVol, pan: pan * 0.8, minGap: 75 });
}

/* =====================================================================
   DIDACTICIEL EN JEU (première partie ou rejoué depuis le menu)
   ===================================================================== */
const TUTORIAL_STEPS = [
  { id: 'move', title: 'Se déplacer',
    pc: 'Déplacez-vous avec ZQSD, WASD ou les flèches. Avancez de quelques pas.',
    touch: 'Poussez le joystick à gauche pour marcher. Avancez de quelques pas.' },
  { id: 'look', title: 'Regarder et viser',
    pc: 'Bougez la souris pour regarder autour de vous. Si la souris n\'est pas capturée, cliquez une fois dans l\'arène.',
    touch: 'Glissez un doigt sur la moitié droite de l\'écran pour regarder autour de vous.' },
  { id: 'fire', title: 'Lancer votre sort',
    pc: 'Suivez la flèche et visez un mannequin d\'entraînement. Maintenez le clic gauche pour tirer : un clic bref suffit aussi.',
    touch: 'Suivez la flèche et visez un mannequin d\'entraînement. Maintenez le bouton TIR : un appui bref suffit aussi.' },
  { id: 'hit', title: 'Toucher une cible',
    pc: 'Touchez un mannequin avec votre sort. Ils ne bougent pas et ne vous attaquent pas : prenez le temps de viser.',
    touch: 'Glissez pour viser un mannequin, puis appuyez sur TIR. Ils ne bougent pas et ne vous attaquent pas.' },
  { id: 'dash', title: 'Esquiver',
    pc: 'Appuyez sur Maj pour faire un dash rapide. Vous pouvez aussi sauter avec Espace.',
    touch: 'Appuyez sur DASH pour esquiver, ou sur SAUT pour sauter.' },
  { id: 'crystal', title: 'Ramasser un cristal',
    pc: 'Les cristaux bleus donnent de l\'expérience (XP). Passez sur un cristal devant vous pour le ramasser.',
    touch: 'Les cristaux bleus donnent de l\'expérience (XP). Passez sur un cristal devant vous pour le ramasser.' },
  { id: 'talent', title: 'Monter de niveau',
    pc: 'Ramassez un 2e cristal pour atteindre le niveau 2 (100 XP). Choisissez ensuite une carte de talent : clic ou touche 1, 2 ou 3.',
    touch: 'Ramassez un 2e cristal pour atteindre le niveau 2 (100 XP). Choisissez ensuite une carte de talent en la touchant.' },
  { id: 'climb', title: 'Monter à l\'altitude 1',
    pc: 'L\'arène a 3 altitudes (0, 1 et 2). Suivez la flèche : montez sur la rampe lumineuse devant vous jusqu\'en haut. Les portails bleus et les rampes mènent à l\'altitude supérieure.',
    touch: 'L\'arène a 3 altitudes (0, 1 et 2). Suivez la flèche : avancez sur la rampe lumineuse devant vous jusqu\'en haut. Les portails bleus et les rampes mènent à l\'altitude supérieure.' },
  { id: 'climb2', title: 'Monter à l\'altitude 2',
    pc: 'Suivez la flèche jusqu\'à la rampe ou au portail qui mène à l\'altitude 2 (Sommet d\'Aether). Évitez les cercles rouges au sol : ce sont des pièges.',
    touch: 'Suivez la flèche jusqu\'à la rampe ou au portail qui mène à l\'altitude 2 (Sommet d\'Aether). Évitez les cercles rouges au sol : ce sont des pièges.' },
  { id: 'chest', title: 'Ouvrir le coffre d\'Aether',
    pc: 'Suivez la flèche jusqu\'au coffre, au centre du Sommet. Approchez-vous pour l\'ouvrir : il donne un niveau, de la vie et un objet rare.',
    touch: 'Suivez la flèche jusqu\'au coffre, au centre du Sommet. Approchez-vous pour l\'ouvrir : il donne un niveau, de la vie et un objet rare.' },
  { id: 'briefing', title: 'Prêt à jouer !',
    pc: 'Le but : rester le dernier survivant. La brume violette se referme : restez dans le cercle clair. À partir de maintenant, les autres mages vous attaquent. Ramassez des cristaux, choisissez des talents et ouvrez le coffre pour gagner. Bonne chance !',
    touch: 'Le but : rester le dernier survivant. La brume violette se referme : restez dans le cercle clair. À partir de maintenant, les autres mages vous attaquent. Ramassez des cristaux, choisissez des talents et ouvrez le coffre pour gagner. Bonne chance !' }
];
const TUT_CLIMB_STEP = TUTORIAL_STEPS.findIndex((s) => s.id === 'climb');
const tut = { active: false, step: 0, flags: {}, x0: 0, z0: 0, lookAcc: 0, force: false, crystalsSpawned: false, casts: 0, hitArmedCast: 0 };
const _tutGuide = { key: '' };
const tutorialBlocksClimb = () => tut.active && tut.step < TUT_CLIMB_STEP;
function startTutorial(force) {
  tut.active = !!force || !profile.tutorialDone;
  tut.step = 0; tut.flags = {}; tut.lookAcc = 0; tut.force = false; tut.crystalsSpawned = false; tut.casts = 0; tut.hitArmedCast = 0;
  if (player) { tut.x0 = player.x; tut.z0 = player.z; }
  updateTutorialUI();
}
function enterTutorialStep(id) {
  if (!tut.active) return;
  if (id === 'hit') tut.hitArmedCast = tut.casts;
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
    startGame(selectedSpell);
    showToast(skipped ? 'Didacticiel passé : à vous de jouer !' : 'Didacticiel terminé ! Bonne chance dans l\'arène.', skipped ? '' : 'good');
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
  if (dom.btnJump) dom.btnJump.classList.toggle('tuto-glow', stepId === 'dash');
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
  if (step.id === 'fire' || step.id === 'hit') {
    let bd = Infinity;
    for (const b of bots) {
      if (!b.alive || !b._dummy || b.alt !== player.alt) continue;
      const d = dist2d(player.x, player.z, b.x, b.z);
      if (d < bd) { bd = d; target = b; label = `Mannequin · ${Math.max(1, Math.round(d))} m`; }
    }
  } else if (step.id === 'crystal' || step.id === 'talent') {
    if (step.id === 'crystal' || player.level < 2) {
      let best = null, bestScore = Infinity, bestD = 0;
      for (const p of pickups) {
        if (p.alt !== player.alt) continue;
        const d = dist2d(player.x, player.z, p.x, p.z);
        const score = d - (p._tutorial ? 100 : 0);
        if (score < bestScore) { bestScore = score; best = p; bestD = d; }
      }
      if (best) { target = best; label = `Cristal · ${Math.max(1, Math.round(bestD))} m`; }
    }
  } else if (step.id === 'climb' || step.id === 'climb2' || step.id === 'chest') {
    if (player.alt >= 2) {
      target = { x: CHEST.x, z: CHEST.z };
      label = `Coffre d'Aether · ${Math.max(1, Math.round(dist2d(player.x, player.z, CHEST.x, CHEST.z)))} m`;
    } else {
      target = nearestUpRoute(player.alt, player.x, player.z);
      if (target) label = `${target.label} · ${Math.max(1, Math.round(dist2d(player.x, player.z, target.x, target.z)))} m`;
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
    if (spots.length >= 3) break;
    const a = camState.yaw + off;
    const x = player.x + Math.sin(a) * dist, z = player.z + Math.cos(a) * dist;
    const pt = clampToWalkablePoint(player.alt, x, z, 0.4);
    if (pointBlockedForPickup(player.alt, pt.x, pt.z, 0)) continue;
    if (bots.some((b) => b._dummy && b.alive && b.alt === player.alt && dist2d(b.x, b.z, pt.x, pt.z) < 2.6)) continue;
    spots.push(pushOutObstacles(player.alt, pt.x, pt.z, 1.0));
  }
  while (spots.length < 3) spots.push({ x: player.x, z: player.z });
  for (const s of spots) { const pk = spawnPickup(player.alt, s.x, s.z, 55, { size: 1.18 }); pk._tutorial = true; }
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
renderer.toneMappingExposure = 1.16;
renderer.shadowMap.enabled = !MOBILE_Q;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;

const scene = new THREE.Scene();
scene.fog = new THREE.FogExp2(0x081722, 0.0058);
const camera = new THREE.PerspectiveCamera(46, 1, 0.16, 260);

// Ciel : dégradé procédural + étoiles (aucune image externe)
(function buildSky() {
  const c = document.createElement('canvas'); c.width = 32; c.height = 512;
  const g = c.getContext('2d');
  const grad = g.createLinearGradient(0, 0, 0, 512);
  grad.addColorStop(0, '#030914'); grad.addColorStop(0.42, '#0a2135'); grad.addColorStop(0.68, '#16405a'); grad.addColorStop(1, '#07141f');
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
const hemi = new THREE.HemisphereLight(0xa8dcf5, 0x26213e, 1.45);
scene.add(hemi);
const sun = new THREE.DirectionalLight(0xffe8c8, 2.35);
sun.position.set(38, 58, 26);
sun.target.position.set(0, 6, 0);
scene.add(sun, sun.target);
// Ombres configurées même en basse qualité pour pouvoir basculer la qualité sans recharger la page.
sun.castShadow = !MOBILE_Q;
sun.shadow.mapSize.set(2048, 2048);
sun.shadow.camera.left = -68; sun.shadow.camera.right = 68; sun.shadow.camera.top = 68; sun.shadow.camera.bottom = -68;
sun.shadow.camera.near = 1; sun.shadow.camera.far = 150;
sun.shadow.bias = -0.0008;
const rimLight = new THREE.DirectionalLight(0x7b9cff, 0.75);
rimLight.position.set(-42, 26, -36);
scene.add(rimLight);

// Groupes de scène
const envGroup = new THREE.Group();
const staticEnvGroup = new THREE.Group(); // décor fixe fusionné au démarrage (moins d'appels de rendu)
const pickupsGroup = new THREE.Group();
const actorsGroup = new THREE.Group();
const projectilesGroup = new THREE.Group();
const cloudsGroup = new THREE.Group();
const orbsGroup = new THREE.Group();
const fxGroup = new THREE.Group();
const mushroomsGroup = new THREE.Group();
const satellitesGroup = new THREE.Group();
scene.add(envGroup, pickupsGroup, actorsGroup, projectilesGroup, cloudsGroup, orbsGroup, fxGroup, mushroomsGroup, satellitesGroup);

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
    if (o.geometry && !SHARED_RES.has(o.geometry)) geos.add(o.geometry);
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
let chestGroup = null, chestLid = null, chestBeam = null, chestGlow = null;
let fogWall = null, fogPoints = null;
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

function buildIslandTiers() {
  const rockDeep = mat(0x272b42), rock = mat(0x3d4160), rockLight = mat(0x565b7e);
  // Niveau 0 — anneau extérieur herbeux
  const base0 = addMesh(staticEnvGroup, new THREE.CylinderGeometry(58, 43, 5, 20, 1), rock, 0, -2.5, 0);
  base0.receiveShadow = true;
  addMesh(staticEnvGroup, new THREE.ConeGeometry(43, 22, 14, 1), rockDeep, 0, -16, 0).rotation.x = Math.PI;
  const ring0 = addMesh(staticEnvGroup, new THREE.RingGeometry(LEVEL_INNER[0], 58, 56, 1), mat(0x2f906d), 0, 0.02, 0);
  ring0.rotation.x = -Math.PI / 2;
  const rim0 = addMesh(staticEnvGroup, new THREE.TorusGeometry(57.55, 0.55, 5, 56), mat(0x4c8d73), 0, 0.12, 0); rim0.rotation.x = Math.PI / 2;
  // Falaises & terrasse Niveau 1 — Terrasses runiques (violet)
  addMesh(staticEnvGroup, new THREE.CylinderGeometry(34, 35.4, 7.5, 22, 1, true), mat(0x473f72), 0, 3.75, 0);
  const ring1 = addMesh(staticEnvGroup, new THREE.RingGeometry(LEVEL_INNER[1], 34, 44, 1), mat(0x5c4c95), 0, 7.52, 0); ring1.rotation.x = -Math.PI / 2;
  const rim1 = addMesh(staticEnvGroup, new THREE.TorusGeometry(33.82, 0.42, 5, 44), mat(0xa88fe8), 0, 7.62, 0); rim1.rotation.x = Math.PI / 2;
  const rim1b = addMesh(staticEnvGroup, new THREE.TorusGeometry(20.7, 0.34, 5, 36), mat(0xc7b3ff), 0, 7.64, 0); rim1b.rotation.x = Math.PI / 2;
  // Falaises & plateau Niveau 2 — Sommet d'Aether (doré)
  addMesh(staticEnvGroup, new THREE.CylinderGeometry(20, 21.5, 8, 20, 1, true), mat(0x7a5a2a), 0, 11.5, 0);
  const top2 = addMesh(staticEnvGroup, new THREE.CircleGeometry(20, 40), mat(0xb5873d), 0, 15.52, 0); top2.rotation.x = -Math.PI / 2;
  const rim2 = addMesh(staticEnvGroup, new THREE.TorusGeometry(19.82, 0.4, 5, 36), mat(0xffc66b), 0, 15.66, 0); rim2.rotation.x = Math.PI / 2;
  addMesh(staticEnvGroup, new THREE.CylinderGeometry(3.3, 3.7, 0.25, 18), mat(0xd9ad5b), 0, 15.6, 0);
  // Anneaux runiques lumineux au sol
  const runeMat0 = basic(0x7de6c6, { transparent: true, opacity: 0.2, depthWrite: false, side: THREE.DoubleSide });
  const runeMat1 = basic(0xd6bdff, { transparent: true, opacity: 0.26, depthWrite: false, side: THREE.DoubleSide });
  const runeMat2 = basic(0xfff0c4, { transparent: true, opacity: 0.42, depthWrite: false, side: THREE.DoubleSide });
  const rr = (inner, outer, y, m) => { const r = addMesh(staticEnvGroup, new THREE.RingGeometry(inner, outer, 64, 1), m, 0, y, 0); r.rotation.x = -Math.PI / 2; r.castShadow = false; r.receiveShadow = false; return r; };
  rr(51.9, 52.15, 0.04, runeMat0); rr(45.2, 45.36, 0.04, runeMat0); rr(38.2, 38.36, 0.04, runeMat0);
  rr(28.7, 28.95, 7.545, runeMat1); rr(23.4, 23.58, 7.545, runeMat1);
  rr(16.2, 16.5, 15.55, runeMat2); rr(9.8, 9.98, 15.55, runeMat2); rr(5.0, 5.14, 15.55, runeMat2);
  // Petits blocs de roche décoratifs le long des falaises
  const drng = mulberry32(4411);
  for (let i = 0; i < 26; i++) {
    const a = drng() * TAU, onL1 = i % 2 === 0;
    const r = onL1 ? 34.3 + drng() * 0.8 : 57.4 + drng() * 1.2;
    const y = onL1 ? 3.2 + drng() * 3.4 : -1.8 + drng() * 1.6;
    const rockM = addMesh(staticEnvGroup, new THREE.DodecahedronGeometry(0.7 + drng() * 0.9, 0), i % 3 ? rock : rockLight, Math.cos(a) * r, y, Math.sin(a) * r, 1, 0.8 + drng() * 0.7, 1);
    rockM.rotation.set(drng() * 3, drng() * 3, drng() * 3);
    rockM.castShadow = false;
  }
}

function buildRampMesh(r) {
  const g = new THREE.Group();
  const len3 = Math.hypot(r.len, r.y1 - r.y0);
  const mx = (r.bx + r.tx) / 2, mz = (r.bz + r.tz) / 2, my = (r.y0 + r.y1) / 2;
  g.position.set(mx, my, mz);
  g.rotation.order = 'YXZ';
  g.rotation.y = Math.atan2(r.dx, r.dz);
  g.rotation.x = -Math.atan2(r.y1 - r.y0, r.len);
  const deckMat = mat(0x6f86a8), railMat = mat(0x3d506e), stepMat = mat(0x516987);
  addBox(g, r.w, 0.42, len3, deckMat, 0, -0.22, 0);
  addBox(g, 0.34, 0.8, len3, railMat, -r.w / 2 + 0.17, 0.28, 0);
  addBox(g, 0.34, 0.8, len3, railMat, r.w / 2 - 0.17, 0.28, 0);
  for (let i = 0; i < 7; i++) {
    const z = -len3 / 2 + (i + 0.5) * (len3 / 7);
    addBox(g, r.w - 0.8, 0.05, 0.26, stepMat, 0, 0.015, z);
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
  staticEnvGroup.add(g);
  // Poteaux lumineux aux extrémités
  for (const [px, pz, py] of [[r.bx, r.bz, r.y0], [r.tx, r.tz, r.y1]]) {
    for (const side of [-1, 1]) {
      const offX = -r.hz * side * (r.w / 2 + 0.5), offZ = r.hx * side * (r.w / 2 + 0.5);
      const post = addMesh(staticEnvGroup, new THREE.CylinderGeometry(0.12, 0.16, 1.7, 5), mat(0x34465f), px + offX, py + 0.85, pz + offZ);
      post.castShadow = false;
      const orb = addMesh(staticEnvGroup, GEO.octa, basic(0x8feaff), px + offX, py + 1.95, pz + offZ, 0.34, 0.5, 0.34); orb.castShadow = false;
    }
    // Faisceau vertical au-dessus de chaque extrémité de rampe (cyan pour 0→1, doré pour 1→2).
    const bCol = r.to === 2 ? 0xffd98a : 0x8feaff;
    const bx = px - r.hz * (r.w / 2 + 1.0), bz = pz + r.hx * (r.w / 2 + 1.0);
    const beam = addMesh(envGroup, new THREE.CylinderGeometry(0.2, 0.46, 19, 8, 1, true), basic(bCol, { transparent: true, opacity: 0.12, side: THREE.DoubleSide, depthWrite: false, blending: THREE.AdditiveBlending }), bx, py + 9.5, bz);
    beam.castShadow = false; beam.receiveShadow = false;
    beaconMeshes.push({ mesh: beam, phase: bx * 0.7 + bz * 0.3, base: 0.09, amp: 0.05, speed: 2.0 });
  }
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
  envGroup.add(g);
  portalMeshes.push({ portal: p, group: g, ring, ring2, glow, floorRing, floorDisc, beam, beamCore, phase: rand(TAU) });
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
  staticEnvGroup.add(sg);
  envGroup.add(g);
  trapMeshesPush(t, { group: g, ring, cross, core, phase: rand(TAU), flash: 0 });
}
function trapMeshesPush(t, obj) { TRAP_MESHES.push(obj); }

function buildChest() {
  chestGroup = new THREE.Group();
  chestGroup.position.set(CHEST.x, LEVEL_Y[2] + 0.14, CHEST.z);
  const wood = mat(0x6f4a2c), gold = mat(0xffc65d), goldDark = mat(0x9f6a25);
  addBox(chestGroup, 2.35, 0.92, 1.5, wood, 0, 0.46, 0);
  for (const x of [-1.0, 0, 1.0]) addBox(chestGroup, 0.22, 1.0, 1.6, goldDark, x, 0.5, 0);
  chestLid = new THREE.Group(); chestLid.position.set(0, 0.95, -0.75);
  addBox(chestLid, 2.42, 0.5, 1.62, wood, 0, 0.16, 0.77);
  for (const x of [-1.02, 0, 1.02]) addBox(chestLid, 0.24, 0.36, 1.68, gold, x, 0.36, 0.77);
  chestGroup.add(chestLid);
  addBox(chestGroup, 0.42, 0.52, 0.16, gold, 0, 0.82, 0.8);
  addMesh(chestGroup, GEO.octa, basic(0x7df5ff), 0, 0.84, 0.9, 0.22, 0.34, 0.22).castShadow = false;
  chestBeam = addMesh(chestGroup, new THREE.CylinderGeometry(0.85, 1.5, 13, 16, 1, true), basic(0xffd67d, { transparent: true, opacity: 0.12, side: THREE.DoubleSide, depthWrite: false, blending: THREE.AdditiveBlending }), 0, 6.6, 0);
  chestBeam.castShadow = false; chestBeam.receiveShadow = false;
  chestGlow = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex, color: 0xffc866, transparent: true, opacity: 0.55, depthWrite: false, blending: THREE.AdditiveBlending }));
  chestGlow.position.set(0, 1.2, 0); chestGlow.scale.set(5.2, 5.2, 1); chestGroup.add(chestGlow);
  envGroup.add(chestGroup);
}

function buildFog() {
  fogWall = new THREE.Mesh(new THREE.CylinderGeometry(1, 1, 34, 56, 1, true), basic(0x9a86ff, { transparent: true, opacity: 0.105, side: THREE.DoubleSide, depthWrite: false, blending: THREE.AdditiveBlending }));
  fogWall.position.y = 8.5; fogWall.renderOrder = 3; scene.add(fogWall);
  const wall2 = new THREE.Mesh(new THREE.CylinderGeometry(1.015, 1.015, 34, 56, 1, true), basic(0xd3c7ff, { transparent: true, opacity: 0.055, side: THREE.DoubleSide, depthWrite: false, blending: THREE.AdditiveBlending }));
  wall2.position.y = 8.5; fogWall.add(wall2); wall2.scale.set(1.015, 1, 1.015);
  const frng = mulberry32(8821);
  const N = 190, pos = [], col = [];
  const c1 = new THREE.Color(0xe1d9ff), c2 = new THREE.Color(0x9a85ff);
  for (let i = 0; i < N; i++) {
    const a = (i / N) * TAU * 4 + frng() * 0.4;
    const rr = 0.975 + frng() * 0.075;
    pos.push(Math.cos(a) * rr, frng() * 23 + 0.5, Math.sin(a) * rr);
    const c = c1.clone().lerp(c2, frng()); col.push(c.r, c.g, c.b);
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  fogPoints = new THREE.Points(geo, new THREE.PointsMaterial({ size: 7.5, map: fogTex, vertexColors: true, transparent: true, opacity: 0.2, depthWrite: false, blending: THREE.AdditiveBlending, sizeAttenuation: true }));
  fogPoints.renderOrder = 4; scene.add(fogPoints);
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
  staticEnvGroup.add(g);
  g.traverse((c) => { if (c.isMesh) { c.castShadow = true; c.receiveShadow = true; } });
}

/* Chemins décoratifs au sol (sans collision) : reliant le départ, les rampes et les portails de l'altitude 0. */
function addGroundPath(x1, z1, x2, z2, w = 2.6) {
  const dx = x2 - x1, dz = z2 - z1, len = Math.hypot(dx, dz);
  const m = addBox(staticEnvGroup, w, 0.06, len + w * 0.5, mat(0x7c9a86), (x1 + x2) / 2, 0.05, (z1 + z2) / 2, { cast: false });
  m.rotation.y = Math.atan2(dx, dz);
  m.receiveShadow = true; m.castShadow = false;
  return m;
}

function buildEnvironment() {
  buildIslandTiers();
  RAMPS.forEach(buildRampMesh);
  PORTALS.forEach(buildPortalMesh);
  TRAPS.forEach(buildTrapMesh);
  buildChest();

  // Chemins au sol de l'altitude 0 : départ → rampe sud → portail est ; rampe ouest → portail ouest.
  addGroundPath(0, 55.5, 0, 45.5, 2.8); addGroundPath(0, 29, 16, 20.5, 2.4); addGroundPath(16, 20.5, 34, 26.5, 2.4);
  addGroundPath(-44.5, 0, -47, -13, 2.4); addGroundPath(-47, -13, -37.5, -26.5, 2.4); addGroundPath(13, 52, 32, 42, 2.2);

  const defs = [
    // Niveau 0 — Jardins brisés
    { x: 18, z: 48, alt: 0, type: 'tree', r: 1.15 }, { x: 28, z: 40, alt: 0, type: 'column', r: 1.2 }, { x: -18, z: 48, alt: 0, type: 'column', r: 1.15 },
    { x: 48, z: 16, alt: 0, type: 'tree', r: 1.2 }, { x: 50, z: -8, alt: 0, type: 'obelisk', r: 1.1 }, { x: 28, z: -36, alt: 0, type: 'tree', r: 1.15 },
    { x: 8, z: -52, alt: 0, type: 'column', r: 1.2 }, { x: -12, z: -50, alt: 0, type: 'tree', r: 1.15 }, { x: -48, z: -14, alt: 0, type: 'column', r: 1.15 },
    { x: -50, z: 14, alt: 0, type: 'tree', r: 1.15 }, { x: 12, z: 36, alt: 0, type: 'obelisk', r: 1.05 },
    // Niveau 0 — décor enrichi : ruines, rochers, arbres, colonnes et obélisques (couvertures FPS)
    { x: 10, z: 40, alt: 0, type: 'tree', r: 1.15 }, { x: 22, z: 48, alt: 0, type: 'rock', r: 1.5 }, { x: 33, z: 40, alt: 0, type: 'ruin', r: 1.7 },
    { x: 42, z: 32, alt: 0, type: 'rock', r: 1.4 }, { x: 50, z: 22, alt: 0, type: 'obelisk', r: 1.05 }, { x: 12, z: 28, alt: 0, type: 'rock', r: 1.3 },
    { x: 38, z: 12, alt: 0, type: 'tree', r: 1.15 }, { x: 44, z: 4, alt: 0, type: 'rock', r: 1.5 }, { x: 40, z: -14, alt: 0, type: 'tree', r: 1.2 },
    { x: 36, z: -28, alt: 0, type: 'ruin', r: 1.7 }, { x: 44, z: -34, alt: 0, type: 'rock', r: 1.4 }, { x: 28, z: -46, alt: 0, type: 'column', r: 1.1 },
    { x: 14, z: -42, alt: 0, type: 'rock', r: 1.4 }, { x: -8, z: -38, alt: 0, type: 'tree', r: 1.15 }, { x: -28, z: -36, alt: 0, type: 'ruin', r: 1.7 },
    { x: -38, z: -40, alt: 0, type: 'tree', r: 1.2 }, { x: -34, z: -12, alt: 0, type: 'rock', r: 1.5 }, { x: -38, z: -4, alt: 0, type: 'rock', r: 1.3 },
    { x: -28, z: 26, alt: 0, type: 'ruin', r: 1.7 }, { x: -10, z: 40, alt: 0, type: 'rock', r: 1.3 }, { x: -14, z: 28, alt: 0, type: 'rock', r: 1.35 },
    { x: -36, z: 38, alt: 0, type: 'rock', r: 1.4 }, { x: -44, z: 34, alt: 0, type: 'tree', r: 1.2 }, { x: -22, z: 48, alt: 0, type: 'ruin', r: 1.7 },
    { x: -52, z: 6, alt: 0, type: 'rock', r: 1.4 }, { x: 26, z: 18, alt: 0, type: 'rock', r: 1.3 },
    // Niveau 1 — Terrasses runiques
    { x: 19, z: 21, alt: 1, type: 'statue', r: 1.15 }, { x: -24, z: 6, alt: 1, type: 'column', r: 1.1 }, { x: 6, z: 24, alt: 1, type: 'obelisk', r: 1.0 },
    { x: -18, z: -22, alt: 1, type: 'statue', r: 1.15 }, { x: 18, z: -26, alt: 1, type: 'column', r: 1.1 }, { x: -6, z: 24, alt: 1, type: 'pillarless', r: 1.0 },
    { x: 27, z: 12, alt: 1, type: 'statue', r: 1.1 }, { x: -28, z: -14, alt: 1, type: 'column', r: 1.1 },
    // Niveau 2 — Sommet d'Aether
    { x: 10, z: 10, alt: 2, type: 'pillar', r: 1.15 }, { x: 10, z: -10, alt: 2, type: 'pillar', r: 1.15 },
    { x: -10, z: 10, alt: 2, type: 'pillar', r: 1.15 }, { x: -10, z: -10, alt: 2, type: 'pillar', r: 1.15 },
    // Couvertures du Sommet : rochers bas et pans de ruine pour casser les lignes de vue.
    { x: 15, z: 8, alt: 2, type: 'rock', r: 1.5 }, { x: -6, z: 14, alt: 2, type: 'rock', r: 1.4 },
    { x: -15, z: -8, alt: 2, type: 'rock', r: 1.5 }, { x: 6, z: -14, alt: 2, type: 'rock', r: 1.4 },
    { x: 15, z: -13, alt: 2, type: 'ruin', r: 1.6 }, { x: -15, z: 13, alt: 2, type: 'ruin', r: 1.6 },
    { x: CHEST.x, z: CHEST.z, alt: 2, type: 'chest', r: CHEST.r }
  ];
  for (const o of defs) {
    if (o.type === 'pillarless') { o.type = 'column'; } // fallback lisible
    if (o.type === 'chest') { OBSTACLES[2].push(o); continue; }
    OBSTACLES[o.alt].push(o);
    buildObstacleVisual(o);
  }

  // Touffes d'herbe et cristaux décoratifs (InstancedMesh, sans collision)
  const drng = mulberry32(2027);
  const tuftGeo = new THREE.ConeGeometry(0.16, 0.62, 4);
  const tufts = new THREE.InstancedMesh(tuftGeo, mat(0x57c08d), 130);
  const dummy = new THREE.Object3D();
  const tcol = new THREE.Color();
  for (let i = 0; i < 130; i++) {
    let x, z, alt = i < 85 ? 0 : i < 118 ? 1 : 2, r;
    if (alt === 0) r = randSeeded(drng, 36, 56.5); else if (alt === 1) r = randSeeded(drng, 21.5, 33); else r = randSeeded(drng, 4, 19);
    const a = drng() * TAU; x = Math.cos(a) * r; z = Math.sin(a) * r;
    dummy.position.set(x, LEVEL_Y[alt] + 0.3, z);
    dummy.rotation.set(0, drng() * TAU, (drng() - 0.5) * 0.3);
    const s = 0.7 + drng() * 0.9; dummy.scale.set(s, s, s); dummy.updateMatrix();
    tufts.setMatrixAt(i, dummy.matrix);
    tcol.setHSL(lerp(0.38, 0.46, drng()), lerp(0.35, 0.62, drng()), lerp(0.42, 0.62, drng()));
    tufts.setColorAt(i, tcol);
  }
  tufts.castShadow = false; tufts.receiveShadow = false; envGroup.add(tufts);
  // Petits cristaux décoratifs
  const cGeo = new THREE.OctahedronGeometry(0.32, 0);
  for (let i = 0; i < 26; i++) {
    const alt = i < 14 ? 0 : i < 22 ? 1 : 2;
    let r, a = drng() * TAU;
    if (alt === 0) r = randSeeded(drng, 37, 56); else if (alt === 1) r = randSeeded(drng, 22, 32.5); else r = randSeeded(drng, 5, 18.5);
    const x = Math.cos(a) * r, z = Math.sin(a) * r;
    const cc = alt === 0 ? 0x64d8e8 : alt === 1 ? 0x7fa8ff : 0xffc46b;
    const m = addMesh(staticEnvGroup, cGeo, mat(cc, { emissive: cc, emissiveIntensity: 0.35 }), x, LEVEL_Y[alt] + 0.36, z, 0.75 + drng() * 0.6, 1.2 + drng() * 0.8, 0.75 + drng() * 0.6);
    m.rotation.y = drng() * TAU; m.rotation.z = (drng() - 0.5) * 0.4; m.castShadow = false;
  }
  // Fragments rocheux flottants autour de l'île
  for (let i = 0; i < 16; i++) {
    const a = (i / 16) * TAU + drng() * 0.4;
    const rad = i % 2 ? 63 + drng() * 8 : 46 + drng() * 10;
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
    const a = drng() * TAU, rr = Math.sqrt(drng()) * 60;
    pPos.push(Math.cos(a) * rr, drng() * 21, Math.sin(a) * rr);
    const c = pc1.clone().lerp(pc2, drng()); pCol.push(c.r, c.g, c.b);
  }
  const pGeo = new THREE.BufferGeometry();
  pGeo.setAttribute('position', new THREE.Float32BufferAttribute(pPos, 3));
  pGeo.setAttribute('color', new THREE.Float32BufferAttribute(pCol, 3));
  const motes = new THREE.Points(pGeo, new THREE.PointsMaterial({ size: 0.55, map: glowTex, vertexColors: true, transparent: true, opacity: 0.75, depthWrite: false, blending: THREE.AdditiveBlending }));
  envGroup.add(motes);

  mergeStaticEnvironment();
  buildFog();
}

/* Fusionne le décor fixe (île, rampes, obstacles, chemins, cristaux décoratifs) par matériau :
   quelques dizaines d'appels de rendu au lieu de plusieurs centaines. Le décor animé (portails, pièges, coffre)
   reste séparé dans envGroup. */
function mergeStaticEnvironment() {
  if (!staticEnvGroup.children.length) return;
  staticEnvGroup.updateMatrixWorld(true);
  const groups = new Map();
  staticEnvGroup.traverse((o) => {
    if (!o.isMesh || !o.geometry) return;
    const mat0 = Array.isArray(o.material) ? o.material[0] : o.material;
    if (!mat0) return;
    const key = [mat0.type, mat0.color ? mat0.color.getHexString() : '', mat0.emissive ? mat0.emissive.getHexString() : '', mat0.emissiveIntensity || 0, mat0.transparent ? 1 : 0, mat0.opacity != null ? mat0.opacity : 1, mat0.side || 0, mat0.blending != null ? mat0.blending : 1, mat0.depthWrite ? 1 : 0, mat0.depthTest === false ? 0 : 1, mat0.flatShading ? 1 : 0, mat0.wireframe ? 1 : 0, mat0.vertexColors ? 1 : 0, mat0.alphaTest || 0, mat0.map ? mat0.map.uuid : ''].join('|');
    let grp = groups.get(key);
    if (!grp) { grp = { mat: mat0, items: [], cast: false, receive: false }; groups.set(key, grp); }
    grp.items.push(o); if (o.castShadow) grp.cast = true; if (o.receiveShadow) grp.receive = true;
  });
  const merged = new THREE.Group(); merged.name = 'static-merged';
  const seenGeo = new Set(), seenMat = new Set();
  for (const grp of groups.values()) {
    const parts = []; let total = 0;
    for (const m of grp.items) {
      let geo;
      try { geo = m.geometry.index ? m.geometry.toNonIndexed() : m.geometry.clone(); } catch { continue; }
      geo.applyMatrix4(m.matrixWorld);
      const pos = geo.getAttribute('position'), nor = geo.getAttribute('normal');
      if (!pos || !pos.count) { geo.dispose(); continue; }
      parts.push({ pos, nor }); total += pos.count;
    }
    if (!total) continue;
    const posArr = new Float32Array(total * 3);
    const hasNor = parts.every((p) => !!p.nor);
    const norArr = hasNor ? new Float32Array(total * 3) : null;
    let off = 0;
    for (const p of parts) { posArr.set(p.pos.array, off * 3); if (hasNor) norArr.set(p.nor.array, off * 3); off += p.pos.count; }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(posArr, 3));
    if (hasNor) geo.setAttribute('normal', new THREE.BufferAttribute(norArr, 3));
    geo.computeBoundingSphere();
    const mesh = new THREE.Mesh(geo, grp.mat); mesh.castShadow = grp.cast; mesh.receiveShadow = grp.receive;
    merged.add(mesh);
    for (const m of grp.items) {
      const g0 = m.geometry;
      if (g0 && !SHARED_RES.has(g0) && !seenGeo.has(g0)) { seenGeo.add(g0); g0.dispose(); }
      const mats = Array.isArray(m.material) ? m.material : [m.material];
      for (const x of mats) if (x && x !== grp.mat && !SHARED_RES.has(x) && !seenMat.has(x)) { seenMat.add(x); x.dispose(); }
    }
  }
  while (staticEnvGroup.children.length) staticEnvGroup.remove(staticEnvGroup.children[0]);
  envGroup.add(merged);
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

/* Bâton en première personne : forme et couleur selon la famille du sort et la rareté de l'arme équipée. */
function buildWeaponView() {
  disposeObject3D(viewGroup);
  while (viewGroup.children.length) viewGroup.remove(viewGroup.children[0]);
  const spell = player ? player.spell : selectedSpell;
  const famKey = familyForSpell(spell);
  const eq = itemById(profile.equipped.weapon);
  const rar = eq ? GEAR_RARITIES[eq.rarity] : GEAR_RARITIES[0];
  const rarCol = new THREE.Color(rar.color).getHex();
  const famCol = SPELLS[spell].accent;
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
  if (eq && eq.rarity === 4) {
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
  g.position.set(bp.x + swayX - kk * 0.022, bp.y - swayY + kk * 0.02, bp.z + kk * 0.11);
  g.rotation.set(br.x - kk * 0.36, br.y + kk * 0.06, br.z + kk * 0.1);
}

/* Retour visuel : marqueur de touche, arc de direction des dégâts, fil des éliminations. */
function showHitmarker(crit) {
  const el = dom.hitmarker; if (!el) return;
  el.classList.remove('show', 'crit'); void el.offsetWidth; el.classList.add('show'); if (crit) el.classList.add('crit');
}
function showDamageArc(sx, sz) {
  if (!dom.dmgArcs || !player) return;
  // Direction à l'écran : même repère que la flèche du didacticiel (0° = devant, +90° = à droite).
  const dx = sx - player.x, dz = sz - player.z;
  const cy = Math.cos(camState.yaw), sy = Math.sin(camState.yaw);
  const fwd = dx * sy + dz * cy, right = -dx * cy + dz * sy;
  const ang = Math.atan2(right, fwd) * 180 / Math.PI;
  const el = document.createElement('div'); el.className = 'dmg-arc';
  el.style.transform = `rotate(${ang.toFixed(1)}deg)`;
  dom.dmgArcs.appendChild(el);
  while (dom.dmgArcs.children.length > 4) dom.dmgArcs.removeChild(dom.dmgArcs.firstChild);
  setTimeout(() => { if (el.parentNode) el.parentNode.removeChild(el); }, 1200);
}
/* Source lisible d'un dégât reçu : bot (nom), brume, piège, chute, pulse, poison. */
function damageSourceLabel(source, kind) {
  if (kind === 'mist') return 'Brume';
  if (kind === 'trap') return 'Piège';
  if (kind === 'pulse') return 'Pulse';
  if (kind === 'fall') return 'Chute';
  if (kind === 'poison') { if (source && !source.isPlayer) return `Poison · ${source.name.split(' ')[0]} · ${SPELLS[source.spell]?.short || 'sort'}`; return 'Poison'; }
  if (source && !source.isPlayer) return `Bot ${source.name.split(' ')[0]} · ${SPELLS[source.spell]?.short || 'sort'}`;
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
function showLastDamage(label, amount, kind) {
  if (!dom.hudLastDmg) return;
  const val = amount >= 10 ? Math.round(amount) : Math.round(amount * 10) / 10;
  dom.hudLastDmg.textContent = `${label} · −${String(val).replace('.', ',')} PV`;
  dom.hudLastDmg.className = 'hud-last-dmg ' + (kind || '');
  dom.hudLastDmg.classList.remove('hidden');
  clearTimeout(_lastDmgTimer); _lastDmgTimer = setTimeout(() => dom.hudLastDmg.classList.add('hidden'), 2800);
}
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
  } else { x += rand(-72, 72); y += rand(-12, 24); }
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
  el.className = 'dmg-num enemy' + (crit ? ' crit' : '');
  el.textContent = (crit ? '✦ ' : '') + String(val).replace('.', ',');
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
  if (!dom.killfeed) return;
  let text, cls = '';
  if (source) { text = `${source.name} ➜ ${target.name}`; if (isPlayerKill) cls = 'you'; }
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
let selectedSpell = SPELLS[profile.selectedSpell] ? profile.selectedSpell : 'lance';
let gameTime = 0, combatants = [], bots = [], player = null;
let projectiles = [], clouds = [], orbs = [], pickups = [], mushrooms = [], effects = [];
let fallingLances = [], beams = [], ultTimers = [], telegraphs = [];
let offerMode = 'normal', offerGuardUntil = 0, armTimer = 0, flashTimer = 0;
let pendingLevelUps = 0, currentOffer = [], killCount = 0, aliveCount = 20, playerRank = 20;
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
const BOT_TIER_HP = { novice: 1.0, adepte: 1.1, champion: 1.25, legende: 1.4 };
const BOT_CAST_MULT = { novice: 2.6, adepte: 2.5, champion: 2.35, legende: 2.05 };
// Les duels entre bots restent moins létaux que contre le joueur, mais avec les PV réduits (v148)
// les combats entre bots se terminent aussi plus vite.
const BOT_VS_BOT = 0.02;
// v148 : ennemis fragiles mais dangereux — les dégâts des bots sur le joueur remontent (0,28 → 1,35)
// pour que la partie reste disputée sans redonner de PV aux ennemis.
const BOT_TO_PLAYER = 1.35;
// Les bots lancent leurs ultimes moins souvent que le joueur : leurs ultimes restent une menace
// (dégâts et effets complets), mais l'ultime du joueur reste un avantage décisif.
const BOT_ULT_CD_MULT = 1.6;
const CRYSTAL_TARGET = [40, 26, 14];
const CRYSTAL_COLORS = [0x61f0dd, 0x7ca8ff, 0xffc45e];
const CRYSTAL_MATS = CRYSTAL_COLORS.map((c) => new THREE.MeshLambertMaterial({ color: c, emissive: c, emissiveIntensity: 1.05, flatShading: true }));
/* v147 : cristaux plus gros et plus brillants (visibles de loin, faciles à repérer). */
const CRYSTAL_GEO = new THREE.OctahedronGeometry(0.62, 0);
/* Halo lumineux et petit faisceau vertical : les cristaux se repèrent de loin (instanciés, 6 appels au total). */
const CRYSTAL_HALO_GEO = new THREE.SphereGeometry(0.95, 8, 6);
const CRYSTAL_BEAM_GEO = new THREE.CylinderGeometry(0.07, 0.16, 1, 6, 1, true);
const CRYSTAL_HALO_MATS = CRYSTAL_COLORS.map((c) => new THREE.MeshBasicMaterial({ color: c, transparent: true, opacity: 0.22, depthWrite: false, blending: THREE.AdditiveBlending }));
const CRYSTAL_BEAM_MATS = CRYSTAL_COLORS.map((c) => new THREE.MeshBasicMaterial({ color: c, transparent: true, opacity: 0.3, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide }));
markShared(CRYSTAL_GEO, ...CRYSTAL_MATS, CRYSTAL_HALO_GEO, CRYSTAL_BEAM_GEO, ...CRYSTAL_HALO_MATS, ...CRYSTAL_BEAM_MATS);
/* Cristaux rendus en InstancedMesh (un par altitude) : 3 appels de rendu au lieu d'un par cristal. */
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
const beamInstances = CRYSTAL_COLORS.map((c, alt) => {
  const im = new THREE.InstancedMesh(CRYSTAL_BEAM_GEO, CRYSTAL_BEAM_MATS[alt], PICKUP_CAP);
  im.count = 0; im.frustumCulled = false; im.castShadow = false; im.receiveShadow = false; im.renderOrder = 1;
  pickupsGroup.add(im);
  return im;
});
const _pkM = new THREE.Matrix4(), _pkQ = new THREE.Quaternion(), _pkE = new THREE.Euler(), _pkP = new THREE.Vector3(), _pkS = new THREE.Vector3();
function syncPickupInstances() {
  const counts = [0, 0, 0];
  for (const p of pickups) {
    const alt = p.alt; if (alt < 0 || alt > 2) continue;
    const idx = counts[alt]; if (idx >= PICKUP_CAP) continue; counts[alt]++;
    const bob = Math.sin(p.phase) * 0.16;
    _pkE.set(0, p.rot || 0, 0); _pkQ.setFromEuler(_pkE);
    _pkP.set(p.x, p.baseY + bob, p.z);
    _pkS.set(p.size, p.size * 1.45, p.size);
    _pkM.compose(_pkP, _pkQ, _pkS);
    pickupInstances[alt].setMatrixAt(idx, _pkM);
    // Halo : boule additive douce autour du cristal.
    _pkQ.identity();
    _pkS.setScalar((p.trailKey ? 2.25 : 1.95) * (0.9 + 0.12 * Math.sin(p.phase * 1.7)));
    _pkP.set(p.x, p.baseY + 0.05 + bob, p.z);
    _pkM.compose(_pkP, _pkQ, _pkS);
    haloInstances[alt].setMatrixAt(idx, _pkM);
    // Petit faisceau vertical depuis le sol : repérable de loin, discret.
    const bh = p.alt === 0 ? 5.2 : p.alt === 1 ? 4.6 : 4.0;
    _pkS.set(1, bh, 1);
    _pkP.set(p.x, p.baseY - 0.72 + bh / 2, p.z);
    _pkM.compose(_pkP, _pkQ, _pkS);
    beamInstances[alt].setMatrixAt(idx, _pkM);
  }
  for (let alt = 0; alt < 3; alt++) {
    for (const arr of [pickupInstances, haloInstances, beamInstances]) { const im = arr[alt]; im.count = counts[alt]; im.instanceMatrix.needsUpdate = true; }
  }
}

const levelFactor = (e) => 1 + 0.12 * (e.level - 1);
const powerScale = (e) => levelFactor(e) * (e.isPlayer ? 1 : ALT_MULT[e.alt]);
// Ralentissement : slowMul est la vitesse résiduelle (0,65 = −35 % pour l'implosion de Gravité du joueur, 0,70 = −30 % pour ses brumes, 0,85 = −15 % sinon).
function slowEntity(t, dur, mul) { if (dur >= t.slowTime || mul < t.slowMul) { t.slowTime = Math.max(t.slowTime, dur); t.slowMul = mul; } }
const moveSpeedOf = (e) => ((e.isPlayer ? 10.2 : TIERS[e.tier].speed) * (1 + Math.min(SPEED_CAP, e.b.speedPct)) * (e.slowTime > 0 ? (e.slowMul || 0.85) : 1) * (e.onRamp ? 0.86 : 1));
// Équilibrage : cadence de l'orbe de Gravité du joueur 1,25 s (SPELLS.gravity.cooldown) ; les orbes des bots gardent 1,35 s.
const spellCooldownOf = (e) => (e.spell === 'gravity' && !e.isPlayer ? 1.35 : SPELLS[e.spell].cooldown);
const getCastInterval = (e) => spellCooldownOf(e) * Math.max(0.32, 1 - playerFocusOf(e)) * (e.isPlayer ? 1 : BOT_CAST_MULT[e.tier]) / (e.frenzyTime > 0 ? 1 + clamp(e.b.frenzyPct, 0, FRENZY_CAP) : 1);
const getDashMax = (e) => Math.max(1.3, 3.6 * (1 - playerFocusOf(e)) * (1 - clamp(e.b.dashCdRed, 0, 0.5)));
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
  bubble: markShared(new THREE.IcosahedronGeometry(1.22, 1))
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
function createMageVisual(e) {
  const isPlayer = e.isPlayer;
  const tier = TIERS[e.tier] || TIERS.novice;
  const charLook = isPlayer && CHAR_MAP[e.charKey] ? CHAR_MAP[e.charKey].look : null;
  const gearCol = (slot, fallback) => {
    if (isPlayer) { const it = itemById(profile.equipped[slot]); return it ? GEAR_RARITIES[it.rarity].color : fallback; }
    return e.gear ? GEAR_RARITIES[e.gear[slot].rarity].color : fallback;
  };
  const primary = isPlayer ? (charLook ? charLook.robe : '#2c8f92') : tier.hex;
  const accentCol = isPlayer && charLook ? new THREE.Color(charLook.accent).getHex() : SPELLS[e.spell].accent;
  const darkCol = isPlayer ? (charLook ? new THREE.Color(charLook.robeDark).getHex() : 0x123b4b) : new THREE.Color(tier.hex).multiplyScalar(0.36).getHex();
  const hatBase = isPlayer ? (charLook ? new THREE.Color(charLook.hat).getHex() : 0x17636f) : new THREE.Color(tier.hex).multiplyScalar(0.58).getHex();
  const armorCol = new THREE.Color(gearCol('armor', '#8d8271')).getHex();
  const hatCol = new THREE.Color(hatBase).lerp(new THREE.Color(gearCol('hat', '#8d8271')), 0.4).getHex();
  const weaponCol = new THREE.Color(gearCol('weapon', '#8d8271')).getHex();
  const faceCol = isPlayer ? (charLook ? new THREE.Color(charLook.skin).getHex() : 0xf0d0ae) : 0xe9cbb0;
  // Couleurs cuites en couleurs de sommets (l'émissif d'origine est approché par un léger éclaircissement).
  const cRobe = _tint(primary, 1.045), cHat = _tint(hatCol, 1.045), cArmor = _tint(armorCol, 1.07);
  const cAccent = _tint(accentCol, 1.30), cGold = _tint(0xffc65d, 1, 0x9c5d12, 0.17);
  const cDark = _tint(darkCol), cFace = _tint(faceCol), cGem = _tint(armorCol, 1.55), cEye = _tint(0xfff2bd, 1.35);
  const cShaft = _tint(weaponCol, 0.55), cWeapon = _tint(weaponCol), cWeaponRing = _tint(weaponCol, 1.055);
  const g = new THREE.Group();
  const body = new THREE.Group();
  g.add(body);
  // Corps entier fusionné en un seul maillage (couleurs par sommet).
  const bodyParts = [
    { geo: ACTOR_GEO.robe, col: cRobe, y: 0.92 },
    { geo: ACTOR_GEO.belt, col: cDark, y: 0.92 },
    { geo: ACTOR_GEO.chestTrim, col: cAccent, y: 1.48 },
    { geo: ACTOR_GEO.armorPlate, col: cArmor, y: 1.42, z: 0.42 },
    { geo: GEO.ico1, col: cArmor, x: -0.72, y: 1.72, z: 0.02, sx: 1.15, sy: 0.8, sz: 1.15 },
    { geo: GEO.ico1, col: cArmor, x: 0.72, y: 1.72, z: 0.02, sx: 1.15, sy: 0.8, sz: 1.15 },
    { geo: GEO.octa, col: cGem, x: -0.72, y: 1.74, z: 0.38, sx: 0.22, sy: 0.34, sz: 0.22 },
    { geo: GEO.octa, col: cGem, x: 0.72, y: 1.74, z: 0.38, sx: 0.22, sy: 0.34, sz: 0.22 },
    { geo: GEO.octa, col: cAccent, y: 1.42, z: 0.56, sx: 0.26, sy: 0.38, sz: 0.16 },
    { geo: GEO.sphere, col: cFace, y: 1.98, sx: 0.72, sy: 0.72, sz: 0.72 },
    { geo: ACTOR_GEO.mask, col: cDark, y: 2.0, z: 0.28 },
    { geo: GEO.sphere, col: cEye, x: -0.11, y: 2.0, z: 0.36, sx: 0.085, sy: 0.07, sz: 0.05 },
    { geo: GEO.sphere, col: cEye, x: 0.11, y: 2.0, z: 0.36, sx: 0.085, sy: 0.07, sz: 0.05 },
    { geo: ACTOR_GEO.hatBrim, col: cHat, y: 2.3 },
    { geo: ACTOR_GEO.hatCone, col: cHat, x: 0.04, y: 2.86, rz: -0.12 },
    { geo: ACTOR_GEO.hatRing, col: cAccent, y: 2.42, rx: Math.PI / 2 }
  ];
  if (e.tier === 'legende') {
    bodyParts.push({ geo: ACTOR_GEO.crownBase, col: cGold, y: 2.62 });
    for (let i = 0; i < 5; i++) { const a = (i / 5) * TAU; bodyParts.push({ geo: ACTOR_GEO.crownSpike, col: cGold, x: Math.cos(a) * 0.36, y: 2.82, z: Math.sin(a) * 0.36 }); }
  }
  const bodyMesh = new THREE.Mesh(mergeActorParts(bodyParts), ACTOR_LIT_MAT);
  bodyMesh.castShadow = true; bodyMesh.receiveShadow = true; body.add(bodyMesh);
  // Bâton : tige + anneau + pointe fusionnés ; orbe et halo séparés (animés).
  const staff = new THREE.Group();
  staff.position.set(0.74, 0.86, 0.14); staff.rotation.z = -0.12;
  const staffMesh = new THREE.Mesh(mergeActorParts([
    { geo: ACTOR_GEO.staffShaft, col: cShaft, y: 0.95 },
    { geo: ACTOR_GEO.staffRing, col: cWeaponRing, y: 2.02, rx: Math.PI / 2 },
    { geo: ACTOR_GEO.staffCone, col: cWeapon, y: 1.72 }
  ]), ACTOR_LIT_MAT);
  staffMesh.castShadow = true; staffMesh.receiveShadow = true; staff.add(staffMesh);
  const orb = new THREE.Mesh(ACTOR_GEO.orb, sharedBasicMat(accentCol, {}));
  orb.position.set(0, 2.22, 0); orb.scale.set(1, 1.4, 1); orb.castShadow = false; orb.receiveShadow = false; staff.add(orb);
  const orbGlow = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex, color: accentCol, transparent: true, opacity: 0.5, depthWrite: false, blending: THREE.AdditiveBlending }));
  orbGlow.position.set(0, 2.22, 0); orbGlow.scale.set(1.5, 1.5, 1); staff.add(orbGlow);
  body.add(staff);
  // Couronne pour la Légende
  if (e.tier === 'legende') {
    const crownGlow = new THREE.Sprite(sharedSpriteMat(0xffc45e, 0.4));
    crownGlow.position.set(0, 2.72, 0); crownGlow.scale.set(2.4, 2.4, 1); body.add(crownGlow);
  }
  // Anneau au sol : halo cyan pour le joueur, couleur du tier pour les bots
  const ringCol = isPlayer ? 0x7af4ff : tier.hex;
  const ringMat = sharedBasicMat(ringCol, { transparent: true, opacity: isPlayer ? 0.8 : 0.36, side: THREE.DoubleSide, depthWrite: false });
  const groundRing = addMesh(g, GEO.ringUnit, ringMat, 0, 0.06, 0, isPlayer ? 1.22 : 0.95, isPlayer ? 1.22 : 0.95, 1);
  groundRing.rotation.x = -Math.PI / 2; groundRing.castShadow = false; groundRing.receiveShadow = false;
  // Bulle de bouclier runique
  const bubble = addMesh(g, ACTOR_GEO.bubble, new THREE.MeshBasicMaterial({ color: 0x7de9ff, transparent: true, opacity: 0.24, wireframe: true, depthWrite: false }), 0, 1.3, 0);
  bubble.visible = false; bubble.castShadow = false;
  // Flash de coup
  g.userData = { body, staff, orb, orbGlow, groundRing, bubble };
  actorsGroup.add(g);
  e.mesh = g; e.visual = g.userData; e.colorCss = isPlayer ? '#8ff5ff' : tier.css;
}

function createCombatantBase(id, name, isPlayer, spell, tierKey) {
  return {
    id, name, isPlayer, spell, tier: tierKey, level: 1, alt: 0, x: 0, z: 0, y: 0, aimX: 0, aimZ: 0, facing: 0,
    alive: true, radius: 0.8, hp: 100, maxHp: 100, xp: 0, kills: 0,
    fireTimer: 0, dashCd: 0, dashCdMax: 3.6, dashCharges: 1, dashT: 0, dashDirX: 0, dashDirZ: -1, dashSpeed: 0, invuln: 0, portalCd: 0, trapCd: 0,
    shield: 0, shieldRecharge: 0, shieldDelay: 0, noDamageT: 0,
    poisonStacks: 0, poisonTime: 0, poisonTick: 0, poisonSrc: null, poisonDps: 0, poisonLeech: 0, slowTime: 0, slowMul: 0.85,
    flash: 0, fallDrop: 0, onRamp: null, regenAcc: 0, lastHitBy: null, lastHitT: -99,
    upCount: {}, up: makeUpState(), b: makeBonusState(), bonusStacks: {}, frenzyTime: 0, pendingLevelUps: 0, satHits: new Map(), satMeshes: [],
    ult: null, ultCd: 0, ultActiveT: 0, secondWind: false, secondWindUsed: false, healWindowT: 0, healWindowUsed: 0, levelTimes: {},
    airY: 0, jumpV: 0, grounded: true, maxAltReached: 0, reactT: 0,
    mesh: null, visual: null, colorCss: '#ffffff', ai: null, np: null
  };
}

function recalcMaxHp(e, healFrac = 0) {
  const old = e.maxHp;
  const base = e.isPlayer ? PLAYER_BASE_HP * (1 + (e.gearDef?.hpPct || 0)) : BOT_BASE_HP * (BOT_TIER_HP[e.tier] || 1);
  e.maxHp = Math.round(base * powerScale(e));
  if (e.alive) {
    e.hp = clamp(e.hp + Math.max(0, e.maxHp - old) + healFrac * e.maxHp, 1, e.maxHp);
  }
}

function findSpawnPoint(alt, { avoidPlayer = false, minR, maxR } = {}) {
  const lo = alt === 0 ? 37.5 : alt === 1 ? 22.9 : 10.8;
  const hi = alt === 0 ? 53.0 : alt === 1 ? 31.4 : 17.6;
  for (let tries = 0; tries < 80; tries++) {
    const a = Math.random() * TAU;
    const r = rand(minR ?? lo, maxR ?? Math.max(lo + 0.2, hi));
    const x = Math.cos(a) * r, z = Math.sin(a) * r;
    if (avoidPlayer && dist2d(x, z, PLAYER_START.x, PLAYER_START.z) < 9) continue;
    let ok = true;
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
  return { x: Math.cos(alt * 2.1) * ((lo + hi) / 2), z: Math.sin(alt * 2.1) * ((lo + hi) / 2) };
}

function createPlayerEntity(spellKey) {
  const p = createCombatantBase(nextEntityId++, 'Vous', true, spellKey, 'joueur');
  p.level = 1; p.alt = 0; p.x = PLAYER_START.x; p.z = PLAYER_START.z; p.y = LEVEL_Y[0];
  p.aimX = 0; p.aimZ = 40; p.facing = Math.PI;
  p.fireTimer = 0; p.dashCharges = 1; p.dashCdMax = 3.6;
  // Équipement et personnage choisis dans le menu : bonus plafonnés.
  p.gearDef = computeGearBonuses(); p.charKey = playerCharacterKey();
  refreshSpellDerived(p);
  p.dashCdMax = getDashMax(p); p.dashCharges = p.b.dashMaxCharges || 1;
  if (p.gearDef.shieldCap > 0) { p.b.shieldCap += p.gearDef.shieldCap; p.b.shieldRechargeTime = 8; p.shield = p.b.shieldCap; }
  recalcMaxHp(p, 0); p.hp = p.maxHp;
  p.invuln = 4.0; // v147 : courte protection de spawn (4 s) pour éviter la mort immobile en début de partie.
  createMageVisual(p);
  p.mesh.position.set(p.x, p.y, p.z);
  p.mesh.visible = false; // FPS : le corps du joueur n'est pas affiché à l'écran
  p.airY = 0; p.jumpV = 0; p.grounded = true;
  return p;
}

/* Équipement des bots : visible par rareté (gris, bleu, violet, orange, rouge). */
function botGearFor(def) {
  const family = familyForSpell(def.spell);
  if (def.tier === 'novice') return { weapon: { rarity: 0, family }, armor: { rarity: 0, family }, hat: { rarity: 0, family } };
  if (def.tier === 'adepte') return { weapon: { rarity: 1, family }, armor: { rarity: def.alt >= 1 ? 1 : 0, family }, hat: { rarity: 1, family } };
  if (def.tier === 'champion') return { weapon: { rarity: def.level >= 8 ? 3 : 2, family }, armor: { rarity: 2, family }, hat: { rarity: 2, family } };
  return { weapon: { rarity: 4, family }, armor: { rarity: 3, family }, hat: { rarity: 3, family } };
}

function addNameplate(e) {
  const tier = TIERS[e.tier] || TIERS.novice;
  const root = document.createElement('div'); root.className = 'nameplate';
  const name = document.createElement('div'); name.className = 'np-name'; name.style.color = tier.css;
  const lvl = document.createElement('span'); lvl.className = 'np-level'; lvl.textContent = `Nv ${e.level}`;
  name.appendChild(lvl);
  if (e.tier === 'legende') { const c = document.createElement('span'); c.className = 'np-crown'; c.textContent = '♛'; name.appendChild(c); }
  name.appendChild(document.createTextNode(e.name));
  if (e.persona && BOT_PERSONAS[e.persona]) { const p = document.createElement('span'); p.className = 'np-persona'; p.textContent = BOT_PERSONAS[e.persona].label; name.appendChild(p); }
  const bar = document.createElement('div'); bar.className = 'np-bar';
  const fill = document.createElement('i'); bar.appendChild(fill);
  fill.style.background = ({ novice: '#6fe3a1', adepte: '#6bb8ff', champion: '#c295ff', legende: '#ffbd5e' })[e.tier] || '#6fe3a1';
  root.append(name, bar);
  dom.nameplates.appendChild(root);
  e.np = { root, lvl, bar, fill, lastHp: -1, lastLvl: -1, lastAlt: e.alt, shown: null, opacity: null, transform: null, mist: null };
}

function createBotEntity(def) {
  const id = nextEntityId++;
  const b = createCombatantBase(id, def.name, false, def.spell, def.tier);
  b.level = def.level; b.alt = def.alt; b.baseLevel = def.level; b.maxAltReached = def.alt;
  const sp = findSpawnPoint(def.alt, { avoidPlayer: def.alt === 0 });
  b.x = sp.x; b.z = sp.z; b.y = LEVEL_Y[def.alt];
  b.gear = botGearFor(def);
  createMageVisual(b);
  b.maxHp = Math.round(BOT_BASE_HP * (BOT_TIER_HP[b.tier] || 1) * powerScale(b)); b.hp = b.maxHp;
  b.fireTimer = rand(2.0, 3.6); b.portalCd = rand(1.5, 3.5); b.dashCd = rand(1, 3);
  b.aimX = 0; b.aimZ = 0;
  const tier = TIERS[def.tier];
  b.persona = def.tier === 'legende' ? 'prudent' : BOT_PERSONA_ORDER[(id - 2) % 3];
  b.ai = {
    think: rand(1.0, 2.2), targetId: null, lastTargetId: null, reactT: 0, goal: 'crystal', goalX: sp.x, goalZ: sp.z, strafeDir: Math.random() < 0.5 ? -1 : 1,
    strafeT: rand(0.6, 1.6), wanderT: 0, dashCheckT: 0, retreatT: 0, climbT: 0, inaccuracy: tier.inaccuracy, aggr: tier.aggression, dashChance: tier.dashChance,
    lastGoalX: sp.x, lastGoalZ: sp.z, stuckT: 0, rampId: null,
    persona: b.persona, trackX: null, trackZ: null, lastSeenX: null, lastSeenZ: null, lastSeenT: -99
  };
  // Les bots choisissent aussi leurs talents (logique simplifiée) pour rester dangereux.
  refreshSpellDerived(b);
  for (let lv = 2; lv <= b.level; lv++) botPickForLevel(b, lv);
  if (b.ult) b.ultCd = rand(3, 8);
  b.mesh.position.set(b.x, b.y, b.z);
  addNameplate(b);
  return b;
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
  const lo = alt === 0 ? 36.8 : alt === 1 ? 22.9 : 3.6;
  const hi = alt === 0 ? 55.0 : alt === 1 ? 32.2 : 18.8;
  for (let i = 0; i < 40; i++) {
    const a = Math.random() * TAU, r = rand(lo, hi);
    const x = Math.cos(a) * r, z = Math.sin(a) * r;
    if (!pointBlockedForPickup(alt, x, z)) return { x, z };
  }
  const fa = Math.random() * TAU;
  return findSafeDropPoint(alt, Math.cos(fa) * ((lo + hi) / 2), Math.sin(fa) * ((lo + hi) / 2));
}
/* Point de dépôt sûr : ni dans un obstacle, une rampe, un portail ou un piège, ni collé au bord. */
function findSafeDropPoint(alt, x, z) {
  for (let i = 0; i < 20; i++) {
    const a = i === 0 ? 0 : Math.random() * TAU, r = i === 0 ? 0 : rand(0.7, 2.8);
    const pt = clampToWalkablePoint(alt, x + Math.cos(a) * r, z + Math.sin(a) * r, 0.5);
    if (!pointBlockedForPickup(alt, pt.x, pt.z, 0.2)) return pt;
  }
  return clampToWalkablePoint(alt, x, z, 0.5);
}
function spawnPickup(alt, x, z, baseXp, opts = {}) {
  const size = opts.size || rand(1.0, 1.35);
  const p = { id: nextPickupId++, alt, x, z, baseXp, value: (opts.value != null ? opts.value : baseXp) * ALT_XP_MULT[alt], phase: rand(TAU), rot: rand(TAU), baseY: LEVEL_Y[alt] + 0.72, temp: !!opts.temp, expire: opts.temp ? 38 : 0, size, pullX: 0, pullZ: 0, owner: opts.owner || null, trailKey: opts.trailKey || null };
  pickups.push(p);
  return p;
}
/* Traînées de cristaux : petits chemins lumineux qui guident vers les portails et rampes (altitudes supérieures). */
const CRYSTAL_TRAIL_DEFS = [
  { alt: 0, pts: [[47, 41], [44.5, 38.5], [42, 36], [39.5, 33.5], [37.5, 31]] },
  { alt: 0, pts: [[-24, -45], [-27, -41.5], [-30, -38], [-32.5, -34.5], [-34.5, -31]] },
  { alt: 0, pts: [[-51, 10], [-49, 7.5], [-47.5, 5], [-46, 2.5], [-44.8, 0.8]] },
  { alt: 1, pts: [[10, -22], [8, -23.5], [6, -25], [3.5, -26.5], [1.5, -28.2]] },
  { alt: 1, pts: [[32, -6], [30, -8.5], [28.5, -11], [27, -13.5], [25.5, -15.5]] },
  { alt: 1, pts: [[-32, 6], [-30, 8.5], [-28.5, 11], [-27, 13.5], [-25.2, 15.5]] }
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
    spawnPickup(alt, pt.x, pt.z, crystalBaseXp(alt));
    placed++;
  }
  return placed;
}
/* v147 : groupe de cristaux garanti autour du spawn du joueur (visible et ramassable dès les premières secondes). */
function spawnSpawnCrystals(want) {
  const spots = [[-4.5, 50.5], [4.5, 50.5], [-8, 47], [8, 47], [0, 53.5], [-6, 54.5], [6, 54.5]];
  let placed = 0;
  for (const [ox, oz] of spots) {
    if (placed >= want) break;
    const pt = clampToWalkablePoint(0, PLAYER_START.x + ox, PLAYER_START.z + oz, 0.4);
    if (pointBlockedForPickup(0, pt.x, pt.z, 0)) continue;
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
  for (const g of [actorsGroup, projectilesGroup, cloudsGroup, orbsGroup, fxGroup, mushroomsGroup, satellitesGroup, viewGroup]) { disposeObject3D(g); clearGroup(g); }
  for (const im of pickupInstances) im.count = 0;
  for (const im of haloInstances) im.count = 0;
  for (const im of beamInstances) im.count = 0;
  // Les satellites des bots sont rattachés aux entités : on vide aussi leurs listes.
  if (combatants) for (const c of combatants) c.satMeshes = [];
  dom.nameplates.innerHTML = '';
  dom.toasts.innerHTML = '';
  projectiles = []; clouds = []; orbs = []; pickups = []; mushrooms = []; effects = []; fallingLances = []; beams = []; ultTimers = []; telegraphs = [];
  for (const k in dmgTotals) delete dmgTotals[k];
  currentOffer = []; offerMode = 'normal'; offerGuardUntil = 0; clearTimeout(armTimer);
  combatants = []; bots = []; player = null;
  gameTime = 0; killCount = 0; aliveCount = 20; playerRank = 20; pendingLevelUps = 0; currentOffer = [];
  nextEntityId = 1; nextPickupId = 1; crystalSpawnTimer = 0; endStats = null;
  mist.phase = 0; mist.current = MIST_SEQ[0]; mist.from = MIST_SEQ[0]; mist.to = MIST_SEQ[0]; mist.t = 1; mist.nextShrinkAt = MIST_INTERVAL; mist.firstWarned = false;
  pulse.timer = 9; pulse.warn = false; pulse.warnT = 0; pulse.count = 0;
  // Correctif de reproductibilité : le tick de brume repart à zéro à chaque partie (sinon sa phase dérive d'une partie à l'autre).
  mistTickT = 0;
  hideZoneToast();
  if (dom.dmgNumbers) dom.dmgNumbers.innerHTML = '';
  if (dom.hudLastDmg) dom.hudLastDmg.classList.add('hidden');
  if (dom.crystalMarker) dom.crystalMarker.classList.add('hidden');
  if (dom.safeMarker) dom.safeMarker.classList.add('hidden');
  if (dom.mistAlert) dom.mistAlert.classList.remove('show', 'danger');
  if (dom.damageFlash) dom.damageFlash.classList.remove('show');
  CHEST.opened = false; CHEST.by = null; CHEST.openT = 0;
  if (chestLid) chestLid.rotation.x = 0;
  if (chestBeam) chestBeam.visible = true;
  if (chestGlow) chestGlow.material.opacity = 0.55;
  for (const t of TRAPS) { t.cd = 0; }
  for (const tm of TRAP_MESHES) { tm.flash = 0; tm.group.scale.setScalar(1); }
  dom.mistEdge.classList.remove('outside'); dom.vignette.classList.remove('low'); dom.pulseAlert.classList.remove('show');
  input.keys.clear(); input.fire = false; input.autoFire = false; input.firePending = false; input.joyX = 0; input.joyY = 0; input.joyId = null;
  dom.joystickKnob.style.transform = 'translate(0px, 0px)'; dom.btnFire.classList.remove('pressed');
  if (fogWall) { fogWall.scale.set(mist.current, 1, mist.current); fogPoints.scale.set(mist.current, 1, mist.current); }
}

function setupTutorialScene() {
  if (!tut.active || !player) return;
  // Quatre mannequins d'entraînement immobiles, de chaque côté de la rampe devant le joueur.
  const spots = [[-5.2, 43.2], [5.2, 43.2], [-9.2, 37.8], [9.2, 37.8]];
  let n = 0;
  for (const b of bots) {
    if (n >= spots.length) break;
    if (b.alt !== 0) continue;
    const [sx, sz] = spots[n++];
    const pt = clampToWalkablePoint(0, sx, sz, 0.6);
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
  if (!SPELLS[spellKey]) spellKey = 'lance';
  selectedSpell = spellKey; profile.selectedSpell = spellKey; saveProfile();
  resetSession();
  state = 'playing';
  camState.yaw = Math.PI; camState.pitch = -0.03; camState.recoil = 0; camState.recoilVel = 0; camState.bobT = 0; camState.lookId = null;
  player = createPlayerEntity(spellKey);
  combatants.push(player);
  buildWeaponView();
  for (const def of BOT_ROSTER) { const b = createBotEntity(def); bots.push(b); combatants.push(b); }
  initCrystalTargets();
  for (let alt = 0; alt < 3; alt++) {
    let placed = alt === 0 ? spawnSpawnCrystals(Math.min(5, CRYSTAL_BASE_TARGET[0])) : 0, guard = 0;
    while (placed < CRYSTAL_BASE_TARGET[alt] && guard++ < 40) placed += spawnCrystalCluster(alt, Math.min(2 + Math.floor(Math.random() * 2), CRYSTAL_BASE_TARGET[alt] - placed));
    while (placed < CRYSTAL_BASE_TARGET[alt]) { const pt = findCrystalPoint(alt); spawnPickup(alt, pt.x, pt.z, crystalBaseXp(alt)); placed++; }
  }
  spawnTrailCrystals();
  syncPickupInstances();
  closeSubPanels();
  dom.menu.classList.add('hidden'); dom.pause.classList.add('hidden'); dom.levelup.classList.add('hidden'); dom.result.classList.add('hidden');
  dom.hud.classList.remove('hidden');
  dom.btnPause.textContent = '⏸';
  attCam.ready = false;
  lastFrame = performance.now(); lastHudSeconds = -1; uiAccum = 0; minimapAccum = 0;
  updateHud(true);
  applyFov();
  const forceTut = tut.force; tut.force = false;
  startTutorial(forceTut);
  if (tut.active) {
    setupTutorialScene();
    showToast('Didacticiel : suivez les étapes pour apprendre à jouer.', 'good');
  } else {
    showZoneToast('Jardins brisés · Alt. 0', 'good');
  }
}

function showMenu() {
  if (state === 'playing' || state === 'paused' || state === 'levelup') { /* abandon propre */ }
  exitPointerLock();
  clearInput();
  resetSession();
  state = 'menu';
  dom.hud.classList.add('hidden'); dom.pause.classList.add('hidden'); dom.levelup.classList.add('hidden'); dom.result.classList.add('hidden');
  closeSubPanels();
  dom.menu.classList.remove('hidden');
  dom.reticle.classList.remove('active', 'enemy');
  hideZoneToast();
  if (dom.crystalMarker) dom.crystalMarker.classList.add('hidden');
  if (dom.safeMarker) dom.safeMarker.classList.add('hidden');
  if (dom.mistAlert) dom.mistAlert.classList.remove('show', 'danger');
  tut.active = false; updateTutorialUI();
  applyFov();
  refreshSpellCards();
  refreshMenuUI();
}

function refreshSpellCards() {
  document.querySelectorAll('.spell-card').forEach((btn) => {
    btn.setAttribute('aria-pressed', btn.dataset.spell === selectedSpell ? 'true' : 'false');
  });
}

function togglePause(force) {
  if (state === 'playing') {
    if (force === false) return;
    state = 'paused'; renderTreeScreen(); dom.pause.classList.remove('hidden'); dom.btnPause.textContent = '▶'; updateTutorialUI();
    clearInput(); camState.lookId = null;
    camState.lastPauseAt = performance.now();
    exitPointerLock();
  } else if (state === 'paused') {
    if (force === true) return;
    state = 'playing'; dom.pause.classList.add('hidden'); dom.btnPause.textContent = '⏸'; lastFrame = performance.now(); updateTutorialUI();
    if (!isTouchUi()) requestPointerLock();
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

function gainXp(e, amount) {
  if (!e || !e.alive || amount <= 0) return;
  // v148 : jeu rapide — XP joueur renforcé pour suivre le rythme des éliminations accélérées (bots inchangés).
  // Rééquilibrage : XP joueur ×1,333 pour la Lance, ×1,342 pour Spores, ×1,30 pour Gravité, afin de réduire l'écart de victoires et d'homogénéiser le niveau 9.
  // Seuils du joueur : Spores 1→2 à 85 XP et 8→9 à 805 XP (voir XP_PLAYER_SPORES_L2, XP_PLAYER_SPORES_L9) ; Gravité 8→9 à 560 XP ; Lance 8→9 à 785 XP.
  // (avant ces correctifs : ×1,25 pour la Lance, ×1,20 pour Spores et Gravité, seuil 8→9 à 760 pour tous).
  if (e.isPlayer) amount *= (e.spell === 'gravity' ? 1.30 : e.spell === 'spores' ? 1.342 : 1.333) * (1 + clamp((e.gearDef?.xpPct || 0) + (e.charKey === 'pip' ? 0.06 : 0), 0, 0.4));
  else amount *= 0.62;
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
      sfx('levelup');
      recalcMaxHp(e, 0.15);
      if (state === 'playing' || state === 'levelup') openTalentOffer();
    } else {
      for (let lv = oldLevel + 1; lv <= e.level; lv++) botPickForLevel(e, lv);
      recalcMaxHp(e, 0.18);
      if (e.np) e.np.lvl.textContent = `Nv ${e.level}`;
    }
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
  if (newLevel >= 9 && !b.ult) {
    b.ult = pick(tree.ultimates);
    b.ultCd = rand(3, 7);
    return;
  }
  const avail = tree.talents.filter((t) => canTakeTalent(b, t));
  if (avail.length && Math.random() < 0.82) {
    applySpellTalent(b, pick(avail).key);
    return;
  }
  const keys = BOT_BONUS_KEYS.filter((k) => (b.bonusStacks[k] || 0) < 3);
  if (keys.length) { const key = pick(keys); applyBonusPick(b, key, rollRarity(Math.max(6, b.level))); }
  else if (avail.length) applySpellTalent(b, pick(avail).key);
}

function makeSpellCard(p, exclude) {
  const tree = TALENT_TREES[p.spell];
  const list = tree.talents.filter((t) => canTakeTalent(p, t) && !exclude.has('s_' + t.key));
  if (!list.length) return null;
  const def = pick(list);
  const next = (p.upCount[def.key] || 0) + 1;
  const card = { id: 's_' + def.key, cat: 'spell', key: def.key, name: def.name, icon: def.icon, rarity: def.rarity, desc: frDecimals(def.desc(p, next)), catLabel: `Sort · ${SPELLS[p.spell].name}`, pips: { n: next, max: def.max } };
  exclude.add(card.id);
  return card;
}
function makeBonusCard(p, exclude) {
  const list = BONUS_KEYS.filter((k) => (p.bonusStacks[k] || 0) < (BONUS_DEFS[k].max || BONUS_MULT_MAX) && !exclude.has('b_' + k));
  if (!list.length) return null;
  const key = pick(list);
  const def = BONUS_DEFS[key];
  const ri = def.fixedRarity != null ? def.fixedRarity : rollRarity(p.level);
  const snap = snapshotTalentState(p);
  applyBonusPick(p, key, ri);
  const desc = frDecimals(def.desc(p, ri, p.bonusStacks[key]));
  restoreTalentState(p, snap);
  const next = (p.bonusStacks[key] || 0) + 1;
  const card = { id: 'b_' + key, cat: 'bonus', key, name: def.name, icon: def.icon, rarity: ri, desc, catLabel: 'Bonus commun', pips: { n: next, max: def.max || BONUS_MULT_MAX } };
  exclude.add(card.id);
  return card;
}
function makeHealCard(p, exclude, allowDup = false, suffix = '') {
  const id = 'heal' + suffix;
  if (!allowDup && exclude.has('heal')) return null;
  const ri = rollRarity(p.level);
  const pct = HEAL_PCT[ri];
  const amount = Math.round(pct * p.maxHp);
  const card = { id, cat: 'heal', key: 'heal', name: HEAL_NAMES[ri], icon: 'heal', rarity: ri, desc: `Rend ${Math.round(pct * 100)} % de vos PV max (${amount} PV).`, catLabel: 'Soin', pips: null };
  exclude.add(id);
  return card;
}
function makeUltimateCard(p, key, exclude) {
  const def = ULTIMATES[key];
  const id = 'u_' + key;
  if (exclude.has(id)) return null;
  exclude.add(id);
  return { id, cat: 'ultimate', key, name: def.name, icon: def.icon, rarity: 3, desc: frDecimals(def.desc(p)), catLabel: 'Ultime · Niveau 9', pips: { n: 1, max: 1 } };
}

function buildTalentOffer(p) {
  const cards = [], ids = new Set();
  const s0 = makeSpellCard(p, ids); if (s0) cards.push(s0);
  let guard = 0;
  while (cards.length < 3 && guard++ < 24) {
    let c = null;
    if (p.hp < p.maxHp * 0.72 && !ids.has('heal') && Math.random() < 0.5) c = makeHealCard(p, ids);
    if (!c) c = makeBonusCard(p, ids);
    if (!c) c = makeHealCard(p, ids);
    if (!c) c = makeSpellCard(p, ids);
    if (!c) c = makeHealCard(p, ids, true, '_' + cards.length);
    if (!c) break;
    cards.push(c);
  }
  return cards.slice(0, 3);
}
function buildUltimateOffer(p) {
  const cards = [], ids = new Set();
  for (const key of TALENT_TREES[p.spell].ultimates) { const c = makeUltimateCard(p, key, ids); if (c) cards.push(c); }
  return cards;
}

function armTalentGuard() {
  offerGuardUntil = performance.now() + TALENT_GUARD_MS;
  dom.talentCards.classList.add('arming');
  clearTimeout(armTimer);
  armTimer = setTimeout(() => dom.talentCards.classList.remove('arming'), TALENT_GUARD_MS + 30);
}

function presentTalentOffer() {
  const ultMode = player.level >= 9 && !player.ult;
  offerMode = ultMode ? 'ultimate' : 'normal';
  currentOffer = ultMode ? buildUltimateOffer(player) : buildTalentOffer(player);
  dom.levelup.dataset.mode = offerMode;
  dom.talentLevel.textContent = ultMode ? '9' : String(player.level);
  dom.talentTitle.textContent = ultMode ? 'Choisissez votre ultime' : 'Choisissez votre pouvoir';
  dom.talentSub.innerHTML = ultMode
    ? 'Une seule carte ultime pour toute la partie. Cliquez ou appuyez sur <b>1</b> ou <b>2</b>.'
    : 'Le temps est figé. Cliquez sur une carte ou appuyez sur <b>1</b>, <b>2</b> ou <b>3</b>.';
  dom.talentQueue.textContent = pendingLevelUps > 1 ? `Encore ${pendingLevelUps - 1} choix de talent après celui-ci` : '';
  if (tut.active && !ultMode && ((TUTORIAL_STEPS[tut.step] || {}).id === 'talent')) {
    dom.talentTitle.textContent = 'Choisissez votre premier talent';
    dom.talentSub.innerHTML = isTouchUi()
      ? 'Touchez une carte : elle renforce votre sort pour toute la partie.'
      : 'Choisissez une carte : elle renforce votre sort pour toute la partie. <b>Cliquez</b> ou appuyez sur <b>1</b>, <b>2</b> ou <b>3</b>.';
  }
  renderTalentOffer();
  armTalentGuard();
}

function openTalentOffer() {
  if (!player || pendingLevelUps <= 0) return;
  state = 'levelup';
  updateTutorialUI();
  dom.pause.classList.add('hidden');
  presentTalentOffer();
  dom.levelup.classList.remove('hidden');
  dom.reticle.classList.remove('active', 'enemy');
  clearInput(); camState.lookId = null;
  exitPointerLock(); // choix de talent : souris libérée sur PC
}

function renderTalentOffer() {
  dom.talentCards.innerHTML = '';
  dom.talentCards.classList.toggle('two', currentOffer.length === 2);
  currentOffer.forEach((card, i) => {
    const R = RARITIES[card.rarity];
    const btn = document.createElement('button');
    btn.type = 'button'; btn.className = `talent-card rarity-${R.css}`; btn.dataset.index = String(i); btn.dataset.cat = card.cat;
    btn.style.animationDelay = `${i * 0.06}s`;
    const pips = card.pips ? `<span>Rang ${card.pips.n}/${card.pips.max}</span><span class="tc-pips">${Array.from({ length: card.pips.max }, (_, k) => `<i class="${k < card.pips.n ? 'on' : ''}"></i>`).join('')}</span>` : '<span>Soin immédiat</span>';
    btn.innerHTML = `<span class="tc-key">${i + 1}</span><span class="tc-rarity">${R.label}</span><span class="tc-glyph">${talentIcon(card.icon)}</span><div class="tc-name">${card.name}</div><div class="tc-cat">${card.catLabel}</div><p class="tc-desc">${card.desc}</p><div class="tc-foot">${pips}</div>`;
    btn.addEventListener('click', () => chooseTalent(i));
    dom.talentCards.appendChild(btn);
  });
}

function applyCard(p, card) {
  const ri = card.rarity;
  if (card.cat === 'spell') {
    applySpellTalent(p, card.key);
  } else if (card.cat === 'ultimate') {
    p.ult = card.key; p.ultCd = 1.2; p.ultActiveT = 0;
    refreshSpellDerived(p);
    showToast(`Ultime obtenu : ${ULTIMATES[card.key].name} !`, 'gold');
    flashScreen('gold');
  } else if (card.cat === 'bonus') {
    applyBonusPick(p, card.key, ri);
    if (card.key === 'secondWind') showToast('Second souffle : vous reviendrez une fois à 30 % de vie.', 'gold');
  } else if (card.cat === 'heal') {
    p.hp = Math.min(p.maxHp, p.hp + Math.round(HEAL_PCT[ri] * p.maxHp));
  }
  p.dashCdMax = getDashMax(p);
}

function resolveTalentChoice(index, force = false) {
  if (state !== 'levelup') return false;
  if (!force && performance.now() < offerGuardUntil) return false;
  const card = currentOffer[index];
  if (!card) return false;
  applyCard(player, card);
  sfx('talent');
  pendingLevelUps = Math.max(0, pendingLevelUps - 1);
  if (pendingLevelUps > 0) {
    presentTalentOffer();
  } else {
    currentOffer = []; offerMode = 'normal';
    dom.levelup.classList.add('hidden');
    dom.talentCards.classList.remove('arming');
    state = 'playing';
    lastFrame = performance.now();
    if (wantsPointerLock()) requestPointerLock();
  }
  tutComplete('talent');
  if (tut.active) updateTutorialUI();
  updateHud(true);
  return true;
}
function chooseTalent(index) { return resolveTalentChoice(index, false); }

function getBuildTags(e) {
  const tags = [];
  const tree = TALENT_TREES[e.spell];
  if (e.ult && ULTIMATES[e.ult]) tags.push(`★ ${ULTIMATES[e.ult].name}`);
  for (const def of tree.talents) if (e.upCount[def.key]) tags.push(`${def.name} ×${e.upCount[def.key]}`);
  for (const key of BONUS_KEYS) if (e.bonusStacks[key]) tags.push(`${BONUS_DEFS[key].name} ×${e.bonusStacks[key]}`);
  return tags;
}

/* ---------- Écran d'arbre (pause) ---------- */
function renderTreeScreen() {
  if (!player || !dom.treeBranches) return;
  const p = player, tree = TALENT_TREES[p.spell];
  dom.treePanel.dataset.spell = p.spell;
  dom.treeSpellName.textContent = SPELLS[p.spell].name;
  dom.treeLevel.textContent = `Niveau ${p.level}`;
  const defByKey = {};
  for (const t of tree.talents) defByKey[t.key] = t;
  let html = '';
  for (const br of tree.branches) {
    html += `<div class="tree-branch"><div class="tree-branch-title">${br.name}</div><div class="tree-branch-nodes">`;
    br.talents.forEach((key, idx) => {
      const def = defByKey[key];
      const rank = p.upCount[key] || 0;
      const reqMet = !def.req || (p.upCount[def.req] || 0) >= 1;
      let status, statusLabel;
      if (rank >= def.max) { status = 'taken maxed'; statusLabel = 'MAX'; }
      else if (rank > 0) { status = 'taken'; statusLabel = 'PRIS'; }
      else if (reqMet) { status = 'available'; statusLabel = 'DISPO'; }
      else { status = 'locked'; statusLabel = 'VERROUILLÉ'; }
      const rk = rank > 0 ? rank : 1;
      const tip = `${def.name} — ${RARITIES[def.rarity].label} — ${frDecimals(def.desc(p, rk))}`;
      const pips = Array.from({ length: def.max }, (_, k) => `<i class="${k < rank ? 'on' : ''}"></i>`).join('');
      const reqLine = status === 'locked' ? `<div class="tn-req">Requiert : ${defByKey[def.req].name}</div>` : '';
      html += `<div class="tree-node ${status}" data-key="${key}" title="${tip}"><span class="tn-icon">${talentIcon(def.icon)}</span><div class="tn-info"><div class="tn-name">${def.name}</div><div class="tn-meta"><span>Rang ${rank}/${def.max}</span><span class="tn-pips">${pips}</span><span class="tn-status">${statusLabel}</span></div>${reqLine}</div></div>`;
      if (idx < br.talents.length - 1) html += '<span class="tree-link" aria-hidden="true">›</span>';
    });
    html += '</div></div>';
  }
  dom.treeBranches.innerHTML = html;
  let uhtml = '<div class="tree-ulti-head">Ultime · niveau 9</div>';
  for (const key of tree.ultimates) {
    const def = ULTIMATES[key];
    let status, label, note = '';
    if (p.ult === key) { status = 'taken'; label = 'CHOISI'; }
    else if (p.ult) { status = 'locked'; label = 'NON CHOISI'; note = '<div class="tn-req">Autre ultime choisi</div>'; }
    else if (p.level >= 9) { status = 'available'; label = 'DISPO'; }
    else { status = 'locked'; label = 'VERROUILLÉ'; note = '<div class="tn-req">Niveau 9 requis</div>'; }
    const tip = `${def.name} — Légendaire — ${frDecimals(def.desc(p))}`;
    uhtml += `<div class="tree-node tree-ult ${status}" title="${tip}"><span class="tn-icon">${talentIcon(def.icon)}</span><div class="tn-info"><div class="tn-name">${def.name}</div><div class="tn-meta"><span>Rang ${p.ult === key ? 1 : 0}/1</span><span class="tn-status">${label}</span></div>${note}</div></div>`;
  }
  dom.treeUltimates.innerHTML = uhtml;
  let bhtml = '';
  for (const key of BONUS_KEYS) {
    const n = p.bonusStacks[key] || 0;
    if (n > 0) {
      const def = BONUS_DEFS[key];
      const max = def.max || BONUS_MULT_MAX;
      bhtml += `<span class="tree-bonus" title="${def.name}">${talentIcon(def.icon)}${def.name}<b>×${n}${max > 1 ? '/' + max : ''}</b></span>`;
    }
  }
  dom.treeBonuses.innerHTML = bhtml || '<span class="tree-empty">Aucun bonus commun pris pour l’instant. Prenez-en au fil des niveaux.</span>';
}

/* =====================================================================
   INTERFACE : MENU, COLLECTION, INVENTAIRE, PARAMÈTRES, CONFIRMATION
   ===================================================================== */
function heroSvg(look, gear, spellKey) {
  // Silhouette originale en SVG : chapeau, cape, plastron d'armure et bâton colorés par la rareté de l'équipement.
  const famKey = familyForSpell(spellKey || selectedSpell);
  const eqW = gear.weapon, eqA = gear.armor, eqH = gear.hat;
  const wCol = eqW ? GEAR_RARITIES[eqW.rarity].color : '#aab5c4';
  const aCol = eqA ? GEAR_RARITIES[eqA.rarity].color : '#8d8271';
  const hCol = eqH ? GEAR_RARITIES[eqH.rarity].color : '#8d8271';
  const orbCol = GEAR_FAMILIES[famKey].css;
  let staffTip = '';
  if (famKey === 'obsidian') staffTip = `<path d="M199 44 L207 8 L215 44 Z" fill="${orbCol}" stroke="#1c1630" stroke-width="2"/><path d="M201 40 L232 30" stroke="${wCol}" stroke-width="4" stroke-linecap="round"/>`;
  else if (famKey === 'spores') staffTip = `<ellipse cx="207" cy="42" rx="24" ry="15" fill="#69e08e" stroke="#1c4a2c" stroke-width="2"/><rect x="202" y="48" width="10" height="14" rx="4" fill="#d9cba0"/><circle cx="198" cy="38" r="4" fill="#e9ffe0"/>`;
  else staffTip = `<circle cx="207" cy="46" r="15" fill="#1b2c4a" stroke="${orbCol}" stroke-width="3"/><ellipse cx="207" cy="46" rx="27" ry="9" fill="none" stroke="${wCol}" stroke-width="4"/>`;
  return `<svg class="hero-svg" viewBox="0 0 260 300" role="img" aria-label="Mage équipé">
    <ellipse cx="130" cy="284" rx="74" ry="11" fill="rgba(0,0,0,0.35)"/>
    <ellipse cx="130" cy="280" rx="54" ry="8" fill="none" stroke="${orbCol}" stroke-width="2.5" opacity="0.65"/>
    <path d="M96 268 C88 190 96 132 130 126 C164 132 172 190 164 268 Z" fill="${look.robe}" stroke="#081018" stroke-width="3"/>
    <path d="M130 140 L130 268" stroke="${look.robeDark}" stroke-width="10" opacity="0.55"/>
    <path d="M104 190 L156 190 L162 268 L98 268 Z" fill="${look.robeDark}" opacity="0.35"/>
    <path d="M104 138 C90 142 78 156 74 176 L98 184 C102 164 110 150 116 144 Z" fill="${look.robe}" stroke="#081018" stroke-width="3"/>
    <path d="M156 138 C170 142 182 156 186 176 L162 184 C158 164 150 150 144 144 Z" fill="${look.robe}" stroke="#081018" stroke-width="3"/>
    <path d="M90 132 C104 120 156 120 170 132 L180 158 C160 150 100 150 80 158 Z" fill="${aCol}" stroke="#081018" stroke-width="3"/>
    <circle cx="86" cy="152" r="20" fill="${aCol}" stroke="#081018" stroke-width="3"/>
    <circle cx="174" cy="152" r="20" fill="${aCol}" stroke="#081018" stroke-width="3"/>
    <circle cx="86" cy="152" r="8" fill="${look.accent}" stroke="#081018" stroke-width="2"/>
    <circle cx="174" cy="152" r="8" fill="${look.accent}" stroke="#081018" stroke-width="2"/>
    <path d="M112 168 L148 168 L142 214 L130 226 L118 214 Z" fill="${aCol}" stroke="#081018" stroke-width="3"/>
    <path d="M130 178 L138 196 L130 210 L122 196 Z" fill="${look.accent}" stroke="#081018" stroke-width="2"/>
    <rect x="118" y="100" width="24" height="26" rx="10" fill="${look.skin}" stroke="#081018" stroke-width="3"/>
    <circle cx="130" cy="88" r="32" fill="${look.skin}" stroke="#081018" stroke-width="3"/>
    <rect x="108" y="82" width="44" height="10" rx="5" fill="${look.robeDark}"/>
    <circle cx="117" cy="96" r="4" fill="#1a1010"/><circle cx="143" cy="96" r="4" fill="#1a1010"/>
    <circle cx="118.5" cy="94.5" r="1.4" fill="#fff"/><circle cx="144.5" cy="94.5" r="1.4" fill="#fff"/>
    <path d="M120 108 Q130 115 140 108" fill="none" stroke="#5a3026" stroke-width="2.6" stroke-linecap="round"/>
    <ellipse cx="130" cy="64" rx="62" ry="15" fill="${look.hat}" stroke="${hCol}" stroke-width="4"/>
    <path d="M100 60 C104 20 140 6 160 22 C148 24 144 40 160 60 Z" fill="${look.hat}" stroke="${hCol}" stroke-width="3.5"/>
    <ellipse cx="129" cy="61" rx="46" ry="8" fill="none" stroke="${look.accent}" stroke-width="4"/>
    <path d="M156 24 L170 8" stroke="${look.accent}" stroke-width="5" stroke-linecap="round"/>
    <g transform="rotate(8 190 160)">
      <rect x="186" y="46" width="8" height="228" rx="4" fill="${wCol}" stroke="#081018" stroke-width="2"/>
      <rect x="184" y="44" width="12" height="16" rx="4" fill="${wCol}"/>
      ${staffTip}
    </g>
    <circle cx="206" cy="70" r="30" fill="${orbCol}" opacity="0.12"/>
  </svg>`;
}
function charById(key) { return CHAR_MAP[key] || CHARACTERS[0]; }
function gearOfProfile() { return { weapon: itemById(profile.equipped.weapon), armor: itemById(profile.equipped.armor), hat: itemById(profile.equipped.hat) }; }
function gearLabel(it) { return it ? `<b style="color:${GEAR_RARITIES[it.rarity].color}">${itemName(it)}</b>` : '<i>Aucun</i>'; }

function refreshMenuUI() {
  if (!dom.menuHeroStage) return;
  const ch = charById(profile.selectedCharacter);
  const g = gearOfProfile();
  dom.menuHeroStage.innerHTML = heroSvg(ch.look, g, selectedSpell);
  dom.menuCharName.textContent = ch.name;
  dom.menuCharName.style.color = GEAR_RARITIES[ch.rarity].color;
  dom.menuCharPassive.textContent = ch.passive;
  dom.menuShards.textContent = String(profile.shards);
  dom.menuCollectionCount.textContent = `${profile.characters.length}/6`;
  dom.menuInventoryCount.textContent = `${profile.inventory.length} objet${profile.inventory.length > 1 ? 's' : ''}`;
  const r = profile.records;
  dom.menuRecord.textContent = r.games ? `${r.wins} victoire${r.wins > 1 ? 's' : ''} / ${r.games} partie${r.games > 1 ? 's' : ''} · niv. ${r.bestLevel}` : 'aucune partie';
  dom.menuGearSummary.innerHTML = `<span>${gearLabel(g.weapon)}</span><span>${gearLabel(g.armor)}</span><span>${gearLabel(g.hat)}</span>`;
  refreshSpellCards();
}

let confirmAction = null;
function hideConfirm() { if (dom.confirmModal) dom.confirmModal.classList.add('hidden'); confirmAction = null; }
function askConfirm(kicker, title, text, yesLabel, onYes) {
  dom.confirmKicker.textContent = kicker; dom.confirmTitle.textContent = title; dom.confirmText.textContent = text; dom.confirmYes.textContent = yesLabel || 'Confirmer';
  confirmAction = onYes; dom.confirmModal.classList.remove('hidden');
}
function closeSubPanels() {
  for (const el of [dom.collection, dom.inventory, dom.settings, dom.confirmModal]) if (el) el.classList.add('hidden');
  document.body.classList.remove('sub-open');
  confirmAction = null;
}
function openPanel(which) {
  closeSubPanels();
  document.body.classList.add('sub-open');
  if (which === 'collection') { dom.collection.classList.remove('hidden'); renderCollection(); }
  else if (which === 'inventory') { dom.inventory.classList.remove('hidden'); renderInventory(); }
  else { dom.settings.classList.remove('hidden'); syncSettingsUI(); }
}
function closePanel() { closeSubPanels(); refreshMenuUI(); }

/* ---------- Collection : 6 personnages, déblocage aux éclats ---------- */
let collectionSelected = null;
function renderCollection() {
  const selKey = collectionSelected && CHAR_MAP[collectionSelected] ? collectionSelected : profile.selectedCharacter;
  const ch = charById(selKey);
  const g = gearOfProfile();
  const rar = GEAR_RARITIES[ch.rarity];
  dom.collectionShards.textContent = String(profile.shards);
  dom.collectionStage.innerHTML = heroSvg(ch.look, g, selectedSpell);
  dom.collectionCharName.textContent = ch.name; dom.collectionCharName.style.color = rar.color;
  dom.collectionCharRarity.textContent = rar.label; dom.collectionCharRarity.style.color = rar.color; dom.collectionCharRarity.style.borderColor = rar.color;
  dom.collectionCharPassive.textContent = ch.passive;
  dom.collectionCharGear.innerHTML = `Équipé : ${gearLabel(g.weapon)} · ${gearLabel(g.armor)} · ${gearLabel(g.hat)}`;
  dom.collectionGrid.innerHTML = '';
  for (const c of CHARACTERS) {
    const owned = profile.characters.includes(c.key), active = profile.selectedCharacter === c.key;
    const cr = GEAR_RARITIES[c.rarity];
    const btn = document.createElement('button'); btn.type = 'button';
    btn.className = 'char-card' + (active ? ' active' : '') + (owned ? ' owned' : ' locked') + (collectionSelected === c.key ? ' selected' : '');
    btn.dataset.char = c.key; btn.style.setProperty('--rc', cr.color);
    btn.innerHTML = `<span class="cc-portrait">${heroSvg(c.look, g, selectedSpell).replace('class="hero-svg"', 'class="hero-svg mini"')}</span>` +
      `<span class="cc-body"><span class="cc-rar">${cr.label}</span><strong>${c.name}</strong><span class="cc-passive">${c.passive}</span>` +
      `<span class="cc-state">${active ? '✓ Équipé' : owned ? 'Débloqué — cliquer pour équiper' : `◆ ${c.cost} éclats pour débloquer`}</span></span>`;
    btn.addEventListener('click', () => {
      collectionSelected = c.key;
      if (!owned) {
        if (profile.shards >= c.cost) { if (unlockCharacter(c.key)) showToast(`${c.name} débloqué et équipé !`, 'gold'); }
        else showToast(`Il manque ${c.cost - profile.shards} éclats pour ${c.name}.`, 'danger');
      } else if (profile.selectedCharacter !== c.key) { selectCharacter(c.key); showToast(`${c.name} équipé.`, 'good'); }
      renderCollection(); refreshMenuUI();
    });
    dom.collectionGrid.appendChild(btn);
  }
}

/* ---------- Inventaire : comparaison stat par stat, équiper, recycler ---------- */
let invFilter = 'all', invSelected = null;
function statNumeric(it, key) {
  const st = itemStats(it); const k = String(key).split(':')[0];
  if (k === 'dmg') return st.dmg; if (k === 'focus') return st.focus; if (k === 'armor') return st.armor; if (k === 'hp') return st.hp; if (k === 'xp') return st.xp; if (k === 'crit') return st.crit;
  return 0;
}
function statCompareLines(it) {
  const cur = itemById(profile.equipped[it.slot]);
  const mine = itemStatLines(it), theirs = cur ? itemStatLines(cur) : [];
  return mine.map((line, idx) => {
    const other = theirs[idx];
    const delta = statNumeric(it, line.key) - (cur ? statNumeric(cur, other.key) : 0);
    return { label: line.label, text: line.text, cur: other ? other.text : '—', delta, better: delta > 0.001, worse: delta < -0.001 };
  });
}
function gearBonusesSummary() {
  const gb = computeGearBonuses();
  const rows = [
    ['Dégâts ' + SPELLS[selectedSpell].short, '+' + fmtPct(gb.dmgBySpell[selectedSpell] * 100)],
    ['Recharge des sorts', '−' + fmtPct(gb.focusPct * 100)],
    ['Réduction des dégâts', '+' + fmtPct(gb.armorPct * 100)],
    ['PV max', '+' + fmtPct(gb.hpPct * 100)],
    ['XP gagnée', '+' + fmtPct(gb.xpPct * 100)],
    ['Chance de critique', '+' + fmtPct(gb.critPct * 100)]
  ];
  if (gb.shieldCap > 0) rows.push(['Égide mythique', 'bouclier ' + gb.shieldCap]);
  if (gb.setFamily) rows.push([`Ensemble ${GEAR_FAMILIES[gb.setFamily].label} (${gb.setPieces} pièces)`, '+4 % dégâts, +2 % armure (inclus)']);
  return rows;
}
function renderInventory() {
  dom.inventoryShards.textContent = String(profile.shards);
  const eq = ITEM_SLOTS.map((slot) => {
    const it = itemById(profile.equipped[slot]);
    if (!it) return `<div class="eq-slot empty"><span class="eq-slot-label">${SLOT_LABELS[slot]}</span><span class="eq-slot-name">Aucun</span></div>`;
    const rar = GEAR_RARITIES[it.rarity];
    return `<div class="eq-slot" style="--rc:${rar.color}"><span class="eq-slot-label">${SLOT_LABELS[slot]}</span><strong class="eq-slot-name">${itemName(it)}</strong><span class="eq-slot-rar">${rar.label} · ${GEAR_FAMILIES[it.family].label}</span><span class="eq-slot-stats">${itemStatLines(it).map((l) => `${l.label} <b>${l.text}</b>`).join(' · ')}</span></div>`;
  }).join('');
  dom.invEquipped.innerHTML = `<h3>Équipé</h3>${eq}<h3>Bonus totaux <small>(plafonnés)</small></h3><div class="eq-totals">${gearBonusesSummary().map(([k, v]) => `<div><span>${k}</span><b>${v}</b></div>`).join('')}</div>`;
  for (const tab of dom.invTabs.querySelectorAll('.inv-tab')) tab.classList.toggle('active', tab.dataset.slot === invFilter);
  const sorted = profile.inventory.slice().sort((a, b) => (isEquipped(b) - isEquipped(a)) || (b.rarity - a.rarity) || ITEM_SLOTS.indexOf(a.slot) - ITEM_SLOTS.indexOf(b.slot));
  const list = sorted.filter((it) => invFilter === 'all' || it.slot === invFilter);
  if (!invSelected || !itemById(invSelected) || !list.some((it) => it.id === invSelected)) invSelected = list[0] ? list[0].id : null;
  dom.invList.innerHTML = '';
  for (const it of list) {
    const rar = GEAR_RARITIES[it.rarity], fam = GEAR_FAMILIES[it.family];
    const tile = document.createElement('button'); tile.type = 'button';
    tile.className = 'inv-item' + (invSelected === it.id ? ' selected' : '') + (isEquipped(it) ? ' equipped' : '');
    tile.dataset.id = it.id; tile.style.setProperty('--rc', rar.color);
    tile.innerHTML = `<span class="ii-dot" style="background:${rar.color}"></span><span class="ii-main"><strong>${itemName(it)}</strong><small>${SLOT_LABELS[it.slot]} · ${fam.label} · ${rar.label}${isEquipped(it) ? ' · équipé' : ''}</small></span><span class="ii-mult">×${String(rar.mult).replace('.', ',')}</span>`;
    tile.addEventListener('click', () => { invSelected = it.id; renderInventory(); });
    dom.invList.appendChild(tile);
  }
  if (!list.length) dom.invList.innerHTML = '<p class="inv-empty">Aucun objet ici. Éliminez des mages, ouvrez le coffre du sommet ou terminez une partie pour gagner du butin.</p>';
  renderInventoryCompare();
}
function renderInventoryCompare() {
  const it = invSelected ? itemById(invSelected) : null;
  if (!it) { dom.invCompare.innerHTML = '<p class="inv-empty">Choisissez un objet pour comparer ses statistiques avec l’équipement porté.</p>'; return; }
  const rar = GEAR_RARITIES[it.rarity], fam = GEAR_FAMILIES[it.family], eqd = isEquipped(it);
  const lines = statCompareLines(it).map((l) => {
    const cls = l.delta > 0.001 ? 'up' : l.delta < -0.001 ? 'down' : 'same';
    const arrow = l.delta > 0.001 ? '▲' : l.delta < -0.001 ? '▼' : '=';
    return `<div class="cmp-row ${cls}"><span class="cmp-label">${l.label}</span><span class="cmp-new">${l.text} <i>${arrow}</i></span><small>Porté : ${l.cur}</small></div>`;
  }).join('');
  dom.invCompare.innerHTML = `<div class="cmp-head" style="--rc:${rar.color}"><span class="cmp-rar">${rar.label} · ${fam.label}</span><strong>${itemName(it)}</strong><small>${SLOT_LABELS[it.slot]} · puissance ×${String(rar.mult).replace('.', ',')}</small></div>
    <div class="cmp-stats">${lines}</div>
    ${it.rarity === 4 ? `<div class="cmp-mythic"><b>Effet mythique</b>${MYTHIC_EFFECTS[it.slot]}</div>` : ''}
    <div class="cmp-actions">
      <button id="inv-equip" class="btn-primary small" type="button" ${eqd ? 'disabled' : ''}>${eqd ? 'Équipé' : 'Équiper'}</button>
      <button id="inv-recycle" class="btn-danger small" type="button" ${eqd ? 'disabled' : ''}>Recycler · ◆ ${recycleValue(it)}</button>
    </div>
    ${eqd ? '<small class="cmp-note">Objet porté : remplacez-le pour pouvoir le recycler.</small>' : ''}`;
  const eqBtn = $('inv-equip'), rcBtn = $('inv-recycle');
  if (eqBtn) eqBtn.addEventListener('click', () => { if (equipItem(it.id)) { showToast(`${itemName(it)} équipé.`, 'good'); renderInventory(); refreshMenuUI(); } });
  if (rcBtn) rcBtn.addEventListener('click', () => {
    const doRecycle = () => {
      const label = itemName(it), v = recycleItem(it.id);
      if (v > 0) { showToast(`${label} recyclé : +${v} éclats.`, 'gold'); invSelected = null; renderInventory(); refreshMenuUI(); }
    };
    if (it.rarity >= 2) askConfirm('RECYCLAGE', `Recycler ${itemName(it)} ?`, `Cet objet ${rar.label} sera détruit et rapportera ${recycleValue(it)} éclats. Action définitive.`, 'Recycler', doRecycle);
    else doRecycle();
  });
}

/* ---------- Paramètres ---------- */
function syncSettingsUI() {
  const s = profile.settings;
  dom.setSens.value = s.sens; dom.valSens.textContent = Number(s.sens).toFixed(2).replace('.', ',');
  dom.setFov.value = s.fov; dom.valFov.textContent = s.fov + '°';
  dom.setAssist.value = s.aimAssist; dom.valAssist.textContent = Math.round(s.aimAssist * 100) + ' %';
  dom.setInvert.checked = s.invertY; dom.setShake.checked = s.shake; dom.setBob.checked = s.bob; dom.setQuality.value = s.quality;
  if (dom.setVolume) { dom.setVolume.value = s.volume; dom.valVolume.textContent = Math.round(s.volume * 100) + ' %'; dom.setMute.checked = !!s.mute; }
}

/* ---------- Fin de partie ---------- */
function ordinal(n) { return n === 1 ? '1er' : `${n}e`; }
function endGame(victory, cause) {
  if (state === 'victory' || state === 'defeat') return;
  state = victory ? 'victory' : 'defeat';
  sfx(victory ? 'victory' : 'defeat');
  if (tut.active) { tut.active = false; updateTutorialUI(); }
  clearInput(); camState.lookId = null;
  exitPointerLock();
  dom.btnFire.classList.remove('pressed');
  dom.reticle.classList.remove('active', 'enemy');
  dom.pulseAlert.classList.remove('show'); dom.mistEdge.classList.remove('outside');
  const time = gameTime, level = player.level, kills = killCount, rank = victory ? 1 : playerRank;
  // Éclats gagnés uniquement en jouant + butin de fin de partie selon l'altitude la plus haute atteinte.
  const shBase = 14, shRank = Math.round((20 - rank) * 2.2), shKills = kills * 5, shLevel = level * 3, shWin = victory ? 40 : 0;
  const shardGain = Math.max(5, shBase + shRank + shKills + shLevel + shWin);
  profile.shards += shardGain;
  const maxAlt = clamp(player.maxAltReached || 0, 0, 2);
  const lootCount = 1 + (victory ? 1 : 0) + (kills >= 5 ? 1 : 0);
  const loot = [];
  for (let i = 0; i < lootCount; i++) loot.push(rollGearItem(maxAlt));
  const lootBest = loot.slice().sort((a, b) => b.rarity - a.rarity)[0];
  endStats = { victory, time, level, kills, rank, cause, tags: getBuildTags(player), spell: player.spell, shards: shardGain, loot: loot.map((it) => ({ name: itemName(it), rarity: it.rarity })) };
  profile.records.games++; if (victory) profile.records.wins++; profile.records.kills += kills;
  profile.records.bestLevel = Math.max(profile.records.bestLevel || 1, level);
  profile.records.bestTime = Math.max(profile.records.bestTime || 0, time);
  profile.records.bestRank = Math.min(profile.records.bestRank || 20, rank); saveProfile();
  dom.resultModal.classList.toggle('defeat', !victory);
  dom.resultCrest.textContent = victory ? '♛' : '✦';
  dom.resultKicker.textContent = victory ? 'DERNIER MAGE DEBOUT' : 'ÉLIMINÉ DANS L’ARÈNE';
  dom.resultTitle.textContent = victory ? 'Victoire !' : 'Défaite';
  dom.resultSubtitle.textContent = victory ? 'Vous avez conquis l’île d’Ether. Les trois altitudes et la brume n’ont pas eu raison de vous.' : (cause || 'La brume et les autres mages ont eu raison de vous.');
  dom.resultRank.textContent = `${ordinal(rank)} / 20`;
  dom.resultKills.textContent = String(kills);
  dom.resultLevel.textContent = String(level);
  dom.resultTime.textContent = fmtTime(time);
  if (dom.resultShards) dom.resultShards.textContent = `+${shardGain} ◆`;
  if (dom.resultShardsDetail) dom.resultShardsDetail.textContent = `Calcul : base ${shBase} + classement ${shRank} + élims ${shKills} + niveau ${shLevel}${shWin ? ` + victoire ${shWin}` : ''} = ${shardGain} éclats`;
  if (dom.resultLoot) {
    dom.resultLoot.textContent = lootBest ? `${itemName(lootBest)} (${GEAR_RARITIES[lootBest.rarity].label})${loot.length > 1 ? ` +${loot.length - 1}` : ''}` : 'Aucun';
    dom.resultLoot.style.color = lootBest ? GEAR_RARITIES[lootBest.rarity].color : '';
  }
  dom.resultBuild.innerHTML = '';
  if (endStats.tags.length) { for (const t of endStats.tags.slice(0, 10)) { const s = document.createElement('span'); s.textContent = t; dom.resultBuild.appendChild(s); } }
  else { const s = document.createElement('span'); s.textContent = SPELLS[player.spell].name; dom.resultBuild.appendChild(s); }
  dom.levelup.classList.add('hidden'); dom.pause.classList.add('hidden');
  dom.result.classList.remove('hidden');
}

/* ---------- HUD ---------- */
/* Cache du HUD : n'écrit dans le DOM que lorsque la valeur change (évite des dizaines de recalculs de style par seconde). */
const hudCache = {};
function hudText(key, el, val, force) { if (force || hudCache[key] !== val) { hudCache[key] = val; el.textContent = val; } }
function hudWidth(key, el, val, force) { if (force || hudCache[key] !== val) { hudCache[key] = val; el.style.width = val; } }
function hudClass(key, el, cls, on, force) { if (force || hudCache[key] !== on) { hudCache[key] = on; el.classList.toggle(cls, on); } }
function hudVar(key, el, prop, val, force) { if (force || hudCache[key] !== val) { hudCache[key] = val; el.style.setProperty(prop, val); } }
function updateHud(force = false) {
  if (!player) return;
  const p = player;
  hudText('level', dom.hudLevel, String(p.level), force);
  const hpPct = clamp(p.hp / p.maxHp, 0, 1) * 100;
  hudWidth('hpW', dom.hudHpFill, hpPct.toFixed(1) + '%', force);
  const shieldPct = clamp(p.shield / p.maxHp, 0, 1) * 100;
  hudWidth('shW', dom.hudShieldFill, (p.shield > 0 ? Math.max(shieldPct, 1.5) : 0) + '%', force);
  hudText('hpT', dom.hudHpText, `${Math.ceil(p.hp)} / ${p.maxHp}${p.shield > 0.5 ? ` (+${Math.round(p.shield)})` : ''}`, force);
  hudClass('hpLow', dom.hpBar, 'low', hpPct < 30, force);
  const xpNeedNow = xpNeedFor(p, p.level);
  hudWidth('xpW', dom.hudXpFill, (p.level >= MAX_LEVEL ? 100 : clamp(p.xp / xpNeedNow, 0, 1) * 100).toFixed(1) + '%', force);
  hudText('xpT', dom.hudXpText, p.level >= MAX_LEVEL ? 'Niveau max' : `${Math.floor(p.xp)} / ${xpNeedNow}`, force);
  hudText('kills', dom.hudKills, String(killCount), force);
  hudText('alive', dom.hudAlive, String(aliveCount), force);
  hudText('time', dom.hudTime, fmtTime(gameTime), force);
  const zone = ZONES[p.alt];
  hudText('zone', dom.hudZone, zone.name, force); hudText('altTag', dom.hudAltTag, zone.tag, force);
  hudText('spell', dom.hudSpellMini, SPELLS[p.spell].short, force);
  if (force || hudCache.alt !== p.alt) { hudCache.alt = p.alt; for (const chip of dom.altChips) chip.classList.toggle('active', Number(chip.dataset.alt) === p.alt); }
  const left = Math.max(0, mist.nextShrinkAt - gameTime);
  const lastPhase = mist.phase >= MIST_SEQ.length - 1;
  const nextR = mist.phase < MIST_SEQ.length - 1 ? MIST_SEQ[mist.phase + 1] : mist.current;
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
    // Même rayon annoncé et affiché : rayon actuel → rayon cible pendant l'avertissement et le rétrécissement.
    const radTxt = shrinking ? `Rayon ${Math.round(mist.current)} → ${Math.round(mist.to)} m` : warnWin ? `Rayon ${Math.round(mist.current)} → ${Math.round(nextR)} m` : `Rayon ${Math.round(mist.current)} m`;
    hudText('mistR', dom.hudMistRadius, radTxt, force);
    hudClass('mistWarn', dom.mistLine, 'warn', warnWin || pRadius > mist.current, force);
    let alertTxt = '', alertDanger = false;
    if (p.alive) {
      if (pRadius > mist.current) { alertTxt = `⚠ Hors zone sûre — revenez dans le cercle (rayon ${Math.round(mist.current)} m)`; alertDanger = true; }
      else if (shrinking) alertTxt = `La brume se referme · ${radTxt.replace('Rayon ', 'rayon ')}`;
      else if (lastPhase) alertTxt = '⚠ Brume finale — repliez-vous au centre';
      else if (warnWin) alertTxt = `⚠ Brume dans ${fmtTime(left)} · prochain rayon ${Math.round(nextR)} m`;
    }
    hudText('mistAlert', dom.mistAlertText, alertTxt, force);
    hudClass('mistAlertShow', dom.mistAlert, 'show', !!alertTxt, force);
    hudClass('mistAlertDanger', dom.mistAlert, 'danger', alertDanger, force);
  }
  const maxCharges = p.b.dashMaxCharges || 1;
  const dashAvail = (p.dashCharges || 0) > 0;
  const dashFrac = p.dashCd > 0 ? clamp(1 - p.dashCd / p.dashCdMax, 0, 1) : 1;
  hudClass('dashReady', dom.dashIndicator, 'ready', dashAvail, force);
  const cdDeg = `${(p.dashCd > 0 ? (1 - dashFrac) * 360 : 0).toFixed(0)}deg`;
  hudVar('dashDeg', dom.dashRingFill, '--cd', cdDeg, force);
  hudVar('dashDegT', dom.touchDashCd, '--cd', cdDeg, force);
  hudText('dashText', dom.dashText, maxCharges > 1 ? (dashAvail ? `Prêt ×${p.dashCharges}` : `${p.dashCd.toFixed(1)} s`) : (p.dashCd > 0 ? `${p.dashCd.toFixed(1)} s` : 'Prêt'), force);
  // Ligne ultime (HUD)
  if (p.ult && ULTIMATES[p.ult]) {
    const ud = ULTIMATES[p.ult];
    if (force || hudCache.ultKey !== p.ult) { hudCache.ultKey = p.ult; dom.ultIco.innerHTML = talentIcon(ud.icon); }
    hudText('ultName', dom.ultName, ud.name, force);
    let ultCls = 'cool', ultStatus;
    if (p.ultActiveT > 0) { ultStatus = 'EN COURS'; ultCls = 'active'; }
    else if (p.ultCd > 0.05) { ultStatus = `${p.ultCd.toFixed(1)} s`; }
    else { ultStatus = 'Prêt'; ultCls = 'ready'; }
    if (force || hudCache.ultCls !== ultCls) { hudCache.ultCls = ultCls; dom.ultLine.classList.remove('locked', 'active', 'ready'); dom.ultLine.classList.add(ultCls); }
    hudText('ultStatus', dom.ultStatus, ultStatus, force);
  } else {
    if (force || hudCache.ultKey !== '') { hudCache.ultKey = ''; dom.ultIco.innerHTML = talentIcon('critMass'); }
    hudText('ultName', dom.ultName, 'Ultime au niveau 9', force);
    hudText('ultStatus', dom.ultStatus, `Niv. ${Math.min(9, p.level)}/9`, force);
    if (force || hudCache.ultCls !== 'locked') { hudCache.ultCls = 'locked'; dom.ultLine.classList.add('locked'); dom.ultLine.classList.remove('active', 'ready'); }
  }
  const outside = !tut.active && p.alive && dist2d(p.x, p.z, 0, 0) > mist.current;
  hudClass('outside', dom.mistEdge, 'outside', outside, force);
  hudClass('vignette', dom.vignette, 'low', p.alive && p.hp / p.maxHp < 0.3, force);
  hudClass('pulse', dom.pulseAlert, 'show', !tut.active && p.alive && p.alt === 2 && pulse.warn, force);
}
/* Marqueurs discrets : flèche vers la zone sûre et vers le groupe de cristaux le plus intéressant. */
function angleToward(dx, dz) {
  const cy = Math.cos(camState.yaw), sy = Math.sin(camState.yaw);
  return Math.atan2(-dx * cy + dz * sy, dx * sy + dz * cy) * 180 / Math.PI;
}
function updateHudMarkers() {
  const active = state === 'playing' && !!player && player.alive && !tut.active && !rotatingNow();
  // --- Zone sûre ---
  let safeShow = false, safeTxt = '', safeDanger = false, safeAng = 0;
  if (active) {
    const r = Math.hypot(player.x, player.z);
    const left = Math.max(0, mist.nextShrinkAt - gameTime);
    const nextR = mist.phase < MIST_SEQ.length - 1 ? MIST_SEQ[mist.phase + 1] : mist.current;
    const outside = r > mist.current;
    const preWarn = mist.phase === 0 && left <= 10 && r > nextR - 1.5;
    if (outside || preWarn || r > mist.current - 5) {
      safeShow = true; safeDanger = outside;
      safeAng = angleToward(-player.x, -player.z);
      safeTxt = outside ? `Hors zone · centre à ${Math.round(r)} m` : `Zone sûre · centre à ${Math.round(r)} m`;
    }
  }
  if (dom.safeMarker) {
    dom.safeMarker.classList.toggle('hidden', !safeShow);
    dom.safeMarker.classList.toggle('danger', safeDanger);
    if (safeShow) {
      dom.safeMarkerArrow.style.transform = `rotate(${safeAng.toFixed(0)}deg)`;
      if (dom.safeMarkerText.textContent !== safeTxt) dom.safeMarkerText.textContent = safeTxt;
    }
  }
  // --- Cristaux : groupe le plus intéressant (densité, traînée, distance), toutes altitudes ---
  let cryShow = false, cryTxt = '', cryAng = 0, cryAlt = '';
  if (active) {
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
    // v147 : si un groupe d'un autre étage est nettement plus intéressant (ou aucun cristal sur l'étage),
    // le marqueur y guide avec une flèche ▲ (monter) ou ▼ (descendre) vers la rampe / le portail.
    for (let alt = 0; alt < 3; alt++) {
      if (alt === player.alt || !bestByAlt[alt]) continue;
      if (!chosen || (bestByAlt[alt].score > chosen.score + 18 && bestByAlt[alt].d < 30)) { chosenAlt = alt; chosen = bestByAlt[alt]; }
    }
    if (chosen) {
      cryShow = true;
      if (chosenAlt === player.alt) {
        cryAng = angleToward(chosen.p.x - player.x, chosen.p.z - player.z);
        cryTxt = `Cristaux ×${chosen.cnt} · ${Math.round(chosen.d)} m`;
      } else {
        let gx = 0, gz = 0, found = false, bd = Infinity;
        for (const rp of RAMPS) {
          if (chosenAlt > player.alt && rp.from === player.alt && rp.to === chosenAlt) { const d = dist2d(player.x, player.z, rp.bx, rp.bz); if (d < bd) { bd = d; gx = rp.bx; gz = rp.bz; found = true; } }
          if (chosenAlt < player.alt && rp.to === player.alt && rp.from === chosenAlt) { const d = dist2d(player.x, player.z, rp.tx, rp.tz); if (d < bd) { bd = d; gx = rp.tx; gz = rp.tz; found = true; } }
        }
        for (const pt of PORTALS) {
          if (chosenAlt > player.alt && pt.alt === player.alt && pt.toAlt === chosenAlt) { const d = dist2d(player.x, player.z, pt.x, pt.z); if (d < bd) { bd = d; gx = pt.x; gz = pt.z; found = true; } }
        }
        cryAng = angleToward(gx - player.x, gz - player.z);
        cryAlt = chosenAlt > player.alt ? '▲' : '▼';
        cryTxt = `Cristaux ×${chosen.cnt} · ${chosenAlt > player.alt ? 'monter' : 'descendre'} · ${Math.round(chosen.d)} m`;
      }
    }
  }
  if (dom.crystalMarker) {
    dom.crystalMarker.classList.toggle('hidden', !cryShow);
    if (cryShow) {
      dom.crystalMarkerArrow.style.transform = `rotate(${cryAng.toFixed(0)}deg)`;
      if (dom.crystalMarkerText.textContent !== cryTxt) dom.crystalMarkerText.textContent = cryTxt;
      if (dom.crystalMarkerAlt) {
        dom.crystalMarkerAlt.textContent = cryAlt;
        dom.crystalMarkerAlt.classList.toggle('hidden', !cryAlt);
      }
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
function rampBlocked(alt, x, z) {
  for (const r of RAMPS) {
    if (r.from !== alt && r.to !== alt) continue;
    const c = rampCoords(r, x, z);
    if (c.lat > r.w / 2 + 0.25) continue;
    if (r.from === alt && c.s > RAMP_ATTACH_BOTTOM && c.s < 1.02) return true;
    if (r.to === alt && c.s > -0.02 && c.s < RAMP_ATTACH_TOP) return true;
  }
  return false;
}
function surfaceY(alt, x, z) {
  for (const r of RAMPS) {
    if (r.from !== alt && r.to !== alt) continue;
    const c = rampCoords(r, x, z);
    if (c.s > 0 && c.s < 1 && c.lat < r.w / 2) return lerp(r.y0, r.y1, c.s);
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
  const rr = Math.hypot(e.x, e.z);
  if (LEVEL_R[alt] - rr < d) return true;
  if (alt < 2 && rr - LEVEL_INNER[alt] < d) return true;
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
      } else {
        const s = clamp(c.s, 0, 1); const lat = clamp(c.latSigned, -(r.w / 2 - 0.38), r.w / 2 - 0.38);
        e.onRamp = r; e.x = r.bx + r.hx * (s * r.len) + r.hz * lat; e.z = r.bz + r.hz * (s * r.len) - r.hx * lat; e.y = lerp(r.y0, r.y1, s);
        return;
      }
    }
    // Les bots n'accrochent une rampe que par le bas : ils ne redescendent jamais par erreur.
    if (r.to === e.alt && !e.ai && c.s >= RAMP_ATTACH_TOP && c.s <= 1.05) {
      const s = Math.min(c.s, 1); const lat = clamp(c.latSigned, -(r.w / 2 - 0.38), r.w / 2 - 0.38);
      e.onRamp = r; e.x = r.bx + r.hx * (s * r.len) + r.hz * lat; e.z = r.bz + r.hz * (s * r.len) - r.hx * lat; e.y = lerp(r.y0, r.y1, s);
      return;
    }
  }
  // 3) Sol : obstacles, rampes surélevées, bords
  // Sécurité anti-blocage : si l'entité se trouve déjà dans l'emprise d'une rampe sans être dessus
  // (glissement, dash, projection), on la laisse ressortir au lieu de la figer sur place.
  const alreadyInRamp = rampBlocked(e.alt, e.x, e.z);
  if (!alreadyInRamp && rampBlocked(e.alt, nx, nz)) {
    if (!rampBlocked(e.alt, nx, e.z)) nz = e.z;
    else if (!rampBlocked(e.alt, e.x, nz)) nx = e.x;
    else { nx = e.x; nz = e.z; }
  }
  let p = pushOutObstacles(e.alt, nx, nz, e.radius);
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

/* ---------- Effets visuels ---------- */
function spawnRing(x, y, z, color, fromR, toR, dur = 0.45, opts = {}) {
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
function applyPoison(target, stacks, source, duration = 3.2) {
  if (!target.alive || !source) return;
  target.poisonStacks = Math.min(5, target.poisonStacks + stacks);
  target.poisonTime = Math.max(target.poisonTime, duration);
  target.poisonSrc = source; target.poisonSrcId = source.id;
  const scale = powerScale(source) * (1 + (source.up.potencyPct || 0));
  target.poisonDps = 2.6 * scale;
  target.poisonLeech = source.up.leechPct || 0;
  if (target.poisonTick <= 0) target.poisonTick = 0.45;
}

const dmgTotals = {};
function trackDamage(kind, dealt, caster) { if (dealt > 0 && (!caster || caster.isPlayer)) dmgTotals[kind] = (dmgTotals[kind] || 0) + dealt; }
function hitWithEffects(caster, target, baseAmount, opts = {}) {
  if (!target.alive || !caster) return 0;
  let amount = baseAmount, crit = false;
  const kind = opts.kind || 'other';
  caster._lastHitDist = dist2d(caster.x, caster.z, target.x, target.z);
  amount *= damageMultFor(caster, kind);
  const critChance = playerCritOf(caster);
  if (opts.canCrit !== false && critChance > 0 && Math.random() < critChance) { amount *= (caster.b.critMult || 1.75); crit = true; }
  const dealt = applyDamage(target, amount, caster, { ...opts, crit });
  trackDamage(kind, dealt, caster);
  if (dealt > 0 && caster.isPlayer && target !== caster) { showHitmarker(crit); sfx('hit', { minGap: 55 }); }
  if (crit && target.alive) spawnRing(target.x, surfaceY(target.alt, target.x, target.z) + 1.4, target.z, 0xffe18a, 0.3, 1.8, 0.3, { opacity: 0.9, additive: true });
  if (target.alive && opts.canPoison !== false && caster.b.poisonChance > 0 && Math.random() < caster.b.poisonChance) applyPoison(target, 1, caster, 3.2);
  return dealt;
}

function applyDamage(target, rawAmount, source, opts = {}) {
  if (!target.alive || rawAmount <= 0) return 0;
  if (target.invuln > 0) return 0; // invulnérabilité réelle : dash, second souffle, arrivée sur un étage, chute
  let amount = rawAmount;
  // Voile toxique : un ennemi empoisonné par le porteur du talent inflige moins de dégâts.
  if (source && source.poisonStacks > 0) {
    const w = (source.poisonSrc && source.poisonSrc.up.weakenPct) || 0;
    if (w > 0) amount *= 1 - w;
  }
  if (source && !source.isPlayer) {
    // Duels entre bots : plus létaux en début de partie (les premiers éliminés tombent avant 2 min),
    // puis adoucis pour que l'arène reste peuplée jusqu'aux dernières minutes.
    const earlyK = clamp((gameTime - 105) / 50, 0, 1);
    const bvb = BOT_VS_BOT + (0.04 - BOT_VS_BOT) * (1 - earlyK);
    if (target.isPlayer) {
      // v147 : début de partie moins punitif — bots → joueur à 50 % des dégâts à t=0, 100 % à 60 s (bots↔bots inchangés).
      const spawnGuard = 0.5 + 0.5 * clamp(gameTime / 60, 0, 1);
      amount *= BOT_TO_PLAYER * spawnGuard;
    } else amount *= bvb;
  }
  const totalArmor = playerArmorOf(target);
  if (totalArmor > 0) amount *= 1 - totalArmor;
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
      if (wx != null && dmgKind !== 'fall') showDamageArc(wx, wz);
      showDamageNumber(amount, dmgKind, label, wx, wz, wy);
      showLastDamage(label, amount, dmgKind);
      flashDamage();
    }
    if (target.b.shieldCap > 0 && target.shield < target.b.shieldCap) target.shieldRecharge = target.b.shieldRechargeTime;
  } else if (source && source.isPlayer && amount > 0.3) {
    // v147 : chiffres de dégâts infligés aux ennemis (throttle par cible pour les dégâts continus).
    const now = performance.now();
    if (!target._lastDmgNumAt || now - target._lastDmgNumAt > 140) {
      target._lastDmgNumAt = now;
      showEnemyDamageNumber(amount, !!opts.crit, target.x, target.z, surfaceY(target.alt, target.x, target.z) + 2.2);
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
    spawnRing(target.x, surfaceY(target.alt, target.x, target.z) + 0.14, target.z, 0xffd67d, 0.4, 3.2, 0.45, { opacity: 0.9, additive: true });
    return amount;
  }
  if (target.hp <= 0) { target.hp = 0; killEntity(target, source, opts); }
  return amount;
}

function spawnKillCrystals(target, extra = 0, owner = null) {
  const n = 2 + (target.level >= 6 ? 1 : 0) + extra;
  for (let i = 0; i < n; i++) {
    const a = Math.random() * TAU, off = rand(0.9, 2.4);
    const pt = findSafeDropPoint(target.alt, target.x + Math.cos(a) * off, target.z + Math.sin(a) * off);
    // v148 : les cristaux d'une élimination du joueur sont marqués à son nom (attirés de plus loin).
    spawnPickup(target.alt, pt.x, pt.z, 5 + target.level * 0.8, { temp: true, owner });
  }
}

function killEntity(target, source, opts = {}) {
  if (!target.alive) return;
  // Second souffle (légendaire, 1 seule fois) : le joueur revit avec 30 % de vie.
  if (target.isPlayer && target.secondWind && !target.secondWindUsed) {
    target.secondWindUsed = true;
    target.hp = Math.round(target.maxHp * 0.30);
    target.poisonStacks = 0; target.poisonTime = 0; target.slowTime = 0;
    target.invuln = Math.max(target.invuln, 2.0);
    target.flash = 0.5; target.noDamageT = 0;
    const gy = surfaceY(target.alt, target.x, target.z);
    spawnRing(target.x, gy + 0.15, target.z, 0xffd67d, 0.5, 5.5, 0.8, { opacity: 0.95, additive: true });
    spawnRing(target.x, gy + 0.15, target.z, 0xfff3d1, 3.6, 0.5, 0.6, { opacity: 0.9 });
    spawnRing(target.x, gy + 0.15, target.z, 0x8ff5ff, 0.5, 3.6, 0.65, { opacity: 0.8, additive: true });
    const beam = new THREE.Mesh(new THREE.CylinderGeometry(0.75, 1.4, 14, 14, 1, true), basic(0xffe2a1, { transparent: true, opacity: 0.62, side: THREE.DoubleSide, depthWrite: false, blending: THREE.AdditiveBlending }));
    beam.position.set(target.x, gy + 7, target.z); fxGroup.add(beam);
    beams.push({ mesh: beam, life: 1.1, maxLife: 1.1, core: beam, outer: null, tip: null });
    const burst = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex, color: 0xffe6b0, transparent: true, opacity: 0.95, depthWrite: false, blending: THREE.AdditiveBlending }));
    burst.position.set(target.x, gy + 1.4, target.z); burst.scale.set(3, 3, 1); fxGroup.add(burst);
    effects.push({ mesh: burst, life: 0.85, dur: 0.85, fromR: 3, toR: 9, opacity: 0.95, rise: 0.6 });
    flashScreen('gold'); cameraShake = 1;
    showToast('Second souffle ! Vous revenez avec 30 % de vie.', 'gold');
    return;
  }
  const rankAtDeath = aliveCount;
  target.alive = false; target.hp = 0; aliveCount = Math.max(0, aliveCount - 1);
  target.dashT = 0; target.onRamp = null; target.mesh.visible = false;
  if (target.np) { target.np.root.remove(); target.np = null; }
  const sy = surfaceY(target.alt, target.x, target.z);
  const deathColor = target.isPlayer ? 0x8ff5ff : (TIERS[target.tier]?.hex || 0xffffff);
  spawnRing(target.x, sy + 0.14, target.z, deathColor, 0.5, 4.2, 0.65, { opacity: 0.85 });
  if (target.isPlayer) {
    playerRank = rankAtDeath;
    let cause;
    if (opts.kind === 'mist') cause = 'La brume extérieure vous a consumé.';
    else if (opts.kind === 'trap') cause = 'Un piège runique vous a foudroyé sur les Terrasses.';
    else if (opts.kind === 'pulse') cause = 'La pulse de brume du Sommet d’Aether vous a terrassé.';
    else if (source) cause = `Éliminé par ${source.name} (${SPELLS[source.spell]?.short || 'sort'}).`;
    else cause = 'Éliminé dans l’arène.';
    endGame(false, cause);
    return;
  }
  if (source && source.alive) {
    source.frenzyTime = 4.5;
    addKillFeed(source, target, source.isPlayer);
    if (source.isPlayer) {
      sfx('kill');
      killCount++; source.kills++;
      showToast(target.tier === 'legende' ? '♛ Vesper, la Légende, est tombée !' : `${target.name} éliminé !`, 'gold');
      if ((source.up.soulHeal || 0) > 0) source.hp = Math.min(source.maxHp, source.hp + source.up.soulHeal * source.maxHp);
      // Butin : une élimination peut déposer un objet d'équipement de l'altitude (Commun/Rare en bas...).
      source.killsLooted = source.killsLooted || 0;
      if (Math.random() < 0.24) {
        const it = rollGearItem(target.alt); source.killsLooted++;
        showToast(`Butin : ${itemName(it)} (${GEAR_RARITIES[it.rarity].label})`, 'gold');
      }
    }
    const xpGain = Math.round((12 + target.level * 5) * ALT_XP_MULT[target.alt]);
    gainXp(source, xpGain);
  } else {
    addKillFeed(null, target, false, opts.kind);
  }
  const extraLoot = source && source.isPlayer && source.b.lootDropChance > 0 && Math.random() < source.b.lootDropChance ? 1 : 0;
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
function aimAssistDir(e, dir) {
  // Aide légère et réglable (téléphone uniquement) : attire le tir vers l'ennemi le plus proche du centre de l'écran.
  if (!e.isPlayer || !isTouchUi()) return dir;
  const assist = clamp(profile.settings.aimAssist, 0, 1);
  if (assist <= 0.01) return dir;
  let best = null, bestAng = 0.16 + assist * 0.09;
  const oy = (e.y || 0) + (e.airY || 0) + EYE_H;
  for (const t of combatants) {
    if (!t.alive || t === e || t.alt !== e.alt) continue;
    const tx = t.x - e.x, ty = (t.y + 1.1) - oy, tz = t.z - e.z;
    const td = Math.hypot(tx, ty, tz);
    if (td > 28 || td < 1.2) continue;
    if (!hasLineOfSight(e.alt, e.x, e.z, t.x, t.z)) continue;
    const dot = clamp((tx * dir.x + ty * dir.y + tz * dir.z) / td, -1, 1);
    const ang = Math.acos(dot);
    if (ang < bestAng) { bestAng = ang; best = { x: tx / td, y: ty / td, z: tz / td }; }
  }
  if (!best) return dir;
  const k = assist * clamp(1 - bestAng / 0.3, 0.25, 1);
  const x = lerp(dir.x, best.x, k), y = lerp(dir.y, best.y, k), z = lerp(dir.z, best.z, k);
  const l = Math.hypot(x, y, z) || 1;
  return { x: x / l, y: y / l, z: z / l };
}
function castSpell(caster, tx, tz, aimDir = null) {
  if (!caster || !caster.alive) return;
  caster.fireTimer = getCastInterval(caster);
  const sy = caster.y;
  if (caster.isPlayer) {
    // ---- Joueur : tout part du centre de l'écran (direction caméra + aide tactile éventuelle) ----
    sfx(caster.spell, { minGap: 55 });
    tut.casts++;
    tutComplete('fire');
    const yaw = camState.yaw;
    let dir = aimDir || dirFromYawPitch(yaw, camState.pitch);
    dir = aimAssistDir(caster, dir);
    const eyeY = (caster.y || 0) + (caster.airY || 0) + EYE_H;
    const rgt = { x: -Math.cos(yaw), z: Math.sin(yaw) };
    caster.facing = Math.atan2(dir.x, dir.z);
    caster.aimX = caster.x + Math.sin(yaw) * 15; caster.aimZ = caster.z + Math.cos(yaw) * 15;
    if (caster.spell === 'lance') {
      // Lame du Néant : le tir devient un grand rayon perforant pendant 2 s.
      if (caster.ult === 'voidBlade' && caster.ultActiveT > 0) { fireVoidBeam(caster, Math.sin(yaw), Math.cos(yaw)); return; }
      const rank = caster.up.doubleTip || 0, count = 1 + rank;
      const factor = count > 1 ? 1 - 0.15 * rank : 1;
      const baseDmg = SPELLS.lance.baseDamage * powerScale(caster) * factor * (1 + (caster.up.sharpPct || 0));
      const baseYaw = Math.atan2(dir.x, dir.z), basePitch = Math.asin(clamp(dir.y, -1, 1));
      const spreadY = count === 2 ? 0.045 : count === 3 ? 0.085 : 0;
      for (let i = 0; i < count; i++) {
        const off = count > 1 ? lerp(-spreadY, spreadY, i / (count - 1)) : 0;
        const d2 = dirFromYawPitch(baseYaw + off, basePitch);
        const lat = count > 1 ? lerp(-0.16, 0.16, i / (count - 1)) : 0;
        const ox = caster.x + d2.x * 0.55 + rgt.x * (0.16 + lat), oy = eyeY - 0.14 + d2.y * 0.3, oz = caster.z + d2.z * 0.55 + rgt.z * (0.16 + lat);
        spawnLance(caster, ox, oy, oz, d2.x, d2.y, d2.z, baseDmg);
      }
      spawnBeamFlash(caster.x + Math.sin(yaw) * 0.8, sy + 0.05, caster.z + Math.cos(yaw) * 0.8, 0x8ff5ff);
      return;
    }
    if (caster.spell === 'spores') {
      const pt = rayGroundTarget(caster.x, eyeY, caster.z, dir, caster.alt, SPELLS.spores.range);
      spawnLob(caster, pt.x, pt.z, caster.alt, 'spores', {});
      spawnBeamFlash(caster.x + Math.sin(yaw) * 0.8, sy + 0.05, caster.z + Math.cos(yaw) * 0.8, 0x8cf2a2);
      return;
    }
    if (caster.spell === 'gravity') {
      const focus = rayGroundTarget(caster.x, eyeY, caster.z, dir, caster.alt, SPELLS.gravity.range);
      const count = 1 + (caster.up.twin || 0), spacing = 2.3;
      const hx = focus.x - caster.x, hz = focus.z - caster.z, hl = Math.hypot(hx, hz) || 1, ux = hx / hl, uz = hz / hl;
      for (let i = 0; i < count; i++) {
        const off = (i - (count - 1) / 2) * spacing;
        const pt = clampToWalkablePoint(caster.alt, focus.x - uz * off, focus.z + ux * off, 0);
        spawnLob(caster, pt.x, pt.z, caster.alt, 'gravity', {});
      }
      spawnBeamFlash(caster.x + Math.sin(yaw) * 0.8, sy + 0.05, caster.z + Math.cos(yaw) * 0.8, 0x8ff5ff);
      return;
    }
    return;
  }
  // ---- Bots : cible 2D (tx, tz) avec imprécision, convertie en tir 3D ----
  sfxAt(caster.spell, caster.x, caster.z, caster.alt, 0.5);
  let dx = tx - caster.x, dz = tz - caster.z;
  let d = Math.hypot(dx, dz);
  if (d < 0.01) { dx = Math.sin(caster.facing); dz = Math.cos(caster.facing); d = 1; }
  const ux = dx / d, uz = dz / d;
  caster.facing = Math.atan2(ux, uz);
  caster.aimX = tx; caster.aimZ = tz;
  const chestY = (caster.y || 0) + 1.28;
  if (caster.spell === 'lance') {
    if (caster.ult === 'voidBlade' && caster.ultActiveT > 0) { fireVoidBeam(caster, ux, uz); return; }
    const rank = caster.up.doubleTip || 0, count = 1 + rank;
    const factor = count > 1 ? 1 - 0.15 * rank : 1;
    const baseDmg = SPELLS.lance.baseDamage * powerScale(caster) * factor * (1 + (caster.up.sharpPct || 0));
    const targetY = LEVEL_Y[caster.alt] + 1.15;
    const dy = targetY - chestY;
    const baseAng = Math.atan2(ux, uz), basePitch2 = Math.atan2(dy, d);
    const spread = count === 2 ? 0.075 : count === 3 ? 0.13 : 0;
    for (let i = 0; i < count; i++) {
      const off = count > 1 ? lerp(-spread, spread, i / (count - 1)) : 0;
      const d2 = dirFromYawPitch(baseAng + off, basePitch2);
      const lat = count > 1 ? lerp(-0.26, 0.26, i / (count - 1)) : 0;
      const ox = caster.x + d2.x * 1.0 - d2.z * lat, oz = caster.z + d2.z * 1.0 + d2.x * lat;
      spawnLance(caster, ox, chestY, oz, d2.x, d2.y, d2.z, baseDmg);
    }
    return;
  }
  const target = clampToWalkablePoint(caster.alt, tx, tz, 0);
  if (caster.spell === 'spores') { spawnLob(caster, target.x, target.z, caster.alt, 'spores', {}); return; }
  if (caster.spell === 'gravity') {
    const count = 1 + (caster.up.twin || 0), spacing = 2.3;
    for (let i = 0; i < count; i++) {
      const off = (i - (count - 1) / 2) * spacing;
      const pt = clampToWalkablePoint(caster.alt, target.x - uz * off, target.z + ux * off, 0);
      spawnLob(caster, pt.x, pt.z, caster.alt, 'gravity', {});
    }
  }
}

/* Lancer en cloche (spores, orbe de gravité) : petit projectile visible qui retombe sur la zone visée. */
const LOB_GEO = new THREE.IcosahedronGeometry(0.22, 0);
markShared(LOB_GEO);
function spawnLob(owner, x, z, alt, payload, opts = {}) {
  const isP = owner && owner.isPlayer;
  const color = payload === 'spores' ? (isP ? 0x8cffb4 : 0xffb36b) : (isP ? 0x8fe6ff : 0xff7d9a);
  const sy = (owner.y || 0) + 1.45;
  const sx = owner.x + Math.sin(owner.facing) * 0.7, sz = owner.z + Math.cos(owner.facing) * 0.7;
  const ty = surfaceY(alt, x, z) + 0.25;
  const g = new THREE.Group();
  const core = new THREE.Mesh(LOB_GEO, mat(color, { emissive: color, emissiveIntensity: 0.85 })); core.castShadow = false;
  const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex, color, transparent: true, opacity: 0.68, depthWrite: false, blending: THREE.AdditiveBlending }));
  sp.scale.set(1.7, 1.7, 1);
  g.add(core, sp); g.position.set(sx, sy, sz); projectilesGroup.add(g);
  const dist = Math.hypot(x - sx, z - sz);
  projectiles.push({ kind: 'lob', payload, owner, ownerId: owner.id, isPlayer: isP, alt, x: sx, z: sz, y: sy, sx, sy, sz, tx: x, tz: z, ty, vx: 0, vy: 0, vz: 0, t: 0, dur: clamp(0.22 + dist * 0.022, 0.22, 0.52), arc: 1.2 + dist * 0.16, life: 2, radius: 0.2, mesh: g });
}

function spawnLance(caster, x, y, z, dx, dy, dz, damage) {
  const isP = caster.isPlayer;
  const style = isP ? PROJ_STYLE.player : PROJ_STYLE.enemy;
  const g = new THREE.Group();
  const body = new THREE.Mesh(LANCE_BODY_GEO, style.body); body.castShadow = false;
  const tip = new THREE.Mesh(LANCE_TIP_GEO, style.glow); tip.position.z = 0.5; tip.scale.set(0.9, 0.9, 1.7); tip.castShadow = false;
  const trail = new THREE.Mesh(LANCE_TIP_GEO, style.glow); trail.position.z = -0.42; trail.scale.set(0.5, 0.5, 1.0); trail.castShadow = false;
  const sp = new THREE.Sprite(style.sprite); sp.position.z = 0.42; sp.scale.set(1.15, 1.15, 1);
  g.add(body, tip, trail, sp);
  g.position.set(x, y, z); g.rotation.order = 'YXZ'; g.rotation.y = Math.atan2(dx, dz); g.rotation.x = -Math.atan2(dy, Math.hypot(dx, dz) || 0.001);
  projectilesGroup.add(g);
  const canReturn = (caster.up.crystalReturn || 0) > 0;
  const speed = 38;
  projectiles.push({
    kind: 'lance', owner: caster, ownerId: caster.id, isPlayer: isP, alt: caster.alt, x, z, y, vx: dx * speed, vy: dy * speed, vz: dz * speed, speed,
    // Équilibrage : portée de la Lance du joueur réduite à 14 m (0,37 s × 38 m/s) ; les bots gardent 0,88 s.
    life: canReturn ? 1.7 : (isP ? 0.37 : 0.88), travel: 0, damage, pierce: 1 + (caster.up.perforation || 0), bounces: caster.up.ricochet || 0,
    hitSet: new Set(), canReturn, returnAt: 0.55, returnPct: 0.6, returning: false,
    shardsRank: caster.up.shardsRank || 0, radius: 0.36, mesh: g
  });
}
const SHARD_BODY_GEO = new THREE.OctahedronGeometry(0.2, 0);
markShared(SHARD_BODY_GEO);
function spawnShard(owner, alt, x, y, z, dx, dy, dz, damage) {
  if (projectiles.length > 150) return;
  const isP = owner && owner.isPlayer;
  const col = isP ? 0xd9b8ff : 0xff9aa8;
  const g = new THREE.Group();
  const body = new THREE.Mesh(SHARD_BODY_GEO, mat(isP ? 0x2b2350 : 0x4a1c2a, { emissive: col, emissiveIntensity: 0.7 }));
  body.scale.set(0.8, 1.5, 1.5); body.castShadow = false;
  const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex, color: col, transparent: true, opacity: 0.6, depthWrite: false, blending: THREE.AdditiveBlending }));
  sp.scale.set(1.0, 1.0, 1);
  g.add(body, sp); g.position.set(x, y, z); g.rotation.order = 'YXZ'; g.rotation.y = Math.atan2(dx, dz); g.rotation.x = -Math.atan2(dy, Math.hypot(dx, dz) || 0.001);
  projectilesGroup.add(g);
  const speed = 26;
  projectiles.push({ kind: 'shard', owner, ownerId: owner ? owner.id : 0, isPlayer: isP, alt, x, z, y, vx: dx * speed, vy: dy * speed, vz: dz * speed, speed, life: 0.5, damage, radius: 0.42, mesh: g, hitSet: new Set() });
}
/* Éclats noirs : 4 fragments (5 au rang 2, 6 au rang 3) partent en éventail 3D pour 40 % des dégâts. */
function spawnShardFan(owner, pr, x, z, dirYaw, y) {
  const count = 3 + (pr.shardsRank || 0);
  const dmg = pr.damage * 0.4;
  const spread = 2.0;
  const hl = Math.hypot(pr.vx, pr.vz) || 1;
  const pitch = Math.atan2(pr.vy || 0, hl);
  const baseY = y != null ? y : pr.y;
  for (let i = 0; i < count; i++) {
    const a = dirYaw + lerp(-spread / 2, spread / 2, count > 1 ? i / (count - 1) : 0.5) + rand(-0.05, 0.05);
    const p2 = clamp(pitch + rand(-0.14, 0.14), -0.6, 0.75);
    const d = dirFromYawPitch(a, p2);
    spawnShard(owner, pr.alt, x, baseY, z, d.x, d.y, d.z, dmg);
  }
  spawnRing(x, baseY - 0.25, z, pr.isPlayer ? 0xffdf8a : 0xff9aa8, 0.35, 1.8, 0.3, { opacity: 0.8 });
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

const OB_H_DEFAULT = { tree: 5.2, column: 4.8, obelisk: 4.8, statue: 4.6, pillar: 5.4, chest: 1.7, rock: 2.1, ruin: 4.8 };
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
    if (!pr.owner) { removeProjectileAt(i); continue; }
    const owner = pr.owner;
    // Lancer en cloche : trajectoire parabolique puis apparition de la brume ou de l'orbe.
    if (pr.kind === 'lob') {
      pr.t += dt; pr.life -= dt;
      const u = clamp(pr.t / pr.dur, 0, 1);
      pr.x = lerp(pr.sx, pr.tx, u); pr.z = lerp(pr.sz, pr.tz, u);
      pr.y = lerp(pr.sy, pr.ty, u) + Math.sin(Math.PI * u) * pr.arc;
      pr.mesh.position.set(pr.x, pr.y, pr.z); pr.mesh.rotation.x += dt * 7; pr.mesh.rotation.y += dt * 5;
      if (u >= 1 || pr.life <= 0) {
        removeProjectileAt(i);
        if (pr.payload === 'spores') spawnCloudFromSource(owner, pr.tx, pr.tz, pr.alt, {});
        else if (pr.payload === 'gravity') spawnGravityOrb(owner, pr.tx, pr.tz, pr.alt, {});
      }
      continue;
    }
    if (pr.kind !== 'lance' && pr.kind !== 'shard') continue;
    const isShard = pr.kind === 'shard';
    pr.life -= dt; pr.travel = (pr.travel || 0) + dt;
    if (!isShard) {
      // Retour du cristal : la lance revient vers son lanceur (boomerang 3D).
      if (!pr.returning && pr.canReturn && pr.travel >= pr.returnAt) {
        pr.returning = true; pr.hitSet.clear(); pr.damage *= pr.returnPct; pr.life = Math.max(pr.life, 1.6); pr.speed = 40;
      }
      if (pr.returning) {
        const dx = owner.x - pr.x, dy = ((owner.y || 0) + (owner.airY || 0) + 1.15) - pr.y, dz = owner.z - pr.z, d = Math.hypot(dx, dy, dz);
        if (!owner.alive || d < 1.35 || pr.life <= 0) { removeProjectileAt(i); continue; }
        pr.vx = (dx / d) * pr.speed; pr.vy = (dy / d) * pr.speed; pr.vz = (dz / d) * pr.speed;
      }
    }
    const px0 = pr.x, py0 = pr.y, pz0 = pr.z;
    pr.x += pr.vx * dt; pr.y += pr.vy * dt; pr.z += pr.vz * dt;
    if (pr.life <= 0) { removeProjectileAt(i); continue; }
    // 1) Murs de l'arène (bords, trou central), 2) sol de l'étage : aucun tir ne traverse un sol ou un mur.
    let dead = projOutOfBounds(pr.alt, pr.x, pr.z);
    const gy = surfaceY(pr.alt, pr.x, pr.z);
    if (!dead && pr.y <= gy + 0.1) {
      dead = true;
      if (!pr.returning && !isShard && pr.shardsRank > 0) spawnShardFan(owner, pr, pr.x, pr.z, Math.atan2(pr.vx, pr.vz), gy + 0.35);
    }
    // 3) Obstacles (troncs, colonnes, rochers, ruines) : bloquent selon leur hauteur (segment balayé).
    if (!dead) {
      for (const o of OBSTACLES[pr.alt]) {
        const hitO = closestOnSegment2d(px0, pz0, pr.x, pr.z, o.x, o.z);
        if (hitO.d < o.r + 0.18) {
          const oy = surfaceY(pr.alt, o.x, o.z);
          const hy = py0 + (pr.y - py0) * hitO.t;
          if (hy <= oy + obstacleHeight(o) && hy >= oy - 0.3) {
            if (!pr.returning && !isShard && pr.shardsRank > 0) {
              const ix = px0 + (pr.x - px0) * hitO.t, iz = pz0 + (pr.z - pz0) * hitO.t;
              spawnShardFan(owner, pr, ix, iz, Math.atan2(pr.vx, pr.vz), Math.max(gy + 0.4, Math.min(hy, gy + 2.0)));
            }
            dead = true; break;
          }
        }
      }
    }
    // 4) Combattants du même étage, à la bonne hauteur (pas de tir à travers un étage).
    if (!dead) {
      for (const target of combatants) {
        if (!target.alive || target === owner || target.alt !== pr.alt || pr.hitSet.has(target.id)) continue;
        const hitT = closestOnSegment2d(px0, pz0, pr.x, pr.z, target.x, target.z);
        if (hitT.d > pr.radius + target.radius) continue;
        const ty = target.y || 0;
        const hy = py0 + (pr.y - py0) * hitT.t;
        if (hy < ty - 0.3 || hy > ty + 3.15) continue;
        pr.hitSet.add(target.id);
        const ix = px0 + (pr.x - px0) * hitT.t, iz = pz0 + (pr.z - pz0) * hitT.t;
        const dmgDealt = hitWithEffects(owner, target, pr.damage, { kind: isShard ? 'shard' : 'lance' });
        if (dmgDealt > 0) spawnRing(target.x, Math.min(hy, ty + 1.5), target.z, pr.isPlayer ? (isShard ? 0xd9b8ff : 0xa9f5ff) : 0xff9aa8, 0.25, 1.15, 0.22, { opacity: 0.8, additive: true });
        if (!pr.returning && !isShard && pr.shardsRank > 0) spawnShardFan(owner, pr, ix, iz, Math.atan2(pr.vx, pr.vz), Math.max(ty + 0.8, hy));
        if (state !== 'playing') break;
        if (isShard) { dead = true; break; }
        if (pr.returning) continue;
        if (pr.pierce > 0) { pr.pierce--; continue; }
        if (pr.bounces > 0) {
          const nxt = findRicochetTarget(pr, owner);
          if (nxt) {
            pr.bounces--;
            const dx = nxt.x - pr.x, dy = (nxt.y + 1.1) - pr.y, dz = nxt.z - pr.z, dl = Math.hypot(dx, dy, dz) || 1;
            pr.vx = (dx / dl) * pr.speed; pr.vy = (dy / dl) * pr.speed; pr.vz = (dz / dl) * pr.speed; pr.travel = 0; pr.life = Math.max(pr.life, 0.9); break;
          }
        }
        dead = true; break;
      }
    }
    if (dead) { removeProjectileAt(i); continue; }
    pr.mesh.position.set(pr.x, pr.y, pr.z);
    pr.mesh.rotation.order = 'YXZ';
    pr.mesh.rotation.y = Math.atan2(pr.vx, pr.vz);
    pr.mesh.rotation.x = -Math.atan2(pr.vy, Math.hypot(pr.vx, pr.vz) || 0.001);
    if (!isShard) pr.mesh.rotation.z += dt * (pr.returning ? 11 : 5);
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
    hitWithEffects(owner, t, baseAmount, { kind: opts.kind || 'aoe', canCrit: opts.canCrit !== false });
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
    const a = (i / n) * TAU + rand(0.5), rr = radius * rand(0.38, 0.72);
    const size = radius * rand(0.2, 0.32);
    const m = new THREE.Mesh(CLOUD_PUFF_GEO, puffMat);
    m.position.set(Math.cos(a) * rr, rand(0.28, 0.82), Math.sin(a) * rr);
    m.scale.set(size, size * 0.6, size);
    m.castShadow = false; m.receiveShadow = false; m.renderOrder = 1;
    g.add(m);
    puffs.push({ mesh: m, bx: m.position.x, by: m.position.y, bz: m.position.z, phase: rand(TAU), size });
  }
  // Quelques spores lumineuses
  const sporeGeo = new THREE.BufferGeometry();
  const spPos = [];
  const sporeN = qualityFactor().spores;
  for (let i = 0; i < sporeN; i++) { const a = rand(TAU), rr = Math.sqrt(Math.random()) * radius * 0.8; spPos.push(Math.cos(a) * rr, rand(0.25, 1.5), Math.sin(a) * rr); }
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
      props.push({ group: gm, phase: rand(TAU), delay: 0.08 * i });
    }
  }
  cloudsGroup.add(g);
  const mushRank = Math.max(0, owner.up.mushrooms || 0);
  clouds.push({
    owner, ownerId: owner.id, isPlayer: owner.isPlayer, alt, x, z, y, radius, timeLeft: maxTime, maxTime, dps: dpsBase * power * pot, leech: owner.up.leechPct || 0,
    contagion: isC, ult: isUlt, tickT: 0.06, stackT: 0.12, stackInterval: opts.stackInterval || (owner.isPlayer ? 0.45 : 0.55), stackCount: opts.stackCount || 1,
    mushroom: !isC && !isUlt && mushRank > 0, mushRank, mushBase: 10 + 6 * mushRank, mushRadius: 2.3 + 0.3 * mushRank,
    maxMush: 2 + mushRank, mushSpawned: 0, mushT: 0.55, mushInterval: Math.max(0.75, 1.05 - 0.12 * mushRank),
    mesh: g, ring, puffs, spores, phase: rand(TAU), props, puffMat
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
          trackDamage(kind, applyDamage(t, c.dps * dt * damageMultFor(c.owner, kind), c.owner, { kind }), c.owner);
    if (state !== 'playing') return;
  }
}

function updateClouds(dt) {
  for (let i = clouds.length - 1; i >= 0; i--) {
    const c = clouds[i];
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
  const a = rand(TAU), rr = Math.sqrt(Math.random()) * cloud.radius * 0.72;
  const pt = clampToWalkablePoint(cloud.alt, cloud.x + Math.cos(a) * rr, cloud.z + Math.sin(a) * rr, 0);
  const gy = surfaceY(cloud.alt, pt.x, pt.z);
  const g = new THREE.Group(); g.position.set(pt.x, gy + 0.08, pt.z);
  const stem = new THREE.Mesh(MUSH_STEM_GEO, mat(0xf3e4c8)); stem.position.y = 0.25; stem.castShadow = false;
  const capM = new THREE.MeshLambertMaterial({ color: 0xff806f, emissive: 0x9c3325, emissiveIntensity: 0.45, flatShading: true, side: THREE.DoubleSide });
  const cap = new THREE.Mesh(MUSH_CAP_GEO, capM); cap.position.y = 0.48; cap.scale.set(1.3, 0.95, 1.3); cap.castShadow = false;
  const ring = new THREE.Mesh(GEO.ringUnit, basic(0xc8ff8a, { transparent: true, opacity: 0.6, side: THREE.DoubleSide, depthWrite: false })); ring.rotation.x = -Math.PI / 2; ring.position.y = 0.04; ring.scale.setScalar(1.7);
  const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex, color: 0xffa88a, transparent: true, opacity: 0.35, depthWrite: false, blending: THREE.AdditiveBlending })); sp.position.y = 0.55; sp.scale.set(1.8, 1.8, 1);
  g.add(stem, cap, ring, sp); g.scale.setScalar(0.05); mushroomsGroup.add(g);
  mushrooms.push({ owner: cloud.owner, cloud, alt: cloud.alt, x: pt.x, z: pt.z, y: gy + 0.16, growT: 0.7, maxGrow: 0.7, armed: false, radius: cloud.mushRadius || 2.6, triggerR: 1.7, dmgBase: cloud.mushBase || 16, mesh: g, capM, ring, sp, phase: rand(TAU) });
}

/* Champignons explosifs : ils poussent, restent armés dans la brume et explosent quand un ennemi passe dessus. */
function updateMushrooms(dt) {
  for (let i = mushrooms.length - 1; i >= 0; i--) {
    const m = mushrooms[i];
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
    mesh: g, core, shell, ring, color, phase: rand(TAU)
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
      g.visible = e.alive;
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
function spawnTelegraph(x, z, alt, radius, dur, color, owner = null) {
  const gy = surfaceY(alt, x, z) + 0.07;
  const g = new THREE.Group(); g.position.set(x, gy, z);
  // Disques non additifs et peu opaques : avec 12 lances et un rayon de 3 m, l'addition saturait tout en blanc.
  // Géométries unitaires partagées (mises à l'échelle par le rayon) ; seuls les 2 matériaux animés sont uniques.
  const disc = new THREE.Mesh(TELE_CIRCLE_GEO, basic(color, { transparent: true, opacity: 0.025, side: THREE.DoubleSide, depthWrite: false }));
  disc.rotation.x = -Math.PI / 2; disc.scale.setScalar(radius); g.add(disc);
  const ring = new THREE.Mesh(TELE_RING_GEO, basic(color, { transparent: true, opacity: 0.8, side: THREE.DoubleSide, depthWrite: false }));
  ring.rotation.x = -Math.PI / 2; ring.position.y = 0.02; ring.scale.setScalar(radius); g.add(ring);
  const inner = new THREE.Mesh(GEO.ringUnit, TELE_INNER_MAT);
  inner.rotation.x = -Math.PI / 2; inner.position.y = 0.03; inner.scale.setScalar(radius * 0.2); g.add(inner);
  fxGroup.add(g);
  telegraphs.push({ t: 0, dur, mesh: g, ring, inner, disc, phase: rand(TAU), alt, x, z, radius, owner });
}
function updateTelegraphs(dt) {
  for (let i = telegraphs.length - 1; i >= 0; i--) {
    const tg = telegraphs[i]; tg.t += dt;
    const u = clamp(tg.t / tg.dur, 0, 1);
    // L'anneau blanc se remplit jusqu'au bord de la zone (rayon complet), pas seulement sur 1 m.
    tg.inner.scale.setScalar(tg.radius * (0.2 + 0.8 * u + 0.03 * Math.sin(gameTime * 16 + tg.phase)));
    tg.disc.material.opacity = 0.015 + 0.035 * u + 0.01 * Math.sin(gameTime * 18 + tg.phase);
    tg.ring.material.opacity = 0.5 + 0.45 * u;
    // Pluie d’Obsidienne : léger ralentissement (15 %) des ennemis dans la zone d’avertissement.
    // Le dash reste possible et sort de la zone : l’esquive n’est pas bloquée.
    for (const t of combatants) {
      if (!t.alive || t === tg.owner || t.alt !== tg.alt) continue;
      if (dist2d(t.x, t.z, tg.x, tg.z) <= tg.radius) slowEntity(t, 0.12, 0.85);
    }
    if (tg.t >= tg.dur) { disposeObject3D(tg.mesh); if (tg.mesh.parent) tg.mesh.parent.remove(tg.mesh); telegraphs.splice(i, 1); }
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
  const scatter = () => { const a = rand(TAU), rr = Math.sqrt(Math.random()) * RAIN_SPREAD; return clampToWalkablePoint(alt, pt.x + Math.cos(a) * rr, pt.z + Math.sin(a) * rr, 0.2); };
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
  beams.push({ mesh: g, life: 0.32, maxLife: 0.32, core, outer, tip });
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
        if ((e.dashCharges || 1) < maxC) { e.dashCharges = (e.dashCharges || 0) + 1; if (e.dashCharges < maxC) e.dashCd = e.dashCdMax || getDashMax(e); }
      }
    }
    if (e.frenzyTime > 0) e.frenzyTime = Math.max(0, e.frenzyTime - dt);
    if (e.slowTime > 0) { e.slowTime = Math.max(0, e.slowTime - dt); if (e.slowTime <= 0) e.slowMul = 0.85; }
    if (e.flash > 0) e.flash = Math.max(0, e.flash - dt);
    // Soins de talents : budget par seconde (plafond de soin par seconde)
    e.healWindowT = (e.healWindowT || 0) + dt;
    if (e.healWindowT >= 1) { e.healWindowT -= 1; e.healWindowUsed = 0; }
    const regen = playerRegenOf(e);
    if (regen > 0 && e.hp < e.maxHp) healFromTalent(e, regen * dt);
    if (e.poisonStacks > 0 && e.poisonTime > 0) {
      e.poisonTime -= dt; e.poisonTick -= dt;
      if (e.poisonTick <= 0) {
        e.poisonTick = 0.5;
        const src = e.poisonSrc;
        const dmg = e.poisonStacks * e.poisonDps * 0.5 * damageMultFor(src, 'poison');
        const dealt = applyDamage(e, dmg, src, { kind: 'poison' });
        trackDamage('poison', dealt, src);
        if (dealt > 0 && src && src.alive && e.poisonLeech > 0) healFromTalent(src, dealt * e.poisonLeech);
        if (state !== 'playing') return;
        if (!e.alive) continue;
      }
      if (e.poisonTime <= 0) { e.poisonStacks = 0; e.poisonTime = 0; }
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
  let val = p.value;
  // Moins d'XP des cristaux du niveau 0 après le niveau 5 : il faut monter ou éliminer.
  if (p.alt === 0 && collector.level >= 6) val *= 0.55;
  // Chance du pillard : bonus d'XP sur les cristaux ramassés.
  if (collector.b.lootPct > 0) val *= 1 + collector.b.lootPct;
  if (collector.isPlayer) tutComplete('crystal');
  gainXp(collector, val);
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
const camState = { yaw: Math.PI, pitch: 0, bobT: 0, recoil: 0, recoilVel: 0, lookId: null, lastLX: 0, lastLY: 0, lastPauseAt: 0, pendingUnlock: false };
const input = { keys: new Set(), fire: false, autoFire: false, firePending: false, joyX: 0, joyY: 0, joyId: null, simX: 0, simZ: 0, jump: false, locked: false };
const tmpVec = new THREE.Vector3();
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
  aimPlane.constant = -(player.y + 1.0);
  raycaster.setFromCamera(input.mouseNdc, camera);
  const hit = raycaster.ray.intersectPlane(aimPlane, tmpVec);
  if (hit) { player.aimX = hit.x; player.aimZ = hit.z; }
}

function requestDash() {
  if (state !== 'playing' || !player || !player.alive) return;
  const maxCharges = player.b.dashMaxCharges || 1;
  if ((player.dashCharges || 0) <= 0 || player.dashT > 0) return;
  const mv = getMoveInput();
  let dx = mv.x, dz = mv.z;
  if (Math.hypot(dx, dz) < 0.15) {
    dx = Math.sin(camState.yaw); dz = Math.cos(camState.yaw);
    const d = Math.hypot(dx, dz) || 1; dx /= d; dz /= d;
  } else { const d = Math.hypot(dx, dz) || 1; dx /= d; dz /= d; }
  player.dashCharges = Math.max(0, (player.dashCharges ?? maxCharges) - 1);
  player.dashDirX = dx; player.dashDirZ = dz; player.dashT = 0.18;
  player.dashSpeed = 31 * (1 + (player.b.dashSpeedPct || 0));
  if (player.dashCd <= 0) { player.dashCd = getDashMax(player); player.dashCdMax = player.dashCd; }
  player.invuln = Math.max(player.invuln, 0.28);
  spawnRing(player.x, player.y + 0.12, player.z, 0x7df3ff, 0.5, 2.6, 0.34, { opacity: 0.8, additive: true });
  sfx('dash');
  tutComplete('dash');
}

function checkPortals(e) {
  if (e.portalCd > 0) return false;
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

function openChest(e) {
  if (CHEST.opened) return;
  CHEST.opened = true; CHEST.by = e.id; CHEST.openT = 0;
  if (chestBeam) chestBeam.visible = false;
  if (chestGlow) chestGlow.material.opacity = 0.16;
  spawnRing(CHEST.x, LEVEL_Y[2] + 0.35, CHEST.z, 0xffd67d, 0.6, 7.5, 0.8, { opacity: 0.95, additive: true });
  spawnRing(CHEST.x, LEVEL_Y[2] + 0.2, CHEST.z, 0x8ff5ff, 0.3, 4.5, 0.65, { opacity: 0.8, additive: true });
  e.hp = Math.min(e.maxHp, e.hp + 0.35 * e.maxHp);
  e.shield = Math.max(e.shield, 35);
  const need = Math.max(0, xpNeedFor(e, e.level) - e.xp);
  // Butin du coffre du sommet : Épique/Légendaire, avec une chance de Mythique (jamais payant). Réservé au joueur.
  if (e.isPlayer) {
    sfx('chest'); tutComplete('chest');
    const it = rollGearItem(2, CHEST_TABLE);
    profile.shards += 15; saveProfile();
    showToast('Coffre d’Aether ouvert : +1 niveau, +35 % de vie et bouclier runique !', 'gold');
    showToast(`Butin du coffre : ${itemName(it)} (${GEAR_RARITIES[it.rarity].label}) · +15 éclats`, it.rarity === 4 ? 'gold' : 'good');
    cameraShake = Math.min(1, cameraShake + 0.3);
  }
  if (need > 0) gainXp(e, need);
}

function checkChest(e) {
  if (CHEST.opened || e.alt !== 2) return;
  if (!e.isPlayer && gameTime < 70) return;
  if (dist2d(e.x, e.z, CHEST.x, CHEST.z) < 3.25) openChest(e);
}

function handleEntityInteractions(e) {
  if (!e.alive) return;
  checkPortals(e);
  if (!e.alive) return;
  checkTraps(e);
  if (state !== 'playing') return;
  checkChest(e);
}

function updatePlayer(dt) {
  const p = player;
  if (!p || !p.alive) return;
  // Saut (Espace / bouton SAUT) : petite impulsion verticale, physique simple.
  if (input.jump) {
    if (p.grounded) { p.jumpV = 7.4; p.grounded = false; sfx('jump'); tutComplete('dash'); }
    input.jump = false;
  }
  if (!p.grounded || p.airY > 0) {
    p.jumpV -= 25 * dt; p.airY = (p.airY || 0) + p.jumpV * dt;
    if (p.airY <= 0) { p.airY = 0; p.jumpV = 0; p.grounded = true; }
  }
  const mv = getMoveInput();
  if (p.dashT > 0) {
    p.dashT -= dt;
    const px0 = p.x, pz0 = p.z;
    moveEntity(p, p.dashDirX * p.dashSpeed * dt, p.dashDirZ * p.dashSpeed * dt, dt);
    if (Math.random() < 0.75) spawnRing(px0, p.y + 0.1, pz0, 0x7df3ff, 0.25, 0.85, 0.25, { opacity: 0.45, additive: true });
  } else if (mv.len > 0.04) {
    const sp = moveSpeedOf(p);
    moveEntity(p, mv.x * sp * dt, mv.z * sp * dt, dt);
    camState.bobT += dt * 7.4 * mv.len;
  }
  p.facing = camState.yaw;
  p.aimX = p.x + Math.sin(camState.yaw) * 15; p.aimZ = p.z + Math.cos(camState.yaw) * 15;
  // v147 : déblocage si le joueur est coincé dans une falaise ou un obstacle (téléportation, dash, chute).
  if (!p.onRamp) {
    if (p.alt < 2) { const rr0 = Math.hypot(p.x, p.z); if (rr0 < CLIFF_RMIN[p.alt]) { const k = CLIFF_RMIN[p.alt] / Math.max(rr0, 0.001); p.x *= k; p.z *= k; } }
    const pushed = pushOutObstacles(p.alt, p.x, p.z, p.radius);
    if (Math.hypot(pushed.x - p.x, pushed.z - p.z) > 0.001) { p.x = pushed.x; p.z = pushed.z; }
  }
  if (tut.active && !tut.flags.move && Math.hypot(p.x - tut.x0, p.z - tut.z0) > 3.5) tutComplete('move');
  if (state !== 'playing') return;
  handleEntityInteractions(p);
  if (state !== 'playing') return;
  if (tut.active) {
    const sid = (TUTORIAL_STEPS[tut.step] || {}).id;
    if (sid === 'climb' && p.alt >= 1) tutComplete('climb');
    else if (sid === 'climb2' && p.alt >= 2) tutComplete('climb2');
  }
  // Tir : maintenir pour enchaîner les sorts ; un clic/tap bref est mis en file (firePending)
  // pour partir à l'image suivante même si le bouton a été relâché entre deux images.
  if ((input.fire || input.autoFire || input.firePending) && p.fireTimer <= 0) {
    castSpell(p, null, null);
    triggerWeaponKick();
  }
  input.firePending = false;
}

function updateMist(dt) {
  if (tut.active) return;
  if (gameTime >= mist.nextShrinkAt && mist.phase < MIST_SEQ.length - 1) {
    mist.from = mist.current; mist.phase++;
    mist.to = MIST_SEQ[mist.phase]; mist.t = 0; mist.dur = 8; mist.nextShrinkAt += MIST_INTERVAL;
    // L'annonce vit dans le bandeau HUD (#mist-alert) : même rayon et même compte à rebours que le HUD.
    if (player && player.alive) sfx('mist');
  }
  const left = Math.max(0, mist.nextShrinkAt - gameTime);
  if (player && player.alive && mist.phase === 0 && !mist.firstWarned && left <= 10 && left > 0) {
    mist.firstWarned = true;
    sfx('mist');
  }
  if (mist.t < 1) { mist.t = Math.min(1, mist.t + dt / mist.dur); mist.current = lerp(mist.from, mist.to, easeInOut(mist.t)); }
  if (fogWall) { fogWall.scale.set(Math.max(0.05, mist.current), 1, Math.max(0.05, mist.current)); fogPoints.scale.set(Math.max(0.05, mist.current), 1, Math.max(0.05, mist.current)); fogWall.rotation.y += dt * 0.05; fogPoints.rotation.y -= dt * 0.035; }
  mistTickT -= dt;
  if (mistTickT <= 0) {
    mistTickT += 0.5;
    // Dégâts progressifs : doux au début (2,5 PV/s), plus forts à chaque palier (jusqu'à ~27 PV/s).
    const dps = 2.5 + mist.phase * 2.2;
    for (const e of combatants) {
      if (!e.alive) continue;
      if (Math.hypot(e.x, e.z) > mist.current + 0.12) {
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
  spawnRing(0, gy, 0, 0xffc777, 1.5, 21, 0.95, { opacity: 0.85, additive: true });
  spawnRing(0, gy, 0, 0xff8f6b, 0.4, 21, 0.72, { opacity: 0.5 });
  spawnRing(0, gy + 2.0, 0, 0xffe3ad, 1.0, 18, 0.6, { opacity: 0.35, additive: true });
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
    spawnRing(0, LEVEL_Y[2] + 0.24, 0, 0xffb45c, 20.5, 1.0, 1.5, { opacity: 0.6, additive: true });
  }
  if (pulse.timer <= 0) {
    pulse.timer += PULSE_PERIOD; pulse.warn = false; pulse.count++;
    doPulse();
  }
}

/* =====================================================================
   14. INTELLIGENCE DES BOTS (19 mages, 4 tiers)
   ===================================================================== */
const SPELL_PREF_RANGE = { lance: 10.5, spores: 8.2, gravity: 9.0 };
const SPELL_BOT_RANGE = { lance: 20, spores: 13, gravity: 12 };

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
  const d = dist2d(b.x, b.z, t.x, t.z);
  if (d > 24 + TIERS[b.tier].aggression * 4) return false;
  return hasLineOfSight(b.alt, b.x, b.z, t.x, t.z);
}

function botThink(b, ai) {
  const tier = TIERS[b.tier];
  const per = BOT_PERSONAS[b.persona] || BOT_PERSONAS.prudent;
  const hpFrac = b.hp / b.maxHp;
  const r = Math.hypot(b.x, b.z);
  let target = getEntityById(ai.targetId);
  if (target && (!target.alive || target.alt !== b.alt)) target = null;
  // Riposte prioritaire contre le dernier attaquant
  if (b.lastHitBy && b.lastHitBy.alive && b.lastHitBy !== b && b.lastHitBy.alt === b.alt && gameTime - b.lastHitT < 3.2) {
    if (!target || dist2d(b.x, b.z, b.lastHitBy.x, b.lastHitBy.z) < 12) target = b.lastHitBy;
  }
  const aggro = (8.6 + tier.aggression * 6.8) * per.aggroMul;
  // Ligne de vue réelle : on n'acquiert une cible que si on la voit (murs et étages bloquent).
  let near = null, nearBot = null, nearBotD = aggro, nearPlayer = null, nearPlayerD = aggro;
  for (const t of combatants) {
    if (!t.alive || t === b || t.alt !== b.alt) continue;
    const d = dist2d(b.x, b.z, t.x, t.z);
    if (t.isPlayer && gameTime < 60 && d > aggro * 0.72) continue; // v147 : bots moins portés sur le joueur la 1re minute
    if (d >= aggro || !botCanSee(b, t)) continue;
    if (t.isPlayer) { if (d < nearPlayerD) { nearPlayerD = d; nearPlayer = t; } }
    else if (d < nearBotD) { nearBotD = d; nearBot = t; }
  }
  // Pas tout le monde sur le joueur : au-delà de 2 mages déjà sur lui, on préfère un autre bot visible.
  if (nearPlayer) {
    let onPlayer = 0;
    if (player && player.alive) for (const ob of bots) if (ob.alive && ob !== b && ob.ai && ob.ai.targetId === player.id) onPlayer++;
    const earlyGuard = gameTime < 60; // v147 : la 1re minute, les bots préfèrent se battre entre eux (1 seul max sur le joueur)
    if (earlyGuard && nearBot && Math.random() < 0.72) near = nearBot;
    else if (onPlayer >= (earlyGuard ? 1 : 2) && nearBot) near = nearBot;
    else if (nearBot && nearBotD + 3.5 < nearPlayerD && Math.random() < 0.45) near = nearBot;
    else near = nearPlayer;
  } else near = nearBot;
  if (!target && near) target = near;
  if (target) {
    const dT = dist2d(b.x, b.z, target.x, target.z);
    if (botCanSee(b, target)) { ai.lastSeenX = target.x; ai.lastSeenZ = target.z; ai.lastSeenT = gameTime; }
    else if (dT > aggro * 1.45 || gameTime - ai.lastSeenT > (b.tier === 'legende' ? 4.2 : b.tier === 'champion' ? 3.6 : b.tier === 'adepte' ? 3.0 : 2.4)) {
      // Mémoire courte : on cherche au dernier endroit connu quelques secondes, puis on abandonne.
      target = near || null;
    }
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
      ai.reactT = (reactBase + rand(0.18)) * per.reactMul;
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
  const floorDoomed = (b.alt === 0 && (mist.current < 41 || mistOutside)) || (b.alt === 1 && mist.current < 22.0);
  const mustClimb = b.alt < 2 && (floorDoomed || (b.alt === 0 && b.level >= 3) || (b.alt === 1 && b.level >= 8) || (panicking && !mistOutside && b.alt === 0 && b.level >= 2));
  if (ai.goal === 'flee' && mistOutside) {
    if (mustClimb) ai.goal = 'climb';
    else { const pt = clampToWalkablePoint(b.alt, b.x * 0.55, b.z * 0.55, 1.0); ai.goalX = pt.x; ai.goalZ = pt.z; }
  }

  if (ai.goal !== 'flee') {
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
    } else if (b.alt === 2 && mistOutside) {
      // Replier vers le centre sûr du Sommet
      const safeR = Math.max(1.0, Math.min(6.5, mist.current - 1.0));
      const a = Math.atan2(b.z, b.x) + 0.7;
      ai.goal = 'center'; ai.goalX = Math.cos(a) * safeR; ai.goalZ = Math.sin(a) * safeR;
    } else if (b.tier === 'legende') {
      // La Légende défend le sommet : elle patrouille autour du coffre et n'en sort pas pour poursuivre.
      if (target && targetVisible && threatD < 17) ai.goal = 'hunt';
      else {
        const a = gameTime * 0.32 + b.id * 1.3, rr = 5.2 + 1.6 * Math.sin(gameTime * 0.45 + b.id);
        ai.goal = 'defend'; ai.goalX = Math.cos(a) * rr; ai.goalZ = Math.sin(a) * rr;
      }
    } else if (b.alt === 2 && !CHEST.opened && gameTime > (b.persona === 'pillard' ? 50 : 75) && hpFrac > per.chestAt && (!target || dist2d(b.x, b.z, CHEST.x, CHEST.z) < (b.persona === 'pillard' ? 24 : 17))) {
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
      const pk = findNearestPickupForBot(b, b.persona === 'pillard' ? 60 : 46);
      if (pk) { ai.goal = 'crystal'; ai.goalX = pk.x; ai.goalZ = pk.z; }
      else {
        const a = Math.atan2(b.z, b.x) + rand(-1.4, 1.4);
        const rr = rand(LEVEL_INNER[b.alt] + 3.5, LEVEL_R[b.alt] - 3.0);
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
  let ddx = dx, ddz = dz; const d = Math.hypot(ddx, ddz) || 1; ddx /= d; ddz /= d;
  // Près du bord, un dash de bot ne le propulse pas hors de son étage.
  const rr = Math.hypot(b.x, b.z) || 0.001, rx = b.x / rr, rz = b.z / rr;
  const maxR = b.alt === 0 ? LEVEL_R[0] - 1.2 : LEVEL_R[b.alt] - 1.8;
  const outward = ddx * rx + ddz * rz;
  if (rr > maxR - 4 && outward > 0 && b.alt > 0) {
    ddx -= rx * outward; ddz -= rz * outward;
    const l = Math.hypot(ddx, ddz);
    if (l < 0.05) { ddx = -rz; ddz = rx; } else { ddx /= l; ddz /= l; }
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
    if (pr.kind !== 'lance' || pr.owner === b || pr.alt !== b.alt || pr.returning) continue;
    const dx = b.x - pr.x, dz = b.z - pr.z, d = Math.hypot(dx, dz);
    if (d > 6.2 || d < 0.2) continue;
    const approach = pr.vx * dx + pr.vz * dz;
    if (approach <= 0) continue;
    if (Math.random() > ai.dashChance * 0.36) continue;
    // Esquive perpendiculaire au projectile, vers le côté le plus sûr
    let px = -pr.vz, pz = pr.vx; const pl = Math.hypot(px, pz) || 1; px /= pl; pz /= pl;
    if (Math.random() < 0.5) { px = -px; pz = -pz; }
    startBotDash(b, px, pz);
    return;
  }
  // Esquive d'ultime annoncé : dash hors d'une zone de Pluie d'Obsidienne ou d'un orbe d'Aether.
  for (const tg of telegraphs) {
    if (tg.alt !== b.alt || tg.owner === b) continue;
    const dx = b.x - tg.x, dz = b.z - tg.z, d = Math.hypot(dx, dz);
    if (d > tg.radius + 0.9) continue;
    if (Math.random() > ai.dashChance * 0.55) continue;
    startBotDash(b, dx || Math.cos(b.id), dz || Math.sin(b.id));
    return;
  }
  for (const o of orbs) {
    if (o.alt !== b.alt || o.owner === b || !o.ult) continue;
    const dx = b.x - o.x, dz = b.z - o.z, d = Math.hypot(dx, dz);
    if (d > o.radius + 1.0) continue;
    if (Math.random() > ai.dashChance * 0.5) continue;
    startBotDash(b, dx || Math.cos(b.id), dz || Math.sin(b.id));
    return;
  }
}

function botMoveAndCast(b, dt) {
  const ai = b.ai;
  ai.think -= dt; ai.strafeT -= dt; ai.wanderT -= dt;
  if (ai.think <= 0) botThink(b, ai);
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
  // Saut : les bots sautent parfois pour esquiver ou pendant une ruée.
  if ((b.hopY || 0) <= 0 && (b.dashT > 0 || ai.goal === 'hunt' || ai.goal === 'flee' || ai.goal === 'ramp') && Math.random() < dt * 0.5) { b.jumpV = 5.4; }
  if ((b.jumpV || 0) !== 0 || (b.hopY || 0) > 0) {
    b.jumpV = (b.jumpV || 0) - 22 * dt; b.hopY = (b.hopY || 0) + b.jumpV * dt;
    if (b.hopY <= 0) { b.hopY = 0; b.jumpV = 0; }
  }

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
      const pref = SPELL_PREF_RANGE[b.spell] + perH.prefAdd;
      let radial = clamp((d - pref) / 2.6, -0.8, 1.15);
      if (d > 15) radial = 1.2;
      if (d < 2.6) radial = -1.0;
      vx = dirX * radial - dirZ * ai.strafeDir * 0.8 * perH.strafeMul;
      vz = dirZ * radial + dirX * ai.strafeDir * 0.8 * perH.strafeMul;
      // La Légende ne s'éloigne pas du sommet pour poursuivre.
      if (b.tier === 'legende') { const rrL = Math.hypot(b.x, b.z) || 1; if (rrL > 11.5) { vx -= (b.x / rrL) * 1.7; vz -= (b.z / rrL) * 1.7; } }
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
    if (ai.goal !== 'climb') {
      for (const p of PORTALS) {
        if (p.alt !== b.alt) continue;
        const ox = b.x - p.x, oz = b.z - p.z, od = Math.hypot(ox, oz);
        if (od < 3.1 && od > 0.001) { const w = ((3.1 - od) / 3.1) * 1.5; vx += (ox / od) * w; vz += (oz / od) * w; }
      }
    }
    // Rester éloigné des bords et des falaises
    const rr = Math.hypot(b.x, b.z) || 0.001;
    if (b.alt > 0) {
      const maxR = LEVEL_R[b.alt] - 1.5;
      if (rr > maxR) { const w = ((rr - maxR) / 1.5) * 2.2; vx -= (b.x / rr) * w; vz -= (b.z / rr) * w; }
    }
    if (b.alt < 2) {
      const minR = LEVEL_INNER[b.alt] + 1.35;
      if (rr < minR) { const w = ((minR - rr) / 1.35) * 2.2; vx += (b.x / rr) * w; vz += (b.z / rr) * w; }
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

  // Tir sur la cible avec temps de réaction et imprécision selon le tier (jamais d'aimbot parfait)
  const target = ai.targetId ? getEntityById(ai.targetId) : null;
  if (target && target.alive && target.alt === b.alt && b.fireTimer <= 0 && (ai.reactT || 0) <= 0) {
    const d = dist2d(b.x, b.z, target.x, target.z);
    if (d <= SPELL_BOT_RANGE[b.spell] && hasLineOfSight(b.alt, b.x, b.z, target.x, target.z)) {
      // Visée avec retard humain : on tire vers le point suivi (qui traîne derrière une cible qui strafe).
      const ax = ai.trackX != null ? ai.trackX : target.x, az = ai.trackZ != null ? ai.trackZ : target.z;
      const baseAng = Math.atan2(ax - b.x, az - b.z);
      const off = (Math.random() + Math.random() - 1) * ai.inaccuracy * 1.6;
      let tx = b.x + Math.sin(baseAng + off) * d, tz = b.z + Math.cos(baseAng + off) * d;
      if (b.spell !== 'lance') { const miss = ai.inaccuracy * 8.5; tx += rand(-miss, miss); tz += rand(-miss, miss); }
      b.aimX = tx; b.aimZ = tz;
      b.facing = Math.atan2(tx - b.x, tz - b.z);
      castSpell(b, tx, tz);
    }
  }
}

function updateBots(dt) {
  for (const b of bots) {
    if (b._dummy && !b.alive) {
      // v148 : un mannequin à terre se relève après 2,2 s, au même endroit.
      if (tut.active && b._dummyDownT && gameTime >= b._dummyDownT) {
        b.alive = true; b.hp = b.maxHp; b.shield = 0; b.poisonStacks = 0; b.poisonTime = 0; b._dummyDownT = 0;
        if (b._dummySpot) { b.x = b._dummySpot.x; b.z = b._dummySpot.z; }
        b.y = LEVEL_Y[0]; b.alt = 0; b.mesh.position.set(b.x, b.y, b.z); b.mesh.visible = true;
        if (b.np) { b.np.root.style.display = 'flex'; b.np.shown = null; }
        spawnRing(b.x, b.y + 0.14, b.z, 0xffd67d, 2.2, 0.4, 0.4, { opacity: 0.85 });
      }
      continue;
    }
    if (!b.alive) continue;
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
}

/* =====================================================================
   15. ANIMATIONS, NAMEPLATES, CAMÉRA & MINIMAP
   ===================================================================== */
const npVec = new THREE.Vector3();
let attractAngle = 0.7;
const attCam = { ready: false };
const camLook = new THREE.Vector3(0, 7.5, 0);
const camDesired = new THREE.Vector3();
const camTarget = new THREE.Vector3();
const MINI_PX = 328;
let mapCtx = null;

function updateEnvironmentAnimations(dt) {
  const t = gameTime;
  for (const pm of portalMeshes) {
    pm.ring.rotation.y = t * 1.25 + pm.phase;
    pm.ring2.rotation.y = -t * 2.0 + pm.phase;
    pm.ring.position.y = 1.86 + Math.sin(t * 2.1 + pm.phase) * 0.1;
    pm.ring2.position.y = pm.ring.position.y;
    pm.floorRing.rotation.z += dt * 0.55;
    pm.glow.material.opacity = 0.3 + 0.1 * Math.sin(t * 3 + pm.phase);
    if (pm.beam) pm.beam.material.opacity = 0.11 + 0.045 * Math.sin(t * 2.3 + pm.phase);
    if (pm.beamCore) pm.beamCore.material.opacity = 0.16 + 0.07 * Math.sin(t * 3.1 + pm.phase);
  }
  for (const bm of beaconMeshes) bm.mesh.material.opacity = bm.base + bm.amp * Math.sin(t * bm.speed + bm.phase);
  for (const tm of TRAP_MESHES) {
    tm.ring.rotation.z += dt * 0.5; tm.cross.rotation.z -= dt * 0.85;
    const pulseA = 0.5 + 0.5 * Math.sin(t * 3.4 + tm.phase);
    tm.ring.material.opacity = 0.62 + 0.25 * pulseA;
    tm.core.material.opacity = 0.1 + 0.08 * pulseA;
    if (tm.flash > 0) { tm.flash = Math.max(0, tm.flash - dt * 2.8); tm.group.scale.setScalar(1 + tm.flash * 0.13); }
  }
  if (chestLid) {
    const goal = CHEST.opened ? -1.08 : 0;
    chestLid.rotation.x = lerp(chestLid.rotation.x, goal, 1 - Math.exp(-dt * 5));
  }
  if (chestBeam && !CHEST.opened) { chestBeam.rotation.y += dt * 0.5; chestBeam.material.opacity = 0.09 + 0.045 * Math.sin(t * 2.3); }
  if (chestGlow && !CHEST.opened) chestGlow.material.opacity = 0.46 + 0.15 * Math.sin(t * 2.8);
  for (const f of floaters) { f.position.y = f.userData.baseY + Math.sin(t * 0.42 + f.userData.phase) * 0.8; f.rotation.y += dt * 0.09; }
}

function updateActorVisuals(dt) {
  const t = gameTime;
  for (const e of combatants) {
    if (!e.alive || !e.mesh) continue;
    const v = e.visual;
    const moving = e.dashT > 0 || Math.abs(e.x - (e._px ?? e.x)) + Math.abs(e.z - (e._pz ?? e.z)) > 0.002;
    e._px = e.x; e._pz = e.z;
    e.fallDrop = Math.max(0, (e.fallDrop || 0) - dt * 18);
    const bob = moving ? Math.abs(Math.sin(t * 9 + e.id * 1.3)) * 0.085 : Math.sin(t * 2.2 + e.id) * 0.028;
    e.mesh.position.set(e.x, e.y + e.fallDrop + (e.dashT > 0 ? 0.12 : 0) + (e.hopY || 0), e.z);
    let desiredFace = Math.atan2(e.aimX - e.x, e.aimZ - e.z);
    if (!Number.isFinite(desiredFace)) desiredFace = e.facing;
    e.facing += normAngle(desiredFace - e.facing) * Math.min(1, dt * 14);
    e.mesh.rotation.y = e.facing;
    e.mesh.rotation.x = e.dashT > 0 ? lerp(e.mesh.rotation.x, 0.22, Math.min(1, dt * 18)) : lerp(e.mesh.rotation.x, 0, Math.min(1, dt * 12));
    if (e.flash > 0) { const k = 1 + Math.sin(e.flash * 85) * 0.035; v.body.scale.setScalar(k); } else if (v.body.scale.x !== 1) v.body.scale.setScalar(1);
    v.body.position.y = bob;
    v.staff.rotation.z = -0.12 + Math.sin(t * 3.1 + e.id) * 0.035;
    v.orbGlow.material.opacity = 0.42 + 0.16 * Math.sin(t * 4.2 + e.id);
    v.orb.rotation.y += dt * 1.6;
    v.groundRing.rotation.z += dt * (e.isPlayer ? 0.55 : 0.25);
    if (e.isPlayer) { const sc = 1.22 + 0.055 * Math.sin(t * 3); v.groundRing.scale.set(sc, sc, 1); }
    v.bubble.visible = e.shield > 0.5;
    if (v.bubble.visible) { v.bubble.rotation.y += dt * 0.8; v.bubble.rotation.x += dt * 0.4; v.bubble.material.opacity = 0.16 + 0.08 * Math.sin(t * 5); }
  }
}

function updateNameplates() {
  if (!player) return;
  const W = innerWidth, H = innerHeight;
  const eyeY = (player.y || 0) + (player.airY || 0) + EYE_H;
  const dir = dirFromYawPitch(camState.yaw, camState.pitch);
  for (const b of bots) {
    if (!b.np) continue;
    const root = b.np.root;
    if (!b.alive) { if (b.np.shown !== false) { root.style.display = 'none'; b.np.shown = false; } continue; }
    const dPlayer = dist2d(b.x, b.z, player.x, player.z);
    // Pas de nom à travers les murs, ni depuis un autre étage : visé (centre de l'écran) ou proche (< 7,5 m).
    let visible = b.alt === player.alt && dPlayer < 30;
    if (visible && !hasLineOfSight(player.alt, player.x, player.z, b.x, b.z)) visible = false;
    if (visible) {
      const ox = b.x - player.x, oy = ((b.y || 0) + 1.25) - eyeY, oz = b.z - player.z;
      const od = Math.hypot(ox, oy, oz) || 1;
      const dot = (ox * dir.x + oy * dir.y + oz * dir.z) / od;
      visible = dot > Math.cos(0.15) || dPlayer < 7.5;
    }
    if (visible) {
      npVec.set(b.x, (b.y || 0) + (b.hopY || 0) + 2.95, b.z).project(camera);
      const sx = (npVec.x * 0.5 + 0.5) * W, sy = (-npVec.y * 0.5 + 0.5) * H;
      visible = npVec.z < 1 && npVec.z > -1 && sx > -70 && sx < W + 70 && sy > -30 && sy < H + 30;
      if (visible) {
        if (b.np.shown !== true) { root.style.display = 'flex'; b.np.shown = true; }
        const tr = `translate3d(${sx.toFixed(1)}px, ${sy.toFixed(1)}px, 0) translate(-50%, -100%) scale(0.86)`;
        if (b.np.transform !== tr) { b.np.transform = tr; root.style.transform = tr; }
        const op = clamp(1.15 - dPlayer / 32, 0.5, 1).toFixed(2);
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

function updateCamera(dt) {
  if (state === 'menu' || !player) {
    // Caméra d'attraction du menu (l'arène tourne en arrière-plan).
    attractAngle += dt * 0.055;
    const rad = 64;
    camDesired.set(Math.cos(attractAngle) * rad, 36 + Math.sin(attractAngle * 0.8) * 4, Math.sin(attractAngle) * rad);
    if (!attCam.ready) { camera.position.copy(camDesired); camLook.set(0, 7.2, 0); attCam.ready = true; }
    else { camera.position.lerp(camDesired, 1 - Math.exp(-dt * 1.3)); camLook.lerp(camTarget.set(0, 7.2, 0), 1 - Math.exp(-dt * 2)); }
    camera.up.set(0, 1, 0);
    camera.lookAt(camLook);
    if (camera.fov !== 60) { camera.fov = 60; camera.updateProjectionMatrix(); }
    viewGroup.visible = false;
    return;
  }
  // ---- Caméra FPS : aux yeux du joueur, lacet + tangage ----
  const st = profile.settings;
  if (Math.abs(camera.fov - st.fov) > 0.01) { camera.fov = st.fov; camera.updateProjectionMatrix(); }
  const mv = getMoveInput();
  const moving = state === 'playing' && player.alive && (mv.len > 0.1 || player.dashT > 0);
  const grounded = player.grounded !== false;
  const bob = st.bob && grounded && moving ? Math.sin(camState.bobT) * 0.026 : 0;
  const bobX = st.bob && grounded && moving ? Math.cos(camState.bobT * 0.5) * 0.01 : 0;
  // Recul de visée amorti (arme).
  camState.recoilVel -= camState.recoil * 70 * dt + camState.recoilVel * 11 * dt;
  camState.recoil += camState.recoilVel * dt * 3.2;
  if (Math.abs(camState.recoil) < 0.0002 && Math.abs(camState.recoilVel) < 0.001) { camState.recoil = 0; camState.recoilVel = 0; }
  // Anti-clipping murs : si la caméra entre dans le volume d'un obstacle, on la repousse doucement vers l'extérieur.
  let camX = player.x + bobX, camZ = player.z;
  for (let pass = 0; pass < 2; pass++) {
    for (const o of OBSTACLES[player.alt]) {
      if (o.type === 'chest') continue;
      const odx = camX - o.x, odz = camZ - o.z, od = Math.hypot(odx, odz), minO = o.r + 0.3;
      if (od < minO) { if (od > 0.001) { const k = minO / od; camX = o.x + odx * k; camZ = o.z + odz * k; } else { camX = o.x + minO; } }
    }
  }
  // v147 : la caméra reste toujours hors des falaises (roche) et des bords, même si le joueur y a été téléporté.
  {
    const camR = Math.hypot(camX, camZ);
    if (player.alt < 2) {
      const lo = CLIFF_RMIN[player.alt] + 0.15, hi = LEVEL_R[player.alt] - (player.alt === 0 ? 0.95 : 0.5);
      if (camR < lo) { const k = lo / Math.max(camR, 0.001); camX *= k; camZ *= k; }
      else if (camR > hi) { const k = hi / camR; camX *= k; camZ *= k; }
    } else {
      const hi = LEVEL_R[2] - 0.5;
      if (camR > hi) { const k = hi / camR; camX *= k; camZ *= k; }
    }
  }
  camera.position.set(camX, (player.y || 0) + (player.airY || 0) + EYE_H + bob + Math.max(0, player.fallDrop || 0) * 0.6, camZ);
  cameraShake = Math.max(0, cameraShake - dt * 2.9);
  let shX = 0, shY = 0;
  if (st.shake && cameraShake > 0.001) { shX = (Math.random() - 0.5) * cameraShake * 0.045; shY = (Math.random() - 0.5) * cameraShake * 0.032; }
  camera.rotation.order = 'YXZ';
  camera.rotation.set(clamp(camState.pitch + camState.recoil + shY, -1.45, 1.45), camState.yaw + Math.PI + shX, 0);
  updateWeaponView(dt, moving);
}

/* ---------- Boussole (ruban en haut au centre) ---------- */
const COMPASS_NAMES = ['N', 'E', 'S', 'O'];
function headingOfDir(x, z) { return ((Math.PI - Math.atan2(x, z)) * 180 / Math.PI + 360) % 360; }
let _compassGrad = null, _compassKey = '';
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
      ctx.fillStyle = m.col; ctx.font = 'bold 20px Georgia, serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillText(player.alt === 2 && CHEST.opened ? '✦' : '♛', x, 11);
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
  ctx.fillStyle = CHEST.opened ? 'rgba(190, 180, 160, 0.85)' : '#ffd67d';
  ctx.font = 'bold 15px Georgia, serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(CHEST.opened ? '✦' : '♛', cx, cy + 1);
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
const _retCache = { show: null, enemy: null };
function updateReticle() {
  const show = state === 'playing' && !!player && player.alive;
  if (show !== _retCache.show) { _retCache.show = show; dom.reticle.classList.toggle('active', show); }
  let onEnemy = false;
  if (show) {
    const dir = dirFromYawPitch(camState.yaw, camState.pitch);
    const oy = (player.y || 0) + (player.airY || 0) + EYE_H;
    for (const b of bots) {
      if (!b.alive || b.alt !== player.alt) continue;
      const ox = b.x - player.x, oyv = ((b.y || 0) + 1.15) - oy, oz = b.z - player.z, od = Math.hypot(ox, oyv, oz) || 1;
      if (od > 30) continue;
      const dot = (ox * dir.x + oyv * dir.y + oz * dir.z) / od;
      if (dot > 0.9962 && hasLineOfSight(player.alt, player.x, player.z, b.x, b.z)) { onEnemy = true; break; }
    }
  }
  if (onEnemy !== _retCache.enemy) { _retCache.enemy = onEnemy; dom.reticle.classList.toggle('enemy', onEnemy); }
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
  updateMist(dt); if (state !== 'playing') return;
  updatePulse(dt); if (state !== 'playing') return;
  updateStatusEffects(dt); if (state !== 'playing') return;
  updatePlayer(dt); if (state !== 'playing') return;
  updateBots(dt); if (state !== 'playing') return;
  updateUltimates(dt); if (state !== 'playing') return;
  updateUltTimers(dt); if (state !== 'playing') return;
  updateProjectiles(dt); if (state !== 'playing') return;
  updateClouds(dt); if (state !== 'playing') return;
  updateMushrooms(dt); if (state !== 'playing') return;
  updateOrbs(dt); if (state !== 'playing') return;
  updateSatellites(dt); if (state !== 'playing') return;
  updateFallingLances(dt); if (state !== 'playing') return;
  updateTelegraphs(dt);
  updateBeams(dt);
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
  if (state === 'playing') { const a = performance.now(); updateGame(dt * gameSpeed); perfAdd('game', performance.now() - a); }
  { const a = performance.now(); updateEnvironmentAnimations(dt); perfAdd('envAnim', performance.now() - a); }
  if (state === 'menu' || !player) {
    const a = performance.now(); updateCamera(dt); perfAdd('camera', performance.now() - a);
  } else {
    let a = performance.now(); updateActorVisuals(dt); perfAdd('actorVis', performance.now() - a);
    a = performance.now(); updateCamera(dt); perfAdd('camera', performance.now() - a);
    a = performance.now(); updateHud(); perfAdd('hud', performance.now() - a);
    // Interface secondaire à 30 Hz (noms, réticule, boussole) et minimap à 15 Hz : moins de DOM et de canvas 2D par image.
    uiAccum += dt;
    if (uiAccum >= 1 / 30) {
      uiAccum = 0;
      a = performance.now(); updateNameplates(); perfAdd('nameplates', performance.now() - a);
      a = performance.now(); updateReticle(); perfAdd('reticle', performance.now() - a);
      a = performance.now(); drawCompass(); perfAdd('compass', performance.now() - a);
      if (tut.active) { a = performance.now(); updateTutorialGuide(); perfAdd('tutoGuide', performance.now() - a); }
    }
    minimapAccum += dt;
    if (minimapAccum >= 1 / 15) {
      minimapAccum = 0;
      a = performance.now(); drawMinimap(); perfAdd('minimap', performance.now() - a);
      a = performance.now(); updateHudMarkers(); perfAdd('hudMarkers', performance.now() - a);
    }
  }
  { const a = performance.now(); updateLockHint(); perfAdd('lockHint', performance.now() - a); }
  { const a = performance.now(); renderer.render(scene, camera); perfAdd('render', performance.now() - a); }
  if (!loadingScreenDone) hideLoadingScreen();
  perfAdd('frame', performance.now() - p0);
  perf.frames++;
  if (perf.last) { perf.frameMs += now - perf.last; perf.fpsFrames++; }
  perf.last = now;
}

function clearInput() {
  input.keys.clear(); input.fire = false; input.autoFire = false; input.firePending = false; input.jump = false;
  input.joyId = null; input.joyX = 0; input.joyY = 0; input.simX = 0; input.simZ = 0;
  if (dom.joystickKnob) dom.joystickKnob.style.transform = 'translate(0px, 0px)';
  if (dom.btnFire) dom.btnFire.classList.remove('pressed');
  camState.lookId = null;
}

/* Regard : souris (delta en pixels) ou doigt (delta écran) → lacet / tangage. */
function applyLookDelta(dx, dy, scale) {
  if (state !== 'playing' || rotatingNow()) return;
  const s = profile.settings.sens * scale, inv = profile.settings.invertY ? -1 : 1;
  camState.yaw = normAngle(camState.yaw - dx * s);
  camState.pitch = clamp(camState.pitch - dy * s * inv, -1.42, 1.42);
  if (tut.active && !tut.flags.look) { tut.lookAcc += Math.abs(dx) + Math.abs(dy); if (tut.lookAcc > 240) tutComplete('look'); }
}
function wantsPointerLock() {
  if (state !== 'playing' || isTouchUi() || rotatingNow()) return false;
  // Didacticiel : le bouton final se clique à la souris, on garde la souris libre.
  return !(tut.active && ((TUTORIAL_STEPS[tut.step] || {}).id === 'briefing'));
}
function requestPointerLock() {
  if (!wantsPointerLock() || !dom.canvas.requestPointerLock) return;
  try { const res = dom.canvas.requestPointerLock(); if (res && typeof res.catch === 'function') res.catch(() => {}); } catch { /* capture refusée : le jeu reste jouable */ }
}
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
  if (dom.btnFullscreen) {
    dom.btnFullscreen.textContent = on ? '🗗' : '⛶';
    dom.btnFullscreen.setAttribute('aria-label', on ? 'Quitter le plein écran' : 'Passer en plein écran');
    dom.btnFullscreen.title = on ? 'Quitter le plein écran' : 'Plein écran';
  }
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
    e.preventDefault(); e.stopPropagation(); input.joyId = e.pointerId;
    try { joy.setPointerCapture(e.pointerId); } catch { /* ignore */ }
    update(e);
  });
  joy.addEventListener('pointermove', (e) => { if (input.joyId !== e.pointerId) return; e.preventDefault(); e.stopPropagation(); update(e); });
  const end = (e) => { if (input.joyId !== e.pointerId) return; input.joyId = null; input.joyX = 0; input.joyY = 0; dom.joystickKnob.style.transform = 'translate(0px, 0px)'; };
  joy.addEventListener('pointerup', end); joy.addEventListener('pointercancel', end); joy.addEventListener('lostpointercapture', end);

  // Boutons tactiles : TIR maintenu, DASH, SAUT. Ils ne font jamais tourner la caméra (propagation stoppée, capture du pointeur).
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
  hold(dom.btnJump, () => { input.jump = true; }, null);

  // Regarder au doigt : glisser sur l'écran de jeu (le canvas). Les boutons et le joystick sont au-dessus et stoppent la propagation.
  dom.canvas.addEventListener('pointerdown', (e) => {
    if (e.pointerType === 'mouse' || e.pointerType === 'pen') return;
    // Un premier toucher active les commandes tactiles (tablettes/hybrides où la détection initiale a échoué).
    if (!document.body.classList.contains('touch-ui')) document.body.classList.add('touch-ui');
    if (state !== 'playing' || rotatingNow()) return;
    camState.lookId = e.pointerId; camState.lastLX = e.clientX; camState.lastLY = e.clientY;
    try { dom.canvas.setPointerCapture(e.pointerId); } catch { /* ignore */ }
  });
  window.addEventListener('pointermove', (e) => {
    if (e.pointerType === 'mouse' || e.pointerType === 'pen') return;
    if (camState.lookId !== e.pointerId) return;
    const dx = e.clientX - camState.lastLX, dy = e.clientY - camState.lastLY;
    camState.lastLX = e.clientX; camState.lastLY = e.clientY;
    applyLookDelta(dx, dy, 0.0048);
  });
  const endLook = (e) => { if (camState.lookId === e.pointerId) camState.lookId = null; };
  window.addEventListener('pointerup', endLook); window.addEventListener('pointercancel', endLook);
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
    // Confirmation ouverte (passer le didacticiel, recyclage…) : Entrée valide, Échap annule, le jeu n'obéit pas aux autres touches.
    if (dom.confirmModal && !dom.confirmModal.classList.contains('hidden')) {
      if (e.code === 'Escape') { e.preventDefault(); hideConfirm(); return; }
      if ((e.code === 'Enter' || e.code === 'NumpadEnter') && !e.repeat) { e.preventDefault(); if (dom.confirmYes) dom.confirmYes.click(); return; }
      if (MOVE_KEYS.has(e.code) || e.code === 'Space') e.preventDefault();
      return;
    }
    if (e.code === 'Escape') {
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
    if (state === 'levelup') {
      let idx = -1;
      if (e.code === 'Digit1' || e.code === 'Numpad1') idx = 0;
      else if (e.code === 'Digit2' || e.code === 'Numpad2') idx = 1;
      else if (e.code === 'Digit3' || e.code === 'Numpad3') idx = 2;
      if (idx >= 0) { e.preventDefault(); if (!e.repeat) chooseTalent(idx); return; }
      if (e.code === 'Space' || e.code === 'ArrowUp' || e.code === 'ArrowDown') e.preventDefault();
      return;
    }
    if (document.body.classList.contains('sub-open')) return;
    if (state === 'menu' || state === 'victory' || state === 'defeat') {
      if (e.code === 'Enter' && !e.repeat) { e.preventDefault(); startGame(selectedSpell); }
      return;
    }
    if (state !== 'playing') return;
    if (tut.active && !e.repeat && (e.code === 'Enter' || e.code === 'NumpadEnter') && ((TUTORIAL_STEPS[tut.step] || {}).id === 'briefing')) { e.preventDefault(); finishTutorial(false); return; }
    if (e.code === 'KeyK' && tut.active && !e.repeat) { e.preventDefault(); askSkipTutorial(); return; }
    if (MOVE_KEYS.has(e.code) || e.code === 'Space' || e.code === 'ShiftLeft' || e.code === 'ShiftRight') e.preventDefault();
    if (MOVE_KEYS.has(e.code)) { input.keys.add(e.code); return; }
    if (e.code === 'Space' && !e.repeat) { input.jump = true; return; }
    if ((e.code === 'ShiftLeft' || e.code === 'ShiftRight') && !e.repeat) requestDash();
  });
  window.addEventListener('keyup', (e) => { input.keys.delete(e.code); });
  window.addEventListener('blur', () => clearInput());
  document.addEventListener('visibilitychange', () => { if (document.hidden && state === 'playing') togglePause(true); });

  // Souris : clic dans le jeu = capture (pointer lock) + tir maintenu ; mouvement capturé = regard.
  window.addEventListener('pointermove', (e) => {
    if (e.pointerType && e.pointerType !== 'mouse' && e.pointerType !== 'pen') return;
    if (state === 'playing' && input.locked && !rotatingNow()) applyLookDelta(e.movementX || 0, e.movementY || 0, 0.0023);
  });
  dom.canvas.addEventListener('pointerdown', (e) => {
    if (e.pointerType === 'mouse' && e.button === 0 && state === 'playing') {
      pressFire();
      if (!input.locked) requestPointerLock();
    }
  });
  // Filet de sécurité souris : sous pointer lock, certains navigateurs/iframes ne délivrent pas pointerdown au canvas.
  document.addEventListener('mousedown', (e) => {
    if (e.button !== 0 || state !== 'playing' || isTouchUi()) return;
    if (e.target !== dom.canvas && document.pointerLockElement !== dom.canvas) return;
    pressFire();
    if (!input.locked) requestPointerLock();
  });
  window.addEventListener('pointerup', (e) => { if (e.pointerType === 'mouse' && e.button === 0) input.fire = false; });
  window.addEventListener('pointercancel', (e) => { if (e.pointerType === 'mouse') input.fire = false; });
  window.addEventListener('mouseup', (e) => { if (e.button === 0 && !isTouchUi()) input.fire = false; });
  dom.canvas.addEventListener('contextmenu', (e) => e.preventDefault());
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

  document.querySelectorAll('.spell-card').forEach((btn) => {
    btn.addEventListener('click', () => {
      selectedSpell = btn.dataset.spell; profile.selectedSpell = selectedSpell; saveProfile(); refreshSpellCards(); refreshMenuUI();
    });
  });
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
    startGame(selectedSpell);
  });
  dom.btnPause.addEventListener('click', () => togglePause());
  if (dom.btnFullscreen) dom.btnFullscreen.addEventListener('click', () => toggleFullscreen());
  if (dom.btnMenuFullscreen) dom.btnMenuFullscreen.addEventListener('click', () => toggleFullscreen());
  if (!(document.documentElement.requestFullscreen || document.documentElement.webkitRequestFullscreen)) {
    if (dom.btnFullscreen) dom.btnFullscreen.classList.add('hidden');
    if (dom.btnMenuFullscreen) dom.btnMenuFullscreen.classList.add('hidden');
  }
  updateFullscreenUI();
  dom.btnResume.addEventListener('click', () => togglePause(false));
  dom.btnQuit.addEventListener('click', () => showMenu());
  dom.btnReplay.addEventListener('click', () => startGame(selectedSpell));
  dom.btnMenu.addEventListener('click', () => showMenu());

  // Panneaux du menu : Collection, Inventaire, Paramètres, confirmations.
  dom.btnCollection.addEventListener('click', () => { if (state === 'menu') openPanel('collection'); });
  dom.btnInventory.addEventListener('click', () => { if (state === 'menu') openPanel('inventory'); });
  dom.btnSettings.addEventListener('click', () => { if (state === 'menu') openPanel('settings'); });
  dom.btnTutorial.addEventListener('click', () => { if (state !== 'menu') return; tut.force = true; startGame(selectedSpell); });
  dom.btnTutoSkip.addEventListener('click', (e) => { e.stopPropagation(); askSkipTutorial(); });
  if (dom.btnTutoNext) dom.btnTutoNext.addEventListener('click', (e) => { e.stopPropagation(); if (tut.active && ((TUTORIAL_STEPS[tut.step] || {}).id === 'briefing')) finishTutorial(false); });
  dom.btnCollectionClose.addEventListener('click', () => { collectionSelected = null; closePanel(); });
  dom.btnInventoryClose.addEventListener('click', () => { invSelected = null; closePanel(); });
  dom.btnSettingsClose.addEventListener('click', closePanel);
  dom.invTabs.addEventListener('click', (e) => {
    const b = e.target.closest('.inv-tab'); if (!b) return;
    invFilter = b.dataset.slot; invSelected = null; renderInventory();
  });
  dom.confirmYes.addEventListener('click', () => { const fn = confirmAction; hideConfirm(); if (fn) fn(); });
  dom.confirmNo.addEventListener('click', hideConfirm);

  // Réglages : application immédiate + sauvegarde.
  dom.setSens.addEventListener('input', () => {
    profile.settings.sens = clamp(Number(dom.setSens.value) || 1, 0.3, 2.5);
    dom.valSens.textContent = profile.settings.sens.toFixed(2).replace('.', ','); saveProfile();
  });
  dom.setFov.addEventListener('input', () => {
    profile.settings.fov = clamp(Number(dom.setFov.value) || 78, 70, 90);
    dom.valFov.textContent = profile.settings.fov + '°'; applyFov(); saveProfile();
  });
  dom.setAssist.addEventListener('input', () => {
    profile.settings.aimAssist = clamp(Number(dom.setAssist.value) || 0, 0, 1);
    dom.valAssist.textContent = Math.round(profile.settings.aimAssist * 100) + ' %'; saveProfile();
  });
  dom.setInvert.addEventListener('change', () => { profile.settings.invertY = dom.setInvert.checked; saveProfile(); });
  dom.setShake.addEventListener('change', () => { profile.settings.shake = dom.setShake.checked; saveProfile(); });
  dom.setBob.addEventListener('change', () => { profile.settings.bob = dom.setBob.checked; saveProfile(); });
  dom.setVolume.addEventListener('input', () => {
    profile.settings.volume = clamp(Number(dom.setVolume.value) || 0, 0, 1);
    dom.valVolume.textContent = Math.round(profile.settings.volume * 100) + ' %'; saveProfile();
  });
  dom.setMute.addEventListener('change', () => { profile.settings.mute = dom.setMute.checked; saveProfile(); });
  dom.setQuality.addEventListener('change', () => {
    profile.settings.quality = ['auto', 'high', 'low'].includes(dom.setQuality.value) ? dom.setQuality.value : 'auto';
    saveProfile(); applyQuality();
  });
  dom.btnResetSave.addEventListener('click', () => {
    askConfirm('RÉINITIALISATION', 'Effacer la sauvegarde ?', 'Personnages débloqués, inventaire, équipement, éclats, records et réglages seront remis à zéro. Action définitive.', 'Tout effacer', () => {
      resetProfile();
      selectedSpell = profile.selectedSpell || 'lance';
      invSelected = null; collectionSelected = null; invFilter = 'all';
      closePanel(); refreshMenuUI(); refreshSpellCards();
      applyQuality();
      showToast('Sauvegarde réinitialisée.', 'good');
    });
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
  get aliveCount() { return aliveCount; }, get kills() { return killCount; }, get pendingLevelUps() { return pendingLevelUps; },
  get currentOffer() { return currentOffer; }, get offerMode() { return offerMode; }, get offerGuardUntil() { return offerGuardUntil; }, get input() { return input; },
  get mist() { return { phase: mist.phase, current: mist.current, target: mist.to, nextShrinkAt: mist.nextShrinkAt, firstWarned: !!mist.firstWarned, t: mist.t }; },
  get ui() {
    const id = (x) => x || null;
    return {
      fullscreen: isFullscreen(),
      zoneToast: dom.zoneToast ? { text: dom.zoneToast.textContent, visible: !dom.zoneToast.classList.contains('hidden') && dom.zoneToast.classList.contains('show'), count: document.querySelectorAll('#zone-toast').length } : null,
      crystalMarker: dom.crystalMarker ? { visible: !dom.crystalMarker.classList.contains('hidden'), text: dom.crystalMarkerText.textContent, rot: dom.crystalMarkerArrow.style.transform, alt: dom.crystalMarkerAlt ? dom.crystalMarkerAlt.textContent : '' } : null,
      safeMarker: dom.safeMarker ? { visible: !dom.safeMarker.classList.contains('hidden'), danger: dom.safeMarker.classList.contains('danger'), text: dom.safeMarkerText.textContent, rot: dom.safeMarkerArrow.style.transform } : null,
      mistAlert: dom.mistAlert ? { shown: dom.mistAlert.classList.contains('show'), danger: dom.mistAlert.classList.contains('danger'), text: dom.mistAlertText.textContent, hudText: dom.hudMist.textContent, hudRadius: dom.hudMistRadius.textContent } : null,
      dmgNums: dom.dmgNumbers ? dom.dmgNumbers.children.length : 0,
      dmgNumsText: dom.dmgNumbers ? Array.from(dom.dmgNumbers.children).map((e) => e.textContent) : [],
      lastDmg: dom.hudLastDmg ? { visible: !dom.hudLastDmg.classList.contains('hidden'), text: dom.hudLastDmg.textContent, kind: dom.hudLastDmg.className } : null,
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
  get pulse() { return { timer: pulse.timer, count: pulse.count, warn: pulse.warn }; }, get chest() { return { ...CHEST }; },
  get pickups() { return pickups; }, get traps() { return TRAPS; }, get clouds() { return clouds; }, get projectiles() { return projectiles; }, get obstacles() { return OBSTACLES; },
  get orbs() { return orbs; }, get mushrooms() { return mushrooms; }, get fallingLances() { return fallingLances; }, get beams() { return beams; }, get ultTimers() { return ultTimers; },
  get counts() { return { projectiles: projectiles.length, clouds: clouds.length, orbs: orbs.length, pickups: pickups.length, mushrooms: mushrooms.length, effects: effects.length, timers: ultTimers.length, falling: fallingLances.length }; },
  get talents() { return TALENT_TREES; }, get ultimates() { return ULTIMATES; }, get bonusDefs() { return BONUS_DEFS; }, get rarities() { return RARITIES; },
  get portals() { return PORTALS; }, get ramps() { return RAMPS; }, get levelY() { return LEVEL_Y; }, get endStats() { return endStats; },
  get settings() { return profile.settings; }, get profile() { return profile; }, get selectedSpell() { return selectedSpell; }, get telegraphs() { return telegraphs; },
  get dmgTotals() { return dmgTotals; }, get cam() { return { yaw: camState.yaw, pitch: camState.pitch, locked: input.locked, fov: camera.fov, rotating: rotatingNow(), touch: isTouchUi() }; },
  get xpTable() { return XP_TABLE; }, get playerL2Xp() { return XP_PLAYER_L2; }, get altXpMult() { return ALT_XP_MULT; }, get botGateT() { return BOT_LEVEL_GATE_T; },
  get tutorial() { return { active: tut.active, step: tut.step, id: (TUTORIAL_STEPS[tut.step] || {}).id || null, guide: _tutGuide.key, done: !!profile.tutorialDone, flags: { ...tut.flags }, steps: TUTORIAL_STEPS.length }; },
  get audio() { return { unlocked: Sfx.isUnlocked(), volume: profile.settings.volume, mute: !!profile.settings.mute }; },
  skipTutorial() { finishTutorial(true); return tut.active; },
  resetDmgTotals() { for (const k of Object.keys(dmgTotals)) delete dmgTotals[k]; },
  los(alt, ax, az, bx, bz) { return hasLineOfSight(alt, ax, az, bx, bz); },
  teleportBot(i, x, z, alt) { const b = bots[i]; if (!b) return null; if (x != null) b.x = x; if (z != null) b.z = z; if (alt != null) { b.alt = alt; b.y = LEVEL_Y[alt]; } b.onRamp = null; return { x: b.x, z: b.z, alt: b.alt }; },
  setLook(yaw, pitch = 0) { camState.yaw = yaw; camState.pitch = clamp(pitch, -1.42, 1.42); camState.recoil = 0; camState.recoilVel = 0; return { yaw: camState.yaw, pitch: camState.pitch }; },
  look(dx, dy) { applyLookDelta(dx, dy, 0.0023); return { yaw: camState.yaw, pitch: camState.pitch }; },
  lookAt(x, y, z) {
    if (!player) return null;
    const oy = (player.y || 0) + (player.airY || 0) + EYE_H;
    const dx = x - player.x, dy = y - oy, dz = z - player.z;
    const yaw = Math.atan2(dx, dz), pitch = Math.atan2(dy, Math.hypot(dx, dz));
    camState.yaw = yaw; camState.pitch = clamp(pitch, -1.42, 1.42); camState.recoil = 0; camState.recoilVel = 0;
    return { yaw, pitch };
  },
  teleport(x, z, alt) {
    if (!player) return null;
    const a = alt == null ? player.alt : clamp(alt | 0, 0, 2);
    player.x = x; player.z = z;
    if (a !== player.alt) { player.alt = a; player.y = LEVEL_Y[a]; onAltitudeChanged(player, a); }
    player.airY = 0; player.jumpV = 0; player.fallDrop = 0; player.onRamp = null; player.grounded = false;
    return { x: player.x, z: player.z, alt: player.alt, y: player.y };
  },
  giveUlt(key) { if (!player || !ULTIMATES[key]) return false; player.ult = key; player.ultShown = true; player.ultCd = 0; return true; },
  xp(amount) { if (player) gainXp(player, amount); return player ? { level: player.level, xp: player.xp, pending: pendingLevelUps } : null; },
  addShards(n) { profile.shards = Math.max(0, profile.shards + Math.round(Number(n) || 0)); saveProfile(); refreshMenuUI(); return profile.shards; },
  grantItem(slot = 'weapon', family = 'obsidian', rarity = 1) {
    if (!ITEM_SLOTS.includes(slot)) slot = 'weapon'; if (!GEAR_FAMILIES[family]) family = 'obsidian';
    const it = newItem(slot, family, clamp(rarity | 0, 0, 4)); profile.inventory.push(it); saveProfile(); if (state === 'menu') refreshMenuUI(); return it;
  },
  equip(id) { const ok = equipItem(id); if (state === 'menu') refreshMenuUI(); return ok; },
  recycle(id) { const v = recycleItem(id); if (state === 'menu') refreshMenuUI(); return v; },
  unlockCharacter(key) { const ok = unlockCharacter(key); if (state === 'menu') refreshMenuUI(); return ok; },
  selectCharacter(key) { return selectCharacter(key); },
  openPanel(which) { if (state === 'menu') openPanel(which); return state; },
  closePanel() { closePanel(); },
  resetSave() { resetProfile(); selectedSpell = profile.selectedSpell || 'lance'; refreshMenuUI(); refreshSpellCards(); },
  refreshUI() { refreshMenuUI(); if (dom.collection && !dom.collection.classList.contains('hidden')) renderCollection(); if (dom.inventory && !dom.inventory.classList.contains('hidden')) renderInventory(); },
  setQuality(q) { profile.settings.quality = q; saveProfile(); applyQuality(); return MOBILE_Q; },
  gfx() { const r = renderer.info.render; return { calls: r.calls, triangles: r.triangles, points: r.points, lines: r.lines, geometries: renderer.info.memory.geometries, textures: renderer.info.memory.textures, programs: renderer.info.programs ? renderer.info.programs.length : 0, mobileQ: MOBILE_Q, aa: rendererAA, shadows: renderer.shadowMap.enabled, sunCast: sun.castShadow, shadowMapAllocated: !!(sun.shadow && sun.shadow.map), shadowMapSize: sun.shadow && sun.shadow.map ? [sun.shadow.map.width, sun.shadow.map.height] : null, canvas: [dom.canvas.width, dom.canvas.height], css: [innerWidth, innerHeight], dpr: window.devicePixelRatio || 1, pixelRatio: renderer.getPixelRatio() }; },
  perfReset() { return perfReset(); },
  perf() { return perfReport(); },
  dbg() {
    const count = (g) => { let meshes = 0, cast = 0, sprites = 0, points = 0, geos = new Set(); g.traverse((o) => { if (o.isMesh) { meshes++; if (o.castShadow) cast++; if (o.geometry) geos.add(o.geometry); } else if (o.isSprite) sprites++; else if (o.isPoints) points++; }); return { meshes, cast, sprites, points, geos: geos.size }; };
    return { env: count(envGroup), actors: count(actorsGroup), pickups: count(pickupsGroup), projectiles: count(projectilesGroup), clouds: count(cloudsGroup), fx: count(fxGroup), mushrooms: count(mushroomsGroup), satellites: count(satellitesGroup), orbs: count(orbsGroup) };
  },
  dash() { if (player && player.alive) requestDash(player); return player ? player.dashCharges : 0; },
  hurt(amount, kind = 'test') { if (player && player.alive) applyDamage(player, amount, null, { kind }); return player ? { hp: player.hp, alive: player.alive, state, swUsed: player.secondWindUsed, invuln: player.invuln } : null; },
  start(spell) { startGame(spell || selectedSpell); return state; },
  chooseTalent(i) { return resolveTalentChoice(i, false); },
  pickTalent(i, force = true) { return resolveTalentChoice(i, !!force); },
  advance(seconds, opts = {}) {
    const step = opts.step || 1 / 30; let remaining = seconds, guard = 0;
    while (remaining > 0.0001 && (state === 'playing' || state === 'levelup') && guard++ < 600000) {
      if (state === 'levelup') {
        if (!opts.autoTalents) break;
        const pickIdx = opts.talentPick != null ? opts.talentPick : Math.floor(Math.random() * currentOffer.length);
        resolveTalentChoice(Math.min(Math.max(0, pickIdx | 0), currentOffer.length - 1), true);
        continue;
      }
      updateGame(step); remaining -= step;
    }
    lastFrame = performance.now();
    return { state, time: gameTime, level: player?.level ?? 0, kills: killCount, alive: aliveCount, hp: Math.round(player?.hp ?? 0), alt: player?.alt ?? -1, x: +(player?.x ?? 0).toFixed(1), z: +(player?.z ?? 0).toFixed(1), rank: playerRank, pending: pendingLevelUps, ult: player?.ult || null };
  }
};

function init() {
  initMinimapSize();
  buildEnvironment();
  bindEvents();
  onResize();
  checkOrientation();
  camera.position.set(51, 36, 42); camera.lookAt(0, 7.2, 0); camLook.set(0, 7.2, 0);
  selectedSpell = SPELLS[profile.selectedSpell] ? profile.selectedSpell : 'lance';
  refreshSpellCards();
  showMenu();
  lastFrame = performance.now();
  requestAnimationFrame(frame);
}
init();










