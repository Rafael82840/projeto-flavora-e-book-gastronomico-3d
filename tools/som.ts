/** Mede cada trilha e cada efeito com o mesmo tocador do aplicativo, em OfflineAudioContext. */
import { Player, room } from '../src/audio/player';
import { SFX } from '../src/audio/sfx';
import { LAYERS, track, type TrackId } from '../src/audio/tracks';
const SR = 32000, db = (x: number) => +(20 * Math.log10(Math.max(1e-6, x))).toFixed(1);
const ids = (new URLSearchParams(location.search).get('ids') ?? '').split(',').filter(Boolean);
const out: Record<string, unknown> = {};
for (const id of ids) {
  if (id === 'sfx') { for (const [k, s] of Object.entries(SFX)) { const d = s.make(SR); let m = 0, bad = 0; for (const v of d) { m = Math.max(m, Math.abs(v)); if (!Number.isFinite(v)) bad++; } out[k] = { s: +(d.length / SR).toFixed(2), pico: +m.toFixed(2), bad }; } continue; }
  const [t, layer] = id.split(':') as [TrackId, string], sec = Math.min(30, (track(t).length * 60) / track(t).bpm + (t === 'final' ? 3 : 0)), c = new OfflineAudioContext(2, SR * sec, SR), v = c.createConvolver(); v.normalize = false; v.buffer = room(c); v.connect(c.destination);
  const t0 = performance.now(), p = new Player(c, t, c.destination, v, t === 'final'); p.solo(layer ?? LAYERS[0]); p.out.gain.value = 1; p.fade(1, 0.001); p.start(0.02); p.schedule(sec);
  const b = await c.startRendering(), L = b.getChannelData(0), R = b.getChannelData(1); let peak = 0, e = 0, quiet = 0, w = 0, lr = 0, l2 = 0, r2 = 0, clip = 0; const win = SR * 0.4;
  for (let i = 0; i < L.length; i++) { const a = Math.max(Math.abs(L[i]), Math.abs(R[i])); peak = Math.max(peak, a); if (a > 1) clip++; const q = (L[i] ** 2 + R[i] ** 2) / 2; e += q; w += q; lr += L[i] * R[i]; l2 += L[i] ** 2; r2 += R[i] ** 2; if (i % win === win - 1) { if (Math.sqrt(w / win) < 0.004) quiet++; w = 0; } }
  out[id] = { sec: +sec.toFixed(1), pico: db(peak), rms: db(Math.sqrt(e / L.length)), silencio: quiet, clip, corr: +(lr / Math.sqrt(l2 * r2)).toFixed(2), ms: Math.round(performance.now() - t0), notas: track(t).notes.length };
}
(window as unknown as { __done: unknown }).__done = out;
