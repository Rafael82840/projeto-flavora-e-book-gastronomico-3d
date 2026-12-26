/**
 * Junta em uma malha por material tudo o que está parado. Cada item ocupa uma faixa do índice:
 * escondê-lo é zerar a faixa, sem reconstruir nada. Serve para a geladeira, que tem 89 itens e
 * mais de 300 peças, mas raramente move mais de uma ou duas de cada vez.
 */
import * as THREE from 'three';
import { merge, type Geo } from './geometry';

interface Span { mesh: THREE.Mesh; start: number; keep: Uint16Array | Uint32Array }

const copyOf = (m: THREE.Mesh): Geo[] => {
  const inst = m as THREE.InstancedMesh, at = new THREE.Matrix4();
  return Array.from({ length: inst.isInstancedMesh ? inst.count : 1 }, (_, i) => { const w = m.matrixWorld.clone(); if (inst.isInstancedMesh) { inst.getMatrixAt(i, at); w.multiply(at); } return m.geometry.clone().applyMatrix4(w); });
};

export class StaticBatch {
  readonly group = new THREE.Group();
  private spans = new Map<string, Span[]>(); private shown = new Map<string, boolean>(); private shade = new THREE.MeshBasicMaterial({ colorWrite: false, depthWrite: false });

  constructor(items: { id: string; o: THREE.Object3D }[], shadows: boolean) {
    const by = new Map<string, { m: THREE.Material; list: { id: string; g: Geo }[] }>(), solid: { id: string; g: Geo }[] = [];
    for (const { id, o } of items) {
      o.updateMatrixWorld(true); this.shown.set(id, true); this.spans.set(id, []);
      o.traverse((x) => {
        const mesh = x as THREE.Mesh; if (!mesh.isMesh) return; const m = mesh.material as THREE.Material, slot = by.get(m.uuid) ?? { m, list: [] }; by.set(m.uuid, slot);
        for (const g of copyOf(mesh)) { slot.list.push({ id, g }); if (shadows && mesh.castShadow) { const s = g.clone(); for (const k of Object.keys(s.attributes)) if (k !== 'position' && k !== 'normal') s.deleteAttribute(k); solid.push({ id, g: s }); } }
      });
    }
    for (const { m, list } of by.values()) this.add(list, m).receiveShadow = true;
    // A sombra não precisa dos materiais: uma única malha projeta a de todos.
    if (solid.length) this.add(solid, this.shade).castShadow = true;
  }
  private add(list: { id: string; g: Geo }[], m: THREE.Material) {
    const mesh = new THREE.Mesh(merge(list.map((x) => x.g)), m), index = mesh.geometry.index!.array as Uint16Array | Uint32Array; let start = 0;
    for (const { id, g } of list) { const n = g.index!.count; this.spans.get(id)!.push({ mesh, start, keep: index.slice(start, start + n) as Uint32Array }); start += n; }
    this.group.add(mesh); return mesh;
  }
  show(id: string, on: boolean) {
    if (this.shown.get(id) === on) return; this.shown.set(id, on);
    for (const { mesh, start, keep } of this.spans.get(id) ?? []) { const a = mesh.geometry.index!; if (on) (a.array as Uint32Array).set(keep, start); else (a.array as Uint32Array).fill(0, start, start + keep.length); a.addUpdateRange(start, keep.length); a.needsUpdate = true; }
  }
  dispose() { for (const m of this.group.children as THREE.Mesh[]) m.geometry.dispose(); this.shade.dispose(); }
}

/** Funde as malhas irmãs que dividem material e regra de sombra. Preserva as que têm nome. */
export function fuse(parent: THREE.Object3D) {
  const by = new Map<string, THREE.Mesh[]>();
  for (const o of parent.children) { const m = o as THREE.Mesh; if (!m.isMesh || m.name || m.children.length) continue; const k = `${(m.material as THREE.Material).uuid}|${m.castShadow}|${m.renderOrder}`; by.set(k, [...(by.get(k) ?? []), m]); }
  for (const l of by.values()) if (l.length > 1) {
    const g = merge(l.map((m) => { m.updateMatrix(); return m.geometry.clone().applyMatrix4(m.matrix); })), one = new THREE.Mesh(g, l[0].material); one.castShadow = l[0].castShadow; one.receiveShadow = l[0].receiveShadow; one.renderOrder = l[0].renderOrder;
    for (const m of l) { parent.remove(m); m.geometry.dispose(); } parent.add(one);
  }
}
