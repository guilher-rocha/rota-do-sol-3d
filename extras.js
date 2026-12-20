'use strict';
// Rota do Sol 3D: extras. Everything that grows the game around the race itself:
//   - the profile (coins, owned cars and colours, upgrades, trophies, head-to-head), saved in localStorage
//   - the rivals' roster: nicknames, personalities and the radio that taunts you
//   - the championship: three stages, points, a trophy at the end
// The pickups (boxes, shield, oil) and the ramps are in index.html; this file only listens to them.
// The beach life (people, animals) is in life.js.

// ---- Garage economy ------------------------------------------------------------------------
const PROF_KEY = 'rota-do-sol-3d-profile';
CAR_COLORS.push({ name: 'Dourado', c: '#d9a521' }, { name: 'Rosa Choque', c: '#ff4fa3' }, { name: 'Preto Noite', c: '#232a3a' });
const FREE_COLORS = 7, COLOR_PRICE = 350;
const CAR_PRICE = { brisa: 0, coral: 0, mare: 1500, tubarao: 2500, kombi: 1100, picape: 2000, raio: 4500 };
const UPG_COST = [300, 650, 1100, 1700];
const UPG_MAX = UPG_COST.length;
const UPGRADES = [
  { id: 'motor', name: 'Motor', desc: 'Mais velocidade máxima e aceleração.', fx: l => `+${(l * 2.5).toFixed(1).replace('.0', '').replace('.', ',')}% velocidade  ·  +${l * 4}% aceleração` },
  { id: 'pneus', name: 'Pneus', desc: 'Mais controle nas curvas e mais aderência na chuva.', fx: l => `+${l * 3}% controle  ·  +${l * 5}% aderência na chuva` },
  { id: 'nitro', name: 'Nitro', desc: 'O drift enche o tanque mais rápido e o nitro dura mais.', fx: l => `+${l * 15}% carga do drift  ·  -${l * 7}% consumo` },
];
let PROFILE = null;
function initProfile(unlockAll) {
  let p = {};
  try { p = JSON.parse(localStorage.getItem(PROF_KEY) || '{}') || {}; } catch (e) { p = {}; }
  PROFILE = Object.assign({ coins: 300, cars: ['brisa', 'coral'], colors: [0, 1, 2, 3, 4, 5, 6], upg: {}, trophies: { gold: 0, silver: 0, bronze: 0 }, h2h: {}, stats: { races: 0, wins: 0, champs: 0 } }, p);
  if (unlockAll) { PROFILE.cars = CAR_IDS.slice(); PROFILE.colors = CAR_COLORS.map((_, i) => i); PROFILE.coins = 99999; PROFILE.temp = true; }
}
function saveProfile() { if (PROFILE.temp) return; try { localStorage.setItem(PROF_KEY, JSON.stringify(PROFILE)); } catch (e) { /* storage blocked */ } }
const ownsCar = i => PROFILE.cars.includes(CAR_IDS[i]);
const ownsColor = i => PROFILE.colors.includes(i);
const carPrice = i => CAR_PRICE[CAR_IDS[i]] || 0;
const colorPrice = i => (i < FREE_COLORS ? 0 : COLOR_PRICE);
const upgOf = i => Object.assign({ motor: 0, pneus: 0, nitro: 0 }, PROFILE.upg[CAR_IDS[i]]);
const upgTotal = i => { const u = upgOf(i); return u.motor + u.pneus + u.nitro; };
function buyCar(i) {
  if (ownsCar(i)) return 'own';
  if (PROFILE.coins < carPrice(i)) return 'poor';
  PROFILE.coins -= carPrice(i); PROFILE.cars.push(CAR_IDS[i]); saveProfile(); return 'ok';
}
function buyColor(i) {
  if (ownsColor(i)) return 'own';
  if (PROFILE.coins < colorPrice(i)) return 'poor';
  PROFILE.coins -= colorPrice(i); PROFILE.colors.push(i); saveProfile(); return 'ok';
}
function buyUpgrade(mi, id) {
  const u = upgOf(mi), lvl = u[id];
  if (lvl >= UPG_MAX) return 'max';
  if (PROFILE.coins < UPG_COST[lvl]) return 'poor';
  PROFILE.coins -= UPG_COST[lvl]; u[id] = lvl + 1; PROFILE.upg[CAR_IDS[mi]] = u; saveProfile(); return 'ok';
}
// The car as the player drives it: the base figures with the upgrades folded in
function effModel(mi) {
  const b = CAR_MODELS[mi], u = upgOf(mi);
  return Object.assign({}, b, {
    top: b.top * (1 + 0.025 * u.motor), accel: b.accel * (1 + 0.04 * u.motor),
    handling: b.handling * (1 + 0.03 * u.pneus), rainGrip: b.rainGrip * (1 + 0.05 * u.pneus),
    nitroCharge: 1 + 0.15 * u.nitro, nitroDrain: 1 - 0.07 * u.nitro,
  });
}

