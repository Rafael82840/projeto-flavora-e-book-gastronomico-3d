/** Louças e suportes. Cada um informa a altura interna, usada pela física e pelos cremes. */
import * as THREE from 'three';
import { box, deform, lathe, merge, paint, hex, type Geo } from './geometry';
import { fbm3, smooth } from '../utils/random';
import { M, type Material } from './materials';

export interface Vessel {
  object: THREE.Object3D;
  /** Altura da superfície interna por distância do centro. */
  floor: (r: number) => number;
  /** Raio interno na altura y (o inverso de floor). */
  radiusAt: (y: number) => number;
  /** Raio útil para dispor alimentos. */
  inner: number;
  top: number;
  /** Tábuas e pedras retangulares: sem borda circular. */
  wide?: boolean;
}

const mesh = (g: Geo, m: Material) => { const o = new THREE.Mesh(g, m); o.name = 'louca'; return o; };

/** Louça de revolução: a parede interna segue floor(r), a externa acompanha com espessura. */
function turned(floor: (r: number) => number, R: number, thick: number, foot: number, mat: Material, seg = 96, warp = 0): Vessel {
  const pts: [number, number][] = [], n = 40;
  for (let i = 0; i <= n; i++) { const r = (i / n) * R; pts.push([Math.max(1e-4, r), floor(r)]); }
  const top = floor(R);
  for (let i = 1; i < 6; i++) { const a = (i / 6) * Math.PI; pts.push([R + (1 - Math.cos(a)) * thick * 0.5, top + Math.sin(a) * thick * 0.42]); }
  for (let i = n; i >= 0; i--) {
    const r = (i / n) * R;
    if (r < foot) break;
    pts.push([r + thick * smooth(foot * 0.8, R, r), Math.max(0.035, floor(r) - thick * (1.1 - 0.2 * (r / R)))]);
  }
  pts.push([foot * 0.98, 0.0], [foot * 0.86, 0.0], [foot * 0.82, 0.03], [1e-4, 0.03]);
  // Lathe espera o perfil de baixo para cima por fora; aqui invertido para as normais saírem.
  const g = lathe(pts.reverse(), seg);
  if (warp) deform(g, (v) => { const d = Math.hypot(v.x, v.z); v.y += warp * fbm3(v.x * 1.3, 3, v.z * 1.3) * d; });
  const radiusAt = (y: number) => {
    let lo = 0, hi = R;
    for (let i = 0; i < 24; i++) { const m = (lo + hi) / 2; if (floor(m) < y) lo = m; else hi = m; }
    return hi;
  };
  return { object: mesh(g, mat), floor: (r) => floor(Math.min(r, R)), radiusAt, inner: R, top };
}

const flatTop = (object: THREE.Object3D, y: number, inner: number): Vessel => ({ object, floor: () => y, radiusAt: () => inner, inner, top: y, wide: true });

const bowlFloor = (R: number, H: number, p = 2.5, base = 0.07) => (r: number) => base + (H - base) * Math.pow(Math.min(1, r / R), p);

