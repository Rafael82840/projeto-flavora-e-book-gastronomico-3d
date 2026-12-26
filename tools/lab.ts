/** Ferramenta de desenvolvimento: folha de contato de peças, pratos e itens da geladeira. */
import * as THREE from 'three';
import { studioEnvironment } from '../src/scenes/studio';
import { PIECE_IDS, piece } from '../src/models/pieces';

const q = new URLSearchParams(location.search);
const mode = q.get('mode') ?? 'pieces', W = Number(q.get('w') ?? 1500), cell = Number(q.get('cell') ?? 187);
const only = q.get('only')?.split(',');
const renderer = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true });
renderer.toneMapping = THREE.NeutralToneMapping;
renderer.toneMappingExposure = 1;
document.body.append(renderer.domElement);
const env = studioEnvironment(renderer);

async function items(): Promise<[string, THREE.Object3D][]> {
  if (mode === 'pieces') return PIECE_IDS.map((id) => { const p = piece(id); return [id, new THREE.Mesh(p.geo, p.mat)]; });
  if (mode === 'dishes') {
    const { DISHES, buildDish } = await import('../src/models/dishes');
    return Object.keys(DISHES).filter((id) => !only || only.includes(id)).map((id) => {
      const d = buildDish(id, 1);
      if (q.has('p')) d.assemble(Number(q.get('p')));
      if (q.has('e')) d.explode(Number(q.get('e')), 1);
      return [id, d.group];
    });
  }
  const { PANTRY_MODELS, pantryModel } = await import('../src/models/pantry');
  return Object.keys(PANTRY_MODELS).map((id) => [id, pantryModel(id as never)]);
}

const list = (await items()).filter(([id]) => !only || only.includes(id));
const cols = Math.floor(W / cell), rows = Math.ceil(list.length / cols);
renderer.setSize(W, rows * cell);
renderer.setScissorTest(true);
renderer.shadowMap.enabled = true;
const t0 = performance.now();
let tris = 0;
list.forEach(([id, o], i) => {
  const s = new THREE.Scene();
  s.background = new THREE.Color(i % 2 ? 0x4a443e : 0x423c37);
  s.environment = env; s.environmentIntensity = 0.75;
  const key = new THREE.DirectionalLight(0xfff0dc, 2.4); key.position.set(-3, 5, 3); s.add(key);
  key.castShadow = true; key.shadow.mapSize.set(1024, 1024); key.shadow.radius = 5; key.shadow.normalBias = 0.02;
  Object.assign(key.shadow.camera, { left: -2, right: 2, top: 2, bottom: -2 });
  o.traverse((m) => { m.castShadow = m.receiveShadow = true; });
  s.add(o);
  const b = new THREE.Box3().setFromObject(o), c = b.getCenter(new THREE.Vector3()), r = b.getSize(new THREE.Vector3()).length() / 2;
  const cam = new THREE.PerspectiveCamera(28, 1, 0.01, 100);
  const el = Number(q.get('el') ?? (mode === 'dishes' ? 0.72 : 0.75)), d = r / Math.sin((14 * Math.PI) / 180) * (mode === 'dishes' ? 0.86 : 0.95);
  cam.position.set(c.x + d * 0.35 * Math.cos(el), c.y + d * Math.sin(el), c.z + d * 0.94 * Math.cos(el)); cam.lookAt(c);
  const x = (i % cols) * cell, y = (rows - 1 - Math.floor(i / cols)) * cell;
  renderer.setViewport(x, y, cell, cell); renderer.setScissor(x, y, cell, cell);
  renderer.render(s, cam);
  tris += renderer.info.render.triangles;
  (window as any).report = { ...(window as any).report, [id]: renderer.info.render.triangles };
  const tag = document.createElement('div');
  tag.textContent = id; tag.style.cssText = `position:absolute;left:${x + 6}px;top:${(rows - 1 - y / cell) * cell + 4}px;font:11px sans-serif;color:#fff`;
  document.body.append(tag);
});
(window as any).done = { ms: Math.round(performance.now() - t0), tris, height: rows * cell };
