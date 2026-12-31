// Small analytic collision library. Everything is in centimetres.
// Colliders: box (any rotation), cyl (upright), cap (capsule: pencils, cans).
import * as THREE from 'three';
const V = () => new THREE.Vector3();
const L = V(), Q = V(), D = V();
export const hit = { d: 0, n: V(), p: V() };

export function boxC(x, y, z, w, h, d, q, o = {}) { // x,y,z is the centre
  const quat = q || new THREE.Quaternion();
  return { t: 'box', c: new THREE.Vector3(x, y, z), e: new THREE.Vector3(w / 2, h / 2, d / 2), q: quat, iq: quat.clone().invert(), R: Math.hypot(w, h, d) / 2, ...o };
}
export function cylC(x, y, z, r, h, o = {}) { return { t: 'cyl', c: new THREE.Vector3(x, y + h / 2, z), r, hh: h / 2, R: Math.hypot(r, h / 2), ...o }; }
export function capC(a, b, r, o = {}) { return { t: 'cap', a: a.clone(), b: b.clone(), ab: b.clone().sub(a), r, c: a.clone().lerp(b, 0.5), R: a.distanceTo(b) / 2 + r, ...o }; }

// Signed distance from point p to collider c. Fills hit.{d,n,p}.
export function sdf(c, p) {
  if (c.t === 'box') {
    L.copy(p).sub(c.c).applyQuaternion(c.iq);
    const e = c.e;
    Q.set(Math.max(-e.x, Math.min(e.x, L.x)), Math.max(-e.y, Math.min(e.y, L.y)), Math.max(-e.z, Math.min(e.z, L.z)));
    D.copy(L).sub(Q);
    let d = D.length();
    if (d > 1e-6) hit.n.copy(D).multiplyScalar(1 / d);
    else {
      const dx = e.x - Math.abs(L.x), dy = e.y - Math.abs(L.y), dz = e.z - Math.abs(L.z);
      if (dy <= dx && dy <= dz) { hit.n.set(0, Math.sign(L.y) || 1, 0); d = -dy; Q.y = e.y * hit.n.y; }
      else if (dx <= dz) { hit.n.set(Math.sign(L.x) || 1, 0, 0); d = -dx; Q.x = e.x * hit.n.x; }
      else { hit.n.set(0, 0, Math.sign(L.z) || 1); d = -dz; Q.z = e.z * hit.n.z; }
    }
    hit.n.applyQuaternion(c.q); hit.p.copy(Q).applyQuaternion(c.q).add(c.c); hit.d = d;
  } else if (c.t === 'cyl') {
    const dx = p.x - c.c.x, dy = p.y - c.c.y, dz = p.z - c.c.z, r = Math.hypot(dx, dz) || 1e-6;
    const ro = r - c.r, yo = Math.abs(dy) - c.hh, sy = Math.sign(dy) || 1, nx = dx / r, nz = dz / r;
    if (ro > 0 && yo > 0) { const d = Math.hypot(ro, yo); hit.d = d; hit.n.set(nx * ro / d, sy * yo / d, nz * ro / d); }
    else if (ro > yo) { hit.d = ro; hit.n.set(nx, 0, nz); }
    else { hit.d = yo; hit.n.set(0, sy, 0); }
    hit.p.copy(p).addScaledVector(hit.n, -hit.d);
  } else {
    D.copy(p).sub(c.a);
    const t = Math.max(0, Math.min(1, D.dot(c.ab) / c.ab.lengthSq()));
    Q.copy(c.a).addScaledVector(c.ab, t); D.copy(p).sub(Q);
    const l = D.length() || 1e-6; hit.n.copy(D).multiplyScalar(1 / l); hit.d = l - c.r; hit.p.copy(Q).addScaledVector(hit.n, c.r);
  }
  return hit;
}

export function near(c, p, r) { const dx = c.c.x - p.x, dy = c.c.y - p.y, dz = c.c.z - p.z, k = c.R + r; return dx * dx + dy * dy + dz * dz < k * k; }

// How far a small sphere can travel from `from` along unit `dir` (camera collision).
export function sweep(cols, from, dir, max, r) {
  let t = 0; const p = V();
  for (let i = 0; i < 48 && t < max; i++) {
    p.copy(from).addScaledVector(dir, t);
    let m = 1e9;
    for (const c of cols) { if (c.noCam || !near(c, p, max)) continue; m = Math.min(m, sdf(c, p).d); }
    m -= r;
    if (m < 0.04) return t;
    t += Math.max(m, 0.05);
  }
  return Math.min(t, max);
}

export const BODY = { r: 0.6, h: 2.2, step: 0.5 };
const S = V();
// Resolve a two-sphere body whose feet are at b.pos. Sets b.grounded, b.ground, b.wall.
export function collide(b, cols) {
  const wasG = b.grounded; b.grounded = false; b.ground = null; b.wall = null;
  for (let it = 0; it < 4; it++) {
    let any = false;
    for (let s = 0; s < 2; s++) for (const c of cols) {
      S.copy(b.pos); S.y += s ? BODY.h - BODY.r : BODY.r;
      if (!near(c, S, BODY.r + 0.1)) continue;
      sdf(c, S);
      if (hit.d >= BODY.r) continue;
      const pen = BODY.r - hit.d, n = hit.n;
      if (!s && n.y > 0.5 && b.vel.y <= 6) {
        b.pos.y += Math.min(pen / n.y, 0.6);
        if (!b.grounded) b.impact = Math.max(b.impact || 0, -b.vel.y);
        b.grounded = true; b.ground = c; if (b.vel.y < 0) b.vel.y = 0; any = true;
      } else if (!s && wasG && b.vel.y <= 0.1 && c.t === 'box' && hit.p.y - b.pos.y < BODY.step && hit.p.y > b.pos.y + 0.01) {
        b.pos.y = Math.min(b.pos.y + 0.12, hit.p.y + 0.01); b.grounded = true; b.ground = c; if (b.vel.y < 0) b.vel.y = 0; any = true;
      } else {
        b.pos.addScaledVector(n, pen);
        const vn = b.vel.dot(n); if (vn < 0) b.vel.addScaledVector(n, -vn);
        if (Math.abs(n.y) < 0.5) b.wall = c;
        any = true;
      }
    }
    if (!any) break;
  }
}
