/** Os itens da geladeira: vegetais inteiros, potes, garrafas, sacos e caixas com rótulo. */
import * as THREE from 'three';
import type { IngredientId } from '../recipes/ingredients';
import { INGREDIENTS } from '../recipes/ingredients';
import { fbm3, noise3, rng } from '../utils/random';
import { at, ball, box, deform, disc, hex, lathe, leaf, merge, mix, paint, roughen, tube, weld, type Geo } from './geometry';
import { M, make, type Material } from './materials';
import { piece, type PieceId } from './pieces';
import { label } from './textures';

const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z), TAU = Math.PI * 2;
const mesh = (g: Geo, m: Material) => new THREE.Mesh(g, m);
const group = (...o: THREE.Object3D[]) => { const g = new THREE.Group(); g.add(...o); return g; };
/** Todas as medidas partem de um item com cerca de 1 unidade de altura. */
type Build = () => THREE.Object3D;

const from = (id: PieceId, s = 1, rx = 0, rz = 0): Build => () => { const p = piece(id), m = mesh(p.geo, p.mat); m.scale.setScalar(s); m.rotation.set(rx, 0.4, rz); return m; };
const heap = (id: PieceId, n: number, s: number, spread = 0.3): Build => () => {
  const r = rng(n * 7), p = piece(id), g = new THREE.Group();
  for (let i = 0; i < n; i++) { const a = i * 2.4, d = Math.sqrt(i / n) * spread, m = mesh(p.geo, p.mat); m.position.set(Math.cos(a) * d, s * p.r + (i > n * 0.6 ? s * p.r * 1.5 : 0), Math.sin(a) * d * 0.8); m.rotation.set(r() * 6, r() * 6, r() * 6); m.scale.setScalar(s); g.add(m); }
  return g;
};
function tag(name: string, w: number, h: number, y: number, r: number): THREE.Object3D {
  // Rótulo curvo acompanhando o cilindro.
  const arc = Math.min(1.8, w / r), g = new THREE.CylinderGeometry(r, r, h, 20, 1, true, -arc / 2, arc);
  return at(g, 0, y, 0) && mesh(g, make(`rotulo-${name}`, { map: flip(label(name)), roughness: 0.7 }));
}
const flip = (t: THREE.Texture) => { t.repeat.y = -1; t.offset.y = 1; t.wrapT = THREE.RepeatWrapping; return t; };
const lid = (r: number, y: number, h: number, color: number) => mesh(at(new THREE.CylinderGeometry(r, r, h, 28), 0, y, 0), make(`tampa-${color}`, { color, roughness: 0.42, metalness: color === 0xc9a45c ? 0.9 : 0 }));

/** Pote de vidro com o conteúdo à vista. */
const jar = (name: string, fill: number, fill2: number, cap = 0xc9a45c, r = 0.33, h = 0.78): Build => () => {
  const a = hex(fill), b = hex(fill2);
  const inside = paint(lathe([[1e-3, 0.03], [r - 0.05, 0.03], [r - 0.03, 0.07], [r - 0.03, h * 0.72], [r - 0.07, h * 0.76], [1e-3, h * 0.77]].map(([x, y]) => [x, y] as [number, number]), 28), (x, y, z) => mix(a, b, 0.5 + noise3(x * 26, y * 26, z * 26)));
  const glass = mesh(lathe([[r - 0.02, 0], [r, 0.03], [r, h * 0.82], [r - 0.06, h * 0.93], [r - 0.06, h]], 32), M.glass()); glass.renderOrder = 3;
  return group(mesh(inside, M.soft()), glass, lid(r - 0.02, h + 0.04, 0.12, cap), tag(name, 0.5, 0.26, h * 0.42, r + 0.006));
};
const bottle = (name: string, glass: number, cap = 0x2b2419, r = 0.2, h = 1.15): Build => () => group(
  mesh(lathe([[1e-3, 0], [r * 0.94, 0], [r, 0.04], [r, h * 0.56], [r * 0.82, h * 0.68], [r * 0.4, h * 0.79], [r * 0.36, h * 0.95], [1e-3, h * 0.95]], 32), make(`garrafa-${glass}`, { color: glass, roughness: 0.12, clearcoat: 1 })),
  lid(r * 0.42, h * 0.97, 0.1, cap), tag(name, 0.42, 0.34, h * 0.32, r + 0.006));