// ---- Rivals: roster, personalities, radio --------------------------------------------------
// p: top (+share of top speed) · curve (>0 slower in bends) · rain (>0 copes with wet) · last (faster on the last lap)
//    dunes (faster on dunes) · accel · eager (uses items sooner)
const ROSTER = [
  { name: 'Iara', nick: 'Sereia', tone: 'zen', talk: 0.8, p: { rain: 1.6 } },
  { name: 'Caio', nick: 'Furacão', tone: 'durao', talk: 1.0, p: { top: 0.012, eager: 1.5 } },
  { name: 'Bento', nick: 'Vovô Turbo', tone: 'zen', talk: 0.7, p: { curve: -0.6 } },
  { name: 'Lua', nick: 'Sombra', tone: 'esnobe', talk: 0.6, p: { last: 0.025 } },
  { name: 'Rafa', nick: 'Mestre da Areia', tone: 'brincalhao', talk: 1.0, p: { dunes: 0.03 } },
  { name: 'Nina', nick: 'Pimenta', tone: 'brincalhao', talk: 1.6, p: { accel: 0.15 } },
  { name: 'Téo', nick: 'Raio', tone: 'esnobe', talk: 1.0, p: { top: 0.015, curve: 0.8 } },
  { name: 'Duda', nick: 'Pé de Chumbo', tone: 'durao', talk: 0.8, p: { top: 0.008 } },
  { name: 'Zeca', nick: 'Caranguejo', tone: 'brincalhao', talk: 1.2, p: { eager: 1.8 } },
];
const TONES = {
  brincalhao: {
    start: ['Último? Eu te empresto meu retrovisor!', 'Bora! Quem perder paga o açaí!'],
    passed: ['Ei, devolve essa posição!', 'Foi sorte! Já já eu volto.'],
    overtake: ['Tchau, tchau! Manda um abraço pra poeira!', 'Licença, tô com pressa de ganhar!'],
    hit: ['Quem deixou óleo aqui?!', 'Rodei igual pião!'],
    bump: ['Ei! A pista é larga, hein!', 'Cuidado com a pintura!'],
    lead: ['Tá na frente? Aproveita a vista!', 'Primeiro lugar? Eu já vou tirar de você!'],
    last: ['Última volta! Hora do show!', 'Tá acabando, vem pra cima!'],
    rain: ['Chuva! Hora de brincar na poça!', 'Pista molhada, diversão dobrada!'],
    shield: ['Escudo! Não rodei dessa vez!', 'Hehe, tô blindado!'],
    win: ['Primeiro! Chama o fotógrafo!', 'Foi moleza, valeu pela corrida!'],
    lose: ['Você venceu! Mas eu volto mais forte!', 'Parabéns! Na próxima eu te pego!'],
    far: ['Cadê você? Tá passeando?', 'Acelera, o mar não vai fugir!'],
  },
  durao: {
    start: ['Fica na minha traseira se aguentar.', 'Largando em último? Boa sorte.'],
    passed: ['Isso não vai se repetir.', 'Aproveita, vai durar pouco.'],
    overtake: ['Sai da frente!', 'Fica pra trás, campeão.'],
    hit: ['Você vai me pagar por isso!', 'Isso foi sujo! Me aguarda!'],
    bump: ['Ei, olha por onde anda!', 'Encostou de novo e eu devolvo!'],
    lead: ['Gostou do primeiro lugar? É emprestado.', 'Vou tirar você daí.'],
    last: ['Última volta. Sem dó.', 'Agora é pra valer.'],
    rain: ['Chuva não me assusta.', 'Molhou? Melhor pra mim.'],
    shield: ['Tentou me derrubar? Escudo!', 'Não vai ser hoje.'],
    win: ['Primeiro lugar. Como sempre.', 'Ninguém me alcança.'],
    lose: ['Foi bem… dessa vez.', 'Você ganhou. A revanche é minha.'],
    far: ['Isso é tudo que você tem?', 'Tá perdido? A pista é por ali.'],
  },
  zen: {
    start: ['Boa corrida pra todo mundo!', 'Respira e curte a orla.'],
    passed: ['Boa ultrapassagem, parabéns!', 'Muito bem, bela manobra!'],
    overtake: ['Com licença, passando de leve.', 'Desculpa a pressa, nos vemos na frente!'],
    hit: ['Ai! Quem deixou isso aí?', 'Que escorregão! Respira fundo.'],
    bump: ['Calma, calma, tem espaço pra todo mundo.', 'Ei, com gentileza!'],
    lead: ['Você está voando! Que lindo de ver.', 'Primeiro lugar, hein? Merece!'],
    last: ['Última volta, foco e calma!', 'Reta final, respira fundo!'],
    rain: ['Que chuva linda! Mas cuidado nas curvas.', 'Pista molhada, mais suavidade!'],
    shield: ['Ufa, escudo na hora certa!', 'Valeu, escudo!'],
    win: ['Que corrida linda! Valeu, pessoal!', 'Cheguei! Valeu, mar!'],
    lose: ['Parabéns, foi uma corrida linda!', 'Você mereceu. Abraço!'],
    far: ['Tá tudo bem aí atrás?', 'Sem pressa, mas acelera um pouquinho!'],
  },
  esnobe: {
    start: ['Largar na frente é um talento.', 'Último? Que… pitoresco.'],
    passed: ['Hmm. Sorte de principiante.', 'Passou? Anotei.'],
    overtake: ['Veja como se faz.', 'Adeus, amador.'],
    hit: ['Isso é um absurdo! Exijo respeito!', 'Quem foi o artista do óleo?'],
    bump: ['Cuidado! Esse carro vale mais que o seu.', 'Mantenha distância, por favor.'],
    lead: ['Não se acostume com a vista.', 'Primeiro? Impressionante… por enquanto.'],
    last: ['Última volta. Hora de mostrar classe.', 'Vamos encerrar com estilo.'],
    rain: ['Chuva… que deselegante.', 'Minha pintura!'],
    shield: ['Escudo. Obviamente.', 'Preparado, como sempre.'],
    win: ['Naturalmente. Primeiro.', 'Classe é isso.'],
    lose: ['Surpreendente. Parabéns, eu acho.', 'Venceu. Não espere que se repita.'],
    far: ['Não precisa correr tanto… ah, espera.', 'Está bem atrás, não?'],
  },
};
const SAY_CHANCE = { start: 1, passed: 0.85, overtake: 0.7, hit: 1, bump: 0.5, lead: 0.4, last: 1, rain: 0.8, shield: 0.8, win: 1, lose: 1, far: 0.5 };
function applyRoster(c, i) {
  const r = ROSTER[i % ROSTER.length];
  c.name = r.name; c.nick = r.nick; c.persona = r; c.radioCool = 0; c.itemWait = 0;
  c.accel *= 1 + (r.p.accel || 0);
}
// A multiplier on a rival's target speed that comes from who they are
function personaK(R, c, seg, curveK) {
  const p = c.persona ? c.persona.p : null; if (!p) return 1;
  let k = 1 + (p.top || 0);
  if (p.curve) k *= 1 - p.curve * tune.aiCurveSlow * curveK;
  if (p.rain) k *= 1 + p.rain * (1 - tune.rainGrip) * R.P.wet * 0.3;
  if (p.last && c.lapsDone >= R.laps - 1) k *= 1 + p.last;
  if (p.dunes && seg.zone && seg.zone.id === 'dunas') k *= 1 + p.dunes;
  return k;
}
function radioSay(R, c, kind, force) {
  if (R.demo || !c || c.isPlayer || !c.persona) return;
  if (!force && (R.radioCool > 0 || c.radioCool > 0)) return;
  if (!force && ovr() > (SAY_CHANCE[kind] ?? 0.5) * c.persona.talk) return;
  const lines = TONES[c.persona.tone][kind]; if (!lines) return;
  R.radio = { name: c.name, nick: c.nick, color: c.color, text: lines[Math.floor(ovr() * lines.length)], t: 4.2, kind };
  R.radioCool = 6; c.radioCool = 14;
  sfx.radio();
}
const pickRival = R => R.cars[Math.floor(ovr() * R.cars.length)];
const rivalAt = (R, rank) => R.cars.find(c => c.rank === rank) || pickRival(R);

