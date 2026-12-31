// All sound is synthesised: layered foley, room tone, and a soundtrack that adapts to progress and time left.
export class Sound {
  constructor() { this.vol = 0.8; this.mus = 0.6; this.level = 0; this.tension = 0; this.next = 0; this.beat = 0; this.breathT = 0; }
  start() {
    if (this.c) { this.c.resume?.(); return; }
    try {
      const c = this.c = new (window.AudioContext || window.webkitAudioContext)();
      this.master = c.createGain(); this.master.gain.value = this.vol; const comp = c.createDynamicsCompressor(); this.master.connect(comp); comp.connect(c.destination);
      this.lp = c.createBiquadFilter(); this.lp.type = 'lowpass'; this.lp.frequency.value = 18000; this.lp.connect(this.master);
      this.fx = c.createGain(); this.fx.connect(this.lp); this.music = c.createGain(); this.music.gain.value = this.mus * 0.5; this.music.connect(this.lp);
      // small-room reverb from a generated impulse
      const n = c.sampleRate * 1.3, ir = c.createBuffer(2, n, c.sampleRate); for (let k = 0; k < 2; k++) { const d = ir.getChannelData(k); for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / n, 3.6); }
      this.rev = c.createConvolver(); this.rev.buffer = ir; const rg = c.createGain(); rg.gain.value = 0.3; this.rev.connect(rg); rg.connect(this.lp);
      const nb = this.nb = c.createBuffer(1, c.sampleRate * 2, c.sampleRate), d = nb.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
      // room tone
      const r = c.createBufferSource(); r.buffer = nb; r.loop = true; const f = c.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 170; const g = c.createGain(); g.gain.value = 0.05; r.connect(f); f.connect(g); g.connect(this.lp); r.start();
    } catch (e) { this.c = null; }
  }
  setVol(v) { this.vol = v; if (this.c) this.master.gain.setTargetAtTime(v, this.c.currentTime, 0.05); }
  setMus(v) { this.mus = v; if (this.c) this.music.gain.setTargetAtTime(v * 0.5, this.c.currentTime, 0.05); }
  muffle(on) { if (this.c) this.lp.frequency.setTargetAtTime(on ? 420 : 18000, this.c.currentTime, 0.12); }
  tone(f, d, v, { type = 'sine', to, at = 0, a = 0.003, out, wet = 0.25 } = {}) {
    if (!this.c) return; const c = this.c, t = c.currentTime + at, o = c.createOscillator(), g = c.createGain(); o.type = type; o.frequency.setValueAtTime(f, t); if (to) o.frequency.exponentialRampToValueAtTime(Math.max(20, to), t + d);
    g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(v, t + a); g.gain.exponentialRampToValueAtTime(0.0001, t + d); o.connect(g); g.connect(out || this.fx); if (wet) { const w = c.createGain(); w.gain.value = wet; g.connect(w); w.connect(this.rev); } o.start(t); o.stop(t + d + 0.02);
  }
  noise(d, v, f, { type = 'bandpass', q = 1, to, at = 0, a = 0.002, wet = 0.2 } = {}) {
    if (!this.c) return; const c = this.c, t = c.currentTime + at, s = c.createBufferSource(), b = c.createBiquadFilter(), g = c.createGain(); s.buffer = this.nb; b.type = type; b.Q.value = q; b.frequency.setValueAtTime(f, t); if (to) b.frequency.exponentialRampToValueAtTime(to, t + d);
    g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(v, t + a); g.gain.exponentialRampToValueAtTime(0.0001, t + d); s.connect(b); b.connect(g); g.connect(this.fx); if (wet) { const w = c.createGain(); w.gain.value = wet; g.connect(w); w.connect(this.rev); } s.start(t, Math.random()); s.stop(t + d + 0.02);
  }
  step(mat, run, slip) {
    const r = 0.92 + Math.random() * 0.16, v = 0.05 + run * 0.05;
    if (slip) { this.noise(0.12, v * 1.3, 900 * r, { to: 260, q: 3 }); this.tone(180 * r, 0.07, v * 0.6, { to: 90 }); return; }
    const m = { wood: [240, 1500, 1], paper: [120, 3200, 0.6], card: [170, 900, 0.9], pencil: [520, 2300, 1], metal: [900, 4200, 0.8], cloth: [90, 500, 0.6], glass: [1500, 5200, 0.7], ceramic: [1100, 4200, 0.7] }[mat] || [240, 1500, 1];
    this.tone(m[0] * r, 0.05, v * m[2], { to: m[0] * 0.6, wet: 0.15 }); this.noise(0.035, v * 0.8, m[1] * r, { q: 1.4 }); this.tone(1900 * r, 0.03, v * 0.1, { type: 'square', to: 1300, wet: 0 }); // servo tick
  }
  jump() { this.tone(260, 0.16, 0.07, { type: 'sawtooth', to: 720, wet: 0.1 }); this.noise(0.09, 0.08, 1300, { to: 3000 }); }
  land(p, soft) { if (soft) { this.noise(0.22, 0.22, 260, { type: 'lowpass' }); return; } this.tone(150, 0.14, 0.12 + p * 0.3, { to: 55 }); this.noise(0.08, 0.08 + p * 0.25, 1100, { q: 0.7 }); if (p > 0.5) for (const f of [620, 1130, 1740, 2510]) this.tone(f, 0.5, 0.05 * p, { type: 'triangle', wet: 0.6 }); }
  stretch(k) { this.tone(110 + k * 160, 0.07, 0.045, { type: 'sawtooth', wet: 0.05 }); this.noise(0.05, 0.025, 500 + k * 900, { q: 6 }); }
  twang() { for (let i = 0; i < 3; i++) this.tone(98 * (i + 1) * (1 + i * 0.01), 0.75 - i * 0.18, 0.2 / (i + 1), { type: 'sawtooth', to: 82 * (i + 1), wet: 0.4 }); this.noise(0.5, 0.2, 500, { to: 2600, q: 0.8 }); }
  pickup(n) { const s = [523, 587, 659, 784, 880, 988, 1047, 1175][n % 8]; [1, 1.5, 2].forEach((m, i) => this.tone(s * m, 0.55, 0.12 / (i + 1), { type: 'triangle', at: i * 0.07, wet: 0.7 })); this.noise(0.1, 0.06, 6000, { at: 0.02 }); }
  scan() { this.tone(1400, 0.5, 0.07, { to: 700, wet: 0.9 }); this.tone(1400, 0.4, 0.04, { to: 700, at: 0.28, wet: 0.9 }); }
  ratchet() { this.noise(0.03, 0.14, 2600, { q: 3 }); this.tone(1250, 0.03, 0.06, { type: 'square', to: 800, wet: 0.2 }); }
  fit() { this.noise(0.05, 0.3, 1800, { q: 2 }); for (const f of [880, 1320, 2210]) this.tone(f, 0.4, 0.07, { type: 'triangle', wet: 0.5 }); }
  clink(v = 8) { const k = Math.min(1, v / 20); for (const f of [2700, 4150, 6300]) this.tone(f * (0.96 + Math.random() * 0.08), 0.18, 0.05 * k + 0.01, { wet: 0.4 }); }
  bump() { this.tone(120, 0.2, 0.3, { to: 50 }); this.noise(0.12, 0.25, 700, {}); this.tone(410, 0.12, 0.08, { type: 'square', to: 300 }); }
  fall() { this.tone(900, 1.1, 0.07, { to: 130, type: 'triangle', wet: 0.6 }); }
  creak() { this.tone(170, 0.6, 0.06, { type: 'sawtooth', to: 120, a: 0.2, wet: 0.7 }); this.noise(0.9, 0.12, 420, { a: 0.3, wet: 0.7 }); }
  bell() { for (const f of [1870, 2790, 3960, 5210]) this.tone(f * (0.995 + Math.random() * 0.01), 0.5, 0.055, { type: 'triangle', wet: 0.5 }); this.noise(0.02, 0.1, 4200, {}); }
  tick(k) { this.noise(0.018, 0.13, k ? 3300 : 2500, { q: 4, wet: 0.4 }); }
  clack() { this.noise(0.04, 0.3, 1500, { q: 2 }); this.tone(320, 0.09, 0.14, { to: 180 }); }
  unclack() { this.noise(0.03, 0.16, 2300, { q: 2 }); }
  thud() { this.tone(110, 0.25, 0.32, { to: 45 }); this.noise(0.12, 0.2, 500, {}); }
  note(i = 0) { this.tone([392, 523, 659, 784][i] || 440, 0.4, 0.13, { type: 'triangle', wet: 0.5 }); }
  key(i = 0) { const f = 261.6 * Math.pow(2, [0, 2, 4, 5, 7, 9, 11, 12, 14, 16, 17, 19][i % 12] / 12); this.tone(f, 1.3, 0.2, { type: 'triangle', wet: 0.5 }); this.tone(f * 2, 0.8, 0.06, { wet: 0.5 }); this.noise(0.02, 0.05, 2400); }
  buzz() { this.tone(130, 0.35, 0.12, { type: 'square', to: 110 }); }
  thump(i = 0) { this.tone([92, 92, 138][i] || 92, 0.16, 0.2, { to: 46 }); this.noise(0.04, 0.09, i === 2 ? 5200 : 7800, { type: 'highpass' }); }
  gust() { this.noise(2.6, 0.26, 420, { q: 0.7, to: 900, a: 0.5, wet: 0.4 }); this.noise(2.2, 0.12, 1500, { q: 2, to: 700, a: 0.7 }); }
  boom(i = 0) { this.tone(90, 0.7, 0.3, { to: 32, wet: 0.7 }); this.noise(0.6, 0.22, 700 + i * 300, { q: 0.6, to: 200, wet: 0.7 }); for (let k = 0; k < 7; k++) this.noise(0.03, 0.07, 3000 + k * 300, { q: 3, at: 0.35 + k * 0.07, wet: 0.6 }); }
  warn() { for (const i of [0, 1]) this.tone(587, 0.16, 0.08, { type: 'triangle', at: i * 0.22, wet: 0.5 }); }
  alert() { this.tone(988, 0.5, 0.1, { type: 'triangle', wet: 0.6 }); this.tone(1047, 0.5, 0.07, { type: 'triangle', wet: 0.6 }); }
  bird() { if (!this.c) return; const b = 2600 + Math.random() * 1400; for (let i = 0; i < 2 + Math.random() * 4; i++) this.tone(b * (1 + Math.random() * 0.25), 0.09, 0.013, { to: b * 0.8, at: i * 0.13, wet: 0.9 }); }
  // scheduler: call every frame while playing
  update(dt, st) {
    if (!this.c || this.c.state !== 'running') return; const now = this.c.currentTime;
    if (st.lv !== 0 && st.lv !== 2) this.breathT = 1; if ((this.breathT -= dt) < 0) { const deep = 1 - st.dawn; this.breathT = 3.6 + deep * 1.4; this.noise(1.5, 0.05 + deep * 0.03, 300 + st.dawn * 160, { a: 0.7, wet: 0.8, q: 0.8 }); this.noise(1.7, 0.05, 480, { a: 0.4, to: 240, at: 1.8, wet: 0.8, q: 0.8 }); if (deep > 0.4) this.tone(62, 1.1, 0.03 * deep, { type: 'sawtooth', a: 0.5, wet: 0.5 }); }
    if (st.birds !== false && st.dawn > 0.55 && Math.random() < dt * 0.35 * st.dawn) this.bird();
    if (st.car < 26 && Math.random() < dt * 14) this.tone(210 + Math.random() * 40, 0.06, 0.02 * (1 - st.car / 26), { type: 'square', wet: 0 });
    const spb = 60 / (84 + st.tension * 34) / 2; if (this.next < now) this.next = now + 0.05;
    while (this.next < now + 0.15) { this.seq(this.beat++, this.next - now, st); this.next += spb; }
  }
  seq(b, at, st) {
    const bar = Math.floor(b / 16) % 4, s = b % 16, root = [146.8, 116.5, 130.8, 110][bar], sc = [1, 1.2, 1.335, 1.5, 1.782, 2, 2.4, 3], o = { out: this.music, at, wet: 0.35 }, p = st.parts;
    const pick = [0, 3, 5, 6, 3, 5, 7, 5, 0, 3, 6, 5, 4, 3, 5, 2][s]; if (s % 2 === 0 || p > 2 && (s * 7 + bar) % 3 === 0) { const f = root * 2 * sc[pick]; this.tone(f, 0.42, 0.11, { ...o, type: 'triangle' }); this.tone(f * 3.98, 0.09, 0.028, o); } // marimba
    if (s === 0 || p > 0 && s === 10) this.tone(root / 2, 0.7, 0.24, { ...o, a: 0.02, wet: 0.05 });
    if (p > 3 && s % 8 === 4) this.noise(0.05, 0.05, 5200, { at, wet: 0.1 }); if (p > 1 && s % 4 === 2) this.noise(0.02, 0.03, 7800, { at, wet: 0.05 });
    if (s === 0 && p > 4) for (const m of [1, 1.2, 1.5]) this.tone(root * m, 3.2, 0.035, { ...o, type: 'triangle', a: 0.8, wet: 0.8 });
    if (st.tension > 0.35 && s % 2 === 0) this.noise(0.016, 0.05 + st.tension * 0.09, s % 4 ? 2500 : 3300, { at, q: 4, wet: 0.3 });
    if (st.tension > 0.7 && s % 4 === 0) this.tone(root, 0.18, 0.07, { ...o, type: 'sawtooth', wet: 0.1 });
  }
}
