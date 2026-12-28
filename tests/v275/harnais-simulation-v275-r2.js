/* =====================================================================
   HARNAIS DE SIMULATION v275 — preuve de mesure, conservé dans tests/v275/ (hors du jeu).
   Aucune modification de la logique du jeu : copie de script.js + ce bloc (ajouté à la fin de la copie). Usage : copier script.js en _sim.js, y ajouter ce fichier, charger cette copie dans une copie de index.html, puis window.__sim.batch({level, seeds:[101..120], dt:1/30, maxTime:640}).
   Deux profils de pilote (option pilot) :
   - 'debutant' (défaut) : Paysan, stick + ATTAQUE, pas de dash, pas de pouvoir, élément Feu ;
   - 'confirme' : Faucheur (Mythique), utilise DASH, ses 2 pouvoirs de personnage et la Surcharge,
     éléments Feu puis Eau puis Vent, cartes orientées dégâts puis recharge.
   Le tout avec les vrais updateGame(dt), castSpell, beginMatch, gainXp, resolveTalentChoice, requestDash, triggerCharPower, tryUsePower.
   ===================================================================== */
const SIM = { installed: false, pilot: null };

function simPickCard(cards, profile = 'debutant') {
  if (!cards || !cards.length) return 0;
  if (cards.every((c) => c.cat === 'elem')) {
    if (profile === 'confirme') {
      const lo = (typeof player !== 'undefined' && player && Array.isArray(player.loadout)) ? player.loadout : [];
      const has = (k) => lo.some((x) => x === k);
      for (const k of ['eau', 'vent', 'feu']) { const i = cards.findIndex((c) => c.key === k); if (i >= 0 && !has(k)) return i; }
      return 0;
    }
    return 0; // Feu à chaque choix d'élément
  }
  if (cards.every((c) => c.v250)) {
    const pref = profile === 'confirme'
      ? ['dmg', 'cooldown', 'hp', 'speed', 'projSpeed', 'melee', 'poison']
      : ['hp', 'dmg', 'cooldown', 'speed', 'melee', 'projSpeed', 'poison'];
    for (const k of pref) { const i = cards.findIndex((c) => c.key === k); if (i >= 0) return i; }
    return 0;
  }
  return 0; // offre du coffre : premier choix
}

function simNewPilot(seed) {
  const rng = mulberry32(((seed >>> 0) ^ 0x9e3779b9) >>> 0);
  return {
    rng, thinkT: 0, targetId: null, climb: null, strafe: rng() < 0.5 ? 1 : -1,
    gatherX: 0, gatherZ: 0, stuckT: 0, lastX: 0, lastZ: 0, detourT: 0, detourX: 0, detourZ: 0,
    shots: 0, retreat: 0
  };
}

function simCompAt(alt, x, z) {
  if (!mapActive) return 0;
  if (SIMNAV.map !== mapActive || !SIMNAV.comp) simNavBuild();
  const idx = simNavNearest(alt, x, z);
  return idx >= 0 && SIMNAV.comp[alt] ? SIMNAV.comp[alt][idx] : -1;
}
function simSameShape(p, alt, x, z) {
  if (!mapActive) return true;
  const a = simCompAt(p.alt, p.x, p.z), b = simCompAt(alt, x, z);
  return a < 0 || b < 0 || a === b;
}

function simNearestBot(p, maxD) {
  let best = null, bd = maxD;
  for (const b of bots) {
    if (!b || !b.alive || b.alt !== p.alt) continue;
    if (!simSameShape(p, b.alt, b.x, b.z)) continue;
    const d = dist2d(p.x, p.z, b.x, b.z);
    if (d >= bd) continue;
    if (!hasLineOfSight(p.alt, p.x, p.z, b.x, b.z)) continue;
    best = b; bd = d;
  }
  return best;
}

function simNearestPickup(p) {
  let best = null, bd = 65;
  for (const q of pickups) {
    if (!q || q.alt !== p.alt || q.temp) continue;
    if (!simSameShape(p, q.alt, q.x, q.z)) continue;
    const d = dist2d(p.x, p.z, q.x, q.z);
    if (d >= bd) continue;
    best = q; bd = d;
  }
  return best;
}
function simRoamGoal(p) {
  if (!mapActive) return null;
  const shp = mapShapeIndexAt(p.alt, p.x, p.z), shapes = mapActive.def.alts[p.alt] || [];
  const sh = shp >= 0 ? shapes[shp] : null; if (!sh) return null;
  return mapRandomPointInShape(p.alt, sh, 1.6);
}

function simSafeGoal(p, fog) {
  const rr = dist2d(p.x, p.z, fog.x, fog.z) || 1;
  const want = Math.max(0, Math.min(rr - 3, Math.max(0, mist.current - 8)));
  let gx = fog.x + ((p.x - fog.x) / rr) * want, gz = fog.z + ((p.z - fog.z) / rr) * want;
  if (mapActive) {
    const cl = mapClamp(p.alt, gx, gz, 0.6);
    if (simSameShape(p, p.alt, cl.x, cl.z)) { gx = cl.x; gz = cl.z; }
    else { gx = fog.x; gz = fog.z; const cl2 = mapClamp(p.alt, gx, gz, 0.6); if (simSameShape(p, p.alt, cl2.x, cl2.z)) { gx = cl2.x; gz = cl2.z; } else { gx = p.x; gz = p.z; } }
  }
  return { x: gx, z: gz };
}

