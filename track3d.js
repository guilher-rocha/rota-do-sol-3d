'use strict';
// PROTOTYPE - NOT FOR PRODUCTION
// Rota do Sol 3D: the tracks. Gameplay runs in track space (z along the road, x across it in
// road half-widths), exactly as the 2D game did; this file also lays each track out in the
// world in metres: a closed centreline with hills, the cross-section of the ground on both
// sides (promenade, beach, cliff, mountain, embankment), and where the sea begins. The sea is
// always outside the loop: each track is an island.

const SEG_LEN = 200, ROAD_W = 2000, RUMBLE_LEN = 3, LANES = 3, CAR_W = 640, CAR_LEN = 820;
const SEG_M = 1.2;          // metres of road per segment (top speed 60 segments/s = 72 m/s = 260 km/h)
const HALF_M = 7;           // metres in one road half-width
const HILL_M = 0.0028;      // metres per 2D height unit
const ROAD_BASE = 4;        // lowest road height above the sea, metres
const KREF = 0.0024;        // radians of turn per segment that count as one unit of bend
const TUN_W = 1.5, TUN_H = 8.5; // tunnel half-width (half-widths) and height (metres)

// Zones: ground colours, promenade width, how far the sea is (half-widths) and the shape
const ZONES = {
  orla:      { id: 'orla', walk: 0.34, sea: true, seaDist: 5.0, cliff: 0, dune: 0, mount: 0, landW: 6, land: [0, 255, 0] },
  coqueiral: { id: 'coqueiral', walk: 0, sea: true, seaDist: 6.0, cliff: 0, dune: 0.35, mount: 0, landW: 5, land: [70, 185, 0] },
  dunas:     { id: 'dunas', walk: 0, sea: false, seaDist: 15, cliff: 0, dune: 1, mount: 0, landW: 4, land: [255, 0, 0] },
  vila:      { id: 'vila', walk: 0.22, sea: true, seaDist: 4.2, cliff: 0, dune: 0, mount: 0, landW: 4, land: [170, 85, 0] },
  falesia:   { id: 'falesia', walk: 0, sea: true, seaDist: 2.5, cliff: 1, dune: 0, mount: 0.3, landW: 3, land: [40, 160, 55] },
  tunel:     { id: 'tunel', walk: 0.22, sea: false, seaDist: 15, cliff: 0, dune: 0, mount: 1, landW: 3, land: [0, 180, 75], tunnel: true },
};

const TRACKS = [
  { id: 'orla-dourada', name: 'Orla Dourada', weather: 'sol', seed: 101,
    desc: 'Calçadão, coqueiros e dunas. Larga e rápida, boa para aprender.',
    pieces: [
      ['orla', 80, 0, 0], ['orla', 140, 2, 0], ['orla', 100, 0, 15], ['orla', 160, -3, -15], ['orla', 80, 0, 0],
      ['coqueiral', 140, 4, 25], ['coqueiral', 100, 0, -10], ['coqueiral', 120, -2, 20],
      ['dunas', 110, 0, 30], ['dunas', 140, -5, -25], ['dunas', 90, 0, -20], ['dunas', 130, 4, 15],
      ['vila', 120, 0, 0], ['vila', 150, -3, -10], ['coqueiral', 120, 5, 0],
      ['orla', 130, -2, 10], ['orla', 160, 3, -10], ['orla', 120, 0, 0], ['orla', 150, 4, 0], ['orla', 90, 0, 0],
    ] },
  { id: 'baia-do-farol', name: 'Baía do Farol', weather: 'entardecer', seed: 202,
    desc: 'Falésias, um túnel na rocha e o farol. Curvas fechadas.',
    pieces: [
      ['vila', 70, 0, 0], ['vila', 110, -3, 0], ['vila', 80, 0, 20],
      ['falesia', 120, 5, 30], ['falesia', 80, 0, 10], ['falesia', 120, -4, -20],
      ['tunel', 150, 1, 0],
      ['falesia', 110, 6, 0], ['falesia', 90, -6, -20], ['falesia', 120, 3, 20],
      ['coqueiral', 140, 0, -30], ['coqueiral', 120, -5, 0],
      ['dunas', 100, 0, 25], ['dunas', 130, 4, -25],
      ['orla', 140, -2, 0], ['orla', 120, 5, 0], ['vila', 120, 0, 0], ['vila', 100, -3, 0], ['vila', 80, 0, 0],
    ] },
  { id: 'costa-do-recife', name: 'Costa do Recife', weather: 'chuva', seed: 303,
    desc: 'Vila de pescadores, morros e túnel. Sobe e desce sem parar.',
    pieces: [
      ['orla', 70, 0, 0], ['orla', 110, 3, 20], ['orla', 90, -3, -20],
      ['vila', 120, 0, 30], ['vila', 100, 5, -10], ['vila', 90, -5, -20],
      ['coqueiral', 130, 0, 40], ['coqueiral', 110, 4, -40],
      ['tunel', 110, 2, 0],
      ['falesia', 130, -4, 20], ['falesia', 110, 6, -20], ['falesia', 100, 0, 30],
      ['dunas', 120, -3, -30], ['dunas', 100, 3, 20], ['dunas', 90, -4, -20],
      ['orla', 130, 2, 10], ['orla', 140, -5, -10], ['orla', 120, 0, 0], ['orla', 90, 3, 0], ['orla', 80, 0, 0],
    ] },
];

