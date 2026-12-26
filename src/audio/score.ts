/** Notação compacta das trilhas: melodias em texto, acordes por nome e padrões rítmicos. */
import { rng } from '../utils/random';
import type { Instrument } from './instruments';

export interface Note { t: number; d: number; i: Instrument; m: number; v: number; layer?: string }
export interface Track { id: string; name: string; about: string; bpm: number; beats: number; notes: Note[]; length: number; reverb: number; gain: number; mix: Partial<Record<Instrument, { g: number; pan?: number; wet?: number }>>; swing?: number }

const STEP: Record<string, number> = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };
export function midi(name: string): number { const m = /^([A-G])([#b]?)(-?\d)$/.exec(name); if (!m) throw new Error(`nota inválida: ${name}`); return STEP[m[1]] + (m[2] === '#' ? 1 : m[2] === 'b' ? -1 : 0) + (Number(m[3]) + 1) * 12; }
const KINDS: Record<string, number[]> = { '': [0, 4, 7], m: [0, 3, 7], '7': [0, 4, 7, 10], m7: [0, 3, 7, 10], maj7: [0, 4, 7, 11], maj9: [0, 4, 7, 11, 14], m9: [0, 3, 7, 10, 14], '9': [0, 4, 7, 10, 14], '13': [0, 4, 10, 14, 21], '7b9': [0, 4, 7, 10, 13], '6': [0, 4, 7, 9], m6: [0, 3, 7, 9], '69': [0, 4, 7, 9, 14], sus: [0, 5, 7], add9: [0, 4, 7, 14], sus9: [0, 5, 7, 10, 14] };
export function chord(name: string): { root: number; tones: number[] } { const m = /^([A-G][#b]?)(.*)$/.exec(name)!, k = KINDS[m[2]]; if (!k) throw new Error(`acorde inválido: ${name}`); return { root: midi(`${m[1]}0`) % 12, tones: k }; }
/** Notas do acorde perto de um centro, para conduzir as vozes sem saltos. */
export function voicing(name: string, center: number, n = 4): number[] {
  const { root, tones } = chord(name), use = tones.length > n ? tones.filter((x) => x !== 7 && x !== 0).concat(tones.includes(7) && tones.length - 2 < n ? [7] : []).slice(0, n) : tones.slice(0, n);
  return use.map((x) => { let m = root + x; while (m < center - 6) m += 12; while (m >= center + 6) m -= 12; return m; }).sort((a, b) => a - b);
}
export const bassOf = (name: string, low = 38) => { let m = chord(name).root; while (m < low) m += 12; return m; };

export class Score {
  notes: Note[] = []; private r = rng(11);
  constructor(private beats: number) {}
  add(i: Instrument, t: number, m: number, d: number, v: number, layer?: string) { this.notes.push({ i, t: Math.max(0, t), m, d, v: Math.min(1, v * (0.9 + this.r() * 0.2)), layer }); return this; }
  /** "C5:1 E5:.5 r:.5 | …" — duração em tempos; "~" repete a duração anterior. */
  tune(i: Instrument, start: number, text: string, v = 0.7, opt: { layer?: string; up?: number; legato?: number; tremolo?: number } = {}) {
    let t = start, last = 1;
    for (const tok of text.split(/[\s|]+/).filter(Boolean)) {
      const [n, len] = tok.split(':'), d = len ? Number(len) : last; last = d;
      if (n !== 'r') for (const p of n.split('+')) {
        const m = midi(p) + (opt.up ?? 0);
        if (opt.tremolo && d >= 1) { const k = Math.round(d / opt.tremolo); for (let q = 0; q < k; q++) this.add(i, t + q * opt.tremolo, m, opt.tremolo * 1.2, v * (q % 2 ? 0.62 : 0.8) * (0.8 + 0.2 * Math.sin((q / k) * Math.PI)), opt.layer); }
        else this.add(i, t, m, d * (opt.legato ?? 0.95), v, opt.layer);
      }
      t += d;
    }
    return this;
  }
  /** Percorre a harmonia chamando o padrão de cada compasso. */
  each(bars: string[], fn: (c: string, at: number, bar: number, next: string) => void, from = 0) { bars.forEach((c, b) => { const parts = c.split(' '); parts.forEach((p, k) => fn(p, (from + b) * this.beats + (k * this.beats) / parts.length, b, k + 1 < parts.length ? parts[k + 1] : bars[(b + 1) % bars.length].split(' ')[0])); }); return this; }
  /** Um caractere por passo: "x" forte, "o" fraco, "." silêncio. */
  beat(i: Instrument, bars: number, pattern: string, v = 0.6, m = 60, from = 0, layer?: string) { const p = pattern.replace(/\s/g, ''), step = this.beats / p.length; for (let b = 0; b < bars; b++) [...p].forEach((c, k) => { if (c !== '.') this.add(i, (from + b) * this.beats + k * step, m, step, c === 'x' ? v : v * 0.55, layer); }); return this; }
}
