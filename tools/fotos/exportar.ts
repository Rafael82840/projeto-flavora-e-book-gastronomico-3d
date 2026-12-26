/** Converte cada prato procedural em GLB para a renderização fotográfica. */
import * as THREE from 'three';
import { GLTFExporter } from 'three/examples/jsm/exporters/GLTFExporter.js';
import { DISHES, buildDish } from '../../src/models/dishes';
import { AMBIENCES } from '../../src/data/ambiences';
import { RECIPES } from '../../src/recipes';
import { rng } from '../../src/utils/random';

(window as any).ids = Object.keys(DISHES);
(window as any).meta = Object.fromEntries(RECIPES.map((r) => [r.id, { ...AMBIENCES[r.ambience].dark, light: AMBIENCES[r.ambience].light, amb: r.ambience }]));
(window as any).exportDish = async (id: string): Promise<string> => {
  const d = buildDish(id, 1);
  for (const o of [...d.group.children]) if (o.userData.mesa) d.group.remove(o);
  d.group.updateMatrixWorld(true);
  const out = new THREE.Scene(), m = new THREE.Matrix4(), r = rng(3), tint = new THREE.Color();
  d.group.traverse((o) => {
    const mesh = o as THREE.InstancedMesh;
    if (!mesh.isMesh) return;
    if (mesh.isInstancedMesh) {
      // A cor por grão (milho tostado) vira cor de vértice.
      const cols = mesh.instanceColor ? Array.from({ length: 6 }, () => mesh.geometry.clone()) : null;
      cols?.forEach((g, k) => { const c = g.attributes.color; tint.setRGB(1, 1, 1).lerp(new THREE.Color(0x5a2a0c), k / 5); for (let i = 0; i < c.count; i++) c.setXYZ(i, c.getX(i) * tint.r, c.getY(i) * tint.g, c.getZ(i) * tint.b); });
      for (let i = 0; i < mesh.count; i++) {
        mesh.getMatrixAt(i, m);
        let g = mesh.geometry;
        if (cols) { mesh.getColorAt(i, tint); g = cols[Math.min(5, Math.max(0, Math.round((1 - tint.b) / (1 - 0.0037) * 5)))]; }
        const x = new THREE.Mesh(g, mesh.material);
        x.applyMatrix4(m.premultiply(mesh.matrixWorld)); x.name = mesh.name;
        out.add(x);
      }
    } else {
      const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
      if (mats.length > 1) {
        for (const g of mesh.geometry.groups) {
          const part = mesh.geometry.clone().toNonIndexed(); part.clearGroups();
          for (const k of Object.keys(part.attributes)) { const a = part.attributes[k]; part.setAttribute(k, new THREE.BufferAttribute((a.array as Float32Array).slice(g.start * a.itemSize, (g.start + g.count) * a.itemSize), a.itemSize)); }
          const x = new THREE.Mesh(part, mats[g.materialIndex ?? 0]); x.applyMatrix4(mesh.matrixWorld); out.add(x);
        }
      } else { const x = new THREE.Mesh(mesh.geometry, mats[0]); x.applyMatrix4(mesh.matrixWorld); x.name = mesh.name; out.add(x); }
    }
  });
  void r;
  const buf = (await new GLTFExporter().parseAsync(out, { binary: true, onlyVisible: false })) as ArrayBuffer;
  const bytes = new Uint8Array(buf); let s = '';
  for (let i = 0; i < bytes.length; i += 32768) s += String.fromCharCode(...bytes.subarray(i, i + 32768));
  return btoa(s);
};
(window as any).done = true;
