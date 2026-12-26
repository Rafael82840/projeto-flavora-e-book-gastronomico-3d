/** Plataforma circular: o prato escolhido à frente, os demais em perspectiva ao redor do eixo. */
import * as THREE from 'three';
import { AMBIENCES } from '../data/ambiences';
import { box, lathe, merge } from '../models/geometry';
import { M, make } from '../models/materials';
import { buildDish, type Dish } from '../models/dishes';
import { clamp01, lerp, smooth } from '../utils/random';
import { View, type Ctx, type Frame } from './engine';
import { Dust, Floaters, Floor, Lights, blob, damp } from './kit';
import type { Command, ViewSpec } from './stage';

type Spec = Extract<ViewSpec, { kind: 'carousel' }>;
const SLOTS = 9, STEP = (Math.PI * 2) / SLOTS, R = 4.1;
/** Personalidade do encaixe: [rigidez, amortecimento]. */
const FEEL = { suave: [70, 14], preciso: [150, 25], elastico: [90, 10.5], cremoso: [34, 11] } as const;
const SPOTS: [number, number, number, number][] = [[-2.3, 1.7, 0.2, 0.4], [2.35, 1.9, -0.1, 0.42], [1.9, 0.6, 1.3, 0.3], [-1.85, 0.75, 1.4, 0.3], [-3.2, 2.5, -1.6, 0.5], [3.3, 2.7, -1.8, 0.55], [0.4, 2.7, -0.9, 0.34], [-0.9, 2.2, 0.9, 0.22], [1.3, 1.5, 2.6, 0.28], [-1.5, 1.6, 3.0, 0.28]];

interface Slot { dish: Dish; index: number; node: THREE.Group; shadow: THREE.Mesh<THREE.PlaneGeometry, THREE.MeshBasicMaterial>; born: number }

export class CarouselView extends View {
  readonly kind = 'carousel' as const;
  private lights: Lights; private floor: Floor; private dust: Dust; private floaters: Floaters;
  private ring = new THREE.Group(); private slots = new Map<number, Slot>(); private spec: Spec;
  private pos: number; private vel = 0; private target: number; private held = false; private shown = -1; private t = 0; private tall = false; private grab = 0; private yaw = 0;
  private wait = 0;

  constructor(ctx: Ctx, v: Spec) {
    super(ctx); this.spec = v; this.pos = this.target = v.index;
    const { q } = ctx;
    this.lights = new Lights(this.scene, q.shadow, 2.2);
    this.floor = new Floor(this.scene, q.mirror, q.shadow > 0, 9); this.floor.group.position.y = -0.16;
    this.dust = new Dust(this.scene, Math.round(260 * q.particles), [12, 5, 8]);
    this.floaters = new Floaters(this.scene, SPOTS.slice(0, q.tier === 'economico' ? 5 : 10));
    this.scene.add(this.ring); this.ring.position.z = -R; this.platform();
    this.focus(v.index, true); this.fill(1);
  }
  private platform() {
    // Anel de madeira escura com filete dourado e marcas de cada posição.
    const inner = R - 1.62, outer = R + 1.62;
    const body = new THREE.Mesh(lathe([[inner, -0.15], [inner, -0.03], [inner + 0.03, 0], [outer - 0.03, 0], [outer, -0.03], [outer, -0.15]].reverse() as [number, number][], 128), make('plataforma', { color: 0x1a1512, roughness: 0.36, clearcoat: 0.6, clearcoatRoughness: 0.25, side: THREE.DoubleSide }));
    body.receiveShadow = true;
    const rim = (r: number) => new THREE.TorusGeometry(r, 0.012, 8, 160).rotateX(Math.PI / 2);
    const marks = Array.from({ length: SLOTS * 4 }, (_, i) => { const a = (i / (SLOTS * 4)) * Math.PI * 2, big = i % 4 === 2; return box(big ? 0.5 : 0.16, 0.008, 0.012, 0.004, 2).translate(outer - (big ? 0.3 : 0.13), 0.003, 0).rotateY(a + Math.PI / 2) as THREE.BufferGeometry; });
    const gold = new THREE.Mesh(merge([rim(outer - 0.02), rim(inner + 0.02), ...marks]), M.gold());
    this.plate = body; this.ring.add(body, gold);
  }
  private plate!: THREE.Mesh;

