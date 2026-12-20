'use strict';
// PROTOTYPE - NOT FOR PRODUCTION
// Rota do Sol: all sound, made live with Web Audio. Three original songs on a step sequencer,
// the engine, tyres, wind, rain, waves, thunder and the one-shot effects.

const SND = { ready: false };
const mtof = m => 440 * Math.pow(2, (m - 69) / 12);

function audioInit(ac, out) {
  if (SND.ready) return;
  SND.ac = ac;
  const comp = ac.createDynamicsCompressor();
  comp.threshold.value = -12; comp.ratio.value = 4; comp.attack.value = 0.005; comp.release.value = 0.2;
  comp.connect(out);
  SND.music = ac.createGain(); SND.music.gain.value = tune.musicVolume; SND.music.connect(comp);
  SND.sfx = ac.createGain(); SND.sfx.gain.value = tune.sfxVolume; SND.sfx.connect(comp);

  const len = ac.sampleRate * 2, buf = ac.createBuffer(1, len, ac.sampleRate), d = buf.getChannelData(0);
  const nr = makeRng(4242);
  for (let i = 0; i < len; i++) d[i] = nr() * 2 - 1;
  SND.noise = buf;

  const rl = Math.floor(ac.sampleRate * 1.8), ir = ac.createBuffer(2, rl, ac.sampleRate);
  for (let ch = 0; ch < 2; ch++) { const dd = ir.getChannelData(ch); for (let i = 0; i < rl; i++) dd[i] = (nr() * 2 - 1) * Math.pow(1 - i / rl, 2.8); }
  SND.verb = ac.createConvolver(); SND.verb.buffer = ir;
  const vg = ac.createGain(); vg.gain.value = 0.3; SND.verb.connect(vg); vg.connect(SND.music);

  SND.delay = ac.createDelay(1.5); SND.delay.delayTime.value = 0.32;
  const fb = ac.createGain(); fb.gain.value = 0.34;
  const dlp = ac.createBiquadFilter(); dlp.type = 'lowpass'; dlp.frequency.value = 2400;
  SND.delay.connect(dlp); dlp.connect(fb); fb.connect(SND.delay);
  const dg = ac.createGain(); dg.gain.value = 0.32; dlp.connect(dg); dg.connect(SND.music);

  // Continuous voices: engine, tyres, wind, rain, waves
  const eng = {};
  eng.o1 = ac.createOscillator(); eng.o1.type = 'sawtooth';
  eng.o2 = ac.createOscillator(); eng.o2.type = 'square';
  eng.o3 = ac.createOscillator(); eng.o3.type = 'sine';
  eng.f = ac.createBiquadFilter(); eng.f.type = 'lowpass'; eng.f.frequency.value = 600; eng.f.Q.value = 4;
  eng.g = ac.createGain(); eng.g.gain.value = 0;
  const g2 = ac.createGain(); g2.gain.value = 0.35;
  eng.o1.connect(eng.f); eng.o2.connect(g2); g2.connect(eng.f); eng.o3.connect(eng.g);
  eng.f.connect(eng.g); eng.g.connect(SND.sfx);
  eng.o1.start(); eng.o2.start(); eng.o3.start();
  SND.eng = eng;
  SND.screech = loopNoise('bandpass', 1900, 4);
  SND.wind = loopNoise('lowpass', 700, 0.7);
  SND.rain = loopNoise('highpass', 1400, 0.5);
  SND.waves = loopNoise('lowpass', 420, 0.8);
  SND.ready = true;
  SND.timer = setInterval(musicSchedule, 25);
}
function loopNoise(type, freq, q) {
  const ac = SND.ac, src = ac.createBufferSource(); src.buffer = SND.noise; src.loop = true;
  const f = ac.createBiquadFilter(); f.type = type; f.frequency.value = freq; f.Q.value = q;
  const g = ac.createGain(); g.gain.value = 0;
  src.connect(f); f.connect(g); g.connect(SND.sfx);
  src.start(0, Math.random() * 1.5);
  return { src, f, g };
}
function setLevel(node, v, tc = 0.08) { if (SND.ready) node.gain.setTargetAtTime(v, SND.ac.currentTime, tc); }

