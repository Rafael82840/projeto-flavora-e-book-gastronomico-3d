/** Fotografa telas do aplicativo. uso: telas.mjs <prefixo> <base> <lista: nome|LxA|hash|espera|acao> ... */
import { createRequire } from 'node:module';
const { chromium } = createRequire(import.meta.url)('playwright');
const [prefix, base, ...list] = process.argv.slice(2), b = await chromium.launch(), err = [];
await Promise.all(list.map(async (x) => {
  const [n, size, hash, wait, js, theme = 'dark', mode = 'cinema'] = x.split('|'), [w, h] = size.split('x').map(Number), c = await b.newContext({ viewport: { width: w, height: h }, hasTouch: w < 600 }), p = await c.newPage();
  p.on('pageerror', (e) => err.push(`${n}: ${e.message}`)); p.on('console', (m) => m.type() === 'error' && err.push(`${n}: ${m.text().slice(0, 200)}`));
  await p.addInitScript(([t, m, q, v]) => { if (!localStorage.getItem('flavora:v1')) localStorage.setItem('flavora:v1', JSON.stringify({ prefs: { theme: t, mode: m, skipIntro: !v, ...(q ? { quality: q } : {}) }, pantry: ['tomate', 'cebola', 'coentro', 'limao', 'morango', 'banana', 'leite', 'ovo'], favorites: ['guacamole', 'onigiri', 'tzatziki'], notes: { guacamole: 'Menos limão da próxima vez.' }, plan: [{ key: 'a', day: 0, slot: 1, id: 'guacamole', servings: 4 }, { key: 'b', day: 2, slot: 2, id: 'espaguete-ao-pomodoro', servings: 2 }], cook: { bruschetta: { step: 2, done: [0, 1], checked: [], at: 1, finished: false } }, lastCook: 'bruschetta', history: [{ id: 'onigiri', at: 1 }, { id: 'guacamole', at: 1 }] })); }, [theme, mode, process.env.QUALIDADE, process.env.ABERTURA]);
  await p.goto(`${base}#${hash}`); await p.waitForTimeout(1200); if (js) await p.evaluate(js); await p.waitForTimeout(Number(wait) || 800); await p.screenshot({ path: `${prefix}${n}.png` });
  const over = await p.evaluate(() => document.documentElement.scrollWidth - innerWidth); if (over > 0) err.push(`${n}: ${over}px de sobra na horizontal`); await c.close();
}));
console.log(err.length ? err.slice(0, 10).join('\n') : 'sem erros'); await b.close();