const easeIn = (a, b, p) => a + (b - a) * Math.pow(p, 2);
const easeInOut = (a, b, p) => a + (b - a) * (-Math.cos(p * Math.PI) / 2 + 0.5);
const trackCache = {};
function getTrack(i) { return trackCache[i] || (trackCache[i] = buildTrack(TRACKS[i])); }

function buildTrack(def) {
  const segs = [];
  let lastY = 0;
  function add(curve, y, zone) {
    const n = segs.length;
    segs.push({ index: n, curve, zone, y1: lastY, y2: y, sprites: [], cars: [], tunnel: !!zone.tunnel, sea: 1, seaDist: 60, puddle: null, cphys: 0 });
    lastY = y;
  }
  function addRoad(len, curve, hill, zone) {
    const enter = Math.round(len * 0.25), hold = Math.round(len * 0.5), leave = len - enter - hold;
    const startY = lastY, endY = startY + hill * SEG_LEN, total = enter + hold + leave;
    for (let n = 0; n < enter; n++) add(easeIn(0, curve, n / enter), easeInOut(startY, endY, n / total), zone);
    for (let n = 0; n < hold; n++) add(curve, easeInOut(startY, endY, (enter + n) / total), zone);
    for (let n = 0; n < leave; n++) add(easeInOut(curve, 0, n / leave), easeInOut(startY, endY, (enter + hold + n) / total), zone);
  }
  for (const p of def.pieces) addRoad(p[1], p[2], p[3], ZONES[p[0]]);
  addRoad(80, 0, -lastY / SEG_LEN, ZONES[def.pieces[def.pieces.length - 1][0]]);
  const T = { def, segments: segs, length: segs.length * SEG_LEN, N: segs.length };
  layout(T);
  smoothParams(T);
  decorate(T, makeRng(def.seed));
  T.items = itemPlan(T);
  T.ramps = rampPlan(T);
  return T;
}