export const VESSELS = {
  /** Tigela escura de cerâmica rústica. */
  bowlDark: () => turned(bowlFloor(0.92, 0.6), 0.92, 0.06, 0.42, M.stoneware('dark', ['#1d1b1c', '#34302f', '#26211f']), 96, 0.012),
  bowlCream: () => turned(bowlFloor(0.98, 0.56), 0.98, 0.055, 0.46, M.stoneware('cream', ['#e9dcc4', '#f6eddb', '#dccbb0']), 96, 0.01),
  bowlBlue: () => turned(bowlFloor(1, 0.52, 2.8), 1, 0.055, 0.48, M.stoneware('blue', ['#dfe7ea', '#f4f3ec', '#8fb0c4']), 96, 0.01),
  /** Tigela funda japonesa. */
  donburi: () => turned(bowlFloor(0.94, 0.72, 2.3), 0.94, 0.05, 0.4, M.stoneware('ink', ['#1c2330', '#2b3546', '#141922'])),
  small: () => turned(bowlFloor(0.78, 0.46, 2.4), 0.78, 0.045, 0.34, M.stoneware('ink', ['#1c2330', '#2b3546', '#141922'])),
  plate: () => turned((r) => 0.055 + 0.12 * smooth(0.95, 1.4, r) , 1.38, 0.045, 0.78, M.porcelain()),
  plateStone: () => turned((r) => 0.055 + 0.13 * smooth(0.9, 1.38, r), 1.36, 0.055, 0.76, M.stoneware('sand', ['#cdbb9c', '#e2d3b7', '#b8a382']), 96, 0.008),
  plateDark: () => turned((r) => 0.055 + 0.12 * smooth(0.9, 1.38, r), 1.36, 0.055, 0.76, M.stoneware('dark', ['#1d1b1c', '#34302f', '#26211f']), 96, 0.008),
  /** Prato fundo com aba, para massas. */
  pasta: () => turned((r) => 0.05 + 0.2 * smooth(0.6, 0.92, r) + 0.05 * smooth(0.9, 1.45, r), 1.45, 0.045, 0.62, M.porcelain()),
  clay: () => turned(bowlFloor(0.88, 0.42, 3), 0.88, 0.07, 0.5, M.terracotta(), 96, 0.015),
  ramekin: () => {
    const v = turned(bowlFloor(0.66, 0.5, 7), 0.66, 0.05, 0.56, M.porcelain(), 128);
    deform((v.object as THREE.Mesh).geometry, (p) => {
      const d = Math.hypot(p.x, p.z), a = Math.atan2(p.z, p.x);
      if (d > 0.69 && p.y < 0.42 && p.y > 0.04) { const k = 1 + 0.018 * Math.cos(a * 32); p.x *= k; p.z *= k; }
    });
    return v;
  },
  molcajete: () => {
    const v = turned(bowlFloor(0.86, 0.62, 2.3, 0.2), 0.86, 0.13, 0.5, M.basalt(), 72, 0.03);
    const legs = [0, 1, 2].map((i) => {
      const a = i * 2.094 + 0.5, g = new THREE.CylinderGeometry(0.16, 0.1, 0.36, 12);
      return g.translate(Math.cos(a) * 0.52, 0.1, Math.sin(a) * 0.52) as Geo;
    });
    const group = new THREE.Group();
    v.object.position.y = 0;
    group.add(v.object, mesh(merge(legs), M.basalt()));
    return { ...v, object: group };
  },
  /** Taça baixa de vidro. */
  glass: () => {
    const floor = (r: number) => 0.34 + 0.72 * Math.pow(Math.min(1, r / 0.7), 3.2);
    const pts: [number, number][] = [];
    for (let i = 0; i <= 30; i++) { const r = (i / 30) * 0.7; pts.push([Math.max(1e-4, r), floor(r)]); }
    pts.push([0.715, 1.07]);
    for (let i = 30; i >= 4; i--) { const r = (i / 30) * 0.7; pts.push([r + 0.022, floor(r) - 0.03]); }
    pts.push([0.09, 0.28], [0.055, 0.2], [0.055, 0.1], [0.12, 0.045], [0.46, 0.018], [0.47, 0], [1e-4, 0]);
    const g = lathe(pts.reverse(), 72);
    const o = mesh(g, M.glass()); o.renderOrder = 5;
    const radiusAt = (y: number) => 0.7 * Math.pow(Math.max(0, Math.min(1, (y - 0.34) / 0.72)), 1 / 3.2);
    return { object: o, floor, radiusAt, inner: 0.7, top: 1.06 };
  },
  board: () => {
    const g = box(3, 0.14, 1.9, 0.06, 8);
    const uv = g.attributes.uv as THREE.BufferAttribute, p = g.attributes.position;
    for (let i = 0; i < p.count; i++) uv.setXY(i, p.getX(i) / 3 + 0.5, p.getZ(i) / 3 + 0.5);
    return flatTop(mesh(g.translate(0, 0.07, 0) as Geo, M.wood()), 0.14, 0.95);
  },
  slate: () => {
    const g = box(2.9, 0.08, 1.7, 0.02, 6);
    deform(g, (v) => { v.x += 0.02 * fbm3(v.x * 3, v.y * 9, v.z * 6); v.z += 0.03 * fbm3(v.z * 3 + 4, v.y * 9, v.x * 5); });
    const uv = g.attributes.uv as THREE.BufferAttribute, p = g.attributes.position;
    for (let i = 0; i < p.count; i++) uv.setXY(i, p.getX(i) / 3 + 0.5, p.getZ(i) / 3 + 0.5);
    return flatTop(mesh(g.translate(0, 0.04, 0) as Geo, M.slate()), 0.08, 0.85);
  },
  tray: () => {
    const g = box(2.7, 0.1, 1.25, 0.04, 6);
    return flatTop(mesh(g.translate(0, 0.05, 0) as Geo, M.stoneware('ink', ['#1c2330', '#2b3546', '#141922'])), 0.1, 0.62);
  },
} satisfies Record<string, () => Vessel>;
export type VesselId = keyof typeof VESSELS;

/* ── Talheres ─────────────────────────────────────────── */
export function chopsticks(): THREE.Object3D {
  const one = () => {
    const g = box(0.05, 0.05, 2.5, 0.015, 3);
    deform(g, (v) => { const k = 0.55 + 0.45 * ((v.z + 1.25) / 2.5); v.x *= k; v.y *= k; });
    return paint(g, (_x, _y, z) => (z > 1.02 ? hex(0xc89a4a) : hex(0x8f1626)));
  };
  const a = one(), b = one();
  b.rotateY(0.07); b.translate(0.13, 0, 0.02);
  return mesh(merge([a, b]), M.skin());
}
