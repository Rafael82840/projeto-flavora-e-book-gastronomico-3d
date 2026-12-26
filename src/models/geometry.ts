/** Construtores de geometria reutilizados por todos os alimentos e louças. */
import * as THREE from 'three';
import { mergeGeometries, mergeVertices } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { fbm3, noise3 } from '../utils/random';

export type Geo = THREE.BufferGeometry;
export type ColorFn = (x: number, y: number, z: number, i: number) => THREE.Color;
const _c = new THREE.Color();
export const hex = (h: number) => new THREE.Color(h);
/** Mistura para uso em funções de cor. Devolve um objeto reaproveitado. */
export const mix = (a: THREE.Color, b: THREE.Color, t: number) => _c.copy(a).lerp(b, t < 0 ? 0 : t > 1 ? 1 : t);

export function paint(g: Geo, color: THREE.Color | ColorFn): Geo {
  const p = g.attributes.position;
  const a = new Float32Array(p.count * 3);
  for (let i = 0; i < p.count; i++) {
    const c = typeof color === 'function' ? color(p.getX(i), p.getY(i), p.getZ(i), i) : color;
    a[i * 3] = c.r; a[i * 3 + 1] = c.g; a[i * 3 + 2] = c.b;
  }
  g.setAttribute('color', new THREE.BufferAttribute(a, 3));
  return g;
}

/** Une vértices de emenda e recalcula normais suaves. */
export function weld(g: Geo): Geo {
  g.deleteAttribute('normal');
  g.deleteAttribute('uv');
  const w = mergeVertices(g, 1e-4);
  w.computeVertexNormals();
  return w;
}

export function deform(g: Geo, fn: (v: THREE.Vector3, i: number) => void): Geo {
  const p = g.attributes.position as THREE.BufferAttribute;
  const v = new THREE.Vector3();
  for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i); fn(v, i); p.setXYZ(i, v.x, v.y, v.z); }
  p.needsUpdate = true;
  g.computeVertexNormals();
  return g;
}

/** Empurra cada vértice na direção do centro para fora, com ruído. */
export function roughen(g: Geo, amp: number, freq: number, seed = 0, octaves = 2): Geo {
  return deform(g, (v) => {
    const n = fbm3(v.x * freq + seed, v.y * freq + seed * 1.7, v.z * freq - seed, octaves);
    v.multiplyScalar(1 + (n * amp) / Math.max(0.05, v.length()));
  });
}

export function merge(list: Geo[]): Geo {
  const ready = list.map((g) => {
    const out = g.index ? g : g.setIndex([...Array(g.attributes.position.count).keys()]);
    for (const k of Object.keys(out.attributes)) if (!['position', 'normal', 'color', 'uv'].includes(k)) out.deleteAttribute(k);
    if (!out.attributes.normal) out.computeVertexNormals();
    return out;
  });
  const uv = ready.every((g) => g.attributes.uv), color = ready.some((g) => g.attributes.color);
  for (const g of ready) {
    if (!uv) g.deleteAttribute('uv');
    if (color && !g.attributes.color) paint(g, hex(0xffffff));
  }
  const m = mergeGeometries(ready, false);
  if (!m) throw new Error('Geometrias incompatíveis');
  return m;
}

const _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _e = new THREE.Euler();
export function at(g: Geo, x: number, y: number, z: number, rx = 0, ry = 0, rz = 0, s: number | [number, number, number] = 1): Geo {
  const k = typeof s === 'number' ? [s, s, s] : s;
  _m.compose(new THREE.Vector3(x, y, z), _q.setFromEuler(_e.set(rx, ry, rz)), new THREE.Vector3(k[0], k[1], k[2]));
  return g.applyMatrix4(_m);
}

export function ball(rx: number, ry: number, rz: number, w = 16, h = 12): Geo {
  return weld(new THREE.SphereGeometry(1, w, h)).scale(rx, ry, rz).applyMatrix4(new THREE.Matrix4());
}

