'use strict';
// PROTOTYPE - NOT FOR PRODUCTION
// Rota do Sol 3D: the world. One scene per track: sky, ocean, the island's ground, the road,
// the tunnel, every prop (instanced), lights, rain, lightning and particles; and the garage,
// where the cars turn on a platform. Weather drives the light, fog, sea and road each frame.

const W3 = { worlds: {} };
const _v = new V3(), _v2 = new V3(), _c = new THREE.Color();
const srgb = (c, out = new THREE.Color()) => out.setRGB(c[0] / 255, c[1] / 255, c[2] / 255, THREE.SRGBColorSpace);
const wrapv = (v, m) => ((v % m) + m) % m;

// ---- Weather (the same seven skies as the 2D game) ----------------------------------------------
const WEATHERS = {
  sol: { name: 'Sol', desc: 'Céu limpo, mar turquesa, pista seca.',
    skyTop: '#2a7fe0', skyBot: '#bfe6ff', sunCol: '#fff3d6', seaNear: '#1fb0c4', seaDeep: '#0f5f96', fogCol: '#cfeaff',
    sun: 1, sunY: 0.2, stars: 0, moon: 0, clouds: 0.35, cloudGrey: 0, light: 1, fog: 0.22, rain: 0, lightning: 0, wet: 0 },
  entardecer: { name: 'Pôr do sol', desc: 'Sol baixo no mar e céu laranja.',
    skyTop: '#2f2468', skyBot: '#ff9a52', sunCol: '#ffb469', seaNear: '#2a7795', seaDeep: '#28407a', fogCol: '#f7a877',
    sun: 1, sunY: 0.43, stars: 0.12, moon: 0, clouds: 0.5, cloudGrey: 0.25, light: 0.72, fog: 0.42, rain: 0, lightning: 0, wet: 0 },
  nublado: { name: 'Nublado', desc: 'Nuvens pesadas, luz difusa.',
    skyTop: '#7d91a4', skyBot: '#d5dde3', sunCol: '#ffffff', seaNear: '#3a8f9c', seaDeep: '#2a5f78', fogCol: '#cbd5dc',
    sun: 0.12, sunY: 0.24, stars: 0, moon: 0, clouds: 1, cloudGrey: 0.55, light: 0.85, fog: 0.55, rain: 0, lightning: 0, wet: 0.1 },
  chuva: { name: 'Chuva', desc: 'Pista molhada: menos aderência e poças.',
    skyTop: '#4c5866', skyBot: '#96a2ac', sunCol: '#ffffff', seaNear: '#3a6b77', seaDeep: '#233f4c', fogCol: '#8b97a2',
    sun: 0, sunY: 0.25, stars: 0, moon: 0, clouds: 1, cloudGrey: 0.85, light: 0.58, fog: 1.2, rain: 1, lightning: 0.12, wet: 1 },
  noite: { name: 'Noite', desc: 'Lua, postes acesos e farol ligado.',
    skyTop: '#060b24', skyBot: '#1f2f63', sunCol: '#ffffff', seaNear: '#123a55', seaDeep: '#081a33', fogCol: '#141f40',
    sun: 0, sunY: 0.25, stars: 1, moon: 1, clouds: 0.25, cloudGrey: 0.75, light: 0.2, fog: 0.5, rain: 0, lightning: 0, wet: 0 },
  tempestade: { name: 'Tempestade', desc: 'Noite, chuva forte e raios. Para os corajosos.',
    skyTop: '#11151f', skyBot: '#343d4e', sunCol: '#ffffff', seaNear: '#213f48', seaDeep: '#0f1f28', fogCol: '#252c39',
    sun: 0, sunY: 0.25, stars: 0, moon: 0, clouds: 1, cloudGrey: 1, light: 0.26, fog: 1.5, rain: 1.4, lightning: 1, wet: 1 },
};
const WEATHER_MENU = ['sol', 'entardecer', 'nublado', 'chuva', 'noite', 'tempestade', 'dinamico'];
const WEATHER_DYN = { name: 'Dinâmico', desc: 'Começa no sol, vira chuva e tempestade, abre no pôr do sol.' };
const DYN_PHASES = [['sol', 0], ['nublado', 0.22], ['chuva', 0.4], ['tempestade', 0.58], ['chuva', 0.74], ['entardecer', 0.88]];
const W_COLS = ['skyTop', 'skyBot', 'sunCol', 'seaNear', 'seaDeep', 'fogCol'];
const W_NUMS = ['sun', 'sunY', 'stars', 'moon', 'clouds', 'cloudGrey', 'light', 'fog', 'rain', 'lightning', 'wet'];
for (const k in WEATHERS) for (const c of W_COLS) WEATHERS[k][c] = hex2rgb(WEATHERS[k][c]);
function weatherBlend(a, b, t, out) {
  const A = WEATHERS[a], B = WEATHERS[b];
  for (const c of W_COLS) out[c] = mixRgb(A[c], B[c], t);
  for (const n of W_NUMS) out[n] = lerp(A[n], B[n], t);
  out.night = 1 - out.light;
  return out;
}

// ---- Renderer ------------------------------------------------------------------------------------
function initRenderer(canvas) {
  const r = new THREE.WebGLRenderer({ canvas, antialias: !CHEAP, powerPreference: 'high-performance' });
  r.setPixelRatio(CHEAP ? 0.5 : Math.min(devicePixelRatio || 1, 1.5));
  r.toneMapping = THREE.ACESFilmicToneMapping; r.toneMappingExposure = 1.05;
  r.shadowMap.enabled = !CHEAP; r.shadowMap.type = THREE.PCFShadowMap;
  W3.renderer = r; W3.pmrem = new THREE.PMREMGenerator(r);
  W3.camera = new THREE.PerspectiveCamera(62, W / H, 0.1, 6000);
  buildTextures(); buildMaterials();
}
function resizeRenderer(w, h) { W3.renderer.setSize(w, h, false); }

// ---- Sky -----------------------------------------------------------------------------------------
const SKY_VS = `varying vec3 vDir; void main(){ vDir = normalize(position); vec4 p = projectionMatrix * modelViewMatrix * vec4(position, 1.0); gl_Position = p.xyww; }`;
const SKY_FS = `uniform vec3 top; uniform vec3 bot; uniform vec3 sunCol; uniform vec3 sunDir; uniform float sunAmt; varying vec3 vDir;
void main(){
  vec3 d = normalize(vDir);
  float t = pow(clamp(d.y, 0.0, 1.0), 0.5);
  vec3 c = mix(bot, top, t);
  if (d.y < 0.0) c = mix(bot, bot * 0.7, clamp(-d.y * 3.0, 0.0, 1.0));
  float sd = max(dot(d, normalize(sunDir)), 0.0);
  c += sunCol * (pow(sd, 8.0) * 0.35 + pow(sd, 90.0) * 0.6) * sunAmt;
  c += sunCol * smoothstep(0.99935, 0.9996, sd) * 4.0 * sunAmt;
  gl_FragColor = vec4(c, 1.0);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`;
