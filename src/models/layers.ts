/** Camadas de um prato: cada uma sabe se montar (0→1, reversível) e se separar em peças flutuantes. */
import * as THREE from 'three';
import { heights } from './height';
import { sampleDrop, simulateDrop, type DropTrack } from '../animations/settle';
import { clamp01, lerp, range, rng, smooth, type Rng } from '../utils/random';
import { tube, type Geo } from './geometry';
import type { Material } from './materials';
import { piece, type PieceId } from './pieces';
import type { Vessel } from './vessels';

/** Som tocado quando a camada começa a entrar. */
export type LayerSound = 'verter' | 'grave' | 'leve' | 'granulado' | 'folha' | 'fio';

export interface Layer {
  label: string;
  sound: LayerSound;
  /** Quanto da rolagem esta camada ocupa. */
  weight: number;
  object: THREE.Object3D;
  assemble(q: number): void;
  explode(e: number, time: number): void;
}

/** [x, y, z, rotX, rotY, rotZ, escala] */
export type Place = [number, number, number, number?, number?, number?, number?];

export interface BuildOptions {
  /** 0,35 a 1: proporção de peças soltas. */
  density: number;
  /** Grava a queda quadro a quadro para a montagem pela rolagem. */
  record: boolean;
}

const _m = new THREE.Matrix4(), _p = new THREE.Vector3(), _v = new THREE.Vector3(), _q = new THREE.Quaternion(), _q2 = new THREE.Quaternion(), _s = new THREE.Vector3();
const _e = new THREE.Euler(), _axis = new THREE.Vector3(), UP = new THREE.Vector3(0, 1, 0);
const easeOut = (t: number) => 1 - (1 - t) ** 3;
/** Queda com um quique curto. */
const bounce = (t: number) => { if (t < 0.72) return (t / 0.72) ** 2; const u = (t - 0.72) / 0.28; return 1 - 0.09 * Math.sin(u * Math.PI) * (1 - u * 0.4); };

abstract class Instances implements Layer {
  weight = 1;
  object: THREE.InstancedMesh;
  protected pos: Float32Array; protected quat: Float32Array; protected size: Float32Array; protected wild: Float32Array;
  private q = 1; private e = 0;
  constructor(public label: string, public sound: LayerSound, id: PieceId, protected n: number, private free: boolean, r: Rng) {
    const p = piece(id);
    this.object = new THREE.InstancedMesh(p.geo, p.mat, n);
    this.object.name = id;
    this.object.castShadow = this.object.receiveShadow = true;
    this.pos = new Float32Array(n * 3); this.quat = new Float32Array(n * 4); this.size = new Float32Array(n);
    this.wild = Float32Array.from({ length: n * 4 }, r);
    this.object.frustumCulled = false;
  }
  protected abstract position(i: number, q: number, out: THREE.Vector3): void;
  protected spin(q: number, _i: number): number { return 1 - q; }
  protected write() {
    const { q, e } = this, o = this.object;
    for (let i = 0; i < this.n; i++) {
      this.position(i, q, _p);
      const w = this.wild, a = i * 4;
      _q.set(this.quat[a], this.quat[a + 1], this.quat[a + 2], this.quat[a + 3]);
      const sp = this.spin(q, i);
      if (sp > 0.001 || e > 0.001) {
        _axis.set(w[a] - 0.5, w[a + 1] - 0.5, w[a + 2] - 0.5).normalize();
        _q.premultiply(_q2.setFromAxisAngle(_axis, sp * 5 + e * (1.2 + w[a + 3] * 2.4) + e * this.time * 0.25 * (w[a] - 0.5)));
      }
      if (e > 0.001) {
        const d = Math.hypot(_p.x, _p.z) + 0.001, out = e * (0.25 + w[a] * 0.75), lift = e * (0.35 + w[a + 1] * 1.15);
        _p.x += (_p.x / d) * out + Math.sin(this.time * 0.7 + w[a + 2] * 9) * 0.04 * e;
        _p.y += lift + Math.sin(this.time * 0.9 + w[a + 3] * 9) * 0.06 * e;
        _p.z += (_p.z / d) * out;
      }
      const appear = this.visible(i, q);
      _s.setScalar(this.size[i] * appear);
      o.setMatrixAt(i, _m.compose(_p, _q, _s));
    }
    o.instanceMatrix.needsUpdate = true;
  }
  protected visible(_i: number, q: number): number { return q <= 0 ? 0 : 1; }
  private time = 0;
  assemble(q: number) { if (q !== this.q) { this.q = q; this.object.visible = q > 0; this.write(); } }
  explode(e: number, time: number) {
    if (!this.free) return;
    if (e < 0.001 && this.e < 0.001) return;
    this.e = e < 0.001 ? 0 : e; this.time = time; this.write();
  }
  protected ready() { this.write(); this.object.computeBoundingSphere(); }
}

