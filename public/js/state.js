// Shared game state. Progress is a set of facts that only ever grows, so every player's copy merges
// with everyone else's in any order and nobody has to be "the host".
export const ROLES = {
  fix: { n: 'Fixer', c: 0x2c56c8, d: 'Fits parts, enters codes and winds things up' },
  uv: { n: 'Scout', c: 0x23b566, d: 'UV lamp shows hidden ink and missing parts' },
  push: { n: 'Hauler', c: 0xe0902a, d: 'Shoves heavy weights nobody else can move' },
  mag: { n: 'Magnet', c: 0xd8454f, d: 'Picks up steel parts and throws steel switches' },
};
export const SEATS = { 1: [['fix', 'uv', 'push', 'mag']], 2: [['fix', 'push'], ['uv', 'mag']], 4: [['fix'], ['uv'], ['push'], ['mag']] };
export const seatName = (size, s) => size === 1 ? 'RX-07' : size === 2 ? ['Mechanic', 'Scout'][s] : ROLES[SEATS[4][s][0]].n;
export const whoIs = (size, r) => seatName(size, SEATS[size].findIndex(s => s.includes(r)));
export const S = {
  size: 1, seat: 0, F: new Set(), rails: {}, holds: new Set(), peers: new Map(), t: 0, ep: 0, lv: 0, seed: 1, uv: 0, id: '', play: false, timers: {},
  others() { return [...this.peers.values()].filter(p => p.ep === this.ep && p.lv === this.lv); },
  get crew() { return 1 + this.others().length; },
  get short() { return this.crew < this.size || this.size === 1; }, // playing alone or a friend has dropped out: switches stay on for a while
  can(r) { const seats = SEATS[this.size]; if (seats[this.seat]?.includes(r)) return true; const own = seats.findIndex(s => s.includes(r)); return !this.others().some(p => p.seat === own); }, // unclaimed skills are shared out
  has(f) { return this.F.has(f); }, add(f) { if (!this.F.has(f)) { this.F.add(f); this.onFact?.(f, true); } },
  held(id) { return this.holds.has(id) || this.others().some(p => p.holds.includes(id)); },
  count(id) { return (this.holds.has(id) ? 1 : 0) + this.others().filter(p => p.holds.includes(id)).length; },
  rail(id) { return this.rails[id] || 0; }, setRail(id, v) { this.rails[id] = Math.max(this.rail(id), v); },
  latch(id, now, secs) { if (this.hush && this.timers[id]) this.timers[id] += 1 / 120; if (now) this.timers[id] = this.t + (this.short ? secs : 0.3); return now || (this.timers[id] || -1) > this.t; },
  wipe() { this.F.clear(); this.rails = {}; this.holds.clear(); this.timers = {}; this.t = 0; },
};
export const rng = s => () => { s = Math.imul(s ^ s >>> 15, s | 1) + 0x6d2b79f5 | 0; let t = Math.imul(s ^ s >>> 7, s | 61); return ((t ^ t >>> 14) >>> 0) / 4294967296; };
export const hash = s => { let h = 2166136261; for (const c of String(s)) h = Math.imul(h ^ c.charCodeAt(0), 16777619); return h >>> 0; };
export const SYM = ['star', 'moon', 'bolt', 'cross', 'ring', 'square', 'arrow', 'wave'];
export function drawSym(c, n, x, y, r) { // one hand-drawn glyph
  c.save(); c.translate(x, y); c.lineWidth = r * 0.24; c.lineJoin = c.lineCap = 'round'; c.beginPath(); const P = a => a.forEach(([u, v], i) => i ? c.lineTo(u * r, v * r) : c.moveTo(u * r, v * r));
  if (n === 'star') { for (let i = 0; i < 10; i++) { const a = i * Math.PI / 5 - Math.PI / 2, q = i % 2 ? 0.42 : 0.95; c.lineTo(Math.cos(a) * q * r, Math.sin(a) * q * r); } c.closePath(); c.fill(); } else if (n === 'moon') { c.arc(0, 0, r * 0.85, 0.6, 5.3); c.bezierCurveTo(-r * 0.1, -r * 0.5, -r * 0.1, r * 0.4, r * 0.7, r * 0.48); c.fill(); } else if (n === 'bolt') { P([[0.25, -0.95], [-0.6, 0.15], [-0.05, 0.15], [-0.25, 0.95], [0.6, -0.2], [0.05, -0.2]]); c.closePath(); c.fill(); } else if (n === 'cross') { P([[-0.7, 0], [0.7, 0]]); c.moveTo(0, -0.7 * r); c.lineTo(0, 0.7 * r); c.lineWidth = r * 0.38; c.stroke(); } else if (n === 'ring') { c.arc(0, 0, r * 0.68, 0, 7); c.stroke(); } else if (n === 'square') { P([[-0.62, -0.62], [0.62, -0.62], [0.62, 0.62], [-0.62, 0.62]]); c.closePath(); c.stroke(); } else if (n === 'arrow') { P([[0, 0.8], [0, -0.75]]); c.moveTo(-0.55 * r, -0.2 * r); c.lineTo(0, -0.78 * r); c.lineTo(0.55 * r, -0.2 * r); c.stroke(); } else { P([[-0.85, 0.1]]); c.bezierCurveTo(-0.4 * r, -1.1 * r, -0.2 * r, 1.0 * r, 0.2 * r, 0); c.bezierCurveTo(0.45 * r, -0.7 * r, 0.7 * r, -0.2 * r, 0.85 * r, 0.1 * r); c.stroke(); }
  c.restore();
}
