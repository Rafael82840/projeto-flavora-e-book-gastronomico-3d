import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { fuse, StaticBatch } from '../../src/models/batch';
import { heights } from '../../src/models/height';
import { rng } from '../../src/utils/random';

const mat = (side: THREE.Side = THREE.FrontSide) => new THREE.MeshBasicMaterial({ side });
function pile() {
  const r = rng(7), root = new THREE.Group(), bowl = new THREE.Mesh(new THREE.SphereGeometry(1.4, 32, 16, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2), mat(THREE.DoubleSide)); bowl.position.y = 1.4; root.add(bowl);
  const nest = new THREE.Group(); nest.position.set(0.2, 0.3, -0.1); nest.rotation.set(0.3, 0.8, -0.2); nest.scale.set(1, 1.3, 0.8); nest.add(new THREE.Mesh(new THREE.TorusKnotGeometry(0.5, 0.16, 60, 10), mat())); root.add(nest);
  const grains = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(0.08, 1), mat(), 60), m = new THREE.Matrix4(); for (let i = 0; i < 60; i++) grains.setMatrixAt(i, m.compose(new THREE.Vector3(r() * 2 - 1, r(), r() * 2 - 1), new THREE.Quaternion().setFromEuler(new THREE.Euler(r() * 6, r() * 6, r() * 6)), new THREE.Vector3(1, 1 + r(), i % 5 ? 1 : -1))); root.add(grains);
  const flipped = new THREE.Mesh(new THREE.PlaneGeometry(0.6, 0.6).rotateX(Math.PI / 2), mat()); flipped.position.y = 2.6; root.add(flipped); // Só tem face para baixo: não conta.
  root.updateMatrixWorld(true); return root;
}
describe('altura dos alimentos', () => {
  it('coincide com o Raycaster em 400 pontos, com instâncias, espelhos e faces ocultas', () => {
    const root = pile(), r = rng(3), pts = Array.from({ length: 400 }, () => [r() * 3.4 - 1.7, r() * 3.4 - 1.7] as [number, number]), ray = new THREE.Raycaster(), down = new THREE.Vector3(0, -1, 0);
    const want = pts.map(([x, z]) => { ray.set(new THREE.Vector3(x, 4, z), down); return ray.intersectObject(root, true)[0]?.point.y ?? 0; }), got = heights([root], pts);
    const off = got.filter((y, i) => Math.abs(y - want[i]) > 1e-3).length; expect(off).toBeLessThanOrEqual(1); expect(want.filter((y) => y > 0).length).toBeGreaterThan(150);
  });
  it('aceita um único ponto e nenhum ponto', () => { const root = pile(); expect(heights([root], [])).toEqual([]); expect(heights([root], [[0, 0]])[0]).toBeGreaterThan(0); expect(heights([root], [[9, 9]])).toEqual([0]); });
});
describe('malha única dos itens parados', () => {
  const area = (m: THREE.Mesh) => { const p = m.geometry.attributes.position, x = m.geometry.index!, a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3(); let s = 0; for (let i = 0; i < x.count; i += 3) { a.fromBufferAttribute(p, x.getX(i)); b.fromBufferAttribute(p, x.getX(i + 1)); c.fromBufferAttribute(p, x.getX(i + 2)); s += b.sub(a).cross(c.sub(a)).length() / 2; } return s; };
  it('esconde e devolve um item sem afetar os outros', () => {
    const red = mat(), blue = mat(), items = [0, 1, 2].map((i) => { const o = new THREE.Group(), a = new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1), red), b = new THREE.Mesh(new THREE.SphereGeometry(0.5, 8, 6), blue); a.castShadow = true; o.add(a, b); o.position.x = i * 3; return { id: `i${i}`, o }; }), batch = new StaticBatch(items, true), [box] = batch.group.children as THREE.Mesh[];
    expect(batch.group.children.length).toBe(3); expect(area(box)).toBeCloseTo(18, 4); batch.show('i1', false); expect(area(box)).toBeCloseTo(12, 4); batch.show('i1', false); batch.show('i1', true); expect(area(box)).toBeCloseTo(18, 4); batch.dispose();
  });
  it('funde irmãs do mesmo material e preserva as nomeadas', () => { const m = mat(), g = new THREE.Group(); for (let i = 0; i < 4; i++) { const x = new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1), m); x.position.x = i * 2; if (i === 3) x.name = 'porta'; g.add(x); } fuse(g); expect(g.children.length).toBe(2); const one = g.children.find((o) => !o.name) as THREE.Mesh; one.geometry.computeBoundingBox(); expect(one.geometry.boundingBox!.max.x).toBeCloseTo(4.5); });
});
