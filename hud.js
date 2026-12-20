'use strict';
// PROTOTYPE - NOT FOR PRODUCTION
// Rota do Sol: the HUD and the screens around the race (title, garage, pause, results,
// figures). Every icon is drawn here: weather, music note, trophy, semaphore, gauge.

const UIF = "'Trebuchet MS', 'Segoe UI', Arial, sans-serif";
const UI = { navy: 'rgba(8,22,44,0.72)', edge: 'rgba(255,255,255,0.22)', coral: '#ff6b4a', turq: '#22d3c5', sun: '#ffd23f', white: '#ffffff', soft: '#cfe3f2' };

function txt(s, x, y, size, c, align = 'left', weight = 'bold', shadow = true) {
  ctx.font = `${weight} ${size}px ${UIF}`; ctx.textAlign = align; ctx.textBaseline = 'middle';
  if (shadow) { ctx.fillStyle = 'rgba(0,0,0,0.55)'; ctx.fillText(s, x + 2, y + 2); }
  ctx.fillStyle = c; ctx.fillText(s, x, y);
}
function panel(x, y, w, h, r = 12, fill = UI.navy) {
  ctx.fillStyle = fill; rr(ctx, x, y, w, h, r); ctx.fill();
  ctx.strokeStyle = UI.edge; ctx.lineWidth = 1.5; rr(ctx, x + 0.5, y + 0.5, w - 1, h - 1, r); ctx.stroke();
}
const fmtTime = t => {
  if (!isFinite(t)) return '--:--.--';
  const m = Math.floor(t / 60), s = t - m * 60;
  return `${m}:${s < 10 ? '0' : ''}${s.toFixed(2)}`;
};
const ord = n => `${n}º`;

// ---- Drawn icons ----------------------------------------------------------------------------
function iconSun(x, y, s, col = '#ffd23f') {
  ctx.strokeStyle = col; ctx.lineWidth = s * 0.12; ctx.lineCap = 'round';
  for (let i = 0; i < 8; i++) { const a = (i / 8) * Math.PI * 2; ctx.beginPath(); ctx.moveTo(x + Math.cos(a) * s * 0.55, y + Math.sin(a) * s * 0.55); ctx.lineTo(x + Math.cos(a) * s * 0.8, y + Math.sin(a) * s * 0.8); ctx.stroke(); }
  circ(ctx, x, y, s * 0.4, col);
}
function iconCloud(x, y, s, col = '#e8eef4') {
  circ(ctx, x - s * 0.35, y + s * 0.1, s * 0.3, col); circ(ctx, x, y - s * 0.12, s * 0.38, col); circ(ctx, x + s * 0.38, y + s * 0.08, s * 0.28, col);
  ctx.fillStyle = col; ctx.fillRect(x - s * 0.36, y + s * 0.05, s * 0.74, s * 0.33);
}
function iconDrops(x, y, s) {
  ctx.strokeStyle = '#6fc3ff'; ctx.lineWidth = s * 0.08; ctx.lineCap = 'round';
  for (let i = 0; i < 4; i++) { const dx = x - s * 0.36 + i * s * 0.24; ctx.beginPath(); ctx.moveTo(dx, y); ctx.lineTo(dx - s * 0.1, y + s * 0.28); ctx.stroke(); }
}
function iconStar(x, y, s, col) { poly(ctx, [[x, y - s], [x + s * 0.25, y - s * 0.25], [x + s, y], [x + s * 0.25, y + s * 0.25], [x, y + s], [x - s * 0.25, y + s * 0.25], [x - s, y], [x - s * 0.25, y - s * 0.25]], col); }
function iconBolt(x, y, s) { poly(ctx, [[x + s * 0.1, y - s * 0.3], [x - s * 0.22, y + s * 0.12], [x, y + s * 0.12], [x - s * 0.12, y + s * 0.5], [x + s * 0.24, y], [x + s * 0.02, y], [x + s * 0.16, y - s * 0.3]], '#ffd23f'); }
function drawWeatherIcon(key, x, y, s) {
  if (key === 'sol') iconSun(x, y, s);
  else if (key === 'entardecer') {
    ctx.save(); ctx.beginPath(); ctx.rect(x - s, y - s, s * 2, s * 1.05); ctx.clip(); iconSun(x, y + s * 0.05, s, '#ff9a3c'); ctx.restore();
    for (let i = 0; i < 3; i++) { ctx.fillStyle = i ? '#3aa7d8' : '#ffb26b'; ctx.fillRect(x - s * (0.8 - i * 0.15), y + s * (0.15 + i * 0.18), s * (1.6 - i * 0.3), s * 0.08); }
  } else if (key === 'nublado') { iconCloud(x + s * 0.2, y - s * 0.2, s * 0.7, '#b8c4cf'); iconCloud(x - s * 0.05, y + s * 0.05, s, '#e8eef4'); }
  else if (key === 'chuva') { iconCloud(x, y - s * 0.2, s, '#c9d3dc'); iconDrops(x, y + s * 0.35, s); }
  else if (key === 'noite') {
    circ(ctx, x - s * 0.05, y, s * 0.55, '#fbf3d0'); circ(ctx, x + s * 0.2, y - s * 0.15, s * 0.48, '#152040');
    iconStar(x + s * 0.55, y - s * 0.5, s * 0.16, '#fff'); iconStar(x + s * 0.65, y + s * 0.25, s * 0.11, '#fff');
  } else if (key === 'tempestade') { iconCloud(x, y - s * 0.25, s, '#6c7886'); iconBolt(x + s * 0.05, y + s * 0.35, s); iconDrops(x - s * 0.1, y + s * 0.3, s * 0.8); }
  else { iconSun(x - s * 0.35, y - s * 0.3, s * 0.6); iconCloud(x + s * 0.15, y, s * 0.75, '#dbe3ea'); iconDrops(x + s * 0.15, y + s * 0.38, s * 0.7); }
}
function iconNote(x, y, s, col) {
  ctx.fillStyle = col; ctx.strokeStyle = col; ctx.lineWidth = s * 0.1;
  ell(ctx, x - s * 0.3, y + s * 0.35, s * 0.18, s * 0.13, col); ell(ctx, x + s * 0.3, y + s * 0.25, s * 0.18, s * 0.13, col);
  ctx.beginPath(); ctx.moveTo(x - s * 0.14, y + s * 0.35); ctx.lineTo(x - s * 0.14, y - s * 0.35); ctx.lineTo(x + s * 0.46, y - s * 0.45); ctx.lineTo(x + s * 0.46, y + s * 0.25); ctx.stroke();
}
function drawTrophy(x, y, s, col) {
  const dark = shade(col, -0.35);
  ctx.strokeStyle = dark; ctx.lineWidth = s * 0.09;
  ctx.beginPath(); ctx.arc(x - s * 0.42, y - s * 0.35, s * 0.2, Math.PI * 0.5, Math.PI * 1.5); ctx.stroke();
  ctx.beginPath(); ctx.arc(x + s * 0.42, y - s * 0.35, s * 0.2, -Math.PI * 0.5, Math.PI * 0.5); ctx.stroke();
  ctx.fillStyle = col; ctx.beginPath(); ctx.moveTo(x - s * 0.45, y - s * 0.6); ctx.lineTo(x + s * 0.45, y - s * 0.6);
  ctx.quadraticCurveTo(x + s * 0.42, y + s * 0.05, x, y + s * 0.12); ctx.quadraticCurveTo(x - s * 0.42, y + s * 0.05, x - s * 0.45, y - s * 0.6); ctx.fill();
  ctx.fillRect(x - s * 0.07, y + s * 0.1, s * 0.14, s * 0.3);
  fillRR(ctx, x - s * 0.32, y + s * 0.38, s * 0.64, s * 0.18, 4, dark);
  ctx.fillStyle = 'rgba(255,255,255,0.45)'; ctx.fillRect(x - s * 0.3, y - s * 0.55, s * 0.1, s * 0.4);
}
function drawFlagIcon(x, y, s) {
  for (let r = 0; r < 3; r++) for (let c = 0; c < 4; c++) { ctx.fillStyle = (r + c) % 2 ? '#111' : '#fff'; ctx.fillRect(x + c * s * 0.25, y + r * s * 0.22, s * 0.25, s * 0.22); }
  ctx.fillStyle = '#ccc'; ctx.fillRect(x - s * 0.08, y, s * 0.08, s * 1.2);
}

