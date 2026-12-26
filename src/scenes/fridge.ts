/** Geladeira: portas com mola, luz que acende, prateleiras que se revelam e voo até o balcão. */
import * as THREE from 'three';
import { fuse, StaticBatch } from '../models/batch';
import { INGREDIENTS, PANTRY_IDS, type IngredientId, type PantryCategory } from '../recipes/ingredients';
import { LETTERS } from '../assets/logo';
import { box, merge } from '../models/geometry';
import { M, make } from '../models/materials';
import { pantryModel } from '../models/pantry';
import { clamp01, lerp, smooth } from '../utils/random';
import { View, type Ctx, type Frame } from './engine';
import { Dust, Floor, Lights, Spring, damp } from './kit';
import type { Command, ViewSpec } from './stage';

type Spec = Extract<ViewSpec, { kind: 'fridge' }>;
const W = 3.4, H = 5.5, D = 1.5, BASE = 0.36, LEVEL = 0.985;
/** Níveis de cima para baixo: [categoria, fração da largura]. */
const LAYOUT: [PantryCategory, number][][] = [[['temperos', 1]], [['laticinios', 0.62], ['proteinas', 0.38]], [['graos', 0.56], ['massas', 0.44]], [['frutas', 0.44], ['outros', 0.56]], [['legumes', 0.6], ['verduras', 0.4]]];
/** Ordem usada pelos botões de categoria da interface. */
export const FRIDGE_ORDER = LAYOUT.flat().map((c) => c[0]);

interface Item { id: IngredientId; o: THREE.Object3D; home: THREE.Vector3; size: number; level: number; col: number; picked: boolean; fly: number; dir: 1 | -1 | 0; slot: number; hover: number; landed: boolean }

export class FridgeView extends View {
  readonly kind = 'fridge' as const;
  private lights: Lights; private floor: Floor; private dust: Dust; private body = new THREE.Group(); private doors: THREE.Group[] = [];
  private swing = [new Spring(0, 0, 26, 6.4), new Spring(0, 0, 24, 6.1)]; private lamp = new THREE.PointLight(0xfff6e6, 0, 7, 1.3); private strips: THREE.MeshBasicMaterial; private inner: THREE.MeshStandardMaterial;
  private shelves: { o: THREE.Object3D; level: number }[] = []; private items = new Map<IngredientId, Item>(); private zones: { cat: PantryCategory; x: number; y: number; w: number }[] = [];
  private counter = new THREE.Group(); private still!: StaticBatch; private open = false; private since = 0; private state = 'fechada'; private near = 0; private focus = -1; private hot: IngredientId | null = null;
  private look3 = new THREE.Vector3(0, H / 2, 0); private eye = new THREE.Vector3(0, 3, 14); private tall = false; private fit = 12; private unit = 0.3; private yaw = 0; private pitch = 0; private t = 0; private order: IngredientId[] = [];

  constructor(ctx: Ctx, spec: Spec) {
    super(ctx);
    const { q } = ctx;
    this.lights = new Lights(this.scene, q.shadow, 4.2); this.lights.key.position.set(-4, 7.5, 7); this.lights.key.target.position.set(0, 2.4, 0);
    this.lights.key.shadow.camera.far = 22;
    this.floor = new Floor(this.scene, q.mirror, q.shadow > 0, 10); this.dust = new Dust(this.scene, Math.round(140 * q.particles), [10, 7, 6]);
    this.strips = new THREE.MeshBasicMaterial({ color: 0x000000, toneMapped: false }); this.inner = new THREE.MeshStandardMaterial({ color: 0xd9d8d2, roughness: 0.5, emissive: 0xfff4e2, emissiveIntensity: 0 });
    this.scene.add(this.body); this.build(); this.stock(); this.table();
    // O que está parado vira uma malha por material; ver models/batch.ts.
    this.body.children.forEach((o) => { if ((o as THREE.Group).isGroup) fuse(o); }); fuse(this.body); this.still = new StaticBatch([...this.items.values()], q.shadow > 0); this.still.group.visible = false; this.scene.add(this.still.group);
    for (const id of spec.picked) { const it = this.items.get(id); if (it) { it.picked = true; it.fly = 1; it.landed = true; this.order.push(id); } }
  }