// Item placement has its own seed: adding boxes never changes the track decoration RNG.
function rampPlan(T) {
  const N = T.N, rand = makeRng((T.def.seed ^ 0xA17E5) >>> 0);
  const lengthM = Math.max(10, Number(tune.rampLength) || 18);
  const halfLen = Math.ceil((lengthM / SEG_M) / 2);
  const wanted = Math.max(2, Math.round(Number(tune.rampsPerTrack) || 2));
  const candidates = [];
  const safe = (i, curveLimit, slopeLimit) => {
    for (let d = -14; d <= 14; d++) {
      const j = (i + d + N) % N, seg = T.segments[j];
      if (seg.tunnel || Math.abs(seg.cphys) > curveLimit) return false;
      const slope = Math.abs(T.PY[(j + 1) % N] - T.PY[j]) / SEG_M;
      if (slope > slopeLimit || T.clear[j] < 1.8) return false;
    }
    for (const box of T.items) {
      let d = Math.abs(box.seg - i); d = Math.min(d, N - d);
      if (d < halfLen + 10) return false;
    }
    return true;
  };
  for (let i = 70; i < N - 70; i++) {
    if (safe(i, 1.35, 0.05)) candidates.push(i);
  }
  if (candidates.length < wanted * 3) {
    candidates.length = 0;
    for (let i = 70; i < N - 70; i++) if (safe(i, 2.5, 0.07)) candidates.push(i);
  }
  // Shuffle with a track-specific RNG, then enforce broad spacing between ramps.
  for (let i = candidates.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1)); [candidates[i], candidates[j]] = [candidates[j], candidates[i]];
  }
  const chosen = [], minGap = Math.max(180, Math.floor(N / (wanted + 1) * 0.3));
  for (const seg of candidates) {
    if (chosen.some(r => { let d = Math.abs(r.seg - seg); d = Math.min(d, N - d); return d < minGap; })) continue;
    chosen.push({ seg, z: seg * SEG_LEN + SEG_LEN * 0.5 });
    if (chosen.length >= wanted) break;
  }
  // A final relaxed pass keeps at least two ramps on unusually curved tracks.
  if (chosen.length < 2) {
    for (let i = 70; i < N - 70 && chosen.length < 2; i += 7) {
      if (chosen.some(r => Math.abs(r.seg - i) < 150)) continue;
      if (T.segments[i].tunnel || T.clear[i] < 1.6 || Math.abs(T.segments[i].cphys) > 3) continue;
      if (Math.abs(T.PY[(i + 1) % N] - T.PY[i]) / SEG_M > 0.07) continue;
      if (T.items.some(box => { let d = Math.abs(box.seg - i); d = Math.min(d, N - d); return d < halfLen + 8; })) continue;
      chosen.push({ seg: i, z: i * SEG_LEN + SEG_LEN * 0.5 });
    }
  }
  const height = Math.max(0.6, Number(tune.rampHeight) || 1.4);
  const width = 1.5;
  return chosen.sort((a, b) => a.z - b.z).map((r, i) => ({
    id: `${T.def.id}-ramp-${i + 1}`, seg: r.seg, z: r.z, x: 0,
    startZ: r.z - (lengthM / SEG_M * SEG_LEN) / 2, endZ: r.z + (lengthM / SEG_M * SEG_LEN) / 2,
    length: lengthM / SEG_M * SEG_LEN, lengthM, width, height,
  }));
}

function itemPlan(T) {
  const items = [], N = T.N, spacing = Math.max(80, Number(tune.itemSpacing) || 150);
  const lanes = [-0.56, 0, 0.56], kinds = ['nitro', 'escudo', 'oleo'];
  const rand = makeRng((T.def.seed ^ 0x51A7C3) >>> 0);
  const safeTunnel = (i, radius = 14) => {
    for (let d = -radius; d <= radius; d++) if (T.segments[(i + d + N) % N].tunnel) return false;
    return true;
  };
  let group = 0;
  for (let base = 36 + Math.floor(rand() * 28); base < N - 36; base += spacing) {
    const seg = Math.round(base + (rand() - 0.5) * Math.min(24, spacing * 0.16));
    if (seg < 36 || seg >= N - 36 || !safeTunnel(seg)) continue;
    // Keep all three choices together and approximately centred on the racing lanes.
    const shift = Math.floor(rand() * 3);
    for (let lane = 0; lane < 3; lane++) {
      items.push({ id: `${T.def.id}-${group}-${lane}`, seg, z: seg * SEG_LEN + SEG_LEN * 0.5, x: lanes[lane], kind: kinds[(lane + shift) % 3] });
    }
    group++;
  }
  return items;
}

