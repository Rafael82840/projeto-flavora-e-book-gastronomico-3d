/** Texturas desenhadas em canvas no próprio aparelho. Nenhum arquivo de imagem é baixado. */
import * as THREE from 'three';
import { fbmTile, rng, type Rng } from '../utils/random';

const cache = new Map<string, THREE.Texture>();
let anisotropy = 4;
export const setAnisotropy = (n: number) => { anisotropy = n; };

type Ctx = CanvasRenderingContext2D;
function canvas(size: number, h = size): [HTMLCanvasElement, Ctx] {
  const c = document.createElement('canvas');
  c.width = size; c.height = h;
  return [c, c.getContext('2d', { willReadFrequently: true })!];
}
function finish(c: HTMLCanvasElement, srgb: boolean, repeat = 0): THREE.Texture {
  const t = new THREE.CanvasTexture(c);
  if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = anisotropy;
  if (repeat) { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(repeat, repeat); }
  t.flipY = false;
  return t;
}
function memo(key: string, make: () => THREE.Texture): THREE.Texture {
  let t = cache.get(key);
  if (!t) { t = make(); cache.set(key, t); }
  return t;
}

const tiles = new Map<string, Float32Array>();
const N = 256;
function tile(cells: number, seed: number, oct = 5): Float32Array {
  const k = `${cells}/${seed}/${oct}`;
  let t = tiles.get(k);
  if (!t) { t = fbmTile(N, cells, oct, seed); tiles.set(k, t); }
  return t;
}

/** Aplica grão de luminosidade a um desenho já pronto. */
function grain(ctx: Ctx, w: number, h: number, amount: number, cells = 16, seed = 5) {
  const n = tile(cells, seed);
  const img = ctx.getImageData(0, 0, w, h);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const k = 1 + (n[(y % N) * N + (x % N)] - 0.5) * amount, i = (y * w + x) * 4;
    img.data[i] *= k; img.data[i + 1] *= k; img.data[i + 2] *= k;
  }
  ctx.putImageData(img, 0, 0);
}

/** Mapa de normais a partir de um campo de alturas. */
export function normalFrom(key: string, cells: number, strength: number, repeat: number, seed = 1, shape: (h: number) => number = (h) => h): THREE.Texture {
  return memo(`n:${key}`, () => {
    const t = tile(cells, seed);
    const [c, ctx] = canvas(N);
    const img = ctx.createImageData(N, N);
    const H = (x: number, y: number) => shape(t[((y + N) % N) * N + ((x + N) % N)]);
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
      const dx = (H(x - 1, y) - H(x + 1, y)) * strength, dy = (H(x, y - 1) - H(x, y + 1)) * strength;
      const l = 1 / Math.hypot(dx, dy, 1), i = (y * N + x) * 4;
      img.data[i] = (dx * l * 0.5 + 0.5) * 255; img.data[i + 1] = (dy * l * 0.5 + 0.5) * 255;
      img.data[i + 2] = (l * 0.5 + 0.5) * 255; img.data[i + 3] = 255;
    }
    ctx.putImageData(img, 0, 0);
    return finish(c, false, repeat);
  });
}

/** Mistura duas ou três cores conforme o ruído. */
export function mottled(key: string, colors: string[], cells: number, seed = 3, repeat = 1, contrast = 1): THREE.Texture {
  return memo(`m:${key}`, () => {
    const t = tile(cells, seed);
    const [c, ctx] = canvas(N);
    const img = ctx.createImageData(N, N);
    const cs = colors.map((h) => new THREE.Color().setStyle(h, THREE.LinearSRGBColorSpace));
    const m = new THREE.Color();
    for (let i = 0; i < N * N; i++) {
      const v = Math.min(0.9999, Math.max(0, (t[i] - 0.5) * contrast * 2 + 0.5)) * (cs.length - 1);
      const k = Math.floor(v);
      m.copy(cs[k]).lerp(cs[k + 1] ?? cs[k], v - k);
      img.data[i * 4] = m.r * 255; img.data[i * 4 + 1] = m.g * 255; img.data[i * 4 + 2] = m.b * 255; img.data[i * 4 + 3] = 255;
    }
    ctx.putImageData(img, 0, 0);
    return finish(c, true, repeat);
  });
}

