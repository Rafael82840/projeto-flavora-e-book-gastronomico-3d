/**
 * Os 30 pratos, declarados em camadas na ordem em que são montados.
 * As camadas seguem os ingredientes e o empratamento descritos em /recipes.
 */
import * as THREE from 'three';
import { clamp01, fbm3, lerp, noise3, range, rng, smooth, type Rng } from '../utils/random';
import { ball, box, deform, disc, fold, hex, lathe, merge, mix, paint, roughen, surface, swirl, tube, weld, type Geo } from './geometry';
import { DishBuilder, type BuildOptions, type Layer, type Place } from './layers';
import { M, make, type Material } from './materials';
import * as T from './textures';
import { VESSELS, chopsticks, type VesselId } from './vessels';

const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);
const TAU = Math.PI * 2;

/* ── Construtores de apoio ──────────────────────────────── */
type Height = (x: number, z: number, rho: number, a: number) => number;
const creamGeo = (radius: number, y: number, h: Height, a: number, b: number, rings = 30): Geo =>
  paint(surface(radius, (x, z, rho, an) => y + h(x, z, rho, an) * smooth(1, 0.88, rho), rings), (x, _y, z) => mix(hex(a), hex(b), 0.5 + 0.7 * noise3(x * 5, 2, z * 5)));
/** Redemoinho de colher na superfície de cremes. */
const spoonSwirl = (amp: number, turns = 2.2): Height => (_x, _z, rho, a) => amp * Math.sin(a + rho * turns * TAU) * smooth(0, 0.25, rho) * (1 - rho * 0.4) + amp * 0.8 * (1 - rho);

/** Monte em forma de cúpula com superfície irregular. */
function mound(R: number, h: number, rough: number, freq: number, color: (x: number, y: number, z: number) => THREE.Color, power = 2, seed = 1, seg = 72): { geo: Geo; height: (x: number, z: number) => number } {
  const height = (x: number, z: number) => {
    const d = Math.hypot(x, z) / R;
    return d >= 1 ? 0 : h * Math.pow(1 - Math.pow(d, power), 0.75) + rough * fbm3(x * freq + seed, seed, z * freq, 3) * (1 - d * 0.6);
  };
  return { geo: paint(surface(R, (x, z) => height(x, z), 30, seg), color), height };
}
const moundSurface = (R: number, height: (x: number, z: number) => number, cx: number, cz: number, y: number) => (r: Rng) => {
  const a = r() * TAU, d = Math.sqrt(r()) * R * 0.99, x = Math.cos(a) * d, z = Math.sin(a) * d, e = 0.02;
  return { p: V(x + cx, y + height(x, z) + 0.006, z + cz), n: V(height(x - e, z) - height(x + e, z), 2 * e, height(x, z - e) - height(x, z + e)).normalize() };
};

/** Caminho em ziguezague de um fio despejado de uma ponta à outra. */
function wave(R: number, turns: number, seed: number, cx = 0, cz = 0, along = false): [number, number][] {
  return Array.from({ length: 60 }, (_, i) => {
    const t = i / 59, u = lerp(-R, R, t) + noise3(t * 6, seed, 4) * 0.03, w = Math.sin(t * turns * TAU + seed) * Math.sqrt(Math.max(0, 1 - (t * 2 - 1) ** 2)) * R * (along ? 0.42 : 0.8) + noise3(t * 5, seed, 0) * 0.04;
    return along ? [cx + w, cz + u] : [cx + u, cz + w];
  });
}

/** Fios de macarrão enrolados em ninho. */
function pastaNest(n: number, R: number, h: number, w: number, a: number, b: number, seed: number, y0 = 0): Geo {
  const r = rng(seed), list: Geo[] = [], ca = hex(a), cb = hex(b);
  for (let i = 0; i < n; i++) {
    const k = i / n, y = y0 + w + h * Math.pow(k, 0.9), rad = R * Math.sqrt(1 - Math.pow(k, 1.7) * 0.86) * range(r, 0.62, 1), turns = range(r, 0.55, 1.15);
    const tx = range(r, -0.16, 0.16), tz = range(r, -0.16, 0.16), ox = range(r, -0.12, 0.12) * R, oz = range(r, -0.12, 0.12) * R;
    const pts = swirl(turns, rad, rad * range(r, 0.72, 1), 0, h * 0.1, 0.07, i + seed, 16).map((p) => V(p.x + ox, Math.max(y0 + w * 0.8, y + p.y + p.x * tx + p.z * tz), p.z + oz));
    const s = r();
    list.push(paint(tube(pts, w, 34, 5), (x, yy, z) => mix(ca, cb, s * 0.5 + 0.5 * noise3(x * 4, yy * 6, z * 4))));
  }
  return merge(list);
}

const tortillaFold = (key: 'c' | 'w', R: number, radius: number, angle: number): [Geo, Material] => {
  const g = disc({ r: (a) => R * (1 + 0.018 * Math.sin(a * 5 + 1)), h: 0.045, seg: 56, rings: 16, bevel: 0.6, top: (x, z) => 0.012 * fbm3(x * 6, 1, z * 6), bottom: (x, z) => 0.012 * fbm3(x * 6, 1, z * 6) });
  return [fold(g, radius, angle), key === 'c' ? M.baked('tcorn', T.tortillaCorn()) : M.baked('twheat', T.tortillaWheat())];
};

/** Fatia de pão rústico tostada. */
const breadGeo = (l: number, w: number, h: number): Geo => disc({
  r: (a) => { const c = Math.cos(a) / l, s = Math.sin(a) / w; return 1 / Math.pow(Math.pow(Math.abs(c), 2.5) + Math.pow(Math.abs(s), 2.5), 1 / 2.5) * (1 + 0.02 * Math.sin(a * 5)); },
  h, seg: 52, rings: 10, bevel: 0.5, top: (x, z) => 0.03 * h * 6 * fbm3(x * 5, 4, z * 5) * 0.5,
});
/** O mapa do pão é circular; estica para a borda acompanhar a casca. */
function rimUv(g: Geo, l: number, w: number): Geo {
  const p = g.attributes.position, uv = g.attributes.uv as THREE.BufferAttribute;
  for (let i = 0; i < p.count; i++) uv.setXY(i, 0.5 + p.getX(i) / l / 2.1, 0.5 + p.getZ(i) / w / 2.1);
  return g;
}

const ring = (n: number, R: number, f: (a: number, i: number) => Place, a0 = 0): Place[] => Array.from({ length: n }, (_, i) => { const a = a0 + (i / n) * TAU; const p = f(a, i); return [p[0] + Math.cos(a) * R, p[1], p[2] + Math.sin(a) * R, p[3], p[4], p[5], p[6]]; });
const fan = (n: number, x0: number, x1: number, f: (t: number, i: number) => Place): Place[] => Array.from({ length: n }, (_, i) => { const t = n > 1 ? i / (n - 1) : 0; const p = f(t, i); return [lerp(x0, x1, t) + p[0], p[1], p[2], p[3], p[4], p[5], p[6]]; });


/* ── Os pratos ──────────────────────────────────────────── */
interface DishSpec { vessel: VesselId; build: (d: DishBuilder) => void; props?: () => THREE.Object3D[] }

const placeProp = (o: THREE.Object3D, x: number, y: number, z: number, ry = 0, s = 1) => { o.position.set(x, y, z); o.rotation.y = ry; o.scale.setScalar(s); return o; };