function makeSkyMaterial() {
  return new THREE.ShaderMaterial({
    uniforms: { top: { value: new THREE.Color() }, bot: { value: new THREE.Color() }, sunCol: { value: new THREE.Color() }, sunDir: { value: new V3(0, 1, 0) }, sunAmt: { value: 1 } },
    vertexShader: SKY_VS, fragmentShader: SKY_FS, side: THREE.BackSide, depthWrite: false,
  });
}
function buildSky(scene) {
  const sky = { group: new THREE.Group() };
  sky.mat = makeSkyMaterial();
  sky.dome = new THREE.Mesh(new THREE.SphereGeometry(1000, 32, 16), sky.mat); sky.dome.renderOrder = -10; sky.dome.frustumCulled = false;
  sky.group.add(sky.dome);
  const sp = [], R = makeRng(4);
  for (let i = 0; i < 900; i++) { const u = R() * TAU, v = 0.05 + R() * 0.95, r = 900; sp.push(Math.cos(u) * Math.sqrt(1 - v * v) * r, v * r, Math.sin(u) * Math.sqrt(1 - v * v) * r); }
  const sg = new THREE.BufferGeometry(); sg.setAttribute('position', new THREE.Float32BufferAttribute(sp, 3));
  sky.stars = new THREE.Points(sg, new THREE.PointsMaterial({ color: 0xffffff, size: 1.6, sizeAttenuation: false, transparent: true, opacity: 0, fog: false, depthWrite: false }));
  sky.group.add(sky.stars);
  sky.moon = new THREE.Mesh(new THREE.SphereGeometry(22, 20, 14), new THREE.MeshBasicMaterial({ color: 0xfbf3d6, fog: false, transparent: true }));
  sky.moon.position.set(-420, 520, -560); sky.group.add(sky.moon);
  sky.clouds = [];
  const ctex = SKY.clouds.map(c => { const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t; });
  const gtex = SKY.greyClouds.map(c => { const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t; });
  for (let i = 0; i < 26; i++) {
    const a = R() * TAU, d = 650 + R() * 250, s = 160 + R() * 220;
    const white = new THREE.Sprite(new THREE.SpriteMaterial({ map: ctex[i % 4], fog: false, transparent: true, depthWrite: false }));
    const grey = new THREE.Sprite(new THREE.SpriteMaterial({ map: gtex[i % 4], fog: false, transparent: true, depthWrite: false }));
    for (const sp2 of [white, grey]) { sp2.position.set(Math.cos(a) * d, 110 + R() * 200, Math.sin(a) * d); sp2.scale.set(s, s * 0.45, 1); sp2.renderOrder = -5; sky.group.add(sp2); }
    sky.clouds.push([white, grey, i / 26]);
  }
  scene.add(sky.group);
  // The bolt: a jagged line far away in the sky
  sky.bolt = new THREE.Line(new THREE.BufferGeometry().setFromPoints([new V3(), new V3(0, 1, 0)]), new THREE.LineBasicMaterial({ color: 0xe8eeff, fog: false, transparent: true }));
  sky.bolt.visible = false; sky.bolt.frustumCulled = false; scene.add(sky.bolt);
  return sky;
}

