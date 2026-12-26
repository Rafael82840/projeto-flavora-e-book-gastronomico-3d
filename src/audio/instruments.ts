/**
 * Instrumentos próprios da FLAVORA. Cada nota é calculada amostra por amostra (sem gravações
 * de terceiros) e guardada como um pequeno buffer; tocar custa quase nada ao aparelho.
 */
import { rng } from '../utils/random';

const TAU = Math.PI * 2;
export interface Sample { data: Float32Array; loop: boolean }
type Gen = (f: number, sr: number) => Sample;

const norm = (d: Float32Array, peak = 0.9) => { let m = 1e-6; for (const v of d) m = Math.max(m, Math.abs(v)); const k = peak / m; for (let i = 0; i < d.length; i++) d[i] *= k; return d; };
const hit = (data: Float32Array): Sample => { const n = data.length, f = Math.min(n, 1200); for (let i = 0; i < f; i++) data[n - 1 - i] *= i / f; return { data: norm(data), loop: false }; };

/** Corda dedilhada de Karplus-Strong com afinação fracionária e posição da palheta. */
function string(f: number, sr: number, sec: number, bright: number, sustain: number, pick: number, seed: number) {
  const n = Math.floor(sr * sec), out = new Float32Array(n), r = rng(Math.round(f * 7) + seed);
  const p = sr / f - 0.5, N = Math.floor(p), c = (1 - (p - N)) / (1 + (p - N)), line = new Float32Array(N);
  let lp = 0; for (let i = 0; i < N; i++) { lp += (r() * 2 - 1 - lp) * bright; line[i] = lp; }
  const comb = Math.max(1, Math.floor(N * pick)), ex = line.slice(); for (let i = 0; i < N; i++) line[i] = ex[i] - 0.85 * ex[(i + N - comb) % N];
  const loss = Math.pow(0.001, 1 / (f * sustain)); let prev = 0, ax = 0, ay = 0, k = 0;
  for (let i = 0; i < n; i++) { const x = line[k]; out[i] = x; const avg = (x + prev) * 0.5 * loss; prev = x; const y = c * avg + ax - c * ay; ax = avg; ay = y; line[k] = y; k = (k + 1) % N; }
  return out;
}
/** Ressonância do corpo do instrumento: dois filtros de banda somados ao som seco. */
function body(d: Float32Array, sr: number, modes: [number, number, number][]) {
  const out = d.slice();
  for (const [f, q, g] of modes) { const w = (TAU * f) / sr, a = Math.sin(w) / (2 * q), b1 = -2 * Math.cos(w), a0 = 1 + a; let x1 = 0, x2 = 0, y1 = 0, y2 = 0; for (let i = 0; i < d.length; i++) { const y = (a * d[i] - a * x2 - b1 * y1 - (1 - a) * y2) / a0; x2 = x1; x1 = d[i]; y2 = y1; y1 = y; out[i] += y * g; } }
  return out;
}
const mixIn = (a: Float32Array, b: Float32Array, k: number, delay = 0) => { for (let i = delay; i < a.length; i++) a[i] += (b[i - delay] ?? 0) * k; return a; };