export const DISHES: Record<string, DishSpec> = {
  /* Brasil */
  'acai-com-frutas': {
    vessel: 'bowlDark',
    build: (d) => {
      const y = 0.46, R = d.vessel.radiusAt(y);
      const h = (x: number, z: number) => y + spoonSwirl(0.028)(x, z, Math.hypot(x, z) / R, Math.atan2(z, x));
      d.fill('Açaí batido', creamGeo(R + 0.01, y, spoonSwirl(0.028), 0x2b0a26, 0x4b153f, 36), make('acai', { vertexColors: true, roughness: 0.38, clearcoat: 0.55, clearcoatRoughness: 0.28, sheen: 0.6, sheenColor: new THREE.Color(0x9a3a86), sheenRoughness: 0.5 }), 0.09, y);
      d.place('Banana em rodelas', 'banana', fan(7, 0, 0, (t, i) => { const a = lerp(2.0, 4.15, t); return [Math.cos(a) * 0.57, y + 0.085 + i * 0.006, Math.sin(a) * 0.57, 0.34, -a, 0.2, 0.47]; }), 'leve');
      d.place('Morangos', 'morango-metade', fan(6, 0, 0, (t) => { const a = lerp(-0.95, 1.0, t); return [Math.cos(a) * 0.58, y + 0.16, Math.sin(a) * 0.58, 0.42, 1.57 - a, 0, 0.4]; }), 'leve');
      d.scatter('Granola', 'granola', 60, { size: 0.24, r1: 0.24, x: -0.02, sz: 1.9, height: 1.2, on: (x, z) => h(x, z) - 0.01, limit: R });
      d.drape('Fio de mel', wave(0.4, 3, 2), 0.016, M.honey());
      d.place('Folha de hortelã', 'hortela', [[0.06, y + 0.24, -0.04, 0, 0.4, 0, 0.42]], 'folha');
    },
  },
  'tapioca-com-queijo': {
    vessel: 'plateStone',
    build: (d) => {
      const [geo] = tortillaFold('w', 1.02, 0.12, 2.86);
      const base = 0.07;
      d.mesh('Goma de tapioca', deform(geo, (v) => { v.y += 0.018 * fbm3(v.x * 9, 2, v.z * 9); }), M.baked('tapioca', T.tapiocaSkin()), 'gira', 'grave', [0.05, base, 0.36, -1.33, 0.18, 0]);
      const cheese = (x: number): Place => [x, 0.17 + 0.03 * Math.cos(x * 3), 0.42 + 0.06 * Math.sin(x * 7) - x * x * 0.34, 0.3 * x, x * 2, 0.2, 0.42];
      d.place('Queijo coalho dourado', 'coalho-dourado', fan(8, -0.74, 0.82, (t) => { const x = lerp(-0.74, 0.82, t), p = cheese(x); return [0.05, p[1], p[2] + 0.05, p[3], p[4], p[5], p[6]]; }), 'leve');
      d.mesh('Manteiga', paint(box(0.24, 0.07, 0.24, 0.025), hex(0xffe28a)), M.gloss(), 'queda', 'leve', [0.02, 0.335, -0.12, 0.22, 0.6, 0.02]);
      d.scatter('Queijo ralado', 'queijo-ralado', 34, { size: 0.3, r1: 0.42, z: 0.75, sz: 0.3, height: 1 });
    },
  },
  'cuscuz-de-milho': {
    vessel: 'plateStone',
    build: (d) => {
      const R = 0.68, m = mound(R, 0.62, 0.035, 9, (x, y, z) => mix(hex(0xf0b323), hex(0xffd968), 0.5 + 0.8 * noise3(x * 16, y * 16, z * 16)), 3.4, 3, 96);
      const g = d.mesh('Cuscuz cozido no vapor', m.geo, make('cuscuz', { vertexColors: true, roughness: 0.95, normalMap: T.normalFrom('grain', 32, 6, 5, 9), normalScale: new THREE.Vector2(1.5, 1.5) }), 'cresce', 'granulado', [0, 0.05, 0], false);
      const crumb = d.grains('milho', 620, 0.045, moundSurface(R * 0.98, m.height, 0, 0, 0), g.object, 3);
      crumb.castShadow = false;
      d.scatter('Grãos soltos', 'milho', 60, { size: 0.05, vary: 0.9, r0: 0.66, r1: 0.95, height: 0.6 });
      d.place('Queijo coalho', 'coalho-dourado', ring(7, 0.95, (a, i) => [0, 0.17, 0, 0, a + i, 0, 0.44], 0.3), 'leve');
      d.mesh('Manteiga derretendo', merge([paint(box(0.26, 0.09, 0.22, 0.03), hex(0xffe58f)), paint(disc({ r: (a) => 0.27 * (1 + 0.18 * Math.sin(a * 3 + 1) + 0.1 * Math.sin(a * 5)), h: 0.02, seg: 40, rings: 3, bevel: 1, top: (x, z) => -0.35 * (x * x + z * z), bottom: (x, z) => -0.35 * (x * x + z * z) }), hex(0xf7c33c)).translate(0, -0.04, 0) as Geo]), M.gloss(), 'queda', 'leve', [0.02, 0.7, 0.02, 0, 0.5, 0]);
    },
  },
  'creme-de-abacate': {
    vessel: 'glass',
    build: (d) => {
      const y = 0.93, R = d.vessel.radiusAt(y) - 0.012;
      d.fill('Creme de abacate', glassFill(d, y, spoonSwirl(0.045, 2.6), 0x9fb552, 0xc3cf7c), M.cream(), 0.36, y);
      d.place('Rodela de limão', 'limao', [[-0.2, y + 0.24, -0.16, 1.15, 0.5, 0.15, 0.56]], 'leve');
      d.place('Folhas de hortelã', 'hortela', [[0.14, y + 0.12, 0.02, 0, 0.3, 0.1, 0.5]], 'folha');
      void R;
    },
  },
  'arroz-feijao-vinagrete': {
    vessel: 'plate',
    build: (d) => {
      const R = 0.56, m = mound(R, 0.34, 0.03, 8, () => hex(0xf3ead8), 2.6, 5);
      const rice = d.mesh('Arroz branco', m.geo, M.cream(), 'cresce', 'granulado', [-0.42, 0.05, -0.26], false);
      d.grains('arroz', 950, 0.052, moundSurface(R, m.height, 0, 0, 0), rice.object, 1.4);
      const cx = 0.52, cz = -0.12, r = 0.58;
      const pool: Height = (x, z) => 0.012 * fbm3(x * 7, 2, z * 7);
      d.mesh('Caldo do feijão', paint(disc({ r: (a) => r * (1 + 0.05 * Math.sin(a * 3) + 0.03 * Math.sin(a * 7)), h: 0.07, seg: 56, rings: 8, bevel: 1, top: (x, z) => pool(x, z, 0, 0) }), (x, _y, z) => mix(hex(0x5a2c14), hex(0x7b4322), 0.5 + noise3(x * 6, 1, z * 6))), M.gloss(), 'cresce', 'verter', [cx, 0.085, cz], false);
      d.scatter('Feijão-carioca', 'feijao-carioca', 74, { size: 0.15, vary: 0.2, x: cx, z: cz, r1: 0.36, height: 0.9, pack: 0.8, on: (x, z) => 0.1 + 1.6 * Math.max(0, Math.hypot(x - cx, z - cz) - 0.42) });
      const vx = -0.02, vz = 0.62, dish = (x: number, z: number) => 0.06 + 1.1 * Math.max(0, Math.hypot((x - vx) * 0.7, z - vz) - 0.24);
      const vin = { x: vx, z: vz, r1: 0.26, sx: 1.4, height: 0.9, on: dish };
      d.scatter('Vinagrete', 'tomate-cubo', 30, { size: 0.2, ...vin }, 'leve');
      d.scatter('Cebola do vinagrete', 'cebola-roxa-cubo', 18, { size: 0.19, ...vin }, 'leve');
      d.scatter('Pimentão do vinagrete', 'pimentao-verde-cubo', 16, { size: 0.19, ...vin }, 'leve');
      d.scatter('Cheiro-verde', 'erva-picada', 26, { size: 0.36, x: vx, z: vz, r1: 0.4, sx: 1.3, height: 0.8, on: (x, z) => dish(x, z) + 0.13 }, 'folha');
      d.place('Folha de salsinha', 'salsinha', [[-0.42, 0.42, -0.24, 0.1, 0.7, 0, 0.42]], 'folha');
    },
  },
  /* Itália */
  'espaguete-ao-pomodoro': {
    vessel: 'pasta',
    build: (d) => {
      const nest = pastaNest(60, 0.72, 0.42, 0.024, 0xf2c878, 0xe07a34, 5, 0.055);
      d.mesh('Espaguete', nest, M.wet(), 'gira', 'grave');
      const sauce = paint(roughen(surface(0.44, (x, z, rho, a) => 0.17 * (1 - rho * rho) * (1 + 0.25 * fbm3(x * 5, 3, z * 5)) - 0.2 * smooth(0.55, 1, rho) * (1 + 0.4 * Math.sin(a * 5)), 24, 64), 0.03, 9, 3), (x, y, z) => mix(hex(0xb21d0e), hex(0xe0482a), 0.5 + 0.9 * noise3(x * 9, y * 9, z * 9)));
      d.mesh('Molho de tomate', sauce, M.gloss(), 'cresce', 'verter', [0, 0.47, 0]);
      d.scatter('Tomate em pedaços', 'tomate-cubo', 16, { size: 0.2, r1: 0.3, height: 1.1, on: (x, z) => 0.6 - 0.9 * (x * x + z * z), pack: 0.6 }, 'leve');
      d.place('Manjericão fresco', 'manjericao', [[-0.08, 0.72, 0.03, -0.25, 0.4, 0.1, 0.4], [0.13, 0.74, 0.02, -0.3, 2.3, 0, 0.36], [0.02, 0.75, -0.12, -0.35, 4.3, 0, 0.32], [-0.55, 0.36, 0.42, 0.1, 5.4, 0.2, 0.3]], 'folha');
      d.scatter('Lascas de parmesão', 'parmesao', 12, { size: 0.21, r1: 0.5, height: 1.1, on: (x, z) => 0.58 - 0.5 * (x * x + z * z), tilt: 0.8 }, 'leve');
    },
  },
  bruschetta: {
    vessel: 'board',
    build: (d) => {
      const spots: [number, number, number][] = [[-0.86, 0.06, 0.18], [0, -0.05, 0.1], [0.86, 0.05, 0.2]];
      for (const [i, [x, z, r]] of spots.entries()) d.mesh(i ? 'Pão tostado ' + (i + 1) : 'Pão rústico tostado', rimUv(breadGeo(0.66, 0.38, 0.15), 0.66, 0.38), M.baked('bread', T.breadSlice()), 'queda', 'grave', [x, 0.225, z, 0, Math.PI / 2 - r, 0]).weight = 0.4;
      spots.forEach(([x, z, r], i) => {
        const top = (px: number, pz: number) => { const c = Math.cos(Math.PI / 2 - r), s = Math.sin(Math.PI / 2 - r), u = (px - x) * c - (pz - z) * s, w = (px - x) * s + (pz - z) * c; return 0.3 + 2.2 * Math.max(0, Math.hypot(u / 1.7, w) - 0.2); };
        d.scatter(i ? 'Tomate ' + (i + 1) : 'Tomate temperado', 'tomate-cubo', 27, { size: 0.21, x, z, r1: 0.2, sz: 1.9, height: 0.95, on: top }, 'leve').weight = 0.5;
      });
      d.place('Manjericão', 'manjericao', spots.flatMap(([x, z], i): Place[] => [[x - 0.05, 0.56, z + 0.03, -0.3, i * 1.7 + 0.3, 0.1, 0.36], [x + 0.08, 0.56, z - 0.08, -0.35, i * 1.7 + 2.6, 0, 0.3]]), 'folha');
      spots.forEach(([x, z], i) => { d.drape(i ? 'Azeite ' + (i + 1) : 'Fio de azeite', wave(0.4, 2.5, 3 + i, x, z, true), 0.01, M.oil()).weight = 0.3; });
      d.place('Tomate-cereja', 'tomate-cereja', [[-0.42, 0.28, 0.66, 0.2, 0, 0.3, 0.33], [0.4, 0.28, 0.7, 0, 1, -0.2, 0.32], [0.45, 0.28, -0.72, 0, 1, 0.2, 0.3]], 'leve');
    },
  },
  'salada-caprese': {
    vessel: 'plate',
    build: (d) => {
      const n = 9, R = 0.74, tilt = -0.5;
      const slot = (k: number, y: number, s: number): Place => { const a = k * (TAU / n); return [Math.cos(a) * R, y, Math.sin(a) * R, 0, -a - Math.PI / 2, tilt, s]; };
      d.place('Tomate maduro', 'tomate-fatia', Array.from({ length: n }, (_, i) => slot(i, 0.19, 0.68)), 'leve');
      d.place('Muçarela de búfala', 'mucarela', Array.from({ length: n }, (_, i) => slot(i + 0.5, 0.21, 0.6)), 'leve');
      d.place('Folhas de manjericão', 'manjericao', Array.from({ length: n }, (_, i) => { const p = slot(i + 0.25, 0.36, 0.38); return [p[0] * 1.02, p[1], p[2] * 1.02, -0.2, -(i + 0.25) * (TAU / n) + Math.PI / 2, 0.1, 0.38]; }), 'folha');
      d.drape('Azeite', Array.from({ length: 80 }, (_, i): [number, number] => { const a = (i / 79) * TAU * 0.92, r = 0.76 + 0.1 * Math.sin(a * 7); return [Math.cos(a) * r, Math.sin(a) * r]; }), 0.011, M.oil());
      d.place('Buquê central', 'manjericao', [[0, 0.16, 0.08, -0.55, 0, 0, 0.42], [0.07, 0.16, -0.05, -0.55, 2.1, 0, 0.42], [-0.07, 0.16, -0.05, -0.55, 4.2, 0, 0.42]], 'folha');
    },
  },
  'penne-ao-pesto': {
    vessel: 'bowlCream',
    build: (d) => {
      d.mesh('Pesto no fundo', paint(surface(0.74, (x, z) => 0.25 + 0.03 * fbm3(x * 5, 1, z * 5), 18), (x, _y, z) => mix(hex(0x47681c), hex(0x7f9c34), 0.5 + noise3(x * 7, 1, z * 7))), M.gloss(), 'cresce', 'verter', [0, 0, 0], false);
      d.scatter('Penne envolto em pesto', 'penne', 78, { size: 0.3, vary: 0.12, r1: 0.45, height: 1.5, pack: 0.74, limit: 0.74, on: (x, z) => 0.2 + 0.45 * (x * x + z * z) }, 'grave').weight = 1.6;
      const top = (x: number, z: number) => 0.66 - 0.4 * (x * x + z * z);
      d.scatter('Pinoli', 'pinoli', 24, { size: 0.2, r1: 0.48, height: 1.1, on: top });
      d.scatter('Lascas de parmesão', 'parmesao', 9, { size: 0.22, r1: 0.45, height: 1.1, on: (x, z) => top(x, z) + 0.03, tilt: 0.9 }, 'leve');
      d.place('Manjericão', 'manjericao', [[0, 0.75, 0.04, -0.3, 0.2, 0.1, 0.4], [0.1, 0.76, -0.1, -0.35, 2.4, 0, 0.36], [-0.13, 0.75, -0.06, -0.3, 4.4, 0, 0.36]], 'folha');
    },
  },
  'creme-de-ricota-com-morangos': {
    vessel: 'glass',
    build: (d) => {
      const y = 0.88;
      d.fill('Creme de ricota', glassFill(d, y, (x, z, rho, a) => spoonSwirl(0.035)(x, z, rho, a) + 0.02 * fbm3(x * 14, 1, z * 14), 0xfffaf0, 0xf1e6d3), M.cream(), 0.36, y);
      d.mesh('Calda dos morangos', paint(disc({ r: (a) => 0.36 * (1 + 0.12 * Math.sin(a * 3) + 0.08 * Math.sin(a * 5 + 1)), h: 0.035, seg: 48, rings: 5, bevel: 1 }), hex(0xffffff)), M.syrup(), 'cresce', 'verter', [0.02, y + 0.035, 0], false);
      d.scatter('Morangos', 'morango-quarto', 11, { size: 0.3, r1: 0.22, height: 1.3, on: (x, z) => y + 0.03 + 1.3 * Math.max(0, Math.hypot(x, z) - 0.24), limit: 0.6 }, 'leve');
      d.drape('Fio de mel', wave(0.3, 2.4, 5), 0.013, M.honey());
      d.place('Hortelã', 'hortela', [[0.02, y + 0.33, -0.02, 0, 0.3, 0.1, 0.4]], 'folha');
    },
  },
  /* México */
  'tacos-de-feijao': {
    vessel: 'board',
    build: (d) => {
      const xs = [-0.86, 0, 0.86], tilt = 0.0;
      xs.forEach((x, i) => { const [g, m] = tortillaFold('c', 0.62, 0.15, 2.7); d.mesh(i ? 'Tortilha ' + (i + 1) : 'Tortilhas de milho', g, m, 'queda', 'grave', [x, 0.17, 0.02, tilt, Math.PI / 2 + (i - 1) * 0.06, 0]).weight = 0.4; });
      const inside = (x0: number, y: number) => (x: number, z: number) => y + 2.6 * Math.max(0, Math.abs(x - x0) - 0.085) + 0.5 * Math.max(0, Math.abs(z) - 0.42) ** 1.2;
      xs.forEach((x, i) => { d.scatter(i ? 'Feijão ' + (i + 1) : 'Feijão refogado', 'feijao-preto', 34, { size: 0.13, x, r1: 0.09, sz: 4.6, height: 1, on: inside(x, 0.27), pack: 0.8 }).weight = 0.4; });
      xs.forEach((x, i) => { d.scatter(i ? 'Pico de gallo ' + (i + 1) : 'Pico de gallo', 'tomate-cubo', 15, { size: 0.17, x, r1: 0.08, sz: 5, height: 1.1, on: inside(x, 0.52) }, 'leve').weight = 0.35; });
      xs.forEach((x, i) => { d.scatter(i ? 'Cebola ' + (i + 1) : 'Cebola-roxa', 'cebola-roxa-cubo', 9, { size: 0.17, x, r1: 0.08, sz: 5, height: 1.1, on: inside(x, 0.58) }, 'leve').weight = 0.25; });
      d.place('Abacate', 'abacate', xs.flatMap((x, i): Place[] => [[x - 0.02, 0.62, -0.16, 1.25, 1.57 + i * 0.1, 0, 0.36], [x + 0.03, 0.62, 0.16, 1.25, 1.45, 0, 0.36]]), 'leve');
      d.place('Coentro', 'coentro', xs.flatMap((x, i): Place[] => [[x, 0.76, 0.02, 0.1, i * 2, 0.1, 0.36], [x + 0.03, 0.74, 0.32, 0, i + 3, 0.2, 0.28]]), 'folha');
      d.place('Limão', 'limao-gomo', [[-0.42, 0.24, 0.72, 0, 0.8, 1.4, 0.4], [0.44, 0.24, 0.74, 0, 2.2, 1.4, 0.4]], 'leve');
    },
  },
  guacamole: {
    vessel: 'molcajete',
    props: () => [placeProp(new THREE.Mesh(roughen(weld(lathe([[1e-4, 0], [0.15, 0.02], [0.17, 0.12], [0.12, 0.34], [0.1, 0.52], [0.06, 0.6], [1e-4, 0.61]], 24)), 0.02, 9, 2), M.basalt()), -1.25, 0.16, 0.35, 0.4)].map((o) => { o.rotation.z = 1.45; o.userData.mesa = true; return o; }),
    build: (d) => {
      const y = 0.62, R = d.vessel.radiusAt(y);
      const h: Height = (x, z, rho) => 0.09 * (1 - rho * rho) + 0.045 * fbm3(x * 6, 3, z * 6, 3);
      d.fill('Abacate amassado', creamGeo(R, y, h, 0x8ba03c, 0xc4c96e, 40), M.wet(), 0.24, y);
      const on = (x: number, z: number) => y + 0.07 - 0.06 * (x * x + z * z);
      d.scatter('Pedaços de abacate', 'abacate-cubo', 16, { size: 0.24, r1: 0.55, height: 1.2, on, pack: 0.5 }, 'leve');
      d.scatter('Tomate', 'tomate-cubo', 17, { size: 0.17, r1: 0.55, height: 1.2, on, pack: 0.6 }, 'leve');
      d.scatter('Cebola-roxa', 'cebola-roxa-cubo', 13, { size: 0.16, r1: 0.55, height: 1.2, on, pack: 0.6 }, 'leve');
      d.place('Coentro', 'coentro', [[0, 0.82, 0.05, 0.1, 0.4, 0, 0.46], [-0.35, 0.74, 0.2, 0.1, 2, 0, 0.3], [0.34, 0.74, -0.22, 0, 4, 0, 0.32]], 'folha');
      d.place('Tortilhas crocantes', 'nacho', [[0.55, 0.92, -0.42, -1.1, -0.7, 0.2, 0.95], [0.72, 0.9, -0.1, -1.0, -1.2, 0.3, 0.9], [1.22, 0.1, 0.5, 0.05, 0.4, 0, 0.95], [1.0, 0.13, 0.86, 0.1, 2.2, 0.1, 0.9], [1.42, 0.12, 0.1, 0.1, 1.4, 0.1, 0.88]], 'leve');
      d.place('Limão', 'limao-gomo', [[-0.95, 0.14, 0.92, 0, 1, 1.4, 0.48]], 'leve');
    },
  },
  quesadilla: {
    vessel: 'plateStone',
    build: (d) => {
      const tri = () => {
        const seg = 22, span = Math.PI / 2, pos = (R: number, lift: number, h: number) => disc({ r: 1, h, seg: 1 }) && sector(R, span, h, lift, seg);
        return [pos(0.86, 0.02, 0.05), pos(0.86, 0.15, 0.05)] as const;
      };
      const fill = paint(sector(0.88, Math.PI / 2, 0.075, 0.085, 22, 0.05), (x, y, z) => mix(hex(0xffe08a), hex(0xf2b13c), 0.5 + noise3(x * 5, y * 9, z * 5)));
      const spots: Place[] = [[0.1, 0.07, 0.12, 0, 0.0, 0], [-0.12, 0.07, 0.1, 0, Math.PI / 2, 0], [-0.1, 0.07, -0.12, 0, Math.PI, 0], [0.22, 0.24, -0.3, 0.02, -0.75, 0.05]];
      const tops = tri();
      spots.forEach((p, i) => {
        const g = new THREE.Group(), skin = M.baked('twheat', T.tortillaWheat());
        g.add(new THREE.Mesh(tops[0], skin), new THREE.Mesh(fill, M.gloss()), new THREE.Mesh(tops[1], skin));
        d.object(i ? 'Quesadilla ' + (i + 1) : 'Tortilhas com queijo derretido', g, 'queda', 'grave', p).weight = 0.5;
      });
      d.place('Pimenta fresca', 'jalapeno', [[0.3, 0.45, 0.02, 0.1, 0, 0, 0.3], [0.5, 0.45, -0.18, 0, 1, 0.1, 0.28], [-0.42, 0.29, 0.4, 0, 1, 0.1, 0.28]], 'leve');
      d.place('Coentro', 'coentro', [[0.42, 0.46, -0.02, 0, 0.4, 0, 0.4], [-0.4, 0.29, -0.3, 0, 3.4, 0, 0.36]], 'folha');
      d.place('Limão', 'limao-gomo', [[-0.72, 0.2, 0.72, 0, 0.8, 1.4, 0.42]], 'leve');
    },
  },
  'pico-de-gallo': {
    vessel: 'clay',
    build: (d) => {
      d.scatter('Tomate em cubos', 'tomate-cubo', 92, { size: 0.25, r1: 0.5, height: 1.4, limit: 0.76, pack: 0.8 }, 'leve').weight = 1.6;
      const on = (x: number, z: number) => 0.44 - 0.25 * (x * x + z * z);
      d.scatter('Cebola', 'cebola-cubo', 36, { size: 0.23, r1: 0.62, height: 1.2, on, limit: 0.76, pack: 0.6 }, 'leve');
      d.scatter('Pimenta verde', 'pimentao-verde-cubo', 24, { size: 0.2, r1: 0.6, height: 1.2, on, limit: 0.76, pack: 0.6 }, 'leve');
      d.scatter('Coentro picado', 'erva-picada', 40, { size: 0.5, r1: 0.62, height: 1.1, on: (x, z) => on(x, z) + 0.12, tilt: 1 }, 'folha');
      d.place('Coentro', 'coentro', [[-0.1, 0.62, -0.1, -0.1, 0.4, 0, 0.5]], 'folha');
      d.place('Limão', 'limao-gomo', [[0.34, 0.6, 0.28, 0.3, 0.8, 1.2, 0.42]], 'leve');
    },
  },
  'milho-mexicano': {
    vessel: 'board',
    build: (d) => {
      const zs: [number, number][] = [[-0.52, 0.05], [0, -0.03], [0.52, 0.04]];
      zs.forEach(([z, r], i) => {
        const o = corn(i + 1);
        d.object(i ? 'Espiga ' + (i + 1) : 'Milho assado', o, 'queda', 'grave', [-0.12, 0.36, z, 0, r, 0]).weight = 0.4;
      });
      zs.forEach(([z, r], i) => {
        const g = paint(roughen(deform(ball(1, 1, 1, 60, 22), (v) => { const k = v.y > 0 ? 1 : 0.12; v.set(v.x * 0.72, v.y * 0.235 * k, v.z * (0.19 + 0.03 * Math.sin(v.x * 9))); v.y += 0.012 * Math.sin(v.x * 20) * k; }), 0.03, 8, i, 2), (x, y, zz) => mix(hex(0xfff7e4), hex(0xf4dfb8), 0.5 + noise3(x * 7, y * 7, zz * 7)));
        d.mesh(i ? 'Creme ' + (i + 1) : 'Creme de iogurte', g as Geo, M.cream(), 'cresce', 'verter', [-0.16, 0.38, z, 0, r, 0], false).weight = 0.3;
      });
      const top = (x: number, z: number) => { const k = zs.reduce((a, b) => (Math.abs(z - b[0]) < Math.abs(z - a[0]) ? b : a)); const w = z - k[0]; return Math.abs(w) < 0.2 && Math.abs(x) < 0.9 ? 0.38 + Math.sqrt(Math.max(0, 0.05 - w * w)) : 0.14; };
      d.scatter('Queijo esfarelado', 'feta-cubo', 90, { size: 0.085, vary: 0.9, r1: 0.62, sx: 1.25, height: 1.1, on: top, pack: 0.6 });
      const chili = d.scatter('Páprica picante', 'gergelim', 80, { size: 0.05, vary: 0.9, r1: 0.62, sx: 1.2, height: 1.1, on: (x, z) => top(x, z) + 0.01 });
      (chili.object as THREE.InstancedMesh).material = make('chili', { color: 0xc0341a, roughness: 0.7 });
      d.place('Coentro', 'erva-picada', Array.from({ length: 14 }, (_, i): Place => [lerp(-0.75, 0.5, d.random()), 0.63, zs[i % 3][0] + (d.random() - 0.5) * 0.14, 0, i, 0, 0.42]), 'folha');
      d.place('Limão', 'limao-gomo', [[-0.98, 0.26, 0.76, 0, 0.8, 1.4, 0.44], [-0.62, 0.26, 0.8, 0, 2.4, 1.4, 0.42]], 'leve');
    },
  },
  /* Japão */
  onigiri: {
    vessel: 'slate', props: () => [placeProp(chopsticks(), 0.1, 0.03, 1.15, 1.5, 0.95)],
    build: (d) => {
      const shape = triangle(0.47, 0.17), xs: [number, number, number][] = [[-0.86, -0.02, 0.22], [0.02, 0.06, -0.1], [0.9, -0.04, 0.12]];
      xs.forEach(([x, z, r], i) => {
        const g = riceBlock(shape, 0.36, 9 + i, (d as unknown as { opt: BuildOptions }).opt.density);
        d.object(i ? 'Onigiri ' + (i + 1) : 'Arroz moldado', g, 'queda', 'grave', [x, 0.51, z, -0.05, r, 0]).weight = 0.55;
      });
      d.object('Alga nori', noriBand(shape, 0.375), 'queda', 'folha', [xs[0][0], 0.51, xs[0][1], -0.05, xs[0][2], 0]).weight = 0.35;
      d.object('Nori 2', noriBand(shape, 0.375), 'queda', 'folha', [xs[1][0], 0.51, xs[1][1], -0.05, xs[1][2], 0]).weight = 0.3;
      d.object('Nori 3', noriBand(shape, 0.375), 'queda', 'folha', [xs[2][0], 0.51, xs[2][1], -0.05, xs[2][2], 0]).weight = 0.3;
      d.place('Gergelim', 'gergelim', xs.flatMap(([x, z, r]) => Array.from({ length: 16 }, (): Place => { const u = (d.random() - 0.5) * 0.36, w = d.random() * 0.2; return [x + Math.sin(r) * 0.2 + u * Math.cos(r), 0.6 + w * (1 - Math.abs(u) * 3.2), z + Math.cos(r) * 0.2 - u * Math.sin(r), 1.5, r, d.random() * 6, 0.045]; })), 'granulado');
      d.place('Cebolinha', 'cebolinha', [[0.46, 0.12, 0.5, 0, 0, 0, 0.3], [0.58, 0.12, 0.42, 0, 1, 0, 0.26], [0.36, 0.12, 0.4, 0, 1, 0, 0.24]], 'leve');
    },
  },
  sunomono: {
    vessel: 'small', props: () => [placeProp(chopsticks(), 1.1, 0.03, 0.15, 0.1, 0.9)],
    build: (d) => {
      d.mesh('Molho de vinagre de arroz', paint(surface(0.53, () => 0.22, 6), hex(0xf0e6b4)), make('molhoClaro', { color: 0xe9dfa0, roughness: 0.04, transparent: true, opacity: 0.55, clearcoat: 1 }), 'cresce', 'verter', [0, 0, 0], false);
      d.scatter('Pepino em lâminas', 'pepino-fino', 74, { size: 0.42, vary: 0.2, r1: 0.4, height: 1.3, pack: 0.42, limit: 0.62, tilt: 1.3 }, 'leve').weight = 1.7;
      d.place('Lâminas no topo', 'pepino-fino', ring(7, 0.15, (a, i) => [0, 0.5 + i * 0.012, 0, 0.1, a, 0.75, 0.42]), 'leve');
      d.scatter('Gergelim', 'gergelim', 74, { size: 0.06, r1: 0.42, height: 1.1, on: (x, z) => 0.62 - 0.55 * (x * x + z * z), tilt: 1.2 });
    },
  },
  'yakisoba-de-legumes': {
    vessel: 'bowlCream', props: () => [placeProp(chopsticks(), 1.3, 0.03, 0.1, 0.12)],
    build: (d) => {
      d.mesh('Macarrão', pastaNest(66, 0.7, 0.3, 0.027, 0xc98a3a, 0x8a4c1a, 8, 0.24), M.gloss(), 'gira', 'grave');
      const on = (x: number, z: number) => 0.55 - 0.22 * (x * x + z * z), o = { r1: 0.58, height: 1.3, on, limit: 0.78 };
      d.scatter('Brócolis', 'brocolis', 8, { size: 0.36, ...o, pack: 0.8 }, 'leve');
      d.scatter('Cenoura', 'cenoura-fatia', 15, { size: 0.36, ...o, tilt: 1.3 }, 'leve');
      d.scatter('Repolho', 'repolho', 12, { size: 0.36, ...o, tilt: 1.3 }, 'folha');
      d.scatter('Pimentão', 'pimentao-vermelho-tira', 11, { size: 0.32, ...o, tilt: 1 }, 'leve');
      d.scatter('Molho reduzido e gergelim', 'gergelim', 60, { size: 0.055, r1: 0.6, height: 1.2, on: (x, z) => on(x, z) + 0.14, tilt: 1 });
      d.place('Cebolinha', 'cebolinha', Array.from({ length: 11 }, (_, i): Place => { const a = i * 2.4, r = 0.15 + (i / 11) * 0.42; return [Math.cos(a) * r, 0.76 - r * 0.2, Math.sin(a) * r, 0.5 * Math.sin(i), i, 0.4 * Math.cos(i), 0.24]; }), 'leve');
    },
  },
  tamagoyaki: {
    vessel: 'tray', props: () => [placeProp(chopsticks(), 0.1, 0.03, 0.95, 1.52, 0.95)],
    build: (d) => {
      const slice = tamago();
      d.object('Omelete enrolada', slice.clone(), 'gira', 'grave', [-0.82, 0.35, -0.04, 0, 0.12, 0]).weight = 0.7;
      [-0.36, 0.08, 0.5, 0.9].forEach((x, i) => { d.object(i ? 'Fatia ' + (i + 2) : 'Fatias', slice.clone(), 'queda', 'leve', [x, 0.33 - i * 0.012, i * 0.02, -0.02, 0.1, 0.24 + i * 0.12]).weight = 0.45; });
      d.place('Cebolinha', 'cebolinha', [[-0.62, 0.12, 0.46, 0, 0, 0, 0.26], [-0.48, 0.12, 0.42, 0, 0.4, 0, 0.22], [0.7, 0.12, 0.47, 0, 0.4, 0, 0.24], [0.84, 0.12, 0.42, 0, 0.4, 0, 0.22]], 'leve');
      d.scatter('Gergelim', 'gergelim', 24, { size: 0.045, r1: 0.4, z: 0.42, sx: 2.4, sz: 0.3, height: 0.8 });
    },
  },
  'donburi-de-tofu': {
    vessel: 'donburi', props: () => [placeProp(chopsticks(), 1.25, 0.03, 0.12, 0.12)],
    build: (d) => {
      const y = 0.46, R = d.vessel.radiusAt(y), h: Height = (x, z, rho) => 0.09 * (1 - rho * rho) + 0.02 * fbm3(x * 9, 1, z * 9);
      const rice = d.fill('Arroz japonês', creamGeo(R, y, h, 0xf6efdf, 0xfffdf4), M.cream(), 0.1, y);
      d.grains('arroz-japones', 900, 0.055, (r) => { const a = r() * TAU, q = Math.sqrt(r()) * R * 0.96, x = Math.cos(a) * q, z = Math.sin(a) * q; return { p: V(x, y + h(x, z, q / R, a) + 0.008, z), n: V(0, 1, 0) }; }, rice.object, 1.3);
      d.scatter('Tofu glaceado', 'tofu', 13, { size: 0.3, vary: 0.1, x: -0.12, r1: 0.34, height: 1.2, on: (x, z) => y + 0.07 + 0.9 * Math.max(0, Math.hypot(x + 0.12, z) - 0.42), pack: 0.86, limit: 0.8 }, 'grave');
      d.scatter('Cenoura', 'cenoura-fio', 26, { size: 0.24, x: 0.42, z: 0.24, r1: 0.18, height: 1.2, on: () => y + 0.08, tilt: 1, limit: 0.8 }, 'leve');
      d.place('Pepino', 'pepino-fino', fan(6, 0, 0, (t) => { const a = lerp(-1.35, -0.3, t); return [Math.cos(a) * 0.52, y + 0.16, Math.sin(a) * 0.52, 0.5, -a, 0.4, 0.38]; }), 'leve');
      d.place('Cebolinha', 'cebolinha', Array.from({ length: 10 }, (_, i): Place => { const a = i * 2.4, r = 0.08 + i * 0.03; return [-0.1 + Math.cos(a) * r, 0.86 - r * 0.6, Math.sin(a) * r, 0.4 * Math.sin(i * 2), i, 0.3, 0.2]; }), 'leve');
      d.scatter('Gergelim', 'gergelim', 60, { size: 0.045, r1: 0.6, height: 1.1, on: () => 0.68, tilt: 1 });
    },
  },
  /* Grécia */
  'salada-grega': {
    vessel: 'bowlBlue',
    build: (d) => {
      const o = { r1: 0.55, height: 1.3, limit: 0.84 };
      d.scatter('Tomate em gomos', 'tomate-gomo', 14, { size: 0.46, ...o, pack: 1.05 }, 'leve');
      d.scatter('Pepino', 'pepino-meia', 15, { size: 0.4, ...o, pack: 0.95 }, 'leve');
      const on = (x: number, z: number) => 0.5 - 0.1 * (x * x + z * z);
      d.scatter('Pimentão verde', 'pimentao-verde', 7, { size: 0.36, ...o, on, tilt: 0.8 }, 'leve');
      d.scatter('Cebola-roxa', 'cebola-roxa', 11, { size: 0.4, ...o, on, tilt: 0.9 }, 'leve');
      d.scatter('Azeitonas', 'azeitona', 12, { size: 0.26, ...o, on: (x, z) => on(x, z) + 0.05 }, 'leve');
      const feta = roughen(weld(box(0.72, 0.17, 0.54, 0.03, 10)), 0.03, 9, 4, 3);
      d.mesh('Queijo feta', paint(feta, (x, y, z) => mix(hex(0xfffdf6), hex(0xebe3d0), 0.5 + noise3(x * 11, y * 11, z * 11))), M.soft(), 'queda', 'grave', [0.02, 0.79, 0, 0.1, 0.5, 0.06]);
      const oreg = d.scatter('Orégano', 'gergelim', 70, { size: 0.035, r1: 0.32, height: 1.1, on: () => 0.88, tilt: 1 });
      (oreg.object as THREE.InstancedMesh).material = make('oregano', { color: 0x5b6b33, roughness: 0.9 });
      d.drape('Azeite', wave(0.34, 3, 2), 0.011, M.oil());
    },
  },
  tzatziki: {
    vessel: 'bowlBlue',
    build: (d) => {
      const y = 0.4, R = d.vessel.radiusAt(y), h = spoonSwirl(0.05, 2.7);
      const H = (x: number, z: number) => { const r = Math.hypot(x, z) / R; return y + h(x, z, r, Math.atan2(z, x)) * smooth(1, 0.88, r); };
      d.fill('Iogurte com pepino', creamGeo(R, y, (x, z, r, a) => h(x, z, r, a) + 0.012 * fbm3(x * 16, 1, z * 16), 0xfdfaf0, 0xe6eed2, 44), M.cream(), 0.1, y);
      d.drizzle('Azeite', tube(Array.from({ length: 60 }, (_, i) => { const t = i / 59, a = -t * TAU * 2.05 + 1.9, r = lerp(0.1, 0.62, t); return V(Math.cos(a) * r, H(Math.cos(a) * r, Math.sin(a) * r) + 0.006, Math.sin(a) * r); }), 0.026, 160, 6, false, (t) => 0.5 + 0.8 * Math.sin(Math.PI * t)), M.oil());
      d.place('Pepino', 'pepino', fan(4, 0, 0, (t) => { const a = lerp(-2.3, -1.1, t); return [Math.cos(a) * 0.62, y + 0.17, Math.sin(a) * 0.62 + t * 0.02, 0.95, (0.5 - t) * 0.7, 0, 0.44]; }), 'leve');
      d.place('Azeitona', 'azeitona', [[0.03, H(0.03, 0.02) + 0.1, 0.02, 0.2, 0.7, 0, 0.3]], 'leve');
      d.place('Endro', 'endro', [[0.12, H(0.1, 0.1) + 0.09, 0.14, 0, 1, 0, 0.5], [-0.16, H(-0.16, 0.05) + 0.06, 0.04, 0, 3.6, 0, 0.42]], 'folha');
      d.place('Pão pita', 'nacho', [[1.28, 0.08, 0.5, 0.05, 0.6, 0, 1.0], [1.42, 0.12, 0.02, 0.1, 2.4, 0.08, 1.0], [1.12, 0.15, 0.86, 0.05, 1.5, 0.08, 0.95]], 'leve');
      const last = d.layers[d.layers.length - 1].object as THREE.InstancedMesh; last.material = M.baked('pita', T.pitaSkin());
    },
  },
  'pao-pita-recheado': {
    vessel: 'plateStone',
    build: (d) => {
      const base: [number, number][] = [[-0.52, 0.12], [0.5, -0.08]];
      base.forEach(([x, z], i) => {
        const g = disc({ r: (a) => 0.72 * (1 + 0.02 * Math.sin(a * 4)), h: 0.075, seg: 56, rings: 14, bevel: 1, top: (u, w) => 0.03 * fbm3(u * 3, 2, w * 3), bottom: (u, w) => 0.03 * fbm3(u * 3, 2, w * 3) });
        d.mesh(i ? 'Pita 2' : 'Pão pita aquecido', fold(g, 0.17, 2.6), M.baked('pita', T.pitaSkin()), 'queda', 'grave', [x, 0.13, z, 0, 1.25 + i * 0.12, 0]).weight = 0.5;
      });
      const inside = (x0: number, z0: number, y: number) => (x: number, z: number) => { const c = Math.cos(1.28), s = Math.sin(1.28), u = (x - x0) * c - (z - z0) * s, w = (x - x0) * s + (z - z0) * c; return y + 2.4 * Math.max(0, Math.abs(w) - 0.1) + 1.2 * Math.max(0, Math.abs(u) - 0.44); };
      const line = (i: number, n: number, span: number, y: number, f: (t: number, k: number) => [number, number, number, number, number]): Place[] => Array.from({ length: n }, (_, k) => { const t = n > 1 ? k / (n - 1) : 0.5, u = lerp(-span, span, t), [dy, rx, ry, rz, s] = f(t, k), a = 1.28; return [base[i][0] + Math.cos(a) * u, y + dy, base[i][1] - Math.sin(a) * u, rx, a + ry, rz, s]; });
      d.place('Repolho', 'repolho', [0, 1].flatMap((i) => line(i, 5, 0.42, 0.55, (_t, k) => [0.02 * (k % 2), 1.2, k, 0.2, 0.44])), 'folha');
      base.forEach(([x, z], i) => { d.scatter(i ? 'Frango 2' : 'Frango grelhado', 'frango', 11, { size: 0.3, x, z, r1: 0.2, height: 1.1, on: inside(x, z, 0.46), pack: 0.75 }, 'grave').weight = 0.5; });
      d.place('Tomate', 'tomate-fatia', [0, 1].flatMap((i) => line(i, 3, 0.34, 0.76, (_t, k) => [0, 0.9, 0.2 * k, 0.1, 0.34])), 'leve');
      d.place('Pepino', 'pepino', [0, 1].flatMap((i) => line(i, 3, 0.26, 0.79, (_t, k) => [0.02 * k, 1.25, 0.3, 0.2, 0.3])), 'leve');
      base.forEach(([x, z], i) => { d.mesh(i ? 'Molho 2' : 'Molho de iogurte', paint(tube(Array.from({ length: 14 }, (_, k) => { const t = k / 13, u = lerp(-0.36, 0.36, t), w = 0.07 * Math.sin(t * 19), a = 1.28; return V(Math.cos(a) * u + Math.sin(a) * w, 0.03 * Math.sin(t * 15), -Math.sin(a) * u + Math.cos(a) * w); }), 0.034, 60, 7), hex(0xfffbf0)), M.cream(), 'cresce', 'verter', [x, 0.88, z], false).weight = 0.35; });
      d.place('Salsinha', 'salsinha', [[-0.5, 0.92, 0.1, 0, 0.6, 0, 0.36], [0.52, 0.92, -0.1, 0, 3, 0, 0.36]], 'folha');
    },
  },
  'iogurte-com-mel-e-nozes': {
    vessel: 'bowlBlue',
    build: (d) => {
      const y = 0.4, R = d.vessel.radiusAt(y), h = spoonSwirl(0.045, 2);
      const H = (x: number, z: number) => { const r = Math.hypot(x, z) / R; return y + h(x, z, r, Math.atan2(z, x)) * smooth(1, 0.88, r); };
      d.fill('Iogurte grego', creamGeo(R, y, h, 0xfffdf6, 0xf3ead8, 44), M.cream(), 0.1, y);
      d.mesh('Mel no centro', disc({ r: (a) => 0.33 * (1 + 0.14 * Math.sin(a * 2 + 1) + 0.09 * Math.sin(a * 5)), h: 0.03, seg: 56, rings: 8, bevel: 1, top: (x, z) => H(x, z) - y, bottom: (x, z) => H(x, z) - y }), M.honey(), 'cresce', 'verter', [0, y + 0.014, 0], false);
      d.scatter('Nozes', 'nozes', 13, { size: 0.23, vary: 0.35, r1: 0.55, height: 1.2, on: (x, z) => H(x, z) + 0.01, pack: 0.7 }, 'granulado');
      d.drape('Fio de mel', wave(0.62, 4, 7), 0.015, M.honey());
      d.place('Hortelã', 'hortela', [[0.34, y + 0.13, -0.28, 0, 0.3, 0.1, 0.42]], 'folha');
    },
  },
  'salada-de-grao-de-bico': {
    vessel: 'bowlCream',
    build: (d) => {
      d.scatter('Grão-de-bico', 'grao-de-bico', 96, { size: 0.17, vary: 0.15, r1: 0.5, height: 1.3, limit: 0.82, pack: 0.95 }).weight = 1.6;
      const on = (x: number, z: number) => 0.4 + 0.05 * (x * x + z * z), o = { r1: 0.6, height: 1.2, on, limit: 0.82 };
      d.scatter('Tomate-cereja', 'tomate-cereja-metade', 11, { size: 0.36, ...o, tilt: 1.2 }, 'leve');
      d.scatter('Pepino em cubos', 'pepino-cubo', 22, { size: 0.32, ...o }, 'leve');
      d.scatter('Cebola-roxa', 'cebola-roxa', 8, { size: 0.32, ...o, on: (x, z) => on(x, z) + 0.12, tilt: 1 }, 'leve');
      d.scatter('Feta', 'feta-cubo', 13, { size: 0.28, ...o, on: (x, z) => on(x, z) + 0.12 }, 'leve');
      d.scatter('Azeitonas', 'azeitona', 7, { size: 0.24, ...o, on: (x, z) => on(x, z) + 0.12 }, 'leve');
      d.place('Salsinha', 'salsinha', [[0, 0.8, 0, 0, 0.6, 0, 0.44], [-0.4, 0.68, 0.24, 0.1, 2.6, 0, 0.32], [0.38, 0.68, -0.28, 0, 4.6, 0, 0.34]], 'folha');
    },
  },
  /* França */
  'crepes-com-morangos': {
    vessel: 'plate',
    build: (d) => {
      const spots: Place[] = [[-0.5, 0.075, 0.02, 0, 2.55, 0], [-0.08, 0.13, -0.06, 0.06, 2.35, 0.04], [0.34, 0.19, -0.12, 0.09, 2.15, 0.06]];
      spots.forEach((p, i) => {
        const g = new THREE.Group(), skin = M.baked('crepe', T.crepeSkin());
        for (let k = 0; k < 4; k++) g.add(new THREE.Mesh(sector(0.9 - k * 0.012, Math.PI / 2 - k * 0.015, 0.026, 0.036 * k, 30, 0.02, 0.02, k * 3 + i), skin));
        g.children.forEach((c) => c.position.set(-0.42, 0, -0.42));
        d.object(i ? 'Crepe ' + (i + 1) : 'Crepes dobrados', g, 'queda', 'folha', p).weight = 0.5;
      });
      d.mesh('Calda de morango', paint(disc({ r: (a) => 0.4 * (1 + 0.16 * Math.sin(a * 3) + 0.1 * Math.sin(a * 5 + 1)), h: 0.03, seg: 56, rings: 6, bevel: 1 }), hex(0xffffff)), M.syrup(), 'cresce', 'verter', [0.12, 0.35, 0.02, 0.06, 0, 0.05], false);
      d.scatter('Morangos', 'morango-quarto', 12, { size: 0.29, r1: 0.26, x: 0.12, height: 1.2, on: (x, z) => 0.36 + 1.2 * Math.max(0, Math.hypot(x - 0.12, z) - 0.28), pack: 0.8 }, 'leve');
      d.place('Morangos inteiros', 'morango', [[0.86, 0.32, 0.56, 1.2, 0.6, 0.4, 0.38], [-0.82, 0.3, 0.74, 1.3, -0.8, 0.3, 0.34]], 'leve');
      const sugar = d.scatter('Açúcar polvilhado', 'gergelim', 150, { size: 0.018, vary: 1, r1: 0.95, height: 0.9, on: (x, z) => (Math.hypot(x, z) < 0.8 ? 0.34 : 0.09), tilt: 2 });
      (sugar.object as THREE.InstancedMesh).material = make('acucar', { color: 0xffffff, roughness: 0.9 });
      d.place('Hortelã', 'hortela', [[0.14, 0.76, 0, 0, 0.3, 0.1, 0.42]], 'folha');
    },
  },
  'tartine-de-cogumelos': {
    vessel: 'board',
    build: (d) => {
      const spots: [number, number, number][] = [[-0.62, 0.02, 1.35], [0.62, -0.02, 1.5]];
      spots.forEach(([x, z, r], i) => { d.mesh(i ? 'Pão 2' : 'Pão de fermentação natural', rimUv(breadGeo(0.82, 0.5, 0.17), 0.82, 0.5), M.baked('bread', T.breadSlice()), 'queda', 'grave', [x, 0.235, z, 0, r, 0]).weight = 0.5; });
      spots.forEach(([x, z, r], i) => { const g = paint(disc({ r: (a) => 0.42 * (1 + 0.55 * Math.cos(a) ** 2) * (1 + 0.05 * Math.sin(a * 7)), h: 0.05, seg: 60, rings: 9, bevel: 1, top: (u, w) => 0.03 * fbm3(u * 7, 3, w * 7) }), hex(0xfffaf0)); d.mesh(i ? 'Ricota 2' : 'Creme de ricota', g, M.cream(), 'cresce', 'verter', [x, 0.33, z, 0, r, 0], false).weight = 0.4; });
      spots.forEach(([x, z, r], i) => { const c = Math.cos(r), s = Math.sin(r); const on = (px: number, pz: number) => { const u = (px - x) * c - (pz - z) * s, w = (px - x) * s + (pz - z) * c; return 0.36 + 1.6 * Math.max(0, Math.hypot(u / 1.8, w) - 0.27); }; d.scatter(i ? 'Cogumelos 2' : 'Cogumelos dourados', 'cogumelo', 19, { size: 0.36, x, z, r1: 0.26, sz: 1.9, height: 1.2, on, tilt: 1, pack: 0.5 }, 'leve').weight = 0.7; });
      d.place('Tomilho', 'tomilho', [[-0.62, 0.66, 0.06, 0, 0.5, 0, 0.5], [-0.56, 0.64, -0.36, 0, 2.2, 0, 0.4], [0.62, 0.66, 0, 0, 0.9, 0, 0.5], [0.6, 0.64, 0.36, 0, 2.6, 0, 0.4]], 'folha');
      spots.forEach(([x, z], i) => { d.drape(i ? 'Azeite 2' : 'Azeite', wave(0.46, 3, 4 + i, x, z, true), 0.01, M.oil()).weight = 0.4; });
    },
  },
  'creme-de-chocolate': {
    vessel: 'ramekin',
    build: (d) => {
      const y = 0.45, R = d.vessel.radiusAt(y);
      d.fill('Creme de chocolate', creamGeo(R, y, spoonSwirl(0.022, 1.6), 0x33160b, 0x52280f, 36), make('ganache', { vertexColors: true, roughness: 0.24, clearcoat: 0.8, clearcoatRoughness: 0.16 }), 0.09, y);
      d.scatter('Raspas de chocolate', 'chocolate', 20, { size: 0.3, r1: 0.24, height: 1.1, on: (x, z) => y + 0.03 + 0.5 * Math.max(0, Math.hypot(x, z) - 0.25), tilt: 1.6, pack: 0.7 }, 'leve');
      d.place('Morango', 'morango-metade', [[-0.2, y + 0.24, 0.13, 0.6, 2.4, 0.2, 0.36]], 'leve');
      d.place('Hortelã', 'hortela', [[0.13, y + 0.23, -0.05, 0, 0.3, 0.1, 0.36]], 'folha');
      const salt = d.scatter('Flor de sal', 'gergelim', 22, { size: 0.028, vary: 1, r1: 0.45, height: 1, on: () => y + 0.02, tilt: 2 });
      (salt.object as THREE.InstancedMesh).material = make('acucar', { color: 0xffffff, roughness: 0.9 });
    },
  },
  'salada-de-cenoura': {
    vessel: 'plateDark',
    build: (d) => {
      const h = (x: number, z: number) => 0.06 + 0.4 * Math.max(0, 1 - (x * x + z * z) / 0.42);
      d.mesh('Cenoura ralada', carrotNest(300, 0.62, 0.42), M.wet(), 'cresce', 'granulado', [0, 0.05, 0]);
      d.scatter('Fios soltos', 'cenoura-fio', 30, { size: 0.3, vary: 0.3, r1: 0.42, height: 1.2, on: (x, z) => h(x, z) + 0.1, tilt: 1 }, 'leve');
      d.scatter('Salsinha picada', 'erva-picada', 34, { size: 0.4, r1: 0.52, height: 1.1, on: (x, z) => h(x, z) + 0.14, tilt: 1.2 }, 'folha');
      d.place('Salsinha', 'salsinha', [[0.02, 0.56, 0.02, 0, 0.5, 0, 0.46]], 'folha');
      d.place('Limão-siciliano', 'limao-siciliano-gomo', [[0.86, 0.22, 0.46, 0, 0.8, 1.4, 0.48], [0.96, 0.22, 0.06, 0, 1.7, 1.4, 0.46]], 'leve');
      d.drape('Vinagrete de mostarda', wave(0.46, 3.5, 6), 0.011, M.oil());
    },
  },
  'omelete-francesa': {
    vessel: 'plate',
    build: (d) => {
      const g = deform(weld(new THREE.SphereGeometry(1, 64, 30)), (v) => {
        const t = v.x, w = Math.pow(Math.max(0, 1 - Math.pow(Math.abs(t), 2.6)), 0.5) / Math.max(0.02, Math.sqrt(1 - Math.min(0.9999, t * t)));
        v.set(t * 0.98, v.y * 0.24 * w * (v.y < 0 ? 0.62 : 1), v.z * 0.32 * w);
        v.z += 0.16 * t * t; v.y += 0.012 * fbm3(v.x * 5, v.y * 5, v.z * 5) + 0.014 * Math.sin(v.x * 9 + v.z * 5);
        v.y -= 0.03 * Math.exp(-((v.z - 0.14 - 0.1 * t * t) ** 2) * 190) * (v.y > 0 ? 1 : 0);
      });
      d.mesh('Omelete enrolada', paint(g, (x, y, z) => mix(hex(0xf9cf4a), hex(0xffe488), 0.5 + 0.8 * fbm3(x * 3, y * 4, z * 4))), make('omelete', { vertexColors: true, roughness: 0.4, clearcoat: 0.45, clearcoatRoughness: 0.3, normalMap: T.normalFrom('glaze', 8, 1.6, 2, 6) }), 'gira', 'grave', [0, 0.21, -0.05, 0, 0.2, 0]);
      d.mesh('Manteiga', paint(disc({ r: 0.1, h: 0.05, seg: 20, rings: 3, bevel: 1 }), hex(0xffe79a)), M.gloss(), 'queda', 'leve', [-0.1, 0.45, -0.03, 0.05, 0, 0.05]);
      d.scatter('Cebolinha fina', 'cebolinha-fina', 56, { size: 0.32, vary: 0.4, r1: 0.55, sx: 1.25, sz: 0.36, height: 1, on: (x, z) => 0.21 + 0.24 * Math.sqrt(Math.max(0, 1 - x * x - (z / 0.34) ** 2)), tilt: 0.6 }, 'folha');
      d.place('Salsinha', 'salsinha', [[0.72, 0.12, 0.62, 0, 0.6, 0, 0.5], [0.52, 0.12, 0.72, 0, 5.4, 0, 0.4]], 'folha');
      d.place('Tomate-cereja', 'tomate-cereja-metade', [[-0.62, 0.23, 0.62, 0.1, 0, 0.1, 0.4], [-0.86, 0.23, 0.42, 0.2, 1, 0, 0.38], [-0.36, 0.23, 0.78, 0, 2, 0.1, 0.38]], 'leve');
    },
  },
};
export type DishId = keyof typeof DISHES;

