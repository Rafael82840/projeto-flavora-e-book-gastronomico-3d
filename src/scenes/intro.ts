/**
 * Abertura de 8 segundos.
 * 0–2 escuro, luz e partículas · 2–4 ingredientes em câmera lenta · 4–6 a câmera atravessa
 * enquanto formam a guirlanda · 6–8 o logotipo se ergue sob luz de cinema.
 */
import * as THREE from 'three';
import { SVGLoader } from 'three/examples/jsm/loaders/SVGLoader.js';
import { LETTERS, SPROUT, WORDMARK_WIDTH } from '../assets/logo';
import { piece } from '../models/pieces';
import { clamp01, lerp, range, rng, smooth } from '../utils/random';
import { View, type Ctx, type Frame } from './engine';
import { Dust, Lights } from './kit';
import type { Command, ViewSpec } from './stage';

const CAST: [string, number][] = [
  ['morango', 0.3], ['manjericao', 0.34], ['tomate-cereja', 0.3], ['limao-siciliano', 0.36], ['pinoli', 0.3], ['manjericao', 0.28], ['azeitona', 0.26], ['morango', 0.26], ['limao', 0.32],
  ['cogumelo', 0.32], ['milho', 0.2], ['manjericao', 0.32], ['tomate-cereja', 0.25], ['granola', 0.3], ['cebola-roxa', 0.32], ['hortela', 0.34], ['grao-de-bico', 0.18], ['tomate-inteiro', 0.3],
];
const ease = (t: number) => (t < 0.5 ? 4 * t ** 3 : 1 - (-2 * t + 2) ** 3 / 2);
const out = (t: number) => 1 - (1 - t) ** 4;
interface Bit { o: THREE.Mesh; a: THREE.Vector3; b: THREE.Vector3; c: THREE.Vector3; axis: THREE.Vector3; w: number; d: number; s: number; ph: number }

export class IntroView extends View {
  readonly kind = 'intro' as const;
  private lights: Lights; private dust: Dust; private bits: Bit[] = []; private logo = new THREE.Group(); private letters: THREE.Group[] = [];
  private sweep = new THREE.PointLight(0xfff0d0, 0, 9, 1.4); private core: THREE.Mesh<THREE.PlaneGeometry, THREE.ShaderMaterial>;
  private beats = 0; private skip = 0; private rx = 3.3; private ry = 1.62; private size = 1; private dist = 9;