// ---- The centreline ------------------------------------------------------------------------
// The curves alone rarely add up to one full turn: a small even turn is added to every segment
// to close the loop, and the scale and direction that cross themselves least, with the most
// room between distant parts of the road, are kept.
function mapPoints(segs, K, dir) {
  const N = segs.length; let sum = 0; for (const s of segs) sum += s.curve;
  const bias = (dir * Math.PI * 2 - sum * K) / N;
  let a = 0, x = 0, y = 0; const pts = [];
  for (let i = 0; i < N; i++) { pts.push([x, y]); a += segs[i].curve * K + bias; x += Math.sin(a); y -= Math.cos(a); }
  for (let i = 0; i < N; i++) { pts[i][0] -= (x * i) / N; pts[i][1] -= (y * i) / N; }
  return pts;
}
function crossings(pts) {
  const P = []; for (let i = 0; i < pts.length; i += 8) P.push(pts[i]);
  const o = (p, q, r) => Math.sign((q[0] - p[0]) * (r[1] - p[1]) - (q[1] - p[1]) * (r[0] - p[0]));
  let n = 0;
  for (let i = 0; i < P.length; i++) for (let j = i + 2; j < P.length; j++) {
    if (i === 0 && j === P.length - 1) continue;
    const a = P[i], b = P[(i + 1) % P.length], c = P[j], d = P[(j + 1) % P.length];
    if (o(a, b, c) !== o(a, b, d) && o(c, d, a) !== o(c, d, b)) n++;
  }
  return n;
}
function clearances(pts, step, gap) { // per sample: distance to the nearest point far along the road
  const P = []; for (let i = 0; i < pts.length; i += step) P.push(pts[i]);
  const n = P.length, out = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    let best = Infinity;
    for (let j = 0; j < n; j++) {
      let d = Math.abs(i - j); d = Math.min(d, n - d); if (d < gap) continue;
      const dx = P[i][0] - P[j][0], dy = P[i][1] - P[j][1], q = dx * dx + dy * dy;
      if (q < best) best = q;
    }
    out[i] = Math.sqrt(best);
  }
  return out;
}
function layout(T) {
  const segs = T.segments, N = T.N;
  let best = null, bestScore = -Infinity;
  for (const K of [0.0016, 0.002, 0.0024, 0.0028, 0.0032]) for (const dir of [1, -1]) {
    const pts = mapPoints(segs, K, dir), cr = crossings(pts);
    const cl = clearances(pts, 6, 40);
    let mn = Infinity; for (const c of cl) mn = Math.min(mn, c);
    const score = -cr * 1e6 + mn - Math.abs(K - KREF) * 2000;
    if (score > bestScore) { bestScore = score; best = { pts, K, dir }; }
  }
  const pts = best.pts;
  T.K = best.K;
  // World arrays (N + 1 entries; the last repeats the first so the loop closes)
  const PX = new Float32Array(N + 1), PZ = new Float32Array(N + 1), PY = new Float32Array(N + 1);
  const RX = new Float32Array(N + 1), RZ = new Float32Array(N + 1), HD = new Float64Array(N + 1);
  let minY = Infinity;
  for (let i = 0; i < N; i++) { PX[i] = pts[i][0] * SEG_M; PZ[i] = pts[i][1] * SEG_M; PY[i] = segs[i].y1 * HILL_M; minY = Math.min(minY, PY[i]); }
  for (let i = 0; i < N; i++) PY[i] += ROAD_BASE - minY;
  PX[N] = PX[0]; PZ[N] = PZ[0]; PY[N] = PY[0];
  let prevH = 0;
  for (let i = 0; i < N; i++) {
    const a = (i - 1 + N) % N, b = (i + 1) % N;
    let dx = PX[b] - PX[a], dz = PZ[b] - PZ[a]; const l = Math.hypot(dx, dz) || 1; dx /= l; dz /= l;
    RX[i] = -dz; RZ[i] = dx;
    let h = Math.atan2(dx, -dz);
    if (i > 0) { while (h - prevH > Math.PI) h -= Math.PI * 2; while (h - prevH < -Math.PI) h += Math.PI * 2; }
    HD[i] = h; prevH = h;
  }
  RX[N] = RX[0]; RZ[N] = RZ[0];
  let hN = HD[0]; while (hN - prevH > Math.PI) hN -= Math.PI * 2; while (hN - prevH < -Math.PI) hN += Math.PI * 2; HD[N] = hN;
  for (let i = 0; i < N; i++) segs[i].cphys = (HD[i + 1] - HD[i]) / KREF;
  T.PX = PX; T.PY = PY; T.PZ = PZ; T.RX = RX; T.RZ = RZ; T.HD = HD;
  // Outside of the loop: the side away from the middle
  let cx = 0, cz = 0; for (let i = 0; i < N; i++) { cx += PX[i]; cz += PZ[i]; } cx /= N; cz /= N;
  let vote = 0; for (let i = 0; i < N; i += 10) vote += Math.sign((PX[i] - cx) * RX[i] + (PZ[i] - cz) * RZ[i]);
  T.sea = vote >= 0 ? 1 : -1; T.def.sea = T.sea; T.center = [cx, cz];
  // Room on each side: half the distance to far-away parts of the road, in half-widths
  const cl = clearances(pts, 4, 60), clear = new Float32Array(N);
  for (let i = 0; i < N; i++) clear[i] = (cl[Math.min(cl.length - 1, Math.floor(i / 4))] * SEG_M) / 2 / HALF_M;
  for (let pass = 0; pass < 3; pass++) for (let i = 0; i < N; i++) clear[i] = Math.min(clear[i], clear[(i + 1) % N] + 0.05, clear[(i - 1 + N) % N] + 0.05);
  T.clear = clear;
  // The minimap, from the world layout
  let minX = Infinity, maxX = -Infinity, minZ = Infinity, maxZ = -Infinity;
  for (let i = 0; i < N; i++) { minX = Math.min(minX, PX[i]); maxX = Math.max(maxX, PX[i]); minZ = Math.min(minZ, PZ[i]); maxZ = Math.max(maxZ, PZ[i]); }
  const sc = 1 / Math.max(maxX - minX, maxZ - minZ);
  T.map = []; for (let i = 0; i < N; i++) T.map.push([(PX[i] - (minX + maxX) / 2) * sc, (PZ[i] - (minZ + maxZ) / 2) * sc]);
  T.bounds = [minX, maxX, minZ, maxZ];
}