/* ── Geometrias específicas ─────────────────────────────── */
/** Conteúdo visto através da taça: superfície e lateral acompanhando o vidro. */
function glassFill(d: DishBuilder, y: number, h: Height, a: number, b: number): Geo {
  const prof: [number, number][] = [[1e-4, 0.355]];
  for (let i = 1; i <= 22; i++) { const yy = lerp(0.355, y, i / 22); prof.push([Math.max(0.01, d.vessel.radiusAt(yy) - 0.014), yy]); }
  const side = paint(lathe(prof, 72), (x, yy, z) => mix(hex(a), hex(b), 0.4 + 0.6 * noise3(x * 6, yy * 6, z * 6)));
  return merge([side, creamGeo(prof[prof.length - 1][0], y, h, a, b, 34)]);
}

/** Setor de disco com espessura: triângulos de quesadilla e crepes dobrados. */
function sector(R: number, span: number, h: number, y: number, seg: number, wave = 0.02, drape = 0, seed = 0): Geo {
  const rings = 12, pos: number[] = [], uv: number[] = [], idx: number[] = [], cols = seg + 1;
  const P = (i: number, j: number, side: number) => {
    const rho = i / rings, a = (j / seg) * span, e = Math.min(1, Math.min(rings - i, j, seg - j) / 1.5);
    const x = Math.cos(a) * rho * R, z = Math.sin(a) * rho * R;
    return [x, y + (side * h * (0.45 + 0.55 * e)) / 2 + wave * fbm3(x * 4 + seed, seed, z * 4) - drape * rho * rho, z, 0.5 + (Math.cos(a + 0.4) * rho) / 2, 0.5 + (Math.sin(a + 0.4) * rho) / 2];
  };
  for (const s of [1, -1]) for (let i = 0; i <= rings; i++) for (let j = 0; j <= seg; j++) { const [x, yy, z, u, v] = P(i, j, s); pos.push(x, yy, z); uv.push(u, v); }
  const n = (rings + 1) * cols;
  for (let i = 0; i < rings; i++) for (let j = 0; j < seg; j++) {
    const a = i * cols + j, b = a + 1, c = a + cols, d = c + 1;
    idx.push(a, b, c, b, d, c, a + n, c + n, b + n, b + n, c + n, d + n);
  }
  for (let j = 0; j < seg; j++) { const a = rings * cols + j, b = a + 1; idx.push(a, b, a + n, b, b + n, a + n); }
  for (let i = 0; i < rings; i++) for (const j of [0, seg]) { const a = i * cols + j, b = a + cols; if (j) idx.push(a, a + n, b, b, a + n, b + n); else idx.push(a, b, a + n, b, b + n, a + n); }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(idx); g.computeVertexNormals();
  return g;
}

