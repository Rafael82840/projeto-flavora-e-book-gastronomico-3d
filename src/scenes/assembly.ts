/** Montagem pela rolagem: cada posição da página corresponde a um instante exato do preparo. */
import * as THREE from 'three';
import { AMBIENCES } from '../data/ambiences';
import { buildDish, type Dish } from '../models/dishes';
import { clamp01, lerp, smooth } from '../utils/random';
import { View, type Ctx, type Frame } from './engine';
import { Dust, Floaters, Floor, Lights, blob, damp } from './kit';
import type { ViewSpec } from './stage';

type Spec = Extract<ViewSpec, { kind: 'assembly' }>;
/** Trecho da rolagem reservado ao preparo; antes, a aproximação; depois, a volta final. */
export const PREP = [0.1, 0.84] as const;

export class AssemblyView extends View {
  readonly kind = 'assembly' as const;
  private lights: Lights; private floor: Floor; private dust: Dust; private floaters: Floaters; private dish: Dish; private shadow = blob(3.4, 0.5);
  private p = 0; private last = -1; private tall = false; private yaw = 0; private vel = 0;
  private spot = new THREE.SpotLight(0xffffff, 0, 14, 0.42, 0.85, 1.2);

  constructor(ctx: Ctx, private spec: Spec) {
    super(ctx);
    const { q } = ctx;
    this.lights = new Lights(this.scene, q.shadow); this.floor = new Floor(this.scene, q.mirror, q.shadow > 0);
    this.dust = new Dust(this.scene, Math.round(260 * q.particles));
    this.floaters = new Floaters(this.scene, [[-2.6, 1.9, -1.8, 0.4], [2.7, 2.3, -2, 0.45], [-3.2, 0.9, -2.6, 0.5], [3.3, 0.9, -2.4, 0.45], [0.6, 3.1, -2.6, 0.4]]);
    this.floaters.cast(AMBIENCES[spec.ambience].floaters, -9);
    this.dish = buildDish(spec.id, q.density, true);
    this.spot.position.set(0.6, 6, -1.6); this.spot.target.position.set(0, 0.3, 0);
    this.scene.add(this.dish.group, this.shadow, this.spot, this.spot.target);
    this.dish.assemble(0);
    ctx.emit('assembly:stages', this.dish.stages.map((s) => ({ ...s, from: lerp(PREP[0], PREP[1], s.from), to: lerp(PREP[0], PREP[1], s.to) })));
  }
  private w = 1; private h = 1; private up = 0;
  apply(v: ViewSpec) { return v.kind === 'assembly' && v.id === this.spec.id; }
  resize(w: number, h: number) {
    this.tall = w / h < 0.95; this.w = w; this.h = h;
    if (this.tall) { this.up = -1; this.camera.fov = 40; this.shift(w, h, 0, 0.12); } else { this.shift(w, h, w / h > 1.25 ? 0.15 : 0.1, 0); this.camera.fov = 30; }
  }
  drag(dx: number, _dy: number, phase: 'start' | 'move' | 'end') { if (phase === 'move') { this.yaw += dx * 4; this.vel = dx * 200; } }

  update(f: Frame) {
    const { mood, look, q } = this.ctx, dt = f.dt;
    // A rolagem manda; o filtro só alisa os saltos da roda do mouse.
    this.p = f.calm ? f.progress : damp(this.p, f.progress, 9, dt); if (Math.abs(this.p - f.progress) < 0.0004) this.p = f.progress;
    const p = this.p, build = clamp01((p - PREP[0]) / (PREP[1] - PREP[0])), end = smooth(PREP[1], 1, p), near = smooth(0, PREP[0], p);
    this.dish.assemble(build);
    if (this.last >= 0) for (const s of this.dish.stages) if (this.last <= s.from && build > s.from && build - this.last < 0.25) this.ctx.emit('assembly:sound', s.sound);
    this.last = build;
    this.vel = damp(this.vel, 0, 2.5, dt); this.yaw += this.vel * dt;
    this.dish.group.rotation.y = this.yaw;
    const az = lerp(-0.5, 0.35, near) + build * 0.75 + end * Math.PI * 1.02 + f.pointer.x * 0.06;
    const el = lerp(0.34, 0.92, near) - smooth(0.05, 0.6, build) * 0.36 - end * 0.14 + Math.sin(end * Math.PI) * 0.2;
    // Em telas altas, o texto final ocupa cerca de 430 px embaixo: o prato sobe para o vão que sobra e recua se ele for curto.
    const room = Math.max(90, this.h - 490), up = this.tall ? lerp(0.12, Math.max(0.12, 0.5 - (60 + room / 2) / this.h), end) : 0, back = this.tall ? 1.16 * lerp(1, Math.max(1, (0.25 * this.h) / room), end) : 1;
    if (this.tall && up !== this.up) { this.up = up; this.shift(this.w, this.h, 0, up); }
    const d = back * (lerp(8.6, 5.5, near) + smooth(0, 1, build) * 0.8 + end * 0.2);
    this.camera.position.set(Math.sin(az) * Math.cos(el) * d, 0.3 + Math.sin(el) * d, Math.cos(az) * Math.cos(el) * d);
    this.camera.lookAt(0, lerp(0.3, 0.45, build), 0);
    this.lights.level = lerp(0.72, 1, smooth(0, 0.3, build)) - end * 0.28; this.spot.intensity = end * 26; this.spot.color.copy(mood.key);
    this.floaters.update(f.t, dt, { pointer: f.pointer, calm: f.calm, shrink: 1 - Math.max(end, 0.25) });
    this.lights.update(mood); this.floor.update(mood); this.dust.update(mood, f.t, f.height, 0.5 + end * 0.9);
    this.shadow.material.opacity = (q.shadow ? 0.28 : 0.5) * (1 - mood.light * 0.45);
    look.focus = d - 0.45; look.range = lerp(3.4, 2.6, end); look.blur = 1; look.bloom = 0.38 * (1 - mood.light * 0.75); look.threshold = 1.1 + end * 0.7; look.vignette = 0.3 + end * 0.12 - mood.light * 0.26;
    this.backdrop.center.set(this.tall ? 0.5 : 0.64, 0.58);
  }
  before(r: THREE.WebGLRenderer) { this.floor.reflect(r, this.scene, this.camera, [this.backdrop.mesh, this.dust.points, this.shadow]); }
  dispose() { this.dish.dispose(); this.floor.dispose(); this.lights.key.shadow.map?.dispose(); }
}
