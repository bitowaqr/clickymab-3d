// CLICKYMAB 3D — all art is generated here at boot. No image assets.
window.Art = (() => {
  'use strict';
  const mk = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; };
  let seed = 90210;
  const rnd = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; };
  const speckle = (g, amt = 0.5) => {
    for (let i = 0; i < 4096 * amt; i++) {
      g.fillStyle = rnd() < 0.55 ? 'rgba(0,0,0,.13)' : 'rgba(255,255,255,.07)';
      g.fillRect((rnd() * 64) | 0, (rnd() * 64) | 0, 1, 1);
    }
  };
  const txt = (g, s, x, y, col, size = 9) => {
    g.font = `bold ${size}px Menlo, Consolas, monospace`; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.fillStyle = col; g.fillText(s, x, y);
  };
  const R = (g, x, y, w, h, c) => { g.fillStyle = c; g.fillRect(x, y, w, h); };

  // ------------------------------------------------------------ wall / floor / ceiling tiles (8x8 atlas of 64px)
  const T = {
    W_PFS: 0, W_PFS_SIGN: 1, W_HALL: 2, W_HALL_SIGN: 3, W_PD: 4, W_PD_SIGN: 5, W_GREY: 6, W_GREY_SIGN: 7,
    W_MORGUE: 8, W_MORGUE_SIGN: 9, W_PHARM: 10, W_LAB: 11, W_PILLAR: 12, W_NICE: 13, W_REV: 14,
    F_PFS: 16, F_HALL: 17, F_PD: 18, F_GREY: 19, F_MORGUE: 20, F_WHITE: 21, C_PANEL: 24, C_LAMP: 25, C_MORGUE: 26,
  };
  function wallPfs(g) {
    R(g, 0, 0, 64, 64, '#3f958a');
    for (let y = 0; y < 64; y += 16) for (let x = 0; x < 64; x += 16) {
      R(g, x, y, 16, 1, '#5cb5a8'); R(g, x, y, 1, 16, '#5cb5a8'); R(g, x + 15, y, 1, 16, '#2a6a62'); R(g, x, y + 15, 16, 1, '#2a6a62');
    }
    R(g, 0, 38, 64, 5, '#e6f5ee'); R(g, 0, 43, 64, 1, '#93b8ab'); R(g, 0, 57, 64, 7, '#1f4d48'); R(g, 0, 57, 64, 1, '#3a7a72');
    speckle(g, 0.35);
  }
  function wallHall(g) {
    R(g, 0, 0, 64, 64, '#c9bf94');
    for (let x = 0; x < 64; x += 32) { R(g, x, 0, 1, 64, '#8f8763'); R(g, x + 1, 0, 1, 64, '#e2dab4'); }
    R(g, 0, 42, 64, 12, '#facc15');
    g.save(); g.beginPath(); g.rect(0, 42, 64, 12); g.clip(); g.fillStyle = '#18181b';
    for (let x = -16; x < 80; x += 16) { g.beginPath(); g.moveTo(x, 54); g.lineTo(x + 8, 54); g.lineTo(x + 20, 42); g.lineTo(x + 12, 42); g.fill(); }
    g.restore();
    R(g, 0, 41, 64, 1, '#6b6547'); R(g, 0, 54, 64, 1, '#6b6547'); R(g, 0, 58, 64, 6, '#3d3a2a'); speckle(g, 0.45);
  }
  function wallPd(g) {
    R(g, 0, 0, 64, 64, '#5a3113');
    for (let row = 0; row < 8; row++) for (let x = -16; x < 64; x += 16) {
      const ox = x + (row % 2 ? 8 : 0), sh = 140 + ((rnd() * 40) | 0);
      R(g, ox, row * 8, 15, 7, `rgb(${sh},${(sh * 0.52) | 0},${(sh * 0.24) | 0})`); R(g, ox, row * 8, 15, 1, 'rgba(255,220,160,.18)');
    }
    for (let i = 0; i < 5; i++) { const x = (rnd() * 60) | 0, h = 10 + ((rnd() * 30) | 0); R(g, x, 0, 2, h, 'rgba(30,12,0,.35)'); R(g, x, h, 2, 2, 'rgba(30,12,0,.2)'); }
    R(g, 0, 58, 64, 6, '#2e1808'); speckle(g, 0.6);
  }
  function wallGrey(g) {
    R(g, 0, 0, 64, 64, '#596070');
    for (let y = 0; y < 64; y += 32) for (let x = 0; x < 64; x += 32) {
      R(g, x, y, 32, 1, '#8b93a5'); R(g, x, y, 1, 32, '#8b93a5'); R(g, x + 31, y, 1, 32, '#353a45'); R(g, x, y + 31, 32, 1, '#353a45');
      for (const [a, b] of [[3, 3], [27, 3], [3, 27], [27, 27]]) { R(g, x + a, y + b, 2, 2, '#aab2c4'); R(g, x + a + 1, y + b + 1, 1, 1, '#2b2f38'); }
    }
    speckle(g, 0.7);
  }
  function wallMorgue(g) {
    R(g, 0, 0, 64, 64, '#2b1840');
    for (let row = 0; row < 4; row++) for (let x = -20; x < 64; x += 22) {
      const ox = x + ((row * 9) % 22), s = 50 + ((rnd() * 30) | 0);
      R(g, ox, row * 16, 21, 15, `rgb(${s},${(s * 0.55) | 0},${(s * 1.5) | 0})`); R(g, ox, row * 16, 21, 1, 'rgba(220,180,255,.2)');
    }
    g.strokeStyle = '#d946ef'; g.lineWidth = 1; g.globalAlpha = 0.7;
    for (let i = 0; i < 3; i++) { g.beginPath(); let x = rnd() * 64, y = 0; g.moveTo(x, y); while (y < 64) { x += rnd() * 12 - 6; y += 6 + rnd() * 8; g.lineTo(x, y); } g.stroke(); }
    g.globalAlpha = 1; speckle(g, 0.6);
  }
  const sign = (g, bg, fg, l1, l2, border) => {
    R(g, 8, 8, 48, 28, border || '#111'); R(g, 10, 10, 44, 24, bg); txt(g, l1, 32, 17, fg, 10); txt(g, l2, 32, 28, fg, 8);
  };
  const TILES = {
    [T.W_PFS]: wallPfs,
    [T.W_PFS_SIGN]: (g) => { wallPfs(g); R(g, 10, 6, 44, 30, '#0f3d36'); R(g, 12, 8, 40, 26, '#ecfdf5'); R(g, 16, 16, 12, 4, '#16a34a'); R(g, 20, 12, 4, 12, '#16a34a'); txt(g, 'PFS', 41, 15, '#065f46', 9); txt(g, 'u=.78', 39, 27, '#065f46', 7); },
    [T.W_HALL]: wallHall,
    [T.W_HALL_SIGN]: (g) => { wallHall(g); sign(g, '#18181b', '#fde047', '>>>>', 'ON-LABEL', '#facc15'); },
    [T.W_PD]: wallPd,
    [T.W_PD_SIGN]: (g) => { wallPd(g); sign(g, '#431407', '#fdba74', 'PD', 'u = 0.50', '#fb923c'); },
    [T.W_GREY]: wallGrey,
    [T.W_GREY_SIGN]: (g) => { wallGrey(g); sign(g, '#facc15', '#18181b', 'OFF-', 'LABEL!', '#18181b'); },
    [T.W_MORGUE]: wallMorgue,
    [T.W_MORGUE_SIGN]: (g) => {
      wallMorgue(g); R(g, 20, 8, 24, 20, '#e9d5ff'); R(g, 24, 28, 16, 6, '#e9d5ff'); R(g, 24, 14, 6, 7, '#1e1033'); R(g, 34, 14, 6, 7, '#1e1033');
      R(g, 31, 22, 2, 4, '#1e1033'); for (let x = 26; x < 38; x += 4) R(g, x, 29, 1, 5, '#1e1033'); txt(g, 'u = 0.00', 32, 44, '#f0abfc', 9);
    },
    [T.W_PHARM]: (g) => {
      R(g, 0, 0, 64, 64, '#1e293b');
      const cols = ['#f87171', '#60a5fa', '#fbbf24', '#34d399', '#f472b6', '#e5e7eb', '#a78bfa'];
      for (let s = 0; s < 3; s++) {
        const y = 4 + s * 20; R(g, 0, y + 14, 64, 3, '#94a3b8'); R(g, 0, y + 17, 64, 1, '#0f172a');
        for (let x = 2; x < 62; x += 7) { const h = 7 + ((rnd() * 6) | 0), c = cols[(rnd() * cols.length) | 0]; R(g, x, y + 14 - h, 5, h, c); R(g, x + 1, y + 12 - h, 3, 2, '#f8fafc'); R(g, x, y + 16 - h, 5, 2, 'rgba(255,255,255,.6)'); }
      }
      speckle(g, 0.2);
    },
    [T.W_LAB]: (g) => {
      R(g, 0, 0, 64, 64, '#1f2937'); R(g, 0, 0, 64, 2, '#4b5563'); R(g, 6, 8, 52, 30, '#0b1220'); R(g, 8, 10, 48, 26, '#052e2b');
      g.strokeStyle = '#34d399'; g.lineWidth = 1.5; g.beginPath(); g.moveTo(9, 13);
      let x = 9, y = 13; while (x < 54) { x += 4 + rnd() * 5; g.lineTo(x, y); y += 2 + rnd() * 4; g.lineTo(x, Math.min(y, 34)); } g.stroke();
      g.strokeStyle = '#fbbf24'; g.setLineDash([2, 2]); g.beginPath(); g.moveTo(9, 13); g.lineTo(22, 20); g.lineTo(34, 31); g.lineTo(54, 34); g.stroke(); g.setLineDash([]);
      for (let i = 0; i < 6; i++) R(g, 8 + i * 9, 44, 5, 5, ['#ef4444', '#22c55e', '#eab308', '#3b82f6'][i % 4]);
      R(g, 8, 54, 48, 3, '#374151'); speckle(g, 0.3);
    },
    [T.W_PILLAR]: (g) => {
      R(g, 0, 0, 64, 64, '#64748b'); for (let x = 0; x < 64; x += 8) { R(g, x, 0, 2, 64, '#94a3b8'); R(g, x + 6, 0, 2, 64, '#334155'); }
      for (const y of [0, 56]) { R(g, 0, y, 64, 8, '#facc15'); g.fillStyle = '#18181b'; for (let x = -8; x < 70; x += 12) { g.beginPath(); g.moveTo(x, y + 8); g.lineTo(x + 6, y + 8); g.lineTo(x + 12, y); g.lineTo(x + 6, y); g.fill(); } }
      speckle(g, 0.4);
    },
    [T.W_NICE]: (g) => { wallPfs(g); R(g, 8, 4, 48, 34, '#0b1b3a'); R(g, 10, 6, 44, 30, '#1e3a8a'); txt(g, 'NICE', 32, 13, '#fff', 11); txt(g, '£20–30K', 32, 23, '#fde047', 8); txt(g, 'PER QALY', 32, 31, '#bfdbfe', 7); },
    [T.W_REV]: (g) => {
      wallPd(g); R(g, 8, 4, 48, 34, '#111'); R(g, 10, 6, 44, 30, '#f5f5f4');
      g.fillStyle = '#111'; g.beginPath(); g.ellipse(32, 15, 13, 6, 0, 0, 7); g.fill(); g.fillStyle = '#dc2626'; g.beginPath(); g.arc(32, 15, 4, 0, 7); g.fill(); R(g, 31, 14, 2, 2, '#111');
      txt(g, 'REVIEWER', 32, 25, '#111', 7); txt(g, '#2 SEES U', 32, 32, '#dc2626', 7);
    },
    [T.F_PFS]: (g) => { for (let y = 0; y < 2; y++) for (let x = 0; x < 2; x++) R(g, x * 32, y * 32, 32, 32, (x + y) % 2 ? '#7fb5a2' : '#cfe7da'); speckle(g, 0.5); },
    [T.F_HALL]: (g) => {
      R(g, 0, 0, 64, 64, '#262b29'); R(g, 0, 0, 64, 1, '#3b423f'); R(g, 0, 0, 1, 64, '#3b423f');
      g.strokeStyle = '#eab308'; g.lineWidth = 5; g.lineJoin = 'miter';
      for (const x of [12, 34]) { g.beginPath(); g.moveTo(x, 14); g.lineTo(x + 16, 32); g.lineTo(x, 50); g.stroke(); }
      speckle(g, 0.7);
    },
    [T.F_PD]: (g) => {
      for (let y = 0; y < 2; y++) for (let x = 0; x < 2; x++) { R(g, x * 32, y * 32, 32, 32, (x + y) % 2 ? '#7c4a20' : '#8f5a2a'); R(g, x * 32, y * 32, 32, 1, '#4a2a10'); R(g, x * 32, y * 32, 1, 32, '#4a2a10'); }
      g.strokeStyle = '#3b1f0a'; g.beginPath(); g.moveTo(10, 5); g.lineTo(22, 20); g.lineTo(18, 34); g.lineTo(30, 50); g.stroke(); speckle(g, 0.8);
    },
    [T.F_GREY]: (g) => {
      R(g, 0, 0, 64, 64, '#30343d'); for (let y = 2; y < 64; y += 8) for (let x = 2; x < 64; x += 8) R(g, x, y, 5, 5, '#1d2026');
      g.strokeStyle = 'rgba(234,179,8,.35)'; g.lineWidth = 4; g.beginPath(); g.moveTo(22, 14); g.lineTo(40, 32); g.lineTo(22, 50); g.stroke(); speckle(g, 0.5);
    },
    [T.F_MORGUE]: (g) => {
      R(g, 0, 0, 64, 64, '#231433'); R(g, 0, 0, 64, 1, '#120a1c'); R(g, 0, 32, 64, 1, '#120a1c'); R(g, 0, 0, 1, 32, '#120a1c'); R(g, 32, 32, 1, 32, '#120a1c');
      g.strokeStyle = '#86198f'; g.beginPath(); g.moveTo(5, 40); g.lineTo(20, 46); g.lineTo(26, 60); g.moveTo(40, 4); g.lineTo(48, 18); g.lineTo(60, 22); g.stroke(); speckle(g, 0.8);
    },
    [T.F_WHITE]: (g) => { R(g, 0, 0, 64, 64, '#cbd5e1'); for (let y = 0; y < 64; y += 16) for (let x = 0; x < 64; x += 16) { R(g, x, y, 16, 1, '#8ea0b8'); R(g, x, y, 1, 16, '#8ea0b8'); } speckle(g, 0.4); },
    [T.C_PANEL]: (g) => { R(g, 0, 0, 64, 64, '#4b5158'); for (let y = 0; y < 64; y += 32) for (let x = 0; x < 64; x += 32) { R(g, x, y, 32, 2, '#2c3035'); R(g, x, y, 2, 32, '#2c3035'); } speckle(g, 0.6); },
    [T.C_LAMP]: (g) => { R(g, 0, 0, 64, 64, '#4b5158'); R(g, 8, 16, 48, 32, '#1f2226'); R(g, 10, 18, 48 - 4, 28, '#fffbe6'); R(g, 10, 31, 44, 2, '#d6d0ae'); R(g, 31, 18, 2, 28, '#d6d0ae'); },
    [T.C_MORGUE]: (g) => { R(g, 0, 0, 64, 64, '#160d21'); R(g, 0, 20, 64, 6, '#3b2a52'); R(g, 0, 20, 64, 1, '#5b4380'); R(g, 40, 0, 5, 64, '#2e2040'); speckle(g, 0.6); },
  };
  function buildTiles() {
    const c = mk(512, 512), g = c.getContext('2d');
    for (const k in TILES) {
      const i = +k; g.save(); g.translate((i % 8) * 64, ((i / 8) | 0) * 64); g.beginPath(); g.rect(0, 0, 64, 64); g.clip(); TILES[k](g); g.restore();
    }
    return c;
  }

  // ------------------------------------------------------------ sprites (16x16 atlas of 64px cells, drawn on a 32-unit grid)
  const SP = {
    PATIENT: 0, MET: 24, MET_SPLAT: 26, REV: 28, REV_ATK: 30, REV_DEAD: 31, GHOST: 32, HELIX: 33, PAS: 35, COFFEE: 36, TAPE: 37,
    SPARK_G: 38, SPARK_Y: 39, PUFF: 40, GOO: 41, I_BANG: 42, I_X: 43, I_STAR: 44, I_SD: 45, I_SKULL: 46,
    BED: 47, IV: 48, PLANT: 49, BARREL: 50, GRAVE: 51, CANDLE: 52, PORTAL: 53, VENT: 55, POUND: 56, PLUS: 57, SPARK_R: 58,
  };
  const PALS = [
    { skin: '#f2c9a0', hair: '#5b3a1e', gown: '#f472b6', trim: '#fbcfe8' }, { skin: '#c68e5e', hair: '#111827', gown: '#38bdf8', trim: '#bae6fd' },
    { skin: '#f5d6b8', hair: '#d97706', gown: '#fbbf24', trim: '#fef3c7' }, { skin: '#8d5a3b', hair: '#27272a', gown: '#a78bfa', trim: '#ddd6fe' },
    { skin: '#e8b88a', hair: '#9ca3af', gown: '#34d399', trim: '#a7f3d0' }, { skin: '#f0c4a0', hair: '#7c2d12', gown: '#fb923c', trim: '#fed7aa' },
  ];
  const circ = (g, x, y, r, c) => { g.fillStyle = c; g.beginPath(); g.arc(x, y, r, 0, 7); g.fill(); };
  const ell = (g, x, y, rx, ry, c) => { g.fillStyle = c; g.beginPath(); g.ellipse(x, y, rx, ry, 0, 0, 7); g.fill(); };
  function patient(g, pal, frame) {
    const sick = frame >= 2, alt = frame & 1, hy = sick ? 7 : 3, hx = sick ? 13 : 12;
    const skin = sick ? '#b9c48a' : pal.skin, by = hy + 7;
    R(g, 12, 25, 3, alt ? 5 : 6, '#e5e7eb'); R(g, 17, 25, 3, alt ? 6 : 5, '#e5e7eb');
    R(g, 11, alt ? 29 : 30, 4, 2, '#475569'); R(g, 17, alt ? 30 : 29, 4, 2, '#475569');
    R(g, 10, by, 12, 26 - by, pal.gown); R(g, 10, by, 12, 1, pal.trim); R(g, 15, by, 2, 26 - by, pal.trim);
    R(g, 12, by + 4, 1, 1, pal.trim); R(g, 19, by + 7, 1, 1, pal.trim); R(g, 12, by + 10, 1, 1, pal.trim);
    R(g, 8, by + 1, 2, alt ? 7 : 8, pal.gown); R(g, 22, by + 1, 2, alt ? 8 : 7, pal.gown); R(g, 8, by + (alt ? 8 : 9), 2, 2, skin); R(g, 22, by + (alt ? 9 : 8), 2, 2, skin);
    R(g, hx, hy, 8, 7, skin); R(g, hx, hy - 1, 8, 3, pal.hair); R(g, hx - 1, hy, 1, 4, pal.hair); R(g, hx + 8, hy, 1, 4, pal.hair);
    R(g, hx + 2, hy + 3, 1, 2, '#111'); R(g, hx + 5, hy + 3, 1, 2, '#111');
    if (sick) {
      R(g, hx + 2, hy + 6, 4, 1, '#4d5a2a');
      circ(g, 23, hy + 5, 4, '#a21caf'); circ(g, 25, hy + 3, 2, '#c026d3'); R(g, 22, hy + 4, 2, 2, '#fef08a'); R(g, 23, hy + 5, 1, 1, '#111');
      R(g, 5, 4, 1, 27, '#cbd5e1'); R(g, 3, 30, 5, 1, '#94a3b8'); R(g, 3, 4, 5, 6, '#fde68a'); R(g, 4, 5, 3, 2, '#fffbeb'); R(g, 5, 10, 1, 6, '#fca5a5');
    } else { R(g, hx + 2, hy + 5, 1, 1, '#9f1239'); R(g, hx + 3, hy + 6, 2, 1, '#9f1239'); R(g, hx + 5, hy + 5, 1, 1, '#9f1239'); }
  }
  function met(g, f) {
    const sq = f ? 1 : 0;
    R(g, f ? 8 : 10, 27, 4, 4, '#701a45'); R(g, f ? 20 : 18, 27, 4, 4, '#701a45');
    ell(g, 16, 18 + sq, 11, 10 - sq, '#be185d'); circ(g, 8, 12 + sq, 4, '#db2777'); circ(g, 24, 13 + sq, 5, '#9d174d'); circ(g, 16, 9 + sq, 5, '#e11d74');
    ell(g, 16, 22 + sq, 7, 4, '#1a0510');
    g.fillStyle = '#fff'; for (let x = 10; x < 22; x += 3) { g.beginPath(); g.moveTo(x, 19 + sq); g.lineTo(x + 3, 19 + sq); g.lineTo(x + 1.5, 22.5 + sq); g.fill(); g.beginPath(); g.moveTo(x, 26 + sq); g.lineTo(x + 3, 26 + sq); g.lineTo(x + 1.5, 23 + sq); g.fill(); }
    for (const [x, y, r] of [[11, 14, 2.5], [20, 13, 3], [16, 9, 2]]) { circ(g, x, y + sq, r, '#fde047'); R(g, x - 0.5, y - 1 + sq, 1, 2, '#111'); }
  }
  function reviewer(g, f) {
    const b = f === 1 ? 1 : 0, atk = f === 2;
    g.fillStyle = '#3b3550'; g.beginPath(); g.moveTo(16, 2 + b); g.lineTo(26, 10 + b); g.lineTo(27, 22); g.lineTo(24, 30); g.lineTo(21, 26); g.lineTo(18, 31); g.lineTo(15, 26); g.lineTo(11, 30); g.lineTo(8, 24); g.lineTo(5, 22); g.lineTo(6, 10 + b); g.fill();
    g.fillStyle = '#565070'; g.beginPath(); g.moveTo(16, 2 + b); g.lineTo(22, 8 + b); g.lineTo(16, 6 + b); g.lineTo(10, 8 + b); g.fill();
    ell(g, 16, 11 + b, 6, 5, '#0d0b14');
    for (const x of [13, 19]) { circ(g, x, 11 + b, 2.6, '#e5e7eb'); circ(g, x, 11 + b, atk ? 2 : 1.2, '#ef4444'); }
    R(g, 15, 10.5 + b, 2, 1, '#e5e7eb');
    R(g, 3, 16, 9, 11, '#a16207'); R(g, 4, 17, 7, 9, '#fafaf9'); R(g, 6, 15, 3, 2, '#9ca3af'); for (let y = 19; y < 25; y += 2) R(g, 5, y, 5, 1, '#dc2626');
    if (atk) { R(g, 26, 6, 2, 10, '#dc2626'); R(g, 26, 4, 2, 2, '#fecaca'); R(g, 24, 15, 5, 3, '#a8a29e'); } else { R(g, 24, 17, 6, 2, '#dc2626'); R(g, 29, 17, 2, 2, '#fecaca'); R(g, 23, 16, 3, 4, '#a8a29e'); }
  }
  const star = (g, x, y, r, c, n = 4) => { g.fillStyle = c; g.beginPath(); for (let i = 0; i < n * 2; i++) { const a = (i * Math.PI) / n, rr = i % 2 ? r * 0.38 : r; g.lineTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr); } g.fill(); };
  const SPRITES = {
    [SP.MET]: (g) => met(g, 0), [SP.MET + 1]: (g) => met(g, 1),
    [SP.MET_SPLAT]: (g) => { ell(g, 16, 20, 12, 8, '#be185d'); circ(g, 8, 12, 3, '#db2777'); circ(g, 25, 10, 2, '#db2777'); circ(g, 17, 7, 2, '#9d174d'); circ(g, 13, 19, 3, '#fde047'); circ(g, 21, 22, 2, '#fde047'); },
    [SP.MET_SPLAT + 1]: (g) => { ell(g, 16, 28, 13, 3, '#831843'); ell(g, 12, 27, 5, 2, '#be185d'); circ(g, 22, 27, 1.5, '#fde047'); },
    [SP.REV]: (g) => reviewer(g, 0), [SP.REV + 1]: (g) => reviewer(g, 1), [SP.REV_ATK]: (g) => reviewer(g, 2),
    [SP.REV_DEAD]: (g) => { for (const [x, y, a] of [[8, 24, 0.2], [16, 22, -0.3], [22, 25, 0.5], [13, 27, -0.1]]) { g.save(); g.translate(x, y); g.rotate(a); R(g, -4, -3, 9, 7, '#fafaf9'); R(g, -3, -1, 6, 1, '#dc2626'); R(g, -3, 1, 4, 1, '#9ca3af'); g.restore(); } R(g, 9, 29, 14, 2, '#3b3550'); },
    [SP.GHOST]: (g) => { g.globalAlpha = 0.85; ell(g, 16, 13, 8, 9, '#e9d5ff'); R(g, 8, 13, 16, 12, '#e9d5ff'); for (let x = 8; x < 24; x += 4) circ(g, x + 2, 25, 2, '#e9d5ff'); g.globalAlpha = 1; R(g, 12, 11, 2, 4, '#3b0764'); R(g, 18, 11, 2, 4, '#3b0764'); ell(g, 16, 19, 2, 3, '#3b0764'); },
    [SP.HELIX]: (g) => helix(g, 0), [SP.HELIX + 1]: (g) => helix(g, 1),
    [SP.PAS]: (g) => { g.save(); g.translate(16, 16); g.rotate(-0.25); R(g, -11, -7, 22, 14, '#16a34a'); R(g, -9, -5, 18, 10, '#dcfce7'); g.restore(); txt(g, '-50%', 16, 16, '#14532d', 7); circ(g, 6, 9, 1.5, '#14532d'); },
    [SP.COFFEE]: (g) => { R(g, 9, 14, 13, 13, '#f8fafc'); R(g, 9, 14, 13, 2, '#7c2d12'); R(g, 22, 17, 4, 2, '#f8fafc'); R(g, 24, 17, 2, 7, '#f8fafc'); R(g, 22, 22, 4, 2, '#f8fafc'); R(g, 13, 18, 5, 2, '#ef4444'); R(g, 14.5, 16.5, 2, 5, '#ef4444'); R(g, 12, 7, 1, 5, '#cbd5e1'); R(g, 16, 5, 1, 7, '#cbd5e1'); R(g, 19, 8, 1, 4, '#cbd5e1'); },
    [SP.TAPE]: (g) => { g.save(); g.translate(16, 16); g.rotate(0.5); R(g, -12, -3, 24, 6, '#dc2626'); R(g, -12, -3, 24, 1, '#fca5a5'); g.restore(); circ(g, 16, 16, 4, '#fef2f2'); circ(g, 16, 16, 2, '#dc2626'); },
    [SP.SPARK_G]: (g) => { star(g, 16, 16, 12, '#4ade80'); star(g, 16, 16, 6, '#f0fdf4'); },
    [SP.SPARK_Y]: (g) => { star(g, 16, 16, 12, '#facc15', 5); star(g, 16, 16, 6, '#fefce8', 5); },
    [SP.SPARK_R]: (g) => { star(g, 16, 16, 12, '#ef4444', 6); star(g, 16, 16, 6, '#fee2e2', 6); },
    [SP.PUFF]: (g) => { circ(g, 13, 17, 7, '#9ca3af'); circ(g, 20, 14, 6, '#d1d5db'); circ(g, 19, 21, 5, '#6b7280'); },
    [SP.GOO]: (g) => { circ(g, 16, 16, 7, '#be185d'); circ(g, 22, 12, 3, '#db2777'); circ(g, 10, 21, 3, '#9d174d'); },
    [SP.I_BANG]: (g) => { g.save(); g.translate(16, 16); g.rotate(Math.PI / 4); R(g, -9, -9, 18, 18, '#facc15'); R(g, -7, -7, 14, 14, '#18181b'); R(g, -6, -6, 12, 12, '#facc15'); g.restore(); R(g, 14.5, 9, 3, 9, '#18181b'); R(g, 14.5, 20, 3, 3, '#18181b'); },
    [SP.I_X]: (g) => { circ(g, 16, 16, 11, '#7f1d1d'); g.strokeStyle = '#fca5a5'; g.lineWidth = 4; g.beginPath(); g.moveTo(10, 10); g.lineTo(22, 22); g.moveTo(22, 10); g.lineTo(10, 22); g.stroke(); },
    [SP.I_STAR]: (g) => { star(g, 16, 16, 13, '#22c55e', 5); star(g, 16, 16, 7, '#dcfce7', 5); },
    [SP.I_SD]: (g) => { g.fillStyle = '#f59e0b'; g.beginPath(); g.moveTo(6, 6); g.lineTo(26, 6); g.lineTo(26, 17); g.lineTo(16, 28); g.lineTo(6, 17); g.fill(); txt(g, 'SD', 16, 13, '#451a03', 9); },
    [SP.I_SKULL]: (g) => { circ(g, 16, 13, 9, '#e5e7eb'); R(g, 11, 19, 10, 7, '#e5e7eb'); R(g, 11, 11, 4, 5, '#111'); R(g, 17, 11, 4, 5, '#111'); R(g, 15, 17, 2, 3, '#111'); R(g, 13, 22, 1, 4, '#111'); R(g, 16, 22, 1, 4, '#111'); R(g, 19, 22, 1, 4, '#111'); },
    [SP.BED]: (g) => { R(g, 3, 18, 26, 6, '#e2e8f0'); R(g, 3, 16, 8, 4, '#f8fafc'); R(g, 12, 17, 17, 5, '#5eead4'); R(g, 2, 10, 2, 20, '#64748b'); R(g, 28, 14, 2, 16, '#64748b'); R(g, 3, 24, 26, 2, '#475569'); R(g, 2, 29, 3, 2, '#111'); R(g, 27, 29, 3, 2, '#111'); },
    [SP.IV]: (g) => { R(g, 15, 3, 2, 27, '#cbd5e1'); R(g, 10, 30, 12, 1, '#64748b'); R(g, 9, 3, 14, 1, '#cbd5e1'); R(g, 8, 4, 6, 9, '#fde68a'); R(g, 9, 5, 4, 3, '#fffbeb'); R(g, 19, 4, 5, 8, '#fca5a5'); R(g, 11, 13, 1, 8, '#fca5a5'); },
    [SP.PLANT]: (g) => { R(g, 11, 23, 10, 8, '#b45309'); R(g, 10, 22, 12, 2, '#d97706'); for (const [x, y, r] of [[16, 12, 6], [10, 15, 5], [22, 16, 5], [13, 7, 4], [20, 8, 4]]) circ(g, x, y, r, '#15803d'); circ(g, 14, 11, 2, '#4ade80'); circ(g, 21, 14, 2, '#4ade80'); },
    [SP.BARREL]: (g) => { R(g, 8, 8, 16, 23, '#eab308'); R(g, 8, 8, 16, 2, '#a16207'); R(g, 8, 18, 16, 1, '#a16207'); R(g, 8, 29, 16, 2, '#a16207'); R(g, 9, 9, 2, 21, '#fde047'); circ(g, 16, 14, 3.5, '#18181b'); circ(g, 16, 14, 1.5, '#eab308'); R(g, 11, 22, 10, 4, '#18181b'); },
    [SP.GRAVE]: (g) => { circ(g, 16, 13, 8, '#6b7280'); R(g, 8, 13, 16, 17, '#6b7280'); R(g, 8, 13, 2, 17, '#9ca3af'); R(g, 6, 29, 20, 2, '#374151'); txt(g, 'OS', 16, 13, '#1f2937', 7); txt(g, '0%', 16, 22, '#1f2937', 7); },
    [SP.CANDLE]: (g) => { R(g, 14, 16, 4, 14, '#f5f5f4'); R(g, 12, 29, 8, 2, '#a16207'); ell(g, 16, 11, 2.5, 4.5, '#f97316'); ell(g, 16, 12, 1.2, 2.5, '#fef08a'); },
    [SP.PORTAL]: (g) => portal(g, 0), [SP.PORTAL + 1]: (g) => portal(g, 1),
    [SP.VENT]: (g) => { ell(g, 16, 25, 13, 5, '#111827'); ell(g, 16, 25, 10, 3.2, '#be185d'); ell(g, 16, 25, 6, 1.8, '#1a0510'); },
    [SP.POUND]: (g) => { txt(g, '£', 16, 17, '#fca5a5', 26); },
    [SP.PLUS]: (g) => { R(g, 13, 6, 6, 20, '#4ade80'); R(g, 6, 13, 20, 6, '#4ade80'); },
  };
  function helix(g, f) {
    circ(g, 16, 16, 14, 'rgba(250,204,21,.25)');
    for (let y = 3; y < 29; y++) {
      const a = (y / 26) * Math.PI * 2.2 + f * Math.PI, x1 = 16 + Math.sin(a) * 7, x2 = 16 - Math.sin(a) * 7;
      if (y % 4 === 1) R(g, Math.min(x1, x2), y, Math.abs(x1 - x2), 1, '#fef9c3');
      R(g, x1 - 1.5, y, 3, 1.4, '#facc15'); R(g, x2 - 1.5, y, 3, 1.4, '#22d3ee');
    }
  }
  function portal(g, f) {
    const cols = ['#3b0764', '#7e22ce', '#c026d3', '#1a0530', '#a21caf', '#0a0112'];
    for (let i = 0; i < 6; i++) ell(g, 16 + (f ? 1 : -1) * (i % 2 ? 0.8 : -0.8), 16, 15 - i * 2.4, 15 - i * 2.4, cols[(i + f) % 6 === 5 ? 5 : i]);
    ell(g, 16, 16, 3.5, 3.5, '#000');
    g.strokeStyle = '#f0abfc'; g.lineWidth = 1; g.beginPath();
    for (let t = 0; t < 20; t++) { const a = t * 0.6 + f * 1.6, r = 14 - t * 0.6; g.lineTo(16 + Math.cos(a) * r, 16 + Math.sin(a) * r); } g.stroke();
  }
  function buildSprites() {
    const c = mk(1024, 1024), g = c.getContext('2d');
    const cell = (i, fn) => { g.save(); g.translate((i % 16) * 64, ((i / 16) | 0) * 64); g.beginPath(); g.rect(0, 0, 64, 64); g.clip(); g.scale(2, 2); fn(g); g.restore(); };
    PALS.forEach((p, pi) => { for (let f = 0; f < 4; f++) cell(pi * 4 + f, (gg) => patient(gg, p, f)); });
    for (const k in SPRITES) cell(+k, SPRITES[k]);
    // crisp alpha + dark outline for the chunky retro look
    const im = g.getImageData(0, 0, 1024, 1024), d = im.data, W = 1024, solid = new Uint8Array(W * W);
    for (let i = 0; i < W * W; i++) { const a = d[i * 4 + 3]; if (a > 110) { d[i * 4 + 3] = 255; solid[i] = 1; } else d[i * 4 + 3] = 0; }
    for (let y = 1; y < W - 1; y++) for (let x = 1; x < W - 1; x++) {
      const i = y * W + x; if (solid[i] || x % 64 === 0 || x % 64 === 63 || y % 64 === 0 || y % 64 === 63) continue;
      if (solid[i - 1] || solid[i + 1] || solid[i - W] || solid[i + W]) { d[i * 4] = 18; d[i * 4 + 1] = 8; d[i * 4 + 2] = 24; d[i * 4 + 3] = 255; }
    }
    g.putImageData(im, 0, 0);
    return c;
  }
  return { T, SP, buildTiles, buildSprites, NPAL: PALS.length };
})();