// Zone values eased along the road so beaches, cliffs and mountains blend into each other
function smoothParams(T) {
  const segs = T.segments, N = T.N, keys = ['walk', 'seaDist', 'cliff', 'dune', 'mount', 'landW'];
  T.prm = {};
  for (const k of keys) {
    const tgt = segs.map(s => s.zone[k]), v = Float32Array.from(tgt);
    for (let pass = 0; pass < 2; pass++) {
      for (let i = 0; i < N; i++) { const p = v[(i - 1 + N) % N]; v[i] = p + (tgt[i] - p) * (k === 'walk' ? 0.25 : 0.06); }
      for (let i = N - 1; i >= 0; i--) { const p = v[(i + 1) % N]; v[i] = v[i] + (p - v[i]) * (k === 'walk' ? 0 : 0.04); }
    }
    if (k === 'mount') for (let i = 0; i < N; i++) if (segs[i].tunnel) v[i] = 1;
    T.prm[k] = v;
  }
  const landC = segs.map(s => s.zone.land);
  T.landCol = landC;
  for (let i = 0; i < N; i++) { segs[i].sea = T.sea; segs[i].seaDist = Math.min(T.prm.seaDist[i], T.clear[i] - 0.5); }
}

// ---- The ground's cross-section ------------------------------------------------------------------
// Eight points from the kerb outwards: [offset in half-widths, height in metres above the road].
// Ground "colours" are texture weights: [sand, grass, rock] out of 255; what is left is wet sand / seabed
const COL = {
  curb: [0, 0, 255], sand: [255, 0, 0], dry: [255, 0, 0], wet: [110, 0, 0], bed: [0, 0, 0],
  rock: [0, 0, 255], rockD: [0, 0, 200], green: [0, 255, 0], scrub: [60, 120, 75], dirt: [90, 0, 165],
};
const PROF_A = [], PROF_B = [];
for (let k = 0; k < 8; k++) { PROF_A.push([0, 0, [0, 0, 0]]); PROF_B.push([0, 0, [0, 0, 0]]); }
function setP(p, o, h, c) { p[0] = o; p[1] = h; p[2][0] = c[0]; p[2][1] = c[1]; p[2][2] = c[2]; }
function mixP(out, A, B, t) {
  if (t <= 0) return; for (let k = 0; k < 8; k++) {
    out[k][0] = lerp(out[k][0], B[k][0], t); out[k][1] = lerp(out[k][1], B[k][1], t);
    for (let c = 0; c < 3; c++) out[k][2][c] = lerp(out[k][2][c], B[k][2][c], t);
  }
}
const PROF_T = []; for (let k = 0; k < 8; k++) PROF_T.push([0, 0, [0, 0, 0]]);
function noise1(x) { return Math.sin(x * 0.11) * 0.5 + Math.sin(x * 0.037 + 1.3) * 0.35 + Math.sin(x * 0.23 + 2.1) * 0.15; }
// Fills out[8] for segment i on one side (+1 right, -1 left)
function profile(T, i, side, out) {
  const P = T.prm, seaSide = side === T.sea;
  const walk = P.walk[i], a = 1.1 + walk, wh = walk > 0.03 ? 0.18 : 0.03;
  const roadY = T.PY[i], hR = roadY, clear = Math.max(a + 0.6, T.clear[i] - 0.2);
  const cliff = P.cliff[i], dune = P.dune[i], mount = P.mount[i], n = noise1(i + (side > 0 ? 0 : 500));
  if (seaSide) {
    const shore = Math.max(a + 1.2, T.segments[i].seaDist);
    setP(out[0], a, wh, COL.curb); setP(out[1], a + 0.08, 0.02, COL.sand);
    setP(out[2], a + (shore - a) * 0.35, -hR * 0.3 + dune * (1.5 + 1.5 * n), COL.dry);
    setP(out[3], shore - 0.9, -hR * 0.75 + 0.2 + dune * (1 + n), COL.sand);
    setP(out[4], shore - 0.3, -hR + 0.25, COL.wet); setP(out[5], shore, -hR - 0.05, COL.wet);
    setP(out[6], shore + 1.5, -hR - 1.6, COL.bed); setP(out[7], shore + 7, -hR - 7, COL.bed);
    if (cliff > 0) {
      const B = PROF_T;
      setP(B[0], a, wh, COL.curb); setP(B[1], a + 0.08, 0.05, COL.rock); setP(B[2], a + 0.45, 0.2, COL.rock);
      setP(B[3], a + 0.7, -hR * 0.35, COL.rockD); setP(B[4], shore - 0.35, -hR * 0.85, COL.rockD);
      setP(B[5], shore, -hR - 0.05, COL.rock); setP(B[6], shore + 1.5, -hR - 2, COL.bed); setP(B[7], shore + 7, -hR - 7, COL.bed);
      mixP(out, out, B, cliff);
    }
  } else {
    const drop = roadY - 1.5, lw = Math.max(a + 0.5, P.landW[i]), slope = Math.max(0.6, (drop * 2) / HALF_M);
    const lc = T.landCol[i];
    setP(out[0], a, wh, COL.curb); setP(out[1], a + 0.08, 0.02, lc);
    setP(out[2], lw * 0.55, 0.05 + dune * (1 + n), lc); setP(out[3], lw, dune * 1.5 * n, lc);
    setP(out[4], lw + slope, -drop, COL.dirt); setP(out[5], lw + slope + 1, -drop, lc);
    setP(out[6], lw + slope + 2, -drop, lc); setP(out[7], lw + slope + 3, -drop, lc);
    if (cliff > 0) {
      const B = PROF_T;
      setP(B[0], a, wh, COL.curb); setP(B[1], a + 0.08, 0.05, COL.scrub); setP(B[2], a + 0.5, 1.5 + n, COL.rock);
      setP(B[3], a + 1.2, 7 + 2 * n, COL.rock); setP(B[4], a + 2.4, 10 + 3 * n, COL.scrub); setP(B[5], a + 4, 6, COL.green);
      setP(B[6], a + 4 + slope, -drop, COL.dirt); setP(B[7], a + 5 + slope, -drop, COL.green);
      mixP(out, out, B, cliff);
    }
  }
  if (mount > 0) {
    const B = PROF_T, end = seaSide ? -hR - 3 : -(roadY - 1.5);
    setP(B[0], a, wh, COL.curb); setP(B[1], a + 0.08, 0.02, COL.rock);
    setP(B[2], TUN_W + 0.25, 7.5, COL.rock); setP(B[3], TUN_W + 0.7, 12.5 + 2 * n, COL.rock);
    setP(B[4], 3.6, 15 + 3 * n, COL.scrub); setP(B[5], 5.5, 10 + 2 * n, COL.green);
    setP(B[6], 8, 3, COL.green); setP(B[7], 10.5, end, seaSide ? COL.bed : COL.green);
    mixP(out, out, B, mount);
  }
  // Keep inside the room this side has, and always end below the sea or the island floor
  let prev = 0;
  for (let k = 0; k < 8; k++) {
    let o = out[k][0];
    if (o > clear - (7 - k) * 0.05) o = clear - (7 - k) * 0.05;
    if (o < prev + 0.02) o = prev + 0.02;
    out[k][0] = o; prev = o;
  }
  const floor = seaSide ? -hR - 2 : -(roadY - 1.5);
  if (out[7][1] > floor) out[7][1] = floor;
  return out;
}
// Ground height (metres above the road) at x half-widths across segment i
function groundAt(T, i, x) {
  const ax = Math.abs(x);
  if (ax <= 1.1) return ax > 1.0 ? 0.04 : 0;
  const pr = profile(T, i, x > 0 ? 1 : -1, PROF_A);
  if (ax <= pr[0][0]) return pr[0][1];
  for (let k = 0; k < 7; k++) {
    if (ax <= pr[k + 1][0]) { const t = (ax - pr[k][0]) / Math.max(1e-4, pr[k + 1][0] - pr[k][0]); return lerp(pr[k][1], pr[k + 1][1], t); }
  }
  return pr[7][1];
}
// World position of track point (z in track units, x in half-widths) into out = {x, y, z, h, pitch}
function trackToWorld(T, z, x, out, onGround) {
  const N = T.N, f = (((z % T.length) + T.length) % T.length) / SEG_LEN, i = Math.floor(f) % N, t = f - Math.floor(f);
  const j = i + 1;
  const rx = lerp(T.RX[i], T.RX[j], t), rz = lerp(T.RZ[i], T.RZ[j], t);
  let y = lerp(T.PY[i], T.PY[j], t);
  if (onGround && Math.abs(x) > 1.1) y += groundAt(T, i, x);
  out.x = lerp(T.PX[i], T.PX[j], t) + rx * x * HALF_M;
  out.z = lerp(T.PZ[i], T.PZ[j], t) + rz * x * HALF_M;
  out.y = y; out.h = lerp(T.HD[i], T.HD[j], t);
  out.pitch = Math.atan2(T.PY[j] - T.PY[i], SEG_M);
  out.i = i;
  return out;
}