// ---- Strips along the road: a generic builder ------------------------------------------------------
// cross(i) returns [[offset (half-widths, signed, left to right), height (m), r, g, b, u], ...]
function ribbon(T, cross, opts = {}) {
  const N = T.N, pos = [], col = [], uv = [], idx = [];
  let M = 0, row = 0;
  const vScale = opts.v || 6;
  const keep = opts.keep || (() => true);
  for (let i = 0; i <= N; i++) {
    const ii = i % N, pts = cross(ii);
    M = pts.length;
    for (const p of pts) {
      const o = p[0];
      pos.push(T.PX[ii] + T.RX[ii] * o * HALF_M, T.PY[ii] + p[1], T.PZ[ii] + T.RZ[ii] * o * HALF_M);
      if (p[2] !== undefined) { if (opts.raw) col.push(p[2] / 255, p[3] / 255, p[4] / 255); else { _c.setRGB(p[2] / 255, p[3] / 255, p[4] / 255, THREE.SRGBColorSpace); col.push(_c.r, _c.g, _c.b); } }
      uv.push(p[5] !== undefined ? p[5] : (o * HALF_M) / vScale, (i * SEG_M) / vScale);
    }
    if (i > 0 && keep(ii) && keep((ii - 1 + N) % N)) {
      const a0 = (row - 1) * M, b0 = row * M;
      for (let k = 0; k < M - 1; k++) {
        const a = a0 + k, b = a + 1, c = b0 + k, d = c + 1;
        if (opts.flip) idx.push(a, c, b, b, c, d); else idx.push(a, b, c, b, d, c);
      }
    }
    row++;
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  if (col.length) g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(idx); g.computeVertexNormals(); g.computeBoundingSphere();
  return g;
}

// The ground: sand, grass and rock textures blended by the vertex weights the profile gives,
// with a broad noise so the tiling never shows
function groundMaterial() {
  const m = new THREE.MeshStandardMaterial({ map: TEX.sand, vertexColors: true, roughness: 0.95 });
  m.onBeforeCompile = sh => {
    sh.uniforms.grassMap = { value: TEX.grassT }; sh.uniforms.rockMap = { value: TEX.rock }; sh.uniforms.grainMap = { value: TEX.grain };
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <map_pars_fragment>', '#include <map_pars_fragment>\nuniform sampler2D grassMap; uniform sampler2D rockMap; uniform sampler2D grainMap;')
      .replace('#include <color_fragment>', '')
      .replace('#include <map_fragment>', `
        vec3 wgt = vColor.rgb; float rest = max(0.0, 1.0 - wgt.r - wgt.g - wgt.b);
        float macro = 0.72 + 0.34 * texture2D(grainMap, vMapUv * 0.06).r;
        vec4 sandC = texture2D(map, vMapUv); vec4 grassC = texture2D(grassMap, vMapUv * 2.5); vec4 rockC = texture2D(rockMap, vMapUv * 0.7);
        vec4 wetC = sandC * vec4(0.4, 0.5, 0.52, 1.0);
        diffuseColor *= (sandC * wgt.r + grassC * wgt.g + rockC * wgt.b + wetC * rest) * macro;`);
  };
  return m;
}

// ---- One track's world -----------------------------------------------------------------------------
function getWorld(ti) { return W3.worlds[ti] || (W3.worlds[ti] = buildWorld(ti)); }
function buildWorld(ti) {
  const T = getTrack(ti), scene = new THREE.Scene(), N = T.N, sea = T.sea;
  const world = { T, scene, ti, dyn: [] };
  scene.fog = new THREE.FogExp2(0xcfeaff, 0.001);
  world.sky = buildSky(scene);
  // Lights
  world.hemi = new THREE.HemisphereLight(0xbfe6ff, 0x9a8a6a, 1.2); scene.add(world.hemi);
  const sun = new THREE.DirectionalLight(0xfff3d6, 3); sun.castShadow = !CHEAP;
  sun.shadow.mapSize.set(2048, 2048); const sc = sun.shadow.camera; sc.left = -45; sc.right = 45; sc.top = 45; sc.bottom = -45; sc.near = 1; sc.far = 300;
  sun.shadow.bias = -0.0004; sun.shadow.normalBias = 0.03;
  scene.add(sun); scene.add(sun.target); world.sun = sun;
  world.tunnelLight = new THREE.PointLight(0xffc878, 0, 40, 1.4); scene.add(world.tunnelLight);
  world.headlight = new THREE.SpotLight(0xfff1d6, 0, 90, 0.5, 0.45, 1.2); scene.add(world.headlight); scene.add(world.headlight.target);
  // Ocean
  const water = TEX.water.clone(); water.needsUpdate = true; water.repeat.set(260, 260);
  world.seaMat = new THREE.MeshStandardMaterial({ color: 0x1fb0c4, roughness: 0.08, metalness: 0.05, normalMap: water, normalScale: new THREE.Vector2(0.35, 0.35), envMapIntensity: 1.2 });
  const ocean = new THREE.Mesh(new THREE.PlaneGeometry(16000, 16000, 1, 1), world.seaMat);
  ocean.rotation.x = -Math.PI / 2; ocean.position.set(T.center[0], 0, T.center[1]); ocean.receiveShadow = true; scene.add(ocean);
  // The island floor inside the loop
  const shape = new THREE.Shape(); for (let i = 0; i < N; i += 6) { const x = T.PX[i], z = T.PZ[i]; i ? shape.lineTo(x, -z) : shape.moveTo(x, -z); }
  const floorG = new THREE.ShapeGeometry(shape, 2); floorG.rotateX(-Math.PI / 2);
  const fuv = floorG.attributes.uv; for (let i = 0; i < fuv.count; i++) fuv.setXY(i, fuv.getX(i) / 3, fuv.getY(i) / 3);
  const floorMat = new THREE.MeshStandardMaterial({ map: TEX.grassT, roughness: 1 });
  const floor = new THREE.Mesh(floorG, floorMat); floor.position.y = 1.42; floor.receiveShadow = true; scene.add(floor);
  // Ground on both sides
  const groundMat = groundMaterial();
  for (const side of [1, -1]) {
    const g = ribbon(T, i => {
      const pr = profile(T, i, side, PROF_B), out = [];
      const order = side > 0 ? [0, 1, 2, 3, 4, 5, 6, 7] : [7, 6, 5, 4, 3, 2, 1, 0];
      for (const k of order) out.push([side * pr[k][0], pr[k][1], pr[k][2][0], pr[k][2][1], pr[k][2][2]]);
      return out;
    }, { v: 7, raw: true });
    const m = new THREE.Mesh(g, groundMat); m.receiveShadow = true; scene.add(m);
  }
  // Foam where the island meets the sea
  const foamTex = TEX.foam.clone(); foamTex.needsUpdate = true;
  world.foamMat = new THREE.MeshStandardMaterial({ map: foamTex, transparent: true, depthWrite: false, roughness: 0.6, opacity: 0.9, polygonOffset: true, polygonOffsetFactor: -2 });
  const foamG = ribbon(T, i => {
    const pr = profile(T, i, sea, PROF_B);
    let cross = pr[5][0];
    for (let k = 1; k < 8; k++) if (pr[k][1] + T.PY[i] <= 0.02) { const a = pr[k - 1], b = pr[k], t = (a[1] + T.PY[i]) / Math.max(1e-3, a[1] - b[1]); cross = lerp(a[0], b[0], t); break; }
    const pts = [[cross - 0.25, -T.PY[i] + 0.05, 255, 255, 255, 0], [cross + 0.15, -T.PY[i] + 0.05, 255, 255, 255, 0.5], [cross + 0.6, -T.PY[i] + 0.05, 255, 255, 255, 1]];
    return sea > 0 ? pts : pts.map(p => [-p[0], p[1], p[2], p[3], p[4], 1 - p[5]]).reverse();
  }, { v: 14 });
  scene.add(new THREE.Mesh(foamG, world.foamMat));
  // The road, kerbs and promenade
  world.roadMat = new THREE.MeshStandardMaterial({ map: TEX.asphalt, normalMap: TEX.asphaltN, normalScale: new THREE.Vector2(0.5, 0.5), roughness: 0.85, metalness: 0, envMapIntensity: 0.6 });
  const road = new THREE.Mesh(ribbon(T, () => [[-1, 0, undefined, 0, 0, 0], [0, 0.0, undefined, 0, 0, 0.5], [1, 0, undefined, 0, 0, 1]], { v: 12 }), world.roadMat);
  road.receiveShadow = true; scene.add(road);
  const rumbleMat = new THREE.MeshStandardMaterial({ map: TEX.rumble, roughness: 0.7 });
  for (const s of [-1, 1]) {
    const pts = s > 0 ? [[1.0, 0.0, undefined, 0, 0, 0], [1.1, 0.045, undefined, 0, 0, 1]] : [[-1.1, 0.045, undefined, 0, 0, 0], [-1.0, 0.0, undefined, 0, 0, 1]];
    const m = new THREE.Mesh(ribbon(T, () => pts, { v: 3.6 }), rumbleMat); m.receiveShadow = true; scene.add(m);
  }
  const walkMat = new THREE.MeshStandardMaterial({ map: TEX.wave, vertexColors: true, roughness: 0.75 });
  for (const s of [-1, 1]) {
    const m = new THREE.Mesh(ribbon(T, i => {
      const w = T.prm.walk[i], a = 1.1 + w, wh = w > 0.03 ? 0.18 : 0.03, z = T.segments[i].zone.id;
      const c = z === 'orla' ? [255, 255, 255] : z === 'tunel' ? [160, 160, 160] : [235, 205, 160];
      const pts = [[1.1, 0.045, ...c, 0], [1.1, wh, ...c, 0.02], [a, wh, ...c, w * 2.4]];
      return s > 0 ? pts : pts.map(p => [-p[0], p[1], p[2], p[3], p[4], p[5]]).reverse();
    }, { v: 3 }), walkMat);
    m.receiveShadow = true; scene.add(m);
  }
  // Start line
  const chk = canvasTex(256, 32, (g, w, h) => { for (let x = 0; x < 16; x++) for (let y = 0; y < 2; y++) { g.fillStyle = (x + y) % 2 ? '#111' : '#f4f4f4'; g.fillRect(x * 16, y * 16, 16, 16); } });
  const line = new THREE.Mesh(new THREE.PlaneGeometry(HALF_M * 2, 1.8), new THREE.MeshStandardMaterial({ map: chk, roughness: 0.6, polygonOffset: true, polygonOffsetFactor: -2 }));
  line.rotation.set(-Math.PI / 2, 0, 0); const lg = new THREE.Group(); lg.add(line);
  lg.position.set(T.PX[0], T.PY[0] + 0.01, T.PZ[0]); lg.rotation.y = -T.HD[0]; scene.add(lg);
  // Puddles
  const pud = [];
  for (const s of T.segments) if (s.puddle !== null && !s.tunnel) {
    const g = new THREE.CircleGeometry(1, 20); g.rotateX(-Math.PI / 2); g.scale(1.8, 1, 3.2); g.rotateY(-T.HD[s.index]);
    g.translate(T.PX[s.index] + T.RX[s.index] * s.puddle * HALF_M, T.PY[s.index] + 0.02, T.PZ[s.index] + T.RZ[s.index] * s.puddle * HALF_M);
    pud.push(g);
  }
  world.puddleMat = new THREE.MeshStandardMaterial({ color: 0x1a2028, roughness: 0.02, metalness: 0.9, transparent: true, opacity: 0, polygonOffset: true, polygonOffsetFactor: -3 });
  if (pud.length) { world.puddles = new THREE.Mesh(mergeGeos(pud), world.puddleMat); scene.add(world.puddles); }
  // Guardrail along the cliffs
  const railMat = MAT.metal;
  const railKeep = i => T.prm.cliff[i] > 0.45 && T.prm.mount[i] < 0.4;
  const rg = ribbon(T, () => (sea > 0 ? [[1.2, 0.5, undefined, 0, 0, 0], [1.2, 0.85, undefined, 0, 0, 1]] : [[-1.2, 0.85, undefined, 0, 0, 0], [-1.2, 0.5, undefined, 0, 0, 1]]), { keep: railKeep, flip: true });
  const rail = new THREE.Mesh(rg, new THREE.MeshStandardMaterial({ color: 0xc5cad1, metalness: 0.85, roughness: 0.3, side: THREE.DoubleSide })); rail.castShadow = true; scene.add(rail);
  const postM = []; for (let i = 0; i < N; i += 3) if (railKeep(i)) postM.push(i);
  if (postM.length) {
    const im = new THREE.InstancedMesh(cyl(0.06, 0.06, 0.85, 6).translate(0, 0.42, 0), MAT.pole, postM.length);
    postM.forEach((i, n) => { _m4.makeTranslation(T.PX[i] + T.RX[i] * sea * 1.22 * HALF_M, T.PY[i], T.PZ[i] + T.RZ[i] * sea * 1.22 * HALF_M); im.setMatrixAt(n, _m4); });
    im.computeBoundingSphere(); scene.add(im);
  }
  buildTunnels(world);
  buildGantry(world);
  buildProps(world);
  buildLife(world);
  // Glows (lamps and windows at night), car lights, rain, particles
  world.glow = makeGlowPoints(world.glowPts, 0xffc878, 9);
  scene.add(world.glow);
  world.carGlow = makeDynGlow(64); scene.add(world.carGlow.points);
  world.rain = makeRain(); scene.add(world.rain.lines);
  world.smoke = new Particles(1400, false); world.fire = new Particles(600, true);
  scene.add(world.smoke.points); scene.add(world.fire.points);
  world.envScene = new THREE.Scene(); world.envSky = new THREE.Mesh(new THREE.SphereGeometry(100, 32, 16), world.sky.mat); world.envScene.add(world.envSky);
  world.envAt = -1; world.tunK = 0;
  return world;
}

function buildTunnels(world) {
  const T = world.T, N = T.N, segs = T.segments;
  const inner = [], outer = [], NA = 14;
  for (let k = 0; k <= NA; k++) { const a = (k / NA) * Math.PI; inner.push([Math.cos(a), Math.sin(a)]); }
  const concrete = new THREE.MeshStandardMaterial({ map: TEX.concrete, roughness: 0.9, side: THREE.DoubleSide });
  const rockM = new THREE.MeshStandardMaterial({ color: 0x86725a, roughness: 1, flatShading: true, side: THREE.DoubleSide });
  const lampG = [], keepT = i => segs[i].tunnel;
  const ig = ribbon(T, i => inner.map(([c, s], k) => [c * TUN_W, s * TUN_H, undefined, 0, 0, k / NA * 4]), { keep: keepT, v: 4 });
  world.scene.add(new THREE.Mesh(ig, concrete));
  const og = ribbon(T, i => inner.slice().reverse().map(([c, s], k) => [c * (TUN_W + 0.6 + 0.15 * noise1(i * 3 + k * 7)), s * (TUN_H + 5 + 2 * noise1(i + k * 11)), undefined, 0, 0, k / NA]), { keep: keepT });
  const outerMesh = new THREE.Mesh(og, rockM); outerMesh.castShadow = true; world.scene.add(outerMesh);
  // Portals at both ends: rock ring around a concrete frame
  for (let i = 0; i < N; i++) {
    const s = segs[i], start = s.tunnelStart, end = s.tunnel && !segs[(i + 1) % N].tunnel;
    if (!start && !end) continue;
    const ii = end ? (i + 1) % N : i, pos = [], idx = [];
    const ring = (sx, sy) => inner.map(([c, sn]) => [T.PX[ii] + T.RX[ii] * c * sx * HALF_M, T.PY[ii] + sn * sy, T.PZ[ii] + T.RZ[ii] * c * sx * HALF_M]);
    const r0 = ring(TUN_W, TUN_H), r1 = ring(TUN_W + 0.25, TUN_H + 1.6), r2 = ring(TUN_W + 2.5, TUN_H + 12);
    for (const r of [r0, r1, r2]) for (const p of r) pos.push(...p);
    const M = NA + 1;
    for (let band = 0; band < 2; band++) for (let k = 0; k < NA; k++) { const a = band * M + k, b = a + 1, c = a + M, d = c + 1; idx.push(a, b, c, b, d, c); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals();
    const uv = new Float32Array((pos.length / 3) * 2); g.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
    g.clearGroups(); g.addGroup(0, NA * 6, 0); g.addGroup(NA * 6, NA * 6, 1);
    world.scene.add(new THREE.Mesh(g, [concrete, rockM]));
  }
  for (let i = 0; i < N; i += 5) if (segs[i].tunnel) {
    const b = new THREE.BoxGeometry(0.5, 0.08, 2.4); b.rotateY(-T.HD[i]);
    b.translate(T.PX[i], T.PY[i] + TUN_H - 0.15, T.PZ[i]); lampG.push(b);
    for (const s of [-1, 1]) { const b2 = new THREE.BoxGeometry(0.06, 0.25, 1.2); b2.rotateY(-T.HD[i]); b2.translate(T.PX[i] + T.RX[i] * s * (TUN_W - 0.02) * HALF_M, T.PY[i] + 1.2, T.PZ[i] + T.RZ[i] * s * (TUN_W - 0.02) * HALF_M); lampG.push(b2); }
  }
  if (lampG.length) {
    world.tunLampMat = new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: 0xffcf88, emissiveIntensity: 3 });
    world.scene.add(new THREE.Mesh(mergeGeos(lampG), world.tunLampMat));
  }
}
function buildGantry(world) {
  const T = world.T, g = new THREE.Group(), span = 1.32 * HALF_M;
  for (const s of [-1, 1]) { const p = new THREE.Mesh(rbox(0.7, 7, 0.7, 0.08), MAT.paintWhite); p.position.set(s * span, 3.5, 0); p.castShadow = true; g.add(p); }
  const ban = new THREE.Mesh(new THREE.BoxGeometry(span * 2 + 0.8, 1.9, 0.4), [MAT.dark, MAT.dark, MAT.dark, MAT.dark, MAT.gantry, MAT.gantry]);
  ban.position.y = 6.6; ban.castShadow = true; g.add(ban);
  g.position.set(T.PX[0], T.PY[0], T.PZ[0]); g.rotation.y = -T.HD[0]; world.scene.add(g);
}
// Props: one instanced mesh per kind and material
function buildProps(world) {
  const T = world.T, segs = T.segments, sea = T.sea, R = makeRng(T.def.seed + 7), at = {};
  const lists = {}; world.glowPts = [];
  const q = new THREE.Quaternion(), scl = new V3(), pos = new V3(), up = new V3(0, 1, 0);
  const placed = []; // [x, z, r] of everything standing, so nothing stands inside another
  for (const s of segs) for (const sp of s.sprites) {
    if (sp.t === 'post' || !PROP_KINDS[sp.t]) continue;
    const kind = sp.t, floats = PROP_KINDS[kind][3];
    trackToWorld(T, s.index * SEG_LEN, sp.o, at, true);
    const pr = PROP_R[kind] || 1;
    if (pr > 0) {
      let clash = false;
      for (const q2 of placed) { const dx = q2[0] - at.x, dz = q2[2] - at.z; if (dx * dx + dz * dz < (pr + q2[1]) * (pr + q2[1])) { clash = true; break; } }
      if (!clash && !floats && !/^rock|^cliff/.test(kind)) {
        const ga = groundAt(T, s.index, sp.o - 0.15), gb = groundAt(T, s.index, sp.o + 0.15);
        if (Math.abs(gb - ga) > 0.9) clash = true; // too steep to stand on
      }
      if (clash) { sp.skip = true; continue; }
      placed.push([at.x, pr, at.z]);
    }
    const h = at.h, side = Math.sign(sp.o) || 1;
    let yaw = Math.atan2(-side * T.RX[s.index], -side * T.RZ[s.index]);
    let k = 1;
    if (/^palm|^rock|^grass|^umb|^cliff/.test(kind)) { yaw = R() * TAU; k = 0.85 + R() * 0.3; }
    if (/^chev/.test(kind)) yaw = -h;
    if (/^bill/.test(kind)) yaw = -h - side * 0.5;
    if (/^sail|^boat/.test(kind)) yaw = -h + (R() - 0.5) * 0.8 + (kind[0] === 's' ? Math.PI / 2 : 0);
    const y = floats ? 0 : at.y;
    pos.set(at.x, y - (kind.startsWith('cliff') ? 2 : 0), at.z); q.setFromAxisAngle(up, yaw); scl.set(k, k, k);
    _m4.compose(pos, q, scl);
    (lists[kind] = lists[kind] || []).push(_m4.clone());
    const lp = PROP_KINDS[kind][2];
    if (lp) for (const p of lp) { _v.set(p[0], p[1], p[2]).applyMatrix4(_m4); world.glowPts.push(_v.x, _v.y, _v.z); }
    if (kind === 'lighthouse') world.lighthouse = pos.clone().add(new V3(0, 19.6 * k, 0));
  }
  for (const s of segs) if (s.sprites.some(sp => sp.skip)) s.sprites = s.sprites.filter(sp => !sp.skip); // and nothing collides with what was not placed
  for (const kind in lists) {
    const mats = lists[kind], geos = propGeos(kind);
    for (const [key, geo] of geos) {
      const m = new THREE.InstancedMesh(geo, MAT[key], mats.length);
      mats.forEach((mm, i) => m.setMatrixAt(i, mm));
      m.castShadow = !/grass|net|sail|jib|towel/.test(key); m.receiveShadow = true;
      m.computeBoundingSphere(); world.scene.add(m);
    }
  }
  if (world.lighthouse) {
    const beamG = new THREE.ConeGeometry(9, 150, 24, 1, true); beamG.translate(0, -75, 0); beamG.rotateZ(Math.PI / 2);
    world.beamMat = new THREE.MeshBasicMaterial({ color: 0xfff0c0, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, fog: false });
    const b = new THREE.Group(); const b1 = new THREE.Mesh(beamG, world.beamMat), b2 = new THREE.Mesh(beamG, world.beamMat); b2.rotation.y = Math.PI;
    b.add(b1); b.add(b2); b.position.copy(world.lighthouse); world.beam = b; world.scene.add(b);
  }
}