function simChooseClimb(p) {
  const alt = p.alt;
  if (alt >= 2) return null;
  const shp = mapActive ? mapShapeIndexAt(alt, p.x, p.z) : -1;
  const cands = [];
  for (const rp of RAMPS) {
    if (rp.from !== alt) continue;
    const same = !mapActive || simSameShape(p, alt, rp.bx, rp.bz);
    cands.push({ kind: 'ramp', x: rp.bx, z: rp.bz, obj: rp, alt, same, d: dist2d(p.x, p.z, rp.bx, rp.bz) });
  }
  for (const pt of PORTALS) {
    if (pt.alt !== alt || pt.toAlt !== alt + 1) continue;
    const same = !mapActive || simSameShape(p, alt, pt.x, pt.z);
    cands.push({ kind: 'portal', x: pt.x, z: pt.z, obj: pt, alt, same, d: dist2d(p.x, p.z, pt.x, pt.z) });
  }
  if (!cands.length) return null;
  let use = cands;
  if (mapActive && shp >= 0) {
    const same = cands.filter((c) => c.same);
    if (same.length) use = same; else return null; // sur une map, on ne vise qu'une sortie de la même forme
  }
  // sur les maps, le pilote préfère un portail (descente sûre, jamais de cul-de-sac) quand il y en a un sur sa forme
  const rank = (c) => (c.same ? 0 : 1000) + (mapWalkable(alt, c.x, c.z, 0.4) ? 0 : 500) + (c.kind === 'portal' ? 0 : 20) + c.d;
  use.sort((a, b) => rank(a) - rank(b));
  return use[0];
}

function simAvoid(p, vx, vz, climb) {
  const alt = p.alt;
  const steerMag = Math.hypot(vx, vz), steerX = steerMag > 0.05 ? vx / steerMag : 0, steerZ = steerMag > 0.05 ? vz / steerMag : 0;
  for (const o of OBSTACLES[alt]) {
    const ox = p.x - o.x, oz = p.z - o.z, od = Math.hypot(ox, oz), edge = o.r + p.radius + 1.9;
    if (od < edge && od > 0.001) {
      const w = ((edge - od) / 1.9) * 1.7; vx += (ox / od) * w; vz += (oz / od) * w;
      if (steerMag > 0.05) {
        const side = (ox * steerZ - oz * steerX) >= 0 ? 1 : -1, tw = w * 0.9;
        vx += (-oz / od) * tw * side; vz += (ox / od) * tw * side;
      }
    }
  }
  const climbing = !!climb;
  if (alt === 1) {
    for (const t of TRAPS) {
      const ox = p.x - t.x, oz = p.z - t.z, od = Math.hypot(ox, oz), edge = t.r + 1.35;
      if (od < edge && od > 0.001) { const w = ((edge - od) / 1.35) * 2.1; vx += (ox / od) * w; vz += (oz / od) * w; }
    }
  }
  if (!climbing) {
    for (const rp of RAMPS) {
      if (rp.from !== alt) continue;
      const rx = p.x - rp.bx, rz = p.z - rp.bz;
      const sr = (rx * rp.hx + rz * rp.hz) / rp.len;
      const latS = rx * rp.hz - rz * rp.hx, latA = Math.abs(latS);
      const edgeR = rp.w / 2 + p.radius + 0.55, topMargin = 1.02 + 1.4 / rp.len;
      if (sr > 0.05 && sr < topMargin && latA < edgeR) {
        const w = ((edgeR - latA) / 0.9) * 2.2, sg = latS >= 0 ? 1 : -1;
        vx += rp.hz * sg * w - rp.hx * w * 0.55; vz += -rp.hx * sg * w - rp.hz * w * 0.55;
      }
    }
  }
  for (const c of clouds) {
    if (c.alt !== alt || c.owner === p) continue;
    const ox = p.x - c.x, oz = p.z - c.z, od = Math.hypot(ox, oz), edge = (c.radius || 3) + 2.0;
    if (od < edge && od > 0.001) { const w = ((edge - od) / 2.0) * 2.4; vx += (ox / od) * w; vz += (oz / od) * w; }
  }
  for (const z of zones) {
    if (z.alt !== alt || z.kind === 'fx' || (z.owner === p)) continue;
    const zr = z.r || z.radius || 0; if (!zr) continue;
    const ox = p.x - z.x, oz = p.z - z.z, od = Math.hypot(ox, oz), edge = zr + 2.2;
    if (od < edge && od > 0.001) { const w = ((edge - od) / 2.2) * 2.8; vx += (ox / od) * w; vz += (oz / od) * w; }
  }
  for (const tg of telegraphs) {
    if (tg.alt !== alt) continue;
    const ox = p.x - tg.x, oz = p.z - tg.z, od = Math.hypot(ox, oz), edge = (tg.radius || 2) + 1.4;
    if (od < edge) { const w = ((edge - od) / edge) * 3.2 + 0.7; vx += (ox / Math.max(0.01, od)) * w; vz += (oz / Math.max(0.01, od)) * w; }
  }
  for (const o of orbs) {
    if (o.alt !== alt) continue;
    const ox = p.x - o.x, oz = p.z - o.z, od = Math.hypot(ox, oz), edge = (o.radius || 2) + 1.8;
    if (od < edge) { const w = ((edge - od) / edge) * 2.8 + 0.5; vx += (ox / Math.max(0.01, od)) * w; vz += (oz / Math.max(0.01, od)) * w; }
  }
  const toPortal = climb && climb.kind === 'portal';
  if (!toPortal) {
    for (const pt of PORTALS) {
      if (pt.alt !== alt) continue;
      const ox = p.x - pt.x, oz = p.z - pt.z, od = Math.hypot(ox, oz);
      if (od < 3.1 && od > 0.001) { const w = ((3.1 - od) / 3.1) * 1.5; vx += (ox / od) * w; vz += (oz / od) * w; }
    }
  }
  if (!mapActive) {
    const rr = Math.hypot(p.x, p.z) || 0.001;
    if (p.alt === 0) {
      const maxR = LEVEL_R[0] - 2.0;
      if (rr > maxR) { const w = ((rr - maxR) / 2.0) * 2.2; vx -= (p.x / rr) * w; vz -= (p.z / rr) * w; }
    } else if (p.alt === 1) {
      const maxR = LEVEL_R[1] - 1.5;
      if (rr > maxR) { const w = ((rr - maxR) / 1.5) * 2.2; vx -= (p.x / rr) * w; vz -= (p.z / rr) * w; }
      const minR = LEVEL_INNER[1] + 1.35;
      if (rr < minR) { const w = ((minR - rr) / 1.35) * 2.2; vx += (p.x / rr) * w; vz += (p.z / rr) * w; }
    } else if (p.alt === 2) {
      const maxR = LEVEL_R[2] - 1.2;
      if (rr > maxR) { const w = ((rr - maxR) / 1.2) * 2.2; vx -= (p.x / rr) * w; vz -= (p.z / rr) * w; }
    }
  } else {
    // marge plus faible que les bots (1,7 m) : les formes qui se touchent (ponts, crevées) restent traversables par le joueur
    const cM = mapClamp(alt, p.x, p.z, 0.8);
    const bdM = Math.hypot(cM.x - p.x, cM.z - p.z);
    if (bdM > 0.05) { vx += ((cM.x - p.x) / bdM) * 0.9; vz += ((cM.z - p.z) / bdM) * 0.9; }
  }
  return [vx, vz];
}