const spice = (name: string, fill: number): Build => jar(name, fill, fill, 0x2b2419, 0.2, 0.56);
const carton = (name: string, color: number, w = 0.44, h = 0.86, gable = true): Build => () => {
  const g = box(w, h, w, 0.02, 3).translate(0, h / 2, 0) as Geo, m = make(`caixa-${color}`, { color, roughness: 0.55 });
  const front = mesh(at(new THREE.PlaneGeometry(w * 0.86, w * 0.43), 0, h * 0.46, w / 2 + 0.004), make(`rotulo-${name}`, { map: flip(label(name)), roughness: 0.7 }));
  const o = group(mesh(g, m), front);
  if (gable) { const s = new THREE.CylinderGeometry(w * 0.72, w * 0.72, w * 0.98, 3, 1); s.scale(1, 1, 0.32).rotateZ(Math.PI / 2).rotateX(-Math.PI / 2); void s; const top = box(w * 0.98, 0.12, 0.03, 0.01, 2).translate(0, h + 0.13, 0) as Geo; const roof = deform(box(w, 0.16, w, 0.01, 6).translate(0, h + 0.07, 0) as Geo, (v) => { const t = (v.y - h + 0.01) / 0.16; if (t > 0.5) v.z *= 0.1; }); o.add(mesh(merge([roof, top]), m)); }
  return o;
};
const bag = (name: string, color: number, color2: number): Build => () => {
  const a = hex(color), b = hex(color2);
  const g = deform(box(0.58, 0.82, 0.32, 0.1, 10).translate(0, 0.41, 0) as Geo, (v) => { const t = v.y / 0.82; v.z *= t > 0.86 ? 0.25 : 1 + 0.28 * Math.sin(Math.PI * Math.min(1, t * 1.1)); v.x *= 1 + 0.06 * Math.sin(Math.PI * t) + (t > 0.9 ? 0.05 : 0); v.z += 0.025 * fbm3(v.x * 6, v.y * 6, 1); });
  const front = deform(new THREE.PlaneGeometry(0.44, 0.22, 8, 1).translate(0, 0.4, 0.228) as Geo, (v) => { v.z -= v.x * v.x * 0.25; });
  return group(mesh(paint(g, (x, y, z) => mix(a, b, 0.5 + noise3(x * 20, y * 20, z * 20) * 0.6)), M.skin()), mesh(front, make(`rotulo-${name}`, { map: flip(label(name)), roughness: 0.7 })));
};
const tub = (name: string, color: number, content: number): Build => () => group(
  mesh(lathe([[1e-3, 0], [0.26, 0], [0.28, 0.03], [0.34, 0.42], [0.36, 0.44], [0.33, 0.45], [0.31, 0.38], [1e-3, 0.38]], 36), make(`pote-${color}`, { color, roughness: 0.35, clearcoat: 0.4 })),
  mesh(at(new THREE.CylinderGeometry(0.35, 0.35, 0.05, 32), 0, 0.47, 0), make(`pote-${content}`, { color: content, roughness: 0.4 })), tag(name, 0.5, 0.24, 0.23, 0.325));