/** Caixa de cantos arredondados de verdade: r é o raio do canto. */
export function box(w: number, h: number, d: number, r: number, seg = 4): Geo {
  const g = new THREE.BoxGeometry(2, 2, 2, seg, seg, seg);
  const p = g.attributes.position as THREE.BufferAttribute, n = g.attributes.normal as THREE.BufferAttribute;
  const hw = w / 2, hh = h / 2, hd = d / 2;
  const v = new THREE.Vector3(), inner = new THREE.Vector3();
  // Concentra as divisões perto dos cantos para o arredondado ficar liso.
  const spread = (t: number, half: number) => {
    const k = Math.min(1, r / half), a = Math.abs(t);
    const edge = seg > 2 ? 1 - 2 / seg : 0;
    const s = a <= edge ? (edge ? (a / edge) * (1 - k) : 0) : 1 - k + ((a - edge) / (1 - edge)) * k;
    return Math.sign(t) * s * half;
  };
  for (let i = 0; i < p.count; i++) {
    v.set(spread(p.getX(i), hw), spread(p.getY(i), hh), spread(p.getZ(i), hd));
    inner.set(
      THREE.MathUtils.clamp(v.x, -(hw - r), hw - r),
      THREE.MathUtils.clamp(v.y, -(hh - r), hh - r),
      THREE.MathUtils.clamp(v.z, -(hd - r), hd - r));
    v.sub(inner);
    if (v.lengthSq() > 1e-12) v.normalize(); else v.fromBufferAttribute(n, i);
    n.setXYZ(i, v.x, v.y, v.z);
    p.setXYZ(i, inner.x + v.x * r, inner.y + v.y * r, inner.z + v.z * r);
  }
  return g;
}

export interface DiscOptions {
  /** Raio por ângulo. */
  r: number | ((a: number) => number);
  h: number;
  seg?: number; rings?: number;
  /** Arredondamento da borda, 0 a 1. */
  bevel?: number;
  /** Altura extra da face de cima e de baixo por posição (x, z). */
  top?: (x: number, z: number, rho: number, a: number) => number;
  bottom?: (x: number, z: number, rho: number, a: number) => number;
}

