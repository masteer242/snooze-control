// Batching: bake meshes that never move relative to each other into one draw call per material.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

function batch(list, parent, inv) {
  const by = new Map();
  for (const m of list) {
    if (m.isInstancedMesh || !m.isMesh || m.material.isShaderMaterial || m.material.transparent || m.children.length || m.userData.keep) continue;
    const k = m.material.uuid + m.castShadow + m.receiveShadow; (by.get(k) || by.set(k, []).get(k)).push(m);
  }
  for (const ms of by.values()) {
    if (ms.length < 2) continue;
    const gs = ms.map(m => { let g = m.geometry; g = g.index ? g.toNonIndexed() : g.clone(); for (const a in g.attributes) if (!['position', 'normal', 'uv'].includes(a)) g.deleteAttribute(a); g.morphAttributes = {}; return g.applyMatrix4(inv.clone().multiply(m.matrixWorld)); });
    const g = mergeGeometries(gs); if (!g) continue;
    const o = new THREE.Mesh(g, ms[0].material); o.castShadow = ms[0].castShadow; o.receiveShadow = ms[0].receiveShadow; for (const m of ms) m.removeFromParent(); parent.add(o);
  }
}
// Everything under root is static, except the subtrees in `skip`.
export function mergeStatic(root, skip) {
  root.updateMatrixWorld(true); const list = [];
  (function walk(o) { if (skip.has(o)) return; if (o !== root) list.push(o); for (const c of o.children) walk(c); })(root);
  batch(list, root, root.matrixWorld.clone().invert());
}
// Each group moves on its own, but its direct child meshes are rigid.
export function mergeRigid(root) {
  root.updateMatrixWorld(true); const gs = []; root.traverse(o => { if (o.isGroup) gs.push(o); });
  for (const g of gs) batch([...g.children], g, g.matrixWorld.clone().invert());
}
