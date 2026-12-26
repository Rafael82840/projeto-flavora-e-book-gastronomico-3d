/**
 * Peças: porções de alimento usadas nos pratos, nas partículas e na abertura.
 * Cada peça é uma geometria única com um material, pronta para instanciamento.
 */
import * as THREE from 'three';
import { fbm3, noise3, range, rng, smooth } from '../utils/random';
import { at, ball, box, deform, disc, flip, fold, hex, leaf, merge, mix, paint, roughen, tube, weld, type Geo } from './geometry';
import { M, type Material } from './materials';
import * as T from './textures';

export interface Piece {
  geo: Geo;
  mat: Material;
  /** Raio de colisão usado pela física. */
  r: number;
  /** Peças achatadas deitam sobre a superfície. */
  flat?: boolean;
}

const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);

/* ── Morango ─────────────────────────────────────────────── */
const berry = (t: number) => 0.6 * Math.pow(Math.sin(Math.PI * Math.min(1, t * 0.93 + 0.07)), 0.6) * (1.12 - 0.52 * t);
const seedSpots = Array.from({ length: 84 }, (_, i) => {
  const t = 0.1 + 0.82 * ((i + 0.5) / 84), a = i * 2.39996;
  return { t, a };
});
function strawberryBody(phi = Math.PI * 2, w = 40, h = 28): Geo {
  const g = new THREE.SphereGeometry(1, w, h, 0, phi);
  const uv = g.attributes.uv as THREE.BufferAttribute, p = g.attributes.position as THREE.BufferAttribute;
  const red = hex(0xb80f1e), deep = hex(0x8e0716), pale = hex(0xe85a50);
  for (let i = 0; i < p.count; i++) {
    const t = 1 - uv.getY(i), a = uv.getX(i) * phi;
    let r = berry(t);
    for (const s of seedSpots) {
      const dt = (t - s.t) * 1.5, da = Math.atan2(Math.sin(a - s.a), Math.cos(a - s.a)) * r;
      const d = dt * dt + da * da;
      if (d < 0.004) r -= 0.022 * (1 - d / 0.004);
    }
    p.setXYZ(i, -Math.cos(a) * r, 0.72 - t * 1.5, Math.sin(a) * r);
  }
  g.computeVertexNormals();
  paint(g, (_x, y) => mix(y > 0.45 ? red : deep, y > 0.45 ? pale : red, y > 0.45 ? smooth(0.5, 0.78, y) : smooth(-0.8, 0.1, y)));
  return phi >= 6.28 ? smoothNormalsAtSeam(g, w, h) : g;
}
function smoothNormalsAtSeam(g: Geo, w: number, h: number): Geo {
  const n = g.attributes.normal as THREE.BufferAttribute, a = V(0, 0, 0), b = V(0, 0, 0);
  for (let i = 0; i <= h; i++) {
    const p = i * (w + 1), q = p + w;
    a.fromBufferAttribute(n, p).add(b.fromBufferAttribute(n, q)).normalize();
    n.setXYZ(p, a.x, a.y, a.z); n.setXYZ(q, a.x, a.y, a.z);
  }
  return g;
}
function strawberrySeeds(filter: (a: number) => boolean): Geo[] {
  const col = hex(0xdba33a);
  return seedSpots.filter((s) => filter(s.a % (Math.PI * 2))).map((s) => {
    const r = berry(s.t) - 0.008, y = 0.72 - s.t * 1.5;
    const g = paint(new THREE.SphereGeometry(1, 5, 4), col);
    return at(g, -Math.cos(s.a) * r, y, Math.sin(s.a) * r, 0, s.a, 0, [0.013, 0.036, 0.022]);
  });
}
function calyx(y: number, n = 9, size = 0.46): Geo[] {
  const green = hex(0x4e8b2c), tip = hex(0x7db34a);
  const out: Geo[] = [];
  for (let i = 0; i < n; i++) {
    const g = leaf({ length: size * (0.85 + (i % 3) * 0.12), width: size * 0.4, curl: i % 2 ? 0.25 : -0.12, cup: 0.5, seg: 7, shape: (t) => Math.sin(Math.PI * Math.pow(t, 0.55)) * 0.95 });
    paint(g, (_x, _y, z) => mix(green, tip, z / size));
    out.push(at(g, 0, y, 0, 0.12, (i / n) * Math.PI * 2, 0));
  }
  const stem = paint(tube([V(0, y, 0), V(0.02, y + 0.12, 0), V(0.07, y + 0.26, 0.02)], 0.028, 8, 6), green);
  return [...out, stem];
}
function strawberryHalf(withLeaf: boolean): Geo {
  const body = strawberryBody(Math.PI, 22, 26);
  const cap = new THREE.PlaneGeometry(1, 1, 16, 26);
  const p = cap.attributes.position as THREE.BufferAttribute;
  const red = hex(0xd0202c), pink = hex(0xf47c78), white = hex(0xfff0e6);
  const cols: THREE.Color[] = [];
  for (let i = 0; i < p.count; i++) {
    const s = p.getX(i) * 2, t = 0.5 - p.getY(i), r = berry(Math.max(0.001, Math.min(0.999, t)));
    p.setXYZ(i, s * r, 0.72 - t * 1.5, 0);
    const core = Math.hypot(s * 1.1, (t - 0.42) * 1.5), streak = 0.12 * Math.sin(Math.atan2(t - 0.42, s) * 26);
    const c = new THREE.Color();
    if (core < 0.34 + streak * 0.5) c.copy(white).lerp(pink, smooth(0.1, 0.34, core)); else c.copy(pink).lerp(red, smooth(0.34, 0.85, core + streak));
    cols.push(c);
  }
  cap.computeVertexNormals();
  paint(cap, (_x, _y, _z, i) => cols[i]);
  cap.rotateY(Math.PI);
  return merge([body, cap, ...strawberrySeeds((a) => a > 0.12 && a < Math.PI - 0.12), ...(withLeaf ? calyx(0.7, 7, 0.34) : [])]);
}

