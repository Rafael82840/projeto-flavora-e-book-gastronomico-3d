/**
 * Central de áudio: música, efeitos, narração e alarmes em canais separados.
 * Nada toca antes de `unlock()`, chamado apenas dentro de um gesto da pessoa.
 */
import { Player, room } from './player';
import { SFX, type SfxId } from './sfx';
import type { TrackId } from './tracks';

export interface Volumes { music: number; fx: number; voice: number; alarm: number; muted: boolean }
const curve = (v: number) => v * v;

class Audio {
  private ctx: AudioContext | null = null; private music!: GainNode; private duckBus!: GainNode; private fx!: GainNode; private alarmBus!: GainNode; private verb!: ConvolverNode;
  private vol: Volumes = { music: 0.6, fx: 0.7, voice: 0.9, alarm: 1, muted: false };
  private want: TrackId | null = null; private cur: Player | null = null; private soloist = ''; private once: Player | null = null; private tick = 0; private bufs = new Map<SfxId, AudioBuffer>(); private last = new Map<SfxId, number>(); private alarms = new Map<string, { at: number; nodes: AudioBufferSourceNode[] }>(); private hidden = false;
  /** Som permitido pela pessoa (não pelo navegador). */
  enabled = false;
  get state() { return { unlocked: !!this.ctx, running: this.ctx?.state === 'running', track: this.cur?.id ?? null, enabled: this.enabled }; }

