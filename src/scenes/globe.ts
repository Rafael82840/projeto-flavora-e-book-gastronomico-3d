/** Globo: dia e noite, nuvens em movimento, atmosfera, marcadores e rota entre países. */
import * as THREE from 'three';
import dayUrl from '../assets/globo/dia.webp';
import nightUrl from '../assets/globo/noite.webp';
import dataUrl from '../assets/globo/dados.webp';
import { COUNTRIES, RECIPES } from '../recipes';
import type { CountryId } from '../recipes/types';
import { buildDish, type Dish } from '../models/dishes';
import { AIR_FRAG, CLOUD_FRAG, EARTH_FRAG, EARTH_VERT } from '../shaders/globe';
import { clamp01, lerp, smooth } from '../utils/random';
import { View, type Ctx, type Frame } from './engine';
import { Dust, damp } from './kit';
import type { Command, ViewSpec } from './stage';

type Spec = Extract<ViewSpec, { kind: 'globe' }>;
const RAD = Math.PI / 180, Z = new THREE.Vector3(0, 0, 1), UP = new THREE.Vector3(0, 1, 0);
const spot = (lat: number, lon: number, r = 1) => { const p = (90 - lat) * RAD, t = (lon + 180) * RAD; return new THREE.Vector3(-r * Math.sin(p) * Math.cos(t), r * Math.cos(p), r * Math.sin(p) * Math.sin(t)); };
const tex = new Map<string, THREE.Texture>();
function load(url: string, srgb: boolean) { let t = tex.get(url); if (!t) { t = new THREE.TextureLoader().load(url); t.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace; t.wrapS = THREE.RepeatWrapping; t.anisotropy = 8; tex.set(url, t); } return t; }

interface Pin { id: CountryId; dir: THREE.Vector3; o: THREE.Group; ring: THREE.Mesh; name: THREE.Sprite; k: number }

export class GlobeView extends View {
  readonly kind = 'globe' as const;
  private globe = new THREE.Group(); private earth: THREE.ShaderMaterial; private clouds: THREE.Mesh; private air: THREE.ShaderMaterial; private sun = new THREE.Vector3(-0.55, 0.42, 0.72).normalize();
  private pins: Pin[] = []; private country: CountryId | null; private lon = -30; private lat = 8; private vx = 0; private vy = 0; private held = false; private zoom = 1; private hot: CountryId | null = null;
  private dish: { d: Dish; pin: Pin; k: number; out: boolean } | null = null; private arc: { mesh: THREE.Mesh<THREE.TubeGeometry, THREE.ShaderMaterial>; t: number } | null = null;
  private dust: Dust; private tall = false; private dist = 4.6; private lamp = new THREE.DirectionalLight(0xfff0d8, 2.4); private idle = 9;