/** Som sustentado em laço perfeito: todas as parciais completam ciclos inteiros em 2 s. */
function held(f: number, sr: number, amps: (h: number) => number, voices: number[], vib = 0, noise = 0): Sample {
  const sec = 2, n = sr * sec, d = new Float32Array(n), snap = (x: number) => Math.round(x * sec) / sec, r = rng(Math.round(f));
  for (const det of voices) {
    const ph0 = r() * TAU, base = snap(f + det), max = Math.min(24, Math.floor(Math.min(sr * 0.42, 9000) / base));
    for (let h = 1; h <= max; h++) { const a = amps(h); if (a < 0.002) continue; const w = (TAU * base * h) / sr, p = ph0 * h; for (let i = 0; i < n; i++) d[i] += a * Math.sin(w * i + p + (vib ? h * vib * Math.sin((TAU * 5 * i) / sr + det) : 0)); }
  }
  if (noise) { let a = 0, b = 0; const seg = new Float32Array(n); for (let i = 0; i < n; i++) { const w = r() * 2 - 1; a += (w - a) * 0.22; b += (a - b) * 0.05; seg[i] = (a - b) * noise; } const f0 = 2400; for (let i = 0; i < n; i++) { const k = Math.min(1, i / f0); d[i] += seg[i] * k + (i < f0 ? seg[n - f0 + i] * (1 - k) * 0 : 0); } for (let i = 0; i < f0; i++) d[n - 1 - i] *= 1; }
  return { data: norm(d, 0.7), loop: true };
}
/** Soma de parciais com decaimento próprio: sinos, celesta, marimba. */
const modal = (sec: number, parts: [number, number, number][], click = 0): Gen => (f, sr) => {
  const n = Math.floor(sr * sec), d = new Float32Array(n), r = rng(9);
  for (const [k, a, t] of parts) { if (f * k > sr * 0.45) continue; const w = (TAU * f * k) / sr; for (let i = 0; i < n; i++) d[i] += a * Math.sin(w * i) * Math.exp(-i / (sr * t)); }
  if (click) for (let i = 0; i < 300; i++) d[i] += (r() * 2 - 1) * click * (1 - i / 300);
  for (let i = 0; i < 40; i++) d[i] *= i / 40;
  return hit(d);
};
const noiseHit = (sec: number, lo: number, hi: number, env: (t: number) => number, tone?: (t: number, i: number, sr: number) => number): Gen => (_f, sr) => {
  const n = Math.floor(sr * sec), d = new Float32Array(n), r = rng(31), kl = 1 - Math.exp((-TAU * hi) / sr), kh = 1 - Math.exp((-TAU * lo) / sr); let a = 0, b = 0;
  for (let i = 0; i < n; i++) { const t = i / sr; a += (r() * 2 - 1 - a) * kl; b += (a - b) * kh; d[i] = (a - b) * env(t) + (tone ? tone(t, i, sr) : 0); }
  return hit(d);
};
const drop = (f0: number, f1: number, k: number, dec: number, g = 1) => { let ph = 0; return (t: number, i: number, sr: number) => { if (i === 0) ph = 0; ph += (TAU * (f1 + (f0 - f1) * Math.exp(-t * k))) / sr; return Math.sin(ph) * Math.exp(-t / dec) * g; }; };
const e = (dec: number, att = 0.001) => (t: number) => Math.min(1, t / att) * Math.exp(-t / dec);

