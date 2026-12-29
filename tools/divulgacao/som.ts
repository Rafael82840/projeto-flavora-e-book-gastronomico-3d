/** Trilha do vídeo de divulgação: a música "Quintal" e os efeitos do próprio livro, renderizados fora do tempo real. Devolve um WAV em base64. */
import type { SFX } from '../../src/audio/sfx';
import type { TrackId } from '../../src/audio/tracks';
import { renderizar, type Efeito } from './trilha';
import { BPM, CENAS, FPS, TOTAL } from './roteiro.js';
const dur = TOTAL / FPS, id = (new URLSearchParams(location.search).get('trilha') ?? 'brasil') as TrackId;
const at = Object.fromEntries(CENAS.map((c: { id: string; ini: number }) => [c.id, c.ini / FPS])), ev: Efeito[] = [];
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

await renderizar(ev, dur, id, BPM);