  private build() {
    const enamel = make('esmalte', { color: 0xf0e4cb, roughness: 0.24, clearcoat: 1, clearcoatRoughness: 0.08 }), gold = M.gold(), t = 0.12;
    const add = (g: THREE.BufferGeometry, m: THREE.Material, parent: THREE.Object3D = this.body) => { const o = new THREE.Mesh(g, m); o.castShadow = o.receiveShadow = true; parent.add(o); return o; };
    // Casco externo e revestimento interno.
    add(merge([box(t, H, D, 0.05).translate(-W / 2 + t / 2, H / 2 + 0.12, 0), box(t, H, D, 0.05).translate(W / 2 - t / 2, H / 2 + 0.12, 0), box(W, t, D, 0.05).translate(0, H + 0.06, 0), box(W, 0.2, D, 0.05).translate(0, 0.22, 0), box(W, H, 0.08, 0.02).translate(0, H / 2 + 0.12, -D / 2 + 0.04)] as THREE.BufferGeometry[]), enamel);
    const iw = W - t * 2, ih = H - 0.32;
    add(merge([new THREE.PlaneGeometry(iw, ih).translate(0, ih / 2 + 0.3, -D / 2 + 0.09), new THREE.PlaneGeometry(D, ih).rotateY(Math.PI / 2).translate(-iw / 2 + 0.002, ih / 2 + 0.3, 0), new THREE.PlaneGeometry(D, ih).rotateY(-Math.PI / 2).translate(iw / 2 - 0.002, ih / 2 + 0.3, 0), new THREE.PlaneGeometry(iw, D).rotateX(Math.PI / 2).translate(0, H - 0.002, 0), new THREE.PlaneGeometry(iw, D).rotateX(-Math.PI / 2).translate(0, 0.325, 0)]), this.inner);
    for (const x of [-1, 1]) add(box(0.035, ih - 0.2, 0.03, 0.01).translate(x * (iw / 2 - 0.03), ih / 2 + 0.3, D / 2 - 0.12) as THREE.BufferGeometry, this.strips).castShadow = false;
    add(box(iw - 0.3, 0.03, 0.05, 0.01).translate(0, H - 0.03, 0.2) as THREE.BufferGeometry, this.strips).castShadow = false;
    for (const [x, z] of [[-1.4, 0.5], [1.4, 0.5], [-1.4, -0.5], [1.4, -0.5]]) add(new THREE.CylinderGeometry(0.06, 0.045, 0.14, 16).translate(x, 0.07, z), gold);
    this.lamp.position.set(0, H * 0.72, 0.9); this.body.add(this.lamp);
    // Prateleiras de vidro com borda dourada; as gavetas de baixo têm frente translúcida.
    const glass = make('prateleira', { color: 0xdfeee9, roughness: 0.06, transparent: true, opacity: 0.32, clearcoat: 1, depthWrite: false });
    LAYOUT.forEach((row, l) => {
      const y = BASE + (LAYOUT.length - 1 - l) * LEVEL, g = new THREE.Group(); g.position.y = y;
      if (l < LAYOUT.length - 1) { add(box(iw - 0.04, 0.03, D - 0.34, 0.008, 2).translate(0, -0.015, -0.08) as THREE.BufferGeometry, glass, g).castShadow = false; add(box(iw - 0.04, 0.045, 0.03, 0.012, 2).translate(0, -0.012, (D - 0.34) / 2 - 0.08) as THREE.BufferGeometry, gold, g); }
      let x = -iw / 2 + 0.05; const usable = iw - 0.1;
      row.forEach(([cat, f], c) => {
        const w = usable * f; this.zones.push({ cat, x: x + w / 2, y, w });
        if (c) add(box(0.018, l === LAYOUT.length - 1 ? 0.62 : 0.3, D - 0.42, 0.006, 2).translate(x, l === LAYOUT.length - 1 ? 0.31 : 0.15, -0.08) as THREE.BufferGeometry, glass, g).castShadow = false;
        if (l === LAYOUT.length - 1) { add(box(w - 0.06, 0.24, 0.025, 0.01, 2).translate(x + w / 2, 0.12, D / 2 - 0.24) as THREE.BufferGeometry, glass, g).castShadow = false; add(box(w * 0.3, 0.03, 0.04, 0.012, 2).translate(x + w / 2, 0.235, D / 2 - 0.22) as THREE.BufferGeometry, gold, g); }
        // Degrau que levanta a fileira de trás.
        add(box(w - 0.08, 0.13, 0.4, 0.01, 2).translate(x + w / 2, 0.065, -0.42) as THREE.BufferGeometry, glass, g).castShadow = false;
        x += w;
      });
      this.body.add(g); this.shelves.push({ o: g, level: l });
    });
    // Duas portas articuladas nas bordas externas.
    for (const s of [-1, 1]) {
      const d = new THREE.Group(), w = W / 2 - 0.005; d.position.set((s * W) / 2, 0.12, D / 2 + 0.01);
      const skin = add(box(w, H, 0.14, 0.05, 5).translate((-s * w) / 2, H / 2, 0.075) as THREE.BufferGeometry, enamel, d); skin.name = 'porta';
      add(box(w - 0.12, H - 0.16, 0.04, 0.02, 3).translate((-s * w) / 2, H / 2, -0.005) as THREE.BufferGeometry, this.inner, d);
      add(merge([box(0.05, 1.5, 0.05, 0.022).translate(-s * (w - 0.16), H * 0.52, 0.24), box(0.05, 0.05, 0.12, 0.015).translate(-s * (w - 0.16), H * 0.52 + 0.62, 0.19), box(0.05, 0.05, 0.12, 0.015).translate(-s * (w - 0.16), H * 0.52 - 0.62, 0.19)] as THREE.BufferGeometry[]), gold, d);
      for (let k = 0; k < 4; k++) { const y = 0.6 + k * 1.2; add(box(w - 0.3, 0.03, 0.26, 0.01, 2).translate((-s * w) / 2, y, -0.15) as THREE.BufferGeometry, this.inner, d); add(box(w - 0.3, 0.16, 0.015, 0.006, 2).translate((-s * w) / 2, y + 0.08, -0.28) as THREE.BufferGeometry, glass, d).castShadow = false; }
      if (s < 0) { const mark = new THREE.Mesh(new THREE.PlaneGeometry(0.62, 0.1), new THREE.MeshStandardMaterial({ map: wordmark(), transparent: true, metalness: 0.7, roughness: 0.35 })); mark.position.set(0.5, H - 0.42, 0.149); d.add(mark); }
      this.doors.push(d); this.body.add(d);
    }
  }
  private stock() {
    const byCat = new Map<PantryCategory, IngredientId[]>();
    for (const id of PANTRY_IDS) { const c = INGREDIENTS[id].cat; byCat.set(c, [...(byCat.get(c) ?? []), id]); }
    this.zones.forEach((z, col) => {
      const ids = byCat.get(z.cat) ?? [], per = Math.ceil(ids.length / 2), step = (z.w - 0.08) / per, size = Math.min(0.6, step * 1.0), level = LAYOUT.findIndex((r) => r.some(([c]) => c === z.cat));
      ids.forEach((id, i) => {
        const back = i >= per, k = back ? i - per : i, o = pantryModel(id), n = back ? ids.length - per : per;
        const home = new THREE.Vector3(z.x + (k - (n - 1) / 2) * step, z.y + (back ? 0.135 : 0.004), back ? -0.4 : 0.12);
        o.scale.setScalar(size); o.position.copy(home); o.quaternion.setFromAxisAngle(UP, Math.sin(home.x * 50) * 0.16); this.scene.add(o);
        this.items.set(id, { id, o, home, size, level, col, picked: false, fly: 0, dir: 0, slot: 0, hover: 0, landed: false });
      });
    });
  }
  private table() {
    const top = new THREE.Mesh(box(7, 0.16, 1.1, 0.05, 4), M.wood()); top.receiveShadow = true; top.position.y = -0.08;
    this.counter.add(top); this.scene.add(this.counter);
  }