const round = (key: string, size: number, draw: (ctx: Ctx, s: number, r: Rng) => void, seed = 7) =>
  memo(`d:${key}`, () => {
    const [c, ctx] = canvas(size);
    draw(ctx, size, rng(seed));
    return finish(c, true);
  });

function radial(ctx: Ctx, s: number, stops: [number, string][]) {
  const g = ctx.createRadialGradient(s / 2, s / 2, 0, s / 2, s / 2, s / 2);
  for (const [o, c] of stops) g.addColorStop(o, c);
  ctx.fillStyle = g; ctx.fillRect(0, 0, s, s);
}

export const tomatoSlice = () => round('tomato', 512, (ctx, s, r) => {
  const c = s / 2;
  radial(ctx, s, [[0, '#f0705a'], [0.35, '#e2412f'], [0.8, '#d42a1e'], [0.93, '#b81414'], [1, '#8f0c10']]);
  const n = 6;
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2 + 0.2;
    ctx.save(); ctx.translate(c, c); ctx.rotate(a);
    ctx.beginPath();
    ctx.moveTo(s * 0.1, 0);
    ctx.bezierCurveTo(s * 0.14, -s * 0.15, s * 0.32, -s * 0.19, s * 0.405, -s * 0.1);
    ctx.bezierCurveTo(s * 0.435, 0, s * 0.42, s * 0.06, s * 0.4, s * 0.1);
    ctx.bezierCurveTo(s * 0.32, s * 0.17, s * 0.15, s * 0.14, s * 0.1, 0);
    const g = ctx.createRadialGradient(s * 0.27, 0, 0, s * 0.27, 0, s * 0.2);
    g.addColorStop(0, '#d8501c'); g.addColorStop(0.7, '#c22a12'); g.addColorStop(1, '#a51710');
    ctx.fillStyle = g; ctx.fill();
    ctx.lineWidth = s * 0.006; ctx.strokeStyle = 'rgba(255,170,140,.55)'; ctx.stroke();
    for (let k = 0; k < 9; k++) {
      const x = s * (0.18 + r() * 0.2), y = s * (r() - 0.5) * 0.2;
      ctx.save(); ctx.translate(x, y); ctx.rotate(r() * 6);
      ctx.fillStyle = 'rgba(232,120,40,.55)'; ctx.beginPath(); ctx.ellipse(0, 0, s * 0.026, s * 0.019, 0, 0, 7); ctx.fill();
      ctx.fillStyle = '#f3d998'; ctx.beginPath(); ctx.ellipse(0, 0, s * 0.016, s * 0.0095, 0, 0, 7); ctx.fill();
      ctx.restore();
    }
    ctx.restore();
  }
  ctx.strokeStyle = 'rgba(255,190,170,.22)'; ctx.lineWidth = 1.5;
  for (let i = 0; i < 90; i++) {
    const a = r() * 6.28; ctx.beginPath(); ctx.moveTo(c + Math.cos(a) * s * 0.02, c + Math.sin(a) * s * 0.02);
    ctx.lineTo(c + Math.cos(a) * s * 0.11, c + Math.sin(a) * s * 0.11); ctx.stroke();
  }
  grain(ctx, s, s, 0.25);
});