/** Peças com posição definida, que caem uma após a outra. */
class Placed extends Instances {
  constructor(label: string, sound: LayerSound, id: PieceId, list: Place[], r: Rng, private height = 1.7) {
    super(label, sound, id, list.length, true, r);
    list.forEach(([x, y, z, rx = 0, ry = 0, rz = 0, s = 1], i) => {
      this.pos.set([x, y, z], i * 3); this.size[i] = s;
      _q.setFromEuler(_e.set(rx, ry, rz, 'YXZ')).toArray(this.quat, i * 4);
    });
    this.ready();
  }
  private local(i: number, q: number) { const span = 0.45, s = this.n > 1 ? (i / (this.n - 1)) * (1 - span) : 0; return clamp01((q - s) / (this.n > 1 ? span : 1)); }
  protected position(i: number, q: number, out: THREE.Vector3) {
    out.fromArray(this.pos, i * 3);
    const t = this.local(i, q);
    if (t < 1) out.y += this.height * (1 - bounce(t));
  }
  protected spin(q: number, i: number) { return (1 - easeOut(this.local(i, q))) * 0.4; }
  protected visible(i: number, q: number) { return smooth(0, 0.12, this.local(i, q)); }
}

/** Muitas peças soltas, com colisão entre si e com a louça. */
class Scattered extends Instances {
  private track: DropTrack;
  constructor(label: string, sound: LayerSound, id: PieceId, n: number, o: ScatterOptions, floor: (x: number, z: number) => number, record: boolean, r: Rng, wall = floor) {
    super(label, sound, id, n, true, r);
    const p = piece(id), scale = Array.from({ length: n }, () => o.size * (1 + (r() - 0.5) * (o.vary ?? 0.25)));
    const h = o.height ?? 1.3;
    this.track = simulateDrop({
      count: n, radius: (i) => p.r * scale[i] * (o.pack ?? (p.flat ? 0.55 : 0.85)), random: r, limit: o.limit,
      floor, frames: record ? 72 : 1, grip: o.on ? 0.12 : p.flat ? 0.4 : 0.8,
      spawn: () => {
        const a = r() * Math.PI * 2, d = Math.sqrt(range(r, (o.r0 ?? 0) ** 2, o.r1 ** 2));
        return [(o.x ?? 0) + Math.cos(a) * d * (o.sx ?? 1), h + r() * 0.35, (o.z ?? 0) + Math.sin(a) * d * (o.sz ?? 1)];
      },
    });
    const last = (this.track.frames - 1) * n * 3, e = 0.02;
    for (let i = 0; i < n; i++) {
      this.size[i] = scale[i];
      const x = this.track.data[last + i * 3], y = this.track.data[last + i * 3 + 1], z = this.track.data[last + i * 3 + 2];
      this.pos.set([x, y, z], i * 3);
      if (p.flat) {
        _axis.set(floor(x - e, z) - floor(x + e, z), 2 * e, floor(x, z - e) - floor(x, z + e)).normalize();
        const tilt = o.tilt ?? 0.45;
        _axis.x += (r() - 0.5) * tilt; _axis.z += (r() - 0.5) * tilt; _axis.normalize();
        _q.setFromUnitVectors(UP, _axis).multiply(_q2.setFromAxisAngle(UP, r() * Math.PI * 2));
      } else _q.setFromEuler(_e.set(r() * 6.28, r() * 6.28, r() * 6.28));
      _q.toArray(this.quat, i * 4);
      this.keepInside(i, p.geo.attributes.position, wall);
    }
    this.ready();
  }
  /** A física trata cada peça como bola. Aqui a forma real é conferida: o que atravessaria a louça volta para dentro. */
  private keepInside(i: number, shape: THREE.BufferAttribute | THREE.InterleavedBufferAttribute, wall: (x: number, z: number) => number) {
    const p = _p.fromArray(this.pos, i * 3), x0 = p.x, y0 = p.y, z0 = p.z, step = Math.max(1, Math.floor(shape.count / 90));
    for (let k = 0; k < 8; k++) {
      let deep = 0;
      for (let v = 0; v < shape.count; v += step) { _v.fromBufferAttribute(shape, v).multiplyScalar(this.size[i]).applyQuaternion(_q).add(p); deep = Math.max(deep, wall(_v.x, _v.z) - _v.y); }
      if (deep < 0.03) break;
      const d = Math.hypot(p.x, p.z), back = d > 0.3 ? 1 - Math.min(0.12, (deep * 0.5) / d) : 1; p.x *= back; p.z *= back; p.y += deep * 0.6;
    }
    const dx = p.x - x0, dy = p.y - y0, dz = p.z - z0; if (!dx && !dy && !dz) return;
    p.toArray(this.pos, i * 3);
    // O desvio entra aos poucos na queda gravada, para a peça não saltar no fim.
    const { data, frames } = this.track, count = this.size.length;
    for (let f = 0; f < frames; f++) { const w = frames > 1 ? f / (frames - 1) : 1, o = (f * count + i) * 3; data[o] += dx * w; data[o + 1] += dy * w; data[o + 2] += dz * w; }
  }
  protected position(i: number, q: number, out: THREE.Vector3) {
    if (q >= 1 || this.track.frames === 1) { out.fromArray(this.pos, i * 3); if (q < 1) out.y += (1 - q) * 1.4; } else sampleDrop(this.track, i, q, out);
  }
  protected spin(q: number, i: number) { const d = this.track.delay[i]; return 1 - smooth(d, Math.min(1, d + 0.38), q); }
  protected visible(i: number, q: number) { const d = this.track.delay[i]; return smooth(d - 0.001, d + 0.05, q); }
}

