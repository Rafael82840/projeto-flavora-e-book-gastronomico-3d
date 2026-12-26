/** Motor: um único canvas, um laço de animação, uma cena ativa por vez. */
import * as THREE from 'three';
import { setSimpleMaterials } from '../models/materials';
import { setAnisotropy } from '../models/textures';
import { Backdrop, Mood } from './kit';
import { Post, type Look } from './post';
import { LOWER, QUALITY, detectTier, type Quality, type Tier } from './quality';
import type { Command, EngineApi, StageEvents, StageSettings, ViewSpec } from './stage';
import { studioEnvironment } from './studio';

export type Emit = <K extends keyof StageEvents>(k: K, v: StageEvents[K]) => void;
export interface Frame { t: number; dt: number; pointer: THREE.Vector2; ray: THREE.Ray | null; progress: number; calm: boolean; height: number; aspect: number }

/** Recursos entregues a cada cena. */
export interface Ctx { renderer: THREE.WebGLRenderer; q: Quality; mood: Mood; emit: Emit; env: THREE.Texture; settings: StageSettings; look: Look }

export abstract class View {
  scene = new THREE.Scene();
  camera = new THREE.PerspectiveCamera(30, 1, 0.1, 60);
  backdrop = new Backdrop(this.scene);
  constructor(protected ctx: Ctx) { this.scene.environment = ctx.env; }
  abstract readonly kind: ViewSpec['kind'];
  /** Devolve falso quando a mudança exige outra cena. */
  abstract apply(v: ViewSpec): boolean;
  abstract update(f: Frame): void;
  resize(_w: number, _h: number): void {}
  drag(_dx: number, _dy: number, _phase: 'start' | 'move' | 'end', _x: number, _y: number): void {}
  tap(_ndc: THREE.Vector2): void {}
  hover(_ndc: THREE.Vector2 | null): boolean { return false; }
  pinch(_k: number): void {}
  command(_c: Command): void {}
  before(_r: THREE.WebGLRenderer): void {}
  dispose(): void {}
  /** Recorta a visão para deslocar o assunto: x e y em fração da tela. */
  protected shift(w: number, h: number, x: number, y: number) { this.camera.aspect = w / h; this.camera.setViewOffset(w, h, -x * w, y * h, w, h); }
}

export class Engine implements EngineApi {
  private r: THREE.WebGLRenderer;
  private view: View | null = null;
  private spec: ViewSpec | null = null;
  private q: Quality; private post: Post | null = null;
  private mood = new Mood(); private env: THREE.Texture;
  private look: Look = { bloom: 0.5, threshold: 1.1, vignette: 0.3, focus: 6, range: 4, blur: 1, motion: new THREE.Vector2() };
  private raf = 0; private last = 0; private t = 0; private p = 0;
  private on = true; private swapping = 0;
  private pointer = new THREE.Vector2(); private target = new THREE.Vector2(); private hasPointer = false; private ray = new THREE.Raycaster();
  private w = 1; private h = 1; private scale = 1;
  private slow = 0; private fast = 0; private frames = 0; private span = 0; private warm = 0;
  private settle: (() => void)[] = [];

  constructor(private canvas: HTMLCanvasElement, private s: StageSettings, private emit: Emit) {
    this.q = QUALITY[s.quality === 'auto' ? detectTier() : s.quality];
    this.r = new THREE.WebGLRenderer({ canvas, antialias: this.q.tier !== 'cinematografico', powerPreference: 'high-performance', alpha: false });
    this.r.toneMapping = THREE.NeutralToneMapping;
    this.r.info.autoReset = true;
    setAnisotropy(Math.min(this.q.tier === 'economico' ? 2 : 8, this.r.capabilities.getMaxAnisotropy()));
    this.env = studioEnvironment(this.r);
    this.setup();
    canvas.addEventListener('webglcontextlost', (e) => { e.preventDefault(); this.emit('failed', 'A placa gráfica interrompeu a cena.'); this.active(false); });
    canvas.addEventListener('webglcontextrestored', () => { this.active(true); });
    window.addEventListener('resize', () => this.resize());
    window.visualViewport?.addEventListener('resize', () => this.resize());
    document.addEventListener('visibilitychange', () => this.loop());
    this.input();
    this.resize();
  }
  get tier(): Tier { return this.q.tier; }

  private setup() {
    setSimpleMaterials(this.q.tier === 'economico');
    this.r.shadowMap.enabled = this.q.shadow > 0;
    this.post?.dispose(); this.post = this.q.post ? new Post(this.r, this.q) : null; Backdrop.alpha.value = this.post ? 0 : 1;
  }
  configure(s: StageSettings) {
    const before = this.s; this.s = s;
    if (before.quality !== s.quality) this.setTier(s.quality === 'auto' ? detectTier() : s.quality);
    if (this.view) { this.mood.set(this.mood.id, s.theme); }
  }
  private setTier(t: Tier) {
    if (t === this.q.tier) return;
    this.q = QUALITY[t]; this.scale = 1; this.setup(); this.resize();
    const spec = this.spec; this.view?.dispose(); this.view = null;
    if (spec) this.build(spec);
    this.emit('stats', { fps: 0, tier: t, scale: 1 });
  }