// Called every drawn frame with what the race is doing
function audioUpdate(a) {
  if (!SND.ready) return;
  const t = SND.ac.currentTime, e = SND.eng;
  const base = a.pitch * (48 + a.rpm * 150);
  e.o1.frequency.setTargetAtTime(base, t, 0.03);
  e.o2.frequency.setTargetAtTime(base * 0.5, t, 0.03);
  e.o3.frequency.setTargetAtTime(base * 0.25, t, 0.03);
  e.f.frequency.setTargetAtTime(300 + a.rpm * 1700 + (a.throttle ? 500 : 0), t, 0.05);
  setLevel(e.g, a.on ? (0.09 + a.rpm * 0.08 + (a.throttle ? 0.04 : 0)) : 0, 0.05);
  setLevel(SND.screech.g, a.on ? a.skid * 0.22 : 0, 0.04);
  SND.wind.f.frequency.setTargetAtTime(400 + a.speed * 1400, t, 0.1);
  setLevel(SND.wind.g, a.on ? a.speed * a.speed * 0.12 + (a.nitro ? 0.08 : 0) : 0, 0.15);
  setLevel(SND.rain.g, a.rain * 0.16, 0.4);
  setLevel(SND.waves.g, a.waves * (0.05 + 0.04 * Math.sin(t * 0.9)), 0.3);
}
function audioVolumes() {
  if (!SND.ready) return;
  setLevel(SND.music, tune.musicVolume, 0.05); setLevel(SND.sfx, tune.sfxVolume, 0.05);
}

