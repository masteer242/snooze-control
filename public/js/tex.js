// Procedural PBR texture sets: every surface gets albedo + normal (from height) + roughness/metalness.
import * as THREE from 'three';

let seed = 1;
export const rand = (s => () => (s = Math.imul(s ^ (s >>> 15), 2246822507) + 0x9e3779b9 | 0, ((s ^ (s >>> 13)) >>> 0) / 4294967296))(1234567);
const H = new Float32Array(65536);
for (let i = 0; i < 65536; i++) H[i] = rand();
const h2 = (x, y) => H[((x * 374761 + y * 668265 + seed * 9176) & 0x7fffffff) % 65536];

// value noise that tiles every px,py cells
export function noise(x, y, px = 64, py = px) {
  const xi = Math.floor(x), yi = Math.floor(y), fx = x - xi, fy = y - yi;
  const u = fx * fx * (3 - 2 * fx), v = fy * fy * (3 - 2 * fy);
  const x0 = ((xi % px) + px) % px, x1 = (x0 + 1) % px, y0 = ((yi % py) + py) % py, y1 = (y0 + 1) % py;
  const a = h2(x0, y0), b = h2(x1, y0), c = h2(x0, y1), d = h2(x1, y1);
  return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
}
export function fbm(x, y, px, py = px, oct = 4) {
  let s = 0, a = 0.5, n = 0;
  for (let i = 0; i < oct; i++) { s += a * noise(x, y, px, py); n += a; a *= 0.5; x *= 2; y *= 2; px *= 2; py *= 2; }
  return s / n;
}
const mix = (a, b, t) => a + (b - a) * t;
const sat = t => t < 0 ? 0 : t > 1 ? 1 : t;
const ss = (a, b, t) => { t = sat((t - a) / (b - a)); return t * t * (3 - 2 * t); };
const mixc = (a, b, t) => [mix(a[0], b[0], t), mix(a[1], b[1], t), mix(a[2], b[2], t)];

function canvasTex(cv, srgb, repeat = true) {
  const t = new THREE.CanvasTexture(cv);
  if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  if (repeat) t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.anisotropy = 8;
  return t;
}

// fn(u,v,out) writes out.c=[r,g,b] 0-255, out.h height, out.r roughness, out.m metalness
export function bake(size, bump, fn, sd = 1) {
  seed = sd;
  const mk = () => { const c = document.createElement('canvas'); c.width = c.height = size; return c; };
  const A = mk(), N = mk(), R = mk(), n2 = size * size;
  const a = A.getContext('2d'), n = N.getContext('2d'), r = R.getContext('2d');
  const ai = a.createImageData(size, size), ni = n.createImageData(size, size), ri = r.createImageData(size, size);
  const hs = new Float32Array(n2), o = { c: [0, 0, 0], h: 0, r: 0.5, m: 0 };
  for (let y = 0, i = 0; y < size; y++) for (let x = 0; x < size; x++, i++) {
    o.m = 0; fn(x / size, y / size, o);
    const j = i * 4;
    ai.data[j] = o.c[0]; ai.data[j + 1] = o.c[1]; ai.data[j + 2] = o.c[2]; ai.data[j + 3] = 255;
    ri.data[j] = 255; ri.data[j + 1] = o.r * 255; ri.data[j + 2] = o.m * 255; ri.data[j + 3] = 255;
    hs[i] = o.h;
  }
  const k = bump * size / 512;
  for (let y = 0, i = 0; y < size; y++) for (let x = 0; x < size; x++, i++) {
    const L = hs[y * size + (x + size - 1) % size], Rr = hs[y * size + (x + 1) % size];
    const U = hs[((y + size - 1) % size) * size + x], D = hs[((y + 1) % size) * size + x];
    let nx = (L - Rr) * k, ny = (D - U) * k, l = 1 / Math.hypot(nx, ny, 1), j = i * 4;
    ni.data[j] = (nx * l * 0.5 + 0.5) * 255; ni.data[j + 1] = (ny * l * 0.5 + 0.5) * 255; ni.data[j + 2] = (l * 0.5 + 0.5) * 255; ni.data[j + 3] = 255;
  }
  a.putImageData(ai, 0, 0); n.putImageData(ni, 0, 0); r.putImageData(ri, 0, 0);
  const rm = canvasTex(R, false);
  return { map: canvasTex(A, true), normalMap: canvasTex(N, false), roughnessMap: rm, metalnessMap: rm };
}
const std = (maps, p = {}) => new THREE.MeshStandardMaterial({ ...maps, roughness: 1, metalness: 1, ...p });
const phys = (maps, p = {}) => new THREE.MeshPhysicalMaterial({ ...maps, roughness: 1, metalness: 1, ...p });

