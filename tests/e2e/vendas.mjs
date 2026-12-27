/** Página de vendas em navegador real: conta da geladeira igual à do aplicativo, larguras, compra, vídeo e acessibilidade.
 * uso: node tests/e2e/vendas.mjs */
import { createServer as http } from 'node:http';
import { existsSync, readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { createServer } from 'vite';
const require = createRequire(import.meta.url), { chromium } = require('playwright'), axe = readFileSync(require.resolve('axe-core/axe.min.js'), 'utf8');
const TYPES = { html: 'text/html', js: 'text/javascript', webp: 'image/webp', woff2: 'font/woff2', mp4: 'video/mp4', webm: 'video/webm' };
const s = http((q, a) => { const f = `vendas${q.url.split('?')[0].replace(/\/$/, '/index.html')}`; if (!existsSync(f)) { a.writeHead(404); a.end(); return; } a.writeHead(200, { 'content-type': TYPES[f.split('.').pop()] ?? 'text/plain' }); a.end(readFileSync(f)); });
await new Promise((r) => s.listen(0, r)); const url = `http://localhost:${s.address().port}/`;
const v = await createServer({ server: { middlewareMode: true, hmr: false, ws: false }, appType: 'custom', logLevel: 'error' }), R = await v.ssrLoadModule('/src/recipes/index.ts'), M = await v.ssrLoadModule('/src/utils/match.ts');
const b = await chromium.launch(); let bad = 0; const ok = (c, m) => { if (!c) throw new Error(m); };
const run = async (name, w, h, f, opt = {}) => { const c = await b.newContext({ viewport: { width: w, height: h }, ...opt }), p = await c.newPage(), err = []; p.on('pageerror', (e) => err.push(e.message)); p.on('response', (r) => r.status() >= 400 && err.push(`${r.status()} ${r.url()}`)); try { await p.goto(url); await f(p); ok(!err.length, err.join('; ')); console.log(`ok    ${name}`); } catch (e) { bad++; console.log(`FALHA ${name}: ${e.message.split('\n')[0]}`); } await c.close(); };
await Promise.all([
  run('a geladeira sugere o mesmo que o aplicativo em 60 combinações', 1280, 900, async (p) => {
    let seed = 7; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
    for (let i = 0; i < 60; i++) {
      const got = await p.evaluate((keep) => { document.querySelectorAll('.chips input').forEach((x, k) => { if (x.checked !== keep[k]) x.click(); }); return { sel: [...document.querySelectorAll('.chips input:checked')].map((x) => x.value), top: [...document.querySelectorAll('.found b')].map((x) => x.textContent), sum: document.querySelector('.sum').textContent }; }, Array.from({ length: 18 }, () => rnd() < i / 60));
      const all = M.matchAll(R.RECIPES, new Set(got.sel), { assumeStaples: true }), want = all.slice(0, 3).map((m) => m.recipe.name), n = all.filter((m) => !m.missing.length).length;
      ok(got.top.join() === want.join(), `${got.sel}: página ${got.top}, aplicativo ${want}`); if (got.sel.length) ok(n ? got.sum.includes(` ${n} receita`) : got.sum.startsWith('Nenhuma'), `contagem: ${got.sum} (${n})`);
    }
  }),
  ...[320, 390, 720, 900, 1024, 1440, 1920].map((w) => run(`sem sobra horizontal em ${w} px`, w, 850, async (p) => { const x = await p.evaluate(() => document.documentElement.scrollWidth - innerWidth); ok(x <= 0, `${x} px`); ok(await p.locator('.wall figure').count() === 30, 'faltam receitas'); })),
  run('preço igual em todos os pontos e todo botão leva ao checkout com a origem do anúncio', 1280, 900, async (p) => {
    const t = await p.locator('body').innerText(), prices = t.match(/\d+,\d{2}/g); ok(prices.length >= 2 && prices.every((x) => x === '27,90'), `preços: ${prices}`);
    const hrefs = () => p.locator('[data-buy]').evaluateAll((l) => l.map((a) => a.href)), pay = 'https://pay.kiwify.com.br/ZUYUQPv';
    let h = await hrefs(); ok(h.length >= 3 && h.every((x) => x === pay), `destinos: ${h}`); ok(!(await p.locator('#aviso').isVisible()), 'aviso de prévia visível');
    await p.goto(`${url}?utm_source=meta&utm_medium=pago&utm_content=VIDEO_V1&fbclid=x&senha=1`); h = await hrefs(); ok(h.every((x) => x === `${pay}?utm_source=meta&utm_medium=pago&utm_content=VIDEO_V1`), `origem: ${h[0]}`);
    let went = ''; await p.route('https://pay.kiwify.com.br/**', (r) => { went = r.request().url(); r.fulfill({ body: 'ok' }); }); await p.locator('[data-buy=final]').click(); await p.waitForTimeout(400); ok(went.startsWith(pay), `clique foi para ${went}`);
  }),
  run('sem checkout, a página avisa que é uma prévia', 1280, 900, async (p) => {
    await p.route(url, async (r) => { const f = await r.fetch(); r.fulfill({ response: f, body: (await f.text()).replace(/CHECKOUT = '[^']*'/, "CHECKOUT = ''") }); }); await p.reload();
    for (const a of await p.locator('[data-buy]').all()) ok((await a.getAttribute('href')) === '#comprar', 'botão sem destino'); ok(await p.locator('#aviso').isVisible(), 'aviso oculto'); await p.locator('[data-buy=final]').click(); ok(await p.locator('#aviso.hit').count(), 'clique sem resposta');
  }),
  run('barra de compra aparece ao rolar e some no preço', 390, 844, async (p) => { const on = () => p.locator('.bar.on').count(); await p.waitForTimeout(300); ok(!(await on()), 'visível na capa'); await p.locator('#receitas').scrollIntoViewIfNeeded(); await p.evaluate(() => document.querySelector('#receitas').scrollIntoView()); await p.waitForTimeout(400); ok(await on(), 'não apareceu'); await p.evaluate(() => document.querySelector('#comprar').scrollIntoView()); await p.waitForTimeout(700); ok(!(await on()), 'cobre o preço'); }),
  ...[[390, 844], [390, 664], [720, 860], [1366, 768]].map(([w, h]) => run(`título e botão cabem na primeira tela em ${w}x${h}`, w, h, async (p) => { await p.waitForTimeout(300); const y = await p.evaluate(() => document.querySelector('.hero .cta').getBoundingClientRect().bottom); ok(y <= h, `botão termina em ${Math.round(y)} px`); ok(!(await p.locator('.bar.on').count()), 'barra cobre a capa'); })),
  run('vídeo pausa e volta', 1280, 900, async (p) => { await p.locator('video').scrollIntoViewIfNeeded(); await p.waitForFunction(() => !document.querySelector('video').paused, null, { timeout: 8000 }); await p.locator('#pausa').click(); ok(await p.evaluate(() => document.querySelector('video').paused), 'não pausou'); ok((await p.locator('#pausa').innerText()) === 'Assistir', 'rótulo'); await p.locator('#pausa').click(); await p.waitForFunction(() => !document.querySelector('video').paused); }),
  run('com menos movimento, o vídeo espera o toque', 1280, 900, async (p) => { await p.locator('video').scrollIntoViewIfNeeded(); await p.waitForTimeout(700); ok(await p.evaluate(() => document.querySelector('video').paused), 'tocou sozinho'); }, { reducedMotion: 'reduce' }),
  ...[390, 1280].map((w) => run(`acessibilidade (axe) em ${w} px`, w, 850, async (p) => { await p.evaluate(() => document.querySelectorAll('details').forEach((d) => { d.open = true; })); await p.addScriptTag({ content: axe }); const r = await p.evaluate(() => axe.run(document, { runOnly: ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'] })); ok(!r.violations.length, r.violations.map((x) => `${x.id}: ${x.nodes.slice(0, 2).map((n) => n.target).join(' ')}`).join(' | ')); })),
]);
await b.close(); await v.close(); s.close(); console.log(bad ? `${bad} falha(s)` : 'tudo certo'); process.exit(bad ? 1 : 0);
