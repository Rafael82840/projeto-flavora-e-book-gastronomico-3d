/** Elementos comuns às cenas: fundo, luzes, piso, partículas e ingredientes flutuantes. */
import * as THREE from 'three';
import { AMBIENCES, type Palette } from '../data/ambiences';
import type { AmbienceId } from '../recipes/types';
import { piece } from '../models/pieces';
import { softDot } from '../models/textures';
import { clamp01, range, rng } from '../utils/random';

export type Theme = 'dark' | 'light';
export const damp = (a: number, b: number, k: number, dt: number) => a + (b - a) * (1 - Math.exp(-k * dt));

/** Mola amortecida para movimentos naturais. */
export class Spring {
  v = 0;
  constructor(public x = 0, public target = 0, public k = 120, public c = 16) {}
  step(dt: number) {
    for (let t = Math.min(dt, 0.06); t > 0; t -= 1 / 120) { const h = Math.min(t, 1 / 120); this.v += (-this.k * (this.x - this.target) - this.c * this.v) * h; this.x += this.v * h; }
    return this.x;
  }
  get resting() { return Math.abs(this.v) < 0.002 && Math.abs(this.x - this.target) < 0.0008; }
}

/** Cores correntes, sempre em transição para a ambiência ativa. */
export class Mood {
  c0 = new THREE.Color('#0d0b09'); c1 = new THREE.Color('#3a2c18'); key = new THREE.Color('#fff0d6'); rim = new THREE.Color('#ebc782'); dust = new THREE.Color('#ebc782');
  light = 0;
  id: AmbienceId = 'dourado'; theme: Theme = 'dark';
  private t = { c0: this.c0.clone(), c1: this.c1.clone(), key: this.key.clone(), rim: this.rim.clone(), dust: this.dust.clone(), light: 0 };
  set(id: AmbienceId, theme: Theme, instant = false) {
    const a = AMBIENCES[id], p: Palette = a[theme];
    this.id = id; this.theme = theme;
    this.t.c0.set(p.bg0); this.t.c1.set(p.bg1); this.t.key.set(a.key); this.t.rim.set(a.rim);
    this.t.dust.set(theme === 'light' ? p.accent : a.dust.color); this.t.light = theme === 'light' ? 1 : 0;
    if (instant) this.step(99);
  }
  step(dt: number) {
    const k = 1 - Math.exp(-2.6 * dt);
    this.c0.lerp(this.t.c0, k); this.c1.lerp(this.t.c1, k); this.key.lerp(this.t.key, k); this.rim.lerp(this.t.rim, k); this.dust.lerp(this.t.dust, k);
    this.light += (this.t.light - this.light) * k;
  }
}

/** Fundo em tela cheia com foco de luz. Alfa zero para não passar pela curva de tons. */
export class Backdrop {
  /** Com pós-processamento, alfa 0 marca o fundo; direto na tela, precisa ser opaco. */
  static readonly alpha = { value: 0 };
  mesh: THREE.Mesh;
  center = new THREE.Vector2(0.5, 0.55);
  private m = new THREE.ShaderMaterial({
    depthTest: false, depthWrite: false, toneMapped: false,
    uniforms: { c0: { value: new THREE.Color() }, c1: { value: new THREE.Color() }, center: { value: this.center }, aspect: { value: 1 }, k: { value: 1 }, time: { value: 0 }, a: Backdrop.alpha },
    vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 1., 1.); }',
    fragmentShader: `varying vec2 vUv; uniform vec3 c0, c1; uniform vec2 center; uniform float aspect, k, time, a;
      void main(){
        vec2 d = (vUv - center) * vec2(mix(1., aspect, .75), 1.);
        float g = exp(-dot(d, d) * 2.4) * k;
        // Feixe diagonal suave, como luz de janela.
        float b = smoothstep(.55, 0., abs(d.x + d.y * .55 - .18 - .02 * sin(time * .2))) * smoothstep(-.7, .6, d.y) * .16 * k;
        vec3 c = mix(c0, c1, clamp(g + b, 0., 1.));
        gl_FragColor = vec4(c, a);
        #include <colorspace_fragment>
        gl_FragColor.rgb += (fract(sin(dot(gl_FragCoord.xy, vec2(12.98, 78.23))) * 43758.54) - .5) / 255.;
      }`,
  });
  constructor(scene: THREE.Scene) {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-1, -1, 0, 3, -1, 0, -1, 3, 0]), 3));
    g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array([0, 0, 2, 0, 0, 2]), 2));
    this.mesh = new THREE.Mesh(g, this.m); this.mesh.frustumCulled = false; this.mesh.renderOrder = -1000;
    scene.add(this.mesh);
  }
  update(m: Mood, aspect: number, t: number, k = 1) {
    const u = this.m.uniforms; u.c0.value.copy(m.c0); u.c1.value.copy(m.c1); u.aspect.value = aspect; u.k.value = k; u.time.value = t;
  }
}

