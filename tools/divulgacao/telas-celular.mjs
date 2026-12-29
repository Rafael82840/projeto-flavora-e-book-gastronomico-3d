/** Grava, do livro de verdade, as telas que aparecem no celular dos vídeos. uso: node tools/divulgacao/telas-celular.mjs <base> <saída> */
import { createRequire } from 'node:module'; import { mkdirSync } from 'node:fs';
const { chromium } = createRequire(import.meta.url)('playwright'), [base, out] = process.argv.slice(2); mkdirSync(out, { recursive: true });
const b = await chromium.launch(), abre = async (hash, tema, dados = {}) => { const c = await b.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 1.6, hasTouch: true, serviceWorkers: 'block' }), p = await c.newPage(); p.on('pageerror', (e) => { console.log('ERRO', e.message); process.exitCode = 1; });
  await p.addInitScript((s) => { if (!localStorage.getItem('flavora:v1')) localStorage.setItem('flavora:v1', s); }, JSON.stringify({ prefs: { theme: tema, mode: 'cinema', skipIntro: true }, ...dados })); await p.goto(`${base}#${hash}`); await p.waitForTimeout(3000); return p; };
const foto = (p, n) => p.screenshot({ path: `${out}/${n}.jpg`, type: 'jpeg', quality: 93 });
await Promise.all([
  // Cozinha: antes, no toque e com o temporizador correndo (uma foto por segundo de verdade).
  (async () => { const p = await abre('cozinha-bruschetta', 'light', { cook: { bruschetta: { step: 2, done: [0, 1], checked: [], at: 1, finished: false } }, lastCook: 'bruschetta' }); await foto(p, 'coz0'); await p.getByRole('button', { name: /Tostar o pão/ }).click(); await p.waitForTimeout(500); for (let i = 1; i < 4; i++) { await foto(p, `coz${i}`); await p.waitForTimeout(700); } })(),
  // Compras: dois itens marcados, um por vez.
  (async () => { const p = await abre('compras', 'light', { pantry: ['tomate', 'cebola', 'coentro', 'limao'], plan: [{ key: 'a', day: 0, slot: 1, id: 'guacamole', servings: 4 }, { key: 'b', day: 2, slot: 2, id: 'espaguete-ao-pomodoro', servings: 2 }] }); await p.evaluate(() => scrollTo(0, 330)); await p.waitForTimeout(500); await foto(p, 'com0'); const cx = p.locator('.shop [role=checkbox]'); for (let i = 1; i < 4; i++) { await cx.nth(i - 1).evaluate((e) => e.click()); await p.waitForTimeout(400); await foto(p, `com${i}`); } })(),
  // Viagem: o globo girando com o dedo.
  (async () => { const p = await abre('viagem', 'dark'); await p.mouse.move(300, 250); await p.mouse.down(); for (let i = 0; i < 44; i++) { await p.mouse.move(300 - i * 4.4, 250 + Math.sin(i / 9) * 6); await p.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)))); await foto(p, `via${String(i).padStart(2, '0')}`); } await p.mouse.up(); })(),
]); await b.close();