const citrus = (key: string, rind: string, pith: string, flesh: [string, string], line: string) => round(key, 512, (ctx, s, r) => {
  const c = s / 2;
  radial(ctx, s, [[0, pith], [0.86, pith], [0.93, rind], [1, rind]]);
  const n = 9;
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2, half = Math.PI / n - 0.045;
    ctx.save(); ctx.translate(c, c); ctx.rotate(a);
    ctx.beginPath();
    ctx.moveTo(s * 0.035, 0);
    ctx.lineTo(Math.cos(-half) * s * 0.385, Math.sin(-half) * s * 0.385);
    ctx.quadraticCurveTo(s * 0.455, 0, Math.cos(half) * s * 0.385, Math.sin(half) * s * 0.385);
    ctx.closePath();
    const g = ctx.createLinearGradient(0, 0, s * 0.42, 0);
    g.addColorStop(0, flesh[1]); g.addColorStop(1, flesh[0]);
    ctx.fillStyle = g; ctx.fill(); ctx.clip();
    ctx.lineWidth = s * 0.005;
    for (let k = 0; k < 26; k++) {
      const b = (r() * 2 - 1) * half, d = s * (0.06 + r() * 0.25);
      ctx.strokeStyle = r() > 0.5 ? line : 'rgba(255,255,255,.28)';
      ctx.beginPath(); ctx.moveTo(Math.cos(b * 0.7) * d, Math.sin(b * 0.7) * d);
      ctx.lineTo(Math.cos(b) * (d + s * 0.11), Math.sin(b) * (d + s * 0.11)); ctx.stroke();
    }
    ctx.restore();
  }
  grain(ctx, s, s, 0.12, 32);
});
export const limeSlice = () => citrus('lime', '#4d8a1f', '#e9f2c4', ['#a9cf4a', '#c9e27c'], 'rgba(80,130,20,.25)');
export const lemonSlice = () => citrus('lemon', '#f0b916', '#fdf5cf', ['#f7d548', '#fbe88a'], 'rgba(200,140,0,.22)');

export const cucumberSlice = () => round('cucumber', 512, (ctx, s, r) => {
  const c = s / 2;
  radial(ctx, s, [[0, '#dcebae'], [0.45, '#d3e6a0'], [0.8, '#b9d983'], [0.92, '#8fc05a'], [0.955, '#2f6a24'], [1, '#1f4a1a']]);
  for (let i = 0; i < 3; i++) {
    const a = (i / 3) * 6.283 + 0.4;
    ctx.save(); ctx.translate(c, c); ctx.rotate(a);
    ctx.fillStyle = 'rgba(170,205,110,.6)'; ctx.beginPath(); ctx.ellipse(s * 0.17, 0, s * 0.15, s * 0.115, 0, 0, 7); ctx.fill();
    for (let k = 0; k < 8; k++) {
      const b = (k / 7 - 0.5) * 1.5;
      ctx.save(); ctx.translate(s * (0.1 + Math.cos(b) * 0.14), Math.sin(b) * s * 0.12); ctx.rotate(b);
      ctx.fillStyle = 'rgba(245,248,214,.95)'; ctx.beginPath(); ctx.ellipse(0, 0, s * 0.03, s * 0.011, 0, 0, 7); ctx.fill();
      ctx.strokeStyle = 'rgba(120,160,70,.5)'; ctx.lineWidth = 1; ctx.stroke(); ctx.restore();
    }
    ctx.restore();
  }
  for (let i = 0; i < 160; i++) {
    const a = r() * 6.283, d = s * (0.3 + r() * 0.14);
    ctx.fillStyle = 'rgba(255,255,255,.14)'; ctx.fillRect(c + Math.cos(a) * d, c + Math.sin(a) * d, 2, 2);
  }
});