export interface ScatterOptions {
  size: number; vary?: number;
  /** Centro e raio da área de queda. */
  x?: number; z?: number; r0?: number; r1: number; sx?: number; sz?: number;
  height?: number; limit?: number; tilt?: number; pack?: number;
  /** Superfície própria, quando não for a do prato. */
  on?: (x: number, z: number) => number;
}

/** Malha única que entra por um movimento simples. */
class Single implements Layer {
  weight = 1; private e = 0; private q = 1; private base: THREE.Vector3; private rot: THREE.Euler; private k: number;
  constructor(public label: string, public sound: LayerSound, public object: THREE.Object3D, private how: Entrance, private seed: number, private free: boolean) {
    this.base = object.position.clone(); this.rot = object.rotation.clone(); this.k = object.scale.x;
    object.traverse((o) => { if ((o as THREE.Mesh).isMesh) o.castShadow = o.receiveShadow = true; });
  }
  assemble(q: number) { this.q = q; this.apply(0); }
  explode(e: number, t: number) { if (!this.free || (e < 0.001 && this.e === 0)) return; this.e = e < 0.001 ? 0 : e; this.apply(t); }
  private apply(t: number) {
    const o = this.object, q = clamp01(this.q), e = this.e;
    o.visible = q > 0;
    o.position.copy(this.base); o.rotation.copy(this.rot); o.scale.setScalar(this.k);
    if (this.how === 'queda') { o.position.y += 1.8 * (1 - bounce(q)); o.scale.setScalar(this.k * smooth(0, 0.12, q)); }
    if (this.how === 'cresce') { const s = 0.001 + 0.999 * easeOut(q); o.scale.set(this.k * lerp(0.35, 1, s), this.k * s, this.k * lerp(0.35, 1, s)); }
    if (this.how === 'gira') { o.rotation.y += (1 - easeOut(q)) * 4.5; o.position.y += 0.9 * (1 - easeOut(q)); o.scale.setScalar(this.k * smooth(0, 0.3, q)); }
    if (e) {
      const d = Math.hypot(this.base.x, this.base.z), f = Math.sin(this.seed * 12.9) * 0.5 + 0.5;
      if (d > 0.05) { o.position.x += (this.base.x / d) * e * 0.5; o.position.z += (this.base.z / d) * e * 0.5; }
      o.position.y += e * (0.3 + f * 0.7) + Math.sin(t * 0.8 + this.seed) * 0.05 * e;
      o.rotation.x += e * (f - 0.5) * 0.8; o.rotation.y += e * (0.6 + f);
    }
  }
}
export type Entrance = 'queda' | 'cresce' | 'gira';

/** Creme ou caldo que sobe acompanhando a parede da louça. */
class Fill implements Layer {
  weight = 1.4;
  constructor(public label: string, public sound: LayerSound, public object: THREE.Mesh, private y0: number, private y1: number, private vessel: Vessel) {
    object.receiveShadow = true;
  }
  assemble(q: number) {
    const o = this.object, t = easeOut(clamp01(q));
    o.visible = q > 0.002;
    const y = lerp(this.y0, this.y1, t);
    const k = this.vessel.radiusAt(y) / Math.max(0.01, this.vessel.radiusAt(this.y1));
    o.position.y = y - this.y1; o.scale.set(k, lerp(0.15, 1, t), k);
    o.rotation.y = (1 - t) * 2.2;
  }
  explode() { /* o creme fica na tigela */ }
}

/** Fio de mel, azeite ou calda que se desenha ao longo do caminho. */
class Drizzle implements Layer {
  weight = 0.8; private total: number;
  constructor(public label: string, public sound: LayerSound, public object: THREE.Mesh) {
    this.total = object.geometry.index!.count;
    object.castShadow = false; object.receiveShadow = true;
  }
  assemble(q: number) { this.object.visible = q > 0; this.object.geometry.setDrawRange(0, Math.floor((this.total * clamp01(q)) / 6) * 6); }
  explode(e: number) { this.object.visible = e < 0.05; }
}