// ---- Per-race setup and the hooks the race calls --------------------------------------------------
function setupRaceExtras(R, o) {
  R.diffIdx = o.diff; R.xs = { passes: 0, oilHits: 0, perfect: false };
  R.radio = null; R.radioCool = 3; R.finalQuote = null; R.prevWeatherNow = R.weatherNow; R.farT = 0;
  if (!o.demo) R.player.stats = effModel(o.car); // the car as upgraded
}
function onOilHitExtras(R, car, slick, absorbed) {
  if (R.demo || car.isPlayer || absorbed || slick.owner !== 'player') return;
  R.xs.oilHits++; radioSay(R, car, 'hit', true);
}

// ---- Radio and the stories of the race ---------------------------------------------------------
function updateStory(R, dt) {
  if (R.demo) return;
  R.radioCool = Math.max(0, R.radioCool - dt);
  for (const c of R.cars) c.radioCool = Math.max(0, c.radioCool - dt);
  if (R.radio) { R.radio.t -= dt; if (R.radio.t <= 0) R.radio = null; }
  const pl = R.player, L = R.track.length;
  if (R.phase === 'race') {
    const pp = prog(R, pl);
    for (const c of R.cars) {
      const d = prog(R, c) - pp, ahead = d > 0;
      if (c.aheadPrev !== undefined && ahead !== c.aheadPrev && Math.abs(d) < L * 0.05 && R.t > 4 && R.t - (c.passT || -99) > 6) {
        c.passT = R.t;
        if (ahead) radioSay(R, c, 'overtake'); else { R.xs.passes++; radioSay(R, c, 'passed'); }
      }
      c.aheadPrev = ahead;
    }
    if (pl.rank === 1 && pl.prevLead !== 1 && R.t > 6) radioSay(R, rivalAt(R, 2), 'lead');
    pl.prevLead = pl.rank;
    R.farT += dt;
    if (R.farT > 25) { R.farT = 0; if (pl.rank >= 6 && R.t > 20) radioSay(R, rivalAt(R, 1), 'far'); }
  }
  if (R.weatherNow !== R.prevWeatherNow) {
    if ((R.weatherNow === 'chuva' || R.weatherNow === 'tempestade') && R.prevWeatherNow !== 'chuva' && R.prevWeatherNow !== 'tempestade') radioSay(R, pickRival(R), 'rain');
    R.prevWeatherNow = R.weatherNow;
  }
}
function onGoExtras(R) { if (!R.demo) radioSay(R, rivalAt(R, 1), 'start', true); }
function onLapExtras(R, o) { if (!R.demo && o.isPlayer && R.laps - o.lapsDone === 1) radioSay(R, rivalAt(R, 1), 'last', true); }
function onFinishExtras(R, o) {
  if (R.demo || !o.isPlayer) return;
  const rival = o.rank === 1 ? rivalAt(R, 2) : rivalAt(R, 1);
  const lines = TONES[rival.persona.tone][o.rank === 1 ? 'lose' : 'win'];
  R.finalQuote = { name: rival.name, nick: rival.nick, color: rival.color, text: lines[Math.floor(ovr() * lines.length)] };
  R.radio = Object.assign({ t: 4.2, kind: 'final' }, R.finalQuote); sfx.radio();
}
function onBumpExtras(R, c) { radioSay(R, c, 'bump'); }

