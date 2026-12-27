/** Trilha do vídeo de divulgação: a música "Quintal" e os efeitos do próprio livro, renderizados fora do tempo real. Devolve um WAV em base64. */
import { Player, room } from '../../src/audio/player';
import { SFX } from '../../src/audio/sfx';
import { LAYERS, track, type TrackId } from '../../src/audio/tracks';
import { BPM, CENAS, FPS, TOTAL } from './roteiro.js';
const SR = 48000, dur = TOTAL / FPS, fim = dur + 0.6, id = (new URLSearchParams(location.search).get('trilha') ?? 'brasil') as TrackId;
const at = Object.fromEntries(CENAS.map((c: { id: string; ini: number }) => [c.id, c.ini / FPS])), ev: [number, keyof typeof SFX, number, number][] = [];
let s = 11; const rnd = () => (s = (s * 16807) % 2147483647) / 2147483647;
const put = (t: number, k: keyof typeof SFX, v = 1, r = 1) => ev.push([t, k, v, r]);
/** Uma leva de peças que assentam entre `a` e `a + d`. */
const chuva = (t: number, a: number, d: number, n: number, k: keyof typeof SFX, v: number, r = 1) => { for (let i = 0; i < n; i++) put(t + a + (d * (i + rnd() * 0.5)) / n, k, v * (0.7 + 0.5 * rnd()), r * (0.88 + 0.26 * rnd())); };
put(0, 'impacto', 0.55); chuva(at.grega, 0, 1.25, 6, 'pousar', 0.9, 0.95); chuva(0, 1.87, 0.8, 5, 'leve', 0.8); chuva(0, 2.27, 0.7, 4, 'leve', 0.7, 1.2); chuva(0, 2.6, 0.8, 4, 'folha', 0.8); chuva(0, 3.07, 0.7, 5, 'leve', 0.9, 1.35); put(3.87, 'grave', 1); put(4.02, 'granulado', 0.5);
chuva(at.espaguete, 0.02, 0.72, 6, 'leve', 0.8); put(at.espaguete, 'creme', 0.4); put(at.espaguete + 0.9, 'folha', 0.9); put(at.espaguete + 0.95, 'granulado', 0.5);
put(at.bruschetta + 0.05, 'crocante', 0.9); chuva(at.bruschetta, 0.1, 0.9, 7, 'leve', 0.8, 1.1); chuva(at.bruschetta, 0.62, 0.4, 3, 'pousar', 0.7, 1.15); put(at.bruschetta + 1.07, 'folha', 0.9);
chuva(at.caprese, 0, 0.85, 7, 'leve', 0.9, 0.95); put(at.caprese + 0.85, 'folha', 0.9);
put(at.tacos, 'crocante', 1); put(at.tacos + 0.05, 'granulado', 0.6); chuva(at.tacos, 0.35, 0.6, 5, 'leve', 0.7, 1.1); put(at.tacos + 1.05, 'pousar', 0.8);
put(at.pico, 'granulado', 0.6); chuva(at.pico, 0, 0.8, 7, 'leve', 0.8); put(at.pico + 1.05, 'pousar', 0.8);
put(at.celular + 0.18, 'portaAbrir', 1); put(at.celular + 40 / FPS, 'selecionar', 1); put(at.celular + 2.35, 'favoritar', 0.9);
put(at.fim, 'impacto', 0.7); put(at.fim + 1.33, 'nota', 0.8);
for (const c of CENAS.slice(1)) put(c.ini / FPS - 0.22, 'girar', 0.7, 1.25);

const c = new OfflineAudioContext(2, Math.round(SR * fim), SR), v = c.createConvolver(); v.normalize = false; v.buffer = room(c); v.connect(c.destination);
track(id).bpm = BPM; const p = new Player(c, id, c.destination, v); p.solo(LAYERS[0]); p.out.gain.value = 1; p.fade(0.62, 0.001); p.start(0.01); p.schedule(dur + 0.2);
const fx = c.createGain(); fx.gain.value = 1.15; fx.connect(c.destination); const send = c.createGain(); send.gain.value = 0.12; fx.connect(send); send.connect(v);
for (const [t, k, g, r] of ev) { const d = SFX[k].make(SR), b = c.createBuffer(1, d.length, SR); b.copyToChannel(d as Float32Array<ArrayBuffer>, 0); const n = c.createBufferSource(), a = c.createGain(); n.buffer = b; n.playbackRate.value = r; a.gain.value = SFX[k].g * g; n.connect(a); a.connect(fx); n.start(Math.max(0, t)); }
const b = await c.startRendering(), L = b.getChannelData(0), R = b.getChannelData(1), N = L.length, w = new DataView(new ArrayBuffer(44 + N * 4)); let peak = 0; for (let i = 0; i < N; i++) peak = Math.max(peak, Math.abs(L[i]), Math.abs(R[i]));
const str = (o: number, x: string) => [...x].forEach((ch, i) => w.setUint8(o + i, ch.charCodeAt(0))); str(0, 'RIFF'); w.setUint32(4, 36 + N * 4, true); str(8, 'WAVEfmt '); w.setUint32(16, 16, true); w.setUint16(20, 1, true); w.setUint16(22, 2, true); w.setUint32(24, SR, true); w.setUint32(28, SR * 4, true); w.setUint16(32, 4, true); w.setUint16(34, 16, true); str(36, 'data'); w.setUint32(40, N * 4, true);
const k = 0.89 / peak; for (let i = 0; i < N; i++) { const out = Math.min(1, (N - i) / (SR * 0.7)); w.setInt16(44 + i * 4, L[i] * k * out * 32767, true); w.setInt16(46 + i * 4, R[i] * k * out * 32767, true); }
let bin = ''; const u = new Uint8Array(w.buffer); for (let i = 0; i < u.length; i += 32768) bin += String.fromCharCode(...u.subarray(i, i + 32768));
Object.assign(window, { __wav: btoa(bin), __pico: peak });