// ---- Glow points (additive sprites that grow with distance) and particles ----------------------
const PT_VS = `attribute float size; attribute vec4 pcol; varying vec4 vC; uniform float scale;
void main(){ vC = pcol; vec4 mv = modelViewMatrix * vec4(position, 1.0); gl_PointSize = clamp(size * scale / -mv.z, 0.0, 512.0); gl_Position = projectionMatrix * mv; }`;
const PT_FS = `uniform sampler2D map; uniform float opacity; varying vec4 vC;
void main(){ vec4 t = texture2D(map, gl_PointCoord); gl_FragColor = vec4(vC.rgb, vC.a * t.a * opacity);
  #include <colorspace_fragment>
}`;
function pointsMaterial(additive) {
  return new THREE.ShaderMaterial({
    uniforms: { map: { value: TEX.soft }, scale: { value: 600 }, opacity: { value: 1 } },
    vertexShader: PT_VS, fragmentShader: PT_FS, transparent: true, depthWrite: false,
    blending: additive ? THREE.AdditiveBlending : THREE.NormalBlending,
  });
}
function makeGlowPoints(pts, color, size) {
  const n = pts.length / 3, g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pts.length ? pts : [0, -999, 0], 3));
  srgb(hex2rgb('#' + color.toString(16).padStart(6, '0')), _c);
  const col = [], sz = []; for (let i = 0; i < Math.max(1, n); i++) { col.push(_c.r, _c.g, _c.b, 1); sz.push(size); }
  g.setAttribute('pcol', new THREE.Float32BufferAttribute(col, 4)); g.setAttribute('size', new THREE.Float32BufferAttribute(sz, 1));
  const p = new THREE.Points(g, pointsMaterial(true)); p.frustumCulled = false; return p;
}
function makeDynGlow(max) {
  const g = new THREE.BufferGeometry();
  const pos = new Float32Array(max * 3), col = new Float32Array(max * 4), sz = new Float32Array(max);
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('pcol', new THREE.BufferAttribute(col, 4)); g.setAttribute('size', new THREE.BufferAttribute(sz, 1));
  const points = new THREE.Points(g, pointsMaterial(true)); points.frustumCulled = false;
  return { points, pos, col, sz, n: 0, max,
    reset() { this.n = 0; },
    add(x, y, z, r, gg, b, a, s) { if (this.n >= this.max) return; const i = this.n++; pos.set([x, y, z], i * 3); col.set([r, gg, b, a], i * 4); sz[i] = s; },
    flush() { g.setDrawRange(0, this.n); g.attributes.position.needsUpdate = g.attributes.pcol.needsUpdate = g.attributes.size.needsUpdate = true; },
  };
}
class Particles {
  constructor(max, additive) {
    this.max = max; this.n = 0;
    this.p = new Float32Array(max * 3); this.v = new Float32Array(max * 3); this.c = new Float32Array(max * 4);
    this.s = new Float32Array(max); this.life = new Float32Array(max); this.maxLife = new Float32Array(max);
    this.grow = new Float32Array(max); this.grav = new Float32Array(max); this.a0 = new Float32Array(max);
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(this.p, 3)); g.setAttribute('pcol', new THREE.BufferAttribute(this.c, 4)); g.setAttribute('size', new THREE.BufferAttribute(this.s, 1));
    this.g = g; this.points = new THREE.Points(g, pointsMaterial(additive)); this.points.frustumCulled = false;
  }
  emit(x, y, z, vx, vy, vz, life, size, col, alpha, grow = 0, grav = 0) {
    if (this.n >= this.max) return; const i = this.n++;
    this.p[i * 3] = x; this.p[i * 3 + 1] = y; this.p[i * 3 + 2] = z; this.v[i * 3] = vx; this.v[i * 3 + 1] = vy; this.v[i * 3 + 2] = vz;
    this.c[i * 4] = col.r; this.c[i * 4 + 1] = col.g; this.c[i * 4 + 2] = col.b; this.c[i * 4 + 3] = alpha;
    this.s[i] = size; this.life[i] = this.maxLife[i] = life; this.grow[i] = grow; this.grav[i] = grav; this.a0[i] = alpha;
  }
  update(dt) {
    let i = 0;
    while (i < this.n) {
      this.life[i] -= dt;
      if (this.life[i] <= 0) { this.copy(this.n - 1, i); this.n--; continue; }
      const k = this.life[i] / this.maxLife[i];
      this.v[i * 3 + 1] -= this.grav[i] * dt;
      for (let a = 0; a < 3; a++) { this.v[i * 3 + a] *= 1 - 1.2 * dt; this.p[i * 3 + a] += this.v[i * 3 + a] * dt; }
      this.s[i] += this.grow[i] * dt; this.c[i * 4 + 3] = this.a0[i] * k;
      i++;
    }
    this.g.setDrawRange(0, this.n);
    this.g.attributes.position.needsUpdate = this.g.attributes.pcol.needsUpdate = this.g.attributes.size.needsUpdate = true;
  }
  copy(from, to) {
    for (let a = 0; a < 3; a++) { this.p[to * 3 + a] = this.p[from * 3 + a]; this.v[to * 3 + a] = this.v[from * 3 + a]; }
    for (let a = 0; a < 4; a++) this.c[to * 4 + a] = this.c[from * 4 + a];
    this.s[to] = this.s[from]; this.life[to] = this.life[from]; this.maxLife[to] = this.maxLife[from];
    this.grow[to] = this.grow[from]; this.grav[to] = this.grav[from]; this.a0[to] = this.a0[from];
  }
  clear() { this.n = 0; this.g.setDrawRange(0, 0); }
}
function makeRain() {
  const NR = 2600, pos = new Float32Array(NR * 6), drops = new Float32Array(NR * 3), R = makeRng(31);
  for (let i = 0; i < NR; i++) { drops[i * 3] = (R() - 0.5) * 70; drops[i * 3 + 1] = R() * 28; drops[i * 3 + 2] = (R() - 0.5) * 70; }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  const lines = new THREE.LineSegments(g, new THREE.LineBasicMaterial({ color: 0xb8c6d6, transparent: true, opacity: 0.5, depthWrite: false }));
  lines.frustumCulled = false;
  return { lines, pos, drops, NR, g };
}
function updateRain(world, dt, cam, vel, amount) {
  const r = world.rain, n = Math.floor(r.NR * clamp(amount / 1.4, 0, 1));
  r.lines.visible = n > 0; if (!n) return;
  for (let i = 0; i < n; i++) {
    let y = r.drops[i * 3 + 1] - 22 * dt; if (y < 0) y += 28; r.drops[i * 3 + 1] = y;
    let x = r.drops[i * 3] - vel.x * dt * 0.0 + 2 * dt, z = r.drops[i * 3 + 2];
    if (x > 35) x -= 70; r.drops[i * 3] = x;
    const wx = cam.x + wrapv(x - cam.x + 35, 70) - 35, wz = cam.z + wrapv(z - cam.z + 35, 70) - 35, wy = cam.y - 8 + y;
    r.pos.set([wx, wy, wz, wx - vel.x * 0.03 - 0.05, wy + 0.55, wz - vel.z * 0.03], i * 6);
  }
  r.g.setDrawRange(0, n * 2); r.g.attributes.position.needsUpdate = true;
}
function makeBolt3D(world, cam, fwd) {
  const pts = [], R = Math.random, base = new V3(cam.x + fwd.x * 700 + (R() - 0.5) * 600, 0, cam.z + fwd.z * 700 + (R() - 0.5) * 600);
  let x = 0, z = 0;
  for (let y = 520; y > 0; y -= 25 + R() * 30) { pts.push(new V3(base.x + x, y, base.z + z)); x += (R() - 0.5) * 60; z += (R() - 0.5) * 30; }
  pts.push(new V3(base.x + x, 0, base.z + z));
  world.sky.bolt.geometry.dispose(); world.sky.bolt.geometry = new THREE.BufferGeometry().setFromPoints(pts);
}