/* ---- Navigation sur grille (maps uniquement, harnais) ---- */
const SIMNAV = { map: null, walk: null, comp: null, alt: -1, dist: null, goalKey: '', recomputedAt: -99, gx: 0, gz: 0 };
const NAV_N = 100, NAV_OX = -50 * MS, NAV_OZ = -50 * MS;
function simNavOkPoint(alt, x, z) {
  if (!mapWalkable(alt, x, z, 0.75)) return false;
  for (const o of OBSTACLES[alt]) if (Math.hypot(x - o.x, z - o.z) < o.r + 0.7) return false;
  for (const rp of RAMPS) {
    if (rp.from !== alt) continue;
    const rx = x - rp.bx, rz = z - rp.bz, s = (rx * rp.hx + rz * rp.hz) / rp.len, lat = Math.abs(rx * rp.hz - rz * rp.hx);
    if (s > 0.0 && s < 1.05 && lat < rp.w / 2 + 0.55) return false;
  }
  return true;
}
function simNavBuild() {
  const w = [null, null, null], comps = [null, null, null];
  for (let alt = 0; alt < 3; alt++) {
    const arr = new Uint8Array(NAV_N * NAV_N);
    for (let j = 0; j < NAV_N; j++) for (let i = 0; i < NAV_N; i++) {
      const x = NAV_OX + (i + 0.5) * MS, z = NAV_OZ + (j + 0.5) * MS;
      if (simNavOkPoint(alt, x, z)) arr[j * NAV_N + i] = 1;
    }
    w[alt] = arr;
    const comp = new Int16Array(NAV_N * NAV_N).fill(-1);
    const q = new Int32Array(NAV_N * NAV_N); let cid = 0;
    for (let s0 = 0; s0 < NAV_N * NAV_N; s0++) {
      if (!arr[s0] || comp[s0] >= 0) continue;
      let qh = 0, qt = 0; q[qt++] = s0; comp[s0] = cid;
      while (qh < qt) {
        const cur = q[qh++], ci = cur % NAV_N, cj = (cur / NAV_N) | 0;
        for (let k = 0; k < 4; k++) {
          const ni = ci + (k === 0 ? 1 : k === 1 ? -1 : 0), nj = cj + (k === 2 ? 1 : k === 3 ? -1 : 0);
          if (ni < 0 || nj < 0 || ni >= NAV_N || nj >= NAV_N) continue;
          const nidx = nj * NAV_N + ni; if (!arr[nidx] || comp[nidx] >= 0) continue;
          comp[nidx] = cid; q[qt++] = nidx;
        }
      }
      cid++;
    }
    comps[alt] = comp;
  }
  SIMNAV.walk = w; SIMNAV.comp = comps; SIMNAV.map = mapActive; SIMNAV.goalKey = ''; SIMNAV.alt = -1; SIMNAV.dist = null;
}
function simNavCellOf(x, z) {
  const i = Math.floor((x - NAV_OX) / MS), j = Math.floor((z - NAV_OZ) / MS);
  return { i, j, idx: j * NAV_N + i };
}
function simNavNearest(alt, x, z) {
  const w = SIMNAV.walk[alt]; if (!w) return -1;
  const c = simNavCellOf(x, z);
  if (c.i < -5 || c.j < -5 || c.i >= NAV_N + 5 || c.j >= NAV_N + 5) return -1;
  let best = -1, bd = 1e9;
  for (let dj = -6; dj <= 6; dj++) for (let di = -6; di <= 6; di++) {
    const i = c.i + di, j = c.j + dj; if (i < 0 || j < 0 || i >= NAV_N || j >= NAV_N) continue;
    const idx = j * NAV_N + i; if (!w[idx]) continue;
    const px = NAV_OX + (i + 0.5) * MS, pz = NAV_OZ + (j + 0.5) * MS;
    const d = (px - x) * (px - x) + (pz - z) * (pz - z); if (d < bd) { bd = d; best = idx; }
  }
  return best;
}
function simNavPlan(alt, gx, gz) {
  const w = SIMNAV.walk[alt]; if (!w) return false;
  const g = simNavNearest(alt, gx, gz); if (g < 0) return false;
  const dist = new Int32Array(NAV_N * NAV_N).fill(-1);
  const q = new Int32Array(NAV_N * NAV_N); let qh = 0, qt = 0;
  dist[g] = 0; q[qt++] = g;
  while (qh < qt) {
    const cur = q[qh++], ci = cur % NAV_N, cj = (cur / NAV_N) | 0;
    for (let k = 0; k < 4; k++) {
      const ni = ci + (k === 0 ? 1 : k === 1 ? -1 : 0), nj = cj + (k === 2 ? 1 : k === 3 ? -1 : 0);
      if (ni < 0 || nj < 0 || ni >= NAV_N || nj >= NAV_N) continue;
      const nidx = nj * NAV_N + ni; if (!w[nidx] || dist[nidx] >= 0) continue;
      dist[nidx] = dist[cur] + 1; q[qt++] = nidx;
    }
  }
  SIMNAV.dist = dist; SIMNAV.alt = alt; return true;
}
function simNavClear(alt, x0, z0, x1, z1) {
  const d = Math.hypot(x1 - x0, z1 - z0), n = Math.max(1, Math.ceil(d / 0.6));
  for (let k = 1; k <= n; k++) { const t = k / n; if (!simNavOkPoint(alt, x0 + (x1 - x0) * t, z0 + (z1 - z0) * t)) return false; }
  return true;
}
function simNavSteer(p, gx, gz) {
  const alt = p.alt, ddx = gx - p.x, ddz = gz - p.z, dd = Math.hypot(ddx, ddz) || 1;
  if (!mapActive) return [ddx / dd, ddz / dd];
  if (SIMNAV.map !== mapActive || !SIMNAV.walk) simNavBuild();
  if (dd < 0.6) return [ddx / dd, ddz / dd];
  const key = alt + '|' + Math.round(gx * 0.5) + '|' + Math.round(gz * 0.5);
  if (SIMNAV.goalKey !== key || SIMNAV.alt !== alt || gameTime - SIMNAV.recomputedAt > 1.6) {
    if (simNavPlan(alt, gx, gz)) { SIMNAV.goalKey = key; SIMNAV.recomputedAt = gameTime; SIMNAV.gx = gx; SIMNAV.gz = gz; }
  }
  if (SIMNAV.alt === alt && SIMNAV.dist) {
    let cur = simNavNearest(alt, p.x, p.z);
    if (cur >= 0 && SIMNAV.dist[cur] >= 0) {
      const pts = []; let guard = 0;
      while (cur >= 0 && guard++ < 400) {
        const i = cur % NAV_N, j = (cur / NAV_N) | 0;
        pts.push({ x: NAV_OX + (i + 0.5) * MS, z: NAV_OZ + (j + 0.5) * MS });
        const dcur = SIMNAV.dist[cur]; if (dcur === 0) break;
        let next = -1;
        for (let k = 0; k < 8; k++) {
          const di = [1, -1, 0, 0, 1, 1, -1, -1][k], dj = [0, 0, 1, -1, 1, -1, 1, -1][k];
          const ni = i + di, nj = j + dj; if (ni < 0 || nj < 0 || ni >= NAV_N || nj >= NAV_N) continue;
          if (di && dj && (!SIMNAV.walk[alt][j * NAV_N + ni] || !SIMNAV.walk[alt][nj * NAV_N + i])) continue;
          const nidx = nj * NAV_N + ni;
          if (SIMNAV.dist[nidx] >= 0 && SIMNAV.dist[nidx] < dcur) { next = nidx; break; }
        }
        if (next < 0) break; cur = next;
      }
      // lissage : on vise le point du chemin le plus lointain relié sans obstacle
      for (let k = pts.length - 1; k >= 0; k--) {
        if (k === pts.length - 1 || simNavClear(alt, p.x, p.z, pts[k].x, pts[k].z)) {
          const dx = pts[k].x - p.x, dz = pts[k].z - p.z, dl = Math.hypot(dx, dz);
          if (dl > 0.15) return [dx / dl, dz / dl];
          break;
        }
      }
    }
  }
  return [ddx / dd, ddz / dd];
}

