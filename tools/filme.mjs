/** Várias capturas ao longo do tempo. Uso: node tools/filme.mjs <url> <prefixo> <w> <h> <instantes ms...> */
import { createRequire } from 'node:module';
const { chromium } = createRequire(import.meta.url)('playwright');
const [url, out, w, h, ...ts] = process.argv.slice(2);
const b = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const p = await b.newPage({ viewport: { width: +w, height: +h } });
p.on('console', (m) => m.type() === 'error' && console.log('erro', m.text().slice(0, 300))); p.on('pageerror', (e) => console.log('exceção', e.message.slice(0, 300)));
await p.goto(url); await p.waitForFunction(() => window.done || window.log, null, { timeout: 30000 }).catch(() => {});
const t0 = Date.now(); let i = 0;
for (const t of ts) { await p.waitForTimeout(Math.max(0, +t - (Date.now() - t0))); await p.screenshot({ path: `${out}${i++}.png` }); }
console.log(JSON.stringify(await p.evaluate(() => ({ log: window.log, report: window.report }))).slice(0, 900));
await b.close();