/* ── Fatias, gomos e cubos ───────────────────────────────── */
function wedge(rind: number, pith: number, flesh: number, flesh2: number): Geo {
  const R = 1, span = 0.55, L = 1.18;
  const cr = hex(rind), cp = hex(pith), cf = hex(flesh), cg = hex(flesh2);
  const outer = new THREE.SphereGeometry(R, 12, 18, -span, span * 2);
  outer.scale(1, L, 1);
  paint(outer, (x, y, z) => mix(cr, cp, 0.12 + 0.1 * noise3(x * 14, y * 14, z * 14)));
  const face = (side: number) => {
    const rings = new THREE.RingGeometry(0.0001, 1, 40, 14, -Math.PI / 2, Math.PI);
    paint(rings, (x, y) => {
      const rho = Math.hypot(x, y), a = Math.atan2(y, x);
      if (rho > 0.955) return cr;
      if (rho > 0.86) return cp;
      return mix(cf, cg, 0.5 + 0.5 * Math.sin(a * 34 + Math.sin(rho * 12) * 0.8) * smooth(0.05, 0.5, rho));
    });
    rings.scale(1, L, 1);
    // A esfera começa em -x; a face acompanha o mesmo meridiano.
    rings.rotateY(Math.PI + (side > 0 ? span : -span));
    if (side < 0) return rings;
    flip(rings).computeVertexNormals();
    return rings;
  };
  return merge([outer, face(1), face(-1)]);
}
const dice = (color: number, color2: number, s = 1, seed = 1, wobble = 0.12) => {
  const a = hex(color), b = hex(color2);
  const g = roughen(weld(box(s, s, s, s * 0.16, 4)), wobble * s, 1.8 / s, seed);
  return paint(g, (x, y, z) => mix(a, b, 0.5 + noise3(x * 2.2 / s + seed, y * 2.2 / s, z * 2.2 / s) * 0.8));
};
function cluster(): Geo {
  const r = rng(4), golds = [0xb9793a, 0xd19a55, 0x9c5f2a, 0xe0b676, 0x7d4a22].map(hex);
  const parts: Geo[] = [paint(roughen(ball(0.26, 0.2, 0.24, 9, 7), 0.12, 6, 2), golds[2])];
  for (let i = 0; i < 9; i++) {
    const u = r() * 6.28, v = Math.acos(2 * r() - 1);
    const c = golds[Math.floor(r() * golds.length)];
    const oat = paint(ball(0.17, 0.045, 0.115, 8, 5), (x) => mix(c, golds[4], Math.abs(x) < 0.014 ? 0.8 : 0));
    parts.push(at(oat, Math.sin(v) * Math.cos(u) * 0.24, Math.cos(v) * 0.2, Math.sin(v) * Math.sin(u) * 0.24, v, u, r() * 3));
  }
  return merge(parts);
}
function kidney(): Geo {
  return deform(ball(0.5, 0.3, 0.32, 14, 10), (v) => { v.z += 0.26 * v.x * v.x * 1.4 - 0.05; v.y *= 1 + 0.1 * v.x; });
}
const beanCarioca = () => {
  const a = hex(0xb07a4e), b = hex(0x6d3d20);
  return paint(kidney(), (x, y, z) => mix(a, b, smooth(0.1, 0.5, noise3(x * 5, y * 11, z * 9))));
};
function chickpea(): Geo {
  const a = hex(0xe5c07a), b = hex(0xcf9f55);
  const g = deform(ball(0.5, 0.46, 0.48, 14, 11), (v) => {
    const k = Math.exp(-((v.x * v.x) * 60 + (v.y - 0.3) ** 2 * 6));
    if (v.z > 0) v.z -= 0.12 * k;
    if (v.z > 0.25) v.y += 0.12 * (v.z - 0.25) * 2;
    v.multiplyScalar(1 + 0.07 * noise3(v.x * 4, v.y * 4, v.z * 4));
  });
  return paint(g, (x, y, z) => mix(a, b, 0.4 + noise3(x * 3, y * 3, z * 3)));
}
const rice = (long = 1.9): Geo => paint(ball(0.5 * long, 0.5, 0.46, 6, 5), hex(0xfbf6ea));
function penne(): Geo {
  const n = 36, L = 1.5, R = 0.3, r = 0.215, rows = 5;
  const pos: number[] = [], idx: number[] = [];
  const cut = (a: number, end: number) => end * (L / 2 + Math.cos(a) * R * 0.95 * end);
  const ring = (rad: (i: number) => number) => {
    const s = pos.length / 3;
    for (let k = 0; k <= rows; k++) for (let i = 0; i <= n; i++) {
      const a = (i / n) * Math.PI * 2, t = k / rows;
      pos.push(Math.cos(a) * rad(i), cut(a, -1) * (1 - t) + cut(a, 1) * t, Math.sin(a) * rad(i));
    }
    return s;
  };
  const o = ring((i) => R + (i % 2 ? 0.014 : -0.008)), q = ring(() => r), c = n + 1;
  for (let k = 0; k < rows; k++) for (let i = 0; i < n; i++) {
    const a = o + k * c + i, b = a + 1, d = a + c, e = d + 1; idx.push(a, d, b, b, d, e);
    const f = q + k * c + i, g = f + 1, h = f + c, j = h + 1; idx.push(f, g, h, g, j, h);
  }
  for (let i = 0; i < n; i++) {
    const a = o + i, b = a + 1, d = q + i, e = d + 1; idx.push(a, b, d, b, e, d);
    const f = o + rows * c + i, g = f + 1, h = q + rows * c + i, j = h + 1; idx.push(f, h, g, g, h, j);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setIndex(idx); g.computeVertexNormals();
  const a = hex(0xdcc068), b = hex(0x5f8226);
  // Pesto agarrado nas ranhuras, em manchas.
  return paint(g, (x, y, z) => mix(a, b, smooth(-0.4, 0.2, fbm3(x * 5, y * 3.2, z * 5))));
}
const strip = (color: number, color2: number, len: number, w: number, h: number, bend: number, seed = 1): Geo => {
  const a = hex(color), b = hex(color2);
  const g = box(len, h, w, Math.min(h, w) * 0.35, 9);
  deform(g, (v) => { v.y += bend * (v.x / len) ** 2 * 4 * len; v.z += 0.08 * len * Math.sin(v.x * 3 + seed); });
  return paint(weld(g), (x, y, z) => mix(a, b, 0.5 + noise3(x * 6, y * 9 + seed, z * 9)));
};
function mushroomGeo(): Geo {
  const s = new THREE.Shape();
  s.moveTo(-0.1, -0.5);
  s.bezierCurveTo(-0.13, -0.3, -0.09, -0.12, -0.13, 0);
  s.bezierCurveTo(-0.3, -0.06, -0.5, -0.03, -0.52, 0.1);
  s.bezierCurveTo(-0.5, 0.42, -0.2, 0.5, 0, 0.5);
  s.bezierCurveTo(0.2, 0.5, 0.5, 0.42, 0.52, 0.1);
  s.bezierCurveTo(0.5, -0.03, 0.3, -0.06, 0.13, 0);
  s.bezierCurveTo(0.09, -0.12, 0.13, -0.3, 0.1, -0.5);
  s.closePath();
  const g = new THREE.ExtrudeGeometry(s, { depth: 0.07, bevelEnabled: true, bevelSize: 0.022, bevelThickness: 0.022, bevelSegments: 2, curveSegments: 10 });
  const p = g.attributes.position, uv = g.attributes.uv as THREE.BufferAttribute;
  for (let i = 0; i < p.count; i++) uv.setXY(i, p.getX(i) / 1.1 + 0.5, 0.5 - p.getY(i) / 1.1);
  g.translate(0, 0, -0.035).rotateX(-Math.PI / 2);
  return g;
}
function floret(): Geo {
  const r = rng(12), stem = hex(0xa9c46c), dark = hex(0x2f6a26), light = hex(0x6da23c);
  const parts: Geo[] = [paint(at(new THREE.CylinderGeometry(0.13, 0.17, 0.5, 9), 0, -0.36, 0), stem)];
  for (let i = 0; i < 9; i++) {
    const a = i * 2.4, d = Math.sqrt(i / 9) * 0.4, y = 0.16 - d * d * 0.9;
    const crown = roughen(weld(new THREE.IcosahedronGeometry(0.21, 3)), 0.1, 13, i * 3, 2);
    paint(crown, (x, y2, z) => mix(dark, light, smooth(-0.3, 0.6, noise3(x * 22, y2 * 22 + i, z * 22) * 0.8 + y2 * 2)));
    parts.push(at(crown, Math.cos(a) * d, y, Math.sin(a) * d));
    if (i % 2) parts.push(paint(tube([V(0, -0.22, 0), V(Math.cos(a) * d * 0.6, -0.08, Math.sin(a) * d * 0.6), V(Math.cos(a) * d, y - 0.08, Math.sin(a) * d)], 0.05, 5, 5), stem));
  }
  void r;
  return merge(parts);
}
function sprig(n: number, leafLen: number, stemLen: number, color: number, tip: number, wide = 0.55): Geo {
  const a = hex(color), b = hex(tip), out: Geo[] = [];
  out.push(paint(tube([V(0, 0, 0), V(0.03, 0.02, stemLen * 0.5), V(-0.02, 0.05, stemLen)], 0.012, 8, 4), a));
  for (let i = 0; i < n; i++) {
    const t = 0.15 + 0.85 * (i / (n - 1)), side = i % 2 ? 1 : -1;
    const g = leaf({ length: leafLen * (1.1 - 0.45 * t), width: leafLen * wide, curl: 0.2, cup: 0.4, seg: 5 });
    paint(g, (_x, _y, z) => mix(a, b, z / leafLen));
    out.push(at(g, 0, 0.03 * t, t * stemLen, -0.2, side * (1.1 - 0.5 * t), 0));
  }
  return merge(out);
}
/** Folha recortada de coentro ou salsinha. */
function herbLeaf(color = 0x4d9130, tip = 0x79b548): Geo {
  const a = hex(color), b = hex(tip), out: Geo[] = [];
  for (const [ang, l] of [[0, 0.5], [0.95, 0.4], [-0.95, 0.4]] as const) for (const [k, m] of [[0, 1], [0.42, 0.72], [-0.42, 0.72]] as const) {
    const g = leaf({ length: l * m, width: l * 0.46, curl: 0.12 + k * 0.1, cup: 0.35, seg: 6, serrate: 0.8, shape: (t) => Math.sin(Math.PI * Math.pow(t, 1.5)) * 0.9 + 0.05 * (1 - t) });
    paint(g, (_x, _y, z) => mix(a, b, (z / l) * 1.1));
    out.push(at(g, Math.sin(ang) * 0.1, 0, 0.12 + Math.cos(ang) * 0.08, 0, ang + k, 0));
  }
  out.push(paint(tube([V(0, 0, -0.3), V(0.02, 0.01, -0.1), V(0, 0, 0.16)], 0.014, 6, 4), a));
  return merge(out);
}
function onionRing(out: number, inn: number, r = 0.5): Geo {
  const a = hex(out), b = hex(inn), n = 40, prof: [number, number][] = [[0.045, -0.07], [0.055, 0], [0.045, 0.07], [0, 0.085], [-0.04, 0.07], [-0.045, 0], [-0.04, -0.07], [0, -0.085]];
  const pos: number[] = [], idx: number[] = [], col: number[] = [];
  for (let i = 0; i <= n; i++) {
    const t = (i / n) * Math.PI * 2, R = r * (1 + 0.05 * Math.cos(t * 2 + 0.4));
    prof.forEach(([dr, y], k) => {
      pos.push(Math.cos(t) * (R + dr), y, Math.sin(t) * (R + dr));
      const c = k <= 2 ? a : k === 3 || k === 7 ? mix(a, b, 0.6) : b;
      col.push(c.r, c.g, c.b);
    });
  }
  for (let i = 0; i < n; i++) for (let k = 0; k < 8; k++) {
    const p = i * 8 + k, q = i * 8 + ((k + 1) % 8); idx.push(p, q, p + 8, q, q + 8, p + 8);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  g.setIndex(idx); g.computeVertexNormals();
  return g;
}
function pepperRing(out: number, inn: number): Geo {
  const g = onionRing(out, inn, 0.62);
  return deform(g, (v) => {
    const a = Math.atan2(v.z, v.x), k = 1 + 0.12 * Math.cos(a * 4) + 0.03 * Math.cos(a * 3);
    v.x *= k; v.z *= k; v.y *= 0.9;
  });
}
function walnut(): Geo {
  const a = hex(0xb9824a), b = hex(0x6f431f);
  const g = deform(weld(new THREE.SphereGeometry(0.5, 30, 20)), (v) => {
    const ridge = Math.abs(noise3(v.x * 5.5, v.y * 5.5, v.z * 5.5)) + 0.5 * Math.abs(noise3(v.x * 11, v.y * 11, v.z * 11));
    v.multiplyScalar(1 - 0.32 * (0.55 - Math.min(0.55, ridge)) - 0.25 * Math.exp(-(v.x * v.x) * 160));
    v.y *= v.y < 0 ? 0.35 : 0.62; v.z *= 1.15;
  });
  return paint(g, (x, y, z) => mix(b, a, smooth(0.02, 0.32, Math.abs(noise3(x * 5.5, y * 8, z * 5)) + y * 0.5)));
}
function shaving(len: number, w: number, curl: number, color: number, color2: number): Geo {
  const a = hex(color), b = hex(color2);
  const g = new THREE.PlaneGeometry(w, len, 4, 18);
  deform(g, (v) => {
    const t = v.y / len + 0.5, ang = t * curl, R = len / Math.max(0.3, curl) * (1 + t * 0.25);
    const wx = v.x * (1 - 0.35 * Math.abs(t - 0.5) * 2 * noise3(t * 7, v.x * 3, 2));
    v.set(wx + 0.1 * w * Math.sin(t * 5), R * (1 - Math.cos(ang)), R * Math.sin(ang) - len * 0.3);
  });
  return paint(g, (x, y, z) => mix(a, b, 0.5 + noise3(x * 9, y * 9, z * 9)));
}
function scallion(): Geo {
  return onionRing(0x5fa03a, 0xd9eeb4, 0.42).scale(1, 1.5, 1) as Geo;
}
function chickenStrip(): Geo {
  const a = hex(0xe9c08a), b = hex(0xa35d24);
  const g = roughen(weld(box(1.2, 0.34, 0.42, 0.13, 8)), 0.1, 3, 5);
  return paint(g, (x, y, z) => mix(a, b, smooth(-0.15, 0.4, noise3(x * 4, y * 6, z * 6) + Math.abs(y) * 0.7)));
}

const make: Record<string, () => Piece> = {
  morango: () => ({ geo: merge([strawberryBody(), ...strawberrySeeds(() => true), ...calyx(0.7)]), mat: M.wet(), r: 0.62 }),
  'morango-metade': () => ({ geo: strawberryHalf(true).rotateX(Math.PI / 2).translate(0, 0.02, 0) as Geo, mat: M.wet(), r: 0.42, flat: true }),
  'morango-quarto': () => ({ geo: strawberryHalf(false).scale(0.8, 0.8, 0.8).rotateX(Math.PI / 2 + 0.5) as Geo, mat: M.wet(), r: 0.4 }),
  banana: () => ({ geo: disc({ r: (a) => 0.5 * (1 + 0.035 * Math.cos(a * 3 + 0.5)), h: 0.2, seg: 28, rings: 2, bevel: 0.5 }), mat: M.cut('banana', T.bananaSlice(), 0.46, 0.35), r: 0.3, flat: true }),
  'tomate-fatia': () => ({ geo: disc({ r: (a) => 0.5 * (1 + 0.028 * Math.cos(a * 6 + 0.6)), h: 0.13, seg: 40, rings: 3, bevel: 0.8 }), mat: M.cut('tomato', T.tomatoSlice(), 0.26, 1), r: 0.34, flat: true }),
  'tomate-cubo': () => ({ geo: dice(0xc9211a, 0xe8573a, 0.5, 3), mat: M.wet(), r: 0.29 }),
  'tomate-gomo': () => ({ geo: wedge(0xb91a14, 0xe8604a, 0xd23020, 0xe25a34).scale(0.62, 0.62, 0.62) as Geo, mat: M.wet(), r: 0.36 }),
  'tomate-cereja': () => ({ geo: merge([paint(deform(ball(0.42, 0.4, 0.42, 24, 18), (v) => { v.y -= 0.09 * Math.exp(-(v.x * v.x + v.z * v.z) * 40) * Math.sign(v.y); }), (x, y, z) => mix(hex(0xc4160f), hex(0xe8432a), 0.4 + noise3(x * 2, y * 2, z * 2))), ...calyx(0.27, 6, 0.42).map((g) => g)]), mat: M.gloss(), r: 0.42 }),
  'tomate-cereja-metade': () => ({
    geo: (() => {
      const dome = paint(new THREE.SphereGeometry(0.42, 26, 10, 0, Math.PI * 2, 0, Math.PI / 2), hex(0xc4160f)).rotateX(Math.PI);
      const cap = paint(new THREE.RingGeometry(0.001, 0.42, 26, 8), (x, y) => {
        const d = Math.hypot(x, y) / 0.42, a = Math.atan2(y, x);
        return d > 0.86 ? hex(0xcf2a1c) : mix(hex(0xe5512f), hex(0xf0b27a), smooth(0.1, 0.6, Math.sin(a * 3) * 0.6 * (d > 0.2 ? 1 : 0)));
      }).rotateX(-Math.PI / 2);
      return merge([dome as Geo, cap as Geo]);
    })(), mat: M.wet(), r: 0.38, flat: true,
  }),
  pepino: () => ({ geo: disc({ r: 0.5, h: 0.1, seg: 40, rings: 3, bevel: 0.3 }), mat: M.cut('cucumber', T.cucumberSlice(), 0.28, 0.9), r: 0.32, flat: true }),
  'pepino-fino': () => ({ geo: disc({ r: 0.5, h: 0.035, seg: 32, rings: 3, bevel: 0.3, top: (x, z) => 0.1 * Math.sin(x * 4 + 1) * z, bottom: (x, z) => 0.1 * Math.sin(x * 4 + 1) * z }), mat: M.cut('cucumber', T.cucumberSlice(), 0.28, 0.9), r: 0.24, flat: true }),
  'pepino-meia': () => ({ geo: halfDisc(0.5, 0.2), mat: M.cut('cucumber', T.cucumberSlice(), 0.28, 0.9), r: 0.32 }),
  'pepino-cubo': () => ({ geo: dice(0xc6de94, 0x8ebc58, 0.42, 6), mat: M.wet(), r: 0.24 }),
  limao: () => ({ geo: disc({ r: 0.5, h: 0.1, seg: 40, rings: 3, bevel: 0.6 }), mat: M.cut('lime', T.limeSlice(), 0.28, 0.9), r: 0.32, flat: true }),
  'limao-siciliano': () => ({ geo: disc({ r: 0.5, h: 0.1, seg: 40, rings: 3, bevel: 0.6 }), mat: M.cut('lemon', T.lemonSlice(), 0.28, 0.9), r: 0.32, flat: true }),
  'limao-gomo': () => ({ geo: wedge(0x4f9a22, 0xeaf3c8, 0xa7cf45, 0xc6e27a).scale(0.5, 0.5, 0.5) as Geo, mat: M.wet(), r: 0.32 }),
  'limao-siciliano-gomo': () => ({ geo: wedge(0xf2bb12, 0xfdf6d4, 0xf6d244, 0xfbe68a).scale(0.55, 0.55, 0.55) as Geo, mat: M.wet(), r: 0.34 }),
  manjericao: () => ({ geo: leaf({ length: 1, width: 0.66, curl: 0.26, cup: 0.36, pucker: 0.045 }).translate(0, 0, -0.5) as Geo, mat: M.leaf('basil', T.basilMap()), r: 0.4, flat: true }),
  hortela: () => ({
    geo: merge([0, 1, 2, 3, 4].map((i) => at(leaf({ length: i ? 0.62 : 0.5, width: 0.4, curl: 0.2, cup: 0.3, pucker: 0.05, serrate: 0.7 }), 0, 0.02 + (i > 2 ? 0.05 : 0), 0, i > 2 ? -0.5 : -0.18, i * 2.09 + (i > 2 ? 1 : 0), 0, i > 2 ? 0.7 : 1))),
    mat: M.leaf('mint', T.mintMap()), r: 0.4, flat: true,
  }),
  salsinha: () => ({ geo: herbLeaf(), mat: M.leafVertex(), r: 0.3, flat: true }),
  coentro: () => ({ geo: herbLeaf(0x5a9e33, 0x92c556), mat: M.leafVertex(), r: 0.3, flat: true }),
  'erva-picada': () => ({ geo: merge([at(herbBit(), 0, 0, 0), at(herbBit(), 0.1, 0.03, 0.06, 0.4, 1.4, 0.2, 0.8)]), mat: M.leafVertex(), r: 0.12, flat: true }),
  endro: () => ({ geo: dill(), mat: M.leafVertex(), r: 0.3, flat: true }),
  tomilho: () => ({ geo: sprig(14, 0.13, 0.9, 0x5f7d3f, 0x8aa862).translate(0, 0, -0.45) as Geo, mat: M.leafVertex(), r: 0.35, flat: true }),
  granola: () => ({ geo: cluster(), mat: M.dry(), r: 0.26 }),
  'feijao-carioca': () => ({ geo: beanCarioca(), mat: M.wet(), r: 0.36 }),
  'feijao-preto': () => ({ geo: paint(kidney(), (x, y, z) => mix(hex(0x1a0f12), hex(0x3a1d20), 0.4 + noise3(x * 4, y * 4, z * 4))), mat: M.gloss(), r: 0.36 }),
  'grao-de-bico': () => ({ geo: chickpea(), mat: M.wet(), r: 0.46 }),
  arroz: () => ({ geo: rice(), mat: M.cream(), r: 0.5 }),
  'arroz-japones': () => ({ geo: rice(1.45), mat: M.cream(), r: 0.5 }),
  milho: () => ({ geo: paint(deform(ball(0.42, 0.46, 0.3, 8, 7), (v) => { if (v.y < 0) v.x *= 1 + v.y * 0.9; }), (_x, y) => mix(hex(0xf6c02c), hex(0xfbe49a), smooth(-0.05, -0.45, y))), mat: M.skin(), r: 0.4 }),
  penne: () => ({ geo: penne().rotateZ(Math.PI / 2) as Geo, mat: M.wet(), r: 0.42 }),
  pinoli: () => ({ geo: paint(deform(ball(0.2, 0.2, 0.42, 10, 8), (v) => { const k = 1 - 0.45 * (v.z / 0.42 + 1) / 2; v.x *= k * 1.2; v.y *= k * 1.2; }), (x, y, z) => mix(hex(0xf3dfae), hex(0xc78e45), smooth(0.1, 0.8, noise3(x * 6, y * 6, z * 3) + 0.3))), mat: M.soft(), r: 0.2, flat: true }),
  parmesao: () => ({ geo: shaving(0.9, 0.5, 0.9, 0xf6e3a6, 0xe9c874), mat: M.sheet('parmesao', 0.6), r: 0.28, flat: true }),
  'queijo-ralado': () => ({ geo: strip(0xfbeec0, 0xf3d88a, 0.5, 0.05, 0.04, 0.12), mat: M.soft(), r: 0.1, flat: true }),
  'queijo-cubo': () => ({ geo: dice(0xf8e8bd, 0xefcf8a, 0.5, 9, 0.04), mat: M.soft(), r: 0.3 }),
  'coalho-dourado': () => ({ geo: (() => { const g = box(0.6, 0.42, 0.6, 0.06, 6); return paint(weld(roughen(g, 0.03, 4, 3)), (x, y, z) => mix(hex(0xf9ebc4), hex(0xb5702a), smooth(0.05, 0.5, noise3(x * 5, y * 5, z * 5) * 0.8 + Math.max(0, Math.abs(y) - 0.17) * 6))); })(), mat: M.skin(), r: 0.32 }),
  'feta-cubo': () => ({ geo: (() => { const g = roughen(weld(box(0.5, 0.42, 0.5, 0.05, 6)), 0.05, 8, 7, 3); return paint(g, (x, y, z) => mix(hex(0xfffdf6), hex(0xe9e1cf), 0.4 + noise3(x * 9, y * 9, z * 9))); })(), mat: M.soft(), r: 0.3 }),
  'cebola-roxa': () => ({ geo: onionRing(0x8a2258, 0xf6e6ee), mat: M.wet(), r: 0.4, flat: true }),
  'cebola-cubo': () => ({ geo: dice(0xfdf9ee, 0xe9eed8, 0.42, 5), mat: M.wet(), r: 0.24 }),
  'cebola-roxa-cubo': () => ({ geo: dice(0xf2dfe9, 0x9d3b70, 0.38, 8), mat: M.wet(), r: 0.22 }),
  'pimentao-verde': () => ({ geo: pepperRing(0x3c7d22, 0xbcd98a), mat: M.wet(), r: 0.5, flat: true }),
  'pimentao-verde-cubo': () => ({ geo: dice(0x4d9130, 0x94c25a, 0.38, 4), mat: M.wet(), r: 0.22 }),
  'pimentao-vermelho-tira': () => ({ geo: strip(0xc01d16, 0xe04a2c, 1.3, 0.18, 0.1, 0.16), mat: M.wet(), r: 0.34, flat: true }),
  jalapeno: () => ({ geo: merge([onionRing(0x3f8a28, 0xcfe6a2, 0.36), ...[0, 1, 2].map((i) => at(paint(ball(0.05, 0.02, 0.04, 6, 4), hex(0xf6efcf)), Math.cos(i * 2.1) * 0.19, 0, Math.sin(i * 2.1) * 0.19)), at(paint(strip(0xd9ebb4, 0xeaf4cf, 0.62, 0.05, 0.08, 0), hex(0xdcecb8)), 0, 0, 0)]), mat: M.wet(), r: 0.32, flat: true }),
  azeitona: () => ({ geo: paint(deform(ball(0.32, 0.32, 0.46, 18, 14), (v) => { if (v.z > 0.38) v.z -= 0.12 * Math.exp(-(v.x * v.x + v.y * v.y) * 90); }), (x, y, z) => mix(hex(0x2c1422), hex(0x5a2a3c), 0.35 + noise3(x * 3, y * 3, z * 3))), mat: M.gloss(), r: 0.36 }),
  'cenoura-fio': () => ({ geo: strip(0xef7a1c, 0xf9a040, 1.5, 0.075, 0.055, 0.2, 2), mat: M.wet(), r: 0.3, flat: true }),
  'cenoura-fatia': () => ({ geo: paint(disc({ r: (a) => 0.42 * (1 + 0.03 * Math.cos(a * 7)), h: 0.09, seg: 24, rings: 4, bevel: 0.4 }), (x, _y, z) => mix(hex(0xf9a63c), hex(0xe86c14), smooth(0.1, 0.24, Math.hypot(x, z)))), mat: M.wet(), r: 0.28, flat: true }),
  brocolis: () => ({ geo: floret(), mat: M.soft(), r: 0.5 }),
  repolho: () => ({ geo: paint(deform(new THREE.PlaneGeometry(0.9, 0.7, 12, 10).rotateX(-Math.PI / 2) as Geo, (v) => { v.y = 0.14 * noise3(v.x * 4, 2, v.z * 4) + 0.22 * v.x * v.x; v.x *= 1 + 0.18 * noise3(v.z * 5, 1, 1); }), (x, y, z) => mix(hex(0xe4efc0), hex(0xa9cc74), smooth(0, 0.5, Math.abs(noise3(x * 5, y, z * 5)) + Math.abs(x) * 0.5))), mat: M.leafVertex(), r: 0.34, flat: true }),
  cogumelo: () => ({ geo: mushroomGeo(), mat: M.cut('mushroom', T.mushroomSlice(), 0.5, 0.35), r: 0.36, flat: true }),
  cebolinha: () => ({ geo: scallion().scale(0.5, 0.5, 0.5) as Geo, mat: M.wet(), r: 0.2, flat: true }),
  'cebolinha-fina': () => ({ geo: paint(at(new THREE.CylinderGeometry(0.05, 0.05, 0.24, 7, 1, true), 0, 0, 0, 0, 0, Math.PI / 2), hex(0x4c8f2e)), mat: M.leafVertex(), r: 0.1, flat: true }),
  tofu: () => ({ geo: (() => { const g = roughen(weld(box(0.72, 0.62, 0.72, 0.09, 8)), 0.04, 5, 11, 3); return paint(g, (x, y, z) => { const e = Math.max(Math.abs(x) + Math.abs(y), Math.abs(y) + Math.abs(z), Math.abs(x) + Math.abs(z)); return mix(hex(0xdf9a3c), hex(0x7a3c12), smooth(0.45, 0.78, e + noise3(x * 6, y * 6, z * 6) * 0.22)); }); })(), mat: M.gloss(), r: 0.42 }),
  gergelim: () => ({ geo: paint(ball(0.3, 0.14, 0.5, 6, 5), hex(0xf0dcae)), mat: M.soft(), r: 0.2, flat: true }),
  nozes: () => ({ geo: walnut(), mat: M.soft(), r: 0.42 }),
  chocolate: () => ({ geo: shaving(1, 0.26, 3.6, 0x3a1a0d, 0x5d2f18), mat: M.sheet('chocolate', 0.38), r: 0.24, flat: true }),
  frango: () => ({ geo: chickenStrip(), mat: M.skin(), r: 0.36 }),
  mucarela: () => ({ geo: paint(disc({ r: (a) => 0.5 * (1 + 0.02 * Math.sin(a * 3 + 1)), h: 0.17, seg: 36, rings: 4, bevel: 1, top: (x, z) => 0.012 * noise3(x * 6, 1, z * 6) }), (x, y, z) => mix(hex(0xfffef9), hex(0xf1ebdc), 0.35 + noise3(x * 3, y, z * 3) * 0.6)), mat: M.cream(), r: 0.36, flat: true }),
  'bufala-inteira': () => ({ geo: paint(roughen(ball(0.5, 0.42, 0.5, 26, 18), 0.03, 2, 4), (x, y, z) => mix(hex(0xfffef9), hex(0xf1ebdc), 0.35 + noise3(x * 3, y * 3, z * 3) * 0.6)), mat: M.cream(), r: 0.46 }),
  abacate: () => ({ geo: avocadoSlice(), mat: M.wet(), r: 0.38, flat: true }),
  'abacate-cubo': () => ({ geo: dice(0xc9cf6e, 0x8aa83e, 0.44, 12), mat: M.wet(), r: 0.26 }),
  'tomate-inteiro': () => ({
    geo: (() => {
      const body = deform(ball(0.62, 0.52, 0.62, 40, 26), (v) => {
        const a = Math.atan2(v.z, v.x), d = Math.hypot(v.x, v.z);
        const k = 1 + 0.03 * Math.cos(a * 5) * (d / 0.62);
        v.x *= k; v.z *= k; if (v.y > 0) v.y -= 0.15 * Math.exp(-d * d * 16);
      });
      return merge([paint(body, (x, y, z) => mix(hex(0xbd150f), hex(0xe2412a), 0.4 + 0.6 * noise3(x * 1.6, y * 1.6, z * 1.6))), ...calyx(0.36, 6, 0.42)]);
    })(), mat: M.gloss(), r: 0.6,
  }),
  nacho: () => ({ geo: disc({ r: (a) => { const k = (a + 0.4) % ((Math.PI * 2) / 3) - Math.PI / 3; return 0.29 / Math.cos(k) * (Math.cos(k) > 0.55 ? 1 : 1); }, h: 0.035, seg: 36, rings: 5, bevel: 0.4, top: (x, z) => 0.22 * x * x - 0.12 * z * z + 0.02 * noise3(x * 9, 1, z * 9), bottom: (x, z) => 0.22 * x * x - 0.12 * z * z + 0.02 * noise3(x * 9, 1, z * 9) }), mat: M.baked('tcorn', T.tortillaCorn()), r: 0.36, flat: true }),
  gota: () => ({ geo: ball(0.3, 0.3, 0.3, 14, 10), mat: M.drop(), r: 0.3 }),
  petala: () => ({ geo: paint(leaf({ length: 0.6, width: 0.46, curl: 0.3, cup: 0.6, seg: 8, shape: (t) => Math.pow(Math.sin(Math.PI * Math.pow(t, 1.25)), 0.55) * (t > 0.94 ? 0.75 : 1) }), (_x, _y, z) => mix(hex(0xf7b9c6), hex(0xffe9ec), z * 1.7)), mat: M.leafVertex(), r: 0.3, flat: true }),
  'folha-tropical': () => ({ geo: tropicalLeaf(), mat: M.leafVertex(), r: 0.6, flat: true }),
  'folha-oliveira': () => ({ geo: sprig(12, 0.42, 1.3, 0x6f8450, 0xaebd92, 0.26).translate(0, 0, -0.6) as Geo, mat: M.leafVertex(), r: 0.6, flat: true }),
};

function halfDisc(r: number, h: number): Geo {
  const g = disc({ r: (a) => (Math.sin(a) >= 0 ? r : Math.min(r, 0.04 / Math.max(0.04, -Math.sin(a)))), h, seg: 48, rings: 4, bevel: 0.3 });
  const p = g.attributes.position, uv = g.attributes.uv as THREE.BufferAttribute;
  for (let i = 0; i < p.count; i++) uv.setXY(i, 0.5 + p.getX(i) / r / 2, 0.5 + p.getZ(i) / r / 2);
  return g;
}
function herbBit(): Geo {
  return paint(leaf({ length: 0.24, width: 0.16, curl: 0.3, cup: 0.5, seg: 4 }), (_x, _y, z) => mix(hex(0x3f7f28), hex(0x7bb648), z * 4));
}
function dill(): Geo {
  const out: Geo[] = [], c = hex(0x4f8a35), d = hex(0x7fb054), r = rng(8);
  out.push(paint(tube([V(0, 0, -0.5), V(0.03, 0.03, 0), V(-0.02, 0.05, 0.5)], 0.013, 8, 4), c));
  for (let i = 0; i < 12; i++) {
    const z = -0.32 + i * 0.066, s = i % 2 ? 1 : -1, l = 0.34 * (1 - i * 0.045);
    out.push(paint(tube([V(0, 0.04, z), V(s * l * 0.5, 0.07, z + l * 0.35), V(s * l, 0.05, z + l * 0.8)], 0.008, 4, 3), c));
    for (let k = 0; k < 4; k++) {
      const t = 0.35 + k * 0.2, x = s * l * t, zz = z + l * 0.75 * t;
      out.push(paint(tube([V(x, 0.06, zz), V(x + s * 0.05 * (k % 2 ? 1 : -0.6), 0.08 + r() * 0.04, zz + 0.09)], 0.006, 1, 3), d));
    }
  }
  return merge(out);
}
function avocadoSlice(): Geo {
  // Meia-lua: casca fina, polpa verde na borda e amarela no centro.
  const n = 26, w = 7, pos: number[] = [], idx: number[] = [], col: number[] = [];
  const skin = hex(0x2f4a1c), green = hex(0x9cc04a), pale = hex(0xeee9a0);
  const P = (t: number, s: number, side: number) => {
    const a = (t - 0.5) * 2.5, th = 0.21 * Math.pow(Math.sin(Math.PI * Math.min(0.97, Math.max(0.03, t))), 0.6);
    const R = 0.62 - th + s * th;
    return [Math.sin(a) * R, side * 0.075 * (1 - 0.7 * Math.abs(s - 0.5)), 0.55 - Math.cos(a) * R] as const;
  };
  for (const side of [1, -1]) {
    const base = pos.length / 3;
    for (let i = 0; i <= n; i++) for (let k = 0; k <= w; k++) {
      const s = k / w; pos.push(...P(i / n, s, side));
      const c = s > 0.93 ? skin : s > 0.62 ? mix(pale, green, (s - 0.62) / 0.3) : pale;
      col.push(c.r, c.g, c.b);
    }
    for (let i = 0; i < n; i++) for (let k = 0; k < w; k++) {
      const a = base + i * (w + 1) + k, b = a + 1, c = a + w + 1, d = c + 1;
      if (side > 0) idx.push(a, b, c, b, d, c); else idx.push(a, c, b, b, c, d);
    }
  }
  const half = (n + 1) * (w + 1);
  for (let i = 0; i < n; i++) for (const k of [0, w]) {
    const a = i * (w + 1) + k, b = a + w + 1, c = a + half, d = b + half;
    if (k) idx.push(a, c, b, b, c, d); else idx.push(a, b, c, b, d, c);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  g.setIndex(idx); g.computeVertexNormals();
  return g;
}
function tropicalLeaf(): Geo {
  const a = hex(0x1f5e34), b = hex(0x4c9a46), out: Geo[] = [];
  out.push(paint(tube([V(0, 0, -0.9), V(0, 0.1, 0), V(0, -0.12, 1)], 0.018, 12, 4), b));
  for (let i = 0; i < 11; i++) for (const s of [-1, 1]) {
    const t = i / 10, z = -0.55 + t * 1.45, l = 0.75 * Math.sin(Math.PI * (0.22 + t * 0.7));
    const g = leaf({ length: l, width: 0.17, curl: 0.3, cup: 0.6, seg: 6, shape: (k) => Math.sin(Math.PI * Math.pow(k, 0.6)) });
    paint(g, (_x, _y, q) => mix(a, b, q / l));
    out.push(at(g, 0, 0.1 - Math.abs(t - 0.5) * 0.2, z, 0, s * (1.25 - t * 0.7), 0));
  }
  return merge(out);
}

const pieces = new Map<string, Piece>();
export type PieceId = keyof typeof make & string;
export function piece(id: PieceId): Piece {
  let p = pieces.get(id);
  if (!p) {
    const f = make[id];
    if (!f) throw new Error(`Peça desconhecida: ${id}`);
    p = f(); p.geo.name = id; pieces.set(id, p);
  }
  return p;
}
export const PIECE_IDS = Object.keys(make);
export { fold, range };