function rampY(T, z, x) {
  if (!T.ramps || !T.ramps.length) return 0;
  for (const ramp of T.ramps) {
    if (Math.abs(x) > ramp.width * 0.5) continue;
    let d = z - ramp.startZ;
    if (d < 0) d += T.length;
    if (d < 0 || d > ramp.length) continue;
    const t = clamp(d / Math.max(1, ramp.length), 0, 1);
    return ramp.height * t;
  }
  return 0;
}

// ---- Props beside the road (offsets in half-widths, as in the 2D game) -------------------------
function put(seg, t, o, extra) { seg.sprites.push(Object.assign({ t, o }, extra || {})); }
function decorate(T, R) {
  const segs = T.segments, N = T.N, sea = T.sea, land = -sea;
  const pick = arr => arr[Math.floor(R() * arr.length)];
  const palms = ['palmA', 'palmB', 'palmC'], umbs = ['umbA', 'umbB', 'umbC'];
  let lighthouseDone = false;
  for (let i = 0; i < N; i++) {
    const s = segs[i], z = s.zone.id, d = s.seaDist, cl = T.clear[i];
    if (i < 8 || s.tunnel || T.prm.mount[i] > 0.5) continue;
    const lw = T.prm.landW[i];
    const ok = o => Math.abs(o) < cl - 0.4 && (Math.sign(o) === sea || Math.abs(o) < lw - 0.3);
    const P = (t, o) => { if (ok(o)) put(s, t, o); };
    if (z === 'orla') {
      if (i % 14 === 0) P('lamp', land * 1.22);
      if (i % 28 === 7) P('lamp', sea * 1.22);
      if (i % 9 === 4) P(pick(palms), sea * (1.6 + R() * 0.3));
      if (i % 5 === 2 && d > 2.6) P(pick(umbs), sea * (1.9 + R() * (d - 2.6)));
      if (i % 47 === 20) P('kiosk', sea * 1.85);
      if (i % 83 === 41) P('lifeguard', sea * (d - 0.9));
      if (i % 97 === 60) P('net', sea * (2.4 + R()));
      if (i % 61 === 30) P('rack', sea * 1.7);
      if (i % 18 === 8) P('bld' + Math.floor(R() * 5), land * (3.6 + R() * 1.4));
      if (i % 7 === 1) P(pick(palms), land * (1.5 + R() * 0.6));
      if (i % 33 === 15) P(R() < 0.5 ? 'sailA' : 'sailB', sea * (d + 4 + R() * 10));
      if (i % 23 === 11) P('buoy', sea * (d + 1.5 + R() * 1.5));
    } else if (z === 'coqueiral') {
      if (i % 3 === 0) P(pick(palms), (R() < 0.5 ? sea : land) * (1.5 + R() * 2.4));
      if (i % 4 === 2) P('grass', (R() < 0.5 ? sea : land) * (1.4 + R() * 1.6));
      if (i % 59 === 29) P('hut' + Math.floor(R() * 4), land * 2.8);
      if (i % 37 === 18) P(R() < 0.5 ? 'sailA' : 'sailB', sea * (d + 5 + R() * 8));
    } else if (z === 'dunas') {
      if (i % 3 === 1) P('grass', (R() < 0.5 ? -1 : 1) * (1.4 + R() * 3.5));
      if (i % 6 === 3) P('fence', land * 1.4);
      if (i % 31 === 12) P(R() < 0.5 ? 'rockA' : 'rockB', (R() < 0.5 ? -1 : 1) * (2.0 + R() * 2));
      if (i % 113 === 50) P(R() < 0.5 ? 'billB' : 'billC', sea * 2.4);
      if (i % 41 === 20) P(pick(palms), (R() < 0.5 ? -1 : 1) * (2.4 + R() * 2));
    } else if (z === 'vila') {
      if (i % 11 === 0) P('hut' + Math.floor(R() * 4), land * (2.1 + R() * 0.7));
      if (i % 13 === 6 && d > 2.4) P(R() < 0.5 ? 'boatA' : 'boatB', sea * (1.8 + R() * (d - 2.4)));
      if (i % 8 === 3) P(pick(palms), (R() < 0.6 ? land : sea) * (1.5 + R() * 0.4));
      if (i % 18 === 9) P('lamp', land * 1.22);
      if (i % 29 === 14) P(R() < 0.5 ? 'sailA' : 'sailB', sea * (d + 3 + R() * 6));
    } else if (z === 'falesia') {
      if (i % 4 === 0) P(R() < 0.5 ? 'cliffA' : 'cliffB', land * (2.4 + R() * 0.8));
      if (i % 9 === 4) P('rockSea', sea * (d + 0.6 + R() * 3));
      if (i % 17 === 8 && R() < 0.6) P('grass', land * 1.4);
      if (!lighthouseDone && i % 40 === 20) { P('lighthouse', sea * (d + 3.5)); lighthouseDone = true; }
      if (i % 31 === 3) P('buoy', sea * (d + 1.5 + R()));
    }
  }
  for (let i = 10; i < N; i++) {
    const s = segs[i], prev = segs[i - 1];
    if (Math.abs(s.curve) >= 3.5 && Math.abs(prev.curve) < 3.5 && !s.tunnel) {
      const outside = s.curve > 0 ? -1 : 1;
      for (let k = 0; k < 5; k++) { const ss = segs[(i + k * 4) % N]; if (!ss.tunnel && T.prm.mount[ss.index] < 0.5) put(ss, s.curve > 0 ? 'chevR' : 'chevL', outside * 1.36); }
    }
  }
  put(segs[0], 'post', 1.32); put(segs[0], 'post', -1.32);
  put(segs[18], 'billA', land * 2.4); put(segs[40], 'billB', land * 2.4);
  for (let i = 20; i < N; i += 23 + Math.floor(R() * 20)) if (!segs[i].tunnel) segs[i].puddle = (R() - 0.5) * 1.4;
  for (let i = 0; i < N; i++) segs[i].tunnelStart = segs[i].tunnel && !segs[(i - 1 + N) % N].tunnel;
}

