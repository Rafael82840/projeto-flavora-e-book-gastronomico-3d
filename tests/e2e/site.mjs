/** O ZIP do site, aberto como na hospedagem: página, compra, livro no celular, livro sem internet e livro fora dos buscadores.
 * uso: node tests/e2e/site.mjs (depois de node tools/site.mjs) */
import { execFileSync } from 'node:child_process';
import { createServer } from 'node:http';
import { existsSync, mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { createRequire } from 'node:module';
import { tmpdir } from 'node:os';
const { chromium, devices } = createRequire(import.meta.url)('playwright'), T = { html: 'text/html', js: 'text/javascript', css: 'text/css', webp: 'image/webp', jpg: 'image/jpeg', png: 'image/png', svg: 'image/svg+xml', woff2: 'font/woff2', mp4: 'video/mp4', webm: 'video/webm', webmanifest: 'application/manifest+json' };
const dir = mkdtempSync(`${tmpdir()}/flavora-site-`); execFileSync('unzip', ['-q', 'entrega/flavora-site.zip', '-d', dir]);
const livro = readFileSync('entrega/pasta-do-livro.txt', 'utf8').trim();
const s = createServer((q, a) => { const f = dir + decodeURI(q.url.split('?')[0]).replace(/\/$/, '/index.html'); if (f.includes('..') || !existsSync(f)) { a.writeHead(404); a.end(); return; } a.writeHead(200, { 'content-type': T[f.split('.').pop()] ?? 'text/plain' }); a.end(readFileSync(f)); });
await new Promise((r) => s.listen(0, r)); const url = `http://localhost:${s.address().port}/`, b = await chromium.launch(); let bad = 0; const ok = (c, m) => { if (!c) throw new Error(m); };
const run = async (nome, f) => { const c = await b.newContext({ ...devices['Pixel 7'] }), p = await c.newPage(), err = []; p.on('pageerror', (e) => err.push(e.message)); p.on('response', (r) => r.status() >= 400 && err.push(`${r.status()} ${r.url()}`)); try { await f(p, c); ok(!err.length, err.join('; ')); console.log(`ok    ${nome}`); } catch (e) { bad++; console.log(`FALHA ${nome}: ${e.message}`); } await c.close(); };
await Promise.all([
  run('página de vendas abre no celular e leva ao checkout com a origem', async (p) => { await p.goto(`${url}?utm_source=instagram&utm_medium=bio`); const h = await p.locator('[data-buy]').evaluateAll((l) => l.map((a) => a.href)); ok(h.length >= 3 && h.every((x) => x === 'https://pay.kiwify.com.br/ZUYUQPv?utm_source=instagram&utm_medium=bio'), h.join()); await p.evaluate(async () => { for (let y = 0; y < document.body.scrollHeight; y += 700) { scrollTo(0, y); await new Promise((r) => setTimeout(r, 60)); } }); ok(!(await p.locator('img').evaluateAll((l) => l.filter((i) => i.complete && !i.naturalWidth).length)), 'imagem quebrada'); }),
  run('a página de vendas não revela a pasta do livro', async (p) => { await p.goto(url); for (const f of ['index.html', 'dados.js', '.htaccess']) ok(!readFileSync(`${dir}/${f}`, 'utf8').includes(livro), `${f} mostra a pasta`); }),
  run('livro abre no celular, fora dos buscadores', async (p) => { await p.goto(`${url}${livro}/`); ok((await p.locator('meta[name=robots]').getAttribute('content')).includes('noindex'), 'sem noindex'); await p.waitForFunction(() => document.body.innerText.includes('FLAVORA') || document.querySelector('button'), null, { timeout: 15000 }); ok(readFileSync(`${dir}/${livro}/.htaccess`, 'utf8').includes('X-Robots-Tag'), 'sem X-Robots-Tag'); }),
  run('livro continua abrindo sem internet depois da primeira visita', async (p, c) => { await p.goto(`${url}${livro}/`); await p.evaluate(() => navigator.serviceWorker.ready); await p.reload(); await p.waitForFunction(() => navigator.serviceWorker.controller, null, { timeout: 15000 }); await c.setOffline(true); await p.reload(); await p.waitForFunction(() => document.querySelector('button'), null, { timeout: 15000 }); }),
]);
await b.close(); s.close(); rmSync(dir, { recursive: true, force: true }); console.log(bad ? `${bad} falha(s)` : 'tudo certo'); process.exit(bad ? 1 : 0);
