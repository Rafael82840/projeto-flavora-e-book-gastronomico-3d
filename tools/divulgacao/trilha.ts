/** Junta a música original e os efeitos do livro, fora do tempo real, e devolve um WAV em base64 em window.__wav. */
import { Player, room } from '../../src/audio/player';
import { SFX } from '../../src/audio/sfx';
import { LAYERS, track, type TrackId } from '../../src/audio/tracks';
export type Efeito = [number, keyof typeof SFX, number, number];
const SR = 48000;
export async function renderizar(ev: Efeito[], dur: number, id: TrackId, bpm: number) {
const fim = dur + 0.6;
const c = new OfflineAudioContext(2, Math.round(SR * fim), SR), v = c.createConvolver(); v.normalize = false; v.buffer = room(c); v.connect(c.destination);
track(id).bpm = bpm; const p = new Player(c, id, c.destination, v); p.solo(LAYERS[0]); p.out.gain.value = 1; p.fade(0.62, 0.001); p.start(0.01); p.schedule(dur + 0.2);
const fx = c.createGain(); fx.gain.value = 1.15; fx.connect(c.destination); const send = c.createGain(); send.gain.value = 0.12; fx.connect(send); send.connect(v);
for (const [t, k, g, r] of ev) { const d = SFX[k].make(SR), b = c.createBuffer(1, d.length, SR); b.copyToChannel(d as Float32Array<ArrayBuffer>, 0); const n = c.createBufferSource(), a = c.createGain(); n.buffer = b; n.playbackRate.value = r; a.gain.value = SFX[k].g * g; n.connect(a); a.connect(fx); n.start(Math.max(0, t)); }
const b = await c.startRendering(), L = b.getChannelData(0), R = b.getChannelData(1), N = L.length, w = new DataView(new ArrayBuffer(44 + N * 4)); let peak = 0; for (let i = 0; i < N; i++) peak = Math.max(peak, Math.abs(L[i]), Math.abs(R[i]));
const str = (o: number, x: string) => [...x].forEach((ch, i) => w.setUint8(o + i, ch.charCodeAt(0))); str(0, 'RIFF'); w.setUint32(4, 36 + N * 4, true); str(8, 'WAVEfmt '); w.setUint32(16, 16, true); w.setUint16(20, 1, true); w.setUint16(22, 2, true); w.setUint32(24, SR, true); w.setUint32(28, SR * 4, true); w.setUint16(32, 4, true); w.setUint16(34, 16, true); str(36, 'data'); w.setUint32(40, N * 4, true);
const k = 0.89 / peak; for (let i = 0; i < N; i++) { const out = Math.min(1, (N - i) / (SR * 0.7)); w.setInt16(44 + i * 4, L[i] * k * out * 32767, true); w.setInt16(46 + i * 4, R[i] * k * out * 32767, true); }
let bin = ''; const u = new Uint8Array(w.buffer); for (let i = 0; i < u.length; i += 32768) bin += String.fromCharCode(...u.subarray(i, i + 32768));
Object.assign(window, { __wav: btoa(bin), __pico: peak });
}