function corn(seed: number): THREE.Object3D {
  const g = new THREE.Group(), r = rng(seed * 7);
  const prof = (t: number) => 0.2 * Math.pow(Math.sin(Math.PI * Math.min(1, t * 0.82 + 0.16)), 0.42);
  const core = paint(lathe(Array.from({ length: 20 }, (_, i): [number, number] => [Math.max(1e-3, prof(i / 19) - 0.03), lerp(-0.85, 0.85, i / 19)]), 20).rotateZ(-Math.PI / 2) as Geo, hex(0xf3d06a));
  g.add(new THREE.Mesh(core, M.soft()));
  const kernel = paint(ball(0.052, 0.05, 0.043, 7, 6), (_x, y) => mix(hex(0xf3a712), hex(0xffd95c), y * 12 + 0.4));
  const rows = 14, per = 24, m = new THREE.InstancedMesh(kernel, M.skin(), rows * per), o = new THREE.Object3D();
  let k = 0;
  const char = new THREE.Color(), base = new THREE.Color(1, 1, 1);
  for (let i = 0; i < per; i++) for (let j = 0; j < rows; j++) {
    const t = (i + 0.5) / per, a = ((j + (i % 2) * 0.04) / rows) * TAU, R = prof(t), s = 0.72 + 0.4 * Math.sin(Math.PI * Math.min(1, t + 0.12));
    o.position.set(lerp(-0.83, 0.83, t), Math.cos(a) * R, Math.sin(a) * R);
    o.rotation.set(a, 0, 0); o.scale.setScalar(s * range(r, 0.94, 1.05)); o.updateMatrix();
    m.setMatrixAt(k, o.matrix);
    m.setColorAt(k, char.copy(base).lerp(hex(0x5a2a0c), smooth(0.2, 0.75, noise3(t * 14, a * 2.2, seed) * 0.8 + (r() - 0.3) * 0.7) * 0.85));
    k++;
  }
  m.computeBoundingSphere(); g.add(m);
  // Palha recolhida como cabo.
  const husk = M.leaf('husk', T.huskMap());
  for (let i = 0; i < 9; i++) {
    const l = new THREE.Mesh(leafStrip(range(r, 0.55, 0.85), 0.2), husk), a = (i / 9) * TAU;
    l.position.set(0.8, Math.cos(a) * 0.07, Math.sin(a) * 0.07);
    l.rotation.set(0, Math.PI / 2 + Math.sin(a) * 0.32, 0); l.rotateX(-Math.cos(a) * 0.34 + 0.06);
    g.add(l);
  }
  return g;
}
const leafStrip = (l: number, w: number): Geo => {
  const g = new THREE.PlaneGeometry(1, 1, 6, 10);
  const p = g.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < p.count; i++) { const s = p.getX(i) * 2, t = p.getY(i) + 0.5; p.setXYZ(i, s * (w / 2) * (1 - 0.6 * t * t), 0.05 * s * s - 0.12 * t * t, t * l); }
  g.computeVertexNormals();
  return g;
};