  /** Cria e destrava o áudio. Só funciona dentro de um toque, clique ou tecla. */
  async unlock(enable = true): Promise<boolean> {
    this.enabled = enable || this.enabled;
    if (!this.ctx) {
      const C = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext; if (!C) return false;
      const c = (this.ctx = new C({ latencyHint: 'interactive' })), limit = c.createDynamicsCompressor(); limit.threshold.value = -8; limit.ratio.value = 6; limit.attack.value = 0.004; limit.release.value = 0.2; limit.connect(c.destination);
      this.duckBus = c.createGain(); this.duckBus.connect(limit); this.music = c.createGain(); this.music.connect(this.duckBus); this.fx = c.createGain(); this.fx.connect(limit); this.alarmBus = c.createGain(); this.alarmBus.connect(limit);
      this.verb = c.createConvolver(); this.verb.normalize = false; this.verb.buffer = room(c); this.verb.connect(this.music); this.volumes(this.vol);
      document.addEventListener('visibilitychange', () => this.visibility(document.hidden));
    }
    try { if (this.ctx.state !== 'running') await this.ctx.resume(); } catch { return false; }
    this.sync(); return this.ctx.state === 'running';
  }
  volumes(v: Volumes) {
    this.vol = v; if (!this.ctx) return; const t = this.ctx.currentTime, m = v.muted ? 0 : 1;
    this.music.gain.setTargetAtTime(curve(v.music) * m * (this.hidden ? 0 : 1), t, 0.08); this.fx.gain.setTargetAtTime(curve(v.fx) * m, t, 0.05); this.alarmBus.gain.setTargetAtTime(curve(v.alarm) * m, t, 0.05); this.sync();
  }
  /** Troca de trilha com transição cruzada. */
  play(id: TrackId | null) { this.want = id; this.sync(); }
  solo(layer: string) { this.soloist = layer; if (this.cur?.id === 'carrossel') this.cur.solo(layer); }
  private audible() { return this.enabled && !this.vol.muted && this.vol.music > 0; }
  private sync() {
    const c = this.ctx; if (!c) return; const id = this.audible() ? this.want : null;
    if (id !== (this.cur?.id ?? null)) {
      if (this.cur) { this.cur.fade(0, 1.5); this.cur.stop(1.7); this.cur = null; }
      if (id) { const p = new Player(c, id, this.music, this.verb); p.solo(this.soloist); p.start(c.currentTime + 0.15); p.fade(1, 1.8); this.cur = p; }
    }
    if ((this.cur || this.once) && !this.tick) this.tick = window.setInterval(() => this.pump(), 120); this.pump();
  }
  private pump() {
    const c = this.ctx!; if (c.state !== 'running') return; const until = c.currentTime + (this.hidden ? 0 : 0.45);
    if (!this.hidden) this.cur?.schedule(until);
    if (this.once && !this.once.schedule(until)) { const p = this.once; this.once = null; p.stop(6); setTimeout(() => this.duck(false), 3500); }
    if (!this.cur && !this.once) { clearInterval(this.tick); this.tick = 0; }
  }
  /** Vinheta de conclusão por cima da trilha, que abaixa enquanto ela toca. */
  celebrate() { if (!this.ctx || !this.enabled) return; if (!this.audible()) { this.sfx('favoritar'); return; } this.once?.stop(); this.once = new Player(this.ctx, 'final', this.music, this.verb, true); this.once.start(this.ctx.currentTime + 0.05); this.once.fade(1, 0.05); this.cur?.fade(0.18, 0.3); setTimeout(() => this.cur?.fade(1, 2.5), 6500); this.sync(); }
  /** Narração em primeiro plano: a música recua. */
  duck(on: boolean) { if (this.ctx) this.duckBus.gain.setTargetAtTime(on ? 0.2 : 1, this.ctx.currentTime, on ? 0.12 : 0.5); }
  private buffer(id: SfxId) { let b = this.bufs.get(id); if (!b) { const c = this.ctx!, d = SFX[id].make(c.sampleRate); let m = 1e-6; for (const v of d) m = Math.max(m, Math.abs(v)); const n = d.length, f = Math.min(400, n); for (let i = 0; i < n; i++) d[i] *= (0.9 / m) * (i > n - f ? (n - i) / f : 1); b = c.createBuffer(1, n, c.sampleRate); b.copyToChannel(d as Float32Array<ArrayBuffer>, 0); this.bufs.set(id, b); } return b; }
  /** `gap` limita repetições; cada disparo varia levemente em altura e intensidade. */
  sfx(id: SfxId, opt: { v?: number; gap?: number; rate?: number; pan?: number } = {}) {
    const c = this.ctx; if (!c || !this.enabled || this.vol.muted || this.vol.fx === 0 || c.state !== 'running') return;
    const now = c.currentTime; if (now - (this.last.get(id) ?? -9) < (opt.gap ?? 0.04)) return; this.last.set(id, now);
    const s = c.createBufferSource(), g = c.createGain(), p = c.createStereoPanner(); s.buffer = this.buffer(id); s.playbackRate.value = (opt.rate ?? 1) * (0.96 + Math.random() * 0.08); g.gain.value = SFX[id].g * (opt.v ?? 1) * (0.85 + Math.random() * 0.3); p.pan.value = opt.pan ?? 0; s.connect(g); g.connect(p); p.connect(this.fx); s.start(); s.onended = () => p.disconnect();
  }
  /** Agenda o alarme no relógio de áudio: toca na hora certa mesmo com a aba em segundo plano. */
  alarm(id: string, endsAt: number | null) {
    const old = this.alarms.get(id); if (old && old.at === endsAt) return;
    old?.nodes.forEach((n) => { try { n.stop(); } catch { /* já tocou */ } }); this.alarms.delete(id);
    const c = this.ctx; if (!c || endsAt === null || endsAt <= Date.now()) return;
    const b = this.buffer('alarme'), t0 = c.currentTime + (endsAt - Date.now()) / 1000, nodes = Array.from({ length: 8 }, (_, k) => { const s = c.createBufferSource(), g = c.createGain(); s.buffer = b; g.gain.value = SFX.alarme.g * Math.min(1, 0.6 + k * 0.1); s.connect(g); g.connect(this.alarmBus); s.start(t0 + k * 2.6); return s; });
    this.alarms.set(id, { at: endsAt, nodes });
  }
  /** Amostra de alarme para o controle de volume. */
  previewAlarm() { const c = this.ctx; if (!c) return; const s = c.createBufferSource(); s.buffer = this.buffer('alarme'); s.connect(this.alarmBus); s.start(); }
  private visibility(h: boolean) { this.hidden = h; this.volumes(this.vol); const c = this.ctx; if (!c) return; if (!h) { if (c.state !== 'running') void c.resume(); if (this.cur) { const id = this.cur.id; this.cur.stop(0.2); this.cur = null; this.want = this.want ?? id; } this.sync(); } else if (![...this.alarms.values()].some((a) => a.at > Date.now())) void c.suspend(); }
}
export const audio = new Audio();