/** Luz principal com sombra, contraluz colorido e ambiente de estúdio. */
export class Lights {
  key = new THREE.DirectionalLight(0xffffff, 2.6); rim = new THREE.DirectionalLight(0xffffff, 1.6); fill = new THREE.HemisphereLight(0xffffff, 0x553322, 0.25);
  level = 1;
  constructor(private scene: THREE.Scene, shadow: number, area = 2.4) {
    this.key.position.set(-3.2, 5.2, 2.8); this.rim.position.set(3.4, 2.6, -4);
    if (shadow) {
      this.key.castShadow = true; this.key.shadow.mapSize.set(shadow, shadow); this.key.shadow.radius = 5; this.key.shadow.normalBias = 0.022; this.key.shadow.bias = -0.0004;
      Object.assign(this.key.shadow.camera, { left: -area, right: area, top: area, bottom: -area, near: 1, far: 16 });
    }
    scene.add(this.key, this.key.target, this.rim, this.fill);
  }
  update(m: Mood) {
    this.key.color.copy(m.key); this.rim.color.copy(m.rim);
    this.key.intensity = 2.5 * this.level; this.rim.intensity = (1.9 - m.light * 0.9) * this.level; this.fill.intensity = (0.22 + m.light * 0.28) * this.level;
    this.scene.environmentIntensity = (0.62 + m.light * 0.1) * (0.25 + 0.75 * this.level);
  }
}

/** Piso que recebe sombra e, no nível máximo, devolve um reflexo desfocado. */
export class Floor {
  group = new THREE.Group();
  private rt?: THREE.WebGLRenderTarget; private vcam = new THREE.PerspectiveCamera(); private glass?: THREE.Mesh<THREE.CircleGeometry, THREE.ShaderMaterial>;
  private shade?: THREE.ShadowMaterial;
  constructor(scene: THREE.Scene, mirror: boolean, shadow: boolean, radius = 7) {
    const geo = new THREE.CircleGeometry(radius, 48); geo.rotateX(-Math.PI / 2);
    if (shadow) {
      this.shade = new THREE.ShadowMaterial({ opacity: 0.4, transparent: true, depthWrite: false });
      const s = new THREE.Mesh(geo, this.shade); s.receiveShadow = true; s.position.y = -0.002; this.group.add(s);
    }
    if (mirror) {
      this.rt = new THREE.WebGLRenderTarget(512, 512, { type: THREE.HalfFloatType, samples: 2 });
      this.glass = new THREE.Mesh(geo, new THREE.ShaderMaterial({
        transparent: true, depthWrite: false, toneMapped: false,
        uniforms: { t: { value: this.rt.texture }, m: { value: new THREE.Matrix4() }, k: { value: 0.4 }, r: { value: radius } },
        vertexShader: 'uniform mat4 m; varying vec4 p; varying vec3 w; void main(){ vec4 q = modelMatrix * vec4(position, 1.); w = q.xyz; p = m * q; gl_Position = projectionMatrix * viewMatrix * q; }',
        fragmentShader: `uniform sampler2D t; uniform float k, r; varying vec4 p; varying vec3 w;
          void main(){
            vec2 uv = p.xy / p.w; vec4 c = vec4(0.);
            float a = fract(52.98 * fract(dot(gl_FragCoord.xy, vec2(.0671, .00583)))) * 6.28;
            for (int i = 0; i < 12; i++) { a += 2.4; float f = sqrt((float(i) + .5) / 12.); c += texture2D(t, uv + vec2(cos(a), sin(a) * 1.6) * f * .012); }
            c /= 12.;
            vec2 e = smoothstep(vec2(0.), vec2(.06), uv) * smoothstep(vec2(1.), vec2(.94), uv);
            float fade = smoothstep(r * .62, r * .12, length(w.xz)) * e.x * e.y;
            gl_FragColor = vec4(c.rgb / max(c.a, .001), c.a * k * fade);
          }`,
      }));
      this.glass.position.y = -0.001; this.glass.renderOrder = -5; this.group.add(this.glass);
    }
    scene.add(this.group);
  }
  update(m: Mood, opacity = 1) {
    if (this.shade) this.shade.opacity = (0.5 - m.light * 0.26) * opacity;
    if (this.glass) this.glass.material.uniforms.k.value = (0.42 - m.light * 0.16) * opacity;
  }
  /** Desenha a cena vista de baixo do piso. */
  reflect(r: THREE.WebGLRenderer, scene: THREE.Scene, cam: THREE.PerspectiveCamera, hide: THREE.Object3D[]) {
    if (!this.rt || !this.glass || !this.group.visible) return;
    const y = this.group.getWorldPosition(new THREE.Vector3()).y, v = this.vcam;
    const eye = new THREE.Vector3().setFromMatrixPosition(cam.matrixWorld), dir = new THREE.Vector3(0, 0, -1).transformDirection(cam.matrixWorld), up = new THREE.Vector3(0, 1, 0).transformDirection(cam.matrixWorld);
    v.position.set(eye.x, 2 * y - eye.y, eye.z);
    v.up.set(-up.x, up.y, -up.z);
    v.lookAt(eye.x + dir.x, 2 * y - eye.y - dir.y, eye.z + dir.z);
    v.near = cam.near; v.far = cam.far; v.updateMatrixWorld(); v.projectionMatrix.copy(cam.projectionMatrix);
    // A imagem refletida é invertida na vertical, então o recorte vertical também precisa ser.
    v.projectionMatrix.elements[9] *= -1; v.projectionMatrixInverse.copy(v.projectionMatrix).invert();
    const u = this.glass.material.uniforms.m.value as THREE.Matrix4;
    u.set(0.5, 0, 0, 0.5, 0, 0.5, 0, 0.5, 0, 0, 0.5, 0.5, 0, 0, 0, 1).multiply(v.projectionMatrix).multiply(v.matrixWorldInverse);
    // Plano de recorte: nada abaixo do piso aparece no reflexo.
    const plane = new THREE.Plane(new THREE.Vector3(0, 1, 0), -y + 0.004), prev = r.clippingPlanes, shadow = r.shadowMap.autoUpdate, seen = hide.map((o) => o.visible);
    hide.forEach((o) => { o.visible = false; }); this.group.visible = false;
    r.clippingPlanes = [plane]; r.shadowMap.autoUpdate = false;
    r.setRenderTarget(this.rt); r.setClearColor(0, 0); r.clear(); r.render(scene, v); r.setRenderTarget(null);
    r.clippingPlanes = prev; r.shadowMap.autoUpdate = shadow;
    hide.forEach((o, i) => { o.visible = seen[i]; }); this.group.visible = true;
  }
  dispose() { this.rt?.dispose(); this.glass?.material.dispose(); this.shade?.dispose(); }
}