const wedge = (color: number, rind: number, holes = false): Build => () => {
  const a = hex(color), b = hex(rind);
  const g = new THREE.CylinderGeometry(0.62, 0.62, 0.36, 22, 3, false, -0.42, 0.84), out = roughen(weld(g.toNonIndexed()), 0.012, 4, 2) as Geo;
  void holes; out.translate(0, 0.18, -0.32);
  return mesh(paint(out, (x, _y, z) => (Math.hypot(x, z + 0.32) > 0.59 ? b : mix(a, hex(0xffffff), 0.12))), M.soft());
};
const brick = (c: number, c2: number, w = 0.6, h = 0.3, d = 0.4, rough = 0.03, m: () => Material = M.soft): Build => () => { const a = hex(c), b = hex(c2); return mesh(paint(roughen(weld(box(w, h, d, 0.05, 8)), rough, 6, 3).translate(0, h / 2, 0) as Geo, (x, y, z) => mix(a, b, 0.5 + noise3(x * 7, y * 7, z * 7))), m()); };
const root = (len: number, r0: number, r1: number, c: number, c2: number, greens = false, bend = 0): Build => () => {
  const a = hex(c), b = hex(c2);
  const g = tube([V(-len / 2, bend, 0), V(-len / 6, 0, 0), V(len / 6, 0, 0), V(len / 2, bend, 0)], 1, 40, 18, false, (t) => (r0 + (r1 - r0) * t) * Math.pow(Math.sin(Math.PI * Math.min(0.985, Math.max(0.015, t * 0.96 + 0.02))), 0.32) * (1 + 0.02 * Math.sin(t * 70)));
  const cap = [ball(r0 * 0.5, r0 * 0.5, r0 * 0.5, 10, 8).translate(-len / 2 + 0.01, bend, 0) as Geo];
  const list = [paint(g, (x, y, z) => mix(a, b, 0.5 + 0.8 * noise3(x * 4, y * 9, z * 9))), ...cap.map((q) => paint(q, b))];
  if (greens) for (let i = 0; i < 6; i++) list.push(paint(leaf({ length: 0.42, width: 0.09, curl: 0.2, cup: 0.4, seg: 6 }), hex(0x5a9a34)).rotateX(-0.2).rotateY(-Math.PI / 2 + (i - 2.5) * 0.16).rotateX(i * 0.5).translate(-len / 2, bend, 0) as Geo);
  return at(merge(list), 0, Math.max(r0, r1), 0) && mesh(merge(list.map((q) => q)), M.skin());
};
const round = (c: number, c2: number, r: number, squash = 1, stem = 0, lines = 0): Build => () => {
  const a = hex(c), b = hex(c2);
  const g = deform(ball(r, r * squash, r, 34, 24), (v) => { const d = Math.hypot(v.x, v.z); if (v.y > 0) v.y += (stem ? stem : 0) * Math.exp(-d * d * 90); }).translate(0, r * squash, 0) as Geo;
  const o = group(mesh(paint(g, (x, y, z) => mix(a, b, lines ? 0.5 + 0.5 * Math.sin(Math.atan2(z, x) * lines) : 0.4 + 0.8 * noise3(x * 3, y * 3, z * 3))), M.skin()));
  if (stem) o.add(mesh(paint(tube([V(0, r * squash * 2, 0), V(0.01, r * squash * 2 + 0.1, 0)], 0.02, 4, 6), hex(0xcbb07a)), M.soft()));
  return o;
};
const pepper = (c: number, c2: number): Build => () => {
  const a = hex(c), b = hex(c2);
  const g = deform(ball(0.33, 0.4, 0.33, 36, 26), (v) => { const an = Math.atan2(v.z, v.x), d = Math.hypot(v.x, v.z), k = 1 + 0.1 * Math.cos(an * 4) * Math.min(1, d * 4); v.x *= k * (1 + v.y * 0.35); v.z *= k * (1 + v.y * 0.35); if (v.y > 0) v.y -= 0.16 * Math.exp(-d * d * 40); }).translate(0, 0.38, 0) as Geo;
  return group(mesh(paint(g, (x, y, z) => mix(a, b, 0.4 + noise3(x * 2, y * 2, z * 2))), M.gloss()), mesh(paint(tube([V(0, 0.62, 0), V(0.02, 0.76, 0), V(0.08, 0.86, 0)], 0.035, 8, 7), hex(0x5f8f36)), M.soft()));
};
/** Maço de ervas em pé, amarrado. */
const bunch = (id: PieceId, n = 9, s = 0.5): Build => () => {
  const p = piece(id), r = rng(n), g = new THREE.Group(), stems: Geo[] = [];
  for (let i = 0; i < n; i++) { const a = i * 2.4, d = 0.05 + Math.sqrt(i / n) * 0.2, h = 0.42 + r() * 0.26, m = mesh(p.geo, p.mat); m.position.set(Math.cos(a) * d, h, Math.sin(a) * d); m.rotation.set(-0.7 + r() * 0.5, a, 0, 'YXZ'); m.scale.setScalar(s * (0.8 + r() * 0.4)); g.add(m); stems.push(tube([V(Math.cos(a) * 0.03, 0, Math.sin(a) * 0.03), V(Math.cos(a) * 0.03, 0.2, Math.sin(a) * 0.03), V(Math.cos(a) * d, h, Math.sin(a) * d)], 0.011, 8, 4)); }
  g.add(mesh(paint(merge(stems), hex(0x6f9f45)), M.leafVertex()), mesh(paint(new THREE.TorusGeometry(0.05, 0.014, 6, 18).rotateX(Math.PI / 2).translate(0, 0.17, 0) as Geo, hex(0xb98a4a)), M.soft()));
  return g;
};
const cabbage: Build = () => {
  const o = group(mesh(paint(roughen(ball(0.38, 0.35, 0.38, 26, 20), 0.03, 4, 3), hex(0xb9d58a)), M.skin()));
  for (let i = 0; i < 9; i++) { const g = paint(leaf({ length: 0.66, width: 0.72, curl: -0.95, cup: 0.5, pucker: 0.035, seg: 14, shape: (t) => Math.pow(Math.sin(Math.PI * Math.pow(t, 0.7)), 0.5) }), (x, _y, z) => mix(hex(0xe8f1c8), hex(0x7fae4a), Math.abs(x) * 1.5 + z * 0.9)); const m = mesh(g, M.leafVertex()); m.rotation.set(-0.12 - (i % 2) * 0.22, i * 2.4, 0, 'YXZ'); m.position.set(0, -0.35, 0); m.scale.setScalar(i % 2 ? 0.86 : 1); o.add(m); }
  o.position.y = 0.36; return group(o);
};
const bananas: Build = () => group(...[-1, 0, 1].map((i) => { const m = root(0.95, 0.105, 0.1, 0xf3c93a, 0xe0a91f, false, 0.2)(); m.position.set(0, 0.03 + Math.abs(i) * 0.02, i * 0.17); m.rotation.y = i * 0.12; return m; }));
const avocado: Build = () => {
  const pear = (flat: boolean) => deform(ball(0.27, 0.38, 0.27, 26, 24), (v) => { const k = v.y > 0 ? 1 - v.y * 0.62 : 1; v.x *= k; v.z *= k; if (flat && v.z > 0) v.z *= 0.02; });
  const whole = mesh(paint(roughen(pear(false), 0.012, 16, 2), (x, y, z) => mix(hex(0x33441f), hex(0x5a6c2c), 0.4 + noise3(x * 14, y * 14, z * 14))), M.skin()); whole.position.set(-0.24, 0.37, -0.08);
  const half = mesh(paint(pear(true), (x, y, z) => { if (z < -0.02) return hex(0x3c4c22); const k = y > 0 ? 1 - y * 0.62 : 1, d = Math.hypot(x / (0.27 * k), y / 0.38); return d > 0.93 ? hex(0x4d6a26) : mix(hex(0xf0e8a4), hex(0xa9c653), (d - 0.45) * 2.2); }), M.wet()); half.position.set(0.22, 0.36, 0.14); half.rotation.x = -0.22;
  const pit = mesh(paint(ball(0.115, 0.125, 0.1, 18, 14), hex(0x8a5430)), M.gloss()); pit.position.set(0, -0.09, 0.02); half.add(pit);
  return group(whole, half);
};
const corn: Build = () => {
  const g = new THREE.Group(), k = paint(ball(0.05, 0.045, 0.036, 6, 5), hex(0xf6bd2a)), im = new THREE.InstancedMesh(k, M.skin(), 18 * 12), o = new THREE.Object3D(); let n = 0;
  for (let i = 0; i < 18; i++) for (let j = 0; j < 12; j++) { const t = i / 17, a = ((j + (i % 2) * 0.5) / 12) * TAU, r = 0.155 * Math.pow(Math.sin(Math.PI * (0.18 + t * 0.76)), 0.5); o.position.set(Math.cos(a) * r, 0.12 + t * 0.74, Math.sin(a) * r); o.rotation.set(0, -a, 0); o.updateMatrix(); im.setMatrixAt(n++, o.matrix); }
  g.add(im);
  for (let i = 0; i < 5; i++) { const m = mesh(paint(leaf({ length: 0.72, width: 0.26, curl: 0.3, cup: 0.7, seg: 9 }), (_x, _y, z) => mix(hex(0xb9d272), hex(0x6f9f3a), z)), M.leafVertex()); m.rotation.set(-1.35, (i / 5) * TAU, 0, 'YXZ'); m.position.set(Math.sin((i / 5) * TAU) * 0.1, 0, Math.cos((i / 5) * TAU) * 0.1); g.add(m); }
  return g;
};
const garlic: Build = () => mesh(paint(deform(ball(0.27, 0.25, 0.27, 40, 24), (v) => { const a = Math.atan2(v.z, v.x), d = Math.hypot(v.x, v.z), k = 1 + 0.09 * Math.abs(Math.cos(a * 3.5)); v.x *= k; v.z *= k; if (v.y > 0) v.y += 0.24 * Math.exp(-d * d * 60); }).translate(0, 0.24, 0) as Geo, (x, y, z) => mix(hex(0xfaf4e8), hex(0xd9c6d2), Math.max(0, Math.sin(Math.atan2(z, x) * 14)) * 0.6 * (y < 0.4 ? 1 : 0.4))), M.soft());
const mushrooms: Build = () => group(...[[0, 0, 1], [-0.27, 0.12, 0.8], [0.26, 0.14, 0.78]].map(([x, z, s]) => { const g = merge([paint(deform(ball(0.27, 0.22, 0.27, 26, 18), (v) => { if (v.y < 0) v.y *= 0.3; }).translate(0, 0.34, 0) as Geo, (_x, y) => mix(hex(0xe5d3b6), hex(0xfaf3e6), y * 2)), paint(lathe([[1e-3, 0], [0.12, 0], [0.095, 0.16], [0.11, 0.33]], 18), hex(0xf4ead8))]); const m = mesh(g, M.soft()); m.position.set(x, 0, z); m.scale.setScalar(s); return m; }));
const eggs: Build = () => { const r = rng(4), t = paint(roughen(weld(box(0.92, 0.16, 0.6, 0.05, 8)), 0.02, 9, 3).translate(0, 0.09, 0) as Geo, hex(0xb9ab97)), o = group(mesh(t, M.dry())); for (let i = 0; i < 6; i++) { const m = mesh(paint(deform(ball(0.125, 0.165, 0.125, 18, 16), (v) => { if (v.y > 0) { v.x *= 1 - v.y * 0.9; v.z *= 1 - v.y * 0.9; } }), i % 2 ? hex(0xe3b58c) : hex(0xf0d3b2)), M.soft()); m.position.set(-0.28 + (i % 3) * 0.28, 0.25, i > 2 ? 0.14 : -0.14); m.rotation.y = r() * 6; o.add(m); } return o; };
const chicken: Build = () => { const tray = mesh(box(0.86, 0.07, 0.6, 0.03, 4).translate(0, 0.035, 0) as Geo, make('bandeja', { color: 0xf3f0ea, roughness: 0.5 })), f = mesh(paint(roughen(deform(ball(0.36, 0.13, 0.22, 26, 16), (v) => { v.z *= 1 - v.x * 0.7; }), 0.03, 3, 3), (x, y, z) => mix(hex(0xf0b9a2), hex(0xf8d6c4), 0.5 + noise3(x * 4, y * 4, z * 4))), M.wet()); f.position.y = 0.17; return group(tray, f); };
const loaf: Build = () => mesh(paint(roughen(deform(ball(0.5, 0.26, 0.3, 40, 24), (v) => { if (v.y < 0) v.y *= 0.5; const s = Math.sin(v.x * 15); if (v.y > 0.12 && s > 0.75) v.y -= 0.035; }), 0.03, 7, 2).translate(0, 0.14, 0) as Geo, (x, y, z) => mix(hex(0xa9622a), hex(0xe9c48a), Math.max(0, Math.sin(x * 15) - 0.5) * (y > 0.24 ? 1.6 : 0.3) + 0.15 * noise3(x * 9, y * 9, z * 9))), M.dry());
const stack = (n: number, r: number, h: number, mat: () => Material): Build => () => group(...Array.from({ length: n }, (_, i) => { const m = mesh(disc({ r, h, seg: 40, rings: 6, bevel: 1, top: (x, z) => 0.02 * fbm3(x * 5 + i, 1, z * 5), bottom: (x, z) => 0.02 * fbm3(x * 5 + i, 1, z * 5) }), mat()); m.position.set((i % 2) * 0.02, h * (i + 0.5) + 0.01, (i % 3) * 0.015); m.rotation.y = i * 1.3; return m; }));
const spaghetti: Build = () => { const r = rng(3), list: Geo[] = []; for (let i = 0; i < 70; i++) { const a = i * 2.4, d = Math.sqrt(i / 70) * 0.13; list.push(at(new THREE.CylinderGeometry(0.01, 0.01, 1, 4), Math.cos(a) * d, 0.5, Math.sin(a) * d, (r() - 0.5) * 0.12, 0, (r() - 0.5) * 0.12)); } return group(mesh(paint(merge(list), hex(0xefca78)), M.soft()), mesh(paint(new THREE.TorusGeometry(0.135, 0.02, 8, 24).rotateX(Math.PI / 2).translate(0, 0.5, 0) as Geo, hex(0xac1936)), M.soft())); };
const chocolate: Build = () => { const list: Geo[] = [box(0.72, 0.05, 0.46, 0.01, 2)]; for (let i = 0; i < 4; i++) for (let j = 0; j < 3; j++) list.push(box(0.155, 0.04, 0.13, 0.02, 3).translate(-0.265 + i * 0.177, 0.04, -0.15 + j * 0.15) as Geo); const m = mesh(paint(merge(list), hex(0x3b1c0e)), M.skin()); m.rotation.x = 1.15; m.position.y = 0.24; return group(m); };
const T = (id: 'pao' | 'tcorn' | 'twheat' | 'pita') => () => M.baked(id, { pao: tex.breadSlice, tcorn: tex.tortillaCorn, twheat: tex.tortillaWheat, pita: tex.pitaSkin }[id]());
import * as tex from './textures';