function simPilotSet(dt) {
  const p = player, pl = SIM.pilot;
  if (!p || !p.alive) { input.simX = 0; input.simZ = 0; input.fire = false; return; }
  pl.thinkT -= dt;
  let vx = 0, vz = 0, fire = false, climbing = false;
  const hpFrac = p.hp / Math.max(1, p.maxHp);
  if (p.onRamp) {
    vx = p.onRamp.hx; vz = p.onRamp.hz; climbing = true;
  } else {
    if (pl.thinkT <= 0) {
      pl.thinkT = 0.16;
      let tgt = pl.targetId ? getEntityById(pl.targetId) : null;
      if (tgt && (!tgt.alive || tgt.alt !== p.alt)) tgt = null;
      if (tgt && (dist2d(p.x, p.z, tgt.x, tgt.z) > 30 || !hasLineOfSight(p.alt, p.x, p.z, tgt.x, tgt.z))) tgt = null;
      if (!tgt) tgt = simNearestBot(p, 26);
      pl.targetId = tgt ? tgt.id : null;
      // cristal tout proche : un débutant le ramasse d'abord (priorité au ramassage)
      pl.grab = 0;
      { let bd = 7.5, near = null; for (const q of pickups) { if (!q || q.alt !== p.alt || q.temp) continue; if (!simSameShape(p, q.alt, q.x, q.z)) continue; const d = dist2d(p.x, p.z, q.x, q.z); if (d < bd) { bd = d; near = q; } }
        if (near) { pl.grab = 1; pl.targetId = null; tgt = null; pl.gatherX = near.x; pl.gatherZ = near.z; } }
      const fog = mapActive ? mapActive.fog : { x: 0, z: 0 };
      const rFog = dist2d(p.x, p.z, fog.x, fog.z);
      const seq = mistSeq();
      const left = Math.max(0, mist.nextShrinkAt - gameTime);
      const nextR = mist.phase < seq.length - 1 ? seq[mist.phase + 1] : mist.current;
      const outsideSoon = rFog > mist.current - 1.5;
      const doomed = !mapActive && ((p.alt === 0 && nextR <= 48) || (p.alt === 1 && nextR <= 25));
      const deadline = (p.alt === 0 && gameTime > 158) || (p.alt === 1 && gameTime > 300);
      const wantClimb = p.alt < 2 && (outsideSoon || (left <= 15 && doomed) || deadline || (pl.climb && pl.climb.alt === p.alt));
      if (wantClimb) {
        if (!pl.climb || pl.climb.alt !== p.alt) pl.climb = simChooseClimb(p);
      } else pl.climb = null;
      if (!pl.climb && !pl.grab) {
        if (!tgt) {
          const pk = simNearestPickup(p);
          if (pk) { pl.gatherX = pk.x; pl.gatherZ = pk.z; pl.roamT = 0; }
          else if (mapActive) {
            // aucun cristal à portée : on explore la forme (nouveau point toutes les 6 s ou dès qu'il est atteint)
            if (!pl.roamT || pl.roamT < gameTime || Math.hypot(pl.roamX - p.x, pl.roamZ - p.z) < 1.6) {
              const rp = simRoamGoal(p);
              if (rp) { pl.roamX = rp.x; pl.roamZ = rp.z; pl.roamT = gameTime + 6; }
            }
            if (pl.roamX != null) { pl.gatherX = pl.roamX; pl.gatherZ = pl.roamZ; }
            else { const sg = simSafeGoal(p, fog); pl.gatherX = sg.x; pl.gatherZ = sg.z; }
          } else { const sg = simSafeGoal(p, fog); pl.gatherX = sg.x; pl.gatherZ = sg.z; }
        }
      }
      pl.safeNow = rFog > mist.current - 2.5;
    }
    const tgt = pl.targetId ? getEntityById(pl.targetId) : null;
    const climb = pl.climb;
    if (climb) {
      climbing = true;
      if (climb.kind === 'portal') {
        if (p.portalCd > 1.5 && p.alt === climb.alt) {
          // le portail visé ne répond pas (autre étage) : on reprend un choix
          pl.climb = null; pl.thinkT = 0;
        } else if (p.alt === climb.alt) {
          [vx, vz] = simNavSteer(p, climb.x, climb.z);
        }
      } else if (climb.alt === p.alt) {
        const rp = climb.obj;
        const rx = p.x - rp.bx, rz = p.z - rp.bz;
        const s = (rx * rp.hx + rz * rp.hz) / rp.len;
        const lat = rx * rp.hz - rz * rp.hx;
        const preX = rp.bx - rp.hx * 1.6, preZ = rp.bz - rp.hz * 1.6;
        if (Math.abs(lat) <= rp.w / 2 - 0.65 && s > -0.6 && s < 0) {
          // aligné juste derrière la base : on entre dans l'axe (l'accroche se fait dans les 8 premiers %)
          const tX = rp.bx + rp.hx * 1.4, tZ = rp.bz + rp.hz * 1.4;
          const dx = tX - p.x, dz = tZ - p.z, d = Math.hypot(dx, dz) || 1; vx = dx / d; vz = dz / d;
        } else { [vx, vz] = simNavSteer(p, preX, preZ); }
      }
      if (pl.climb === climb && p.alt === climb.alt) {
        // tir opportuniste pendant la montée si un ennemi est à portée et droit devant
        if (tgt && tgt.alive) {
          const d = dist2d(p.x, p.z, tgt.x, tgt.z);
          if (d < 9 && p.fireTimer <= 0 && hasLineOfSight(p.alt, p.x, p.z, tgt.x, tgt.z)) { /* pas de tir : le stick monte */ }
        }
      }
    } else if (pl.safeNow && !pl.grab) {
      // hors zone sûre : on revient vers le centre avant de combattre (pas de tir pendant la retraite)
      const fog = mapActive ? mapActive.fog : { x: 0, z: 0 };
      const sg = simSafeGoal(p, fog);
      [vx, vz] = simNavSteer(p, sg.x, sg.z);
    } else if (pl.grab) {
      [vx, vz] = simNavSteer(p, pl.gatherX, pl.gatherZ);
    } else if (tgt && tgt.alive) {
      const dx = tgt.x - p.x, dz = tgt.z - p.z, d = Math.hypot(dx, dz) || 1;
      const ux = dx / d, uz = dz / d;
      const combo = comboOf(p);
      const los = hasLineOfSight(p.alt, p.x, p.z, tgt.x, tgt.z);
      if (d <= (combo.range || 15) + 1.2 && los) {
        // visée : le stick pointe la cible, le tir part dans l'axe du déplacement (pas de strafe ni de repli pendant le tir)
        vx = ux; vz = uz; fire = true;
      } else if (mapActive && d > 6) {
        const nv = simNavSteer(p, tgt.x, tgt.z); vx = nv[0]; vz = nv[1];
      } else {
        vx = ux; vz = uz;
      }
    } else {
      const gx = pl.gatherX - p.x, gz = pl.gatherZ - p.z, gd = Math.hypot(gx, gz) || 1;
      if (gd > 0.3) {
        if (mapActive) { const nv = simNavSteer(p, pl.gatherX, pl.gatherZ); vx = nv[0]; vz = nv[1]; }
        else { vx = gx / gd; vz = gz / gd; }
      }
    }
    [vx, vz] = simAvoid(p, vx, vz, pl.climb);
    // anti-blocage : si le joueur ne bouge presque plus, petit détour latéral temporaire
    const moved = Math.hypot(p.x - pl.lastX, p.z - pl.lastZ);
    pl.lastX = p.x; pl.lastZ = p.z;
    if (moved < 0.06) pl.stuckT += dt; else pl.stuckT = Math.max(0, pl.stuckT - dt * 2);
    if (pl.stuckT > 0.8) {
      pl.stuckT = 0; pl.detourT = 0.55;
      const a = Math.atan2(vz || Math.sin(p.facing || 0), vx || Math.cos(p.facing || 0)) + (pl.rng() < 0.5 ? 1 : -1) * 1.35;
      pl.detourX = Math.sin(a); pl.detourZ = Math.cos(a);
    }
    if (pl.detourT > 0) { pl.detourT -= dt; vx = pl.detourX; vz = pl.detourZ; fire = false; }
  }
  const l = Math.hypot(vx, vz);
  if (l > 1) { vx /= l; vz /= l; }
  input.simX = vx; input.simZ = vz; input.fire = fire;
}