/** Contorno de triângulo com cantos arredondados, do onigiri. */
function triangle(size: number, round: number): THREE.Vector2[] {
  const c = [0, 1, 2].map((i) => new THREE.Vector2(Math.sin((i * TAU) / 3) * size, Math.cos((i * TAU) / 3) * size)), out: THREE.Vector2[] = [];
  c.forEach((_, i) => { const a0 = Math.PI / 2 - (i * TAU) / 3; for (let k = 0; k <= 10; k++) { const a = a0 + Math.PI / 3 - (k / 10) * ((2 * Math.PI) / 3); const inner = c[i].clone().multiplyScalar((size - round) / size); out.push(new THREE.Vector2(inner.x + Math.cos(a) * round, inner.y + Math.sin(a) * round)); } });
  return out;
}
function riceBlock(shape: THREE.Vector2[], depth: number, seed: number, density: number): THREE.Object3D {
  const s = new THREE.Shape(shape), bevel = 0.09;
  const g = new THREE.ExtrudeGeometry(s, { depth: depth - bevel * 2, bevelEnabled: true, bevelSize: bevel, bevelThickness: bevel, bevelOffset: -bevel, bevelSegments: 5, curveSegments: 4 });
  g.translate(0, 0, -(depth / 2 - bevel));
  const body = new THREE.Mesh(paint(g, hex(0xf4ecdb)), M.cream()), group = new THREE.Group();
  group.add(body);
  // Grãos espalhados por amostragem de área nos triângulos.
  const flat = g.index ? (g.toNonIndexed() as Geo) : g, p = flat.attributes.position, n = p.count / 3, cum = new Float32Array(n), a = V(0, 0, 0), b = V(0, 0, 0), c = V(0, 0, 0);
  let sum = 0;
  for (let i = 0; i < n; i++) { a.fromBufferAttribute(p, i * 3); b.fromBufferAttribute(p, i * 3 + 1); c.fromBufferAttribute(p, i * 3 + 2); sum += b.sub(a).cross(c.sub(a)).length(); cum[i] = sum; }
  const helper = new DishBuilder({ floor: () => 0, radiusAt: () => 1, inner: 1, top: 0, object: group }, { density, record: false }, seed);
  helper.grains('arroz-japones', 820, 0.062, (r) => {
    const t = r() * sum; let lo = 0, hi = n - 1; while (lo < hi) { const m = (lo + hi) >> 1; if (cum[m] < t) lo = m + 1; else hi = m; }
    a.fromBufferAttribute(p, lo * 3); b.fromBufferAttribute(p, lo * 3 + 1); c.fromBufferAttribute(p, lo * 3 + 2);
    let u = r(), v = r(); if (u + v > 1) { u = 1 - u; v = 1 - v; }
    const nn = b.clone().sub(a).cross(c.clone().sub(a)).normalize();
    return { p: a.clone().addScaledVector(b.clone().sub(a), u).addScaledVector(c.clone().sub(a), v), n: nn };
  }, group, 0.5);
  return group;
}
function noriBand(shape: THREE.Vector2[], depth: number): THREE.Object3D {
  // Faixa que desce pela frente, passa por baixo e sobe por trás.
  const bottom = Math.min(...shape.map((p) => p.y)), w = 0.36, top = 0.0, d = depth / 2 + 0.05, path: [number, number][] = [];
  for (let i = 0; i <= 8; i++) path.push([lerp(top, bottom + 0.07, i / 8), d]);
  for (let i = 1; i <= 5; i++) { const a = (i / 5) * (Math.PI / 2); path.push([bottom + 0.07 - Math.sin(a) * 0.105, d - 0.09 + Math.cos(a) * 0.09]); }
  const half = path.length;
  for (let i = half - 1; i >= 0; i--) path.push([path[i][0], -path[i][1]]);
  const g = new THREE.PlaneGeometry(w, 1, 6, path.length - 1), p = g.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < p.count; i++) { const row = Math.floor(i / 7), [y, z] = path[row]; p.setXYZ(i, p.getX(i), y, z + Math.sign(z) * 0.006 * noise3(p.getX(i) * 9, y * 9, 1)); }
  g.computeVertexNormals();
  return new THREE.Mesh(g, make('nori', { map: T.mottled('nori', ['#0b1a12', '#1d3324', '#12241a'], 32, 23, 2, 2), roughness: 0.55, side: THREE.DoubleSide, normalMap: T.normalFrom('linen', 64, 4, 2, 22) }));
}
function tamago(): THREE.Object3D {
  const s = 0.23, sq: THREE.Vector2[] = [];
  for (let i = 0; i < 48; i++) { const a = (i / 48) * TAU, c = Math.cos(a), n = Math.sin(a), k = Math.pow(Math.pow(Math.abs(c), 5) + Math.pow(Math.abs(n), 5), -0.2); sq.push(new THREE.Vector2(c * k * s * 1.14, n * k * s)); }
  const depth = 0.4, g = new THREE.ExtrudeGeometry(new THREE.Shape(sq), { depth, bevelEnabled: true, bevelSize: 0.018, bevelThickness: 0.018, bevelSegments: 3 });
  g.translate(0, 0, -depth / 2);
  const uv = g.attributes.uv as THREE.BufferAttribute, p = g.attributes.position;
  for (let i = 0; i < p.count; i++) uv.setXY(i, p.getX(i) / (s * 2.4) + 0.5, 0.5 - p.getY(i) / (s * 2.12));
  // Fatia com o corte em espiral voltado para +x.
  const skin = make('tamagoPele', { map: T.mottled('tpele', ['#f6cf52', '#e2a23a', '#f9da6a'], 8, 5, 1, 1.6), roughness: 0.45, clearcoat: 0.3, clearcoatRoughness: 0.3 });
  const m = new THREE.Mesh(g, [M.cut('tamago', T.tamagoSlice(), 0.4, 0.4), skin]);
  m.rotation.y = 0;
  const o = new THREE.Group(); o.add(m); return o;
}
function carrotNest(n: number, R: number, h: number): Geo {
  const r = rng(6), list: Geo[] = [], a = hex(0xee6f12), b = hex(0xfbae4a);
  for (let i = 0; i < n; i++) {
    const k = Math.pow(i / n, 1.2), rad = R * Math.sqrt(1 - k) * Math.sqrt(r()), an = r() * TAU, dir = r() * TAU, l = range(r, 0.24, 0.5), x = Math.cos(an) * rad, z = Math.sin(an) * rad, y = 0.02 + h * (1 - (rad / R) ** 2) * Math.min(1, k + 0.3) + range(r, 0, 0.03);
    const p = [-0.5, -0.17, 0.17, 0.5].map((t, j) => V(x + Math.cos(dir) * l * t + range(r, -0.04, 0.04), Math.max(0.015, y + 0.05 * (1 - 4 * t * t) + (j % 2 ? 0.015 : 0)), z + Math.sin(dir) * l * t + range(r, -0.04, 0.04)));
    const s = r();
    list.push(paint(tube(p, 0.0165, 8, 4), (xx, yy, zz) => mix(a, b, s * 0.6 + 0.4 * noise3(xx * 6, yy * 6, zz * 6))));
  }
  return merge(list);
}

