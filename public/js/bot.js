// The repair bot: modelled from real mechanical parts, animated with planted-foot IK so its feet never slide.
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { label } from './tex.js';
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
const damp = (a, b, k, dt) => a + (b - a) * (1 - Math.exp(-k * dt));
const UPP = 0.5, LOW = 0.54, HIP = 0.27, DOWN = V(0, -1, 0);

export class Bot {
  constructor(M0, tint) {
    const M = tint ? { ...M0, botNavy: Object.assign(M0.botWhite.clone(), { color: new THREE.Color(tint) }) } : M0;
    this.root = new THREE.Group(); this.body = new THREE.Group(); this.root.add(this.body);
    this.yaw = Math.PI; this.t = 0; this.phase = 0; this.land = 0; this.blink = 2; this.lid = 0; this.lean = V(); this.look = { y: 0, p: 0, ty: 0, tp: 0, n: 1 };
    this.air = 0; this.crouch = 0; this.work = 0; this.scan = 0; this.stepCb = null;
    const add = (p, g, m, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0) => { const o = new THREE.Mesh(g, m); o.position.set(x, y, z); o.rotation.set(rx, ry, rz); o.castShadow = o.receiveShadow = true; p.add(o); return o; };
    const rb = (w, h, d, r = 0.05, s = 4) => new RoundedBoxGeometry(w, h, d, s, r);
    const cy = (r1, r2, h, n = 24) => new THREE.CylinderGeometry(r1, r2, h, n);
    const screw = (p, x, y, z, rx = Math.PI / 2, rz = 0) => { add(p, cy(0.022, 0.025, 0.02, 12), M.steel, x, y, z, rx, 0, rz); };
    const X = Math.PI / 2;

    // --- pelvis and torso
    const pel = this.pelvis = new THREE.Group(); pel.position.y = 0.95; this.body.add(pel);
    add(pel, rb(0.46, 0.16, 0.3, 0.05), M.darkSteel);
    add(pel, cy(0.1, 0.1, 0.66), M.steel, 0, -0.02, 0, 0, 0, X);
    const tor = this.torso = new THREE.Group(); tor.position.y = 0.1; pel.add(tor);
    add(tor, cy(0.13, 0.15, 0.12), M.rubber, 0, 0.02, 0);
    for (let i = 0; i < 3; i++) add(tor, new THREE.TorusGeometry(0.135, 0.018, 8, 24), M.rubber, 0, -0.02 + i * 0.035, 0, X);
    add(tor, rb(0.74, 0.56, 0.5, 0.09, 6), M.botWhite, 0, 0.36, 0);
    add(tor, rb(0.5, 0.3, 0.04, 0.02), M.botNavy, 0.04, 0.36, 0.25);          // chest hatch
    add(tor, rb(0.78, 0.07, 0.54, 0.03), M.darkSteel, 0, 0.12, 0);            // lower band
    add(tor, rb(0.6, 0.05, 0.42, 0.02), M.darkSteel, 0, 0.65, 0);             // collar plate
    for (const [x, y] of [[-0.17, 0.25], [0.25, 0.25], [-0.17, 0.47], [0.25, 0.47]]) screw(tor, x, y, 0.275);
    const st = label(256, 128, (g, w, h) => { g.fillStyle = 'rgba(238,238,230,.88)'; g.font = '700 74px "Barlow Condensed",sans-serif'; g.textAlign = 'center'; g.fillText('RX-07', w / 2, 80); g.globalCompositeOperation = 'destination-out'; for (let i = 0; i < 90; i++) g.fillRect(Math.random() * w, Math.random() * h, 1 + Math.random() * 7, 1.5); }, { roughness: 0.7 });
    add(tor, new THREE.PlaneGeometry(0.3, 0.15), st, 0.04, 0.4, 0.274);
    this.leds = [];
    for (let i = 0; i < 4; i++) this.leds.push(add(tor, rb(0.05, 0.03, 0.02, 0.008, 2), M.led.clone(), -0.07 + i * 0.075, 0.285, 0.275));
    // hazard strip on one side only
    const hz = label(256, 64, (g, w, h) => { g.fillStyle = '#d9dbd6'; g.fillRect(0, 0, w, h); g.fillStyle = '#17223f'; for (let i = -1; i < 8; i++) { g.beginPath(); g.moveTo(i * 40, h); g.lineTo(i * 40 + 20, h); g.lineTo(i * 40 + 52, 0); g.lineTo(i * 40 + 32, 0); g.fill(); } g.globalCompositeOperation = 'destination-out'; for (let i = 0; i < 60; i++) g.fillRect(Math.random() * w, Math.random() * h, 5, 2); });
    add(tor, new THREE.PlaneGeometry(0.3, 0.075), hz, 0.373, 0.36, 0, 0, X);
    // backpack: battery cell and parts satchel
    add(tor, rb(0.5, 0.44, 0.2, 0.05), M.botNavy, 0, 0.38, -0.33);
    add(tor, cy(0.09, 0.09, 0.4), M.brass, 0.15, 0.4, -0.46); add(tor, cy(0.05, 0.05, 0.44), M.steel, 0.15, 0.4, -0.46);
    add(tor, rb(0.24, 0.3, 0.16, 0.05), M.cloth(0x6b6048), -0.12, 0.34, -0.48); add(tor, rb(0.26, 0.1, 0.18, 0.04), M.cloth(0x5c523d), -0.12, 0.47, -0.48);
    add(tor, rb(0.05, 0.05, 0.02, 0.008, 2), M.brass, -0.12, 0.42, -0.575);
    this.packLed = add(tor, cy(0.025, 0.025, 0.02, 12), M.led, 0.15, 0.625, -0.46);
    // spanner on the left hip
    const sp = new THREE.Group(); sp.position.set(-0.41, 0.16, -0.04); sp.rotation.z = 0.12; tor.add(sp);
    add(sp, rb(0.03, 0.4, 0.07, 0.012), M.steel, 0, -0.06); add(sp, new THREE.TorusGeometry(0.055, 0.022, 8, 20, 5), M.steel, 0, 0.17, 0, 0, X, 0.6); add(sp, new THREE.TorusGeometry(0.05, 0.018, 8, 20), M.steel, 0, -0.29, 0, 0, X);
    add(sp, rb(0.06, 0.09, 0.13, 0.015), M.cloth(0x4a3d2c), 0.01, 0.0);

    // --- head: one main lens, one small range sensor, bent aerial
    const nk = this.neck = new THREE.Group(); nk.position.y = 0.67; tor.add(nk);
    add(nk, cy(0.09, 0.11, 0.12), M.darkSteel, 0, 0.04, 0); add(nk, new THREE.TorusGeometry(0.1, 0.02, 8, 24), M.rubber, 0, 0.05, 0, X);
    const hd = this.head = new THREE.Group(); hd.position.y = 0.1; nk.add(hd);
    add(hd, rb(0.66, 0.42, 0.46, 0.12, 6), M.botWhite, 0, 0.2, 0);
    add(hd, rb(0.6, 0.32, 0.08, 0.04), M.darkSteel, 0, 0.2, 0.215);
    add(hd, rb(0.5, 0.05, 0.4, 0.02), M.botNavy, 0, 0.415, -0.02);
    const eye = this.eye = new THREE.Group(); eye.position.set(-0.07, 0.21, 0.26); hd.add(eye);
    add(eye, cy(0.165, 0.175, 0.14, 40), M.steel, 0, 0, -0.025, X); add(eye, new THREE.TorusGeometry(0.15, 0.02, 10, 40), M.rubber, 0, 0, 0.09);
    for (let i = 0; i < 18; i++) { const a = i / 18 * 6.283; add(eye, rb(0.02, 0.016, 0.07, 0.004, 1), M.darkSteel, Math.cos(a) * 0.172, Math.sin(a) * 0.172, 0.03, 0, 0, a); }
    add(eye, cy(0.13, 0.13, 0.02, 40), new THREE.MeshStandardMaterial({ color: 0x03070c, roughness: 0.3 }), 0, 0, 0.055, X);
    this.irisM = new THREE.MeshStandardMaterial({ color: 0x052012, emissive: 0x35ff86, emissiveIntensity: 2.2, roughness: 0.4 });
    this.iris = add(eye, new THREE.RingGeometry(0.045, 0.092, 40), this.irisM, 0, 0, 0.07);
    add(eye, new THREE.SphereGeometry(0.15, 32, 16, 0, 6.3, 0, 1.05), new THREE.MeshPhysicalMaterial({ color: 0x1a2a3a, roughness: 0.02, transparent: true, opacity: 0.28, clearcoat: 1, clearcoatRoughness: 0.02, envMapIntensity: 2.5 }), 0, 0, 0.0, X).castShadow = false;
    this.lids = [1, -1].map(s => { const l = add(eye, new THREE.CircleGeometry(0.142, 32, 0, Math.PI), M.darkSteel.clone(), 0, 0, 0.082); l.material.side = 2; l.userData.s = s; if (s < 0) l.rotation.z = Math.PI; return l; });
    add(hd, cy(0.05, 0.055, 0.07, 24), M.steel, 0.19, 0.27, 0.27, X); add(hd, new THREE.SphereGeometry(0.036, 16, 12), new THREE.MeshPhysicalMaterial({ color: 0x120a18, roughness: 0.05, clearcoat: 1 }), 0.19, 0.27, 0.3);
    for (let i = 0; i < 3; i++) add(hd, rb(0.1, 0.014, 0.02, 0.005, 1), M.rubber, 0.19, 0.12 + i * 0.03, 0.256);
    for (const s of [-1, 1]) { add(hd, cy(0.1, 0.1, 0.06, 28), M.darkSteel, s * 0.345, 0.2, -0.02, 0, 0, X); add(hd, cy(0.055, 0.055, 0.08, 20), M.steel, s * 0.35, 0.2, -0.02, 0, 0, X); }
    const an = this.ant = new THREE.Group(); an.position.set(0.24, 0.41, -0.12); hd.add(an);
    add(an, cy(0.03, 0.04, 0.05, 14), M.steel);
    add(an, new THREE.TubeGeometry(new THREE.CatmullRomCurve3([V(), V(0.01, 0.14, -0.01), V(0.05, 0.24, -0.03), V(0.04, 0.36, -0.08)]), 20, 0.011, 8), M.steel);
    this.antLed = add(an, new THREE.SphereGeometry(0.032, 16, 12), M.led.clone(), 0.04, 0.37, -0.08);
    this.lamp = new THREE.SpotLight(0xd8ffe8, 60, 26, 0.55, 0.7, 1.6); this.lamp.position.set(-0.07, 0.24, 0.4); this.lamp.target.position.set(-0.07, -0.9, 5); hd.add(this.lamp, this.lamp.target);

    // --- arms
    const arm = (s) => {
      const sh = new THREE.Group(); sh.position.set(s * 0.44, 0.52, 0); tor.add(sh);
      add(sh, new THREE.SphereGeometry(0.105, 24, 16), M.steel); add(sh, rb(0.2, 0.17, 0.26, 0.06), s > 0 ? M.botNavy : M.botWhite, s * 0.06, 0.05, 0);
      const up = new THREE.Group(); up.position.x = s * 0.07; sh.add(up);
      add(up, cy(0.05, 0.045, 0.32), M.darkSteel, 0, -0.18); add(up, rb(0.1, 0.17, 0.12, 0.03), M.botWhite, 0, -0.16);
      add(up, cy(0.018, 0.018, 0.3, 10), M.steel, 0, -0.18, -0.075);
      const fo = new THREE.Group(); fo.position.y = -0.36; up.add(fo);
      add(fo, cy(0.062, 0.062, 0.12), M.steel, 0, 0, 0, 0, 0, X);
      add(fo, rb(0.115, 0.23, 0.13, 0.04), s > 0 ? M.botWhite : M.botNavy, 0, -0.15); add(fo, cy(0.04, 0.05, 0.06), M.darkSteel, 0, -0.29);
      const ha = new THREE.Group(); ha.position.y = -0.33; fo.add(ha);
      return { sh, up, fo, ha, s };
    };
    this.armL = arm(-1); this.armR = arm(1);
    // three-jaw gripper
    this.jaws = [0, 1, 2].map(i => { const g = new THREE.Group(); g.rotation.y = i * 2.094; this.armL.ha.add(g); const j = new THREE.Group(); j.position.z = 0.04; g.add(j); add(j, rb(0.035, 0.1, 0.03, 0.01, 2), M.steel, 0, -0.04, 0.015, -0.4); add(j, rb(0.03, 0.08, 0.026, 0.01, 2), M.rubber, 0, -0.115, 0.018, 0.35); return j; });
    add(this.armL.ha, cy(0.06, 0.06, 0.04), M.darkSteel);
    // screwdriver
    this.tool = new THREE.Group(); this.armR.ha.add(this.tool);
    add(this.tool, cy(0.055, 0.045, 0.08, 16), M.rubber, 0, -0.02); add(this.tool, cy(0.018, 0.018, 0.2, 10), M.steel, 0, -0.14); add(this.tool, rb(0.05, 0.05, 0.01, 0.004, 1), M.steel, 0, -0.245);

    // --- legs
    this.legs = [-1, 1].map((s, i) => {
      const L = { s, i, foot: V(), from: V(), plant: V(), swing: false, planted: false, up: new THREE.Group(), lo: new THREE.Group(), ft: new THREE.Group() };
      this.root.add(L.up, L.lo, L.ft);
      add(L.up, new THREE.SphereGeometry(0.09, 20, 14), M.steel); add(L.up, cy(0.05, 0.045, UPP, 16), M.darkSteel, 0, -UPP / 2); add(L.up, rb(0.15, 0.3, 0.17, 0.045), M.botWhite, 0, -UPP / 2, 0.01); add(L.up, cy(0.017, 0.017, 0.34, 8), M.steel, 0, -UPP / 2, -0.1);
      add(L.lo, cy(0.075, 0.075, 0.17, 20), M.steel, 0, 0, 0, 0, 0, X); add(L.lo, cy(0.042, 0.036, LOW, 16), M.darkSteel, 0, -LOW / 2); add(L.lo, rb(0.14, 0.31, 0.16, 0.045), i ? M.botNavy : M.botWhite, 0, -0.23, 0.02); add(L.lo, rb(0.15, 0.09, 0.05, 0.02), M.rubber, 0, -0.03, 0.09);
      add(L.ft, new THREE.SphereGeometry(0.06, 16, 12), M.steel, 0, 0.1); add(L.ft, rb(0.24, 0.09, 0.42, 0.035), M.botWhite, 0, 0.07, 0.05); add(L.ft, rb(0.27, 0.05, 0.46, 0.02), M.rubber, 0, 0.025, 0.05); add(L.ft, rb(0.25, 0.06, 0.1, 0.02), M.darkSteel, 0, 0.075, 0.23);
      return L;
    });
    this.vis = V(); this.prev = V();
  }
  snap(p) { this.vis.copy(p); for (const L of this.legs) { L.planted = false; L.swing = false; const c = Math.cos(this.yaw), n = Math.sin(this.yaw), f = L.i ? 0.1 : -0.06; L.foot.set(p.x + c * L.s * HIP + n * f, p.y, p.z - n * L.s * HIP + c * f); } }

