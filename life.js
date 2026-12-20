'use strict';
// Rota do Sol 3D: life on the beach. People under the umbrellas, queues at the kiosks, players at
// the nets, surfers on the water, a crowd that cheers at the start line, gulls, crabs, a dog running
// along the sand and dolphins jumping out of the sea. Everything is built in code, as the cars are:
// small figures made of boxes and ellipsoids, merged with vertex colours so each kind draws in one call.
// buildLife(world) runs once per track; lifeUpdate(R, world, dt) runs every frame.

const SKIN_TONES = ['#f2c9a0', '#e0a878', '#c68642', '#8d5524', '#5c3a21'];
const SHIRT_COLS = ['#ff5a4e', '#ffc928', '#17c0c6', '#2f6cf0', '#33a852', '#8b4ef0', '#ffffff', '#ff8fb1'];
const SHORT_COLS = ['#1f3b73', '#f2f2f2', '#ff7a45', '#118c8c', '#2d2d38', '#ffd23f'];
const HAIR_COLS = ['#2b1b10', '#5a3a1e', '#c9a14a', '#111111', '#9b3b1e', '#e8e0d0'];

// ---- Geometry kit ------------------------------------------------------------------------------
const lbox = (w, h, d, x, y, z, color) => ({ geo: new THREE.BoxGeometry(w, h, d).translate(x, y, z), color });
const lball = (r, x, y, z, color, sx = 1, sy = 1, sz = 1, seg = 8) => ({ geo: new THREE.SphereGeometry(r, seg, Math.max(5, seg - 2)).scale(sx, sy, sz).translate(x, y, z), color });
const lcyl = (rt, rb, h, x, y, z, color, seg = 10) => ({ geo: new THREE.CylinderGeometry(rt, rb, h, seg).translate(x, y, z), color });
function mergeColored(parts) {
  const geo = mergeGeos(parts.map(p => p.geo)), n = geo.attributes.position.count, col = new Float32Array(n * 3);
  let o = 0;
  for (const p of parts) {
    const c = new THREE.Color(p.color), cnt = p.geo.attributes.position.count;
    for (let i = 0; i < cnt; i++) { col[(o + i) * 3] = c.r; col[(o + i) * 3 + 1] = c.g; col[(o + i) * 3 + 2] = c.b; }
    o += cnt;
  }
  geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
  geo.computeBoundingSphere();
  return geo;
}
let LIFE_MAT = null;
const lifeMat = () => LIFE_MAT || (LIFE_MAT = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.82, metalness: 0 }));

// A standing person, feet at the origin, facing -Z, about 1.65 m tall
function personParts(o) {
  const P = [];
  P.push(lbox(0.14, 0.5, 0.16, -0.09, 0.25, 0, o.skin), lbox(0.14, 0.5, 0.16, 0.09, 0.25, 0, o.skin));
  P.push(lbox(0.17, 0.26, 0.19, -0.09, 0.58, 0, o.shorts), lbox(0.17, 0.26, 0.19, 0.09, 0.58, 0, o.shorts));
  P.push(lbox(0.4, 0.58, 0.22, 0, 1.0, 0, o.shirt));
  if (o.arms !== false) P.push(lbox(0.1, 0.55, 0.11, -0.26, 1.0, 0, o.skin), lbox(0.1, 0.55, 0.11, 0.26, 1.0, 0, o.skin));
  P.push(lball(0.13, 0, 1.42, 0, o.skin, 1, 1.08, 1));
  P.push(lball(0.14, 0, 1.46, 0.012, o.hair, 1, 0.78, 1.02));
  if (o.hat) P.push(lcyl(0.3, 0.3, 0.025, 0, 1.55, 0, o.hat, 14), lcyl(0.13, 0.15, 0.1, 0, 1.6, 0, o.hat, 10));
  return P;
}
function personGeo(o, lying) {
  const parts = personParts(o);
  if (lying) for (const p of parts) p.geo.rotateX(Math.PI / 2).translate(0, 0.1, 0);
  return mergeColored(parts);
}
function towelGeo(c1, c2) {
  const P = [];
  for (let i = 0; i < 6; i++) P.push(lbox(0.9, 0.025, 0.32, 0, 0.013, 0.1 + i * 0.32, i % 2 ? c2 : c1));
  return mergeColored(P);
}
function lifeVariant(R, k) {
  return { skin: SKIN_TONES[(k * 3 + Math.floor(R() * 5)) % 5], shirt: SHIRT_COLS[Math.floor(R() * SHIRT_COLS.length)], shorts: SHORT_COLS[Math.floor(R() * SHORT_COLS.length)], hair: HAIR_COLS[Math.floor(R() * HAIR_COLS.length)], hat: R() < 0.22 ? SHIRT_COLS[Math.floor(R() * SHIRT_COLS.length)] : null };
}