// Paint that has chipped to bare metal at the UV borders, i.e. on the real edges of each part.
function wornPaint(col, sd, chip = 1) {
  const c2 = col.map(v => v * 0.86);
  return bake(512, 9, (u, v, o) => {
    const e = Math.min(u, v, 1 - u, 1 - v);
    const n = fbm(u * 9, v * 9, 9, 9, 5), n2 = fbm(u * 28, v * 28, 28, 28, 3);
    const wear = ss(0.055 * chip, 0.0, e - (n - 0.5) * 0.13 * chip) + ss(0.735, 0.76, n * 0.65 + n2 * 0.35) * chip;
    const scr = ss(0.93, 0.98, noise(u * 6 + v * 90, v * 7 - u * 14, 512)) * 0.35;
    const w = sat(wear), grime = ss(0.22, 0.0, e) * 0.35 + ss(0.5, 0.9, n) * 0.18;
    const edge = sat(w * 4) * (1 - w);
    let c = mixc(col, c2, n2); c = mixc(c, [58, 50, 42], grime); c = mixc(c, [92, 84, 78], edge * 0.6);
    c = mixc(c, [168, 166, 162], sat(w + scr * 0.6));
    o.c = c; o.h = (1 - w) * 0.55 + n2 * 0.05 - scr * 0.25; o.r = mix(0.34 + n2 * 0.16 + grime * 0.6, 0.42 + n2 * 0.2, w); o.m = w > 0.5 ? 1 : 0;
  }, sd);
}

