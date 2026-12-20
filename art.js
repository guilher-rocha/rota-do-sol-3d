'use strict';
// PROTOTYPE - NOT FOR PRODUCTION
// Rota do Sol: the art. Every figure is drawn here in code, once, onto offscreen canvases:
// four car models (rear view, five turn frames each), the beach props and the sky pieces.

// ---- Small helpers shared by every script ---------------------------------------------
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
const lerp = (a, b, t) => a + (b - a) * t;
function hex2rgb(c) {
  if (Array.isArray(c)) return c;
  if (c[0] === '#') {
    let h = c.slice(1);
    if (h.length === 3) h = h[0] + h[0] + h[1] + h[1] + h[2] + h[2];
    const n = parseInt(h, 16);
    return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
  }
  const m = c.match(/[\d.]+/g);
  return [+m[0], +m[1], +m[2]];
}
const rgbStr = (c, a) => (a === undefined ? `rgb(${c[0] | 0},${c[1] | 0},${c[2] | 0})` : `rgba(${c[0] | 0},${c[1] | 0},${c[2] | 0},${a})`);
const mixRgb = (A, B, t) => [A[0] + (B[0] - A[0]) * t, A[1] + (B[1] - A[1]) * t, A[2] + (B[2] - A[2]) * t];
const mixHex = (a, b, t) => rgbStr(mixRgb(hex2rgb(a), hex2rgb(b), t));
const shade = (c, k) => (k < 0 ? mixHex(c, '#000000', -k) : mixHex(c, '#ffffff', k));
function makeRng(s) {
  return function () {
    s = (s + 0x6D2B79F5) | 0;
    let t = Math.imul(s ^ (s >>> 15), s | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
function mk(w, h) { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; }
function rr(g, x, y, w, h, r) {
  r = Math.max(0, Math.min(r, w / 2, h / 2));
  g.beginPath(); g.moveTo(x + r, y);
  g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r);
  g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath();
}
function fillRR(g, x, y, w, h, r, c) { g.fillStyle = c; rr(g, x, y, w, h, r); g.fill(); }
function poly(g, pts, c) {
  g.beginPath(); g.moveTo(pts[0][0], pts[0][1]);
  for (let i = 1; i < pts.length; i++) g.lineTo(pts[i][0], pts[i][1]);
  g.closePath(); if (c) { g.fillStyle = c; g.fill(); }
}
function circ(g, x, y, r, c) { g.beginPath(); g.arc(x, y, r, 0, Math.PI * 2); g.fillStyle = c; g.fill(); }
function ell(g, x, y, rx, ry, c) { g.beginPath(); g.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2); g.fillStyle = c; g.fill(); }
function vgrad(g, y0, y1, stops) { const gr = g.createLinearGradient(0, y0, 0, y1); for (const s of stops) gr.addColorStop(s[0], s[1]); return gr; }
function line(g, x1, y1, x2, y2, c, w) { g.strokeStyle = c; g.lineWidth = w; g.beginPath(); g.moveTo(x1, y1); g.lineTo(x2, y2); g.stroke(); }
function label(g, s, x, y, size, c, font = 'Arial') {
  g.fillStyle = c; g.font = `bold ${size}px ${font}`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(s, x, y);
}

// ---- Cars: rear view on a 400x260 canvas; t in [-1, 1] is how far the car is turned ---------
const CW = 400, CH = 260;
const CAR_FRAMES = [-1, -0.5, 0, 0.5, 1];

function carShadow(g) { ell(g, 200, 248, 184, 14, 'rgba(0,0,0,0.38)'); }
function tire(g, x, y, w, h, knobby) {
  fillRR(g, x, y, w, h, 10, '#17171a');
  g.fillStyle = '#2c2c31';
  for (let yy = y + 6; yy < y + h - 5; yy += 9) g.fillRect(x + 5, yy, w - 10, 3);
  if (knobby) {
    g.fillStyle = '#17171a';
    for (let yy = y + 4; yy < y + h - 8; yy += 12) { g.fillRect(x - 6, yy, 7, 7); g.fillRect(x + w - 1, yy + 6, 7, 7); }
  }
}
function sidePanel(g, t, xL, xR, yTop, yBot, col) {
  const sw = Math.abs(t) * 28; if (sw < 1) return;
  const side = t < 0 ? 1 : -1, xe = side > 0 ? xR : xL;
  poly(g, [[xe, yTop], [xe + side * sw, yTop + 8], [xe + side * sw, yBot - 4], [xe, yBot]], shade(col, -0.42));
  line(g, xe + side * sw * 0.5, yTop + 12, xe + side * sw * 0.5, yBot - 8, shade(col, -0.2), 2);
}
function glass(g, pts) {
  const ys = pts.map(p => p[1]), y0 = Math.min(...ys), y1 = Math.max(...ys);
  poly(g, pts); g.fillStyle = vgrad(g, y0, y1, [[0, '#4f7290'], [1, '#0f1923']]); g.fill();
  g.save(); poly(g, pts); g.clip();
  g.fillStyle = 'rgba(255,255,255,0.16)';
  const xs = pts.map(p => p[0]), x0 = Math.min(...xs);
  poly(g, [[x0 + 20, y1], [x0 + 60, y1], [x0 + 110, y0], [x0 + 70, y0]]); g.fill();
  g.restore();
}
function plate(g, x, y, txt) {
  fillRR(g, x, y, 64, 22, 3, '#f4f2ea');
  g.strokeStyle = '#2a3a5a'; g.lineWidth = 2; rr(g, x, y, 64, 22, 3); g.stroke();
  g.fillStyle = '#2a64c8'; g.fillRect(x + 2, y + 2, 60, 4);
  label(g, txt, x + 32, y + 14, 12, '#1b2a4a');
}
function bodyGrad(g, col, y0, y1) { return vgrad(g, y0, y1, [[0, shade(col, 0.32)], [0.45, col], [1, shade(col, -0.42)]]); }

function drawGT(g, col, t) {
  const s = t * 14;
  carShadow(g);
  tire(g, 46, 184, 54, 62); tire(g, 300, 184, 54, 62);
  sidePanel(g, t, 40, 360, 140, 212, col);
  g.fillStyle = bodyGrad(g, col, 112, 216);
  g.beginPath(); g.moveTo(40, 204); g.lineTo(40, 156); g.quadraticCurveTo(42, 126, 72, 118); g.lineTo(328, 118);
  g.quadraticCurveTo(358, 126, 360, 156); g.lineTo(360, 204); g.quadraticCurveTo(360, 216, 346, 216); g.lineTo(54, 216);
  g.quadraticCurveTo(40, 216, 40, 204); g.fill();
  poly(g, [[104 + s, 120], [296 + s, 120], [266 + s, 70], [134 + s, 70]], shade(col, -0.12));
  glass(g, [[116 + s, 118], [284 + s, 118], [258 + s, 78], [142 + s, 78]]);
  line(g, 64, 128, 336, 128, shade(col, 0.5), 2);
  fillRR(g, 126, 98, 9, 24, 2, '#1b1b1f'); fillRR(g, 265, 98, 9, 24, 2, '#1b1b1f');
  fillRR(g, 52 + s * 0.4, 88, 296, 13, 5, shade(col, -0.28));
  g.fillStyle = shade(col, 0.4); g.fillRect(58 + s * 0.4, 89, 284, 3);
  fillRR(g, 60, 134, 280, 18, 7, '#3a0606'); fillRR(g, 64, 137, 272, 12, 5, '#e3201b'); fillRR(g, 70, 138, 260, 4, 2, '#ff8a80');
  circ(g, 200, 143, 8, '#2b0505'); circ(g, 200, 143, 5, '#ffd25a');
  fillRR(g, 82, 190, 236, 26, 8, '#18181c');
  g.fillStyle = '#2c2c32'; for (let x = 100; x < 310; x += 22) g.fillRect(x, 192, 4, 22);
  for (const ex of [112, 136, 264, 288]) { circ(g, ex, 205, 8, '#9a9ea6'); circ(g, ex, 205, 5, '#141416'); }
  plate(g, 168, 158, 'SOL 21');
}

function drawBuggy(g, col, t) {
  const s = t * 12;
  carShadow(g);
  tire(g, 24, 146, 80, 100, true); tire(g, 296, 146, 80, 100, true);
  g.lineCap = 'round'; line(g, 100, 214, 300, 214, '#2a2a2e', 10);
  sidePanel(g, t, 92, 308, 150, 206, col);
  fillRR(g, 134 + s, 112, 70, 36, 12, '#24384d');
  circ(g, 169 + s, 96, 27, '#f5f5f5');
  g.strokeStyle = col; g.lineWidth = 8; g.beginPath(); g.arc(169 + s, 96, 22, -Math.PI * 0.95, -Math.PI * 0.05); g.stroke();
  fillRR(g, 222 + s, 104, 46, 44, 8, '#3a3a40');
  g.fillStyle = bodyGrad(g, col, 138, 210);
  g.beginPath(); g.moveTo(92, 200); g.lineTo(92, 166); g.quadraticCurveTo(96, 142, 122, 140); g.lineTo(278, 140);
  g.quadraticCurveTo(304, 142, 308, 166); g.lineTo(308, 200); g.quadraticCurveTo(308, 210, 296, 210); g.lineTo(104, 210);
  g.quadraticCurveTo(92, 210, 92, 200); g.fill();
  g.lineJoin = 'round';
  g.strokeStyle = '#26262b'; g.lineWidth = 12;
  g.beginPath(); g.moveTo(116, 146); g.lineTo(130 + s, 60); g.lineTo(270 + s, 60); g.lineTo(284, 146); g.stroke();
  g.lineWidth = 8; g.beginPath(); g.moveTo(130 + s, 62); g.lineTo(284, 144); g.stroke();
  g.strokeStyle = '#6a6a74'; g.lineWidth = 3;
  g.beginPath(); g.moveTo(113, 144); g.lineTo(127 + s, 57); g.lineTo(267 + s, 57); g.stroke();
  fillRR(g, 148 + s, 44, 104, 14, 5, '#1a1a1d');
  for (let i = 0; i < 4; i++) circ(g, 162 + s + i * 25, 51, 4.5, '#d9d9d9');
  line(g, 268 + s, 60, 278 + s, 8, '#888', 2);
  poly(g, [[278 + s, 8], [304 + s, 15], [278 + s, 22]], '#ff7a1a');
  circ(g, 200, 180, 30, '#17171a'); circ(g, 200, 180, 21, '#2b2b30'); circ(g, 200, 180, 11, '#b8bcc4'); circ(g, 200, 180, 4, '#555');
  for (const x of [116, 284]) { circ(g, x, 172, 12, '#3a0606'); circ(g, x, 172, 9, '#e3201b'); circ(g, x - 3, 169, 3, '#ff9a90'); }
  circ(g, 252, 207, 7, '#9a9ea6'); circ(g, 252, 207, 4, '#141416');
}

function drawClassic(g, col, t) {
  const s = t * 10;
  carShadow(g);
  tire(g, 40, 184, 54, 62); tire(g, 306, 184, 54, 62);
  g.fillStyle = '#e8e4da'; g.fillRect(45, 198, 44, 5); g.fillRect(311, 198, 44, 5);
  sidePanel(g, t, 30, 370, 132, 210, col);
  poly(g, [[118 + s, 120], [282 + s, 120], [272 + s, 84], [128 + s, 84]]);
  g.fillStyle = 'rgba(150,200,230,0.55)'; g.fill();
  g.strokeStyle = '#dfe3e8'; g.lineWidth = 4; g.stroke();
  circ(g, 162 + s, 102, 22, '#3b2a20');
  circ(g, 240 + s, 104, 21, '#e9c46a');
  poly(g, [[224 + s, 110], [256 + s, 110], [296 + s * 1.6, 124], [258 + s, 122]], '#ff6fa8');
  fillRR(g, 126 + s, 112, 66, 38, 12, '#7a2424'); fillRR(g, 208 + s, 112, 66, 38, 12, '#7a2424');
  g.fillStyle = bodyGrad(g, col, 116, 214);
  g.beginPath(); g.moveTo(30, 200); g.lineTo(30, 152); g.lineTo(42, 116); g.quadraticCurveTo(54, 136, 80, 138);
  g.lineTo(320, 138); g.quadraticCurveTo(346, 136, 358, 116); g.lineTo(370, 152); g.lineTo(370, 200);
  g.quadraticCurveTo(370, 214, 356, 214); g.lineTo(44, 214); g.quadraticCurveTo(30, 214, 30, 200); g.fill();
  line(g, 46, 150, 354, 150, '#eef0f2', 3);
  g.strokeStyle = shade(col, -0.25); g.lineWidth = 2; g.beginPath(); g.moveTo(110, 156); g.quadraticCurveTo(200, 150, 290, 156); g.stroke();
  for (const [x, y] of [[56, 166], [86, 166], [314, 166], [344, 166]]) { circ(g, x, y, 13, '#d9dde3'); circ(g, x, y, 10, '#c4161c'); circ(g, x - 3, y - 3, 3, '#ff9a90'); }
  plate(g, 168, 160, 'MAR 68');
  g.fillStyle = vgrad(g, 188, 212, [[0, '#ffffff'], [0.5, '#b9bec6'], [1, '#7d828a']]); rr(g, 22, 188, 356, 22, 9); g.fill();
  for (const x of [130, 270]) { circ(g, x, 214, 6, '#9a9ea6'); circ(g, x, 214, 3.5, '#141416'); }
}

function drawRally(g, col, t) {
  const s = t * 12;
  carShadow(g);
  tire(g, 58, 178, 48, 68); tire(g, 294, 178, 48, 68);
  sidePanel(g, t, 52, 348, 104, 208, col);
  g.fillStyle = bodyGrad(g, col, 100, 214);
  g.beginPath(); g.moveTo(52, 204); g.lineTo(52, 130); g.lineTo(72, 102); g.lineTo(328, 102); g.lineTo(348, 130);
  g.lineTo(348, 204); g.quadraticCurveTo(348, 214, 336, 214); g.lineTo(64, 214); g.quadraticCurveTo(52, 214, 52, 204); g.fill();
  poly(g, [[86 + s, 106], [314 + s, 106], [294 + s, 44], [106 + s, 44]], shade(col, -0.1));
  glass(g, [[98 + s, 104], [302 + s, 104], [286 + s, 54], [114 + s, 54]]);
  line(g, 200 + s, 102, 148 + s, 72, '#111', 3);
  fillRR(g, 94 + s, 34, 212, 12, 4, shade(col, -0.32));
  fillRR(g, 178 + s, 24, 44, 12, 4, '#222');
  g.fillStyle = '#f5f5f5'; g.fillRect(178, 106, 10, 108); g.fillRect(212, 106, 10, 108);
  g.fillRect(178 + s, 34, 10, 12); g.fillRect(212 + s, 34, 10, 12);
  for (const x of [56, 320]) { fillRR(g, x, 118, 24, 50, 6, '#3a0606'); fillRR(g, x + 3, 121, 18, 44, 4, '#e3201b'); fillRR(g, x + 6, 123, 5, 38, 2, '#ff8a80'); }
  circ(g, 270, 158, 18, '#f5f5f5'); label(g, '27', 270, 159, 20, '#111');
  fillRR(g, 46, 190, 308, 22, 7, '#2b2b30');
  plate(g, 140, 162, 'TBR 27');
  fillRR(g, 120, 198, 14, 10, 3, '#e3201b');
  circ(g, 300, 207, 10, '#9a9ea6'); circ(g, 300, 207, 6, '#141416');
  for (const x of [54, 290]) { fillRR(g, x, 208, 56, 36, 4, '#c81d25'); g.fillStyle = '#fff'; g.fillRect(x + 10, 222, 36, 5); }
}

// top: share of the base top speed · accel, handling, sand (1 = full sand penalty), rainGrip, weight
const CAR_MODELS = [
  { id: 'brisa', name: 'Brisa', kind: 'Buggy de praia', desc: 'Leve e valente: quase não perde velocidade na areia.',
    top: 0.88, accel: 1.2, handling: 1.04, sand: 0.22, rainGrip: 1.0, weight: 0.8, pitch: 1.3, draw: drawBuggy,
    lights: [[0.29, 0.66], [0.71, 0.66]], exhaust: [[0.63, 0.8]] },
  { id: 'coral', name: 'Coral GT', kind: 'Esportivo', desc: 'O mais rápido nas retas. Pede mão firme nas curvas.',
    top: 1.0, accel: 0.94, handling: 0.93, sand: 1.0, rainGrip: 0.9, weight: 1.0, pitch: 0.95, draw: drawGT,
    lights: [[0.22, 0.55], [0.78, 0.55]], exhaust: [[0.3, 0.79], [0.7, 0.79]] },
  { id: 'mare', name: 'Maré 68', kind: 'Conversível clássico', desc: 'Pesado e elegante: empurra quem encosta.',
    top: 0.95, accel: 0.98, handling: 0.9, sand: 0.8, rainGrip: 0.95, weight: 1.35, pitch: 0.72, draw: drawClassic,
    lights: [[0.14, 0.64], [0.215, 0.64], [0.785, 0.64], [0.86, 0.64]], exhaust: [[0.33, 0.82], [0.67, 0.82]] },
  { id: 'tubarao', name: 'Tubarão R', kind: 'Hatch de rali', desc: 'Gruda no asfalto, até debaixo de chuva.',
    top: 0.93, accel: 1.08, handling: 1.12, sand: 0.6, rainGrip: 1.2, weight: 1.0, pitch: 1.12, draw: drawRally,
    lights: [[0.17, 0.55], [0.83, 0.55]], exhaust: [[0.75, 0.8]] },
  { id: 'kombi', name: 'Onda 72', kind: 'Kombi surfista', desc: 'Lenta, enorme e simpática: ninguém a tira da frente.',
    top: 0.84, accel: 0.9, handling: 1.0, sand: 0.55, rainGrip: 1.0, weight: 1.55, pitch: 0.62, draw: drawClassic,
    lights: [[0.14, 0.64], [0.86, 0.64]], exhaust: [[0.7, 0.82]] },
  { id: 'picape', name: 'Caiçara 4x4', kind: 'Picape de praia', desc: 'Anda na areia como se fosse asfalto e aguenta chuva.',
    top: 0.92, accel: 1.0, handling: 0.98, sand: 0.28, rainGrip: 1.1, weight: 1.3, pitch: 0.78, draw: drawRally,
    lights: [[0.17, 0.55], [0.83, 0.55]], exhaust: [[0.75, 0.8]] },
  { id: 'raio', name: 'Raio X', kind: 'Supercarro', desc: 'O mais veloz da garagem. Exige coragem e mão firme.',
    top: 1.07, accel: 1.1, handling: 0.9, sand: 1.2, rainGrip: 0.8, weight: 0.9, pitch: 1.4, draw: drawGT,
    lights: [[0.22, 0.55], [0.78, 0.55]], exhaust: [[0.3, 0.79], [0.7, 0.79]] },
];
const CAR_COLORS = [
  { name: 'Coral', c: '#ff5a4e' }, { name: 'Turquesa', c: '#17c0c6' }, { name: 'Amarelo Sol', c: '#ffc928' },
  { name: 'Azul Mar', c: '#2f6cf0' }, { name: 'Verde Coqueiro', c: '#33a852' }, { name: 'Roxo Poente', c: '#8b4ef0' },
  { name: 'Branco Areia', c: '#efe9dc' },
];
const carCache = new Map();
function carSprite(mi, color, fi) {
  const key = mi + color + fi;
  let c = carCache.get(key);
  if (!c) { c = mk(CW, CH); CAR_MODELS[mi].draw(c.getContext('2d'), color, CAR_FRAMES[fi]); carCache.set(key, c); }
  return c;
}
const carFrame = turn => clamp(Math.round((clamp(turn, -1, 1) + 1) * 2), 0, 4);

// ---- Props: drawn bottom-centre on their canvas; w is the width in world units ----------------
function qb(a, b, c, u) { return (1 - u) * (1 - u) * a + 2 * (1 - u) * u * b + u * u * c; }
function qd(a, b, c, u) { return 2 * (1 - u) * (b - a) + 2 * u * (c - b); }

function frond(g, x, y, a, len) {
  const ex = x + Math.cos(a) * len, ey = y + Math.sin(a) * len * 0.7 + len * 0.3;
  const mx = x + Math.cos(a) * len * 0.5, my = y + Math.sin(a) * len * 0.5 - 22;
  const cols = ['#1f6b2c', '#2e8a3a', '#3fa548'];
  g.lineCap = 'round';
  for (let i = 1; i <= 16; i++) {
    const u = i / 17, px = qb(x, mx, ex, u), py = qb(y, my, ey, u);
    const dx = qd(x, mx, ex, u), dy = qd(y, my, ey, u), L = Math.hypot(dx, dy) || 1;
    const nx = -dy / L, ny = dx / L;
    const ll = 34 * Math.sin(Math.PI * Math.min(1, u * 1.1)) * (1 - u * 0.35) + 7;
    for (const sg of [-1, 1]) {
      g.strokeStyle = cols[(i + (sg > 0 ? 1 : 0)) % 3]; g.lineWidth = 5;
      g.beginPath(); g.moveTo(px, py);
      g.lineTo(px + (nx * sg + dx / L * 0.5) * ll, py + (ny * sg + dy / L * 0.5) * ll + ll * 0.35); g.stroke();
    }
  }
  g.strokeStyle = '#1a5a24'; g.lineWidth = 4;
  g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo(mx, my, ex, ey); g.stroke();
}
function drawPalm(g, R, lean) {
  const bx = 240, by = 636, tx = 240 + lean, ty = 190, cx = 240 - lean * 0.25, cy = 430;
  const pts = [];
  for (let i = 0; i <= 26; i++) { const u = i / 26; pts.push([qb(bx, cx, tx, u), qb(by, cy, ty, u), lerp(18, 9, u)]); }
  g.beginPath();
  pts.forEach((p, i) => (i ? g.lineTo(p[0] - p[2], p[1]) : g.moveTo(p[0] - p[2], p[1])));
  for (let i = pts.length - 1; i >= 0; i--) g.lineTo(pts[i][0] + pts[i][2], pts[i][1]);
  g.closePath(); g.fillStyle = '#8b6a46'; g.fill();
  g.strokeStyle = '#5e4630'; g.lineWidth = 2.5;
  for (let i = 1; i < pts.length; i++) {
    const p = pts[i]; g.beginPath(); g.moveTo(p[0] - p[2], p[1]); g.quadraticCurveTo(p[0], p[1] + 6, p[0] + p[2], p[1]); g.stroke();
  }
  const n = 9;
  for (let k = 0; k < n; k++) {
    const a = -Math.PI / 2 + (k / (n - 1) - 0.5) * Math.PI * 1.7 + (R() - 0.5) * 0.2;
    frond(g, tx, ty, a, 130 + R() * 45);
  }
  circ(g, tx - 10, ty + 14, 10, '#6b4a22'); circ(g, tx + 9, ty + 16, 10, '#5a3d1c'); circ(g, tx, ty + 25, 9, '#7a5528');
}
function drawUmbrella(g, cols) {
  ell(g, 130, 270, 105, 9, 'rgba(0,0,0,0.18)');
  g.fillStyle = cols[0]; g.fillRect(18, 256, 84, 14); g.fillStyle = '#fff'; g.fillRect(18, 261, 84, 4);
  poly(g, [[146, 268], [232, 268], [234, 256], [150, 256]], '#2f6cf0');
  poly(g, [[150, 258], [168, 258], [204, 214], [188, 208]], '#2f6cf0');
  line(g, 150, 270, 150, 258, '#ddd', 3); line(g, 230, 270, 230, 258, '#ddd', 3);
  line(g, 128, 272, 134, 86, '#efefef', 6);
  const cx = 134, cy = 92, rx = 120, ry = 60;
  for (let i = 0; i < 8; i++) {
    g.beginPath(); g.moveTo(cx, cy);
    g.ellipse(cx, cy, rx, ry, 0, Math.PI + (i * Math.PI) / 8, Math.PI + ((i + 1) * Math.PI) / 8);
    g.closePath(); g.fillStyle = cols[i % 2]; g.fill();
  }
  for (let i = 0; i < 8; i++) {
    g.beginPath(); g.arc(cx - rx + rx / 8 + (i * rx) / 4, cy, rx / 8, 0, Math.PI); g.fillStyle = cols[i % 2]; g.fill();
  }
  circ(g, cx, cy - ry, 6, '#fff');
}
function drawKiosk(g) {
  ell(g, 200, 322, 190, 10, 'rgba(0,0,0,0.2)');
  g.fillStyle = '#c98d52'; g.fillRect(70, 130, 260, 190);
  g.strokeStyle = '#a8703c'; g.lineWidth = 2; for (let y = 140; y < 320; y += 16) line(g, 70, y, 330, y, '#a8703c', 2);
  for (const x of [56, 336]) fillRR(g, x, 120, 14, 205, 3, '#6d4a2a');
  g.fillStyle = '#a86b3a'; g.fillRect(48, 232, 304, 90);
  for (let x = 48; x < 352; x += 24) line(g, x, 236, x, 322, '#8c5530', 2);
  fillRR(g, 40, 222, 320, 16, 4, '#d9a066');
  for (let i = 0; i < 6; i++) circ(g, 100 + i * 40, 212, 13, i % 2 ? '#4caf50' : '#3d9142');
  poly(g, [[16, 142], [384, 142], [324, 56], [76, 56]], '#e2bb6d');
  g.strokeStyle = '#b48a3e'; for (let x = 20; x < 382; x += 7) line(g, x, 140, x + 2, 156, '#b48a3e', 3);
  for (let y = 70; y < 140; y += 14) line(g, 76 - (y - 56) * 0.7, y, 324 + (y - 56) * 0.7, y, 'rgba(150,110,50,0.5)', 2);
  fillRR(g, 112, 64, 176, 42, 8, '#1e88a8'); label(g, 'COCO GELADO', 200, 86, 22, '#fff');
  for (const x of [110, 200, 290]) { fillRR(g, x - 18, 296, 36, 8, 3, '#2f6cf0'); line(g, x, 304, x, 326, '#555', 4); }
}
function drawLifeguard(g) {
  ell(g, 120, 374, 90, 8, 'rgba(0,0,0,0.2)');
  g.lineCap = 'round';
  line(g, 60, 372, 86, 186, '#f2f2f2', 11); line(g, 180, 372, 154, 186, '#f2f2f2', 11);
  line(g, 70, 300, 170, 250, '#dcdcdc', 6); line(g, 170, 300, 70, 250, '#dcdcdc', 6);
  line(g, 108, 372, 112, 192, '#c9c9c9', 5); line(g, 132, 372, 128, 192, '#c9c9c9', 5);
  for (let y = 210; y < 370; y += 22) line(g, 110, y, 130, y, '#c9c9c9', 4);
  fillRR(g, 46, 178, 148, 14, 3, '#f2f2f2');
  g.fillStyle = '#e53935'; g.fillRect(70, 102, 100, 78);
  g.fillStyle = '#fff'; g.fillRect(70, 150, 100, 10);
  g.fillStyle = '#263238'; g.fillRect(84, 114, 72, 30);
  poly(g, [[54, 104], [186, 104], [170, 72], [70, 72]], '#fafafa');
  line(g, 180, 74, 180, 18, '#999', 4);
  poly(g, [[180, 18], [224, 28], [180, 40]], '#ffd600'); poly(g, [[180, 29], [224, 28], [180, 40]], '#e53935');
}
function drawHut(g, wall, roof) {
  ell(g, 150, 286, 140, 8, 'rgba(0,0,0,0.2)');
  g.fillStyle = wall; g.fillRect(40, 124, 220, 160);
  for (let x = 40; x < 260; x += 20) line(g, x, 128, x, 284, shade(wall, -0.12), 2);
  poly(g, [[18, 132], [282, 132], [150, 40]], roof);
  line(g, 18, 132, 282, 132, shade(roof, -0.3), 5);
  g.fillStyle = '#6d4c41'; g.fillRect(124, 192, 52, 92); circ(g, 166, 240, 4, '#e0c070');
  for (const x of [58, 194]) {
    g.fillStyle = '#9fd3ea'; g.fillRect(x, 150, 48, 40);
    line(g, x + 24, 150, x + 24, 190, '#fff', 3); line(g, x, 170, x + 48, 170, '#fff', 3);
    g.fillStyle = shade(roof, 0.1); g.fillRect(x - 12, 148, 11, 44); g.fillRect(x + 49, 148, 11, 44);
  }
  g.fillStyle = '#8d6e63'; g.fillRect(110, 280, 80, 8);
}
function drawBuilding(g, col, R) {
  const lights = [];
  ell(g, 220, 594, 210, 8, 'rgba(0,0,0,0.25)');
  g.fillStyle = col; g.fillRect(20, 60, 400, 536);
  g.fillStyle = shade(col, -0.15); g.fillRect(380, 60, 40, 536);
  g.fillStyle = shade(col, -0.3); g.fillRect(14, 50, 412, 14);
  fillRR(g, 300, 14, 60, 40, 4, '#9aa4ad'); line(g, 90, 50, 90, 6, '#555', 3);
  for (let r = 0; r < 8; r++) {
    for (let c = 0; c < 6; c++) {
      const x = 40 + c * 62, y = 84 + r * 54;
      g.fillStyle = '#35607f'; g.fillRect(x, y, 42, 34);
      g.fillStyle = 'rgba(255,255,255,0.25)'; g.fillRect(x + 3, y + 3, 10, 28);
      if (R() < 0.35) lights.push([(x + 21) / 440, (y + 17) / 600, 0.07, 'warm']);
    }
    g.fillStyle = 'rgba(255,255,255,0.85)'; g.fillRect(30, 84 + r * 54 + 38, 360, 4);
  }
  for (let i = 0; i < 10; i++) { g.fillStyle = i % 2 ? '#fff' : '#ff7a5c'; g.fillRect(20 + i * 40, 520, 40, 26); }
  g.fillStyle = '#2b3a46'; g.fillRect(180, 548, 80, 48);
  return lights;
}
function drawLamp(g) {
  line(g, 30, 436, 30, 60, '#3a3f47', 9);
  g.strokeStyle = '#3a3f47'; g.lineWidth = 7; g.beginPath(); g.moveTo(30, 64); g.quadraticCurveTo(34, 26, 86, 34); g.stroke();
  ell(g, 88, 40, 20, 9, '#2b2f36'); ell(g, 88, 46, 14, 5, '#fff4c8');
  fillRR(g, 20, 410, 20, 26, 4, '#2b2f36');
}
function drawLighthouse(g) {
  poly(g, [[30, 700], [250, 700], [220, 640], [170, 620], [80, 626], [50, 650]], '#7d6f60');
  g.save();
  poly(g, [[92, 640], [188, 640], [170, 172], [110, 172]]); g.clip();
  for (let i = 0; i < 7; i++) { g.fillStyle = i % 2 ? '#f5f5f5' : '#d32f2f'; g.fillRect(80, 172 + i * 67, 120, 67); }
  g.fillStyle = 'rgba(0,0,0,0.18)'; g.fillRect(150, 160, 60, 500);
  g.restore();
  fillRR(g, 92, 150, 96, 22, 3, '#263238');
  for (let x = 98; x < 186; x += 10) line(g, x, 150, x, 138, '#263238', 2);
  line(g, 94, 138, 186, 138, '#263238', 3);
  g.fillStyle = '#ffe58a'; g.fillRect(112, 92, 56, 48);
  for (const x of [124, 140, 156]) line(g, x, 92, x, 140, '#5d4037', 2);
  g.beginPath(); g.arc(140, 94, 32, Math.PI, 0); g.fillStyle = '#c62828'; g.fill();
  line(g, 140, 62, 140, 40, '#263238', 3);
}
function drawRock(g, R, foam) {
  const pts = [], n = 14;
  for (let i = 0; i <= n; i++) {
    const a = Math.PI + (i / n) * Math.PI;
    const r = 0.75 + R() * 0.3;
    pts.push([160 + Math.cos(a) * 145 * r, 212 + Math.sin(a) * 170 * r]);
  }
  poly(g, pts, '#8d8478');
  for (let i = 0; i < 5; i++) {
    const a = pts[2 + i * 2], b = pts[3 + i * 2];
    poly(g, [a, b, [160 + (R() - 0.5) * 60, 200]], i % 2 ? '#7a7166' : '#a39a8c');
  }
  if (foam) { ell(g, 160, 212, 150, 9, 'rgba(255,255,255,0.85)'); }
  else ell(g, 160, 214, 150, 6, 'rgba(0,0,0,0.2)');
}
function drawCliff(g, R) {
  const top = [];
  for (let i = 0; i <= 12; i++) top.push([i * 560 / 12, 80 + R() * 130]);
  g.save();
  poly(g, [[0, 600], ...top, [560, 600]]); g.clip();
  const bands = ['#b88f6a', '#a0785a', '#c49a72', '#8a6448', '#b08560'];
  for (let i = 0; i < 12; i++) {
    g.fillStyle = bands[i % bands.length];
    g.beginPath(); g.moveTo(0, 60 + i * 48);
    for (let x = 0; x <= 560; x += 40) g.lineTo(x, 60 + i * 48 + Math.sin(x * 0.02 + i) * 10);
    g.lineTo(560, 600); g.lineTo(0, 600); g.closePath(); g.fill();
  }
  g.fillStyle = 'rgba(0,0,0,0.12)'; for (let i = 0; i < 9; i++) g.fillRect(R() * 540, 120 + R() * 400, 6, 80 + R() * 80);
  g.restore();
  g.strokeStyle = '#4f8f3a'; g.lineWidth = 16; g.lineJoin = 'round';
  g.beginPath(); top.forEach((p, i) => (i ? g.lineTo(p[0], p[1] + 4) : g.moveTo(p[0], p[1] + 4))); g.stroke();
  for (let i = 0; i < 6; i++) { const p = top[1 + i * 2]; circ(g, p[0], p[1], 16 + R() * 10, '#3f7d30'); }
}
function drawSailboat(g, sail) {
  ell(g, 120, 262, 100, 8, 'rgba(255,255,255,0.6)');
  poly(g, [[34, 230], [206, 230], [184, 262], [56, 262]], '#fafafa');
  g.fillStyle = '#1e4e8c'; g.fillRect(46, 244, 148, 6);
  line(g, 120, 232, 120, 26, '#5d4037', 4);
  poly(g, [[124, 34], [124, 222], [204, 222]], '#ffffff');
  poly(g, [[116, 56], [116, 222], [44, 222]], sail);
  poly(g, [[120, 26], [142, 32], [120, 38]], '#e53935');
}
function drawFishBoat(g, a, b) {
  ell(g, 160, 140, 150, 8, 'rgba(0,0,0,0.2)');
  g.fillStyle = a; g.beginPath(); g.moveTo(14, 70); g.quadraticCurveTo(40, 140, 160, 136); g.quadraticCurveTo(280, 140, 306, 60);
  g.lineTo(280, 82); g.lineTo(40, 86); g.closePath(); g.fill();
  g.fillStyle = b; g.beginPath(); g.moveTo(26, 92); g.quadraticCurveTo(160, 118, 296, 86); g.lineTo(290, 100); g.quadraticCurveTo(160, 132, 32, 106); g.closePath(); g.fill();
  line(g, 150, 84, 150, 8, '#5d4037', 5);
  fillRR(g, 120, 30, 60, 16, 6, '#f5f0e0');
}
function drawNet(g) {
  for (const x of [30, 370]) { line(g, x, 212, x, 36, '#e0e0e0', 8); ell(g, x, 214, 14, 4, 'rgba(0,0,0,0.2)'); }
  g.fillStyle = '#fafafa'; g.fillRect(30, 42, 340, 10);
  g.strokeStyle = 'rgba(30,30,30,0.6)'; g.lineWidth = 2;
  for (let x = 30; x <= 370; x += 14) { g.beginPath(); g.moveTo(x, 52); g.lineTo(x, 128); g.stroke(); }
  for (let y = 52; y <= 128; y += 13) { g.beginPath(); g.moveTo(30, y); g.lineTo(370, y); g.stroke(); }
  circ(g, 300, 22, 13, '#ffeb3b'); g.strokeStyle = '#1565c0'; g.lineWidth = 3; g.beginPath(); g.arc(300, 22, 13, 0.3, 2.3); g.stroke();
}
function drawRack(g) {
  ell(g, 130, 234, 120, 6, 'rgba(0,0,0,0.2)');
  const cols = ['#ff7043', '#29b6f6', '#ffee58', '#66bb6a'];
  for (let i = 0; i < 4; i++) {
    const x = 46 + i * 56;
    ell(g, x, 120, 22, 108, cols[i]);
    g.fillStyle = '#fff'; g.fillRect(x - 3, 20, 6, 200);
  }
  g.fillStyle = '#8d6e63'; g.fillRect(10, 150, 240, 12); g.fillRect(14, 150, 10, 84); g.fillRect(236, 150, 10, 84);
}
function drawChevron(g, dir) {
  for (const x of [50, 190]) fillRR(g, x - 5, 100, 10, 70, 2, '#555');
  fillRR(g, 10, 14, 220, 96, 8, '#111'); fillRR(g, 16, 20, 208, 84, 6, '#ffd400');
  for (let i = 0; i < 3; i++) {
    const cx = 60 + i * 60, d = dir;
    poly(g, [[cx - 22 * d, 30], [cx - 2 * d, 30], [cx + 22 * d, 62], [cx - 2 * d, 94], [cx - 22 * d, 94], [cx + 2 * d, 62]], '#111');
  }
}
function drawBillboard(g, v) {
  for (const x of [120, 440]) fillRR(g, x - 9, 240, 18, 120, 3, '#5d5d66');
  fillRR(g, 10, 10, 540, 240, 10, '#f5f5f5');
  g.save(); rr(g, 22, 22, 516, 216, 6); g.clip();
  if (v === 0) {
    g.fillStyle = vgrad(g, 22, 238, [[0, '#ff7e5f'], [1, '#feb47b']]); g.fillRect(22, 22, 516, 216);
    circ(g, 420, 170, 70, '#ffe082');
    g.fillStyle = '#1e6f9f'; g.fillRect(22, 180, 516, 60);
    label(g, 'ROTA DO SOL', 220, 100, 54, '#fff', 'Trebuchet MS'); label(g, 'A ESTRADA DA PRAIA', 220, 150, 24, '#5a1f00', 'Trebuchet MS');
  } else if (v === 1) {
    g.fillStyle = '#29b6f6'; g.fillRect(22, 22, 516, 216);
    fillRR(g, 400, 50, 70, 120, 30, '#ff4081'); fillRR(g, 400, 50, 70, 50, 30, '#ffeb3b'); g.fillStyle = '#d7a86e'; g.fillRect(428, 168, 14, 50);
    label(g, 'PICOLÉ', 210, 100, 60, '#fff', 'Trebuchet MS'); label(g, 'TROPICAL', 210, 160, 44, '#ffeb3b', 'Trebuchet MS');
  } else {
    g.fillStyle = '#004d73'; g.fillRect(22, 22, 516, 216);
    g.fillStyle = '#4dd0e1'; g.beginPath(); g.moveTo(22, 238); g.quadraticCurveTo(300, 80, 470, 140); g.quadraticCurveTo(380, 150, 420, 238); g.closePath(); g.fill();
    label(g, 'ESCOLA', 190, 80, 48, '#fff', 'Trebuchet MS'); label(g, 'DE SURF', 190, 136, 48, '#ffca28', 'Trebuchet MS');
  }
  g.restore();
}
function drawGrass(g, R) {
  g.lineCap = 'round';
  for (let i = 0; i < 40; i++) {
    const x = 30 + R() * 140, h = 50 + R() * 70, a = (R() - 0.5) * 0.9;
    g.strokeStyle = R() < 0.5 ? '#9bb35a' : '#c2c26a'; g.lineWidth = 3;
    g.beginPath(); g.moveTo(x, 128); g.quadraticCurveTo(x + a * 30, 128 - h * 0.6, x + a * 70, 128 - h); g.stroke();
  }
}
function drawFence(g) {
  for (let i = 0; i < 4; i++) fillRR(g, 14 + i * 76, 30, 12, 72, 3, '#8d6e63');
  g.strokeStyle = '#d7c39a'; g.lineWidth = 4;
  for (let i = 0; i < 3; i++) { g.beginPath(); g.moveTo(20 + i * 76, 40); g.quadraticCurveTo(58 + i * 76, 62, 96 + i * 76, 40); g.stroke(); }
}
function drawBuoy(g) {
  ell(g, 40, 92, 34, 6, 'rgba(255,255,255,0.7)');
  poly(g, [[16, 90], [64, 90], [48, 20], [32, 20]], '#e53935');
  g.fillStyle = '#fff'; g.fillRect(24, 50, 32, 14);
  line(g, 40, 20, 40, 4, '#333', 3);
}
function drawGantry(g) {
  for (const x of [0, 1320]) { fillRR(g, x, 120, 80, 680, 6, '#e8e8e8'); g.fillStyle = '#bdbdbd'; g.fillRect(x + 56, 120, 24, 680); }
  fillRR(g, 0, 100, 1400, 170, 10, '#0f5c8a');
  for (let i = 0; i < 70; i++) { g.fillStyle = i % 2 ? '#111' : '#fff'; g.fillRect(i * 20, 100, 20, 18); g.fillStyle = i % 2 ? '#fff' : '#111'; g.fillRect(i * 20, 252, 20, 18); }
  circ(g, 260, 185, 46, '#ffd23f');
  for (let i = 0; i < 12; i++) { const a = (i / 12) * Math.PI * 2; line(g, 260 + Math.cos(a) * 54, 185 + Math.sin(a) * 54, 260 + Math.cos(a) * 66, 185 + Math.sin(a) * 66, '#ffd23f', 6); }
  label(g, 'ROTA DO SOL', 760, 188, 96, '#ffffff', 'Trebuchet MS');
}
function drawRail(g) {
  for (let x = 10; x < 280; x += 70) fillRR(g, x, 30, 12, 58, 2, '#5f646b');
  g.fillStyle = vgrad(g, 22, 50, [[0, '#f2f4f6'], [0.5, '#a9afb6'], [1, '#d6dade']]); g.fillRect(0, 22, 280, 28);
  for (let x = 30; x < 280; x += 70) circ(g, x, 36, 4, '#ff7043');
}

// Prop registry: img, w (world width), hit (half-width in road half-widths; 0 = no collision),
// lights ([x, y, size, colour] in image fractions), beam (the lighthouse)
const PROPS = {};
function addProp(name, cw, ch, w, hit, draw, extra) {
  const img = mk(cw, ch); const g = img.getContext('2d');
  const lights = draw(g) || null;
  PROPS[name] = Object.assign({ img, iw: cw, ih: ch, w, hit, lights: Array.isArray(lights) ? lights : null }, extra || {});
}
const BUILDING_COLS = ['#ffd3b6', '#a8e6cf', '#ffaaa5', '#dcedc1', '#b5d8ff'];
const HUT_COLS = [['#ff9fb2', '#c2185b'], ['#7fd1c7', '#00796b'], ['#ffd27f', '#e65100'], ['#a5b4ff', '#283593']];
function buildArt() {
  addProp('palmA', 480, 640, 2100, 0.07, g => drawPalm(g, makeRng(11), 55));
  addProp('palmB', 480, 640, 2000, 0.07, g => drawPalm(g, makeRng(23), -50));
  addProp('palmC', 480, 640, 2200, 0.07, g => drawPalm(g, makeRng(37), 18));
  addProp('umbA', 260, 280, 1000, 0.1, g => drawUmbrella(g, ['#ff5a4e', '#ffffff']));
  addProp('umbB', 260, 280, 1000, 0.1, g => drawUmbrella(g, ['#17c0c6', '#ffffff']));
  addProp('umbC', 260, 280, 1000, 0.1, g => drawUmbrella(g, ['#ffc928', '#ff7a2e']));
  addProp('kiosk', 400, 330, 1800, 0.4, g => { drawKiosk(g); return [[0.3, 0.26, 0.3, 'warm'], [0.7, 0.26, 0.3, 'warm']]; });
  addProp('lifeguard', 240, 380, 1000, 0.2, drawLifeguard);
  HUT_COLS.forEach((c, i) => addProp('hut' + i, 300, 290, 1500, 0.34, g => { drawHut(g, c[0], c[1]); return [[0.27, 0.59, 0.22, 'warm'], [0.73, 0.59, 0.22, 'warm']]; }));
  BUILDING_COLS.forEach((c, i) => addProp('bld' + i, 440, 600, 3600, 0.9, g => drawBuilding(g, c, makeRng(100 + i))));
  addProp('lampL', 110, 440, 520, 0.03, g => { drawLamp(g); return [[0.8, 0.1, 1.6, 'warm']]; });
  addProp('lampR', 110, 440, 520, 0.03, g => { g.translate(110, 0); g.scale(-1, 1); drawLamp(g); return [[0.2, 0.1, 1.6, 'warm']]; });
  addProp('lighthouse', 280, 700, 1700, 0, drawLighthouse, { beam: [0.5, 0.165] });
  addProp('rockA', 320, 220, 1500, 0.3, g => drawRock(g, makeRng(5), false));
  addProp('rockB', 320, 220, 1300, 0.28, g => drawRock(g, makeRng(9), false));
  addProp('rockSea', 320, 220, 1400, 0, g => drawRock(g, makeRng(13), true));
  addProp('cliffA', 560, 600, 4200, 1.0, g => drawCliff(g, makeRng(41)));
  addProp('cliffB', 560, 600, 4000, 1.0, g => drawCliff(g, makeRng(57)));
  addProp('sailA', 240, 270, 1200, 0, g => drawSailboat(g, '#ff7043'));
  addProp('sailB', 240, 270, 1200, 0, g => drawSailboat(g, '#26c6da'));
  addProp('boatA', 320, 150, 1600, 0.36, g => drawFishBoat(g, '#1e88e5', '#ffca28'));
  addProp('boatB', 320, 150, 1600, 0.36, g => drawFishBoat(g, '#e53935', '#ffffff'));
  addProp('net', 400, 220, 1800, 0.04, drawNet);
  addProp('rack', 260, 240, 900, 0.2, drawRack);
  addProp('chevL', 240, 170, 1000, 0.1, g => drawChevron(g, -1));
  addProp('chevR', 240, 170, 1000, 0.1, g => drawChevron(g, 1));
  addProp('billA', 560, 360, 2900, 0.08, g => drawBillboard(g, 0));
  addProp('billB', 560, 360, 2900, 0.08, g => drawBillboard(g, 1));
  addProp('billC', 560, 360, 2900, 0.08, g => drawBillboard(g, 2));
  addProp('grass', 200, 130, 800, 0, g => drawGrass(g, makeRng(77)));
  addProp('fence', 260, 110, 1100, 0, drawFence);
  addProp('buoy', 80, 100, 260, 0, drawBuoy);
  addProp('gantry', 1400, 800, 5400, 0, drawGantry);
  addProp('rail', 280, 90, 1300, 0, drawRail);
  addProp('post', 4, 4, 300, 0.06, () => null, { hidden: true });
  buildSkyArt();
}

// ---- Sky pieces: clouds and glows -------------------------------------------------------
const SKY = { clouds: [], greyClouds: [], glow: {} };
function drawCloud(g, R, col, shadeCol) {
  const puffs = [];
  for (let i = 0; i < 9; i++) puffs.push([60 + R() * 240, 80 + (R() - 0.5) * 30, 26 + R() * 34]);
  for (const p of puffs) circ(g, p[0], p[1] + 10, p[2], shadeCol);
  for (const p of puffs) circ(g, p[0], p[1], p[2], col);
  g.fillStyle = col; g.fillRect(70, 80, 220, 30);
}
function makeGlow(c) {
  const cv = mk(128, 128), g = cv.getContext('2d');
  const gr = g.createRadialGradient(64, 64, 0, 64, 64, 64);
  gr.addColorStop(0, rgbStr(hex2rgb(c), 1)); gr.addColorStop(0.25, rgbStr(hex2rgb(c), 0.55)); gr.addColorStop(1, rgbStr(hex2rgb(c), 0));
  g.fillStyle = gr; g.fillRect(0, 0, 128, 128); return cv;
}
function buildSkyArt() {
  for (let i = 0; i < 4; i++) {
    const a = mk(360, 160); drawCloud(a.getContext('2d'), makeRng(300 + i), '#ffffff', '#dfe8f0'); SKY.clouds.push(a);
    const b = mk(360, 160); drawCloud(b.getContext('2d'), makeRng(300 + i), '#8d97a3', '#6b7480'); SKY.greyClouds.push(b);
  }
  SKY.glow.warm = makeGlow('#ffc56b'); SKY.glow.red = makeGlow('#ff2a1a'); SKY.glow.white = makeGlow('#f4f8ff');
  SKY.glow.blue = makeGlow('#5ab8ff'); SKY.glow.orange = makeGlow('#ff8a1a'); SKY.glow.sun = makeGlow('#fff2c0');
}