// ---- Animals and the like ------------------------------------------------------------------------
function gullBody() {
  return mergeColored([lball(0.11, 0, 0, 0, '#f4f6f8', 0.85, 0.8, 2.0), lball(0.075, 0, 0.05, -0.27, '#f4f6f8'), lbox(0.02, 0.02, 0.1, 0, 0.04, -0.37, '#ff9a2a'),
    lbox(0.1, 0.02, 0.14, 0, 0.0, 0.26, '#d9dee4'), lbox(0.03, 0.03, 0.03, 0.04, 0.08, -0.31, '#101010'), lbox(0.03, 0.03, 0.03, -0.04, 0.08, -0.31, '#101010')]);
}
function gullWing(side) {
  return mergeColored([lbox(0.5, 0.015, 0.22, side * 0.25, 0, 0, '#f4f6f8'), lbox(0.2, 0.016, 0.16, side * 0.6, 0, 0.02, '#3a4350')]);
}
function crabGeo() {
  const C = '#e8472f', D = '#b92e1c', P = [lball(0.14, 0, 0.1, 0, C, 1.2, 0.55, 0.9, 9), lball(0.03, -0.06, 0.2, -0.1, '#111'), lball(0.03, 0.06, 0.2, -0.1, '#111')];
  for (const s of [-1, 1]) {
    P.push(lball(0.07, s * 0.24, 0.13, -0.17, C, 1.2, 0.8, 1), lbox(0.05, 0.04, 0.12, s * 0.28, 0.15, -0.26, D));
    for (let i = 0; i < 3; i++) P.push(lbox(0.2, 0.025, 0.025, s * 0.2, 0.05, -0.04 + i * 0.07, D));
  }
  return mergeColored(P);
}
function dogGeo() {
  const T = '#c58a46', W = '#f1e6d2', E = '#5b3a1a', P = [lbox(0.2, 0.22, 0.55, 0, 0.36, 0, T), lbox(0.16, 0.17, 0.15, 0, 0.45, -0.34, T), lbox(0.11, 0.09, 0.1, 0, 0.42, -0.45, W),
    lbox(0.04, 0.04, 0.04, 0, 0.46, -0.5, '#111'), lbox(0.05, 0.1, 0.05, -0.07, 0.56, -0.32, E), lbox(0.05, 0.1, 0.05, 0.07, 0.56, -0.32, E)];
  const tail = lbox(0.04, 0.04, 0.26, 0, 0.0, 0, T); tail.geo.rotateX(0.7).translate(0, 0.5, 0.36); P.push(tail);
  for (const x of [-0.07, 0.07]) for (const z of [-0.2, 0.2]) P.push(lbox(0.06, 0.26, 0.06, x, 0.13, z, T));
  P.push(lbox(0.21, 0.1, 0.2, 0, 0.36, -0.12, W));
  return mergeColored(P);
}
function dolphinGeo() {
  const G = '#5f7f93', B = '#c9d8e2';
  return mergeColored([lball(0.4, 0, 0, 0, G, 0.8, 0.8, 2.6, 12), lball(0.27, 0, -0.08, 0.1, B, 0.75, 0.45, 2.2, 10), lbox(0.1, 0.1, 0.5, 0, -0.04, -1.25, G),
    lbox(0.06, 0.4, 0.34, 0, 0.42, 0.1, G), lbox(0.7, 0.05, 0.28, 0, 0.0, 1.15, G), lbox(0.5, 0.05, 0.25, -0.38, -0.15, -0.35, G), lbox(0.5, 0.05, 0.25, 0.38, -0.15, -0.35, G)]);
}
function surferGeo(R) {
  const v = lifeVariant(R, 2), P = personParts(Object.assign(v, { arms: false, hat: null }));
  for (const p of P) p.geo.scale(1, 0.86, 1).translate(0, 0.08, 0);
  P.push(lbox(0.1, 0.5, 0.1, -0.3, 0.98, 0, v.skin), lbox(0.1, 0.5, 0.1, 0.3, 0.98, 0, v.skin));
  P[P.length - 2].geo.translate(0, 0, 0); // arms held out a little
  const board = lball(0.28, 0, 0.04, 0, SHIRT_COLS[Math.floor(R() * SHIRT_COLS.length)], 1, 0.12, 3.4, 10);
  return mergeColored([board, ...P]);
}