export const PANTRY_MODELS = {
  morango: heap('morango', 7, 0.36, 0.32), banana: bananas, abacate: avocado, limao: heapOf(round(0x5c9a2c, 0x84ba45, 0.2, 0.94)), 'limao-siciliano': heapOf(round(0xf0bd1c, 0xf9d54e, 0.2, 1.14)), acai: bag('Açaí', 0x3d1240, 0x5d2460),
  manjericao: bunch('manjericao', 12, 0.3), coentro: bunch('coentro', 11, 0.42), salsinha: bunch('salsinha', 11, 0.42), hortela: bunch('hortela', 9, 0.4), cebolinha: chives(), endro: bunch('endro', 9, 0.42), repolho: cabbage, brocolis: from('brocolis', 0.95),
  tomate: heapOf(from('tomate-inteiro', 0.44), 0.27, 0.23), 'tomate-cereja': heap('tomate-cereja', 9, 0.32, 0.32), cebola: round(0xd9973f, 0xeec27c, 0.34, 0.9, 0.16, 16), 'cebola-roxa': round(0x7a1d50, 0xa84a7c, 0.34, 0.9, 0.16, 16), alho: garlic, pepino: root(1.05, 0.14, 0.13, 0x2f6a24, 0x4d8c36, false, 0.03), cenoura: root(1.0, 0.13, 0.035, 0xee7a1a, 0xf8a040, true),
  'pimentao-verde': pepper(0x3a7d22, 0x5fa238), 'pimentao-vermelho': pepper(0xb8150f, 0xdd3a22), milho: corn, jalapeno: root(0.6, 0.1, 0.05, 0x2f7a26, 0x55a03a, false, 0.05), cogumelo: mushrooms, gengibre: ginger(),
  leite: carton('Leite', 0xf4f1ea), manteiga: brick(0xffe28c, 0xf8d066, 0.62, 0.26, 0.34, 0.006, M.skin), 'creme-leite': carton('Creme de leite', 0xe9dfcb, 0.36, 0.62), 'creme-azedo': tub('Creme azedo', 0xf5f2ec, 0x7aa0b4), 'queijo-coalho': brick(0xfaf0cf, 0xf0dfae, 0.66, 0.3, 0.42), mucarela: brick(0xfdf5da, 0xf6e6b2, 0.6, 0.34, 0.4), bufala: from('bufala-inteira', 0.78), parmesao: wedge(0xf0d78e, 0xb8863a), ricota: brick(0xfffcf4, 0xf2ecde, 0.56, 0.36, 0.56, 0.06), feta: brick(0xfffdf8, 0xeee7d8, 0.6, 0.28, 0.44, 0.04), iogurte: tub('Iogurte grego', 0xfbf8f1, 0x2f6f96),
  arroz: bag('Arroz', 0xf7f0e0, 0xe6dcc6), 'arroz-japones': bag('Arroz japonês', 0xfaf6ea, 0xe9e2d0), 'feijao-carioca': jar('Feijão-carioca', 0xb07a4e, 0x7a4726), 'feijao-preto': jar('Feijão-preto', 0x1d1114, 0x3a2226), 'grao-de-bico': jar('Grão-de-bico', 0xe5c07a, 0xc99a55), flocao: bag('Flocão', 0xf4bd34, 0xd99a1c), 'goma-tapioca': bag('Tapioca', 0xffffff, 0xeee9dd), farinha: bag('Farinha', 0xefe3cc, 0xd9c8a8), amido: carton('Amido', 0xf0b429, 0.42, 0.6, false), granola: jar('Granola', 0xb9793a, 0xe0b676), gergelim: jar('Gergelim', 0xf0dcae, 0xd6b878, 0x2b2419, 0.24, 0.62), nozes: heap('nozes', 6, 0.36, 0.28), pinoli: jar('Pinoli', 0xf3dfae, 0xd9b06a, 0x2b2419, 0.24, 0.62),
  espaguete: spaghetti, penne: jar('Penne', 0xecc772, 0xd6a548), 'macarrao-yakisoba': bag('Yakisoba', 0xe2b45e, 0xc58f3a), 'pao-rustico': loaf, pita: stack(4, 0.4, 0.055, T('pita')), 'tortilha-milho': stack(8, 0.38, 0.028, T('tcorn')), 'tortilha-trigo': stack(8, 0.42, 0.028, T('twheat')),
  ovo: eggs, tofu: brick(0xfdf7ea, 0xf1e8d4, 0.62, 0.34, 0.44, 0.008, M.cream), frango: chicken,
  sal: spice('Sal', 0xffffff), pimenta: spice('Pimenta', 0x2c2320), azeite: bottle('Azeite', 0x6f7a1c), oleo: bottle('Óleo', 0xe3b832, 0xc9a45c), oregano: spice('Orégano', 0x6b7a3c), cominho: spice('Cominho', 0xa9763a), paprica: spice('Páprica', 0xb5371a), chili: spice('Chili', 0x9c1f12), louro: spice('Louro', 0x7d8c4e), tomilho: bunch('tomilho', 9, 0.42), canela: spice('Canela', 0x8f4f24), baunilha: bottle('Baunilha', 0x2f160c, 0x2b2419, 0.13, 0.72), shoyu: bottle('Shoyu', 0x1d0d08, 0xac1936), vinagre: bottle('Vinagre', 0xe9ddab, 0x526447), 'vinagre-arroz': bottle('Vinagre de arroz', 0xf1e8c4, 0xac1936), mirin: bottle('Mirin', 0xe0b662, 0x2b2419), dashi: carton('Dashi', 0x2b3546, 0.4, 0.56, false), mostarda: jar('Mostarda', 0xd9a520, 0xc48c14, 0x2b2419, 0.26, 0.5), 'oleo-gergelim': bottle('Gergelim', 0x7a3f10, 0xc9a45c, 0.15, 0.86),
  acucar: jar('Açúcar', 0xffffff, 0xf0ebe0), mel: jar('Mel', 0xe0900f, 0xc87408), chocolate, azeitona: jar('Azeitonas', 0x3a1c2c, 0x5a3040), maionese: jar('Maionese', 0xfbf3d2, 0xf4e7b4, 0x2f6f96, 0.28, 0.66), nori: bag('Nori', 0x14281c, 0x0b1a12), wakame: bag('Wakame', 0x27402a, 0x1a2e20), umeboshi: jar('Umeboshi', 0xb03548, 0x8a1f34, 0x2b2419, 0.26, 0.5), agua: bottle('Água', 0xcfe6ee),
} satisfies Record<IngredientId, Build>;

