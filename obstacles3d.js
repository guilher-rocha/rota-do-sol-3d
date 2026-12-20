'use strict';
// PROTOTYPE - NOT FOR PRODUCTION
// Rota do Sol 3D: the art of the things on the road (the pickups live in index.html). Oil puddles with an iridescent sheen and a rainbow rim that reads at night, the oil drum
// in flight, and the jump ramps with their deck, lip, flags, lamps, road arrows and cones.
// Everything is built in metres, pivot on the ground, facing -Z, like the cars.

const OBS = { tex: {} };

// ---- Shared glow -----------------------------------------------------------------------------------
function haloTex() {
  return OBS.tex.halo || (OBS.tex.halo = canvasTex(128, 128, (g, w, h) => {
    const gr = g.createRadialGradient(64, 64, 6, 64, 64, 63);
    gr.addColorStop(0, 'rgba(255,255,255,0.9)'); gr.addColorStop(0.35, 'rgba(255,255,255,0.35)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = gr; g.fillRect(0, 0, w, h);
  }));
}
// One crate: the group bobs and turns; child 0 is the crate itself
// ---- Oil -----------------------------------------------------------------------------------------
function blobShape(R, r, lobes, wobble) {
  const s = new THREE.Shape(), n = 40, ph = []; for (let k = 0; k < lobes; k++) ph.push([R() * TAU, 0.5 + R()]);
  for (let i = 0; i <= n; i++) {
    const a = (i / n) * TAU;
    let k = 1; for (const [p, amp] of ph) k += Math.sin(a * 3 + p) * wobble * amp * 0.5;
    const x = Math.cos(a) * r * k, y = Math.sin(a) * r * k * 1.25;
    i ? s.lineTo(x, y) : s.moveTo(x, y);
  }
  return s;
}
function oilTex() {
  return OBS.tex.oil || (OBS.tex.oil = canvasTex(256, 256, (g, w, h) => {
    g.fillStyle = '#100e16'; g.fillRect(0, 0, w, h);
    const R = makeRng(71);
    for (let i = 0; i < 26; i++) { // swirls of sheen
      const cols = ['rgba(255,90,78,', 'rgba(255,210,63,', 'rgba(34,211,197,', 'rgba(139,92,246,', 'rgba(47,140,255,'];
      g.strokeStyle = cols[i % 5] + (0.12 + R() * 0.18) + ')'; g.lineWidth = 3 + R() * 7;
      g.beginPath(); g.arc(R() * w, R() * h, 20 + R() * 70, R() * TAU, R() * TAU + 1 + R() * 2); g.stroke();
    }
    g.fillStyle = 'rgba(255,255,255,0.12)'; for (let i = 0; i < 40; i++) { g.beginPath(); g.arc(R() * w, R() * h, 1 + R() * 3, 0, TAU); g.fill(); }
  }));
}
function rimTex() {
  return OBS.tex.rim || (OBS.tex.rim = canvasTex(256, 8, (g, w, h) => {
    const gr = g.createLinearGradient(0, 0, w, 0);
    ['#22d3c5', '#8b5cf6', '#ff6b9a', '#ffd23f', '#22d3c5'].forEach((c, i) => gr.addColorStop(i / 4, c));
    g.fillStyle = gr; g.fillRect(0, 0, w, h);
  }, { repeat: true }));
}
// One puddle (pooled): base is the oil, rings[0] the glowing rainbow rim
function makeOilPuddle(seed) {
  const R = makeRng(900 + seed * 17), group = new THREE.Group();
  const outer = blobShape(R, 1.9, 4, 0.32);
  const drops = [];
  for (let i = 0; i < 6; i++) { const a = R() * TAU, d = 2.3 + R() * 0.9, r = 0.12 + R() * 0.22, c = new THREE.Shape(); c.absarc(Math.cos(a) * d, Math.sin(a) * d * 1.25, r, 0, TAU, false); drops.push(c); }
  const baseGeo = new THREE.ShapeGeometry([outer, ...drops], 2);
  const uv = baseGeo.attributes.uv, p = baseGeo.attributes.position;
  for (let i = 0; i < uv.count; i++) uv.setXY(i, p.getX(i) / 5 + 0.5, p.getY(i) / 5 + 0.5);
  const baseMat = new THREE.MeshPhysicalMaterial({
    color: 0xffffff, map: oilTex(), roughness: 0.06, metalness: 0.35, clearcoat: 1, clearcoatRoughness: 0.02,
    iridescence: 1, iridescenceIOR: 1.45, iridescenceThicknessRange: [140, 520], envMapIntensity: 1.6,
    transparent: true, opacity: 0.9, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4,
  });
  const base = new THREE.Mesh(baseGeo, baseMat); base.rotation.x = -Math.PI / 2; base.position.y = 0.03; base.renderOrder = 2; group.add(base);
  // The rim: the blob's outline as a thin band, unlit so it reads at night and in rain
  const pts = outer.getPoints(48), inner = new THREE.Path(pts.map(v => v.clone().multiplyScalar(0.9)).reverse());
  const rimShape = new THREE.Shape(pts); rimShape.holes.push(inner);
  const rimGeo = new THREE.ShapeGeometry(rimShape, 1), ruv = rimGeo.attributes.uv, rp = rimGeo.attributes.position;
  for (let i = 0; i < ruv.count; i++) ruv.setXY(i, (Math.atan2(rp.getY(i), rp.getX(i)) / TAU + 0.5) * 2, 0.5);
  const rimMat = new THREE.MeshBasicMaterial({ map: rimTex(), transparent: true, opacity: 0.6, blending: THREE.AdditiveBlending, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -5 });
  const rim = new THREE.Mesh(rimGeo, rimMat); rim.rotation.x = -Math.PI / 2; rim.position.y = 0.04; rim.renderOrder = 3; group.add(rim);
  return { group, base, rings: [rim] };
}
// The drum in flight: an oil can with ribs and a dripping cap
function makeOilDrum() {
  const group = new THREE.Group(), body = new THREE.Group(); group.add(body);
  const can = new THREE.MeshStandardMaterial({ color: 0xff6b4a, metalness: 0.55, roughness: 0.35, emissive: 0x3a0e04, emissiveIntensity: 0.6 });
  const dark = new THREE.MeshStandardMaterial({ color: 0x15131c, metalness: 0.4, roughness: 0.2 });
  body.add(new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.22, 0.52, 18), can));
  for (const y of [-0.17, 0, 0.17]) { const r = new THREE.Mesh(new THREE.TorusGeometry(0.225, 0.018, 6, 22), dark); r.rotation.x = Math.PI / 2; r.position.y = y; body.add(r); }
  const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.23, 0.23, 0.04, 18), dark); cap.position.y = 0.28; body.add(cap);
  const spout = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.05, 0.08, 10), dark); spout.position.set(0.1, 0.33, 0); body.add(spout);
  const drip = new THREE.Mesh(new THREE.SphereGeometry(0.07, 10, 8), dark); drip.scale.set(1, 1.6, 1); drip.position.set(0.1, 0.42, 0); body.add(drip);
  const glow = new THREE.Mesh(new THREE.PlaneGeometry(1.4, 1.4), new THREE.MeshBasicMaterial({ map: haloTex(), color: 0xff8a55, transparent: true, opacity: 0.45, blending: THREE.AdditiveBlending, depthWrite: false }));
  group.add(glow); group.userData.glow = glow; group.userData.body = body;
  return group;
}

