/**
 * Consulta de altura: "em que y um objeto solto em (x, z) encosta?".
 * O Raycaster do Three testa cada triângulo com objetos temporários; aqui os triângulos já
 * transformados ficam em uma grade plana e cada consulta olha só a célula certa.
 */
import * as THREE from 'three';

const CELLS = 40;

/** Devolve a maior altura sob cada ponto (0 quando não há nada embaixo). `top` limita de onde se solta. */
export function heights(objects: THREE.Object3D[], points: [number, number][], top = 4): number[] {
  if (!points.length) return [];
  let x0 = Infinity, x1 = -Infinity, z0 = Infinity, z1 = -Infinity;
  for (const [x, z] of points) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); z0 = Math.min(z0, z); z1 = Math.max(z1, z); }
  const kx = CELLS / Math.max(1e-6, x1 - x0), kz = CELLS / Math.max(1e-6, z1 - z0), cell = (v: number, o: number, k: number) => Math.min(CELLS - 1, Math.max(0, Math.floor((v - o) * k)));
  // Só importam os pontos consultados: cada célula guarda os seus.
  const bins: number[][] = Array.from({ length: CELLS * CELLS }, () => []), out = points.map(() => -Infinity);
  points.forEach(([x, z], i) => bins[cell(z, z0, kz) * CELLS + cell(x, x0, kx)].push(i));

  const world = new THREE.Matrix4(), inst = new THREE.Matrix4();
  for (const root of objects) root.traverse((o) => {
    const mesh = o as THREE.Mesh; if (!mesh.isMesh) return;
    const pos = mesh.geometry.attributes.position as THREE.BufferAttribute, index = mesh.geometry.index, n = index ? index.count : pos.count, mat = Array.isArray(mesh.material) ? mesh.material[0] : mesh.material, both = mat.side === THREE.DoubleSide, back = mat.side === THREE.BackSide;
    const many = o as THREE.InstancedMesh, copies = many.isInstancedMesh ? many.count : 1, w = new Float32Array(pos.count * 3);
    for (let c = 0; c < copies; c++) {
      world.copy(mesh.matrixWorld); if (many.isInstancedMesh) { many.getMatrixAt(c, inst); world.multiply(inst); }
      const e = world.elements; for (let i = 0; i < pos.count; i++) { const x = pos.getX(i), y = pos.getY(i), z = pos.getZ(i); w[i * 3] = e[0] * x + e[4] * y + e[8] * z + e[12]; w[i * 3 + 1] = e[1] * x + e[5] * y + e[9] * z + e[13]; w[i * 3 + 2] = e[2] * x + e[6] * y + e[10] * z + e[14]; }
      const mirrored = world.determinant() < 0;
      for (let t = 0; t < n; t += 3) {
        const a = (index ? index.getX(t) : t) * 3, b = (index ? index.getX(t + 1) : t + 1) * 3, d = (index ? index.getX(t + 2) : t + 2) * 3;
        const ax = w[a], az = w[a + 2], bx = w[b], bz = w[b + 2], cx = w[d], cz = w[d + 2], lx = Math.min(ax, bx, cx), hx = Math.max(ax, bx, cx), lz = Math.min(az, bz, cz), hz = Math.max(az, bz, cz);
        if (hx < x0 || lx > x1 || hz < z0 || lz > z1) continue;
        // Área com sinal no plano xz: positiva quando a face aponta para cima.
        const area = (bz - az) * (cx - ax) - (bx - ax) * (cz - az); if (Math.abs(area) < 1e-12) continue; const up = area > 0 !== mirrored; if (!both && up === back) continue;
        for (let gz = cell(lz, z0, kz), gz1 = cell(hz, z0, kz); gz <= gz1; gz++) for (let gx = cell(lx, x0, kx), gx1 = cell(hx, x0, kx); gx <= gx1; gx++) for (const i of bins[gz * CELLS + gx]) {
          const [px, pz] = points[i], u = ((pz - az) * (cx - ax) - (px - ax) * (cz - az)) / area, v = ((bz - az) * (px - ax) - (bx - ax) * (pz - az)) / area;
          if (u < -1e-6 || v < -1e-6 || u + v > 1 + 1e-6) continue;
          const y = w[a + 1] + u * (w[b + 1] - w[a + 1]) + v * (w[d + 1] - w[a + 1]); if (y <= top && y > out[i]) out[i] = y;
        }
      }
    }
  });
  return out.map((y) => (y === -Infinity ? 0 : y));
}