export const bananaSlice = () => round('banana', 256, (ctx, s, r) => {
  const c = s / 2;
  radial(ctx, s, [[0, '#e6cd84'], [0.22, '#f0dc9e'], [0.3, '#f7e9b8'], [0.84, '#f8ecc0'], [0.95, '#e3c980'], [1, '#c9a55a']]);
  for (let i = 0; i < 3; i++) {
    const a = (i / 3) * 6.283;
    ctx.strokeStyle = 'rgba(160,115,50,.55)'; ctx.lineWidth = s * 0.016;
    ctx.beginPath(); ctx.moveTo(c, c); ctx.lineTo(c + Math.cos(a) * s * 0.2, c + Math.sin(a) * s * 0.2); ctx.stroke();
    for (let k = 0; k < 4; k++) {
      const b = a + 1.05 + (k - 1.5) * 0.16, d = s * (0.1 + (k % 2) * 0.05);
      ctx.fillStyle = '#5b4326'; ctx.beginPath(); ctx.ellipse(c + Math.cos(b) * d, c + Math.sin(b) * d, s * 0.012, s * 0.007, b, 0, 7); ctx.fill();
    }
  }
  for (let i = 0; i < 70; i++) {
    const a = r() * 6.283; ctx.strokeStyle = 'rgba(255,255,255,.3)'; ctx.lineWidth = 1;
    ctx.beginPath(); ctx.moveTo(c + Math.cos(a) * s * 0.24, c + Math.sin(a) * s * 0.24); ctx.lineTo(c + Math.cos(a) * s * 0.46, c + Math.sin(a) * s * 0.46); ctx.stroke();
  }
});

/** Miolo com alvéolos, casca escura e tostado irregular. */
export const breadSlice = () => round('bread', 512, (ctx, s, r) => {
  const c = s / 2;
  radial(ctx, s, [[0, '#f0d9a6'], [0.6, '#eacb8c'], [0.84, '#d9a85a'], [0.92, '#a8642a'], [1, '#6d3a16']]);
  const n = tile(4, 21, 4);
  const img = ctx.getImageData(0, 0, s, s);
  for (let y = 0; y < s; y++) for (let x = 0; x < s; x++) {
    const v = n[((y >> 1) % N) * N + ((x >> 1) % N)], k = Math.max(0, v - 0.5) * 1.9, i = (y * s + x) * 4;
    img.data[i] *= 1 - k * 0.35; img.data[i + 1] *= 1 - k * 0.62; img.data[i + 2] *= 1 - k * 0.85;
  }
  ctx.putImageData(img, 0, 0);
  for (let i = 0; i < 330; i++) {
    const a = r() * 6.283, d = Math.sqrt(r()) * s * 0.42, w = s * (0.003 + r() ** 3 * 0.024);
    const x = c + Math.cos(a) * d, y = c + Math.sin(a) * d;
    ctx.fillStyle = 'rgba(120,68,24,.55)'; ctx.beginPath(); ctx.ellipse(x, y, w, w * (0.5 + r() * 0.5), r() * 3, 0, 7); ctx.fill();
    ctx.fillStyle = 'rgba(255,240,205,.5)'; ctx.beginPath(); ctx.ellipse(x + w * 0.35, y + w * 0.35, w * 0.7, w * 0.4, r() * 3, 0, 7); ctx.fill();
  }
  grain(ctx, s, s, 0.3, 32);
}, 11);

const flat = (key: string, base: string, spot: string, spots: number, dark: string) => round(key, 512, (ctx, s, r) => {
  ctx.fillStyle = base; ctx.fillRect(0, 0, s, s);
  for (let i = 0; i < spots; i++) {
    const x = r() * s, y = r() * s, w = s * (0.01 + r() ** 2 * 0.05);
    const g = ctx.createRadialGradient(x, y, 0, x, y, w);
    g.addColorStop(0, r() > 0.6 ? dark : spot); g.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = g; ctx.fillRect(x - w, y - w, w * 2, w * 2);
  }
  grain(ctx, s, s, 0.28, 16);
}, 13);
export const tortillaCorn = () => flat('tcorn', '#eec878', 'rgba(170,96,26,.75)', 90, 'rgba(84,40,12,.85)');
export const tortillaWheat = () => flat('twheat', '#f2dcb0', 'rgba(190,120,50,.7)', 85, 'rgba(112,58,20,.8)');
export const pitaSkin = () => flat('pita', '#efd6a2', 'rgba(190,122,52,.7)', 60, 'rgba(126,68,24,.75)');
export const crepeSkin = () => flat('crepe', '#f3d389', 'rgba(196,120,42,.62)', 260, 'rgba(158,82,26,.6)');
export const tapiocaSkin = () => flat('tapioca', '#fbf7ec', 'rgba(222,196,150,.4)', 70, 'rgba(202,160,98,.45)');

