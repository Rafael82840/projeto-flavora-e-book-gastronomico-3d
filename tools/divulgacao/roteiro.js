/** Roteiro do vídeo: cena, quadros (24 por segundo; 16 por batida a 90 bpm) e textos. O som e a imagem leem daqui. */
export const FPS = 24, BPM = 90;
export const CENAS = [
  { id: 'grega', n: 112, prato: ['1', 'Salada grega', '15 min'], textos: [{ de: 0, ate: 50, t: ['Sobrou tomate', 'na sua geladeira?'], gancho: 1 }, { de: 50, ate: 86, t: ['6 pratos antes', 'de estragar'], gancho: 1 }], pratoDe: 86 },
  { id: 'espaguete', n: 48, prato: ['2', 'Espaguete|ao pomodoro', '40 min'] },
  { id: 'bruschetta', n: 40, prato: ['3', 'Bruschetta', '30 min'] },
  { id: 'caprese', n: 32, prato: ['4', 'Salada caprese', '30 min'] },
  { id: 'tacos', n: 40, prato: ['5', 'Tacos de feijão', '30 min'] },
  { id: 'pico', n: 32, prato: ['6', 'Pico de gallo', '30 min'] },
  { id: 'celular', n: 80, textos: [{ de: 0, ate: 40, t: ['Marque o que', 'você tem'] }, { de: 40, ate: 80, t: ['Veja o que dá', 'para fazer'] }] },
  { id: 'fim', n: 80 },
];
let q = 0; for (const c of CENAS) { c.ini = q; q += c.n; }
export const TOTAL = q, dur = TOTAL / FPS;