function drawItemSlot(R) {
  const x = 330, y = H - 66, pl = R.player;
  panel(x, y, 230, 50);
  txt('ITEM', x + 12, y + 13, 11, UI.soft);
  const cx = x + 35, cy = y + 32;
  if (pl.item === 'escudo') {
    ctx.fillStyle = '#22d3c5'; ctx.strokeStyle = '#b9fff7'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(cx, cy - 11); ctx.lineTo(cx + 10, cy - 7); ctx.lineTo(cx + 8, cy + 4); ctx.lineTo(cx, cy + 11); ctx.lineTo(cx - 8, cy + 4); ctx.lineTo(cx - 10, cy - 7); ctx.closePath(); ctx.fill(); ctx.stroke();
    txt('ESCUDO', x + 56, cy, 15, UI.white);
  } else if (pl.item === 'oleo') {
    ctx.fillStyle = '#ff8a55'; ctx.strokeStyle = '#ffd4b8'; ctx.lineWidth = 1.5;
    ctx.beginPath(); ctx.moveTo(cx, cy - 12); ctx.bezierCurveTo(cx - 3, cy - 5, cx - 10, cy + 1, cx - 8, cy + 6); ctx.arc(cx, cy + 5, 8, Math.PI, 0); ctx.bezierCurveTo(cx + 10, cy + 1, cx + 3, cy - 5, cx, cy - 12); ctx.fill(); ctx.stroke();
    txt('ÓLEO', x + 56, cy, 15, UI.white);
  } else {
    ctx.strokeStyle = 'rgba(255,255,255,0.55)'; ctx.lineWidth = 2; ctx.setLineDash([3, 3]);
    ctx.beginPath(); ctx.arc(cx, cy, 9, 0, Math.PI * 2); ctx.stroke(); ctx.setLineDash([]);
    txt('VAZIO', x + 56, cy, 15, UI.soft, 'left', 'normal');
  }
  if (pl.shield > 0) {
    const remain = Math.max(0, pl.shield), total = tune.shieldTime || 6;
    txt(`${remain.toFixed(1)}s`, x + 188, cy, 13, remain < 2 ? UI.sun : UI.turq, 'right');
    fillRR(ctx, x + 56, y + 42, 122, 4, 2, 'rgba(255,255,255,0.16)');
    fillRR(ctx, x + 56, y + 42, 122 * clamp(remain / total, 0, 1), 4, 2, remain < 2 ? UI.sun : UI.turq);
  }
  txt(pl.item === 'oleo' ? 'E / S+E' : 'E', x + 205, cy, pl.item === 'oleo' ? 11 : 15, UI.sun, 'center');
}