  apply(v: ViewSpec) {
    if (v.kind !== 'fridge') return false;
    const now = new Set(v.picked);
    for (const it of this.items.values()) {
      if (now.has(it.id) && !it.picked) { it.picked = true; it.dir = 1; it.landed = false; this.order.push(it.id); }
      if (!now.has(it.id) && it.picked) { it.picked = false; it.dir = -1; this.order = this.order.filter((i) => i !== it.id); }
      if (this.ctx.settings.calm && it.dir) { it.fly = it.dir > 0 ? 1 : 0; }
    }
    return true;
  }
  private set(s: 'fechada' | 'abrindo' | 'aberta' | 'fechando') { if (s !== this.state) { this.state = s; this.ctx.emit('fridge:state', s); } }
  command(c: Command) {
    if (c.do === 'open' && !this.open) { this.open = true; this.since = this.t; this.swing[0].target = 1; this.swing[1].target = 1; this.set('abrindo'); }
    if (c.do === 'close' && this.open) { this.open = false; this.focus = -1; this.since = this.t; this.swing.forEach((s) => { s.target = 0; }); this.set('fechando'); }
    if (c.do === 'go') { this.focus = c.to; if (!this.open && c.to >= 0) this.command({ do: 'open' }); }
    if (c.do === 'zoom') this.pinch(c.by);
  }
  pinch(k: number) { if (k > 1.02 && this.focus < 0 && this.open) this.focus = 2; if (k < 0.98) this.focus = -1; }
  drag(dx: number, dy: number, phase: 'start' | 'move' | 'end') { if (phase === 'move') { this.yaw = THREE.MathUtils.clamp(this.yaw - dx * 0.9, -0.5, 0.5); this.pitch = THREE.MathUtils.clamp(this.pitch + dy * 0.7, -0.12, 0.35); } }
  private at(ndc: THREE.Vector2): Item | null {
    // Escolhe pelo ponto projetado mais próximo: tolerante ao toque dos dedos.
    const v = new THREE.Vector3(), a = this.camera.aspect; let best: Item | null = null, d0 = 1;
    for (const it of this.items.values()) {
      if (it.picked ? !it.landed || this.slotOf(it) < 0 : this.since + 0.6 > this.t) continue;
      v.copy(it.o.position); v.y += it.size * 0.45; const depth = v.distanceTo(this.camera.position); v.project(this.camera);
      const r = Math.max(0.055, (it.size * 0.62) / (depth * Math.tan((this.camera.fov * Math.PI) / 360))), d = Math.hypot((v.x - ndc.x) * a, v.y - ndc.y) / r;
      if (d < d0) { d0 = d; best = it; }
    }
    return best;
  }
  tap(ndc: THREE.Vector2) {
    if (!this.open) { const r = new THREE.Raycaster(); r.setFromCamera(ndc, this.camera); if (r.intersectObject(this.body, true).length) this.command({ do: 'open' }); return; }
    const it = this.at(ndc); if (it) this.ctx.emit('fridge:pick', it.id);
  }
  hover(ndc: THREE.Vector2) {
    if (!this.open) return true;
    const it = this.at(ndc), id = it?.id ?? null;
    if (id !== this.hot) { this.hot = id; this.ctx.emit('fridge:hover', id); }
    return !!it;
  }
  resize(w: number, h: number) {
    const a = w / h; this.tall = a < 0.95; this.camera.fov = 32;
    this.shift(w, h, this.tall ? 0 : a > 1.25 ? -0.16 : -0.12, this.tall ? 0.17 : 0);
    this.unit = Math.min(0.3, (0.946 * 2 * a * (this.tall ? 0.94 : a > 1.25 ? 0.6 : 0.56)) / ((this.tall ? 5 : 7) * 1.16));
    // Distância que enquadra o móvel inteiro na área livre.
    const half = Math.tan((16 * Math.PI) / 180); this.fit = Math.max((H + 1.1) / 2 / (half * (this.tall ? 0.62 : 0.96)), (W + 0.7) / 2 / (half * a * (this.tall ? 0.96 : 0.62)));
  }
  private slotOf(it: Item) { const max = this.tall ? 5 : 7, i = this.order.indexOf(it.id), from = Math.max(0, this.order.length - max); return i < from ? -1 : i - from; }
  private slotPos(it: Item, out: THREE.Vector3) {
    const max = this.tall ? 5 : 7, n = Math.min(max, this.order.length), k = this.slotOf(it), gap = this.unit * 1.16;
    out.set((Math.max(0, k) - (n - 1) / 2) * gap, 0, 0.12); return this.counter.localToWorld(out);
  }