export const INSTRUMENTS = {
  violao: (f, sr) => hit(body(string(f, sr, 2.6, 0.38, 3.2, 0.22, 1), sr, [[105, 4, 0.9], [215, 5, 0.6]])),
  cavaco: (f, sr) => hit(body(string(f, sr, 1.2, 0.72, 1.2, 0.14, 2), sr, [[420, 4, 0.7], [900, 4, 0.4]])),
  bandolim: (f, sr) => { const a = string(f, sr, 1.4, 0.78, 1.5, 0.12, 3); return hit(body(mixIn(a, string(f * 1.0035, sr, 1.4, 0.78, 1.5, 0.12, 4), 0.9), sr, [[380, 4, 0.6], [1100, 3, 0.4]])); },
  bouzouki: (f, sr) => { const a = string(f, sr, 2, 0.82, 2.2, 0.1, 5); mixIn(a, string(f * 1.003, sr, 2, 0.82, 2.2, 0.1, 6), 0.8); if (f < 420) mixIn(a, string(f * 2.002, sr, 2, 0.8, 1.6, 0.1, 7), 0.45); return hit(body(a, sr, [[300, 3, 0.5], [1500, 2.5, 0.5]])); },
  koto: (f, sr) => hit(body(string(f, sr, 2.8, 0.62, 3.4, 0.07, 8), sr, [[260, 4, 0.5], [700, 3, 0.5]])),
  harpa: (f, sr) => hit(string(f, sr, 3, 0.3, 4, 0.4, 9)),
  baixo: (f, sr) => hit(mixIn(string(f, sr, 1.9, 0.12, 2.4, 0.35, 10), modal(1.9, [[1, 1, 0.55], [2, 0.25, 0.3]])(f, sr).data, 0.55)),
  rhodes: (f, sr) => { const n = Math.floor(sr * 2.8), d = new Float32Array(n), w = (TAU * f) / sr; for (let i = 0; i < n; i++) { const t = i / sr; d[i] = Math.sin(w * i + Math.sin(w * i) * (1.5 * Math.exp(-t * 3.2) + 0.25)) * Math.exp(-t / 1.05) + 0.14 * Math.sin(w * 14 * i) * Math.exp(-t * 22) * (f * 14 < sr * 0.45 ? 1 : 0); if (i < 60) d[i] *= i / 60; } return hit(d); },
  celesta: modal(2.4, [[1, 1, 0.8], [4, 0.32, 0.22], [6.8, 0.08, 0.08]], 0.03),
  sino: modal(3.4, [[0.5, 0.25, 1.4], [1, 1, 1.1], [2.01, 0.5, 0.7], [2.98, 0.3, 0.5], [5.4, 0.18, 0.2]]),
  marimba: modal(1.3, [[1, 1, 0.3], [3.93, 0.3, 0.07], [9.2, 0.09, 0.03]], 0.08),
  colchao: (f, sr) => held(f, sr, (h) => Math.pow(h, -1.7) * Math.exp(-h * 0.14), [-0.5, 0, 0.5, 1]),
  cordas: (f, sr) => held(f, sr, (h) => Math.pow(h, -1.15) * Math.exp(-h * 0.1), [-1, 0, 1.5], 0.035),
  sanfona: (f, sr) => held(f, sr, (h) => (h % 2 ? 1 : 0.62) * Math.pow(h, -0.95) * Math.exp(-h * 0.07), [0, 3.5]),
  flauta: (f, sr) => held(f, sr, (h) => [0, 1, 0.34, 0.12, 0.05, 0.02][h] ?? 0, [0], 0.05, 0.16),
  bumbo: noiseHit(0.4, 20, 300, (t) => 0.1 * e(0.012)(t), drop(118, 46, 30, 0.13)),
  surdo: noiseHit(0.8, 20, 260, (t) => 0.1 * e(0.02)(t), drop(92, 62, 22, 0.28)),
  taiko: noiseHit(1.6, 20, 500, (t) => 0.25 * e(0.03)(t), drop(110, 54, 14, 0.5)),
  tambor: noiseHit(0.5, 120, 1400, (t) => 0.22 * e(0.03)(t), drop(230, 158, 28, 0.1)),
  ganza: noiseHit(0.11, 5200, 12000, (t) => Math.min(1, t / 0.018) * Math.exp(-t / 0.026)),
  vassoura: noiseHit(0.32, 1800, 8200, (t) => Math.min(1, t / 0.05) * Math.exp(-t / 0.075)),
  aro: noiseHit(0.09, 900, 5000, (t) => 0.35 * e(0.004)(t), (t, i, sr) => Math.sin((TAU * 1720 * i) / sr) * Math.exp(-t / 0.012) * 0.7),
  chimbal: noiseHit(0.08, 7000, 14000, e(0.02)),
  palma: noiseHit(0.22, 900, 4200, (t) => (t < 0.03 ? Math.exp(-((t * 1000) % 10) / 3) : Math.exp(-(t - 0.03) / 0.05))),
  platinela: (_f, sr) => { const n = Math.floor(sr * 0.25), d = new Float32Array(n), r = rng(12); for (const f of [5230, 6890, 8120, 9740, 11300]) { const w = (TAU * f) / sr, p = r() * 6; for (let i = 0; i < n; i++) d[i] += Math.sin(w * i + p) * Math.exp(-i / (sr * 0.045)); } return hit(d); },
  triangulo: modal(1.6, [[1, 0.6, 0.7], [2.42, 0.5, 0.5], [3.9, 0.3, 0.35]]),
} satisfies Record<string, Gen>;
export type Instrument = keyof typeof INSTRUMENTS;
/** Percussões ignoram a altura da nota. */
export const UNPITCHED = new Set<Instrument>(['bumbo', 'surdo', 'taiko', 'tambor', 'ganza', 'vassoura', 'aro', 'chimbal', 'palma', 'platinela', 'triangulo']);
export const hz = (m: number) => 440 * Math.pow(2, (m - 69) / 12);

/** Uma amostra a cada 3 semitons; as notas intermediárias mudam só a velocidade de leitura. */
export function sampleFor(inst: Instrument, midi: number): { key: string; root: number; rate: number } {
  if (UNPITCHED.has(inst)) return { key: inst, root: inst === 'triangulo' ? 100 : 60, rate: 1 };
  const root = Math.round(midi / 3) * 3; return { key: `${inst}:${root}`, root, rate: Math.pow(2, (midi - root) / 12) };
}