function simInstall() {
  if (SIM.installed) return;
  SIM.installed = true;
  simQuiet = true;
  const noop = () => {};
  sfx = noop; sfxAt = noop; spellSfx = noop;
  updateHud = noop; updateCharPowerHud = noop;
  showToast = noop; showZoneToast = noop;
  saveProfile = noop;
  spawnRing = noop; addBurst = noop; spawnDrops = noop; spawnFireRing = noop; spawnJetFx = noop;
  spawnWindHit = noop; spawnIceCrash = noop; spawnBeamFlash = noop; spawnSpellLane = noop;
  flashScreen = noop; flashDamage = noop; showDamageNumber = noop; addKillFeed = noop; triggerWeaponKick = noop;
  const origCast = castSpell;
  castSpell = function (caster, tx, tz, aimDir) { if (SIM.pilot && caster && caster.isPlayer) SIM.pilot.shots++; return origCast(caster, tx, tz, aimDir); };
  document.body.classList.add('touch-ui');
}

function simPilotAct(dt) {
  if (SIM.profile !== 'confirme' || !player || !player.alive || state !== 'playing') return;
  const p = player, pl = SIM.pilot; if (!pl) return;
  const tgt = pl.targetId ? getEntityById(pl.targetId) : null;
  const d = tgt && tgt.alive && tgt.alt === p.alt ? dist2d(p.x, p.z, tgt.x, tgt.z) : 99;
  const los = (tgt && tgt.alive && d < 30) ? hasLineOfSight(p.alt, p.x, p.z, tgt.x, tgt.z) : false;
  // 1) Pouvoirs du personnage (Faucheur : 0 = Invocation de zombies, 1 = Faux céleste)
  if (p.charPowers) {
    if (p.charPowers[1] && p.charPowers[1].left <= 0.01 && input.fire && d < 8.5 && los) { if (triggerCharPower(1)) pl.charPowerUses++; }
    if (p.charPowers[0] && p.charPowers[0].left <= 0.01 && (d < 26 || gameTime > 4)) { if (triggerCharPower(0)) pl.charPowerUses++; }
  }
  // 2) Surcharge (débloquée au niveau 10) : dès qu'un ennemi est à portée de tir
  if (p.ultUnlocked && p.powerCd <= 0.05 && input.fire && d < 16) { if (tryUsePower()) pl.powerUses++; }
  // 3) DASH : pression vers une cible lointaine, ou esquive quand la vie baisse avec un ennemi proche
  if ((p.dashCharges || 0) > 0 && !(p.dashT > 0) && !(p.freeze > 0)) {
    const hpFrac = p.hp / Math.max(1, p.maxHp);
    const before = p.dashCharges;
    if (hpFrac < 0.55 && d < 9) requestDash();
    else if (!pl.climb && !pl.grab && !pl.safeNow && los && input.fire && d >= 10 && d < 21) requestDash();
    if (p.dashCharges < before) pl.dashUses++;
  }
}

