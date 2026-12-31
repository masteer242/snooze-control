// The broken twin-bell alarm clock and its eight loose parts.
import * as THREE from 'three';
import { label } from './tex.js';
const X = Math.PI / 2;
const mesh = (p, g, m, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0) => { const o = new THREE.Mesh(g, m); o.position.set(x, y, z); o.rotation.set(rx, ry, rz); o.castShadow = o.receiveShadow = true; p.add(o); return o; };
const cyl = (r1, r2, h, n = 48) => new THREE.CylinderGeometry(r1, r2, h, n);

function gear(r, teeth, thick, hooked, spokes = 5) {
  const s = new THREE.Shape(), N = teeth * 4;
  for (let i = 0; i <= N; i++) {
    const k = i % 4, a = i / N * 6.2832, rr = hooked ? [r, r * 1.0, r * 0.8, r * 0.8][k] : [r, r, r * 0.86, r * 0.86][k];
    const b = a + (hooked && k === 1 ? -0.7 / teeth : 0); i ? s.lineTo(Math.cos(b) * rr, Math.sin(b) * rr) : s.moveTo(Math.cos(b) * rr, Math.sin(b) * rr);
  }
  for (let i = 0; i < spokes; i++) { // cut-outs between spokes
    const a0 = i / spokes * 6.2832 + 0.16, a1 = (i + 1) / spokes * 6.2832 - 0.16, h = new THREE.Path();
    h.absarc(0, 0, r * 0.66, a0, a1, false); h.absarc(0, 0, r * 0.26, a1 - 0.12, a0 + 0.12, true); h.closePath(); s.holes.push(h);
  }
  const g = new THREE.ExtrudeGeometry(s, { depth: thick, bevelEnabled: true, bevelSize: 0.02, bevelThickness: 0.02, bevelSegments: 2, curveSegments: 12 }); g.translate(0, 0, -thick / 2); return g;
}
function hand(len, w) {
  const s = new THREE.Shape(); s.moveTo(-w * 0.5, -len * 0.16); s.lineTo(-w * 0.35, len * 0.62); s.quadraticCurveTo(-w * 1.4, len * 0.7, 0, len); s.quadraticCurveTo(w * 1.4, len * 0.7, w * 0.35, len * 0.62); s.lineTo(w * 0.5, -len * 0.16); s.closePath();
  const h = new THREE.Path(); h.absarc(0, 0, w * 0.34, 0, 6.28, true); s.holes.push(h);
  const g = new THREE.ExtrudeGeometry(s, { depth: 0.08, bevelEnabled: true, bevelSize: 0.03, bevelThickness: 0.03, bevelSegments: 2 }); g.translate(0, 0, -0.04); return g;
}
const bellGeo = () => { const p = []; for (let i = 0; i <= 22; i++) { const a = i / 22 * X; p.push(new THREE.Vector2(Math.sin(a) * 2.3, Math.cos(a) * 1.75)); } p.push(new THREE.Vector2(2.42, -0.1), new THREE.Vector2(2.36, -0.18), new THREE.Vector2(2.22, -0.06)); for (let i = 20; i >= 0; i--) { const a = i / 22 * X; p.push(new THREE.Vector2(Math.sin(a) * 2.16, Math.cos(a) * 1.62)); } return new THREE.LatheGeometry(p, 56); };

export const PARTS = [
  { id: 'hour', name: 'Hour hand', where: 'the open exercise book' },
  { id: 'minute', name: 'Minute hand', where: 'the flashcard box, over the pencil bridge' },
  { id: 'escape', name: 'Escape wheel', where: 'the soda spill, by the desk edge' },
  { id: 'spring', name: 'Mainspring', where: 'the left end of the lower shelf' },
  { id: 'balance', name: 'Balance wheel', where: 'the right end of the lower shelf' },
  { id: 'hammer', name: 'Bell hammer', where: 'the far end of the top shelf' },
  { id: 'bell', name: 'Right bell', where: 'the bedside cabinet, across the gap' },
  { id: 'key', name: 'Winding key', where: 'the top of the shoebox' },
];

