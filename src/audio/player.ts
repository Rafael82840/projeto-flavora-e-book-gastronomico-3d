/** Toca uma trilha em laço, agendando as notas com folga no relógio de áudio. */
import { INSTRUMENTS, hz, sampleFor, type Instrument } from './instruments';
import { track, type TrackId } from './tracks';
import type { Note, Track } from './score';

type Ctx = BaseAudioContext;
const banks = new WeakMap<Ctx, Map<string, AudioBuffer>>();
const SUSTAIN = new Set<Instrument>(['colchao', 'cordas', 'sanfona', 'flauta']);
const ATTACK: Partial<Record<Instrument, number>> = { colchao: 0.5, cordas: 0.45, sanfona: 0.04, flauta: 0.05 }, RELEASE: Partial<Record<Instrument, number>> = { colchao: 0.9, cordas: 0.8, sanfona: 0.07, flauta: 0.12 };
function bank(ctx: Ctx, i: Instrument, midi: number) {
  let m = banks.get(ctx); if (!m) banks.set(ctx, (m = new Map()));
  const s = sampleFor(i, midi); let b = m.get(s.key);
  if (!b) { const { data } = INSTRUMENTS[i](hz(s.root), ctx.sampleRate); b = ctx.createBuffer(1, data.length, ctx.sampleRate); b.copyToChannel(data as Float32Array<ArrayBuffer>, 0); m.set(s.key, b); }
  return { b, rate: s.rate };
}
/** Sala sintética: ruído com decaimento exponencial e agudos que somem primeiro. */
export function room(ctx: Ctx, sec = 2.4): AudioBuffer {
  const n = Math.floor(ctx.sampleRate * sec), b = ctx.createBuffer(2, n, ctx.sampleRate);
  for (let c = 0; c < 2; c++) { const d = b.getChannelData(c); let lp = 0, e = 0, x = 12345 + c * 999; for (let i = 0; i < n; i++) { x = (x * 1103515245 + 12345) & 0x7fffffff; const t = i / n; lp += (x / 0x3fffffff - 1 - lp) * (0.75 - 0.6 * t); d[i] = lp * Math.pow(1 - t, 3.2) * Math.min(1, i / 400); e += d[i] * d[i]; } const k = 1 / Math.sqrt(e); for (let i = 0; i < n; i++) d[i] *= k; }
  return b;
}
export class Player {
  readonly out: GainNode; private t: Track; private strips = new Map<Instrument, AudioNode>(); private layers = new Map<string, { layer: string; gain: GainNode }>(); private next = 0; private origin = 0; private loop = 0; private live = new Set<AudioBufferSourceNode>();
  private beat: number;
  constructor(private ctx: Ctx, readonly id: TrackId, dest: AudioNode, reverb: AudioNode, private once = false) {
    this.t = track(id); this.beat = 60 / this.t.bpm; this.out = ctx.createGain(); this.out.connect(dest); this.out.gain.value = 0; this.wet = ctx.createGain(); this.wet.connect(reverb); this.wet.gain.value = 0;
    for (const [i, m] of Object.entries(this.t.mix) as [Instrument, { g: number; pan?: number; wet?: number }][]) {
      const g = ctx.createGain(), p = ctx.createStereoPanner(), s = ctx.createGain(); g.gain.value = m.g * this.t.gain; p.pan.value = m.pan ?? 0; s.gain.value = m.wet ?? this.t.reverb; g.connect(p); p.connect(this.out); p.connect(s); s.connect(this.wet); this.strips.set(i, g);
    }
  }
  private wet: GainNode;
  fade(to: number, sec: number) { const now = this.ctx.currentTime; for (const g of [this.out.gain, this.wet.gain]) { g.cancelScheduledValues(now); g.setValueAtTime(Math.max(1e-4, g.value), now); g.linearRampToValueAtTime(to, now + sec); } }
  /** Escolhe o solista do carrossel, com troca gradual. */
  solo(layer: string) { for (const l of this.layers.values()) l.gain.gain.setTargetAtTime(l.layer === layer ? 1 : 0, this.ctx.currentTime, 0.45); this.current = layer; }
  private current = '';
  start(at: number) { this.origin = at; this.next = 0; this.loop = 0; }
  /** Agenda tudo que começa antes de `until`. Devolve falso quando a vinheta terminou. */
  schedule(until: number): boolean {
    const { notes, length, swing = 0 } = this.t;
    for (;;) {
      if (this.next >= notes.length) { if (this.once) return false; this.next = 0; this.loop++; }
      const n = notes[this.next], beat = n.t + (swing && Math.abs((n.t % 1) - 0.5) < 0.01 ? swing : 0), at = this.origin + (this.loop * length + beat) * this.beat;
      if (at > until) return true;
      this.play(n, at); this.next++;
    }
  }
  private play(n: Note, at: number) {
    const { ctx } = this, { b, rate } = bank(ctx, n.i, n.m), s = ctx.createBufferSource(), g = ctx.createGain(), hold = SUSTAIN.has(n.i), now = ctx.currentTime, t = Math.max(at + (Math.random() - 0.5) * 0.008, now), d = n.d * this.beat;
    s.buffer = b; s.playbackRate.value = rate;
    let dest: AudioNode = this.strips.get(n.i)!;
    if (n.layer) {
      const key = `${n.layer}/${n.i}`; let l = this.layers.get(key);
      if (!l) { l = { layer: n.layer, gain: ctx.createGain() }; l.gain.gain.value = n.layer === this.current ? 1 : 0; l.gain.connect(dest); this.layers.set(key, l); }
      dest = l.gain;
    }
    g.connect(dest); s.connect(g);
    if (hold) { const a = Math.min(ATTACK[n.i]!, d * 0.5), r = RELEASE[n.i]!; s.loop = true; g.gain.setValueAtTime(1e-4, t); g.gain.linearRampToValueAtTime(n.v, t + a); g.gain.setValueAtTime(n.v, t + Math.max(a, d - r * 0.3)); g.gain.linearRampToValueAtTime(1e-4, t + d + r); s.start(t, Math.random() * 0.5); s.stop(t + d + r + 0.05); }
    else { g.gain.setValueAtTime(n.v, t); const end = t + Math.max(d, 0.12), len = b.duration / rate; if (end + 0.3 < t + len) { g.gain.setValueAtTime(n.v, end); g.gain.exponentialRampToValueAtTime(n.v * 0.002, end + 0.3); s.start(t); s.stop(end + 0.32); } else s.start(t); }
    this.live.add(s); s.onended = () => { this.live.delete(s); g.disconnect(); };
  }
  stop(after = 0) { const kill = () => { for (const s of this.live) try { s.stop(); } catch { /* já parou */ } this.out.disconnect(); this.wet.disconnect(); }; if (after) setTimeout(kill, after * 1000); else kill(); }
}