  constructor(ctx: Ctx, spec: Spec) {
    super(ctx); this.country = null;
    const { q } = ctx, seg = q.tier === 'economico' ? 48 : 96;
    const u = { day: { value: load(dayUrl, true) }, night: { value: load(nightUrl, true) }, data: { value: load(dataUrl, false) }, sun: { value: this.sun }, air: { value: new THREE.Color(0.36, 0.66, 1) }, cloud: { value: 1 }, spin: { value: 0 }, k: { value: 1 } };
    const geo = new THREE.SphereGeometry(1, seg, seg / 2);
    this.earth = new THREE.ShaderMaterial({ uniforms: u, vertexShader: EARTH_VERT, fragmentShader: EARTH_FRAG });
    this.globe.add(new THREE.Mesh(geo, this.earth));
    this.clouds = new THREE.Mesh(geo, new THREE.ShaderMaterial({ uniforms: u, vertexShader: EARTH_VERT, fragmentShader: CLOUD_FRAG, transparent: true, depthWrite: false })); this.clouds.scale.setScalar(1.013); this.globe.add(this.clouds);
    this.air = new THREE.ShaderMaterial({ uniforms: { sun: u.sun, air: u.air, k: u.k }, vertexShader: EARTH_VERT, fragmentShader: AIR_FRAG, transparent: true, depthWrite: false, side: THREE.BackSide, toneMapped: false });
    const halo = new THREE.Mesh(geo, this.air); halo.scale.setScalar(1.17); halo.renderOrder = -10; this.scene.add(this.globe, halo);
    this.markers();
    this.dust = new Dust(this.scene, Math.round(320 * q.particles) + 40, [11, 8, 7]); this.dust.points.position.set(0, -4, -2.5);
    this.lamp.position.copy(this.sun).multiplyScalar(5); this.scene.add(this.lamp);
    if (spec.country) this.go(spec.country, true);
  }
  private markers() {
    const gold = new THREE.MeshBasicMaterial({ color: 0xffd58a, toneMapped: false }), ringGeo = new THREE.RingGeometry(0.026, 0.031, 40), dot = new THREE.SphereGeometry(0.0135, 16, 12), stem = new THREE.CylinderGeometry(0.0022, 0.0022, 0.07, 6).rotateX(Math.PI / 2).translate(0, 0, 0.035);
    for (const c of COUNTRIES) {
      const dir = spot(c.lat, c.lon), o = new THREE.Group(); o.position.copy(dir).multiplyScalar(1.004); o.quaternion.setFromUnitVectors(Z, dir);
      const head = new THREE.Mesh(dot, gold); head.position.z = 0.07;
      const ring = new THREE.Mesh(ringGeo, new THREE.MeshBasicMaterial({ color: 0xffd58a, transparent: true, depthWrite: false, side: THREE.DoubleSide, toneMapped: false })); ring.position.z = 0.004;
      const name = new THREE.Sprite(new THREE.SpriteMaterial({ map: caption(c.name), transparent: true, depthWrite: false, toneMapped: false })); name.position.z = 0.088; name.center.set(0.5, -0.35); name.scale.set(0.32, 0.08, 1); name.renderOrder = 20;
      o.add(new THREE.Mesh(stem, gold), head, ring, name); this.globe.add(o);
      this.pins.push({ id: c.id, dir, o, ring, name, k: 0 });
    }
  }
  apply(v: ViewSpec) { if (v.kind !== 'globe') return false; if (v.country !== this.country) { if (v.country) this.go(v.country); else this.leave(); } return true; }
  private leave() { this.country = null; this.zoom = 1; if (this.dish) this.dish.out = true; this.ctx.mood.set('mediterraneo', this.ctx.settings.theme); }
  private go(id: CountryId, instant = false) {
    const from = this.pins.find((p) => p.id === this.country), to = this.pins.find((p) => p.id === id)!, c = COUNTRIES.find((x) => x.id === id)!;
    this.country = id; this.zoom = 1; this.ctx.mood.set(c.ambience, this.ctx.settings.theme, instant);
    if (from && !this.ctx.settings.calm) this.route(from.dir, to.dir);
    // O prato que representa o país nasce sobre o marcador.
    if (this.dish) { this.dish.d.group.removeFromParent(); this.dish.d.dispose(); }
    const r = RECIPES.find((x) => x.country === id)!, d = buildDish(r.id, this.ctx.q.density * 0.5);
    for (const o of [...d.group.children]) if (o.userData.prop) d.group.remove(o);
    d.group.traverse((o) => { o.castShadow = o.receiveShadow = false; }); to.o.add(d.group); this.dish = { d, pin: to, k: 0, out: false };
  }
  private route(a: THREE.Vector3, b: THREE.Vector3) {
    this.arc?.mesh.removeFromParent(); this.arc?.mesh.geometry.dispose();
    const ang = a.angleTo(b), pts = Array.from({ length: 40 }, (_, i) => { const t = i / 39, s = Math.sin(ang); return a.clone().multiplyScalar(Math.sin((1 - t) * ang) / s).addScaledVector(b, Math.sin(t * ang) / s).multiplyScalar(1.01 + Math.sin(Math.PI * t) * 0.16 * ang); });
    const mesh = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 90, 0.0038, 6), new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, toneMapped: false, uniforms: { t: { value: 0 } }, vertexShader: 'varying float x; void main(){ x = uv.x; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
      fragmentShader: 'varying float x; uniform float t; void main(){ float h = t * 1.6; float a = smoothstep(h - .55, h, x) * step(x, h); gl_FragColor = vec4(vec3(1., .82, .5) * (1. + 2. * smoothstep(h - .05, h, x)), a);\n#include <colorspace_fragment>\n}',
    }));
    this.globe.add(mesh); this.arc = { mesh, t: 0 };
  }
  resize(w: number, h: number) {
    const a = w / h; this.tall = a < 0.95; this.camera.fov = 34; this.camera.near = 0.05;
    this.shift(w, h, this.tall ? 0 : a > 1.25 ? -0.15 : -0.1, this.tall ? 0.18 : 0);
    const half = Math.tan(17 * RAD); this.dist = Math.max(1.22 / (half * (this.tall ? 0.62 : 0.94)), (this.tall ? 1.04 : 1.16) / (half * a * (this.tall ? 0.98 : 0.66)));
  }
  drag(dx: number, dy: number, phase: 'start' | 'move' | 'end') {
    this.held = phase !== 'end'; if (phase === 'start') { this.vx = this.vy = 0; }
    if (phase === 'move') { const k = 74 * (this.reach() / this.dist); this.idle = 0; this.lon -= dx * k * 1.6; this.lat = THREE.MathUtils.clamp(this.lat + dy * k * 1.4, -70, 75); this.vx = -dx * k * 1.6 * 60; this.vy = dy * k * 1.4 * 60; this.ctx.emit('globe:drag', Math.hypot(this.vx, this.vy)); this.free = true; }
    if (phase === 'end') this.idle = 0;
  }
  private free = false;
  private reach() { return (this.country && !this.free ? this.dist * 0.6 : this.dist) * this.zoom; }
  pinch(k: number) { this.zoom = THREE.MathUtils.clamp(this.zoom / k, 0.45, 1.25); this.idle = 0; }
  command(c: Command) { if (c.do === 'zoom') this.pinch(c.by); if (c.do === 'turn') { this.free = true; this.idle = 0; this.vx = c.x * 60; this.vy = c.y * 40; } }
  private pick(ndc: THREE.Vector2) {
    const v = new THREE.Vector3(), n = new THREE.Vector3(); let best: Pin | null = null, d0 = 0.11;
    for (const p of this.pins) { p.o.getWorldPosition(v); n.copy(this.camera.position).sub(v).normalize(); if (n.dot(v.clone().normalize()) < 0.05) continue; v.multiplyScalar(1.06).project(this.camera); const d = Math.hypot((v.x - ndc.x) * this.camera.aspect, v.y - ndc.y); if (d < d0) { d0 = d; best = p; } }
    return best as Pin | null;
  }
  tap(ndc: THREE.Vector2) { const p = this.pick(ndc); if (p) this.ctx.emit('globe:select', p.id); }
  hover(ndc: THREE.Vector2) { const id = this.pick(ndc)?.id ?? null; if (id !== this.hot) { this.hot = id; this.ctx.emit('globe:hover', id); } return true; }

  update(f: Frame) {
    const { look, mood } = this.ctx, dt = f.dt; this.idle += dt;
    const c = this.country ? COUNTRIES.find((x) => x.id === this.country)! : null;
    if (this.first) { this.first = false; if (c) { this.lon = c.lon; this.lat = c.lat - 12; } }
    if (c && this.country !== this.was) this.free = false; this.was = this.country;
    if (!this.held) {
      if (c && !this.free) {
        let d = c.lon - this.lon; d = ((((d + 180) % 360) + 360) % 360) - 180; const k = f.calm ? 1 : 1 - Math.exp(-2.1 * dt);
        this.lon += d * k; this.lat += (c.lat - 15 - this.lat) * k; this.vx = this.vy = 0;
      } else { this.lon += this.vx * dt; this.lat = THREE.MathUtils.clamp(this.lat + this.vy * dt, -70, 75); const s = f.calm ? 0 : this.idle > 2.5 ? 3.2 : 0; this.vx = damp(this.vx, s, 2.2, dt); this.vy = damp(this.vy, 0, 3, dt); }
    }
    // Longitude e latitude viram a orientação da esfera; a câmera fica parada.
    this.globe.quaternion.setFromAxisAngle(new THREE.Vector3(1, 0, 0), this.lat * RAD).multiply(new THREE.Quaternion().setFromAxisAngle(UP, -(this.lon + 90) * RAD));
    const goal = this.reach(); this.now = f.calm ? goal : damp(this.now || this.dist * 1.5, goal, 2.4, dt);
    this.camera.position.set(f.pointer.x * 0.12, f.pointer.y * 0.08, this.now); this.camera.lookAt(0, 0, 0);
    if (!f.calm) this.clouds.rotation.y = f.t * 0.006; this.earth.uniforms.spin.value = -this.clouds.rotation.y / (Math.PI * 2);
    const zoomed = smooth(this.dist, this.dist * 0.55, this.now); this.earth.uniforms.cloud.value = 1 - zoomed * 0.5;
    const cam = this.camera.position, v = new THREE.Vector3();
    for (const p of this.pins) {
      p.o.getWorldPosition(v); const front = smooth(-0.02, 0.22, v.clone().normalize().dot(cam.clone().sub(v).normalize())), on = p.id === this.country, k = (p.k = damp(p.k, on ? 1 : this.hot === p.id ? 0.6 : 0, 8, dt));
      const s = lerp(1, 0.62, zoomed) * (1 + k * 0.35), pulse = f.calm ? 0.5 : (f.t * 0.55 + p.dir.x) % 1;
      p.o.scale.setScalar(s); p.ring.scale.setScalar(0.6 + pulse * 1.9); (p.ring.material as THREE.MeshBasicMaterial).opacity = (1 - pulse) * front; (p.name.material as THREE.SpriteMaterial).opacity = front * (on ? 0 : 1); p.name.visible = front > 0.02;
    }
    if (this.dish) {
      const d = this.dish; d.k = clamp01(d.k + (d.out ? -dt / 0.4 : dt / (f.calm ? 0.01 : 1.5))); const e = smooth(0.35, 1, d.k), g = d.d.group;
      if (d.out && d.k <= 0) { g.removeFromParent(); d.d.dispose(); this.dish = null; } else {
        const s = this.tall ? 0.115 : 0.125; g.scale.setScalar(Math.max(0.0001, (s * e) / d.pin.o.scale.x)); g.position.z = (0.1 + e * 0.045) / d.pin.o.scale.x;
        // Eixo do prato alinhado à normal do globo, girando devagar.
        g.quaternion.setFromAxisAngle(new THREE.Vector3(1, 0, 0), Math.PI / 2).multiply(new THREE.Quaternion().setFromAxisAngle(UP, (f.calm ? 0 : f.t * 0.25) + (1 - e) * 4));
      }
    }
    if (this.arc) { this.arc.t += dt / 1.7; this.arc.mesh.material.uniforms.t.value = this.arc.t; if (this.arc.t > 1) { this.arc.mesh.removeFromParent(); this.arc.mesh.geometry.dispose(); this.arc = null; } }
    this.air.uniforms.k.value = 0.95 - mood.light * 0.15; this.scene.environmentIntensity = 0.55;
    this.dust.update(mood, f.t, f.height * 0.6, 0.9);
    look.focus = this.now - 1; look.range = 3.4; look.blur = 0.8; look.bloom = 0.42 * (1 - mood.light * 0.7); look.threshold = 0.95; look.vignette = 0.34 - mood.light * 0.28;
    this.backdrop.center.set(this.tall ? 0.5 : 0.36, this.tall ? 0.68 : 0.5);
  }
  private now = 0; private first = true; private was: CountryId | null = null;
  dispose() { this.dish?.d.dispose(); this.globe.traverse((o) => { (o as THREE.Mesh).geometry?.dispose(); }); }
}
function caption(text: string) {
  const c = document.createElement('canvas'); c.width = 384; c.height = 96; const g = c.getContext('2d')!;
  g.font = '600 46px "Instrument Sans Variable", system-ui, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.shadowColor = 'rgba(0,0,0,.85)'; g.shadowBlur = 14; g.fillStyle = '#fff8ed'; g.fillText(text, 192, 50); g.fillText(text, 192, 50);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}