  apply(v: ViewSpec): boolean {
    if (v.kind !== 'carousel') return false;
    const same = v.ids.join() === this.spec.ids.join(); this.spec = v;
    if (!same) { for (const s of this.slots.values()) this.drop(s); this.slots.clear(); this.pos = this.target = v.index; this.vel = 0; this.focus(v.index, true); this.fill(1); return true; }
    // O índice que volta da interface é só o eco do que a cena informou: quem move a mesa são os comandos.
    return true;
  }
  private wrap = (i: number) => { const n = this.spec.ids.length; return ((i % n) + n) % n; };
  private drop(s: Slot) { this.ring.remove(s.node); s.dish.dispose(); s.shadow.geometry.dispose(); }
  private reach() { const n = this.spec.ids.length; return Math.min(this.ctx.q.tier === 'economico' ? 1 : this.ctx.q.tier === 'equilibrado' ? 2 : 3, Math.floor((n - 1) / 2)); }
  /** Mantém montados só os pratos próximos; no máximo `budget` novos por quadro. */
  private fill(budget: number) {
    const c = Math.round(this.pos), reach = this.reach();
    for (const [k, s] of this.slots) if (Math.abs(k - this.pos) > reach + 1.2) { this.drop(s); this.slots.delete(k); }
    // Em movimento, só o prato que chega ao centro; os vizinhos são montados com a mesa parada.
    const near = Math.abs(this.vel) > 0.25 || this.held ? 0 : reach;
    for (let d = 0; d <= near && budget > 0; d++) for (const k of d ? [c + d, c - d] : [c]) {
      if (this.slots.has(k) || budget <= 0) continue;
      budget--;
      const index = this.wrap(k), dish = buildDish(this.spec.ids[index], this.ctx.q.density * 0.7), node = new THREE.Group(), shadow = blob(3.2, 0.4);
      for (const o of [...dish.group.children]) if (o.userData.mesa || o.userData.prop) dish.group.remove(o);
      shadow.position.y = 0.004; node.add(dish.group, shadow); this.ring.add(node);
      this.slots.set(k, { dish, index, node, shadow, born: this.t });
    }
  }
  private focus(i: number, instant = false) {
    const k = this.wrap(i); if (k === this.shown) return; this.shown = k;
    const amb = this.spec.ambiences[k];
    this.ctx.mood.set(amb, this.ctx.settings.theme, instant);
    this.floaters.cast(AMBIENCES[amb].floaters, this.ctx.settings.calm ? -9 : this.t);
    if (!instant) this.ctx.emit('carousel:index', k);
  }
  resize(w: number, h: number) {
    this.tall = w / h < 0.95;
    if (this.tall) { this.shift(w, h, 0, 0.115); this.camera.fov = 42; } else { this.shift(w, h, w / h > 1.25 ? 0.19 : 0.13, -0.01); this.camera.fov = 32; }
  }
  drag(dx: number, _dy: number, phase: 'start' | 'move' | 'end') {
    if (phase === 'start') { this.held = true; this.grab = this.pos; this.vel = 0; }
    if (phase === 'move') { const d = -dx * (this.tall ? 2.1 : 1.5); this.pos += d; this.vel = lerp(this.vel, d * 60, 0.35); this.ctx.emit('carousel:drag', Math.abs(this.vel)); }
    if (phase === 'end') {
      this.held = false;
      // O impulso decide o destino; um gesto curto avança pelo menos uma posição.
      let to = Math.round(this.pos + THREE.MathUtils.clamp(this.vel * 0.2, -3, 3));
      if (to === Math.round(this.grab) && Math.abs(this.pos - this.grab) > 0.14) to += Math.sign(this.pos - this.grab);
      this.target = to;
    }
  }
  tap(ndc: THREE.Vector2) {
    const ray = new THREE.Raycaster(); ray.setFromCamera(ndc, this.camera);
    let best: { k: number; d: number } | null = null;
    const s = new THREE.Sphere(), c = new THREE.Vector3();
    for (const [k, slot] of this.slots) { slot.node.getWorldPosition(c); c.y += 0.4; s.set(c, 1.2); if (ray.ray.intersectsSphere(s)) { const d = c.distanceTo(this.camera.position); if (!best || d < best.d) best = { k, d }; } }
    if (!best) return;
    if (best.k === Math.round(this.target)) this.ctx.emit('carousel:open', this.wrap(best.k)); else this.target = best.k;
  }
  hover(ndc: THREE.Vector2) { return Math.abs(ndc.y) < 0.7; }
  command(c: Command) {
    if (c.do === 'step') this.target = Math.round(this.target) + c.by;
    if (c.do === 'go') { const n = this.spec.ids.length, at = Math.round(this.target); let d = this.wrap(c.to - at); if (d > n / 2) d -= n; this.target = at + d; }
    if (c.do === 'impulse') { this.wait += c.v; if (Math.abs(this.wait) > 1) { this.target = Math.round(this.target) + Math.sign(this.wait); this.wait = 0; } }
  }

