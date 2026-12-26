/** Infraestrutura mínima dos testes: servidor estático, páginas isoladas e asserções. */
import { createReadStream, existsSync, statSync } from 'node:fs';
import { createServer } from 'node:http';
import { createRequire } from 'node:module';
import { extname, join, normalize } from 'node:path';
import { createGzip } from 'node:zlib';
const require = createRequire(import.meta.url);
export const { chromium } = (() => { try { return require('playwright'); } catch { throw new Error('Instale o Playwright para rodar os testes E2E: npm i -D playwright && npx playwright install chromium'); } })();
export const AXE = require.resolve('axe-core/axe.min.js');
const TYPE = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.webp': 'image/webp', '.png': 'image/png', '.svg': 'image/svg+xml', '.woff2': 'font/woff2', '.webmanifest': 'application/manifest+json' };
export function serve(root) { return new Promise((ok) => { const s = createServer((q, r) => { const p = join(root, normalize(decodeURIComponent(new URL(q.url, 'http://x').pathname))), f = existsSync(p) && statSync(p).isDirectory() ? join(p, 'index.html') : p; if (!f.startsWith(root) || !existsSync(f)) { r.writeHead(404).end(); return; } const zip = /\.(html|js|css|svg|webmanifest)$/.test(f); r.writeHead(200, { 'content-type': TYPE[extname(f)] ?? 'application/octet-stream', 'cache-control': 'no-cache', ...(zip ? { 'content-encoding': 'gzip' } : {}) }); (zip ? createReadStream(f).pipe(createGzip()) : createReadStream(f)).pipe(r); }).listen(0, '127.0.0.1', () => ok({ url: `http://127.0.0.1:${s.address().port}/`, close: () => s.close() })); }); }
export const eq = (a, b, m) => { if (JSON.stringify(a) !== JSON.stringify(b)) throw new Error(`${m}: esperado ${JSON.stringify(b)}, veio ${JSON.stringify(a)}`); };
export const ok = (v, m) => { if (!v) throw new Error(m); };
/** Espera uma condição na página, com mensagem clara. */
export const until = async (p, f, m, arg, timeout = 15000) => { try { await p.waitForFunction(f, arg, { timeout, polling: 60 }); } catch { throw new Error(`não aconteceu: ${m}`); } };
export const KEY = 'flavora:v1';
export const state = (p) => p.evaluate((k) => new Promise((r) => setTimeout(() => r(JSON.parse(localStorage.getItem(k) ?? 'null')), 180)), KEY);
/** Mede o que realmente sai para as caixas de som. */
export const METER = () => { const C = AudioNode.prototype.connect; window.__ctx = []; AudioNode.prototype.connect = function (d, ...a) { if (d instanceof AudioDestinationNode && !(this.context instanceof OfflineAudioContext)) { const an = this.context.createAnalyser(); an.fftSize = 8192; C.call(this, an); window.__an = an; window.__ctx.push(this.context); } return C.call(this, d, ...a); }; window.__rms = () => { if (!window.__an) return 0; const b = new Float32Array(8192); window.__an.getFloatTimeDomainData(b); return Math.sqrt(b.reduce((s, x) => s + x * x, 0) / b.length); }; };
/** Voz em português simulada: o Chromium de teste não traz nenhuma. */
export const VOICE = () => { window.__said = []; const v = { name: 'Voz de teste', lang: 'pt-BR' }; let q = 0; class U { constructor(t) { this.text = t; } } window.SpeechSynthesisUtterance = U; Object.defineProperty(window, 'speechSynthesis', { value: { getVoices: () => [v], addEventListener() {}, get speaking() { return q > 0; }, pending: false, speak(u) { q++; window.__said.push(u); setTimeout(() => { q--; u.onend?.(); }, 500 * window.__said.length); }, cancel() { q = 0; } } }); };
