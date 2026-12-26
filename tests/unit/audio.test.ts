import { describe, expect, it } from 'vitest';
import { INSTRUMENTS, UNPITCHED, hz, sampleFor, type Instrument } from '../../src/audio/instruments';
import { chord, voicing } from '../../src/audio/score';
import { LAYERS, TRACK_IDS, track } from '../../src/audio/tracks';

const SR = 22050;
/** Frequência fundamental por autocorrelação, com refinamento parabólico. */
function pitch(d: Float32Array, guess: number) {
  const from = 1500, n = 5000, lo = Math.floor(SR / (guess * 1.12)), hi = Math.ceil(SR / (guess * 0.89));
  const at = (k: number) => { let s = 0; for (let i = from; i < from + n; i++) s += d[i] * d[i + k]; return s; };
  let best = lo, v = -Infinity;
  for (let k = lo; k <= hi; k++) { const c = at(k); if (c > v) { v = c; best = k; } }
  const a = at(best - 1), b = at(best + 1);
  return SR / (best + (a - b) / (2 * (a - 2 * v + b)));
}
describe('instrumentos', () => {
  for (const id of Object.keys(INSTRUMENTS) as Instrument[]) it(`${id}: amostra válida${UNPITCHED.has(id) ? '' : ' e afinada'}`, () => {
    for (const m of UNPITCHED.has(id) ? [60] : id === 'baixo' ? [36, 48] : [57, 72]) {
      const { data } = INSTRUMENTS[id](hz(m), SR); let peak = 0;
      for (const x of data) { if (!Number.isFinite(x)) throw new Error('amostra inválida'); peak = Math.max(peak, Math.abs(x)); }
      expect(peak).toBeGreaterThan(0.5); expect(peak).toBeLessThanOrEqual(1);
      if (!UNPITCHED.has(id)) expect(Math.abs(1200 * Math.log2(pitch(data, hz(m)) / hz(m)))).toBeLessThan(14);
    }
  });
  it('o laço dos sons sustentados não tem degrau', () => {
    for (const id of ['colchao', 'cordas', 'sanfona', 'flauta'] as const) { const { data: d } = INSTRUMENTS[id](hz(60), SR); let step = 0; for (let i = 1; i < d.length; i++) step = Math.max(step, Math.abs(d[i] - d[i - 1])); expect(Math.abs(d[0] - d[d.length - 1])).toBeLessThanOrEqual(step * 1.05); }
  });
  it('escolhe a amostra mais próxima e corrige a altura', () => { const s = sampleFor('violao', 61); expect(s.root).toBe(60); expect(s.rate).toBeCloseTo(2 ** (1 / 12), 6); });
});
describe('trilhas', () => {
  for (const id of TRACK_IDS) it(`${id}: notas dentro da duração e das tessituras`, () => {
    const t = track(id); expect(t.notes.length).toBeGreaterThan(20); expect(t.name && t.about).toBeTruthy();
    for (const n of t.notes) { expect(n.t).toBeGreaterThanOrEqual(0); expect(n.t).toBeLessThan(t.length); expect(n.d).toBeGreaterThan(0); expect(n.m).toBeGreaterThanOrEqual(24); expect(n.m).toBeLessThanOrEqual(103); expect(t.mix[n.i], `${n.i} sem volume em ${id}`).toBeTruthy(); }
  });
  it('o carrossel tem um solista por ambiente', () => { expect([...new Set(track('carrossel').notes.map((n) => n.layer).filter(Boolean))].sort()).toEqual([...LAYERS].sort()); });
  it('a trilha do Japão usa só a escala in-sen em Ré', () => { const ok = new Set([2, 3, 7, 9, 0]); for (const n of track('japao').notes) if (n.i === 'koto' || n.i === 'flauta') expect(ok.has(n.m % 12)).toBe(true); });
  it('acordes conhecidos', () => { expect(chord('Am9')).toEqual({ root: 9, tones: [0, 3, 7, 10, 14] }); expect(voicing('C', 60, 3)).toEqual([55, 60, 64]); });
});