export function partMesh(id, M) {
  const g = new THREE.Group();
  if (id === 'hour') mesh(g, hand(3, 0.62), M.darkSteel);
  if (id === 'minute') mesh(g, hand(4.5, 0.46), M.darkSteel);
  if (id === 'escape') { mesh(g, gear(1.15, 15, 0.14, true), M.brass); mesh(g, cyl(0.09, 0.09, 0.7, 16), M.steel, 0, 0, 0, X); }
  if (id === 'balance') { mesh(g, new THREE.TorusGeometry(1, 0.1, 12, 56), M.brass); mesh(g, new THREE.BoxGeometry(1.9, 0.16, 0.08), M.brass); mesh(g, cyl(0.08, 0.08, 0.7, 16), M.steel, 0, 0, 0, X); for (let i = 0; i < 10; i++) mesh(g, cyl(0.06, 0.06, 0.12, 10), M.steel, Math.cos(i * 0.628) * 1.12, Math.sin(i * 0.628) * 1.12, 0, 0, 0, i * 0.628 - X); }
  if (id === 'spring') { const sp = []; for (let i = 0; i <= 260; i++) { const a = i / 260 * 6.283 * 6.5; const r = 0.2 + i / 260 * 1.1; sp.push(new THREE.Vector3(Math.cos(a) * r, Math.sin(a) * r, 0)); } const t = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(sp), 420, 0.045, 5); t.scale(1, 1, 5); mesh(g, t, M.steel); mesh(g, cyl(0.16, 0.16, 0.5, 20), M.brass, 0, 0, 0, X); }
  if (id === 'hammer') { mesh(g, cyl(0.09, 0.09, 2.1, 14), M.steel, 0, -0.55); mesh(g, cyl(0.36, 0.36, 0.85, 32), M.brass, 0, 0.55, 0, 0, 0, X); for (const s of [-1, 1]) mesh(g, new THREE.SphereGeometry(0.36, 24, 12), M.brass, s * 0.42, 0.55, 0).scale.x = 0.4; }
  if (id === 'bell') { mesh(g, bellGeo(), M.chromeBell, 0, -0.7, 0); mesh(g, new THREE.SphereGeometry(0.28, 20, 14), M.brass, 0, 1.12, 0); }
  if (id === 'key') { mesh(g, cyl(0.2, 0.2, 1.2, 20), M.brass, 0, -0.5); for (const s of [-1, 1]) mesh(g, new THREE.TorusGeometry(0.52, 0.15, 12, 32), M.brass, s * 0.58, 0.55, 0); }
  return g;
}