/** Fachada usada por dishes.ts para declarar um prato. */
export class DishBuilder {
  layers: Layer[] = [];
  private r: Rng;
  constructor(public vessel: Vessel, private opt: BuildOptions, seed: number) { this.r = rng(seed); }
  private add<T extends Layer>(l: T, weight?: number): T { if (weight !== undefined) l.weight = weight; this.layers.push(l); return l; }
  /** Altura do prato em um ponto. */
  floor = (x: number, z: number) => this.vessel.floor(Math.hypot(x, z));
  random = () => this.r();
  /** Camada sem rótulo acompanha a etapa da anterior. */
  place(label: string, id: PieceId, list: Place[], sound: LayerSound = 'leve', height?: number) { return this.add(new Placed(label, sound, id, list, this.r, height)); }
  scatter(label: string, id: PieceId, n: number, o: ScatterOptions, sound: LayerSound = 'granulado') {
    const count = Math.max(3, Math.round(n * (n > 14 ? this.opt.density : 1)));
    // A superfície própria nunca fica abaixo da louça, e nada passa da borda.
    const on = o.on, floor = on ? (x: number, z: number) => Math.max(on(x, z), this.floor(x, z)) : this.floor;
    const limit = o.limit ?? this.vessel.inner * (this.vessel.inner > 1.2 ? 0.8 : 0.94);
    return this.add(new Scattered(label, sound, id, count, { ...o, limit: this.vessel.wide ? undefined : limit }, floor, this.opt.record, this.r, this.floor));
  }
  mesh(label: string, geo: Geo, mat: Material, how: Entrance = 'cresce', sound: LayerSound = 'grave', at: Place = [0, 0, 0], free = true) {
    const m = new THREE.Mesh(geo, mat); m.name = mat.name;
    return this.object(label, m, how, sound, at, free);
  }
  object(label: string, o: THREE.Object3D, how: Entrance = 'cresce', sound: LayerSound = 'grave', at: Place = [0, 0, 0], free = true) {
    o.position.set(at[0], at[1], at[2]); o.rotation.set(at[3] ?? 0, at[4] ?? 0, at[5] ?? 0, 'YXZ'); o.scale.setScalar(at[6] ?? 1);
    return this.add(new Single(label, sound, o, how, this.layers.length + this.r(), free));
  }
  fill(label: string, geo: Geo, mat: Material, from: number, to: number) {
    return this.add(new Fill(label, 'verter', new THREE.Mesh(geo, mat), from, to, this.vessel));
  }
  /** Altura real do que já foi montado, por consulta vertical. Deixa os fios caírem sobre os alimentos. */
  heights(points: [number, number][]): number[] {
    const objects = [this.vessel.object, ...this.layers.map((l) => l.object)];
    objects.forEach((o) => o.updateMatrixWorld(true));
    return heights(objects, points);
  }
  /** Fio que acompanha o relevo do prato. */
  drape(label: string, points: [number, number][], w: number, mat: Material) {
    const y = this.heights(points);
    const s = y.map((v, i) => Math.max(v, ((y[i - 1] ?? v) + v + (y[i + 1] ?? v)) / 3));
    return this.drizzle(label, tube(points.map(([x, z], i) => new THREE.Vector3(x, s[i] + w * 0.3, z)), w, points.length * 3, 6, false, (t) => 0.6 + 0.5 * Math.abs(Math.sin(t * 19 + w * 300))), mat);
  }
  drizzle(label: string, geo: Geo, mat: Material) { return this.add(new Drizzle(label, 'fio', new THREE.Mesh(geo, mat))); }
  /** Grãos minúsculos apoiados em uma superfície. Baratos: não colidem nem flutuam. */
  grains(id: PieceId, n: number, size: number, surface: (r: Rng) => { p: THREE.Vector3; n: THREE.Vector3 }, parent: THREE.Object3D, flatness = 0.8) {
    const count = Math.round(n * this.opt.density), p = piece(id);
    const m = new THREE.InstancedMesh(p.geo, p.mat, count);
    m.name = id; m.receiveShadow = true; m.castShadow = false;
    for (let i = 0; i < count; i++) {
      const s = surface(this.r);
      _q.setFromUnitVectors(UP, s.n).multiply(_q2.setFromEuler(_e.set((this.r() - 0.5) * flatness, this.r() * 6.28, (this.r() - 0.5) * flatness)));
      _s.setScalar(size * range(this.r, 0.8, 1.2));
      m.setMatrixAt(i, _m.compose(s.p, _q, _s));
    }
    m.computeBoundingSphere();
    parent.add(m);
    return m;
  }
}