// ---- Weather onto the world --------------------------------------------------------------------
const SUN_AZ = 0.7;
function sunDirFor(P, out) {
  const elev = lerp(55, 4, clamp((P.sunY - 0.2) / 0.25, 0, 1)) * Math.PI / 180;
  return out.set(Math.cos(elev) * Math.sin(SUN_AZ), Math.sin(elev), -Math.cos(elev) * Math.cos(SUN_AZ));
}
function applyWeather(world, P, time, focus, inTunnel, dt) {
  const sky = world.sky, u = sky.mat.uniforms;
  srgb(P.skyTop, u.top.value); srgb(P.skyBot, u.bot.value); srgb(P.sunCol, u.sunCol.value);
  sunDirFor(P, u.sunDir.value); u.sunAmt.value = P.sun * (1 - P.cloudGrey * 0.7);
  sky.stars.material.opacity = P.stars; sky.moon.material.opacity = P.moon; sky.moon.visible = P.moon > 0.02;
  for (const [white, grey, f] of sky.clouds) {
    const on = f < P.clouds ? 1 : 0;
    white.material.opacity = on * (1 - P.cloudGrey) * 0.95; grey.material.opacity = on * P.cloudGrey * 0.95;
    white.visible = white.material.opacity > 0.01; grey.visible = grey.material.opacity > 0.01;
    const b = 0.35 + 0.65 * P.light; white.material.color.setScalar(b); grey.material.color.setScalar(b);
  }
  world.scene.fog.color.copy(srgb(P.fogCol, _c)); world.scene.fog.density = 0.0006 + P.fog * 0.0019;
  world.tunK += ((inTunnel ? 1 : 0) - world.tunK) * Math.min(1, dt * 4);
  const tk = 1 - world.tunK * 0.85;
  const sun = world.sun, sd = sunDirFor(P, _v);
  if (P.night > 0.5) sd.set(-0.42, 0.62, -0.56).normalize();
  sun.position.set(focus.x + sd.x * 150, focus.y + sd.y * 150, focus.z + sd.z * 150); sun.target.position.copy(focus);
  sun.intensity = (0.12 + 2.9 * P.light * (0.3 + 0.7 * P.sun)) * tk;
  sun.color.copy(P.night > 0.5 ? _c.set(0x9ab0ff) : srgb(P.sunCol, _c));
  world.hemi.intensity = (0.25 + 1.3 * P.light) * tk;
  world.hemi.color.copy(srgb(mixRgb(P.skyTop, [255, 255, 255], 0.45), _c)); world.hemi.groundColor.copy(srgb(mixRgb([150, 130, 100], P.fogCol, 0.3), _c));
  world.tunnelLight.intensity = world.tunK * 260; world.tunnelLight.position.set(focus.x, focus.y + 5, focus.z);
  srgb(P.seaNear, world.seaMat.color);
  world.seaMat.normalMap.offset.set(time * 0.004, time * 0.011);
  world.foamMat.map.offset.set(Math.sin(time * 0.9) * 0.18, time * 0.02); world.foamMat.opacity = 0.75 + 0.2 * Math.sin(time * 0.9);
  world.roadMat.roughness = lerp(0.85, 0.22, P.wet); world.roadMat.color.setScalar(lerp(1, 0.55, P.wet)); world.roadMat.envMapIntensity = lerp(0.3, 1.6, P.wet);
  world.puddleMat.opacity = P.wet * 0.85;
  const nightK = clamp((P.night - 0.15) / 0.6, 0, 1);
  MAT.bulb.emissiveIntensity = 0.2 + nightK * 6; MAT.lightGlass.emissiveIntensity = 0.4 + nightK * 5;
  for (const m of MAT.night) m.emissiveIntensity = nightK * 1.4;
  world.glow.material.uniforms.opacity.value = nightK * 0.9;
  if (world.beam) { world.beamMat.opacity = nightK * 0.22; world.beam.rotation.y = time * 0.9; }
  if (world.tunLampMat) world.tunLampMat.emissiveIntensity = 3;
  W3.renderer.toneMappingExposure = 1.0 + world.tunK * 0.35 + (1 - P.light) * 0.25;
  // Reflections follow the sky: rebuilt when the weather has moved enough
  const key = P.light * 10 + P.sunY * 3 + P.cloudGrey * 2 + P.fog;
  if (world.envAt < 0 || Math.abs(key - world.envAt) > 0.08) {
    if (world.envRT) world.envRT.dispose();
    world.envRT = W3.pmrem.fromScene(world.envScene, 0.04);
    world.scene.environment = world.envRT.texture; world.envAt = key;
  }
}