// ---- Building a world's life -----------------------------------------------------------------------
function buildLife(world) {
  const T = world.T, segs = T.segments, N = T.N, sea = T.sea, R = makeRng(T.def.seed + 4321), at = {};
  const L = { crowdSun: [], crowdAll: [], anim: [], gulls: [], crabs: [], dogs: [], surfers: [], spectators: [], dolphins: [], lastPhase: null, lastLap: -1, gullT: 8, dolphinT: 5, cheerT: 0, grp: new THREE.Group() };
  world.life = L; world.scene.add(L.grp);
  const mat = lifeMat(), pend = {}, q = new THREE.Quaternion(), up = new V3(0, 1, 0), pos = new V3(), scl = new V3(), m4 = new THREE.Matrix4();
  const variants = [];
  for (let k = 0; k < 14; k++) variants.push({ stand: personGeo(lifeVariant(R, k), false), lie: personGeo(lifeVariant(R, k + 3), true), towel: towelGeo(SHIRT_COLS[k % 8], '#ffffff') });
  const add = (key, geo, x, y, z, yaw, k = 1, sun = false) => {
    q.setFromAxisAngle(up, yaw); pos.set(x, y, z); scl.set(k, k, k); m4.compose(pos, q, scl);
    const e = pend[key] || (pend[key] = { geo, sun, list: [] }); e.list.push(m4.clone());
  };
  const yawTo = (dx, dz) => Math.atan2(-dx, -dz);
  let count = 0;
  const onGroundOk = (i, o) => { const cl = T.clear[i]; return Math.abs(o) < cl - 0.3; };
  for (const s of segs) for (const sp of s.sprites) {
    const k = sp.t, i = s.index; if (sp.skip) continue;
    if (!/^umb|^kiosk$|^net$/.test(k) || count > 420) continue;
    trackToWorld(T, i * SEG_LEN, sp.o, at, true);
    const side = Math.sign(sp.o) || 1, rx = T.RX[i] * side, rz = T.RZ[i] * side; // pointing away from the road
    const fx = -rz, fz = rx; // along the beach
    if (/^umb/.test(k)) {
      const n = 1 + Math.floor(R() * 3);
      for (let j = 0; j < n; j++) {
        const a = R() * TAU, r = 1.3 + R() * 1.1, px = at.x + Math.cos(a) * r, pz = at.z + Math.sin(a) * r, v = Math.floor(R() * variants.length), roll = R();
        if (roll < 0.4) { // sunbather on a towel, head towards the umbrella
          const yaw = yawTo(at.x - px, at.z - pz) + Math.PI;
          add('lie' + v, variants[v].lie, px, at.y + 0.02, pz, yaw, 1, true); add('towel' + v, variants[v].towel, px, at.y + 0.01, pz, yaw, 1, true);
        } else if (roll < 0.85) add('st' + v, variants[v].stand, px, at.y, pz, yawTo(rx, rz) + (R() - 0.5) * 1.2, 0.95 + R() * 0.12, true);
        else add('st' + v, variants[v].stand, px, at.y, pz, yawTo(rx, rz) + (R() - 0.5), 0.6, true); // a child
        count++;
      }
    } else if (k === 'kiosk') {
      for (let j = 0; j < 3; j++) { const v = (j * 5 + i) % variants.length; add('st' + v, variants[v].stand, at.x - rx * (3.3 + j * 0.7) + fx * (j - 1) * 0.35, at.y, at.z - rz * (3.3 + j * 0.7) + fz * (j - 1) * 0.35, yawTo(rx, rz) + Math.PI, 1, false); count++; }
    } else if (k === 'net') {
      for (const [a, b] of [[1.2, 1.9], [-1.2, 1.9], [0.7, -1.9], [-1.6, -1.9]]) {
        const v = Math.floor(R() * variants.length);
        add('st' + v, variants[v].stand, at.x + fx * a + rx * b, at.y, at.z + fz * a + rz * b, yawTo(-rx * Math.sign(b), -rz * Math.sign(b)), 1, true); count++;
      }
    }
  }
  for (const key in pend) {
    const e = pend[key], im = new THREE.InstancedMesh(e.geo, mat, e.list.length);
    e.list.forEach((mm, n) => im.setMatrixAt(n, mm)); im.castShadow = !key.startsWith('towel'); im.receiveShadow = true; im.computeBoundingSphere();
    L.grp.add(im); (e.sun ? L.crowdSun : L.crowdAll).push(im);
  }
  // Waving crowd at the start line: bodies without arms, arms that swing on their own
  const armGeo = new THREE.BoxGeometry(0.1, 0.55, 0.11).translate(0, -0.27, 0), armMats = SKIN_TONES.map(c => new THREE.MeshStandardMaterial({ color: c, roughness: 0.8 }));
  const bodyGeos = [];
  for (let k = 0; k < 8; k++) bodyGeos.push(personGeo(Object.assign(lifeVariant(R, k + 20), { arms: false }), false));
  for (let n = 0; n < 16; n++) {
    const side = n % 2 ? 1 : -1, o = side * (1.65 + R() * 0.7), k = Math.floor(n / 2) - 4, i = ((k % N) + N) % N;
    if (!onGroundOk(i, o) || (side === sea && Math.abs(o) > segs[i].seaDist - 0.7)) continue;
    trackToWorld(T, i * SEG_LEN + R() * SEG_LEN, o, at, true);
    const g = new THREE.Group(), body = new THREE.Mesh(bodyGeos[n % 8], mat); body.castShadow = true; g.add(body);
    const skinIdx = (n * 3) % 5, aL = new THREE.Mesh(armGeo, armMats[skinIdx]), aR = new THREE.Mesh(armGeo, armMats[skinIdx]);
    aL.position.set(-0.26, 1.27, 0); aR.position.set(0.26, 1.27, 0); g.add(aL); g.add(aR);
    g.position.set(at.x, at.y, at.z); g.rotation.y = yawTo(-T.RX[i] * side, -T.RZ[i] * side) + (R() - 0.5) * 0.5;
    L.grp.add(g); L.spectators.push({ g, aL, aR, ph: R() * TAU, base: at.y, sp: 2.5 + R() * 2 });
  }
  // Surfers on the water
  const surfGeos = [surferGeo(R), surferGeo(R), surferGeo(R)];
  for (let i = 90; i < N - 90 && L.surfers.length < 9; i += 61 + Math.floor(R() * 30)) {
    const s = segs[i]; if (!s.zone.sea || s.seaDist < 3 || s.tunnel || T.prm.cliff[i] > 0.5) continue;
    trackToWorld(T, i * SEG_LEN, sea * (s.seaDist + 3.5 + R() * 4), at, false);
    const m = new THREE.Mesh(surfGeos[L.surfers.length % 3], mat); m.castShadow = true; L.grp.add(m);
    L.surfers.push({ m, x: at.x, z: at.z, fx: -T.RZ[i], fz: T.RX[i], ph: R() * TAU, h: at.h, i });
  }
  // Gulls: circling over the beach and the road
  const gb = gullBody(), gwl = gullWing(-1), gwr = gullWing(1);
  for (let i = 50; i < N - 50 && L.gulls.length < 14; i += 90 + Math.floor(R() * 60)) {
    const s = segs[i]; if (s.tunnel || T.prm.mount[i] > 0.5) continue;
    trackToWorld(T, i * SEG_LEN, sea * (1.2 + R() * 2), at, true);
    for (let j = 0; j < 1 + (R() < 0.5 ? 1 : 0); j++) {
      const g = new THREE.Group(), body = new THREE.Mesh(gb, mat), wl = new THREE.Mesh(gwl, mat), wr = new THREE.Mesh(gwr, mat);
      g.add(body); g.add(wl); g.add(wr); wl.position.set(-0.08, 0.04, 0); wr.position.set(0.08, 0.04, 0); L.grp.add(g);
      L.gulls.push({ g, wl, wr, cx: at.x, cz: at.z, y0: at.y + 7 + R() * 7, r: 7 + R() * 12, w: (0.45 + R() * 0.4) * (R() < 0.5 ? 1 : -1), ph: R() * TAU, fl: 7 + R() * 3 });
    }
  }
  // Crabs on the sand
  const cg = crabGeo();
  for (let i = 40; i < N - 40 && L.crabs.length < 14; i += 70 + Math.floor(R() * 50)) {
    const s = segs[i]; if (!s.zone.sea || s.seaDist < 2.6 || s.tunnel || T.prm.cliff[i] > 0.4) continue;
    trackToWorld(T, i * SEG_LEN, sea * (1.55 + R() * (s.seaDist - 2.3)), at, true);
    const m = new THREE.Mesh(cg, mat); m.castShadow = true; L.grp.add(m);
    L.crabs.push({ m, x: at.x, y: at.y, z: at.z, fx: -T.RZ[i], fz: T.RX[i], ph: R() * TAU, rx: T.RX[i] * sea, rz: T.RZ[i] * sea, sp: 0.5 + R() * 0.5 });
  }
  // A dog running along the beach, back and forth
  const dg = dogGeo();
  for (let i = 100; i < N - 160 && L.dogs.length < 2; i += 600 + Math.floor(R() * 200)) {
    const ok = [0, 20, 40, 60].every(d => { const s = segs[i + d]; return s && s.zone.sea && s.seaDist > 3.2 && !s.tunnel && T.prm.cliff[i + d] < 0.3; });
    if (!ok) continue;
    const m = new THREE.Mesh(dg, mat); m.castShadow = true; L.grp.add(m);
    L.dogs.push({ m, i0: i, span: 62, ph: R() * 9, off: 2.0 + R() * 0.6 });
  }
  // Dolphins: two that jump when the timer says so
  const dgeo = dolphinGeo();
  for (let j = 0; j < 2; j++) { const m = new THREE.Mesh(dgeo, mat); m.visible = false; m.castShadow = true; L.grp.add(m); L.dolphins.push({ m, t: -1, p: new V3(), d: new V3(), dur: 1.5 }); }
}

