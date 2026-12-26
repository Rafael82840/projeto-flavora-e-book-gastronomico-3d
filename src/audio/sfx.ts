/** Efeitos sonoros próprios, calculados em memória e tocados com pequenas variações. */
import { hz, INSTRUMENTS, type Instrument } from './instruments';
import { rng } from '../utils/random';

const TAU = Math.PI * 2;
type Make = (sr: number) => Float32Array;
const buf = (sr: number, sec: number) => new Float32Array(Math.floor(sr * sec));
/** Ruído que passa por um filtro de banda cuja frequência varia no tempo. */
const swish = (sec: number, f: (t: number) => number, q: number, env: (t: number) => number, seed = 5): Make => (sr) => {
  const d = buf(sr, sec), r = rng(seed); let lo = 0, band = 0;
  for (let i = 0; i < d.length; i++) { const t = i / d.length, k = 2 * Math.sin((Math.PI * Math.min(f(t), sr / 7)) / sr); lo += k * band; const hi = r() * 2 - 1 - lo - band / q; band += k * hi; d[i] = band * env(t); }
  return d;
};
const tone = (sec: number, f: (t: number) => number, env: (t: number) => number, h = 0): Make => (sr) => { const d = buf(sr, sec); let p = 0; for (let i = 0; i < d.length; i++) { const t = i / sr; p += (TAU * f(t)) / sr; d[i] = (Math.sin(p) + h * Math.sin(2 * p)) * env(t); } return d; };
const pluck = (i: Instrument, notes: [number, number, number][], sec: number): Make => (sr) => { const d = buf(sr, sec); for (const [at, m, g] of notes) { const s = INSTRUMENTS[i](hz(m), sr).data, o = Math.floor(at * sr); for (let k = 0; k < s.length && k + o < d.length; k++) d[k + o] += s[k] * g; } return d; };
const sum = (...l: [Make, number, number?][]): Make => (sr) => { const parts = l.map(([m, g, at]) => ({ d: m(sr), g, o: Math.floor((at ?? 0) * sr) })), d = new Float32Array(Math.max(...parts.map((p) => p.d.length + p.o))); for (const p of parts) for (let i = 0; i < p.d.length; i++) d[i + p.o] += p.d[i] * p.g; return d; };
const ex = (dec: number, att = 0.002) => (t: number) => Math.min(1, t / att) * Math.exp(-t / dec);
const bell = (t: number) => Math.sin(Math.PI * Math.min(1, t)) ** 2;
const grains = (n: number, sec: number, f0: number, f1: number, seed: number): Make => (sr) => { const d = buf(sr, sec), r = rng(seed); for (let g = 0; g < n; g++) { const o = Math.floor(Math.pow(r(), 1.3) * (sec - 0.05) * sr), f = f0 + r() * (f1 - f0), a = 0.3 + r() * 0.7; for (let i = 0; i < sr * 0.03; i++) d[o + i] += Math.sin((TAU * f * i) / sr) * Math.exp(-i / (sr * 0.004)) * a; } return d; };
const thud = (f: number, dec: number) => tone(dec * 5, (t) => f * (1 + 1.2 * Math.exp(-t * 45)), ex(dec));