  show(v: ViewSpec | null) {
    this.spec = v;
    if (!v) { this.canvas.style.opacity = '0'; this.swapping = window.setTimeout(() => { this.view?.dispose(); this.view = null; this.loop(); }, 260); return; }
    window.clearTimeout(this.swapping); this.swapping = 0;
    if (this.view?.kind === v.kind && this.view.apply(v)) { this.canvas.style.opacity = '1'; this.loop(); return; }
    // Troca de cena: escurece até a cor do fundo da página, monta, revela.
    this.canvas.style.opacity = '0';
    this.swapping = window.setTimeout(() => { this.swapping = 0; if (this.spec) this.build(this.spec); }, this.view ? 240 : 0);
  }
  private async build(v: ViewSpec) {
    this.view?.dispose(); this.view = null; this.p = 0;
    this.r.renderLists.dispose();
    const m = await VIEWS[v.kind]();
    if (this.spec !== v) { if (this.spec && this.spec.kind === v.kind) v = this.spec; else return; }
    const first = v.kind === 'dish' || v.kind === 'assembly' ? v.ambience : v.kind === 'carousel' ? v.ambiences[v.index] : v.kind === 'globe' ? 'mediterraneo' : v.kind === 'fridge' ? 'horta' : 'dourado';
    this.mood.set(first, this.s.theme, true);
    Object.assign(this.look, { bloom: 0.45, threshold: 1.1, vignette: 0.28, focus: 6, range: 4, blur: 1 }); this.look.motion.set(0, 0);
    const view = m({ renderer: this.r, q: this.q, mood: this.mood, emit: this.emit, env: this.env, settings: this.s, look: this.look }, v);
    this.view = view; view.resize(this.w, this.h); view.camera.updateProjectionMatrix();
    this.t = 0; this.warm = 0;
    view.update(this.frame(0.016));
    // Compila os shaders antes de mostrar, para não engasgar na entrada.
    try { await this.r.compileAsync(view.scene, view.camera); } catch { /* o navegador compila sob demanda */ }
    if (this.view !== view) return;
    this.draw(); this.canvas.style.opacity = '1'; this.emit('ready', v.kind); this.settle.splice(0).forEach((f) => f());
    this.loop();
  }

  progress(p: number) { this.p = p; }
  command(c: Command) { if (this.view) this.view.command(c); else this.settle.push(() => this.view?.command(c)); }
  active(on: boolean) { this.on = on; this.loop(); }

  private loop() {
    const run = this.on && !!this.view && !document.hidden;
    if (run && !this.raf) { this.last = performance.now(); this.raf = requestAnimationFrame(this.tick); }
    if (!run && this.raf) { cancelAnimationFrame(this.raf); this.raf = 0; }
  }
  private tick = (now: number) => {
    this.raf = requestAnimationFrame(this.tick);
    const ms = now - this.last;
    if (ms < 1000 / this.q.fps - 3) return;
    this.last = now;
    const dt = Math.min(0.05, ms / 1000); this.t += Math.min(0.1, ms / 1000);
    this.mood.step(dt);
    if (!this.view) return;
    this.view.update(this.frame(dt));
    this.draw();
    this.watch(ms);
  };
  private frame(dt: number): Frame {
    const k = 1 - Math.exp(-5 * dt);
    if (this.s.calm) this.pointer.set(0, 0); else this.pointer.lerp(this.target, k);
    let ray: THREE.Ray | null = null;
    if (this.hasPointer && this.view && !this.s.calm) { this.ray.setFromCamera(this.target, this.view.camera); ray = this.ray.ray; }
    return { t: this.t, dt, pointer: this.pointer, ray, progress: this.p, calm: this.s.calm, height: this.h * this.r.getPixelRatio(), aspect: this.w / this.h };
  }
  private draw() {
    const v = this.view; if (!v) return;
    v.camera.updateProjectionMatrix();
    v.camera.updateMatrixWorld();
    v.backdrop.update(this.mood, this.w / this.h, this.t);
    v.before(this.r);
    if (this.post) this.post.render(v.scene, v.camera, this.look, this.t); else { this.r.setRenderTarget(null); this.r.render(v.scene, v.camera); }
  }
  /** Mede a cadência real e reduz resolução ou nível quando o aparelho não acompanha. */
  private watch(ms: number) {
    this.frames++; this.span += ms;
    if (++this.warm < 40 || ms > 400) { if (this.warm < 40) { this.frames = 0; this.span = 0; } return; }
    if (this.span < 1000) return;
    const fps = (this.frames * 1000) / this.span, goal = this.q.fps; this.frames = 0; this.span = 0;
    this.emit('stats', { fps, tier: this.q.tier, scale: this.scale });
    if (this.s.quality !== 'auto') return;
    if (fps < goal * 0.72) { this.slow++; this.fast = 0; } else if (fps > goal * 0.94) { this.fast++; this.slow = 0; } else this.slow = Math.max(0, this.slow - 1);
    if (this.slow >= 2) {
      this.slow = 0;
      if (this.scale > 0.72) { this.scale = Math.max(0.7, this.scale - 0.15); this.resize(); this.warm = 20; }
      else { const low = LOWER[this.q.tier]; if (low) this.setTier(low); }
    }
  }
  private resize() {
    const w = window.innerWidth, h = this.canvas.clientHeight || window.innerHeight;
    this.w = w; this.h = h;
    this.r.setPixelRatio(Math.min(window.devicePixelRatio || 1, this.q.dpr) * this.scale);
    this.r.setSize(w, h, false);
    const s = this.r.getDrawingBufferSize(new THREE.Vector2()); this.post?.resize(s.x, s.y);
    this.view?.resize(w, h);
    if (this.view && !this.raf) this.draw();
  }