  update(f: Frame) {
    const { mood, look } = this.ctx, dt = f.dt, calm = f.calm; this.t = f.t;
    if (calm) this.swing.forEach((s) => { s.x = s.target; s.v = 0; }); else this.swing.forEach((s) => s.step(dt));
    const ang = (i: number) => Math.max(0, this.swing[i].x) * 2.02;
    this.doors[0].rotation.y = -ang(0); this.doors[1].rotation.y = ang(1);
    const ajar = clamp01((this.swing[0].x + this.swing[1].x) / 2), lit = smooth(0.04, 0.22, ajar);
    if (this.open && ajar > 0.85) this.set('aberta'); if (!this.open && ajar < 0.02) this.set('fechada');
    this.lamp.intensity = lit * 2.3; this.inner.emissiveIntensity = lit * 0.17; this.strips.color.setRGB(1, 0.94, 0.84).multiplyScalar(0.04 + lit * 1.25);

    // Câmera: enquadra, aproxima ao abrir e entra no compartimento escolhido.
    this.near = calm ? (this.open ? 1 : 0) : damp(this.near, this.open ? 1 : 0, 2.1, dt);
    const z = this.focus >= 0 && this.open ? this.zones[this.focus] : null, half = Math.tan((16 * Math.PI) / 180);
    const goal = new THREE.Vector3(), to = new THREE.Vector3();
    if (z) { const dist = Math.max((z.w + 0.35) / 2 / (half * this.camera.aspect * (this.tall ? 0.96 : 0.6)), this.tall ? 3.6 : 3.1) + 0.5; to.set(z.x, z.y + (this.tall ? 0.1 : 0.2), 0); goal.set(z.x * 0.96, z.y + 0.75, dist); }
    else { const d = this.fit * lerp(1.06, this.tall ? 1.02 : 1.1, this.near); to.set(0, H / 2 + 0.1 - this.near * d * half * (this.tall ? 0.02 : 0.15), 0); const y = this.yaw + (1 - this.near) * 0.36; goal.set(Math.sin(y) * d, H / 2 + 0.55 + this.pitch * d, Math.cos(y) * d); }
    goal.x += f.pointer.x * 0.22; goal.y += f.pointer.y * 0.12;
    const k = calm ? 1 : 1 - Math.exp(-2.8 * dt); if (this.t < 0.05) { this.eye.copy(goal); this.look3.copy(to); } this.eye.lerp(goal, k); this.look3.lerp(to, k);
    this.camera.position.copy(this.eye); this.camera.lookAt(this.look3); this.camera.updateMatrixWorld();

    // Balcão preso à câmera, sobe quando a geladeira abre.
    const cd = 3.3, cy = -half * cd * (this.tall ? 0.49 : 0.87) - (1 - this.near) * 1.4;
    this.counter.position.set(0, cy, -cd).applyMatrix4(this.camera.matrixWorld); this.counter.quaternion.copy(this.camera.quaternion).multiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1, 0, 0), 0.2)); this.counter.updateMatrixWorld(); this.counter.visible = this.near > 0.03;

    this.shelves.forEach((s) => { const e = calm ? ajar : smooth(0.25 + s.level * 0.13, 0.7 + s.level * 0.13, this.open ? (this.t - this.since) * 0.8 : ajar); s.o.position.z = (1 - e) * -0.32; });
    const end = new THREE.Vector3(), mid = new THREE.Vector3(); this.still.group.visible = ajar > 0;
    for (const it of this.items.values()) {
      const reveal = calm ? (ajar > 0 ? 1 : 0) : this.open ? smooth(0.35 + it.level * 0.17 + (it.home.x + 1.6) * 0.06, 0.8 + it.level * 0.17 + (it.home.x + 1.6) * 0.06, this.t - this.since) : ajar > 0.03 ? 1 : 0;
      if (it.dir) {
        it.fly = clamp01(it.fly + (it.dir * dt) / 0.85);
        if (it.dir > 0 && it.fly >= 1) { it.dir = 0; it.landed = true; this.ctx.emit('fridge:land', it.id); }
        if (it.dir < 0 && it.fly <= 0) { it.dir = 0; it.landed = false; }
      }
      it.hover = damp(it.hover, this.hot === it.id ? 1 : 0, 12, dt);
      const o = it.o, e = it.fly * it.fly * (3 - 2 * it.fly);
      if (it.fly <= 0) {
        const rest = reveal >= 1 && it.hover < 0.004; this.still.show(it.id, rest); if (rest) { o.visible = false; o.position.copy(it.home); continue; }
        o.visible = reveal > 0.002; o.position.copy(it.home); o.position.z += it.hover * 0.12; o.position.y += it.hover * 0.05 + (1 - reveal) * 0.16; o.scale.setScalar(it.size * Math.max(0.001, reveal) * (1 + it.hover * 0.12)); o.quaternion.setFromAxisAngle(UP, Math.sin(it.home.x * 50) * 0.16 + it.hover * 0.3);
      } else {
        this.still.show(it.id, false); this.slotPos(it, end); const hidden = this.slotOf(it) < 0 && it.picked;
        mid.lerpVectors(it.home, end, 0.45); mid.z += 0.7; mid.y += 0.65;
        const a = 1 - e; o.position.set(a * a * it.home.x + 2 * a * e * mid.x + e * e * end.x, a * a * it.home.y + 2 * a * e * mid.y + e * e * end.y, a * a * it.home.z + 2 * a * e * mid.z + e * e * end.z);
        // Pouso com um pequeno quique.
        if (it.dir > 0 && it.fly > 0.86) o.position.y += Math.abs(Math.sin(((it.fly - 0.86) / 0.14) * Math.PI)) * 0.045;
        o.scale.setScalar(Math.max(0.001, lerp(it.size, this.unit, e) * (1 + it.hover * 0.1) * (hidden ? 0 : 1))); o.visible = this.counter.visible || it.fly < 1;
        o.quaternion.setFromAxisAngle(UP, Math.sin(e * Math.PI) * 2.6).premultiply(new THREE.Quaternion().slerp(this.counter.quaternion, e));
      }
    }
    this.lights.level = lerp(1, 0.5, ajar); this.lights.update(mood); this.floor.update(mood); this.dust.update(mood, f.t, f.height, 0.7);
    look.focus = z ? this.eye.z - 0.1 : this.eye.length() - 1.4; look.range = z ? 3 : 7; look.blur = 0.8; look.bloom = 0.22 * (1 - mood.light * 0.6); look.vignette = 0.3 - mood.light * 0.24;
    this.backdrop.center.set(this.tall ? 0.5 : 0.36, 0.6);
  }
  before(r: THREE.WebGLRenderer) { this.floor.reflect(r, this.scene, this.camera, [this.backdrop.mesh, this.dust.points, this.counter]); }
  dispose() { this.still.dispose(); this.floor.dispose(); this.lights.key.shadow.map?.dispose(); this.inner.dispose(); this.strips.dispose(); }
}
const UP = new THREE.Vector3(0, 1, 0);
/** Emblema metálico da porta, desenhado com os contornos do logotipo. */
function wordmark() {
  const c = document.createElement('canvas'); c.width = 700; c.height = 113; const g = c.getContext('2d')!;
  g.translate(14, 6); g.fillStyle = '#c99a45'; for (const l of LETTERS) g.fill(new Path2D(l.d));
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t;
}
