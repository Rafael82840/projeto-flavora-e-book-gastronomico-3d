/** Som dos vídeos da semana: uma trilha original do livro por vídeo e efeitos presos ao que aparece em cada cena. */
import type { SFX } from '../../src/audio/sfx';
import type { TrackId } from '../../src/audio/tracks';
import { renderizar, type Efeito } from './trilha';
import { BPM, FPS, NAO, PEDE, SIM, VIDEOS } from './series.js';
interface Cena { n: number; ini: number; seq?: string; de?: number; mosaico?: string; tel?: string; fim?: number; posto?: number; voto?: number; gancho?: string[] }
const Q = new URLSearchParams(location.search), V = (VIDEOS as unknown as Record<string, { trilha: TrackId; total: number; cenas: Cena[] }>)[Q.get('video')!], ev: Efeito[] = [];
let s = 11; const rnd = () => (s = (s * 16807) % 2147483647) / 2147483647, put = (t: number, k: keyof typeof SFX, v = 1, r = 1) => ev.push([t, k, v, r]);
const chuva = (t: number, d: number, n: number, k: keyof typeof SFX, v: number, r = 1) => { for (let i = 0; i < n; i++) put(t + (d * (i + rnd() * 0.5)) / n, k, v * (0.7 + 0.5 * rnd()), r * (0.88 + 0.26 * rnd())); };
/** Peças caindo: o que cada prato soa. */
const cai = (t: number, seq: string, curto: boolean) => { const d = curto ? 0.5 : 0.95; if (/tacos|bruschetta|guacamole|quesadilla/.test(seq)) put(t + 0.04, 'crocante', 0.7); if (/tapioca|tamagoyaki|pico/.test(seq)) put(t + 0.05, 'granulado', 0.6); if (/acai|omelete/.test(seq)) put(t + 0.02, 'creme', 0.5); chuva(t, d, curto ? 3 : 7, 'leve', 0.8, 1.05); if (!curto) { put(t + 0.95, 'folha', 0.9); put(t + 1.0, 'pousar', 0.6); } };
put(0, 'impacto', 0.55);
for (const [i, c] of V.cenas.entries()) {
  const t = c.ini / FPS; if (i) put(Math.max(0, t - 0.2), 'girar', c.gancho ? 0.4 : 0.7, c.gancho ? 1.5 : 1.25);
  if (c.fim) { put(t, 'impacto', 0.7); put(t + 1.33, 'nota', 0.8); }
  else if (c.posto) { for (const [, , q] of NAO) if (+q > 0) { put(t + +q / FPS, 'pagina', 0.9); put(t + +q / FPS + 0.2, 'selecionar', 0.6); } put(t + SIM / FPS, 'favoritar', 0.9); }
  else if (c.voto) { put(t + 5 / FPS, 'pagina', 0.9); put(t + 12 / FPS, 'pagina', 0.9, 1.1); put(t + PEDE / FPS, 'girar', 0.6, 1.2); for (let k = 0; k < 3; k++) put(t + (PEDE + 6 + k * 14) / FPS, 'selecionar', 1, 1 + k * 0.12); }
  else if (c.mosaico) chuva(t + 0.05, c.n / FPS - 0.3, c.mosaico === 'mesmo' ? 6 : 9, 'passar', 0.7, c.mosaico === 'mesmo' ? 0.9 : 1.15);
  else if (c.tel) { if (c.tel === 'gel') { put(t + 0.1, 'portaAbrir', 1); put(t + 26 / FPS, 'selecionar', 1); } if (c.tel === 'coz') { put(t + 14 / FPS, 'tocar', 1); put(t + 38 / FPS, 'dente', 0.7); } if (c.tel === 'com') for (const k of [12, 22, 32]) put(t + k / FPS, 'selecionar', 0.9, 1 + k / 200); if (c.tel === 'via') { put(t + 0.05, 'ar', 0.8); chuva(t + 0.3, 1.2, 5, 'dente', 0.5, 1.2); } }
  else if (c.seq === 'grega' && !c.de) { chuva(t, 1.25, 6, 'pousar', 0.9, 0.95); chuva(t + 1.87, 0.8, 5, 'leve', 0.8); chuva(t + 2.27, 0.7, 4, 'leve', 0.7, 1.2); chuva(t + 2.6, 0.8, 4, 'folha', 0.8); chuva(t + 3.07, 0.7, 5, 'leve', 0.9, 1.35); put(t + 3.87, 'grave', 1); }
  else if (c.seq === 'grega') { chuva(t, 1.2, 7, 'leve', 0.9, 1.2); put(t + (93 - c.de!) / FPS, 'grave', 0.9); }
  else if (c.seq) cai(t, c.seq, !!c.gancho && c.n < 20);
}
await renderizar(ev, V.total / FPS, (Q.get('trilha') || V.trilha) as TrackId, BPM);