export const leafMap = (key: string, a: string, b: string, vein: string) => memo(`l:${key}`, () => {
  const w = 256, h = 512;
  const [c, ctx] = canvas(w, h);
  const g = ctx.createLinearGradient(0, 0, 0, h);
  g.addColorStop(0, b); g.addColorStop(0.5, a); g.addColorStop(1, b);
  ctx.fillStyle = g; ctx.fillRect(0, 0, w, h);
  const shade = ctx.createLinearGradient(0, 0, w, 0);
  shade.addColorStop(0, 'rgba(0,0,0,.18)'); shade.addColorStop(0.46, 'rgba(255,255,255,.08)');
  shade.addColorStop(0.5, 'rgba(0,0,0,.2)'); shade.addColorStop(0.54, 'rgba(255,255,255,.08)'); shade.addColorStop(1, 'rgba(0,0,0,.18)');
  ctx.fillStyle = shade; ctx.fillRect(0, 0, w, h);
  ctx.strokeStyle = vein; ctx.lineCap = 'round';
  ctx.lineWidth = 6; ctx.beginPath(); ctx.moveTo(w / 2, 0); ctx.lineTo(w / 2, h); ctx.stroke();
  for (let i = 0; i < 9; i++) for (const d of [-1, 1]) {
    const y = h * (0.02 + i * 0.105);
    ctx.lineWidth = 2.6; ctx.beginPath(); ctx.moveTo(w / 2, y);
    ctx.quadraticCurveTo(w / 2 + d * w * 0.22, y + h * 0.05, w / 2 + d * w * 0.48, y + h * 0.15); ctx.stroke();
    ctx.lineWidth = 1;
    for (let k = 1; k < 5; k++) {
      ctx.beginPath(); ctx.moveTo(w / 2 + (d * w * k) / 10, y + (h * k) / 38);
      ctx.lineTo(w / 2 + (d * w * (k + 0.8)) / 10, y + (h * k) / 38 + h * 0.055); ctx.stroke();
    }
  }
  grain(ctx, w, h, 0.22, 16);
  return finish(c, true);
});
export const basilMap = () => leafMap('basil', '#4f8f2a', '#3a7420', 'rgba(170,205,110,.55)');
export const mintMap = () => leafMap('mint', '#4aa152', '#2f7d3f', 'rgba(180,225,160,.5)');
export const huskMap = () => leafMap('husk', '#b9cf6e', '#8fae48', 'rgba(230,240,180,.4)');

export const mushroomSlice = () => round('mushroom', 256, (ctx, s) => {
  ctx.fillStyle = '#f1e3c8'; ctx.fillRect(0, 0, s, s);
  const g = ctx.createRadialGradient(s / 2, s * 0.52, s * 0.18, s / 2, s * 0.52, s * 0.5);
  g.addColorStop(0, 'rgba(240,222,186,0)'); g.addColorStop(0.78, 'rgba(206,150,84,.5)'); g.addColorStop(1, 'rgba(126,72,30,1)');
  ctx.fillStyle = g; ctx.fillRect(0, 0, s, s);
  ctx.strokeStyle = 'rgba(94,56,32,.85)'; ctx.lineWidth = s * 0.03;
  for (const d of [-1, 1]) {
    ctx.beginPath(); ctx.moveTo(s / 2 + d * s * 0.1, s * 0.5);
    ctx.quadraticCurveTo(s / 2 + d * s * 0.24, s * 0.42, s / 2 + d * s * 0.36, s * 0.54); ctx.stroke();
  }
  grain(ctx, s, s, 0.3, 16);
});

