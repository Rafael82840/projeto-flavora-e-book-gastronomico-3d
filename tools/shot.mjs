/** Captura em Chromium sem janela. Para no primeiro erro da página.
 *  Uso: node tools/shot.mjs <url> <saída.png> [largura] [altura] [espera ms] */
import { createRequire } from 'node:module';
const { chromium } = createRequire(import.meta.url)('playwright');
const [url, out, w = 1500, h = 900, wait = 200] = process.argv.slice(2);
const b = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const p = await b.newPage({ viewport: { width: +w, height: +h } });
let fail;
const failed = new Promise((_, no) => { fail = no; });
failed.catch(() => {});
p.on('console', (m) => { if (m.type() === 'error') { console.log('erro', m.text().slice(0, 400)); fail(new Error('console')); } });
p.on('pageerror', (e) => { console.log('exceção', (e.stack ?? e.message).slice(0, 600)); fail(e); });
let code = 0;
try {
  await p.goto(url);
  await Promise.race([p.waitForFunction(() => window.done, null, { timeout: 50000 }), failed]);
  console.log(JSON.stringify(await p.evaluate(() => ({ done: window.done, report: window.report }))).slice(0, 2400));
  await p.waitForTimeout(+wait);
  await p.screenshot({ path: out, fullPage: true });
} catch (e) { console.log('falhou:', e.message.slice(0, 200)); code = 1; }
await b.close();
process.exit(code);