  // s: {pos, vel, grounded, slip, work, charge, dead}
  update(dt, s) {
    this.t += dt; const t = this.t, sp = Math.hypot(s.vel.x, s.vel.z);
    // smooth step-ups, keep airborne motion exact
    this.vis.x = s.pos.x; this.vis.z = s.pos.z; this.vis.y = s.grounded ? damp(this.vis.y, s.pos.y, 28, dt) : s.pos.y;
    if (Math.abs(this.vis.y - s.pos.y) > 1) this.vis.y = s.pos.y;
    this.root.position.copy(this.vis); this.root.rotation.y = this.yaw;
    const cy = Math.cos(this.yaw), sy = Math.sin(this.yaw);
    const run = clamp(sp / 12, 0, 1.2), moving = sp > 0.8;
    this.air = damp(this.air, s.grounded ? 0 : 1, 14, dt);
    this.land = damp(this.land, 0, 9, dt); this.crouch = damp(this.crouch, s.charge || 0, 16, dt);
    this.work = damp(this.work, s.work ? 1 : 0, 8, dt); this.scan = Math.max(0, this.scan - dt * 0.7);
    // forward acceleration lean (weight)
    const fwd = s.vel.x * sy + s.vel.z * cy, side = s.vel.x * cy - s.vel.z * sy;
    const af = (fwd - (this.pf || 0)) / Math.max(dt, 0.001); this.pf = fwd;
    this.lean.x = damp(this.lean.x, clamp(run * 0.16 + af * 0.0035, -0.35, 0.4), 8, dt); this.lean.z = damp(this.lean.z, clamp(-side * 0.04 - (this.turn || 0) * 0.035, -0.3, 0.3), 8, dt);
    const breathe = Math.sin(t * 1.7) * 0.012, shift = Math.sin(t * 0.55) * 0.035 * (1 - Math.min(1, run * 3));

    const stepLen = 0.95 + run * 0.45, cad = moving ? clamp(sp / (stepLen * 2.2), 1.3, 5) : 0;
    const p0 = this.phase; this.phase += cad * dt;
    const bob = moving && s.grounded ? Math.abs(Math.sin(this.phase * 6.283)) * 0.06 - run * 0.09 : 0;
    const hipY = 0.95 + bob + breathe * 0.5 - this.land * 0.38 - this.crouch * 0.34 - this.work * 0.1 + this.air * 0.04;
    this.pelvis.position.set(shift, hipY, 0); this.pelvis.rotation.set(this.lean.x * 0.5, moving ? Math.sin(this.phase * 6.283) * 0.12 : 0, this.lean.z + shift * 0.8);
    this.torso.rotation.set(this.lean.x * 0.7 + this.land * 0.45 + this.crouch * 0.35 + this.work * 0.22, moving ? -Math.sin(this.phase * 6.283) * 0.2 : 0, -shift * 1.1); this.torso.scale.set(1, 1 + breathe, 1);

    // --- legs: stance foot is locked in world space, swing foot flies to a predicted plant
    const stance = 0.46;
    for (const L of this.legs) {
      const hx = this.vis.x + cy * L.s * HIP, hz = this.vis.z - sy * L.s * HIP;
      const home = V(hx + sy * (L.i ? 0.1 : -0.06), this.vis.y, hz + cy * (L.i ? 0.1 : -0.06)); // asymmetric idle stance
      let pitch = 0;
      if (this.air > 0.5 && !s.grounded || s.charge) {
        const k = s.charge ? 0 : clamp(s.vel.y / 20, -1, 1), f = L.i ? 0.32 : -0.28;
        const tgt = V(hx + sy * f * (0.6 + 0.4 * Math.abs(k)), this.vis.y + (s.charge ? 0 : 0.16 + 0.14 * k + (L.i ? 0.16 : 0)), hz + cy * f);
        if (!L.planted && !L.swing && L.foot.distanceTo(tgt) > 3) L.foot.copy(tgt);
        L.foot.x += s.vel.x * dt; L.foot.y += s.vel.y * dt; L.foot.z += s.vel.z * dt; L.foot.lerp(tgt, 1 - Math.exp(-18 * dt)); L.planted = false; L.swing = false; pitch = 0.3;
      } else if (s.slip && moving) { // scrabbling on soda
        const a = this.phase * 6.283 * 1.6 + L.i * Math.PI; const f = Math.cos(a) * 0.34;
        L.foot.set(hx + sy * f + cy * L.s * 0.08, this.vis.y + Math.max(0, Math.sin(a)) * 0.16, hz + cy * f - sy * L.s * 0.08); L.planted = false; pitch = -Math.sin(a) * 0.3;
        if (Math.floor(this.phase * 1.6 + L.i * 0.5) !== Math.floor(p0 * 1.6 + L.i * 0.5)) this.stepCb?.(L.foot, run);
      } else if (moving) {
        const ph = (this.phase + L.i * 0.5) % 1;
        if (ph < stance) {
          if (!L.planted) { L.planted = true; L.swing = false; L.plant.copy(L.foot); L.plant.y = this.vis.y; this.stepCb?.(L.plant, run); }
          L.foot.copy(L.plant); if (Math.abs(this.vis.y - L.plant.y) < 0.7) L.foot.y = L.plant.y = damp(L.plant.y, this.vis.y, 20, dt);
          pitch = clamp((ph / stance - 0.6) * 1.4, 0, 0.6);
        } else {
          if (L.planted || !L.swing) { L.swing = true; L.planted = false; L.from.copy(L.foot); }
          const k = (ph - stance) / (1 - stance), rem = (1 - k) * (1 - stance) / cad, half = stance / cad * 0.5;
          const e = k * k * (3 - 2 * k);
          const tx = hx + s.vel.x * (rem + half), tz = hz + s.vel.z * (rem + half);
          L.foot.set(L.from.x + (tx - L.from.x) * e, this.vis.y + Math.sin(k * Math.PI) * (0.18 + run * 0.18), L.from.z + (tz - L.from.z) * e); pitch = Math.cos(k * Math.PI) * 0.5;
        }
      } else { // idle: take a real step home rather than drifting
        if (!L.planted && !L.swing) { L.plant.copy(L.foot); L.planted = true; }
        const other = this.legs[1 - L.i];
        if (L.planted && L.plant.distanceTo(home) > 0.16 && !(other.swing)) { L.swing = true; L.planted = false; L.from.copy(L.foot); L.k = 0; }
        if (L.swing) { L.k = Math.min(1, (L.k || 0) + dt * 6); const e = L.k * L.k * (3 - 2 * L.k); L.foot.lerpVectors(L.from, home, e); L.foot.y += Math.sin(L.k * Math.PI) * 0.14; if (L.k >= 1) { L.swing = false; L.planted = true; L.plant.copy(home); L.k = 0; } }
        else L.foot.copy(L.plant); L.foot.y = Math.max(L.foot.y, this.vis.y);
      }
      // two-bone IK in root space
      const dx = L.foot.x - this.vis.x, dz = L.foot.z - this.vis.z;
      const f = V(cy * dx - sy * dz, L.foot.y - this.vis.y + 0.1, sy * dx + cy * dz), h = V(L.s * HIP + shift, hipY - 0.03, 0);
      const d = f.clone().sub(h); let len = d.length(); const mx = UPP + LOW - 0.01; if (len > mx) { d.multiplyScalar(mx / len); f.copy(h).add(d); len = mx; }
      d.normalize(); const a = (UPP * UPP - LOW * LOW + len * len) / (2 * len), o = Math.sqrt(Math.max(0, UPP * UPP - a * a));
      const pole = V(L.s * 0.12, 0, 1); pole.addScaledVector(d, -pole.dot(d)).normalize();
      const kn = h.clone().addScaledVector(d, a).addScaledVector(pole, o);
      L.up.position.copy(h); L.up.quaternion.setFromUnitVectors(DOWN, kn.clone().sub(h).normalize());
      L.lo.position.copy(kn); L.lo.quaternion.setFromUnitVectors(DOWN, f.clone().sub(kn).normalize());
      L.ft.position.set(f.x, f.y - 0.1, f.z); L.ft.rotation.set(damp(L.ft.rotation.x, pitch, 25, dt), L.s * 0.1, 0);
    }

    // --- arms
    const sw = Math.sin(this.phase * 6.283) * run * 0.8, fl = this.air * 0.9;
    const setArm = (A, x, z, e) => { A.sh.rotation.x = damp(A.sh.rotation.x, x, 14, dt); A.sh.rotation.z = damp(A.sh.rotation.z, z, 12, dt); A.fo.rotation.x = damp(A.fo.rotation.x, e, 14, dt); };
    const wob = s.slip ? Math.sin(t * 17) * 0.5 : 0, tw = Math.sin(t * 0.9) * 0.05;
    setArm(this.armL, sw - fl * 0.8 - this.work * 1.2 + this.crouch * 0.7 + tw, -0.12 - fl * 0.9 - (s.slip ? 0.9 + wob : 0), -0.35 - run * 0.5 - this.work * 0.5);
    setArm(this.armR, -sw - fl * 0.5 - this.work * (1.25 + Math.sin(t * 9) * 0.08) + this.crouch * 0.7 - tw, 0.12 + fl * 0.8 + (s.slip ? 0.9 - wob : 0), -0.5 - run * 0.5 - this.work * 0.35);
    this.tool.rotation.y += dt * (this.work * 40); const grip = 0.15 + Math.sin(t * 2.3) * 0.08 + this.air * 0.25; for (const j of this.jaws) j.rotation.x = -grip;

    // --- head, gaze and blink
    const lk = this.look; if ((lk.n -= dt) < 0) { lk.n = 0.8 + Math.random() * 2.6; const q = moving ? 0.25 : 1; lk.ty = (Math.random() - 0.5) * 1.3 * q; lk.tp = (Math.random() - 0.5) * 0.4 * q; }
    lk.y = damp(lk.y, this.work > 0.3 ? 0 : lk.ty, 7, dt); lk.p = damp(lk.p, this.work > 0.3 ? 0.15 : lk.tp, 7, dt);
    this.neck.rotation.set(lk.p - this.lean.x * 0.8 - this.torso.rotation.x * 0.6 + this.air * clamp(-s.vel.y * 0.012, -0.4, 0.4), lk.y + (this.turn || 0) * 0.03, Math.sin(t * 0.8) * 0.03 + lk.y * 0.12);
    if ((this.blink -= dt) < 0) { this.blink = 1.8 + Math.random() * 3.5; this.lid = 1; }
    this.lid = Math.max(0, this.lid - dt * 6.5); const c = s.dead ? 1 : Math.sin(Math.min(1, this.lid) * Math.PI);
    for (const l of this.lids) { l.scale.set(1, 0.02 + c * 0.98, 1); l.position.y = l.userData.s * 0.14 * (1 - c); l.visible = c > 0.03; l.scale.y = c; l.position.y = 0; l.position.y = l.userData.s * (1 - c) * 0.1; }
    this.irisM.emissiveIntensity = s.dead ? 0 : 2.2 + this.scan * 5; const ir = 1 + Math.sin(t * 0.7) * 0.08 + this.scan * 0.4 - run * 0.1; this.iris.scale.set(ir, ir, 1);
    this.ant.rotation.x = damp(this.ant.rotation.x, clamp(-af * 0.004 - s.vel.y * 0.02, -0.7, 0.7), 10, dt) + Math.sin(t * 24) * 0.02 * run;
    this.antLed.material.emissiveIntensity = s.dead ? 0 : (t % 1.6 < 0.12 ? 9 : 0.5) + this.scan * 12; this.lamp.intensity = s.dead ? 0 : 60;
  }
  setCharge(n) { this.leds.forEach((l, i) => { l.material.emissiveIntensity = n > i / 4 ? 4 : 0.15; }); }
}
