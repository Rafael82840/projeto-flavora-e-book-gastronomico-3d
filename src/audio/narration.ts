/** Narração em pt-BR com a voz do aparelho. Sem voz disponível, o texto na tela é a alternativa. */
import { audio } from './audio';

export type VoiceState = 'indisponivel' | 'sem-voz' | 'pronta';
class Narration {
  private seq = 0; private subs = new Set<() => void>(); speaking = false; private timer = 0;
  volume = 0.9; rate = 1;
  constructor() { if (this.synth) this.synth.addEventListener?.('voiceschanged', () => this.emit()); }
  private get synth() { return typeof window !== 'undefined' && 'speechSynthesis' in window ? window.speechSynthesis : null; }
  subscribe = (f: () => void) => { this.subs.add(f); return () => { this.subs.delete(f); }; };
  private emit() { this.subs.forEach((f) => f()); }
  private voice() { const v = this.synth?.getVoices() ?? [], pt = v.filter((x) => /^pt/i.test(x.lang)); const br = pt.filter((x) => /BR/i.test(x.lang)); return br.find((x) => /natural|premium|enhanced|google/i.test(x.name)) ?? br[0] ?? pt[0] ?? null; }
  state = (): VoiceState => (!this.synth ? 'indisponivel' : this.voice() ? 'pronta' : 'sem-voz');
  voiceName() { return this.voice()?.name ?? null; }
  isSpeaking = () => this.speaking;
  /** Fala o texto em frases curtas (alguns navegadores cortam falas longas). */
  say(text: string): boolean {
    this.stop(); const s = this.synth, v = this.voice(); if (!s || !v || this.volume === 0) return false;
    const id = ++this.seq, parts = text.match(/[^.!?;:]+[.!?;:]*/g)?.map((p) => p.trim()).filter(Boolean) ?? [text];
    const end = () => { if (id === this.seq) { this.speaking = false; audio.duck(false); clearInterval(this.timer); this.emit(); } };
    parts.forEach((p, i) => { const u = new SpeechSynthesisUtterance(p); u.voice = v; u.lang = v.lang; u.rate = this.rate; u.volume = this.volume; if (i === parts.length - 1) u.onend = end; u.onerror = (e) => { if (e.error !== 'interrupted' && e.error !== 'canceled') end(); }; s.speak(u); });
    this.speaking = true; audio.duck(true); this.emit();
    this.timer = window.setInterval(() => { if (!s.speaking && !s.pending) end(); }, 700);
    return true;
  }
  stop() { this.seq++; clearInterval(this.timer); if (this.synth && (this.synth.speaking || this.synth.pending)) this.synth.cancel(); if (this.speaking) { this.speaking = false; audio.duck(false); this.emit(); } }
}
export const narration = new Narration();
