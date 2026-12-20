'use strict';
// PROTOTYPE - NOT FOR PRODUCTION
// Rota do Sol 3D: the models, all built in code. Units are metres; every model sits on the
// ground with its pivot at the centre, facing -Z. Car bodies are lofted through cross-sections
// (a ring of 28 points, quads all the way, smooth normals, wheel arches cut into the sill) and
// every part that shares a material is merged, so a car draws in a handful of calls.

const V3 = THREE.Vector3, TAU = Math.PI * 2;

// ---- Geometry helpers ---------------------------------------------------------------------
function mergeGeos(list) {
  let vc = 0, ic = 0;
  const parts = list.map(g => {
    if (!g.attributes.normal) g.computeVertexNormals();
    const n = g.attributes.position.count, idx = g.index ? g.index.array : null;
    vc += n; ic += idx ? idx.length : n; return { g, n, idx };
  });
  const pos = new Float32Array(vc * 3), nor = new Float32Array(vc * 3), uv = new Float32Array(vc * 2), ind = new Uint32Array(ic);
  let vo = 0, io = 0;
  for (const { g, n, idx } of parts) {
    pos.set(g.attributes.position.array.subarray(0, n * 3), vo * 3);
    nor.set(g.attributes.normal.array.subarray(0, n * 3), vo * 3);
    if (g.attributes.uv) uv.set(g.attributes.uv.array.subarray(0, n * 2), vo * 2);
    if (idx) for (let i = 0; i < idx.length; i++) ind[io + i] = idx[i] + vo; else for (let i = 0; i < n; i++) ind[io + i] = vo + i;
    vo += n; io += idx ? idx.length : n;
  }
  const out = new THREE.BufferGeometry();
  out.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  out.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
  out.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  out.setIndex(new THREE.BufferAttribute(ind, 1));
  out.computeBoundingSphere();
  return out;
}
const _m4 = new THREE.Matrix4(), _q = new THREE.Quaternion(), _e = new THREE.Euler(), _s = new V3(), _p = new V3();
function xf(geo, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0, sx = 1, sy = 1, sz = 1) {
  _m4.compose(_p.set(x, y, z), _q.setFromEuler(_e.set(rx, ry, rz)), _s.set(sx, sy, sz));
  return geo.clone().applyMatrix4(_m4);
}
// A kit collects parts by material key, then merges each key into one geometry
class Kit {
  constructor() { this.parts = new Map(); }
  add(key, geo) { if (!this.parts.has(key)) this.parts.set(key, []); this.parts.get(key).push(geo); return this; }
  put(key, geo, ...t) { return this.add(key, xf(geo, ...t)); }
  mirror(key, geo, x, y, z, rx = 0, ry = 0, rz = 0, sx = 1, sy = 1, sz = 1) { // at +x and -x, rotations mirrored
    this.put(key, geo, x, y, z, rx, ry, rz, sx, sy, sz); this.put(key, geo, -x, y, z, rx, -ry, -rz, sx, sy, sz); return this;
  }
  merged() { const m = new Map(); for (const [k, list] of this.parts) m.set(k, mergeGeos(list)); return m; }
}
// A tube whose radius changes along a path of Vector3 points
function taperTube(pts, rFn, radial = 8, capEnd = true) {
  const pos = [], uv = [], idx = [], n = pts.length;
  const T = new V3(), N = new V3(), B = new V3(), up = new V3(0, 1, 0);
  let prevN = null;
  for (let i = 0; i < n; i++) {
    const a = pts[Math.max(0, i - 1)], b = pts[Math.min(n - 1, i + 1)];
    T.subVectors(b, a).normalize();
    if (!prevN) { N.crossVectors(T, Math.abs(T.y) > 0.9 ? new V3(1, 0, 0) : up).normalize(); prevN = N.clone(); }
    else { N.copy(prevN).sub(T.clone().multiplyScalar(prevN.dot(T))).normalize(); prevN.copy(N); }
    B.crossVectors(T, N).normalize();
    const r = rFn(i / (n - 1));
    for (let k = 0; k <= radial; k++) {
      const a2 = (k / radial) * TAU, c = Math.cos(a2), s = Math.sin(a2);
      pos.push(pts[i].x + (N.x * c + B.x * s) * r, pts[i].y + (N.y * c + B.y * s) * r, pts[i].z + (N.z * c + B.z * s) * r);
      uv.push(k / radial, i / (n - 1));
    }
  }
  for (let i = 0; i < n - 1; i++) for (let k = 0; k < radial; k++) {
    const a = i * (radial + 1) + k, b = a + radial + 1;
    idx.push(a, b, a + 1, b, b + 1, a + 1);
  }
  if (capEnd) {
    const c = pos.length / 3, p = pts[n - 1]; pos.push(p.x, p.y, p.z); uv.push(0.5, 1);
    for (let k = 0; k < radial; k++) idx.push((n - 1) * (radial + 1) + k, (n - 1) * (radial + 1) + k + 1, c);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(idx); g.computeVertexNormals(); return g;
}
function pathPts(list, samples = 6) { // smooth path through [x,y,z] corners
  const c = new THREE.CatmullRomCurve3(list.map(p => new V3(p[0], p[1], p[2])), false, 'centripetal', 0.5);
  return c.getPoints(Math.max(2, (list.length - 1) * samples));
}
function tubeAlong(list, r, samples = 6, radial = 8) { return taperTube(pathPts(list, samples), () => r, radial, false); }
function rbox(w, h, d, r = 0.04, seg = 2) { // a box with softened edges: rounded by pushing vertices of a subdivided box
  const g = new THREE.BoxGeometry(w, h, d, seg * 2, seg * 2, seg * 2), p = g.attributes.position, v = new V3();
  const hx = w / 2 - r, hy = h / 2 - r, hz = d / 2 - r;
  for (let i = 0; i < p.count; i++) {
    v.fromBufferAttribute(p, i);
    const cx = clamp(v.x, -hx, hx), cy = clamp(v.y, -hy, hy), cz = clamp(v.z, -hz, hz);
    const dx = v.x - cx, dy = v.y - cy, dz = v.z - cz, l = Math.hypot(dx, dy, dz) || 1;
    p.setXYZ(i, cx + (dx / l) * r, cy + (dy / l) * r, cz + (dz / l) * r);
  }
  g.computeVertexNormals();
  const nm = g.attributes.normal;
  for (let i = 0; i < p.count; i++) { // smooth normals around the rounded edges
    v.fromBufferAttribute(p, i);
    const dx = v.x - clamp(v.x, -hx, hx), dy = v.y - clamp(v.y, -hy, hy), dz = v.z - clamp(v.z, -hz, hz), l = Math.hypot(dx, dy, dz);
    if (l > 1e-5) nm.setXYZ(i, dx / l, dy / l, dz / l);
  }
  return g;
}
function jitter(geo, amt, R, sx = 1, sy = 1, sz = 1) {
  const g = geo.index ? geo : geo, p = g.attributes.position, seen = new Map();
  for (let i = 0; i < p.count; i++) {
    const key = `${p.getX(i).toFixed(3)},${p.getY(i).toFixed(3)},${p.getZ(i).toFixed(3)}`;
    let d = seen.get(key); if (!d) { d = [(R() - 0.5) * amt, (R() - 0.5) * amt, (R() - 0.5) * amt]; seen.set(key, d); }
    p.setXYZ(i, (p.getX(i) + d[0]) * sx, (p.getY(i) + d[1]) * sy, (p.getZ(i) + d[2]) * sz);
  }
  g.computeVertexNormals(); return g;
}
function bentStrip(len, width, segs, bend) { // a leaf: along +X, across Z, bent down by bend(x)
  const g = new THREE.PlaneGeometry(len, width, segs, 1);
  g.rotateX(-Math.PI / 2); g.translate(len / 2, 0, 0);
  const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) { const x = p.getX(i); p.setY(i, bend(x / len) ); p.setZ(i, p.getZ(i) * (1 - 0.75 * Math.pow(Math.max(0, x / len), 1.5))); }
  g.computeVertexNormals(); return g;
}
function cyl(rt, rb, h, seg = 16, open = false) { return new THREE.CylinderGeometry(rt, rb, h, seg, 1, open); }
function cylX(r, w, seg = 20) { const g = new THREE.CylinderGeometry(r, r, w, seg); g.rotateZ(Math.PI / 2); return g; }
function cylZ(r, l, seg = 16) { const g = new THREE.CylinderGeometry(r, r, l, seg); g.rotateX(Math.PI / 2); return g; }