function simStart(opts) {
  simInstall();
  const level = clamp(opts.level | 0, 1, 15);
  profile.tutorialDone = true; profile.levelsUnlocked = 15; profile.selectedLevel = level;
  profile.characters = CHARACTERS.map((c) => c.key);
  SIM.profile = opts.pilot || 'debutant';
  profile.selectedCharacter = opts.hero || (SIM.profile === 'confirme' ? 'faucheur' : 'paysan');
  profile.settings.aimAssistOn = true; profile.settings.aimAssistStrength = 'normal';
  tut.force = false; tut.active = false; forcedMapKey = null;
  matchLoadSeq++;
  cancelResultReveal();
  gameState = ((opts.seed >>> 0) || 1);
  beginMatch('lance');
  SIM.pilot = simNewPilot(opts.seed);
  SIM.pilot.dashUses = 0; SIM.pilot.powerUses = 0; SIM.pilot.charPowerUses = 0;
  input.fire = false; input.autoFire = false; input.firePending = false; input.power = false; input.powerPending = false;
  input.joyX = 0; input.joyY = 0; input.simX = 0; input.simZ = 0;
}

function simRunOne(opts) {
  const dt = opts.dt || (1 / 30), maxTime = opts.maxTime || 480;
  simStart(opts);
  const pl = SIM.pilot;
  let steps = 0, survived2 = false, deathT = null, hpAt120 = null, reachedLvl = 0;
  const maxSteps = Math.ceil(maxTime / dt);
  const trace = [], altChanges = [];
  const traceEvery = opts.traceEvery || 15;
  let nextTrace = traceEvery, lastAlt = -1, lastClimb = '';
  while (state === 'playing' && steps < maxSteps) {
    simPilotSet(dt);
    if (currentOffer.length) resolveTalentChoice(simPickCard(currentOffer, SIM.profile), true);
    updateGame(dt);
    simPilotAct(dt);
    steps++;
    if (player && player.level > reachedLvl) reachedLvl = player.level;
    if (hpAt120 == null && gameTime >= 120) {
      survived2 = !!(player && player.alive);
      hpAt120 = player ? Math.round(player.hp) : 0;
    }
    if (player && player.alt !== lastAlt) { lastAlt = player.alt; altChanges.push({ t: Math.round(gameTime), alt: player.alt, x: Math.round(player.x), z: Math.round(player.z) }); }
    const cl = SIM.pilot && SIM.pilot.climb ? SIM.pilot.climb.kind + ':' + SIM.pilot.climb.alt : '';
    if (gameTime >= nextTrace) {
      const fogNow = mapActive ? mapActive.fog : { x: 0, z: 0 };
      const tgp = SIM.pilot && SIM.pilot.targetId ? getEntityById(SIM.pilot.targetId) : null;
      trace.push({ t: Math.round(gameTime), alt: player ? player.alt : -1, lvl: player ? player.level : 0, alive: aliveCount, hp: player ? Math.round(player.hp) : 0, r: player ? Math.round(dist2d(player.x, player.z, fogNow.x, fogNow.z)) : 0, mist: Math.round(mist.current), climb: cl, x: player ? +player.x.toFixed(1) : 0, z: player ? +player.z.toFixed(1) : 0, onRamp: player && player.onRamp ? player.onRamp.id : '', tgt: SIM.pilot && SIM.pilot.targetId ? 1 : 0, td: tgp && player ? +dist2d(player.x, player.z, tgp.x, tgp.z).toFixed(1) : -1, thp: tgp ? Math.round(tgp.hp) : 0, tkey: tgp ? tgp.comboKey : '', tlvl: tgp ? tgp.level : 0, ttier: tgp ? tgp.tier : '', shots: pl.shots, pc: player ? player.comboKey : '' });
      nextTrace += traceEvery;
    }
    if (deathT == null && player && !player.alive) deathT = +gameTime.toFixed(1);
  }
  if (deathT == null && player && !player.alive) deathT = +gameTime.toFixed(1);
  const won = state === 'victory';
  if (state === 'playing') { state = 'menu'; } // timeout de sécurité (pas une victoire)
  const res = {
    level: opts.level, hero: opts.hero || (SIM.profile === 'confirme' ? 'faucheur' : 'paysan'), pilot: SIM.profile, seed: opts.seed >>> 0, dt: +dt.toFixed(4),
    dashUses: pl.dashUses || 0, charPowerUses: pl.charPowerUses || 0, powerUses: pl.powerUses || 0,
    charPowers: player && player.charPowers ? player.charPowers.map((x) => x.name) : [],
    outcome: won ? 'victory' : (state === 'defeat' || (player && !player.alive)) ? 'defeat' : 'timeout',
    time: +gameTime.toFixed(1), won, survived2, hpAt120, deathT: deathT == null ? null : deathT,
    playerLevel: player ? player.level : 0, playerAlt: player ? player.alt : 0, aliveEnd: aliveCount, kills: killCount,
    shots: pl.shots, botAlive: bots ? bots.filter((b) => b.alive).length : 0,
    map: mapActive ? mapActive.def.key : 'arene', trace, altChanges, fogSeq: mistSeq().slice(), fogCenter: mapActive ? { x: Math.round(mapActive.fog.x), z: Math.round(mapActive.fog.z) } : { x: 0, z: 0 }
  };
  if (opts.trace) res.fullTrace = trace;
  return res;
}