/* ── Prato pronto para uso nas cenas ────────────────────── */
export interface Stage { label: string; from: number; to: number; sound: Layer['sound'] }
export class Dish {
  group = new THREE.Group();
  stages: Stage[] = [];
  private spans: { layer: Layer; from: number; to: number }[] = [];
  height: number;
  constructor(public id: string, builder: DishBuilder, props: THREE.Object3D[]) {
    const v = builder.vessel;
    v.object.traverse((o) => { if ((o as THREE.Mesh).isMesh) { o.castShadow = o.receiveShadow = true; } });
    this.group.add(v.object, ...builder.layers.map((l) => l.object));
    for (const p of props) { p.userData.prop = true; p.traverse((o) => { if ((o as THREE.Mesh).isMesh) o.castShadow = o.receiveShadow = true; }); this.group.add(p); }
    this.height = v.top;
    const total = builder.layers.reduce((s, l) => s + l.weight, 0);
    let at0 = 0;
    for (const layer of builder.layers) {
      const from = at0 / total; at0 += layer.weight; const to = at0 / total;
      this.spans.push({ layer, from, to: Math.min(1, to + 0.02) });
      // Rótulos numerados ("Tortilha 2") pertencem à etapa anterior.
      if (/ \d$/.test(layer.label) && this.stages.length) this.stages[this.stages.length - 1].to = to;
      else this.stages.push({ label: layer.label, from, to, sound: layer.sound });
    }
    this.group.userData.dish = id;
  }
  /** Progresso da montagem, 0 (louça vazia) a 1 (pronto). */
  assemble(p: number) { for (const s of this.spans) s.layer.assemble(clamp01((p - s.from) / (s.to - s.from))); }
  /** Separa os ingredientes: 0 montado, 1 flutuando. */
  explode(e: number, time: number) { for (const s of this.spans) s.layer.explode(e, time); }
  /** Sequência usada nas transições: cada camada sai um pouco depois da outra. */
  scatterOut(e: number, time: number) { const n = this.spans.length; this.spans.forEach((s, i) => s.layer.explode(clamp01(e * 1.6 - ((n - 1 - i) / n) * 0.6), time)); }
  dispose() { this.group.traverse((o) => { if ((o as THREE.InstancedMesh).isInstancedMesh) (o as THREE.InstancedMesh).dispose(); }); }
}

export function buildDish(id: string, density = 1, record = false): Dish {
  const spec = DISHES[id];
  if (!spec) throw new Error(`Prato sem modelo: ${id}`);
  const seed = [...id].reduce((h, c) => Math.imul(h ^ c.charCodeAt(0), 16777619), 2166136261);
  const b = new DishBuilder(VESSELS[spec.vessel](), { density, record }, seed);
  spec.build(b);
  return new Dish(id, b, spec.props?.() ?? []);
}
