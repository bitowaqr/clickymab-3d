// CLICKYMAB 3D — engine, world, combat, HUD, report.
(() => {
  'use strict';
  const { Sim, S } = SimLib, { T, SP } = Art, $ = (id) => document.getElementById(id);
  const SEC_PER_YEAR = 15, WALL_H = 1.4, EYE = 0.62, FOV = 1.2;
  const rand = Math.random, lerp = (a, b, t) => a + (b - a) * t, clamp = (x, a, b) => Math.max(a, Math.min(b, x));
  const gbp = (x) => '£' + Math.round(x).toLocaleString('en-GB');
  const sgn = (x, d = 2) => (x >= 0 ? '+' : '') + x.toFixed(d);

  // ================================================================ MAP
  const MW = 48, MH = 25, grid = new Uint8Array(MW * MH).fill(1);
  const carve = (x0, y0, x1, y1, v = 0) => { for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) grid[y * MW + x] = v; };
  carve(1, 2, 11, 22); carve(13, 6, 22, 18); carve(24, 2, 33, 22); carve(35, 9, 39, 15); carve(41, 5, 46, 19);
  for (const x of [12, 23]) { carve(x, 7, x, 8); carve(x, 11, x, 13); carve(x, 16, x, 17); }
  carve(34, 11, 34, 13); carve(40, 11, 40, 13);
  carve(14, 1, 21, 4); carve(12, 3, 13, 3); carve(22, 3, 23, 3); carve(17, 5, 18, 5);
  carve(14, 20, 21, 23); carve(12, 21, 13, 21); carve(22, 21, 23, 21); carve(17, 19, 18, 19);
  for (const [x, y] of [[15, 10], [20, 10], [15, 14], [20, 14]]) grid[y * MW + x] = 2;
  const solid = (x, z) => x < 0 || z < 0 || x >= MW || z >= MH || grid[(z | 0) * MW + (x | 0)] > 0;
  const blocked = (x, z, r) => solid(x - r, z - r) || solid(x + r, z - r) || solid(x - r, z + r) || solid(x + r, z + r);
  const zoneOf = (x, y) => (x <= 12 ? 0 : x <= 23 ? (y <= 5 ? 5 : y >= 19 ? 6 : 1) : x <= 34 ? 2 : x <= 40 ? 3 : 4);
  const ZONES = [
    { name: 'PFS WARD', wall: T.W_PFS, sign: T.W_PFS_SIGN, post: T.W_NICE, floor: T.F_PFS, ceil: T.C_PANEL, light: [0.72, 1.0, 0.86], map: '#0f5c50' },
    { name: 'CROSSING HALL', wall: T.W_HALL, sign: T.W_HALL_SIGN, post: T.W_HALL_SIGN, floor: T.F_HALL, ceil: T.C_PANEL, light: [1.0, 0.95, 0.7], map: '#5c5310' },
    { name: 'PD WARD', wall: T.W_PD, sign: T.W_PD_SIGN, post: T.W_REV, floor: T.F_PD, ceil: T.C_PANEL, light: [1.0, 0.74, 0.5], map: '#6b3a12' },
    { name: 'DEATH CORRIDOR', wall: T.W_GREY, sign: T.W_GREY_SIGN, post: T.W_GREY_SIGN, floor: T.F_GREY, ceil: T.C_MORGUE, light: [0.62, 0.64, 0.78], map: '#333a48' },
    { name: 'MORGUE', wall: T.W_MORGUE, sign: T.W_MORGUE_SIGN, post: T.W_MORGUE_SIGN, floor: T.F_MORGUE, ceil: T.C_MORGUE, light: [0.8, 0.55, 1.0], map: '#3b1d5c' },
    { name: 'PHARMACY', wall: T.W_PHARM, sign: T.W_PHARM, post: T.W_NICE, floor: T.F_WHITE, ceil: T.C_PANEL, light: [0.85, 0.92, 1.0], map: '#1e3a5c' },
    { name: 'BIOMARKER LAB', wall: T.W_LAB, sign: T.W_LAB, post: T.W_LAB, floor: T.F_WHITE, ceil: T.C_PANEL, light: [0.65, 1.0, 1.0], map: '#12525c' },
  ];
  const START = [21.5, 12.5, Math.PI];
  const LANES = [8.0, 12.5, 17.0];
  const VENTS = [[32.5, 3.5, 1], [32.5, 21.5, 1], [43.5, 7.5, 1], [43.5, 17.5, 1], [20.5, 22.5, 0.35], [20.5, 1.5, 0.35]];
  const BIO_SPOTS = [[17.5, 2.5], [17.5, 21.8], [29, 12.5], [37.5, 12.5], [6, 2.7], [18, 12.5], [29, 4], [29, 21], [43, 12.5]];
  const COFFEE = [[15, 1.7], [15, 23.3]];

  // ================================================================ GL
  const glc = $('gl'), ov = $('ov'), og = ov.getContext('2d');
  const gl = glc.getContext('webgl', { antialias: false, alpha: false });
  if (!gl) { document.body.innerHTML = '<p style="padding:40px;color:#fff">WebGL is required.</p>'; return; }
  const VS = `attribute vec3 aPos; attribute vec2 aUV; attribute vec3 aCol; attribute float aGlow;
    uniform mat4 uVP; varying vec2 vUV; varying vec3 vCol; varying float vDist, vGlow;
    void main(){ vec4 p=uVP*vec4(aPos,1.0); gl_Position=p; vUV=aUV; vCol=aCol; vGlow=aGlow; vDist=p.w; }`;
  const FS = `precision mediump float; uniform sampler2D uTex; uniform float uFogDist, uFlash; uniform vec3 uTint;
    varying vec2 vUV; varying vec3 vCol; varying float vDist, vGlow;
    void main(){ vec4 t=texture2D(uTex,vUV); if(t.a<0.5) discard;
      float f=clamp(1.0-vDist/uFogDist,0.0,1.0); f=floor(f*10.0+0.5)/10.0;
      float lit=mix(0.12+1.05*f*f+uFlash*f, 1.0, vGlow);
      vec3 c=t.rgb*vCol*lit*mix(uTint,vec3(1.0),vGlow*0.6);
      float d=(mod(floor(gl_FragCoord.x)+floor(gl_FragCoord.y),2.0)-0.5)/40.0;
      c=floor((c+d)*20.0+0.5)/20.0; gl_FragColor=vec4(c,1.0); }`;
  const sh = (type, src) => { const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s); if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s)); return s; };
  const prog = gl.createProgram();
  gl.attachShader(prog, sh(gl.VERTEX_SHADER, VS)); gl.attachShader(prog, sh(gl.FRAGMENT_SHADER, FS)); gl.linkProgram(prog); gl.useProgram(prog);
  const A = { pos: gl.getAttribLocation(prog, 'aPos'), uv: gl.getAttribLocation(prog, 'aUV'), col: gl.getAttribLocation(prog, 'aCol'), glow: gl.getAttribLocation(prog, 'aGlow') };
  const U = {}; for (const n of ['uVP', 'uTex', 'uFogDist', 'uFlash', 'uTint']) U[n] = gl.getUniformLocation(prog, n);
  const mkTex = (cv) => {
    const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, cv);
    for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.NEAREST], [gl.TEXTURE_MAG_FILTER, gl.NEAREST], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, v);
    return t;
  };
  const texTiles = mkTex(Art.buildTiles()), texSpr = mkTex(Art.buildSprites());
  const STRIDE = 36;
  const bindAttribs = () => {
    gl.enableVertexAttribArray(A.pos); gl.vertexAttribPointer(A.pos, 3, gl.FLOAT, false, STRIDE, 0);
    gl.enableVertexAttribArray(A.uv); gl.vertexAttribPointer(A.uv, 2, gl.FLOAT, false, STRIDE, 12);
    gl.enableVertexAttribArray(A.col); gl.vertexAttribPointer(A.col, 3, gl.FLOAT, false, STRIDE, 20);
    gl.enableVertexAttribArray(A.glow); gl.vertexAttribPointer(A.glow, 1, gl.FLOAT, false, STRIDE, 32);
  };

  // ---- static world mesh
  const lamps = [], bright = new Float32Array(MW * MH);
  for (let y = 0; y < MH; y++) for (let x = 0; x < MW; x++) {
    if (grid[y * MW + x]) continue; const z = zoneOf(x, y), m = z >= 3 && z <= 4 ? 4 : 3;
    if (x % m === 1 && y % m === 1) lamps.push([x, y]);
  }
  for (let y = 0; y < MH; y++) for (let x = 0; x < MW; x++) {
    let d = 9; for (const [lx, ly] of lamps) d = Math.min(d, Math.hypot(lx - x, ly - y));
    bright[y * MW + x] = 0.5 + 0.5 * Math.max(0, 1 - d / 3.4);
  }
  const worldVerts = [];
  (function buildWorld() {
    const E = 0.5 / 64;
    const quad = (p, tile, col, glow) => {
      const tx = tile % 8, ty = (tile / 8) | 0, u = (a) => (tx + E + a * (1 - 2 * E)) / 8, v = (a) => (ty + E + a * (1 - 2 * E)) / 8;
      const uv = [[0, 0], [1, 0], [1, 1], [0, 1]];
      for (const i of [0, 1, 2, 0, 2, 3]) worldVerts.push(p[i][0], p[i][1], p[i][2], u(uv[i][0]), v(uv[i][1]), col[0], col[1], col[2], glow);
    };
    const hash = (x, y, k) => { let h = (x * 374761393 + y * 668265263 + k * 2147483647) | 0; h = (h ^ (h >> 13)) * 1274126177; return ((h ^ (h >> 16)) >>> 0) % 1000; };
    for (let y = 0; y < MH; y++) for (let x = 0; x < MW; x++) {
      if (grid[y * MW + x]) continue;
      const Z = ZONES[zoneOf(x, y)], b = bright[y * MW + x], L = Z.light.map((c) => c * b), isLamp = lamps.some((l) => l[0] === x && l[1] === y);
      quad([[x, 0, y], [x + 1, 0, y], [x + 1, 0, y + 1], [x, 0, y + 1]], Z.floor, L, 0);
      quad([[x, WALL_H, y + 1], [x + 1, WALL_H, y + 1], [x + 1, WALL_H, y], [x, WALL_H, y]], isLamp ? T.C_LAMP : Z.ceil, isLamp ? [1, 1, 1] : L.map((c) => c * 0.8), isLamp ? 1 : 0);
      const wall = (nx, ny, p, shade, k) => {
        const g = nx < 0 || ny < 0 || nx >= MW || ny >= MH ? 1 : grid[ny * MW + nx]; if (!g) return;
        const h = hash(nx, ny, k), tile = g === 2 ? T.W_PILLAR : h < 130 ? Z.sign : h < 210 ? Z.post : Z.wall;
        quad(p, tile, L.map((c) => c * shade), 0);
      };
      wall(x, y - 1, [[x, WALL_H, y], [x + 1, WALL_H, y], [x + 1, 0, y], [x, 0, y]], 0.8, 1);
      wall(x, y + 1, [[x + 1, WALL_H, y + 1], [x, WALL_H, y + 1], [x, 0, y + 1], [x + 1, 0, y + 1]], 0.8, 2);
      wall(x - 1, y, [[x, WALL_H, y + 1], [x, WALL_H, y], [x, 0, y], [x, 0, y + 1]], 1.0, 3);
      wall(x + 1, y, [[x + 1, WALL_H, y], [x + 1, WALL_H, y + 1], [x + 1, 0, y + 1], [x + 1, 0, y]], 1.0, 4);
    }
  })();
  const worldBuf = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, worldBuf); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(worldVerts), gl.STATIC_DRAW);
  const worldCount = worldVerts.length / 9;

  // ---- dynamic sprite batch
  const MAXQ = 1400, sv = new Float32Array(MAXQ * 54), sprBuf = gl.createBuffer(); let sn = 0, camRx = 0, camRz = 1;
  function spr(i, x, y0, z, w, h, r = 1, g = 1, b = 1, glow = 0) {
    if (sn >= MAXQ) return;
    const cx = i & 15, cy = i >> 4, u0 = (cx * 64 + 0.5) / 1024, u1 = (cx * 64 + 63.5) / 1024, v0 = (cy * 64 + 0.5) / 1024, v1 = (cy * 64 + 63.5) / 1024;
    const rx = (camRx * w) / 2, rz = (camRz * w) / 2, xl = x - rx, zl = z - rz, xr = x + rx, zr = z + rz, yt = y0 + h;
    const V = [xl, yt, zl, u0, v0, xr, yt, zr, u1, v0, xr, y0, zr, u1, v1, xl, yt, zl, u0, v0, xr, y0, zr, u1, v1, xl, y0, zl, u0, v1];
    let o = sn * 54;
    for (let k = 0; k < 6; k++) { sv[o++] = V[k * 5]; sv[o++] = V[k * 5 + 1]; sv[o++] = V[k * 5 + 2]; sv[o++] = V[k * 5 + 3]; sv[o++] = V[k * 5 + 4]; sv[o++] = r; sv[o++] = g; sv[o++] = b; sv[o++] = glow; }
    sn++;
  }
  function persp(f, a, n, fr) { const t = 1 / Math.tan(f / 2), o = new Float32Array(16); o[0] = t / a; o[5] = t; o[10] = (fr + n) / (n - fr); o[11] = -1; o[14] = (2 * fr * n) / (n - fr); return o; }
  function view(ex, ey, ez, fx, fy, fz) {
    let sx = -fz, sz = fx; const sl = Math.hypot(sx, sz); sx /= sl; sz /= sl;
    const ux = -sz * fy, uy = sz * fx - sx * fz, uz = sx * fy;
    return [sx, ux, -fx, 0, 0, uy, -fy, 0, sz, uz, -fz, 0, -(sx * ex + sz * ez), -(ux * ex + uy * ey + uz * ez), fx * ex + fy * ey + fz * ez, 1];
  }
  function mul(a, b) { const o = new Float32Array(16); for (let c = 0; c < 4; c++) for (let r = 0; r < 4; r++) o[c * 4 + r] = a[r] * b[c * 4] + a[4 + r] * b[c * 4 + 1] + a[8 + r] * b[c * 4 + 2] + a[12 + r] * b[c * 4 + 3]; return o; }
  let VP = new Float32Array(16);
  function project(x, y, z) {
    const w = VP[3] * x + VP[7] * y + VP[11] * z + VP[15]; if (w < 0.05) return null;
    return [((VP[0] * x + VP[4] * y + VP[8] * z + VP[12]) / w * 0.5 + 0.5) * ov.width, (1 - ((VP[1] * x + VP[5] * y + VP[9] * z + VP[13]) / w * 0.5 + 0.5)) * ov.height, w];
  }
  let hudTop = 0, hudBot = 0;
  function resize() {
    const H = 270, W = clamp(Math.round((H * innerWidth) / innerHeight), 240, 900);
    glc.width = W; glc.height = H; ov.width = W * 2; ov.height = H * 2; og.imageSmoothingEnabled = false; measureHud();
  }
  function measureHud() {
    const k = ov.height / innerHeight, hid = $('hud').classList.contains('hidden');
    hudTop = hid ? 0 : $('states').getBoundingClientRect().bottom * k; hudBot = hid ? ov.height : $('low').getBoundingClientRect().top * k;
  }
  addEventListener('resize', resize);

  // ================================================================ STATE
  let state = 'title', sim = new Sim(1), time = 0;
  const pl = { x: 18, z: 12.5, a: 0, pitch: 0, vx: 0, vz: 0, hp: 100, bob: 0, inv: 0, move: 0 };
  let vis = [], mets = [], revs = [], shots = [], parts = [], pickups = [], popups = [], tracers = [], decor = [];
  let surge = 0, pas = 0, flash = 0, hurtFx = 0, blackout = 0, cdDose = 0, cdGun = 0, recD = 0, recG = 0, streak = 0;
  let metTimer = 0, revTimer = 0, bioTimer = 0, coffeeT = [0, 0], hudT = 0, note = null, lastHaz = 1;
  let stats = { metKills: 0, revKills: 0, deaths: 0, pellets: 0 };
  const keys = {}; let mouseL = false, mouseR = false, hadLock = false;

  function buildDecor() {
    decor = [];
    const d = (s, x, z, w, h, glow = 0, y = 0) => decor.push({ s, x, z, w, h, glow, y });
    for (let r = 0; r < 8; r++) d(SP.BED, 1.45, 3.6 + r * 2.5, 1.1, 0.8);
    d(SP.PLANT, 11.4, 2.5, 0.7, 0.8); d(SP.PLANT, 11.4, 22.5, 0.7, 0.8);
    for (const [x, z] of [[13.5, 6.5], [22.5, 6.5], [13.5, 18.5], [22.5, 18.5]]) d(SP.BARREL, x, z, 0.7, 0.8);
    for (let r = 0; r < 8; r += 2) d(SP.BED, 33.45, 4.8 + r * 2.5, 1.1, 0.8);
    for (const [x, z] of [[24.5, 2.5], [24.5, 22.5], [29, 2.4], [29, 22.6]]) d(SP.IV, x, z, 0.8, 1.05);
    for (const [x, z] of [[35.4, 9.4], [39.6, 9.4], [35.4, 15.6], [39.6, 15.6], [45.6, 10.6], [45.6, 14.4]]) d(SP.CANDLE, x, z, 0.5, 0.6, 0.85);
    for (const [x, z] of [[42.5, 6], [44.5, 6], [42.5, 19], [44.5, 19], [46.4, 8.2], [46.4, 16.8]]) d(SP.GRAVE, x, z, 0.75, 0.85);
    for (const [x, z] of VENTS) d(SP.VENT, x, z, 1.0, 1.0, 0.5, -0.5);
  }
  function newRun(seed) {
    sim = new Sim(seed || (Date.now() ^ (rand() * 1e9)) >>> 0);
    vis = sim.patients.map((p, i) => {
      const col = i % 4, row = (i / 4) | 0;
      return { x: 0, z: 0, home: [2.6 + col * 2.3, 3.6 + row * 2.5], pd: [25.6 + col * 2.1, 3.6 + row * 2.5], path: null, pal: i % Art.NPAL, moving: false, flashT: 0 };
    });
    vis.forEach((v) => { v.x = v.home[0]; v.z = v.home[1]; });
    mets = []; revs = []; shots = []; parts = []; pickups = []; popups = []; tracers = [];
    Object.assign(pl, { x: START[0], z: START[1], a: START[2], pitch: 0, vx: 0, vz: 0, hp: 100, inv: 0 });
    surge = pas = flash = hurtFx = blackout = cdDose = cdGun = streak = 0; lastHaz = 1;
    metTimer = 14; revTimer = 34; bioTimer = 13; coffeeT = [0, 0];
    stats = { metKills: 0, revKills: 0, deaths: 0, pellets: 0 };
    $('trial').innerHTML = `Trial: <b>${sim.trial}</b> | Draw DCR: <b>${Math.round((sim.pResp + sim.pSD) * 100)}%</b> (${Math.round(sim.pResp * 100)}% Resp / ${Math.round(sim.pSD * 100)}% SD)`;
    tick('Dose patients crossing PFS → PD (LMB). Shotgun the tumours (RMB). Watch for the Biomarker!', '#2dd4bf');
    say('HOLD THE CORRIDOR', 'Dose the crossers. Blast the tumours.', '#2dd4bf');
  }
  const tick = (s, col) => { const e = $('tick'); e.textContent = s; e.style.color = col || '#2dd4bf'; };
  const say = (a, b, col) => { note = { a, b, col, t: 0 }; };
  const popup = (x, y, z, text, col) => { popups.push({ x, y, z, text, col, t: 0 }); if (popups.length > 14) popups.shift(); };
  function burst(x, y, z, s, n, sp, size, glow = 1, grav = 2.5) {
    for (let i = 0; i < n; i++) { const a = rand() * 6.28, u = rand() * 2 - 0.6; parts.push({ x, y, z, vx: Math.cos(a) * sp * rand(), vy: u * sp * 0.8, vz: Math.sin(a) * sp * rand(), life: 0.35 + rand() * 0.4, t: 0, s, size: size * (0.6 + rand() * 0.7), glow, grav }); }
    if (parts.length > 500) parts.splice(0, parts.length - 500);
  }
  const zoneName = (x, z) => ZONES[zoneOf(x | 0, z | 0)].name;

  // ================================================================ GEOMETRY HELPERS
  function polyAt(pts, t) {
    let L = 0; const seg = [];
    for (let i = 1; i < pts.length; i++) { const d = Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]); seg.push(d); L += d; }
    let d = clamp(t, 0, 1) * L;
    for (let i = 0; i < seg.length; i++) {
      if (d <= seg[i] || i === seg.length - 1) { const k = seg[i] ? Math.min(1, d / seg[i]) : 1; return [lerp(pts[i][0], pts[i + 1][0], k), lerp(pts[i][1], pts[i + 1][1], k)]; }
      d -= seg[i];
    }
    return pts[0];
  }
  function wallDist(ox, oz, dx, dz, maxD) {
    let mx = ox | 0, mz = oz | 0; const ddx = Math.abs(1 / dx), ddz = Math.abs(1 / dz);
    let sx, sz, sdx, sdz, d = 0;
    if (dx < 0) { sx = -1; sdx = (ox - mx) * ddx; } else { sx = 1; sdx = (mx + 1 - ox) * ddx; }
    if (dz < 0) { sz = -1; sdz = (oz - mz) * ddz; } else { sz = 1; sdz = (mz + 1 - oz) * ddz; }
    for (let i = 0; i < 120; i++) {
      if (sdx < sdz) { d = sdx; sdx += ddx; mx += sx; } else { d = sdz; sdz += ddz; mz += sz; }
      if (d > maxD) return maxD; if (solid(mx, mz)) return d;
    }
    return maxD;
  }
  const los = (x0, z0, x1, z1) => { const dx = x1 - x0, dz = z1 - z0, d = Math.hypot(dx, dz) || 1e-6; return wallDist(x0, z0, dx / d, dz / d, d) >= d - 0.01; };
  function cast(ox, oy, oz, fx, fy, fz) {
    const ch = Math.hypot(fx, fz) || 1e-6, hx = fx / ch, hz = fz / ch;
    let tMax = wallDist(ox, oz, hx, hz, 60) / ch;
    if (fy < 0) tMax = Math.min(tMax, oy / -fy); else if (fy > 0) tMax = Math.min(tMax, (WALL_H - oy) / fy);
    let best = { t: tMax, kind: 'wall', ref: null };
    const test = (ex, ez, r, y0, y1, kind, ref) => {
      const dx = ex - ox, dz = ez - oz, al = dx * hx + dz * hz; if (al <= 0) return;
      if (Math.abs(dx * hz - dz * hx) > r) return; const t = al / ch; if (t >= best.t) return;
      const y = oy + fy * t; if (y < y0 || y > y1) return; best = { t, kind, ref };
    };
    for (let i = 0; i < vis.length; i++) if (sim.patients[i].state !== S.DEAD) test(vis[i].x, vis[i].z, 0.36, -0.05, 1.08, 'patient', i);
    for (const m of mets) if (!m.dead) test(m.x, m.z, 0.46, -0.05, 0.95, 'met', m);
    for (const r of revs) if (!r.dead) test(r.x, r.z, 0.5, r.y - 0.1, r.y + 1.15, 'rev', r);
    best.x = ox + fx * best.t; best.y = oy + fy * best.t; best.z = oz + fz * best.t;
    return best;
  }
  const N8 = [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]];
  function bfs(cx, cy) {
    const d = new Int16Array(MW * MH).fill(-1), q = [cy * MW + cx]; d[q[0]] = 0;
    for (let h = 0; h < q.length; h++) {
      const c = q[h], x = c % MW, y = (c / MW) | 0;
      for (let k = 0; k < 4; k++) { const ni = (y + N8[k][1]) * MW + x + N8[k][0]; if (!grid[ni] && d[ni] < 0) { d[ni] = d[c] + 1; q.push(ni); } }
    }
    return d;
  }
  const homeFields = new Map();
  const homeField = (i) => { if (!homeFields.has(i)) homeFields.set(i, bfs(vis[i].home[0] | 0, vis[i].home[1] | 0)); return homeFields.get(i); };
  let pField = null, pFieldCell = -1;
  const playerField = () => { const c = (pl.z | 0) * MW + (pl.x | 0); if (c !== pFieldCell) { pFieldCell = c; pField = bfs(pl.x | 0, pl.z | 0); } return pField; };
  function follow(e, field, gx, gz, speed, dt) {
    const cx = e.x | 0, cz = e.z | 0, cur = field[cz * MW + cx]; let tx = gx, tz = gz;
    if (cur < 0) return;
    if (cur > 0) {
      let best = cur, bx = cx, bz = cz;
      for (const [ax, az] of N8) {
        const nx = cx + ax, nz = cz + az; if (grid[nz * MW + nx]) continue;
        if (ax && az && (grid[cz * MW + nx] || grid[nz * MW + cx])) continue;
        const v = field[nz * MW + nx]; if (v >= 0 && v < best) { best = v; bx = nx; bz = nz; }
      }
      tx = bx + 0.5; tz = bz + 0.5;
    }
    const dx = tx - e.x, dz = tz - e.z, l = Math.hypot(dx, dz) || 1, s = Math.min(l, speed * dt);
    e.x += (dx / l) * s; e.z += (dz / l) * s;
  }
  const fwd = (a = pl.a, p = pl.pitch) => { const c = Math.cos(p); return [Math.cos(a) * c, Math.sin(p), Math.sin(a) * c]; };

  // ================================================================ COMBAT
  function fireDose() {
    if (cdDose > 0) return; cdDose = 0.24; recD = 1; flash = Math.max(flash, 0.3);
    const [fx, fy, fz] = fwd(), h = cast(pl.x, EYE, pl.z, fx, fy, fz);
    Sfx.play('dose');
    tracers.push({ x0: pl.x - Math.sin(pl.a) * 0.16 + fx * 0.3, y0: EYE - 0.14, z0: pl.z + Math.cos(pl.a) * 0.16 + fz * 0.3, x1: h.x, y1: h.y, z1: h.z, t: 0, s: surge > 0 ? SP.SPARK_Y : SP.SPARK_G });
    const idx = h.kind === 'patient' ? h.ref : -1, p = idx >= 0 ? sim.patients[idx] : null;
    const res = sim.dose(p, surge > 0, pas > 0), c = gbp(res.cost);
    let py = idx >= 0 ? 1.25 : clamp(h.y + 0.15, 0.2, 1.3), px = h.x - fx * 0.15, pz = h.z - fz * 0.15;
    const bad = (text, s = 'waste') => { popup(px, py, pz, text, '#f87171'); Sfx.play(s); burst(px, py - 0.2, pz, SP.POUND, 3, 1.2, 0.22, 1, 3); streak = 0; };
    switch (res.kind) {
      case 'RESP': case 'SD': {
        const v = vis[idx], lz = v.path ? v.path[1][1] : v.z, pts = [[v.x, v.z]];
        if (v.x > 24.5) pts.push([24.5, lz]); if (v.x > 11.5) pts.push([11.5, lz]); pts.push(v.home); v.path = pts;
        const R = res.kind === 'RESP'; streak++;
        popup(px, py, pz, R ? (res.surge ? 'BIOMARKER+ RESPONDER! → PFS' : 'RESPONDER! → PFS') : 'STABLE DISEASE → PFS', R ? '#4ade80' : '#fbbf24');
        Sfx.play(R ? 'resp' : 'sd'); burst(v.x, 0.7, v.z, R ? SP.SPARK_G : SP.SPARK_Y, 12, 2.2, 0.2); burst(v.x, 0.9, v.z, SP.PLUS, 4, 1, 0.16, 1, -1.5);
        tick(`Patient #${String(idx + 1).padStart(2, '0')}: ${R ? 'Objective Response' : 'Stable Disease'} (RECIST 1.1)! Returning to PFS.`, R ? '#4ade80' : '#fbbf24');
        const call = { 3: 'TRIPLE RESPONSE!', 5: 'DURABLE RESPONSE!', 8: 'COMPLETE RESPONSE!!', 12: 'PRACTICE-CHANGING!!!' }[streak];
        if (call) say(call, `${streak} disease-control doses in a row`, '#4ade80');
        break;
      }
      case 'NON': bad(`NON-RESPONDER −${c}`, 'non'); tick(`Patient #${String(idx + 1).padStart(2, '0')}: progressive disease despite Clickymab. ${c} spent.`, '#f87171'); break;
      case 'REPEAT': bad(`RE-CHALLENGE FUTILE −${c}`, 'non'); break;
      case 'ALREADY_PFS': bad(`ALREADY PFS! WASTED ${c}`); tick('Wastage: dosed a progression-free patient. The EAG is writing this down.', '#f87171'); break;
      case 'POST_PD': bad(`POST-PROGRESSION! WASTED ${c}`); break;
      case 'OFF_LABEL': bad(`OFF-LABEL! MHRA FLAG −${c}`); tick('MHRA compliance flag: off-label administration during PD → Death.', '#f87171'); break;
      default:
        if (h.kind === 'met') bad(`OFF-LABEL TUMOUR KILL −${c}`); else if (h.kind === 'rev') bad(`BRIBE REJECTED −${c}`); else { bad(`MISS −${c}`); burst(h.x - fx * 0.05, h.y, h.z - fz * 0.05, SP.PUFF, 3, 0.8, 0.18, 0, 0); }
    }
    if (h.kind === 'met') hitMet(h.ref, 3); if (h.kind === 'rev') hitRev(h.ref, 2);
  }
  function fireGun() {
    if (cdGun > 0) return; cdGun = 0.8; recG = 1; flash = 0.9; Sfx.play('shotgun'); pl.pitch = Math.min(0.6, pl.pitch + 0.03);
    let nausea = null;
    for (let i = 0; i < 9; i++) {
      const [fx, fy, fz] = fwd(pl.a + (rand() - 0.5) * 0.15, pl.pitch + (rand() - 0.5) * 0.09), h = cast(pl.x, EYE, pl.z, fx, fy, fz);
      stats.pellets++;
      if (h.kind === 'met') hitMet(h.ref, 1); else if (h.kind === 'rev') hitRev(h.ref, 1); else if (h.kind === 'patient') nausea = h;
      else if (i % 2 === 0) burst(h.x - fx * 0.06, h.y, h.z - fz * 0.06, SP.PUFF, 1, 0.5, 0.2, 0, -0.3);
    }
    if (nausea) popup(nausea.x, 1.2, nausea.z, 'GRADE 3 NAUSEA (no efficacy)', '#cbd5e1');
  }
  function hitMet(m, d) {
    if (m.dead) return; m.hp -= d; m.hurt = 0.12; burst(m.x, 0.45, m.z, SP.GOO, 3, 2, 0.18, 0);
    if (m.hp <= 0) {
      m.dead = true; m.deadT = 0; stats.metKills++; Sfx.play('metDie'); burst(m.x, 0.45, m.z, SP.GOO, 10, 3.2, 0.24, 0);
      popup(m.x, 0.9, m.z, 'METASTASIS RESECTED', '#f472b6');
    } else Sfx.play('metHit');
  }
  function hitRev(r, d) {
    if (r.dead) return; r.hp -= d; r.hurt = 0.12; burst(r.x, r.y + 0.6, r.z, SP.PUFF, 2, 1.5, 0.2, 0);
    if (r.hp <= 0) {
      r.dead = true; r.deadT = 0; stats.revKills++; Sfx.play('revDie'); burst(r.x, r.y + 0.5, r.z, SP.SPARK_R, 14, 3, 0.22);
      pickups.push({ type: 'pas', x: r.x, z: r.z, t: 0, life: 20 });
      popup(r.x, 1.2, r.z, 'REVIEWER #2 SILENCED', '#c084fc'); say('REVIEWER #2 SILENCED', 'They dropped a Patient Access Scheme discount', '#c084fc');
      tick('Reviewer #2 withdraws all comments. A confidential PAS discount is on the floor.', '#c084fc');
    }
  }
  function hurt(d, why) {
    if (pl.inv > 0) return; pl.hp -= d; hurtFx = 0.5; Sfx.play('hurt');
    if (pl.hp <= 0) {
      stats.deaths++; sim.fine(50000); Sfx.play('die'); blackout = 1.6; pl.inv = 3.5;
      Object.assign(pl, { x: START[0], z: START[1], a: START[2], pitch: 0, vx: 0, vz: 0, hp: 100 });
      say('DESK REJECTED!', `${why} — £50,000 resubmission fee`, '#f87171'); tick('Submission desk-rejected. £50,000 resubmission fee added to cohort spend.', '#f87171');
    }
  }

  // ================================================================ UPDATE
  function update(dt) {
    time += dt;
    const allDead = sim.allDead, ts = allDead ? 14 : 1;
    // ---- player
    cdDose -= dt; cdGun -= dt; recD = Math.max(0, recD - dt * 7); recG = Math.max(0, recG - dt * 3.2);
    flash = Math.max(0, flash - dt * 5); hurtFx = Math.max(0, hurtFx - dt); blackout = Math.max(0, blackout - dt); pl.inv = Math.max(0, pl.inv - dt);
    const turn = (keys.ArrowRight ? 1 : 0) - (keys.ArrowLeft ? 1 : 0); pl.a += turn * 2.6 * dt;
    pl.pitch = clamp(pl.pitch + ((keys.ArrowUp ? 1 : 0) - (keys.ArrowDown ? 1 : 0)) * 1.4 * dt, -0.6, 0.6);
    const f = (keys.KeyW ? 1 : 0) - (keys.KeyS ? 1 : 0), s = (keys.KeyD ? 1 : 0) - (keys.KeyA ? 1 : 0);
    const sp = keys.ShiftLeft || keys.ShiftRight ? 6.6 : 4.4, ca = Math.cos(pl.a), sa = Math.sin(pl.a);
    let wx = ca * f - sa * s, wz = sa * f + ca * s; const wl = Math.hypot(wx, wz); if (wl > 1) { wx /= wl; wz /= wl; }
    const k = 1 - Math.exp(-dt * 12); pl.vx = lerp(pl.vx, wx * sp, k); pl.vz = lerp(pl.vz, wz * sp, k);
    if (blackout < 1) { const r = 0.26; if (!blocked(pl.x + pl.vx * dt, pl.z, r)) pl.x += pl.vx * dt; else pl.vx = 0; if (!blocked(pl.x, pl.z + pl.vz * dt, r)) pl.z += pl.vz * dt; else pl.vz = 0; }
    pl.move = Math.hypot(pl.vx, pl.vz) / 4.4; pl.bob += dt * pl.move * 9;
    if (blackout <= 0) { if (mouseL || keys.KeyF) fireDose(); if (mouseR || keys.KeyG || keys.Space) fireGun(); }

    // ---- model clock
    sim.tick((dt / SEC_PER_YEAR) * ts);
    for (const e of sim.events) onEvent(e);
    sim.events.length = 0;
    for (let i = 0; i < vis.length; i++) {
      const p = sim.patients[i], v = vis[i], ox = v.x, oz = v.z;
      if (p.state === S.PFS) { v.x = v.home[0]; v.z = v.home[1]; }
      else if (p.state === S.PD) { v.x = v.pd[0]; v.z = v.pd[1]; }
      else if (p.state !== S.DEAD && v.path) { const q = polyAt(v.path, p.moveT / p.moveDur); v.x = q[0]; v.z = q[1]; }
      v.moving = Math.abs(v.x - ox) + Math.abs(v.z - oz) > 1e-4;
    }
    const hz = sim.hazard;
    if (Math.floor(hz * 4) > Math.floor(lastHaz * 4) && hz > 1.2 && !allDead) { say('HAZARD ESCALATING', `${hz.toFixed(1)}x — progression is accelerating`, '#fb923c'); }
    lastHaz = hz; Sfx.setHeat(sim.prog);

    // ---- surge / PAS timers
    if (surge > 0) { surge -= dt; if (surge <= 0) { Sfx.setFever(false); Sfx.play('resist'); say('RESISTANCE DEVELOPED!', 'Baseline response odds are back', '#f87171'); tick('Resistance developed! Back to the drawn trial response rate.', '#f87171'); } }
    if (pas > 0) pas -= dt;

    // ---- directors
    if (!allDead) {
      metTimer -= dt;
      if (metTimer <= 0 && mets.filter((m) => !m.dead).length < 9) { spawnMet(); metTimer = lerp(8.5, 3.6, sim.prog) * (0.75 + rand() * 0.5); }
      revTimer -= dt;
      if (revTimer <= 0 && revs.filter((r) => !r.dead).length < 2) { spawnRev(); revTimer = 36 - 12 * sim.prog; }
      bioTimer -= dt;
      if (bioTimer <= 0 && surge <= 0 && !pickups.some((p) => p.type === 'bio')) {
        const opts = BIO_SPOTS.filter(([x, z]) => Math.hypot(x - pl.x, z - pl.z) > 6), [x, z] = opts[(rand() * opts.length) | 0];
        pickups.push({ type: 'bio', x, z, t: 0, life: 16 }); bioTimer = 24 + rand() * 10; Sfx.play('pickup');
        tick(`Biomarker signal detected in the ${zoneName(x, z)}! Grab it for a 6 s surge: everyone responds.`, '#fde047');
        say('BIOMARKER DETECTED', `in the ${zoneName(x, z)} — go get it`, '#fde047');
      }
      for (let i = 0; i < 2; i++) { coffeeT[i] -= dt; if (coffeeT[i] <= 0 && !pickups.some((p) => p.type === 'coffee' && p.slot === i)) pickups.push({ type: 'coffee', slot: i, x: COFFEE[i][0], z: COFFEE[i][1], t: 0, life: 1e9 }); }
    }

    // ---- metastases
    for (const m of mets) {
      if (m.dead) { m.deadT += dt; continue; }
      m.t += dt; m.hurt -= dt; m.bite -= dt;
      let tp = m.target >= 0 ? sim.patients[m.target] : null;
      if (!tp || tp.state !== S.PFS) {
        m.target = -1; let bd = 1e9;
        for (let i = 0; i < vis.length; i++) if (sim.patients[i].state === S.PFS) { const d = Math.hypot(vis[i].x - m.x, vis[i].z - m.z); if (d < bd) { bd = d; m.target = i; } }
        tp = m.target >= 0 ? sim.patients[m.target] : null;
      }
      const spd = 1.9 * (1 + 0.4 * sim.prog);
      if (tp) {
        const v = vis[m.target]; follow(m, homeField(m.target), v.x, v.z, spd, dt);
        if (Math.hypot(v.x - m.x, v.z - m.z) < 0.5) {
          sim.latch(tp); m.gone = true; Sfx.play('latch'); burst(v.x, 0.6, v.z, SP.GOO, 10, 2.5, 0.22, 0);
          popup(v.x, 1.25, v.z, 'METASTASIS! EARLY PROGRESSION', '#f472b6'); tick(`Metastasis latched onto patient #${String(m.target + 1).padStart(2, '0')} — forced progression!`, '#f472b6');
        }
      } else {
        follow(m, playerField(), pl.x, pl.z, spd * 1.2, dt);
        if (Math.hypot(pl.x - m.x, pl.z - m.z) < 0.65 && m.bite <= 0) { m.bite = 0.9; hurt(9, 'Eaten by a metastasis'); }
      }
    }
    mets = mets.filter((m) => !m.gone && !(m.dead && m.deadT > 5));

    // ---- Reviewer #2
    for (const r of revs) {
      if (r.dead) { r.deadT += dt; continue; }
      r.t += dt; r.y = 0.22 + Math.sin(r.t * 2.4) * 0.08; r.hurt -= dt; r.atk -= dt;
      const dx = pl.x - r.x, dz = pl.z - r.z, d = Math.hypot(dx, dz) || 1e-6, see = d < 10 && los(r.x, r.z, pl.x, pl.z);
      if (see) {
        let mx = (-dz / d) * r.dir * 1.4, mz = (dx / d) * r.dir * 1.4;
        if (d < 3.2) { mx -= (dx / d) * 1.8; mz -= (dz / d) * 1.8; } else if (d > 6) { mx += (dx / d) * 1.8; mz += (dz / d) * 1.8; }
        if (!blocked(r.x + mx * dt, r.z, 0.3)) r.x += mx * dt; else r.dir *= -1;
        if (!blocked(r.x, r.z + mz * dt, 0.3)) r.z += mz * dt; else r.dir *= -1;
        if (rand() < dt * 0.4) r.dir *= -1;
        r.cool -= dt;
        if (r.cool <= 0 && blackout <= 0) {
          r.cool = 1.6 - 0.5 * sim.prog; r.atk = 0.35; Sfx.play('tape');
          const oy = r.y + 0.7, ty = EYE - 0.12, L = Math.hypot(dx, ty - oy, dz), v = 6.5;
          shots.push({ x: r.x, y: oy, z: r.z, vx: (dx / L) * v, vy: ((ty - oy) / L) * v, vz: (dz / L) * v, t: 0 });
        }
      } else follow(r, playerField(), pl.x, pl.z, 2.4, dt);
    }
    revs = revs.filter((r) => !(r.dead && r.deadT > 6));
    for (const s of shots) {
      s.x += s.vx * dt; s.y += s.vy * dt; s.z += s.vz * dt; s.t += dt;
      if (solid(s.x, s.z) || s.y < 0 || s.y > WALL_H || s.t > 5) { s.gone = true; burst(s.x - s.vx * dt, s.y, s.z - s.vz * dt, SP.SPARK_R, 3, 1, 0.14); }
      else if (Math.hypot(s.x - pl.x, s.z - pl.z) < 0.36 && Math.abs(s.y - EYE + 0.15) < 0.5) { s.gone = true; hurt(13, 'Buried in red tape by Reviewer #2'); }
    }
    shots = shots.filter((s) => !s.gone);

    // ---- pickups
    for (const p of pickups) {
      p.t += dt;
      if (p.t > p.life) { p.gone = true; if (p.type === 'bio') tick('Biomarker lost — the assay failed validation.', '#94a3b8'); continue; }
      if (Math.hypot(p.x - pl.x, p.z - pl.z) > 0.75) continue;
      if (p.type === 'bio') {
        p.gone = true; surge = 6; sim.c.surges++; Sfx.setFever(true); Sfx.play('surge'); flash = 1;
        say('BIOMARKER DISCOVERED!', 'EVERYONE RESPONDS for 6 seconds', '#fde047'); tick('Biomarker discovered! Companion diagnostic unlocked — everyone dosed on PFS → PD responds!', '#fde047');
      } else if (p.type === 'pas') {
        p.gone = true; pas = 14; Sfx.play('pickup'); say('PAS DISCOUNT!', 'Clickymab drug cost −50% for 14 seconds', '#4ade80');
      } else if (p.type === 'coffee' && pl.hp < 100) {
        p.gone = true; pl.hp = Math.min(100, pl.hp + 35); coffeeT[p.slot] = 22; Sfx.play('pickup'); popup(p.x, 0.8, p.z, 'NHS COFFEE +35', '#4ade80');
      }
    }
    pickups = pickups.filter((p) => !p.gone);

    // ---- particles / popups / tracers
    for (const p of parts) { p.t += dt; p.vy -= p.grav * dt; p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt; if (p.y < 0.02) { p.y = 0.02; p.vy *= -0.3; p.vx *= 0.6; p.vz *= 0.6; } }
    parts = parts.filter((p) => p.t < p.life);
    for (const p of popups) { p.t += dt; p.y += dt * 0.35; } popups = popups.filter((p) => p.t < 1.5);
    for (const t of tracers) t.t += dt; tracers = tracers.filter((t) => t.t < 0.09);
    if (note) { note.t += dt; if (note.t > 2.6) note = null; }

    hudT -= dt; if (hudT <= 0) { hudT = 0.12; updateHud(); }
    if (sim.over) endRun();
  }
  function onEvent(e) {
    const p = e.p, v = vis[p.id], id = '#' + String(p.id + 1).padStart(2, '0');
    if (e.type === 'progress') {
      let li = 0; LANES.forEach((z, i) => { if (Math.abs(z - v.home[1]) < Math.abs(LANES[li] - v.home[1])) li = i; });
      if (rand() < 0.35) li = (rand() * 3) | 0;
      const lz = LANES[li] + (rand() - 0.5) * 0.8;
      v.path = [v.home, [11.5, lz], [24.5, lz], v.pd]; Sfx.play('progress');
    } else if (e.type === 'pd') { Sfx.play('pd'); popup(v.pd[0], 1.2, v.pd[1], 'PROGRESSED (u=0.50)', '#fb923c'); }
    else if (e.type === 'dying') { v.path = [v.pd, [34, 12.5], [45.3, 12.5]]; }
    else if (e.type === 'death') {
      Sfx.play('death'); parts.push({ x: 45.3, y: 0.2, z: 12.5, vx: 0, vy: 0.9, vz: 0, life: 1.8, t: 0, s: SP.GHOST, size: 0.8, glow: 0.8, grav: 0 });
      tick(`Patient ${id} has died (u = 0.00). OS curve steps down.`, '#c084fc');
    }
  }
  function spawnMet() {
    let tot = 0; for (const v of VENTS) tot += v[2]; let r = rand() * tot, vent = VENTS[0];
    for (const v of VENTS) { r -= v[2]; if (r <= 0) { vent = v; break; } }
    const cands = []; sim.patients.forEach((p, i) => { if (p.state === S.PFS) cands.push(i); });
    const target = cands.length ? cands[(rand() * cands.length) | 0] : -1;
    mets.push({ x: vent[0], z: vent[1], hp: 3, target, t: rand() * 5, hurt: 0, bite: 0, dead: false, deadT: 0 });
    Sfx.play('metSpawn'); burst(vent[0], 0.3, vent[1], SP.GOO, 6, 2, 0.2, 0);
    if (target >= 0) {
      const d = homeField(target)[(vent[1] | 0) * MW + (vent[0] | 0)], eta = d / (1.9 * (1 + 0.4 * sim.prog));
      sim.scheduleTwinLatch(target, sim.year + eta / SEC_PER_YEAR);
    }
    if (rand() < 0.4) tick(`Metastasis emerging from a vent in the ${zoneName(vent[0], vent[1])}. Shotgun it before it reaches the PFS ward.`, '#f472b6');
  }
  function spawnRev() {
    const z = rand() < 0.5 ? 8.5 : 16.5;
    revs.push({ x: 44.5, z, y: 0.25, hp: 12, t: 0, cool: 2, dir: 1, hurt: 0, atk: 0, dead: false, deadT: 0 });
    Sfx.play('revSpawn'); say('REVIEWER #2 APPROACHES', '"The model structure is fundamentally flawed."', '#c084fc');
    tick('Reviewer #2 has entered from the morgue with major comments. Shotgun recommended.', '#c084fc');
  }

  // ================================================================ RENDER
  function render() {
    const W = glc.width, H = glc.height, title = state === 'title';
    const ex = pl.x, ez = pl.z, ey = EYE + (title ? 0 : Math.abs(Math.sin(pl.bob)) * 0.035 * Math.min(1, pl.move));
    const [fx, fy, fz] = fwd(pl.a, pl.pitch + recG * 0.03);
    VP = mul(persp(FOV, W / H, 0.05, 80), view(ex, ey, ez, fx, fy, fz));
    camRx = -Math.sin(pl.a); camRz = Math.cos(pl.a);
    gl.viewport(0, 0, W, H); gl.clearColor(0.02, 0.02, 0.04, 1); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT); gl.enable(gl.DEPTH_TEST);
    gl.uniformMatrix4fv(U.uVP, false, VP); gl.uniform1i(U.uTex, 0); gl.uniform1f(U.uFogDist, 23); gl.uniform1f(U.uFlash, flash * 0.9);
    const pu = surge > 0 ? 0.5 + 0.5 * Math.sin(time * 18) : 0;
    gl.uniform3f(U.uTint, 1 + 0.25 * pu, 1 + 0.12 * pu, surge > 0 ? 0.62 : 1);
    gl.bindBuffer(gl.ARRAY_BUFFER, worldBuf); bindAttribs(); gl.bindTexture(gl.TEXTURE_2D, texTiles); gl.drawArrays(gl.TRIANGLES, 0, worldCount);

    sn = 0;
    for (const d of decor) spr(d.s, d.x, d.y, d.z, d.w, d.h, 1, 1, 1, d.glow);
    spr(SP.PORTAL + ((time * 6) & 1), 46.5, 0.02, 12.5, 2.3, 1.36, 1, 1, 1, 0.9);
    for (let i = 0; i < vis.length; i++) {
      const p = sim.patients[i], v = vis[i]; if (p.state === S.DEAD) continue;
      const sick = p.state >= S.CROSS && p.state !== S.RET, fr = v.moving ? ((time * (p.state === S.RET ? 9 : 5) + i) & 1) : 0;
      let r = 1, g = 1, b = 1, icon = -1, bobY = v.moving ? 0 : Math.sin(time * 2 + i) * 0.012;
      if (p.state === S.CROSS) { const q = 0.85 + 0.25 * Math.sin(time * 10 + i); r = 1.15 * q; g = 1.1 * q; b = 0.6; icon = p.dosed && surge <= 0 ? SP.I_X : surge > 0 ? SP.SPARK_Y : SP.I_BANG; if (p.dosed && surge <= 0) { r = 0.8; g = 0.6; b = 0.6; } }
      else if (p.state === S.RET) { r = 0.75; g = 1.2; b = 0.85; icon = p.react === 2 ? SP.I_STAR : SP.I_SD; }
      else if (p.state === S.PD) { r = 1.05; g = 0.75; b = 0.55; }
      else if (p.state === S.DYING) { r = 0.6; g = 0.58; b = 0.72; icon = SP.I_SKULL; }
      spr(v.pal * 4 + (sick ? 2 : 0) + fr, v.x, bobY, v.z, 0.98, 0.98, r, g, b, p.state === S.CROSS ? 0.35 : 0);
      if (icon >= 0) spr(icon, v.x, 1.04 + Math.sin(time * 6 + i) * 0.04, v.z, 0.3, 0.3, 1, 1, 1, 1);
    }
    for (const m of mets) {
      if (m.dead) { spr(SP.MET_SPLAT + (m.deadT > 0.18 ? 1 : 0), m.x, 0, m.z, 0.9, 0.9, 1, 1, 1, 0); continue; }
      const h = m.hurt > 0 ? 2.2 : 1, hop = Math.abs(Math.sin(m.t * 8)) * 0.1;
      spr(SP.MET + ((m.t * 8) & 1), m.x, hop, m.z, 0.9, 0.9, h, h, h, 0.25);
    }
    for (const r of revs) {
      if (r.dead) { spr(SP.REV_DEAD, r.x, 0, r.z, 1, 1); continue; }
      const h = r.hurt > 0 ? 2.2 : 1; spr(r.atk > 0 ? SP.REV_ATK : SP.REV + ((r.t * 3) & 1), r.x, r.y, r.z, 1.15, 1.15, h, h, h, 0.3);
    }
    for (const s of shots) spr(SP.TAPE, s.x, s.y - 0.16, s.z, 0.32, 0.32, 1, 1, 1, 1);
    for (const p of pickups) {
      const y = 0.28 + Math.sin(p.t * 4) * 0.08, bl = p.life - p.t < 4 && ((p.t * 8) & 1); if (bl) continue;
      if (p.type === 'bio') spr(SP.HELIX + ((p.t * 5) & 1), p.x, y, p.z, 0.75, 0.75, 1, 1, 1, 1);
      else if (p.type === 'pas') spr(SP.PAS, p.x, y, p.z, 0.6, 0.6, 1, 1, 1, 1);
      else spr(SP.COFFEE, p.x, y - 0.2, p.z, 0.5, 0.5, 1, 1, 1, 0.6);
    }
    for (const p of parts) { const k = 1 - p.t / p.life, sz = p.size * (p.s === SP.GHOST ? 1 : 0.4 + 0.6 * k); spr(p.s, p.x, p.y - sz / 2, p.z, sz, sz, 1, 1, 1, p.glow); }
    for (const t of tracers) for (let i = 1; i <= 7; i++) { const k = i / 8; spr(t.s, lerp(t.x0, t.x1, k), lerp(t.y0, t.y1, k) - 0.04, lerp(t.z0, t.z1, k), 0.08, 0.08, 1, 1, 1, 1); }
    gl.bindBuffer(gl.ARRAY_BUFFER, sprBuf); gl.bufferData(gl.ARRAY_BUFFER, sv.subarray(0, sn * 54), gl.DYNAMIC_DRAW); bindAttribs();
    gl.bindTexture(gl.TEXTURE_2D, texSpr); gl.drawArrays(gl.TRIANGLES, 0, sn * 6);
    drawOverlay();
  }
  function otext(s, x, y, col, size, align = 'center') {
    og.font = `bold ${size}px Menlo, Consolas, monospace`; og.textAlign = align; og.textBaseline = 'middle';
    og.lineWidth = Math.max(3, size / 4); og.strokeStyle = '#000'; og.lineJoin = 'round'; og.strokeText(s, x, y); og.fillStyle = col; og.fillText(s, x, y);
  }
  const mini = document.createElement('canvas'); mini.width = MW * 3; mini.height = MH * 3;
  (() => { const g = mini.getContext('2d'); for (let y = 0; y < MH; y++) for (let x = 0; x < MW; x++) if (!grid[y * MW + x]) { g.fillStyle = ZONES[zoneOf(x, y)].map; g.fillRect(x * 3, y * 3, 3, 3); } })();
  function drawOverlay() {
    const W = ov.width, H = ov.height, g = og; g.clearRect(0, 0, W, H);
    if (state === 'title' || state === 'end') return;
    const cx = W / 2, cy = H / 2;
    if (surge > 0) { g.strokeStyle = `rgba(253,224,71,${0.5 + 0.4 * Math.sin(time * 18)})`; g.lineWidth = 10; g.strokeRect(5, hudTop + 5, W - 10, hudBot - hudTop - 10); }
    if (hurtFx > 0) { g.fillStyle = `rgba(220,38,38,${hurtFx * 0.7})`; g.fillRect(0, 0, W, H); }
    // world popups
    for (const p of popups) { const q = project(p.x, p.y, p.z); if (!q) continue; g.globalAlpha = clamp(1.5 - p.t, 0, 1) * (p.t < 0.1 ? p.t * 10 : 1); otext(p.text, q[0], q[1], p.col, clamp(150 / q[2], 11, 20)); }
    g.globalAlpha = 1;
    // crosshair with target hint
    const [fx, fy, fz] = fwd(), h = cast(pl.x, EYE, pl.z, fx, fy, fz); let col = '#e2e8f0', label = '';
    if (h.kind === 'patient') {
      const p = sim.patients[h.ref], id = '#' + String(h.ref + 1).padStart(2, '0');
      if (p.state === S.CROSS && (!p.dosed || surge > 0)) { col = '#4ade80'; label = `${id} ON-LABEL — DOSE`; }
      else { col = '#f87171'; label = id + (p.state === S.CROSS ? ' NON-RESPONDER' : p.state === S.PD ? ' POST-PD — NO' : p.state === S.DYING ? ' OFF-LABEL — NO' : ' PFS — NO'); }
    } else if (h.kind === 'met') { col = '#f472b6'; label = 'METASTASIS — RMB'; } else if (h.kind === 'rev') { col = '#c084fc'; label = 'REVIEWER #2 — RMB'; }
    g.fillStyle = '#000'; for (const [a, b, c, d] of [[-13, -2, 9, 4], [4, -2, 9, 4], [-2, -13, 4, 9], [-2, 4, 4, 9]]) g.fillRect(cx + a - 1, cy + b - 1, c + 2, d + 2);
    g.fillStyle = col; for (const [a, b, c, d] of [[-13, -2, 9, 4], [4, -2, 9, 4], [-2, -13, 4, 9], [-2, 4, 4, 9]]) g.fillRect(cx + a, cy + b, c, d);
    if (label) otext(label, cx, cy + 28, col, 12);
    drawWeapons(g, W, hudBot);
    // announcer
    if (note) {
      const a = note.t < 0.15 ? note.t / 0.15 : clamp((2.6 - note.t) / 0.6, 0, 1), sc = 1 + Math.max(0, 0.2 - note.t) * 2; g.globalAlpha = a;
      otext(note.a, cx, hudTop + (hudBot - hudTop) * 0.2, note.col, Math.round(Math.min(34, W / (note.a.length * 0.72)) * sc)); otext(note.b, cx, hudTop + (hudBot - hudTop) * 0.2 + 30, '#e2e8f0', 13); g.globalAlpha = 1;
    }
    if (surge > 0) otext(`★ BIOMARKER SURGE: 100% RESPONSE (${surge.toFixed(1)}s) ★`, cx, hudBot - 150, '#fde047', 16);
    if (sim.allDead && !sim.over) otext('COHORT EXTINCT — FAST-FORWARDING THE SoC TWIN', cx, cy - 60, '#c084fc', 16);
    // minimap
    const mx = W - mini.width - 10, my = hudTop + 8; g.globalAlpha = 0.85; g.fillStyle = '#000'; g.fillRect(mx - 2, my - 2, mini.width + 4, mini.height + 4); g.drawImage(mini, mx, my); g.globalAlpha = 1;
    const dot = (x, z, c, s = 3) => { g.fillStyle = c; g.fillRect(mx + x * 3 - s / 2, my + z * 3 - s / 2, s, s); };
    for (const v of VENTS) dot(v[0], v[1], '#4a1030', 4);
    for (let i = 0; i < vis.length; i++) { const p = sim.patients[i]; if (p.state === S.DEAD) continue; const bl = (time * 6) & 1;
      dot(vis[i].x, vis[i].z, p.state === S.CROSS ? (p.dosed && surge <= 0 ? '#7f1d1d' : bl ? '#fde047' : '#fff') : p.state === S.PD ? '#fb923c' : p.state === S.DYING ? '#94a3b8' : '#5eead4', p.state === S.CROSS ? 5 : 3); }
    for (const m of mets) if (!m.dead) dot(m.x, m.z, '#ff2d95', 5);
    for (const r of revs) if (!r.dead) dot(r.x, r.z, '#c084fc', 6);
    for (const p of pickups) dot(p.x, p.z, p.type === 'bio' ? ((time * 8) & 1 ? '#fde047' : '#fff') : p.type === 'pas' ? '#4ade80' : '#e2e8f0', p.type === 'bio' ? 7 : 4);
    g.strokeStyle = '#fff'; g.lineWidth = 2; g.beginPath(); g.moveTo(mx + pl.x * 3, my + pl.z * 3); g.lineTo(mx + (pl.x + Math.cos(pl.a) * 2.4) * 3, my + (pl.z + Math.sin(pl.a) * 2.4) * 3); g.stroke(); dot(pl.x, pl.z, '#fff', 5);
    if (blackout > 0) { g.fillStyle = `rgba(0,0,0,${clamp(blackout, 0, 1)})`; g.fillRect(0, 0, W, H); }
  }
  function drawWeapons(g, W, base) {
    const u = 4, mv = Math.min(1, pl.move), bx = Math.sin(pl.bob) * 5 * mv, by = Math.abs(Math.cos(pl.bob)) * 5 * mv + 6;
    // right hand: Clickymab injector
    let ox = Math.round(W * 0.62 + bx), oy = Math.round(base - 46 * u + by + recD * 22);
    const R = (x, y, w, h, c) => { g.fillStyle = c; g.fillRect(ox + x * u, oy + y * u, w * u, h * u); };
    if (recD > 0.5) { g.fillStyle = surge > 0 ? '#fde047' : '#86efac'; for (const [x, y, w, h] of [[14, -8, 8, 8], [17, -13, 2, 18], [9, -5, 18, 2]]) g.fillRect(ox + x * u, oy + y * u, w * u, h * u); }
    R(17, 0, 2, 9, '#e2e8f0'); R(17, 0, 1, 9, '#f8fafc'); R(15, 8, 6, 3, '#94a3b8');
    R(13, 11, 10, 13, '#0f172a'); R(14, 12, 8, 11, '#052e16'); R(14, 15, 8, 8, surge > 0 ? '#fde047' : '#22c55e'); R(14, 15, 2, 8, surge > 0 ? '#fef9c3' : '#86efac'); R(14, 14, 8, 1, '#bbf7d0');
    R(11, 24, 14, 12, '#475569'); R(11, 24, 2, 12, '#64748b'); R(23, 24, 2, 12, '#1e293b'); R(13, 27, 10, 5, '#f8fafc');
    g.fillStyle = '#0f766e'; g.font = 'bold 13px Menlo, monospace'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(pas > 0 ? '-50%' : '£10k', ox + 18 * u, oy + 29.6 * u);
    R(9, 34, 18, 12, '#2563eb'); R(9, 34, 3, 12, '#60a5fa'); R(6, 32, 5, 8, '#3b82f6'); R(24, 31, 4, 6, '#1d4ed8');
    R(10, 42, 20, 6, '#f1f5f9'); R(10, 42, 20, 1, '#cbd5e1');
    // left hand: generic cisplatin shotgun
    ox = Math.round(W * 0.2 - bx); oy = Math.round(base - 44 * u + by + recG * 34);
    if (recG > 0.72) { g.fillStyle = '#fdba74'; g.fillRect(ox + 2 * u, oy - 14 * u, 22 * u, 16 * u); g.fillStyle = '#fef08a'; g.fillRect(ox + 7 * u, oy - 10 * u, 12 * u, 12 * u); g.fillStyle = '#fff'; g.fillRect(ox + 10 * u, oy - 6 * u, 6 * u, 8 * u); }
    R(6, 0, 7, 30, '#334155'); R(14, 0, 7, 30, '#334155'); R(6, 0, 2, 30, '#64748b'); R(14, 0, 2, 30, '#64748b'); R(8, 0, 3, 2, '#020617'); R(16, 0, 3, 2, '#020617'); R(12, 2, 3, 26, '#1e293b');
    R(4, 20, 19, 9, '#92400e'); R(4, 20, 19, 1, '#d97706'); for (let i = 0; i < 4; i++) R(6 + i * 4, 22, 1, 6, '#78350f');
    R(5, 30, 18, 7, '#475569'); R(7, 31, 14, 3, '#fde047');
    g.fillStyle = '#111'; g.font = 'bold 10px Menlo, monospace'; g.fillText('CISPLATIN', ox + 14 * u, oy + 32.6 * u);
    R(3, 35, 22, 11, '#2563eb'); R(3, 35, 3, 11, '#60a5fa'); R(22, 33, 5, 7, '#3b82f6'); R(1, 42, 24, 6, '#f1f5f9'); R(1, 42, 24, 1, '#cbd5e1');
  }

  // ================================================================ HUD + CHARTS
  function drawCurves(cv, big) {
    const dpr = devicePixelRatio || 1, w = cv.clientWidth, h = cv.clientHeight; if (!w) return;
    cv.width = w * dpr; cv.height = h * dpr; const g = cv.getContext('2d'); g.scale(dpr, dpr);
    const L = big ? 38 : 3, Rr = big ? 16 : 6, Tp = big ? 22 : 3, B = big ? 20 : 3, X = (y) => L + ((w - L - Rr) * y) / 12, Y = (f) => Tp + (h - Tp - B) * (1 - f), C = sim.curve;
    g.strokeStyle = '#1e2a44'; g.lineWidth = 1; for (const f of [0, 0.5, 1]) { g.beginPath(); g.moveTo(L, Y(f)); g.lineTo(w - Rr, Y(f)); g.stroke(); }
    const path = (k) => { g.beginPath(); C.forEach((s, i) => (i ? g.lineTo(X(s.y), Y(s[k])) : g.moveTo(X(s.y), Y(s[k])))); };
    if (C.length > 1) {
      const last = C[C.length - 1];
      path('osD'); g.lineTo(X(last.y), Y(0)); g.lineTo(X(0), Y(0)); g.fillStyle = 'rgba(180,110,40,.28)'; g.fill();
      path('pfsD'); g.lineTo(X(last.y), Y(0)); g.lineTo(X(0), Y(0)); g.fillStyle = 'rgba(16,80,70,.9)'; g.fill();
    }
    const line = (k, c, dash) => { path(k); g.strokeStyle = c; g.lineWidth = big ? 2.4 : 1.6; g.setLineDash(dash ? [4, 3] : []); g.stroke(); g.setLineDash([]); };
    line('osS', '#94a3b8', 1); line('pfsS', '#fbbf24', 1); line('osD', '#38bdf8'); line('pfsD', '#34d399');
    if (big) {
      g.fillStyle = '#94a3b8'; g.font = '10px Menlo, monospace'; g.textAlign = 'right'; g.textBaseline = 'middle';
      for (const f of [0, 0.5, 1]) g.fillText(f * 100 + '%', L - 5, Y(f)); g.textAlign = 'center';
      for (const y of [0, 6, 12]) g.fillText(y + 'y', X(y), h - 7);
      g.textAlign = 'left'; g.fillText('┄ SoC', L + 6, 9); g.fillStyle = '#38bdf8'; g.fillText('━ OS', w - 96, 9); g.fillStyle = '#34d399'; g.fillText('━ PFS', w - 52, 9);
    }
  }
  function drawPlane(cv, m) {
    const dpr = devicePixelRatio || 1, w = cv.clientWidth, h = cv.clientHeight; if (!w) return;
    cv.width = w * dpr; cv.height = h * dpr; const g = cv.getContext('2d'); g.scale(dpr, dpr);
    const qMax = Math.max(1.2, m.dQ * 1.35), qMin = Math.min(-0.25, m.dQ * 1.3), cMax = Math.max(40000, m.costPP * 1.35);
    const X = (q) => 20 + ((w - 40) * (q - qMin)) / (qMax - qMin), Y = (c) => h - 24 - ((h - 50) * c) / cMax;
    g.fillStyle = 'rgba(16,80,70,.45)'; g.beginPath(); g.moveTo(X(0), Y(0)); g.lineTo(X(qMax), Y(Math.min(cMax, qMax * 30000))); g.lineTo(X(qMax), Y(0)); g.fill();
    g.strokeStyle = '#64748b'; g.lineWidth = 1.5; g.beginPath(); g.moveTo(X(qMin), Y(0)); g.lineTo(X(qMax), Y(0)); g.moveTo(X(0), Y(0) + 14); g.lineTo(X(0), 14); g.stroke();
    g.font = '10px Menlo, monospace'; g.setLineDash([4, 3]);
    for (const [t, c] of [[20000, '#34d399'], [30000, '#fbbf24'], [50000, '#a78bfa']]) {
      const q = Math.min(qMax, cMax / t); g.strokeStyle = c; g.beginPath(); g.moveTo(X(0), Y(0)); g.lineTo(X(q), Y(q * t)); g.stroke(); g.fillStyle = c; g.textAlign = 'right'; g.fillText('£' + t / 1000 + 'k', X(q) - 3, Y(q * t) + (q < qMax ? 10 : -6));
    }
    g.setLineDash([]); g.fillStyle = '#94a3b8'; g.textAlign = 'left'; g.fillText('↑ ΔCost (£)', X(0) + 6, 16); g.textAlign = 'right'; g.fillText('ΔQALYs →', w - 12, Y(0) + 14);
    const px = X(m.dQ), py = Y(Math.min(cMax, m.costPP)); g.fillStyle = '#0f172a'; g.beginPath(); g.arc(px, py, 8, 0, 7); g.fill(); g.fillStyle = '#ef4444'; g.beginPath(); g.arc(px, py, 5.5, 0, 7); g.fill();
    g.fillStyle = '#f8fafc'; g.font = 'bold 11px Menlo, monospace'; g.textAlign = px > w * 0.6 ? 'right' : 'left'; g.fillText(`Run (${sgn(m.dQ)} Q, £${Math.round(m.costPP / 1000)}k)`, px + (px > w * 0.6 ? -12 : 12), py - 2);
  }
  function icerText(m) { return m.total === 0 ? '£0 / QALY' : m.dQ <= 1e-4 ? 'DOMINATED' : gbp(m.icer) + ' / QALY'; }
  function updateHud() {
    const m = sim.metrics(), c = sim.c, n = sim.cfg.n, k = m.counts;
    $('year').textContent = `YEAR ${sim.year.toFixed(2)} / ${sim.cfg.horizon.toFixed(1)}`; $('ybar').firstElementChild.style.width = sim.prog * 100 + '%';
    $('haz').textContent = sim.hazard.toFixed(1) + 'x HAZARD';
    const pc = (x) => `${x}/${n} (${Math.round((x / n) * 100)}%)`;
    $('s-pfs').textContent = `PFS u=0.78 | ${pc(k.pfs)}`; $('s-cross').textContent = `PFS→PD CROSSING | ${k.cross}`; $('s-cross').classList.toggle('hot', k.cross > 0);
    $('s-pd').textContent = `PD u=0.50 | ${pc(k.pd)}`; $('s-dy').textContent = `PD→DEATH | ${k.dying}`; $('s-dead').textContent = `DEATH u=0.00 | ${pc(k.dead)}`;
    $('hp').textContent = Math.max(0, Math.round(pl.hp)) + '%'; $('hpfill').style.width = clamp(pl.hp, 0, 100) + '%';
    $('pas').textContent = pas > 0 ? `PAS −50% ${pas.toFixed(0)}s` : ''; $('dosecost').textContent = gbp(sim.doseCost(pas > 0));
    $('doses').textContent = c.doses + ' DOSES'; $('spend').textContent = gbp(m.total); $('cpp').textContent = gbp(m.costPP); $('waste').textContent = gbp(c.wasteCost + c.other);
    $('rsn').textContent = `${c.resp} / ${c.sd} / ${c.non}`; $('metk').textContent = `${stats.metKills} / ${c.latches}`;
    const ic = $('icer'); ic.textContent = icerText(m);
    ic.style.color = m.total === 0 ? '#e2e8f0' : m.dQ <= 1e-4 ? '#f87171' : m.icer <= 20000 ? '#4ade80' : m.icer <= 30000 ? '#2dd4bf' : m.icer <= 50000 ? '#fbbf24' : '#f87171';
    $('nmb').textContent = 'NMB ' + (m.nmb < 0 ? '−' : '') + gbp(Math.abs(m.nmb)); $('qd').textContent = m.D.q.toFixed(3); $('qs').textContent = m.S.q.toFixed(3); $('dq').textContent = sgn(m.dQ, 3);
    $('bpm').textContent = (surge > 0 ? '★ FEVER ♪ ' : '♪ ') + Sfx.state.bpm + ' BPM';
    drawCurves($('chart'), false); measureHud();
  }
  const career = () => { try { return JSON.parse(localStorage.getItem('clickymab3d') || '{}'); } catch (e) { return {}; } };
  function careerLine() {
    const c = career(); if (!c.runs) return 'No NICE submissions recorded yet — step up to the appraisal committee!';
    return `Career Submissions: ${c.runs} | NICE Approved (≤£30k): ${c.approved || 0} | Best ICER: ${c.best ? gbp(c.best) + '/QALY' : '—'} | Max ΔQALYs: ${sgn(c.maxDQ || 0)}`;
  }
  function endRun() {
    state = 'end'; if (document.pointerLockElement) document.exitPointerLock();
    Sfx.setFever(false); Sfx.stopMusic();
    const m = sim.metrics(), v = sim.verdict(m), c = sim.c, cr = career();
    Sfx.play(v.approved ? 'win' : 'lose');
    cr.runs = (cr.runs || 0) + 1; if (v.approved) { cr.approved = (cr.approved || 0) + 1; cr.best = cr.best ? Math.min(cr.best, m.icer) : m.icer; } cr.maxDQ = Math.max(cr.maxDQ || 0, m.dQ);
    try { localStorage.setItem('clickymab3d', JSON.stringify(cr)); } catch (e) { /* private mode */ }
    const waste = c.miss + c.wPfs + c.wPd + c.wDead + c.repeat, pl2 = (n) => (n === 1 ? '' : 's'), audit = [];
    if (c.offLabel) audit.push(`MHRA/NICE Compliance Flag: ${c.offLabel} off-label administration${pl2(c.offLabel)} during PD → Death transitions (wasted ${gbp(c.offLabel * 10000)}).`);
    audit.push(`Resource Wastage Audit: ${waste} unproductive dose${pl2(waste)} (misses: ${c.miss}, already-PFS: ${c.wPfs}, post-PD: ${c.wPd}, futile re-challenge: ${c.repeat}) plus ${c.non} non-responder${pl2(c.non)}. Total waste ${gbp(c.wasteCost)}.`);
    audit.push(`Stochastic Sampling Check: Observed DCR ${Math.round(m.obsDcr * 100)}% (${c.resp + c.sd}/${m.attempts} crossings) vs drawn true trial DCR ${Math.round((sim.pResp + sim.pSD) * 100)}% (including ${c.surges} Biomarker surge window${pl2(c.surges)}).`);
    audit.push(`Discounted Sensitivity (3.5% p.a.): ΔQALY = ${sgn(m.dDQ)}, Discounted ICER = ${Number.isFinite(m.discIcer) ? gbp(m.discIcer) + '/QALY' : 'DOMINATED'} | Half-Cycle Correction: N/A (continuous 60fps Δt!).`);
    audit.push(`Combat Addendum: ${stats.metKills} metastases resected, ${c.latches} latched on. Reviewer #2 silenced ${stats.revKills}×. Desk rejections: ${stats.deaths} (${gbp(c.other)} in resubmission fees).`);
    const row = (name, a, cost, icer, cls = '') => `<tr class="${cls}"><td>${name}</td><td>${a[0]}</td><td>${a[1]}</td><td>${a[2]}</td><td><b>${a[3]}</b></td><td>${cost}</td><td>${icer}</td></tr>`;
    const f = (x) => x.toFixed(2);
    $('endcard').innerHTML = `
      <div class="verd">
        <div class="vbox eff"><div class="k">Clinical Effectiveness Rating</div><div class="h">${v.eff[1]}</div><div>${v.eff[2]}</div></div>
        <div class="vbox ${v.ce[0]}"><div class="k">Cost-Effectiveness &amp; NICE Verdict</div><div class="h">${v.ce[1]}</div><div>${v.ce[2]}</div></div>
      </div>
      <div class="charts">
        <div>Final Partitioned Survival Curves (Clickymab vs SoC) — ${sim.trial}<canvas id="endcurve"></canvas></div>
        <div>Cost-Effectiveness Plane (ΔQALYs vs ΔCost / Patient)<canvas id="endplane"></canvas></div>
      </div>
      <table><tr><th>STRATEGY</th><th>MEAN PFS YRS</th><th>MEAN PD YRS</th><th>TOTAL LIFE-YRS</th><th>AVG QALYS</th><th>COST / PATIENT</th><th>ICER (£/QALY)</th></tr>
        ${row('<b>Clickymab™ Arm</b>', [f(m.D.pfs), f(m.D.pd), f(m.D.ly), m.D.q.toFixed(3)], gbp(m.costPP), '—')}
        ${row('SoC Comparator (No Drug, No Doctor)', [f(m.S.pfs), f(m.S.pd), f(m.S.ly), m.S.q.toFixed(3)], '£0', '—')}
        ${row('Incremental (Clickymab vs SoC)', [sgn(m.D.pfs - m.S.pfs), sgn(m.D.pd - m.S.pd), sgn(m.D.ly - m.S.ly), sgn(m.dQ, 3)], '+' + gbp(m.costPP), icerText(m).replace(' / ', '/'), 'inc' + (v.approved ? ' pos' : ''))}
      </table>
      <div class="audit"><h3>EAG Reviewer #2 Audit &amp; Stochastic Commentary</h3><ul>${audit.map((a) => `<li>${a}</li>`).join('')}</ul></div>
      <div class="career">${careerLine()}</div>
      <div class="btns" style="margin-top:12px"><button id="again">▶ NEW MODEL RUN (NEW RANDOM DRAW)</button><button class="ghost" id="totitle">TITLE</button></div>`;
    $('hud').classList.add('hidden'); $('end').classList.remove('hidden');
    drawCurves($('endcurve'), true); drawPlane($('endplane'), m);
    $('again').onclick = start; $('totitle').onclick = () => { $('end').classList.add('hidden'); $('title').classList.remove('hidden'); $('career').textContent = careerLine(); state = 'title'; Object.assign(pl, { x: 18, z: 12.5, pitch: 0 }); };
  }

  // ================================================================ FLOW + INPUT
  const lock = () => { try { const p = glc.requestPointerLock(); if (p && p.catch) p.catch(() => {}); } catch (e) { /* headless */ } };
  function start() {
    if (document.activeElement && document.activeElement.blur) document.activeElement.blur();
    Sfx.init(); Sfx.setFever(false); Sfx.stopMusic(); Sfx.startMusic(); newRun();
    for (const id of ['title', 'end', 'pause']) $(id).classList.add('hidden'); $('hud').classList.remove('hidden');
    state = 'play'; mouseL = mouseR = false; lock(); updateHud(); resize();
  }
  function pause() { if (state !== 'play') return; state = 'pause'; mouseL = mouseR = false; $('pause').classList.remove('hidden'); if (document.pointerLockElement) document.exitPointerLock(); }
  function resume() { if (state !== 'pause') return; $('pause').classList.add('hidden'); state = 'play'; lock(); }
  $('start').onclick = start; $('resume').onclick = resume; $('restart').onclick = start;
  addEventListener('keydown', (e) => {
    keys[e.code] = true;
    if (e.code === 'KeyP') state === 'play' ? pause() : resume();
    if (e.code === 'KeyM') Sfx.toggleMute();
    if (['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.code)) e.preventDefault();
  });
  addEventListener('keyup', (e) => { keys[e.code] = false; });
  addEventListener('blur', () => { for (const k in keys) keys[k] = false; mouseL = mouseR = false; });
  addEventListener('mousedown', (e) => {
    if (state !== 'play') return;
    if (!document.pointerLockElement && hadLock) { lock(); return; }
    if (e.button === 0) mouseL = true; if (e.button === 2) mouseR = true;
  });
  addEventListener('mouseup', (e) => { if (e.button === 0) mouseL = false; if (e.button === 2) mouseR = false; });
  addEventListener('contextmenu', (e) => e.preventDefault());
  addEventListener('mousemove', (e) => {
    if (state !== 'play' || document.pointerLockElement !== glc) return;
    pl.a += e.movementX * 0.0023; pl.pitch = clamp(pl.pitch - e.movementY * 0.0019, -0.6, 0.6);
  });
  document.addEventListener('pointerlockchange', () => { if (document.pointerLockElement === glc) hadLock = true; else if (state === 'play' && hadLock) pause(); });

  buildDecor(); vis = sim.patients.map((p, i) => ({ x: 2.6 + (i % 4) * 2.3, z: 3.6 + ((i / 4) | 0) * 2.5, pal: i % Art.NPAL, moving: false }));
  $('career').textContent = careerLine(); resize();
  let last = performance.now();
  function frame(t) {
    const dt = Math.min(0.05, (t - last) / 1000); last = t;
    if (state === 'play') update(dt); else if (state === 'title') { time += dt; pl.a += dt * 0.16; }
    render(); requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
  // test / debug hooks
  window.G = { get sim() { return sim; }, get state() { return state; }, pl, keys, start, update, render, get stats() { return stats; }, fireDose, fireGun,
    get ents() { return { vis, mets, revs, pickups, shots }; }, spawnMet, spawnRev, setSurge(s) { surge = s; } };
})();
