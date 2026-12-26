/** Executa os casos em paralelo. uso: node tests/e2e/run.mjs [filtro] [--parte=1/2] [--so=cinema|cozinha] */
import { existsSync } from 'node:fs';
import { resolve } from 'node:path';
import { cpus } from 'node:os';
import { chromium, KEY, METER, serve, VOICE } from './apoio.mjs';
import { CASES } from './casos.mjs';
const args = process.argv.slice(2), flag = (n) => args.find((a) => a.startsWith(`--${n}=`))?.split('=')[1], filter = args.find((a) => !a.startsWith('--')) ?? '', [part, parts] = (flag('parte') ?? '1/1').split('/').map(Number), only = flag('so');
if (!existsSync('dist/index.html') || !existsSync('dist-arquivo/index.html')) { console.error('Compile antes: npm run build && npm run build:single'); process.exit(1); }
const list = CASES.filter(([n, , k = 'cozinha']) => n.includes(filter) && (!only || only === k)).filter((_, i) => i % parts === part - 1), srv = await serve(resolve('dist')), opts = { args: ['--autoplay-policy=user-gesture-required'] }, browser = await chromium.launch(opts), nogl = await chromium.launch({ args: ['--disable-3d-apis'] }), results = [], t00 = Date.now();
async function run([name, fn, kind]) {
  const t0 = Date.now(), errors = [], ctxs = []; let last;
  const page = async (url, o = {}) => {
    const [width, height] = o.view ?? [1280, 760], ctx = await (o.nogl ? nogl : browser).newContext({ viewport: { width, height }, hasTouch: !!o.touch, reducedMotion: o.reduced ? 'reduce' : 'no-preference', acceptDownloads: true, locale: 'pt-BR' }); ctxs.push(ctx); last = ctx; const p = await ctx.newPage();
    p.on('pageerror', (e) => errors.push(e.message)); p.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); }); if (o.clock) await p.clock.install(); if (o.meter) await p.addInitScript(METER); if (o.voice) await p.addInitScript(VOICE);
    await p.addInitScript(([k, d]) => { if (!localStorage.getItem(k)) localStorage.setItem(k, d); }, [KEY, JSON.stringify({ ...o.seed, prefs: { theme: o.theme ?? 'dark', mode: o.mode ?? 'cozinha', skipIntro: !o.intro, quality: 'economico' } })]);
    await p.goto(url); await p.locator('main').first().waitFor(); return p;
  };
  try { const info = await fn({ open: (h, o) => page(`${srv.url}#${h}`, o), file: (h, mode) => page(`file://${resolve('dist-arquivo/index.html')}#${h}`, { mode }), ctx: () => last }); if (errors.length) throw new Error(`erros no console: ${[...new Set(errors)].slice(0, 3).join(' | ')}`); results.push([true, name, info]); console.log(`ok    ${name}${info ? ` (${info})` : ''} ${((Date.now() - t0) / 1000).toFixed(1)}s`); }
  catch (e) { results.push([false, name]); console.log(`FALHA ${name}\n      ${e.message.slice(0, 2400)}`); } finally { await Promise.all(ctxs.map((c) => c.close().catch(() => undefined))); }
}
const queue = [...list], width = Number(flag('juntos') ?? Math.max(1, Math.min(4, cpus().length - 1))); await Promise.all(Array.from({ length: width }, async () => { for (let c; (c = queue.shift()); ) await run(c); }));
await browser.close(); await nogl.close(); srv.close(); const bad = results.filter((r) => !r[0]).length; console.log(`\n${results.length - bad} de ${results.length} casos passaram em ${((Date.now() - t00) / 1000).toFixed(0)}s`); process.exit(bad ? 1 : 0);