function simBatch(opts) {
  const out = [];
  for (const seed of opts.seeds) {
    try { out.push(simRunOne({ level: opts.level, hero: opts.hero, pilot: opts.pilot || 'debutant', seed, dt: opts.dt, maxTime: opts.maxTime })); }
    catch (e) { out.push({ level: opts.level, seed, pilot: opts.pilot || 'debutant', error: String((e && e.stack) || e) }); }
  }
  return out;
}

function simAudit(level) {
  simStart({ level, hero: 'paysan', seed: 12345 });
  const cfg = difficultyConfig();
  const rar = {};
  let hpSum = 0, lvlSum = 0;
  for (const b of bots) {
    hpSum += b.maxHp; lvlSum += b.level;
    const r = CHAR_MAP[b.charKey] ? CHAR_MAP[b.charKey].rarity : -1;
    rar[r] = (rar[r] || 0) + 1;
  }
  const res = {
    level, map: mapActive ? mapActive.def.key : 'arene', title: mapActive ? mapActive.def.name : 'Arène des Trois Cimes',
    cfg: { tierCap: cfg.tierCap, minSkinRarity: cfg.minSkinRarity, maxSkinRarity: cfg.maxSkinRarity, botCharPowers: cfg.botCharPowers, botHpMult: cfg.botHpMult, botDmgMult: cfg.botDmgMult, botCastMult: cfg.botCastMult, aggroMult: cfg.aggroMult },
    playerHp: player.maxHp, playerDmgScaleHint: 'V250 dmg',
    botAvgMaxHp: +(hpSum / bots.length).toFixed(1), botMaxHpMin: Math.min(...bots.map((b) => b.maxHp)), botMaxHpMax: Math.max(...bots.map((b) => b.maxHp)),
    botAvgLevelStart: +(lvlSum / bots.length).toFixed(2), botRarities: rar, botPowers: bots.filter((b) => b.charPowers && b.charPowers.length).length,
    botTiers: bots.reduce((m, b) => { m[b.tier] = (m[b.tier] || 0) + 1; return m; }, {}),
    botSkins: [...new Set(bots.map((b) => b.charKey))].length
  };
  state = 'menu';
  return res;
}

