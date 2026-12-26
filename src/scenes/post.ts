import * as THREE from 'three';
import { BLOOM_DOWN, BLOOM_UP, DOF, FINAL, FULLSCREEN, GRADE } from '../shaders/post';
import type { Quality } from './quality';

export interface Look { bloom: number; threshold: number; vignette: number; focus: number; range: number; blur: number; motion: THREE.Vector2 }

const LEVELS = 4;
export class Post {
  private scene: THREE.WebGLRenderTarget; private grade?: THREE.WebGLRenderTarget; private dof?: THREE.WebGLRenderTarget;
  private mips: THREE.WebGLRenderTarget[] = [];
  private cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  private quad = new THREE.Mesh(new THREE.BufferGeometry());
  private down = this.mat(BLOOM_DOWN, { t: null, px: new THREE.Vector2(), threshold: 1 });
  private up = this.mat(BLOOM_UP, { t: null, px: new THREE.Vector2() });
  private mGrade = this.mat(GRADE, { t: null, tBloom: null, bloom: 0 });
  private mDof = this.mat(DOF, { t: null, tDepth: null, px: new THREE.Vector2(), near: 0.1, far: 60, focus: 6, range: 4, maxR: 14 });
  private mFinal: THREE.ShaderMaterial;

  constructor(private r: THREE.WebGLRenderer, private q: Quality) {
    this.quad.geometry.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-1, -1, 0, 3, -1, 0, -1, 3, 0]), 3));
    this.quad.geometry.setAttribute('uv', new THREE.BufferAttribute(new Float32Array([0, 0, 2, 0, 0, 2]), 2));
    this.quad.frustumCulled = false;
    this.up.blending = THREE.AdditiveBlending; this.up.transparent = true;
    this.mFinal = this.mat(FINAL, { t: null, tBloom: null, tDof: null, bloom: 0, time: 0, vignette: 0.2, grain: 0.018, motion: new THREE.Vector2(), px: new THREE.Vector2() });
    if (q.dof) this.mFinal.defines = { DOF: '' };
    const o = { type: THREE.HalfFloatType, depthBuffer: false };
    this.scene = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, samples: q.samples });
    for (let i = 0; i < LEVELS; i++) this.mips.push(new THREE.WebGLRenderTarget(4, 4, o));
    if (q.dof) {
      this.scene.depthTexture = new THREE.DepthTexture(4, 4, THREE.UnsignedIntType);
      this.grade = new THREE.WebGLRenderTarget(4, 4, o); this.dof = new THREE.WebGLRenderTarget(4, 4, o);
    }
  }
  private mat(fragmentShader: string, u: Record<string, unknown>) {
    return new THREE.ShaderMaterial({ vertexShader: FULLSCREEN, fragmentShader, uniforms: Object.fromEntries(Object.entries(u).map(([k, value]) => [k, { value }])), depthTest: false, depthWrite: false, toneMapped: false });
  }
  resize(w: number, h: number) {
    this.scene.setSize(w, h); this.grade?.setSize(w, h); this.dof?.setSize(w >> 1, h >> 1);
    this.mips.forEach((m, i) => m.setSize(Math.max(2, w >> (i + 1)), Math.max(2, h >> (i + 1))));
  }
  private pass(m: THREE.ShaderMaterial, target: THREE.WebGLRenderTarget | null) {
    this.quad.material = m; this.r.setRenderTarget(target); this.r.render(this.quad, this.cam);
  }
  render(scene: THREE.Scene, camera: THREE.PerspectiveCamera, look: Look, time: number) {
    const { r } = this;
    r.setRenderTarget(this.scene); r.clear(); r.render(scene, camera);
    r.autoClear = false;
    let src: THREE.WebGLRenderTarget = this.scene;
    this.mips.forEach((m, i) => {
      const u = this.down.uniforms;
      u.t.value = src.texture; u.px.value.set(1 / src.width, 1 / src.height); u.threshold.value = i ? 0 : look.threshold;
      this.pass(this.down, m); src = m;
    });
    for (let i = LEVELS - 1; i > 0; i--) {
      this.up.uniforms.t.value = this.mips[i].texture; this.up.uniforms.px.value.set(0.5 / this.mips[i].width, 0.5 / this.mips[i].height);
      this.pass(this.up, this.mips[i - 1]);
    }
    const f = this.mFinal.uniforms;
    if (this.grade && this.dof) {
      const g = this.mGrade.uniforms; g.t.value = this.scene.texture; g.tBloom.value = this.mips[0].texture; g.bloom.value = look.bloom;
      this.pass(this.mGrade, this.grade);
      const d = this.mDof.uniforms;
      d.t.value = this.grade.texture; d.tDepth.value = this.scene.depthTexture; d.px.value.set(1 / this.scene.width, 1 / this.scene.height);
      d.near.value = camera.near; d.far.value = camera.far; d.focus.value = look.focus; d.range.value = look.range; d.maxR.value = look.blur * (this.scene.height / 1080) * 22;
      this.pass(this.mDof, this.dof);
      f.t.value = this.grade.texture; f.tDof.value = this.dof.texture; f.px.value.set(1 / this.dof.width, 1 / this.dof.height);
    } else { f.t.value = this.scene.texture; f.tBloom.value = this.mips[0].texture; f.bloom.value = look.bloom; }
    f.time.value = time % 10; f.vignette.value = look.vignette;
    if (this.q.motionBlur) f.motion.value.copy(look.motion);
    this.pass(this.mFinal, null);
    r.autoClear = true;
  }
  dispose() {
    [this.scene, this.grade, this.dof, ...this.mips].forEach((t) => t?.dispose());
    [this.down, this.up, this.mGrade, this.mDof, this.mFinal].forEach((m) => m.dispose());
    this.quad.geometry.dispose();
  }
}