// ---- One-shot effects -------------------------------------------------------------------
function noiseHit(t, dur, type, freq, vol, q = 1, dest = SND.sfx, endFreq) {
  const ac = SND.ac, s = ac.createBufferSource(); s.buffer = SND.noise;
  const f = ac.createBiquadFilter(); f.type = type; f.frequency.setValueAtTime(freq, t); f.Q.value = q;
  if (endFreq) f.frequency.exponentialRampToValueAtTime(endFreq, t + dur);
  const g = ac.createGain(); g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.0008, t + dur);
  s.connect(f); f.connect(g); g.connect(dest);
  s.start(t, Math.random() * 1.5); s.stop(t + dur + 0.05);
  return g;
}
function oscHit(t, type, f0, f1, dur, vol, dest = SND.sfx) {
  const ac = SND.ac, o = ac.createOscillator(), g = ac.createGain();
  o.type = type; o.frequency.setValueAtTime(f0, t); if (f1 !== f0) o.frequency.exponentialRampToValueAtTime(f1, t + dur);
  g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.0008, t + dur);
  o.connect(g); g.connect(dest); o.start(t); o.stop(t + dur + 0.05);
}
const sfx = {
  beep(hi) { if (!SND.ready) return; const t = SND.ac.currentTime; oscHit(t, 'square', hi ? 880 : 440, hi ? 880 : 440, hi ? 0.6 : 0.25, 0.18); },
  crash() { if (!SND.ready) return; const t = SND.ac.currentTime; noiseHit(t, 0.5, 'lowpass', 1800, 0.9, 1, SND.sfx, 200); oscHit(t, 'triangle', 120, 40, 0.3, 0.5); },
  bump() { if (!SND.ready) return; const t = SND.ac.currentTime; noiseHit(t, 0.18, 'bandpass', 900, 0.5, 2); oscHit(t, 'sine', 140, 60, 0.15, 0.4); },
  scrape() { if (!SND.ready) return; const t = SND.ac.currentTime; noiseHit(t, 0.25, 'highpass', 3000, 0.25, 1); },
  nitro() { if (!SND.ready) return; const t = SND.ac.currentTime; noiseHit(t, 0.9, 'bandpass', 300, 0.5, 1.5, SND.sfx, 3500); },
  pickup() { if (!SND.ready) return; const t = SND.ac.currentTime; oscHit(t, 'sine', 660, 1320, 0.16, 0.18); oscHit(t + 0.07, 'triangle', 990, 1480, 0.18, 0.12); },
  itemFull() { if (!SND.ready) return; const t = SND.ac.currentTime; oscHit(t, 'square', 260, 180, 0.12, 0.12); },
  itemUse() { if (!SND.ready) return; const t = SND.ac.currentTime; oscHit(t, 'triangle', 520, 260, 0.18, 0.14); },
  oilThrow() { if (!SND.ready) return; const t = SND.ac.currentTime; noiseHit(t, 0.16, 'bandpass', 850, 0.2, 1.4); oscHit(t, 'sine', 360, 180, 0.2, 0.13); },
  oilHit() { if (!SND.ready) return; const t = SND.ac.currentTime; noiseHit(t, 0.28, 'lowpass', 520, 0.3, 1.8); oscHit(t, 'sawtooth', 190, 75, 0.24, 0.14); },
  shieldOn() { if (!SND.ready) return; const t = SND.ac.currentTime; oscHit(t, 'sine', 420, 980, 0.28, 0.18); oscHit(t + 0.06, 'triangle', 760, 1180, 0.32, 0.12); },
  shieldBreak() { if (!SND.ready) return; const t = SND.ac.currentTime; noiseHit(t, 0.32, 'highpass', 1800, 0.42, 1.1, SND.sfx, 420); oscHit(t, 'sine', 980, 180, 0.28, 0.22); },
  shieldEnd() { if (!SND.ready) return; const t = SND.ac.currentTime; oscHit(t, 'triangle', 620, 280, 0.22, 0.12); },
  jump() { if (!SND.ready) return; const t = SND.ac.currentTime; noiseHit(t, 0.18, 'bandpass', 1100, 0.18, 1.2); oscHit(t, 'sine', 260, 620, 0.28, 0.14); },
  land() { if (!SND.ready) return; const t = SND.ac.currentTime; noiseHit(t, 0.16, 'lowpass', 420, 0.24, 1.4); oscHit(t, 'triangle', 150, 90, 0.18, 0.16); },
  radio() { if (!SND.ready) return; const t = SND.ac.currentTime; noiseHit(t, 0.12, 'bandpass', 2400, 0.16, 4); oscHit(t + 0.02, 'square', 1500, 1500, 0.05, 0.06); oscHit(t + 0.1, 'square', 1100, 1100, 0.05, 0.05); },
  coin() { if (!SND.ready) return; const t = SND.ac.currentTime; [83, 88, 91, 95].forEach((m, i) => oscHit(t + i * 0.07, 'square', mtof(m), mtof(m), 0.16, 0.08)); },
  buy() { if (!SND.ready) return; const t = SND.ac.currentTime; oscHit(t, 'triangle', 660, 990, 0.12, 0.16); oscHit(t + 0.1, 'triangle', 990, 1320, 0.2, 0.16); noiseHit(t, 0.1, 'highpass', 5000, 0.12, 1); },
  deny() { if (!SND.ready) return; const t = SND.ac.currentTime; oscHit(t, 'square', 220, 160, 0.12, 0.1); oscHit(t + 0.1, 'square', 180, 120, 0.16, 0.1); },
  gull(far) { if (!SND.ready) return; const t = SND.ac.currentTime, v = far ? 0.05 : 0.09; oscHit(t, 'triangle', 1500, 2100, 0.1, v); oscHit(t + 0.12, 'triangle', 2100, 1250, 0.2, v); oscHit(t + 0.38, 'triangle', 1600, 2200, 0.1, v * 0.8); },
  cheer() { if (!SND.ready) return; const t = SND.ac.currentTime; noiseHit(t, 1.4, 'bandpass', 1500, 0.1, 0.8, SND.sfx, 900); noiseHit(t + 0.1, 0.9, 'bandpass', 2600, 0.05, 1.2, SND.sfx, 1800); },
  boost() { if (!SND.ready) return; const t = SND.ac.currentTime; oscHit(t, 'sawtooth', 200, 900, 0.35, 0.12); },
  splash() { if (!SND.ready) return; const t = SND.ac.currentTime; noiseHit(t, 0.35, 'bandpass', 1200, 0.35, 0.8, SND.sfx, 400); },
  shift() { if (!SND.ready) return; const t = SND.ac.currentTime; noiseHit(t, 0.08, 'bandpass', 2500, 0.12, 3); },
  lap() { if (!SND.ready) return; const t = SND.ac.currentTime; [72, 76, 79, 84].forEach((m, i) => oscHit(t + i * 0.09, 'triangle', mtof(m), mtof(m), 0.35, 0.16)); },
  win() { if (!SND.ready) return; const t = SND.ac.currentTime; [72, 76, 79, 84, 88, 91].forEach((m, i) => oscHit(t + i * 0.12, 'square', mtof(m), mtof(m), 0.5, 0.1)); },
  click() { if (!SND.ready) return; const t = SND.ac.currentTime; oscHit(t, 'triangle', 1200, 900, 0.06, 0.12); },
  thunder(delay) {
    if (!SND.ready) return; const t = SND.ac.currentTime + delay;
    noiseHit(t, 2.6, 'lowpass', 400, 1.0, 0.7, SND.sfx, 60); noiseHit(t + 0.05, 0.4, 'lowpass', 2000, 0.5, 0.5, SND.sfx, 200);
  },
};