// ---- Ramps ---------------------------------------------------------------------------------------
function rampDeckTex() {
  return OBS.tex.deck || (OBS.tex.deck = canvasTex(256, 512, (g, w, h) => {
    g.fillStyle = '#3a3d44'; g.fillRect(0, 0, w, h);
    const R = makeRng(5);
    for (let y = 0; y < h; y += 32) { // steel plates with tread
      g.fillStyle = `rgb(${58 + R() * 10},${60 + R() * 10},${66 + R() * 10})`; g.fillRect(0, y, w, 30);
      g.strokeStyle = 'rgba(255,255,255,0.12)'; g.lineWidth = 2;
      for (let x = 6; x < w; x += 16) { g.beginPath(); g.moveTo(x, y + 6 + ((x / 16) % 2) * 10); g.lineTo(x + 8, y + 10 + ((x / 16) % 2) * 10); g.stroke(); }
      g.fillStyle = '#1f2126'; g.fillRect(0, y + 30, w, 2);
    }
    g.fillStyle = '#ffd23f'; g.fillRect(0, 0, 22, h); g.fillRect(w - 22, 0, 22, h);
    g.fillStyle = '#111'; for (let y = -22; y < h; y += 44) { poly(g, [[0, y], [22, y + 22], [22, y + 44], [0, y + 22]]); g.fill(); poly(g, [[w, y], [w - 22, y + 22], [w - 22, y + 44], [w, y + 22]]); g.fill(); }
    for (let k = 0; k < 4; k++) { // arrows pointing up the deck (towards the lip)
      const y = 60 + k * 110;
      g.fillStyle = 'rgba(255,210,63,0.92)'; poly(g, [[w / 2, y], [w * 0.78, y + 48], [w * 0.64, y + 48], [w / 2, y + 26], [w * 0.36, y + 48], [w * 0.22, y + 48]]); g.fill();
    }
    g.fillStyle = '#ff6b4a'; g.fillRect(0, 0, w, 14);
  }));
}
function roadArrowTex() {
  return OBS.tex.arrow || (OBS.tex.arrow = canvasTex(128, 256, (g, w, h) => {
    g.clearRect(0, 0, w, h); g.fillStyle = 'rgba(255,210,63,0.95)';
    poly(g, [[w / 2, 8], [w - 8, 110], [w * 0.68, 110], [w * 0.68, h - 8], [w * 0.32, h - 8], [w * 0.32, 110], [8, 110]]); g.fill();
  }));
}
function sideTex() {
  return OBS.tex.side || (OBS.tex.side = canvasTex(256, 64, (g, w, h) => {
    g.fillStyle = '#c9ced6'; g.fillRect(0, 0, w, h);
    for (let x = 0; x < w; x += 32) { g.fillStyle = (x / 32) % 2 ? '#ff6b4a' : '#f4f4f4'; g.fillRect(x, 0, 32, h); }
    g.fillStyle = 'rgba(0,0,0,0.25)'; for (let x = 16; x < w; x += 32) { circ(g, x, h / 2, 5, 'rgba(0,0,0,0.35)'); }
  }));
}
function coneGroup() {
  const g = new THREE.Group();
  const orange = new THREE.MeshStandardMaterial({ color: 0xff6a1a, roughness: 0.5, emissive: 0x3a1200, emissiveIntensity: 0.4 });
  const white = new THREE.MeshStandardMaterial({ color: 0xf6f6f6, roughness: 0.4, emissive: 0x333333, emissiveIntensity: 0.3 });
  const base = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.05, 0.42), new THREE.MeshStandardMaterial({ color: 0x222226, roughness: 0.8 })); base.position.y = 0.025; g.add(base);
  const cone = new THREE.Mesh(new THREE.ConeGeometry(0.17, 0.62, 16), orange); cone.position.y = 0.36; cone.castShadow = true; g.add(cone);
  const band = new THREE.Mesh(new THREE.CylinderGeometry(0.105, 0.125, 0.1, 16), white); band.position.y = 0.38; g.add(band);
  return g;
}
// A ramp in its own group, centred on the road at the ramp's middle, rising towards -Z
function makeRampArt(ramp, opts = {}) {
  const group = new THREE.Group(), w = ramp.width * HALF_M, l = ramp.lengthM, h = ramp.height, a = Math.atan2(h, l), hyp = Math.hypot(l, h);
  const steel = new THREE.MeshStandardMaterial({ map: sideTex(), metalness: 0.5, roughness: 0.4, side: THREE.DoubleSide });
  const frame = new THREE.MeshStandardMaterial({ color: 0x2b2e35, metalness: 0.7, roughness: 0.35 });
  const yellow = new THREE.MeshStandardMaterial({ color: 0xffd23f, roughness: 0.35, metalness: 0.2, emissive: 0x6a4a00, emissiveIntensity: 0.5 });
  // The wedge: side plates and the back wall
  const pos = [-w / 2, 0, l / 2, w / 2, 0, l / 2, -w / 2, h, -l / 2, w / 2, h, -l / 2, -w / 2, 0, -l / 2, w / 2, 0, -l / 2];
  const wedge = new THREE.BufferGeometry(); wedge.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  wedge.setAttribute('uv', new THREE.Float32BufferAttribute([0, 0, 0, 0, 1, 1, 1, 1, 1, 0, 1, 0], 2));
  wedge.setIndex([0, 4, 2, 1, 3, 5, 2, 4, 3, 3, 4, 5]); wedge.computeVertexNormals();
  const body = new THREE.Mesh(wedge, steel); body.castShadow = true; body.receiveShadow = true; group.add(body);
  // The deck
  const deckTex = rampDeckTex().clone(); deckTex.needsUpdate = true; deckTex.wrapT = THREE.RepeatWrapping; deckTex.repeat.set(1, Math.max(1, hyp / 9));
  const deckG = new THREE.PlaneGeometry(w, hyp); deckG.rotateX(-Math.PI / 2); deckG.rotateX(a); deckG.translate(0, h / 2 + 0.03, 0);
  const deck = new THREE.Mesh(deckG, new THREE.MeshStandardMaterial({ map: deckTex, metalness: 0.45, roughness: 0.45 })); deck.receiveShadow = true; group.add(deck);
  // Rails along both edges, the rounded lip, cross beams underneath
  for (const s of [-1, 1]) {
    const rail = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.07, hyp, 10), yellow);
    rail.rotation.x = Math.PI / 2 + a; rail.position.set(s * (w / 2 - 0.05), h / 2 + 0.1, 0); rail.castShadow = true; group.add(rail);
  }
  const lip = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.11, w + 0.1, 16), yellow); lip.rotation.z = Math.PI / 2; lip.position.set(0, h + 0.05, -l / 2); group.add(lip);
  for (let k = 1; k < 4; k++) { const z = l / 2 - (k / 4) * l, y = (k / 4) * h; const post = new THREE.Mesh(new THREE.BoxGeometry(w - 0.3, 0.06, 0.12), frame); post.position.set(0, y * 0.5, z); group.add(post); }
  // Flags and lamps on the lip corners
  const flagMat = new THREE.MeshStandardMaterial({ color: 0xff6b4a, roughness: 0.6, side: THREE.DoubleSide, emissive: 0x3a0e04, emissiveIntensity: 0.5 });
  const lampMat = new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: 0xffa23a, emissiveIntensity: 3 });
  group.userData.lamps = [];
  for (const s of [-1, 1]) {
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 1.6, 8), frame); pole.position.set(s * (w / 2 + 0.15), h + 0.8, -l / 2); group.add(pole);
    const fg = new THREE.BufferGeometry(); fg.setAttribute('position', new THREE.Float32BufferAttribute([0, 0, 0, 0, -0.45, 0, 0, -0.22, 0.7], 3)); fg.computeVertexNormals();
    const flag = new THREE.Mesh(fg, flagMat); flag.position.set(s * (w / 2 + 0.15), h + 1.58, -l / 2); group.add(flag);
    const lamp = new THREE.Mesh(new THREE.SphereGeometry(0.1, 12, 8), lampMat); lamp.position.set(s * (w / 2 + 0.15), h + 0.05, -l / 2); group.add(lamp); group.userData.lamps.push(lamp);
  }
  group.userData.lampMat = lampMat;
  if (opts.decor === false) return group;
  // Arrows on the road before the ramp, cones on both sides of the way in
  const arrowMat = new THREE.MeshBasicMaterial({ map: roadArrowTex(), transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4 });
  for (const d of [7, 16]) { const ar = new THREE.Mesh(new THREE.PlaneGeometry(1.6, 3.2), arrowMat); ar.rotation.x = -Math.PI / 2; ar.position.set(0, 0.02, l / 2 + d); group.add(ar); }
  for (const s of [-1, 1]) for (const d of [1.5, 5]) { const c = coneGroup(); c.position.set(s * (w / 2 + 0.45), 0, l / 2 + d); group.add(c); }
  return group;
}