function simDebug() {
  return {
    mapActive: mapActive ? mapActive.def.key : null, fog: mapActive ? mapActive.fog : null,
    ramps: RAMPS.map((r) => ({ id: r.id, from: r.from, to: r.to, bx: +r.bx.toFixed(1), bz: +r.bz.toFixed(1), tx: +r.tx.toFixed(1), tz: +r.tz.toFixed(1), hx: +r.hx.toFixed(2), hz: +r.hz.toFixed(2), len: +r.len.toFixed(1), w: r.w })),
    portals: PORTALS.map((p) => ({ id: p.id, alt: p.alt, x: +p.x.toFixed(1), z: +p.z.toFixed(1), toAlt: p.toAlt, tx: +p.tx.toFixed(1), tz: +p.tz.toFixed(1) })),
    player: player ? { x: +player.x.toFixed(1), z: +player.z.toFixed(1), alt: player.alt, onRamp: player.onRamp ? player.onRamp.id : null, portalCd: +(player.portalCd || 0).toFixed(1) } : null,
    shapesAlt: [0, 1, 2].map((a) => mapActive && mapActive.def.alts[a] ? mapActive.def.alts[a].length : 0)
  };
}
window.__sim = { runOne: simRunOne, batch: simBatch, audit: simAudit, debug: simDebug, pilotCard: simPickCard };
window.__simV275 = { V250, DIFFICULTY_LEVELS, COMBOS: { ff: COMBOS.ff.dmg, ee: COMBOS.ee.dmg, vv: COMBOS.vv.dmg, fe: COMBOS.fe.dmg, fv: COMBOS.fv.dmg, ev: COMBOS.ev.dmg, fff: COMBOS.fff.dmg, eee: COMBOS.eee.dmg, eev: COMBOS.eev.dmg, vvf: COMBOS.vvf.dmg } };