  constructor(ctx: Ctx) {
    super(ctx);
    const { q } = ctx;
    ctx.mood.set('dourado', 'dark', true);
    this.lights = new Lights(this.scene, q.shadow, 4); this.lights.key.position.set(-3.5, 4.2, 5.5);
    this.dust = new Dust(this.scene, Math.round(520 * q.particles) + 60, [13, 8, 9]); this.dust.points.position.y = -4;
    // Halo que nasce no centro.
    this.core = new THREE.Mesh(new THREE.PlaneGeometry(9, 9), new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false, uniforms: { k: { value: 0 } },
      vertexShader: 'varying vec2 v; void main(){ v = uv - .5; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
      fragmentShader: 'varying vec2 v; uniform float k; void main(){ float d = length(v) * 2.; gl_FragColor = vec4(vec3(1., .6, .24), exp(-d * d * 7.) * smoothstep(1., .6, d) * k);\n#include <colorspace_fragment>\n}',
    }));
    this.core.position.z = -2.6; this.scene.add(this.core, this.logo, this.sweep);
    this.type(); this.cast(q.tier === 'economico' ? 18 : q.tier === 'equilibrado' ? 30 : 42);
  }

  /** Letras com volume: face creme, laterais douradas, broto dentro do O. */
  private type() {
    const parse = (d: string) => new SVGLoader().parse(`<svg xmlns="http://www.w3.org/2000/svg"><path d="${d}"/></svg>`).paths.flatMap((p) => SVGLoader.createShapes(p));
    const face = new THREE.MeshPhysicalMaterial({ color: 0xfff3df, roughness: 0.34, clearcoat: 0.7, clearcoatRoughness: 0.2 });
    const gold = new THREE.MeshPhysicalMaterial({ color: 0xe3b566, metalness: 1, roughness: 0.22 });
    const green = new THREE.MeshPhysicalMaterial({ color: 0x6d9440, roughness: 0.4, clearcoat: 0.6 });
    const k = 0.0062, opt = { depth: 13, bevelEnabled: true, bevelThickness: 1.6, bevelSize: 0.7, bevelSegments: 3, curveSegments: 14 };
    for (const l of LETTERS) {
      const g = new THREE.ExtrudeGeometry(parse(l.d), opt); g.translate(-(l.x + l.w / 2), -50, -7);
      const m = new THREE.Mesh(g, [face, gold]); m.scale.set(k, -k, k); m.castShadow = m.receiveShadow = true;
      // Escala negativa em y inverte as faces; o material compensa.
      const n = new THREE.Group(); n.add(m); n.position.x = (l.x + l.w / 2 - WORDMARK_WIDTH / 2) * k;
      if (l.c === 'O') for (const d of SPROUT) { const s = new THREE.Mesh(new THREE.ExtrudeGeometry(parse(d), { ...opt, depth: 4, bevelThickness: 1.4, bevelSize: 0.4 }), green); s.geometry.translate(0, 0, 0); s.scale.set(k, -k, k); s.castShadow = true; n.add(s); }
      this.letters.push(n); this.logo.add(n);
    }
  }
  private cast(n: number) {
    const r = rng(2026);
    for (let i = 0; i < n; i++) {
      const [id, s] = CAST[i % CAST.length], p = piece(id), o = new THREE.Mesh(p.geo, p.mat); o.castShadow = o.receiveShadow = true;
      const u = (i / n) * Math.PI * 2 + 0.2;
      this.scene.add(o);
      this.bits.push({
        o, ph: r() * 6.28, d: r(), s: s * range(r, 0.85, 1.2), w: range(r, 0.35, 0.9) * (r() > 0.5 ? 1 : -1),
        axis: new THREE.Vector3(r() - 0.5, r() - 0.5, r() - 0.5).normalize(),
        // Nasce no fundo, cruza o campo de visão, pousa na guirlanda.
        a: new THREE.Vector3(range(r, -1.4, 1.4), range(r, -1.2, 1.2), range(r, -14, -9)),
        b: new THREE.Vector3(Math.cos(u + 1.7) * range(r, 1.6, 3.4), Math.sin(u + 1.7) * range(r, 0.9, 2.1), range(r, 0.5, 6.4)),
        c: new THREE.Vector3(Math.cos(u), Math.sin(u), range(r, -0.7, 0.5)),
      });
    }
  }
  apply(v: ViewSpec) { return v.kind === 'intro'; }
  command(c: Command) { if (c.do === 'skip') this.skip = 20; }
  resize(w: number, h: number) {
    const a = w / h; this.shift(w, h, 0, a < 0.9 ? 0.07 : 0.05); this.camera.fov = 34; this.dist = 9;
    const half = Math.tan((17 * Math.PI) / 180) * this.dist, wide = half * a;
    this.size = Math.min(1.45, (wide * 1.64) / (WORDMARK_WIDTH * 0.0062)); this.logo.scale.setScalar(this.size);
    this.rx = Math.min(4.2, wide * 0.87); this.ry = a < 0.9 ? Math.min(2.2, half * 0.72) : Math.min(1.95, half * 0.7);
  }
  update(f: Frame) {
    const t = f.t + this.skip, { look } = this.ctx, calm = f.calm;
    const mark: [number, 'ar' | 'nota' | 'impacto' | 'fim'][] = [[0.15, 'ar'], [2, 'nota'], [4, 'nota'], [6.35, 'impacto'], [7.9, 'fim']];
    while (this.beats < mark.length && t >= mark[this.beats][0]) { if (!this.skip || mark[this.beats][1] === 'fim') this.ctx.emit('intro:beat', mark[this.beats][1]); this.beats++; }

    const glow = smooth(0, 2, t), join = ease(clamp01((t - 3.7) / 2.5)), show = clamp01((t - 5.7) / 1.9);
    for (const b of this.bits) {
      // Câmera lenta entre 2 e 4 s: o tempo de cada peça é comprimido.
      const e = clamp01((t - 1.15 - b.d * 0.9) / 3.1), slow = e < 0.5 ? out(e * 1.25) * 0.62 / out(0.625) * 1 : 0.62 + (e - 0.5) * 0.76;
      const k = clamp01(slow), drift = Math.sin(t * 0.7 + b.ph) * 0.1;
      const wx = b.c.x * this.rx * (1 + 0.05 * Math.sin(b.ph * 3)), wy = b.c.y * this.ry * (1 + 0.05 * Math.cos(b.ph * 2));
      const px = lerp(b.a.x, b.b.x, k), py = lerp(b.a.y, b.b.y, k), pz = lerp(b.a.z, b.b.z, k);
      const turn = (1 - join) * 1.6 * Math.sign(b.w), c = Math.cos(turn), s = Math.sin(turn);
      const orbit = calm ? 0 : Math.max(0, t - 6.2) * 0.035, oc = Math.cos(orbit), os = Math.sin(orbit), rx = this.rx, ry = this.ry;
      const ux = (wx / rx) * oc - (wy / ry) * os, uy = (wx / rx) * os + (wy / ry) * oc;
      b.o.position.set(lerp(px + drift, (ux * c - uy * s * 0.3) * rx, join) + f.pointer.x * 0.08 * (1 + b.c.z), lerp(py + drift, uy * ry, join) + Math.sin(t * 0.8 + b.ph) * 0.05 + f.pointer.y * 0.06, lerp(pz, b.c.z, join));
      b.o.quaternion.setFromAxisAngle(b.axis, b.ph + (calm ? 0 : t) * b.w * lerp(0.9, 0.35, join));
      b.o.scale.setScalar(Math.max(0.0001, b.s * lerp(1, Math.min(1, this.size), join) * smooth(1.1 + b.d * 0.6, 2.1 + b.d * 0.7, t)));
    }
    this.letters.forEach((l, i) => {
      const k = calm ? smooth(0, 1, show) : out(clamp01((show - i * 0.055) / 0.62));
      l.position.y = (1 - k) * -0.9; l.position.z = (1 - k) * 1.6; l.rotation.x = (1 - k) * -1.5; l.scale.setScalar(Math.max(0.0001, k)); l.visible = k > 0;
    });
    this.logo.rotation.y = f.pointer.x * 0.1; this.logo.rotation.x = -f.pointer.y * 0.05;
    // A câmera entra pelos ingredientes entre 4 e 6 s e recua ao revelar o logotipo.
    const dive = smooth(1.6, 4.9, t), back = ease(clamp01((t - 4.7) / 1.8)), z = lerp(lerp(this.dist + 1, 5.6, dive), this.dist, back);
    this.camera.position.set(Math.sin(t * 0.35) * 0.35 * (1 - back) + f.pointer.x * 0.25, Math.sin(t * 0.5) * 0.18 * (1 - back) + f.pointer.y * 0.16, z);
    this.camera.lookAt(0, 0, 0); this.camera.rotateZ((1 - back) * Math.sin(t * 0.4) * 0.05);
    this.lights.level = lerp(0.04, 0.95, smooth(1.2, 3.4, t));
    this.lights.update(this.ctx.mood);
    this.core.material.uniforms.k.value = glow * (0.15 + 0.025 * Math.sin(t * 1.4)) * lerp(1, 0.75, show); this.core.scale.setScalar(0.35 + glow * 0.65 + show * 0.5);
    // Varredura de luz sobre o relevo das letras.
    const sw = clamp01((t - 6.2) / 1.5); this.sweep.position.set(lerp(-3.6, 3.6, ease(sw)), 0.9, 1.9); this.sweep.intensity = Math.sin(Math.PI * sw) * 8;
    this.dust.update(this.ctx.mood, t, f.height, glow);
    this.ctx.mood.c0.set('#0a0807'); this.ctx.mood.c1.set('#2b1f10').lerp(this.ctx.mood.c0, 1 - glow * 0.9);
    this.backdrop.center.set(0.5, 0.54);
    look.focus = lerp(this.camera.position.z - 1.4, this.camera.position.z, back); look.range = lerp(3, 3.4, back); look.blur = 1.3; look.bloom = 0.4; look.threshold = 1.3; look.vignette = 0.5; look.motion.set(0, 0);
  }
  dispose() { this.logo.traverse((o) => (o as THREE.Mesh).geometry?.dispose()); this.core.geometry.dispose(); this.core.material.dispose(); this.lights.key.shadow.map?.dispose(); }
}