export async function buildMaterials(progress) {
  const M = {}, T = {};
  const jobs = [
    ['oak', () => bake(1024, 5, (u, v, o) => {
      const pl = Math.floor(v * 4), pv = v * 4 - pl, off = pl * 7.3;
      const w = fbm(u * 3 + off, v * 12, 3 * 64, 12, 4), ring = Math.sin((v * 46 + w * 17 + Math.sin(u * 6.283 + pl) * 1.3) * 2.2) * 0.5 + 0.5;
      const pore = noise(u * 22 + off, v * 420, 22 * 64, 420), g = fbm(u * 6, v * 6, 6, 6, 4);
      const seam = ss(0.018, 0.004, Math.min(pv, 1 - pv));
      const p = ss(0.72, 0.95, pore) * (0.4 + ring * 0.6), t = ring * 0.5 + w * 0.5 + (pl % 2) * 0.08;
      let c = mixc([176, 134, 90], [138, 97, 60], t); c = mixc(c, [84, 56, 34], p * 0.32 + seam * 0.8);
      const scr = ss(0.955, 0.985, noise(u * 5 + v * 70, v * 11 + u * 9, 512));
      c = mixc(c, [186, 140, 96], scr * 0.4);
      o.c = c; o.h = 0.5 - p * 0.05 - seam * 0.5 + ring * 0.03 - scr * 0.12; o.r = 0.38 + p * 0.25 + g * 0.18 + seam * 0.2;
    }, 3)],
    ['paper', () => bake(512, 2.2, (u, v, o) => {
      const f = fbm(u * 40, v * 40, 40, 40, 3), g = fbm(u * 4, v * 4, 4, 4, 3);
      o.c = [236 - f * 14 - g * 10, 232 - f * 14 - g * 12, 220 - f * 15 - g * 16]; o.h = f * 0.5; o.r = 0.86 + f * 0.1;
    }, 5)],
    ['pages', () => bake(256, 7, (u, v, o) => {
      const s = noise(3, v * 90, 8, 90), s2 = noise(u * 4 + 9, v * 90, 4, 90), k = s * 0.6 + s2 * 0.4;
      o.c = [226 - k * 52, 216 - k * 54, 194 - k * 56]; o.h = k; o.r = 0.92;
    }, 7)],
    ['cloth', () => bake(512, 6, (u, v, o) => {
      const a = Math.sin(u * 6.2832 * 64), b = Math.sin(v * 6.2832 * 64), c = (Math.floor(u * 64) + Math.floor(v * 64)) % 2 ? Math.abs(a) : Math.abs(b);
      const n = fbm(u * 8, v * 8, 8, 8, 4), p = ss(0.74, 0.8, fbm(u * 30, v * 30, 30, 30, 2));
      const t = 205 + c * 34 - n * 34 + p * 16; o.c = [t, t, t]; o.h = c * 0.5 + p * 0.5; o.r = 0.86 + n * 0.12;
    }, 11)],
    ['plaster', () => bake(512, 3, (u, v, o) => {
      const n = fbm(u * 14, v * 14, 14, 14, 5), g = fbm(u * 3, v * 3, 3, 3, 3), t = 222 + n * 20 - g * 18;
      o.c = [t, t, t]; o.h = n; o.r = 0.9;
    }, 13)],
    ['brushed', () => bake(512, 2.4, (u, v, o) => {
      const s = noise(u * 5, v * 256, 5, 256) * 0.6 + noise(u * 20, v * 512, 20, 512) * 0.4, g = fbm(u * 7, v * 7, 7, 7, 4), d = ss(0.62, 0.85, g);
      const t = 196 + s * 34 - d * 70; o.c = [t, t - 2, t - 5 - d * 8]; o.h = s * 0.4 - d * 0.1; o.r = 0.26 + s * 0.16 + d * 0.32; o.m = 1;
    }, 17)],
    ['brass', () => bake(512, 2, (u, v, o) => {
      const s = noise(u * 5, v * 200, 5, 200), g = fbm(u * 6, v * 6, 6, 6, 5), d = ss(0.5, 0.78, g);
      const c = mixc([218, 172, 92], [116, 82, 40], d * 0.8 + s * 0.12); o.c = c; o.h = s * 0.2 + g * 0.2; o.r = 0.24 + d * 0.34 + s * 0.08; o.m = 1;
    }, 19)],
    ['rubber', () => bake(256, 5, (u, v, o) => {
      const n = fbm(u * 30, v * 30, 30, 30, 3), g = fbm(u * 5, v * 5, 5, 5, 3), t = 34 + n * 14 + ss(0.55, 0.8, g) * 26; o.c = [t, t * 0.98, t * 0.95]; o.h = n; o.r = 0.82 + n * 0.12;
    }, 23)],
    ['card', () => bake(512, 4, (u, v, o) => {
      const f = fbm(u * 60, v * 12, 60, 12, 3), g = fbm(u * 5, v * 5, 5, 5, 4); o.c = [186 - f * 26 - g * 18, 148 - f * 24 - g * 18, 104 - f * 22 - g * 16];
      o.h = f * 0.5 + Math.sin(v * 6.2832 * 40) * 0.05; o.r = 0.88;
    }, 29)],
    ['paintWhite', () => wornPaint([240, 238, 230], 31, 0.7)],
    ['paintNavy', () => wornPaint([30, 56, 128], 37, 0.7)],
    ['enamel', () => wornPaint([20, 36, 84], 41, 0.35)],
  ];
  for (let i = 0; i < jobs.length; i++) { T[jobs[i][0]] = jobs[i][1](); progress((i + 1) / jobs.length); await new Promise(r => setTimeout(r)); }

  M.T = T;
  M.oak = phys(T.oak, { metalness: 0, clearcoat: 0.25, clearcoatRoughness: 0.45, envMapIntensity: 0.7 });
  M.walnut = phys(T.oak, { metalness: 0, color: 0x8a7060, clearcoat: 0.2, clearcoatRoughness: 0.5 });
  M.painted = std(T.oak, { metalness: 0, color: 0xb8c4d8, map: null, roughness: 0.9 });
  M.paper = std(T.paper, { metalness: 0 });
  M.pages = std(T.pages, { metalness: 0 });
  M.plaster = std(T.plaster, { metalness: 0, color: 0x5e759f });
  M.steel = std(T.brushed);
  M.darkSteel = std(T.brushed, { color: 0x70747c });
  M.brass = std(T.brass);
  M.rubber = std(T.rubber, { metalness: 0 });
  M.card = std(T.card, { metalness: 0 });
  M.botWhite = phys(T.paintWhite, { clearcoat: 0.45, clearcoatRoughness: 0.28 });
  M.botNavy = phys(T.paintNavy, { clearcoat: 0.45, clearcoatRoughness: 0.28 });
  M.enamel = phys(T.enamel, { clearcoat: 1, clearcoatRoughness: 0.08 });
  M.chrome = std({}, { color: 0xdfe2e6, metalness: 1, roughness: 0.14 });
  M.led = new THREE.MeshStandardMaterial({ color: 0x04140a, emissive: 0x35ff86, emissiveIntensity: 4 });
  const cache = {};
  M.cloth = c => cache['c' + c] ||= std(T.cloth, { metalness: 0, color: c });
  M.plastic = (c, r = 0.38) => cache['p' + c + r] ||= std({ normalMap: T.plaster.normalMap }, { color: c, metalness: 0, roughness: r, normalScale: new THREE.Vector2(0.15, 0.15) });
  M.lacquer = c => cache['l' + c] ||= new THREE.MeshPhysicalMaterial({ color: c, roughness: 0.42, roughnessMap: T.plaster.roughnessMap, clearcoat: 0.8, clearcoatRoughness: 0.18 });
  M.rawWood = std(T.oak, { metalness: 0, color: 0xffd9a8 });
  return M;
}

export function label(w, h, draw, opts = {}) {
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  draw(c.getContext('2d'), w, h);
  const t = canvasTex(c, true, false);
  return new THREE.MeshStandardMaterial({ map: t, transparent: true, roughness: 0.6, polygonOffset: true, polygonOffsetFactor: -2, ...opts });
}

// Re-project UVs from object space so texel density is the same on every object.
export function worldUV(g, s, swap = false) {
  const p = g.attributes.position, n = g.attributes.normal, uv = g.attributes.uv;
  for (let i = 0; i < p.count; i++) {
    const ax = Math.abs(n.getX(i)), ay = Math.abs(n.getY(i)), az = Math.abs(n.getZ(i));
    let a, b;
    if (ay >= ax && ay >= az) { a = p.getX(i); b = p.getZ(i); } else if (az >= ax) { a = p.getX(i); b = p.getY(i); } else { a = p.getZ(i); b = p.getY(i); }
    if (swap) uv.setXY(i, b / s, a / s); else uv.setXY(i, a / s, b / s);
  }
  return g;
}