// ---- The garage: the cars on a turning platform ----------------------------------------------------
function buildGarage() {
  const scene = new THREE.Scene(), G = { scene, cars: [] };
  scene.background = canvasTex(2048, 1024, (g, w, h) => {
    const gr = g.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, '#1b1f4a'); gr.addColorStop(0.55, '#ff8f5a'); gr.addColorStop(0.62, '#ffcf8a'); gr.addColorStop(0.62, '#21456e'); gr.addColorStop(1, '#0e2038');
    g.fillStyle = gr; g.fillRect(0, 0, w, h);
    g.globalAlpha = 0.9; circ(g, w * 0.7, h * 0.58, 130, '#ffe1a0'); g.globalAlpha = 1;
    g.filter = 'brightness(0.15) saturate(0.4)';
    for (const [x, s, img] of [[160, 1, 'palmB'], [480, 0.8, 'palmA'], [1720, 1.1, 'palmC'], [1920, 0.7, 'palmB']]) { g.save(); g.translate(x, h * 0.64); g.scale(s * 0.9, s * 0.9); g.drawImage(PROPS[img].img, -240, -640); g.restore(); }
    g.filter = 'none';
  });
  scene.environment = W3.pmrem.fromScene(new THREE.RoomEnvironment(), 0.04).texture; scene.environmentIntensity = 0.45;
  const key = new THREE.DirectionalLight(0xfff0dd, 2.2); key.position.set(5, 8, 4); key.castShadow = !CHEAP; key.shadow.mapSize.set(2048, 2048);
  Object.assign(key.shadow.camera, { left: -6, right: 6, top: 6, bottom: -6 }); scene.add(key);
  const rim = new THREE.DirectionalLight(0x9ad8ff, 1.6); rim.position.set(-6, 4, -6); scene.add(rim);
  scene.add(new THREE.HemisphereLight(0xcfe6ff, 0x3a2a20, 0.8));
  const floor = new THREE.Mesh(new THREE.CircleGeometry(30, 64), new THREE.MeshStandardMaterial({ color: 0x1a2232, roughness: 0.35, metalness: 0.4 }));
  floor.rotation.x = -Math.PI / 2; floor.receiveShadow = true; scene.add(floor);
  G.table = new THREE.Group(); scene.add(G.table);
  const disc = new THREE.Mesh(cyl(3.6, 3.7, 0.16, 64), new THREE.MeshStandardMaterial({ color: 0x2a3245, roughness: 0.25, metalness: 0.7 }));
  disc.position.y = 0.08; disc.receiveShadow = true; G.table.add(disc); G.disc = disc;
  const ring = new THREE.Mesh(new THREE.TorusGeometry(3.66, 0.035, 8, 96), new THREE.MeshStandardMaterial({ color: 0x22d3c5, emissive: 0x22d3c5, emissiveIntensity: 2 }));
  ring.rotation.x = Math.PI / 2; ring.position.y = 0.16; scene.add(ring); G.ring = ring;
  for (let mi = 0; mi < CAR_IDS.length; mi++) {
    const c = createCar(mi, CAR_COLORS[0].c, false); c.root.position.y = 0.16; c.root.visible = false;
    c.shadow.visible = false; G.table.add(c.root); G.cars.push(c);
  }
  W3.garage = G; return G;
}
function garageShow(mi, color, time, figures) {
  const G = W3.garage || buildGarage(), cam = W3.camera;
  G.cars.forEach((c, i) => {
    c.root.visible = figures || i === mi;
    if (figures) { c.root.position.set((i - (G.cars.length - 1) / 2) * 2.6, 0.16, 0); c.root.rotation.y = Math.PI + 0.75; setCarColor(c, CAR_COLORS[i].c); }
    else { c.root.position.set(0, 0.16, 0); c.root.rotation.y = 0; }
    animateCar(c, 0, 0, 0, false, 0.2);
  });
  if (!figures) setCarColor(G.cars[mi], color);
  if (!G.obstacles && figures) { G.obstacles = obstacleShowcase(); G.scene.add(G.obstacles); G.obstacles.traverse(o => { if (o.isMesh) o.castShadow = true; }); }
  if (G.obstacles) {
    G.obstacles.visible = figures;
    for (const o of G.obstacles.userData.items) if (o.userData.spin) { const it = o.getObjectByName('item'); if (it) it.rotation.y = time * 1.2 + o.position.x; }
  }
  G.disc.visible = G.ring.visible = !figures;
  if (figures) G.table.rotation.y = 0;
  if (figures) {
    G.cars.forEach((c, i) => c.root.position.set((i - (G.cars.length - 1) / 2) * 3.6, 0.16, -3.4));
    cam.fov = 42; cam.position.set(0, 7.8, 21.5); cam.lookAt(0, 0.1, 0.2); cam.clearViewOffset();
  } else {
    G.table.rotation.y = time * 0.35;
    cam.fov = 30;
    cam.position.set(0, 3.0, 12.5); cam.lookAt(0, 0.55 + (mi === 4 ? 0.55 : mi === 5 ? 0.25 : 0), 0);
    cam.setViewOffset(W, H, -130, 95, W, H);
  }
  cam.updateProjectionMatrix();
  return G.scene;
}