// ---- Music: a step sequencer with three original songs ---------------------------------
function vKick(t, v) { oscHit(t, 'sine', 150, 42, 0.32, 0.9 * v, SND.music); }
function vSnare(t, v) { noiseHit(t, 0.17, 'highpass', 1300, 0.38 * v, 0.7, SND.music); oscHit(t, 'triangle', 210, 160, 0.08, 0.18 * v, SND.music); }
function vClap(t, v) { for (let i = 0; i < 3; i++) noiseHit(t + i * 0.012, i === 2 ? 0.16 : 0.03, 'bandpass', 1400, 0.35 * v, 0.9, SND.music); }
function vHat(t, v, open) { noiseHit(t, open ? 0.22 : 0.045, 'highpass', 7500, 0.16 * v, 0.7, SND.music); }
function vRim(t, v) { oscHit(t, 'square', 1750, 1700, 0.035, 0.12 * v, SND.music); oscHit(t, 'triangle', 820, 800, 0.05, 0.12 * v, SND.music); }
function vShaker(t, v) { noiseHit(t, 0.05, 'bandpass', 6500, 0.09 * v, 1.2, SND.music); }
function vBass(t, m, dur, v) {
  const ac = SND.ac, o = ac.createOscillator(), o2 = ac.createOscillator(), f = ac.createBiquadFilter(), g = ac.createGain();
  o.type = 'sawtooth'; o2.type = 'square'; o.frequency.value = mtof(m); o2.frequency.value = mtof(m - 12);
  f.type = 'lowpass'; f.Q.value = 6; f.frequency.setValueAtTime(1100, t); f.frequency.exponentialRampToValueAtTime(220, t + dur);
  g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(0.26 * v, t + 0.008); g.gain.exponentialRampToValueAtTime(0.001, t + dur);
  const g2 = ac.createGain(); g2.gain.value = 0.5;
  o.connect(f); o2.connect(g2); g2.connect(f); f.connect(g); g.connect(SND.music);
  o.start(t); o2.start(t); o.stop(t + dur + 0.05); o2.stop(t + dur + 0.05);
}
function vPad(t, notes, dur, v) {
  const ac = SND.ac, f = ac.createBiquadFilter(), g = ac.createGain();
  f.type = 'lowpass'; f.frequency.value = 1500; f.Q.value = 0.5;
  g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(0.05 * v, t + 0.25);
  g.gain.setValueAtTime(0.05 * v, t + dur - 0.2); g.gain.linearRampToValueAtTime(0.0001, t + dur + 0.1);
  f.connect(g); g.connect(SND.music); g.connect(SND.verb);
  for (const m of notes) for (const det of [-8, 8]) {
    const o = ac.createOscillator(); o.type = 'sawtooth'; o.frequency.value = mtof(m); o.detune.value = det;
    o.connect(f); o.start(t); o.stop(t + dur + 0.15);
  }
}
function vPluck(t, notes, v) {
  const ac = SND.ac;
  notes.forEach((m, i) => {
    const tt = t + i * 0.012, o = ac.createOscillator(), f = ac.createBiquadFilter(), g = ac.createGain();
    o.type = 'triangle'; o.frequency.value = mtof(m);
    f.type = 'lowpass'; f.frequency.setValueAtTime(3200, tt); f.frequency.exponentialRampToValueAtTime(600, tt + 0.3);
    g.gain.setValueAtTime(0.11 * v, tt); g.gain.exponentialRampToValueAtTime(0.001, tt + 0.42);
    o.connect(f); f.connect(g); g.connect(SND.music); g.connect(SND.verb); o.start(tt); o.stop(tt + 0.45);
  });
}
function vLead(t, m, dur, inst, v) {
  const ac = SND.ac, o = ac.createOscillator(), f = ac.createBiquadFilter(), g = ac.createGain();
  o.type = inst === 'flute' ? 'sine' : inst === 'saw' ? 'sawtooth' : 'square';
  o.frequency.value = mtof(m);
  const lfo = ac.createOscillator(), lg = ac.createGain();
  lfo.frequency.value = 5.5; lg.gain.setValueAtTime(0, t); lg.gain.linearRampToValueAtTime(inst === 'flute' ? 9 : 5, t + 0.25);
  lfo.connect(lg); lg.connect(o.detune);
  f.type = 'lowpass'; f.frequency.value = inst === 'flute' ? 4000 : 2600;
  const peak = (inst === 'flute' ? 0.16 : 0.075) * v;
  g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(peak, t + 0.02);
  g.gain.setValueAtTime(peak * 0.8, t + Math.max(0.03, dur - 0.05)); g.gain.exponentialRampToValueAtTime(0.001, t + dur + 0.12);
  o.connect(f); f.connect(g); g.connect(SND.music); g.connect(SND.delay); g.connect(SND.verb);
  o.start(t); lfo.start(t); o.stop(t + dur + 0.15); lfo.stop(t + dur + 0.15);
}
function vArp(t, m, v) {
  const ac = SND.ac, o = ac.createOscillator(), f = ac.createBiquadFilter(), g = ac.createGain();
  o.type = 'square'; o.frequency.value = mtof(m); f.type = 'lowpass'; f.frequency.value = 2200;
  g.gain.setValueAtTime(0.04 * v, t); g.gain.exponentialRampToValueAtTime(0.001, t + 0.12);
  o.connect(f); f.connect(g); g.connect(SND.music); g.connect(SND.delay); o.start(t); o.stop(t + 0.14);
}