// Footprint radius in metres, so props never stand inside each other (grass may touch anything)
const PROP_R = {
  palmA: 1.0, palmB: 1.0, palmC: 1.0, umbA: 1.8, umbB: 1.8, umbC: 1.8, kiosk: 3.2, lifeguard: 2.0,
  hut0: 3.8, hut1: 3.8, hut2: 3.8, hut3: 3.8, bld0: 10.5, bld1: 10.5, bld2: 10.5, bld3: 10.5, bld4: 10.5,
  lamp: 0.6, lighthouse: 5, rockA: 2.6, rockB: 2.4, rockSea: 2.6, cliffA: 8, cliffB: 8, sailA: 3.5, sailB: 3.5,
  boatA: 2.8, boatB: 2.8, net: 4.6, rack: 1.8, chevL: 1.4, chevR: 1.4, billA: 4.2, billB: 4.2, billC: 4.2,
  grass: 0, fence: 3.6, buoy: 0.7, post: 0.3,
};
// Collision half-widths (in road half-widths) for each prop kind
const PROP_HIT = {
  palmA: 0.06, palmB: 0.06, palmC: 0.06, umbA: 0.05, umbB: 0.05, umbC: 0.05, kiosk: 0.36, lifeguard: 0.18,
  hut0: 0.4, hut1: 0.4, hut2: 0.4, hut3: 0.4, bld0: 1.2, bld1: 1.2, bld2: 1.2, bld3: 1.2, bld4: 1.2,
  lamp: 0.03, lighthouse: 0, rockA: 0.3, rockB: 0.28, rockSea: 0, cliffA: 0.9, cliffB: 0.9, sailA: 0, sailB: 0,
  boatA: 0.3, boatB: 0.3, net: 0.03, rack: 0.15, chevL: 0.06, chevR: 0.06, billA: 0.06, billB: 0.06, billC: 0.06,
  grass: 0, fence: 0, buoy: 0, post: 0.06,
};
