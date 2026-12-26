/**
 * Física de queda e acomodação, calculada uma vez e gravada em quadros.
 * Como o resultado é uma tabela, a rolagem pode avançar e voltar sobre a mesma queda.
 */
import { clamp01, type Rng } from '../utils/random';

export interface DropSpec {
  count: number;
  radius: (i: number) => number;
  spawn: (i: number) => [x: number, y: number, z: number];
  /** Altura da superfície em cada ponto. */
  floor: (x: number, z: number) => number;
  /** Raio máximo; as peças voltam para dentro. */
  limit?: number;
  /** Velocidade lateral mantida a cada contato: baixo gruda, alto escorrega. */
  grip?: number;
  /** Quadros gravados. Com 1, guarda só o repouso. */
  frames: number;
  random: Rng;
}

export interface DropTrack { frames: number; count: number; data: Float32Array; delay: Float32Array }

const STEP = 1 / 90;
const FALL = 1.15; // segundos entre soltar e repousar

export function simulateDrop(o: DropSpec): DropTrack {
  const n = o.count, p = new Float32Array(n * 3), v = new Float32Array(n * 3), r = new Float32Array(n), delay = new Float32Array(n);
  const window = n > 1 ? 1.1 : 0;
  for (let i = 0; i < n; i++) {
    const s = o.spawn(i);
    p[i * 3] = s[0]; p[i * 3 + 1] = s[1]; p[i * 3 + 2] = s[2];
    r[i] = o.radius(i);
    delay[i] = (i / Math.max(1, n - 1)) * window;
    v[i * 3] = (o.random() - 0.5) * 0.3; v[i * 3 + 2] = (o.random() - 0.5) * 0.3;
  }
  const total = Math.ceil((window + FALL) / STEP);
  const frames = Math.max(1, o.frames);
  const data = new Float32Array(frames * n * 3);
  let next = 0;
  const e = 0.012, slide = o.grip ?? 0.8;
  for (let k = 0; k <= total; k++) {
    const t = k * STEP;
    if (frames > 1 && next < frames && k >= (next / (frames - 1)) * total - 0.5) { data.set(p, next * n * 3); next++; }
    if (k === total) break;
    for (let i = 0; i < n; i++) {
      if (t < delay[i]) continue;
      const a = i * 3;
      v[a + 1] -= 9.2 * STEP;
      p[a] += v[a] * STEP; p[a + 1] += v[a + 1] * STEP; p[a + 2] += v[a + 2] * STEP;
    }
    for (let i = 0; i < n; i++) {
      if (t < delay[i]) continue;
      const a = i * 3;
      for (let j = i + 1; j < n; j++) {
        if (t < delay[j]) break;
        const b = j * 3, dx = p[b] - p[a], dy = p[b + 1] - p[a + 1], dz = p[b + 2] - p[a + 2], m = r[i] + r[j];
        const d2 = dx * dx + dy * dy + dz * dz;
        if (d2 >= m * m || d2 < 1e-9) continue;
        const d = Math.sqrt(d2), push = ((m - d) / d) * 0.5;
        p[a] -= dx * push; p[a + 1] -= dy * push; p[a + 2] -= dz * push;
        p[b] += dx * push; p[b + 1] += dy * push; p[b + 2] += dz * push;
        const rel = ((v[b] - v[a]) * dx + (v[b + 1] - v[a + 1]) * dy + (v[b + 2] - v[a + 2]) * dz) / d2;
        if (rel < 0) {
          const f = rel * 0.52;
          v[a] += dx * f; v[a + 1] += dy * f; v[a + 2] += dz * f;
          v[b] -= dx * f; v[b + 1] -= dy * f; v[b + 2] -= dz * f;
        }
      }
      const x = p[a], z = p[a + 2], h = o.floor(x, z);
      if (p[a + 1] - r[i] < h) {
        // Normal da superfície por diferença finita.
        let nx = o.floor(x - e, z) - o.floor(x + e, z), nz = o.floor(x, z - e) - o.floor(x, z + e), ny = 2 * e;
        const l = 1 / Math.hypot(nx, ny, nz); nx *= l; ny *= l; nz *= l;
        const depth = (h - (p[a + 1] - r[i])) * ny;
        p[a] += nx * depth; p[a + 1] += ny * depth; p[a + 2] += nz * depth;
        const vn = v[a] * nx + v[a + 1] * ny + v[a + 2] * nz;
        if (vn < 0) { const f = vn * 1.22; v[a] -= nx * f; v[a + 1] -= ny * f; v[a + 2] -= nz * f; }
        v[a] *= slide; v[a + 1] *= 0.9; v[a + 2] *= slide;
      }
      if (o.limit) {
        const d = Math.hypot(p[a], p[a + 2]), max = o.limit - r[i];
        if (d > max) { p[a] *= max / d; p[a + 2] *= max / d; v[a] *= 0.4; v[a + 2] *= 0.4; }
      }
    }
  }
  data.set(p, (frames - 1) * n * 3);
  return { frames, count: n, data, delay: delay.map((d) => d / (window + FALL)) };
}

/** Posição da peça i no progresso q (0 a 1), interpolada entre quadros. */
export function sampleDrop(t: DropTrack, i: number, q: number, out: { x: number; y: number; z: number }): void {
  const f = clamp01(q) * (t.frames - 1), a = Math.floor(f), b = Math.min(t.frames - 1, a + 1), k = f - a;
  const p = (a * t.count + i) * 3, s = (b * t.count + i) * 3, d = t.data;
  out.x = d[p] + (d[s] - d[p]) * k;
  out.y = d[p + 1] + (d[s + 1] - d[p + 1]) * k;
  out.z = d[p + 2] + (d[s + 2] - d[p + 2]) * k;
}
