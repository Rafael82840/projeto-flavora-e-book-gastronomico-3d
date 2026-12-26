/** Trilhas originais da FLAVORA. Melodia, harmonia e arranjo escritos para este projeto. */
import { bassOf, Score, voicing, type Track } from './score';
import type { Instrument } from './instruments';

const build = (t: Omit<Track, 'notes' | 'length'> & { bars: number; write: (s: Score) => void }): Track => { const s = new Score(t.beats); t.write(s); const length = t.bars * t.beats; const { bars: _b, write: _w, ...rest } = t; return { ...rest, notes: s.notes.filter((n) => n.t < length).sort((a, b) => a.t - b.t), length }; };
const arp = (s: Score, i: Instrument, c: string, at: number, center: number, steps: number[], step: number, v: number, dur = 1.6, layer?: string) => { const n = voicing(c, center, 4); steps.forEach((k, q) => { if (k >= 0) s.add(i, at + q * step, n[k % n.length] + 12 * Math.floor(k / n.length), dur, v * (q ? 0.8 : 1), layer); }); };
const pad = (s: Score, i: Instrument, c: string, at: number, center: number, d: number, v: number, n = 4) => voicing(c, center, n).forEach((m) => s.add(i, at, m, d, v));

const inicio = () => build({
  id: 'inicio', name: 'Mesa posta', about: 'Bossa suave com violão, baixo, vassourinha e piano elétrico.', bpm: 128, beats: 4, bars: 32, reverb: 0.24, gain: 0.8,
  mix: { violao: { g: 0.55, pan: -0.22 }, baixo: { g: 0.62 }, rhodes: { g: 0.36, pan: 0.2, wet: 0.4 }, flauta: { g: 0.2, pan: 0.08, wet: 0.5 }, vassoura: { g: 0.12, pan: 0.3 }, ganza: { g: 0.07, pan: -0.35 }, aro: { g: 0.12, pan: 0.15 } },
  write: (s) => {
    const A = ['Dmaj9', 'Gmaj7', 'F#m7', 'B7b9', 'Em9', 'A13', 'F#m7 B7b9', 'Em9 A13'], B = ['Gmaj9', 'Gm6', 'F#m7', 'Bm9', 'E9', 'E9', 'Em9', 'A13'], bars = [...A, ...B, ...A, 'Gmaj9', 'Gm6', 'F#m7', 'B7b9', 'Em9', 'A13', 'Dmaj9', 'Em9 A13'];
    const clave = [[0, 1.5, 3], [1, 2.5]];
    s.each(bars, (c, at, b, next) => {
      const half = bars[b].includes(' '), n = voicing(c, 59, 4);
      for (const h of clave[b % 2]) if (!half || h < 2) n.forEach((m, k) => s.add('violao', at + h + k * 0.012, m, 0.9, 0.5));
      const r = bassOf(c), f = r + 7 > 50 ? r - 5 : r + 7;
      if (half) { s.add('baixo', at, r, 1.4, 0.75); s.add('baixo', at + 1.5, bassOf(next), 0.5, 0.5); } else { s.add('baixo', at, r, 1.4, 0.8); s.add('baixo', at + 1.5, f, 0.45, 0.5); s.add('baixo', at + 2, f, 1.4, 0.7); s.add('baixo', at + 3.5, bassOf(next), 0.45, 0.5); }
    });
    s.beat('vassoura', 32, '.x.x', 0.7).beat('ganza', 32, 'xoxoxoxo', 0.6).beat('aro', 32, 'x..x..x...x..x..'.slice(0, 8), 0.5);
    s.tune('rhodes', 0, 'r:1 F#5:.5 E5 D5:1 A4 | B4:2.5 D5:.5 F#5:1 | E5:1.5 C#5:.5 A4:2 | r:1 C5:.5 D#5 F#5:1 A5 | G5:2.5 F#5:.5 E5:1 | F#5:1.5 E5:.5 C#5:2 | E5:1 C#5:.5 A4:.5 D#5:1 F#5 | G5:1 E5 C#5:2', 0.62);
    s.tune('flauta', 32, 'r:.5 B5:.5 A5:1 F#5:2 | G5:1.5 E5:.5 D5:2 | C#5:1 E5 A5:1.5 G5:.5 | F#5:3 r:1 | G#5:1.5 F#5:.5 E5:1 D5 | B4:3 r:1 | r:1 G5 F#5:.5 E5 D5:1 | C#5:2 E5:1 A5', 0.6, { legato: 1 });
    s.tune('rhodes', 64, 'F#5:1.5 E5:.5 A5:2 | r:1 G5:.5 F#5 D5:2 | E5:.5 F#5 E5:1 C#5 A4 | D#5:2 C5:1 A4 | B4:1 D5 G5:1.5 F#5:.5 | E5:1 C#5 F#5:2 | A5:1 E5 F#5:.5 D#5 C5:1 | B4:1 D5 E5:2', 0.62);
    s.tune('flauta', 96, 'D5:1 F#5 B5:2 | Bb5:1.5 A5:.5 G5:2 | A5:2 E5:1 C#5 | D#5:1.5 F#5:.5 A5:2 | G5:1 F#5:.5 E5 D5:2 | C#5:1 E5 F#5:2 | A5:4 | r:4', 0.55, { legato: 1 });
  },
});
const geladeira = () => build({
  id: 'geladeira', name: 'Luz fria', about: 'Ambiente delicado com celesta, harpa e colchão harmônico.', bpm: 70, beats: 4, bars: 16, reverb: 0.5, gain: 1.0,
  mix: { colchao: { g: 0.16, wet: 0.6 }, celesta: { g: 0.3, pan: 0.2, wet: 0.7 }, harpa: { g: 0.34, pan: -0.25, wet: 0.5 }, sino: { g: 0.1, pan: 0.35, wet: 0.8 } },
  write: (s) => {
    const bars = ['Cmaj9', 'Am9', 'Fmaj9', 'Gsus', 'Em7', 'Am9', 'Fmaj9', 'G6', 'Cmaj9', 'Em7', 'Fmaj9', 'Fm6', 'Cmaj9', 'Am9', 'Dm9', 'Gsus'];
    s.each(bars, (c, at, b) => { pad(s, 'colchao', c, at, 58, 4.1, 0.6); s.add('harpa', at, bassOf(c, 40), 3, 0.55); arp(s, 'harpa', c, at, 64, b % 2 ? [-1, 0, 2, 4, 3] : [-1, 1, 3, 5, 4, 2], 0.5, 0.42, 2.4); if (b % 4 === 3) s.add('sino', at + 2, voicing(c, 84, 3)[1], 3, 0.4); });
    s.tune('celesta', 0, 'r:1 G5 E5:.5 D5 B5:1 | A5:2 r:1 E5 | C6:1.5 A5:.5 G5:2 | D6:1 C6 G5:2 | r:1 B5 G5:.5 E5 D5:1 | C5:2 E5:1 G5 | A5:3 r:1 | B5:1 A5 E5:2 | r:2 E6:1 D6 | B5:2 G5 | A5:1 C6 E6:2 | D6:1 C6 G#5:2 | G5:3 r:1 | r:1 E5 A5:1 C6 | F5:1 A5 D6:2 | C6:1 G5 D5:2', 0.55);
  },
});
/** Uma harmonia comum e cinco solistas: cada ambiente do carrossel ouve o seu. */
export const LAYERS = ['morango', 'massas', 'japao', 'tropical', 'chocolate'] as const;
const carrossel = () => build({
  id: 'carrossel', name: 'Roda de sabores', about: 'Groove leve; o instrumento solista muda conforme o prato em destaque.', bpm: 106, beats: 4, bars: 16, reverb: 0.22, gain: 0.78, swing: 0.06,
  mix: { bumbo: { g: 0.5 }, chimbal: { g: 0.09, pan: 0.25 }, aro: { g: 0.14, pan: -0.2 }, ganza: { g: 0.07, pan: -0.3 }, baixo: { g: 0.62 }, rhodes: { g: 0.3, pan: 0.15 }, celesta: { g: 0.3, pan: -0.1, wet: 0.5 }, bandolim: { g: 0.26, pan: -0.15 }, koto: { g: 0.42, pan: -0.1, wet: 0.45 }, marimba: { g: 0.42, pan: -0.15 }, cordas: { g: 0.08, wet: 0.5 } },
  write: (s) => {
    const four = ['Am9', 'D9', 'Fmaj9', 'Em7'], bars = [...four, ...four, 'Fmaj9', 'G6', 'Am9', 'Am9', 'Dm9', 'Em7', 'Fmaj9', 'Gsus'];
    s.each(bars, (c, at) => { const r = bassOf(c, 40); for (const [t, k, d] of [[0, 0, 0.9], [1.5, 0, 0.4], [2.5, 7, 0.4], [3, 12, 0.5]] as const) s.add('baixo', at + t, r + k, d, 0.7); for (const t of [0.5, 2, 3.5]) voicing(c, 62, 4).forEach((m) => s.add('rhodes', at + t, m, t === 2 ? 0.9 : 0.3, 0.42)); });
    s.beat('bumbo', 16, 'x..o..x.', 0.7).beat('aro', 16, '..x...x.', 0.6).beat('chimbal', 16, 'oxoxoxox', 0.6).beat('ganza', 16, 'xooxxoox', 0.5);
    const line = 'E5:.75 G5 A5:.5 C6:1 B5 | A5:.75 F#5 E5:.5 D5:2 | r:.5 C5 E5 G5 A5:1 G5 | B5:1.5 G5:.5 E5:2 | E5:.5 E5 G5 A5 C6:1 E6 | D6:1.5 C6:.5 A5:2 | G5:.75 E5 C5:.5 D5:1 E5 | D5:1 B4 E5:2 | A5:1 C6 E6:1.5 D6:.5 | B5:1 D6 G5:2 | C6:.5 B5 A5:1 E5:2 | r:2 G5:1 E5 | F5:1 A5 D6:1.5 C6:.5 | B5:1 G5 E5:2 | A5:.5 C6 E6:1 C6 A5 | G5:1 A5 D5:2';
    s.tune('celesta', 0, line, 0.5, { layer: 'morango' }).tune('bandolim', 0, line, 0.6, { layer: 'massas', tremolo: 0.25 }).tune('marimba', 0, line, 0.7, { layer: 'tropical' });
    // Versão pentatônica para o ambiente japonês e versão grave para o chocolate.
    s.tune('koto', 0, 'E5:.5 A5 B5 C6 E6:2 | r:1 A5 F#5:.5 E5 D5:1 | C5:.5 E5 A5:1 B5 A5 | E5:2 B4 | A4:.5 C5 E5 A5 B5:2 | A5:1 E5 D5:2 | C6:.5 B5 A5 E5 C5:2 | B4:2 E5 | r:1 C6 B5 A5 | B5:2 G5:1 D5 | E5:.5 A5 C6:1 B5:2 | A5:3 r:1 | D5:.5 F5 A5:1 C6 A5 | B5:2 E5 | C5:.5 E5 A5 C6 B5:1 A5 | G5:2 D5', 0.7, { layer: 'japao' });
    s.each(bars, (c, at) => arp(s, 'rhodes', c, at, 74, [0, -1, 2, 1, -1, 3, 2, -1], 0.5, 0.34, 1.4, 'chocolate')).each(bars, (c, at) => voicing(c, 60, 3).forEach((m) => s.add('cordas', at, m, 4, 0.5, 'chocolate')));
  },
});
const cozinha = () => build({
  id: 'cozinha', name: 'Fogo baixo', about: 'Violão dedilhado e baixo macio, discreto para acompanhar o preparo.', bpm: 82, beats: 4, bars: 16, reverb: 0.26, gain: 1.2,
  mix: { violao: { g: 0.5, pan: -0.15 }, baixo: { g: 0.42 }, rhodes: { g: 0.22, pan: 0.25, wet: 0.45 }, ganza: { g: 0.04, pan: 0.3 } },
  write: (s) => {
    const bars = ['Gadd9', 'Em7', 'Cmaj9', 'Dsus', 'Gadd9', 'Bm7', 'Cmaj9', 'D', 'Em7', 'Cmaj9', 'Gadd9', 'Dsus', 'Am7', 'Cmaj9', 'Gadd9', 'Dsus'];
    s.each(bars, (c, at, b) => { s.add('baixo', at, bassOf(c), 3, 0.6); arp(s, 'violao', c, at, 62, b % 2 ? [0, 2, 1, 3, 2, 1, 3, 1] : [0, 1, 2, 3, 2, 3, 1, 2], 0.5, 0.5, 1.8); });
    s.beat('ganza', 16, 'o.x.o.x.', 0.5);
    s.tune('rhodes', 16, 'D5:2 B4:1 A4 | F#5:3 r:1 | E5:1 D5 B4:2 | A4:3 r:1 | r:1 B4 D5 G5 | E5:3 r:1 | D5:2 A4 | G4:3 r:1 | C5:1 E5 G5:2 | E5:2 D5:1 B4 | D5:4 | r:4', 0.42);
  },
});
const viagem = () => build({
  id: 'viagem', name: 'Rota do sal', about: 'Cordas amplas, harpa e tambores graves para explorar o globo.', bpm: 78, beats: 4, bars: 16, reverb: 0.46, gain: 0.95,
  mix: { cordas: { g: 0.15, wet: 0.6 }, harpa: { g: 0.36, pan: -0.25, wet: 0.4 }, marimba: { g: 0.2, pan: 0.3, wet: 0.4 }, taiko: { g: 0.5, wet: 0.5 }, flauta: { g: 0.2, pan: 0.1, wet: 0.7 }, sino: { g: 0.09, wet: 0.8 }, baixo: { g: 0.4 } },
  write: (s) => {
    const bars = ['Dm', 'Bb', 'F', 'C', 'Dm', 'Bb', 'Gm', 'A', 'Bb', 'C', 'F', 'Dm', 'Gm', 'Bb', 'Asus', 'A'];
    s.each(bars, (c, at, b) => { pad(s, 'cordas', c, at, 58, 4.15, 0.6, 3); s.add('cordas', at, bassOf(c, 41), 4.15, 0.55).add('baixo', at, bassOf(c, 34), 3.6, 0.6); arp(s, 'harpa', c, at, 64, [0, 1, 2, 4, 3, 2, 4, 1], 0.5, 0.42, 1.8); if (b >= 8) arp(s, 'marimba', c, at, 70, [0, 2, 1, 2, 0, 2, 1, 2, 0, 2, 1, 2, 0, 2, 1, 2], 0.25, 0.34, 0.4); });
    s.beat('taiko', 8, 'x.......', 0.45).beat('taiko', 8, 'x..o..x.', 0.55, 60, 8); s.add('sino', 0, 86, 4, 0.5).add('sino', 32, 89, 4, 0.5);
    s.tune('flauta', 8, 'A5:2 G5:1 F5 | E5:3 r:1 | D5:1 F5 A5:2 | Bb5:2 A5:1 F5 | G5:3 r:1 | E5:2 C#5 | F5:1.5 G5:.5 A5:2 | G5:1.5 A5:.5 C6:2 | C6:2 A5 | F5:3 r:1 | D5:1 G5 Bb5:2 | A5:1 G5 F5:2 | E5:4 | C#5:3 r:1', 0.6, { legato: 1 });
  },
});
const brasil = () => build({
  id: 'brasil', name: 'Quintal', about: 'Inspirada no choro e no samba: cavaquinho, violão de baixarias e pandeiro.', bpm: 88, beats: 2, bars: 32, reverb: 0.16, gain: 0.76,
  mix: { cavaco: { g: 0.27, pan: -0.28 }, violao: { g: 0.5, pan: 0.2 }, flauta: { g: 0.27, wet: 0.35 }, surdo: { g: 0.42 }, platinela: { g: 0.06, pan: 0.32 }, tambor: { g: 0.2, pan: 0.32 } },
  write: (s) => {
    const A = ['G6', 'G6', 'E7', 'E7', 'Am7', 'Am7', 'D7', 'D7'], B = ['G7', 'G7', 'C6', 'Cm6', 'G6', 'E7', 'Am7 D7', 'G6'], bars = [...A, ...B, ...A, ...B];
    s.each(bars, (c, at, b, next) => { const half = bars[b].includes(' '); for (const t of half ? [0.25, 0.75] : [0.25, 0.75, 1, 1.5]) voicing(c, 71, 4).forEach((m, k) => s.add('cavaco', at + t + k * 0.008, m, 0.22, 0.5)); const r = bassOf(c, 40), n = bassOf(next, 40); s.add('violao', at, r, 0.7, 0.8); if (!half) { s.add('violao', at + 1, r + 7 > 52 ? r - 5 : r + 7, 0.4, 0.7); s.add('violao', at + 1.5, n + (b % 2 ? 2 : -2), 0.25, 0.5); s.add('violao', at + 1.75, n + (b % 2 ? 1 : -1), 0.25, 0.5); } });
    s.beat('surdo', 32, 'o...x...', 0.8).beat('platinela', 32, 'xooxxoox', 0.6).beat('tambor', 32, 'x..o.ox.', 0.5);
    const a = 'r:.25 B5 D6 B5 A5 G5 E5 D5 | G5:.5 B5:.25 G5 D5:1 | r:.25 G#5 B5 D6 E6 D6 B5 G#5 | E5:1.5 r:.5 | r:.25 C6 B5 C6 E6 C6 A5 E5 | G5:.5 E5 C5:1 | r:.25 A5 F#5 D5 C6 A5 F#5 D5 | B4:.25 C5 C#5 D5 F#5:1', b = 'G5:.25 F5 D5 B4 D5:.5 F5 | B5:1 G5 | E5:.25 G5 C6 E6 D6:.5 C6 | Eb6:.5 C6 A5 G5 | B5:.25 D6 B5 G5 D5:1 | G#5:.5 B5 E6:1 | C6:.25 B5 A5 E5 F#5 A5 C6 F#5 | G5:1.5 r:.5';
    s.tune('flauta', 0, a, 0.62).tune('flauta', 16, b, 0.62).tune('flauta', 32, a, 0.6).tune('flauta', 48, b, 0.62);
  },
});
const italia = () => build({
  id: 'italia', name: 'Terrazza', about: 'Inspirada nas serenatas do sul da Itália: bandolim em trêmulo e compasso 6/8.', bpm: 176, beats: 6, bars: 16, reverb: 0.24, gain: 1.2,
  mix: { bandolim: { g: 0.32, pan: 0.12, wet: 0.35 }, violao: { g: 0.42, pan: -0.25 }, baixo: { g: 0.5 }, sanfona: { g: 0.05, pan: 0.3, wet: 0.4 }, platinela: { g: 0.04, pan: 0.3 } },
  write: (s) => {
    const bars = ['Am', 'Am', 'Dm', 'Am', 'E7', 'E7', 'Am', 'E7', 'F', 'C', 'Dm', 'Am', 'Dm', 'Am', 'E7', 'Am'];
    s.each(bars, (c, at) => { const r = bassOf(c); s.add('baixo', at, r, 2, 0.7).add('baixo', at + 3, r + 7 > 52 ? r - 5 : r + 7, 2, 0.6); for (const t of [1, 2, 4, 5]) voicing(c, 60, 3).forEach((m, k) => s.add('violao', at + t + k * 0.015, m, 0.8, 0.42)); voicing(c, 62, 3).forEach((m) => s.add('sanfona', at, m, 5.8, 0.4)); });
    s.beat('platinela', 16, 'x.ox.o', 0.5);
    s.tune('bandolim', 0, 'E5:3 A5:2 B5:1 | C6:5 B5:1 | A5:2 F5:1 D5:3 | E5:6 | G#5:3 B5:2 G#5:1 | E5:2 F5:1 D5:3 | C5:2 E5:1 A5:3 | G#5:2 B5:1 E6:3 | C6:3 A5:2 F5:1 | G5:3 E5:3 | F5:2 A5:1 D6:3 | C6:2 B5:1 A5:3 | D6:3 F6:2 D6:1 | C6:3 A5:3 | B5:2 G#5:1 E5:2 G#5:1 | A5:5 r:1', 0.72, { tremolo: 0.5 });
  },
});
const mexico = () => build({
  id: 'mexico', name: 'Patio de papel', about: 'Inspirada no son e no huapango: marimba, violão rasgueado e troca entre 3/4 e 6/8.', bpm: 200, beats: 6, bars: 16, reverb: 0.18, gain: 0.68,
  mix: { marimba: { g: 0.5, pan: 0.15 }, violao: { g: 0.44, pan: -0.25 }, baixo: { g: 0.55 }, ganza: { g: 0.06, pan: 0.35 }, palma: { g: 0.09, pan: -0.3 }, tambor: { g: 0.2 } },
  write: (s) => {
    const bars = ['D', 'D', 'A7', 'A7', 'A7', 'A7', 'D', 'D', 'G', 'G', 'D', 'D', 'A7', 'A7', 'D', 'D'];
    s.each(bars, (c, at, b) => { const r = bassOf(c); if (b % 2) { for (const t of [0, 2, 4]) s.add('baixo', at + t, t === 2 ? r + 7 : r, 1.6, 0.7); } else { s.add('baixo', at, r, 2.4, 0.75).add('baixo', at + 3, r + 7 > 52 ? r - 5 : r + 7, 2.4, 0.65); } for (const [t, v] of [[0, 0.3], [1, 0.42], [2, 0.5], [3, 0.3], [4, 0.42], [5, 0.5]]) voicing(c, 62, 4).forEach((m, k) => s.add('violao', at + t + k * 0.02, m, 0.45, v)); });
    s.beat('ganza', 16, 'xoxoxo', 0.6).beat('tambor', 16, 'x..x.o', 0.5).beat('palma', 16, '..x..x', 0.5);
    s.tune('marimba', 0, 'F#5+D5:1 A5+F#5 D6+A5:2 A5+F#5 | F#5+D5:1 G5+E5 F#5+D5 D5+A4:3 | E5+C#5:1 G5+E5 A5+G5:2 G5+E5 | E5+C#5:3 r:3 | C#5+A4:1 E5+C#5 G5+E5:2 B5+G5 | A5+E5:1 G5+E5 E5+C#5 C#5+A4:3 | D5+A4:1 F#5+D5 A5+F#5 F#5+D5 A5+F#5 D6+A5 | D6+F#5:3 r:3 | B5+G5:2 D6+B5 G5+D5 | B5+G5:1 A5+F#5 G5+E5 D5+B4:3 | A5+F#5:2 D6+A5 F#5+D5 | A5+F#5:1 G5+E5 F#5+D5 D5+A4:3 | E5+C#5:1 G5+E5 A5+E5 C#6+A5:3 | B5+G5:1 A5+E5 G5+E5 E5+C#5:3 | F#5+D5:1 A5+F#5 D6+A5:2 F#6+D6 | D6+F#5:3 r:3', 0.68);
  },
});
const japao = () => build({
  id: 'japao', name: 'Jardim de pedra', about: 'Inspirada na música para koto: escala in-sen, silêncio e sopro.', bpm: 62, beats: 4, bars: 16, reverb: 0.5, gain: 1.55,
  mix: { koto: { g: 0.55, pan: -0.12, wet: 0.45 }, flauta: { g: 0.2, pan: 0.2, wet: 0.75 }, taiko: { g: 0.28, wet: 0.6 }, colchao: { g: 0.07, wet: 0.7 }, sino: { g: 0.06, pan: 0.3, wet: 0.8 } },
  write: (s) => {
    for (let b = 0; b < 16; b++) { s.add('colchao', b * 4, 50, 4.2, 0.5).add('colchao', b * 4, 57, 4.2, 0.45); if (b % 4 === 0) s.add('taiko', b * 4, 60, 2, 0.55); if (b % 8 === 7) s.add('sino', b * 4 + 2, 86, 4, 0.5); }
    // In-sen em Ré: Ré, Mi bemol, Sol, Lá, Dó.
    s.tune('koto', 0, 'D4:1 A4 D5:.5 Eb5 D5:1 | C5:1 A4 G4:2 | G4:.5 A4 C5 D5 Eb5:1 D5 | A4:3 r:1 | D5:1 G5 A5:.5 G5 Eb5 D5 | C5:1.5 D5:.5 A4:2 | G4:.5 Eb4 D4:1 G4 A4 | D4:3 r:1 | D5+D4:2 r:1 A5 | G5:.5 Eb5 D5:1 C5 A4 | C5:.25 D5 Eb5 G5 A5:2 r:1 | G5:1 Eb5 D5:2 | D6:1 C6:.5 A5 G5:2 | A5:.5 G5 Eb5:1 D5:2 | C5:.5 A4 G4 Eb4 D4:2 | A3+D4:4', 0.78);
    s.tune('flauta', 32, 'A4:3 G4:1 | A4:2 C5 | D5:4 | r:4 | G5:2.5 Eb5:.5 D5:1 | C5:2 A4 | G4:1 A4 D5:2 | D5:4', 0.5, { legato: 1.02 });
  },
});
const grecia = () => build({
  id: 'grecia', name: 'Ilha branca', about: 'Inspirada no kalamatianós: bouzouki e compasso 7/8 dividido em 3+2+2.', bpm: 224, beats: 7, bars: 16, reverb: 0.2, gain: 1.0,
  mix: { bouzouki: { g: 0.36, pan: 0.1, wet: 0.3 }, violao: { g: 0.4, pan: -0.25 }, baixo: { g: 0.5 }, tambor: { g: 0.26, pan: 0.1 }, platinela: { g: 0.045, pan: 0.3 } },
  write: (s) => {
    const bars = ['Dm', 'Dm', 'C', 'Dm', 'Gm', 'Dm', 'A7', 'Dm', 'F', 'C', 'Bb', 'A7', 'Gm', 'Dm', 'A7', 'Dm'];
    s.each(bars, (c, at) => { const r = bassOf(c); s.add('baixo', at, r, 2.6, 0.75).add('baixo', at + 3, r + 7 > 52 ? r - 5 : r + 7, 1.6, 0.6).add('baixo', at + 5, r, 1.6, 0.6); for (const t of [2, 4, 6]) voicing(c, 62, 4).forEach((m, k) => s.add('violao', at + t + k * 0.02, m, 0.7, 0.45)); });
    s.beat('tambor', 16, 'x.ox.x.', 0.65).beat('platinela', 16, 'xooxoxo', 0.5);
    s.tune('bouzouki', 0, 'A5:3 F5:2 G5 | A5:1 G5 F5 E5:2 D5 | E5:3 G5:2 E5 | F5:1 E5 D5 D5:4 | Bb5:3 A5:2 G5 | A5:1 Bb5 A5 F5:2 D5 | C#5:1 E5 G5 Bb5:2 A5 | D5:5 r:2 | C6:3 A5:2 F5 | G5:1 A5 G5 E5:2 C5 | D5:1 F5 Bb5 A5:2 F5 | E5:3 C#5:2 A4 | G5:1 A5 Bb5 D6:2 Bb5 | A5:3 F5:2 D5 | E5:1 F5 E5 C#5:2 E5 | D5:5 r:2', 0.72);
  },
});
const franca = () => build({
  id: 'franca', name: 'Rua molhada', about: 'Inspirada na valsa musette: sanfona, violão e contrabaixo.', bpm: 164, beats: 3, bars: 32, reverb: 0.26, gain: 1.0,
  mix: { sanfona: { g: 0.19, pan: 0.08, wet: 0.35 }, violao: { g: 0.42, pan: -0.25 }, baixo: { g: 0.55 }, vassoura: { g: 0.07, pan: 0.25 }, celesta: { g: 0.12, pan: 0.3, wet: 0.5 } },
  write: (s) => {
    const bars = ['Dm', 'Dm', 'Gm', 'Gm', 'A7', 'A7', 'Dm', 'A7', 'Dm', 'D7', 'Gm', 'Gm', 'Dm', 'A7', 'Dm', 'Dm', 'F', 'F', 'C7', 'C7', 'C7', 'C7', 'F', 'A7', 'Dm', 'D7', 'Gm', 'Gm', 'Dm', 'A7', 'Dm', 'A7'];
    s.each(bars, (c, at, b) => { const r = bassOf(c); s.add('baixo', at, b % 2 ? (r + 7 > 52 ? r - 5 : r + 7) : r, 1.3, 0.75); for (const t of [1, 2]) voicing(c, 62, 4).forEach((m, k) => s.add('violao', at + t + k * 0.012, m, 0.55, 0.45)); });
    s.beat('vassoura', 32, '.xx', 0.5);
    s.tune('sanfona', 0, 'A5:1 G#5:.5 A5 F5:1 | D5:2 F5:1 | Bb5:1 A5:.5 Bb5 G5:1 | D5:3 | C#5:.5 D5 E5 G5 Bb5 A5 | G5:2 E5:1 | F5:1 E5 D5 | C#5:2 E5:1 | A5:1 G#5:.5 A5 D6:1 | C6:2 A5:1 | Bb5:.5 A5 G5 Bb5 D6 Bb5 | G5:3 | A5:1 F5 D5 | C#5:.5 E5 G5 E5 C#5:1 | D5:3 | r:3 | C6:2 A5:1 | F5:1 A5 C6 | Bb5:2 G5:1 | E5:1 G5 Bb5 | G5:.5 A5 Bb5 C6 D6 C6 | Bb5:1 G5 E5 | F5:2 A5:1 | G5:1 E5 C#5 | D5:1 F5 A5 | D6:.5 C6 A5 F#5 C6:1 | Bb5:2 A5:1 | G5:3 | F5:.5 A5 D6 A5 F5:1 | E5:.5 G5 C#6 G5 E5:1 | D5:3 | r:3', 0.66, { legato: 0.92 });
    s.tune('celesta', 45, 'A5:.5 D6 F6 A6:1.5', 0.4);
  },
});
/** Vinheta curta que toca uma vez quando a receita termina. */
const final = () => build({
  id: 'final', name: 'Bom apetite', about: 'Pequena celebração ao concluir uma receita.', bpm: 116, beats: 4, bars: 4, reverb: 0.4, gain: 1.0,
  mix: { violao: { g: 0.5, pan: -0.2 }, celesta: { g: 0.34, pan: 0.2, wet: 0.5 }, sino: { g: 0.13, wet: 0.7 }, baixo: { g: 0.55 }, cordas: { g: 0.1, wet: 0.5 }, palma: { g: 0.1 }, platinela: { g: 0.06 } },
  write: (s) => {
    s.each(['Gmaj9', 'A13', 'D69', 'D69'], (c, at, b) => { if (b < 3) { s.add('baixo', at, bassOf(c), b === 2 ? 5 : 3, 0.8); voicing(c, 62, 4).forEach((m, k) => s.add('violao', at + k * 0.05, m, 3, 0.6)); pad(s, 'cordas', c, at, 62, b === 2 ? 6 : 4, 0.6); } });
    s.tune('celesta', 0, 'B4:.5 D5 F#5 A5 B5 A5 F#5 D5 | C#5 E5 G5 B5 C#6 E6 F#6 G6 | A6:3', 0.62); s.add('sino', 8, 86, 4, 0.7).add('sino', 8.5, 90, 4, 0.5).beat('platinela', 2, 'o.x.o.xx', 0.5).add('palma', 8, 60, 0.3, 0.6);
  },
});

const MAKE = { inicio, geladeira, carrossel, cozinha, viagem, brasil, italia, mexico, japao, grecia, franca, final };
export type TrackId = keyof typeof MAKE;
export const TRACK_IDS = Object.keys(MAKE) as TrackId[];
const cache = new Map<TrackId, Track>();
export function track(id: TrackId): Track { let t = cache.get(id); if (!t) { t = MAKE[id](); cache.set(id, t); } return t; }