// Each song: 4 chords (one a bar), drum steps, a bass pattern and an 8-bar melody
// [step, midi, length in steps]. Structure: 8 bars groove, 16 bars with the melody, repeat.
const SONGS = [
  { name: 'Brisa de Verão', bpm: 112, lead: 'square', arp: true,
    chords: [[65, 69, 72, 76], [67, 71, 74, 79], [64, 67, 71, 74], [69, 72, 76, 79]],
    roots: [41, 43, 40, 45], bassPat: [0, null, 12, null, 0, null, 12, null, 0, null, 12, null, 0, 12, 0, 12],
    kick: [0, 4, 8, 12], snare: [4, 12], clap: [], hat: [2, 6, 10, 14], ohat: [14], rim: [], shaker: false, comp: null,
    melody: [
      [[0, 76, 3], [3, 79, 3], [6, 81, 2], [8, 84, 4], [12, 81, 2], [14, 79, 2]],
      [[0, 79, 6], [6, 77, 2], [8, 76, 2], [10, 74, 2], [12, 76, 4]],
      [[0, 71, 2], [2, 74, 2], [4, 76, 4], [8, 79, 3], [11, 76, 3], [14, 74, 2]],
      [[0, 76, 8], [8, 72, 4], [12, 74, 4]],
      [[0, 81, 2], [2, 84, 2], [4, 86, 4], [8, 84, 2], [10, 81, 2], [12, 79, 4]],
      [[0, 83, 3], [3, 81, 3], [6, 79, 2], [8, 74, 4], [12, 79, 4]],
      [[0, 79, 2], [2, 76, 2], [4, 79, 2], [6, 83, 2], [8, 84, 4], [12, 83, 4]],
      [[0, 81, 10], [12, 76, 4]],
    ] },
  { name: 'Bossa Turbo', bpm: 132, lead: 'flute', arp: false, swing: 0.12, kickV: 0.55, bassLen: 4.5, padV: 0.5,
    chords: [[53, 57, 60, 64], [53, 59, 64], [52, 55, 59, 62], [55, 58, 61]],
    roots: [38, 43, 36, 45], bassPat: [0, null, null, null, null, null, 7, null, 0, null, null, null, null, null, 7, null],
    kick: [0, 6, 8, 14], snare: [], clap: [], hat: [], ohat: [], rim: [0, 3, 6, 10, 13], rimB: [2, 6, 9, 12], shaker: true,
    comp: { a: [0, 3, 6, 8, 11, 14], b: [2, 5, 8, 10, 13] },
    melody: [
      [[0, 74, 2], [2, 77, 2], [4, 81, 4], [10, 79, 2], [12, 77, 4]],
      [[0, 76, 6], [6, 74, 2], [8, 71, 4], [12, 74, 4]],
      [[0, 76, 2], [2, 79, 2], [4, 83, 6], [10, 81, 2], [12, 79, 4]],
      [[0, 82, 4], [4, 81, 4], [8, 79, 2], [10, 76, 2], [12, 73, 4]],
      [[0, 74, 3], [3, 77, 3], [6, 81, 2], [8, 86, 4], [12, 84, 4]],
      [[0, 83, 2], [2, 81, 2], [4, 79, 4], [8, 77, 4], [12, 76, 4]],
      [[0, 76, 2], [2, 79, 2], [4, 83, 2], [6, 86, 2], [8, 88, 6], [14, 86, 2]],
      [[0, 85, 4], [4, 82, 4], [8, 81, 8]],
    ] },
  { name: 'Tempestade Neon', bpm: 126, lead: 'saw', arp: true,
    chords: [[57, 60, 64], [57, 60, 65], [57, 62, 65], [56, 59, 64]],
    roots: [33, 41, 38, 40], bassPat: [0, 0, 12, 0, 0, 0, 12, 0, 0, 0, 12, 0, 0, 0, 12, 0],
    kick: [0, 4, 8, 12], snare: [], clap: [4, 12], hat: [0, 1, 3, 4, 5, 7, 8, 9, 11, 12, 13, 15], ohat: [2, 6, 10, 14], rim: [], shaker: false, comp: null,
    melody: [
      [[0, 76, 4], [4, 74, 2], [6, 72, 2], [8, 71, 4], [12, 72, 4]],
      [[0, 69, 6], [6, 72, 2], [8, 77, 4], [12, 76, 4]],
      [[0, 74, 4], [4, 77, 2], [6, 81, 2], [8, 79, 4], [12, 77, 4]],
      [[0, 76, 8], [8, 80, 4], [12, 83, 4]],
      [[0, 81, 2], [4, 84, 2], [8, 83, 4], [12, 81, 4]],
      [[0, 77, 8], [8, 79, 2], [10, 81, 2], [12, 84, 4]],
      [[0, 86, 4], [4, 84, 4], [8, 81, 4], [12, 77, 4]],
      [[0, 80, 4], [4, 83, 4], [8, 88, 8]],
    ] },
  { name: 'Samba do Farol', bpm: 104, lead: 'flute', arp: false, swing: 0.08, kickV: 1.1, kick2V: 0.4, bassLen: 3.5, padV: 0.6,
    chords: [[62, 65, 69, 72], [59, 62, 65, 67], [60, 64, 67, 71], [57, 61, 64, 67]],
    roots: [38, 43, 36, 45], bassPat: [0, null, null, null, null, null, 12, null, null, null, 0, null, null, null, 7, null],
    kick: [4, 12], kick2: [0, 8], snare: [], clap: [], hat: [], ohat: [], rim: [0, 3, 6, 8, 10, 13], rimB: [1, 3, 6, 8, 11, 14], shaker: true,
    comp: { a: [1, 4, 7, 10, 13], b: [2, 5, 8, 11, 14] },
    melody: [
      [[0, 74, 2], [2, 76, 2], [4, 77, 4], [8, 81, 2], [10, 79, 2], [12, 77, 4]],
      [[0, 76, 3], [3, 74, 3], [6, 71, 2], [8, 74, 6]],
      [[0, 72, 2], [2, 76, 2], [4, 79, 4], [8, 83, 2], [10, 81, 2], [12, 79, 4]],
      [[0, 80, 4], [4, 76, 4], [8, 73, 4], [12, 76, 4]],
      [[0, 77, 2], [2, 81, 2], [4, 84, 4], [8, 81, 2], [10, 79, 2], [12, 77, 4]],
      [[0, 79, 3], [3, 77, 3], [6, 74, 2], [8, 71, 8]],
      [[0, 72, 2], [2, 74, 2], [4, 76, 2], [6, 79, 2], [8, 83, 6], [14, 81, 2]],
      [[0, 80, 4], [4, 81, 4], [8, 76, 8]],
    ] },
];
const MUSIC = { song: 0, on: true, step: 0, next: 0, changed: 0 };
function setSong(i) {
  if (i < 0) { MUSIC.on = false; return; }
  if (MUSIC.on && MUSIC.song === i) return;
  MUSIC.song = i; MUSIC.on = true; MUSIC.step = 0; MUSIC.next = 0;
}
function musicSchedule() {
  if (!SND.ready || !MUSIC.on || muted) return;
  const ac = SND.ac, S = SONGS[MUSIC.song], sp = 60 / S.bpm / 4;
  if (MUSIC.next < ac.currentTime) MUSIC.next = ac.currentTime + 0.05;
  while (MUSIC.next < ac.currentTime + 0.14) { playStep(S, MUSIC.step, MUSIC.next, sp); MUSIC.next += sp; MUSIC.step++; }
}
function playStep(S, step, t, sp) {
  const bar = Math.floor(step / 16), st = step % 16, ci = bar % 4, section = Math.floor(bar / 8) % 3;
  const has = (arr, s) => arr && arr.indexOf(s) >= 0;
  const swing = S.swing && st % 2 ? sp * S.swing : 0;
  t += swing;
  if (has(S.kick, st)) vKick(t, S.kickV ?? 1);
  if (has(S.kick2, st)) vKick(t, S.kick2V ?? 0.5);
  if (has(S.snare, st)) vSnare(t, 1);
  if (has(S.clap, st)) vClap(t, 1);
  if (has(S.hat, st)) vHat(t, st % 2 ? 0.6 : 1, false);
  if (has(S.ohat, st)) vHat(t, 0.8, true);
  if (S.rim.length) { const pat = bar % 2 ? S.rimB : S.rim; if (has(pat, st)) vRim(t, 1); }
  if (S.shaker) vShaker(t, st % 4 === 0 ? 1 : 0.55);
  const ip = S.bassPat[st];
  if (ip !== null && ip !== undefined) vBass(t, S.roots[ci] + ip, sp * (S.bassLen ?? 1.6), 1);
  if (st === 0) vPad(t, S.chords[ci], sp * 16, S.padV ?? 1);
  if (S.comp) { const pat = bar % 2 ? S.comp.b : S.comp.a; if (has(pat, st)) vPluck(t, S.chords[ci].map(m => m + 12), 1); }
  if (S.arp && section > 0) { const ch = S.chords[ci]; vArp(t, ch[st % ch.length] + 12 + (st >= 8 ? 12 : 0), 1); }
  if (section > 0) {
    const mel = S.melody[bar % 8];
    for (const n of mel) if (n[0] === st) vLead(t, n[1], n[2] * sp, S.lead, 1);
  }
}