  update(f: Frame) {
    const { mood, look, q } = this.ctx, dt = f.dt; this.t = f.t;
    const [k, c] = FEEL[AMBIENCES[mood.id].motion.ease];
    if (!this.held) {
      if (f.calm) { this.pos = this.target; this.vel = 0; }
      else for (let s = dt; s > 0; s -= 1 / 120) { const h = Math.min(s, 1 / 120); this.vel += (-k * (this.pos - this.target) - c * this.vel) * h; this.pos += this.vel * h; }
    } else this.vel *= Math.exp(-8 * dt);
    this.wait *= Math.exp(-3 * dt);
    this.fill(1); this.focus(Math.round(this.pos));
    this.ring.rotation.y = -this.pos * STEP;
    const speed = Math.abs(this.vel); this.yaw += dt * 0.12 * AMBIENCES[mood.id].motion.spin * (f.calm ? 0 : 1);
    for (const [i, s] of this.slots) {
      const off = i - this.pos, a = i * STEP, near = smooth(1, 0, Math.abs(off)), age = f.calm ? 1 : smooth(0, 0.6, this.t - s.born);
      s.node.position.set(Math.sin(a) * R, 0, Math.cos(a) * R);
      const size = lerp(0.78, 1.0, near) * lerp(0.6, 1, age); s.node.scale.setScalar(size);
      s.dish.group.rotation.y = this.pos * STEP - a * 0 + this.yaw + off * 0.9;
      // Ingredientes se soltam durante a troca e pousam na chegada.
      const lift = clamp01(smooth(0.04, 0.55, Math.abs(off)) * near * 1.6 + (1 - age) * 0.8);
      s.dish.group.position.y = lift * 0.16 + near * 0.06;
      s.dish.scatterOut(lift * 0.75, f.calm ? 0 : f.t);
      s.shadow.material.opacity = (q.shadow && near > 0.5 ? 0.35 : 0.6) * (1 - lift * 0.4);
    }
    const zoom = 1 + Math.min(0.12, speed * 0.02), dist = (this.tall ? 7.7 : 6.9) * zoom, el = 0.43 - f.pointer.y * 0.04, az = f.pointer.x * 0.07 + THREE.MathUtils.clamp(this.vel * 0.012, -0.06, 0.06);
    this.camera.position.set(Math.sin(az) * dist, 0.35 + Math.sin(el) * dist, Math.cos(az) * Math.cos(el) * dist);
    this.camera.lookAt(0, 0.38, -0.3);
    this.floaters.update(f.t, dt, { pointer: f.pointer, ray: f.ray ?? undefined, calm: f.calm, spread: Math.min(0.5, speed * 0.07) });
    this.lights.update(mood); this.floor.update(mood); this.dust.update(mood, f.t, f.height);
    (this.plate.material as THREE.MeshPhysicalMaterial).color.copy(mood.c0).lerp(mood.c1, 0.35 + mood.light * 0.3);
    look.focus = this.camera.position.length() - 0.55; look.range = 2.6; look.blur = 1.15; look.bloom = 0.4 * (1 - mood.light * 0.8); look.vignette = 0.32 - mood.light * 0.24;
    look.motion.set(f.calm ? 0 : THREE.MathUtils.clamp(this.vel * 0.011, -0.05, 0.05), 0);
    this.backdrop.center.set(this.tall ? 0.5 : 0.64, 0.6);
    void damp;
  }
  before(r: THREE.WebGLRenderer) { this.floor.reflect(r, this.scene, this.camera, [this.backdrop.mesh, this.dust.points]); }
  dispose() { for (const s of this.slots.values()) s.dish.dispose(); this.floor.dispose(); this.lights.key.shadow.map?.dispose(); }
}