// ---- Race HUD ------------------------------------------------------------------------------
function drawHUD(R, P) {
  const pl = R.player, n = R.cars.length + 1;
  panel(16, 16, 250, 110);
  txt('POSIÇÃO', 32, 36, 15, UI.soft);
  txt(ord(pl.rank), 32, 84, 60, pl.rank === 1 ? UI.sun : UI.white);
  ctx.font = `bold 60px ${UIF}`; const pw = ctx.measureText(ord(pl.rank)).width;
  txt(`/${n}`, 36 + pw, 96, 22, UI.soft);
  txt('VOLTA', 252, 36, 15, UI.soft, 'right');
  txt(`${clamp(pl.lapsDone + 1, 1, R.laps)}/${R.laps}`, 252, 84, 34, R.laps - pl.lapsDone === 1 && !pl.finished ? UI.coral : UI.white, 'right');

  const rows = R.standings.slice(0, 8);
  panel(16, 136, 250, rows.length * 25 + 14);
  rows.forEach((e, i) => {
    const y = 155 + i * 25;
    fillRR(ctx, 28, y - 7, 14, 14, 3, e.color);
    txt(`${i + 1}. ${e.name}`, 50, y, 16, e.isPlayer ? UI.sun : UI.white, 'left', e.isPlayer ? 'bold' : 'normal');
    if (e.done) drawFlagIcon(236, y - 7, 14);
  });

  panel(HW - 170, 16, 340, 78);
  txt('TEMPO', HW - 152, 40, 15, UI.soft);
  txt(fmtTime(R.phase === 'count' ? 0 : pl.finished ? pl.finishT : R.t), HW + 152, 42, 30, UI.white, 'right');
  const lapNow = pl.lapsDone >= 0 && !pl.finished ? R.t - pl.lapStart : 0;
  txt(`VOLTA ${fmtTime(lapNow)}`, HW - 152, 74, 16, UI.soft);
  txt(`MELHOR ${fmtTime(pl.bestLap || Infinity)}`, HW + 152, 74, 16, UI.turq, 'right');

  drawMinimap(R, W - 216, 16, 200);
  panel(W - 216, 224, 200, 48);
  drawWeatherIcon(R.weatherNow, W - 190, 248, 16);
  txt(R.weatherLabel, W - 164, 248, 17, UI.white);

  drawSpeedo(R, W - 128, H - 122);
  // Nitro bar
  panel(16, H - 66, 300, 50);
  txt('NITRO', 30, H - 41, 16, UI.soft);
  const nx = 96, nw = 206, k = clamp(pl.nitro, 0, 1);
  fillRR(ctx, nx, H - 52, nw, 22, 8, 'rgba(255,255,255,0.12)');
  if (k > 0.01) {
    const g = ctx.createLinearGradient(nx, 0, nx + nw, 0); g.addColorStop(0, '#2f6cf0'); g.addColorStop(1, pl.nitroOn ? '#ffffff' : '#5ad8ff');
    fillRR(ctx, nx, H - 52, nw * k, 22, 8, g);
  }
  if (k >= 0.999 && !pl.nitroOn) { ctx.strokeStyle = `rgba(90,216,255,${0.5 + 0.5 * Math.sin(R.time * 8)})`; ctx.lineWidth = 3; rr(ctx, nx - 2, H - 54, nw + 4, 26, 9); ctx.stroke(); }
  for (let i = 1; i < 4; i++) { ctx.fillStyle = 'rgba(0,0,0,0.35)'; ctx.fillRect(nx + (nw * i) / 4, H - 52, 2, 22); }
  drawItemSlot(R);
  drawRadio(R);
  drawStageTag(R);
  if (pl.airborne) {
    panel(HW - 112, H - 178, 224, 34);
    txt(`NO AR · ${pl.airT.toFixed(1)}s`, HW, H - 156, 16, UI.sun, 'center');
  }

  if (R.radioT > 0) {
    ctx.globalAlpha = clamp(R.radioT, 0, 1);
    panel(16, H - 120, 300, 44);
    iconNote(42, H - 98, 22, UI.turq);
    txt(MUSIC.on ? SONGS[MUSIC.song].name : 'Música desligada', 66, H - 98, 17, UI.white);
    ctx.globalAlpha = 1;
  }
  drawMessages(R);
  if (R.phase === 'count' || R.goT > 0) drawCountdown(R);
  if (pl.wrongTime > 1.5 && R.phase === 'race') txt('R para voltar à pista', HW, H - 190, 22, UI.sun, 'center');
}
function drawMinimap(R, x, y, s) {
  panel(x, y, s, s);
  const T = R.track, pad = 22, k = s - pad * 2, cx = x + s / 2, cy = y + s / 2;
  if (!T.mapImg) {
    const c = mk(s * 2, s * 2), g = c.getContext('2d'); g.scale(2, 2);
    g.lineJoin = 'round'; g.lineCap = 'round';
    for (const [w, col] of [[9, 'rgba(0,0,0,0.5)'], [5, '#dfe7ee']]) {
      g.strokeStyle = col; g.lineWidth = w; g.beginPath();
      T.map.forEach((p, i) => (i ? g.lineTo(s / 2 + p[0] * k, s / 2 + p[1] * k) : g.moveTo(s / 2 + p[0] * k, s / 2 + p[1] * k)));
      g.closePath(); g.stroke();
    }
    const p0 = T.map[0]; g.fillStyle = '#111'; g.fillRect(s / 2 + p0[0] * k - 6, s / 2 + p0[1] * k - 2, 12, 4);
    g.fillStyle = '#fff'; g.fillRect(s / 2 + p0[0] * k - 6, s / 2 + p0[1] * k - 2, 4, 2); g.fillRect(s / 2 + p0[0] * k + 2, s / 2 + p0[1] * k - 2, 4, 2);
    T.mapImg = c;
  }
  ctx.drawImage(T.mapImg, x, y, s, s);
  const at = z => T.map[Math.floor(wrapv(z, T.length) / SEG_LEN) % T.N];
  for (const c of R.cars) { const p = at(c.z); circ(ctx, cx + p[0] * k, cy + p[1] * k, 5, c.color); }
  const p = at(R.player.z);
  circ(ctx, cx + p[0] * k, cy + p[1] * k, 8, '#ffffff'); circ(ctx, cx + p[0] * k, cy + p[1] * k, 5.5, R.player.color);
}
function drawSpeedo(R, x, y) {
  const pl = R.player, r = 98;
  circ(ctx, x, y, r + 8, 'rgba(8,22,44,0.78)');
  ctx.strokeStyle = UI.edge; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(x, y, r + 8, 0, Math.PI * 2); ctx.stroke();
  const a0 = Math.PI * 0.75, a1 = Math.PI * 2.25, kmh = (pl.speed / MAXS) * tune.topKmh, maxK = Math.ceil((tune.topKmh * tune.nitroBoost) / 50) * 50;
  const fr = clamp(kmh / maxK, 0, 1);
  ctx.lineCap = 'butt'; ctx.lineWidth = 12;
  ctx.strokeStyle = 'rgba(255,255,255,0.12)'; ctx.beginPath(); ctx.arc(x, y, r - 10, a0, a1); ctx.stroke();
  const g = ctx.createLinearGradient(x - r, y, x + r, y); g.addColorStop(0, UI.turq); g.addColorStop(0.7, UI.sun); g.addColorStop(1, UI.coral);
  ctx.strokeStyle = g; ctx.beginPath(); ctx.arc(x, y, r - 10, a0, a0 + (a1 - a0) * fr); ctx.stroke();
  for (let v = 0; v <= maxK; v += 25) {
    const a = a0 + (a1 - a0) * (v / maxK), big = v % 50 === 0;
    ctx.strokeStyle = big ? '#fff' : 'rgba(255,255,255,0.5)'; ctx.lineWidth = big ? 3 : 1.5;
    ctx.beginPath(); ctx.moveTo(x + Math.cos(a) * (r - 22), y + Math.sin(a) * (r - 22)); ctx.lineTo(x + Math.cos(a) * (r - (big ? 34 : 28)), y + Math.sin(a) * (r - (big ? 34 : 28))); ctx.stroke();
  }
  const na = a0 + (a1 - a0) * fr;
  ctx.strokeStyle = UI.coral; ctx.lineWidth = 4; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(x - Math.cos(na) * 12, y - Math.sin(na) * 12); ctx.lineTo(x + Math.cos(na) * (r - 26), y + Math.sin(na) * (r - 26)); ctx.stroke();
  circ(ctx, x, y, 9, '#e8eef4');
  txt(`${Math.round(kmh)}`, x, y + 40, 32, UI.white, 'center');
  txt('km/h', x, y + 66, 14, UI.soft, 'center');
  txt(pl.speed < 50 ? 'N' : `${pl.gear}`, x + 52, y - 4, 22, UI.sun, 'center');
}
function drawMessages(R) {
  let y = 172;
  for (const m of R.msgs) { // spaced by each line's own height, so a big line never sits on a small one
    const a = clamp(m.t, 0, 1), s = m.big ? 46 : 28;
    y += s / 2;
    ctx.globalAlpha = a; txt(m.text, HW, y, s, m.color || UI.white, 'center');
    y += s / 2 + 14;
  }
  ctx.globalAlpha = 1;
}
function drawCountdown(R) {
  const lit = R.phase === 'count' ? clamp(4 - Math.ceil(R.count), 0, 3) : 4;
  const x = HW - 110, y = 110;
  panel(x, y, 220, 64, 14, 'rgba(10,10,14,0.85)');
  for (let i = 0; i < 4; i++) {
    const cx = x + 35 + i * 50, on = i < 3 ? lit > i : lit === 4;
    circ(ctx, cx, y + 32, 19, '#222');
    circ(ctx, cx, y + 32, 15, on ? (i < 3 ? '#ff3b2f' : '#2fff6b') : '#3a3a3a');
    if (on) { ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = 0.6; ctx.drawImage(i < 3 ? SKY.glow.red : SKY.glow.white, cx - 34, y - 2, 68, 68); ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over'; }
  }
  if (R.phase === 'count') {
    const n = Math.ceil(R.count), f = R.count - Math.floor(R.count);
    txt(`${n}`, HW, HH - 20, 90 + f * 40, UI.white, 'center');
  } else txt('JÁ!', HW, HH - 20, 110, '#2fff6b', 'center');
}

// ---- Screens ---------------------------------------------------------------------------------
const CONTROL_LINES = [
  ['Setas ou WASD', 'dirigir, acelerar e frear'], ['Setas/WASD no ar', 'ajustar a direção durante o salto'], ['Espaço', 'drift: segure na curva, enche o nitro'],
  ['Shift ou N', 'nitro'], ['E / S + E', 'usar item; óleo à frente / atrás'], ['R', 'voltar para a pista'], ['C', 'trocar câmera'], ['T', 'trocar a música'], ['P ou Esc', 'pausa'], ['M', 'som liga/desliga'],
];
function drawLogo(x, y, s, time) {
  const g = ctx.createLinearGradient(0, y - 90 * s, 0, y + 10 * s);
  g.addColorStop(0, '#ffe27a'); g.addColorStop(1, '#ff7a45');
  ctx.save(); ctx.beginPath(); ctx.rect(x - 220 * s, y - 200 * s, 440 * s, 200 * s); ctx.clip();
  circ(ctx, x, y + 10 * s, 150 * s, g);
  ctx.fillStyle = 'rgba(255,90,70,0.55)';
  for (let i = 0; i < 5; i++) ctx.fillRect(x - 160 * s, y - 36 * s + i * 14 * s, 320 * s, (3 + i * 1.4) * s);
  ctx.restore();
  ctx.font = `900 ${96 * s}px ${UIF}`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.lineWidth = 10 * s; ctx.strokeStyle = '#0b2a4a'; ctx.strokeText('ROTA DO SOL', x, y + 20 * s);
  const tg = ctx.createLinearGradient(0, y - 30 * s, 0, y + 60 * s); tg.addColorStop(0, '#ffffff'); tg.addColorStop(1, '#bff6ff');
  ctx.fillStyle = tg; ctx.fillText('ROTA DO SOL', x, y + 20 * s);
  txt('corrida na beira-mar', x, y + 86 * s, 26 * s, UI.sun, 'center');
}
function drawTitleScreen(time) {
  const g = ctx.createLinearGradient(0, 0, 0, H); g.addColorStop(0, 'rgba(5,20,45,0.55)'); g.addColorStop(0.5, 'rgba(5,20,45,0.1)'); g.addColorStop(1, 'rgba(5,20,45,0.75)');
  ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
  drawLogo(HW, 190, 1, time);
  panel(HW - 330, 340, 660, 275);
  CONTROL_LINES.forEach((c, i) => {
    const col = i % 2, row = Math.floor(i / 2), x = HW - 310 + col * 330, y = 368 + row * 50;
    txt(c[0], x, y, 17, UI.sun); txt(c[1], x, y + 21, 15, UI.white, 'left', 'normal');
  });
  ctx.globalAlpha = 0.6 + 0.4 * Math.sin(time * 4);
  txt('ENTER para começar', HW, 630, 32, UI.white, 'center');
  ctx.globalAlpha = 1;
  txt('Música, carros, pistas e efeitos feitos em código. Sem imagens externas.', HW, 690, 15, UI.soft, 'center', 'normal');
}
// ---- Extra icons: coin, padlock, helmet --------------------------------------------------------
function iconCoin(x, y, s) {
  circ(ctx, x, y, s, '#b9790f'); circ(ctx, x, y, s * 0.88, '#ffd23f'); circ(ctx, x, y, s * 0.64, '#f2b51d');
  iconStar(x, y, s * 0.46, '#fff3b8');
}
function iconLock(x, y, s, col = '#ffd23f') {
  ctx.strokeStyle = col; ctx.lineWidth = s * 0.17; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.arc(x, y - s * 0.12, s * 0.34, Math.PI, 0); ctx.stroke();
  fillRR(ctx, x - s * 0.5, y - s * 0.1, s, s * 0.78, s * 0.14, col);
  fillRR(ctx, x - s * 0.07, y + s * 0.12, s * 0.14, s * 0.3, s * 0.05, '#1a2438');
}
function iconHelmet(x, y, s, col) {
  ctx.fillStyle = col; ctx.beginPath(); ctx.arc(x, y, s, Math.PI, 0); ctx.lineTo(x + s, y + s * 0.55);
  ctx.quadraticCurveTo(x + s, y + s * 0.95, x + s * 0.5, y + s * 0.95); ctx.lineTo(x - s * 0.5, y + s * 0.95);
  ctx.quadraticCurveTo(x - s, y + s * 0.95, x - s, y + s * 0.55); ctx.closePath(); ctx.fill();
  ctx.strokeStyle = 'rgba(0,0,0,0.4)'; ctx.lineWidth = 2; ctx.stroke();
  ctx.strokeStyle = 'rgba(255,255,255,0.85)'; ctx.lineWidth = s * 0.14; ctx.beginPath(); ctx.arc(x, y, s * 0.72, Math.PI * 1.15, Math.PI * 1.85); ctx.stroke();
  fillRR(ctx, x - s * 0.2, y - s * 0.32, s * 1.2, s * 0.52, s * 0.22, '#12203a');
  ctx.fillStyle = 'rgba(255,255,255,0.35)'; ctx.fillRect(x + s * 0.1, y - s * 0.24, s * 0.5, s * 0.08);
}
const TROPHY_COLS = { gold: '#ffd23f', silver: '#d9e2ea', bronze: '#e09a5a' };
function coinPanel(x, y, w = 270) {
  panel(x, y, w, 46);
  iconCoin(x + 26, y + 23, 13);
  txt(PROFILE.coins.toLocaleString('pt-BR'), x + 50, y + 24, 22, UI.sun);
  ['gold', 'silver', 'bronze'].forEach((k, i) => {
    const tx = x + w - 124 + i * 42;
    drawTrophy(tx, y + 22, 16, TROPHY_COLS[k]);
    txt(`${PROFILE.trophies[k]}`, tx + 15, y + 30, 14, UI.white, 'left');
  });
}

// ---- Radio from the rivals, stage tag ---------------------------------------------------------
function drawRadio(R) {
  const r = R.radio; if (!r) return;
  const a = clamp(Math.min(r.t * 3, (4.2 - r.t) * 6, 1), 0, 1);
  ctx.globalAlpha = a;
  const x = HW - 270, y = H - 138 + (1 - a) * 10;
  panel(x, y, 540, 64);
  iconHelmet(x + 36, y + 28, 19, r.color);
  txt(`${r.name} "${r.nick}"`, x + 70, y + 20, 14, UI.turq);
  ctx.font = `bold 18px ${UIF}`;
  let line = r.text;
  while (ctx.measureText(line).width > 450 && line.length > 4) line = line.slice(0, -2);
  if (line !== r.text) line += '…';
  txt(line, x + 70, y + 43, 18, UI.white);
  ctx.globalAlpha = 1;
}
function drawStageTag(R) {
  if (!CHAMP || R.demo) return;
  panel(W - 216, 282, 200, 36);
  txt(`ETAPA ${CHAMP.stage + 1} DE ${TRACKS.length}`, W - 116, 301, 15, UI.sun, 'center');
}

// ---- Garage -------------------------------------------------------------------------------------
const MENU_ROWS = ['CARRO', 'COR', 'PISTA', 'CLIMA', 'VOLTAS', 'DIFICULDADE', 'MODO', 'OFICINA', 'CORRER'];
const MODE_NAMES = ['Corrida rápida', 'Campeonato'];
const DIFFS = [{ name: 'Fácil', k: 0.97 }, { name: 'Normal', k: 1.04 }, { name: 'Difícil', k: 1.11 }, { name: 'Lendário', k: 1.18 }];
function weatherInfo(key) { return key === 'dinamico' ? WEATHER_DYN : WEATHERS[key]; }
function statBars(m, x, y0, w) {
  const stats = [['Velocidade', (m.top - 0.8) / 0.22], ['Aceleração', (m.accel - 0.85) / 0.4], ['Controle', (m.handling - 0.82) / 0.35], ['Areia', 1 - m.sand * 0.85], ['Chuva', (m.rainGrip - 0.8) / 0.45]];
  stats.forEach(([n, v], i) => {
    const y = y0 + i * 54; txt(n, x, y, 15, UI.white, 'left', 'normal');
    fillRR(ctx, x, y + 14, w, 12, 6, 'rgba(255,255,255,0.12)'); fillRR(ctx, x, y + 14, w * clamp(v, 0.08, 1), 12, 6, i % 2 ? UI.turq : UI.sun);
  });
}
function drawMenuScreen(M, time) {
  const tg = ctx.createLinearGradient(0, 0, 0, 130); tg.addColorStop(0, 'rgba(5,18,40,0.7)'); tg.addColorStop(1, 'rgba(5,18,40,0)');
  ctx.fillStyle = tg; ctx.fillRect(0, 0, W, 130);
  txt('GARAGEM', 40, 54, 40, UI.white); txt('Setas: escolher  ·  Enter: correr ou comprar  ·  Esc: voltar  ·  X: exportar o carro (.glb)', 40, 92, 16, UI.soft, 'left', 'normal');
  coinPanel(W - 310, 24, 270);
  panel(40, 120, 450, 570);
  const champ = M.mode === 1, lockedCar = !ownsCar(M.car), lockedCol = !ownsColor(M.color);
  const vals = [CAR_MODELS[M.car].name, CAR_COLORS[M.color].name, champ ? 'Campeonato' : TRACKS[M.track].name, champ ? 'Uma por etapa' : weatherInfo(WEATHER_MENU[M.weather]).name, `${M.laps}`, DIFFS[M.diff].name, MODE_NAMES[M.mode], 'Melhorar o carro', ''];
  MENU_ROWS.forEach((r, i) => {
    const y = 152 + i * 58, sel = M.row === i, last = i === 8, dim = champ && (i === 2 || i === 3);
    if (sel) { fillRR(ctx, 54, y - 26, 422, 52, 10, last ? UI.coral : 'rgba(34,211,197,0.25)'); ctx.strokeStyle = last ? '#fff' : UI.turq; ctx.lineWidth = 2; rr(ctx, 54, y - 26, 422, 52, 10); ctx.stroke(); }
    if (last) { txt('CORRER!', 265, y + 2, 30, '#fff', 'center'); return; }
    txt(r, 74, y - 10, 13, sel ? UI.white : UI.soft);
    txt(vals[i], 265, y + 9, 21, dim ? UI.soft : sel ? UI.sun : UI.white, 'center', dim ? 'normal' : 'bold');
    if (sel && !dim && i !== 7) { txt('<', 92, y + 9, 22, UI.turq, 'center'); txt('>', 440, y + 9, 22, UI.turq, 'center'); }
    const lock = i === 0 ? lockedCar && carPrice(M.car) : i === 1 ? lockedCol && colorPrice(M.color) : 0;
    if (lock) {
      iconLock(396, y - 10, 12); txt(`${lock}`, 410, y - 9, 15, UI.sun, 'left');
      if (sel) txt('Enter compra', 462, y + 13, 12, UI.soft, 'right', 'normal');
    }
  });
  // Car card
  const m = CAR_MODELS[M.car], eff = ownsCar(M.car) ? effModel(M.car) : m;
  txt(m.name, 520, 150, 38, UI.white); txt(m.kind, 520, 186, 18, UI.turq);
  if (lockedCar) {
    panel(520, 346, 290, 48); iconLock(546, 369, 20); txt(`${carPrice(M.car)} moedas`, 572, 364, 18, UI.sun);
    txt(PROFILE.coins >= carPrice(M.car) ? 'Enter na linha CARRO compra' : `Faltam ${carPrice(M.car) - PROFILE.coins} moedas`, 572, 383, 12, UI.soft, 'left', 'normal');
  }
  wrapText(m.desc, 520, 404, 480, 16, UI.white);
  panel(1050, 120, 190, 300);
  statBars(eff, 1066, 148, 158);
  if (!lockedCar) txt(`Melhorias ${upgTotal(M.car)} de ${UPG_MAX * 3}`, 1066, 406, 14, UI.sun, 'left');
  // Track card
  panel(510, 432, 360, 258);
  if (champ) {
    txt('CAMPEONATO', 530, 458, 22, UI.white);
    TRACKS.forEach((t, i) => {
      const y = 496 + i * 42; txt(`${i + 1}`, 534, y, 20, UI.sun, 'left');
      txt(t.name, 562, y - 7, 17, UI.white); txt(weatherInfo(t.weather).name, 562, y + 12, 13, UI.soft, 'left', 'normal');
      drawWeatherIcon(t.weather, 838, y, 13);
    });
    txt('Pontos: 10, 8, 6, 5, 4, 3, 2, 1', 530, 630, 14, UI.soft, 'left', 'normal');
    txt('Troféu: 1º 1500  ·  2º 900  ·  3º 500', 530, 654, 14, UI.sun, 'left', 'normal');
  } else {
    const T = getTrack(M.track);
    txt(TRACKS[M.track].name, 530, 458, 22, UI.white);
    const mx = 530, my = 478, ms = 150; ctx.lineJoin = 'round'; ctx.strokeStyle = '#dfe7ee'; ctx.lineWidth = 4; ctx.beginPath();
    T.map.forEach((p, i) => (i ? ctx.lineTo(mx + ms / 2 + p[0] * (ms - 20), my + ms / 2 + p[1] * (ms - 20)) : ctx.moveTo(mx + ms / 2 + p[0] * (ms - 20), my + ms / 2 + p[1] * (ms - 20))));
    ctx.closePath(); ctx.stroke();
    wrapText(TRACKS[M.track].desc, 690, 494, 165, 15, UI.soft);
    const rec = getRecord(TRACKS[M.track].id);
    txt('RECORDE', 690, 610, 14, UI.soft); txt(`volta ${fmtTime(rec.lap)}`, 690, 632, 15, UI.turq);
    txt(`prova ${fmtTime(rec.race)}`, 690, 654, 15, UI.turq);
  }
  // Weather card
  panel(880, 432, 360, 258);
  const wk = champ ? TRACKS[0].weather : WEATHER_MENU[M.weather], wi = weatherInfo(wk);
  drawWeatherIcon(champ ? 'dinamico' : wk, 940, 500, 40);
  txt(champ ? 'Clima da etapa' : wi.name, 1000, 480, 24, UI.white); wrapText(champ ? 'Sol, pôr do sol e chuva: um por pista.' : wi.desc, 1000, 512, 225, 15, UI.soft);
  txt(`Música: ${SONGS[songFor(wk)].name}`, 900, 610, 15, UI.white, 'left', 'normal');
  txt(`${M.laps} ${M.laps === 1 ? 'volta' : 'voltas'}  ·  ${tune.rivals} rivais`, 900, 640, 15, UI.white, 'left', 'normal');
}
function wrapText(s, x, y, maxW, size, col) {
  ctx.font = `normal ${size}px ${UIF}`;
  const words = s.split(' '); let line = '', yy = y;
  for (const w of words) {
    const t = line ? line + ' ' + w : w;
    if (ctx.measureText(t).width > maxW && line) { txt(line, x, yy, size, col, 'left', 'normal'); line = w; yy += size + 6; } else line = t;
  }
  if (line) txt(line, x, yy, size, col, 'left', 'normal');
}
function drawShopScreen(M, sel, time) {
  const tg = ctx.createLinearGradient(0, 0, 0, 130); tg.addColorStop(0, 'rgba(5,18,40,0.7)'); tg.addColorStop(1, 'rgba(5,18,40,0)');
  ctx.fillStyle = tg; ctx.fillRect(0, 0, W, 130);
  txt('OFICINA', 40, 54, 40, UI.white);
  txt('Cima e baixo: escolher  ·  Enter: comprar  ·  Esquerda e direita: trocar de carro  ·  Esc: voltar', 40, 92, 16, UI.soft, 'left', 'normal');
  coinPanel(W - 310, 24, 270);
  const u = upgOf(M.car), m = CAR_MODELS[M.car];
  panel(40, 120, 560, 570);
  UPGRADES.forEach((g, i) => {
    const y = 140 + i * 180, on = sel === i, lvl = u[g.id], maxed = lvl >= UPG_MAX, price = UPG_COST[lvl];
    fillRR(ctx, 54, y, 532, 164, 12, on ? 'rgba(34,211,197,0.2)' : 'rgba(255,255,255,0.05)');
    if (on) { ctx.strokeStyle = UI.turq; ctx.lineWidth = 2; rr(ctx, 54, y, 532, 164, 12); ctx.stroke(); }
    txt(g.name, 76, y + 28, 26, on ? UI.sun : UI.white);
    for (let k = 0; k < UPG_MAX; k++) fillRR(ctx, 470 + k * 28, y + 16, 22, 22, 5, k < lvl ? UI.sun : 'rgba(255,255,255,0.14)');
    wrapText(g.desc, 76, y + 62, 480, 15, UI.soft);
    txt(lvl ? `Agora: ${g.fx(lvl)}` : 'Agora: sem melhoria', 76, y + 94, 14, UI.white, 'left', 'normal');
    if (maxed) txt('NÍVEL MÁXIMO', 76, y + 132, 20, UI.turq);
    else {
      txt(`Próximo: ${g.fx(lvl + 1)}`, 76, y + 118, 14, UI.turq, 'left', 'normal');
      const can = PROFILE.coins >= price;
      fillRR(ctx, 430, y + 116, 142, 36, 10, on ? (can ? UI.coral : 'rgba(255,255,255,0.16)') : 'rgba(255,255,255,0.1)');
      iconCoin(450, y + 134, 10); txt(`${price}`, 466, y + 135, 18, can ? '#fff' : UI.soft, 'left');
      txt(on ? 'Enter' : '', 562, y + 135, 12, '#fff', 'right', 'normal');
    }
  });
  txt(m.name, 640, 150, 38, UI.white); txt(m.kind, 640, 186, 18, UI.turq);
  panel(1050, 120, 190, 300); statBars(effModel(M.car), 1066, 148, 158);
  txt(`Melhorias ${upgTotal(M.car)} de ${UPG_MAX * 3}`, 1066, 406, 14, UI.sun, 'left');
  panel(640, 440, 600, 250);
  txt('COMO FUNCIONA', 664, 466, 15, UI.soft);
  wrapText('Ganhe moedas em cada corrida: quanto melhor a posição, mais moedas. Ultrapassagens, óleo certeiro, largada perfeita e recordes dão bônus. Os rivais também ficam um pouco mais rápidos quando o seu carro melhora.', 664, 496, 540, 16, UI.white);
  txt(`${PROFILE.stats.races} corridas  ·  ${PROFILE.stats.wins} vitórias  ·  ${PROFILE.stats.champs} campeonatos`, 664, 650, 15, UI.turq, 'left', 'normal');
}

// ---- Pause, results, championship ---------------------------------------------------------------
const PAUSE_ROWS = ['Continuar', 'Reiniciar corrida', 'Sair para a garagem'];
const pauseRows = () => (CHAMP ? ['Continuar', 'Reiniciar a etapa', 'Abandonar o campeonato'] : PAUSE_ROWS);
function drawPauseScreen(sel, rows = PAUSE_ROWS) {
  ctx.fillStyle = 'rgba(4,12,28,0.6)'; ctx.fillRect(0, 0, W, H);
  panel(HW - 220, 200, 440, 300);
  txt('PAUSA', HW, 246, 40, UI.white, 'center');
  rows.forEach((r, i) => {
    const y = 316 + i * 58;
    if (i === sel) fillRR(ctx, HW - 190, y - 24, 380, 48, 10, 'rgba(34,211,197,0.3)');
    txt(r, HW, y, 24, i === sel ? UI.sun : UI.white, 'center');
  });
  txt('M: som  ·  T: música', HW, 476, 15, UI.soft, 'center', 'normal');
}
function drawResultsScreen(R, sel, time) {
  ctx.fillStyle = 'rgba(4,12,28,0.66)'; ctx.fillRect(0, 0, W, H);
  const pl = R.player, pos = R.prize ? R.prize.rank : pl.rank, champ = !!CHAMP;
  const head = pos === 1 ? 'VITÓRIA!' : pos <= 3 ? 'PÓDIO!' : 'FIM DE PROVA';
  const col = pos === 1 ? '#ffd23f' : pos === 2 ? '#d9e2ea' : pos === 3 ? '#e09a5a' : null;
  if (col) drawTrophy(HW - 250, 62, 56, col);
  txt(head, HW, 46, 46, pos === 1 ? UI.sun : UI.white, 'center');
  txt(`${ord(pos)} lugar na ${TRACKS[R.trackIdx].name}${champ ? `  ·  etapa ${CHAMP.stage + 1} de ${TRACKS.length}` : ''}`, HW, 88, 18, UI.soft, 'center', 'normal');
  const top = 112, rowH = 32;
  panel(HW - 400, top, 800, 36 + R.results.length * rowH);
  const cx = { pos: HW - 372, name: HW - 322, car: HW - 70, a: HW + 118, b: HW + 210, time: HW + 382 };
  txt('POS', cx.pos, top + 20, 13, UI.soft); txt('PILOTO', cx.name, top + 20, 13, UI.soft); txt('CARRO', cx.car, top + 20, 13, UI.soft);
  if (champ) { txt('PONTOS', cx.a, top + 20, 13, UI.soft, 'center'); txt('TOTAL', cx.b, top + 20, 13, UI.soft, 'center'); }
  else txt('VOCÊ × ELE', cx.a + 45, top + 20, 13, UI.soft, 'center');
  txt('TEMPO', cx.time, top + 20, 13, UI.soft, 'right');
  R.results.forEach((e, i) => {
    const y = top + 36 + i * rowH + rowH / 2;
    if (e.isPlayer) fillRR(ctx, HW - 392, y - 14, 784, 28, 6, 'rgba(255,210,63,0.18)');
    txt(ord(i + 1), cx.pos, y, 17, e.isPlayer ? UI.sun : UI.white);
    fillRR(ctx, cx.name - 24, y - 7, 14, 14, 3, e.color);
    txt(e.name, cx.name, y, 17, e.isPlayer ? UI.sun : UI.white);
    if (e.nick) { ctx.font = `bold 17px ${UIF}`; const nw = ctx.measureText(e.name).width; txt(`"${e.nick}"`, cx.name + nw + 8, y + 1, 13, UI.soft, 'left', 'normal'); }
    txt(CAR_MODELS[e.model].name, cx.car, y, 16, UI.soft, 'left', 'normal');
    if (champ) {
      txt(e.pts !== undefined ? `+${e.pts}` : '', cx.a, y, 16, e.pts ? UI.turq : UI.soft, 'center');
      txt(e.total !== undefined ? `${e.total}` : '', cx.b, y, 17, UI.white, 'center');
    } else if (e.h2h) txt(`${e.h2h.w} × ${e.h2h.l}`, cx.a + 45, y, 15, e.h2h.w > e.h2h.l ? UI.turq : e.h2h.w < e.h2h.l ? UI.coral : UI.soft, 'center', 'normal');
    txt(fmtTime(e.time) + (e.est ? '*' : ''), cx.time, y, 17, UI.white, 'right');
  });
  let by = top + 36 + R.results.length * rowH + 28;
  txt(`Melhor volta: ${fmtTime(pl.bestLap || Infinity)}${R.newLapRecord ? '  ·  NOVO RECORDE DE VOLTA' : ''}${R.newRaceRecord ? '  ·  NOVO RECORDE DA PROVA' : ''}`, HW, by, 17, R.newLapRecord || R.newRaceRecord ? UI.sun : UI.turq, 'center');
  if (R.prize) {
    by += 34;
    iconCoin(HW - 112, by, 13); txt(`+${R.prize.total} moedas`, HW - 90, by + 1, 24, UI.sun, 'left');
    by += 28;
    txt(R.prize.rows.map(r => `${r[0]} ${r[1]}`).join('  ·  '), HW, by, 13, UI.soft, 'center', 'normal');
  }
  if (R.finalQuote) {
    by += 34; const q = R.finalQuote;
    iconHelmet(HW - 330, by, 14, q.color);
    txt(`${q.name} "${q.nick}":`, HW - 306, by - 1, 15, UI.turq, 'left'); ctx.font = `bold 15px ${UIF}`;
    txt(`"${q.text}"`, HW - 306 + ctx.measureText(`${q.name} "${q.nick}": `).width, by - 1, 15, UI.white, 'left', 'normal');
  }
  if (R.results.some(e => e.est)) txt('* tempo estimado: o piloto ainda estava na pista', HW, H - 92, 13, UI.soft, 'center', 'normal');
  const lastStage = champ && CHAMP.final;
  const opts = [!champ ? 'Correr de novo' : lastStage ? 'Ver o troféu' : 'Próxima etapa', champ ? 'Abandonar' : 'Garagem'];
  opts.forEach((o, i) => {
    const x = HW - 130 + i * 260, y = H - 48;
    fillRR(ctx, x - 115, y - 24, 230, 46, 10, i === sel ? UI.coral : 'rgba(255,255,255,0.12)');
    txt(o, x, y, 21, '#fff', 'center');
  });
}
function drawChampionScreen(sel, time) {
  const F = CHAMP.final, place = F.place;
  ctx.fillStyle = 'rgba(4,12,28,0.74)'; ctx.fillRect(0, 0, W, H);
  const cols = ['#ffd23f', '#d9e2ea', '#e09a5a'], col = cols[place - 1];
  if (place === 1) { // confetti
    for (let i = 0; i < 70; i++) {
      const sx = (i * 137.5) % W, sp = 70 + (i * 53) % 90, y = ((time * sp + i * 71) % (H + 40)) - 20;
      ctx.fillStyle = ['#ff5a4e', '#ffd23f', '#22d3c5', '#ffffff', '#8b4ef0'][i % 5];
      ctx.save(); ctx.translate(sx + Math.sin(time * 2 + i) * 18, y); ctx.rotate(time * 3 + i); ctx.fillRect(-4, -2, 8, 4); ctx.restore();
    }
  }
  const bounce = place === 1 ? Math.sin(time * 3) * 6 : 0;
  if (col) drawTrophy(HW - 330, 300 + bounce, 190, col);
  else { txt('Sem troféu desta vez', HW - 330, 300, 22, UI.soft, 'center'); }
  const head = ['CAMPEÃO!', 'VICE-CAMPEÃO!', 'TERCEIRO LUGAR!'][place - 1] || 'FIM DO CAMPEONATO';
  txt(head, HW - 330, 130, 44, place === 1 ? UI.sun : UI.white, 'center');
  txt(`${ord(place)} lugar no campeonato`, HW - 330, 172, 18, UI.soft, 'center', 'normal');
  panel(HW - 60, 100, 440, 60 + F.standings.length * 40);
  txt('CLASSIFICAÇÃO FINAL', HW - 40, 128, 14, UI.soft); txt('PONTOS', HW + 360, 128, 14, UI.soft, 'right');
  F.standings.forEach((e, i) => {
    const y = 168 + i * 40;
    if (e.isPlayer) fillRR(ctx, HW - 52, y - 17, 424, 34, 8, 'rgba(255,210,63,0.18)');
    txt(ord(i + 1), HW - 36, y, 19, e.isPlayer ? UI.sun : UI.white);
    fillRR(ctx, HW + 12, y - 8, 16, 16, 4, e.color);
    txt(e.name, HW + 38, y, 19, e.isPlayer ? UI.sun : UI.white);
    txt(`${e.pts}`, HW + 360, y, 20, UI.white, 'right');
  });
  iconCoin(HW - 400, 470, 15); txt(`+${F.prize} moedas de prêmio`, HW - 376, 471, 24, UI.sun, 'left');
  const opts = ['Novo campeonato', 'Garagem'];
  opts.forEach((o, i) => {
    const x = HW - 130 + i * 260, y = H - 48;
    fillRR(ctx, x - 115, y - 24, 230, 46, 10, i === sel ? UI.coral : 'rgba(255,255,255,0.12)');
    txt(o, x, y, 21, '#fff', 'center');
  });
}

// ---- Figures: every car model, each with its name (the 3D garage draws the cars) ----------
function drawFiguresLabels(list) {
  const g = ctx.createLinearGradient(0, 0, 0, 90); g.addColorStop(0, 'rgba(5,18,40,0.75)'); g.addColorStop(1, 'rgba(5,18,40,0)');
  ctx.fillStyle = g; ctx.fillRect(0, 0, W, 90);
  txt('Rota do Sol 3D: figuras', 24, 34, 26, UI.white);
  for (const l of list) {
    const w2 = l.small ? 76 : 104, f = l.small ? 15 : 19;
    panel(l.x - w2, l.y - 22, w2 * 2, 56, 10); txt(l.name, l.x, l.y - 2, f, UI.white, 'center'); txt(l.kind, l.x, l.y + 20, l.small ? 14 : 15, UI.turq, 'center', 'normal');
  }
}