// ---- Textures drawn on canvases ---------------------------------------------------------------
const TEX = {};
// A tiling normal map from a height function H(x, y) in [0, 1]; strength is the slope scale
function normalTex(w, h, H, strength, tile = true) {
  const c = mk(w, h), g = c.getContext('2d'), im = g.createImageData(w, h);
  const at = (x, y) => H(((x % w) + w) % w, ((y % h) + h) % h);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const dx = (at(x + 1, y) - at(x - 1, y)) * strength, dy = (at(x, y + 1) - at(x, y - 1)) * strength, i = (y * w + x) * 4;
    const l = Math.hypot(dx, dy, 1);
    im.data[i] = ((-dx / l) * 0.5 + 0.5) * 255; im.data[i + 1] = ((-dy / l) * 0.5 + 0.5) * 255; im.data[i + 2] = ((1 / l) * 0.5 + 0.5) * 255; im.data[i + 3] = 255;
  }
  g.putImageData(im, 0, 0);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.NoColorSpace; if (tile) t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8;
  return t;
}
// Heights drawn on a canvas (grey = height), read back as a function
function heightField(w, h, draw) {
  const c = mk(w, h), g = c.getContext('2d'); g.fillStyle = '#808080'; g.fillRect(0, 0, w, h); draw(g, w, h);
  const d = g.getImageData(0, 0, w, h).data;
  return (x, y) => d[((y | 0) * w + (x | 0)) * 4] / 255;
}
function speckle(g, w, h, n, R, lo, hi, a = 0.5, size = 2) {
  for (let i = 0; i < n; i++) { const v = lo + R() * (hi - lo); g.fillStyle = `rgba(${v},${v},${v},${a})`; g.fillRect(R() * w, R() * h, size, size); }
}
function canvasTex(w, h, draw, opts = {}) {
  const c = mk(w, h); draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = opts.linear ? THREE.NoColorSpace : THREE.SRGBColorSpace;
  if (opts.repeat) { t.wrapS = t.wrapT = THREE.RepeatWrapping; }
  t.anisotropy = 8;
  return t;
}
function buildTextures() {
  const R = makeRng(99);
  TEX.grain = canvasTex(256, 256, (g, w, h) => {
    const im = g.createImageData(w, h);
    for (let i = 0; i < w * h; i++) { const v = 200 + R() * 55; im.data[i * 4] = im.data[i * 4 + 1] = im.data[i * 4 + 2] = v; im.data[i * 4 + 3] = 255; }
    g.putImageData(im, 0, 0);
    for (let i = 0; i < 300; i++) { g.fillStyle = `rgba(0,0,0,${R() * 0.08})`; g.beginPath(); g.arc(R() * w, R() * h, 2 + R() * 8, 0, TAU); g.fill(); }
  }, { repeat: true });
  TEX.asphalt = canvasTex(1024, 2048, (g, w, h) => {
    g.fillStyle = '#66686f'; g.fillRect(0, 0, w, h);
    speckle(g, w, h, 40000, R, 70, 150, 0.5, 2);
    speckle(g, w, h, 6000, R, 150, 200, 0.25, 1);
    for (let i = 0; i < 60; i++) { g.fillStyle = `rgba(30,30,34,${0.08 + R() * 0.1})`; g.beginPath(); g.ellipse(R() * w, R() * h, 30 + R() * 90, 60 + R() * 260, 0, 0, TAU); g.fill(); }
    for (let i = 0; i < 14; i++) { // tar patches
      g.fillStyle = `rgba(44,44,50,${0.1 + R() * 0.14})`; g.beginPath(); const x = R() * w, y = R() * h;
      g.moveTo(x, y); for (let k = 1; k < 7; k++) { const a = (k / 7) * TAU; g.lineTo(x + Math.cos(a) * (20 + R() * 50), y + Math.sin(a) * (30 + R() * 80)); } g.closePath(); g.fill();
    }
    g.strokeStyle = 'rgba(28,28,32,0.45)'; g.lineWidth = 2; g.lineCap = 'round';
    for (let i = 0; i < 16; i++) { // cracks
      let x = R() * w, y = R() * h; g.beginPath(); g.moveTo(x, y);
      for (let k = 0; k < 10 + R() * 14; k++) { x += (R() - 0.5) * 30; y += 10 + R() * 22; g.lineTo(x, y); if (R() < 0.25) { g.moveTo(x, y); g.lineTo(x + (R() - 0.5) * 40, y + (R() - 0.5) * 20); g.moveTo(x, y); } }
      g.stroke();
    }
    g.fillStyle = 'rgba(30,30,34,0.22)'; g.fillRect(w * 0.12, 0, w * 0.1, h); g.fillRect(w * 0.45, 0, w * 0.1, h); g.fillRect(w * 0.78, 0, w * 0.1, h); // tyre-polished lanes
    g.fillStyle = '#efece2';
    g.fillRect(w * 0.025, 0, w * 0.018, h); g.fillRect(w * 0.957, 0, w * 0.018, h);
    for (const u of [1 / 3, 2 / 3]) g.fillRect(w * u - w * 0.01, 0, w * 0.02, h * 0.5);
    g.globalAlpha = 0.35; speckle(g, w, h, 3000, R, 60, 90, 0.6, 3); g.globalAlpha = 1; // worn paint
  }, { repeat: true });
  { const Hf = heightField(256, 256, (g, w, h) => { const R2 = makeRng(7); for (let i = 0; i < 2600; i++) { const v = 110 + R2() * 90; g.fillStyle = `rgb(${v},${v},${v})`; g.beginPath(); g.arc(R2() * w, R2() * h, 1 + R2() * 2.5, 0, TAU); g.fill(); } });
    TEX.asphaltN = normalTex(256, 256, Hf, 2.2); }
  TEX.rumble = canvasTex(64, 128, (g, w, h) => { g.fillStyle = '#d8392b'; g.fillRect(0, 0, w, h / 2); g.fillStyle = '#f3f1ea'; g.fillRect(0, h / 2, w, h / 2); }, { repeat: true });
  TEX.wave = canvasTex(256, 256, (g, w, h) => { // a wavy promenade
    g.fillStyle = '#f1ece0'; g.fillRect(0, 0, w, h); g.fillStyle = '#26272b';
    for (let k = -1; k < 3; k++) {
      g.beginPath(); g.moveTo(0, k * 128 + 30);
      for (let y = 0; y <= h; y += 4) g.lineTo(w * 0.5 + Math.sin((y / h) * TAU * 2) * w * 0.3 - 40, y);
      g.lineTo(w * 0.5 + Math.sin(TAU * 2) * w * 0.3 + 40, h);
      for (let y = h; y >= 0; y -= 4) g.lineTo(w * 0.5 + Math.sin((y / h) * TAU * 2) * w * 0.3 + 40, y);
      g.closePath(); g.fill();
      break;
    }
    g.globalAlpha = 0.2; for (let i = 0; i < 2000; i++) { g.fillStyle = R() < 0.5 ? '#000' : '#fff'; g.fillRect(R() * w, R() * h, 2, 2); }
  }, { repeat: true });
  TEX.concrete = canvasTex(512, 512, (g, w, h) => {
    g.fillStyle = '#b4aea3'; g.fillRect(0, 0, w, h);
    speckle(g, w, h, 14000, R, 140, 200, 0.4, 2);
    for (let i = 0; i < 30; i++) { g.fillStyle = `rgba(60,55,50,${0.05 + R() * 0.12})`; g.beginPath(); g.ellipse(R() * w, R() * h, 20 + R() * 60, 10 + R() * 30, R() * 3, 0, TAU); g.fill(); }
    for (let i = 0; i < 18; i++) { const x = R() * w; const gr = g.createLinearGradient(0, 0, 0, h * 0.6); gr.addColorStop(0, 'rgba(50,45,40,0.35)'); gr.addColorStop(1, 'rgba(50,45,40,0)'); g.fillStyle = gr; g.fillRect(x, 0, 3 + R() * 6, h * 0.6); } // drips
    g.strokeStyle = 'rgba(50,45,42,0.6)'; g.lineWidth = 4; g.strokeRect(2, 2, w - 4, h - 4); g.lineWidth = 2; g.beginPath(); g.moveTo(0, h / 2); g.lineTo(w, h / 2); g.stroke();
    for (const [x, y] of [[20, 20], [w - 20, 20], [20, h - 20], [w - 20, h - 20]]) { g.fillStyle = '#6a655e'; g.beginPath(); g.arc(x, y, 5, 0, TAU); g.fill(); }
  }, { repeat: true });
  TEX.trunk = canvasTex(64, 128, (g, w, h) => {
    g.fillStyle = '#8b6a46'; g.fillRect(0, 0, w, h);
    for (let y = 0; y < h; y += 16) { g.fillStyle = '#5e4630'; g.fillRect(0, y, w, 4); g.fillStyle = '#a07e57'; g.fillRect(0, y + 6, w, 3); }
  }, { repeat: true });
  TEX.leaf = canvasTex(256, 64, (g, w, h) => {
    g.clearRect(0, 0, w, h);
    g.strokeStyle = '#2e8a3a'; g.lineCap = 'round';
    for (let i = 0; i < 46; i++) {
      const x = 6 + (i / 46) * (w - 12), l = (h * 0.48) * Math.sin(Math.PI * Math.min(1, (i / 46) * 1.1)) + 4;
      g.strokeStyle = i % 2 ? '#2e8a3a' : '#3fa548'; g.lineWidth = 4;
      g.beginPath(); g.moveTo(x, h / 2); g.lineTo(x + 10, h / 2 - l); g.stroke();
      g.beginPath(); g.moveTo(x, h / 2); g.lineTo(x + 10, h / 2 + l); g.stroke();
    }
    g.strokeStyle = '#1f5a26'; g.lineWidth = 5; g.beginPath(); g.moveTo(0, h / 2); g.lineTo(w, h / 2); g.stroke();
  });
  TEX.thatch = canvasTex(128, 128, (g, w, h) => {
    g.fillStyle = '#d9b26a'; g.fillRect(0, 0, w, h);
    for (let i = 0; i < 400; i++) { g.strokeStyle = R() < 0.5 ? '#b48a3e' : '#ecc985'; g.lineWidth = 1.5; const x = R() * w, y = R() * h; g.beginPath(); g.moveTo(x, y); g.lineTo(x + (R() - 0.5) * 6, y + 14); g.stroke(); }
  }, { repeat: true });
  TEX.net = canvasTex(128, 64, (g, w, h) => {
    g.clearRect(0, 0, w, h); g.strokeStyle = '#222'; g.lineWidth = 2;
    for (let x = 0; x <= w; x += 8) { g.beginPath(); g.moveTo(x, 0); g.lineTo(x, h); g.stroke(); }
    for (let y = 0; y <= h; y += 8) { g.beginPath(); g.moveTo(0, y); g.lineTo(w, y); g.stroke(); }
  });
  TEX.water = canvasTex(256, 256, (g, w, h) => { // a tiling normal map from summed waves
    const im = g.createImageData(w, h), waves = [];
    for (let k = 0; k < 9; k++) waves.push([1 + Math.floor(R() * 5), Math.floor(R() * 6) - 3, R() * TAU, 0.4 + R()]);
    const H = (x, y) => { let s = 0; for (const [a, b, p, amp] of waves) s += Math.sin(((a * x + b * y) / w) * TAU + p) * amp; return s; };
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      const dx = H(x + 1, y) - H(x - 1, y), dy = H(x, y + 1) - H(x, y - 1), i = (y * w + x) * 4;
      const nx = -dx * 0.9, ny = -dy * 0.9, l = Math.hypot(nx, ny, 1);
      im.data[i] = ((nx / l) * 0.5 + 0.5) * 255; im.data[i + 1] = ((ny / l) * 0.5 + 0.5) * 255; im.data[i + 2] = ((1 / l) * 0.5 + 0.5) * 255; im.data[i + 3] = 255;
    }
    g.putImageData(im, 0, 0);
  }, { repeat: true, linear: true });
  TEX.foam = canvasTex(64, 256, (g, w, h) => {
    g.clearRect(0, 0, w, h);
    for (let i = 0; i < 260; i++) { g.fillStyle = `rgba(255,255,255,${0.3 + R() * 0.6})`; g.beginPath(); g.ellipse(R() * w, R() * h, 2 + R() * 6, 3 + R() * 10, 0, 0, TAU); g.fill(); }
    const gr = g.createLinearGradient(0, 0, w, 0); gr.addColorStop(0, 'rgba(255,255,255,0)'); gr.addColorStop(0.35, 'rgba(255,255,255,0.9)'); gr.addColorStop(0.6, 'rgba(255,255,255,0.6)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = gr; g.fillRect(0, 0, w, h);
  }, { repeat: true });
  TEX.soft = canvasTex(64, 64, (g, w, h) => {
    const gr = g.createRadialGradient(32, 32, 0, 32, 32, 32); gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(0.5, 'rgba(255,255,255,0.45)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = gr; g.fillRect(0, 0, w, h);
  });
  TEX.blob = canvasTex(128, 128, (g, w, h) => {
    const gr = g.createRadialGradient(64, 64, 10, 64, 64, 63); gr.addColorStop(0, 'rgba(0,0,0,0.75)'); gr.addColorStop(0.6, 'rgba(0,0,0,0.45)'); gr.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = gr; g.fillRect(0, 0, w, h);
  });
  TEX.sand = canvasTex(512, 512, (g, w, h) => {
    const im = g.createImageData(w, h);
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      const ripple = Math.sin((x * 0.11) + 2.2 * Math.sin(y * 0.021) + Math.sin(y * 0.05) * 0.8);
      const v = 0.93 + 0.055 * ripple + (R() - 0.5) * 0.09, i = (y * w + x) * 4;
      im.data[i] = 236 * v; im.data[i + 1] = 214 * v; im.data[i + 2] = 164 * v; im.data[i + 3] = 255;
    }
    g.putImageData(im, 0, 0);
    for (let i = 0; i < 400; i++) { g.fillStyle = R() < 0.5 ? 'rgba(120,90,60,0.35)' : 'rgba(255,255,255,0.35)'; g.fillRect(R() * w, R() * h, 2, 2); } // shells and pebbles
  }, { repeat: true });
  TEX.grassT = canvasTex(512, 512, (g, w, h) => {
    g.fillStyle = '#6a9f44'; g.fillRect(0, 0, w, h);
    for (let i = 0; i < 40; i++) { g.fillStyle = `rgba(${150 + R() * 60},${140 + R() * 40},60,${0.08 + R() * 0.12})`; g.beginPath(); g.ellipse(R() * w, R() * h, 20 + R() * 50, 15 + R() * 40, 0, 0, TAU); g.fill(); }
    g.lineCap = 'round'; g.lineWidth = 1.5;
    for (let i = 0; i < 9000; i++) {
      const x = R() * w, y = R() * h, l = 4 + R() * 8, a = -Math.PI / 2 + (R() - 0.5) * 1.2, k = R();
      g.strokeStyle = k < 0.4 ? '#4f8a33' : k < 0.8 ? '#8bc25a' : '#b9c957';
      g.beginPath(); g.moveTo(x, y); g.lineTo(x + Math.cos(a) * l, y + Math.sin(a) * l); g.stroke();
    }
  }, { repeat: true });
  TEX.rock = canvasTex(512, 512, (g, w, h) => {
    g.fillStyle = '#8f7e67'; g.fillRect(0, 0, w, h);
    for (let b = 0; b < 14; b++) { // strata
      g.fillStyle = b % 2 ? 'rgba(60,45,30,0.18)' : 'rgba(255,235,200,0.1)'; g.beginPath(); const y0 = b * 38;
      g.moveTo(0, y0); for (let x = 0; x <= w; x += 16) g.lineTo(x, y0 + Math.sin(x * 0.03 + b) * 8); g.lineTo(w, y0 + 18); for (let x = w; x >= 0; x -= 16) g.lineTo(x, y0 + 18 + Math.sin(x * 0.03 + b + 1) * 8); g.closePath(); g.fill();
    }
    speckle(g, w, h, 16000, R, 90, 200, 0.3, 2);
    g.strokeStyle = 'rgba(40,30,22,0.75)'; g.lineCap = 'round';
    for (let i = 0; i < 40; i++) { let x = R() * w, y = R() * h; g.lineWidth = 1 + R() * 2; g.beginPath(); g.moveTo(x, y); for (let k = 0; k < 8 + R() * 10; k++) { x += (R() - 0.5) * 34; y += (R() - 0.5) * 34; g.lineTo(x, y); } g.stroke(); } // cracks
    for (let i = 0; i < 25; i++) { g.fillStyle = `rgba(90,120,60,${0.15 + R() * 0.25})`; g.beginPath(); g.arc(R() * w, R() * h, 4 + R() * 12, 0, TAU); g.fill(); } // moss
  }, { repeat: true });
  TEX.planks = canvasTex(512, 512, (g, w, h) => {
    for (let p = 0; p < 8; p++) {
      const x = p * 64, base = 150 + R() * 40;
      g.fillStyle = `rgb(${base + 20},${base * 0.62},${base * 0.36})`; g.fillRect(x, 0, 64, h);
      g.strokeStyle = 'rgba(70,40,20,0.35)'; g.lineWidth = 1;
      for (let k = 0; k < 10; k++) { const gx = x + 6 + R() * 52; g.beginPath(); g.moveTo(gx, 0); for (let y = 0; y <= h; y += 32) g.lineTo(gx + Math.sin(y * 0.02 + k) * 4, y); g.stroke(); }
      g.fillStyle = 'rgba(40,24,12,0.8)'; g.fillRect(x, 0, 3, h);
      for (const y of [40, h - 40]) { g.fillStyle = '#3a3a3a'; g.beginPath(); g.arc(x + 32, y, 3, 0, TAU); g.fill(); }
    }
    speckle(g, w, h, 3000, R, 60, 120, 0.15, 2);
  }, { repeat: true });
  TEX.carbon = canvasTex(64, 64, (g, w, h) => {
    for (let y = 0; y < 8; y++) for (let x = 0; x < 8; x++) {
      const d = (x + y) % 4 < 2; const gr = g.createLinearGradient(x * 8, y * 8, x * 8 + 8, y * 8 + 8);
      gr.addColorStop(0, d ? '#3a3d44' : '#15161a'); gr.addColorStop(1, d ? '#1a1c20' : '#2b2e34'); g.fillStyle = gr; g.fillRect(x * 8, y * 8, 8, 8);
    }
  }, { repeat: true });
  TEX.flake = normalTex(128, 128, () => R(), 0.35);
  TEX.leather = canvasTex(256, 256, (g, w, h) => {
    g.fillStyle = '#7a2424'; g.fillRect(0, 0, w, h); speckle(g, w, h, 6000, R, 60, 150, 0.12, 2);
    g.strokeStyle = 'rgba(40,10,10,0.35)'; g.lineWidth = 1; for (let i = 0; i < 400; i++) { const x = R() * w, y = R() * h; g.beginPath(); g.arc(x, y, 2 + R() * 4, R() * 6, R() * 6 + 2); g.stroke(); }
    g.strokeStyle = 'rgba(255,220,200,0.35)'; for (let y = 32; y < h; y += 64) { g.beginPath(); g.moveTo(0, y); g.lineTo(w, y); g.stroke(); } // stitching rows
  }, { repeat: true });
  TEX.tire = canvasTex(1024, 256, (g, w, h) => {
    g.fillStyle = '#1a1a1c'; g.fillRect(0, 0, w, h); speckle(g, w, h, 5000, R, 20, 50, 0.5, 2);
    const t0 = h * 0.43, t1 = h * 0.57; g.fillStyle = '#121214'; g.fillRect(0, t0, w, t1 - t0); // tread band
    g.fillStyle = '#242428';
    for (let x = 0; x < w; x += 24) { g.beginPath(); g.moveTo(x, t0); g.lineTo(x + 12, t0); g.lineTo(x + 20, (t0 + t1) / 2); g.lineTo(x + 12, t1); g.lineTo(x, t1); g.lineTo(x + 8, (t0 + t1) / 2); g.closePath(); g.fill(); }
    g.fillStyle = '#0e0e10'; g.fillRect(0, (t0 + t1) / 2 - 2, w, 4);
    for (const [ya, yb] of [[h * 0.3, h * 0.36], [h * 0.64, h * 0.7]]) { g.strokeStyle = 'rgba(70,70,74,0.8)'; g.lineWidth = 2; for (const y of [ya, yb]) { g.beginPath(); g.moveTo(0, y); g.lineTo(w, y); g.stroke(); } }
    g.font = 'bold 26px Arial'; g.fillStyle = '#5a5a60'; g.textBaseline = 'middle'; g.textAlign = 'left';
    for (let x = 10; x < w; x += 256) { g.fillText('ROTA DO SOL', x, h * 0.2); g.save(); g.translate(x + 150, h * 0.8); g.rotate(Math.PI); g.fillText('ROTA DO SOL', 0, 0); g.restore(); }
  }, { repeat: true });
  TEX.grass = new THREE.CanvasTexture(PROPS.grass.img); TEX.grass.colorSpace = THREE.SRGBColorSpace;
  for (const k of ['billA', 'billB', 'billC', 'chevL', 'chevR', 'gantry']) { TEX[k] = new THREE.CanvasTexture(PROPS[k].img); TEX[k].colorSpace = THREE.SRGBColorSpace; TEX[k].anisotropy = 8; }
  TEX.sign = canvasTex(256, 64, (g, w, h) => { g.fillStyle = '#1e88a8'; g.fillRect(0, 0, w, h); label(g, 'COCO GELADO', w / 2, h / 2 + 2, 30, '#fff', 'Trebuchet MS'); });
  TEX.plate = {};
}
function stripeTex(c1, c2, n) {
  return canvasTex(256, 32, (g, w, h) => { for (let i = 0; i < n; i++) { g.fillStyle = i % 2 ? c2 : c1; g.fillRect((i * w) / n, 0, w / n + 1, h); } });
}
function bandTex(c1, c2, n) {
  return canvasTex(32, 256, (g, w, h) => { for (let i = 0; i < n; i++) { g.fillStyle = i % 2 ? c2 : c1; g.fillRect(0, (i * h) / n, w, h / n + 1); } });
}
function plateTex(txt) {
  if (TEX.plate[txt]) return TEX.plate[txt];
  return (TEX.plate[txt] = canvasTex(256, 96, (g, w, h) => {
    g.fillStyle = '#f4f2ea'; g.fillRect(0, 0, w, h); g.fillStyle = '#2a64c8'; g.fillRect(0, 0, w, 18);
    g.strokeStyle = '#1b2a4a'; g.lineWidth = 6; g.strokeRect(3, 3, w - 6, h - 6);
    label(g, 'BRASIL', w / 2, 10, 12, '#fff'); label(g, txt, w / 2, 58, 46, '#1b2a4a');
  }));
}
function facadeTex(col, R, floors) { // windows and balconies by day, the lit windows as the night's emissive map
  const lit = [];
  const day = canvasTex(512, 1024, (g, w, h) => {
    g.fillStyle = col; g.fillRect(0, 0, w, h);
    speckle(g, w, h, 5000, R, 120, 255, 0.07, 2);
    const fh = h / floors;
    for (let f = 0; f < floors; f++) {
      const y0 = f * fh;
      for (let c = 0; c < 5; c++) {
        const x = 28 + c * 96, y = y0 + fh * 0.18, ww = 64, wh = fh * 0.5;
        g.fillStyle = shade(col, -0.35); g.fillRect(x - 4, y - 4, ww + 8, wh + 8);
        g.fillStyle = '#2f5878'; g.fillRect(x, y, ww, wh);
        g.fillStyle = 'rgba(255,255,255,0.28)'; g.fillRect(x + 4, y + 4, 14, wh - 8);
        g.fillStyle = 'rgba(255,255,255,0.6)'; g.fillRect(x + ww / 2 - 1, y, 2, wh);
        if (f > 0 && R() < 0.35) lit.push([x, y, ww, wh]);
        if (c % 2 === 0 && f > 0) { // balcony
          g.fillStyle = shade(col, 0.25); g.fillRect(x - 10, y + wh - 2, ww + 20, 8);
          g.strokeStyle = 'rgba(40,40,46,0.8)'; g.lineWidth = 2; for (let k = 0; k <= 6; k++) { g.beginPath(); g.moveTo(x - 10 + k * ((ww + 20) / 6), y + wh - 2); g.lineTo(x - 10 + k * ((ww + 20) / 6), y + wh - 24); g.stroke(); }
          g.beginPath(); g.moveTo(x - 10, y + wh - 24); g.lineTo(x + ww + 10, y + wh - 24); g.stroke();
          if (R() < 0.3) { g.fillStyle = '#8d8f94'; g.fillRect(x + ww - 24, y + wh - 30, 20, 14); } // air conditioner
        }
      }
      g.fillStyle = 'rgba(255,255,255,0.85)'; g.fillRect(8, y0 + fh * 0.84, w - 16, 5);
    }
    g.fillStyle = '#2b3a46'; g.fillRect(w * 0.4, h - fh * 0.9, w * 0.2, fh * 0.9);
    g.fillStyle = 'rgba(255,255,255,0.4)'; g.fillRect(w * 0.49, h - fh * 0.9, w * 0.02, fh * 0.9);
  });
  const glow = canvasTex(512, 1024, (g, w, h) => { g.fillStyle = '#000'; g.fillRect(0, 0, w, h); g.fillStyle = '#ffd38a'; for (const r of lit) g.fillRect(...r); });
  return [day, glow];
}function hutTex(wall, trim) {
  return canvasTex(256, 192, (g, w, h) => {
    g.fillStyle = wall; g.fillRect(0, 0, w, h);
    for (let x = 0; x < w; x += 16) { g.fillStyle = 'rgba(0,0,0,0.08)'; g.fillRect(x, 0, 2, h); }
    g.fillStyle = '#6d4c41'; g.fillRect(w * 0.42, h * 0.38, w * 0.16, h * 0.62);
    for (const x of [w * 0.12, w * 0.7]) { g.fillStyle = trim; g.fillRect(x - 8, h * 0.3, w * 0.18 + 16, h * 0.3); g.fillStyle = '#9fd3ea'; g.fillRect(x, h * 0.33, w * 0.18, h * 0.24); g.fillStyle = '#fff'; g.fillRect(x + w * 0.085, h * 0.33, 3, h * 0.24); }
  });
}
// The body's paint: u runs around the ring (0 under the car, 0.25 the beltline, 0.5 the roof centre),
// v along the car (0 the nose, 1 the tail). Sills darken, door seams, and each car's own decals.
const BODY_DECOR = { coral: { doors: [0.39, 0.69], stripe: true }, mare: { doors: [0.4, 0.7], cap: 0.84 }, tubarao: { doors: [0.27, 0.59, 0.84], livery: true }, brisa: { doors: [], sun: true }, kombi: { doors: [0.27, 0.62], name: 'ONDA 72' }, picape: { doors: [0.3], name: 'CAIÇARA 4X4' }, raio: { doors: [0.4], stripe: true, name: 'RAIO X' } };
const BODY_CACHE = {};
function bodyTex(id, color) {
  const key = id + color; if (BODY_CACHE[key]) return BODY_CACHE[key];
  return (BODY_CACHE[key] = canvasTex(1024, 1024, (g, w, h) => {
    const U = k => (k / 28) * w, Y = v => h * (1 - v), d = BODY_DECOR[id];
    g.fillStyle = color; g.fillRect(0, 0, w, h);
    const R2 = makeRng(3); for (let i = 0; i < 3000; i++) { g.fillStyle = `rgba(255,255,255,${R2() * 0.06})`; g.fillRect(R2() * w, R2() * h, 2, 2); }
    const both = fn => { fn(); g.save(); g.translate(w, 0); g.scale(-1, 1); fn(); g.restore(); };
    both(() => {
      g.fillStyle = 'rgba(16,16,20,0.9)'; g.fillRect(0, 0, U(2.3), h);                                   // underside
      const sg = g.createLinearGradient(U(2.3), 0, U(3.4), 0); sg.addColorStop(0, 'rgba(0,0,0,0.55)'); sg.addColorStop(1, 'rgba(0,0,0,0)');
      g.fillStyle = sg; g.fillRect(U(2.3), 0, U(1.1), h);                                                  // sill shadow
      g.strokeStyle = 'rgba(0,0,0,0.55)'; g.lineWidth = 3;
      for (const v of d.doors) { g.beginPath(); g.moveTo(U(2.6), Y(v)); g.lineTo(U(7.7), Y(v)); g.stroke(); } // door seams
      if (d.doors.length) { const v = d.doors[0] + 0.05; g.fillStyle = 'rgba(0,0,0,0.6)'; g.beginPath(); g.roundRect(U(6.2), Y(v) - 22, 10, 44, 4); g.fill(); g.fillStyle = 'rgba(255,255,255,0.35)'; g.fillRect(U(6.2) + 2, Y(v) - 18, 3, 36); } // door handles
      if (d.stripe) { g.fillStyle = 'rgba(255,255,255,0.9)'; g.fillRect(U(6.5), Y(0.95), 9, h * 0.84); g.fillStyle = 'rgba(0,0,0,0.5)'; g.fillRect(U(6.5) + 11, Y(0.95), 3, h * 0.84); }
      if (d.cap) { g.fillStyle = 'rgba(0,0,0,0.5)'; g.beginPath(); g.arc(U(6.3), Y(d.cap), 16, 0, TAU); g.fill(); g.strokeStyle = 'rgba(255,255,255,0.5)'; g.lineWidth = 2; g.stroke(); }
      if (d.sun) { const cx = U(5), cy = Y(0.5); g.fillStyle = '#ffd23f'; g.beginPath(); g.arc(cx, cy, 34, 0, TAU); g.fill();
        g.strokeStyle = '#ffd23f'; g.lineWidth = 6; g.lineCap = 'round'; for (let i = 0; i < 10; i++) { const a = (i / 10) * TAU; g.beginPath(); g.moveTo(cx + Math.cos(a) * 44, cy + Math.sin(a) * 44); g.lineTo(cx + Math.cos(a) * 60, cy + Math.sin(a) * 60); g.stroke(); }
        g.fillStyle = '#17c0c6'; g.beginPath(); g.ellipse(cx, cy + 12, 30, 9, 0, 0, Math.PI); g.fill(); }
      if (d.livery) {
        g.fillStyle = '#f5f5f5'; g.beginPath(); g.arc(U(5), Y(0.47), 46, 0, TAU); g.fill();
        g.fillStyle = '#111'; g.fillRect(U(2.4), Y(0.9), 16, h * 0.78);
      }
    });
    // Lettering reads left to right from either side: the right side (u < 0.5) turns one way, the left the other
    const word = (txt, k, v, size, col) => {
      g.save(); g.translate(U(k), Y(v)); g.rotate(Math.PI / 2); label(g, txt, 0, 0, size, col, 'Trebuchet MS'); g.restore();
      g.save(); g.translate(w - U(k), Y(v)); g.rotate(-Math.PI / 2); label(g, txt, 0, 0, size, col, 'Trebuchet MS'); g.restore();
    };
    if (d.stripe && !d.name) word('CORAL GT', 5.2, 0.55, 30, 'rgba(255,255,255,0.85)');
    if (d.name) word(d.name, 5.2, 0.55, 26, 'rgba(255,255,255,0.85)');
    if (d.livery) { word('27', 5, 0.47, 52, '#111'); word('ROTA DO SOL RALLY', 3.2, 0.5, 22, 'rgba(255,255,255,0.9)'); g.fillStyle = '#f5f5f5'; for (const u of [0.462, 0.517]) g.fillRect(u * w, 0, 0.022 * w, h); } // roof stripes
    g.strokeStyle = 'rgba(0,0,0,0.35)'; g.lineWidth = 2; g.beginPath(); g.moveTo(U(13.6), 0); g.lineTo(U(13.6), h); g.moveTo(w - U(13.6), 0); g.lineTo(w - U(13.6), h); g.stroke(); // roof rails
  }));
}
// ---- Materials ----------------------------------------------------------------------------------
const MAT = {};
function buildMaterials() {
  const S = (o) => new THREE.MeshStandardMaterial(o), Ph = (o) => new THREE.MeshPhysicalMaterial(o);
  MAT.glass = Ph({ color: 0x0b141c, metalness: 0.1, roughness: 0.04, clearcoat: 1, clearcoatRoughness: 0.02, transparent: true, opacity: 0.86, envMapIntensity: 1.6 });
  MAT.glassClear = Ph({ color: 0x8fb6c8, metalness: 0.1, roughness: 0.02, transparent: true, opacity: 0.3, envMapIntensity: 1.5, side: THREE.DoubleSide });
  MAT.chrome = S({ color: 0xf2f4f6, metalness: 1, roughness: 0.08, envMapIntensity: 1.5 });
  MAT.trim = S({ color: 0x141518, metalness: 0.2, roughness: 0.55 });
  TEX.carbon.repeat.set(6, 6); TEX.flake.repeat.set(36, 70); TEX.leather.repeat.set(3, 3);
  MAT.carbon = S({ map: TEX.carbon, metalness: 0.5, roughness: 0.25, envMapIntensity: 1.2 });
  MAT.rubber = S({ map: TEX.tire, metalness: 0, roughness: 0.92 });
  MAT.rubberPlain = S({ color: 0x151517, metalness: 0, roughness: 0.95 });
  MAT.white = S({ color: 0xf2f0ea, roughness: 0.6 });
  MAT.rimSilver = S({ color: 0xc9ccd2, metalness: 0.95, roughness: 0.22 });
  MAT.rimDark = S({ color: 0x3a3d44, metalness: 0.9, roughness: 0.3 });
  MAT.rimWhite = S({ color: 0xf4f4f4, metalness: 0.2, roughness: 0.35 });
  MAT.disc = S({ color: 0x7d8087, metalness: 0.9, roughness: 0.45 });
  MAT.caliper = S({ color: 0xd8261c, metalness: 0.3, roughness: 0.4 });
  MAT.interior = S({ color: 0x2a2b30, roughness: 0.85 });
  MAT.leather = S({ map: TEX.leather, roughness: 0.55 });
  MAT.skin = S({ color: 0xc58c64, roughness: 0.7 });
  MAT.hairD = S({ color: 0x3b2a20, roughness: 0.8 }); MAT.hairB = S({ color: 0xe9c46a, roughness: 0.8 });
  MAT.suit = S({ color: 0x24384d, roughness: 0.75 }); MAT.scarf = S({ color: 0xff6fa8, roughness: 0.7, side: THREE.DoubleSide });
  MAT.helmet = Ph({ color: 0xf5f5f5, roughness: 0.25, clearcoat: 1 }); MAT.visor = Ph({ color: 0x111418, metalness: 0.6, roughness: 0.05, clearcoat: 1 });
  MAT.engine = S({ color: 0xb8bcc4, metalness: 0.85, roughness: 0.35 });
  MAT.frame = S({ color: 0x26262b, metalness: 0.6, roughness: 0.35 });
  MAT.night = [];
  MAT.lens = S({ color: 0xffffff, emissive: 0xfff2d8, emissiveIntensity: 0.6, roughness: 0.1 });
  MAT.amber = S({ color: 0xff9a1a, emissive: 0xff8a10, emissiveIntensity: 0.3, roughness: 0.2 });
  MAT.mudflap = S({ color: 0xc81d25, roughness: 0.7 });
  MAT.flag = S({ color: 0xff7a1a, roughness: 0.6, side: THREE.DoubleSide });
  MAT.boardA = S({ color: 0x22d3c5, roughness: 0.35 }); MAT.boardB = S({ color: 0xffd23f, roughness: 0.35 }); MAT.boardC = S({ color: 0xff5a8a, roughness: 0.35 });
  MAT.cargo = S({ color: 0x2f6cf0, roughness: 0.5, metalness: 0.1 }); MAT.gold = S({ color: 0xd9a521, metalness: 0.9, roughness: 0.25 });
  // World
  MAT.trunk = S({ map: TEX.trunk, roughness: 0.9 });
  MAT.leaf = S({ map: TEX.leaf, alphaTest: 0.45, side: THREE.DoubleSide, roughness: 0.8 });
  MAT.coco = S({ color: 0x6b4a22, roughness: 0.7 });
  MAT.pole = S({ color: 0x3a3f47, metalness: 0.6, roughness: 0.4 });
  MAT.lampHead = S({ color: 0x2b2f36, metalness: 0.5, roughness: 0.4 });
  MAT.bulb = S({ color: 0xffffff, emissive: 0xffd28a, emissiveIntensity: 0.2 });
  MAT.wood = S({ map: TEX.planks, roughness: 0.85 }); MAT.woodL = S({ map: TEX.planks, color: 0xf0c890, roughness: 0.8 }); MAT.woodD = S({ map: TEX.planks, color: 0x8a6a4a, roughness: 0.85 });
  MAT.thatch = S({ map: TEX.thatch, roughness: 1 });
  MAT.sign = S({ map: TEX.sign, roughness: 0.6 });
  MAT.paintWhite = S({ color: 0xf5f5f5, roughness: 0.6 }); MAT.paintRed = S({ color: 0xe53935, roughness: 0.55 });
  MAT.paintYellow = S({ color: 0xffd600, roughness: 0.55 }); MAT.dark = S({ color: 0x263238, roughness: 0.4 });
  const rockT = TEX.rock.clone(); rockT.needsUpdate = true; rockT.repeat.set(2, 1);
  MAT.rock = S({ map: rockT, roughness: 0.95, flatShading: true }); MAT.rockD = S({ map: rockT, color: 0xb0a090, roughness: 0.95, flatShading: true });
  MAT.rockSea = S({ map: rockT, color: 0x8a8a90, roughness: 0.9, flatShading: true });
  MAT.lightGlass = S({ color: 0xffe58a, emissive: 0xffd34a, emissiveIntensity: 0.4, roughness: 0.1 });
  MAT.net = S({ map: TEX.net, alphaTest: 0.4, side: THREE.DoubleSide });
  MAT.grass = S({ map: TEX.grass, alphaTest: 0.4, side: THREE.DoubleSide, roughness: 1 });
  MAT.rope = S({ color: 0xd7c39a, roughness: 0.9 });
  MAT.sail = S({ color: 0xffffff, roughness: 0.7, side: THREE.DoubleSide });
  MAT.metal = S({ color: 0xb9bec6, metalness: 0.9, roughness: 0.3 });
  for (const k of ['billA', 'billB', 'billC', 'chevL', 'chevR', 'gantry']) MAT[k] = S({ map: TEX[k], roughness: 0.6 });
}