/** Sombra de contato barata, usada em todos os níveis. */
export function blob(size: number, opacity = 0.5): THREE.Mesh<THREE.PlaneGeometry, THREE.MeshBasicMaterial> {
  const m = new THREE.Mesh(new THREE.PlaneGeometry(size, size).rotateX(-Math.PI / 2) as THREE.PlaneGeometry, new THREE.MeshBasicMaterial({ map: softDot(), color: 0x000000, transparent: true, opacity, depthWrite: false, toneMapped: false }));
  m.position.y = 0.002; m.renderOrder = -4;
  return m;
}

/** Partículas finas com movimento calculado no vertex shader. */
export class Dust {
  points: THREE.Points<THREE.BufferGeometry, THREE.ShaderMaterial>;
  constructor(scene: THREE.Scene, count: number, box = [9, 5, 7]) {
    const r = rng(77), p = new Float32Array(count * 3), s = new Float32Array(count * 2);
    for (let i = 0; i < count; i++) { p.set([range(r, -0.5, 0.5) * box[0], r() * box[1], range(r, -0.5, 0.5) * box[2]], i * 3); s.set([r(), 0.4 + r() * r() * 1.6], i * 2); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(p, 3)); g.setAttribute('s', new THREE.BufferAttribute(s, 2));
    this.points = new THREE.Points(g, new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, toneMapped: false,
      uniforms: { time: { value: 0 }, color: { value: new THREE.Color() }, h: { value: box[1] }, size: { value: 10 }, dir: { value: 0 }, op: { value: 1 }, pull: { value: new THREE.Vector3() } },
      vertexShader: `attribute vec2 s; uniform float time, h, size, dir; uniform vec3 pull; varying float a;
        void main(){ vec3 p = position; float t = time * (.12 + s.x * .2);
          p.y = mod(p.y + dir * t * 1.6 + sin(t + s.x * 40.) * .25, h) ;
          p.x += sin(t * 1.3 + s.x * 30.) * .5 + pull.x * s.y; p.z += cos(t + s.x * 20.) * .4; p.y += pull.y * s.y;
          vec4 v = modelViewMatrix * vec4(p, 1.);
          a = smoothstep(0., .6, p.y) * smoothstep(h, h - 1., p.y) * (.35 + .65 * abs(sin(time * (.4 + s.x) + s.x * 50.)));
          gl_PointSize = min(size * s.y / -v.z, 46.); gl_Position = projectionMatrix * v; }`,
      fragmentShader: `uniform vec3 color; uniform float op; varying float a; void main(){ float d = length(gl_PointCoord - .5) * 2.; float k = pow(max(0., 1. - d), 1.8); gl_FragColor = vec4(color, k * a * op);
        #include <colorspace_fragment>
      }`,
    }));
    this.points.frustumCulled = false; scene.add(this.points);
  }
  update(m: Mood, t: number, height: number, op = 1) {
    const u = this.points.material.uniforms, dir = AMBIENCES[m.id].dust.motion;
    u.time.value = t; u.color.value.copy(m.dust); u.size.value = height * 0.085; u.op.value = op * (0.85 - m.light * 0.45); u.dir.value = damp(u.dir.value, dir === 'cai' ? -1 : dir === 'sobe' ? 1 : 0.15, 1, 0.016);
  }
}