function heapOf(b: Build, dx = 0.22, dz = 0.2): Build { return () => { const a = b(), g = group(a); a.position.set(-dx, a.position.y, dz * 0.4); const c = b(); c.position.set(dx, c.position.y, dz * 0.5); c.rotation.y = 2; const d = b(); d.position.set(0, d.position.y, -dz); d.rotation.y = 4; g.add(c, d); return g; }; }
function chives(): Build { return () => { const r = rng(5), l: Geo[] = []; for (let i = 0; i < 26; i++) { const a = i * 2.4, d = Math.sqrt(i / 26); l.push(paint(tube([V(Math.cos(a) * d * 0.05, 0, Math.sin(a) * d * 0.05), V(Math.cos(a) * d * 0.05, 0.4, Math.sin(a) * d * 0.05), V(Math.cos(a) * d * 0.24, 0.86 + r() * 0.16, Math.sin(a) * d * 0.24)], 0.015, 10, 5), (_x, y) => mix(hex(0xe6f0c8), hex(0x4f9030), y * 2.6))); } return mesh(merge(l), M.skin()); }; }
function ginger(): Build { return () => { const l = [[0, 0.14, 0, 0.3, 0.14, 0.16, 0], [0.22, 0.24, 0.02, 0.18, 0.11, 0.12, 0.9], [-0.2, 0.2, 0.06, 0.17, 0.11, 0.12, -0.8], [-0.28, 0.1, -0.02, 0.16, 0.1, 0.1, 0.2]].map(([x, y, z, a, b, c, rz]) => at(paint(roughen(ball(a, b, c, 18, 12), 0.03, 7, 2), (u, v, w) => mix(hex(0xd9b47c), hex(0xb98a50), 0.4 + noise3(u * 20, v * 5, w * 5))), x, y, z, 0, 0, rz)); return mesh(merge(l), M.dry()); }; }

const cache = new Map<string, THREE.Object3D>();
/** Item normalizado: base em y = 0, cabe em uma caixa de lado 1. */
export function pantryModel(id: IngredientId): THREE.Object3D {
  let o = cache.get(id);
  if (!o) {
    const raw = PANTRY_MODELS[id](), b = new THREE.Box3().setFromObject(raw), s = b.getSize(new THREE.Vector3()), k = 1 / Math.max(s.x, s.y * 0.92, s.z * 0.9);
    const c = b.getCenter(new THREE.Vector3()); raw.position.set(raw.position.x - c.x, raw.position.y - b.min.y, raw.position.z - c.z);
    o = new THREE.Group(); const inner = new THREE.Group(); inner.add(raw); inner.scale.setScalar(k); o.add(inner);
    o.traverse((m) => { if ((m as THREE.Mesh).isMesh) { m.castShadow = true; m.receiveShadow = true; } });
    o.name = INGREDIENTS[id].name; cache.set(id, o);
  }
  return o.clone();
}
