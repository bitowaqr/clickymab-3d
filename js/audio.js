// CLICKYMAB 3D — procedural WebAudio: chiptune-metal sequencer + SFX. No assets.
window.Sfx = (() => {
  'use strict';
  let ac, master, musicG, sfxG, dist, noiseBuf, timer = null, step = 0, nextT = 0;
  const st = { muted: false, bpm: 128, fever: false, heat: 0 };

  function init() {
    if (ac) { if (ac.state === 'suspended') ac.resume(); return; }
    ac = new (window.AudioContext || window.webkitAudioContext)();
    master = ac.createGain(); master.gain.value = 0.55; master.connect(ac.destination);
    musicG = ac.createGain(); musicG.gain.value = 0.42; musicG.connect(master);
    sfxG = ac.createGain(); sfxG.gain.value = 0.9; sfxG.connect(master);
    dist = ac.createWaveShaper();
    const curve = new Float32Array(256);
    for (let i = 0; i < 256; i++) { const x = i / 128 - 1; curve[i] = Math.tanh(x * 3.5); }
    dist.curve = curve;
    const lp = ac.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 1400;
    dist.connect(lp); lp.connect(musicG);
    noiseBuf = ac.createBuffer(1, ac.sampleRate, ac.sampleRate);
    const d = noiseBuf.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  }
  function tone(f, t, dur, type, vol, dest, slide) {
    const o = ac.createOscillator(), g = ac.createGain();
    o.type = type; o.frequency.setValueAtTime(f, t);
    if (slide) o.frequency.exponentialRampToValueAtTime(Math.max(20, slide), t + dur);
    g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    o.connect(g); g.connect(dest || sfxG); o.start(t); o.stop(t + dur + 0.02);
  }
  function noise(t, dur, vol, type, freq, dest, slide) {
    const s = ac.createBufferSource(), g = ac.createGain(), f = ac.createBiquadFilter();
    s.buffer = noiseBuf; s.loop = true; f.type = type; f.frequency.setValueAtTime(freq, t);
    if (slide) f.frequency.exponentialRampToValueAtTime(slide, t + dur);
    g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    s.connect(f); f.connect(g); g.connect(dest || sfxG); s.start(t, Math.random()); s.stop(t + dur + 0.02);
  }
  const hz = (semi, base) => base * Math.pow(2, semi / 12);

  // ---- music: 4-bar loop, Em – C – D – Bm, gallop bass, arp lead, melody after intro
  const ROOTS = [0, -4, -2, -5], MINOR = [true, false, false, true];
  const GALLOP = [1, 0, 1, 1, 1, 0, 1, 1, 1, 0, 1, 1, 1, 1, 1, 1];
  const MELODY = [12, -1, 15, 14, 12, -1, 10, -1, 7, -1, 10, 12, -1, 7, -1, -1,
                  8, -1, 12, 10, 8, -1, 7, -1, 3, -1, 7, 8, -1, 3, -1, -1,
                  10, -1, 14, 12, 10, -1, 9, -1, 5, -1, 9, 10, -1, 14, -1, 17,
                  14, -1, 19, 17, 14, -1, 10, -1, 7, -1, 10, 14, 19, 17, 14, 10];
  function sched(s, t) {
    const bar = (s >> 4) & 3, i = s & 15, loop = s >> 6, root = ROOTS[bar], sp = 60 / st.bpm / 4;
    if (GALLOP[i]) {
      const oct = i === 6 || i === 14 ? 12 : 0;
      tone(hz(root + oct, 82.41), t, sp * 0.9, 'sawtooth', 0.5, dist);
    }
    const third = MINOR[bar] ? 3 : 4, arp = [0, 7, 12, third + 12, 7, 12, third + 12, 19];
    if (st.fever || i % 2 === 0) tone(hz(root + arp[(st.fever ? i : i >> 1) & 7] + (st.fever ? 12 : 0), 329.63), t, sp * 0.8, 'square', 0.07, musicG);
    if ((loop >= 1 || st.heat > 0.3) && !st.fever) {
      const m = MELODY[(s & 63)];
      if (m >= 0) tone(hz(m, 329.63), t, sp * 1.7, 'square', 0.085, musicG);
    }
    if (i % 4 === 0) { tone(150, t, 0.13, 'sine', 0.9, musicG, 38); noise(t, 0.03, 0.2, 'lowpass', 900, musicG); }
    if (i === 4 || i === 12) noise(t, 0.14, 0.5, 'bandpass', 1900, musicG);
    if (i % 2 === 1 || st.fever) noise(t, 0.03, 0.16, 'highpass', 7500, musicG);
    if (st.heat > 0.6 && i % 4 === 2) tone(75, t, 0.09, 'sine', 0.6, musicG, 40);
  }
  function startMusic() {
    if (!ac || timer) return;
    step = 0; nextT = ac.currentTime + 0.08;
    timer = setInterval(() => {
      while (nextT < ac.currentTime + 0.18) { sched(step, nextT); nextT += 60 / st.bpm / 4; step++; }
    }, 40);
  }
  function stopMusic() { clearInterval(timer); timer = null; }

  const fx = {
    dose(t) { tone(880, t, 0.09, 'square', 0.22, 0, 1760); noise(t, 0.05, 0.25, 'highpass', 4000); },
    shotgun(t) { noise(t, 0.32, 1.0, 'lowpass', 2600, 0, 180); tone(110, t, 0.22, 'sawtooth', 0.6, 0, 35); noise(t + 0.34, 0.06, 0.25, 'bandpass', 1200); noise(t + 0.44, 0.06, 0.25, 'bandpass', 900); },
    resp(t) { [0, 4, 7, 12, 16].forEach((n, i) => tone(hz(n, 523.25), t + i * 0.055, 0.14, 'square', 0.2)); },
    sd(t) { [0, 5, 7].forEach((n, i) => tone(hz(n, 440), t + i * 0.07, 0.14, 'triangle', 0.32)); },
    non(t) { tone(160, t, 0.25, 'sawtooth', 0.3, 0, 90); tone(170, t, 0.25, 'square', 0.15, 0, 80); },
    waste(t) { tone(330, t, 0.1, 'square', 0.2); tone(220, t + 0.1, 0.22, 'square', 0.2, 0, 110); },
    progress(t) { tone(660, t, 0.07, 'triangle', 0.25); tone(495, t + 0.08, 0.1, 'triangle', 0.25); },
    pd(t) { tone(196, t, 0.3, 'triangle', 0.3, 0, 130); },
    death(t) { tone(196, t, 1.4, 'sine', 0.5); tone(392.5, t, 1.0, 'sine', 0.18); tone(587, t, 0.6, 'sine', 0.08); },
    metSpawn(t) { tone(90, t, 0.4, 'sawtooth', 0.3, 0, 240); noise(t, 0.3, 0.2, 'bandpass', 500, 0, 1500); },
    metHit(t) { noise(t, 0.08, 0.5, 'bandpass', 800); },
    metDie(t) { tone(420, t, 0.3, 'sawtooth', 0.32, 0, 60); noise(t, 0.25, 0.5, 'lowpass', 1500, 0, 200); },
    latch(t) { tone(240, t, 0.5, 'sawtooth', 0.35, 0, 60); tone(247, t, 0.5, 'square', 0.2, 0, 62); },
    tape(t) { tone(1300, t, 0.18, 'sawtooth', 0.14, 0, 300); },
    revSpawn(t) { [0, -1, -3, -6].forEach((n, i) => tone(hz(n, 196), t + i * 0.16, 0.3, 'sawtooth', 0.3)); },
    revDie(t) { [12, 7, 3, 0, -5].forEach((n, i) => tone(hz(n, 330), t + i * 0.07, 0.16, 'square', 0.22)); noise(t, 0.5, 0.4, 'highpass', 2000); },
    hurt(t) { tone(140, t, 0.2, 'square', 0.4, 0, 70); noise(t, 0.12, 0.4, 'lowpass', 700); },
    die(t) { [0, -2, -5, -9, -12].forEach((n, i) => tone(hz(n, 220), t + i * 0.13, 0.25, 'sawtooth', 0.35)); },
    pickup(t) { tone(784, t, 0.08, 'square', 0.2); tone(1175, t + 0.07, 0.14, 'square', 0.2); },
    surge(t) { [0, 4, 7, 12, 16, 19, 24].forEach((n, i) => tone(hz(n, 392), t + i * 0.06, 0.2, 'square', 0.22)); noise(t, 0.6, 0.25, 'highpass', 3000, 0, 9000); },
    resist(t) { tone(880, t, 0.9, 'sawtooth', 0.3, 0, 55); noise(t, 0.7, 0.25, 'lowpass', 4000, 0, 150); },
    win(t) { [0, 4, 7, 12, 7, 12, 16, 24].forEach((n, i) => tone(hz(n, 392), t + i * 0.11, 0.25, 'square', 0.22)); },
    lose(t) { [7, 6, 5, 4, 3, 2, 1, 0].forEach((n, i) => tone(hz(n, 147), t + i * 0.14, 0.3, 'sawtooth', 0.3)); },
  };
  function play(name) { if (!ac || st.muted) return; try { fx[name](ac.currentTime + 0.001); } catch (e) { /* ignore */ } }
  return {
    init, play, startMusic, stopMusic, state: st,
    setFever(on) { st.fever = on; st.bpm = on ? 174 : 128 + Math.round(st.heat * 16); },
    setHeat(h) { st.heat = h; if (!st.fever) st.bpm = 128 + Math.round(h * 16); },
    toggleMute() { st.muted = !st.muted; if (master) master.gain.value = st.muted ? 0 : 0.55; return st.muted; },
  };
})();
