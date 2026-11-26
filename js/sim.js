// CLICKYMAB 3D — 3-state partitioned survival model with a parallel SoC twin cohort.
(function () {
  'use strict';
  const S = { PFS: 0, CROSS: 1, RET: 2, PD: 3, DYING: 4, DEAD: 5 };
  const TRIALS = ['KEYNOTE-CLICK', 'PACIFIC-PART-SA', 'CHECKMATE-£££', 'IMPOWER-ICER', 'DESTINY-QALY', 'JAVELIN-HTA', 'MONARCH-NMB', 'POLARIS-PAS'];

  function rng32(a) {
    return function () {
      a |= 0; a = (a + 0x6d2b79f5) | 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  class Sim {
    constructor(seed, cfg) {
      this.cfg = Object.assign({
        n: 32, horizon: 12, uPfs: 0.78, uPd: 0.5, drug: 9500, admin: 500,
        disc: 0.035, wtp: 30000, crossY: 0.6, deathY: 0.5, pasCut: 0.5,
      }, cfg);
      const r = (this.rng = rng32(seed));
      this.trial = TRIALS[(r() * TRIALS.length) | 0];
      this.pResp = 0.2 + r() * 0.28;
      this.pSD = 0.15 + r() * 0.19;
      this.year = 0; this.over = false;
      this.patients = []; this.twins = [];
      for (let i = 0; i < this.cfg.n; i++) {
        const pfs = Math.min(9.5, 0.9 + Math.pow(-Math.log(1 - r()), 0.8) * 2.9);
        const pd = 0.9 + r() * 2.4;
        const mk = () => ({ id: i, state: S.PFS, pfsRem: pfs, pdNat: pd, pdRem: 0, moveT: 0, moveDur: 0,
          pfsY: 0, pdY: 0, dPfs: 0, dPd: 0, outcome: 0, dosed: false, react: 0, doses: 0 });
        this.patients.push(mk()); this.twins.push(mk());
      }
      this.c = { doses: 0, drug: 0, admin: 0, other: 0, resp: 0, sd: 0, non: 0, repeat: 0, offLabel: 0,
        miss: 0, wPfs: 0, wPd: 0, wDead: 0, surges: 0, latches: 0, wasteCost: 0 };
      this.latches = []; this.events = []; this.curve = []; this.nextSample = 0;
      this.sample();
    }
    get prog() { return Math.min(1, this.year / this.cfg.horizon); }
    get hazard() { return 1 + this.prog; }
    emit(type, p) { this.events.push({ type, p }); }
    draw() {
      const u = this.rng();
      return u < this.pResp ? 2 : u < this.pResp + this.pSD ? 1 : 0; // 2 responder, 1 stable, 0 non
    }
    step(p, dt, df, real) {
      switch (p.state) {
        case S.PFS:
          p.pfsY += dt; p.dPfs += dt * df; p.pfsRem -= dt;
          if (p.pfsRem <= 0) {
            p.state = S.CROSS; p.moveT = 0; p.moveDur = this.cfg.crossY / this.hazard; p.dosed = false;
            if (real) { p.outcome = this.draw(); this.emit('progress', p); }
          }
          break;
        case S.CROSS:
          p.pfsY += dt; p.dPfs += dt * df; p.moveT += dt;
          if (p.moveT >= p.moveDur) { p.state = S.PD; p.pdRem = p.pdNat * (1 - 0.3 * this.prog); if (real) this.emit('pd', p); }
          break;
        case S.RET:
          p.pfsY += dt; p.dPfs += dt * df; p.moveT += dt;
          if (p.moveT >= p.moveDur) { p.state = S.PFS; if (real) this.emit('home', p); }
          break;
        case S.PD:
          p.pdY += dt; p.dPd += dt * df; p.pdRem -= dt;
          if (p.pdRem <= 0) { p.state = S.DYING; p.moveT = 0; p.moveDur = this.cfg.deathY / this.hazard; if (real) this.emit('dying', p); }
          break;
        case S.DYING:
          p.pdY += dt; p.dPd += dt * df; p.moveT += dt;
          if (p.moveT >= p.moveDur) { p.state = S.DEAD; if (real) this.emit('death', p); }
          break;
      }
    }
    tick(dt) {
      if (this.over) return;
      dt = Math.min(dt, this.cfg.horizon - this.year);
      const df = Math.exp(-this.cfg.disc * (this.year + dt / 2));
      for (const p of this.patients) this.step(p, dt, df, true);
      for (const t of this.twins) this.step(t, dt, df, false);
      for (const l of this.latches) {
        if (!l.done && this.year >= l.at) { l.done = true; const t = this.twins[l.id]; if (t.state === S.PFS) t.pfsRem = 0; }
      }
      this.year += dt;
      while (this.year >= this.nextSample) this.sample();
      const dead = (a) => a.every((p) => p.state === S.DEAD);
      if (this.year >= this.cfg.horizon - 1e-9 || (dead(this.patients) && dead(this.twins))) { this.over = true; this.sample(); }
    }
    get allDead() { return this.patients.every((p) => p.state === S.DEAD); }
    sample() {
      const n = this.cfg.n;
      const f = (a, fn) => a.filter(fn).length / n;
      this.curve.push({ y: this.year,
        osD: f(this.patients, (p) => p.state !== S.DEAD), pfsD: f(this.patients, (p) => p.state <= S.RET),
        osS: f(this.twins, (p) => p.state !== S.DEAD), pfsS: f(this.twins, (p) => p.state <= S.RET) });
      this.nextSample += 0.1;
    }
    doseCost(pas) { return this.cfg.drug * (pas ? this.cfg.pasCut : 1) + this.cfg.admin; }
    // One Clickymab dose. p may be null (miss). Returns { kind, cost }.
    dose(p, surge, pas) {
      const c = this.c, drug = this.cfg.drug * (pas ? this.cfg.pasCut : 1), cost = drug + this.cfg.admin;
      c.doses++; c.drug += drug; c.admin += this.cfg.admin;
      const waste = (kind, key) => { c[key]++; c.wasteCost += cost; return { kind, cost }; };
      if (!p) return waste('MISS', 'miss');
      p.doses++;
      if (p.state === S.PFS || p.state === S.RET) return waste('ALREADY_PFS', 'wPfs');
      if (p.state === S.PD) return waste('POST_PD', 'wPd');
      if (p.state === S.DYING) return waste('OFF_LABEL', 'offLabel');
      if (p.state === S.DEAD) return waste('DECEASED', 'wDead');
      const tight = 1 - 0.58 * this.prog;
      const out = surge ? 2 : p.outcome;
      if (p.dosed && !surge) { c.repeat++; c.wasteCost += cost; return { kind: 'REPEAT', cost }; }
      p.dosed = true;
      if (out === 0) { c.non++; c.wasteCost += cost; return { kind: 'NON', cost }; }
      p.react = out;
      p.pfsRem = (out === 2 ? 1.35 + this.rng() * 0.95 : 0.7 + this.rng() * 0.55) * tight;
      p.moveDur = Math.max(0.06, p.moveT * 0.55); p.moveT = 0; p.state = S.RET;
      if (out === 2) c.resp++; else c.sd++;
      return { kind: out === 2 ? 'RESP' : 'SD', cost, surge };
    }
    latch(p) { if (p.state === S.PFS) { p.pfsRem = 0; this.c.latches++; return true; } return false; }
    scheduleTwinLatch(id, at) { this.latches.push({ id, at, done: false }); }
    fine(x) { this.c.other += x; }
    metrics() {
      const n = this.cfg.n, { uPfs, uPd, wtp } = this.cfg;
      const sum = (a, k) => a.reduce((s, p) => s + p[k], 0) / n;
      const arm = (a) => {
        const pfs = sum(a, 'pfsY'), pd = sum(a, 'pdY'), dPfs = sum(a, 'dPfs'), dPd = sum(a, 'dPd');
        return { pfs, pd, ly: pfs + pd, q: uPfs * pfs + uPd * pd, dq: uPfs * dPfs + uPd * dPd };
      };
      const D = arm(this.patients), Sc = arm(this.twins);
      const total = this.c.drug + this.c.admin + this.c.other, costPP = total / n;
      const dQ = D.q - Sc.q, dDQ = D.dq - Sc.dq;
      const icer = dQ > 1e-4 ? costPP / dQ : total > 0 ? Infinity : 0;
      const discIcer = dDQ > 1e-4 ? costPP / dDQ : Infinity;
      const count = (s) => this.patients.filter((p) => p.state === s).length;
      const attempts = this.c.resp + this.c.sd + this.c.non;
      return { D, S: Sc, total, costPP, dQ, dDQ, icer, discIcer, nmb: dQ * wtp - costPP,
        counts: { pfs: count(S.PFS) + count(S.RET), cross: count(S.CROSS), pd: count(S.PD), dying: count(S.DYING), dead: count(S.DEAD) },
        attempts, obsDcr: attempts ? (this.c.resp + this.c.sd) / attempts : 0 };
    }
    verdict(m) {
      const dq = m.dQ; let eff;
      if (dq >= 1.5) eff = ['S', 'GRADE S — Practice-Changing', 'Clinical experts weep openly. A new standard of care.'];
      else if (dq >= 1.0) eff = ['A', 'GRADE A — Transformative', 'Substantial QALY gain; committee nods approvingly.'];
      else if (dq >= 0.6) eff = ['B', 'GRADE B — Meaningful Benefit', 'A solid incremental gain over standard of care.'];
      else if (dq >= 0.35) eff = ['C', 'GRADE C — Modest Benefit', 'Some benefit; the EAG calls the evidence "immature".'];
      else if (dq >= 0.1) eff = ['D', 'GRADE D — Marginal / Borderline Effect', 'Small incremental QALY gain; clinical experts unconvinced.'];
      else eff = ['F', 'GRADE F — No Meaningful Benefit', 'Indistinguishable from standard of care. Or worse.'];
      const k = (x) => '£' + Math.round(x).toLocaleString('en-GB') + '/QALY';
      let ce;
      if (m.total === 0) ce = ['none', 'NO SUBMISSION', 'Manufacturer did not dose. No costs, no claim, no appraisal.'];
      else if (dq <= 1e-4) ce = ['bad', 'DOMINATED', 'More costly and no more effective. North-west quadrant. Strictly dominated.'];
      else if (m.icer <= 20000) ce = ['good', `A+ / RECOMMENDED (${k(m.icer)})`, 'ICER sits comfortably below £20,000/QALY. Recommended for routine NHS use!'];
      else if (m.icer <= 30000) ce = ['good', `A / RECOMMENDED (${k(m.icer)})`, 'Within the £20k–£30k range. Recommended, with a raised eyebrow.'];
      else if (m.icer <= 50000) ce = ['warn', `B / CONDITIONAL (${k(m.icer)})`, 'Cancer Drugs Fund territory. Needs a severity modifier or a PAS discount.'];
      else if (m.icer <= 100000) ce = ['bad', `D / REJECTED (${k(m.icer)})`, 'Minded no. NICE requests a hefty Patient Access Scheme discount.'];
      else ce = ['bad', `F / REJECTED (${k(m.icer)})`, 'Eye-watering ICER! EAG recommends investing the NHS budget in literally anything else.'];
      return { eff, ce, approved: m.total > 0 && dq > 1e-4 && m.icer <= 30000 };
    }
  }
  window.SimLib = { Sim, S };
})();
