/** Prato em destaque: tela inicial e página de receita. */
import * as THREE from 'three';
import { AMBIENCES } from '../data/ambiences';
import { buildDish, type Dish } from '../models/dishes';
import { clamp01, lerp, smooth } from '../utils/random';
import { View, type Ctx, type Frame } from './engine';
import { Dust, Floaters, Floor, Lights, Spring, blob, damp } from './kit';
import type { Command, ViewSpec } from './stage';

type Spec = Extract<ViewSpec, { kind: 'dish' }>;
const SPOTS: [number, number, number, number][] = [
  [-1.9, 1.7, -0.6, 0.42], [1.75, 2.1, -0.9, 0.42], [2.05, 0.75, 0.7, 0.36], [-1.55, 0.7, 1.0, 0.34], [0.2, 2.5, -1.4, 0.4], [-2.7, 0.8, -1.8, 0.55],
  [2.9, 1.3, -2.2, 0.6], [-0.9, 2.15, 0.5, 0.26], [1.0, 1.75, 1.1, 0.24], [-2.5, 2.5, -2.6, 0.6], [-1.5, 1.35, 3.1, 0.34], [1.75, 2.05, 3.0, 0.32], [3.5, 2.5, -3, 0.7], [0.9, 0.55, 2.2, 0.2],
];

export class DishView extends View {
  readonly kind = 'dish' as const;
  private lights: Lights; private floor: Floor; private dust: Dust; private floaters: Floaters;
  private spin = new THREE.Group(); private dish: Dish; private leaving: { d: Dish; t: number } | null = null;
  private enter = 0; private yaw = 0.35; private vel = 0; private held = false; private lift = new Spring(0, 0, 60, 9); private shadow = blob(3.4, 0.55);
  private spec: Spec; private tall = false; private tilt = 0;

  constructor(ctx: Ctx, v: Spec) {
    super(ctx); this.spec = v;
    const { q } = ctx;
    this.lights = new Lights(this.scene, q.shadow); this.floor = new Floor(this.scene, q.mirror, q.shadow > 0);
    this.dust = new Dust(this.scene, Math.round(220 * q.particles));
    this.floaters = new Floaters(this.scene, SPOTS.slice(0, q.tier === 'economico' ? 6 : q.tier === 'equilibrado' ? 11 : 14));
    this.scene.add(this.spin, this.shadow);
    this.dish = this.make(v);
  }
  private make(v: Spec): Dish {
    const d = buildDish(v.id, this.ctx.q.density); this.spin.add(d.group);
    this.floaters.cast(AMBIENCES[v.ambience].floaters, this.ctx.settings.calm ? -9 : 0, true);
    return d;
  }
  apply(v: ViewSpec): boolean {
    if (v.kind !== 'dish') return false;
    if (v.id !== this.spec.id) {
      if (this.leaving) { this.spin.remove(this.leaving.d.group); this.leaving.d.dispose(); }
      this.leaving = { d: this.dish, t: 0 }; this.enter = 0;
      this.ctx.mood.set(v.ambience, this.ctx.settings.theme);
      this.dish = this.make(v);
      this.floaters.items.forEach((f, i) => { f.born = this.now + 0.25 + i * 0.05; });
    }
    this.spec = v; this.place(); return true;
  }
  private now = 0; private w = 1; private h = 1;
  resize(w: number, h: number) { this.w = w; this.h = h; this.tall = w / h < 0.95; this.place(); }
  private place() {
    const a = this.w / this.h;
    if (this.tall) { this.shift(this.w, this.h, 0, 0.27); this.camera.fov = 37; }
    else { this.shift(this.w, this.h, a > 1.25 ? 0.2 : 0.17, 0.02); this.camera.fov = 27; }
  }
  drag(dx: number, dy: number, phase: 'start' | 'move' | 'end') {
    this.held = phase !== 'end';
    if (phase === 'move') { this.yaw += dx * 4.2; this.vel = dx * 60 * 4.2; this.tilt = THREE.MathUtils.clamp(this.tilt + dy * 0.9, -0.25, 0.4); }
  }
  tap() { this.toggle(); }
  command(c: Command) { if (c.do === 'lift') this.toggle(); if (c.do === 'turn') this.vel += c.x * 3; }
  private toggle() { this.lift.target = this.lift.target > 0.5 ? 0 : 1; this.ctx.emit('dish:lift', this.lift.target > 0.5); }

  update(f: Frame) {
    const { mood, look, q } = this.ctx; this.now = f.t;
    const p = clamp01(f.progress), dt = f.dt;
    this.enter = f.calm ? 1 : Math.min(1, this.enter + dt / 1.5);
    const inn = 1 - (1 - this.enter) ** 3;
    if (!this.held) { this.vel = damp(this.vel, f.calm ? 0 : 0.14, 1.8, dt); this.yaw += this.vel * dt; this.tilt = damp(this.tilt, 0, 1.5, dt); }
    const open = clamp01(Math.max(this.lift.step(dt), smooth(0.05, 0.9, p) * 0.95) + (1 - inn) * 0.9);
    this.dish.scatterOut(open, f.calm ? 0 : f.t);
    this.dish.group.scale.setScalar(lerp(0.72, 1, inn)); this.dish.group.position.y = (1 - inn) * 0.7;
    this.dish.group.rotation.y = this.yaw + (1 - inn) * 1.4;
    if (this.leaving) {
      const l = this.leaving; l.t += dt / (f.calm ? 0.01 : 0.65); const k = clamp01(l.t);
      l.d.scatterOut(k, f.t); l.d.group.position.set(-k * k * 3.4, k * 0.4, -k * 2.4); l.d.group.scale.setScalar(Math.max(0.001, 1 - k * k)); l.d.group.rotation.y = this.yaw - k * 1.6;
      if (k >= 1) { this.spin.remove(l.d.group); l.d.dispose(); this.leaving = null; }
    }
    const el = lerp(0.43, 0.8, smooth(0, 1, p)) + f.pointer.y * -0.05 + this.tilt, dist = (this.tall ? 8.3 : 7.4) - p * 0.7;
    const az = f.pointer.x * 0.14;
    this.camera.position.set(Math.sin(az) * Math.cos(el) * dist, 0.42 + Math.sin(el) * dist, Math.cos(az) * Math.cos(el) * dist);
    this.camera.lookAt(0, 0.42 + open * 0.35, 0);
    this.floaters.update(f.t, dt, { pointer: f.pointer, ray: f.ray ?? undefined, spread: p * 0.5, lift: p * 1.1, calm: f.calm });
    this.lights.update(mood); this.floor.update(mood); this.dust.update(mood, f.t, f.height);
    this.shadow.material.opacity = (q.shadow ? 0.3 : 0.55) * inn * (1 - mood.light * 0.45);
    look.focus = this.camera.position.length() - 0.5; look.range = 3.2; look.blur = 1; look.bloom = 0.42 * (1 - mood.light * 0.75); look.vignette = 0.3 - mood.light * 0.24;
    look.motion.set(this.leaving ? 0.02 * Math.sin(Math.PI * clamp01(this.leaving.t)) : 0, 0);
    this.backdrop.center.set(this.tall ? 0.5 : 0.68, this.tall ? 0.66 : 0.54);
  }
  before(r: THREE.WebGLRenderer) { this.floor.reflect(r, this.scene, this.camera, [this.backdrop.mesh, this.dust.points, this.shadow]); }
  dispose() { this.dish.dispose(); this.leaving?.d.dispose(); this.floor.dispose(); this.lights.key.shadow.map?.dispose(); }
}