// ---- Prize money, head-to-head, championship -----------------------------------------------------
const PAY_BY_RANK = [600, 400, 280, 180, 120, 90, 70, 50], DIFF_PAY = [0.8, 1.1, 1.5, 2.2], CHAMP_PTS = [10, 8, 6, 5, 4, 3, 2, 1];
const round5 = v => Math.round(v / 5) * 5;
function awardRace(R) {
  if (R.awarded || R.demo || !R.results.length) return; R.awarded = true;
  const pl = R.player, rank = R.results.findIndex(e => e.isPlayer) + 1, scale = clamp(R.laps / 3, 0.4, 2) * DIFF_PAY[R.diffIdx ?? 1];
  const rows = [[`${rank}º lugar`, PAY_BY_RANK[rank - 1] || 40]];
  if (R.xs.passes) rows.push([`Ultrapassagens ×${Math.min(R.xs.passes, 12)}`, 25 * Math.min(R.xs.passes, 12)]);
  if (R.xs.oilHits) rows.push([`Óleo certeiro ×${R.xs.oilHits}`, 40 * R.xs.oilHits]);
  if (R.xs.perfect) rows.push(['Largada perfeita', 60]);
  if (R.newLapRecord) rows.push(['Recorde de volta', 150]);
  if (R.newRaceRecord) rows.push(['Recorde da prova', 200]);
  R.prize = { rows: rows.map(r => [r[0], round5(r[1] * scale)]), rank };
  R.prize.total = R.prize.rows.reduce((a, r) => a + r[1], 0);
  PROFILE.coins += R.prize.total; PROFILE.stats.races++; if (rank === 1) PROFILE.stats.wins++;
  R.results.forEach((e, i) => {
    if (e.isPlayer) return;
    const h = PROFILE.h2h[e.name] || (PROFILE.h2h[e.name] = { w: 0, l: 0 });
    if (i < rank - 1) h.l++; else h.w++;
    e.h2h = { w: h.w, l: h.l };
  });
  if (CHAMP) champStageDone(R);
  saveProfile();
  sfx.coin();
}
let CHAMP = null;
function newChamp() { return { stage: 0, pts: {}, roster: {}, hist: [], final: null }; }
function champStageDone(R) {
  R.results.forEach((e, i) => {
    const p = CHAMP_PTS[i] || 0;
    CHAMP.roster[e.name] = { color: e.color, model: e.model, isPlayer: e.isPlayer, nick: e.nick };
    CHAMP.pts[e.name] = (CHAMP.pts[e.name] || 0) + p; e.pts = p;
  });
  R.results.forEach(e => { e.total = CHAMP.pts[e.name]; });
  CHAMP.hist.push(R.results.map(e => e.name));
  if (CHAMP.stage >= TRACKS.length - 1) champFinish();
}
function champStandings() {
  const lastOrder = CHAMP.hist[CHAMP.hist.length - 1] || [];
  return Object.keys(CHAMP.pts).map(name => Object.assign({ name, pts: CHAMP.pts[name] }, CHAMP.roster[name]))
    .sort((a, b) => b.pts - a.pts || lastOrder.indexOf(a.name) - lastOrder.indexOf(b.name));
}
function champFinish() {
  const st = champStandings(), place = st.findIndex(e => e.isPlayer) + 1;
  const prize = [1500, 900, 500][place - 1] || 200, key = ['gold', 'silver', 'bronze'][place - 1];
  if (key) PROFILE.trophies[key]++;
  PROFILE.coins += prize; PROFILE.stats.champs++;
  CHAMP.final = { place, prize, standings: st, trophy: key || null };
}