export function buildClock(M) {
  M.chromeBell = M.steel.clone(); M.chromeBell.side = 2; M.chromeBell.color.set(0xf4f4f0);
  const g = new THREE.Group(), C = new THREE.Group(); C.position.y = 8.3; g.add(C);
  mesh(C, cyl(6.3, 6.3, 5, 96), M.enamel, 0, 0, 0, X);
  for (const z of [-2.5, 2.5]) mesh(C, new THREE.TorusGeometry(6.2, 0.36, 18, 96), M.chrome, 0, 0, z);
  const face = label(1024, 1024, (c, w) => {
    c.translate(w / 2, w / 2); c.fillStyle = '#ece8da'; c.beginPath(); c.arc(0, 0, w / 2, 0, 7); c.fill();
    const gr = c.createRadialGradient(0, 0, w * 0.25, 0, 0, w / 2); gr.addColorStop(0, 'rgba(120,90,40,0)'); gr.addColorStop(1, 'rgba(90,64,30,.35)'); c.fillStyle = gr; c.fillRect(-w, -w, 2 * w, 2 * w);
    c.fillStyle = c.strokeStyle = '#15203f'; for (let i = 0; i < 60; i++) { c.save(); c.rotate(i / 60 * 6.2832); c.fillRect(i % 5 ? -2 : -6, -w * 0.475, i % 5 ? 4 : 12, i % 5 ? 20 : 34); c.restore(); }
    c.font = '700 112px "Barlow Condensed","Arial Narrow",sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle';
    for (let i = 1; i <= 12; i++) { const a = i / 12 * 6.2832; c.fillText(i, Math.sin(a) * w * 0.375, -Math.cos(a) * w * 0.375 + 6); }
    c.font = '600 34px "Barlow Condensed",sans-serif'; c.fillText('MORGENRUF', 0, -w * 0.17);
    c.fillStyle = '#07090f'; c.beginPath(); c.arc(0, w * 0.13, w * 0.155, 0, 7); c.fill(); c.lineWidth = 9; c.strokeStyle = '#8a6a34'; c.stroke();
    c.strokeStyle = 'rgba(40,30,20,.4)'; c.lineWidth = 2; for (let i = 0; i < 22; i++) { c.beginPath(); const x = (Math.random() - 0.5) * w * 0.8, y = (Math.random() - 0.5) * w * 0.8; c.moveTo(x, y); c.lineTo(x + (Math.random() - 0.5) * 90, y + (Math.random() - 0.5) * 90); c.stroke(); }
  }, { roughness: 0.75 });
  mesh(C, new THREE.CircleGeometry(5.95, 96), face, 0, 0, 2.52);
  mesh(C, cyl(0.2, 0.2, 0.9, 20), M.brass, 0, 0, 2.9, X);
  // fixed works visible in the aperture
  const g1 = mesh(C, gear(0.75, 18, 0.1), M.brass, -0.95, -1.0, 2.58), g2 = mesh(C, gear(0.55, 14, 0.1), M.steel, 0.9, -2.25, 2.58);
  g1.userData.keep = g2.userData.keep = true;
  for (const s of [-1, 1]) { mesh(g, cyl(0.42, 0.3, 3, 24), M.chrome, s * 3.6, 1.4, 0, 0, 0, s * 0.5); mesh(g, new THREE.SphereGeometry(0.62, 24, 16), M.rubber, s * 4.3, 0.42, 0); }
  // bell posts, left bell, handle
  const P = [];
  for (const s of [-1, 1]) { const p = new THREE.Group(); p.position.set(s * 3.5, 5.3, 0); p.rotation.z = -s * 0.5; C.add(p); mesh(p, cyl(0.2, 0.26, 2.4, 20), M.chrome, 0, 0.7, 0); P.push(p); }
  const lb = partMesh('bell', M); lb.position.y = 2.1; P[0].add(lb);
  mesh(C, new THREE.TorusGeometry(2.6, 0.17, 14, 48, Math.PI), M.chrome, 0, 9.4, -0.6); for (const s of [-1, 1]) mesh(C, cyl(0.17, 0.17, 3.6, 16), M.chrome, s * 2.6, 7.7, -0.6);
  mesh(C, cyl(0.24, 0.3, 0.9, 20), M.darkSteel, 0, 6.4, 0); mesh(C, cyl(0.3, 0.3, 0.7, 20), M.brass, 6.5, -1.2, 0, 0, 0, X);

  const slot = (p, x, y, z, rx = 0, ry = 0, rz = 0, s = 1) => { const o = new THREE.Group(); o.position.set(x, y, z); o.rotation.set(rx, ry, rz); o.scale.setScalar(s); p.add(o); return o; };
  const slots = {
    hour: slot(C, 0, 0, 3.05, 0, 0, 0), minute: slot(C, 0, 0, 3.25, 0, 0, 0), escape: slot(C, 0.15, -1.0, 2.75, 0, 0, 0, 0.72), balance: slot(C, 0.5, -2.05, 2.95, 0, 0, 0, 0.5), spring: slot(C, -0.62, -2.1, 2.78, 0, 0, 0, 0.55),
    hammer: slot(C, 0, 7.6, 0), bell: slot(P[1], 0, 2.1, 0), key: slot(C, 7.4, -1.2, 0, 0, 0, -X),
  };
  const api = {
    group: g, C, slots, fitted: {}, run: 0, ring: 0, time: 6 + 53 / 60,
    fit(id) { if (api.fitted[id]) return; const m = partMesh(id, M); slots[id].add(m); api.fitted[id] = m; m.userData.pop = 1; },
    clear() { for (const k in api.fitted) slots[k].remove(api.fitted[k]); api.fitted = {}; api.run = api.ring = 0; },
    update(dt, t, hour) {
      for (const k in api.fitted) { const m = api.fitted[k]; m.userData.pop = Math.max(0, m.userData.pop - dt * 3); m.scale.setScalar(1 + Math.sin(m.userData.pop * Math.PI) * 0.35); }
      const tick = Math.floor(t * 4) / 4;
      if (api.run) { slots.escape.rotation.z = tick * 1.6; g1.rotation.z = -tick; g2.rotation.z = tick * 1.3; slots.balance.rotation.z = Math.sin(t * 12) * 1.4; slots.spring.rotation.z = -t * 0.3; }
      slots.hour.rotation.z = -hour / 12 * 6.2832; slots.minute.rotation.z = -(hour % 1) * 6.2832;
      const r = api.ring; slots.hammer.rotation.z = r ? Math.sin(t * 75) * 0.42 : 0.1; C.position.x = r * Math.sin(t * 90) * 0.06; C.rotation.z = r * Math.sin(t * 70) * 0.012;
    },
  };
  return api;
}