// ---- Car bodies: the loft ------------------------------------------------------------------------
// Half a ring from the bottom centre up the right side, over the shoulder, up the glasshouse and
// across the roof to the top centre: 15 points; the full ring mirrors it to 28 points.
function halfRing(s) {
  const { w, y0, yb, wr, yr, cr } = s, hb = yb - y0, hr = yr - yb;
  return [
    [0, y0], [w * 0.55, y0], [w * 0.86, y0 + hb * 0.04], [w * 0.97, y0 + hb * 0.2], [w, y0 + hb * 0.45], [w * 0.995, y0 + hb * 0.74],
    [w * 0.975, yb - hb * 0.05], [w * 0.94, yb],
    [lerp(w * 0.94, wr, 0.55), yb + hr * 0.06], [wr, yb + hr * 0.18], [wr * 0.95, yb + hr * 0.55], [wr * 0.87, yr - hr * 0.1],
    [wr * 0.66, yr + cr * 0.6], [wr * 0.33, yr + cr * 0.95], [0, yr + cr],
  ];
}
const RING_N = 28;
const catmull = (a, b, c, d, t) => 0.5 * (2 * b + (-a + c) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (-a + 3 * b - 3 * c + d) * t * t * t);
const SEC_KEYS = ['w', 'y0', 'yb', 'wr', 'yr', 'cr'];
function sectionsFrom(spec, n) {
  const keys = spec.keys, L = keys[keys.length - 1].x, out = [];
  for (let i = 0; i < n; i++) {
    const t = i / (n - 1), x = L * (t * 0.55 + 0.45 * (0.5 - 0.5 * Math.cos(Math.PI * t)));
    let j = 0; while (j < keys.length - 2 && keys[j + 1].x < x) j++;
    const k0 = keys[Math.max(0, j - 1)], k1 = keys[j], k2 = keys[j + 1], k3 = keys[Math.min(keys.length - 1, j + 2)];
    const u = clamp((x - k1.x) / Math.max(1e-6, k2.x - k1.x), 0, 1), s = { x };
    for (const f of SEC_KEYS) s[f] = catmull(k0[f], k1[f], k2[f], k3[f], u);
    s.wr = Math.min(s.wr, s.w * 0.97);
    if (spec.arches) for (const ax of spec.axles) {
      const dz = x - ax, Ra = spec.archR;
      if (Math.abs(dz) < Ra) s.y0 = Math.max(s.y0, spec.axleY + Math.sqrt(Ra * Ra - dz * dz));
    }
    s.yb = Math.max(s.yb, s.y0 + 0.08);
    out.push(s);
  }
  for (let i = 0; i < n; i++) {
    const s = out[i], a = out[Math.max(0, i - 1)], b = out[Math.min(n - 1, i + 1)];
    const slope = Math.abs((b.yr - a.yr) / Math.max(1e-4, b.x - a.x));
    s.cabin = s.yr - s.yb > 0.12; s.open = s.yr < s.yb - 0.05;
    s.glassTop = s.cabin && slope > 0.2;
    s.pillar = (spec.pillars || []).some(p => s.x >= p[0] && s.x <= p[1]);
  }
  return out;
}
// Material groups: 0 paint, 1 glass, 2 black trim, 3 interior
function bodyGeometry(spec, n) {
  const secs = sectionsFrom(spec, n), L = spec.keys[spec.keys.length - 1].x;
  const pos = [], uv = [], groups = [[], [], [], []];
  for (let si = 0; si < n; si++) {
    const s = secs[si], h = halfRing(s), z = s.x - L / 2;
    const ring = h.slice(); for (let k = 13; k >= 1; k--) ring.push([-h[k][0], h[k][1]]);
    ring.forEach((p, k) => { pos.push(p[0], p[1], z); uv.push(k / RING_N, si / (n - 1)); });
  }
  const half = k => (k <= 14 ? k : RING_N - k);
  for (let si = 0; si < n - 1; si++) {
    const s = secs[si], s2 = secs[si + 1];
    for (let k = 0; k < RING_N; k++) {
      const a = si * RING_N + k, b = si * RING_N + ((k + 1) % RING_N), c = a + RING_N, d = b + RING_N;
      const hk = Math.min(half(k), half((k + 1) % RING_N));
      let g = 0;
      const cab = s.cabin && s2.cabin, open = s.open || s2.open;
      if (hk === 0) g = 2;
      else if (open && hk >= 8) g = 3;
      else if (cab && (hk === 9 || hk === 10) && !s.pillar && !s2.pillar) g = 1;
      else if (cab && hk >= 11 && (s.glassTop || s2.glassTop)) g = 1;
      const tri = groups[g];
      tri.push(a, b, c, b, d, c);
    }
  }
  // Caps: the nose and the tail, fanned from their centres
  const capF = pos.length / 3; pos.push(0, (secs[0].y0 + secs[0].yb) / 2, secs[0].x - L / 2); uv.push(0.5, 0);
  const capR = pos.length / 3; pos.push(0, (secs[n - 1].y0 + secs[n - 1].yb) / 2, secs[n - 1].x - L / 2); uv.push(0.5, 1);
  for (let k = 0; k < RING_N; k++) {
    const k2 = (k + 1) % RING_N;
    groups[0].push(capF, k2, k);
    groups[0].push(capR, (n - 1) * RING_N + k, (n - 1) * RING_N + k2);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  const all = []; let start = 0;
  groups.forEach((list, gi) => { for (const v of list) all.push(v); g.addGroup(start, list.length, gi); start += list.length; });
  g.setIndex(all); g.computeVertexNormals(); g.computeBoundingSphere();
  return { geo: g, secs, L };
}
// Height of the body surface on the centre line / at the side, at x along the body
function secAt(secs, x) { let best = secs[0]; for (const s of secs) if (Math.abs(s.x - x) < Math.abs(best.x - x)) best = s; return best; }

// ---- Wheels ----------------------------------------------------------------------------------------
function tireGeo(R, tw, rr) {
  const pr = [[rr, -tw / 2 + 0.01], [R - 0.05, -tw / 2], [R - 0.012, -tw / 2 + 0.03], [R, -tw / 2 + 0.08], [R, tw / 2 - 0.08], [R - 0.012, tw / 2 - 0.03], [R - 0.05, tw / 2], [rr, tw / 2 - 0.01]];
  const g = new THREE.LatheGeometry(pr.map(p => new THREE.Vector2(p[0], p[1])), 40);
  g.rotateZ(-Math.PI / 2); return g;
}
function knobs(R, tw) { // the buggy's tread blocks
  const parts = [], blk = new THREE.BoxGeometry(tw * 0.42, 0.05, 0.075);
  for (let i = 0; i < 26; i++) for (const side of [-1, 1]) {
    const a = (i / 26) * TAU + (side > 0 ? TAU / 52 : 0);
    parts.push(xf(blk, side * tw * 0.24, Math.cos(a) * (R + 0.012), Math.sin(a) * (R + 0.012), a, 0, 0));
  }
  return mergeGeos(parts);
}// Builds one wheel (outer face to +X) into a kit, keyed by material
function wheelKit(style, R, tw) {
  const k = new Kit(), rr = R * (style === 'buggy' ? 0.55 : style === 'classic' ? 0.6 : 0.72), face = tw * 0.32;
  k.add('rubber', tireGeo(R, tw, rr * 0.98));
  if (style === 'buggy') k.add('rubberPlain', knobs(R, tw));
  const rimMat = style === 'sport' ? 'rimDark' : style === 'rally' ? 'rimWhite' : style === 'buggy' ? 'frame' : 'chrome';
  k.add(rimMat, xf(cylX(rr, tw * 0.9, 28), 0, 0, 0));
  k.put('trim', cylX(rr * 0.88, 0.02, 28), face + 0.006, 0, 0);
  if (style !== 'classic') k.put('disc', cylX(rr * 0.78, 0.03, 24), face - 0.06, 0, 0);
  if (style === 'sport' || style === 'rally') k.put('caliper', new THREE.BoxGeometry(0.06, 0.14, 0.2), face - 0.03, rr * 0.55, -rr * 0.25, -0.5, 0, 0);
  if (style === 'sport') {
    for (let i = 0; i < 5; i++) {
      const a = (i / 5) * TAU;
      for (const d of [-0.12, 0.12]) k.put(rimMat, new THREE.BoxGeometry(0.035, rr * 0.86, 0.045), face + 0.015, Math.cos(a + d) * rr * 0.47, Math.sin(a + d) * rr * 0.47, a + d, 0, 0);
    }
    k.put('chrome', cylX(rr * 0.17, 0.05, 16), face + 0.03, 0, 0);
  } else if (style === 'rally') {
    for (let i = 0; i < 8; i++) { const a = (i / 8) * TAU; k.put(rimMat, new THREE.BoxGeometry(0.03, rr * 0.86, 0.06), face + 0.015, Math.cos(a) * rr * 0.47, Math.sin(a) * rr * 0.47, a, 0, 0); }
    k.put('trim', cylX(rr * 0.2, 0.05, 16), face + 0.03, 0, 0);
  } else if (style === 'classic') {
    const cap = new THREE.SphereGeometry(rr * 0.82, 24, 10, 0, TAU, 0, Math.PI * 0.32); cap.rotateZ(-Math.PI / 2);
    k.put('chrome', cap, face - rr * 0.55, 0, 0);
    const ww = new THREE.RingGeometry(rr * 1.05, rr * 1.42, 40); ww.rotateY(Math.PI / 2);
    k.put('white', ww, tw / 2 + 0.003, 0, 0);
  } else {
    for (let i = 0; i < 10; i++) { const a = (i / 10) * TAU; k.put('chrome', cylX(0.018, 0.03, 8), face + 0.02, Math.cos(a) * rr * 0.9, Math.sin(a) * rr * 0.9); }
    k.put('chrome', cylX(rr * 0.28, 0.06, 16), face + 0.03, 0, 0);
  }
  for (let i = 0; i < 5; i++) { const a = (i / 5) * TAU + 0.3; if (style !== 'classic') k.put('chrome', cylX(0.016, 0.03, 8), face + 0.035, Math.cos(a) * rr * 0.27, Math.sin(a) * rr * 0.27); }
  return k;
}

// ---- The four cars -------------------------------------------------------------------------------------
// keys: x from the nose (m), w half width, y0 underside, yb beltline, wr glasshouse half width, yr roof, cr crown
const CAR_SPECS = {
  coral: {
    wheel: { style: 'sport', R: 0.34, tw: 0.27 }, axles: [1.0, 3.72], axleY: 0.34, archR: 0.38, arches: true, track: 0.86, pillars: [[1.72, 1.84], [3.12, 3.3]],
    keys: [
      { x: 0.0, w: 0.72, y0: 0.32, yb: 0.46, wr: 0.66, yr: 0.47, cr: 0 }, { x: 0.12, w: 0.9, y0: 0.24, yb: 0.56, wr: 0.84, yr: 0.57, cr: 0 },
      { x: 0.45, w: 0.99, y0: 0.21, yb: 0.66, wr: 0.9, yr: 0.67, cr: 0.01 }, { x: 1.0, w: 1.03, y0: 0.21, yb: 0.8, wr: 0.9, yr: 0.81, cr: 0.015 },
      { x: 1.55, w: 0.99, y0: 0.21, yb: 0.82, wr: 0.86, yr: 0.84, cr: 0.015 }, { x: 1.75, w: 0.97, y0: 0.21, yb: 0.83, wr: 0.8, yr: 0.93, cr: 0.02 },
      { x: 2.25, w: 0.95, y0: 0.21, yb: 0.84, wr: 0.72, yr: 1.13, cr: 0.03 }, { x: 2.75, w: 0.97, y0: 0.21, yb: 0.85, wr: 0.7, yr: 1.15, cr: 0.03 },
      { x: 3.25, w: 1.04, y0: 0.22, yb: 0.86, wr: 0.72, yr: 1.03, cr: 0.03 }, { x: 3.72, w: 1.08, y0: 0.24, yb: 0.88, wr: 0.86, yr: 0.9, cr: 0.01 },
      { x: 4.2, w: 1.02, y0: 0.28, yb: 0.88, wr: 0.9, yr: 0.89, cr: 0.01 }, { x: 4.42, w: 0.95, y0: 0.34, yb: 0.84, wr: 0.86, yr: 0.85, cr: 0 },
      { x: 4.5, w: 0.8, y0: 0.4, yb: 0.78, wr: 0.74, yr: 0.79, cr: 0 },
    ],
  },
  mare: {
    wheel: { style: 'classic', R: 0.36, tw: 0.24 }, axles: [1.15, 3.95], axleY: 0.36, archR: 0.4, arches: true, track: 0.84,
    keys: [
      { x: 0.0, w: 0.8, y0: 0.34, yb: 0.6, wr: 0.74, yr: 0.61, cr: 0 }, { x: 0.15, w: 0.94, y0: 0.27, yb: 0.72, wr: 0.88, yr: 0.73, cr: 0 },
      { x: 0.5, w: 0.98, y0: 0.25, yb: 0.8, wr: 0.92, yr: 0.81, cr: 0.01 }, { x: 1.2, w: 0.99, y0: 0.25, yb: 0.86, wr: 0.92, yr: 0.87, cr: 0.02 },
      { x: 1.95, w: 0.99, y0: 0.25, yb: 0.86, wr: 0.9, yr: 0.87, cr: 0.02 }, { x: 2.12, w: 0.99, y0: 0.25, yb: 0.86, wr: 0.82, yr: 0.6, cr: 0 },
      { x: 3.3, w: 0.99, y0: 0.25, yb: 0.86, wr: 0.82, yr: 0.6, cr: 0 }, { x: 3.47, w: 0.99, y0: 0.25, yb: 0.87, wr: 0.9, yr: 0.88, cr: 0.01 },
      { x: 4.4, w: 0.99, y0: 0.27, yb: 0.88, wr: 0.92, yr: 0.89, cr: 0.01 }, { x: 4.85, w: 0.96, y0: 0.32, yb: 0.85, wr: 0.9, yr: 0.86, cr: 0 },
      { x: 5.0, w: 0.86, y0: 0.38, yb: 0.79, wr: 0.8, yr: 0.8, cr: 0 },
    ],
  },
  tubarao: {
    wheel: { style: 'rally', R: 0.33, tw: 0.24 }, axles: [0.8, 3.3], axleY: 0.33, archR: 0.38, arches: true, track: 0.82, pillars: [[1.05, 1.17], [2.33, 2.47], [3.45, 4.2]],
    keys: [
      { x: 0.0, w: 0.78, y0: 0.34, yb: 0.56, wr: 0.72, yr: 0.57, cr: 0 }, { x: 0.12, w: 0.9, y0: 0.27, yb: 0.68, wr: 0.84, yr: 0.69, cr: 0 },
      { x: 0.45, w: 0.95, y0: 0.26, yb: 0.8, wr: 0.88, yr: 0.81, cr: 0.01 }, { x: 0.95, w: 0.96, y0: 0.26, yb: 0.88, wr: 0.86, yr: 0.92, cr: 0.02 },
      { x: 1.1, w: 0.96, y0: 0.26, yb: 0.89, wr: 0.84, yr: 1.0, cr: 0.02 }, { x: 1.75, w: 0.96, y0: 0.26, yb: 0.91, wr: 0.78, yr: 1.4, cr: 0.03 },
      { x: 3.4, w: 0.96, y0: 0.26, yb: 0.93, wr: 0.78, yr: 1.42, cr: 0.03 }, { x: 3.85, w: 0.95, y0: 0.28, yb: 0.94, wr: 0.8, yr: 1.34, cr: 0.02 },
      { x: 4.02, w: 0.92, y0: 0.32, yb: 0.94, wr: 0.8, yr: 1.05, cr: 0.01 }, { x: 4.1, w: 0.85, y0: 0.38, yb: 0.9, wr: 0.75, yr: 0.91, cr: 0 },
    ],
  },
  kombi: {
    wheel: { style: 'classic', R: 0.36, tw: 0.22 }, axles: [0.85, 3.4], axleY: 0.36, archR: 0.4, arches: true, track: 0.86, pillars: [[2.2, 2.34], [3.3, 3.42]],
    keys: [
      { x: 0.0, w: 0.72, y0: 0.4, yb: 0.58, wr: 0.66, yr: 0.59, cr: 0 }, { x: 0.12, w: 0.92, y0: 0.3, yb: 0.72, wr: 0.86, yr: 0.73, cr: 0 },
      { x: 0.4, w: 1.0, y0: 0.27, yb: 0.86, wr: 0.92, yr: 0.87, cr: 0.01 }, { x: 0.75, w: 1.02, y0: 0.27, yb: 0.92, wr: 0.92, yr: 1.0, cr: 0.02 },
      { x: 1.0, w: 1.02, y0: 0.27, yb: 0.94, wr: 0.9, yr: 1.55, cr: 0.03 }, { x: 1.3, w: 1.02, y0: 0.27, yb: 0.95, wr: 0.9, yr: 1.9, cr: 0.04 },
      { x: 2.4, w: 1.02, y0: 0.27, yb: 0.95, wr: 0.9, yr: 1.97, cr: 0.05 }, { x: 3.6, w: 1.02, y0: 0.27, yb: 0.95, wr: 0.9, yr: 1.95, cr: 0.05 },
      { x: 4.1, w: 1.0, y0: 0.28, yb: 0.94, wr: 0.88, yr: 1.8, cr: 0.04 }, { x: 4.4, w: 0.96, y0: 0.3, yb: 0.9, wr: 0.82, yr: 1.3, cr: 0.02 },
      { x: 4.5, w: 0.84, y0: 0.36, yb: 0.82, wr: 0.74, yr: 0.83, cr: 0 },
    ],
  },
  picape: {
    wheel: { style: 'rally', R: 0.42, tw: 0.3 }, axles: [1.1, 4.1], axleY: 0.42, archR: 0.47, arches: true, track: 0.88, pillars: [[2.55, 2.7]],
    keys: [
      { x: 0.0, w: 0.8, y0: 0.4, yb: 0.66, wr: 0.74, yr: 0.67, cr: 0 }, { x: 0.15, w: 0.97, y0: 0.32, yb: 0.84, wr: 0.9, yr: 0.85, cr: 0 },
      { x: 0.6, w: 1.03, y0: 0.32, yb: 1.0, wr: 0.94, yr: 1.01, cr: 0.01 }, { x: 1.35, w: 1.04, y0: 0.32, yb: 1.05, wr: 0.92, yr: 1.08, cr: 0.01 },
      { x: 1.75, w: 1.04, y0: 0.32, yb: 1.06, wr: 0.86, yr: 1.62, cr: 0.03 }, { x: 2.1, w: 1.04, y0: 0.32, yb: 1.07, wr: 0.82, yr: 1.8, cr: 0.03 },
      { x: 2.55, w: 1.04, y0: 0.32, yb: 1.07, wr: 0.82, yr: 1.74, cr: 0.03 }, { x: 2.72, w: 1.04, y0: 0.32, yb: 1.06, wr: 0.9, yr: 0.8, cr: 0 },
      { x: 4.9, w: 1.02, y0: 0.34, yb: 1.04, wr: 0.9, yr: 0.8, cr: 0 }, { x: 5.2, w: 0.98, y0: 0.4, yb: 1.0, wr: 0.88, yr: 0.78, cr: 0 },
    ],
  },
  raio: {
    wheel: { style: 'sport', R: 0.31, tw: 0.3 }, axles: [1.0, 3.5], axleY: 0.31, archR: 0.35, arches: true, track: 0.9,
    pillars: [[1.6, 1.76], [3.1, 3.5]],
    keys: [
      { x: 0.0, w: 0.7, y0: 0.2, yb: 0.34, wr: 0.62, yr: 0.35, cr: 0 }, { x: 0.2, w: 0.95, y0: 0.15, yb: 0.46, wr: 0.88, yr: 0.47, cr: 0 },
      { x: 0.7, w: 1.06, y0: 0.14, yb: 0.62, wr: 0.94, yr: 0.63, cr: 0.01 }, { x: 1.3, w: 1.08, y0: 0.14, yb: 0.66, wr: 0.9, yr: 0.69, cr: 0.015 },
      { x: 1.8, w: 1.07, y0: 0.14, yb: 0.7, wr: 0.76, yr: 0.95, cr: 0.02 }, { x: 2.3, w: 1.06, y0: 0.14, yb: 0.72, wr: 0.66, yr: 1.07, cr: 0.03 },
      { x: 2.9, w: 1.08, y0: 0.14, yb: 0.76, wr: 0.7, yr: 0.98, cr: 0.03 }, { x: 3.5, w: 1.14, y0: 0.14, yb: 0.84, wr: 0.82, yr: 0.86, cr: 0.02 },
      { x: 4.1, w: 1.1, y0: 0.18, yb: 0.84, wr: 0.9, yr: 0.84, cr: 0.01 }, { x: 4.5, w: 1.0, y0: 0.26, yb: 0.8, wr: 0.86, yr: 0.8, cr: 0 },
      { x: 4.62, w: 0.84, y0: 0.34, yb: 0.74, wr: 0.72, yr: 0.75, cr: 0 },
    ],
  },
  brisa: {
    wheel: { style: 'buggy', R: 0.44, tw: 0.36 }, axles: [0.55, 2.95], axleY: 0.44, archR: 0, arches: false, track: 1.02,
    keys: [
      { x: 0.0, w: 0.42, y0: 0.46, yb: 0.62, wr: 0.38, yr: 0.63, cr: 0 }, { x: 0.15, w: 0.62, y0: 0.4, yb: 0.78, wr: 0.56, yr: 0.79, cr: 0.01 },
      { x: 0.7, w: 0.72, y0: 0.38, yb: 0.88, wr: 0.64, yr: 0.9, cr: 0.02 }, { x: 1.2, w: 0.76, y0: 0.38, yb: 0.9, wr: 0.66, yr: 0.91, cr: 0.01 },
      { x: 1.36, w: 0.78, y0: 0.38, yb: 0.92, wr: 0.62, yr: 0.55, cr: 0 }, { x: 2.45, w: 0.8, y0: 0.38, yb: 0.92, wr: 0.62, yr: 0.55, cr: 0 },
      { x: 2.6, w: 0.78, y0: 0.4, yb: 0.9, wr: 0.68, yr: 0.91, cr: 0 }, { x: 3.0, w: 0.66, y0: 0.44, yb: 0.8, wr: 0.58, yr: 0.81, cr: 0 },
      { x: 3.1, w: 0.5, y0: 0.5, yb: 0.7, wr: 0.44, yr: 0.71, cr: 0 },
    ],
  },
};
const CAR_IDS = ['brisa', 'coral', 'mare', 'tubarao', 'kombi', 'picape', 'raio']; // same order as CAR_MODELS

function driverKit(k, x, z, opts = {}) {
  const hairMat = opts.hair || 'hairD';
  k.put('suit', new THREE.CapsuleGeometry(0.2, 0.32, 6, 12), x, opts.y + 0.3, z);
  if (opts.helmet) {
    k.put('helmet', new THREE.SphereGeometry(0.15, 20, 14), x, opts.y + 0.7, z);
    k.put('visor', new THREE.SphereGeometry(0.152, 20, 10, -Math.PI * 0.85, Math.PI * 0.7, Math.PI * 0.35, Math.PI * 0.28), x, opts.y + 0.7, z);
    k.put('paint', new THREE.TorusGeometry(0.15, 0.018, 8, 24, Math.PI), x, opts.y + 0.7, z, 0, Math.PI / 2, 0);
  } else {
    k.put('skin', new THREE.SphereGeometry(0.11, 16, 12), x, opts.y + 0.66, z);
    k.put(hairMat, new THREE.SphereGeometry(0.118, 16, 10, 0, TAU, 0, Math.PI * 0.55), x, opts.y + 0.67, z + 0.01);
    if (opts.glasses) k.put('trim', new THREE.BoxGeometry(0.2, 0.04, 0.03), x, opts.y + 0.68, z - 0.1);
  }
  for (const s of [-1, 1]) k.put('suit', tubeAlong([[x + s * 0.2, opts.y + 0.48, z], [x + s * 0.24, opts.y + 0.36, z - 0.22], [x + s * 0.16, opts.y + 0.46, z - 0.42]], 0.05, 4, 8));
}
function steeringKit(k, x, y, z) {
  k.put('trim', new THREE.TorusGeometry(0.17, 0.022, 8, 28), x, y, z, -0.35, 0, 0);
  k.put('trim', cylZ(0.025, 0.3, 8), x, y - 0.06, z + 0.15, -0.35, 0, 0);
}

// Builds a car's template once: the body, every merged part, the wheel parts and a low LOD
const CAR_TEMPLATES = {};
function carTemplate(mi) {
  if (CAR_TEMPLATES[mi]) return CAR_TEMPLATES[mi];
  const id = CAR_IDS[mi], spec = CAR_SPECS[id], body = bodyGeometry(spec, 64), L = body.L, secs = body.secs;
  const zOf = x => x - L / 2, k = new Kit();
  const top = x => secAt(secs, x).yr, belt = x => secAt(secs, x).yb, wAt = x => secAt(secs, x).w;
  const lights = { tail: [], head: [] };
  // Wheel liners: dark half-cylinders inside each arch
  if (spec.arches) for (const ax of spec.axles) k.mirror('trim', new THREE.CylinderGeometry(spec.archR, spec.archR, 0.42, 20, 1, true, -Math.PI / 2, Math.PI), wAt(ax) - 0.26, spec.axleY, zOf(ax), 0, 0, Math.PI / 2);
  if (id === 'coral') {
    k.put('carbon', new THREE.BoxGeometry(1.7, 0.04, 0.35), 0, 0.22, zOf(0.25));                      // splitter
    k.put('trim', rbox(1.2, 0.14, 0.1, 0.03), 0, 0.36, zOf(0.06));                                   // front intake
    k.mirror('trim', rbox(0.26, 0.1, 0.1, 0.03), 0.62, 0.34, zOf(0.12));
    const hy = belt(0.32);
    k.mirror('trim', rbox(0.5, 0.06, 0.26, 0.025), 0.6, hy - 0.005, zOf(0.32), 0.32, -0.2, 0);     // headlight housings
    k.mirror('lens', rbox(0.4, 0.035, 0.07, 0.015), 0.6, hy + 0.025, zOf(0.25), 0.32, -0.2, 0);    // LED strips
    k.mirror('lens', cylZ(0.05, 0.04, 16), 0.52, hy + 0.01, zOf(0.36), 0.32, 0, 0);
    lights.head.push([0.6, hy + 0.03, zOf(0.22)], [-0.6, hy + 0.03, zOf(0.22)]);
    for (let i = 0; i < 4; i++) k.mirror('trim', rbox(0.3, 0.02, 0.05, 0.01), 0.26, belt(1.2) + 0.005, zOf(1.05 + i * 0.09), 0, 0.12, 0); // hood vents
    k.mirror('carbon', rbox(0.06, 0.07, 2.3, 0.02), 1.0, 0.25, zOf(2.36));                             // side skirts
    k.mirror('trim', rbox(0.08, 0.2, 0.55, 0.03), 1.0, 0.52, zOf(3.15));                            // side intakes
    k.mirror('carbon', rbox(0.04, 0.05, 0.12, 0.015), 1.06, 0.9, zOf(1.88));                         // mirror stalk
    k.mirror('paint', rbox(0.08, 0.1, 0.18, 0.04), 1.12, 0.95, zOf(1.9));                             // mirror
    k.put('tail', rbox(1.7, 0.07, 0.04, 0.02), 0, 0.74, zOf(4.47));                                  // full-width tail bar
    k.mirror('tail', rbox(0.3, 0.12, 0.05, 0.02), 0.64, 0.73, zOf(4.46));
    lights.tail.push([0.64, 0.73, zOf(4.5)], [-0.64, 0.73, zOf(4.5)], [0, 0.74, zOf(4.5)]);
    k.put('carbon', new THREE.BoxGeometry(1.5, 0.16, 0.3), 0, 0.33, zOf(4.4));                        // diffuser
    for (let i = -3; i <= 3; i++) k.put('carbon', new THREE.BoxGeometry(0.02, 0.14, 0.32), i * 0.2, 0.32, zOf(4.42));
    for (const x of [-0.32, -0.2, 0.2, 0.32]) k.put('chrome', cylZ(0.045, 0.14, 16), x, 0.36, zOf(4.47));
    k.put('carbon', new THREE.BoxGeometry(1.86, 0.035, 0.32), 0, 1.16, zOf(4.22), -0.08, 0, 0);       // wing
    k.mirror('carbon', new THREE.BoxGeometry(0.02, 0.18, 0.36), 0.93, 1.13, zOf(4.22));
    k.mirror('carbon', new THREE.BoxGeometry(0.04, 0.28, 0.08), 0.5, 1.0, zOf(4.2), 0.2, 0, 0);
    k.put('plate', new THREE.PlaneGeometry(0.42, 0.14), 0, 0.5, zOf(4.5) + 0.005);
    driverKit(k, -0.38, zOf(2.9), { y: 0.16, helmet: true });
    steeringKit(k, -0.38, 0.8, zOf(2.45));
    k.mirror('interior', rbox(0.48, 0.7, 0.18, 0.06), 0.38, 0.6, zOf(3.15), -0.25, 0, 0);
  } else if (id === 'mare') {
    k.put('chrome', new THREE.CapsuleGeometry(0.07, 1.8, 6, 16), 0, 0.38, zOf(0.04), 0, 0, Math.PI / 2);   // bumpers
    k.put('chrome', new THREE.CapsuleGeometry(0.07, 1.8, 6, 16), 0, 0.42, zOf(4.98), 0, 0, Math.PI / 2);
    for (let i = 0; i < 5; i++) k.put('chrome', new THREE.BoxGeometry(0.9, 0.02, 0.03), 0, 0.5 + i * 0.04, zOf(0.06));  // grille
    k.put('trim', new THREE.BoxGeometry(0.92, 0.2, 0.02), 0, 0.58, zOf(0.075));
    for (const x of [0.52, 0.76]) {                                                                       // quad headlights
      k.mirror('chrome', cylZ(0.09, 0.05, 20), x, 0.62, zOf(0.12)); k.mirror('lens', cylZ(0.07, 0.06, 20), x, 0.62, zOf(0.1));
      lights.head.push([x, 0.62, zOf(0.08)], [-x, 0.62, zOf(0.08)]);
    }
    const fin = new THREE.Shape(); fin.moveTo(0, 0); fin.lineTo(1.25, 0); fin.lineTo(1.3, 0.22); fin.quadraticCurveTo(0.6, 0.12, 0, 0.02); fin.closePath();
    const finG = new THREE.ExtrudeGeometry(fin, { depth: 0.05, bevelEnabled: true, bevelSize: 0.015, bevelThickness: 0.015, bevelSegments: 2 });
    finG.rotateY(-Math.PI / 2); finG.translate(0, 0, 0);
    k.mirror('paint', finG, 0.93, 0.86, zOf(3.7));
    for (const x of [0.66, 0.86]) { k.mirror('chrome', cylZ(0.085, 0.05, 20), x, 0.72, zOf(4.97)); k.mirror('tail', cylZ(0.065, 0.06, 20), x, 0.72, zOf(4.99)); lights.tail.push([x, 0.72, zOf(5.02)], [-x, 0.72, zOf(5.02)]); }
    k.mirror('chrome', new THREE.BoxGeometry(0.02, 0.02, 4.4), 0.99, 0.66, zOf(2.5));                // side trim
    k.put('plate', new THREE.PlaneGeometry(0.42, 0.14), 0, 0.56, zOf(5.0) + 0.01);
    // Windscreen in a chrome frame, the cabin, two people
    const wsZ = zOf(2.1);
    k.put('glassClear', new THREE.PlaneGeometry(1.5, 0.36), 0, 1.04, wsZ, -0.5, 0, 0);
    k.put('chrome', tubeAlong([[-0.76, 0.86, wsZ + 0.05], [-0.76, 1.2, wsZ - 0.1], [0.76, 1.2, wsZ - 0.1], [0.76, 0.86, wsZ + 0.05]], 0.018, 3, 8));
    k.put('leather', rbox(1.5, 0.22, 0.4, 0.05), 0, 0.82, zOf(2.18));                               // dashboard
    k.mirror('leather', rbox(0.6, 0.5, 0.16, 0.08), 0.38, 0.78, zOf(2.95), -0.15, 0, 0);            // seat backs
    k.put('leather', rbox(1.5, 0.42, 0.18, 0.08), 0, 0.74, zOf(3.35), -0.15, 0, 0);                  // rear bench
    steeringKit(k, -0.38, 0.92, zOf(2.38));
    driverKit(k, -0.38, zOf(2.8), { y: 0.33, glasses: true });
    driverKit(k, 0.38, zOf(2.8), { y: 0.32, hair: 'hairB' });
    const scarf = new THREE.PlaneGeometry(0.12, 0.5, 1, 4); scarf.translate(0, -0.25, 0);
    k.put('scarf', scarf, 0.46, 1.0, zOf(2.92), 1.2, 0.3, 0.2);
  } else if (id === 'tubarao') {
    k.put('trim', rbox(1.84, 0.22, 0.14, 0.05), 0, 0.42, zOf(0.06));                                 // bumpers
    k.put('trim', rbox(1.8, 0.24, 0.14, 0.05), 0, 0.46, zOf(4.04));
    k.put('trim', rbox(1.0, 0.16, 0.04, 0.02), 0, 0.64, zOf(0.13));                                  // grille
    k.mirror('lens', rbox(0.34, 0.16, 0.06, 0.03), 0.6, 0.68, zOf(0.17));
    lights.head.push([0.6, 0.68, zOf(0.12)], [-0.6, 0.68, zOf(0.12)]);
    for (const x of [-0.45, -0.15, 0.15, 0.45]) { k.put('trim', cylZ(0.085, 0.1, 18), x, 0.52, zOf(-0.02)); k.put('lens', cylZ(0.07, 0.04, 18), x, 0.52, zOf(-0.08)); lights.head.push([x, 0.52, zOf(-0.1)]); }
    k.mirror('tail', rbox(0.14, 0.34, 0.05, 0.02), 0.82, 0.95, zOf(4.05));
    lights.tail.push([0.82, 0.95, zOf(4.09)], [-0.82, 0.95, zOf(4.09)]);
    k.put('paint', rbox(1.6, 0.05, 0.36, 0.02), 0, 1.47, zOf(3.92), 0.12, 0, 0);                      // roof spoiler
    k.mirror('paint', new THREE.BoxGeometry(0.03, 0.12, 0.3), 0.78, 1.42, zOf(3.92));
    k.put('trim', rbox(0.44, 0.1, 0.34, 0.04), 0, 1.47, zOf(2.0));                                   // roof scoop
    for (const ax of spec.axles) k.mirror('trim', new THREE.TorusGeometry(spec.archR + 0.02, 0.05, 8, 20, Math.PI), 0.95, spec.axleY, zOf(ax), 0, Math.PI / 2, 0); // flares
    for (const ax of spec.axles) k.mirror('mudflap', new THREE.BoxGeometry(0.3, 0.3, 0.02), 0.78, 0.2, zOf(ax) + 0.42);
    k.mirror('trim', rbox(0.06, 0.1, 0.16, 0.03), 1.0, 1.0, zOf(1.15));                              // mirrors
    k.put('chrome', cylZ(0.055, 0.2, 16), 0.55, 0.32, zOf(4.08));
    k.put('plate', new THREE.PlaneGeometry(0.42, 0.14), 0, 0.62, zOf(4.12));
    k.put('trim', tubeAlong([[0.4, 1.42, zOf(3.0)], [0.38, 1.9, zOf(3.2)]], 0.006, 2, 4));          // antenna
    driverKit(k, -0.38, zOf(2.45), { y: 0.3, helmet: true });
    steeringKit(k, -0.38, 0.95, zOf(1.95));
    k.mirror('interior', rbox(0.48, 0.7, 0.18, 0.06), 0.38, 0.72, zOf(2.7), -0.2, 0, 0);
  } else if (id === 'kombi') {
    const board = (mat, x, z, len, rz) => { const g = new THREE.SphereGeometry(0.5, 20, 12); k.put(mat, g, x, 2.16, z, 0, 0, rz, 0.4, 0.07, len); };
    k.put('white', rbox(1.84, 0.05, 2.6, 0.02), 0, 1.99, zOf(2.5));                                    // white roof
    k.put('white', rbox(1.0, 0.07, 0.14, 0.03), 0, 0.64, zOf(0.0));                                    // front apron
    for (const x of [-0.7, 0.7]) k.put('chrome', cylZ(0.14, 0.05, 22), x, 0.7, zOf(0.1));                // round headlights
    for (const x of [-0.7, 0.7]) { k.put('lens', cylZ(0.11, 0.06, 20), x, 0.7, zOf(0.06)); lights.head.push([x, 0.7, zOf(0.04)]); }
    k.put('white', new THREE.BoxGeometry(0.06, 0.5, 0.03), 0, 0.82, zOf(0.12), 0, 0, 0.0);              // the V on the nose
    k.put('white', new THREE.BoxGeometry(0.06, 0.34, 0.03), -0.14, 0.78, zOf(0.12), 0, 0, 0.45);
    k.put('white', new THREE.BoxGeometry(0.06, 0.34, 0.03), 0.14, 0.78, zOf(0.12), 0, 0, -0.45);
    k.put('chrome', new THREE.CapsuleGeometry(0.06, 1.6, 6, 14), 0, 0.42, zOf(-0.02), 0, 0, Math.PI / 2); // bumpers
    k.put('chrome', new THREE.CapsuleGeometry(0.06, 1.6, 6, 14), 0, 0.46, zOf(4.5), 0, 0, Math.PI / 2);
    k.put('white', new THREE.BoxGeometry(1.9, 0.22, 0.02), 0, 0.82, zOf(1.0) - 0.0, 0, 0, 0);           // lower dash band hint
    k.mirror('white', rbox(0.02, 0.18, 4.1, 0.01), 1.025, 0.78, zOf(2.3));                              // two-tone waist stripe
    k.mirror('tail', rbox(0.1, 0.34, 0.05, 0.02), 0.88, 1.0, zOf(4.5)); lights.tail.push([0.88, 1.0, zOf(4.55)], [-0.88, 1.0, zOf(4.55)]);
    k.mirror('chrome', rbox(0.1, 0.05, 0.06, 0.02), 1.06, 1.18, zOf(1.1));                              // mirrors
    k.put('plate', new THREE.PlaneGeometry(0.42, 0.14), 0, 0.62, zOf(4.5) + 0.02);
    for (const z of [1.7, 3.1]) k.put('chrome', tubeAlong([[-0.9, 2.0, zOf(z)], [0.9, 2.0, zOf(z)]], 0.02, 3, 6)); // roof rack
    for (const x of [-0.35, 0.35]) k.put('chrome', tubeAlong([[x, 2.0, zOf(1.5)], [x, 2.0, zOf(3.3)]], 0.016, 3, 6));
    board('boardA', -0.38, zOf(2.4), 2.6, 0.06); board('boardB', 0.0, zOf(2.5), 2.5, 0.0); board('boardC', 0.38, zOf(2.4), 2.7, -0.06);
    k.put('chrome', cylZ(0.04, 0.3, 10), 0.55, 0.38, zOf(4.5));                                          // exhaust tip
    driverKit(k, -0.38, zOf(1.9), { y: 0.36, glasses: true });
    steeringKit(k, -0.38, 1.08, zOf(1.45));
    k.put('interior', rbox(1.7, 0.5, 0.2, 0.06), 0, 0.82, zOf(3.7), -0.1, 0, 0);                         // rear bench
  } else if (id === 'picape') {
    k.put('chrome', rbox(1.9, 0.16, 0.14, 0.05), 0, 0.5, zOf(0.04));                                    // bumpers
    k.put('chrome', rbox(1.9, 0.16, 0.14, 0.05), 0, 0.5, zOf(5.16));
    k.put('trim', rbox(1.1, 0.3, 0.05, 0.02), 0, 0.82, zOf(0.12));                                      // grille
    for (let i = 0; i < 4; i++) k.put('chrome', new THREE.BoxGeometry(1.0, 0.02, 0.02), 0, 0.72 + i * 0.07, zOf(0.15));
    k.mirror('lens', rbox(0.34, 0.18, 0.06, 0.03), 0.72, 0.86, zOf(0.1)); lights.head.push([0.72, 0.86, zOf(0.06)], [-0.72, 0.86, zOf(0.06)]);
    k.mirror('amber', rbox(0.16, 0.08, 0.05, 0.02), 0.88, 0.7, zOf(0.1));
    k.put('trim', rbox(1.0, 0.1, 0.5, 0.04), 0, 1.07, zOf(0.7), 0.08, 0, 0);                              // hood scoop
    for (const ax of spec.axles) k.mirror('trim', new THREE.TorusGeometry(spec.archR + 0.02, 0.05, 8, 20, Math.PI), 1.03, spec.axleY, zOf(ax), 0, Math.PI / 2, 0); // flares
    k.put('trim', new THREE.BoxGeometry(1.8, 0.04, 0.1), 0, 1.86, zOf(2.1));                              // roof light bar housing
    for (let i = 0; i < 5; i++) { k.put('lens', cylZ(0.04, 0.04, 12), -0.6 + i * 0.3, 1.86, zOf(2.1) - 0.05); }
    lights.head.push([-0.6, 1.86, zOf(2.0)], [0.6, 1.86, zOf(2.0)]);
    k.mirror('trim', rbox(0.06, 0.12, 0.2, 0.03), 1.07, 1.22, zOf(1.8));                                // mirrors
    k.put('interior', rbox(1.9, 0.04, 2.2, 0.01), 0, 0.5, zOf(3.85));                                    // bed floor
    k.put('interior', rbox(1.9, 0.5, 0.06, 0.02), 0, 0.78, zOf(2.8));                                    // bulkhead
    k.mirror('tail', rbox(0.12, 0.3, 0.05, 0.02), 0.9, 0.98, zOf(5.2)); lights.tail.push([0.9, 0.98, zOf(5.22)], [-0.9, 0.98, zOf(5.22)]);
    k.put('plate', new THREE.PlaneGeometry(0.42, 0.14), 0, 0.66, zOf(5.2) + 0.015);
    k.put('trim', tubeAlong([[-0.95, 1.09, zOf(2.9)], [-0.95, 1.5, zOf(2.95)], [0.95, 1.5, zOf(2.95)], [0.95, 1.09, zOf(2.9)]], 0.03, 4, 8)); // bed roll bar
    k.put('cargo', rbox(0.7, 0.4, 0.5, 0.05), 0.4, 0.74, zOf(3.5));                                         // cooler
    k.put('white', rbox(0.72, 0.05, 0.52, 0.02), 0.4, 0.96, zOf(3.5));
    k.put('boardB', new THREE.SphereGeometry(0.5, 20, 12), -0.5, 0.64, zOf(4.0), 0.0, 0.0, 0.0, 0.4, 0.08, 1.9);
    k.put('boardA', new THREE.SphereGeometry(0.5, 20, 12), -0.05, 0.64, zOf(4.0), 0.0, 0.0, 0.0, 0.4, 0.08, 1.7);
    k.put('chrome', cylZ(0.05, 0.2, 14), 0.5, 0.36, zOf(5.2));
    driverKit(k, -0.4, zOf(2.1), { y: 0.5, helmet: false, glasses: true });
    steeringKit(k, -0.4, 1.22, zOf(1.7));
    k.mirror('interior', rbox(0.5, 0.7, 0.16, 0.06), 0.38, 1.0, zOf(2.5), -0.15, 0, 0);
  } else if (id === 'raio') {
    k.put('carbon', new THREE.BoxGeometry(2.0, 0.04, 0.5), 0, 0.14, zOf(0.3));                           // splitter
    k.put('trim', rbox(1.0, 0.1, 0.1, 0.03), 0, 0.28, zOf(0.06));                                          // intake
    k.mirror('lens', rbox(0.5, 0.035, 0.1, 0.015), 0.5, 0.44, zOf(0.18), 0.2, -0.2, 0);                 // slit headlights
    lights.head.push([0.5, 0.45, zOf(0.12)], [-0.5, 0.45, zOf(0.12)]);
    k.mirror('carbon', rbox(0.06, 0.06, 2.2, 0.02), 1.04, 0.16, zOf(2.2));                                // side skirts
    k.mirror('trim', rbox(0.1, 0.22, 0.7, 0.04), 1.06, 0.58, zOf(3.0));                                   // side intakes
    k.mirror('carbon', rbox(0.04, 0.04, 0.12, 0.015), 0.9, 0.72, zOf(1.8));
    k.mirror('paint', rbox(0.08, 0.07, 0.16, 0.03), 1.0, 0.76, zOf(1.85));                               // mirrors
    for (let i = 0; i < 5; i++) k.put('trim', rbox(0.5, 0.02, 0.05, 0.01), 0, 0.88 + i * 0.002, zOf(3.7 + i * 0.1)); // engine slats
    k.put('tail', rbox(1.8, 0.05, 0.04, 0.02), 0, 0.76, zOf(4.6));                                       // tail bar
    k.mirror('tail', rbox(0.34, 0.1, 0.05, 0.02), 0.6, 0.74, zOf(4.59));
    lights.tail.push([0.6, 0.76, zOf(4.64)], [-0.6, 0.76, zOf(4.64)], [0, 0.76, zOf(4.64)]);
    k.put('carbon', new THREE.BoxGeometry(1.6, 0.16, 0.3), 0, 0.3, zOf(4.5));                              // diffuser
    for (let i = -3; i <= 3; i++) k.put('carbon', new THREE.BoxGeometry(0.02, 0.14, 0.32), i * 0.22, 0.3, zOf(4.52));
    for (const x of [-0.3, 0.3]) k.put('chrome', cylZ(0.06, 0.16, 18), x, 0.42, zOf(4.58));
    k.put('carbon', new THREE.BoxGeometry(2.1, 0.04, 0.44), 0, 1.12, zOf(4.4), -0.1, 0, 0);               // big wing
    k.mirror('carbon', new THREE.BoxGeometry(0.03, 0.26, 0.48), 1.05, 1.08, zOf(4.4));
    k.mirror('carbon', new THREE.BoxGeometry(0.05, 0.3, 0.1), 0.5, 0.98, zOf(4.35), 0.15, 0, 0);
    k.put('gold', new THREE.BoxGeometry(2.0, 0.015, 0.05), 0, 1.15, zOf(4.58));                           // wing accent
    k.put('plate', new THREE.PlaneGeometry(0.42, 0.14), 0, 0.5, zOf(4.62) + 0.01);
    driverKit(k, -0.36, zOf(2.7), { y: 0.0, helmet: true });
    steeringKit(k, -0.36, 0.68, zOf(2.2));
    k.mirror('interior', rbox(0.46, 0.5, 0.16, 0.05), 0.36, 0.5, zOf(2.9), -0.3, 0, 0);
  } else if (id === 'brisa') {
    const cz = zOf;
    // Roll cage and frame
    const cage = [
      [[-0.62, 0.9, cz(2.5)], [-0.58, 1.55, cz(2.45)], [-0.4, 1.75, cz(2.4)], [0.4, 1.75, cz(2.4)], [0.58, 1.55, cz(2.45)], [0.62, 0.9, cz(2.5)]],
      [[-0.66, 0.92, cz(1.25)], [-0.55, 1.5, cz(1.6)], [-0.42, 1.72, cz(1.85)]], [[0.66, 0.92, cz(1.25)], [0.55, 1.5, cz(1.6)], [0.42, 1.72, cz(1.85)]],
      [[-0.42, 1.72, cz(1.85)], [-0.4, 1.75, cz(2.4)]], [[0.42, 1.72, cz(1.85)], [0.4, 1.75, cz(2.4)]],
      [[-0.4, 1.75, cz(2.4)], [0.58, 1.1, cz(2.48)]],
      [[-0.58, 1.5, cz(2.46)], [-0.5, 0.95, cz(3.4)]], [[0.58, 1.5, cz(2.46)], [0.5, 0.95, cz(3.4)]],
      [[-0.5, 0.95, cz(3.4)], [0.5, 0.95, cz(3.4)]],
      [[-0.55, 0.55, cz(-0.05)], [0, 0.6, cz(-0.12)], [0.55, 0.55, cz(-0.05)]],
    ];
    for (const c of cage) k.add('frame', tubeAlong(c, 0.038, 6, 10));
    for (const ax of spec.axles) for (const s of [-1, 1]) for (const dy of [-0.08, 0.1]) k.add('frame', tubeAlong([[s * 0.6, 0.5 + dy, cz(ax) - 0.15], [s * 0.88, 0.44 + dy * 0.5, cz(ax)], [s * 0.6, 0.5 + dy, cz(ax) + 0.15]], 0.025, 3, 6));
    // Engine, exhausts, spare wheel
    k.put('engine', rbox(0.62, 0.36, 0.5, 0.05), 0, 0.72, cz(3.3));
    for (let i = 0; i < 6; i++) k.put('engine', new THREE.BoxGeometry(0.64, 0.02, 0.04), 0, 0.62 + i * 0.05, cz(3.06));
    k.put('chrome', cyl(0.12, 0.12, 0.12, 20), 0, 0.98, cz(3.2));
    for (const s of [-1, 1]) k.add('chrome', tubeAlong([[s * 0.2, 0.62, cz(3.5)], [s * 0.26, 0.6, cz(3.62)], [s * 0.3, 0.8, cz(3.7)], [s * 0.3, 0.98, cz(3.66)]], 0.04, 5, 10));
    const spare = tireGeo(0.34, 0.26, 0.2); spare.rotateZ(Math.PI / 2); const spareK = knobs(0.34, 0.26); spareK.rotateZ(Math.PI / 2);
    k.put('rubber', spare, 0, 1.2, cz(3.15)); k.put('rubberPlain', spareK, 0, 1.2, cz(3.15)); k.put('frame', cyl(0.2, 0.2, 0.2, 20), 0, 1.2, cz(3.15));
    k.put('trim', rbox(0.9, 0.12, 0.12, 0.03), 0, 1.82, cz(2.0));                                    // light bar
    for (let i = 0; i < 4; i++) { k.put('lens', cylZ(0.04, 0.04, 14), -0.33 + i * 0.22, 1.82, cz(1.93)); }
    lights.head.push([-0.33, 1.82, cz(1.9)], [0.33, 1.82, cz(1.9)]);
    k.mirror('lens', cylZ(0.07, 0.05, 18), 0.32, 0.66, cz(0.04)); k.mirror('chrome', cylZ(0.085, 0.04, 18), 0.32, 0.66, cz(0.06));
    lights.head.push([0.32, 0.66, cz(0)], [-0.32, 0.66, cz(0)]);
    k.mirror('tail', cylZ(0.055, 0.05, 16), 0.5, 0.72, cz(3.12)); lights.tail.push([0.5, 0.72, cz(3.16)], [-0.5, 0.72, cz(3.16)]);
    // Seats, driver, flag
    k.mirror('interior', rbox(0.46, 0.75, 0.16, 0.07), 0.34, 0.85, cz(2.3), -0.2, 0, 0);
    k.mirror('interior', rbox(0.46, 0.12, 0.5, 0.05), 0.34, 0.5, cz(2.05));
    driverKit(k, -0.34, cz(2.12), { y: 0.42, helmet: true });
    steeringKit(k, -0.34, 1.02, cz(1.65));
    k.put('frame', tubeAlong([[0.55, 1.5, cz(2.48)], [0.6, 2.6, cz(2.6)]], 0.008, 2, 4));
    const flag = new THREE.BufferGeometry(); flag.setAttribute('position', new THREE.Float32BufferAttribute([0, 0, 0, 0, -0.2, 0, 0, -0.1, 0.32], 3)); flag.setAttribute('uv', new THREE.Float32BufferAttribute([0, 0, 0, 1, 1, 0.5], 2)); flag.computeVertexNormals();
    k.put('flag', flag, 0.6, 2.6, cz(2.6));
    k.put('plate', new THREE.PlaneGeometry(0.3, 0.1), 0, 0.5, cz(3.12) + 0.06);
  }
  // Exhaust points (for flames) and wheel contact points (for smoke), in car space
  const ex = { coral: [[-0.26, 0.36, zOf(4.55)], [0.26, 0.36, zOf(4.55)]], mare: [[-0.3, 0.3, zOf(5.0)], [0.3, 0.3, zOf(5.0)]], tubarao: [[0.55, 0.32, zOf(4.18)]], brisa: [[-0.3, 0.98, zOf(3.66)], [0.3, 0.98, zOf(3.66)]], kombi: [[0.4, 0.3, zOf(4.5)]], picape: [[-0.5, 0.3, zOf(5.2)], [0.5, 0.3, zOf(5.2)]], raio: [[-0.3, 0.42, zOf(4.62)], [0.3, 0.42, zOf(4.62)]] }[id];
  const wheels = [];
  spec.axles.forEach((ax, ai) => { for (const s of [-1, 1]) wheels.push({ x: s * spec.track, y: spec.wheel.R, z: zOf(ax), front: ai === 0, side: s }); });
  // Low detail: a coarse body and plain wheels
  const low = bodyGeometry(spec, 16).geo;
  const lowK = new Kit(); for (const w of wheels) lowK.put('rubber', cylX(spec.wheel.R, spec.wheel.tw, 12), w.x, w.y, w.z);
  const tpl = {
    id, spec, L, body: body.geo, parts: k.merged(), wheel: wheelKit(spec.wheel.style, spec.wheel.R, spec.wheel.tw).merged(),
    wheels, exhaust: ex, lights, low, lowParts: lowK.merged(), width: spec.track * 2 + spec.wheel.tw,
  };
  return (CAR_TEMPLATES[mi] = tpl);
}

// Paint: a clear-coated metallic, or the rally livery
function paintMat(mi, color) {
  const o = { color: 0xffffff, map: bodyTex(CAR_IDS[mi], color), normalMap: TEX.flake, normalScale: new THREE.Vector2(0.18, 0.18), metalness: 0.3, roughness: 0.32, clearcoat: 1, clearcoatRoughness: 0.03, envMapIntensity: 0.9 };
  if (CAR_IDS[mi] === 'tubarao') { o.metalness = 0.2; o.roughness = 0.4; }
  if (CAR_IDS[mi] === 'brisa') { o.metalness = 0.1; o.roughness = 0.3; }
  if (CAR_IDS[mi] === 'mare') { o.metalness = 0.4; o.roughness = 0.22; }
  if (CAR_IDS[mi] === 'kombi') { o.metalness = 0.15; o.roughness = 0.34; }
  if (CAR_IDS[mi] === 'picape') { o.metalness = 0.25; o.roughness = 0.42; }
  if (CAR_IDS[mi] === 'raio') { o.metalness = 0.7; o.roughness = 0.18; }
  return new THREE.MeshPhysicalMaterial(o);
}
const PLATES = ['BRS 01', 'SOL 21', 'MAR 68', 'TBR 27', 'ONDA 72', 'CAI 4X4', 'RAIO X1'];
function matFor(key, inst) {
  if (key === 'paint') return inst.paint;
  if (key === 'tail') return inst.tail;
  if (key === 'lens') return inst.head;
  if (key === 'plate') return inst.plate;
  return MAT[key];
}
// One car in the world (or the garage): meshes, wheels, lights. lod: rivals switch to the low model far away
function createCar(mi, color, lod) {
  const T = carTemplate(mi);
  const inst = {
    mi, T, paint: paintMat(mi, color),
    tail: new THREE.MeshStandardMaterial({ color: 0x5a0606, emissive: 0xff1a10, emissiveIntensity: 0.5, roughness: 0.2 }),
    head: new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: 0xfff2d8, emissiveIntensity: 0.3, roughness: 0.05 }),
    plate: new THREE.MeshStandardMaterial({ map: plateTex(PLATES[mi]), roughness: 0.5 }),
  };
  const hi = new THREE.Group();
  const body = new THREE.Mesh(T.body, [inst.paint, MAT.glass, MAT.trim, CAR_IDS[mi] === 'mare' ? MAT.leather : MAT.interior]);
  body.castShadow = true; hi.add(body);
  for (const [key, geo] of T.parts) { const m = new THREE.Mesh(geo, matFor(key, inst)); m.castShadow = key !== 'glassClear'; hi.add(m); }
  inst.wheels = T.wheels.map(w => {
    const pivot = new THREE.Group(), spin = new THREE.Group(), inner = new THREE.Group();
    pivot.position.set(w.x, w.y, w.z); pivot.add(spin); spin.add(inner);
    const fixed = new THREE.Group(); pivot.add(fixed);
    if (w.side < 0) inner.rotation.y = fixed.rotation.y = Math.PI;
    for (const [key, geo] of T.wheel) { const m = new THREE.Mesh(geo, MAT[key] || inst.paint); m.castShadow = true; (key === 'caliper' ? fixed : inner).add(m); }
    hi.add(pivot);
    return { pivot, spin, front: w.front };
  });
  const shadow = new THREE.Mesh(new THREE.PlaneGeometry(T.width * 1.3, T.L * 1.2), new THREE.MeshBasicMaterial({ map: TEX.blob, transparent: true, depthWrite: false, opacity: 0.7, polygonOffset: true, polygonOffsetFactor: -4 }));
  shadow.rotation.x = -Math.PI / 2; shadow.position.y = 0.03; shadow.renderOrder = 1;
  const root = new THREE.Group();
  if (lod) {
    const lo = new THREE.Group();
    lo.add(new THREE.Mesh(T.low, [inst.paint, MAT.glass, MAT.trim, MAT.interior]));
    for (const [key, geo] of T.lowParts) lo.add(new THREE.Mesh(geo, MAT[key]));
    const l = new THREE.LOD(); l.addLevel(hi, 0); l.addLevel(lo, 70); root.add(l); inst.lod = l;
  } else root.add(hi);
  root.add(shadow);
  inst.root = root; inst.hi = hi; inst.shadow = shadow;
  return inst;
}
function setCarColor(inst, color) {
  if (inst.colorNow === color) return; inst.colorNow = color;
  inst.paint.map = bodyTex(CAR_IDS[inst.mi], color); inst.paint.needsUpdate = true;
}// Every frame: wheel spin and steering, lights
function animateCar(inst, speedMS, steer, dt, brake, night) {
  const R = inst.T.spec.wheel.R;
  for (const w of inst.wheels) { w.spin.rotation.x -= (speedMS / R) * dt; if (w.front) w.pivot.rotation.y = -steer * 0.38; }
  inst.tail.emissiveIntensity = 0.35 + night * 1.6 + (brake ? 3.5 : 0);
  inst.head.emissiveIntensity = 0.3 + night * 4;
}