// ---- The figures sheet: every obstacle side by side, each with its name ---------------------------
function obstacleShowcase() {
  const row = new THREE.Group(), items = [];
  const add = (obj, x, z, name, kind) => { obj.position.x = x; obj.position.z = z; obj.userData.label = { name, kind }; row.add(obj); items.push(obj); return obj; };
  const Z = 3.4, X = k => -10.2 + k * 3.4;
  const roadT = TEX.asphalt.clone(); roadT.needsUpdate = true; roadT.repeat.set(1, 3);
  const roadG = new THREE.PlaneGeometry(4.4, 30); roadG.rotateX(-Math.PI / 2); roadG.rotateY(Math.PI / 2);
  const road = new THREE.Mesh(roadG, new THREE.MeshStandardMaterial({ map: roadT, roughness: 0.8 })); road.position.set(0, 0.006, Z); road.receiveShadow = true; row.add(road);
  [['nitro', 'Nitro', 'enche a barra'], ['escudo', 'Escudo', 'item: E'], ['oleo', 'Óleo', 'item: E']].forEach(([k, n, d], i) => {
    const c = makePickup(k); c.position.y = 0.95; add(c, X(i), Z, n, d); c.userData.spin = true;
  });
  const drum = makeOilDrum(); drum.position.y = 1.0; drum.rotation.z = 0.5; add(drum, X(3), Z, 'Galão de óleo', 'lançado com E');
  const puddle = makeOilPuddle(0); puddle.base.material.opacity = 0.9; puddle.group.scale.setScalar(0.5); add(puddle.group, X(4), Z, 'Mancha de óleo', 'faz derrapar');
  const ramp = makeRampArt({ width: 0.3, lengthM: 3.6, height: 0.85 }, { decor: false }); ramp.rotation.y = 0.55; add(ramp, X(5) + 0.6, Z - 0.4, 'Rampa', 'salto: 110 km/h+');
  const cones = new THREE.Group(); for (const [x, z] of [[-0.45, 0.2], [0.35, -0.25], [0.1, 0.55]]) { const c = coneGroup(); c.position.set(x, 0, z); cones.add(c); }
  cones.scale.setScalar(1.2); add(cones, X(6) + 0.6, Z, 'Cones', 'entrada da rampa');
  row.userData.items = items;
  return row;
}