/** Ingredientes soltos no ar. Cada um tem órbita, giro e reação próprios. */
export class Floaters {
  group = new THREE.Group();
  items: { o: THREE.Mesh; home: THREE.Vector3; axis: THREE.Vector3; w: number; ph: number; size: number; push: THREE.Vector3; born: number }[] = [];
  private key = '';
  constructor(scene: THREE.Scene, private spots: [number, number, number, number][]) { scene.add(this.group); }
  /** Troca o elenco conforme a ambiência. */
  cast(ids: string[], time: number, force = false) {
    const k = ids.join(); if (k === this.key && !force) return; this.key = k;
    const r = rng(k.length * 7 + 3);
    this.group.clear();
    this.items = this.spots.map(([x, y, z, s], i) => {
      const p = piece(ids[i % ids.length]), o = new THREE.Mesh(p.geo, p.mat);
      o.castShadow = Math.hypot(x, z) < 2.4; o.receiveShadow = true;
      this.group.add(o);
      return { o, home: new THREE.Vector3(x, y, z), axis: new THREE.Vector3(r() - 0.5, r() - 0.5, r() - 0.5).normalize(), w: range(r, 0.15, 0.5) * (r() > 0.5 ? 1 : -1), ph: r() * 6.28, size: s * range(r, 0.85, 1.15), push: new THREE.Vector3(), born: time + i * 0.05 };
    });
  }
  update(t: number, dt: number, o: { pointer: THREE.Vector2; ray?: THREE.Ray; spread?: number; lift?: number; calm?: boolean; shrink?: number }) {
    const v = new THREE.Vector3(), c = new THREE.Vector3();
    for (const f of this.items) {
      const s = o.calm ? 0 : t, sp = 1 + (o.spread ?? 0);
      v.set(f.home.x * sp + Math.sin(s * 0.45 + f.ph) * 0.1, f.home.y + (o.lift ?? 0) * (0.6 + Math.abs(f.w)) + Math.sin(s * 0.6 + f.ph * 2) * 0.13, f.home.z + Math.cos(s * 0.35 + f.ph) * 0.1);
      const depth = 1 + f.home.z * 0.22;
      v.x += o.pointer.x * 0.16 * depth; v.y -= o.pointer.y * -0.1 * depth;
      if (o.ray) {
        // Afasta-se do ponteiro.
        o.ray.closestPointToPoint(v, c); const d = v.distanceTo(c), k = Math.max(0, 0.75 - d) * 1.3;
        c.subVectors(v, c).normalize().multiplyScalar(k); f.push.lerp(c, 1 - Math.exp(-5 * dt));
      } else f.push.multiplyScalar(Math.exp(-3 * dt));
      f.o.position.copy(v).add(f.push);
      f.o.quaternion.setFromAxisAngle(f.axis, f.ph + s * f.w + f.push.length() * 2);
      const a = o.calm ? 1 : clamp01((t - f.born) / 0.9), e = 1 - (1 - a) ** 3;
      f.o.scale.setScalar(Math.max(0.0001, f.size * e * (1 - (o.shrink ?? 0))));
    }
  }
}
