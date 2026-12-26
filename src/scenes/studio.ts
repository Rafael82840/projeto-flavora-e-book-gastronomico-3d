/** Estúdio fotográfico virtual: painéis de luz que geram os reflexos de todos os materiais. */
import * as THREE from 'three';

export function studioEnvironment(renderer: THREE.WebGLRenderer): THREE.Texture {
  const s = new THREE.Scene();
  const room = new THREE.Mesh(new THREE.SphereGeometry(12, 32, 24), new THREE.ShaderMaterial({
    side: THREE.BackSide,
    vertexShader: 'varying vec3 p; void main(){ p = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
    fragmentShader: `varying vec3 p; void main(){
      float h = p.y * .5 + .5;
      vec3 c = mix(vec3(.16,.13,.11), vec3(.62,.6,.6), smoothstep(.2, 1., h));
      gl_FragColor = vec4(c * .9, 1.); }`,
  }));
  s.add(room);
  const panel = (x: number, y: number, z: number, w: number, h: number, k: number, tint = 0xffffff) => {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color: new THREE.Color(tint).multiplyScalar(k), side: THREE.DoubleSide }));
    m.position.set(x, y, z); m.lookAt(0, 0, 0); s.add(m);
  };
  panel(-6, 6.5, 3, 5, 5, 11, 0xfff1dd);
  panel(6.5, 4, 4, 1.6, 6, 7, 0xeaf1ff);
  panel(0, 8.5, -4, 8, 1.6, 9);
  panel(-7, 1.5, -5, 1.2, 5, 5, 0xffe2c0);
  panel(5, 1, -7, 3, 1.2, 4);
  const pm = new THREE.PMREMGenerator(renderer);
  const rt = pm.fromScene(s, 0.02);
  pm.dispose();
  s.traverse((o) => { const m = o as THREE.Mesh; m.geometry?.dispose(); (m.material as THREE.Material | undefined)?.dispose?.(); });
  return rt.texture;
}