export const tamagoSlice = () => round('tamago', 512, (ctx, s) => {
  ctx.fillStyle = '#f8d355'; ctx.fillRect(0, 0, s, s);
  ctx.strokeStyle = 'rgba(176,98,18,.95)'; ctx.lineWidth = s * 0.02;
  ctx.beginPath();
  for (let i = 0; i <= 900; i++) {
    const t = i / 900, a = t * Math.PI * 2 * 4.4, d = 0.03 + t * 0.46;
    // Espiral quadrada: superelipse.
    const ca = Math.cos(a), sa = Math.sin(a), k = Math.pow(Math.pow(Math.abs(ca), 3.4) + Math.pow(Math.abs(sa), 3.4), -1 / 3.4);
    const x = s / 2 + ca * k * d * s, y = s / 2 + sa * k * d * s;
    if (i) ctx.lineTo(x, y); else ctx.moveTo(x, y);
  }
  ctx.stroke();
  ctx.strokeStyle = 'rgba(255,226,130,.55)'; ctx.lineWidth = s * 0.005; ctx.stroke();
  grain(ctx, s, s, 0.2, 16);
});

export const wood = (key = 'wood', light = '#c08a52', dark = '#7d4f28') => memo(`w:${key}`, () => {
  const s = 512;
  const [c, ctx] = canvas(s);
  const n = tile(4, 31, 5);
  const img = ctx.createImageData(s, s);
  const a = new THREE.Color().setStyle(light, THREE.LinearSRGBColorSpace), b = new THREE.Color().setStyle(dark, THREE.LinearSRGBColorSpace), m = new THREE.Color();
  for (let y = 0; y < s; y++) for (let x = 0; x < s; x++) {
    const warp = n[((y >> 1) % N) * N + ((x >> 3) % N)];
    const ring = Math.sin((y / s) * 34 + warp * 15) * 0.5 + 0.5;
    const fiber = n[((y * 3) % N) * N + ((x >> 4) % N)];
    m.copy(a).lerp(b, Math.min(1, ring * ring * 0.62 + (fiber - 0.35) * 0.7));
    const i = (y * s + x) * 4;
    img.data[i] = m.r * 255; img.data[i + 1] = m.g * 255; img.data[i + 2] = m.b * 255; img.data[i + 3] = 255;
  }
  ctx.putImageData(img, 0, 0);
  return finish(c, true, 1);
});

/** Etiqueta de pote ou garrafa com o nome do ingrediente. */
export function label(text: string, ink = '#2b2419', paper = '#fff8ed'): THREE.Texture {
  return memo(`t:${text}`, () => {
    const [c, ctx] = canvas(256, 128);
    ctx.fillStyle = paper; ctx.fillRect(0, 0, 256, 128);
    ctx.strokeStyle = ink; ctx.globalAlpha = 0.35; ctx.lineWidth = 2; ctx.strokeRect(9, 9, 238, 110); ctx.globalAlpha = 1;
    ctx.fillStyle = ink; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    const words = text.split(' ');
    const lines = words.length > 1 && text.length > 9 ? [words.slice(0, Math.ceil(words.length / 2)).join(' '), words.slice(Math.ceil(words.length / 2)).join(' ')] : [text];
    let size = lines.length > 1 ? 40 : 52;
    const font = (n: number) => `600 ${n}px "Bodoni Moda Variable", Georgia, serif`;
    ctx.font = font(size);
    while (Math.max(...lines.map((l) => ctx.measureText(l).width)) > 214 && size > 18) ctx.font = font(--size);
    lines.forEach((l, i) => ctx.fillText(l, 128, 66 + (i - (lines.length - 1) / 2) * size * 1.02));
    return finish(c, true);
  });
}

/** Gota suave para partículas, sombras de contato e bokeh. */
export const softDot = () => memo('soft', () => {
  const [c, ctx] = canvas(128);
  const g = ctx.createRadialGradient(64, 64, 0, 64, 64, 64);
  g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(0.35, 'rgba(255,255,255,.55)'); g.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = g; ctx.fillRect(0, 0, 128, 128);
  return finish(c, true);
});
