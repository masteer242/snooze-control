// The building kit every level shares: furniture, books, pencils, launchers, spills, lights, the room itself. 1 unit = 1 cm.
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { label, worldUV, fbm, noise } from './tex.js';
import { boxC, cylC, capC, collide, sdf, near, hit } from './physics.js';
import { mergeStatic, mergeRigid } from './merge.js';
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), X = Math.PI / 2, UP = V(0, 1, 0);
const E = (x, y, z) => new THREE.Quaternion().setFromEuler(new THREE.Euler(x, y, z));
export { V, E };
export function makeKit(scene, M, o = {}) {
  const W = { cols: [], puddles: [], launchers: [], marbles: [], root: new THREE.Group(), stirs: 0 }, R = W.root; scene.add(R);
  const add = (g, m, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0, p = R) => { const o = new THREE.Mesh(g, m); o.position.set(x, y, z); o.rotation.set(rx, ry, rz); o.castShadow = o.receiveShadow = true; p.add(o); return o; };
  const rbox = (w, h, d, r = 0.15, uv = 30, seg = 3, swap = false) => worldUV(new RoundedBoxGeometry(w, h, d, seg, r), uv, swap);
  const cy = (a, b, h, n = 40) => new THREE.CylinderGeometry(a, b, h, n);
  // solid box: visual + collider, y is the BOTTOM
  const solid = (x, y, z, w, h, d, mat, o = {}) => { const m = add(rbox(w, h, d, o.r ?? 0.15, o.uv ?? 30, o.seg ?? 3), mat, x, y + h / 2, z, 0, o.ry || 0, 0); W.cols.push(boxC(x, y + h / 2, z, w, h, d, E(0, o.ry || 0, 0), { mat: o.mat || 'wood', soft: o.soft })); return m; };

  const wallM = M.plaster.clone(); if (o.wall) wallM.color.set(o.wall);
  W.cols.push(boxC(40, 50, -46, 420, 300, 12, null, { mat: 'wood', noCam: true })); // the wall behind everything
  const shelf = (x0, x1, y, mt = M.walnut) => { solid((x0 + x1) / 2, y - 1.8, -31.5, x1 - x0, 1.8, 15, mt, { r: 0.25, uv: 46 }); for (const x of [x0 + 5, x1 - 5]) { add(rbox(1, 6, 1.6, 0.2), M.darkSteel, x, y - 5, -38.3); add(rbox(1, 1, 11, 0.2), M.darkSteel, x, y - 2.4, -33.5); add(cy(0.35, 0.35, 11, 12), M.darkSteel, x, y - 4.6, -35, 0.95); } };
  const book = (x, y, z, w, h, d, ry, col, title, o = {}) => {
    const g = new THREE.Group(); g.position.set(x, y, z); g.rotation.y = ry; R.add(g); const cl = M.cloth(col), t = 0.22;
    add(rbox(w, t, d, 0.1, 9), cl, 0, t / 2, 0, 0, 0, 0, g); add(rbox(w, t, d, 0.1, 9), cl, 0, h - t / 2, 0, 0, 0, 0, g); add(rbox(t * 1.4, h, d, 0.12, 9), cl, -w / 2 + 0.1, h / 2, 0, 0, 0, 0, g);
    add(worldUV(new THREE.BoxGeometry(w - 0.8, h - t * 2, d - 0.9), 4), M.pages, 0.05, h / 2, 0, 0, 0, 0, g);
    if (title) {
      const big = label(512, 340, (c, W2, H2) => { c.fillStyle = o.ink || '#e9ead8'; c.font = '700 92px "Barlow Condensed",sans-serif'; c.fillText(title, 34, 118); c.fillRect(34, 146, 200, 8); c.font = '500 40px "Barlow Condensed",sans-serif'; c.fillText(o.sub || 'Higher Level', 34, 204); }, { roughness: 0.55 });
      add(new THREE.PlaneGeometry(w * 0.86, d * 0.84), big, 0.6, h + 0.035, 0, -X, 0, 0, g);
      const sp = label(512, 64, (c) => { c.fillStyle = o.ink || '#e9ead8'; c.font = '700 50px "Barlow Condensed",sans-serif'; c.fillText(title, 24, 50); }); add(new THREE.PlaneGeometry(d * 0.8, h * 0.62), sp, -w / 2 - 0.07, h / 2, 0, 0, -X, 0, g);
    }
    W.cols.push(boxC(x, y + h / 2, z, w, h, d, E(0, ry, 0), { mat: 'paper' })); return g;
  };
  const upright = (x, y, z, items) => { for (const [w, h, d, c, t] of items) { const g = new THREE.Group(); g.position.set(x + w / 2, y, z); R.add(g); add(rbox(w, h, d, 0.12, 9), M.cloth(c), 0, h / 2, 0, 0, 0, 0, g); add(worldUV(new THREE.BoxGeometry(w - 0.5, 0.1, d - 0.6), 4), M.pages, 0, h + 0.01, 0.2, 0, 0, 0, g); const sp = label(512, 72, (k) => { k.fillStyle = '#e9ead8'; k.font = '700 54px "Barlow Condensed",sans-serif'; k.fillText(t, 30, 56); }); add(new THREE.PlaneGeometry(h * 0.8, w * 0.6), sp, 0, h / 2, d / 2 + 0.03, 0, 0, X, g); W.cols.push(boxC(x + w / 2, y + h / 2, z, w, h, d, null, { mat: 'paper' })); x += w + 0.1; } };
  const pencil = (a, b, mat, r = 0.62) => {
    const g = new THREE.Group(), len = a.distanceTo(b), dir = b.clone().sub(a).normalize(); g.position.copy(a); g.quaternion.setFromUnitVectors(UP, dir); R.add(g);
    const tip = 2.1, bl = len - tip - 1.9, hex = (r1, r2, h) => { const k = new THREE.CylinderGeometry(r1, r2, h, 6, 1).toNonIndexed(); k.computeVertexNormals(); return k; };
    add(hex(r, r, bl), mat, 0, 1.9 + bl / 2, 0, 0, 0, 0, g); add(cy(0.16, r * 0.97, tip * 0.78, 24), M.rawWood, 0, len - tip + tip * 0.39, 0, 0, 0, 0, g); add(cy(0.02, 0.17, tip * 0.24, 16), M.plastic(0x24262b, 0.35), 0, len - tip * 0.1, 0, 0, 0, 0, g);
    add(cy(r * 1.02, r * 1.02, 1.1, 32), M.brass, 0, 1.35, 0, 0, 0, 0, g); for (const y of [1, 1.35, 1.7]) add(new THREE.TorusGeometry(r * 1.02, 0.05, 8, 32), M.brass, 0, y, 0, X, 0, 0, g); add(cy(r * 0.93, r * 0.86, 0.9, 28), M.plastic(0xc98a86, 0.85), 0, 0.42, 0, 0, 0, 0, g);
    const tx = label(512, 40, (c) => { c.fillStyle = 'rgba(226,206,150,.95)'; c.font = '600 32px "Barlow Condensed",sans-serif'; c.fillText('JUMBO  HB 2    GRIP ME', 10, 31); }); const pl = add(new THREE.PlaneGeometry(6, 0.42), tx, 0, len * 0.5, 0, 0, 0, 0, g); pl.position.set(0, len * 0.5, r * 0.874); pl.rotation.z = X;
    W.cols.push(capC(a, b, r, { mat: 'pencil', bridge: true })); return g;
  };
  const cN = M.lacquer(0x1b3580), cG = M.lacquer(0x1f7a49), cW = M.lacquer(0xd9d9d2), cK = M.lacquer(0x15161b);
  const bandM = new THREE.MeshPhysicalMaterial({ color: 0x2fae62, roughness: 0.55, sheen: 1, sheenColor: new THREE.Color(0x9fffc4), sheenRoughness: 0.5, emissive: 0x0c5a2c, emissiveIntensity: 0.5 });
  const spool = (x, y, z, c) => { add(cy(1.5, 1.5, 0.45), M.rawWood, x, y + 0.22, z); add(cy(1.5, 1.5, 0.45), M.rawWood, x, y + 3.2, z); add(cy(1.1, 1.1, 2.6), M.cloth(c), x, y + 1.7, z); for (let i = 0; i < 9; i++) add(new THREE.TorusGeometry(1.12, 0.13, 8, 36), M.cloth(c), x, y + 0.6 + i * 0.26, z, X); W.cols.push(cylC(x, y, z, 1.5, 3.42, { mat: 'wood' })); };
  const launcher = (x, y, z, tx, ty, tz, name) => {
    const d = V(tx - x, 0, tz - z).normalize(), s = V(-d.z, 0, d.x), sep = 3.7; const A = V(x, y + 1.1, z).addScaledVector(s, sep), B = V(x, y + 1.1, z).addScaledVector(s, -sep);
    spool(A.x, y, A.z, 0x1f3d86); spool(B.x, y, B.z, 0xd8d8d0);
    const arrow = label(256, 512, (c) => { c.strokeStyle = 'rgba(90,255,160,.85)'; c.lineWidth = 26; c.lineCap = 'round'; for (let i = 0; i < 3; i++) { c.beginPath(); c.moveTo(50, 200 + i * 120); c.lineTo(128, 120 + i * 120); c.lineTo(206, 200 + i * 120); c.stroke(); } }, { emissive: 0x2dff86, emissiveIntensity: 0.25 });
    const ar = add(new THREE.PlaneGeometry(2.6, 5.2), arrow, x + d.x * 5, y + 0.03, z + d.z * 5); ar.rotation.set(-X, 0, Math.atan2(-d.x, -d.z)); ar.castShadow = false;
    const band = add(new THREE.BufferGeometry(), bandM);
    const G = 45, apex = Math.max(ty - y, 0) + 7.5, vy = Math.sqrt(2 * G * apex), T = vy / G + Math.sqrt(2 * (apex - (ty - y)) / G);
    const L = { p: V(x, y, z), d, A, B, s, band, name, vel: V((tx - x) / T, vy, (tz - z) / T), T, sag: 0, vs: 0, target: 0, push: 0, last: -9,
      update(dt) { const k = 420; L.vs += (-(L.sag - L.target) * k - L.vs * 9) * dt; L.sag += L.vs * dt; if (Math.abs(L.sag - L.last) < 0.004) return; L.last = L.sag;
        const pts = [], w = 1.24; const mid = (o, c) => V(x, y + 1.1 + L.sag, z).addScaledVector(s, o * 0.55).addScaledVector(d, c * 0.5); // loop round both spools
        for (let i = 0; i <= 8; i++) { const a = -X + i / 8 * Math.PI; pts.push(A.clone().addScaledVector(d, -Math.sin(a) * -w).addScaledVector(s, Math.cos(a) * w)); }
        pts.push(mid(1, 1), mid(-1, 1)); for (let i = 0; i <= 8; i++) { const a = X - i / 8 * Math.PI; pts.push(B.clone().addScaledVector(d, Math.sin(a) * w).addScaledVector(s, -Math.cos(a) * w)); } pts.push(mid(-1, -1), mid(1, -1));
        L.band.geometry.dispose(); L.band.geometry = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts, true, 'centripetal'), 72, 0.2, 8, true); } };
    L.update(0.001); W.launchers.push(L); return L;
  };
  const puddle = (x, z, rad, sd, col = 0x4a1d0a, foam = 0xd8b48a) => {
    const rf = a => rad * (0.78 + 0.34 * noise(Math.cos(a) * 1.4 + 5 + sd, Math.sin(a) * 1.4 + 5 + sd, 64) + 0.1 * noise(Math.cos(a) * 4 + 9, Math.sin(a) * 4 + 9, 64));
    const N = 96, K = 18, pos = [], uv = [], idx = []; for (let j = 0; j <= K; j++) for (let i = 0; i <= N; i++) { const a = i / N * 6.28319, k = j / K, r = rf(a) * k, h = 0.02 + 0.16 * Math.sqrt(Math.max(0, 1 - Math.pow(k, 14))); const px = Math.cos(a) * r, pz = Math.sin(a) * r; pos.push(px, h, pz); uv.push(px / 9, pz / 9); if (j < K && i < N) { const q = j * (N + 1) + i; idx.push(q, q + 1, q + N + 1, q + 1, q + N + 2, q + N + 1); } }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx); g.computeVertexNormals();
    const m = new THREE.MeshPhysicalMaterial({ color: col, roughness: 0.05, transparent: true, opacity: 0.8, clearcoat: 1, clearcoatRoughness: 0.02, envMapIntensity: 2.2 }), U = { uT: { value: 0 }, uR: { value: Array.from({ length: 8 }, () => new THREE.Vector4(0, 0, -9, 0)) } };
    m.onBeforeCompile = s => { Object.assign(s.uniforms, U); s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vWp;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvWp=(modelMatrix*vec4(position,1.)).xyz;');
      s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vWp;uniform float uT;uniform vec4 uR[8];').replace('#include <normal_fragment_maps>', `vec2 g=vec2(cos(vWp.x*1.9+uT*1.3)+cos(vWp.z*2.7-uT),sin(vWp.z*2.2+uT*1.1)+cos(vWp.x*2.9+uT*.7))*.012;
        for(int i=0;i<8;i++){float a=uT-uR[i].z;vec2 d=vWp.xz-uR[i].xy;float l=length(d)+.001;float w=sin(l*5.-a*22.)*exp(-l*.55)*exp(-a*2.6)*(1.-smoothstep(a*7.-.4,a*7.+.6,l))*uR[i].w;g+=d/l*w*.5;}
        normal=normalize(normal+(viewMatrix*vec4(g.x,0.,g.y,0.)).xyz);`).replace('#include <clearcoat_normal_fragment_maps>', 'clearcoatNormal=normal;'); };
    const me = add(g, m, x, 0, z); me.castShadow = false;
    const bub = new THREE.InstancedMesh(new THREE.SphereGeometry(1, 12, 8, 0, 6.3, 0, X), new THREE.MeshPhysicalMaterial({ color: foam, transparent: true, opacity: 0.45, roughness: 0.05, clearcoat: 1 }), 150), mt = new THREE.Matrix4();
    for (let i = 0; i < 150; i++) { const a = Math.random() * 6.283, r = rf(a) * (i < 90 ? 0.9 + Math.random() * 0.07 : Math.sqrt(Math.random()) * 0.9), s = 0.06 + Math.random() ** 3 * 0.24; mt.makeScale(s, s, s).setPosition(x + Math.cos(a) * r, 0.14, z + Math.sin(a) * r); bub.setMatrixAt(i, mt); } R.add(bub);
    const P = { x, z, U, n: 0, inside: (px, pz) => { const dx = px - x, dz = pz - z, d = Math.hypot(dx, dz); return d < rad * 1.3 && d < rf(Math.atan2(dz, dx)); }, ripple: (px, pz, s, t) => { U.uR.value[P.n++ % 8].set(px, pz, t, s); } }; W.puddles.push(P); return P;
  };
  const rod = (a, b, r, m) => { const o = add(cy(r, r, a.distanceTo(b), 16), m); o.position.copy(a).lerp(b, 0.5); o.quaternion.setFromUnitVectors(UP, b.clone().sub(a).normalize()); return o; };
  const coneU = { uT: { value: 0 }, uK: { value: 1 } };
  const lampAt = (lampB, elbow, headP, aim) => {  add(cy(6.2, 6.6, 1.6, 72), M.plastic(0x16181f, 0.35), lampB.x, 0.8, lampB.z); W.cols.push(cylC(lampB.x, 0, lampB.z, 6.5, 1.6, { mat: 'metal' }));
  const rodX = (a, b, r, m) => { const o = add(cy(r, r, a.distanceTo(b), 16), m); o.position.copy(a).lerp(b, 0.5); o.quaternion.setFromUnitVectors(UP, b.clone().sub(a).normalize()); return o; };
  for (const s of [-0.7, 0.7]) { rod(V(lampB.x + s, 1.5, lampB.z), elbow.clone().add(V(s, 0, 0)), 0.28, M.steel); rod(elbow.clone().add(V(0, s, 0)), headP.clone().add(V(0, s, 0)), 0.28, M.steel); } add(new THREE.SphereGeometry(1.3, 32, 20), M.darkSteel, elbow.x, elbow.y, elbow.z); W.cols.push(capC(V(lampB.x, 1, lampB.z), elbow, 1, { mat: 'metal' }));
  const sh = new THREE.Group(); sh.position.copy(headP); sh.quaternion.setFromUnitVectors(V(0, -1, 0), aim.clone().sub(headP).normalize()); R.add(sh);
  const shM = M.enamel.clone(); shM.side = 2; const shade = add(new THREE.LatheGeometry([[1.4, 4.5], [2.2, 4.4], [3, 3], [5.4, 0], [7, -4.4], [7.1, -4.7], [6.9, -4.5], [5.2, 0], [2.8, 2.8], [1.4, 4]].map(p => new THREE.Vector2(...p)), 64), shM, 0, 0, 0, 0, 0, 0, sh); shade.castShadow = false;
  const bulbM = new THREE.MeshStandardMaterial({ color: 0xfff0d8, emissive: 0xffd9a0, emissiveIntensity: 9 }); add(new THREE.SphereGeometry(2.1, 32, 20), bulbM, 0, -1.6, 0, 0, 0, 0, sh).castShadow = false;
  const lamp = W.lamp = new THREE.SpotLight(0xffe0b8, 11500, 210, 1.05, 0.7, 2); lamp.position.copy(headP); lamp.target.position.copy(aim); lamp.castShadow = true; lamp.shadow.mapSize.set(2048, 2048); lamp.shadow.camera.near = 6; lamp.shadow.camera.far = 150; lamp.shadow.bias = -0.0006; lamp.shadow.normalBias = 0.06; lamp.shadow.radius = 5; R.add(lamp, lamp.target);
  if (o.day) { lamp.intensity = 3200; coneU.uK.value = 0.15; bulbM.emissiveIntensity = 4; } const bounce = new THREE.PointLight(0xffc48c, o.day ? 160 : 520, 130, 1.6); bounce.position.set(aim.x, 9, aim.z); R.add(bounce); W.bounce = bounce;
  // volumetric cone
  const coneL = 46, cone = new THREE.Mesh(new THREE.CylinderGeometry(6.6, 6.6 + coneL * 0.82, coneL, 64, 1, true).translate(0, -coneL / 2 - 4, 0), new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: 2, blending: THREE.AdditiveBlending, uniforms: coneU, vertexShader: 'varying vec3 n,v,p;varying float h;void main(){vec4 m=modelViewMatrix*vec4(position,1.);n=normalMatrix*normal;v=-m.xyz;p=(modelMatrix*vec4(position,1.)).xyz;h=uv.y;gl_Position=projectionMatrix*m;}', fragmentShader: 'varying vec3 n,v,p;varying float h;uniform float uT,uK;void main(){float f=abs(dot(n,v))/max(length(n)*length(v),1e-4);float d=.8+.2*sin(p.x*.4+uT*.2+sin(p.y*.3-uT*.15)*2.);float a=pow(clamp(f,0.,1.),2.2)*pow(clamp(h,0.,1.),1.7)*d*.16*uK*smoothstep(4.,14.,length(v));gl_FragColor=vec4(vec3(1.,.82,.58)*a,a);}' })); sh.add(cone); };
  const pad = (x, y, z, h, c, ry) => { solid(x, y, z, 7.6, h, 7.6, M.plastic(c, 0.9), { ry, r: 0.06, mat: 'paper' }); };
  const carAt = (x0, x1, z) => { const car = W.car = { x0, x1, z, g: new THREE.Group(), x: 0, dir: 1, turn: 0, vel: V(), col: boxC(0, 1.75, z, 7.4, 2.5, 3.9, null, { mat: 'metal', car: true }) }; R.add(car.g); W.cols.push(car.col); {
    const P = M.lacquer(0xe2e2da), g = car.g; add(rbox(7.4, 1.2, 3.8, 0.45, 9, 5), P, 0, 1.3, 0, 0, 0, 0, g); add(rbox(3.8, 1.2, 3.2, 0.5, 9, 5), M.plastic(0x0d1118, 0.08), -0.4, 2.35, 0, 0, 0, 0, g); add(rbox(2.9, 0.22, 2.9, 0.1, 9), P, -0.4, 2.92, 0, 0, 0, 0, g); for (const z of [-0.7, 0.7]) add(rbox(7.42, 0.06, 0.45, 0.02, 9), M.lacquer(0x1b3580), 0, 1.92, z, 0, 0, 0, g);
    add(rbox(0.5, 0.5, 3.6, 0.15, 9), M.steel, 3.6, 0.85, 0, 0, 0, 0, g); add(rbox(0.5, 0.5, 3.6, 0.15, 9), M.steel, -3.6, 0.85, 0, 0, 0, 0, g); car.w = []; for (const x of [-2.3, 2.3]) for (const z of [-1.75, 1.75]) { const w = new THREE.Group(); w.position.set(x, 0.85, z); g.add(w); add(cy(0.85, 0.85, 0.6, 32), M.rubber, 0, 0, 0, X, 0, 0, w); add(cy(0.5, 0.5, 0.66, 20), M.chrome, 0, 0, 0, X, 0, 0, w); for (let i = 0; i < 5; i++) add(new THREE.BoxGeometry(0.12, 0.44, 0.7), M.darkSteel, Math.cos(i * 1.257) * 0.24, Math.sin(i * 1.257) * 0.24, 0, 0, 0, i * 1.257 - X, w); car.w.push(w); }
    for (const z of [-1.25, 1.25]) { add(new THREE.SphereGeometry(0.34, 20, 14), new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: 0xfff2d0, emissiveIntensity: 6 }), 3.6, 1.45, z, 0, 0, 0, g).scale.x = 0.4; add(new THREE.SphereGeometry(0.26, 16, 12), new THREE.MeshStandardMaterial({ color: 0x400000, emissive: 0xff2010, emissiveIntensity: 3 }), -3.65, 1.45, z, 0, 0, 0, g).scale.x = 0.4; }
    const key = car.key = new THREE.Group(); key.position.set(-1.8, 3.2, 0); g.add(key); add(cy(0.12, 0.12, 0.9, 12), M.brass, 0, 0, 0, 0, 0, 0, key); for (const s of [-1, 1]) add(new THREE.TorusGeometry(0.32, 0.09, 8, 20), M.brass, s * 0.34, 0.65, 0, 0, 0, 0, key);
    const hl = new THREE.SpotLight(0xfff0cc, 90, 30, 0.5, 0.8, 1.5); hl.position.set(3.8, 1.5, 0); hl.target.position.set(12, 0, 0); g.add(hl, hl.target); } };
  const marble = (x, z, c) => { const m = add(new THREE.SphereGeometry(0.85, 40, 28), new THREE.MeshPhysicalMaterial({ color: c, roughness: 0.04, clearcoat: 1, transparent: true, opacity: 0.86, envMapIntensity: 2 }), x, 0.85, z); add(new THREE.TorusKnotGeometry(0.3, 0.09, 60, 8, 1, 2), M.plastic(0xffffff, 0.4), 0, 0, 0, 0, 0, 0, m); W.marbles.push({ m, p: m.position, v: V(), home: m.position.clone(), alive: true, r: 0.85 }); };
  // ---------- the room
  add(new THREE.PlaneGeometry(380, 260), wallM, 40, 50, -40).castShadow = false; { const wg = R.children[R.children.length - 1].geometry.attributes.uv; for (let i = 0; i < wg.count; i++) wg.setXY(i, wg.getX(i) * 6, wg.getY(i) * 4); }
  for (const [x, z, ry, w] of [[-150, 100, X, 300], [235, 100, -X, 300], [40, 262, Math.PI, 400]]) { const g = new THREE.PlaneGeometry(w, 260), u = g.attributes.uv; for (let i = 0; i < u.count; i++) u.setXY(i, u.getX(i) * w / 60, u.getY(i) * 4.3); add(g, wallM, x, 50, z, 0, ry).castShadow = false; }
  add(new THREE.PlaneGeometry(400, 320), Object.assign(M.oak.clone(), { color: new THREE.Color(o.floor ?? 0x8a7868) }), 40, -74, 110, -X).castShadow = false; { const uv = R.children[R.children.length - 1].geometry.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * 5, uv.getY(i) * 5); }
  { const g = new THREE.PlaneGeometry(400, 320), u = g.attributes.uv; for (let i = 0; i < u.count; i++) u.setXY(i, u.getX(i) * 6, u.getY(i) * 5); add(g, Object.assign(M.plaster.clone(), { color: new THREE.Color(0xa9b7d2) }), 40, 178, 110, X).castShadow = false; } // ceiling
  for (const [x, z, w, d] of [[40, -38, 380, 5], [40, 260, 380, 5], [-148, 110, 5, 300], [233, 110, 5, 300]]) add(rbox(w, 6, d, 1), M.plastic(0xc9cfdb, 0.6), x, 175, z).castShadow = false;
  add(cy(5, 5, 2, 32), M.plastic(0xe4e8ef, 0.5), 40, 177, 110); add(cy(0.4, 0.4, 26, 10), M.rubber, 40, 164, 110); { const s = add(new THREE.CylinderGeometry(13, 21, 22, 56, 1, true), Object.assign(M.cloth(0xdfe4ee).clone(), { side: 2 }), 40, 142, 110); s.castShadow = false; }
  add(rbox(380, 10, 2, 0.4), M.plastic(0xc9cfdb, 0.6), 40, -69, -39); add(rbox(150, 1.6, 90, 0.7, 20), M.cloth(o.rug ?? 0x1f3566), 30, -73, 75);
  // window: sky, frame, curtains
  const wx = o.win ?? 105;

  const sky = W.sky = { uT: { value: 0 }, uD: { value: 0 }, uK: { value: o.day ? 1 : 0 } }; add(new THREE.PlaneGeometry(74, 96), new THREE.ShaderMaterial({ uniforms: sky, vertexShader: 'varying vec2 u;void main(){u=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: `varying vec2 u;uniform float uT,uD,uK;float h(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5);}float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+1.),f.x),f.y);}float fb(vec2 p){float s=0.,a=.5;for(int i=0;i<5;i++){s+=a*n(p);p*=2.03;a*=.5;}return s;}
    void main(){float y=u.y;vec3 nt=mix(vec3(.03,.055,.14),vec3(.008,.015,.05),y);vec3 dw=mix(vec3(1.5,.62,.3),vec3(.16,.3,.66),smoothstep(.0,.75,y));vec3 c=mix(nt,dw,uD*uD);float st=step(.9975,h(floor(u*vec2(150.,195.))))*(1.-uD);c+=st*1.2;
    vec2 q=u*vec2(3.,5.)+vec2(uT*.012,0.);float d=0.;vec3 cc=vec3(0.);for(int i=0;i<6;i++){float z=float(i)*.12;float a=smoothstep(.48,.8,fb(q*(1.+z)+z*7.));float lit=clamp(a-smoothstep(.48,.8,fb(q*(1.+z)+z*7.+vec2(.12,.16))),0.,1.);cc+=(1.-d)*a*.3*(mix(vec3(.05,.07,.14),vec3(1.1,.62,.5),uD*uD)+lit*mix(vec3(.3,.38,.6),vec3(1.8,1.,.6),uD));d+=(1.-d)*a*.3;}c=c*(1.-d)+cc;
    float m=length((u-vec2(.68,.78))*vec2(.77,1.));c+=((1.-smoothstep(.049,.052,m))*vec3(2.4,2.5,2.7)*(.8+.2*n(u*60.))+exp(-m*9.)*.16*vec3(.5,.6,1.))*(1.-uD*.92);
    float bx=u.x*6.3,bi=floor(bx),bf=fract(bx),bh=h(vec2(bi,3.));float rf=.07+.085*bh+(bh>.45?.045*(1.-abs(bf-.5)*2.):0.)+(abs(bf-.24)<.035?.075:0.);if(y<rf){c=mix(vec3(.006,.009,.02),vec3(.05,.045,.07),uD);vec2 wc=vec2(bf*5.,y*46.),wf=fract(wc);float w=step(.88,h(floor(wc)+bi*17.))*step(.3,wf.x)*step(wf.x,.75)*step(.25,wf.y)*step(wf.y,.8);c+=w*vec3(1.,.66,.3)*step(y,.055+.085*bh)*(1.-uD*.7);}vec3 dy=mix(vec3(1.05,1.2,1.4),vec3(.32,.62,1.35),smoothstep(0.,.9,y));dy=mix(dy,vec3(1.75),d*.9);if(y<rf)dy=mix(vec3(.42,.36,.34),vec3(.3,.36,.42),h(vec2(bi,9.)));c=mix(c,dy,uK);gl_FragColor=vec4(c,1.);}` }), wx, 63, -39.2).castShadow = false;
  const fr = M.plastic(0xdfe4ec, 0.45); for (const x of [wx - 38, wx, wx + 38]) add(rbox(3, 100, 3, 0.5), fr, x, 63, -38); for (const y of [13.5, 70, 112]) add(rbox(79, 3, 3, 0.5), fr, wx, y, -38); add(rbox(86, 2, 9, 0.5), fr, wx, 12, -36);
  for (const s of [-1, 1]) { const g = new THREE.PlaneGeometry(26, 176, 80, 6), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i); p.setZ(i, Math.sin(x * 1.5) * 1.9 + Math.sin(x * 0.6 + p.getY(i) * 0.02) * 1.6); } g.computeVertexNormals(); const u = g.attributes.uv; for (let i = 0; i < u.count; i++) u.setXY(i, u.getX(i) * 3, u.getY(i) * 20); const c = add(g, Object.assign(M.cloth(o.curtain ?? 0x22386e).clone(), { side: 2 }), wx + s * 50, 34, -34); c.castShadow = false; }
  rod(V(wx - 65, 123, -34), V(wx + 65, 123, -34), 1.1, M.darkSteel);
  const moon = W.moon = new THREE.DirectionalLight(0x9db9ff, 1.5); moon.castShadow = true; moon.shadow.mapSize.set(2048, 2048); const mc = moon.shadow.camera; mc.left = mc.bottom = -46; mc.right = mc.top = 46; mc.near = 1; mc.far = 260; moon.shadow.bias = -0.0008; moon.shadow.normalBias = 0.08; moon.shadow.radius = 4; R.add(moon, moon.target);
  const fill = new THREE.PointLight(0x9db6ff, 1500, 150, 1.75); fill.position.set(-2, 62, 6); R.add(fill);
  const upper = new THREE.PointLight(0xa9bfff, 520, 420, 1.15); upper.position.set(20, 96, 84); R.add(upper); // moonlight bounced around the upper room
  const hemi = W.hemi = new THREE.HemisphereLight(0x5674b8, 0x5c4a3c, 1.5); R.add(hemi);
  const room = W.room = new THREE.PointLight(0xffe2b8, 0, 700, 1.1); room.position.set(60, 150, 130); R.add(room);
  const dn = 420, da = new Float32Array(dn * 4); for (let i = 0; i < dn; i++) da.set([-70 + Math.random() * 180, Math.random() * 50, -36 + Math.random() * 76, Math.random()], i * 4); const dgeo = new THREE.BufferGeometry(); dgeo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(dn * 3), 3)); dgeo.setAttribute('a', new THREE.BufferAttribute(da, 4)); dgeo.boundingSphere = new THREE.Sphere(V(), 1e4);
  const dustU = W.dust = { uT: { value: 0 }, uP: { value: 1 } }; R.add(new THREE.Points(dgeo, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: dustU, vertexShader: 'attribute vec4 a;uniform float uT,uP;varying float k;void main(){vec3 p=a.xyz+vec3(sin(uT*.13+a.w*40.)*3.,mod(uT*.25*(a.w-.3)+a.w*50.,50.)-a.y,cos(uT*.1+a.w*70.)*3.);p.y=mod(a.y+uT*.35*(a.w-.35),50.);vec4 m=modelViewMatrix*vec4(p,1.);float l=length((p-vec3(-24.,8.,2.))*vec3(1.,.55,1.));k=(.12+exp(-l*l*.0022)*.9)*(.5+.5*sin(uT*1.3+a.w*90.));gl_PointSize=uP*(2.2+a.w*3.)*20./max(6.,-m.z);gl_Position=projectionMatrix*m;}', fragmentShader: 'varying float k;void main(){float d=length(gl_PointCoord-.5);gl_FragColor=vec4(vec3(1.,.86,.66),1.)*(1.-smoothstep(0.,.5,d))*k*.5;}' })));
  const coin = (x, y, z, r = 1.16, m = M.brass) => { add(cy(r, r, 0.22, 48), m, x, y + 0.11, z); add(new THREE.TorusGeometry(r * 0.92, 0.05, 8, 48), m, x, y + 0.22, z, X); };
  const cylS = (x, y, z, r, h, mat, mt = 'metal') => { const m = add(cy(r, r, h, 56), mat, x, y + h / 2, z); W.cols.push(cylC(x, y, z, r, h, { mat: mt })); return m; };
  const lathe = (pts, mat, x, y, z, seg = 56) => add(new THREE.LatheGeometry(pts.map(p => new THREE.Vector2(...p)), seg), mat, x, y, z);
  const text = (w, h, bg, fg, lines, x, y, z, ry = 0, rx = 0, rz = 0, px = 512) => { const ph = Math.round(px * h / w), mt = label(px, ph, (c) => { if (bg) { c.fillStyle = bg; c.fillRect(0, 0, px, ph); } c.fillStyle = fg; lines.forEach(([s, size, ty, tx = 0.07, wt = 700]) => { c.font = `${wt} ${size * ph}px "Barlow Condensed",sans-serif`; c.fillText(s, tx * px, ty * ph, px * (0.97 - tx)); }); }, { roughness: 0.7 }); const m = add(new THREE.PlaneGeometry(w, h), mt, x, y, z, rx, ry, rz); m.castShadow = false; return m; };
  const table = (x0, x1, z0, z1, mat, legs = true) => { const w = x1 - x0, d = z1 - z0, cx = (x0 + x1) / 2, cz = (z0 + z1) / 2; (W.tables ||= []).push([x0, x1, z0, z1]); solid(cx, -3.5, cz, w, 3.5, d, mat, { r: 0.6, uv: 60, seg: 5 }); if (legs) { add(rbox(w - 5, 8, d - 5, 0.4, 60), mat, cx, -7.5, cz); for (const x of [x0 + 4, x1 - 4]) for (const z of [z0 + 4, z1 - 4]) add(rbox(4, 70, 4, 0.5, 60), mat, x, -39, z); } else add(rbox(w - 3, 69, d - 3, 0.6, 60), mat, cx, -38.5, cz); };
  W.dyn = new Set(); W.ups = [];
  W.finish = () => { mergeStatic(R, new Set([...W.dyn, ...(W.car ? [W.car.g] : []), ...W.launchers.map(l => l.band), ...W.marbles.map(m => m.m)])); if (W.car) mergeRigid(W.car.g); for (const d of W.dyn) mergeRigid(d); };
  const tmp = V();
  W.step = (dt, player, ev) => { const car = W.car; if (car) {
    if (car.turn > 0) { car.turn -= dt; const k = 1 - Math.max(0, car.turn) / 0.9; car.yaw = (car.dir > 0 ? Math.PI : 0) + Math.PI * (k * k * (3 - 2 * k)); car.vel.set(0, 0, 0); } else { car.x += car.dir * 10 * dt; car.vel.set(car.dir * 10, 0, 0); car.yaw = car.dir > 0 ? 0 : Math.PI; if (car.x > car.x1 || car.x < car.x0) { car.x = Math.max(car.x0, Math.min(car.x1, car.x)); car.dir *= -1; car.turn = 0.9; ev('carturn'); } }
    car.g.position.set(car.x, 0, car.z); car.g.rotation.y = -car.yaw; car.col.c.set(car.x, 1.75, car.z); car.col.q.setFromAxisAngle(UP, -car.yaw); car.col.iq.copy(car.col.q).invert(); for (const w of car.w) w.rotation.z -= car.turn > 0 ? 0.03 : 10 * dt / 0.85; }
    for (const b of W.marbles) { if (!b.alive) continue;
      const dx = b.p.x - player.pos.x, dz = b.p.z - player.pos.z, dd = Math.hypot(dx, dz); if (dd < b.r + 0.55 && Math.abs(player.pos.y + 0.6 - b.p.y) < 1.4 && dd > 0.01) { const nx = dx / dd, nz = dz / dd, rel = (player.vel.x - b.v.x) * nx + (player.vel.z - b.v.z) * nz; b.p.x += nx * (b.r + 0.55 - dd); b.p.z += nz * (b.r + 0.55 - dd); if (rel > 0) { b.v.x += nx * rel * 1.3; b.v.z += nz * rel * 1.3; if (rel > 4) ev('clink', rel); } }
      if (b.v.lengthSq() < 0.002 && b.rest) continue; b.v.y -= 45 * dt; b.v.multiplyScalar(1 - 0.35 * dt); b.p.addScaledVector(b.v, dt); b.rest = false;
      for (const c of W.cols) if (near(c, b.p, b.r)) { sdf(c, b.p); if (hit.d < b.r) { b.p.addScaledVector(hit.n, b.r - hit.d); const vn = b.v.dot(hit.n); if (vn < 0) { b.v.addScaledVector(hit.n, -vn * (vn < -3 ? 1.45 : 1)); if (vn < -6) ev('clink', -vn); } if (hit.n.y > 0.9) b.rest = true; } }
      tmp.set(b.v.z, 0, -b.v.x); const w = tmp.length() / b.r * dt; if (w > 1e-5) b.m.rotateOnWorldAxis(tmp.normalize(), w);
      if (b.p.y < -60) { b.alive = false; b.m.visible = false; ev('marblelost'); } }
    for (const L of W.launchers) L.update(dt);
  };
  W.frame = (dt, t, dawn, focus) => {
    sky.uT.value = t; sky.uD.value = dawn; dustU.uT.value = coneU.uT.value = t; for (const p of W.puddles) p.U.uT.value = t; if (W.car) W.car.key.rotation.y = t * 5; W.stirs = Math.max(0, W.stirs - dt * 0.5); if (o.day) { moon.color.set(o.sun ?? 0xfff0d6); moon.intensity = 3.3; hemi.intensity = 1.55; hemi.color.setRGB(0.62, 0.72, 0.95); const ty = Math.round(focus.y / 6) * 6; moon.target.position.set(Math.round(focus.x / 4) * 4, ty, Math.round(focus.z / 4) * 4); moon.position.copy(moon.target.position).add(tmp.set(74, 84, -58)); return; }
    const d2 = dawn * dawn; moon.color.setRGB(0.62 + d2 * 0.38, 0.73 + d2 * 0.02, 1 - d2 * 0.5); moon.intensity = 2.4 + d2 * 3.2; hemi.intensity = 1.5 + d2 * 1.1; hemi.color.setRGB(0.34 + d2 * 0.4, 0.45 + d2 * 0.2, 0.72); if (W.dark) { moon.intensity *= 0.8; hemi.intensity *= W.dark; fill.intensity = 1500 * W.dark; upper.intensity = 520 * W.dark; }
    const ty = Math.round(focus.y / 6) * 6; moon.target.position.set(Math.round(focus.x / 4) * 4, ty, Math.round(focus.z / 4) * 4); moon.position.copy(moon.target.position).add(tmp.set(74, 78 - d2 * 22, -62));
  };
  if (o.day) { fill.intensity = 420; upper.intensity = 620; W.day = 1; upper.color.set(0xe4ecff); scene.fog.color.set(0x54637c); } else scene.fog.color.set(0x0a1122);
  const K = W.K = { W, R, add, rbox, cy, solid, shelf, book, upright, pencil, launcher, puddle, rod, lampAt, pad, carAt, marble, coin, cylS, lathe, text, table, cN, cG, cW, cK, moon, hemi, room, fill, upper, wallM }; return K;
}