// ---- Overlay effects drawn on the 2D canvas over the 3D view -----------------------------------
const LENS = [];
const ovr = makeRng(5150);
function updateLens(dt, P, sp, inTunnel) {
  if (P.rain > 0.02 && !inTunnel && ovr() < P.rain * 3 * dt) LENS.push({ x: ovr() * W, y: ovr() * H * 0.8, r: 4 + ovr() * 9, vy: 0, life: 2 + ovr() * 3 });
  for (let i = LENS.length - 1; i >= 0; i--) {
    const l = LENS[i]; l.life -= dt; l.vy += (8 + sp * 30) * dt; l.y += l.vy * dt;
    if (l.life <= 0 || l.y > H || inTunnel || P.rain < 0.02) LENS.splice(i, 1);
  }
}
function drawLens() {
  for (const l of LENS) {
    ctx.globalAlpha = 0.5 * Math.min(1, l.life);
    ell(ctx, l.x, l.y, l.r, l.r * 1.15, 'rgba(210,225,240,0.25)');
    ctx.strokeStyle = 'rgba(255,255,255,0.45)'; ctx.lineWidth = 1.2; ctx.beginPath(); ctx.ellipse(l.x, l.y, l.r, l.r * 1.15, 0, 0, TAU); ctx.stroke();
    circ(ctx, l.x - l.r * 0.35, l.y - l.r * 0.4, l.r * 0.25, 'rgba(255,255,255,0.8)');
  }
  ctx.globalAlpha = 1;
}
function drawSpeedLines(k) {
  if (k <= 0.01) return;
  ctx.strokeStyle = `rgba(255,255,255,${0.22 * k})`; ctx.lineWidth = 2; ctx.beginPath();
  for (let i = 0; i < 26; i++) {
    const a = ovr() * TAU, r0 = 360 + ovr() * 160, r1 = r0 + 90 + ovr() * 160;
    ctx.moveTo(W / 2 + Math.cos(a) * r0, H / 2 + Math.sin(a) * r0 * 0.6); ctx.lineTo(W / 2 + Math.cos(a) * r1, H / 2 + Math.sin(a) * r1 * 0.6);
  }
  ctx.stroke();
}
let VIGNETTE = null;
function drawVignette(k) {
  if (!VIGNETTE) {
    VIGNETTE = mk(W, H); const g = VIGNETTE.getContext('2d');
    const gr = g.createRadialGradient(W / 2, H / 2, H * 0.45, W / 2, H / 2, W * 0.72);
    gr.addColorStop(0, 'rgba(0,0,0,0)'); gr.addColorStop(1, 'rgba(0,0,0,0.45)'); g.fillStyle = gr; g.fillRect(0, 0, W, H);
  }
  ctx.globalAlpha = k; ctx.drawImage(VIGNETTE, 0, 0); ctx.globalAlpha = 1;
}