export const SFX = {
  passar: { make: tone(0.05, () => 2100, ex(0.009)), g: 0.1 },
  tocar: { make: sum([tone(0.09, (t) => 720 * (1 + Math.exp(-t * 90)), ex(0.018)), 0.8], [grains(1, 0.06, 2600, 2700, 2), 0.3]), g: 0.3 },
  alternar: { make: sum([tone(0.08, () => 980, ex(0.02)), 0.6], [tone(0.1, () => 1460, ex(0.026)), 0.5, 0.055]), g: 0.24 },
  menuAbrir: { make: swish(0.42, (t) => 420 + 1900 * t, 1.6, bell), g: 0.2 },
  menuFechar: { make: swish(0.34, (t) => 2200 - 1800 * t, 1.6, bell, 7), g: 0.18 },
  pagina: { make: sum([swish(0.4, (t) => 1500 + 2200 * Math.sin(t * 3), 0.9, (t) => bell(t) * (0.6 + 0.4 * Math.sin(t * 40))), 1], [swish(0.12, () => 3800, 1, bell, 9), 0.4, 0.26]), g: 0.22 },
  girar: { make: swish(0.55, (t) => 300 + 700 * bell(t), 1.4, bell, 11), g: 0.3 },
  dente: { make: sum([tone(0.05, () => 1240, ex(0.008)), 0.7], [thud(190, 0.02), 0.5]), g: 0.16 },
  selecionar: { make: pluck('marimba', [[0, 72, 0.8], [0.07, 79, 0.7]], 0.7), g: 0.34 },
  remover: { make: pluck('marimba', [[0, 74, 0.7], [0.07, 67, 0.7]], 0.7), g: 0.3 },
  favoritar: { make: pluck('celesta', [[0, 76, 0.7], [0.08, 83, 0.7], [0.16, 88, 0.5]], 1.4), g: 0.32 },
  etapa: { make: pluck('celesta', [[0, 74, 0.7], [0.1, 81, 0.8]], 1.3), g: 0.36 },
  portaAbrir: { make: sum([thud(95, 0.05), 0.8], [swish(0.9, (t) => 260 + 900 * t, 0.9, (t) => Math.pow(1 - t, 1.6) * Math.min(1, t * 14), 13), 0.7, 0.03], [grains(5, 0.5, 2300, 4100, 17), 0.14, 0.25]), g: 0.5 },
  portaFechar: { make: sum([swish(0.34, (t) => 900 - 600 * t, 1, (t) => t * t * (1 - t) * 6, 15), 0.5], [thud(72, 0.075), 1, 0.27], [grains(8, 0.3, 2100, 4300, 19), 0.16, 0.3]), g: 0.55 },
  pegar: { make: sum([swish(0.26, (t) => 700 + 1700 * t, 1.6, bell, 21), 0.6], [tone(0.1, (t) => 520 + 1600 * t, ex(0.03)), 0.35]), g: 0.3 },
  pousar: { make: sum([thud(168, 0.035), 1], [thud(240, 0.018), 0.35, 0.09], [swish(0.06, () => 1400, 1, (t) => 1 - t, 23), 0.3]), g: 0.5 },
  granulado: { make: sum([grains(46, 0.9, 1500, 5200, 25), 0.8], [swish(0.7, () => 4200, 0.8, bell, 27), 0.14]), g: 0.3 },
  creme: { make: sum([swish(1.1, (t) => 260 + 240 * Math.sin(t * 9), 2.2, bell, 29), 1], [tone(0.5, (t) => 190 + 90 * Math.sin(t * 20), (t) => 0.3 * bell(t * 2)), 0.6]), g: 0.32 },
  leve: { make: sum([thud(330, 0.02), 0.6], [swish(0.12, () => 2600, 1, (t) => 1 - t, 31), 0.3]), g: 0.3 },
  folha: { make: swish(0.3, (t) => 3600 + 1600 * Math.sin(t * 22), 0.9, bell, 33), g: 0.16 },
  grave: { make: sum([thud(112, 0.06), 1], [swish(0.18, () => 700, 1, (t) => 1 - t, 35), 0.24]), g: 0.48 },
  liquido: { make: (sr: number) => { const d = buf(sr, 1.2), r = rng(37); for (let b = 0; b < 26; b++) { const o = Math.floor(r() * 1.05 * sr), f = 380 + r() * 900; let p = 0; for (let i = 0; i < sr * 0.08 && o + i < d.length; i++) { const t = i / sr; p += (TAU * f * (1 + t * 5)) / sr; d[o + i] += Math.sin(p) * Math.exp(-t / 0.018) * (0.3 + r() * 0.05); } } return d; }, g: 0.3 },
  crocante: { make: sum([grains(26, 0.35, 900, 3800, 39), 1], [swish(0.25, () => 2300, 0.8, (t) => 1 - t, 41), 0.4]), g: 0.3 },
  ar: { make: swish(3.2, (t) => 240 + 520 * t, 1.1, (t) => bell(t) * 0.9, 43), g: 0.3 },
  nota: { make: pluck('sino', [[0, 74, 0.6], [0.02, 81, 0.35]], 3), g: 0.26 },
  impacto: { make: sum([tone(2.6, (t) => 46 + 40 * Math.exp(-t * 12), ex(0.55, 0.01)), 1], [pluck('sino', [[0, 62, 0.5], [0.03, 69, 0.4], [0.06, 78, 0.4], [0.09, 86, 0.3]], 3.4), 0.55], [swish(1.4, (t) => 5200 - 3800 * t, 0.8, (t) => (1 - t) ** 3, 45), 0.18]), g: 0.6 },
  alarme: { make: pluck('sino', [[0, 81, 0.8], [0.18, 85, 0.8], [0.36, 88, 0.9], [0.9, 81, 0.8], [1.08, 85, 0.8], [1.26, 88, 0.9]], 2.2), g: 0.9 },
} satisfies Record<string, { make: Make; g: number }>;
export type SfxId = keyof typeof SFX;