  /** Ponteiro, toque e pinça sobre as áreas livres da interface (data-stage). */
  private input() {
    const live = new Map<number, { x: number; y: number }>();
    let from = { x: 0, y: 0, t: 0 }, dragging = false, moved = false, gap = 0;
    const free = (e: Event) => (e.target as HTMLElement | null)?.closest?.('[data-stage]') && !(e.target as HTMLElement).closest('button, a, input, select, textarea, [data-solid]');
    const ndc = (x: number, y: number) => new THREE.Vector2((x / this.w) * 2 - 1, -(y / this.h) * 2 + 1);
    window.addEventListener('pointerdown', (e) => {
      if (!this.view || !free(e)) return;
      live.set(e.pointerId, { x: e.clientX, y: e.clientY });
      if (live.size === 1) { from = { x: e.clientX, y: e.clientY, t: performance.now() }; dragging = true; moved = false; this.view.drag(0, 0, 'start', e.clientX / this.w, e.clientY / this.h); }
      if (live.size === 2) { const [a, b] = [...live.values()]; gap = Math.hypot(a.x - b.x, a.y - b.y); dragging = false; }
    }, { passive: true });
    window.addEventListener('pointermove', (e) => {
      if (e.pointerType === 'mouse' || dragging) { this.target.copy(ndc(e.clientX, e.clientY)); this.hasPointer = e.pointerType === 'mouse'; }
      if (!this.view) return;
      const a = live.get(e.pointerId);
      if (!a) { if (e.pointerType === 'mouse') document.documentElement.classList.toggle('stage-hot', !!free(e) && this.view.hover(ndc(e.clientX, e.clientY))); return; }
      const dx = e.clientX - a.x, dy = e.clientY - a.y; a.x = e.clientX; a.y = e.clientY;
      if (live.size === 2) { const [p, q] = [...live.values()], g = Math.hypot(p.x - q.x, p.y - q.y); if (gap) this.view.pinch(g / gap); gap = g; return; }
      if (Math.hypot(e.clientX - from.x, e.clientY - from.y) > 7) moved = true;
      if (dragging && moved) this.view.drag(dx / this.h, dy / this.h, 'move', e.clientX / this.w, e.clientY / this.h);
    }, { passive: true });
    const end = (e: PointerEvent) => {
      if (!live.delete(e.pointerId)) return;
      if (!live.size) {
        if (dragging) { this.view?.drag(0, 0, 'end', e.clientX / this.w, e.clientY / this.h); if (!moved && e.type === 'pointerup' && performance.now() - from.t < 500) this.view?.tap(ndc(e.clientX, e.clientY)); }
        dragging = false;
        if (e.pointerType !== 'mouse') this.target.set(0, 0);
      }
    };
    window.addEventListener('pointerup', end); window.addEventListener('pointercancel', end);
    document.documentElement.addEventListener('pointerleave', () => { this.target.set(0, 0); this.hasPointer = false; });
  }
}

type Make = (c: Ctx, v: ViewSpec) => View;
const VIEWS: Record<ViewSpec['kind'], () => Promise<Make>> = {
  intro: () => import('./intro').then((m) => (c, _v) => new m.IntroView(c)),
  dish: () => import('./dish').then((m) => (c, v) => new m.DishView(c, v as Extract<ViewSpec, { kind: 'dish' }>)),
  carousel: () => import('./carousel').then((m) => (c, v) => new m.CarouselView(c, v as Extract<ViewSpec, { kind: 'carousel' }>)),
  assembly: () => import('./assembly').then((m) => (c, v) => new m.AssemblyView(c, v as Extract<ViewSpec, { kind: 'assembly' }>)),
  fridge: () => import('./fridge').then((m) => (c, v) => new m.FridgeView(c, v as Extract<ViewSpec, { kind: 'fridge' }>)),
  globe: () => import('./globe').then((m) => (c, v) => new m.GlobeView(c, v as Extract<ViewSpec, { kind: 'globe' }>)),
};