/** Fatia genérica com faces planas (uv projetado) e borda arredondada. */
export function disc(o: DiscOptions): Geo {
  const seg = o.seg ?? 32, rings = o.rings ?? 4, bevel = o.bevel ?? 0.5;
  const R = typeof o.r === 'number' ? () => o.r as number : o.r;
  const max = Math.max(...Array.from({ length: seg }, (_, i) => R((i / seg) * Math.PI * 2)));
  const pos: number[] = [], uv: number[] = [], idx: number[] = [];
  const profile: [number, number, 1 | -1][] = [];
  const hb = o.h / 2;
  // Do centro de cima até o centro de baixo.
  for (let i = 0; i <= rings; i++) profile.push([(i / rings) * (1 - 0.001) * (1 - (bevel * hb) / max), 1, 1]);
  const steps = 3;
  for (let i = 1; i < steps * 2; i++) {
    const a = (i / (steps * 2)) * Math.PI;
    profile.push([1 - ((1 - Math.sin(a)) * bevel * hb) / max, Math.cos(a), a < Math.PI / 2 ? 1 : -1]);
  }
  for (let i = rings; i >= 0; i--) profile.push([(i / rings) * (1 - 0.001) * (1 - (bevel * hb) / max), -1, -1]);
  const cols = seg + 1;
  for (const [rho, y, side] of profile) for (let j = 0; j <= seg; j++) {
    const a = (j / seg) * Math.PI * 2, r = R(a) * rho;
    const x = Math.cos(a) * r, z = Math.sin(a) * r;
    const extra = side > 0 ? o.top?.(x, z, rho, a) ?? 0 : o.bottom?.(x, z, rho, a) ?? 0;
    pos.push(x, y * hb + extra, z);
    uv.push(0.5 + x / max / 2, 0.5 + z / max / 2);
  }
  for (let i = 0; i < profile.length - 1; i++) for (let j = 0; j < seg; j++) {
    const a = i * cols + j, b = a + 1, c = a + cols, d = c + 1;
    idx.push(a, b, c, b, d, c);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(idx);
  g.computeVertexNormals();
  smoothSeam(g, cols, profile.length);
  return g;
}

/** Iguala as normais da primeira e da última coluna de uma grade fechada. */
function smoothSeam(g: Geo, cols: number, rows: number) {
  const n = g.attributes.normal as THREE.BufferAttribute;
  const a = new THREE.Vector3(), b = new THREE.Vector3();
  for (let i = 0; i < rows; i++) {
    const p = i * cols, q = p + cols - 1;
    a.fromBufferAttribute(n, p).add(b.fromBufferAttribute(n, q)).normalize();
    n.setXYZ(p, a.x, a.y, a.z); n.setXYZ(q, a.x, a.y, a.z);
  }
}

/** Dobra uma peça plana (no plano xz) em torno do eixo x, como um taco. */
export function fold(g: Geo, radius: number, angle: number, squash = 1): Geo {
  const half = angle / 2;
  return deform(g, (v) => {
    const s = v.z, t = v.y;
    const phi = THREE.MathUtils.clamp(s / radius, -half, half);
    const over = s - phi * radius;
    const cz = radius * Math.sin(phi) + over * Math.cos(phi), cy = radius * (1 - Math.cos(phi)) + over * Math.sin(phi) * Math.sign(1);
    v.y = cy + t * Math.cos(phi);
    v.z = (cz - t * Math.sin(phi)) * squash;
  });
}

export function lathe(points: [number, number][], seg = 64): Geo {
  return new THREE.LatheGeometry(points.map(([x, y]) => new THREE.Vector2(x, y)), seg);
}

/** Superfície circular com altura por posição: cremes, caldos, montes. */
export function surface(radius: number, height: (x: number, z: number, rho: number, a: number) => number, rings = 28, seg = 72): Geo {
  const pos: number[] = [], uv: number[] = [], idx: number[] = [];
  const cols = seg + 1;
  for (let i = 0; i <= rings; i++) for (let j = 0; j <= seg; j++) {
    const rho = i / rings, a = (j / seg) * Math.PI * 2;
    const x = Math.cos(a) * rho * radius, z = Math.sin(a) * rho * radius;
    pos.push(x, height(x, z, rho, a), z);
    uv.push(0.5 + (Math.cos(a) * rho) / 2, 0.5 + (Math.sin(a) * rho) / 2);
  }
  for (let i = 0; i < rings; i++) for (let j = 0; j < seg; j++) {
    const a = i * cols + j, b = a + 1, c = a + cols, d = c + 1;
    idx.push(a, b, c, b, d, c);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(idx);
  g.computeVertexNormals();
  smoothSeam(g, cols, rings + 1);
  return g;
}

export function tube(points: THREE.Vector3[], radius: number, seg = 40, radial = 6, closed = false, taper?: (t: number) => number): Geo {
  const curve = new THREE.CatmullRomCurve3(points, closed, 'centripetal');
  const g = new THREE.TubeGeometry(curve, seg, radius, radial, closed);
  if (taper) {
    const p = g.attributes.position as THREE.BufferAttribute;
    const c = new THREE.Vector3(), v = new THREE.Vector3();
    for (let i = 0; i <= seg; i++) {
      curve.getPointAt(i / seg, c);
      const k = taper(i / seg);
      for (let j = 0; j <= radial; j++) {
        const n = i * (radial + 1) + j;
        v.fromBufferAttribute(p, n).sub(c).multiplyScalar(k).add(c);
        p.setXYZ(n, v.x, v.y, v.z);
      }
    }
    g.computeVertexNormals();
  }
  return g;
}

export interface LeafOptions {
  length: number; width: number;
  /** Largura relativa ao longo do comprimento, 0 a 1. */
  shape?: (t: number) => number;
  curl?: number; cup?: number; pucker?: number; serrate?: number; seg?: number;
}

/** Folha com curvatura, sulco central e bojo entre as nervuras. Base na origem, ponta em +z. */
export function leaf(o: LeafOptions): Geo {
  const L = o.seg ?? 18, W = 10;
  const shape = o.shape ?? ((t) => Math.pow(Math.sin(Math.PI * Math.pow(t, 0.72)), 0.85));
  const g = new THREE.PlaneGeometry(1, 1, W, L);
  const p = g.attributes.position as THREE.BufferAttribute, uv = g.attributes.uv as THREE.BufferAttribute;
  for (let i = 0; i < p.count; i++) {
    const s = p.getX(i) * 2, t = p.getY(i) + 0.5;
    const half = (o.width / 2) * shape(t) * (1 + (o.serrate ?? 0) * (Math.abs(((t * 11) % 1) - 0.5) - 0.25) * Math.abs(s));
    const vein = Math.sin((t * 6.5 - Math.abs(s) * 1.1) * Math.PI);
    const y = (o.cup ?? 0.3) * half * s * s + (o.curl ?? 0.2) * o.length * -(t * t) +
      (o.pucker ?? 0.03) * o.length * vein * vein * (1 - Math.abs(s)) * Math.min(1, Math.abs(s) * 4);
    p.setXYZ(i, s * half, y, t * o.length);
    uv.setXY(i, (s + 1) / 2, t);
  }
  flip(g);
  g.computeVertexNormals();
  return g;
}

/** Inverte o lado visível de uma malha. */
export function flip(g: Geo): Geo {
  const ix = g.index!;
  for (let i = 0; i < ix.count; i += 3) { const t = ix.getX(i); ix.setX(i, ix.getX(i + 1)); ix.setX(i + 1, t); }
  return g;
}

/** Curva levemente irregular em espiral, usada por massas e fios. */
export function swirl(turns: number, r0: number, r1: number, y0: number, y1: number, wobble: number, seed: number, n = 40): THREE.Vector3[] {
  return Array.from({ length: n }, (_, i) => {
    const t = i / (n - 1), a = t * turns * Math.PI * 2 + seed * 2.4;
    const r = r0 + (r1 - r0) * t + noise3(t * 6, seed, 1) * wobble;
    return new THREE.Vector3(Math.cos(a) * r, y0 + (y1 - y0) * t + noise3(t * 7, seed, 9) * wobble * 0.6, Math.sin(a) * r);
  });
}
