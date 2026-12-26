/** Grava a montagem de um prato quadro a quadro, direto do aplicativo. Junte depois com ffmpeg.
 * uso: node tools/gravar.mjs <base> <receita> <LxA> <escala> <pasta> <quadros> <parte/total> */
import { createRequire } from 'node:module';
const { chromium } = createRequire(import.meta.url)('playwright');
const [base, id, size, scale, dir, count, part] = process.argv.slice(2), [w, h] = size.split('x').map(Number), n = +count, [k, of] = part.split('/').map(Number);
const b = await chromium.launch(), c = await b.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: +scale, hasTouch: w < 600 }), p = await c.newPage();
await p.addInitScript(() => localStorage.setItem('flavora:v1', JSON.stringify({ prefs: { theme: 'dark', mode: 'cinema', skipIntro: true, quality: 'equilibrado' } })));
await p.goto(`${base}#montagem-${id}`); await p.waitForTimeout(3500);
const from = Math.floor(((k - 1) * n) / of), to = Math.floor((k * n) / of), t0 = Date.now(), at = (i) => p.evaluate((f) => scrollTo(0, (document.documentElement.scrollHeight - innerHeight) * f), (i / (n - 1)) * 0.97);
await at(from); await p.waitForTimeout(1500);
for (let i = from; i < to; i++) { await at(i); await p.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(() => requestAnimationFrame(r))))); await p.screenshot({ path: `${dir}/q${String(i).padStart(4, '0')}.jpg`, type: 'jpeg', quality: 92 }); }
console.log(`parte ${part}: ${to - from} quadros em ${Math.round((Date.now() - t0) / 1000)} s`); await b.close();
