import { createRequire } from 'node:module';
const { chromium } = createRequire(import.meta.url)('playwright');
const b = await chromium.launch(), p = await b.newPage(), err = [];
p.on('pageerror', (e) => err.push(e.message)); p.on('console', (m) => m.type() === 'error' && err.push(m.text()));
await p.goto(`http://localhost:5199/tools/som.html?ids=${process.argv[2]}`);
try { await p.waitForFunction('window.__done', null, { timeout: 80000 }); for (const [k, v] of Object.entries(await p.evaluate('window.__done'))) console.log(k.padEnd(20), JSON.stringify(v)); } catch (e) { console.log(e.message.split('\n')[0]); }
if (err.length) console.log('ERROS', err.slice(0, 4)); await b.close();
