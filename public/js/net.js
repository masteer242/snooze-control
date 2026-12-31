// Playing with friends. Everyone sends a small picture of themselves about 14 times a second and merges what they hear.
// On the website it goes through worker.js (one room per five-letter code). Inside Claude it uses the page's live room.
import { S } from './state.js';
export const net = { ws: null, room: null, api: null, on: false, code: '', name: 'Bot', ev: [], seq: 0, t: 0, ready: null, again: 0 };
const web = () => /^https?:$/.test(location.protocol) && !/claude|anthropic/.test(location.hostname);
export const canNet = () => !!net.api || web();
export const inClaude = () => !!net.api;
export const mkCode = () => Array.from({ length: 5 }, () => 'ABCDEFGHJKMNPQRSTUVWXYZ23456789'[Math.floor(Math.random() * 31)]).join('');
export const clean = (s, n = 14) => String(s ?? '').replace(/[^\p{L}\p{N} _.,!?'+:()-]/gu, '').replace(/\s+/g, ' ').trim().slice(0, n);
const num = (v, a = -1e5, b = 1e5) => typeof v === 'number' && isFinite(v) ? Math.max(a, Math.min(b, v)) : 0, int = (v, a, b) => Math.round(num(v, a, b)), ID = /^[\w:.-]{1,24}$/;
let H = {}; // hooks: packet(), peer(q, isNew), left(q), say(q, text), ping(q, pos), status()
export const hook = h => { H = h; };

export function shout(k, v) { net.ev.push([++net.seq, k, v]); if (net.ev.length > 4) net.ev.shift(); net.t = 0; }
function send() { if (!net.on) return; const k = H.packet(); k.v = 3; k.n = net.name; k.e = net.ev; try { if (net.ws) { if (net.ws.readyState === 1) net.ws.send(JSON.stringify(k)); } else if (net.room) net.room.presence({ k }).catch(() => { }); } catch { /* next one will do */ } }
export function hear(id, d) {
  if (!d || typeof d !== 'object') return; let q = S.peers.get(id); if (d.bye) { if (q) { S.peers.delete(id); H.left?.(q); } return; } if (d.v !== 3 || !Array.isArray(d.p)) return; const isNew = !q;
  if (!q) { if (S.peers.size >= 3) return; q = { id, holds: [], ep: -1, lv: -1, seat: -1, seq: 0, a: null, b: null, said: '', sayT: 0 }; S.peers.set(id, q); }
  q.n = clean(d.n) || 'Robot'; q.ep = int(d.ep, 0, 1e6); q.lv = int(d.lv, -1, 49); q.seat = int(d.st, -1, 3); q.size = [2, 4].includes(d.sz) ? d.sz : 2; q.diff = ['heavy', 'normal', 'light'].includes(d.df) ? d.df : 'normal'; q.seed = int(d.sd, 0, 4294967295); q.t = num(d.t, 0, 5000); q.want = int(d.wl, 0, 49); q.ho = !!d.ho;
  q.holds = (Array.isArray(d.h) ? d.h : []).filter(x => ID.test(x)).slice(0, 6); q.facts = (Array.isArray(d.f) ? d.f : []).filter(x => ID.test(x)).slice(0, 320); q.rails = {}; if (d.r && typeof d.r === 'object') for (const k of Object.keys(d.r).slice(0, 40)) if (ID.test(k)) q.rails[k] = num(d.r[k], 0, 1);
  q.a = q.b; q.ta = q.tb; q.b = Array.from({ length: 7 }, (_, i) => num(d.p[i], -400, 400)); q.fl = int(d.p[7], 0, 255); q.tb = performance.now(); if (!q.a || Math.hypot(q.a[0] - q.b[0], q.a[1] - q.b[1], q.a[2] - q.b[2]) > 14) { q.a = q.b; q.ta = q.tb - 70; } q.alive = q.tb;
  for (const e of (Array.isArray(d.e) ? d.e : []).slice(-4)) { if (!Array.isArray(e)) continue; const s = num(e[0], 0, 1e9); if (s <= q.seq) continue; q.seq = s; if (isNew) continue; if (e[1] === 'say') { q.said = clean(e[2], 80); q.sayT = 6; if (q.said) H.say?.(q, q.said); } if (e[1] === 'ping' && Array.isArray(e[2])) H.ping?.(q, e[2].slice(0, 3).map(v => num(v, -400, 400))); }
  H.peer?.(q, isNew); if (isNew) net.t = 0;
}
export async function connect(code, wait = 12000) {
  leave(); code = String(code).toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 5); if (code.length !== 5) throw Error('Codes have five letters and numbers.');
  if (net.api) { let r; try { r = await net.api.join('snooze-' + code.toLowerCase()); } catch (e) { throw Error(e && e.code === 'not_permitted' ? 'This Claude account cannot use live rooms on this page.' : 'Could not open the room. Try again in a moment.'); } net.room = r; net.on = true; net.code = code; S.id = 'me'; r.onPeers(c => { if (net.room !== r) return; for (const p of c.peers) { if (p.sameTab) { S.id = p.peer; continue; } if (p.kind !== 'viewer') continue; if ((c.joined.includes(p) || c.updated.includes(p)) && p.presence?.k) hear(p.peer, p.presence.k); } for (const p of c.left) hear(p.peer, { bye: 1 }); }, () => { if (net.room === r) { leave(); H.status?.('Lost the room'); } }); send(); H.status?.(); return; }
  if (!web()) throw Error('Online play needs the website version of the game.');
  await new Promise((ok, no) => { const ws = net.ws = new WebSocket(`${location.protocol === 'https:' ? 'wss' : 'ws'}://${location.host}/room/${code}`); let done = false; const tm = setTimeout(() => { if (!done) { done = true; net.ws = null; ws.close(); no(Error('No answer from the server. Try again in a moment.')); } }, wait);
    ws.onmessage = e => { if (net.ws !== ws || typeof e.data !== 'string') return; const i = e.data.indexOf('|'), id = e.data.slice(0, i); let d; try { d = JSON.parse(e.data.slice(i + 1)); } catch { return; } if (id === 'sys') { if (d.full) { done = true; clearTimeout(tm); net.ws = null; no(Error('That room is full. Four robots is the limit.')); return; } if (d.id) { S.id = String(d.id); net.on = true; net.code = code; done = true; clearTimeout(tm); send(); ok(); } return; } hear(id, d); };
    ws.onclose = () => { clearTimeout(tm); if (!done) { done = true; if (net.ws === ws) net.ws = null; no(Error('Could not connect to the room server.')); return; } if (net.ws !== ws) return; net.ws = null; net.on = false; for (const q of S.peers.values()) H.left?.(q); S.peers.clear(); H.status?.('Connection lost. Trying to get back in'); net.again = setTimeout(() => connect(code).then(() => H.status?.('Back online'), () => H.status?.('Could not get back in')), 2500); }; ws.onerror = () => { }; }); H.status?.();
}
export function leave() { clearTimeout(net.again); const w = net.ws, r = net.room; net.ws = net.room = null; net.on = false; net.code = ''; for (const q of S.peers.values()) H.left?.(q); S.peers.clear(); if (w) try { w.close(); } catch { /* gone */ } if (r) r.leave().catch(() => { }); }
export function netTick(dt, busy) { if (!net.on) return; const now = performance.now(); for (const q of [...S.peers.values()]) if (now - q.alive > (net.room ? 20000 : 10000)) { S.peers.delete(q.id); H.left?.(q); } net.t -= dt; if (net.t <= 0) { net.t = busy ? 0.07 : 0.4; send(); } }
export const link = () => location.origin + location.pathname + '#join-' + net.code;
setInterval(() => { if (typeof document !== 'undefined' && document.hidden && net.on) { net.t = 0; netTick(0); } }, 1000);
net.ready = (async () => { try { if (window.claude?.use) { net.api = await window.claude.use('room'); H.status?.(); } } catch { /* works alone */ } })();
