/** Mede a versão compilada. Sem GPU neste tipo de máquina, vale o que não depende dela: chamadas de desenho,
 *  triângulos, tempo de JavaScript por quadro, suspensão fora da tela e carregamento. uso: desempenho.mjs cenas|carga [filtro] */
import { resolve } from 'node:path';
import { chromium, serve, KEY } from '../tests/e2e/apoio.mjs';
const [what = 'cenas', filter = ''] = process.argv.slice(2), srv = await serve(resolve('dist')), b = await chromium.launch(), prefs = (o) => JSON.stringify({ prefs: { theme: 'dark', skipIntro: true, ...o } });
const PROBE = () => {
  const m = (window.__m = { draws: 0, tris: 0, js: [], frames: 0 }), P = WebGL2RenderingContext.prototype;
  for (const f of ['drawElements', 'drawArrays', 'drawElementsInstanced', 'drawArraysInstanced']) { const o = P[f]; P[f] = function (...a) { m.draws++; const n = f.startsWith('drawElements') ? a[1] : a[2]; if (a[0] === 4) m.tris += (n / 3) * (f.endsWith('Instanced') ? a[a.length - 1] : 1); return o.apply(this, a); }; }
  const raf = window.requestAnimationFrame.bind(window); window.requestAnimationFrame = (cb) => raf((t) => { const d0 = m.draws, t0 = performance.now(); cb(t); if (m.draws > d0) { m.js.push(performance.now() - t0); m.frames++; } });
};
if (what === 'cenas') {
  // Tela pequena: sem GPU, preencher pixels domina o tempo e não interessa aqui.
  for (const [name, hash, act] of [['início', 'inicio'], ['carrossel', 'explorar'], ['montagem', 'montagem-acai-com-frutas', 'scrollTo(0,1800)'], ['geladeira aberta', 'geladeira', "[...document.querySelectorAll('button')].find(b=>b.textContent.includes('Abrir geladeira')).click()"], ['globo', 'viagem']].filter((x) => x[0].includes(filter))) for (const quality of ['economico', 'equilibrado', 'cinematografico']) {
    const c = await b.newContext({ viewport: { width: 200, height: 390 } }), p = await c.newPage(); await p.addInitScript(PROBE); await p.addInitScript(([k, d]) => localStorage.setItem(k, d), [KEY, prefs({ mode: 'cinema', quality })]); await p.goto(`${srv.url}#${hash}`); await p.waitForFunction(() => document.querySelector('.stage')?.style.opacity === '1', null, { timeout: 60000 }); if (act) await p.evaluate(act); await p.waitForTimeout(2500);
    const r = await p.evaluate(async () => { const m = window.__m; m.draws = m.tris = m.frames = 0; m.js = []; await new Promise((r) => setTimeout(r, 3000)); const j = m.js.sort((a, b) => a - b); return { q: m.frames, d: Math.round(m.draws / m.frames), t: Math.round(m.tris / m.frames / 1000), j: j[Math.floor(j.length / 2)] }; }); console.log(`${name} | ${quality} | ${r.d} desenhos | ${r.t} mil triângulos | ${r.j.toFixed(1)} ms de JS por quadro`);
    if (hash === 'inicio' && quality === 'economico') { await p.evaluate(() => scrollTo(0, 3000)); await p.waitForTimeout(1500); console.log(`início fora da tela | ${quality} | ${await p.evaluate(async () => { const a = window.__m.draws; await new Promise((r) => setTimeout(r, 1500)); return window.__m.draws - a; })} desenhos em 1,5 s`); } await c.close();
  }
} else for (const mode of ['cozinha', 'cinema']) {
  const c = await b.newContext({ viewport: { width: 390, height: 780 }, serviceWorkers: 'block' }), p = await c.newPage(), s = await c.newCDPSession(p); let bytes = 0; await s.send('Network.enable'); s.on('Network.loadingFinished', (e) => { bytes += e.encodedDataLength; });
  await s.send('Network.emulateNetworkConditions', { offline: false, latency: 150, downloadThroughput: (1.6e6 / 8), uploadThroughput: 750e3 / 8 }); await s.send('Emulation.setCPUThrottlingRate', { rate: 4 }); await p.addInitScript(([k, d]) => localStorage.setItem(k, d), [KEY, prefs({ mode, quality: 'economico' })]);
  const t0 = Date.now(); await p.goto(`${srv.url}#${mode === 'cozinha' ? 'cozinha-guacamole' : 'inicio'}`, { waitUntil: 'commit' }); await p.locator('h1, h2').first().waitFor(); const text = Date.now() - t0; let full = null; if (mode === 'cinema') { await p.waitForFunction(() => document.querySelector('.stage')?.style.opacity === '1', null, { timeout: 60000 }); full = Date.now() - t0; } await p.waitForTimeout(1200); console.log(`${mode}: texto utilizável em ${(text / 1000).toFixed(1)} s${full ? `, 3D visível em ${(full / 1000).toFixed(1)} s` : ''}, ${(bytes / 1024).toFixed(0)} KB transferidos`); await c.close();
}
await b.close(); srv.close();