// ---- Every frame ------------------------------------------------------------------------------------
const _lc = new V3(), _la = {};
function lifeUpdate(R, world, dt) {
  const L = world.life; if (!L) return;
  const t = R.time, P = R.P, cam = W3.camera.position, T = world.T, sea = T.sea;
  const rain = P.rain || 0, night = P.night || 0, storm = P.lightning || 0;
  const sunny = rain < 0.35 && night < 0.55;
  for (const im of L.crowdSun) im.visible = sunny;
  for (const im of L.crowdAll) im.visible = rain < 0.8 && night < 0.8;
  const near = (x, z, r) => { const dx = x - cam.x, dz = z - cam.z; return dx * dx + dz * dz < r * r; };
  // The crowd cheers: arms up, a little hop; louder at the green light and at the line
  const phase = R.phase, pl = R.player;
  if (L.lastPhase !== phase) {
    if (!R.demo && ((L.lastPhase === 'count' && phase === 'race') || phase === 'done')) { L.cheerT = phase === 'done' ? 5 : 2.5; sfx.cheer(); }
    L.lastPhase = phase;
  }
  if (!R.demo && pl.lapsDone !== L.lastLap) { if (L.lastLap >= 0 && !pl.finished) L.cheerT = Math.max(L.cheerT, 1.5); L.lastLap = pl.lapsDone; }
  L.cheerT = Math.max(0, L.cheerT - dt);
  const cheer = L.cheerT > 0 ? 1 : 0;
  for (const s of L.spectators) {
    s.g.visible = near(s.g.position.x, s.g.position.z, 150);
    if (!s.g.visible) continue;
    const w = Math.sin(t * (cheer ? 9 : 3) + s.ph);
    const up = cheer ? 2.6 + w * 0.35 : 0.5 + (w * 0.5 + 0.5) * 2.0; // arms up when cheering, a slow wave otherwise
    s.aL.rotation.z = -up * 0.9; s.aR.rotation.z = up * 0.9;
    s.aL.rotation.x = s.aR.rotation.x = 0;
    s.g.position.y = s.base + (cheer ? Math.abs(Math.sin(t * 7 + s.ph)) * 0.18 : 0);
  }
  // Surfers
  const watersOk = rain < 0.6 && night < 0.6;
  for (const s of L.surfers) {
    s.m.visible = watersOk && near(s.x, s.z, 190);
    if (!s.m.visible) continue;
    const slide = Math.sin(t * 0.22 + s.ph) * 9;
    s.m.position.set(s.x + s.fx * slide, 0.06 + Math.sin(t * 1.7 + s.ph) * 0.09, s.z + s.fz * slide);
    s.m.rotation.set(0, yawFromDir(s.fx * Math.cos(t * 0.22 + s.ph), s.fz * Math.cos(t * 0.22 + s.ph)), Math.sin(t * 1.3 + s.ph) * 0.1, 'YXZ');
  }
  // Gulls
  const skyOk = rain < 0.45 && night < 0.6 && storm < 0.2;
  for (const g of L.gulls) {
    g.g.visible = skyOk && near(g.cx, g.cz, 200);
    if (!g.g.visible) continue;
    const a = t * g.w + g.ph, dx = Math.cos(a), dz = Math.sin(a), sg = Math.sign(g.w);
    g.g.position.set(g.cx + dx * g.r, g.y0 + Math.sin(a * 2) * 1.1, g.cz + dz * g.r);
    g.g.rotation.set(0, yawFromDir(-dz * sg, dx * sg), -0.35 * sg, 'YXZ');
    const flap = Math.sin(t * g.fl + g.ph) * 0.55 + (Math.sin(a * 1.3) > 0.55 ? -0.2 : 0);
    g.wl.rotation.z = flap; g.wr.rotation.z = -flap;
  }
  L.gullT -= dt;
  if (L.gullT <= 0) { L.gullT = 10 + Math.random() * 14; if (skyOk && !R.demo && sea) sfx.gull(true); }
  // Crabs: sideways along the sand, they bolt when the car gets close
  for (const c of L.crabs) {
    c.m.visible = rain < 0.6 && night < 0.75 && near(c.x, c.z, 140);
    if (!c.m.visible) continue;
    const d2 = (c.x - cam.x) ** 2 + (c.z - cam.z) ** 2, scare = d2 < 22 * 22 ? 1 : 0;
    const w = Math.sin(t * c.sp * 1.4 + c.ph) * 2.6 * (scare ? 1.8 : 1);
    c.m.position.set(c.x + c.fx * w + c.rx * scare * 1.2, c.y + Math.abs(Math.sin(t * 16 + c.ph)) * 0.02, c.z + c.fz * w + c.rz * scare * 1.2);
    c.m.rotation.set(0, yawFromDir(c.fx, c.fz) + Math.PI / 2 * (Math.cos(t * c.sp * 1.4 + c.ph) > 0 ? 1 : -1), 0);
  }
  // The dog
  for (const d of L.dogs) {
    const u = ((t * 6.2 + d.ph * 7) % (d.span * 2)), fwd = u < d.span, f = fwd ? u : d.span * 2 - u;
    trackToWorld(T, (d.i0 + f) * SEG_LEN, sea * (T.segments[d.i0 + Math.floor(f)].seaDist * 0.55 + 0.4), _la, true);
    d.m.visible = rain < 0.4 && night < 0.6 && near(_la.x, _la.z, 190);
    if (!d.m.visible) continue;
    d.m.position.set(_la.x, _la.y + Math.abs(Math.sin(t * 12)) * 0.07, _la.z);
    d.m.rotation.set(Math.sin(t * 12) * 0.08, -_la.h + (fwd ? 0 : Math.PI), 0, 'YXZ');
  }
  // Dolphins: when the timer runs out, one jumps in the sea ahead of the player
  L.dolphinT -= dt;
  if (L.dolphinT <= 0 && R.phase !== 'count') {
    L.dolphinT = 5 + Math.random() * 7;
    const dol = L.dolphins.find(d => d.t < 0);
    if (dol && rain < 0.9) {
      for (let tries = 0; tries < 8; tries++) {
        const i = (Math.floor(pl.z / SEG_LEN) + 40 + Math.floor(Math.random() * 60)) % T.N, s = T.segments[i];
        if (!s.zone.sea || s.seaDist < 2.4 || s.tunnel) continue;
        trackToWorld(T, i * SEG_LEN, sea * (s.seaDist + 2.5 + Math.random() * 5), _la, false);
        dol.p.set(_la.x, 0, _la.z); dol.d.set(T.RX[i] * sea, 0, T.RZ[i] * sea).multiplyScalar(0.0).add(new V3(Math.sin(_la.h), 0, -Math.cos(_la.h))).normalize();
        if (Math.random() < 0.5) dol.d.multiplyScalar(-1);
        dol.t = 0; dol.dur = 1.3 + Math.random() * 0.5; dol.splash = true; break;
      }
    }
  }
  for (const d of L.dolphins) {
    if (d.t < 0) continue;
    d.t += dt; const u = d.t / d.dur;
    if (u >= 1) { d.t = -1; d.m.visible = false; splashAt(world, d.p.x + d.d.x * 6.5, d.p.z + d.d.z * 6.5); continue; }
    if (d.splash) { d.splash = false; splashAt(world, d.p.x, d.p.z); }
    const x = d.p.x + d.d.x * u * 6.5, z = d.p.z + d.d.z * u * 6.5, y = -0.5 + 3.4 * 4 * u * (1 - u);
    d.m.visible = true; d.m.position.set(x, y, z);
    d.m.rotation.set(Math.cos(u * Math.PI) * -0.9, yawFromDir(d.d.x, d.d.z), 0, 'YXZ');
    d.m.rotation.x = -Math.atan2(3.4 * 4 * (1 - 2 * u), 6.5 / d.dur * d.dur) * 0.9;
  }
}
const yawFromDir = (dx, dz) => Math.atan2(-dx, -dz);
function splashAt(world, x, z) {
  if (!world.smoke) return;
  for (let i = 0; i < 12; i++) world.smoke.emit(x + (Math.random() - 0.5) * 1.2, 0.1, z + (Math.random() - 0.5) * 1.2, (Math.random() - 0.5) * 3, 2 + Math.random() * 3, (Math.random() - 0.5) * 3, 0.9, 0.4, COLS.water, 0.8, 0.6, 9);
}