// ---- Props ------------------------------------------------------------------------------------------
// Each builder fills a kit in metres, base on the ground, front facing +Z (towards the road)
const PROP_BUILD = {
  palm(k, v) {
    const R = makeRng(11 + v * 13), h = 7.2 + v * 0.9, lean = [1.6, -1.4, 0.6][v];
    const pts = []; for (let i = 0; i <= 16; i++) { const t = i / 16; pts.push(new V3(lean * t * t, h * t, lean * 0.3 * t * t)); }
    k.add('trunk', taperTube(pts, t => lerp(0.24, 0.13, t), 9, false));
    const top = pts[16];
    for (let f = 0; f < 11; f++) {
      const a = (f / 11) * TAU + R() * 0.3, len = 3.2 + R() * 1.1, up = 0.35 + R() * 0.35;
      const g = bentStrip(len, 1.0, 10, t => t * len * up - t * t * len * (0.55 + R() * 0.25));
      k.put('leaf', g, top.x, top.y, top.z, 0, a, (R() - 0.5) * 0.3);
    }
    for (let i = 0; i < 4; i++) { const a = (i / 4) * TAU; k.put('coco', new THREE.SphereGeometry(0.15, 10, 8), top.x + Math.cos(a) * 0.2, top.y - 0.2, top.z + Math.sin(a) * 0.2); }
  },
  umb(k, v) {
    const cols = [['#ff5a4e', '#ffffff'], ['#17c0c6', '#ffffff'], ['#ffc928', '#ff7a2e']][v];
    MAT['umb' + v] = MAT['umb' + v] || new THREE.MeshStandardMaterial({ map: stripeTex(cols[0], cols[1], 12), side: THREE.DoubleSide, roughness: 0.7 });
    k.put('paintWhite', cyl(0.03, 0.03, 2.4, 8), 0, 1.2, 0, 0.08, 0, 0);
    k.put('umb' + v, new THREE.ConeGeometry(1.4, 0.5, 24, 1, true), 0.1, 2.35, 0);
    k.put('paintWhite', new THREE.SphereGeometry(0.06, 8, 6), 0.1, 2.62, 0);
    MAT['towel' + v] = MAT['towel' + v] || new THREE.MeshStandardMaterial({ color: cols[0], roughness: 0.9 });
    k.put('towel' + v, new THREE.BoxGeometry(0.8, 0.02, 1.7), -0.9, 0.01, 0.3);
    k.put('paintWhite', new THREE.BoxGeometry(0.6, 0.06, 1.2), 1.0, 0.32, 0.2); k.put('paintWhite', new THREE.BoxGeometry(0.6, 0.06, 0.6), 1.0, 0.55, -0.55, 0.9, 0, 0);
    for (const x of [0.75, 1.25]) for (const z of [-0.3, 0.7]) k.put('metal', cyl(0.02, 0.02, 0.32, 6), x, 0.16, z);
  },
  kiosk(k) {
    k.put('woodD', new THREE.BoxGeometry(4.2, 0.2, 3.2), 0, 0.1, 0);
    for (const x of [-1.9, 1.9]) for (const z of [-1.4, 1.4]) k.put('woodD', cyl(0.08, 0.1, 2.8, 8), x, 1.5, z);
    k.put('wood', new THREE.BoxGeometry(3.8, 2.4, 0.15), 0, 1.4, -1.3);
    k.put('wood', new THREE.BoxGeometry(3.8, 1.0, 0.5), 0, 0.7, 1.1); k.put('woodL', new THREE.BoxGeometry(4.0, 0.08, 0.7), 0, 1.24, 1.1);
    const roof = new THREE.ConeGeometry(3.5, 1.7, 4, 1); roof.rotateY(Math.PI / 4); k.put('thatch', roof, 0, 3.7, 0, 0, 0, 0, 1.05, 1, 0.85);
    k.put('sign', new THREE.PlaneGeometry(2.2, 0.55), 0, 3.15, 1.62, -0.25, 0, 0);
    for (let i = 0; i < 6; i++) { MAT.cocoG = MAT.cocoG || new THREE.MeshStandardMaterial({ color: 0x4caf50, roughness: 0.6 }); k.put('cocoG', new THREE.SphereGeometry(0.14, 10, 8), -1.2 + i * 0.48, 1.42, 1.1); }
    for (const x of [-1.2, 0, 1.2]) { k.put('pole', cyl(0.04, 0.04, 0.75, 6), x, 0.38, 1.9); k.put('paintRed', cyl(0.2, 0.2, 0.06, 12), x, 0.78, 1.9); }
  },
  lifeguard(k) {
    for (const x of [-0.9, 0.9]) for (const z of [-0.7, 0.7]) k.put('paintWhite', cyl(0.07, 0.09, 2.6, 8), x * 0.85, 1.3, z * 0.85, z * -0.06, 0, x * 0.06);
    k.put('paintWhite', new THREE.BoxGeometry(2.4, 0.12, 2.0), 0, 2.6, 0);
    k.put('paintRed', new THREE.BoxGeometry(1.7, 1.3, 1.5), 0, 3.3, -0.1); k.put('dark', new THREE.BoxGeometry(1.3, 0.5, 0.02), 0, 3.5, 0.66);
    k.put('paintWhite', new THREE.BoxGeometry(2.0, 0.1, 1.9), 0, 4.0, -0.1, 0.1, 0, 0);
    for (const x of [-0.25, 0.25]) k.put('paintWhite', cyl(0.035, 0.035, 2.9, 6), x, 1.3, 1.5, -0.45, 0, 0);
    for (let i = 0; i < 7; i++) { const y = 0.3 + i * 0.36; k.put('paintWhite', new THREE.BoxGeometry(0.5, 0.04, 0.06), 0, y, 1.5 - (y - 1.3) * 0.483); }
    k.put('pole', cyl(0.03, 0.03, 1.4, 6), 0.8, 4.6, -0.6);
    const fl = new THREE.PlaneGeometry(0.7, 0.45); fl.translate(0.35, 0, 0); k.put('paintYellow', fl, 0.8, 5.1, -0.6);
  },
  hut(k, v) {
    const c = HUT_COLS[v];
    MAT['hut' + v] = MAT['hut' + v] || new THREE.MeshStandardMaterial({ map: hutTex(c[0], c[1]), roughness: 0.85 });
    MAT['roof' + v] = MAT['roof' + v] || new THREE.MeshStandardMaterial({ color: c[1], roughness: 0.7, side: THREE.DoubleSide });
    k.put('hut' + v, new THREE.BoxGeometry(5, 3, 4), 0, 1.5, 0);
    const s = new THREE.Shape(); s.moveTo(-2.8, 0); s.lineTo(2.8, 0); s.lineTo(0, 1.9); s.closePath();
    const roof = new THREE.ExtrudeGeometry(s, { depth: 4.6, bevelEnabled: false }); roof.translate(0, 0, -2.3);
    k.put('roof' + v, roof, 0, 3.0, 0);
    k.put('woodD', new THREE.BoxGeometry(1.4, 0.15, 0.6), 0, 0.08, 2.3);
  },
  bld(k, v) {
    const floors = 7 + ((v * 3) % 5), h = floors * 3.2, col = BUILDING_COLS[v];
    if (!MAT['bld' + v]) {
      const [day, glow] = facadeTex(col, makeRng(100 + v), floors);
      MAT['bld' + v] = new THREE.MeshStandardMaterial({ map: day, emissiveMap: glow, emissive: 0xffffff, emissiveIntensity: 0, roughness: 0.75 });
      MAT.night.push(MAT['bld' + v]);
    }
    k.put('bld' + v, new THREE.BoxGeometry(16, h, 12), 0, h / 2, 0);
    k.put('paintWhite', new THREE.BoxGeometry(16.4, 0.6, 12.4), 0, h + 0.3, 0);
    k.put('metal', cyl(1.1, 1.1, 1.6, 12), -4, h + 1.4, -2); k.put('metal', new THREE.BoxGeometry(1.2, 0.8, 1.2), 3, h + 1, 1);
    MAT.awning = MAT.awning || new THREE.MeshStandardMaterial({ map: stripeTex('#ff7a5c', '#ffffff', 16), roughness: 0.8 });
    k.put('awning', new THREE.BoxGeometry(16.2, 0.2, 2), 0, 3.4, 6.8, 0.25, 0, 0);
  },
  lamp(k) {
    k.put('pole', cyl(0.07, 0.11, 8, 10), 0, 4, 0);
    k.add('pole', tubeAlong([[0, 7.9, 0], [0, 8.5, 0.5], [0, 8.4, 1.8]], 0.06, 6, 8));
    k.put('lampHead', rbox(0.4, 0.16, 0.9, 0.06), 0, 8.32, 2.0);
    k.put('bulb', new THREE.BoxGeometry(0.3, 0.02, 0.7), 0, 8.23, 2.0);
    k.put('pole', cyl(0.18, 0.2, 0.5, 10), 0, 0.25, 0);
  },
  lighthouse(k) {
    MAT.ltStripe = MAT.ltStripe || new THREE.MeshStandardMaterial({ map: bandTex('#d32f2f', '#f5f5f5', 8), roughness: 0.6 });
    k.add('rockD', jitter(new THREE.IcosahedronGeometry(1, 1), 0.35, makeRng(5), 6, 3, 6));
    k.put('ltStripe', cyl(1.3, 1.9, 17, 24), 0, 10, 0);
    k.put('dark', cyl(2.2, 2.2, 0.3, 24), 0, 18.6, 0);
    k.put('pole', new THREE.TorusGeometry(2.1, 0.04, 6, 32), 0, 19.4, 0, Math.PI / 2, 0, 0);
    k.put('lightGlass', cyl(1.05, 1.05, 1.6, 16), 0, 19.6, 0);
    k.put('paintRed', new THREE.SphereGeometry(1.2, 16, 8, 0, TAU, 0, Math.PI / 2), 0, 20.4, 0);
  },
  rock(k, v) { k.add(v === 2 ? 'rockSea' : v ? 'rockD' : 'rock', jitter(new THREE.IcosahedronGeometry(1, 1), 0.45, makeRng(5 + v * 7), 2.4, 1.6, 2.1)); },
  cliff(k, v) {
    k.add('rockD', jitter(new THREE.DodecahedronGeometry(1, 1), 0.4, makeRng(41 + v), 9, 11, 8));
    k.add('rock', jitter(new THREE.DodecahedronGeometry(1, 1), 0.4, makeRng(57 + v), 6, 8, 6).translate(4, 0, 3));
  },
  sail(k, v) {
    const hull = new THREE.SphereGeometry(1, 16, 8, 0, TAU, Math.PI / 2, Math.PI / 2);
    k.put('paintWhite', hull, 0, 0.35, 0, 0, 0, 0, 1.0, 0.7, 3.2);
    k.put('woodL', new THREE.CircleGeometry(1, 16), 0, 0.36, 0, -Math.PI / 2, 0, 0, 0.95, 3.1, 1);
    k.put('pole', cyl(0.06, 0.06, 9, 6), 0, 4.8, -0.3);
    const tri = (a, b, c) => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([...a, ...b, ...c], 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute([0, 0, 1, 0, 0, 1], 2)); g.computeVertexNormals(); return g; };
    k.add('sail', tri([0.02, 9, -0.3], [0.02, 0.9, -0.3], [0.02, 0.9, 2.6]));
    MAT['jib' + v] = MAT['jib' + v] || new THREE.MeshStandardMaterial({ color: v ? 0x26c6da : 0xff7043, side: THREE.DoubleSide, roughness: 0.7 });
    k.add('jib' + v, tri([0.02, 8, -0.4], [0.02, 0.8, -0.4], [0.02, 0.8, -3.0]));
  },
  boat(k, v) {
    const hull = new THREE.SphereGeometry(1, 16, 8, 0, TAU, Math.PI / 2, Math.PI / 2);
    MAT['boat' + v] = MAT['boat' + v] || new THREE.MeshStandardMaterial({ color: v ? 0xe53935 : 0x1e88e5, roughness: 0.6 });
    k.put('boat' + v, hull, 0, 0.62, 0, 0, 0, 0, 1.15, 0.62, 3.2);
    k.put(v ? 'paintWhite' : 'paintYellow', new THREE.TorusGeometry(1, 0.06, 6, 24), 0, 0.5, 0, Math.PI / 2, 0, 0, 1.1, 3.05, 1);
    k.put('woodL', new THREE.CircleGeometry(1, 16), 0, 0.62, 0, -Math.PI / 2, 0, 0, 1.1, 3.1, 1);
    k.put('woodD', cyl(0.05, 0.05, 3, 6), 0, 2.1, -0.4); k.put('sail', cyl(0.12, 0.12, 2.2, 8), 0, 1.6, 0.2, Math.PI / 2, 0, 0);
  },
  net(k) {
    for (const x of [-4.2, 4.2]) k.put('paintWhite', cyl(0.06, 0.06, 2.6, 8), x, 1.3, 0);
    k.put('net', new THREE.PlaneGeometry(8.2, 1.0), 0, 2.0, 0); k.put('paintWhite', new THREE.BoxGeometry(8.2, 0.08, 0.04), 0, 2.5, 0);
  },
  rack(k) {
    k.put('woodD', new THREE.BoxGeometry(2.6, 0.12, 0.3), 0, 1.1, 0); for (const x of [-1.2, 1.2]) k.put('woodD', new THREE.BoxGeometry(0.12, 1.1, 0.3), x, 0.55, 0);
    ['#ff7043', '#29b6f6', '#ffee58', '#66bb6a'].forEach((c, i) => {
      MAT['board' + i] = MAT['board' + i] || new THREE.MeshStandardMaterial({ color: c, roughness: 0.35 });
      k.put('board' + i, new THREE.SphereGeometry(1, 14, 10), -0.9 + i * 0.6, 1.15, 0.12, 0.12, 0, 0, 0.27, 1.1, 0.05);
    });
  },
  chev(k, v) { for (const x of [-0.9, 0.9]) k.put('pole', cyl(0.05, 0.05, 1.6, 6), x, 0.8, 0); k.put(v ? 'chevR' : 'chevL', new THREE.PlaneGeometry(2.4, 1.0), 0, 1.65, 0.06); k.put('trim', new THREE.BoxGeometry(2.45, 1.05, 0.08), 0, 1.65, 0); },
  bill(k, v) {
    for (const x of [-2.6, 2.6]) k.put('pole', cyl(0.12, 0.14, 3, 8), x, 1.5, 0);
    k.put('paintWhite', new THREE.BoxGeometry(7.4, 4.0, 0.2), 0, 5, 0); k.put(['billA', 'billB', 'billC'][v], new THREE.PlaneGeometry(7.1, 3.7), 0, 5, 0.11);
  },
  grass(k) { for (let i = 0; i < 3; i++) k.put('grass', new THREE.PlaneGeometry(2.2, 1.4), 0, 0.68, 0, 0, (i / 3) * Math.PI, 0); },
  fence(k) {
    for (let i = 0; i < 4; i++) k.put('woodD', cyl(0.06, 0.07, 1.1, 6), -3 + i * 2, 0.55, 0);
    for (let i = 0; i < 3; i++) k.add('rope', tubeAlong([[-3 + i * 2, 0.95, 0], [-2 + i * 2, 0.75, 0], [-1 + i * 2, 0.95, 0]], 0.025, 4, 5));
  },
  buoy(k) { k.put('paintRed', new THREE.ConeGeometry(0.45, 1.1, 12), 0, 0.55, 0); k.put('paintWhite', cyl(0.36, 0.42, 0.25, 12), 0, 0.45, 0); },
};
// Prop kinds: builder, variant, light points ([x, y, z] in model space) and whether they float
const PROP_KINDS = {
  palmA: ['palm', 0], palmB: ['palm', 1], palmC: ['palm', 2], umbA: ['umb', 0], umbB: ['umb', 1], umbC: ['umb', 2],
  kiosk: ['kiosk', 0, [[-1.6, 2.7, 1.5], [1.6, 2.7, 1.5]]], lifeguard: ['lifeguard', 0],
  hut0: ['hut', 0, [[0, 2.2, 2.05]]], hut1: ['hut', 1, [[0, 2.2, 2.05]]], hut2: ['hut', 2, [[0, 2.2, 2.05]]], hut3: ['hut', 3, [[0, 2.2, 2.05]]],
  bld0: ['bld', 0], bld1: ['bld', 1], bld2: ['bld', 2], bld3: ['bld', 3], bld4: ['bld', 4],
  lamp: ['lamp', 0, [[0, 8.15, 2.0]]], lighthouse: ['lighthouse', 0, [[0, 19.6, 0]]], rockA: ['rock', 0], rockB: ['rock', 1], rockSea: ['rock', 2, null, true],
  cliffA: ['cliff', 0], cliffB: ['cliff', 1], sailA: ['sail', 0, null, true], sailB: ['sail', 1, null, true], boatA: ['boat', 0], boatB: ['boat', 1],
  net: ['net', 0], rack: ['rack', 0], chevL: ['chev', 0], chevR: ['chev', 1], billA: ['bill', 0], billB: ['bill', 1], billC: ['bill', 2],
  grass: ['grass', 0], fence: ['fence', 0], buoy: ['buoy', 0, null, true],
};
const PROP_CACHE = {};
function propGeos(kind) {
  if (PROP_CACHE[kind]) return PROP_CACHE[kind];
  const [b, v] = PROP_KINDS[kind], k = new Kit(); PROP_BUILD[b](k, v);
  return (PROP_CACHE[kind] = k.merged());
}
